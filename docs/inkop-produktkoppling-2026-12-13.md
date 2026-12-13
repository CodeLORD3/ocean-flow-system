# Produktkoppling för fem inköpsrapporter

Baldvins beställning 13 december 2026. Ingen bokföring, rapportstatus, rapporttotal eller befintligt pris ändrat.

## Nya produkter

| SKU | Namn | Enhet | Hållbarhet |
| :--- | :--- | :--- | ---: |
| FS-001-1 | Räka 1 | kg | 4 dagar |
| FS-010-RS-KG | Rå Svensk Hummer kg | kg | 3 dagar |
| FS-008-1-KG | Krabba 1 kg | kg | 4 dagar |
| RÖ-020-GLA-KG | Lax Hulda nuggets Hulda Glace Savolax kg | kg | 21 dagar |
| RÖ-020-CV-KG | Lax Hulda nuggets Chili/Vitlök Savolax kg | kg | 21 dagar |
| RÖ-020-COG-KG | Lax Hulda nuggets Cognac Savolax kg | kg | 21 dagar |
| FS-020-SKI-KG | Kallrökt lax skivad Savolax kg | kg | 21 dagar |
| FS-020-SKI-500G | Kallrökt lax skivad 500g Savolax | st | 21 dagar |

Kategori, art, ursprung och övriga relevanta egenskaper kopierade från motsvarande befintlig produkt. Inga priser eller saldon tilldelade. Produktregistret har inget separat momsfält, kategori och befintlig momslogik bevarade. Räka, krabba och vitling har inget sorteringsregister. Räka 1 anger dokumentets sortering men inte obestyrkt kokning. 500 g-varianten har både weight_per_piece och nominal_weight_kg 0,5. Den befintliga 150 g-produkten är orörd. Nuggets köps per dokumentets faktiska kg, ingen lådvikt har gissats.

Laxfilé med skinn (LAX-001-FIL-MSK) och Torskrom färsk (TOR-001-ROM) finns redan och återanvänds. Huldabitar använder befintlig 2,5 kg-variant (KK-033-25KG).

## Rapportkopplingar

| Rapport | Nya kopplingar | Förpackningsrättningar | Kopplade varurader efteråt |
| :--- | ---: | ---: | ---: |
| GFA 27 november | 13 (12 Räka 1, 1 Hummer) | 0 | 21 av 21 |
| GFA 1 december | 10 (3 Räka 1, 2 Hummer, 2 Krabba 1, Havskatt, Vitling 3, Torsk Fiskägg) | 0 | 32 av 32 |
| UL177838 | 4 (laxfilé, Huldabitar, Glace, Chili/Vitlök) | 1 (skivad lax till kg) | 9 av 9 |
| UL178642 | 3 (laxfilé, Huldabitar, Glace) | 0 | 5 av 5 |
| UL178646 | 4 (laxfilé, Chili/Vitlök, Cognac, Glace) | 1 (500 g till 500 g-produkt) | 8 av 8 |

34 nya kopplingar och två förpackningsrättningar. GFA använder match_method latin_alias, Savolax supplier_article. Övriga tidigare kopplingar lämnade orörda.

## Registrerade Savolax-artiklar

| Artikelnummer | SKU |
| :--- | :--- |
| 2000030 | LAX-001-FIL-MSK |
| 505050 | RÖ-016 |
| 505051 | FS-020-SKI-KG |
| 505052 | RÖ-017 |
| 505053 | KK-022-SKI |
| 505132 | FS-020-SKI-500G |
| 505150 | RÖ-019 |
| 1000041 | KK-033-25KG |
| 505154 | RÖ-020-COG-KG |
| 505155 | RÖ-020-CV-KG |
| 505161 | RÖ-020-GLA-KG |

Artalias i species_latin_aliases: Räka 1 till Pandalus borealis, Krabba 1 till Cancer pagurus, Hummer till Homarus gammarus, Vitling 3 till Merlangius merlangus, Havskatt till Anarhichas lupus, Torsk Fiskägg till Gadus morhua. Aliasval kräver enhet och form. GFA:s Havskatt och Vitling 3 väljer uttryckligen hel svensk variant enligt beställningen. Emballage sparas i purchase_report_rejected_lines vid attest, aldrig som varurad.

## Returback och preview

UL177838 artikel 191004 var registrerad som 9 st, inte kg. Hela ursprungsraden bevarad i purchase_report_rejected_lines med orsak Emballage, ingen vara och borttagen från purchase_report_lines. Rapportens godkända totalsumma oförändrad.

Skrivskyddad action preview med schemaläggarens autentisering gav HTTP 200. Alla fem rapporter fanns under bokfor: 18, 28, 18, 10 och 16 planerade partier. ej_bokforbara och hoppade var tomma. posted_at var fortfarande null för samtliga fem efter kontrollen. Ingen skarp körning, provdata eller publicering.