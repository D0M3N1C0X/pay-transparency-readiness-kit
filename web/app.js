// The browser tool's page: payroll in, columns matched, roles scored, assessment run, results shown and downloaded.
// The calculations are in engine.js, verified against pandas on every change; this file only moves data between the
// user and them. Payroll and role files are read in-page; static settings and sample files are same-origin resources.
import { evaluate, derive, byEntity, national, screen, obligations, categoryOrder, sex, number, points, bandFor } from "./engine.js";
import { createI18n } from "./design/i18n.js";
import { readTable, parseCsv, matchColumns, applyMapping, savedMapping, rememberMapping, clearMappings, download, normalise } from "./design/table.js";
import { writeXlsx } from "./design/xlsx.js";
import { UI } from "./text.js";

const CFG = await fetch("./inputs.json").then((r) => r.json());
// Eurostat's figures for every Member State, from where-pay-transparency-bites; the page works without them.
const BENCH = await fetch("./benchmark.json").then((r) => (r.ok ? r.json() : null)).catch(() => null);

const FASCE = { it: [["250 o più", "Ogni anno"], ["Da 150 a 249", "Ogni tre anni"], ["Da 100 a 149", "Ogni tre anni"],
  ["Meno di 100", "Volontaria, salvo obblighi nazionali"]] };
const VOCI = {
  en: [["a_mean_gap_hourly", "(a) Gender pay gap, mean hourly pay"], ["a_mean_gap_annual", "(a) Gender pay gap, mean annual pay"],
    ["b_mean_gap_components", "(b) Gap in complementary or variable pay, mean, among those who receive it"],
    ["c_median_gap_hourly", "(c) Median gender pay gap, hourly pay"], ["c_median_gap_annual", "(c) Median gender pay gap, annual pay"],
    ["d_median_gap_components", "(d) Median gap in complementary or variable pay"],
    ["e_share_women_receiving", "(e) Women who receive complementary or variable pay"], ["e_share_men_receiving", "(e) Men who receive complementary or variable pay"],
    ["base_mean_gap_hourly", "Context: gap on base pay alone, mean hourly"]],
  it: [["a_mean_gap_hourly", "(a) Divario retributivo di genere, paga oraria media"], ["a_mean_gap_annual", "(a) Divario retributivo di genere, paga annua media"],
    ["b_mean_gap_components", "(b) Divario nelle componenti complementari o variabili, media, tra chi le riceve"],
    ["c_median_gap_hourly", "(c) Divario retributivo mediano, paga oraria"], ["c_median_gap_annual", "(c) Divario retributivo mediano, paga annua"],
    ["d_median_gap_components", "(d) Divario mediano nelle componenti complementari o variabili"],
    ["e_share_women_receiving", "(e) Donne che ricevono componenti complementari o variabili"], ["e_share_men_receiving", "(e) Uomini che ricevono componenti complementari o variabili"],
    ["base_mean_gap_hourly", "Contesto: divario sulla sola paga base, media oraria"]],
};

// The columns the assessment reads, with the names payroll exports often use for them.
const CAMPI = [
  ["worker_id", true, ["pseudonymous worker id", "pseudonymous id", "worker pseudonym", "employee pseudonym", "id pseudonimo", "codice pseudonimo"]],
  ["gender", true, ["sex", "sesso", "genere", "plec", "geschlecht", "sexo", "gender code"]],
  ["base_pay", true, ["base salary", "annual base pay", "annual base salary", "salary", "ral", "retribuzione base", "stipendio base", "retribuzione annua lorda", "grundgehalt", "gehalt", "salario base", "salario", "sueldo", "wynagrodzenie zasadnicze", "pensja"]],
  ["payroll_total", false, ["annual gross total", "gross annual total", "annual gross pay total", "total gross annual pay", "gross pay total", "total gross pay", "total gross paid", "gross total paid", "total annual gross pay", "total gross remuneration", "total gross compensation", "total compensation paid", "gross_total_paid", "total_gross_pay", "totale lordo annuo", "totale lordo pagato", "totale retribuzione lorda", "retribuzione lorda totale", "retribuzione annua lorda totale", "retribuzione lorda complessiva", "totale retribuzione annua"]],
  ["role", false, ["job title", "job", "position", "ruolo", "mansione", "posizione", "qualifica", "stanowisko", "rolle", "puesto"]],
  ["category", false, ["category of workers", "job grade", "pay grade", "grade", "band", "categoria", "livello", "grado", "kategoria", "entgeltgruppe"]],
  ["country", false, ["paese", "nazione", "country code", "kraj", "land", "pais"]],
  ["annual_hours", false, ["annual contractual hours", "contractual hours in year", "contracted hours in calendar year", "ore contrattuali annue", "ore contrattuali anno"]],
  ["weekly_hours", false, ["hours per week", "contractual weekly hours", "weekly working hours", "average weekly hours", "average contractual hours per week", "ore settimanali", "ore settimanali medie", "ore contrattuali medie", "orario settimanale", "wochenstunden", "horas semanales", "wymiar godzin"]],
  ["fte", false, ["full time equivalent", "fte %", "part time", "percentuale part time", "etat", "arbeitszeitanteil"]],
].map(([key, required, aliases]) => ({ key, required, aliases }));
const CODICI = [
  ["pay_code", true, ["code", "component code", "payroll code", "codice paga", "codice componente", "codice voce"]],
  ["column_header", true, ["payroll column", "export column", "column header", "payroll export column", "intestazione colonna", "colonna export", "intestazione export"]],
  ["description", true, ["label", "descrizione", "voce"]],
  ["classification", true, ["class", "component classification", "pay type", "classificazione", "tipo componente", "tipo voce"]],
].map(([key, required, aliases]) => ({ key, required, aliases }));
const GRIGLIA = [["role", true, ["ruolo", "mansione", "job title", "position"]], ["skills", true, ["competenze", "skill"]],
  ["effort", true, ["impegno", "sforzo"]], ["responsibility", true, ["responsabilita", "responsibilities"]],
  ["working_conditions", true, ["condizioni di lavoro", "conditions", "condizioni"]]].map(([key, required, aliases]) => ({ key, required, aliases }));
const COMPONENTE = /bonus|commission|allowance|premi|provvigion|indennit|incentiv|variab|zulage|pramie|prowizj|dodat|comision|complement|overtime|straordinar|benefit/;
// A first guess at the components paid by a general rule (Italy's livello retributivo); the user corrects it.
const FISSA = /allowance|indennit|zulage|dodat|superminim|maggioraz|plus/;
const VARIABILE = /bonus|premi|commission|provvigion|incentiv|variab|pramie|prowizj|comision|overtime|straordinar|una.?tantum|one.?off/;
const PERIODI = { pAnnuale: 1, p12: 12, p13: 13, p14: 14 };
const PAY_CLASS = new Map([
  ["fixed", "fixed_continuing"], ["continuing", "fixed_continuing"], ["fixed_continuing", "fixed_continuing"],
  ["fixed_and_continuing", "fixed_continuing"], ["fisso", "fixed_continuing"], ["fissa", "fixed_continuing"],
  ["fisso_continuativo", "fixed_continuing"], ["fissa_continuativa", "fixed_continuing"], ["continuativa", "fixed_continuing"],
  ["variable", "variable"], ["variabile", "variable"], ["variabili", "variable"],
  ["one_off", "one_off"], ["oneoff", "one_off"], ["one_time", "one_off"], ["una_tantum", "one_off"],
  ["occasionale", "one_off"],
]);
function canonicalPayClass(value) { return PAY_CLASS.get(normalise(value)); }
function payClassLabel(value) {
  return t(({ fixed_continuing: "payClassFixed", variable: "payClassVariable", one_off: "payClassOneOff" })[value] || "payClassOneOff");
}
function validatePayCodeItems(items, payroll, checkAmounts = true) {
  const issues = [];
  if (!payroll) return [t("payCodeNeedsPayroll")];
  const seenCodes = new Set(), seenHeaders = new Set();
  for (const item of items) {
    const codeKey = item.pay_code, headerKey = item.column_header;
    if (!payroll.headers.includes(item.column_header)) issues.push(t("payCodeHeaderMissing", { h: item.column_header }));
    if (Object.values(mapping).includes(item.column_header)) issues.push(t("payCodeFieldConflict", { h: item.column_header }));
    if (seenCodes.has(codeKey)) issues.push(t("payCodeDuplicateCode", { c: item.pay_code }));
    if (seenHeaders.has(headerKey)) issues.push(t("payCodeDuplicateHeader", { h: item.column_header }));
    seenCodes.add(codeKey); seenHeaders.add(headerKey);
    if (!canonicalPayClass(item.classification)) issues.push(t("payCodeUnknownClass", { r: item.row, c: item.classification }));
    if (checkAmounts && payroll.headers.includes(item.column_header)) {
      try {
        for (const row of payroll.rows) {
          const value = String(row[item.column_header] ?? "").trim();
          if (value !== "") number(value, payroll.decimalComma);
        }
      } catch { issues.push(t("payCodeNotNumeric", { h: item.column_header })); }
    }
  }
  return [...new Set(issues)];
}
function parsePayCodeMap(table, payroll) {
  if (!table.rows.length) throw new Error(t("eVuoto"));
  if (new Set(table.headers.map(normalise)).size !== table.headers.length) throw new Error(t("payCodeSchema"));
  const { mapping: fields, missing } = matchColumns(table.headers, CODICI);
  if (missing.length) throw new Error(t("payCodeSchema"));
  const items = [];
  for (let i = 0; i < table.rows.length; i++) {
    const row = table.rows[i], line = i + 2;
    const pay_code = String(row[fields.pay_code] ?? "").trim();
    const column_header = String(row[fields.column_header] ?? "").trim();
    const description = String(row[fields.description] ?? "").trim();
    const rawClass = String(row[fields.classification] ?? "").trim();
    if (!pay_code) throw new Error(t("payCodeEmptyCode", { r: line }));
    if (!column_header) throw new Error(t("payCodeEmptyHeader", { r: line }));
    if (!description) throw new Error(t("payCodeEmptyDescription", { r: line }));
    const classification = canonicalPayClass(rawClass);
    if (!classification) throw new Error(t("payCodeUnknownClass", { r: line, c: rawClass }));
    items.push({ pay_code, column_header, description, classification, row: line });
  }
  const issues = validatePayCodeItems(items, payroll);
  if (issues.length) throw new Error(t("payCodeMismatch", { details: issues.join("; ") }));
  return items;
}

