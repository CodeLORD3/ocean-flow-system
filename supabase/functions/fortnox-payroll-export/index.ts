/**
 * fortnox-payroll-export — exporterar ett granskat löneunderlag till Fortnox Lön
 * och kan alternativt generera PAXml 2.2 för ett fristående lönesystem.
 *
 * Ansvarsgräns: Makrilltrade skickar ENHETER (timmar, dagar, omfattning, antal).
 * Fortnox Lön räknar bruttolön, skatt och utbetalning. Preliminära kronor i
 * payroll_lines följer aldrig med som lönebelopp, bara som belopp på rader som
 * per definition är belopp (förmåner, avdrag, ersättningar).
 *
 * Läge:
 *  - mode "fortnox" (standard): postar rad för rad till Fortnox Lön.
 *      attendance → /attendancetransactions
 *      absence    → /absencetransactions
 *      salary     → /salarytransactions
 *  - mode "paxml": returnerar PAXml 2.2 som text, utan att röra Fortnox.
 *
 * Idempotens: varje rad loggas i payroll_export_log med request_key
 * "<period_id>:<line_id>". En rad som redan har en lyckad logg skickas aldrig om.
 * Rättelse: rader vars underlag ändrats efter export får export_status
 * "corrected" av omräkningen och skickas då som ny transaktion.
 */
import { adminClient, requireUser, fortnoxRequest, FortnoxError, json, corsHeaders } from "../_shared/fortnox.ts";
import { buildPaxml, type PaxmlLine, type PaxmlPerson } from "../_shared/paxml.ts";
import { hourlyRatesInPeriod, type DatedWage } from "../_shared/employmentWages.ts";

interface PayrollLineRow {
  id: string;
  period_id: string;
  legal_entity_id: string;
  store_id: string | null;
  employee_id: string;
  employment_id: string | null;
  line_type: string;
  line_date: string;
  quantity: number;
  extent_pct: number | null;
  unit_amount: number | null;
  cost_center: string | null;
  note: string | null;
  export_status: string;
}

interface WageCode {
  line_type: string;
  agreement_area: string;
  fortnox_code: string;
  paxml_code: string | null;
  transaction_type: string;
  active: boolean;
}

