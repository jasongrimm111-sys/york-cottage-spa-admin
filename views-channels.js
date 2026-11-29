/* Booking sites (user 2026-11-28): Booking.com, Expedia, Airbnb and others through the Beds24 channel manager.
   Settings: switch on, test mode, the Beds24 property and which Beds24 room is each of our bedrooms (and the whole house),
   prices for other sites, who collects the money, and the last sync.
   Test bookings: make bookings that arrive exactly as Beds24 would send them (from any site), then cancel or change them,
   to try the whole flow (import, welcome email, choosing treatments) without a Beds24 account. */
(function () {
  const A = window.YCA, St = window.YCStore;
  const { $, $$, esc, gbp, fd, ft, today } = A;
  const SITES = [['booking', 'Booking.com'], ['expedia', 'Expedia'], ['airbnb', 'Airbnb'], ['vrbo', 'Vrbo'], ['agoda', 'Agoda'], ['ctrip', 'Trip.com'], ['google', 'Google']];
  const TEST = 'channels/test-bookings.json';
  const C = () => { const c = A.cfg(); c.channels = c.channels || {}; return c.channels.beds24 = c.channels.beds24 || { on: false, test: true, rooms: {}, markupPct: 15, paidBy: 'site', daysAhead: 365 }; };
  const live = () => St.S.mode === 'live' && St.S.gh;
  const getFile = async (p, d) => { if (!live()) return { data: d, sha: null }; const r = await St.S.gh.get(St.CONF.dataRepo, p).catch(() => null); return r ? { data: r.data, sha: r.sha } : { data: d, sha: null }; };
  const putFile = async (p, data, sha, msg) => St.S.gh.put(St.CONF.dataRepo, p, data, sha, msg);
  const tabs = cur => `<div class="tabs">${[['settings', 'Settings'], ['prices', 'Prices'], ['send', 'What we send'], ['test', 'Test bookings']].map(([k, t]) => `<button onclick="location.hash='#/channels/${k}'" class="${cur === k ? 'on' : ''}">${t}</button>`).join('')}</div>`;

  A.views.channels = (tab = 'settings') => {
    const c = C(), cfg = A.cfg(), rooms = (cfg.rooms || []).filter(r => r.active !== false), types = window.YCEngine.channelTypes(cfg, c);
    const head = `<div class="vh"><div><div class="eyebrow">Set-up</div><h1>Booking sites</h1><p>Sell spa breaks and the whole house on Booking.com, Expedia, Airbnb and more through Beds24. Free nights and prices go out automatically; bookings come in with where they were made, and guests get a welcome email inviting them to choose their treatments.</p></div></div>${tabs(tab)}`;
    if (tab === 'test') return testTab(head, c, rooms);
    if (tab === 'send') return sendTab(head, c, rooms);
    if (tab === 'prices') return pricesTab(head, c, rooms);
    const html = `${head}
      <div class="card" style="max-width:900px"><div class="card-h"><h3>Connection</h3><button class="btn pri" id="chSave">Save</button></div>
        <div class="row r3">${A.f.sel('on', 'Booking sites', c.on ? '1' : '', [['', 'Off'], ['1', 'On']])}${A.f.sel('test', 'Mode', c.test ? '1' : '', [['1', 'Test (no Beds24 needed)'], ['', 'Live with Beds24']])}${A.f.text('propertyId', 'Beds24 property ID', c.propertyId || '')}</div>
        <p class="small muted" style="margin-top:8px">Test mode uses the bookings from the Test bookings tab instead of Beds24, and shows what would be sent. Live mode needs the Beds24 key set up once (see the steps below).</p>
        <div id="chStat" class="note" style="margin-top:12px">Checking the last sync…</div></div>
      <div class="card" style="max-width:900px"><div class="card-h"><h3>Room types on Beds24</h3></div><p class="small muted" style="margin-bottom:10px">The sites show room types, not single bedrooms: for example “King room, en-suite” with 5 available. The main house and the Annex are also sold whole (all their bedrooms together), only when every bedroom in them is free. Make one room on Beds24 for each type below, with its quantity set to the number in the Quantity column, and type its Beds24 room ID here (Beds24 → Settings → Properties → Rooms). A booking for a type is given a free bedroom of that type. Each is sold as the Spa Break for 2 sharing.</p>
        <table class="tbl"><thead><tr><th>Room type (as the sites show it)</th><th>Quantity</th><th>Beds24 room ID</th></tr></thead><tbody>
        ${types.map(t => `<tr><td><input class="inp" data-tname="${esc(t.id)}" value="${esc(t.name)}"></td><td>${t.block ? '1 <span class="small muted">(all ' + t.rooms.length + ' bedrooms together)</span>' : t.rooms.length + ` <span class="small muted">(${t.rooms.map(r => esc((rooms.find(x => x.id === r) || {}).name || r)).join(', ')})</span>`}</td><td><input class="inp" data-tid="${esc(t.id)}" value="${esc(t.roomId || '')}" inputmode="numeric" style="max-width:160px"></td></tr>`).join('')}
        <tr><td><b>Whole House & Spa</b> <span class="small muted">all rooms and the spa</span></td><td>1</td><td><input class="inp" id="chHouse" value="${esc(c.houseRoomId || '')}" inputmode="numeric" style="max-width:160px"></td></tr></tbody></table>
        <details style="margin-top:12px"><summary class="small"><b>Change which bedrooms are in each type</b></summary>
        <table class="tbl" style="margin-top:8px"><tbody>${rooms.map(r => `<tr><td><b>${esc(r.name)}</b> <span class="small muted">${esc(r.bed || '')}${r.ensuite ? ', en-suite' : ''}${r.building ? ' · ' + esc(r.building) : ''}</span></td><td><select class="inp" data-rtype="${esc(r.id)}">${types.filter(t => !t.block).map(t => `<option value="${esc(t.id)}" ${t.rooms.includes(r.id) ? 'selected' : ''}>${esc(t.name)}</option>`).join('')}<option value="__new">A new type of its own</option></select></td></tr>`).join('')}</tbody></table>
        <p class="small muted" style="margin-top:6px">Save, then rename any new type above.</p></details></div>
      <div class="card" style="max-width:900px"><div class="card-h"><h3>Prices and money</h3></div>
        <div class="row r3">${A.f.num('markupPct', 'Price on the sites (% above our website)', c.markupPct || 0, { hint: 'Used where the Prices tab is blank. To cover their commission (Booking.com takes about 15%). 0 = the same as the website.' })}${A.f.sel('paidBy', 'Who takes the payment', c.paidBy || 'site', [['site', 'The site (e.g. Booking.com Payments)'], ['us', 'Us, at the spa or by link']])}${A.f.num('daysAhead', 'Sell how far ahead (days)', c.daysAhead || 365)}</div>
        <p class="small muted" style="margin-top:8px">Spa break prices go out per room per night for 2 sharing: price 1 for one night, price 2 for two nights, and so on up to 5 (set Beds24 to use price N for N-night stays). Rooms are only sold on nights a spa break runs (Sunday to Thursday). The whole house goes out at its nightly price with its minimum stay.</p></div>
      <div class="card" style="max-width:900px"><div class="card-h"><h3>Setting up Beds24 (once)</h3></div>
        <ol class="steps-list"><li>Open a Beds24 account, add York Cottage as a property and a room for each bedroom (quantity 1) plus one for the whole house.</li><li>Connect Booking.com and the other sites to Beds24 from each site’s own extranet.</li><li>In Beds24, Settings → Apps &amp; Integrations → API, make an invite code with the scopes bookings, bookings-personal, inventory and properties.</li><li>Give the invite code to Grimmitt Games, who turn it into the key the sync uses (it’s stored as a secret, never in these settings).</li><li>Fill in the property and room IDs above, choose Live, and switch on.</li></ol></div>`;
    return { html, wire: el => {
      $('#chSave', el).onclick = () => { const x = A.read(el); c.on = x.on === '1'; c.test = x.test === '1'; c.propertyId = String(x.propertyId || '').trim(); c.markupPct = Math.max(0, Math.min(100, +x.markupPct || 0)); c.paidBy = x.paidBy; c.daysAhead = Math.max(30, Math.min(540, +x.daysAhead || 365));
        const ts = types.map(t => ({ id: t.id, name: ($('[data-tname="' + t.id + '"]', el).value.trim() || t.name), roomId: $('[data-tid="' + t.id + '"]', el).value.trim(), rooms: t.block ? t.rooms.slice() : [], ...(t.block ? { block: true } : {}) }));
        $$('[data-rtype]', el).forEach((s, i) => { const r = rooms.find(x => x.id === s.dataset.rtype); let t = ts.find(x => x.id === s.value);
          if (!t) { t = { id: 't' + Date.now().toString(36) + i, name: (r.bed || 'Double') + ' room', roomId: '', rooms: [] }; ts.push(t); } t.rooms.push(r.id); });
        c.types = ts.filter(t => t.rooms.length); delete c.rooms; c.houseRoomId = $('#chHouse', el).value.trim();
        A.change('cfg', null, 'Booking sites settings saved'); A.toast('Saved'); };
      (async () => { const st = $('#chStat', el); if (!live()) { st.textContent = 'The sync runs in the live portal.'; return; }
        const s = ((await getFile('jobs-state.json', {})).data || {}).channels || {};
        st.innerHTML = !c.on ? 'Switched off.' : `Last bookings check: <b>${s.lastPull ? ft(s.lastPull) : 'not yet'}</b>${s.pullError ? ` · <span class="bad">${esc(s.pullError)}</span>` : ''}<br>Last update sent: <b>${s.lastPush ? ft(s.lastPush) : 'not yet'}</b>${s.pushError ? ` · <span class="bad">${esc(s.pushError)}</span>` : ''}<br><span class="small muted">Runs every hour, and straight away after a booking changes or a test booking.</span>`; })();
    } };
  };

  // Prices tab: per room and the whole house, per day of the week, by how soon the night starts
  let priceUnit = null, draft = null;
  const WK = [1, 2, 3, 4, 5, 6, 0], WKN = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  function pricesTab(head, c, rooms) {
    const E = window.YCEngine, cfg = A.cfg(), brk = cfg.products.break || {}, house = cfg.products.house || {}, up = 1 + (+c.markupPct || 0) / 100;
    if (!draft) draft = JSON.parse(JSON.stringify(c.prices || {}));
    const types = E.channelTypes(cfg, c), units = types.map(t => [t.id, t.block ? t.name : t.name + ' (' + t.rooms.length + ')']).concat([['house', 'Whole house']]); if (!units.some(u => u[0] === priceUnit)) priceUnit = units[0][0];
    const isH = priceUnit === 'house', brkNights = new Set(Object.values(brk.arriveDays || {}).flat());
    const ty = types.find(x => x.id === priceUnit), mult = ty && ty.block ? ty.rooms.length : 1;
    const base = w => { if (isH) { let d = today(); while (new Date(d + 'T12:00:00Z').getUTCDay() !== w) d = E.addD(d, 1); d = E.addD(d, 7); return Math.round((+E.unitPrice(cfg, 'house', d) || 0) * up); } return brk.priceN && brk.priceN[1] ? Math.round(2 * brk.priceN[1] * up) * mult : 0; };
    const t = draft[priceUnit] || {}, ks = E.CH_TIERS.map(x => x[0]);
    const fall = (ti, w) => { for (const k of ks.slice(ti + 1)) { const v = (t[k] || [])[w]; if (v != null && v !== '' && +v > 0) return +v; } return base(w); };
    const cell = (k, ti, w) => !isH && !brkNights.has(w) ? '<td class="muted small" style="text-align:center" title="Bedrooms aren’t sold on these nights (whole house only)">not sold</td>'
      : `<td><input class="inp tnum" style="min-width:76px" inputmode="decimal" data-pk="${k}" data-pw="${w}" value="${esc((t[k] || [])[w] ?? '')}" placeholder="£${fall(ti, w).toLocaleString('en-GB')}"></td>`;
    const html = `${head}
      <div class="card" style="max-width:1100px"><div class="card-h"><h3>Prices on the booking sites</h3><button class="btn pri" id="pSave">Save</button></div>
        <p class="small muted" style="margin-bottom:12px">The price the sites show for one night, by the day of the week and how soon the night starts (from now to check-in time). ${isH ? 'For the whole house it’s the price for the house that night.' : ty && ty.block ? 'For a whole building it’s the price for all its bedrooms that night (2 guests a bedroom).' : 'For a room type it’s the price per room per night for 2 sharing.'} Leave a box blank to use the price below it (greyed in the box); the bottom row falls back to the website price${c.markupPct ? ' plus ' + c.markupPct + '%' : ''}.</p>
        <div class="chips" style="margin-bottom:12px">${units.map(([id, n]) => `<button type="button" class="chip ${id === priceUnit ? 'on' : ''}" data-pu="${esc(id)}">${esc(n)}${draft[id] && Object.values(draft[id]).some(a => (a || []).some(v => v != null && v !== '')) ? ' ●' : ''}</button>`).join('')}</div>
        <div class="row r3" style="margin-bottom:12px">${(() => { const xp = (draft[priceUnit] || {}).extraPct, sp = brk.priceN || {}, eg = sp[1] && sp[2] ? Math.round((1 - sp[2] / 2 / sp[1]) * 100) : null;
          return `<label class="fld"><span>Additional night discount (%)</span><input class="inp tnum" id="pXp" inputmode="decimal" value="${esc(xp ?? '')}" placeholder="${isH ? 'none' : 'as the website'}"><small>Each night after the first costs this much less, for stays of 2 to 5 nights. ${isH ? 'Blank = no discount.' : `Blank = the website’s spa break prices (2 nights is ${eg ?? '?'}% off a night).`}</small></label>`; })()}
          <div class="fld" id="pEg"></div></div>
        <div style="overflow-x:auto"><table class="tbl"><thead><tr><th>Night starts</th>${WK.map(w => `<th>${WKN[w]}</th>`).join('')}</tr></thead>
        <tbody>${E.CH_TIERS.map(([k, lab], ti) => `<tr><td><b>${lab}</b></td>${WK.map(w => cell(k, ti, w)).join('')}</tr>`).join('')}</tbody></table></div>
        <div style="margin-top:12px;display:flex;gap:8px;flex-wrap:wrap">${!isH && !(ty && ty.block) ? '<button class="btn sm ghost" id="pAll">Copy these prices to every bedroom type</button>' : ''}<button class="btn sm ghost" id="pClear">Clear ${isH ? 'the whole house' : 'this room type'}</button></div>
        <p class="small muted" style="margin-top:10px">The sync runs every hour, so prices move into the next band within the hour. Check the result in What we send.</p></div>`;
    return { html, wire: el => {
      const grab = () => { const o = {}; $$('[data-pk]', el).forEach(i => { const v = i.value.replace(/[£,\s]/g, ''); (o[i.dataset.pk] = o[i.dataset.pk] || [])[+i.dataset.pw] = v === '' ? null : Math.max(0, Math.round(+v || 0)) || null; });
        const xv = $('#pXp', el).value.replace(/[%\s]/g, ''), xp = xv === '' ? null : Math.max(0, Math.min(90, +xv || 0));
        const any = Object.values(o).some(a => a.some(v => v != null)); if (any || xp != null) draft[priceUnit] = { ...Object.fromEntries(ks.map(k => [k, Array.from({ length: 7 }, (_, w) => (o[k] || [])[w] ?? null)])), ...(xp != null ? { extraPct: xp } : {}) }; else delete draft[priceUnit]; };
      const eg = () => { const xv = $('#pXp', el).value.replace(/[%\s]/g, ''), box = $('#pEg', el); if (xv === '') { box.innerHTML = ''; return; } const p1 = base(3);
        box.innerHTML = `<span>Example from ${gbp(p1)} a night</span><p class="small">${[1, 2, 3, 4, 5].map(k => `${k} night${k > 1 ? 's' : ''}: ${gbp(window.YCEngine.extraNightPrice(p1, k, Math.max(0, Math.min(90, +xv || 0))))} a night`).join(' · ')}</p>`; };
      $('#pXp', el).oninput = eg; $('#pXp', el).onchange = () => grab(); eg();
      $$('[data-pk]', el).forEach(i => i.onchange = () => { grab(); A.refresh(); });
      $$('[data-pu]', el).forEach(b => b.onclick = () => { grab(); priceUnit = b.dataset.pu; A.refresh(); });
      if ($('#pAll', el)) $('#pAll', el).onclick = () => { grab(); types.filter(r => !r.block).forEach(r => { if (draft[priceUnit]) draft[r.id] = JSON.parse(JSON.stringify(draft[priceUnit])); else delete draft[r.id]; }); A.toast('Copied to every bedroom type: Save to keep it'); A.refresh(); };
      $('#pClear', el).onclick = () => { delete draft[priceUnit]; A.refresh(); };
      $('#pSave', el).onclick = () => { grab(); c.prices = JSON.parse(JSON.stringify(draft)); A.change('cfg', null, 'Booking sites prices saved'); A.toast('Saved'); };
    } };
  }

  let sendDays = 30;
  function sendTab(head, c, rooms) {
    const E = window.YCEngine, cfg = A.cfg(), t = today();
    // before Beds24 IDs are filled in, show every room with a placeholder so the preview still works
    const mapped = E.channelTypes(cfg, c).some(t => t.roomId), C2 = E.channelPreviewC(cfg, c);
    const cal = E.channelCalendar(cfg, A.DB().bookings, C2, t, sendDays);
    const cols = cal.rooms.concat(cal.house ? [cal.house] : []), rn = x => x.ours === 'house' ? 'Whole house' : x.block ? x.name : x.name + ' (' + x.count + ')';
    const TL = { h24: 'within 24h', h48: '24–48h', h96: '48–96h' };
    const cell = x => x.day.numAvail ? `<td class="ch-ok"><b>${x.day.numAvail > 1 ? x.day.numAvail + ' free' : 'Open'}</b><span>${x.day.price1 != null ? gbp(x.day.price1) : ''}${x.day.price2 ? ' · 2n ' + gbp(x.day.price2) : ''}</span>${x.fromTable ? `<i>price table${TL[x.tier] ? ', ' + TL[x.tier] : ''}</i>` : ''}${x.day.override === 'noCheckIn' ? '<i>no arrivals</i>' : ''}</td>` : `<td class="ch-no"><b>Closed</b><span>${esc(x.why)}</span></td>`;
    const html = `${head}
      ${!mapped ? '<div class="note" style="max-width:1100px;margin-bottom:14px">Beds24 room IDs aren’t filled in yet, so the room names stand in for them. The availability and prices are exactly what would be sent.</div>' : ''}
      <div class="card"><div class="card-h"><h3>Availability and prices, day by day</h3><span>${[14, 30, 60, 90].map(n => `<button class="btn sm ${n === sendDays ? 'pri' : 'ghost'}" data-sd="${n}">${n} days</button>`).join(' ')}</span></div>
        <p class="small muted" style="margin-bottom:10px">Each room type is sold as the Spa Break for 2 sharing, with how many of its bedrooms are free: the price shown is per room per night for one night (and for two nights). Prices for 3 to 5 nights are in the request below. Prices come from the Prices tab; where it’s blank, ${c.markupPct ? c.markupPct + '% above the website price' : 'the website price'}.</p>
        <div style="overflow-x:auto"><table class="tbl ch-grid"><thead><tr><th>Night of</th>${cols.map(x => `<th>${esc(rn(x))}<div class="small muted">Beds24 ${esc(String(x.roomId))}</div></th>`).join('')}</tr></thead>
        <tbody>${Array.from({ length: cal.ahead }, (_, i) => `<tr><td class="tnum"><b>${fd(cols[0] ? cols[0].days[i].day.from : E.addD(t, i))}</b></td>${cols.map(x => cell(x.days[i])).join('')}</tr>`).join('')}</tbody></table></div></div>
      <div class="card"><div class="card-h"><h3>Exactly what’s sent</h3><button class="btn sm" id="chCopy">Copy</button></div><p class="small muted" style="margin-bottom:8px">The request to Beds24 (POST /inventory/rooms/calendar): one entry per room, with days that have the same values joined into date ranges.</p><pre class="ch-pre" id="chBody">${esc(JSON.stringify(cal.body, null, 1))}</pre></div>
      <div class="card"><div class="card-h"><h3>Last send</h3></div><div id="chLast" class="muted small">${live() ? 'Loading…' : 'In the live portal this shows the last request the sync made and what Beds24 replied.'}</div></div>`;
    return { html, wire: el => {
      $$('[data-sd]', el).forEach(b => b.onclick = () => { sendDays = +b.dataset.sd; A.refresh(); });
      $('#chCopy', el).onclick = () => { navigator.clipboard.writeText($('#chBody', el).textContent).then(() => A.toast('Copied')); };
      if (live()) getFile('channels/last-push.json', null).then(({ data: d }) => { const box = $('#chLast', el);
        box.innerHTML = !d ? 'Nothing sent yet.' : `<p>${ft(d.at)} · ${d.error ? '<span class="bad">' + esc(d.error) + '</span>' : d.sent ? '<b>Sent to Beds24</b>' : esc(d.note || 'Not sent')}</p>${d.response ? `<p style="margin-top:8px">Beds24 replied:</p><pre class="ch-pre">${esc(JSON.stringify(d.response, null, 1).slice(0, 6000))}</pre>` : ''}${d.body ? `<details style="margin-top:8px"><summary>The request it sent</summary><pre class="ch-pre">${esc(JSON.stringify(d.body, null, 1).slice(0, 20000))}</pre></details>` : ''}`; });
    } };
  }
  function testTab(head, c, rooms) {
    const t = today(), arrive = (() => { for (let i = 7; i < 21; i++) { const x = window.YCEngine.addD(t, i); if (window.YCEngine.dow(x) === 1) return x; } return window.YCEngine.addD(t, 10); })();
    const html = `${head}
      ${!c.on || !c.test ? `<div class="note warn" style="max-width:900px;margin-bottom:14px">Test bookings are only picked up when Booking sites is <b>On</b> and in <b>Test</b> mode (Settings tab).</div>` : ''}
      ${!live() ? '<div class="note" style="max-width:900px;margin-bottom:14px">Test bookings work in the live portal (they go through the same sync as real ones).</div>' : ''}
      <div class="card" style="max-width:900px"><div class="card-h"><h3>Create a test booking</h3></div>
        <p class="small muted" style="margin-bottom:10px">It arrives exactly as Beds24 would send it from that site. Use your own email to see the welcome email. It appears in Bookings within a minute or two, marked as a test.</p>
        <div class="row r3">${A.f.sel('site', 'Booked on', 'booking', SITES)}${A.f.sel('what', 'What', 'rooms', [['rooms', 'Bedroom(s): spa break'], ['house', 'Whole house']])}${A.f.text('arrival', 'Arrival', arrive, { type: 'date' })}</div>
        <div class="row r3" style="margin-top:10px">${A.f.num('nights', 'Nights', 1)}${A.f.num('guests', 'Guests', 2)}${A.f.num('price', 'Price the guest paid (£)', 300)}</div>
        <div class="fld" style="margin-top:10px" id="tbRooms"><span>Rooms booked, by type</span><div class="row r3">${window.YCEngine.channelTypes(A.cfg(), c).map((t, i) => `<label class="fld"><span class="small">${esc(t.name)}${t.block ? '' : ' (' + t.rooms.length + ')'}</span><input class="inp" type="number" min="0" max="${t.block ? 1 : t.rooms.length}" data-ttype="${esc(t.id)}" value="${i === 0 ? 1 : 0}"></label>`).join('')}</div></div>
        <div class="row r3" style="margin-top:10px">${A.f.text('first', 'Lead guest first name', 'Test')}${A.f.text('last', 'Last name', 'Guest')}${A.f.text('email', 'Email (yours, to get the email)', (St.S.user || {}).email || '', { type: 'email' })}</div>
        <div class="row r3" style="margin-top:10px">${A.f.text('phone', 'Mobile', '07700 900000')}</div>
        <button class="btn pri" id="tbGo" style="margin-top:12px" ${live() ? '' : 'disabled'}>Send test booking</button> <span class="small muted" id="tbMsg"></span></div>
      <div class="card" style="max-width:900px"><div class="card-h"><h3>Test bookings sent</h3></div><div id="tbList" class="muted">Loading…</div></div>`;
    return { html, wire: el => {
      const sync = () => { const h = $('#tbRooms', el); h.hidden = A.read(el).what === 'house'; };
      $('[data-k=what]', el).onchange = sync; sync();
      const draw = async () => { const box = $('#tbList', el); if (!live()) { box.textContent = 'Nothing yet.'; return; }
        const { data } = await getFile(TEST, []), DB = A.DB(), list = (data || []).filter(b => !b.childOf).slice(-30).reverse();
        if (!list.length) { box.textContent = 'No test bookings yet.'; return; }
        box.innerHTML = `<table class="tbl"><tbody>${list.map(b => { const ours = DB.bookings.find(x => x.channel && x.channel.group === String(b.masterId || b.id));
          return `<tr><td><b>${esc(SITES.find(s => s[0] === b.channel)?.[1] || b.channel)}</b><div class="small muted">${esc(b.firstName)} ${esc(b.lastName)} · ${b.isHouse ? 'Whole house' : (b.ourRooms || []).length + ' room' + ((b.ourRooms || []).length > 1 ? 's' : '')} · ${b.numAdult} guests</div></td>
            <td>${fd(b.arrival)} → ${fd(b.departure)}</td><td>${b.status === 'cancelled' ? '<span class="badge">Cancelled</span>' : !b.done ? '<span class="badge warn">Waiting for the sync</span>' : ours ? `<a href="#/booking/${esc(ours.id)}">${esc(ours.ref)}</a>` : '<span class="badge">Done</span>'}</td>
            <td class="r">${b.status !== 'cancelled' ? `<button class="btn sm ghost" data-tbmove="${b.id}">Move a week later</button> <button class="btn sm ghost" data-tbcancel="${b.id}">Cancel on the site</button>` : ''}</td></tr>`; }).join('')}</tbody></table>`;
        const edit = async (id, fn, msg) => { const f = await getFile(TEST, []); (f.data || []).filter(b => b.id === +id || b.masterId === +id).forEach(b => { fn(b); b.done = false; b.modifiedTime = new Date().toISOString(); }); await putFile(TEST, f.data, f.sha, msg); A.toast('Sent. The sync picks it up in a minute or two.'); draw(); };
        $$('[data-tbcancel]', el).forEach(x => x.onclick = () => edit(x.dataset.tbcancel, b => { b.status = 'cancelled'; }, 'Test booking cancelled on the site'));
        $$('[data-tbmove]', el).forEach(x => x.onclick = () => edit(x.dataset.tbmove, b => { b.arrival = window.YCEngine.addD(b.arrival, 7); b.departure = window.YCEngine.addD(b.departure, 7); }, 'Test booking moved on the site'));
      };
      draw();
      $('#tbGo', el).onclick = async () => { const x = A.read(el), msg = $('#tbMsg', el), E = window.YCEngine;
        const nights = Math.max(1, Math.min(14, +x.nights || 1)), guests = Math.max(1, Math.min(16, +x.guests || 2)), house = x.what === 'house';
        const TY = window.YCEngine.channelTypes(A.cfg(), c), picked = $$('[data-ttype]', el).flatMap(i => { const t = TY.find(x => x.id === i.dataset.ttype); return Array.from({ length: Math.max(0, Math.min(t.block ? 1 : t.rooms.length, +i.value || 0)) }, () => t); });
        if (!x.arrival) { msg.textContent = 'Choose an arrival date'; return; }
        if (!house && !picked.length) { msg.textContent = 'Choose at least one room'; return; }
        if (!A.validEmail(x.email)) { msg.textContent = 'Add an email'; return; }
        const id = 90000000 + Math.floor(Math.random() * 9999999), now = new Date().toISOString(), dep = E.addD(x.arrival, nights);
        const base = { test: true, propertyId: c.propertyId || 'test', status: 'new', arrival: x.arrival, departure: dep, numChild: 0, firstName: x.first, lastName: x.last, email: x.email, phone: x.phone, channel: x.site,
          apiSource: (SITES.find(s => s[0] === x.site) || [])[1], apiReference: String(Math.floor(1e9 + Math.random() * 8e9)), bookingTime: now, modifiedTime: now, comments: 'Test booking made in the admin' };
        const parts = house ? [{ ...base, id, isHouse: true, numAdult: guests, price: +x.price || 0 }]
          : picked.map((t, i) => ({ ...base, id: id + i, masterId: picked.length > 1 ? id : undefined, childOf: i ? id : undefined, ourType: t.id, roomId: t.roomId || undefined, ourRooms: picked.map(x => x.name), numAdult: Math.floor(guests / picked.length) + (i < guests % picked.length ? 1 : 0), price: i ? 0 : +x.price || 0 }));
        msg.textContent = 'Sending…';
        try { const f = await getFile(TEST, []); await putFile(TEST, (f.data || []).concat(parts), f.sha, 'Test booking from ' + base.apiSource); msg.textContent = 'Sent. It arrives in Bookings within a minute or two.'; St.audit('Test booking sent (' + base.apiSource + ')'); draw(); }
        catch (e) { msg.textContent = 'Could not send: ' + e.message; } };
    } };
  }
})();
