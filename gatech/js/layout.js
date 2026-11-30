// Keeps the floating controls clear of the dock (the year bar and the toolbar at the foot of
// the screen): their height changes with the text they show, the mode and the screen, so it
// is measured rather than assumed. Sets on <html>:
//   --dock-top   distance from the bottom of the window to the top of the dock (px)
// CSS places Buzz, the cards, the tour card and the little map from it.
export function trackDock() {
  const root = document.documentElement;
  const ids = ['yearBar', 'toolbar'];
  let last = -1;
  const update = () => {
    let top = innerHeight;
    for (const id of ids) {
      const e = document.getElementById(id);
      if (!e) continue;
      const cs = getComputedStyle(e);
      if (cs.display === 'none' || cs.visibility === 'hidden' || +cs.opacity < 0.05) continue;
      const r = e.getBoundingClientRect();
      // (only what sits at the foot of the screen: walking on a phone moves the year to the top)
      if (r.height > 0 && r.top > innerHeight * 0.45) top = Math.min(top, r.top);
    }
    const v = Math.round(innerHeight - top);
    if (v !== last) { last = v; root.style.setProperty('--dock-top', v + 'px'); }
  };
  if ('ResizeObserver' in window) {
    const ro = new ResizeObserver(update);
    for (const id of ids) { const e = document.getElementById(id); if (e) ro.observe(e); }
  }
  addEventListener('resize', update);
  // modes, tours and rides move or hide the dock with a class: check now and then
  setInterval(update, 500);
  update();
  return update;
}
