# Tillfällig hållbarhet på egna varor

Beslut: Baldvin Ahlander 11 december 2026. Åtgärdsplan till miljöförvaltningen Göteborg, diarienummer 2026-27830.
Gäller från publicering (senast 14 december 2026) tills provsvar från hållbarhetsstudier finns.
Regel: ny tid = det minsta av nuvarande tid och taket. Sänk bara, höj aldrig.

| Regel | Grupp | Tak |
|---|---|---|
| A | Egenkokta färska skaldjur (i dag 9 d) | 4 d |
| B | Röror, även sillsallad (i dag 10 och 14 d) | 4 d |
| C | Sill av egen tillverkning (i dag 30 d) | 21 d |
| D | Såser av egen tillverkning (i dag 30 d) | 21 d |

## Antal ändrade

| Regel | Etikettregistret (etiketter) | products | label_article_edits |
|---|---|---|---|
| A | 11 | 21 | 6 |
| B | 24 | 25 | 0 |
| C | 36 | 22 | 0 |
| D | 36 | 52 | 0 |
| Summa | 107 | 120 | 6 |

## Återställning när provsvaren kommer

- products: alla ändringar ligger i produkthistoriken (`product_field_changes`) som en körning, `product_completion_runs.id = ac4d8b17-709e-4eef-8784-e11f8ce99995`, med orsaken "Tillfällig hållbarhet enligt åtgärdsplan 2026-12-11, diarienummer 2026-27830". Körningen kan ångras med `product_completion_undo` (admin). Ändringar som gjorts efteråt lämnas orörda.
- Etikettregistret: ta bort eller ändra `HB_TAK` i `public/etiketter/etiketter-makrill.html` och sätt tillbaka `hb` enligt tabellen nedan. Registret synkas till `label_articles` automatiskt nästa gång verktyget öppnas (ny `register_version`).
- label_article_edits: sätt tillbaka `hb` enligt tabellen nedan.
- Redan skapade partier (`lots.best_before`), utskriftsloggen, triggers och behörigheter är inte ändrade.

## Etikettregistret (public/etiketter/etiketter-makrill.html)

`hbAv` begränsas också av `HB_TAK` per familj, så en sparad rättning i `label_article_edits` kan inte ge längre tid än taket.

| Regel | Artikel | Namn | Grupp | Gammal | Ny | Antal etiketter |
|---|---|---|---|---|---|---|
| A | HAVS-001-K-XL/L/M/S | Kokta havskräftor (4 storlekar) | skaldjur | 9 | 4 | 4 |
| A | SK-002-K, SK-002-K-JUM, SK-002-K-STD | Krondillskokta signalkräftor | skaldjur | 9 | 4 | 3 |
| A | FS-010-KS, FS-010-KN, FS-010-KD, FS-010-KA | Kokt svensk/norsk/dansk/amerikansk hummer | skaldjur | 9 | 4 | 4 |
| B | KK-003 (6 storlekar) | Skagenröra | rora | 10 | 4 | 6 |
| B | KK-002 (6) | Räksallad | rora | 10 | 4 | 6 |
| B | KK-041 (6) | Gubbröra | rora | 10 | 4 | 6 |
| B | KK-043 (6) | Sillsallad | rora | 14 | 4 | 6 |
| C | KK-016 (4 storlekar) | Branteviksill | sill | 30 | 21 | 4 |
| C | SI-011 (4 storlekar) | Kräftmarinerad sill | sill | 30 | 21 | 4 |
| C | KK-012 (4 storlekar) | Löksill | sill | 30 | 21 | 4 |
| C | KK-013 (4 storlekar) | Senapssill | sill | 30 | 21 | 4 |
| C | KK-015 (4 storlekar) | Smögensill | sill | 30 | 21 | 4 |
| C | SI-003 (4 storlekar) | Specialsill | sill | 30 | 21 | 4 |
| C | SI-005 (4 storlekar) | Svartvinbärssill | sill | 30 | 21 | 4 |
| C | KK-014 (4 storlekar) | Torslandasill | sill | 30 | 21 | 4 |
| C | SI-004 (4 storlekar) | Västerbottensill | sill | 30 | 21 | 4 |
| D | KK-006 (6 storlekar) | Aioli | sas | 30 | 21 | 6 |
| D | KK-010 (6 storlekar) | Bjarnesås | sas | 30 | 21 | 6 |
| D | KK-007 (6 storlekar) | Hovmästarsås | sas | 30 | 21 | 6 |
| D | KK-037 (6 storlekar) | Örtsås | sas | 30 | 21 | 6 |
| D | KK-008 (6 storlekar) | Remouladsås | sas | 30 | 21 | 6 |
| D | KK-005 (6 storlekar) | Västerbottenaioli | sas | 30 | 21 | 6 |

