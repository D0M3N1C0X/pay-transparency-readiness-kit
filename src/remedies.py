"""
What to do about a flagged category, and what the pay range in a job advert commits the employer to.

**Three remedies, priced.** Section 4 gives one cost for each flagged category: the lower-paid sex's average hourly
pay lifted to the other's, an upper bound. A reward team weighs at least three options:

- **Close the gap outright**: the upper bound, for all hours of the lower-paid group.
- **Bring it under the line**: lift the lower-paid group's average only until the category's gap, hourly and annual,
  is TARGET_GAP. Cheaper, and it avoids the joint pay assessment. It does not make unequal pay for work of equal
  value lawful: the 5% line is the trigger for an assessment (Article 10(1)), not a safe harbour, and the principle
  of equal pay (Article 4) applies below it. The register still needs a justification for what remains.
- **Equal pay role by role**: lift each worker of the lower-paid sex to the other sex's average in the *same role*,
  where both sexes hold it. This is what an equal-pay review usually does first. The category's gap is then
  recomputed: if it stays at 5% or more, the gap is not about people in the same job being paid differently but about
  which roles inside a category of equal value each sex holds, and the answer is grading or pay structure, not
  individual raises.

**Pay ranges for job adverts.** Applicants must be told the initial pay or its range before the interview (Article
5(1)); Spain now requires the starting pay in the offer itself. The range an employer publishes is read by its own
staff too. For each role and employer, a range is drawn around the incumbents' median base pay (RANGE_SPREAD either
side, illustrative: a client sets ranges from its pay structure and the market). The module counts who is paid below
the minimum it would advertise, by sex, and what lifting them to it costs: the conversation a published range starts.
"""
import pandas as pd

import article10
from config import JPA_THRESHOLD, MIN_CELL

TARGET_GAP = 0.04       # under the 5% line with a margin: section 7 shows a category's gap moves with the year
RANGE_SPREAD = 0.15     # range = median base pay x (1 - spread) to x (1 + spread)


def _lower(g: pd.DataFrame, gap_hourly: float) -> tuple[pd.DataFrame, pd.DataFrame]:
    f, m = g[g["gender"] == "F"], g[g["gender"] == "M"]
    return (f, m) if gap_hourly > 0 else (m, f)


def _gaps(low_hourly: pd.Series, low_annual: pd.Series, high: pd.DataFrame) -> tuple[float, float]:
    """Gap of the lower-paid group against the other, hourly and annual, as a positive share of the higher pay."""
    h = 1 - low_hourly.mean() / high["hourly_total"].mean()
    a = 1 - low_annual.mean() / high["total_pay"].mean()
    return float(h), float(a)


def _to_line(low: pd.DataFrame, high: pd.DataFrame, target: float) -> float:
    """Annual cost of a uniform hourly uplift to every lower-paid worker until both gaps are at most `target`."""
    need_h = max(0.0, (1 - target) * high["hourly_total"].mean() - low["hourly_total"].mean())
    # a uniform hourly uplift d raises annual pay by d x hours: the annual mean rises by d x mean hours
    need_a = max(0.0, ((1 - target) * high["total_pay"].mean() - low["total_pay"].mean()) / low["annual_hours"].mean())
    return max(need_h, need_a) * float(low["annual_hours"].sum())


def _same_role(low: pd.DataFrame, high: pd.DataFrame) -> tuple[pd.Series, float]:
    """Each lower-paid worker lifted to the other sex's mean hourly pay in the same role, where it holds the role."""
    ref = high.groupby("role")["hourly_total"].mean()
    target = low["role"].map(ref)
    uplift = (target - low["hourly_total"]).clip(lower=0).fillna(0.0)
    return low["hourly_total"] + uplift, float((uplift * low["annual_hours"]).sum())


