/* ---------- a newer version from a file: only where Arnak runs in the owner's own Google Sheet (ArnakPlatform.versions, docs/platform.md) ---------- */
(function () {
  'use strict';
  const V = window.ArnakPlatform.versions; if (!V) return;
  const K = window.ArnakSettingsUI.kit, { el, group, fact, pages } = K, { ltr, button, bar, info } = K.form; let busy = false, error = '';
  const run = async (f) => { busy = true; error = ''; K.stay(); try { await f(); window.ArnakPlatform.restart(); } catch (e) { console.warn('[arnak] update', e); error = $t('settings.updateFailed', { x: e.message }); } busy = false; if (K.at() === 'update') K.stay(); };
  pages.update = { up: 'data', read: true, name: () => $t('settings.update'), live: () => busy + error, fill(b) {
    if (error) b.append(info(error, true)); b.append(group(null, [fact($t('settings.updateHave'), ltr(V.now))], busy ? $t('settings.updateBusy') : $t('settings.updateNote')));
    const f = el('input'); f.type = 'file'; f.hidden = true; f.onchange = () => { const x = f.files[0]; if (x) run(() => V.install(x)); }; const off = (x) => { x.disabled = busy; return x; };
    b.append(f, bar(V.previous ? off(button($t('settings.updateBack'), () => run(() => V.back()), '', 'up-back')) : null, off(button($t('settings.updateChoose'), () => f.click(), 'pri', 'up-file'))));
  } };
  K.update = () => K.link('update');
})();
