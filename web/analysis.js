// What a gap is made of, what closing it costs, and the answer to a worker who asks: the browser twin of
// src/explain.py, src/remedies.py and src/article7.py. tests/js/check_analysis.mjs runs it on the cases pandas
// computed (tests/fixtures/js_analysis.json) and CI fails at the first difference.
import { gap } from "./engine.js";

const MIN_FREEDOM = 10, TOLERANCE = 1e-9, Z = 1.96;
export const CHOICES = ["none", "full", "line", "role"];
const mean = (xs) => (xs.length ? xs.reduce((s, x) => s + x, 0) / xs.length : NaN);
const dot = (a, b) => { let s = 0; for (let i = 0; i < a.length; i++) s += a[i] * b[i]; return s; };
const byText = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
const split = (g) => [g.filter((r) => r.gender === "F"), g.filter((r) => r.gender === "M")];

// ---- Explained and unexplained (src/explain.py) --------------------------------------------------------
// g: derived workers with `role` and `criteria` { name: value }. categorical, numeric: names of criteria.
export function explain(g, cfg, categorical = [], numeric = [], col = "hourly_total") {
  const women = g.map((r) => r.gender === "F");
  const nf = women.filter(Boolean).length, nm = g.length - nf;
  const out = { women: nf, men: nm, status: "ok", gap: null, role: null, criteria: null, unexplained: null, low: null, high: null, scaled: null };
  if (!nf || !nm) return { ...out, status: "one_sex" };
  if (Math.min(nf, nm) < cfg.min_cell) return { ...out, status: "small_cell" };
  const y = g.map((r) => Math.log(r[col]));
  const pay = g.map((r) => r[col]);
  const side = (xs, f) => mean(xs.filter((_, i) => women[i] === f));
  const raw = out.gap = gap(side(pay, true), side(pay, false));

  const cols = [["intercept", g.map(() => 1)]];
  const dummies = (group, value) => {
    const text = g.map((r) => String(value(r) ?? ""));
    for (const level of [...new Set(text)].sort(byText).slice(1)) cols.push([group, text.map((x) => (x === level ? 1 : 0))]);
  };
  dummies("role", (r) => r.role);
  for (const c of categorical) dummies("criteria", (r) => r.criteria[c]);
  for (const c of numeric) { const x = g.map((r) => Number(r.criteria[c])), m = mean(x); cols.push(["criteria", x.map((v) => v - m)]); }
  cols.push(["female", women.map((f) => (f ? 1 : 0))]);

  // Gram-Schmidt, twice for accuracy; a column that adds nothing is dropped, and sex enters last
  const q = [], r = [], kept = [];
  let femaleIn = false;
  for (const [group, x] of cols) {
    const norm = Math.sqrt(dot(x, x));
    if (norm === 0) continue;
    const v = x.slice(), coef = q.map(() => 0);
    for (let pass = 0; pass < 2; pass++) q.forEach((u, j) => {
      const c = dot(u, v);
      coef[j] += c;
      for (let i = 0; i < v.length; i++) v[i] -= c * u[i];
    });
    const rest = Math.sqrt(dot(v, v));
    if (rest <= TOLERANCE * norm * 100) continue;
    q.push(v.map((a) => a / rest)); r.push([...coef, rest]); kept.push([group, x]);
    femaleIn = group === "female";
  }
  if (!femaleIn) return { ...out, status: "not_separable" };
  const n = g.length, k = kept.length;
  if (n - k < MIN_FREEDOM) return { ...out, status: "too_few" };

  const beta = Array(k).fill(0), qty = q.map((u) => dot(u, y));
  for (let i = k - 1; i >= 0; i--) {
    let s = qty[i];
    for (let j = i + 1; j < k; j++) s -= r[j][i] * beta[j];
    beta[i] = s / r[i][i];
  }
  const parts = { role: 0, criteria: 0 };
  kept.forEach(([group, x], i) => { if (group in parts) parts[group] += beta[i] * (side(x, false) - side(x, true)); });
  const logGap = side(y, false) - side(y, true);
  const last = r[k - 1][k - 1];
  let meat = 0;
  for (let i = 0; i < n; i++) {
    let e = y[i];
    for (let j = 0; j < k; j++) e -= beta[j] * kept[j][1][i];
    meat += ((q[k - 1][i] / last) * e) ** 2;
  }
  const se = Math.sqrt((meat * n) / (n - k)), b = beta[k - 1];
  const ratio = Math.abs(logGap) > 1e-9 ? raw / logGap : 0, scaled = ratio > 0.5 && ratio < 2;
  const scale = scaled ? ratio : 1;
  return { ...out, scaled: scaled ? 1 : 0, role: parts.role * scale, criteria: parts.criteria * scale,
    unexplained: -b * scale, low: (-b - Z * se) * scale, high: (-b + Z * se) * scale };
}

// ---- Three remedies, priced (src/remedies.py) -------------------------------------------------------------
const sides = (g, gapHourly) => { const [f, m] = split(g); return gapHourly > 0 ? [f, m] : [m, f]; };
const hoursOf = (rows) => rows.reduce((s, r) => s + r.annual_hours, 0);
const avg = (rows, k) => mean(rows.map((r) => r[k]));

