import unittest

from pricing import estimate_repair, normalize_segment, normalize_workshop


class EstimateRepairTests(unittest.TestCase):
    def test_dent_lookup_varies_by_workshop_and_segment(self):
        compact_gen = estimate_repair("dent", "general", "compact")
        suv_gen = estimate_repair("dent", "general", "suv")
        premium_auth = estimate_repair("dent", "authorized", "premium")

        self.assertTrue(compact_gen["available"])
        self.assertEqual((compact_gen["minimum"], compact_gen["maximum"]), (350000, 600000))
        self.assertFalse(compact_gen["openEndedMax"])

        self.assertTrue(suv_gen["available"])
        self.assertEqual((suv_gen["minimum"], suv_gen["maximum"]), (600000, 800000))

        self.assertTrue(premium_auth["available"])
        self.assertEqual((premium_auth["minimum"], premium_auth["maximum"]), (1600000, 1900000))
        self.assertTrue(premium_auth["openEndedMax"])
        self.assertGreaterEqual(len(premium_auth["sources"]), 2)

    def test_scratch_lookup_matches_spec_ranges(self):
        compact_gen = estimate_repair("scratch", "general", "compact")
        mpv_auth = estimate_repair("scratch", "authorized", "mpv_sedan")

        self.assertEqual((compact_gen["minimum"], compact_gen["maximum"]), (200000, 600000))
        self.assertEqual((mpv_auth["minimum"], mpv_auth["maximum"]), (700000, 1500000))
        self.assertEqual(mpv_auth["unit"], "per panel")

    def test_crack_option_a_is_unavailable_without_zero_cost(self):
        for workshop in ("general", "authorized"):
            for segment in ("compact", "mpv_sedan", "suv", "premium"):
                estimate = estimate_repair("crack", workshop, segment)
                self.assertFalse(estimate["available"])
                self.assertIsNone(estimate["minimum"])
                self.assertIsNone(estimate["maximum"])
                self.assertTrue(estimate["reason"])

    def test_glass_shatter_is_available_for_general_and_authorized(self):
        general = estimate_repair("glass shatter", "general", "mpv_sedan")
        authorized = estimate_repair("glass shatter", "authorized", "premium")

        self.assertTrue(general["available"])
        self.assertEqual((general["minimum"], general["maximum"]), (550000, 6000000))
        self.assertFalse(general["openEndedMax"])

        self.assertTrue(authorized["available"])
        self.assertEqual((authorized["minimum"], authorized["maximum"]), (500000, 6000000))
        self.assertTrue(authorized["openEndedMax"])
        self.assertGreaterEqual(len(authorized["sources"]), 2)

    def test_lamp_broken_is_unavailable_for_both_workshops(self):
        general = estimate_repair("lamp broken", "general", "compact")
        authorized = estimate_repair("lamp broken", "authorized", "compact")

        self.assertFalse(general["available"])
        self.assertFalse(authorized["available"])
        self.assertIsNone(general["minimum"])
        self.assertIsNone(authorized["minimum"])
        self.assertGreaterEqual(len(general["sources"]), 2)
        self.assertGreaterEqual(len(authorized["sources"]), 2)

    def test_tire_flat_is_available_only_for_general_workshop(self):
        general = estimate_repair("tire flat", "general", "suv")
        authorized = estimate_repair("tire flat", "authorized", "suv")

        self.assertTrue(general["available"])
        self.assertEqual((general["minimum"], general["maximum"]), (10000, 275000))
        self.assertEqual(general["unit"], "per titik tambalan")
        self.assertGreaterEqual(len(general["sources"]), 3)

        self.assertFalse(authorized["available"])
        self.assertIsNone(authorized["minimum"])
        self.assertGreaterEqual(len(authorized["sources"]), 1)

    def test_normalization_accepts_ids_and_labels(self):
        self.assertEqual(normalize_segment("compact"), "compact")
        self.assertEqual(normalize_segment("Compact / City Car / Hatchback"), "compact")
        self.assertEqual(normalize_segment("MPV / Sedan"), "mpv_sedan")
        self.assertEqual(normalize_segment("SUV"), "suv")
        self.assertEqual(normalize_segment("Premium / Mewah"), "premium")

        self.assertEqual(normalize_workshop("general"), "general")
        self.assertEqual(normalize_workshop("General Body Repair Workshop (Bengkel Umum)"), "general")
        self.assertEqual(normalize_workshop("authorized"), "authorized")
        self.assertEqual(normalize_workshop("Authorized Dealership Workshop (Bengkel Resmi)"), "authorized")


if __name__ == "__main__":
    unittest.main()
