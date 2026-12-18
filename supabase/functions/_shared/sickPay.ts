/**
 * Sjuklönelagen (1991:1047) i enheter. En enda motor för attestlistan,
 * översikten och löneunderlaget, så att dagnummer, karens och gränsen mot
 * Försäkringskassan aldrig skiljer sig. Kronor räknas i Fortnox Lön.
 */
export const SICK_REINJURY_DAYS = 5;
export const SICK_PAY_DAYS = 14;
export const SICK_CERT_FROM_DAY = 8;
export const SICK_KARENS_MAX_12M = 10;
export const SICK_FK_REPORT_DAYS = 7;
/** Löneart för dag 15 och framåt: sjukfrånvaro utan sjuklön från arbetsgivaren. */
export const SICK_FK_LINE_TYPE = "SJK_FK";
/** Sjukdagar före detta datum fanns innan attestkravet och räknas som tidigare. */
export const SICK_ATTEST_FROM = "2026-12-18";

export interface SickPeriodRow {
  id: string;
  employee_id: string;
  first_day: string;
  last_day: string | null;
  medical_cert_received_at?: string | null;
}

export interface SickChain {
  employee_id: string;
  periodIds: string[];
  /** Sammanhängande sjukdagar. Uppehåll inom återinsjuknandefönstret ligger mellan segmenten. */
  segments: { first: string; last: string }[];
  firstDay: string;
  /** Sista sjukdagen, null när perioden pågår. */
  lastDay: string | null;
  karens: boolean;
  /** Karensavdrag de senaste 12 månaderna, det här inräknat när det görs. */
  karensCount12m: number;
  certReceived: boolean;
}

export interface SickDayInfo {
  chain: SickChain;
  dayNo: number;
  karensDay: boolean;
  phase: "sjuklon" | "fk";
  certRequired: boolean;
}

const num = (day: string) => Math.floor(Date.parse(`${day}T00:00:00Z`) / 86_400_000);
const iso = (n: number) => new Date(n * 86_400_000).toISOString().slice(0, 10);
export const sickAddDays = (day: string, days: number) => iso(num(day) + days);
const yearBefore = (day: string) => {
  const d = new Date(`${day}T12:00:00Z`);
  d.setUTCFullYear(d.getUTCFullYear() - 1);
  return d.toISOString().slice(0, 10);
};

/**
 * Bygger sjukperioder enligt lagen: sjukdagar i följd är en period, och ny
 * sjukdom inom fem kalenderdagar efter den förra fortsätter samma period
 * (dagräkningen fortsätter, ingen ny karens). Högst tio karensavdrag per tolv månader.
 * `through` är sista dagen som räknas för en pågående period.
 */
export function buildSickChains(
  periods: readonly SickPeriodRow[],
  through: string,
  windowDays = SICK_REINJURY_DAYS,
): SickChain[] {
  const byEmployee = new Map<string, SickPeriodRow[]>();
  for (const p of periods) byEmployee.set(p.employee_id, [...(byEmployee.get(p.employee_id) ?? []), p]);
  const chains: SickChain[] = [];
  for (const [employee_id, rows] of byEmployee) {
    const sorted = [...rows].sort((a, b) => a.first_day.localeCompare(b.first_day));
    const own: SickChain[] = [];
    for (const p of sorted) {
      const last = p.last_day ?? (through > p.first_day ? through : p.first_day);
      if (last < p.first_day) continue;
      const cur = own[own.length - 1];
      const curLast = cur ? cur.segments[cur.segments.length - 1].last : null;
      if (cur && curLast && num(p.first_day) - num(curLast) <= windowDays && cur.lastDay !== null) {
        const seg = cur.segments[cur.segments.length - 1];
        if (num(p.first_day) <= num(seg.last) + 1) seg.last = last > seg.last ? last : seg.last;
        else cur.segments.push({ first: p.first_day, last });
        cur.periodIds.push(p.id);
        cur.lastDay = p.last_day === null ? null : (cur.segments[cur.segments.length - 1].last);
        cur.certReceived = cur.certReceived || Boolean(p.medical_cert_received_at);
        continue;
      }
      const since = yearBefore(p.first_day);
      const prior = own.filter((c) => c.karens && c.firstDay > since && c.firstDay < p.first_day).length;
      const karens = prior < SICK_KARENS_MAX_12M;
      own.push({
        employee_id, periodIds: [p.id], segments: [{ first: p.first_day, last }],
        firstDay: p.first_day, lastDay: p.last_day === null ? null : last,
        karens, karensCount12m: prior + (karens ? 1 : 0), certReceived: Boolean(p.medical_cert_received_at),
      });
    }
    chains.push(...own);
  }
  return chains;
}

