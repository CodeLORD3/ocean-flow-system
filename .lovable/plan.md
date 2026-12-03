# Mejl när HACCP-journaler eller bilagor läggs till eller ändras

## Vad som byggs
- När en fil i **Journaler och bilagor** på HACCP-sidan läggs till, byts ut eller tas bort skickas ett mejl till samma mottagare som får e-postrapporterna.
- Mejlet går från samma mejlkonto som rapportmejlen redan använder.
- Mejlet visar butik (t.ex. Amhult), filnamn, vad som hände (tillagd, ändrad eller borttagen) och tid i svensk tid. Det innehåller ingen fil och ingen länk utanför appen, bara en hänvisning till HACCP-sidan.
- Flera ändringar inom samma kontroll samlas i ett och samma mejl. Samma ändring mejlas aldrig två gånger.
- Är mottagarlistan tom eller mejlkontot inte inställt skickas inget. Försöket loggas.

## Hur ändringar upptäcks
Filerna kan läggas in på flera sätt, inte bara via appen. Därför jämför en kontroll en gång i timmen (24 körningar per dygn) filerna med en sparad förteckning och mejlar bara när något skiljer sig. Den första körningen sparar bara nuläget, så inget mejl skickas om befintliga filer.

## Tekniskt
- Ny tabell `haccp_dokument_logg` (store_id, filnamn, storlek/etag, senast ändrad, borttagen_at, notifierad_at). GRANT till service_role, RLS på, admins får läsa.
- Security definer-funktion `haccp_dokument_lista()` i public som läser `storage.objects` för bucket `haccp-dokument` (endast service_role får köra den).
- Ny edge-funktion `haccp-doc-notify`: kontrollen för schemalagda anrop (`authenticateCronRequest`), diff mot loggen, ett samlat mejl via `report-email`:s SMTP-kod (flyttas till `_shared/smtp.ts`, och `report-email` importerar därifrån) med mottagare från `report_email_settings.recipients`, sedan uppdatering av loggen.
- Hanterat schema med `supabase--create_http_schedule`, `0 * * * *`.
- AGENTS.md: regel om notisflödet.
