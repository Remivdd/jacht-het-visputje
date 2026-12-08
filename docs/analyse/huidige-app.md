# Analyse van de huidige app (stand 23/09/2026, commit 36de1ab)

## Opbouw

- Eén bestand `index.html` van 530 KB: HTML, CSS, JavaScript en de kaartgegevens samen. De kaartgegevens (`WORLD`) staan op één regel van 472 KB.
- `WORLD` bevat 499 velden (met gewas en jachtgebied), 443 vijvers, 921 straatnamen, 30 luchtfototegels (`tiles_baked/`, 13 MB) en 9 grijze achtergrondtegels (`bg_tiles_grey/`, 5 MB).
- Firestore (project `jacht-visputje`) met de collecties `fields`, `pins`, `drawings` en `water`, sinds 17/09/2026.
- Geen build, geen tests, geen README, geen script om de kaartgegevens opnieuw te maken.

## Bevindingen

### Hoog

- **H1: de database is dicht.** Firestore stond in testmodus (30 dagen open). Sinds ongeveer 17/10/2026 weigert de database elke lees- en schrijfactie ("PERMISSION_DENIED", vastgesteld op 08/12/2026). Daarom lukt tellen niet en zijn pijlen onzichtbaar. De gegevens zijn niet gewist.
- **H2: het slotje beschermt niets.** De code staat leesbaar in de publieke broncode, en de database controleert zelf geen rechten. Wie de projectgegevens uit de broncode haalt, kan alles wijzigen of wissen. *Opgelost in mijlpaal 3 (aanmelden, rollen, databaseregels), actief zodra de regels uitgerold zijn.*
- **H3: verwijderen is definitief, zonder back-up.** Het gratis Firebase-plan maakt geen automatische back-ups. Een verkeerde tik of een kwaadwillige bezoeker kan pinnen en tekeningen voorgoed wissen.

### Middel

- **M1: fouten blijven onzichtbaar.** Lukt het laden van pinnen, tekeningen of vijvernotities niet, dan komt dat alleen in de console. De gebruiker ziet gewoon een lege kaart. *Opgelost in mijlpaal 2: verbindingsstatus en meldingen.*
- **M2: tellingen kunnen verloren gaan.** De app berekent het nieuwe aantal op het toestel en schrijft dat weg. Tellen twee jagers tegelijk op hetzelfde veld, dan overschrijft de ene de andere. Firestore heeft hiervoor een atomaire ophoging (`increment`). *Opgelost in mijlpaal 2.*
- **M3: niets werkt offline.** De lokale cache van Firestore staat niet aan en er is geen service worker. Bovendien verbiedt de pagina de browser om iets te bewaren (`Cache-Control: no-cache`), zodat elke start 530 KB plus tegels downloadt. *Gegevens: opgelost in mijlpaal 2. App en tegels: mijlpaal 5.*
- **M4: de kaart springt terug.** Elke wijziging van de schermgrootte zet de kaart op volledig beeld. Op een gsm gebeurt dat als het toetsenbord opent (een notitie typen) of als je het toestel draait. *Opgelost in mijlpaal 2.*
- **M5: een pin bewerken werkt niet.** Na een tik op "Bewerken" sluit het venster meteen. De klik wordt na het vervangen van de inhoud nog eens gezien als een klik buiten het venster. Gevonden met de browsertest in mijlpaal 1. *Opgelost in mijlpaal 2.*
- **M6: het slotje zit verstopt achter het veldpaneel.** *(Het slotje verdween in mijlpaal 3.)* Op een gsm bedekt het open veldpaneel de slotjesknop. Wie de telling opent, leest "Ontgrendel het slotje", maar kan er niet bij zonder het paneel eerst te sluiten. Dat verklaart mogelijk mee waarom tellen niet lukte. *Opgelost in mijlpaal 2: ontgrendelen kan vanuit het paneel.*

### Laag

- **L1: alles in één bestand.** Moeilijk na te lezen, en elke wijziging geeft een onleesbare diff. *Opgelost in mijlpaal 1.*
- **L2: kaartgegevens niet reproduceerbaar.** Het script dat velden, gewassen en tegels maakte, zit niet in de repo. De gewassen veranderen elk jaar.
- **L3: HTML via `innerHTML`.** Beschrijvingen worden ontsmet door alleen `<` te vervangen. Dat volstaat nu, maar `textContent` is veiliger en eenvoudiger. *Opgelost in mijlpaal 2.*
- **L4: externe lettertypes.** Google Fonts wordt bij elke start opgehaald: werkt niet offline, en stuurt het IP-adres van de gebruiker naar Google (GDPR). Beter lokaal meeleveren. *Opgelost in mijlpaal 1.*
- **L5: Firebase-bibliotheek van een CDN** (versie 10.13.0). Werkt, maar de versie moet nagekeken worden en offline moet ze uit de cache komen. *Bijgewerkt naar 13.4.0 in mijlpaal 2; uit de cache in mijlpaal 5.*
- **L6: de tekenbalk is groot op een gsm.** Hij loopt over drie regels en bedekt bijna een derde van de kaart. *Opgelost in mijlpaal 2.*
- **L7: typen in de veldbeschrijving kan tekens verliezen.** Elke synchronisatie zet het tekstvak terug op de opgeslagen tekst, ook terwijl je nog typt. *Opgelost in mijlpaal 2.*
- **L8: getallen met een punt.** De afstand tot het jachtgebied staat er als "3.4 km" in plaats van "3,4 km". *Opgelost in mijlpaal 2.*

## Wat goed is en blijft

- De kaart zelf: eigen tegels, velden en vijvers als SVG, snel genoeg op een gsm.
- Tikken via `elementFromPoint` en pijlen met twee tikken: bewust gekozen om problemen met iPhone en muis te vermijden (zie commits 354db7b en 7c8c05c).
- Firestore laat geen geneste lijsten toe; tekeningen bewaren punten daarom als lijst van `{x, y}`.
- Locatie blijft op het toestel.
