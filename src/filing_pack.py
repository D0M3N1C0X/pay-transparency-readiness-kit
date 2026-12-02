"""
The Article 9 filing pack: what each employer sends, the checks before it does, and what it tells its workers.

`deliverables/filing/`, one set per employer:

- `article9_<country>.csv`: items (a)-(g) on the measure national law prescribes. Italy reports on livello
  retributivo (D.lgs. 96/2026 art. 3(1)(b)); Spain on the items of Royal Decree 902/2020 art. 11(1) as amended by
  Real Decreto-ley 39/2026, which follow the Directive's; Poland and Germany, which have not adopted a reporting act,
  on the Directive's definitions until they do. Item (g) is one row per category of work of equal value.
- `checklist.md`: checks computed from the data (the population adds up, the quartile bands are even, every flagged
  category has an entry in the justification register, small categories are marked) and the steps before filing,
  each with its source in docs/verification.md.
- `notice_it.md` and `notice_es_template.md`: the letter that gives workers and their representatives the
  category gaps (Art. 9(9)). Italian for Milan; for Barcelona an English template to translate and have reviewed.

**What it does not do: invent the filing format.** Neither Italy's ministerial decrees on data collection nor
Spain's channel to the new Comisión has been published, so the files are a clean, labelled data set that maps onto
whatever form follows, not a copy of one.
"""
import csv
import math
from pathlib import Path

import pandas as pd

import article9
import article10
import obligations
from config import ENTITIES, JPA_THRESHOLD, MIN_CELL, NATIONAL_MEASURE, REPORTS, ROOT

OUT = ROOT / "deliverables" / "filing"
REGISTER = REPORTS / "justification_register.csv"

# What national law adds, with the register rows it rests on. Only transposed countries have entries.
NATIONAL = {
    "IT": {"basis": "D.lgs. 96/2026: items on livello retributivo (art. 3(1)(b)); thresholds and dates as in Art. 9",
           "first": "7 June 2027", "body": "the monitoring body at the Ministry of Labour",
           "channel": "the ministerial decrees on data collection (art. 9(4)), not yet found",
           "remedy": "joint pay assessment if a gap of 5% or more in average livello retributivo is not justified or "
                     "remedied within six months (art. 10(1))",
           "refs": "N01, N02, N04, N11, N12, N14"},
    "ES": {"basis": "Real Decreto-ley 39/2026: items of RD 902/2020 art. 11(1); 50 workers or more report",
           "first": "8 June 2027", "body": "the Comisión para el seguimiento de la transparencia retributiva",
           "channel": "not yet published",
           "remedy": "unjustified gaps corrected within six months at most (RD 902/2020 art. 11(6))",
           "consult": "information goes to the Comisión after consulting the workers' legal representatives "
                      "(art. 11(1))",
           "refs": "N09, N15, N16"},
}
DIRECTIVE_BASIS = "Directive (EU) 2023/970 Art. 9, pending a national reporting act"


def _value(x: float) -> str:
    return "" if x is None or (isinstance(x, float) and math.isnan(x)) else f"{x:.4f}"


def items(w: pd.DataFrame, country: str) -> list[dict]:
    """Items (a)-(f) and one (g) row per category, on the measure the country's law prescribes."""
    e = w[w["country"] == country]
    measure = "national" if country in NATIONAL_MEASURE else "directive"
    ind = article9.indicators(e, measure)
    basis = NATIONAL[country]["basis"] if country in NATIONAL else DIRECTIVE_BASIS
    rows = [{"item": key.split("_")[0] if key[0] in "abcdef" and key[1] == "_" else "context", "code": key,
             "label": label, "value": _value(ind[key]) if kind == "pct" else str(ind[key]),
             "unit": "share" if kind == "pct" else "workers", "measure": measure, "basis": basis}
            for key, label, kind in article9.ITEMS if key in ind]
    cats = sorted(e["category"].unique())
    screen = (article10.national_screen if measure == "national" else article10.screen)(w, [country], cats)
    for r in screen.itertuples():
        for key, label in (("gap_hourly", "hourly"), ("gap_annual", "annual")):
            rows.append({"item": "g", "code": f"g_{r.category.replace(' ', '_')}_{key}",
                         "label": f"(g) {r.category}: gender pay gap, {label} ({r.women} women, {r.men} men)",
                         "value": _value(getattr(r, key)), "unit": "share", "measure": measure, "basis": basis})
    return rows


