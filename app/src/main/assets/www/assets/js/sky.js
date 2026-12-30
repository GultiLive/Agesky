/* The living sky: picks a mood from the phone's clock, the sun's real position over the
   user's time zone, and (when switched on) the weather outside. */
window.AC = window.AC || {};

AC.sky = (function () {
  'use strict';

  var RAD = Math.PI / 180;

  var MOODS = {
    dawn: { label: 'Dawn', dark: true, s: ['#1F2350', '#654B82', '#E79A8B'], hill: '#4A3A63', ground: '#1D1A33', raised: '#2B2748', skyInk: '#FFF4EE', ink: '#F6EFF5', muted: '#BDB3CA', accent: '#FFB49A', on: '#2A1420' },
    sunrise: { label: 'Sunrise', dark: false, s: ['#93ABD8', '#F5B9A8', '#FFE0A8'], hill: '#D9909A', ground: '#FBEBEA', raised: '#FFF8F7', skyInk: '#2B1636', ink: '#2B1636', muted: '#6B536F', accent: '#A92851', on: '#FFFFFF' },
    morning: { label: 'Morning', dark: false, s: ['#7CC3E6', '#BFE3EC', '#F4F2CF'], hill: '#8DC0A0', ground: '#E4F1E6', raised: '#F5FBF5', skyInk: '#0F2F33', ink: '#10312B', muted: '#46665C', accent: '#B03A14', on: '#FFFFFF' },
    midday: { label: 'Midday', dark: false, s: ['#46A6E8', '#8ACEF3', '#DDF3F4'], hill: '#55AC80', ground: '#E3F4EC', raised: '#F6FCF9', skyInk: '#062138', ink: '#08263D', muted: '#3C5B6C', accent: '#AE3512', on: '#FFFFFF' },
    afternoon: { label: 'Afternoon', dark: false, s: ['#6BB5DE', '#C2E2DD', '#FBE7B2'], hill: '#BDBB6B', ground: '#F1F2DA', raised: '#FBFBEF', skyInk: '#16302F', ink: '#23301A', muted: '#586243', accent: '#9A400D', on: '#FFFFFF' },
    sunset: { label: 'Sunset', dark: true, s: ['#2E1F56', '#A03868', '#FF9A52'], hill: '#5A2350', ground: '#241330', raised: '#362045', skyInk: '#FFF1E8', ink: '#FFF1E8', muted: '#CBB0C5', accent: '#FFB066', on: '#2B1020' },
    dusk: { label: 'Dusk', dark: true, s: ['#12183F', '#3E3E7C', '#B7698A'], hill: '#2C2A5C', ground: '#14163A', raised: '#222554', skyInk: '#F2F1FF', ink: '#EFF0FF', muted: '#AEB1D6', accent: '#FFA3AC', on: '#2A1023' },
    night: { label: 'Night', dark: true, s: ['#040A1C', '#0C1A3E', '#23407A'], hill: '#122552', ground: '#081230', raised: '#14214B', skyInk: '#EEF3FF', ink: '#EAF0FF', muted: '#9FADD3', accent: '#FFD27A', on: '#1B1430' }
  };

  /* Daytime skies the weather takes over completely. */
  var WEATHER_DAY = {
    cloudy: { dark: false, s: ['#93A7B4', '#B9C7CF', '#DDE4E4'], hill: '#93AB9F', ground: '#E8EEEB', raised: '#F7FAF8', skyInk: '#0E1F28', ink: '#13252E', muted: '#485C65', accent: '#96380F', on: '#FFFFFF' },
    rain: { dark: true, s: ['#2F4356', '#4A6073', '#8599A6'], hill: '#3B5460', ground: '#1B2A35', raised: '#283B48', skyInk: '#F2F8FB', ink: '#EDF4F8', muted: '#ABBCC8', accent: '#8FD3F4', on: '#0A2230' },
    storm: { dark: true, s: ['#171B2E', '#31375A', '#6A668C'], hill: '#2A2D4B', ground: '#14172A', raised: '#22263F', skyInk: '#F4F3FF', ink: '#EFEFFB', muted: '#AFB1CC', accent: '#FFE07A', on: '#1C1A2E' },
    snow: { dark: false, s: ['#A3B8CC', '#CEDAE5', '#F1F5F8'], hill: '#DCE6EE', ground: '#F4F8FB', raised: '#FFFFFF', skyInk: '#10222F', ink: '#132636', muted: '#4A6173', accent: '#1F5FA8', on: '#FFFFFF' },
    fog: { dark: false, s: ['#A9B6B8', '#C9D2D1', '#E4E8E4'], hill: '#BAC6C2', ground: '#EBEFEB', raised: '#F9FBF9', skyInk: '#17252A', ink: '#1D2B2C', muted: '#505F61', accent: '#74450F', on: '#FFFFFF' }
  };

  var WEATHER_LABEL = { clear: 'Clear', fair: 'Fair', cloudy: 'Cloudy', rain: 'Rain', storm: 'Storm', snow: 'Snow', fog: 'Fog' };
  var CLOUDS = { clear: 0, fair: 2, cloudy: 5, rain: 5, storm: 5, snow: 4, fog: 3 };

  /* ---------- where and when ---------- */

  function region() {
    var tz = '';
    try { tz = Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch (e) { /* very old browser */ }
    var hit = null;
    if (tz) {
      var i = (';' + AC.zones).indexOf(';' + tz + ',');
      if (i > -1) {
        var f = AC.zones.slice(i).split(';')[0].split(',');
        hit = { zone: tz, code: f[1], lat: parseFloat(f[2]), lon: parseFloat(f[3]) };
      }
    }
    if (!hit) { hit = { zone: tz, code: '', lat: 20, lon: -new Date().getTimezoneOffset() / 4 }; }
    hit.country = '';
    if (hit.code) {
      try { hit.country = new Intl.DisplayNames(['en'], { type: 'region' }).of(hit.code); } catch (e) { hit.country = ''; }
    }
    return hit;
  }

  /* Sun altitude and hour angle in degrees (low-precision almanac formula, about 0.1 degree). */
  function sun(date, lat, lon) {
    var d = date.getTime() / 86400000 - 10957.5;
    var g = (357.529 + 0.98560028 * d) * RAD, q = 280.459 + 0.98564736 * d;
    var L = (q + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * RAD, e = (23.439 - 0.00000036 * d) * RAD;
    var ra = Math.atan2(Math.cos(e) * Math.sin(L), Math.cos(L)) / RAD, dec = Math.asin(Math.sin(e) * Math.sin(L));
    var ha = ((18.697374558 + 24.06570982441908 * d) * 15 + lon - ra) % 360;
    ha = ((ha + 540) % 360) - 180;
    var alt = Math.asin(Math.sin(lat * RAD) * Math.sin(dec) + Math.cos(lat * RAD) * Math.cos(dec) * Math.cos(ha * RAD)) / RAD;
    return { alt: alt, ha: ha };
  }

  function moodAt(date, lat, lon) {
    var s = sun(date, lat, lon), am = s.ha < 0;
    if (s.alt < -12) { return 'night'; }
    if (s.alt < -4) { return am ? 'dawn' : 'dusk'; }
    if (s.alt < 7) { return am ? 'sunrise' : 'sunset'; }
    if (Math.abs(s.ha) <= 24) { return 'midday'; }
    return am ? 'morning' : 'afternoon';
  }

  /* ---------- colour ---------- */

  function hex(c) { return [1, 3, 5].map(function (i) { return parseInt(c.substr(i, 2), 16); }); }
  function mix(a, b, t) {
    var x = hex(a), y = hex(b);
    return '#' + x.map(function (v, i) { return ('0' + Math.round(v + (y[i] - v) * t).toString(16)).slice(-2); }).join('');
  }

  function palette(mood, weather) {
    var base = MOODS[mood], out = Object.assign({}, base);
    if (!base.dark && WEATHER_DAY[weather]) { return Object.assign(out, WEATHER_DAY[weather], { label: base.label }); }
    if (base.dark && WEATHER_DAY[weather]) {
      var t = weather === 'cloudy' || weather === 'fog' ? 0.4 : 0.55;
      out.s = base.s.map(function (c, i) { return mix(c, ['#1A2130', '#2B3345', '#4A5263'][i], t); });
      out.hill = weather === 'snow' ? mix(base.hill, '#8FA3C2', 0.45) : mix(base.hill, '#2A3142', 0.35);
    }
    return out;
  }

  /* ---------- drawing ---------- */

  var el = {}, state = { mood: 'midday', weather: 'fair', party: false }, bits = [], raf = 0, visible = true, last = 0;
  var calm = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };

  function cloud(i) {
    var y = [16, 34, 9, 47, 25][i], w = [150, 110, 190, 130, 170][i], x = [62, 8, 24, 70, 48][i];
    return '<svg class="cloud" viewBox="0 0 150 54" style="top:' + y + '%;left:' + x + '%;width:' + w + 'px;--drift:' + (90 + i * 25) + 's" aria-hidden="true">' +
      '<path d="M22 54a18 18 0 0 1-3-35.700a26 26 0 0 1 48-8.300a21 21 0 0 1 33 9.500a17.500 17.500 0 0 1 27 14.500a10.500 10.500 0 0 1 1 20z"/></svg>';
  }

  function moonPath(p, r) {
    /* Lit part of the disc; p runs 0 new, 0.5 full, 1 new. */
    var k = Math.cos(2 * Math.PI * p), waxing = p < 0.5;
    var outer = waxing ? 1 : 0, inner = k > 0 ? (waxing ? 0 : 1) : (waxing ? 1 : 0);
    return 'M0 ' + -r + 'A' + r + ' ' + r + ' 0 0 ' + outer + ' 0 ' + r + 'A' + Math.abs(k * r).toFixed(2) + ' ' + r + ' 0 0 ' + inner + ' 0 ' + -r + 'Z';
  }
  function moonSVG(p, size, cls) {
    return '<svg class="' + (cls || '') + '" width="' + size + '" height="' + size + '" viewBox="-50 -50 100 100" aria-hidden="true">' +
      '<circle r="46" class="moon-dark"/><path d="' + moonPath(p, 46) + '" class="moon-lit"/></svg>';
  }

  function seed() {
    var c = el.canvas, box = c.getBoundingClientRect(), dpr = Math.min(2, window.devicePixelRatio || 1);
    if (!box.width) { return; }
    c.width = Math.round(box.width * dpr); c.height = Math.round(box.height * dpr);
    c._w = box.width; c._h = box.height; c._d = dpr;
    bits = [];
    var i, w = box.width, h = box.height, area = w * h / 200000;
    var starry = { night: 1, dusk: 0.35, dawn: 0.35 }[state.mood] || 0;
    if (WEATHER_DAY[state.weather]) { starry *= state.weather === 'cloudy' ? 0.15 : 0; }
    for (i = 0; i < 80 * area * starry; i++) {
      bits.push({ k: 's', x: Math.random() * w, y: Math.pow(Math.random(), 1.4) * h * 0.8, r: 0.5 + Math.random() * 1.1, p: Math.random() * 6.3, v: 0.4 + Math.random() });
    }
    if (state.weather === 'rain' || state.weather === 'storm') {
      for (i = 0; i < (state.weather === 'storm' ? 110 : 75) * area; i++) { bits.push({ k: 'r', x: Math.random() * w * 1.2, y: Math.random() * h, l: 10 + Math.random() * 14, v: 420 + Math.random() * 260 }); }
    }
    if (state.weather === 'snow') {
      for (i = 0; i < 70 * area; i++) { bits.push({ k: 'f', x: Math.random() * w, y: Math.random() * h, r: 1.2 + Math.random() * 2.4, v: 18 + Math.random() * 30, p: Math.random() * 6.3 }); }
    }
    if (state.party) {
      for (i = 0; i < 46; i++) { bits.push({ k: 'c', x: Math.random() * w, y: Math.random() * h, v: 22 + Math.random() * 34, p: Math.random() * 6.3, c: ['#FFD27A', '#FF7F6B', '#8FD3F4', '#B79CFF', '#7FDDA8'][i % 5], s: 5 + Math.random() * 5 }); }
    }
  }

  function paint(t) {
    var c = el.canvas, g = c.getContext('2d'), w = c._w, h = c._h, dt = Math.min(0.05, (t - last) / 1000 || 0);
    last = t;
    if (!w) { return; }
    g.setTransform(c._d, 0, 0, c._d, 0, 0); g.clearRect(0, 0, w, h);
    bits.forEach(function (b) {
      if (b.k === 's') {
        g.fillStyle = 'rgba(255,255,255,' + (0.45 + 0.45 * Math.sin(b.p + t / 1000 * b.v)).toFixed(3) + ')';
        g.beginPath(); g.arc(b.x, b.y, b.r, 0, 6.3); g.fill();
      } else if (b.k === 'r') {
        b.y += b.v * dt; b.x -= b.v * 0.16 * dt;
        if (b.y > h) { b.y = -b.l; b.x = Math.random() * w * 1.2; }
        g.strokeStyle = 'rgba(214,236,250,.42)'; g.lineWidth = 1.2;
        g.beginPath(); g.moveTo(b.x, b.y); g.lineTo(b.x - b.l * 0.16, b.y + b.l); g.stroke();
      } else if (b.k === 'f') {
        b.y += b.v * dt; if (b.y > h + 4) { b.y = -4; b.x = Math.random() * w; }
        g.fillStyle = 'rgba(255,255,255,.92)';
        g.beginPath(); g.arc(b.x + Math.sin(t / 1400 + b.p) * 10, b.y, b.r, 0, 6.3); g.fill();
      } else if (b.k === 'c') {
        b.y += b.v * dt; if (b.y > h + 10) { b.y = -10; b.x = Math.random() * w; }
        g.save(); g.translate(b.x + Math.sin(t / 900 + b.p) * 12, b.y); g.rotate(t / 700 + b.p); g.scale(1, Math.cos(t / 500 + b.p));
        g.fillStyle = b.c; g.fillRect(-b.s / 2, -b.s / 3, b.s, b.s * 0.66); g.restore();
      }
    });
  }

  function loop(t) {
    raf = 0; paint(t);
    if (bits.length && visible && !document.hidden && !calm.matches) { raf = requestAnimationFrame(loop); }
  }
  function wake() { if (!raf && el.canvas) { raf = requestAnimationFrame(loop); } }

  function placeSun(date, r) {
    var s = sun(date, r.lat, r.lon), auto = AC.store.data.settings.sky === 'auto';
    var fixed = { sunrise: [16, 74], morning: [22, 34], midday: [52, 23], afternoon: [80, 28], sunset: [89, 86] }[state.mood];
    var day = !!fixed && ['cloudy', 'rain', 'storm', 'snow', 'fog'].indexOf(state.weather) < 0;
    var x = fixed ? fixed[0] : 50, y = fixed ? fixed[1] : 120;
    if (auto && fixed) { x = 50 + Math.max(-1, Math.min(1, s.ha / 95)) * 40; y = 80 - Math.pow(Math.max(0, s.alt) / 70, 0.7) * 70; y = Math.max(23, y); if (state.mood === 'sunset') { y = Math.max(82, y); } }
    el.sun.style.left = x + '%'; el.sun.style.top = y + '%'; el.sun.style.opacity = day ? 1 : 0;
    var moon = MOODS[state.mood].dark && state.mood !== 'sunset' && ['rain', 'storm', 'snow'].indexOf(state.weather) < 0;
    el.moon.innerHTML = moon ? moonSVG(AC.age.moonPhase(date.getTime()), 58) : '';
  }

  function apply(next, date, r) {
    var changed = next.mood !== state.mood || next.weather !== state.weather || next.party !== state.party || !el.ready;
    state = next;
    if (changed) {
      var p = palette(state.mood, state.weather), root = document.documentElement;
      var vars = {
        '--sky-1': p.s[0], '--sky-2': p.s[1], '--sky-3': p.s[2], '--hill': p.hill, '--ground': p.ground, '--raised': p.raised,
        '--line': mix(p.ground, p.ink, 0.15), '--sky-ink': p.skyInk, '--ink': p.ink, '--muted': p.muted, '--accent': p.accent, '--on-accent': p.on
      };
      Object.keys(vars).forEach(function (k) { root.style.setProperty(k, vars[k]); });
      root.style.colorScheme = p.dark ? 'dark' : 'light';
      root.dataset.mood = state.mood; root.dataset.weather = state.weather; root.dataset.dark = p.dark ? '1' : '0';
      var meta = document.querySelector('meta[name="theme-color"]');
      if (meta) { meta.setAttribute('content', p.s[0]); }
      var n = CLOUDS[state.weather], html = '';
      for (var i = 0; i < n; i++) { html += cloud(i); }
      el.clouds.innerHTML = html;
      seed(); el.ready = true; wake();
    }
    placeSun(date, r);
  }

  /* Work out the sky for this moment and show it. */
  function update(opts) {
    var s = AC.store.data.settings, date = new Date(), r = region();
    var place = s.live && s.place ? { lat: s.place.lat, lon: s.place.lon } : r;
    var mood = MOODS[s.sky] ? s.sky : moodAt(date, place.lat, place.lon);
    var weather = 'fair', live = null, w = AC.store.data.lastWeather;
    if (WEATHER_LABEL[s.weather]) { weather = s.weather; }
    else if (s.live && w && date.getTime() - w.at < 3 * 3600000) { weather = w.kind; live = w; }
    apply({ mood: mood, weather: weather, party: !!(opts && opts.party) }, date, place);
    return { mood: mood, moodLabel: MOODS[mood].label, weather: weather, weatherLabel: WEATHER_LABEL[weather], live: live, region: r };
  }

  /* ---------- live weather ---------- */

  function kindOf(code) {
    code = String(code || '');
    if (code.indexOf('thunder') > -1) { return 'storm'; }
    if (code.indexOf('snow') > -1 || code.indexOf('sleet') > -1) { return 'snow'; }
    if (code.indexOf('rain') > -1) { return 'rain'; }
    if (code.indexOf('fog') === 0) { return 'fog'; }
    if (code.indexOf('cloudy') === 0) { return 'cloudy'; }
    if (code.indexOf('clearsky') === 0) { return 'clear'; }
    return 'fair';
  }

  function fetchWeather(api) {
    var p = AC.store.data.settings.place;
    if (!p) { return Promise.reject(new Error('no place')); }
    return fetch(api + '?lat=' + p.lat + '&lon=' + p.lon, { credentials: 'omit' })
      .then(function (r) { if (!r.ok) { throw new Error('weather ' + r.status); } return r.json(); })
      .then(function (j) {
        if (typeof j.temp !== 'number') { throw new Error('weather data'); }
        AC.store.data.lastWeather = { kind: kindOf(j.symbol), temp: j.temp, at: Date.now() };
        AC.store.save();
      });
  }

  function start() {
    ['canvas', 'sun', 'moon', 'clouds'].forEach(function (k) { el[k] = document.getElementById('sky-' + k); });
    window.addEventListener('resize', function () { clearTimeout(el.t); el.t = setTimeout(function () { seed(); wake(); }, 150); });
    document.addEventListener('visibilitychange', wake);
    if (window.IntersectionObserver) {
      new IntersectionObserver(function (e) { visible = e[0].isIntersecting; wake(); }).observe(el.canvas);
    }
    if (calm.addEventListener) { calm.addEventListener('change', wake); }
  }

  return {
    MOODS: MOODS, WEATHER_DAY: WEATHER_DAY, WEATHER_LABEL: WEATHER_LABEL, start: start, update: update, resize: function () { seed(); wake(); }, region: region, sun: sun,
    moodAt: moodAt, palette: palette, mix: mix, moonSVG: moonSVG, fetchWeather: fetchWeather, kindOf: kindOf
  };
})();
