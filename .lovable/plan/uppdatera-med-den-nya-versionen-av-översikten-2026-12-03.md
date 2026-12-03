# Uppdatera med den nya versionen av översikten

Den nya filen är en utökad version av översikten. Det nya är framför allt Gamviks 44 norovirusrapporter (43 lästa, alla utan påvisat norovirus, och vecka 45 2026 oläslig), veckor utan testmejl och en avvikande datering för vecka 41 2025. Övrigt är oförändrat.

## Ändringar
1. **HACCP-sidan (Amhult):** översikts-PDF:en byts mot den nya versionen, med samma filnamn. Notismejlet går ut som "Ändrad".
2. **Provtagningsloggen (Bilaga 4):**
   - En rad per Gamvik-rapport (provtaget, analys klar, lot, rapportnummer från IAGE, norovirus GI/GII ej påvisat), med leverantören SARL Sanchez Guy som provtagare. Raden för 25 feb 2026 finns redan och dubbleras inte.
   - Rapporten utan nummer (1 okt 2026) får "Rapportnummer saknas".
   - Mejlet 3 nov 2026 (V.45) markeras som "Kontrolleras för hand".
   - Vecka 41 2025 får en anteckning om att provtagning 6 aug och analys 3–6 okt inte stämmer ihop.
3. **Fliken Saknas:** lägg till V.45-rapporten och veckorna utan testmejl (v49 2025–v2 2026; 2026 v4, 13–14, 20–22, 24–31, 33–35), med en anteckning om att det kan bero på att ni inte köpte ostron de veckorna.
4. **Kontrollpaketet för Amhult** byggs om med de nya filerna.

## Tekniskt
- PDF:en skapas på nytt från markdown med reportlab, med tabeller. Den skrivs över i `haccp-dokument/1426d0bb-…/` och sparas i Files.
- Excel redigeras med openpyxl, och raderna sorteras in efter datum före de befintliga SGS-raderna.
- Appens data och ärendelista påverkas inte.
