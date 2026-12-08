# Requirements: Jacht Het Visputje

Deze lijst is de bron van waarheid. Ze beschrijft wat de huidige app doet (afgeleid uit de code van 23/09/2026) en wat er bij de herwerking bijkomt. Nieuwe requirements staan gemarkeerd met **(nieuw)**, beslissingen die nog open staan met **(open)**.

Gebruikers: jagers van Het Visputje (Wervik), op gsm of tablet in het veld, soms met zwak of geen bereik. Kleine groep, een beheerder (Remi).

## Kaart (MAP)

- **MAP-01** De kaart toont de drie jachtgebieden op luchtfoto: 10200072 In Flanders Fields Geluwe, 10200073 In Flanders Fields Wervik en 11600025 De Harelbeek- en Heulebeekvallei. Buiten de jacht is de kaart grijs.
- **MAP-02** Verschuiven met een vinger of de muis, zoomen met twee vingers, het muiswiel of de knoppen +, − en "volledig beeld".
- **MAP-03** Knoppen bovenaan springen naar elk jachtgebied.
- **MAP-04** Straatnamen zijn zichtbaar vanaf een bepaald zoomniveau.
- **MAP-05** Een legende legt kleuren en symbolen uit.
- **MAP-06** De kaart blijft staan waar de gebruiker ze zette, ook als het scherm van grootte verandert (toetsenbord opent, toestel draait). *Gedaan in mijlpaal 2.*

## Velden (FLD)

- **FLD-01** Een veld aantikken opent een paneel met het gewas (Landbouwgebruikspercelen), het jachtgebied en het veldnummer.
- **FLD-02** Elk veld heeft een vrije beschrijving. Die wordt automatisch opgeslagen.
- **FLD-03** Vanuit het paneel start je "Tekenen" of "Telling".

## Telling (CNT)

- **CNT-01** Per veld een aantal hazen, patrijzen en fazanten, aan te passen met + en −. Nooit onder 0.
- **CNT-02** Een telling aanpassen vraagt bewerkrecht.
- **CNT-03** Op de kaart staat per soort een gekleurd bolletje met het aantal. Een veld met een telling krijgt een oranje rand.
- **CNT-04** Twee jagers die tegelijk op hetzelfde veld tellen, verliezen geen tellingen. *Gedaan in mijlpaal 2.* Verlagen twee jagers op hetzelfde moment een telling van 1, dan weigert de database de tweede (sinds mijlpaal 3): de telling blijft 0 en die jager krijgt een melding.
- **CNT-05** Tellingen per seizoen of per teldatum bijhouden, zodat je jaren kunt vergelijken. **(open)**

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
