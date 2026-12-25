import Link from "next/link";
import { requirePanelUser } from "@/app/panel/guard";
import { getAdminRepo, getRepo } from "@/lib/data";
import { IMAGE_OPS } from "@/lib/image/costs";
import { SCENES } from "@/lib/image/scenes";
import { getImageProvider, SCENE_SIZES } from "@/lib/image/service";
import { ResizeTool, WatermarkTool } from "./local-tools";
import { ProviderTool } from "./provider-tool";
import { AreaTool, type AreaSource } from "./area-tool";
import { GenaiTool, type GenaiInitial } from "./genai-tool";
import { GENAI_OPS, IMAGE_ASPECTS, VIDEO_ASPECTS, type GenaiOp } from "@/lib/genai/costs";
import { getGenaiProvider, MAX_REFERENCES } from "@/lib/genai/service";
import { panelPrefs } from "@/lib/panel/prefs";

export const metadata = { title: "Görsel araçları" };

const TOOLS = [
  { id: "yz-gorsel", label: "Yapay zekâ görseli", provider: "genai", price: `${GENAI_OPS.ai_image.creditsPerResult} kredi/görsel` },
  { id: "manken", label: "Mankende göster", provider: "genai", price: `${GENAI_OPS.ai_model.creditsPerResult} kredi/görsel` },
  { id: "yz-video", label: "Yapay zekâ videosu", provider: "genai", price: `${GENAI_OPS.ai_video.creditsPerResult} krediden` },
  { id: "duzenle", label: "Bölgesel düzenleme", provider: "genai", price: `${GENAI_OPS.ai_edit.creditsPerResult} kredi` },
  { id: "genislet", label: "Tuval genişletme", provider: "genai", price: `${GENAI_OPS.ai_expand.creditsPerResult} kredi` },
  { id: "sahne", label: "Ürün sahnesi", provider: "photoroom", price: `${IMAGE_OPS.product_scene.credits} kredi` },
  { id: "arka-plan", label: "Arka plan kaldır", provider: "photoroom", price: `${IMAGE_OPS.remove_background.credits} kredi` },
  { id: "buyut", label: "Büyüt", provider: "photoroom", price: `${IMAGE_OPS.upscale.credits} kredi` },
  { id: "boyut", label: "Boyutlandır ve kırp", provider: null, price: "ücretsiz" },
  { id: "filigran", label: "Filigran ve logo", provider: null, price: "ücretsiz" },
] as const;
type ToolId = (typeof TOOLS)[number]["id"];
const OP_OF: Partial<Record<ToolId, GenaiOp>> = { "yz-gorsel": "ai_image", manken: "ai_model", "yz-video": "ai_video", duzenle: "ai_edit", genislet: "ai_expand" };
const ID = /^[0-9a-f-]{36}$/i;

/** Which setting turns a provider-backed tool on (shown to admins only). */
const SETTING = { genai: "GEMINI_API_KEY", photoroom: "PHOTOROOM_API_KEY" } as const;

