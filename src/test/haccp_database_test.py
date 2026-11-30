"""Integration checks against the isolated draft only. Fixtures must be applied through db/seed.sql.
Run after copying haccpFixtures.sql to db/seed.sql and applying it in one transaction.
Never prints credentials. Test rows are deliberately separate from real users and stores.
"""
import datetime
import json
import os
import subprocess
from pathlib import Path
from zoneinfo import ZoneInfo
import requests

STORE = "10000000-0000-4000-8000-000000000001"
HISTORY = "10000000-0000-4000-8000-000000000002"
TODAY = datetime.datetime.now(ZoneInfo("Europe/Stockholm")).date()
DAY = str(TODAY)
YESTERDAY = str(TODAY - datetime.timedelta(days=1))
BASE = "http://127.0.0.1:8001"
KEY = os.environ["SUPABASE_PUBLISHABLE_KEY"]
SERVICE_HEADERS = {"apikey": os.environ["SUPABASE_SERVICE_ROLE_KEY"], "Authorization": "Bearer " + os.environ["SUPABASE_SERVICE_ROLE_KEY"]}
REPORT = []

def sql(query, check=True):
    return subprocess.run(["psql", "-X", "-At", "-v", "ON_ERROR_STOP=1", "-c", query], text=True, capture_output=True, check=check)

def login(email):
    response = requests.post(BASE + "/auth/v1/token?grant_type=password", headers={"apikey": KEY}, json={"email": email, "password": "H1-isolated-test-2026"})
    assert response.status_code == 200, "Test login failed"
    return {"apikey": KEY, "Authorization": "Bearer " + response.json()["access_token"]}

def rpc(headers, name, extra=None, error=None):
    args = {"_store_id": STORE, "_day": DAY}
    args.update(extra or {})
    if name in ("haccp_day_history", "haccp_store_settings_set"):
        args.pop("_day", None)
    response = requests.post(BASE + "/rest/v1/rpc/" + name, headers=headers, json=args)
    if error:
        assert response.status_code >= 400 and error in response.json().get("message", ""), (name, response.text)
        REPORT.append({"function": name, "denied": response.json()["message"]})
    else:
        assert response.status_code == 200, (name, response.text)
    return response.json()

