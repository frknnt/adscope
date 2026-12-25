import type { Metadata } from "next";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { RECOVERY_COOKIE, verifyRecoveryProof } from "@/lib/auth/recovery";
import { getCurrentUser } from "@/lib/data";
import { AuthAside } from "../aside";
import { NewPasswordForm } from "../auth-forms";

export const metadata: Metadata = { title: "Yeni şifre belirle" };

export default async function NewPasswordPage() {
  const user = await getCurrentUser();
  if (!user || !verifyRecoveryProof((await cookies()).get(RECOVERY_COOKIE)?.value, user.id)) redirect("/sifremi-unuttum?durum=gecersiz");
  return (
    <>
      <div>
        <h1 className="font-display text-4xl">Yeni şifre belirle</h1>
        <p className="mt-3 text-ink-soft">{user.email} hesabı için. Kaydedince diğer cihazlardaki oturumların kapanır.</p>
        <div className="mt-8">
          <NewPasswordForm />
        </div>
      </div>
      <AuthAside />
    </>
  );
}
