"""Run draft-only boundary checks after staging chillingBoundaryFixtures.sql as db/seed.sql.
All fixture inserts and automatic deviations are rolled back, including on failure.
"""
import subprocess
import unittest
from pathlib import Path


class ChillingBoundaryTest(unittest.TestCase):
    def check_boundary(self, suffix, minutes, temperature, status, deviation):
        root = Path(__file__).resolve().parents[2]
        self.assertTrue((root / "db/seed.sql").is_file(), "Stage the boundary fixtures in db/seed.sql first")
        result = subprocess.run(
            ["psql", "-X", "-At", "-v", "ON_ERROR_STOP=1"],
            input=f"""BEGIN;
\\i db/seed.sql
SELECT json_build_object('minutes',duration_minutes,'temperature',end_temp_c,'status',status,'deviation',deviation_id IS NOT NULL)
FROM public.chilling_records WHERE id='20000000-0000-4000-8000-{suffix:012d}';
ROLLBACK;
""",
            cwd=root, text=True, capture_output=True,
        )
        self.assertEqual(result.returncode, 0, result.stderr)
        import json
        row = next(json.loads(line) for line in result.stdout.splitlines() if line.startswith('{'))
        self.assertEqual(row, {"minutes": minutes, "temperature": temperature, "status": status, "deviation": deviation})
        print(f"{minutes} minuter, {temperature} °C: {status}; avvikelselänk={deviation}")

    def test_360_minutes_at_8_degrees_approved(self):
        self.check_boundary(4, 360, 8, "godkand", False)

    def test_361_minutes_deviation(self):
        self.check_boundary(5, 361, 8, "avvikelse", True)

    def test_8_point_1_degrees_deviation(self):
        self.check_boundary(6, 360, 8.1, "avvikelse", True)


if __name__ == "__main__":
    unittest.main()