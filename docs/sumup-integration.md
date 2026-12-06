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

## 10. Äldre katalogutbyte (ersatt av Etapp S1 nedan)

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


## Etapp S2b: Sverige

SumUp POS är butikskassa, **en profil per butik**; Sales API har inget butiks-id.
Makrilltrade är ERP och **inte kassaregister**. Kvitton, kontrollenhet eller
kontrollsystem och journal sköts av **SumUp POS SE**.

### Profil och säker driftsättning

- Nyckeln läses bara på servern från profilens `api_key_env`. Konvention:
  `SUMUP_API_KEY_<MERCHANT_CODE>` i Lovable Cloud → Secrets. Inga nyckelvärden
  lämnas i chatten, databasen eller klienten; Baldvin lägger in dem själv.
- Befintliga MCNGCU6L och MKC571XH använder `SUMUP_API_KEY`, Europe/Zurich och
  external. Sandbox-specialfallet är borttaget.
- MV3QH48B är Eriksberg-pilot, fsab-se, SEK, Europe/Stockholm, extern=swish,
  testläge på och **inaktiv**. Start sattes vid migrationen till
  **6 december 2026 13:14:21.901882 UTC**; ingen aktivering gjordes.
- Systemstatus → **SumUp-profiler** är bara för befintliga administratörer.
  Butik väljs bland `stores.pos_enabled`; bolag, valuta och tidszon hämtas
  från butiken. Profilkod, namn, nyckelnamn, extern betalning, starttid (UTC),
  testläge och aktiv kan anges. Befintlig profilkod är stabil och ändras inte.
- **Testa nyckel** använder `GET /v0.1/me` och visar HTTP-status samt ägarprofil,
  inte råa kontouppgifter. Fel ägare ger "nyckeln tillhör <kod>".
  Saknad secret ger "<api_key_env> saknas i Cloud", loggas med auth och ökar
  fail_streak bara för profilen. Övriga profiler fortsätter.
- En kassakälla per butik: aktivering med aktiv Nimpos-koppling kräver
  "Nimpos stängs av för butiken". Samma transaktion avaktiverar kopplingen;
  inget Nimpos-relaterat raderas. Profilaktivering låses per butik för att
  förhindra samtidiga aktiva profiler. Befintliga RLS-regler är oförändrade.

### Tidszon, belopp, moms och betalningar

- `timezone` per profil avgör avstämningsdygn och om klockan är 03:30.
  Jobben är oförändrade: `sumup-sales-poll` ***/5 * * * *** och
  `sumup-nattavstamning` **30 1,2 * * *** UTC. Intern kontroll per profil
  är sommartidssäker. Butiksstatistik och dagsrapport använder
  `stores.weather_timezone`, annars Europe/Stockholm.
- SEK-belopp är heltal i öre enligt currency.scale, utan en extra ×100.
  price.gross_amount är försäljning; slutliga radbelopp används även vid NET.
- `vat_breakdown` är `{rate, net, vat, gross}`, minsta enhet, andel som sats.
  Samma sats summeras; svenska kvitton kan ha **0.06, 0.12 och 0.25**.
  NO_TAX eller saknad taxes_final ger radens rate=0 och `moms_saknas`.
- external normaliseras per profil (Swish i Sverige, Extern i Zollikon);
  whatsapp_pay→other. Mobilkort→card, TWINT och presentkort behålls.
- `payment_details` är ett objekt med `payments`, `tips_minor` och
  `rounding_minor`. Alla betalningar sparas skrubbade för spårbarhet, bara
  SUCCESSFUL räknas och största lyckade belopp styr huvudmetoden.
  Överskott=dricks, utanför total_ore. Kontant underskott under 100 öre
  sparas som negativ rounding_minor (betalat − brutto); annan avvikelse
  sparas i händelsens last_error utan att stoppa försäljningen.
- Dagsaggregaten stödjer både gamla betalningsarrayer och nya objekt samt
  gamla och nya momsfält; råa Sales-belopp omsätts till huvudenhet i rapporten.
- Testläge på profil eller händelse ger testtransaktion utan lagerrörelser;
  testtransaktioner räknas inte i dagsrapport, pos_day_summary eller statistik.
  Skarpa matchade CATALOG-rader använder butikens inventory_location_id
  med befintlig FEFO. Saknat lager ger lager_saknas utan att stoppa kvittot.

### Checklista: ta en butik i drift

1. Skapa SumUp-profil för butiken.
2. Skapa API-nyckel och lägg in Cloud-secret `SUMUP_API_KEY_<kod>`.
3. Lägg till profilen med test_mode på.
4. Kör Testa nyckel; ägarprofilen ska stämma.
5. Lägg in katalogen (etapp S1).
6. Kontrollera testköp på Systemstatus; inget lager/dagsrapport påverkas.
7. Sätt sales_sync_from till bytestidpunkten, test_mode=false, active=true;
   bekräfta Nimpos av. Inga gamla försäljningar före bytet hämtas.

### Verkliga acceptansbevis 6 december 2026

Profiler efter migration (store=butiksnamn):

| merchant_code | label / store | valuta | tidszon | api_key_env | external_payment_means | test_mode | active | sales_sync_from UTC |
|---|---|---|---|---|---|---|---|---|
| MCNGCU6L | Zollikon (Componia AG) / Fiskskaldjur Zollikon | CHF | Europe/Zurich | SUMUP_API_KEY | external | false | true | 2026-11-30 23:00:00 |
| MKC571XH | MKC571XH (svarar utan försäljning) / Fiskskaldjur Zollikon | CHF | Europe/Zurich | SUMUP_API_KEY | external | false | false | 2026-11-30 23:00:00 |
| MV3QH48B | Eriksberg (FSAB) pilot / Fiskskaldjur Eriksberg | SEK | Europe/Stockholm | SUMUP_API_KEY_MV3QH48B | swish | true | false | 2026-12-06 13:14:21.901882 |

- Verklig poll **13:16:46 UTC**: HTTP **200**, mode=sales, MCNGCU6L,
  status=ok, sökträffar **0**, hämtade **0**, köade **0**, duplikat **0**,
  fel **0**; fail_streak=0. Inga nya kvitton fanns i överlappsfönstret.
- Pilotens Testa nyckel kördes med ett tillfälligt inloggat admin-testkonto:
  funktionsanrop HTTP 200, probe-resultat HTTP **400**,
  **SUMUP_API_KEY_MV3QH48B saknas i Cloud**. Zollikon påverkades inte.
- `dry_run_sale` kräver inloggad admin, validerar indata och skriver inga rader.
  Riktigt anrop HTTP **200** med **syntetiskt** SEK-kvitto, inte ett verkligt köp:
  total_ore **30000**, huvudmetod **card**, betalningar **card 20150**,
  **swish 10000**, **tips_minor 150**, rounding_minor **0**.
  SKU:erna nedan hämtades ur verkliga products och matchades utan gissning:

| Artikel | SKU | Enhet | Kvantitet | Radbrutto öre | Momsandel | Matchning |
|---|---|---|---|---|---|---|
| Laxpaté | DE-001 | kg | 0.724 | 15000 | 0.06 | products.sku |
| Pepparkaksdeg Gille 500g | BRO-001 | st | 1 | 15000 | 0.25 | products.sku |

Torrkörningens vat_breakdown:
`[{rate:0.06,net:14151,vat:849,gross:15000},{rate:0.25,net:12000,vat:3000,gross:15000}]`.
Priser och moms i detta prov är syntetiska testvärden, inte produktprisändringar.

