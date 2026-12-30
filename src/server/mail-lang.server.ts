import { AsyncLocalStorage } from "node:async_hooks";
import type { UiLang } from "../lib/classroom/themes";
import { MAIL_LANG_HEADER } from "../lib/mail-lang";
import { isLocale } from "../lib/site";

const LANG = { "da-dk": "da", "en-gb": "en", "de-de": "de", "sv-se": "sv", "nb-no": "nb" } as const satisfies Record<string, UiLang>;
const current = new AsyncLocalStorage<UiLang | null>();

function langFromSegment(segment: string | null | undefined): UiLang | null {
  const value = (segment ?? "").toLowerCase();
  return isLocale(value) ? LANG[value] : null;
}

/** The language of the page a link leads to, taken from its path or its callbackURL. */
export function langFromLink(link: string): UiLang | null {
  try {
    const url = new URL(link, "http://local.invalid");
    const callback = url.searchParams.get("callbackURL");
    const target = callback ? new URL(callback, url) : url;
    return langFromSegment(target.pathname.split("/")[1]);
  } catch {
    return null;
  }
}

/** Mails sent while the request is handled, also in the background, use the language of the page that made it. */
export function withMailLang<T>(request: Request, run: () => T): T {
  return current.run(langFromSegment(request.headers.get(MAIL_LANG_HEADER)) ?? langFromLink(request.url), run);
}

export function currentMailLang(link?: string): UiLang {
  return current.getStore() ?? (link ? langFromLink(link) : null) ?? "da";
}
