// All user-facing text that the code produces. Static labels live in index.html.

/** A number with a decimal comma, as written in Dutch (L8). */
export function decimal(n, digits) {
  return n.toFixed(digits).replace('.', ',');
}

export const TEXT = {
  mapLoadFailed: 'Kaart laden mislukt. Controleer je verbinding en herlaad de app.',

  // Connection status in the header (SYN-03), one text per state of sync-status.js.
  // Short, so it fits next to the title on a phone; a tap shows the explanation.
  sync: {
    ok: 'Verbonden',
    connecting: 'Verbinden...',
    sending: 'Versturen...',
    offline: 'Offline',
    offlinePending: 'Niet verstuurd',
    denied: 'Geen toegang',
    error: 'Niet verbonden',
  },
  syncHelp: {
    ok: 'Verbonden. Wijzigingen worden meteen gedeeld met de andere toestellen.',
    connecting: 'Bezig met verbinden. Je ziet intussen de laatst gekende gegevens.',
    sending: 'Je wijzigingen worden verstuurd.',
    offline: 'Geen verbinding. Je ziet de laatst gekende gegevens.',
    offlinePending: 'Geen verbinding. Je wijzigingen staan op dit toestel en worden verstuurd zodra er bereik is.',
    denied: 'Geen toegang tot de gegevens. Vraag de beheerder om de databaseregels na te kijken.',
    error: 'De verbinding met de database is weggevallen. Herlaad de app.',
  },
  syncDenied: 'Geen toegang tot de gegevens. Vraag de beheerder om de databaseregels na te kijken.',
  syncFailed: 'Synchroniseren mislukt. Herlaad de app.',
  saveFailed: (e) => (e && e.code === 'permission-denied'
    ? 'Niet opgeslagen: geen toegang tot de database.'
    : 'Niet opgeslagen. Probeer het opnieuw.'),
  saved: 'Opgeslagen',
  savedOffline: 'Bewaard. Wordt verstuurd zodra er bereik is.',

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