Begärd daily_report_fill_pos kördes på riktigt (manuella siffror lämnades orörda):

| Zollikon dag | pos_gross_sales CHF | pos_receipt_count | pos_payments CHF | pos_vat_breakdown CHF | pos_source | gross_sales CHF | receipt_count |
|---|---|---|---|---|---|---|---|
| 2026-12-02 | 1326.98 | 24 | card 1261.50; cash 65.48 | rate 2.6 %, vat 33.60 | SumUp (ej avstämd) | 1326.98 | 24 |
| 2026-12-03 | 4841.22 | 56 | card 4615.23; cash 225.99 | rate 2.6 %, vat 122.58 | SumUp (ej avstämd) | 4795.72 | 55 |

`pos_day_summary` **5 december**: gross_sales **5070.96**, receipt_count **74**,
card **4925.92**, cash **145.04** CHF. Moms **128.46**, netto **4942.50** CHF.
Det missade 3-december-köpet är synligt som **45.50 CHF och ett kvitto**,
men rapportens manuella gross_sales och receipt_count skrevs inte över.

- **39 Deno-tester godkända**, 0 fel, inklusive verklig läsning av samma
  finansiella databasfunktion som SALE-bearbetningen använder.
- Återställningsprov: SEK/Swish/dricks, inga testlagerrörelser, test exkluderat
  från dagsaggregat, idempotens, saknat lager och NO_TAX-granskning. Separat
  prov stoppade icke-admin och obekräftad Nimpos-avaktivering; bekräftad
  aktivering stängde av Nimpos utan radering. Alla fixtures rullades tillbaka.
- Inloggat prov med tillfälligt admin-testkonto vid **390 och 1280 px**:
  profiler, Testa nyckel och redigeringsformulär synliga; inga sidöverhäng
  eller JavaScript-fel. Det var inte Baldvins eget konto.
- Automatisk byggkontroll: **build OK**. **Separat full projekt-TypeScript-
  kontroll är inte körd**; det acceptanskravet är inte verifierat och redovisas
  inte som godkänt. Testverktyget typkontrollerade de körda Deno-testfilerna.
- Jobben lästes via plattformens säkra schemalista (direkt cron.job är spärrad):
  sumup-sales-poll `*/5 * * * *`, active=true; sumup-nattavstamning
  `30 1,2 * * *`, active=true. Inga jobbscheman ändrades.


## Etapp S1: Katalog

### Datakälla och profil

**Priser → Katalog SumUp** i Kassa live använder vald `sumup_merchants`-profil, även när den är inaktiv eller i testläge. Butik, bolag och valuta kommer från `stores` (`store_id`, `legal_entity_id`, `currency`); en aktiv `pos_price_lists` väljs på butikens `country`. Vid flera aktiva listor väljs den senast skapade, därefter id för stabilt urval. Publiceringsdatum är senaste `pos_price_list_items.published_at` i listan. Alla större läsningar är paginerade med stabil ordning.

- `pos_price_list_items` är prishistorik: välj exakt en rad per produkt med senaste `valid_from` som inte ligger efter dagens datum i profilens tidszon; vid lika `valid_from` väljs senaste `published_at`. Uteslutningar räknas först efter detta urval, endast `products.active=true` exporteras.
- Gällande `pos_store_price_overrides` för vald butik går före `price_inc_vat`; `valid_from` och `valid_to` prövas mot dagens datum i profilens tidszon, inklusive öppet slutdatum. Senaste giltiga startdatum prioriteras.
- Moms kommer från `resolveVatRate` med gällande `vat_rates`, bolag före globala regler, och **products.category**, aldrig listans `vat_category`. Sverige: 6 % standard till 2027-12-31, 25 % Emballage & Förbrukning och Städ & Hushåll, 12 % Servering på plats. CHF använder bolagets 2,6/8,1 %.
- Uteslutningar räknas exklusivt i ordningen **inaktiv → saknar SKU → pris ≤ 1**. Saknar pris visar namn, SKU, kategori, enhet, `day_price` (inköpspris/kg) och `retail_suggested`, kategorisorterat. Ingen prisberäkning eller prisändring görs.
- CSV-byggaren stoppar en medföljande rad utan SKU eller dubblerad SKU efter trimning/skiftlägesnormalisering. Uteslutna SKU-lösa produkter följer inte med i filen.

### Aktuell kolumnmall och fyllning

`SUMUP_IMPORT_HEADER` i `src/lib/sumupCatalog.ts` är den enda kolumndefinitionen: från S1e exakt SumUps 47 exportkolumner (se Etapp S1e). Den tidigare 39-kolumnsmallen är borttagen.

- Item name = produktnamn; Price = pris inklusive moms, punkt och två decimaler; Tax rate (%) = procentsats med punkt.
- Unit = `weight.kilogram` för `kg`, annars tom. SKU = Makrilltrades SKU; Barcode bara vid exakt 8 eller 13 siffror (inledande nollor bevaras).
- Category = produktkategori; Image 1 = produktens `image_url` endast med `https://`.
- On sale in Online Store?, Track inventory? och Display item in Online Store? = `No`.
- Variations, samtliga Option-fält, Is variation visible, Regular price, takeaway-fälten, Quantity, Low stock threshold, Modifiers, Description, Display colour, Image 2–7, SEO och Shipping weight är tomma. En artikel per SKU, inga varianter.
- UTF-8 med BOM, komma som separator, CRLF; fält med komma, citattecken eller radbrytning citeras och interna citattecken dubbleras. Filnamn: `sumup-katalog-<store_code>-<YYYY-MM-DD>.csv` i profilens lokala datum. Tom lista ger en header-only CSV, inte fel.

### Avstämning och arbetsgång

1. Välj profil och ladda ner CSV.
2. Importera i **me.sumup.com** med SumUps kolumnmappning.
3. Exportera katalogen tillbaka från SumUp (CSV eller XLSX).
4. Ladda upp filen i samma profil och stäm av.

SumUp har inget katalog-API. Importmallen saknar id-kolumn; befintliga artiklar uppdateras via **exportera, ändra, ladda upp**, inte en förmodad SKU-upsert i ett API. Zollikons befintliga `FZ-000xxx`-SKU:er måste bytas till Makrilltrades SKU innan SKU-avstämningen fungerar där.

Både äldre mall (Item name, Variant name, SKU, Price, Tax rate (%)) och den nya mallen läses efter exakta kolumnnamn. SKU-matchning är skiftlägesokänslig och trimmad, inte namnmatchning. Utfallet är stämmer, prisavvikelse (högst 0,01 tillåts), momsavvikelse, kg-enhetsavvikelse i båda riktningarna, saknas i SumUp, okänd SKU i SumUp och SumUp-rad utan SKU. Flera avvikelser på samma artikel räknas var för sig. Kända SKU:er som inte ingår i exporten visas separat, inte som okända produkter.

`sumup_catalog_audits` sparar vald profils merchant, butik, bolag, valuta och samtliga avvikelsedetaljer; nya räknare `vat_diff_count`, `unit_diff_count`, `missing_sku_count` är additiva och gamla kolumner har inte ändrats. Historiken filtreras per merchant. Rader utan/med okänd SKU visas med namn och kan kopplas efter uttryckligt produktval via befintlig `sumup_product_map` och befintlig kopplingsfunktion; ingen automatisk mappning görs vid filinläsning. En befintlig annan produktkoppling skrivs inte över. Koppling ändrar inte SKU i SumUp: den måste rättas där innan SKU-avstämningen stämmer.

