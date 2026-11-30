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
  const C = () => { const c = A.cfg(); c.channels = c.channels || {}; return c.channels.beds24 = c.channels.beds24 || { on: false, test: true, rooms: {}, paidBy: 'site', daysAhead: 365 }; };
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
      <div class="card" style="max-width:900px"><div class="card-h"><h3>Room types on Beds24</h3></div><p class="small muted" style="margin-bottom:10px">The sites show room types, not single bedrooms: for example “King room, en-suite” with 5 available. The main house and the Annex are also sold whole (all their bedrooms together), only when every bedroom in them is free. Make one room on Beds24 for each type below, with its quantity set to the number in the Quantity column, and type its Beds24 room ID here (Beds24 → Settings → Properties → Rooms). A booking for a type is given a free bedroom of that type. Add your own types with <b>+ Add a room type</b>. Each is sold as the Spa Break for 2 sharing.</p>
        <table class="tbl"><thead><tr><th>Room type (as the sites show it)</th><th>Quantity</th><th>Beds24 room ID</th><th></th></tr></thead><tbody>
        ${types.map(t => `<tr><td><b>${esc(t.name)}</b><div class="small muted">${t.rooms.map(r => esc((rooms.find(x => x.id === r) || {}).name || r)).join(', ')}</div></td><td>${t.block ? '1 <span class="small muted">(all ' + t.rooms.length + ' bedrooms together)</span>' : t.rooms.length + ' <span class="small muted">(separate rooms)</span>'}</td><td><input class="inp" data-tid="${esc(t.id)}" value="${esc(t.roomId || '')}" inputmode="numeric" style="max-width:160px"></td><td class="r" style="white-space:nowrap"><button class="btn sm ghost" data-tedit="${esc(t.id)}">Edit</button> <button class="btn sm ghost" data-tdel="${esc(t.id)}">Remove</button></td></tr>`).join('')}
        <tr><td><b>Whole House & Spa</b> <span class="small muted">all rooms and the spa</span></td><td>1</td><td><input class="inp" id="chHouse" value="${esc(c.houseRoomId || '')}" inputmode="numeric" style="max-width:160px"></td><td></td></tr></tbody></table>
        <button class="btn sm" id="tAdd" style="margin-top:10px">+ Add a room type</button>
        ${(() => { const sold = new Set(types.filter(t => !t.block).flatMap(t => t.rooms)), left = rooms.filter(r => !sold.has(r.id)); return left.length ? `<p class="small muted" style="margin-top:8px">Not sold as single rooms: ${left.map(r => esc(r.name)).join(', ')}.</p>` : ''; })()}</div>
      <div class="card" style="max-width:900px"><div class="card-h"><h3>Prices and money</h3></div>
        <div class="row r3">${A.f.sel('paidBy', 'Who takes the payment', c.paidBy || 'site', [['site', 'The site (e.g. Booking.com Payments)'], ['us', 'Us, at the spa or by link']])}${A.f.num('daysAhead', 'Sell how far ahead (days)', c.daysAhead || 365)}${A.f.sel('noticeDays', 'Earliest night sold', c.noticeHours == null || c.noticeHours === '' ? '' : String(Math.ceil(+c.noticeHours / 24)), [['', `Same as the website (${window.YCEngine.earliestText((cfg.rules || {}).minNoticeHours)})`]].concat(window.YCEngine.EARLIEST.map(([d, t]) => [String(d), d === 0 ? 'Tonight' : t])), { hint: 'At any time of day: “From tomorrow” means at 10pm tonight the sites still sell tomorrow night, but not tonight.' })}</div>
        <p class="small muted" style="margin-top:8px">Prices are set in the <a href="#/channels/prices">Prices tab</a>, for each room type and the whole house. They go out as price 1 for one night, price 2 for two nights, and so on up to 5 (set Beds24 to use price N for N-night stays). Rooms are only sold on nights a spa break runs (Sunday to Thursday).</p></div>
      ${(() => { const hr = window.YCEngine.channelHouseRule(cfg, c), h = cfg.products.house || {}, D = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
        return `<div class="card" style="max-width:900px"><div class="card-h"><h3>Whole house on the booking sites</h3></div>
        <div class="row r2">${A.f.days('houseMust', 'Stays must include these nights', hr.must)}${A.f.num('houseMinN', 'Minimum nights', hr.minN)}</div>
        <p class="small muted" style="margin-top:8px">Sent to Beds24 as a minimum stay for each arrival day, so every stay covers these nights (for Friday and Saturday: arrive Monday 6+ nights, Tuesday 5+, … Friday 2+). Days no stay could start on get no arrivals. The website uses ${(h.mustInclude || []).length ? (h.mustInclude || []).map(w => D[w]).join(' and ') + ' nights' : 'no set nights'}, ${h.minN || 2} nights minimum (Set-up → Booking types).</p></div>`; })()}
      <div class="card" style="max-width:900px"><div class="card-h"><h3>Setting up Beds24 (once)</h3></div>
        <ol class="steps-list"><li>Open a Beds24 account, add York Cottage as a property and one room for each room type above, with the quantity shown (plus one for the whole house).</li><li>Connect Booking.com and the other sites to Beds24 from each site’s own extranet.</li><li>In Beds24, Settings → Apps &amp; Integrations → API, make an invite code with the scopes bookings, bookings-personal, inventory and properties.</li><li>Give the invite code to Grimmitt Games, who turn it into the key the sync uses (it’s stored as a secret, never in these settings).</li><li>In Beds24, set Room Dependencies so the main house, the Annex and the whole house need all their bedrooms free, then fill in the property and room type IDs above, choose Live, and switch on.</li></ol></div>`;
    return { html, wire: el => {
      $('#chSave', el).onclick = () => { const x = A.read(el); c.on = x.on === '1'; c.test = x.test === '1'; c.propertyId = String(x.propertyId || '').trim(); delete c.markupPct; c.paidBy = x.paidBy; c.daysAhead = Math.max(30, Math.min(540, +x.daysAhead || 365)); if (x.noticeDays == null || x.noticeDays === '') delete c.noticeHours; else c.noticeHours = Math.max(0, Math.min(7, +x.noticeDays || 0)) * 24;
        // keep the room type list (with the Beds24 IDs typed above)
        c.types = types.map(t => ({ ...t, roomId: $('[data-tid="' + t.id + '"]', el).value.trim() })); c.typesV = 2; delete c.rooms; c.houseRoomId = $('#chHouse', el).value.trim(); c.houseMust = (x.houseMust || []).map(Number).sort(); c.houseMinN = Math.max(1, Math.min(30, +x.houseMinN || 2));
        A.change('cfg', null, 'Booking sites settings saved'); A.toast('Saved'); };
      // add / edit / remove room types (saved straight away, keeping any IDs typed above)
      const keepIds = () => types.map(t => ({ ...t, roomId: ($('[data-tid="' + t.id + '"]', el) || {}).value?.trim() ?? t.roomId }));
      const saveTypes = (list, msg) => { c.types = list; c.typesV = 2; A.change('cfg', null, msg); A.toast(msg); A.refresh(); };
      const editType = async t0 => {
        const r = await A.modal({ title: t0 ? 'Edit ' + esc(t0.name) : 'Add a room type', body: `
          ${A.f.text('name', 'Name the sites show', t0 ? t0.name : '', { hint: 'e.g. King room, en-suite · Garden suite · The Annex (3 bedrooms)' })}
          ${A.f.sel('sold', 'Sold as', t0 && t0.block ? 'whole' : 'separate', [['separate', 'Separate rooms: guests book one or more, the sites show how many are free'], ['whole', 'All together: one booking takes every bedroom, only when they are all free']])}
          <div class="fld"><span>Bedrooms</span><div class="chips">${rooms.map(r => `<label class="chk"><input type="checkbox" data-tb="${esc(r.id)}" ${t0 && t0.rooms.includes(r.id) ? 'checked' : ''}> <span>${esc(r.name)} <small class="muted">${esc(r.bed || '')}${r.ensuite ? ', en-suite' : ''}</small></span></label>`).join(' ')}</div></div>`,
          onOk: m => { const v = A.read(m), name = String(v.name || '').trim(), picked = $$('[data-tb]', m).filter(i => i.checked).map(i => i.dataset.tb);
            if (!name) throw new Error('Give it a name');
            if (!picked.length) throw new Error('Choose at least one bedroom');
            if (v.sold === 'whole' && picked.length < 2) throw new Error('“All together” needs 2 or more bedrooms');
            if (types.some(t => t !== t0 && t.name.toLowerCase() === name.toLowerCase())) throw new Error('There is already a room type with that name');
            // a bedroom sold separately can only be in one separate type, or it would be offered twice
            if (v.sold === 'separate') { const clash = picked.map(id => [id, types.find(t => t !== t0 && !t.block && t.rooms.includes(id))]).find(x => x[1]);
              if (clash) throw new Error(`${(rooms.find(r => r.id === clash[0]) || {}).name} is already sold as “${clash[1].name}”. Remove it there first.`); }
            return { name, rooms: picked, block: v.sold === 'whole' }; } });
        if (!r) return;
        const list = keepIds();
        if (t0) { const t = list.find(x => x.id === t0.id); t.name = r.name; t.rooms = r.rooms; if (r.block) t.block = true; else delete t.block; }
        else list.push({ id: 't' + Date.now().toString(36), name: r.name, rooms: r.rooms, roomId: '', ...(r.block ? { block: true } : {}) });
        saveTypes(list, t0 ? 'Room type changed' : 'Room type added: add it on Beds24 too, then type its ID here'); };
      $('#tAdd', el).onclick = () => editType(null);
      $$('[data-tedit]', el).forEach(b => b.onclick = () => editType(types.find(t => t.id === b.dataset.tedit)));
      $$('[data-tdel]', el).forEach(b => b.onclick = async () => { const t = types.find(x => x.id === b.dataset.tdel);
        if (!(await A.confirm('Remove ' + esc(t.name) + '?', 'The booking sites stop selling it at the next sync. Remove it on Beds24 too. Its prices are removed as well.', 'Remove'))) return;
        if (c.prices) delete c.prices[t.id]; saveTypes(keepIds().filter(x => x.id !== t.id), 'Room type removed'); });
      (async () => { const st = $('#chStat', el); if (!live()) { st.textContent = 'The sync runs in the live portal.'; return; }
        const s = ((await getFile('jobs-state.json', {})).data || {}).channels || {};
        st.innerHTML = !c.on ? 'Switched off.' : `Last bookings check: <b>${s.lastPull ? ft(s.lastPull) : 'not yet'}</b>${s.pullError ? ` · <span class="bad">${esc(s.pullError)}</span>` : ''}<br>Last update sent: <b>${s.lastPush ? ft(s.lastPush) : 'not yet'}</b>${s.pushError ? ` · <span class="bad">${esc(s.pushError)}</span>` : ''}<br><span class="small muted">Runs every hour, and straight away after a booking changes or a test booking.</span>`; })();
    } };
  };

  // Prices tab: per room and the whole house, per day of the week, by how soon the night starts
  let priceUnit = null, draft = null;
  const WK = [1, 2, 3, 4, 5, 6, 0], WKN = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  function pricesTab(head, c, rooms) {
    const E = window.YCEngine, cfg = A.cfg(), brk = cfg.products.break || {}, house = cfg.products.house || {}, up = 1;
    if (!draft) draft = JSON.parse(JSON.stringify(c.prices || {}));
    const types = E.channelTypes(cfg, c), units = types.map(t => [t.id, t.block ? t.name : t.name + ' (' + t.rooms.length + ')']).concat([['house', 'Whole house']]); if (!units.some(u => u[0] === priceUnit)) priceUnit = units[0][0];
    const isH = priceUnit === 'house', brkNights = new Set(Object.values(brk.arriveDays || {}).flat());
    const ty = types.find(x => x.id === priceUnit), mult = ty && ty.block ? ty.rooms.length : 1;
    const base = w => { if (isH) { let d = today(); while (new Date(d + 'T12:00:00Z').getUTCDay() !== w) d = E.addD(d, 1); d = E.addD(d, 7); return Math.round((+E.unitPrice(cfg, 'house', d) || 0) * up); } return brk.priceN && brk.priceN[1] ? Math.round(2 * brk.priceN[1] * up) * mult : 0; };
    const t = draft[priceUnit] || {}, ks = E.CH_TIERS.map(x => x[0]);
    const fall = (ti, w) => { for (const k of ks.slice(ti + 1)) { const v = (t[k] || [])[w]; if (v === 'x') return 'x'; if (v != null && v !== '' && +v > 0) return +v; } return base(w); };
    const NS = '<svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><circle cx="8" cy="8" r="6.2" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M3.6 12.4 12.4 3.6" stroke="currentColor" stroke-width="1.6"/></svg>';
    const cell = (k, ti, w) => !isH && !brkNights.has(w) ? '<td class="muted small" style="text-align:center" title="Spa breaks don’t run on these nights, so bedrooms are closed">closed</td>'
      : (() => { const v = (t[k] || [])[w], off = v === 'x', f = fall(ti, w);
        const std = base(w), diff = !off && v != null && v !== '' && +v !== std, cls = off ? 'p-off' : diff ? 'p-diff' : 'p-web';
        return `<td><div style="display:flex;gap:4px;align-items:center"><input class="inp tnum p-in ${cls}" style="min-width:84px" inputmode="decimal" title="${off ? 'Not sold' : diff ? `Different from the website price (£${std.toLocaleString('en-GB')}): ${+v > std ? '+' : '−'}£${Math.abs(+v - std).toLocaleString('en-GB')}` : 'The website price: type a different price to change it'}" data-pk="${k}" data-pw="${w}" data-off="${off ? 1 : ''}" ${off ? 'readonly value="Not sold"' : `value="${diff ? '£' + (+v).toLocaleString('en-GB') : ''}"`} placeholder="£${std.toLocaleString('en-GB')}"><button type="button" class="btn sm ${off ? 'pri' : 'ghost'}" data-ns="${k}.${w}" title="${off ? 'Sell this again' : 'Don’t sell this'}" aria-label="Not sold" style="padding:4px 6px">${NS}</button></div></td>`; })();
    const KEY = `<style>.p-in::placeholder{color:var(--ink);opacity:1;font-style:normal;font-weight:400}.p-in.p-set{font-weight:600;color:var(--ink)}.p-in.p-diff{font-weight:700;color:var(--ink);background:color-mix(in srgb,var(--clay) 16%,transparent);border-color:var(--clay)}.p-in.p-off{background:var(--line);color:var(--muted)}.p-key{display:inline-flex;align-items:center;gap:6px;margin-right:16px}.p-key i{display:inline-block;width:34px;height:20px;border:1px solid var(--line);border-radius:6px;font-style:normal;font-size:11px;text-align:center;line-height:18px}</style>`;
    const html = `${head}${KEY}
      <div class="card" style="max-width:1100px"><div class="card-h"><h3>Prices on the booking sites</h3><span style="display:flex;gap:8px;align-items:center">${JSON.stringify(draft) !== JSON.stringify(c.prices || {}) ? '<span class="badge warn">Changes not saved yet</span><button class="btn sm ghost" id="pUndo">Discard changes</button>' : '<span class="small muted">All changes saved</span>'}<button class="btn pri" id="pSave">Save prices</button></span></div>
        <p class="small" style="margin:-4px 0 12px"><b>Changes here aren’t used until you press Save prices.</b> Once saved, the booking sites get them at the next hourly update (or straight away after a booking).</p>
        <p class="small muted" style="margin-bottom:12px">The price the sites show for one night, by the day of the week and how soon the night starts (from now to check-in time). ${isH ? 'For the whole house it’s the price for the house that night.' : ty && ty.block ? 'For a whole building it’s the price for all its bedrooms that night (2 guests a bedroom).' : 'For a room type it’s the price per room per night for 2 sharing.'} Each box is the website price unless you type a different price (highlighted) or mark it not sold.</p>
        <div class="chips" style="margin-bottom:12px">${units.map(([id, n]) => `<button type="button" class="chip ${id === priceUnit ? 'on' : ''}" data-pu="${esc(id)}">${esc(n)}${draft[id] && draft[id].off ? ' · not sold' : draft[id] && Object.entries(draft[id]).some(([k, a]) => k === 'extraPct' ? a != null && a !== '' : Array.isArray(a) && a.some(v => v != null && v !== '')) ? ' ●' : ''}</button>`).join('')}</div>
        <label class="sw" style="margin-bottom:12px;display:flex"><input type="checkbox" id="pSell" ${(draft[priceUnit] || {}).off ? '' : 'checked'}> <span><b>Sell ${esc((units.find(u => u[0] === priceUnit) || [])[1] || '')} on the booking sites</b> <span class="small muted">Untick to stop this listing selling on every day; or use ${NS} on a box to stop just that day and time.</span></span></label>
        ${(draft[priceUnit] || {}).off ? `<div class="note" style="margin-bottom:12px">Not sold on the booking sites: turn on <b>Sell</b> above to use these prices again. They are kept for when you do.</div>` : ''}
        <div ${(draft[priceUnit] || {}).off ? 'inert aria-disabled="true" style="opacity:.4;filter:grayscale(1);pointer-events:none;user-select:none"' : ''}>
        <div class="row r3" style="margin-bottom:12px">${(() => { const xp = (draft[priceUnit] || {}).extraPct, sp = brk.priceN || {}, eg = sp[1] && sp[2] ? Math.round((1 - sp[2] / 2 / sp[1]) * 100) : null;
          return `<label class="fld"><span>Additional night discount (%)</span><input class="inp tnum" id="pXp" inputmode="decimal" value="${xp != null && xp !== '' ? esc(xp) + '%' : ''}" placeholder="0"><small>Each night after the first costs this much less, for stays of 2 to 5 nights. Blank = 0%: every night the same price.</small></label>`; })()}
          <div class="fld" id="pEg"></div></div>
        <div style="overflow-x:auto"><table class="tbl"><thead><tr><th>Night starts</th>${WK.map(w => `<th>${WKN[w]}</th>`).join('')}</tr></thead>
        <tbody>${E.CH_TIERS.map(([k, lab], ti) => `<tr><td><b>${lab}</b></td>${WK.map(w => cell(k, ti, w)).join('')}</tr>`).join('')}</tbody></table></div>
        <p class="small" style="margin-top:10px"><span class="p-key"><i>£300</i> website price</span><span class="p-key"><i class="p-diff" style="font-weight:700;background:color-mix(in srgb,var(--clay) 16%,transparent);border-color:var(--clay)">£250</i> different price</span><span class="p-key"><i style="background:var(--line);color:var(--muted)">—</i> not sold</span></p>
        <div style="margin-top:12px;display:flex;gap:8px;flex-wrap:wrap">${!isH && !(ty && ty.block) ? '<button class="btn sm ghost" id="pAll">Copy these prices to every bedroom type</button>' : ''}<button class="btn sm ghost" id="pClear">Clear ${isH ? 'the whole house' : 'this room type'}</button></div></div>
        <p class="small muted" style="margin-top:10px">The sync runs every hour, so prices move into the next band within the hour. Check the result in What we send.</p></div>`;
    return { html, wire: el => {
      const grab = () => { const o = {}; $$('[data-pk]', el).forEach(i => { const v = i.value.replace(/[£,\s]/g, ''); (o[i.dataset.pk] = o[i.dataset.pk] || [])[+i.dataset.pw] = i.dataset.off ? 'x' : v === '' ? null : (n => n && n !== base(+i.dataset.pw) ? n : null)(Math.max(0, Math.round(+v || 0))); });
        const off = !$('#pSell', el).checked;
        const xv = $('#pXp', el).value.replace(/[%\s]/g, ''), xp = xv === '' ? null : Math.max(0, Math.min(90, +xv || 0));
        const any = Object.values(o).some(a => a.some(v => v != null)); if (any || xp != null || off) draft[priceUnit] = { ...Object.fromEntries(ks.map(k => [k, Array.from({ length: 7 }, (_, w) => (o[k] || [])[w] ?? null)])), ...(xp != null ? { extraPct: xp } : {}), ...(off ? { off: true } : {}) }; else delete draft[priceUnit]; };
      $('#pSell', el).onchange = () => { grab(); A.refresh(); };
      $$('[data-ns]', el).forEach(b => b.onclick = () => { const [k, w] = b.dataset.ns.split('.'), i = $(`[data-pk="${k}"][data-pw="${w}"]`, el); i.dataset.off = i.dataset.off ? '' : '1'; if (!i.dataset.off) i.value = ''; grab(); A.refresh(); });
      const eg = () => { const xv = $('#pXp', el).value.replace(/[%\s]/g, ''), box = $('#pEg', el); if (xv === '') { box.innerHTML = ''; return; } const p1 = base(3);
        box.innerHTML = `<span>Example from ${gbp(p1)} a night</span><p class="small">${[1, 2, 3, 4, 5].map(k => `${k} night${k > 1 ? 's' : ''}: ${gbp(window.YCEngine.extraNightPrice(p1, k, Math.max(0, Math.min(90, +xv || 0))))} a night`).join(' · ')}</p>`; };
      $('#pXp', el).oninput = eg; $('#pXp', el).onchange = () => grab(); eg();
      $$('[data-pk]', el).forEach(i => i.onchange = () => { grab(); A.refresh(); });
      $$('[data-pu]', el).forEach(b => b.onclick = () => { grab(); priceUnit = b.dataset.pu; A.refresh(); });
      if ($('#pAll', el)) $('#pAll', el).onclick = () => { grab(); types.filter(r => !r.block).forEach(r => { if (draft[priceUnit]) draft[r.id] = JSON.parse(JSON.stringify(draft[priceUnit])); else delete draft[r.id]; }); A.toast('Copied to every bedroom type: Save to keep it'); A.refresh(); };
      $('#pClear', el).onclick = () => { delete draft[priceUnit]; A.refresh(); };
      A.pageDirty = () => JSON.stringify(draft || {}) !== JSON.stringify(c.prices || {}) ? '#pSave' : null; A.pageDiscard = () => { draft = null; };
      $('#pSave', el).onclick = () => { grab(); c.prices = JSON.parse(JSON.stringify(draft)); A.change('cfg', null, 'Booking sites prices saved'); A.toast('Prices saved: the booking sites get them at the next hourly update'); A.refresh(); };
      if ($('#pUndo', el)) $('#pUndo', el).onclick = () => { draft = JSON.parse(JSON.stringify(c.prices || {})); A.refresh(); };
    } };
  }

  let sendDays = 30;
  function sendTab(head, c, rooms) {
    const E = window.YCEngine, cfg = A.cfg(), t = today();
    // before Beds24 IDs are filled in, show every room with a placeholder so the preview still works
    const mapped = E.channelTypes(cfg, c).some(t => t.roomId), C2 = E.channelPreviewC(cfg, c);
    const cal = E.channelCalendar(cfg, A.DB().bookings, C2, t, sendDays);
    const cols = cal.rooms.concat(cal.house ? [cal.house] : []), rn = x => x.ours === 'house' ? 'Whole house' : x.block ? x.name : x.name + ' (' + x.count + ')';
    const TL = { h24: 'within 24h', h48: '24–48h', h96: '48–96h', later: '96h+' };
    // 1-night price large, then 2-5 nights; and where it came from: the Prices tab row used (and the band the night is in, if different) or the website
    const ps = d => [2, 3, 4, 5].map(k => d['price' + k]).filter(v => v != null);
    const src = x => x.fromTable ? `Prices tab: ${TL[x.band]}${x.band !== x.tier ? ` <span title="No price in the ${TL[x.tier]} row, so the next row down is used">(night is ${TL[x.tier]})</span>` : ''}` : 'Website price';
    const cell = x => x.day.numAvail ? `<td class="ch-ok"><b>${x.day.numAvail > 1 ? x.day.numAvail + ' free' : 'Open'}</b><span><b>${x.day.price1 != null ? gbp(x.day.price1) : ''}</b>${ps(x.day).length ? ` <small title="A night's price for stays of 2, 3, 4 and 5 nights">2–5n: ${ps(x.day).map(v => gbp(v).replace('£', '')).join(' / ')}</small>` : ''}</span><i>${src(x)}</i>${x.day.minStay ? `<i>arrive today: ${x.day.minStay}+ nights</i>` : ''}${x.day.override === 'noCheckIn' ? '<i>no arrivals</i>' : ''}</td>` : `<td class="ch-no"><b>Closed</b><span>${esc(x.why)}</span></td>`;
    const html = `${head}
      ${!mapped ? '<div class="note" style="max-width:1100px;margin-bottom:14px">Beds24 room IDs aren’t filled in yet, so the room names stand in for them. The availability and prices are exactly what would be sent.</div>' : ''}
      <div class="card"><div class="card-h"><h3>Availability and prices, day by day</h3><span>${[14, 30, 60, 90].map(n => `<button class="btn sm ${n === sendDays ? 'pri' : 'ghost'}" data-sd="${n}">${n} days</button>`).join(' ')}</span></div>
        <p class="small muted" style="margin-bottom:10px">Each room type shows how many of its bedrooms are free (a whole building only when all are free). The big price is one night; “2–5n” is the price a night for stays of 2, 3, 4 and 5 nights. Under each: where the price came from (the Prices tab row used, or the website price where the tab is blank). Shown as it is right now: nights move into the next band as time passes.</p>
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
          apiSource: (SITES.find(s => s[0] === x.site) || [])[1], apiReference: String(Math.floor(1e9 + Math.random() * 8e9)), bookingTime: now, modifiedTime: now, comments: 'Test booking made in the York Cottage Spa Management System' };
        const parts = house ? [{ ...base, id, isHouse: true, numAdult: guests, price: +x.price || 0 }]
          : picked.map((t, i) => ({ ...base, id: id + i, masterId: picked.length > 1 ? id : undefined, childOf: i ? id : undefined, ourType: t.id, roomId: t.roomId || undefined, ourRooms: picked.map(x => x.name), numAdult: Math.floor(guests / picked.length) + (i < guests % picked.length ? 1 : 0), price: i ? 0 : +x.price || 0 }));
        msg.textContent = 'Sending…';
        try { const f = await getFile(TEST, []); await putFile(TEST, (f.data || []).concat(parts), f.sha, 'Test booking from ' + base.apiSource); msg.textContent = 'Sent. It arrives in Bookings within a minute or two.'; St.audit('Test booking sent (' + base.apiSource + ')'); draw(); }
        catch (e) { msg.textContent = 'Could not send: ' + e.message; } };
    } };
  }
})();
