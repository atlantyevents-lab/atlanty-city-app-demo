/* «Кто идёт» на карточке сессии: FIX.logic.attendance.going(session, viewer, goingIds, profiles, params)
   и набор «кто идёт» для демо: attendance.seedGoing(sessions, ids, seed).
   Договор: qa/v4/LOGIC_API.md, раздел 2. Правила: RW-PROG-05, RW-PATH-07, RW-CIRC-02, DEV-05 раздел 7, параметр attendance.min_visible.
   Чистые функции: без DOM, хранилища, Math.random и Date; входные объекты не меняются; случайности нет — порядок «по кругу» задаёт seed.

   going → { count, shown: id[] (до 6), namesVisible: bool, introduce: [{ id, reasonKey, reasonText }] (до 3), note }.
   Что и по какому правилу:
   1. count — сколько человек идёт (все уникальные id из goingIds, зритель в том числе, если он среди них).
   2. Показать имя можно только тому, у кого включён показ посещаемости (showAttendance, RW-PATH-07; по умолчанию выключен), кто виден
      в каталоге (discoverable), не в блокировке ни в одну сторону и проходит «Круг» зрителя (RW-CIRC-02). Зритель сам не показывается.
   3. Если таких людей меньше attendance.min_visible (по умолчанию 5), имён нет: shown и introduce пусты, остаются число и причина,
      почему имён нет (note). Порог считается по тем, кого можно показать зрителю, поэтому по малой группе человека не опознать.
   4. shown — до attendance.avatars_max (6) людей в порядке goingIds. introduce — «С кем познакомиться»: до attendance.introduce_max (3)
      людей из показанных, кто принимает заявки (acceptsRequests), по силе совпадения с зрителем; причина — самый весомый сигнал
      из DEV-05 2.2 (сигналы 1, 2, 4, 5, 9, 12, 13). Без совпадения человек в «С кем познакомиться» не попадает. Масштаб в причинах
      не используется (D-47). «Личные знакомства» (RW-PROF-06) в подборе не участвуют.
   5. «Круг» зрителя строится по всем профилям из profiles (если передан шире, чем идущие, порог круга считается по ним);
      opts.circleOk(id) подменяет предикат. Допущения 4 и 5 в DEV-05 не определены, выбраны простейшие детерминированные.

   seedGoing → { going: { sessionId: id[] }, consent: id[], perPerson: { id: sessionId[] } } — у каждой сессии фикстур список людей,
   у людей фикстур путей нет, поэтому набор строится по seed: устойчив к повтору и перестановке входа, не противоречит доступу
   по билету (FIX.logic.access), не ставит человека на пересекающиеся сессии (переезд travel + 5 минут, как в пути), не превышает
   число занятых мест (cap − left) и число сессий в день. consent — кто из людей разрешил показ посещаемости (около 60%). */
