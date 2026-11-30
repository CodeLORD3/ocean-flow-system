"""H1b gränsprov mot utkastets databas. Varje fall körs i en egen transaktion som återställs.
Mottagningsfallen kör exakt den mottagningsfråga som finns i den driftsatta haccp_day_get
(läst ur pg_get_functiondef), eftersom funktionen bara får anropas av inloggad personal.
"""
import json
import re
import subprocess
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
STORE = "30000000-0000-4000-8000-000000000002"


def psql(body):
    result = subprocess.run(["psql", "-X", "-At", "-v", "ON_ERROR_STOP=1"], input=body, cwd=ROOT, text=True, capture_output=True)
    assert result.returncode == 0, result.stderr
    return [l for l in result.stdout.splitlines() if l.startswith("{")]


def receiving_query():
    src = subprocess.run(["psql", "-X", "-At", "-c", "select pg_get_functiondef('public.haccp_day_get(uuid,date)'::regprocedure)"], text=True, capture_output=True, check=True).stdout
    block = re.search(r"title:='Mottagning \(OPRP 1\)';\n(SELECT .*?\n.*?\n.*?\);)\n", src, re.S).group(1)
    select = block.replace(" INTO rows,bad,missing", "")
    select = select.replace("ANY(ids)", f"ANY(ARRAY['{STORE}'::uuid])").replace("=d)", "=(now() AT TIME ZONE 'Europe/Stockholm')::date)")
    return select.rstrip(";")


class H1bBoundaryTest(unittest.TestCase):
    def test_cooking(self):
        for temp, status in ((75.0, "godkand"), (74.9, "avvikelse")):
            row = json.loads(psql(f"""BEGIN;
\\i src/test/haccpH1bBoundaryFixtures.sql
INSERT INTO public.cooking_records(id,lot_id,cook_start,cook_end,core_temp_c) VALUES('30000000-0000-4000-8000-000000000010','30000000-0000-4000-8000-000000000009',now()-interval '20 minutes',now(),{temp});
SELECT json_build_object('status',c.status,'deviation',d.title,'text',d.description) FROM public.cooking_records c LEFT JOIN public.deviations d ON d.id=c.deviation_id WHERE c.id='30000000-0000-4000-8000-000000000010';
ROLLBACK;""")[0])
            self.assertEqual(row["status"], status)
            if status == "avvikelse":
                self.assertEqual(row["deviation"], "Kokning under 75 grader")
            else:
                self.assertIsNone(row["deviation"])
            print(f"Kokning {temp} °C: {json.dumps(row, ensure_ascii=False)}")

    def test_chilling(self):
        for minutes, temp, status in ((240, 4.0, "godkand"), (241, 4.0, "avvikelse"), (240, 4.1, "avvikelse")):
            row = json.loads(psql(f"""BEGIN;
\\i src/test/haccpH1bBoundaryFixtures.sql
INSERT INTO public.chilling_records(id,lot_id,start_at,end_at,end_temp_c) VALUES('30000000-0000-4000-8000-000000000011','30000000-0000-4000-8000-000000000009','2026-11-30 08:00:00+01',timestamptz '2026-11-30 08:00:00+01'+interval '{minutes} minutes',{temp});
SELECT json_build_object('minutes',c.duration_minutes,'status',c.status,'deviation',d.description) FROM public.chilling_records c LEFT JOIN public.deviations d ON d.id=c.deviation_id WHERE c.id='30000000-0000-4000-8000-000000000011';
ROLLBACK;""")[0])
            self.assertEqual((row["minutes"], row["status"]), (minutes, status))
            self.assertEqual(row["deviation"] is not None, status == "avvikelse")
            print(f"Nedkylning {minutes} min, {temp} °C: {json.dumps(row, ensure_ascii=False)}")

    def test_receiving(self):
        query = receiving_query()
        cases = (("30000000-0000-4000-8000-000000000005", 2.0, False), ("30000000-0000-4000-8000-000000000005", 2.1, True),
                 ("30000000-0000-4000-8000-000000000006", 4.0, False), ("30000000-0000-4000-8000-000000000006", 4.1, True))
        for product, temp, bad in cases:
            out = psql(f"""BEGIN;
\\i src/test/haccpH1bBoundaryFixtures.sql
INSERT INTO public.lots(id,lot_number,product_id,supplier_id,legal_entity_id,traceability_required,receiving_temp_c) VALUES('30000000-0000-4000-8000-000000000012','H1B-MOTT','{product}','30000000-0000-4000-8000-000000000004','H1B-BOUNDARY',false,{temp});
INSERT INTO public.stock_movements(product_id,location_id,lot_id,movement_type,quantity_kg) VALUES('{product}','30000000-0000-4000-8000-000000000003','30000000-0000-4000-8000-000000000012','inleverans',1.0);
SELECT json_build_object('bad',x.c2,'missing',x.c3) FROM ({query.replace("'[]'),coalesce(bool_or", "'[]') AS c1,coalesce(bool_or", 1).replace("false),coalesce(bool_or(l.receiving_temp_c IS NULL", "false) AS c2,coalesce(bool_or(l.receiving_temp_c IS NULL", 1).replace("false) INTO", "false) AS c3 INTO", 1).replace("trim(s.name)=''),false)", "trim(s.name)=''),false) AS c3", 1)}) x;
ROLLBACK;""")
            row = json.loads(out[0])
            self.assertEqual(row, {"bad": bad, "missing": False})
            print(f"Mottagning {'Färsk Fisk' if product.endswith('5') else 'Skaldjur'} {temp} °C: avvikelse={bad}")


if __name__ == "__main__":
    unittest.main()
