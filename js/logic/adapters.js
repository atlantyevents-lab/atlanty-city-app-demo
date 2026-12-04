/* Адаптеры данных демо для логики v4 (полоса L1): профиль человека и список сессий из фикстур.
   Это единственное место модулей L1, где читаются FIX.ME, FIX.PEOPLE, FIX.PPL.EXT, FIX.SESSIONS, FIX.HALLS, FIX.SPEAKERS, FIX.dict
   и FIX.travelMin. Ядро модулей access, circle, attendance и path принимает обычные объекты (тесты строят свои входы)
   и берёт значения по умолчанию отсюда.
   Договор: qa/v4/LOGIC_API.md, разделы 1 и 2. Модуль работает в браузере демо и в node (через qa/v4/logic/load_fix.mjs):
   без DOM, хранилища, Math.random и Date, данные только читаются и копируются, исходные объекты не меняются.

   Что и по какому правилу:
   - profileOf(id): профиль участника по модели LOGIC_API, раздел 1. Для id «me» берётся FIX.ME, для остальных FIX.PEOPLE[id]
     и расширение FIX.PPL.EXT[id]. Чего нет в данных, получает безопасное значение: блоки «Бизнес-программа», «Знакомства и партнёры»,
     «КипяТОЛК и решения», круг «все», показ масштаба и посещаемости выключены (RW-ONB-02, RW-CIRC-01, RW-LEG-06).
   - Приватность чужих людей (D-47, D-59): хобби, спорт и фраза «Могу дать» попадают в профиль другого человека, только если
     его уровень видимости поля «все участники» (FIX.PPL.EXT[id].vis). Для «me» отдаётся всё.
   - RW-PROF-06 (только флаг): поле datingOpen есть в профиле, только когда включён флаг dating_field; в деловом подборе,
     круге, пути и «Кто идёт» оно не участвует.
   - sessionsOf(): сессии из FIX.SESSIONS с началом start и концом end (абсолютные минуты от 25.02 00:00, FIX.logic.time). */
