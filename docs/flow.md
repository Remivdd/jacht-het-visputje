# Flow: Jacht Het Visputje

## 1. Modi van de kaart (statusmachine)

De kaart staat altijd in precies één modus. Een tik op de kaart doet iets anders naargelang de modus. In de code wordt dit één tabel, geen verspreide if/else.

| Modus | Tik op de kaart | Verlaten via |
|---|---|---|
| `view` | Opent wat er ligt, in deze volgorde: veld (bij een gesplitst veld het aangetikte deel), pin, tekening, vijver. Niets geraakt: paneel sluiten. Slepen aan een uiteinde van de lijn van een gesplitst veld verschuift die lijn. | Pinknop, tekenknop, Tekenen of Veld splitsen in het veldpaneel |
| `pin-new` | Opent het venster "Nieuwe pin" op die plek, terug naar `view` | Pinknop opnieuw |
| `draw-dot` | Plaatst een bolletje in de gekozen kleur, blijft in `draw-dot` | Klaar, tekenknop, Pijl kiezen |
| `draw-arrow` (geen begin) | Zet het beginpunt | Klaar, tekenknop, Bolletje kiezen |
| `draw-arrow` (begin gezet) | Zet het eindpunt en bewaart de pijl, wacht op een nieuw begin | Klaar, tekenknop, Bolletje kiezen (begin vervalt) |
| `print-select` | Neemt een veld (of een deel van een gesplitst veld) op in de afdruk of laat het weg; pinnen, tekeningen en vijvers doen niets | Annuleren, of Voorbeeld en dan de pagina's |
| `split` (geen beginpunt) | Zet het eerste punt van de lijn | Annuleren |
| `split` (beginpunt gezet) | Snijdt de lijn door beide punten het veld in twee, dan wordt het gesplitst en opent deel 1, terug naar `view`. Anders een melding en opnieuw beginnen. | Annuleren |

Regels:

- `pin-new`, `draw-dot`, `draw-arrow` en `split` vragen bewerkrecht (CNT-02, PIN-02, DRW-03, TRQ-06). Zonder bewerkrecht blijft de kaart in `view`.
- Verliest de gebruiker bewerkrecht (afmelden of rol gewijzigd), dan gaat de kaart terug naar `view` en vervalt een half getekende pijl. Kiezen wat je afdrukt (`print-select`) vraagt geen bewerkrecht en loopt gewoon door.
- Verschuiven en zoomen werken in elke modus. Een beweging van meer dan 12 pixels telt niet als tik.

## 2. Gebruikersflows

### 2.1 App openen

1. De app laadt de kaart uit de cache als die er is (SYN-02), anders van het net.
2. **(nieuw)** Niet aangemeld: aanmeldscherm (AUTH-03, AUTH-04). Je vult een e-mailadres of een naam in (AUTH-06), en het wachtwoord. Aangemeld: kaart in `view`.
3. Gegevens komen uit de lokale cache en worden bijgewerkt zodra er verbinding is.
4. De verbindingsstatus staat zichtbaar in beeld (SYN-03). Een tik erop geeft uitleg.

| Status | Wanneer |
|---|---|
| Verbinden... | De eerste seconden na het openen, met gegevens uit de cache |
| Verbonden | Alle gegevens komen van de server, niets wacht |
| Versturen... | Verbonden, een wijziging wacht nog op bevestiging |
| Offline | Geen verbinding, de laatst gekende gegevens staan in beeld |
| Niet verstuurd | Geen verbinding en er wachten wijzigingen; ze gaan door zodra er bereik is |
| Geen toegang | De database weigert (regels); er komt ook een melding |
| Niet verbonden | Een andere fout heeft de synchronisatie gestopt; herladen helpt |

Wijzigingen wachten nooit op de server: ze staan meteen in beeld en in de lokale kopie. Weigert de server een wijziging, dan meldt de app dat en zet ze het scherm terug.

### 2.2 Tellen (per datum, sinds mijlpaal 8)

Een telling starten (CNT-05), bewerkrecht nodig:

