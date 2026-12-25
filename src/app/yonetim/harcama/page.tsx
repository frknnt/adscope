import { DataTable } from "@/components/ui";
import { getAdminRepo } from "@/lib/data";
import { monthStartIso } from "@/lib/data/genai-shared";
import { GENAI_OPS, type GenaiOp } from "@/lib/genai/costs";
import { IMAGE_OPS } from "@/lib/image/costs";
import { summarizeSpend } from "@/lib/panel/spend";
import { requireAdmin } from "../guard";
import { LimitForm } from "./limit-form";

export const metadata = { title: "Üretim maliyeti" };

const usd = (n: number) => `${n.toLocaleString("tr-TR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} $`;
const label = (op: string) => GENAI_OPS[op as GenaiOp]?.label ?? IMAGE_OPS[op as keyof typeof IMAGE_OPS]?.label ?? op;

export default async function SpendPage() {
  await requireAdmin();
  const repo = getAdminRepo();
  const [rows, limit] = await Promise.all([repo.listSpend(monthStartIso()), repo.getMonthlyLimit()]);
  const s = summarizeSpend(rows);
  const used = s.usd + s.reservedUsd;
  const share = limit ? Math.min(100, Math.round((used / limit) * 100)) : null;
  return (
    <div className="grid gap-8">
      <div>
        <h1 className="font-display text-title">Üretim maliyeti</h1>
        <p className="mt-1 max-w-3xl text-small text-ink-soft">
          Bu ay yapay zekâ görseli, videosu ve görsel araçları için sağlayıcılara ödenmesi beklenen tutar. Liste fiyatıyla hesaplanan bir tahmindir; kesin tutar Google ve Photoroom faturasındadır. Kullanıcı bilgisi gösterilmez.
        </p>
      </div>
      {limit === null ? (
        <p role="note" className="rounded-xl bg-risk-mid-tint px-4 py-3 text-small text-ink">Aylık harcama sınırı ayarlanmadı. Sınır koyana kadar üretim, kullanıcıların kredisi yettiği sürece devam eder.</p>
      ) : used >= limit ? (
        <p role="alert" className="rounded-xl bg-risk-high-tint px-4 py-3 text-small font-medium text-risk-high">Aylık sınıra ulaşıldı. Yeni ücretli üretimler ay başına ya da sınır yükselene kadar başlatılmaz.</p>
      ) : null}
      <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {[
          ["Bu ay harcanan", usd(s.usd)],
          ["Süren işler için ayrılan", usd(s.reservedUsd)],
          ["Karşılığında düşen kredi", String(s.credits)],
          ["Aylık sınır", limit === null ? "Yok" : `${usd(limit)} (%${share ?? 100} doldu)`],
        ].map(([k, v]) => (
          <div key={k} className="rounded-2xl border border-line bg-card p-4">
            <dt className="text-meta font-semibold text-muted">{k}</dt>
            <dd className="mt-1 text-2xl font-bold tabular">{v}</dd>
          </div>
        ))}
      </dl>
      {s.uncertain ? <p className="text-small text-ink-soft">{s.uncertain} üretimin sonucu bize ulaşmadı ama sağlayıcı ücret yazmış olabilir. Bu işler harcamaya eklendi, kullanıcıdan kredi düşmedi.</p> : null}
      <section aria-labelledby="sinir">
        <h2 id="sinir" className="text-lg font-bold">Aylık harcama sınırı</h2>
        <p className="mb-3 mt-1 max-w-3xl text-small text-ink-soft">Sınırı aşacak bir üretim başlamadan reddedilir ve kullanıcıya üretimin geçici olarak durduğu yazılır. Rapor ve metin analizi bu sınırdan etkilenmez.</p>
        <LimitForm limit={limit} />
      </section>
      <section aria-labelledby="dagilim" className="min-w-0">
        <h2 id="dagilim" className="text-lg font-bold">Araca ve modele göre</h2>
        {s.groups.length ? (
          <div className="mt-3">
            <DataTable label="Bu ayın maliyeti">
              <table className="w-full min-w-[36rem] text-left text-small">
                <thead className="bg-paper-2 text-meta text-muted">
                  <tr>
                    <th scope="col" className="px-5 py-3">Araç</th>
                    <th scope="col" className="px-5 py-3">Model</th>
                    <th scope="col" className="px-5 py-3 text-right">İş</th>
                    <th scope="col" className="px-5 py-3 text-right">Kredi</th>
                    <th scope="col" className="px-5 py-3 text-right">Maliyet</th>
                  </tr>
                </thead>
                <tbody>
                  {s.groups.map((g) => (
                    <tr className="border-t border-line" key={`${g.op}-${g.model}`}>
                      <td className="px-5 py-3">{label(g.op)}</td>
                      <td className="px-5 py-3">{g.model ?? "-"}</td>
                      <td className="px-5 py-3 text-right tabular">{g.calls}</td>
                      <td className="px-5 py-3 text-right tabular">{g.credits}</td>
                      <td className="px-5 py-3 text-right tabular">{usd(g.usd)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </DataTable>
          </div>
        ) : (
          <p className="mt-2 text-small text-ink-soft">Bu ay henüz ücretli üretim yok.</p>
        )}
      </section>
    </div>
  );
}
