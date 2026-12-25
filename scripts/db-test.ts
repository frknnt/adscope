/**
 * Database authorization tests on a plain PostgreSQL server, without Docker or Supabase:
 *   npm run test:db               all checks
 *   npm run test:db -- --update   accept new client grants (rewrites tests/db/grants.txt)
 *
 * Starts a throwaway server in a temporary folder (a Unix socket only, no network port), applies
 * tests/db/platform.sql and every migration, then checks grants, ownership and the job queue under
 * parallel workers. It never connects to an existing database.
 */
import { execFileSync, spawn, spawnSync } from "node:child_process";
import { chownSync, existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const GRANTS = "tests/db/grants.txt";

function findBin(): string {
  const debian = existsSync("/usr/lib/postgresql") ? readdirSync("/usr/lib/postgresql").map(Number).filter((v) => v >= 15).sort((a, b) => b - a).map((v) => `/usr/lib/postgresql/${v}/bin`) : [];
  const own = spawnSync("pg_config", ["--bindir"], { encoding: "utf8" }).stdout?.trim();
  const bin = [process.env.PG_BIN, ...debian, own].find((d) => d && existsSync(join(d, "initdb")));
  if (!bin) throw new Error("PostgreSQL 15 veya üstü bulunamadı. Kur ya da PG_BIN ile bin klasörünü göster.");
  return bin;
}

const bin = findBin();
const dir = mkdtempSync(join(tmpdir(), "adscope-db-"));
// PostgreSQL refuses to run as root, so a root shell (containers) hands it to the postgres user.
const root = process.getuid?.() === 0;
const id = (flag: string) => Number(execFileSync("id", [flag, "postgres"], { encoding: "utf8" }));
const as = root ? { uid: id("-u"), gid: id("-g") } : {};
if (root) chownSync(dir, as.uid!, as.gid!);
const data = join(dir, "data");
const env = { ...process.env, PGHOST: dir, PGPORT: "5432", PGUSER: "postgres", PGDATABASE: "postgres", PGCLIENTENCODING: "UTF8" };
for (const k of ["PGSERVICE", "PGPASSWORD", "PGHOSTADDR", "PGOPTIONS"]) delete (env as Record<string, string | undefined>)[k];
const pg = (cmd: string, args: string[]) => execFileSync(join(bin, cmd), args, { ...as, env, cwd: dir, stdio: ["ignore", "pipe", "pipe"], encoding: "utf8" });
const PSQL = ["-X", "-q", "-v", "ON_ERROR_STOP=1", "-A", "-t"];

/** Runs SQL through psql; the first error stops the whole test. */
function sql(text: string, label: string): string {
  const r = spawnSync(join(bin, "psql"), [...PSQL, "-f", "-"], { ...as, env, cwd: dir, input: text, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
  if (r.status !== 0) throw new Error(`${label}\n${r.stderr.split("\n").filter((l) => /ERROR|FAILED|DETAIL|HINT/.test(l)).join("\n") || r.stderr}`);
  return r.stdout + (label === "yetki" ? r.stderr : "");
}
const parallel = (text: string) =>
  new Promise<string>((resolve, reject) => {
    const p = spawn(join(bin, "psql"), [...PSQL, "-c", text], { ...as, env, cwd: dir });
    let out = "";
    let err = "";
    p.stdout.on("data", (d) => (out += d));
    p.stderr.on("data", (d) => (err += d));
    p.on("close", (code) => (code === 0 ? resolve(out.trim()) : reject(new Error(err))));
  });
const check = (ok: boolean, what: string) => {
  if (!ok) throw new Error(`FAILED: ${what}`);
  console.log(`ok: ${what}`);
};

async function main() {
  pg("initdb", ["-D", data, "-U", "postgres", "-A", "trust", "-E", "UTF8", "--locale=C.UTF-8", "--no-sync"]);
  pg("pg_ctl", ["-D", data, "-w", "-l", join(dir, "log"), "-o", `-c listen_addresses='' -k ${dir} -c fsync=off -c max_connections=40`, "start"]);

  sql(readFileSync("tests/db/platform.sql", "utf8"), "tests/db/platform.sql");
  const migrations = readdirSync("supabase/migrations").filter((f) => f.endsWith(".sql")).sort();
  // Each file in one transaction, as the Supabase CLI does.
  for (const f of migrations) sql(`begin;\n${readFileSync(join("supabase/migrations", f), "utf8")}\ncommit;`, f);
  console.log(`${migrations.length} geçiş dosyası boş veritabanına uygulandı.`);

  const now = sql(readFileSync("tests/db/grants.sql", "utf8"), "grants.sql").trim().split("\n");
  if (process.argv.includes("--update")) writeFileSync(GRANTS, `${now.join("\n")}\n`);
  const known = existsSync(GRANTS) ? readFileSync(GRANTS, "utf8").trim().split("\n") : [];
  const added = now.filter((l) => !known.includes(l));
  const gone = known.filter((l) => !now.includes(l));
  if (added.length || gone.length)
    throw new Error(`İstemci yetkileri ${GRANTS} ile aynı değil.\n${[...added.map((l) => `+ ${l}`), ...gone.map((l) => `- ${l}`)].join("\n")}\nBu değişiklik bilerek yapıldıysa: npm run test:db -- --update`);
  check(true, `istemci yetkileri listeyle aynı (${now.length} satır)`);

  const out = sql(readFileSync("tests/db/authorization.sql", "utf8"), "yetki");
  console.log([...out.matchAll(/ok: .*/g)].map((m) => m[0]).join("\n"));

  // Parallel workers and parallel starts need separate connections, so they are driven from here.
  const user = "00000000-0000-4000-8000-0000000000f1";
  sql(`insert into auth.users (id, email) values ('${user}', 'p@example.com');
       insert into public.credit_ledger (user_id, delta, reason, idempotency_key) values ('${user}', 5, 'admin_adjustment', 'test:p');`, "hazırlık");
  const enqueue = (i: number, cost: number) => parallel(`select status from public.enqueue_genai_job('${user}', '00000000-0000-4000-8000-0000000001${String(i).padStart(2, "0")}', 'ai_image', 'm', ${cost}, 0.03, '{}')`);
  const starts = await Promise.all(Array.from({ length: 8 }, (_, i) => enqueue(i, 2)));
  const free = Number(sql(`select sum(delta) from public.credit_ledger where user_id = '${user}'`, "bakiye"));
  check(starts.filter((s) => s === "created").length === Math.min(5, Math.floor(free / 2)), "aynı anda gelen istekler aynı krediyi iki kez ayıramaz");
  const claims = (await Promise.all(Array.from({ length: 6 }, () => parallel("select id from public.claim_genai_jobs(2, 60)")))).flatMap((c) => c.split("\n").filter(Boolean));
  check(claims.length > 0 && new Set(claims).size === claims.length, "bir üretimi aynı anda iki işçi alamaz");
}

main()
  .then(() => console.log("Veritabanı yetki testleri geçti."))
  .catch((e: Error) => {
    console.error(e.message);
    process.exitCode = 1;
  })
  .finally(() => {
    spawnSync(join(bin, "pg_ctl"), ["-D", data, "-m", "immediate", "stop"], { ...as, env, cwd: dir });
    rmSync(dir, { recursive: true, force: true });
  });
