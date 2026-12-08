# Playbook: the in-house year of pay transparency

For the head of reward, the HR business partner or the people analytics lead who owns pay transparency after the
first assessment. The [engagement playbook](engagement-playbook.md) is the consultant's six weeks; this is the
employer's twelve months, every year from the first report. The method behind each figure is in
[method.md](method.md), the legal sources in [verification.md](verification.md), the forms in
[templates/](../templates/).

## The year

| When | Step | Owner | Output |
|---|---|---|---|
| January | Close the reference year: pay actually paid 1 January-31 December, annual contractual hours, pay-code map | Payroll, reward | The extract, reconciled to the payroll ledger |
| February | Agree or confirm the job evaluation and categories with workers' representatives, before anyone sees pay figures | Reward, employee relations | Categories, signed |
| March | Run the screen; for every flagged category open an [evidence file](../templates/en/justification-evidence-file.md) | Reward, people analytics | Register rows with owners |
| April | Price the remedies three ways (report section 10); [decide](../templates/en/remediation-decision-memo.md) per category | HR director, finance | A remedy or a justification for each flag, with budget |
| May | Consult workers' representatives on the report and the method; management confirms accuracy | HR director, employee relations | The confirmed report |
| By 7 June | File the report (yearly from 250 workers) | HR director | Filing receipt; category gaps to all workers |
| By 7 December | Remedy or justify every flagged gap; otherwise a [joint pay assessment](../templates/en/joint-pay-assessment-plan.md) follows | HR director | Closed register, or the assessment under way |
| All year | Job adverts with a [pay range](../templates/en/job-advert-pay-range.md); information requests answered within two months | Talent acquisition, HR operations | Range in every advert; request log |

## Reading the results

| Result | What it means | Do |
|---|---|---|
| 12 of 28 categories at 5% or more | Each needs a justification or a remedy within six months of the report; annual-only flags need an hours/pay-composition review before pricing | Open an evidence file per category now, not after the report |
| None of the 12 is clear of the line once uncertainty is counted | A flag can come and go with a year's turnover | Budget for the close calls; do not argue a 5.1% flag down to 4.9% |
| Role by role clears 10 of 11 categories for €1.4M | The gap sits between people in the same role | Run an equal-pay review role by role; the register decides which differences are justified |
| One category stays flagged after role by role | The gap is which roles each sex holds inside a category of equal value | Look at grading and pay structure; individual raises will not reach it |
| Under the line costs €0.9M, the least | It avoids the assessment and leaves same-role differences | Choose it only where what remains is documented and justified |
| 351 people below the minimum their role would advertise, 56% of them women | A published range is read by staff first | Decide what happens to them before the first advert goes out |
| Sales commission 12.6% of base for women, 15.1% for men, same rules | Neutral rules, unequal allocation | Review territory and account allocation, not the commission rate |

## Questions leaders will ask

| Question | The answer the analysis supports |
|---|---|
| "When do we report?" | Every entity of 250 or more, every year, first by 7 June 2027, on 2026 pay. Remedies or justifications by 7 December 2027. |
| "What does it cost to fix?" | At most €1.8M a year for the priced hourly-gap flags; €1.4M to equalise pay role by role, which clears 10 of 11 comparable categories; €0.9M to bring those gaps just under the line, the weakest option. Annual-only flags remain flagged but are not priced until hours and pay composition are reviewed. |
| "Can we just get under 5%?" | It avoids the joint pay assessment. It does not make a same-role difference lawful: equal pay for work of equal value has no threshold. |
| "Can we keep the Sales scheme?" | The rules can stay; the allocation of territories that pays women less under them cannot, unless it rests on documented, gender-neutral criteria. |
| "Do we publish ranges now?" | After deciding what happens to the 351 people paid below the minimum their own role would advertise. |
| "What if Germany or Poland change the rules?" | The kit tracks each country's status with the date it was checked; the method follows the Directive where a country has not transposed. |

## Pitfalls

1. **Seeing the pay figures before agreeing the categories.** Categories chosen after the gaps are known will be
   read as chosen to hide them.
2. **Justifying after the fact.** A reason that was not already in use when the pay was set is a weak reason.
3. **Treating 5% as a safe harbour.** It triggers an assessment; it does not define equal pay.
4. **Remedying to 4.9%.** Next year's turnover moves the gap by more than a point.
5. **Publishing ranges before looking inward.** The first person to ask is often already on the payroll.
6. **Fixing the commission rate when the problem is allocation.** Same rules, different territories.
7. **Small cells in the published report.** Fewer than five of one sex: representatives and authorities only.
8. **A one-off project.** The report is yearly from 250 workers; keep the model, the map and the register.

## Adapting it to your organisation

- **Your payroll.** The [browser tool](https://d0m3n1c0x.github.io/pay-transparency-readiness-kit/tool/) runs the
  screen on the client's own file without uploading it; the [pilot data contract](pilot-data-contract.md) lists the
  fields.
- **Your settings.** `TARGET_GAP` and `RANGE_SPREAD` in `src/remedies.py`; the threshold, minimum cell and job
  evaluation weights in `src/config.py`.
- **Without code.** The Excel model recalculates every figure from the payroll sheet.
