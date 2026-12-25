import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { demoSessionSecret, supabaseConfig } from "@/lib/env";

/**
 * Proof that this browser just opened a valid password reset link. The new password form asks for no
 * current password, so a plain signed-in session is not enough: the signed, short-lived cookie set by
 * /auth/confirm must be there too and must belong to the same user.
 */
export const RECOVERY_COOKIE = "adscope_sifre";
export const RECOVERY_TTL_SEC = 15 * 60;

function mac(payload: string) {
  return createHmac("sha256", supabaseConfig()?.secretKey ?? demoSessionSecret()).update(`recovery:${payload}`).digest("hex");
}

export function recoveryProof(userId: string, nowMs = Date.now()) {
  const payload = `${userId}.${Math.floor(nowMs / 1000) + RECOVERY_TTL_SEC}`;
  return `${payload}.${mac(payload)}`;
}

export function verifyRecoveryProof(proof: string | undefined, userId: string, nowMs = Date.now()) {
  const [id, exp, sig] = (proof ?? "").split(".");
  if (id !== userId || !/^\d+$/.test(exp ?? "") || !/^[0-9a-f]{64}$/.test(sig ?? "")) return false;
  if (Number(exp) * 1000 < nowMs) return false;
  return timingSafeEqual(Buffer.from(sig, "hex"), Buffer.from(mac(`${id}.${exp}`), "hex"));
}
