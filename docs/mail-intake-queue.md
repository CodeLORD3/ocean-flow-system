# Mejlinloppets attestkö

Vid misslyckad attest av faktura, kreditnota eller följesedel sparas dokumentets status som `behover_atgard` och felorsaken i det befintliga fältet `reject_reason`. När sparningen bekräftats lämnar dokumentet Väntar på attest och nästa dokument visas. Felmeddelandet visas också i toasten Kunde inte attestera. Om statusen inte kan sparas visas det felet och dokumentet lämnas kvar, så att ingen ändring uppfattas som sparad utan bekräftelse.

Behöver åtgärd visar dessa dokument ovanför `mail_intake_failures`. Flikens räknare summerar båda grupperna. Varje dokument visar typ, filnamn, leverantör, dokumentnummer och felorsak. Öppna filen använder samma signerade filåtkomst som attestkön.

Skicka till attest igen återställer endast `status` till `utkast` och `reject_reason` till null. Avvisa använder en gemensam dialog med orsak, Avbryt och Avvisa på båda flikarna. Inga webbläsardialoger används.

`supplierDocumentsForView` delar filtren för vyerna: endast `utkast` med `parse_status='tolkad'` och annan typ än påminnelse visas i attestkön, medan `behover_atgard` visas i åtgärdslistan. Statuskolumnen är fri text utan check constraint, så ingen migration krävs. Tolkning, attestfunktioner, partimatchning och befintliga behörigheter är oförändrade.

Riktade tester finns i `src/test/supplierDocumentQueue.test.tsx`. De provar filter, fel för alla tre dokumenttyper, fakturans prisattest, nästa dokument, återföring, avvisning från båda vyerna och nekad statusuppdatering. Proven använder isolerade dokument och skriver inte till den riktiga databasen.