import { readFileSync } from "node:fs";
import { expect, it } from "vitest";

const css = readFileSync("src/app/globals.css", "utf8");
const values = (selector: string) => {
  const from = css.indexOf(selector);
  const body = css.slice(css.indexOf("{", from) + 1, css.indexOf("}", css.indexOf("--mark-info", from)));
  return Object.fromEntries([...body.matchAll(/(--[a-z0-9-]+):\s*([^;]+(?:;utf8[^;]*)?);/g)].map((m) => [m[1], m[2]]));
};

it("the dark panel and the device-following panel use the same values", () => {
  const dark = values(':root:has([data-surface="panel"][data-root]:not(');
  const system = values(':root:has([data-surface="panel"][data-root][data-theme="sistem"])');
  expect(Object.keys(dark).length).toBeGreaterThan(25);
  expect(system).toEqual(dark);
});

it("every panel token also has a light value", () => {
  const light = values("\n:root {");
  expect(Object.keys(light).sort()).toEqual(expect.arrayContaining(Object.keys(values(':root:has([data-surface="panel"][data-root]:not('))));
});