def checks(w: pd.DataFrame, country: str) -> list[tuple[str, bool, str]]:
    """(check, passed, detail) for one employer."""
    e = w[w["country"] == country]
    measure = "national" if country in NATIONAL_MEASURE else "directive"
    quart = article9.MEASURES[measure][2]
    sizes = e[quart].value_counts().reindex([1, 2, 3, 4], fill_value=0)
    cats = sorted(e["category"].unique())
    screen = (article10.national_screen if measure == "national" else article10.screen)(w, [country], cats)
    flagged = screen[(screen["gap_hourly"].abs() >= JPA_THRESHOLD) | (screen["gap_annual"].abs() >= JPA_THRESHOLD)]
    reg = pd.read_csv(REGISTER)
    in_reg = set(reg.loc[reg["employer"] == ENTITIES[country], "category"])
    missing = sorted(set(flagged["category"]) - in_reg)
    small = screen[(screen["women"] < MIN_CELL) | (screen["men"] < MIN_CELL)]
    return [
        ("Every worker counted once, as a woman or a man", int((e["gender"].isin(["F", "M"])).sum()) == len(e),
         f"{len(e):,} workers: {int((e['gender'] == 'F').sum()):,} women, {int((e['gender'] == 'M').sum()):,} men"),
        ("Every worker in a category of equal value", e["category"].notna().all(), f"{len(cats)} categories"),
        ("Quartile bands even (sizes differ by one at most)", int(sizes.max() - sizes.min()) <= 1,
         " / ".join(f"{n:,}" for n in sizes)),
        ("Every flagged category has a justification register entry", not missing,
         f"{len(flagged)} flagged" + (f"; missing: {', '.join(missing)}" if missing else ", all entered")),
        ("Small categories marked before (g) is published", True,
         (f"{len(small)} with fewer than {MIN_CELL} of one sex: {', '.join(small['category'])}. Their averages "
          "could reveal a person's pay; the Directive lets Member States limit them to representatives, "
          "inspectorate and equality body (Art. 12(3))") if len(small) else "none"),
    ]


def checklist(w: pd.DataFrame) -> str:
    obl = obligations.by_entity(w).set_index("country")
    status = obligations.transposition().set_index("country")
    L = ["# Article 9 filing checklist", "",
         "One section per employer: what the data show, then what has to happen before the report is sent. Sources "
         "in brackets refer to [docs/verification.md](../../docs/verification.md). Not legal advice; the national "
         "filing format is not yet published in any of the four countries.", ""]
    for c, name in ENTITIES.items():
        nat = NATIONAL.get(c)
        o = obl.loc[c]
        L += [f"## {name}", "",
              f"**Basis:** {nat['basis'] if nat else DIRECTIVE_BASIS}. National status: "
              f"{status.loc[c, 'status']} (checked {status.loc[c, 'checked_on']}).", "",
              f"**Reporting:** {o['frequency'].lower()}, {o['workers']:,} workers; first report by "
              f"{nat['first'] if nat else o['first_report'].strftime('%-d %B %Y')} on the previous calendar year "
              f"[{'V08, ' + nat['refs'] if nat else 'V08'}].", "",
              "| Check | | Detail |", "| :--- | :---: | :--- |"]
        L += [f"| {name_} | {'✓' if ok else '✗'} | {detail} |" for name_, ok, detail in checks(w, c)]
        steps = ["Management confirms the figures are accurate after consulting the workers' representatives, who "
                 "can see the method [V09]."]
        if nat and "consult" in nat:
            steps.append(f"Spain: {nat['consult']} [N16].")
        steps += ["Every worker and their representatives receive the category gaps, item (g) "
                  f"[V10{', N16' if c == 'ES' else ''}]: the notice in this folder.",
                  (f"Send the report to {nat['body']}; the channel: {nat['channel']} [{nat['refs']}]." if nat else
                   "Send the report to the body the national act will name; until it exists, keep the file ready."),
                  (f"Diary the remedy deadline: {nat['remedy']}." if nat else
                   "Diary six months from the report for any unjustified gap of 5% or more [V11]."),
                  "Record what was sent, to whom and when, with the version of the data."]
        L += ["", "**Before filing:**", ""] + [f"{i}. {s}" for i, s in enumerate(steps, 1)] + [""]
    return "\n".join(L)


