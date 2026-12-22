"""
The date on which the rules were last checked, and what the project is not, wherever a reader could take a result
for an opinion: the README, the browser tool in both languages, the published report. When the register is rechecked,
move config.SOURCES_CHECKED and these tests say which text is still on the old date.
"""
import csv

import config as C

MONTHS_IT = ["gennaio", "febbraio", "marzo", "aprile", "maggio", "giugno", "luglio", "agosto", "settembre", "ottobre",
             "novembre", "dicembre"]
D = C.SOURCES_CHECKED
EN = f"{D.day} {D:%B %Y}"
IT = f"{D.day} {MONTHS_IT[D.month - 1]} {D.year}"


def read(path):
    return " ".join((C.ROOT / path).read_text(encoding="utf-8").replace("\n> ", "\n").split())


def test_the_date_is_the_registers():
    with (C.ROOT / "data" / "transposition.csv").open(encoding="utf-8") as f:
        assert max(r["checked_on"] for r in csv.DictReader(f)) == D.isoformat()
    assert f"rechecked on **{EN}**" in read("docs/verification.md")


def test_every_public_page_carries_the_date_and_the_notice():
    notice = f"last checked at the source on {EN}. Not a certification, and not legal advice."
    for page in ("web/text.js", "web/index.html", "reports/index.html"):
        assert notice in read(page), page
    assert f"ricontrollate alla fonte il {IT}. Non è una certificazione né un parere legale." in read("web/text.js")
    readme = read("README.md")
    assert "Not a certification, and not legal advice." in readme and f"rechecked on {EN}" in readme
