# Method

How every number in the kit is produced, and every choice the Directive leaves open. The
definitions quoted come from Directive (EU) 2023/970, Article 3(1), checked against the text
in the Official Journal (see [verification.md](verification.md)).

## Population and period

| Choice | This kit | Why, and what changes in a real report |
|---|---|---|
| Employer | One legal entity per Member State | Reporting duties fall on the employer, and each country's transposition sets its own rules. The group view is for management only. |
| Workers | Everyone active on 30 June 2026 | A dry run needs a stable population. The statutory report covers "the previous calendar year" (Article 9(2)-(4)); national rules decide how leavers and joiners count. |
| Pay | Annualised: base pay at the contracted FTE plus a year of each component | The real report uses pay actually paid in the calendar year. |
| Size band | Head count at the snapshot | The Directive counts workers; national law may specify how (average over the year, FTE). |

## Pay and pay level

- **Pay** (Article 3(1)(a)) is the basic wage plus "complementary or variable components". The
  kit models four components: bonus and commission (variable), shift allowance and car
  allowance (complementary). Pay in kind other than a car allowance, overtime and leave-related
  pay are not modelled.
- **Pay level** (Article 3(1)(b)) is "gross annual pay and the corresponding gross hourly pay",
  so items (a) and (c) are reported both ways.
- **Hourly pay** = annual pay ÷ annual contractual hours. In the synthetic organisation, annual
  hours = weekly contractual hours × 52; the full-time week is 40 hours in every country and
  part-time workers are on 32 hours.

For a client file, the browser's **actual-pay** mode requires actual amounts paid in the selected
calendar year and a worker-specific annual contractual-hours column. It uses those annual hours
directly as the denominator. An optional weekly-hours field is context only and is not used to validate annual hours. It blocks the calculation if that column is missing; the 40-hour
setting is not used as a fallback. The **annualized** mode is a simulation. It uses annual hours if mapped; otherwise it keeps the
weekly-hours/FTE conversion. Neither mode validates whether a national reporting method accepts
the chosen input definition; confirm this with employment counsel before statutory use. The
[pilot data contract](pilot-data-contract.md) explains the required fields and browser-memory behavior.

### Italy: livello retributivo

Italy's decree defines pay level differently. *Livello retributivo* is gross annual and hourly
pay made of "the fixed and continuing elements", without individual non-structural components
granted on a personal, discretionary or temporary basis, not generalised within the category of
workers and based on individual objective criteria (D.lgs. 96/2026, art. 3(1)(b)). The
gaps of items (a) and (c), the quartile bands of item (f) and the 5% test for a joint pay
assessment are all defined on it (art. 3(1)(c)-(f), art. 10(1)(a)). The Directive's measure, and
this kit's main one, is total pay.

- **Reading used here:** base pay plus the shift and car allowances, because this employer pays
  both by a general rule (role, level, shift pattern); bonus and commission are left out. The
  list is `FIXED_COMPONENTS` in `src/config.py`, and the browser tool asks the user which
  components of a client's file are fixed.
- **What it changes:** the Milan employer's items (a), (c) and (f) and its category screen are
  computed again on this measure: the workbook's Italy sheet, section 5 of the report, slide 8
  of the deck, and the Italy panel of the browser tool. Items (b), (d) and (e) are on the
  components alone and do not change.
- **Open question:** whether an individual superminimo or a role-based allowance counts as fixed
  and continuing. The decree's wording points to "generalised within the category" as the test;
  the ministerial decrees on the data to collect (art. 9(4)(b)) are the likelier place for an answer.
  Item (g) still shows base pay and components separately for every category (art. 9(1)(g)).
- **Why both measures stay:** the Directive is the floor and the Commission is checking national
  laws for conformity. If the narrower definition does not survive, the total-pay figures are the
  ones that count.

## The Article 9(1) items

