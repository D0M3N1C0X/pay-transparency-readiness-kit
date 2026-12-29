<a href="https://d0m3n1c0x.github.io/pay-transparency-readiness-kit/tool/"><img src="site-assets/cover.svg" alt="Is your pay ready for the EU directive? 12 of 28 pay categories have to be justified or put right." width="100%"></a>

<p align="center">
  <a href="https://d0m3n1c0x.github.io/pay-transparency-readiness-kit/tool/"><b>Run it on your own payroll</b></a> ·
  <a href="https://d0m3n1c0x.github.io/pay-transparency-readiness-kit/">Read the report</a> ·
  <a href="deliverables/brief.pdf">One-page brief (PDF)</a> ·
  <a href="https://d0m3n1c0x.github.io/pay-transparency-readiness-kit/board_briefing.pdf">Board briefing (PDF)</a> ·
  <a href="https://github.com/D0M3N1C0X/pay-transparency-readiness-kit/raw/main/deliverables/pay_transparency_model.xlsx">Excel model</a>
</p>

<p align="center"><sub>Runs on <b>Velatura</b>, the fictional company this portfolio's HR projects share: 4,000 people in Milan, Kraków, Munich and Barcelona, one employee file, one org chart (<a href="https://github.com/D0M3N1C0X/hr-people-analytics/tree/main/data#org---the-organisation-the-portfolio-shares">the register</a>). <a href="https://d0m3n1c0x.github.io/cases/one-organisation.html">Read them as one story</a>.</sub></p>

<p align="center">
  <a href="https://github.com/D0M3N1C0X/pay-transparency-readiness-kit/actions/workflows/ci.yml"><img alt="CI" src="https://github.com/D0M3N1C0X/pay-transparency-readiness-kit/actions/workflows/ci.yml/badge.svg"></a>
  <img alt="Python 3.12+" src="https://img.shields.io/badge/python-3.12%2B-0071e3">
  <img alt="MIT licence" src="https://img.shields.io/badge/licence-MIT-6e6e73">
</p>

<p align="center"><sub><b>Step 2 of 4</b> in <a href="https://d0m3n1c0x.github.io/pay-transparency-readiness-kit/path/">pay transparency, from the data to the report</a>: <a href="https://d0m3n1c0x.github.io/where-pay-transparency-bites/dashboard/">what to expect</a> → <b>measure your gap</b> → <a href="https://d0m3n1c0x.github.io/equal-value-pay-ranges/tool/">set fair ranges</a> → <a href="https://d0m3n1c0x.github.io/pay-transparency-readiness-kit/path/#report">report and explain</a>.</sub></p>

<!-- portfolio-status:start · generated from d0m3n1c0x.github.io/map/portfolio.json by tools/map.py; edit there, not here -->
> **Status: prototype.** The rules are read at the source and dated, and the tool accepts your own payroll. It has not been tried on a real employer's payroll or reviewed by a lawyer. Last checked: 21 December 2026.
<!-- portfolio-status:end -->

## Why this matters

From **7 June 2027**, every employer in the EU with 150 or more workers has to report its gender pay gap, and
any category of workers with a gap of **5% or more** has to be justified on gender-neutral grounds or fixed within
six months, or a joint pay assessment with workers' representatives follows. Most HR teams have never computed
these figures the way the Directive defines them.

This kit answers the four questions a board will ask, for an employer with entities in Italy, Poland, Germany and
Spain, **as a reward consulting team would deliver it**: when do we report, what will the numbers say, where are the
gaps and why, and what would closing them cost.