const i18n = createI18n(UI, "en");
const t = i18n.t;
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const L = () => UI[i18n.lang];
const pct = (x) => (x == null || Number.isNaN(x) ? "–" : i18n.percent(x, 1).replace(/^-/, "−"));
const workingData = new Map();
const store = {
  get(k, d) { return workingData.has(k) ? workingData.get(k) : d; },
  set(k, v) { workingData.set(k, v); },
  clear() { workingData.clear(); },
};
function clearLegacyWorkingData() {
  try {
    const prefixes = ["strumenti.pt.griglia.", "strumenti.pt.giustificazioni.", "strumenti.colonne.pt."];
    for (let i = localStorage.length - 1; i >= 0; i--) {
      const key = localStorage.key(i);
      if (key && prefixes.some((prefix) => key.startsWith(prefix))) localStorage.removeItem(key);
    }
  } catch { /* storage unavailable */ }
}
clearLegacyWorkingData();
// Scores and justifications stay in page memory and clear when source files change
const chiaveFile = () => (esempio ? "esempio" : normalise(files.paghe?.name || "").slice(0, 80));
const K_GRIGLIA = () => `strumenti.pt.griglia.${chiaveFile()}`, K_GIUST = () => `strumenti.pt.giustificazioni.${chiaveFile()}`;

// state: the files the user gave, the column choices, the role scores and the result of the last run
const files = { paghe: null, griglia: null, codici: null };
let numeriche = [];      // the file's numeric columns not used by a mapped field: the candidates for components
let esempio = false, mapping = {}, mappatureAmbigue = {}, componenti = new Set(), fisse = new Set(), punteggi = {}, generi = {}, risultato = null, entita = null;
let payCodeByHeader = new Map();
const soldi = (x, d = 0) => {
  const v = $("valuta").value;
  if (!v) return i18n.number(x, d);
  return new Intl.NumberFormat(i18n.lang === "it" ? "it-IT" : "en-GB", { style: "currency", currency: v, minimumFractionDigits: d, maximumFractionDigits: d }).format(x).replace(/^-/, "−");
};

$("ore").value = CFG.full_time_weekly_hours;
$("anno-paghe").value = new Date().getFullYear() - 1;
function opzioni() {
  const p = $("paese").value || "IT", q = $("periodo").value || "pAnnuale";
  $("paese").innerHTML = Object.entries(L().paesi).map(([k, v]) => `<option value="${k}" ${k === p ? "selected" : ""}>${esc(v)}</option>`).join("");
  const sett = $("settore").value;
  $("settore").innerHTML = `<option value="">${esc(t("settoreNessuno"))}</option>` + Object.entries(BENCH?.sections || {})
    .map(([k, v]) => `<option value="${k}" ${k === sett ? "selected" : ""}>${esc(`${k} · ${v}`)}</option>`).join("");
  $("periodo").innerHTML = Object.keys(PERIODI).map((k) => `<option value="${k}" ${k === q ? "selected" : ""}>${esc(t(k))}</option>`).join("");
  aggiornaBaseDatiUI();
}
function annoValido() {
  const y = Number($("anno-paghe").value), basis = $("base-dati").value;
  const max = basis === "actual" ? new Date().getFullYear() - 1 : new Date().getFullYear();
  return Number.isInteger(y) && y >= 2000 && y <= max;
}
function aggiornaBaseDatiUI() {
  const actual = $("base-dati").value === "actual";
  if (actual) $("periodo").value = "pAnnuale";
  $("periodo").disabled = actual;
  $("periodo-label").textContent = t(actual ? "periodoActual" : "periodo");
  $("periodo-sub").textContent = t(actual ? "periodoActualSub" : "periodoAnnualizedSub");
  $("base-dati-sub").textContent = t(actual ? "annoPagheSub" : "periodoAnnualizedSub");
  $("campo-ore").style.display = actual || mapping.weekly_hours ? "none" : "block";
}
opzioni();

function messaggio(text, kind = "error") {
  const m = $("errore");
  m.textContent = text || "";
  m.className = `s-msg is-${kind}${text ? " is-shown" : ""}`;
}

// ---- files --------------------------------------------------------------------------------------------------
async function prendiFile(slot, file) {
  try {
    const fields = slot === "paghe" ? CAMPI : slot === "codici" ? CODICI : GRIGLIA;
    const table = await readTable(file, { fields });
    if (!table.rows.length) throw new Error(t("eVuoto"));
    if (slot === "codici") {
      if (!files.paghe) throw new Error(t("payCodeNeedsPayroll"));
      const items = parsePayCodeMap(table, files.paghe);
      files.codici = { name: file.name, ...table, items };
      applicaMappaCodici();
      nascondi();
      $("nome-codici").textContent = `${file.name} · ${items.length}`;
      $("drop-codici").classList.add("is-done");
      messaggio("");
      disegnaComponenti(numeriche.filter((h) => !Object.values(mapping).includes(h)));
      aggiornaStatoPayCode(); pronto();
      return;
    }
    files[slot] = { name: file.name, ...table };
    store.clear();
    punteggi = {};
    if (slot === "paghe") {
      clearMappings();
      files.codici = null; payCodeByHeader = new Map();
      $("file-codici").value = ""; $("nome-codici").textContent = ""; $("codici-sub").textContent = "";
      $("drop-codici").classList.remove("is-done", "is-over");
      files.griglia = null;
      $("file-griglia").value = "";
      $("nome-griglia").textContent = "";
      $("drop-griglia").classList.remove("is-done", "is-over");
      esempio = false; generi = {}; entita = null;
      document.querySelector('input[name="fonte"][value="file"]').checked = true;    // a new file: its own categories first
    }
    if (slot === "griglia") leggiGriglia();
    nascondi();
    $(`nome-${slot}`).textContent = `${file.name} · ${table.rows.length}`;
    $(`drop-${slot}`).classList.add("is-done");
    messaggio("");
    // a grid file changes the categories only: the column choices and ticks made on the payroll file stay
    if (slot === "paghe") colonne(); else if (files.paghe) categorie();
  } catch (e) {
    messaggio(t("eFile", { f: file.name, e: e.message }));
  }
}
for (const slot of Object.keys(files)) {
  const drop = $(`drop-${slot}`), input = $(`file-${slot}`);
  input.addEventListener("change", () => input.files[0] && prendiFile(slot, input.files[0]));
  drop.addEventListener("dragover", (e) => { e.preventDefault(); drop.classList.add("is-over"); });
  drop.addEventListener("dragleave", () => drop.classList.remove("is-over"));
  drop.addEventListener("drop", (e) => {
    e.preventDefault(); drop.classList.remove("is-over");
    if (e.dataTransfer.files[0]) prendiFile(slot, e.dataTransfer.files[0]);
  });
}
const nascondi = () => { risultato = null; $("risultati").style.display = "none"; };

// a grid file: its scores fill the table, and win over the ones remembered
function leggiGriglia() {
  const g = files.griglia;
  const { mapping: m, missing } = matchColumns(g.headers, GRIGLIA);
  if (missing.length) throw new Error(missing.map((k) => t(k === "role" ? "hRuolo" : k)).join(", "));
  for (const r of applyMapping(g.rows, m)) {
    const s = Object.fromEntries(CFG.factors.map((f) => [f, Number(r[f])]));
    if (CFG.factors.every((f) => s[f] >= 1 && s[f] <= 5)) punteggi[String(r.role).trim()] = s;
  }
}

$("esempio").addEventListener("click", async () => {
  try {
    const [p, g] = await Promise.all(["payroll_extract.csv", "job_evaluation.csv"].map(async (u) => {
      const r = await fetch(u);
      if (!r.ok) throw new Error(`${u}: ${r.status}`);
      return r.text();
    }));
    ["paghe", "griglia", "codici"].forEach((slot) => { $("file-" + slot).value = ""; $("nome-" + slot).textContent = ""; $("drop-" + slot).classList.remove("is-done", "is-over"); });
    files.codici = null; payCodeByHeader = new Map(); $("codici-sub").textContent = "";
    files.paghe = { name: "payroll_extract.csv", ...parseCsv(p) };
    files.griglia = { name: "job_evaluation.csv", ...parseCsv(g) };
    esempio = true;
  } catch (e) { messaggio(t("eFile", { f: "sample", e: e.message })); return; }
  store.clear();
  clearMappings();
  punteggi = {};
  $("base-dati").value = "annualized";
  $("anno-paghe").value = "2026";
  aggiornaBaseDatiUI();
  leggiGriglia();
  $("nome-paghe").textContent = `payroll_extract.csv · ${files.paghe.rows.length}`;
  $("nome-griglia").textContent = `job_evaluation.csv · ${files.griglia.rows.length}`;
  ["paghe", "griglia"].forEach((s) => $(`drop-${s}`).classList.add("is-done"));
  messaggio("");
  colonne();
  document.querySelector('input[name="fonte"][value="griglia"]').checked = true;
  categorie();
  calcola();
});

