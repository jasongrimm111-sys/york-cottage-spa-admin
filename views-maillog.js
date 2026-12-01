/* Email log (user 2026-11-30): every email and text sent, whether it was delivered and opened, click any one to see it exactly as
   it was sent. A health line says whether emails are going out normally, what's stuck or bounced, and what's scheduled next.
   Delivered / opened come from Resend (data store job, step 9): opens need open tracking turned on for the domain in Resend. */
(function () {
  const A = window.YCA, E = window.YCEngine, St = window.YCStore;
  const { $, $$, esc, ft, today } = A;
  const GROUP = k => /^(confirm|changed|cancel|pay|balance|preArrival|dayOf|review|hold|holdCharged|holdReleased|shareLink|channelWelcome|channelHouse)$/.test(k) ? 'bookings'
    : /^voucher/.test(k) ? 'vouchers' : /^(waitlist)$/.test(k) ? 'waitlist' : k === 'campaign' ? 'marketing' : 'other';
  // one status for each message, from what Resend told us
  A.mailState = o => {
    const ev = o.event || ((o.events || []).slice(-1)[0]);
    if (o.type === 'sms' && ev === 'undelivered') return 'undelivered';
    if (['bounced', 'complained'].includes(ev)) return 'bounced';
    if (o.status === 'failed') return 'failed';
    if (o.status === 'waiting') return 'waiting';
    if (o.status === 'queued') return 'queued';
    if (o.status === 'skipped') return 'skipped';
    if (o.status === 'demo') return 'demo';
    if (['opened', 'clicked'].includes(ev) || (o.events || []).some(e => e === 'opened' || e === 'clicked')) return ev === 'clicked' ? 'clicked' : 'opened';
    if (ev === 'delivered' || (o.events || []).includes('delivered')) return 'delivered';
    return 'sent';
  };
  const LABEL = { undelivered: ['Not delivered', 'bad'], bounced: ['Bounced', 'bad'], failed: ['Failed', 'bad'], waiting: ['Waiting for email set-up', 'warn'], queued: ['Waiting to send', 'info'], skipped: ['Not sent (sample guest)', ''], demo: ['Demo (not sent)', ''],
    clicked: ['Clicked', 'ok'], opened: ['Opened', 'ok'], delivered: ['Delivered', 'ok'], sent: ['Sent', ''] };
  const TB = 'yc-testbar-closed', tbKey = em => String(em.redirectTo || '').toLowerCase();
  A.closeTestBar = btn => { try { localStorage.setItem(TB, tbKey((A.cfg() || {}).emails || {})); } catch (e) {} btn.parentElement.remove(); };
  A.mailTestBar = () => { const em = (A.cfg() || {}).emails || {}; let shut = ''; try { shut = localStorage.getItem(TB) || ''; } catch (e) {} return em.redirectOn && shut !== tbKey(em) ? `<div class="note warn mail-test"><b>Testing:</b> every email goes to <b>${esc(em.redirectTo || 'no address yet, so nothing is sent')}</b>, not to guests or staff. <a href="#/emails/auto">Change</a><button type="button" class="mail-test-x" aria-label="Close this reminder" onclick="YCA.closeTestBar(this)">×</button></div>` : ''; };
  A.mailLabel = LABEL;
  const typeOf = o => o.type === 'sms' ? 'texts' : o.internal ? 'team' : o.campaign ? 'marketing' : GROUP(o.template || '');
  const TYPES = [['all', 'All types'], ['bookings', 'Bookings'], ['vouchers', 'Gift vouchers'], ['marketing', 'Marketing'], ['waitlist', 'Waitlist'], ['team', 'Team alerts'], ['texts', 'Text messages'], ['other', 'Other']];
  const STATES = [['all', 'Any status'], ['problems', 'Problems (bounced, failed)'], ['waiting', 'Waiting to send'], ['sent', 'Sent'], ['delivered', 'Delivered'], ['opened', 'Opened or clicked']];

  // an address that looks mistyped: a suggestion, or why it can't work
  const TYPO = { 'gmial.com': 'gmail.com', 'gamil.com': 'gmail.com', 'gmai.com': 'gmail.com', 'gmail.co': 'gmail.com', 'gmail.con': 'gmail.com', 'hotmial.com': 'hotmail.com', 'hotmai.com': 'hotmail.com', 'hotmail.con': 'hotmail.com', 'hotmail.co': 'hotmail.co.uk',
    'yahoo.co': 'yahoo.co.uk', 'yaho.co.uk': 'yahoo.co.uk', 'outlok.com': 'outlook.com', 'outlook.con': 'outlook.com', 'iclod.com': 'icloud.com', 'icloud.co': 'icloud.com', 'btinternet.co': 'btinternet.com', 'live.co': 'live.co.uk' };
  A.mailFix = to => { const e = String(to || '').trim().toLowerCase(); if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e)) return { why: 'This isn’t a complete email address' };
    const [u, d] = e.split('@'); if (TYPO[d]) return { why: `Looks like a typing mistake: ${d}`, fix: u + '@' + TYPO[d] }; if (/\.(con|cmo|ocm)$/.test(d)) return { why: 'The ending looks mistyped', fix: u + '@' + d.replace(/\.(con|cmo|ocm)$/, '.com') }; return null; };
  // emails that didn't get through in the last 30 days and haven't been sent again
  A.mailFailures = () => { const now = Date.now(); return (A.DB().outbox || []).filter(o => !o.test && o.type !== 'sms' && !o.retried && ['bounced', 'failed'].includes(A.mailState(o)) && now - new Date(o.at).getTime() < 30 * 864e5).sort((a, b) => (b.at || '').localeCompare(a.at || '')); };
  // how many times email to this address hasn't got through (30 days), and who to call about it
  const rejected = to => { const now = Date.now(), e = String(to || '').toLowerCase(); return (A.DB().outbox || []).filter(x => String(x.to || '').toLowerCase() === e && ['bounced', 'failed'].includes(A.mailState(x)) && now - new Date(x.at).getTime() < 30 * 864e5).length; };
  const whoFor = o => { const DB = A.DB(), e = String(o.to || '').toLowerCase(), b = o.bookingId ? DB.bookings.find(x => x.id === o.bookingId) : DB.bookings.find(x => x.customer && String(x.customer.email || '').toLowerCase() === e);
    const c = (b && b.customer) || Object.values(DB.customers || {}).find(x => String(x.email || '').toLowerCase() === e) || {}, v = (DB.vouchers || []).find(x => [x.email, x.buyerEmail].map(y => String(y || '').toLowerCase()).includes(e));
    return { name: [c.first, c.last].filter(Boolean).join(' ') || (v ? (String(v.buyerEmail || '').toLowerCase() === e ? v.buyer : v.recipient) : ''), phone: c.phone || '' }; };
  const callHint = o => { const n = rejected(o.to); if (n < 2) return ''; const w = whoFor(o);
    return `<span class="ml-call">Rejected ${n} times. Best to ${w.phone ? `call ${esc(w.name || 'them')} on <a href="tel:${esc(String(w.phone).replace(/\s/g, ''))}">${esc(w.phone)}</a>` : `contact ${esc(w.name || 'them')}`} and check their email address, then fix it here and send again.</span>`; };
  const whyFail = o => { const f = A.mailFix(o.to); if (f) return f.why + (f.fix ? `. Did they mean <strong class="ml-fix">${esc(f.fix)}</strong>?` : '.');
    return A.mailState(o) === 'bounced' ? 'The guest’s email provider sent it back: the address probably doesn’t exist, or the inbox is full.' : `It couldn’t be sent${o.error ? ': ' + esc(o.error) : ''}.`; };
  // send the same email again, to the same address or a corrected one (and correct the booking or voucher too, if wanted)
  A.mailRetry = async o => { const f = A.mailFix(o.to), b = o.bookingId ? A.DB().bookings.find(x => x.id === o.bookingId) : null;
    const r = await A.modal({ title: 'Send it again', ok: 'Send', body: `<p class="muted" style="margin-bottom:10px">“${esc(o.subject || '')}”, first sent ${ft(o.at)} to ${esc(o.to)}.</p>${A.f.text('to', 'Send to', f && f.fix ? f.fix : o.to, { type: 'email' })}
      ${b && b.customer && (b.customer.email || '').toLowerCase() === String(o.to).toLowerCase() ? A.f.sw('upd', 'Also change the email address on booking ' + esc(b.ref), true) : ''}`,
      onOk: m => { const v = A.read(m); if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(v.to || '').trim())) throw new Error('Enter a valid email address'); return v; } });
    if (!r) return; const to = String(r.to).trim(), keep = ['type', 'template', 'bookingId', 'ref', 'amount', 'subject', 'body', 'design', 'voucher', 'campaign', 'internal'];
    const job = St.queue({ ...Object.fromEntries(keep.filter(k => o[k] != null).map(k => [k, o[k]])), to, retryOf: o.id }); o.retried = job.id;
    if (r.upd && b) { const was = b.customer.email; b.customer.email = to; (b.history = b.history || []).push({ at: job.at, by: St.S.user.name, what: `Email address corrected: ${was} → ${to}` }); A.change('booking', b, `${b.ref}: email address corrected to ${to}`); }
    A.change('outbox', null, `Email resent to ${to}: ${o.subject || o.template}`); A.toast(St.S.mode === 'demo' ? 'Queued (demo: not really sent)' : 'Sent again'); A.refresh(); };

  // how email is doing, for this page and the owner's dashboard
  A.mailHealth = () => {
    const DB = A.DB(), cfg = A.cfg(), em = cfg.emails || {}, now = Date.now(), t = today(), day = 864e5, out = (DB.outbox || []).filter(o => !o.test);
    const recent = out.filter(o => now - new Date(o.at).getTime() < 7 * day && o.type !== 'sms'), st = recent.map(A.mailState);
    const n = s => st.filter(x => s.includes(x)).length, gone = n(['sent', 'delivered', 'opened', 'clicked']);
    const stuck = out.filter(o => o.status === 'queued' && o.type !== 'image' && now - new Date(o.at).getTime() > 2 * 3600e3).length;
    const isMail = o => !['image', 'sms'].includes(o.type) && !/not set up \(add OPENAI|pictures not set up/.test(o.error || ''), waiting = out.filter(o => o.status === 'waiting' && isMail(o) && /email not set up/.test(o.error || '')).length, bounced = n(['bounced']), failed = n(['failed']);
    const last = out.filter(o => ['sent', 'done'].includes(o.status) && o.type !== 'sms').map(o => o.done || o.at).sort().pop();
    // scheduled in the next 7 days: gift vouchers on a date, before-the-visit emails and balance reminders
    const in7 = E.addD(t, 7), pre = +em.preArrivalDays || 3, balD = +em.balanceReminderDays || 7, live = DB.bookings.filter(E.live);
    const sent = (b, k) => (b.emails || []).some(x => x.template === k);
    const sch = {
      vouchers: (DB.vouchers || []).filter(v => v.send === 'them' && v.sendOn && !v.sentAt && v.sendOn > t && v.sendOn <= in7 && v.status === 'active').length,
      before: live.filter(b => { const d = E.addD(b.date, -pre); return d >= t && d <= in7 && !sent(b, 'preArrival'); }).length,
      balance: live.filter(b => { const q = b.quote || {}; if (!q.balanceDue || E.paid(b) >= (q.total || 0) - 0.5) return false; const d = E.addD(q.balanceDue, -balD); return d >= t && d <= in7 && !sent(b, 'balance'); }).length };
    sch.total = sch.vouchers + sch.before + sch.balance;
    const problems = [];
    if (St.S.mode !== 'demo' && waiting) problems.push(`${waiting} email${waiting === 1 ? ' is' : 's are'} waiting because email isn’t set up yet (add the Resend key in Settings → Connections, and the “Sent from” address in Emails → Automatic emails)`);
    const notThrough = A.mailFailures ? A.mailFailures().length : bounced + failed;
    if (notThrough) problems.push(`${notThrough} email${notThrough === 1 ? '' : 's'} didn’t get through (bounced or failed). They’re listed below with the likely reason and a Send again button`);
    if (stuck) problems.push(`${stuck} email${stuck === 1 ? ' has' : 's have'} been waiting to send for over 2 hours: the background job may not be running`);
    return { notThrough, recent: recent.length, gone, delivered: n(['delivered', 'opened', 'clicked']), opened: n(['opened', 'clicked']), bounced, failed, waiting, stuck, queued: out.filter(o => o.status === 'queued').length, last, sch, problems };
  };

  A.views.maillog = () => {
    const DB = A.DB(), F = A._ml = A._ml || { q: '', type: 'all', st: 'all', n: 100 }, H = A.mailHealth(), pc = (a, b) => b ? Math.round(a / b * 100) + '%' : '—';
    const all = (DB.outbox || []).filter(o => !o.test).slice().sort((a, b) => (b.at || '').localeCompare(a.at || ''));
    const want = o => { const s = A.mailState(o); return F.st === 'all' || (F.st === 'problems' ? ['bounced', 'failed'].includes(s) : F.st === 'waiting' ? ['queued', 'waiting'].includes(s) : F.st === 'opened' ? ['opened', 'clicked'].includes(s) : F.st === 'delivered' ? ['delivered', 'opened', 'clicked'].includes(s) : s === F.st); };
    const q = F.q.trim().toLowerCase(), list = all.filter(o => (F.type === 'all' || typeOf(o) === F.type) && want(o) && (!q || `${o.to} ${o.subject} ${o.ref || ''}`.toLowerCase().includes(q)));
    const health = H.problems.length ? `<div class="note warn" style="margin-bottom:14px"><b>Needs a look:</b><ul style="margin:6px 0 0 18px">${H.problems.map(p => `<li>${esc(p)}</li>`).join('')}</ul></div>`
      : `<div class="note ok" style="margin-bottom:14px"><b>Emails are going out normally.</b> ${H.last ? 'Last one sent ' + ft(H.last) + '.' : ''}${St.S.mode === 'demo' ? ' (Demo: nothing is really sent.)' : ''}</div>`;
    const html = `<div class="vh"><div><div class="eyebrow">Guests & sales</div><h1>Email log</h1><p>Every email and text sent, whether it arrived and was opened. Click any one to see it exactly as it was sent.</p></div></div>
      ${health}
      ${(() => { const L = A.mailFailures(); return L.length ? `<div class="card ml-fail" style="margin-bottom:14px"><div class="card-h"><h3>Not getting through</h3><span class="badge bad">${L.length}</span></div>
        <p class="small muted" style="margin-bottom:8px">These didn’t reach the guest. Check the address, then send again.</p><div class="list">${L.slice(0, 20).map(o => `<div class="li"><span class="grow"><b>${esc(o.to)}</b><span class="small">${esc(o.subject || o.template || '')}${o.ref && !String(o.subject || '').includes(o.ref) ? ' · ' + esc(o.ref) : ''} · ${ft(o.at)}</span><span class="small muted">${whyFail(o)}</span>${callHint(o)}</span>
          <span style="display:flex;gap:6px;flex-wrap:wrap"><button class="btn sm" data-mlview="${esc(o.id)}">View</button><button class="btn sm pri" data-retry="${esc(o.id)}">${(A.mailFix(o.to) && A.mailFix(o.to).fix) || rejected(o.to) > 1 ? 'Update the address & resend' : 'Send again'}</button></span></div>`).join('')}</div></div>` : ''; })()}
      <div class="grid g4" style="margin-bottom:14px">
        <div class="kpi"><small>Sent, last 7 days</small><b>${H.gone}</b><span>${H.queued} waiting to send</span></div>
        <div class="kpi"><small>Delivered</small><b>${pc(H.delivered, H.gone)}</b><span>${H.delivered} of ${H.gone}</span></div>
        <div class="kpi"><small>Opened</small><b>${pc(H.opened, H.delivered)}</b><span>of those delivered</span></div>
        <div class="kpi"><small>Scheduled, next 7 days</small><b>${H.sch.total}</b><span>${[H.sch.before && H.sch.before + ' before-the-visit', H.sch.balance && H.sch.balance + ' balance', H.sch.vouchers && H.sch.vouchers + ' gift voucher' + (H.sch.vouchers === 1 ? '' : 's')].filter(Boolean).join(' · ') || 'none due'}</span></div></div>
      <div class="card" style="margin-bottom:12px;display:flex;gap:8px;flex-wrap:wrap"><input class="inp" id="mlq" placeholder="Search by email address, subject or booking reference" value="${esc(F.q)}" style="flex:1;min-width:220px">
        <select class="inp" id="mlt" style="width:auto">${TYPES.map(([v, t]) => `<option value="${v}" ${F.type === v ? 'selected' : ''}>${t}</option>`).join('')}</select>
        <select class="inp" id="mls" style="width:auto">${STATES.map(([v, t]) => `<option value="${v}" ${F.st === v ? 'selected' : ''}>${t}</option>`).join('')}</select></div>
      <div class="card flush"><div class="tbl-wrap"><table class="tbl ml-tbl"><thead><tr><th>Sent</th><th>To</th><th>Subject</th><th>Type</th><th>Status</th></tr></thead><tbody>
        ${list.slice(0, F.n).map(o => { const s = A.mailState(o), [l, c] = LABEL[s] || [s, '']; return `<tr class="click" data-mail="${esc(o.id)}"><td class="small">${ft(o.done || o.at)}</td><td class="small">${esc(o.to || '')}</td>
          <td><b>${esc(o.type === 'sms' ? 'Text: ' + (o.body || '').slice(0, 60) : o.subject || o.template || '')}</b>${o.ref ? ` <span class="small muted">${esc(o.ref)}</span>` : ''}</td><td class="small">${esc((TYPES.find(x => x[0] === typeOf(o)) || [, ''])[1])}</td>
          <td><span class="badge ${c}">${l}</span></td></tr>`; }).join('') || '<tr><td colspan="5"><div class="empty"><b>No emails match</b></div></td></tr>'}</tbody></table></div></div>
      ${list.length > F.n ? `<div style="text-align:center;margin-top:12px"><button class="btn" id="mlMore">Show more (${list.length - F.n} left)</button></div>` : ''}`;
    return { html, wire: el => {
      $$('[data-retry]', el).forEach(r => r.onclick = () => { const o = A.DB().outbox.find(x => x.id === r.dataset.retry); if (o) A.mailRetry(o); });
      $$('[data-mlview]', el).forEach(r => r.onclick = () => { const o = A.DB().outbox.find(x => x.id === r.dataset.mlview); if (o) A.mailModal(o); });
      $$('[data-mail]', el).forEach(r => r.onclick = () => { const o = A.DB().outbox.find(x => x.id === r.dataset.mail); if (o) A.mailModal(o); });
      const qi = $('#mlq', el); qi.oninput = () => { F.q = qi.value; clearTimeout(A._mlT); A._mlT = setTimeout(() => { A.refresh(); const x = $('#mlq'); x.focus(); x.setSelectionRange(x.value.length, x.value.length); }, 250); };
      $('#mlt', el).onchange = e => { F.type = e.target.value; F.n = 100; A.refresh(); }; $('#mls', el).onchange = e => { F.st = e.target.value; F.n = 100; A.refresh(); };
      const mm = $('#mlMore', el); if (mm) mm.onclick = () => { F.n += 200; A.refresh(); };
    } };
  };
})();
