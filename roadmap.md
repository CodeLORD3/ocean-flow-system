# Roadmap

## Kundbeställningar på grossistpacksedel
- [x] Återanvänd aktiv kundorderläsning och kundblock för samma butik och desired_delivery_date i förhandsvisning, utskrift, PDF och samlad utskrift. Läsfel stoppar utskrift. Ingen data eller åtkomst ändrad.
- [x] Verklig Eriksbergsorder 1aee53a3, 22 december: 3 kundorder, 4 kundrader, 1 oförändrad grossistrad. Anonymiserat underlag och PDF kontrollerade.
- [x] 42 riktade tester och produktionsbuild godkända, senaste automatiska typkontroll build OK. Granskningens allergifält rättat och testat.
- [ ] Inloggad kontroll: beställarens konto är inte tillgängligt.

## Produktkoppling för fem bekräftade inköp
- [x] Åtta nödvändiga produktvarianter skapade enligt befintliga mallar. 34 nya kopplingar, två förpackningsrättningar, 11 Savolax-artiklar och sex artalias. Befintlig laxfilé med skinn och torskrom återanvända. 21/21, 32/32, 9/9, 5/5 och 8/8 varurader kopplade. Dokumenterat i docs/inkop-produktkoppling-2026-12-13.md.
- [x] Returbackens hela originalrad (9 st) bevarad bland avvisade rader med orsak Emballage, ingen vara. 0 returbacksrader kvar bland varor. Delad attest avvisar emballage automatiskt vid framtida attest.
- [x] 76 riktade tester godkända, automatisk byggkontroll OK och morgonrutinen driftsatt. Slutlig skrivskyddad preview med schemaläggarens autentisering HTTP 200: alla fem under bokfor, 0 hinder, 0 hoppade. Alla fem fortfarande Godkänd och posted_at null efter kontrollen. Ingen bokföring, provdata eller publicering. Separat manuell typkontroll/build inte tillåten i miljön.

## Självgående inköp: arkivering och återförsök
- [x] Arkiveraren behåller obokförda inköp, utom Fel, Avvisad och Inga produkter hittades. Datumvillkor och redan arkiverade rader bevarade. Aktivt schema 00:01 UTC verifierat via schemalistan, oförändrat.
- [x] Morgonrutinens gemensamma steg för daily/run/preview läser Klar och Godkänd, endast obokförda och oarkiverade. Godkänd uppdaterar inte status eller total_amount; samma hoppa-över-regel och befintliga hinderloggning. Bokföringsfunktionen kodläst: sätter posted_at men inte status eller summa. Manuellt bekräftande, återupptagande och arkivvisning i Inköpsrapportering kodlästa och lämnade orörda.
- [x] 31 tester godkända, inklusive faktisk kod för arkiveringsfilter och bokföringssteg, automatisk byggkontroll OK. Båda funktionerna driftsatta. Arkiveringsfilter accepterat vid skrivskyddad databasläsning (0 kandidater), preview HTTP 200 (5 rapporter med hinder). Inga rapporter arkiverade eller bokförda under kontrollen.

## Fast Inköpslager för morgonrutinen
- [x] Morgonrutinen använder alltid beslutade Inköpslager. Delad INKOPSLAGER_ID, kontroll av existens, aktiv status och lagertyp för daily, run och preview. Klientens inkopslagerId kodläst och orörd enligt beställningen. Bokföringens interna funktion kodläst: använder mottaget p_location_id för stock_movements.
- [x] 18 riktade tester och automatisk byggkontroll godkända, driftsatt. Verkligt lager finns, är aktivt och av typen inkopslager. Skrivskyddad preview HTTP 200: 1 dokument att attestera, 4 rapporter med befintliga bokföringshinder. Ingen skarp körning eller bokföring gjord.

