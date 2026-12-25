import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser, getRepo } from "@/lib/data";
import { thumbnail } from "@/lib/genai/pixels";

type Ctx = { params: Promise<{ id: string }> };

async function ownId(ctx: Ctx) {
  const id = z.uuid().safeParse((await ctx.params).id);
  return id.success && (await getCurrentUser()) ? id.data : null;
}

/** Small preview of a saved reference photo, for its owner only. */
export async function GET(_req: Request, ctx: Ctx) {
  const id = await ownId(ctx);
  const ref = id ? await getRepo().readBrandReference(id) : null;
  const small = ref ? await thumbnail(ref.bytes, 320) : null;
  if (!small) return new NextResponse(null, { status: 404 });
  return new NextResponse(Buffer.from(small), {
    headers: { "Content-Type": "image/webp", "Cache-Control": "private, max-age=3600", "X-Content-Type-Options": "nosniff", "Content-Security-Policy": "default-src 'none'; sandbox" },
  });
}

export async function DELETE(_req: Request, ctx: Ctx) {
  const id = await ownId(ctx);
  const ok = id ? await getRepo().deleteBrandReference(id) : false;
  return NextResponse.json({ ok }, { status: ok ? 200 : 404 });
}
