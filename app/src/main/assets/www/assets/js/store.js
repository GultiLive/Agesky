/* Everything the user saves lives on their own device. Nothing here is ever sent to the server. */
window.AC = window.AC || {};

AC.store = (function () {
  'use strict';

  var KEY = 'age-calculator:v1';
  var DEFAULTS = {
    people: [], events: [], current: null, greeted: '',
    settings: { lang: 'en', sky: 'auto', weather: 'auto', live: false, place: null, clock: 'auto', leap: 'feb28' },
    lastWeather: null
  };
  var data = read();

  function clone(x) { return JSON.parse(JSON.stringify(x)); }

  function read() {
    var saved = null;
    try { saved = JSON.parse(localStorage.getItem(KEY)); } catch (e) { /* storage blocked or damaged */ }
    return tidy(saved);
  }

  /* Accept only well-formed data, so an old or edited backup cannot break the app. */
  function tidy(raw) {
    var out = clone(DEFAULTS);
    if (!raw || typeof raw !== 'object') { return out; }
    (Array.isArray(raw.people) ? raw.people : []).forEach(function (p) { var ok = person(p); if (ok) { out.people.push(ok); } });
    (Array.isArray(raw.events) ? raw.events : []).forEach(function (x) { var ok = event(x); if (ok) { out.events.push(ok); } });
    if (typeof raw.greeted === 'string') { out.greeted = raw.greeted; }
    var s = raw.settings || {};
    ['lang', 'sky', 'weather', 'clock', 'leap'].forEach(function (k) { if (typeof s[k] === 'string') { out.settings[k] = s[k]; } });
    out.settings.live = s.live === true;
    if (s.place && isFinite(s.place.lat) && isFinite(s.place.lon)) { out.settings.place = { lat: +s.place.lat, lon: +s.place.lon }; }
    if (raw.lastWeather && raw.lastWeather.kind) { out.lastWeather = raw.lastWeather; }
    out.current = out.people.some(function (p) { return p.id === raw.current; }) ? raw.current : (out.people[0] ? out.people[0].id : null);
    return out;
  }

  function person(p) {
    if (!p) { return null; }
    var y = parseInt(p.y, 10), m = parseInt(p.m, 10), d = parseInt(p.d, 10);
    if (!(y >= 1900 && y <= 2200 && m >= 1 && m <= 12 && d >= 1 && d <= AC.age.daysIn(y, m))) { return null; }
    var out = { id: /^[a-z0-9]{4,20}$/.test(p.id) ? p.id : newId(), name: String(p.name || '').slice(0, 40), y: y, m: m, d: d, self: p.self === true };
    if (p.note) { out.note = String(p.note).slice(0, 400); }
    if (p.h !== null && p.h !== undefined && p.h >= 0 && p.h < 24 && p.mi >= 0 && p.mi < 60) { out.h = +p.h; out.mi = +p.mi; }
    return out;
  }

  function event(x) {
    var y = parseInt(x && x.y, 10), m = parseInt(x && x.m, 10), d = parseInt(x && x.d, 10);
    if (!(y >= 1900 && y <= 2200 && m >= 1 && m <= 12 && d >= 1 && d <= AC.age.daysIn(y, m)) || !x.name) { return null; }
    return { id: /^[a-z0-9]{4,20}$/.test(x.id) ? x.id : newId(), name: String(x.name).slice(0, 60), y: y, m: m, d: d, yearly: x.yearly === true };
  }

  function newId() { return Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4); }

  function save() {
    try {
      localStorage.setItem(KEY, JSON.stringify(data));
      return true;
    } catch (e) { return false; }
  }

  /* Ask the browser not to clear saved birthdays when the phone runs low on space. */
  function keep() {
    if (navigator.storage && navigator.storage.persist) { navigator.storage.persist().catch(function () {}); }
  }

  return {
    get data() { return data; },
    save: save, keep: keep, newId: newId, person: person,
    find: function (id) { return data.people.filter(function (p) { return p.id === id; })[0] || null; },
    upsert: function (p) {
      var i = data.people.findIndex(function (x) { return x.id === p.id; });
      if (i > -1) { data.people[i] = p; } else { data.people.push(p); }
      var ok = save(); keep(); return ok;
    },
    remove: function (id) {
      var i = data.people.findIndex(function (x) { return x.id === id; });
      if (i < 0) { return null; }
      var gone = data.people.splice(i, 1)[0];
      if (data.current === id) { data.current = data.people[0] ? data.people[0].id : null; }
      save(); return { person: gone, index: i };
    },
    addEvent: function (x) { var ok = event(x); if (ok) { data.events.push(ok); keep(); return save(); } return false; },
    removeEvent: function (id) {
      var i = data.events.findIndex(function (x) { return x.id === id; });
      if (i < 0) { return null; }
      var gone = data.events.splice(i, 1)[0]; save(); return { event: gone, index: i };
    },
    restoreEvent: function (r) { data.events.splice(r.index, 0, r.event); save(); },
    restoreAt: function (r) { data.people.splice(r.index, 0, r.person); save(); },
    exportText: function () { return JSON.stringify({ app: 'age-calculator', version: 1, people: data.people, events: data.events, settings: data.settings }, null, 2); },
    importText: function (text) {
      var raw = JSON.parse(text);
      if (!raw || !Array.isArray(raw.people)) { throw new Error('not a backup'); }
      var clean = tidy(raw), added = 0;
      clean.people.forEach(function (p) {
        var same = data.people.some(function (x) { return x.id === p.id || (x.name === p.name && x.y === p.y && x.m === p.m && x.d === p.d); });
        if (!same) {
          if (data.people.some(function (x) { return x.self; })) { p.self = false; }
          data.people.push(p); added++;
        }
      });
      clean.events.forEach(function (x) { if (!data.events.some(function (o) { return o.id === x.id; })) { data.events.push(x); added++; } });
      if (!data.current && data.people[0]) { data.current = data.people[0].id; }
      save(); return added;
    },
    wipe: function () { data = clone(DEFAULTS); try { localStorage.removeItem(KEY); } catch (e) { /* nothing stored */ } }
  };
})();
