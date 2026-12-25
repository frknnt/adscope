import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { seedSql } from "../../scripts/generate-seed";

it("supabase/seed.sql holds every rule card of the catalogue (run npm run db:seed:generate after a change)", () => {
  expect(readFileSync("supabase/seed.sql", "utf8") === seedSql()).toBe(true);
});
