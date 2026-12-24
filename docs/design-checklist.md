# Design checklist

For every change that can be seen. Arnak's look is settled: refine it, don't restyle it.

**Who it is for.** One person checking their own money, mostly on a phone, for a few seconds, in Hebrew. A figure that is wrong or guessed is worse than a missing one.

**What stays.** Dark surfaces, big numbers on the right, one orange accent, coloured category tiles, the glass tab bar, real card pictures. No hint lines, no explanations on the page, no new fonts, frameworks or decoration.

## Before calling it done

**Figures**
- [ ] A missing value shows "—" or "חלקי", never 0. Nothing divides by an empty total.
- [ ] The figure matches a total worked out separately from the raw rows, not only "the page loads".

**Any amount of data**
- [ ] Looked at with the four profiles in `tests/lib/profiles.mjs`: one owner, a large family, extreme, almost empty.
- [ ] Long Hebrew and English names end with "…" on their own side. A label is dropped whole, never cut in the middle. Amounts are never cut.
- [ ] A long list opens in parts. Work done per row does not repeat per row (dates parsed once, medians once).

**Any screen**
- [ ] 320, 390 and 430 px, 768, 1024 and 1440. Nothing sticks out sideways, and every action can be reached at each width.
- [ ] A phone change leaves the desktop identical, and the other way round (`tests/visual.mjs`).

**Touch**
- [ ] Rows and buttons are at least 44 px on the phone. What looks like a row can be tapped.
- [ ] A sideways gesture never blocks scrolling up and down, and ends cleanly when it is interrupted. Tested with real touch events, not only a narrow window.

**Motion**
- [ ] It explains a change of state, takes 150–250 ms, starts fast and can be interrupted. Pressing answers at once.
- [ ] With reduced motion the change still shows, without movement.

**Reading**
- [ ] Text is at least 4.5:1 against its background. Colour is never the only sign: gains and losses also have + − or an arrow.
- [ ] Buttons without text have a name for screen readers. Focus can be seen.

A review tool's finding is a reason to look, not a verdict. A rule that would change what the owner likes is written down and skipped.