1. Tik op "Tellingen", dan op "Nieuwe telling".
2. Vul een naam in (leeg wordt "Telling 09/12/2026") en een datum (standaard vandaag). Tik op "Starten".
3. Dit toestel telt vanaf nu in die telling: de knop "Tellingen" krijgt een rood bolletje en de telling staat op de kaart.

Tellen:

1. Tik op een veld, dan op "Telling". Bovenaan staat in welke telling je telt.
2. + of − past het aantal meteen aan op het scherm en verhoogt of verlaagt het in de database met een atomaire bewerking (CNT-04). Nooit onder 0.
3. Mislukt het opslaan, dan zet de app het getal terug en meldt dat (SYN-03). Offline blijft de wijziging bewaard en gaat ze later door.
4. Zonder telling op dit toestel: geen + en −, wel een knop naar "Tellingen". Staat er een telling op de kaart, dan toont het paneel die getallen, zonder + en −.
5. Zonder bewerkrecht: alleen kijken, met uitleg.

Verder tellen (CNT-06):

- Valt de gsm uit of sluit je de app, dan telt dit toestel na het openen verder in dezelfde telling; die staat meteen weer op de kaart.
- Op een ander toestel: "Tellingen", dan "Verder tellen" bij de open telling. Meerdere jagers tellen zo tegelijk in dezelfde telling.

Afsluiten (CNT-08):

1. "Tellingen", dan "Afsluiten" bij de open telling. De app toont het totaal tot nu toe per soort, met de regio (jachtgebieden en aantal velden), en vraagt of je wilt afsluiten.
2. Na "Afsluiten" toont ze het eindtotaal. Niemand kan nog tellen in die telling; wie erin telde, krijgt een melding.
3. Alleen de beheerder kan een afgesloten telling opnieuw openen, voor een telling die per vergissing werd afgesloten.

Overzicht (CNT-07): open tellingen eerst, dan op datum (nieuwste eerst), de oude telling zonder datum onderaan (CNT-09). De totalen lopen mee terwijl er geteld wordt. Een telling aantikken toont ze op de kaart; nog eens tikken verbergt ze.

Oude telling omzetten (CNT-13, eenmalig, alleen de beheerder):

1. Maak een back-up: poppetje, "Back-up maken".
2. In hetzelfde venster: "Oude telling omzetten". Die knop staat er alleen zolang er een oude telling is.
3. Een voorbeeld toont per veld de oude en de nieuwe getallen (hazen / patrijzen / fazanten) en de traque die het krijgt. Zonder back-up in deze sessie kan je niet verder.
4. "Omzetten" schrijft alles in één keer: de telling "Telling september 2026" van 01/09/2026, de getallen per veld, de traques, en 0 voor de oude getallen. Daarna is de telling afgesloten en staat ze op de kaart. Lukt het niet, dan verandert er niets aan de oude telling.

Bekijken (CNT-10): een getoonde telling krijgt een witte stippellijn rond het hele getelde gebied, ook rond de velden ertussen waar niets geteld is. Erboven staan de naam, de datum, de oppervlakte van het gebied in hectare (CNT-12) en de totalen per soort; op de velden de aantallen. De kaart schuift naar dat gebied. Ook in het overzicht en op de afdruk staat de oppervlakte, bv. "14 velden · gebied 63,2 ha".

Afdrukken (CNT-11): "Afdrukken" bij een telling in het overzicht opent meteen het voorbeeld: één liggend blad met links de kaart van het getelde gebied en rechts de totalen en een rij per geteld veld (het nummer op de kaart en de aantallen per soort), met onderaan het totaal. Titel aanpasbaar; datum en telling liggen vast. "Terug" gaat naar de kaart.

### 2.2b Traques

