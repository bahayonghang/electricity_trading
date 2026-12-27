"""Tier-1 zero-dependency verification suite for the Electricity Trading Tutorial.

Run with:
    uv run python power_market_lab.py
"""

from __future__ import annotations

from collections.abc import Iterable, Iterator, Sequence
from datetime import datetime
from decimal import Decimal
from itertools import product
from math import isclose

SettlementRow = tuple[float, float, float, float, float, float]
ForecastRecord = tuple[datetime, int, float]

FOUR_HOUR_ROWS: list[SettlementRow] = [
    (8.0, 350.0, 9.0, 300.0, 8.0, 260.0),
    (6.0, 340.0, 8.0, 160.0, 9.0, 90.0),
    (8.0, 350.0, 10.0, 400.0, 11.0, 700.0),
    (7.0, 380.0, 8.0, 460.0, 10.0, 500.0),
]


def _solve_two_zone_cost(
    load_a: float,
    load_b: float,
    cap_a: float,
    bid_a: float,
    cap_b: float,
    bid_b: float,
    solar_a: float,
    line_limit: float,
) -> tuple[float, float, float, float, float]:
    """Exact closed-form 2-node economic dispatch LP over feasible tie-line flow F."""
    f_low = max(-line_limit, load_b - cap_b, -(cap_a + solar_a - load_a))
    f_high = min(line_limit, cap_a + solar_a - load_a, load_b)
    if f_low > f_high + 1e-9:
        raise ValueError("Infeasible two-zone dispatch")

    candidates = {f_low, f_high}
    kink = solar_a - load_a
    if f_low <= kink <= f_high:
        candidates.add(kink)

    best_key: tuple[float, float] | None = None
    best_state: tuple[float, float, float, float, float] | None = None
    for flow in sorted(candidates):
        need_a = max(0.0, load_a + flow)
        solar_used = min(solar_a, need_a)
        gen_a = max(0.0, need_a - solar_used)
        gen_b = max(0.0, load_b - flow)
        cost = bid_a * gen_a + bid_b * gen_b
        key = (round(cost, 10), round(abs(flow), 10))
        if best_key is None or key < best_key:
            best_key = key
            best_state = (cost, gen_a, gen_b, solar_used, flow)

    assert best_state is not None
    return best_state


def two_zone_lp_clearing(
    load_a: float,
    load_b: float,
    cap_a: float,
    bid_a: float,
    cap_b: float,
    bid_b: float,
    solar_a: float = 0.0,
    line_limit: float = 40.0,
    eps: float = 1e-4,
) -> tuple[float, float, float]:
    """Return (min_cost, lmp_a, lmp_b) via right-hand marginal demand perturbation."""
    base_cost, *_ = _solve_two_zone_cost(
        load_a, load_b, cap_a, bid_a, cap_b, bid_b, solar_a, line_limit
    )
    cost_da, *_ = _solve_two_zone_cost(
        load_a + eps, load_b, cap_a, bid_a, cap_b, bid_b, solar_a, line_limit
    )
    cost_db, *_ = _solve_two_zone_cost(
        load_a, load_b + eps, cap_a, bid_a, cap_b, bid_b, solar_a, line_limit
    )
    lmp_a = round((cost_da - base_cost) / eps, 4)
    lmp_b = round((cost_db - base_cost) / eps, 4)
    return float(round(base_cost, 4)), float(lmp_a), float(lmp_b)


