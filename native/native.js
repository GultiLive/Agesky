/* The Android side of AgeSky. Loaded only inside the app, before every other script.
   It gives the page what a browser would: sharing, saving, calendar, location, reminders, widget. */
window.AC = window.AC || {};

(function () {
  'use strict';
  var N = window.AgeSkyNative;
  if (!N) { return; }
  var root = document.documentElement, KEY = 'agesky:reminders';

  var WORDS = {
    en: ['Birthday reminders', 'Remind me on the day', 'And the day before', 'At', 'Notifications are turned off for AgeSky.', 'Turn on', 'Add the home screen widget', 'Privacy policy', 'Version {x}', '{age}. Tap to send a wish.', 'A new trip around the sun begins today.', 'A milestone in your life, today.', 'Get a reminder on birthdays?', 'Add your date of birth in AgeSky'],
    bn: ['জন্মদিনের রিমাইন্ডার', 'জন্মদিনে জানাবে', 'আগের দিনও জানাবে', 'সময়', 'AgeSky-এর নোটিফিকেশন বন্ধ আছে।', 'চালু করুন', 'হোম স্ক্রিনে উইজেট বসান', 'গোপনীয়তার নীতি', 'সংস্করণ {x}', '{age}। চাপ দিয়ে শুভেচ্ছা পাঠান।', 'আজ সূর্যের চারপাশে নতুন এক যাত্রা শুরু।', 'আজ আপনার জীবনের একটি মাইলফলক।', 'জন্মদিনে মনে করিয়ে দেব?', 'AgeSky খুলে জন্মতারিখ দিন'],
    hi: ['जन्मदिन के रिमाइंडर', 'जन्मदिन पर याद दिलाएँ', 'एक दिन पहले भी', 'समय', 'AgeSky की सूचनाएँ बंद हैं।', 'चालू करें', 'होम स्क्रीन पर विजेट लगाएँ', 'गोपनीयता नीति', 'संस्करण {x}', '{age}। शुभकामना भेजने के लिए दबाएँ।', 'आज सूरज के चारों ओर एक नया सफ़र शुरू।', 'आज आपके जीवन का एक पड़ाव है।', 'जन्मदिन पर याद दिलाएँ?', 'AgeSky खोलकर जन्मतिथि डालें'],
    es: ['Avisos de cumpleaños', 'Avisarme ese día', 'Y el día anterior', 'Hora', 'Las notificaciones de AgeSky están desactivadas.', 'Activar', 'Añadir el widget a la pantalla de inicio', 'Política de privacidad', 'Versión {x}', '{age}. Toca para enviar una felicitación.', 'Hoy empieza otra vuelta al Sol.', 'Hoy alcanzas un hito en tu vida.', '¿Quieres avisos de cumpleaños?', 'Pon tu fecha de nacimiento en AgeSky'],
    ar: ['تذكير بأعياد الميلاد', 'ذكّرني في اليوم نفسه', 'وفي اليوم السابق أيضًا', 'الوقت', 'إشعارات AgeSky متوقفة.', 'تشغيل', 'إضافة الأداة إلى الشاشة الرئيسية', 'سياسة الخصوصية', 'الإصدار {x}', '{age}. اضغط لإرسال تهنئة.', 'اليوم تبدأ رحلة جديدة حول الشمس.', 'محطة جديدة في حياتك اليوم.', 'هل تريد تذكيرًا بأعياد الميلاد؟', 'أدخل تاريخ ميلادك في AgeSky'],
    fr: ['Rappels d’anniversaire', 'Me prévenir le jour même', 'Et la veille aussi', 'Heure', 'Les notifications d’AgeSky sont désactivées.', 'Activer', 'Ajouter le widget à l’écran d’accueil', 'Règles de confidentialité', 'Version {x}', '{age}. Touchez pour envoyer un message.', 'Un nouveau tour du Soleil commence aujourd’hui.', 'Une étape de votre vie, aujourd’hui.', 'Recevoir un rappel pour les anniversaires ?', 'Indiquez votre date de naissance dans AgeSky'],
    pt: ['Lembretes de aniversário', 'Avisar no dia', 'E no dia anterior', 'Horário', 'As notificações do AgeSky estão desativadas.', 'Ativar', 'Adicionar o widget à tela inicial', 'Política de privacidade', 'Versão {x}', '{age}. Toque para enviar parabéns.', 'Hoje começa uma nova volta ao redor do Sol.', 'Um marco da sua vida, hoje.', 'Quer um lembrete nos aniversários?', 'Informe sua data de nascimento no AgeSky'],
    id: ['Pengingat ulang tahun', 'Ingatkan pada harinya', 'Dan sehari sebelumnya', 'Jam', 'Notifikasi AgeSky dimatikan.', 'Aktifkan', 'Pasang widget di layar utama', 'Kebijakan privasi', 'Versi {x}', '{age}. Ketuk untuk mengirim ucapan.', 'Hari ini perjalanan baru mengelilingi matahari dimulai.', 'Hari ini satu pencapaian dalam hidupmu.', 'Mau diingatkan saat ulang tahun?', 'Isi tanggal lahirmu di AgeSky']
  };
  var NAMES = ['title', 'day', 'before', 'at', 'off', 'allow', 'widget', 'privacy', 'version', 'wish', 'self', 'milestone', 'ask', 'empty'];
  function W(key, vars) {
    var s = (WORDS[AC.i18n.code] || WORDS.en)[NAMES.indexOf(key)];
    return s.replace(/\{(\w+)\}/g, function (m, k) { return vars && vars[k] !== undefined ? vars[k] : m; });
  }

  /* ---------- filled-in example for automatic tests, never in the released app ---------- */
  var q = new URLSearchParams(location.search);
  if (q.has('demo') && N.debug()) {
    var t = new Date();
    localStorage.setItem('age-calculator:v1', JSON.stringify({
      people: [{ id: 'self1', name: '', y: 1998, m: 3, d: 4, self: true }, { id: 'amina1', name: 'Amina', y: 1971, m: t.getMonth() + 1, d: t.getDate() }, { id: 'leah1', name: 'Leah', y: 2000, m: 2, d: 29 }],
      events: [{ id: 'exam1', name: 'Final exam', y: t.getFullYear() + 1, m: 2, d: 11 }], current: q.get('who') || 'self1', greeted: t.getFullYear() + '-' + (t.getMonth() + 1) + '-' + t.getDate(),
      settings: { lang: q.get('lang') || 'en', sky: q.get('sky') || 'auto', weather: q.get('weather') || 'auto' }
    }));
  }

  /* ---------- what a browser offers and a WebView does not ---------- */

  function base64(blob) {
    return new Promise(function (ok, no) {
      var r = new FileReader();
      r.onload = function () { ok(String(r.result).split(',')[1] || ''); };
      r.onerror = no; r.readAsDataURL(blob);
    });
  }
  function define(target, name, value) { try { Object.defineProperty(target, name, { value: value, configurable: true }); } catch (e) { target[name] = value; } }

  define(navigator, 'canShare', function () { return true; });
  define(navigator, 'share', function (data) {
    if (data.files && data.files[0]) { return base64(data.files[0]).then(function (b) { N.shareImage(b); }); }
    N.shareText(String(data.text || data.url || '')); return Promise.resolve();
  });
  define(navigator, 'clipboard', { writeText: function (text) { N.copy(String(text)); return Promise.resolve(); } });

  /* Only an approximate place, rounded to about 10 km, is ever used for the weather. */
  var waiting = null;
  define(navigator, 'geolocation', { getCurrentPosition: function (ok, no) { waiting = { ok: ok, no: no }; N.locate(); } });

  var saving = '';
  AC.native = {
    save: function (name, blob) { saving = blob.type; base64(blob).then(function (b) { N.save(name, blob.type || 'application/octet-stream', b); }); },
    calendar: function (ev) {
      var r = '';
      if (ev.yearly) { r = 'FREQ=YEARLY' + (ev.leapDay ? (ev.rule === 'mar1' ? ';BYYEARDAY=60' : ';BYMONTH=2;BYMONTHDAY=-1') : ''); }
      N.calendar(ev.title, ev.date.y, ev.date.m, ev.date.d, r);
    }
  };

  /* ---------- called by the app ---------- */

  window.AgeSkyApp = {
    insets: function (x) { var p = x.split(','); root.style.setProperty('--sat', p[0] + 'px'); root.style.setProperty('--sab', p[1] + 'px'); },
    located: function (place, code) {
      var w = waiting; waiting = null;
      if (!w) { return; }
      if (place) { w.ok({ coords: { latitude: Math.round(place.lat * 10) / 10, longitude: Math.round(place.lon * 10) / 10 } }); } else { w.no({ code: code }); }
    },
    saved: function (ok) { if (ok) { document.querySelectorAll('dialog[open]').forEach(function (d) { d.close(); }); AC.app.toast(AC.i18n.t(/image/.test(saving) ? 'ok_pic' : 'ok_backup')); } },
    refresh: function () { if (AC.app) { AC.app.refresh(); drawSettings(); plan(); } },
    page: function (name) { document.querySelectorAll('dialog[open]').forEach(function (d) { d.close(); }); AC.app.show(name); },
    back: function () {
      var open = document.querySelectorAll('dialog[open]');
      if (open.length) { open[open.length - 1].close(); return true; }
      if (document.body.dataset.view !== 'age') { document.querySelector('[data-tab="age"]').click(); return true; }
      return false;
    }
  };
  AgeSkyApp.insets(N.insets());

  /* ---------- reminders and widget ---------- */

  function options() {
    var o = {};
    try { o = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { /* first run */ }
    return { on: o.on !== false, before: o.before === true, hour: o.hour >= 0 && o.hour < 24 ? o.hour : 9, asked: o.asked === true };
  }
  function setOptions(change) { var o = Object.assign(options(), change); localStorage.setItem(KEY, JSON.stringify(o)); plan(); }

  function reminders() {
    var A = AC.age, I = AC.i18n, S = AC.store.data, o = options(), now = A.now(), out = [], rule = S.settings.leap === 'mar1' ? 'mar1' : 'feb28';
    if (!o.on) { return out; }
    function add(date, title, text, page) { out.push({ d: A.dayStamp(date) / A.DAY, title: title, text: text, page: page }); }
    function dayBefore(date) { return A.fromStamp(A.dayStamp(date) - A.DAY); }
    S.people.forEach(function (p) {
      var next = A.nextBirthday(p, now, rule);
      for (var i = 0; i < 2; i++) {
        var date = A.birthdayIn(p, next.date.y + i, rule), n = next.turning + i, v = { name: p.name, n: I.num(n), age: I.unit(n, 'year') };
        add(date, p.self ? I.t('hb_self', v) : I.t('bd_name', v), p.self ? W('self') : W('wish', v), p.self ? 'age' : 'person-' + p.id);
        if (o.before) { add(dayBefore(date), I.t(p.self ? 'tom_self' : 'tom_name', v), AC.app.date(date), p.self ? 'age' : 'person-' + p.id); }
      }
      if (p.self) {
        A.milestones(p, rule).filter(function (m) { return m.kind !== 'birthday' && A.dayStamp(m.date) >= A.dayStamp(now); }).slice(0, 12).forEach(function (m) { add(m.date, AC.app.milestone(m), W('milestone'), 'milestones'); });
      }
    });
    S.events.forEach(function (x) {
      var date = AC.facts.nextEvent(x, now);
      if (A.dayStamp(date) < A.dayStamp(now)) { return; }
      add(date, x.name + ': ' + I.t('today'), AC.app.date(date), 'tools');
      if (o.before) { add(dayBefore(date), x.name + ': ' + I.t('tomorrow'), AC.app.date(date), 'tools'); }
    });
    return out.filter(function (x) { return x.d >= A.dayStamp(now) / A.DAY; }).sort(function (a, b) { return a.d - b.d; }).slice(0, 300);
  }

  /* One line of text for each of the coming days, so the widget is right even if the app stays closed. */
  function widget() {
    var A = AC.age, I = AC.i18n, S = AC.store.data, rule = S.settings.leap === 'mar1' ? 'mar1' : 'feb28', p = AC.store.find(S.current) || S.people[0];
    if (!p) { return null; }
    var first = A.dayStamp(A.now()), rows = [];
    for (var i = 0; i < 370; i++) {
      var day = A.fromStamp(first + i * A.DAY), noon = Object.assign({}, day, { h: 23, mi: 59, s: 59 }), a = A.diff(p, noon, rule), n = A.nextBirthday(p, day, rule);
      var big = a.years ? [a.years, 'year'] : a.months ? [a.months, 'month'] : [a.days, 'day'];
      var rest = [I.unitWord(big[0], big[1])];
      if (a.years && a.months) { rest.push(I.unit(a.months, 'month')); }
      if ((a.years || a.months) && a.days) { rest.push(I.unit(a.days, 'day')); }
      var kind = p.self ? '_self' : p.name ? '_name' : '_other', v = { name: p.name, n: I.num(n.turning), age: I.unit(n.turning, 'year'), days: I.unit(n.days, 'day') };
      var other = S.people.filter(function (x) { return x.id !== p.id; }).map(function (x) { return { p: x, n: A.nextBirthday(x, day, rule) }; }).sort(function (x, y) { return x.n.days - y.n.days; })[0];
      rows.push([I.num(big[0]), rest.join(I.comma()), I.t((n.isToday ? 'hb' : n.days === 1 ? 'tom' : 'until') + kind, v),
        !other ? '' : (other.p.name || I.t('you')) + ': ' + (other.n.isToday ? I.t('today') : other.n.days === 1 ? I.t('tomorrow') : I.t('in_time', { x: I.unit(other.n.days, 'day') }))]);
    }
    return { d: first / A.DAY, rows: rows };
  }

  var sent = '';
  function plan() {
    if (!AC.app) { return; }
    var list = reminders(), json = JSON.stringify({ hour: options().hour, channel: W('title'), empty: W('empty'), items: list, widget: widget() });
    if (json !== sent) { sent = json; N.plan(json); }
    var hasOthers = AC.store.data.people.some(function (p) { return !p.self; }) || AC.store.data.events.length;
    if (hasOthers && !options().asked && !JSON.parse(N.state()).notify) {
      setTimeout(function () {
        if (options().asked) { return; }
        setOptions({ asked: true }); AC.app.toast(W('ask'), W('allow'), function () { N.askNotify(); });
      }, 3800);
    }
  }

  /* ---------- settings ---------- */

  function drawSettings() {
    var box = document.getElementById('native-settings');
    if (!box) { return; }
    var s = JSON.parse(N.state()), o = options();
    box.innerHTML = '<h3>' + W('title') + '</h3>' +
      (s.notify ? '' : '<div class="unsaved"><p>' + W('off') + '</p><button type="button" class="btn small" data-n="allow">' + W('allow') + '</button></div>') +
      '<label class="switch"><span><b>' + W('day') + '</b></span><input type="checkbox" role="switch" data-n="on"' + (o.on ? ' checked' : '') + '></label>' +
      (o.on ? '<label class="switch"><span><b>' + W('before') + '</b></span><input type="checkbox" role="switch" data-n="before"' + (o.before ? ' checked' : '') + '></label>' +
        '<div class="options" role="radiogroup" aria-label="' + W('at') + '">' + [7, 9, 12, 18, 21].map(function (h) {
          return '<label class="option"><input type="radio" name="remind-hour" value="' + h + '"' + (h === o.hour ? ' checked' : '') + '><span>' + AC.app.time(h, 0) + '</span></label>';
        }).join('') + '</div>' : '') +
      (s.widget ? '<div class="stack"><button type="button" class="btn quiet" data-n="widget">' + W('widget') + '</button></div>' : '');
    document.getElementById('native-about').innerHTML = '<a href="https://github.com/GultiLive/Agesky/blob/main/PRIVACY.md">' + W('privacy') + '</a><br>' + W('version', { x: s.version });
  }

  document.addEventListener('DOMContentLoaded', function () {
    var clock = document.getElementById('clock-options').previousElementSibling, box = document.createElement('div'), about = document.createElement('p');
    box.id = 'native-settings'; clock.parentNode.insertBefore(box, clock);
    about.id = 'native-about'; about.className = 'note native-about'; document.getElementById('settings-sheet').appendChild(about);
    box.addEventListener('change', function (e) {
      var d = e.target.dataset.n;
      if (d) { var c = {}; c[d] = e.target.checked; setOptions(c); if (d === 'on' && e.target.checked && !JSON.parse(N.state()).notify) { N.askNotify(); } }
      else { setOptions({ hour: +e.target.value }); }
      drawSettings();
    });
    box.addEventListener('click', function (e) {
      var b = e.target.closest('button');
      if (b) { if (b.dataset.n === 'allow') { N.askNotify(); } else { N.addWidget(); } }
    });
    drawSettings();

    /* Anything the user changes ends with a tap, so look for changes shortly after one. */
    var later = 0;
    function soon() { clearTimeout(later); later = setTimeout(function () { drawSettingsIfClosed(); plan(); }, 900); }
    function drawSettingsIfClosed() { if (!document.getElementById('settings-sheet').open) { drawSettings(); } }
    document.addEventListener('click', soon); document.addEventListener('change', function (e) { if (e.target.name === 'lang') { setTimeout(drawSettings, 50); } soon(); });
    document.addEventListener('submit', soon);

    /* Below the sky, keep the page from running under the phone's clock and battery. */
    var sky = document.getElementById('sky'), top = document.createElement('div');
    top.id = 'status-shade'; document.body.appendChild(top);
    function shade() { top.classList.toggle('on', window.scrollY > sky.offsetHeight - 70); }
    window.addEventListener('scroll', shade, { passive: true });

    /* Status and navigation bar icons follow the sky. */
    var last = '';
    function bars() {
      var p = AC.sky.palette(root.dataset.mood, root.dataset.weather), key = p.ground + p.dark;
      if (key !== last) { last = key; N.bars(!p.dark, parseInt(p.ground.slice(1), 16)); }
    }
    new MutationObserver(bars).observe(root, { attributes: true, attributeFilter: ['data-mood', 'data-weather'] });
    bars(); plan();
    var page = N.page();
    if (/^person-/.test(page)) { openPerson(page.slice(7)); }
    AgeSkyApp.person = openPerson;
    (document.fonts ? document.fonts.ready : Promise.resolve()).then(function () { requestAnimationFrame(function () { N.ready(); }); });
  });

  /* A birthday notification opens that person, with the wish ready to send. */
  function openPerson(id) {
    var p = AC.store.find(id);
    if (!p) { return; }
    AC.store.data.current = id; AC.store.save();
    document.querySelectorAll('dialog[open]').forEach(function (d) { d.close(); });
    AC.app.show('age'); AC.app.refresh();
    if (AC.age.nextBirthday(p, AC.age.now(), 'feb28').isToday) { setTimeout(function () { document.getElementById('wish').click(); }, 400); }
  }
})();
