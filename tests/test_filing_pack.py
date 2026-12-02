"""The Article 9 filing pack: the right measure for each law, checks that pass, small categories withheld."""
import csv

import pandas as pd
import pytest

import filing_pack as F
from config import ENTITIES, MIN_CELL, ROOT
from workers import load_workers


@pytest.fixture(scope="module")
def workers():
    return load_workers()


def test_one_file_per_employer_on_its_law_s_measure():
    for c in ENTITIES:
        rows = list(csv.DictReader((F.OUT / f"article9_{c.lower()}.csv").open(encoding="utf-8")))
        assert {r["measure"] for r in rows} == {"national" if c == "IT" else "directive"}
        items = {r["item"] for r in rows}
        assert {"a", "b", "c", "d", "e", "f", "g"} <= items, c


def test_the_pack_matches_the_report_s_items():
    # The filing file and the report compute the same item (a) on the same measure.
    rows = {r["code"]: r for r in csv.DictReader((F.OUT / "article9_es.csv").open(encoding="utf-8"))}
    report = (ROOT / "reports" / "readiness_report.md").read_text(encoding="utf-8")
    assert f"{float(rows['a_mean_gap_hourly']['value']) * 100:.1f}%" in report


def test_every_check_passes_on_the_demo_data(workers):
    for c in ENTITIES:
        failed = [name for name, ok, _detail in F.checks(workers, c) if not ok]
        assert failed == [], (c, failed)


def test_small_categories_are_withheld_from_the_notices(workers):
    for c, name in (("IT", "notice_it.md"), ("ES", "notice_es_template.md")):
        text = (F.OUT / name).read_text(encoding="utf-8")
        e = workers[workers["country"] == c]
        counts = e.groupby(["category", "gender"]).size().unstack(fill_value=0)
        for cat, r in counts.iterrows():
            line = next(line for line in text.splitlines() if line.startswith(f"| {cat} |"))
            hidden = r.get("F", 0) < MIN_CELL or r.get("M", 0) < MIN_CELL
            assert ("n.d." in line or "n/a" in line) == hidden, (c, cat)


def test_no_country_without_an_act_is_given_a_national_deadline():
    status = pd.read_csv(ROOT / "data" / "transposition.csv").set_index("country")["status"]
    assert set(F.NATIONAL) <= set(status[status == "Transposed"].index)
