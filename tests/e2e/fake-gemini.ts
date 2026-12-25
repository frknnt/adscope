import { readFileSync } from "node:fs";
import { createServer, type Server } from "node:http";

export const PNG = readFileSync("tests/fixtures/ad.png");
const MP4 = Buffer.concat([Buffer.from([0, 0, 0, 0x18]), Buffer.from("ftypmp42"), Buffer.alloc(2000, 1)]);

export interface GeminiCall {
  key: string;
  body: { model: string; input: { type: string; text?: string; mime_type?: string; data?: string }[]; response_format: Record<string, string> };
}

/** Fake Gemini Interactions API on the port configured in playwright.config.ts. No real provider is called. */
export function fakeGemini() {
  let server: Server;
  const state = { received: [] as GeminiCall[], failNext: 0, delayMs: 0 };
  return Object.assign(state, {
    async start() {
      server = createServer(async (req, res) => {
        const chunks: Buffer[] = [];
        for await (const c of req) chunks.push(c as Buffer);
        const body = JSON.parse(Buffer.concat(chunks).toString("utf8") || "{}");
        state.received.push({ key: String(req.headers["x-goog-api-key"] ?? ""), body });
        if (state.failNext > 0) {
          state.failNext -= 1;
          return res.writeHead(429, { "content-type": "application/json" }).end("{}");
        }
        if (state.delayMs) await new Promise((r) => setTimeout(r, state.delayMs));
        const video = body.response_format?.type === "video";
        res.writeHead(200, { "content-type": "application/json" }).end(
          JSON.stringify({ id: "i1", object: "interaction", status: "completed", steps: [{ type: "model_output", content: [{ type: video ? "video" : "image", mime_type: video ? "video/mp4" : "image/png", data: (video ? MP4 : PNG).toString("base64") }] }] }),
        );
      });
      await new Promise<void>((r) => server.listen(3196, "127.0.0.1", r));
    },
    async stop() {
      server.closeAllConnections();
      await new Promise<void>((r) => server.close(() => r()));
    },
  });
}
