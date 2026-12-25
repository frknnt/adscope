import "server-only";
import { cookies } from "next/headers";
import { ACTIVE_BRAND_COOKIE, MENU_COOKIE } from "./prefs-shared";

/**
 * Panel preferences kept in cookies, read on the server so the first paint is already right.
 * They only change what is preselected; every id is checked against the caller's own brands.
 */
export async function panelPrefs(brands: { id: string }[]): Promise<{ narrow: boolean; activeBrand: string | null }> {
  const jar = await cookies();
  const id = jar.get(ACTIVE_BRAND_COOKIE)?.value;
  return { narrow: jar.get(MENU_COOKIE)?.value === "dar", activeBrand: brands.some((b) => b.id === id) ? id! : null };
}
