"""
Writes what the browser tool needs (web/inputs.json and two template files) and the cases its JavaScript is
checked against (tests/fixtures/js_vectors.json): the sample payroll and random variants of it, each with the
results computed here by pandas. tests/js/check_engine.mjs recomputes every case with web/engine.js and fails at
the first difference, so the page and the pipeline cannot drift apart.
"""
import hashlib
import json
import math
import random
from datetime import date

import pandas as pd

import article7
import article9
import article10
import explain
import obligations
import remedies
from config import (
    BANDS,
    BENCHMARK,
    BENCHMARK_COMMIT,
    BENCHMARK_REPO,
    BENCHMARK_SHA256,
    DRAFTS,
    ENTITIES,
    FACTOR_WEIGHTS,
    FACTORS,
    FIXED_COMPONENTS,
    FULL_TIME_WEEKLY_HOURS,
    JPA_THRESHOLD,
    MIN_CELL,
    NATIONAL_MEASURE,
    NATIONAL_SIZE_BANDS,
    PAYROLL_EXTRACT,
    PAYROLL_PERIOD,
    REMEDY_MONTHS,
    ROOT,
    SIZE_BANDS,
    WEEKS_PER_YEAR,
)
from workers import COMPONENTS, derive, load_job_evaluation

WEB = ROOT / "web"
VECTORS = ROOT / "tests" / "fixtures" / "js_vectors.json"
ANALYSIS = ROOT / "tests" / "fixtures" / "js_analysis.json"
# The columns the tool reads from a payroll file; the components are whichever pay columns the user ticks.
COLUMNS = ["worker_id", "country", "role", "gender", "weekly_hours", "base_pay", *COMPONENTS]
STATUS = {article10.STATUS_ONE_SEX: "one_sex", article10.STATUS_FLAG: "flag", article10.STATUS_OK: "ok"}


def cfg() -> dict:
    status = obligations.transposition().set_index("country")
    return {
        "full_time_weekly_hours": FULL_TIME_WEEKLY_HOURS, "weeks_per_year": WEEKS_PER_YEAR,
        "threshold": JPA_THRESHOLD, "min_cell": MIN_CELL, "remedy_months": REMEDY_MONTHS,
        "factors": FACTORS, "weights": FACTOR_WEIGHTS, "bands": [[floor, label] for floor, label in BANDS],
        "size_bands": [[floor, label, frequency, first.isoformat() if first else None]
                       for floor, label, frequency, first in SIZE_BANDS],
        "national_size_bands": {c: [[floor, label, frequency, first.isoformat() if first else None]
                                    for floor, label, frequency, first in bands]
                                for c, bands in NATIONAL_SIZE_BANDS.items()},
        "drafts": {c: {"dated": d["dated"].isoformat(), "first": [[floor, first.isoformat()] for floor, first in d["first"]]}
                   for c, d in DRAFTS.items()},
        "target_gap": remedies.TARGET_GAP, "answer_months": article7.ANSWER_MONTHS,
        "entities": ENTITIES, "components": COMPONENTS, "fixed_components": FIXED_COMPONENTS,
        "national": NATIONAL_MEASURE,
        "transposition": {c: {k: str(r[k]) for k in ("status", "instrument", "reporting", "notes", "checked_on")}
                          for c, r in status.iterrows()},
    }


def _steady(x: object) -> object:
    """Ten decimals: enough to check the browser against, and the same on every processor numpy runs on."""
    if isinstance(x, dict):
        return {k: _steady(v) for k, v in x.items()}
    if isinstance(x, list):
        return [_steady(v) for v in x]
    if isinstance(x, float):
        return round(float(x), 10) + 0.0
    return x


def _clean(x: object) -> object:
    """NaN is not JSON: it becomes null, and the JavaScript check reads null as 'no value'."""
    if isinstance(x, float) and math.isnan(x):
        return None
    if isinstance(x, dict):
        return {k: _clean(v) for k, v in x.items()}
    if isinstance(x, list):
        return [_clean(v) for v in x]
    return x


def write_inputs() -> None:
    WEB.mkdir(exist_ok=True)
    (WEB / "inputs.json").write_text(json.dumps(cfg(), indent=1, ensure_ascii=False) + "\n", encoding="utf-8")
    extract = pd.read_csv(PAYROLL_EXTRACT)
    template = extract[COLUMNS].head(3).copy()
    template.insert(
        template.columns.get_loc("weekly_hours") + 1,
        "annual_hours",
        template["weekly_hours"] * WEEKS_PER_YEAR,
    )
    template.insert(
        template.columns.get_loc("base_pay") + 1,
        "payroll_total",
        template["base_pay"] + template[COMPONENTS].sum(axis=1),
    )
    template.to_csv(WEB / "template_payroll.csv", index=False)
    grid = load_job_evaluation()[["role", *FACTORS]]
    grid.head(3).to_csv(WEB / "template_job_evaluation.csv", index=False)


