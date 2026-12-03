# Rätta: Spara produkt ska inte ta bort allergenbekräftelsen

## Problem (bekräftat i koden)
I produktdialogen för Sillar och Såser, Röror & Sylt kan man bekräfta allergener i rutan för innehållsförteckning. Den sparar "allergener kontrollerade". Trycker man sedan på dialogens vanliga Spara skrivs det gamla värdet ("ej kontrollerade") tillbaka. Produkten blir då ofullständig igen i Produktkomplettering, på HACCP-sidan och i etikettpaketet.

## Åtgärd
1. När innehållsrutan sparar uppdateras dialogens eget formulär med att allergenerna är kontrollerade och när, så att Spara skickar samma värde.
2. Dialogens Spara får aldrig nollställa en bekräftelse som redan finns på produkten; bara ändring av allergenerna i dialogen kan göra det, som i dag.
3. Kontrollera i appen: bekräfta i rutan, tryck Spara, öppna igen – bekräftelsen ska finnas kvar och produkten inte stå som ofullständig.
4. Markera övervakningsfelet som åtgärdat.

## Tekniskt
- `src/pages/Products.tsx`: inline `DeclarationEditor` `onSaved` sätter även `form.allergens_checked` (via callback-argument eller omhämtning av raden). `handleSave` bevarar `allergens_checked` från senast sparade rad om allergenerna inte ändrats.
- `DeclarationEditor.tsx`: `onSaved` skickar med `confirmed`-flaggan.
- Ingen databasändring. Redan påverkade produkter: kontrollera med en läsfråga om några tappat bekräftelsen efter inline-sparning; rapporteras, ändras inte utan godkännande.