## Morgonrutinens resursfel 13 december
- [x] Loggen bekräftar CPU Time exceeded. Explicit produkturval, dokumentvis läsning, begränsad nyckelcache och avståndsberäkning. Samma 68 verkliga rader lokalt: 1108 ms före, 295 ms efter.
- [x] Återstartbar attest med skydd för rapporter med rader. Tom UL178646 borttagen, 0 avvisade rader kvar. Körningen 15:23 markerad avbruten. Nya skrivkörningar stänger tidigare pågående rader äldre än 20 minuter.
- [x] Hel/rensad likställs, filé/skalad/kokt skiljs. Unika förädlade Savolax-namn matchas före rå lax sortering. 27 tidigare okopplade rader uppdaterade. Slutantal: 8/21, 22/32, 5/10, 2/5. Tvetydiga eller saknade produktvarianter lämnas okopplade.
- [x] 57 riktade tester och automatisk byggkontroll godkända, funktionen driftsatt. Inga provrader skapade, ingen bokföring körd.
- [x] Det tidigare hindret för lagerval löst på separat beställning, skrivskyddad preview svarar 200. Full skarp omkörning har inte beställts eller utförts.

## HACCP temperaturregistrering, beställd 11 december
- [x] Gemensam teckentolkning, fryspunktens formatkrav och kontrollfråga i dagsjournalen och Egenkontroll. Mottagning har plus som förval och valbart minus. Gränser hämtas från control_points utan schemaändring.
- [x] Enhetstester för tecken, format, gränsvärden och båda kontrollpunktsvyerna, med helt simulerat sparande. Avskilt mobilprov i 390 × 844 av dagsjournal, Egenkontroll och mottagning: knapp, tolkad text, felmeddelande, Rätta och kontrollfråga. Inga slutliga sparaknappstryck i webbläsaren, 0 skrivförsök, 0 sidfel. Ingen riktig inloggad butiksjournal provad.
- [x] Automatisk typkontroll och build OK. Separata manuella kommandon har inte körts eftersom miljön förbjuder dem. Inga provvärden, historiska ändringar, schemaändringar eller publicering.
- [x] Regeln gäller alla kontrollpunktsregistreringar: HaccpRegistration och FoodSafety är de två anroparna av useRegisterMeasurement, som behåller befintlig sparväg. Dagsjournalens rad saknar gränser och hämtar dem nu separat med befintlig läsrätt. Kodlästa signeringsflöden i Haccp/HaccpSectionCard/useHaccpDay samt grade_control_record lämnade oförändrade. Utlastning, isvattentest, kokning och nedkylning är separata mätningar, inte kontrollpunktsregistreringar.

## Kopiera dagens följesedlar
- [x] Datumval med svensk dag och kopieringsknapp överst i Inköpsrapportering. Läsning sker med befintlig åtkomst och sidindelning, även för arkiverade rapporter på valt rapportdatum. Endast dokumentfält exporteras, saknade kolli och partier märks SAKNAS. Reservdialog med markerbar text vid nekad urklippsåtkomst. Ingen data eller annan webbplats ändras.
- [x] Tio riktade tester av text, Stockholms dygnsgräns, fullständig hämtning, valt datum, kopiering och nekad urklippsåtkomst. Avskilt mobilprov 390 × 844 med testuppgifter: knapp inom skärmen och reservdialog med markerad text, kolli och alla partier. Automatisk byggkontroll OK.
- [ ] Inloggad sidkontroll: testkontot når inte Inköpsrapportering och beställarens konto kan inte erhållas. Ingen behörighet ändrad för kontrollen.

