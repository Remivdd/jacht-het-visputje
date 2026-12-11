# Voortgang

| Mijlpaal | Status | Opmerking |
|---|---|---|
| Spec en plan | klaar voor nalezing | `requirements.md`, `flow.md`, ADR 0001 en 0002, analyse |
| 0. App terug aan de praat | klaar | Samen met mijlpaal 3, zonder de database tijdelijk open te zetten. Werkt weer sinds 08/12/2026, met aanmelden. |
| 1. Opsplitsen | klaar, online sinds 08/12/2026 | Zie hieronder |
| 2. Robuust | klaar, online sinds 08/12/2026 | Zie hieronder |
| Veiligheidscontrole 1 en 2 | klaar | Geen kwetsbaarheden; één klein punt in `firebase.json` opgelost |
| 3. Beveiliging | klaar, online sinds 08/12/2026 | Zie hieronder, en de stappen in de README |
| Veiligheidscontrole 3 | klaar | Geen kwetsbaarheden; twee kleine verstevigingen |
| 7. Traques en tellingen tonen | klaar, online sinds 09/12/2026 | Zie hieronder |
| 8. Tellingen per datum | klaar, online sinds 09/12/2026 | Zie hieronder |
| Veiligheidscontrole 8 | klaar | Geen kwetsbaarheden; één kleine aanpassing |
| 9. Afdrukken naar pdf | klaar, te reviewen | Zie hieronder. Geen nieuwe databaseregels nodig |
| Veiligheidscontrole 9 | klaar | Geen kwetsbaarheden |
| 10. Traques per dag | klaar, te reviewen; **regels plakken door Remi** | Zie hieronder. Eerst de regels, dan samenvoegen |
| 4. Gegevens veilig | niet gestart | Na 7 tot 9, op vraag van Remi |
| 5. Offline app | niet gestart | |
| 6. Open punten | niet gestart | |

## Mijlpaal 1: opsplitsen

**Wat er veranderde**

- `index.html` (530 KB) is opgesplitst in `css/`, 20 kleine modules in `js/` en `data/world.json`. De pagina zelf is nu 8 KB.
- Doctype, taal en tekenset bovenaan de pagina. Zonder doctype draaide de browser in een oude compatibiliteitsmodus.
- Lettertypes komen mee met de app in plaats van van Google Fonts (werkt offline, GDPR).
- Twee schermteksten zonder gedachtestreepjes.
- Unit tests (`npm test`, 15 tests) en CI met GitHub Actions.
- Browsertest met een nep-database (`tests/e2e/`), die nooit aan de echte gegevens komt.
- `firebase.json` en `.firebaserc` voor Firebase Hosting, README met de stappen.

**Hoe gecontroleerd**

- De browsertest liep op de oude en de nieuwe versie: dezelfde 11 schrijfacties naar de database, en 17 van de 19 schermen pixel per pixel gelijk. De 2 andere verschillen ook tussen twee ritten van de oude versie: luchtfoto's die nog laden.
- Na het doctype: het tekstvak in het veldpaneel staat 4 px lager, verder niets.
- Firebase-hostingemulator: de juiste bestanden en cache-instellingen. Met de upload-filter van Firebase zelf nagekeken dat alleen de 81 app-bestanden online gaan, niet `.git`, de docs of de tests.

**Eerst nakijken door een mens**

- `firebase.json`: welke bestanden online gaan en hoe lang de browser ze bewaart.
- De app eens openen na het uitrollen op Firebase Hosting, op een iPhone en een Android-toestel.

**Nieuwe bevindingen** (in de analyse als M5, M6, L6, L7, L8; opgenomen in mijlpaal 2)

- Een pin bewerken werkt niet: het venster sluit meteen.
- Op een gsm bedekt het veldpaneel de slotjesknop.

## Mijlpaal 2: robuust

**Wat er veranderde**