> **Synthetic data. Not a certification, and not legal advice.** The organisation is the one analysed in
> [hr-people-analytics](https://github.com/D0M3N1C0X/hr-people-analytics); pay components and one discriminatory
> mechanism were added here and are [declared openly](data/README.md#what-is-planted-stated-openly). Transposition
> rechecked on 29 December 2026: Italy and Spain have transposed, Poland in part, Germany not yet. The Italian decree was
> read in the Gazzetta Ufficiale, the Spanish one in the BOE; every source in the [verification register](docs/verification.md).

## The answer, for the board

| | |
|---|---|
| **All four employers report every year from 7 June 2027.** Italy (D.Lgs. 96/2026) and Spain (RDL 39/2026) have transposed the Directive; Poland only in part; Germany not yet. | **The hourly gender pay gap is 17.6%** across the group, from 14.5% in Munich to 21.5% in Barcelona. |
| **Base pay alone gives 15.4%** - the same figure hr-people-analytics found. Bonus, commission and allowances add 2.2 points. | **12 of 28 categories of workers** are at 5% or more: each needs a gender-neutral justification or a remedy by **7 December 2027**, or a joint pay assessment follows. |
| In Sales, commission is **12.6% of base pay for women and 15.1% for men** under identical rules: territories are allocated unequally. | The priced hourly-gap estimate is **€1.8 million a year**; annual-only flags remain flagged but are not priced. Of 14 obligations, **1 is in place, 6 partly, 7 missing**. |
| **Italy measures the gap on fixed pay only** (livello retributivo, D.lgs. 96/2026): Milan's gap is **18.0%** on that measure against 19.7% on total pay. The same categories are flagged; what each has to justify changes. | **The categories depend on the job evaluation weights.** With the EU guidelines' illustrative weights (EC and EIGE, March 2026), 4 of 36 roles change category and 11 categories are flagged instead of 12. |
| **None of the 12 flags is clear of the 5% line.** Against a known ground truth, 6 are caused by the two discriminatory mechanisms planted in the data and 6 would be there without them; the same-role gap is about 2% in every employer and indistinguishable from zero once the mechanisms are removed. | **On a full year of pay, leavers and joiners in, 15 categories are flagged and only 8 are the same.** All 7 newcomers were marked as close to the line; 7 of the 15 flags come from annual pay alone, which moves with turnover. |
| **Against Eurostat, Milan's and Kraków's gaps are 3.4 and 3.5 times the national figure**, yet inside the range of the sectors they resemble; Barcelona is above every one of them. | **Every flag has a register row**: what drives it, the evidence it needs, who owns it, a review date; and a worker's Article 7 request has a generated answer in Italian and English. |

**What to do about the flags.** For categories whose hourly gap itself reaches 5%, the toolkit prices three remedies:
closing the gap outright (€1.8 million a year at most), bringing it just under the line (€0.8 million, the weakest
remedy: the 5% line triggers an assessment, it is not a safe harbour) and equal pay role by role (€1.3 million),
which clears 9 of 10 comparable categories. Annual-only flags remain visible but are not priced until hours and
pay composition are reviewed; small-cell costs are withheld. And before any job advert carries a pay range, 351
people are paid below the minimum their own role would advertise, 56% of them women.

<img alt="Hourly pay gap by employer and category" src="reports/figures/03_category_screen.svg" width="100%">

## Run it on a client's payroll

The [browser tool](https://d0m3n1c0x.github.io/pay-transparency-readiness-kit/tool/) takes the payroll file all the way to a decision for every gap, in seven stations:

| Station | What happens there |
|---|---|
| **Data** | The file is read in the page and checked in one pass: every problem at once, with its row and the fix |
| **Results** | The seven Article 9 items, the deadlines, the comparison with Eurostat, Italy's own measure |
| **Categories** | The 5% screen, category by category |
| **Causes** | Each gap split into different roles, the criteria you tick (rating, seniority) and what neither explains |
| **Remedies** | A remedy per category, its cost, and the whole assessment run again on the raised pay |
| **Decisions** | The register: justified, put right or joint assessment, with reason, evidence, owner and deadline |
| **Documents** | Assessment report, notice to workers, draft joint pay assessment and Article 7 replies in Word; reporting data in CSV |

Work that takes weeks can be saved in a **working file**, encrypted with a password, and opened again later. The payroll is never uploaded: a content security policy, enforced by the browser, stops the page from sending data to other sites. Once opened, the tool also works offline. The staff list can be [loaded once](https://d0m3n1c0x.github.io/staff/) for every HR tool: it waits on the device, locked with a password.

The browser tool reads Excel or CSV locally. Remove direct identifiers and use unique pseudonymous worker IDs before import; blank or duplicate IDs are rejected. For an actual-pay run, use the total amounts paid from 1 January
through 31 December in the selected year and include each worker's total contractual hours for that year.
Those fields are required; the tool does not substitute a default full-time week. The hourly calculation uses the
worker-specific annual contractual hours mapped from the payroll file; confirm they correspond to the paid period. Average weekly hours are optional context and are not used to replace or validate the annual total.
Annualized contract amounts are available for simulations only and are labelled as such. The role-scoring grid is exploratory; validate categories
with HR and worker representatives, and for Italy start from the applicable CCNL classification.
Payroll, scores and decisions stay in page memory until cleared or reloaded, unless you save the working file; only the language choice is remembered. The
report labels the source generically and does not include the original filename. The downloaded workbook remains confidential company data. For the pilot, include a separate annual gross total per worker when available: the browser checks it against base pay and selected components, including non-comparable gender rows, and reports mismatches without blocking the assessment. Small worker categories stay suppressed in the category breakdown. The result is set against Eurostat's published gap, the gap inside sectors and, if you name the employer's NACE section, the gap in its sector, for any Member State ([figures from where-pay-transparency-bites](data/benchmark/SOURCES.md), pinned by checksum); then the role grid carries on to the [range builder](https://d0m3n1c0x.github.io/equal-value-pay-ranges/tool/). See the [pilot data contract](docs/pilot-data-contract.md) and [Italian pilot runbook](docs/pilot-runbook.md).

For an Italian actual-pay run with supplementary pay, also import the pay-code dictionary. Use one row per pay code
with `pay_code`, `column_header` (the exact payroll export heading), `description` and `classification`
(`fixed_continuing`, `variable` or `one_off`). The browser preselects mapped components and marks fixed and
continuing items for Italy's separate measure; variable and one-off components remain in total pay. Review
unmatched likely component columns before running. After uploading payroll, the browser can download a draft map
with the exact numeric column headings; HR completes and confirms it locally before upload. Start from
[the CSV template](web/template_pay_code_map.csv).

<p align="center"><a href="https://d0m3n1c0x.github.io/pay-transparency-readiness-kit/tool/"><img alt="The browser tool on the sample employer, at the Causes station: each category's gap split into different roles, criteria and the part neither explains." src="site-assets/tool.webp" width="100%"></a></p>

## What you get

| Deliverable | For | What is in it |
|---|---|---|
| [`pay_transparency_model.xlsx`](deliverables/pay_transparency_model.xlsx) | the client team | Thirteen sheets: summary, the seven Article 9 items per employer, the Article 10 screen with space for justifications, Italy's report on livello retributivo, the justification register, the employer against Eurostat, obligations and deadlines, readiness checklist, job evaluation, payroll, settings, and a reconciliation sheet. **Every figure is a live formula, reconciled on 582 checks**: change a salary, a score or a threshold and the model recalculates. |
| [Browser tool](https://d0m3n1c0x.github.io/pay-transparency-readiness-kit/tool/) | the consultant, on the client's own file | Locally reads the payroll export and optional pay-code dictionary, requires actual prior-year pay totals and worker-specific annual contractual hours for an actual-pay run, and exports an Excel assessment with the map used. Annualized contract amounts are labelled as simulation only. Takes the result on to causes, remedies, decisions and Word documents, with an encrypted working file to carry on another day; downloads remain confidential. English and Italian. |
| [`board_briefing.pptx`](deliverables/board_briefing.pptx) | the board | Eleven slides, answer first, native charts, three decisions to take. |
| [`readiness_report.md`](reports/readiness_report.md) | HR and Legal | The written read-out: obligations, the seven items, where the gap comes from, flagged categories with their main driver and cost, how much they depend on the job evaluation weights, how far each flag can be trusted against a known ground truth, the figures again on a full year of pay with leavers and joiners, the employer against Eurostat's national and sector figures, Italy's narrower measure, a 90-day plan. |
| [`justification_register.csv`](reports/justification_register.csv) | HR, Reward and Legal | One row per flagged category: what drives the gap, the evidence it needs, who owns it, the review date and the deadline, how solid the flag is. Status and decision left for the employer. |
| [`deliverables/filing/`](deliverables/filing/) | the HR advisor, before filing | The Article 9 filing pack: for each employer, items (a)-(g) on the measure its law prescribes, in a CSV that maps onto whatever form the national body publishes; a pre-filing checklist with the data checks and the steps, each sourced; the notice that gives workers the category gaps, in Italian for Milan and as an English template for Barcelona. |
| [`article7-response.md`](docs/article7-response.md) | HR | The written answer to a worker's Article 7 request, generated from the same categories, in Italian and English, with the case where averages must be held back. |
| [`tableau/`](tableau/) | a live dashboard | Tidy extracts and a build sheet for Tableau Public. |
| [`docs/method.md`](docs/method.md) · [`docs/verification.md`](docs/verification.md) | reviewers | Every choice the Directive leaves open, and the source and status of every legal statement. |
| [`docs/catalogue.md`](docs/catalogue.md) | reviewers | One card per reporting item: result per employer, the workbook formula, the choice made, what a statutory report adds. |
| [`docs/engagement-playbook.md`](docs/engagement-playbook.md) | the client's HR and reward team | How the assessment runs, step by step: who does what, what each step hands over, the gate before the next. |
| [One-page brief](deliverables/brief.pdf) | the board, on one sheet | Four decisions (categories first, a remedy per category, Sales allocation, pay ranges after looking inward), computed from the same functions as the report. |
| [`docs/playbook.md`](docs/playbook.md) · [`templates/`](templates/) | the in-house reward team, every year | The twelve months from closing the reference year to remedies; forms in English and Italian for job adverts, justification evidence, the remediation decision and a joint pay assessment. |

## For the people who will use it

| You are | Start with | Then |
|---|---|---|
| Board member, CFO | [the one-page brief](deliverables/brief.pdf) | The [board briefing](https://d0m3n1c0x.github.io/pay-transparency-readiness-kit/board_briefing.pdf) |
| Head of reward, HRBP | [the playbook](docs/playbook.md) | Report sections 4, 9 and 10; the [templates](templates/) |
| Employment lawyer | [the verification register](docs/verification.md) | The [filing pack](deliverables/filing/) and the [joint pay assessment plan](templates/en/joint-pay-assessment-plan.md) |
| People analytics, consultant | [the method](docs/method.md) | `src/article10.py`, `src/remedies.py`, the Excel model's reconciliation sheet |
| Talent acquisition | [the job advert checklist](templates/en/job-advert-pay-range.md) | Report section 10, pay ranges by role |
| [`docs/architecture.md`](docs/architecture.md) · [`docs/roadmap.md`](docs/roadmap.md) · [`CHANGELOG.md`](CHANGELOG.md) | whoever maintains or extends it | How the engines stay equal and how to run it on real data; what comes next; what changed. |

## The judgement calls

Where the Directive leaves room, the kit makes a choice and says why. The ones that change the answer:

- **Pay level means hourly and annual pay.** Items (a) and (c) are reported both ways, because Article 3 defines pay
  level as both; a part-time-heavy workforce can look fair on one and not on the other.
- **A category is flagged in either direction**, on hourly or annual pay. A gap against men is still a gap.
- **An annual-only flag is not a priced remediation.** It remains flagged; review hours, part-year service and pay composition. A cost estimate is shown only when the hourly gap itself reaches 5%.
- **In Italy, both measures.** The decree computes the gaps and the 5% test on fixed and continuing pay; the
  Directive on total pay. The kit reports both for Milan, counts allowances paid by a general rule as fixed and leaves
  bonus and commission out, and names the open question (an individual superminimo).
- **Categories come from a gender-neutral job evaluation** on skills, effort, responsibility and working conditions,
  with a rationale for every score, and the weights are tested against the EU guidelines' own. In Italy they should
  start from the collective agreement's levels, which D.lgs. 96/2026 presumes compliant (art. 4(1)).
- **The cost is a ceiling, not a budget.** Lifting the lower-paid group's average to the other's, before any part of
  the gap is justified: the number a CFO needs before the justifications come in.
- **Small categories are protected.** Below five women or men, averages are kept back (Article 12(3) leaves the
  threshold to Member States).
- **This is a dry run** on a 30 June 2026 snapshot; the statutory report covers pay paid in the previous calendar
  year.

The full reasoning is in [docs/method.md](docs/method.md); how an engagement runs, week by week, in the
[engagement playbook](docs/engagement-playbook.md).

## Built to be checked

| | |
|---|---|
| **Three engines, one answer** | pandas, the Excel model's live formulas (reconciled on 582 checks, recalculated by LibreOffice in CI) and the browser tool (checked against pandas on 11,213 values) |
| **Every legal statement sourced** | a [verification register](docs/verification.md) with the source, its status and the date each one was read |
| **Reproducible** | one command rebuilds every output; CI fails if a rebuilt file differs from the committed one |
| **Documented like a deliverable** | a [catalogue](docs/catalogue.md) of the reporting items, a [data dictionary](data/README.md) kept complete by a test, an [architecture](docs/architecture.md) note, a [roadmap](docs/roadmap.md) and a [changelog](CHANGELOG.md) |

<details>
<summary><b>For engineers: how it fits together, how to run it</b></summary>

```mermaid
flowchart LR
    A[hr-people-analytics<br/>employees.csv] --> B[build_extract.py<br/>payroll extract + components]
    J[job_evaluation.csv<br/>Article 4 scores] --> C
    B --> C[workers.py<br/>hourly pay, categories, quartiles]
    C --> D[article9.py<br/>seven reporting items]
    C --> E[article10.py<br/>category screen + cost]
    D & E --> R[Report + figures]
    D & E --> X[Excel model<br/>live formulas]
    D & E --> P[Board deck]
    D & E --> T[Tableau extracts]
    X --> K{check_workbook.py<br/>formulas = pandas?}
```

```bash
python3 -m venv .venv && . .venv/bin/activate
pip install -r requirements.txt
python src/run_all.py        # about 10 seconds
pip install -r requirements-dev.txt
pytest                       # includes a sample workbook recalculated in pure Python
ruff check .
node tests/js/check_engine.mjs   # the browser engine against pandas
node tests/js/check_analysis.mjs
node tests/js/check_modules.mjs
```

The reconciliation check, the LibreOffice recalculation and the byte-stable workbook come from
[excel-twin](https://github.com/D0M3N1C0X/excel-twin), a small library shared by the portfolio.

```
├── data/
│   ├── source/employees.csv     the organisation from hr-people-analytics (checksum pinned)
│   ├── payroll_extract.csv      3,443 workers with four pay components
│   ├── payroll_reference_year.csv  pay actually paid over twelve months, leavers and joiners in
│   ├── job_evaluation.csv       36 roles scored on the Article 4(4) criteria
│   ├── eurostat_gpg.csv         the official gender pay gap, by country and sector (real data)
│   ├── transposition.csv        national status, with sources
│   └── readiness_checklist.csv  14 obligations from Articles 4 to 12
├── src/
│   ├── config.py                every assumption in one place
│   ├── build_extract.py         the payroll extract (standard library, byte-stable)
│   ├── build_period.py          the reference-year payroll (standard library, byte-stable)
│   ├── reference_year.py        the items and the screen on the reference year
│   ├── fetch_eurostat.py        refreshes the Eurostat file (network; never run by the pipeline)
│   ├── benchmark.py             the employer against the official figures
│   ├── register.py              the justification register
│   ├── article7.py              the reply to a worker's request for pay information
│   ├── workers.py               hourly pay, categories, quartile bands
│   ├── article9.py              the seven reporting items
│   ├── article10.py             category gaps, the 5% screen, remediation cost
│   ├── remedies.py              three remedies per flag; pay ranges for job adverts
│   ├── build_brief.py           the one-page brief
│   ├── certainty.py             intervals, the split of each gap, the screen against the ground truth
│   ├── obligations.py           size bands, deadlines, readiness
│   ├── build_workbook.py        the Excel model and its reconciliation sheet
│   ├── check_workbook.py        proves the formulas reproduce pandas
│   ├── recalc_libreoffice.py    recalculates the workbook headless, for CI
│   ├── build_deck.py            the board briefing
│   ├── build_report.py          the written read-out and its figures
│   ├── charts.py                three SVG charts, validated palette, light and dark
│   ├── build_tableau.py         extracts for Tableau Public
│   └── run_all.py               the whole pipeline
├── deliverables/                the workbook and the deck
├── reports/                     the read-out, its HTML page and figures
├── tableau/                     extracts and the dashboard build sheet
├── docs/                        method, verification register, catalogue, playbook, architecture, roadmap
└── tests/
```

</details>

<!-- portfolio-map:start · generated from d0m3n1c0x.github.io/map/portfolio.json by tools/map.py; edit there, not here -->
## Part of one system

<a href="https://d0m3n1c0x.github.io/map/#map-pay-transparency-readiness-kit"><picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://d0m3n1c0x.github.io/map/img/pay-transparency-readiness-kit-dark.svg">
  <img alt="Map of the portfolio with pay-transparency-readiness-kit highlighted: takes from hr-people-analytics, where-pay-transparency-bites, controlli-cedolini, excel-twin; gives to equal-value-pay-ranges, workforce-cost-model, ai-act-hr-readiness-kit, job-architecture-and-levelling." src="https://d0m3n1c0x.github.io/map/img/pay-transparency-readiness-kit-light.svg" width="100%">
</picture></a>

**On its own:** The EU Pay Transparency Directive run end to end for a four-country employer: the seven reporting items, the 5% screen, the cost and the deadlines, in Python, a live Excel model and a browser tool.
**In the system:** The hub of the reward side: its job evaluation, its pay categories and its headcount feed the pay ranges, the cost model and the AI Act kit.

| | |
|---|---|
| **Takes from** | [hr-people-analytics](https://github.com/D0M3N1C0X/hr-people-analytics) (employee file) · [where-pay-transparency-bites](https://github.com/D0M3N1C0X/where-pay-transparency-bites) (national benchmarks) · [controlli-cedolini](https://github.com/D0M3N1C0X/controlli-cedolini) (Italian payroll extract) · [excel-twin](https://github.com/D0M3N1C0X/excel-twin) (the check that every Excel figure matches Python) |
| **Gives to** | [equal-value-pay-ranges](https://github.com/D0M3N1C0X/equal-value-pay-ranges) (job evaluation) · [workforce-cost-model](https://github.com/D0M3N1C0X/workforce-cost-model) (pay categories and remediation) · [ai-act-hr-readiness-kit](https://github.com/D0M3N1C0X/ai-act-hr-readiness-kit) (headcount) · [job-architecture-and-levelling](https://github.com/D0M3N1C0X/job-architecture-and-levelling) (four-factor scores) |

[See the whole map →](https://d0m3n1c0x.github.io/map/) · every arrow checked against the code
<!-- portfolio-map:end -->

## About

Built by **Domenico Perroni**: HR advisory for the Italian market, people analytics and reward, based in Kraków.
[GitHub](https://github.com/D0M3N1C0X) · [LinkedIn](https://www.linkedin.com/in/domenico-perroni) · [Portfolio](https://d0m3n1c0x.github.io/)

MIT licensed. Reuse anything here.