// ---- columns ------------------------------------------------------------------------------------------------
function colonne() {
  const f = files.paghe;
  if (!f) return;
  const m = matchColumns(f.headers, CAMPI, savedMapping("pt", f.headers));
  mapping = m.mapping;
  mappatureAmbigue = m.ambiguous;
  const usate = new Set(Object.values(mapping));
  numeriche = f.headers.filter((h) => !usate.has(h) && f.rows.slice(0, 50).every((r) => {
    try { number(r[h], f.decimalComma); return true; } catch { return false; }
  }));
  componenti = new Set(numeriche.filter((h) => COMPONENTE.test(normalise(h))));
  fisse = new Set([...componenti].filter((h) => FISSA.test(normalise(h)) && !VARIABILE.test(normalise(h))));
  if (files.codici) applicaMappaCodici();
  $("passo-colonne").style.display = "block";
  disegnaMappa(false);
  disegnaComponenti(numeriche);
  aggiornaRiconciliazioneHint();
  disegnaGeneri();
  categorie();
  aggiornaStatoPayCode();
}

// The codes the file uses for gender, each with a first guess the user can correct.
function disegnaGeneri() {
  const f = files.paghe;
  if (!mapping.gender) { $("generi").innerHTML = ""; return; }
  const valori = [...new Set(f.rows.map((r) => String(r[mapping.gender] ?? "").trim()))].slice(0, 30);
  generi = Object.fromEntries(valori.map((v) => [v, generi[v] ?? sex(v) ?? ""]));
  const opz = (v) => [["F", t("gDonna")], ["M", t("gUomo")], ["", t("gNo")]]
    .map(([k, l]) => `<option value="${k}" ${generi[v] === k ? "selected" : ""}>${esc(l)}</option>`).join("");
  $("generi").innerHTML = valori.map((v) => `<div class="s-map-row"><div class="need">«${esc(v || "—")}»</div>
    <select class="s-select" data-g="${esc(v)}" aria-label="${esc(`${t("generi")} · ${v}`)}">${opz(v)}</select></div>`).join("");
  $("generi").querySelectorAll("select").forEach((s) => s.addEventListener("change", () => { generi[s.dataset.g] = s.value; nascondi(); }));
}

const mancanti = () => CAMPI.filter((c) => (c.required || ($("base-dati").value === "actual" && c.key === "annual_hours")) && !mapping[c.key]).map((c) => c.key);
function disegnaMappa(apri) {
  const f = files.paghe;
  const mancantiAttuali = mancanti();
  const manca = mancantiAttuali.length + (mapping.role || mapping.category ? 0 : 1);
  const riconciliazioneAmbigua = $("base-dati").value === "actual" && Boolean(mappatureAmbigue.payroll_total);
  const ambigue = [...new Set([
    ...mancantiAttuali.filter((key) => mappatureAmbigue[key]),
    ...(!mapping.role && !mapping.category ? ["role", "category"].filter((key) => mappatureAmbigue[key]) : []),
    ...(riconciliazioneAmbigua ? ["payroll_total"] : [])
  ])];
  $("colonne-ok").textContent = t("colonneOk", { n: CAMPI.filter((c) => mapping[c.key]).length });
  $("colonne-sub").textContent = ambigue.length
    ? t("colonneAmbigue", { fields: ambigue.map((key) => t(`f_${key}`)).join(", ") })
    : manca ? (mancantiAttuali.length ? t("colonneMancano", { n: mancantiAttuali.length }) : t("ruoloOCategoria"))
      : t("colonneSub");
  const aperta = manca || riconciliazioneAmbigua || apri === "forza";
  $("riepilogo-colonne").style.display = aperta ? "none" : "block";
  $("mappa").style.display = aperta ? "grid" : "none";
  $("campo-ore").style.display = $("base-dati").value === "actual" || mapping.weekly_hours ? "none" : "block";
  $("mappa").innerHTML = CAMPI.map((c) => {
    const scelta = mapping[c.key] || "";
    const richiesto = c.required || ($("base-dati").value === "actual" && c.key === "annual_hours");
    const ambiguo = Boolean(mappatureAmbigue[c.key]) &&
      (richiesto || ((c.key === "role" || c.key === "category") && !mapping.role && !mapping.category)
        || (c.key === "payroll_total" && $("base-dati").value === "actual"));
    const rosso = (richiesto && !scelta) || ambiguo || ((c.key === "role" || c.key === "category") && !mapping.role && !mapping.category);
    return `<div class="s-map-row${rosso ? " is-missing" : ""}"><div class="need">${esc(t(`f_${c.key}`))}
      ${richiesto ? "" : `<small>${esc(t("facoltativa"))}</small>`}</div>
      <select class="s-select" data-key="${c.key}" aria-label="${esc(t(`f_${c.key}`))}">
        ${c.key === "payroll_total" && mappatureAmbigue[c.key] && $("base-dati").value === "actual"
          ? `<option value="">${esc(t("reconChooseColumn"))}</option><option value="__skip_payroll_total__">${esc(t("reconSkipColumn"))}</option>`
          : `<option value="">${esc(t("nonPresente"))}</option>`}
        ${f.headers.map((h) => `<option ${h === scelta ? "selected" : ""}>${esc(h)}</option>`).join("")}
      </select></div>`;
  }).join("");
  $("mappa").querySelectorAll("select").forEach((sel) => sel.addEventListener("change", () => {
    const skipPayrollTotal = sel.dataset.key === "payroll_total" && sel.value === "__skip_payroll_total__";
    const selectedColumn = skipPayrollTotal ? "" : sel.value;
    if (sel.value || skipPayrollTotal) delete mappatureAmbigue[sel.dataset.key];
    mapping = { ...mapping, [sel.dataset.key]: selectedColumn };
    rememberMapping("pt", f.headers, mapping);
    // a column now read as a field cannot also be a component, or it would be counted twice
    componenti.delete(selectedColumn); fisse.delete(selectedColumn);
    applicaMappaCodici();
    disegnaComponenti(numeriche.filter((h) => !Object.values(mapping).includes(h)));
    nascondi();
    disegnaMappa("forza");
    disegnaGeneri();
    categorie();
    aggiornaStatoPayCode(); aggiornaRiconciliazioneHint(); pronto();
  }));
}
$("mostra-colonne").addEventListener("click", () => disegnaMappa("forza"));

function disegnaComponenti(numeriche) {
  $("componenti").innerHTML = numeriche.length
    ? numeriche.map((h) => {
      const item = payCodeByHeader.get(h);
      const label = item ? `${h} · ${item.pay_code} · ${item.description} (${payClassLabel(item.classification)})` : h;
      return `<label><input type="checkbox" value="${esc(h)}" ${item ? "checked disabled" : componenti.has(h) ? "checked" : ""}> ${esc(label)}</label>`;
    }).join("")
    : `<span class="s-why">${esc(t("nessunaColonna"))}</span>`;
  $("componenti").querySelectorAll("input").forEach((c) => c.addEventListener("change", () => {
    if (c.checked) componenti.add(c.value); else { componenti.delete(c.value); fisse.delete(c.value); }
    nascondi();
    disegnaFisse();
    aggiornaStatoPayCode(); pronto();
  }));
  disegnaFisse();
}

function disegnaFisse() {
  const scelte = [...componenti];
  $("fisse").innerHTML = scelte.length
    ? scelte.map((h) => {
      const item = payCodeByHeader.get(h);
      const label = item ? `${h} · ${item.pay_code} · ${item.description} (${payClassLabel(item.classification)})` : h;
      return `<label><input type="checkbox" value="${esc(h)}" ${item ? "disabled" : ""} ${fisse.has(h) ? "checked" : ""}> ${esc(label)}</label>`;
    }).join("")
    : `<span class="s-why">${esc(t("fisseNessuna"))}</span>`;
  $("fisse").querySelectorAll("input").forEach((c) => c.addEventListener("change", () => {
    if (c.checked) fisse.add(c.value); else fisse.delete(c.value);
    nascondi();
  }));
}

// ---- categories of equal value ----------------------------------------------------------------------------
const fonte = () => (mapping.category && (!mapping.role || document.querySelector('input[name="fonte"]:checked').value === "file") ? "file" : "griglia");
function ruoli() {
  const n = new Map();
  for (const r of files.paghe.rows) { const k = String(r[mapping.role] ?? "").trim(); n.set(k, (n.get(k) || 0) + 1); }
  return [...n].sort((a, b) => a[0].localeCompare(b[0], undefined, { numeric: true }));
}
const valutato = (role) => punteggi[role] && CFG.factors.every((f) => punteggi[role][f] >= 1);

function categorie() {
  const f = files.paghe;
  const ok = f && !mancanti().length && (mapping.role || mapping.category);
  $("passo-categorie").style.display = ok ? "block" : "none";
  $("campo-paese").style.display = mapping.country ? "none" : "block";
  if (!ok) { pronto(); return; }
  $("scelta-categorie").style.display = mapping.role && mapping.category ? "grid" : "none";
  if (fonte() === "file") {
    const n = new Set(f.rows.map((r) => String(r[mapping.category] ?? "").trim())).size;
    $("cat-sub").textContent = t("catFile", { c: mapping.category, n });
    $("griglia-wrap").style.display = "none";
  } else {
    $("griglia-wrap").style.display = "block";
    disegnaGriglia();
  }
  pronto();
}
document.querySelectorAll('input[name="fonte"]').forEach((r) => r.addEventListener("change", () => { nascondi(); categorie(); }));

