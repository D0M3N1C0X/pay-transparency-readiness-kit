// "Documents": the answer to a worker, the notice to everyone, the assessment report, the draft joint assessment and
// the reporting data, written from the figures of this run. The legal wording follows docs/article7-response.md,
// deliverables/filing/ and templates/, whose sources are in docs/verification.md.
import { answer } from "../analysis.js";
import { writeDocx, toHtml } from "../docx.js";

const DOCX = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";

export function documents(ctx, causes, remedies, decisions) {
  const { t, esc, pct, $, caso } = ctx;
  const it = () => ctx.lang === "it";
  const say = (en, ital) => (it() ? ital : en);
  const national = (c) => Boolean(ctx.r.national[c]);
  const company = (c) => (caso.azienda.nome ? (ctx.r.countries.length > 1 ? `${caso.azienda.nome} · ${ctx.nomePaese(c)}` : caso.azienda.nome) : ctx.nomeEntita(c));
  const contact = () => caso.azienda.contatto || say("[name and email]", "[nome ed email]");
  const signer = () => caso.azienda.firma || say("Human Resources", "Direzione del Personale");
  const pay = (x) => ctx.soldi(x, 2);
  const legalRows = (c) => (national(c) ? ctx.r.nscreen : ctx.r.screen).filter((r) => r.country === c);
  const hidden = () => say("withheld", "riservato");
  const gapOr = (r, k) => (r.status === "one_sex" ? "–" : r.small_cell ? hidden() : pct(r[k]));
  const disclaimer = () => say("Prepared with the Pay Transparency Readiness Kit from the employer's own payroll file. Not a certification, and not legal advice.",
    "Preparato con il Pay Transparency Readiness Kit a partire dal file paghe del datore di lavoro. Non è una certificazione né una consulenza legale.");
  const simulated = () => (ctx.r.basis === "actual" ? [] : [{ small: say("The figures come from annualised contract amounts: a simulation, not the pay actually paid in the year.",
    "I dati derivano da importi contrattuali annualizzati: è una simulazione, non quanto pagato davvero nell'anno.") }]);

  // ---- a worker's request (Article 7) ----
  function letter(a) {
    const law = a.measure === "national", w = company(a.country);
    const due = ctx.data(a.answer_by), got = ctx.data(a.received);
    const table = [["", t("donne"), t("uomini")],
      [say("Average gross annual pay", "Retribuzione lorda annua media"), a.shown ? pay(a.women_annual) : "", a.shown ? pay(a.men_annual) : ""],
      [say("Average gross hourly pay", "Retribuzione lorda oraria media"), a.shown ? pay(a.women_hourly) : "", a.shown ? pay(a.men_hourly) : ""]];
    return it() ? [
      { p: `**Oggetto: risposta alla richiesta di informazioni retributive ricevuta il ${got}**` }, { p: `Gentile collega (${a.worker_id}),` },
      { p: `in risposta alla sua richiesta, ai sensi dell'articolo 7 ${law ? "del D.lgs. 7 maggio 2026, n. 96" : "della direttiva (UE) 2023/970 come recepita nel diritto nazionale"}, le comunichiamo quanto segue.` },
      { p: `**Il suo livello retributivo.** Retribuzione lorda annua ${pay(a.own_annual)}; retribuzione lorda oraria ${pay(a.own_hourly)}.` },
      { p: `**La sua categoria di lavoratori.** ${a.category} presso ${w}: le persone che svolgono lo stesso lavoro o un lavoro di pari valore.${a.shown ? ` Ne fanno parte ${a.women} donne e ${a.men} uomini.` : ""}` },
      a.shown ? { table } : { p: `Nella sua categoria uno dei due sessi conta meno di ${ctx.cfg.min_cell} persone: una media renderebbe riconoscibile la retribuzione di singoli colleghi, e per questo non la indichiamo qui. ${law ? "Le medie restano accessibili ai rappresentanti dei lavoratori, all'Ispettorato del lavoro e agli organismi per la parità, che possono consigliarla senza rivelare le retribuzioni dei singoli (articolo 11, comma 2, del D.lgs. 96/2026)." : "Dove la legge nazionale lo prevede, le medie restano accessibili ai rappresentanti dei lavoratori, all'ispettorato del lavoro o all'organismo per la parità (articolo 12, paragrafo 3, della direttiva)."}` },
      { p: `${law ? "Gli importi sono calcolati sul livello retributivo: la paga base e le componenti fisse e continuative, senza premi, provvigioni e altre voci variabili (articolo 3, comma 1, lettera b)." : "La retribuzione comprende la paga base e tutte le componenti complementari e variabili."} La retribuzione oraria è calcolata sulle ore contrattuali. I dati si riferiscono al ${ctx.r.year}.` },
      { p: `Può chiedere chiarimenti o dettagli aggiuntivi a ${contact()}. La risposta è dovuta entro due mesi dalla richiesta, cioè entro il ${due}. Nessuna clausola del contratto le impedisce di rendere nota la sua retribuzione.` },
      { p: "Cordiali saluti," }, { p: signer() },
    ] : [
      { p: `**Subject: your request for pay information, received on ${got}**` }, { p: `Dear colleague (${a.worker_id}),` },
      { p: `In answer to your request under Article 7 of ${law ? "Italian Legislative Decree No. 96 of 7 May 2026" : "Directive (EU) 2023/970, as transposed into national law"}, here is the information you asked for.` },
      { p: `**Your pay level.** Gross annual pay ${pay(a.own_annual)}; gross hourly pay ${pay(a.own_hourly)}.` },
      { p: `**Your category of workers.** ${a.category} at ${w}: the people doing the same work or work of equal value.${a.shown ? ` It includes ${a.women} women and ${a.men} men.` : ""}` },
      a.shown ? { table } : { p: `In your category one sex has fewer than ${ctx.cfg.min_cell} workers. An average would reveal individual colleagues' pay, so it is not given here. ${law ? "The averages remain available to workers' representatives, the labour inspectorate and the equality bodies, who can advise you without disclosing individual pay (Article 11(2) of the decree)." : "Where national law provides for it, the averages remain available to workers' representatives, the labour inspectorate or the equality body (Article 12(3) of the Directive)."}` },
      { p: `${law ? "The figures are on livello retributivo: base pay and the fixed and continuing components, without bonuses, commission and other variable items (Article 3(1)(b))." : "Pay includes base pay and every complementary and variable component."} Hourly pay is computed on contractual hours. The figures refer to ${ctx.r.year}.` },
      { p: `You can ask ${contact()} for clarification or further detail. The answer is due within two months of your request, by ${due}. No term of your contract prevents you from disclosing your own pay.` },
      { p: "Kind regards," }, { p: signer() },
    ];
  }

  // ---- the notice of category gaps (Article 9(9); Italy: art. 9(6)) ----
  function notice(c) {
    const rows = legalRows(c), flags = rows.filter((r) => r.status === "flag" && !r.small_cell).map((r) => r.category);
    const table = [[t("hCategoria"), t("donne"), t("uomini"), t("hDivOrario"), t("hDivAnnuo")],
      ...rows.map((r) => [r.category, r.small_cell ? hidden() : String(r.women), r.small_cell ? hidden() : String(r.men), gapOr(r, "gap_hourly"), gapOr(r, "gap_annual")])];
    return it() ? [{ h1: "Informativa sui divari retributivi per categoria" }, { small: `${company(c)} · anno ${ctx.r.year}` }, ...simulated(),
      { p: "Gentili colleghe e colleghi," },
      { p: `vi comunichiamo i divari retributivi tra donne e uomini all'interno di ciascuna categoria di lavoratori che svolgono lo stesso lavoro o un lavoro di pari valore, come previsto ${national(c) ? "dall'articolo 9 del D.lgs. 7 maggio 2026, n. 96. Le cifre sono calcolate sul livello retributivo, cioè sulla retribuzione fissa e continuativa." : "dall'articolo 9 della direttiva (UE) 2023/970 come recepita nel diritto nazionale."}` },
      { table }, { p: "Un divario positivo indica che le donne della categoria hanno in media una retribuzione inferiore a quella degli uomini. I dati delle categorie con poche persone sono riservati, per non rendere riconoscibile la paga di nessuno." },
      { p: flags.length ? `In queste categorie il divario raggiunge o supera il 5%: ${flags.join(", ")}. Stiamo verificando se dipende da criteri oggettivi e neutri rispetto al genere; se non è così, lo correggeremo entro sei mesi dalla comunicazione.` : "In nessuna delle categorie mostrate il divario raggiunge il 5%." },
      { p: `Ciascuno di voi può chiedere per iscritto il proprio livello retributivo e i livelli medi, per sesso, della propria categoria: risponderemo entro due mesi. Per domande sul metodo: ${contact()}.` }, { p: "Cordiali saluti," }, { p: signer() },
    ] : [{ h1: "Pay gaps by category of workers" }, { small: `${company(c)} · ${ctx.r.year}` }, ...simulated(),
      { p: "Dear colleagues," },
      { p: `Here are the differences between women's and men's pay within each category of workers doing the same work or work of equal value, as required by ${national(c) ? "Article 9 of Italian Legislative Decree No. 96 of 7 May 2026. The figures are on livello retributivo, that is fixed and continuing pay." : "Article 9 of Directive (EU) 2023/970 as transposed into national law."}` },
      { table }, { p: "A positive gap means that women in the category are paid less on average than men. Figures for categories with few people are withheld, so that nobody's pay can be recognised." },
      { p: flags.length ? `In these categories the gap is 5% or more: ${flags.join(", ")}. We are checking whether objective, gender-neutral criteria account for it. If they do not, we will put it right within six months of the report.` : "In none of the categories shown does the gap reach 5%." },
      { p: `Each of you may ask in writing for your own pay level and for the average pay of women and men in your category. We will answer within two months. Questions about the method: ${contact()}.` }, { p: "Kind regards," }, { p: signer() },
    ];
  }

  // ---- shared tables ----
  const items = (c) => [[t("hVoce"), t("hDirettiva"), ...(national(c) ? [t("hItalia")] : [])],
    ...ctx.voci().map(([k, label]) => [label, pct(ctx.r.items[c][k]), ...(national(c) ? [/^(a_|c_)/.test(k) ? pct(ctx.r.national[c][k]) : ""] : [])]),
    ...[1, 2, 3, 4].map((q) => { const k = `f_q${q}_share_women`; return [`(f) ${t("donne")} · ${t("quartile", { q })}`, pct(ctx.r.items[c][k]), ...(national(c) ? [pct(ctx.r.national[c][k])] : [])]; })];
  const catTable = (rows) => [[t("hCategoria"), t("donne"), t("uomini"), t("hDivOrario"), t("hDivAnnuo"), t("hEsito")],
    ...rows.map((r) => [r.category, String(r.women), String(r.men), gapOr(r, "gap_hourly"), gapOr(r, "gap_annual"), ctx.stato(r.status)])];
  function causeTable(rows) {
    const s = causes.splits();
    return [[t("hCategoria"), t("zGap"), t("zRole"), t("zCrit"), t("zUnexp"), t("zReading")], ...rows.map((r) => {
      const e = s.get(decisions.key(r)), v = (k) => (e.status === "ok" ? pct(e[k]) : "–");
      return [r.category, e.gap == null ? "–" : pct(e.gap), v("role"), v("criteria"), v("unexplained"), causes.reading(e)];
    })];
  }
  function decisionBlocks(c) {
    return decisions.flagged(c).flatMap((x) => {
      const k = decisions.key(x.row), d = decisions.get(k), gaps = decisions.missing(k);
      return [{ p: `**${x.row.category}: ${t(`s_${d.status}`)}**${d.owner ? ` · ${t("dOwner")}: ${d.owner}` : ""}${decisions.due(c) ? ` · ${t("dDue", { d: ctx.data(decisions.due(c)) })}` : ""}` },
        ...(d.status === "justified" && d.reason ? [{ p: `${t("dReason")}: ${t(`r_${d.reason}`)}` }] : []), ...(d.text ? [{ p: d.text }] : []),
        ...(d.evidence ? [{ p: `${t("dEvidence")}: ${d.evidence}` }] : []), ...(d.review ? [{ p: `${t("dReview")}: ${ctx.data(d.review)}` }] : []),
        ...(gaps.length ? [{ small: t("dMissing", { l: gaps.map((m) => t(m).toLowerCase()).join(", ") }) }] : [])];
    });
  }
  function planTable(c) {
    const x = remedies.result(), rows = x.p.rows.filter((r) => r.country === c), after = new Map(x.after.map((r) => [decisions.key(r), r]));
    return rows.length ? [[t("hCategoria"), t("pChoice"), t("pCost"), t("pRaised"), t("pAfter")],
      ...rows.map((r) => [r.category, t(remedies.LABEL[r.choice]), ctx.soldi(r.cost * remedies.load()), ctx.number(r.raised), pct(after.get(decisions.key(r)).gap_hourly)])] : null;
  }

  // ---- the assessment report ----
  function report(c) {
    const i = ctx.r.items[c], duty = ctx.r.duties.find((o) => o.country === c), rows = ctx.r.screen.filter((r) => r.country === c), list = decisions.flagged(c), plan = planTable(c);
    const [size, frequency] = ctx.fascia(duty), done = list.filter((x) => !decisions.missing(decisions.key(x.row)).length).length, e = (causes.splits(), ctx.r.employers.get(c));
    const chosen = causes.chosen().map((x) => (x.name === "·part_time" ? t("zPart") : x.name)).join(", ");
    return [{ h1: say("Pay gap assessment", "Verifica del divario retributivo di genere") },
      { small: `${company(c)} · ${ctx.r.year} · ${ctx.data(ctx.r.oggi)}` }, ...simulated(),
      { h2: say("In short", "In sintesi") },
      { li: say(`The mean hourly pay gap is **${pct(i.a_mean_gap_hourly)}** among ${ctx.number(i.workers)} workers: ${ctx.number(i.women)} women and ${ctx.number(i.men)} men.`, `Il divario orario medio è **${pct(i.a_mean_gap_hourly)}** su ${ctx.number(i.workers)} lavoratori: ${ctx.number(i.women)} donne e ${ctx.number(i.men)} uomini.`) },
      { li: say(`**${list.length} of ${rows.length}** categories have a gap of 5% or more. Complete decisions so far: ${done}.`, `**${list.length} categorie su ${rows.length}** hanno un divario del 5% o più. Decisioni complete finora: ${done}.`) },
      ...(e.status === "ok" ? [{ li: say(`Between women and men in the same role and alike on the criteria used, the gap is **${pct(e.unexplained)}** (95% interval: ${pct(e.low)} to ${pct(e.high)}).`, `Tra donne e uomini con lo stesso ruolo e uguali sui criteri usati, il divario è **${pct(e.unexplained)}** (intervallo al 95%: da ${pct(e.low)} a ${pct(e.high)}).`) }] : []),
      { li: duty.first_report ? say(`First report due by **${ctx.data(duty.first_report)}** (${size} workers, ${frequency.toLowerCase()}).`, `Prima comunicazione entro il **${ctx.data(duty.first_report)}** (${size} lavoratori, ${frequency.toLowerCase()}).`)
        : say(`With ${ctx.number(duty.workers)} workers the Directive sets no reporting date.`, `Con ${ctx.number(duty.workers)} lavoratori la direttiva non fissa una data di comunicazione.`) },
      { h2: t("voci") }, { table: items(c) }, { h2: t("categorie") }, { table: catTable(rows) },
      ...(national(c) ? [{ h2: say("The same test on Italy's measure", "Lo stesso test sulla misura italiana") }, { p: say("D.lgs. 96/2026 tests livello retributivo, that is fixed and continuing pay.", "Il D.lgs. 96/2026 fa il test sul livello retributivo, cioè sulla retribuzione fissa e continuativa.") }, { table: catTable(legalRows(c)) }] : []),
      { h2: t("zTitle") }, { table: causeTable(rows) }, { p: `${chosen ? say(`Criteria used besides the role: ${chosen}. `, `Criteri usati oltre al ruolo: ${chosen}. `) : ""}${t("zWarn")}` },
      { h2: t("vDecisions") }, ...(list.length ? decisionBlocks(c) : [{ p: t("dEmpty") }]),
      { h2: t("vRemedies") }, ...(plan ? [{ table: plan }, { small: caso.oneri ? say(`Costs include employer's contributions of ${caso.oneri}%.`, `I costi comprendono contributi a carico dell'azienda del ${caso.oneri}%.`) : say("Costs are gross pay, without employer's contributions.", "I costi sono in retribuzione lorda, senza contributi a carico dell'azienda.") }] : [{ p: say("No remedy has been chosen yet.", "Nessun correttivo è stato ancora scelto.") }]),
      { h2: say("How it was computed", "Come è stato calcolato") },
      { li: ctx.r.roles ? say("Categories come from scoring each role on skills, effort, responsibility and working conditions.", "Le categorie derivano dalla valutazione di ogni ruolo su competenze, impegno, responsabilità e condizioni di lavoro.") : say("Categories come from the payroll file.", "Le categorie vengono dal file delle paghe.") },
      { li: say(`Below ${ctx.cfg.min_cell} women or men in a category, averages and gaps are withheld.`, `Sotto ${ctx.cfg.min_cell} donne o uomini in una categoria, medie e divari sono riservati.`) },
      ...(ctx.r.esclusi ? [{ li: t("esclusi", { n: ctx.r.esclusi }) }] : []), { li: ctx.reconciliation() }, { small: disclaimer() }];
  }

  // ---- the joint pay assessment, drafted (Article 10(2)) ----
  function joint(c) {
    const rows = decisions.flagged(c).map((x) => x.row), law = national(c), legal = legalRows(c).filter((r) => rows.some((x) => x.category === r.category));
    const [w, m] = law ? ["hourly_fixed_women", "hourly_fixed_men"] : ["hourly_total_women", "hourly_total_men"];
    const fill = say("[to complete]", "[da completare]"), plan = planTable(c);
    const share = (r) => pct(r.women / (r.women + r.men));
    return [{ h1: say("Joint pay assessment: draft", "Valutazione congiunta delle retribuzioni: bozza") }, { small: `${company(c)} · ${ctx.r.year}` }, ...simulated(),
      { p: law ? say("Due where a gap of at least 5% in average livello retributivo in a category was neither justified on objective, gender-neutral criteria nor put right within six months of the report (D.lgs. 96/2026, Article 10(1)). It is carried out with the workers' representatives.", "È dovuta quando, in una categoria, una differenza di almeno il 5% nel livello retributivo medio non è stata giustificata con criteri oggettivi e neutri rispetto al genere né corretta entro sei mesi dalla comunicazione (D.lgs. 96/2026, articolo 10, comma 1). Si svolge con le rappresentanze dei lavoratori.")
        : say("Due where a gap of at least 5% in a category was neither justified on objective, gender-neutral criteria nor put right within six months of the report (Directive (EU) 2023/970, Article 10(1)). It is carried out with the workers' representatives.", "È dovuta quando un divario di almeno il 5% in una categoria non è stato giustificato con criteri oggettivi e neutri rispetto al genere né corretto entro sei mesi dalla comunicazione (direttiva (UE) 2023/970, articolo 10, paragrafo 1). Si svolge con le rappresentanze dei lavoratori.") },
      { table: [["", ""], [say("Workers' representatives", "Rappresentanze dei lavoratori"), fill], [say("Meetings", "Incontri"), fill], [say("Start date", "Avvio"), fill]] },
      { h2: say("(a) Women and men in each category", "a) Donne e uomini in ciascuna categoria") }, { table: [[t("hCategoria"), t("donne"), t("uomini"), say("Share of women", "Quota di donne")], ...rows.map((r) => [r.category, String(r.women), String(r.men), share(r)])] },
      { h2: say("(b) and (c) Average pay levels and differences", "b) e c) Livelli retributivi medi e differenze") }, { table: [[t("hCategoria"), t("xMediaD"), t("xMediaU"), t("hDivOrario"), t("hDivAnnuo"), t("hDivComp")],
        ...legal.map((r) => { const full = rows.find((x) => x.category === r.category); return [r.category, r.small_cell ? hidden() : pay(r[w]), r.small_cell ? hidden() : pay(r[m]), gapOr(r, "gap_hourly"), gapOr(r, "gap_annual"), full.small_cell ? hidden() : pct(full.gap_components)]; })] },
      { h2: say("(d) Reasons for the differences", "d) Ragioni delle differenze") }, { p: say("A starting point from the payroll file, to establish jointly with the representatives:", "Un punto di partenza dal file paghe, da stabilire insieme alle rappresentanze:") }, { table: causeTable(rows) }, ...decisionBlocks(c),
      { h2: say("(e) Pay improvements after leave", "e) Miglioramenti retributivi dopo un congedo") }, { p: say(`Share of women and men who received a pay improvement on return from maternity, paternity, parental or carers' leave, where one occurred in the category during the leave. The payroll file does not hold it. ${fill}`, `Quota di donne e uomini che hanno avuto un miglioramento retributivo al rientro da un congedo di maternità, paternità, parentale o per prestatori di assistenza, se nella categoria c'è stato durante il congedo. Il file paghe non contiene questo dato. ${fill}`) },
      { h2: say("(f) Measures", "f) Misure") }, ...(plan ? [{ table: plan }] : [{ p: fill }]),
      { h2: say("(g) Earlier assessments", "g) Valutazioni precedenti") }, { p: say(`How effective the measures of earlier joint assessments were. ${fill}`, `Efficacia delle misure delle valutazioni congiunte precedenti. ${fill}`) },
      { p: say("The assessment is made available to workers and their representatives and sent to the monitoring body.", "La valutazione è messa a disposizione dei lavoratori e delle loro rappresentanze e trasmessa all'organismo di monitoraggio.") }, { small: disclaimer() }];
  }

  // ---- the reporting data (deliverables/filing/article9_*.csv) ----
  function filing(c) {
    const measure = national(c) ? "national" : "directive", i = national(c) ? ctx.r.national[c] : ctx.r.items[c];
    const v = (x) => (x == null || Number.isNaN(x) ? "" : String(Math.round(x * 1e6) / 1e6));
    const rows = [["item", "code", "label", "value", "unit", "measure"], ...ctx.voci().filter(([k]) => /^[a-e]_/.test(k)).map(([k, label]) => [k[0], k, label, v(i[k]), "share", measure])];
    for (const q of [1, 2, 3, 4]) for (const [s, label] of [["women", t("donne")], ["men", t("uomini")]]) rows.push(["f", `f_q${q}_share_${s}`, `(f) ${label} · ${t("quartile", { q })}`, v(i[`f_q${q}_share_${s}`]), "share", measure]);
    for (const r of legalRows(c)) for (const [k, label] of [["gap_hourly", t("hDivOrario")], ["gap_annual", t("hDivAnnuo")]]) rows.push(["g", `g_${r.category}_${k}`, `(g) ${r.category}: ${label}${r.small_cell ? ` (${hidden()})` : ""}`, r.small_cell || r.status === "one_sex" ? "" : v(r[k]), "share", measure]);
    // a category name comes from the person's file: quote it, and never let a spreadsheet read it as a formula
    const cell = (x) => { const s = String(x); return `"${(/^[=+@\t\r]|^-(?!\d)/.test(s) ? `'${s}` : s).replace(/"/g, '""')}"`; };
    return `\uFEFF${rows.map((r) => r.map(cell).join(",")).join("\r\n")}\r\n`;
  }

  // ---- the page ----
  let open = null, who = null;
  const KINDS = [["report", report, "oReport", ["relazione", "assessment_report"]], ["notice", notice, "oNotice", ["informativa", "notice_to_workers"]], ["joint", joint, "oJoint", ["valutazione_congiunta", "joint_pay_assessment"]]];
  const employer = () => { if (ctx.entity !== "Group") who = ctx.entity; else if (!ctx.r.countries.includes(who)) [who] = ctx.r.countries; return who; };
  const word = (blocks, title, file) => ctx.download(writeDocx(blocks, { title, lang: it() ? "it-IT" : "en-GB" }), file, DOCX);
  const suffix = (c) => (ctx.r.countries.length > 1 ? `_${c}` : "").replace(/[^\w-]/g, "");
  const preview = (id, blocks) => { const el = $(id); el.hidden = !blocks; el.innerHTML = blocks ? toHtml(blocks) : ""; };

  function render() {
    const c = employer(), none = !decisions.flagged(c).length;
    $("doc-contatto").value = caso.azienda.contatto || ""; $("doc-firma").value = caso.azienda.firma || "";
    $("doc-datore-campo").hidden = ctx.entity !== "Group";
    $("doc-datore").innerHTML = ctx.r.countries.map((x) => `<option value="${esc(x)}" ${x === c ? "selected" : ""}>${esc(ctx.nomeEntita(x))}</option>`).join("");
    if (open === "joint" && none) open = null;
    $("doc-elenco").innerHTML = KINDS.map(([k, , key]) => { const off = k === "joint" && none;
      return `<article class="doc"><h3>${esc(t(key))}</h3><p>${esc(t(off ? "oJointNo" : `${key}D`))}</p><div class="s-actions"><button type="button" class="s-btn is-small is-primary" data-word="${k}" ${off ? "disabled" : ""}>${esc(t("oWord"))}</button>
        <button type="button" class="s-btn is-small" data-read="${k}" aria-expanded="${open === k}" ${off ? "disabled" : ""}>${esc(t(open === k ? "oHide" : "oShow"))}</button></div></article>`; }).join("")
      + `<article class="doc"><h3>${esc(t("oFiling"))}</h3><p>${esc(t("oFilingD"))}</p><div class="s-actions"><button type="button" class="s-btn is-small is-primary" data-csv>${esc(t("oCsv"))}</button></div></article>`;
    const kind = KINDS.find(([k]) => k === open);
    preview("doc-anteprima", kind ? kind[1](c) : null);
    $("doc-elenco").querySelectorAll("[data-word]").forEach((b) => b.addEventListener("click", () => {
      const [, make, key, name] = KINDS.find(([k]) => k === b.dataset.word);
      word(make(c), t(key), `${name[it() ? 0 : 1]}${suffix(c)}_${ctx.r.oggi}.docx`);
    }));
    $("doc-elenco").querySelectorAll("[data-read]").forEach((b) => b.addEventListener("click", () => {
      open = open === b.dataset.read ? null : b.dataset.read;
      ctx.keepFocus($("doc-elenco"), render);
    }));
    $("doc-elenco").querySelector("[data-csv]").addEventListener("click", () => ctx.download(filing(c), `article9${suffix(c)}_${ctx.r.year}.csv`, "text/csv;charset=utf-8"));
    if (!$("rich-data").value) $("rich-data").value = ctx.r.oggi;
    requests();
    askedFor();
  }

  // The letter on screen, kept as the ID and date so that it is rewritten when language or figures change
  let asked = null;
  function askedFor() {
    const a = asked && answer(ctx.r.w, asked.id, asked.received, ctx.cfg);
    preview("rich-lettera", a ? letter(a) : null);
    $("rich-word").hidden = !a;
    $("rich-nota").textContent = a && !a.shown ? t("oAskSmall", { m: ctx.cfg.min_cell }) : "";
  }
  function requests() {
    const today = new Date().toISOString().slice(0, 10), list = [...caso.richieste].sort((a, b) => (a.answer_by < b.answer_by ? -1 : 1));
    $("rich-registro").hidden = !list.length;
    $("rich-tabella").innerHTML = `<tr><th class="l">${esc(t("oAsksId"))}</th><th class="l">${esc(t("oAsksGot"))}</th><th class="l">${esc(t("oAsksDue"))}</th><th class="l">${esc(t("oAsksState"))}</th><th></th></tr>` +
      list.map((q) => { const id = `${q.id}|${q.received}`, late = !q.done && q.answer_by < today;
        return `<tr><td class="l"><b>${esc(q.id)}</b></td><td class="l">${esc(ctx.data(q.received))}</td><td class="l">${esc(ctx.data(q.answer_by))}</td>
          <td class="l"><label class="check"><input type="checkbox" data-done="${esc(id)}" ${q.done ? "checked" : ""}> ${esc(t("oAsksDone"))}</label>${late ? ` <span class="s-pill is-high">${esc(t("oAsksLate"))}</span>` : ""}</td>
          <td><button type="button" class="s-btn is-small" data-del="${esc(id)}" aria-label="${esc(`${t("oAsksDel")} ${q.id}`)}">${esc(t("oAsksDel"))}</button></td></tr>`; }).join("");
    const same = (id) => (q) => `${q.id}|${q.received}` === id;
    $("rich-tabella").querySelectorAll("[data-done]").forEach((x) => x.addEventListener("change", () => { caso.richieste.find(same(x.dataset.done)).done = x.checked; ctx.changed(); ctx.keepFocus($("rich-tabella"), requests); }));
    $("rich-tabella").querySelectorAll("[data-del]").forEach((x) => x.addEventListener("click", () => { caso.richieste = caso.richieste.filter((q) => !same(x.dataset.del)(q)); ctx.changed(); requests(); }));
  }

  $("rich-form").addEventListener("submit", (ev) => {
    ev.preventDefault();
    const id = $("rich-id").value.trim(), received = $("rich-data").value, err = $("rich-errore");
    const a = received ? answer(ctx.r.w, id, received, ctx.cfg) : null;
    err.textContent = !received ? t("oAskDateBad") : a ? "" : t("oAskUnknown", { i: id });
    err.classList.toggle("is-shown", !a);
    asked = a ? { id, received } : null;
    if (a && !caso.richieste.some((q) => q.id === id && q.received === received)) { caso.richieste.push({ id, received, answer_by: a.answer_by, done: false }); ctx.changed(); }
    requests(); askedFor();
  });
  $("rich-word").addEventListener("click", () => {
    const a = answer(ctx.r.w, asked.id, asked.received, ctx.cfg);
    word(letter(a), t("oAsk"), `${it() ? "risposta" : "answer"}_${asked.id.replace(/[^\w-]/g, "_")}.docx`);
  });
  $("doc-datore").addEventListener("change", (e) => { who = e.target.value; render(); });
  for (const [id, k] of [["doc-contatto", "contatto"], ["doc-firma", "firma"]]) $(id).addEventListener("input", (e) => {
    caso.azienda[k] = e.target.value; ctx.changed();
    const kind = KINDS.find(([x]) => x === open);
    if (kind) preview("doc-anteprima", kind[1](employer()));
    askedFor();
  });
  return { render, reset: () => { open = null; asked = null; $("rich-id").value = ""; $("rich-data").value = ""; $("rich-errore").classList.remove("is-shown"); } };
}