Redan på taket i registret (bara tak satt, inget värde ändrat): HAVS-001-K-STJ, FS-007-K-HEL, FS-007-K-XL/L/M/S (4 d), KK-009 Romsås och KK-011 Smögensås (21 d).

## label_article_edits

| Regel | article_id | Grupp | Gammal hb | Ny hb |
|---|---|---|---|---|
| A | FS-007-K-HEL | skaldjur | 9 | 4 |
| A | FS-007-K-XL | skaldjur | 9 | 4 |
| A | FS-007-K-L | skaldjur | 9 | 4 |
| A | FS-007-K-M | skaldjur | 9 | 4 |
| A | FS-007-K-S | skaldjur | 9 | 4 |
| A | HAVS-001-K-STJ | skaldjur | 9 | 4 |

Före ändringen gav dessa rättningar 9 dagar på etiketten trots att registret redan hade 4.

## products

| Regel | SKU | Namn | Kategori | Gammal | Ny |
|---|---|---|---|---|---|
| B | KK-002 | Räksallad | Såser & Röror | 10 | 4 |
| B | KK-002-1HG | Räksallad 1hg | Såser & Röror | 10 | 4 |
| B | KK-002-1KG | Räksallad 1kg | Såser & Röror | 10 | 4 |
| B | KK-002-2HG | Räksallad 2hg | Såser & Röror | 10 | 4 |
| B | KK-002-3HG | Räksallad 3hg | Såser & Röror | 10 | 4 |
| B | KK-002-4KG | Räksallad 4kg hink | Såser & Röror | 10 | 4 |
| B | KK-002-5HG | Räksallad 5hg | Såser & Röror | 10 | 4 |
| B | KK-002-LOS | Räksallad lösvikt | Såser & Röror | 10 | 4 |
| B | KK-003 | Skagenröra | Såser & Röror | 10 | 4 |
| B | KK-003-1HG | Skagenröra 1hg | Såser & Röror | 10 | 4 |
| B | KK-003-1KG | Skagenröra 1kg | Såser & Röror | 10 | 4 |
| B | KK-003-2HG | Skagenröra 2hg | Såser & Röror | 10 | 4 |
| B | KK-003-3HG | Skagenröra 3hg | Såser & Röror | 10 | 4 |
| B | KK-003-4KG | Skagenröra 4kg hink | Såser & Röror | 10 | 4 |
| B | KK-003-5HG | Skagenröra 5hg | Såser & Röror | 10 | 4 |
| B | KK-003-LOS | Skagenröra lösvikt | Såser & Röror | 10 | 4 |
| B | KK-003-LYX | Lyxskagenröra lösvikt | Såser & Röror | 10 | 4 |
| D | KK-005 | Västerbottenaioli | Såser & Röror | 30 | 21 |
| D | KK-005-1HG | Västerbottenaioli 1hg | Såser & Röror | 30 | 21 |
| D | KK-005-1KG | Västerbottenaioli 1kg | Såser & Röror | 30 | 21 |
| D | KK-005-2HG | Västerbottenaioli 2hg | Såser & Röror | 30 | 21 |
| D | KK-005-3HG | Västerbottenaioli 3hg | Såser & Röror | 30 | 21 |
| D | KK-005-4KG | Västerbottenaioli 4kg hink | Såser & Röror | 30 | 21 |
| D | KK-005-5HG | Västerbottenaioli 5hg | Såser & Röror | 30 | 21 |
| D | KK-005-LOS | Västerbottenaioli lösvikt | Såser & Röror | 30 | 21 |
| D | KK-006 | Aioli | Såser & Röror | 30 | 21 |
| D | KK-006-1HG | Aioli 1hg | Såser & Röror | 30 | 21 |
| D | KK-006-1KG | Aioli 1kg | Såser & Röror | 30 | 21 |
| D | KK-006-2HG | Aioli 2hg | Såser & Röror | 30 | 21 |
| D | KK-006-3HG | Aioli 3hg | Såser & Röror | 30 | 21 |
| D | KK-006-4KG | Aioli 4kg hink | Såser & Röror | 30 | 21 |
| D | KK-006-5HG | Aioli 5hg | Såser & Röror | 30 | 21 |
| D | KK-006-LOS | Aioli lösvikt | Såser & Röror | 30 | 21 |
| D | KK-007 | Hovmästarsås | Såser & Röror | 30 | 21 |
| D | KK-007-1HG | Hovmästarsås 1hg | Såser & Röror | 30 | 21 |
| D | KK-007-1KG | Hovmästarsås 1kg | Såser & Röror | 30 | 21 |
| D | KK-007-2HG | Hovmästarsås 2hg | Såser & Röror | 30 | 21 |
| D | KK-007-3HG | Hovmästarsås 3hg | Såser & Röror | 30 | 21 |
| D | KK-007-4KG | Hovmästarsås 4kg hink | Såser & Röror | 30 | 21 |
| D | KK-007-5HG | Hovmästarsås 5hg | Såser & Röror | 30 | 21 |
| D | KK-007-LOS | Hovmästarsås lösvikt | Såser & Röror | 30 | 21 |
| D | KK-008 | Remouladsås | Såser & Röror | 30 | 21 |
| D | KK-008-1HG | Remouladsås 1hg | Såser & Röror | 30 | 21 |
| D | KK-008-1KG | Remouladsås 1kg | Såser & Röror | 30 | 21 |
| D | KK-008-2HG | Remouladsås 2hg | Såser & Röror | 30 | 21 |
| D | KK-008-3HG | Remouladsås 3hg | Såser & Röror | 30 | 21 |
| D | KK-008-4KG | Remouladsås 4kg hink | Såser & Röror | 30 | 21 |
| D | KK-008-5HG | Remouladsås 5hg | Såser & Röror | 30 | 21 |
| D | KK-008-LOS | Remouladsås lösvikt | Såser & Röror | 30 | 21 |
| D | KK-010 | Bjarnesås | Såser & Röror | 30 | 21 |
| D | KK-010-1HG | Bjarnesås 1hg | Såser & Röror | 30 | 21 |
| D | KK-010-1KG | Bjarnesås 1kg | Såser & Röror | 30 | 21 |
| D | KK-010-2HG | Bjarnesås 2hg | Såser & Röror | 30 | 21 |
| D | KK-010-3HG | Bjarnesås 3hg | Såser & Röror | 30 | 21 |
| D | KK-010-4KG | Bjarnesås 4kg hink | Såser & Röror | 30 | 21 |
| D | KK-010-5HG | Bjarnesås 5hg | Såser & Röror | 30 | 21 |
| D | KK-010-LOS | Bjarnesås lösvikt | Såser & Röror | 30 | 21 |
| D | KK-037 | Örtsås | Såser & Röror | 30 | 21 |
| D | KK-037-1HG | Örtsås 1hg | Såser & Röror | 30 | 21 |
| D | KK-037-1KG | Örtsås 1kg | Såser & Röror | 30 | 21 |
| D | KK-037-2HG | Örtsås 2hg | Såser & Röror | 30 | 21 |
| D | KK-037-3HG | Örtsås 3hg | Såser & Röror | 30 | 21 |
| D | KK-037-4KG | Örtsås 4kg hink | Såser & Röror | 30 | 21 |
| D | KK-037-5HG | Örtsås 5hg | Såser & Röror | 30 | 21 |
| D | KK-037-LOS | Örtsås lösvikt | Såser & Röror | 30 | 21 |
| D | KK-039-1KG | Rhode Island 1kg | Såser & Röror | 30 | 21 |
| D | KK-039-3HG | Rhode Island 3hg | Såser & Röror | 30 | 21 |
| D | KK-042-1KG | Vitlökssås 1kg | Såser & Röror | 30 | 21 |
| D | KK-042-3HG | Vitlökssås 3hg | Såser & Röror | 30 | 21 |
| B | KK-043 | Sillsallad (inaktiv) | Såser & Röror | 14 | 4 |
| B | KK-043-1HG | Sillsallad 1hg (inaktiv) | Såser & Röror | 14 | 4 |
| B | KK-043-1KG | Sillsallad 1kg (inaktiv) | Såser & Röror | 14 | 4 |
| B | KK-043-2HG | Sillsallad 2hg (inaktiv) | Såser & Röror | 14 | 4 |
| B | KK-043-3HG | Sillsallad 3hg (inaktiv) | Såser & Röror | 14 | 4 |
| B | KK-043-4KG | Sillsallad 4kg hink (inaktiv) | Såser & Röror | 14 | 4 |
| B | KK-043-5HG | Sillsallad 5hg (inaktiv) | Såser & Röror | 14 | 4 |
| B | KK-043-LOS | Sillsallad lösvikt (inaktiv) | Såser & Röror | 14 | 4 |
| C | KK-012-2HG | Löksill 2hg burk | Sillar | 30 | 21 |
| C | KK-012-3HG | Löksill 3hg burk | Sillar | 30 | 21 |
| C | KK-013-2HG | Senapssill 2hg burk | Sillar | 30 | 21 |
| C | KK-013-3HG | Senapssill 3hg burk | Sillar | 30 | 21 |
| C | KK-014-2HG | Torslandasill 2hg burk | Sillar | 30 | 21 |
| C | KK-014-3HG | Torslandasill 3hg burk | Sillar | 30 | 21 |
| C | KK-015-2HG | Smögensill 2hg burk | Sillar | 30 | 21 |
| C | KK-015-3HG | Smögensill 3hg burk | Sillar | 30 | 21 |
| C | KK-016-2HG | Branteviksill 2hg burk | Sillar | 30 | 21 |
| C | KK-016-3HG | Branteviksill 3hg burk | Sillar | 30 | 21 |
| C | SI-003-2HG | Specialsill 2hg burk | Sillar | 30 | 21 |
| C | SI-003-3HG | Specialsill 3hg burk | Sillar | 30 | 21 |
| C | SI-004 | Västerbottensill | Sillar | 30 | 21 |
| C | SI-004-1HG | Västerbottensill 1hg | Sillar | 30 | 21 |
| C | SI-004-2HG | Västerbottensill 2hg | Sillar | 30 | 21 |
| C | SI-004-4KG | Västerbottensill 4kg hink | Sillar | 30 | 21 |
| C | SI-004-5HG | Västerbottensill 5hg | Sillar | 30 | 21 |
| C | SI-004-LOS | Västerbottensill lösvikt | Sillar | 30 | 21 |
| C | SI-005-2HG | Svartvinbärssill 2hg burk | Sillar | 30 | 21 |
| C | SI-005-3HG | Svartvinbärssill 3hg burk | Sillar | 30 | 21 |
| C | SI-011-2HG | Kräftmarinerad sill 2hg burk | Sillar | 30 | 21 |
| C | SI-011-3HG | Kräftmarinerad sill 3hg burk | Sillar | 30 | 21 |
| A | FS-007-K-L | Kokta Krabbklor L | Skaldjur | 9 | 4 |
| A | FS-007-K-M | Kokta Krabbklor M | Skaldjur | 9 | 4 |
| A | FS-007-K-S | Kokta Krabbklor S | Skaldjur | 9 | 4 |
| A | FS-007-K-XL | Kokta Krabbklor XL | Skaldjur | 9 | 4 |
| A | FS-010-KA | Kokt Amerikansk Hummer | Skaldjur | 9 | 4 |
| A | FS-010-KD | Kokt Dansk Hummer | Skaldjur | 9 | 4 |
| A | FS-010-KN | Kokt Norsk Hummer | Skaldjur | 9 | 4 |
| A | FS-010-KS | Kokt Svensk Hummer | Skaldjur | 9 | 4 |
| A | HAVS-001-K-L | Kokta Havskräftor 6-10 L | Skaldjur | 9 | 4 |
| A | HAVS-001-K-L-ST | Kokta Havskräftor 6-10 L (styck) | Skaldjur | 9 | 4 |
| A | HAVS-001-K-M | Kokta Havskräftor 11-15 M | Skaldjur | 9 | 4 |
| A | HAVS-001-K-M-ST | Kokta Havskräftor 11-15 M (styck) | Skaldjur | 9 | 4 |
| A | HAVS-001-K-S | Kokta Havskräftor 16-20 S | Skaldjur | 9 | 4 |
| A | HAVS-001-K-S-ST | Kokta Havskräftor 16-20 S (styck) | Skaldjur | 9 | 4 |
| A | HAVS-001-K-XL | Kokta Havskräftor 1-5 XL | Skaldjur | 9 | 4 |
| A | HAVS-001-K-XL-ST | Kokta Havskräftor 1-5 XL (styck) | Skaldjur | 9 | 4 |
| A | SK-002-K | Krondillskokta Signalkräftor | Skaldjur | 9 | 4 |
| A | SK-002-K-JUM | Kokta Signalkräftor Jumbo | Skaldjur | 9 | 4 |
| A | SK-002-K-JUM-ST | Krondillskokta Signalkräftor Jumbo styck | Skaldjur | 9 | 4 |
| A | SK-002-K-STD | Kokta Signalkräftor Standard | Skaldjur | 9 | 4 |
| A | SK-002-K-STD-ST | Krondillskokta Signalkräftor Standard styck | Skaldjur | 9 | 4 |