- Verbindingsstatus rechtsboven: verbonden, versturen, offline, niet verstuurd, geen toegang. Een tik geeft uitleg (SYN-03).
- Firestore bewaart een kopie van de gegevens op het toestel. Zonder bereik blijven tellingen, pinnen en tekeningen zichtbaar, en wijzigingen gaan door zodra er weer bereik is (SYN-02, gegevens).
- Opslaan wacht niet meer op de server. Weigert de server iets, dan komt er altijd een melding, met "geen toegang" als de regels de oorzaak zijn. Pinnen en tekeningen faalden vroeger stil.
- Tellingen gaan als optelling naar de database: twee jagers op hetzelfde veld verliezen niets meer (CNT-04).
- De kaart springt niet meer terug als het toetsenbord opent of het toestel draait (MAP-06).
- Pin bewerken werkt (M5). Ontgrendelen kan vanuit het veldpaneel (M6). Tekenbalk op een gsm compacter (L6). Typen in de beschrijving verliest geen tekens meer (L7). Afstanden met een komma (L8). Tekst van gebruikers komt als tekst in de pagina, niet als HTML (L3).
- Firebase-bibliotheek van 10.13.0 naar 13.4.0. Een test bewaakt dat de app en de tests dezelfde versie gebruiken, CI kijkt na of die versie op het CDN staat.

**Hoe gecontroleerd**

- 27 unit tests, waaronder de verbindingsstatus, de telstap en het behoud van de kaartpositie.
- De browsertest in drie standen, elk zonder problemen: nep-database (20 stappen), nep-database die alles weigert (zoals de echte nu), en de echte Firebase-bibliotheek 13.4.0 tegen de Firestore-emulator (21 stappen). In die laatste valt de verbinding weg midden in een telling: het getal gaat omhoog, de status toont "Niet verstuurd", en na het herstel van de verbinding staat de telling in de database.
- De echte database is niet aangeraakt.

**Eerst nakijken door een mens**

- De status en de meldingen op een echte gsm, ook met vliegtuigmodus aan en uit.
- Na mijlpaal 0 (regels aangepast) moet de status "Verbonden" tonen. Zolang de regels alles weigeren, toont ze "Geen toegang".

**Bekende grenzen**

- Verlagen twee jagers op exact hetzelfde moment dezelfde telling van 1, dan staat er -1 in de database. Het scherm toont 0 en de volgende tik zet het recht.
- De app zelf en de luchtfoto's werken nog niet zonder bereik als de pagina opnieuw geladen wordt. Dat is mijlpaal 5 (service worker).
- De kopie op het toestel staat in de browser (IndexedDB). Op een gedeeld toestel kan een volgende gebruiker de laatst gekende gegevens zien, net zoals in de app zelf.

## Veiligheidscontrole na mijlpaal 2 (08/12/2026)

Geen kwetsbaarheden met ernst hoog of middel. Nagekeken: waar gegevens uit de database in de pagina komen (overal als tekst), de emulator-parameter (alleen op localhost), CI (alleen leesrechten, geen geheimen, acties vastgepind), de Firebase-configuratie. Eén klein punt opgelost: een uitrol vanuit de repo-map had `firestore-debug.log` (met lokale netwerkinstellingen) en `package-lock.json` online gezet.

## Mijlpaal 3: beveiliging

**Wat er veranderde**

- `firestore.rules`: de database staat standaard dicht. Alleen leden lezen; elk lid schrijft notities; een bewerker ook tellingen, pinnen en tekeningen; alleen de beheerder beheert leden. De regels controleren ook de vorm (gekende velden, tellingen als geheel getal vanaf 0, pintypes, punten van tekeningen, kleuren) en dat elke wijziging de aangemelde gebruiker vermeldt.
- Aanmelden met e-mail en wachtwoord, één account per jager. "Wachtwoord vergeten?" stuurt een mail. Je blijft aangemeld op het toestel.
- Accountknop (waar het slotje stond) met naam, rol en afmelden. Afmelden wist de gegevens op het toestel.
- Het slotje met code is weg. Knoppen die een rol niet mag gebruiken, zijn verborgen; een lid ziet bij de telling waarom.
- Een account zonder lidmaatschap, of een database die weigert, geeft een duidelijke melding in plaats van een lege kaart.
- Back-upknop voor de beheerder in het accountpaneel (DAT-02, naar voren gehaald uit mijlpaal 4). Leest alle gegevens rechtstreeks van de server, ook de leden. Een computer downloadt het bestand, een gsm biedt het aan om te delen, bijvoorbeeld naar Google Drive. Zonder verbinding zegt de app dat, in plaats van een onvolledige back-up te bewaren.
- `scripts/export-data.mjs`: dezelfde back-up vanaf een computer (alleen lezen).

