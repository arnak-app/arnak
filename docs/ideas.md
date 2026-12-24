<!-- Made by tools/ideas.mjs from docs/ideas/library.json. Change it there. -->
# Make It Yours

[עברית](ideas.he.md)

Ideas for growing your own Arnak with your own AI. **None of them is part of Arnak**: your AI builds the one you choose, in your copy only, and an upgrade leaves it alone.

Open your Arnak folder with your AI, open "Full prompt to copy" under an idea, copy it and send it.

**Small**: a card or page from data you already have. **Build**: also a new tab in your Google Sheet.

These prompts haven't been tried yet by an AI that never saw Arnak. Look at the result before you rely on it.

| Idea | What it could show | Label | Ready in Arnak now | What your AI builds |
| --- | --- | --- | --- | --- |
| **Household** | Fixed and changing costs, groceries, energy through the year | Small | — | A page from the purchases and bank lines you have |
| **A goal** | Emergency fund, a trip, a home: saved, missing, how much a month | Small | — | A card on the Summary |
| **One trip** | Budget and cost of a trip, by day and kind | Small | — | A page for the dates you give |
| **Pets** | Food, vet, insurance, cost of a year | Small | — | A page from shops and categories |
| **Giving** | What you gave, by cause and by year | Small | — | A page from your purchases and bank lines |
| **Real estate** | Value with its date, rent, costs, what is yours after the mortgage | Build | Value and loan in your net worth | A page, and a tab for value, rent and costs |
| **Mortgage** | Interest against principal, end date, what an extra payment would change | Build | The balance, as a debt | A page, and a tab with each part of the loan |
| **Job and salary** | Gross to net, raises, bonus, days off | Build | Net salary, as income | A page, and a tab with one row per payslip |
| **Employee benefits** | Shares and vesting, employer match, health budget | Build | — | A page, and a tab with grants and dates |
| **Freelancing** | Invoices sent, paid and late, clients, money put aside for tax | Build | Money that arrived, as income | A page, and a tab with invoices |
| **Family** | Who paid, what is shared, who owes whom | Build | Your own spending by category | A page, and a tab with who and how much |
| **Vehicle** | Cost per month and per distance, fuel, service | Build | Spending in the Transport category | A page, and a tab with fuel and services |
| **Education** | Tuition by term, scholarships, what is left until you finish | Build | Spending in the Studies category; the loan, as a debt | A page, and a tab with terms and amounts |
| **Health costs** | Paid, returned by insurance, still waiting | Build | Spending in the Health category | A page, and a tab with claims |
| **Big purchases** | Price, end of warranty, cost per month of use | Build | — | A page, and a tab with items |
| **Side business** | Income and costs kept apart from the household | Build | — | A page, and a tab that says which payments belong to it |
| **Caring for a parent** | What you paid, what must be returned | Build | — | A page, and a tab with shared costs |
| **Retirement date** | Savings against yearly spending, with your own assumptions | Build | — | A page, and a tab with the assumptions you type |

## Prompts to copy

### Household

> Add a "Household" page to my Arnak from my existing purchases and bank lines. Show this month's fixed and changing costs, each beside my usual month, and groceries and energy over the last 12 months. Ask me what counts as fixed.

<details><summary>Full prompt to copy</summary>

```text
Add a "Household" page to my Arnak from my existing purchases and bank lines. Show this month's fixed and changing costs, each beside my usual month, and groceries and energy over the last 12 months. Ask me what counts as fixed.

Work only in my own copy. Ask me what you need, show me a picture before you build, and don't change any existing total. If something is missing, show it as missing, not as zero.

Read first: https://github.com/arnak-app/arnak/blob/main/docs/agent/ideas.md
Arnak idea: household
```

</details>

### A goal

> Add a card to my Summary for one savings goal. Ask me for its name, amount, date and which account holds the money. Show how much is saved, how much is missing, and how much a month would get me there.

<details><summary>Full prompt to copy</summary>

```text
Add a card to my Summary for one savings goal. Ask me for its name, amount, date and which account holds the money. Show how much is saved, how much is missing, and how much a month would get me there.

Work only in my own copy. Ask me what you need, show me a picture before you build, and don't change any existing total. If something is missing, show it as missing, not as zero.

Read first: https://github.com/arnak-app/arnak/blob/main/docs/agent/ideas.md
Arnak idea: goal
```

