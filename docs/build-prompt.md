# Bouwprompt: herwerking Jacht Het Visputje

## Doel en "klaar"

De app werkt opnieuw, veilig en offline, met dezelfde functies als vandaag. Klaar betekent: alle mijlpalen afgevinkt in `progress.md`, alle tests groen (logica en databaseregels), de app getest op gsm-formaat in de browser, en bestaande gegevens intact.

## Lees eerst, in deze volgorde

1. `docs/requirements.md` (wint bij tegenspraak)
2. `docs/flow.md`
3. `docs/adr/`
4. `docs/analyse/huidige-app.md`
5. `docs/progress.md`

## Vaste keuzes (niet heroverwegen)

- Statische PWA met Firebase, geen .NET, geen framework, geen build-stap (ADR 0001).
- Aanmelden met e-mail en wachtwoord, rollen in `members` (ADR 0002).
- Bestaande collecties en veldnamen blijven (`fields`, `pins`, `drawings`, `water`; `hazen`, `patrijzen`, `fazanten`).
- Kaartcoördinaten blijven in het assenstelsel van `WORLD`.
- Tests met de ingebouwde testrunner van Node (`node --test`) en de Firebase-emulator. Geen andere packages tenzij nodig.
- CI met GitHub Actions, elke action gepind op een commit-SHA.

## Mijlpalen

0. **App terug aan de praat (Remi, in de Firebase-console).** Tijdelijke regels zonder vervaldatum. Geen code.
1. **Opsplitsen zonder gedragswijziging.** `index.html`, `css/app.css`, `js/` in modules (`map`, `store`, `ui`, `geo`, `texts`, `firebase`), `data/world.json`. Lettertypes lokaal. README, CI met een eerste test. Controle: screenshots voor en na zijn gelijk.
2. **Robuust.** Verbindingsstatus en duidelijke foutmeldingen (SYN-03), atomaire tellingen (CNT-04), kaart springt niet meer terug (MAP-06), offline cache van Firestore (SYN-02, gegevens). Daarnaast de fouten uit de analyse: pin bewerken (M5), slotje achter het paneel (M6), tekenbalk op gsm (L6), tekens verliezen in de beschrijving (L7), decimale komma (L8).
3. **Beveiliging.** Aanmelden, rollen, `firestore.rules` met tests, slotje weg (AUTH-01 tot AUTH-05). Vooraf: export van alle gegevens.
4. **Gegevens veilig.** Prullenbak met ongedaan maken, export voor de beheerder, wie en wanneer (DAT-01 tot DAT-04).
5. **Offline app.** Service worker die de app, de kaartgegevens en de tegels bewaart (SYN-02, kaart). Versie onderaan (NFR-06).
6. **Open punten**, pas na akkoord: tellingen per seizoen (CNT-05), script voor de kaartgegevens (NFR-07).

Nieuwe wensen van Remi (09/12/2026), in deze volgorde voor mijlpaal 4 en 5:

7. **Traques en tellingen tonen.** Traquenummers met kleur (TRQ-01 tot TRQ-04). Tellingen standaard niet op de kaart, een overzicht om ze te tonen, diertjes naast het aantal (CNT-03).
8. **Tellingen per datum.** Een telling starten, verder tellen, afsluiten met een eindtotaal, overzicht (CNT-05 tot CNT-09). Nieuwe collectie en regels; oude tellingen blijven.
9. **Afdrukken naar pdf** (PRT-01, PRT-02).
10. Daarna, wat Remi kiest uit de inspiratie: jachtdag plannen, afschot per traque, standplaatsen en veiligheidszones, wind en zon, dichtheid per 100 ha, export naar Excel.

## Werklus

- Kleine stappen. Na elke wijziging de gerichte tests draaien en de app in de browser bekijken.
- Mijlpaal af: commit op de featurebranch (conventional commits, Engels), `progress.md` bijwerken, kort tonen wat er veranderde, vragen of Remi een beveiligings- en codecheck wil.

## Harde grenzen

- Nooit naar `main` pushen, niet force-pushen, niets mergen, niets uitrollen.
- Nooit gegevens in de echte Firestore wijzigen of verwijderen. Tests draaien tegen de emulator.
- Geen migratie van bestaande gegevens zonder export vooraf en uitdrukkelijk akkoord.
- Firestore-regels en Firebase-instellingen past alleen Remi aan in de console; de repo bevat de voorgestelde versie.
- Geen geheimen en geen persoonsgegevens in de repo.

## Stopcondities

- Open beslissing: noteren in `progress.md`, de eenvoudigste veilige optie kiezen en doorgaan.
- Drie mislukte pogingen: noteren en doorgaan met de volgende stap.
- Op het einde: een draft pull request.
