/* Five of the "Make It Yours" ideas, as the setup offers them. Written in docs/ideas/library.json, and only copied here: tests/onboarding.mjs says when the two differ. */
window.ARNAK_IDEAS = {
 "household": {
  "name": {
   "en": "Household",
   "he": "הוצאות משק הבית"
  },
  "shows": {
   "en": "Fixed and changing costs, groceries, energy through the year",
   "he": "הוצאות קבועות ומשתנות, קניות בסופר וחשבונות חשמל לאורך השנה"
  },
  "prompt": {
   "en": "Add a \"Household\" page to my Arnak from my existing purchases and bank lines. Show this month's fixed and changing costs, each beside my usual month, and groceries and energy over the last 12 months. Ask me what counts as fixed.\n\nWork only in my own copy. Ask me what you need, show me a picture before you build, and don't change any existing total. If something is missing, show it as missing, not as zero.",
   "he": "הוסף לארנק שלי עמוד \"הוצאות משק הבית\" על בסיס העסקאות ותנועות הבנק הקיימות. הצג את ההוצאות הקבועות והמשתנות של החודש בהשוואה לחודש טיפוסי אצלי, ואת ההוצאות על סופר וחשמל ב-12 החודשים האחרונים. שאל אותי אילו הוצאות נחשבות קבועות.\n\nעבוד רק על העותק האישי שלי. אם חסר לך מידע, שאל אותי. לפני ביצוע השינויים, הצג לי תצוגה מקדימה. אל תשנה סכומים קיימים. אם נתון חסר, ציין שהוא חסר ואל תציג אפס."
  }
 },
 "real-estate": {
  "name": {
   "en": "Real estate",
   "he": "נדל\"ן"
  },
  "shows": {
   "en": "Value with its date, rent, costs, what is yours after the mortgage",
   "he": "שווי הנכס, הכנסות משכירות, הוצאות וההון העצמי שלך בנכס"
  },
  "prompt": {
   "en": "Add a page for a property I own. Create a tab in my Sheet for its value with a date, rent and costs. Show what is mine after the mortgage, using the loan in my Debts tab. Don't count the property or the loan twice in my net worth.\n\nWork only in my own copy. Ask me what you need, show me a picture before you build, and don't change any existing total. If something is missing, show it as missing, not as zero.",
   "he": "הוסף עמוד לנכס שבבעלותי. צור לשונית חדשה ב-Google Sheets שלי לשווי הנכס ותאריך ההערכה, לשכירות ולהוצאות. הצג את ההון העצמי שלי בנכס: השווי פחות יתרת המשכנתה שכבר רשומה בארנק. ודא שהנכס והמשכנתה לא נספרים פעמיים בשווי הנקי.\n\nעבוד רק על העותק האישי שלי. אם חסר לך מידע, שאל אותי. לפני ביצוע השינויים, הצג לי תצוגה מקדימה. אל תשנה סכומים קיימים. אם נתון חסר, ציין שהוא חסר ואל תציג אפס."
  }
 },
 "trip": {
  "name": {
   "en": "One trip",
   "he": "תכנון תקציב לטיול"
  },
  "shows": {
   "en": "Budget and cost of a trip, by day and kind",
   "he": "תקציב הטיול מול ההוצאות בפועל לפי יום ולפי קטגוריה"
  },
  "prompt": {
   "en": "Add a page for a trip. Ask me for the dates, my budget and what I paid before I left. Show what I spent by day and by kind, and what is left. Let me mark a payment as not part of the trip.\n\nWork only in my own copy. Ask me what you need, show me a picture before you build, and don't change any existing total. If something is missing, show it as missing, not as zero.",
   "he": "הוסף עמוד לתקציב של טיול. שאל אותי מה תאריכי הטיול, מה התקציב ומה שולם מראש. הצג את ההוצאות לפי יום ולפי קטגוריה, ואת היתרה בתקציב. אפשר לי להחריג הוצאות שלא קשורות לטיול.\n\nעבוד רק על העותק האישי שלי. אם חסר לך מידע, שאל אותי. לפני ביצוע השינויים, הצג לי תצוגה מקדימה. אל תשנה סכומים קיימים. אם נתון חסר, ציין שהוא חסר ואל תציג אפס."
  }
 },
 "freelancing": {
  "name": {
   "en": "Freelancing",
   "he": "עצמאים ופרילנסרים"
  },
  "shows": {
   "en": "Invoices sent, paid and late, clients, money put aside for tax",
   "he": "חשבוניות פתוחות, חשבוניות ששולמו, תשלומים באיחור, לקוחות והפרשה למס"
  },
  "prompt": {
   "en": "Add a page for my freelance work. Create a tab for invoices: client, amount, currency, sent, due and paid. Show what is late, what is still expected, and income by client. Ask me what share I put aside for tax and show that amount. Don't give tax advice.\n\nWork only in my own copy. Ask me what you need, show me a picture before you build, and don't change any existing total. If something is missing, show it as missing, not as zero.",
   "he": "הוסף עמוד לעבודה שלי כפרילנס. צור לשונית חשבוניות: לקוח, סכום, מטבע, תאריך הפקה, מועד לתשלום ותאריך תשלום. הצג תשלומים באיחור, תשלומים צפויים והכנסות לפי לקוח. שאל אותי איזה אחוז להפריש למס והצג את הסכום. אל תיתן ייעוץ מס.\n\nעבוד רק על העותק האישי שלי. אם חסר לך מידע, שאל אותי. לפני ביצוע השינויים, הצג לי תצוגה מקדימה. אל תשנה סכומים קיימים. אם נתון חסר, ציין שהוא חסר ואל תציג אפס."
  }
 },
 "work": {
  "name": {
   "en": "Job and salary",
   "he": "עבודה ושכר"
  },
  "shows": {
   "en": "Gross to net, raises, bonus, days off",
   "he": "ברוטו מול נטו, העלאות שכר, בונוסים ויתרת ימי חופשה"
  },
  "prompt": {
   "en": "Add a \"Work\" page. Create a tab where each payslip is one row: gross, tax, other deductions, net, employer contributions and days off left. Show the year so far and my last raise. Match the net amount with the salary that reached my bank, and don't count it as income twice.\n\nWork only in my own copy. Ask me what you need, show me a picture before you build, and don't change any existing total. If something is missing, show it as missing, not as zero.",
   "he": "הוסף עמוד \"עבודה ושכר\". צור לשונית חדשה עם שורה לכל תלוש: ברוטו, מס הכנסה, ניכויים נוספים, נטו, הפרשות מעסיק ויתרת ימי חופשה. הצג את הנתונים המצטברים מתחילת השנה ואת העלאת השכר האחרונה. התאם את הנטו שבתלוש למשכורת שנכנסה לבנק, וודא שהיא לא נספרת פעמיים כהכנסה.\n\nעבוד רק על העותק האישי שלי. אם חסר לך מידע, שאל אותי. לפני ביצוע השינויים, הצג לי תצוגה מקדימה. אל תשנה סכומים קיימים. אם נתון חסר, ציין שהוא חסר ואל תציג אפס."
  }
 }
};
window.ARNAK_IDEAS_AI = "Read first: https://github.com/arnak-app/arnak/blob/main/docs/agent/ideas.md";
