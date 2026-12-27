"""Independent counterexamples, runnable with python -m unittest."""

import unittest
from dataclasses import replace

import numpy as np

from step1_asof_dataset import extract_asof_weather_matrix, generate_synthetic_market
from step2_forecast_benchmark import run_benchmark
from step3_joint_scenarios import generate_joint_scenarios
from step4_cvar_flex_milp import solve_daily_cvar_flex_milp


class Replay(unittest.TestCase):
    def test_unknown_evening_cannot_change_first_bid(self):
        truth = generate_synthetic_market()
        y = truth.rigid_load_mwh.copy()
        y[69, 18] += 5
        rt = truth.rt_price.copy()
        rt[69, 18] += 500

        def replay(t):
            f = run_benchmark(t)
            s = generate_joint_scenarios(t, f)
            plan = solve_daily_cvar_flex_milp(
                t.mlt_contract_mwh[70],
                t.mlt_price,
                f.lad_da_price[0],
                s.load_scenarios[0],
                s.rt_price_scenarios[0],
            )
            return f.q50_load[0], s.load_scenarios[0], s.rt_price_scenarios[0], plan.q_da

        for a, b in zip(
            replay(truth), replay(replace(truth, rigid_load_mwh=y, rt_price=rt)), strict=True
        ):
            np.testing.assert_allclose(a, b, atol=1e-7, rtol=0)

    def test_absent_forecast_is_not_zero(self):
        self.assertTrue(np.isnan(extract_asof_weather_matrix([], 1)[0]).all())

    def test_delivery_and_delayed_meter(self):
        from step2_forecast_benchmark import delivery_window

        steps, keep = delivery_window(7, 24)
        self.assertEqual(steps, 40)
        self.assertEqual(list(range(8, 8 + steps))[keep], list(range(24, 48)))
        t = generate_synthetic_market()
        t.observed_min[69, 7] += 120
        with self.assertRaisesRegex(ValueError, "unavailable lag"):
            run_benchmark(t)

    def test_old_revision_arriving_late(self):
        t = generate_synthetic_market()
        a, b = t.revisions[:2]
        a = replace(a, available_min=-871)
        b = replace(b, available_min=-875)
        self.assertEqual(extract_asof_weather_matrix([b, a], 1)[0][0, 0], b.temp_c)

    def test_bad_physical_plans_and_clawback(self):
        import step4_cvar_flex_milp as dispatch

        x, c, d = dispatch.default_rigid_mill_and_battery()
        k = np.ones(24)

        def audit():
            return dispatch.evaluate_realized_daily_bill(
                dispatch.DailyDispatchPlan(10 * k, x, c, d), 8 * k, 350, 400 * k, 400 * k, 9 * k
            )[2]

        self.assertTrue(audit())
        x[12] = 0
        x[23] = 1
        self.assertFalse(audit())
        x, c, d = dispatch.default_rigid_mill_and_battery()
        c[0] = 2
        d[1] = 1.62
        self.assertFalse(audit())
        self.assertAlmostEqual(
            dispatch.clawback(np.array([7, 7]), np.array([9, 9]), np.array([-200, 200])), 130
        )
        self.assertAlmostEqual(
            dispatch.clawback(
                np.array([7, 7]), np.array([9, 9]), np.array([-200, 200]), daily=True
            ),
            0,
        )

    def test_solver_and_settlement_match(self):
        import step4_cvar_flex_milp as dispatch

        t = generate_synthetic_market()
        loads = np.array([np.full(24, 7.0), np.full(24, 13.0)])
        prices = np.stack([np.full(24, 250.0), np.full(24, 700.0)])
        da = np.full(24, 400.0)
        for band in [0.15, None]:
            p = dispatch.solve_daily_cvar_flex_milp(
                t.mlt_contract_mwh[0], 350, da, loads, prices, clawback_band=band
            )
            bills = [
                dispatch.evaluate_realized_daily_bill(
                    p, t.mlt_contract_mwh[0], 350, da, r, y, clawback_band=band
                )[0]
                for r, y in zip(prices, loads, strict=True)
            ]
            self.assertAlmostEqual(p.objective, np.mean(bills) + 0.25 * max(bills), places=3)


class Emergency(unittest.TestCase):
    def test_forced_timeout(self):
        from unittest.mock import patch

        import step4_cvar_flex_milp as dispatch

        with patch.object(dispatch, "milp") as mock:
            mock.return_value.status = 1
            plan = dispatch.solve_daily_cvar_flex_milp(
                np.ones(24) * 8,
                350,
                np.ones(24) * 400,
                np.ones((2, 24)) * 9,
                np.ones((2, 24)) * 410,
            )
        self.assertTrue(plan.fallback)
        self.assertFalse(dispatch.violations(plan))
        np.testing.assert_allclose(plan.q_da, 9 + 2 * plan.mill_on)
