# Butikspris ur dagspris – S1b

## Formel och urval

Adminpanelen **Prissättning → Butikspris ur dagspris** använder den aktiva svenska prislistan, senaste gällande pris per produkt och aktiva kg-varor. Styckvaror ingår endast när listpriset är ≤ 1 och `retail_suggested > 1`: förslaget är då rekommendationen utan avrundning.

Kostnadsbas är befintlig `effectiveCost`: aktivt dagspris med partier, annars reservpris. Kostnad ≤ 0 ger inget förslag. Kategori-TG hämtas ur aktiv `pricing_rules` med stage butik_tg, scope_type category, method margin_pct, annars Väst/butik i margin_targets (45 %). Inga kategoriregler har seedats. Panelen kan skapa/uppdatera dessa med tom moms och slut49_79_98; äldre tvåstegsregler lämnas oförändrade.

Pris exkl. moms = kostnad / (1 − TG/100); pris inkl. = × (1 + moms/100). Moms kommer från befintlig resolveVatRate, fsab-se, produktkategori och SEK, bara gällande momsrader. Avrundning uppåt: minsta av h×100+49, +79, +98 eller (h+1)×100+49 som är minst det oavrundade priset. 100/0,55×1,06 = 192,7272727 → 198.

Status: nytt när gällande ≤ 1; oförändrat vid exakt samma pris; ändring annars; stopp om absolut förändring överstiger 30 % mot gällande > 1. Varje stopp kräver egen bekräftelse. Alla utan stopp omfattar manuellt både dagspris, reservpris och rekommenderat butikspris; daglig publicering är snävare.

## Publicering och säkerhet

Panelen skickar endast produkt-id, visat förslag/gällande pris och radens stoppbekräftelse. `butikspris-daily` verifierar inloggning och samma adminroll som price-publish, läser om underlaget och beräknar med exakt samma rena motor som `src/lib/butikspris.ts`. Ändrade förslag avvisas. Den service-only transaktionen `butikspris_publish` låser lista/produkter, kontrollerar underlag/stopp, skriver price_history och price_publish_log och anropar befintliga pos_publish_prices atomiskt. Listans vat_category bevaras. Ett fel rullar tillbaka hela batchen. Ingen Shopify-, SumUp-, Nimpos- eller Fortnox-skrivning görs. pos_publish_prices befintliga prisjournal följer med som tidigare; inga lager eller försäljningsrader skapas.

Kostnads- och momsmodulerna har flyttats byte-exakt till _shared/pricing och exporteras tillbaka från sina befintliga frontendfiler för en enda motor i browser och Deno. Root AGENTS.md har full storleksbudget; denna strukturella regel dokumenteras här. Den äldre prisregelpanelen läser bara sina två tidigare stages så den inte visar nya butik_tg-regler med fel led.

## Daglig körning

`butikspris-dagspris`, id 66, schedule `30 7,8 * * *` (S1d; tidigare `10 3,4 * * *`), active true, target_kind edge_function, target_path butikspris-daily, body {"action":"daily"}. Två autentiserade anrop/dygn via managed cron-auth. Intern Stockholm-kontroll tillåter bara 09-timmen; schemat levererar minut 30. Befintliga prisflode-ko id 46, `0 3,4 * * *`, lämnas orört (dess äldre x-cron-secret-autentisering migreras inte).

`system_settings.butikspris_dagspris_aktivt=false`, standard av. Endast day_price från aktiva partier med status nytt/ändring publiceras automatiskt. Reservpris, rekommendation, oförändrat, saknad kostnad och stopp hoppas över. Varje dagsanrop skriver körningsstart och slut/skipped/fel i price_publish_log med request.kind=butikspris_run; panelen visar senaste tio. Den avstängda funktionen returnerade på riktigt:

```json
{
  "skipped": "Butikspris ur dagspris är avstängt",
  "run_id": "a3a33c46-d5d6-4fe6-8e49-7149089fd863",
  "published": 0
}
```

## Kassa: manuell katalogimport kvarstår

SumUp saknar katalog-API. Publicerade listpriser når kassan först när **Katalog SumUp** exporteras och importeras på nytt i me.sumup.com. Dagliga fiskpriser innebär daglig import tills SumUp får katalog-API. Ingen extern katalogimport görs av denna etapp.

## Acceptans 6 december 2026 – före publicering

Beräkningen läste senaste listpris, inte alla historiska prisrader. 430 förslag (kg samt en tillåten styckrekommendation):

```json
{
  "status": {
    "nytt": 348,
    "andring": 15,
    "oforandrat": 0,
    "stopp": 67,
    "saknar_kostnad": 0
  },
  "source": {
    "day_price": 21,
    "cost_price": 408,
    "rek_butik": 1
  }
}
```

