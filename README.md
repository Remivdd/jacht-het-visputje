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
| `js/account.js` | Aanmelden, afmelden en de rol van de aangemelde jager |
| `js/roles.js`, `js/permissions.js` | Wat elke rol mag (rekenwerk met tests, en de toepassing in de app) |
| `js/firebase.js`, `js/firebase-config.js` | Verbinding met Firebase; projectgegevens (geen geheim) |
| `firestore.rules` | Databaseregels: wie mag wat lezen en schrijven, met tests in `tests/rules/` |
| `scripts/export-data.mjs` | Export van alle gegevens naar een JSON-bestand (alleen lezen) |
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

Dezelfde browsertest met de echte Firebase-bibliotheek tegen de Firestore- en Auth-emulator, met de databaseregels uit `firestore.rules`. Die test ook aanmelden per rol en tellen zonder verbinding. Vraagt daarnaast Java (voor de emulators) en `npm install` (voor de bibliotheek):

```bash
npm run e2e:emulator
```

Met `--denied` test `node tests/e2e/scenario.cjs . test-results/geweigerd --denied` een database die alles weigert, zoals nu de echte.

De databaseregels apart, tegen de Firestore-emulator (Java en `npm install` nodig):

```bash
npm run test:rules
```

GitHub Actions draait de unit tests en de regeltests bij elke pull request, en kijkt na of de Firebase-versie op het CDN bestaat.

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

## Aanmelden en databaseregels in gebruik nemen (eenmalig)

Sinds mijlpaal 3 meldt elke jager zich aan met een eigen account, en bepaalt de database zelf wie wat mag. Doe dit in deze volgorde; de stappen 3 tot 5 gebeuren in de [Firebase-console](https://console.firebase.google.com/project/jacht-visputje).

1. **Mijlpaal 0 eerst**: de tijdelijke regels, zodat de app weer werkt en de gegevens leesbaar zijn.
2. **Export maken**, als back-up. In de map van de repo:

```bash
npm install
```

```bash
node scripts/export-data.mjs
```

   Het bestand komt in `export/`. Bewaar het op een veilige plek; het gaat niet mee naar GitHub of naar de hosting.
3. **Authentication**, tabblad *Sign-in method*: zet *E-mail/wachtwoord* aan.
4. **Authentication**, tabblad *Users*: maak per jager een account met het e-mailadres van de jager en een willekeurig wachtwoord. De jager kiest daarna zelf een wachtwoord via "Wachtwoord vergeten?" in de app. Kopieer per account de *User UID*.
5. **Firestore Database**: maak een collectie `members`. Per jager een document met als ID die UID, en twee velden van het type string: `name` (de naam) en `role` (`lid`, `bewerker` of `beheerder`). Begin met jezelf als `beheerder`.
   - *lid*: kijken en notities schrijven
   - *bewerker*: ook tellen, pinnen zetten en tekenen
   - *beheerder*: ook leden beheren
6. **Nieuwe app uitrollen**, zie hierboven, en aanmelden op https://jacht-visputje.web.app. Kijk na of je alles ziet.
7. **Regels uitrollen**:

```bash
npx firebase-tools deploy --only firestore:rules
```

   Vanaf dan kan alleen een aangemelde jager met een document in `members` nog iets zien. De oude app op GitHub Pages werkt dan niet meer: geef iedereen de nieuwe link.

Een nieuwe jager later toevoegen: stap 4 en 5 voor die persoon. Iemand uitsluiten: het document van die persoon in `members` verwijderen, of het account uitschakelen in *Authentication*.

## Configuratie

- Firebase-project: `jacht-visputje`. De configuratie in `js/firebase-config.js` is geen geheim; wie wat mag, regelen de databaseregels in `firestore.rules`.
- Lettertypes: Big Shoulders Text en IBM Plex, SIL Open Font License 1.1, zie `fonts/LICENSE-*.txt`.
