"""
Render deliverables/brief.html to deliverables/brief.pdf (A4), and refuse if it runs past one page.

Run after rebuilding the brief. The refresh-outputs GitHub Actions workflow installs a pinned Playwright
version and Chromium, renders the PDF, and updates brief.pdf.sha256. Locally:

    pip install playwright==1.65.3
    python -m playwright install chromium
    python tools/render_brief.py
"""
import hashlib
import re
import sys
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
HTML = ROOT / "deliverables" / "brief.html"
PDF = ROOT / "deliverables" / "brief.pdf"


def pages(pdf: bytes) -> int:
    return len(re.findall(rb"/Type\s*/Page(?!s)", pdf))


def main() -> None:
    with sync_playwright() as p:
        b = p.chromium.launch()
        page = b.new_page()
        page.goto(HTML.as_uri())
        pdf = page.pdf(prefer_css_page_size=True, print_background=True)
        b.close()
    n = pages(pdf)
    if n != 1:
        sys.exit(f"brief.pdf would run to {n} pages; shorten deliverables/brief.html")
    PDF.write_bytes(pdf)
    PDF.with_suffix(".pdf.sha256").write_text(hashlib.sha256(HTML.read_bytes()).hexdigest() + "  brief.html\n")
    print(f"{PDF.relative_to(ROOT)}: 1 page, {len(pdf):,} bytes")


if __name__ == "__main__":
    main()