Tio verkliga rader ordagrant, alla kolumner (extra orundat_inkl och vat_category redovisas också):

```jsonl
{"product_id":"2b88a356-b0d4-482c-a205-5914126db73b","sku":"FS-058-HEL","namn":"Hel fjärsing","kategori":"Färsk Fisk","enhet":"kg","kostnadsbas":152,"kalla":"day_price","antal_partier":1,"day_price_updated_at":"2026-12-05T23:05:00.032987+00:00","tg":45,"moms":6,"pris_exkl":276.3636363636363,"orundat_inkl":292.94545454545454,"forslag_inkl":298,"gallande":152,"forandring":96.05263157894737,"status":"stopp","vat_category":"food"}
{"product_id":"99a942d2-7801-4570-996b-042c75566f8b","sku":"FS-026-HEL-SE","namn":"Hel Gös Svensk","kategori":"Färsk Fisk","enhet":"kg","kostnadsbas":93,"kalla":"day_price","antal_partier":1,"day_price_updated_at":"2026-12-05T23:05:00.032987+00:00","tg":45,"moms":6,"pris_exkl":169.09090909090907,"orundat_inkl":179.23636363636362,"forslag_inkl":198,"gallande":93,"forandring":112.90322580645163,"status":"stopp","vat_category":"food"}
{"product_id":"ed38351b-61e4-4fbc-9a96-af6a42d75f21","sku":"KOL-001-HEL-2","namn":"Hel Kolja 2","kategori":"Färsk Fisk","enhet":"kg","kostnadsbas":54,"kalla":"day_price","antal_partier":1,"day_price_updated_at":"2026-12-05T23:05:00.032987+00:00","tg":45,"moms":6,"pris_exkl":98.18181818181817,"orundat_inkl":104.07272727272726,"forslag_inkl":149,"gallande":54,"forandring":175.92592592592592,"status":"stopp","vat_category":"food"}
{"product_id":"bd22114e-2a70-471b-914a-68bc65167eb4","sku":"DE-001","namn":"Laxpaté","kategori":"Delikatesser","enhet":"kg","kostnadsbas":220,"kalla":"cost_price","antal_partier":0,"day_price_updated_at":"2026-12-05T23:05:00.032987+00:00","tg":45,"moms":6,"pris_exkl":399.99999999999994,"orundat_inkl":423.99999999999994,"forslag_inkl":449,"gallande":380.77,"forandring":17.918953699083442,"status":"andring","vat_category":"food"}
{"product_id":"c1fff3f6-9e76-4d01-a64b-4b345ab5178a","sku":"DE-001-LOS","namn":"Laxpaté lösvikt","kategori":"Delikatesser","enhet":"kg","kostnadsbas":220,"kalla":"cost_price","antal_partier":0,"day_price_updated_at":"2026-12-05T23:05:00.032987+00:00","tg":45,"moms":6,"pris_exkl":399.99999999999994,"orundat_inkl":423.99999999999994,"forslag_inkl":449,"gallande":380.77,"forandring":17.918953699083442,"status":"andring","vat_category":"food"}
{"product_id":"ae592874-a9ce-4c1f-bc56-c2c7127f9661","sku":"KK-019-LYX-LOS","namn":"Lyx-paté lösvikt","kategori":"Delikatesser","enhet":"kg","kostnadsbas":220,"kalla":"cost_price","antal_partier":0,"day_price_updated_at":"2026-12-05T23:05:00.032987+00:00","tg":45,"moms":6,"pris_exkl":399.99999999999994,"orundat_inkl":423.99999999999994,"forslag_inkl":449,"gallande":1,"forandring":44800,"status":"nytt","vat_category":"food"}
{"product_id":"7cc7a56e-9bb8-43e4-a739-023a4dd30c67","sku":"VK-013","namn":"Janssons Frestelse liten","kategori":"Varmkök","enhet":"st","kostnadsbas":1,"kalla":"rek_butik","antal_partier":0,"day_price_updated_at":"2026-12-05T23:05:00.032987+00:00","tg":45,"moms":6,"pris_exkl":74.52830188679245,"orundat_inkl":79,"forslag_inkl":79,"gallande":1,"forandring":7800,"status":"nytt","vat_category":"food"}
{"product_id":"c41f2ed1-c044-4132-a228-a66d0ae6d041","sku":"FS-025","namn":"Bergtunga","kategori":"Färsk Fisk","enhet":"kg","kostnadsbas":123,"kalla":"cost_price","antal_partier":0,"day_price_updated_at":"2026-12-05T23:05:00.032987+00:00","tg":45,"moms":6,"pris_exkl":223.63636363636363,"orundat_inkl":237.05454545454546,"forslag_inkl":249,"gallande":438.6,"forandring":-43.228454172366625,"status":"stopp","vat_category":"food"}
{"product_id":"f3977698-a73b-4054-b92f-141d1a7a010b","sku":"FS-025-FIL-BAS","namn":"Bergtungafilé Basic","kategori":"Färsk Fisk","enhet":"kg","kostnadsbas":302.48,"kalla":"cost_price","antal_partier":0,"day_price_updated_at":"2026-12-05T23:05:00.032987+00:00","tg":45,"moms":6,"pris_exkl":549.9636363636364,"orundat_inkl":582.9614545454546,"forslag_inkl":598,"gallande":438.6,"forandring":36.34290925672594,"status":"stopp","vat_category":"food"}
{"product_id":"670dcfc1-2ff0-458d-b0f1-1fdb1edc0b1f","sku":"KK-019","namn":"Paté","kategori":"Delikatesser","enhet":"kg","kostnadsbas":1,"kalla":"cost_price","antal_partier":0,"day_price_updated_at":"2026-12-05T23:05:00.032987+00:00","tg":45,"moms":6,"pris_exkl":1.8181818181818181,"orundat_inkl":1.9272727272727272,"forslag_inkl":49,"gallande":1,"forandring":4800,"status":"nytt","vat_category":"food"}
```

