/* The fictional US household (demo/us). Everything here is invented. */
window.ARNAK_ME = {
  name: 'Riley Bennett', firstName: 'Riley', nameEn: 'Riley', email: 'riley@example.com', photo: '', sheetId: 'YOUR_GOOGLE_SHEET_ID',
  region: { language: 'en', currency: 'USD', country: 'US', timeZone: 'America/Denver', dateFormat: 'MDY' },
  bankName: 'Clearwater Bank', brokerName: 'Northway Brokerage',
  passThrough: /^Transfer to (savings|Northway)/i, cardBills: /Cardinal Card payment/i,
  cardOrder: ['4417', '8062'], cards: { 4417: { name: 'Everyday card', src: 'personal/card-everyday.svg' }, 8062: { name: 'Travel card', src: 'personal/card-travel.svg' } },
  alerts: [],
  places: {
    P: { home: ['Denver', 'US', 39.74, -104.99], newyork: ['New York', 'US', 40.71, -74.0], lisbon: ['Lisbon', 'PT', 38.72, -9.14], porto: ['Porto', 'PT', 41.15, -8.61], tokyo: ['Tokyo', 'JP', 35.68, 139.69], kyoto: ['Kyoto', 'JP', 35.01, 135.77] },
    KW: [['lisbon', 'lisbon'], ['alfama', 'lisbon'], ['porto', 'porto'], ['brooklyn', 'newyork'], ['manhattan', 'newyork'], ['tokyo', 'tokyo'], ['kyoto', 'kyoto']],
    ONLINE: ['streamly', 'tunewave', 'cloudnest', 'pixelsmith', 'daily ledger', 'mindful minutes', 'altitude airways', 'stayfold', 'mealcrate'],
  },
  placeDefaults: { US: 'home', PT: 'lisbon', JP: 'tokyo' },
  ai: { owner: "Riley's", investing: 'INVESTING: Riley invests every month in broad index funds and holds a few single stocks. ', note: '', accountSince: 'since the account opened', accountNotes: [], withdrawalNote: '', pensionFacts: ['- The 401(k) gets 8% of pay and a 4% employer match.'] },
};
