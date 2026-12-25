import { bulkUrl, checkUrl, getSite, pinUrl } from "./shared.js";

const MENU_TEXT = "adscope-check-selection";
const MENU_PAGE = "adscope-check-page";
const MENU_PIN = "adscope-pin-page";
const MENU_BULK = "adscope-bulk-selection";

chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.removeAll(() => {
    chrome.contextMenus.create({ id: MENU_TEXT, title: "Seçili metni AdScope ile kontrol et", contexts: ["selection"] });
    // Only the text the user selected travels, in the URL fragment; no new permission is needed.
    chrome.contextMenus.create({ id: MENU_BULK, title: "Bu sayfadaki seçili metinleri toplu kontrole gönder", contexts: ["selection"] });
    chrome.contextMenus.create({
      id: MENU_PAGE,
      title: "Bu sayfayı açılış sayfası olarak kontrol et",
      contexts: ["page"],
      documentUrlPatterns: ["https://*/*", "http://*/*"],
    });
    // Works on a link or on the page itself; only the address is passed on.
    chrome.contextMenus.create({ id: MENU_PIN, title: "Panoma kaydet", contexts: ["page", "link"], documentUrlPatterns: ["https://*/*", "http://*/*"] });
  });
});

chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  const site = await getSite();
  if (!site) {
    // Not configured yet: open the popup page in a tab so the user can enter the site address.
    await chrome.tabs.create({ url: chrome.runtime.getURL("popup.html?ayar=1") });
    return;
  }
  let url = null;
  if (info.menuItemId === MENU_TEXT && info.selectionText) url = checkUrl(site, { text: info.selectionText });
  // info.pageUrl is part of the click itself; tab.url would need an extra permission.
  if (info.menuItemId === MENU_PAGE && info.pageUrl) url = checkUrl(site, { landing: info.pageUrl });
  if (info.menuItemId === MENU_PIN) url = pinUrl(site, info.linkUrl || info.pageUrl || "");
  if (info.menuItemId === MENU_BULK && info.selectionText) url = bulkUrl(site, info.selectionText);
  if (url) await chrome.tabs.create({ url, index: tab ? tab.index + 1 : undefined });
});
