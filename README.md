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
| `js/sheet.js` | Veldpaneel: traquenummer, beschrijving en telling |
| `js/traques.js` | Traquecodes (1A, 1B, 2A), hun kleur en dag, en bij welke traque een pijl hoort (rekenwerk met tests) |
| `js/traque-days.js` | In de legende de traques per dag tonen of verbergen, onthouden op het toestel |
| `js/field-parts.js`, `js/field-split.js` | Een veld in twee delen splitsen met een lijn (rekenwerk met tests); de lijn tekenen, verslepen en wissen |
| `js/count-area.js` | De lijn rond het getelde gebied van een telling (rekenwerk met tests) |
| `js/login-name.js` | Aanmelden met een naam in plaats van een e-mailadres (met tests) |
| `js/legacy-fix.js`, `js/legacy-fix-panel.js` | Eenmalig: de oude telling omzetten in de telling van september 2026 (met tests); voorbeeld en uitvoeren door de beheerder |
| `js/counts.js`, `js/counts-panel.js` | Tellingen per datum: totalen, volgorde en datums (met tests); het overzicht, starten, verder tellen en afsluiten |
| `js/active-count.js` | De telling waarin dit toestel telt, bewaard op het toestel |
| `js/print-layout.js`, `js/print.js` | Afdrukken: uitsnede, schaal en nummers (rekenwerk met tests); dagen, traques of velden kiezen, het overzicht en een pagina per traque, het afdrukvenster |
| `js/pins.js`, `js/drawings.js`, `js/popover.js` | Pinnen, tekeningen, vijvernotities |
| `js/account.js` | Aanmelden, afmelden en de rol van de aangemelde jager |
| `js/roles.js`, `js/permissions.js` | Wat elke rol mag (rekenwerk met tests, en de toepassing in de app) |
| `js/firebase.js`, `js/firebase-config.js` | Verbinding met Firebase; projectgegevens (geen geheim) |
| `firestore.rules` | Databaseregels: wie mag wat lezen en schrijven, met tests in `tests/rules/` |
| `js/backup.js`, `js/export.js` | Back-upknop van de beheerder; het formaat van het back-upbestand (met tests) |
| `scripts/export-data.mjs` | Dezelfde back-up vanaf een computer (alleen lezen) |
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

Met `--denied` test `node tests/e2e/scenario.cjs . test-results/geweigerd --denied` een database die alles weigert, zoals de echte met verlopen testregels.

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

Sinds mijlpaal 3 meldt elke jager zich aan met een eigen account, en bepaalt de database zelf wie wat mag. Stap 1 tot 4 gebeuren in de [Firebase-console](https://console.firebase.google.com/project/jacht-visputje), in de browser.

Een back-up vooraf kan niet: de testregels van de database zijn verlopen en die weigert nu alles, ook lezen. Dat is geen probleem, want regels publiceren wijzigt geen gegevens. De back-up volgt in stap 6, zodra je weer binnen kunt.

1. **Aanmelden aanzetten.** *Authentication*, tabblad *Sign-in method*: zet *E-mail/wachtwoord* aan (alleen de eerste schakelaar, niet de aanmeldlink zonder wachtwoord). Tabblad *Settings*, *User actions*: vink *Enable create (sign-up)* uit. Dan maak alleen jij accounts aan, niemand anders kan zich registreren.
2. **Je eigen account.** *Authentication*, tabblad *Users*, *Add user*: je e-mailadres en een sterk wachtwoord dat je zelf kiest. Kopieer daarna de *User UID* van dat account.
3. **Jezelf beheerder maken.** *Firestore Database*, tabblad *Data*, *Start collection* in de linkerkolom: collectie-ID `members`. Als document-ID plak je je UID. Voeg twee velden toe, allebei van het type *string*: `name` met je naam en `role` met `beheerder`. Alles in kleine letters, ook de veldnamen: `Role` of `Beheerder` werkt niet.
4. **Regels publiceren.** *Firestore Database*, tabblad *Rules*: vervang alle tekst door de inhoud van [`firestore.rules`](firestore.rules) (op GitHub via de knop *Raw* of het kopieericoon) en klik *Publish*. Vanaf dan kan alleen een aangemelde jager met een document in `members` nog iets zien of doen.
5. **Nieuwe app online zetten.** Kies één van de twee:
   - In de browser: voeg de pull request van deze versie samen met `main` op GitHub. GitHub Pages toont de nieuwe app binnen enkele minuten op https://remivdd.github.io/jacht-het-visputje/. Dat werkt zolang de repo openbaar is.
   - Met een computer met Node.js: zie *Uitrollen naar Firebase Hosting* hierboven. De app staat dan op https://jacht-visputje.web.app, en daarna kan de repo privé.
6. **Aanmelden en back-up maken.** Open de app, meld je aan en kijk na of je tellingen, pinnen en pijlen terug zijn. Tik dan op de accountknop (het poppetje), *Back-up maken*. Op een computer wordt het bestand gedownload; op een gsm tik je daarna op *Back-up bewaren* en kies je bijvoorbeeld Google Drive. Maak zo'n back-up ook voor elke grote wijziging, en af en toe tussendoor.
7. **De andere jagers toevoegen.** Per jager: stap 2 met het e-mailadres van die jager en een willekeurig wachtwoord dat je niet doorgeeft, en stap 3 met de naam en de rol van die jager. De jager kiest daarna zelf een wachtwoord via "Wachtwoord vergeten?" in de app.
   - *lid*: kijken en notities schrijven
   - *bewerker*: ook tellen, pinnen zetten en tekenen
   - *beheerder*: ook leden beheren en back-ups maken

Een gedeeld account, zonder eigen e-mailadres: maak in stap 2 een account met als e-mailadres een naam gevolgd door `@jacht-visputje.firebaseapp.com`, bv. `jacht_visput@jacht-visputje.firebaseapp.com`, en geef het in stap 3 de rol *bewerker*. In de app meld je je dan aan met alleen de naam, `jacht_visput`. Kies een sterk wachtwoord en deel het alleen met de jagers. "Wachtwoord vergeten?" werkt niet voor zo'n account: je past het wachtwoord aan in *Authentication*, *Users*, bij het account. Wat iemand met een gedeeld account doet, staat op naam van dat account, niet van de jager.

Iemand uitsluiten: het document van die persoon in `members` verwijderen, of het account uitschakelen in *Authentication*.

**Bij een nieuwe versie met andere regels.** Verandert `firestore.rules` in een pull request, plak de nieuwe regels dan eerst in de console (stap 4) en voeg pas daarna samen. De nieuwe regels laten alles toe wat de vorige toelieten, dus de app die nu online staat blijft werken. Andersom weigert de database wat de nieuwe app voor het eerst bewaart.

Een back-up kan ook met een computer, in de map van de repo na `npm install`. Het script vraagt je wachtwoord zonder het te tonen, en schrijft hetzelfde bestand als de knop in `export/`:

```bash
node scripts/export-data.mjs --email=jouw@adres.be
```

## Configuratie

- Firebase-project: `jacht-visputje`. De configuratie in `js/firebase-config.js` is geen geheim; wie wat mag, regelen de databaseregels in `firestore.rules`.
- Lettertypes: Big Shoulders Text en IBM Plex, SIL Open Font License 1.1, zie `fonts/LICENSE-*.txt`.