17 butikspristester + 17 befintliga katalogtester = 34 godkända. Avrundning: 215→249, 249→249, 250→279, 280→298, 298→298, 299→349, 40→49, 1000→1049; formeltest och stopp/passande källor/sommar-vinter också godkända. Inloggat separat admin-testkonto verifierade stopp: publicering inaktiv före bekräftelse, aktiv efter; ingen publicering i kontrollsteg 1–4. Panel 390/1280 px utan sidöverhäng eller JavaScript-fel. Verklig serverpreview gav samma 430 rader.

**Full TypeScript-kontroll kan inte köras manuellt i miljön**; den är inte redovisad som godkänd. Automatisk byggkontroll visar build OK.

## Avsedd provpublicering

Vald kandidat: Hel Kolja Svensk, SKU KOL-001-HEL-SE, product_id edd0de65-1f46-4ee2-9bc1-3d9a3e4476d6. Dagspris 65 kr, ett aktivt parti, TG45, moms6, oavrundat 125,272727 → 149 kr/kg, tidigare 1 kr, status nytt, förändring 14 800 %. Minsta absoluta förändringsprocent bland dagspris/nytt, SKU som stabilt skiljekriterium. Exakt en rad publicerades via panelen 6 december 2026 15:06:50 Stockholm. Raden behålls; teståtkomst tas bort.


### Återlästa publiceringsrader (verkliga)

```json
{
  "price_history": {
    "id": "4c64da05-7666-4f8e-8ebe-c2ed45cc69f9",
    "product_id": "edd0de65-1f46-4ee2-9bc1-3d9a3e4476d6",
    "sku": "KOL-001-HEL-SE", "old_price": 1, "new_price": 149,
    "valid_from": "2026-12-06", "reason": "dagspris",
    "changed_by": "agent-test+5b469049@example.com",
    "publish_status": "publicerad", "published_at": "2026-12-06T14:06:50.289154+00:00"
  },
  "pos_price_list_items": {
    "price_list_id": "376ffadc-35e9-4589-887a-5534c033845d",
    "product_id": "edd0de65-1f46-4ee2-9bc1-3d9a3e4476d6",
    "price_inc_vat": 149, "vat_category": "food",
    "valid_from": "2026-12-06T14:06:50.289154+00:00",
    "published_at": "2026-12-06T14:06:50.289154+00:00",
    "published_by": "86795871-aae6-4232-a6de-fa9b0f07b048"
  },
  "price_publish_log": {
    "id": "697f0ac3-d841-41e1-8bbe-5685d9e6db6a",
    "price_history_id": "4c64da05-7666-4f8e-8ebe-c2ed45cc69f9",
    "sku": "KOL-001-HEL-SE", "target": "kassa", "status": "ok",
    "response": {"price_inc_vat":149}, "error": null,
    "created_at": "2026-12-06T14:06:50.289154+00:00"
  }
}
```

Loggens request är kind butikspris_product, daily=false, actor testkontots UUID samt hela den ovan redovisade kandidatraden och confirmed=false. Databasen bekräftade **exakt 1 ny dagspris-historikrad** sedan etappen började. Listans äldre 1-kronorsrad behålls som historik. Katalog SumUp för Eriksberg visade och laddade ner **700 rader**, **83 kg**, **525 streckkoder**, moms **690×6 % / 10×25 %**. SKU KOL-001-HEL-SE exporterades med Price 149.00 och Unit weight.kilogram. S1-katalogfilerna ändrades inte. Dess platshållarräknare är fortsatt 612 eftersom den äldre prisraden fortfarande finns; det är inte 612 unika aktuella platshållare. Upprepade senare prisändringar kan behöva separat katalogrättning till senaste pris per produkt; ingen sådan ändring görs här.

