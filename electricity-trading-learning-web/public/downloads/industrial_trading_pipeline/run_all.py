"""One-command runner for the Jianghuai Cement 4-step electricity trading pipeline."""

from __future__ import annotations

import argparse

import numpy as np

from step1_asof_dataset import generate_synthetic_market, run_metamorphic_leakage_gate
from step2_forecast_benchmark import run_benchmark
from step3_joint_scenarios import generate_joint_scenarios
from step4_cvar_flex_milp import run_abcd_replay


def main() -> None:
    parser = argparse.ArgumentParser(
        description="Run 4-step industrial electricity trading pipeline"
    )
    parser.add_argument(
        "--enable-chronos2",
        action="store_true",
        help="Blend local chronos-forecasting zero-shot quantiles if installed",
    )
    args = parser.parse_args()

    # Step 1: 90-day 4-clock log & metamorphic anti-leakage verification
    truth = generate_synthetic_market(n_days=90, seed=2027)
    leak_stats = run_metamorphic_leakage_gate(truth)

    # Step 2: Same-snapshot rolling benchmark (20 test days = 480 hours)
    fb = run_benchmark(truth, val_start=35, test_start=70, enable_chronos2=args.enable_chronos2)
    y_test = truth.rigid_load_mwh[fb.test_start :]
    mae_naive = float(np.mean(np.abs(y_test - fb.naive_load)))
    mae_lear = float(np.mean(np.abs(y_test - fb.lear_load)))
    assert mae_lear < mae_naive, "Covariate-aware L1-LEAR must outperform Seasonal Naive!"

    # Step 3: S=200 paired 48-D day-block joint trajectories
    joint = generate_joint_scenarios(truth, fb, n_scenarios=200, seed=2027)
    assert joint.evening_cov_joint > joint.evening_cov_independent + 5.0

    # Step 4: SciPy HiGHS 24h CVaR + Cement Mill + Battery MILP & A/B/C/D attribution
    rep = run_abcd_replay(truth, fb, joint)
    assert rep.zero_constraint_violations
    assert rep.cost_d_full_stack < rep.cost_a_baseline

    g_forecast = rep.cost_a_baseline - rep.cost_b_forecast_only
    g_policy = rep.cost_a_baseline - rep.cost_c_policy_only
    g_total = rep.cost_a_baseline - rep.cost_d_full_stack
    g_synergy = g_total - g_forecast - g_policy

    print("=== [Scorecard 1/3] Temporal Gate & Point Forecast Benchmark (20 Days / 480h) ===")
    print(
        f"As-Of Metamorphic Max Diff: {leak_stats['invariance_max_diff']:.1f} | "
        f"Blocked Late Revisions: {int(leak_stats['v2_late_blocked_days'])}/{truth.n_days} days"
    )
    print(
        f"Rigid Load MAE -> G0 Seasonal Naive: {mae_naive:.3f} MWh | "
        f"G1 L1-LEAR (HiGHS): {mae_lear:.3f} MWh (Chronos-2 hook: {fb.used_chronos2})"
    )

    print("\n=== [Scorecard 2/3] Joint Scenario Calibration & Covariance Preservation ===")
    print(
        f"200-Scenario CRPS: {joint.mean_crps_load:.3f} MWh | "
        f"80% Interval PICP: {joint.picp_80_load * 100:.1f}%"
    )
    print(
        f"Evening Load-Price Covariance -> Paired Joint: {joint.evening_cov_joint:+.2f} vs "
        f"Independent Shuffle: {joint.evening_cov_independent:+.2f} CNY"
    )

    print("\n=== [Scorecard 3/3] A/B/C/D Orthogonal Attribution & Go-Live Gates (20-Day Bill) ===")
    print(
        f"Group A (F0 Naive  + P0 Fixed): {rep.cost_a_baseline:10,.2f} CNY "
        f"({rep.unit_cost_a:.2f} CNY/MWh)"
    )
    print(
        f"Group B (F1 LEAR   + P0 Fixed): {rep.cost_b_forecast_only:10,.2f} CNY "
        f"(Forecast Gain: {g_forecast:+,.2f} CNY)"
    )
    print(
        f"Group C (F0 Naive  + P1 MILP ): {rep.cost_c_policy_only:10,.2f} CNY "
        f"(Policy Gain:   {g_policy:+,.2f} CNY)"
    )
    print(
        f"Group D (F1+Joint  + P1 MILP ): {rep.cost_d_full_stack:10,.2f} CNY "
        f"(Total Savings: {g_total:+,.2f} CNY, Synergy: {g_synergy:+,.2f} CNY)"
    )
    print(
        f"Daily Worst-10% Tail CVaR90 -> Group A: {rep.cvar90_a:,.2f} CNY/day -> "
        f"Group D: {rep.cvar90_d:,.2f} CNY/day | "
        f"Hard Constraints OK: {rep.zero_constraint_violations}"
    )
    print("Pipeline verification completed successfully.")


if __name__ == "__main__":
    main()