function disegnaGriglia() {
  const rs = ruoli();
  const daFare = rs.filter(([r]) => !valutato(r)).length;
  $("cat-sub").textContent = t("catGriglia", { n: rs.length }) + (daFare ? ` ${t("catDaFare", { n: daFare })}` : "");
  const sel = (role, f) => `<select data-role="${esc(role)}" data-f="${f}" aria-label="${esc(`${role} · ${t(f)}`)}"><option value=""></option>${
    [1, 2, 3, 4, 5].map((v) => `<option ${punteggi[role]?.[f] === v ? "selected" : ""}>${v}</option>`).join("")}</select>`;
  $("griglia").innerHTML = `<tr><th class="l">${esc(t("hRuolo"))}</th><th>${esc(t("hLavoratori"))}</th>${CFG.factors.map((f) => `<th>${esc(t(f))}</th>`).join("")}<th>${esc(t("hPunti"))}</th><th class="l">${esc(t("hCategoria"))}</th></tr>` +
    rs.map(([role, n]) => {
      const p = valutato(role) ? points(punteggi[role], CFG) : null;
      return `<tr class="${p == null ? "todo" : ""}"><td class="l">${esc(role)}</td><td>${n}</td>${CFG.factors.map((f) => `<td>${sel(role, f)}</td>`).join("")}
        <td>${p ?? "–"}</td><td class="l">${p == null ? "–" : esc(bandFor(p, CFG))}</td></tr>`;
    }).join("");
  $("griglia").querySelectorAll("select").forEach((s) => s.addEventListener("change", () => {
    const { role, f } = s.dataset;
    punteggi[role] = { ...(punteggi[role] || {}), [f]: s.value ? Number(s.value) : undefined };
    store.set(K_GRIGLIA(), punteggi);
    nascondi();
    disegnaGriglia();
    pronto();
  }));
}

function pronto() {
  const f = files.paghe;
  const yearOk = annoValido();
  $("avviso-impostazioni").textContent = f && !yearOk ? t("eAnno") : "";
  const payCodeErrors = erroriPayCode();
  const unresolvedPayrollTotal = $("base-dati").value === "actual" && Boolean(mappatureAmbigue.payroll_total);
  $("esegui").disabled = !(f && yearOk && !mancanti().length && (mapping.role || mapping.category)
    && (fonte() === "file" || ruoli().every(([r]) => valutato(r))) && !payCodeErrors.length && !unresolvedPayrollTotal);
}

