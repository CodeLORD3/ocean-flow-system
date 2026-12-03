# Svarspaket HACCP-skrivbordskontroll – Fiskskaldjur Amhult (senast 9 december 2026)

## Vad som tas fram
1. **Följebrev (PDF)** till inspektören. Det beskriver hur ni arbetar, steg för steg: mottagning, förvaring kylt/fryst, kokning, nedkylning, packning och märkning, utleverans/export samt rengöring. Till varje steg anges var det dokumenteras (appen eller papper) och vem som ansvarar.
2. **CCP-tabell (PDF + Excel)**: för varje styrpunkt fara, gränsvärde, övervakning (hur, hur ofta, vem), korrigerande åtgärd, verifiering och journal. Gränsvärdena hämtas från er HACCP-plan. Fram till dess används de värden som redan gäller i systemet: kokt skaldjur högst +4 °C, nedkylning 300–320 minuter, mottagningstemperaturer per varugrupp. Det som är antaget markeras.
3. **Flödesschema** för produktionen med CCP:erna utmärkta.
4. **Bilageregister**: numrerad lista över allt som skickas och vad varje bilaga visar.
5. **Åtgärdsplan för öppna punkter**: Anticimex-avvikelserna, de saknade provsvaren, analyserna från 2025 och tiden innan kok- och nedkylningsjournalerna finns digitalt, med ansvarig och datum (lämnas tomt för er att fylla i).
6. **Utdrag ur avvikelseloggen** i appen: Amhult från 3 november till i dag, med datum, avvikelse, åtgärd och status.
7. **Utkast till bekräftelsemejl** och ett **följemejl** till paketet.

## Bilagor som redan finns och följer med
Provtagningsplan och provlogg (SGS, Gamvik, provtagningen 7 december), spårbarhetsbilagan, HACCP-journalen 3 nov–2 dec, etiketter med innehållsförteckning, norovirusrapporterna och mejlöversikten (för internt bruk, skickas inte).

## Vad jag behöver från dig (det som saknas markeras tills det kommer)
- HACCP-planen (bilaga 01 från Gmail) och Anticimex egenkontrollprogram och faroanalyser.
- Kok- och nedkylningsjournaler för november, om de finns på papper.
- Utbildningsintyg, skadedjursavtal, termometerkalibrering och signerade städjournaler, om de finns.

Inga uppgifter hittas på. Saknas något står det "Saknas – eftersänds senast …" i registret.

## Leverans
- `Svar_HACCP_Amhult_2026-12-09.zip` i Files, med filerna numrerade enligt registret.
- Följebrevet, CCP-tabellen och åtgärdsplanen läggs också på HACCP-sidan under Journaler och bilagor.

## Tekniskt
- PDF med reportlab och DejaVu, som kontrolleras visuellt via pdftoppm. Excel med openpyxl.
- Avvikelserna läses från `deviations` för Amhult (store_id 1426d0bb-…). Ingen data ändras.
