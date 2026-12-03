/* Путь: FIX.logic.path (plan, preview, diff, gaps, freeIntervals, help, addItem, removeItem, restoreItem, confirmDay, pinned, filterItems).
   Договор: qa/v4/LOGIC_API.md, раздел 2. Правила: DEV-05 раздел 3 (3.1 пул, 3.2 оценка, 3.3 сборка дня, 3.4 состояния и пересборка,
   3.5 «Могу помочь»), RW-PATH-01…08, RW-PROG-05 (только группы времени). Чистый модуль: без DOM, хранилища, Math.random и Date;
   «сейчас» всегда параметр now (абсолютные минуты, FIX.logic.time); входы не меняются, результат детерминирован (ADR-08: ИИ только
   формулирует объяснения, состав и порядок считает код). Нужны time4.js, params.js, access.js и path.reasons.js; adapters.js даёт данные
   демо по умолчанию (sessionsOf, спикеры, матрица переездов, названия словарей) — ядро принимает обычные объекты через opts.

   Пункт Item — как в LOGIC_API, раздел 1, плюс необязательные поля: reasons (до двух причин, первая равна reason), conflictWith (id пунктов,
   с которыми пересекается пункт в состоянии conflict), byUser (пункт добавлен вручную, его сохраняет пересборка), otherTicket и
   availableFor (группа «С другим билетом»: коды билетов, которым открыт пункт). Числовой оценки совпадения в результатах нет (D-46).

   Интерфейс (функции чистые, результат — новые объекты):
   plan(profile, opts) → Plan. opts: variant ('balance' | 'max_biz' | 'leisure'), now, days, confirmed (Item[]: всё, что пересборка обязана
     сохранить, см. pinned), removed (id пунктов или сессий), showOtherTickets, mentorUsed, sessions, params, а для своих данных вместо
     фикстур — halls, travel, speakers, names, blockLabels, blockFormats. Без now фильтра по времени нет.
   preview(oldProfile, newProfile, opts) → { added, removed }; diff(oldPlan, newPlan) — то же по готовым путям (триггеры без смены профиля).
   gaps(items, params) → [{ day, from, to, min }]; freeIntervals(items, dayBounds, bufferFn, params) → [{ from, to }]; bufferFn({ params, travel, halls }).
   help(profile, posts, ctx) → записи-запросы с полями reason и reasons.
   addItem(plan, target, opts), removeItem(plan, itemId, opts), restoreItem(plan, itemId, opts), confirmDay(plan, day, opts)
     → { ok: true, plan, … } или { ok: false, code, … }: validation_failed (reason: no_id, no_day, bad_time, bad_windows, in_past, day_over,
     unknown_item), no_windows (blockedBy — id подтверждённых), conflict (confirmDay: items), invalid_state, tariff_closed и mentor_quota.
   pinned(plan) → Item[] для opts.confirmed; filterItems(items, { labels, formats }); balance(items); groupOf(start, params);
   score(profile, session, opts) — только для тестов и офлайн-оценки.

   Что и по какому правилу:
   1. Пул (3.1): сессия попадает в пул, если выполнено всё: у неё есть метка и задачи (охват разметки 100%, D-66; нужно и то и другое);
      она не началась до now; задача сессии входит в taskNow или goalsYear, либо метка (основная или дополнительная) открыта блоками
      участия профиля; нет жёсткого пересечения с зафиксированными пунктами (opts.confirmed) с учётом переезда; доступ по билету
      разрешён (access.can, D-26). Недоступные сессии при showOtherTickets уходят в otherTicket, иначе отбрасываются.
      Блок открывает метки: biz, people, kt — «biz»; sport — «sport» и «health»; family — «family»; leisure — «fun» (допущение: DEV-05
      называет только пример блока «Спорт и здоровье»; метка «personal» блоками не открывается, она приходит через задачи; можно
      переопределить opts.blockLabels). Вариант «Максимум бизнеса» берёт только сессии с основной меткой «biz»; «Отдых и семья»
      дополнительно открывает «family» и «fun».
   2. Оценка (3.2): 3·[taskNow] + 2·J(goalsYear, tasks) + 1,5·[метка в блоках] + 1·[спикер] + 1·[формат] − штраф. J — коэффициент
      Жаккара множества задач годовых целей и задач сессии. «Спикер»: экспертиза спикера содержит задачу целей человека (taskNow или
      goalsYear; допущение, как сигнал 9 подбора людей: в DEV-05 3.2 «сфера человека» не расшифрована). «Формат»: формат сессии
      есть среди форматов блоков профиля (BLOCK_FORMATS, допущение: таблицы в DEV-05 нет; можно переопределить opts.blockFormats).
      Штраф: 1 за третью подряд сессию в одном зале без перерыва (перерывом считается пауза не короче path.gap_show_min); 0,5 за
      повторного спикера в пути. Штрафы считаются при сборке, по уже выбранным пунктам.
   3. Сборка дня (3.3): жадно по убыванию оценки (при равенстве раньше начало, затем id); пункт не ставится, если пересекается с
      выбранными с учётом переезда travelMin(a, b) + 5 минут (path.buffer_min). В одном зале запас 0. Пары залов без прямого значения
      матрицы считаются кратчайшим путём через промежуточные залы (как pathTransit демо); если связи нет совсем — path.travel_unknown_min
      (12 минут, то же значение, что в attendance.seedGoing); у пункта без зала (стенд, встреча) переезд не считается, остаётся запас
      5 минут. Деловыми считаются пункты с основной меткой «biz»; их не больше min(path.items_day_max, path.balanced), в «Максимум
      бизнеса» — path.max_business, в «Отдых и семья» — не больше трёх (path.leisure_business_max, значение из DEV-05 3.3 п. 6),
      считая и зафиксированные пункты дня.
      Мягкие правила: окно 13:00–14:00 (path.lunch_window) — штраф 1 за пересечение (число DEV-05 не задаёт; сильное совпадение его
      перевешивает); утренний пункт «sport» или «health», если выбран блок «Спорт и здоровье», и одно вечернее событие «fun», если
      выбран блок «Отдых и вечера», ставятся первыми, если помещаются (пункт с основной меткой предпочтительнее дополнительной).
      «Отдых и семья»: пункты с основной меткой «family» или «fun» берутся раньше остальных.
   4. Группы (3.3, п. 5): по минуте начала и daypart.morning_end / daypart.evening_start: до morning_end — morning, от morning_end
      до evening_start — main, дальше — evening. Промежутки (3.3, п. 4) — паузы между соседними пунктами дня не короче path.gap_show_min.
      Баланс (RW-PATH-08) — часы по основной метке пунктов дня (balance — все занимающие время пункты, balanceConfirmed — только
      подтверждённые и выполненные: критерий RW-PATH-08 говорит «по подтверждённым», а сравнивать варианты пути можно только по всем).
   5. Состояния (3.4): пересборка меняет только proposed. Всё из opts.confirmed (подтверждённые, выполненные, пропущенные и добавленные
      вручную) сохраняется как есть; opts.removed — id пунктов или сессий, которые человек убрал: они получают состояние removed и в
      группы дня не входят (список «Убранные»). Состояние conflict выводится из пересечений пунктов proposed и conflict.
   5а. Альтернативы («Заменить», RW-PATH-02, AC-PATH-08 «от 3 до 5»): для каждого предложенного пункта — до path.alternatives_max (5) сессий
      пула того же дня, которые помещаются на его место с учётом переезда; в Plan.alternatives лежат id сессий по убыванию оценки.
   6. Группа «С другим билетом» (3.4, RW-PATH-05): не больше floor(длина списка дня · path.other_ticket_max_share_pct / 100) пунктов
      на день, по убыванию оценки; в списки дня и баланс не входит.
   7. «+ Путь» (3.4): ближайшее к желаемому времени окно без пересечений; если в дне таких нет (переполненный день) — ближайшее окно,
      пересекающееся только с proposed или conflict, пункт получает состояние conflict, пересекающиеся пункты — тоже; отказ no_windows
      только если нет окна без пересечения с подтверждёнными и выполненными пунктами.
   8. «Могу помочь» (3.5): запросы type request с seek в «Могу дать» или задачей в экспертизе зрителя; порядок — сила совпадения
      (seek и задача сильнее одного признака), затем свежесть createdAt (новее выше), затем id. Дополнительно скрываются запросы
      заблокированных людей (в обе стороны), чтобы не нарушить блокировку. */