**Hoe gecontroleerd**

- 16 regeltests tegen de Firestore-emulator (`npm run test:rules`), ook in CI: niemand zonder account, account zonder lidmaatschap, lid, bewerker, beheerder, ongeldige gegevens, wie-schreef-wat, oudere documenten.
- 37 unit tests.
- De browsertest in drie standen zonder problemen. Tegen de emulators (25 stappen) met de echte Firebase-bibliotheek, de Auth-emulator en de echte regels: aanmelden met fout wachtwoord, als bewerker alles doen, offline tellen, afmelden, als lid (alleen kijken en notities), als beheerder een back-up maken (zonder verbinding, als download en via delen op een gsm), als account zonder lidmaatschap. De test controleert eerst dat de emulator de regels echt toepast, en daarna of de back-up alles bevat.
- Het exportscript tegen de emulators: zonder account weigeren de regels, als beheerder komt alles erin.
- De echte database is niet aangeraakt; de regels zijn niet uitgerold.

**Eerst nakijken door een mens**

- `firestore.rules`: klopt wie wat mag?
- De stappen in de README, "Aanmelden en databaseregels in gebruik nemen". Nieuwe volgorde: aanmelden aanzetten, je eigen account en `members`, de regels plakken in de console, de nieuwe app online, dan de back-up met de knop. Mijlpaal 0 (de database tijdelijk open) is daarmee niet meer nodig.
- De back-upknop op een gsm: komt Google Drive voor in het deelmenu? Op Android delen sommige versies geen JSON-bestanden; dan downloadt de app het bestand.
- Aanmelden op een iPhone met de app op het beginscherm.

**Keuzes en grenzen**

- AUTH-03 tot AUTH-05 zijn gebouwd volgens het voorstel in ADR 0002 (stopconditie: eenvoudigste veilige optie). Kijken zonder account kan dus niet meer.
- Een bewerker kan pinnen en tekeningen nog definitief verwijderen, tot de prullenbak er is (mijlpaal 4).
- De melding bij twee gelijktijdige verlagingen is alleen in de regeltests getest, niet in de browser.
- Leden beheren gebeurt voorlopig in de Firebase-console.

## Veiligheidscontrole na mijlpaal 3 (08/12/2026)

Geen kwetsbaarheden met ernst hoog of middel. Nagekeken, met proefaanvallen tegen de emulator: een lid of bewerker die zichzelf beheerder maakt (ook via samenvoegen, een lijst als rol of een batch), een lid dat tellingen wijzigt (optellen, overschrijven, velden wissen), schrijven onder de naam van iemand anders, ongeldige document-ID's, subcollecties, en een account zonder lidmaatschap. Alles werd geweigerd. Ook nagekeken: aanmelden en afmelden, het exportscript (wachtwoord niet zichtbaar of gelogd), wat online gaat, CI.

Opgelost:

- De emulator-parameter voor tests aanvaardt nu alleen een emulator op dezelfde computer. Een gemaakte link naar een lokaal draaiende app kon anders een wachtwoord naar een andere machine sturen.
- In de README staat nu dat je zelf registreren uitzet in Firebase (stap 1). De regels maakten zo'n account al onschadelijk, maar zo bestaat het niet eens.

Bewust zo gelaten, voor later:

- `updatedAt` en `createdAt` zet het toestel, niet de server. Wie lid is, kan dus een andere tijd invullen; de naam (`updatedBy`) kan niet vervalst worden. Kan in mijlpaal 4 met de servertijd, wanneer de app toont wie wat wanneer deed.
- Een beheerder kan een andere beheerder verwijderen; alleen zichzelf niet.
- Afmelden terwijl de app nog in een ander tabblad open staat, laat de kopie op het toestel staan tot ook daar afgemeld is (stond al bij mijlpaal 2).

## Mijlpaal 7: traques en tellingen tonen (09/12/2026)

**Wat er veranderde**

