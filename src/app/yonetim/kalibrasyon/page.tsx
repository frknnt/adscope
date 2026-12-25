import { METRIC_LABEL, MIN_ACCOUNTS, MIN_ADS, type Correlation } from "@/lib/calibration/calc";
import { getAdminRepo } from "@/lib/data";
import { DEFAULT_QUALITY_WEIGHTS, QUALITY_KEYS, QUALITY_META, type QualityWeights } from "@/lib/engine/quality";
import { requireAdmin } from "../guard";
import { ApproveWeights } from "./approve";

export const metadata = { title: "Puan kalibrasyonu" };

const RISK = { low: "Düşük risk", medium: "Orta risk", high: "Yüksek risk" } as const;
const n2 = (x: number) => x.toLocaleString("tr-TR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const month = (p: string) => new Intl.DateTimeFormat("tr-TR", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${p}-15T00:00:00Z`));
const weightsLine = (w: QualityWeights["weights"]) => QUALITY_KEYS.map((k) => `${QUALITY_META[k].label} ${w[k]}`).join(", ");

/** Plain reading of one relation; for cost per result a negative value is the good direction. */
function reading(c: Correlation) {
  if (c.low <= 0 && c.high >= 0) return "Belirgin bir ilişki yok";
  const good = c.metric === "cpa" ? c.r < 0 : c.r > 0;
  return good ? "Puan yükseldikçe sonuç iyileşiyor" : "Puan yükseldikçe sonuç kötüleşiyor";
}

export default async function CalibrationPage() {
  await requireAdmin();
  const repo = getAdminRepo();
  const [runs, active] = await Promise.all([repo.listCalibrationRuns(12), repo.latestQualityWeights()]);
  const current = active ?? DEFAULT_QUALITY_WEIGHTS;
  return (
    <div className="grid gap-8">
      <div>
        <h1 className="font-display text-title">Puan kalibrasyonu</h1>
        <p className="mt-1 max-w-3xl text-small text-ink-soft">
          Her ay, paylaşım izni verilmiş performans raporlarından kalite alt puanlarının sonuçlarla ilişkisi hesaplanır. En az {MIN_ADS} eşleşmiş reklam ve {MIN_ACCOUNTS} farklı hesap yoksa hesap yapılmaz. Burada hesap, reklam ya da metin görünmez. İlişki, nedensellik değildir; ağırlıklar yalnızca sen onaylarsan değişir.
        </p>
        <p className="mt-3 text-body">
          Kullanılan ağırlıklar (sürüm {current.version}): <span className="font-semibold">{weightsLine(current.weights)}</span>
        </p>
      </div>
      {runs.length ? (
        <ol className="grid gap-8">
          {runs.map((r) => (
            <li key={r.id} className="border-t border-line pt-6">
              <h2 className="text-lead font-bold">{month(r.period)}</h2>
              <p className="mt-1 text-small text-ink-soft">
                {r.adCount} eşleşmiş reklam, {r.accountCount} hesap.
                {r.status === "insufficient" ? " Yeterli veri yok, hesap yapılmadı." : ""}
              </p>
              {r.results ? (
                <>
                  {r.results.correlations.length ? (
                    <div className="mt-4 overflow-x-auto" tabIndex={0} role="region" aria-label={`${month(r.period)} ilişkileri`}>
                      <table className="w-full min-w-[44rem] text-left text-small">
                        <thead className="text-meta text-muted">
                          <tr>
                            {["Alt puan", "Sonuç", "İlişki (−1 ile 1)", "%95 güven aralığı", "Reklam", "Okuması"].map((h) => (
                              <th key={h} scope="col" className="py-2.5 pr-4">{h}</th>
                            ))}
                          </tr>
                        </thead>
                        <tbody>
                          {r.results.correlations.map((c) => (
                            <tr key={`${c.metric}-${c.key}`} className="border-t border-line">
                              <th scope="row" className="py-2.5 pr-4 font-semibold">{QUALITY_META[c.key].label}</th>
                              <td className="py-2.5 pr-4">{METRIC_LABEL[c.metric]}</td>
                              <td className="py-2.5 pr-4 font-mono">{n2(c.r)}</td>
                              <td className="py-2.5 pr-4 font-mono">{n2(c.low)} ile {n2(c.high)}</td>
                              <td className="py-2.5 pr-4 font-mono">{c.ads}</td>
                              <td className="py-2.5">{reading(c)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  ) : (
                    <p className="mt-3 text-small text-ink-soft">Alt puanlar bu reklamlarda birbirinden ayrışmadığı için ilişki hesaplanamadı.</p>
                  )}
                  {r.results.risk.length ? (
                    <p className="mt-3 text-small text-ink-soft">
                      Ortalama tıklama oranı: {r.results.risk.map((x) => `${RISK[x.risk]} %${n2(x.ctr * 100)} (${x.ads} reklam)`).join(", ")}.
                    </p>
                  ) : null}
                  {r.suggestedWeights ? (
                    <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-paper-2 p-4">
                      <p className="text-small">
                        <span className="font-semibold">Önerilen ağırlıklar:</span> {weightsLine(r.suggestedWeights)}
                      </p>
                      {r.approvedVersion ? <p className="text-small font-semibold">Sürüm {r.approvedVersion} olarak onaylandı</p> : <ApproveWeights runId={r.id} />}
                    </div>
                  ) : null}
                </>
              ) : null}
            </li>
          ))}
        </ol>
      ) : (
        <p className="text-body text-ink-soft">Henüz hesap yapılmadı. İlk hesap, zamanlanmış görev ayın ikisinde çalışınca görünür.</p>
      )}
    </div>
  );
}
