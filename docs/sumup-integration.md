# SumUp ↔ Makrilltrade (Zollikon)

Status: **etapp 1 byggd** (hämtning, kö, namnmappning, larm, viktvaruprotokoll).
Inga lagerrörelser skapas ännu — det är etapp 2.

Gäller endast Fiskskaldjur Zollikon (bolag `fsab-ch`, i registret **Componia AG**), valuta CHF.

## 1. Grundskillnad mot Nimpos

SumUp **pushar inte** kvitton från POS-appen. Webhooks finns bara för checkouts
som skapats via API. Kassaförsäljning hämtas därför genom pollning av
Transactions API — "live" betyder inom en minut, inte i samma sekund.

```text
schemaläggare ──▶ sumup-poll (edge)
                    │ 1. GET /v2.1/merchants/{mid}/transactions/history?changes_since=
                    │ 2. GET /v2.1/merchants/{mid}/transactions?id=      (products[], vat_rates[])
                    │ 3. GET /v1.1/receipts/{id}?mid=                    (receipt_no, card_reader.code)
                    ▼
             sumup_events (rå kö, unik på merchant_code + transaction_id)
                    │  etapp 2
                    ▼
     pos_transactions + pos_transaction_items + stock_movements (FEFO)
```

Kvittonummer (`receipt_no`) och terminal (`card_reader.code`) hämtas **alltid**
från receipts-endpointen, aldrig gissat ur history.

## 2. Nycklar och merchant

| Post | Värde |
| --- | --- |
| Merchant code | `MCNGCU6L` — **den kod nyckeln och försäljningen ligger på** (Componia AG, CH) |
| Merchant code | `MKC571XH` — svarar men har noll transaktioner, ligger inaktiv i registret |
| Secrets | `SUMUP_API_KEY` (skarp), `SUMUP_API_KEY_SANDBOX` (sandbox) |
| Scopes | `transactions.history`, `transactions.read`, `receipts.read` |
| Butik | `zollikon` → bolag `fsab-ch`, valuta CHF |

Merchant-koder ligger i tabellen `sumup_merchants` (kod → butik → bolag, valuta,
testläge, aktiv), aldrig i kod. Flera koder stöds: dyker MCNGCU6L upp som en
egen profil med försäljning läggs den till som ytterligare rad, ingen kodändring.

`SUMUP_API_KEY` verifierad mot `GET /v0.1/me`: den tillhör merchant **MCNGCU6L**,
Componia AG, CH — inte MKC571XH. Därför flyttades pollningen till MCNGCU6L.
`SUMUP_API_KEY_SANDBOX` svarar **401** och måste bytas innan sandbox-tester körs;
verifieringen ovan gjordes därför mot skarp läsning (läsning bokför inget).

Nyckeln som delats i chatt ska roteras i SumUp-dashboarden. Nycklar går aldrig
via chatt eller kod.

## 3. Belopp, valuta och kortdata

- SumUp skickar decimaltal i huvudenhet (`10.10`). Vi lagrar minsta enhet
  (rappen) — `majorToMinor()`.
- `pos_transactions.currency` sattes till `SEK` för befintlig data och `CHF` för
  SumUp, så CHF och SEK aldrig summeras ihop.
- Transaktion i annan valuta än butikens parkeras med `status = fel` och larm.
- `last_4_digits`, `masked_pan` och liknande skrubbas ur payloaden vid
  mottagning (`scrubCard()`), de lagras aldrig.

## 4. Viktvarutestet — körs först, låser tolkningen

`products[].quantity` är heltal enligt SumUps API-spec, men fisk säljs per kilo
med tre decimaler. Innan bearbetningen låses ska tre råa svar hämtas i sandbox.

**Så hämtas råa svaren** (kräver inloggad personal, ingen nyckel i klienten):

```bash
POST /functions/v1/sumup-poll
{ "action": "probe", "merchant_code": "MKC571XH", "transaction_id": "<id>" }
```

Svaret innehåller hela transaktionen, kvittot och, per rad, både tolkningen som
styckvara och som kg-vara — så det syns direkt vilken väg som är sann.

**Testfall att köra och klistra in i avsnitt 4.1 nedan:**

