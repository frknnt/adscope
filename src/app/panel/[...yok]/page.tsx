import { notFound } from "next/navigation";

/** Unknown panel addresses answer 404 inside the panel instead of on the public site. */
export default function UnknownPanelPage() {
  notFound();
}
