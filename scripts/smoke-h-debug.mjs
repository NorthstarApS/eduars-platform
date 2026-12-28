import { chromium } from "playwright";

const base = process.env.EDUARS_BASE || "http://127.0.0.1:4177";
const stamp = Date.now();
const password = `Accept-${stamp}-Aa1`;
const email = `smoke.hdbg.${stamp}@example.test`;

const browser = await chromium.launch({ channel: "chrome", headless: true });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
page.on("response", async (res) => {
  const url = res.url();
  if (res.request().method() !== "POST") return;
  if (!url.includes("4177") && !url.includes("4188")) return;
  let body = "";
  try {
    body = (await res.text()).slice(0, 400);
  } catch {
    body = "<unreadable>";
  }
  console.log("POST", res.status(), url, body);
});

await page.goto(`${base}/da-dk/konto/`, { waitUntil: "networkidle" });
await page.getByRole("button", { name: "Opret konto" }).click();
await page.getByLabel("Navn").fill("Smoke H");
await page.getByLabel("E-mail").fill(email);
await page.getByLabel("Adgangskode").fill(password);
await page.getByRole("button", { name: "Fortsæt" }).click();
await page.getByText("Bekræft e-mailen").waitFor({ timeout: 10000 });
const preview = await page.request.get(`${base}/api/mail/preview?email=${encodeURIComponent(email)}`);
const mail = await preview.json();
await page.goto(mail.verifyUrl, { waitUntil: "networkidle" });
await page.goto(`${base}/da-dk/konto/`, { waitUntil: "networkidle" });
await page.getByRole("button", { name: "Log ind" }).click();
await page.getByLabel("E-mail").fill(email);
await page.getByLabel("Adgangskode").fill(password);
await page.getByRole("button", { name: "Fortsæt" }).click();
await page.getByText(`Logget ind som ${email}`).waitFor({ timeout: 10000 });
await page.goto(`${base}/da-dk/klasse/lektionsflow/`, { waitUntil: "networkidle" });
await page.getByRole("button", { name: "Ny lektion" }).click();
await page.locator("aside input").first().fill("Debug time");
await page.getByLabel("Tilføj trin").selectOption("klassequiz");
await page.getByRole("button", { name: "Start undervisning" }).click();
await page.locator(".edu-join-code").waitFor({ timeout: 15000 });
await page.getByRole("button", { name: "Simulér tre elever i denne browser" }).click();
await page.getByRole("button", { name: "Tilslut 35 elever" }).click();
await page.waitForTimeout(4000);
console.log("STATUS", await page.locator(".edu-sim-overlay [role=status]").innerText().catch(() => "none"));
await browser.close();
