# Roadmap

What comes next, in order of value to an employer preparing its first report. Dates are intentions.

| # | What | Why it matters | What it needs | When |
|---|---|---|---|---|
| 1 | **Tableau Public dashboard** from the three files in `tableau/` | Leadership reads a dashboard, not a workbook | The build sheet in `tableau/README.md` | November 2026 |
| 2 | **Statutory-year mode**: done for the twelve months to the snapshot (report section 7); still to do, a calendar year once the source records one, with pay history instead of current rates | The real report covers the previous calendar year, not a snapshot | A pay history per worker | 2027 |
| 3 | **National variants** as Poland, Germany and Spain adopt their acts | Thresholds, dates and the bodies to report to differ by country | The final texts, read at the source and entered in `data/transposition.csv` | As each act is adopted |
| 4 | **A trial on a real payroll**: one employer runs the browser tool on its own export and reports what does not fit | No synthetic file has the oddities of a real one | An employer or payroll consultant willing to try; no data leaves their computer | Q1 2027 |
| 5 | **The register on Italy's measure**: price remedies for categories flagged only on livello retributivo | Today the browser tool prices the Directive's flags and says how many remain on Italy's | A second pass of `src/remedies.py` on fixed pay | Q1 2027 |
| 6 | **Pay ranges in job adverts** (Article 5): done, the tool hands its role grid to the [range builder](https://d0m3n1c0x.github.io/equal-value-pay-ranges/tool/) of equal-value-pay-ranges, step 3 of the [path](https://d0m3n1c0x.github.io/pay-transparency-readiness-kit/path/) | Recruitment transparency comes first in time | | December 2026 |

What has already changed is in the [CHANGELOG](../CHANGELOG.md).
