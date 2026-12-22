"""
The whole kit in one command:

    python src/run_all.py

payroll extract and reference year -> job evaluation -> Article 9 and 10 -> report and figures -> Excel model
-> board deck -> Tableau extracts. Deterministic: the same inputs give the same outputs.
"""
import time

import article7
import build_brief
import build_catalogue
import build_deck
import build_extract
import build_period
import build_report
import build_tableau
import build_web
import build_workbook
import filing_pack
import report_html
from workers import load_workers


def main() -> None:
    start = time.perf_counter()
    build_extract.main()
    build_period.main()
    workers = load_workers()
    build_report.write(workers)
    report_html.build()
    build_brief.build()
    print("report -> reports/readiness_report.md, reports/index.html, reports/figures/")
    model = build_workbook.build(workers)
    print(f"workbook -> deliverables/pay_transparency_model.xlsx ({len(model.checks)} reconciliation checks)")
    build_deck.build(workers)
    print("deck -> deliverables/board_briefing.pptx")
    build_tableau.write(workers)
    print("tableau -> tableau/*.csv")
    filing_pack.write(workers)
    print("filing pack -> deliverables/filing/ (Article 9 files, checklist, notices)")
    article7.write_examples(workers)
    print("article 7 reply -> docs/article7-response.md; register -> reports/justification_register.csv")
    build_catalogue.write()
    print("catalogue -> docs/catalogue.md")
    build_web.write_inputs()
    build_web.write_benchmark()
    print(f"tool -> web/inputs.json; {build_web.write_vectors()} + {build_web.write_analysis_vectors()} "
          "cases for the JavaScript checks")
    print(f"done in {time.perf_counter() - start:.1f}s")


if __name__ == "__main__":
    main()
