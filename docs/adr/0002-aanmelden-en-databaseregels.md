# ADR 0002: Aanmelden met Firebase Authentication en rollen in de databaseregels

**Status:** voorgesteld

## Context

Vandaag zijn er twee problemen:

1. De database stond in de **testmodus** van Firebase. Die laat 30 dagen alles toe en sluit dan alles af. Dat gebeurde rond 17/10/2026: sindsdien kan de app niets meer lezen of opslaan.
2. Het **slotje** werkt alleen in de app. De code staat leesbaar in de publieke broncode, en de database zelf controleert niets. Wie de projectgegevens kent, kan alles wijzigen of wissen.

## Beslissing

- **Firebase Authentication met e-mail en wachtwoord.** De beheerder maakt per jager een account aan in de Firebase-console. Geen zelfregistratie.
- **Rollen in een collectie `members`**, document-id = uid van de gebruiker, veld `role`: `lid`, `bewerker` of `beheerder`. Alleen een beheerder kan `members` wijzigen.
- **Databaseregels, standaard dicht:**
  - lezen: alleen leden (AUTH-03, voorstel);
  - notities (`fields.notes`, `water.notes`): elk lid;
  - tellingen, pinnen, tekeningen: bewerker of beheerder;
  - een veld als `createdBy` of `updatedBy` moet gelijk zijn aan de aangemelde gebruiker;
  - definitief verwijderen: alleen beheerder (DAT-01);
  - al de rest: geweigerd.
- De regels staan in `firestore.rules` en worden getest met de Firebase-emulator, lokaal en in CI.
- Het slotje met code verdwijnt. In de plaats: aanmelden, één keer per toestel.

## Waarom e-mail en wachtwoord, en geen e-maillink of Google

Op een iPhone draait een app die op het beginscherm staat **los van Safari**. Een aanmeldlink uit een mail opent in Safari, niet in de geïnstalleerde app, en aanmelden met Google via een pop-up werkt daar ook onbetrouwbaar. E-mail en wachtwoord werkt overal en blijft aangemeld.

## Alternatieven

- **Eén gedeeld account voor de hele jacht.** Eenvoudiger, maar je weet niet wie wat deed (DAT-04) en je kunt één jager niet uitsluiten zonder iedereen een nieuw wachtwoord te geven.
- **Anoniem aanmelden.** Iedereen kan dat, dus het beschermt niets.
- **Gewoon open laten zonder vervaldatum.** Werkt meteen en is de tijdelijke oplossing (mijlpaal 0), maar dan kan iedereen alles wissen.

## Gevolgen

- De beheerder moet in de Firebase-console "E-mail/wachtwoord" aanzetten en accounts aanmaken (eenmalig, beschreven in de README).
- Bestaande gegevens blijven gewoon staan; de regels veranderen alleen wie erbij mag.
- Firebase Authentication is gratis binnen het Spark-plan voor dit aantal gebruikers.
