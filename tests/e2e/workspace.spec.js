// From the sample employer's payroll to the documents, then away and back through the encrypted working file.
import { expect, test } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { readXlsx } from "../../web/design/xlsx.js";

const PASSWORD = "a long password";
const station = (page, view) => page.locator(`#linea [data-v="${view}"]`);
const save = async (page, click) => {
  const [download] = await Promise.all([page.waitForEvent("download"), click()]);
  return { name: download.suggestedFilename(), path: await download.path() };
};

async function openSample(page) {
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => { if (/Content Security Policy/i.test(m.text())) errors.push(m.text()); });
  await page.goto("/index.html?lang=en");
  await page.locator("#base-dati").selectOption("annualized");
  await page.locator("#file-paghe").setInputFiles("data/payroll_extract.csv");
  await page.locator("#file-griglia").setInputFiles("data/job_evaluation.csv");
  // no category column in the sample, so the grid gives the categories
  await expect(page.locator("#esegui")).toBeEnabled();
  await expect(page.locator("#controllo-esito")).not.toBeEmpty();
  await page.locator("#esegui").click();
  await expect(page.locator("#kpis")).toBeVisible();
  return errors;
}

test("the stations open only after a run, and Back returns to the previous one", async ({ page }) => {
  await page.goto("/index.html?lang=en");
  await expect(station(page, "cause")).toBeDisabled();
  await openSample(page);
  await station(page, "cause").click();
  await expect(page.locator("#cause-tabella")).toBeVisible();
  await expect(station(page, "cause")).toHaveAttribute("aria-current", "page");
  await page.goBack();
  await expect(page.locator("#kpis")).toBeVisible();
  await station(page, "dati").click();
  await page.locator("#periodo").selectOption("p13");
  await expect(station(page, "cause")).toBeDisabled();
});

test("causes, remedies, decisions and documents follow the same figures", async ({ page }) => {
  const errors = await openSample(page);
  await station(page, "cause").click();
  await expect(page.locator('#cause-criteri input[value="performance_rating"]')).toBeChecked();
  const before = await page.locator("#cause-tabella").textContent();
  await page.locator('#cause-criteri input[value="performance_rating"]').uncheck();
  await expect(page.locator("#cause-tabella")).not.toHaveText(before);

  await station(page, "correttivi").click();
  await page.locator('[data-scelta="full"]').click();
  await expect(page.locator("#piano-tabella tr").nth(1).locator("td").nth(5)).toHaveText(/^[−-]?0\.0%$/);
  const raises = await save(page, () => page.locator("#piano-elenco").click());
  const people = (await readXlsx(await readFile(raises.path)))[0].rows.length - 1;
  await expect(page.locator("#piano-kpi .v").nth(1)).toHaveText(String(people));

  await station(page, "decisioni").click();
  await expect(station(page, "decisioni")).toContainText("0/");
  await page.locator("#dec-0-status").selectOption("justified");
  await expect(page.locator(".card-dec").first()).not.toHaveClass(/is-done/);
  await page.locator("#dec-0-reason").selectOption("hours");
  await page.locator("#dec-0-text").fill("Part-year contracts <b>only</b>");
  await page.locator("#dec-0-evidence").fill("Contracts register");
  await page.locator("#dec-0-owner").fill("Head of HR");
  await expect(page.locator(".card-dec").first()).toHaveClass(/is-done/);
  await expect(station(page, "decisioni")).toContainText("1/");

  await station(page, "documenti").click();
  await page.locator("#azienda").fill("Example Ltd");
  await page.locator('[data-read="report"]').click();
  await expect(page.locator("#doc-anteprima")).toContainText("Example Ltd");
  await expect(page.locator("#doc-anteprima")).toContainText("Part-year contracts <b>only</b>");
  const report = await save(page, () => page.locator('[data-word="report"]').click());
  expect(report.name).toMatch(/^assessment_report_IT_.*\.docx$/);
  expect((await readFile(report.path)).subarray(0, 2).toString()).toBe("PK");
  const filing = await save(page, () => page.locator("[data-csv]").click());
  expect(await readFile(filing.path, "utf8")).toContain('"g_Cat B_gap_hourly"');
  expect(errors).toEqual([]);
});

test("a worker's request gets a dated answer and stays in the register", async ({ page }) => {
  await openSample(page);
  await station(page, "documenti").click();
  await page.locator("#rich-id").fill("nobody");
  await page.locator("#rich-form button").click();
  await expect(page.locator("#rich-errore")).toContainText("nobody");
  const first = (await readFile("data/payroll_extract.csv", "utf8")).split("\n").find((l) => l.includes(",IT,")).split(",")[0];
  await page.locator("#rich-id").fill(first);
  await page.locator("#rich-data").fill("2026-12-31");
  await page.locator("#rich-form button").click();
  await expect(page.locator("#rich-lettera")).toContainText("28 February 2027");
  await expect(page.locator("#rich-lettera")).toContainText("livello retributivo");
  await expect(page.locator("#rich-tabella")).toContainText(first);
});

