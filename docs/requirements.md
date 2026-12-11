# Requirements: Jacht Het Visputje

Deze lijst is de bron van waarheid. Ze beschrijft wat de huidige app doet (afgeleid uit de code van 23/09/2026) en wat er bij de herwerking bijkomt. Nieuwe requirements staan gemarkeerd met **(nieuw)**, beslissingen die nog open staan met **(open)**.

Gebruikers: jagers van Het Visputje (Wervik), op gsm of tablet in het veld, soms met zwak of geen bereik. Kleine groep, een beheerder (Remi).

## Kaart (MAP)

- **MAP-01** De kaart toont de drie jachtgebieden op luchtfoto: 10200072 In Flanders Fields Geluwe, 10200073 In Flanders Fields Wervik en 11600025 De Harelbeek- en Heulebeekvallei. Buiten de jacht is de kaart grijs.
- **MAP-02** Verschuiven met een vinger of de muis, zoomen met twee vingers, het muiswiel of de knoppen +, − en "volledig beeld".
- **MAP-03** Knoppen bovenaan springen naar elk jachtgebied.
- **MAP-04** Straatnamen zijn zichtbaar vanaf een bepaald zoomniveau. *Gewijzigd (10/12/2026, op vraag van Remi): de straatnamen zijn groter en blijven op elk zoomniveau even groot op het scherm; ze verschijnen al bij verder uitzoomen. Ook op de afdruk zijn ze groter.*
- **MAP-05** Een legende legt kleuren en symbolen uit.
- **MAP-06** De kaart blijft staan waar de gebruiker ze zette, ook als het scherm van grootte verandert (toetsenbord opent, toestel draait). *Gedaan in mijlpaal 2.*

## Velden (FLD)

- **FLD-01** Een veld aantikken opent een paneel met het gewas (Landbouwgebruikspercelen), het jachtgebied en het veldnummer.
- **FLD-02** Elk veld heeft een vrije beschrijving. Die wordt automatisch opgeslagen.
- **FLD-03** Vanuit het paneel start je "Tekenen" of "Telling".

## Telling (CNT)

