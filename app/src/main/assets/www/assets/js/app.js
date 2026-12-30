/* Screens and interaction. */
(function () {
  'use strict';

  var A = AC.age, F = AC.facts, I = AC.i18n, T = I.t, S = AC.store, Sky = AC.sky, Orbit = AC.orbit;
  var config = JSON.parse(document.getElementById('app-config').textContent);
  var $ = function (id) { return document.getElementById(id); };
  var $$ = function (q, root) { return Array.prototype.slice.call((root || document).querySelectorAll(q)); };
  var calm = window.matchMedia('(prefers-reduced-motion: reduce)');

  var VIEWS = ['age', 'people', 'milestones', 'tools'];
  var view = 'age', draft = null, today = '', anim = 0, skyNow = null, form = { mode: 'first', person: null };

  /* ---------- words and dates ---------- */

  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function plural(n, unit) { return I.unit(n, unit); }
  function cap(s) { return I.cap(s); }
  function rule() { return S.data.settings.leap === 'mar1' ? 'mar1' : 'feb28'; }

  /* Day, month and year in the order this phone's language uses. */
  var order = (function () {
    try {
      return new Intl.DateTimeFormat(navigator.language, { day: 'numeric', month: 'numeric', year: 'numeric', calendar: 'gregory' })
        .formatToParts(new Date()).filter(function (p) { return /^(day|month|year)$/.test(p.type); }).map(function (p) { return p.type[0]; }).join('');
    } catch (e) { return 'dmy'; }
  })();
  if (!/^(dmy|mdy|ymd)$/.test(order)) { order = 'dmy'; }

  function dayMonth(c) {
    if (I.code !== 'en') { return I.date(A.dayStamp(c), { day: 'numeric', month: 'long' }); }
    return order === 'dmy' ? c.d + ' ' + A.MONTHS[c.m - 1] : A.MONTHS[c.m - 1] + ' ' + c.d;
  }
  function dateText(c) {
    if (I.code !== 'en') { return I.date(A.dayStamp(c), { day: 'numeric', month: 'long', year: 'numeric' }); }
    return order === 'dmy' ? dayMonth(c) + ' ' + c.y : dayMonth(c) + ', ' + c.y;
  }
  function weekday(c) { return I.date(A.dayStamp(c), { weekday: 'long' }); }
  /* Inside a sentence, weekdays keep the small letter that Spanish, French and Portuguese use. */
  function midDate(c) {
    if (I.code !== 'en') { return I.date(A.dayStamp(c), { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }); }
    return weekday(c) + ', ' + dateText(c);
  }
  function longDate(c) { return cap(midDate(c)); }
  function weekdayDate(c) {
    if (I.code !== 'en') { return cap(I.date(A.dayStamp(c), { weekday: 'long', day: 'numeric', month: 'long' })); }
    return weekday(c) + ', ' + dayMonth(c);
  }
  function timeText(h, mi) {
    var pref = S.data.settings.clock, opts = { hour: 'numeric', minute: '2-digit', timeZone: 'UTC' };
    if (pref === '12') { opts.hourCycle = 'h12'; } else if (pref === '24') { opts.hourCycle = 'h23'; opts.hour = '2-digit'; } else {
      var twelve = false;
      try { twelve = !!new Intl.DateTimeFormat(navigator.language, { hour: 'numeric' }).resolvedOptions().hour12; } catch (e) { /* 24-hour */ }
      opts.hourCycle = twelve ? 'h12' : 'h23';
    }
    return new Intl.DateTimeFormat(I.code === 'en' ? 'en-GB' : I.locale(), opts).format(new Date(Date.UTC(2000, 0, 1, h, mi))).replace(/\b(am|pm)\b/, function (x) { return x.toUpperCase(); });
  }
  function ymd(y, m, d) {
    return [[y, 'year'], [m, 'month'], [d, 'day']].filter(function (x) { return x[0]; }).map(function (x) { return plural(x[0], x[1]); }).join(I.comma()) || plural(0, 'day');
  }
  function until(days) {
    if (days === 0) { return T('today'); }
    if (days === 1) { return T('tomorrow'); }
    if (days < 365) { return T('in_time', { x: plural(days, 'day') }); }
    var now = A.now(), t = A.fromStamp(A.dayStamp(now) + days * A.DAY), g = A.diff({ y: now.y, m: now.m, d: now.d }, t, 'feb28');
    return T('in_time', { x: plural(g.years, 'year') + (g.years < 10 && g.months ? I.comma() + plural(g.months, 'month') : '') });
  }

  /* Sentences come in three versions: about the user, a named person, or an unsaved date. */
  function kind(p) { return p.self ? 'self' : p.name ? 'name' : 'other'; }
  function say(key, p, vars) { return T(key + '_' + kind(p), Object.assign({ name: p.name }, vars)); }
  function chip(p) { return p.name || T(p.self ? 'you' : 'new_age'); }
  function ageVars(n) { return { n: I.num(n), age: plural(n, 'year') }; }

  function current() { return draft || S.find(S.data.current); }

  var ONE = { minimumFractionDigits: 1, maximumFractionDigits: 1 };

  /* ---------- age screen ---------- */

  function bigNumber(a) {
    if (a.years) { return { n: a.years, unit: 'year', rest: [[a.months, 'month'], [a.days, 'day']] }; }
    if (a.months) { return { n: a.months, unit: 'month', rest: [[a.days, 'day']] }; }
    return { n: a.days, unit: 'day', rest: [] };
  }

  function renderAge(animate) {
    var p = current();
    $('hero-ask').hidden = !!p || view !== 'age';
    $('hero-age').hidden = !p || view !== 'age';
    $('first-run').hidden = !!p;
    $('result').hidden = !p;
    if (!p) { openFirstRun(); return; }

    var now = A.now(), a = A.diff(p, now, rule());
    if (!a) { a = A.diff(p, Object.assign(A.now(), { h: 23, mi: 59, s: 59 }), rule()); }
    var next = A.nextBirthday(p, now, rule()), big = bigNumber(a);

    if (!$('hero-orbit').firstChild) { $('hero-orbit').innerHTML = Orbit.markup(I.num(big.n), next.progress); }
    play(big, a, next.progress, animate);
    tick();

    renderChips($('chips'), true);
    $('unsaved').hidden = !draft;

    var v = Object.assign(ageVars(next.turning), { days: plural(next.days, 'day') });
    $('next-title').textContent = say(next.isToday ? 'hb' : next.days === 1 ? 'tom' : 'until', p, v);
    $('next-date').textContent = longDate(next.date);

    $('totals-title').textContent = say('life', p);
    $('time-note').innerHTML = p.h === undefined
      ? T('from_midnight') + ' <button type="button" class="link" id="add-time">' + T('add_time') + '</button>'
      : esc(T('from_time', { time: timeText(p.h, p.mi), date: dateText(p) }));

    $('born-title').textContent = say('born', p);
    var phase = A.moonPhase(A.stamp(p.h === undefined ? { y: p.y, m: p.m, d: p.d, h: 12 } : p));
    $('born-moon').innerHTML = Sky.moonSVG(phase, 84);
    $('born-line').textContent = T(p.h === undefined ? 'born_line' : 'born_line_time', { weekday: weekday(p), time: p.h === undefined ? '' : timeText(p.h, p.mi), moon: I.term('moons', A.moonName(phase)) });
    var animal = A.chineseZodiac(p), doy = A.dayOfYear(p);
    $('born-facts').innerHTML = [['f_star', I.term('signs', A.starSign(p.m, p.d))], ['f_chinese', animal && I.term('animals', animal)], ['f_stone', I.term('stones', A.birthstone(p.m))],
      ['f_gen', I.term('gens', A.generation(p.y))], ['f_doy', I.code === 'en' ? A.ordinal(doy) : I.num(doy)]]
      .filter(function (f) { return f[1]; })
      .map(function (f) { return '<div><dt>' + T(f[0]) + '</dt><dd>' + f[1] + '</dd></div>'; }).join('');

    var days = a.totalSeconds / 86400;
    $('planets').innerHTML = A.PLANETS.map(function (x) {
      var n = days / x.period, r = x.size / 2;
      return '<div class="planet-card" role="listitem"><svg viewBox="-50 -42 100 84" aria-hidden="true"><circle r="' + r + '" fill="' + x.tint + '"/>' +
        '<path d="M0 ' + -r + 'A' + r + ' ' + r + ' 0 0 1 0 ' + r + 'A' + r * 0.55 + ' ' + r + ' 0 0 0 0 ' + -r + 'Z" fill="#000" opacity=".16"/>' +
        (x.ring ? '<path d="M-48 8A48 11 -12 0 0 46 -9" fill="none" stroke="' + x.tint + '" stroke-width="4"/>' : '') + '</svg>' +
        '<b>' + (n >= 100 ? I.num(Math.floor(n)) : I.num(Math.floor(n * 10) / 10, ONE)) + '</b><span>' + I.term('planets', x.name) + '</span></div>';
    }).join('');

    var miles = ['US', 'GB', 'LR'].indexOf(skyNow ? skyNow.region.code : '') > -1;
    var distance = days / 365.256 * (miles ? 584 : 940) * 1e6;
    var along = [
      [I.bigOf(distance, T(miles ? 'miles' : 'km')), 'a_sun'], [I.num(A.fullMoons(p, now)), 'a_moons'],
      [I.big(days * 100000), 'a_hearts'], [I.big(days * 22000), 'a_breaths'], [I.num(A.leapDays(p, now)), 'a_leap'],
      [days > 730 ? I.unit(days / 365.25 / 3, 'year', ONE) : plural(Math.floor(days / 3), 'day'), 'a_sleep']
    ];
    $('along').innerHTML = along.map(function (x) { return '<li><b>' + x[0] + '</b><span>' + T(x[1]) + '</span></li>'; }).join('');
    renderMore(p, now, a, next);
  }

  function fact(label, value, small) { return '<div><dt>' + label + '</dt><dd>' + value + (small ? '<small>' + small + '</small>' : '') + '</dd></div>'; }

  function renderMore(p, now, a, next) {
    $('wish').hidden = p.self || !p.name;
    $('keep-note').hidden = !p.note; $('keep-note-text').textContent = p.note || '';

    $('months-text').textContent = T('months_p', { n: I.num(a.totalMonths + 1) });
    $('months').innerHTML = monthDots(a.totalMonths);

    var ahead = '';
    for (var i = 0; i < 6; i++) {
      var on = A.birthdayIn(p, next.date.y + i, rule());
      ahead += fact(longDate(on), I.num(next.turning + i));
    }
    $('ahead').innerHTML = ahead;

    var light = F.light(p, now), star = function (s) { return I.term('stars', s[0]); };
    $('light').innerHTML = lightChart(light);
    $('light-text').textContent = T(!light.next ? 'light_end' : light.passed ? 'light_go' : 'light_first', {
      ly: T('ly', { n: I.num(Math.floor(light.distance * 10) / 10, ONE) }), star: light.passed && star(light.passed), next: light.next && star(light.next),
      year: light.next && I.num(light.nextYear, { useGrouping: false })
    });

    $('calendars').innerHTML = calendarRows(p, now);

    var then = F.population(p.y), people = F.population(now.y), short = { notation: 'compact', compactDisplay: 'long', maximumSignificantDigits: 2 };
    $('world').innerHTML = [[I.num(p.y, { useGrouping: false }), then], [T('world_now'), people]].map(function (x) {
      return '<div><dt>' + x[0] + '</dt><dd>' + I.num(x[1], short) + '</dd><i style="width:' + (x[1] / people * 100).toFixed(1) + '%"></i></div>';
    }).join('');
  }

  /* One dot per month, three years to a row, with the current month picked out. */
  function monthDots(lived) {
    var step = 9.6, gap = 7, rows = Math.floor(lived / 36) + 1, h = rows * 11, past = '', ahead = '', here = '';
    for (var i = 0; i < rows * 36; i++) {
      var col = i % 36, x = 4.4 + col * step + Math.floor(col / 12) * gap, y = 5.5 + Math.floor(i / 36) * 11;
      if (i === lived) { here = '<circle class="here" cx="' + x.toFixed(1) + '" cy="' + y + '" r="4.600"/>'; }
      else { var dot = 'M' + x.toFixed(1) + ' ' + y + 'h0'; if (i < lived) { past += dot; } else { ahead += dot; } }
    }
    return '<svg viewBox="0 0 360 ' + h + '"><path class="past" d="' + past + '"/><path class="ahead" d="' + ahead + '"/>' + here + '</svg>';
  }

  /* Earth on the left, stars at their true relative distances, and the light on its way. */
  function lightChart(l) {
    var span = l.next ? Math.max(l.next[1] * 1.14, l.distance * 1.05) : l.distance * 1.06, y = 46;
    function at(d) { return 16 + d / span * 336; }
    function spark(x, r) { return 'M' + x + ' ' + (y - r) + 'Q' + x + ' ' + y + ' ' + (x + r) + ' ' + y + 'Q' + x + ' ' + y + ' ' + x + ' ' + (y + r) + 'Q' + x + ' ' + y + ' ' + (x - r) + ' ' + y + 'Q' + x + ' ' + y + ' ' + x + ' ' + (y - r) + 'Z'; }
    function label(s, top) {
      var x = at(s[1]), half = I.term('stars', s[0]).length * 4.2, edge = x + half > 356 ? 'end' : x - half < 4 ? 'start' : 'middle';
      return '<text x="' + (edge === 'end' ? 356 : edge === 'start' ? 4 : x).toFixed(1) + '" y="' + (top ? 20 : 82) + '" text-anchor="' + edge + '">' + I.term('stars', s[0]) + '</text>';
    }
    var out = '<path class="way" d="M16 ' + y + 'H356"/><path class="gone" d="M16 ' + y + 'H' + at(l.distance).toFixed(1) + '"/>';
    l.stars.forEach(function (s, i) {
      if (s[1] < span) { out += '<path class="star' + (i < l.index ? ' lit' : '') + '" d="' + spark(+at(s[1]).toFixed(1), i === l.index || i === l.index - 1 ? 15 : 11) + '"/>'; }
    });
    out += '<circle class="earth" cx="16" cy="' + y + '" r="6"/><circle class="front" cx="' + at(l.distance).toFixed(1) + '" cy="' + y + '" r="4.500"/>';
    return '<svg viewBox="0 0 360 92">' + out + (l.passed ? label(l.passed, true) : '') + (l.next ? label(l.next, false) : '') + '</svg>';
  }

  function calendarRows(p, now) {
    var rows = [['islamic-umalqura', 'cal_islamic'], ['persian', 'cal_persian'], ['hebrew', 'cal_hebrew'], ['indian', 'cal_indian']].map(function (c) {
      var x = F.parts(c[0], p, I.locale());
      if (!x) { return ''; }
      var years = c[1] === 'cal_islamic' ? F.yearsIn(c[0], p, now) : null;
      return fact(T(c[1]), '<bdi>' + x.day + ' ' + x.month + ' ' + x.year + '</bdi>', years === null ? '' : T('cal_age', { age: plural(years, 'year') }));
    });
    var b = I.code === 'bn' && F.bangla(p);
    if (b) { rows.unshift(fact(T('cal_bangla'), I.num(b.day) + ' ' + b.month + ' ' + I.num(b.year, { useGrouping: false }))); }
    return rows.join('');
  }

  /* Run the planet through every year lived, then settle on today. */
  function play(big, a, progress, animate) {
    var root = $('hero-orbit');
    cancelAnimationFrame(anim); anim = 0;
    if (!animate || calm.matches) { Orbit.set(root, I.num(big.n), progress); return; }
    var total = big.unit === 'year' ? big.n + progress : progress, span = Math.min(2600, 1200 + total * 26), begin = 0;
    function step(t) {
      begin = begin || t;
      var k = Math.min(1, (t - begin) / span), v = total * (1 - Math.pow(1 - k, 3));
      if (k >= 1) { Orbit.set(root, I.num(big.n), progress); anim = 0; return; }
      Orbit.set(root, I.num(big.unit === 'year' ? Math.floor(v) : big.n), v % 1);
      anim = requestAnimationFrame(step);
    }
    anim = requestAnimationFrame(step);
  }

  /* Everything that changes each second. */
  function tick() {
    var p = current();
    if (!p || view !== 'age') { return; }
    var a = A.diff(p, A.now(), rule());
    if (!a) { return; }
    var big = bigNumber(a), rest = big.rest.filter(function (x) { return x[0]; }).map(function (x) { return plural(x[0], x[1]); });
    var line = I.unitWord(big.n, big.unit) + (rest.length ? I.comma() + rest.join(I.comma()) : T('old') ? ' ' + T('old') : '');
    if ($('hero-rest').textContent !== line) {
      $('hero-rest').textContent = line;
      $('hero-sr').textContent = say('sr', p, { age: [plural(big.n, big.unit)].concat(rest).join(I.comma()) });
      if (!anim) { Orbit.set($('hero-orbit'), I.num(big.n), A.nextBirthday(p, A.now(), rule()).progress); }
    }
    $('hero-clock').textContent = plural(a.hours, 'hour') + ' ' + plural(a.minutes, 'minute') + ' ' + plural(a.seconds, 'second');
    var rows = [['months', a.totalMonths], ['weeks', a.totalWeeks], ['days', a.totalDays], ['hours', a.totalHours], ['minutes', a.totalMinutes], ['seconds', a.totalSeconds]];
    var box = $('totals');
    if (!box.firstChild) { box.innerHTML = rows.map(function (r) { return '<div><dt>' + T(r[0]) + '</dt><dd></dd></div>'; }).join(''); }
    $$('dd', box).forEach(function (dd, i) { var t = I.num(rows[i][1]); if (dd.textContent !== t) { dd.textContent = t; } });
  }

  function renderChips(box, withNew) {
    var html = S.data.people.map(function (p) {
      return '<button type="button" class="chip" data-person="' + p.id + '" aria-pressed="' + (!draft && p.id === S.data.current) + '">' + esc(chip(p)) + '</button>';
    }).join('');
    if (draft) { html += '<button type="button" class="chip" aria-pressed="true">' + esc(draft.name || dateText(draft)) + '</button>'; }
    if (withNew) { html += '<button type="button" class="chip add" id="another">' + T('another') + '</button>'; }
    box.innerHTML = html;
    var on = box.querySelector('[aria-pressed="true"]');
    if (on) { var c = on.getBoundingClientRect(), o = box.getBoundingClientRect(); box.scrollLeft += c.left + c.width / 2 - o.left - o.width / 2; }
  }

  function select(id, animate) { draft = null; S.data.current = id; S.save(); renderAll(animate); refreshSky(); }

  /* ---------- people ---------- */

  function renderPeople() {
    var now = A.now(), list = S.data.people.map(function (p) { return { p: p, a: A.diff(p, now, rule()) || { years: 0 }, n: A.nextBirthday(p, now, rule()) }; })
      .sort(function (x, y) { return x.n.days - y.n.days; });
    $('people-empty').hidden = !!list.length; renderTogether(now);
    $('people-list').innerHTML = list.map(function (x) {
      var when = x.n.isToday ? T('bd_today') : cap(T(x.p.self && !x.p.name ? 'turns_self' : 'turns', Object.assign(ageVars(x.n.turning), { when: until(x.n.days) })));
      return '<li class="' + (x.n.isToday ? 'today' : '') + '"><button type="button" class="person" data-show="' + x.p.id + '">' + Orbit.mini(I.num(x.a.years), x.n.progress) +
        '<span class="person-text"><b>' + esc(chip(x.p)) + '</b><span>' + when + '</span><small>' + (x.n.isToday ? longDate(x.p) : weekdayDate(x.n.date)) + '</small></span></button>' +
        '<button type="button" class="icon-btn" data-edit="' + x.p.id + '" aria-label="' + esc(T('edit', { name: chip(x.p) })) + '">' + ICON_EDIT + '</button></li>';
    }).join('');
  }
  function renderTogether(now) {
    var list = S.data.people.filter(function (p) { return A.diff(p, now, rule()); }).sort(function (x, y) { return A.stamp(x) - A.stamp(y); });
    $('together').hidden = list.length < 2;
    if (list.length < 2) { return; }
    var days = list.reduce(function (n, p) { return n + A.diff(p, now, rule()).totalSeconds / 86400; }, 0), last = list[list.length - 1];
    $('together-facts').innerHTML = fact(T('tg_total'), plural(Math.floor(days / 365.2425), 'year')) +
      fact(T('tg_avg'), I.unit(Math.floor(days / 365.2425 / list.length * 10) / 10, 'year', ONE)) + fact(T('tg_old'), esc(chip(list[0]))) + fact(T('tg_young'), esc(chip(last)));
  }

  /* ---------- wishes ---------- */

  function openWish(p) {
    var ideas = I.list('wishes').map(function (w) { return w.replace('{name}', p.name); });
    $('wishes').innerHTML = ideas.map(function (w, i) { return '<label class="wish"><input type="radio" name="wish" value="' + i + '"' + (i ? '' : ' checked') + '><span>' + esc(w) + '</span></label>'; }).join('');
    $('wishes').onchange = function (e) { $('wish-text').value = ideas[+e.target.value]; };
    $('wish-text').value = ideas[0];
    $('wish-send').hidden = !navigator.share;
    $('wish-copy').classList.toggle('quiet', !!navigator.share);
    open('wish-sheet');
  }
  function copyText(text) {
    function old() { var t = $('wish-text'); t.select(); return document.execCommand('copy'); }
    return navigator.clipboard ? navigator.clipboard.writeText(text).catch(old) : Promise.resolve(old());
  }

  /* On opening the app: if it is someone's birthday, say so once that day. */
  function greet() {
    if (S.data.greeted === dayKey()) { return; }
    var now = A.now(), p = S.data.people.filter(function (x) { return !x.self && x.name && A.nextBirthday(x, now, rule()).isToday; })[0];
    if (!p) { return; }
    S.data.greeted = dayKey(); S.save();
    toast(T('bd_name', { name: p.name }), T('wish'), function () { openWish(p); });
  }

  var ICON_EDIT = '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20h4L19.500 8.500a2.800 2.800 0 0 0-4-4L4 16z"/></svg>';
  var ICON_DEL = '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M4.500 6.500h15M9.500 6.500V4h5v2.500M6.500 6.500l.800 13.500h9.400l.800-13.500M10.300 10.500v6M13.700 10.500v6"/></svg>';
  var ICON_CAL = '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><rect x="3.500" y="5" width="17" height="15.500" rx="3"/><path d="M3.500 10h17M8 2.800V6.500M16 2.800V6.500M12 12.800v5M9.500 15.300h5"/></svg>';

  /* ---------- milestones ---------- */

  var msList = [];
  function msTitle(m) {
    if (I.code === 'en') { return m.title; }
    if (m.kind === 'birthday') { return T('m_birthday', ageVars(m.n)); }
    if (m.kind === 'planet') { return T('m_planet', Object.assign(ageVars(m.n), { planet: I.term('planets', m.planet) })); }
    return T('m_old', { x: m.n >= 1e6 && m.kind !== 'hour' ? I.bigUnit(m.n, m.kind) : plural(m.n, m.kind) });
  }
  function renderMilestones() {
    var p = current();
    $('ms-empty').hidden = !!p; $('ms-body').hidden = !p;
    renderChips($('ms-chips'), false);
    if (!p) { return; }
    var now = A.now(), t = A.dayStamp(now), all = A.milestones(p, rule());
    msList = all.filter(function (m) { return A.dayStamp(m.date) >= t; }).slice(0, 14);
    var past = all.filter(function (m) { return A.dayStamp(m.date) < t; }).reverse();
    $('ms-next').innerHTML = msList.map(function (m, i) {
      var days = A.daysBetween(now, m.date);
      return '<li' + (days === 0 ? ' class="today"' : '') + '><div><b>' + msTitle(m) + '</b><span>' + cap(until(days)) + '</span><small>' + longDate(m.date) + '</small></div>' +
        '<button type="button" class="icon-btn" data-ms="' + i + '" aria-label="' + T('add_cal_x', { x: msTitle(m) }) + '">' + ICON_CAL + '</button></li>';
    }).join('');
    $('ms-past').innerHTML = past.map(function (m) { return '<li><div><b>' + msTitle(m) + '</b><small>' + dateText(m.date) + '</small></div></li>'; }).join('');
    document.querySelector('.past').hidden = !past.length;
  }

  /* ---------- tools ---------- */

  var tools = null;
  function initTools() {
    var now = A.now(), p = current(), others = S.data.people.filter(function (x) { return !p || x.id !== p.id; });
    var pick = function (x) { return x ? { y: x.y, m: x.m, d: x.d, name: x.name, self: x.self } : null; };
    tools = {
      onBirth: pick(p), onDate: { y: now.y + 1, m: 1, d: 1 }, cmpA: pick(p), cmpB: pick(others[0]),
      from: { y: now.y, m: now.m, d: now.d }, to: { y: now.y, m: 12, d: 31 },
      whenBirth: pick(p), event: null, petBirth: { y: now.y - 3, m: 1, d: 1 }, pet: 'cat'
    };
    var a = p && A.diff(p, now, rule());
    $('when-age').value = I.num(Math.max(18, Math.ceil(((a ? a.years : 0) + 1) / 10) * 10));
    if (now.m === 12) { tools.to = { y: now.y + 1, m: 12, d: 31 }; }
  }

  function renderTools() {
    if (!tools) { initTools(); }
    $$('.date-btn[data-date]').forEach(function (b) {
      var v = tools[b.dataset.date];
      b.innerHTML = v ? (v.name || v.self ? '<b>' + esc(chip(v)) + '</b> ' : '') + dateText(v) : T('choose');
      b.classList.toggle('unset', !v);
    });
    var on = $('answer-on'), a, html = '';
    if (!tools.onBirth) { html = '<p>' + T('on_need') + '</p>'; }
    else if (!(a = A.diff(strip(tools.onBirth), tools.onDate, rule()))) { html = '<p>' + T('on_before') + '</p>'; }
    else { html = '<strong>' + ymd(a.years, a.months, a.days) + '</strong><p>' + T('on_text', { date: midDate(tools.onDate), days: plural(a.totalDays, 'day') }) + '</p>'; }
    on.innerHTML = html;

    var x = tools.cmpA, y = tools.cmpB;
    if (!x || !y) { html = '<p>' + T('cmp_need') + '</p>'; }
    else {
      var gap = A.daysBetween(x, y);
      if (gap === 0) { html = '<strong>' + T('cmp_same') + '</strong><p>' + T('cmp_same_p', { date: midDate(x) }) + '</p>'; }
      else {
        var older = gap > 0 ? x : y, younger = gap > 0 ? y : x, d = A.diff(strip(older), strip(younger), rule());
        var label = function (q, key) { return q.name || q.self ? chip(q) : T(key); };
        html = '<strong>' + ymd(d.years, d.months, d.days) + '</strong><p>' + esc(cap(T('cmp_text', {
          a: label(older, older === x ? 'first' : 'second'), b: label(younger, younger === x ? 'first' : 'second'),
          aYou: older.self && !older.name, bYou: younger.self && !younger.name, days: plural(Math.abs(gap), 'day'), years: d.years
        }))) + '</p>';
      }
    }
    if (x && y && A.daysBetween(x, y)) {
      var both = A.daysBetween(x, y) > 0 ? [x, y] : [y, x];
      html += '<p>' + T('twice', { date: dateText(F.twice(both[0], both[1])) }) + '</p>';
    }
    $('answer-compare').innerHTML = html;

    var f = tools.from, t = tools.to, s = A.dayStamp(f) <= A.dayStamp(t) ? [f, t] : [t, f];
    var last = $('count-last').checked ? 1 : 0, n = A.daysBetween(s[0], s[1]) + last;
    var g = A.diff(strip(s[0]), A.fromStamp(A.dayStamp(s[1]) + last * A.DAY), 'feb28'), work = 0;
    for (var i = 0; i < n % 7; i++) { var wd = new Date(A.dayStamp(s[0]) + i * A.DAY).getUTCDay(); if (wd && wd < 6) { work++; } }
    work += Math.floor(n / 7) * 5;
    $('answer-days').innerHTML = '<strong>' + plural(n, 'day') + '</strong><p>' + T(n > 27 ? 'between_long' : 'between', {
      ymd: ymd(g.years, g.months, g.days), weeks: plural(Math.floor(n / 7), 'week') + (n % 7 ? T('and') + plural(n % 7, 'day') : ''), work: I.code === 'en' ? I.num(work) : plural(work, 'day')
    }) + '</p>';
    renderWhen(); renderEvents(); renderPet();
  }
  /* People may type with Bangla, Hindi or Arabic number keys. */
  function typedAge() {
    return parseInt($('when-age').value.replace(/[\u0660-\u0669\u06F0-\u06F9\u0966-\u096F\u09E6-\u09EF]/g, function (d) {
      var c = d.charCodeAt(0);
      return c - [0x9E6, 0x966, 0x6F0, 0x660].filter(function (zero) { return c >= zero; })[0];
    }), 10);
  }
  function renderWhen() {
    var b = tools.whenBirth, n = Math.min(150, typedAge()), html = '<p>' + T('on_need') + '</p>';
    if (b && n >= 0) {
      var date = A.birthdayIn(b, b.y + n, rule()), days = A.daysBetween(A.now(), date);
      html = '<strong>' + dateText(date) + '</strong><p>' + cap(T('when_p', { weekday: weekday(date), when: days < 0 ? ago(date) : until(days) })) + '</p>';
    }
    $('answer-when').innerHTML = html;
  }
  function ago(date) {
    var now = A.now(), g = A.diff(date, { y: now.y, m: now.m, d: now.d }, 'feb28');
    return T('ago', { x: g.years ? plural(g.years, 'year') : g.months ? plural(g.months, 'month') : plural(g.days, 'day') });
  }

  function renderPet() {
    radios($('pet-kinds'), 'pet', [['cat', T('cat')], ['small', T('dog_s')], ['medium', T('dog_m')], ['large', T('dog_l')]], tools.pet, function (v) { tools.pet = v; renderPet(); });
    var now = A.now(), b = tools.petBirth, a = A.diff(strip(b), now, 'feb28');
    $('answer-pet').innerHTML = !a ? '<p>' + T('e_future') + '</p>'
      : '<strong>' + T('pet_years', { age: plural(Math.round(F.petAge(tools.pet, a.totalSeconds / 86400 / 365.2425)), 'year') }) + '</strong><p>' + T('pet_real', { age: ymd(a.years, a.months, a.years ? 0 : a.days) }) + '</p>';
  }

  function renderEvents() {
    var now = A.now(), list = S.data.events.map(function (x) { var d = F.nextEvent(x, now); return { x: x, date: d, days: A.daysBetween(now, d) }; })
      .sort(function (p, q) { return (p.days < 0) - (q.days < 0) || (p.days < 0 ? q.days - p.days : p.days - q.days); });
    $('events-empty').hidden = !!list.length;
    $('event-name').placeholder = T('ev_ph');
    $('events').innerHTML = list.map(function (e) {
      return '<li><div><b>' + esc(e.x.name) + '</b><strong>' + (e.days < 0 ? T('ago', { x: plural(-e.days, 'day') }) : e.days < 2 ? cap(until(e.days)) : plural(e.days, 'day')) + '</strong><small>' + longDate(e.date) + '</small></div>' +
        (e.days >= 0 ? '<button type="button" class="icon-btn" data-ev-cal="' + e.x.id + '" aria-label="' + esc(T('add_cal_x', { x: e.x.name })) + '">' + ICON_CAL + '</button>' : '') +
        '<button type="button" class="icon-btn" data-ev-del="' + e.x.id + '" aria-label="' + esc(T('ev_del', { name: e.x.name })) + '">' + ICON_DEL + '</button></li>';
    }).join('');
  }
  function addEvent(e) {
    e.preventDefault();
    var name = $('event-name').value.trim(), d = tools.event, err = $('event-error');
    if (!name) { err.textContent = T('ev_need'); $('event-name').focus(); return; }
    if (!d) { err.textContent = T('choose'); return; }
    err.textContent = '';
    var ok = S.addEvent({ id: S.newId(), name: name, y: d.y, m: d.m, d: d.d, yearly: $('event-yearly').checked });
    $('event-name').value = ''; $('event-yearly').checked = false; tools.event = null;
    renderTools(); toast(T(ok ? 'ok_saved' : 'no_store'));
  }

  function strip(c) { return { y: c.y, m: c.m, d: c.d }; }

  function showTool(tab) {
    $$('[role="tab"]').forEach(function (t) {
      var on = t === tab;
      t.setAttribute('aria-selected', on); t.tabIndex = on ? 0 : -1; $(t.getAttribute('aria-controls')).hidden = !on;
    });
  }

  /* ---------- date wheels ---------- */

  var ROW = 44;
  function Wheel(name, items, onChange) {
    var box = document.createElement('div'), self = this, typed = '', typedAt = 0;
    box.className = 'wheel wheel-' + name; box.tabIndex = 0;
    box.setAttribute('role', 'spinbutton'); box.setAttribute('aria-label', T(name));
    this.box = box; this.items = items; this.index = 0; this.limit = items.length;
    box.innerHTML = '<div class="wheel-pad"></div>' + items.map(function (x, i) { return '<div class="wheel-item" data-i="' + i + '">' + x.label + '</div>'; }).join('') + '<div class="wheel-pad"></div>';
    this.rows = $$('.wheel-item', box);
    var wait = 0;
    box.addEventListener('scroll', function () {
      if (!box.clientHeight) { return; }
      var i = Math.max(0, Math.min(self.limit - 1, Math.round(box.scrollTop / ROW)));
      if (i !== self.index) { self.mark(i); clearTimeout(wait); wait = setTimeout(onChange, 60); }
    }, { passive: true });
    box.addEventListener('click', function (e) { var r = e.target.closest('.wheel-item'); if (r) { self.go(+r.dataset.i, true); } });
    box.addEventListener('keydown', function (e) {
      var step = { ArrowUp: -1, ArrowDown: 1, PageUp: -10, PageDown: 10, Home: -9999, End: 9999 }[e.key];
      if (step) { e.preventDefault(); self.go(Math.max(0, Math.min(self.limit - 1, self.index + step))); onChange(); return; }
      if (e.key.length === 1 && /[0-9a-z]/i.test(e.key) && !e.ctrlKey && !e.metaKey) {
        typed = Date.now() - typedAt < 1200 ? typed + e.key.toLowerCase() : e.key.toLowerCase(); typedAt = Date.now();
        var hit = self.items.findIndex(function (x, i) { return i < self.limit && (x.label.toLowerCase().indexOf(typed) === 0 || String(x.value).indexOf(typed) === 0); });
        if (hit > -1) { self.go(hit); onChange(); }
      }
    });
  }
  Wheel.prototype.mark = function (i) {
    if (this.rows[this.index]) { this.rows[this.index].classList.remove('on'); }
    this.index = i; this.rows[i].classList.add('on');
    this.box.setAttribute('aria-valuenow', this.items[i].value); this.box.setAttribute('aria-valuetext', this.items[i].label);
  };
  Wheel.prototype.go = function (i, smooth) {
    if (!smooth || calm.matches) { this.mark(i); this.box.scrollTop = i * ROW; } else { this.box.scrollTo({ top: i * ROW, behavior: 'smooth' }); }
  };
  Wheel.prototype.clamp = function (n) {
    this.limit = n;
    this.rows.forEach(function (r, i) { r.hidden = i >= n; });
    if (this.index >= n) { this.go(n - 1); }
  };

  function DateWheels(box, onChange) {
    var self = this, years = [], days = [], i;
    for (i = 1900; i <= 2100; i++) { years.push({ value: i, label: I.num(i, { useGrouping: false }) }); }
    for (i = 1; i <= 31; i++) { days.push({ value: i, label: I.num(i) }); }
    var change = function () { self.fit(); onChange(self.value()); };
    this.w = {
      d: new Wheel('day', days, change),
      m: new Wheel('month', A.MONTHS.map(function (m, k) { return { value: k + 1, label: cap(I.date(Date.UTC(2000, k, 15), { month: 'long' })) }; }), change),
      y: new Wheel('year', years, change)
    };
    box.textContent = '';
    order.split('').forEach(function (k) { box.appendChild(self.w[k].box); });
  }
  DateWheels.prototype.value = function () { return { y: 1900 + this.w.y.index, m: this.w.m.index + 1, d: this.w.d.index + 1 }; };
  DateWheels.prototype.fit = function () { this.w.d.clamp(A.daysIn(1900 + this.w.y.index, this.w.m.index + 1)); };
  DateWheels.prototype.set = function (c, maxYear) {
    this.w.y.clamp((maxYear || 2100) - 1900 + 1);
    this.w.y.go(Math.min(c.y, maxYear || 2100) - 1900); this.w.m.go(c.m - 1);
    this.w.d.clamp(A.daysIn(c.y, c.m)); this.w.d.go(c.d - 1);
  };

  /* ---------- sheets ---------- */

  function open(id) {
    var d = $(id);
    if (!d.open) { d.showModal(); d.scrollTop = 0; }
  }
  function close(id) { if ($(id).open) { $(id).close(); } }

  /* ---------- birthday form ---------- */

  var birthWheels, dateWheels;
  function buildWheels() {
    birthWheels = new DateWheels($('birth-wheels'), describeBirth);
    dateWheels = new DateWheels($('date-wheels'), describeDate);
  }

  function describeBirth(c) {
    $('birth-picked').textContent = longDate(c);
    if (A.dayStamp(c) <= A.dayStamp(A.now())) { $('birth-error').textContent = ''; }
  }
  function describeDate(c) { $('date-picked').textContent = longDate(c); }

  function fillForm(mode, p) {
    form = { mode: mode, person: p || null };
    var start = p || { y: 2000, m: 1, d: 1 }, hasTime = !!p && p.h !== undefined, saved = mode === 'edit';
    $('birth-error').textContent = '';
    $('birth-name').value = p ? p.name : '';
    $('birth-has-time').checked = hasTime; $('birth-time-field').hidden = !hasTime;
    $('birth-time').value = hasTime ? ('0' + p.h).slice(-2) + ':' + ('0' + p.mi).slice(-2) : '12:00';
    $('birth-keep-row').hidden = mode === 'first' || saved;
    $('birth-keep').checked = mode === 'keep';
    $('birth-name-label').textContent = T(mode === 'first' || (p && p.self) ? 'your_name' : 'name');
    $('birth-delete').hidden = !saved; $('birth-note').value = p && p.note || ''; $('birth-note').placeholder = T('note_ph');
    $('birth-submit').textContent = T({ first: 'calc_mine', edit: 'save_changes', keep: 'save_birthday', once: 'calc' }[mode]);
    $('birth-title').textContent = T({ first: 'dob', edit: 'edit_birthday', keep: 'add_birthday', once: 'another' }[mode]);
    nameHint();
    birthWheels.set(start, A.now().y); describeBirth(birthWheels.value());
  }
  function nameHint() {
    $('birth-note-field').hidden = form.mode === 'first' || (form.mode !== 'edit' && !$('birth-keep').checked) || !!(form.person && form.person.self);
    var optional = form.mode === 'first' || form.mode === 'edit' && form.person.self || !$('birth-keep').checked && form.mode !== 'edit';
    $('birth-name').placeholder = optional ? T('optional') : '';
  }
  function openForm(mode, p) {
    var f = $('birth-form'), sheet = $('form-sheet');
    if (f.parentNode !== sheet) { sheet.appendChild(f); }
    open('birth-sheet'); fillForm(mode, p);
  }
  function openFirstRun() {
    var f = $('birth-form'), home = $('form-home');
    if (f.parentNode !== home) { home.appendChild(f); }
    if (view === 'age') { fillForm('first', null); }
  }

  function submitForm(e) {
    e.preventDefault();
    var c = birthWheels.value(), name = $('birth-name').value.trim(), err = $('birth-error');
    var keep = form.mode === 'first' || form.mode === 'edit' || $('birth-keep').checked;
    var self = form.mode === 'first' || !!(form.mode === 'edit' && form.person.self);
    if ($('birth-has-time').checked) {
      var t = $('birth-time').value.split(':');
      if (t.length < 2) { err.textContent = T('e_time'); return; }
      c.h = +t[0]; c.mi = +t[1];
    }
    if (A.stamp(c) > A.stamp(A.now())) { err.textContent = T('e_future'); return; }
    if (keep && !self && !name) { err.textContent = T('e_name'); $('birth-name').focus(); return; }
    c.id = form.mode === 'edit' ? form.person.id : S.newId(); c.name = name; c.self = self; c.note = $('birth-note-field').hidden ? '' : $('birth-note').value.trim();
    var p = S.person(c), wasFirst = form.mode === 'first', edited = form.mode === 'edit';
    close('birth-sheet');
    if (!keep) { draft = p; go('age'); renderAll(true); refreshSky(); window.scrollTo(0, 0); return; }
    var ok = S.upsert(p); draft = null; tools = null;
    S.data.current = p.id; S.save();
    if (view === 'people' && !wasFirst) { renderAll(false); } else { renderAll(true); window.scrollTo(0, 0); }
    refreshSky();
    toast(T(!ok ? 'no_store' : edited ? 'ok_changes' : 'ok_saved'));
  }

  function deletePerson() {
    var gone = S.remove(form.person.id);
    close('birth-sheet'); tools = null; renderAll(false); refreshSky();
    if (gone) {
      toast(T('deleted', { name: gone.person.name || T('your_bd') }), T('undo'), function () {
        S.restoreAt(gone); if (!S.data.current) { S.data.current = gone.person.id; S.save(); }
        renderAll(false);
      });
    }
  }

  /* ---------- date picker for tools ---------- */

  var picking = null;
  function pickDate(key) {
    picking = key;
    var isBirth = /onBirth|cmpA|cmpB|whenBirth/.test(key), v = tools[key] || (key === 'event' ? A.now() : { y: 2000, m: 1, d: 1 });
    $('date-title').textContent = T(isBirth ? 'dob' : key === 'petBirth' ? 'pet_dob' : 'choose');
    $('date-people').hidden = !isBirth || !S.data.people.length;
    $('date-people').innerHTML = S.data.people.map(function (p) { return '<button type="button" class="chip" data-use="' + p.id + '">' + esc(chip(p)) + '</button>'; }).join('');
    open('date-sheet'); dateWheels.set(v, isBirth || key === 'petBirth' ? A.now().y : 2100); describeDate(dateWheels.value());
  }

  /* ---------- sky ---------- */

  var GLYPH = {
    sun: '<circle cx="12" cy="12" r="4.200" fill="currentColor" stroke="none"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.600 5.600 7 7M17 17l1.400 1.400M18.400 5.600 17 7M7 17l-1.400 1.400"/>',
    moon: '<path d="M19.500 14.500A8 8 0 0 1 9.500 4.500a8 8 0 1 0 10 10z" fill="currentColor" stroke="none"/>',
    cloud: '<path d="M7 18.500a4 4 0 0 1-.500-8 5.500 5.500 0 0 1 10.700-.700A4.400 4.400 0 0 1 17 18.500z"/>',
    rain: '<path d="M7 14.500a4 4 0 0 1-.500-8 5.500 5.500 0 0 1 10.700-.700A4.400 4.400 0 0 1 17 14.500M8.500 17.500l-1 3M12.500 17.500l-1 3M16.500 17.500l-1 3"/>',
    storm: '<path d="M7 14.500a4 4 0 0 1-.500-8 5.500 5.500 0 0 1 10.700-.700A4.400 4.400 0 0 1 17 14.500M13 11.500l-2.500 4h3l-2 4.500"/>',
    snow: '<path d="M12 3v18M4.200 7.500l15.600 9M19.800 7.500l-15.600 9"/>',
    fog: '<path d="M4 8h16M6 12h12M4 16h16"/>'
  };

  function refreshSky() {
    var p = current(), party = !!p && A.nextBirthday(p, A.now(), rule()).isToday;
    skyNow = Sky.update({ party: party });
    var g = { cloudy: 'cloud', rain: 'rain', storm: 'storm', snow: 'snow', fog: 'fog' }[skyNow.weather] || (/night|dusk|dawn/.test(skyNow.mood) ? 'moon' : 'sun');
    $('chip-icon').innerHTML = '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true">' + GLYPH[g] + '</svg>';
    $('chip-text').textContent = skyNow.live ? degrees(skyNow.live.temp) : T(skyNow.mood);
  }
  function degrees(c) {
    var f = ['US', 'LR', 'BS', 'BZ', 'KY', 'PW', 'FM', 'MH'].indexOf(skyNow.region.code) > -1;
    return I.num(Math.round(f ? c * 9 / 5 + 32 : c)) + (f ? '°F' : '°C');
  }

  function radios(box, name, items, value, onPick, swatch) {
    box.innerHTML = items.map(function (x) {
      return '<label class="' + (swatch ? 'mood' : 'option') + '"><input type="radio" name="' + name + '" value="' + x[0] + '"' + (x[0] === value ? ' checked' : '') + '>' + (swatch ? swatch(x[0]) : '') + '<span>' + x[1] + '</span></label>';
    }).join('');
    box.onchange = function (e) { onPick(e.target.value); };
  }

  function openSky() {
    var s = S.data.settings, now = A.now(), where = skyNow.region.country;
    if (I.code === 'en' && /^(US|GB|NL|PH|AE|DO|CF|CD|CG|MV|BS|GM|KM|MH|SB|KY|FO|TC|VG|VI)$/.test(skyNow.region.code)) { where = 'the ' + where.replace(/^The /, ''); }
    if (I.code !== 'en' && where) { try { where = new Intl.DisplayNames([I.locale()], { type: 'region' }).of(skyNow.region.code); } catch (e) { /* keep the English name */ } }
    $('sky-lead').textContent = T(where ? 'sky_lead_in' : 'sky_lead', { time: timeText(now.h, now.mi), place: where });
    var moods = ['auto'].concat(Object.keys(Sky.MOODS)).map(function (k) { return [k, T(k)]; });
    radios($('moods'), 'mood', moods, Sky.MOODS[s.sky] ? s.sky : 'auto', function (v) { s.sky = v; S.save(); refreshSky(); }, function (k) {
      var c = k === 'auto' ? null : Sky.MOODS[k];
      return '<i style="background:' + (c ? 'linear-gradient(' + c.s.join(',') + ')' : 'linear-gradient(100deg,#7CC3E6 0 33%,#A03868 33% 66%,#0C1A3E 66%)') + '"></i>';
    });
    var kinds = ['auto', 'clear', 'cloudy', 'rain', 'storm', 'snow', 'fog'].map(function (k) { return [k, T(k)]; });
    radios($('weathers'), 'weather', kinds, Sky.WEATHER_LABEL[s.weather] ? s.weather : 'auto', function (v) { s.weather = v; S.save(); refreshSky(); });
    if ($('live-weather')) { $('live-weather').checked = s.live; }
    open('sky-sheet');
  }

  function note(t) { if ($('live-note')) { $('live-note').textContent = t || T('live_note'); } }

  function setLive(on) {
    var s = S.data.settings;
    if (!on) { s.live = false; s.place = null; S.data.lastWeather = null; S.save(); note(); refreshSky(); return; }
    if (!navigator.geolocation) { $('live-weather').checked = false; note(T('live_none')); return; }
    note(T('live_find'));
    navigator.geolocation.getCurrentPosition(function (pos) {
      s.live = true; s.weather = 'auto';
      s.place = { lat: Math.round(pos.coords.latitude * 100) / 100, lon: Math.round(pos.coords.longitude * 100) / 100 };
      S.save(); loadWeather(true);
    }, function (e) {
      $('live-weather').checked = false;
      note(e.code === 1 ? T('live_block') : T('live_fail'));
    }, { timeout: 15000, maximumAge: 600000 });
  }

  function loadWeather(tell) {
    var s = S.data.settings, w = S.data.lastWeather;
    if (!config.weatherApi || !s.live || !s.place || (!tell && w && Date.now() - w.at < 30 * 60000)) { return; }
    Sky.fetchWeather(config.weatherApi).then(function () {
      refreshSky();
      if (tell) { note(T('live_on', { kind: T(S.data.lastWeather.kind).toLowerCase(), temp: degrees(S.data.lastWeather.temp) })); if ($('sky-sheet').open) { openSky(); } }
    }).catch(function () {
      if (tell) { note(T('live_later')); }
    });
  }

  /* ---------- settings ---------- */

  function openSettings() {
    var s = S.data.settings;
    radios($('clock-options'), 'clock', [['auto', T('c_auto')], ['12', T('c_12')], ['24', T('c_24')]], s.clock, function (v) { s.clock = v; S.save(); renderAll(false); });
    radios($('leap-options'), 'leap', [['feb28', dayMonth({ y: 2001, m: 2, d: 28 })], ['mar1', dayMonth({ y: 2001, m: 3, d: 1 })]], rule(), function (v) { s.leap = v; S.save(); renderAll(false); });
    var standalone = window.matchMedia('(display-mode: standalone)').matches || navigator.standalone;
    $('install-ios').hidden = standalone || !/iPhone|iPad|iPod/.test(navigator.userAgent);
    open('settings-sheet');
  }

  function download(name, blob) {
    if (AC.native) { AC.native.save(name, blob); return; }
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 10000);
  }
  function calendar(ev, name) {
    if (AC.native) { AC.native.calendar(ev); return; }
    download(name + '.ics', new Blob([A.ics(ev)], { type: 'text/calendar' })); toast(T('ics'));
  }

  /* ---------- share picture ---------- */

  var picture = null, FONTS = '"Mona Sans", "Anek Bangla", "Anek Devanagari", "Alexandria", system-ui, sans-serif';
  function makePicture() {
    var p = current(), a = A.diff(p, A.now(), rule()), n = A.nextBirthday(p, A.now(), rule()), big = bigNumber(a), W = 1080, H = 1350;
    var c = document.createElement('canvas'), g = c.getContext('2d'), pal = Sky.palette(skyNow.mood, skyNow.weather);
    c.width = W; c.height = H;
    var load = document.fonts ? Promise.all(['800 100px', '700 40px', '500 40px'].map(function (f) { return document.fonts.load(f + ' ' + FONTS + ', "Anek Bangla Digits"', $('hero-rest').textContent + T('share_title') + I.num(1234567890)); })) : Promise.resolve();
    return load.then(function () {
      var bg = g.createLinearGradient(0, 0, 0, H);
      bg.addColorStop(0, pal.s[0]); bg.addColorStop(0.5, pal.s[1]); bg.addColorStop(0.88, pal.s[2]);
      g.fillStyle = bg; g.fillRect(0, 0, W, H);
      g.fillStyle = pal.hill; g.beginPath(); g.moveTo(0, 1130); g.bezierCurveTo(260, 1030, 420, 1190, 660, 1110); g.bezierCurveTo(850, 1050, 960, 1100, W, 1080); g.lineTo(W, H); g.lineTo(0, H); g.fill();
      g.fillStyle = pal.ground; g.beginPath(); g.moveTo(0, 1200); g.bezierCurveTo(300, 1120, 700, 1250, W, 1150); g.lineTo(W, H); g.lineTo(0, H); g.fill();
      Orbit.draw(g, I.num(big.n), n.progress, 72, 300, 2.6, { ink: pal.skyInk, accent: pal.accent });
      g.textAlign = 'center'; g.direction = document.documentElement.dir; g.fillStyle = pal.skyInk;
      function text(t, y, size, weight) {
        g.font = weight + ' ' + size + 'px ' + FONTS;
        while (g.measureText(t).width > W - 120 && size > 24) { size -= 2; g.font = weight + ' ' + size + 'px ' + FONTS; }
        g.fillText(t, W / 2, y);
      }
      if (p.name || p.self) { text(p.name ? T('pic_name', { name: p.name }) : T('pic_self'), 270, 60, 700); }
      text($('hero-rest').textContent, 930, 50, 700);
      text(T('pic_days', { days: plural(a.totalDays, 'day') }), 1000, 38, 500);
      g.fillStyle = pal.ink; text(config.name, 1290, 32, 600);
      return new Promise(function (ok) { c.toBlob(ok, 'image/png'); });
    });
  }

  function openShare() {
    makePicture().then(function (blob) {
      picture = new File([blob], 'my-age.png', { type: 'image/png' });
      var img = $('share-image');
      if (img.src) { URL.revokeObjectURL(img.src); }
      img.src = URL.createObjectURL(blob); img.alt = $('hero-sr').textContent;
      $('share-send').hidden = !(navigator.canShare && navigator.canShare({ files: [picture] }));
      open('share-sheet');
    });
  }

  /* ---------- toast ---------- */

  var toastTimer = 0;
  function toast(text, action, fn, stay) {
    var t = $('toast');
    clearTimeout(toastTimer);
    t.innerHTML = '<span>' + esc(text) + '</span>' + (action ? '<button type="button">' + esc(action) + '</button>' : '');
    if (action) { t.querySelector('button').onclick = function () { t.classList.remove('show'); fn(); }; }
    t.classList.add('show');
    if (!stay) { toastTimer = setTimeout(function () { t.classList.remove('show'); }, action ? 7000 : 3200); }
  }

  /* ---------- language ---------- */

  function setLanguage(code) {
    var age = typedAge();
    I.use(code); I.apply();
    if (age) { $('when-age').value = I.num(age); }
    $$('.lang-name').forEach(function (x) { x.textContent = I.LANGS[I.code].name; });
    $('totals').textContent = ''; $('hero-rest').textContent = ''; $('hero-orbit').textContent = '';
    buildWheels();
  }
  function openLanguage() {
    radios($('languages'), 'lang', Object.keys(I.LANGS).map(function (k) { return [k, I.LANGS[k].name]; }), I.code, function (v) {
      var typed = $('birth-name').value, date = birthWheels.value();
      S.data.settings.lang = v; S.save(); setLanguage(v);
      show(view); refreshSky();
      if (!current()) { $('birth-name').value = typed; birthWheels.set(date, A.now().y); describeBirth(birthWheels.value()); }
      if ($('settings-sheet').open) { openSettings(); }
      setTimeout(function () { close('language-sheet'); }, 220);
    });
    open('language-sheet');
  }

  /* ---------- navigation ---------- */

  function show(name) {
    if (VIEWS.indexOf(name) < 0) { name = 'age'; }
    view = name; document.body.dataset.view = name;
    VIEWS.forEach(function (v) { $('view-' + v).hidden = v !== name; });
    $$('#tabs a').forEach(function (a) { if (a.dataset.tab === name) { a.setAttribute('aria-current', 'page'); } else { a.removeAttribute('aria-current'); } });
    $('hero-title').hidden = name === 'age'; $('hero-title').textContent = T(name);
    renderAll(false); window.scrollTo(0, 0); Sky.resize();
  }
  function go(name) {
    if (name === view) { return; }
    try { history.pushState({ view: name }, '', '#' + name); } catch (e) { /* not available inside some previews */ }
    show(name);
  }

  function renderAll(animate) {
    if (view === 'age') { renderAge(animate); }
    else {
      $('hero-ask').hidden = true; $('hero-age').hidden = true;
      if (view === 'people') { renderPeople(); }
      if (view === 'milestones') { renderMilestones(); }
      if (view === 'tools') { renderTools(); }
    }
  }

  /* ---------- wiring ---------- */

  document.addEventListener('click', function (e) {
    var t = e.target.closest('button, a');
    if (!t) { if (e.target.matches('dialog.sheet')) { e.target.close(); } return; }
    var d = t.dataset;
    if (d.tab) { e.preventDefault(); if (d.tab === view) { window.scrollTo({ top: 0, behavior: calm.matches ? 'auto' : 'smooth' }); } else { go(d.tab); } }
    else if (d.go) { go(d.go); }
    else if (d.open === 'sky-sheet') { note(); openSky(); }
    else if (d.open === 'settings-sheet') { openSettings(); }
    else if (d.open === 'language-sheet') { openLanguage(); }
    else if ('close' in d) { t.closest('dialog').close(); }
    else if (d.person) { select(d.person, view === 'age'); }
    else if (d.show) { draft = null; S.data.current = d.show; S.save(); go('age'); renderAge(true); refreshSky(); }
    else if (d.edit) { openForm('edit', S.find(d.edit)); }
    else if (d.date) { pickDate(d.date); }
    else if (d.use) { var u = S.find(d.use); tools[picking] = { y: u.y, m: u.m, d: u.d, name: u.name, self: u.self }; close('date-sheet'); renderTools(); }
    else if (d.ms) {
      var m = msList[+d.ms], p = current();
      calendar({ title: (p.self || !p.name ? '' : p.name + ': ') + msTitle(m), date: m.date }, 'milestone');
    }
    else if (d.evDel) {
      var gone = S.removeEvent(d.evDel); renderEvents();
      toast(T('deleted', { name: gone.event.name }), T('undo'), function () { S.restoreEvent(gone); renderEvents(); });
    }
    else if (d.evCal) {
      var ev = S.data.events.filter(function (x) { return x.id === d.evCal; })[0];
      calendar({ title: ev.name, date: F.nextEvent(ev, A.now()), yearly: ev.yearly, leapDay: ev.m === 2 && ev.d === 29, rule: 'feb28' }, 'countdown');
    }
    else if ('install' in d) { install(); }
    else if (t.id === 'another') { openForm('once', null); }
    else if (t.id === 'add-time') { openForm(draft ? 'once' : 'edit', current()); $('birth-has-time').checked = true; $('birth-time-field').hidden = false; $('birth-time').focus(); }
    else if (t.getAttribute('role') === 'tab') { showTool(t); }
  });

  $('birth-form').addEventListener('submit', submitForm);
  $('birth-delete').onclick = deletePerson;
  $('birth-keep').onchange = nameHint;
  $('birth-has-time').onchange = function (e) { $('birth-time-field').hidden = !e.target.checked; };
  $('add-person').onclick = function () { openForm('keep', null); };
  $('save-draft').onclick = function () { openForm('keep', draft); $('birth-name').focus(); };
  $('birth-sheet').addEventListener('close', function () { if (!current() && view === 'age') { openFirstRun(); } });
  $('add-birthday').onclick = function () {
    var p = current(), n = A.nextBirthday(p, A.now(), rule());
    calendar({ title: say('ics', p), date: n.date, yearly: true, leapDay: p.m === 2 && p.d === 29, rule: rule() }, 'birthday');
  };
  $('share').onclick = openShare;
  $('wish').onclick = function () { openWish(current()); };
  $('wish-send').onclick = function () { navigator.share({ text: $('wish-text').value }).catch(function () { /* user closed the share menu */ }); };
  $('wish-copy').onclick = function () { copyText($('wish-text').value).then(function () { close('wish-sheet'); toast(T('copied')); }); };
  $('edit-note').onclick = function () { openForm('edit', current()); $('birth-note').focus(); };
  $('event-form').addEventListener('submit', addEvent);
  $('when-age').oninput = renderWhen;
  $('when-less').onclick = function () { stepAge(-1); };
  $('when-more').onclick = function () { stepAge(1); };
  function stepAge(n) { $('when-age').value = I.num(Math.max(1, Math.min(150, (typedAge() || 0) + n))); renderWhen(); }
  $('share-send').onclick = function () { navigator.share({ files: [picture], title: config.name }).catch(function () { /* user closed the share menu */ }); };
  $('share-save').onclick = function () { download('my-age.png', picture); if (!AC.native) { toast(T('ok_pic')); } };
  $('date-done').onclick = function () { tools[picking] = dateWheels.value(); close('date-sheet'); renderTools(); };
  $('count-last').onchange = renderTools;
  document.querySelector('.segments').addEventListener('keydown', function (e) {
    var step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -3, ArrowDown: 3 }[e.key], tabs = $$('[role="tab"]');
    if (step) { e.preventDefault(); if (document.documentElement.dir === 'rtl' && Math.abs(step) === 1) { step = -step; } }
    if (step) { var n = tabs[(tabs.indexOf(document.activeElement) + step + tabs.length) % tabs.length]; showTool(n); n.focus(); }
  });
  if ($('live-weather')) { $('live-weather').onchange = function (e) { setLive(e.target.checked); }; }

  $('backup').onclick = function () {
    var n = A.now();
    download('agesky-backup-' + n.y + '-' + ('0' + n.m).slice(-2) + '-' + ('0' + n.d).slice(-2) + '.json', new Blob([S.exportText()], { type: 'application/json' }));
    if (!AC.native) { toast(T('ok_backup')); }
  };
  $('restore').onclick = function () { $('restore-file').click(); };
  $('restore-file').onchange = function (e) {
    var f = e.target.files[0]; e.target.value = '';
    if (!f) { return; }
    f.text().then(function (text) {
      var n = S.importText(text);
      tools = null; close('settings-sheet'); renderAll(false); refreshSky();
      toast(n ? T('restored', { n: I.num(n) }) : T('restored_none'));
    }).catch(function () { close('settings-sheet'); toast(T('bad_file')); });
  };
  $('wipe').onclick = function () { close('settings-sheet'); open('confirm-sheet'); };
  $('confirm-wipe').onclick = function () { S.wipe(); draft = null; tools = null; close('confirm-sheet'); setLanguage(S.data.settings.lang); go('age'); renderAll(false); refreshSky(); toast(T('wiped')); };

  window.addEventListener('popstate', function () { $$('dialog[open]').forEach(function (d) { d.close(); }); show(location.hash.slice(1) || 'age'); });

  /* ---------- install and updates ---------- */

  var installer = null;
  function install() {
    if (!installer) { return; }
    installer.prompt();
    installer.userChoice.then(function () { installer = null; $('install').hidden = true; $('install-row').hidden = true; });
  }
  window.addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); installer = e; $('install').hidden = false; $('install-row').hidden = false; });
  window.addEventListener('appinstalled', function () { $('install').hidden = true; $('install-row').hidden = true; });

  if (config.worker && 'serviceWorker' in navigator && window.isSecureContext) {
    var hadWorker = !!navigator.serviceWorker.controller, reloading = false;
    navigator.serviceWorker.register(config.worker).then(function (reg) {
      function offer(w) { toast(T('update'), T('update_btn'), function () { w.postMessage('update-now'); }, true); }
      if (reg.waiting && hadWorker) { offer(reg.waiting); }
      reg.addEventListener('updatefound', function () {
        var w = reg.installing;
        w.addEventListener('statechange', function () { if (w.state === 'installed' && navigator.serviceWorker.controller) { offer(w); } });
      });
    }).catch(function () { /* the app still works, just not offline */ });
    navigator.serviceWorker.addEventListener('controllerchange', function () { if (hadWorker && !reloading) { reloading = true; location.reload(); } });
  }

  /* ---------- start ---------- */

  function dayKey() { var n = A.now(); return n.y + '-' + n.m + '-' + n.d; }
  function heartbeat() {
    if (document.hidden) { return; }
    if (dayKey() !== today) { today = dayKey(); renderAll(false); refreshSky(); }
    tick();
  }

  setLanguage(S.data.settings.lang);
  Sky.start(); today = dayKey(); refreshSky();
  show(location.hash.slice(1) || 'age');
  if (view === 'age' && current()) { renderAge(true); }
  setInterval(heartbeat, 1000);
  setInterval(function () { if (!document.hidden) { refreshSky(); loadWeather(); } }, 60000);
  document.addEventListener('visibilitychange', function () { if (!document.hidden) { heartbeat(); refreshSky(); loadWeather(); } });
  window.addEventListener('online', function () { loadWeather(); });
  loadWeather();
  AC.app = { toast: toast, milestone: msTitle, time: timeText, date: longDate, show: go, refresh: function () { today = dayKey(); renderAll(false); refreshSky(); } };
  document.documentElement.classList.add('ready');
  setTimeout(greet, 1500);
})();
