"""The one-page brief: rendered from the current HTML, one page, rebuilt byte for byte, and quoting the report."""
import hashlib
import re

import build_brief
from config import DELIVERABLES, REPORTS

DELIV = DELIVERABLES


def test_pdf_was_rendered_from_the_current_brief():
    recorded = (DELIV / "brief.pdf.sha256").read_text().split()[0]
    assert recorded == hashlib.sha256((DELIV / "brief.html").read_bytes()).hexdigest(), (
        "deliverables/brief.html changed: run python tools/render_brief.py")


def test_pdf_is_one_page():
    pdf = (DELIV / "brief.pdf").read_bytes()
    assert len(re.findall(rb"/Type\s*/Page(?!s)", pdf)) == 1


def test_brief_is_rebuilt_byte_for_byte():
    before = (DELIV / "brief.html").read_text(encoding="utf-8")
    assert build_brief.build() == before


def test_brief_carries_the_report_figures():
    page = (DELIV / "brief.html").read_text(encoding="utf-8")
    md = (REPORTS / "readiness_report.md").read_text(encoding="utf-8")
    f = build_brief.figures()
    group = f"{100 * f['ind'].loc['a_mean_gap_hourly', 'Group']:.1f}%"
    flags = f"{len(f['flagged'])} of"
    for figure in (group, flags):
        assert figure in page and figure in md
    assert f"€{f['flagged']['remedy_cost'].sum() / 1e6:.1f}M" in page
