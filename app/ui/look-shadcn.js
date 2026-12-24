/* shadcn look (desktop only): extra pieces it shows; Arnak's own look hides them */
(function () {
  const NAMES = Object.fromEntries(window.ArnakModules.LIST.map((m) => [m.id, m.name]));
  const hd = document.querySelector('.mn-main > .mn-hd');
  const crumb = document.createElement('div'); crumb.className = 'sc-crumb';
  const cr0 = document.createElement('span'); cr0.textContent = $t('menu.arnak');
  const crs = document.createElement('span'); crs.className = 'sl'; crs.textContent = '/';
  const cr1 = document.createElement('b');
  crumb.append(cr0, crs, cr1); if (hd) hd.prepend(crumb);
  document.querySelectorAll('.mn-page').forEach((pg) => {
    const t = document.createElement('div'); t.className = 'sc-title';
    const h = document.createElement('h2'); h.textContent = pg.id === 'summary' ? $t('menu.welcomeBack', { name: window.ARNAK_ME.firstName }) : (NAMES[pg.id] || '');
    t.append(h); pg.prepend(t);
  });
  const side = document.querySelector('.mn-side'), who = document.querySelector('.mn-hd .mn-who');
  if (side && who) {
    const u = document.createElement('div'); u.className = 'sc-user';
    const av = who.querySelector('.mn-av'); if (av) u.append(av.cloneNode(true));
    const tx = document.createElement('div'); const b = document.createElement('b'); b.textContent = window.ARNAK_ME.name;
    const sm = document.createElement('small'); sm.textContent = window.ARNAK_ME.email; sm.className = 'n';
    tx.append(b, sm); u.append(tx); side.append(u);
  }
  const brand = document.querySelector('.mn-brand');
  if (brand) { const sub = document.createElement('small'); sub.className = 'sc-sub'; sub.textContent = $t('menu.yourPersonalWallet'); const w = document.createElement('span'); w.className = 'sc-bt'; while (brand.childNodes.length > 1) w.append(brand.childNodes[1]); w.append(sub); brand.append(w); }
  const setCrumb = () => { const pg = [...document.querySelectorAll('.mn-page')].find((p) => !p.hidden); cr1.textContent = pg ? NAMES[pg.id] || '' : ''; };
  document.addEventListener('mn:go', setCrumb); setCrumb();
  let font = false;
  window.mnSetLook = (on) => {
    document.documentElement.classList.toggle('ui-sc', !!on);
    if (on && !font) { font = true; const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = 'https://fonts.googleapis.com/css2?family=Geist:wght@400;500;600;700&display=swap'; document.head.append(l); }
  };
})();
