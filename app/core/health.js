/* Arnak · automation health ("מצב הנתונים").
   Reads the sheet's Health tab (one row per automation, written by the automation itself) and the bank-check
   status rows in the Bank tab, and works out — in code — whether each data source is fine, late, interrupted
   or failed. Shows a small dot on the gear only when something needs attention, and a list in a dialog. */
(function () {
  const dash = window.dash;
  /* Health tab: Key | Name | Last attempt | Last finished | Last success | Status | Error | Expected every (hours) | Note */
  dash.loader('health', {
    description: 'The Health tab: one row per automation with its last attempt, last finish, last success, status, error and how often it should run.',
    fn: ({ answer }) => {
      const v = window.mnValues(answer);
      const rows = v.slice(1).filter((r) => r[0]).map((r) => ({ key: String(r[0]), name: r[1] || r[0], attempt: r[2] || '', finished: r[3] || '', success: r[4] || '', status: String(r[5] || '').toLowerCase().trim(), error: r[6] || '', every: window.mnNum(r[7]), note: r[8] || '' }));
      return { columns: ['key', 'name', 'attempt', 'finished', 'success', 'status', 'error', 'every', 'note'], rows };
    },
  });

  /* Israel wall-clock minutes, so sheet times ("2026-12-21 23:37", Israel time) compare with "now" correctly in any timezone */
  const wall = (s) => { const m = /^(\d{4})-(\d\d)-(\d\d)(?:[ T](\d\d):(\d\d))?/.exec(String(s || '')); return m ? Date.UTC(+m[1], m[2] - 1, +m[3], +(m[4] || 0), +(m[5] || 0)) / 6e4 : null; };
  const nowWall = () => { const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: window.ArnakText.timeZone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date()).map((x) => [x.type, x.value])); return wall(p.year + '-' + p.month + '-' + p.day + ' ' + p.hour + ':' + p.minute); };
  const LEVEL = { ok: 0, running: 0, late: 1, never: 1, partial: 1, unknown: 1, failed: 2, interrupted: 2 };

  function judge(s, now) {
    const age = (t) => { const w = wall(t); return w == null ? null : (now - w) / 60; };   // hours
    const a = age(s.attempt), every = s.every || 24;
    if (s.attempt === '' && s.status === '') return 'never';
    if (s.status === 'running') return a != null && a > 3 ? 'interrupted' : 'running';
    if (s.status === 'failed') return 'failed';
    if (s.status === 'partial') return 'partial';
    if (a == null || a > every * 1.25 + 2) return 'late';
    return s.status === 'ok' || s.status === 'no-change' || s.status === 'skipped' ? 'ok' : 'unknown';
  }

  dash.calc('health_status', {
    inputs: ['health', 'bank'],
    title: 'Data sources health',
    description: 'Each automation that fills the sheet with its state (ok, running, late, never reported, interrupted, partial, failed), from the Health tab plus the bank-check status rows.',
    fn: (health, bank) => {
      const now = nowWall();
      const out = health.map((s) => ({ ...s, state: judge(s, now) }));
      /* bank checks write a status row (Source "Bank check", Note "hapoalim ✓ · isracard ✓") at the end of every run */
      const checks = bank.filter((b) => /^bank check$/i.test(b.source)).sort((x, y) => (x.date + x.time).localeCompare(y.date + y.time));
      const last = checks[checks.length - 1], good = checks.filter((b) => !/✗/.test(b.note)).pop();
      const bad = last ? (String(last.note).match(/✗/g) || []).length : 0;
      const row = { key: 'bank_check', name: 'Bank check', attempt: last ? last.date + (last.time ? ' ' + last.time : '') : '', finished: last ? last.date + (last.time ? ' ' + last.time : '') : '',
        success: good ? good.date + (good.time ? ' ' + good.time : '') : '', status: !last ? '' : bad >= 2 ? 'failed' : bad ? 'partial' : 'ok', error: bad ? $t('health.failed', { x: (String(last.note).match(/[a-z]+(?= ✗)/gi) || ['?']).join(', ') }) : '', every: 24 * 7, note: 'weekly, from the Bank tab' };
      if (last || !window.ArnakFirst.on()) out.push({ ...row, state: judge(row, now) });          // a new owner who never set up a bank check isn't missing one
      return out;
    },
  });

  const HE = { quick_log: $t('health.purchaseLogging'), daily_review: $t('health.nightlyReview'), nw_snapshot: $t('health.dailyNetWorth'), bank_check: $t('health.bankCheck'), backup: $t('health.dailyBackup'), data_check: $t('health.dataCheck'), statements: $t('health.statementImport'), market: $t('health.marketPrices'), fund_prices: $t('health.ta125Price'), alerts: $t('health.telegramAlerts') };
  const STATE = { ok: $t('health.ok'), running: $t('health.runningNow'), late: $t('health.didntRunOnTime'), never: $t('health.hasntReportedYet'), partial: $t('health.partlyCompleted'), unknown: $t('health.statusUnknown'), failed: $t('health.failed2'), interrupted: $t('health.interrupted') };
  const when = (t) => { if (!t) return '—'; const w = wall(t); if (w == null) return String(t); const h = (nowWall() - w) / 60; if (h < 1) return $t('health.minAgo', { x: Math.max(1, Math.round(h * 60)) }); if (h < 24) return $t('health.ago', { x: Math.round(h) }); return $t('health.ago2', { x: Math.round(h / 24) }); };

  window.mnHealth = {
    /* [] while loading; null when the Health tab can't be read */
    list() {
      const d = dash.data('health_status');
      if (d.status === 'ok') return d.data.map((s) => ({ ...s, label: HE[s.key] || s.name, stateText: s.state === 'ok' && s.status === 'no-change' ? $t('health.okNothingNew') : STATE[s.state] || s.state, level: LEVEL[s.state] ?? 1, lastOk: when(s.success), lastTry: when(s.attempt) }));
      return d.status === 'loading' ? [] : null;
    },
    /* purchases whose Flag asks for a check (bank check, review, script or data check), newest first */
    issues() { const d = dash.data('transactions'); return d.status === 'ok' ? d.data.filter((t) => /^check/i.test(String(t.flag || '').trim())).sort((a, b) => (a.date < b.date ? 1 : -1)) : []; },
    level() { const l = this.list(); if (l === null) return 1; return Math.max(l.reduce((m, s) => Math.max(m, s.level), 0), this.issues().length ? 1 : 0); },
    count() { const l = this.list(); return (l === null ? 1 : l.filter((s) => s.level > 0).length) + this.issues().length; },
  };

  /* the dot on the gear and on the menu item: hidden while everything is fine */
  dash.draw('health_dot', (e) => { const lv = window.mnHealth.level(), show = lv > 0 && dash.data('health_status').status !== 'loading'; const c = show ? 'mn-hdot l' + lv : 'mn-hdot off'; if (e.className !== c) e.className = c; });
})();
