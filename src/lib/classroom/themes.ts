export type ThemeId = "playful" | "studio" | "focus";
export type ModeId = "studio" | "classroom" | "student";
export type UiLang = "da" | "en" | "de" | "sv" | "nb";

export const THEMES: { id: ThemeId; trin: string }[] = [
  { id: "playful", trin: "indskoling" },
  { id: "studio", trin: "mellemtrin" },
  { id: "focus", trin: "udskoling" },
];

export const LANGS: { id: UiLang; label: string }[] = [
  { id: "da", label: "Dansk" },
  { id: "en", label: "English" },
  { id: "de", label: "Deutsch" },
  { id: "sv", label: "Svenska" },
  { id: "nb", label: "Norsk" },
];

export function localeToUiLang(locale: string): UiLang {
  if (locale.startsWith("en")) return "en";
  if (locale.startsWith("de")) return "de";
  if (locale.startsWith("sv")) return "sv";
  if (locale.startsWith("nb") || locale.startsWith("no")) return "nb";
  return "da";
}

export function uiLangToLocale(lang: UiLang): "da-dk" | "en-gb" | "de-de" | "sv-se" | "nb-no" {
  if (lang === "en") return "en-gb";
  if (lang === "de") return "de-de";
  if (lang === "sv") return "sv-se";
  if (lang === "nb") return "nb-no";
  return "da-dk";
}

export function uiLangToHtmlLang(lang: UiLang): string {
  if (lang === "en") return "en-GB";
  if (lang === "de") return "de-DE";
  if (lang === "sv") return "sv-SE";
  if (lang === "nb") return "nb-NO";
  return "da-DK";
}
