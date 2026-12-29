import type { UiLang } from "../lib/classroom/themes";

// System mails in the five interface languages. de/sv/nb await editorial review.

export type MailContent = { subject: string; text: string; html: string };

function escapeHtml(text: string): string {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

export function renderSystemHtml(title: string, paragraphs: string[], action?: { label: string; url: string }, lang: UiLang = "da"): string {
  const bodyHtml = paragraphs.map((p) => `<p style="margin:0 0 12px;line-height:1.5;color:#1f2937">${escapeHtml(p)}</p>`).join("");
  const actionHtml = action
    ? `<p style="margin:18px 0"><a href="${escapeHtml(action.url)}" style="display:inline-block;background:#1d4ed8;color:#ffffff;text-decoration:none;padding:10px 18px;font-weight:600">${escapeHtml(action.label)}</a></p>`
    : "";
  return `<!doctype html><html lang="${lang}"><body style="font-family:system-ui,-apple-system,sans-serif;background:#f8fafc;padding:24px"><div style="max-width:560px;margin:0 auto;background:#ffffff;border:1px solid #e2e8f0;padding:24px"><h1 style="margin:0 0 16px;font-size:20px;color:#0f172a">${escapeHtml(title)}</h1>${bodyHtml}${actionHtml}<p style="margin:20px 0 0;font-size:12px;color:#64748b">Sendt af Eduars. Du kan ikke svare på denne e-mail.</p></div></body></html>`;
}

function compose(lang: UiLang, subject: string, paragraphs: string[], action?: { label: string; url: string }): MailContent {
  const text = [...paragraphs, ...(action ? [`${action.label}:\n${action.url}`] : [])].join("\n\n");
  return { subject, text, html: renderSystemHtml(subject, paragraphs, action, lang) };
}

type Copy = { subject: string; body: string[]; action?: string };
type MailPack = {
  verification: Copy;
  passwordReset: Copy;
  magicLink: Copy;
  welcome: { subject: string; hello: (name: string) => string; body: string[] };
  securityNotice: { subject: string; body: string };
  existingAccount: Copy;
  events: Record<keyof typeof securityEvents, string>;
};

/** Danish event texts double as keys, so callers do not need to know the language. */
export const securityEvents = {
  passwordReset: "Adgangskoden til din Eduars-konto er blevet nulstillet, og alle enheder er logget ud.",
  passwordChanged: "Adgangskoden til din Eduars-konto er blevet ændret, og dine andre enheder er logget ud.",
};

const PACK: Record<UiLang, MailPack> = {
  da: {
    verification: {
      subject: "Bekræft din e-mail til Eduars",
      body: [
        "Velkommen til Eduars.",
        "Bekræft din e-mailadresse for at aktivere din konto. Linket virker i 1 time.",
        "Har du ikke oprettet en konto, kan du se bort fra denne e-mail.",
      ],
      action: "Bekræft e-mail",
    },
    passwordReset: {
      subject: "Nulstil adgangskode til Eduars",
      body: [
        "Vi har modtaget en anmodning om at nulstille adgangskoden til din Eduars-konto.",
        "Linket virker i 1 time og kan kun bruges én gang. Når du vælger en ny adgangskode, bliver du logget ud på alle enheder.",
        "Har du ikke bedt om det, kan du se bort fra denne e-mail. Din adgangskode er ikke ændret.",
      ],
      action: "Vælg ny adgangskode",
    },
    magicLink: {
      subject: "Log ind på Eduars",
      body: [
        "Brug linket til at logge ind på Eduars uden adgangskode. Det virker i 5 minutter og kan kun bruges én gang.",
        "Har du ikke bedt om det, kan du se bort fra denne e-mail.",
      ],
      action: "Log ind på Eduars",
    },
    welcome: {
      subject: "Velkommen til Eduars",
      hello: (name) => `${name ? `Hej ${name}, ` : ""}din Eduars-konto er klar til brug.`,
      body: ["Du kan nu gemme dine klasser, tavler, lektioner og stationsplaner og bruge dem på flere enheder."],
    },
    securityNotice: {
      subject: "Sikkerhedsmeddelelse fra Eduars",
      body: "Var det ikke dig, skal du straks nulstille din adgangskode på Eduars' kontoside.",
    },
    existingAccount: {
      subject: "Du har allerede en Eduars-konto",
      body: [
        "Nogen har forsøgt at oprette en konto med din e-mailadresse, men du har allerede en.",
        "Var det dig, kan du logge ind eller nulstille din adgangskode på Eduars' kontoside. Ellers behøver du ikke gøre noget.",
      ],
    },
    events: securityEvents,
  },
  en: {
    verification: {
      subject: "Confirm your email for Eduars",
      body: [
        "Welcome to Eduars.",
        "Confirm your email address to activate your account. The link works for 1 hour.",
        "If you did not create an account, you can ignore this email.",
      ],
      action: "Confirm email",
    },
    passwordReset: {
      subject: "Reset your Eduars password",
      body: [
        "We have received a request to reset the password for your Eduars account.",
        "The link works for 1 hour and can only be used once. When you choose a new password, you are signed out on all devices.",
        "If you did not ask for this, you can ignore this email. Your password has not been changed.",
      ],
      action: "Choose a new password",
    },
    magicLink: {
      subject: "Sign in to Eduars",
      body: [
        "Use the link to sign in to Eduars without a password. It works for 5 minutes and can only be used once.",
        "If you did not ask for this, you can ignore this email.",
      ],
      action: "Sign in to Eduars",
    },
    welcome: {
      subject: "Welcome to Eduars",
      hello: (name) => `${name ? `Hello ${name}, your` : "Your"} Eduars account is ready to use.`,
      body: ["You can now save your classes, boards, lessons and station plans and use them on several devices."],
    },
    securityNotice: {
      subject: "Security notice from Eduars",
      body: "If this was not you, reset your password on the Eduars account page straight away.",
    },
    existingAccount: {
      subject: "You already have an Eduars account",
      body: [
        "Someone tried to create an account with your email address, but you already have one.",
        "If it was you, you can sign in or reset your password on the Eduars account page. Otherwise you do not need to do anything.",
      ],
    },
    events: {
      passwordReset: "The password for your Eduars account has been reset, and all devices have been signed out.",
      passwordChanged: "The password for your Eduars account has been changed, and your other devices have been signed out.",
    },
  },
  de: {
    verification: {
      subject: "Bestätige deine E-Mail-Adresse für Eduars",
      body: [
        "Willkommen bei Eduars.",
        "Bestätige deine E-Mail-Adresse, um dein Konto zu aktivieren. Der Link ist 1 Stunde gültig.",
        "Wenn du kein Konto erstellt hast, kannst du diese E-Mail ignorieren.",
      ],
      action: "E-Mail-Adresse bestätigen",
    },
    passwordReset: {
      subject: "Eduars-Passwort zurücksetzen",
      body: [
        "Wir haben eine Anfrage erhalten, das Passwort für dein Eduars-Konto zurückzusetzen.",
        "Der Link ist 1 Stunde gültig und kann nur einmal verwendet werden. Wenn du ein neues Passwort wählst, wirst du auf allen Geräten abgemeldet.",
        "Wenn du das nicht angefordert hast, kannst du diese E-Mail ignorieren. Dein Passwort wurde nicht geändert.",
      ],
      action: "Neues Passwort wählen",
    },
    magicLink: {
      subject: "Bei Eduars anmelden",
      body: [
        "Mit dem Link meldest du dich ohne Passwort bei Eduars an. Er ist 5 Minuten gültig und kann nur einmal verwendet werden.",
        "Wenn du das nicht angefordert hast, kannst du diese E-Mail ignorieren.",
      ],
      action: "Bei Eduars anmelden",
    },
    welcome: {
      subject: "Willkommen bei Eduars",
      hello: (name) => `${name ? `Hallo ${name}, dein` : "Dein"} Eduars-Konto ist einsatzbereit.`,
      body: ["Du kannst jetzt deine Klassen, Tafeln, Stunden und Stationspläne speichern und auf mehreren Geräten verwenden."],
    },
    securityNotice: {
      subject: "Sicherheitshinweis von Eduars",
      body: "Wenn du das nicht warst, setze dein Passwort sofort auf der Kontoseite von Eduars zurück.",
    },
    existingAccount: {
      subject: "Du hast bereits ein Eduars-Konto",
      body: [
        "Jemand hat versucht, mit deiner E-Mail-Adresse ein Konto zu erstellen, aber du hast bereits eines.",
        "Wenn du das warst, kannst du dich auf der Kontoseite von Eduars anmelden oder dein Passwort zurücksetzen. Andernfalls musst du nichts tun.",
      ],
    },
    events: {
      passwordReset: "Das Passwort für dein Eduars-Konto wurde zurückgesetzt, und alle Geräte wurden abgemeldet.",
      passwordChanged: "Das Passwort für dein Eduars-Konto wurde geändert, und deine anderen Geräte wurden abgemeldet.",
    },
  },
  sv: {
    verification: {
      subject: "Bekräfta din e-postadress för Eduars",
      body: [
        "Välkommen till Eduars.",
        "Bekräfta din e-postadress för att aktivera ditt konto. Länken gäller i 1 timme.",
        "Om du inte har skapat något konto kan du bortse från det här mejlet.",
      ],
      action: "Bekräfta e-postadress",
    },
    passwordReset: {
      subject: "Återställ lösenordet till Eduars",
      body: [
        "Vi har fått en begäran om att återställa lösenordet till ditt Eduars-konto.",
        "Länken gäller i 1 timme och kan bara användas en gång. När du väljer ett nytt lösenord loggas du ut på alla enheter.",
        "Om du inte har bett om detta kan du bortse från mejlet. Ditt lösenord har inte ändrats.",
      ],
      action: "Välj nytt lösenord",
    },
    magicLink: {
      subject: "Logga in på Eduars",
      body: [
        "Använd länken för att logga in på Eduars utan lösenord. Den gäller i 5 minuter och kan bara användas en gång.",
        "Om du inte har bett om detta kan du bortse från mejlet.",
      ],
      action: "Logga in på Eduars",
    },
    welcome: {
      subject: "Välkommen till Eduars",
      hello: (name) => `${name ? `Hej ${name}, ditt` : "Ditt"} Eduars-konto är klart att använda.`,
      body: ["Nu kan du spara dina klasser, tavlor, lektioner och stationsplaner och använda dem på flera enheter."],
    },
    securityNotice: {
      subject: "Säkerhetsmeddelande från Eduars",
      body: "Om det inte var du ska du genast återställa lösenordet på Eduars kontosida.",
    },
    existingAccount: {
      subject: "Du har redan ett Eduars-konto",
      body: [
        "Någon har försökt skapa ett konto med din e-postadress, men du har redan ett.",
        "Om det var du kan du logga in eller återställa lösenordet på Eduars kontosida. Annars behöver du inte göra något.",
      ],
    },
    events: {
      passwordReset: "Lösenordet till ditt Eduars-konto har återställts och alla enheter har loggats ut.",
      passwordChanged: "Lösenordet till ditt Eduars-konto har ändrats och dina andra enheter har loggats ut.",
    },
  },
  nb: {
    verification: {
      subject: "Bekreft e-postadressen din for Eduars",
      body: [
        "Velkommen til Eduars.",
        "Bekreft e-postadressen din for å aktivere kontoen. Lenken virker i 1 time.",
        "Hvis du ikke har opprettet en konto, kan du se bort fra denne e-posten.",
      ],
      action: "Bekreft e-postadressen",
    },
    passwordReset: {
      subject: "Tilbakestill passordet til Eduars",
      body: [
        "Vi har mottatt en forespørsel om å tilbakestille passordet til Eduars-kontoen din.",
        "Lenken virker i 1 time og kan bare brukes én gang. Når du velger et nytt passord, blir du logget ut på alle enheter.",
        "Hvis du ikke har bedt om dette, kan du se bort fra e-posten. Passordet ditt er ikke endret.",
      ],
      action: "Velg nytt passord",
    },
    magicLink: {
      subject: "Logg inn på Eduars",
      body: [
        "Bruk lenken til å logge inn på Eduars uten passord. Den virker i 5 minutter og kan bare brukes én gang.",
        "Hvis du ikke har bedt om dette, kan du se bort fra e-posten.",
      ],
      action: "Logg inn på Eduars",
    },
    welcome: {
      subject: "Velkommen til Eduars",
      hello: (name) => `${name ? `Hei ${name}, ` : ""}Eduars-kontoen din er klar til bruk.`,
      body: ["Nå kan du lagre klasser, tavler, økter og stasjonsplaner og bruke dem på flere enheter."],
    },
    securityNotice: {
      subject: "Sikkerhetsmelding fra Eduars",
      body: "Hvis det ikke var deg, må du straks tilbakestille passordet på kontosiden til Eduars.",
    },
    existingAccount: {
      subject: "Du har allerede en Eduars-konto",
      body: [
        "Noen har forsøkt å opprette en konto med e-postadressen din, men du har allerede en.",
        "Hvis det var deg, kan du logge inn eller tilbakestille passordet på kontosiden til Eduars. Ellers trenger du ikke gjøre noe.",
      ],
    },
    events: {
      passwordReset: "Passordet til Eduars-kontoen din er tilbakestilt, og alle enheter er logget ut.",
      passwordChanged: "Passordet til Eduars-kontoen din er endret, og de andre enhetene dine er logget ut.",
    },
  },
};

function fromCopy(lang: UiLang, copy: Copy, url?: string): MailContent {
  return compose(lang, copy.subject, copy.body, copy.action && url ? { label: copy.action, url } : undefined);
}

function eventText(summary: string, lang: UiLang): string {
  const key = (Object.keys(securityEvents) as Array<keyof typeof securityEvents>).find((k) => securityEvents[k] === summary);
  return key ? PACK[lang].events[key] : summary;
}

export const mailTexts = {
  verification: (url: string, lang: UiLang = "da") => fromCopy(lang, PACK[lang].verification, url),
  passwordReset: (url: string, lang: UiLang = "da") => fromCopy(lang, PACK[lang].passwordReset, url),
  magicLink: (url: string, lang: UiLang = "da") => fromCopy(lang, PACK[lang].magicLink, url),
  welcome: (name: string, lang: UiLang = "da") => {
    const copy = PACK[lang].welcome;
    return compose(lang, copy.subject, [copy.hello(name.trim()), ...copy.body]);
  },
  securityNotice: (eventSummary: string, lang: UiLang = "da") => {
    const copy = PACK[lang].securityNotice;
    return compose(lang, copy.subject, [eventText(eventSummary, lang), copy.body]);
  },
  existingAccount: (lang: UiLang = "da") => fromCopy(lang, PACK[lang].existingAccount),
};
