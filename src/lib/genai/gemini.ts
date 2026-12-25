import "server-only";
import { appMode } from "@/lib/env";
import type { ImageAspect, ImageSize } from "./costs";

/**
 * Google Gemini API, Interactions endpoint (POST {base}/v1beta/interactions, header x-goog-api-key).
 * Images: Nano Banana (default gemini-nano-banana-2.1), one image per call, base64 in the response. When
 * the model is closed (404) or busy (429, 503), the same request goes once to the fallback model; these
 * answers are not billed, so nothing is paid twice.
 * Video: Gemini Omni Flash (default gemini-omni-1.2-flash), with audio, 720p, 9:16 or 16:9, length in
 * `duration`; synchronous. A long video may come back as a file URI on the same API host.
 * Every generated image carries Google's SynthID watermark. The prompt is the user's own product
 * input; nothing else about the user (name, e-mail, account) is sent.
 */
export type GenRef = { bytes: Uint8Array; mime: "image/jpeg" | "image/png" | "image/webp" };
export type GenOutcome =
  | { ok: true; bytes: Uint8Array; mime: "image/png" | "image/jpeg" | "image/webp" | "video/mp4"; model: string }
  /** maybeBilled: the request reached the provider and we cannot tell whether it was charged. */
  | { ok: false; reason: "rate_limited" | "rejected" | "unavailable"; maybeBilled?: true };
type Failure = Extract<GenOutcome, { ok: false }> & { closed?: true };

const IMAGE_TIMEOUT_MS = 90_000;
const VIDEO_TIMEOUT_MS = 280_000;
const MAX_VIDEO_BYTES = 25 * 1024 * 1024;

type Block = { type?: string; mime_type?: string; data?: string; uri?: string };

/** Finds the first generated media block in an Interactions response (raw REST or SDK-like shapes). */
export function findMedia(json: unknown, kind: "image" | "video"): Block | null {
  const j = json as { steps?: { type?: string; content?: Block[] }[]; outputs?: Block[]; output_image?: Block; output_video?: Block };
  const direct = kind === "image" ? j?.output_image : j?.output_video;
  if (direct?.data || direct?.uri) return direct;
  for (const step of j?.steps ?? []) {
    if (step?.type && step.type !== "model_output") continue;
    for (const c of step?.content ?? []) if (c?.type === kind && (c.data || c.uri)) return c;
  }
  for (const c of j?.outputs ?? []) if (c?.type === kind && (c.data || c.uri)) return c;
  return null;
}

export class GeminiProvider {
  readonly name = "Google Gemini";
  /**
   * Optional observer of each parsed response, used only by the measurement script to compare the
   * real answer's structure with what findMedia expects. The app never sets it.
   */
  onResponse?: (json: unknown) => void;
  constructor(
    private readonly key: string,
    private readonly base: string,
    readonly imageModel: string,
    readonly videoModel: string,
    readonly imageFallback: string | null = null,
  ) {}

  private async interact(body: Record<string, unknown>, timeoutMs: number): Promise<{ ok: true; json: unknown } | Failure> {
    let res: Response;
    try {
      res = await fetch(`${this.base}/v1beta/interactions`, {
        method: "POST",
        headers: { "x-goog-api-key": this.key, "Content-Type": "application/json" },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(timeoutMs),
        redirect: "error",
      });
    } catch {
      // Timeout or dropped connection: the provider may still finish and bill it, so it is never resent.
      console.error("[genai] request_failed");
      return { ok: false, reason: "unavailable", maybeBilled: true };
    }
    if (res.status === 429) return { ok: false, reason: "rate_limited" };
    if (res.status === 400 || res.status === 403 || res.status === 422) {
      console.error("[genai] rejected", { status: res.status });
      return { ok: false, reason: "rejected" };
    }
    if (!res.ok) {
      console.error("[genai] provider_error", { status: res.status });
      if (res.status === 404) return { ok: false, reason: "unavailable", closed: true };
      return res.status === 503 ? { ok: false, reason: "rate_limited" } : { ok: false, reason: "unavailable", maybeBilled: true };
    }
    let json: unknown;
    try {
      json = await res.json();
    } catch {
      return { ok: false, reason: "unavailable", maybeBilled: true };
    }
    this.onResponse?.(json);
    return { ok: true, json };
  }

