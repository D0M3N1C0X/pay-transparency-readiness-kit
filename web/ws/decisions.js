// "Decisions": the justification register. One card per flagged category, complete only when it would stand on its own.
const STATES = ["open", "justified", "remedy", "joint"];
const REASONS = ["", "market", "seniority", "performance", "components", "hours", "other"];

export function decisions(ctx, causes) {
  const { t, esc, pct, $, caso } = ctx;
  const key = (r) => `${r.country}|${r.category}`;
  const get = (k) => caso.registro[k] || { status: "open", reason: "", text: "", evidence: "", owner: "", review: "" };

  // Flagged on the Directive's measure, on Italy's, or on both: each needs a decision
  function flagged(entity = ctx.entity) {
    const national = new Map(ctx.r.nscreen.map((r) => [key(r), r]));
    return ctx.r.screen.filter((r) => entity === "Group" || r.country === entity)
      .map((r) => ({ row: r, dir: r.status === "flag", it: national.get(key(r))?.status === "flag", nat: national.get(key(r)) }))
      .filter((x) => x.dir || x.it);
  }
  function missing(k) {
    const d = get(k);
    if (d.status === "open") return ["dStatus"];
    const need = d.status === "justified" ? ["reason", "text", "evidence", "owner"] : ["owner"];
    return need.filter((f) => !String(d[f] || "").trim()).map((f) => ({ reason: "dReason", text: "dText", evidence: "dEvidence", owner: "dOwner" })[f]);
  }
  const due = (c) => ctx.r.duties.find((o) => o.country === c)?.remedy_by || "";
  function hint(x) {
    if (x.row.small_cell) return "e_none";
    const d = causes.driver(x.row);
    // the bonus and allowance rules, when supplementary pay moves the hourly gap more than base pay does
    if (d === "none" || d === "hours") return `e_${d}`;
    const r = x.row, base = Math.abs(r.hourly_base_men - r.hourly_base_women), extra = Math.abs(r.hourly_components_men - r.hourly_components_women);
    return extra > base ? "e_components" : `e_${d}`;
  }
  function status(card, k) {
    const m = missing(k), el = card.querySelector(".state");
    el.textContent = m.length ? t("dMissing", { l: m.map((x) => t(x).toLowerCase()).join(", ") }) : t("dComplete");
    card.classList.toggle("is-done", !m.length);
  }
  function progress() {
    const list = flagged(), done = list.filter((x) => !missing(key(x.row)).length).length;
    $("decisioni-avanzamento").innerHTML = list.length
      ? `<div class="bar" role="img" aria-label="${esc(t("dDone", { a: done, b: list.length }))}"><i style="width:${(100 * done) / list.length}%"></i></div><span>${esc(t("dDone", { a: done, b: list.length }))}</span>` : esc(t("dEmpty"));
  }

  function render() {
    progress();
    const list = flagged();
    $("decisioni-schede").innerHTML = list.map((x, i) => {
      const k = key(x.row), d = get(k), id = `dec-${i}`;
      const name = ctx.entity === "Group" ? `${ctx.nomeEntita(x.row.country)} · ${x.row.category}` : x.row.category;
      const measures = [x.dir ? t("dMDir") : "", x.it ? t("dMIt") : ""].filter(Boolean).join(", ");
      const g = x.dir ? x.row : x.nat, worst = Math.abs(g.gap_hourly) >= ctx.cfg.threshold ? g.gap_hourly : g.gap_annual;
      const select = (f, values, prefix) => `<select id="${id}-${f}" data-f="${f}" class="s-select">${values.map((v) => `<option value="${v}" ${d[f] === v ? "selected" : ""}>${esc(t(prefix + v))}</option>`).join("")}</select>`;
      return `<article class="card-dec" data-k="${esc(k)}" aria-labelledby="${id}-h"><header><h3 id="${id}-h">${esc(name)}</h3><span class="gap">${x.row.small_cell ? "🔒" : pct(worst)}</span>
          <span class="s-why">${esc(t("dBoth", { m: measures }))}${due(x.row.country) ? ` · ${esc(t("dDue", { d: ctx.data(due(x.row.country)) }))}` : ""}</span></header>
        <p class="look"><b>${esc(t("dLook"))}.</b> ${esc(t(hint(x)))}</p>
        <div class="s-fields"><div class="s-field"><label for="${id}-status">${esc(t("dStatus"))}</label>${select("status", STATES, "s_")}</div>
          <div class="s-field only-justified"><label for="${id}-reason">${esc(t("dReason"))}</label>${select("reason", REASONS, "r_")}</div>
          <div class="s-field"><label for="${id}-owner">${esc(t("dOwner"))}</label><input id="${id}-owner" data-f="owner" value="${esc(d.owner)}" autocomplete="off"></div>
          <div class="s-field"><label for="${id}-review">${esc(t("dReview"))}</label><input type="date" id="${id}-review" data-f="review" value="${esc(d.review)}"></div></div>
        <div class="two"><div class="s-field"><label for="${id}-text">${esc(t("dText"))}</label><textarea id="${id}-text" data-f="text" rows="3" placeholder="${esc(t("dTextPh"))}">${esc(d.text)}</textarea></div>
          <div class="s-field"><label for="${id}-evidence">${esc(t("dEvidence"))}</label><textarea id="${id}-evidence" data-f="evidence" rows="3" placeholder="${esc(t("dEvidencePh"))}">${esc(d.evidence)}</textarea></div></div>
        <footer><span class="state" role="status"></span><button type="button" class="s-btn is-small" data-vai="correttivi">${esc(t("dRemedyLink"))}</button></footer></article>`;
    }).join("");
    $("decisioni-schede").querySelectorAll(".card-dec").forEach((card) => {
      const k = card.dataset.k;
      const show = () => { card.dataset.status = get(k).status; status(card, k); };
      card.querySelectorAll("[data-f]").forEach((f) => f.addEventListener("input", () => {
        caso.registro[k] = { ...get(k), [f.dataset.f]: f.value };
        ctx.changed(); show(); progress();
      }));
      card.querySelector("[data-vai]").addEventListener("click", () => ctx.go("correttivi"));
      show();
    });
  }
  return { render, flagged, get, missing, due, key };
}