function scaricaGriglia() {
  const rows = [[t("hRuolo"), t("hLavoratori"), ...CFG.factors.map((f) => t(f)), t("hPunti"), t("hCategoria")],
    ...ruoli().map(([role, n]) => {
      const s = punteggi[role] || {}, p = valutato(role) ? points(s, CFG) : "";
      return [role, n, ...CFG.factors.map((f) => s[f] ?? ""), p, p === "" ? "" : bandFor(p, CFG)];
    })];
  download(writeXlsx([{ name: t("x_griglia"), rows, widths: [30, 12, 14, 12, 16, 20, 10, 12] }]),
    `${i18n.lang === "it" ? "griglia_ruoli" : "job_evaluation"}.xlsx`, "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
}
$("scarica-griglia").addEventListener("click", scaricaGriglia);
$("scarica-griglia-2").addEventListener("click", scaricaGriglia);

// ---- the assessment -----------------------------------------------------------------------------------------
const PAESI = { it: "IT", ita: "IT", italy: "IT", italia: "IT", pl: "PL", pol: "PL", poland: "PL", polska: "PL", polonia: "PL",
  de: "DE", deu: "DE", germany: "DE", deutschland: "DE", germania: "DE", es: "ES", esp: "ES", spain: "ES", espana: "ES", spagna: "ES",
  wlochy: "IT", italien: "IT", niemcy: "DE", alemania: "DE", allemagne: "DE", hiszpania: "ES", spanien: "ES", espagne: "ES",
  polen: "PL", pologne: "PL", italie: "IT" };
function paese(v) {
  const s = String(v ?? "").trim();
  const n = normalise(s);
  return PAESI[n] || PAESI[n.split("_")[0]] || s || $("paese").value;
}
function italiaPresente() {
  const f = files.paghe;
  return mapping.country && f ? f.rows.some((r) => paese(r[mapping.country]) === "IT") : $("paese").value === "IT";
}
function aggiornaBozzaCodici() {
  const actions = $("pay-code-draft-actions");
  if (!actions) return;
  actions.hidden = !files.paghe;
  $("scarica-bozza-codici").disabled = !numeriche.length;
  $("pay-code-draft-hint").textContent = files.paghe
    ? numeriche.length ? t("payCodeDraftHint") : t("payCodeNoNumeric")
    : "";
}
function serializzaCampoCsv(value) { return `"${String(value ?? "").replace(/"/g, '""')}"`; }
function scaricaBozzaCodici() {
  if (!files.paghe || !numeriche.length) return;
  const rows = [
    ["pay_code", "column_header", "description", "classification"],
    ...numeriche.map((header) => ["", header, "", ""]),
  ];
  const csv = rows.map((row) => row.map(serializzaCampoCsv).join(",")).join("\r\n") + "\r\n";
  download("\uFEFF" + csv, "pay_code_map_draft.csv", "text/csv;charset=utf-8");
}
$("scarica-bozza-codici").addEventListener("click", scaricaBozzaCodici);

function erroriPayCode() {
  const isItalianActual = $("base-dati").value === "actual" && italiaPresente();
  if (!files.codici) return isItalianActual && componenti.size ? [t("payCodeRequired")] : [];
  const issues = validatePayCodeItems(files.codici.items, files.paghe, false);
  const mapped = new Set(files.codici.items.map((x) => x.column_header));
  if (isItalianActual) for (const h of componenti) if (!mapped.has(h)) issues.push(t("payCodeUnmappedComponent", { h }));
  return issues.length ? [t("payCodeMismatch", { details: [...new Set(issues)].join("; ") })] : [];
}
function aggiornaStatoPayCode() {
  aggiornaBozzaCodici();
  const el = $("codici-sub");
  if (!el) return;
  const errors = erroriPayCode();
  if (files.codici) {
    const mapped = new Set(files.codici.items.map((x) => x.column_header));
    const candidates = numeriche.filter((h) => COMPONENTE.test(normalise(h)) && !mapped.has(h)).length;
    el.textContent = errors[0] || [t("payCodeLoaded", { n: files.codici.items.length }),
      candidates ? t("payCodeCandidates", { n: candidates }) : ""].filter(Boolean).join(" ");
  } else el.textContent = errors[0] || t("payCodeOptional");
}
function applicaMappaCodici() {
  if (!files.codici || !files.paghe) return;
  const issues = validatePayCodeItems(files.codici.items, files.paghe);
  if (issues.length) { aggiornaStatoPayCode(); return; }
  payCodeByHeader = new Map(files.codici.items.map((item) => [item.column_header, item]));
  componenti = new Set(files.codici.items.map((item) => item.column_header));
  fisse = new Set(files.codici.items.filter((item) => item.classification === "fixed_continuing").map((item) => item.column_header));
}

const chiaveCategoriaRiconciliazione = (country, category) => JSON.stringify([country, category]);
function calcolaRiconciliazione(f, cols, basis, roles, smallCategoryKeys = new Set()) {
  const currency = $("valuta").value;
  const digits = currency
    ? new Intl.NumberFormat(i18n.lang === "it" ? "it-IT" : "en-GB", { style: "currency", currency })
      .resolvedOptions().maximumFractionDigits
    : 2;
  const tolerance = 1 / (10 ** digits);
  const otherNumericColumns = numeriche.filter((h) => !cols.includes(h) && !Object.values(mapping).includes(h));
  const result = {
    status: basis === "actual" ? "not_mapped" : "annualized",
    year: Number($("anno-paghe").value),
    currency,
    digits,
    tolerance,
    rowCount: f.rows.length,
    totalColumn: mapping.payroll_total || "",
    selectedComponents: [...cols],
    otherNumericColumns,
    matched: null,
    mismatched: null,
    missing: null,
    invalid: null,
    maxDifference: null,
    categoryBreakdown: [],
  };
  if (basis !== "actual" || !mapping.payroll_total) return result;

  result.status = "checked";
  result.matched = 0;
  result.mismatched = 0;
  result.missing = 0;
  result.invalid = 0;
  let maxDifference = 0;
  let compared = 0;
  const groups = new Map();
  for (const raw of f.rows) {
    const country = mapping.country ? paese(raw[mapping.country]) : $("paese").value;
    const role = mapping.role ? String(raw[mapping.role] ?? "").trim() : "";
    const category = roles
      ? roles.get(role)?.category || ""
      : mapping.category ? String(raw[mapping.category] ?? "").trim() : "";
    const key = chiaveCategoriaRiconciliazione(country, category);
    if (!groups.has(key)) groups.set(key, {
      key, country, category, rowCount: 0, matched: 0, mismatched: 0, missing: 0, invalid: 0,
    });
    const group = groups.get(key);
    group.rowCount += 1;
    const totalText = String(raw[mapping.payroll_total] ?? "").trim();
    if (!totalText) {
      result.missing += 1;
      group.missing += 1;
      continue;
    }
    try {
      const baseText = String(raw[mapping.base_pay] ?? "").trim();
      if (!baseText) throw new Error("base pay missing");
      const total = number(raw[mapping.payroll_total], f.decimalComma);
      const base = number(raw[mapping.base_pay], f.decimalComma);
      const expected = base + cols.reduce((sum, column) => sum + number(raw[column], f.decimalComma), 0);
      const difference = Math.abs(total - expected);
      if (!Number.isFinite(difference)) throw new Error("invalid amount");
      compared += 1;
      maxDifference = Math.max(maxDifference, difference);
      if (difference <= tolerance + 1e-9) {
        result.matched += 1;
        group.matched += 1;
      } else {
        result.mismatched += 1;
        group.mismatched += 1;
      }
    } catch {
      result.invalid += 1;
      group.invalid += 1;
    }
  }
  result.maxDifference = compared ? maxDifference : null;
  result.categoryBreakdown = [...groups.values()].map((group) => ({
    ...group,
    suppressed: group.rowCount < CFG.min_cell || smallCategoryKeys.has(group.key),
  }));
  return result;
}

function testoRiconciliazione(r) {
  if (r.status === "annualized") return t("reconAnnualized");
  if (r.status === "not_mapped") return t("reconNotMapped");
  const parts = [
    t("reconCounts", { rows: r.rowCount, matched: r.matched, mismatched: r.mismatched, missing: r.missing, invalid: r.invalid }),
    t("reconScope", { components: r.selectedComponents.length }),
    t("reconMax", { difference: r.maxDifference == null ? "—" : soldi(r.maxDifference, r.digits), tolerance: soldi(r.tolerance, r.digits) }),
  ];
  if (r.otherNumericColumns.length) parts.push(t("reconOther", { n: r.otherNumericColumns.length }));
  return parts.join(" ");
}

function mostraRiconciliazioneCategorie(r) {
  const section = $("reconciliation-category-section");
  const table = $("payroll-reconciliation-categories");
  if (r.status !== "checked") {
    section.hidden = true;
    table.innerHTML = "";
    return;
  }
  section.hidden = false;
  $("reconciliation-categories-note").textContent = t("reconCategoriesNote", { min: CFG.min_cell });
  const rows = r.categoryBreakdown.filter((group) => !group.suppressed);
  const includeEmployer = true;
  const headers = [
    ...(includeEmployer ? [t("reconCategoryEmployer")] : []),
    t("reconCategory"), t("reconCategoryRows"), t("reconCategoryMatched"),
    t("reconCategoryMismatched"), t("reconCategoryMissing"), t("reconCategoryInvalid"),
  ];
  table.innerHTML = `<tr>${headers.map((label) => `<th class="l">${esc(label)}</th>`).join("")}</tr>` + (rows.length
    ? rows.map((group) => `<tr>${includeEmployer ? `<td class="l">${esc(nomeEntita(group.country))}</td>` : ""}
        <td class="l">${esc(group.category || t("reconUnclassifiedCategory"))}</td><td>${group.rowCount}</td>
        <td>${group.matched}</td><td>${group.mismatched}</td><td>${group.missing}</td><td>${group.invalid}</td></tr>`).join("")
    : `<tr><td colspan="${headers.length}">${esc(t("reconCategoryEmpty"))}</td></tr>`);
}

function aggiornaRiconciliazioneHint() {
  const el = $("reconciliation-hint");
  if (!el || !files.paghe) return;
  if ($("base-dati").value !== "actual") el.textContent = t("reconHintAnnualized");
  else if (mappatureAmbigue.payroll_total) el.textContent = t("reconHintAmbiguous");
  else if (mapping.payroll_total) el.textContent = t("reconHintMapped", { column: mapping.payroll_total });
  else el.textContent = t("reconHintActual");
}

function calcola() {
  try {
    messaggio("");
    const f = files.paghe, dc = f.decimalComma, basis = $("base-dati").value, year = Number($("anno-paghe").value);
    if (!annoValido()) throw new Error(t("eAnno"));
    if (basis === "actual" && !mapping.annual_hours) throw new Error(t("eOreColonna"));
    const payCodeErrors = erroriPayCode();
    if (payCodeErrors.length) throw new Error(payCodeErrors[0]);
    const mult = basis === "actual" ? 1 : PERIODI[$("periodo").value], ore = Number($("ore").value);
    const roles = fonte() === "griglia" ? evaluate(ruoli().map(([role]) => ({ role, ...punteggi[role] })), CFG) : null;
    const cols = [...componenti];
    let esclusi = 0;
    const altri = {};
    const rows = [];
    const workerIds = new Set();
    f.rows.forEach((raw, i) => {
      const err = (e) => { throw new Error(t("eRiga", { r: i + 2, e })); };
      const workerId = String(raw[mapping.worker_id] ?? "").trim();
      if (!workerId) err(t("eWorkerId"));
      if (workerIds.has(workerId)) err(t("eWorkerIdDuplicate"));
      workerIds.add(workerId);
      const num = (v) => { try { return number(v, dc); } catch { return err(t("eNumero", { e: v })); } };
      const annualHours = mapping.annual_hours ? num(raw[mapping.annual_hours]) : null;
      if (mapping.annual_hours && !(annualHours > 0)) err(t("eOre"));
      const g = generi[String(raw[mapping.gender] ?? "").trim()] || null;
      if (!g) {
        esclusi++;
        const c = mapping.country ? paese(raw[mapping.country]) : $("paese").value;
        altri[c] = (altri[c] || 0) + 1;
        return;
      }
      if (String(raw[mapping.base_pay] ?? "").trim() === "") err(t("ePaga"));
      let hours = ore;
      if (mapping.annual_hours) {
        // derive() accepts weekly hours and multiplies by weeks_per_year; convert annual hours back to its input convention.
        hours = annualHours / CFG.weeks_per_year;
      } else if (basis === "actual") err(t("eOreColonna"));
      else if (mapping.weekly_hours) hours = num(raw[mapping.weekly_hours]);
      else if (mapping.fte) { const x = num(raw[mapping.fte]); hours = (x > 1.5 ? x / 100 : x) * ore; }
      if (!(hours > 0)) err(t("eOre"));
      let category;
      if (roles) category = roles.get(String(raw[mapping.role] ?? "").trim())?.category ?? err(t("eRuolo", { r: raw[mapping.role] }));
      else category = String(raw[mapping.category] ?? "").trim() || err(t("eCategoria"));
      rows.push({ worker_id: workerId, country: mapping.country ? paese(raw[mapping.country]) : $("paese").value,
        gender: g, category, role: mapping.role ? String(raw[mapping.role] ?? "").trim() : "",
        base_pay: num(raw[mapping.base_pay]) * mult, components: cols.map((c) => num(raw[c])), fixed: cols.map((c) => fisse.has(c)),
        weekly_hours: hours });
    });
    if (!rows.length) throw new Error(t("eVuoto"));
    const w = derive(rows, CFG);
    const noti = Object.keys(CFG.entities);
    const countries = [...noti.filter((c) => w.some((r) => r.country === c)), ...[...new Set(w.map((r) => r.country))].filter((c) => !noti.includes(c))];
    const ordine = categoryOrder(w, CFG);
    const screenRows = screen(w, countries, ordine, CFG);
    const smallCategoryKeys = new Set(screenRows.filter((row) => row.small_cell)
      .map((row) => chiaveCategoriaRiconciliazione(row.country, row.category)));
    risultato = { w, countries, esclusi, items: byEntity(w, countries), screen: screenRows,
      national: national(w, countries, CFG), nscreen: screen(w, countries, ordine, CFG, "national"), fisse: cols.filter((c) => fisse.has(c)),
      duties: obligations(w, countries, CFG, altri), reconciliation: calcolaRiconciliazione(f, cols, basis, roles, smallCategoryKeys),
      roles, basis, year, oggi: new Date().toISOString().slice(0, 10) };
    if (!countries.includes(entita) && !(entita === "Group" && countries.length > 1)) entita = countries[0];
    mostra();
    if (esclusi) messaggio(t("esclusi", { n: esclusi }), "info");
    $("risultati").scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  } catch (e) {
    messaggio(e.message);
  }
}
$("esegui").addEventListener("click", calcola);
["paese", "periodo", "ore", "anno-paghe"].forEach((id) => $(id).addEventListener("change", () => { aggiornaStatoPayCode(); nascondi(); pronto(); }));
$("anno-paghe").addEventListener("input", pronto);
$("base-dati").addEventListener("change", () => {
  aggiornaBaseDatiUI();
  if (files.paghe) { disegnaMappa(false); categorie(); }
  aggiornaStatoPayCode();
  aggiornaRiconciliazioneHint();
  nascondi();
  pronto();
});
$("valuta").addEventListener("change", () => mostra());
$("settore").addEventListener("change", () => mostra());

$("pulisci").addEventListener("click", () => {
  store.clear();
  clearMappings();
  clearLegacyWorkingData();
  Object.keys(files).forEach((slot) => {
    files[slot] = null;
    $("file-" + slot).value = "";
    $("nome-" + slot).textContent = "";
    $("drop-" + slot).classList.remove("is-done", "is-over");
  });
  numeriche = []; esempio = false; mapping = {}; mappatureAmbigue = {}; componenti = new Set(); fisse = new Set(); payCodeByHeader = new Map();
  punteggi = {}; generi = {}; risultato = null; entita = null;
  ["mappa", "componenti", "fisse", "generi", "griglia", "entita", "kpis", "tab-obblighi", "tab-voci",
    "grafico-quartili", "grafico-categorie", "tab-categorie", "tab-italia-voci", "tab-italia-cat",
    "payroll-reconciliation-categories"]
    .forEach((id) => { $(id).innerHTML = ""; });
  ["colonne-ok", "colonne-sub", "codici-sub", "cat-sub", "voci-sub", "stampa-meta", "avviso-base", "nota-piccole", "nota-italia", "reconciliation-hint", "payroll-reconciliation-result", "reconciliation-categories-note"]
    .forEach((id) => { $(id).textContent = ""; });
  $("reconciliation-category-section").hidden = true;
  $("pay-code-draft-actions").hidden = true;
  $("passo-colonne").style.display = "none";
  $("passo-categorie").style.display = "none";
  $("risultati").style.display = "none";
  $("esegui").disabled = true;
  $("paese").value = "IT";
  $("base-dati").value = "actual";
  $("anno-paghe").value = new Date().getFullYear() - 1;
  $("periodo").value = "pAnnuale";
  $("valuta").value = "EUR";
  $("ore").value = CFG.full_time_weekly_hours;
  aggiornaBaseDatiUI();
  $("avviso-impostazioni").textContent = "";
  document.querySelector("input[name=\"fonte\"][value=\"file\"]").checked = true;
  messaggio(t("cleared"), "info");
});

// ---- results ------------------------------------------------------------------------------------------------
const nomePaese = (c) => L().paesi[c] || c;
// the sample employer's entities have site names; a client's file is named by country
const nomeEntita = (c) => (c === "Group" ? t("gruppo") : (esempio && CFG.entities[c]) || nomePaese(c));
const stato = (s) => ({ flag: t("sFlag"), ok: t("sOk"), one_sex: t("sOneSex") })[s];
const pill = (s) => `<span class="s-pill ${s === "flag" ? "is-high" : s === "ok" ? "is-ok" : "is-medium"}">${esc(stato(s))}</span>`;
const data = (iso) => (iso ? new Date(`${iso}T00:00:00`).toLocaleDateString(i18n.lang === "it" ? "it-IT" : "en-GB", { day: "numeric", month: "long", year: "numeric" }) : "–");
const fascia = (o) => (FASCE[i18n.lang] ? FASCE[i18n.lang][o.band] : [o.size_band, o.frequency]);
const righeEntita = () => risultato.screen.filter((r) => entita === "Group" || r.country === entita);
const chiaveGiust = (r) => `${r.country}|${r.category}`;

function mostra() {
  if (!risultato) return;
  const { countries, items, duties, esclusi } = risultato;
  $("risultati").style.display = "block";
  const scelte = countries.length > 1 ? [...countries, "Group"] : countries;
  $("entita").innerHTML = scelte.map((c) => `<button type="button" data-e="${esc(c)}" aria-pressed="${c === entita}">${esc(c === "Group" ? t("gruppo") : nomeEntita(c))}</button>`).join("");
  $("entita").querySelectorAll("button").forEach((b) => b.addEventListener("click", () => { entita = b.dataset.e; mostra(); }));
  const it = items[entita], cats = righeEntita();
  const flag = cats.filter((r) => r.status === "flag");
  // small categories stay out of the total: with the other costs on show, it would give theirs away
  const costo = flag.filter((r) => !r.small_cell && r.remedy_basis === "hourly").reduce((s, r) => s + r.remedy_cost, 0);
  const fuori = flag.filter((r) => r.small_cell).length;
  const annualOnly = flag.filter((r) => !r.small_cell && r.remedy_basis === "annual_only").length;
  const noteCosto = (fuori ? '<div class="note">' + esc(t("notaCosto", { n: fuori })) + "</div>" : "")
    + (annualOnly ? '<div class="note">' + esc(t("notaAnnualeOnly", { n: annualOnly })) + "</div>" : "");
  $("kpis").innerHTML = [[t("kLavoratori"), i18n.number(it.workers), ""], [t("kDivario"), pct(it.a_mean_gap_hourly), Math.abs(it.a_mean_gap_hourly) >= CFG.threshold ? "is-bad" : "is-good"],
    [t("kCategorie"), `${flag.length} / ${cats.length}`, flag.length ? "is-bad" : "is-good"], [t("kCosto"), soldi(costo) + noteCosto, ""]]
    .map(([k, v, c]) => `<div class="s-kpi ${c}"><div class="k">${esc(k)}</div><div class="v">${v}</div></div>`).join("");
  const basisLabel = t(risultato.basis === "actual" ? "basisActual" : "basisAnnualized");
  $("stampa-meta").textContent = nomeEntita(entita) + " · " + t("stampaMeta", { f: t("payrollFileLabel"), basis: basisLabel, year: risultato.year, oggi: data(risultato.oggi), n: i18n.number(it.workers) });
  $("avviso-base").textContent = t(risultato.basis === "actual" ? "basisActualNote" : "basisAnnualizedNote", { year: risultato.year });
  $("payroll-reconciliation-result").textContent = testoRiconciliazione(risultato.reconciliation);
  mostraRiconciliazioneCategorie(risultato.reconciliation);

  $("tab-obblighi").innerHTML = `<tr><th class="l">${esc(t("hPaese"))}</th><th>${esc(t("hLavoratori"))}</th><th class="l">${esc(t("hFascia"))}</th><th class="l">${esc(t("hFrequenza"))}</th><th>${esc(t("hPrimo"))}</th><th>${esc(t("hRimedio"))}</th><th class="l">${esc(t("hStato"))}</th></tr>` +
    duties.map((o) => {
      const [fa, fr] = fascia(o), n = o.transposition;
      return `<tr><td class="l"><b>${esc(nomeEntita(o.country))}</b></td><td>${i18n.number(o.workers)}</td><td class="l">${esc(fa)}</td><td class="l">${esc(fr)}</td>
        <td>${data(o.first_report)}</td><td>${data(o.remedy_by)}</td>
        <td class="l">${n ? `${esc(L().statusT[n.status] || n.status)}<details class="naz"><summary>${esc(t("dettagli"))}</summary><p>${esc(n.instrument)}</p><p>${esc(n.reporting)}</p><p>${esc(n.notes)}</p><p class="note">${esc(t("xVerificato"))}: ${data(n.checked_on)}</p></details>`
          : esc(t("nonSeguito"))}</td></tr>`;
    }).join("");

  $("voci-sub").textContent = t("vociSub", { e: nomeEntita(entita), n: i18n.number(it.workers), d: i18n.number(it.women), u: i18n.number(it.men) });
  $("tab-voci").innerHTML = `<tr><th class="l">${esc(t("hVoce"))}</th><th>${esc(t("hValore"))}</th></tr>` +
    VOCI[i18n.lang].map(([k, label]) => `<tr><td class="l">${esc(label)}</td><td><b>${pct(it[k])}</b></td></tr>`).join("");
  $("grafico-quartili").innerHTML = graficoQuartili(it);
  $("grafico-categorie").innerHTML = graficoCategorie(cats);
  tabellaCategorie(cats);
  sezioneItalia();
  confronto(it);
  $("scarica-griglia-2").hidden = fonte() !== "griglia";
  $("vai-fasce").href = `https://d0m3n1c0x.github.io/equal-value-pay-ranges/tool/${i18n.lang === "it" ? "?lang=it" : ""}`;
}

// The employer's gap next to Eurostat's: national, inside sectors, its own sector, large enterprises, the EU.
const GEO = { GR: "EL" };
function confronto(it) {
  const geo = GEO[entita] || entita, c = BENCH?.countries[geo], eu = BENCH?.countries[BENCH?.eu];
  $("sez-confronto").style.display = c ? "block" : "none";
  if (!c) return;
  const nome = nomePaese(entita) === entita ? c.name : nomePaese(entita), q = (x) => pct(x / 100);
  const sett = $("settore").value, rows = [[t("bTuo"), pct(it.a_mean_gap_hourly), t("bTuoSub")],
    [t("bNaz", { c: nome, y: c.published_year }), q(c.published), ""]];
  if (c.inside_sectors_2022 != null) rows.push([t("bInside", { c: nome }), q(c.inside_sectors_2022), t("bInsideSub")]);
  if (sett && c.sectors[sett] != null) rows.push([t("bSettore", { c: nome, s: BENCH.sections[sett], y: c.sector_year }), q(c.sectors[sett]), ""]);
  if (c.large_2022 != null) rows.push([t("bGrandi", { c: nome }), q(c.large_2022), ""]);
  if (eu) rows.push([t("bUE", { y: eu.published_year }), q(eu.published), ""]);
  $("confronto-sub").textContent = t("confrontoSub", { e: nomeEntita(entita) });
  $("tab-confronto").innerHTML = rows.map(([k, v, sub], i) =>
    `<tr><td class="l">${i ? esc(k) : `<b>${esc(k)}</b>`}${sub ? `<small>${esc(sub)}</small>` : ""}</td><td>${i ? v : `<b>${v}</b>`}</td></tr>`).join("");
  const lettura = c.inside_sectors_2022 == null ? ""
    : t(it.a_mean_gap_hourly * 100 > c.published ? "bLettura" : "bLetturaSotto", { c: nome, i: q(c.inside_sectors_2022), p: q(c.published_2022) }) + " ";
  $("nota-confronto").innerHTML = `${esc(lettura)}${esc(t("notaConfronto"))} <a href="https://d0m3n1c0x.github.io/where-pay-transparency-bites/dashboard/" target="_blank" rel="noreferrer">where-pay-transparency-bites</a>.`;
}

// Italy's narrower measure, side by side with the Directive's, for an Italian employer.
function sezioneItalia() {
  const nat = risultato.national[entita];
  $("sez-italia").style.display = nat ? "block" : "none";
  if (!nat) return;
  const dir = risultato.items[entita];
  const diff = (a, b) => (a == null || b == null || Number.isNaN(a) || Number.isNaN(b) ? "–"
    : `${b >= a ? "+" : "−"}${i18n.number(Math.abs(b - a) * 100, 1)}`);
  const voci = VOCI[i18n.lang].filter(([k]) => /^(a_|c_)/.test(k))
    .concat([1, 2, 3, 4].map((q) => [`f_q${q}_share_women`, `(f) ${t("donne")} · ${t("quartile", { q })}`]));
  $("tab-italia-voci").innerHTML = `<tr><th class="l">${esc(t("hVoce"))}</th><th>${esc(t("hDirettiva"))}</th><th>${esc(t("hItalia"))}</th><th>${esc(t("hDiff"))}</th></tr>` +
    voci.map(([k, label]) => `<tr><td class="l">${esc(label)}</td><td>${pct(dir[k])}</td><td><b>${pct(nat[k])}</b></td><td>${diff(dir[k], nat[k])}</td></tr>`).join("");
  const dirRow = new Map(risultato.screen.filter((r) => r.country === entita).map((r) => [r.category, r]));
  const righe = risultato.nscreen.filter((r) => r.country === entita);
  const lock = `<span class="lock">🔒 ${esc(t("riservato"))}</span>`;
  $("tab-italia-cat").innerHTML = `<tr><th class="l">${esc(t("hCategoria"))}</th><th>${esc(t("donne"))}</th><th>${esc(t("uomini"))}</th>
    <th>${esc(t("hDivOrario"))}</th><th>${esc(t("hDivAnnuo"))}</th><th class="l">${esc(t("hEsitoIt"))}</th><th class="l">${esc(t("hEsitoDir"))}</th><th>${esc(t("hCosto"))}</th></tr>` +
    righe.map((r) => { const d = dirRow.get(r.category) || {};
      return `<tr><td class="l"><b>${esc(r.category)}</b></td><td>${r.women}</td><td>${r.men}</td>
        ${r.small_cell ? `<td>${lock}</td><td>${lock}</td>` : `<td><b>${pct(r.gap_hourly)}</b></td><td>${pct(r.gap_annual)}</td>`}
        <td class="l">${pill(r.status)}</td><td class="l">${d.status ? pill(d.status) : "–"}</td>
        <td>${r.status !== "flag" ? "–" : r.small_cell ? lock : r.remedy_basis === "annual_only" ? esc(t("annualOnlyReview")) : soldi(r.remedy_cost)}</td></tr>`; }).join("");
  const cambiano = righe.filter((r) => dirRow.get(r.category)?.status !== r.status).length;
  const f = risultato.fisse;
  $("nota-italia").textContent = `${cambiano ? t("italiaCambia", { n: cambiano }) : t("italiaUguale")} ${f.length ? t("italiaFisse", { c: f.join(", ") }) : t("italiaSoloBase")}`;
}

function graficoQuartili(it) {
  const W = 720, row = 40, lab = 150, H = row * 4 + 8, bw = W - lab - 10;
  const bars = [1, 2, 3, 4].map((q, i) => {
    const d = it[`f_q${q}_share_women`] || 0, y = i * row + 6, wd = d * bw;
    const edge = q === 1 ? ` · ${t("qBassa")}` : q === 4 ? ` · ${t("qAlta")}` : "";
    return `<text x="0" y="${y + 20}" class="lab">${esc(t("quartile", { q }) + edge)}</text>
      <rect x="${lab}" y="${y}" width="${wd}" height="28" rx="6" fill="var(--women)"/>
      <rect x="${lab + wd}" y="${y}" width="${bw - wd}" height="28" rx="6" fill="var(--men)"/>
      ${d > 0.12 ? `<text x="${lab + 8}" y="${y + 19}" style="fill:#fff;font-weight:600">${pct(d)}</text>` : ""}
      ${1 - d > 0.12 ? `<text x="${lab + bw - 8}" y="${y + 19}" text-anchor="end" style="fill:#fff;font-weight:600">${pct(1 - d)}</text>` : ""}`;
  }).join("");
  return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(t("quartili"))}">${bars}</svg>`;
}