## Inte ändrat, och varför

### Stängda frågor (besked Baldvin 2026-12-11)

| Artikel/SKU | Namn | Tid | Besked |
|---|---|---|---|
| FS-007 | Krabbklor (8kg) | 9 | Står kvar på 9 dagar, ägarbeslut. |
| FS-010 | Hummer (10st) | 9 | Står kvar på 9 dagar, ägarbeslut. |
| KK-017 | Matjessillfilé | 30 | Inköpt vara som packas om, följer tillverkarens datum. Ingår inte i C. |
| KK-018 | Stekt inlagd strömming | 30 | Inköpt vara som packas om, följer tillverkarens datum. Ingår inte i C. |
| KK-004 | Hetsås | 30 | Inköpt vara som packas om, följer tillverkarens datum. Ingår inte i D. |

### Leverantörsvara eller utanför regeln

- Sill: SI-023, SI-024, SI-025, SI-028 Klädesholmen glasburk (240 d). SI-032 (4 st) Matjessillfiléer, leverantör Klädesholmen Seafood (30 d). SI-020 (6 st) och SI-021 (7 st) Havets Skafferi (30 d). SI-001 (4 st) Saltsillfiléer, Inköp (30 d).
- Såser: KK-009 och KK-011 (14 st) har redan 21 d. Kategorin Såser, Röror & Sylt (SAS-*) är inköpta märkesvaror utan hållbarhet i ERP.
- Röror: FAR-013 Skagenröra Rydbergs (inköpt, Färdigmat).
- Skaldjur: råa skaldjur (3, 4, 5, 6 d), handskalade räkor FS-009, FS-009-45KG och FS-009-HINK (leverantörens datum) och ostron FS-013 (10 d), frysta och kokta frysta varor (365 d, bland annat FS-010-KOT Hummerkött kokt och SK-024-BEN-K), FS-008-NOR (saknar tid).
- label_article_edits på fisk (FS-021-FIL-PRE, FS-027-KOT, FS-031-FIL-PRE, FS-045-FIL-BAS, FS-047-FIL-LYX, TOR-001-FIL-PRE, TOR-001-RYG) och VK-001.
- Hållbarhet efter öppnande (`hbOppen`, `shelf_life_open_days`) är oförändrad överallt.
- Inaktiva produkter är inte ändrade, utom Sillsallad KK-043 (8 st, inaktiva) som beställningen nämner.

