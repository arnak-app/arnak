/* Arnak · personal settings — TEMPLATE.
   Copy this file to personal.js and fill in your own details. personal.js is listed in .gitignore, so it never gets committed.
   Everything personal the app shows or tells its AI assistant comes from here. */
window.ARNAK_ME = {
  name: 'Your Name',            // shown in the side menu and the phone "More" sheet
  firstName: 'Name',            // used in greetings ("ברוך שובך, …")
  nameEn: 'Name',               // used in the AI assistant's tool descriptions
  email: 'you@example.com',
  photo: '',                    // profile picture as a data: URL (leave empty for none)
  sheetId: 'YOUR_GOOGLE_SHEET_ID', // the "Money Tracker" Google Sheet (see docs/setup.md)
  /* money that only passes through you (e.g. tuition someone pays via your account): left out of income, spending and alerts */
  passThrough: /tuition|PASS_THROUGH_KEYWORD/i,
  /* card faces by last 4 digits; image files sit next to this file */
  cardOrder: ['0000', '1111'],   // order of the card tiles on the phone
  cards: {},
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
  pensionSource: 'Cover',
  ai: {
    tone: 'roast', goals: ['cut waste', 'invest more'],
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
