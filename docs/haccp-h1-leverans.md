# HACCP H1: leverans och körda bevis

Kontrollerat 30 november 2026 i utkastets egen databas. Ingen publicering och ingen ändring av skarpa lager, dagsrapporter eller integrationer.

## Levererat

Sidan **HACCP dagsjournal** på `/haccp`, nio avsnitt med automatisk sammanställning, registrering i korten, obligatorisk manuell genomgång, signering, fryst journal, återöppning med anledning och bevarad tidigare snapshot. Historik och datumval visas endast för historikbehöriga. Admin kan ställa in kravet, startdatum och vilka enheter som ingår. Dagsrapportens knapp och sparfunktion kontrollerar status. Dagens avslut får en femte post när kravet gäller.

Allt som ska gälla i appen ligger i migrationerna 0066 till 0069. De använder `IF NOT EXISTS`, `CREATE OR REPLACE`, villkorad policyregistrering och konfliktsäkra införanden. Kravet är avstängt från början. När utkastet accepteras följer ändringarna i databasstrukturen, Baldvins historikbehörighet och Amhults koppling till Produktionen med automatiskt. Utkastets data följer aldrig med.

## Nya tabeller, kolumner och funktioner

- `stores`: `haccp_signoff_required`, `haccp_signoff_from`, `haccp_covers_store_ids`.
- `haccp_day_reviews`: per butik och dag, genomgångar, signatur, fryst snapshot och återöppningslogg. RLS utan personalpolicies. Direkt läsning ger inga rader.
- `haccp_history_access`: särskild historiklista, inga personalpolicies, serviceåtkomst. Baldvins angivna user_id läggs in utan FK och med `ON CONFLICT DO NOTHING`.
- `cooking_records`: parti, start, slut, kärntemperatur, kommentar, registrerare, databassatt status och avvikelselänk. Samma företagsavgränsade personalregler som nedkylning.
- Publika funktioner: `haccp_can_see_history`, `haccp_day_get`, `haccp_day_review_section`, `haccp_day_sign`, `haccp_day_reopen`, `haccp_day_history`, `haccp_day_status`, `haccp_store_settings_set`.
- Hjälpfunktioner: `haccp_assert_access`, `haccp_day_locked_guard`, `evaluate_cooking_record`.
- Nya triggers endast på de nya tabellerna: lås för journal och bedömning av kokning.

Funktioner är behörighetskontrollerade, använder `search_path=public` och svensk dag i `Europe/Stockholm`. EXECUTE är återkallad från PUBLIC och anon. Inställningar använder samma `_feed_admin_check` som befintlig Partnerfeed, alltså admin eller platform_admin. Skarp read-only-kontroll bekräftade att Baldvin har `platform_admin`, `owner` och en personalrad; ett isolerat provkonto med dessa roller kunde ändra inställningarna.

## Exakta källor per avsnitt