  /** Downloads a file URI the API returned. The key is only ever sent to the API's own host. */
  private async download(uri: string): Promise<Uint8Array | null> {
    let u: URL;
    try {
      u = new URL(uri, this.base);
    } catch {
      return null;
    }
    if (u.origin !== new URL(this.base).origin) return null;
    if (!u.searchParams.has("alt")) u.searchParams.set("alt", "media");
    try {
      const res = await fetch(u, { headers: { "x-goog-api-key": this.key }, signal: AbortSignal.timeout(60_000), redirect: "error" });
      if (!res.ok) return null;
      const buf = new Uint8Array(await res.arrayBuffer());
      return buf.byteLength <= MAX_VIDEO_BYTES ? buf : null;
    } catch {
      return null;
    }
  }

  private async media(json: unknown, kind: "image" | "video", model: string): Promise<GenOutcome> {
    const block = findMedia(json, kind);
    // No media back usually means the request was blocked by the provider's safety filters.
    if (!block) return { ok: false, reason: "rejected", maybeBilled: true };
    const bytes = block.data ? new Uint8Array(Buffer.from(block.data, "base64")) : block.uri ? await this.download(block.uri) : null;
    if (!bytes || !bytes.byteLength) return { ok: false, reason: "unavailable", maybeBilled: true };
    const mime = sniff(bytes);
    if (!mime || (kind === "video") !== (mime === "video/mp4")) return { ok: false, reason: "unavailable", maybeBilled: true };
    return { ok: true, bytes, mime, model };
  }

  async image(p: { prompt: string; refs: GenRef[]; aspect: ImageAspect; size?: ImageSize }): Promise<GenOutcome> {
    const input = [
      ...p.refs.map((r) => ({ type: "image", mime_type: r.mime, data: Buffer.from(r.bytes).toString("base64") })),
      { type: "text", text: p.prompt },
    ];
    const size = p.size ?? "1K";
    // Large pictures come as JPEG: a 4K PNG would pass the 25 MB limit of our storage.
    const response_format = { type: "image", mime_type: size === "1K" ? "image/png" : "image/jpeg", aspect_ratio: p.aspect, image_size: size };
    let model = this.imageModel;
    let r = await this.interact({ model, input, response_format }, IMAGE_TIMEOUT_MS);
    if (!r.ok && !r.maybeBilled && (r.closed || r.reason === "rate_limited") && this.imageFallback && this.imageFallback !== model) {
      console.warn("[genai] fallback_model");
      model = this.imageFallback;
      r = await this.interact({ model, input, response_format }, IMAGE_TIMEOUT_MS);
    }
    return r.ok ? this.media(r.json, "image", model) : failure(r);
  }

  async video(p: { prompt: string; start: GenRef | null; aspect: "9:16" | "16:9"; seconds?: number }): Promise<GenOutcome> {
    const input = [...(p.start ? [{ type: "image", mime_type: p.start.mime, data: Buffer.from(p.start.bytes).toString("base64") }] : []), { type: "text", text: p.prompt }];
    const response_format = { type: "video", aspect_ratio: p.aspect, resolution: "720p", duration: `${p.seconds ?? 4}s` };
    const r = await this.interact({ model: this.videoModel, input, response_format }, VIDEO_TIMEOUT_MS);
    return r.ok ? this.media(r.json, "video", this.videoModel) : failure(r);
  }
}

const failure = (f: Failure): GenOutcome => ({ ok: false, reason: f.reason, ...(f.maybeBilled ? { maybeBilled: true } : {}) });

function sniff(b: Uint8Array): "image/png" | "image/jpeg" | "image/webp" | "video/mp4" | null {
  if (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return "image/png";
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "image/jpeg";
  if (b[0] === 0x52 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x46 && b[8] === 0x57 && b[9] === 0x45) return "image/webp";
  if (b.length > 12 && b[4] === 0x66 && b[5] === 0x74 && b[6] === 0x79 && b[7] === 0x70) return "video/mp4";
  return null;
}

export function geminiFromEnv(): GeminiProvider | null {
  const key = process.env.GEMINI_API_KEY?.trim();
  if (!key) return null;
  // The endpoint override exists only for the test suite's fake server; production always uses Google.
  const base = ((appMode() !== "production" && process.env.GEMINI_API_BASE) || "https://generativelanguage.googleapis.com").replace(/\/$/, "");
  const model = (v: string | undefined, d: string) => (v && /^[a-z0-9.-]{3,60}$/.test(v) ? v : d);
  return new GeminiProvider(key, base, model(process.env.GEMINI_IMAGE_MODEL, "gemini-nano-banana-2.1"), model(process.env.GEMINI_VIDEO_MODEL, "gemini-omni-1.2-flash"), model(process.env.GEMINI_IMAGE_FALLBACK_MODEL, "gemini-nano-banana-3"));
}
