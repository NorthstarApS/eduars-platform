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

export function uiLangToLocale(lang: UiLang): "da-dk" | "en-gb" | "de-de" | null {
  if (lang === "da") return "da-dk";
  if (lang === "en") return "en-gb";
  if (lang === "de") return "de-de";
  return null;
}