| Avsnitt | Tabeller och kopplingar |
|---|---|
| Mottagning | `stock_movements.lot_id` till `lots.id`, `location_id` till `storage_locations.id`, där `storage_locations.store_id` ingår i butik plus täckta enheter. Positiva inrörelser på svensk dag, inte `tillverkning_in`. `lots.product_id` till `products.id`, `lots.supplier_id` till `suppliers.id`; temperatur från `lots.receiving_temp_c`. Enligt branschriktlinjerna (H1b): för produkter med kategorin `Färsk Fisk` ger över 2 °C avvikelse, för övriga varor över 4 °C. Saknad temperatur eller leverantör ger Saknas. |
| Temperatur | Aktiva `control_points` med butikens `store_id`, kategori `temperatur`, frekvens `dagligen`. `control_records.control_point_id` kopplas till punkten och filtreras på svensk mät-dag. Tre per punkt krävs; ingen punkt ger Saknas. |
| Kokning | `lot_transformations.to_lot_id` kopplas till `stock_transformations.target_lot_id`, med samma källparti, butik/täckta enheter, `transform_kind='bearbeta'` och svensk `performed_at`-dag. Resultatpartier visas via `lots` och `products`. `cooking_records.lot_id` måste finnas för varje parti. `evaluate_cooking_record` godkänner kärntemperatur minst 75 °C (H1b). |
| Nedkylning | Samma kokta resultatpartier, koppling `chilling_records.lot_id`. Sparade statusar används. Enligt branschriktlinjerna (H1b) bedömer `evaluate_chilling_record` registreringar mot högst 4 °C inom 240 minuter (fyra timmar). Befintliga rader räknas inte om. |
| Rengöring | Butikens aktiva dagliga `control_points` i kategori `rengöring` och dagens `control_records`, minst en `godkand` per punkt. Dessutom dagens ej ångrade `store_cleaning_signatures` via `store_id` och `dag`. |
| Märkning | Dagens `stock_transformations.target_lot_id` för butiken och täckta enheter, till `lots` och `products`. Manuell knapp sparar bekräftelsen: Första etiketten i varje sats är kontrollerad mot receptet (allergener, datum, sats). |
| Hållbarhet | Aktiva `lots` med `best_before` före journalens dag. Disponibelt fysiskt saldo läses som summa av befintliga `stock_movements` per parti och plats med `storage_locations.store_id` i butik/täckta enheter. Positiv kg- eller stycksumma ger avvikelse. Inget saldo skrivs. |
| Övriga kontroller | Butikens aktiva dagliga `control_points` som inte är temperatur/rengöring, samt dagens `control_records`. Saknas om någon punkt inte är registrerad. |
| Avvikelser | Öppna `deviations` för butikens `store_id`, utom `source='time_clock_rest'`. Antalet och raderna visas. Dagens rader utan `immediate_action` ger avvikelse. |

Kontrollpunkter utan `store_id` räknas inte som butikens punkter. Täckta enheters partidata räknas in, men deras egna kontrollpunkter räknas inte dubbelt.

## Acceptans: körda utfall

1. **Tillägg: godkänt.** Nya kolumner, tabeller, funktioner och triggers enligt listan. Enda inställningsraden som uppdateras är angiven Amhult-rad, om den finns. Ingen ändring av `daily_reports`, `dagsavslut_status`, befintliga policies/triggers, `stock_movements` eller nedkylningsgränser. Idempotens är kontrollerad i statements; hela migrationsserien har inte återkörts två gånger.
2. **Tom dag: godkänt.** Alla nio avsnitt returnerades, se det faktiska svaret nedan.
3. **För tidig signering: nekad.** Svenskt fel: `Gå igenom följande avsnitt före signering: Mottagning (OPRP 1), Temperatur (OPRP 2), Kokning (CCP 1), Nedkylning (CCP 2), Rengöring (OPRP 3), Märkning (OPRP 4), Hållbarhet (OPRP 5), Övriga kontroller, Avvikelser`.
4. **Kommentar: godkänt.** Tom kommentar och 9 tecken nekades med `Skriv en kommentar på minst 10 tecken om det som saknas eller avviker`. Exakt 10 tecken godkändes. Ångrad genomgång återställde reviewed=false.
5. **Signeringslås: godkänt.** Efter signering nekades genomgång samt direkt UPDATE och DELETE även genom serviceåtkomst. Fel: `Signerad HACCP-journal är låst`. Vanlig personal nekades återöppning. Historikpersonen återöppnade med minst tio tecken; loggen innehöll person, tid, anledning och tidigare snapshot med signerarens namn. Även återöppningsknappen kördes i vyn.
6. **Historik: godkänt med specificerad avvikelse.** Vanlig personal nekades historik och gårdagen med begärd svensk feltext. Historikpersonen kunde hämta båda via funktionerna. Direkt SELECT gav `[]` för båda kontona, avsiktligt enligt kravet på inga authenticated-policies. Detta motsäger acceptanspunktens önskan att historikpersonen också ska få direkt SELECT; den säkrare uttryckliga databasregeln har följts. Vanlig personals vy hade ingen historikflik, datumväljare eller inställningar.
7. **Dagsstatus: godkänt.** Före signering: `{"required":true,"signed":false,"klar":false}`. Efter: `{"required":true,"signed":true,"klar":true}`. Krav från morgondagen gav klar=true i dag; krav från dagens datum gav klar=false före signering.
8. **Dagsrapport: godkänt i inloggad vy.** Med krav visades kortet och Spara var avstängd. Öppna HACCP-knappen användes, nio avsnitt gicks igenom och signerades, därefter var Spara aktiverad. Kravet stängdes av för provbutiken och statusanropet tvingades svara HTTP 500: Spara var fortfarande aktiverad och inget spärrkort visades. Ingen dagsrapport sparades.
9. **Byggkontroll: godkänt.** Förhandsvisningens automatiska kontroller visar `build OK`, senast efter tidsjusteringen. 13 relevanta enhetstester passerade. Ingen separat manuell bygg- eller typkontroll kördes.