## Mejlinloppets attestkö
- [x] Misslyckad attest flyttar dokument till behover_atgard och sparar felet i reject_reason. Nästa utkast visas direkt efter bekräftad sparning. Behöver åtgärd visar dokument före mejlfel, inkluderar dem i räknaren och erbjuder filöppning, nytt attestförsök och avvisning.
- [x] Gemensam avvisningsdialog med orsak på båda flikarna. Tolkning, attestfunktioner, matchning och behörigheter lämnas orörda. Status är fri text, ingen migration behövs.
- [x] Tolv tester godkända: nio kötester och tre befintliga rapporttester. Filter, nästa dokument efter fel för faktura/kreditnota/följesedel, fakturans prisattest, återföring, avvisningsdialog på båda flikarna och nekad statusuppdatering provade med isolerade data. Automatisk byggstatus OK. Dokumenterat i docs/mail-intake-queue.md, inga riktiga dokument eller behörigheter ändrade.
- [ ] Inloggad webbläsarkontroll av Mejlinloppet: beställarens appkonto kunde inte erhållas. Ingen åtkomst utökad för provet.

## HR-mottagare
- [x] HR-lista med Caisa. Sex HR-uppgifter skapas via hr_notify som mottagarspecifika in_app-notiser med namn och neutral text. absence_approved/absence_rejected behåller anställd som mottagare. Nattjobbets hr_daily_checks, skaparen hr_notify, sms/e-postjobbet hr-notify, klockans useHrNotifications/HrNotificationCenter och AppLayouts gemensamma dator/mobilklocka kodgranskade. Äldre HR-uppgifter i extern kö skickas inte heller längre av hr-notify (driftsatt).
- [x] Eriks angivna kopia markerad läst, en oläst kopia skapad till Caisa och verifierad. Caisas kopia lästes därefter under arbetet, den lässtatusen lämnades orörd. Åtta klienttester och databasprov av sex HR-uppgifter, två anställdbeslut, dubbletter, två mottagare och separat lässtatus godkända. Caisas läsning/läsmarkering provad under authenticated med befintlig RLS och återställd. Noll provnotiser kvar. Befintliga behörigheter oförändrade. Automatisk byggstatus OK. Webbläsarinloggning som Caisa kunde inte erhållas, full separat manuell typkontroll är inte tillåten i miljön.

## HR-klockans egna notiser
- [x] Läsning och läsmarkering begränsade till inloggad mottagare eller egna employee_id, med kontoavgränsad cache och felmeddelande även vid tyst utebliven uppdatering. Sex riktade tester godkända och byggstatus OK. Caisas aktuella urval: 0 egna in_app-notiser, 0 olästa; den rapporterade notisen är orörd. Klockans dator/mobilplacering, notisöppning, massmarkering, my_employee_ids, hr_notify och sms/e-postjobbet kodgranskade. Inloggad kontroll som Caisa kunde inte genomföras eftersom godkännande inte var tillgängligt. Inga policyer eller notisposter ändrade.

## Egna pass i alla butiker
- [x] Mina pass, anställds Personalhub och kalender delar läsning av egna publicerade pass utan butiksfilter; personliga passnotiser undantas från aktiv butik. Dagens kollegor följer redan dagens schemabutik. Inga behörigheter eller pass ändrade.
- [x] Butiksnamn på varje eget pass och separat lista utanför butiksväljaren i StaffSchedule.
- [x] Sju tester godkända. Edvins data: 11 Amhult + 4 Särö till 21 december, aktuellt hela december 11 + 7. Avskilda dator/mobilprov av Mina pass (veckobyte), egna pass utanför Särö och kalenderns Amhultspass godkända utan sidscroll, byggstatus OK. Edvins inloggning kunde inte användas eftersom godkännande inte var tillgängligt.

## Etapp S3
- [x] Originalkopplade returer via payments.reference, idempotenta REFUND-händelser och chargebacks utan ny lagerrörelse; rollbackprov godkända.
- [x] HTTP 200, 398 verkliga utbetalningsposter / 35 163,63 CHF / 719,90 CHF avgift; omkörning 398→398, profilkort verifierat.
- [x] Historiskt listpris och −3077 för DE-001 vid 350 mot 380,77; listpris ingen flagga, dag/kassör/granskning och Zollikon Ingen prislista.
- [x] Återställningsprov A–C, inloggad mobil/dator, 83 Vitest + 39 Deno-prov, dokumentation och städning. Partimotrörelsen provades med tydligt simulerat underlag eftersom verkliga Sale-rader saknar lot_id.