test("the working file needs its password and brings everything back", async ({ page }) => {
  await openSample(page);
  await page.locator("#azienda").fill("Example Ltd");
  await station(page, "decisioni").click();
  await page.locator("#dec-0-owner").fill("Head of HR");
  await expect(page.locator("#stato-salvataggio")).toHaveText("Changes not saved");
  const shown = await page.locator("#tab-categorie").textContent();

  await page.locator("#salva").click();
  await page.locator("#finestra-password").fill("short");
  await page.locator("#finestra-ok").click();
  await expect(page.locator("#finestra-errore")).toContainText("at least 10");
  await page.locator("#finestra-password").fill(PASSWORD);
  await page.locator("#finestra-password-2").fill(PASSWORD);
  const file = await save(page, () => page.locator("#finestra-ok").click());
  expect(file.name).toMatch(/^example_ltd_.*\.ptcase$/);
  const content = await readFile(file.path);
  expect(content.toString()).not.toContain("Head of HR");
  await expect(page.locator("#stato-salvataggio")).toContainText("example_ltd");

  await page.goto("/index.html?lang=en");
  await expect(page.locator("#azienda")).toHaveValue("");
  await page.locator("#file-lavoro").setInputFiles({ name: file.name, mimeType: "application/json", buffer: content });
  await page.locator("#finestra-password").fill("not this one");
  await page.locator("#finestra-ok").click();
  await expect(page.locator("#finestra-errore")).toContainText("did not open");
  await page.locator("#finestra-password").fill(PASSWORD);
  await page.locator("#finestra-ok").click();
  await expect(page.locator("#finestra")).toBeHidden();
  await expect(page.locator("#dec-0-owner")).toHaveValue("Head of HR");
  await expect(page.locator("#azienda")).toHaveValue("Example Ltd");
  expect(await page.locator("#tab-categorie").textContent()).toBe(shown);
});

test("clearing asks first when decisions would be lost, and a corrected file can keep them", async ({ page }) => {
  await openSample(page);
  await station(page, "decisioni").click();
  await page.locator("#dec-0-owner").fill("Head of HR");
  page.once("dialog", (d) => d.dismiss());
  await page.locator("#pulisci").click();
  await expect(page.locator("#dec-0-owner")).toHaveValue("Head of HR");

  await station(page, "dati").click();
  page.once("dialog", (d) => d.accept());
  // the same file again, as after correcting it in Excel
  const [chooser] = await Promise.all([page.waitForEvent("filechooser"), page.locator("#drop-paghe").click()]);
  await Promise.all([page.waitForEvent("dialog"), chooser.setFiles("data/payroll_extract.csv")]);
  await expect(station(page, "decisioni")).toBeDisabled();
  await expect(page.locator("#esegui")).toBeEnabled();
  await page.locator("#esegui").click();
  await station(page, "decisioni").click();
  await expect(page.locator("#dec-0-owner")).toHaveValue("Head of HR");

  page.once("dialog", (d) => d.accept());
  await page.locator("#pulisci").click();
  await expect(page.locator("#risultati")).toBeHidden();
  await expect(page.locator("#salva")).toBeDisabled();
});

test("the check of the file lists every problem at once, with its line", async ({ page }) => {
  await page.goto("/index.html?lang=en");
  await page.locator("#file-paghe").setInputFiles({ name: "p.csv", mimeType: "text/csv", buffer: Buffer.from(
    "worker_id,gender,base_pay,category,annual_hours,email\nA1,F,30000,X,2080,a@b.eu\nA1,M,abc,X,2080,\nA3,M,30000,X,0,\n") });
  const list = page.locator("#controllo-elenco");
  await expect(list).toContainText("Worker ID repeated");
  await expect(list).toContainText("row 3");
  await expect(list).toContainText("Base pay is not a number");
  await expect(list).toContainText("Contractual hours missing or zero");
  await expect(list).toContainText("row 4");
  await expect(list).toContainText("«email» seems to identify people");
});

test("the page opens again without a connection", async ({ page, context }) => {
  await page.goto("/index.html?lang=en");
  await page.evaluate(() => navigator.serviceWorker.ready);
  await expect.poll(() => page.evaluate(async () => (await (await caches.open("pay-transparency-tool")).keys()).length)).toBeGreaterThan(25);
  await context.setOffline(true);
  await page.reload();
  await expect(page.locator("#esempio")).toBeVisible();
  await expect(station(page, "dati")).toHaveAttribute("aria-current", "page");
  await context.setOffline(false);
});

test("nothing overflows sideways on a phone, in both languages", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 780 });
  await openSample(page);
  for (const lang of ["en", "it"]) {
    await page.locator(`[data-lang="${lang}"]`).click();
    for (const view of ["dati", "risultati", "categorie", "cause", "correttivi", "decisioni", "documenti"]) {
      await station(page, view).click();
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), `${lang} ${view}`).toBeLessThanOrEqual(0);
    }
  }
});

test("a click made while the page is still loading its settings waits instead of being lost", async ({ page }) => {
  let release;
  const held = new Promise((r) => { release = r; });
  await page.route("**/inputs.json", async (route) => { await held; await route.continue(); });
  await page.goto("/index.html?lang=en");
  for (const id of ["esempio", "apri", "file-paghe", "file-griglia", "file-codici"]) await expect(page.locator(`#${id}`)).toBeDisabled();
  release();
  await expect(page.locator("#file-paghe")).toBeEnabled();
  await expect(page.locator("#esempio")).toBeEnabled();
  await page.locator("#file-paghe").setInputFiles("data/payroll_extract.csv");
  await expect(page.locator("#nome-paghe")).toContainText("payroll_extract.csv");
});
