"""
The one-page brief for the board: deliverables/brief.html, every figure computed by the same functions as the report,
so the two cannot disagree.

Four decisions, the caveat each needs, and what the screen cannot say. Built for A4; tools/render_brief.py renders the
PDF and refuses to write it if it runs past one page. The eleven-slide board briefing stays the full read-out.
"""
import html

import pandas as pd

import article10
import build_report as B
import remedies
from config import DELIVERABLES, ENTITIES, JPA_THRESHOLD
from workers import load_workers

OUT = DELIVERABLES / "brief.html"
SITE = "https://d0m3n1c0x.github.io/pay-transparency-readiness-kit/"


def _m(x: float) -> str:
    return f"€{x / 1e6:.1f}M"


def _k(x: float) -> str:
    return f"€{x / 1e3:,.0f}k"


def figures(w: pd.DataFrame | None = None) -> dict:
    w = load_workers() if w is None else w
    f = B.facts(w)
    o = remedies.options(w, f["cats"])
    r = remedies.pay_ranges(w)
    return {**f, "options": o, "ranges": remedies.range_summary(r), "w": w}


def build() -> str:
    f = figures()
    ind, cats, flagged, o, rs, ready = f["ind"], f["cats"], f["flagged"], f["options"], f["ranges"], f["ready"]
    group = ind.loc["a_mean_gap_hourly", "Group"]
    compared = cats[cats["status"] != article10.STATUS_ONE_SEX]
    first = f["obl"]["first_report"].min()
    remedy_by = f["obl"]["remedy_by"].min()
    status = ready["status"].value_counts()
    annual_only = flagged[(flagged["remedy_basis"] == "annual_only") & (flagged["small_cell"] == 0)]
    priced = flagged[(flagged["remedy_basis"] == "hourly") & (flagged["small_cell"] == 0)]
    small_flagged = flagged[flagged["small_cell"] == 1]
    wt = f["weights"]
    rate = f["sales_rate"]
    cleared = int((o["still_flagged_after_same_role"] == 0).sum())
    rows = "\n".join(
        f"<tr><td>{html.escape(ENTITIES[x.country])} {x.category}</td><td>{100 * x.gap_hourly:.1f}%</td>"
        f"<td>{_k(x.cost_full)}</td><td>{_k(x.cost_to_line)}</td><td>{_k(x.cost_same_role)}</td>"
        f"<td>{'clear' if not x.still_flagged_after_same_role else '<b>still flagged</b>'}</td></tr>"
        for x in o.sort_values("cost_full", ascending=False).head(6).itertuples())

    page = f"""<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Pay transparency readiness brief</title>
<style>
@page {{ size: A4; margin: 10mm 12mm; }}
:root {{ --ink:#1d1d1f; --soft:#424245; --muted:#6e6e73; --line:#d2d2d7; --wash:#f5f5f7; --accent:#0066cc;
  --flag:#c4000f; --flagwash:#fdeceb; }}
* {{ box-sizing: border-box; }}
html {{ -webkit-print-color-adjust: exact; print-color-adjust: exact; }}
body {{ margin: 0 auto; max-width: 186mm; color: var(--ink); background: #fff;
  font: 9pt/1.34 -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif; }}
header {{ display: flex; justify-content: space-between; align-items: baseline; border-bottom: 2px solid var(--ink);
  padding-bottom: 2mm; margin-bottom: 3mm; }}
h1 {{ font-size: 16pt; margin: 0; letter-spacing: -.01em; }}
.meta {{ color: var(--muted); font-size: 8pt; text-align: right; }}
.kpis {{ display: grid; grid-template-columns: repeat(5, 1fr); gap: 2mm; margin-bottom: 2.4mm; }}
.kpi {{ background: var(--wash); border-radius: 2mm; padding: 2mm 2.5mm; }}
.kpi b {{ display: block; font-size: 13pt; letter-spacing: -.01em; }}
.kpi span {{ color: var(--soft); font-size: 7.6pt; }}
h2 {{ font-size: 10.5pt; margin: 2.6mm 0 1mm; display: flex; gap: 2mm; align-items: baseline; }}
h2 .no {{ background: var(--ink); color: #fff; border-radius: 50%; width: 5mm; height: 5mm; font-size: 8pt;
  display: inline-flex; align-items: center; justify-content: center; flex: none; }}
p {{ margin: 0 0 1.3mm; }}
.do {{ border-left: 3px solid var(--accent); padding-left: 2.5mm; }}
.flag {{ background: var(--flagwash); border-left: 3px solid var(--flag); padding: 1.6mm 2.5mm; border-radius: 0 2mm 2mm 0;
  margin-top: 2.4mm; }}
.cols {{ display: grid; grid-template-columns: 1fr 1fr; gap: 5mm; }}
table {{ border-collapse: collapse; width: 100%; font-size: 8.2pt; margin: .8mm 0 1.3mm; }}
th, td {{ padding: .5mm 1.2mm; border-bottom: 1px solid var(--line); text-align: right; }}
th:first-child, td:first-child {{ text-align: left; }}
th {{ color: var(--muted); font-weight: 600; font-size: 7.4pt; }}
.cant {{ background: var(--wash); border-radius: 2mm; padding: 1.6mm 3mm; margin-top: 2.4mm; }}
.cant ul {{ margin: .6mm 0 0; padding-left: 4mm; }}
footer {{ margin-top: 3mm; padding-top: 1.6mm; border-top: 1px solid var(--line); color: var(--muted); font-size: 7.2pt; }}
a {{ color: var(--accent); text-decoration: none; }}
</style>
</head>
<body>
<main>
<header>
  <h1>Pay transparency: four decisions</h1>
  <div class="meta">{len(f["w"]):,} workers in Milan, Kraków, Munich, Barcelona<br>For the board</div>
</header>

<div class="kpis">
  <div class="kpi"><b>{100 * group:.1f}%</b><span>hourly gender pay gap, group</span></div>
  <div class="kpi"><b>{len(flagged)} of {len(compared)}</b><span>categories at 5% or more: justify or remedy</span></div>
  <div class="kpi"><b>{first:%-d %b %Y}</b><span>first report; remedies by {remedy_by:%-d %b %Y}</span></div>
  <div class="kpi"><b>{_m(priced["remedy_cost"].sum())}</b><span>priced hourly-gap estimate a year; excludes {len(annual_only)} annual-only flags pending review and {len(small_flagged)} small-cell flags withheld</span></div>
  <div class="kpi"><b>{status.get("Ready", 0)} of {len(ready)}</b><span>obligations in place; {status.get("Gap", 0)} missing</span></div>
</div>

<h2><span class="no">1</span>Agree the categories with workers' representatives before anyone sees pay</h2>
<p>Categories decide every later number. With the EU guidelines' illustrative job evaluation weights instead of this
kit's, {len(wt["roles"])} roles change category and {wt["flags_eige"]} categories are flagged instead of
{len(flagged)}. Weights chosen after the gaps are known will be read as chosen to hide them.</p>
<p class="do"><b>Decide:</b> weights and categories signed with representatives in each country; in Italy from the
collective agreement's classification.</p>

<h2><span class="no">2</span>Choose a remedy per category, not one number for all</h2>
<table>
<thead><tr><th>Flagged category</th><th>Hourly gap</th><th>Close the gap</th><th>Under the line</th><th>Role by role</th><th>After role by role</th></tr></thead>
<tbody>
{rows}
<tr><td><b>All {len(o)} with 5+ of each sex</b></td><td></td><td><b>{_m(o["cost_full"].sum())}</b></td><td><b>{_m(o["cost_to_line"].sum())}</b></td><td><b>{_m(o["cost_same_role"].sum())}</b></td><td>{cleared} of {len(o)} clear</td></tr>
</tbody>
</table>
<p>Equal pay role by role clears {cleared} of {len(o)} categories: those gaps sit between people in the same role, and
the register decides which differences are justified. Under the line is cheapest and weakest: it avoids the joint pay
assessment and leaves same-role differences in place.</p>
<p class="do"><b>Decide:</b> a remedy or a documented justification for each category, budgeted before the report is
filed.</p>

<div class="cols">
<section>
<h2><span class="no">3</span>Fix how Sales territories are allocated</h2>
<p>Commission is {100 * rate["F"]:.1f}% of base pay for women and {100 * rate["M"]:.1f}% for men under identical rules.
The rule is neutral; who gets which territory is not.</p>
<p class="do"><b>Decide:</b> review territory and account allocation, not the commission rate.</p>
</section>
<section>
<h2><span class="no">4</span>Look inward before publishing pay ranges</h2>
<p>{rs["below"]} people are paid below the minimum their own role would advertise; {100 * rs["women_share_below"]:.0f}%
of them are women, against {100 * rs["women_share_all"]:.0f}% of staff. Lifting them costs {_m(rs["cost"])} a year.</p>
<p class="do"><b>Decide:</b> what happens to them before the first advert with a range goes out.</p>
</section>
</div>

<div class="flag"><b>The {100 * JPA_THRESHOLD:.0f}% line is not a safe harbour.</b> It triggers a joint pay assessment
(Article 10(1)); equal pay for work of equal value (Article 4) applies below it.</div>

<div class="cant"><b>What the screen cannot say</b>
<ul>
<li>Whether a gap is justified: that rests on criteria documented before the pay was set, not on the data.</li>
<li>Next year's flags: on a full year of pay, with leavers and joiners, several categories change.</li>
<li>The final rules in Germany and Poland, which have not adopted their acts; the kit follows the Directive there.</li>
</ul></div>

<footer>Synthetic data, generated with a fixed seed. Full report, Excel model, browser tool, method and templates:
<a href="{SITE}">{SITE.removeprefix("https://")}</a> · github.com/D0M3N1C0X/pay-transparency-readiness-kit. Not legal advice.</footer>
</main>
</body>
</html>
"""
    OUT.parent.mkdir(exist_ok=True)
    OUT.write_text(page, encoding="utf-8")
    return page


if __name__ == "__main__":
    build()
