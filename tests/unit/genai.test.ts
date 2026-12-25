import { readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const jar = new Map<string, string>();
vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (k: string) => (jar.has(k) ? { name: k, value: jar.get(k)! } : undefined),
    set: (k: string, v: string) => void jar.set(k, v),
    delete: (k: string) => void jar.delete(k),
  }),
}));

const PNG = readFileSync("tests/fixtures/tiny.png");
const AD = readFileSync("tests/fixtures/ad.png");
const MP4 = Buffer.concat([Buffer.from([0, 0, 0, 0x18]), Buffer.from("ftypmp42"), Buffer.alloc(40, 1)]);

beforeEach(() => {
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "");
  vi.stubEnv("APP_MODE", "demo");
});
afterEach(() => {
  vi.unstubAllGlobals();
});

describe("Gemini adapter", () => {
  it("reads media from the REST steps shape and the SDK-like shape", async () => {
    const { findMedia } = await import("@/lib/genai/gemini");
    expect(findMedia({ steps: [{ type: "thought", content: [{ type: "image", data: "x" }] }, { type: "model_output", content: [{ type: "text" }, { type: "image", data: "AAA" }] }] }, "image")?.data).toBe("AAA");
    expect(findMedia({ output_video: { uri: "https://g/v1beta/files/1" } }, "video")?.uri).toBe("https://g/v1beta/files/1");
    expect(findMedia({ steps: [] }, "image")).toBeNull();
  });

  it("sends the key in a header, the product photo as inline data and asks for one image at 1K", async () => {
    const { GeminiProvider } = await import("@/lib/genai/gemini");
    const calls: { url: string; init: RequestInit }[] = [];
    vi.stubGlobal("fetch", async (url: string, init: RequestInit) => {
      calls.push({ url: String(url), init });
      return new Response(JSON.stringify({ steps: [{ type: "model_output", content: [{ type: "image", mime_type: "image/png", data: PNG.toString("base64") }] }] }), { status: 200 });
    });
    const g = new GeminiProvider("k-123", "https://gemini.test", "gemini-nano-banana-2.1", "gemini-omni-1.2-flash");
    const r = await g.image({ prompt: "p", refs: [{ bytes: new Uint8Array(PNG), mime: "image/png" }], aspect: "4:5" });
    expect(r).toMatchObject({ ok: true, mime: "image/png" });
    expect(calls[0].url).toBe("https://gemini.test/v1beta/interactions");
    expect((calls[0].init.headers as Record<string, string>)["x-goog-api-key"]).toBe("k-123");
    expect(calls[0].url).not.toContain("k-123");
    const body = JSON.parse(String(calls[0].init.body));
    expect(body).toMatchObject({ model: "gemini-nano-banana-2.1", response_format: { type: "image", aspect_ratio: "4:5", image_size: "1K" } });
    expect(body.input[0]).toMatchObject({ type: "image", mime_type: "image/png" });
    expect(body.input[1]).toEqual({ type: "text", text: "p" });
  });

  it("downloads a video URI only from the API's own host and checks the bytes are MP4", async () => {
    const { GeminiProvider } = await import("@/lib/genai/gemini");
    const seen: string[] = [];
    let uri = "https://gemini.test/v1beta/files/abc:download";
    vi.stubGlobal("fetch", async (url: URL | string) => {
      seen.push(String(url));
      if (String(url).endsWith("/interactions")) return new Response(JSON.stringify({ output_video: { uri } }), { status: 200 });
      return new Response(MP4, { status: 200 });
    });
    const g = new GeminiProvider("k", "https://gemini.test", "i", "v");
    expect(await g.video({ prompt: "p", start: null, aspect: "9:16" })).toMatchObject({ ok: true, mime: "video/mp4" });
    expect(seen[1]).toBe("https://gemini.test/v1beta/files/abc:download?alt=media");
    uri = "https://evil.example/steal";
    seen.length = 0;
    expect(await g.video({ prompt: "p", start: null, aspect: "9:16" })).toEqual({ ok: false, reason: "unavailable", maybeBilled: true });
    expect(seen).toHaveLength(1);
  });

  it("maps 429 to rate_limited, safety blocks (no media) to rejected and wrong bytes to unavailable", async () => {
    const { GeminiProvider } = await import("@/lib/genai/gemini");
    const g = new GeminiProvider("k", "https://gemini.test", "i", "v");
    vi.stubGlobal("fetch", async () => new Response("{}", { status: 429 }));
    expect(await g.image({ prompt: "p", refs: [], aspect: "1:1" })).toEqual({ ok: false, reason: "rate_limited" });
    vi.stubGlobal("fetch", async () => new Response(JSON.stringify({ steps: [{ type: "model_output", content: [{ type: "text", text: "blocked" }] }] }), { status: 200 }));
    expect(await g.image({ prompt: "p", refs: [], aspect: "1:1" })).toEqual({ ok: false, reason: "rejected", maybeBilled: true });
    vi.stubGlobal("fetch", async () => new Response(JSON.stringify({ output_image: { data: MP4.toString("base64") } }), { status: 200 }));
    expect(await g.image({ prompt: "p", refs: [], aspect: "1:1" })).toEqual({ ok: false, reason: "unavailable", maybeBilled: true });
  });

  it("is off without a key; the endpoint override is ignored in production", async () => {
    const { geminiFromEnv } = await import("@/lib/genai/gemini");
    vi.stubEnv("GEMINI_API_KEY", "");
    expect(geminiFromEnv()).toBeNull();
    vi.stubEnv("GEMINI_API_KEY", "x");
    vi.stubEnv("GEMINI_API_BASE", "http://127.0.0.1:1");
    vi.stubEnv("APP_MODE", "production");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://p.supabase.co");
    const g = geminiFromEnv();
    expect(g?.imageModel).toBe("gemini-nano-banana-2.1");
    expect(g?.videoModel).toBe("gemini-omni-1.2-flash");
    expect((g as unknown as { base: string }).base).toBe("https://generativelanguage.googleapis.com");
  });
});

