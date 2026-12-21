# Runbook for the Italian pilot

[Italiano](pilot-runbook-it.md)

## Purpose and limits

Validate with one employer the local import flow, the mapping of pay codes, the reconciliation with the annual gross total and how readable the report is. It is a preliminary product check, not legal advice or a certification of compliance.

Use synthetic data for technical trials. Real data stay on the company's authorised device: do not send them to the author, upload them to GitHub or paste them into issues, email or support tools.

## Roles to agree

| Role | Responsibility in the pilot |
|---|---|
| HR / Compensation | Defines the period, currency, components, pay codes and classifications; approves the categories of workers. |
| Payroll contact | Produces the export and confirms that hours and amounts cover the same calendar year. |
| The client's DPO / Privacy / Legal | Confirms the purpose, legal basis, privacy notice, access, retention and need for a DPIA before real data are used. |
| Pilot operator | Opens the page on the authorised device, runs the flow and deletes the temporary data at the end of the session. |

## Preparing the export

1. Agree the Italian employer, EUR and a completed calendar year.
2. Prepare one row per worker, without total rows. Use a random, unique ID that the author cannot trace to the person.
3. Export base_pay as the gross sum actually paid in the year; add payroll_total as a separate column with the annual gross pay from the payroll source.
4. Export annual_hours as each person's total contractual hours in the same year. weekly_hours can be added for context.
5. Keep one pay code per column. Prepare a one-to-one map with pay_code, a header identical to the export's, a description and HR's classification: fixed_continuing, variable or one_off.
6. Remove names, real employee numbers, tax codes, emails, IBANs, dates of birth and columns that are not needed. Do not export health data, notes, individual evaluations or survey results.
7. Use a category HR has already approved; in Italy, check the applicable CCNL grade. Do not use the exploratory grid as a legal classification.

Templates: [synthetic payroll export](../web/template_payroll.csv), [example pay code map](../web/template_pay_code_map.csv) and [data contract](pilot-data-contract.md). The templates' classifications are illustrative: the company must replace or confirm them.

## Guided session

1. Open the browser on the authorised device and try the synthetic files first. Check that the page shows no errors and that the report downloads.
2. Load the approved payroll export locally. Match the columns, gross total and annual hours included; settle ambiguous headers with an explicit choice.
3. If there is no map, download the prefilled draft from the app. It holds the exact numeric headers, not the pay values. Delete columns that are not pay, complete codes, descriptions and classifications with HR, then load the completed file.
4. Check that every included item is classified once and that the separate total covers base pay and the selected components. Do not treat unmapped components as if they were included.
5. Select actual payments and the right year, run the analysis and read the reconciliation summary. The check also covers people not compared by gender. Differences are diagnostic and do not block the report.
6. Read the detail by category. Groups that are small, or already protected by the pay-gap screen, stay hidden.
7. HR checks categories and aggregate results. Only after approval, download the Excel report; keep it as confidential company data.
8. Clear the file and the working data with the page's button, then reload or close the tab. Handle the downloaded file under the client's retention rules.

## Exit criteria

The pilot is ready for HR's assessment when:

- the file has one row per person, unique pseudonymous IDs and the agreed year and currency;
- hours, base pay, components and total cover the same period;
- pay items are mapped without duplicates and classified by HR;
- missing or invalid amounts are resolved or documented;
- every difference beyond the tolerance has an explanation HR or Compensation approved;
- the company has confirmed the categories and accepted that small groups are hidden;
- the client has decided who can access the export and when it is deleted.

In the pilot's minutes, record only the outcome, the total number of rows, aggregate reconciliation counts, problems solved and open actions. Do not note IDs, individual amounts or details from which someone's pay could be worked out.
