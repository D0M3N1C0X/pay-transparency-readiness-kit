// "Causes": the raw gap of each category split into roles, criteria and the part neither explains.
import { explain } from "../analysis.js";

// Columns of the payroll file that can serve as pay-setting criteria: few distinct values (a rating, a contract type)
// or numbers (years of service). Identifiers, free text and columns already read as something else stay out.
const LIKELY = /rating|performance|valutazion|prestazion|seniority|anzianit|tenure|experience|esperienza|service years|oceni|staz|leistung|betriebszugeh|antiguedad/;
export function criteriaColumns(file, taken, number, normalise) {
  const n = file.rows.length;
  return file.headers.filter((h) => !taken.has(h)).map((h) => {
    const values = file.rows.map((r) => String(r[h] ?? "").trim()), distinct = new Set(values).size;
    if (distinct < 2) return null;
    let numeric = distinct > 6 && !values.includes("");
    if (numeric) try { file.rows.forEach((r) => number(r[h], file.decimalComma)); } catch { numeric = false; }
    if (!numeric && distinct > Math.min(12, n / 3)) return null;
    return { name: h, numeric, likely: LIKELY.test(normalise(h).replace(/_/g, " ")) };
  }).filter(Boolean);
}

export function causes(ctx) {
  const { t, esc, pct, $, caso } = ctx;
  const chosen = () => ctx.r.criteria.filter((c) => caso.criteri.has(c.name));
  const names = () => [chosen().filter((c) => !c.numeric).map((c) => c.name), chosen().filter((c) => c.numeric).map((c) => c.name)];

  // One split per category of every employer, kept until the criteria change
  function splits() {
    const [categorical, numeric] = names(), key = JSON.stringify([categorical, numeric]);
    if (ctx.r.splitKey !== key) {
      ctx.r.splits = new Map(ctx.r.screen.map((s) => [`${s.country}|${s.category}`,
        explain(ctx.r.w.filter((x) => x.country === s.country && x.category === s.category), ctx.cfg, categorical, numeric)]));
      ctx.r.employers = new Map(ctx.r.countries.map((c) => [c, explain(ctx.r.w.filter((x) => x.country === c), ctx.cfg, categorical, numeric)]));
      ctx.r.splitKey = key;
    }
    return ctx.r.splits;
  }
  const clear = (e) => e.status === "ok" && (e.low > 0 || e.high < 0);
  // What drives a category's gap: the largest part, unless the hourly gap is small and only the annual one flags
  function driver(row) {
    const e = splits().get(`${row.country}|${row.category}`);
    if (row.remedy_basis === "annual_only") return "hours";
    if (!e || e.status !== "ok") return "none";
    return ["role", "criteria", "unexplained"].reduce((a, b) => (Math.abs(e[b]) > Math.abs(e[a]) ? b : a));
  }
  function reading(e) {
    if (e.status === "small_cell") return t("zRHidden", { m: ctx.cfg.min_cell });
    if (e.status === "one_sex") return t("sOneSex");
    if (e.status === "not_separable") return t("zRSeparable");
    if (e.status === "too_few") return t("zRFew");
    const parts = [];
    if (clear(e)) parts.push(t("zRClear", { who: t(e.unexplained > 0 ? "zWomen" : "zMen") }));
    else if (Math.abs(e.gap) < 0.02 && Math.abs(e.unexplained) < 0.02) parts.push(t("zRSmall"));
    else {
      const big = Math.abs(e.role) >= Math.abs(e.criteria) ? "role" : "criteria";
      if (Math.abs(e[big]) >= Math.abs(e.unexplained)) parts.push(t(big === "role" ? "zRRole" : "zRCrit"));
      else parts.push(t("zRNoise"));
    }
    if (!e.scaled) parts.push(t("zRLog"));
    return parts.join(" ");
  }

  function chart(rows) {
    const list = rows.filter(([, e]) => e.status === "ok");
    if (!list.length) return "";
    const W = ctx.chartWidth(), rh = 34, lab = W < 500 ? (ctx.entity === "Group" ? 82 : 58) : ctx.entity === "Group" ? 190 : 140, right = 16;
    const side = (e, sign) => ["role", "criteria", "unexplained"].reduce((s, k) => s + Math.max(0, sign * e[k]), 0);
    const pos = Math.max(0.02, ...list.map(([, e]) => side(e, 1))), neg = Math.max(0.005, ...list.map(([, e]) => side(e, -1)));
    const sc = (W - lab - right) / (pos + neg), x0 = lab + neg * sc, H = list.length * rh + 8;
    const color = { role: "var(--part-role)", criteria: "var(--part-criteria)", unexplained: "var(--part-open)" };
    const bars = list.map(([label, e], i) => {
      let plus = x0, minus = x0;
      const y = i * rh + 8;
      return `<text x="0" y="${y + 15}" class="lab">${esc(label)}</text>${["role", "criteria", "unexplained"].map((k) => {
        const wd = Math.abs(e[k]) * sc, x = e[k] >= 0 ? plus : minus - wd;
        if (e[k] >= 0) plus += wd; else minus -= wd;
        return wd < 0.5 ? "" : `<rect x="${x.toFixed(1)}" y="${y}" width="${Math.max(1, wd - 1).toFixed(1)}" height="20" rx="3" fill="${color[k]}"><title>${esc(`${label} · ${t({ role: "zRole", criteria: "zCrit", unexplained: "zUnexp" }[k])}: ${pct(e[k])}`)}</title></rect>`;
      }).join("")}<path d="M${(x0 + e.gap * sc).toFixed(1)} ${y - 4}v28" stroke="var(--ink)" stroke-width="2.5"/>`;
    }).join("");
    return `<div class="legend"><span><i style="background:var(--part-role)"></i>${esc(t("zRole"))}</span><span><i style="background:var(--part-criteria)"></i>${esc(t("zCrit"))}</span><span><i style="background:var(--part-open)"></i>${esc(t("zUnexp"))}</span><span><i class="tick"></i>${esc(t("zGap"))}</span></div>
      <svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(t("zTitle"))}"><line x1="${x0}" x2="${x0}" y1="0" y2="${H}" stroke="var(--line)"/>${bars}</svg>`;
  }

  function render() {
    const s = splits(), rows = ctx.rows().map((r) => [ctx.entity === "Group" ? `${r.country} · ${r.category}` : r.category, s.get(`${r.country}|${r.category}`)]);
    $("cause-criteri").innerHTML = ctx.r.criteria.length
      ? ctx.r.criteria.map((c) => `<label><input type="checkbox" value="${esc(c.name)}" ${caso.criteri.has(c.name) ? "checked" : ""}> ${esc(c.name === "·part_time" ? t("zPart") : c.name)}</label>`).join("")
      : `<span class="s-why">${esc(t("zNoCriteria"))}</span>`;
    $("cause-criteri").querySelectorAll("input").forEach((x) => x.addEventListener("change", () => {
      if (x.checked) caso.criteri.add(x.value); else caso.criteri.delete(x.value);
      ctx.changed();
      ctx.keepFocus($("cause-criteri"), () => ctx.refresh());
    }));
    $("cause-datore").innerHTML = (ctx.entity === "Group" ? ctx.r.countries : [ctx.entity]).map((c) => {
      const e = ctx.r.employers.get(c), u = e.unexplained;
      const text = e.status !== "ok" ? t("zEmployerNo") : t(clear(e) ? "zEmployerSub" : "zEmployerNone",
        { who: t(u > 0 ? "zWomen" : "zMen"), x: pct(clear(e) ? Math.abs(u) : u), a: pct(clear(e) && u < 0 ? -e.high : e.low), b: pct(clear(e) && u < 0 ? -e.low : e.high) });
      return `<div class="callout${clear(e) ? " is-hot" : ""}"><div class="big">${e.status === "ok" ? pct(u) : "–"}</div><div><b>${esc(t("zEmployer", { e: ctx.nomeEntita(c) }))}</b><p>${esc(text)}</p></div></div>`;
    }).join("");
    $("cause-grafico").innerHTML = chart(rows);
    const v = (e, k) => (e.status === "ok" ? pct(e[k]) : "–");
    $("cause-tabella").innerHTML = `<tr><th class="l">${esc(t("hCategoria"))}</th><th>${esc(t("zGap"))}</th><th>${esc(t("zRole"))}</th><th>${esc(t("zCrit"))}</th><th>${esc(t("zUnexp"))}</th><th>${esc(t("zLow"))}</th><th class="l">${esc(t("zReading"))}</th></tr>` +
      rows.map(([label, e]) => `<tr><td class="l"><b>${esc(label)}</b></td><td>${pct(e.gap)}</td><td>${v(e, "role")}</td><td>${v(e, "criteria")}</td><td><b>${v(e, "unexplained")}</b></td>
        <td class="nowrap">${e.status === "ok" ? `${pct(e.low)} · ${pct(e.high)}` : "–"}</td><td class="l read">${esc(reading(e))}</td></tr>`).join("");
  }
  return { render, splits, driver, reading, chosen };
}