describe("prompts", () => {
  it("cleans contact details and keeps the fixed safety rules in front of the advertiser's words", async () => {
    const { imagePrompt, videoPrompt, cleanDescription } = await import("@/lib/genai/prompt");
    expect(cleanDescription("Ara 0532 123 45 67, ali@ornek.com, https://x.com <b>şişe</b>")).toBe("Ara , b şişe b");
    const p = imagePrompt("Mermer tezgâhta şişe", ["urun"], 1);
    expect(p).toContain("keep the product exactly as it is");
    expect(p).toContain('"Mermer tezgâhta şişe"');
    expect(p).toContain("Do not add any text");
    expect(p).toContain("Variation 2");
    const { mannequinPrompt, MANNEQUIN_IDS } = await import("@/lib/genai/mannequin");
    for (const age of MANNEQUIN_IDS.age) {
      const m = mannequinPrompt({ look: "erkek", age, body: "orta", pose: "yuruyus", scene: "sokak" }, 0);
      expect(m).toContain("fictional adult man");
      expect(m).toContain("same colour, pattern, fabric, cut");
      expect(m).toContain("must not resemble any real, famous or identifiable person");
      expect(m).toContain("Never show a child or a teenager");
      expect(m).toContain("no nudity");
      expect(m).not.toMatch(/\b(1\d|2[0-4]) (and|years)/);
    }
    expect(videoPrompt("yavaş yakınlaşma", false)).toContain("no voice-over");
  });
});