1. kg-artikel såld på **1,24 kg**
2. styckvara såld i **2 st**
3. **retur** av kg-artikeln

**Vad de riktiga svaren visade (kört mot MCNGCU6L, se 4.1):** kassan skickar
**alltid `quantity: 1`** för viktvaror och lägger **vikten som prefix i namnet**,
medan `price`/`total_with_vat` är radens **totalbelopp** — inte kilopris.

**Tolkningsordning (implementerad i `_shared/sumup.ts`, `interpretLine`):**

| Steg | Villkor | Källa som sparas |
| --- | --- | --- |
| 1 | namnet börjar med vikt (`0.724 kg Lachs filet`, även `150 g`, komma-decimal) | `namn_vikt` — vikten ur namnet, kilopris = radtotal / vikt, namnet rensas |
| 2 | `quantity` bär decimaler (1.24) | `rapporterad` |
| 3 | kg-vara, heltalskvantitet, radtotal och kilopris finns | `harledd_pris` |
| 4 | inget av ovan räcker | `okand` — raden flaggas, inget gissas |

Steg 1 är den väg Zollikon faktiskt använder; steg 2–4 ligger kvar som skydd om
kassan konfigureras om. Källan sparas per rad i
`pos_transaction_items.quantity_source` och den råa kvantiteten i
`external_quantity`, så varje inventeringsavvikelse går att förklara i efterhand.

Viktprefixet rensas innan namnmatchningen — annars hade varje vägning blivit ett
nytt artikelnamn i mappningen.

### 4.1 Resultat från skarp läsning (2026-08-16, merchant MCNGCU6L)

Kg-artikel, transaktion `TAAA2UVXQGS` (195,10 CHF), rad ur `products[]`:

```json
{"name": "0.724 kg Lachs filet", "price": 55.75, "price_with_vat": 57.2,
 "quantity": 1, "vat_amount": 1.45, "total_price": 55.75,
 "total_with_vat": 57.2, "vat_rate": 0.026}
```

Tolkas som 0,724 kg "Lachs filet", radtotal 5720 rappen, kilopris 79,01 CHF/kg,
källa `namn_vikt`. Samma transaktion innehåller `"1.60 kg Seezunge (ganz)"`
(126,40 CHF) — också `quantity: 1`.

Styckvara, transaktion `TAAA2UV2PLN`:

```json
{"name": " Sourgood Brot", "price": 11.69, "price_with_vat": 11.99,
 "quantity": 2, "total_price": 23.39, "total_with_vat": 24.0, "vat_rate": 0.026}
```

Tolkas som 2 st, radtotal 2400 rappen, källa `rapporterad`.

Kvitto, `GET /v1.1/receipts/{id}?mid=MCNGCU6L` → `transaction_data.receipt_no`
= `S20260009988`, `card_reader.code` = `201100164125`. Kvittots `products[]`
skickar beloppen som **strängar** (`"11.69"`), history/transactions som tal —
båda hanteras.

| Fall | Bevis | `quantity` | Vald källa |
| --- | --- | --- | --- |
| kg (0,724 kg) | `TAAA2UVXQGS` | 1 + vikt i namnet | `namn_vikt` |
| kg (1,60 kg) | `TAAA2UVXQGS` | 1 + vikt i namnet | `namn_vikt` |
| styck 2 st | `TAAA2UV2PLN` | 2 | `rapporterad` |
| retur | **ej observerad** — 200 transaktioner i fönstret är alla `PAYMENT` (180 lyckade, 20 misslyckade), noll `REFUND` | — | — |

**Öppet:** returen måste göras i kassan (eller hittas i äldre historik) innan
etapp 2 låser motrörelsen. Koden hanterar redan negativa belopp, men det är
otestat mot verkligt svar. Misslyckade betalningar (`FAILED`) ska aldrig ge
lagerrörelse — de finns i historiken och filtreras bort.

## 5. Kö och idempotens

Skarpt bevis 2026-08-16: 126 kvitton hämtade och köade i första körningen,
därefter ny körning på samma fönster → 89 hämtade, **0 nya, 89 dubbletter**.
Kortdata saknas i lagrad payload (skrubbat), valutan är CHF, kvittonummer finns.
19 artikelnamn hamnade i granskningsvyn utan produkt — Zollikons tyska namn
behöver kopplas en gång.

