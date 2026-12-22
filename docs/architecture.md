# Architecture

One payroll extract in, five deliverables out, every figure computed twice; the browser tool computes the
assessment a third time, on any client's file. This page shows the flow, how the three engines are kept equal,
and how to run the kit on a real client's data.

## The flow

```mermaid
flowchart LR
    S["data/source/employees.csv<br>the hr-people-analytics organisation"] --> X["src/build_extract.py<br>adds components"]
    X --> E["data/payroll_extract.csv"]
    E --> W["src/workers.py<br>hourly pay, quartiles, categories"]
    J["data/job_evaluation.csv"] --> W
    W --> A9["src/article9.py<br>items (a)-(f)"]
    W --> A10["src/article10.py<br>categories and the screen"]
    W --> O["src/obligations.py<br>size bands, deadlines, readiness"]
    T["data/transposition.csv"] --> O
    A9 --> R["build_report.py<br>report"]
    A10 --> R
    O --> R
    A9 --> X2["build_workbook.py<br>Excel model with live formulas"]
    A9 --> D["build_deck.py<br>board briefing"]
    A9 --> TB["build_tableau.py<br>Tableau extracts"]
    A9 --> C["build_catalogue.py<br>catalogue"]
    A9 --> WB["build_web.py<br>tool inputs and test cases"]
    M["Client pay-code dictionary<br>column mapping and classes"] --> JS
    WB --> JS["web/engine.js<br>the same assessment in the browser"]
```

`python src/run_all.py` rebuilds everything in order. Settings a client would change (hours, thresholds, factor
weights, band limits) live in `src/config.py`.

## The browser tool

| File | Role |
|---|---|
| `web/app.js` | The page: files, columns, scores, the run, the results, navigation, the working file |
| `web/engine.js`, `web/analysis.js` | The calculations, twins of `src/` |
| `web/checks.js` | Every problem in a payroll file, in one pass |
| `web/ws/` | One module per station after the results: causes, remedies, decisions, documents |
| `web/workfile.js` | The working file: AES-256-GCM, key from the password by PBKDF2 (SHA-256, 600,000 rounds), all in the browser's WebCrypto |
| `web/docx.js` | Word documents without a library |
| `web/text.js`, `web/text-workspace.js` | Every text, in English and Italian |

## How the engines are kept equal

| Check | Where | What it guarantees |
|---|---|---|
| Excel against pandas | Reconciliation sheet, `src/check_workbook.py` | 582 figures equal in both engines: in pure Python with [excel-twin](https://github.com/D0M3N1C0X/excel-twin) in the tests, recalculated by LibreOffice in CI |
| Causes, remedies and Article 7 against pandas | `tests/js/check_analysis.mjs` | 5,580 values equal between `web/analysis.js` and `src/explain.py`, `src/remedies.py`, `src/article7.py` in five cases |
| File check, working file, Word documents | `tests/js/check_modules.mjs` | Each problem is found on its row; a wrong password or a changed byte refuses to open; text from a file stays text |
| Browser against pandas | `tests/js/check_engine.mjs` | 5,633 values equal on the sample employer, six random variants, two edge cases for the Italian measure (an employer without Italian workers, an Italian entity of nine) and the reference-year payroll read as an actual-pay file (a seven-worker employer, small and one-sex categories, every size band, changed pay and hours) |
| Rebuilt files | CI, `src/deterministic.py` | Rebuilding from scratch gives the same text outputs and workbooks with the same content |
| Known structure | `tests/test_pipeline.py`, `tests/test_articles.py` | The planted commission effect is there; the base-pay gap of the source organisation is reproduced; each Directive rule behaves as written |
| README figures | `tests/test_readme.py` | Every figure the README quotes is the one the code produces today |
| Documents | `tests/test_docs.py` | Every data column is documented; the catalogue is current |
| Style and types | CI, `ruff check .` | Rules in `pyproject.toml`; every function in `src/` declares what it returns |

## Running it on a real client

1. Replace `data/payroll_extract.csv` with the client's extract, in the same columns
   ([data/README.md](../data/README.md)); map each pay code to base pay or to one of the components.
2. Replace `data/job_evaluation.csv` with the client's scored roles, and set the bands in `src/config.py`.
3. Update `data/transposition.csv` from the sources in [verification.md](verification.md), with the date read.
4. Run `python src/run_all.py`, then `pytest`. Tests that assert the synthetic organisation's own figures will
   fail by design: replace them with the client's control totals from payroll.

Real data never goes into this repository: work in a private copy.

**Or, without Python:** open the [browser tool](https://d0m3n1c0x.github.io/pay-transparency-readiness-kit/tool/) on the client's computer and load the payroll export and pay-code dictionary there. It
reads both Excel/CSV files in the page and does not upload them. Actual-pay mode requires the year’s paid base and
component amounts plus each worker's annual contractual hours; the dictionary maps exact payroll headings and pre-fills component classes. Annualized amounts are explicitly simulations.
Files, column mappings, scores and decisions stay in page memory until cleared or reloaded; the language preference
is the only value in browser storage, beside an offline copy of the page's own files (`web/sw.js`). Known old app keys for scores, notes and mappings are cleared on page load. The downloaded workbook remains confidential; `docs/pilot-data-contract.md`
sets out the minimum input and the method limits. The page loads no script from another site and has no visit
counter; `tests/test_web.py` keeps that boundary.
