"""Step 4: SciPy HiGHS 24h Stochastic CVaR + Cement Mill & Storage MILP + A/B/C/D Attribution."""

from __future__ import annotations

from dataclasses import dataclass

import numpy as np
from scipy.optimize import Bounds, LinearConstraint, milp
from scipy.sparse import lil_matrix

from step1_asof_dataset import DailyMarketTruth
from step2_forecast_benchmark import ForecastBundle
from step3_joint_scenarios import JointScenarioSet, generate_joint_scenarios


@dataclass(frozen=True)
class DailyDispatchPlan:
    """Co-optimized 24h day-ahead bid, cement mill binary schedule, and battery storage flows."""

    q_da: np.ndarray  # [24] MWh day-ahead procurement bid
    mill_on: np.ndarray  # [24] {0, 1} 2 MW cement grinding mill status
    batt_chg: np.ndarray  # [24] MW charging power from grid
    batt_dis: np.ndarray  # [24] MW discharging power to plant bus
    objective: float | None = None
    fallback: bool = False


@dataclass(frozen=True)
class AttributionReport:
    """A/B/C/D single-variable orthogonal attribution & Go-Live gate results over test window."""

    cost_a_baseline: float
    cost_b_forecast_only: float
    cost_c_policy_only: float
    cost_d_full_stack: float
    cvar90_a: float
    cvar90_d: float
    unit_cost_a: float
    unit_cost_d: float
    zero_constraint_violations: bool
    days: list[dict]


def default_rigid_mill_and_battery() -> tuple[np.ndarray, np.ndarray, np.ndarray]:
    """Unoptimized fixed daytime mill schedule (09:00-12:00 & 14:00-17:00) and idle battery."""
    mill = np.zeros(24, dtype=float)
    mill[[9, 10, 11, 12, 14, 15, 16, 17]] = 1.0  # 8h * 40 t/h = 320 t daily cement demand
    return mill, np.zeros(24, dtype=float), np.zeros(24, dtype=float)


def clawback(q, y, spread, band=0.15, daily=False):
    """Hourly teaching model. daily=True demonstrates signed daily netting only."""
    if band is None:
        return 0.0
    if not 0 <= band < 1:
        raise ValueError("invalid tolerance")
    excess = np.sign(q - y) * np.maximum(np.abs(q - y) - band * y, 0.0)
    gains = excess * spread
    return float(max(gains.sum(), 0.0) if daily else np.maximum(gains, 0).sum())


def violations(plan):
    """Independent engineering audit. Hours 00..23, initially off, empty silo and battery."""
    x, c, d, q = plan.mill_on, plan.batt_chg, plan.batt_dis, plan.q_da
    if any(v.shape != (24,) or not np.isfinite(v).all() for v in [x, c, d, q]):
        return ["shape/finite"]
    bad = []
    eps = 1e-6
    if np.any((x != 0) & (x != 1)):
        bad.append("binary mill")
    if np.any((q < -eps) | (q > 20 + eps)):
        bad.append("bid 0..20")
    if np.any((c < -eps) | (d < -eps) | (c > 1.5 + eps) | (d > 1.5 + eps)):
        bad.append("converter 0..1.5")
    if np.any((c > eps) & (d > eps)):
        bad.append("charge and discharge")
    inventory = soc = 0.0
    for h in range(24):
        if x[h] and (h == 0 or not x[h - 1]) and (h == 23 or not x[h + 1]):
            bad.append(f"min_up at {h}")
        inventory += 40 * x[h] - {11: 120, 17: 120, 23: 80}.get(h, 0)
        soc += 0.9 * c[h] - d[h] / 0.9
        if not -eps <= inventory <= 160 + eps:
            bad.append(f"silo at {h}")
        if not -eps <= soc <= 4 + eps:
            bad.append(f"soc at {h}")
    if abs(inventory) > eps or abs(soc) > 1e-5:
        bad.append("terminal")
    return bad


