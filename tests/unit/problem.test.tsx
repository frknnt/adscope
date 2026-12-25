import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import SiteError from "@/app/(site)/error";
import PanelError from "@/app/panel/error";
import { Marker } from "@/components/marker";

it("error pages show a reference code but never the technical message", () => {
  const error = Object.assign(new Error("relation public.analyses does not exist"), { digest: "1234567" });
  for (const Page of [SiteError, PanelError]) {
    const html = renderToStaticMarkup(<Page error={error} retry={() => {}} />);
    expect(html).toContain("1234567");
    expect(html).toContain("Yeniden dene");
    expect(html).not.toContain("relation");
  }
  expect(renderToStaticMarkup(<PanelError error="x" retry={() => {}} />)).not.toContain("Destek yazarken");
});

it("a mark names its level in words unless the level is already written", () => {
  expect(renderToStaticMarkup(<Marker level="high">garantili</Marker>)).toMatch(/<mark class="marker marker-high[^>]*><span class="sr-only[^>]*>Yüksek risk: <\/span>garantili<\/mark>/);
  expect(renderToStaticMarkup(<Marker level="mid" silent>en iyi</Marker>)).not.toContain("sr-only");
});
