import unittest

from pricing import estimate_repair


class EstimateRepairTests(unittest.TestCase):
    def test_body_repair_uses_workshop_specific_public_ranges(self):
        general = estimate_repair("dent", "General Body Repair Workshop")
        authorized = estimate_repair("dent", "Authorized Dealership Workshop")

        self.assertTrue(general["available"])
        self.assertTrue(authorized["available"])
        self.assertNotEqual(
            (general["minimum"], general["maximum"]),
            (authorized["minimum"], authorized["maximum"]),
        )
        self.assertGreaterEqual(len(general["sources"]), 2)

    def test_unavailable_price_does_not_return_a_zero_cost_estimate(self):
        estimate = estimate_repair("crack", "General Body Repair Workshop")

        self.assertFalse(estimate["available"])
        self.assertIsNone(estimate["minimum"])
        self.assertIsNone(estimate["maximum"])
        self.assertTrue(estimate["reason"])

    def test_only_supported_workshop_prices_are_available(self):
        estimate = estimate_repair("glass shatter", "Authorized Dealership Workshop")

        self.assertFalse(estimate["available"])
        self.assertIsNone(estimate["minimum"])
        self.assertGreaterEqual(len(estimate["sources"]), 2)

    def test_tire_estimate_is_limited_to_repairable_general_workshop_cases(self):
        general = estimate_repair("tire flat", "General Body Repair Workshop")
        authorized = estimate_repair("tire flat", "Authorized Dealership Workshop")

        self.assertTrue(general["available"])
        self.assertEqual(general["unit"], "per titik tambalan")
        self.assertGreaterEqual(len(general["sources"]), 2)
        self.assertFalse(authorized["available"])


if __name__ == "__main__":
    unittest.main()