### Extra körda registreringsprov

- Mobil, 390 × 844: inga horisontella överflöden. Dator: journal och 30 dagars historik öppnades inloggat.
- Tre verkliga temperaturregistreringar på 2 °C via befintlig mät-hook. Första och andra gav Saknas, tredje OK. Automatisk OK räknades inte som manuell genomgång.
- Ja-kontroll registrerades via befintlig mät-hook och visades som godkänd.
- Omvandlingslänkat provparti: kokning på exakt 70 °C blev godkänd. 69,9 °C blev avvikelse och fick en avvikelselänk även när anropet försökte ange status godkand.
- Nedkylning på exakt 8 °C och 240 minuter godkändes genom den delade befintliga nedkylningsregistreringen.
- Vinter- och sommartid kontrollerades: 08:00 svensk vintertid lagras som 07:00 UTC, svensk sommartid som 06:00 UTC, oavsett enhetens tidszon.
- Ingen lagerrörelse skapades, inte ens för testpartierna. Testpartierna användes bara för journal- och omvandlingskopplingar.
- Förhandsvisningen gav befintliga React ref-varningar i kringliggande layout och komponenter; inga körfel hindrade HACCP-flödet. Dessa kringliggande komponenter ändrades inte.

## Städning

Efter proven togs provbutik, två provpersoner, extra agentkonto, provbolag/organisation, testpartier, testomvandlingar, kontrollpunkter, mätningar, journaler och testavvikelser bort. Bekräftat: testbutiker 0, testpersonal 0, journaler 0, lager­rörelser 0 och dagsrapporter 0 i utkastet. Historiklistan innehåller därefter endast Baldvins angivna id. Den tillfälliga `db/seed.sql` är borttagen så framtida utkast inte startar med dessa provkonton. Återanvändbara testfixturer ligger i `src/test`.

## Begränsningar och nästa etapp

- **Ingen serverspärr för dagsrapporter i H1**, enligt specifikationen. Ett direkt anrop utanför appens dagsrapportsida kan fortfarande skriva en rapport. Eventuell obligatorisk serverspärr behöver en uttryckligen beställd nästa etapp.
- Kravet behöver slås på för önskade butiker av admin. Inga kontrollpunkter skapas automatiskt.
- `lot_transformations` saknar fält för typ och butik. Därför används den befintliga `stock_transformations`-kopplingen för att skilja bearbetning rå till kokt från styckning. Äldre omvandlingar utan denna kompletterande koppling kan inte klassificeras säkert och räknas inte som kokning; inga namn eller partinummer gissas.
- Mottagning och hållbarhet har inte provats med lagerrörelser i denna etapp, eftersom lager uttryckligen inte fick röras. Mottagningstemperaturens inmatning finns, men har inte klickprovats på en verklig inleverans.
- Historikansvarig får ingen direkt tabelläsning, bara funktionsåtkomst, enligt databasdelen av specifikationen.
- PDF/export, påminnelser, automatisk uppläggning av kontrollpunkter, nya integrationer och administration av historiklistan ingår inte.

## Faktiskt tom-dag-svar