(function () {
  'use strict';
  var FIX = window.FIX = window.FIX || {};
  var L = FIX.logic = FIX.logic || {};

  /* локальные значения по умолчанию, которых нет в реестре DEV-05 раздел 1: читаются из params, если параметр заведён */
  var DEFAULTS = {
    'attendance.avatars_max': 6, 'attendance.introduce_max': 3,
    'path.buffer_min': 5, 'path.travel_unknown_min': 12
  };

  function param(params, key, def) {
    var P = params || L.params;
    try {
      var v = P.get(key);
      return v === undefined ? def : v;
    } catch (e) {
      return def;
    }
  }
  function num(v, def) { var n = Number(v); return isFinite(n) ? n : def; }

  function uniq(list) {
    var out = [], seen = Object.create(null);
    (Array.isArray(list) ? list : []).forEach(function (x) {
      if (typeof x === 'string' && x && !seen[x]) { seen[x] = true; out.push(x); }
    });
    return out;
  }
  function inter(a, b) {
    var set = Object.create(null);
    (b || []).forEach(function (x) { set[x] = true; });
    return uniq(a).filter(function (x) { return set[x] === true; });
  }
  function jaccard(a, b) {
    var ua = uniq(a), ub = uniq(b);
    var i = inter(ua, ub).length, u = ua.length + ub.length - i;
    return u === 0 ? 0 : i / u;
  }

  function indexProfiles(profiles) {
    var map = Object.create(null);
    if (Array.isArray(profiles)) {
      profiles.forEach(function (p) { if (p && p.id) { map[p.id] = p; } });
    } else if (profiles && typeof profiles === 'object') {
      Object.keys(profiles).forEach(function (k) { var p = profiles[k]; if (p) { map[p.id || k] = p; } });
    }
    return map;
  }

  /* названия для подстановки в тексты причин; нет словаря — подставляется id */
  function defaultNames() {
    if (L.adapters && L.adapters.fromFixturesNames) { return L.adapters.fromFixturesNames(); }
    var id = function (x) { return x; };
    return { task: id, label: id, hobby: id, sphere: id, seek: id, give: id, block: id, tariff: id };
  }

  /* ---------- причины и сила совпадения (сигналы DEV-05 2.2) ---------- */

  /* порядок приоритета ключей при равной оценке; шаблоны в духе ref.reason_template */
  var REASONS = {
    seek_give: { w: 3, text: 'Вы ищете «{x}», у человека это в «Могу дать»' },
    task_expert: { w: 3, text: 'Человек разбирается в вашей задаче «{x}»' },
    same_task: { w: 3, text: 'У вас обоих задача «{x}»' },
    give_seek: { w: 3, text: 'Человек ищет «{x}», а вы можете это дать' },
    goal_expert: { w: 2, text: 'Человек разбирается в вашей цели «{x}»' },
    same_goal: { w: 2, text: 'У вас обоих цель на год «{x}»' },
    same_sphere: { w: 2, text: 'Вы из одной сферы: «{x}»' },
    hobby: { w: 2, text: 'Общее увлечение: «{x}»' },
    sport: { w: 2, text: 'Общий спорт: «{x}»' },
    same_city: { w: 1, text: 'Вы оба из города «{x}»' }
  };
  var REASON_ORDER = ['seek_give', 'task_expert', 'same_task', 'give_seek', 'goal_expert', 'same_goal', 'same_sphere', 'hobby', 'sport', 'same_city'];

  function goalTasks(p) { return uniq((p.goalsYear || []).map(function (g) { return g && g.task; })); }
  function mainBusiness(p) {
    var bs = (p.businesses || []).filter(function (b) { return b && b.sphere; });
    return bs.filter(function (b) { return b.main; })[0] || bs[0] || null;
  }

  /* сигналы пары (зритель V, человек C): список { key, value, contrib }, contrib = вес × значение 0…1 */
  function signals(V, C, names) {
    var out = [];
    function add(key, value, f) { if (f > 0) { out.push({ key: key, value: value, contrib: REASONS[key].w * f }); } }
    /* 1. «Ищу» зрителя и «Могу дать» человека, плюс обратное; при взаимности прибавка 0,2 */
    var sg = inter(V.seek, C.give), gs = inter(C.seek, V.give);
    if (sg.length || gs.length) {
      var f1 = 0.6 * sg.length / Math.max(1, uniq(V.seek).length) + 0.4 * gs.length / Math.max(1, uniq(C.seek).length);
      if (sg.length && gs.length) { f1 = Math.min(1, f1 + 0.2); }
      if (sg.length) { add('seek_give', names.seek(sg[0]), f1); } else { add('give_seek', names.seek(gs[0]), f1); }
    }
    /* 2. главная задача: у человека в экспертизе эта задача (1) либо у него та же главная задача (0,7) */
    var tn = V.taskNow && V.taskNow.task;
    if (tn) {
      if ((C.expertise || []).indexOf(tn) >= 0) { add('task_expert', names.task(tn), 1); }
      else if (C.taskNow && C.taskNow.task === tn) { add('same_task', names.task(tn), 0.7); }
    }
    /* 4. цели на год: коэффициент Жаккара */
    var gv = goalTasks(V), gc = goalTasks(C);
    var commonGoals = inter(gv, gc);
    add('same_goal', commonGoals.length ? names.task(commonGoals[0]) : '', jaccard(gv, gc));
    /* 9. экспертиза человека содержит задачу годовой цели зрителя */
    var ex = inter(gv, C.expertise);
    if (ex.length) { add('goal_expert', names.task(ex[0]), 1); }
    /* 5. сфера и подотрасль (таблицы смежности нет: смежные сферы дают 0) */
    var bv = mainBusiness(V), bc = mainBusiness(C);
    if (bv && bc) {
      if (bv.sub && bv.sub === bc.sub) { add('same_sphere', names.sphere(bv.sub), 1); }
      else if (bv.sphere === bc.sphere) { add('same_sphere', names.sphere(bv.sphere), 0.8); }
    }
    /* 12. хобби и спорт: Жаккар по объединению, причина — первое общее значение */
    var hv = uniq((V.hobbies || []).concat(V.sports || [])), hc = uniq((C.hobbies || []).concat(C.sports || []));
    var j = jaccard(hv, hc);
    if (j > 0) {
      var commonSport = inter(V.sports, C.sports), commonHobby = inter(V.hobbies, C.hobbies);
      if (commonHobby.length) { add('hobby', names.hobby(commonHobby[0]), j); }
      else if (commonSport.length) { add('sport', names.hobby(commonSport[0]), j); }
      else { var any = inter(hv, hc)[0]; add('hobby', names.hobby(any), j); }
    }
    /* 13. город */
    if (V.city && V.city === C.city) { add('same_city', V.city, 1); }
    return out;
  }

  /* лучшая причина и общая оценка: самый весомый сигнал, при равенстве — по порядку REASON_ORDER */
  function bestReason(sigs) {
    if (!sigs.length) { return null; }
    var best = sigs[0];
    sigs.forEach(function (s) {
      if (s.contrib > best.contrib + 1e-9 || (Math.abs(s.contrib - best.contrib) <= 1e-9 && REASON_ORDER.indexOf(s.key) < REASON_ORDER.indexOf(best.key))) { best = s; }
    });
    var total = sigs.reduce(function (a, s) { return a + s.contrib; }, 0);
    return { key: best.key, text: REASONS[best.key].text.replace('{x}', best.value), score: total };
  }

  /* ---------- круг и блокировки ---------- */

  function blockedPair(V, C) {
    return (V.blocked || []).indexOf(C.id) >= 0 || (C.blocked || []).indexOf(V.id) >= 0;
  }

  function circleActive(c) { return !!c && (Array.isArray(c.tickets) || (c.scale && c.scale !== 'all')); }

  /* предикат «человек проходит круг зрителя» по всем профилям словаря */
  function circlePredicate(viewer, byId, params) {
    if (!circleActive(viewer.circle)) { return function () { return true; }; }
    if (!L.circle) { throw new Error('attendance.going: у зрителя включён круг, подключите circle.js или передайте opts.circleOk'); }
    var cands = Object.keys(byId).filter(function (id) { return id !== viewer.id; }).sort().map(function (id) {
      var p = byId[id];
      return { id: id, tariff: p.tariff, mainTariff: p.mainTariff, scale: L.circle.scaleOf(p), showScale: p.showScale === true, scaleGap: p.scaleGap };
    });
    return L.circle.predicate(viewer, cands, viewer.circle, params);
  }

  /* ---------- going ---------- */

  function going(session, viewer, goingIds, profiles, params, opts) {
    if (!session || typeof session !== 'object') { throw new Error('attendance.going: не передана сессия'); }
    if (!viewer || typeof viewer !== 'object') { throw new Error('attendance.going: не передан зритель'); }
    opts = opts || {};
    var byId = indexProfiles(profiles);
    var list = uniq(goingIds);
    var minVisible = num(param(params, 'attendance.min_visible', 5), 5);
    var avatarsMax = num(param(params, 'attendance.avatars_max', DEFAULTS['attendance.avatars_max']), 6);
    var introMax = num(param(params, 'attendance.introduce_max', DEFAULTS['attendance.introduce_max']), 3);
    var circleOk = typeof opts.circleOk === 'function' ? opts.circleOk : circlePredicate(viewer, byId, params);

    var eligible = list.filter(function (id) {
      if (id === viewer.id) { return false; }
      var p = byId[id];
      if (!p || p.showAttendance !== true || p.discoverable === false) { return false; }
      if (blockedPair(viewer, p)) { return false; }
      return circleOk(id) === true;
    });

    var res = { count: list.length, shown: [], namesVisible: eligible.length >= minVisible, introduce: [], note: null };
    if (!res.namesVisible) {
      if (list.length > 0) {
        res.note = { key: 'names_hidden', text: 'Имена скрыты: показ разрешили меньше ' + minVisible + ' человек' };
      }
      return res;
    }
    res.shown = eligible.slice(0, avatarsMax);

    var names = opts.names || defaultNames();
    var ranked = [];
    eligible.forEach(function (id, idx) {
      var p = byId[id];
      if (p.acceptsRequests === false) { return; }
      var r = bestReason(signals(viewer, p, names));
      if (r) { ranked.push({ id: id, idx: idx, r: r }); }
    });
    ranked.sort(function (a, b) { return b.r.score - a.r.score || a.idx - b.idx; });
    res.introduce = ranked.slice(0, introMax).map(function (e) { return { id: e.id, reasonKey: e.r.key, reasonText: e.r.text }; });
    return res;
  }

  /* ---------- seedGoing ---------- */

  /* FNV-1a, 32 бита: детерминированная замена случайности */
  function hash(str) {
    var h = 2166136261;
    for (var i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619) >>> 0;
    }
    return h >>> 0;
  }

  function seedGoing(sessions, ids, seed, opts) {
    if (!Array.isArray(sessions)) { throw new Error('attendance.seedGoing: сессии должны быть массивом'); }
    if (!Array.isArray(ids)) { throw new Error('attendance.seedGoing: люди должны быть массивом'); }
    opts = opts || {};
    var canFn = opts.canAccess || (L.access ? function (t, s) { return L.access.can(t, s, opts.params).ok; } : null);
    if (!canFn) { throw new Error('attendance.seedGoing: подключите access.js или передайте opts.canAccess'); }
    var tariffOf = opts.tariffOf || function (id) {
      var p = L.profileOf ? L.profileOf(id) : null;
      return p ? p.tariff : 'optimum';
    };
    var travel = opts.travel || (L.adapters ? L.adapters.fromFixturesTravel() : function () { return null; });
    var buffer = num(param(opts.params, 'path.buffer_min', DEFAULTS['path.buffer_min']), 5);
    var unknown = num(param(opts.params, 'path.travel_unknown_min', DEFAULTS['path.travel_unknown_min']), 12);
    var perDayMax = num(opts.perDayMax, 6);
    var consentPct = num(opts.consentPct, 60);
    var key = String(seed);

    /* люди по id, сессии по времени и id: результат не зависит от порядка входа */
    var persons = [], seenP = Object.create(null);
    ids.forEach(function (x) {
      var id = typeof x === 'string' ? x : (x && x.id);
      if (typeof id !== 'string' || !id || seenP[id]) { return; }
      seenP[id] = true;
      persons.push({ id: id, tariff: (x && typeof x === 'object' && x.tariff) || tariffOf(id) });
    });
    persons.sort(function (a, b) { return a.id < b.id ? -1 : (a.id > b.id ? 1 : 0); });
    var sess = [], seenS = Object.create(null);
    sessions.forEach(function (s) {
      if (!s || typeof s.id !== 'string' || seenS[s.id]) { return; }
      seenS[s.id] = true;
      var start = typeof s.start === 'number' ? s.start : L.time.abs(s.day, s.time);
      sess.push({ s: s, start: start, end: typeof s.end === 'number' ? s.end : start + s.dur });
    });
    sess.sort(function (a, b) { return a.start - b.start || (a.s.id < b.s.id ? -1 : (a.s.id > b.s.id ? 1 : 0)); });

    /* зазор между двумя сессиями: тот же зал 0, иначе переезд плюс запас */
    function need(a, b) {
      if (a.hall === b.hall) { return 0; }
      var t = travel(a.hall, b.hall);
      return (typeof t === 'number' ? t : unknown) + buffer;
    }
    function clash(a, b) {
      return a.start < b.end + need(a.s, b.s) && b.start < a.end + need(b.s, a.s);
    }
    /* охота идти растёт с заполненностью зала: 15% при пустом, около 75% при полном */
    function wishPct(s) {
      var occ = typeof s.cap === 'number' && s.cap > 0 && typeof s.left === 'number' ? Math.min(1, Math.max(0, (s.cap - s.left) / s.cap)) : 0.5;
      return Math.round(15 + 60 * occ);
    }
    function seats(s) {
      return typeof s.cap === 'number' && typeof s.left === 'number' ? Math.max(0, s.cap - s.left) : Infinity;
    }

    var goingMap = {}, perPerson = {}, taken = {};
    sess.forEach(function (e) { goingMap[e.s.id] = []; taken[e.s.id] = 0; });
    persons.forEach(function (p) {
      var cand = sess.filter(function (e) {
        return canFn(p.tariff, e.s) && hash(key + '|w|' + p.id + '|' + e.s.id) % 100 < wishPct(e.s);
      });
      cand.sort(function (a, b) {
        return hash(key + '|o|' + p.id + '|' + a.s.id) - hash(key + '|o|' + p.id + '|' + b.s.id) || (a.s.id < b.s.id ? -1 : 1);
      });
      var chosen = [], perDay = {};
      cand.forEach(function (e) {
        if ((perDay[e.s.day] || 0) >= perDayMax) { return; }
        if (taken[e.s.id] >= seats(e.s)) { return; }
        for (var i = 0; i < chosen.length; i++) { if (clash(e, chosen[i])) { return; } }
        chosen.push(e);
        perDay[e.s.day] = (perDay[e.s.day] || 0) + 1;
        taken[e.s.id]++;
        goingMap[e.s.id].push(p.id);
      });
      chosen.sort(function (a, b) { return a.start - b.start || (a.s.id < b.s.id ? -1 : 1); });
      perPerson[p.id] = chosen.map(function (e) { return e.s.id; });
    });
    var consent = persons.filter(function (p) { return hash(key + '|c|' + p.id) % 100 < consentPct; }).map(function (p) { return p.id; });
    return { going: goingMap, consent: consent, perPerson: perPerson };
  }

  L.attendance = {
    going: going,
    seedGoing: seedGoing,
    signals: function (V, C, names) { return signals(V, C, names || defaultNames()); },
    hash: hash,
    REASON_KEYS: REASON_ORDER.slice()
  };
})();
