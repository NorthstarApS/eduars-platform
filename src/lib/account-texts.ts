import type { UiLang } from "./classroom/themes";

// Texts for account recovery. Kept apart from i18n.ts to avoid conflicts between tracks.
// de/sv/nb await editorial review by track 5.

export type AccountTexts = Record<
  | "resetTitle"
  | "resetBody"
  | "newPassword"
  | "repeatPassword"
  | "savePassword"
  | "mismatch"
  | "tooShort"
  | "tooLong"
  | "resetDone"
  | "invalidLink"
  | "requestNew"
  | "toLogin"
  | "genericError"
  | "rateLimited"
  | "wrongLogin"
  | "notVerified"
  | "resend"
  | "mailSent"
  | "verified"
  | "linkExpired"
  | "memberAdded"
  | "memberFailed"
  | "localLink"
  | "loginWithGoogle"
  | "loginWithMicrosoft"
  | "orWithEmail"
  | "linkedLoginsTitle"
  | "linkedLoginsBody"
  | "providerCredential"
  | "providerGoogle"
  | "providerMicrosoft"
  | "linkGoogle"
  | "linkMicrosoft"
  | "unlinkProvider"
  | "linkedSuccess"
  | "unlinkedSuccess"
  | "cannotUnlinkLast"
  | "sessionTooOldForUnlink"
  | "accountNotLinked"
  | "accountAlreadyLinkedOther"
  | "oidcEmailMissing"
  | "oidcEmailNotVerified"
  | "oidcFailed",
  string
>;

