"""Step 2: Same-snapshot benchmark (Seasonal Naive, L1-LAD LP, Pinball LP, Chronos-2 hook)."""

from __future__ import annotations

from dataclasses import dataclass

import numpy as np
from scipy.optimize import linprog

from step1_asof_dataset import DailyMarketTruth, extract_asof_weather_matrix


@dataclass(frozen=True)
class ForecastBundle:
    """Rolling out-of-sample predictions on the test window [test_start..n_days-1]."""

    test_start: int
    asof_temp: np.ndarray  # [D, 24]
    naive_load: np.ndarray  # [N_test, 24]
    lad_load: np.ndarray  # [N_test, 24]
    q10_load: np.ndarray  # [N_test, 24]
    q50_load: np.ndarray  # [N_test, 24]
    q90_load: np.ndarray  # [N_test, 24]
    naive_da_price: np.ndarray  # [N_test, 24]
    lad_da_price: np.ndarray  # [N_test, 24]
    lad_rt_spread: np.ndarray  # [N_test, 24] predicted (P_RT - P_DA)
    val_load_resid: np.ndarray  # [N_val, 24] historical paired load residuals
    val_spread_resid: np.ndarray  # [N_val, 24] historical paired RT-DA spread residuals
    val_max_temp: np.ndarray  # [N_val] daily max as-of temp for regime conditioning
    naive_load_resid: np.ndarray
    naive_spread_resid: np.ndarray
    naive_rt_spread: np.ndarray
    chronos_quantiles: np.ndarray | None
    calibration_days: np.ndarray
    used_chronos2: bool


def _build_design_matrix(
    series: np.ndarray,
    asof_temp: np.ndarray,
    is_weekend: np.ndarray,
    day_indices: np.ndarray,
    hour: int,
) -> np.ndarray:
    """Strictly causal as-of feature vector at D-1 09:30 for day d (lag >= 2 for full 24h)."""
    # Note: At D-1 09:30, full 24h metered values of D-2 and D-7 are 100% settled & available;
    # D-1 hours 00:00..07:00 are also visible!
    lag2 = series[day_indices - 2, hour]
    lag7 = series[day_indices - 7, hour]
    morning_d1 = np.mean(series[day_indices - 1, :8], axis=1)
    temp_f = asof_temp[day_indices, hour]
    cool_deg = np.clip(temp_f - 27.0, 0.0, None)
    hot_deg = np.clip(temp_f - 31.5, 0.0, None)
    wknd = is_weekend[day_indices].astype(float)
    ones = np.ones(len(day_indices), dtype=float)
    return np.column_stack([ones, lag2, lag7, morning_d1, temp_f, cool_deg, hot_deg, wknd])


def fit_predict_l1_lad_lp(
    x_train: np.ndarray,
    y_train: np.ndarray,
    x_eval: np.ndarray,
    l1_alpha: float = 0.15,
) -> np.ndarray:
    """Exact L1-regularized Least Absolute Deviations (LAD) via SciPy HiGHS linear program."""
    n, p = x_train.shape
    # Variables: [beta_pos(p), beta_neg(p), resid_pos(n), resid_neg(n)], beta = beta_pos - beta_neg
    # Minimize: (1/n) * sum(r_pos + r_neg) + l1_alpha * sum_{j>=1}(beta_pos_j + beta_neg_j)
    reg_w = np.array([0.0] + [l1_alpha] * (p - 1), dtype=float)
    c = np.concatenate([reg_w, reg_w, np.full(n, 1.0 / n), np.full(n, 1.0 / n)])
    a_eq = np.hstack([x_train, -x_train, np.eye(n), -np.eye(n)])
    res = linprog(c, A_eq=a_eq, b_eq=y_train, bounds=(0.0, None), method="highs")
    assert res.success, f"HiGHS L1-LAD failed: {res.message}"
    beta = res.x[:p] - res.x[p : 2 * p]
    return x_eval @ beta


def fit_predict_pinball_lp(
    x_train: np.ndarray,
    y_train: np.ndarray,
    x_eval: np.ndarray,
    tau: float,
    l1_alpha: float = 0.05,
) -> np.ndarray:
    """Exact Koenker-Bassett Quantile Regression minimizing Pinball loss L_tau via HiGHS LP."""
    n, p = x_train.shape
    reg_w = np.array([0.0] + [l1_alpha] * (p - 1), dtype=float)
    c = np.concatenate([reg_w, reg_w, np.full(n, tau / n), np.full(n, (1.0 - tau) / n)])
    a_eq = np.hstack([x_train, -x_train, np.eye(n), -np.eye(n)])
    res = linprog(c, A_eq=a_eq, b_eq=y_train, bounds=(0.0, None), method="highs")
    assert res.success, f"HiGHS Quantile LP failed: {res.message}"
    beta = res.x[:p] - res.x[p : 2 * p]
    return x_eval @ beta