| Item | Computed as |
|---|---|
| (a) Gender pay gap | (mean pay of men − mean pay of women) ÷ mean pay of men, on hourly and on annual total pay |
| (b) Gap in complementary or variable components | the same formula on annual components, **among workers who receive any** |
| (c) Median gender pay gap | the same formula on medians |
| (d) Median gap in components | medians of annual components, among recipients |
| (e) Share receiving components | women with any component ÷ women; the same for men |
| (f) Quartile pay bands | workers ranked by hourly total pay within the employer and cut into four equal groups; share of women and of men in each |
| (g) Gap by category of workers | per category: gap on hourly base pay, on hourly components (averaged over all workers in the category) and on total pay |

**Open choices, stated:**

- *Items (b) and (d): recipients only.* The Directive does not say whether workers without any
  component count as zero. Averaging over recipients describes how much people are paid when
  they are paid a component; item (e) then says how many receive one. This follows the UK
  bonus-gap convention. Check national guidance before filing.
- *Quartile ties.* Four equal groups need a rule for equal pay at a cut point. The kit breaks
  ties by row order. The workbook reproduces this with a `SUMPRODUCT` rank rather than
  `COUNTIFS`, because a `"<"&value` criterion converts the value to 15-digit text and can count
  a number as smaller than itself.
- *Direction.* A positive gap means women are paid less. The screen treats a gap of 5% or more
  in either direction the same way, because Article 10(1)(a) speaks of "a difference".

## Categories of workers

A category is "workers performing the same work or work of equal value grouped in a
non-arbitrary manner" on the criteria of Article 4(4): skills, effort, responsibility and working
conditions.

- Every role (department × level) is scored 1 to 5 on the four criteria in
  [`data/job_evaluation.csv`](../data/job_evaluation.csv), with a written rationale per role.
- Points = 35 × skills + 15 × effort + 35 × responsibility + 15 × working conditions, so a role
  scores 100 to 500. Whole-number weights keep points exact in Python and Excel; with decimal
  weights a role worth 340 points computes as 339.999… and drops a category.
- Roles are grouped into seven point bands (A to G, limits in `src/config.py`). The bands cross
  departments on purpose: an entry-level customer service role and a mid-level engineering role
  can do work of equal value.
