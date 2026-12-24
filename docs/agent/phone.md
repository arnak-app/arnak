# The phone (640 px and below)

Everything is in `app/ui/phone.js` and `app/styles/phone.css`. The phone hides the computer's cards and draws its own screens from the same calculations, so a figure is never worked out twice.

- The file is in page order, one function for each page. Find it by a word on the screen: its key in `text/en.js`, then that key in `phone.js`.
- Building blocks in the same file: `hero` (the big number), `section`, `row`, `openSheet` (a window from the bottom), `el`, `ils`.
- An own card from `personal/extra.js` appears by itself at the end of its page.
- Bottom bar: two to four pages chosen by the owner, the rest under More.
- Touch targets are 44 px. Text fields use 16 px, or the iPhone zooms in.
- A sideways swipe must never block scrolling up and down.
- Computer styles must not change: keep phone rules inside the phone media query.

Details of each screen: [phone app](../phone-app.md). Look at 320, 390 and 430 px, in the owner's language.
