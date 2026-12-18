import { employerContribution, type ContributionRule } from "../_shared/employerContribution.ts";
import { fixedSalaryForPeriod, hourlyBaseOn, wageOn, type DatedWage } from "../_shared/employmentWages.ts";
/**
 * payroll-compute — bygger löneunderlag (payroll_lines) för ett bolag och en
 * löneperiod (YYYY-MM).
 *
 * Ansvarsgräns: Makrilltrade är master för ENHETER (timmar, OB-timmar, dagar,
 * omfattning). Kronor som beräknas här är enbart preliminära KPI-värden för
 * granskning — Fortnox Lön avgör bruttolön, skatt och utbetalning.
 *
 * Steg:
 *  a) attesterad tid (status approved/auto_approved, samt flaggade dagar med avvikelsedelar
 *     där bara tiden inom schemat och godkända avvikelser räknas) per person och dag
 *  b) OB-fördelning enligt payroll_policies + holiday_calendar (minutprecision)
 *  c) mertid/övertid mot schemalagd tid och veckotröskel per avtalsområde
 *  d) frånvaro: godkända absence_requests + sjukperioder
 *  e) förmåner enligt benefits
 *  f) avdrag enligt payroll_deductions
 *  g) preliminär kostnad per rad (lön + semesterreserv + arbetsgivaravgift)
 *
 * Idempotent: icke-exporterade rader för perioden ersätts vid omkörning,
 * exporterade rader lämnas orörda så att rättelsediffen kan göras vid export.
 */
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.4";
import { svenskaDagar } from "../_shared/clockDate.ts";
import { buildSickChains, sickAttestStatus, sickDayInfo, sickPayrollLine, type SickPeriodRow } from "../_shared/sickPay.ts";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

const url = Deno.env.get("SUPABASE_URL");
const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
if (!url || !serviceKey) throw new Error("Serverkonfiguration saknas");

interface ObLevel {
  code: string;
  name?: string;
  weekdays?: number[];
  from: string;
  to: string;
  pct: number;
  holiday?: boolean;
}

interface Policy {
  id: string;
  agreement_area: string;
  valid_from: string;
  valid_to: string | null;
  ob_levels: ObLevel[];
  overtime_rules: Record<string, unknown>;
  no_ob_and_overtime_overlap: boolean;
  vacation_reserve_pct: number;
}

interface Attestation {
  id: string;
  employee_id: string;
  store_id: string;
  date: string;
  status: string;
  basis: string | null;
  approved_minutes: number | null;
  computed: Record<string, number | string | null>;
}

interface Employment {
  id: string;
  employee_id: string;
  legal_entity_id: string | null;
  store_id: string | null;
  pay_type: string | null;
  monthly_salary: number | null;
  hourly_rate: number | null;
  employment_rate: number | null;
  agreement_area: string | null;
  cost_center: string | null;
  start_date: string | null;
  end_date: string | null;
  fortnox_employee_id: string | null;
  is_active: boolean | null;
  /**
   * OB avgörs alltid per anställning, aldrig av bolagets policy. Policyn säger
   * NÄR ett OB-fönster ligger; dessa flaggor säger OM personen har rätt till det.
   */
  ob_50: boolean | null;
  ob_70: boolean | null;
  ob_100: boolean | null;
  overtime_as_comp?: boolean | null;
}

interface Holiday {
  holiday_date: string;
  is_half_day: boolean;
  is_public_holiday: boolean;
}

type Line = {
  period_id: string;
  legal_entity_id: string;
  store_id: string | null;
  employee_id: string;
  employment_id: string | null;
  line_type: string;
  line_date: string;
  quantity: number;
  extent_pct?: number | null;
  unit_amount?: number | null;
  cost_center?: string | null;
  source_ref?: string | null;
  source_type?: string | null;
  note?: string | null;
  preliminary_cost?: number | null;
  contribution_rate?: number | null;
  line_key?: string | null;
  correction_action?: string;
  export_status: string;
};

const round2 = (n: number) => Math.round(n * 100) / 100;
/**
 * Löneperioder löper 16:e till 15:e. Etiketten YYYY-MM avser månaden perioden
 * SLUTAR i: "2026-10" = 2026-09-16 → 2026-10-15.
 */
const periodBounds = (period: string) => {
  const [y, m] = period.split("-").map(Number);
  const py = m === 1 ? y - 1 : y;
  const pm = m === 1 ? 12 : m - 1;
  return { from: `${py}-${String(pm).padStart(2, "0")}-16`, to: `${period}-15` };
};
/** Perioder som slutar 2026-09-15 eller tidigare har Personalkollen som källa. */
const periodSource = (period: string) => (`${period}-15` <= "2026-09-15" ? "personalkollen" : "makrilltrade");