def expected(extract: pd.DataFrame) -> dict:
    """What the pipeline says for one payroll extract: the seven items per employer, the category screen and the
    reporting obligations."""
    w = derive(extract)
    countries = [c for c in ENTITIES if (w["country"] == c).any()]
    items = article9.by_entity(w, countries)
    screen = article10.screen(w, countries, [label for _, label in BANDS])
    screen["status"] = screen["status"].map(STATUS)
    nat_items = article9.national(w, countries)
    nat_screen = article10.national_screen(w, countries, [label for _, label in BANDS])
    if len(nat_screen):
        nat_screen["status"] = nat_screen["status"].map(STATUS)
    duties = obligations.by_entity(w)
    duties = duties[duties["country"].isin(countries)]
    return _clean({
        "items": {col: {k: float(v) for k, v in items[col].items()} for col in items.columns},
        "screen": screen[["country", "category", "women", "men", "gap_base", "gap_components", "gap_hourly",
                          "gap_annual", "small_cell", "status", "remedy_cost", "remedy_basis", "remedy_cost_status"]].to_dict("records"),
        "quartiles": w[["worker_id", "quartile"]].values.tolist(),
        "national_items": {col: {k: float(v) for k, v in nat_items[col].items()} for col in nat_items.columns},
        "national_screen": [] if nat_screen.empty else nat_screen[[
            "country", "category", "women", "men", "gap_hourly", "gap_annual", "small_cell", "status",
            "remedy_cost", "remedy_basis", "remedy_cost_status"]].to_dict("records"),
        "quartiles_fixed": w[["worker_id", "quartile_fixed"]].values.tolist(),
        "obligations": [{"country": r.country, "workers": int(r.workers), "size_band": r.size_band,
                         "first_report": r.first_report.isoformat() if r.first_report else None,
                         "remedy_by": r.remedy_by.isoformat() if r.remedy_by else None}
                        for r in duties.itertuples(index=False)],
    })


