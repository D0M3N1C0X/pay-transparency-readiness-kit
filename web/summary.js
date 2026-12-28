// The pay gap in a few figures, for the page that shows the company across all the HR tools
// (https://d0m3n1c0x.github.io/staff/). It reads the kept list as the tool does and uses the same engine, so the figures
// are the ones the tool shows when it opens the same list; tests/e2e/shelf.spec.js compares the two. No page and no text.
//
//   summary(list, { cfg }) -> { mean, median, women, men, categories, flagged, cost, countries, threshold, noGender, leftOut }
//   list: as shelf.open() returns it. It needs the category of equal value or, when there is none, the level.
//   countries: each employer's own gap, which is what the directive asks for; `mean` over all of them is not a legal figure.
//   Figures of groups with fewer than cfg.min_cell women or men are null.
import { normalise } from "./design/table.js";
import { country, genders } from "./design/values.js";
import { blank, byEntity, categoryOrder, derive, figures, screen } from "./engine.js";
import { FIELDS, view } from "./shelf/shelf.js";

// The columns of pay on top of the base, by their header, whatever the unit: hours and percentages are not amounts.
const COMPONENT = /bonus|commission|allowance|premi|provvigion|indennit|incentiv|variab|zulage|pramie|prowizj|dodat|comision|complement|overtime|straordinar|benefit/;
const NOT_PAY = /(^|_)(ore|hours?|hrs|stunden|horas|godziny|percent\w*|pct|perc|rate|aliquota|giorni|days|date|data)(_|$)/;
export const isPay = (h) => COMPONENT.test(normalise(h)) && !NOT_PAY.test(normalise(h)) && !String(h).includes("%");
// Among the columns no field uses, those that hold figures. A column named like pay stays even with a note among its
// figures ("n/a"): the check of the file then names the rows, instead of the column being left out in silence.
export function numeric(file, used) {
  const figure = figures(file), reads = (r, h) => { try { figure(r, h); return true; } catch { return false; } };
  return file.headers.filter((h) => !used.has(h) && (file.rows.slice(0, 50).every((r) => reads(r, h)) || (isPay(h) && file.rows.some((r) => !blank(r[h]) && reads(r, h)))));
}
// What the tool reads of the kept list.
export const KEYS = FIELDS.map((f) => f.key).filter((k) => !["birth_date", "age", "exit_date", "contract_end"].includes(k));

export async function summary(list, { cfg } = {}) {
  cfg ??= await fetch(new URL("./inputs.json", import.meta.url)).then((r) => r.json());
  const v = view(list, { keys: KEYS, paid: true, euro: true }), m = v.mapping, file = v.table, a = v.answers, category = m.category || m.level;
  if (!category) throw new Error("no category or level");
  const used = new Set([m.employee_id, m.gender, m.base_salary, m.role, m.country, m.weekly_hours, m.fte, category].filter(Boolean));
  const pay = numeric(file, used).filter((h) => isPay(h) || h === m.bonus), figure = figures(file), sex = genders(file.rows.map((r) => r[m.gender])), seen = new Set(), rows = [];
  let noGender = 0, leftOut = 0;
  for (const r of file.rows) {
    const id = String(r[m.employee_id] ?? "").trim(), gender = sex(r[m.gender]);
    if (!gender) { noGender++; continue; }
    try {
      const share = m.fte ? figure(r, m.fte) : 1, hours = m.weekly_hours ? figure(r, m.weekly_hours) : (share > 1.5 ? share / 100 : share) * cfg.full_time_weekly_hours, cat = String(r[category] ?? "").trim();
      if (!id || seen.has(id) || blank(r[m.base_salary]) || !(hours > 0) || !cat) throw new Error("incomplete");
      rows.push({ worker_id: id, country: (m.country && country(r[m.country])) || a.country, gender, category: cat, base_pay: figure(r, m.base_salary) * a.multiplier, components: pay.map((h) => figure(r, h)), fixed: [], weekly_hours: hours });
      seen.add(id);
    } catch { leftOut++; }
  }
  const w = derive(rows, cfg), names = [...new Set(w.map((r) => r.country))].sort(), items = byEntity(w, names), cells = screen(w, names, categoryOrder(w, cfg), cfg), flagged = cells.filter((c) => c.status === "flag");
  const of = (x) => (Math.min(x.women, x.men) < cfg.min_cell ? { mean: null, median: null } : { mean: x.a_mean_gap_hourly, median: x.c_median_gap_hourly });
  return { ...of(items.Group), women: items.Group.women, men: items.Group.men, categories: cells.length, flagged: flagged.length,
    cost: flagged.filter((c) => !c.small_cell && c.remedy_basis === "hourly").reduce((s, c) => s + c.remedy_cost, 0),
    countries: names.map((name) => ({ name, workers: items[name].workers, ...of(items[name]) })), threshold: cfg.threshold, noGender, leftOut };
}