// OB-, mertids- och övertidsfördelningen görs numera enbart av
// public.berakna_arbetstid i databasen. Ingen parallell logik får finnas här.

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  const body = await req.json().catch(() => ({}));
  const db = createClient(url, serviceKey);
  let legalEntityId: string | undefined = body.legal_entity_id;
  let period: string | undefined = body.period;
  const force: boolean = Boolean(body.force);
  // Omräkning efter Caisas efterstämpling: databasen skapar en engångsbegäran (oläslig för klienter)
  // och skickar bara dess id. Begäran gäller en gång, i 15 minuter, och bara en redan öppen period.
  const manualRequest: string | null = typeof body.manual_stamp_request === "string" ? body.manual_stamp_request : null;
  if (manualRequest !== null) {
    if (!/^[0-9a-f-]{36}$/i.test(manualRequest)) return json({ error: "Ogiltig begäran" }, 400);
    const { data: claimed } = await db
      .from("manual_stamp_payroll_requests")
      .update({ used_at: new Date().toISOString() })
      .eq("id", manualRequest)
      .is("used_at", null)
      .gte("created_at", new Date(Date.now() - 15 * 60_000).toISOString())
      .select("legal_entity_id, period")
      .maybeSingle();
    if (!claimed) return json({ error: "Begäran saknas eller är redan använd" }, 403);
    legalEntityId = claimed.legal_entity_id;
    period = claimed.period;
    const { data: existingPeriod } = await db.from("payroll_periods").select("status, exported_at, locked_at")
      .eq("legal_entity_id", legalEntityId).eq("period", period).maybeSingle();
    if (!existingPeriod || !["open", "computed"].includes(existingPeriod.status) || existingPeriod.exported_at || existingPeriod.locked_at) {
      return json({ error: "Perioden är inte öppen" }, 409);
    }
  } else {
    // Behörighet: löneunderlag får bara beräknas av inloggad löne-/bolagsadmin.
    const authHeader = req.headers.get("Authorization") ?? "";
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY") ?? "";
    const asUser = createClient(url, anonKey, {
      global: { headers: { Authorization: authHeader } },
      auth: { persistSession: false },
    });
    const { data: userData } = await asUser.auth.getUser();
    const user = userData?.user;
    if (!user) return json({ error: "Unauthorized" }, 401);
    const { data: roleRows } = await db.from("user_roles").select("role").eq("user_id", user.id);
    const roles = new Set(((roleRows ?? []) as { role: string }[]).map((r) => r.role));
    if (!["admin", "company_admin", "platform_admin"].some((r) => roles.has(r))) {
      return json({ error: "Behörighet saknas för löneunderlag" }, 403);
    }
  }
  if (!legalEntityId || !period || !/^\d{4}-\d{2}$/.test(period)) {
    return json({ error: "legal_entity_id och period (YYYY-MM) krävs" }, 400);
  }
  if (periodSource(period) === "personalkollen") {
    return json({
      error:
        "Perioden har Personalkollen som källa (till och med 2026-09-15) och beräknas aldrig i Makrilltrade.",
    }, 409);
  }
  const { from, to } = periodBounds(period);
  const issues: { kind: string; detail: string; employee_id?: string }[] = [];

  // Periodrad
  const { data: periodRow, error: periodErr } = await db
    .from("payroll_periods")
    .upsert({ legal_entity_id: legalEntityId, period }, { onConflict: "legal_entity_id,period" })
    .select("*")
    .single();
  if (periodErr || !periodRow) return json({ error: periodErr?.message ?? "Kunde inte skapa löneperioden" }, 500);
  if (periodRow.status === "exported" && !force) {
    return json({ error: "Perioden är exporterad. Öppna den för rättelse innan omkörning." }, 409);
  }
  // Rader som redan skickats till Fortnox får aldrig räknas fram en gång till bredvid sig själva.
  if (!force) {
    const { count: sentCount } = await db
      .from("payroll_lines")
      .select("id", { count: "exact", head: true })
      .eq("period_id", periodRow.id)
      .eq("export_status", "sent");
    if ((sentCount ?? 0) > 0) {
      return json({ error: `Perioden har redan ${sentCount} rader skickade till Fortnox. Öppna den för rättelse innan omkörning.` }, 409);
    }
  }

  // Anställningar i bolaget
  const { data: employments = [] } = await db
    .from("employments")
    .select("id, employee_id, legal_entity_id, store_id, pay_type, monthly_salary, hourly_rate, employment_rate, agreement_area, cost_center, start_date, end_date, fortnox_employee_id, is_active, ob_50, ob_70, ob_100, overtime_as_comp")
    .eq("legal_entity_id", legalEntityId);
  const employmentByEmployee = new Map<string, Employment>();
  (employments as Employment[]).forEach((e) => {
    if (e.is_active === false) return;
    if (!employmentByEmployee.has(e.employee_id)) employmentByEmployee.set(e.employee_id, e);
  });
  // Testpersoner ska aldrig ge lönerader, men deras stämplingar får ligga kvar.
  const { data: testRows = [] } = await db
    .from("employees")
    .select("id")
    .eq("is_test", true);
  (testRows as { id: string }[]).forEach((row) => employmentByEmployee.delete(row.id));
  // Lönebyten per datum (t.ex. månadslön → timlön mitt i perioden)
  const wagesByEmployment = new Map<string, DatedWage[]>();
  const employmentIds = [...employmentByEmployee.values()].map((e) => e.id);
  if (employmentIds.length) {
    const { data: wageRows = [] } = await db
      .from("employment_wages")
      .select("employment_id, first_day, pay_type, monthly_salary, hourly_rate")
      .in("employment_id", employmentIds);
    for (const w of (wageRows ?? []) as (DatedWage & { employment_id: string })[]) {
      const list = wagesByEmployment.get(w.employment_id);
      if (list) list.push(w);
      else wagesByEmployment.set(w.employment_id, [w]);
    }
  }
  const compMinutesByEmployee = new Map<string, number>();
  if (employmentByEmployee.size === 0) {
    return json({ error: "Inga aktiva anställningar i bolaget för perioden" }, 400);
  }

  // Periodlås per enhet — alla berörda enheter måste vara låsta
  const storeIds = [...new Set([...employmentByEmployee.values()].map((e) => e.store_id).filter(Boolean))] as string[];
  const { data: locks = [] } = await db
    .from("period_locks")
    .select("store_id, period, locked_at, unlocked_at")
    .eq("period", period)
    .in("store_id", storeIds.length ? storeIds : ["00000000-0000-0000-0000-000000000000"]);
  const lockedStores = new Set((locks as { store_id: string; unlocked_at: string | null }[]).filter((l) => !l.unlocked_at).map((l) => l.store_id));
  const unlocked = storeIds.filter((id) => !lockedStores.has(id));

  // Policyer, helgdagar, mappning
  const { data: policies = [] } = await db
    .from("payroll_policies")
    .select("id, agreement_area, valid_from, valid_to, ob_levels, overtime_rules, no_ob_and_overtime_overlap, vacation_reserve_pct")
    .eq("legal_entity_id", legalEntityId)
    .lte("valid_from", to)
    .order("valid_from", { ascending: false });
  const policyFor = (area: string | null): Policy | undefined =>
    (policies as Policy[]).find((p) => p.agreement_area === (area ?? "butik") && (!p.valid_to || p.valid_to >= from)) ??
    (policies as Policy[])[0];

  const { data: holidayRows = [] } = await db
    .from("holiday_calendar")
    .select("holiday_date, is_half_day, is_public_holiday, legal_entity_id")
    .gte("holiday_date", from)
    .lte("holiday_date", to);
  const holidays = new Map<string, Holiday>();
  (holidayRows as (Holiday & { legal_entity_id: string | null })[]).forEach((h) => {
    if (h.legal_entity_id === null || h.legal_entity_id === legalEntityId) holidays.set(h.holiday_date, h);
  });

  const { data: wageMap = [] } = await db
    .from("fortnox_wage_code_map")
    .select("line_type, agreement_area, active")
    .eq("legal_entity_id", legalEntityId);
  const mapped = new Set((wageMap as { line_type: string; active: boolean }[]).filter((m) => m.active).map((m) => m.line_type));

  // Attesterad tid
  const employeeIds = [...employmentByEmployee.keys()];
  const rawAttestations: Record<string, any>[] = [];
  for (let offset = 0; ; offset += 1000) {
    const { data: page, error: attErr } = await db
      .from("attestations")
      .select("id, employee_id, store_id, date, status, basis, approved_minutes, computed, shift_id, part_decisions")
      .gte("date", from)
      .lte("date", to)
      .in("employee_id", employeeIds)
      .in("status", ["approved", "auto_approved", "flagged"])
      .order("id", { ascending: true })
      .range(offset, offset + 999);
    if (attErr) throw attErr;
    // Flaggade dagar räknas bara när de är uppdelade i avvikelser: tiden inom schemat är
    // godkänd, tiden utanför schemat betalas först när den är attesterad.
    for (const a of page ?? []) {
      if (a.status !== "flagged") { rawAttestations.push(a); continue; }
      if (a.computed?.model !== "delar" || a.approved_minutes === null) continue;
      rawAttestations.push(a);
      const pendingParts = ((a.computed?.parts ?? []) as { kind: string }[])
        .filter((part) => !a.part_decisions?.[part.kind]);
      if (pendingParts.length) {
        issues.push({
          kind: "pending_deviation",
          detail: `${a.date}: ${pendingParts.length} ${pendingParts.length === 1 ? "avvikelse" : "avvikelser"} utanför schemat väntar på attest`,
          employee_id: a.employee_id,
        });
      }
    }
    if (!page || page.length < 1000) break;
  }
  // En person kan bara få lön en gång per dag: stämplad tid är per person och dag,
  // så två attestrader samma dag (t.ex. Produktionen + Amhult) är samma tid två gånger.
  // Behåll manuellt godkänd före auto, passbaserad före oplanerad, sedan flest minuter.
  const rank = (a: Record<string, any>) =>
    (a.status === "approved" ? 4 : 0) + (a.shift_id ? 2 : 0);
  const bestByDay = new Map<string, Record<string, any>>();
  for (const a of rawAttestations) {
    const k = `${a.employee_id}|${a.date}`;
    const cur = bestByDay.get(k);
    if (!cur || rank(a) > rank(cur) || (rank(a) === rank(cur) && Number(a.approved_minutes ?? 0) > Number(cur.approved_minutes ?? 0))) {
      bestByDay.set(k, a);
    }
  }
  const attestations = [...bestByDay.values()];

  // Schemalagd tid för mertidsjämförelse
  const { data: shifts = [] } = await db
    .from("shifts")
    .select("employee_id, date, start_time, end_time, break_minutes, status")
    .gte("date", from)
    .lte("date", to)
    .in("employee_id", employeeIds)
    .eq("status", "published");
  const shiftByKey = new Map<string, { start_time: string; end_time: string; break_minutes: number | null }>();
  (shifts as { employee_id: string; date: string; start_time: string; end_time: string; break_minutes: number | null }[]).forEach((s) => {
    shiftByKey.set(`${s.employee_id}|${s.date}`, s);
  });

  // Frånvaro och sjukperioder
  const { data: absences = [] } = await db
    .from("absence_requests")
    .select("id, employee_id, store_id, absence_type_id, start_date, end_date, extent_pct, status")
    .eq("status", "approved")
    .lte("start_date", to)
    .gte("end_date", from)
    .in("employee_id", employeeIds);
  const { data: absenceTypes = [] } = await db.from("absence_types").select("id, code, name, is_sick");
  // Timmar per frånvarodag (absence_days.hours) — sidvis, databasen ger högst 1000 rader per anrop.
  const absenceHours = new Map<string, number>();
  // Klockslag per frånvarodag (start_time/end_time). Saknas de skrivs "tid saknas", inga tider hittas på.
  const absenceTimes = new Map<string, string>();
  const clock = (t: string | null | undefined) => (t ? String(t).slice(0, 5) : "");
  const timeText = (start: string | null | undefined, end: string | null | undefined) =>
    clock(start) && clock(end) ? `${clock(start)}–${clock(end)}` : "tid saknas";
  const absenceIds = (absences as { id: string }[]).map((a) => a.id);
  for (let i = 0; i < absenceIds.length; i += 200) {
    const ids = absenceIds.slice(i, i + 200);
    for (let offset = 0; ; offset += 1000) {
      const { data: dayRows, error: dayErr } = await db
        .from("absence_days")
        .select("request_id, date, hours, start_time, end_time")
        .in("request_id", ids)
        .gte("date", from)
        .lte("date", to)
        .order("date")
        .range(offset, offset + 999);
      if (dayErr) return json({ error: dayErr.message }, 500);
      for (const d of (dayRows ?? []) as { request_id: string; date: string; hours: number | null; start_time: string | null; end_time: string | null }[]) {
        absenceTimes.set(`${d.request_id}|${d.date}`, timeText(d.start_time, d.end_time));
        if (d.hours != null && Number(d.hours) > 0) absenceHours.set(`${d.request_id}|${d.date}`, Number(d.hours));
      }
      if ((dayRows ?? []).length < 1000) break;
    }
  }
  // Frånvarotypernas koder (semester, sjuk …) översätts till lönearterna i Fortnox (SEM, SJK …).
  const ABSENCE_TO_WAGE: Record<string, string> = {
    semester: "SEM", sjuk: "SJK", vab: "VAB", komp: "KOM", tjanstledig: "TJL", foraldraledig: "FPE",
    permission: "PEM", arbetsskada: "ASK", havandeskapspenning: "HAV", narstaendevard: "NAR", utbildning: "UTB",
  };
  const absenceName = new Map((absenceTypes as { id: string; name: string | null }[]).map((t) => [t.id, t.name?.trim() || "Frånvaro"]));
  const absenceCode = new Map(
    (absenceTypes as { id: string; code: string }[]).map((t) => [t.id, ABSENCE_TO_WAGE[t.code] ?? t.code.toUpperCase()]),
  );
  const { data: sickPeriods = [] } = await db
    .from("sick_periods")
    .select("id, employee_id, first_day, last_day, karens_applied, medical_cert_received_at")
    .lte("first_day", to)
    .in("employee_id", employeeIds);
  // Sjuklönelagen gäller svenska bolag: bara attesterade sjukdagar tas med, dag 15 och framåt går till Försäkringskassan.
  const { data: sickEntity } = await db.from("legal_entities").select("country").eq("legal_entity_id", legalEntityId).maybeSingle();
  const swedishSick = (sickEntity as { country?: string } | null)?.country === "SE";
  const sickChains = swedishSick ? buildSickChains(sickPeriods as SickPeriodRow[], to) : [];
  const sickDecisions = new Map<string, string>();
  if (swedishSick) {
    for (let offset = 0; ; offset += 1000) {
      const { data: rows, error: sickErr } = await db
        .from("sick_day_attests")
        .select("employee_id, day, status")
        .gte("day", from)
        .lte("day", to)
        .in("employee_id", employeeIds)
        .order("day")
        .order("employee_id")
        .range(offset, offset + 999);
      if (sickErr) return json({ error: sickErr.message }, 500);
      for (const r of (rows ?? []) as { employee_id: string; day: string; status: string }[]) sickDecisions.set(`${r.employee_id}|${r.day}`, r.status);
      if ((rows ?? []).length < 1000) break;
    }
  }
  const sickFlagged = new Set<string>();
  const sickLine = (employeeId: string, day: string) => {
    if (!swedishSick) return { include: true, lineType: "SJK", detail: "" };
    const decision = sickDecisions.get(`${employeeId}|${day}`);
    const line = sickPayrollLine(sickDayInfo(sickChains, employeeId, day), decision, day);
    const flag = `${employeeId}|${day}`;
    if (!line.include && sickAttestStatus(decision, day) === "pending" && !sickFlagged.has(flag)) {
      sickFlagged.add(flag);
      issues.push({ kind: "sick_day_unattested", detail: `Sjukdag ${day} är inte attesterad och är inte med i underlaget`, employee_id: employeeId });
    }
    const codeFlag = `${employeeId}|${line.lineType}`;
    if (line.include && line.lineType !== "SJK" && mapped.size && !mapped.has(line.lineType) && !sickFlagged.has(codeFlag)) {
      sickFlagged.add(codeFlag);
      issues.push({ kind: "missing_wage_code", detail: line.lineType, employee_id: employeeId });
    }
    return line;
  };

  // Förmåner och avdrag
  const { data: benefits = [] } = await db
    .from("benefits")
    .select("id, employee_id, employment_id, store_id, benefit_type, basis, basis_unit, calculation_rule, meals_included, valid_from, valid_to, active")
    .eq("legal_entity_id", legalEntityId)
    .eq("active", true)
    .lte("valid_from", to);
  const { data: deductions = [] } = await db
    .from("payroll_deductions")
    .select("id, employee_id, employment_id, store_id, deduction_type, amount, amount_period, valid_from, valid_to, active")
    .eq("legal_entity_id", legalEntityId)
    .eq("active", true)
    .lte("valid_from", to);

  // Arbetsgivaravgifter (för preliminär KPI-kostnad)
  const { data: contributionRules = [] } = await db
    .from("employer_contribution_rules")
    .select("legal_entity_id, valid_from, valid_to, birth_year_from, birth_year_to, salary_cap, contribution_rate, active")
    .eq("active", true);
  const { data: employeeRows = [] } = await db
    .from("employees")
    .select("id, birth_date")
    .in("id", employeeIds);
  const birthYear = new Map(
    (employeeRows as { id: string; birth_date: string | null }[]).map((e) => [e.id, e.birth_date ? Number(e.birth_date.slice(0, 4)) : null]),
  );

  const lines: Line[] = [];


  const hourlyBase = (emp: Employment, date: string) => hourlyBaseOn(emp, wagesByEmployment.get(emp.id), date);

  const push = (line: Omit<Line, "period_id" | "legal_entity_id" | "export_status">) => {
    lines.push({ ...line, period_id: periodRow.id, legal_entity_id: legalEntityId, export_status: "pending" });
  };

  const costOf = (emp: Employment, hours: number, pct: number, policy: Policy | undefined, date: string) => {
    const base = hourlyBase(emp, date);
    if (!base || !hours) return 0;
    // OB/mertid är tillägg ovanpå timmar som redan finns som ARB-rad:
    // bara tilläggsdelen (pct) får räknas, annars betalas timmen dubbelt.
    const gross = base * hours * (pct > 0 ? pct / 100 : 1);
    const vacation = gross * (Number(policy?.vacation_reserve_pct ?? 0) / 100);
    // Avgiften läggs på efteråt per person (ungdomstaket gäller hela månadslönen).
    return round2(gross + vacation);
  };

  /**
   * En enda beräkningsmotor: OB, mertid och övertid hämtas från
   * public.berakna_arbetstid i databasen. Den här funktionen räknar inte längre
   * om tiden själv — den översätter motorns minuter till lönerader och kronor.
   */
  type Workday = {
    arbetsdag: string;
    regular_minutes: number;
    ob50_minutes: number;
    ob70_minutes: number;
    ob100_minutes: number;
    mertid_minutes: number;
    overtime_minutes: number;
    break_minutes: number;
    total_minutes: number;
    missing_wage_code: boolean;
  };
  const worktime = new Map<string, Workday>();
  for (const employeeId of employeeIds) {
    const { data, error } = await db.rpc("berakna_arbetstid", { _employee_id: employeeId, _from: from, _to: to });
    if (error) {
      issues.push({ kind: "worktime_engine_failed", detail: error.message, employee_id: employeeId });
      continue;
    }
    for (const day of (data ?? []) as Workday[]) worktime.set(`${employeeId}|${day.arbetsdag}`, day);
  }

  /** OB-koden hämtas ur avtalspolicyn utifrån procentsatsen, med fast fallback. */
  const obCodeFor = (policy: Policy | undefined, pct: number, fallback: string) =>
    (policy?.ob_levels ?? []).find((level) => Number(level.pct) === pct)?.code ?? fallback;

  for (const att of attestations as Attestation[]) {
    const emp = employmentByEmployee.get(att.employee_id);
    if (!emp) continue;
    if (emp.start_date && att.date < emp.start_date) {
      issues.push({ kind: "date_outside_employment", detail: `${att.date} före anställningsstart`, employee_id: att.employee_id });
      continue;
    }
    if (emp.end_date && att.date > emp.end_date) {
      issues.push({ kind: "date_outside_employment", detail: `${att.date} efter anställningsslut`, employee_id: att.employee_id });
      continue;
    }
    const policy = policyFor(emp.agreement_area);
    const day = worktime.get(`${att.employee_id}|${att.date}`);
    const minutes = att.approved_minutes ?? Number(day?.total_minutes ?? att.computed?.clocked_minutes ?? att.computed?.scheduled_minutes ?? 0);
    if (minutes <= 0) continue;
    if (day?.missing_wage_code) issues.push({ kind: "missing_wage_code", detail: `OB-period ${att.date} saknar löneart`, employee_id: att.employee_id });
    const costCenter = emp.cost_center ?? null;

    // Timavlönade får ARB-timmar, månadsavlönade endast avvikelser (TID som referens)
    const payTypeOnDay = wageOn(emp, wagesByEmployment.get(emp.id), att.date).pay_type;
    const baseType = payTypeOnDay === "monthly" ? "TID" : "ARB";
    if (mapped.size && !mapped.has(baseType)) issues.push({ kind: "missing_wage_code", detail: baseType, employee_id: att.employee_id });
    if (payTypeOnDay !== "monthly") {
      push({
        store_id: att.store_id, employee_id: att.employee_id, employment_id: emp.id,
        line_type: "ARB", line_date: att.date, quantity: round2(minutes / 60),
        cost_center: costCenter, source_ref: att.id, source_type: "attestation",
        preliminary_cost: costOf(emp, minutes / 60, 0, policy, att.date),
      });
    }

    for (const [pct, obMin, fallback, entitled] of [
      [50, Number(day?.ob50_minutes ?? 0), "OB50", emp.ob_50 === true],
      [70, Number(day?.ob70_minutes ?? 0), "OB70", emp.ob_70 === true],
      [100, Number(day?.ob100_minutes ?? 0), "OB100", emp.ob_100 === true],
    ] as [number, number, string, boolean][]) {
      if (obMin <= 0) continue;
      // Rätten till OB sitter på anställningen. Ingen flagga = ingen OB-rad.
      if (!entitled) continue;
      const code = obCodeFor(policy, pct, fallback);
      if (mapped.size && !mapped.has(code)) issues.push({ kind: "missing_wage_code", detail: code, employee_id: att.employee_id });
      push({
        store_id: att.store_id, employee_id: att.employee_id, employment_id: emp.id,
        line_type: code, line_date: att.date, quantity: round2(obMin / 60),
        cost_center: costCenter, source_ref: att.id, source_type: "attestation",
        note: `OB ${pct} % enligt databasmotorn`,
        preliminary_cost: costOf(emp, obMin / 60, pct, policy, att.date),
      });
    }

    // Mertid för deltid — beräknad i databasen mot veckomåttet.
    const extraRules = (policy?.overtime_rules as { part_time_extra?: { first_pct?: number } })?.part_time_extra;
    const mertid = Number(day?.mertid_minutes ?? 0);
    if (mertid > 0) {
      if (mapped.size && !mapped.has("MER")) issues.push({ kind: "missing_wage_code", detail: "MER", employee_id: att.employee_id });
      push({
        store_id: att.store_id, employee_id: att.employee_id, employment_id: emp.id,
        line_type: "MER", line_date: att.date, quantity: round2(mertid / 60),
        cost_center: costCenter, source_ref: att.id, source_type: "attestation",
        note: `Mertid ${extraRules?.first_pct ?? 35} %`,
        preliminary_cost: costOf(emp, mertid / 60, Number(extraRules?.first_pct ?? 35), policy, att.date),
      });
    }

    // Övertid: varken övertidsersättning (OT1/OT2) eller komp är förhandlat i våra avtal.
    // Alla timmar betalas redan som vanliga timmar ovan — inget tillägg, inget kompsaldo.
    // compMinutesByEmployee lämnas tom så att avstämningen nedan nollar tidigare intjänad komp för perioden.
  }

  // Frånvaro per dag
  // Frånvaro räknas i timmar (Fortnox AbsenceTransaction.Hours): sparade timmar på frånvarodagen,
  // annars dagens schemalagda pass, annars avtalad dagstid för månadsavlönade vardagar.
  // Vardag utan pass för timavlönade ger 0 h, helgdag utan pass ingen rad.
  // Samma person, dag och frånvarokod räknas bara en gång (t.ex. sjuk både som ansökan och sjukperiod).
  const absenceLineKeys = new Set<string>();
  const shiftHoursOn = (employeeId: string, day: string): number | null => {
    const s = shiftByKey.get(`${employeeId}|${day}`);
    if (!s) return null;
    const [sh, sm] = s.start_time.split(":").map(Number);
    const [eh, em] = s.end_time.split(":").map(Number);
    let minutes = eh * 60 + em - (sh * 60 + sm);
    if (minutes <= 0) minutes += 24 * 60;
    minutes -= Number(s.break_minutes ?? 0);
    return minutes > 0 ? minutes / 60 : null;
  };
  // Sjukperiod utan egen frånvarodag: dagens publicerade pass ger klockslagen, annars "tid saknas".
  const sickShiftTime = (employeeId: string, day: string) => {
    const s = shiftByKey.get(`${employeeId}|${day}`);
    return timeText(s?.start_time, s?.end_time);
  };
  const absenceHoursFor = (emp: Employment, employeeId: string, requestId: string | null, day: string, extentPct: number) => {
    const stored = requestId ? absenceHours.get(`${requestId}|${day}`) : undefined;
    if (stored) return { hours: round2(stored), source: "frånvarodagen" };
    const scheduled = shiftHoursOn(employeeId, day);
    if (scheduled) return { hours: round2((scheduled * extentPct) / 100), source: "schemat" };
    const weekday = new Date(`${day}T12:00:00Z`).getUTCDay();
    const monthly = wageOn(emp, wagesByEmployment.get(emp.id), day).pay_type === "monthly";
    if (monthly && weekday >= 1 && weekday <= 5) {
      return { hours: round2((8 * Number(emp.employment_rate ?? 100) / 100) * extentPct / 100), source: "avtalad dagstid" };
    }
    // Vardag utan pass (timavlönad): frånvaron syns men är 0 h — personen skulle inte ha arbetat.
    if (weekday >= 1 && weekday <= 5) return { hours: 0, source: "inget pass schemalagt" };
    return null;
  };

  for (const req of absences as { id: string; employee_id: string; store_id: string | null; absence_type_id: string; start_date: string; end_date: string; extent_pct: number | null }[]) {
    const emp = employmentByEmployee.get(req.employee_id);
    if (!emp) continue;
    const code = absenceCode.get(req.absence_type_id) ?? "TJL";
    const typeLabel = absenceName.get(req.absence_type_id) ?? "Frånvaro";
    if (mapped.size && !mapped.has(code)) issues.push({ kind: "missing_wage_code", detail: code, employee_id: req.employee_id });
    const start = req.start_date > from ? req.start_date : from;
    const end = req.end_date < to ? req.end_date : to;
    const extent = Number(req.extent_pct ?? 100);
    for (const day of svenskaDagar(start, end)) {
      const key = `${req.employee_id}|${day}|${code}`;
      if (absenceLineKeys.has(key)) continue;
      const h = absenceHoursFor(emp, req.employee_id, req.id, day, extent);
      if (!h) continue;
      absenceLineKeys.add(key);
      const sick = code === "SJK" ? sickLine(req.employee_id, day) : null;
      if (sick && !sick.include) continue;
      // Obetald frånvaro (TJL) på månadslön dras av med samma timbas som övriga kronor
      // (unit_amount negativt). Fortnox Lön räknar det slutliga avdraget.
      const monthlyDay = wageOn(emp, wagesByEmployment.get(emp.id), day).pay_type === "monthly";
      const unpaid = code === "TJL" && monthlyDay;
      push({
        store_id: req.store_id ?? emp.store_id, employee_id: req.employee_id, employment_id: emp.id,
        line_type: sick?.lineType ?? code, line_date: day, quantity: h.hours, extent_pct: extent,
        unit_amount: unpaid ? -round2(hourlyBase(emp, day)) : null,
        cost_center: emp.cost_center ?? null, source_ref: req.id, source_type: "absence_request",
        note: `${typeLabel} ${day} ${absenceTimes.get(`${req.id}|${day}`) ?? "tid saknas"}, ` + (unpaid
          ? `Obetald frånvaro ${h.hours} h – avdrag på månadslönen`
          : (h.hours > 0 ? `${h.hours} h enligt ${h.source}` : "Inget pass schemalagt – 0 h")) + (sick?.detail ? `, ${sick.detail}` : ""),
      });
    }
  }

  for (const sick of sickPeriods as { id: string; employee_id: string; first_day: string; last_day: string | null; karens_applied: boolean | null }[]) {
    const emp = employmentByEmployee.get(sick.employee_id);
    if (!emp) continue;
    const start = sick.first_day > from ? sick.first_day : from;
    const end = (sick.last_day ?? to) < to ? (sick.last_day ?? to) : to;
    if (end < start) continue;
    if (mapped.size && !mapped.has("SJK")) issues.push({ kind: "missing_wage_code", detail: "SJK", employee_id: sick.employee_id });
    for (const day of svenskaDagar(start, end)) {
      const key = `${sick.employee_id}|${day}|SJK`;
      if (absenceLineKeys.has(key)) continue;
      const h = absenceHoursFor(emp, sick.employee_id, null, day, 100);
      if (!h) continue;
      absenceLineKeys.add(key);
      const law = sickLine(sick.employee_id, day);
      if (!law.include) continue;
      push({
        store_id: emp.store_id, employee_id: sick.employee_id, employment_id: emp.id,
        line_type: law.lineType, line_date: day, quantity: h.hours, extent_pct: 100,
        cost_center: emp.cost_center ?? null, source_ref: sick.id, source_type: "sick_period",
        note: `Sjuk ${day} ${sickShiftTime(sick.employee_id, day)}, ` + (swedishSick
          ? (h.hours > 0 ? `${h.hours} h enligt ${h.source}` : "Inget pass schemalagt – 0 h") + (law.detail ? `, ${law.detail}` : "")
          : (sick.karens_applied && day === sick.first_day ? "Karensavdrag hanteras i Fortnox" : (h.hours > 0 ? `${h.hours} h enligt ${h.source}` : "Inget pass schemalagt – 0 h"))),
      });
    }
  }

  // Förmåner
  const attendanceDays = new Map<string, Set<string>>();
  (attestations as Attestation[]).forEach((att) => {
    const days = attendanceDays.get(att.employee_id);
    if (days) days.add(att.date);
    else attendanceDays.set(att.employee_id, new Set([att.date]));
  });

  for (const benefit of benefits as {
    id: string; employee_id: string; employment_id: string | null; store_id: string | null; benefit_type: string;
    basis: number | null; basis_unit: string | null; calculation_rule: Record<string, number | string>; meals_included: boolean;
    valid_from: string; valid_to: string | null;
  }[]) {
    const emp = employmentByEmployee.get(benefit.employee_id);
    if (!emp) continue;
    if (benefit.valid_to && benefit.valid_to < from) continue;
    const lineDate = to;
    if (benefit.benefit_type === "sjukvardsforsakring") {
      const taxableShare = Number(benefit.calculation_rule?.taxable_share ?? 0.6);
      const monthly = round2((Number(benefit.basis ?? 0) * taxableShare) / 12);
      push({
        store_id: benefit.store_id ?? emp.store_id, employee_id: benefit.employee_id, employment_id: benefit.employment_id ?? emp.id,
        line_type: "FORMAN_SJUKVARD", line_date: lineDate, quantity: 1, unit_amount: monthly,
        cost_center: emp.cost_center ?? null, source_ref: benefit.id, source_type: "benefit",
        note: `${Math.round(taxableShare * 100)} % av premien / 12`, preliminary_cost: monthly,
      });
    } else if (benefit.benefit_type === "kostformån" || benefit.benefit_type === "kostforman") {
      const perDay = Number(benefit.calculation_rule?.per_day ?? 124);
      const days = benefit.meals_included
        ? (attendanceDays.get(benefit.employee_id)?.size ?? 0)
        : Number(benefit.calculation_rule?.manual_days ?? 0);
      if (days > 0) {
        push({
          store_id: benefit.store_id ?? emp.store_id, employee_id: benefit.employee_id, employment_id: benefit.employment_id ?? emp.id,
          line_type: "FORMAN_KOST", line_date: lineDate, quantity: days, unit_amount: perDay,
          cost_center: emp.cost_center ?? null, source_ref: benefit.id, source_type: "benefit",
          note: benefit.meals_included ? "Dagar från attesterad närvaro" : "Manuellt antal dagar",
          preliminary_cost: round2(days * perDay),
        });
      }
    } else if (benefit.benefit_type === "friskvard") {
      const amount = Number(benefit.basis ?? 0);
      const limit = Number(benefit.calculation_rule?.tax_free_limit ?? 5000);
      if (amount > limit) {
        issues.push({ kind: "wellness_over_limit", detail: `Friskvård ${amount} kr överstiger ${limit} kr — hela beloppet blir skattepliktigt`, employee_id: benefit.employee_id });
      }
      push({
        store_id: benefit.store_id ?? emp.store_id, employee_id: benefit.employee_id, employment_id: benefit.employment_id ?? emp.id,
        line_type: amount > limit ? "FORMAN_FRISKVARD_SKATTEPLIKTIG" : "ERSATTNING_FRISKVARD",
        line_date: lineDate, quantity: 1, unit_amount: amount,
        cost_center: emp.cost_center ?? null, source_ref: benefit.id, source_type: "benefit",
        preliminary_cost: amount,
      });
    } else {
      push({
        store_id: benefit.store_id ?? emp.store_id, employee_id: benefit.employee_id, employment_id: benefit.employment_id ?? emp.id,
        line_type: `FORMAN_${benefit.benefit_type.toUpperCase()}`, line_date: lineDate, quantity: 1,
        unit_amount: Number(benefit.basis ?? 0), cost_center: emp.cost_center ?? null,
        source_ref: benefit.id, source_type: "benefit", preliminary_cost: Number(benefit.basis ?? 0),
      });
    }
  }

  // Avdrag
  for (const ded of deductions as {
    id: string; employee_id: string; employment_id: string | null; store_id: string | null;
    deduction_type: string; amount: number; amount_period: string; valid_to: string | null;
  }[]) {
    const emp = employmentByEmployee.get(ded.employee_id);
    if (!emp) continue;
    if (ded.valid_to && ded.valid_to < from) continue;
    push({
      store_id: ded.store_id ?? emp.store_id, employee_id: ded.employee_id, employment_id: ded.employment_id ?? emp.id,
      line_type: `AVDRAG_${ded.deduction_type.toUpperCase()}`, line_date: to, quantity: 1,
      unit_amount: -Math.abs(Number(ded.amount ?? 0)), cost_center: emp.cost_center ?? null,
      source_ref: ded.id, source_type: "deduction", preliminary_cost: -Math.abs(Number(ded.amount ?? 0)),
    });
  }

  // Arbetsgivaravgift per person: lön (inkl. semesteravsättning) + ev. fast månadslön.
  const wageGross = new Map<string, number>();
  for (const l of lines) {
    if (l.source_type === "attestation") wageGross.set(l.employee_id, (wageGross.get(l.employee_id) ?? 0) + Number(l.preliminary_cost ?? 0));
  }
  const rateByEmployee = new Map<string, number>();
  for (const [employeeId, emp] of employmentByEmployee) {
    const policy = policyFor(emp.agreement_area);
    const fixed = fixedSalaryForPeriod(emp, wagesByEmployment.get(emp.id), from, to) * (1 + Number(policy?.vacation_reserve_pct ?? 0) / 100);
    // Avdrag för obetald frånvaro minskar månadslönen (och därmed avgiftsunderlaget).
    const unpaid = lines
      .filter((l) => l.employee_id === employeeId && l.line_type === "TJL" && Number(l.unit_amount ?? 0) < 0)
      .reduce((t, l) => t + Number(l.quantity ?? 0) * Number(l.unit_amount ?? 0), 0);
    const gross = (wageGross.get(employeeId) ?? 0) + Math.max(0, fixed + unpaid * (1 + Number(policy?.vacation_reserve_pct ?? 0) / 100));
    const year = birthYear.get(employeeId) ?? null;
    if (year === null && gross > 0) issues.push({ kind: "missing_birth_date", detail: "Födelsedatum saknas – 31,42 % används", employee_id: employeeId });
    rateByEmployee.set(employeeId, employerContribution(gross, year, contributionRules as ContributionRule[], { legalEntityId, from, to }).rate);
  }
  for (const l of lines) {
    const rate = rateByEmployee.get(l.employee_id) ?? 31.42;
    l.contribution_rate = rate;
    if (l.source_type === "attestation") l.preliminary_cost = round2(Number(l.preliminary_cost ?? 0) * (1 + rate / 100));
  }

  // Personer utan Fortnox-koppling hamnar i felkön — bara om de har löneposter i perioden
  const withLines = new Set(lines.map((l) => l.employee_id));
  employmentByEmployee.forEach((emp, employeeId) => {
    if (!emp.fortnox_employee_id && withLines.has(employeeId)) {
      issues.push({ kind: "missing_fortnox_employee_id", detail: "Anställningsnummer/Fortnox-id saknas", employee_id: employeeId });
    }
  });

  // Idempotens: byt ut icke-exporterade rader
  const { error: delErr } = await db
    .from("payroll_lines")
    .delete()
    .eq("period_id", periodRow.id)
    .in("export_status", ["pending", "error"]);
  if (delErr) return json({ error: delErr.message }, 500);

  if (lines.length > 0) {
    for (let i = 0; i < lines.length; i += 500) {
      const { error } = await db.from("payroll_lines").insert(lines.slice(i, i + 500));
      if (error) return json({ error: error.message }, 500);
    }
  }

  // Kompsaldo: stäm av mot tidigare beräkningar av samma period så omräkning aldrig dubblerar.
  for (const emp of employmentByEmployee.values()) {
    const wanted = Math.round(compMinutesByEmployee.get(emp.employee_id) ?? 0);
    const { data: prev = [] } = await db
      .from("comp_balance_txns")
      .select("delta_minutes")
      .eq("employee_id", emp.employee_id)
      .eq("source", "payroll_overtime")
      .eq("reference_id", periodRow.id);
    const booked = (prev as { delta_minutes: number }[]).reduce((s, r) => s + Number(r.delta_minutes), 0);
    const delta = wanted - booked;
    if (delta !== 0) {
      const { error } = await db.from("comp_balance_txns").insert({
        employee_id: emp.employee_id, delta_minutes: delta, source: "payroll_overtime",
        reference_id: periodRow.id, reason: `Övertid intjänad som komp, löneperiod ${period}`,
      });
      if (error) return json({ error: error.message }, 500);
    }
  }

  // Oattesterade avvikelser stoppar inte perioden — tiden utanför schemat betalas bara inte.
  const blocking = issues.filter((i) => i.kind !== "wellness_over_limit" && i.kind !== "pending_deviation").length;
  await db
    .from("payroll_periods")
    .update({
      status: blocking === 0 && unlocked.length === 0 ? "computed" : "open",
      computed_at: new Date().toISOString(),
    })
    .eq("id", periodRow.id);

  return json({
    period_id: periodRow.id,
    period,
    lines: lines.length,
    unlocked_stores: unlocked,
    issues,
    status: blocking === 0 && unlocked.length === 0 ? "computed" : "open",
  });
});