</details>

### One trip

> Add a page for a trip. Ask me for the dates, my budget and what I paid before I left. Show what I spent by day and by kind, and what is left. Let me mark a payment as not part of the trip.

<details><summary>Full prompt to copy</summary>

```text
Add a page for a trip. Ask me for the dates, my budget and what I paid before I left. Show what I spent by day and by kind, and what is left. Let me mark a payment as not part of the trip.

Work only in my own copy. Ask me what you need, show me a picture before you build, and don't change any existing total. If something is missing, show it as missing, not as zero.

Read first: https://github.com/arnak-app/arnak/blob/main/docs/agent/ideas.md
Arnak idea: trip
```

</details>

### Pets

> Add a page for my pet's costs, from my existing purchases. Ask me which shops and clinics belong to it. Show food, vet and insurance this month beside a usual month, and the last 12 months.

<details><summary>Full prompt to copy</summary>

```text
Add a page for my pet's costs, from my existing purchases. Ask me which shops and clinics belong to it. Show food, vet and insurance this month beside a usual month, and the last 12 months.

Work only in my own copy. Ask me what you need, show me a picture before you build, and don't change any existing total. If something is missing, show it as missing, not as zero.

Read first: https://github.com/arnak-app/arnak/blob/main/docs/agent/ideas.md
Arnak idea: pets
```

</details>

### Giving

> Add a page for my donations, from my existing purchases and bank lines. Ask me which names are causes I give to. Show the total for each year, each cause, and the last 12 months. Don't give tax advice.

<details><summary>Full prompt to copy</summary>

```text
Add a page for my donations, from my existing purchases and bank lines. Ask me which names are causes I give to. Show the total for each year, each cause, and the last 12 months. Don't give tax advice.

Work only in my own copy. Ask me what you need, show me a picture before you build, and don't change any existing total. If something is missing, show it as missing, not as zero.

Read first: https://github.com/arnak-app/arnak/blob/main/docs/agent/ideas.md
Arnak idea: giving
```

</details>

### Real estate

> Add a page for a property I own. Create a tab in my Sheet for its value with a date, rent and costs. Show what is mine after the mortgage, using the loan in my Debts tab. Don't count the property or the loan twice in my net worth.

<details><summary>Full prompt to copy</summary>

```text
Add a page for a property I own. Create a tab in my Sheet for its value with a date, rent and costs. Show what is mine after the mortgage, using the loan in my Debts tab. Don't count the property or the loan twice in my net worth.

Work only in my own copy. Ask me what you need, show me a picture before you build, and don't change any existing total. If something is missing, show it as missing, not as zero.

Read first: https://github.com/arnak-app/arnak/blob/main/docs/agent/ideas.md
Arnak idea: real-estate
```

</details>

### Mortgage

> Add a mortgage page. Ask me for each part of the loan: balance, rate, type and end date. Show interest and principal by year, and what an extra payment would change. Compare your schedule with the one from my bank before you show it to me, and tell me about any difference.

<details><summary>Full prompt to copy</summary>

```text
Add a mortgage page. Ask me for each part of the loan: balance, rate, type and end date. Show interest and principal by year, and what an extra payment would change. Compare your schedule with the one from my bank before you show it to me, and tell me about any difference.

Work only in my own copy. Ask me what you need, show me a picture before you build, and don't change any existing total. If something is missing, show it as missing, not as zero.

Read first: https://github.com/arnak-app/arnak/blob/main/docs/agent/ideas.md
Arnak idea: mortgage
```

</details>

### Job and salary

> Add a "Work" page. Create a tab where each payslip is one row: gross, tax, other deductions, net, employer contributions and days off left. Show the year so far and my last raise. Match the net amount with the salary that reached my bank, and don't count it as income twice.

<details><summary>Full prompt to copy</summary>

