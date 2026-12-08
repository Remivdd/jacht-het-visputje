# Jacht Het Visputje

Kaart-app voor de jacht Het Visputje in Wervik. De jagers zien de velden van de drie jachtgebieden op luchtfoto, tellen hazen, patrijzen en fazanten per veld, zetten pinnen (voederton, hoogzit, gevaar, opmerking), tekenen pijlen en bolletjes en zien hun eigen locatie. Alle gegevens worden gedeeld tussen de toestellen via Firebase.

De app is een gewone webpagina die je op het beginscherm van je gsm zet (PWA). Er is geen build-stap: HTML, CSS en JavaScript-modules. Waarom geen .NET: zie [ADR 0001](docs/adr/0001-statische-pwa-met-firebase.md).

## Documentatie

| Bestand | Inhoud |
|---|---|
| [docs/requirements.md](docs/requirements.md) | Genummerde requirements, de bron van waarheid |
| [docs/flow.md](docs/flow.md) | Modi van de kaart, gebruikersflows, gegevensmodel |
| [docs/adr/](docs/adr/) | Architectuurbeslissingen |
| [docs/build-prompt.md](docs/build-prompt.md) | Plan in mijlpalen |
| [docs/progress.md](docs/progress.md) | Voortgang en open vragen |

## Opbouw

| Pad | Rol |
|---|---|
| `index.html` | Opmaak van de pagina en de iconen |
| `css/` | Stijl (`app.css`) en lettertypes (`fonts.css`) |
| `data/world.json` | Kaartgegevens: velden, vijvers, straatnamen, tegels |
| `tiles_baked/`, `bg_tiles_grey/` | Luchtfoto's en grijze achtergrond |
| `js/main.js` | Start: laadt de kaart, koppelt alles, start de synchronisatie |
| `js/store.js` | Alle toegang tot Firestore, en de stand van de synchronisatie |
| `js/sync-status.js`, `js/sync-chip.js` | Verbindingsstatus bovenaan (rekenwerk met tests, en de weergave) |
| `js/feedback.js` | Melden of iets opgeslagen is |
| `js/map-render.js`, `js/map-view.js` | Kaart tekenen; verschuiven en zoomen |
| `js/tap.js` | Wat een tik doet, per modus |
| `js/sheet.js` | Veldpaneel: beschrijving en telling |
| `js/pins.js`, `js/drawings.js`, `js/popover.js` | Pinnen, tekeningen, vijvernotities |
| `js/lock.js` | Slotje (tijdelijk, wordt aanmelden in mijlpaal 3) |
| `js/geo.js` | Live locatie, blijft op het toestel |
| `js/geometry.js` | Rekenwerk zonder scherm of database, met tests |
| `js/texts.js` | Alle schermteksten die de code maakt |

## Lokaal draaien

Elke statische webserver volstaat, bijvoorbeeld:

```bash
python3 -m http.server 8000
```

Open daarna http://localhost:8000. Let op: de app praat dan met de echte database.

## Testen

Unit tests (Node 22 of nieuwer, geen packages nodig):

```bash
npm test
```

Browsertest van de belangrijkste flows, tegen een nep-database in het geheugen (raakt de echte gegevens nooit). Vraagt Playwright met Chromium:

```bash
npm run e2e
```

Die maakt per stap een schermafbeelding in `test-results/e2e/`, bewaart de database op het einde in `final-db.json` en elk gevonden probleem in `problems.txt`.

Dezelfde browsertest met de echte Firebase-bibliotheek tegen de Firestore-emulator. Die test ook tellen zonder verbinding. Vraagt daarnaast Java (voor de emulator) en `npm install` (voor de bibliotheek):

```bash
npm run e2e:emulator
```

Met `--denied` test `node tests/e2e/scenario.cjs . test-results/geweigerd --denied` een database die alles weigert, zoals nu de echte.

GitHub Actions draait `npm test` bij elke pull request, en kijkt na of de Firebase-versie op het CDN bestaat.

## Uitrollen naar Firebase Hosting

De app kan op Firebase Hosting staan, los van GitHub. Dan kan de repo privé. Eenmalig:

1. Installeer Node.js (LTS) van https://nodejs.org als je dat nog niet hebt.
2. Meld je aan met het Google-account van het Firebase-project:

```bash
npx firebase-tools login
```

Daarna, telkens je een nieuwe versie wilt uitrollen, in de map van de repo:

```bash
npx firebase-tools deploy --only hosting
```

De app staat dan op https://jacht-visputje.web.app. `firebase.json` bepaalt welke bestanden meegaan: alleen de app, niet de documentatie, de tests of de geschiedenis van de repo.

Luchtfoto's en lettertypes blijven een week in de cache van de browser. Geef vervangen tegels daarom een nieuwe bestandsnaam.

## Configuratie

- Firebase-project: `jacht-visputje`. De configuratie in `js/firebase.js` is geen geheim; wie wat mag, regelen de Firestore-regels in de Firebase-console.
- Lettertypes: Big Shoulders Text en IBM Plex, SIL Open Font License 1.1, zie `fonts/LICENSE-*.txt`.