describe("model fallback and settings", () => {
  const picture = () => new Response(JSON.stringify({ steps: [{ type: "model_output", content: [{ type: "image", data: PNG.toString("base64") }] }] }), { status: 200 });
  const ask = { prompt: "p", refs: [], aspect: "1:1" as const };

  it("tries the second image model once when the first is busy or retired, never after a possible charge", async () => {
    const { GeminiProvider } = await import("@/lib/genai/gemini");
    const g = new GeminiProvider("k", "https://gemini.test", "first", "v", "second");
    const models: string[] = [];
    const answer = (first: () => Response | Promise<Response>) =>
      vi.stubGlobal("fetch", async (_u: string, init: RequestInit) => {
        const { model } = JSON.parse(String(init.body));
        models.push(model);
        return model === "first" ? first() : picture();
      });
    for (const status of [429, 503, 404]) {
      models.length = 0;
      answer(() => new Response("{}", { status }));
      expect(await g.image(ask)).toMatchObject({ ok: true, model: "second" });
      expect(models).toEqual(["first", "second"]);
    }
    models.length = 0;
    answer(() => Promise.reject(new Error("timeout")));
    expect(await g.image(ask)).toMatchObject({ ok: false, maybeBilled: true });
    answer(() => new Response("{}", { status: 400 }));
    expect(await g.image(ask)).toEqual({ ok: false, reason: "rejected" });
    expect(models).toEqual(["first", "first"]);
  });

  it("asks large pictures as JPEG and videos with the chosen length", async () => {
    const { GeminiProvider } = await import("@/lib/genai/gemini");
    const g = new GeminiProvider("k", "https://gemini.test", "i", "v");
    const bodies: { response_format: Record<string, string> }[] = [];
    vi.stubGlobal("fetch", async (_u: string, init: RequestInit) => {
      bodies.push(JSON.parse(String(init.body)));
      return bodies.length === 1 ? picture() : new Response(JSON.stringify({ output_video: { data: MP4.toString("base64") } }), { status: 200 });
    });
    await g.image({ ...ask, size: "4K" });
    await g.video({ prompt: "p", start: null, aspect: "16:9", seconds: 10 });
    expect(bodies[0].response_format).toMatchObject({ image_size: "4K", mime_type: "image/jpeg" });
    expect(bodies[1].response_format).toMatchObject({ duration: "10s", aspect_ratio: "16:9" });
  });

  it("names what each reference photo is for and refuses other people", async () => {
    const { imagePrompt } = await import("@/lib/genai/prompt");
    const p = imagePrompt("Mermer tezgâhta şişe", ["urun", "kisi", "stil"], 0);
    expect(p).toContain("Attached image 1 is the product: keep the product exactly as it is");
    expect(p).toContain("Attached image 2 is an adult who agreed to appear");
    expect(p).toContain("Attached image 3 is a style reference");
    expect(p).toContain("Apart from the attached person, no real or famous people. No children");
  });
});