```text
Add a "Work" page. Create a tab where each payslip is one row: gross, tax, other deductions, net, employer contributions and days off left. Show the year so far and my last raise. Match the net amount with the salary that reached my bank, and don't count it as income twice.

Work only in my own copy. Ask me what you need, show me a picture before you build, and don't change any existing total. If something is missing, show it as missing, not as zero.

Read first: https://github.com/arnak-app/arnak/blob/main/docs/agent/ideas.md
Arnak idea: work
```

</details>

### Employee benefits

> Add a page for my employee shares. Create a tab for each vesting: grant, date, number of shares, symbol and whether they are mine yet. Show what vests next and what has vested. Keep shares that haven't vested out of my net worth, and don't give tax advice.

<details><summary>Full prompt to copy</summary>

```text
Add a page for my employee shares. Create a tab for each vesting: grant, date, number of shares, symbol and whether they are mine yet. Show what vests next and what has vested. Keep shares that haven't vested out of my net worth, and don't give tax advice.

Work only in my own copy. Ask me what you need, show me a picture before you build, and don't change any existing total. If something is missing, show it as missing, not as zero.

Read first: https://github.com/arnak-app/arnak/blob/main/docs/agent/ideas.md
Arnak idea: benefits
```

</details>

### Freelancing

> Add a page for my freelance work. Create a tab for invoices: client, amount, currency, sent, due and paid. Show what is late, what is still expected, and income by client. Ask me what share I put aside for tax and show that amount. Don't give tax advice.

<details><summary>Full prompt to copy</summary>

```text
Add a page for my freelance work. Create a tab for invoices: client, amount, currency, sent, due and paid. Show what is late, what is still expected, and income by client. Ask me what share I put aside for tax and show that amount. Don't give tax advice.

Work only in my own copy. Ask me what you need, show me a picture before you build, and don't change any existing total. If something is missing, show it as missing, not as zero.

Read first: https://github.com/arnak-app/arnak/blob/main/docs/agent/ideas.md
Arnak idea: freelancing
```

</details>

### Family

> Add a "Family" page that splits shared costs between two people. Ask me for the split and which categories are shared. Create a tab for what the other person paid. Show what each paid and who owes whom this month. Keep my own totals as they are.

<details><summary>Full prompt to copy</summary>

```text
Add a "Family" page that splits shared costs between two people. Ask me for the split and which categories are shared. Create a tab for what the other person paid. Show what each paid and who owes whom this month. Keep my own totals as they are.

Work only in my own copy. Ask me what you need, show me a picture before you build, and don't change any existing total. If something is missing, show it as missing, not as zero.

Read first: https://github.com/arnak-app/arnak/blob/main/docs/agent/ideas.md
Arnak idea: family
```

</details>

### Vehicle

> Add a page for my car. Create a tab for the distance on the meter, fuel and services. Show the cost per month and per kilometer or mile, and the next service. Use payments that are already in my purchases instead of asking me to type them again.

<details><summary>Full prompt to copy</summary>

```text
Add a page for my car. Create a tab for the distance on the meter, fuel and services. Show the cost per month and per kilometer or mile, and the next service. Use payments that are already in my purchases instead of asking me to type them again.

Work only in my own copy. Ask me what you need, show me a picture before you build, and don't change any existing total. If something is missing, show it as missing, not as zero.

Read first: https://github.com/arnak-app/arnak/blob/main/docs/agent/ideas.md
Arnak idea: vehicle
```

</details>

### Education

> Add an "Education" page. Ask me for my terms and tuition and keep them in a new tab. Show what is paid, what is left until I finish, scholarships, and my student loan from the Debts tab.

<details><summary>Full prompt to copy</summary>

```text
Add an "Education" page. Ask me for my terms and tuition and keep them in a new tab. Show what is paid, what is left until I finish, scholarships, and my student loan from the Debts tab.

Work only in my own copy. Ask me what you need, show me a picture before you build, and don't change any existing total. If something is missing, show it as missing, not as zero.

Read first: https://github.com/arnak-app/arnak/blob/main/docs/agent/ideas.md
Arnak idea: education
```

</details>

### Health costs

> Add a page for money I am waiting to get back from my health insurance. Create a tab for claims: what for, amount, when I sent it and when it was paid back. Show what is still waiting and what came back this year. Keep names of illnesses out of it.

