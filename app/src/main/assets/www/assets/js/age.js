/* Age arithmetic. No DOM and no network, so it can be tested and reused on its own.
   Dates are plain calendar dates { y, m (1-12), d, h?, mi? } in the user's local time. */
window.AC = window.AC || {};

AC.age = (function () {
  'use strict';

  var DAY = 86400000;
  var MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July',
    'August', 'September', 'October', 'November', 'December'];
  var WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

  function isLeap(y) { return (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0; }
  function daysIn(y, m) { return m === 2 ? (isLeap(y) ? 29 : 28) : [4, 6, 9, 11].indexOf(m) > -1 ? 30 : 31; }

  /* Calendar date as milliseconds on a clock without daylight-saving jumps. */
  function stamp(c) { return Date.UTC(c.y, c.m - 1, c.d, c.h || 0, c.mi || 0, c.s || 0); }
  function dayStamp(c) { return Date.UTC(c.y, c.m - 1, c.d); }
  function fromStamp(ms) {
    var t = new Date(ms);
    return {
      y: t.getUTCFullYear(), m: t.getUTCMonth() + 1, d: t.getUTCDate(),
      h: t.getUTCHours(), mi: t.getUTCMinutes(), s: t.getUTCSeconds()
    };
  }
  function now(date) {
    var t = date || new Date();
    return { y: t.getFullYear(), m: t.getMonth() + 1, d: t.getDate(), h: t.getHours(), mi: t.getMinutes(), s: t.getSeconds() };
  }

  /* n months after a birth date. The 31st falls back to the last day of short months;
     29 February follows the chosen rule ('feb28' or 'mar1') in common years. */
  function addMonths(b, n, rule) {
    var t = b.y * 12 + (b.m - 1) + n;
    var y = Math.floor(t / 12), m = t - y * 12 + 1, dim = daysIn(y, m), d = b.d;
    if (d > dim) {
      if (b.m === 2 && b.d === 29 && m === 2 && rule === 'mar1') { m = 3; d = 1; } else { d = dim; }
    }
    return { y: y, m: m, d: d, h: b.h || 0, mi: b.mi || 0 };
  }

  /* Exact age as years, months, days, hours, minutes, seconds. Null if the birth is in the future. */
  function diff(b, at, rule) {
    var end = stamp(at), start = stamp(b);
    if (end < start) { return null; }
    var n = (at.y - b.y) * 12 + (at.m - b.m);
    while (stamp(addMonths(b, n, rule)) > end) { n--; }
    var rest = end - stamp(addMonths(b, n, rule));
    var days = Math.floor(rest / DAY); rest -= days * DAY;
    var secs = Math.floor((end - start) / 1000);
    return {
      years: Math.floor(n / 12), months: n % 12, days: days,
      hours: Math.floor(rest / 3600000), minutes: Math.floor(rest / 60000) % 60, seconds: Math.floor(rest / 1000) % 60,
      totalMonths: n, totalSeconds: secs, totalMinutes: Math.floor(secs / 60), totalHours: Math.floor(secs / 3600),
      totalDays: Math.floor(secs / 86400), totalWeeks: Math.floor(secs / 604800)
    };
  }

  function birthdayIn(b, y, rule) {
    var r = addMonths({ y: b.y, m: b.m, d: b.d }, (y - b.y) * 12, rule);
    return { y: r.y, m: r.m, d: r.d };
  }

  function nextBirthday(b, at, rule) {
    var today = dayStamp(at), y = at.y, date = birthdayIn(b, y, rule);
    if (dayStamp(date) < today || y === b.y) {
      if (!(y === b.y && dayStamp(date) > today)) { y++; date = birthdayIn(b, y, rule); }
    }
    var prev = birthdayIn(b, y - 1, rule);
    var isToday = dayStamp(date) === today;
    var from = isToday ? dayStamp(date) : dayStamp(prev);
    var to = isToday ? dayStamp(birthdayIn(b, y + 1, rule)) : dayStamp(date);
    var clock = Date.UTC(at.y, at.m - 1, at.d, at.h || 0, at.mi || 0, at.s || 0);
    return {
      date: date, turning: y - b.y, days: Math.round((dayStamp(date) - today) / DAY), isToday: isToday,
      progress: Math.max(0, Math.min(0.9999, (clock - from) / (to - from)))
    };
  }

  function daysBetween(a, b) { return Math.round((dayStamp(b) - dayStamp(a)) / DAY); }
  function weekday(c) { return WEEKDAYS[new Date(dayStamp(c)).getUTCDay()]; }
  function dayOfYear(c) { return daysBetween({ y: c.y, m: 1, d: 1 }, c) + 1; }

  function leapDays(b, at) {
    var n = 0;
    for (var y = b.y; y <= at.y; y++) {
      if (isLeap(y)) {
        var t = Date.UTC(y, 1, 29);
        if (t >= dayStamp(b) && t <= dayStamp(at)) { n++; }
      }
    }
    return n;
  }

  /* Moon: mean synodic month from the new moon of 6 January 2000. Good to within about half a day. */
  var SYNODIC = 29.530588853, NEW_MOON = Date.UTC(2000, 0, 6, 18, 14);
  function moonPhase(ms) {
    var x = ((ms - NEW_MOON) / DAY / SYNODIC) % 1;
    return x < 0 ? x + 1 : x;
  }
  function moonName(p) {
    var names = ['new moon', 'waxing crescent moon', 'first quarter moon', 'waxing gibbous moon',
      'full moon', 'waning gibbous moon', 'last quarter moon', 'waning crescent moon'];
    return names[Math.round(p * 8) % 8];
  }
  function fullMoons(b, at) {
    function count(ms) { return Math.floor((ms - NEW_MOON) / DAY / SYNODIC - 0.5); }
    return Math.max(0, count(stamp(at)) - count(stamp(b)));
  }

  function starSign(m, d) {
    var s = [[1, 20, 'Aquarius'], [2, 19, 'Pisces'], [3, 21, 'Aries'], [4, 20, 'Taurus'], [5, 21, 'Gemini'],
      [6, 21, 'Cancer'], [7, 23, 'Leo'], [8, 23, 'Virgo'], [9, 23, 'Libra'], [10, 23, 'Scorpio'],
      [11, 22, 'Sagittarius'], [12, 22, 'Capricorn']];
    var out = 'Capricorn';
    s.forEach(function (x) { if (m > x[0] || (m === x[0] && d >= x[1])) { out = x[2]; } });
    return out;
  }

  /* The Chinese year starts in January or February, so the browser's own Chinese calendar decides it. */
  function chineseZodiac(b) {
    var animals = ['Rat', 'Ox', 'Tiger', 'Rabbit', 'Dragon', 'Snake', 'Horse', 'Goat', 'Monkey', 'Rooster', 'Dog', 'Pig'];
    var year = null;
    try {
      var parts = new Intl.DateTimeFormat('en-u-ca-chinese', { year: 'numeric', timeZone: 'UTC' })
        .formatToParts(new Date(Date.UTC(b.y, b.m - 1, b.d, 12)));
      parts.forEach(function (p) { if (p.type === 'relatedYear') { year = parseInt(p.value, 10); } });
    } catch (e) { /* older browsers */ }
    if (!year) {
      if (b.m < 3) { return null; }
      year = b.y;
    }
    return animals[(((year - 4) % 12) + 12) % 12];
  }

  function birthstone(m) {
    return ['Garnet', 'Amethyst', 'Aquamarine', 'Diamond', 'Emerald', 'Pearl', 'Ruby', 'Peridot',
      'Sapphire', 'Opal', 'Topaz', 'Turquoise'][m - 1];
  }

  function generation(y) {
    var g = [[2025, 'Generation Beta'], [2013, 'Generation Alpha'], [1997, 'Generation Z'], [1981, 'Millennial'],
      [1965, 'Generation X'], [1946, 'Baby boomer'], [1928, 'Silent Generation'], [1901, 'Greatest Generation']];
    for (var i = 0; i < g.length; i++) { if (y >= g[i][0]) { return g[i][1]; } }
    return 'Lost Generation';
  }

  /* Orbital periods in Earth days. */
  var PLANETS = [
    { name: 'Mercury', period: 87.969, size: 26, tint: '#A9A29A' },
    { name: 'Venus', period: 224.701, size: 40, tint: '#E3B778' },
    { name: 'Mars', period: 686.98, size: 32, tint: '#D2603A' },
    { name: 'Jupiter', period: 4332.59, size: 76, tint: '#CFA27C' },
    { name: 'Saturn', period: 10759.22, size: 64, tint: '#E0C68F', ring: true },
    { name: 'Uranus', period: 30688.5, size: 52, tint: '#8FD0D6' },
    { name: 'Neptune', period: 60182, size: 50, tint: '#5277D6' }
  ];

  /* Round-number moments in a life, sorted by date. */
  function milestones(b, rule) {
    var out = [], start = stamp(b);
    var nf = new Intl.NumberFormat('en');
    function at(ms, title, kind, n, planet) { out.push({ stamp: ms, date: fromStamp(ms), title: title, kind: kind, n: n, planet: planet }); }
    var i;
    for (i = 1000; i <= 45000; i += 1000) { at(start + i * DAY, nf.format(i) + ' days old', 'day', i); }
    [11111, 12345, 22222, 33333].forEach(function (n) { at(start + n * DAY, nf.format(n) + ' days old', 'day', n); });
    [100, 500, 1000, 1500, 2000, 2500, 3000, 3500, 4000, 4500, 5000, 5500].forEach(function (n) {
      at(start + n * 7 * DAY, nf.format(n) + ' weeks old', 'week', n);
    });
    for (i = 100; i <= 1400; i += 100) { at(stamp(addMonths(b, i, rule)), nf.format(i) + ' months old', 'month', i); }
    [10000, 100000, 200000, 250000, 300000, 400000, 500000, 600000, 700000, 750000, 800000, 900000, 1000000].forEach(function (n) {
      at(start + n * 3600000, nf.format(n) + ' hours old', 'hour', n);
    });
    [1, 10, 20, 25, 30, 40, 50, 60].forEach(function (n) { at(start + n * 1e6 * 60000, n + ' million minutes old', 'minute', n * 1e6); });
    at(start + 5e8 * 1000, 'Half a billion seconds old', 'second', 5e8);
    [1, 2, 3].forEach(function (n) { at(start + n * 1e12, n + ' billion seconds old', 'second', n * 1e9); });
    [1, 5, 10, 13, 16, 18, 21, 25, 30, 40, 50, 60, 65, 70, 75, 80, 90, 100, 110].forEach(function (n) {
      at(stamp(addMonths(b, n * 12, rule)), ordinal(n) + ' birthday', 'birthday', n);
    });
    [[686.98, 'Mars', [1, 5, 10, 20, 30, 40, 50]], [4332.59, 'Jupiter', [1, 2, 3, 4, 5, 6, 7, 8]], [10759.22, 'Saturn', [1, 2, 3]]].forEach(function (p) {
      p[2].forEach(function (n) { at(start + n * p[0] * DAY, n === 1 ? 'First birthday on ' + p[1] : ordinal(n) + ' birthday on ' + p[1], 'planet', n, p[1]); });
    });
    return out.sort(function (x, y) { return x.stamp - y.stamp; });
  }

  function ordinal(n) {
    var s = ['th', 'st', 'nd', 'rd'], v = n % 100;
    return n + (s[(v - 20) % 10] || s[v] || s[0]);
  }

  /* Calendar file. Birthdays repeat every year; 29 February still appears in common years. */
  function ics(ev) {
    function pad(n) { return (n < 10 ? '0' : '') + n; }
    function date(c) { return '' + c.y + pad(c.m) + pad(c.d); }
    function esc(s) { return String(s).replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n'); }
    function fold(line) {
      var out = '', size = 0;
      Array.from(line).forEach(function (ch) {
        var w = unescape(encodeURIComponent(ch)).length;
        if (size + w > 73) { out += '\r\n '; size = 1; }
        out += ch; size += w;
      });
      return out;
    }
    var end = fromStamp(dayStamp(ev.date) + DAY), t = new Date();
    var dt = '' + t.getUTCFullYear() + pad(t.getUTCMonth() + 1) + pad(t.getUTCDate()) + 'T' + pad(t.getUTCHours()) + pad(t.getUTCMinutes()) + pad(t.getUTCSeconds()) + 'Z';
    var lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//AgeSky//EN', 'CALSCALE:GREGORIAN', 'BEGIN:VEVENT',
      'UID:' + date(ev.date) + '-' + Math.random().toString(36).slice(2) + '@age-calculator', 'DTSTAMP:' + dt,
      'DTSTART;VALUE=DATE:' + date(ev.date), 'DTEND;VALUE=DATE:' + date(end), 'SUMMARY:' + esc(ev.title)];
    if (ev.yearly) {
      var rule = 'RRULE:FREQ=YEARLY';
      if (ev.leapDay) { rule += ev.rule === 'mar1' ? ';BYYEARDAY=60' : ';BYMONTH=2;BYMONTHDAY=-1'; }
      lines.push(rule);
    }
    lines.push('TRANSP:TRANSPARENT', 'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:' + esc(ev.title), 'TRIGGER:PT9H', 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR');
    return lines.map(fold).join('\r\n') + '\r\n';
  }

  return {
    DAY: DAY, MONTHS: MONTHS, WEEKDAYS: WEEKDAYS, PLANETS: PLANETS, isLeap: isLeap, daysIn: daysIn, stamp: stamp, dayStamp: dayStamp,
    fromStamp: fromStamp, now: now, addMonths: addMonths, diff: diff, birthdayIn: birthdayIn, nextBirthday: nextBirthday,
    daysBetween: daysBetween, weekday: weekday, dayOfYear: dayOfYear, leapDays: leapDays, moonPhase: moonPhase, moonName: moonName,
    fullMoons: fullMoons, starSign: starSign, chineseZodiac: chineseZodiac, birthstone: birthstone, generation: generation,
    milestones: milestones, ordinal: ordinal, ics: ics
  };
})();