def evaluate_realized_daily_bill(
    plan: DailyDispatchPlan,
    h_contract: np.ndarray,
    k_price: float,
    p_da: np.ndarray,
    p_rt: np.ndarray,
    realized_rigid_load: np.ndarray,
    mill_startup_cost: float = 80.0,
    batt_deg_cost: float = 50.0,
    clawback_band: float | None = 0.15,
) -> tuple[float, float, bool]:
    """Single-day synthetic wholesale procurement plus operating expenses."""
    realized_total_load = realized_rigid_load + 2.0 * plan.mill_on + plan.batt_chg - plan.batt_dis
    c_mlt = np.sum(h_contract * k_price)
    c_da = np.sum((plan.q_da - h_contract) * p_da)
    c_rt = np.sum((realized_total_load - plan.q_da) * p_rt)

    c_clawback = clawback(plan.q_da, realized_total_load, p_rt - p_da, clawback_band)

    prev_on = np.concatenate([[0.0], plan.mill_on[:-1]])
    starts = float(np.sum(np.maximum(plan.mill_on - prev_on, 0.0)))
    c_ops = starts * mill_startup_cost + float(np.sum(plan.batt_dis * batt_deg_cost))

    total_bill = float(c_mlt + c_da + c_rt + c_clawback + c_ops)
    return total_bill, float(np.sum(realized_total_load)), not violations(plan)


