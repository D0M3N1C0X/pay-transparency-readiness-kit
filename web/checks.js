// Everything wrong with a payroll file, in one pass: what stops the assessment and what only deserves a look. The
// assessment itself still refuses a bad row; this list lets the person fix the whole file once instead of one row at
// a time. Pure functions: no page, no network, no text (the page translates each code).
//
//   checkPayroll(file, how) -> [{ code, level: "stop" | "look", count, rows: [line numbers], detail }]
import { number } from "./engine.js";

const median = (xs) => { const s = [...xs].sort((a, b) => a - b), k = s.length >> 1; return s.length ? (s.length % 2 ? s[k] : (s[k - 1] + s[k]) / 2) : NaN; };
const plain = (h) => String(h).normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
// Columns that name a person. A pseudonymous ID is expected; these should not be in the file at all.
const PERSONAL = /^(first |last |full |employee |worker )?name$|^(nome|cognome|nominativo|nome cognome|cognome nome|dipendente|surname|family name|nachname|vorname|apellidos?|nombre|imie|nazwisko)$|codice fiscale|^cf$|tax (code|id)|social security|\bssn\b|\bpesel\b|\bnif\b|\bdni\b|steuer id|e ?mail|\biban\b|phone|telefono|cellulare|date of birth|birth ?date|data di nascita|indirizzo|home address/;
const EMAIL = /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i, TAX_CODE = /^[A-Z]{6}\d{2}[A-EHLMPRST]\d{2}[A-Z]\d{3}[A-Z]$/i;

export function personalColumns(headers, rows) {
  const sample = rows.slice(0, 200);
  return headers.filter((h) => PERSONAL.test(plain(h))
    || sample.some((r) => { const v = String(r[h] ?? "").trim(); return EMAIL.test(v) || TAX_CODE.test(v); }));
}

// how: { mapping, components, genders: { code: "F" | "M" | "" }, actual, multiplier, fullTime, weeks, categoryOf(row) }
export function checkPayroll(file, how) {
  const { mapping, components, genders } = how, dc = file.decimalComma, found = new Map();
  const add = (code, level, line, detail) => {
    const k = `${code}|${detail ?? ""}`;
    if (!found.has(k)) found.set(k, { code, level, count: 0, rows: [], detail });
    const x = found.get(k);
    x.count++;
    if (line) x.rows.push(line);
  };
  const read = (row, column) => { try { return number(row[column], dc); } catch { return NaN; } };
  for (const h of personalColumns(file.headers, file.rows)) add("personal", "look", null, h);

  const ids = new Map(), good = [], weekly = [], annual = [];
  file.rows.forEach((row, i) => {
    const line = i + 2;
    const id = String(row[mapping.worker_id] ?? "").trim();
    if (!id) add("noId", "stop", line);
    else if (ids.has(id)) add("doubleId", "stop", line);
    else ids.set(id, line);

    const code = String(row[mapping.gender] ?? "").trim();
    const compared = Boolean(genders[code]);
    if (!compared) add(code ? "genderCode" : "genderBlank", "look", line, code || undefined);

    let hours = how.fullTime;
    if (mapping.annual_hours) {
      const h = read(row, mapping.annual_hours);
      if (!(h > 0)) { add("noHours", "stop", line); hours = NaN; } else { annual.push(h); hours = h / how.weeks; }
    } else if (mapping.weekly_hours) {
      hours = read(row, mapping.weekly_hours);
      if (!(hours > 0)) { if (compared) add("noHours", "stop", line); hours = NaN; }
    } else if (mapping.fte) {
      const x = read(row, mapping.fte);
      hours = (x > 1.5 ? x / 100 : x) * how.fullTime;
      if (!(hours > 0)) { if (compared) add("noHours", "stop", line); hours = NaN; }
    }
    if (hours > 0) weekly.push(hours);
    if (!compared) return;

    const text = String(row[mapping.base_pay] ?? "").trim(), base = read(row, mapping.base_pay);
    if (text === "") add("noPay", "stop", line);
    else if (Number.isNaN(base)) add("payText", "stop", line);
    else if (base === 0) add("zeroPay", "look", line);
    else if (base < 0) add("negative", "look", line, mapping.base_pay);
    let extra = 0;
    for (const c of components) {
      const v = read(row, c);
      if (Number.isNaN(v)) add("componentText", "stop", line, c);
      else { extra += v; if (v < 0) add("negative", "look", line, c); }
    }
    const category = how.categoryOf(row);
    if (!category) add("noCategory", "stop", line);
    if (hours > 60) add("longWeek", "look", line);
    if (base > 0 && hours > 0 && !Number.isNaN(extra)) good.push({ line, category, base, hourly: (base * how.multiplier + extra) / (hours * how.weeks) });
  });

  // Units: the two mistakes that change every figure without stopping anything
  if (mapping.annual_hours && annual.length && median(annual) <= 80) add("hoursAreWeekly", "stop", null);
  if (good.length && median(good.map((g) => g.base)) * how.multiplier < 6000 && how.currency !== "") add("payLooksMonthly", "look", null);

  // A pay five times above or below its own category is more often a typing error than a salary
  const byCategory = new Map();
  for (const g of good) { if (!byCategory.has(g.category)) byCategory.set(g.category, []); byCategory.get(g.category).push(g); }
  for (const list of byCategory.values()) {
    if (list.length < 5) continue;
    const m = median(list.map((g) => g.hourly));
    for (const g of list) if (g.hourly > m * 5 || g.hourly < m / 5) add("outlier", "look", g.line);
  }
  return [...found.values()].sort((a, b) => (a.level === b.level ? b.count - a.count : a.level === "stop" ? -1 : 1));
}
