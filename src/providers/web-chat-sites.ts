import type { ChatSite } from '../browser/browser-chat.ts';

export const WEB_CHAT_SITES: ChatSite[] = [];

export function siteForUrl(url: string, sites: ChatSite[] = WEB_CHAT_SITES) {
  const host = new URL(url).hostname;
  return sites.find(site => new URL(site.url).hostname === host);
}
