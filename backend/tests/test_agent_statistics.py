import unittest
from datetime import datetime, timezone, timedelta

from services.monitor_statistics import build_monitor_statistics


class MonitorStatisticsTests(unittest.TestCase):
    def test_calculates_uptime_for_selected_window(self):
        now = datetime.now(timezone.utc)
        history = [
            {"status": True, "timestamp": (now - timedelta(minutes=3)).timestamp()},
            {"status": False, "timestamp": (now - timedelta(minutes=2)).timestamp()},
            {"status": True, "timestamp": (now - timedelta(minutes=1)).timestamp()},
        ]

        result = build_monitor_statistics(
            {"status": True, "status_history": history},
            start=now - timedelta(minutes=4),
            end=now,
        )

        self.assertEqual(result["total_checks"], 3)
        self.assertEqual(result["successful_checks"], 2)
        self.assertEqual(result["failed_checks"], 1)
        self.assertAlmostEqual(result["uptime_percentage"], 66.67, places=2)
        self.assertEqual(result["current_status"], "up")

    def test_empty_window_does_not_divide_by_zero(self):
        result = build_monitor_statistics({"status": False, "status_history": []})
        self.assertEqual(result["total_checks"], 0)
        self.assertEqual(result["uptime_percentage"], 0.0)
        self.assertEqual(result["current_status"], "down")


if __name__ == "__main__":
    unittest.main()
