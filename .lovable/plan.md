# Full TypeScript-kontroll och rättning av katalogfiler

## Steg
1. Kör projektets fulla typkontroll med kommandot som package.json anger (annars `tsc -b --noEmit`, max 300 s, i bakgrunden så att förhandsvisningen inte påverkas).
2. Spara hela utskriften och visa de sista 15 raderna ordagrant i rapporten.
3. Sortera felen per fil:
   - Fel i katalogfilerna (`src/lib/sumupCatalog.ts`, dess test, `src/hooks/useSumupCatalog.ts`, `src/components/poslive/SumupCatalogPanel.tsx`): rättas, utan ändrad funktion.
   - Fel i alla andra filer: listas med fil och antal, ändras inte.
4. Kör om typkontrollen och katalogtesterna efter rättning och visa att katalogfilerna är felfria.
5. Visa `git diff --stat` som bevis på att bara katalogfilerna ändrats, och committa.

## Rapport (kort, svenska)
- Kommando, utfall, sista 15 raderna.
- Rättade fel i katalogfilerna.
- Lista över kvarvarande fel i andra filer (orörda).
- Om kontrollen inte går att slutföra (t.ex. tidsgräns): det sägs rakt ut, inga påhittade resultat.
