// Looks at a CSS movement at an exact point instead of "after 70 ms": the browser's own animation is paused and set to a share of its length.
// So the speed of the computer, or a slow frame, changes nothing. install(page) adds window.__motion to the page:
//   hold(el, share)   every movement of el stops at this share (0..1); returns what is seen there
//   finish(el)        lets it arrive; returns what is seen at the end
export const install = (p) => p.evaluate(() => {
  const moves = (el) => { getComputedStyle(el).opacity; return el.getAnimations(); };      // reading a style first makes the browser start what was just asked for
  const see = (el) => { const s = getComputedStyle(el), m = new DOMMatrix(s.transform); return { o: +s.opacity, y: m.m42, scale: m.a, n: el.getAnimations().length }; };
  window.__motion = {
    see,
    hold(el, share) { for (const a of moves(el)) { a.pause(); const t = a.effect.getComputedTiming(); a.currentTime = t.delay + t.duration * share; } return see(el); },
    finish(el) { for (const a of moves(el)) a.finish(); return see(el); },
    times: (el) => moves(el).map((a) => { const t = a.effect.getComputedTiming(); return { from: t.delay, to: t.endTime }; }),
  };
});
