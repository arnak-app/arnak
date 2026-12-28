# Roadmap

**Now: 2026.12.9.** Faults, reliability and clearer steps come before new features.

## In the first public release
- A ready-made Google Sheet to copy, in seven steps, alone or guided by your own AI.
- For an AI that can run programs: a skill that installs, changes and upgrades Arnak.
- Arnak as a private page of the owner's own Google Sheet.
- A short first setup, in English and Hebrew.
- Accounts in several currencies, debts, and returns. The owner's own AI adds bank, card and broker documents.
- Optional, off until switched on: asking an AI about the figures.

## Not done yet
- More people who have never used Arnak install it. One has so far.
- An AI other than Claude guides a whole setup, and one that has never seen Arnak makes a change.
- A real file from a bank, a card company or a broker is checked.
- A review of the security by someone who didn't build it.

## Later, not promised
- Installing Arnak like an app, by signing in with Google. A test worked on a computer. On an iPhone it asked to sign in again, so it is set aside.
- Support for named banks and brokers, one at a time, each after a check with a real file whose details were removed.
- Reading files in the app itself, without an AI. The code for CSV and Excel is there, off since 2026.12.8, because choosing a file wasn't clear enough. With PDF files wrong amounts could pass the check in a trial.
- Several accounts in the older Bank and Ledger tabs ([proposal](accounts-proposal.md)).

## Done before
| Stage | What it brought | Record |
|---|---|---|
| Sessions 1–2.5 | data health, daily net worth snapshot, nightly backup with a restore test, SMS log without AI, card transaction ids | `../CHANGELOG.md` |
| A | broker statements read automatically into one Ledger, checked before use | `automations.md` |
| B | holdings, prices and charts built from the Ledger; statement matching | `stage-b.md` |
| C | performance figures and comparison with funds | `stage-c.md` |
| D (2026-12-22) | settings, menu per device, safer saving, hidden amounts on the phone, TA-125 | `stage-d.md` |
| 2026.12.4 (2026-12-22) | notifications window, chart dragging, accuracy fixes, documentation for owners and upgrades | `release-2026.12.4.md` |
| 2026.12.5 (2026-12-22) | larger and smaller households, second accounts, long histories, removed pages | `compatibility.md` |
| 2026.12.6 (2026-12-24) | importing bank, card and broker files, investments in many accounts and currencies, running in the owner's own Google Sheet, a first setup, own pages | `../CHANGELOG.md` |
| 2026.12.7 (2026-12-24) | a new copy shows only what it has: alerts, data lines and the map | `../CHANGELOG.md` |
| 2026.12.8 (2026-12-24) | the owner's AI adds the documents, the Explore page, the profile in Settings, the money assistant's own page, Hebrew setup steps | `../CHANGELOG.md` |
| 2026.12.9 (2026-12-28) | 51 faults of the public version fixed, exchange rates in one place, clearer setup | `../CHANGELOG.md` |