def write_vectors(n: int = 6, seed: int = 9) -> int:
    base = pd.read_csv(PAYROLL_EXTRACT)[COLUMNS]
    rng = random.Random(seed)
    cases = [{"rows": None, "patch": [], **expected(base)}]
    for k in range(n):
        rows = sorted(rng.sample(range(len(base)), rng.randint(300, 900)))
        if k == 0:                          # a small employer: size bands, small cells and one-sex categories
            spain = [i for i in rows if base.loc[i, "country"] == "ES"]
            rows = [i for i in rows if base.loc[i, "country"] != "ES"] + spain[:7]
            rows.sort()
        x = base.loc[rows].reset_index(drop=True)
        x[["weekly_hours", "base_pay", *COMPONENTS]] = x[["weekly_hours", "base_pay", *COMPONENTS]].astype(float)
        patch = []
        for _ in range(rng.randint(5, 25)):
            i, col = rng.randrange(len(x)), rng.choice(["base_pay", "bonus", "commission", "weekly_hours",
                                                        "shift_allowance", "car_allowance"])
            v = (rng.choice([20, 24, 30, 36]) if col == "weekly_hours"
                 else round(float(x.loc[i, col]) * rng.choice([0.5, 0.9, 1.07, 1.5]) + rng.choice([0, 0.5]), 2))
            x.loc[i, col] = v
            patch.append([i, col, v])
        cases.append({"rows": rows, "patch": patch, **expected(x)})
    # the Italian measure's edge cases: an employer without Italian workers, and an Italian entity of nine
    no_it = [i for i in range(len(base)) if base.loc[i, "country"] != "IT"][:400]
    nine_it = sorted([i for i in range(len(base)) if base.loc[i, "country"] == "IT"][:9]
                     + [i for i in range(len(base)) if base.loc[i, "country"] == "PL"][:200])
    for rows in (no_it, nine_it):
        cases.append({"rows": rows, "patch": [], **expected(base.loc[rows].reset_index(drop=True))})
    # The reference-year payroll, read as the page reads an actual-pay file: annual hours / 52 as weekly hours.
    period = pd.read_csv(PAYROLL_PERIOD)
    period["weekly_hours"] = period["annual_hours"] / WEEKS_PER_YEAR
    period = period[COLUMNS]
    cases.append({"rows": None, "data": period.to_dict("records"), "patch": [], **expected(period)})
    VECTORS.parent.mkdir(exist_ok=True)
    VECTORS.write_text(json.dumps({"cfg": cfg(), "grid": load_job_evaluation()[["role", *FACTORS]].to_dict("records"),
                                   "base": base.to_dict("records"), "cases": cases},
                                  ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
    return len(cases)


def analysis_case(extract: pd.DataFrame, plan_seed: int) -> dict:
    """What web/analysis.js must reproduce: the split of every gap, the remedies, a plan applied, Article 7 replies."""
    w = derive(extract)
    w["part_time"] = (w["weekly_hours"] < w.groupby("country")["weekly_hours"].transform("max")).astype(float)
    countries = [c for c in ENTITIES if (w["country"] == c).any()]
    screen = article10.screen(w, countries, [label for _, label in BANDS])
    splits = []
    for r in screen.itertuples():
        g = w[(w["country"] == r.country) & (w["category"] == r.category)]
        for categorical, numeric in (([], []), (["performance_rating"], ["part_time"])):
            splits.append({"country": r.country, "category": r.category, "categorical": categorical,
                           "numeric": numeric, **explain.explain(g, categorical, numeric)})
    for c in countries:
        splits.append({"country": c, "category": None, "categorical": ["performance_rating"], "numeric": ["part_time"],
                       **explain.explain(w[w["country"] == c], ["performance_rating"], ["part_time"])})
    rng = random.Random(plan_seed)
    priced = remedies.options(w, screen)
    plan = [[r.country, r.category, rng.choice(remedies.CHOICES)] for r in screen.itertuples()]
    applied = remedies.apply_plan(w, {(c, cat): choice for c, cat, choice in plan})
    after = extract.copy().reset_index(drop=True)
    after["base_pay"] = after["base_pay"] + applied["raises"].to_numpy()
    wa = derive(after)
    sa = article10.screen(wa, countries, [label for _, label in BANDS])
    sa["status"] = sa["status"].map(STATUS)
    received = date(2027, 7, 1)
    asked = [article7.answer(w, i, received) for i in sorted(rng.sample(list(w["worker_id"]), 12))]
    return _clean({
        "splits": splits, "options": priced.to_dict("records"), "plan": plan, "plan_rows": applied["rows"],
        "plan_cost": applied["cost"],
        "after": sa[["country", "category", "gap_hourly", "gap_annual", "status"]].to_dict("records"),
        "after_items": {c: float(article9.indicators(wa[wa["country"] == c])["a_mean_gap_hourly"]) for c in countries},
        "answers": [{k: (v.isoformat() if isinstance(v, date) else v) for k, v in a.items() if k != "employer"}
                    for a in asked],
    })


def write_analysis_vectors(n: int = 4, seed: int = 17) -> int:
    base = pd.read_csv(PAYROLL_EXTRACT)
    rng = random.Random(seed)
    cases = [{"rows": None, **analysis_case(base, seed)}]
    for k in range(n):
        rows = sorted(rng.sample(range(len(base)), rng.randint(250, 900)))
        cases.append({"rows": rows, **analysis_case(base.loc[rows].reset_index(drop=True), seed + k + 1)})
    ratings = base["performance_rating"].tolist()
    ANALYSIS.write_text(json.dumps({"ratings": ratings, "cases": _steady(cases)}, ensure_ascii=False,
                                   separators=(",", ":")) + "\n", encoding="utf-8")
    return len(cases)


def benchmark() -> dict:
    """What the page sets the employer's gap against: the published gap, the gap inside sectors, the gap in the
    employer's own sector and in large enterprises, per Member State, from where-pay-transparency-bites."""
    for name, digest in BENCHMARK_SHA256.items():
        actual = hashlib.sha256((BENCHMARK / name).read_bytes()).hexdigest()
        if actual != digest:
            raise ValueError(f"data/benchmark/{name} differs from the pinned copy ({actual})")
    read = lambda name: pd.read_csv(BENCHMARK / name, keep_default_na=False)  # noqa: E731
    names = read("names.csv")
    latest = read("gap_latest.csv").set_index("geo")
    inside = read("decomposition_sector_2022.csv").set_index("geo")
    sectors = read("gap_by_sector_latest.csv")
    size = read("gap_by_size_2022.csv")
    countries = {}
    for r in names[names["kind"] == "country"].itertuples(index=False):
        g = r.code
        row = {"name": r.name, "published": float(latest.loc[g, "latest_gap"]),
               "published_year": int(latest.loc[g, "latest_year"])}
        if g in inside.index and str(inside.loc[g, "usable"]).upper() == "TRUE":
            row["published_2022"] = round(float(inside.loc[g, "official"]), 1)
            row["inside_sectors_2022"] = round(float(inside.loc[g, "within"]), 1)
        s = sectors[sectors["geo"] == g]
        # Eurostat's flag u marks low reliability: such a figure is left out rather than set against an employer
        row["sectors"] = {x.nace: float(x.gap) for x in s.itertuples(index=False) if x.gap != "" and "u" not in x.flag}
        row["sector_year"] = int(s["year"].max()) if len(s) else None
        large = size[(size["geo"] == g) & (size["band"] == "250 or more")]
        if len(large):
            row["large_2022"] = round(float(large["gap"].iloc[0]), 1)
        countries[g] = row
    return {"source": f"{BENCHMARK_REPO}/tree/{BENCHMARK_COMMIT}", "eu": "EU27_2020", "countries": countries,
            "sections": {r.code: r.name for r in names[names["kind"] == "section"].itertuples(index=False)}}


def write_benchmark() -> None:
    (WEB / "benchmark.json").write_text(json.dumps(benchmark(), indent=1, ensure_ascii=False) + "\n", encoding="utf-8")


def main() -> None:
    write_inputs()
    write_benchmark()
    print(f"tool -> web/inputs.json; {write_vectors()} cases -> tests/fixtures/js_vectors.json; "
          f"{write_analysis_vectors()} -> js_analysis.json")


if __name__ == "__main__":
    main()