## S4b komplettering
- [ ] Full projekt-typkontroll: blockerad av miljöns förbud mot manuell typkontroll; sparade checks saknar typresultat. Automatisk byggstatus godkänd.
- [x] Aktuell säljarvy 2–5 december: 221 kvitton/22 308,12 CHF; nytt SALE-rollbackprov 221→222→221; personalrollprov 0 rader/403 vid ändring.
- [x] Driftsatt bearbetning och members-uppslag; live-kassörstrigger verifierad. Eriksbergs members kräver behörighet, 0 uppdaterade (nyckel saknas).
- [x] Femraders 47-kolumns avstämningsprov: 3 stämmer, 2 utanför kassasortimentet. Syntetisk fixtur behållen; verklig snapshot fortsatt 163 rader.
- [x] Dokumenterade bevis, 77 klienttester + 39 Deno-prov godkända och prov städade; git-statistik redovisas vid leverans.

## Begärd kontroll S1g och Etapp S4b
- [x] Kör Butikspris på riktigt: 0 publicerade, 428 hoppade, 67 stopp, kategori_ej_kassa 2. Verklig sparad 163-raders SumUp-fil gav 163 stämmer och outside_pos_count 0.
- [x] Positivt outside_pos_count enligt godkänt alternativ i S4b-kompletteringen: syntetisk 47-kolumns femradersfil gav 2. Ingen verklig äldre 703-radersfil hittades.
- [x] S4b: kassörsregister, skyddade kopplings-/bakåtkopplingsfunktioner och registrering vid sale.
- [x] S4b: profilpanel, rollskyddad säljarvy och CSV med produktdetaljer.
- [x] S4b: 221 verkliga köp/22 308,12 CHF, koppla 0→221→0 och delad kassa återställd; rollprov och två rollback-prov passerade; 72 tester och build OK. Teståtkomst/personpost städade, 0 testhändelser/transaktioner kvar.
- [ ] S4b full separat TypeScript-kontroll: manuellt kommando förbjudet i miljön, ingen verifierad exit 0.

## Butikspris S1b
- [x] Gemensam kostnads-/momsberäkning, slutavrundning, stoppregler och kategori-TG; inga TG-rader seedade.
- [x] Adminpanel, atomisk publicering via pos_publish_prices med historik/logg, avstängd 05:10-körning id 66; skipped och false verifierat.
- [x] 430 förslag: nytt 348/ändring 15/oförändrat 0/stopp 67/saknar kostnad 0; dagspris 21/reservpris 408/rek_butik 1. Tio exempel, 34 tester, inloggad panel och 390/1280 px. Exakt Hel Kolja Svensk 1→149 kr publicerad 15:06:50 Stockholm med historik/logg; Eriksbergs CSV 700 rader. Avsedd rad behålls, teståtkomst borttagen.
- [ ] Full TypeScript-kontroll: manuellt körning är förbjuden i miljön, begränsningen redovisad i docs/butikspris-dagspris.md.
- [x] Ingen katalogrättning för provet: vald ny rad ersätter en utesluten platshållare, så S1 kan räkna 700 utan ändring av SumUp-koden.

## SumUp S1 katalog
- [x] Profilbaserad paginerad katalog, aktuell CSV-mall och uteslutningslista utan prisändringar.
- [x] SKU-avstämning med moms/enhet, profilspecifik historik och additiva räknare.
- [x] Verklig Eriksberg-export 699/82 kg/524 streckkod, moms 689×6 % och 10×25 %, uteslutna 0/612/49; Zollikon 0 utan fel. Sjuradersprov mot sex verkliga artiklar: 3 stämmer, 1 pris/enhet/okänd/utan SKU/saknad, 0 moms. Full panelreferens ger korrekt 694 saknade. 17 tester, inloggad export/återläsning/testkoppling och 360/390/430/1280 px utan sidöverhäng; dokumenterat i SumUp-dokumentationen.
- [ ] Separat full TypeScript-kontroll: manuellt körning är förbjuden i miljön; automatiskt bygge OK, begränsningen uttryckligen rapporterad.

