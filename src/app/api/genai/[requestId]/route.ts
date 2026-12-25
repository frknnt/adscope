import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser, getRepo } from "@/lib/data";
import { genaiState } from "@/lib/genai/service";

/** Where one of the user's own generation requests stands (queued, running, failed or done with its files). */
export async function GET(_req: Request, ctx: { params: Promise<{ requestId: string }> }) {
  const headers = { "Cache-Control": "no-store" };
  if (!(await getCurrentUser())) return NextResponse.json({ ok: false, message: "Oturumunun süresi doldu. Lütfen yeniden giriş yap." }, { status: 401, headers });
  const id = z.uuid().safeParse((await ctx.params).requestId);
  const state = id.success ? await genaiState(getRepo(), id.data) : null;
  return state ? NextResponse.json({ ok: true, state }, { headers }) : NextResponse.json({ ok: false, message: "Bu üretim bulunamadı." }, { status: 404, headers });
}
