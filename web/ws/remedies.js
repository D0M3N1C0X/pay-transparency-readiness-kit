// "Remedies": one remedy per category, priced, and the whole assessment run again on the raised pay.
import { derive, screen, indicators, categoryOrder } from "../engine.js";
import { options, applyPlan, CHOICES } from "../analysis.js";
import { writeXlsx } from "../design/xlsx.js";

const LABEL = { none: "pNone", full: "pFull", line: "pLine", role: "pRole" };

export function remedies(ctx) {
  const { t, esc, pct, $, caso, cfg } = ctx;
  const key = (r) => `${r.country}|${r.category}`;

  // Only categories that can still be priced count, whatever the plan remembers from an earlier run
  function result() {
    const priced = options(ctx.r.w, ctx.r.screen, cfg, caso.obiettivo), allowed = new Set(priced.map(key));
    const plan = new Map([...caso.piano].filter(([k, v]) => allowed.has(k) && v !== "none"));
    const p = applyPlan(ctx.r.w, plan, cfg, caso.obiettivo);
    const w = derive(ctx.r.w.map((r) => ({ ...r, base_pay: r.base_pay + (p.raises.get(r.worker_id) || 0) })), cfg);
    const cats = categoryOrder(w, cfg);
    return { priced, plan, p, w, after: screen(w, ctx.r.countries, cats, cfg), italy: screen(w, ctx.r.countries, cats, cfg, "national") };
  }
  const mine = (rows) => rows.filter((r) => ctx.entity === "Group" || r.country === ctx.entity);
  const load = () => 1 + (caso.oneri || 0) / 100;

  function render() {
    const x = ctx.r.planned = result(), priced = mine(x.priced), after = new Map(x.after.map((r) => [key(r), r]));
    const done = new Map(x.p.rows.map((r) => [key(r), r])), rows = mine(ctx.r.screen), later = mine(x.after);
    const cost = mine(x.p.rows).reduce((s, r) => s + r.cost, 0), people = mine(x.p.rows).reduce((s, r) => s + r.raised, 0);
    const flags = (list) => list.filter((r) => r.status === "flag").length;
    const item = (w) => indicators(ctx.entity === "Group" ? w : w.filter((r) => r.country === ctx.entity)).a_mean_gap_hourly;
    $("piano-kpi").innerHTML = [[t("pKCost"), ctx.soldi(cost * load())], [t("pKPeople"), ctx.number(people)],
      [t("pKFlags"), t("pOf", { a: flags(rows), b: flags(later) })], [t("pKGap", { e: ctx.nomeEntita(ctx.entity) }), t("pOf", { a: pct(item(ctx.r.w)), b: pct(item(x.w)) })]]
      .map(([k, v]) => `<div class="s-kpi"><div class="k">${esc(k)}</div><div class="v is-tight">${esc(v)}</div></div>`).join("");
    $("piano-obiettivo").value = Math.round(caso.obiettivo * 1000) / 10;
    $("piano-obiettivo-valore").textContent = pct(caso.obiettivo);
    $("piano-oneri").value = caso.oneri || 0;
    $("piano-legenda").innerHTML = CHOICES.map((c) => `<div><dt>${esc(t(LABEL[c]))}</dt><dd>${esc(t(`${LABEL[c]}D`))}</dd></div>`).join("");
    $("piano-tutte").hidden = !priced.length;
    $("piano-tutte").querySelectorAll("button").forEach((b) => { b.textContent = t(LABEL[b.dataset.scelta]); });
    $("piano-tabella").innerHTML = !priced.length ? `<tr><td class="l">${esc(t("pNothing"))}</td></tr>`
      : `<tr><th class="l">${esc(t("hCategoria"))}</th><th>${esc(t("pBefore"))}</th><th class="l">${esc(t("pChoice"))}</th><th>${esc(t("pCost"))}</th><th>${esc(t("pRaised"))}</th><th>${esc(t("pAfter"))}</th><th class="l">${esc(t("pTest"))}</th></tr>` +
        priced.map((r) => {
          const k = key(r), choice = x.plan.get(k) || "none", d = done.get(k), a = after.get(k);
          const price = { full: r.cost_full, line: r.cost_to_line, role: r.cost_same_role };
          const label = ctx.entity === "Group" ? `${r.country} · ${r.category}` : r.category;
          return `<tr><td class="l"><b>${esc(label)}</b></td><td>${pct(r.gap_hourly)}</td>
            <td class="l"><select class="s-select" data-k="${esc(k)}" aria-label="${esc(`${t("pChoice")} · ${label}`)}">${CHOICES.map((c) =>
              `<option value="${c}" ${c === choice ? "selected" : ""}>${esc(c === "none" ? t(LABEL[c]) : `${t(LABEL[c])} · ${ctx.soldi(price[c] * load())}`)}</option>`).join("")}</select></td>
            <td>${d ? ctx.soldi(d.cost * load()) : "–"}</td><td>${d ? ctx.number(d.raised) : "–"}</td><td><b>${pct(a.gap_hourly)}</b></td><td class="l">${ctx.pill(a.status)}</td></tr>`;
        }).join("");
    $("piano-tabella").querySelectorAll("select").forEach((s) => s.addEventListener("change", () => {
      caso.piano.set(s.dataset.k, s.value);
      ctx.changed();
      ctx.keepFocus($("piano-tabella"), render);
    }));
    const left = flags(rows) - priced.length, it = mine(x.italy);
    $("piano-nota").textContent = [left ? t("pLeft", { n: left }) : "", it.length ? t("pItaly", { n: flags(it) }) : ""].filter(Boolean).join(" ");
    $("piano-elenco").disabled = !people;
  }

  $("piano-obiettivo").addEventListener("input", (e) => { caso.obiettivo = Number(e.target.value) / 100; $("piano-obiettivo-valore").textContent = pct(caso.obiettivo); });
  $("piano-obiettivo").addEventListener("change", () => { ctx.changed(); if (ctx.r) render(); });
  $("piano-oneri").addEventListener("change", (e) => { caso.oneri = Math.min(100, Math.max(0, Number(e.target.value) || 0)); ctx.changed(); if (ctx.r) render(); });
  $("piano-tutte").querySelectorAll("button").forEach((b) => b.addEventListener("click", () => {
    mine(ctx.r.planned.priced).forEach((r) => caso.piano.set(key(r), b.dataset.scelta));
    ctx.changed(); render();
  }));
  $("piano-elenco").addEventListener("click", () => {
    const { p } = ctx.r.planned, round = (v) => Math.round(v * 100) / 100;
    const rows = ctx.r.w.filter((r) => (p.raises.get(r.worker_id) || 0) > 0.005 && (ctx.entity === "Group" || r.country === ctx.entity));
    ctx.download(writeXlsx([{ name: t("pListSheet"), rows: [[t("pListId"), t("hPaese"), t("hCategoria"), t("hRuolo"), t("pListNow"), t("pListRaise"), t("pListAfter")],
      ...rows.map((r) => [r.worker_id, ctx.nomeEntita(r.country), r.category, r.role, round(r.base_pay), round(p.raises.get(r.worker_id)), round(r.base_pay + p.raises.get(r.worker_id))])],
      widths: [22, 20, 18, 30, 20, 18, 20] }]), `${ctx.lang === "it" ? "elenco_aumenti" : "raises"}_${ctx.r.oggi}.xlsx`, ctx.XLSX);
  });
  return { render, result, LABEL, load };
}