function graficoCategorie(cats) {
  const rows = cats.filter((r) => r.status !== "one_sex" && !r.small_cell);
  if (!rows.length) return "";
  const W = 720, row = 30, lab = entita === "Group" ? 170 : 110, H = rows.length * row + 30, right = 64;
  const max = Math.max(0.1, ...rows.map((r) => Math.abs(r.gap_hourly))) * 1.05;
  const x0 = lab + (W - lab - right) / 2, sc = (W - lab - right) / 2 / max;
  const th = CFG.threshold * sc;
  const bars = rows.map((r, i) => {
    const y = i * row + 24, v = r.gap_hourly, wd = Math.abs(v) * sc, x = v >= 0 ? x0 : x0 - wd;
    const name = entita === "Group" ? `${r.country} · ${r.category}` : r.category;
    const tx = v >= 0 ? x0 + wd + 6 : x0 - wd - 6;
    return `<text x="0" y="${y + 15}" class="lab">${esc(name)}</text>
      <rect x="${x}" y="${y + 2}" width="${Math.max(wd, 1)}" height="20" rx="4" fill="${r.status === "flag" ? "var(--bad)" : "var(--women)"}"/>
      <text x="${tx}" y="${y + 16}" text-anchor="${v >= 0 ? "start" : "end"}">${pct(v)}</text>`;
  }).join("");
  const axis = `<line x1="${x0}" x2="${x0}" y1="16" y2="${H}" stroke="var(--line)"/>
    <line x1="${x0 + th}" x2="${x0 + th}" y1="16" y2="${H}" stroke="var(--muted)" stroke-dasharray="4 4"/>
    <line x1="${x0 - th}" x2="${x0 - th}" y1="16" y2="${H}" stroke="var(--muted)" stroke-dasharray="4 4"/>
    <text x="${x0 + th}" y="11" text-anchor="middle">+${i18n.percent(CFG.threshold, 0)}</text>
    <text x="${x0 - th}" y="11" text-anchor="middle">−${i18n.percent(CFG.threshold, 0)}</text>`;
  return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(t("categorie"))}">${axis}${bars}</svg>`;
}