- Two choices guard against the bias the Directive warns about ("relevant soft skills shall
  not be undervalued"): customer service scores high on effort for sustained emotional load, and
  HR scores extra responsibility for confidential data and legal compliance.
- **In Italy the national collective agreement comes first.** D.lgs. 96/2026 presumes that
  applying a collective agreement signed by the unions comparatively most representative at
  national level complies, classification included, unless individual discriminatory pay treatment
  is shown (art. 4(1)); the agreement's levels are the reference for comparing
  work of equal value, and an employer's own job evaluation may complement them (art. 4(4)).
  The synthetic organisation has no agreement, so its categories come from job evaluation alone.
- **The weights are tested against the EU guidelines.** The European Commission and EIGE
  guidelines on gender-neutral job evaluation (March 2026) come with illustrative weights of
  40/35/15/10. Section 4 of the report reruns the categories and the screen with them; the
  comparison of methods is in [job-evaluation-eige.md](job-evaluation-eige.md).

## The Article 10 screen

A joint pay assessment is owed when all three conditions of Article 10(1) hold. The data can
only test the first:

| Condition | Where it is handled |
|---|---|
| (a) a difference of at least 5% in any category | computed: flagged if the hourly **or** annual gap is 5% or more in either direction |
| (b) not justified on objective, gender-neutral criteria | a blank justification column in the workbook, one row per category |
| (c) not remedied within six months of the report | a Yes/No column; the deadline is the first report date plus six months |

**Cost to close, upper bound:** for a flagged category, the gap in mean hourly pay × the annual
hours of the lower-paid sex. It prices lifting that group's average to the other's. It is a
ceiling: any justified part of a gap reduces it, and a flag raised by annual pay alone is mostly
about hours worked, not hourly rates.

**Disclosure control:** where a category has fewer than five workers of one sex, an average can
reveal one person's pay. Article 12(3) lets Member States limit such figures to workers'
representatives, the labour inspectorate and the equality body. The Directive sets no number;
five matches the confidentiality threshold in
[engagement-survey-analytics](https://github.com/D0M3N1C0X/engagement-survey-analytics).

## The reference year

The statutory report covers pay paid in the previous calendar year to everyone paid in it. `src/build_period.py`
builds that payroll for the twelve months to the snapshot, the only full year the data record exits for, and
section 7 of the report reruns every item and the screen on it (`src/reference_year.py`):

- **Hourly pay** is pay actually paid over each worker's own contractual hours in the period, the denominator the
  browser's actual-pay mode uses. A part-year worker's hourly pay is their rate.
- **Annual pay** is what was actually paid. A part-year worker's annual pay is low by construction, so a category
  flagged on annual pay alone is read as a question of time worked, not of rates. The Directive does not say how
  to count a part-year worker's annual pay; national guidance may settle it otherwise.
- **The bonus** follows a common rule with a gender angle worth checking on real data: paid on 31 March 2026 to
  workers still employed, pro rata to their 2025 service; leavers before payday forfeit it.
- **One limit:** the source has no pay history, so each worker's current rate is applied to the whole period.

## Against the official figures

Section 8 of the report sets each employer's gap against Eurostat's (`src/benchmark.py`, data in
`data/eurostat_gpg.csv`, refreshed by `src/fetch_eurostat.py`, which the pipeline never calls):

- **The same formula, different pay.** Eurostat leaves non-regular payments out, so the employer's figure is
  recomputed without the annual bonus; commission and allowances are paid monthly here and stay in.
- **Two yardsticks.** The business economy figure is the one that will be quoted; sections J, M and N are the
  closest to this employer's functions. The employer has no single activity code, so the sections are a reading
  aid, not a classification.
- **Latest year only**, flagged provisional where Eurostat says so; the survey is four-yearly (2022 the last) and the
  years between are national estimates.

## How far the screen can be trusted

The Directive's test reads the number; an interval does not change the duty. Section 6 of the report adds what
the number cannot say, in `src/certainty.py`:

| Question | Method | Choice made |
|---|---|---|
| Would the flag survive another year? | Bootstrap: women and men in the category resampled separately with replacement, 2,000 times, seed 2026; 95% percentile interval | Uncertainty is about the workers in post, the population the next report will be drawn from. A flag is *solid* when the whole interval is past 5% in the gap's direction, a *close call* otherwise; below 5%, *could cross* when the interval reaches ±5% |
| What is the gap made of? | One least-squares fit per category of log pay on a female indicator, role, rating (dummies) and part-time, pooled over both sexes | With an intercept and the female indicator, residuals average zero for each sex, so the gap in mean log pay splits exactly into role mix, rating and part-time, and the female coefficient; the parts are scaled to the Directive's gap so they add up to it. HC1 robust interval on the same-role part. Rating is neutral only if the ratings are; tenure is not in the extract |
| Is there a gap between women and men in the same role? | The same fit over each whole employer | Role fixes the category, so the role terms absorb every category's pay level |
| Does the method find what is there? | The payroll rebuilt from the same random draws without the planted mechanisms (`build_extract.build(planted=False)`): women's base pay given back the 2.1% of band midpoint the source took off, Sales territories drawn around the same mean for both sexes | A flag is *caused by the planted mechanisms* when it disappears in the rebuilt payroll, *structural* when it stays; a within-role finding on the rebuilt payroll is a false alarm |

The rebuilt salaries can sit up to 25 euro away from the ones the source would have drawn, because the source
rounded salaries to 50 after taking the residual off.

## Remedies, priced three ways

`src/remedies.py`, report section 10. For each flagged category with at least five workers of each sex:

| Remedy | Computation | What it buys |
|---|---|---|
| **Close the gap** | (mean hourly pay of the higher-paid sex - of the lower-paid) × annual hours of the lower-paid sex | The upper bound of section 4 |
| **Under the line** | A uniform hourly uplift to every lower-paid worker until both the hourly and the annual gap are 4% | Avoids the joint pay assessment; leaves same-role differences in place |
| **Role by role** | Each lower-paid worker lifted to the other sex's mean hourly pay in the same role, where both sexes hold it; the category's gap measured again | An equal-pay review's first step; shows whether the gap is within roles or between them |

**Why 4%, not 4.99%.** Section 7 shows a category's gap moving by more than a point between the snapshot and a full
year of pay. A remedy that lands at 4.9% is a flag next year. **Why "under the line" is the weakest option.** The
5% line is the trigger for a joint pay assessment (Article 10(1)); the principle of equal pay for work of equal value
(Article 4) has no threshold. **Why role by role can cost more than closing the gap.** It lifts everyone below the
other sex's average for their role and lowers no one, so it pays for the spread inside each role. *Alternatives
rejected:* a regression-adjusted remedy (lift each person to their predicted pay), which needs a pay model the
employer must defend factor by factor, and which hides the choice of factors inside the model.

## Pay ranges for job adverts

Article 5(1) gives applicants the initial pay or its range before the interview. For each employer and role with at
least five incumbents, the module draws a range at 15% either side of the median base pay, an illustrative spread a
client replaces with its own pay structure, and counts the incumbents below the minimum and above the maximum, by
sex, with the cost of lifting them to the minimum. Base pay only, because a job advert states base pay. *What it
leaves out:* the market. A range set below the market fills slowly; one above the internal structure creates the
same conversation the other way round.

## Two engines, one answer

Every figure is computed twice:

1. **pandas** (`src/article9.py`, `src/article10.py`), which feeds the report, the deck and the
   Tableau extracts;
2. **live Excel formulas** in `deliverables/pay_transparency_model.xlsx`, which a client can
   change.

`src/build_workbook.py` writes the pandas value next to each formula on the Reconciliation
sheet, and the sheet checks every pair to one part in a billion (582 checks). Two engines then
evaluate the formulas:

- **LibreOffice**, in CI, on the full workbook (`src/check_workbook.py`);
- the pure-Python **`formulas`** package, in the test suite, on a 100-worker sample, including a
  test that a single wrong value is caught.

The workbook uses only functions that Excel, LibreOffice and Numbers all evaluate, with no
dynamic arrays. Medians are classic array formulas (`MEDIAN(IF(...))`).

## Reproducibility

Everything is rebuilt by `python src/run_all.py` from a fixed seed. CI regenerates all outputs
and fails if a text output changes; for the Office files it compares the unzipped contents,
because compressed bytes can differ between zlib builds while the content does not.

The pull-request CI additionally runs the Python test and coverage suite, compares the
browser JavaScript engine with the Python reference vectors, recalculates the workbook in
LibreOffice and checks every formula against the pipeline, and runs Playwright end-to-end
tests against synthetic payroll fixtures. CodeQL analyses the Python, JavaScript and workflow
code. These checks validate implementation consistency; they do not replace legal review of
a real employer's reporting choices or source data.

## Interpreting the Article 10 remediation fields

The screen keeps the legal screening result separate from the cost estimate:

- `remedy_basis = hourly`: the hourly gap itself reaches the threshold; `remedy_cost` is an upper-bound annual estimate before any objective, gender-neutral justification is accepted.
- `remedy_basis = annual_only`: the annual gap reaches the threshold but the hourly gap does not. The category remains flagged; the tool does not invent an hourly pay increase or report a zero-cost remedy. Review contractual hours, part-year service and pay composition before estimating any adjustment.
- `remedy_basis = none`: no Article 10 flag is raised, or a comparison cannot be made because only one sex is represented.
- Small-cell cost figures are withheld in the report, workbook and board-facing outputs. The employer must apply the applicable disclosure rules before sharing underlying category figures.

The three downstream remedy scenarios (close the gap, bring it under the line, and equalise pay role by role) are calculated only for categories with a priced hourly-gap basis. They are not generated for annual-only flags or small-cell categories.

A priced hourly-gap estimate is not a finding of unlawful discrimination and is not an instruction to raise pay automatically. The employer must assess objective, gender-neutral explanations and determine the appropriate remedy with the required process.
