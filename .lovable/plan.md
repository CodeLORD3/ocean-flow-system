# Översikten över HACCP-, Anticimex-, SGS- och Gamvikmejlen

## 1. Granskning (levereras i svaret, inget ändras)
Kort lista med luckor och sådant att göra, sorterat efter brådska, bland annat:
- Kvarnpiren Dnr 2026-22548: firmatecknarens bekräftelse saknas och märkningen är ofullständig (nytt besök aviserat).
- Stockholm 2026-12910: mallraden "vecka XX" om kylen, bekräftelsen av tre produkter (16 okt) och fakturaadressen.
- Ålsten 2026-17102: två avvikelser kvar till nästa ordinarie kontroll.
- Göteborg 2026-20202: bilaga 4 och rapport 26167203 saknades i redovisningen.
- Provmängd: redovisningen säger 25 g, men SGS analyserade 12–17 g.
- Saknade provsvar: det första isprovet 15 april och hållbarhetstestet på laxbiff. Analyser från 2025 saknas.
- Anticimex-avvikelser från 15 april, varav fyra öppna sedan 2021–2025. Besök 7 december, provtagningsomgång nov/dec.
- Avtalet med Anticimex finns inte som fil, bara offerten för Ekerö från 2023 nämns.

## 2. På HACCP-sidan
- Översikten sparas som PDF under **Journaler och bilagor** för Amhult (ASCII-filnamn). Den nya mejlnotisen skickas då automatiskt.

## 3. Kontrollpaketet för Amhult
- Provtagningsloggen (Bilaga 4): lägg till SGS-anmärkningen om provmängd, de saknade provsvaren, Anticimex rapportnummer 85878167 och 69688250, ATP-resultaten från 15 april och nästa omgång (7 december). Uppgiften att provtagningen gjordes av Anticimex Matsäkerhet ersätts med belägget från mejlen.
- Ny flik **Ärenden och avvikelser** med myndighetsärenden (Göteborg/Amhult och Kvarnpiren) och Anticimex-avvikelser med datum och status.
- `Kontrollpaket_Amhult.zip` byggs om. Avtal/rapport-PDF:er läggs till först när du laddar upp dem.

## 4. Ärendelista i appen
Sidan Myndighetsärenden finns redan men är tom. Inget nytt byggs, listan fylls i:
- Ett ärende per diarienummer med myndighet, bolag, butik, beslutsdatum, krav, åtgärd, deadline och status (öppen, åtgärdad, skickad eller avslutad), enligt översikten. Göteborg 2026-20202 och Stockholm 2026-12910 blir avslutade (utan brist), Kvarnpiren 2026-22548 och Ålsten 2026-17102 blir öppna.
- Anticimex-avvikelserna från 15 april läggs som öppna ärenden med myndighet "Anticimex (revision)" kopplade till Amhult, eftersom sidan redan har den statusfunktionen.
- Ansvarig lämnas tom.

## Tekniskt
- Data in i `authority_cases` (insert, ingen schemaändring). Butik och bolag mappas mot `stores`/`legal_entities` (Amhult och Kvarnpiren → FSAB, Franzéngatan och Ålsten → DE No.1).
- PDF skapas med reportlab och laddas upp till `haccp-dokument/<amhult-id>/Oversikt_HACCP_Anticimex_SGS_Gamvik_2026-12-03.pdf`.
- Excel redigeras med openpyxl, zip byggs om i /tmp och kopieras sedan till /mnt/documents.
