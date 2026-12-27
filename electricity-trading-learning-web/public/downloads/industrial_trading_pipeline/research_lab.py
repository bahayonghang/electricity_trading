"""Six falsifiable experiments for chapter 16. Run with uv run --extra study."""

from __future__ import annotations

import argparse
import json
from itertools import product
from pathlib import Path

import numpy as np
from scipy.optimize import linprog
from scipy.spatial.distance import pdist
from scipy.stats import norm, rankdata

from forecast_lab import paired_ci, read_epf
from step1_asof_dataset import generate_synthetic_market


def triangle(rate):
    # Variables g0..g2, f01 f12 f02, losses on the same lines. Same line reactance.
    incidence = np.array([[1, 0, 1], [-1, 1, 0], [0, -1, -1]], float)
    balance = np.c_[np.eye(3), -incidence, -0.5 * abs(incidence)]
    eq = np.vstack([balance, [0, 0, 0, 1, 1, -1, 0, 0, 0]])
    ub = np.vstack(
        [np.c_[np.zeros((3, 3)), sign * rate * np.eye(3), -np.eye(3)] for sign in [-1, 1]]
    )

    def solve(d):
        res = linprog(
            [200, 300, 450, 0, 0, 0, 0, 0, 0],
            ub,
            np.zeros(6),
            eq,
            np.r_[d, 0],
            bounds=[(0, 100)] * 3 + [(-35, 35), (-35, 35), (-30, 30)] + [(0, None)] * 3,
        )
        if not res.success:
            raise RuntimeError(res.message)
        if not np.allclose(res.x[6:], rate * abs(res.x[3:6]), atol=1e-8, rtol=0):
            raise ValueError("Loss relaxation not tight")
        return res

    loads = np.array([0, 20, 50])
    result = solve(loads)
    price = [(solve(loads + e * 1e-4).fun - result.fun) / 1e-4 for e in np.eye(3)]
    return dict(
        power=result.x[:3].tolist(),
        flows=result.x[3:6].tolist(),
        loss=float(sum(result.x[6:])),
        cost=result.fun,
        dual=result.eqlin.marginals[:3].tolist(),
        probe=price,
    )


def recourse():
    # Need 2 MWh. The first purchase is locked at 1 MWh. At most 1 can be bought at hour 2.
    # Histories AA,AB see 300, BA,BB see 500. Final prices cannot affect hour-2 bids.
    prices = [(300, 100), (300, 700), (500, 200), (500, 600)]

    def total(policy):
        return 350 + sum(x * p + (1 - x) * q for x, (p, q) in zip(policy, prices, strict=True)) / 4

    fixed = min(total([i] * 4) for i in [0, 1])
    choices = [(total([a, a, b, b]), a, b) for a, b in product([0, 1], repeat=2)]
    value, a, b = min(choices)
    return dict(
        fixed=fixed,
        adaptive=value,
        actions=[a, a, b, b],
        wait_and_see=min(total(p) for p in product([0, 1], repeat=4)),
    )


def trajectory(seed):
    """Fit cross-hour rank copula only on mature weekly-naive residual days."""
    t = generate_synthetic_market()
    rng = np.random.default_rng(seed)
    # Axes: day, variable, hour.
    values = np.stack([t.rigid_load_mwh, t.da_price, t.rt_price - t.da_price, t.solar_mw], axis=1)
    residual = (values[35:69] - values[28:62]).reshape(34, -1)
    scale = np.maximum(values[:34].std(axis=(0, 2)), 1)[:, None]
    z = norm.ppf((rankdata(residual, axis=0) - 0.5) / len(residual))
    cov = np.cov(z.T)
    sd = np.sqrt(np.maximum(cov.diagonal(), 1e-8))
    corr = cov / np.outer(sd, sd)
    np.fill_diagonal(corr, 1.0)
    root = np.linalg.cholesky(0.8 * corr + 0.2 * np.eye(96))
    metrics = {}
    for key in ("paired", "shuffled", "copula"):
        scores = []
        for d in range(70, 90):
            n = 128
            if key == "copula":
                u = norm.cdf(rng.standard_normal((n, 96)) @ root.T)
                sample = np.sort(residual, axis=0)[(u * 34).astype(int).clip(0, 33), np.arange(96)]
            else:
                idx = rng.integers(34, size=(n, 1 if key == "paired" else 96))
                sample = residual[idx, np.arange(96)]
            paths = values[d - 7] + sample.reshape(n, 4, 24)
            paths[:, 3, :] = paths[:, 3, :].clip(0, 75)
            paths[:, 0, :] = paths[:, 0, :].clip(0)
            truth = values[d]
            x = (paths / scale).reshape(n, -1)
            y = (truth / scale).ravel()
            # Empirical energy score, both ordered pairs including diagonal.
            energy = np.linalg.norm(x - y, axis=1).mean() - pdist(x).sum() / n**2

            def variation(a):
                return np.sqrt(np.abs(np.diff(a, axis=-1)))

            vario = ((variation(paths / scale).mean(0) - variation(truth / scale)) ** 2).mean()

            def event(a):
                high = (a[..., 1, 17:21] + a[..., 2, 17:21]) > 550
                return (high[..., :-1] & high[..., 1:]).any(axis=-1)

            brier = (event(paths).mean() - float(event(truth))) ** 2
            scores.append([energy, vario, brier, float(event(truth))])
        metrics[key] = np.mean(scores, axis=0).tolist()
    return metrics