- **CNT-01** Per veld een aantal hazen, patrijzen en fazanten, aan te passen met + en −. Nooit onder 0.
- **CNT-02** Een telling aanpassen vraagt bewerkrecht.
- **CNT-03** Op de kaart staat per soort een gekleurd bolletje met het aantal. Een veld met een telling krijgt een oranje rand. *Gewijzigd (09/12/2026): standaard staan er geen tellingen op de kaart, dat is te druk. Een telling verschijnt pas als je ze kiest in het overzicht van de tellingen (CNT-07). Naast elk aantal staat een klein haasje, patrijsje of fazantje.*
- **CNT-04** Twee jagers die tegelijk op hetzelfde veld tellen, verliezen geen tellingen. *Gedaan in mijlpaal 2.* Verlagen twee jagers op hetzelfde moment een telling van 1, dan weigert de database de tweede (sinds mijlpaal 3): de telling blijft 0 en die jager krijgt een melding.
- **CNT-05** Tellingen per teldatum bijhouden, zodat je jaren kunt vergelijken. **(nieuw, beslist 09/12/2026)** Je start een telling met een datum (standaard vandaag) en een naam, en telt dan per veld. Meerdere jagers tellen tegelijk in dezelfde telling. *Gedaan in mijlpaal 8.*
- **CNT-06** Een telling blijft open tot iemand ze afsluit. Valt een gsm uit of stop je even, dan tel je later verder in dezelfde telling, ook op een ander toestel. **(nieuw)** *Gedaan in mijlpaal 8.* Alleen de beheerder kan een afgesloten telling opnieuw openen.
- **CNT-07** Een apart overzicht toont alle tellingen: de open eerst, dan per datum, met de totalen per soort, die meelopen terwijl er geteld wordt. Een telling aantikken toont ze op de kaart; nog eens tikken verbergt ze. **(nieuw)** *Gedaan in mijlpaal 7 en 8.*
- **CNT-08** Bij het afsluiten toont de app het eindtotaal van die dag per soort, met de regio waar geteld werd: de jachtgebieden en het aantal velden. **(nieuw)** *Gedaan in mijlpaal 8.*
- **CNT-09** De tellingen van voor CNT-05 (zonder datum) blijven bewaard en zichtbaar als "oude telling zonder datum". Omzetten gebeurt alleen na een back-up en met akkoord (DAT-03). **(nieuw)** *Gedaan in mijlpaal 8: de oude getallen staan als "Oude telling" onderaan het overzicht. Er is niets omgezet.*
- **CNT-10** Staat een telling op de kaart, dan loopt er een lijn rond het hele getelde gebied: de getelde velden en wat ertussen ligt, ook velden waar niets geteld is. Erboven staan de naam en de datum van de telling en de totalen per soort; op de getelde velden staan de aantallen. Liggen de getelde velden ver uit elkaar (meer dan ongeveer 300 m), dan krijgt elk stuk een eigen lijn. Een telling aantikken in het overzicht schuift de kaart naar dat gebied. **(nieuw, 10/12/2026, op vraag van Remi)**
- **CNT-11** Elke telling kan worden afgedrukt, door iedereen: op één liggend A4-blad de kaart van het getelde gebied met de aantallen, en ernaast de totalen en per veld de aantallen, met het nummer van het veld op de kaart. Passen niet alle velden, dan loopt de lijst door op een tweede blad. **(nieuw, 10/12/2026, op vraag van Remi)**
- **CNT-12** Bij elke telling staat de oppervlakte van het getelde gebied in hectare: alle velden binnen de lijn van CNT-10, ook die waar niets geteld is. Ze staat in het overzicht, bij het afsluiten, boven het gebied op de kaart (per gebied) en op de afdruk. Wegen, erven en huizen tellen niet mee. **(nieuw, 11/12/2026, op vraag van Remi)**
- **CNT-13** De oude telling zonder datum (CNT-09) wordt eenmalig omgezet in de afgesloten telling "Telling september 2026" van 01/09/2026. Remi: in die telling zijn de getallen in de verkeerde vakjes getypt. Hazen worden de oude fazanten, patrijzen blijven patrijzen, fazanten worden 0. De oude getallen bij hazen zijn traquenummers en worden traques van dag 1: 1 wordt 1A, 2 wordt 1B, enzovoort; een veld dat al een andere traque heeft, houdt die, tenzij de beheerder anders kiest. Daarna worden de oude getallen op de velden 0 en verdwijnt "Oude telling". Alleen de beheerder, alleen na een back-up in dezelfde sessie, en pas na een voorbeeld van elke wijziging (DAT-03). **(nieuw, 11/12/2026, op vraag van Remi)**

## Traques (TRQ)

- **TRQ-01** Een bewerker geeft een veld in het veldpaneel een traquenummer van 1 tot 99, of haalt het weg. Velden met hetzelfde nummer vormen samen één traque. Het nummer geeft de volgorde waarin bejaagd wordt. **(nieuw)** *Gewijzigd (09/12/2026, op vraag van Remi): een traque heeft nu een code, de dag en een letter: 1A, 1B, 1C voor dag 1, 2A, 2B voor dag 2. Kleine letters en spaties mogen bij het typen. Een nummer zonder letter, zoals vroeger, blijft geldig en betekent een dag met één traque.*
- **TRQ-02** Elke traque krijgt een van de vier tekenkleuren, volgens het nummer: 1 rood, 2 blauw, 3 groen, 4 geel, 5 opnieuw rood, enzovoort. Op de kaart staat het nummer één keer in een rondje van die kleur. **(nieuw)** *Gewijzigd (09/12/2026): de letter bepaalt de kleur, zodat de traques van één dag verschillen: A rood, B blauw, C groen, D geel, E opnieuw rood. Een code zonder letter houdt de kleur van zijn nummer. De code staat in een ovaal van die kleur.* *Gewijzigd (09/12/2026, op vraag van Remi): geen vulling meer. Eén fijne lijn in de kleur van de traque loopt rond de hele traque, ongeveer 6 m buiten de perceelsgrenzen. De grenzen tussen de velden binnen de traque zijn dun en zacht.*
- **TRQ-03** Tekenen vanuit het veldpaneel van een veld met een traque kiest meteen de kleur van die traque, zodat de pijlen bij de traque passen. **(nieuw)**
- **TRQ-04** Iedereen ziet de traques. Nummers geven of weghalen vraagt bewerkrecht. **(nieuw)**
- **TRQ-05** Onderaan de kaart staat een rij knoppen "Traques" met één knop per dag (Dag 1, Dag 2), met stipjes in de kleuren van zijn traques. Eén tik verbergt de traques van die dag, nog een tik toont ze weer. Dezelfde keuze staat ook in de legende, met een vinkje per dag. Een dag verbergen verbergt zijn traques op de kaart, met de pijlen en bolletjes die erbij horen. Dat geldt alleen op het eigen toestel en verandert geen gegevens. Een pijl of bolletje hoort bij de dichtstbijzijnde traque in dezelfde kleur, op hoogstens ongeveer 150 m; andere tekeningen blijven altijd zichtbaar. **(nieuw, 09/12/2026, op vraag van Remi; knoppen op de kaart erbij op 11/12/2026)**
- **TRQ-06** Een bewerker kan een veld met een lijn in twee delen splitsen, zodat een traque maar een deel van een veld gebruikt. Hij tikt twee punten; de lijn loopt erdoor over het hele veld. Elk deel krijgt een eigen traque (bv. 1A en 1B), of geen. De lijn kan achteraf worden versleept aan haar twee uiteinden, en de splitsing kan worden gewist; het veld houdt dan de traque van deel 1. Langs de andere kanten volgt de traque de perceelsgrenzen. Een lijn die een deel van minder dan 2 % van het veld overlaat, telt niet. Tellingen en de beschrijving blijven bij het hele veld. **(nieuw, 10/12/2026, op vraag van Remi)**

