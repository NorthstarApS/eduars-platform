// Danish source texts for system mails. Track 5 owns translations.

export type MailContent = { subject: string; text: string; html: string };

function escapeHtml(text: string): string {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

export function renderSystemHtml(title: string, paragraphs: string[], action?: { label: string; url: string }): string {
  const bodyHtml = paragraphs.map((p) => `<p style="margin:0 0 12px;line-height:1.5;color:#1f2937">${escapeHtml(p)}</p>`).join("");
  const actionHtml = action
    ? `<p style="margin:18px 0"><a href="${escapeHtml(action.url)}" style="display:inline-block;background:#1d4ed8;color:#ffffff;text-decoration:none;padding:10px 18px;font-weight:600">${escapeHtml(action.label)}</a></p>`
    : "";
  return `<!doctype html><html lang="da"><body style="font-family:system-ui,-apple-system,sans-serif;background:#f8fafc;padding:24px"><div style="max-width:560px;margin:0 auto;background:#ffffff;border:1px solid #e2e8f0;padding:24px"><h1 style="margin:0 0 16px;font-size:20px;color:#0f172a">${escapeHtml(title)}</h1>${bodyHtml}${actionHtml}<p style="margin:20px 0 0;font-size:12px;color:#64748b">Sendt af Eduars. Du kan ikke svare på denne e-mail.</p></div></body></html>`;
}

function compose(subject: string, paragraphs: string[], action?: { label: string; url: string }): MailContent {
  const text = [...paragraphs, ...(action ? [`${action.label}:\n${action.url}`] : [])].join("\n\n");
  return { subject, text, html: renderSystemHtml(subject, paragraphs, action) };
}

export const mailTexts = {
  verification: (url: string) =>
    compose(
      "Bekræft din e-mail til Eduars",
      [
        "Velkommen til Eduars.",
        "Bekræft din e-mailadresse for at aktivere din konto. Linket virker i 1 time.",
        "Har du ikke oprettet en konto, kan du se bort fra denne e-mail.",
      ],
      { label: "Bekræft e-mail", url },
    ),
  passwordReset: (url: string) =>
    compose(
      "Nulstil adgangskode til Eduars",
      [
        "Vi har modtaget en anmodning om at nulstille adgangskoden til din Eduars-konto.",
        "Linket virker i 1 time og kan kun bruges én gang. Når du vælger en ny adgangskode, bliver du logget ud på alle enheder.",
        "Har du ikke bedt om det, kan du se bort fra denne e-mail. Din adgangskode er ikke ændret.",
      ],
      { label: "Vælg ny adgangskode", url },
    ),
  magicLink: (url: string) =>
    compose(
      "Log ind på Eduars",
      [
        "Brug linket til at logge ind på Eduars uden adgangskode. Det virker i 5 minutter og kan kun bruges én gang.",
        "Har du ikke bedt om det, kan du se bort fra denne e-mail.",
      ],
      { label: "Log ind på Eduars", url },
    ),
  welcome: (name: string) =>
    compose("Velkommen til Eduars", [
      `${name.trim() ? `Hej ${name.trim()}, ` : ""}din Eduars-konto er klar til brug.`,
      "Du kan nu gemme dine klasser, tavler, lektioner og stationsplaner og bruge dem på flere enheder.",
    ]),
  securityNotice: (eventSummary: string) =>
    compose("Sikkerhedsmeddelelse fra Eduars", [
      eventSummary,
      "Var det ikke dig, skal du straks nulstille din adgangskode på Eduars' kontoside.",
    ]),
  existingAccount: () =>
    compose("Du har allerede en Eduars-konto", [
      "Nogen har forsøgt at oprette en konto med din e-mailadresse, men du har allerede en.",
      "Var det dig, kan du logge ind eller nulstille din adgangskode på Eduars' kontoside. Ellers behøver du ikke gøre noget.",
    ]),
};

export const securityEvents = {
  passwordReset: "Adgangskoden til din Eduars-konto er blevet nulstillet, og alle enheder er logget ud.",
  passwordChanged: "Adgangskoden til din Eduars-konto er blevet ændret, og dine andre enheder er logget ud.",
};
