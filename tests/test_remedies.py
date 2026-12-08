"""Remedies priced three ways and pay ranges for job adverts: each remedy does what it says, the cheapest one lands
on its target, and the report, playbook and brief quote the module."""
import pytest

import article10
import build_report as B
import remedies
from config import DELIVERABLES, JPA_THRESHOLD, MIN_CELL, REPORTS, ROOT
from workers import load_workers


@pytest.fixture(scope="module")
def setup():
    w = load_workers()
    cats = B.facts(w)["cats"]
    return w, cats, remedies.options(w, cats), remedies.pay_ranges(w)


def test_options_cover_every_comparable_flag(setup):
    _, cats, o, _ = setup
    comparable = cats[(cats["status"] == article10.STATUS_FLAG)
                      & (cats["small_cell"] == 0)
                      & (cats["remedy_basis"] == "hourly")]
    assert len(o) == len(comparable) > 0
    assert o["cost_full"].tolist() == pytest.approx(comparable["remedy_cost"].tolist())


def test_under_the_line_is_cheaper_than_closing_and_lands_on_target(setup):
    w, _, o, _ = setup
    assert (o["cost_to_line"] <= o["cost_full"] + 1e-6).all()
    for x in o.itertuples():
        g = w[(w["country"] == x.country) & (w["category"] == x.category)]
        low = g[g["gender"] == x.lower_paid]
        high = g[g["gender"] != x.lower_paid]
        d = x.cost_to_line / low["annual_hours"].sum()            # the uniform hourly uplift
        h = 1 - (low["hourly_total"] + d).mean() / high["hourly_total"].mean()
        a = 1 - (low["total_pay"] + d * low["annual_hours"]).mean() / high["total_pay"].mean()
        assert max(h, a) == pytest.approx(remedies.TARGET_GAP, abs=1e-9)


def test_role_by_role_lifts_only_people_below_the_other_sex_in_their_role(setup):
    _, _, o, _ = setup
    assert (o["workers_lifted_same_role"] <= o["workers_lifted_full"]).all()
    assert (o["still_flagged_after_same_role"] == (o["gap_after_same_role"] >= JPA_THRESHOLD)).all()


def test_pay_ranges(setup):
    w, _, _, r = setup
    assert (r["incumbents"] >= MIN_CELL).all()
    assert (r["range_min"] < r["range_max"]).all()
    x = r.iloc[0]
    g = w[(w["country"] == x["country"]) & (w["role"] == x["role"])]
    lo = g["base_pay"].median() * (1 - remedies.RANGE_SPREAD)
    assert x["below_min"] == (g["base_pay"] < lo).sum()
    assert x["cost_to_min"] == pytest.approx((lo - g.loc[g["base_pay"] < lo, "base_pay"]).sum())


def test_documents_quote_the_module(setup):
    _, _, o, r = setup
    rs = remedies.range_summary(r)
    cleared = int((o["still_flagged_after_same_role"] == 0).sum())
    md = (REPORTS / "readiness_report.md").read_text(encoding="utf-8")
    pb = (ROOT / "docs" / "playbook.md").read_text(encoding="utf-8")
    brief = (DELIVERABLES / "brief.html").read_text(encoding="utf-8")
    m = lambda x: f"€{x / 1e6:.1f}"
    assert f"clears {cleared} of the {len(o)} categories" in md
    assert f"{rs['below']} people ({rs['below'] / rs['incumbents'] * 100:.1f}%)" in md
    for doc in (pb, brief):
        assert f"{rs['below']}" in doc and f"{rs['women_share_below'] * 100:.0f}%" in doc
    assert f"Role by role clears {cleared} of {len(o)} categories for {m(o['cost_same_role'].sum())}M" in pb
    assert f"Under the line costs {m(o['cost_to_line'].sum())}M" in pb
    assert f"At most {m(o['cost_full'].sum())}M a year" in pb