(function () {
  'use strict';
  var FIX = window.FIX = window.FIX || {};
  var L = FIX.logic = FIX.logic || {};

  /* ===================== правила как данные ===================== */

  /* веса оценки, DEV-05 3.2 */
  var WEIGHTS = { taskNow: 3, goals: 2, label: 1.5, speaker: 1, format: 1 };
  /* штрафы 3.2 и мягкое окно 3.3 п. 3 (число для окна — допущение) */
  var PENALTY = { hallRun: 1, repeatSpeaker: 0.5, lunch: 1 };
  var HALL_RUN = 3;
  var LABEL_IDS = ['biz', 'sport', 'health', 'personal', 'family', 'fun'];
  var BLOCK_LABELS = {
    biz: ['biz'], people: ['biz'], kt: ['biz'], sport: ['sport', 'health'], family: ['family'], leisure: ['fun']
  };
  var BLOCK_FORMATS = {
    biz: ['Кейс', 'Практикум', 'Бизнес-разбор', 'Мастер-класс', 'Лекция', 'Дискуссия', 'Тренинг', 'Тренд-репорт', 'Паблик-ток', 'ТЭД'],
    people: ['Знакомишная', 'Партнёришная', 'Точка сборки', 'Митап', 'Питч-сессия', 'Бизнес-встреча', 'Квартирник', 'Печа-куча', 'Личная презентация'],
    kt: ['Экспертная гостиная', 'Менторская гостиная', 'Экспертный стол', 'Страт-сессия', 'Бизнес-разбор'],
    sport: ['Развлекательный практикум', 'Тренинг'],
    family: ['Развлекательный практикум', 'Мастер-класс'],
    leisure: ['Вечер бизнес-провалов', 'Синемалогия', 'Баттл', 'Квартирник', 'Развлекательный практикум', 'Отношеничная']
  };
  var VARIANTS = [
    { id: 'balance', name: 'Баланс' },
    { id: 'max_biz', name: 'Максимум бизнеса' },
    { id: 'leisure', name: 'Отдых и семья' }
  ];
  var VARIANT_BY_ID = {};
  VARIANTS.forEach(function (v) { VARIANT_BY_ID[v.id] = v; });
  var LEISURE_LABELS = ['family', 'fun'];
  var LEISURE_KIND_LABELS = ['fun', 'family', 'sport', 'health'];
  /* форматы фильтра «Практики» (D-41) плюс мастер-класс и тренинг: вид пункта workshop */
  var WORKSHOP_FORMATS = ['Страт-сессия', 'Бизнес-разбор', 'Питч-сессия', 'Практикум', 'Развлекательный практикум', 'Митап', 'Мастер-класс', 'Тренинг'];
  var KINDS = ['session', 'mentor', 'workshop', 'stand', 'meeting', 'leisure'];
  /* состояния: занимают время / видны в списке дня */
  var OCCUPYING = { proposed: true, confirmed: true, conflict: true, done: true };
  var SHOWN = { proposed: true, confirmed: true, conflict: true, done: true, skipped: true };
  var STATES = ['proposed', 'confirmed', 'conflict', 'done', 'skipped', 'removed'];
  var ID_PREFIX = 'pi_';
  var GAP_SHOW_DEFAULT = 25;

  /* ===================== мелкие помощники ===================== */

  function T() {
    if (!L.time) { throw new Error('path: не подключён time4.js'); }
    return L.time;
  }
  function copy(v) { return v === undefined ? v : JSON.parse(JSON.stringify(v)); }
  function hasOwn(o, k) { return Object.prototype.hasOwnProperty.call(o, k); }
  function has(list, x) { return list.indexOf(x) >= 0; }
  function uniq(list) {
    var out = [], seen = {};
    (Array.isArray(list) ? list : []).forEach(function (x) {
      if (typeof x === 'string' && x && !hasOwn(seen, x)) { seen[x] = true; out.push(x); }
    });
    return out;
  }
  /* значение справочника по ключу только из собственных свойств (служебные имена вроде constructor не должны срабатывать) */
  function listOf(map, key) { return hasOwn(map, key) && Array.isArray(map[key]) ? map[key] : []; }
  function idSet(list) {
    var m = {};
    (Array.isArray(list) ? list : []).forEach(function (x) { if (typeof x === 'string') { m[x] = true; } });
    return m;
  }
  function round9(x) { return Math.round(x * 1e9) / 1e9; }
  function round2(x) { return Math.round(x * 100) / 100; }
  function cmpStr(a, b) { return a < b ? -1 : (a > b ? 1 : 0); }
  function byStartCmp(a, b) { return a.start - b.start || a.end - b.end || cmpStr(String(a.id), String(b.id)); }
  function fail(code, extra) {
    var r = { ok: false, code: code };
    if (extra) { Object.keys(extra).forEach(function (k) { r[k] = extra[k]; }); }
    return r;
  }
  function findById(list, id) {
    for (var i = 0; i < list.length; i++) { if (list[i].id === id) { return list[i]; } }
    return null;
  }
  function param(params, key, def) {
    var P = params || L.params;
    try {
      var v = P.get(key);
      return v === undefined ? def : v;
    } catch (e) {
      return def;
    }
  }

  /* числовые правила из реестра параметров; значения, которых в реестре нет, — с допущением по умолчанию (описано в шапке) */
  function rulesOf(params) {
    var t = T();
    var lunch = param(params, 'path.lunch_window', { from: '13:00', to: '14:00' });
    return {
      params: params || L.params,
      morningEnd: t.toMin(String(param(params, 'daypart.morning_end', '12:00'))),
      eveningStart: t.toMin(String(param(params, 'daypart.evening_start', '18:00'))),
      gapShowMin: Number(param(params, 'path.gap_show_min', GAP_SHOW_DEFAULT)),
      bufMin: Number(param(params, 'path.buffer_min', 5)),
      unknownMin: Number(param(params, 'path.travel_unknown_min', 12)),
      lunchFrom: t.toMin(String(lunch.from)),
      lunchTo: t.toMin(String(lunch.to)),
      altMax: Math.max(0, Math.floor(Number(param(params, 'path.alternatives_max', 5)))),
      standMin: Math.max(1, Math.floor(Number(param(params, 'path.stand_min', 15))))
    };
  }
  function groupAt(R, start) {
    var m = T().minOfDay(start);
    return m < R.morningEnd ? 'morning' : (m < R.eveningStart ? 'main' : 'evening');
  }

  /* ===================== входные данные ===================== */

  function normSession(s) {
    if (!s || typeof s !== 'object' || typeof s.id !== 'string') { throw new Error('path: сессия без id'); }
    var o = copy(s);
    if (typeof o.start !== 'number') { o.start = T().abs(o.day, o.time); }
    if (typeof o.end !== 'number') { o.end = o.start + Number(o.dur); }
    if (!o.day) { o.day = T().dayOf(o.start); }
    o.tasks = uniq(o.tasks);
    o.speakers = Array.isArray(o.speakers) ? o.speakers.slice() : [];
    return o;
  }

  function normFixed(list, R) {
    var out = [];
    (Array.isArray(list) ? list : []).forEach(function (it) {
      if (!it || typeof it !== 'object' || typeof it.id !== 'string' || typeof it.start !== 'number' || typeof it.end !== 'number') {
        throw new Error('path.plan: пункт в opts.confirmed должен иметь id, start и end');
      }
      var o = copy(it);
      if (!o.day) { o.day = T().dayOf(o.start); }
      if (!o.state) { o.state = 'confirmed'; }
      if (o.state === 'removed') { return; }
      o.group = groupAt(R, o.start);
      out.push(o);
    });
    return out;
  }

  /* названия для текстов причин; нет словаря — подставляется id (в демо словарь есть) */
  function namesOf(o) {
    var n = (o && o.names) || (L.adapters && L.adapters.fromFixturesNames ? L.adapters.fromFixturesNames() : null) || {};
    function f(name) { return typeof n[name] === 'function' ? n[name] : function (id) { return id; }; }
    return { task: f('task'), block: f('block'), tariff: f('tariff'), seek: f('seek') };
  }

  /* переезд: прямое значение матрицы важнее суммы; пары без значения — кратчайший путь через залы (как pathTransit демо);
     нет связи совсем — unknownMin; нет зала у пункта — 0 */
  function travelResolver(base, hallIds, unknownMin) {
    var fn = typeof base === 'function' ? base : function () { return null; };
    var ids = uniq(hallIds);
    var idx = {}, INF = 1e9, n = ids.length;
    ids.forEach(function (h, i) { idx[h] = i; });
    var D = ids.map(function (a) {
      return ids.map(function (b) {
        if (a === b) { return 0; }
        var d = fn(a, b);
        return typeof d === 'number' ? d : INF;
      });
    });
    for (var k = 0; k < n; k++) {
      for (var i = 0; i < n; i++) {
        for (var j = 0; j < n; j++) {
          if (D[i][k] + D[k][j] < D[i][j]) { D[i][j] = D[i][k] + D[k][j]; }
        }
      }
    }
    return function (a, b) {
      if (!a || !b || a === b) { return 0; }
      var d = fn(a, b);
      if (typeof d === 'number') { return d; }
      if (hasOwn(idx, a) && hasOwn(idx, b) && D[idx[a]][idx[b]] < INF) { return D[idx[a]][idx[b]]; }
      return unknownMin;
    };
  }

  /* запас между пунктом a и следующим b: 0 в одном зале, иначе переезд + path.buffer_min */
  function bufferMaker(R, travel) {
    return function (a, b) {
      if (!a || !b) { return 0; }
      if (a.hall && b.hall && a.hall === b.hall) { return 0; }
      return travel(a.hall || null, b.hall || null) + R.bufMin;
    };
  }
  /* жёсткое пересечение с учётом запаса: a и b не помещаются в любом порядке */
  function clash(buf, a, b) {
    return !(a.end + buf(a, b) <= b.start || b.end + buf(b, a) <= a.start);
  }

  function travelOf(o, hallIds, R) {
    var base = typeof o.travel === 'function' ? o.travel : (L.adapters && L.adapters.fromFixturesTravel ? L.adapters.fromFixturesTravel() : null);
    return travelResolver(base, hallIds, R.unknownMin);
  }
  /* залы: карта id → { name } или просто список id */
  function hallsOf(o) {
    if (Array.isArray(o.halls)) {
      var m = {};
      uniq(o.halls).forEach(function (id) { m[id] = {}; });
      return m;
    }
    if (o.halls && typeof o.halls === 'object') { return o.halls; }
    return L.adapters && L.adapters.fromFixturesHalls ? L.adapters.fromFixturesHalls() : {};
  }

  /* ===================== контекст сборки ===================== */

  function makeCtx(profile, opts, who) {
    if (!profile || typeof profile !== 'object') { throw new Error('path.' + who + ': не передан профиль'); }
    var o = opts || {};
    var variant = o.variant === undefined ? 'balance' : o.variant;
    if (!hasOwn(VARIANT_BY_ID, variant)) { throw new Error('path.' + who + ': неизвестный вариант пути ' + variant); }
    var ad = L.adapters || null;
    var raw = Array.isArray(o.sessions) ? o.sessions : (ad && ad.sessionsOf ? ad.sessionsOf() : null);
    if (!raw) { throw new Error('path.' + who + ': нет сессий (opts.sessions или adapters.js)'); }
    if (!L.access || typeof L.access.can !== 'function') { throw new Error('path.' + who + ': не подключён access.js'); }
    if (!L.pathReasons) { throw new Error('path.' + who + ': не подключён path.reasons.js'); }

    var R = rulesOf(o.params);
    var sessions = raw.map(normSession);
    var fixed = normFixed(o.confirmed, R);
    var days = Array.isArray(o.days) ? uniq(o.days) : uniq(sessions.map(function (s) { return s.day; }).concat(fixed.map(function (f) { return f.day; })));
    days.sort(function (a, b) { return T().abs(a, '00:00') - T().abs(b, '00:00'); });
    fixed = fixed.filter(function (f) { return has(days, f.day); });

    var blocks = uniq(profile.blocks);
    var blockLabels = o.blockLabels || BLOCK_LABELS;
    var blockFormats = o.blockFormats || BLOCK_FORMATS;
    /* метка → блок, который её открывает (null — открыта вариантом) */
    var labelOpen = {};
    blocks.forEach(function (b) {
      listOf(blockLabels, b).forEach(function (lab) { if (!hasOwn(labelOpen, lab)) { labelOpen[lab] = b; } });
    });
    if (variant === 'max_biz' && !hasOwn(labelOpen, 'biz')) { labelOpen.biz = null; }
    if (variant === 'leisure') {
      LEISURE_LABELS.forEach(function (lab) { if (!hasOwn(labelOpen, lab)) { labelOpen[lab] = null; } });
    }
    var prefFormats = {};
    blocks.forEach(function (b) {
      listOf(blockFormats, b).forEach(function (f) { if (!hasOwn(prefFormats, f)) { prefFormats[f] = b; } });
    });

    var goals = Array.isArray(profile.goalsYear) ? profile.goalsYear : [];
    var goalTasks = uniq(goals.map(function (g) { return g && g.task; }));
    var taskNow = profile.taskNow && typeof profile.taskNow.task === 'string' ? profile.taskNow.task : null;
    var interest = uniq((taskNow ? [taskNow] : []).concat(goalTasks));

    var itemsMax = Number(param(o.params, 'path.items_day_max', 6));
    var bizLimit;
    if (variant === 'max_biz') { bizLimit = Number(param(o.params, 'path.max_business', 8)); }
    else if (variant === 'leisure') { bizLimit = Math.min(itemsMax, Number(param(o.params, 'path.leisure_business_max', 3))); }
    else { bizLimit = Math.min(itemsMax, Number(param(o.params, 'path.balanced', 6))); }

    var halls = hallsOf(o);
    var hallIds = Object.keys(halls).concat(sessions.map(function (s) { return s.hall; }), fixed.map(function (f) { return f.hall; }));
    var travel = travelOf(o, hallIds, R);
    var speakers = o.speakers || (ad && ad.fromFixturesSpeakers ? ad.fromFixturesSpeakers() : {});
    var sessionsById = {};
    sessions.forEach(function (s) { sessionsById[s.id] = s; });

    return {
      profile: profile, variant: variant, variantName: VARIANT_BY_ID[variant].name, R: R, params: o.params, now: typeof o.now === 'number' ? o.now : null,
      sessions: sessions, sessionsById: sessionsById, days: days, fixed: fixed,
      fixedActive: fixed.filter(function (f) { return f.state !== 'skipped'; }),
      removedIds: removedSet(o.removed), showOther: o.showOtherTickets === true, mentorUsed: Number(o.mentorUsed) || 0,
      blocks: blocks, labelOpen: labelOpen, prefFormats: prefFormats, goalTasks: goalTasks, taskNow: taskNow, interest: interest,
      bizLimit: bizLimit, otherPct: Number(param(o.params, 'path.other_ticket_max_share_pct', 20)),
      halls: halls, speakers: speakers, names: namesOf(o), travel: travel, buf: bufferMaker(R, travel)
    };
  }

  /* id убранных пунктов (pi_<id сессии>) и сессий */
  function removedSet(list) {
    var m = {};
    (Array.isArray(list) ? list : []).forEach(function (id) {
      if (typeof id !== 'string') { return; }
      m[id.indexOf(ID_PREFIX) === 0 ? id.slice(ID_PREFIX.length) : id] = true;
    });
    return m;
  }

  /* ===================== оценка ===================== */

  function isBizSession(s) { return s.label === 'biz'; }

  function pickGoalTask(goals, inter) {
    var first = null, i;
    for (i = 0; i < goals.length; i++) {
      if (goals[i] && has(inter, goals[i].task)) {
        if (goals[i].main) { return goals[i].task; }
        if (first === null) { first = goals[i].task; }
      }
    }
    return first;
  }

  function scoreOf(c, s) {
    var parts = { taskNow: 0, goals: 0, label: 0, speaker: 0, format: 0 };
    var info = { goalTask: null, labelBlock: null, speakerName: null, speakerTask: null, formatBlock: null };
    if (c.taskNow && has(s.tasks, c.taskNow)) { parts.taskNow = WEIGHTS.taskNow; }
    var inter = c.goalTasks.filter(function (t) { return has(s.tasks, t); });
    if (inter.length > 0) {
      parts.goals = WEIGHTS.goals * inter.length / (c.goalTasks.length + s.tasks.length - inter.length);
      info.goalTask = pickGoalTask(c.profile.goalsYear, inter);
    }
    var lab = hasOwn(c.labelOpen, s.label) ? s.label : (s.label2 && hasOwn(c.labelOpen, s.label2) ? s.label2 : null);
    if (lab !== null) { parts.label = WEIGHTS.label; info.labelBlock = c.labelOpen[lab]; }
    for (var i = 0; i < s.speakers.length; i++) {
      var sp = hasOwn(c.speakers, s.speakers[i]) ? c.speakers[s.speakers[i]] : null;
      if (!sp || !Array.isArray(sp.expertise)) { continue; }
      var hit = null;
      for (var k = 0; k < sp.expertise.length; k++) { if (has(c.interest, sp.expertise[k])) { hit = sp.expertise[k]; break; } }
      if (hit !== null) { parts.speaker = WEIGHTS.speaker; info.speakerName = sp.name || null; info.speakerTask = hit; break; }
    }
    if (hasOwn(c.prefFormats, s.format)) { parts.format = WEIGHTS.format; info.formatBlock = c.prefFormats[s.format]; }
    var total = round9(parts.taskNow + parts.goals + parts.label + parts.speaker + parts.format);
    return { total: total, parts: parts, info: info };
  }

  /* слагаемые причин → до двух причин (path.reasons.top) */
  function reasonsOf(c, rec) {
    var sc = rec.sc, s = rec.s, nm = c.names, comps = [];
    if (sc.parts.taskNow > 0) { comps.push({ code: 'task_now', weight: sc.parts.taskNow, vars: { task: nm.task(c.taskNow) } }); }
    if (sc.parts.goals > 0 && sc.info.goalTask) { comps.push({ code: 'goal_year', weight: sc.parts.goals, vars: { task: nm.task(sc.info.goalTask) } }); }
    if (sc.parts.label > 0) {
      if (sc.info.labelBlock) { comps.push({ code: 'block_label', weight: sc.parts.label, vars: { block: nm.block(sc.info.labelBlock) } }); }
      else { comps.push({ code: 'variant_pick', weight: sc.parts.label, vars: { variant: c.variantName } }); }
    }
    if (sc.parts.speaker > 0 && sc.info.speakerName) {
      comps.push({ code: 'speaker_expertise', weight: sc.parts.speaker, vars: { speaker: sc.info.speakerName, task: nm.task(sc.info.speakerTask) } });
    }
    if (sc.parts.format > 0 && s.format) { comps.push({ code: 'format_pref', weight: sc.parts.format, vars: { format: s.format, block: nm.block(sc.info.formatBlock) } }); }
    if (rec.anchor) { comps.push({ code: rec.anchor.code, weight: 100, vars: { block: nm.block(rec.anchor.block) } }); }
    var out = L.pathReasons.top(comps, L.pathReasons.MAX_PER_ITEM);
    if (!out.length) { out = [L.pathReasons.reason('variant_pick', { variant: c.variantName })]; }
    return out;
  }

  /* ===================== пункты ===================== */

  function kindOf(s) {
    if (has(LEISURE_KIND_LABELS, s.label)) { return 'leisure'; }
    if (has(WORKSHOP_FORMATS, s.format)) { return 'workshop'; }
    return 'session';
  }

  function itemOf(c, rec, state, reasons) {
    var s = rec.s;
    var it = { id: ID_PREFIX + s.id, kind: kindOf(s), sessionId: s.id, day: s.day, start: s.start, end: s.end };
    if (s.hall) { it.hall = s.hall; }
    if (s.hall && c.halls[s.hall] && c.halls[s.hall].name) { it.place = c.halls[s.hall].name; }
    it.title = s.title;
    it.label = s.label;
    if (s.label2) { it.label2 = s.label2; }
    if (s.format) { it.format = s.format; }
    it.tasks = s.tasks.slice();
    it.group = groupAt(c.R, s.start);
    it.state = state;
    it.reasons = reasons;
    it.reason = reasons[0];
    return it;
  }

  /* ===================== промежутки, баланс, конфликты ===================== */

  function isOccupying(it) { return OCCUPYING[it.state === undefined ? 'proposed' : it.state] === true; }

  /* паузы между соседними пунктами дня не короче minLen; пересекающиеся пункты паузу не дают */
  function gapRows(dayItems, minLen) {
    var out = [], maxEnd = null;
    dayItems.slice().sort(byStartCmp).forEach(function (it) {
      if (maxEnd !== null && it.start - maxEnd >= minLen) { out.push({ from: maxEnd, to: it.start, min: it.start - maxEnd }); }
      maxEnd = maxEnd === null ? it.end : Math.max(maxEnd, it.end);
    });
    return out;
  }

  function balanceOf(items) {
    var b = {};
    LABEL_IDS.forEach(function (l) { b[l] = 0; });
    items.forEach(function (it) { if (hasOwn(b, it.label)) { b[it.label] += (it.end - it.start) / 60; } });
    LABEL_IDS.forEach(function (l) { b[l] = round2(b[l]); });
    return b;
  }

  function statsOf(items, days, otherCount) {
    var byState = {};
    STATES.forEach(function (st) { byState[st] = 0; });
    items.forEach(function (it) { if (hasOwn(byState, it.state)) { byState[it.state]++; } });
    var occ = items.filter(isOccupying);
    var hours = balanceOf(occ);
    var labels = LABEL_IDS.map(function (l, i) { return { label: l, hours: hours[l], i: i }; })
      .filter(function (e) { return e.hours > 0; })
      .sort(function (a, b) { return b.hours - a.hours || a.i - b.i; })
      .map(function (e) { return { label: e.label, hours: e.hours }; });
    var bizByDay = {};
    days.forEach(function (d) {
      bizByDay[d] = items.filter(function (it) { return it.day === d && isOccupying(it) && it.label === 'biz'; }).length;
    });
    var total = 0;
    items.forEach(function (it) { if (SHOWN[it.state]) { total++; } });
    return { total: total, byState: byState, hours: hours, labels: labels, businessByDay: bizByDay, days: days.length, otherTicket: otherCount || 0 };
  }

  /* списки дня по группам, промежутки, баланс; группа пунктов пересчитывается по границам daypart */
  function layout(items, days, R, otherCount) {
    var byDay = {};
    items.forEach(function (it) { it.group = groupAt(R, it.start); });
    days.forEach(function (d) {
      var di = items.filter(function (it) { return it.day === d && SHOWN[it.state] === true; }).sort(byStartCmp);
      var rec = { morning: [], main: [], evening: [], gaps: [], balance: null, balanceConfirmed: null };
      di.forEach(function (it) { rec[it.group].push(it); });
      var occ = di.filter(isOccupying);
      rec.gaps = gapRows(occ, R.gapShowMin);
      rec.balance = balanceOf(occ);
      rec.balanceConfirmed = balanceOf(occ.filter(function (it) { return it.state === 'confirmed' || it.state === 'done'; }));
      byDay[d] = rec;
    });
    return { byDay: byDay, stats: statsOf(items, days, otherCount) };
  }

  /* conflict выводится из пересечений: для пунктов proposed и conflict пересчитываются пересечения со всеми действующими пунктами дня */
  function refreshConflicts(items, buf) {
    var active = items.filter(isOccupying);
    items.forEach(function (it) {
      if (it.state !== 'proposed' && it.state !== 'conflict') { return; }
      var withIds = [];
      active.forEach(function (o) { if (o !== it && o.day === it.day && clash(buf, it, o)) { withIds.push(o.id); } });
      if (withIds.length) {
        it.state = 'conflict';
        it.conflictWith = withIds.sort(cmpStr);
      } else {
        if (it.state === 'conflict') { it.state = 'proposed'; }
        delete it.conflictWith;
      }
    });
  }

  /* ===================== сборка дня ===================== */

  function overlapsLunch(R, s) {
    var base = Math.floor(s.start / 1440) * 1440;
    return s.start < base + R.lunchTo && s.end > base + R.lunchFrom;
  }

  function hallRunPenalty(c, s, slots) {
    var list = slots.concat([s]).sort(byStartCmp);
    var i = list.indexOf(s), len = 1, k;
    function joined(a, b) { var g = b.start - a.end; return !!a.hall && a.hall === b.hall && g >= 0 && g < c.R.gapShowMin; }
    for (k = i; k > 0 && joined(list[k - 1], list[k]); k--) { len++; }
    for (k = i; k < list.length - 1 && joined(list[k], list[k + 1]); k++) { len++; }
    return len >= HALL_RUN ? PENALTY.hallRun : 0;
  }

  function anchorSpecs(c) {
    var out = [];
    if (c.variant === 'max_biz') { return out; }
    if (has(c.blocks, 'sport')) { out.push({ code: 'anchor_morning', group: 'morning', labels: ['sport', 'health'], block: 'sport' }); }
    if (has(c.blocks, 'leisure')) { out.push({ code: 'anchor_evening', group: 'evening', labels: ['fun'], block: 'leisure' }); }
    return out;
  }

  function sessionSpeakers(c, it) {
    var s = it.sessionId ? c.sessionsById[it.sessionId] : null;
    return s ? s.speakers : [];
  }

  /* дневная сборка: возвращает выбранные записи, альтернативы и список дня для группы «С другим билетом» */
  function buildDay(c, day, recs, shared) {
    var occupied = c.fixedActive.filter(function (f) { return f.day === day; });
    var chosen = [];
    var bizCount = occupied.filter(function (f) { return f.label === 'biz'; }).length;
    var lim = c.bizLimit;

    function slots() { return occupied.concat(chosen.map(function (r) { return r.s; })); }
    function fits(r, skip) {
      var all = slots();
      for (var i = 0; i < all.length; i++) { if (all[i] !== skip && clash(c.buf, r.s, all[i])) { return false; } }
      return true;
    }
    function canAdd(r) { return fits(r, null) && (!isBizSession(r.s) || bizCount < lim); }
    function take(r) {
      chosen.push(r);
      r.taken = true;
      if (isBizSession(r.s)) { bizCount++; }
      r.s.speakers.forEach(function (k) { shared.speakers[k] = true; });
    }
    function eff(r) {
      var p = 0;
      p += hallRunPenalty(c, r.s, slots());
      for (var i = 0; i < r.s.speakers.length; i++) { if (shared.speakers[r.s.speakers[i]]) { p += PENALTY.repeatSpeaker; break; } }
      if (overlapsLunch(c.R, r.s)) { p += PENALTY.lunch; }
      return round9(r.sc.total - p);
    }
    function tier(r) { return c.variant === 'leisure' && has(LEISURE_LABELS, r.s.label) ? 1 : 0; }

    /* 1. мягкие якоря: утренний спорт и вечернее событие, если выбран блок */
    anchorSpecs(c).forEach(function (a) {
      var best = null, bestPrim = false;
      recs.forEach(function (r) {
        if (r.taken || groupAt(c.R, r.s.start) !== a.group) { return; }
        var prim = has(a.labels, r.s.label);
        if (!prim && !(r.s.label2 && has(a.labels, r.s.label2))) { return; }
        if (!canAdd(r)) { return; }
        var better = best === null || (prim && !bestPrim) || (prim === bestPrim && (r.sc.total > best.sc.total ||
          (r.sc.total === best.sc.total && byStartCmp(r.s, best.s) < 0)));
        if (better) { best = r; bestPrim = prim; }
      });
      if (best) { best.anchor = a; take(best); }
    });

    /* 2. жадная сборка по убыванию оценки с поправками на штрафы */
    for (;;) {
      var best = null, bestEff = 0, bestTier = 0;
      recs.forEach(function (r) {
        if (r.taken || !canAdd(r)) { return; }
        var e = eff(r);
        if (e <= 0) { return; }
        var t = tier(r);
        var better = best === null || t > bestTier || (t === bestTier && (e > bestEff || (e === bestEff && byStartCmp(r.s, best.s) < 0)));
        if (better) { best = r; bestEff = e; bestTier = t; }
      });
      if (!best) { break; }
      take(best);
    }
    chosen.sort(function (a, b) { return byStartCmp(a.s, b.s); });

    /* 3. альтернативы («Заменить»): сессии пула дня, помещающиеся на место пункта */
    var alts = {};
    chosen.forEach(function (x) {
      var list = recs.filter(function (r) {
        if (r.taken) { return false; }
        if (!fits(r, x.s)) { return false; }
        return !(isBizSession(r.s) && !isBizSession(x.s) && bizCount >= lim);
      }).sort(function (a, b) { return b.sc.total - a.sc.total || byStartCmp(a.s, b.s); });
      alts[ID_PREFIX + x.s.id] = list.slice(0, c.R.altMax).map(function (r) { return r.s.id; });
    });

    var shownFixed = c.fixed.filter(function (f) { return f.day === day; }).length;
    return { chosen: chosen, alts: alts, listLen: shownFixed + chosen.length };
  }

  /* пул (DEV-05 3.1): основные записи и недоступные по билету */
  function buildPool(c) {
    var main = [], denied = [];
    c.sessions.forEach(function (s) {
      if (!has(c.days, s.day) || c.removedIds[s.id] === true) { return; }
      if (findFixedSession(c, s.id)) { return; }
      if (c.now !== null && s.start < c.now) { return; }
      if (!s.label || s.tasks.length === 0) { return; }
      if (c.variant === 'max_biz' && s.label !== 'biz') { return; }
      var interestHit = s.tasks.some(function (t) { return has(c.interest, t); });
      var labelHit = hasOwn(c.labelOpen, s.label) || !!(s.label2 && hasOwn(c.labelOpen, s.label2));
      if (!interestHit && !labelHit) { return; }
      for (var i = 0; i < c.fixedActive.length; i++) {
        if (c.fixedActive[i].day === s.day && clash(c.buf, s, c.fixedActive[i])) { return; }
      }
      var rec = { s: s, sc: scoreOf(c, s) };
      var acc = L.access.can(c.profile.tariff, s, c.params, { mentorUsed: c.mentorUsed });
      if (acc.ok) { main.push(rec); } else if (c.showOther) { denied.push(rec); }
    });
    return { main: main, denied: denied };
  }
  /* сессия уже есть среди зафиксированных пунктов: по sessionId или по id вида pi_<id сессии> */
  function findFixedSession(c, sessionId) {
    for (var i = 0; i < c.fixed.length; i++) {
      if (c.fixed[i].sessionId === sessionId || c.fixed[i].id === ID_PREFIX + sessionId) { return true; }
    }
    return false;
  }

  function otherTicketItems(c, day, denied, listLen) {
    var cap = Math.floor(listLen * c.otherPct / 100);
    if (cap <= 0) { return []; }
    var list = denied.filter(function (r) { return r.s.day === day; })
      .sort(function (a, b) { return b.sc.total - a.sc.total || byStartCmp(a.s, b.s); });
    var out = [];
    for (var i = 0; i < list.length && out.length < cap; i++) {
      var r = list[i];
      var codes = L.access.tariffsFor ? L.access.tariffsFor(r.s, c.params) : [];
      if (!codes.length) { continue; }
      var names = codes.map(function (t) { return c.names.tariff(t); });
      /* первая причина — кому доступно (RW-PATH-05), вторая — главное слагаемое оценки */
      var why = [L.pathReasons.reason('other_ticket', { tariffs: names.join(', ') })]
        .concat(reasonsOf(c, r).slice(0, L.pathReasons.MAX_PER_ITEM - 1));
      var it = itemOf(c, r, 'proposed', why);
      it.otherTicket = true;
      it.availableFor = codes.slice();
      out.push(it);
    }
    return out;
  }

  /* ===================== plan ===================== */

  function plan(profile, opts) {
    var c = makeCtx(profile, opts, 'plan');
    var pool = buildPool(c);
    var shared = { speakers: Object.create(null) };
    c.fixed.forEach(function (f) { sessionSpeakers(c, f).forEach(function (k) { shared.speakers[k] = true; }); });

    var proposals = [], alternatives = {}, other = [];
    c.days.forEach(function (day) {
      var recs = pool.main.filter(function (r) { return r.s.day === day; });
      var res = buildDay(c, day, recs, shared);
      res.chosen.forEach(function (r) {
        proposals.push(itemOf(c, r, 'proposed', reasonsOf(c, r)));
        alternatives[ID_PREFIX + r.s.id] = res.alts[ID_PREFIX + r.s.id];
      });
      other = other.concat(otherTicketItems(c, day, pool.denied, res.listLen));
    });

    /* убранное человеком: пункты в состоянии removed (список «Убранные»), подтверждённое убрать пересборкой нельзя */
    var removedItems = [];
    c.sessions.forEach(function (s) {
      if (c.removedIds[s.id] !== true || !has(c.days, s.day) || findFixedSession(c, s.id)) { return; }
      removedItems.push(itemOf(c, { s: s, sc: scoreOf(c, s) }, 'removed', [L.pathReasons.reason('user_removed')]));
    });

    var items = c.fixed.concat(proposals, removedItems);
    refreshConflicts(items, c.buf);
    items.sort(byStartCmp);
    other.sort(byStartCmp);
    var lay = layout(items, c.days, c.R, other.length);
    return {
      variant: c.variant, name: c.variantName, items: items, byDay: lay.byDay,
      alternatives: alternatives, otherTicket: other, stats: lay.stats
    };
  }

  /* ===================== diff и preview ===================== */

  function proposedMap(p) {
    var m = {};
    (p && Array.isArray(p.items) ? p.items : []).forEach(function (it) { if (it.state === 'proposed') { m[it.id] = it; } });
    return m;
  }
  /* diff(oldPlan, newPlan) → { added, removed }: изменение состава предложенных пунктов; подтверждённые и убранные не затрагиваются */
  function diff(oldPlan, newPlan) {
    var a = proposedMap(oldPlan), b = proposedMap(newPlan);
    var added = [], removed = [];
    Object.keys(b).forEach(function (id) { if (!hasOwn(a, id)) { added.push(copy(b[id])); } });
    Object.keys(a).forEach(function (id) { if (!hasOwn(b, id)) { removed.push(copy(a[id])); } });
    added.sort(byStartCmp);
    removed.sort(byStartCmp);
    return { added: added, removed: removed };
  }
  /* preview(oldProfile, newProfile, opts): предпросмотр «добавлено, убрано» при смене блоков, целей и главной задачи (3.4) */
  function preview(oldProfile, newProfile, opts) {
    return diff(plan(oldProfile, opts), plan(newProfile, opts));
  }

  /* пункты, которые пересборка обязана сохранить: передать в opts.confirmed следующего plan */
  function pinned(p) {
    if (!p || !Array.isArray(p.items)) { throw new Error('path.pinned: не передан путь'); }
    return p.items.filter(function (it) {
      return it.state === 'confirmed' || it.state === 'done' || it.state === 'skipped' || it.byUser === true;
    }).filter(function (it) { return it.state !== 'removed'; }).map(copy);
  }

  /* фильтр показа (RW-PATH-03): по метке (основной или дополнительной) и формату; состав пути не меняется */
  function filterItems(items, filter) {
    var f = filter || {};
    var labels = uniq(f.labels), formats = uniq(f.formats);
    return (Array.isArray(items) ? items : []).filter(function (it) {
      if (labels.length && !(has(labels, it.label) || (it.label2 && has(labels, it.label2)))) { return false; }
      if (formats.length && !has(formats, it.format)) { return false; }
      return true;
    }).map(copy);
  }

  /* ===================== gaps, freeIntervals, balance ===================== */

  function dayOfItem(it) { return it.day || T().dayOf(it.start); }

  /* gaps(items, params) → [{ day, from, to, min }]: паузы между соседними пунктами дня не короче path.gap_show_min */
  function gaps(items, params) {
    var R = rulesOf(params);
    var byDay = {}, order = [];
    (Array.isArray(items) ? items : []).forEach(function (it) {
      if (!isOccupying(it)) { return; }
      var d = dayOfItem(it);
      if (!hasOwn(byDay, d)) { byDay[d] = []; order.push(d); }
      byDay[d].push(it);
    });
    order.sort(function (a, b) { return T().abs(a, '00:00') - T().abs(b, '00:00'); });
    var out = [];
    order.forEach(function (d) {
      gapRows(byDay[d], R.gapShowMin).forEach(function (g) { out.push({ day: d, from: g.from, to: g.to, min: g.min }); });
    });
    return out;
  }

  /* границы дня: { from, to } в минутах или { day, from, to } со временем ЧЧ:ММ; без day берётся день первого пункта */
  function boundsOf(b, items) {
    if (!b || typeof b !== 'object') { throw new Error('path.freeIntervals: не переданы границы дня'); }
    if (typeof b.from === 'number' && typeof b.to === 'number') { return { from: b.from, to: b.to }; }
    if (typeof b.from === 'string' && typeof b.to === 'string') {
      var day = typeof b.day === 'string' ? b.day : (items.length ? dayOfItem(items[0]) : null);
      if (day) { return { from: T().abs(day, b.from), to: T().abs(day, b.to) }; }
    }
    throw new Error('path.freeIntervals: границы дня — { from, to } в минутах или { day, from, to } со временем ЧЧ:ММ');
  }

  /* freeIntervals(items, dayBounds, bufferFn, params) → [{ from, to }]: свободные промежутки внутри границ дня не короче path.gap_show_min
     (или dayBounds.minLen). bufferFn(a, b) — запас в минутах между пунктом a и следующим b (a или b — null на границе дня); промежуток
     между пунктами a и b идёт от конца a до начала b минус запас; без bufferFn запас 0 */
  function freeIntervals(items, dayBounds, bufferFn, params) {
    var R = rulesOf(params);
    var all = Array.isArray(items) ? items : [];
    var b = boundsOf(dayBounds, all);
    var buf = typeof bufferFn === 'function' ? bufferFn : function () { return 0; };
    var minLen = typeof dayBounds.minLen === 'number' ? dayBounds.minLen : R.gapShowMin;
    var list = all.filter(isOccupying).filter(function (it) { return it.end > b.from && it.start < b.to; }).sort(byStartCmp);
    var out = [], cursor = b.from, prev = null;
    list.forEach(function (it) {
      var to = Math.min(b.to, it.start - Number(buf(prev, it) || 0));
      if (to - cursor >= minLen) { out.push({ from: cursor, to: to }); }
      if (it.end > cursor) { cursor = it.end; prev = it; }
    });
    var last = b.to - Number(buf(prev, null) || 0);
    if (last - cursor >= minLen) { out.push({ from: cursor, to: last }); }
    return out;
  }

  /* bufferFn для freeIntervals и экранов: переезд между залами + path.buffer_min; o: { params?, travel?, halls?: id[] | { id: { name } } } */
  function bufferFn(o) {
    var opt = o || {};
    var R = rulesOf(opt.params);
    var ids = Array.isArray(opt.halls) ? opt.halls : Object.keys(hallsOf(opt));
    return bufferMaker(R, travelOf(opt, ids, R));
  }

  function balance(items) {
    return balanceOf((Array.isArray(items) ? items : []).filter(isOccupying));
  }

  /* ===================== «Могу помочь» ===================== */

  function untilAbs(u) {
    if (typeof u === 'number') { return u; }
    if (typeof u === 'string' && /^\d\d\.\d\d$/.test(u)) { return T().abs(u, '00:00') + 1440; }
    return null;
  }

  /* help(profile, posts, ctx) → до help.max_suggestions записей-запросов (копии записей с полями reason и reasons).
     ctx: { now, circleOk(authorId), dismissed: id[], allowsShow?(authorId), profiles?: { id: Profile }, params?, names? } */
  function help(profile, posts, ctx) {
    if (!profile || typeof profile !== 'object') { throw new Error('path.help: не передан профиль'); }
    if (!Array.isArray(posts)) { throw new Error('path.help: записи должны быть массивом'); }
    if (!L.pathReasons) { throw new Error('path.help: не подключён path.reasons.js'); }
    var x = ctx || {};
    var max = Math.max(0, Math.floor(Number(param(x.params, 'help.max_suggestions', 3))));
    var nm = namesOf(x);
    var now = typeof x.now === 'number' ? x.now : null;
    var dismissed = idSet(x.dismissed), give = idSet(profile.give), expertise = idSet(profile.expertise), myBlocked = idSet(profile.blocked);
    var circleOk = typeof x.circleOk === 'function' ? x.circleOk : null;
    var profiles = x.profiles && typeof x.profiles === 'object' ? x.profiles : null;

    var list = [];
    posts.forEach(function (p, idx) {
      if (!p || p.type !== 'request') { return; }
      if (p.state !== undefined && p.state !== 'published') { return; }
      if (p.reqState === 'helped' || p.reqState === 'closed') { return; }
      if (p.authorId === profile.id || hasOwn(dismissed, p.id)) { return; }
      var ua = untilAbs(p.until);
      if (now !== null && ua !== null && ua <= now) { return; }
      if (hasOwn(myBlocked, p.authorId)) { return; }
      var author = profiles && hasOwn(profiles, p.authorId) ? profiles[p.authorId] : null;
      if (author && Array.isArray(author.blocked) && has(author.blocked, profile.id)) { return; }
      var allowed = typeof x.allowsShow === 'function' ? !!x.allowsShow(p.authorId) : !(author && author.discoverable === false);
      if (!allowed) { return; }
      if (circleOk && !circleOk(p.authorId)) { return; }
      var byGive = !!p.seek && hasOwn(give, p.seek), byExp = !!p.task && hasOwn(expertise, p.task);
      if (!byGive && !byExp) { return; }
      list.push({ p: p, idx: idx, strength: (byGive ? 2 : 0) + (byExp ? 1 : 0), fresh: typeof p.createdAt === 'number' ? p.createdAt : -Infinity,
        byGive: byGive, byExp: byExp });
    });
    list.sort(function (a, b) {
      if (a.strength !== b.strength) { return b.strength - a.strength; }
      if (a.fresh !== b.fresh) { return b.fresh > a.fresh ? 1 : -1; }
      return cmpStr(String(a.p.id), String(b.p.id)) || a.idx - b.idx;
    });
    return list.slice(0, max).map(function (e) {
      var comps = [];
      if (e.byGive) { comps.push({ code: 'help_give', weight: 2, vars: { seek: nm.seek(e.p.seek) } }); }
      if (e.byExp) { comps.push({ code: 'help_expert', weight: 1, vars: { task: nm.task(e.p.task) } }); }
      var reasons = L.pathReasons.top(comps, L.pathReasons.MAX_PER_ITEM);
      var out = copy(e.p);
      out.reason = reasons[0];
      out.reasons = reasons;
      return out;
    });
  }

  /* ===================== «+ Путь», убрать, вернуть, подтвердить день ===================== */

  function normWindow(w, day) {
    if (!w || typeof w !== 'object') { return null; }
    var start = typeof w.start === 'number' ? w.start : (w.day || day) && w.time ? T().abs(w.day || day, w.time) : null;
    if (start === null) { return null; }
    var end = typeof w.end === 'number' ? w.end : start + Number(w.dur || 0);
    return end > start ? { start: start, end: end } : null;
  }

  /* цель «+ Пути»: сессия с фиксированным временем, стенд без времени или пункт с набором окон (менторские окна) */
  function normTarget(target, o, R) {
    var now = typeof o.now === 'number' ? o.now : null;
    var t = {};
    var fixedTime = typeof target.start === 'number' || !!(target.day && target.time && target.dur);
    var hasWindows = Array.isArray(target.windows) && target.windows.length > 0;
    /* вид: явный; иначе сессия с фиксированным временем — по метке и формату, пункт с окнами — mentor, остальное — стенд */
    var kind = KINDS.indexOf(o.kind) >= 0 ? o.kind : (KINDS.indexOf(target.kind) >= 0 ? target.kind : (fixedTime ? kindOf(target) : (hasWindows ? 'mentor' : 'stand')));
    t.kind = kind;
    t.title = target.title || target.name || '';
    var key = typeof target.sessionId === 'string' ? target.sessionId : target.id;
    if (typeof key !== 'string' || !key) { return { error: 'no_id' }; }
    if (fixedTime && kind !== 'stand' && kind !== 'mentor' && kind !== 'meeting') {
      t.id = ID_PREFIX + key;
      t.sessionId = key;
    } else {
      t.id = ID_PREFIX + kind + '_' + key;
      t.refId = key;
    }
    if (target.hall) { t.hall = target.hall; }
    if (typeof target.place === 'string') { t.place = target.place; }
    ['label', 'label2', 'format'].forEach(function (k) { if (typeof target[k] === 'string' && target[k]) { t[k] = target[k]; } });
    if (Array.isArray(target.tasks)) { t.tasks = uniq(target.tasks); }
    var day = target.day || o.day || (now !== null ? T().dayOf(now) : null);
    var dur = Number(o.dur || target.dur) || 0;
    if (hasWindows) {
      t.windows = target.windows.map(function (w) { return normWindow(w, day); }).filter(Boolean);
      if (!t.windows.length) { return { error: 'bad_windows' }; }
      t.day = T().dayOf(t.windows[0].start);
      t.dur = t.windows[0].end - t.windows[0].start;
    } else if (fixedTime) {
      var start = typeof target.start === 'number' ? target.start : T().abs(target.day, target.time);
      var end = typeof target.end === 'number' ? target.end : start + Number(target.dur);
      if (!(end > start)) { return { error: 'bad_time' }; }
      t.windows = [{ start: start, end: end }];
      t.day = T().dayOf(start);
      t.dur = end - start;
    } else {
      if (!day) { return { error: 'no_day' }; }
      t.day = day;
      t.dur = dur > 0 ? dur : R.standMin;
      t.flexible = true;
    }
    return t;
  }

  function dayBoundsFor(o, day) {
    var b = o.dayBounds;
    if (b && typeof b.from === 'number' && typeof b.to === 'number') { return { from: b.from, to: b.to }; }
    var p = (b && typeof b.from === 'string') ? b : param(o.params, 'meet.day_bounds', { from: '08:00', to: '22:00' });
    return { from: T().abs(day, String(p.from)), to: T().abs(day, String(p.to)) };
  }

  /* отрезки [from, to], в которые целиком помещается окно w (с запасом до соседей); items — пункты, которые нельзя задеть */
  function fitIntervals(items, lo, hi, w, buf) {
    var out = [], cursor = lo;
    items.slice().sort(byStartCmp).forEach(function (it) {
      var to = Math.min(hi, it.start - buf(w, it));
      if (to > cursor) { out.push({ from: cursor, to: to }); }
      cursor = Math.max(cursor, it.end + buf(it, w));
    });
    if (hi > cursor) { out.push({ from: cursor, to: hi }); }
    return out;
  }
  function clamp(x, a, b) { return x < a ? a : (x > b ? b : x); }

  function relayout(np, R, buf) {
    refreshConflicts(np.items, buf);
    np.items.sort(byStartCmp);
    var days = Object.keys(np.byDay || {});
    np.items.forEach(function (it) { if (!has(days, it.day)) { days.push(it.day); } });
    days.sort(function (a, b) { return T().abs(a, '00:00') - T().abs(b, '00:00'); });
    var lay = layout(np.items, days, R, (np.otherTicket || []).length);
    np.byDay = lay.byDay;
    np.stats = lay.stats;
    return np;
  }

  function planBuffer(plan, extraHalls, o) {
    var R = rulesOf(o.params);
    var ids = Object.keys(hallsOf(o)).concat(plan.items.map(function (it) { return it.hall; }), extraHalls);
    return { R: R, buf: bufferMaker(R, travelOf(o, ids, R)) };
  }

  /* addItem(plan, target, opts) → { ok: true, plan, item, placement: 'clear' | 'conflict', conflictWith, existed? } | { ok: false, code, … }
     target — сессия (фиксированное время), стенд (без времени: длительность opts.dur или path.stand_min) или пункт с target.windows.
     opts: { now, kind?, dur?, at?, day?, dayBounds?, tariff?, mentorUsed?, params?, travel?, halls? }. Исходный путь не меняется. */
  function addItem(p, target, opts) {
    if (!p || !Array.isArray(p.items)) { throw new Error('path.addItem: не передан путь'); }
    if (!target || typeof target !== 'object') { throw new Error('path.addItem: не передана сессия'); }
    if (!L.pathReasons || !L.access) { throw new Error('path.addItem: не подключены path.reasons.js и access.js'); }
    var o = opts || {};
    var now = typeof o.now === 'number' ? o.now : null;
    var pb = planBuffer(p, [target.hall], o);
    var R = pb.R, buf = pb.buf;
    var t = normTarget(target, o, R);
    if (t.error) { return fail('validation_failed', { reason: t.error }); }

    if (o.tariff && t.sessionId) {
      var acc = L.access.can(o.tariff, target, o.params, { mentorUsed: Number(o.mentorUsed) || 0 });
      if (!acc.ok) { return fail(acc.code); }
    }

    var np = copy(p);
    var existing = findById(np.items, t.id);
    if (existing && existing.state !== 'removed' && existing.state !== 'skipped') {
      return { ok: true, existed: true, plan: np, item: existing, placement: existing.state === 'conflict' ? 'conflict' : 'clear',
        conflictWith: (existing.conflictWith || []).slice() };
    }
    var others = np.items.filter(function (it) { return it !== existing && isOccupying(it); });
    var hard = others.filter(function (it) { return it.state === 'confirmed' || it.state === 'done'; });
    var probe = { hall: t.hall || null };

    /* окна-кандидаты: заданные цели или свободные отрезки дня */
    var cands = [], b = null;
    var lo = null;
    if (t.windows) {
      t.windows.forEach(function (w) { cands.push({ start: w.start, end: w.end }); });
    } else {
      b = dayBoundsFor(o, t.day);
      lo = now !== null ? Math.max(b.from, now) : b.from;
      if (b.to - lo < t.dur) { return fail('validation_failed', { reason: 'day_over' }); }
      var ref0 = typeof o.at === 'number' ? o.at : lo;
      [others, hard].forEach(function (blockers) {
        fitIntervals(blockers, lo, b.to, probe, buf).forEach(function (iv) {
          if (iv.to - iv.from >= t.dur) {
            var st = clamp(ref0, iv.from, iv.to - t.dur);
            cands.push({ start: st, end: st + t.dur });
          }
        });
      });
    }
    var ref = typeof o.at === 'number' ? o.at : (t.windows ? (now !== null ? now : t.windows[0].start) : (lo === null ? 0 : lo));
    var seen = {}, clear = [], soft = [], blockedBy = [];
    cands.forEach(function (w) {
      if (hasOwn(seen, w.start)) { return; }
      seen[w.start] = true;
      if (now !== null && w.start < now) { return; }
      var win = { start: w.start, end: w.end, hall: t.hall || null, id: t.id };
      var hardHit = hard.filter(function (it) { return clash(buf, win, it); });
      if (hardHit.length) { hardHit.forEach(function (it) { if (!has(blockedBy, it.id)) { blockedBy.push(it.id); } }); return; }
      var softHit = others.filter(function (it) { return it.state !== 'confirmed' && it.state !== 'done' && clash(buf, win, it); });
      (softHit.length ? soft : clear).push({ w: w, dist: Math.abs(w.start - ref) });
    });
    function nearest(list) {
      return list.slice().sort(function (a, c2) { return a.dist - c2.dist || a.w.start - c2.w.start; })[0];
    }
    var pick = clear.length ? nearest(clear) : (soft.length ? nearest(soft) : null);
    if (!pick) {
      if (t.windows && !t.windows.some(function (w) { return now === null || w.start >= now; })) { return fail('validation_failed', { reason: 'in_past' }); }
      if (!blockedBy.length) { hard.forEach(function (it) { blockedBy.push(it.id); }); }
      return fail('no_windows', { blockedBy: blockedBy.slice().sort(cmpStr) });
    }

    var reason = L.pathReasons.reason('added_by_user');
    var item = { id: t.id, kind: t.kind };
    if (t.sessionId) { item.sessionId = t.sessionId; }
    if (t.refId) { item.refId = t.refId; }
    item.day = T().dayOf(pick.w.start);
    item.start = pick.w.start;
    item.end = pick.w.end;
    if (t.hall) { item.hall = t.hall; }
    var place = t.place || (t.hall && hallsOf(o)[t.hall] ? hallsOf(o)[t.hall].name : null);
    if (place) { item.place = place; }
    item.title = t.title;
    ['label', 'label2', 'format'].forEach(function (k) { if (t[k]) { item[k] = t[k]; } });
    if (t.tasks) { item.tasks = t.tasks.slice(); }
    item.group = groupAt(R, item.start);
    item.state = 'proposed';
    item.reasons = [reason];
    item.reason = reason;
    item.byUser = true;
    if (existing) { np.items.splice(np.items.indexOf(existing), 1); }
    np.items.push(item);
    if (np.alternatives) { np.alternatives[item.id] = []; }
    relayout(np, R, buf);
    var added = findById(np.items, item.id);
    return { ok: true, plan: np, item: added, placement: added.state === 'conflict' ? 'conflict' : 'clear', conflictWith: (added.conflictWith || []).slice() };
  }

  /* removeItem(plan, itemId, opts): «Убрать» — состояние removed; пересечения пересчитываются (у оставшихся conflict может стать proposed) */
  function removeItem(p, itemId, opts) {
    if (!p || !Array.isArray(p.items)) { throw new Error('path.removeItem: не передан путь'); }
    var o = opts || {};
    var pb = planBuffer(p, [], o);
    var np = copy(p);
    var it = findById(np.items, itemId);
    if (!it) { return fail('validation_failed', { reason: 'unknown_item' }); }
    if (it.state === 'removed') { return { ok: true, existed: true, plan: np, item: it }; }
    if (it.state === 'done') { return fail('invalid_state', { state: it.state }); }
    it.state = 'removed';
    delete it.conflictWith;
    relayout(np, pb.R, pb.buf);
    return { ok: true, plan: np, item: findById(np.items, itemId) };
  }

  /* restoreItem(plan, itemId, opts): возврат из «Убранных»: proposed или conflict, если место занято; пункт считается добавленным вручную */
  function restoreItem(p, itemId, opts) {
    if (!p || !Array.isArray(p.items)) { throw new Error('path.restoreItem: не передан путь'); }
    var o = opts || {};
    var pb = planBuffer(p, [], o);
    var np = copy(p);
    var it = findById(np.items, itemId);
    if (!it) { return fail('validation_failed', { reason: 'unknown_item' }); }
    if (it.state !== 'removed') { return fail('invalid_state', { state: it.state }); }
    var hardHit = np.items.filter(function (x) { return x !== it && (x.state === 'confirmed' || x.state === 'done') && x.day === it.day && clash(pb.buf, it, x); });
    if (hardHit.length) { return fail('no_windows', { blockedBy: hardHit.map(function (x) { return x.id; }).sort(cmpStr) }); }
    var reason = L.pathReasons.reason('added_by_user');
    it.state = 'proposed';
    it.byUser = true;
    it.reason = reason;
    it.reasons = [reason];
    relayout(np, pb.R, pb.buf);
    var back = findById(np.items, itemId);
    return { ok: true, plan: np, item: back, placement: back.state === 'conflict' ? 'conflict' : 'clear', conflictWith: (back.conflictWith || []).slice() };
  }

  /* confirmDay(plan, day, opts): «Подтвердить день» — proposed дня становятся confirmed; при неразрешённых конфликтах отказ conflict */
  function confirmDay(p, day, opts) {
    if (!p || !Array.isArray(p.items)) { throw new Error('path.confirmDay: не передан путь'); }
    var o = opts || {};
    var pb = planBuffer(p, [], o);
    var np = copy(p);
    var dayItems = np.items.filter(function (it) { return it.day === day; });
    var bad = dayItems.filter(function (it) { return it.state === 'conflict'; });
    if (bad.length) { return fail('conflict', { items: bad.map(function (it) { return it.id; }).sort(cmpStr) }); }
    var ids = [];
    dayItems.forEach(function (it) { if (it.state === 'proposed') { it.state = 'confirmed'; ids.push(it.id); } });
    relayout(np, pb.R, pb.buf);
    return { ok: true, plan: np, confirmed: ids.sort(cmpStr) };
  }

  /* оценка сессии для офлайн-проверки и тестов; в интерфейс и API клиента не выдавать (DEV-05 2) */
  function score(profile, session, opts) {
    var c = makeCtx(profile, opts, 'score');
    var sc = scoreOf(c, normSession(session));
    return { total: sc.total, parts: copy(sc.parts) };
  }

  L.path = {
    plan: plan,
    preview: preview,
    diff: diff,
    gaps: gaps,
    freeIntervals: freeIntervals,
    bufferFn: bufferFn,
    help: help,
    addItem: addItem,
    removeItem: removeItem,
    restoreItem: restoreItem,
    confirmDay: confirmDay,
    pinned: pinned,
    filterItems: filterItems,
    balance: balance,
    groupOf: function (start, params) { return groupAt(rulesOf(params), start); },
    score: score,
    VARIANTS: copy(VARIANTS),
    BLOCK_LABELS: copy(BLOCK_LABELS),
    BLOCK_FORMATS: copy(BLOCK_FORMATS),
    WEIGHTS: copy(WEIGHTS),
    PENALTY: copy(PENALTY)
  };
})();
