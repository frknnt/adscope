import type { EmailOtpType } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { NextResponse, type NextRequest } from "next/server";
import { RECOVERY_COOKIE, RECOVERY_TTL_SEC, recoveryProof } from "@/lib/auth/recovery";
import { getSessionRepo } from "@/lib/data";
import { supabaseConfig } from "@/lib/env";
import { createUserClient } from "@/lib/supabase/server";

const TYPES: EmailOtpType[] = ["signup", "email", "email_change", "invite", "magiclink"];

/** Email confirmation link target (token_hash flow). */
export async function GET(request: NextRequest) {
  const url = request.nextUrl;
  const tokenHash = url.searchParams.get("token_hash");
  const type = url.searchParams.get("type") as EmailOtpType | null;
  const fail = NextResponse.redirect(new URL("/giris?durum=dogrulama-hatasi", url.origin));
  if (type === "recovery") {
    const user = tokenHash ? await getSessionRepo().confirmPasswordReset(tokenHash) : null;
    if (!user) return NextResponse.redirect(new URL("/sifremi-unuttum?durum=gecersiz", url.origin));
    (await cookies()).set(RECOVERY_COOKIE, recoveryProof(user.id), {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: RECOVERY_TTL_SEC,
    });
    return NextResponse.redirect(new URL("/sifre-yenile", url.origin));
  }
  if (!supabaseConfig() || !tokenHash || !type || !TYPES.includes(type)) return fail;

  const supabase = await createUserClient();
  const { error } = await supabase.auth.verifyOtp({ token_hash: tokenHash, type });
  if (error) return fail;
  return NextResponse.redirect(new URL("/panel/baslangic", url.origin));
}
