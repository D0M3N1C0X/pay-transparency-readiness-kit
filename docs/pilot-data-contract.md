# Data contract for the Italian pilot

[Italiano](pilot-data-contract-it.md)

## Purpose

This layout serves a first pay analysis for a single Italian employer. It is not an official filing format, nor a certification of compliance. The pilot uses amounts actually paid between 1 January and 31 December of the chosen year; for an annualised simulation, use demonstration data only.

Directive (EU) 2023/970 defines the pay level as gross annual pay and the corresponding gross hourly pay. The hourly calculation in this version is a technical choice, to be validated with HR and a labour consultant before any legal use: [EUR-Lex, Article 3 and recital 22](https://eur-lex.europa.eu/legal-content/EN/TXT/?uri=CELEX:32023L0970).

## Minimum format

Use an Excel (.xlsx) or CSV file, one row per worker and no total rows. The import happens in the browser page. For the pilot, include the separate annual gross total if you can, so the reconciliation check can run.

| Field | Required | Content |
|---|---:|---|
| worker_id | yes | A random identifier, unique in the file, such as W0001. No name, company employee number, tax code or email. |
| gender | yes | A code agreed with HR and checked on the mapping screen. This version compares only codes mapped as woman or man; other values stay out of the comparisons but count in the number of workers. |
| base_pay | yes | Gross base pay actually paid over the whole calendar year chosen, in the employer's currency. In actual-payments mode, do not enter contractual annual salary or a monthly amount to be multiplied. |
| payroll_total | recommended for the pilot | The annual gross total actually paid to the person in the chosen year, supplied separately by the payroll system. It must cover the same period and items as base_pay and the components. The check is diagnostic and does not certify that pay is legally complete. |
| annual_hours | yes for actual payments | Total contractual hours per worker in the chosen calendar year, consistent with the period paid. |
| weekly_hours | no | An optional weekly average, for context. It does not enter the calculation when annual_hours is present and is not compared with the annual total automatically. |
| category or role | at least one | A category of equal value already verified, or a role to use in the exploratory grid. In Italy, start from the classification of the applicable CCNL. |
| country | no | The employer's country code; for this pilot, IT. If absent, choose the country in the settings. |
| pay components | if any | One numeric column per component, with the gross amounts actually paid in the same year as base_pay. Leave out employer costs. |
| pay code map | if there are components | An Excel or CSV file, one row per item, with `pay_code`, `column_header`, `description` and `classification`. `column_header` must match the header in the payroll export exactly. |

Money and hours must be numeric. An Italian pilot file must use EUR. payroll_total is one separate column with each person's annual gross pay actually paid; do not repeat a company total on every row. The check compares payroll_total with base_pay plus all the selected components, with a tolerance of the currency's smallest unit (one cent for EUR). Differences do not block the analysis: clear them with HR before interpreting the results. Reconciliation is available only for actual payments of a completed calendar year; it does not apply to annualised simulations.

Store every `pay_code` as text, to keep any leading zeros. The map must carry the exact header of the matching column in the export, a description and a classification: `fixed_continuing`, `variable` or `one_off`. Codes and headers must be unique; the mapped column must exist in the export and hold numeric amounts. The [CSV template](../web/template_pay_code_map.csv) uses these column names. The page imports the map locally and prefills the components and the fixed-and-continuing selection; the downloaded Excel includes a sheet with the map used. Variable and one-off components stay in total pay; only fixed and continuing ones enter the specific Italian measure. HR or Compensation must confirm codes and classifications: the import does not certify the legal nature of an item.

## The limit of the hourly denominator

In actual-payments mode the page requires annual_hours and uses each worker's total mapped contractual hours as the denominator of the hourly figure. If both are supplied, the calculation uses annual_hours; weekly_hours is optional context only and is not compared with the annual total automatically. Check with HR that the hours cover the same period as the amounts paid, including any hires, leavers, unpaid periods or changes in working time. The national definition and the legal use of the denominator still need a specialist's review.

The role evaluation grid is exploratory: scores do not establish legal categories automatically. For the pilot, use a category supplied and approved by the company; in Italy, check the applicable CCNL grade.

## Leave out

Do not include names, real employee numbers, tax codes, addresses, emails, IBANs, dates of birth, diagnoses, medical absences, individual evaluations, performance ratings, managers' notes, survey results or data the comparison does not need.

A pseudonymous identifier is still personal data if the company can trace it to a person. Before using real data, the client must approve the purpose, legal basis, access, privacy notice, retention and the need for a DPIA with its DPO or privacy adviser.

## Local processing and closing the session

- The page reads the files with the browser's File API; it does not send the payroll file to the server.
- Rows, role scores, justifications, the pay code map and the mappings stay in the page's memory until cleared or reloaded.
- The language choice is the only thing saved in localStorage.
- The button that clears the file and the working data resets the session's data and settings. Close the tab when you finish.
- The report does not carry the file's original name. The downloaded Excel is still a confidential company document: keep it only in an authorised place and delete working copies under the client's rules.

## Checks before importing

1. Confirm the employer, the year and the currency with HR or Compensation.
2. Check that base_pay and every component are sums actually paid between 1 January and 31 December of the same year.
3. Remove direct identifiers and unrelated columns.
4. Check that worker_id is unique and that each person appears once.
5. Check gender codes, pay codes, classifications, negative or unusual amounts and annual hours; treat any weekly average as context.
6. Check the separate gross total against base_pay and the included components; clear every difference beyond the tolerance with HR or Compensation.
7. Confirm the categories with HR and the workers' representatives; in Italy, start from the CCNL.
8. Reconcile a sample of rows and the aggregate totals with the source export before discussing the results.

Do not upload the real file to GitHub, issues, pull requests, email or support tools. Share only synthetic data or approved aggregates.