export default async function ToolsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const user = await requirePanelUser();
  const sp = await searchParams;
  const provider = getImageProvider();
  const genai = getGenaiProvider();
  const available = (t: (typeof TOOLS)[number]) => (t.provider === "genai" ? Boolean(genai) : t.provider === "photoroom" ? Boolean(provider) : true);
  // Without a choice in the address, open the first tool that works here instead of a closed one.
  const tool: ToolId = TOOLS.find((t) => t.id === sp.arac)?.id ?? TOOLS.find(available)!.id;
  const meta = TOOLS.find((t) => t.id === tool)!;
  const repo = getRepo();
  const op = OP_OF[tool];
  const id = (v: unknown) => (typeof v === "string" && ID.test(v) ? v : null);
  const [againId, generationId, reportId] = [id(sp.yeniden), id(sp.uretim), id(sp.analiz)];
  const [balance, brands, role, references, jobs, again, picked, report] = await Promise.all([
    repo.getBalance(),
    repo.listBrands(),
    getAdminRepo().getAppRole(user.id).catch(() => null),
    op === "ai_image" || op === "ai_video" ? repo.listBrandReferences() : [],
    op ? repo.listGenaiJobs() : [],
    againId ? repo.getGeneration(againId) : null,
    generationId ? repo.getGeneration(generationId) : null,
    reportId ? repo.getAnalysis(reportId) : null,
  ]);
  const { activeBrand } = await panelPrefs(brands);
  const connected = available(meta);
  // A generation that is still running shows up again when its tool is opened.
  const resume = jobs.find((j) => j.op === op && (j.status === "queued" || j.status === "running"))?.requestId ?? null;
  const initial = again && again.output.op === op ? ({ ...(again.output as GenaiInitial), count: 1, brandId: again.brandId } satisfies GenaiInitial) : undefined;
  const file = picked ? Number(sp.dosya ?? 0) : 0;
  const pickedFile = (picked?.output.files as { name: string; mime: string }[] | undefined)?.[file];
  const source: AreaSource =
    picked && pickedFile?.mime.startsWith("image/")
      ? { href: `/api/generations/${picked.id}/files/${file}`, name: pickedFile.name }
      : report?.asset && report.mediaType !== "video"
        ? { href: `/api/analyses/${report.id}/asset`, name: "reklam-gorseli" }
        : null;
  const pictureNotes = (source && report ? report.findings : []).filter((f) => f.field === "image").map((f) => ({ title: f.title, suggestion: f.suggestion }));
  const shared = { balance, resume, brands: brands.map((b) => ({ id: b.id, name: b.name })), references, activeBrand, maxReferences: MAX_REFERENCES, initial };

  return (
    <div>
      <h1 className="font-display text-title">Görsel araçları</h1>
      <p className="mt-2 max-w-2xl text-ink-soft">
        Yapay zekâyla sıfırdan görsel ve kısa video üret, fotoğrafının yalnızca bir bölümünü düzelt ya da çevresini genişlet. Boyutlandırma, kırpma ve filigran cihazında çalışır ve ücretsizdir; diğer araçlar kredi kullanır.
      </p>
      <div className="mt-6 grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[16.5rem_minmax(0,1fr)]">
      <nav aria-label="Araçlar" className="-mx-4 overflow-x-auto px-4 lg:mx-0 lg:overflow-visible lg:px-0">
        <ul className="flex w-max gap-2 lg:sticky lg:top-20 lg:grid lg:w-auto lg:gap-1">
          {TOOLS.map((t) => (
            <li key={t.id}>
              <Link
                href={`/panel/araclar?arac=${t.id}`}
                aria-current={t.id === tool ? "page" : undefined}
                className={`flex min-h-11 items-center justify-between gap-3 rounded-xl px-3.5 text-small font-semibold no-underline ${t.id === tool ? "bg-ink text-paper" : "bg-card text-ink hover:bg-paper-2 lg:bg-transparent"}`}
              >
                {t.label}
                <span className={`whitespace-nowrap text-meta font-medium ${t.id === tool ? "text-paper/80" : "text-muted"}`}>{available(t) ? t.price : "kapalı"}</span>
              </Link>
            </li>
          ))}
        </ul>
      </nav>

      <section aria-labelledby="arac-baslik" className="min-w-0 max-w-5xl">
        <h2 id="arac-baslik" className="text-2xl font-bold">{meta.label}</h2>
        {!connected ? (
          <div role="status" className="mt-4 rounded-2xl border border-dashed border-line-strong bg-card px-6 py-8 text-ink-soft">
            <p className="font-semibold text-ink">Bu araç şu an kapalı.</p>
            <p className="mt-1">
              {meta.provider === "genai" ? "Yapay zekâ ile görsel ve video üretimi" : "Arka plan kaldırma, büyütme ve ürün sahnesi"} için gereken hizmet bağlantısı bu sitede henüz yapılmadı. Kredin düşmez. Bu arada ücretsiz{" "}
              <Link href="/panel/araclar?arac=boyut">Boyutlandır ve kırp</Link> ve <Link href="/panel/araclar?arac=filigran">Filigran ve logo</Link> araçlarını kullanabilirsin.
            </p>
            {role === "admin" ? (
              <p className="mt-3 rounded-xl bg-info-tint px-4 py-3 text-small text-info">
                Yönetici notu: barındırma ayarlarına <code>{SETTING[meta.provider as keyof typeof SETTING]}</code> ortam değişkenini ekleyip yeniden yayınla; araç kendiliğinden açılır.
              </p>
            ) : null}
          </div>
        ) : tool === "yz-gorsel" ? (
          <GenaiTool key={`${tool}-${againId}`} op="ai_image" {...shared} maxResults={GENAI_OPS.ai_image.maxResults} aspects={[...IMAGE_ASPECTS]} />
        ) : tool === "manken" ? (
          <GenaiTool key={tool} op="ai_model" {...shared} maxResults={GENAI_OPS.ai_model.maxResults} aspects={IMAGE_ASPECTS.slice(0, 3).reverse()} />
        ) : tool === "yz-video" ? (
          <GenaiTool key={`${tool}-${againId}`} op="ai_video" {...shared} maxResults={1} aspects={[...VIDEO_ASPECTS]} />
        ) : tool === "duzenle" || tool === "genislet" ? (
          <AreaTool key={`${tool}-${source?.href}`} op={tool === "duzenle" ? "ai_edit" : "ai_expand"} balance={balance} source={source} findings={tool === "duzenle" ? pictureNotes : []} resume={resume} />
        ) : tool === "sahne" ? (
          <ProviderTool
            op="product_scene"
            cost={IMAGE_OPS.product_scene.credits}
            balance={balance}
            providerName={provider!.name}
            scenes={SCENES.map((s) => ({ id: s.id, label: s.label }))}
            sizes={Object.entries(SCENE_SIZES).map(([id, s]) => ({ id, label: s.label }))}
          />
        ) : tool === "arka-plan" ? (
          <ProviderTool op="remove_background" cost={IMAGE_OPS.remove_background.credits} balance={balance} providerName={provider!.name} />
        ) : tool === "buyut" ? (
          <ProviderTool op="upscale" cost={IMAGE_OPS.upscale.credits} balance={balance} providerName={provider!.name} maxSide={provider!.upscaleMaxSide} />
        ) : tool === "boyut" ? (
          <ResizeTool />
        ) : (
          <WatermarkTool brands={brands.filter((b) => b.hasLogo).map((b) => ({ id: b.id, name: b.name }))} />
        )}
      </section>
      </div>
    </div>
  );
}