const hours = (value: number) => Number(value ?? 0).toFixed(2);

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  const user = await requireUser(req);
  if (!user) return json({ error: "Unauthorized" }, 401);

  const roleCheck = adminClient();
  const { data: roleRows } = await roleCheck.from("user_roles").select("role").eq("user_id", user.id);
  const roles = new Set(((roleRows ?? []) as { role: string }[]).map((r) => r.role));
  if (!["admin", "company_admin", "platform_admin"].some((r) => roles.has(r))) {
    return json({ error: "Behörighet saknas för löneexport" }, 403);
  }

  const body = await req.json().catch(() => ({}));
  const legalEntityId: string | undefined = body?.legal_entity_id;
  const period: string | undefined = body?.period;
  const mode: string = body?.mode === "paxml" ? "paxml" : "fortnox";
  if (!legalEntityId || !period || !/^\d{4}-\d{2}$/.test(period)) {
    return json({ error: "legal_entity_id och period (YYYY-MM) krävs" }, 400);
  }

  const sb = adminClient();

  const { data: periodRow, error: periodErr } = await sb
    .from("payroll_periods")
    .select("id, status, legal_entity_id, period, period_start, period_end")
    .eq("legal_entity_id", legalEntityId)
    .eq("period", period)
    .maybeSingle();
  if (periodErr) return json({ error: periodErr.message }, 500);
  if (!periodRow) return json({ error: "Perioden är inte beräknad ännu" }, 404);
  if (!["reviewed", "exported", "reexported"].includes(periodRow.status)) {
    return json({ error: "Perioden måste vara granskad innan export" }, 409);
  }

  const { data: lineRows, error: lineErr } = await sb
    .from("payroll_lines")
    .select("id, period_id, legal_entity_id, store_id, employee_id, employment_id, line_type, line_date, quantity, extent_pct, unit_amount, cost_center, note, export_status")
    .eq("period_id", periodRow.id)
    .in("export_status", ["pending", "error", "corrected"])
    .order("line_date", { ascending: true });
  if (lineErr) return json({ error: lineErr.message }, 500);
  // KOMP_IN = övertid som tjänas in som komp; saldot hålls i Makrilltrade och betalas inte ut.
  const lines = ((lineRows ?? []) as PayrollLineRow[]).filter((l) => !["KOMP_IN", "OT1", "OT2"].includes(l.line_type)); // OT1/OT2 är inte avtalat — skickas aldrig.

  const { data: mapRows } = await sb
    .from("fortnox_wage_code_map")
    .select("line_type, agreement_area, fortnox_code, paxml_code, transaction_type, active")
    .eq("legal_entity_id", legalEntityId)
    .eq("active", true);
  const wageCodes = new Map<string, WageCode>();
  ((mapRows ?? []) as WageCode[]).forEach((m) => wageCodes.set(m.line_type, m));

  const { data: employmentRows } = await sb
    .from("employments")
    .select("id, employee_id, fortnox_employee_id, cost_center")
    .eq("legal_entity_id", legalEntityId);
  const fortnoxEmployee = new Map<string, string | null>();
  ((employmentRows ?? []) as { employee_id: string; fortnox_employee_id: string | null }[]).forEach((e) => {
    if (!fortnoxEmployee.get(e.employee_id)) fortnoxEmployee.set(e.employee_id, e.fortnox_employee_id);
  });
  // Fortnox Lön kräver exakt samma anställnings-id ("38" ≠ "038"). Skiljer sig bara inledande nollor
  // mot Fortnox-listan används Fortnox egen form, så att raderna inte avvisas som "anställd saknas".
  const { data: fxRows } = await sb.from("fortnox_employees").select("employee_number").eq("legal_entity_code", legalEntityId);
  const fxNumbers = ((fxRows ?? []) as { employee_number: string | null }[]).map((r) => r.employee_number).filter((n): n is string => !!n);
  if (fxNumbers.length > 0) {
    const exact = new Set(fxNumbers);
    const byStripped = new Map(fxNumbers.map((n) => [n.replace(/^0+(?=\d)/, ""), n]));
    for (const [empId, id] of fortnoxEmployee) {
      if (!id || exact.has(id)) continue;
      const fx = byStripped.get(id.replace(/^0+(?=\d)/, ""));
      if (fx) fortnoxEmployee.set(empId, fx);
    }
  }

  // Blockerande brister — samma regler som granskningsvyn visar.
  const blocking: { kind: string; detail: string; employee_id?: string }[] = [];
  for (const line of lines) {
    if (!wageCodes.has(line.line_type)) {
      blocking.push({ kind: "missing_wage_code", detail: line.line_type, employee_id: line.employee_id });
    }
    if (!fortnoxEmployee.get(line.employee_id)) {
      blocking.push({ kind: "missing_fortnox_employee_id", detail: line.employee_id, employee_id: line.employee_id });
    }
  }
  // Efterjustering utan löneart: aldrig en gissad kod — perioden stoppas med en tydlig hänvisning.
  if (lines.some((l) => l.line_type === "EFTERJUSTERING") && !wageCodes.has("EFTERJUSTERING")) {
    return json({
      error: "Löneart för efterjustering saknas – lägg in Fortnox-lönearten under Löneartskoppling",
      issues: [{ kind: "missing_retro_wage_code", detail: "EFTERJUSTERING" }],
    }, 409);
  }
  if (blocking.length > 0) {
    const unique = [...new Map(blocking.map((b) => [`${b.kind}|${b.detail}`, b])).values()];
    return json({ error: "Löneunderlaget har brister som måste rättas före export", issues: unique }, 409);
  }

  if (mode === "paxml") {
    const paxLines: PaxmlLine[] = lines.map((line) => {
      const code = wageCodes.get(line.line_type);
      const kind = code?.transaction_type === "absence" ? "absence" : code?.transaction_type === "salary" ? "salary" : "attendance";
      return {
        anstid: fortnoxEmployee.get(line.employee_id) ?? line.employee_id,
        code: code?.paxml_code ?? code?.fortnox_code ?? line.line_type,
        kind,
        date: line.line_date,
        quantity: Number(line.quantity ?? 0),
        extent_pct: line.extent_pct,
        unit_amount: line.unit_amount,
        cost_center: line.cost_center,
      };
    });
    // Timlön per person i perioden (samma lön per datum som löneberäkningen).
    const employeeIds = [...new Set(lines.map((l) => l.employee_id))];
    const { data: empRows } = await sb
      .from("employments")
      .select("id, employee_id, is_active, pay_type, hourly_rate, monthly_salary, fortnox_employee_id, employees(first_name, last_name)")
      .eq("legal_entity_id", legalEntityId)
      .in("employee_id", employeeIds.length ? employeeIds : ["00000000-0000-0000-0000-000000000000"]);
    const empIds = ((empRows ?? []) as { id: string }[]).map((e) => e.id);
    const { data: wageRows } = await sb
      .from("employment_wages")
      .select("employment_id, first_day, pay_type, monthly_salary, hourly_rate")
      .in("employment_id", empIds.length ? empIds : ["00000000-0000-0000-0000-000000000000"]);
    const wagesBy = new Map<string, DatedWage[]>();
    ((wageRows ?? []) as (DatedWage & { employment_id: string })[]).forEach((w) => {
      wagesBy.set(w.employment_id, [...(wagesBy.get(w.employment_id) ?? []), w]);
    });
    const from = (periodRow as { period_start?: string }).period_start ?? lines[0]?.line_date ?? `${period}-01`;
    const to = (periodRow as { period_end?: string }).period_end ?? lines[lines.length - 1]?.line_date ?? `${period}-28`;
    const chosen = new Map<string, Record<string, any>>();
    for (const e of (empRows ?? []) as Record<string, any>[]) {
      const cur = chosen.get(e.employee_id);
      if (!cur || (e.is_active && !cur.is_active)) chosen.set(e.employee_id, e);
    }
    const persons: PaxmlPerson[] = [...chosen.values()].map((e) => ({
      anstid: fortnoxEmployee.get(e.employee_id) ?? e.fortnox_employee_id ?? e.employee_id,
      first_name: e.employees?.first_name ?? "",
      last_name: e.employees?.last_name ?? "",
      hourly: hourlyRatesInPeriod(e as any, wagesBy.get(e.id), from, to),
    }));
    const { data: entity } = await sb.from("legal_entities").select("legal_name, org_nr").eq("legal_entity_id", legalEntityId).maybeSingle();
    const xml = buildPaxml({
      lines: paxLines,
      persons,
      companyName: (entity as { legal_name?: string } | null)?.legal_name,
      orgNr: (entity as { org_nr?: string } | null)?.org_nr,
    });
    await sb.from("payroll_export_log").insert({
      payroll_period_id: periodRow.id,
      legal_entity_id: legalEntityId,
      transaction_type: "paxml",
      request_key: `${periodRow.id}:paxml:${new Date().toISOString()}`,
      payload: { lines: lines.length, period },
      status: "sent",
      created_by: user.id,
    });
    return json({ mode: "paxml", period, lines: lines.length, xml });
  }

  // Redan skickade rader hoppas över via request_key i loggen.
  const { data: sentLogs } = await sb
    .from("payroll_export_log")
    .select("request_key")
    .eq("payroll_period_id", periodRow.id)
    .eq("status", "sent");
  const alreadySent = new Set(((sentLogs ?? []) as { request_key: string | null }[]).map((l) => l.request_key));

  let sent = 0;
  let skipped = 0;
  const failures: { line_id: string; message: string }[] = [];

  // Tidsbudget: plattformen avbryter efter 150 s. Stanna i tid och låt appen fortsätta i nästa omgång.
  const deadline = Date.now() + 100_000;
  for (const line of lines) {
    if (Date.now() > deadline) break;
    const requestKey = `${periodRow.id}:${line.id}`;
    if (alreadySent.has(requestKey)) {
      skipped += 1;
      continue;
    }
    const code = wageCodes.get(line.line_type);
    const employeeId = fortnoxEmployee.get(line.employee_id);
    if (!code || !employeeId) {
      skipped += 1;
      continue;
    }

    let path = "/attendancetransactions";
    let payload: Record<string, unknown>;
    if (code.transaction_type === "absence") {
      // Frånvaro på 0 h (vardag utan pass) har inget att rapportera till Fortnox.
      if (Number(line.quantity ?? 0) <= 0) {
        skipped += 1;
        continue;
      }
      path = "/absencetransactions";
      payload = {
        AbsenceTransaction: {
          EmployeeId: employeeId,
          CauseCode: code.fortnox_code,
          Date: line.line_date,
          Extent: Number(line.extent_pct ?? 100),
          Hours: hours(line.quantity),
          CostCenter: line.cost_center ?? undefined,
        },
      };
    } else if (code.transaction_type === "salary") {
      path = "/salarytransactions";
      payload = {
        SalaryTransaction: {
          EmployeeId: employeeId,
          SalaryCode: code.fortnox_code,
          Date: line.line_date,
          Number: Number(line.quantity ?? 0),
          Amount: Number(line.unit_amount ?? 0),
          TextRow: line.note ?? undefined,
          CostCenter: line.cost_center ?? undefined,
        },
      };
    } else {
      payload = {
        AttendanceTransaction: {
          EmployeeId: employeeId,
          CauseCode: code.fortnox_code,
          Date: line.line_date,
          Hours: hours(line.quantity),
          CostCenter: line.cost_center ?? undefined,
        },
      };
    }

    try {
      const result = await fortnoxRequest<Record<string, Record<string, unknown>>>(sb, legalEntityId, "POST", path, payload);
      const created = result?.AttendanceTransaction ?? result?.AbsenceTransaction ?? result?.SalaryTransaction ?? {};
      const resultId = created?.["@url"] ?? created?.["EmployeeId"] ?? null;
      await sb.from("payroll_export_log").insert({
        payroll_period_id: periodRow.id,
        legal_entity_id: legalEntityId,
        transaction_type: code.transaction_type,
        request_key: requestKey,
        payload: payload as unknown as Record<string, unknown>,
        response_payload: result as unknown as Record<string, unknown>,
        http_status: 200,
        fortnox_result_id: resultId ? String(resultId) : null,
        status: "sent",
        created_by: user.id,
      });
      await sb
        .from("payroll_lines")
        .update({ export_status: "sent", fortnox_transaction_id: resultId ? String(resultId) : null })
        .eq("id", line.id);
      sent += 1;
    } catch (e) {
      const message = e instanceof Error ? e.message : "Okänt fel mot Fortnox";
      const status = e instanceof FortnoxError ? e.status : null;
      await sb.from("payroll_export_log").insert({
        payroll_period_id: periodRow.id,
        legal_entity_id: legalEntityId,
        transaction_type: code.transaction_type,
        request_key: requestKey,
        payload: payload as unknown as Record<string, unknown>,
        http_status: status,
        status: "error",
        error_message: message,
        created_by: user.id,
      });
      await sb.from("payroll_lines").update({ export_status: "error" }).eq("id", line.id);
      failures.push({ line_id: line.id, message });
      // Avbryt vid auth-/behörighetsfel: resten kommer att falla på samma sätt.
      if (status === 401 || status === 403) break;
    }
  }

  const { count: remaining } = await sb
    .from("payroll_lines")
    .select("id", { count: "exact", head: true })
    .eq("period_id", periodRow.id)
    .in("export_status", ["pending", "error", "corrected"]);

  const allDone = (remaining ?? 0) === 0;
  await sb
    .from("payroll_periods")
    .update({
      status: allDone ? (periodRow.status === "exported" ? "reexported" : "exported") : periodRow.status,
      exported_at: allDone ? new Date().toISOString() : null,
      fortnox_batch_ref: allDone ? `${legalEntityId}-${period}` : null,
    })
    .eq("id", periodRow.id);

  return json({
    mode: "fortnox",
    period,
    sent,
    skipped,
    failures,
    remaining: remaining ?? 0,
    status: allDone ? "exported" : periodRow.status,
  });
});
