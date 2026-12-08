# Voortgang

| Mijlpaal | Status | Opmerking |
|---|---|---|
| Spec en plan | klaar voor nalezing | `requirements.md`, `flow.md`, ADR 0001 en 0002, analyse |
| 0. App terug aan de praat | **wacht op Remi** | Firestore-regels aanpassen in de console. Op 08/12/2026 weigert de database nog alles. |
| 1. Opsplitsen | klaar, te reviewen | Zie hieronder |
| 2. Robuust | niet gestart | |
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

## Open vragen

- ADR 0001: akkoord met een statische PWA met Firebase in plaats van .NET? *(Remi: "begin maar", 08/12/2026)*
- AUTH-03: mag iedereen met de link kijken, of alleen aangemelde jagers?
- AUTH-04 en AUTH-05: eigen account per jager en de drie rollen, akkoord?
- CNT-05: tellingen per seizoen of per teldatum bijhouden?
- De app staat nu op GitHub Pages. Pas na de verhuizing naar Firebase Hosting kan de repo privé.