def delivery_window(last_hour: int, first_hour: int, count: int = 24) -> tuple[int, slice]:
    """Hourly start labels. Keep exactly [first_hour, first_hour + count)."""
    gap = first_hour - last_hour - 1
    if gap < 0 or count <= 0:
        raise ValueError("invalid forecast origin")
    return gap + count, slice(gap, gap + count)


MODEL_REVISION = "915ec4364a8c2ad819c5cbfaf17fb092943969b0"


def chronos2_forecast(truth, weather, days, covariates=True):
    """One task per day. Known future weather includes the bridge from 08 to midnight."""
    import os

    import torch
    from chronos import Chronos2Pipeline

    torch.set_num_threads(min(4, torch.get_num_threads()))
    local = os.getenv("COURSE_CHRONOS2")
    pipe = Chronos2Pipeline.from_pretrained(
        local or "amazon/chronos-2",
        device_map="cpu",
        **({} if local else {"revision": MODEL_REVISION}),
    )
    tasks = []
    for d in days:
        end = (d - 1) * 24 + 8
        horizon, keep = delivery_window(end - 1, d * 24)
        history = slice(end - 336, end)
        task = {"target": truth.rigid_load_mwh.ravel()[history].astype("float32")}
        if covariates:
            task["past_covariates"] = {"nwp": weather.ravel()[history].astype("float32")}
            task["future_covariates"] = {
                "nwp": weather.ravel()[end : end + horizon].astype("float32")
            }
        tasks.append(task)
    predictions, _ = pipe.predict_quantiles(
        inputs=tasks,
        prediction_length=horizon,
        quantile_levels=[0.1, 0.5, 0.9],
        cross_learning=False,
    )
    result = np.stack([p[0, keep, :].cpu().numpy() for p in predictions])
    if result.shape != (len(days), 24, 3) or not np.isfinite(result).all():
        raise ValueError("Invalid Chronos-2 prediction")
    return result


