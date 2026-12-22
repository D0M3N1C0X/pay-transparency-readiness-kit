"""The split of a gap into role, named criteria and the rest: it adds up, matches certainty.py's where both apply,
and says when it cannot answer."""
import numpy as np
import pandas as pd
import pytest

import certainty
import explain
import obligations
import remedies
from article10 import STATUS_FLAG, screen
from config import BANDS, ENTITIES, MIN_CELL, PAYROLL_EXTRACT
from workers import derive, load_workers


@pytest.fixture(scope="module")
def w():
    x = load_workers()
    x["part_time"] = (x["weekly_hours"] < x["weekly_hours"].max()).astype(float)
    return x


def group(n, role, sex, pay, rng):
    return pd.DataFrame({"role": role, "gender": sex, "hourly_total": pay * np.exp(rng.normal(0, 0.02, n))})


def test_the_parts_add_up_to_the_gap(w):
    for _, _, g in certainty._cells(w):
        e = explain.explain(g, ["performance_rating"], ["part_time"])
        if e["status"] == "ok" and e["scaled"]:
            assert e["role"] + e["criteria"] + e["unexplained"] == pytest.approx(e["gap"], abs=1e-9)
            assert e["low"] < e["unexplained"] < e["high"]


def test_matches_the_reports_decomposition(w):
    compared = 0
    for _, _, g in certainty._cells(w):
        e, d = explain.explain(g, ["performance_rating"], ["part_time"]), certainty.decompose(g)
        if e["status"] == "ok" and e["scaled"] and not d["rank_deficient"]:
            assert e["unexplained"] == pytest.approx(d["within_role"], abs=1e-9)
            assert e["low"] == pytest.approx(d["within_low"], abs=1e-9)
            compared += 1
    assert compared >= 20


def test_a_gap_made_only_of_roles_is_explained():
    rng = np.random.default_rng(1)
    g = pd.concat([group(40, "A", "F", 10, rng), group(10, "A", "M", 10, rng), group(10, "B", "F", 20, rng),
                   group(40, "B", "M", 20, rng)], ignore_index=True)
    e = explain.explain(g)
    assert e["gap"] > 0.2
    assert e["low"] < 0 < e["high"]
    assert abs(e["unexplained"]) < 0.02


def test_a_gap_inside_the_same_role_is_unexplained():
    rng = np.random.default_rng(2)
    e = explain.explain(pd.concat([group(40, "A", "F", 9, rng), group(40, "A", "M", 10, rng)], ignore_index=True))
    assert e["unexplained"] == pytest.approx(e["gap"], abs=1e-9)
    assert e["low"] > 0.05


def test_roles_held_by_one_sex_cannot_be_separated():
    rng = np.random.default_rng(3)
    e = explain.explain(pd.concat([group(30, "A", "F", 10, rng), group(30, "B", "M", 12, rng)], ignore_index=True))
    assert e["status"] == "not_separable" and e["unexplained"] is None and e["gap"] > 0


def test_small_groups_are_withheld():
    rng = np.random.default_rng(4)
    g = pd.concat([group(MIN_CELL - 1, "A", "F", 9, rng), group(30, "A", "M", 10, rng)], ignore_index=True)
    e = explain.explain(g)
    assert e["status"] == "small_cell" and e["gap"] is None


def test_a_plan_does_what_each_remedy_promises(w):
    s = screen(w, list(ENTITIES), [b for _, b in BANDS])
    priced = remedies.options(w, s).set_index(["country", "category"])
    for choice, cost in (("full", "cost_full"), ("line", "cost_to_line"), ("role", "cost_same_role")):
        done = remedies.apply_plan(w, {k: choice for k in priced.index})
        for r in done["rows"]:
            assert r["cost"] == pytest.approx(priced.loc[(r["country"], r["category"]), cost])
        assert done["cost"] == pytest.approx(priced[cost].sum())
        x = pd.read_csv(PAYROLL_EXTRACT)
        x["base_pay"] = x["base_pay"] + done["raises"].to_numpy()
        after = screen(derive(x), list(ENTITIES), [b for _, b in BANDS]).set_index(["country", "category"])
        if choice == "full":
            assert after.loc[priced.index, "gap_hourly"].abs().max() < 1e-9
        if choice == "line":
            assert (after.loc[priced.index, "status"] != STATUS_FLAG).all()







def test_spain_reports_from_fifty_workers():
    assert obligations.size_band(60, "ES")[2].year == 2031
    assert obligations.size_band(60, "IT")[2] is None
    assert obligations.size_band(49, "ES")[2] is None