### Verkliga acceptansbevis 6 december 2026

**MV3QH48B / Eriksberg**, verklig fil nedladdad i den inloggade appen:

| Mått | Antal |
|---|---:|
| Rader i CSV (exklusive header) | 699 |
| Kg-rader med Unit weight.kilogram | 82 |
| Rader med Barcode | 524 |
| Moms 6 % | 689 |
| Moms 12 % | 0 |
| Moms 25 % | 10 |
| Uteslutna: saknar SKU | 0 |
| Uteslutna: platshållarpris ≤ 1 | 612 |
| Uteslutna: inaktiva | 49 |

Totalt 1 360 prisrader = 699 exporterade + 612 platshållare + 49 inaktiva; 347 av platshållarna är kg-rader. Prislista Sverige butikspris publicerad 2026-12-03 15:29:26 Stockholm. Filen `sumup-katalog-eriksberg-2026-12-06.csv` återinlästes via panelen: **699 stämmer**, samtliga avvikelser och saknade **0**; auditrad `a445be30-0dee-4cfe-9220-22fdf9ea5c38` sparades och lästes tillbaka innan provstädning.

Header och fyra verkliga datarader, ordagrant (kg, styck/EAN13, moms25, bild):

```csv
Item name,Variations,Option set 1,Option 1,Option set 2,Option 2,Option set 3,Option 3,Option set 4,Option 4,Is variation visible,Price,On sale in Online Store?,Regular price,Tax rate (%),Set up different prices and VAT for takeaway,Take away price,Takeaway tax rate,Unit,Track inventory?,Quantity,Low stock threshold,SKU,Barcode,Modifiers,Description,Category,Display colour in POS checkout,Image 1,Image 2,Image 3,Image 4,Image 5,Image 6,Image 7,Display item in Online Store?,SEO title,SEO Description,Shipping weight [kg]
Laxpaté,,,,,,,,,,,380.77,No,,6,,,,weight.kilogram,No,,,DE-001,2000000003290,,,Delikatesser,,https://jhb.se/storage/51431D54B2A9B76EAF36167B0B7AEBB482152100F6DEC1D7C00B75F1997E8970/c6600f14b57145f389c41b719341992a/500-500-0-png.Png/media/f1e4a9b2c93243658ee7d2fdc5c2725c/B1187_Laxpat%C3%A9.png,,,,,,,No,,,
Bikarbonat Dr.Oetker 200g,,,,,,,,,,,4.50,No,,6,,,,,No,,,BRO-025,5701073061039,,,Bröd & Bakverk,,https://cdn.shopify.com/s/files/1/0789/9417/8386/files/BikarbonatDr.Oetker160g.webp?v=1710661067,,,,,,,No,,,
Islåda 20kg,,,,,,,,,,,65.00,No,,25,,,,,No,,,EM-002,2000000002309,,,Emballage & Förbrukning,,,,,,,,,No,,,
Blåbärspaj Frödinge 400g,,,,,,,,,,,6.80,No,,6,,,,,No,,,BRO-045,7310890201191,,,Bröd & Bakverk,,https://cdn.shopify.com/s/files/1/0789/9417/8386/files/BlabarspajFrodinge420g.webp?v=1706226488,,,,,,,No,,,
```

**Syntetiskt sjuradersprov**, samma aktuella mall, referens av sex verkliga Makrilltrade-artiklar: BRO-025, BRO-045, BRO-048, BRO-013, DE-001, BRO-014. Tre oförändrade rader, BRO-013 pris +1,00, DE-001 saknad kg-enhet, en syntetisk okänd SKU, en syntetisk rad utan SKU; BRO-014 utelämnad. Filen lästes av den riktiga parsern och avstämningen sparades via den inloggade klienten. Auditrad `7f3a91c0-2f69-469c-9aba-81d3664da51e`, återläst ur databasen:

```json
{
  "reference_skus": [
    "BRO-025",
    "BRO-045",
    "BRO-048",
    "BRO-013",
    "DE-001",
    "BRO-014"
  ],
  "sumup_rows": 7,
  "audit": {
    "id": "7f3a91c0-2f69-469c-9aba-81d3664da51e",
    "merchant_code": "MV3QH48B",
    "store_id": "4d208dcf-cfc0-4724-b2bd-80e72a8337c8",
    "legal_entity_id": "fsab-se",
    "row_count": 8,
    "matched_count": 3,
    "price_diff_count": 1,
    "vat_diff_count": 0,
    "unit_diff_count": 1,
    "missing_sku_count": 1,
    "missing_in_pos_count": 1,
    "missing_in_erp_count": 1
  }
}
```

`row_count=8` betyder sju uppladdade rader plus den saknade referensartikeln. **3 stämmer, 1 pris, 0 moms, 1 enhet, 1 okänd SKU, 1 utan SKU, 1 saknas i SumUp.** Referensen var uttryckligen sex artiklar, inte hela 699-raderskatalogen. Samma sjuradersfil uppladdad via panelen mot hela Eriksberg-katalogen gav korrekt **694 saknade**, 3 stämmer och samma övriga avvikelser; auditrad `41843348-1846-43bd-882b-0f973220b979`, `row_count=701`. Det fulla panelprovet redovisas inte som endast en saknad artikel.

**MCNGCU6L / Zollikon:** verklig profilswitch i panelen och CSV-nedladdning gav **0 datarader**, prislista Zollikon butikspris med 0 prisrader, inget fel. Inga schweiziska priser skapades.

**Verifiering:** 17 riktade tester godkända. Inloggat prov med separat tillfälligt testkonto: export → återinläsning → sparad historik; syntetisk fil → avvikelselista → uttrycklig koppling av testartikeln till DE-001, återläst i befintlig mappning. Mobil 360/390/430 och desktop 1280 px: inget sidöverhäng, inga JavaScript-fel. Provrader, testkoppling och teståtkomst har tagits bort efter verifieringen; inga produktpriser, lager eller försäljningsrader ändras. Ingen faktisk import i SumUps externa konto har gjorts.

**Full projekt-TypeScript-kontroll kan inte köras manuellt i miljön** och är därför inte redovisad som godkänd. Senaste automatiska kontroll före rapporten: `build OK` (2026-12-06 13:50:21 UTC); det ersätter inte den separat begärda fulla typkontrollen.

**Omfattning:** katalogbibliotek + katalogtest, kataloghook, katalogpanel, denna dokumentation och katalogmigrationen. Plattformen uppdaterar även migrationsjournal/snapshot och exakt nio typdeklarationsrader för de tre nya räknarna. Projektets obligatoriska `roadmap.md` dokumenterar uppgiften. Inga filer i prismodulen, Nimpos-, Shopify-, Fortnox- eller lagerflödena ändras. Git-statistik för hela ändringen redovisas nedan efter slutkontrollen.


Git-statistik (`git diff --cached --stat`, alla ändringar inklusive nya filer; före detta statistikavsnitt):

```text
 docs/sumup-integration.md                          | 107 ++++++-
 .../0125_sumup_catalog_audit_counters.sql          |   7 +
 drizzle/migrations/meta/0125_snapshot.json         |  18 ++
 drizzle/migrations/meta/_journal.json              |   7 +
 roadmap.md                                         |   6 +
 src/components/poslive/SumupCatalogPanel.tsx       | 335 ++++++--------------
 src/hooks/useSumupCatalog.ts                       | 153 ++++------
 src/integrations/supabase/types.ts                 |   9 +
 src/lib/sumupCatalog.test.ts                       | 105 +++++++
 src/lib/sumupCatalog.ts                            | 339 +++++++++++++--------
 10 files changed, 611 insertions(+), 475 deletions(-)
```