## Öppen efterstämpling
- [x] Valfritt Ut, Stämpla in med förvald redigerbar orsak och passerad schemastart/annars nu; ingen ny rast utan Ut.
- [x] 33 riktade tester och rollback-prov: endast In, obligatorisk orsak, staff_shifts öppet/slutet, normal klock-Ut ger +3 h × 160 kr = 480 kr först när passet avslutas och i nästa period; inga provposter kvar. Isolerad vy 360/390/430/1280 px: person från listan, redigerbar orsak, In, pågår, senare Ut, inga sidöverhäng.
- [ ] Full kontroll som Caisa och via hennes riktiga stämpelklocka: kontoåtkomst/godkännande är inte tillgängligt; isolerad vy och verklig databassynkning verifierade.

## Efterstämplingar: egen toppflik
- [x] Direkt toppflik efter Personal med ikon och kort namn; samma namn och placering efter Personal i mobilmenyn, oförändrad tillåtelselista.
- [x] Åtta navigationstester och isolerat flikprov 360/390/430/1280 px: direktlänk utan dropdown eller sidscroll; sidrubriken behåller hela namnet. Riktig Caisa-inloggning fortsatt ej tillgänglig.

## Efterstämplingar: person först
- [x] Alla aktiva personer läses paginerat utan butiksfilter, personens månad/dagar och saknade stämplingar/avvikelser.
- [x] Samlade listor sorterade på namn; arbetsplats automatiskt från vald dag, litet ändringsfält via befintligt append-only-flöde.
- [x] 32 riktade tester och isolerat person → dag → rätta → återläsning-prov på 360/390/430/1280 px; inga affärsdataändringar.
- [ ] Full kontroll inloggad som Caisa: inloggningsgodkännande är inte tillgängligt; ingen åtkomst utökad för prov.

## Registrera efterstämplingar
- [x] Egen tillåtelselisteskyddad sida och huvudmeny på dator/mobil; alla Rätta-knappar leder dit.
- [x] Dagens tre listor, rättningsvy och underflikar för ändringslogg/efterjusteringar; befintliga skrivregler bevaras.
- [x] 23 riktade tester och isolerad vykontroll 360/390/430/1280 px: förval, återläsning, underflikar och ingen sidscroll.
- [ ] Full kontroll av sida/mobilmeny inloggad som Caisa: inloggningsgodkännande är inte tillgängligt; inga behörigheter ändrade för provet.

## Obligatorisk orsak i Rätta tider
- [x] Kräv minst tre tecken eller ett förslag före Spara; serverkontroll av alla Caisas skrivvägar.
- [x] Orsak i stämpling, logg och efterjusteringens anteckning; återställningsprov godkänt för alla skrivvägar, 16 riktade tester och isolerade vyprov 360/390/430/1280 px. Inloggning som Caisa fortsatt ej tillgänglig.

## Caisa: en gemensam vy för tidrättning
- [x] Person och dag, tidslinje, In/Ut/Rast, snabbval, obligatorisk orsak och en Spara-knapp med sammanfattning.
- [x] Samma vy från Personalhub/meny, Tider, personens tider och listornas enda Rätta-knapp; äldre dialoger borttagna.
- [x] Atomiskt append-only-sparande via befintlig löneförhandsvisning och ändringslogg; oförändrad tillåtelselista, extra skydd mot inaktuell dag.
- [x] 27 riktade tester; rollback-prov +3 h × 160 kr = 480 kr, en logg och nästa lönerad, samt In-rättning/rast/Ingen rast. Inga provposter kvar.
- [x] Isolerad vykontroll 360/390/430/1280 px: ett Spara, ingen extra dialog, återläsning och ingen sidscroll. Inte ett prov med Caisas inloggning.
- [ ] Full sidkontroll som Caisa: kontoåtkomst/godkännande är inte tillgängligt; ingen behörighet ändrad för att testa.