const TEXTS: Record<UiLang, AccountTexts> = {
  da: {
    resetTitle: "Vælg ny adgangskode",
    resetBody: "Når du gemmer, bliver du logget ud på alle enheder.",
    newPassword: "Ny adgangskode",
    repeatPassword: "Gentag ny adgangskode",
    savePassword: "Gem adgangskode",
    mismatch: "De to adgangskoder er ikke ens.",
    tooShort: "Adgangskoden skal være på mindst 8 tegn.",
    tooLong: "Adgangskoden må højst være på 128 tegn.",
    resetDone: "Din adgangskode er ændret. Log ind med den nye.",
    invalidLink: "Linket er udløbet eller allerede brugt. Bed om et nyt.",
    requestNew: "Få et nyt link",
    toLogin: "Gå til login",
    genericError: "Det lykkedes ikke. Prøv igen om lidt.",
    rateLimited: "Der har været for mange forsøg. Vent nogle minutter, og prøv igen.",
    wrongLogin: "E-mail eller adgangskode er forkert.",
    notVerified: "Du skal bekræfte din e-mail, før du kan logge ind.",
    resend: "Send bekræftelsen igen",
    mailSent: "Hvis adressen kan bruges, har vi sendt en e-mail med et link. Kig også i spam.",
    verified: "Din e-mail er bekræftet. Du kan nu logge ind.",
    linkExpired: "Linket er udløbet eller allerede brugt. Bed om et nyt herunder.",
    memberAdded: "Læreren er inviteret og får adgang, når personen åbner sin konto. Har adressen ingen konto, venter invitationen.",
    memberFailed: "Læreren kunne ikke inviteres. Tjek adressen og antallet af medlemmer.",
    localLink: "Åbn linket til testadressen",
    loginWithGoogle: "Log ind med Google",
    loginWithMicrosoft: "Log ind med Microsoft",
    orWithEmail: "eller med e-mail",
    linkedLoginsTitle: "Tilknyttede logins",
    linkedLoginsBody: "Tilknyt Google eller Microsoft til denne konto, så du beholder dine gemte materialer, klasser og adgange.",
    providerCredential: "E-mail og adgangskode",
    providerGoogle: "Google",
    providerMicrosoft: "Microsoft",
    linkGoogle: "Tilknyt Google",
    linkMicrosoft: "Tilknyt Microsoft",
    unlinkProvider: "Fjern tilknytning",
    linkedSuccess: "Login-metoden er nu tilknyttet din konto.",
    unlinkedSuccess: "Tilknytningen er fjernet.",
    cannotUnlinkLast: "Du skal beholde mindst én login-metode på din konto.",
    sessionTooOldForUnlink: "Af sikkerhedshensyn skal du logge ud og ind igen, før du kan ændre tilknyttede logins.",
    accountNotLinked: "Der findes allerede en konto med denne e-mail. Log ind med din eksisterende metode (adgangskode eller engangslink), og tilknyt Google eller Microsoft inde på din kontoside.",
    accountAlreadyLinkedOther: "Denne Google- eller Microsoft-konto er allerede tilknyttet en anden Eduars-konto.",
    oidcEmailMissing: "Udbyderen delte ikke en gyldig e-mailadresse. Prøv igen eller brug e-mail-login.",
    oidcEmailNotVerified: "Udbyderen bekræftede ikke ejerskab af e-mailadressen. Log ind eller opret konto med e-mail først, og tilknyt derefter på din kontoside.",
    oidcFailed: "Login med ekstern udbyder blev ikke fuldført. Prøv igen.",
  },
  // en/de/sv/nb OIDC strings: unverified draft awaiting editorial review
  en: {
    resetTitle: "Choose a new password",
    resetBody: "When you save, you will be signed out on all devices.",
    newPassword: "New password",
    repeatPassword: "Repeat new password",
    savePassword: "Save password",
    mismatch: "The two passwords do not match.",
    tooShort: "The password must have at least 8 characters.",
    tooLong: "The password can have at most 128 characters.",
    resetDone: "Your password has been changed. Sign in with the new one.",
    invalidLink: "The link has expired or has already been used. Request a new one.",
    requestNew: "Get a new link",
    toLogin: "Go to sign-in",
    genericError: "That did not work. Try again shortly.",
    rateLimited: "There have been too many attempts. Wait a few minutes and try again.",
    wrongLogin: "The email or password is wrong.",
    notVerified: "Confirm your email before you sign in.",
    resend: "Send the confirmation again",
    mailSent: "If the address can be used, we have sent an email with a link. Check your spam folder too.",
    verified: "Your email is confirmed. You can now sign in.",
    linkExpired: "The link has expired or has already been used. Request a new one below.",
    memberAdded: "The teacher is invited and gets access when they open their account. If the address has no account, the invitation waits.",
    memberFailed: "The teacher could not be invited. Check the address and the number of members.",
    localLink: "Open the link for the test address",
    loginWithGoogle: "Sign in with Google",
    loginWithMicrosoft: "Sign in with Microsoft",
    orWithEmail: "or with email",
    linkedLoginsTitle: "Linked sign-in methods",
    linkedLoginsBody: "Link Google or Microsoft to this account so you keep your saved materials, classes and entitlements.",
    providerCredential: "Email and password",
    providerGoogle: "Google",
    providerMicrosoft: "Microsoft",
    linkGoogle: "Link Google",
    linkMicrosoft: "Link Microsoft",
    unlinkProvider: "Unlink",
    linkedSuccess: "The sign-in method is now linked to your account.",
    unlinkedSuccess: "The link has been removed.",
    cannotUnlinkLast: "You must keep at least one sign-in method on your account.",
    sessionTooOldForUnlink: "For security, please sign out and sign in again before changing linked sign-in methods.",
    accountNotLinked: "An account with this email already exists. Sign in with your existing method (password or one-time link), then link Google or Microsoft from your account page.",
    accountAlreadyLinkedOther: "This Google or Microsoft account is already linked to another Eduars account.",
    oidcEmailMissing: "The provider did not share a valid email address. Try again or use email sign-in.",
    oidcEmailNotVerified: "The provider did not confirm ownership of this email address. Sign in or register with email first, then link from your account page.",
    oidcFailed: "External sign-in did not complete. Please try again.",
  },
  de: {
    resetTitle: "Neues Passwort wählen",
    resetBody: "Beim Speichern werden Sie auf allen Geräten abgemeldet.",
    newPassword: "Neues Passwort",
    repeatPassword: "Neues Passwort wiederholen",
    savePassword: "Passwort speichern",
    mismatch: "Die beiden Passwörter stimmen nicht überein.",
    tooShort: "Das Passwort muss mindestens 8 Zeichen haben.",
    tooLong: "Das Passwort darf höchstens 128 Zeichen haben.",
    resetDone: "Ihr Passwort wurde geändert. Melden Sie sich mit dem neuen an.",
    invalidLink: "Der Link ist abgelaufen oder wurde bereits verwendet. Fordern Sie einen neuen an.",
    requestNew: "Neuen Link anfordern",
    toLogin: "Zur Anmeldung",
    genericError: "Das hat nicht geklappt. Versuchen Sie es gleich noch einmal.",
    rateLimited: "Zu viele Versuche. Warten Sie einige Minuten und versuchen Sie es erneut.",
    wrongLogin: "E-Mail oder Passwort ist falsch.",
    notVerified: "Bestätigen Sie Ihre E-Mail, bevor Sie sich anmelden.",
    resend: "Bestätigung erneut senden",
    mailSent: "Wenn die Adresse verwendet werden kann, haben wir eine E-Mail mit einem Link gesendet. Sehen Sie auch im Spam-Ordner nach.",
    verified: "Ihre E-Mail ist bestätigt. Sie können sich jetzt anmelden.",
    linkExpired: "Der Link ist abgelaufen oder wurde bereits verwendet. Fordern Sie unten einen neuen an.",
    memberAdded: "Die Lehrkraft ist eingeladen und erhält Zugang, sobald sie ihr Konto öffnet. Ohne Konto bleibt die Einladung offen.",
    memberFailed: "Die Lehrkraft konnte nicht eingeladen werden. Prüfen Sie die Adresse und die Mitgliederzahl.",
    localLink: "Link für die Testadresse öffnen",
    loginWithGoogle: "Mit Google anmelden",
    loginWithMicrosoft: "Mit Microsoft anmelden",
    orWithEmail: "oder mit E-Mail",
    linkedLoginsTitle: "Verknüpfte Anmeldemethoden",
    linkedLoginsBody: "Verknüpfen Sie Google oder Microsoft mit diesem Konto, damit Ihre Materialien, Klassen und Zugänge erhalten bleiben.",
    providerCredential: "E-Mail und Passwort",
    providerGoogle: "Google",
    providerMicrosoft: "Microsoft",
    linkGoogle: "Google verknüpfen",
    linkMicrosoft: "Microsoft verknüpfen",
    unlinkProvider: "Verknüpfung entfernen",
    linkedSuccess: "Die Anmeldemethode ist jetzt mit Ihrem Konto verknüpft.",
    unlinkedSuccess: "Die Verknüpfung wurde entfernt.",
    cannotUnlinkLast: "Sie müssen mindestens eine Anmeldemethode behalten.",
    sessionTooOldForUnlink: "Melden Sie sich aus Sicherheitsgründen erneut an, bevor Sie eine Verknüpfung entfernen.",
    accountNotLinked: "Es gibt bereits ein Konto mit dieser E-Mail. Melden Sie sich mit Ihrer bestehenden Methode an und verknüpfen Sie Google oder Microsoft auf Ihrer Kontoseite.",
    accountAlreadyLinkedOther: "Dieses Google- oder Microsoft-Konto ist bereits mit einem anderen Eduars-Konto verknüpft.",
    oidcEmailMissing: "Der Anbieter hat keine gültige E-Mail-Adresse übermittelt. Versuchen Sie es erneut oder melden Sie sich per E-Mail an.",
    oidcEmailNotVerified: "Der Anbieter hat die E-Mail-Adresse nicht verifiziert. Melden Sie sich zuerst per E-Mail an und verknüpfen Sie das Konto anschließend.",
    oidcFailed: "Die externe Anmeldung konnte nicht abgeschlossen werden. Bitte versuchen Sie es erneut.",
  },
  sv: {
    resetTitle: "Välj ett nytt lösenord",
    resetBody: "När du sparar loggas du ut på alla enheter.",
    newPassword: "Nytt lösenord",
    repeatPassword: "Upprepa nytt lösenord",
    savePassword: "Spara lösenord",
    mismatch: "Lösenorden är inte lika.",
    tooShort: "Lösenordet måste ha minst 8 tecken.",
    tooLong: "Lösenordet får ha högst 128 tecken.",
    resetDone: "Ditt lösenord har ändrats. Logga in med det nya.",
    invalidLink: "Länken har gått ut eller redan använts. Begär en ny.",
    requestNew: "Få en ny länk",
    toLogin: "Gå till inloggningen",
    genericError: "Det gick inte. Försök igen om en stund.",
    rateLimited: "För många försök. Vänta några minuter och försök igen.",
    wrongLogin: "E-postadressen eller lösenordet är fel.",
    notVerified: "Bekräfta din e-post innan du loggar in.",
    resend: "Skicka bekräftelsen igen",
    mailSent: "Om adressen kan användas har vi skickat ett mejl med en länk. Titta även i skräpposten.",
    verified: "Din e-post är bekräftad. Du kan nu logga in.",
    linkExpired: "Länken har gått ut eller redan använts. Begär en ny nedan.",
    memberAdded: "Läraren är inbjuden och får åtkomst när personen öppnar sitt konto. Om adressen saknar konto väntar inbjudan.",
    memberFailed: "Läraren kunde inte bjudas in. Kontrollera adressen och antalet medlemmar.",
    localLink: "Öppna länken för testadressen",
    loginWithGoogle: "Logga in med Google",
    loginWithMicrosoft: "Logga in med Microsoft",
    orWithEmail: "eller med e-post",
    linkedLoginsTitle: "Kopplade inloggningar",
    linkedLoginsBody: "Koppla Google eller Microsoft till det här kontot så behåller du dina sparade material, klasser och behörigheter.",
    providerCredential: "E-post och lösenord",
    providerGoogle: "Google",
    providerMicrosoft: "Microsoft",
    linkGoogle: "Koppla Google",
    linkMicrosoft: "Koppla Microsoft",
    unlinkProvider: "Ta bort koppling",
    linkedSuccess: "Inloggningsmetoden är nu kopplad till ditt konto.",
    unlinkedSuccess: "Kopplingen har tagits bort.",
    cannotUnlinkLast: "Du måste behålla minst en inloggningsmetod på ditt konto.",
    sessionTooOldForUnlink: "Av säkerhetsskäl behöver du logga in på nytt innan du kan ta bort en koppling.",
    accountNotLinked: "Det finns redan ett konto med den här e-postadressen. Logga in med din befintliga metod och koppla Google eller Microsoft på din kontosida.",
    accountAlreadyLinkedOther: "Det här Google- eller Microsoft-kontot är redan kopplat till ett annat Eduars-konto.",
    oidcEmailMissing: "Leverantören delade inte en giltig e-postadress. Försök igen eller använd e-postinloggning.",
    oidcEmailNotVerified: "Leverantören bekräftade inte ägandet av e-postadressen. Logga in med e-post först och koppla kontot på din kontosida.",
    oidcFailed: "Extern inloggning kunde inte slutföras. Försök igen.",
  },
  nb: {
    resetTitle: "Velg nytt passord",
    resetBody: "Når du lagrer, blir du logget ut på alle enheter.",
    newPassword: "Nytt passord",
    repeatPassword: "Gjenta nytt passord",
    savePassword: "Lagre passord",
    mismatch: "Passordene er ikke like.",
    tooShort: "Passordet må ha minst 8 tegn.",
    tooLong: "Passordet kan ha høyst 128 tegn.",
    resetDone: "Passordet er endret. Logg inn med det nye.",
    invalidLink: "Lenken er utløpt eller allerede brukt. Be om en ny.",
    requestNew: "Få en ny lenke",
    toLogin: "Gå til innlogging",
    genericError: "Det gikk ikke. Prøv igjen om litt.",
    rateLimited: "For mange forsøk. Vent noen minutter, og prøv igjen.",
    wrongLogin: "E-post eller passord er feil.",
    notVerified: "Du må bekrefte e-posten før du kan logge inn.",
    resend: "Send bekreftelsen på nytt",
    mailSent: "Hvis adressen kan brukes, har vi sendt en e-post med en lenke. Se også i søppelposten.",
    verified: "E-posten er bekreftet. Du kan nå logge inn.",
    linkExpired: "Lenken er utløpt eller allerede brukt. Be om en ny nedenfor.",
    memberAdded: "Læreren er invitert og får tilgang når personen åpner kontoen sin. Hvis adressen ikke har en konto, venter invitasjonen.",
    memberFailed: "Læreren kunne ikke inviteres. Sjekk adressen og antall medlemmer.",
    localLink: "Åpne lenken for testadressen",
    loginWithGoogle: "Logg inn med Google",
    loginWithMicrosoft: "Logg inn med Microsoft",
    orWithEmail: "eller med e-post",
    linkedLoginsTitle: "Tilknyttede innlogginger",
    linkedLoginsBody: "Knytt Google eller Microsoft til denne kontoen, så beholder du lagrede materialer, klasser og tilganger.",
    providerCredential: "E-post og passord",
    providerGoogle: "Google",
    providerMicrosoft: "Microsoft",
    linkGoogle: "Knytt til Google",
    linkMicrosoft: "Knytt til Microsoft",
    unlinkProvider: "Fjern tilknytning",
    linkedSuccess: "Innloggingsmetoden er nå knyttet til kontoen din.",
    unlinkedSuccess: "Tilknytningen er fjernet.",
    cannotUnlinkLast: "Du må beholde minst én innloggingsmetode på kontoen din.",
    sessionTooOldForUnlink: "Av sikkerhetshensyn må du logge ut og inn igjen før du kan fjerne en tilknytning.",
    accountNotLinked: "Det finnes allerede en konto med denne e-postadressen. Logg inn med din eksisterende metode, og knytt til Google eller Microsoft på kontosiden din.",
    accountAlreadyLinkedOther: "Denne Google- eller Microsoft-kontoen er allerede knyttet til en annen Eduars-konto.",
    oidcEmailMissing: "Leverandøren delte ikke en gyldig e-postadresse. Prøv igjen eller bruk e-postinnlogging.",
    oidcEmailNotVerified: "Leverandøren bekreftet ikke eierskap til e-postadressen. Logg inn med e-post først og knytt kontoen på kontosiden din.",
    oidcFailed: "Ekstern innlogging ble ikke fullført. Prøv igjen.",
  },
};