## Kontroll

- Test: `src/test/tillfalligHallbarhet.test.ts` läser etikettverktyget och visar att varje familj under A till D har högst taket, även med en sparad rättning på 9 eller 30 dagar.
- Databaskontroll (ska ge 0 rader):

```sql
select sku, shelf_life_days from products
where active and ((sku like 'FS-007-K-%' or sku ~ '^FS-010-K[ADNS]$' or sku like 'HAVS-001-K-%' or sku like 'SK-002-K%' or sku ~ '^KK-00[23]' or sku like 'KK-043%') and shelf_life_days > 4
   or (sku ~ '^KK-01[2-6]-' or sku ~ '^SI-0(03|04|05|11)' or sku ~ '^KK-0(05|06|07|08|09|10|11|37|39|42)') and shelf_life_days > 21);
select article_id, data->>'hb' from label_article_edits
where article_id in ('FS-007-K-HEL','FS-007-K-XL','FS-007-K-L','FS-007-K-M','FS-007-K-S','HAVS-001-K-STJ') and (data->>'hb')::int > 4;
```

## Regel E (besked Baldvin 2026-12-11)

Handskalade räkor som packas om på lösvikt: högst 4 dagar tills provsvar finns.

| Ställe | SKU | Namn | Före | Efter |
|---|---|---|---|---|
| products (körning `b360c915-0297-430f-b0b2-b3a58d517d33`) | FS-009-LOS | Handskalade räkor lösvikt | 10 | 4 |
| HB_TAK i etikettregistret | FS-009-LOS | | inget tak | 4 |

Registret har ingen egen artikel FS-009-LOS, så inget hb-värde ändrades där. Inga label_article_edits finns för FS-009*. FS-009, FS-009-45KG och FS-009-HINK har leverantörens datum och är oförändrade (10 d).
Antal regel E: products 1, tak 1, register 0, label_article_edits 0.
