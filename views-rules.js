// Rules: every rule and setting the booking system follows, in plain English, with a link to where each is changed
// (user, 2026-11-27). Read-only: it's worked out from the live settings, so it's always up to date.
(function () {
  const A = window.YCA, E = window.YCEngine, V = A.views;
  const { esc } = A;
  const DAY = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'], ORDER = [1, 2, 3, 4, 5, 6, 0];
  const SH = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const gbp = n => '£' + (Math.round(n * 100) / 100).toLocaleString('en-GB');
  const mins = m => m >= 60 ? (m % 60 ? `${Math.floor(m / 60)} h ${m % 60} min` : `${m / 60} hour${m === 60 ? '' : 's'}`) : `${m} min`;
  const days = list => { const l = ORDER.filter(d => (list || []).includes(d)); if (!l.length) return 'no days'; if (l.length === 7) return 'every day';
    const runs = []; let a = null, p = null; for (const d of l) { const i = ORDER.indexOf(d); if (a != null && i === ORDER.indexOf(p) + 1) p = d; else { if (a != null) runs.push([a, p]); a = p = d; } } runs.push([a, p]);
    return runs.map(([x, y]) => x === y ? SH[x] : ORDER.indexOf(y) - ORDER.indexOf(x) === 1 ? SH[x] + ', ' + SH[y] : SH[x] + '–' + SH[y]).join(', '); };
  const link = (href, t = 'Change') => `<a class="rl-go" href="${href}">${t} →</a>`;
  const card = (id, title, intro, rows, href) => `<section class="card rl-card" id="rl-${id}"><div class="card-h"><h3>${title}</h3>${href ? link(href) : ''}</div>${intro ? `<p class="muted rl-intro">${intro}</p>` : ''}<ul class="rl-list">${rows.filter(Boolean).map(r => `<li>${r}</li>`).join('')}</ul></section>`;
  const grid = (head, rows) => `<div class="rl-tbl-wrap"><table class="tbl rl-tbl"><thead><tr>${head.map(h => `<th>${h}</th>`).join('')}</tr></thead><tbody>${rows.map(r => `<tr>${r.map(c => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;

  V.rules = () => {
    const cfg = A.cfg(), r = cfg.rules || {}, br = E.breakRules(cfg, null), tt = cfg.treatTimes || {}, th = cfg.treatHours || {};
    const prods = Object.entries(cfg.products).filter(([, p]) => p.active !== false);
    const tr = id => (cfg.treatments.find(t => t.id === id) || {}).name || id;
    const out = [];
    // the days a session is really open: its own days, less the ones kept for whole-house weekends
    const toM = x => +x.slice(0, 2) * 60 + +x.slice(3), sesDays = s => (s.days || [0, 1, 2, 3, 4, 5, 6]).filter(d => { const hr = E.houseReserved(cfg, E.addD('2027-01-03', d)), ch = (cfg.spa || {}).changeover || 0; return !(hr && toM(s.start) < hr[1] + ch && hr[0] < toM(s.end) + ch); });
    const kept = E.houseReservedText(cfg);

    // ---- at a glance ----
    out.push(card('glance', 'The big rules', 'What the booking system always makes sure of, on the website and in the York Cottage Spa Management System.', [
      'A day or session is only offered if <b>every guest’s included treatment</b> can be given a time, after the lunch or food service has been staffed.',
      'An extra treatment is only offered if <b>everyone’s treatments still fit</b> with it.',
      'Guests choose a time for every treatment before they can pay. Changing the date or session clears their treatment choices and times.',
      `Just before paying, the times are checked again and <b>held for ${r.holdMinutes || 30} minutes</b>. If two people pay for the same time at once, only the first gets it; the other is asked to choose again and isn’t charged.`,
      'Treatments are planned at the <b>earliest free time</b>. Guests are put side by side only if that delays them by 30 minutes or less.',
      `Treatments can start on the ${(r.slotStep || 30) === 60 ? 'hour' : (r.slotStep || 30) === 30 ? 'hour and half hour' : `${r.slotStep}-minute marks`}, or <b>back to back</b>, as soon as a therapist and room are free again (to the nearest 5 minutes).`,
      '<b>Treatments only</b> can still be booked while the spa is booked “just for” a group, but never during the hours a whole-house stay has the spa.',
      kept ? `<b>Weekends are kept for the whole house</b>: spa days, Spa Access and treatments only can’t be booked ${esc(kept)}, whether or not the house has sold, so one small booking can’t stop a whole-house weekend.` : '',
      'On a <b>whole-house check-in day</b>, morning sessions and treatments only can still be booked (before the house has the spa); on its <b>check-out day</b>, afternoon and evening sessions and treatments only can. Days in between are the house’s alone. <b>Groups</b> can’t be on any day of a whole-house stay.',
      'No therapist is booked over their hours, breaks, time off, food duty, or daily hands-on limit.'
    ]));

    // ---- opening and treatment hours ----
    out.push(`<section class="card rl-card" id="rl-hours"><div class="card-h"><h3>House and spa hours</h3>${link('#/spa/hours', 'Opening hours')}</div>
      <p class="muted rl-intro">The opening hours are when the house is open to day visitors, with the spa and treatments inside them. Treatments start between the first and last start times and must be finished by the finish time. Treatments only have their own days and times inside those. Guests staying overnight are in the house all night.</p>
      ${grid(['Day', 'House and spa open', 'Treatments start', 'Treatments finished by', 'Treatments only'], ORDER.map(d => { const o = cfg.hours[d], h = th[d], tp = ((cfg.products.treat || {}).dayHours || {})[d], t = { first: '10:00', last: '21:00', ...(tt.default || {}), ...(tt[d] || {}) };
        const tOff = !o || (h && h.on === false);
        return [`<b>${DAY[d]}</b>`, o ? `${o.start}–${o.end}` : '<span class="muted">Closed</span>', !o ? '—' : tOff ? '<span class="rl-off">Off</span>' : `${h && h.from > t.first ? h.from : t.first} to ${t.last}`, tOff ? '—' : h ? h.to : o.end, (() => { if (!o || !cfg.products.treat) return '—'; if (tp && tp.on === false) return '<span class="rl-off">Off</span>'; const hr = E.houseReserved(cfg, E.addD('2027-01-03', d)), T = x => +x.slice(0, 2) * 60 + +x.slice(3); if (hr && hr[0] <= T(o.start) && hr[1] >= T(o.end)) return 'Kept for the house'; const x = hr && hr[0] <= 0 ? `from ${E.HM ? E.HM(hr[1]) : String(Math.floor(hr[1] / 60)).padStart(2, '0') + ':' + String(hr[1] % 60).padStart(2, '0')}` : hr ? `until ${String(Math.floor(hr[0] / 60)).padStart(2, '0')}:${String(hr[0] % 60).padStart(2, '0')}` : ''; return tp ? `${tp.from}–${tp.to}${x ? ', ' + x : ''}` : 'As treatments' + (x ? ', ' + x : ''); })()]; }))}
      <p class="small muted">Stays: ${prods.filter(([, p]) => (p.kind === 'stay' || p.kind === 'house') && (p.times || {}).default).map(([, p]) => `${esc(p.name)} check-in ${esc(p.times.default.checkIn)}, check-out ${esc(p.times.default.checkOut)}`).join('; ')}.</p>
      <p class="rl-links">${link('#/spa/times', 'Treatment hours and treatments only')} ${link('#/spa/closures', 'Closures')}</p>
      ${(cfg.closures || []).length ? `<p class="small muted">${cfg.closures.length} closure${cfg.closures.length > 1 ? 's' : ''} set. A closure can shut the whole house, or just the spa, the bedrooms, treatments or one bedroom.</p>` : ''}</section>`);

    // ---- booking types ----
    const prodRows = prods.map(([k, p]) => {
      const price = p.priceN ? Object.entries(p.priceN).map(([n, v]) => `${gbp(v)} pp for ${n} night${n > 1 ? 's' : ''}`).join(', ') : p.kind === 'treat' ? 'Treatments at their own prices' : p.kind === 'house' ? `${gbp(p.night || 0)} a night${p.nightOther != null ? `, extra nights ${gbp(p.nightOther)}` : ''} (can vary by date)` : p.price ? `${gbp(p.price)} ${p.perPerson === false ? 'per booking' : 'per person'}` : 'Price on request';
      const g = p.kind === 'session' ? `${p.min || 1}–${E.maxGuests(cfg, k)} guests (${E.shareMax(cfg, k)} when sharing the spa)` : `${p.min || 1}–${p.max || '?'} guests${p.minByDay ? ' (' + Object.entries(p.minByDay).map(([d, n]) => `${n}+ on ${DAY[d]}s`).join(', ') + ')' : ''}`;
      const ses = (cfg.sessions || []).filter(s => s.product === k && s.active !== false);
      const when = ses.length ? ses.map(s => `${esc(s.name)} ${s.start}–${s.end} (${days(sesDays(s))})`).join('<br>') : p.nights ? `${p.nights.map(n => n + ' night' + (n > 1 ? 's' : '')).join(' or ')}${p.arriveDays ? '; arrive ' + Object.entries(p.arriveDays).map(([n, ds]) => (p.nights.length > 1 ? n + '-night: ' : '') + days(ds)).join('; ') : ''}` : p.kind === 'house' ? `${p.minN || 2}–${p.maxN || 30} nights` : p.kind === 'treat' ? 'Any start time in treatments-only hours' : '—';
      const inc = E.includedFor(cfg, k); const incTxt = inc.length ? (E.includedPick(cfg, k) === 'all' ? inc.map(t => esc(t.name)).join(' + ') : 'One of: ' + inc.map(t => esc(t.name)).join(', ')) : '—';
      const pay = p.pay ? (p.pay.deposit >= 100 ? 'Paid in full' : `${p.pay.deposit}% deposit`) : '—';
      const rs = ((p.cancel || {}).rules || []).slice().sort((x, y) => y.minDays - x.minDays);
      const keep = x => x.keepDeposit ? 'deposit kept' : !x.keepPct ? 'full refund' : x.keepPct >= 100 ? 'no refund' : `${100 - x.keepPct}% refunded`;
      const canc = p.cancel ? (rs.length === 1 ? keep(rs[0]).replace(/^./, c => c.toUpperCase()) : rs.map((x, i) => `${x.minDays ? `${x.minDays}+ days before` : `under ${rs[i - 1] ? rs[i - 1].minDays : 0} days`}: ${keep(x)}`).join('<br>')) + (p.cancel.moveDays ? `<br><span class="small muted">Can move with ${p.cancel.moveDays}+ days’ notice</span>` : '') : '—';
      return [`<b>${esc(p.name)}</b>${p.online === false ? '<br><span class="small muted">Not bookable online</span>' : ''}`, price, g, when, incTxt, p.food ? 'Yes' : '—', pay, canc];
    });
    out.push(`<section class="card rl-card" id="rl-types"><div class="card-h"><h3>Booking types</h3>${link('#/products')}</div><p class="muted rl-intro">What each booking type includes and its rules. Booking types themselves are set up by Claude; their prices and rules can be changed here.</p>
      ${grid(['Type', 'Price', 'Guests', 'When', 'Included treatment', 'Food', 'Payment', 'Cancelling'], prodRows)}</section>`);

    // ---- treatments and extras ----
    const sell = cfg.treatments.filter(t => t.active !== false && t.sell !== false && !/^inc/.test(t.id));
    { const hp = Object.values(cfg.products).filter(p => p.active !== false && p.pay && +p.pay.damage > 0);
      if (hp.length) out.push(card('hold', 'Damage hold', 'A hold on a card for stays that need one. Nothing is taken unless there’s damage.', hp.flatMap(p => { const y = p.pay, auto = y.holdAuto !== false;
        return [`<b>${esc(p.name)}:</b> ${gbp(+y.damage)} held on a card the guest adds through a link that staff send. It’s never taken from the card they paid with, however they booked (website, Airbnb, Booking.com or any other site).`,
          `The to-do list says to send the link <b>${y.holdSendDays ?? 14} days</b> before arrival, and warns if the guest hasn’t added a card as arrival gets close.`,
          `The hold is placed automatically <b>${y.holdDays ?? 2} days</b> before arrival (a hold lasts about 7 days, so it is renewed if needed). If the card is declined, the to-do list asks staff to send a new link.`,
          `From the day the stay ends, the to-do list asks staff to release the hold, or take what’s needed for damage with a reason. The guest is emailed the amount and the reason, and the rest is released.`,
          auto ? `If nobody acts, it is released automatically <b>${y.releaseHours ?? 48} hours</b> after departure.` : 'It is never released automatically: staff always release it or take for damage.',
          'Damage charges are separate from paying for the stay, so they never change what the guest still owes.']; }), '#/products'));
    }
    out.push(`<section class="card rl-card" id="rl-treat"><div class="card-h"><h3>Treatments and extras</h3>${link('#/treatments')}</div>
      <ul class="rl-list">
        <li>Each guest can add up to <b>${r.maxExtras || 3} extra treatments</b> online.</li>
        ${r.combineIncluded !== false ? `<li>An extra of the <b>same kind</b> as the included treatment (a massage with the included massage) <b>extends it</b> into one longer treatment, up to <b>${E.combineMax(cfg)} minutes</b> in all. One extension per guest.</li>
        <li>An extension that fits whole keeps its own price. One that's cut short to fit costs a flat <b>${gbp(E.extendPrice(cfg))}</b>.</li>` : '<li>Extras are always separate treatments.</li>'}
        <li>Japanese head spa is <b>${r.headSpaOff || 0}% off</b> with a session or stay.</li>
        ${r.blueLight ? `<li>Blue Light Card holders get included treatments of <b>${r.blueLightMin} minutes</b>.</li>` : ''}
      </ul>
      ${grid(['Treatment', 'Length', 'Price', 'Turnover after', 'Rooms', 'Who can do it'], sell.concat(cfg.treatments.filter(t => /^inc/.test(t.id) && t.active !== false)).map(t => [esc(t.name) + (/^inc/.test(t.id) ? ' <span class="small muted">(included)</span>' : ''), mins(t.min), /^inc/.test(t.id) ? '—' : gbp(t.price), mins(E.buf(cfg, t)), (t.roomIds || []).map(id => esc(((cfg.treatRooms || []).find(x => x.id === id) || {}).name || id)).join(', ') || 'Any', cfg.staff.filter(s => s.active !== false && E.canDo(s, t.id)).map(s => esc(s.name)).join(', ') || '<span class="rl-off">Nobody</span>']))}</section>`);

    // ---- scheduling ----
    out.push(card('plan', 'How treatments are planned', '', [
      `Every treatment is followed by at least <b>${r.minHandover ?? 15} minutes</b> to reset the room (longer if the treatment says so).`,
      `Treatments-only guests are asked to arrive <b>${E.arriveBefore(cfg)} minutes</b> before their first treatment. <a href="#/settings/rules">Change</a>`,
      `When more than one therapist is working: ${(r.share || 'fill') === 'fill' ? `<b>fill one therapist’s day before using the next</b>, in this order: ${cfg.staff.filter(s => s.active !== false && !s.cover && (s.treatments || []).length).sort(E.byPriority).map(s => esc(s.name)).join(', ')}` : r.share === 'week' ? '<b>share fairly across the week</b> (whoever has done least that week first)' : '<b>share evenly between everyone on shift</b> that day'}. Cover therapists${cfg.staff.some(s => s.cover) ? ` (${cfg.staff.filter(s => s.cover).map(s => esc(s.name)).join(', ')})` : ''} are only booked when the others are full.`,
      r.groupTogether ? `Groups of <b>${r.groupTogetherFrom || 2} or more</b> are treated side by side where it costs at most 30 minutes.` : 'Guests in a group aren’t specially put side by side.',
      `A therapist does at most <b>${mins(r.maxHandsOn || 360)}</b> of hands-on treatments a day (unless their own limit is set in Staff).`,
      `Treatment rooms: ${(cfg.treatRooms || []).filter(x => x.active !== false).map(x => `${esc(x.name)} (${x.beds} bed${x.beds > 1 ? 's' : ''})`).join(', ')}.`,
      'A therapist <b>only ever treats one guest at a time</b>, and a treatment room is <b>one guest’s at a time</b>.',
      'Two guests <b>from the same booking</b> can be treated <b>together</b> in a 2-bed room (each with their own therapist, at the same time) when they ask for it while booking. Guests from different bookings never share a room.'
    ], '#/settings/rules'));

    // ---- breaks ----
    // ---- staff cover (user 2026-11-27) ----
    const covers = cfg.staff.filter(s => s.active !== false && s.cover), sug = A.staffingSuggestions ? A.staffingSuggestions() : [], need = sug.filter(x => x.level >= 2);
    out.push(card('cover', 'Staff cover for busy days', 'How the system spots days that need another therapist, and how to add one just for that day.', [
      `<b>How treatments are shared:</b> ${(r.share || 'fill') === 'fill' ? 'each therapist’s day is filled before the next is used, so a busy day shows clearly when one person is nearly full' : r.share === 'week' ? 'shared fairly across the week' : 'shared evenly between everyone on shift'}. <a href="#/settings/rules">Change</a>`,
      `<b>Staffing suggestions</b> look six weeks ahead and flag a day when: therapist time is <b>85%+ booked</b>; a therapist is within <b>90% of their daily hands-on limit</b>; a session <b>still has places but no therapist time</b> is left for its included treatments (so it can’t be sold online); only the included treatments fit, so guests can’t add extras; or no therapist is rostered while the spa is open.`,
      `Red means sales are being lost or someone is over their limit; amber means worth considering. They show on the <a href="#/rota">Rota</a>, in the <a href="#/todo">To do</a> list, and at the top of each day on <a href="#/ahead">Future days</a>${need.length ? `. <b>${need.length} day${need.length > 1 ? 's' : ''}</b> in the next six weeks ${need.length > 1 ? 'need' : 'needs'} cover now: ${need.slice(0, 5).map(x => `<a href="#/ahead/${x.date}">${A.fd(x.date)}</a>`).join(', ')}` : ''}.`,
      `<b>To add cover:</b> press <b>Add cover</b> on a suggestion (or on the day). Pick a therapist who isn’t working that day, or add someone new, and set their hours. It’s a one-off shift for that day only; their usual week doesn’t change.`,
      `When cover is added, the day’s <b>booked treatments are shared out</b> between everyone on shift where possible. Guests keep exactly the same times; only who treats them (and which room) can change, and you see the list before anything moves. Therapists whose treatments change are emailed their new list (if they have schedule alerts on).`,
      `As soon as cover is on the rota, the website can <b>sell more that day</b>: more times for extras and longer treatments, and sessions that had no therapist time become bookable again.`,
      `<b>Cover-only therapists</b> (Staff → Edit → “Cover only”) are only booked when the regular therapists are full, whichever sharing rule is chosen. ${covers.length ? 'Cover-only now: ' + covers.map(s => esc(s.name)).join(', ') + '.' : 'Nobody is marked cover-only yet; anyone new added through Add cover is.'} On days they aren’t rostered they add nothing to what the website offers.`
    ], '#/rota'));
    out.push(card('breaks', 'Therapists’ lunch and breaks', 'The planner leaves room for these in everyone’s day.', [
      `No one works more than <b>${mins(br.maxWithoutBreak)}</b> without a break of <b>${br.breakMin}–${br.breakMax} minutes</b>.`,
      `On days over <b>${mins(br.lunchIfOver)}</b>, a lunch of <b>${br.lunchMin}–${br.lunchMax} minutes</b> between ${br.lunchFrom} and ${br.lunchTo}.`,
      'Food duty counts as work, so a therapist serving lunch still needs their break around it.'
    ], '#/settings/breaks'));

    // ---- food ----
    const sv = (cfg.services || []).filter(s => s.active !== false);
    out.push(`<section class="card rl-card" id="rl-food"><div class="card-h"><h3>Food service</h3>${link('#/spa/food')}</div><p class="muted rl-intro">Someone with food duty serves these; while they do, they can’t give treatments.</p>
      ${grid(['Service', 'Time', 'For', 'Staff needed'], sv.map(s => [esc(s.name), `${s.start}–${s.end}${Object.keys(s.byDay || {}).length ? ' <span class="small muted">(other times on some days)</span>' : ''}`, (s.products || []).map(k => esc((cfg.products[k] || {}).name || k)).join(', '), s.staff || 1]))}
      <p class="small muted" style="margin-top:8px">Food duty: ${cfg.staff.filter(s => (s.duties || []).includes('food')).map(s => esc(s.name)).join(', ') || 'nobody yet'}. Menus: ${(cfg.foods || []).filter(f => f.active !== false).map(f => esc(f.name)).join(', ')}.</p></section>`);

    // ---- prices (user 2026-11-28): what's on offer and how each price was worked out ----
    { const pr = cfg.products, X = E.exclusiveRates(cfg), ses = k => (cfg.sessions || []).filter(s => s.product === k && s.active !== false);
      const sp = (k, len) => { const s = ses(k).find(x => (x.length || 'half') === len); return s ? (s.price != null ? s.price : pr[k].price) : null; };
      const times = (k, len) => ses(k).filter(x => (x.length || 'half') === len).map(x => `${x.start}–${x.end}`).join(' or ');
      const acc = pr.access || {}, day = pr.day || {}, brk = pr.break || {}, hs = pr.house || {}, n1 = (brk.priceN || {})[1], nx = (brk.priceN || {})[2] - n1;
      const exRow = (g) => { const e = (brk.exclusiveFrom || 6) - g; return [`${g} guest${g === 1 ? '' : 's'}`, `${e}`, gbp(e * X.half), gbp(e * X.full), gbp(e * X.night) + ' a night']; };
      out.push(`<section class="card rl-card" id="rl-prices"><div class="card-h"><h3>Prices</h3>${link('#/products')}</div>
      <p class="muted rl-intro">What guests can book, what each costs, and the thinking behind every price. Change prices in Booking types; change the “just for us” prices in Settings → Booking rules.</p>
      <h4 class="rl-h">What’s on offer</h4>
      ${grid(['Booking', 'What’s included', 'Length', 'Guests', 'Price'], [
        [`<b>${esc(acc.name || 'Spa Access Only')}</b>`, 'Jacuzzi, sauna and lounge, hot &amp; cold drinks, towel and robe. No food or treatment.', `Half day (${times('access', 'half')}) or full day (${times('access', 'full')})`, `${acc.min || 1}–${E.maxGuests(cfg, 'access')} (up to ${E.shareMax(cfg, 'access')} sharing the spa)`, `${gbp(sp('access', 'half'))} half day · ${gbp(sp('access', 'full'))} full day, per person`],
        [`<b>${esc(day.name || 'Spa, Lunch & Treatment')}</b>`, 'Everything in Spa Access Only, plus lunch (afternoon tea or a grazing board) and a 20-minute massage or facial each.', `Half day (${times('day', 'half')}) or full day (${times('day', 'full')})`, `${day.min || 1}–${E.maxGuests(cfg, 'day')} (up to ${E.shareMax(cfg, 'day')} sharing the spa; groups of 11+ need the full day for everyone’s treatment)`, `${gbp(sp('day', 'half'))} half day · ${gbp(sp('day', 'full'))} full day, per person`],
        ...(cfg.sessions || []).filter(x => x.active !== false && x.length === 'sunday' && pr[x.product]).map(x => [`<b>${esc(pr[x.product].name)} · ${esc(x.name)}</b>`, `Sundays only: the spa all to the group, lunch and a 20-minute massage or facial each. The afternoon and full-day sessions aren’t sold on Sundays.`, `Sundays ${x.start}–${x.end} (arrive ${x.arrive || x.start})`, `${x.min || 1}–${x.max || E.maxGuests(cfg, x.product)} (groups only)`, `${gbp(x.price != null ? x.price : pr[x.product].price)} per person${x.noGroupDiscount ? ', no group discount' : ''}`]),
        [`<b>${esc(brk.name || 'Spa Break')}</b>`, 'Guests choose from any free bedroom (king, double or twin), the spa from 2pm on arrival until 6pm on the last evening (Sunday arrivals 18:00–22:30), lunch every day, the kitchen for dinner, a 20-minute massage or facial each.', 'Sunday to Thursday nights, 1 to 5 nights, ending by Friday morning', `${brk.min || 1}–${brk.max || 16}`, Object.entries(brk.priceN || {}).map(([n, v]) => `${n} night${n === '1' ? '' : 's'} ${gbp(v)}`).join(' · ') + ` per person, 2 sharing. Room to themselves +${gbp(brk.singleSupp || 0)} a night.`],
        [`<b>${esc(hs.name || 'Whole House & Spa')}</b>`, 'The whole house and spa: 8 bedrooms, kitchen, 2 living rooms, jacuzzi and sauna.', 'Must include Friday and Saturday night; extra nights either side (up to 30)', `up to ${hs.max || 16}`, `${gbp(hs.night || 0)} a night Friday and Saturday${hs.nightOther != null ? `, extra nights ${gbp(hs.nightOther)}` : ''}`],
        [`<b>${esc((pr.treat || {}).name || 'Treatments only')}</b>`, 'Massages, facials and Japanese head spa, without a spa session.', 'Guests pick a start time', `${(pr.treat || {}).min || 1}–${(pr.treat || {}).max || 4}`, 'Each treatment’s own price'],
        ['<b>Breakfast</b> (spa breaks)', 'Continental breakfast', 'Each morning', '', `${gbp(cfg.breakfastPrice || 10)} per person per morning`]])}
      <h4 class="rl-h">How the prices work</h4>
      <ul class="rl-list">
        <li><b>Half days are 4 hours</b>: Spa Access Only ${gbp(sp('access', 'half'))} and Spa, Lunch &amp; Treatment ${gbp(sp('day', 'half'))} per person.</li>
        <li><b>Full days (7½ hours) cost less per hour than two half days.</b> Spa Access Only full day ${gbp(sp('access', 'full'))} (half day + 50%). Spa, Lunch &amp; Treatment full day ${gbp(sp('day', 'full'))}: the same spa time, but lunch and the treatment are only had once, so it adds ${gbp(sp('day', 'full') - sp('day', 'half'))} to the half day rather than doubling it. Both fill the spa from 09:30 to 17:00, so a full-day guest takes the place of a morning and an afternoon guest; the premium covers most of the second half day, and a longer day is a reason to book.</li>
        <li><b>The difference between the two spa days is lunch and a treatment</b>: ${gbp(sp('day', 'half') - sp('access', 'half'))} per person for a half day.</li>
        <li><b>Spa Break: ${gbp(n1)} for the first night, then ${gbp(nx)} for each extra night.</b> Each night includes the room, spa time and lunch. Extra nights cost less than the first because check-in, changeover and the room clean happen once per stay.</li>
        <li><b>Room to themselves +${gbp(brk.singleSupp || 0)} a night</b>: break prices are based on 2 sharing, so anyone alone in a room (by choice or an odd number of guests) pays towards the empty half. Guests choose their rooms and see the charge before they continue. Not charged when the break has 6 or more guests or is booked “just for us”: those nights are closed to other guests, so every bedroom is theirs and a guest sleeping alone takes no room that could have been sold.</li>
        <li><b>Whole House</b>: ${gbp(hs.night || 0)} a night${hs.nightOther != null ? `, and ${gbp(hs.nightOther)} for each extra night either side (Sunday to Thursday), because those nights don’t include food or treatments the way a spa break does` : ''}. It’s the only booking that gives a group the whole house, and it must include Friday and Saturday, when hen parties and big groups want it.${E.houseReservedText(cfg) ? ` That time is kept for it: spa days, Spa Access and treatments-only can’t be booked ${esc(E.houseReservedText(cfg))}, whether or not the house has sold.` : ''}</li>
        ${(cfg.sessions || []).filter(x => x.active !== false && x.length === 'sunday').map(x => `<li><b>Sunday group: ${gbp(x.price != null ? x.price : (pr[x.product] || {}).price)} per person, ${x.start}–${x.end}, ${x.min || 1} to ${x.max || 12} guests.</b> Sunday afternoons are one group session with the spa to themselves. It’s already a group price, so the ${E.groupRates(cfg).pct}% group discount doesn’t apply; discount codes and gift vouchers still do (one discount per booking). It starts at ${x.start}, as soon as the whole-house weekend hold ends${x.noChangeover ? ' (the hour after the house check-out is the turnaround, so no extra changeover is added)' : ''}. Bigger groups need two people working: with one therapist (who also serves lunch), about 6 included treatments fit.</li>`).join('')}
        <li><b>Head spa</b> is ${r.headSpaOff || 10}% off with a spa day or stay.</li>
        <li>${E.groupRates(cfg).on ? `<b>Group discount: ${E.groupRates(cfg).pct}% off for ${E.groupRates(cfg).from} or more guests</b> on Spa Access Only, Spa, Lunch &amp; Treatment and Spa Breaks, to help more groups book. A group of ${E.groupRates(cfg).from} fills the spa in one sale (no empty places to sell and less admin), so a small discount is worth it, and they also get the spa to themselves. It’s off the booking price only: extra treatments, where most groups spend more, and breakfast stay full price. Not on the Whole House, which is already priced for the group. Only one discount per booking, so a code or the head spa offer is used instead if it saves more. Example: 6 on a half-day Spa, Lunch &amp; Treatment pay ${gbp(6 * (sp('day', 'half') || 0) * (100 - E.groupRates(cfg).pct) / 100)} instead of ${gbp(6 * (sp('day', 'half') || 0))}.` : 'The group discount is switched off.'}</li>
      </ul>
      <h4 class="rl-h">“Just for us” (exclusive use)</h4>
      <ul class="rl-list">
        <li><b>6 or more guests have it free.</b> The spa holds ${(cfg.spa || {}).capacity || 6} at once when guests share it, so a booking of 6 fills it anyway. ${esc(day.name || 'Spa, Lunch & Treatment')} and ${esc(acc.name || 'Spa Access Only')} take up to <b>${E.groupMax(cfg)} guests</b> in one booking, but only in a session nobody else is booked into (change this in Hours &amp; sessions → Capacity). With ${esc(day.name || 'Spa, Lunch & Treatment')}, groups of 11 or more need the full day, so there’s time for everyone’s treatment. On a spa break, 6+ also means no other guests stay those nights.</li>
        <li><b>Fewer than 6 pay for each empty place, at about half the price of that place</b>: ${gbp(X.half)} per empty place for a half day and ${gbp(X.full)} for a full day (half of Spa Access Only, because what the business loses is spa space, not lunch or treatments), and ${gbp(X.night)} per empty place per night on a spa break (half the first-night price, because the spare bedrooms close too).</li>
        <li><b>Why half price:</b> empty places wouldn’t all have sold, so charging about half of each one leaves the business level on average, while a couple pays far less than for 6 people. Exclusive bookings also tend to add extra treatments.</li>
        <li><b>The fewer guests, the more it costs</b>, but the more of them, the better value it is. The guest sees the exact amount on the tick box, on the half-day / full-day buttons and as its own line in the summary before paying.</li>
        <li>${X.lastOn ? `<b>Last minute: ${X.lastPct}% off when booked ${X.lastDays} days or fewer before the visit</b>, because empty places that late rarely sell.` : 'The last-minute discount is switched off.'}</li>
        <li>Only offered when nobody else is booked in. If a day can’t be just theirs, the guest is told and can choose another day or carry on without it.</li>
       <li><b>The spa is theirs only during their spa times.</b> A spa break group has no spa time on the day they leave, so other guests can book the spa that morning (for example 9:30 to 1:30) while the group is still in the house until checkout at 11. Allowed for now (decided 29 November 2026); it can be blocked later if it causes problems.</li>
      </ul>
      ${grid(['Guests', 'Empty places', 'Half day', 'Full day', 'Spa break'], [1, 2, 3, 4, 5].map(exRow))}
      <p class="small muted" style="margin-top:8px">“Just for us” amounts before any last-minute discount.</p></section>`); }

    // ---- capacity and rooms ----
    out.push(card('cap', 'Spa capacity and bedrooms', '', [
      `At most <b>${(cfg.spa || {}).capacity || '?'} guests</b> in the spa at once, with <b>${(cfg.spa || {}).changeover || 0} minutes</b> between sessions.`,
      ...(cfg.sessions || []).filter(s => s.active !== false && s.cap && (cfg.products[s.product] || {}).active !== false).map(s => `${esc((cfg.products[s.product] || {}).name || s.product)} · ${esc(s.name)}: up to <b>${s.cap}</b> guests.`),
      `Bedrooms: ${(cfg.rooms || []).filter(x => x.active !== false).map(x => `${esc(x.name)} (sleeps ${x.people})`).join(', ')}.`,
      'A whole-house booking, a spa day or spa break of 6+, or one booked “just for us” has the spa to itself.',
      `Spa, Lunch &amp; Treatment and Spa Access Only: up to <b>${E.groupMax(cfg)} guests</b> in one booking when nobody else is booked in that session; groups sharing the spa up to ${E.shareMax(cfg, 'day')}.`
    ], '#/spa/capacity'));

    // ---- staff ----
    out.push(`<section class="card rl-card" id="rl-staff"><div class="card-h"><h3>Staff</h3>${link('#/staff')}</div>
      ${grid(['Name', 'Usual days', 'Does', 'Food duty', 'Hands-on limit', 'Priority'], cfg.staff.filter(s => s.active !== false).map(s => { const pat = s.pattern || {}, on = ORDER.filter(d => { const x = pat[d] || (pat.days || {})[d]; return x && x.on !== false && ((x.shifts || []).length || x.start || x === true); });
        return [`<b>${esc(s.name)}</b>`, on.length ? days(on) : '<span class="muted">See rota</span>', (s.treatments || []).length + ' treatments', (s.duties || []).includes('food') ? 'Yes' : '—', mins(s.maxHands || r.maxHandsOn || 360), s.priority || '—']; }))}</section>`);

    // ---- online booking ----
    out.push(card('online', 'Booking online', '', [
      `Online bookings can be made up to <b>${r.bookAheadDays} days</b> ahead, from <b>${window.YCEngine.earliestText(r.minNoticeHours)}</b> onwards (any time of day).`,
      `Times are held for <b>${r.holdMinutes || 30} minutes</b> while a guest pays.`,
      'Staff booking in the York Cottage Spa Management System follow the same rules, and can see times guests are paying for as taken. They can override a full or kept session for a spa day.'
    ], '#/settings/rules'));

    // ---- ways to pay, splitting the bill, refunds ----
    { const P = cfg.payments || {}, M = P.methods || {}, S = P.split || {}, hrs = +S.payWithinHours || 48, on = k => k === 'card' || M[k] !== false, L = ['card', 'applepay', 'googlepay', 'bank', 'paypal', 'paypal3', 'klarna'];
      out.push(card('pay', 'Paying, splitting the bill and refunds', '', [
        `Guests can pay by <b>${L.filter(on).map(k => esc(E.payName(k))).join(', ')}</b>${L.some(k => !on(k)) ? `. Switched off: ${L.filter(k => !on(k)).map(k => esc(E.payName(k))).join(', ')}` : ''}. The same on bookings, payment links and gift vouchers. Card asks for the country and postcode only.`,
        'Discount codes and gift vouchers go in on the payment step, which shows the price, what comes off and <b>exactly what’s paid today</b> before paying. Only one discount per booking (a code, the head spa offer or the group discount, whichever saves most); a gift voucher can be used as well.',
        S.on === false ? 'Splitting the bill is switched off.' : `<b>Split the bill</b> is offered for ${S.minGuests || 2} or more guests, when the visit is more than ${hrs} hours away. The lead guest pays their share and the booking is confirmed; everyone else gets their own payment link.`,
        S.on === false ? '' : 'Each guest pays for <b>their own treatments</b> and an equal part of the rest. Deposits, discounts and gift vouchers are shared out in the same proportions.',
        S.on === false ? '' : `A share not paid within ${hrs} hours shows as overdue, and the lead guest is emailed once with a link for what’s left. The booking stays confirmed. Staff can send a guest’s link again or mark a share paid.`,
        'The whole-house <b>damage hold is never split</b>: it’s on the lead guest’s card only. A whole-house balance is paid by the lead guest too.',
        'Refunds go back to <b>however the guest paid</b>. On pay-in-3, a refund comes off the payments still to come first.'
      ], '#/settings/connect')); }

    // ---- gift vouchers ----
    { const V = E.voucherRules(cfg), DB = A.DB ? A.DB() : {};
      out.push(card('gift', 'Gift vouchers', '', [
        `Bought <b>by value</b>: ${V.amounts.map(gbp).join(', ')}, or any amount from ${gbp(V.min)} to ${gbp(V.max)}. Buyers are shown what each amount could cover, from today’s prices.`,
        `Valid for <b>${V.months} months</b> and spent over more than one visit until they run out. No refunds and no cash value.`,
        'Emailed to the recipient straight away or on the morning of a chosen day, or to the buyer to pass on. The buyer always gets a receipt with a copy of the voucher.',
        'The recipient’s email has a print-friendly version, and so does the buyer’s when it’s sent to them.',
        `Used online with the code on the payment step (one voucher per online booking), or by quoting it. It pays today’s amount first, then any balance; what’s left stays on it. Anyone with money left is reminded ${(cfg.emails || {}).voucherExpiryDays || 30} days before it expires.`
      ], '#/vouchers/products')); }

    // ---- emails ----
    { const em = cfg.emails || {}, T = em.templates || {}, on = k => T[k] && T[k].on !== false;
      out.push(card('emails', 'Emails to guests', 'Sent automatically. Every one is in the Email log, with whether it arrived and was opened.', [
        on('confirm') ? 'A <b>confirmation</b> straight after booking, with a link to manage the booking.' : '',
        on('preArrival') ? `<b>Before the visit</b>: ${em.preArrivalDays || 3} days before.` : '', on('dayOf') ? '<b>On the day</b>: that morning.' : '',
        on('balance') ? `<b>Balance reminder</b>: ${em.balanceReminderDays || 7} days before a whole-house balance is due.` : '', on('review') ? `<b>Review request</b>: ${em.reviewDays || 2} days after.` : '',
        'An email that <b>bounces or fails</b> is flagged in the Email log and on the owner’s dashboard, with the likely reason and a way to fix the address and send it again. If an address keeps being rejected, it suggests calling the guest.',
        'Consultation forms are encrypted: only signed-in York Cottage staff can read the answers.'
      ], '#/emails/auto')); }

    // ---- booking sites (Beds24) ----
    { const C = ((cfg.channels || {}).beds24) || {}, types = E.channelTypes ? E.channelTypes(cfg, C) : [], pr = C.prices || {}, hr = E.channelHouseRule ? E.channelHouseRule(cfg, C) : { must: [5, 6], minN: 2 };
      const off = types.filter(t => (pr[t.id] || {}).off).map(t => t.name).concat((pr.house || {}).off ? ['Whole house'] : []);
      const set = types.filter(t => !(pr[t.id] || {}).off && Object.entries(pr[t.id] || {}).some(([k, a]) => Array.isArray(a) && a.some(v => v != null && v !== ''))).map(t => t.name);
      const disc = types.map(t => [t.name, +(pr[t.id] || {}).extraPct || 0]).concat([['Whole house', +(pr.house || {}).extraPct || 0]]).filter(x => x[1]);
      const brk = cfg.products.break || {}, nights = ORDER.filter(d => Object.values(brk.arriveDays || {}).flat().includes(d));
      out.push(card('sites', 'Booking sites (Booking.com and others)', `Sold through Beds24, a channel manager that passes our availability and prices to Booking.com, Expedia, Airbnb and the other sites, and sends their bookings back. Now: <b>${C.on ? (C.test === false ? 'on, live' : 'on, in test mode (nothing sent to Beds24)') : 'switched off'}</b>.`, [
        `The sites see <b>room types</b>, not single bedrooms: ${types.map(t => `${esc(t.name)} (${t.block ? 'all ' + t.rooms.length + ' bedrooms together' : t.rooms.length})`).join(', ')}, and the Whole House & Spa. A booking for a type is given a free bedroom of that type.`,
        'The main house and the Annex are sold whole only when <b>every bedroom in them is free</b>; one booked bedroom closes them.',
        `Bedrooms are sold on spa break nights only (${nights.join() === '1,2,3,4,0' ? 'Sunday to Thursday' : days(nights)}), for 2 sharing, with the spa break’s spa times. <b>Lunch and a treatment aren’t included</b> on booking-site stays. Friday and Saturday are whole house only.`,
        `The whole house must include <b>${hr.must.length ? hr.must.map(d => DAY[d]).join(' and ') + ' night' + (hr.must.length > 1 ? 's' : '') : 'no set nights'}</b>, at least <b>${hr.minN} nights</b>: sent as a minimum stay for each arrival day (for example arrive Monday 6+ nights, Friday 2+).`,
        `Prices: each night is the <b>website price</b> unless a different price is set in the Prices tab, by room type, day of the week and how soon the night starts (within 24 hours, 24–48, 48–96, or more). ${set.length ? 'Prices set for: ' + set.map(esc).join(', ') + '.' : 'No prices set yet: all at the website price.'}`,
        `Longer stays: ${disc.length ? disc.map(([n, p]) => `${esc(n)} ${p}% off each night after the first`).join('; ') : 'no additional-night discount (every night the same price)'}, for stays of 2 to 5 nights.`,
        `Not sold: ${off.length ? off.map(esc).join(', ') + ' switched off; ' : ''}any day and time marked not sold in the Prices tab shows as fully booked on the sites.`,
        `Earliest night sold: <b>${E.earliestText((C.noticeHours != null && C.noticeHours !== '') ? C.noticeHours : r.minNoticeHours)}</b>${C.noticeHours != null && C.noticeHours !== '' ? '' : ' (the same as the website)'}, up to ${C.daysAhead || 365} days ahead.`,
        'Nights close for anything that would stop the website selling them: bookings from anywhere, closures (the whole house, bedrooms, the spa, treatments or one bedroom), and spa bookings during the whole house’s own times.',
        'Availability and prices are sent every hour, and straight away after a booking changes. In Beds24, room dependencies close the other listings the moment a booking lands.',
        `Bookings come in marked with the site they were made on. Guests are emailed a welcome with a link to add treatments to their stay (paid for separately), for spa breaks and the whole house; the team arranges the times. ${C.paidBy === 'us' ? 'We take the payment.' : 'The site collects the payment.'}`,
        'Cancelling or moving a booking-site booking is done on that site, which handles any refund; ours updates by itself and the guest gets our cancellation email too. Staff are reminded of this before cancelling or moving one in the York Cottage Spa Management System.',
        'A booking for room types that overlap (for example the main house plus a King room) or with no free bedroom of its type comes in with a warning for staff to sort out with the guest.'
      ], '#/channels/settings')); }

    const toc = [['glance', 'The big rules'], ['hours', 'Hours'], ['types', 'Booking types'], ['prices', 'Prices'], ['treat', 'Treatments'], ['plan', 'Planning'], ['cover', 'Staff cover'], ['breaks', 'Breaks'], ['food', 'Food'], ['cap', 'Capacity'], ['staff', 'Staff'], ['online', 'Online'], ['pay', 'Paying'], ['gift', 'Gift vouchers'], ['emails', 'Emails'], ['sites', 'Booking sites']];
    return { html: `<div class="vh"><div><div class="eyebrow">Set-up</div><h1>System Rules</h1><p>Everything the booking system follows, worked out from your current settings.</p></div></div>
      <nav class="rl-toc">${toc.map(([id, t]) => `<a href="#rl-${id}" data-rl="${id}">${t}</a>`).join('')}</nav>${out.join('')}`,
      wire: el => el.querySelectorAll('[data-rl]').forEach(a => a.onclick = e => { e.preventDefault(); const t = el.querySelector('#rl-' + a.dataset.rl); if (t) t.scrollIntoView({ behavior: 'smooth', block: 'start' }); }) };
  };
})();