(function () {
  'use strict';
  var FIX = window.FIX = window.FIX || {};
  var L = FIX.logic = FIX.logic || {};

  /* ---------- справочники адаптера ---------- */

  var TARIFF_CODE = { 'Оптимум': 'optimum', 'Бизнес': 'business', 'Первый класс': 'first', 'Спутник': 'companion' };
  var TARIFF_NAME = { optimum: 'Оптимум', business: 'Бизнес', first: 'Первый класс', companion: 'Спутник' };

  /* шесть блоков участия (RW-ONB-02): id и названия из TZ_05, по умолчанию отмечены первые три */
  var BLOCKS = [
    { id: 'biz', name: 'Бизнес-программа' },
    { id: 'people', name: 'Знакомства и партнёры' },
    { id: 'kt', name: 'КипяТОЛК и решения' },
    { id: 'sport', name: 'Спорт и здоровье' },
    { id: 'family', name: 'Семья и дети' },
    { id: 'leisure', name: 'Отдых и вечера' }
  ];
  var BLOCKS_DEFAULT = ['biz', 'people', 'kt'];
  var CIRCLE_TICKETS = ['optimum', 'business', 'first'];
  var CIRCLE_SCALES = ['all', 'up', 'mine'];
  /* допустимые синонимы значений масштаба круга: экраны могут записать их иначе, чем договор */
  var SCALE_ALIAS = { all: 'all', up: 'up', mine: 'mine', mine_up: 'up', mine_and_up: 'up', my_and_up: 'up', mineup: 'up',
    only_mine: 'mine', my: 'mine', same: 'mine' };

  /* ---------- мелкие помощники ---------- */

  function strList(v) {
    var out = [], seen = {};
    (Array.isArray(v) ? v : []).forEach(function (x) {
      if (typeof x === 'string' && x && !seen[x]) { seen[x] = true; out.push(x); }
    });
    return out;
  }
  function copyJson(v) { return v === undefined ? v : JSON.parse(JSON.stringify(v)); }
  function flagOn(name) {
    return !!(L.flags && L.flags.get(name));
  }

  /* тариф: русское название из фикстур или уже код; неизвестное получает наименьшие права (Оптимум) */
  function normTariff(t) {
    if (t && TARIFF_CODE[t]) { return TARIFF_CODE[t]; }
    if (t && TARIFF_NAME[t]) { return t; }
    return 'optimum';
  }

  /* круг общения (RW-CIRC-01): { tickets: 'all' | коды из Оптимум, Бизнес, Первый класс, scale: all | up | mine } */
  function normCircle(c) {
    var out = { tickets: 'all', scale: 'all' };
    if (!c || typeof c !== 'object') { return out; }
    if (Array.isArray(c.tickets)) {
      var set = [];
      c.tickets.forEach(function (t) {
        var code = TARIFF_CODE[t] || t;
        if (CIRCLE_TICKETS.indexOf(code) >= 0 && set.indexOf(code) < 0) { set.push(code); }
      });
      /* все три категории или пустой набор — то же, что «все» */
      if (set.length > 0 && set.length < CIRCLE_TICKETS.length) {
        out.tickets = CIRCLE_TICKETS.filter(function (t) { return set.indexOf(t) >= 0; });
      }
    }
    var sc = SCALE_ALIAS[c.scale];
    if (sc && CIRCLE_SCALES.indexOf(sc) >= 0) { out.scale = sc; }
    return out;
  }

  function blocksOf(v) {
    if (!Array.isArray(v)) { return BLOCKS_DEFAULT.slice(); }
    var ids = BLOCKS.map(function (b) { return b.id; });
    return strList(v).filter(function (b) { return ids.indexOf(b) >= 0; });
  }

  function goalsOf(v) {
    return (Array.isArray(v) ? v : []).filter(function (g) { return g && typeof g.task === 'string'; }).map(function (g) {
      var o = { task: g.task };
      if (g.phrase) { o.phrase = g.phrase; }
      if (g.main) { o.main = true; }
      return o;
    });
  }

  function taskNowOf(v) {
    if (!v || typeof v.task !== 'string') { return null; }
    var o = { task: v.task };
    if (v.text) { o.text = v.text; }
    o.horizon = typeof v.horizon === 'number' ? v.horizon : 60;
    return o;
  }

  /* карточки бизнеса: только поля договора (без названия, сайта и признаков сверки) */
  function businessesOf(v) {
    return (Array.isArray(v) ? v : []).map(function (b, i) {
      var o = { id: b.id || ('b' + (i + 1)) };
      if (b.main) { o.main = true; }
      o.sphere = b.sphere;
      if (b.sub != null) { o.sub = b.sub; }
      o.scale = b.scale;
      ['headcount', 'stage', 'role'].forEach(function (k) { if (b[k] != null) { o[k] = b[k]; } });
      ['geoNow', 'geoPlan', 'model', 'segment'].forEach(function (k) { if (Array.isArray(b[k])) { o[k] = strList(b[k]); } });
      return o;
    });
  }

  /* поле другого человека доступно подбору, только если его видимость «все участники» (D-47); нет записи — доступно */
  function openToAll(ext, field) {
    return !ext || !ext.vis || !(field in ext.vis) || ext.vis[field] === 'all';
  }

  function findPerson(id) {
    var list = FIX.PEOPLE || [];
    for (var i = 0; i < list.length; i++) { if (list[i].id === id) { return list[i]; } }
    return null;
  }
  function extOf(id) { return (FIX.PPL && FIX.PPL.EXT && FIX.PPL.EXT[id]) || null; }

  /* люди без окон сегодня и завтра не принимают встречи (комментарий данных, fx_people.js, AVAIL2) */
  function acceptsByWindows(ext) {
    if (!ext) { return true; }
    var a = (ext.avail || []).length, b = (ext.avail2 || []).length;
    return a + b > 0;
  }

  /* ---------- профиль ---------- */

  function profileOf(id) {
    var isMe = id === 'me';
    var person = isMe ? null : findPerson(id);
    if (!isMe && !person) { return null; }
    var base = isMe ? (FIX.ME || {}) : person;
    var ext = isMe ? base : (extOf(id) || {});
    /* own — источник настроек и полей анкеты: у «me» это FIX.ME, у людей расширение PPL.EXT */
    var own = ext;
    var p = { id: isMe ? 'me' : person.id, name: base.name || '', tariff: normTariff(base.tariff) };
    var city = isMe ? base.city : ext.city;
    if (city) { p.city = city; }
    p.blocks = blocksOf(own.blocks);
    p.hobbies = isMe || openToAll(ext, 'hobbies') ? strList(own.hobbies) : [];
    p.sports = isMe || openToAll(ext, 'sports') ? strList(own.sports) : [];
    p.expertise = strList(own.expertise);
    p.seek = strList(own.seek);
    p.give = strList(own.give);
    if (own.givePhrase && (isMe || openToAll(ext, 'givePhrase'))) { p.givePhrase = own.givePhrase; }
    p.goalsYear = goalsOf(own.goalsYear);
    p.taskNow = taskNowOf(own.taskNow);
    p.justMeet = !!own.justMeet;
    p.businesses = businessesOf(own.businesses);
    p.circle = normCircle(own.circle);
    p.showScale = own.showScale === true;
    /* RW-PROF-09, RW-CIRC-04: расхождение заявленного диапазона с открытыми данными (FIX.scaleGapOf, волна 4); у кандидата «Круга» вес снижается */
    if (typeof FIX.scaleGapOf === 'function') {
      var gap = FIX.scaleGapOf(p.id);
      if (gap !== null && gap !== undefined) { p.scaleGap = gap; }
    }
    p.showAttendance = own.showAttendance === true;
    p.discoverable = typeof own.discoverable === 'boolean' ? own.discoverable : true;
    p.acceptsRequests = typeof own.acceptsRequests === 'boolean' ? own.acceptsRequests : (isMe ? true : acceptsByWindows(ext));
    p.blocked = strList(own.blocked);
    /* RW-PROF-06: «Личные знакомства» только под флагом dating_field; в подборе поле не участвует */
    if (flagOn('dating_field')) { p.datingOpen = own.datingOpen === true; }
    return p;
  }

  /* ---------- сессии ---------- */

  function fromFixturesHalls() {
    var map = {};
    (FIX.HALLS || []).forEach(function (h) {
      map[h.id] = { id: h.id, name: h.name, short: h.short, place: h.place, zone: h.zone };
    });
    return map;
  }

  function toSession(s, halls) {
    var start = L.time.abs(s.day, s.time);
    var h = halls[s.hall];
    var o = {
      id: s.id, day: s.day, time: s.time, dur: s.dur, title: s.title, format: s.format, hall: s.hall
    };
    /* зона КипяТОЛК у самой сессии (rt, mentor, meetups, workshop; D-67) важнее зоны зала («отель», «экспо»): так сессия видна фильтру «Зал и зона» */
    if (s.zone) { o.zone = s.zone; } else if (h && h.zone) { o.zone = h.zone; }
    o.tasks = strList(s.tasks);
    o.label = s.label;
    if (s.label2) { o.label2 = s.label2; }
    o.speakers = strList(s.speakers);
    o.cap = s.cap;
    o.left = s.left;
    o.access = s.access || 'all';
    if (s.bookable !== undefined) { o.bookable = s.bookable; }
    /* окно воркшопа экспонента (id экспонента) и дресс-код вечернего события (D-77) — как в FIX.SESSIONS */
    if (s.exhibitor) { o.exhibitor = s.exhibitor; }
    if (s.dress) { o.dress = s.dress; }
    o.start = start;
    o.end = start + s.dur;
    return o;
  }

  /* все сессии фикстур в порядке FIX.SESSIONS; при каждом вызове новые объекты */
  function sessionsOf() {
    var halls = fromFixturesHalls();
    return (FIX.SESSIONS || []).map(function (s) { return toSession(s, halls); });
  }

  /* ---------- прочие адаптеры для модулей L1 ---------- */

  /* спикеры: ключ → { name, expertise } (id задач) */
  function fromFixturesSpeakers() {
    var map = {};
    var sp = FIX.SPEAKERS || {};
    Object.keys(sp).forEach(function (k) {
      map[k] = { name: sp[k].name, expertise: strList(sp[k].expertise) };
    });
    return map;
  }

  /* минуты переезда между залами по матрице демо: тот же зал — 0, нет данных — null */
  function fromFixturesTravel() {
    return function (a, b) {
      if (a === b) { return 0; }
      if (!a || !b || typeof FIX.travelMin !== 'function') { return null; }
      var m = FIX.travelMin(a, b);
      return typeof m === 'number' ? m : null;
    };
  }

  /* названия для подстановки в тексты причин; нет словаря — подставляется id */
  function fromFixturesNames() {
    var d = FIX.dict;
    function entry(kind, id) { return d && typeof d.get === 'function' ? d.get(kind, id) : null; }
    function plain(kind) {
      return function (id) {
        if (d && typeof d.name === 'function') { return d.name(kind, id) || id; }
        return id;
      };
    }
    var blockName = {};
    BLOCKS.forEach(function (b) { blockName[b.id] = b.name; });
    return {
      task: plain('TASKS'),
      label: plain('LABELS'),
      hobby: plain('HOBBIES'),
      sphere: plain('SPHERES'),
      seek: function (id) { var e = entry('SEEK', id); return (e && e.seek) || id; },
      give: function (id) { var e = entry('SEEK', id); return (e && e.give) || id; },
      block: function (id) { return blockName[id] || id; },
      tariff: function (code) { return TARIFF_NAME[code] || code; }
    };
  }

  var api = {
    profileOf: profileOf,
    sessionsOf: sessionsOf,
    fromFixturesHalls: fromFixturesHalls,
    fromFixturesSpeakers: fromFixturesSpeakers,
    fromFixturesTravel: fromFixturesTravel,
    fromFixturesNames: fromFixturesNames,
    normTariff: normTariff,
    normCircle: normCircle,
    TARIFFS: Object.keys(TARIFF_NAME),
    TARIFF_NAME: copyJson(TARIFF_NAME),
    BLOCKS: copyJson(BLOCKS),
    BLOCKS_DEFAULT: BLOCKS_DEFAULT.slice()
  };
  L.adapters = api;
  /* договор LOGIC_API, раздел 2: функции доступны прямо из FIX.logic */
  L.profileOf = profileOf;
  L.sessionsOf = sessionsOf;
})();