De misslyckade första försöken skrev **0** historik-/pris-/loggrader (hela transaktionen rullades tillbaka). Orsaken var e-postläsning från en profiltabell som inte finns i projektet; rättad i separat migration till befintliga staff. Därefter lyckades precis en publicering, och ingen ompublicering gjordes. Dagsbrytaren är fortsatt **false**; schemat är aktivt men kan inte publicera medan brytaren är avstängd. Den naturliga schemalagda 05:10-körningen har inte hunnit inträffa; avstängt anrop och schemametadata är verifierade, aktiv dagskörning är inte provad med verklig prispublicering.

Ändringsomfattning från d3f8935c: prismodulens panel/hooks/rena beräkning, nya butikspris-daily och gemensamma prisfiler, två migrationer med genererade typer/journal/snapshots, docs samt obligatoriska roadmap.md. Inga SumUp-, Nimpos-, Shopify- eller Fortnoxflödesfiler har ändrats. En mellanliggande commit 17f59085 sparade de gemensamma prisfilerna under arbetet; dess rubrik är inte bevis för data-publicering (databasen visade då 0 nya prisrader).


Git-statistik före detta statistikavsnitt (`git diff d3f8935c --stat`, inkluderar staged nya filer):

```text
 docs/butikspris-dagspris.md                        | 116 +++++++++++++++++++++
 docs/sumup-integration.md                          |   5 +
 drizzle/migrations/0126_butikspris_dagspris.sql    |  87 ++++++++++++++++
 drizzle/migrations/0127_butikspris_actor_email.sql |   8 ++
 drizzle/migrations/meta/0126_snapshot.json         |  18 ++++
 drizzle/migrations/meta/0127_snapshot.json         |  18 ++++
 drizzle/migrations/meta/_journal.json              |  14 +++
 roadmap.md                                         |   7 ++
 src/components/pricing/ButiksprisPanel.tsx         |  53 ++++++++++
 src/hooks/useButikspris.ts                         |  14 +++
 src/hooks/usePricingRules.ts                       |   1 +
 src/integrations/supabase/types.ts                 |  22 +++-
 src/lib/butikspris.test.ts                         |  19 ++++
 src/lib/butikspris.ts                              |   2 +
 src/lib/effectiveCost.ts                           |  40 +------
 src/lib/vatRates.ts                                |  35 +------
 src/pages/Pricing.tsx                              |   3 +
 supabase/functions/_shared/pricing/butikspris.ts   |  54 ++++++++++
 .../functions/_shared/pricing/butiksprisData.ts    |  20 ++++
 .../functions/_shared/pricing/effectiveCost.ts     |  32 ++++++
 supabase/functions/_shared/pricing/vatRates.ts     |  33 ++++++
 supabase/functions/butikspris-daily/index.ts       |  76 ++++++++++++++
 22 files changed, 603 insertions(+), 74 deletions(-)
```

## Etapp S1d: körtid 09:30 och Kör nu

Kedja: inrapportering klar 09:30 → butikspris ur dagspris 09:30 → roboten hämtar och importerar katalogen 09:35 → klart i kassan före 10:00.

- Cronjobbet `butikspris-dagspris` körs `30 7,8 * * *` UTC; funktionen publicerar bara när klockan är 09 i Europe/Stockholm (sommar 07:30 UTC, vinter 08:30 UTC). Brytaren heter "Daglig körning 09:30".
- "Kör nu" (admin) kör samma urval som dagskörningen direkt, oavsett brytaren: bara dagsprisbaserade rader, status nytt/ändring, utan stopp. Loggas i `price_publish_log` som `kind butikspris_run`, `trigger kor_nu`, `actor` = användarens id. Därefter visas länken "Exportera katalogen nu" till Katalog SumUp med Eriksberg (MRH1WK0Q) förvald.
- Larm (a) i Katalogimport SumUp gäller från 10:00 lokal tid.

### S1d acceptans (6 december 2026)

- cron `butikspris-dagspris`: id 66, `30 7,8 * * *`, active true, edge_function butikspris-daily, body {"action":"daily"}.
- Kör nu med tillfälligt admin-testkonto, brytaren av: publicerade 4, hoppade 426, stopp 67 (FS-001-ROK 1→349, FS-029-HEL-1 640→449, HAVS-001-K-XL 1→549, HAVS-001-STJ-P 1→398). Loggrad status ok, trigger kor_nu, actor = testkontots id. Länken öppnade `/pos-live?flik=prices&profil=MRH1WK0Q` med Eriksberg förvald. Ett första försök loggades som fel ("Daglig publicering är avstängd") innan Kör nu bytte till manuell adminpublicering; inget publicerades då.
