import type { Metadata } from "next";
import { emailConfigured } from "@/lib/email/provider";
import { appMode, dataBackend } from "@/lib/env";
import { AuthAside } from "../aside";
import { RequestResetForm } from "../auth-forms";

export const metadata: Metadata = { title: "Şifremi unuttum" };

export default async function ForgotPasswordPage({ searchParams }: { searchParams: Promise<{ durum?: string }> }) {
  const sp = await searchParams;
  // The in-memory demo has no real mailbox unless Resend is set; say so instead of promising an e-mail.
  const noMail = appMode() === "demo" && dataBackend() === "memory" && !emailConfigured();
  return (
    <>
      <div>
        <h1 className="font-display text-4xl">Şifremi unuttum</h1>
        <p className="mt-3 text-ink-soft">Hesabının e-posta adresini yaz, yeni şifre belirleyeceğin bağlantıyı gönderelim.</p>
        {sp.durum === "gecersiz" ? (
          <p role="alert" className="mt-6 rounded-xl bg-risk-high-tint px-4 py-3 text-body font-medium text-risk-high">
            Bağlantı geçersiz, kullanılmış ya da süresi dolmuş. Aşağıdan yenisini iste.
          </p>
        ) : null}
        {noMail ? <p className="mt-6 rounded-xl bg-risk-mid-tint px-4 py-3 text-body text-risk-mid">Demo modunda gerçek e-posta gönderilmez.</p> : null}
        <div className="mt-8">
          <RequestResetForm />
        </div>
      </div>
      <AuthAside />
    </>
  );
}