Pagineringen i history returnerar `links[].href` som **enbart frågesträng**
(utan sökväg); klienten sätter tillbaka sökvägen innan nästa sida hämtas.

`sumup_events`: unik på (`merchant_code`, `external_id`), status
`koad` / `bearbetad` / `duplikat` / `fel`, plus försök, felmeddelande och
`test_mode`. Ompollning av samma transaktion räknas som duplikat och skapar
aldrig en andra rad. `changes_since` sätts till senaste lyckade körning minus
5 minuter (överlapp mot klockglapp).

## 6. Produktnamnsmappning

`products[]` saknar SKU och EAN, så matchningen sker på namn:

1. bekräftad mappning i `sumup_product_map`
2. exakt namnträff i produktregistret (sparas då automatiskt som mappning)
3. annars räknas namnet upp som omatchat och hamnar i granskningsvyn med förslag

Regel: artiklar skapas alltid i Makrilltrade först, och SumUp-artikelns namn
sätts identiskt med Makrilltrades kundvänliga namn — det är matchnyckeln.

## 7. Larm (etapp 1)

Körningarna loggas i `sumup_poll_runs` (starttid, utfall, antal hämtade, köade,
duplikat, HTTP-status, felkod). Två larm visas direkt i kassapanelen och på
Systemstatus:

- **pollningen misslyckad tre gånger i rad** per merchant (`fail_streak >= 3`),
  med senaste felkod (401 nyckel, 429 rate limit, 5xx uppström).
- **tyst kassa över 60 minuter under öppettid** — öppettiderna läses per butik
  ur `store_opening_hours`, larmet är tyst utanför öppettid.

## 8. Kvar till senare etapper

- **Etapp 2**: bearbetning till lagerrörelser (FEFO ur Zollikons
  försäljningslager, försäljning blockeras aldrig av saldo), transaktionsregister,
  returer som motrörelse, live i Översikt.
- **Etapp 5**: skarpa nycklar och verifiering mot en hel handelsdag.

## 10. Etapp 3, CHF-priser och katalogutbyte (klar)

`price_lists.currency` (standard SEK) sätts automatiskt till CHF för Zollikon.
Momsen sätts per rad ur `vat_rates` för bolaget: Componia AG har 2,6 % som
standardsats (livsmedel), 8,1 % för "Emballage & Förbrukning" och 8,1 % för
"Servering på plats". Uppslaget sker i `src/lib/vatRates.ts` (kategorimatchning
före bolagets standardsats `*`).

Katalogen hanteras i fliken **Priser → Katalog Zollikon**:

1. **Exportera CSV** i SumUps importformat (`Item name, Description, Category,
   Variant name, SKU, Price, Currency, Tax rate (%), On/Off, Track inventory`),
   byggd från den CHF-prislista som är markerad "gäller i kassan".
2. **Stäm av kassans export** — SumUps egen katalogexport (CSV eller XLSX) läses
   in och jämförs på artikelnamn: stämmer, prisavvikelse, saknas i kassan eller
   saknas i Makrilltrade. Prisjämförelsen tolererar 0,01.
3. Varje avstämning sparas i `sumup_catalog_audits` (antal rader, träffar,
   prisavvikelser, saknade i vardera riktning samt de 500 första avvikelserna).

Inget katalog-API finns hos SumUp i dag — CSV-vägen är därför sanningen.
Kontrollera developer.sumup.com/changelog innan detta byts mot ett API.

## 11. Etapp 4, nattlig avstämning (klar)

`sumup-reconcile` körs 03:30 Zürich-tid, hämtar föregående dags historik, fyller
i kvittonummer och skriver `sumup_reconciliations` (antal och belopp i CHF på
båda sidor plus differens). Kassapanelen och Systemstatus visar de senaste
dagarna med larm när differensen inte är noll. CHF blandas aldrig med SEK: i
Kassa live räknas totalerna per valuta.

## 9. Beroende utanför koden

Zollikons försäljningslager fylls via veckoleveransens överföringsorder från
Göteborg (förtullning i Basel). Inleveransen måste bokföras i Zollikon innan
veckans försäljning börjar, annars går kvittona mot undersaldo när etapp 2 är
igång.