/** Sjukperiodens kalenderdagar i ordning (dag 1, 2 …), uppehåll räknas inte. */
export function sickChainDays(chain: SickChain): string[] {
  const days: string[] = [];
  for (const seg of chain.segments) for (let n = num(seg.first); n <= num(seg.last); n++) days.push(iso(n));
  return days;
}

export function sickDayInfo(chains: readonly SickChain[], employeeId: string, day: string): SickDayInfo | null {
  for (const chain of chains) {
    if (chain.employee_id !== employeeId || day < chain.firstDay) continue;
    let before = 0;
    for (const seg of chain.segments) {
      if (day >= seg.first && day <= seg.last) {
        const dayNo = before + num(day) - num(seg.first) + 1;
        return {
          chain, dayNo,
          karensDay: chain.karens && dayNo === 1,
          phase: dayNo <= SICK_PAY_DAYS ? "sjuklon" : "fk",
          certRequired: dayNo >= SICK_CERT_FROM_DAY,
        };
      }
      before += num(seg.last) - num(seg.first) + 1;
    }
  }
  return null;
}

export interface SickChainSummary {
  firstDay: string;
  lastDay: string | null;
  days: number;
  karens: boolean;
  karensCount12m: number;
  sickPayDays: number;
  fkDays: number;
  /** Dag 8 i perioden, när läkarintyg krävs. Null om perioden är kortare. */
  certFrom: string | null;
  certReceived: boolean;
  /** Dag 14 och sista dag att anmäla till Försäkringskassan. Null om perioden inte nått dag 15. */
  day14: string | null;
  fkDeadline: string | null;
}

export function sickChainSummary(chain: SickChain): SickChainSummary {
  const days = sickChainDays(chain);
  const fkDays = Math.max(0, days.length - SICK_PAY_DAYS);
  const day14 = fkDays > 0 ? days[SICK_PAY_DAYS - 1] : null;
  return {
    firstDay: chain.firstDay, lastDay: chain.lastDay, days: days.length,
    karens: chain.karens, karensCount12m: chain.karensCount12m,
    sickPayDays: Math.min(days.length, SICK_PAY_DAYS), fkDays,
    certFrom: days.length >= SICK_CERT_FROM_DAY ? days[SICK_CERT_FROM_DAY - 1] : null,
    certReceived: chain.certReceived,
    day14, fkDeadline: day14 ? sickAddDays(day14, SICK_FK_REPORT_DAYS) : null,
  };
}

export type SickAttestStatus = "approved" | "rejected" | "pending" | "tidigare";

/** Attestläget för en sjukdag. Dagar före attestkravet utan beslut gäller som tidigare. */
export function sickAttestStatus(decision: string | null | undefined, day: string, attestFrom = SICK_ATTEST_FROM): SickAttestStatus {
  if (decision === "approved" || decision === "rejected") return decision;
  return day < attestFrom ? "tidigare" : "pending";
}

/** Texten om karens på sjukdagens rad. */
export function sickKarensText(info: SickDayInfo): string {
  if (info.dayNo !== 1) return "";
  return info.chain.karens
    ? `karensavdrag görs i Fortnox (${info.chain.karensCount12m} av ${SICK_KARENS_MAX_12M} på 12 månader)`
    : `ingen karens, ${SICK_KARENS_MAX_12M} karensavdrag redan gjorda på 12 månader`;
}

/**
 * Vad en sjukdag blir i löneunderlaget: bara attesterade dagar tas med,
 * dag 1 till 14 som sjuklön (SJK) och dag 15 och framåt som sjukfrånvaro
 * hos Försäkringskassan utan lön från arbetsgivaren.
 */
export function sickPayrollLine(
  info: SickDayInfo | null,
  decision: string | null | undefined,
  day: string,
  attestFrom = SICK_ATTEST_FROM,
): { include: boolean; lineType: string; detail: string } {
  const status = sickAttestStatus(decision, day, attestFrom);
  const include = status === "approved" || status === "tidigare";
  if (!info) return { include, lineType: "SJK", detail: "" };
  const parts = [`dag ${info.dayNo} i sjukperioden`];
  const karens = sickKarensText(info);
  if (karens) parts.push(karens);
  if (info.phase === "fk") parts.push("Försäkringskassan, ingen sjuklön från arbetsgivaren");
  if (info.certRequired && !info.chain.certReceived) parts.push("läkarintyg krävs från dag 8");
  return { include, lineType: info.phase === "fk" ? SICK_FK_LINE_TYPE : "SJK", detail: parts.join(", ") };
}
