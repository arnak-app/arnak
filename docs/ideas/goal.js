/* A savings goal, as a card on a stock page. Uses shared.js and look.js. Reads: the accounts Arnak already has. Changes no total. */
(function () {
  const GOAL = { id: 'my-goal', name: { en: 'A trip to Japan', he: 'טיול ליפן' }, target: 6000, by: '2027-10', account: 'Name of the account, exactly as Arnak shows it' };
  const W = My.words({ en: { of: 'of', left: 'Still missing', month: 'A month from now on', by: 'By' }, he: { of: 'מתוך', left: 'חסר ליעד', month: 'הפקדה חודשית נדרשת', by: 'עד' } });
  /* saved is null when the account isn't there, has no value, or two accounts share the name: then nothing is guessed */
  function work(holdings, today) {
    const f = holdings.filter((h) => My.same(h.name, GOAL.account)), saved = f.length === 1 && f[0].value != null ? f[0].value : null, left = saved == null ? null : My.cents(Math.max(0, GOAL.target - saved));
    const n = (m) => Number(m.slice(0, 4)) * 12 + Number(m.slice(5, 7)), months = n(GOAL.by) - n(today);
    return { saved, left, month: left == null ? null : !left ? 0 : months > 0 ? Math.ceil(left / months) : null };
  }
  Arnak.card({ id: GOAL.id, page: 'summary', title: My.say(GOAL.name), w: 8, h: 11, draw(box, M, data) {
    const h = data('holdings'); if (!My.ready(h)) return; const r = work(h.data, $today()), share = r.saved == null ? null : r.saved / GOAL.target;
    My.figure(box, { value: M.ils(r.saved), note: W.of + ' ' + M.ils(GOAL.target), chip: share == null ? null : { text: Math.floor(Math.min(1, share) * 100) + '%', tone: share >= 1 ? 'good' : '' } }); if (share != null) My.progress(box, share, '#3DD68C');
    My.rows(box, [{ name: W.left, value: M.ils(r.left), small: true }, { name: W.month, sub: W.by + ' ' + $d({ month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(GOAL.by + '-01T00:00:00Z')), value: M.ils(r.month), small: true }]);
  } });
})();
