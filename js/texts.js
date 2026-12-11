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
  // The rules refuse a count below zero: someone else lowered it at the same moment.
  countConflict: 'Niet opgeslagen: iemand anders paste deze telling net aan.',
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

  splitHint: 'Tik twee punten: de lijn loopt erdoor, over het hele veld.',
  splitSecond: 'Tik nu het tweede punt.',
  splitMisses: 'Deze lijn snijdt het veld niet in twee. Probeer opnieuw.',
  splitDone: 'Veld gesplitst. Tik een deel aan om er een traque aan te geven.',
  splitMoved: 'Lijn verschoven.',
  splitCleared: 'Het veld is weer één geheel.',
  splitPart: (part) => 'Gesplitst veld: je bewerkt deel ' + part + '. Tik het andere deel aan voor zijn traque.',
  splitPartLid: (part) => 'Gesplitst veld: dit is deel ' + part + '.',
  traqueInvalid: 'Typ de dag en een letter, bv. 1A of 2C, of maak het vak leeg.',
  traqueSaved: (code) => (code === null ? 'Veld zit in geen traque meer' : 'Veld zit in traque ' + code),
  dayName: (day) => 'Dag ' + day,
  dayHide: (day) => 'Traques van dag ' + day + ' verbergen',
  dayShow: (day) => 'Traques van dag ' + day + ' tonen',

  // Overview of the counts (CNT-05 to CNT-09).
  speciesName: { hazen: 'Hazen', patrijzen: 'Patrijzen', fazanten: 'Fazanten' },
  legacyCountName: 'Oude telling',
  countNoDate: 'Zonder datum, van voor de tellingen per datum',
  countOpen: 'Open',
  countClosed: 'Afgesloten',
  countFields: (n) => (n === 1 ? '1 veld' : n + ' velden'),
  // Turning the old count into the count of September 2026 (CNT-13).
  legacyFixWhat: (name, date, t) => 'De oude telling wordt "' + name + '" van ' + date + ', afgesloten: '
    + t.hazen + ' hazen (de oude fazanten), ' + t.patrijzen + ' patrijzen, 0 fazanten, op '
    + (t.fields === 1 ? '1 veld' : t.fields + ' velden') + '. Daarna verdwijnt "Oude telling" uit het overzicht.',
  legacyFixTraques: (given, kept, skipped) => [
    'De oude getallen bij hazen worden traques van dag 1: 1 wordt 1A, 2 wordt 1B, enzovoort.',
    given === 1 ? '1 veld krijgt zo een traque.' : given + ' velden krijgen zo een traque.',
    kept ? (kept === 1 ? '1 veld heeft al een andere traque en houdt die.' : kept + ' velden hebben al een andere traque en houden die.') : '',
    skipped ? (skipped === 1 ? '1 veld heeft een getal boven 26 en krijgt geen traque.' : skipped + ' velden hebben een getal boven 26 en krijgen geen traque.') : '',
  ].filter(Boolean).join(' '),
  legacyFixKept: (code) => code + ' (blijft)',
  legacyFixOffline: 'Omzetten kan alleen met verbinding.',
  legacyFixBusy: 'Bezig met omzetten...',
  legacyFixDone: (name) => 'Omgezet. "' + name + '" staat bij de tellingen.',
  legacyFixFailed: (e) => (e && e.code === 'permission-denied'
    ? 'Niet omgezet: de database weigert het. Er is niets veranderd aan de oude telling.'
    : 'Niet omgezet. Probeer het opnieuw; er is niets dubbel bewaard.'),
  // The whole counted area, the fields in between included (CNT-12): "gebied 63,2 ha".
  hectares: (ha) => (Math.round(ha * 10) / 10).toFixed(1).replace('.', ',') + ' ha',
  countArea: (ha) => 'gebied ' + TEXT.hectares(ha),
  countsEmpty: 'Nog geen tellingen.',
  countShown: 'Op de kaart. Tik om te verbergen.',
  countTapToShow: 'Tik om op de kaart te tonen.',
  countingHere: 'Je telt hierin op dit toestel',
  countResume: 'Verder tellen',
  countClose: 'Afsluiten',
  countReopen: 'Opnieuw openen',
  countReopened: 'Telling staat weer open',
  countDateInvalid: 'Kies een geldige datum.',
  countStarted: (name) => 'Telling "' + name + '" gestart. Tik op een veld om te tellen.',
  countResumed: (name) => 'Je telt verder in "' + name + '". Tik op een veld.',
  countEnded: (name) => 'De telling "' + name + '" is afgesloten.',
  countSummaryAsk: 'Telling afsluiten?',
  countSummaryAskHint: 'Na het afsluiten kan niemand nog in deze telling tellen. Dit is het totaal tot nu toe.',
  countSummaryClosed: 'Telling afgesloten',
  countSummaryEnd: 'Dit is het eindtotaal van de telling.',
  countSummaryDone: 'Sluiten',
  countNothingCounted: 'Er is niets geteld.',
  countsNeedRules: 'Tellingen per datum werken pas als de beheerder de nieuwe databaseregels publiceert.',
  // The counters in the field panel.
  countingIn: (name, date) => 'Telling: ' + name + ' · ' + date,
  countViewing: (name) => 'Je bekijkt: ' + name + '. Tellen kan alleen in een open telling.',
  countNoneHere: 'Er loopt geen telling op dit toestel. Start een telling of tel verder in een open telling.',
  countNoneLid: 'Kies een telling bij Tellingen om ze hier te bekijken.',
  countOpenPanel: 'Naar Tellingen',

  pond: 'Vijver',
  pondPlaceholder: 'bv. naam, diepte, opmerkingen...',

  // Sign-in and roles (AUTH-04, AUTH-05).
  authError: (code) => {
    switch (code) {
      case 'auth/invalid-credential':
      case 'auth/invalid-login-credentials':
      case 'auth/wrong-password':
      case 'auth/user-not-found':
      case 'auth/invalid-email':
        return 'Naam of wachtwoord klopt niet.';
      case 'auth/missing-password':
      case 'auth/missing-email':
        return 'Vul je naam of e-mail en je wachtwoord in.';
      case 'auth/too-many-requests':
        return 'Te veel pogingen. Probeer het over enkele minuten opnieuw.';
      case 'auth/network-request-failed':
        return 'Geen verbinding. Aanmelden kan alleen met bereik, daarna blijf je aangemeld.';
      case 'auth/user-disabled':
        return 'Dit account is uitgeschakeld. Vraag het aan de beheerder.';
      default:
        return 'Aanmelden mislukt. Probeer het opnieuw.';
    }
  },
  account: {
    checking: 'Even geduld...',
    notActivated: 'Je bent aangemeld, maar je account is nog niet geactiveerd. Vraag de beheerder om je toe te voegen.',
    denied: 'Geen toegang tot de gegevens. Vraag de beheerder om de databaseregels na te kijken.',
    error: 'De gegevens konden niet geladen worden. Herlaad de app.',
  },
  resetNeedsEmail: 'Vul eerst je e-mailadres in.',
  resetForName: 'Bij een gebruikersnaam stelt de beheerder een nieuw wachtwoord in.',
  resetSent: 'Als dit adres gekend is, krijg je een mail om een nieuw wachtwoord te kiezen.',
  roleLabel: { lid: 'Lid', bewerker: 'Bewerker', beheerder: 'Beheerder' },
  noEditRight: 'Daarvoor heb je bewerkrecht nodig. Vraag het aan de beheerder.',

  // Backup for the beheerder (DAT-02).
  exportStart: 'Back-up maken',
  exportBusy: 'Gegevens ophalen...',
  exportSave: 'Back-up bewaren',
  exportContents: (counts) => {
    const words = {
      fields: ['veld', 'velden'], pins: ['pin', 'pinnen'], drawings: ['tekening', 'tekeningen'], water: ['vijver', 'vijvers'],
      counts: ['telling', 'tellingen'], countEntries: ['getelde veld', 'getelde velden'], members: ['lid', 'leden'],
    };
    return Object.entries(words)
      .filter(([name]) => counts && typeof counts[name] === 'number')
      .map(([name, [one, more]]) => counts[name] + ' ' + (counts[name] === 1 ? one : more))
      .join(', ');
  },
  exportReady: (contents) => 'Klaar: ' + contents + '. Tik op Back-up bewaren en kies bv. Google Drive.',
  exportDownloaded: (contents) => 'Gedownload: ' + contents + '. Bewaar het bestand op een veilige plek, bv. in Google Drive.',
  exportShared: (contents) => 'Doorgegeven: ' + contents + '. Kijk na of het bestand goed bewaard is.',
  exportOffline: 'Een back-up maken lukt alleen met verbinding.',
  exportFailed: (e) => (e && e.code === 'permission-denied'
    ? 'Back-up mislukt: geen toegang. Alleen een beheerder kan een back-up maken.'
    : 'Back-up mislukt. Probeer het opnieuw.'),

  // Printing (PRT-01, PRT-02).
  printPickHint: 'Kies een dag of een traque, of tik de velden aan die je wilt afdrukken.',
  printPicked: (n) => (n === 1 ? '1 veld gekozen.' : n + ' velden gekozen.') + ' Tik een veld nog eens aan om het weg te laten.',
  printNoTraques: 'Er zijn nog geen traques. Tik de velden aan.',
  printDefaultTitle: 'Jachtdag',
  printNoCount: 'Geen telling',
  printLoading: 'Kaart laden...',
  printGo: 'Afdrukken of pdf',
  printFieldCount: (n) => (n === 1 ? '1 veld' : n + ' velden'),
  printTraqueCount: (n) => (n === 1 ? '1 traque' : n + ' traques'),
  printTraque: (n) => 'Traque ' + n,
  printNoTraque: 'Zonder traque',
  printContinued: ' (vervolg)',
  printColumns: ['Veld', 'Beschrijving'],
  printSpeciesShort: { hazen: 'Haas', patrijzen: 'Patr.', fazanten: 'Faz.' },
  printNorth: 'N',
  printMadeOn: (date) => 'Jacht Het Visputje, afgedrukt op ' + date,
  printCountLine: (name) => 'Telling: ' + name,
  printTotal: 'Totaal',
  printCountArea: 'Geteld gebied',
  printCountedField: 'Geteld veld',
  printCountedFields: (n) => (n === 1 ? '1 veld geteld' : n + ' velden geteld'),
  printCountEmpty: 'In deze telling is nog niets geteld.',
  countPrint: 'Afdrukken',

  geoSearching: 'Bezig met zoeken naar je locatie...',
  geoUnsupported: 'Geolocatie wordt niet ondersteund door deze browser.',
  geoDenied: 'Locatietoegang geweigerd. Zet dit aan in je browser- of telefooninstellingen.',
  geoNoSignal: 'Kan geen locatie bepalen (geen GPS-signaal).',
  geoTimeout: 'Locatie zoeken duurt te lang, probeer het opnieuw.',
  geoUnavailable: (code) => 'Locatie niet beschikbaar (code ' + code + ').',
  geoOutside: (km) => 'Locatie gevonden, maar je bent nog ' + decimal(km, 1) + ' km van het jachtgebied.',
};