Utöver den begärda katalog-/migrationsomfattningen ändras alltså enbart obligatorisk uppgiftslista och automatiskt genererade migrationstillbehör/typer; ingen orelaterad funktionskod ändras. Root AGENTS.md kunde inte utökas eftersom dess befintliga storleksbudget är full; katalogens arkitektur dokumenteras i detta avsnitt.


## Etapp S1b: Butikspris ur dagspris

Se [Butikspris ur dagspris](butikspris-dagspris.md) för formel, stopp, adminpanel, avstängd dagskörning och verkliga acceptansbevis. SumUp saknar katalog-API: nya listpriser når kassan först efter ny CSV-export/import i me.sumup.com.

### Rättelse S1: prishistorik, 6 december 2026

Verkliga katalogdata lästes utan ändringar. Den rättade katalogbyggaren skapade CSV som återlästes med katalogparsern: **700 datarader**, **603 platshållare**, **49 inaktiva**, **0 saknar SKU**. Hel Kolja Svensk (`KOL-001-HEL-SE`) förekommer exakt en gång med **149,00 kr**. CSV-byggaren gav inget dubblettfel.

Acceptansmålet 611 platshållare stämmer inte med urvalet en rad per produkt: utöver Koljas gamla 1-kronorsrad finns åtta äldre 1-kronorsrader för sillar som redan har pris 64,00 kr. Dessa utesluts inte längre separat: `SI-003-2HG`, `KK-016-2HG`, `KK-014-2HG`, `KK-012-2HG`, `KK-013-2HG`, `SI-005-2HG`, `SI-011-2HG`, `KK-015-2HG`. Totalt **1 361 historikrader → 1 352 valda produktpriser = 700 + 603 + 49**. Inga priser publicerades eller data ändrades.

**20 Vitest-tester godkända**, inklusive 1,00 igår → 149,00 idag och 120,00 → 149,00 utan dubblerad SKU, senaste publicering vid lika giltighetsdatum samt framtidsgräns i Europe/Stockholm. Automatiskt bygge: `build OK`. Full TypeScript-kontroll kan inte köras manuellt i miljön. Inloggad sidkontroll kunde inte utföras med beställarens konto eftersom det saknas ett matchande appkonto; beviset ovan använder verkliga databasdata och den riktiga CSV-byggaren/parsern, inte testdata.

Ändringsomfattning: endast `src/lib/sumupCatalog.ts`, `src/lib/sumupCatalog.test.ts` och denna dokumentation.

## Etapp S1c: Robot för katalogimport

SumUp har bekräftat att inget katalog-API kommer. En robot (Claude i Chrome på en dator hos Baldvin, schemalagd 05:30) hämtar dagens katalogfil från Makrilltrade, importerar den i me.sumup.com och rapporterar resultatet tillbaka.

**Flöde:** 05:30 GET katalogfil → import i me.sumup.com (Produkter → Importera, kolumnmappning som i S1) → POST rapport. Larm i Systemstatus om något uteblir.

**Export (GET)** – edge-funktionen `sumup-catalog-robot`, header `x-robot-token`:

```text
curl -H "x-robot-token: <ROBOTNYCKEL>" \
  "https://<projekt>.supabase.co/functions/v1/sumup-catalog-robot?merchant_code=MV3QH48B" -o katalog.csv
```

Svaret är exakt samma CSV som panelen Katalog SumUp bygger (gemensam byggare i `supabase/functions/_shared/sumupCatalog.ts`, återexporterad från `src/lib/sumupCatalog.ts`), med `Content-Disposition: attachment; filename="sumup-katalog-<store_code>-<datum>.csv"` och headrarna `X-Catalog-Rows` och `X-Catalog-Sha256`. Fel eller återkallad nyckel, eller nyckel för annan profil: 401 utan loggrad. Profil utan prislista: 200 med bara headerraden, 0 rader.

**Rapport (POST)** – samma adress och header, JSON (message högst 2 kB):

```text
curl -X POST -H "x-robot-token: <ROBOTNYCKEL>" -H "Content-Type: application/json" \
  -d '{"merchant_code":"MV3QH48B","status":"ok","rows_sent":700,"created":700,"updated":0,"failed":0,"message":"Import klar"}' \
  "https://<projekt>.supabase.co/functions/v1/sumup-catalog-robot"
```

Valfria fält: `file_sha256` (från `X-Catalog-Sha256`) och `screenshot_url` (https). Rapporten uppdaterar `sumup_merchants.last_catalog_import_at` och `last_catalog_import_status`.

**Tabeller**
- `sumup_robot_tokens`: label, merchant_code (tom = alla profiler), token_hash (sha256), created_by, created_at, last_used_at, revoked_at. Ingen klartext. Bara admin läser; skapa/återkalla endast via service-funktioner som edge-funktionen `sumup-robot-admin` anropar efter att ha kontrollerat inloggad admin. Nyckeln är 32 slumpbytes i base64url och visas en gång.
- `sumup_catalog_runs`: kind `export`/`import`, status, rows, excluded (antal per orsak), file_sha256, actor `robot`/`panel`, started_at, finished_at, message, details. Panelens nedladdningar loggas som export/panel.
- `sumup_merchants.catalog_robot_enabled` (standard av), redigeras i SumUp-profiler.

**Larm (widget Katalogimport SumUp i Systemstatus)**
- (a) Roboten aktiverad, klockan har passerat 10:00 lokal tid och ingen lyckad import finns i dag. En lyckad import senare samma dag släcker larmet.
- (b) Senaste import har status fel.
- (c) `rows_sent` i senaste import skiljer sig från senaste exportens rader.

**Checklista för robotkontot i SumUp**
1. Skapa en egen medarbetare i SumUp (t.ex. "Katalogrobot") med en roll som bara har behörigheten Produkter – ingen kassa, återbetalning, rapporter eller inställningar.
2. Logga in med det kontot i robotens Chrome-profil; ingen annan använder profilen.
3. Skapa en robotnyckel per profil i Systemstatus → SumUp-profiler → Robotnycklar och lägg den i robotens hemliga lagring, aldrig i chatt eller dokument.
4. Slå på Robot för katalogimport för profilen först när en provkörning lyckats.
5. Byt nyckel genom att skapa en ny och återkalla den gamla.

**Spärr i S1b:** kostnadsbas under 10 kr (dagspris eller reservpris) räknas som platshållare: status saknar_kostnad med orsak `platshallarkostnad` och inget förslag.

**Acceptansbevis 6 december 2026**
- Robotnyckel skapad med inloggat tillfälligt admin-testkonto (nyckeln redovisas inte). GET MV3QH48B: HTTP 200, 700 datarader, filnamn `sumup-katalog-eriksberg-2026-12-06.csv`, logg export/robot ok, rows 700, excluded saknar_sku 0 / saknar_pris 603 / inaktiv 49. Fel nyckel: HTTP 401.
- POST {ok, 700, 700, 0, 0}: logg import/robot ok rows 700; `last_catalog_import_at` 2026-12-06 14:37:06 UTC, status ok. Efter återkallelse: GET 401.
- Widgeten visade export och import för Eriksberg; med roboten tillfälligt på visades inget larm (lyckad import i dag); återställd till av. Panelens nedladdning loggades som export/panel, 700 rader, samma sha256 som robotens fil.
- S1b före spärren: nytt 347, ändring 15, oförändrat 1, stopp 67, saknar kostnad 0 (430). Efter: nytt 329, ändring 15, oförändrat 1, stopp 67, saknar kostnad 18 (alla platshallarkostnad, alla reservpris). Paté KK-019 (reservpris 1 kr) gav tidigare 49 kr, nu saknar_kostnad.
- Rättat på vägen: katalogläsningen sorterade på en kolumn som inte finns i prislisteraderna, vilket gav fel vid inläsning; sorteringen följer nu bara befintliga kolumner.