def mlt_24h_decomposition(
    annual_daily_mwh: float,
    monthly_daily_mwh: float,
    actual_daily_mwh: float,
    prev_year_daily_mwh: float = 240.0,
    mech_deduction_ratio: float = 0.0,
    shape: str = "flat",
    coal_benchmark_per_mwh: float = 384.4,
) -> tuple[list[float], float, float]:
    """Decompose daily MLT contracts into 24h profile and illustrate a hypothetical denominator deduction."""
    total_contract = annual_daily_mwh + monthly_daily_mwh
    weights = []
    for h in range(24):
        valley = h < 6 or h in (12, 13, 23)
        peak = 15 <= h < 23
        if shape == "flat":
            w = 1.0
        elif shape == "tou":
            w = 0.72 if valley else 1.28 if peak else 1.0
        elif shape in {"solar_dip", "solar-dip"}:
            w = 0.52 if 11 <= h <= 14 else 1.25 if peak else 0.85 if valley else 1.02
        else:
            raise ValueError(shape)
        weights.append(w)

    w_sum = sum(weights)
    hourly_h = [total_contract * w / w_sum for w in weights]
    market_base = actual_daily_mwh * (1.0 - mech_deduction_ratio)
    net_ratio = total_contract / market_base if market_base > 0 else 0.0
    over_mwh = max(
        0.0,
        0.80 * market_base - total_contract,
        total_contract - 1.20 * market_base,
    )
    penalty_rate = round(coal_benchmark_per_mwh * 0.30, 4)  # 115.32 CNY/MWh
    _ = prev_year_daily_mwh  # checked separately for >=50% annual guarantee rule
    return hourly_h, net_ratio, over_mwh * penalty_rate


def settlement(
    h: float,
    contract_price: float,
    q_da: float,
    da_price: float,
    actual: float,
    rt_price: float,
) -> tuple[float, float, float, float]:
    """Return (contract, DA residual, RT residual, total) in wholesale 3-part settlement."""
    c_contract = h * contract_price
    c_da = (q_da - h) * da_price
    c_rt = (actual - q_da) * rt_price
    total = c_contract + c_da + c_rt
    cfd_total = (
        actual * rt_price
        + h * (contract_price - da_price)
        + q_da * (da_price - rt_price)
    )
    assert isclose(total, cfd_total, abs_tol=1e-9)
    return c_contract, c_da, c_rt, total


def plan_cost(
    plan: Sequence[float],
    rows: Sequence[SettlementRow] = FOUR_HOUR_ROWS,
) -> float:
    """Evaluate total 4-hour wholesale cost for a candidate DA bid sequence."""
    return sum(
        settlement(h, k, q, p_da, y, p_rt)[-1]
        for q, (h, k, _, p_da, y, p_rt) in zip(plan, rows, strict=True)
    )


def tail_mean(
    costs: Sequence[float],
    weights: Sequence[float],
    alpha: float,
) -> float:
    """Weighted average of the worst (1-alpha) probability mass (exact discrete CVaR)."""
    if not (
        len(costs) == len(weights)
        and 0.0 < alpha < 1.0
        and all(w >= 0.0 for w in weights)
        and sum(weights) > 0.0
    ):
        raise ValueError("Invalid costs, probabilities or alpha")
    w_sum = sum(weights)
    norm_w = [w / w_sum for w in weights]
    remaining, total = 1.0 - alpha, 0.0
    for cost, weight in sorted(zip(costs, norm_w, strict=True), reverse=True):
        take = min(weight, remaining)
        total += take * cost
        remaining -= take
        if remaining <= 1e-12:
            break
    return total / (1.0 - alpha)


def mill_options(
    start_cost: float,
    min_up: int = 1,
) -> Iterator[tuple[float, tuple[int, ...]]]:
    """Enumerate feasible 4-hour cement grinding mill binary schedules."""
    demand, prices = [0, 40, 0, 40], [360.0, 480.0, 160.0, 230.0]
    for schedule in product((0, 1), repeat=4):
        inv, prev, starts, feasible = 0, 0, 0, True
        for t, on in enumerate(schedule):
            inv += 40 * on - demand[t]
            if not 0 <= inv <= 80:
                feasible = False
            if on > prev:
                starts += 1
                if t + min_up > 4 or not all(schedule[t : t + min_up]):
                    feasible = False
            prev = on
        if feasible and inv == 0:
            bill = 2.0 * sum(on * p for on, p in zip(schedule, prices, strict=True))
            yield bill + starts * start_cost, schedule


def latest_asof(
    records: Iterable[ForecastRecord],
    cutoff: datetime,
) -> ForecastRecord | None:
    """Return latest forecast version satisfying available_at <= cutoff."""
    eligible = [row for row in records if row[0] <= cutoff]
    return max(eligible, key=lambda row: (row[1], row[0])) if eligible else None


