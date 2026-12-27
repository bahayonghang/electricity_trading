import unittest

import numpy as np

from forecast_lab import paired_ci, score
from market_cases import buyer, dispatch_case, seller


class Study(unittest.TestCase):
    def test_score(self):
        record = score(np.ones((3, 24)), np.zeros((3, 24)), np.ones((3, 24)))
        self.assertEqual(record["mae"], 1)
        self.assertEqual(paired_ci(np.ones(10)), [1, 1])

    def test_bids(self):
        self.assertEqual(buyer([0.55, 0.35, 0.1], False)["q"], 10)
        self.assertAlmostEqual(buyer([0.55, 0.35, 0.1], True)["q"], 10.8)
        self.assertEqual(seller(1200)["net"], -240)
        self.assertEqual(dispatch_case([0, 0, 1, 1])["status"], "fallback")