<details><summary>Full prompt to copy</summary>

```text
Add a page for money I am waiting to get back from my health insurance. Create a tab for claims: what for, amount, when I sent it and when it was paid back. Show what is still waiting and what came back this year. Keep names of illnesses out of it.

Work only in my own copy. Ask me what you need, show me a picture before you build, and don't change any existing total. If something is missing, show it as missing, not as zero.

Read first: https://github.com/arnak-app/arnak/blob/main/docs/agent/ideas.md
Arnak idea: health-costs
```

</details>

### Big purchases

> Add a page for my big purchases. Create a tab for items: what, date, price, end of warranty and where the receipt is. Suggest items from my larger purchases and let me choose. Show which warranties end soon and what each item has cost per month so far.

<details><summary>Full prompt to copy</summary>

```text
Add a page for my big purchases. Create a tab for items: what, date, price, end of warranty and where the receipt is. Suggest items from my larger purchases and let me choose. Show which warranties end soon and what each item has cost per month so far.

Work only in my own copy. Ask me what you need, show me a picture before you build, and don't change any existing total. If something is missing, show it as missing, not as zero.

Read first: https://github.com/arnak-app/arnak/blob/main/docs/agent/ideas.md
Arnak idea: big-purchases
```

</details>

### Side business

> Add a page for my side business. Create a tab that lists which shops, clients and bank lines belong to it. Show its income, costs and what is left, by month and this year. Ask me about payments that could be either. Keep my household totals as they are, and don't give tax advice.

<details><summary>Full prompt to copy</summary>

```text
Add a page for my side business. Create a tab that lists which shops, clients and bank lines belong to it. Show its income, costs and what is left, by month and this year. Ask me about payments that could be either. Keep my household totals as they are, and don't give tax advice.

Work only in my own copy. Ask me what you need, show me a picture before you build, and don't change any existing total. If something is missing, show it as missing, not as zero.

Read first: https://github.com/arnak-app/arnak/blob/main/docs/agent/ideas.md
Arnak idea: side-business
```

</details>

### Caring for a parent

> Add a page for costs I pay for a parent. Create a tab: what for, amount, who should return it and when it was returned. Show what is still open for each person and what came back this year. Use no names of illnesses.

<details><summary>Full prompt to copy</summary>

```text
Add a page for costs I pay for a parent. Create a tab: what for, amount, who should return it and when it was returned. Show what is still open for each person and what came back this year. Use no names of illnesses.

Work only in my own copy. Ask me what you need, show me a picture before you build, and don't change any existing total. If something is missing, show it as missing, not as zero.

Read first: https://github.com/arnak-app/arnak/blob/main/docs/agent/ideas.md
Arnak idea: caring-for-a-parent
```

</details>

### Retirement date

> Add a page that compares my savings with my yearly spending. Ask me for every assumption: return, inflation, spending later, and what I add each month. Keep them in a new tab and show them on the page beside the result. Show a careful, a middle and a good case. Don't call it a forecast or give advice.

<details><summary>Full prompt to copy</summary>

```text
Add a page that compares my savings with my yearly spending. Ask me for every assumption: return, inflation, spending later, and what I add each month. Keep them in a new tab and show them on the page beside the result. Show a careful, a middle and a good case. Don't call it a forecast or give advice.

Work only in my own copy. Ask me what you need, show me a picture before you build, and don't change any existing total. If something is missing, show it as missing, not as zero.

Read first: https://github.com/arnak-app/arnak/blob/main/docs/agent/ideas.md
Arnak idea: retirement-date
```

</details>

### Your own idea

> I want my Arnak to help me with: ________. Look at what it can already show, tell me what is ready and what you'd have to build, and suggest the simplest version first.

<details><summary>Full prompt to copy</summary>

```text
I want my Arnak to help me with: ________. Look at what it can already show, tell me what is ready and what you'd have to build, and suggest the simplest version first.

Work only in my own copy. Ask me what you need, show me a picture before you build, and don't change any existing total. If something is missing, show it as missing, not as zero.

Read first: https://github.com/arnak-app/arnak/blob/main/docs/agent/ideas.md
```

</details>