## Etapp S1e: SumUps id-kolumner, katalogögonblicksbild och rättad Eriksbergsprofil

### Fakta från verkliga tester i me.sumup.com (6 december 2026, Eriksberg, inloggad ägare)
1. SumUps import matchar **inte** på SKU; en fil utan id-kolumner skapade dubbletter (SKU är inte unikt i SumUp).
2. Streckkod **är** unik i SumUp; en rad vars streckkod finns på en annan artikel avvisas.
3. Befintliga artiklar uppdateras bara när `Item id (Do not change)` och `Variant id (Do not change)` är ifyllda.
4. När rubrikraden är identisk med SumUps exportrubrik (47 kolumner) hoppar SumUp över kolumnmappningen: ladda upp → Fortsätt → klart.
5. Id:n fås bara via SumUps export (Produkter → Andra alternativ → Exportera produkter), med samma 47 kolumner.
6. Filgräns 5 MB (Eriksbergs 700 rader ≈ 150 kB).
7. Robotens morgonflöde: (a) exportera katalogen ur SumUp, (b) skicka exporten till Makrilltrade (ögonblicksbild), (c) hämta den sammanslagna importfilen, (d) importera i SumUp, (e) rapportera.

### Kolumnmall
`SUMUP_IMPORT_HEADER` (enda definitionen, `supabase/functions/_shared/sumupCatalog.ts`, återexporterad från `src/lib/sumupCatalog.ts`) är SumUps exportrubrik ordagrant. Nya rader: Item name, Price (punkt, två decimaler), Tax rate (%), Unit (`weight.kilogram` för kg), SKU, Barcode (8/13 siffror), Category, Image 1 (https); Variable price, On sale, Track inventory, Display item in Online Store = `No`; Display item at Checkout = `Yes`; Cost price lämnas alltid tom.

### Tabell `sumup_catalog_snapshot_rows`
PK (merchant_code, variant_id); item_id, sku_norm (trim + versaler), sku_raw, item_name, barcode, price (text), tax_rate, unit, category, raw (alla kolumner), first_seen_at, seen_at, snapshot_id. Bara admin läser. Skrivs atomiskt av `sumup_catalog_snapshot_replace` (service) eller `sumup_catalog_snapshot_replace_panel` (admin): kvarvarande rader behåller first_seen_at, nya får nu, försvunna raderas. Körningen loggas i `sumup_catalog_runs` med kind `snapshot` och details {rows, with_sku, without_sku, duplicate_skus, duplicate_barcodes, unknown_skus, header_ok}.

### Sammanslagning (GET och panelens nedladdning bygger samma fil)
- Exakt en träff på SKU: raden utgår från SumUps `raw`; Makrilltrade skriver över Item name, Price, Tax rate, Unit, SKU, Barcode, Category, Display item at Checkout = Yes, Variable price = No, Track inventory = No samt Item id/Variant id. Image 1 skrivs bara över när Makrilltrade har en https-bild.
- Ingen träff: ny rad med tomma id (skapas i SumUp).
- Flera träffar: raden utesluts (`dubblett_i_sumup`, SKU och variant_ids i details) så roboten aldrig uppdaterar fel artikel.
- Streckkodsvakt: streckkod som i SumUp finns på annan SKU, eller som redan skickats på en tidigare rad i filen, skickas inte (`streckkodskollision`).
- Färskhetsspärr: finns en ögonblicksbild med rader som är äldre än `max_snapshot_age_minutes` (standard 120) svarar GET 409 `{error:"snapshot_for_gammal", snapshot_at}` och loggar export `fel`. Ingen ögonblicksbild alls ger 200 med tomma id.

### Anrop (nyckeln anges aldrig här)
```bash
# (b) ögonblicksbild
curl -X POST "$FN/sumup-catalog-robot?merchant_code=MV3QH48B&action=snapshot" \
  -H "x-robot-token: $ROBOT_TOKEN" -H "content-type: text/csv" --data-binary @sumup-export.csv
# (c) importfil, svarshuvuden X-Catalog-Rows, -Sha256, -Updates, -Creates, -Excluded-Duplicates, -Barcode-Collisions
curl -D - -o import.csv "$FN/sumup-catalog-robot?merchant_code=MV3QH48B" -H "x-robot-token: $ROBOT_TOKEN"
```
multipart/form-data med fältet `file` accepteras också. Max 5 MB. Fel nyckel eller nyckel för annan profil: 401 utan loggrad.

### Larm i Katalogimport SumUp
(d) senaste export hade uteslutna dubbletter eller streckkodskollisioner; (e) export nekad på grund av för gammal ögonblicksbild.

### Bildlänkar (S1f)
Verklig import till Eriksberg (MV3QH48B) 6 december 2026 17:16 och 17:19 med S1e-filen:
- Första importen: SumUp stoppade 447 av 703 rader med "Ange en giltig webbadress för bilden" (kolumn AF, Image 1). Alla 447 var `.webp` (446 cdn.shopify.com med `?v=`, 1 utan frågesträng). Alla 235 övriga länkar (`.jpg`, `.jpeg`, `.png`, även med frågesträng: cdn.shopify.com, lagring, jhb.se, dabas, menigo) godtogs. Import utan bilder: 703 produkter.
- Andra importen (export → snapshot 703 → GET 703 uppdateringar, bilder utom webp): 702 uppdaterade, 1 avvisad med "Image upload error: timeout" (Havskräftstjärtar Premium, bild i lagring). Felfilen är exportens 47 kolumner plus en sista kolumn med felmeddelandet. Inga dubbletter (703 artiklar).

Regel: Image 1 fylls bara när länken börjar med `https://` och sökvägen före frågesträngen slutar på `.jpg`, `.jpeg` eller `.png` (skiftlägesokänsligt). Webp och övriga lämnas tomma; för känd artikel behålls SumUps befintliga Image 1 från ögonblicksbilden. Utelämnade räknas i exportens details (`images_skipped_webp`, `images_skipped_other`), svarshuvuden `X-Catalog-Images-Skipped-Webp/-Other` och i widgeten.

SumUp hämtar bilderna vid importen och kan ge "Image upload error: timeout" för enstaka rader; roboten rapporterar dem som failed och nästa körning uppdaterar dem igen.

### Eriksbergsprofilen
Eriksbergs verifierade SumUp-kod är **MV3QH48B** (FISK & SKALDJURSSPECIALISTEN NO.1 AB), secret `SUMUP_API_KEY_MV3QH48B`. Den tidigare koden var overifierad och ersattes i alla tabeller. Profilen är fortsatt inaktiv och i testläge.

## Etapp S1g: bara fiskaffärens sortiment i kassan

Beslut (Baldvin, 6 december 2026): "godis, specerier, bröd, alltså sånt som man hittar i en mataffär, ska inte räknas in, bara fisk, skaldjur och det som vi säljer i våra fiskaffärer."