## Caisa: efterjustering och ändringslogg
- [x] Timavlönade: beräkning mot verifierat löneunderlag, förhandsvisning och bekräftelse; avvikande underlag stoppas utan gissning.
- [x] Beloppsrad på nästa öppna lön; originalperiod lämnas orörd och raden bevaras vid omräkning.
- [x] Tillåtelselisteskyddad ändringslogg på Tider och personkort.
- [x] Rollback-prov: 09–12 = +3 h × 160 kr = 480 kr, bekräftelse/åtkomst, logg och nästa-period-rad; inga provposter kvar. 352 tester godkända, 3 befintliga fel, 11 överhoppade, en oläsbar testfil; ingen publicering.
- [ ] Fortnox/PAXml-export: väntar på bekräftad beloppslöneart för EFTERJUSTERING; inget nummer gissas.
- [ ] Månadslön, Personalkollen-perioder och avvikande basunderlag: behöver verifierat ursprungligt dagligt utbetalningsunderlag; automatisk värdering stoppas tills det finns.
- [ ] Sidkontroll som Caisa: inloggningsgodkännande är inte tillgängligt i denna körning.

## Interna lösviktsetiketter
- [x] En rad per produktfamilj, lösvikt eller huvudprodukt, tom manuell gramvikt utan produktändringar.
- [x] Ta bort utkastmärkning och deklarationsspärrar; behåll intern kontroll i Innehållsdeklaration.
- [x] 28 tester passerade; inloggad kontroll med tillfälligt testkonto visar unik Senapssill/Hovmästarsås, tom vikt, ren förhandsvisning och utskrift med/utan ingredienser; teståtkomst borttagen. Fysisk skrivare inte provad.

## Innehållsdeklaration
- [x] Produktfält, säker ändringslogg och arv utan överskrivning.
- [x] Importera nio matchade recept (tio produktrader) och komplettera utan att ta bort befintliga allergener.
- [ ] Fyra recept väntar på artikelnummer: Hummersoppa, Vitvinssås, Sandefjordssås och Hummersås; inga matchande egna produkter finns.
- [x] Produktvy, direktredigering, kategoriräkning och CSV-förhandsgranskning; CSV-test med tre rader bevarade en och importerade två.
- [x] Etikettkoppling och PDF-testetikett; senare ändrad till intern etikett utan utkastmärkning eller deklarationsspärr. Fysisk skrivare ej tillgänglig.
- [x] 33 tester passerade (sex mot verklig databas), inloggad produkt-/etikettvy, arv, ändringslogg och utskriftsspärr verifierade med tillfälligt testkonto; teståtkomst borttagen.

- [x] Etiketter: exakt HTML-kopia (97 883 byte), fem nya tabeller, isolerad värdsida och fyra sidregistreringar; sju tester samt inloggad laddning, sparande och återställning verifierade. Fysisk Brother-utskrift ej provad.

- [x] HACCP H1 tillägg: sex timmars nedkylning, gränsprov och dokumenterade utfall

- [x] HACCP H1: tillägg och behörigheter, nio avsnitt, signering och historik
- [x] HACCP H1: journalvy, registrering, inställningar och navigation
- [x] HACCP H1: dagsrapportspärr och dagens avslut
- [x] HACCP H1: körda databasprov, inloggade vyprov och leveransbevis


- [x] Förenkla kollegiekortet till dagens egna publicerade pass för alla roller; nästa pass, utfällningar och nya chefskort borttagna; 6 enhetstester passerade.
- [x] Granskat StaffSchedule, Mina pass, schemaplanering, Granska lön/löneberäkning och Personalhub; StaffSchedule läser kollegiepass direkt, originalpolicyn återställd exakt och verifierad i databasen; inga pass ändrade.
- [ ] Visuell kontroll med riktig personalinloggning: inget konto för beställaren, tillfällig testinloggning godkändes inte; serverintegrationstester utan testinloggning är inte körda.

