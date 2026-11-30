/* Owner's dashboard (user 2026-11-29): the first screen for the owner, with what matters for running the spa:
   today at a glance, what needs attention, money, the next two weeks, the last 30 days, the team today and the latest bookings.
   Only the owner sees it (A.canRoute), and it is the owner's home page (A.homeRoute). Every figure links to where it comes from. */
(function () {
  const A = window.YCA, E = window.YCEngine, St = window.YCStore;
  const { esc, gbp, fd, today } = A;
  const pct = (a, b) => b ? Math.round(a / b * 100) : 0;
  const qt = b => { const q = b.quote && b.quote.total != null ? b.quote : (() => { try { return E.quote(A.cfg(), b); } catch (e) { return null; } })(); return (q && +q.total) || 0; };
  const owed = b => Math.max(0, Math.round((qt(b) - E.paid(b)) * 100) / 100);
  const ymd = s => String(s || '').slice(0, 10);
  const nice = d => new Date(d + 'T12:00:00').toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
  const change = (a, b, what) => { if (!b) return a ? `<span class="small muted">${what}: none</span>` : ''; const d = Math.round((a - b) / b * 100);
    return `<span class="${d >= 0 ? 'up' : 'down'}">${d >= 0 ? '▲' : '▼'} ${Math.abs(d)}%</span> <span class="small muted">vs ${what}</span>`; };

  A.views.dashboard = () => {
    const cfg = A.cfg(), DB = A.DB(), t = today(), live = DB.bookings.filter(E.live), u = St.S.user || {}, h = new Date().getHours();
    const rooms = cfg.rooms.filter(r => r.active !== false), nRooms = rooms.length || 1;
    const roomsOn = d => live.filter(b => b.nights && E.nightsOf(b).includes(d)).reduce((a, b) => a + (b.product === 'house' ? nRooms : (b.rooms || []).length), 0);
    const payments = DB.bookings.flatMap(b => (b.payments || []).map(p => ({ ...p, b })));
    const taken = (a, z) => payments.filter(p => ymd(p.at) >= a && ymd(p.at) <= z).reduce((s, p) => s + (+p.amount || 0), 0);

    // ---- today ----
    const todays = live.filter(b => b.date === t), guestsToday = todays.reduce((a, b) => a + (b.guests || 0), 0);
    const itemsToday = live.flatMap(b => (b.items || []).filter(i => (i.date || b.date) === t));
    let staffMins = 0; const onToday = cfg.staff.filter(s => s.active !== false).map(s => { const x = E.staffDay(cfg, s, t); if (!x) return null; const avail = x.spans.reduce((a, sp) => a + sp[1] - sp[0], 0); staffMins += avail;
      const used = itemsToday.filter(i => i.staff === s.id).reduce((a, i) => a + (i.min || 0), 0); return { s, x, avail, used }; }).filter(Boolean);
    const trMins = itemsToday.reduce((a, i) => a + (i.min || 0), 0), roomsTonight = roomsOn(t);

    // ---- needs attention ----
    const in7 = E.addD(t, 7);
    const pending = live.filter(b => b.status === 'pending' && b.date >= t);
    const dueSoon = live.filter(b => b.date >= t && b.date <= in7 && b.status !== 'pending' && owed(b) > 0.5);
    const reqs = ((DB.tasks || {}).requests || []).filter(r => r.status === 'pending'), sick = reqs.filter(r => r.offKind === 'sick');
    const sickToday = ((DB.tasks || {}).requests || []).filter(r => r.offKind === 'sick' && r.from <= t && (r.to || r.from) >= t && r.status !== 'declined');
    const support = A.ticketsNeedingReply ? A.ticketsNeedingReply().length : 0, consults = A.consultsToDo ? A.consultsToDo() : 0, todo = A.todoCount ? A.todoCount() : 0;
    const wait = DB.waitlist.filter(w => w.status === 'waiting' && w.date >= t).length;
    const att = [
      [support, 'message', 'messages', 'from guests need a reply', '#/support', 'mail'],
      [pending.length, 'booking is', 'bookings are', 'waiting for payment', '#/bookings', 'list'],
      [dueSoon.length, 'booking in the next 7 days has', 'bookings in the next 7 days have', `a balance to pay (${gbp(dueSoon.reduce((a, b) => a + owed(b), 0))})`, '#/bookings', 'price'],
      [sickToday.length, 'person is', 'people are', 'off sick today', '#/requests', 'staff'],
      [reqs.length - sick.length, 'staff request', 'staff requests', 'to approve (time off and changes)', '#/requests', 'rota'],
      [consults, 'consultation form', 'consultation forms', 'still to do today', '#/consults', 'log'],
      [live.filter(b => A.holdIssue && A.holdIssue(b, t) === 'send').length, 'whole-house stay needs', 'whole-house stays need', 'the damage hold link sending', '#/todo', 'price'],
      [live.filter(b => A.holdIssue && ['waiting', 'failed'].includes(A.holdIssue(b, t))).length, 'whole-house guest hasn’t', 'whole-house guests haven’t', 'added a card for the damage hold yet', '#/todo', 'price'],
      ...(() => { const H = A.mailHealth ? A.mailHealth() : null; if (!H) return []; return [[H.notThrough, 'email', 'emails', 'didn’t get through (wrong address?) and can be sent again', '#/maillog', 'mail'], [H.stuck, 'email has', 'emails have', 'been waiting to send for over 2 hours', '#/maillog', 'mail'], [St.S.mode === 'demo' ? 0 : H.waiting, 'email is', 'emails are', 'waiting because email isn’t set up yet', '#/maillog', 'mail']]; })(),
      [wait, 'guest is', 'guests are', 'on the waitlist', '#/waitlist', 'wait'],
      [todo, 'item', 'items', 'on the to-do list', '#/todo', 'list']].filter(a => a[0] > 0);

    // ---- money ----
    const m0 = t.slice(0, 8) + '01', dayN = +t.slice(8, 10), lm0 = E.addD(m0, -1).slice(0, 8) + '01', lmSame = E.addD(lm0, Math.min(dayN, 28) - 1);
    const y0 = t.slice(0, 4) + '-01-01', ly0 = (+t.slice(0, 4) - 1) + '-01-01', lySame = (+t.slice(0, 4) - 1) + t.slice(4);
    const takenM = taken(m0, t), takenLM = taken(lm0, lmSame), takenY = taken(y0, t), takenLY = taken(ly0, lySame);
    const bookedVal = (a, z) => live.filter(b => b.date >= a && b.date <= z).reduce((s, b) => s + qt(b), 0);
    const mEnd = E.addD(E.addD(m0, 32).slice(0, 8) + '01', -1), monthVal = bookedVal(m0, mEnd), lmVal = bookedVal(lm0, E.addD(m0, -1));
    const ahead30 = live.filter(b => b.date > t && b.date <= E.addD(t, 30)), aheadVal = ahead30.reduce((a, b) => a + qt(b), 0), aheadOwed = ahead30.reduce((a, b) => a + owed(b), 0);
    const vouch = (DB.vouchers || []).filter(v => v.status === 'active' && (!v.expires || v.expires >= t)), vLiab = vouch.reduce((a, v) => a + (+v.balance || 0), 0);

    // ---- next 14 days ----
    const next = Array.from({ length: 14 }, (_, i) => E.addD(t, i)).map(d => { const bs = live.filter(b => b.date === d); return { d, g: bs.reduce((a, b) => a + (b.guests || 0), 0), n: bs.length, tr: bs.reduce((a, b) => a + (b.items || []).length, 0), v: bs.reduce((a, b) => a + qt(b), 0), r: roomsOn(d), shut: !E.hours(cfg, d) }; });
    const gMax = Math.max(4, ...next.map(x => x.g));
    const W = 700, H = 170, P = 26, bw = (W - P) / 14 - 6;
    const chart = `<svg class="chart dash-chart" viewBox="0 0 ${W} ${H + 34}" role="img" aria-label="Guests booked each day for the next 14 days">
      <line x1="${P}" x2="${W}" y1="${H}" y2="${H}" stroke="#e1e0d9"/><text x="${P - 6}" y="14" text-anchor="end">${gMax}</text><text x="${P - 6}" y="${H}" text-anchor="end">0</text>
      ${next.map((x, i) => { const bh = (H - 18) * x.g / gMax, X = P + 3 + i * (bw + 6); return `<g class="day" data-i="${i}" tabindex="0" role="button" aria-label="${nice(x.d)}: ${x.g} guest${x.g === 1 ? '' : 's'}, ${x.n} booking${x.n === 1 ? '' : 's'}, ${x.r} of ${nRooms} rooms${x.shut ? ', closed' : ''}"><rect class="hit" x="${X - 3}" y="0" width="${bw + 6}" height="${H + 34}" fill="transparent"/>
        <rect x="${X}" y="${H - bh}" width="${bw}" height="${Math.max(0, bh)}" rx="4" fill="${x.d === t ? '#2f5d50' : '#7d9b8c'}"/>${x.g ? `<text x="${X + bw / 2}" y="${H - bh - 5}" text-anchor="middle" class="v">${x.g}</text>` : ''}
        <text x="${X + bw / 2}" y="${H + 15}" text-anchor="middle">${x.shut ? '·' : ''}${new Date(x.d + 'T12:00:00').toLocaleDateString('en-GB', { weekday: 'narrow' })}</text><text x="${X + bw / 2}" y="${H + 29}" text-anchor="middle">${+x.d.slice(8)}</text></g>`; }).join('')}</svg>`;
    const strip = `<div class="occ">${next.map((x, i) => `<span data-i="${i}" style="--o:${Math.min(1, x.r / nRooms)}" class="${x.d === t ? 'on' : ''}"><b>${pct(x.r, nRooms)}%</b></span>`).join('')}</div>`;

    // ---- the chosen period (user 2026-11-29: bookings in the period by source) ----
    const f30 = E.addD(t, -29), perLen = 30; made = DB.bookings.filter(b => ymd(b.created) >= f30), madeLive = made.filter(E.live), madeVal = madeLive.reduce((a, b) => a + qt(b), 0);
    const p30 = E.addD(f30, -perLen), madePrev = DB.bookings.filter(b => ymd(b.created) >= p30 && ymd(b.created) < f30 && E.live(b)), madePrevVal = madePrev.reduce((a, b) => a + qt(b), 0);
    const avgVal = madeLive.length ? madeVal / madeLive.length : 0, canc30 = DB.bookings.filter(b => b.status === 'cancelled' && b.date >= f30 && b.date <= t).length, visits30 = live.filter(b => b.date >= f30 && b.date <= t);
    const firstSeen = {}; live.forEach(b => { const e = ((b.customer || {}).email || '').toLowerCase(); if (e && (!firstSeen[e] || b.date < firstSeen[e])) firstSeen[e] = b.date; });
    const guests30 = [...new Set(visits30.map(b => ((b.customer || {}).email || '').toLowerCase()).filter(Boolean))], returning = guests30.filter(e => firstSeen[e] < f30).length;
    const topT = Object.entries(visits30.flatMap(b => (b.items || []).filter(i => !/-inc/.test(i.key || ''))).reduce((o, i) => (o[i.tid] = (o[i.tid] || 0) + 1, o), {})).map(([k, n]) => [A.tname(k), n]).sort((a, b) => b[1] - a[1]).slice(0, 5);
    const SRC = { web: 'Website', phone: 'Phone', email: 'Email', 'walk-in': 'Walk-in', admin: 'Taken by the team', booking: 'Booking.com', expedia: 'Expedia', airbnb: 'Airbnb', vrbo: 'Vrbo', agoda: 'Agoda', ctrip: 'Trip.com', google: 'Google' };
    const srcName = b => (b.channel && b.channel.name) || SRC[b.source] || (b.source ? String(b.source).replace(/^./, c => c.toUpperCase()) : 'Taken by the team');
    const bySrc = madeLive.reduce((o, b) => { const k = srcName(b); o[k] = o[k] || { n: 0, v: 0, site: !!b.channel }; o[k].n++; o[k].v += qt(b); return o; }, {});
    const srcs = Object.entries(bySrc).sort((a, b) => b[1].n - a[1].n), siteN = srcs.filter(([, x]) => x.site).reduce((a, [, x]) => a + x.n, 0);
    const srcTable = srcs.length ? `<div class="src-tot"><b>${madeLive.length}</b> booking${madeLive.length === 1 ? '' : 's'} made · ${gbp(madeVal)}${siteN ? ` · ${siteN} from booking sites` : ''}</div>
      ${srcs.map(([k, x]) => `<div class="hbar src"><span>${esc(k)}</span><span class="bar"><i style="width:${x.n / srcs[0][1].n * 100}%"></i></span><span class="r tnum"><b>${x.n}</b> <small>${pct(x.n, madeLive.length)}%</small></span><small class="src-v">${gbp(x.v)}</small></div>`).join('')}` : '<p class="small muted">No bookings made in the last 30 days.</p>';
    const byProd = Object.entries(visits30.reduce((o, b) => (o[b.product] = (o[b.product] || 0) + qt(b), o), {})).map(([k, v]) => [A.pname(k), v, k]).sort((a, b) => b[1] - a[1]);
    const hb = (rows, fmt) => { const mx = Math.max(1, ...rows.map(r => r[1])); return rows.length ? rows.map(r => `<div class="hbar"><span>${r[2] && A.prodDot ? A.prodDot(r[2]) + ' ' : ''}${esc(r[0])}</span><span class="bar"><i style="width:${r[1] / mx * 100}%"></i></span><span class="r tnum">${fmt ? fmt(r[1]) : r[1]}</span></div>`).join('') : '<p class="small muted">Nothing yet.</p>'; };

    const nowIso = new Date().toISOString(), recent = DB.bookings.filter(b => b.created && b.created <= nowIso).sort((a, b) => String(b.created || '').localeCompare(String(a.created || ''))).slice(0, 6);
    const kpi = (l, v, s, href) => `<a class="kpi dash-k" href="${href}"><small>${l}</small><b>${v}</b><span>${s || ''}</span></a>`;
    const first = String(u.name || '').trim().split(/\s+/)[0];

    const html = `<div class="vh"><div><div class="eyebrow">${new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</div><h1>Good ${h < 12 ? 'morning' : h < 18 ? 'afternoon' : 'evening'}${first ? ', ' + esc(first) : ''}</h1>
        <p>${E.hours(cfg, t) ? `The spa is open today${(E.hours(cfg, t).start && E.hours(cfg, t).end) ? `, ${E.hours(cfg, t).start} to ${E.hours(cfg, t).end}` : ''}.` : 'The spa is closed today.'} ${att.length ? `${att.length} thing${att.length === 1 ? '' : 's'} need${att.length === 1 ? 's' : ''} your attention.` : 'Nothing needs your attention.'}</p></div>
        <div class="acts"><a class="btn" href="#/today">Day View</a>${A.myStaff() ? `<a class="btn" href="#/staffday/${esc(A.myStaff())}">My Day</a>` : ''}<a class="btn" href="#/reports">Reports</a></div></div>

      <h2 class="dash-h">Today</h2>
      <div class="grid g4 dash-row">${kpi('Guests visiting', guestsToday, `${todays.length} booking${todays.length === 1 ? '' : 's'}`, '#/today')}${kpi('Treatments', itemsToday.length, staffMins ? `${pct(trMins, staffMins)}% of therapist time booked` : 'No therapists on', '#/today')}
        ${kpi('Rooms tonight', `${roomsTonight} of ${rooms.length}`, `${pct(roomsTonight, nRooms)}% occupied`, '#/calendar')}${kpi('Taken today', gbp(taken(t, t)), 'payments and deposits', '#/reports')}</div>

      <div class="grid g-dash">
        <div class="card"><div class="card-h"><h3>Needs your attention</h3>${att.length ? `<span class="dash-badge">${att.length}</span>` : ''}</div>
          ${att.length ? `<div class="att">${att.map(([n, one, many, rest, href, ic]) => `<a href="${href}" class="att-i"><span class="att-ic">${A.ic[ic] || ''}</span><span><b>${n}</b> ${n === 1 ? one : many} ${rest}</span>${A.ic.right || '›'}</a>`).join('')}</div>` : '<p class="muted">All clear. Nothing is waiting on you.</p>'}</div>
        <div class="card"><div class="card-h"><h3>Team on today</h3><a class="small" href="#/rota">Rota</a></div>
          ${onToday.length ? `<div class="team">${onToday.map(o => `<a href="#/staffday/${esc(o.s.id)}" class="team-i"><i style="background:${esc(o.s.colour || '#8a9a85')}"></i><span><b>${esc(o.s.name)}</b><small>${E.M ? '' : ''}${o.x.spans.map(sp => `${String(Math.floor(sp[0] / 60)).padStart(2, '0')}:${String(sp[0] % 60).padStart(2, '0')}–${String(Math.floor(sp[1] / 60)).padStart(2, '0')}:${String(sp[1] % 60).padStart(2, '0')}`).join(', ')}</small></span><span class="team-u"><span class="bar"><i style="width:${Math.min(100, pct(o.used, o.avail))}%"></i></span><small>${pct(o.used, o.avail)}% booked</small></span></a>`).join('')}</div>` : '<p class="muted">No therapists are working today.</p>'}
          ${sickToday.length ? `<p class="small" style="margin-top:10px">Off sick: ${sickToday.map(r => esc((cfg.staff.find(s => s.id === r.staffId) || {}).name || 'someone')).join(', ')}</p>` : ''}</div>
      </div>

      <h2 class="dash-h">Money</h2>
      <div class="grid g4 dash-row">${kpi('Taken this month', gbp(takenM), change(takenM, takenLM, 'same point last month'), '#/reports')}${kpi('Booked for this month', gbp(monthVal), change(monthVal, lmVal, 'last month'), '#/reports')}
        ${kpi('Taken this year', gbp(takenY), change(takenY, takenLY, 'same point last year'), '#/reports')}${kpi('Next 30 days', gbp(aheadVal), `${ahead30.length} bookings · ${gbp(aheadOwed)} still to pay`, '#/bookings')}</div>
      <p class="small muted dash-note">Gift vouchers outstanding: <b>${gbp(vLiab)}</b> across ${vouch.length} voucher${vouch.length === 1 ? '' : 's'} (money already taken for visits still to come). <a href="#/vouchers">Vouchers</a></p>

      <h2 class="dash-h">The next two weeks</h2>
      <div class="card"><div class="card-h"><h3>Guests booked each day</h3><span class="small muted">Today is darker · point at or tap a day for details</span></div><div class="dash-cw">${chart}<div class="dash-tip" hidden></div></div>
        <div class="card-h" style="margin:18px 0 8px"><h3>Rooms booked each night</h3><span class="small muted">of ${rooms.length} rooms</span></div>${strip}</div>

      <h2 class="dash-h">The last 30 days</h2>
      <div class="grid g4 dash-row">${kpi('Bookings made', madeLive.length, change(madeVal, madePrevVal, 'the 30 days before') + ` <span class="small muted">· ${gbp(madeVal)}</span>`, '#/bookings')}${kpi('Average booking', gbp(avgVal), 'value of bookings made', '#/reports')}
        ${kpi('Returning guests', pct(returning, guests30.length) + '%', `${returning} of ${guests30.length} guests had been before`, '#/customers')}${kpi('Cancellations', canc30, `${pct(canc30, canc30 + visits30.length)}% of visits due`, '#/bookings')}</div>
      <div class="grid g3 dash-bars">
        <div class="card"><div class="card-h"><h3>Income by type</h3><span class="small muted">visits in the last 30 days</span></div>${hb(byProd, v => gbp(v))}</div>
        <div class="card"><div class="card-h"><h3>Most popular treatments</h3><span class="small muted">extras booked</span></div>${hb(topT)}</div>
        <div class="card"><div class="card-h"><h3>Bookings by source</h3><span class="small muted">made in the last 30 days</span></div>${srcTable}</div>
      </div>

      <div class="card"><div class="card-h"><h3>Latest bookings</h3><a class="small" href="#/bookings">All bookings</a></div>
        <div class="tbl-wrap"><table class="tbl"><thead><tr><th>Booked</th><th>Guest</th><th>What</th><th>Visit</th><th class="r">Value</th><th>Status</th></tr></thead><tbody>
        ${recent.map(b => `<tr><td class="small">${b.created ? fd(ymd(b.created)) : ''}</td><td><a href="#/booking/${esc(b.id)}">${esc(A.cust ? A.cust(b) : '')}</a></td><td>${A.prodDot ? A.prodDot(b.product) + ' ' : ''}${esc(A.pname(b.product))}</td><td>${fd(b.date)}</td><td class="r tnum">${gbp(qt(b))}</td><td><span class="pill ${esc(b.status)}">${esc(String(b.status || '').replace(/^./, c => c.toUpperCase()))}</span></td></tr>`).join('') || '<tr><td colspan="6" class="muted">No bookings yet.</td></tr>'}</tbody></table></div></div>`;
    // the day tooltip: guests, bookings, treatments, rooms and value
    const wire = el => {
      const cw = el.querySelector('.dash-cw'); if (!cw) return; const tip = cw.querySelector('.dash-tip');
      const show = (i, anchor) => { const x = next[i]; if (!x) return;
        el.querySelectorAll('.dash-chart g.day').forEach(g => g.classList.toggle('on', +g.dataset.i === i));
        tip.innerHTML = `<b>${nice(x.d)}${x.d === t ? ' (today)' : ''}</b>${x.shut ? '<span class="muted">The spa is closed</span>' : ''}<span>Guests <b>${x.g}</b></span><span>Bookings <b>${x.n}</b></span><span>Treatments <b>${x.tr}</b></span><span>Rooms <b>${x.r} of ${nRooms}</b></span><span>Booked value <b>${gbp(x.v)}</b></span>`;
        tip.hidden = false; const cr = cw.getBoundingClientRect(), ar = anchor.getBoundingClientRect(), left = ar.left - cr.left + ar.width / 2 - tip.offsetWidth / 2;
        tip.style.left = Math.max(0, Math.min(cr.width - tip.offsetWidth, left)) + 'px'; tip.style.top = Math.max(0, ar.top - cr.top - tip.offsetHeight - 8) + 'px'; };
      const hide = () => { tip.hidden = true; el.querySelectorAll('.dash-chart g.day.on').forEach(g => g.classList.remove('on')); };
      el.querySelectorAll('.dash-chart g.day').forEach(g => { const i = +g.dataset.i, bar = g.querySelector('rect:not(.hit)') || g;
        g.addEventListener('pointerenter', () => show(i, bar)); g.addEventListener('focus', () => show(i, bar)); g.addEventListener('blur', hide);
        g.addEventListener('click', () => { if (!tip.hidden && g.classList.contains('on')) hide(); else show(i, bar); }); });
      cw.querySelector('.dash-chart').addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') hide(); });
      el.querySelectorAll('.occ span[data-i]').forEach(sp => { const i = +sp.dataset.i; sp.addEventListener('pointerenter', () => show(i, sp)); sp.addEventListener('click', () => show(i, sp)); sp.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') hide(); }); });
    };
    return { html, wire };
  };
})();
