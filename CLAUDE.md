# CLAUDE.md

Jacht Het Visputje is een kaart-app voor de jacht in Wervik (velden, tellingen, pinnen, tekeningen, live locatie), gebouwd als statische PWA met Firebase.

## Lees eerst

`docs/build-prompt.md`, daarna `docs/requirements.md` en `docs/flow.md`. De specificatie is de bron van waarheid: pas ze niet stilzwijgend aan, meld afwijkingen.

## Commando's

- Lokaal draaien: `python3 -m http.server 8000` in de root, dan http://localhost:8000
- Unit tests: `npm test` (ingebouwde testrunner van Node, geen packages)
- Browsertest tegen een nep-database: `npm run e2e`, of `node tests/e2e/scenario.cjs <map> <uitvoermap>` om twee versies te vergelijken
- Browsertest tegen de emulators, met de regels: `npm run e2e:emulator` (Java nodig)
- Databaseregels testen: `npm run test:rules` (Java nodig)
- Uitrollen doet alleen Remi: `npx firebase-tools deploy --only hosting`, en de regels met `--only firestore:rules`

## Harde regels

- Nooit gegevens in de echte Firestore wijzigen of verwijderen. Tests draaien tegen de nep-database (`tests/e2e/fake-firebase-*.js`) of de emulator.
- Bestaande collecties, veldnamen en het coördinatenstelsel van `WORLD` blijven behouden.
- Code, commentaar en commits in het Engels; documentatie en schermteksten in het Nederlands.
- Geen gedachtestreepjes (em-dash of en-dash) als leesteken in Nederlandse teksten.
- Geen framework en geen build-stap (ADR 0001).