function tabellaCategorie(cats) {
  const giust = store.get(K_GIUST(), {});
  const ora = (x) => soldi(x, 2);
  const lock = `<span class="lock">🔒 ${esc(t("riservato"))}</span>`;
  $("tab-categorie").innerHTML = `<tr>${entita === "Group" ? `<th class="l">${esc(t("hPaese"))}</th>` : ""}<th class="l">${esc(t("hCategoria"))}</th><th>${esc(t("donne"))}</th><th>${esc(t("uomini"))}</th>
    <th>${esc(t("hMediaD"))}</th><th>${esc(t("hMediaU"))}</th><th>${esc(t("hDivBase"))}</th><th>${esc(t("hDivComp"))}</th><th>${esc(t("hDivOrario"))}</th><th>${esc(t("hDivAnnuo"))}</th>
    <th class="l">${esc(t("hEsito"))}</th><th>${esc(t("hCosto"))}</th></tr>` +
    cats.map((r) => {
      const k = chiaveGiust(r), testo = giust[k] || "";
      return `<tr>${entita === "Group" ? `<td class="l">${esc(r.country)}</td>` : ""}<td class="l"><b>${esc(r.category)}</b></td><td>${r.women}</td><td>${r.men}</td>
      <td>${r.small_cell ? lock : ora(r.hourly_total_women)}</td><td>${r.small_cell ? lock : ora(r.hourly_total_men)}</td>
      ${r.small_cell ? `<td>${lock}</td><td>${lock}</td><td>${lock}</td><td>${lock}</td>`
        : `<td>${pct(r.gap_base)}</td><td>${pct(r.gap_components)}</td><td><b>${pct(r.gap_hourly)}</b></td><td>${pct(r.gap_annual)}</td>`}<td class="l">${pill(r.status)}</td>
      <td>${r.status !== "flag" ? "–" : r.small_cell ? lock : r.remedy_basis === "annual_only" ? esc(t("annualOnlyReview")) : soldi(r.remedy_cost)}</td></tr>${r.status !== "flag" ? ""
        : `<tr class="giust-row"><td class="l" colspan="${entita === "Group" ? 12 : 11}"><label class="s-why" for="g-${esc(k)}">${esc(t("hGiust"))} · ${esc(r.category)}</label>
        <textarea class="giust" id="g-${esc(k)}" data-k="${esc(k)}" placeholder="${esc(t("giustPh"))}">${esc(testo)}</textarea><div class="giust-print">${esc(testo)}</div></td></tr>`}`;
    }).join("");
  $("tab-categorie").querySelectorAll("textarea").forEach((a) => a.addEventListener("input", () => {
    const g = store.get(K_GIUST(), {});
    g[a.dataset.k] = a.value;
    store.set(K_GIUST(), g);
    a.nextElementSibling.textContent = a.value;
  }));
  const piccole = cats.filter((r) => r.small_cell).length;
  $("nota-piccole").textContent = piccole ? t("notaPiccole", { n: piccole, m: CFG.min_cell }) : "";
}
$("stampa").addEventListener("click", () => print());