## Etapp S2: Sales API

Standardläget är nu `sales`. Den äldre Transactions-vägen (`mode: transactions`,
PAYMENT/REFUND) och `probe`/`health` finns kvar. `probe_sale` kräver inloggad
personal och returnerar kortskrubbad sale och radtolkning.

### API och fält

- `POST /v1.0/merchants/{merchant_code}/sales/search`: start/end ISO-tid,
  CLOSED, PAID/CHARGED_BACK, POS/SOLO, 25 per sida och pagination_token; högst
  40 sidor. En ofullständig sidkedja loggas som fel, inte lyckad synkning.
- `GET /v1.0/merchants/{merchant_code}/sales/{sale_id}`: hela varukorgen.
- Bearer från befintlig secret; `Content-Type: application/json` och
  `User-Agent: makrilltrade-sumup-sync/2.0`. 401/403=auth, 412=user_agent,
  429=rate_limit (två begränsade återförsök), 5xx=upstream. Felkroppen bevaras.
- `sales_sync_from` börjar **1 december 2026 00:00 Zürich** (30 november
  23:00 UTC) och kan redigeras med befintlig administratörsrätt i SumUp-widgeten.
  Start=max(startdatum, senaste framgång −30 min); slut=nu. Inga äldre sales
  tas in; augustikvittona lämnas orörda.
- `sumup_events`: sale-id som external_id, SALE, closed_at, kortskrubbad
  payload. Redan köade sale-id:n hämtas inte om. Kortets last_4_digits sparas
  aldrig. Verkliga kortreferenser har format `urn:sumup:charge:T…;1`;
  transaktionskoden extraheras ur detta format, inte från en annan URN.
- Beloppen är heltal i minsta enhet enligt currency.scale; ingen ×100 på
  Sales-belopp. Moms=percentage/100000, med tax/net/gross i minsta enhet.
- Betalningar sparas skrubbade; största lyckade betalningen styr huvudmetoden:
  card/apple_pay/google_pay→card, cash→cash, apm/twint→twint, annan apm→other,
  external→external, gift_card→gift_card.
- Artikeltyp, rå kvantitet, SKU, catalog_reference och features sparas.
  kg behålls; gram/1000→kg; annan weight.*→okand_enhet utan lagerrörelse;
  saknad/styckenhet→st. Källa=sales_api. Slutligt radbelopp och slutlig moms
  kommer från total_gross_amount_final/taxes_final, kilopris från unit_amount.

### Matchning och lager

1. references.sku mot products.sku, exakt utan hänsyn till skiftläge.
2. Merchantens catalog_reference i sumup_product_map.
3. Merchantens namnmappning, med viktprefix borttaget.
4. Okopplad: namn/SKU/referens räknas upp i granskningslistan.

CUSTOM ger okopplad rad men matchas aldrig; FEE/DEPOSIT/GIFT_CARD ger inga
lagerrörelser. not_stocked ger heller inga rörelser. Koppling via SKU-sökning
eller Ej lagerförd gäller nästa bearbetning, inte automatisk ombokning av
redan bearbetade kvitton.

`sumup_process_sale` är en service-only, atomisk databasfunktion: kvitto,
rader, FEFO-rörelser och köstatus sparas tillsammans. Ett fel rullar tillbaka
hela försäljningen; fel och försök sparas separat, högst fem försök. Bara
SALE använder funktionen. Negativa sales/orefunderad retur ger motrörelser
in utan gissad ursprungspartianknytning. Undersaldo går genom befintliga
stock_movements-triggers och blir kvitteringsbar avvikelse på Systemstatus.
Inga saldon skrivs direkt.

### Cron och avstämning

- `sumup-sales-poll`: `*/5 * * * *`, body `{ "mode": "sales" }`.
  288 körningar/dygn, cirka fem minuters hämtningsfördröjning plus API-tid.
- `sumup-nattavstamning`: `30 1,2 * * *`, body
  `{ "mode": "sales", "scheduled": true }`. Intern kontroll kör bara
  03:30 Europe/Zurich. **03:30 Zürich motsvarar 01:30 UTC sommartid och
  02:30 UTC vintertid**; 02:30/03:30 UTC hade missat sommaren.