1. Tik op een veld: het veldpaneel opent, met de traquecode (of "geen").
2. Met bewerkrecht: vul de dag en een letter in, bv. 1A, 1B of 2A, of maak het vak leeg. Het wordt meteen bewaard. Een kleine letter wordt een hoofdletter; een ongeldige code (0A, 1AB) geeft een melding en wordt niet bewaard.
3. Op de kaart loopt één lijn in de kleur van de traque rond alle velden met die code, ongeveer 6 m buiten de perceelsgrenzen; de grenzen tussen die velden zijn dun en zacht. De code staat één keer in een ovaal. De letter bepaalt de kleur: A rood, B blauw, C groen, D geel.
4. "Tekenen" vanuit dat veldpaneel kiest de kleur van de traque.
5. Onderaan de kaart, boven Legende, Tellingen en Afdrukken, staat de rij "Traques" met een knop per dag. Een groene knop is een getoonde dag; tik erop en hij wordt grijs en doorstreept, en de dag verdwijnt van de kaart. De rij verschijnt pas als er traques zijn, en gaat opzij zolang de legende of de tellingen open staan. In de legende staan dezelfde dagen, elk met een vinkje. Een dag verbergen verbergt zijn traques, en de pijlen en bolletjes in hun kleur die erbij liggen. Het toestel onthoudt welke dagen verborgen zijn; de andere jagers zien niets veranderen.

Een veld splitsen (TRQ-06):

1. In het veldpaneel, met bewerkrecht: "Veld splitsen". Het paneel sluit, de kaart zoomt in op het veld en onderaan staat een balk met uitleg en "Annuleren" (modus `split`).
2. Tik twee punten. De lijn loopt door beide punten over het hele veld. Snijdt ze het veld niet in twee, dan volgt een melding en begin je opnieuw.
3. Het veld is gesplitst; het paneel opent op deel 1. Beide delen hebben eerst de traque van het veld. Het paneel zegt welk deel je bewerkt; tik het andere deel aan voor zijn traque.
4. Het open deel heeft een oranje rand. Aan de uiteinden van de lijn staan twee bolletjes: sleep er een om de lijn te verschuiven. Zonder bewerkrecht zie je de delen, maar geen bolletjes.
5. "Splitsing wissen" maakt het veld weer één geheel, met de traque van deel 1.

Op de kaart heeft elk deel een zachte rand in de kleur van zijn traque, en de lijn tussen de delen is wit gestreept.

### 2.2c Afdrukken (sinds mijlpaal 9)

1. Tik op "Afdrukken" onderaan de kaart. De kaart gaat in `print-select`; de andere knoppen verdwijnen en onderaan staat een balk.
2. Tik velden aan om ze op te nemen, nog eens om ze weg te laten. Van een gesplitst veld neem je elk deel apart op. De balk toont per dag een knop voor de hele dag en een knop per traque; die nemen in één keer alle velden op, of laten ze allemaal weg als ze al gekozen waren. De kaart schuift dan naar de gekozen velden, boven de balk.
3. "Voorbeeld" toont de pagina's zoals ze op papier komen. Bovenaan: titel (standaard "Jachtdag"), datum (standaard vandaag) en een telling om mee te drukken (standaard de telling die op de kaart staat, of geen). Elke wijziging werkt de pagina's meteen bij.
4. Pagina 1 is het overzicht: de luchtfoto rond de gekozen velden, liggend of staand naargelang de vorm, met wat errond ligt iets bleker. Daarop de lijn en de code van elke gekozen traque, pijlen en bolletjes van die traques (en die bij geen traque horen), pinnen en straatnamen, en met een telling de aantallen per veld. Onderaan de traques per dag, de pinnen, een schaalbalk en het noorden.
5. Daarna één pagina per traque, dag na dag en letter na letter: de code en de dag als titel, de kaart van die traque van dichtbij (de andere gekozen traques bleker), de velden genummerd 1, 2, 3 van noord naar zuid, en eronder per nummer de beschrijving, met een telling ook de aantallen. De kaart is minstens 95 mm hoog; wat er niet onder past, loopt door op een volgende pagina. Gekozen velden zonder traque komen als laatste op een pagina "Zonder traque". Gewas, oppervlakte en jachtgebied staan niet op de afdruk.
6. "Afdrukken of pdf" wacht tot de luchtfoto's geladen zijn en opent het afdrukvenster van de browser. Daar kies je een printer of "Opslaan als PDF". De pdf heet zoals de titel met de datum.
7. "Terug" gaat terug naar de kaart met dezelfde keuze; "Annuleren" wist de keuze.

### 2.3 Pin plaatsen

