"""Step 1: Four-clock append-only market/weather log & as-of metamorphic tests."""

from __future__ import annotations

from dataclasses import dataclass, replace

import numpy as np


@dataclass(frozen=True)
class WeatherRevision:
    """Append-only NWP temperature forecast record with explicit 3 timestamps (in minutes)."""

    target_day: int
    hour: int
    valid_min: int
    published_min: int
    available_min: int
    version: int
    temp_c: float


@dataclass(frozen=True)
class DailyMarketTruth:
    """Realized physical series for Jianghuai Cement (90 synthetic days, 24h resolution)."""

    n_days: int
    is_weekend: np.ndarray  # [D] bool
    true_temp: np.ndarray  # [D, 24] degC
    solar_mw: np.ndarray  # [D, 24] MW regional solar index
    rigid_load_mwh: np.ndarray  # [D, 24] MWh rotary kiln + auxiliary rigid load
    mlt_contract_mwh: np.ndarray  # [D, 24] MWh decomposed mid-long-term position H_t
    mlt_price: float  # CNY/MWh contract strike K
    da_price: np.ndarray  # [D, 24] CNY/MWh day-ahead clearing price
    rt_price: np.ndarray  # [D, 24] CNY/MWh real-time clearing price
    revisions: list[WeatherRevision]
    observed_min: np.ndarray  # Conservative joint release of load, DA and RT labels


def generate_synthetic_market(n_days: int = 90, seed: int = 2027) -> DailyMarketTruth:
    """Build 90 days of realistic cement load, Anhui duck-curve prices, and delayed NWP logs."""
    rng = np.random.default_rng(seed)
    hours = np.arange(24, dtype=float)
    days = np.arange(n_days)
    is_weekend = (days % 7) >= 5

    # Diurnal temperature + multi-day heatwave episodes
    diurnal_temp = 4.5 * np.cos(2.0 * np.pi * (hours - 14.0) / 24.0)
    seasonal_trend = 26.0 + 6.5 * np.sin(2.0 * np.pi * days / 30.0)
    heatwave = np.where((days % 15) >= 12, 5.5, 0.0)
    true_temp = (
        seasonal_trend[:, None]
        + heatwave[:, None]
        + diurnal_temp[None, :]
        + rng.normal(0.0, 1.1, size=(n_days, 24))
    )

    # Midday solar curve (06:00-18:00)
    solar_shape = np.clip(np.sin(np.pi * (hours - 6.0) / 12.0), 0.0, None) ** 1.4
    cloud_factor = np.clip(rng.normal(0.88, 0.16, size=(n_days, 1)), 0.35, 1.15)
    solar_mw = 65.0 * cloud_factor * solar_shape[None, :]

    # Jianghuai Cement rigid rotary kiln + cooling fans load (MWh/h)
    base_kiln = np.where(is_weekend[:, None], 8.2, 9.4)
    shift_profile = 0.8 * np.sin(2.0 * np.pi * (hours - 9.0) / 24.0)
    cooling_load = 0.22 * np.clip(true_temp - 27.0, 0.0, None)
    temp_shock = rng.normal(0.0, 0.42, size=(n_days, 24))
    rigid_load_mwh = np.clip(
        base_kiln + shift_profile[None, :] + cooling_load + temp_shock, 6.0, 16.0
    )

    # Day-ahead price: midday solar dip + evening ramp
    evening_bump = 135.0 * np.exp(-0.5 * ((hours - 19.0) / 2.1) ** 2)
    morning_bump = 45.0 * np.exp(-0.5 * ((hours - 9.5) / 1.8) ** 2)
    da_price = (
        345.0
        + morning_bump[None, :]
        + evening_bump[None, :]
        - 2.45 * solar_mw
        + 7.5 * np.clip(true_temp - 29.0, 0.0, None)
        + rng.normal(0.0, 16.0, size=(n_days, 24))
    )
    da_price = np.clip(da_price, 60.0, 850.0)

    # Real-time price: positively correlated with unexpected load/temperature spikes!
    scarcity_driver = np.clip(true_temp - 31.5, 0.0, None) * (1.0 + 0.5 * (hours[None, :] >= 17))
    common_spike = rng.exponential(scale=1.0, size=(n_days, 24)) * scarcity_driver * 16.0
    # Correlate rigid load positive surprise with RT price spike (the covariance mechanism!)
    rigid_load_mwh = rigid_load_mwh + 0.0085 * common_spike
    rt_spread = (
        -12.0
        + common_spike
        + 18.0 * (rigid_load_mwh - 9.4)
        + rng.normal(0.0, 32.0, size=(n_days, 24))
    )
    rt_price = np.clip(da_price + rt_spread, -40.0, 1350.0)

    # Decomposed 24h MLT contract H_t (~88% of expected daily load, TOU shaped)
    tou_w = np.array([0.78 if h < 8 else (1.18 if 17 <= h <= 21 else 0.98) for h in range(24)])
    tou_w = tou_w / tou_w.mean()
    mlt_contract_mwh = 8.6 * tou_w[None, :] * np.ones((n_days, 1))

    # Append-only NWP forecast revisions issued on D-1:
    # Cutoff for bidding Day d is on Day (d-1) at 09:30 -> minute = (d-1)*1440 + 570.
    # v1: published D-1 06:30 (390m), arrives 06:42..07:15 (always visible before 09:30)
    # v2: published D-1 09:20 (560m), arrives 09:24..09:48 (sometimes late past 09:30!)
    revisions: list[WeatherRevision] = []
    for d in range(n_days):
        d_minus_1_base = (d - 1) * 1440
        v1_avail = d_minus_1_base + int(rng.integers(402, 435))
        v2_avail = d_minus_1_base + int(rng.integers(564, 589))
        v1_bias = rng.normal(0.0, 1.8, size=24)
        v2_bias = rng.normal(0.0, 0.7, size=24)
        for h in range(24):
            valid_min = d * 1440 + h * 60
            revisions.append(
                WeatherRevision(
                    target_day=d,
                    hour=h,
                    valid_min=valid_min,
                    published_min=d_minus_1_base + 390,
                    available_min=v1_avail,
                    version=1,
                    temp_c=float(true_temp[d, h] + v1_bias[h]),
                )
            )
            revisions.append(
                WeatherRevision(
                    target_day=d,
                    hour=h,
                    valid_min=valid_min,
                    published_min=d_minus_1_base + 560,
                    available_min=v2_avail,
                    version=2,
                    temp_c=float(true_temp[d, h] + v2_bias[h]),
                )
            )

    return DailyMarketTruth(
        n_days=n_days,
        is_weekend=is_weekend,
        true_temp=true_temp,
        solar_mw=solar_mw,
        rigid_load_mwh=rigid_load_mwh,
        mlt_contract_mwh=mlt_contract_mwh,
        mlt_price=352.0,
        da_price=da_price,
        rt_price=rt_price,
        revisions=revisions,
        observed_min=days[:, None] * 1440 + np.arange(24)[None, :] * 60 + 120,
    )