- Båda använder det befintliga managed authenticated cron-mönstret.
- Föregående Zürich-dygn jämförs på antal och gross_amount. Lokal läsning
  är paginerad. De senaste sju dagarna läses med PAID/CHARGED_BACK och en
  separat CHARGED_BACK-sökning markerar det verifierade chargeback-urvalet.
  Inga kortnummer, nycklar eller autentiseringsuppgifter ingår i jobben.

### Acceptansbevis 6 december 2026

- Första riktiga `sumup-poll`, MCNGCU6L, från 30 november 23:00 UTC:
  HTTP **200**, **221 sökträffar**, **221 hämtade**, **221 köade**, **0 duplikat**,
  **0 fel**. Search omfattade nio sidor. Körning 12:54:42 UTC.
- Bearbetning HTTP **200**: **221 bearbetade**, **51 lagerrörelser**,
  **592 okopplade rader**, **0 fel**. Inga produktkopplingar hittades på.
- Samma fönster igen 12:59:18 UTC: HTTP **200**, **221 sökträffar**,
  **0 hämtade/nya**, **221 duplikat**, **0 fel**.
- Lördag 5 december: **74 sales**, **507 096 rappen = 5 070,96 CHF** på
  båda sidor, **0 differens**, inga efterhämtade kvitton.
- Jobb verifieras via schemaverktygets säkra lista: direkt SELECT på cron.job
  spärras av plattformen; inga autentiseringsuppgifter behöver visas.

Verkliga exempel (closed_at visas i UTC):

1. `be426d7c-f174-405b-9f5f-0bdbc22e8555`, 5 december 12:56:08.450,
   **119,23 CHF**. Kg-raden **Geräucherte Makrele**, SumUp-SKU **FZ-000087**,
   referens `urn:sumup:pos:variant:MCNGCU6L:6fd1a07a-2f7b-4d84-a0e8-a10352a3f716:03a26dc9-3700-4a52-aa3b-691727f2652d`,
   **0,470 kg**, matchad **KK-030**, lagerrörelse
   `51f0cd05-4632-4cdd-a4ac-8630dfe313d7`.
2. `8f2eab25-86b9-4475-ba78-c14eedf0202f`, 5 december 12:27:07.830,
   **52,66 CHF**. Kg-raden **Jakobsmuscheln**, SumUp-SKU **FZ-000125**,
   referens `urn:sumup:pos:variant:MCNGCU6L:54c18a55-33c4-4d92-93ab-3a06416cd82f:1a7137d8-738b-4abc-91c4-a0f81641c6b0`,
   **0,170 kg**, matchad **SK-001**, lagerrörelse
   `9ac79782-c501-456a-adcb-1c8003fca12b`.

29 Deno-tester godkända, inklusive Sales-kvantiteter, momssats, User-Agent,
paginering, 412-kropp och sommartidsgränser. Återställningsprov godkänt:
case-insensitive SKU, 724 g → 0,724 kg i både artikel och rörelse, exakt en
transaktion vid omkörning, okänd enhet utan uttag, CUSTOM utan matchning,
retur +0,724 kg, ingen halvförsäljning vid fel och max fem försök.
Appens automatiska byggkontroll är utan fel; separat full TypeScript-kontroll
är inte manuellt körd. Inloggad sidkontroll kunde inte utföras eftersom
beställarens e-post inte matchar något appkonto; inga behörigheter utökades
för testet.


Kompletta rader i de två verkliga exemplen (— betyder saknad uppgift, inte
ett gissat värde). Katalogreferenser för varje rad finns i den lagrade,
kortskrubbade SALE-payloaden och i pos_transaction_items.catalog_reference.