def options(w: pd.DataFrame, cats: pd.DataFrame) -> pd.DataFrame:
    """The three remedies for every flagged category with enough of both sexes to compare."""
    rows = []
    # A priced remedy is available only where the hourly gap itself reaches the threshold.
    # Annual-only flags remain in Article 10 reporting, but need an hours/pay-composition review first.
    flagged = cats[(cats["status"] == article10.STATUS_FLAG)
                   & (cats["small_cell"] == 0)
                   & (cats["remedy_basis"] == "hourly")]
    for r in flagged.itertuples():
        g = w[(w["country"] == r.country) & (w["category"] == r.category)]
        low, high = _lower(g, r.gap_hourly)
        hourly_after, cost_role = _same_role(low, high)
        annual_after = hourly_after * low["annual_hours"]
        gh, ga = _gaps(hourly_after, annual_after, high)
        rows.append({"country": r.country, "category": r.category, "lower_paid": low["gender"].iloc[0],
                     "workers_lifted_full": len(low), "gap_hourly": float(r.gap_hourly),
                     "gap_annual": float(r.gap_annual), "cost_full": float(r.remedy_cost),
                     "cost_to_line": _to_line(low, high, TARGET_GAP), "cost_same_role": cost_role,
                     "workers_lifted_same_role": int((hourly_after > low["hourly_total"] + 1e-9).sum()),
                     "gap_after_same_role": max(gh, ga),
                     "still_flagged_after_same_role": int(max(gh, ga) >= JPA_THRESHOLD)})
    return pd.DataFrame(rows)


def pay_ranges(w: pd.DataFrame, spread: float = RANGE_SPREAD) -> pd.DataFrame:
    """For each employer and role with at least MIN_CELL incumbents: the range it would advertise and who sits
    below its minimum, by sex, with the cost of lifting them to it."""
    rows = []
    for (c, role), g in w.groupby(["country", "role"], sort=True):
        if len(g) < MIN_CELL:
            continue
        mid = float(g["base_pay"].median())
        lo, hi = mid * (1 - spread), mid * (1 + spread)
        below = g[g["base_pay"] < lo]
        rows.append({"country": c, "role": role, "category": g["category"].iloc[0], "incumbents": len(g),
                     "women": int((g["gender"] == "F").sum()), "range_min": round(lo, -2), "range_max": round(hi, -2),
                     "below_min": len(below), "below_min_women": int((below["gender"] == "F").sum()),
                     "above_max": int((g["base_pay"] > hi).sum()),
                     "cost_to_min": float((lo - below["base_pay"]).sum())})
    return pd.DataFrame(rows)


def range_summary(r: pd.DataFrame) -> dict:
    women_share_all = r["women"].sum() / r["incumbents"].sum()
    below = r["below_min"].sum()
    return {"roles": len(r), "incumbents": int(r["incumbents"].sum()), "below": int(below),
            "below_women": int(r["below_min_women"].sum()), "above": int(r["above_max"].sum()),
            "women_share_all": float(women_share_all),
            "women_share_below": float(r["below_min_women"].sum() / below) if below else float("nan"),
            "cost": float(r["cost_to_min"].sum()),
            "roles_with_below": int((r["below_min"] > 0).sum())}


# ---- A plan: one remedy per category, applied to the payroll ----------------------------------------------------
CHOICES = ["none", "full", "line", "role"]


def apply_plan(w: pd.DataFrame, plan: dict[tuple[str, str], str], target: float = TARGET_GAP) -> dict:
    """
    The payroll after a plan: every raise added to base pay, then the screen and the seven items read again.

    `plan` maps (country, category) to a remedy: "full" and "line" raise every worker of the lower-paid sex by the
    same hourly amount, "role" lifts each to the other sex's average in the same role. A category missing from the
    plan, or with a gap too small or a group too small to price, stays as it is. Returns the raise of each worker a
    year (in the payroll's order), and per category the cost and how many are raised.
    """
    raises = pd.Series(0.0, index=w.index)
    rows = []
    for (c, cat), choice in plan.items():
        g = w[(w["country"] == c) & (w["category"] == cat)]
        f, m = g[g["gender"] == "F"], g[g["gender"] == "M"]
        if choice == "none" or min(len(f), len(m)) < MIN_CELL:
            continue
        low, high = _lower(g, float(1 - f["hourly_total"].mean() / m["hourly_total"].mean()))
        if choice == "role":
            after, _ = _same_role(low, high)
            uplift = after - low["hourly_total"]
        else:
            cost = _to_line(low, high, target) if choice == "line" else \
                float(high["hourly_total"].mean() - low["hourly_total"].mean()) * float(low["annual_hours"].sum())
            uplift = pd.Series(cost / float(low["annual_hours"].sum()), index=low.index)
        annual = uplift * low["annual_hours"]
        raises.loc[low.index] += annual
        rows.append({"country": c, "category": cat, "choice": choice, "cost": float(annual.sum()),
                     "raised": int((uplift > 1e-9).sum())})
    return {"raises": raises, "rows": rows, "cost": float(raises.sum())}
