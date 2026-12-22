// Recomputes with web/analysis.js what pandas computed in src/explain.py, src/remedies.py and src/article7.py, and
// exits with 1 at the first difference.
import { readFileSync } from "node:fs";
import { evaluate, derive, screen, categoryOrder, indicators } from "../../web/engine.js";
import { explain, options, applyPlan, answer, addMonths } from "../../web/analysis.js";

const read = (f) => JSON.parse(readFileSync(new URL(`../fixtures/${f}`, import.meta.url)));
const V = read("js_vectors.json"), A = read("js_analysis.json"), cfg = V.cfg;
const close = (a, b) => (b === null ? a === null || a === undefined || Number.isNaN(a)
  : typeof b === "number" ? Math.abs(a - b) <= 1e-8 * Math.max(1, Math.abs(b)) : a === b);
let checks = 0, failures = 0;
const expect = (ok, what) => { checks++; if (!ok && ++failures <= 20) console.error("difference:", what); };
const same = (got, want, what) => { for (const [k, v] of Object.entries(want))
  if (!Array.isArray(v)) expect(close(got?.[k], v), `${what} ${k}: ${got?.[k]} vs ${v}`); };

const roles = evaluate(V.grid, cfg), comps = cfg.components, fixed = comps.map((x) => cfg.fixed_components.includes(x));
A.cases.forEach((c, k) => {
  const rows = (c.rows || V.base.map((_, i) => i)).map((i) => ({ ...V.base[i], rating: A.ratings[i] }));
  const top = {};
  for (const r of rows) top[r.country] = Math.max(top[r.country] || 0, r.weekly_hours);
  const build = (raise) => derive(rows.map((r) => ({ worker_id: r.worker_id, country: r.country, gender: r.gender, role: r.role,
    category: roles.get(r.role).category, base_pay: r.base_pay + (raise?.get(r.worker_id) || 0), components: comps.map((x) => r[x]), fixed,
    weekly_hours: r.weekly_hours, criteria: { performance_rating: r.rating, part_time: r.weekly_hours < top[r.country] ? 1 : 0 } })), cfg);
  const w = build();
  const countries = Object.keys(cfg.entities).filter((x) => w.some((r) => r.country === x));
  const s = screen(w, countries, categoryOrder(w, cfg), cfg);
  for (const e of c.splits) {
    const g = w.filter((r) => r.country === e.country && (e.category === null || r.category === e.category));
    same(explain(g, cfg, e.categorical, e.numeric), Object.fromEntries(Object.entries(e).filter(([x]) => !["country", "category"].includes(x))),
      `case ${k} split ${e.country} ${e.category} ${e.categorical.length}`);
  }
  const opts = options(w, s, cfg);
  expect(opts.length === c.options.length, `case ${k}: ${opts.length} priced categories vs ${c.options.length}`);
  for (const e of c.options) same(opts.find((o) => o.country === e.country && o.category === e.category), e, `case ${k} remedies ${e.country} ${e.category}`);
  const p = applyPlan(w, new Map(c.plan.map(([a, b, choice]) => [`${a}|${b}`, choice])), cfg);
  expect(close(p.cost, c.plan_cost), `case ${k} plan cost: ${p.cost} vs ${c.plan_cost}`);
  expect(p.rows.length === c.plan_rows.length, `case ${k} plan rows`);
  c.plan_rows.forEach((e, i) => same(p.rows[i], e, `case ${k} plan ${e.country} ${e.category}`));
  const after = build(p.raises), sa = screen(after, countries, categoryOrder(after, cfg), cfg);
  for (const e of c.after) same(sa.find((r) => r.country === e.country && r.category === e.category), e, `case ${k} after ${e.country} ${e.category}`);
  for (const [x, v] of Object.entries(c.after_items))
    expect(close(indicators(after.filter((r) => r.country === x)).a_mean_gap_hourly, v), `case ${k} item (a) after the plan, ${x}`);
  for (const e of c.answers) same(answer(w, e.worker_id, e.received, cfg), e, `case ${k} answer ${e.worker_id}`);
});
for (const [a, b] of [["2027-07-01", "2027-09-01"], ["2026-12-31", "2027-02-28"], ["2027-12-31", "2028-02-29"]]) expect(addMonths(a, 2) === b, `two months from ${a}`);
expect(answer([], "nobody", "2027-07-01", cfg) === null, "an unknown worker has no answer");
console.log(`${checks - failures} of ${checks} values agree with pandas in ${A.cases.length} cases`);
process.exit(failures ? 1 : 0);
