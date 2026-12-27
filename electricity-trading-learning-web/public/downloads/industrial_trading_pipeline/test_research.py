import unittest

from research_lab import capacity, recourse, spo, triangle


class Experiments(unittest.TestCase):
    def test_network(self):
        for rate in (0, 0.02):
            case = triangle(rate)
            self.assertAlmostEqual(sum(case["power"]), 70 + case["loss"])
            self.assertLess(
                max(abs(a - b) for a, b in zip(case["dual"], case["probe"], strict=True)), 1e-5
            )

    def test_information(self):
        r = recourse()
        self.assertLessEqual(r["wait_and_see"], r["adaptive"])
        self.assertLessEqual(r["adaptive"], r["fixed"])

    def test_storage(self):
        a = capacity()
        self.assertEqual([a["short"], a["long"]], [1, 3])
        self.assertGreaterEqual(a["multi_day"], a["daily_reset"])

    def test_decision(self):
        self.assertGreaterEqual(spo()["spo_regret"], 0)