- Traquenummers (TRQ-01 tot TRQ-04). In het veldpaneel geeft een bewerker een veld een nummer van 1 tot 99, of maakt het vak leeg. Velden met hetzelfde nummer vormen één traque: rand en lichte vulling in de kleur van de traque, en het nummer één keer in een rondje op het grootste veld. Kleuren in volgorde van de pijlen: 1 rood, 2 blauw, 3 groen, 4 geel, dan opnieuw. Tekenen vanuit het veldpaneel kiest de kleur van de traque. Een lid ziet het nummer maar kan het niet wijzigen.
- Tellingen staan niet meer standaard op de kaart (CNT-03). De knop "Tellingen" naast de legende opent een overzicht met per telling de regio, het aantal velden en de totalen per soort. Een telling aantikken toont ze op de kaart, nog eens tikken verbergt ze. Voorlopig is er één telling: de huidige, zonder datum.
- Op de kaart staat naast elk aantal een klein haasje, patrijsje of fazantje. De drie silhouetten zijn opnieuw getekend, zodat ze klein herkenbaar zijn.
- `firestore.rules`: het veld `traque` mag erbij, alleen voor bewerkers en de beheerder, alleen 1 tot 99 of leeg.
- Opgelost: de kaart kon een stuk verschuiven als de browser een knop of tekstvak in beeld schoof, waarna elke tik naast de bedoelde plaats viel. In de browsertest tikte een pijl zo op de knoppen van de jachtgebieden.
- De namen van de jachtgebieden zonder gedachtestreepje.

**Hoe gecontroleerd**

- 44 unit tests (nieuw: traquenummers en kleuren, totalen en regio van een telling) en 18 regeltests (nieuw: traquenummers geven en weghalen, wie dat mag).
- De browsertest in drie standen zonder problemen; tegen de emulators met de echte regels 28 stappen. Nieuw: een ongeldig nummer wordt geweigerd, traque 2 is blauw, het nummer staat één keer per traque, tekenen start in de traquekleur, een lid kan het nummer niet wijzigen, geen tellingen op de kaart tot je er een kiest, het overzicht toont de totalen, het haasje staat naast het aantal hazen.

**Eerst nakijken door een mens**

- Eerst de nieuwe regels plakken en publiceren, dan pas samenvoegen. Anders weigert de database het traquenummer.
- Op een gsm: zijn de nummers, kleuren en diertjes goed leesbaar in het veld?

**Aangepast na de eerste test van Remi (09/12/2026)**

- Geen vulling meer. Eén lijn rond de hele traque, ongeveer 6 m buiten de perceelsgrenzen en op elke zoom even dik. Velden die tegen elkaar liggen, krijgen samen één lijn; de grenzen ertussen zijn dun en zacht. Getekend als de velden verbreed met een SVG-lijn, met een masker dat het binnenste wegsnijdt, zonder extra bibliotheek.
- Daarna op vraag van Remi fijner en subtieler: de lijn is 2 px in plaats van 3 en iets doorzichtig, en de grenzen tussen de velden zijn nog zachter.

**Keuzes** (stopconditie: eenvoudigste veilige optie)

- Een traque is een groep velden met hetzelfde nummer; de kleur volgt uit het nummer en wordt niet apart bewaard.
- Traquenummers geven mag elke bewerker, net als tellen en tekenen.
- Welke telling op de kaart staat, onthoudt de app niet: na het herladen staat er geen.

## Mijlpaal 8: tellingen per datum (09/12/2026)

**Wat er veranderde**

- Een telling starten met een naam en een datum, standaard vandaag (CNT-05). Het veldpaneel telt voortaan in de telling van dit toestel; bovenaan staat in welke.
- Verder tellen (CNT-06): het toestel onthoudt zijn telling, ook na een herstart of een lege batterij. Op een ander toestel kies je "Verder tellen". Meerdere jagers tellen tegelijk; de aantallen tellen op.
- Afsluiten (CNT-08): eerst het totaal tot nu toe met de regio en een vraag, daarna het eindtotaal per soort. Een afgesloten telling is alleen nog te bekijken. Alleen de beheerder kan ze opnieuw openen.
- Overzicht (CNT-07): open tellingen eerst, dan nieuwste datum eerst, met totalen die meelopen. De knop "Tellingen" krijgt een rood bolletje zolang dit toestel telt.
- De oude getallen zonder datum blijven bewaard en staan onderaan als "Oude telling" (CNT-09). De app schrijft er niet meer in. Niets omgezet.
- Nieuwe collecties `counts` en `countEntries`, met regels: tellen alleen in een open telling, alleen bewerkers en de beheerder, nooit onder 0. Niemand verwijdert tellingen via de app; dat komt met de prullenbak.
- De back-up bevat de tellingen per datum.
- Staan de nieuwe regels nog niet online, dan blijft de rest van de app gewoon werken. Een melding zegt dat tellingen per datum de nieuwe regels nodig hebben.

