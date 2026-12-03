import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { supabase } from "@/integrations/supabase/client";
import { ALLERGENS } from "@/lib/catering";
import { INGREDIENT_SOURCES, SOURCE_LABELS, type Declaration } from "@/lib/productDeclarations";

export function DeclarationEditor({ product, onSaved }: { product: Declaration; onSaved: (allergens: string[], confirmed: boolean) => void }) {
  const [text, setText] = useState(product.own_ingredients_text ?? "");
  const [source, setSource] = useState(product.own_ingredients_source || "manuell");
  const [allergens, setAllergens] = useState(product.own_allergens ?? []);
  const [missing, setMissing] = useState(Boolean(product.sub_ingredients_missing));
  const [exempt, setExempt] = useState(Boolean(product.declaration_not_required));
  const [confirmed, setConfirmed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const save = async () => {
    if (!product.id) return;
    setBusy(true); setError("");
    try {
      const { error: failure } = await supabase.from("products").update({
        ingredients_text: text.trim() || null, ingredients_source: text.trim() ? source : null,
        allergens, sub_ingredients_missing: missing, declaration_not_required: exempt,
        ...(confirmed ? { ingredients_checked_at: new Date().toISOString(), allergens_checked: true } : {}),
      }).eq("id", product.id);
      if (failure) throw failure;
      onSaved(allergens, confirmed);
    } catch (failure) { setError(failure instanceof Error ? failure.message : "Kunde inte spara."); }
    finally { setBusy(false); }
  };
  return <div className="space-y-3 min-w-0">
    {product.inherited_from && <p className="text-sm text-muted-foreground">Arv från förälder: {product.ingredients_text}</p>}
    <Label htmlFor={`ingr-${product.id}`}>Ingredienser i fallande ordning</Label>
    <Textarea id={`ingr-${product.id}`} value={text} onChange={e => { setText(e.target.value); setSource("manuell"); setConfirmed(false); }} className="min-h-28" />
    <Label>Källa</Label>
    <Select value={source} onValueChange={setSource}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent>{INGREDIENT_SOURCES.map(s => <SelectItem key={s} value={s}>{SOURCE_LABELS[s]}</SelectItem>)}</SelectContent></Select>
    <Label>Allergener (EU 14)</Label>
    <div className="grid grid-cols-2 gap-2">{ALLERGENS.map(a => <label key={a.key} className="flex min-h-11 items-center gap-2 text-sm"><Checkbox checked={allergens.includes(a.key)} onCheckedChange={v => { setAllergens(old => v ? [...old, a.key] : old.filter(k => k !== a.key)); setConfirmed(false); }} />{a.label}</label>)}</div>
    <label className="flex min-h-11 items-center gap-2 text-sm"><Checkbox checked={missing} onCheckedChange={v => { setMissing(Boolean(v)); setConfirmed(false); }} />Underingredienser saknas</label>
    <label className="flex min-h-11 items-center gap-2 text-sm"><Checkbox checked={exempt} onCheckedChange={v => setExempt(Boolean(v))} />Ingen deklaration krävs (rå, oförpackad vara)</label>
    <label className="flex min-h-11 items-start gap-2 text-sm"><Checkbox checked={confirmed} disabled={missing} onCheckedChange={v => setConfirmed(Boolean(v))} />Jag bekräftar ingredienser och allergener mot recept eller leverantörsspecifikation.</label>
    {missing && <p className="text-sm text-warning">Förteckningen är ofullständig och kan inte markeras som kontrollerad.</p>}
    {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    <Button onClick={save} disabled={busy}>{busy ? "Sparar …" : "Spara deklaration"}</Button>
  </div>;
}