$("scarica-xlsx").addEventListener("click", () => {
  const { countries, items, screen: s, duties, roles, w, esclusi } = risultato;
  const giust = store.get(K_GIUST(), {});
  const p100 = (x) => (x == null || Number.isNaN(x) ? "" : Math.round(x * 10000) / 100);
  const entities = countries.length > 1 ? [...countries, "Group"] : countries;
  const sintesi = [[`${t("hVoce")} (${t("xPct")})`, ...entities.map(nomeEntita)],
    [t("kLavoratori"), ...entities.map((e) => items[e].workers)], [t("donne"), ...entities.map((e) => items[e].women)],
    [t("uomini"), ...entities.map((e) => items[e].men)],
    ...VOCI[i18n.lang].map(([k, label]) => [label, ...entities.map((e) => p100(items[e][k]))]),
    ...[1, 2, 3, 4].flatMap((q) => [[`(f) ${t("donne")} · ${t("quartile", { q })}`, ...entities.map((e) => p100(items[e][`f_q${q}_share_women`]))],
      [`(f) ${t("uomini")} · ${t("quartile", { q })}`, ...entities.map((e) => p100(items[e][`f_q${q}_share_men`]))]])];
  const remedy = Object.fromEntries(duties.map((o) => [o.country, o.remedy_by]));
  const categorieX = [[t("hPaese"), t("hCategoria"), t("donne"), t("uomini"), t("xMediaD"), t("xMediaU"), `${t("hDivBase")} (%)`, `${t("hDivComp")} (%)`,
    `${t("hDivOrario")} (%)`, `${t("hDivAnnuo")} (%)`, t("hEsito"), t("hCosto"), t("hGiust"), t("xResponsabile"), t("xEntro")],
    ...s.map((r) => [nomeEntita(r.country), r.category, r.women, r.men, r.small_cell ? t("riservato") : Math.round(r.hourly_total_women * 100) / 100,
      r.small_cell ? t("riservato") : Math.round(r.hourly_total_men * 100) / 100,
      ...(r.small_cell ? Array(4).fill(t("riservato")) : [p100(r.gap_base), p100(r.gap_components), p100(r.gap_hourly), p100(r.gap_annual)]),
      stato(r.status), r.status !== "flag" ? "" : r.small_cell ? t("riservato") : r.remedy_basis === "annual_only" ? t("annualOnlyReview") : Math.round(r.remedy_cost),
      giust[chiaveGiust(r)] || "", "", r.status === "flag" ? remedy[r.country] || "" : ""])];
  const obblighi = [[t("hPaese"), t("hLavoratori"), t("hFascia"), t("hFrequenza"), t("hPrimo"), t("hRimedio"), t("hStato"), t("xIstituto"), t("xNote"), t("xVerificato")],
    ...duties.map((o) => { const [fa, fr] = fascia(o), n = o.transposition || {};
      return [nomeEntita(o.country), o.workers, fa, fr, o.first_report || "", o.remedy_by || "", n.status ? L().statusT[n.status] || n.status : t("nonSeguito"),
        n.instrument || "", n.notes || "", n.checked_on || ""]; })];
  const sheets = [
    { name: t("x_sintesi"), rows: sintesi, widths: [70, ...entities.map(() => 18)] },
    { name: t("x_categorie"), rows: categorieX, widths: [18, 12, 9, 9, 16, 16, 14, 16, 14, 14, 20, 14, 50, 18, 14] },
    { name: t("x_obblighi"), rows: obblighi, widths: [18, 12, 16, 22, 14, 18, 20, 50, 60, 14] },
  ];
  const reconciliation = risultato.reconciliation;
  const reconciliationStatus = reconciliation.status === "checked" ? t("reconChecked")
    : reconciliation.status === "annualized" ? t("reconAnnualized") : t("reconNotMapped");
  sheets.push({ name: t("x_reconciliation"), rows: [
    [t("reconLabel"), t("reconValue")],
    [t("reconStatusLabel"), reconciliationStatus],
    [t("reconYear"), reconciliation.year],
    [t("reconTotalColumn"), reconciliation.totalColumn],
    [t("reconRows"), reconciliation.rowCount],
    [t("reconMatches"), reconciliation.matched ?? ""],
    [t("reconMismatches"), reconciliation.mismatched ?? ""],
    [t("reconMissing"), reconciliation.missing ?? ""],
    [t("reconInvalid"), reconciliation.invalid ?? ""],
    [t("reconTolerance"), reconciliation.status === "checked" ? reconciliation.tolerance : ""],
    [t("reconMaxDifference"), reconciliation.maxDifference ?? ""],
    [t("reconComponents"), reconciliation.selectedComponents.join(", ")],
    [t("reconOtherColumns"), reconciliation.otherNumericColumns.join(", ")],
    [t("reconPrivacy"), t("reconNoIds")],
  ], widths: [42, 82] });
  const reconciliationCategories = reconciliation.categoryBreakdown.filter((group) => !group.suppressed);
  const reconciliationCategoryRows = [
    [t("reconCategoryEmployer"), t("reconCategory"), t("reconCategoryRows"), t("reconCategoryMatched"),
      t("reconCategoryMismatched"), t("reconCategoryMissing"), t("reconCategoryInvalid")],
    ...(reconciliation.status === "checked" ? reconciliationCategories.map((group) => [
      nomeEntita(group.country), group.category || t("reconUnclassifiedCategory"), group.rowCount,
      group.matched, group.mismatched, group.missing, group.invalid,
    ]) : []),
  ];
  if (reconciliation.status !== "checked" || !reconciliationCategories.length) {
    reconciliationCategoryRows.push([t("reconCategoryEmpty")]);
  }
  reconciliationCategoryRows.push([], [t("reconPrivacy"), t("reconCategoriesNote", { min: CFG.min_cell })]);
  sheets.push({ name: t("x_reconciliationCategories"), rows: reconciliationCategoryRows, widths: [22, 34, 14, 18, 18, 16, 18] });
  if (files.codici) sheets.push({ name: t("x_paycodes"), rows: [
    [t("hPayCode"), t("hPayHeader"), t("hPayDescription"), t("hPayClassification"), t("hPayInTotal"), t("hPayFixed")],
    ...files.codici.items.map((item) => [item.pay_code, item.column_header, item.description, payClassLabel(item.classification),
      t("yes"), fisse.has(item.column_header) ? t("yes") : t("no")]),
  ], widths: [20, 36, 38, 24, 24, 38] });
  for (const [c, nat] of Object.entries(risultato.national)) {
    const dir = items[c];
    const voci = VOCI[i18n.lang].filter(([k]) => /^(a_|c_)/.test(k))
      .concat([1, 2, 3, 4].map((q) => [`f_q${q}_share_women`, `(f) ${t("donne")} · ${t("quartile", { q })}`]));
    const dirStato = new Map(s.filter((r) => r.country === c).map((r) => [r.category, r.status]));
    sheets.push({ name: Object.keys(risultato.national).length > 1 ? `${t("x_italia")} ${c}` : t("x_italia"), rows: [
      [`${t("hVoce")} (${t("xPct")})`, t("hDirettiva"), t("hItalia")],
      ...voci.map(([k, label]) => [label, p100(dir[k]), p100(nat[k])]), [],
      [t("hCategoria"), t("donne"), t("uomini"), `${t("hDivOrario")} (%)`, `${t("hDivAnnuo")} (%)`, t("hEsitoIt"), t("hEsitoDir"), t("hCosto")],
      ...risultato.nscreen.filter((r) => r.country === c).map((r) => [r.category, r.women, r.men,
        r.small_cell ? t("riservato") : p100(r.gap_hourly), r.small_cell ? t("riservato") : p100(r.gap_annual), stato(r.status),
        stato(dirStato.get(r.category)), r.status !== "flag" ? "" : r.small_cell ? t("riservato") : r.remedy_basis === "annual_only" ? t("annualOnlyReview") : Math.round(r.remedy_cost)]),
      [], [risultato.fisse.length ? t("italiaFisse", { c: risultato.fisse.join(", ") }) : t("italiaSoloBase")]],
      widths: [60, 22, 22, 14, 14, 20, 20, 14] });
  }
  if (roles) {
    const n = new Map();
    w.forEach((r) => n.set(r.role, (n.get(r.role) || 0) + 1));
    sheets.push({ name: t("x_griglia"), rows: [[t("hRuolo"), t("hLavoratori"), ...CFG.factors.map((f) => t(f)), t("hPunti"), t("hCategoria")],
      ...[...roles].map(([role, v]) => [role, n.get(role) || 0, ...CFG.factors.map((f) => punteggi[role][f]), v.points, v.category])],
      widths: [30, 12, 14, 12, 16, 20, 10, 12] });
  }
  sheets.push({ name: t("x_impostazioni"), rows: [[t("x_impostazioni"), ""], [t("xFile"), t("payrollFileLabel")], [t("xData"), risultato.oggi],
    [t("xYear"), risultato.year], [t("xBasis"), t(risultato.basis === "actual" ? "basisActual" : "basisAnnualized")],
    [t("xHoursBasis"), t(mapping.annual_hours ? "xAnnualHours" : "xWeeklyHours")],
    [t("xPeriodo"), t(risultato.basis === "actual" ? "periodoActual" : $("periodo").value)],
    [t("xOre"), mapping.annual_hours || mapping.weekly_hours ? "—" : Number($("ore").value)], [t("xSoglia"), i18n.percent(CFG.threshold, 0)],
    [t("xMinimo"), CFG.min_cell], [t("xEsclusi"), esclusi], [t("valuta"), $("valuta").value || "—"], [t("xFonte"), "https://github.com/D0M3N1C0X/pay-transparency-readiness-kit/blob/main/docs/method.md"]],
    widths: [44, 70] });
  download(writeXlsx(sheets), `${i18n.lang === "it" ? "verifica_divario" : "pay_gap_assessment"}_${risultato.oggi}.xlsx`,
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
});

i18n.apply();
aggiornaBaseDatiUI();
i18n.onChange(() => {
  opzioni();
  if (files.paghe) { disegnaMappa(false); disegnaFisse(); categorie(); }
  aggiornaStatoPayCode();
  aggiornaRiconciliazioneHint();
  mostra();
});