1. Tik op de pinknop (bewerkrecht nodig), dan op de kaart.
2. Kies het type, typ een beschrijving, tik op "Plaatsen".
3. De pin staat meteen op de kaart, met wie en wanneer (DAT-04).

### 2.4 Tekenen

1. Tekenknop of "Tekenen" in het veldpaneel (bewerkrecht nodig): de tekenbalk opent in `draw-dot`.
2. Kies Pijl of Bolletje en een kleur.
3. Bolletje: elke tik plaatst er een. Pijl: tik begin, tik einde.
4. "Klaar" sluit de tekenbalk en zet de kaart terug in `view`.

### 2.5 Verwijderen (nieuw gedrag, DAT-01)

1. Tik op een pin of tekening, dan op "Verwijder".
2. Het item verdwijnt van de kaart en krijgt een `deletedAt`. Het blijft 30 dagen in de prullenbak.
3. Een melding biedt meteen "Ongedaan maken" aan.
4. Alleen de beheerder kan de prullenbak bekijken, iets terugzetten of definitief verwijderen.

### 2.6 Notities

- Veldbeschrijving: wordt een halve seconde na de laatste toets opgeslagen, en bij het sluiten van het paneel.
- Vijvernotitie: opslaan met de knop "Opslaan".
- Beide mogen door elk lid (AUTH-05).

### 2.7 Locatie

1. Tik op de locatieknop: de app vraagt toegang en volgt je positie.
2. Binnen het gebied: oranje bolletje. Buiten: melding met de afstand.
3. Nog een tik stopt het volgen en wist het bolletje. Er wordt niets opgeslagen (LOC-03).

## 3. Gegevensmodel (Firestore)

Bestaande collecties blijven (DAT-03). Velden met **(nieuw)** komen erbij; bestaande documenten zonder die velden blijven geldig.

| Collectie | Document-id | Velden |
|---|---|---|
| `fields` | veld-id uit de kaart (`v1`...) | `hazen`, `patrijzen`, `fazanten` (getal), `notes` (tekst), `traque` (tekst als `1A`: dag 1 tot 99 en één hoofdletter; een geheel getal 1 tot 99 voor een dag zonder letter; of leeg) **(nieuw)**, `cut` (de lijn die het veld splitst: twee punten `{x, y}` in kaartcoördinaten, of leeg) en `traque2` (de traque van deel 2, zelfde vorm als `traque`; `traque` is dan die van deel 1) **(nieuw, TRQ-06)**, `updatedAt`, `updatedBy` **(nieuw)** |
| `pins` | automatisch | `type`, `desc`, `x`, `y`, `createdAt`, `createdBy` **(nieuw)**, `deletedAt` **(nieuw)** |
| `drawings` | automatisch | `type` (`arrow`, `dot`), `points` (lijst van `{x, y}`), `color`, `createdAt`, `createdBy` **(nieuw)**, `deletedAt` **(nieuw)** |
| `water` | vijver-id uit de kaart (`w1`...) | `notes`, `updatedAt` **(nieuw)**, `updatedBy` **(nieuw)** |
| `members` **(nieuw)** | uid uit Firebase Authentication | `name`, `role` (`lid`, `bewerker`, `beheerder`) |
| `counts` **(nieuw, mijlpaal 8)** | automatisch | `name`, `date` (`2026-12-09`), `status` (`open`, `closed`), `createdAt`, `createdBy`, `closedAt`, `closedBy`, `updatedAt`, `updatedBy` |
| `countEntries` **(nieuw, mijlpaal 8)** | `{telling}_{veld}`, bv. `Ab12_v11` | `count` (id van de telling), `field` (veld-id), `hazen`, `patrijzen`, `fazanten`, `updatedAt`, `updatedBy` |

De getallen in `fields` zijn de oude telling zonder datum (CNT-09). De app schrijft er niet meer in, maar ze blijven bewaard en zichtbaar.

Coördinaten `x` en `y` zijn kaartpixels in het assenstelsel van `WORLD` (niet lat/lon). Wie de kaartgegevens opnieuw genereert, moet dat assenstelsel behouden, anders staan pinnen en tekeningen op de verkeerde plaats.
