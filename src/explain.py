"""
Explained and unexplained: how much of a category's pay gap the employer's own criteria account for.

The Directive's 5% test reads the raw gap. The question that follows is whether "objective, gender-neutral criteria"
account for it (Article 10(1)(b)). explain() fits log pay on the role, on the criteria the employer names (a rating,
seniority, a contract type) and last on sex, and splits the raw gap into three parts that add up to it:

- **role**: women and men hold different roles inside the category;
- **criteria**: they differ on the criteria named;
- **unexplained**: what remains between women and men alike on all of them.

It is src/certainty.py's decomposition for any set of criteria, computed so that a browser can repeat it digit by
digit (web/analysis.js): columns enter one at a time through Gram-Schmidt and one that adds nothing is dropped, so the
answer never depends on how a library breaks a tie. Sex enters last. When it adds nothing, every role is held by one
sex only and the two parts cannot be told apart: the result says "not_separable" rather than print a number.

**Explained is not justified.** A rating or a role can carry the bias it seems to explain, and Article 4 asks for the
criterion itself to be gender-neutral. The split says what evidence to look for, not what the law will accept.
"""
import math

import numpy as np
import pandas as pd

from article9 import gap
from config import MIN_CELL

MIN_FREEDOM = 10        # below this many workers more than parameters, the split is noise
TOLERANCE = 1e-9        # a column whose remainder is smaller than this share of itself adds nothing
Z = 1.96                # 95% interval


def _columns(g: pd.DataFrame, categorical: list[str], numeric: list[str]) -> list[tuple[str, np.ndarray]]:
    """(group, values): intercept, role dummies, criteria. Each dummy leaves out its first level, in text order."""
    cols = [("intercept", np.ones(len(g)))]
    for group, name in [("role", "role"), *(("criteria", c) for c in categorical)]:
        text = g[name].astype(str)
        for level in sorted(text.unique())[1:]:
            cols.append((group, (text == level).to_numpy(float)))
    for name in numeric:
        x = g[name].to_numpy(float)
        cols.append(("criteria", x - x.mean()))
    return cols


def explain(g: pd.DataFrame, categorical: list[str] = (), numeric: list[str] = (), col: str = "hourly_total") -> dict:
    """One group of workers. `status` is ok, too_few, not_separable, one_sex or small_cell."""
    women = (g["gender"] == "F").to_numpy()
    nf, nm = int(women.sum()), int((~women).sum())
    out = {"women": nf, "men": nm, "status": "ok", "gap": None, "role": None, "criteria": None, "unexplained": None,
           "low": None, "high": None, "scaled": None}
    if not nf or not nm:
        return out | {"status": "one_sex"}
    if min(nf, nm) < MIN_CELL:
        return out | {"status": "small_cell"}
    y = np.log(g[col].to_numpy(float))
    raw = float(gap(g.loc[women, col].mean(), g.loc[~women, col].mean()))
    out["gap"] = raw

    # Gram-Schmidt, twice for accuracy: q are the orthonormal columns, r their coefficients
    q: list[np.ndarray] = []
    r: list[list[float]] = []
    kept: list[tuple[str, np.ndarray]] = []
    female_in = False
    for group, x in [*_columns(g, list(categorical), list(numeric)), ("female", women.astype(float))]:
        norm = math.sqrt(float(x @ x))
        if norm == 0:
            continue
        v, coef = x.copy(), [0.0] * len(q)
        for _ in range(2):
            for j, u in enumerate(q):
                c = float(u @ v)
                coef[j] += c
                v = v - c * u
        rest = math.sqrt(float(v @ v))
        if rest <= TOLERANCE * norm * 100:
            continue
        q.append(v / rest)
        r.append([*coef, rest])
        kept.append((group, x))
        female_in = group == "female"
    if not female_in:
        return out | {"status": "not_separable"}
    n, k = len(g), len(kept)
    if n - k < MIN_FREEDOM:
        return out | {"status": "too_few"}

    beta = [0.0] * k
    qty = [float(u @ y) for u in q]
    for i in range(k - 1, -1, -1):
        beta[i] = (qty[i] - sum(r[j][i] * beta[j] for j in range(i + 1, k))) / r[i][i]
    parts = {"role": 0.0, "criteria": 0.0}
    for (group, x), b in zip(kept, beta, strict=True):
        if group in parts:
            parts[group] += b * float(x[~women].mean() - x[women].mean())
    log_gap = float(y[~women].mean() - y[women].mean())
    resid = y - sum(b * x for (_, x), b in zip(kept, beta, strict=True))
    # sex is the last column, so its robust (HC1) variance needs only its own remainder
    lever = q[-1] / r[-1][-1]
    se = math.sqrt(float(((lever * resid) ** 2).sum()) * n / (n - k))
    # Log points become points of the raw gap, so the parts add up to it. Near zero the two can disagree, even in
    # sign: the parts then stay in log points, `scaled` says so, and they add up to the gap in mean log pay.
    ratio = raw / log_gap if abs(log_gap) > 1e-9 else 0.0
    scaled = 0.5 < ratio < 2
    scale = ratio if scaled else 1.0
    return out | {"scaled": int(scaled), "role": parts["role"] * scale, "criteria": parts["criteria"] * scale,
                  "unexplained": -beta[-1] * scale,
                  "low": (-beta[-1] - Z * se) * scale, "high": (-beta[-1] + Z * se) * scale}
