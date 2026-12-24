# Product

<!-- impeccable:product-schema 1 -->

## Platform
web

## Users
One owner looking at their own money: a glance at the phone many times a week, longer sessions on a computer. A second group is other people who run their own copy, sometimes for a whole household with many cards, funds and accounts, and usually set up by their own AI.

## Product Purpose
Shows total worth, the month's income and spending, cards, investments, pension, insurance and subscriptions from one Google Sheet. It succeeds when the owner trusts the number after one look.

## Operating Context
A private page served by a small script in the owner's own Google Sheet, or a Claude artifact that reads the Sheet through a connector. Apps Script and scheduled tasks write the Sheet. English, or Hebrew right to left. Dark.

## Capabilities and Constraints
- Plain JavaScript and d3. No build step, no new frameworks, no paid dependencies.
- Phone (640 px and below) and desktop are separate layouts.
- App screens carry no explanatory notes or hint lines.
- Personal settings live only in `personal/settings.js`. Everything in the repository is invented data.
- Open: tracking several bank accounts or brokers in detail ([proposal](docs/accounts-proposal.md)).

## Brand Commitments
The name Arnak (ארנק) and its current look. See the [design checklist](docs/design-checklist.md).

## Product Principles
1. A missing value is never counted as 0. A partial total says so.
2. The same definition gives the same number on every screen.
3. A page someone removed stays removed.
4. Support for a larger household costs a small one nothing.

## Accessibility & Inclusion
Readable contrast, 44 px touch targets on the phone, keyboard and screen-reader names on controls, reduced motion respected.
