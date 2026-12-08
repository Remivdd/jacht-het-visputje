# Voortgang

| Mijlpaal | Status | Opmerking |
|---|---|---|
| Spec en plan | klaar voor nalezing | `requirements.md`, `flow.md`, ADR 0001 en 0002, analyse |
| 0. App terug aan de praat | **wacht op Remi** | Firestore-regels aanpassen in de console. Op 08/12/2026 weigert de database nog alles. |
| 1. Opsplitsen | klaar, te reviewen | Zie hieronder |
| 2. Robuust | klaar, te reviewen | Zie hieronder |
| 3. Beveiliging | niet gestart | |
| 4. Gegevens veilig | niet gestart | |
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

## Open vragen

- ADR 0001: akkoord met een statische PWA met Firebase in plaats van .NET? *(Remi: "begin maar", 08/12/2026)*
- AUTH-03: mag iedereen met de link kijken, of alleen aangemelde jagers?
- AUTH-04 en AUTH-05: eigen account per jager en de drie rollen, akkoord?
- CNT-05: tellingen per seizoen of per teldatum bijhouden?
- De app staat nu op GitHub Pages. Pas na de verhuizing naar Firebase Hosting kan de repo privé.
