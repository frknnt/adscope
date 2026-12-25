import { timingSafeEqual } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { runCalibration } from "@/lib/calibration/service";

export const maxDuration = 120;

/**
 * Monthly calibration of the quality sub-scores (P13.2). Call with `Authorization: Bearer $CRON_SECRET`.
 * Uses only reports whose owner opted in and only writes totals; weights never change by themselves.
 */
async function handle(request: NextRequest) {
  const secret = process.env.CRON_SECRET ?? "";
  const given = (request.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
  const ok = secret.length >= 16 && given.length === secret.length && timingSafeEqual(Buffer.from(given), Buffer.from(secret));
  if (!ok) return new NextResponse(null, { status: 401 });
  const r = await runCalibration();
  if (r.status === "error") {
    console.error("[calibration] save_failed");
    return NextResponse.json({ ok: false }, { status: 500 });
  }
  return NextResponse.json({ ok: true, ...r });
}

export const GET = handle;
export const POST = handle;