Se JSON nedan, taget från det körda personalprovet innan några mätningar skapades.
```json
{
  "day": "2026-11-30",
  "status": "oppen",
  "required": true,
  "sections": [
    {
      "nyckel": "mottagning",
      "rubrik": "Mottagning (OPRP 1)",
      "comment": null,
      "reviewed": false,
      "auto_rader": [],
      "auto_status": "inget_idag",
      "reviewed_at": null,
      "reviewed_by_name": null
    },
    {
      "nyckel": "temperatur",
      "rubrik": "Temperatur (OPRP 2)",
      "comment": null,
      "reviewed": false,
      "auto_rader": [],
      "auto_status": "saknas",
      "reviewed_at": null,
      "reviewed_by_name": null
    },
    {
      "nyckel": "kokning",
      "rubrik": "Kokning (CCP 1)",
      "comment": null,
      "reviewed": false,
      "auto_rader": [],
      "auto_status": "inget_idag",
      "reviewed_at": null,
      "reviewed_by_name": null
    },
    {
      "nyckel": "nedkylning",
      "rubrik": "Nedkylning (CCP 2)",
      "comment": null,
      "reviewed": false,
      "auto_rader": [],
      "auto_status": "inget_idag",
      "reviewed_at": null,
      "reviewed_by_name": null
    },
    {
      "nyckel": "rengoring",
      "rubrik": "Rengöring (OPRP 3)",
      "comment": null,
      "reviewed": false,
      "auto_rader": [],
      "auto_status": "saknas",
      "reviewed_at": null,
      "reviewed_by_name": null
    },
    {
      "nyckel": "markning",
      "rubrik": "Märkning (OPRP 4)",
      "comment": null,
      "reviewed": false,
      "auto_rader": [],
      "auto_status": "ok",
      "reviewed_at": null,
      "reviewed_by_name": null
    },
    {
      "nyckel": "hallbarhet",
      "rubrik": "Hållbarhet (OPRP 5)",
      "comment": null,
      "reviewed": false,
      "auto_rader": [],
      "auto_status": "ok",
      "reviewed_at": null,
      "reviewed_by_name": null
    },
    {
      "nyckel": "ovriga_kontroller",
      "rubrik": "Övriga kontroller",
      "comment": null,
      "reviewed": false,
      "auto_rader": [],
      "auto_status": "ok",
      "reviewed_at": null,
      "reviewed_by_name": null
    },
    {
      "nyckel": "avvikelser",
      "rubrik": "Avvikelser",
      "comment": null,
      "reviewed": false,
      "auto_rader": [],
      "auto_status": "ok",
      "reviewed_at": null,
      "reviewed_by_name": null
    }
  ],
  "settings": {
    "from": null,
    "covers": [],
    "required": true
  },
  "store_id": "10000000-0000-4000-8000-000000000001",
  "signed_at": null,
  "signed_by_name": null,
  "can_see_history": false,
  "can_manage_settings": false
}
```

## Tillägg efter Baldvins beslut 2026-11-30: sex timmars nedkylning

Migration `0070_chilling_six_hour_limit.sql` innehåller endast `CREATE OR REPLACE FUNCTION public.evaluate_chilling_record()`. Den är idempotent och byter tidsgränsen och tillhörande felbeskrivning från 240 till 360 minuter. Temperaturgränsen är fortsatt 8 °C. Inga ändringar av tabeller, policies eller triggers och ingen omräkning av befintliga rader ingår. Ändringen har tillämpats i utkastets databas och följer med till appen när utkastet accepteras.

Texten i ChillingPanel är ändrad till sex timmar. HACCP-kortet hade tidigare ingen gränstext; det visar nu uttryckligen högst 8 °C inom sex timmar (360 minuter). Den tidigare provnoteringen om 240 minuter ovan avser ursprungliga H1 och ersätts för den nya gränsen av proven nedan.

### Körda gränsprov i utkastets databas

`python3 src/test/chilling_database_test.py` kördes med fixturen `src/test/chillingBoundaryFixtures.sql` tillfälligt via `db/seed.sql`. Varje prov använder en transaktion som återställs efter kontrollen. Alla tre tester passerade mot den befintliga journaltriggern och den ersatta bedömningsfunktionen:

