/* York Cottage admin: app shell, helpers and routing. Views live in views-*.js. */
(function () {
  const E = window.YCEngine, St = window.YCStore;
  const A = window.YCA = { views: {} };
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const gbp = (n, dp) => (n < 0 ? '−' : '') + '£' + Math.abs(+n || 0).toLocaleString('en-GB', { minimumFractionDigits: dp != null ? dp : (Math.round(n * 100) % 100 ? 2 : 0), maximumFractionDigits: 2 });
  const dObj = iso => { const [y, m, d] = iso.split('-').map(Number); return new Date(y, m - 1, d); };
  const fd = (iso, o) => iso ? dObj(iso).toLocaleDateString('en-GB', o || { weekday: 'short', day: 'numeric', month: 'short' }).replace(',', '') : '';   // "Sun 30 Aug" (no comma)
  const fdy = iso => fd(iso, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
  const ft = isoT => isoT ? new Date(isoT).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '';
  const today = () => E.localISO();
  const uid = p => (p || '') + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'], DAYS_L = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  // product colours: the validated categorical palette, in fixed order
  const PCOL = { day: '#2a78d6', access: '#eb6834', break: '#eda100', house: '#008300', treat: '#6250d6' };
  const PINK = { break: '#0b0b0b' };
  Object.assign(A, { $, $$, esc, gbp, fd, fdy, ft, dObj, today, uid, DAYS, DAYS_L, PCOL, PINK });
  A.DB = () => St.S.DB; A.cfg = () => St.S.DB.cfg;
  A.pname = k => (A.cfg().products[k] || {}).name || k;
  A.tname = id => (E.tr(A.cfg(), id) || {}).name || id;
  A.iname = it => E.itemName ? E.itemName(A.cfg(), it) : A.tname(it.tid);   // a booked treatment, with any it was extended by
  A.sname = id => ((A.cfg().staff.find(s => s.id === id)) || {}).name || '—';
  A.scol = id => ((A.cfg().staff.find(s => s.id === id)) || {}).colour || '#8a9a85';
  // guests' names in a booking (user 2026-11-27): the lead guest first, unnamed ones as "Guest 2" etc.
  A.guestNames = (b, opt = {}) => Array.from({ length: (b && b.guests) || 0 }, (_, i) => ((b.guestList || [])[i] || {}).name || (i === 0 ? A.cust(b) : `Guest ${i + 1}`)).slice(opt.others ? 1 : 0);
  // pages for long tables (user 2026-11-27): any table with more than 25 rows shows 25 at a time, with a page-size choice
  const PAGES = {};
  A.paginateTables = (root, key) => {
    [...root.querySelectorAll('table.tbl')].forEach((tb, ti) => {
      if (tb.closest('.modal, [data-nopage]') || tb.dataset.paged) return;
      const rows = [...tb.querySelectorAll(':scope > tbody > tr')]; if (rows.length <= 25) return;
      tb.dataset.paged = '1';
      const id = (key || '') + '#' + ti, st = PAGES[id] = PAGES[id] || { p: 0, n: 25 };
      const pager = document.createElement('div'); pager.className = 'pager';
      const host = tb.closest('.tbl-wrap') || tb.closest('.card') || tb; host.after(pager);
      const draw = () => {
        const pages = Math.ceil(rows.length / st.n); st.p = Math.min(st.p, pages - 1);
        rows.forEach((r, i) => { r.style.display = i >= st.p * st.n && i < (st.p + 1) * st.n ? '' : 'none'; });
        pager.innerHTML = `<span class="small muted">Showing ${st.p * st.n + 1}–${Math.min(rows.length, (st.p + 1) * st.n)} of ${rows.length}</span><span class="grow"></span>
          <select class="inp" aria-label="Rows per page">${[25, 50, 100].map(n => `<option value="${n}" ${n === st.n ? 'selected' : ''}>${n} a page</option>`).join('')}</select>
          <button type="button" class="btn sm" data-pg="-1" ${st.p === 0 ? 'disabled' : ''} aria-label="Previous page">${A.ic.left}<span class="pg-t">Previous</span></button><span class="small pg-n">Page ${st.p + 1} of ${pages}</span><button type="button" class="btn sm" data-pg="1" ${st.p >= pages - 1 ? 'disabled' : ''} aria-label="Next page"><span class="pg-t">Next</span>${A.ic.right}</button>`;
        pager.querySelector('select').onchange = e => { st.n = +e.target.value; st.p = 0; draw(); };
        pager.querySelectorAll('[data-pg]').forEach(b => b.onclick = () => { st.p += +b.dataset.pg; draw(); (host.getBoundingClientRect().top < 0) && host.scrollIntoView({ block: 'start' }); });
      };
      draw();
    });
  };
  A.initials = n => String(n || '?').split(/\s+/).map(w => w[0]).slice(0, 2).join('').toUpperCase();
  // profile pictures (user 2026-11-27): 'staff:<id>' or 'user:<id>' → a small square JPEG (data URL) in cfg.photos
  A.photoOf = key => ((St.S.DB && St.S.DB.cfg && St.S.DB.cfg.photos) || {})[key] || '';
  A.staffPhoto = st => st ? A.photoOf('staff:' + st.id) : '';
  A.userPhoto = u => u ? (u.staffId && A.photoOf('staff:' + u.staffId)) || A.photoOf('user:' + u.id) : '';
  A.avStyle = (st, extra = '') => { const p = A.staffPhoto(st); return `background:${(st && st.colour) || 'var(--sage)'}${p ? `;background-image:url(${p});background-size:cover;background-position:center;color:transparent` : ''};${extra}`; };
  // pick an image file, crop it to a square and shrink it, so it stays small
  A.pickPhoto = () => new Promise(res => {
    const inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'image/*';
    inp.onchange = () => { const f = inp.files && inp.files[0]; if (!f) return res(null); const img = new Image(), url = URL.createObjectURL(f);
      img.onload = () => { const n = 192, c = document.createElement('canvas'); c.width = c.height = n; const s = Math.min(img.width, img.height), ctx = c.getContext('2d');
        ctx.drawImage(img, (img.width - s) / 2, (img.height - s) / 2, s, s, 0, 0, n, n); URL.revokeObjectURL(url); res(c.toDataURL('image/jpeg', 0.82)); };
      img.onerror = () => { A.toast('That file isn’t a picture we can use'); res(null); }; img.src = url; };
    inp.click(); });
  A.setPhoto = (key, data, what) => { const cfg = A.cfg(); cfg.photos = cfg.photos || {}; if (data) cfg.photos[key] = data; else delete cfg.photos[key]; A.change('cfg', null, what || 'Profile picture updated'); };
  A.cust = b => b.customer ? `${b.customer.first || ''} ${b.customer.last || ''}`.trim() : '';

  // ---------- icons ----------
  const I = p => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${p}</svg>`;
  // the same day, three ways (user, 2026-11-26: the 'By therapist' page is gone): switching keeps the date (and the person, on a therapist's day)
  A.dayTabs = (d, cur, sid) => {
    if (!St.S.user || (A.isTher && A.isTher())) return '';
    const cfg = A.cfg(), who = sid || (cfg.staff.find(s => s.active !== false) || {}).id;
    const tabs = [['today', 'Overview', `#/today/${d}`], ['calendar', 'Calendar', `#/calendar/day/${d}`], ['person', 'Staff view', `#/today/${d}?as=${who}`]];
    return '';   // removed; kept as a no-op so older calls stay harmless
  };
  A.ic = {
    img: I('<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="2"/><path d="M21 16l-5-5-9 9"/>'),
    me: I('<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4.4 3.6-7 8-7s8 2.6 8 7"/>'),   // My day: a person (user 2026-11-27)
    dash: I('<rect x="3" y="3" width="7" height="9" rx="1.5"/><rect x="14" y="3" width="7" height="5" rx="1.5"/><rect x="14" y="12" width="7" height="9" rx="1.5"/><rect x="3" y="16" width="7" height="5" rx="1.5"/>'),
    today: I('<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>'),
    cal: I('<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>'),
    list: I('<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>'),
    wait: I('<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>'),
    staff: I('<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><path d="M16 4.5a3.5 3.5 0 0 1 0 7M18 14a6 6 0 0 1 3.5 6"/>'),
    rota: I('<rect x="3" y="4" width="18" height="17" rx="2"/><path d="M3 9h18M9 4v17"/>'),
    cust: I('<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>'),
    gift: I('<rect x="3" y="8" width="18" height="13" rx="2"/><path d="M12 8v13M3 12h18M12 8S9 3 7 5s1 3 5 3c4 0 7-1 5-3s-5 3-5 3"/>'),
    tag: I('<path d="M3 12V4a1 1 0 0 1 1-1h8l9 9-9 9z"/><circle cx="8" cy="8" r="1.5"/>'),
    chart: I('<path d="M3 21h18M6 17V10M11 17V5M16 17v-7M21 17v-4"/>'),
    spa: I('<path d="M12 21c-5 0-8-3-8-7 3 0 6 1 8 4 2-3 5-4 8-4 0 4-3 7-8 7z"/><path d="M12 18c-2-3-2-8 0-12 2 4 2 9 0 12z"/>'),
    treat: I('<path d="M4 17c2-2 4-2 6 0s4 2 6 0 4-2 4-2M4 12c2-2 4-2 6 0s4 2 6 0 4-2 4-2M12 3v4"/>'),
    bed: I('<path d="M3 18V7M21 18v-5a3 3 0 0 0-3-3H10v8M3 14h18M6.5 12a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3z"/>'),
    box: I('<path d="M21 8 12 3 3 8v8l9 5 9-5z"/><path d="M3 8l9 5 9-5M12 13v8"/>'),
    price: I('<path d="M12 2v20M17 6H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/>'),
    mail: I('<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>'),
    cog: I('<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>'),
    plus: I('<path d="M12 5v14M5 12h14"/>'), x: I('<path d="M18 6 6 18M6 6l12 12"/>'), edit: I('<path d="M4 20h4L19 9l-4-4L4 16z"/>'),
    left: I('<path d="m15 18-6-6 6-6"/>'), right: I('<path d="m9 18 6-6-6-6"/>'), print: I('<path d="M6 9V3h12v6M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="7"/>'),
    search: I('<circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/>'), menu: I('<path d="M4 6h16M4 12h16M4 18h16"/>'), dl: I('<path d="M12 3v12m0 0-4-4m4 4 4-4M4 21h16"/>'),
    copy: I('<rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h10"/>'), trash: I('<path d="M3 6h18M8 6V4h8v2M6 6l1 15h10l1-15"/>'), check: I('<path d="m5 12 5 5L20 7"/>'),
    chat: I('<path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12Z"/>'),
    log: I('<path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><path d="M14 3v6h6M8 13h8M8 17h5"/>')
  };

  // ---------- forms ----------
  // fields carry data-k="path.to.value" and data-t (num|bool|list|days|json); A.read() builds the object back
  const attr = o => Object.entries(o || {}).filter(([, v]) => v != null && v !== false).map(([k, v]) => v === true ? k : `${k}="${esc(v)}"`).join(' ');
  A.validEmail = (v => { v = String(v || '').trim(); if (!v || v.length > 254) return false; const m = /^([A-Za-z0-9.!#$%&'*+/=?^_`{|}~-]+)@((?:[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?\.)+[A-Za-z]{2,})$/.exec(v); return !!m && m[1].length <= 64 && m[1][0] !== '.' && m[1].slice(-1) !== '.' && !m[1].includes('..'); });
  document.addEventListener('focusout', e => { const i = e.target; if (!i.matches || !i.matches('input[type=email]') || i.closest('.cform-q')) return; A.markEmail(i); });
  document.addEventListener('input', e => { const i = e.target; if (i.matches && i.matches('input[type=email].inp-bad') && A.validEmail(i.value)) A.markEmail(i); });
  A.markEmail = i => { const bad = !!i.value.trim() && !A.validEmail(i.value); i.classList.toggle('inp-bad', bad); i.setAttribute('aria-invalid', bad ? 'true' : 'false');
    const host = i.closest('label, .fld') || i.parentElement; let m = host.querySelector('.em-err'); if (bad && !m) { m = document.createElement('small'); m.className = 'em-err'; host.appendChild(m); }
    if (m) { if (bad) m.textContent = 'That doesn’t look like an email address, e.g. name@example.com'; else m.remove(); } return bad; };
  // before anything is saved or sent: any email box nearby with a broken address stops it (capture, so it runs first)
  document.addEventListener('click', e => { const b = e.target.closest('[data-ok], .btn.pri, button[id$="Save"], button[id^="save"], #cpTest, #cpSend'); if (!b) return;
    const scope = b.closest('.modal') || b.closest('.card') || b.closest('form') || document.getElementById('view') || document.body;
    const bad = [...scope.querySelectorAll('input[type=email]')].filter(i => !i.closest('[hidden]') && A.markEmail(i));
    if (bad.length) { e.preventDefault(); e.stopImmediatePropagation(); bad[0].focus(); A.toast('Please check the email address'); } }, true);
  A.f = {
    text: (k, label, v, o = {}) => (o = (!o.type && /email/i.test(k) && !/template|subject|body/i.test(k)) ? { ...o, type: 'email' } : o, `<label class="fld ${o.cls || ''}"><span>${label}</span>${o.pre ? `<span class="inp-pre"><b>${o.pre}</b>` : ''}<input class="inp" data-k="${k}" ${o.t ? `data-t="${o.t}"` : ''} ${attr({ type: o.type || 'text', value: v ?? '', placeholder: o.ph, min: o.min, max: o.max, step: o.step, required: o.req, inputmode: o.im, list: o.list, autocomplete: o.ac || 'off', maxlength: o.maxlength })}>${o.pre ? '</span>' : ''}${o.hint ? `<small>${o.hint}</small>` : ''}</label>`),
    num: (k, label, v, o = {}) => A.f.text(k, label, v, { ...o, type: 'number', t: 'num', im: 'decimal', step: o.step || 'any' }),
    money: (k, label, v, o = {}) => A.f.text(k, label, v, { ...o, type: 'number', t: 'num', pre: '£', step: '0.01', im: 'decimal' }),
    time: (k, label, v, o = {}) => A.f.text(k, label, v, { ...o, type: 'time', step: 300 }),
    date: (k, label, v, o = {}) => A.f.text(k, label, v, { ...o, type: 'date' }),
    area: (k, label, v, o = {}) => `<label class="fld"><span>${label}</span><textarea class="inp" data-k="${k}" rows="${o.rows || 3}" placeholder="${esc(o.ph || '')}">${esc(v || '')}</textarea>${o.hint ? `<small>${o.hint}</small>` : ''}</label>`,
    sel: (k, label, v, opts, o = {}) => `<label class="fld"><span>${label}</span><select class="inp" data-k="${k}" ${o.t ? `data-t="${o.t}"` : ''}>${opts.map(x => { const [val, txt] = Array.isArray(x) ? x : [x, x]; return `<option value="${esc(val)}" ${String(val) === String(v ?? '') ? 'selected' : ''}>${esc(txt)}</option>`; }).join('')}</select>${o.hint ? `<small>${o.hint}</small>` : ''}</label>`,
    sw: (k, label, v, o = {}) => `<label class="sw ${o.cls || ''}"><input type="checkbox" data-k="${k}" data-t="bool" ${v ? 'checked' : ''}> ${label}</label>`,
    chk: (k, label, v) => `<label class="chk"><input type="checkbox" data-k="${k}" data-t="bool" ${v ? 'checked' : ''}> <span>${label}</span></label>`,
    // multi-pick chips: value is an array
    chips: (k, label, v, opts, o = {}) => `<div class="fld"><span>${label}</span><div class="chips" data-k="${k}" data-t="${o.num ? 'nlist' : 'list'}">${opts.map(x => { const [val, txt] = Array.isArray(x) ? x : [x, x]; return `<button type="button" class="chip ${o.sm ? 'sm' : ''} ${(v || []).map(String).includes(String(val)) ? 'on' : ''}" data-v="${esc(val)}">${esc(txt)}</button>`; }).join('')}</div>${o.hint ? `<small>${o.hint}</small>` : ''}</div>`,
    days: (k, label, v, o = {}) => A.f.chips(k, label, v, [1, 2, 3, 4, 5, 6, 0].map(d => [d, DAYS[d]]), { ...o, num: true, sm: true })
  };
  const setPath = (o, path, v) => { const ks = path.split('.'); let x = o; ks.slice(0, -1).forEach((k, i) => { if (x[k] == null || typeof x[k] !== 'object') x[k] = /^\d+$/.test(ks[i + 1]) && false ? [] : {}; x = x[k]; }); x[ks[ks.length - 1]] = v; };
  A.read = (root, into = {}) => {
    $$('[data-k]', root).forEach(el => {
      const t = el.dataset.t, k = el.dataset.k; let v;
      if (el.classList.contains('chips')) { v = $$('.chip.on', el).map(c => c.dataset.v); if (t === 'nlist') v = v.map(Number); }
      else if (t === 'bool') v = el.checked;
      else if (t === 'num') v = el.value === '' ? null : +el.value;
      else v = el.value.trim();
      setPath(into, k, v);
    });
    return into;
  };
  document.addEventListener('click', e => { const c = e.target.closest('.chips .chip'); if (c && !c.closest('[data-single]')) { c.classList.toggle('on'); c.closest('.chips').dispatchEvent(new Event('change', { bubbles: true })); } });

  // ---------- modal & toast ----------
  A.modal = ({ title, body, ok = 'Save', cancel = 'Cancel', size = '', danger, onOk, onOpen, foot = '' }) => new Promise(res => {
    const ov = document.createElement('div'); ov.className = 'ov';
    ov.innerHTML = `<div class="modal ${size}" role="dialog" aria-modal="true" aria-label="${esc(title)}"><div class="m-h"><h2>${title}</h2><button class="icon-btn" data-x aria-label="Close">${A.ic.x}</button></div><div class="m-b">${body}</div>
      <div class="m-f"><span class="msg"></span>${foot}${cancel ? `<button class="btn" data-x>${cancel}</button>` : ''}${ok ? `<button class="btn ${danger ? 'danger' : 'pri'}" data-ok>${ok}</button>` : ''}</div></div>`;
    document.body.appendChild(ov); document.body.style.overflow = 'hidden';
    const m = $('.modal', ov), close = v => { ov.remove(); if (!$('.ov')) document.body.style.overflow = ''; res(v); };
    ov.addEventListener('mousedown', e => { if (e.target === ov) ov._down = true; });
    ov.addEventListener('click', e => { if (e.target === ov && ov._down) close(null); if (e.target.closest('[data-x]')) close(null); });
    ov.addEventListener('keydown', e => { if (e.key === 'Escape') close(null); });
    const okB = $('[data-ok]', ov);
    if (okB) okB.onclick = async () => {
      const msg = $('.msg', ov); msg.textContent = '';
      try { const r = onOk ? await onOk(m, msg) : true; if (r !== false) close(r === undefined ? true : r); } catch (err) { msg.textContent = err.message; }
    };
    if (onOpen) onOpen(m, close);
    if (A.applyPerms) A.applyPerms(m);
    setTimeout(() => { const f = $('input:not([type=checkbox]),select,textarea', m); if (f && !A.touch) f.focus(); }, 30);
  });
  A.confirm = (title, text, ok = 'Yes', danger = true) => A.modal({ title, body: `<p>${text}</p>`, ok, danger });
  let toastT;
  A.toast = (msg, undo) => {
    $$('.toast').forEach(t => t.remove()); clearTimeout(toastT);
    const t = document.createElement('div'); t.className = 'toast'; t.innerHTML = `<span>${esc(msg)}</span>${undo ? '<button>Undo</button>' : ''}`;
    if (undo) $('button', t).onclick = () => { undo(); t.remove(); };
    document.body.appendChild(t); toastT = setTimeout(() => t.remove(), undo ? 7000 : 3200);
  };
  A.touch = matchMedia('(pointer:coarse)').matches;

  // ---------- saving ----------
  // change(part, b, what): marks the data changed, logs it, and saves
  A.change = (part, b, what, ref) => { A.unsaved = null; if (what) St.audit(what, ref || (b && b.ref)); St.touch(part, b); };

  // ---------- CSV ----------
  A.csv = (name, rows) => {
    const s = rows.map(r => r.map(v => { v = v == null ? '' : String(v); return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }).join(',')).join('\n');
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['﻿' + s], { type: 'text/csv' })); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  };
  A.download = (name, data) => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(data, null, 1)], { type: 'application/json' })); a.download = name; a.click(); };

  // ---------- shell ----------
  const NAV = [
    ['Overview', [['dashboard', 'Dashboard', 'dash']]],
    ['Run The Day', [['today', 'Day View', 'today'], ['calendar', 'Calendars', 'cal'], ['consults', 'Consultation Forms', 'log'], ['bookings', 'Bookings', 'list'], ['waitlist', 'Waitlist', 'wait']]],
    ['Team', [['staff', 'Staff', 'staff'], ['rota', 'Rota', 'rota'], ['requests', 'Time Off & Sickness', 'rota']]],
    ['Guests & Sales', [['support', 'Support', 'mail'], ['customers', 'Customers', 'cust'], ['marketing', 'Email Guests', 'mail'], ['maillog', 'Email Log', 'mail'], ['vouchers', 'Gift Vouchers', 'gift'], ['promos', 'Discount Codes', 'tag'], ['reports', 'Reports', 'chart']]],
    ['Set-Up', [['spa', 'Hours & Sessions', 'spa'], ['treatments', 'Treatments', 'treat'], ['rooms', 'Rooms', 'bed'], ['products', 'Booking Types', 'box'], ['gallery', 'Gallery', 'img'], ['sitetext', 'Website Text', 'log'], ['aichat', 'AI Chat', 'chat'], ['rates', 'Date Prices', 'price'], ['channels', 'Booking Sites', 'box'], ['emails', 'Emails', 'mail'], ['rules', 'System Rules', 'log'], ['settings', 'Settings', 'cog']]]
  ];
  A.isTher = () => !!(St.S.user && !A.can('staff.view') && A.myStaff());   // sees only their own day
  A.reshell = () => { shell(); route(); saveSt(); };
  function shell() {
    const S = St.S, ther = !A.can('view.today');
    // the menu follows the user's role; anyone linked to a staff member gets "My day"
    // Overview first, then My Work, then the rest (user 2026-11-29)
    const mine = A.myStaff() ? [['My Work', [['staffday/' + A.myStaff(), 'My Day', 'me']]]] : [], allNav = NAV.map(([h, items]) => [h, items.filter(([r]) => A.canRoute(r))]);
    const nav = [...allNav.slice(0, 1), ...mine, ...allNav.slice(1)].filter(([, items]) => items.length);
    document.body.innerHTML = `<div class="app">
      <aside class="side" id="side"><a class="brand" href="#/${A.homeRoute()}"><i class="brand-lotus">${A.lotus()}</i><span><b>York Cottage Spa</b><small>Management System</small></span></a>
        <nav class="nav">${nav.map(([h, items]) => `<div class="nav-h">${h}</div>` + items.map(([r, t, ic]) => `<a href="#/${r}" data-r="${r.split('/')[0]}">${A.ic[ic]}<span>${t}</span>${r === 'bookings' || r === 'waitlist' || r === 'todo' || r === 'support' || r === 'consults' ? `<span class="cnt" data-cnt="${r}" hidden></span>` : ''}</a>`).join('')).join('')}</nav>
        <div class="side-foot">${S.mode === 'demo' ? '<span class="demo-tag">OFFLINE DEMO</span><br>Changes here are kept in this browser only and aren’t saved to York Cottage’s data.<br><button class="btn sm" id="leaveDemo" style="margin-top:8px;color:var(--ink)">Go to the real portal</button>' : `Signed in as ${esc(S.user.name)}<br><span style="opacity:.7">Everything saves to York Cottage’s private data store</span>`}${S.realUser ? '<br><button class="btn sm" id="backMgr" style="margin-top:8px;color:var(--ink)">Back to the manager view</button>' : ''}</div></aside>
      <div class="main"><header class="top">
        <button class="burger" id="burger" aria-label="Menu"><span class="bg-m">${A.ic.menu}</span><svg class="bg-hide" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="16" rx="2.5"/><path d="M9 4v16"/><path d="m15.5 9.5-2.5 2.5 2.5 2.5"/></svg><svg class="bg-show" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="16" rx="2.5"/><path d="M9 4v16"/><path d="m13 9.5 2.5 2.5-2.5 2.5"/></svg><span class="bg-t"></span></button>
        <div class="search">${A.ic.search}<input id="q" placeholder="${innerWidth < 600 ? 'Search guests, bookings…' : 'Search bookings, guests, references…'}" autocomplete="off" aria-label="Search" type="search" enterkeyhint="search"><div class="search-res" id="qres" hidden></div></div>
        <span style="flex:1"></span>
        ${A.can('view.today') ? `<a class="icon-btn bell" href="#/todo" title="To do" aria-label="To do"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M6 8a6 6 0 1 1 12 0c0 7 3 8 3 8H3s3-1 3-8"/><path d="M10.3 20a1.9 1.9 0 0 0 3.4 0"/></svg><b class="bell-t">To-Do</b><span class="cnt" data-cnt="todo" hidden></span></a>` : ''}
        ${A.can('bookings.create') ? `<a class="btn pri" href="#/new">${A.ic.plus}<span>New booking</span></a>` : ''}
        <span class="save-st" id="saveSt"><i></i><span>Saved</span><button type="button" class="reload-btn" id="reloadBtn" title="Refresh: get the latest bookings and changes" aria-label="Refresh"><svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 11a8 8 0 1 0-2.3 5.7"/><path d="M20 4v7h-7"/></svg></button></span>
        <div class="me"><button class="me-btn" id="meBtn"><i${A.userPhoto(S.user) ? ` style="background-image:url(${A.userPhoto(S.user)});background-size:cover;color:transparent"` : ''}>${A.initials(S.user.name)}</i><b>${esc(S.user.name.split(' ')[0])}</b></button>
          <div class="me-menu" id="meMenu" hidden><a href="#/settings/users">Users & password</a><a href="#/settings/data">Backup & data</a>${S.mode === 'demo' ? '<button id="resetDemo">Reset the demo data</button>' : ''}<button id="signOut">Sign out</button></div></div>
      </header><main class="view" id="view"></main></div>
      <nav class="tabbar" aria-label="Main"><button id="tbMenu" type="button">${A.ic.menu}<span>Menu</span></button>${[...(A.isOwner() ? [['dashboard', 'Dashboard', 'dash']] : []), ...(A.can('view.today') ? [['today', 'Day View', 'today'], ...(A.myStaff() ? [['staffday/' + A.myStaff(), 'My Day', 'me']] : [['todo', 'To do', 'list']])] : A.myStaff() ? [['staffday/' + A.myStaff(), 'My Day', 'me']] : []), ...(A.can('view.calendar') ? [['calendar', 'Calendar', 'cal']] : []), ...(A.can('view.bookings') ? [['bookings', 'Bookings', 'list']] : [])].slice(0, 4).map(([r, t, ic]) => `<a href="#/${r}" data-r="${r.split('/')[0]}">${A.ic[ic]}<span>${t}</span>${r === 'todo' ? '<i class="tb-cnt" data-cnt="todo2" hidden></i>' : ''}</a>`).join('')}</nav></div>`;
    // desktop: the menu button hides or shows the side menu (remembered); phones: it opens the menu as before (user 2026-11-27)
    try { if (localStorage.getItem('yc-side-off') === '1') document.body.classList.add('side-off'); } catch (e) {}
    $('#burger').onclick = e => { if (innerWidth > 980) { e.stopPropagation(); const off = document.body.classList.toggle('side-off'); try { localStorage.setItem('yc-side-off', off ? '1' : '0'); } catch (x) {} $('#burger').title = off ? 'Show the menu' : 'Hide the menu'; $('#burger').setAttribute('aria-label', $('#burger').title); } else document.body.classList.toggle('nav-open'); };
    $('#burger').title = innerWidth > 980 ? (document.body.classList.contains('side-off') ? 'Show the menu' : 'Hide the menu') : 'Menu';
    $('#tbMenu').onclick = e => { e.stopPropagation(); document.body.classList.toggle('nav-open'); };
    $('#side').addEventListener('click', e => { if (e.target.closest('a')) document.body.classList.remove('nav-open'); });
    document.addEventListener('click', e => { if (document.body.classList.contains('nav-open') && !e.target.closest('#side') && !e.target.closest('#burger') && !e.target.closest('#tbMenu')) document.body.classList.remove('nav-open'); });
    $('#meBtn').onclick = e => { e.stopPropagation(); $('#meMenu').hidden = !$('#meMenu').hidden; };
    document.addEventListener('click', () => { const m = $('#meMenu'); if (m) m.hidden = true; });
    $('#signOut').onclick = async () => { await St.saveNow(); St.signOut(); };
    const ld = $('#leaveDemo'); if (ld) ld.onclick = () => { sessionStorage.removeItem('yc-admin-sess'); location.href = location.pathname; };
    const bm = $('#backMgr'); if (bm) bm.onclick = () => { S.user = S.realUser; delete S.realUser; A.reshell(); location.hash = '#/today'; };
    if (!A.can('view.bookings')) $('.search').style.visibility = 'hidden';
    const rd = $('#resetDemo'); if (rd) rd.onclick = async () => { if (await A.confirm('Reset the demo?', 'This replaces everything in the demo with fresh sample data.', 'Reset')) { localStorage.removeItem(St.DEMO_KEY); await St.startDemo(true); route(); A.toast('Demo reset'); } };
    St.onChange(k => { if (k === 'status') saveSt(); });
    const rb = $('#reloadBtn'); if (rb) rb.onclick = async () => { if (rb.classList.contains('spin')) return; rb.classList.add('spin');
      try { await St.reload(); A.refresh(); saveSt(); A.toast('Up to date'); } catch (e) { A.toast('Couldn’t refresh: ' + e.message); } finally { rb.classList.remove('spin'); } };
    search();
    addEventListener('beforeunload', e => { if (St.S.status === 'unsaved' || St.S.status === 'saving') { St.saveNow(); e.preventDefault(); e.returnValue = ''; } });
  }
  const hm = d => new Date(d).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
  function saveSt() {
    const el = $('#saveSt'); if (!el) return; const s = St.S.status;
    el.className = 'save-st ' + s;
    $('span', el).textContent = s === 'saving' ? 'Saving…' : s === 'unsaved' ? 'Saving…' : s === 'error' ? 'Not saved: ' + St.S.lastError.slice(0, 60) : St.S.mode === 'demo' ? 'Demo only, not saved' : St.S.lastSaved && St.S.lastSaved >= (St.S.loadedAt || 0) ? `Saved ${hm(St.S.lastSaved)}` : `Up to date · ${hm(St.S.loadedAt || new Date())}`;
    el.title = St.S.lastError || '';
  }
  function counts() {
    const DB = A.DB(), t = today();
    const pend = DB.bookings.filter(b => b.status === 'pending' && b.date >= t).length;
    const wl = DB.waitlist.filter(w => w.status === 'waiting' && w.date >= t).length;
    const c1 = $('[data-cnt=bookings]'), c2 = $('[data-cnt=waitlist]'), c3 = $('[data-cnt=todo]');
    { const cs = $('[data-cnt=support]'); if (cs && A.ticketsNeedingReply) { const n = A.ticketsNeedingReply().length; cs.hidden = !n; cs.textContent = n; cs.classList.add('hot'); cs.title = n + ' message' + (n === 1 ? '' : 's') + ' need a reply'; } }
    if (c3 && A.todoCount) { const n = A.todoCount(); c3.hidden = !n; c3.textContent = n; c3.title = n + ' to do'; const c4 = $('[data-cnt=todo2]'); if (c4) { c4.hidden = !n; c4.textContent = n; } }
    if (c1) { c1.hidden = !pend; c1.textContent = pend; c1.title = pend + ' waiting for payment'; }
    if (c2) { c2.hidden = !wl; c2.textContent = wl; }
    { const cc = $('[data-cnt=consults]'); if (cc && A.consultsToDo) { const n = A.consultsToDo(); cc.hidden = !n; cc.textContent = n; cc.title = n + ' consultation form' + (n === 1 ? '' : 's') + ' still to do today' + (A.myStaff() ? ' for your guests' : ''); } }
  }
  // ---------- search ----------
  function search() {
    const q = $('#q'), res = $('#qres'); let sel = 0, hits = [];
    const run = () => {
      const s = q.value.trim().toLowerCase(); if (s.length < 2) { res.hidden = true; return; }
      const DB = A.DB();
      hits = DB.bookings.filter(b => [b.ref, A.cust(b), b.customer && b.customer.email, b.customer && b.customer.phone, A.pname(b.product)].join(' ').toLowerCase().includes(s))
        .sort((a, b) => Math.abs(E.between(today(), a.date)) - Math.abs(E.between(today(), b.date))).slice(0, 8).map(b => ({ href: '#/booking/' + b.id, html: `<span><b>${esc(A.cust(b))}</b> · ${esc(A.pname(b.product))}<br><span class="small muted">${b.ref} · ${fdy(b.date)}</span></span>${A.statusBadge(b)}` }));
      const cs = Object.values(A.customers()).filter(c => (c.name + ' ' + c.email + ' ' + (c.phone || '')).toLowerCase().includes(s)).slice(0, 4).map(c => ({ href: '#/customer/' + encodeURIComponent(c.email), html: `<span><b>${esc(c.name)}</b><br><span class="small muted">${esc(c.email)} · ${c.visits} visit${c.visits === 1 ? '' : 's'}</span></span><span class="badge">Guest</span>` }));
      const vs = DB.vouchers.filter(v => v.code.toLowerCase().includes(s)).slice(0, 3).map(v => ({ href: '#/vouchers', html: `<span><b>${v.code}</b><br><span class="small muted">${esc(v.name)} · ${gbp(v.balance)} left</span></span><span class="badge">Voucher</span>` }));
      hits = [...hits, ...cs, ...vs]; sel = 0;
      res.innerHTML = hits.length ? hits.map((h, i) => `<a href="${h.href}" class="${i === 0 ? 'on' : ''}">${h.html}</a>`).join('') : '<div class="empty" style="padding:16px">Nothing found</div>';
      res.hidden = false;
    };
    q.oninput = run;
    q.onkeydown = e => {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); sel = Math.max(0, Math.min(hits.length - 1, sel + (e.key === 'ArrowDown' ? 1 : -1))); $$('a', res).forEach((a, i) => a.classList.toggle('on', i === sel)); }
      if (e.key === 'Enter' && hits[sel]) { location.hash = hits[sel].href; q.value = ''; res.hidden = true; q.blur(); }
      if (e.key === 'Escape') { res.hidden = true; q.blur(); }
    };
    res.onclick = () => { q.value = ''; res.hidden = true; };
    document.addEventListener('click', e => { if (!e.target.closest('.search')) res.hidden = true; });
    document.addEventListener('keydown', e => { if (e.key === '/' && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) { e.preventDefault(); q.focus(); } });
  }

  // ---------- shared bits ----------
  A.statusBadge = b => {
    if (b.status === 'cancelled') return '<span class="badge bad bdot">Cancelled</span>';
    if (b.status === 'enquiry') return '<span class="badge info bdot">Enquiry</span>';
    if (b.noShow) return '<span class="badge bad bdot">No-show</span>';
    if (b.status === 'pending') return '<span class="badge warn bdot">Awaiting payment</span>';
    const q = b.quote || {}, paid = E.paid(b);
    if (paid + 0.009 < (q.total || 0)) return paid > 0 ? '<span class="badge info bdot">Deposit paid</span>' : '<span class="badge warn bdot">Unpaid</span>';
    return '<span class="badge ok bdot">Paid</span>';
  };
  A.whenText = b => {
    const cfg = A.cfg(), p = cfg.products[b.product] || {};
    if (p.kind === 'session' || p.kind === 'private') { const s = E.session(cfg, b.sessionId); return `${fdy(b.date)}${s ? ` · ${s.name} ${s.start}–${s.end}` : ''}`; }
    if (p.kind === 'treat') { const st = (b.items || []).map(i => i.start).sort()[0]; return `${fdy(b.date)}${st ? ' · from ' + st : b.part ? ' · ' + b.part : ''}`; }
    return `${fdy(b.date)} → ${fd(E.addD(b.date, b.nights || 0))} · ${b.nights} night${b.nights === 1 ? '' : 's'}`;
  };
  A.prodDot = k => `<span class="dot" style="background:${PCOL[k] || '#999'}"></span>`;
  // customers, built from bookings + saved notes
  A.customers = () => {
    const DB = A.DB(), out = {};
    for (const b of DB.bookings) {
      if (!b.customer || !b.customer.email) continue;
      const k = b.customer.email.toLowerCase(), c = out[k] = out[k] || { email: k, name: '', first: '', last: '', phone: '', visits: 0, spend: 0, last: '', firstVisit: '', bookings: [] };
      c.first = b.customer.first; c.last = b.customer.last; c.name = A.cust(b); c.phone = b.customer.phone || c.phone;
      c.bookings.push(b);
      if (E.live(b)) { c.visits++; c.spend += E.paid(b); if (b.date > (c.lastVisit || '')) c.lastVisit = b.date; if (!c.firstVisit || b.date < c.firstVisit) c.firstVisit = b.date; }
    }
    for (const [k0, v] of Object.entries(DB.customers || {})) { const k = k0.toLowerCase();
      if (!out[k] && v.name && A.validEmail(k)) out[k] = { email: k, name: v.name, first: v.first || v.name.split(' ')[0], last: v.last || v.name.split(' ').slice(1).join(' '), phone: v.phone || '', visits: 0, spend: 0, lastVisit: '', firstVisit: '', bookings: [], source: v.source || '' };
      if (out[k]) Object.assign(out[k], { marketing: v.marketing, notes: v.notes, tags: v.tags || [] }); }
    return out;
  };

  // ---------- routing ----------
  let current = '';
  const TRAIL = 'yc-admin-trail';
  let trail = (() => { try { return JSON.parse(sessionStorage.getItem(TRAIL) || '[]'); } catch (e) { return []; } })(), lastHash = null, lastTitle = '', fromMenu = false;
  document.addEventListener('click', e => { if (e.target.closest('.nav a, .tabbar a')) fromMenu = true; }, true);
  // one "page" for the Back bar: moving between dates, or the Calendars tabs, isn't a new page (user 2026-11-27)
  const SAMEPAGE = { today: 'today', ahead: 'today', calendar: 'calendars', roomcal: 'calendars', troomcal: 'calendars', day: 'calendars', rota: 'rota', timeline: 'timeline', reports: 'reports' };
  const pageKey = x => { const path = (x || '').split('?')[0], n = path.replace(/^#\/?/, '').split('/')[0] || 'today'; return SAMEPAGE[n] ? 'g:' + SAMEPAGE[n] : n === 'staffday' ? path.split('/').slice(0, 3).join('/') : path; };
  function step(cur){
    if (fromMenu) { trail = []; fromMenu = false; }
    else if (lastHash && pageKey(lastHash) !== pageKey(cur)) {
      const i = trail.findIndex(t => t.h === cur);
      if (i >= 0) trail = trail.slice(0, i);   // went back (link or browser)
      else trail.push({ h: lastHash, t: lastTitle });
      trail = trail.slice(-12);
    }
    try { sessionStorage.setItem(TRAIL, JSON.stringify(trail)); } catch (e) {}
  }
  // ---------- unsaved changes ----------
  const isSaveBtn = b => b && b.tagName === 'BUTTON' && !b.closest('.ov') && (/^save\b/i.test((b.textContent || '').trim()) || /save$/i.test(b.id || '')) && !/^(saveEnd)$/.test(b.id || '');
  const saveBtnFor = t => { const v = $('#view'); if (!v || !v.contains(t)) return null; const card = t.closest('.card');
    const inCard = card ? [...card.querySelectorAll('button')].filter(isSaveBtn) : []; if (inCard.length) return inCard[0];
    const all = [...v.querySelectorAll('button')].filter(isSaveBtn); return all.length === 1 ? all[0] : null; };
  const selOf = b => b.id ? '#' + b.id : null;
  const mark = e => { const t = e.target; if (!t || !t.closest || t.closest('.ov') || isSaveBtn(t)) return; if (t.closest('button') && !t.closest('.chips[data-k]')) return;   // only chips that are form fields
    if (!t.closest('[data-k]')) return;   // only real form fields count as changes: not section menus, search boxes or filters (user 2026-11-30)
    const b = saveBtnFor(t); if (b) A.unsaved = { hash: location.hash, sel: selOf(b), text: (b.textContent || '').trim() }; };
  document.addEventListener('input', mark, true); document.addEventListener('change', mark, true);
  document.addEventListener('click', e => { if (e.target.closest && e.target.closest('.chip')) mark(e); }, true);
  A.isUnsaved = () => !!(A.unsaved && A.unsaved.hash === current0()) || !!(A.pageDirty && A.pageDirty());
  const current0 = () => '#/' + (current || '');
  addEventListener('beforeunload', e => { if (A.isUnsaved()) { e.preventDefault(); e.returnValue = ''; } });
  let asking = false;
  const askLeave = async to => {
    asking = true;
    const r = await A.modal({ title: 'Save your changes?', body: '<p>You’ve made changes on this page that aren’t saved yet.</p>', ok: 'Save', cancel: 'Stay on this page',
      foot: '<button class="btn ghost danger" data-discard>Discard changes</button>', onOpen: (m, close) => { $('[data-discard]', m.parentElement || m).onclick = () => close('discard'); } });
    asking = false;
    if (r === 'discard') { A.unsaved = null; if (A.pageDiscard) A.pageDiscard(); A.pageDirty = null; location.hash = to; return; }
    if (!r) return;
    // save with the page's own Save button, then go once it has saved
    const u = A.unsaved, pd = A.pageDirty && A.pageDirty(), sel = (typeof pd === 'string' && pd) || (u && u.sel);
    const btn = (sel && $(sel)) || [...$$('#view button')].find(b => isSaveBtn(b) && (!u || (b.textContent || '').trim() === u.text));
    if (!btn) { A.toast('Couldn’t find the Save button: please save, then leave'); return; }
    btn.click();
    for (let i = 0; i < 15 && A.isUnsaved(); i++) await new Promise(res => setTimeout(res, 100));
    if (A.isUnsaved()) { A.toast('Not saved yet: check the page for anything missing'); return; }
    A.pageDirty = null; location.hash = to; };
  async function route() {
    // leaving a page with unsaved changes: put the address back and ask first
    if (current != null && ('#/' + current) !== location.hash && A.isUnsaved() && location.hash.replace(/^#\/?/, '') !== current) {
      const to = location.hash; history.replaceState(null, '', '#/' + current); if (!asking) askLeave(to); return; }
    if (current != null && ('#/' + current) !== location.hash) { A.unsaved = null; A.pageDirty = null; A.pageDiscard = null; }
    step(location.hash);
    let h = location.hash.replace(/^#\/?/, '') || A.homeRoute();
    if (!A.canRoute(h.split('?')[0].split('/')[0])) h = A.homeRoute();
    const [name, ...rest] = h.split('?')[0].split('/');   // ?query stays in location.hash for the view to read
    const v = A.views[name] || A.views.today;
    // colours for booking types added later: the next validated palette slot
    const SLOTS = ['#2a78d6', '#eb6834', '#1baf7a', '#eda100', '#e87ba4', '#008300', '#6250d6', '#e34948'];
    Object.keys(A.cfg().products).forEach((k, i) => { if (!PCOL[k]) PCOL[k] = SLOTS[i % SLOTS.length]; });
    const alias = { ahead: 'today', roomcal: 'calendar', troomcal: 'calendar', day: 'calendar', booking: 'bookings', edit: 'bookings', customer: 'customers', campaign: 'marketing', consultform: 'settings' }, nm = alias[name] || name;
    $$('.tabbar a').forEach(a => a.classList.toggle('on', a.dataset.r === name || a.dataset.r === nm));
    $$('.nav a').forEach(a => a.classList.toggle('on', a.dataset.r === name || a.dataset.r === nm || (name === 'customer' && a.dataset.r === 'customers') || (name === 'edit' && a.dataset.r === 'bookings')));
    const el = $('#view');
    const same = current === h; current = h;
    try {
      const out = v(...rest.map(decodeURIComponent));
      // Back bar (user 2026-11-27): only on detail pages, always there on them, never on the main menu pages.
      // It goes to the page you came from, or to the matching list if you came straight in.
      const DETAIL = { booking: ['#/bookings', 'Bookings'], edit: ['#/bookings', 'Bookings'], new: ['#/bookings', 'Bookings'], customer: ['#/customers', 'Customers'], ticket: ['#/support', 'Support'], staffday: ['#/rota', 'Rota'], campaign: ['#/marketing', 'Email guests'] };
      const isDetail = DETAIL[name] && !(name === 'staffday' && (A.isTher() || (A.myStaff() && (rest[0] || A.myStaff()) === A.myStaff())));   // your own day (My day) is a menu page
      const prev = isDetail && trail.length && pageKey(trail[trail.length - 1].h) !== pageKey(location.hash) ? trail[trail.length - 1] : null;
      const back = isDetail ? `<a class="backbar" href="${esc(prev ? prev.h : DETAIL[name][0])}">${A.ic.left}<span>Back to ${esc(prev ? prev.t : DETAIL[name][1])}</span></a>` : '';
      const bar = A.mailTestBar ? A.mailTestBar() : '';
      if (out && typeof out === 'object' && 'html' in out) { el.innerHTML = bar + back + out.html; if (out.wire) await out.wire(el); }
      else el.innerHTML = bar + back + out;
      if (A.paginateTables) A.paginateTables(el, h);
      A.applyPerms(el);
    } catch (err) { console.error(err); el.innerHTML = `<div class="note bad">Something went wrong showing this page: ${esc(err.message)}</div>`; }
    if (!same) scrollTo(0, 0);
    counts();
    document.title = (($('.vh h1', el) || {}).textContent || 'Home') + ' · York Cottage Spa Management System';
    // a main page is named as in the menu ("Back to Today"), anything else by its heading ("Back to Olivia Barker")
    { const on = $('.nav a.on'); lastHash = location.hash; lastTitle = ((on && on.dataset.r === name ? (on.querySelector('span') || {}).textContent : ($('.vh h1', el) || {}).textContent) || 'the last page').trim().slice(0, 40); }
  }
  A.route = route; A.refresh = () => { const y = scrollY; route(); scrollTo(0, y); };
  addEventListener('hashchange', route);
  // Back goes to the previous page, not the previous day (user 2026-11-27): moving between days, weeks or months of the same
  // view replaces the history entry instead of adding one. A.goDay(hash) does the same for date pickers and dropdowns.
  const BROWSE = new Set(['today', 'calendars', 'staffday', 'rota', 'timeline', 'reports']);
  const routeName = h => { const n = (String(h || '').replace(/^#\/?/, '').split(/[/?]/)[0]) || 'today'; return SAMEPAGE[n] || n; };
  A.goDay = h => { if (BROWSE.has(routeName(h)) && routeName(h) === routeName(location.hash)) location.replace(h); else location.hash = h; };
  document.addEventListener('click', e => {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey) return;
    const a = e.target.closest('a[href^="#/"]'); if (!a || a.target) return;
    const h = a.getAttribute('href'); if (h === location.hash) return;
    if (BROWSE.has(routeName(h)) && routeName(h) === routeName(location.hash)) { e.preventDefault(); location.replace(h); }
  }, true);

  A.lotus = (cls = '') => `<svg class="lotus ${cls}" viewBox="0 0 760 500" fill="none" stroke="currentColor" stroke-width="24" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true" focusable="false"><path d="M160 190 L160 45 C215 62 268 92 305 132"/><path d="M600 190 L600 45 C545 62 492 92 455 132"/><path d="M380 25 C455 115 515 215 515 325 C515 415 455 470 380 485 C305 470 245 415 245 325 C245 215 305 115 380 25 Z"/><path d="M10 180 C150 172 290 212 345 300 C368 337 380 360 380 385 L380 488 C235 488 125 455 82 382 C52 330 27 258 10 180 Z"/><path d="M750 180 C610 172 470 212 415 300 C392 337 380 360 380 385 L380 488 C525 488 635 455 678 382 C708 330 733 258 750 180 Z"/></svg>`;
  // ---------- sign-in screens ----------
  function authScreen(kind, msg) {
    const vaultMissing = kind === 'setup';
    document.body.innerHTML = `<div class="auth"><div class="auth-pic">${A.lotus('auth-lotus')}<div class="eyebrow" style="color:#f3c6ad">York Cottage Spa</div><h1>Management System</h1><p>Bookings, therapists, rooms, treatments, prices and reports in one place.</p></div>
      <div class="auth-box"><div class="auth-card">
      ${vaultMissing ? `<div class="eyebrow">First set-up</div><h2>Create the owner login</h2><p class="lead">This connects the portal to its private data store on GitHub and makes you the owner. You only do this once. It starts with York Cottage’s settings already in place (sessions, prices, rooms, treatments, two therapists), and no sample bookings.</p>
        <ol class="steps-list"><li>On GitHub, create a fine-grained access key with access to <b>${St.CONF.adminRepo}</b>, <b>${St.CONF.dataRepo}</b> and <b>${St.CONF.liveRepo}</b>, with <b>Contents: Read and write</b>.</li><li>Paste it below with your name, email and a strong password.</li><li>The key is saved only in encrypted form, unlocked by your password.</li></ol>
        <form id="setupF">${A.f.text('name', 'Your name', '', { ac: 'name' })}<div style="height:10px"></div>${A.f.text('email', 'Email', '', { type: 'email', ac: 'username' })}<div style="height:10px"></div>${A.f.text('pass', 'Password', '', { type: 'password', ac: 'new-password' })}<div style="height:10px"></div>${A.f.text('token', 'GitHub access key', '', { type: 'password', ac: 'off' })}
        <div class="auth-msg" id="am"></div><button class="btn pri" type="submit">Set up the portal</button></form>`
      : `<div class="eyebrow">Welcome back</div><h2>Sign in</h2><p class="lead">For York Cottage staff only.</p>
        <form id="loginF"><div class="fld" style="margin-bottom:12px"><label for="le">Email</label><input class="inp" id="le" type="email" autocomplete="username" required></div>
        <div class="fld" style="margin-bottom:12px"><label for="lp">Password</label><input class="inp" id="lp" type="password" autocomplete="current-password" required></div>
        <label class="chk" style="margin-bottom:6px"><input type="checkbox" id="lk"> <span>Keep me signed in on this device for 30 days</span></label>
        <div class="auth-msg" id="am">${esc(msg || '')}</div><button class="btn pri" type="submit">Sign in</button>
        <button class="btn" type="button" id="bioB" hidden style="width:100%;justify-content:center;margin-top:10px">${A.ic.lock || ''} Sign in with fingerprint or face</button>
        <p class="small" style="margin-top:14px"><a href="#" id="forgotL">Forgot your password?</a></p></form>
        <form id="resetF" hidden><p class="small muted" style="margin-bottom:12px">Ask an owner for a reset code (Settings → Users → Reset password). Codes last 48 hours and work once.</p>
          <div class="fld" style="margin-bottom:12px"><label for="re">Email</label><input class="inp" id="re" type="email" autocomplete="username" required></div>
          <div class="fld" style="margin-bottom:12px"><label for="rc">Reset code</label><input class="inp" id="rc" autocomplete="one-time-code" placeholder="XXXX-XXXX-XXXX-XXXX" required></div>
          <div class="fld" style="margin-bottom:12px"><label for="rp">New password</label><input class="inp" id="rp" type="password" autocomplete="new-password" required></div>
          <label class="chk" style="margin-bottom:6px"><input type="checkbox" id="rk"> <span>Keep me signed in on this device for 30 days</span></label>
          <div class="auth-msg" id="rm"></div><button class="btn pri" type="submit">Set new password and sign in</button>
          <p class="small" style="margin-top:14px"><a href="#" id="backL">Back to sign in</a></p></form>`}
      ${!vaultMissing && !/[?&]demo\b/.test(location.search) ? '' : `<div class="or">or</div><button class="btn" id="demoB" style="width:100%;justify-content:center">Explore the offline demo</button>
      <p class="small muted" style="margin-top:14px">The offline demo uses made-up guests and keeps everything in this browser only. Nothing is saved to York Cottage’s data.</p>`}
      </div></div></div>`;
    const db = $('#demoB'); if (db) db.onclick = async () => { await St.startDemo(); boot2(); };
    const lf = $('#loginF');
    if (lf) lf.onsubmit = async e => {
      e.preventDefault(); const am = $('#am'), btn = $('button[type=submit]', lf);
      const L = JSON.parse(localStorage.getItem('yc-admin-lock') || '{"n":0,"until":0}');
      if (L.until > Date.now()) { am.textContent = `Too many tries. Try again in ${Math.ceil((L.until - Date.now()) / 60000)} minutes.`; return; }
      btn.disabled = true; btn.textContent = 'Signing in…'; am.textContent = '';
      if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); scrollTo(0, 0);   // close the iPhone keyboard first (user 2026-11-27)
      const ov = document.createElement('div'), t0 = Date.now(); ov.innerHTML = A.loader('Signing you in…', true); document.body.append(ov);
      try { await St.signIn($('#le').value, $('#lp').value, $('#lk').checked); localStorage.removeItem('yc-admin-lock'); await settle(t0, St.S.user && St.S.user.name); boot2(); }
      catch (err) { L.n++; if (L.n >= 5) { L.until = Date.now() + 15 * 60000; L.n = 0; } localStorage.setItem('yc-admin-lock', JSON.stringify(L)); ov.remove(); am.textContent = err.message; btn.disabled = false; btn.textContent = 'Sign in'; }
    };
    // fingerprint / face sign-in, shown when this device has it set up (user 2026-11-28)
    const SecM = window.YCSecurity, bioB = $('#bioB');
    if (bioB && SecM && SecM.hints().some(h => h.rp === SecM.rpId())) SecM.bioAvailable().then(ok => { if (ok) bioB.hidden = false; });
    if (bioB) bioB.onclick = async () => { const am = $('#am'); am.textContent = ''; const ov = document.createElement('div'), t0 = Date.now();
      try { const go = St.bioSignIn($('#lk').checked); ov.innerHTML = A.loader('Signing you in…', true); document.body.append(ov); await go; await settle(t0, St.S.user && St.S.user.name); boot2(); }
      catch (err) { ov.remove(); am.textContent = /NotAllowed|AbortError|cancel/i.test(err.name + err.message) ? 'Fingerprint sign-in was cancelled.' : err.message; } };
    // forgotten password: a reset code from an owner
    const rf = $('#resetF'), fl = $('#forgotL'), bl = $('#backL');
    if (fl) fl.onclick = e => { e.preventDefault(); lf.hidden = true; rf.hidden = false; $('#re').value = $('#le').value; if (SecM) SecM.meter($('#rp'), () => ({ email: $('#re').value })); $('#rc').focus(); };
    if (bl) bl.onclick = e => { e.preventDefault(); rf.hidden = true; lf.hidden = false; };
    if (rf) rf.onsubmit = async e => { e.preventDefault(); const rm = $('#rm'), btn = $('button[type=submit]', rf);
      const L = JSON.parse(localStorage.getItem('yc-admin-lock') || '{"n":0,"until":0}');
      if (L.until > Date.now()) { rm.textContent = `Too many tries. Try again in ${Math.ceil((L.until - Date.now()) / 60000)} minutes.`; return; }
      btn.disabled = true; rm.textContent = 'Checking…';
      try { await St.resetUse($('#re').value, $('#rc').value, $('#rp').value, $('#rk').checked); localStorage.removeItem('yc-admin-lock'); boot2(); A.toast('Password changed. You’re signed in.'); }
      catch (err) { if (!/characters|common|name|email|Mix|repeat|runs|space/i.test(err.message)) { L.n++; if (L.n >= 5) { L.until = Date.now() + 15 * 60000; L.n = 0; } localStorage.setItem('yc-admin-lock', JSON.stringify(L)); } rm.textContent = err.message; btn.disabled = false; } };
    const sf = $('#setupF');
    if (sf && SecM) SecM.meter($('[data-k=pass]', sf), () => ({ email: (A.read(sf) || {}).email, name: (A.read(sf) || {}).name }));
    if (sf) sf.onsubmit = async e => {
      e.preventDefault(); const v = A.read(sf), am = $('#am');
      if (!v.name || !A.validEmail(v.email)) { am.textContent = 'Please enter your name and email'; return; }
      { const why = window.YCSecurity ? window.YCSecurity.passwordProblem(v.pass, { email: v.email, name: v.name }) : ''; if (why) { am.textContent = why; return; } }
      if (!v.token) { am.textContent = 'Paste the GitHub access key'; return; }
      am.textContent = 'Checking the key…';
      try { await St.setup(v); boot2(); } catch (err) { am.textContent = err.message; }
    };
  }
  function boot2() { shell(); route(); saveSt(); }
  // the loading screen: the lotus draws itself, then breathes (user 2026-11-27)
  const LOTUS = ['M160 190 L160 45 C215 62 268 92 305 132','M600 190 L600 45 C545 62 492 92 455 132','M380 25 C455 115 515 215 515 325 C515 415 455 470 380 485 C305 470 245 415 245 325 C245 215 305 115 380 25 Z','M10 180 C150 172 290 212 345 300 C368 337 380 360 380 385 L380 488 C235 488 125 455 82 382 C52 330 27 258 10 180 Z','M750 180 C610 172 470 212 415 300 C392 337 380 360 380 385 L380 488 C525 488 635 455 678 382 C708 330 733 258 750 180 Z'];
  const ORDER = [2, 3, 4, 0, 1];
  A.loader = (msg, overlay) => `<div class="yc-load${overlay ? ' over' : ''}" role="status" aria-live="polite"><div class="yl-mark"><span class="yl-ring"></span><svg viewBox="-20 -20 800 540" fill="none" stroke="currentColor" stroke-width="22" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">${LOTUS.map((d, i) => `<path pathLength="1" d="${d}" style="--d:${ORDER.indexOf(i) * .22}s"/>`).join('')}</svg></div><b>York Cottage</b><small>${msg || 'Loading…'}</small></div>`;
  // keep the loading screen up long enough to read, and greet the person by name (user 2026-11-27)
  const LOAD_MIN = 2400, nap = ms => new Promise(r => setTimeout(r, ms));
  const greet = name => { const b = document.querySelector('.yc-load b'); const f = String(name || '').trim().split(/\s+/)[0]; if (b && f && !/^demo$/i.test(f)) { b.textContent = `Welcome, ${f}`; return true; } return false; };
  async function settle(t0, name) { const fresh = name && !(document.querySelector('.yc-load b') || {}).textContent.startsWith('Welcome') && greet(name); await nap(Math.max(LOAD_MIN - (Date.now() - t0), fresh ? 1400 : 0)); }
  async function boot() {
    const t0 = Date.now();
    // sign-in encryption only works on a secure (https) page (user 2026-11-27)
    if (!window.isSecureContext || !(window.crypto && crypto.subtle)) {
      if (location.protocol === 'http:' && location.hostname !== 'localhost') { try { const r = await fetch('https://' + location.host + '/index.html', { method: 'HEAD', mode: 'no-cors' }); location.replace('https://' + location.host + location.pathname + location.hash); return; } catch (e) {} }
      document.body.innerHTML = A.loader('Not secure yet', false).replace('Not secure yet', 'The secure address is still being set up. Please try again in a little while.');
      return;
    }
    document.body.innerHTML = A.loader('Loading…');
    St.sessName().then(greet);
    try { if (await St.resume()) { await settle(t0, St.S.user && St.S.user.name); return boot2(); } } catch (e) { console.error(e); }
    const v = await St.getVault();
    authScreen(v ? 'login' : 'setup');
  }
  A.boot = boot;
  document.addEventListener('gesturestart', e => e.preventDefault(), { passive: false });
  document.addEventListener('gesturechange', e => e.preventDefault(), { passive: false });
  document.addEventListener('touchmove', e => { if (e.touches && e.touches.length > 1) e.preventDefault(); }, { passive: false });
  let lastTouch = 0; document.addEventListener('touchend', e => { const t = Date.now(); if (t - lastTouch < 300 && !e.target.closest('input,select,textarea')) e.preventDefault(); lastTouch = t; }, { passive: false });
})();
