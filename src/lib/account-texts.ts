import type { UiLang } from "./classroom/themes";

// Texts for account recovery and for redeeming a SkoleABC code. Kept apart from i18n.ts to avoid conflicts between tracks.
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
  | "claimLink"
  | "claimTitle"
  | "claimBody"
  | "claimLoading"
  | "claimSignIn"
  | "claimToLogin"
  | "claimKept"
  | "claimAccount"
  | "claimLabel"
  | "claimSubmit"
  | "claimBusy"
  | "claimDone"
  | "claimAlready"
  | "claimWhere"
  | "claimOpen"
  | "claimAnother"
  | "claimInvalid"
  | "claimLimited"
  | "claimExpired"
  | "claimImportFailed"
  | "claimFailed"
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
    claimLink: "Indløs kode fra SkoleABC",
    claimTitle: "Indløs din kode fra SkoleABC",
    claimBody: "Har du købt materiale hos SkoleABC, kan du lægge det ind på din Eduars-konto her. Du finder koden på din ordreside hos SkoleABC.",
    claimLoading: "Henter …",
    claimSignIn: "Log ind, eller opret en gratis konto, for at indløse din kode.",
    claimToLogin: "Log ind eller opret konto",
    claimKept: "Vi husker koden, mens du logger ind i dette vindue. Lukker du det, skal du finde koden på din ordreside igen.",
    claimAccount: "Materialet lægges ind på {email}.",
    claimLabel: "Indløsningskode",
    claimSubmit: "Indløs kode",
    claimBusy: "Indløser …",
    claimDone: "Koden er indløst. {pack} ligger nu på din konto.",
    claimAlready: "Du har allerede indløst denne kode. {pack} ligger på din konto.",
    claimWhere: "Du finder materialet på forsiden af dit klasserum. Er klasserummet åbent i et andet vindue, så genindlæs det.",
    claimOpen: "Åbn klasserummet",
    claimAnother: "Indløs en kode mere",
    claimInvalid: "Koden kan ikke bruges. Tjek, at du har kopieret hele koden. Kontakt SkoleABC, hvis den stadig ikke virker.",
    claimLimited: "Der har været for mange forsøg. Vent et minut, og prøv igen.",
    claimExpired: "Du er blevet logget ud. Log ind igen for at indløse koden.",
    claimImportFailed: "Koden er indløst til din konto, men materialet blev ikke lagt ind. Tryk på knappen igen for at hente det. Du mister ikke din adgang.",
    claimFailed: "Vi fik ikke svar. Prøv igen med samme kode. Er den allerede indløst til dig, sker der ikke noget ved det.",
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
    claimLink: "Redeem a SkoleABC code",
    claimTitle: "Redeem your SkoleABC code",
    claimBody: "If you have bought material from SkoleABC, you can add it to your Eduars account here. You will find the code on your order page at SkoleABC.",
    claimLoading: "Loading …",
    claimSignIn: "Sign in, or create a free account, to redeem your code.",
    claimToLogin: "Sign in or create an account",
    claimKept: "We remember the code while you sign in in this window. If you close it, you will need to find the code on your order page again.",
    claimAccount: "The material will be added to {email}.",
    claimLabel: "Code",
    claimSubmit: "Redeem code",
    claimBusy: "Redeeming …",
    claimDone: "The code has been redeemed. {pack} is now in your account.",
    claimAlready: "You have already redeemed this code. {pack} is in your account.",
    claimWhere: "You will find the material on the front page of your classroom. If the classroom is open in another window, reload it.",
    claimOpen: "Open the classroom",
    claimAnother: "Redeem another code",
    claimInvalid: "This code cannot be used. Check that you copied the whole code. Contact SkoleABC if it still does not work.",
    claimLimited: "There have been too many attempts. Wait a minute and try again.",
    claimExpired: "You have been signed out. Sign in again to redeem the code.",
    claimImportFailed: "The code has been redeemed to your account, but the material was not added. Press the button again to get it. You will not lose your access.",
    claimFailed: "We got no answer. Try again with the same code. It does no harm if you have already redeemed it.",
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
    claimLink: "SkoleABC-Code einlösen",
    claimTitle: "SkoleABC-Code einlösen",
    claimBody: "Wenn Sie Material bei SkoleABC gekauft haben, können Sie es hier Ihrem Eduars-Konto hinzufügen. Den Code finden Sie auf Ihrer Bestellseite bei SkoleABC.",
    claimLoading: "Wird geladen …",
    claimSignIn: "Melden Sie sich an oder erstellen Sie ein kostenloses Konto, um Ihren Code einzulösen.",
    claimToLogin: "Anmelden oder Konto erstellen",
    claimKept: "Wir merken uns den Code, während Sie sich in diesem Fenster anmelden. Wenn Sie es schließen, müssen Sie den Code erneut auf Ihrer Bestellseite nachsehen.",
    claimAccount: "Das Material wird dem Konto {email} hinzugefügt.",
    claimLabel: "Code",
    claimSubmit: "Code einlösen",
    claimBusy: "Wird eingelöst …",
    claimDone: "Der Code wurde eingelöst. {pack} ist jetzt in Ihrem Konto.",
    claimAlready: "Sie haben diesen Code bereits eingelöst. {pack} ist in Ihrem Konto.",
    claimWhere: "Sie finden das Material auf der Startseite Ihres Klassenraums. Ist der Klassenraum in einem anderen Fenster geöffnet, laden Sie es neu.",
    claimOpen: "Klassenraum öffnen",
    claimAnother: "Weiteren Code einlösen",
    claimInvalid: "Dieser Code kann nicht verwendet werden. Prüfen Sie, ob Sie den ganzen Code kopiert haben. Wenden Sie sich an SkoleABC, wenn er weiterhin nicht funktioniert.",
    claimLimited: "Zu viele Versuche. Warten Sie eine Minute und versuchen Sie es erneut.",
    claimExpired: "Sie wurden abgemeldet. Melden Sie sich erneut an, um den Code einzulösen.",
    claimImportFailed: "Der Code wurde für Ihr Konto eingelöst, aber das Material wurde nicht hinzugefügt. Klicken Sie erneut auf die Schaltfläche, um es zu holen. Ihr Zugang geht nicht verloren.",
    claimFailed: "Wir haben keine Antwort erhalten. Versuchen Sie es mit demselben Code erneut. Es schadet nicht, wenn Sie ihn bereits eingelöst haben.",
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
    claimLink: "Lös in kod från SkoleABC",
    claimTitle: "Lös in din kod från SkoleABC",
    claimBody: "Har du köpt material hos SkoleABC kan du lägga till det i ditt Eduars-konto här. Du hittar koden på din ordersida hos SkoleABC.",
    claimLoading: "Laddar …",
    claimSignIn: "Logga in eller skapa ett gratis konto för att lösa in din kod.",
    claimToLogin: "Logga in eller skapa konto",
    claimKept: "Vi kommer ihåg koden medan du loggar in i det här fönstret. Stänger du det behöver du hitta koden på din ordersida igen.",
    claimAccount: "Materialet läggs till i {email}.",
    claimLabel: "Kod",
    claimSubmit: "Lös in kod",
    claimBusy: "Löser in …",
    claimDone: "Koden är inlöst. {pack} finns nu i ditt konto.",
    claimAlready: "Du har redan löst in den här koden. {pack} finns i ditt konto.",
    claimWhere: "Du hittar materialet på startsidan i ditt klassrum. Är klassrummet öppet i ett annat fönster, ladda om det.",
    claimOpen: "Öppna klassrummet",
    claimAnother: "Lös in en kod till",
    claimInvalid: "Koden kan inte användas. Kontrollera att du har kopierat hela koden. Kontakta SkoleABC om den ändå inte fungerar.",
    claimLimited: "För många försök. Vänta en minut och försök igen.",
    claimExpired: "Du har loggats ut. Logga in igen för att lösa in koden.",
    claimImportFailed: "Koden är inlöst till ditt konto, men materialet lades inte till. Tryck på knappen igen för att hämta det. Du förlorar inte din åtkomst.",
    claimFailed: "Vi fick inget svar. Försök igen med samma kod. Det gör inget om du redan har löst in den.",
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
    claimLink: "Løs inn kode fra SkoleABC",
    claimTitle: "Løs inn koden din fra SkoleABC",
    claimBody: "Har du kjøpt materiell hos SkoleABC, kan du legge det til i Eduars-kontoen din her. Du finner koden på ordresiden din hos SkoleABC.",
    claimLoading: "Laster …",
    claimSignIn: "Logg inn, eller opprett en gratis konto, for å løse inn koden.",
    claimToLogin: "Logg inn eller opprett konto",
    claimKept: "Vi husker koden mens du logger inn i dette vinduet. Lukker du det, må du finne koden på ordresiden igjen.",
    claimAccount: "Materiellet legges til i {email}.",
    claimLabel: "Kode",
    claimSubmit: "Løs inn kode",
    claimBusy: "Løser inn …",
    claimDone: "Koden er løst inn. {pack} ligger nå i kontoen din.",
    claimAlready: "Du har allerede løst inn denne koden. {pack} ligger i kontoen din.",
    claimWhere: "Du finner materiellet på forsiden av klasserommet ditt. Er klasserommet åpent i et annet vindu, last det inn på nytt.",
    claimOpen: "Åpne klasserommet",
    claimAnother: "Løs inn en kode til",
    claimInvalid: "Koden kan ikke brukes. Sjekk at du har kopiert hele koden. Kontakt SkoleABC hvis den fortsatt ikke virker.",
    claimLimited: "For mange forsøk. Vent et minutt, og prøv igjen.",
    claimExpired: "Du er logget ut. Logg inn igjen for å løse inn koden.",
    claimImportFailed: "Koden er løst inn til kontoen din, men materiellet ble ikke lagt til. Trykk på knappen igjen for å hente det. Du mister ikke tilgangen.",
    claimFailed: "Vi fikk ikke svar. Prøv igjen med samme kode. Det gjør ingenting om du allerede har løst den inn.",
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
