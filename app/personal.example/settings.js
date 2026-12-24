/* Arnak · personal settings — TEMPLATE.
   Copy the folder personal.example to personal and fill in your own details there. app/personal/ is listed in .gitignore, so it never gets committed.
   Everything personal the app shows or tells its AI assistant comes from here. */
window.ARNAK_ME = {
  name: 'Your Name',            // shown in the side menu and the phone "More" sheet
  firstName: 'Name',            // used in greetings ("ברוך שובך, …")
  nameEn: 'Name',               // used in the AI assistant's tool descriptions
  email: 'you@example.com',
  photo: '',                    // profile picture as a data: URL (leave empty for none)
  sheetId: 'YOUR_GOOGLE_SHEET_ID', // the "Money Tracker" Google Sheet (see docs/setup.md)
  /* language and region. Leave out what you don't need: without it the app is in Hebrew, in shekels, on Israel time.
     currency: the one your Sheet is kept in. It changes the sign on the screen and never converts an amount. The language can also be changed in the app's Settings.
     dateFormat, for short dates in numbers: 'DMY', 'MDY' or 'YMD' */
  /* dateFormat also says how to read dates in the Sheet that aren't 2026-12-31. decimal: ',' if amounts are written 1.234,56 */
  // region: { language: 'en', currency: 'USD', country: 'US', timeZone: 'America/New_York', dateFormat: 'MDY', decimal: '.' },
  /* money that only passes through you (e.g. tuition someone pays via your account): left out of income, spending and alerts */
  passThrough: /tuition|PASS_THROUGH_KEYWORD/i,
  /* card faces by last 4 digits; put the image in this folder and write its path: 'personal/card-1.jpg' */
  cardOrder: ['0000', '1111'],   // order of the card tiles on the phone
  cards: {},
  /* optional, only when the usual rules don't fit. Leave out what you don't need. */
  // hiddenCards: ['2222'],                        // never show these cards, even when they are used
  // accounts: { 'Account as written in the Sheet': 'bank' },   // bank | invest | pension, when the words in Investments don't say it. Not for 'Excellence · Name (SYMBOL)': the Ledger lists those
  // bankName: 'בנק לדוגמה', brokerName: 'Broker',  // names on the screens
  // cardBills: /MY CARD COMPANY/i,                // more words that mark a card's monthly bill in the bank account
  // limits: { unusual: 75, repeat: 15 },          // alerts: the smallest big purchase, and the smallest amount checked for being charged twice
  // pensionSource: 'Cover',                       // the app or report your pension details come from, named beside them
  // placeSigns: { '¥': 'CN' },                    // a currency sign two countries share: whose it is on the map (JP if left out)
  // removedPages: ['globe'],                      // pages you don't have at all: globe, subs, ins, pension, year, stocks, bank (summary always stays)
  // pages: [{ id: 'my-goals', name: 'Goals', icon: '<circle cx="12" cy="12" r="8"></circle>' }],   // pages of your own; extra.js fills them
  // book: true,                                   // use the investment book: accounts in several currencies, and debts, from the tabs in docs/book.md
  /* fixed alerts that show from a date on (optional) */
  alerts: [
    // { from: '2027-01-31', alert: { key: 'example-1', kind: 'due', title: 'Something to renew', sub: 'Details', date: '2027-01-31' } },
  ],
  /* spending map: P = places [label, country code, lat, lon], KW = [merchant keyword, place key], ONLINE = online-only merchants */
  places: {
    P: { home: ['בית', 'IL', 32.08, 34.78], telaviv: ['תל אביב', 'IL', 32.08, 34.78], paris: ['פריז', 'FR', 48.86, 2.35] },
    KW: [['tel aviv', 'telaviv'], ['paris', 'paris']],
    ONLINE: ['amazon', 'netflix', 'spotify'],
  },
  placeDefaults: { IL: 'home', FR: 'paris' }, // country -> place used when a purchase has no better match
  /* facts for the AI assistant ("שאל את ארנק"). Plain English sentences about you; never secrets. */
  /* optional: assumptions of the comparison with index funds (investments page). Leave out what you want worked out from your own trades.
     taxRate: capital gains tax. fx: the bank's or broker's margin on a dollar conversion. trade: $ per foreign trade.
     buy / sell: commission of an Israeli fund, as a share. The same four can be set for one fund: hedged, CSPX, CNDX, IWDA */
  /* optional: funds to compare the investment book with (docs/book.md), instead of the ones for your country. A symbol, or a fund of your own; its prices go in the Prices tab */
  // compareFunds: ['VWRP', { symbol: 'MYFUND', name: 'My fund', currency: 'EUR', dividends: 'reinvested' }],
  // compare: { taxRate: 0.25, costs: { fx: 0.002, trade: 5, buy: 0, sell: 0.001, IWDA: { fx: 0 } } },
  // optional: replaces the 'worth checking' fee note on the Harel card (e.g. the status of a fee request)
  harelFeeNote: '',
  ai: {
    /* how it speaks: 'neutral' (default), 'warm', 'direct' or 'roast' (jokes about bad spending) */
    // tone: 'neutral',
    /* your own goals and what you want help with. Without them it assumes none */
    // goals: ['pay off the car loan by June'], wants: ['a monthly look at subscriptions'], cushion: 'three months of spending',
    owner: "the owner's",       // fills: "the assistant inside Arnak, <owner> personal money app"
    investing: 'INVESTING: describe your investment account and approach here (what you hold, long-term vs. trading, your risk). ',
    note: 'Note: describe any money that only passes through you here; it is left out of income and spending below.\n',
    accountSince: 'since the account opened',
    accountNotes: [
      '- optional notes about your investment account history',
    ],
    withdrawalNote: '',        // optional: what a withdrawal costs you (which fund is sold, tax), told to the assistant next to the list of withdrawals
    pensionFacts: [
      '- optional facts about your pension, savings funds and insurance',
    ],
  },
};