export function accountTexts(lang: UiLang): AccountTexts {
  return TEXTS[lang];
}

export function langFromLocale(locale: string): UiLang {
  if (locale.startsWith("en")) return "en";
  if (locale.startsWith("de")) return "de";
  if (locale.startsWith("sv")) return "sv";
  if (locale.startsWith("nb") || locale.startsWith("no")) return "nb";
  return "da";
}

export function oidcCallbackErrorText(errorCode: string, t: AccountTexts): string {
  switch (errorCode) {
    case "account_not_linked":
      return t.accountNotLinked;
    case "account_already_linked_to_different_user":
      return t.accountAlreadyLinkedOther;
    case "email_not_found":
      return t.oidcEmailMissing;
    case "oidc_email_not_verified":
      return t.oidcEmailNotVerified;
    default:
      return t.oidcFailed;
  }
}

/** Never shows Better Auth's English messages. */
export function authErrorText(error: { code?: string; status?: number }, t: AccountTexts): string {
  if (error.status === 429) return t.rateLimited;
  switch (error.code) {
    case "EMAIL_NOT_VERIFIED":
      return t.notVerified;
    case "INVALID_EMAIL_OR_PASSWORD":
      return t.wrongLogin;
    case "INVALID_TOKEN":
      return t.invalidLink;
    case "PASSWORD_TOO_SHORT":
      return t.tooShort;
    case "PASSWORD_TOO_LONG":
      return t.tooLong;
    case "FAILED_TO_UNLINK_LAST_ACCOUNT":
      return t.cannotUnlinkLast;
    case "SESSION_IS_NOT_FRESH":
    case "SESSION_NOT_FRESH":
      return t.sessionTooOldForUnlink;
    default:
      return t.genericError;
  }
}
