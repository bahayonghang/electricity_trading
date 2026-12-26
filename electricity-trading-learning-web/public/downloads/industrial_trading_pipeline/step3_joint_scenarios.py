"""Step 3: Regime-conditioned 48-D paired day-block joint scenario generator & CRPS diagnostics."""

from __future__ import annotations

from dataclasses import dataclass

import numpy as np

from step1_asof_dataset import DailyMarketTruth
from step2_forecast_benchmark import ForecastBundle


@dataclass(frozen=True)
class JointScenarioSet:
    """S=200 joint 24h trajectories of (rigid_load_mwh, rt_price) for every test day."""

    load_scenarios: np.ndarray  # [N_test, S, 24]
    rt_price_scenarios: np.ndarray  # [N_test, S, 24]
    mean_crps_load: float
    picp_80_load: float
    evening_cov_joint: float
    evening_cov_independent: float


def ensemble_crps_matrix(scenarios: np.ndarray, truth: np.ndarray) -> float:
    """Compute exact discrete CRPS averaged over [N_test, 24] in O(S log S) time."""
    # scenarios: [N, S, 24], truth: [N, 24]
    xs = np.sort(scenarios, axis=1)
    s_cnt = xs.shape[1]
    mae_term = np.mean(np.abs(xs - truth[:, None, :]), axis=1)
    idx = np.arange(1, s_cnt + 1, dtype=float)[None, :, None]
    spread_term = np.sum((2.0 * idx - s_cnt - 1.0) * xs, axis=1) / (s_cnt * s_cnt)
    return float(np.mean(mae_term - spread_term))


def generate_joint_scenarios(
    truth: DailyMarketTruth,
    fb: ForecastBundle,
    n_scenarios: int = 200,
    seed: int = 2027,
) -> JointScenarioSet:
    """Sample paired 48-D daily residual blocks weighted by temperature regime similarity."""
    rng = np.random.default_rng(seed)
    test_days = np.arange(fb.test_start, truth.n_days)
    n_test = len(test_days)
    n_val = len(fb.val_load_resid)

    # Conformal scale factor on validation set so empirical [q10, q90] matches 80% nominal coverage
    half_width = np.maximum(0.5 * (fb.q90_load - fb.q10_load), 0.25)
    val_std = np.maximum(np.std(fb.val_load_resid, axis=0, keepdims=True), 0.25)

    load_scen = np.zeros((n_test, n_scenarios, 24), dtype=float)
    rt_scen = np.zeros((n_test, n_scenarios, 24), dtype=float)

    for i, d in enumerate(test_days):
        target_max_t = float(np.max(fb.asof_temp[d]))
        # Gaussian kernel over daily peak forecast temperature preserves heatwave tail pairing
        temp_dist = (fb.val_max_temp - target_max_t) / 3.5
        weights = np.exp(-0.5 * temp_dist**2)
        weights = weights / np.sum(weights)

        chosen = rng.choice(n_val, size=n_scenarios, replace=True, p=weights)
        # Scale load residual amplitude proportionally to local quantile sharpness
        scale_ratio = np.clip(half_width[i : i + 1, :] / (1.2816 * val_std), 0.65, 1.65)
        jitter_l = rng.normal(0.0, 0.08, size=(n_scenarios, 24))
        jitter_p = rng.normal(0.0, 6.0, size=(n_scenarios, 24))

        sampled_load_res = fb.val_load_resid[chosen] * scale_ratio + jitter_l
        sampled_spread_res = fb.val_spread_resid[chosen] + jitter_p

        load_scen[i] = np.clip(fb.lear_load[i][None, :] + sampled_load_res, 4.0, 20.0)
        pred_rt_mean = fb.lear_da_price[i] + fb.lear_rt_spread[i]
        rt_scen[i] = np.clip(pred_rt_mean[None, :] + sampled_spread_res, -40.0, 1350.0)

    y_test_load = truth.rigid_load_mwh[test_days]
    crps_val = ensemble_crps_matrix(load_scen, y_test_load)
    q10_emp = np.quantile(load_scen, 0.10, axis=1)
    q90_emp = np.quantile(load_scen, 0.90, axis=1)
    picp_80 = float(np.mean((y_test_load >= q10_emp) & (y_test_load <= q90_emp)))

    # Quantify preserved evening (17:00-21:00) load-price covariance vs broken independent shuffle
    eve_l = load_scen[:, :, 17:22] - np.mean(load_scen[:, :, 17:22], axis=1, keepdims=True)
    eve_p = rt_scen[:, :, 17:22] - np.mean(rt_scen[:, :, 17:22], axis=1, keepdims=True)
    cov_joint = float(np.mean(eve_l * eve_p))

    perm = rng.permutation(n_scenarios)
    cov_indep = float(np.mean(eve_l * eve_p[:, perm, :]))

    return JointScenarioSet(
        load_scenarios=load_scen,
        rt_price_scenarios=rt_scen,
        mean_crps_load=crps_val,
        picp_80_load=picp_80,
        evening_cov_joint=cov_joint,
        evening_cov_independent=cov_indep,
    )
