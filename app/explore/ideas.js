/* Ideas for the owner's own AI. Made by tools/ideas.mjs --write from docs/ideas/library.json: change them there. */
window.ARNAK_EXPLORE = {
 "frame": {
  "en": "Work only in my own copy. Ask me what you need, show me a picture before you build, and don't change any existing total. If something is missing, show it as missing, not as zero.",
  "he": "עבוד רק על העותק האישי שלי. אם חסר לך מידע, שאל אותי. לפני ביצוע השינויים, הצג לי תצוגה מקדימה. אל תשנה סכומים קיימים. אם נתון חסר, ציין שהוא חסר ואל תציג אפס."
 },
 "for_ai": "Read first: https://github.com/arnak-app/arnak/blob/main/docs/agent/ideas.md",
 "ideas": {
  "pets": {
   "icon": "pet",
   "name": {
    "en": "Pets",
    "he": "חיות מחמד"
   },
   "shows": {
    "en": "Food, vet, insurance, cost of a year",
    "he": "מזון, וטרינר, ביטוח והעלות השנתית"
   },
   "prompt": {
    "en": "Add a page for my pet's costs, from my existing purchases. Ask me which shops and clinics belong to it. Show food, vet and insurance this month beside a usual month, and the last 12 months.",
    "he": "הוסף עמוד להוצאות על חיית המחמד שלי על בסיס העסקאות הקיימות. שאל אותי אילו חנויות ומרפאות לכלול. הצג את ההוצאות החודש על מזון, וטרינר וביטוח בהשוואה לחודש טיפוסי, ואת 12 החודשים האחרונים."
   }
  },
  "giving": {
   "icon": "gift",
   "name": {
    "en": "Giving",
    "he": "תרומות"
   },
   "shows": {
    "en": "What you gave, by cause and by year",
    "he": "סך התרומות לפי עמותה ולפי שנה"
   },
   "prompt": {
    "en": "Add a page for my donations, from my existing purchases and bank lines. Ask me which names are causes I give to. Show the total for each year, each cause, and the last 12 months. Don't give tax advice.",
    "he": "הוסף עמוד לתרומות שלי על בסיס העסקאות ותנועות הבנק הקיימות. שאל אותי אילו מהתשלומים הם תרומות. הצג את סך התרומות לכל שנה, לכל עמותה ול-12 החודשים האחרונים. אל תיתן ייעוץ מס."
   }
  },
  "real-estate": {
   "icon": "home",
   "name": {
    "en": "Real estate",
    "he": "נדל\"ן"
   },
   "shows": {
    "en": "Value with its date, rent, costs, what is yours after the mortgage",
    "he": "שווי הנכס, הכנסות משכירות, הוצאות וההון העצמי שלך בנכס"
   },
   "prompt": {
    "en": "Add a page for a property I own. Create a tab in my Sheet for its value with a date, rent and costs. Show what is mine after the mortgage, using the loan in my Debts tab. Don't count the property or the loan twice in my net worth.",
    "he": "הוסף עמוד לנכס שבבעלותי. צור לשונית חדשה ב-Google Sheets שלי לשווי הנכס ותאריך ההערכה, לשכירות ולהוצאות. הצג את ההון העצמי שלי בנכס: השווי פחות יתרת המשכנתה שכבר רשומה בארנק. ודא שהנכס והמשכנתה לא נספרים פעמיים בשווי הנקי."
   }
  },
  "work": {
   "icon": "work",
   "name": {
    "en": "Job and salary",
    "he": "עבודה ושכר"
   },
   "shows": {
    "en": "Gross to net, raises, bonus, days off",
    "he": "ברוטו מול נטו, העלאות שכר, בונוסים ויתרת ימי חופשה"
   },
   "prompt": {
    "en": "Add a \"Work\" page. Create a tab where each payslip is one row: gross, tax, other deductions, net, employer contributions and days off left. Show the year so far and my last raise. Match the net amount with the salary that reached my bank, and don't count it as income twice.",
    "he": "הוסף עמוד \"עבודה ושכר\". צור לשונית חדשה עם שורה לכל תלוש: ברוטו, מס הכנסה, ניכויים נוספים, נטו, הפרשות מעסיק ויתרת ימי חופשה. הצג את הנתונים המצטברים מתחילת השנה ואת העלאת השכר האחרונה. התאם את הנטו שבתלוש למשכורת שנכנסה לבנק, וודא שהיא לא נספרת פעמיים כהכנסה."
   }
  },
  "benefits": {
   "icon": "up",
   "name": {
    "en": "Employee benefits",
    "he": "תגמול הוני והטבות עובדים"
   },
   "shows": {
    "en": "Shares and vesting, employer match, health budget",
    "he": "מניות ומועדי הבשלה, הפקדות מעסיק ותקציב בריאות"
   },
   "prompt": {
    "en": "Add a page for my employee shares. Create a tab for each vesting: grant, date, number of shares, symbol and whether they are mine yet. Show what vests next and what has vested. Keep shares that haven't vested out of my net worth, and don't give tax advice.",
    "he": "הוסף עמוד למניות שקיבלתי מהמעסיק. צור לשונית חדשה עם שורה לכל מועד הבשלה: הענקה, תאריך, מספר מניות, סימול והאם המניות כבר הבשילו. הצג מה כבר הבשיל ומה צפוי להבשיל בקרוב. אל תכלול בשווי הנקי מניות שטרם הבשילו, ואל תיתן ייעוץ מס."
   }
  },
  "freelancing": {
   "icon": "doc",
   "name": {
    "en": "Freelancing",
    "he": "עצמאים ופרילנסרים"
   },
   "shows": {
    "en": "Invoices sent, paid and late, clients, money put aside for tax",
    "he": "חשבוניות פתוחות, חשבוניות ששולמו, תשלומים באיחור, לקוחות והפרשה למס"
   },
   "prompt": {
    "en": "Add a page for my freelance work. Create a tab for invoices: client, amount, currency, sent, due and paid. Show what is late, what is still expected, and income by client. Ask me what share I put aside for tax and show that amount. Don't give tax advice.",
    "he": "הוסף עמוד לעבודה שלי כפרילנס. צור לשונית חשבוניות: לקוח, סכום, מטבע, תאריך הפקה, מועד לתשלום ותאריך תשלום. הצג תשלומים באיחור, תשלומים צפויים והכנסות לפי לקוח. שאל אותי איזה אחוז להפריש למס והצג את הסכום. אל תיתן ייעוץ מס."
   }
  },
  "family": {
   "icon": "person",
   "name": {
    "en": "Family",
    "he": "הוצאות משותפות"
   },
   "shows": {
    "en": "Who paid, what is shared, who owes whom",
    "he": "מי שילם, מה משותף ומי חייב למי"
   },
   "prompt": {
    "en": "Add a \"Family\" page that splits shared costs between two people. Ask me for the split and which categories are shared. Create a tab for what the other person paid. Show what each paid and who owes whom this month. Keep my own totals as they are.",
    "he": "הוסף עמוד \"הוצאות משותפות\" לחלוקת הוצאות בין שני אנשים. שאל אותי מה יחס החלוקה ואילו קטגוריות משותפות. צור לשונית חדשה לתשלומים של הצד השני. הצג כמה שילם כל צד ומי חייב למי החודש. אל תשנה את הסכומים הקיימים שלי."
   }
  },
  "vehicle": {
   "icon": "Transport",
   "name": {
    "en": "Vehicle",
    "he": "רכב"
   },
   "shows": {
    "en": "Cost per month and per distance, fuel, service",
    "he": "עלות חודשית, עלות לקילומטר, דלק וטיפולים"
   },
   "prompt": {
    "en": "Add a page for my car. Create a tab for the distance on the meter, fuel and services. Show the cost per month and per kilometer or mile, and the next service. Use payments that are already in my purchases instead of asking me to type them again.",
    "he": "הוסף עמוד להוצאות הרכב שלי. צור לשונית חדשה לקריאות הקילומטראז׳, לתדלוקים ולטיפולים. הצג את העלות החודשית, את העלות לקילומטר ואת מועד הטיפול הבא. השתמש בתשלומים שכבר מופיעים בעסקאות כדי שלא אצטרך להזין אותם שוב."
   }
  },
  "education": {
   "icon": "Studies",
   "name": {
    "en": "Education",
    "he": "לימודים"
   },
   "shows": {
    "en": "Tuition by term, scholarships, what is left until you finish",
    "he": "שכר לימוד לפי סמסטר, מלגות והיתרה לתשלום עד סוף התואר"
   },
   "prompt": {
    "en": "Add an \"Education\" page. Ask me for my terms and tuition and keep them in a new tab. Show what is paid, what is left until I finish, scholarships, and my student loan from the Debts tab.",
    "he": "הוסף עמוד \"לימודים\". שאל אותי על הסמסטרים ועל שכר הלימוד, ושמור את הנתונים בלשונית חדשה. הצג כמה כבר שולם, כמה נותר לשלם עד סוף התואר, אילו מלגות התקבלו ומה יתרת הלוואת הסטודנט שכבר רשומה בארנק."
   }
  },
  "health-costs": {
   "icon": "Health",
   "name": {
    "en": "Health costs",
    "he": "הוצאות רפואיות והחזרים"
   },
   "shows": {
    "en": "Paid, returned by insurance, still waiting",
    "he": "תשלומים, החזרים שהתקבלו ותביעות שממתינות לתשלום"
   },
   "prompt": {
    "en": "Add a page for money I am waiting to get back from my health insurance. Create a tab for claims: what for, amount, when I sent it and when it was paid back. Show what is still waiting and what came back this year. Keep names of illnesses out of it.",
    "he": "הוסף עמוד למעקב אחרי החזרים מביטוח הבריאות. צור לשונית לתביעות: עבור מה, סכום, תאריך הגשה ותאריך ההחזר. הצג אילו תביעות עדיין ממתינות וכמה כסף הוחזר השנה. אל תציין אבחנות או פרטים רפואיים."
   }
  },
  "big-purchases": {
   "icon": "Shopping",
   "name": {
    "en": "Big purchases",
    "he": "רכישות גדולות ואחריות"
   },
   "shows": {
    "en": "Price, end of warranty, cost per month of use",
    "he": "מחיר, תום תקופת האחריות ועלות ממוצעת לחודש שימוש"
   },
   "prompt": {
    "en": "Add a page for my big purchases. Create a tab for items: what, date, price, end of warranty and where the receipt is. Suggest items from my larger purchases and let me choose. Show which warranties end soon and what each item has cost per month so far.",
    "he": "הוסף עמוד לרכישות הגדולות שלי. צור לשונית למוצרים: שם המוצר, תאריך הרכישה, מחיר, תום האחריות והיכן שמורה הקבלה. הצע מוצרים מתוך העסקאות הגדולות שלי ותן לי לבחור. הצג לאילו מוצרים האחריות עומדת לפוג ומה העלות החודשית הממוצעת של כל מוצר עד היום."
   }
  },
  "side-business": {
   "icon": "coin",
   "name": {
    "en": "Side business",
    "he": "עסק צדדי"
   },
   "shows": {
    "en": "Income and costs kept apart from the household",
    "he": "הכנסות, הוצאות ורווח בנפרד ממשק הבית"
   },
   "prompt": {
    "en": "Add a page for my side business. Create a tab that lists which shops, clients and bank lines belong to it. Show its income, costs and what is left, by month and this year. Ask me about payments that could be either. Keep my household totals as they are, and don't give tax advice.",
    "he": "הוסף עמוד לעסק הצדדי שלי. צור לשונית שמגדירה אילו ספקים, לקוחות ותנועות בנק שייכים לעסק. הצג הכנסות, הוצאות ורווח, לפי חודש ומתחילת השנה. כשלא ברור אם תשלום הוא עסקי או פרטי, שאל אותי. אל תשנה את הסכומים של משק הבית, ואל תיתן ייעוץ מס."
   }
  },
  "caring-for-a-parent": {
   "icon": "person",
   "name": {
    "en": "Caring for a parent",
    "he": "מעקב אחר הוצאות להורים"
   },
   "shows": {
    "en": "What you paid, what must be returned",
    "he": "מה שילמת ואילו החזרים עדיין פתוחים"
   },
   "prompt": {
    "en": "Add a page for costs I pay for a parent. Create a tab: what for, amount, who should return it and when it was returned. Show what is still open for each person and what came back this year. Use no names of illnesses.",
    "he": "הוסף עמוד למעקב אחר הוצאות ששילמתי עבור ההורים. צור לשונית חדשה: עבור מה, סכום, ממי צפוי ההחזר ומתי התקבל. הצג את ההחזרים הפתוחים לפי אדם ואת סך ההחזרים שהתקבלו השנה. אל תציין אבחנות או פרטים רפואיים."
   }
  },
  "retirement-date": {
   "icon": "calendar",
   "name": {
    "en": "Retirement date",
    "he": "תכנון פרישה"
   },
   "shows": {
    "en": "Savings against yearly spending, with your own assumptions",
    "he": "החיסכון מול ההוצאה השנתית בשלושה תרחישים ולפי ההנחות שלך"
   },
   "prompt": {
    "en": "Add a page that compares my savings with my yearly spending. Ask me for every assumption: return, inflation, spending later, and what I add each month. Keep them in a new tab and show them on the page beside the result. Show a careful, a middle and a good case. Don't call it a forecast or give advice.",
    "he": "הוסף עמוד שמשווה בין החיסכון שלי לבין ההוצאה השנתית שלי. שאל אותי על כל הנחה: תשואה, אינפלציה, הוצאות אחרי הפרישה והפקדה חודשית. שמור את ההנחות בלשונית חדשה והצג אותן לצד התוצאה. הצג תרחיש שמרני, בסיסי ואופטימי. הבהר שזו אינה תחזית, ואל תיתן ייעוץ."
   }
  }
 }
};
