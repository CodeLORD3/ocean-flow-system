import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders, effectiveLast, isOpenShift } from "../_shared/clock.ts";
import { staffShiftCloseAllowed } from "../_shared/autoClose.ts";
import { svenskDagSista, svenskDagStart, svenskDatum } from "../_shared/setime.ts";

/**
 * Stänger alla stämplingar som startade före dagens datum (Stockholm-tid).
 *
 * Självläkande: den tittar inte bara på gårdagen, utan på allt som ligger kvar
 * öppet från en tidigare dag. Varje pass stängs vid slutet av sitt eget dygn,
 * så en missad natt ger inte felaktigt långa arbetspass.
 *
 * Ingen som fortfarande arbetar stängs: raden måste ha stått öppen i minst
 * 16 timmar, och om stämpeljournalen fortfarande är öppen lämnas den till
 * journalens egen regel (auto_close_open_time_entries), som bygger om raden.
 */
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  try {
    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    );

    const localDate = svenskDatum();
    const startOfToday = svenskDagStart(localDate);

    const { data: openRows, error: readErr } = await supabase
      .from("staff_shifts")
      .select("id, clocked_in_at, time_entry_in_id")
      .is("clocked_out_at", null)
      .lt("clocked_in_at", startOfToday.toISOString());

    if (readErr) {
      console.error("auto-clock-out read failed:", readErr.message);
      return new Response(JSON.stringify({ error: readErr.message }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const closed: { id: string; closed_at: string }[] = [];

    for (const row of openRows ?? []) {
      let journalOpen = false;
      if (row.time_entry_in_id) {
        const { data: inEntry } = await supabase.from("time_entries").select("employee_id").eq("id", row.time_entry_in_id).maybeSingle();
        if (inEntry?.employee_id) {
          const { data: recent } = await supabase
            .from("time_entries")
            .select("id, type, occurred_at, corrects_entry_id, correction_kind")
            .eq("employee_id", inEntry.employee_id)
            .order("occurred_at", { ascending: false })
            .limit(60);
          journalOpen = isOpenShift(effectiveLast(recent ?? [])?.type);
        }
      }
      if (!staffShiftCloseAllowed({ clockedInAt: row.clocked_in_at, startOfToday, journalOpen })) continue;
      const shiftDay = svenskDatum(new Date(row.clocked_in_at));
      const closeAt = svenskDagSista(shiftDay);

      const { error } = await supabase
        .from("staff_shifts")
        .update({ clocked_out_at: closeAt.toISOString() })
        .eq("id", row.id);

      if (error) {
        console.error(`auto-clock-out failed for shift ${row.id}:`, error.message);
        return new Response(JSON.stringify({ error: error.message, shift_id: row.id }), {
          status: 500,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      closed.push({ id: row.id, closed_at: closeAt.toISOString() });
    }

    return new Response(JSON.stringify({ closed: closed.length, shifts: closed }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    console.error("auto-clock-out error:", msg);
    return new Response(JSON.stringify({ error: msg }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