def run_verification() -> None:
    """Execute full numerical assertions across Chapters 02-12."""
    # 1. Chapter 02: Two-zone exact LP clearing (congested, reverse uncongested, solar curtail)
    congested = two_zone_lp_clearing(
        30, 80, 100, 200, 70, 450, solar_a=0, line_limit=40
    )
    reverse_ok = two_zone_lp_clearing(
        30, 30, 100, 450, 100, 200, solar_a=0, line_limit=40
    )
    solar_curt = two_zone_lp_clearing(
        30, 80, 100, 200, 70, 450, solar_a=80, line_limit=40
    )
    assert congested == (32000.0, 200.0, 450.0)
    assert reverse_ok == (12000.0, 200.0, 200.0)
    assert solar_curt == (18000.0, 0.0, 450.0)
    print(
        "Two-zone LP clearing (congested / reverse uncongested):",
        congested,
        reverse_ok,
    )

    # 2. Chapter 03: Mid-long-term 24h curve decomposition & Anhui 80%-120% band
    hourly_h, ratio_ok, pen_ok = mlt_24h_decomposition(
        132.0, 84.0, 240.0, mech_deduction_ratio=0.0
    )
    _, ratio_mech, pen_mech = mlt_24h_decomposition(
        132.0, 120.0, 240.0, mech_deduction_ratio=0.20
    )
    assert (
        isclose(sum(hourly_h), 216.0)
        and isclose(ratio_ok, 0.90)
        and isclose(pen_ok, 0.0)
    )
    assert isclose(ratio_mech, 252.0 / 192.0) and isclose(
        pen_mech, 21.6 * 115.32, rel_tol=1e-6
    )
    print(
        f"MLT 24h decomposition (total / ratio / penalty): {sum(hourly_h):.1f} {ratio_ok:.2f} {pen_ok:.2f}"
    )

    # 3. Chapter 04 & 06: Four-hour 3-part settlement & MAE vs bill paradox
    charges = [settlement(*row) for row in FOUR_HOUR_ROWS]
    assert charges == [
        (2800.0, 300.0, -260.0, 2840.0),
        (2040.0, 320.0, 90.0, 2450.0),
        (2800.0, 800.0, 700.0, 4300.0),
        (2660.0, 460.0, 1000.0, 4120.0),
    ]
    assert [int(sum(col)) for col in zip(*charges, strict=True)] == [
        10300,
        1880,
        1530,
        13710,
    ]
    actuals = [row[4] for row in FOUR_HOUR_ROWS]
    c_oracle = int(plan_cost(actuals))
    c_model_a = int(plan_cost([8, 9, 10, 10]))
    c_strat_b = int(plan_cost([8, 8, 11, 9]))
    assert (c_oracle, c_model_a, c_strat_b) == (13360, 13660, 13330)
    print("Four-hour settlement:", int(sum(c[-1] for c in charges)))
    print("Oracle/forecast A/forecast B:", c_oracle, c_model_a, c_strat_b)

    # Observed NYISO CAPITL (PTID 61757, 2026-12-15 EST) Decimal verification
    for da_s, rt_s, exp_s in [
        ("36.95", "38.56", "408.06"),
        ("47.18", "42.54", "514.34"),
    ]:
        da_d, rt_d, exp_d = map(Decimal, (da_s, rt_s, exp_s))
        assert Decimal(10) * da_d + rt_d == exp_d

    # 4. Chapter 07 & 08: Covariance & CVaR95 / CVaR80 dual switch points
    weights = (0.55, 0.35, 0.10)
    states = [(9.0, 200.0), (10.0, 450.0), (11.0, 1000.0)]
    e_g = sum(w * (y - 10.0) for w, (y, _) in zip(weights, states, strict=True))
    e_d = sum(w * (p - 400.0) for w, (_, p) in zip(weights, states, strict=True))
    e_gd = sum(
        w * (y - 10.0) * (p - 400.0) for w, (y, p) in zip(weights, states, strict=True)
    )
    assert isclose(e_g * e_d, 14.625) and isclose(e_gd - e_g * e_d, 155.375)

    risk_results: list[tuple[int, float, float, float]] = []
    for q in (9, 10, 11):
        costs = [settlement(8.0, 350.0, float(q), 400.0, y, p)[-1] for y, p in states]
        mean = sum(w * c for w, c in zip(weights, costs, strict=True))
        cvar95 = tail_mean(costs, weights, 0.95)
        cvar80 = tail_mean(costs, weights, 0.80)
        risk_results.append((q, mean, cvar95, cvar80))
        print(f"Risk: Q={q}, mean={mean:.2f}, CVaR95={cvar95:.2f}, CVaR80={cvar80:.2f}")

    expected_risk = [
        (9, 3557.5, 5200.0, 4425.0),
        (10, 3590.0, 4600.0, 4100.0),
        (11, 3622.5, 4000.0, 3800.0),
    ]
    for got, exp in zip(risk_results, expected_risk, strict=True):
        assert all(isclose(a, b) for a, b in zip(got, exp, strict=True))
    assert min(risk_results, key=lambda r: r[1])[0] == 9
    assert min(risk_results, key=lambda r: r[1] + 0.10 * r[2])[0] == 11
    # At alpha=0.80 and lambda=0.105, Q=10 uniquely wins (4020.50 < 4021.50 < 4022.125)
    assert min(risk_results, key=lambda r: r[1] + 0.105 * r[3])[0] == 10

    # 5. Chapter 09: Cement mill discrete MILP enumeration & battery efficiency
    best_mill_80 = min(mill_options(80.0))
    assert best_mill_80 == (1200.0, (1, 0, 1, 0))
    assert min(mill_options(80.0, min_up=2)) == (1360.0, (0, 1, 1, 0))
    assert min(mill_options(250.0)) == (1530.0, (0, 1, 1, 0))
    assert isclose(0.81 * (450.0 - 50.0) - 180.0, 144.0)
    assert isclose(0.81 * (260.0 - 50.0) - 180.0, -9.90)
    print("Mill with start cost 80:", (int(best_mill_80[0]), best_mill_80[1]))

    # 6. Chapter 05: D-1 (2027-01-09 09:30) as-of join & metamorphic invariance
    parse = datetime.fromisoformat
    cutoff = parse("2027-01-09T09:30:00+08:00")
    early = (parse("2027-01-09T07:10:00+08:00"), 1, 32.0)
    late = (parse("2027-01-09T09:35:00+08:00"), 2, 36.0)
    mutated_late = (late[0], late[1], 99.0)
    assert latest_asof([early, late], cutoff) == early
    moved = (parse("2027-01-09T09:29:00+08:00"), 2, 36.0)
    assert latest_asof([early, moved], cutoff) == moved
    profile, _, _ = mlt_24h_decomposition(132, 84, 240, shape="solar-dip")
    assert [round(profile[i], 4) for i in (12, 18)] == [4.856, 11.6732]
    assert latest_asof([moved, (cutoff, 1, 32.0)], cutoff) == moved
    assert settlement(8, 350, 10, 400, 11, 700)[3] == 4300
    assert settlement(8, 350, 10, 400, 11, 300)[3] == 3900
    cap = (
        Decimal("360.79") * Decimal("0.8")
        + Decimal(372) * Decimal("0.2")
        + 5
        + Decimal(372) * Decimal(".016")
    )
    assert cap == Decimal("373.984")
    assert (cap * 38).quantize(Decimal(".01")) == Decimal("14211.39")
    totals = [0] * 4
    for i in range(31 * 24):
        day, h = divmod(i, 24)
        if day >= 14 and h in (19, 20):
            band = 0
        elif 15 <= h < 23:
            band = 1
        elif h < 6 or h in (12, 13, 23):
            band = 3
        else:
            band = 2
        totals[band] += 10
    assert totals == [340, 2140, 2170, 2790]
    assert (
        sum(q * p for q, p in zip(totals, [12072, 10278, 6175, 3167], strict=True))
        == 48335080
    )
    assert latest_asof([early, mutated_late], cutoff) == early
    assert latest_asof([late], cutoff) is None
    assert latest_asof([early, late], parse("2027-01-09T09:40:00+08:00")) == late
    print("All checks passed.")


if __name__ == "__main__":
    run_verification()
