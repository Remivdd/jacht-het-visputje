# Flow: Jacht Het Visputje

## 1. Modi van de kaart (statusmachine)

De kaart staat altijd in precies één modus. Een tik op de kaart doet iets anders naargelang de modus. In de code wordt dit één tabel, geen verspreide if/else.

| Modus | Tik op de kaart | Verlaten via |
|---|---|---|
| `view` | Opent wat er ligt, in deze volgorde: veld, pin, tekening, vijver. Niets geraakt: paneel sluiten. | Pinknop, tekenknop, Tekenen in het veldpaneel |
| `pin-new` | Opent het venster "Nieuwe pin" op die plek, terug naar `view` | Pinknop opnieuw |
| `draw-dot` | Plaatst een bolletje in de gekozen kleur, blijft in `draw-dot` | Klaar, tekenknop, Pijl kiezen |
| `draw-arrow` (geen begin) | Zet het beginpunt | Klaar, tekenknop, Bolletje kiezen |
| `draw-arrow` (begin gezet) | Zet het eindpunt en bewaart de pijl, wacht op een nieuw begin | Klaar, tekenknop, Bolletje kiezen (begin vervalt) |

Regels:

- `pin-new`, `draw-dot` en `draw-arrow` vragen bewerkrecht (CNT-02, PIN-02, DRW-03). Zonder bewerkrecht blijft de kaart in `view`.
- Verliest de gebruiker bewerkrecht (afmelden of rol gewijzigd), dan gaat de kaart terug naar `view` en vervalt een half getekende pijl.
- Verschuiven en zoomen werken in elke modus. Een beweging van meer dan 12 pixels telt niet als tik.

## 2. Gebruikersflows

### 2.1 App openen

1. De app laadt de kaart uit de cache als die er is (SYN-02), anders van het net.
2. **(nieuw)** Niet aangemeld: aanmeldscherm (AUTH-03, AUTH-04). Aangemeld: kaart in `view`.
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

### 2.2 Tellen

1. Tik op een veld: het veldpaneel opent.
2. Tik op "Telling": de tellers verschijnen.
3. Zonder bewerkrecht: tellers zichtbaar, knoppen + en − verborgen, met uitleg.
4. Met bewerkrecht: + of − past het aantal meteen aan op het scherm en verhoogt of verlaagt het in de database met een atomaire bewerking (CNT-04). Nooit onder 0.
5. Mislukt het opslaan, dan zet de app het getal terug en meldt dat (SYN-03). Offline blijft de wijziging bewaard en gaat ze later door.

### 2.2b Traques

1. Tik op een veld: het veldpaneel opent, met het traquenummer (of "geen").
2. Met bewerkrecht: vul een nummer van 1 tot 99 in, of maak het vak leeg. Het wordt meteen bewaard.
3. Op de kaart krijgen alle velden met dat nummer de kleur van de traque, en staat het nummer één keer in een rondje.
4. "Tekenen" vanuit dat veldpaneel kiest de kleur van de traque.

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
| `fields` | veld-id uit de kaart (`v1`...) | `hazen`, `patrijzen`, `fazanten` (getal), `notes` (tekst), `traque` (geheel getal 1 tot 99, of leeg) **(nieuw)**, `updatedAt`, `updatedBy` **(nieuw)** |
| `pins` | automatisch | `type`, `desc`, `x`, `y`, `createdAt`, `createdBy` **(nieuw)**, `deletedAt` **(nieuw)** |
| `drawings` | automatisch | `type` (`arrow`, `dot`), `points` (lijst van `{x, y}`), `color`, `createdAt`, `createdBy` **(nieuw)**, `deletedAt` **(nieuw)** |
| `water` | vijver-id uit de kaart (`w1`...) | `notes`, `updatedAt` **(nieuw)**, `updatedBy` **(nieuw)** |
| `members` **(nieuw)** | uid uit Firebase Authentication | `name`, `role` (`lid`, `bewerker`, `beheerder`) |

Coördinaten `x` en `y` zijn kaartpixels in het assenstelsel van `WORLD` (niet lat/lon). Wie de kaartgegevens opnieuw genereert, moet dat assenstelsel behouden, anders staan pinnen en tekeningen op de verkeerde plaats.
