/* Extra facts worked out from a birth date. No DOM and no network. */
window.AC = window.AC || {};

AC.facts = (function () {
  'use strict';

  var A = AC.age;

  /* ---------- light: bright stars by distance in light-years ---------- */

  var STARS = [['Alpha Centauri', 4.4], ['Sirius', 8.6], ['Procyon', 11.5], ['Altair', 16.7], ['Vega', 25], ['Pollux', 34], ['Arcturus', 36.7],
    ['Capella', 43], ['Castor', 51], ['Menkent', 59], ['Aldebaran', 66], ['Alphecca', 75], ['Regulus', 79], ['Gacrux', 89], ['Alhena', 109]];

  /* Light that left Earth on the birthday has gone as many light-years as the person has lived years. */
  function light(b, at) {
    var gone = Math.max(0, (A.stamp(at) - A.stamp(b)) / A.DAY / 365.25), i = 0;
    while (i < STARS.length && STARS[i][1] <= gone) { i++; }
    return {
      distance: gone, stars: STARS, index: i, passed: i ? STARS[i - 1] : null, next: STARS[i] || null,
      nextYear: STARS[i] ? A.fromStamp(A.stamp(b) + STARS[i][1] * 365.25 * A.DAY).y : null
    };
  }

  /* ---------- people on Earth, in millions, 1950 to 2026 (UN estimates via Worldometer) ---------- */

  var PEOPLE = [2493, 2537, 2584, 2634, 2686, 2740, 2795, 2853, 2911, 2966, 3016, 3065, 3123, 3193, 3265, 3335, 3404, 3473, 3545, 3620,
    3695, 3770, 3845, 3921, 3996, 4071, 4144, 4218, 4292, 4369, 4448, 4529, 4613, 4697, 4782, 4869, 4958, 5050, 5142, 5234,
    5328, 5419, 5506, 5592, 5676, 5759, 5842, 5925, 6007, 6089, 6172, 6255, 6338, 6420, 6503, 6587, 6672, 6757, 6845, 6933,
    7022, 7111, 7201, 7292, 7382, 7471, 7559, 7646, 7730, 7811, 7887, 7954, 8021, 8092, 8162, 8232, 8301];

  function population(year) {
    function between(y0, p0, y1, p1) { return p0 + (p1 - p0) * (year - y0) / (y1 - y0); }
    var last = 1950 + PEOPLE.length - 1, millions;
    if (year <= 1927) { millions = between(1900, 1600, 1927, 2000); }
    else if (year < 1950) { millions = between(1927, 2000, 1950, 2493); }
    else if (year <= last) { millions = PEOPLE[year - 1950]; }
    else { millions = PEOPLE[PEOPLE.length - 1] + (year - last) * 68; }
    return millions * 1e6;
  }

  /* ---------- other calendars ---------- */

  function parts(calendar, c, locale) {
    try {
      var out = {};
      new Intl.DateTimeFormat(locale || 'en', { calendar: calendar, day: 'numeric', month: locale ? 'long' : 'numeric', year: 'numeric', timeZone: 'UTC' })
        .formatToParts(A.dayStamp(c)).forEach(function (p) { if (p.type !== 'literal' && p.type !== 'era') { out[p.type] = p.value; } });
      return out.day && out.month && out.year ? out : null;
    } catch (e) { return null; }
  }
  /* Whole years lived, counted by that calendar's own birthdays. */
  function yearsIn(calendar, b, at) {
    var x = parts(calendar, b, null), y = parts(calendar, at, null);
    if (!x || !y) { return null; }
    var n = parseInt(y.year, 10) - parseInt(x.year, 10);
    var mx = parseInt(x.month, 10), my = parseInt(y.month, 10);
    if (my < mx || (my === mx && parseInt(y.day, 10) < parseInt(x.day, 10))) { n--; }
    return isNaN(n) ? null : n;
  }

  /* Bangladesh national calendar: adopted in 1987, month lengths revised from the year 1426 (2019). */
  var BANGLA = ['বৈশাখ', 'জ্যৈষ্ঠ', 'আষাঢ়', 'শ্রাবণ', 'ভাদ্র', 'আশ্বিন', 'কার্তিক', 'অগ্রহায়ণ', 'পৌষ', 'মাঘ', 'ফাল্গুন', 'চৈত্র'];
  function bangla(c) {
    if (A.dayStamp(c) < Date.UTC(1987, 3, 14)) { return null; }
    var y = A.dayStamp(c) >= Date.UTC(c.y, 3, 14) ? c.y : c.y - 1, year = y - 593, revised = year >= 1426, leap = A.isLeap(y + 1);
    var left = Math.round((A.dayStamp(c) - Date.UTC(y, 3, 14)) / A.DAY);
    for (var m = 0; m < 12; m++) {
      var len = m < (revised ? 6 : 5) ? 31 : m === 10 ? (revised ? 29 : 30) + (leap ? 1 : 0) : 30;
      if (left < len) { return { year: year, month: BANGLA[m], index: m, day: left + 1 }; }
      left -= len;
    }
    return null;
  }

  /* ---------- pets, from the American Veterinary Medical Association's charts ---------- */

  var PET_YEARS = {
    cat: [15, 24, 28, 32, 36, 40, 44, 48, 52, 56, 60, 64, 68, 72, 76, 80],
    small: [15, 24, 28, 32, 36, 40, 44, 48, 52, 56, 60, 64, 68, 72, 76, 80],
    medium: [15, 24, 28, 32, 36, 42, 47, 51, 56, 60, 65, 69, 74, 78, 83, 87],
    large: [15, 24, 28, 32, 36, 45, 50, 55, 61, 66, 72, 77, 82, 88, 93, 99]
  };
  function petAge(kind, years) {
    var t = PET_YEARS[kind];
    if (years < 1) {
      var first = [[0, 0], [1 / 12, 1], [0.25, 4], [0.5, 10], [1, 15]];
      for (var i = 1; i < first.length; i++) {
        if (years <= first[i][0]) { return first[i - 1][1] + (first[i][1] - first[i - 1][1]) * (years - first[i - 1][0]) / (first[i][0] - first[i - 1][0]); }
      }
    }
    var n = Math.floor(years), step = t[15] - t[14];
    if (n >= 16) { return t[15] + (years - 16) * step; }
    return t[n - 1] + (t[n] - t[n - 1]) * (years - n);
  }

  /* ---------- between two people ---------- */

  /* The day the older one is exactly twice the younger one's age. */
  function twice(older, younger) {
    var gap = A.daysBetween(older, younger);
    return gap > 0 ? A.fromStamp(A.dayStamp(younger) + gap * A.DAY) : null;
  }

  function nextEvent(ev, now) {
    if (!ev.yearly || A.dayStamp(ev) >= A.dayStamp(now)) { return { y: ev.y, m: ev.m, d: ev.d }; }
    var date = A.birthdayIn(ev, now.y, 'feb28');
    return A.dayStamp(date) >= A.dayStamp(now) ? date : A.birthdayIn(ev, now.y + 1, 'feb28');
  }

  return { light: light, population: population, parts: parts, yearsIn: yearsIn, bangla: bangla, petAge: petAge, twice: twice, nextEvent: nextEvent };
})();
