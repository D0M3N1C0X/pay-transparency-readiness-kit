# Data

All synthetic. No real person's pay is in this repository.

## Where it comes from

| File | Made by | What it is |
|---|---|---|
| `source/employees.csv` | copied from [hr-people-analytics](https://github.com/D0M3N1C0X/hr-people-analytics) at commit `201495b` | The 4,000-employee organisation analysed there, seed 42. SHA-256 `3727232…7da79c`, pinned in `src/config.py` and checked on every build. |
| `payroll_extract.csv` | `src/build_extract.py`, seed 2026 | The payroll extract a client would send: the 3,443 workers active on 30 June 2026, with four pay components added. |
| `payroll_reference_year.csv` | `src/build_period.py`, seed 2026 + 1 for the leavers | Pay actually paid from 1 July 2025 to 30 June 2026 to the 4,000 workers employed in it, leavers and joiners included, in the browser tool's actual-pay layout. |
| `eurostat_gpg.csv` | `src/fetch_eurostat.py` from Eurostat [earn_gr_gpgr2](https://ec.europa.eu/eurostat/databrowser/view/earn_gr_gpgr2/default/table) | The official unadjusted gender pay gap, 2018 onwards, for the EU and the four countries: the business economy and sections J, M and N. Real data, read on the date in the file. |
| `job_evaluation.csv` | written by hand | The scored role grid: 36 roles × the four Article 4(4) criteria, with a rationale per role. |
| `transposition.csv` | written by hand from the sources in [docs/verification.md](../docs/verification.md) | National status, rechecked on the date in `checked_on` (29 December 2026). |
| `readiness_checklist.csv` | written by hand | Fourteen obligations from Articles 4 to 12, with illustrative statuses. |

Reusing the organisation from hr-people-analytics is deliberate: that project found a 15.4% gap
in base salary and said a real Article 9 report would also need bonuses and allowances. This
kit adds them, and its test suite checks that the base-pay gap still comes out at 15.4%.

## `payroll_extract.csv`, one row per worker

| Column | Description |
|---|---|
| `worker_id` | `W00001` format; the same number as `employee_id` in the source |
| `entity`, `country`, `site` | Employer (one per Member State) and location |
| `department`, `job_level`, `role` | Function, level L1-L6, and the two combined, which keys into the job evaluation |
| `gender` | `F` / `M`, as the Directive reports women and men |
| `contract_type`, `work_model` | Permanent or fixed-term; on-site, hybrid or remote |
| `fte`, `weekly_hours` | 1.0 → 40 hours, 0.8 → 32 hours |
| `performance_rating` | 1-5, drives the bonus payout |
| `base_pay` | Annual gross base pay actually due: the source's full-time salary × FTE, EUR |
| `bonus` | Annual bonus, EUR (variable) |
| `commission` | Annual sales commission, EUR (variable) |
| `shift_allowance` | Annual shift allowance, EUR (complementary) |
| `car_allowance` | Annual car allowance, EUR (complementary) |

Every amount is in EUR, the Polish entity included; a real Polish extract would be in PLN.

## `payroll_reference_year.csv`, one row per worker paid in the period

The statutory report covers pay paid over the previous calendar year. hr-people-analytics records exits from
1 July 2025 to its 30 June 2026 snapshot, so the twelve months to the snapshot are the only full year these data
can show. Each worker's current pay rate is applied to the whole period: the source has no pay history.

| Column | Description |
|---|---|
| `worker_id`, `country`, `role`, `gender` | As in `payroll_extract.csv` |
| `weekly_hours` | Contractual weekly hours, context only |
| `annual_hours` | Contractual hours in the period: weekly hours × 52 × the share of the period employed. The denominator of hourly pay |
| `base_pay`, `commission`, `shift_allowance`, `car_allowance` | The annual rate × the share of the period employed, EUR, rounded to the euro |
| `bonus` | The 2025 bonus, paid on 31 March 2026 to workers employed that day, pro rata to their days of service in 2025, rounded to €10 |
| `payroll_total` | Everything paid in the period: base pay plus the four components |
| `period_status` | `whole period`, `joined`, `left` or `joined and left` |

The 3,443 workers of the snapshot keep their rates from `payroll_extract.csv`; the 557 leavers get theirs from the
same rules with a random stream of their own (seed + 1), so the snapshot extract does not change.

## `eurostat_gpg.csv`, one row per country, activity and year

Real, published figures: the only file here that is not synthetic.

| Column | Description |
|---|---|
| `geo` | `EU27_2020`, `IT`, `PL`, `DE`, `ES` |
| `nace_r2` | `B-S_X_O` (industry, construction and services except public administration), `J`, `M` or `N` |
| `year` | Reference year; the structure of earnings survey is four-yearly and the years between are national estimates |
| `gap_pct` | Unadjusted gender pay gap, % of men's mean gross hourly earnings |
| `flag` | Eurostat's status flag: `p` provisional, `b` break in series, empty otherwise |
| `dataset_updated` | When Eurostat last updated the dataset |
| `read_on` | When this file was fetched |

## `benchmark/`, Eurostat figures for the browser tool

Five files copied from where-pay-transparency-bites and pinned by checksum; what each holds and how to refresh them
is in [benchmark/SOURCES.md](benchmark/SOURCES.md).

## `job_evaluation.csv`, one row per role

The four Article 4(4) criteria, scored 1 to 5; the weights and the point bands that turn scores into
categories of workers are in `src/config.py`.

| Column | Description |
|---|---|
| `skills` | Knowledge, qualifications and problem solving the role needs, 1-5 |
| `effort` | Physical, mental and emotional effort, 1-5 (2-4 used) |
| `responsibility` | For people, money, outcomes and data, 1-5 |
| `working_conditions` | Physical environment, hours and strain, 1-5 (1-4 used) |
| `rationale` | Why the role scores as it does, in one line, so a reviewer can challenge it |

## `transposition.csv`, one row per Member State

| Column | Description |
|---|---|
| `status` | `Transposed`, `Partly transposed`, `Draft` or `Not transposed` |
| `instrument` | The act, or the draft, with its date |
| `reporting` | What national law says on thresholds, frequency and first deadlines |
| `notes` | What else matters for the employer, with open points marked [to verify] |
| `sources` | Where each statement comes from; the full register is in [docs/verification.md](../docs/verification.md) |
| `checked_on` | The date the sources were read |

## `readiness_checklist.csv`, one row per obligation

| Column | Description |
|---|---|
| `ref` | `R01`-`R14` |
| `article` | The Directive's article the obligation comes from |
| `requirement` | What the employer has to be able to do |
| `evidence` | What would show it is in place |
| `status` | `Ready`, `Partial` or `Gap`: illustrative, as the organisation is synthetic |
| `owner` | The function that would own it |
| `note` | What is missing, or what is assumed |

## How the components are generated

| Component | Rule | Parameters |
|---|---|---|
| Bonus | base pay × target by level × payout by rating × noise (sd 6%), rounded to €10 | target 0% at L1-L2, 5% L3, 8% L4, 12% L5, 20% L6; payout 0 / 0.5 / 1 / 1.25 / 1.5 for ratings 1-5 |
| Commission | Sales only: base pay × 15% × territory potential × noise (sd 10%) | potential drawn around 1.0 for men and **0.82 for women** (sd 0.18, clipped to 0.3-1.8) |
| Shift allowance | on-site Operations and Customer Service staff at L1-L3: monthly amount × 12 × FTE | €110 IT, €70 PL, €150 DE, €100 ES |
| Car allowance | L5-L6 | €6,000 IT, €4,200 PL, €7,200 DE, €5,400 ES a year |

Each worker gets three random draws whatever their role, so changing one rule never shifts the
random numbers of anyone else.

## What is planted, stated openly

| Mechanism | Where it comes from | What should find it |
|---|---|---|
| Vertical segregation: women 57% of L1, 30% of L6 | inherited from hr-people-analytics | quartile bands, item (f) |
| A small residual base-pay effect within level and country | inherited | category gaps driven by base pay |
| **Lower-potential territories for women in Sales** | added here | components gap (b), commission as a share of base pay, category gaps driven by components |
| Eligibility for bonus and car allowance rises with level | added here | the share receiving components, item (e) |
| Part-time work at random (about 8% of workers), unrelated to sex | inherited | hourly and annual gaps differing by category |

`src/build_extract.py` can rebuild the extract without the residual and the territory effect, from the same
random draws (`build(planted=False)`); `src/certainty.py` uses that rebuilt payroll as the ground truth the screen
is scored against (report section 6).

The territory effect is the one an Article 10 assessment exists to surface: a commission rule
that is identical for everyone and still pays women less, through how the territories are
assigned.