def solve_daily_cvar_flex_milp(
    h_contract: np.ndarray,
    k_price: float,
    pred_da_price: np.ndarray,
    scen_rigid_load: np.ndarray,  # [S, 24]
    scen_rt_price: np.ndarray,  # [S, 24]
    alpha: float = 0.90,
    lam: float = 0.25,
    clawback_band: float | None = 0.15,
    time_limit: float = 30.0,
) -> DailyDispatchPlan:
    """Co-optimize 24h Q_DA + cement mill/storage MILP + Rockafellar-Uryasev CVaR via HiGHS."""
    s_cnt = scen_rigid_load.shape[0]
    if (
        not s_cnt
        or not 0 < alpha < 1
        or lam < 0
        or (clawback_band is not None and not 0 <= clawback_band < 1)
    ):
        raise ValueError("invalid scenario count, risk or band")
    if (
        scen_rt_price.shape != (s_cnt, 24)
        or scen_rigid_load.shape != (s_cnt, 24)
        or pred_da_price.shape != (24,)
        or h_contract.shape != (24,)
        or not all(
            np.isfinite(v).all()
            for v in (scen_rt_price, scen_rigid_load, pred_da_price, h_contract)
        )
    ):
        raise ValueError("invalid input matrix")
    p_prob = 1.0 / s_cnt

    # For known spread only one hinge can be positive. One epigraph per hour/scenario.
    # [0..24): Q_DA (cont) | [24..48): x_mill (bin) | [48..72): u_start (cont>=0)
    # [72..96): p_chg (cont) | [96..120): p_dis (cont) | [120..144): b_chg (bin)
    # [144]: eta (cont, free) | [145..145+S): z_s (cont>=0)
    idx_w = 145 + s_cnt
    n_hinges = 24 * s_cnt if clawback_band is not None else 0
    n_vars = idx_w + n_hinges
    idx_q, idx_x, idx_u = 0, 24, 48
    idx_chg, idx_dis, idx_b = 72, 96, 120
    idx_eta, idx_z = 144, 145

    mean_rt = np.mean(scen_rt_price, axis=0)
    c_obj = np.zeros(n_vars, dtype=float)
    # Expected value objective terms: E[C_s] = const + sum_t [ (P_DA - E[P_RT])*Q_DA
    #   + 2*E[P_RT]*x_t + 80*u_t + E[P_RT]*p_chg + (50 - E[P_RT])*p_dis ]
    c_obj[idx_q : idx_q + 24] = pred_da_price - mean_rt
    c_obj[idx_x : idx_x + 24] = 2.0 * mean_rt
    c_obj[idx_u : idx_u + 24] = 80.0
    c_obj[idx_chg : idx_chg + 24] = mean_rt
    c_obj[idx_dis : idx_dis + 24] = 50.0 - mean_rt
    c_obj[idx_eta] = lam
    c_obj[idx_z : idx_z + s_cnt] = lam * p_prob / (1.0 - alpha)

    c_obj[idx_w:] = p_prob
    integrality = np.zeros(n_vars, dtype=int)
    integrality[idx_x : idx_x + 24] = 1
    integrality[idx_b : idx_b + 24] = 1

    # Illustrative 20 MW operating limit, 1 h slots. Daily independent boundary.
    lb = np.zeros(n_vars, dtype=float)
    ub = np.full(n_vars, np.inf, dtype=float)
    ub[:24] = 20.0
    ub[idx_x : idx_x + 24] = 1.0
    ub[idx_u : idx_u + 24] = 1.0
    ub[idx_chg : idx_chg + 24] = 1.5  # 1.5 MW max battery converter rating
    ub[idx_dis : idx_dis + 24] = 1.5
    ub[idx_b : idx_b + 24] = 1.0
    ub[idx_u + 23] = 0.0  # no new start in the last hour
    lb[idx_eta] = -np.inf if lam > 0 else 0.0
    if lam == 0:
        ub[idx_eta] = 0.0

    # Total linear constraints:
    # 24 (silo) + 24 (mill start) + 24 (min_up=2) + 24 (battery SOC) + 48 (chg/dis mutex) + S (CVaR)
    n_rows = 24 * 8 + s_cnt + n_hinges
    mat = lil_matrix((n_rows, n_vars), dtype=float)
    lhs = np.full(n_rows, -np.inf, dtype=float)
    rhs = np.full(n_rows, np.inf, dtype=float)
    r = 0

    # 1. Cement silo balance: 0 <= sum_{k<=t} 40*x_k - cum_demand[t] <= 160, final == 0
    hourly_demand_t = np.zeros(24)
    hourly_demand_t[[11, 17, 23]] = [120.0, 120.0, 80.0]
    cum_d = np.cumsum(hourly_demand_t)
    for t in range(24):
        mat[r, idx_x : idx_x + t + 1] = 40.0
        lhs[r] = cum_d[t]
        rhs[r] = cum_d[t] if t == 23 else cum_d[t] + 160.0
        r += 1

    # 2. Mill startup indicator: x_t - x_{t-1} - u_t <= 0
    for t in range(24):
        mat[r, idx_x + t] = 1.0
        if t > 0:
            mat[r, idx_x + t - 1] = -1.0
        mat[r, idx_u + t] = -1.0
        rhs[r] = 0.0
        r += 1

    # Exactly one start at a 0->1 transition, even if startup were free.
    for t in range(24):
        mat[r, idx_u + t] = 1
        mat[r, idx_x + t] = -1
        rhs[r] = 0
        r += 1
        mat[r, idx_u + t] = 1
        if t:
            mat[r, idx_x + t - 1] = 1
        rhs[r] = 1
        r += 1

    # 3. Minimum continuous up-time min_up = 2h: sum_{k=t..min(t+1,23)} x_k - L_eff * u_t >= 0
    for t in range(24):
        end = min(t + 2, 24)
        mat[r, idx_x + t : idx_x + end] = 1.0
        mat[r, idx_u + t] = -float(end - t)
        lhs[r] = 0.0
        r += 1

    # 4. Battery SOC dynamics: 0 <= sum_{k<=t} (0.9*chg_k - dis_k/0.9) <= 4.0 MWh, cyclic end == 0
    for t in range(24):
        mat[r, idx_chg : idx_chg + t + 1] = 0.90
        mat[r, idx_dis : idx_dis + t + 1] = -1.0 / 0.90
        lhs[r] = 0.0
        rhs[r] = 0.0 if t == 23 else 4.0
        r += 1

    # 5. Prevent simultaneous charge & discharge under negative/volatile prices
    for t in range(24):
        mat[r, idx_chg + t] = 1.0
        mat[r, idx_b + t] = -1.5
        rhs[r] = 0.0
        r += 1

        mat[r, idx_dis + t] = 1.0
        mat[r, idx_b + t] = 1.5
        rhs[r] = 1.5
        r += 1

    # 6. Rockafellar-Uryasev CVaR constraints for each joint scenario s = 0..S-1:
    # C_s - eta - z_s <= 0
    base_mlt_const = float(np.sum(h_contract * (k_price - pred_da_price)))
    for s in range(s_cnt):
        prt = scen_rt_price[s]
        const_s = base_mlt_const + float(np.sum(scen_rigid_load[s] * prt))
        mat[r, idx_q : idx_q + 24] = pred_da_price - prt
        mat[r, idx_x : idx_x + 24] = 2.0 * prt
        mat[r, idx_u : idx_u + 24] = 80.0
        mat[r, idx_chg : idx_chg + 24] = prt
        mat[r, idx_dis : idx_dis + 24] = 50.0 - prt
        mat[r, idx_eta] = -1.0
        mat[r, idx_z + s] = -1.0
        if n_hinges:
            mat[r, idx_w + 24 * s : idx_w + 24 * (s + 1)] = 1
        rhs[r] = -const_s
        r += 1

    if clawback_band is not None:
        # w >= spread * (q - (1 + sign(spread) * band) * Y), w >= 0
        for s in range(s_cnt):
            for t, delta in enumerate(scen_rt_price[s] - pred_da_price):
                a = delta * (1 + np.sign(delta) * clawback_band)
                mat[r, idx_q + t] = delta
                mat[r, idx_x + t] = -2 * a
                mat[r, idx_chg + t] = -a
                mat[r, idx_dis + t] = a
                mat[r, idx_w + 24 * s + t] = -1
                rhs[r] = a * scen_rigid_load[s, t]
                r += 1
    assert r == n_rows
    res = milp(
        c=c_obj,
        options={"time_limit": time_limit, "mip_rel_gap": 1e-7},
        integrality=integrality,
        bounds=Bounds(lb, ub),
        constraints=LinearConstraint(mat.tocsc(), lhs, rhs),
    )
    if res.status == 1:
        fixed, c, d = default_rigid_mill_and_battery()
        plan = DailyDispatchPlan(
            np.clip(scen_rigid_load.mean(0) + 2 * fixed, 0, 20), fixed, c, d, fallback=True
        )
        if violations(plan):
            raise RuntimeError("No safe fixed schedule")
        return plan
    if not res.success:
        raise RuntimeError(res.message)
    sol = res.x
    return DailyDispatchPlan(
        objective=float(
            res.fun + base_mlt_const + np.mean(np.sum(scen_rigid_load * scen_rt_price, axis=1))
        ),
        q_da=sol[idx_q : idx_q + 24],
        mill_on=np.round(sol[idx_x : idx_x + 24]),
        batt_chg=sol[idx_chg : idx_chg + 24],
        batt_dis=sol[idx_dis : idx_dis + 24],
    )


