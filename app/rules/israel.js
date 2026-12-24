/* Arnak · the words that tell what a row of the owner's data is: kinds of accounts, and bank lines that pay a card bill. Hebrew and English together, for Israeli banks, funds and card companies.
   These are not texts of the screen. They are matched against what a bank or a sheet wrote, so they never change with the language of the app, and changing one changes what is counted.
   A rule for one owner belongs in personal/settings.js (accounts, cardBills, passThrough). Another country would get a file of its own beside this one. */
(function (root) {
  const PENSION = /pension|פנסי|gemel|גמל|hishtalmut|השתלמות|study fund|provident|insurance|ביטוח מנהלים|פוליסת חיסכון|חיסכון לכל ילד/i;
  const BANK = /bank account|current account|checking|savings account|\bdeposit|עו["״]ש|עובר ושב|חשבון בנק|פיקדון|פקדון|^cash$|מזומן/i;
  const INVEST = /broker|stock|shares?\b|\betf\b|\bfund\b|\bbonds?\b|portfolio|crypto|bitcoin|תיק|מניות|מניה|אג["״]ח|קרן נאמנות|קרן סל|ברוקר|מסחר|קריפטו|ביטקוין/i;
  const ACCOUNT = /broker|portfolio|\baccount\b|תיק|חשבון|ברוקר|מסחר/i;
  /* what the words mean and how they are combined: core/accounts.js */
  const he = (w) => '(?:^|[^א-ת])[ולבמה]?' + w + '(?![א-ת])', en = (w) => '(?:^|[^a-z])' + w + '(?![a-z])';
  const SURE = new RegExp(['ישראכרט', 'isracard', 'מא?סטרקארד', 'mastercard', he('דיינרס'), en('diners club'), he('לאומי ?קארד'), en('leumi ?card'), he('כרטיסי אשראי'), he('אמריקן אקספרס'), en('american express'), en('amex'), he('פרימיום אקספרס'), en('premium express'), he('מקס איט'), en('max it'), he('ויזה כאל'), he('כאל ויזה'), en('visa cal'), en('cal visa')].join('|'), 'i');
  const SHORT = /^(?:[ולבמה]?(?:כאל|מקס|ויזה|אקספרס)|cal|max|visa|express|diners)$/i, MAX = /^(?:[ולבמה]?מקס|max)$/i, MOVED = /^(?:העברה|transfer)$/i, FEE = /עמל(?:ת|ה|ות)|דמי (?:כרטיס|ניהול)|ריבית|\bfees?\b|commission|interest/i;
  const BILLING = new RegExp('^(?:\\d+|x+\\d*|[ולבמה]?(?:' + 'חיוב|חיובי|לחיוב|חיובים|תשלום|פירעון|פרעון|כרטיס|כרטיסי|כרטיסים|אשראי|הוראת|קבע|הוק|הרשאה|חודשי|חודש|סליקה|בעמ|פיננסים|פיננסי|פיננסית|ישראל|חול|מטח|זהב|פלטינום|עסקי|בנק|לאומי|דיסקונט|פועלים|מזרחי|טפחות|בינלאומי' + ')|card|cards|credit|bill|billing|payment|payments|charge|monthly|direct|debit|finance|financial|ltd|israel|gold|platinum|business|club|standing|order)$', 'i');
  /* names the Watchlist tab is written with. They are stored in the Sheet and in saved choices, so they stay as they are; the screen shows them translated */
  const WATCH = { list: 'ראשית', stocks: 'מניות', funds: 'קרנות', indices: 'מדדים' };
  const API = { PENSION, BANK, INVEST, ACCOUNT, SURE, SHORT, MAX, MOVED, FEE, BILLING, WATCH };
  if (typeof module !== 'undefined' && module.exports) module.exports = API; else root.ArnakRules = API;
})(typeof window !== 'undefined' ? window : globalThis);