| Tid | Sluttemperatur | Faktisk status | Avvikelselänk | Utfall |
|---|---|---|---|---|
| 360 minuter | 8 °C | `godkand` | Nej | Godkänt |
| 361 minuter | 8 °C | `avvikelse` | Ja | Godkänt |
| 360 minuter | 8,1 °C | `avvikelse` | Ja | Godkänt |

Efter proven bekräftades **0 provpartier, 0 provjournaler och 0 provavvikelser**. Den tillfälliga `db/seed.sql` är borttagen. Ingen lagerrörelse skapades. Migrationen har inga UPDATE-statements, så befintliga journalrader lämnas orörda.

## Tillägg H1b: gränser enligt branschriktlinjerna

Beslut av Baldvin 2026-11-30: gränserna följer de nationella branschriktlinjerna för fiskbranschen (Fiskbranschens Riksförbund, revision C, maj 2026). Detta ersätter beslutet om 8 °C inom sex timmar ovan.

Migration `0074_haccp_h1b_branschriktlinjer.sql` innehåller endast `CREATE OR REPLACE FUNCTION` för `evaluate_cooking_record`, `evaluate_chilling_record` och `haccp_day_get`. Den är idempotent. Inga ändringar av tabeller, policies eller triggers och inga UPDATE-statements, så befintliga rader räknas inte om. Ändringen följer med till appen när utkastet accepteras.

| Kontroll | Ny gräns | Avvikelsetext |
|---|---|---|
| Kokning | Kärntemperatur minst 75 °C | "Kokning under 75 grader", "Minst 75 grader krävs." |
| Nedkylning | Högst 4 °C inom högst 240 minuter | "gransen ar 4 grader" respektive "gransen ar 240 minuter" |
| Mottagning | `Färsk Fisk` högst 2 °C, övriga högst 4 °C | Avsnittet får status Avvikelse |

Texter: ChillingPanel och kortet Nedkylning säger "Kokta skaldjur ska kylas till högst 4 °C inom fyra timmar (240 minuter)." Kortet Kokning visar "Kärntemperatur minst 75 °C." Kortet Mottagning visar "Färsk fisk högst 2 °C, övriga kylvaror högst 4 °C."

### Körda gränsprov i utkastets databas

`python3 src/test/haccp_h1b_boundary_test.py` (fixtur `src/test/haccpH1bBoundaryFixtures.sql`) och `python3 src/test/chilling_database_test.py` (uppdaterad fixtur). Varje fall körs i en egen transaktion som avslutas med ROLLBACK. `haccp_day_get` får bara anropas av inloggad personal, så mottagningsfallen kör exakt den mottagningsfråga som läses ur den driftsatta funktionens definition.

| Fall | Faktiskt utfall | Resultat |
|---|---|---|
| Kokning 75,0 °C | `godkand`, ingen avvikelse | Godkänt |
| Kokning 74,9 °C | `avvikelse`, "Kokning under 75 grader" | Godkänt |
| Nedkylning 240 min, 4,0 °C | `godkand`, ingen avvikelselänk | Godkänt |
| Nedkylning 241 min, 4,0 °C | `avvikelse`, "Nedkylningen tog 241 minuter, gransen ar 240 minuter." | Godkänt |
| Nedkylning 240 min, 4,1 °C | `avvikelse`, "Nedkylningen slutade pa 4.1 grader, gransen ar 4 grader." | Godkänt |
| Mottagning Färsk Fisk 2,0 °C | ingen avvikelse | Godkänt |
| Mottagning Färsk Fisk 2,1 °C | avvikelse | Godkänt |
| Mottagning Skaldjur 4,0 °C | ingen avvikelse | Godkänt |
| Mottagning Skaldjur 4,1 °C | avvikelse | Godkänt |

Efter proven: **0** provpartier, provprodukter, kokjournaler, nedkylningsjournaler, avvikelser, lagerrörelser, provbutiker och provkonton kvar. Ingen tillfällig `db/seed.sql` finns kvar.

