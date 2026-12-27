"""EPF 4624805 benchmark & synthetic forecasts. No online model fitting on the test set."""

from __future__ import annotations

import argparse
import hashlib
import json
import os
import time
import urllib.request
from pathlib import Path

import numpy as np

from step1_asof_dataset import generate_synthetic_market
from step2_forecast_benchmark import MODEL_REVISION, chronos2_forecast, run_benchmark

HASH = {
    "BE": "e05ce0b1d869bff23d81faac4737c623bfeedc65c1965d792c8b509e20c65a20",
    "FR": "ee8b07cbf9204de8a222954936695fb36fb5d344a7ab4a4a9e27d4107d633a5d",
}
BOLT = "a910a04544e1ca518777f0ebc30f0ca2a0ea08bb"


def read_epf(folder, zone):
    import pandas as pd

    p = folder / f"course-{zone}.csv"
    if not p.exists():
        folder.mkdir(exist_ok=True, parents=True)
        urllib.request.urlretrieve(f"https://zenodo.org/records/4624805/files/{zone}.csv", p)
    if hashlib.sha256(p.read_bytes()).hexdigest() != HASH[zone]:
        raise ValueError("Data revision changed")
    f = pd.read_csv(p, index_col=0, parse_dates=True)
    # Daylight-saving normalization belongs to the released data, not to our model.
    if (
        not f.index.equals(pd.date_range("2011-01-09", "2016-12-31 23:00", freq="h"))
        or f.isna().any().any()
    ):
        raise ValueError("Check timestamps or missing values")
    days = f.index[::24]
    y, e = f.to_numpy().reshape(-1, 24, 3)[:, :, 0], f.to_numpy().reshape(-1, 24, 3)[:, :, 1:]
    i = np.arange(7, len(y))
    x = np.column_stack(
        [
            *(y[i - lag] for lag in (1, 2, 3, 7)),
            *(e[i - lag].reshape(len(i), 48) for lag in (0, 1, 7)),
            np.eye(7)[days[i].day_of_week],
        ]
    )
    assert x.shape[1] == 247
    return days[i], x, y[i], y[i - 7]