def decision_cutoff_minute(target_day: int, cutoff_hhmm: tuple[int, int] = (9, 30)) -> int:
    """Return D-1 decision gate timestamp in integer minutes."""
    return (target_day - 1) * 1440 + cutoff_hhmm[0] * 60 + cutoff_hhmm[1]


def extract_asof_weather_matrix(
    revisions: list[WeatherRevision],
    n_days: int,
    cutoff_hhmm: tuple[int, int] = (9, 30),
) -> tuple[np.ndarray, int]:
    """Perform strict available_min <= decision_cutoff as-of join for each target_day."""
    out = np.full((n_days, 24), np.nan)
    best_key: dict[tuple[int, int], tuple[int, int]] = {}
    cutoffs = {d: decision_cutoff_minute(d, cutoff_hhmm) for d in range(n_days)}

    for rec in revisions:
        gate = cutoffs[rec.target_day]
        if rec.published_min <= rec.available_min <= gate:
            k = (rec.target_day, rec.hour)
            rank = (rec.version, rec.available_min)
            if k not in best_key or rank > best_key[k]:
                best_key[k] = rank
                out[rec.target_day, rec.hour] = rec.temp_c

    v2_adopted_days = sum(1 for d in range(n_days) if best_key.get((d, 0), (0, 0))[0] == 2)
    return out, v2_adopted_days


def run_metamorphic_leakage_gate(truth: DailyMarketTruth) -> dict[str, float]:
    """Bidirectional metamorphic test: mutating late records must leave 09:30 snapshot invariant."""
    clean_asof, v2_clean = extract_asof_weather_matrix(truth.revisions, truth.n_days, (9, 30))

    poisoned_revisions = [
        replace(r, temp_c=r.temp_c + 999.0)
        if r.available_min > decision_cutoff_minute(r.target_day, (9, 30))
        else r
        for r in truth.revisions
    ]
    poisoned_asof, _ = extract_asof_weather_matrix(poisoned_revisions, truth.n_days, (9, 30))
    invariance_diff = float(np.max(np.abs(clean_asof - poisoned_asof)))
    assert invariance_diff == 0.0, f"Temporal leakage detected! diff={invariance_diff}"

    # Direction 2 (Sensitivity): pushing gate to 10:00 MUST absorb the late v2 revisions
    delayed_gate_asof, v2_delayed = extract_asof_weather_matrix(
        truth.revisions, truth.n_days, (10, 0)
    )
    sensitivity_diff = float(np.max(np.abs(delayed_gate_asof - clean_asof)))
    assert v2_delayed == truth.n_days and sensitivity_diff > 0.5, (
        "As-of join ignored valid updates!"
    )

    return {
        "invariance_max_diff": invariance_diff,
        "v2_on_time_days": float(v2_clean),
        "v2_late_blocked_days": float(truth.n_days - v2_clean),
        "sensitivity_max_diff": sensitivity_diff,
    }


if __name__ == "__main__":
    data = generate_synthetic_market()
    stats = run_metamorphic_leakage_gate(data)
    print("[Step 1] As-of metamorphic gate passed:", stats)