**Tabell** `sumup_catalog_categories` (`category` pk, `in_pos`, `note`, `updated_at`, `updated_by`). Alla inloggade läser; ändring bara via RPC `sumup_set_catalog_category(_category, _in_pos)` för admin/plattformsadmin. En kategori som saknas i tabellen räknas som ej i kassan och visas i panelen som "ej beslutad".

**Seed** — i kassan: Färsk Fisk, Skaldjur, Rökta Produkter, Sillar, Löjrom & Kaviar, Delikatesser, Såser & Röror, Varmkök, Fisk, Frukt & Grönt, Konserver & Torkat, Frys, Emballage & Förbrukning. Ej i kassan: Bröd & Bakverk, Chark & Kött, Dryck, Färdigmat, Fiskkonserver & Rom, Godis & Choklad, Mejeri, Ost & Glass, Såser, Röror & Sylt, Snacks & Kex, Städ & Hushåll, Svenska specerivaror, Torrvaror & Kryddor, Råvaror & Storhushåll.

**Export** — uteslutningsordning: inaktiv → `kategori_ej_kassa` → saknar SKU → pris ≤ 1. För varje rad i ögonblicksbilden vars SKU tillhör en Makrilltrade-produkt som inte ingår i dagens export skapas en **döljrad**: SumUps egen rad oförändrad, utom `Display item at Checkout? (Yes/No)` = `No`, med Item id och Variant id. Okända SKU och rader utan SKU rörs inte. Svarshuvuden: `X-Catalog-Rows` (export + döljrader), `X-Catalog-Hidden`, `X-Catalog-Excluded-Category`; körningsloggen får `hidden` och `excluded_category`.

**Avstämning** — SumUp-rader för produkter i kategorier utanför kassan räknas som "utanför kassasortimentet" (`outside_pos_count`).

**Butikspris (S1b)** — förslag och daglig publicering bara för kategorier i kassan; övriga räknas som `kategori_ej_kassa`. Inga prisrader raderas.

**Borttagning i SumUp görs manuellt**: SumUps import kan inte radera artiklar, därför döljs de i kassan.

Verklig GET MV3QH48B 6 december 2026 (ögonblicksbild 703 rader): 200, 703 rader, 163 uppdateringar, 0 nya, 540 dolda, 575 uteslutna på kategori.

### Uppföljning S1g, 6 december 2026

Verklig Butikspris-körning via befintlig `run_now` och därefter via panelens **Kör nu**, båda med tillfälligt administratörstestkonto: **0 publicerade, 428 hoppade, 67 stopp, `kategori_ej_kassa=2`**. Förslag: nytt 325, ändring 14, oförändrat 5, saknar kostnad 17, stopp 67. Brytaren ändrades inte. Inga prisrader publicerades.

De två kategoriuteslutningarna gäller de rader som över huvud taget är aktuella för S1b:s förslagsmotor (kg eller styck med platshållarpris), inte alla katalogprodukter. Katalogen har samtidigt 575 kategoriuteslutna produkter.

Den verkliga profilbundna SumUp-ögonblicksbilden hade **163 rader**, inläst 6 december 18:48:34 svensk tid, inte längre 703. Dess 47 ursprungliga kolumner rekonstruerades utan ändringar till en CSV och laddades upp i **Stäm av SumUp-fil**: **163 stämmer, 0 pris-/moms-/enhetsavvikelser, 0 saknade/okända/SKU-lösa, `outside_pos_count=0`**. Detta verifierar verklig filinläsning och nollresultatet, men inte ett positivt antal utanför sortimentet: den äldre 703-radersfilen behövs för ett sådant verkligt prov. De uppladdade `products_export_1_1.csv`/`products_export_1_3.csv` är Shopify-filer (85/54 kolumner), inte SumUp-filer, och användes inte. Ingen gammal export eller syntetisk rad presenterades som verklig SumUp-fil.

## Etapp S4b: säljare per person

**Villkor före start:** personalen ska informeras om individuppföljningen och frågan ska tas i samverkan (Baldvins villkor). Vyn innebär inte att detta redan har skett.

`sumup_cashiers` har profil + SumUp `user_id` som primärnyckel, valfri label/person (`staff.id`), delad kassa, första/senaste försäljning, antal och uppdaterare. Läsning kräver admin/plattformsadmin/regionansvarig och profilens butiks-/bolagsåtkomst. Ändring går endast via `sumup_cashier_set`, admin/plattformsadmin med samma åtkomst; person måste tillhöra profilens butik **och** bolag. Delad kassa har aldrig personkoppling.

SALE-registrering sker med `a_sumup_register_cashier` när `sumup_process_sale` skapar transaktionen, i samma transaktion och efter dess dubblettkontroll. Merchant kommer från SALE-händelsen, aldrig enbart butiken (flera profiler kan tillhöra samma butik). Kassören upsertas, antal räknas upp en gång och `cashier_id` får kopplad `staff.id`. Misslyckad bearbetning rullar tillbaka även kassörsregistreringen. PAYMENT utan SALE ingår inte i S4b:s kassörsregister eller uppföljning.

Det äldre `cashier_id`-fältet hade en referens till `pos_cashiers`. Den ersattes av en källstyrd serverkontroll: SumUp kräver `staff.id` i rätt butik/bolag, andra kassor behåller sin referens till `pos_cashiers`. Skydd vid person-/kassörsborttagning bevarar referenserna. Inga befintliga andra-kassa-id:n konverteras och inga lagerflöden ändras.

`sumup_cashier_backfill` kopplar bara tidigare NULL-id:n för profilens SALE-transaktioner och returnerar antalet. Ändrad/borttagen personkoppling nollställer tidigare person-id:n för exakt samma profil/kassör, så historiska köp aldrig ligger kvar på fel person. Återanrop ger 0 nya.

**Systemstatus → SumUp-profiler → Kassörer**: namn/kort id, antal, svensk senaste-tid, etikett, personval begränsat till butik/bolag, Delad kassa, Spara och Koppla bakåt. Först sparas kopplingen, därefter kan historiken kopplas. Panelen visas för admin/plattformsadmin. `sumup-poll` action `members` hämtar namn/e-post endast för redan registrerade user_id:n i den angivna profilen; kräver admin/plattformsadmin och serverkontrollerad profilåtkomst. HTTP 401/403/404 ger ”kräver behörighet” utan fel i körningsloggen. Etikett kan även anges manuellt.

**Kassa live → Säljare**: profil/butik och datum (innevarande vecka i profilens tidszon), kvitton, försäljning, snitt, rabatter, returantal/absolut returbelopp, CUSTOM-belopp/andel, rader och okopplade/andel; topp 15 kopplade kg-/styckprodukter samt butiksnummer och samma CSV-kolumner. Pengar visas i butikens valuta utan valutablandning, kg högst en decimal. Returer inkluderar negativa transaktioner och chargeback; chargeback-belopp räknas negativt i försäljningen även om råbeloppet är positivt. Testtransaktioner och parkerade köp utesluts. Rabatt hämtas från befintlig `discount_ore` utan uppskattning.

`sumup_seller_report` gör samtliga åtkomstkontroller och aggregat på servern, ingen API-radgräns påverkar resultatet. Admin/plattformsadmin/regionansvarig ser inom befintlig butiks-/bolagsåtkomst. Vanlig personal får endast transaktioner med sitt eget kopplade `staff.id`, och ingen butikstotal för kollegorna. Ingen koppling = tom rapport och ingen säljarflik. `sumup_seller_access` styr endast flikens synlighet; rapportfunktionen kontrollerar själv behörigheten.

### Verkliga acceptansbevis 6 december 2026