**Hoe gecontroleerd**

- 48 unit tests (nieuw: groeperen per telling, volgorde, datums, naam) en 21 regeltests (nieuw: starten, tellen alleen in een open telling, afsluiten en opnieuw openen, niemand verwijdert).
- De browsertest in drie standen zonder problemen; tegen de emulators met de echte regels 33 stappen. Nieuw: geen + en − zonder telling, een telling starten, tellen, de app herladen en verder tellen, het overzicht, afsluiten met het eindtotaal, een lid kijkt alleen, de beheerder opent opnieuw en sluit af, en tellen zonder bereik komt later aan.
- Apart nagekeken: deze versie met de regels die nu online staan. De app blijft verbonden en meldt dat de nieuwe regels nodig zijn; een telling starten wordt geweigerd met een melding.

**Eerst nakijken door een mens**

- Eerst de nieuwe regels plakken en publiceren, dan pas samenvoegen.
- Op een gsm: start een telling, tel op twee toestellen tegelijk, sluit de app en tel verder, en sluit de telling af.

**Keuzes** (stopconditie: eenvoudigste veilige optie)

- Wat per veld geteld werd, staat in een eigen collectie `countEntries` met id `{telling}_{veld}`, niet onder de telling. Zo volstaat één luisteraar voor alle totalen, en blijven back-up en export eenvoudig.
- Welke telling een toestel telt, staat op dat toestel (localStorage), niet in de database. Afmelden wist het.
- Een lege naam wordt "Telling" met de datum. Naam en datum aanpassen na het starten kan niet; een telling verwijderen ook niet, tot de prullenbak er is.
- Opnieuw openen mag alleen de beheerder, zodat een afgesloten telling niet ongemerkt verandert.

## Mijlpaal 9: afdrukken naar pdf (09/12/2026)

**Wat er veranderde**

