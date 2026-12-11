import { useState } from "react";
import { CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { haccpCommentRequired, haccpTime, type HaccpSection } from "@/lib/haccp";
import { Link } from "react-router-dom";
import { HaccpRegistration } from "./HaccpRegistration";
import { HaccpCookFromRaw } from "./HaccpCookFromRaw";

const statusLabels = { ok: "OK", saknas: "Saknas", avvikelse: "Avvikelse", inget_idag: "Inget i dag" };
const markingText = "Första etiketten i varje sats är kontrollerad mot receptet (allergener, datum, sats).";
export default function HaccpSectionCard({ section, storeId, readonly, busy, review, refresh }: { section: HaccpSection; storeId: string; readonly: boolean; busy: boolean; review: (comment: string) => void; refresh: () => void }) {
  const [comment, setComment] = useState(section.comment ?? "");
  const needsComment = haccpCommentRequired(section);
  return <section aria-label={section.rubrik} className={`rounded-md border border-border border-l-4 bg-card p-4 space-y-3 min-w-0 ${section.auto_status === "avvikelse" ? "border-l-destructive" : section.auto_status === "saknas" ? "border-l-warning" : section.auto_status === "ok" ? "border-l-success" : "border-l-border"}`}>
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h2 className="font-heading text-lg">{section.rubrik}</h2>
      <Badge variant={section.auto_status === "avvikelse" ? "destructive" : "outline"}>{statusLabels[section.auto_status]}</Badge>
    </div>
    {section.nyckel === "markning" && <p className="text-sm">{markingText}</p>}
    {section.nyckel === "mottagning" && <p className="text-sm">Färsk fisk högst 2 °C, övriga kylvaror högst 4 °C.</p>}
    {section.nyckel === "kokning" && <p className="text-sm">Kärntemperatur minst 75 °C. Lagens temperatur högst 4 °C, pH sparas per sats.</p>}
    {section.nyckel === "utlastning" && <p className="text-sm">Kylvaror högst 4 °C, frysvaror högst −18 °C. Varje skickad order ska ha temperatur.</p>}
    {section.nyckel === "nedkylning" && <p className="text-sm">Kokta skaldjur ska kylas till högst 8 °C inom fyra timmar (240 minuter).</p>}
    {section.nyckel === "avvikelser" && <p className="text-sm">Öppna avvikelser: <span className="font-mono tabular-nums">{section.auto_rader.length}</span></p>}
    {section.nyckel === "kokning" && !readonly && !section.reviewed && <HaccpCookFromRaw storeId={storeId} onSaved={refresh} />}
    {section.auto_rader.length === 0 && <p className="text-sm text-muted-foreground">{section.auto_status === "saknas" ? "Underlag saknas för dagens kontroll." : "Inga registreringar i dag."}</p>}
    <div className="divide-y divide-border">{section.auto_rader.map((row, i) => <div className="py-3 space-y-1 break-words" key={row.lot_id ?? row.control_point_id ?? row.order_id ?? row.id ?? i}>
      <p className="font-medium text-sm">{row.namn ?? row.vara ?? row.rubrik ?? (row.stadning ? `Städning signerad av ${row.stadning}` : "Kontroll")}</p>
      {row.parti && <p className="font-mono text-sm">Parti {row.parti}</p>}
      {row.test && <p className="text-sm"><span className="rounded border border-warning bg-warning/10 px-1.5 py-0.5 font-medium">Testregistrering</span>{row.test_orsak ? ` ${row.test_orsak}` : ""}</p>}
      {"leverantor" in row && row.temperatur != null && row.efterregistrerad && <p className="text-sm"><span className="rounded border border-border bg-muted px-1.5 py-0.5 font-medium">Efterregistrerad</span> Mättid {row.temperatur_mattid ? haccpTime(row.temperatur_mattid) : "okänd"} · källa {row.temperatur_kalla || "okänd"}{row.temperatur_registrerad ? ` · registrerad ${haccpTime(row.temperatur_registrerad)}` : ""}</p>}
      {"leverantor" in row && <p className="text-sm">Leverantör: {row.leverantor || "Saknas"}. Temperatur: <span className="font-mono">{row.temperatur ?? "Saknas"}</span> °C</p>}
      {row.sparr && <div role="alert" className="rounded-md border border-destructive bg-destructive/10 p-2 text-sm text-destructive">
        <p className="font-medium">Spärrat: får inte säljas, plockas, flyttas eller märkas</p>
        {(row.sparr_avvikelser ?? []).map((d: any) => <Link key={d.id} className="block underline min-h-11 py-2" to={`/food-safety?avvikelse=${d.id}`}>Avvikelse: {d.title}</Link>)}
      </div>}
      {row.bast_fore && <p className="text-sm">Bäst före <span className="font-mono">{row.bast_fore}</span></p>}
      {row.control_point_id && (row.period === "vecka"
        ? <p className="text-sm">Veckokontroll från <span className="font-mono">{row.vecka_fran}</span>: {row.antal > 0 ? "signerad denna vecka" : "inte signerad denna vecka, senast lördag"}</p>
        : <p className="text-sm"><span className="font-mono">{row.antal} av {row.krav}</span> mätningar</p>)}
      {row.order_id && <p className="text-sm">Skickad <span className="font-mono">{haccpTime(row.skickad)}</span>. {row.kyl == null ? "Temperatur saknas" : <>Kyl <span className="font-mono">{row.kyl} °C</span>{row.frys != null && <> · Frys <span className="font-mono">{row.frys} °C</span></>} · {row.utlastning_status === "avvikelse" ? "Avvikelse" : "Godkänd"} · {row.registrerad_av}, {haccpTime(row.registrerad)}</>}</p>}
      {row.signerad && <p className="text-sm font-mono">{haccpTime(row.signerad)}</p>}
      {row.beskrivning && <p className="text-sm">{row.beskrivning}</p>}
      {"atgard" in row && <p className="text-sm">Omedelbar åtgärd: {row.atgard || "Saknas"}</p>}
      {(row.matningar ?? row.journaler ?? []).map((m: any, index: number) => <p className="text-sm text-muted-foreground" key={index}>
        <span className="font-mono">{haccpTime(m.tid ?? m.start)} {m.slut ? `till ${haccpTime(m.slut)}` : ""}</span> · {m.varde === "true" ? "Ja" : m.varde === "false" ? "Nej" : m.varde ?? `${m.temperatur} °C`} · {m.status === "godkand" ? "Godkänd" : "Avvikelse"}{m.lag_temperatur != null || m.lag_ph != null ? <> · Lag <span className="font-mono">{m.lag_temperatur ?? "–"} °C, pH {m.lag_ph ?? "–"}</span> · {m.lag_status === "avvikelse" ? "Avvikelse" : "Godkänd"}</> : null}
      </p>)}
      {!readonly && !section.reviewed && (row.control_point_id || (["mottagning", "kokning", "nedkylning"].includes(section.nyckel) && row.lot_id) || (section.nyckel === "utlastning" && row.order_id && row.kyl == null)) && <HaccpRegistration section={section.nyckel} row={row} onSaved={refresh} />}
    </div>)}</div>
    {section.reviewed ? <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-success">
      <p className="flex items-center gap-2"><CheckCircle2 className="h-4 w-4 shrink-0" />Genomgånget av {section.reviewed_by_name}, {haccpTime(section.reviewed_at)}</p>
      {!readonly && <Button variant="ghost" className="min-h-11" disabled={busy} onClick={() => review("")}>Ångra genomgång</Button>}
      {section.comment && <p className="w-full text-foreground">{section.comment}</p>}
    </div> : !readonly && <div className="space-y-2">
      {needsComment && <Label className="block space-y-1">Kommentar, minst 10 tecken<Textarea aria-label={`Kommentar ${section.rubrik}`} value={comment} onChange={e => setComment(e.target.value)} /></Label>}
      <Button variant="outline" className="min-h-11 w-full sm:w-auto" disabled={busy || (needsComment && comment.trim().length < 10)} onClick={() => review(section.nyckel === "markning" ? markingText : comment)}>Genomgånget</Button>
    </div>}
  </section>;
}