- Backfyllning: **1 kassör MCNGCU6L**, id `84b9a3ff…`, **221 sales**, första 2 december 11:09:41, sista 5 december 15:54:27 Zürich-tid; **0 kassörer i övriga profiler**. PAYMENT-historiken har andra transaktioner, men räknas inte som SALE.
- Zollikon 2–5 december före koppling: **Okopplad kassör 84b9a3ff**, **221 kvitton, 22 308,12 CHF, snitt 100,94 CHF, rabatter 0,00 CHF, returer 0 / 0,00 CHF, CUSTOM 4 935,00 CHF (22,1220 %), 764 okopplade av 815 rader (93,7423 %)**. Det är aktuella databasvärden, inte antaganden.
- Topp 5 kopplade kg-produkter (visningsavrundning till en decimal): **Piggvar 8,8 kg; Torskrygg 2,9 kg; Rökt makrill 2,9 kg; Pilgrimsmusslor 0,6 kg; Rökta Räkor 0,4 kg**. Ingen lagerkvantitet ändrades.
- Inloggat tillfälligt administratörskonto sparade Leonie Giertz (`54ca2b70…`) via panelen. **Före 0 personkopplade, Koppla bakåt 221, efter 221**, och säljarvyn läste tillbaka **Leonie Giertz** med oförändrade belopp. CSV laddades ner. Sedan sparades **Delad kassa, ingen person**, vilket nollställde **221** id:n: **efter 0 personkopplade**, `shared=true`, `staff_id=NULL`, `sale_count=221`.
- Återställningsprov: ny test-SALE med känd koppling satte person-id direkt, ökade 221→222; ombearbetning ökade inte antalet igen. Test-SALE uteslöts från rapporten. Negativ/chargeback 100 CHF, rabatt 2,50 CHF och CUSTOM −100 CHF verifierades; alla teständringar rullades tillbaka. De fullständiga konkreta påståendena finns i `test/sumupCashiersRollback.sql`.
- Verkligt personalrollprov utan koppling: `all=false`, `own=false`, HTTP 200 med **0 rapport-/kassörrader**; ändringsanrop gav **403 Endast administratör**. Egen-koppling-prov i återställd transaktion gav exakt en egen rad, `all=false`; fel butiks personkoppling nekades.
- **72 av 72 berörda tester** passerade (8 nya säljaraggregattester samt samtliga katalog-/Butikspristester), liksom två återställda databasprov. Inloggad desktopvy och 390 px mobil kontrollerades, **ingen sidscroll och inga sidfel**. Automatiskt bygge: **build OK**. Full separat TypeScript-kontroll får inte köras manuellt i denna miljö; därför redovisas inte påhittat exit 0.
- Slutstädning verifierad: **0 testpersonal, 0 testroller, 0 S4b-testhändelser/transaktioner och 0 personkopplade köp för den delade kassören**. Riktiga priskörningsloggar behölls. Det tillfälliga auth-testkontot avvecklas automatiskt av sessionsverktyget vid avslut.

### S4b komplettering ovanpå 599df56a, 6 december 2026

- Säljarvyn och samma rapportfunktion lästes åter inloggat för **Zollikon 2–5 december**: **221 kvitton; 22 308,12 CHF; snittköp 100,94 CHF; rabatt 0,00 CHF; returer 0 / 0,00 CHF; fria belopp 4 935,00 CHF / 22,1220 %; okopplade 764 av 815 rader / 93,7423 %**. Topp fem i vyn (kg högst en decimal): Piggvar **8,8**, Torskrygg **2,9**, Rökt makrill **2,9**, Pilgrimsmusslor **0,6**, Rökta Räkor **0,4 kg**.
- Ny syntetisk SALE med verklig känd koppling till **Leonie Giertz** bearbetades av `sumup_process_sale`: `cashier_id=54ca2b70-5bac-4fc2-a8a6-3696b32b8b3a`, `sale_count` **221→222**. Ombearbetning stannade på **222**. Rapporten räknade fortsatt **221** riktiga kvitton. Avsiktlig rollback återställde **221**, `shared=true`, `staff_id=NULL`, och **0** provhändelser/transaktioner kvar; inga lagerrörelser skapades.
- `sumup-process` och `sumup-poll` driftsattes i kompletteringen. Kassörsregistreringen ligger i databasens **BEFORE INSERT-trigger `a_sumup_register_cashier`**, inte i en separat edge-skrivning: varje ny SALE med user_id upsertar kassören atomiskt när `sumup_process_sale` skapar transaktionen; dubbletter och PAYMENT räknas inte. Live-triggern och rollbackprovet verifierades.
- `members` anropades inloggat för **MV3QH48B**: fungerande action, **”kräver behörighet”, 0 uppdaterade** eftersom profilnyckeln saknas i Cloud. Detta är inte ett lyckat fjärr-API-namnuppslag; 401/403/404-beteendet verifieras i riktade tester. Ingen nyckel skapades eller lagrades.
- Ingen äldre 703-radersfil hittades i projektet eller bland sparade provfiler; databasens verkliga snapshot har **163 rader**. Begärt alternativ användes: **tydligt syntetisk CSV med 47 kolumner och fem verkliga SKU**, sparad i `test/fixtures/sumup-synthetic-outside-pos-5.csv`. Kassavaror: **DE-msobz4co, DE-001, DE-001-1KG**. Utanför: **BRO-025 (Bröd & Bakverk), GOD-001 (Godis & Choklad)**. Inloggad avstämning för **MV3QH48B** visade **3 stämmer, `outside_pos_count=2`, 0 pris-/moms-/enhetsavvikelser, 0 okända/SKU-lösa**. De **160 saknade** är övriga artiklar i den fulla 163-raderskatalogen, inte ett fel i femradersprovet. Snapshoten ersattes inte.
- Full manuell `oj typecheck -b --noEmit` är förbjuden av denna miljös instruktioner och kördes därför **inte**; inget verifierat exit 0 påstås. Sparade projektchecks för 599df56a var tomma (`checks=[]`). Automatisk preview-build var godkänd; detta ersätter inte full typkontroll.
- Nytt inloggat personalrollprov utan admin/plattformsadmin: **`all=false`, `own=false`, HTTP 200 / 0 rapportrader / 0 kassörrader**, ändringsförsök **403 ”Endast administratör”**. **77 av 77 tester i nio filer**, samt **39 av 39 befintliga Deno-prov** (32 fristående + 7 svenska finansiella databasprov), passerade. Syntetiska avstämningar, provroller/scopes och provpersonal städades; slutkontroll gav **0** provposter i samtliga berörda tabeller, **221** sales/delad kassör och **163** verkliga snapshotrader.

## Etapp S3: returer, chargebacks, utbetalningar och prisavvikelse

Byggd ovanpå **587a3bd5**. Receipts hämtas redan i S2 och har inte byggts om. Ingen bankmatchning, Fortnox-/Shopify-/Nimposändring eller prispublicering ingår.

### A. Returer och chargebacks