- Een knop "Afdrukken" naast Legende en Tellingen. Je kiest velden op de kaart, of een hele traque met één knop (PRT-01). Iedereen kan afdrukken, ook een lid.
- "Voorbeeld" toont de pagina's op het scherm, met titel, datum en een telling om mee te drukken of weg te laten. "Afdrukken of pdf" opent het afdrukvenster van de browser; daar kies je "Opslaan als PDF" (PRT-02).
- Pagina 1 is de kaart: de luchtfoto rond de gekozen velden, de traques met hun lijn en nummer, een label per veld (1a, 1b), pijlen, bolletjes, pinnen, straatnamen, een legende, een schaalbalk en het noorden. Daarna de velden per traque, met gewas, oppervlakte, jachtgebied en beschrijving, over zoveel pagina's als nodig.
- Nieuwe modules: `js/print-layout.js` (rekenwerk: uitsnede, schaal, labels, schaalbalk, met tests) en `js/print.js` (kiezen, de pagina's, afdrukken). Geen nieuwe collectie en geen nieuwe databaseregels: afdrukken leest alleen.

**Hoe gecontroleerd**

- 61 unit tests (nieuw: uitsnede en richting van het blad, schaalbalk, labels per traque, hectaren, weekdag, naam van de pdf).
- De browsertest in drie standen zonder problemen; tegen de emulators 35 stappen. Nieuw, als lid: een hele traque kiezen, een veld weglaten en terugnemen, het voorbeeld met kaart en lijst, met en zonder telling, een eigen titel, het afdrukvenster, en een pdf met één A4 per pagina.
- Apart nagekeken: 70 velden met lange beschrijvingen lopen netjes door over vier lijstpagina's, zonder afgesneden rijen. Een pdf van een gewone jachtdag is 2 tot 3 MB, klein genoeg voor WhatsApp of mail.

**Eerst nakijken door een mens**

- Op een gsm en een computer: kies twee traques, open het voorbeeld en bewaar als pdf. Kijk of de luchtfoto, de lijnen en de pijlen erop staan.
- Op een iPhone werkt afdrukken in Safari. Vanuit de app op het beginscherm kon dat bij oudere iOS-versies niet; open dan de link in Safari.

**Keuzes** (stopconditie: eenvoudigste veilige optie)

- De pdf maakt de browser zelf, met zijn afdrukvenster. Geen extra bibliotheek en niets dat naar een server gaat.
- Het blad is A4. Liggend of staand kiest de app volgens de vorm van de gekozen velden; de lijstpagina's volgen dezelfde richting.
- Op de kaart staan alle traques in beeld, maar labels en aantallen alleen op de gekozen velden. Wat errond ligt, is iets bleker.
- De beschrijving van pinnen staat niet op de afdruk, alleen hun icoon en de legende.

## Mijlpaal 10: traques per dag en een pagina per traque (09/12/2026)

Op vraag van Remi: traques heten nu 1A, 1B, 1C voor dag 1 en 2A, 2B voor dag 2; in de legende vink je een dag aan of uit; de afdruk begint met een overzicht en geeft daarna elke traque een eigen pagina, zonder gewas.

**Wat er veranderde**

- Een traque heeft een code: de dag en een letter (TRQ-01). De letter bepaalt de kleur, A rood, B blauw, C groen, D geel, zodat de traques van één dag verschillen (TRQ-02). Op de kaart staat de code in een ovaal.
- In de database is `traque` nu tekst zoals `"1A"`. Een geheel getal, zoals vroeger, blijft geldig en betekent een dag zonder letter. Er is dus niets om te zetten. De databaseregels laten de nieuwe codes toe.
- In de legende staan de traques per dag met een vinkje (TRQ-05). Een dag uitvinken verbergt zijn traques en de pijlen en bolletjes die erbij horen. Dat onthoudt alleen het eigen toestel.
- Afdrukken (PRT-01, PRT-03): in de balk een knop per dag en per traque. Eerst een overzicht van alle gekozen traques met een legende per dag, daarna één pagina per traque met de kaart van dichtbij en de velden genummerd 1, 2, 3 met hun beschrijving. Geen gewas, oppervlakte of jachtgebied meer.
- Nieuwe module `js/traque-days.js`; `js/traques.js`, `js/print-layout.js` en `js/print.js` herwerkt.

**Hoe gecontroleerd**

- 64 unit tests (nieuw: codes lezen en controleren, kleur per letter, volgorde, traques per dag, afstand tot een veld, bij welke traque een pijl hoort, de kaart van een traque, nummers per traque).
- 21 regeltests, met nieuwe gevallen voor de codes: `1A`, `12C` en `99Z` mogen; `1a`, `A1`, `0A`, `1AB`, `100A`, een spatie of een lege tekst niet.
- De browsertest tegen de nep-database zonder problemen, 35 stappen. Nieuw: een ongeldige code wordt geweigerd, `2b` wordt `2B` en blauw, dag 2 uitvinken verbergt traque 2B en zijn blauwe pijl maar niet traque 1 of de gele pijl, een hele dag kiezen om af te drukken, een overzicht en twee traquepagina's, geen gewas op de afdruk, niets dat van een pagina loopt, en een pdf met één A4 per pagina.
- Apart nagekeken met vijf traques over twee dagen: zes pagina's, de kaart van elke traque leesbaar, de telling per traque opgeteld.

**Eerst nakijken door een mens**

- Eerst de nieuwe regels plakken, dan samenvoegen. Andersom weigert de database elke code met een letter.
- Een app die nog de vorige versie heeft, toont velden met een lettercode zonder traque, tot ze herladen is.

**Keuzes** (stopconditie: eenvoudigste veilige optie)

- Vier kleuren, zoals de pijlen. Een vijfde traque op één dag (1E) is opnieuw rood. Meer kleuren kan, maar dan passen de pijlen er niet meer bij.
- Welke pijl bij welke traque hoort, leidt de app af uit plaats en kleur. Er is niets bijgekomen in de database, en oude pijlen doen gewoon mee.
- Alle pagina's hebben dezelfde richting (liggend of staand), die van het overzicht; een pdf met wisselende richting drukken niet alle printers goed af.

## Mijlpaal 11: halve velden, tellingen bekijken en afdrukken, één gedeelde login (10/12/2026)

Op vraag van Remi: een traque kan maar een deel van een veld gebruiken; straatnamen groter; een telling toont het hele getelde gebied en kan op één blad worden afgedrukt; aanmelden kan met een naam zoals `jacht_visput`.

**Wat er veranderde**

- Een veld splitsen (TRQ-06): in het veldpaneel "Veld splitsen", dan twee punten tikken. Elk deel krijgt een eigen traque. De lijn versleep je aan haar uiteinden; "Splitsing wissen" maakt het veld weer heel. Op de afdruk is elk deel een veld van zijn traque, met de lijn erop.
- In de database krijgt een veld twee nieuwe velden: `cut` (de lijn, twee punten) en `traque2` (de traque van deel 2). Zonder `cut` verandert er niets; bestaande velden blijven zoals ze zijn. De databaseregels laten die twee velden toe, met dezelfde controle als `traque`.
- Straatnamen (MAP-04): 14 px, op elk zoomniveau even groot, zichtbaar tot verder uitgezoomd; op de afdruk 11 in plaats van 8,5.
- Een telling bekijken (CNT-10): een witte stippellijn rond het hele getelde gebied, ook rond velden ertussen zonder telling, met naam, datum en totalen erboven. De kaart schuift ernaartoe.
- Een telling afdrukken (CNT-11): knop "Afdrukken" bij elke telling in het overzicht. Eén liggend blad: kaart links, totalen en een rij per veld rechts; wat niet past, loopt door op een tweede blad.
- Aanmelden met een naam (AUTH-06): wie geen @ typt, meldt zich aan als `naam@jacht-visputje.firebaseapp.com`. Het account maakt Remi in de console; de stappen staan in de README.
- Nieuwe modules `js/field-parts.js`, `js/field-split.js`, `js/count-area.js`, `js/login-name.js`.

**Hoe gecontroleerd**

- 76 unit tests (nieuw: een veld splitsen, de lijn van rand tot rand, welk deel een tik raakt, traques en afdruk per deel, tellingen niet dubbel geteld, het getelde gebied, een naam als login).
- 22 regeltests, met een nieuwe: een bewerker splitst een veld en geeft elk deel een traque; een lid niet; een lijn met tekst in plaats van punten of een ongeldige `traque2` wordt geweigerd.
- De browsertest tegen de nep-database zonder problemen, 37 stappen, en tegen de emulators met de echte regels, 38 stappen. Nieuw: een veld splitsen met twee tikken, deel 2 in een andere traque, de lijn verslepen, de splitsing wissen, de lijn rond het getelde gebied, een telling afdrukken op één blad, aanmelden met een naam, een lid ziet geen knop om te splitsen maar kan wel afdrukken.
- Apart nagekeken met schermafbeeldingen: een gesplitst veld met twee traques op de kaart, kiezen per deel om af te drukken, de pagina per traque met de lijn erop.

**Eerst nakijken door een mens**

- Eerst de nieuwe regels plakken, dan samenvoegen. Andersom weigert de database elke splitsing, met een melding; de rest van de app werkt gewoon.
- Een app die nog de vorige versie heeft, toont een gesplitst veld als één veld met de traque van deel 1, tot ze herladen is.

**Keuzes** (stopconditie: eenvoudigste veilige optie)

- Een veld splitst in hoogstens twee delen, met een rechte lijn. Meer delen of een gebogen lijn kan later, als het nodig blijkt.
- Tellingen en de beschrijving blijven bij het hele veld. Op een afdruk staan de aantallen van een gesplitst veld maar bij één deel, zodat ze niet dubbel geteld worden.
- Velden die meer dan ongeveer 300 m uit elkaar liggen, krijgen elk een eigen lijn rond hun getelde gebied, zodat de lijn geen grote stukken zonder telling omvat.

## Na mijlpaal 11: hectaren bij een telling (11/12/2026)

Op vraag van Remi staat bij elke telling de oppervlakte van het getelde gebied (CNT-12): de velden binnen de lijn rond het gebied, ook die waar niets geteld is. In het overzicht, bij het afsluiten, op de kaart en op de afdruk. Nieuwe unit test; de browsertest controleert de tekst in het overzicht en op de kaart (37 stappen, geen problemen). Geen nieuwe databaseregels nodig.

## Na mijlpaal 11: de oude telling omzetten (11/12/2026)

Op vraag van Remi: in de oude telling zonder datum staan bij hazen de traquenummers en bij fazanten de hazen. Een eenmalige knop voor de beheerder zet ze om in "Telling september 2026" van 01/09/2026 (CNT-13, keuzes van Remi: die datum, de oude nummers als traques 1A, 1B... van dag 1, en de oude getallen daarna wissen, na een back-up).

- Nieuwe modules `js/legacy-fix.js` (wat er verandert, met tests) en `js/legacy-fix-panel.js` (voorbeeld en uitvoeren). De back-upknop onthoudt dat er een back-up gemaakt is.
- Ik heb niets in de echte database gewijzigd: Remi drukt zelf op de knop, na het voorbeeld.
- Alles gaat in één schrijfbewerking (alles of niets), binnen de bestaande databaseregels: er hoeven geen nieuwe regels geplakt te worden.
- Getest: 3 nieuwe unit tests (80 in totaal); de browsertest tegen de nep-database (38 stappen) en tegen de emulators met de echte regels (39 stappen), met het voorbeeld, het omzetten, de nieuwe telling in het overzicht en de inhoud van de database achteraf.

## Na mijlpaal 11: traques per dag met één tik (11/12/2026)

Op vraag van Remi: een dag tonen of verbergen moest niet meer onderaan in de legende gezocht worden. Onderaan de kaart staat nu de rij "Traques" met een knop per dag (TRQ-05), boven Legende, Tellingen en Afdrukken. De legende blijft werken en volgt de knoppen.

- Alleen `js/traque-days.js`, `index.html`, `css/app.css` en twee teksten veranderden. Geen nieuwe databaseregels: wat verborgen is, onthoudt alleen het toestel.
- Getest: 80 unit tests; de browsertest tegen de nep-database (39 stappen, 0 problemen), met verbergen en weer tonen via de knoppen en de legende die meevolgt.

## Veiligheidscontrole na mijlpaal 8 (09/12/2026)

Geen kwetsbaarheden. Nagekeken: wie een telling mag starten, afsluiten en opnieuw openen; tellen alleen in een bestaande, open telling en nooit in een andere telling of een ander veld dan het id zegt; niemand verwijdert; namen van tellingen komen overal als gewone tekst op het scherm; het nummer van de telling op de gsm kan geen andere plaats in de database aanwijzen.

Eén kleine aanpassing, geen veiligheidsprobleem: de oude telling zonder datum heeft in de app een id dat geen echte telling kan hebben (`_legacy`). Zo kan een telling met het id `legacy`, aangemaakt buiten de app om, het overzicht niet meer verwarren.

## Veiligheidscontrole na mijlpaal 9 (09/12/2026)

Geen kwetsbaarheden. Nagekeken: alles wat jagers zelf intypen (beschrijvingen van velden, namen van tellingen, de titel van de afdruk) komt als gewone tekst op de pagina, nooit als code. De kleur van een tekening is volgens de regels altijd een kleurcode (#RRGGBB) en het type van een pin een van de vier vaste types, dus daarlangs kan niets binnensluipen. De afdruk toont alleen wat elk lid al mag lezen, en de pdf maakt de browser zelf: er gaat niets naar een andere server. Afdrukken schrijft niets in de database.

## Open vragen

- ADR 0001: akkoord met een statische PWA met Firebase in plaats van .NET? *(Remi: "begin maar", 08/12/2026)*
- AUTH-03: alleen aangemelde jagers mogen kijken (zo gebouwd). Akkoord, of moet iedereen met de link kunnen kijken?
- AUTH-04 en AUTH-05: eigen account per jager en de drie rollen (zo gebouwd). Akkoord?
- CNT-05: tellingen per seizoen of per teldatum bijhouden? *(Remi: per teldatum, 09/12/2026; gebouwd in mijlpaal 8)*
- De app staat nu op GitHub Pages. Pas na de verhuizing naar Firebase Hosting kan de repo privé.