## Afdrukken (PRT)

- **PRT-01** Met "Afdrukken" kies je velden, of in één keer een hele traque, en maakt de app een pagina om af te drukken of als pdf te bewaren. **(nieuw)** *Gedaan in mijlpaal 9. Iedereen kan afdrukken, ook een lid. Sinds 09/12/2026 kies je ook een hele dag in één keer.*
- **PRT-02** Op de pagina: de luchtfoto uitgesneden rond de gekozen velden, de traquenummers en -kleuren, pijlen, bolletjes en pinnen, de datum, en per traque de velden met gewas en beschrijving. Tellingen kun je mee afdrukken of weglaten. **(nieuw)** *Gedaan in mijlpaal 9. Pagina 1 is de kaart met een eigen titel, de datum met weekdag, een legende, een schaalbalk en het noorden. Daarna volgen de velden per traque, met oppervlakte, over zoveel pagina's als nodig.* *Gewijzigd (09/12/2026, op vraag van Remi): geen gewas, oppervlakte of jachtgebied meer, zie PRT-03.*
- **PRT-03** De afdruk begint met een overzicht van alle gekozen traques op één kaart, met een legende per dag. Daarna volgt één pagina per traque: de kaart van die traque van dichtbij, de velden genummerd 1, 2, 3 met hun beschrijving, en met een telling de aantallen. Wat niet onder de kaart past, loopt door op een volgende pagina. Gekozen velden zonder traque krijgen samen een eigen pagina. **(nieuw, 09/12/2026, op vraag van Remi)**

## Pinnen (PIN)

- **PIN-01** Een pin plaatsen met een type (opmerking, voederton, hoogzit, gevaar) en een beschrijving.
- **PIN-02** Iedereen ziet pinnen. Bewerken en verwijderen vraagt bewerkrecht.

## Tekenen (DRW)

- **DRW-01** Een pijl tekenen met twee tikken (begin, einde). Een bolletje met één tik.
- **DRW-02** Vier kleuren: rood, blauw, groen, geel.
- **DRW-03** Iedereen ziet tekeningen. Verwijderen vraagt bewerkrecht.

## Vijvers (WTR)

- **WTR-01** Een vijver aantikken toont een notitie die je kunt aanpassen en opslaan.

## Locatie (LOC)

- **LOC-01** Je eigen locatie verschijnt als oranje bolletje met een cirkel voor de nauwkeurigheid.
- **LOC-02** Buiten het gebied meldt de app hoe ver je ervan bent. Bij geweigerde toegang of geen GPS volgt een duidelijke melding.
- **LOC-03** Je locatie verlaat je toestel nooit: ze wordt niet opgeslagen of gedeeld. **(nieuw als expliciete regel, zo werkt het nu al)**

## Synchronisatie (SYN)