def transfer(folder):
    # BE and FR share a calendar but have different prices. Reuse weights, not future FR levels.
    from sklearn.linear_model import Ridge
    from sklearn.pipeline import make_pipeline
    from sklearn.preprocessing import StandardScaler

    days, X, Y, _ = read_epf(folder, "BE")
    days2, Z, T, naive = read_epf(folder, "FR")
    assert days.equals(days2)
    train = days.year < 2016
    test = ~train

    def fit(x, y):
        model = make_pipeline(StandardScaler(), Ridge(alpha=30.0))
        return model.fit(x[train], y[train]).predict(Z[test])

    source = fit(X, Y)
    local = fit(Z, T)
    out = {}
    for k, p in {
        "seasonal": naive[test],
        "foreign": source,
        "local": local,
        "equal": (source + local) / 2,
    }.items():
        diff = abs(p - T[test]).mean(1)
        base = abs(local - T[test]).mean(1)
        out[k] = [diff.mean(), paired_ci(diff - base)]
    return out


def spo():
    # Choose one hour. A linear model estimates cost difference, the other coefficient is 0.
    x = np.linspace(-1, 1, 120)
    design = np.column_stack([np.ones_like(x), x])
    cost = np.where(x > 0.25, -1.0, 0.3) + np.where(x < -0.85, 5.0, 0)
    train = np.arange(len(x)) % 3 != 0
    a = design[train]
    b = cost[train]
    least = np.linalg.lstsq(a, b, rcond=None)[0]
    w = np.zeros(2)

    def choose(delta):
        return (delta < 0).astype(float)

    for i in range(800):
        g = 2 * a.T @ (choose(b) - choose(2 * (a @ w) - b)) / len(b)
        w -= 0.05 * g / np.sqrt(1 + i / 20)

    def loss(v):
        p = design[~train] @ v
        y = cost[~train]
        return [float(np.mean(y * (choose(p) - choose(y)))), float(np.mean((p - y) ** 2))]

    ols, mse = loss(least)
    regret, mse2 = loss(w)
    return dict(ols_regret=ols, ols_mse=mse, spo_regret=regret, spo_mse=mse2)


def capacity():
    # 30 repeated two-day cycles. Perfect foresight, integer MWh, 1 MW, initially and finally empty.
    prices = ([350] * 20 + [100] * 4 + [800] * 4 + [350] * 20) * 30

    def dp(reset, cap):
        states = {0: 0}
        for i, p in enumerate(prices, 1):
            nxt = {}
            for e, cash in states.items():
                for delta in [-1, 0, 1]:
                    energy = e + delta
                    if 0 <= energy <= cap and not (reset and i % 24 == 0 and energy != 0):
                        nxt[energy] = max(nxt.get(energy, -np.inf), cash - delta * p)
            states = nxt
        return states[0]

    def serve(cap):
        return sum(min(1, max(0, cap - h)) for h in range(3))

    return dict(
        short=serve(1),
        long=serve(4),
        daily_reset=dp(True, 4),
        multi_day=dp(False, 4),
        short_value=dp(False, 1),
    )


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--data", type=Path, default=Path("data"))
    parser.add_argument("--out", type=Path, default=Path("research.json"))
    args = parser.parse_args()
    record = {
        "lossless": triangle(0),
        "lossy": triangle(0.02),
        "tree": recourse(),
        "joint": {str(seed): trajectory(seed) for seed in (7, 17, 27)},
        "transfer": transfer(args.data),
        "spo": spo(),
        "storage": capacity(),
    }
    args.out.write_text(json.dumps(record, indent=2, allow_nan=False))
    print(record)
