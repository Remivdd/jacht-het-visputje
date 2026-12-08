// All user-facing text that the code produces. Static labels live in index.html.

/** A number with a decimal comma, as written in Dutch (L8). */
export function decimal(n, digits) {
  return n.toFixed(digits).replace('.', ',');
}

export const TEXT = {
  mapLoadFailed: 'Kaart laden mislukt. Controleer je verbinding en herlaad de app.',

  syncFailed: 'Synchroniseren mislukt',
  saveFailed: 'Opslaan mislukt',
  saved: 'Opgeslagen',

  field: 'Veld',
  unknownCrop: 'Onbekend gewas',
  cropNote: 'Gewas op basis van de Vlaamse landbouwperceelsregistratie (jaarlijkse aangifte), dus het kan intussen gewijzigd zijn. Klopt het niet meer? Zet het juiste gewas gewoon in de notitie hierboven.',
  countButtonHtml: '&#128007; Telling',

  pinPlaced: 'Pin geplaatst',
  pinTapMap: 'Tik op de kaart om een pin te plaatsen',
  newPin: 'Nieuwe pin',
  editPin: 'Pin bewerken',
  descriptionPlaceholder: 'Beschrijving...',
  noDescription: 'Geen beschrijving',
  place: 'Plaatsen',
  edit: 'Bewerken',
  save: 'Opslaan',
  delete: 'Verwijder',

  arrow: 'Pijl',
  dot: 'Bolletje',
  arrowTapEnd: 'Tik nu op het eindpunt van de pijl',

  pond: 'Vijver',
  pondPlaceholder: 'bv. naam, diepte, opmerkingen...',

  lockClose: 'Slotje sluiten',
  lockOpen: 'Bewerken ontgrendelen',
  locked: 'Vergrendeld',
  unlocked: 'Ontgrendeld. Sluit het slotje als je klaar bent.',
  wrongCode: 'Foute code',

  geoSearching: 'Bezig met zoeken naar je locatie...',
  geoUnsupported: 'Geolocatie wordt niet ondersteund door deze browser.',
  geoDenied: 'Locatietoegang geweigerd. Zet dit aan in je browser- of telefooninstellingen.',
  geoNoSignal: 'Kan geen locatie bepalen (geen GPS-signaal).',
  geoTimeout: 'Locatie zoeken duurt te lang, probeer het opnieuw.',
  geoUnavailable: (code) => 'Locatie niet beschikbaar (code ' + code + ').',
  geoOutside: (km) => 'Locatie gevonden, maar je bent nog ' + decimal(km, 1) + ' km van het jachtgebied.',
};