function toLine(low, high, target) {
  const needH = Math.max(0, (1 - target) * avg(high, "hourly_total") - avg(low, "hourly_total"));
  const needA = Math.max(0, ((1 - target) * avg(high, "total_pay") - avg(low, "total_pay")) / avg(low, "annual_hours"));
  return Math.max(needH, needA);
}
function sameRole(low, high) {
  const pay = new Map();
  for (const r of high) { if (!pay.has(r.role)) pay.set(r.role, []); pay.get(r.role).push(r.hourly_total); }
  const ref = new Map([...pay].map(([k, v]) => [k, mean(v)]));
  return low.map((r) => (ref.has(r.role) ? Math.max(0, ref.get(r.role) - r.hourly_total) : 0));
}

// The hourly raise of each worker of the lower-paid sex under one remedy.
function uplifts(g, choice, target) {
  const [f, m] = split(g);
  const [low, high] = sides(g, 1 - avg(f, "hourly_total") / avg(m, "hourly_total"));
  if (choice === "role") return [low, high, sameRole(low, high)];
  const d = choice === "line" ? toLine(low, high, target) : avg(high, "hourly_total") - avg(low, "hourly_total");
  return [low, high, low.map(() => d)];
}

export function options(w, screenRows, cfg, target = cfg.target_gap) {
  return screenRows.filter((r) => r.status === "flag" && !r.small_cell && r.remedy_basis === "hourly").map((r) => {
    const g = w.filter((x) => x.country === r.country && x.category === r.category);
    const [low, high, up] = uplifts(g, "role", target);
    const after = low.map((x, i) => x.hourly_total + up[i]);
    const gh = 1 - mean(after) / avg(high, "hourly_total");
    const ga = 1 - mean(after.map((h, i) => h * low[i].annual_hours)) / avg(high, "total_pay");
    return { country: r.country, category: r.category, lower_paid: low[0].gender, workers_lifted_full: low.length,
      gap_hourly: r.gap_hourly, gap_annual: r.gap_annual, cost_full: r.remedy_cost,
      cost_to_line: toLine(low, high, target) * hoursOf(low),
      cost_same_role: up.reduce((s, u, i) => s + u * low[i].annual_hours, 0),
      workers_lifted_same_role: up.filter((u) => u > 1e-9).length, gap_after_same_role: Math.max(gh, ga),
      still_flagged_after_same_role: Math.max(gh, ga) >= cfg.threshold ? 1 : 0 };
  });
}

// plan: Map "country|category" -> choice. Returns each worker's yearly raise and the cost per category.
export function applyPlan(w, plan, cfg, target = cfg.target_gap) {
  const groups = new Map(), raises = new Map(), rows = [];
  for (const r of w) { const k = `${r.country}|${r.category}`; if (!groups.has(k)) groups.set(k, []); groups.get(k).push(r); }
  let total = 0;
  for (const [k, choice] of plan) {
    const g = groups.get(k);
    if (!g || choice === "none") continue;
    const [f, m] = split(g);
    if (Math.min(f.length, m.length) < cfg.min_cell) continue;
    const [low, , up] = uplifts(g, choice, target);
    let cost = 0;
    low.forEach((r, i) => { const a = up[i] * r.annual_hours; raises.set(r.worker_id, a); cost += a; });
    total += cost;
    rows.push({ country: g[0].country, category: g[0].category, choice, cost, raised: up.filter((u) => u > 1e-9).length });
  }
  return { raises, rows, cost: total };
}

// ---- Article 7 (src/article7.py) ----------------------------------------------------------------------------
// The same day of a later month, or that month's last day when it is shorter
export function addMonths(iso, months) {
  const [y, m, d] = iso.split("-").map(Number), last = new Date(Date.UTC(y, m + months, 0)).getUTCDate();
  return new Date(Date.UTC(y, m - 1 + months, Math.min(d, last))).toISOString().slice(0, 10);
}
export function answer(w, workerId, received, cfg) {
  const me = w.find((r) => r.worker_id === workerId);
  if (!me) return null;
  const [f, m] = split(w.filter((r) => r.country === me.country && r.category === me.category));
  const shown = Math.min(f.length, m.length) >= cfg.min_cell;
  // Italy's right is to averages of "livello retributivo", fixed and continuing pay
  const national = Boolean(cfg.national[me.country]), [annual, hourly] = national ? ["fixed_pay", "hourly_fixed"] : ["total_pay", "hourly_total"];
  const out = { measure: national ? "national" : "directive", worker_id: workerId, country: me.country, category: me.category, received, answer_by: addMonths(received, cfg.answer_months),
    own_annual: me[annual], own_hourly: me[hourly], women: f.length, men: m.length, shown };
  return shown ? { ...out, women_annual: avg(f, annual), men_annual: avg(m, annual),
    women_hourly: avg(f, hourly), men_hourly: avg(m, hourly) } : out;
}