describe("generation queue (memory backend)", () => {
  async function setup(credits = 20) {
    const { MemoryRepo, MemoryAdminRepo, __resetMemoryStoreForTests } = await import("@/lib/data/memory-repo");
    __resetMemoryStoreForTests();
    jar.clear();
    const repo = new MemoryRepo();
    const r = await repo.signUp({ email: `g-${Math.random()}@ornek.com`, password: "Test-sifre-123", consents: { terms: "v", kvkk: "v", privacy: "v", marketing: false } });
    if (!r.ok || !r.userId) throw new Error("signup failed");
    const admin = new MemoryAdminRepo();
    await admin.adminAdjustCredits({ adminId: r.userId, userId: r.userId, delta: credits, reason: "test", requestId: crypto.randomUUID() });
    return { repo, admin, userId: r.userId };
  }
  type Repo = Awaited<ReturnType<typeof setup>>["repo"];

  function fakeProvider(results: ("ok" | "fail" | "lost")[], png: Buffer = PNG) {
    let i = 0;
    const calls: { prompt: string; refs?: unknown[]; aspect: string }[] = [];
    const outcome = <T extends { mime: string; bytes: Uint8Array }>(good: T) => {
      const r = results[i++ % results.length];
      return r === "ok" ? { ok: true as const, model: "test-model", ...good } : { ok: false as const, reason: r === "lost" ? ("unavailable" as const) : ("rejected" as const), ...(r === "lost" ? { maybeBilled: true } : {}) };
    };
    return {
      name: "Google Gemini",
      imageModel: "img",
      videoModel: "vid",
      calls,
      image: async (p: (typeof calls)[number]) => (calls.push(p), outcome({ bytes: new Uint8Array(png), mime: "image/png" })),
      video: async (p: (typeof calls)[number]) => (calls.push(p), outcome({ bytes: new Uint8Array(MP4), mime: "video/mp4" })),
    };
  }

  /** Starts a job, lets the worker run it and reads back what the browser would see. */
  async function run(repo: Repo, provider: ReturnType<typeof fakeProvider>, input: Omit<import("@/lib/genai/service").StartInput, "uploads"> & { uploads?: import("@/lib/genai/service").StartInput["uploads"] }) {
    const { startGenai, runGenaiJobs, genaiState } = await import("@/lib/genai/service");
    const started = await startGenai(repo, provider, { uploads: [], ...input });
    if (!started.ok) return started;
    if (started.jobId) await runGenaiJobs({ jobId: started.jobId, provider: provider as never });
    const state = await genaiState(repo, input.requestId);
    return state?.status === "done" ? { ok: true as const, state } : { ok: false as const, error: state?.status === "failed" ? state.message : String(state?.status) };
  }
  const image = { op: "ai_image" as const, description: "Mermer tezgâhta şişe", aspect: "1:1" as const, size: "1K" as const, count: 1, from: 0 };
  const photo = (role: import("@/lib/genai/jobs").InputRole = "urun") => ({ role, bytes: new Uint8Array(AD), mime: "image/png" });

  it("charges one credit per delivered image, nothing on failure, and once per request id", async () => {
    const { repo } = await setup();
    const start = await repo.getBalance();
    const requestId = crypto.randomUUID();
    const job = { ...image, count: 4 };
    expect(await run(repo, fakeProvider(["ok", "fail", "ok", "ok"]), { requestId, job })).toMatchObject({ ok: true, state: { charged: 3, partial: true, files: [{}, {}, {}] } });
    expect(await repo.getBalance()).toBe(start - 3);
    const again = fakeProvider(["ok"]);
    expect(await run(repo, again, { requestId, job })).toMatchObject({ ok: true, state: { charged: 3 } });
    expect(again.calls).toHaveLength(0);
    expect(await run(repo, fakeProvider(["fail"]), { requestId: crypto.randomUUID(), job })).toMatchObject({ ok: false });
    expect(await repo.getBalance()).toBe(start - 3);
  });

  it("prices resolution and video length, stores MP4 and refuses without enough credit", async () => {
    const { repo } = await setup();
    const start = await repo.getBalance();
    expect(await run(repo, fakeProvider(["ok"]), { requestId: crypto.randomUUID(), job: { ...image, size: "4K" } })).toMatchObject({ ok: true, state: { charged: 4 } });
    const video = { op: "ai_video" as const, description: "Kamera ürüne yaklaşıyor", aspect: "9:16" as const, seconds: 6 as const };
    expect(await run(repo, fakeProvider(["ok"]), { requestId: crypto.randomUUID(), job: video, uploads: [photo()] })).toMatchObject({ ok: true, state: { charged: 12, files: [{ mime: "video/mp4" }] } });
    expect(await repo.getBalance()).toBe(start - 16);
    expect(await run(repo, fakeProvider(["ok"]), { requestId: crypto.randomUUID(), job: { ...video, seconds: 10 } })).toMatchObject({ ok: false, error: "Bu işlem 20 kredi. Krediler sayfasından paket alabilirsin." });
  });

  it("mannequin: needs a garment photo, one credit per image, notice drawn unless it is turned off", async () => {
    const { repo } = await setup();
    const start = await repo.getBalance();
    const options = { look: "kadin", age: "35-44", body: "dolgun", pose: "ayakta", scene: "studyo" } as const;
    const job = { op: "ai_model" as const, options, aspect: "9:16" as const, count: 2, notice: true };
    expect(await run(repo, fakeProvider(["ok"]), { requestId: crypto.randomUUID(), job })).toMatchObject({ ok: false, error: "Önce kıyafetin fotoğrafını ekle." });
    const requestId = crypto.randomUUID();
    const r = await run(repo, fakeProvider(["ok"], AD), { requestId, job, uploads: [photo()] });
    if (!r.ok) throw new Error(r.error);
    expect(r.state).toMatchObject({ charged: 2, op: "ai_model", files: [{ name: "adscope-yz-manken-1.png" }, {}] });
    expect(await repo.getGeneration(r.state.id)).toMatchObject({ kind: "ai_image", output: { op: "ai_model", notice: true, options } });
    // Another tool cannot reuse the request id even though both are stored as AI images.
    expect(await run(repo, fakeProvider(["ok"]), { requestId, job: image })).toMatchObject({ ok: false });
    // A file that cannot carry the notice is neither delivered nor charged.
    expect(await run(repo, fakeProvider(["ok"], Buffer.from([0x89, 0x50, 0x4e, 0x47])), { requestId: crypto.randomUUID(), job, uploads: [photo()] })).toMatchObject({ ok: false });
    expect(await repo.getBalance()).toBe(start - 2);
  });

  it("the notice changes only the bottom-left corner and keeps the size", async () => {
    const { stampNotice } = await import("@/lib/genai/notice");
    const { readDimensions } = await import("@/lib/security/file-validation");
    const out = (await stampNotice(new Uint8Array(AD), "image/png"))!;
    expect(readDimensions(out, "image/png")).toEqual(readDimensions(new Uint8Array(AD), "image/png"));
    expect(Buffer.from(out).equals(AD)).toBe(false);
    expect(await stampNotice(new Uint8Array([1, 2, 3]), "image/png")).toBeNull();
  });

  it("rejects a reference file that is not really an image, before anything is queued", async () => {
    const { repo } = await setup();
    expect(await run(repo, fakeProvider(["ok"]), { requestId: crypto.randomUUID(), job: image, uploads: [{ role: "urun", bytes: new Uint8Array(MP4), mime: "image/png" }] })).toMatchObject({ ok: false });
    expect(await repo.listGenaiJobs()).toEqual([]);
  });

  it("holds the credits of open jobs and allows five at a time", async () => {
    const { startGenai } = await import("@/lib/genai/service");
    const { repo } = await setup(7);
    const balance = await repo.getBalance();
    const p = fakeProvider(["ok"]);
    const start = (count: number) => startGenai(repo, p, { requestId: crypto.randomUUID(), job: { ...image, count }, uploads: [] });
    for (let left = balance - 1; left > 0; left -= Math.min(4, left)) expect(await start(Math.min(4, left))).toMatchObject({ ok: true });
    // One credit is still free on paper; two more pictures would promise the same credits twice.
    expect(await start(2)).toMatchObject({ ok: false, error: expect.stringContaining("ayrılmış") });
    expect(await repo.getBalance()).toBe(balance);

    const rich = await setup(50);
    const five = async () => startGenai(rich.repo, p, { requestId: crypto.randomUUID(), job: image, uploads: [] });
    for (let i = 0; i < 5; i++) expect(await five()).toMatchObject({ ok: true });
    expect(await five()).toMatchObject({ ok: false, error: expect.stringContaining("en fazla 5 üretim") });
  });

  it("never sends a request twice: a job whose server died is closed as uncertain and not charged", async () => {
    const { startGenai, runGenaiJobs, genaiState } = await import("@/lib/genai/service");
    const { repo, admin } = await setup();
    const start = await repo.getBalance();
    const p = fakeProvider(["ok"]);
    const requestId = crypto.randomUUID();
    const r = await startGenai(repo, p, { requestId, job: image, uploads: [photo()] });
    if (!r.ok) throw new Error(r.error);
    // The first server takes the job, marks the paid call and dies.
    expect(await admin.claimGenaiJobs(1, 0, r.jobId!)).toHaveLength(1);
    expect(await admin.markJobDispatched(r.jobId!)).toBe(true);
    expect(await admin.markJobDispatched(r.jobId!)).toBe(false);
    await new Promise((x) => setTimeout(x, 5));
    expect(await runGenaiJobs({ provider: p as never })).toMatchObject({ claimed: 1, failed: 1 });
    expect(p.calls).toHaveLength(0);
    expect(await genaiState(repo, requestId)).toMatchObject({ status: "failed", message: expect.stringContaining("İki kez ücret çıkmasın") });
    expect(await repo.getBalance()).toBe(start);
    expect(await admin.listSpend("2000-01-01")).toMatchObject([{ status: "uncertain", op: "ai_image", credits: 0 }]);
  });

  it("two workers never take the same job, and a job left by a closed page is finished by the cron worker", async () => {
    const { startGenai, runGenaiJobs, genaiState } = await import("@/lib/genai/service");
    const { repo } = await setup();
    const p = fakeProvider(["ok"]);
    const requestId = crypto.randomUUID();
    await startGenai(repo, p, { requestId, job: image, uploads: [] });
    expect(await genaiState(repo, requestId)).toMatchObject({ status: "queued" });
    const [a, b] = await Promise.all([runGenaiJobs({ provider: p as never }), runGenaiJobs({ provider: p as never })]);
    expect(a.claimed + b.claimed).toBe(1);
    expect(p.calls).toHaveLength(1);
    expect(await genaiState(repo, requestId)).toMatchObject({ status: "done", charged: 1 });
  });

  it("records the cost, stops at the monthly limit and frees it again when a call was not billed", async () => {
    const { repo, admin, userId } = await setup();
    expect(await run(repo, fakeProvider(["ok"]), { requestId: crypto.randomUUID(), job: { ...image, count: 2 } })).toMatchObject({ ok: true });
    expect(await admin.listSpend("2000-01-01")).toMatchObject([{ provider: "gemini", op: "ai_image", model: "test-model", usd: 0.0672, credits: 2, status: "spent" }]);
    await admin.setMonthlyLimit({ adminId: userId, usd: 0.11 });
    const p = fakeProvider(["ok"]);
    expect(await run(repo, p, { requestId: crypto.randomUUID(), job: { ...image, count: 2 } })).toMatchObject({ ok: false, error: expect.stringContaining("geçici olarak kapalı") });
    expect(p.calls).toHaveLength(0);
    // Rejected before generation: the reserved amount is released, so the next one fits.
    expect(await run(repo, fakeProvider(["fail"]), { requestId: crypto.randomUUID(), job: image })).toMatchObject({ ok: false });
    expect(await run(repo, fakeProvider(["ok"]), { requestId: crypto.randomUUID(), job: image })).toMatchObject({ ok: true });
    expect(await run(repo, fakeProvider(["ok"]), { requestId: crypto.randomUUID(), job: image })).toMatchObject({ ok: false });
    expect((await admin.listAudit(20)).some((x) => x.action === "monthly_limit")).toBe(true);
  });

  it("uses saved brand photos with their roles and keeps them after the job", async () => {
    const { repo } = await setup();
    const brandId = await repo.createBrand({ name: "Deneme", sector: "genel" } as never);
    const brand = typeof brandId === "string" ? brandId : (await repo.listBrands())[0].id;
    const add = (role: "urun" | "stil", name: string) => repo.addBrandReference({ brandId: brand, role, name, bytes: new Uint8Array(AD), mime: "image/png", ext: "png", consent: false });
    const [a, b] = [await add("urun", "Şişe"), await add("stil", "Sabah ışığı")];
    if (a.status !== "created" || b.status !== "created") throw new Error("not saved");
    const p = fakeProvider(["ok"]);
    expect(await run(repo, p, { requestId: crypto.randomUUID(), job: image, referenceIds: [a.id, b.id], brandId: brand })).toMatchObject({ ok: true });
    expect(p.calls[0].refs).toHaveLength(2);
    expect(p.calls[0].prompt).toContain("Attached image 1 is the product");
    expect(p.calls[0].prompt).toContain("Attached image 2 is a style reference");
    expect(await repo.readBrandReference(a.id)).not.toBeNull();
    expect(await run(repo, p, { requestId: crypto.randomUUID(), job: image, referenceIds: [crypto.randomUUID()] })).toMatchObject({ ok: false });
  });

  it("makes more pictures in the style of an own result, never of someone else's", async () => {
    const { repo } = await setup();
    const first = await run(repo, fakeProvider(["ok"], AD), { requestId: crypto.randomUUID(), job: image });
    if (!first.ok) throw new Error(first.error);
    const p = fakeProvider(["ok"], AD);
    expect(await run(repo, p, { requestId: crypto.randomUUID(), job: { ...image, count: 3, from: 1 }, approvedId: first.state.id })).toMatchObject({ ok: true, state: { charged: 3 } });
    expect(p.calls[0].prompt).toContain("style reference");
    expect(p.calls.map((c) => /Variation (\d)/.exec(c.prompt)?.[1])).toEqual(["2", "3", "4"]);
    expect(await run(repo, p, { requestId: crypto.randomUUID(), job: image, approvedId: crypto.randomUUID() })).toMatchObject({ ok: false });
  });
});