def paired_ci(diff, block=7):
    """Circular moving block bootstrap of mean daily paired difference."""
    rng = np.random.default_rng(2027)
    n = len(diff)
    i = (rng.integers(n, size=(1000, (n + block - 1) // block, 1)) + np.arange(block)) % n
    means = np.asarray(diff)[i.reshape(1000, -1)[:, :n]].mean(1)
    return np.quantile(means, [0.025, 0.975]).tolist()


def score(y, p, ref):
    assert p.shape == y.shape and np.isfinite(p).all()
    err = p - y
    a = np.abs(err).mean(1)
    b = np.abs(ref - y).mean(1)
    return dict(
        status="ok",
        mae=a.mean(),
        bias=err.mean(),
        rmse=np.sqrt(np.mean(err**2)),
        relative=a.mean() / b.mean() if b.mean() else None,
        delta=(a - b).mean(),
        delta_ci=paired_ci(a - b, 7 if len(a) > 30 else 3),
        daily=a.tolist(),
        by_hour=np.abs(err).mean(0).tolist(),
    )


def by_mask(y, p, mask):
    return [int(mask.sum()), float(np.abs(y - p)[mask].mean()) if mask.any() else None]


def scale(x):
    median = np.median(x, 0)
    # Mean absolute deviation from the sample median.
    spread = np.mean(abs(x - median), 0)
    return median, np.where(spread < 1e-8, 1.0, spread)


def lear(x, y, z):
    from sklearn.linear_model import Lasso, LassoLarsIC

    u, v = scale(x[:, :-7])
    a, b = scale(y)

    def transform(t):
        return np.column_stack([np.arcsinh((t[:, :-7] - u) / v), t[:, -7:]])

    train, test = transform(x), transform(z)
    ys = np.arcsinh((y - a) / b)
    forecasts = []
    for target in ys.T:
        penalty = LassoLarsIC(criterion="aic").fit(train, target).alpha_
        fit = Lasso(alpha=max(penalty, 1e-8), max_iter=10000).fit(train, target)
        forecasts.append(fit.predict(test))
    return a + b * np.sinh(np.asarray(forecasts).T)


def tree(x, y, z, leaves=9):
    from lightgbm import LGBMRegressor

    reg = LGBMRegressor(
        n_estimators=80, num_leaves=leaves, n_jobs=1, random_state=2027, verbosity=-1
    )
    reg.fit(x, y)
    return reg.booster_.predict(z, num_threads=1)


def public_market(folder):
    from threadpoolctl import threadpool_limits

    dates, x, y, base = read_epf(folder, "BE")
    test = dates.year == 2016
    train = dates.year < 2015
    tune = (dates.year == 2015) & (dates.month <= 6)
    cal = (dates.year == 2015) & (dates.month > 6)

    # Preselect tree size on H1 2015, then freeze. Residuals H2 used only for intervals.
    def trees(fit, ev, k):
        return np.column_stack([tree(x[fit], t, x[ev], k) for t in y[fit].T])

    tune_loss = {str(k): float(abs(trees(train, tune, k) - y[tune]).mean()) for k in (7, 15)}
    k = int(min(tune_loss, key=tune_loss.get))
    with threadpool_limits(limits=1):
        linear = lear(x[train | tune], y[train | tune], x[cal | test])
    g = trees(train | tune, cal | test, k)
    out = {
        "source": HASH["BE"],
        "dates": dates[test].strftime("%Y-%m-%d").tolist(),
        "validation_mae": tune_loss,
        "leaves": k,
    }
    for name, p in {
        "seasonal": base[cal | test],
        "LEAR": linear,
        "LightGBM": g,
        "average": (linear + g) / 2,
    }.items():
        c = cal.sum()
        truth = y[test]
        pred = p[c:]
        offsets = np.quantile(y[cal] - p[:c], [0.1, 0.5, 0.9], axis=0)
        summary = score(truth, pred, base[test])
        summary["interval"] = probability(truth, pred[:, :, None] + offsets.T)
        summary["slices"] = {
            key: by_mask(truth, pred, m)
            for key, m in {
                "negative": truth < 0,
                "cheap": truth <= np.quantile(y[train], 0.1),
                "peak": truth > np.quantile(y[train], 0.95),
                **{
                    f"Q{q}": np.broadcast_to((dates[test].quarter == q)[:, None], truth.shape)
                    for q in range(1, 5)
                },
            }.items()
        }
        out[name] = summary
    return out


def probability(y, quantiles):
    q = quantiles
    err = y[:, :, None] - q
    levels = np.array([0.1, 0.5, 0.9])
    return dict(
        pinball=np.maximum(levels * err, (levels - 1) * err).mean((0, 1)).tolist(),
        coverage=float(np.mean((q[:, :, 0] <= y) & (q[:, :, 2] >= y))),
        width=float(np.mean(q[:, :, 2] - q[:, :, 0])),
        crossings=int(np.sum(np.any(np.diff(q, axis=-1) < 0, axis=-1))),
    )


def history(t, days):
    return np.stack(
        [t.rigid_load_mwh.ravel()[(d - 1) * 24 + 8 - 336 : (d - 1) * 24 + 8] for d in days]
    )


def patch_and_bolt(t, days):
    import torch
    from chronos import BaseChronosPipeline
    from torch import nn

    torch.manual_seed(2027)
    torch.set_num_threads(2)

    class PatchTST(nn.Module):
        """Small univariate supervised patch transformer with instance scaling."""

        def __init__(self):
            super().__init__()
            self.embed = nn.Linear(16, 32)
            self.pos = nn.Parameter(0.02 * torch.randn(1, 21, 32))
            self.attn = nn.TransformerEncoderLayer(32, 4, 64, batch_first=True)
            self.head = nn.Linear(21 * 32, 24)

        def forward(self, x):
            mu = x.mean(1, keepdim=True)
            sd = x.std(1, keepdim=True).clamp(min=0.01)
            blocks = ((x - mu) / sd).unfold(1, 16, 16)
            return self.head(self.attn(self.embed(blocks) + self.pos).flatten(1)) * sd + mu

    idx = np.arange(16, 69)
    x = torch.Tensor(history(t, idx))
    y = torch.Tensor(t.rigid_load_mwh[idx])
    model = PatchTST()
    opt = torch.optim.AdamW(model.parameters(), lr=0.002)
    for _ in range(45):
        opt.zero_grad()
        loss = (model(x) - y).square().mean()
        loss.backward()
        opt.step()
    context = torch.Tensor(history(t, days))
    with torch.no_grad():
        pred = model.eval()(context).numpy()
    source = os.getenv("COURSE_BOLT")
    bolt = BaseChronosPipeline.from_pretrained(
        source or "amazon/chronos-bolt-small",
        device_map="cpu",
        **({} if source else {"revision": BOLT}),
    )
    q, _ = bolt.predict_quantiles(context, prediction_length=40, quantile_levels=[0.1, 0.5, 0.9])
    return pred, q[:, 16:].cpu().numpy()


def synthetic(tsfm):
    t = generate_synthetic_market()
    f = run_benchmark(t)
    weather = f.asof_temp
    rng = np.random.default_rng(2027)
    out = {"seed": 2027, "tsfm": "not run", "history": 336, "horizon": 40, "slice": [16, 40]}
    hours = np.tile(np.arange(24), (90, 1))
    system = 80 + 3 * t.rigid_load_mwh + 2 * np.maximum(t.true_temp - 26, 0)
    wind = np.clip(
        18 + 6 * np.sin(np.arange(90)[:, None] / 4 + hours / 7) + rng.normal(size=hours.shape),
        0,
        30,
    )
    wind_hat = np.clip(wind + rng.normal(0, 2, wind.shape), 0, 30)
    sun_hat = np.clip(t.solar_mw + rng.normal(0, 4, wind.shape), 0, 75) * (
        (hours > 6) & (hours < 18)
    )
    series = {
        "load": t.rigid_load_mwh,
        "solar": t.solar_mw,
        "wind": wind,
        "system": system,
        "net": system - wind - t.solar_mw,
        "da": t.da_price,
        "spread": t.rt_price - t.da_price,
    }
    results = {}
    for label, a in series.items():
        y = a[70:]
        ref = a[63:83]

        def features(idx, temp=weather, a=a, label=label):
            arr = [
                hours[idx],
                temp[idx],
                np.broadcast_to(t.is_weekend[idx, None], (len(idx), 24)),
                a[idx - 7],
            ]
            if label != "load":
                arr.extend([sun_hat[idx], wind_hat[idx]])
            return np.stack(arr, axis=-1).reshape(-1, len(arr))

        tr = np.arange(7, 69)
        test = np.arange(70, 90)

        def predict(temp, features=features, a=a, tr=tr, test=test):
            return tree(features(tr), a[tr].ravel(), features(test, temp)).reshape(-1, 24)

        p = predict(weather)
        if label == "solar":
            p[:, (hours[0] <= 6) | (hours[0] >= 18)] = 0
        results[label] = p
        r = {"seasonal": score(y, ref, ref), "tree": score(y, p, ref)}
        r["tree"]["hot"] = by_mask(y, p, t.true_temp[70:] > 32)
        if label == "load":
            r["LAD"] = score(y, f.lad_load, ref)
            r["quantiles"] = probability(y, np.stack([f.q10_load, f.q50_load, f.q90_load], axis=2))
            for case, w in {
                "warm": weather + 3,
                "noise": weather + rng.normal(0, 3, weather.shape),
            }.items():
                r[case] = score(y, predict(w), ref)
            r["outage"] = "use seasonal"
            r["average"] = score(y, (p + f.lad_load) / 2, ref)
            r["peak_misses"] = int(((y > 12) & (p <= 12)).sum())
        if label == "net":
            r["subtracted"] = score(y, results["system"] - results["wind"] - results["solar"], ref)
            r["ramp_mae"] = float(abs(np.diff(y - p, axis=1)[:, 16:20]).mean())
            r["peak_hour_error"] = float(abs(y.argmax(1) - p.argmax(1)).mean())
        if label in ("solar", "wind"):
            r["nmae"] = r["tree"]["mae"] / (75 if label == "solar" else 30)
            r["daylight"] = by_mask(y, p, (hours[70:] > 6) & (hours[70:] < 18))
        if label == "spread":
            r["zero"] = score(y, np.zeros_like(y), ref)
            r["LAD"] = score(y, f.lad_rt_spread, ref)
            r["rt"] = score(t.rt_price[70:], results["da"] + p, t.rt_price[63:83])
        if label == "da":
            r["LAD"] = score(y, f.lad_da_price, ref)
        out[label] = r
    if tsfm:
        start = time.perf_counter()
        days = np.arange(70, 90)
        patch, bolt = patch_and_bolt(t, days)
        out["PatchTST"] = score(series["load"][70:], patch, f.naive_load)
        models = {
            "bolt": bolt,
            "chronos_history": chronos2_forecast(t, weather, days, False),
            "chronos_nwp": chronos2_forecast(t, weather, days),
        }
        for name, q in models.items():
            y = series["load"][70:]
            out[name] = score(y, q[:, :, 1], f.naive_load)
            out[name]["interval"] = probability(y, q)
            out[name]["raw"] = q.tolist()
        out["ensemble"] = score(
            y, (models["chronos_nwp"][:, :, 1] + results["load"] + f.lad_load) / 3, f.naive_load
        )
        out["tsfm"] = {
            "chronos2": MODEL_REVISION,
            "bolt": BOLT,
            "seconds": time.perf_counter() - start,
        }
    return out


if __name__ == "__main__":
    cli = argparse.ArgumentParser()
    cli.add_argument("--data", type=Path, default=Path("data"))
    cli.add_argument("--tsfm", action="store_true")
    cli.add_argument("--out", type=Path, default=Path("forecasts.json"))
    args = cli.parse_args()
    report = {"public": public_market(args.data), "synthetic": synthetic(args.tsfm)}
    args.out.write_text(json.dumps(report, allow_nan=False, default=float), encoding="utf8")
    print({k: v["mae"] for k, v in report["public"].items() if isinstance(v, dict) and "mae" in v})
    print(report["synthetic"]["tsfm"])