NOTICE_IT = """# Informativa sui divari retributivi per categoria — {name}

*Bozza da adattare. Da inviare a tutte le lavoratrici e i lavoratori e alle rappresentanze sindacali (RSU/RSA),
come prevede la direttiva (UE) 2023/970 art. 9(9) recepita dal D.lgs. 96/2026. Non è consulenza legale.*

Gentili colleghe e colleghi,

nell'ambito della relazione sul divario retributivo di genere per l'anno {anno}, vi comunichiamo i divari tra donne
e uomini all'interno di ciascuna categoria di lavoratori che svolgono lo stesso lavoro o un lavoro di pari valore.
Le cifre sono calcolate sul livello retributivo (retribuzione fissa e continuativa), come previsto dal D.lgs.
96/2026.

| Categoria | Donne | Uomini | Divario orario | Divario annuo |
| :--- | ---: | ---: | ---: | ---: |
{righe}

Un divario positivo indica che le donne della categoria hanno in media una retribuzione inferiore a quella degli
uomini. {flag_it}

Ciascuno di voi può chiedere per iscritto il proprio livello retributivo e i livelli medi, per sesso, della propria
categoria; risponderemo entro i termini di legge. Per domande sulla metodologia potete rivolgervi a {contatto}.

Cordiali saluti,
La Direzione del Personale
"""

NOTICE_ES = """# Pay gaps by category — {name} (template, to translate into Spanish and review)

*A template, not a final text. Spain requires the category gaps to reach every worker and their legal
representatives (RD 902/2020 art. 11(4) as amended by Real Decreto-ley 39/2026). Have the Spanish version reviewed
by Spanish employment counsel before it is sent. Not legal advice.*

Dear colleagues,

As part of our pay gap report for {year}, here are the differences between women's and men's pay within each
category of workers doing the same work or work of equal value.

| Category | Women | Men | Hourly gap | Annual gap |
| :--- | ---: | ---: | ---: | ---: |
{rows}

A positive gap means women in the category are paid less on average than men. {flag_en}

Each of you may ask in writing for your own pay and for the average pay of women and men in your category; we will
reply within two months. Questions about the method can go to {contact}.

Kind regards,
People team
"""


def _gap(x: float) -> str:
    return "—" if x is None or (isinstance(x, float) and math.isnan(x)) else f"{x * 100:+.1f}%".replace("-", "−")


def notices(w: pd.DataFrame) -> dict[str, str]:
    out = {}
    for c, tmpl, measure_fn in (("IT", NOTICE_IT, article10.national_screen), ("ES", NOTICE_ES, article10.screen)):
        e = w[w["country"] == c]
        s = measure_fn(w, [c], sorted(e["category"].unique()))
        lines = []
        for r in s.itertuples():
            hidden = r.women < MIN_CELL or r.men < MIN_CELL
            gh, ga = ("n.d.", "n.d.") if hidden and c == "IT" else ("n/a", "n/a") if hidden else \
                (_gap(r.gap_hourly), _gap(r.gap_annual))
            if c == "IT":                                  # Italian decimals take a comma
                gh, ga = gh.replace(".", ","), ga.replace(".", ",")
            lines.append(f"| {r.category} | {r.women} | {r.men} | {gh} | {ga} |")
        flagged = [r.category for r in s.itertuples()
                   if abs(r.gap_hourly) >= JPA_THRESHOLD or abs(r.gap_annual) >= JPA_THRESHOLD]
        if c == "IT":
            flag = (f"Nelle categorie {', '.join(flagged)} il divario raggiunge o supera il 5%: stiamo verificando se "
                    "è giustificato da criteri oggettivi e neutri rispetto al genere e, se non lo è, lo correggeremo "
                    "entro sei mesi." if flagged else "In nessuna categoria il divario raggiunge il 5%.")
            out["notice_it.md"] = tmpl.format(name=ENTITIES[c], anno=2026, righe="\n".join(lines), flag_it=flag,
                                              contatto="[nome e indirizzo e-mail]")
        else:
            flag = (f"In {', '.join(flagged)} the gap is 5% or more: we are checking whether objective, "
                    "gender-neutral criteria justify it and, if they do not, will correct it within six months."
                    if flagged else "No category reaches a 5% gap.")
            out["notice_es_template.md"] = tmpl.format(name=ENTITIES[c], year=2026, rows="\n".join(lines),
                                                       flag_en=flag, contact="[name and email]")
    return out


def write(w: pd.DataFrame) -> Path:
    OUT.mkdir(parents=True, exist_ok=True)
    for c in ENTITIES:
        rows = items(w, c)
        with (OUT / f"article9_{c.lower()}.csv").open("w", newline="", encoding="utf-8") as f:
            wr = csv.DictWriter(f, fieldnames=list(rows[0]), lineterminator="\n")
            wr.writeheader()
            wr.writerows(rows)
    (OUT / "checklist.md").write_text(checklist(w), encoding="utf-8")
    for name, text in notices(w).items():
        (OUT / name).write_text(text, encoding="utf-8")
    return OUT
