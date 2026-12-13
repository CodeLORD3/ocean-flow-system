/**
 * Bryggan mellan följesedelsinläsningen och lagerledgern (AP-9).
 *
 * Rader från en inköpsrapport blir partier och en inleveransrörelse mot
 * Grossist Flytande. Kostpriset från följesedeln är preliminärt tills
 * fakturan bekräftar det, därför sätts lots.price_status = 'preliminar'.
 */
import { supabase } from "@/integrations/supabase/client";
import { recordMovement } from "@/lib/stockLedger";
import { grossistStoreId, inkopslagerId } from "@/lib/locations";


export * from "../../supabase/functions/_shared/purchasing/postingPlan";
import { postingPayload, type PostingPlan } from "../../supabase/functions/_shared/purchasing/postingPlan";

/**
 * Bokför planen i en enda databastransaktion: partier med preliminärt pris,
 * en inleveransrörelse per parti mot Grossist Flytande och kopplade rader.
 * Allt eller inget — vid fel skrivs ingenting. Interna partinummer sätts av
 * databasen (IL-ÅÅÅÅ-NNNN); leverantörens partinummer sparas som
 * supplier_lot_id och behöver därför inte vara unikt.
 */
export async function postPurchaseReport(params: {
  reportId: string;
  plan: PostingPlan;
  /**
   * Vart varorna ska bokföras. Frågan ställs alltid vid inleverans:
   * inköpslager = vår men inte hos oss ännu, grossistlager = direkt packbart.
   * Utan val faller den tillbaka på inköpslagret.
   */
  locationId?: string | null;
}): Promise<{ lotIds: string[] }> {
  const { reportId, plan } = params;
  if (plan.blockers.length) {
    throw new Error(`Bokföringen stoppades: ${plan.blockers.join("; ")}`);
  }
  if (!plan.lots.length) {
    throw new Error("Inga rader kunde bokföras.");
  }

  const payload = postingPayload(plan);

  const { data, error } = await (supabase as any).rpc("post_purchase_report", {
    p_report_id: reportId,
    // Vald destination, annars inköpslagret (vår vara, ännu inte hos oss).
    p_location_id: params.locationId || (await inkopslagerId(await grossistStoreId())),
    p_lots: payload,
  });
  if (error) {
    throw new Error(error.message || "Bokföringen misslyckades. Inget har sparats.");
  }

  return { lotIds: (data as string[] | null) ?? [] };
}


/** Motbokar en tidigare bokförd rapport så saldot aldrig suddas ut. */
export async function unpostPurchaseReport(reportId: string): Promise<void> {
  // Hela avbokningen sker i databasen: den motbokar där partiet faktiskt ligger,
  // spärras om partiet flyttats eller förbrukats, och är idempotent vid dubbelklick.
  const { data, error } = await supabase.rpc("unpost_purchase_report", { _report_id: reportId });
  if (error) throw error;

  const result = data as any;
  if (result?.status === "blocked") {
    const details = (result.blocked_lots ?? [])
      .map((l: any) => {
        const events = (l.events ?? [])
          .map((e: any) => `${e.movement_type} ${e.quantity_kg} kg på ${e.location}`)
          .join(", ");
        return `${l.product} (parti ${l.lot_number}): ${l.received_kg} kg mottaget, ${l.remaining_kg} kg kvar${events ? ` — ${events}` : ""}`;
      })
      .join("\n");
    throw new Error(
      `Följesedeln kan inte avbokas eftersom varan redan flyttats eller förbrukats:\n${details}`,
    );
  }
}

