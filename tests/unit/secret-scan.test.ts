import { describe, expect, it } from "vitest";
import { findSecrets } from "../../scripts/secret-scan";

const kinds = (text: string, name = "src/a.ts") => findSecrets(name, text).map((s) => s.kind);
// Joined at run time, so this file itself stays clean.
const j = (...parts: string[]) => parts.join("");

describe("secret scan", () => {
  it("finds the keys this project uses", () => {
    expect(kinds(j("const k = 'sk-", "ant-", "a".repeat(40), "'"))).toEqual(["Anthropic anahtarı"]);
    expect(kinds(j("AIz", "a", "B".repeat(35)))).toEqual(["Google API anahtarı"]);
    expect(kinds(j("sb_", "secret_", "x".repeat(30)))).toEqual(["Supabase gizli anahtarı"]);
    expect(kinds(j("-----BEGIN ", "PRIVATE KEY-----"))).toEqual(["Özel anahtar"]);
    expect(kinds(j("postgres://u:", "cokgizli1", "@db.ornek.com/x"))).toEqual(["Şifreli veritabanı adresi"]);
    const part = (o: object) => Buffer.from(JSON.stringify(o)).toString("base64url");
    const jwt = (role: string) => [part({ alg: "HS256", typ: "JWT" }), part({ role, iss: "supabase" }), "s".repeat(43)].join(".");
    expect(kinds(jwt("service_role"))).toEqual(["Supabase service_role anahtarı"]);
    expect(kinds(jwt("anon"))).toEqual([]);
  });

  it("wants empty secrets in the example file and leaves normal code alone", () => {
    expect(findSecrets(".env.example", "APP_MODE=demo\nGEMINI_API_KEY=\nCRON_SECRET=abc")).toEqual([{ line: 3, kind: "Örnek dosyada dolu gizli değer" }]);
    expect(kinds("const requestId = crypto.randomUUID(); // task-list sk-short postgres://postgres:postgres@127.0.0.1")).toEqual([]);
    expect(kinds(j("sk-", "ant-", "a".repeat(40), " // gizli-tarama: ornek"))).toEqual([]);
  });
});
