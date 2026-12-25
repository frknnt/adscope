/**
 * Looks for keys and passwords in the files Git tracks: `npm run scan:secrets`.
 * Prints the file, line and kind only, never the value itself. A line that must keep such a text
 * (a made-up test value) can say so with the comment `gizli-tarama: ornek`.
 */
import { execFileSync } from "node:child_process";
import { readFileSync, statSync } from "node:fs";
import { basename } from "node:path";
import { pathToFileURL } from "node:url";

const RULES: { kind: string; re: RegExp }[] = [
  { kind: "Anthropic anahtarı", re: /sk-ant-[A-Za-z0-9_-]{20,}/ },
  { kind: "OpenAI anahtarı", re: /\bsk-(?:proj-)?[A-Za-z0-9_-]{32,}/ },
  { kind: "Google API anahtarı", re: /\bAIza[0-9A-Za-z_-]{35}\b/ },
  { kind: "Supabase gizli anahtarı", re: /\bsb_secret_[A-Za-z0-9_-]{20,}/ },
  { kind: "Supabase erişim anahtarı", re: /\bsbp_[a-f0-9]{40}\b/ },
  { kind: "Resend anahtarı", re: /\bre_[A-Za-z0-9]{8,}_[A-Za-z0-9]{16,}\b/ },
  { kind: "GitHub anahtarı", re: /\b(?:gh[pousr]_[A-Za-z0-9]{36,}|github_pat_[A-Za-z0-9_]{50,})/ },
  { kind: "AWS anahtarı", re: /\b(?:AKIA|ASIA)[0-9A-Z]{16}\b/ },
  { kind: "Slack anahtarı", re: /\bxox[abprs]-[A-Za-z0-9-]{20,}/ },
  { kind: "Meta erişim anahtarı", re: /\bEAA[A-Za-z0-9]{60,}/ },
  { kind: "Photoroom anahtarı", re: /\b(?:sandbox_)?sk_pr_[A-Za-z0-9_]{20,}/ },
  { kind: "Özel anahtar", re: /-----BEGIN (?:[A-Z]+ )?PRIVATE KEY-----/ },
  { kind: "Şifreli veritabanı adresi", re: /\bpostgres(?:ql)?:\/\/[^\s:/@]+:(?!postgres@)[^\s:/@$<{[]{6,}@/ },
];
const ALLOW = /gizli-tarama: ornek/;

/** A signed token whose payload names the service role opens the whole database. */
function serviceJwt(line: string): boolean {
  return [...line.matchAll(/\beyJ[A-Za-z0-9_-]{10,}\.(eyJ[A-Za-z0-9_-]{10,})\.[A-Za-z0-9_-]{10,}/g)].some((m) => Buffer.from(m[1], "base64url").toString("utf8").includes("service_role"));
}

export function findSecrets(name: string, text: string): { line: number; kind: string }[] {
  const out: { line: number; kind: string }[] = [];
  const example = basename(name) === ".env.example";
  text.split("\n").forEach((l, i) => {
    if (ALLOW.test(l)) return;
    const kind = RULES.find((r) => r.re.test(l))?.kind ?? (serviceJwt(l) ? "Supabase service_role anahtarı" : null);
    if (kind) out.push({ line: i + 1, kind });
    // The example file shows names only; a filled-in secret there is someone's real one.
    else if (example && /^[A-Z0-9_]*(?:KEY|SECRET|TOKEN|PASSWORD)=\S/.test(l)) out.push({ line: i + 1, kind: "Örnek dosyada dolu gizli değer" });
  });
  return out;
}

function main() {
  const files = execFileSync("git", ["ls-files", "-z"], { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 }).split("\0").filter(Boolean);
  let found = 0;
  for (const f of files) {
    if (/^\.env(?!\.example$)/.test(basename(f))) {
      console.error(`${f}: ortam dosyası depoya eklenmiş`);
      found += 1;
      continue;
    }
    if (!statSync(f, { throwIfNoEntry: false })?.isFile()) continue;
    const bytes = readFileSync(f);
    if (bytes.subarray(0, 8000).includes(0)) continue; // binary
    for (const s of findSecrets(f, bytes.toString("utf8"))) {
      console.error(`${f}:${s.line}: ${s.kind}`);
      found += 1;
    }
  }
  if (found) {
    console.error(`${found} şüpheli değer bulundu. Gerçek bir anahtarsa sağlayıcıda hemen iptal et; dosyadan silmek yetmez.`);
    process.exit(1);
  }
  console.log(`${files.length} dosyada gizli anahtar bulunmadı.`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main();