- Kontrollerad specifikation: `https://raw.githubusercontent.com/sumup/sumup-openapi/main/openapi.yaml`, läst 6 december 2026. **Sale har inget refund_of/original_sale_id/parent_sale_id eller motsvarande originalfält.** Dokumenterat kopplingsfält är **`Sale.payments[].reference`**, beskrivet som betalningsreferens/transaktionskod. `urn:sumup:charge:<kod>;…` normaliseras till koden. Koppling görs till exakt en original-SALE i samma merchant via payment_details eller originalets sparade payments; annars exakt samma icke-tomma CATALOG-SKU-uppsättning inom 30 dagar. Flera möjliga original lämnas **okopplade**, inte ”senaste” på chans.
- Negativt total eller `payments[].type=unreferenced_refund` ger negativ transaktion och `reversed_transaction_id` när original hittas. Partibunden motrörelse går enbart via **stock_movements** mot originalets negativa rörelser, på deras lot/location, högst originalets kvarvarande mängd efter tidigare returer. Saknat parti ger fortsatt motrörelse utan parti; ingen lot gissas. Saknat original ger `retur_okopplad`, synligt i PosLineReview. Där visas retur-/prisstatus utan produktkopplingsknappar som annars felaktigt skulle kvittera dessa avvikelser.
- Nattavstämningen läser 7 dagars Transactions history och skickar en begränsad REFUND-payload till service-only `sumup_process_refund`. Nyckel **source=sumup + external_id=refund:<normaliserad transaktionskod>**. Negativ SALE med samma referens räknas inte igen. Fristående kortretur blir negativ, card, `refund_source=transactions_event`, utan artikelrader; den visas i statuslistan när original saknas.
- CHARGED_BACK upptäcks med Sales search-filter och markeras **innan** en ny eller ännu köad SALE bearbetas, så ingen lagerrörelse skapas. Redan bearbetad försäljning som senare chargebackas ändrar inga historiska lagerrörelser. Systemstatus visar chargebacks separat. Både `pos_day_summary` och `daily_report_fill_pos` utesluter dem ur kassans försäljning; `daily_reports.pos_chargebacks_minor` räknar beloppet separat. Manuella rapporttal lämnas orörda. Andra kassakällors regler bevaras.

### B. Utbetalningar

- Verifierad OpenAPI-endpoint är **GET `/v1.0/merchants/{merchant_code}/payouts`**, inte en gissad financials-adress. `start_date/end_date` inkluderar 14 lokala kalenderdagar. Limit 9999; uppnådd gräns stoppas som ofullständigt svar. Utbetalningar hämtas nattligen och med admin-action **payouts** i sumup-poll (serverkontrollerad profilåtkomst).
- Upsertnyckel **merchant_code+payout_id**. `raw` byggs som allowlist av id/type/amount/date/currency/fee/status/transaction_code, aldrig bank-/kontouppgifter eller API-nyckel. SumUps svar saknar här transaction_count: **NULL / ”Antal ej angivet”**, inte ett påhittat antal. Det är API-utbetalningsposter, inte bevis för 398 separata banköverföringar. Kortet visar en rad per API-id och har begränsad lodrät rullning.

Verklig hämtning **MCNGCU6L**, period **23 november–6 december 2026**: **HTTP 200, 398 PAYOUT-poster, 0 avdragsposter**.

| Datum | API-poster | Belopp CHF | Avgift CHF |
|---|---:|---:|---:|
| 24 november 2026 | 194 | 16 697,67 | 334,04 |
| 1 december 2026 | 204 | 18 465,96 | 385,86 |
| **Totalt** | **398** | **35 163,63** | **719,90** |

Omkörning: **HTTP 200 / 398 hämtade, före 398 sparade / efter 398 sparade**, inga dubbletter. Utbetalningarna behölls som verklig affärsdata.

### C. Prisavvikelser

- En CATALOG-rad med produkt jämförs server-side vid sparande med aktiv prislista för butikens land, senaste `valid_from` som inte är framtida på den lokala försäljningsdagen; lika giltighet avgörs med senaste `published_at`. Giltigt butiksundantag vinner över listpriset. Pris ≤1 eller saknat pris ger ingen flagga. Testläge analyseras men skriver inte lager eller skarp statistik.
- `list_price_ore` sparar gällande enhetspris. **Strikt över 1 % ELLER strikt över 100 minsta valutaenheter** ger `price_deviation_ore=unit_price_ore-list_price_ore`; exakt 1 % och exakt 100 flaggas inte när båda gränserna hålls. `review_status=prisavvikelse` endast om tidigare status är ok; andra fel skrivs inte över. Systemstatus visar antal och signerad summa per profil/dag, S4b visar antal och signerad summa per kassör. Zollikon har en tom aktiv listbehållare men **inga riktiga listprisrader**, därför visas **”Ingen prislista”**.

### Acceptans 6 december 2026

1. **Returprov mot verklig Sale** `b4df9610-ed6f-4b6b-a0f7-f44187c6573a`: referensen `payments[].reference` kopplade **−27,50 CHF** till originaltransaktionen `f938c7d3-bc43-43b4-ac00-697f1f8dbf39`. **0 av de verkliga Zollikon-SALE-raderna hade lot_id**; partibevis kan därför inte hävdas som verkligt. En tydligt **simulerad negativ originalrörelse** på befintligt parti `f88dbf02-1717-4c22-a260-8a9ed4b86034` lades endast inom rollbackprovet, och returen gav **+3 st på samma parti**. Ursprunglig rörelse ändrades inte; både simulation och retur återställdes.
2. **REFUND-prov**: `refund:S3-refund-rollback`, **−25,00 CHF**, card, transactions_event, inga artikelrader. Andra körning gav **duplikat**. Separat prov verifierade att negativ Sale med samma URN-normaliserade referens inte dubbleras. Återställt.
3. **Chargeback-prov 27,50 CHF**: **0 lagerrörelser**, dagsummans försäljning oförändrad och separat chargebackfält **2750**. Även en syntetisk dagsrapport verifierades och rullades tillbaka. En tillfällig UI-SALE utan kassör eller artikelrader visades inloggat som **Chargebacks (1) / 27,50 CHF**, därefter borttagen. Ingen verklig chargeback skapades.
4. **Utbetalningar**: verkliga siffror i tabellen ovan; inloggad statusvy läste tillbaka **398** poster. Inga kontouppgifter exponerades eller lagrades.
5. **Eriksberg DE-001 test-SALE**: **350,00 kr/kg mot 380,77**, `list_price_ore=38077`, **price_deviation_ore=−3077**, status **prisavvikelse**. Samma produkt till **380,77** hade NULL-avvikelse och status **ok**. Båda återställda. Zollikon visade **Ingen prislista**. S4b:s nya prisändringsfält verifierades i vyn.
6. **Tester:** **83/83 Vitest-tester i 10 filer**, varav **6 nya S3-enhetstester**, samt **39/39 befintliga Deno-prov**. Databasprov verifierade koppling, partimotrörelse, REFUND-idempotens, normaliserad referens, chargebacklistan, dagsrapport och prisgränsen; sparade i `test/sumupS3Rollback.sql`. Mobil **390 px**: ingen sidscroll och inga pageerrors. Automatiska typfel rättades och senaste automatiska kontrollen visade **build OK**; separat manuell full typkontroll tillåts inte här, därför inget påstått exit 0.

**Återstår:** bankmatchning av utbetalningar och första verkliga returen med verkligt originalparti. Schemalagd nattkörning är implementerad men klocktidskörningen har inte inväntats; utbetalningshämtningen kördes på riktigt via admin-action.

Slutstädning kontrollerad: **0 S3-testpersonal/roller/scopes/händelser/transaktioner/rörelser/rapporter**. Verkliga data kvar: **221 SALE / 22 308,12 CHF, 0 negativa, 0 chargebacks**, delad kassör fortfarande **221 / shared=true / staff_id=NULL**. **398 verkliga utbetalningsposter** behölls. Ingen API-nyckel skapades, redovisades eller lagrades i apptabeller.
