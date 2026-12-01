/* Calendars: Day / Week / Month (like a mail app's calendar) and the Room calendar. */
(function () {
  const A = window.YCA, E = window.YCEngine, St = window.YCStore;
  const { $, $$, esc, gbp, fd, fdy, today, PCOL, PINK } = A;
  const V = A.views;
  const live = () => A.DB().bookings.filter(E.live);
  const mon = d => { while (E.dow(d) !== 1) d = E.addD(d, -1); return d; };
  const ymOf = d => d.slice(0, 7);
  const monthName = d => A.dObj(d).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' });
  const narrow = () => innerWidth < 760;
  const fl = () => ((location.hash.split('?p=')[1]) || '').split(',').filter(k => A.cfg().products[k]);
  const qs = () => { const f = fl(); return f.length ? '?p=' + f.join(',') : ''; };
  const show = k => { const f = fl(); return !f.length || f.includes(k); };

  // what happens on a day: timed events (sessions, treatments) and all-day ones (stays)
  function dayEvents(d) {
    const cfg = A.cfg(), out = [];
    for (const b of live()) {
      if (!show(b.product)) continue;
      const p = cfg.products[b.product]; if (!p) continue;
      if (p.kind === 'stay' || p.kind === 'house') {
        if (b.date <= d && d < E.addD(b.date, b.nights)) out.push({ b, allDay: true, first: b.date === d });
        else if (E.addD(b.date, b.nights) === d) out.push({ b, allDay: true, leaving: true });
        continue;
      }
      if (b.date !== d) continue;
      let s, e;
      if (p.kind === 'treat') { const its = (b.items || []).filter(i => (i.date || b.date) === d); if (!its.length) continue; s = Math.min(...its.map(i => E.T(i.start))); if (d === b.date && E.arriveAt) { const ar = E.arriveAt(cfg, b); if (ar) s = Math.min(s, E.T(ar)); } e = Math.max(...its.map(i => E.T(i.start) + i.min)); }   // from their arrival time (user 2026-11-27)
      else { const ses = E.session(cfg, b.sessionId); if (!ses) continue; s = E.T(E.arriveAt ? E.arriveAt(cfg, b) || ses.start : ses.arrive || ses.start); e = E.T(ses.end); }   // from check-in (arrival), not the session start (user 2026-11-27)
      out.push({ b, s, e });
    }
    return out;
  }
  // put overlapping events side by side
  // side by side only within a group of overlapping events (like Outlook): a lone event gets the full width
  const lanes = evs => { evs.sort((a, b) => a.s - b.s || b.e - a.e); let cluster = [], end = -1;
    const flush = () => { const ends = []; cluster.forEach(ev => { let l = ends.findIndex(x => x <= ev.s); if (l < 0) { l = ends.length; ends.push(0); } ends[l] = ev.e; ev.lane = l; }); cluster.forEach(ev => ev.lanes = ends.length); cluster = []; };
    evs.forEach(ev => { if (ev.s >= end) { flush(); end = -1; } cluster.push(ev); end = Math.max(end, ev.e); }); flush(); return evs; };
  const label = b => `${A.cust(b)} · ${b.guests}`;
  const evStyle = k => { const c = PCOL[k] || '#8a9a85'; return `--c:${c};background:color-mix(in srgb, ${c} 13%, #fff);color:var(--ink);border-left:3px solid ${c}`; };

  // ---------- shared toolbar (mail-app style) ----------
  function toolbar(mode, d, title) {
    const step = mode === 'day' ? 1 : mode === '3day' ? 3 : mode === 'week' ? 7 : 0;
    const prev = mode === 'month' ? ymOf(E.addD(d.slice(0, 8) + '01', -1)) + '-01' : E.addD(d, -step);
    const next = mode === 'month' ? ymOf(E.addD(d.slice(0, 8) + '01', 32)) + '-01' : E.addD(d, step);
    const prods = Object.entries(A.cfg().products), f = fl();
    const tog = k => { const n = f.includes(k) ? f.filter(x => x !== k) : f.concat([k]); return `#/calendar/${mode}/${d}${n.length ? '?p=' + n.join(',') : ''}`; };
    return `<div class="page-tabs"><a href="#/calendar" class="on">Work calendar</a><a href="#/roomcal" class="">Room bookings</a><a href="#/troomcal" class="">Treatment rooms</a></div><div class="cal-bar"><div class="cal-bar-l"><a class="btn" href="#/calendar/${mode}/${today()}${qs()}">Today</a><a class="icon-btn" href="#/calendar/${mode}/${prev}${qs()}" title="Previous" aria-label="Previous">${A.ic.left}</a><a class="icon-btn" href="#/calendar/${mode}/${next}${qs()}" title="Next" aria-label="Next">${A.ic.right}</a><h1 class="cal-title">${title}</h1><input type="date" class="inp cal-jump" id="calJump" value="${d}" aria-label="Go to a date" title="Go to a date"></div>
      <div class="cal-bar-r"><div class="seg cal-modes">${[['day', 'Day'], ['3day', '3 days'], ['week', 'Week'], ['month', 'Month']].map(([m, t]) => `<a href="#/calendar/${m}/${d}${qs()}" class="${m === mode ? 'on' : ''}">${t}</a>`).join('')}</div></div></div>
      <details class="cal-filter-dd"><summary>${A.ic.list} ${f.length ? `Showing ${f.length} type${f.length > 1 ? 's' : ''}` : 'Showing everything'}</summary><div class="cal-filter-menu"><a class="chip sm ${!f.length ? 'on' : ''}" href="#/calendar/${mode}/${d}">Everything</a>${prods.map(([k, p]) => `<a class="chip sm ${f.includes(k) ? 'on' : ''}" href="${tog(k)}">${A.prodDot(k)} ${esc(p.name)}</a>`).join('')}</div></details>`;
  }
  // little month on the left
  function mini(d, mode) {
    const first = d.slice(0, 8) + '01', sw = (E.dow(first) + 6) % 7, dim = new Date(+d.slice(0, 4), +d.slice(5, 7), 0).getDate(), t = today();
    const wk = mon(d), inWeek = x => (mode === 'week' && x >= wk && x <= E.addD(wk, 6)) || (mode === '3day' && x >= d && x <= E.addD(d, 2));
    let h = ['M', 'T', 'W', 'T', 'F', 'S', 'S'].map(x => `<span class="dw">${x}</span>`).join('') + '<span></span>'.repeat(sw);
    for (let i = 1; i <= dim; i++) { const x = first.slice(0, 8) + String(i).padStart(2, '0'), busy = live().some(b => b.date === x && show(b.product)); h += `<a href="#/calendar/${mode === 'month' ? 'day' : mode}/${x}${qs()}" class="${x === t ? 'today' : ''} ${x === d && mode === 'day' ? 'on' : ''} ${inWeek(x) ? 'wk' : ''}">${i}${busy ? '<i></i>' : ''}</a>`; }
    const pm = ymOf(E.addD(first, -1)) + '-01', nm = ymOf(E.addD(first, 32)) + '-01';
    return `<div class="mini-cal"><div class="mini-h"><a class="icon-btn" href="#/calendar/${mode}/${pm}${qs()}">${A.ic.left}</a><b>${monthName(d)}</b><a class="icon-btn" href="#/calendar/${mode}/${nm}${qs()}">${A.ic.right}</a></div><div class="mini-g">${h}</div></div>
      <a class="btn pri" style="width:100%;justify-content:center;margin-top:12px" href="#/new?date=${d >= t ? d : t}">${A.ic.plus} New booking</a>
      <div class="legend" style="flex-direction:column;gap:6px;margin-top:14px">${Object.entries(A.cfg().products).map(([k, p]) => `<span><i style="background:${PCOL[k]}"></i>${esc(p.name)}</span>`).join('')}</div>
      <a class="btn sm ghost" style="margin-top:10px" href="#/roomcal">${A.ic.bed} Room calendar</a>`;
  }

  // ---------- time grid (day and week) ----------
  function timeGrid(days, mode) {
    const cfg = A.cfg(), t = today(), PX = 0.9;
    // week view: one block per session (with a count) so busy days stay readable; day view: one block per booking
    const group = evs => { if (mode !== 'week') return evs; const out = [], by = {}; for (const ev of evs) { const k = ev.b.sessionId ? ev.b.product + '|' + ev.b.sessionId : null; if (!k) { out.push(ev); continue; } if (!by[k]) out.push(by[k] = { ...ev, list: [] }); by[k].list.push(ev.b); } return out; };
    const all = days.map(d => ({ d, evs: lanes(group(dayEvents(d).filter(x => !x.allDay))), stays: dayEvents(d).filter(x => x.allDay) }));
    const times = all.flatMap(x => x.evs.flatMap(e => [e.s, e.e]));
    const t0 = Math.floor((Math.min(9 * 60, ...times) - 30) / 60) * 60, t1 = Math.ceil((Math.max(18 * 60, ...times) + 30) / 60) * 60, H = (t1 - t0) * PX;
    const y = m => (m - t0) * PX, nowM = new Date().getHours() * 60 + new Date().getMinutes();
    const head = all.map(x => `<a class="tg-dh ${x.d === t ? 'today' : ''}" href="#/calendar/day/${x.d}${qs()}"><small>${['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][E.dow(x.d)]}</small><b>${+x.d.slice(8)}</b></a>`).join('');
    const allDay = all.map(x => `<div class="tg-ad ${x.d === t ? 'today' : ''}">${x.stays.map(s => `<a class="ev-ad" href="#/booking/${s.b.id}" style="${evStyle(s.b.product)}" title="${esc(A.pname(s.b.product))} · ${esc(A.guestNames(s.b).join(', '))}">${s.leaving ? '↩ ' : s.first ? '' : '· '}${esc(A.cust(s.b))}${s.first ? ' · arrives' : s.leaving ? ' leaves' : ''}</a>`).join('')}</div>`).join('');
    const lines = []; for (let m = t0; m <= t1; m += 60) lines.push(`<div class="tl-line" style="top:${y(m)}px"></div>`);
    // food service (user, 2026-11-26): lunch and the other services on the calendar, click for who's eating what
    const FIX = E.index(cfg, A.DB().bookings);
    // a booking that starts during a food service shows its name below the food block (user 2026-11-27)
    const foodSlots = d => Object.entries((FIX.food || {})[d] || {}).map(([sid, n]) => { const sv = n && E.service(cfg, sid, d); return sv ? [E.T(sv.start), E.T(sv.end)] : null; }).filter(Boolean);
    const foodBand = d => Object.entries((FIX.food || {})[d] || {}).map(([sid, n]) => { const sv = E.service(cfg, sid, d); if (!sv || !n) return '';
      const st = ((FIX.duty || {})[d] || {})[sid] || [];
      return `<div class="tg-food" style="top:${y(E.T(sv.start))}px;height:${Math.max(16, (E.T(sv.end) - E.T(sv.start)) * PX)}px"><button type="button" class="tg-food-chip" data-food="${d}|${sid}" title="${esc(sv.name)}: ${n} guests"><b>🍽 ${esc(sv.name.replace(/ service$/i, ''))} · ${sv.start}–${sv.end}</b><span>${n} guest${n === 1 ? '' : 's'}${st.length ? ' · served by ' + st.map(x => esc(A.sname(x))).join(', ') : ' · nobody free to serve'}</span></button></div>`; }).join('');
    // food has its own strip on the right of days that have it, so bookings and lunch never cover each other (user 2026-11-27)
    const FW = mode === 'day' ? '190px' : mode === '3day' ? '64px' : '24px';
    const cols = all.map(x => `<div class="tg-col ${x.d === t ? 'today' : ''}" data-day="${x.d}" style="height:${H}px;--fw:${foodSlots(x.d).length ? FW : '0px'}">${lines.join('')}${foodBand(x.d)}
      ${x.evs.map(ev => { const grp = ev.list && ev.list.length > 1, n = grp ? ev.list.reduce((a, b) => a + b.guests, 0) : ev.b.guests, ses = E.session(cfg, ev.b.sessionId);
        const its = (grp ? ev.list : [ev.b]).flatMap(b => (b.items || []).filter(i => (i.date || b.date) === x.d).map(i => ({ ...i, b })));
        // treatments close together go side by side instead of on top of each other (user 2026-11-27)
        const minM = 16 / PX, lanesOf = (() => { const sorted = its.map((i, k) => ({ k, s: E.T(i.start), e: E.T(i.start) + Math.max(i.min, minM) })).sort((a, b) => a.s - b.s), out = {}; let group = [], gEnd = -1;
          const flush = () => { const ends = []; group.forEach(g => { let l = ends.findIndex(x => x <= g.s); if (l < 0) { l = ends.length; ends.push(0); } ends[l] = g.e; out[g.k] = { lane: l }; }); group.forEach(g => out[g.k].n = ends.length); group = []; };
          sorted.forEach(g => { if (g.s >= gEnd) { flush(); gEnd = -1; } group.push(g); gEnd = Math.max(gEnd, g.e); }); flush(); return out; })();
        const tick = its.map((i, k) => { const top = (E.T(i.start) - ev.s) * PX, L = lanesOf[k] || { lane: 0, n: 1 }; return `<span class="tg-tr" data-it="${i.b.id}|${i.key}" style="top:${top}px;height:${Math.max(10, i.min * PX - 1)}px;${L.n > 1 ? `width:calc(56% / ${L.n} - 2px);min-width:0;right:calc(3px + 56% * ${(L.n - 1 - L.lane) / L.n})` : ''}" title="${i.start} ${esc(A.iname(i))} · ${esc(A.sname(i.staff))}${grp ? ' · ' + esc(A.cust(i.b)) : ''}"><em>${i.start}</em> ${esc(A.iname(i).replace(/^20-minute /, '20m '))}<i>${A.initials(A.sname(i.staff))}</i></span>`; }).join('');
        return `<a class="tg-ev ${its.length ? 'has-tr' : ''}" title="${esc(grp ? ev.list.map(b => A.cust(b) + ' · ' + b.guests).join(' | ') : A.guestNames(ev.b).join(', '))}" ${grp ? '' : `data-bk="${ev.b.id}"`} href="${grp ? `#/calendar/day/${x.d}${qs()}` : '#/booking/' + ev.b.id}" style="top:${y(ev.s)}px;height:${Math.max(22, (ev.e - ev.s) * PX - 2)}px;left:calc((100% - var(--fw, 0px)) * ${ev.lane / ev.lanes} + 2px);width:calc((100% - var(--fw, 0px)) / ${ev.lanes} - 4px);${evStyle(ev.b.product)}" title="${esc(A.pname(ev.b.product))}${grp ? ` · ${ev.list.length} bookings` : ' · ' + esc(A.cust(ev.b))}"><b>${E.HM(ev.s)} ${grp ? `${n} guests` : esc(label(ev.b))}</b><span>${esc(A.pname(ev.b.product))}${ses ? ' · ' + esc(ses.name) : ''}${grp ? ` · ${ev.list.length} bookings` : ''}</span><span class="tg-trs">${tick}</span></a>`; }).join('')}
      ${x.d === t && nowM >= t0 && nowM <= t1 ? `<div class="tl-now" style="top:${y(nowM)}px"></div>` : ''}</div>`).join('');
    return `<div class="tg" style="--n:${days.length}"><div class="tg-head"><div class="tg-gut"></div>${head}</div>
      <div class="tg-allday"><div class="tg-gut small muted">Stays</div>${allDay}</div>
      <div class="tg-body"><div class="tg-hours" style="height:${H}px">${Array.from({ length: (t1 - t0) / 60 + 1 }, (_, i) => `<span style="top:${i * 60 * PX}px">${E.HM(t0 + i * 60)}</span>`).join('')}</div>${cols}</div></div>`;
  }
  // phones: an agenda list instead of a 7-column grid
  function agenda(days) {
    const t = today();
    return `<div class="agenda">${days.map(d => { const evs = dayEvents(d).sort((a, b) => (a.allDay ? -1 : a.s) - (b.allDay ? -1 : b.s));
      return `<div class="ag-day ${d === t ? 'today' : ''}"><a class="ag-dh" href="#/calendar/day/${d}${qs()}"><b>${['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][E.dow(d)]} ${+d.slice(8)}</b><span>${d === t ? 'Today' : fd(d, { month: 'short' })}</span></a>
        <div class="ag-list">${evs.length ? evs.map(ev => `<a class="ag-ev" href="#/booking/${ev.b.id}"><span class="ag-t">${ev.allDay ? (ev.first ? 'Arrives' : ev.leaving ? 'Leaves' : 'Staying') : E.HM(ev.s)}</span><i style="background:${PCOL[ev.b.product]}"></i><span class="grow"><b>${esc(A.cust(ev.b))}</b><small>${esc(A.pname(ev.b.product))} · ${ev.b.guests} guest${ev.b.guests > 1 ? 's' : ''}</small></span></a>`).join('') : '<p class="small muted" style="padding:6px 0">Nothing booked</p>'}</div></div>`; }).join('')}</div>`;
  }
  // ---------- month ----------
  function month(d) {
    const cfg = A.cfg(), t = today(), first = d.slice(0, 8) + '01', sw = (E.dow(first) + 6) % 7, dim = new Date(+d.slice(0, 4), +d.slice(5, 7), 0).getDate();
    const roomsAll = cfg.rooms.filter(r => r.active !== false).length || 1;
    let cells = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map(x => `<div class="dw">${x}</div>`).join('') + '<div class="d out"></div>'.repeat(sw);
    for (let i = 1; i <= dim; i++) {
      const x = first.slice(0, 8) + String(i).padStart(2, '0'), evs = dayEvents(x), timed = evs.filter(e => !e.allDay).sort((a, b) => a.s - b.s), stays = evs.filter(e => e.allDay && !e.leaving);
      const closed = E.closedAllDay(cfg, x, ['all']) || !E.hours(cfg, x), cls = E.closures(cfg, x, ['all', 'spa', 'rooms', 'treatments']);
      const rows = [...cls.map(c => `<span class="ev cl">${esc(c.reason || 'Closed')}</span>`), ...stays.filter(s => s.first || s.b.product === 'house').map(s => `<span class="ev" style="${evStyle(s.b.product)}">${esc(A.cust(s.b))} · ${s.b.product === 'house' ? 'whole house' : 'stay'}</span>`), ...timed.map(e => `<span class="ev ev-t"><i style="background:${PCOL[e.b.product]}"></i>${E.HM(e.s)} ${esc(A.cust(e.b))}</span>`)];
      const roomsUsed = new Set(live().filter(b => b.nights && b.date <= x && x < E.addD(b.date, b.nights)).flatMap(b => b.product === 'house' ? cfg.rooms.map(r => r.id) : b.rooms || [])).size;
      cells += `<a class="d ${x === t ? 'today' : ''} ${closed ? 'closed' : ''}" href="#/calendar/day/${x}${qs()}"><span class="n">${i}</span>${rows.slice(0, 4).join('')}${rows.length > 4 ? `<span class="small muted">+${rows.length - 4} more</span>` : ''}<span class="cntm">${evs.length || ''}</span><span class="occ" title="Bedrooms used"><span><i style="width:${roomsUsed / roomsAll * 100}%;background:#9d8fc0"></i></span></span></a>`;
    }
    cells += '<div class="d out"></div>'.repeat((7 - (sw + dim) % 7) % 7);
    return `<div class="mcal">${cells}</div>`;
  }

  // #/calendar/<day|week|month>/<date>
  // ---------- details when something on the calendar is clicked ----------
  const room = id => (A.cfg().treatRooms.find(r => r.id === id) || {}).name || '—';
  const bedroom = id => (A.cfg().rooms.find(r => r.id === id) || {}).name || id;
  const guestName = (b, g) => ((b.guestList || [])[g] || {}).name || (g === 0 ? A.cust(b) : `Guest ${g + 1} (with ${A.cust(b)})`);
  const dl = rows => `<dl class="kv cal-dl">${rows.filter(r => r && r[1] !== '' && r[1] != null).map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('')}</dl>`;
  A.calTreatment = async (bid, key) => {
    const b = A.DB().bookings.find(x => x.id === bid); if (!b) return; const i = (b.items || []).find(x => x.key === key); if (!i) return;
    const gl = (b.guestList || [])[i.guest] || {}, end = E.HM(E.T(i.start) + i.min);
    const r = await A.modal({ title: esc(A.iname(i)), size: '', ok: 'Open the booking', cancel: 'Close',
      foot: (i.date || b.date) >= today() && A.can('bookings.edit') ? '<button class="btn" data-mvx style="margin-right:auto">Move or hand over</button>' : '',
      body: dl([['Guest', `<b>${esc(guestName(b, i.guest))}</b>`], ['When', `${fdy(i.date || b.date)}, ${i.start}–${end} (${i.min} min)`], ['Therapist', esc(A.sname(i.staff))], ['Room', esc(room(i.troom))],
        ['Booking', `${esc(A.pname(b.product))} · ${esc(b.ref)} · ${b.guests} guest${b.guests > 1 ? 's' : ''}`], ['Included?', i.key.endsWith('-inc') ? 'Included in the booking' : 'Extra treatment'],
        ['Consultation', A.consultBtn ? A.consultBtn(b, i.guest) || '—' : ''],
        ['Notes', [...(b.tags || []).map(t => `<span class="badge">${esc(t)}</span>`), b.notes ? esc(b.notes) : ''].filter(Boolean).join(' ')]]),
      onOpen: ov => { const m = ov.querySelector('[data-mvx]'); if (m) m.onclick = () => { ov.querySelector('[data-x]').click(); setTimeout(() => A.moveItem(b, key), 50); }; } });
    if (r) location.hash = '#/booking/' + b.id;
  };
  A.foodList = (d, sid) => {
    const cfg = A.cfg(), sv = E.service(cfg, sid, d) || { name: 'Food service' }, ix = E.index(cfg, A.DB().bookings);
    const bs = A.DB().bookings.filter(E.live).filter(b => E.servicesFor(cfg, b).some(x => x.id === sid && x.date === d));
    const food = f => (cfg.foods.find(x => x.id === f || x.name === f) || {}).name || f || 'Not chosen yet';
    const rows = bs.flatMap(b => (b.guestList && b.guestList.length ? b.guestList : Array.from({ length: b.guests }, () => ({}))).map((g, n) => ({ b, n, g, having: food(g.food || (cfg.products[b.product].foodsIncluded || [])[0]) })));
    const tally = {}; rows.forEach(r => { tally[r.having] = (tally[r.having] || 0) + 1; });
    return { sv, rows, tally, food, staff: ((ix.duty || {})[d] || {})[sid] || [], summary: Object.entries(tally).map(([k, n]) => `${n} × ${k}`).join(', ') };
  };
  A.calFood = async (d, sid) => {
    const cfg = A.cfg(), { sv, rows, tally, food, staff } = A.foodList(d, sid);
    await A.modal({ title: '🍽 ' + esc(sv.name), size: 'wide', ok: 'Close', cancel: '',
      body: `${dl([['When', `${fdy(d)}, ${sv.start}–${sv.end}`], ['Serving', staff.length ? staff.map(x => esc(A.sname(x))).join(', ') : '<span class="badge warn">Nobody assigned</span>'], ['Guests', `<b>${rows.length}</b>`], ['Food', Object.entries(tally).map(([k, n]) => `${esc(k)} <b>× ${n}</b>`).join('<br>')]])}
        <div class="tbl-wrap" style="margin-top:12px"><table class="tbl"><thead><tr><th>Guest</th><th>Booking</th><th>Having</th><th>Dietary needs</th></tr></thead><tbody>
        ${rows.map(r => `<tr><td><b>${esc(guestName(r.b, r.n))}</b></td><td><a href="#/booking/${r.b.id}" onclick="document.querySelector('.ov [data-x]').click()">${esc(A.pname(r.b.product))} · ${esc(r.b.ref)}</a></td><td>${esc(food(r.g.food || (cfg.products[r.b.product].foodsIncluded || [])[0]))}${r.g.vegan ? ' <span class="badge">vegan</span>' : ''}</td><td>${esc(r.g.diet || r.g.allergies || r.g.dietary || '') || '<span class="muted">—</span>'}</td></tr>`).join('') || '<tr><td colspan="4" class="muted">Nobody booked yet</td></tr>'}
        </tbody></table></div>` });
  };
  const cap = x => { const t = String(x || '').replace(/-/g, ' '); return t.charAt(0).toUpperCase() + t.slice(1); };   // 'completed' → 'Completed'
  A.calBooking = async bid => {
    const b = A.DB().bookings.find(x => x.id === bid); if (!b) return; const cfg = A.cfg(), ses = E.session(cfg, b.sessionId);
    const its = (b.items || []).slice().sort((x, y) => ((x.date || b.date) + x.start).localeCompare((y.date || b.date) + y.start));
    const r = await A.modal({ title: esc(A.cust(b)), size: 'wide', ok: 'Open the booking', cancel: 'Close',
      body: `${dl([['Booking', `${esc(A.pname(b.product))}${ses ? ' · ' + esc(ses.name) : ''} · ${esc(b.ref)}`], ['When', `${fdy(b.date)}${b.nights ? ` · ${b.nights} night${b.nights > 1 ? 's' : ''}` : ''}`], ['Guests', `${b.guests}: ${Array.from({ length: b.guests }, (_, i) => esc(((b.guestList || [])[i] || {}).name || (i === 0 ? A.cust(b) : `Guest ${i + 1}`))).join(', ')}`],
        ['Rooms', b.product === 'house' ? 'Whole house' : (b.rooms || []).map(bedroom).join(', ')], ['Status', esc(cap(b.status === 'confirmed' && b.arrived ? 'arrived' : b.status))], ...((b.items || []).some(i => i.start) && A.consultBtn ? [['Consultation', `<span class="cb-list">${Array.from({ length: b.guests || 1 }, (_, gi) => (b.items || []).some(i => +i.guest === gi && i.start) ? A.consultBtn(b, gi) : '').join('')}</span>`]] : [])])}
        ${its.length ? `<h3 style="margin:14px 0 6px;font-size:15px">Treatments</h3><div class="list">${its.map(i => `<div class="li"><span class="when">${i.start}</span><span class="grow"><b>${esc(A.iname(i))}</b><span class="small muted" style="display:block">${esc(guestName(b, i.guest))} · ${esc(A.sname(i.staff))} · ${esc(room(i.troom))}${b.nights ? ' · ' + fd(i.date || b.date) : ''} · ${i.min} min</span></span></div>`).join('')}</div>` : ''}` });
    if (r) location.hash = '#/booking/' + b.id;
  };
  // added once per element: the page area is reused for every page, so adding it on each draw opened one box per draw (2026-11-26)
  // text that doesn't fit its block (user 2026-11-27): show whole lines only, and end the last one that fits with "…"
  A.fitCalText = root => {
    const fit = box => {
      const kids = [...box.children].filter(k => /^(B|SPAN|EM)$/.test(k.tagName) && !k.classList.contains('tg-tr') && !k.classList.contains('tg-trs') && getComputedStyle(k).display !== 'none' && getComputedStyle(k).position !== 'absolute');
      if (!kids.length) return;
      kids.forEach(k => { k.style.display = ''; k.style.webkitLineClamp = ''; k.style.webkitBoxOrient = ''; k.style.overflow = ''; });
      const cs = getComputedStyle(box), room = box.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
      if (box.scrollHeight <= box.clientHeight + 1) return;
      let used = 0;
      for (const k of kids) {
        const lh = parseFloat(getComputedStyle(k).lineHeight) || 14, lines = Math.round(k.offsetHeight / lh), left = Math.floor((room - used) / lh + 0.05);
        if (left <= 0) { k.style.display = 'none'; continue; }
        if (lines > left) { k.style.display = '-webkit-box'; k.style.webkitLineClamp = String(left); k.style.webkitBoxOrient = 'vertical'; k.style.overflow = 'hidden'; used = room; continue; }
        used += k.offsetHeight;
      }
    };
    requestAnimationFrame(() => root.querySelectorAll('.tg-ev, .tg-tr, .tg-food-chip').forEach(fit));
  };
  addEventListener('resize', () => { const v = document.getElementById('view'); if (v && v.querySelector('.tg-ev')) A.fitCalText(v); });
  A.wireCalClicks = el => { if (el._calClicks) return; el._calClicks = true; el.addEventListener('click', e => {
    if (e.target.closest('[data-mv], [data-move], [data-cview], [data-arr], [data-tick], input, select')) return;   // their own buttons keep working
    const tr = e.target.closest('[data-it]'), fo = e.target.closest('[data-food]'), bk = e.target.closest('[data-bk]');
    if (tr) { e.preventDefault(); e.stopPropagation(); const [bid, key] = tr.dataset.it.split('|'); A.calTreatment(bid, key); return; }
    if (fo) { e.preventDefault(); e.stopPropagation(); const [d, sid] = fo.dataset.food.split('|'); A.calFood(d, sid); return; }
    if (bk) { e.preventDefault(); A.calBooking(bk.dataset.bk); }
  }); };

  const old = V.calendar;
  V.calendar = (mode, d) => {
    if (mode && /^\d{4}-\d\d$/.test(mode)) { d = mode + '-01'; mode = 'month'; }   // old links
    mode = ['day', '3day', 'week', 'month'].includes(mode) ? mode : (narrow() ? 'day' : '3day');   // the next 3 days by default (user, 2026-11-26): room for each booking
    d = /^\d{4}-\d\d-\d\d$/.test(d || '') ? d : today();
    let title, body;
    if (mode === 'day') { title = (d === today() ? 'Today · ' : '') + fdy(d); body = timeGrid([d], 'day'); }
    if (mode === 'week') { const m = mon(d), days = Array.from({ length: 7 }, (_, i) => E.addD(m, i)); title = `${fd(m, { day: 'numeric', month: 'short' })} – ${fd(days[6], { day: 'numeric', month: 'short', year: 'numeric' })}`; body = narrow() ? agenda(days) : timeGrid(days, 'week'); }
    if (mode === '3day') { const days = [0, 1, 2].map(i => E.addD(d, i)); title = `${fd(d, { day: 'numeric', month: 'short' })} – ${fd(days[2], { day: 'numeric', month: 'short', year: 'numeric' })}`; body = narrow() ? agenda(days) : timeGrid(days, 'day'); }
    if (mode === 'month') { title = monthName(d); body = month(d); }
    return { html: `${mode === 'day' ? A.dayTabs(d, 'calendar') : ''}<div class="cal-wrap cal-full"><div class="cal-main">${toolbar(mode, d, title)}${body}</div></div>`,
      wire: el => { A.wireCalClicks(el); A.fitCalText(el); const cj = $('#calJump', el); if (cj) cj.onchange = () => { if (cj.value) A.goDay(`#/calendar/${mode}/${cj.value}${qs()}`); }; $$('.tg-col', el).forEach(c => c.addEventListener('dblclick', e => { if (e.target.closest('.tg-ev')) return; const dd = c.dataset.day; if (dd >= today()) location.hash = '#/new?date=' + dd; })); } };
  };

  // ---------- Room calendar: rooms down the side, nights across ----------
  V.roomcal = (start, span) => {
    const cfg = A.cfg(), t = today();
    span = [7, 14, 31].includes(+span) ? +span : (narrow() ? 7 : 14);
    start = /^\d{4}-\d\d-\d\d$/.test(start || '') ? start : E.addD(t, -1);
    const days = Array.from({ length: span }, (_, i) => E.addD(start, i));
    const bks = live().filter(b => b.nights && b.date <= days[days.length - 1] && E.addD(b.date, b.nights) > days[0]);
    const rooms = cfg.rooms.filter(r => r.active !== false);
    const rowsHtml = rooms.map(r => { let tds = '', i = 0;
      while (i < days.length) { const d = days[i];
        const b = bks.find(x => (x.product === 'house' || (x.rooms || []).includes(r.id)) && x.date <= d && d < E.addD(x.date, x.nights));
        if (b) { let n = 1; while (i + n < days.length && days[i + n] < E.addD(b.date, b.nights)) n++; tds += `<td colspan="${n}" class="${days.slice(i, i + n).includes(t) ? 'tcol' : ''}"><a class="rc-bk ${b.date < d ? 'cont' : ''}" href="#/booking/${b.id}" style="${evStyle(b.product)}" title="${esc(A.cust(b))} · ${esc(A.pname(b.product))} · ${fd(b.date)} → ${fd(E.addD(b.date, b.nights))}">${esc(A.cust(b))}<small>${esc(A.pname(b.product))}</small></a></td>`; i += n; continue; }
        const cl = E.closedAllDay(cfg, d, ['rooms', 'room:' + r.id]);
        tds += `<td class="${cl ? 'cl' : 'free'} ${d === t ? 'tcol' : ''}" ${!cl && d >= t ? `data-free="${d}"` : ''} title="${cl ? 'Closed' : d >= t ? 'Free · tap to book' : ''}"></td>`; i++; }
      return `<tr><th class="rn"><b>${esc(r.name)}</b><small>${esc(r.bed)} · sleeps ${r.people}</small></th>${tds}</tr>`; }).join('');
    const occ = days.map(d => { const used = new Set(bks.filter(b => b.date <= d && d < E.addD(b.date, b.nights)).flatMap(b => b.product === 'house' ? rooms.map(r => r.id) : b.rooms || [])).size; return `<td class="${d === t ? 'tcol' : ''}"><span class="small ${used === rooms.length ? 'full' : ''}">${used}/${rooms.length}</span></td>`; }).join('');
    const html = `<div class="page-tabs"><a href="#/calendar" class="">Work calendar</a><a href="#/roomcal" class="on">Room bookings</a><a href="#/troomcal" class="">Treatment rooms</a></div><div class="cal-bar"><div class="cal-bar-l"><a class="btn" href="#/roomcal/${E.addD(t, -1)}/${span}">Today</a><a class="icon-btn" href="#/roomcal/${E.addD(start, -span)}/${span}" aria-label="Earlier">${A.ic.left}</a><a class="icon-btn" href="#/roomcal/${E.addD(start, span)}/${span}" aria-label="Later">${A.ic.right}</a><h1 class="cal-title">Room calendar</h1><span class="muted small">${fd(days[0])} – ${fdy(days[days.length - 1])}</span></div>
        <div class="seg cal-modes">${[[7, 'Week'], [14, '2 weeks'], [31, 'Month']].map(([n, l]) => `<a href="#/roomcal/${start}/${n}" class="${n === span ? 'on' : ''}">${l}</a>`).join('')}</div></div>
      <p class="muted small" style="margin:-4px 0 10px">Each block is a booking’s nights in that room. Tap a free night to book a stay from that date.</p>
      <div class="roomcal card flush"><table><thead><tr><th class="rn">Room</th>${days.map(d => `<th class="${d === t ? 'tcol today' : ''} ${E.dow(d) === 5 || E.dow(d) === 6 ? 'we' : ''}"><small>${['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'][E.dow(d)]}</small><b>${+d.slice(8)}</b></th>`).join('')}</tr></thead><tbody>${rowsHtml}<tr class="occ-row"><th class="rn"><small>Rooms used</small></th>${occ}</tr></tbody></table></div>
      <div class="legend">${Object.entries(cfg.products).filter(([, p]) => p.kind === 'stay' || p.kind === 'house').map(([k, p]) => `<span><i style="background:${PCOL[k]}"></i>${esc(p.name)}</span>`).join('')}<span><i style="background:repeating-linear-gradient(-45deg,#fff,#fff 3px,#f4e3e1 3px,#f4e3e1 6px);border:1px solid #e3c9c6"></i>Closed</span></div>`;
    return { html, wire: el => $$('[data-free]', el).forEach(c => c.onclick = () => { if (!A.can || A.can('bookings.create')) location.hash = `#/new?date=${c.dataset.free}&product=break`; }) };
  };
  // ---------- Treatment room rota: treatment rooms down the side, the day across (user 2026-12-01) ----------
  V.troomcal = d => {
    const cfg = A.cfg(), t = today(); d = /^\d{4}-\d\d-\d\d$/.test(d || '') ? d : t;
    const rooms = (cfg.treatRooms || []).filter(r => r.active !== false), PX = 3;
    const its = live().flatMap(b => (b.items || []).filter(i => i.troom && i.start && (i.date || b.date) === d).map(i => ({ i, b })));
    const times = its.flatMap(x => [E.T(x.i.start), E.T(x.i.start) + x.i.min + (x.i.buffer || 0)]);
    const t0 = Math.floor((Math.min(9 * 60, ...times) - 30) / 60) * 60, t1 = Math.ceil((Math.max(18 * 60, ...times) + 30) / 60) * 60, W = (t1 - t0) * PX, x = m => (m - t0) * PX;
    const ticks = []; for (let m = t0 + 60; m < t1; m += 60) ticks.push(`<span style="left:${x(m)}px">${String(m / 60).padStart(2, '0')}:00</span>`);
    const grid = []; for (let m = t0; m <= t1; m += 30) grid.push(`<i style="left:${x(m)}px" class="${m % 60 ? 'h' : ''}"></i>`);
    const gname = (b, g) => ((b.guestList || [])[g] || {}).name || (g === 0 ? A.cust(b) : `Guest ${g + 1}`);
    const nowM = new Date().getHours() * 60 + new Date().getMinutes(), now = d === t && nowM > t0 && nowM < t1 ? `<div class="tr-now" style="left:${x(nowM)}px"></div>` : '';
    const row = r => { const mine = its.filter(o => o.i.troom === r.id), cl = E.closedAllDay(cfg, d, ['treatments', 'troom:' + r.id]);
      const used = mine.reduce((n, o) => n + o.i.min, 0);
      const ln = lanes(mine.map(o => ({ o, s: E.T(o.i.start), e: E.T(o.i.start) + o.i.min + (o.i.buffer || 0) })));
      const blocks = ln.map(({ o: { i, b }, lane, lanes: nl }) => { const s = E.T(i.start), c = A.scol(i.staff), top = `top:calc(6px + ${lane} * (100% - 12px) / ${nl});height:calc((100% - 12px) / ${nl} - ${nl > 1 ? 3 : 0}px)`;
        return `<a class="tr-bk" href="#/booking/${b.id}" style="${top};left:${x(s)}px;width:${Math.max(i.min * PX - 2, 16)}px;--c:${c}" title="${i.start} · ${esc(A.iname(i))} · ${i.min} min · ${esc(gname(b, i.guest))} · ${esc(A.sname(i.staff))}"><b>${esc(gname(b, i.guest))}</b><small>${i.start} ${esc(A.iname(i))}</small><small>${esc(A.sname(i.staff))}</small></a>` +
          (i.buffer ? `<span class="tr-buf" style="${top};left:${x(s + i.min)}px;width:${i.buffer * PX}px" title="Clean and reset · ${i.buffer} min"></span>` : ''); }).join('');
      return `<div class="tr-row${cl ? ' cl' : ''}" style="min-height:${Math.max(64, 58 * Math.max(1, ...ln.map(q => q.lanes)) + 12)}px"><div class="tr-rn"><b>${esc(r.name)}</b><small>${cl ? 'Closed' : mine.length ? `${mine.length} treatment${mine.length > 1 ? 's' : ''} · ${Math.floor(used / 60) ? Math.floor(used / 60) + ' h ' : ''}${used % 60 ? used % 60 + ' min' : ''}` : 'Free all day'}${(r.beds || 1) > 1 ? ` · ${r.beds} beds` : ''}</small></div><div class="tr-lane" style="width:${W}px">${grid.join('')}${blocks}${now}</div></div>`; };
    const html = `<div class="page-tabs"><a href="#/calendar" class="">Work calendar</a><a href="#/roomcal" class="">Room bookings</a><a href="#/troomcal" class="on">Treatment rooms</a></div><div class="cal-bar"><div class="cal-bar-l"><a class="btn" href="#/troomcal/${t}">Today</a><a class="icon-btn" href="#/troomcal/${E.addD(d, -1)}" aria-label="Previous day">${A.ic.left}</a><a class="icon-btn" href="#/troomcal/${E.addD(d, 1)}" aria-label="Next day">${A.ic.right}</a><h1 class="cal-title">${fdy(d)}</h1><input type="date" class="inp cal-jump" id="trJump" value="${d}" aria-label="Go to a date" title="Go to a date"></div></div>
      <p class="muted small" style="margin:-4px 0 10px">Each block is a treatment in that room, in the therapist’s colour; the striped bit after it is the time to clean and reset the room. Tap a block to open the booking.</p>
      ${rooms.length ? `<div class="trcal card flush"><div class="tr-in" style="min-width:${W + 170}px"><div class="tr-row tr-head"><div class="tr-rn"><small>${its.length} treatment${its.length === 1 ? '' : 's'} booked</small></div><div class="tr-lane tr-ticks" style="width:${W}px">${ticks.join('')}</div></div>${rooms.map(row).join('')}</div></div>` : '<div class="empty"><b>No treatment rooms set up</b>Add them in Rooms.</div>'}
      <div class="legend">${cfg.staff.filter(s => s.active !== false && its.some(o => o.i.staff === s.id)).map(s => `<span><i style="background:${A.scol(s.id)}"></i>${esc(s.name)}</span>`).join('')}<span><i style="background:repeating-linear-gradient(-45deg,#fff,#fff 3px,#e7e1d7 3px,#e7e1d7 6px);border:1px solid #d9d1c4"></i>Clean and reset</span></div>`;
    return { html, wire: el => { const j = $('#trJump', el); if (j) j.onchange = () => { if (j.value) location.hash = '#/troomcal/' + j.value; }; const tl = $('.trcal', el); if (tl && d === t) { const nowM2 = new Date().getHours() * 60 + new Date().getMinutes(); tl.scrollLeft = Math.max(0, x(nowM2) - 200); } } };
  };
  // the old planner tab now lives here
  const oldRooms = V.rooms; V.rooms = (tab, ...rest) => tab === 'planner' ? (location.hash = '#/roomcal', '') : oldRooms(tab, ...rest);
})();