- [x] Fyll saknade personaluppgifter från Fortnox (skattetyp, tabell, födelsedatum)
- [x] Räkna om attest för pass ändrade efter senaste beräkning
- [x] Schemaändring räknar om attest automatiskt (utökad tid kräver attest)
- [x] Ta bort fasta starttider (Maebel Hassen, Robin Elzerqvist) och räkna om attest + lön november
- [x] Färre menyer i Personal & Schema (17 → 10 menyval, sammanslagna sidor får vyväljare)
- [ ] Väntar på svar: lönekonflikter mot Fortnox, anställda som saknas i Fortnox, månadslön Tim/Tristan, 66 inaktiva i Fortnox
- [x] Timlistor Zollikon v2: Idas för långa pass enligt Leonies utstämpling, Leonies enligt Idas (lördag 16:30)

## Mobil Schema & Personal
- [x] Veckovyer: sju dagar lodrätt, fäst veckoväxlare, passkort och passdialoger.
- [x] Personalhub, tidrapport, instämpling och personallistor: läsbarhet och tryckytor utan sidledsöverhäng.
- [x] Tester och mobilkontroll 375×812 / 390×844; inga pass- eller behörighetsändringar.

## Etiketter: kokt krabba
- [x] Lägg till Kokt krabba och kontrollera krabbklor i samma kokta lista, mall och Brother-utskrift.
- [x] Testa Cancer pagurus, ändringsbart dagens kokdatum och bäst före +4 dagar; visa testetikett och mobil/datorlista.

## HACCP omgång 1
- [x] Två veckokontroller, veckogenomgång och butikens ansvarig/ersättare.
- [x] Termometerregister, isvattentest och lag per kokt sats.
- [x] Temperatur vid utlastning i orderflöden samt dagsjournal; äldre skickade order ger inte Saknas bakåt.
- [x] Regelprov med återställning, inloggad kontroll för Mensur/Maebel/Meja, termometerflöde och mobilkontroll; 30 berörda tester passerade. Hela sviten: 323 godkända, tre fel i orörda tester och en testfil som inte kunde laddas, 11 överhoppade. Ej publicerat.

- [x] Omgång 3 HACCP: etiketter från parti, testmarkering, efterregistrerad temperatur (sidkontroll inloggad ej gjord)
- [x] Chef/admin stämplar UT åt personal som glömt (Personalhub + Tider)

## SumUp etapp S2
- [x] Sales API: HTTP 200, 221 sökträffar/hämtade/köade, 0 fel; omkörning 0 nya och 221 duplikat.
- [x] Atomisk SALE-bearbetning: 221 kvitton, 51 rörelser, 592 okopplade. Avstämning 74 kvitton och 5 070,96 CHF båda sidor, 0 diff. Två aktiva autentiserade jobb.
- [x] SumUp-status, SKU-koppling och ej lagerförd; 29 tester och rollback-prov godkända; dokumenterade verkliga exempel.
- [ ] Full inloggad SumUp-sidkontroll: inget appkonto matchar beställaren; inga rättigheter utökade. Separat TS-kontroll ej manuellt körd (automatiskt bygge utan fel).

## SumUp S2b Sverige
- [x] Profilnycklar, butikstidszon, SEK/moms/betalsätt/dricks och testläge samt inaktiv Eriksberg-pilot.
- [x] Adminpanel, Nimpos-bekräftelse och status per profil; inloggat testkonto 390/1280 px verifierade nyckeltest och formulär.
- [x] 39 Deno-tester och rollback-prov; verklig poll HTTP 200 (0 nya/fel), saknad pilotnyckel, admin-torrkörning och dagsrapport 1326,98/24 + 4841,22/56, 5 dec 5070,96/74; två jobb oförändrade; bevis i docs/sumup-integration.md.
- [ ] Separat full projekt-TypeScript-kontroll: manuellt körning tillåts inte i denna miljö; automatiskt bygge visar build OK, inte ett verifierat fullständigt typecheck-resultat.

