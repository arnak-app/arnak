# Add everything in their documents folder

"Add everything in my Arnak documents folder": the owner keeps statements in one folder in their Google Drive, and you add what is new, when they ask. You must be able to read it and [edit their Sheet](connect-sheet.md). No access to the folder? [One by one, in the chat](import-pdf.md).

## The folder
- **They name it.** Any name is fine. More than one fits: show them and ask.
- They have one already? Use it as it is.
- **Only read.** Never move, rename, change, share or delete anything in it. Read no other folder.
- It is shared with someone? Tell them: whoever can open it sees the statements.
- A folder on their computer works the same way.

**"Create my Arnak documents folders in Google Drive":** a private folder `Arnak documents`, and in it an empty one for each name in their message. No names? `Bank`, `Credit cards`, `Investments`, `Pension and savings`; in Hebrew `מסמכים לארנק` with `בנק`, `כרטיסי אשראי`, `השקעות`, `פנסיה וחסכונות`. **Search first:** the main folder is there? Add only the names it lacks, and leave everything in it alone. Compare names yourself: Drive also finds similar ones. Two are the same: ask. Give them the link. You can't make folders? Give them the names. The document says what it is, not its folder.

## 1. What is new?
List every file, also in the folders inside. Drive gives the list in parts, even a short one: read on to the end. Don't open them yet. Read the tab `Imports`. A file is known by its Signature, `drive:` and the file's ID; older rows only by File, its name.

| In `Imports` | Do |
|---|---|
| Not there | New |
| There | Skip it, unopened, except for these: |
| · the file was changed in Drive after Date | Ask |
| · all its rows in `Activity` or `Positions` are `cancelled` | They undid it. Ask, never add it again on your own |
| · fewer rows than Rows says | It stopped halfway: add only what is missing |
| · only the name is the same | Compare account and period. The same: fill its empty Signature |

Nothing new? Say so and stop.

## 2. Ask once
Name the new documents. Then, for all: "To add these I have to read them, so the company behind me receives what is in them: names, amounts, perhaps account numbers. Is that all right?" Go on only after a yes, and leave out what they name.

## 3. One document at a time
See first which account and period each one covers. Then the oldest period first, and finish one before you open the next:

1. Read and check it: [import-pdf](import-pdf.md), steps 1 and 2. A total doesn't come out? Text from a PDF can lose columns and minus signs: look at the page.
2. Read the Sheet again, then add it: [bank or card](add-rows.md), [investments](add-investments.md). Every rule there holds, also "already there?": two documents may be the same statement twice.
3. In `Imports`, also write Signature = `drive:` and the file's ID. That is how the next time knows it. One document with two accounts: two rows, the same Signature.
4. Read the new rows back.

**Don't stop at a problem.** Doesn't add up, unreadable, a line in doubt, an account you can't place: leave it out, note the question, go on with the next.

CSV or Excel: the same rules. Not a statement (contract, payslip, insurance policy): add nothing. Only a balance (often a pension): tell them the balance and its date, to type into Arnak.

Many? Stop after about ten, report, and offer to go on. `Imports` remembers where you were.

## 4. One short report
- **Added:** document, account, period, number of lines, and whether the statement's total confirms it.
- **Not added:** document and why: known already, no statement, or a question.
- **A month missing** between two statements of an account: name it.
- Your questions, numbered.
- What wasn't added comes up again next time, unless they take it out of the folder.
- The first time, say once: more history is better, 2 to 4 years back if they have it (optional).

Undo one document, in Arnak: **Add your data → Added data**.