def discrete_cvar(daily_costs: np.ndarray, alpha: float = 0.90) -> float:
    """Empirical worst (1-alpha) tail average across test days."""
    n = len(daily_costs)
    weights = np.full(n, 1.0 / n)
    rem, tot = 1.0 - alpha, 0.0
    for c_val, w_val in sorted(zip(daily_costs, weights, strict=True), reverse=True):
        take = min(float(w_val), rem)
        tot += take * float(c_val)
        rem -= take
        if rem <= 1e-12:
            break
    return tot / (1.0 - alpha)


def run_abcd_replay(
    truth: DailyMarketTruth,
    fb: ForecastBundle,
    joint: JointScenarioSet,
    days_limit: int = 20,
) -> AttributionReport:
    """Execute 2x2 orthogonal A/B/C/D replay across all 20 out-of-sample test days."""
    test_days = np.arange(fb.test_start, truth.n_days)[:days_limit]
    fixed_mill, zero_chg, zero_dis = default_rigid_mill_and_battery()

    bills_a, bills_b, bills_c, bills_d = [], [], [], []
    mwh_a_total, mwh_d_total = 0.0, 0.0
    all_feasible = True

    days = []
    baseline = generate_joint_scenarios(truth, fb, joint.load_scenarios.shape[1], baseline=True)
    for i, d in enumerate(test_days):
        h_c = truth.mlt_contract_mwh[d]
        p_da_true = truth.da_price[d]
        p_rt_true = truth.rt_price[d]
        y_rigid = truth.rigid_load_mwh[d]

        # Group A: F0 Seasonal Naive + P0 deterministic fixed-schedule bid
        plan_a = DailyDispatchPlan(
            q_da=np.clip(fb.naive_load[i] + 2.0 * fixed_mill, 0, 20),
            mill_on=fixed_mill,
            batt_chg=zero_chg,
            batt_dis=zero_dis,
        )
        # Group B: F1 L1-LAD forecast + P0 deterministic fixed-schedule bid
        plan_b = DailyDispatchPlan(
            q_da=np.clip(fb.lad_load[i] + 2.0 * fixed_mill, 0, 20),
            mill_on=fixed_mill,
            batt_chg=zero_chg,
            batt_dis=zero_dis,
        )
        # Group C: F0 Seasonal Naive scenarios + P1 HiGHS CVaR & Mill/Battery MILP
        naive_l_scen = baseline.load_scenarios[i]
        naive_rt_scen = baseline.rt_price_scenarios[i]
        from time import perf_counter

        start = perf_counter()
        plan_c = solve_daily_cvar_flex_milp(
            h_c, truth.mlt_price, fb.naive_da_price[i], naive_l_scen, naive_rt_scen
        )
        # Group D: F1+Joint Scenarios + P1 HiGHS CVaR & Mill/Battery MILP
        middle = perf_counter()
        plan_d = solve_daily_cvar_flex_milp(
            h_c,
            truth.mlt_price,
            fb.lad_da_price[i],
            joint.load_scenarios[i],
            joint.rt_price_scenarios[i],
        )

        stop = perf_counter()
        ca, ma, ok_a = evaluate_realized_daily_bill(
            plan_a, h_c, truth.mlt_price, p_da_true, p_rt_true, y_rigid
        )
        cb, _, ok_b = evaluate_realized_daily_bill(
            plan_b, h_c, truth.mlt_price, p_da_true, p_rt_true, y_rigid
        )
        cc, _, ok_c = evaluate_realized_daily_bill(
            plan_c, h_c, truth.mlt_price, p_da_true, p_rt_true, y_rigid
        )
        cd, md, ok_d = evaluate_realized_daily_bill(
            plan_d, h_c, truth.mlt_price, p_da_true, p_rt_true, y_rigid
        )
        all_feasible = all_feasible and ok_a and ok_b and ok_c and ok_d
        details = []
        for t in range(24):
            q = plan_d.q_da[t]
            y = y_rigid[t] + 2 * plan_d.mill_on[t] + plan_d.batt_chg[t] - plan_d.batt_dis[t]
            details.append(
                dict(
                    hour=t,
                    q=q,
                    rigid=y_rigid[t],
                    H=h_c[t],
                    Pda=p_da_true[t],
                    Prt=p_rt_true[t],
                    load=y,
                    mill=plan_d.mill_on[t],
                    charge=plan_d.batt_chg[t],
                    discharge=plan_d.batt_dis[t],
                    contract=h_c[t] * truth.mlt_price,
                    da=(q - h_c[t]) * p_da_true[t],
                    rt=(y - q) * p_rt_true[t],
                    recovery=clawback(q, y, p_rt_true[t] - p_da_true[t]),
                    ops=80 * max(0, plan_d.mill_on[t] - (plan_d.mill_on[t - 1] if t else 0))
                    + 50 * plan_d.batt_dis[t],
                )
            )
        assert np.isclose(
            sum(
                sum(row[k] for k in ("contract", "da", "rt", "recovery", "ops")) for row in details
            ),
            cd,
            atol=1e-6,
            rtol=0,
        )
        days.append(
            dict(
                day=int(d),
                seconds=[middle - start, stop - middle],
                feasible=[bool(x) for x in (ok_a, ok_b, ok_c, ok_d)],
                A=ca,
                B=cb,
                C=cc,
                D=cd,
                interaction=cb + cc - ca - cd,
                fallback=[plan_c.fallback, plan_d.fallback],
                hourly_D=details,
            )
        )
        bills_a.append(ca)
        bills_b.append(cb)
        bills_c.append(cc)
        bills_d.append(cd)
        mwh_a_total += ma
        mwh_d_total += md

    arr_a, arr_b, arr_c, arr_d = map(np.array, (bills_a, bills_b, bills_c, bills_d))
    assert all_feasible, "Hard physical constraint violation detected!"
    return AttributionReport(
        cost_a_baseline=float(np.sum(arr_a)),
        cost_b_forecast_only=float(np.sum(arr_b)),
        cost_c_policy_only=float(np.sum(arr_c)),
        cost_d_full_stack=float(np.sum(arr_d)),
        cvar90_a=discrete_cvar(arr_a, 0.90),
        cvar90_d=discrete_cvar(arr_d, 0.90),
        unit_cost_a=float(np.sum(arr_a) / mwh_a_total),
        unit_cost_d=float(np.sum(arr_d) / mwh_d_total),
        zero_constraint_violations=all_feasible,
        days=days,
    )
