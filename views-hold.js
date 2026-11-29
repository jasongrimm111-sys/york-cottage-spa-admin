/* Damage hold on whole-house stays (user 2026-11-29): staff always send the guest a card link (never the card they paid
   with); the to-do list reminds them when, and warns if the guest hasn't added a card as arrival gets close. The hold is placed on the card a set number of days before arrival,
   then taken in part or full if there's damage, or released automatically after departure. Stripe does the work through the
   data store's job (run.js); in the demo the steps happen straight away.
   b.hold = { amount, status: link|saved|held|taken|released|failed, card: { brand, last4 }, linkSent, heldAt, expires, taken, reason, releasedAt, error, pending } */
(function () {
  const A = window.YCA, E = window.YCEngine, St = window.YCStore;
  const { $, esc, gbp, fd, fdy, today } = A;
  const cfgOf = b => { const p = (A.cfg().products || {})[b.product] || {}, pay = p.pay || {}; return { amount: +pay.damage || 0, days: pay.holdDays != null ? +pay.holdDays : 2, hours: pay.releaseHours != null ? +pay.releaseHours : 48, auto: pay.holdAuto !== false, send: pay.holdSendDays != null ? +pay.holdSendDays : 14 }; };
  A.holdSendDate = b => E.addD(b.date, -cfgOf(b).send);
  A.holdNeeded = b => !!(b && E.live(b) && cfgOf(b).amount > 0 && b.nights);
  A.holdDate = b => E.addD(b.date, -cfgOf(b).days);
  A.holdReleaseDate = b => E.addD(E.addD(b.date, b.nights || 0), Math.ceil(cfgOf(b).hours / 24));
  A.holdURL = b => A.siteURL() + `pay.html?ref=${encodeURIComponent(b.ref)}&amt=${cfgOf(b).amount.toFixed(2)}&hold=1`;
  const H = b => (b.hold = b.hold || { amount: cfgOf(b).amount, status: '' });
  const cardText = c => c && c.last4 ? `${esc(c.brand ? c.brand[0].toUpperCase() + c.brand.slice(1) : 'Card')} •••• ${esc(c.last4)}` : 'their card';
  const PILL = { '': ['No card yet', 'warn'], link: ['Card link sent', 'warn'], saved: ['Card saved', 'ok'], held: ['Held', 'ok'], taken: ['Taken', 'bad'], released: ['Released', ''], failed: ['Couldn’t hold', 'bad'] };
  // what needs doing, for the dashboard and the to-do list
  //   send: time to send the card link · waiting: link sent but no card yet, close to arrival · failed · settle: they've left, still held
  A.holdIssue = (b, t = today()) => { if (!A.holdNeeded(b) || b.status === 'cancelled') return null; const h = b.hold || {}, end = E.addD(b.date, b.nights || 0), c = cfgOf(b);
    if (h.status === 'held' && t >= end) return 'settle';
    if (b.date < t || ['saved', 'held', 'taken', 'released'].includes(h.status)) return null;
    if (h.status === 'failed') return 'failed';
    if (h.status === 'link') return b.date <= E.addD(t, Math.max(c.days + 3, 5)) || (h.linkSent && E.addD(h.linkSent.slice(0, 10), 4) <= t) ? 'waiting' : null;
    return t >= A.holdSendDate(b) ? 'send' : null; };

  A.holdBox = b => {
    const c = cfgOf(b), h = b.hold || {}, st = h.status || '', amt = gbp(h.amount || c.amount), [pl, tone] = PILL[st] || PILL[''], t = today();
    const line = {
      '': `No card yet. Send ${esc((b.customer || {}).first || 'the guest')} the card link${A.holdSendDate(b) > t ? `, ideally from ${fd(A.holdSendDate(b))}` : ''}. It’s needed for every whole-house stay, however it was booked.`,
      link: `Card link sent ${h.linkSent ? fd(h.linkSent.slice(0, 10)) : ''}. Waiting for ${esc((b.customer || {}).first || 'the guest')} to add their card.`,
      saved: `${cardText(h.card)} saved. ${amt} will be held on <b>${fdy(A.holdDate(b) < t ? t : A.holdDate(b))}</b>${A.holdDate(b) < t ? ' (the next job run)' : ` (${c.days} day${c.days === 1 ? '' : 's'} before arrival)`}.`,
      held: `${amt} held on ${cardText(h.card)}${h.heldAt ? ' since ' + fd(h.heldAt.slice(0, 10)) : ''}. ${c.auto ? `After they leave, release it or take what’s needed for damage. If nobody does, it’s released automatically on <b>${fdy(A.holdReleaseDate(b))}</b>.` : 'After they leave, release it or take what’s needed for damage.'}`,
      taken: `${gbp(h.taken || 0)} taken${h.reason ? ' for: ' + esc(h.reason) : ''}${h.taken < (h.amount || c.amount) ? `. The other ${gbp((h.amount || c.amount) - (h.taken || 0))} was released` : ''}.`,
      released: `Released${h.releasedAt ? ' on ' + fd(h.releasedAt.slice(0, 10)) : ''}. Nothing was taken.`,
      failed: `Couldn’t hold ${amt} on ${cardText(h.card)}${h.error ? ': ' + esc(h.error) : ''}. Send the guest a new card link.` }[st];
    const btn = (id, text, cls = '') => `<button class="btn sm ${cls}" id="${id}">${text}</button>`;
    const acts = h.pending ? '' : st === 'held' ? btn('hRel', 'Release in full', 'pri') + btn('hTake', 'Take for damage')
      : st === 'saved' ? btn('hNow', 'Hold now') + btn('hLink', 'Send a new card link', 'ghost')
      : ['', 'link', 'failed'].includes(st) ? btn('hLink', st === 'link' ? 'Send the link again' : 'Send card link', st === 'link' ? '' : 'pri') + `<button class="btn sm ghost" id="hCopy" title="Copy the link to send another way">Copy link</button>` + (St.S.mode === 'demo' && st === 'link' ? btn('hDemo', 'Demo: guest adds their card', 'ghost') : '') : '';
    return `<div class="hr"></div><div class="hold-box"><div class="hold-h"><b>${amt} damage hold</b><span class="hold-pill ${tone}">${pl}</span></div>
      <p class="small">${line}</p>${h.pending ? `<p class="small muted">Waiting for Stripe to ${esc(h.pending)} (within about 10 minutes).</p>` : ''}<div class="hold-acts">${acts}</div></div>`;
  };

  A.wireHold = (b, el, save) => {
    const c = cfgOf(b), now = () => new Date().toISOString(), demo = St.S.mode === 'demo', h = () => H(b);
    const log = what => (b.history = b.history || []).push({ at: now(), by: St.S.user.name, what });
    const job = (action, extra = {}) => St.queue({ type: 'hold', action, bookingId: b.id, ref: b.ref, amount: h().amount || c.amount, ...extra });
    const link = $('#hLink', el); if (link) link.onclick = async () => {
      if (!b.customer || !b.customer.email) { A.toast('Add an email address to the booking first'); return; }
      const ok = await A.confirm('Send a card link?', `We’ll email ${b.customer.email} a secure Stripe link to add their card for the ${gbp(c.amount)} damage hold. Nothing is taken unless there’s damage.`, 'Send link'); if (!ok) return;
      h().amount = c.amount; h().status = 'link'; h().linkSent = now(); delete h().error;
      log(`Card link sent for the ${gbp(c.amount)} damage hold`); await A.sendEmail('hold', b, { amount: c.amount }); save('Damage hold: card link sent'); };
    const cp = $('#hCopy', el); if (cp) cp.onclick = () => { navigator.clipboard && navigator.clipboard.writeText(A.holdURL(b)); A.toast('Link copied. Once Stripe is connected, the emailed link goes straight to Stripe.'); };
    const dm = $('#hDemo', el); if (dm) dm.onclick = () => { Object.assign(h(), { status: 'saved', card: { brand: 'visa', last4: '4242' } }); log('Guest added their card for the damage hold (demo)'); save('Damage hold: card saved'); };
    const hn = $('#hNow', el); if (hn) hn.onclick = async () => {
      if (!await A.confirm('Hold the card now?', `${gbp(c.amount)} will be held on ${cardText(h().card).replace(/<[^>]+>/g, '')}. A hold lasts about 7 days, so it’s best placed close to arrival.`, 'Hold now')) return;
      if (demo) Object.assign(h(), { status: 'held', heldAt: now(), expires: E.addD(today(), 7) }); else { h().pending = 'place the hold'; job('place'); }
      log(`Damage hold placed (${gbp(c.amount)})`); save('Damage hold: placed'); };
    const tk = $('#hTake', el); if (tk) tk.onclick = async () => {
      const max = h().amount || c.amount;
      const r = await A.modal({ title: 'Take for damage', body: `<p class="muted">Up to ${gbp(max)} is held on ${cardText(h().card)}. Take only what’s needed: the rest is released straight away, and ${esc((b.customer || {}).first || 'the guest')} is emailed the amount and the reason.</p>${A.f.money('amount', 'Amount to take', max)}${A.f.area('reason', 'Why (sent to the guest)', '', { rows: 3, hint: 'For example: broken glass table in the snug, replaced at £120' })}`, ok: 'Take and email the guest', danger: true,
        onOk: m => { const v = A.read(m); if (!(v.amount > 0) || v.amount > max) throw new Error(`Enter an amount up to ${gbp(max)}`); if (!String(v.reason || '').trim()) throw new Error('Say what it’s for'); return v; } });
      if (!r) return;
      const rest = max - r.amount, mailX = { chargeAmount: gbp(r.amount, 2), chargeReason: r.reason.trim(), restLine: rest > 0.009 ? `The other ${gbp(rest, 2)} of the hold has been released. Depending on your bank, it can take a few days to disappear from your statement.` : '' };
      if (demo) { Object.assign(h(), { status: 'taken', taken: r.amount, reason: r.reason.trim(), releasedAt: now() }); (b.payments = b.payments || []).push({ id: 'hold' + Date.now().toString(36), at: now(), amount: r.amount, method: 'card', kind: 'damage', note: 'Damage: ' + r.reason.trim(), by: St.S.user.name }); await A.sendEmail('holdCharged', b, mailX); }
      else { const m = A.renderEmail('holdCharged', b, mailX); h().pending = 'take the payment'; h().reason = r.reason.trim(); const j = job('capture', { amount: r.amount, reason: r.reason.trim(), mail: m && b.customer && b.customer.email ? { to: b.customer.email, subject: m.subject, body: m.body, template: 'holdCharged' } : null }); if (m) (b.emails = b.emails || []).push({ at: j.at, template: 'holdCharged', subject: m.subject, outbox: j.id }); }
      log(`Took ${gbp(r.amount)} from the damage hold: ${r.reason.trim()}`); save('Damage hold: payment taken'); };
    const rl = $('#hRel', el); if (rl) rl.onclick = async () => {
      if (!await A.confirm('Release the hold?', 'Nothing is taken and the hold disappears from their card, usually within a few days depending on their bank.', 'Release')) return;
      if (demo) Object.assign(h(), { status: 'released', releasedAt: now() }); else { h().pending = 'release the hold'; job('release'); }
      log('Damage hold released'); save('Damage hold: released'); };
  };
})();