def run_benchmark(
    truth: DailyMarketTruth,
    val_start: int = 35,
    test_start: int = 70,
    enable_chronos2: bool = False,
) -> ForecastBundle:
    """Run causal walk-forward benchmark with identical D-1 09:30 as-of snapshots."""
    asof_temp, _ = extract_asof_weather_matrix(truth.revisions, truth.n_days, (9, 30))
    if not 9 < val_start < test_start - 1 < truth.n_days - 1:
        raise ValueError("split leaves no usable training, calibration or test window")
    # Unknown values have a separate mask in the log. Only past forecasts may fill them.
    for d in range(truth.n_days):
        asof_temp[d] = np.where(
            np.isfinite(asof_temp[d]), asof_temp[d], asof_temp[d - 1] if d else 26.0
        )
    # Frozen calibration bank. Each 24-hour block must be complete at the first gate.
    gates = (np.arange(truth.n_days) - 1) * 1440 + 570
    ready = truth.observed_min.max(axis=1)
    test_days = np.arange(test_start, truth.n_days)
    val_days = np.arange(val_start, test_start)
    val_days = val_days[ready[val_days] <= gates[test_start]]
    if not val_days.size:
        raise ValueError("no mature calibration blocks")
    # Fail closed if metering is later than the exercise assumes.
    for d in range(7, truth.n_days):
        if max(ready[d - 7], ready[d - 2], truth.observed_min[d - 1, :8].max()) > gates[d]:
            raise ValueError(f"unavailable lag on day {d}")
    n_val = len(val_days)
    n_test = len(test_days)
    naive_load = truth.rigid_load_mwh[test_days - 7]
    naive_da = truth.da_price[test_days - 7]

    # 2. Fit causal per-hour L1-LAD & Pinball Quantile models (with 2-day embargo alignment)
    train_for_val = np.arange(7, val_start - 1)
    train_for_test = np.arange(7, test_start - 1)
    train_for_val = train_for_val[ready[train_for_val] <= gates[val_start]]
    train_for_test = train_for_test[ready[train_for_test] <= gates[test_start]]
    rt_spread_true = truth.rt_price - truth.da_price

    val_pred_load = np.zeros((n_val, 24))
    val_pred_spread = np.zeros((n_val, 24))
    lad_load = np.zeros((n_test, 24))
    q10_load = np.zeros((n_test, 24))
    q50_load = np.zeros((n_test, 24))
    q90_load = np.zeros((n_test, 24))
    lad_da = np.zeros((n_test, 24))
    lad_spread = np.zeros((n_test, 24))

    for h in range(24):
        # Calibration residuals on validation window [val_start..test_start-1]
        xv_tr = _build_design_matrix(
            truth.rigid_load_mwh, asof_temp, truth.is_weekend, train_for_val, h
        )
        xv_ev = _build_design_matrix(truth.rigid_load_mwh, asof_temp, truth.is_weekend, val_days, h)
        val_pred_load[:, h] = fit_predict_l1_lad_lp(
            xv_tr, truth.rigid_load_mwh[train_for_val, h], xv_ev
        )

        xs_tr = _build_design_matrix(rt_spread_true, asof_temp, truth.is_weekend, train_for_val, h)
        xs_ev = _build_design_matrix(rt_spread_true, asof_temp, truth.is_weekend, val_days, h)
        val_pred_spread[:, h] = fit_predict_l1_lad_lp(
            xs_tr, rt_spread_true[train_for_val, h], xs_ev, l1_alpha=0.5
        )

        # Out-of-sample test predictions on [test_start..n_days-1]
        xt_tr = _build_design_matrix(
            truth.rigid_load_mwh, asof_temp, truth.is_weekend, train_for_test, h
        )
        xt_ev = _build_design_matrix(
            truth.rigid_load_mwh, asof_temp, truth.is_weekend, test_days, h
        )
        yt_tr = truth.rigid_load_mwh[train_for_test, h]
        lad_load[:, h] = fit_predict_l1_lad_lp(xt_tr, yt_tr, xt_ev)
        q10_load[:, h] = fit_predict_pinball_lp(xt_tr, yt_tr, xt_ev, tau=0.10)
        q50_load[:, h] = fit_predict_pinball_lp(xt_tr, yt_tr, xt_ev, tau=0.50)
        q90_load[:, h] = fit_predict_pinball_lp(xt_tr, yt_tr, xt_ev, tau=0.90)

        xp_tr = _build_design_matrix(truth.da_price, asof_temp, truth.is_weekend, train_for_test, h)
        xp_ev = _build_design_matrix(truth.da_price, asof_temp, truth.is_weekend, test_days, h)
        lad_da[:, h] = fit_predict_l1_lad_lp(
            xp_tr, truth.da_price[train_for_test, h], xp_ev, l1_alpha=0.3
        )

        xr_tr = _build_design_matrix(rt_spread_true, asof_temp, truth.is_weekend, train_for_test, h)
        xr_ev = _build_design_matrix(rt_spread_true, asof_temp, truth.is_weekend, test_days, h)
        lad_spread[:, h] = fit_predict_l1_lad_lp(
            xr_tr, rt_spread_true[train_for_test, h], xr_ev, l1_alpha=0.5
        )

    chronos = chronos2_forecast(truth, asof_temp, test_days) if enable_chronos2 else None
    # Non-crossing monotonic quantile sort (mathematically never increases Pinball loss)
    stacked_q = np.sort(np.stack([q10_load, q50_load, q90_load], axis=-1), axis=-1)
    val_load_resid = truth.rigid_load_mwh[val_days] - val_pred_load
    val_spread_resid = rt_spread_true[val_days] - val_pred_spread

    return ForecastBundle(
        test_start=test_start,
        asof_temp=asof_temp,
        naive_load=naive_load,
        lad_load=lad_load,
        q10_load=stacked_q[..., 0],
        q50_load=stacked_q[..., 1],
        q90_load=stacked_q[..., 2],
        naive_da_price=naive_da,
        lad_da_price=lad_da,
        lad_rt_spread=lad_spread,
        val_load_resid=val_load_resid,
        val_spread_resid=val_spread_resid,
        val_max_temp=np.max(asof_temp[val_days], axis=1),
        naive_load_resid=truth.rigid_load_mwh[val_days] - truth.rigid_load_mwh[val_days - 7],
        naive_spread_resid=rt_spread_true[val_days] - rt_spread_true[val_days - 7],
        naive_rt_spread=rt_spread_true[test_days - 7],
        calibration_days=val_days,
        chronos_quantiles=chronos,
        used_chronos2=chronos is not None,
    )