- **SYN-01** Tellingen, pinnen, tekeningen en notities zijn gedeeld tussen alle toestellen en verschijnen zonder herladen.
- **SYN-02** De app werkt zonder bereik: kaart en laatst gekende gegevens blijven zichtbaar, wijzigingen worden doorgestuurd zodra er weer bereik is. *Gegevens: gedaan in mijlpaal 2. Kaart en app zelf: mijlpaal 5.*
- **SYN-03** De app toont altijd de toestand van de verbinding (verbonden, offline, geen toegang) en meldt duidelijk als iets niet opgeslagen is. Nooit stil falen. *Gedaan in mijlpaal 2.*

## Toegang en beveiliging (AUTH)

- **AUTH-01** De database staat standaard dicht. Alleen wat de regels expliciet toelaten, mag. De regels staan in de repo (`firestore.rules`) en zijn getest. *Gebouwd in mijlpaal 3; actief zodra Remi ze uitrolt.*
- **AUTH-02** Bewerkrecht wordt door de database afgedwongen, niet alleen door de app. Dit vervangt het slotje met code, waarvan de code nu leesbaar in de publieke broncode staat. *Gebouwd in mijlpaal 3.*
- **AUTH-03** Wie mag kijken: iedereen met de link, of alleen aangemelde jagers? *Gebouwd volgens het voorstel in mijlpaal 3: alleen aangemelde jagers. Nog te bevestigen door Remi.*
- **AUTH-04** Aanmelden met een eigen account per jager (e-mail en wachtwoord), aangemaakt door de beheerder. Zie ADR 0002. *Gebouwd in mijlpaal 3, nog te bevestigen.*
- **AUTH-05** Rollen: *lid* (kijken en notities), *bewerker* (ook tellen, pinnen, tekenen), *beheerder* (ook leden beheren, exporteren, prullenbak legen). *Gebouwd in mijlpaal 3, nog te bevestigen. Leden beheren gebeurt voorlopig in de Firebase-console.*
- **AUTH-06** Aanmelden kan ook met een naam in plaats van een e-mailadres, voor een gedeeld account (bv. `jacht_visput`). De app maakt er `naam@jacht-visputje.firebaseapp.com` van; dat adres kan niemand anders bezitten en er komt geen post op aan. Een naam bestaat uit 2 tot 40 kleine letters, cijfers, punten, streepjes of liggende streepjes, en hoofdletters worden kleine letters. "Wachtwoord vergeten?" werkt niet voor zo'n account: de beheerder past het wachtwoord aan in de Firebase-console. **(nieuw, 10/12/2026, op vraag van Remi)**

## Gegevens (DAT)

- **DAT-01** Verwijderen is omkeerbaar: een verwijderde pin of tekening gaat 30 dagen naar een prullenbak. Alleen de beheerder kan definitief verwijderen. **(nieuw)**
- **DAT-02** De beheerder kan alle gegevens exporteren (JSON) als back-up. **(nieuw)** *Sinds mijlpaal 3: knop in het accountpaneel, en `scripts/export-data.mjs` op een computer.*
- **DAT-03** Bestaande gegevens in de collecties `fields`, `pins`, `drawings` en `water` blijven bruikbaar. Een migratie gebeurt alleen na een export en met akkoord. **(nieuw)**
- **DAT-04** Bij elke wijziging wordt bewaard wie het deed en wanneer. **(nieuw)** *Sinds mijlpaal 3 bij elke nieuwe wijziging (`createdBy`, `updatedBy`, afgedwongen door de regels); tonen in de app volgt in mijlpaal 4.*

## Niet-functioneel (NFR)

- **NFR-01** Werkt op iPhone, iPad, Android en computer, en is als app te installeren op het beginscherm.
- **NFR-02** Blijft gratis: Firebase Spark-plan en gratis hosting.
- **NFR-03** De kaartgegevens staan niet meer in de HTML (nu 470 KB), maar in een apart bestand dat de browser kan bewaren.
- **NFR-04** Geen build-stap of npm nodig om de app te laten draaien: gewone HTML, CSS en JavaScript-modules.
- **NFR-05** Code en commentaar in het Engels, schermteksten in het Nederlands en centraal in één bestand.
- **NFR-06** De versie staat onderaan in de app.
- **NFR-07** De kaartgegevens (velden, vijvers, straten, tegels) zijn opnieuw te genereren met een script in de repo. **(open: het oorspronkelijke script zit niet in de repo)**