## Följesedelsutskrift med privat original
- [x] Utskrift och förhandsvisning använder rapportavgränsad dokumenttjänst med befintlig RLS och fem minuters signerad URL. Inga bucketpolicyer eller rapportdata ändras. Fel visas i fliken och i inköpsrapporteringen.
- [x] Tjänsten driftsatt. GFA-original hämtat via testkonto: HTTP 200, 380786 byte, PDF-header och tre sidor. Konto utan rapportåtkomst fick 403. Testbehörighet borttagen. Utskriftens dokumentram öppnades i webbläsaren, men full inköpsrapportvy och Caisas inloggning kunde inte verifieras. Automatisk byggstatus OK.

- [ ] HACCP efterregistrering (2026-12-11): byggt, väntar på Baldvins granskning och publicering. Kontroll i 390x844 inloggad återstår.

## Etiketter: QL-800 62 mm och hela ordern
- [x] Skrivare per dator (Brother QL-800, 62 × 100 mm) som bara sparas i webbläsaren.
- [x] Hela ordern i en körning från grossistens orderkort och packsedel (`/etiketter?order=<id>`).
- [ ] Baldvin provar utskriften på QL-800 med DK-22205 innan publicering.

## Jul: etiketter hela ordern
- [x] Jul direkt under Översikt i båda menyerna. Sidåtkomst och flikregistrering som Etiketter, orderläsning med befintlig företagsavgränsad RLS, datorns befintliga skrivarval. Inga dataändringar.
- [x] 35 riktade tester godkända och automatiskt bygge OK. Avskilt prov av riktiga sidan med simulerade svar i 390 × 844 och 1280 × 900: sortering, båda skrivarna, etikettlänk, tomt och fel, ingen sidscroll. Inloggad orderläsning ej verifierad eftersom utkastet saknar konton och inga dataändringar beställts. Ingen publicering.

## Grossistens packsedlar per kategori
- [x] Gemensam svensk kategori- och namnsortering med Övrigt sist, mellanrubriker i packsedel, följesedel, PDF, samlad packutskrift och grossistens totallista. Skärmens orderdetalj använder samma sortering och visar radantal.
- [x] Tio riktade tester och automatisk byggkontroll godkända. Amhults verkliga order 066dc01b, 11 rader och fyra kategorier, verifierad på skärm, i utskriftsfönster och i nedladdad PDF via avskilt läsprov. Ingen dataändring. Inloggad ordervy kunde inte kontrolleras eftersom beställarens konto saknas. Oberoende granskning rättade kategorinormalisering i totallistan.

## Kundbeställningar live: Kvar och testjämförelse
- [x] Kvar summeras per rad, Packat och TotalOrderedView oförändrade. Hjälptext för oskickad butikorder.
- [x] 21/21 riktade tester, automatisk typkontroll build OK och produktionsbuild godkända. Hela sviten: 822 godkända, 3 fel, 11 överhoppade. Alla tre fel och oläsbara storeMap.test.ts reproducerade på b4ecc523 (bac0a83^), separat källkopia med samma beroenden. Inga gamla tester rättade, inget publicerat.


## Mobilstämpling utan publicerat pass
- [x] Position väljer närmaste giltiga plats inom radien, annars platsfri reserv. Passdagar och listed_only oförändrade.
- [x] 22/22 tester, full typkontroll 0 fel och produktionsbuild godkänd. Mobilkortets position och nekad platsåtkomst testade med simulerade svar. Oberoende granskning: 0 kritiska, 0 allvarliga fel.
- [x] clock-punch driftsatt, skrivfritt anrop utan inloggning: HTTP 401 och korrekt CORS. Frontendpublicering begärd. Ingen riktig Meja-stämpling provad, beställarens inloggning kunde inte erhållas. Inga provrader skapade.
