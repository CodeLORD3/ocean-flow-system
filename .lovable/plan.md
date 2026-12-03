# Kontrollpaket för Amhult, byggt som Stockholmspaketet

## Det som finns sedan tidigare
- Bilaga 4, provtagningsplan enligt 2073/2005 (v2): 12 provpunkter från Anticimex-programmet samt en provtagningslogg. Från SGS finns bara ostronprovet, analyser efter april 2026 saknas.
- Bilaga om spårbarhet (v8, 18 sep 2026): kedjan i fem steg, från inleverans till faktura med parti på varje kilo, skriven för livsmedelskontrollen.
- Systemets fullständiga dokumentation (16 aug 2026).
- HACCP-dagsjournalen i appen, med mottagning, kokning, nedkylning, signering och låsta dagar.
- HACCP-filen för Amhult 3 nov–2 dec med riktiga uppgifter, där det som saknas står som Saknas.

## Det som byggs (bara filer, appen ändras inte)
1. **Bilaga 4 för Amhult**: samma provtagningsplan, anpassad efter vad Amhult tillverkar (kokta skaldjur, sill, röror, pajer, patéer) och med nedkylningskravet 300–320 minuter. Loggen visar faktiska prov och markerar saknade SGS-rapporter som Saknas.
2. **Spårbarhetsbilaga för Amhult**: samma upplägg som v8, med Amhult som anläggning och ett riktigt exempel från perioden (följesedel, parti, butiksorder).
3. **Samlad mapp**: den riktiga HACCP-filen, båda bilagorna, etikettpaketet och en innehållsförteckning. Övningsfilen hålls utanför, eftersom den inte får visas som en riktig journal.

## Regler
- Inga påhittade mätvärden, prov eller signaturer i de riktiga dokumenten.
- Det som saknas listas på ett eget blad med vad som behövs och vem som tar fram det.

## Tekniskt
Bygg om Excel med openpyxl och PDF på samma sätt som v8. Uppgifterna hämtas från lots, stock_movements, purchases och shop_orders, bara genom läsning. Allt sparas i Files som v1 och grupperas i en samling som heter "HACCP Amhult".
