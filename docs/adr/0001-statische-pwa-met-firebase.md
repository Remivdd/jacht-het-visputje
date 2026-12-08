# ADR 0001: Statische web-app (PWA) met Firebase, geen .NET

**Status:** voorgesteld

## Context

De standaardblauwdruk (`app-opzet.md`) gaat uit van een zakelijke webapplicatie: Blazor Web App (interactive server), ASP.NET Core, SQL Server, Entra ID en hosting op Azure of IIS. De blauwdruk zegt zelf: kies de eenvoudigste aanpak die volstaat, en wijk af als het project te klein is.

Deze app is anders dan een zakelijke webapplicatie:

- Ze wordt gebruikt **in het veld**, op een gsm, vaak met zwak of geen bereik.
- De kern is een **kaart** waarop je verschuift, zoomt en tekent. Dat moet in de browser zelf gebeuren.
- Het is een **kleine groep** jagers, zonder bedrijfsaccounts.
- Ze kost nu **niets**: statische hosting en het gratis Firebase-plan.

## Beslissing

De app blijft een statische web-app die je op het beginscherm installeert (PWA), met Firebase (Firestore en Authentication) als gedeelde database. We nemen uit de blauwdruk over wat hier past:

- spec eerst (`requirements.md`, `flow.md`), ADR's, `progress.md`, een `CLAUDE.md` in de repo;
- de code opgesplitst in kleine modules met één verantwoordelijkheid (kaart, gegevens, schermen, locatie, teksten);
- de database standaard dicht, rollen expliciet toegelaten, regels getest;
- tests voor de logica en de databaseregels, CI met GitHub Actions;
- kleine stappen op een featurebranch, conventional commits, nooit rechtstreeks naar `main`.

## Waarom niet Blazor Server en SQL Server

1. **Geen bereik, geen app.** Blazor Server houdt een vaste verbinding met de server open en verwerkt elke tik op de server. Valt het bereik weg in een veld, dan bevriest de app. Firestore werkt offline verder en synchroniseert later.
2. **De kaart blijft JavaScript.** Verschuiven, zoomen en tekenen moet zonder vertraging in de browser lopen. Met Blazor zou dat via JavaScript-interop gaan: twee talen in plaats van één.
3. **Kosten en beheer.** Een server en SQL-database kosten maandelijks geld en onderhoud (updates, back-ups, certificaten). Voor een handvol jagers staat dat niet in verhouding.
4. **Blazor WebAssembly** lost punt 1 deels op, maar Firebase heeft geen .NET-bibliotheek voor de browser. Dan heb je toch weer een eigen API op een server nodig.

## Gevolgen

- De code is JavaScript, niet C#. Om ze nakijkbaar te houden: geen framework, geen build-stap, kleine modules, commentaar dat het waarom uitlegt, en de logica als pure functies met tests.
- De Firebase-configuratie (`apiKey` enzovoort) staat in de broncode. Dat is geen geheim: ze identificeert alleen het project. De bescherming zit in de databaseregels (ADR 0002). Als extra maatregel kan de sleutel in Google Cloud beperkt worden tot het domein van de app.
- Moet de app ooit koppelen met systemen die wel in .NET draaien, dan komt daar een aparte API voor. Dat is nu niet nodig.