def run():
    history, staff = login("haccp-history@example.com"), login("haccp-staff@example.com")
    if rpc(history, "haccp_day_get")["status"] == "signerad":
        rpc(history, "haccp_day_reopen", {"_reason": "Starta om isolerat test"})
    reset = requests.delete(BASE + "/rest/v1/haccp_day_reviews?store_id=eq." + STORE, headers=SERVICE_HEADERS)
    assert reset.status_code == 204
    rpc(history, "haccp_store_settings_set", {"_required": True, "_from": None, "_covers": []})
    day = rpc(staff, "haccp_day_get")
    expected = ["mottagning", "temperatur", "kokning", "nedkylning", "rengoring", "markning", "hallbarhet", "ovriga_kontroller", "avvikelser"]
    assert [s["nyckel"] for s in day["sections"]] == expected
    assert [s["auto_status"] for s in day["sections"]] == ["inget_idag", "saknas", "inget_idag", "inget_idag", "saknas", "ok", "ok", "ok", "ok"]
    assert day["can_see_history"] is False
    REPORT.append({"empty_day": day})
    rpc(staff, "haccp_day_sign", error="Gå igenom följande avsnitt")
    rpc(staff, "haccp_day_review_section", {"_section": "temperatur", "_comment": ""}, error="minst 10 tecken")
    rpc(staff, "haccp_day_review_section", {"_section": "temperatur", "_comment": "123456789"}, error="minst 10 tecken")
    accepted = rpc(staff, "haccp_day_review_section", {"_section": "temperatur", "_comment": "1234567890"})
    assert next(s for s in accepted["sections"] if s["nyckel"] == "temperatur")["reviewed"] is True
    REPORT.append({"comment_10_characters": "accepted"})
    rpc(staff, "haccp_day_review_section", {"_section": "temperatur", "_comment": ""})
    assert not next(s for s in rpc(staff, "haccp_day_get")["sections"] if s["nyckel"] == "temperatur")["reviewed"]
    assert rpc(staff, "haccp_day_status") == {"required": True, "signed": False, "klar": False}
    for section in expected:
        rpc(staff, "haccp_day_review_section", {"_section": section, "_comment": "Kontrollerat manuellt i H1-provet"})
    signed = rpc(staff, "haccp_day_sign")
    assert signed["status"] == "signerad" and signed["signed_by_name"] == "Personal Provperson"
    assert rpc(staff, "haccp_day_status") == {"required": True, "signed": True, "klar": True}
    REPORT.append({"status_after_sign": rpc(staff, "haccp_day_status"), "signed_by": signed["signed_by_name"]})
    rpc(staff, "haccp_day_review_section", {"_section": "temperatur", "_comment": "Efter signering"}, error="låst")
    denied_update = requests.patch(BASE + "/rest/v1/haccp_day_reviews?store_id=eq." + STORE, headers=SERVICE_HEADERS, json={"sections": {}})
    assert denied_update.status_code >= 400 and "låst" in denied_update.json()["message"]
    denied_delete = requests.delete(BASE + "/rest/v1/haccp_day_reviews?store_id=eq." + STORE, headers=SERVICE_HEADERS)
    assert denied_delete.status_code >= 400 and "låst" in denied_delete.json()["message"]
    REPORT.append({"direct_update_delete": "both denied by locked guard"})
    rpc(staff, "haccp_day_reopen", {"_reason": "Rätta efter kontroll"}, error="historikansvarig")
    rpc(staff, "haccp_day_get", {"_day": YESTERDAY}, error="Tidigare dagar kan bara öppnas av behörig person")
    rpc(staff, "haccp_day_history", {"_from": YESTERDAY, "_to": DAY}, error="Historiken kan bara öppnas av behörig person")
    for role, headers in [("staff", staff), ("history", history)]:
        direct = requests.get(BASE + "/rest/v1/haccp_day_reviews?select=id", headers=headers)
        assert direct.status_code == 200 and direct.json() == []
        REPORT.append({"direct_select": role, "rows": []})
    assert rpc(history, "haccp_day_get", {"_day": YESTERDAY})["can_see_history"]
    assert len(rpc(history, "haccp_day_history", {"_from": YESTERDAY, "_to": DAY})) == 2
    rpc(history, "haccp_day_reopen", {"_reason": "kort"}, error="minst 10 tecken")
    reopened = rpc(history, "haccp_day_reopen", {"_reason": "Ny kontroll efter H1-test"})
    assert reopened["status"] == "oppen"
    log = json.loads(sql(f"SELECT reopen_log FROM public.haccp_day_reviews WHERE store_id='{STORE}'").stdout)
    assert len(log) == 1 and log[0]["snapshot"]["signed_by_name"] == "Personal Provperson" and log[0]["user_id"] == HISTORY
    REPORT.append({"reopen_log": log})
    rpc(staff, "haccp_store_settings_set", {"_required": False, "_from": None, "_covers": []}, error="Endast admin")
    rpc(history, "haccp_store_settings_set", {"_required": True, "_from": str(TODAY + datetime.timedelta(days=1)), "_covers": []})
    assert rpc(staff, "haccp_day_status")["klar"] is True
    rpc(history, "haccp_store_settings_set", {"_required": True, "_from": DAY, "_covers": []})
    assert rpc(staff, "haccp_day_status")["klar"] is False
    REPORT.append({"from_date_boundary": "tomorrow does not require signing, today does"})
    # Leave today's test journal open for the live browser signing check.
    Path("/tmp/browser/haccp/database-proof.json").write_text(json.dumps(REPORT, ensure_ascii=False, indent=2))
    print("HACCP database acceptance: all assertions passed; 9 sections, comment boundary, lock, history, reopen log, requirement dates.")

if __name__ == "__main__":
    run()