| Sale | Artikel | SumUp-SKU | Mängd | Produkt-SKU/status | Lager-ID |
| --- | --- | --- | --- | --- | --- |
| be426d7c… | Hering medium | FZ-000109 | 1 st | okopplad | — |
| be426d7c… | Bregott extrasaltat | FZ-000030 | 1 st | okopplad | — |
| be426d7c… | Västervikssenf | FZ-000305 | 1 st | ej lagerförd | — |
| be426d7c… | Warmgeräucherter Lachs | FZ-000308 | 0,400 kg | okopplad | — |
| be426d7c… | Geräucherte Makrele | FZ-000087 | 0,470 kg | KK-030 | 51f0cd05-4632-4cdd-a4ac-8630dfe313d7 |
| be426d7c… | Felix smörgåsgurka 370 g | FZ-000275 | 1 st | okopplad | — |
| be426d7c… | Chips | FZ-000038 | 1 st | ej lagerförd | — |
| be426d7c… | Leksands knäckebröd 200 g | FZ-000183 | 1 st | okopplad | — |
| 8f2eab25… | Lussekatt | — | 1 st | okopplad (CUSTOM) | — |
| 8f2eab25… | Bregott normalsaltat | FZ-000403 | 2 st | okopplad | — |
| 8f2eab25… | Jakobsmuscheln | FZ-000125 | 0,170 kg | SK-001 | 9ac79782-c501-456a-adcb-1c8003fca12b |

Aktiva jobb, verifierade i säkra schemalistan:

| jobname | schedule | active |
| --- | --- | --- |
| sumup-sales-poll | */5 * * * * | true |
| sumup-nattavstamning | 30 1,2 * * * | true |


Referenser för samtliga rader i exemplen:

| Sale | SumUp-SKU | catalog_reference |
| --- | --- | --- |
| be426d7c… | FZ-000109 | urn:sumup:pos:variant:MCNGCU6L:475574c1-ffcc-4695-b8aa-c483adadcf84:d87090a5-53fe-4239-934d-c770017830ef |
| be426d7c… | FZ-000030 | urn:sumup:pos:variant:MCNGCU6L:1acfb71d-090e-4b52-99c4-514445331482:1b3973e6-86ae-411e-888e-ad62ff5aec53 |
| be426d7c… | FZ-000305 | urn:sumup:pos:variant:MCNGCU6L:7221ddd1-5623-4275-8f16-a76f14a292fa:7c1e7794-bd55-4c7d-9709-dd388f508ad7 |
| be426d7c… | FZ-000308 | urn:sumup:pos:variant:MCNGCU6L:c269eff4-eb84-4151-b7a0-adc8b1ca852f:5eeb5f00-bcc2-4706-9fe6-671376b71ac6 |
| be426d7c… | FZ-000087 | urn:sumup:pos:variant:MCNGCU6L:6fd1a07a-2f7b-4d84-a0e8-a10352a3f716:03a26dc9-3700-4a52-aa3b-691727f2652d |
| be426d7c… | FZ-000275 | urn:sumup:pos:variant:MCNGCU6L:25C76CB4-BB9E-482C-ADBE-8F90AD1B3FBD:14712419-9069-454C-A067-723279F3A477 |
| be426d7c… | FZ-000038 | urn:sumup:pos:variant:MCNGCU6L:F94E72E2-407A-4CE2-81A8-15A54425CB5E:3EFCB571-0455-4588-A95C-83509FCA6BBE |
| be426d7c… | FZ-000183 | urn:sumup:pos:variant:MCNGCU6L:d9f9383e-38a4-4fee-848d-3a5d4b027988:2c1023bd-5897-4445-966b-2bd0bf30aae7 |
| 8f2eab25… | — (Lussekatt) | — |
| 8f2eab25… | FZ-000403 | urn:sumup:pos:variant:MCNGCU6L:27edecf4-89e4-463d-94da-0932d5fe59bd:9aa1de2e-d7bf-4315-8451-6af74e74d651 |
| 8f2eab25… | FZ-000125 | urn:sumup:pos:variant:MCNGCU6L:54c18a55-33c4-4d92-93ab-3a06416cd82f:1a7137d8-738b-4abc-91c4-a0f81641c6b0 |

Hela fönstret innehåller **815 artikelrader**, varav **82 CUSTOM**; **592**
är okopplade. De **51 lagerrörelserna** gav **51 undersaldoavvikelser** i
befintlig kvitteringslista; försäljningen blockerades inte. Återställningsprovet
lämnade **0** provhändelser. Även not_stocked trots SKU-träff, katalogreferens
före namnfallback och namnmatchning är provade med återställning.

Femminutersjobbet har dessutom körts automatiskt **6 december 13:00:06 UTC**:
mode sales, HTTP 200, status ok, 0 nya och 0 fel; fail_streak=0.
