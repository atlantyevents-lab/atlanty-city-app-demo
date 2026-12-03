/* Встречи v4: заявки на встречу, окна и столы, «Свободен сейчас», неявка и итог, воронка (полоса L2).
   Правила: tz/dev/DEV_05_BUSINESS_RULES.md, разделы 1 (параметры) и 4.1–4.6; требования RW-MEET-01…12 (tz/TZ_05_REWORK_V4.md, 7.10),
   AC-MEET-01, 02, 09 (tz/TZ_03); решения D-82 (срок ответа по срочности), D-04 (нагрузка), D-61 (часы Экспо 28.02), D-55 (нетворкинг-зона B2B).
   Договор сигнатур: qa/v4/LOGIC_API.md, раздел 3. Модуль работает в браузере демо и в node (qa/v4/logic/load_fix.mjs).

   Чистота: без DOM, localStorage, Math.random, Date и сети. «Сейчас» всегда параметр now (абсолютные минуты от 25.02 00:00, см. time4.js).
   Состояние — обычный объект (JSON): createState(...) → st; функции меняют st на месте и возвращают { ok: true, … } либо { ok: false, code, … }.
   Бизнес-отказы не бросают исключений (исключение только при неверном вызове: now не число, нет идентификатора и т.п.).
   При отказе состояние не меняется (тесты сравнивают JSON состояния до и после). Параметры читаются через params.get(ключ):
   по умолчанию FIX.logic.params, вместо него можно передать объект opts с полем params.

   Состояние st: spaces (пространства), slots (окна столов: { id, spaceId, tableId, tableNo, start, end, state: 'free'|'booked' }),
   people (acceptsRequests, blocked, inboundConfirmed по дням 'DD.MM', demoted), requests (заявки), meetings (встречи, у встречи parties:
   два человека, у «Собрать стол» больше), holds (мягкие удержания), freeNow («Свободен сейчас»), intros (знакомства, модуль intro.js),
   gathers (модуль gather.js), events (журнал доменных событий DEV-04: meeting.requested, meeting.accepted, …), idem (ключи идемпотентности).

   Допущения по недоопределённым местам (повторены в qa/v4/LOGIC_L2_REPORT.md):
   1. Границы срочности включают верхнюю: ровно 2 часа — «Сейчас», ровно 24 часа — «Сегодня или завтра», «Заранее» — строго больше 24 часов.
   2. Срок ответа включительный: ответить можно при now ≤ respondBy. Ответ позже срока (open, accept, decline, counter) даёт request_expired
      и ничего не меняет; в состояние expired заявку переводит только tick (он же сообщает об этом в списке expired).
   3. «Сейчас»: окно предлагается (suggest) и принимается в заявку не раньше now + meet.lead_min.now + срок ответа строки «Сейчас»
      (meet.response.now, 10 + 15 = 25 минут; minLead('now')). Тогда срок ответа всегда полный (15 минут), не срезается «за 10 минут до окна»
      и не совпадает с моментом создания. Раньше этого: validation_failed, поле windows: too_soon, в ответе earliest (самый ранний момент).
      У «Сегодня или завтра» и «Заранее» запас meet.lead_min.other (60). Кофе исключение: свой срок ответа и начало с now + meet.lead_min.now.
      Альтернативы при table_unavailable держат прежний запас lead: принимаются сразу, срок ответа им не нужен.
   4. «В сутки» — скользящие 24 часа до now. В счёт «одному адресату» идут заявки и знакомства от отправителя к адресату,
      кроме автоотказов day_full (иначе предложение «другого дня» нельзя было бы использовать) и просроченных заявок (DEV-05 4.4
      предлагает повторить с другим окном). Просроченной считается заявка в expired и заявка, у которой срок ответа прошёл, а tick
      ещё не отработал: она не считается и в «исходящих ожидающих». Ответ открывает канал пары: знакомство, на которое адресат ответил
      (intro.reply), в суточный счёт заявки отправителя знакомства не входит (в счёт нового знакомства входит); отказ и молчание канал
      не открывают: отклонённое знакомство остаётся в счёте и включает паузу.
   5. Пауза после отказа действует после явных отказов (no_time, not_relevant) и отклонённых знакомств. После other_time (встречная заявка),
      day_full и просрочки пауза не включается: канал остаётся открытым.
   6. day_full при создании: автоотказ, только если каждое окно заявки приходится на день с исчерпанным числом входящих подтверждённых.
      При принятии лимит проверяется ещё раз (гонка): код day_full, состояние не меняется. Предложение другого дня nextDay — ближайший
      день со свободными окнами столов (столов нет вовсе — день календаря time4), позже дней заявки, затем раньше, но не раньше дня now;
      подходящего дня нет — null.
   7. Окно в заявке — интервал, стол выбирается при принятии: подсказанный стол, затем столы без чужого мягкого удержания, затем по порядку.
      Альтернативы при table_unavailable — три ближайших по времени свободных окна столов с разным началом, при нехватке дополняются
      вариантами «по месту»; идентификатор альтернативы самоописывающий (alt:slot:<id>, alt:site:<от>:<до>), поэтому отказ состояние не меняет.
   8. Неявка: к сроку start + meet.noshow_after_min (+10 после «Я опаздываю») человек без отметки считается отсутствующим; если не отметился
      никто, встреча noshow, иначе held с перечнем отсутствующих. Приоритет в подсказках на meet.noshow.demotion_h понижается у отсутствующих.
      Отметка возможна с start − meet.late_mark_min до start + meet.late_mark_min (+10 после «Я опаздываю»).
   9. Отмена встречи возможна до start − booking.cancel_before_min; для встреч, созданных позже этой границы (срочных), — до начала.
   10. Кофе: окно от now + meet.lead_min.now на meet.coffee.min[1] минут, не дальше конца «Свободен сейчас» получателя; срок ответа
      meet.coffee.response_min без ограничения «за N минут до окна» (строка «Сейчас» и её запас minLead к кофе не применяются).
   Константы вне реестра параметров: 10 минут «Я опаздываю», 15 минут «встреча скоро» (автоотключение «Свободен сейчас»),
   5 минут переезда в «Свободны рядом», три окна в подсказке и три альтернативы (DEV-05 4.2, 4.3, 4.5). */
(function () {
  'use strict';
  var FIX = window.FIX = window.FIX || {};
  var L = FIX.logic = FIX.logic || {};

  /* ---------- справочники и константы ---------- */

  var DAY = 1440;
  var URGENCIES = ['now', 'today', 'advance'];
  var PLACE_MODES = ['table', 'on_site'];
  var KINDS = ['table', 'zone', 'deal_room'];
  var STEPS = [20, 30, 60];
  /* источники заявки: DEV-02, 2.7 (meeting_request.source) плюс counter — встречная заявка «Другое время» (DEV-05 4.3.6) */
  var SOURCES = ['catalog', 'profile', 'match', 'buyer', 'coffee', 'intro', 'request', 'suggestion', 'scan', 'free_now', 'counter'];
  var DECLINE_CODES = ['no_time', 'not_relevant', 'other_time'];   /* day_full ставит только система (RW-MEET-07) */
  var CANCEL_CODES = ['no_time', 'not_relevant', 'emergency', 'other'];
  var VERDICTS = ['useful', 'not_now'];
  var NEXT_STEPS = ['message', 'meeting', 'intro', 'none'];
  var ACTIVE = { scheduled: true, held: true };   /* состояния встречи, занимающие время человека */
  var OPEN_STATES = { sent: true, opened: true }; /* заявка ждёт ответа: считается исходящей ожидающей, идёт срок ответа (DEV-05 4.1, 4.4) */
  var LATE_EXTEND_MIN = 10;      /* DEV-05 4.5.1: «Я опаздываю» продлевает окно на 10 минут один раз */
  var SOON_MIN = 15;             /* DEV-05 4.5.4: автоотключение «Свободен сейчас» при встрече в ближайшие 15 минут */
  var NEAR_TRAVEL_MAX_MIN = 5;   /* DEV-05 4.5.4: «Свободны рядом» — тот же зал или переезд до 5 минут */
  var SUGGEST_COUNT = 3;         /* DEV-05 4.2.5: три окна в подсказке */
  var ALT_COUNT = 3;             /* DEV-05 4.3.3: три альтернативы при table_unavailable */
  var PAD_STEP_MIN = 30;         /* шаг сдвига вариантов «по месту» при нехватке альтернатив */
  var PAD_STEPS_MAX = 96;        /* и предел поиска такого варианта (двое суток) */
  var COUNTER_REASON = 'Ответ на вашу заявку: предлагаю другое время.';
  var COFFEE_REASON = 'Вы сейчас свободны рядом, предлагаю кофе на месте.';

  /* ---------- утилиты ---------- */

  function T() {
    if (!L.time) { throw new Error('logic.meet: сначала подключите demo/js/logic/time4.js'); }
    return L.time;
  }
  function isNum(x) { return typeof x === 'number' && isFinite(x); }
  function needNow(now, who) {
    if (!isNum(now)) { throw new Error('logic.meet.' + who + ': now — число (абсолютные минуты от 25.02 00:00)'); }
  }
  function own(o, k) { return Object.prototype.hasOwnProperty.call(o, k); }
  function assign(target, src) {
    if (src) { for (var k in src) { if (own(src, k)) { target[k] = src[k]; } } }
    return target;
  }
  function clone(x) { return x === undefined ? x : JSON.parse(JSON.stringify(x)); }
  function find(list, id) {
    for (var i = 0; i < list.length; i++) { if (list[i].id === id) { return list[i]; } }
    return null;
  }
  function fail(code, extra) { return assign({ ok: false, code: code }, extra); }
  function dayIdx(abs) { return Math.floor(abs / DAY); }
  function dayOf(abs) { return T().dayOf(abs); }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function hourKey(abs) { return Math.floor(abs / 60); }
  /* params: объект с get(ключ) либо opts с полем params; по умолчанию реестр FIX.logic.params */
  function pickParams(x) {
    if (x && typeof x.get === 'function') { return x; }
    if (x && x.params && typeof x.params.get === 'function') { return x.params; }
    if (!L.params) { throw new Error('logic.meet: сначала подключите demo/js/logic/params.js'); }
    return L.params;
  }
  function newId(st, prefix) { st.seq += 1; return prefix + '-' + st.seq; }
  function pushEvent(st, type, at, data) { st.events.push({ type: type, at: at, data: data }); }

  /* ---------- интервалы (минуты) ---------- */

  /* слить пересекающиеся и соседние интервалы, отбросить неверные */
  function mergeIv(list) {
    var a = list.filter(function (b) { return b && isNum(b.from) && isNum(b.to) && b.to > b.from; })
      .map(function (b) { return { from: b.from, to: b.to }; })
      .sort(function (x, y) { return x.from - y.from || x.to - y.to; });
    var out = [];
    a.forEach(function (b) {
      var last = out[out.length - 1];
      if (last && b.from <= last.to) { if (b.to > last.to) { last.to = b.to; } } else { out.push(b); }
    });
    return out;
  }
  /* свободные части [lo, hi) за вычетом слитых занятых интервалов */
  function subtractIv(lo, hi, busy) {
    var out = [], cur = lo;
    for (var i = 0; i < busy.length && cur < hi; i++) {
      var b = busy[i];
      if (b.to <= cur) { continue; }
      if (b.from >= hi) { break; }
      if (b.from > cur) { out.push({ from: cur, to: b.from }); }
      if (b.to > cur) { cur = b.to; }
    }
    if (cur < hi) { out.push({ from: cur, to: hi }); }
    return out;
  }
  function intersectIv(a, b) {
    var out = [], i = 0, j = 0;
    while (i < a.length && j < b.length) {
      var from = Math.max(a[i].from, b[j].from), to = Math.min(a[i].to, b[j].to);
      if (to > from) { out.push({ from: from, to: to }); }
      if (a[i].to < b[j].to) { i++; } else { j++; }
    }
    return out;
  }
  /* свободное время человека внутри [lo, hi) и часов события (вне часов события занято, DEV-05 4.2.1) */
  function freeIntervals(lo, hi, busyMerged, bounds) {
    var out = [];
    for (var d = dayIdx(lo); d <= dayIdx(hi - 1); d++) {
      var a = Math.max(lo, d * DAY + bounds.from), b = Math.min(hi, d * DAY + bounds.to);
      if (b > a) { out = out.concat(subtractIv(a, b, busyMerged)); }
    }
    return out;
  }
  function within(pieces, a, b) {
    for (var i = 0; i < pieces.length; i++) { if (pieces[i].from <= a && b <= pieces[i].to) { return true; } }
    return false;
  }

  /* ---------- состояние ---------- */

  function normPerson(p) {
    p = p || {};
    return {
      acceptsRequests: p.acceptsRequests !== false,
      blocked: Array.isArray(p.blocked) ? p.blocked.slice() : [],
      inboundConfirmed: assign({}, p.inboundConfirmed),
      demoted: false, demotedUntil: null, noshows: 0
    };
  }
  var DEFAULT_PERSON = normPerson({});
  /* только чтение: человека нет в состоянии — значения по умолчанию, запись не создаётся */
  function personOf(st, id) { return st.people[id] || DEFAULT_PERSON; }
  function touchPerson(st, id) {
    if (!st.people[id]) { st.people[id] = normPerson({}); }
    return st.people[id];
  }
  function blockedPair(st, a, b) { return personOf(st, a).blocked.indexOf(b) >= 0 || personOf(st, b).blocked.indexOf(a) >= 0; }
  function setPerson(st, id, patch) {
    var p = touchPerson(st, id);
    patch = patch || {};
    if (patch.acceptsRequests !== undefined) { p.acceptsRequests = !!patch.acceptsRequests; }
    if (Array.isArray(patch.blocked)) { p.blocked = patch.blocked.slice(); }
    return p;
  }

  function spaceIndexMap(st) {
    var m = {};
    st.spaces.forEach(function (s, i) { m[s.id] = i; });
    return m;
  }
  /* окна столов всегда по порядку: начало, пространство, номер стола (приоритет выбора стола при принятии) */
  function sortSlots(st) {
    var idx = spaceIndexMap(st);
    st.slots.sort(function (a, b) { return a.start - b.start || idx[a.spaceId] - idx[b.spaceId] || a.tableNo - b.tableNo; });
  }
  /* generateWindows(space, day, start, end, step) из DEV-05 4.6: окно на каждый стол; booked: true — окна уже заняты (27.02, D-04) */
  function genWindows(st, space, o) {
    if (!o || typeof o.day !== 'string' || typeof o.from !== 'string' || typeof o.to !== 'string') {
      throw new Error('logic.meet: окна пространства задаются как { day, from, to, step }');
    }
    if (STEPS.indexOf(o.step) < 0) { throw new Error('logic.meet: шаг окна — 20, 30 или 60 минут'); }
    var a = T().abs(o.day, o.from), b = T().abs(o.day, o.to), created = 0, exist = {};
    if (!(b > a)) { throw new Error('logic.meet: окно пространства: конец позже начала'); }
    st.slots.forEach(function (s) { exist[s.id] = true; });
    for (var t = a; t + o.step <= b; t += o.step) {
      for (var k = 1; k <= space.tables; k++) {
        var id = 'sl:' + space.id + ':' + k + ':' + t;
        if (exist[id]) { continue; }
        var slot = { id: id, spaceId: space.id, tableId: space.id + '#' + k, tableNo: k, start: t, end: t + o.step, state: o.booked ? 'booked' : 'free' };
        if (o.booked) { slot.external = true; }
        st.slots.push(slot);
        created += 1;
      }
    }
    var rec = { day: o.day, from: o.from, to: o.to, step: o.step };
    if (o.booked) { rec.booked = true; }
    /* то же правило повторно: окна дублей не получают, и запись правила в пространстве остаётся одна */
    var same = space.open.some(function (x) {
      return x.day === rec.day && x.from === rec.from && x.to === rec.to && x.step === rec.step && !!x.booked === !!rec.booked;
    });
    if (!same) { space.open.push(rec); }
    return created;
  }
  function addSpace(st, sp) {
    if (!sp || typeof sp.id !== 'string' || !sp.id) { throw new Error('logic.meet: у пространства нужен id'); }
    if (find(st.spaces, sp.id)) { throw new Error('logic.meet: пространство ' + sp.id + ' уже есть'); }
    var kind = sp.kind || 'table';
    if (KINDS.indexOf(kind) < 0) { throw new Error('logic.meet: вид пространства — table, zone или deal_room'); }
    var tables = sp.tables === undefined ? 0 : sp.tables;
    if (!(tables >= 0) || Math.floor(tables) !== tables) { throw new Error('logic.meet: число столов — целое от 0'); }
    var space = { id: sp.id, kind: kind, name: sp.name || sp.id, tables: tables, open: [] };
    if (sp.hall) { space.hall = sp.hall; }
    st.spaces.push(space);
    var created = 0;
    (sp.open || []).forEach(function (o) { created += genWindows(st, space, o); });
    sortSlots(st);
    return { ok: true, space: space, created: created };
  }
  /* правило генерации окон (админка, API-MEETINGS-13): добавить окна в уже созданное пространство */
  function generateWindows(st, spaceId, o) {
    var space = find(st.spaces, spaceId);
    if (!space) { return fail('not_found'); }
    if (!o || STEPS.indexOf(o.step) < 0 || typeof o.day !== 'string' || typeof o.from !== 'string' || typeof o.to !== 'string' ||
        !(T().abs(o.day, o.to) > T().abs(o.day, o.from))) {
      return fail('validation_failed', { fields: { window: 'format' } });
    }
    var created = genWindows(st, space, o);
    sortSlots(st);
    return { ok: true, created: created };
  }
  function createState(init) {
    init = init || {};
    var st = {
      v: 1, seed: (init.seed | 0), seq: 0,
      spaces: [], slots: [], people: {}, requests: [], meetings: [], holds: [], freeNow: {}, intros: [], gathers: [], events: [], idem: {}
    };
    var people = init.people || {};
    Object.keys(people).forEach(function (id) { st.people[id] = normPerson(people[id]); });
    (init.spaces || []).forEach(function (sp) { addSpace(st, sp); });
    return st;
  }
  /* пространства, видимые участникам: ёмкость задана (RW-MEET-12, FR-MEET-15) */
  function visibleSpaces(st) {
    return st.spaces.filter(function (s) { return s.tables > 0; }).map(clone);
  }
  /* окна пространства за день со счётчиком свободных столов (API-MEETINGS-11) */
  function windowsOf(st, spaceId, day) {
    var sp = find(st.spaces, spaceId);
    if (!sp || sp.tables <= 0) { return []; }
    var d0 = T().abs(day, '00:00'), d1 = d0 + DAY, by = {};
    st.slots.forEach(function (s) {
      if (s.spaceId !== spaceId || s.start < d0 || s.start >= d1) { return; }
      var w = by[s.start] || (by[s.start] = { start: s.start, end: s.end, free: 0, total: 0 });
      w.total += 1;
      if (s.state === 'free') { w.free += 1; }
    });
    return Object.keys(by).map(Number).sort(function (a, b) { return a - b; }).map(function (k) { return by[k]; });
  }

  /* ---------- срочность, срок ответа, напоминание (DEV-05 4.4, D-82) ---------- */

  /* «Сейчас» — встреча в ближайшие meet.urgency.now_within_h часов (включая границу), «Сегодня или завтра» — до today_within_h, иначе «Заранее» */
  function urgency(start, now, params) {
    params = pickParams(params);
    var d = start - now;
    if (d <= params.get('meet.urgency.now_within_h') * 60) { return 'now'; }
    if (d <= params.get('meet.urgency.today_within_h') * 60) { return 'today'; }
    return 'advance';
  }
  function firstStart(request) {
    var m = Infinity;
    request.windows.forEach(function (w) { if (w.start < m) { m = w.start; } });
    return m;
  }
  /* срок ответа строки таблицы 4.4 в минутах: minutes либо hours · 60 */
  function ttlOf(rule) { return rule.minutes != null ? rule.minutes : rule.hours * 60; }
  /* срок ответа: createdAt + срок по срочности, но не позже чем за N минут до первого окна; у кофе свой срок без ограничения по окну */
  function deadline(request, params) {
    params = pickParams(params);
    if (request.responseMin != null) { return request.createdAt + request.responseMin; }
    var first = firstStart(request);
    var urg = request.urgency || urgency(first, request.createdAt, params);
    var rule = params.get('meet.response.' + urg);
    return Math.min(request.createdAt + ttlOf(rule), first - rule.notLaterThanBeforeMin);
  }
  /* самое раннее начало окна относительно момента создания, в минутах (DEV-05 4.2.4 и 4.4): «Сейчас» — meet.lead_min.now плюс срок ответа
     строки «Сейчас» (10 + 15 = 25), чтобы срок ответа был полным, не срезался «за N минут до окна» и не совпадал с моментом создания;
     «Сегодня или завтра» и «Заранее» — meet.lead_min.other (60) */
  function minLead(urg, params) {
    params = pickParams(params);
    var leads = params.get('meet.lead_min');
    return urg === 'now' ? leads.now + ttlOf(params.get('meet.response.now')) : leads.other;
  }
  /* напоминание адресату: createdAt + 7 / 90 / 720 минут по срочности; после срока напоминать нечего, тогда null */
  function remindAt(request, params) {
    params = pickParams(params);
    var urg = request.urgency || urgency(firstStart(request), request.createdAt, params);
    var at = request.createdAt + params.get('meet.remind_recipient_min')[urg];
    var dl = request.respondBy != null ? request.respondBy : deadline(request, params);
    return at < dl ? at : null;
  }

  /* ---------- окна столов, занятость, удержания ---------- */

  function meetingBusy(st, personId) {
    var out = [];
    st.meetings.forEach(function (m) {
      if (ACTIVE[m.state] && m.parties.indexOf(personId) >= 0) { out.push({ from: m.start, to: m.end }); }
    });
    return out;
  }
  function externalBusy(opts, personId) {
    var r = opts && typeof opts.busyOf === 'function' ? opts.busyOf(personId) : null;
    return Array.isArray(r) ? r : [];
  }
  /* пересечение с принятыми встречами (аналог EXCLUDE по meeting_party, DEV-02 4.3): первая найденная или null */
  function overlapOf(st, personIds, start, end, ignoreMeetingId) {
    for (var i = 0; i < st.meetings.length; i++) {
      var m = st.meetings[i];
      if (!ACTIVE[m.state] || m.id === ignoreMeetingId || !(m.start < end && start < m.end)) { continue; }
      for (var j = 0; j < personIds.length; j++) {
        if (m.parties.indexOf(personIds[j]) >= 0) { return { meetingId: m.id, personId: personIds[j] }; }
      }
    }
    return null;
  }
  function removeHold(st, requestId) {
    st.holds = st.holds.filter(function (h) { return h.requestId !== requestId; });
  }
  function heldCounts(st, now, exceptRequestId) {
    var m = {};
    st.holds.forEach(function (h) {
      if (h.until > now && h.requestId !== exceptRequestId && h.slotId) { m[h.slotId] = (m[h.slotId] || 0) + 1; }
    });
    return m;
  }
  /* свободные окна столов внутри окна w в порядке выбора: подсказанный стол, затем без чужого удержания (удержание советующее,
     не блокирует), затем по порядку (начало, пространство, номер стола). DEV-05 4.3.2: «window ⊂ предложенному ORDER BY priority» */
  function candidateSlots(st, w, now, opts) {
    opts = opts || {};
    var held = heldCounts(st, now, opts.exceptRequestId), out = [];
    var visible = {};
    st.spaces.forEach(function (s) { visible[s.id] = s.tables > 0; });
    st.slots.forEach(function (s, i) {
      if (s.state !== 'free' || !visible[s.spaceId]) { return; }
      if (s.start < w.start || s.end > w.end || s.start < now) { return; }
      if (w.spaceId && s.spaceId !== w.spaceId) { return; }
      out.push({ s: s, i: i, hint: w.slotId === s.id ? 0 : 1, held: held[s.id] ? 1 : 0 });
    });
    out.sort(function (a, b) { return a.hint - b.hint || a.held - b.held || a.i - b.i; });
    return out.map(function (x) { return x.s; });
  }
  function bookSlot(slot, meetingId) { slot.state = 'booked'; slot.meetingId = meetingId; }
  function freeSlot(slot) { slot.state = 'free'; delete slot.meetingId; }

  /* три альтернативы (DEV-05 4.3.3, AC-MEET-09): ближайшие к base свободные окна столов с разным началом, без пересечений с занятостью
     участников и без дней с исчерпанным пределом; при нехватке — «по месту» с ближайшим допустимым началом. Состояние не меняет. */
  function alternativesCore(st, o) {
    var params = o.params, now = o.now;
    var leads = params.get('meet.lead_min'), cm = params.get('meet.coffee.min'), bd = params.get('meet.day_bounds');
    var bounds = { from: T().toMin(bd.from), to: T().toMin(bd.to) };
    var busy = o.parties.map(function (id) { return mergeIv(externalBusy(o, id).concat(meetingBusy(st, id))); });
    function free(a, b) {
      for (var i = 0; i < busy.length; i++) { if (intersectIv([{ from: a, to: b }], busy[i]).length) { return false; } }
      return true;
    }
    function dayOk(start) { return !o.capPerson || !capReached(st, o.capPerson, dayOf(start), params); }
    var minStart = now + leads.now, visible = {};
    st.spaces.forEach(function (s) { visible[s.id] = s.tables > 0; });
    var cands = [];
    st.slots.forEach(function (s, i) {
      if (s.state !== 'free' || !visible[s.spaceId]) { return; }
      if (o.spaceId && s.spaceId !== o.spaceId) { return; }
      if (s.start < minStart || !free(s.start, s.end) || !dayOk(s.start)) { return; }
      cands.push({ s: s, i: i, d: Math.abs(s.start - o.base) });
    });
    cands.sort(function (a, b) { return a.d - b.d || a.s.start - b.s.start || a.i - b.i; });
    var out = [], used = {};
    cands.forEach(function (c) {
      if (out.length >= ALT_COUNT || used[c.s.start]) { return; }
      used[c.s.start] = true;
      out.push({ id: 'alt:slot:' + c.s.id, mode: 'table', start: c.s.start, end: c.s.end, spaceId: c.s.spaceId, tableId: c.s.tableId, tableNo: c.s.tableNo, slotId: c.s.id });
    });
    if (out.length < ALT_COUNT && o.padSite !== false) {
      var len = Math.min(cm[1], Math.max(cm[0], o.len || cm[1]));
      for (var k = 0; k <= PAD_STEPS_MAX && out.length < ALT_COUNT; k++) {
        var start = o.base + k * PAD_STEP_MIN, end = start + len, mod = T().minOfDay(start);
        if (start < minStart || used[start] || mod < bounds.from || mod + len > bounds.to) { continue; }
        if (!free(start, end) || !dayOk(start)) { continue; }
        used[start] = true;
        out.push({ id: 'alt:site:' + start + ':' + end, mode: 'on_site', start: start, end: end });
      }
    }
    return out;
  }

  function makeMeeting(st, spec, now) {
    var m = {
      id: newId(st, 'mt'), requestId: spec.requestId || null, gatherId: spec.gatherId || null, parties: spec.parties.slice(),
      start: spec.start, end: spec.end, mode: spec.mode, slotId: spec.slot ? spec.slot.id : null
    };
    if (spec.slot) { m.spaceId = spec.slot.spaceId; m.tableId = spec.slot.tableId; m.tableNo = spec.slot.tableNo; }
    if (spec.zone != null) { m.zone = spec.zone; }
    m.state = 'scheduled'; m.createdAt = now; m.marks = {}; m.extendMin = 0; m.lateUsed = false; m.reminded = [];
    m.heldAt = null; m.absent = []; m.outcomes = {}; m.cancel = null;
    st.meetings.push(m);
    return m;
  }
  /* последний момент отмены: start − booking.cancel_before_min; созданные позже этой границы (срочные) отменяются до начала */
  function cancelCutoff(m, params) {
    var cut = m.start - params.get('booking.cancel_before_min');
    return m.createdAt > cut ? m.start : cut;
  }
  function bump(st, personId, day, delta) {
    var p = touchPerson(st, personId);
    p.inboundConfirmed[day] = Math.max(0, (p.inboundConfirmed[day] || 0) + delta);
  }
  function cancelMeetingCore(st, m, by, reasonCode, now) {
    m.state = 'cancelled';
    m.cancel = { by: by, reasonCode: reasonCode, at: now };
    if (m.slotId) {
      var s = find(st.slots, m.slotId);
      if (s && s.meetingId === m.id) { freeSlot(s); }
    }
    if (m.requestId) {
      var rq = find(st.requests, m.requestId);
      if (rq) { bump(st, rq.to, dayOf(m.start), -1); }
    }
    pushEvent(st, 'meeting.cancelled', now, { meetingId: m.id, byPersonId: by, reasonCode: reasonCode });
  }
  function capReached(st, personId, day, params) {
    return (personOf(st, personId).inboundConfirmed[day] || 0) >= params.get('meet.inbound_confirmed_per_day');
  }
  /* предложение другого дня при day_full (DEV-05 4.4): ближайший день со свободными окнами столов (если столов нет вовсе — день календаря
     time4), где у адресата ещё есть места. Сначала дни позже дней заявки, затем более ранние, но не раньше дня now; подходящего дня нет — null.
     Дат вне календаря и дней без столов функция не возвращает. */
  function otherDay(st, personId, windows, now, params) {
    var skip = {}, seen = {}, idxs = [], first = Infinity;
    windows.forEach(function (w) {
      skip[dayIdx(w.start)] = true;
      if (dayIdx(w.start) < first) { first = dayIdx(w.start); }
    });
    function add(abs) { var i = dayIdx(abs); if (!seen[i]) { seen[i] = true; idxs.push(i); } }
    if (st.spaces.some(function (s) { return s.tables > 0; })) {
      st.slots.forEach(function (s) { if (s.state === 'free') { add(s.start); } });
    } else {
      T().DAYS.forEach(function (d) { add(T().abs(d, '00:00')); });
    }
    idxs.sort(function (a, b) { return a - b; });
    var later = null, earlier = null, today = dayIdx(now);
    idxs.forEach(function (i) {
      if (skip[i] || i < today || capReached(st, personId, dayOf(i * DAY), params)) { return; }
      if (i > first) { if (later === null) { later = i; } } else { earlier = i; }
    });
    var pick = later !== null ? later : earlier;
    return pick === null ? null : dayOf(pick * DAY);
  }

  /* ---------- подсказка окон (DEV-05 4.2, RW-MEET-05) ---------- */

  /* стоимость переезда: от ближайшего по времени пункта пути с залом до зала окна (opts.travelMin(зал, зал)), иначе 0 */
  function travelCost(busy, c, travelMin) {
    if (typeof travelMin !== 'function' || !c.hall) { return 0; }
    var prev = null, next = null;
    busy.forEach(function (b) {
      if (!b || !b.hall || !isNum(b.from) || !isNum(b.to)) { return; }
      if (b.to <= c.w.start && (!prev || b.to > prev.to)) { prev = b; }
      if (b.from >= c.w.end && (!next || b.from < next.from)) { next = b; }
    });
    var gp = prev ? c.w.start - prev.to : Infinity, gn = next ? next.from - c.w.end : Infinity;
    var nb = gp <= gn ? prev : next;
    return nb ? travelMin(nb.hall, c.hall) : 0;
  }
  /* из упорядоченных кандидатов — до n окон без совпадающего часа начала (DEV-05 4.2.5) */
  function pickDistinct(list, n, usedHours) {
    var out = [];
    list.forEach(function (c) {
      var h = hourKey(c.w.start);
      if (out.length >= n || usedHours[h]) { return; }
      usedHours[h] = true;
      out.push(assign({}, c.w));
    });
    return out;
  }

  /* suggest → { windows, onSite, reason }; reason: 'ok' | 'no_tables_first_day' | 'no_windows'.
     opts: now, urgency?, placeMode ('table' по умолчанию | 'on_site'), busyOf(personId) → [{ from, to, hall? }], minLen?, count?, spaceId?,
     horizonDays? (2: сегодня и завтра), travelMin?(зал, зал), params. Состояние не меняется. */
  function suggest(st, fromId, toId, opts) {
    opts = opts || {};
    var now = opts.now;
    needNow(now, 'suggest');
    var params = pickParams(opts);
    var placeMode = opts.placeMode === 'on_site' ? 'on_site' : 'table';
    var count = opts.count > 0 ? Math.floor(opts.count) : SUGGEST_COUNT;
    var band = opts.urgency || null;
    if (band && URGENCIES.indexOf(band) < 0) { throw new Error('logic.meet.suggest: urgency — now, today или advance'); }
    var minLen = params.get('meet.min_len_min'), leads = params.get('meet.lead_min'), cm = params.get('meet.coffee.min');
    var minTable = isNum(opts.minLen) ? opts.minLen : minLen.table;
    var minSite = isNum(opts.minLen) ? opts.minLen : minLen.coffee;
    var bd = params.get('meet.day_bounds');
    var bounds = { from: T().toMin(bd.from), to: T().toMin(bd.to) };
    var horizon = opts.horizonDays > 0 ? Math.floor(opts.horizonDays) : 2;
    var todayWithin = params.get('meet.urgency.today_within_h') * 60;
    var leadNow = minLead('now', params);
    var lo = now + Math.min(leadNow, leads.other);
    var anchor = band === 'advance' ? now + todayWithin : now;
    var hi = (dayIdx(anchor) + horizon) * DAY;
    if (hi <= lo) { return { windows: [], onSite: false, reason: 'no_windows' }; }

    var busyF = externalBusy(opts, fromId), busyT = externalBusy(opts, toId);
    var FS = freeIntervals(lo, hi, mergeIv(busyF.concat(meetingBusy(st, fromId))), bounds);
    var FR = freeIntervals(lo, hi, mergeIv(busyT.concat(meetingBusy(st, toId))), bounds);
    var I = intersectIv(FS, FR);

    /* начало подходит, если оно в нужной полосе срочности и не раньше now + запас своей полосы: у «Сейчас» lead плюс срок ответа строки
       (minLead, 25 минут), у остальных lead (60 минут), DEV-05 4.2.4 */
    function startOk(start) {
      var u = urgency(start, now, params);
      if (band && u !== band) { return false; }
      return start >= now + (u === 'now' ? leadNow : leads.other);
    }
    var tableC = [], siteC = [];
    if (placeMode === 'table') {
      var iTable = I.filter(function (p) { return p.to - p.from >= minTable; });
      var spaceBy = {}, seen = {};
      st.spaces.forEach(function (s) { spaceBy[s.id] = s; });
      st.slots.forEach(function (s, order) {
        var sp = spaceBy[s.spaceId];
        if (s.state !== 'free' || !sp || sp.tables <= 0) { return; }
        if (opts.spaceId && s.spaceId !== opts.spaceId) { return; }
        if (s.start < lo || s.end > hi || !startOk(s.start) || !within(iTable, s.start, s.end)) { return; }
        var key = s.start + '|' + s.end + '|' + s.spaceId;
        if (seen[key]) { return; }
        seen[key] = true;
        tableC.push({
          w: { start: s.start, end: s.end, mode: 'table', spaceId: s.spaceId, tableId: s.tableId, tableNo: s.tableNo, slotId: s.id },
          order: order, hall: sp.hall || null
        });
      });
    }
    var iSite = I.filter(function (p) { return p.to - p.from >= minSite; }), siteOrder = 0;
    iSite.forEach(function (p) {
      for (var s = Math.max(p.from, lo); s < p.to; s += 60) {
        var len = Math.min(cm[1], p.to - s);
        if (len < minSite) { break; }
        if (startOk(s)) { siteC.push({ w: { start: s, end: s + len, mode: 'on_site' }, order: siteOrder++, hall: null }); }
      }
    });
    function rank(list) {
      list.forEach(function (c) { c.cost = travelCost(busyF, c, opts.travelMin) + travelCost(busyT, c, opts.travelMin); });
      list.sort(function (a, b) { return a.cost - b.cost || a.w.start - b.w.start || a.order - b.order; });
    }
    rank(tableC);
    rank(siteC);

    var result = [], onSite = false, reason = 'ok', used = {};
    if (placeMode === 'on_site') {
      result = pickDistinct(siteC, count, used);
      onSite = result.length > 0;
    } else {
      var firstDay = dayIdx(band === 'advance' ? now + todayWithin + 1 : lo);
      var tablesFirst = tableC.filter(function (c) { return dayIdx(c.w.start) === firstDay; });
      if (tablesFirst.length) {
        result = pickDistinct(tableC, count, used);
      } else {
        /* пересечения со столами в первый день нет: «по месту» в тот же день и ближайшие окна столов следующего дня (DEV-05 4.2.5–4.2.6) */
        var siteFirst = siteC.filter(function (c) { return dayIdx(c.w.start) === firstDay; })[0];
        if (siteFirst) { result.push(assign({}, siteFirst.w)); used[hourKey(siteFirst.w.start)] = true; onSite = true; }
        result = result.concat(pickDistinct(tableC, count - result.length, used));
        if (!tableC.length && result.length < count) {
          var more = pickDistinct(siteC, count - result.length, used);
          if (more.length) { onSite = true; }
          result = result.concat(more);
        }
        reason = 'no_tables_first_day';
      }
    }
    if (!result.length) { reason = 'no_windows'; }
    return { windows: result, onSite: onSite, reason: reason };
  }
  function suggestWindows(st, fromId, toId, opts) { return suggest(st, fromId, toId, opts).windows; }

  /* ---------- причина заявки из общего (RW-MEET-08) ---------- */

  function lcfirst(s) { s = String(s); return s.charAt(0).toLowerCase() + s.slice(1); }
  function clip(s, max) {
    if (s.length <= max) { return s; }
    var cut = s.slice(0, max - 1), sp = cut.lastIndexOf(' ');
    return (sp > max * 0.6 ? cut.slice(0, sp) : cut).replace(/[\s,;:.\u2014-]+$/, '') + '\u2026';
  }
  /* задачи человека по порядку важности: задача на 30–90 дней, затем цели года (главная первой) */
  function tasksOfProfile(p) {
    var out = [];
    function add(t) { if (t && out.indexOf(t) < 0) { out.push(t); } }
    if (p && p.taskNow && p.taskNow.task) { add(p.taskNow.task); }
    var goals = (p && p.goalsYear) || [];
    goals.filter(function (g) { return g && g.main; }).concat(goals.filter(function (g) { return g && !g.main; }))
      .forEach(function (g) { add(g.task); });
    return out;
  }
  /* reasonHint(профиль отправителя, профиль адресата, { labels: { task(id), give(id) }, params }) → { text, empty, common, give, help }.
     Текст строится только из реальных полей обеих сторон: общая задача (taskNow, goalsYear) и то, что отправитель может дать
     (give отправителя пересекается с seek адресата; иначе экспертиза отправителя по задаче адресата). Нет общего — текст пустой. */
  function reasonHint(from, to, opts) {
    opts = opts || {};
    var params = pickParams(opts), labels = opts.labels || {};
    function lab(kind, id) { return typeof labels[kind] === 'function' ? labels[kind](id) : String(id); }
    var mine = tasksOfProfile(from), theirs = tasksOfProfile(to), common = null, give = null, help = null, i;
    for (i = 0; i < mine.length; i++) { if (theirs.indexOf(mine[i]) >= 0) { common = mine[i]; break; } }
    var gives = (from && from.give) || [], seeks = (to && to.seek) || [];
    for (i = 0; i < gives.length; i++) { if (seeks.indexOf(gives[i]) >= 0) { give = gives[i]; break; } }
    if (!give) {
      var exp = (from && from.expertise) || [];
      for (i = 0; i < theirs.length; i++) { if (exp.indexOf(theirs[i]) >= 0) { help = theirs[i]; break; } }
    }
    var parts = [];
    if (common) { parts.push('У вас общая задача \u00AB' + lab('task', common) + '\u00BB.'); }
    if (give) { parts.push('Вы можете дать: ' + lcfirst(lab('give', give)) + '.'); }
    else if (help) { parts.push('Вы можете помочь с задачей \u00AB' + lab('task', help) + '\u00BB.'); }
    var text = clip(parts.join(' '), params.get('meet.reason_max_chars'));
    return { text: text, empty: text === '', common: common, give: give, help: help };
  }

  /* ---------- лимиты и проверки доступа (DEV-05 4.4); общие для заявок и знакомств ---------- */

  /* заявка уже не ждёт ответа: переведена в expired или срок ответа прошёл, а tick ещё не отработал (ответ после срока невозможен, RW-MEET-04) */
  function overdue(r, now) {
    return r.state === 'expired' || (!!OPEN_STATES[r.state] && isNum(now) && now > r.respondBy);
  }
  function pendingOut(st, from, now) {
    var n = 0;
    st.requests.forEach(function (r) { if (r.from === from && OPEN_STATES[r.state] && !overdue(r, now)) { n += 1; } });
    return n;
  }
  /* момент, до которого действует пауза после отказа адресата (0 — паузы нет) */
  function pauseUntil(st, from, to, params) {
    var h = params.get('meet.after_decline_pause_h') * 60, until = 0;
    if (h <= 0) { return 0; }
    st.requests.forEach(function (r) {
      if (r.from === from && r.to === to && r.state === 'declined' && r.declineCode !== 'day_full' && r.declineCode !== 'other_time') {
        until = Math.max(until, r.respondedAt + h);
      }
    });
    st.intros.forEach(function (i) {
      if (i.from === from && i.to === to && i.state === 'declined') { until = Math.max(until, i.declinedAt + h); }
    });
    return until;
  }
  /* моменты отправки от from к to за последние 24 часа: заявки и знакомства. Не считаются автоотказы day_full (иначе предложение другого дня
     нельзя было бы использовать) и просроченные заявки (адресат не ответил, а DEV-05 4.4 предлагает отправителю повторить с другим окном).
     Для заявки на встречу (kind: 'request') не считаются и знакомства, на которые адресат ответил: ответ открывает канал пары, отправитель
     знакомства может предложить встречу в те же сутки. Отклонённое и неотвеченное знакомство канал не открывает; для нового знакомства
     (kind: 'intro') ответившее знакомство считается как раньше. */
  function sentToRecipient(st, from, to, now, kind) {
    var times = [];
    st.requests.forEach(function (r) {
      if (r.from === from && r.to === to && r.createdAt > now - DAY && r.declineCode !== 'day_full' && !overdue(r, now)) { times.push(r.createdAt); }
    });
    st.intros.forEach(function (i) {
      if (i.from !== from || i.to !== to || !(i.createdAt > now - DAY)) { return; }
      if (kind === 'request' && i.state === 'replied') { return; }
      times.push(i.createdAt);
    });
    return times.sort(function (a, b) { return a - b; });
  }
  /* contactCheck(st, from, to, now, { outbound: bool, kind: 'request' | 'intro', params }) → { ok: true } | { ok: false, code, … }.
     Порядок: blocked, not_accepting, limit_outbound (только заявки), paused_after_decline, limit_recipient_day. Вид обращения kind по умолчанию
     «request» при outbound: true, иначе «intro»; от него зависит суточный счёт (ответившее знакомство не мешает заявке). Состояние не меняется. */
  function contactCheck(st, from, to, now, opts) {
    opts = opts || {};
    var params = pickParams(opts);
    var kind = opts.kind || (opts.outbound ? 'request' : 'intro');
    if (blockedPair(st, from, to)) { return fail('blocked'); }
    if (personOf(st, to).acceptsRequests === false) { return fail('not_accepting'); }
    if (opts.outbound) {
      var max = params.get('meet.outbound_pending_max'), cnt = pendingOut(st, from, now);
      if (cnt >= max) { return fail('limit_outbound', { limit: 'outbound_pending', max: max, count: cnt }); }
    }
    var until = pauseUntil(st, from, to, params);
    if (until > now) { return fail('paused_after_decline', { limit: 'decline_pause', until: until }); }
    var per = params.get('meet.same_recipient_per_day'), times = sentToRecipient(st, from, to, now, kind);
    if (times.length >= per) {
      return fail('limit_recipient_day', { limit: 'same_recipient', max: per, count: times.length, retryAt: times[times.length - per] + DAY });
    }
    return { ok: true };
  }

  /* ---------- заявка на встречу (RW-MEET-01, 02, 07) ---------- */

  function normWindows(list, placeMode, now) {
    if (!Array.isArray(list) || list.length < 1 || list.length > 3) { return { fields: { windows: 'count' } }; }
    var out = [], seen = {};
    for (var i = 0; i < list.length; i++) {
      var w = list[i];
      if (!w || !isNum(w.start) || !isNum(w.end)) { return { fields: { windows: 'format' } }; }
      if (!(w.end > w.start)) { return { fields: { windows: 'range' } }; }
      if (w.start < now) { return { fields: { windows: 'past' } }; }
      var mode = w.mode || placeMode;
      if (PLACE_MODES.indexOf(mode) < 0) { return { fields: { windows: 'mode' } }; }
      var key = w.start + '|' + w.end + '|' + mode;
      if (seen[key]) { return { fields: { windows: 'duplicate' } }; }
      seen[key] = true;
      var o = { start: w.start, end: w.end, mode: mode };
      if (w.spaceId != null) { o.spaceId = String(w.spaceId); }
      if (w.tableId != null) { o.tableId = String(w.tableId); }
      if (w.tableNo != null) { o.tableNo = w.tableNo; }
      if (w.slotId != null) { o.slotId = String(w.slotId); }
      out.push(o);
    }
    return { windows: out };
  }
  function signatureOf(spec) {
    var ws = Array.isArray(spec.windows) ? spec.windows.map(function (w) {
      return w ? [w.start, w.end, w.mode || '', w.spaceId || '', w.slotId || ''] : null;
    }) : null;
    return JSON.stringify([spec.to, typeof spec.reason === 'string' ? spec.reason.trim() : spec.reason, spec.source, spec.placeMode || 'table', ws]);
  }

  /* planRequest: все проверки без изменения состояния. internal: { bypassLimits, onDayFull: 'decline'|'fail', responseMin, zone } */
  function planRequest(st, spec, internal) {
    internal = internal || {};
    var now = spec.now;
    needNow(now, 'createRequest');
    var from = spec.from, to = spec.to;
    if (typeof from !== 'string' || !from || typeof to !== 'string' || !to) {
      throw new Error('logic.meet.createRequest: from и to — идентификаторы людей');
    }
    var params = pickParams(spec);
    var idemKey = null, sig = null;
    if (spec.idempotencyKey != null) {
      idemKey = 'rq|' + from + '|' + spec.idempotencyKey;
      sig = signatureOf(spec);
      var prev = st.idem[idemKey];
      if (prev) {
        if (prev.sig !== sig) { return fail('idempotency_conflict'); }
        return { ok: true, replay: find(st.requests, prev.id) };
      }
    }
    var fields = {};
    var reason = typeof spec.reason === 'string' ? spec.reason.trim() : '';
    if (!reason) { fields.reason = 'empty'; }
    else if (reason.length > params.get('meet.reason_max_chars')) { fields.reason = 'too_long'; }
    if (from === to) { fields.to = 'self'; }
    if (SOURCES.indexOf(spec.source) < 0) { fields.source = 'unknown'; }
    var placeMode = spec.placeMode == null ? 'table' : spec.placeMode;
    if (PLACE_MODES.indexOf(placeMode) < 0) { fields.placeMode = 'unknown'; }
    var nw = normWindows(spec.windows, PLACE_MODES.indexOf(placeMode) >= 0 ? placeMode : 'table', now);
    if (nw.fields) { assign(fields, nw.fields); }
    if (Object.keys(fields).length) { return fail('validation_failed', { fields: fields }); }

    if (internal.bypassLimits) {
      if (blockedPair(st, from, to)) { return fail('blocked'); }
    } else {
      var c = contactCheck(st, from, to, now, { params: params, outbound: true, kind: 'request' });
      if (!c.ok) { return c; }
    }
    var req = {
      from: from, to: to, reason: reason, source: spec.source, placeMode: placeMode, urgency: null, windows: nw.windows,
      state: 'sent', createdAt: now, respondBy: null, remindAt: null, remindedAt: null, openedAt: null, respondedAt: null,
      declineCode: null, auto: false, idempotencyKey: spec.idempotencyKey != null ? String(spec.idempotencyKey) : null,
      counterOf: spec.counterOf || null, meetingId: null, windowIdx: null
    };
    if (internal.responseMin != null) { req.responseMin = internal.responseMin; }
    if (internal.zone != null) { req.zone = internal.zone; }
    var first = firstStart(req);
    req.urgency = urgency(first, now, params);
    /* первое окно не раньше now + запас своей срочности (minLead): у «Сейчас» 10 + 15 = 25 минут, иначе срок ответа срезался бы «за N минут
       до окна» и совпадал с моментом создания; у кофе свой срок ответа, к нему строка не применяется. earliest — самый ранний допустимый момент */
    if (internal.responseMin == null) {
      var earliest = now + minLead(req.urgency, params);
      if (first < earliest) { return fail('validation_failed', { fields: { windows: 'too_soon' }, earliest: earliest }); }
    }
    req.respondBy = deadline(req, params);
    if (req.respondBy < now) { return fail('validation_failed', { fields: { windows: 'too_soon' } }); }
    req.remindAt = remindAt(req, params);

    var full = req.windows.every(function (w) { return capReached(st, to, dayOf(w.start), params); });
    var plan = { ok: true, req: req, idemKey: idemKey, sig: sig };
    if (full) {
      if (internal.onDayFull === 'fail') { return fail('day_full', { day: dayOf(first) }); }
      req.state = 'declined'; req.declineCode = 'day_full'; req.auto = true; req.respondedAt = now;
      plan.autoDeclined = true;
      plan.nextDay = otherDay(st, to, req.windows, now, params);
    }
    return plan;
  }
  function commitRequest(st, plan, now) {
    var r = assign({ id: newId(st, 'rq') }, plan.req);
    st.requests.push(r);
    if (plan.idemKey) { st.idem[plan.idemKey] = { id: r.id, sig: plan.sig }; }
    pushEvent(st, 'meeting.requested', now, { requestId: r.id, fromPersonId: r.from, toPersonId: r.to, urgency: r.urgency, respondBy: r.respondBy, source: r.source });
    if (r.state === 'declined') { pushEvent(st, 'meeting.declined', now, { requestId: r.id, code: 'day_full', auto: true }); }
    return r;
  }
  function requestResult(st, spec, internal) {
    var plan = planRequest(st, spec, internal);
    if (!plan.ok) { return plan; }
    if (plan.replay) { return { ok: true, request: plan.replay, duplicate: true }; }
    var r = commitRequest(st, plan, spec.now);
    var res = { ok: true, request: r };
    if (plan.autoDeclined) { res.autoDeclined = true; res.suggestNextDay = true; res.nextDay = plan.nextDay; }
    return res;
  }
  /* createRequest(st, { from, to, reason, source, windows (1–3), placeMode, now, idempotencyKey?, params? }).
     Заявка ничего не бронирует и не блокирует (RW-MEET-02). */
  function createRequest(st, spec) {
    if (!st || !spec) { throw new Error('logic.meet.createRequest: нужны состояние и параметры заявки'); }
    return requestResult(st, spec, {});
  }

  /* ---------- открытие, принятие, отказ, встречное время, отмена (DEV-05 4.3) ---------- */

  /* вход на ответ: только открытая заявка и только до срока (ответ после срока невозможен, RW-MEET-04) */
  function answerGate(rq, now) {
    if (rq.state === 'expired') { return fail('request_expired', { state: rq.state, respondBy: rq.respondBy }); }
    if (!OPEN_STATES[rq.state]) { return fail('invalid_state', { state: rq.state }); }
    if (now > rq.respondBy) { return fail('request_expired', { state: rq.state, respondBy: rq.respondBy }); }
    return null;
  }
  /* open(st, requestId, now, { by?, params? }) → { ok, request, hold: { slotId, until } }: статус opened, первое окно мягко удерживается */
  function open(st, requestId, now, opts) {
    needNow(now, 'open');
    opts = opts || {};
    var params = pickParams(opts);
    var rq = find(st.requests, requestId);
    if (!rq) { return fail('not_found'); }
    if (opts.by != null && opts.by !== rq.to) { return fail('forbidden'); }
    var gate = answerGate(rq, now);
    if (gate) { return gate; }
    var w = rq.windows[0], slot = null;
    if ((w.mode || rq.placeMode) === 'table') { slot = candidateSlots(st, w, now, { exceptRequestId: rq.id })[0] || null; }
    var until = now + params.get('meet.hold_sec') / 60;
    removeHold(st, rq.id);
    if (slot) { st.holds.push({ requestId: rq.id, slotId: slot.id, at: now, until: until }); }
    if (rq.state === 'sent') {
      rq.state = 'opened'; rq.openedAt = now;
      pushEvent(st, 'meeting.opened', now, { requestId: rq.id });
    }
    return { ok: true, request: rq, hold: { slotId: slot ? slot.id : null, until: until } };
  }
  function parseAlt(id) {
    if (typeof id !== 'string') { return null; }
    if (id.indexOf('alt:slot:') === 0 && id.length > 9) { return { kind: 'slot', slotId: id.slice(9) }; }
    var m = /^alt:site:(\d+):(\d+)$/.exec(id);
    return m ? { kind: 'site', start: Number(m[1]), end: Number(m[2]) } : null;
  }
  function tableFailure(st, rq, opts, now, params, idx) {
    var w = rq.windows[idx];
    return fail('table_unavailable', {
      alternatives: alternativesCore(st, { base: w.start, now: now, parties: [rq.from, rq.to], capPerson: rq.to, params: params, busyOf: opts.busyOf, len: w.end - w.start })
    });
  }
  /* выбор окна и стола без изменения состояния: { ok: true, start, end, mode, slot, windowIdx, alternativeId } либо отказ */
  function planAccept(st, rq, opts, now, params) {
    var parties = [rq.from, rq.to];
    function check(start, end) {
      if (capReached(st, rq.to, dayOf(start), params)) { return { code: 'day_full', day: dayOf(start) }; }
      var ov = overlapOf(st, parties, start, end);
      return ov ? { code: 'booking_overlap', 'with': ov.meetingId } : null;
    }
    var f;
    if (opts.alternativeId != null) {
      var alt = parseAlt(opts.alternativeId);
      if (!alt) { return fail('validation_failed', { fields: { alternativeId: 'format' } }); }
      if (alt.kind === 'slot') {
        var s = find(st.slots, alt.slotId), sp = s ? find(st.spaces, s.spaceId) : null;
        if (!s || !sp || sp.tables <= 0) { return fail('validation_failed', { fields: { alternativeId: 'unknown' } }); }
        if (s.state !== 'free' || s.start < now) { return tableFailure(st, rq, opts, now, params, 0); }
        f = check(s.start, s.end);
        if (f) { return fail(f.code, f); }
        return { ok: true, start: s.start, end: s.end, mode: 'table', slot: s, windowIdx: null, alternativeId: opts.alternativeId };
      }
      if (!(alt.end > alt.start) || alt.start < now) { return fail('validation_failed', { fields: { alternativeId: 'range' } }); }
      f = check(alt.start, alt.end);
      if (f) { return fail(f.code, f); }
      return { ok: true, start: alt.start, end: alt.end, mode: 'on_site', slot: null, windowIdx: null, alternativeId: opts.alternativeId };
    }
    var idxs = [], i;
    if (opts.windowIdx != null) {
      var wi = opts.windowIdx;
      if (!isNum(wi) || Math.floor(wi) !== wi || wi < 0 || wi >= rq.windows.length) { return fail('validation_failed', { fields: { windowIdx: 'range' } }); }
      idxs = [wi];
    } else {
      for (i = 0; i < rq.windows.length; i++) { idxs.push(i); }
    }
    var failures = [];
    for (var n = 0; n < idxs.length; n++) {
      var idx = idxs[n], w = rq.windows[idx];
      if ((w.mode || rq.placeMode) === 'on_site') {
        f = check(w.start, w.end);
        if (f) { failures.push(f); continue; }
        return { ok: true, start: w.start, end: w.end, mode: 'on_site', slot: null, windowIdx: idx, alternativeId: null };
      }
      var cands = candidateSlots(st, w, now, { exceptRequestId: rq.id });
      if (!cands.length) { failures.push({ code: 'table_unavailable' }); continue; }
      var chosen = null, last = null;
      for (var c = 0; c < cands.length; c++) {
        f = check(cands[c].start, cands[c].end);
        if (!f) { chosen = cands[c]; break; }
        last = f;
      }
      if (chosen) { return { ok: true, start: chosen.start, end: chosen.end, mode: 'table', slot: chosen, windowIdx: idx, alternativeId: null }; }
      failures.push(last);
    }
    if (failures.some(function (x) { return x.code === 'table_unavailable'; })) { return tableFailure(st, rq, opts, now, params, idxs[0]); }
    var ovf = failures.filter(function (x) { return x.code === 'booking_overlap'; })[0];
    if (ovf) { return fail('booking_overlap', ovf); }
    return fail('day_full', failures[0]);
  }
  /* accept(st, requestId, { windowIdx?, alternativeId?, now, by?, busyOf?, idempotencyKey?, params? }) → { ok, meeting, request }
     или { ok: false, code: 'table_unavailable', alternatives: [3] } | request_expired | invalid_state | booking_overlap | day_full.
     Атомарно: все проверки до записи, при отказе состояние не меняется. «По месту» стола не занимает (RW-MEET-03). */
  function accept(st, requestId, opts) {
    opts = opts || {};
    var now = opts.now;
    needNow(now, 'accept');
    var params = pickParams(opts);
    var rq = find(st.requests, requestId);
    if (!rq) { return fail('not_found'); }
    if (opts.by != null && opts.by !== rq.to) { return fail('forbidden'); }
    if (opts.idempotencyKey != null && rq.state === 'accepted' && rq.acceptKey === String(opts.idempotencyKey)) {
      return { ok: true, request: rq, meeting: find(st.meetings, rq.meetingId), duplicate: true };
    }
    var gate = answerGate(rq, now);
    if (gate) { return gate; }
    var plan = planAccept(st, rq, opts, now, params);
    if (!plan.ok) { return plan; }
    var m = makeMeeting(st, { requestId: rq.id, parties: [rq.from, rq.to], start: plan.start, end: plan.end, mode: plan.mode, slot: plan.slot, zone: rq.zone }, now);
    if (plan.slot) { bookSlot(plan.slot, m.id); }
    rq.state = 'accepted'; rq.respondedAt = now; rq.meetingId = m.id; rq.windowIdx = plan.windowIdx;
    if (plan.alternativeId) { rq.alternativeId = plan.alternativeId; }
    if (opts.idempotencyKey != null) { rq.acceptKey = String(opts.idempotencyKey); }
    removeHold(st, rq.id);
    bump(st, rq.to, dayOf(plan.start), 1);
    var ev = { meetingId: m.id, requestId: rq.id, personIds: m.parties.slice(), startAt: m.start, endAt: m.end, placeMode: m.mode, by: 'person' };
    if (m.slotId) { ev.slotId = m.slotId; }
    pushEvent(st, 'meeting.accepted', now, ev);
    return { ok: true, meeting: m, request: rq };
  }
  function declineCore(st, rq, code, now, auto) {
    rq.state = 'declined'; rq.declineCode = code; rq.auto = !!auto; rq.respondedAt = now;
    removeHold(st, rq.id);
    pushEvent(st, 'meeting.declined', now, { requestId: rq.id, code: code, auto: !!auto });
  }
  /* decline(st, requestId, { code: 'no_time'|'not_relevant'|'other_time', now, by?, params? }); day_full ставит только система */
  function decline(st, requestId, opts) {
    opts = opts || {};
    var now = opts.now;
    needNow(now, 'decline');
    var rq = find(st.requests, requestId);
    if (!rq) { return fail('not_found'); }
    if (opts.by != null && opts.by !== rq.to) { return fail('forbidden'); }
    var code = opts.code == null ? 'no_time' : opts.code;
    if (DECLINE_CODES.indexOf(code) < 0) { return fail('validation_failed', { fields: { code: 'unknown' } }); }
    var gate = answerGate(rq, now);
    if (gate) { return gate; }
    declineCore(st, rq, code, now, false);
    return { ok: true, request: rq };
  }
  /* counter(st, requestId, { windows, now, reason?, placeMode?, by?, params? }): «Другое время» (DEV-05 4.3.6) — отказ other_time
     и встречная заявка адресата отправителю (source: 'counter', counterOf), срок ответа по таблице 4.4. Лимиты исходящих и «одному
     адресату» к ответу не применяются. Если встречную заявку создать нельзя, исходная остаётся нетронутой. */
  function counter(st, requestId, opts) {
    opts = opts || {};
    var now = opts.now;
    needNow(now, 'counter');
    var params = pickParams(opts);
    var rq = find(st.requests, requestId);
    if (!rq) { return fail('not_found'); }
    if (opts.by != null && opts.by !== rq.to) { return fail('forbidden'); }
    var gate = answerGate(rq, now);
    if (gate) { return gate; }
    var spec = {
      from: rq.to, to: rq.from, reason: opts.reason || COUNTER_REASON, source: 'counter', windows: opts.windows,
      placeMode: opts.placeMode || rq.placeMode, now: now, params: params, counterOf: rq.id
    };
    var plan = planRequest(st, spec, { bypassLimits: true, onDayFull: 'fail' });
    if (!plan.ok) { return plan; }
    declineCore(st, rq, 'other_time', now, false);
    var created = commitRequest(st, plan, now);
    return { ok: true, declined: rq, request: created };
  }
  /* cancel(st, id, byId, reasonCode, now, opts?): id заявки (только отправитель, пока она открыта) или встречи (любая сторона,
     до booking.cancel_before_min до начала); освободившееся окно стола возвращается в пул (FR-MEET-05) */
  function cancel(st, id, by, reasonCode, now, opts) {
    needNow(now, 'cancel');
    var params = pickParams(opts);
    var rq = find(st.requests, id);
    if (rq) {
      if (rq.from !== by) { return fail('forbidden'); }
      if (!OPEN_STATES[rq.state]) { return fail('invalid_state', { state: rq.state }); }
      rq.state = 'cancelled'; rq.cancelledAt = now;
      removeHold(st, rq.id);
      pushEvent(st, 'meeting.request_cancelled', now, { requestId: rq.id, byPersonId: by });
      return { ok: true, request: rq };
    }
    var m = find(st.meetings, id);
    if (!m) { return fail('not_found'); }
    if (m.parties.indexOf(by) < 0 || m.gatherId) { return fail('forbidden', m.gatherId ? { reason: 'group_meeting' } : null); }
    if (m.state !== 'scheduled') { return fail('invalid_state', { state: m.state }); }
    var code = reasonCode == null ? 'other' : reasonCode;
    if (CANCEL_CODES.indexOf(code) < 0) { return fail('validation_failed', { fields: { reasonCode: 'unknown' } }); }
    var cut = cancelCutoff(m, params);
    if (now > cut) { return fail('invalid_state', { state: m.state, reason: 'too_late', cutoff: cut }); }
    cancelMeetingCore(st, m, by, code, now);
    return { ok: true, meeting: m };
  }

  /* ---------- планировщик (DEV-05 4.4–4.5) ---------- */

  function demote(st, personId, now, hours) {
    if (!(hours > 0)) { return; }
    var p = touchPerson(st, personId);
    p.demoted = true;
    p.demotedUntil = Math.max(p.demotedUntil || 0, now + hours * 60);
    p.noshows += 1;
  }
  /* понижен ли приоритет человека в подсказках (неявка в последние meet.noshow.demotion_h часов); ничего не блокирует */
  function demoted(st, personId, now) {
    var p = personOf(st, personId);
    return !!p.demoted && p.demotedUntil != null && now < p.demotedUntil;
  }
  /* есть ли у человека встреча, идущая сейчас или начинающаяся в ближайшие horizonMin минут */
  function meetingSoon(st, personId, now, horizonMin) {
    for (var i = 0; i < st.meetings.length; i++) {
      var m = st.meetings[i];
      if (ACTIVE[m.state] && m.parties.indexOf(personId) >= 0 && m.end > now && m.start < now + horizonMin) { return true; }
    }
    return false;
  }
  /* tick(st, now, opts?) → { expired: id[], reminders: [{ kind, to, at, refId }], noshow: id[], freeNowEnded: id[] } */
  function tick(st, now, opts) {
    needNow(now, 'tick');
    var params = pickParams(opts);
    var out = { expired: [], reminders: [], noshow: [], freeNowEnded: [] };
    st.holds = st.holds.filter(function (h) { return h.until > now; });

    st.requests.forEach(function (r) {
      if (OPEN_STATES[r.state] && now > r.respondBy) {
        r.state = 'expired'; r.expiredAt = now;
        removeHold(st, r.id);
        out.expired.push(r.id);
        pushEvent(st, 'meeting.expired', now, { requestId: r.id, auto: true });
      }
    });
    st.requests.forEach(function (r) {
      if (OPEN_STATES[r.state] && r.remindAt != null && r.remindedAt == null && now >= r.remindAt) {
        r.remindedAt = now;
        out.reminders.push({ kind: 'request_reminder', to: r.to, at: r.remindAt, refId: r.id });
      }
    });

    var offs = params.get('meet.reminders_min').slice().sort(function (a, b) { return a - b; });
    var noshowAfter = params.get('meet.noshow_after_min'), demotionH = params.get('meet.noshow.demotion_h');
    st.meetings.forEach(function (m) {
      if (m.state !== 'scheduled') { return; }
      if (now >= m.start + noshowAfter + m.extendMin) {
        var unmarked = m.parties.filter(function (p) { return m.marks[p] == null; });
        m.absent = unmarked;
        if (unmarked.length === m.parties.length) {
          m.state = 'noshow'; m.noshowAt = now;
          out.noshow.push(m.id);
          pushEvent(st, 'meeting.noshow', now, { meetingId: m.id, absentPersonIds: unmarked.slice() });
        } else {
          m.state = 'held'; m.heldAt = now;
          pushEvent(st, 'meeting.held', now, { meetingId: m.id, absentPersonIds: unmarked.slice() });
        }
        unmarked.forEach(function (p) { demote(st, p, now, demotionH); });
        return;
      }
      if (now >= m.start) { return; }
      var due = [];
      offs.forEach(function (o) {
        var at = m.start + o;
        if (m.reminded.indexOf(o) >= 0) { return; }
        if (at <= m.createdAt) { m.reminded.push(o); return; }   /* встреча создана позже этого момента: напоминание не нужно */
        if (at <= now) { due.push(o); }
      });
      if (due.length) {
        due.forEach(function (o) { m.reminded.push(o); });
        var near = due[due.length - 1];   /* опоздавший планировщик шлёт только ближайшее к началу напоминание */
        m.parties.forEach(function (p) {
          out.reminders.push({ kind: 'meeting_reminder', to: p, at: m.start + near, refId: m.id, offsetMin: near });
        });
      }
    });

    Object.keys(st.freeNow).sort().forEach(function (id) {
      var f = st.freeNow[id];
      if (now >= f.until || meetingSoon(st, id, now, SOON_MIN)) {
        delete st.freeNow[id];
        out.freeNowEnded.push(id);
        pushEvent(st, 'free_now.changed', now, { personId: id, on: false });
      }
    });
    Object.keys(st.people).forEach(function (id) {
      var p = st.people[id];
      if (p.demoted && now >= p.demotedUntil) { p.demoted = false; p.demotedUntil = null; }
    });
    return out;
  }

  /* markPresent(st, meetingId, personId, now, opts?): отметка присутствия (QR стола или кнопка). Когда отметились все — встреча held. */
  function markPresent(st, meetingId, personId, now, opts) {
    needNow(now, 'markPresent');
    var params = pickParams(opts);
    var m = find(st.meetings, meetingId);
    if (!m) { return fail('not_found'); }
    if (m.parties.indexOf(personId) < 0) { return fail('forbidden'); }
    if (m.marks[personId] != null) { return { ok: true, meeting: m, state: m.state, duplicate: true }; }
    if (m.state !== 'scheduled') { return fail('invalid_state', { state: m.state }); }
    var lateMark = params.get('meet.late_mark_min');
    if (now < m.start - lateMark) { return fail('invalid_state', { state: m.state, reason: 'too_early' }); }
    if (now > m.start + lateMark + m.extendMin) { return fail('invalid_state', { state: m.state, reason: 'window_closed' }); }
    m.marks[personId] = now;
    if (m.parties.every(function (p) { return m.marks[p] != null; })) {
      m.state = 'held'; m.heldAt = now;
      pushEvent(st, 'meeting.held', now, { meetingId: m.id, absentPersonIds: [] });
    }
    return { ok: true, meeting: m, state: m.state };
  }
  /* late(st, meetingId, now, { by?, params? }): «Я опаздываю» — окно отметки и срок неявки сдвигаются на 10 минут, один раз */
  function late(st, meetingId, now, opts) {
    needNow(now, 'late');
    opts = opts || {};
    var params = pickParams(opts);
    var m = find(st.meetings, meetingId);
    if (!m) { return fail('not_found'); }
    if (opts.by != null && m.parties.indexOf(opts.by) < 0) { return fail('forbidden'); }
    if (m.state !== 'scheduled') { return fail('invalid_state', { state: m.state }); }
    if (m.lateUsed) { return fail('invalid_state', { state: m.state, reason: 'late_used' }); }
    var after = params.get('meet.noshow_after_min');
    if (now >= m.start + after + m.extendMin) { return fail('invalid_state', { state: m.state, reason: 'window_closed' }); }
    m.extendMin += LATE_EXTEND_MIN;
    m.lateUsed = true;
    pushEvent(st, 'meeting.late', now, { meetingId: m.id, byPersonId: opts.by == null ? null : opts.by });
    return { ok: true, meeting: m, noshowAt: m.start + after + m.extendMin };
  }
  /* outcome(st, meetingId, personId, { verdict: 'useful'|'not_now', nextStepKind?, now? }): итог одним нажатием (RW-MEET-10), только у состоявшейся встречи */
  function outcome(st, meetingId, personId, opts) {
    opts = opts || {};
    var m = find(st.meetings, meetingId);
    if (!m) { return fail('not_found'); }
    if (m.parties.indexOf(personId) < 0) { return fail('forbidden'); }
    if (VERDICTS.indexOf(opts.verdict) < 0) { return fail('validation_failed', { fields: { verdict: 'unknown' } }); }
    var step = opts.nextStepKind == null ? 'none' : opts.nextStepKind;
    if (NEXT_STEPS.indexOf(step) < 0) { return fail('validation_failed', { fields: { nextStepKind: 'unknown' } }); }
    if (m.state !== 'held') { return fail('invalid_state', { state: m.state }); }
    if (m.outcomes[personId]) { return fail('invalid_state', { state: m.state, reason: 'already' }); }
    var o = { verdict: opts.verdict, nextStepKind: step, at: isNum(opts.now) ? opts.now : null };
    m.outcomes[personId] = o;
    pushEvent(st, 'meeting.outcome', o.at, { meetingId: m.id, personId: personId, verdict: o.verdict, nextStepKind: step, agreementProposed: false });
    var bothUseful = m.parties.every(function (p) { return m.outcomes[p] && m.outcomes[p].verdict === 'useful'; });
    return { ok: true, outcome: o, bothUseful: bothUseful };
  }

  /* ---------- «Свободен сейчас» и кофе (RW-MEET-06, DEV-05 4.5.4) ---------- */

  function activeFreeNow(st, personId, now) {
    var f = st.freeNow[personId];
    return f && f.until > now ? f : null;
  }
  /* freeNow.set(st, personId, { minutes: 30|60, zone, now, visible?, params? }); visible: false — включён, но в «Свободны рядом» не показывается */
  function freeNowSet(st, personId, opts) {
    opts = opts || {};
    var now = opts.now;
    needNow(now, 'freeNow.set');
    var params = pickParams(opts), fields = {};
    if (params.get('meet.free_now.durations_min').indexOf(opts.minutes) < 0) { fields.minutes = 'unknown'; }
    if (typeof opts.zone !== 'string' || !opts.zone) { fields.zone = 'empty'; }
    if (Object.keys(fields).length) { return fail('validation_failed', { fields: fields }); }
    if (meetingSoon(st, personId, now, SOON_MIN)) { return fail('conflict', { reason: 'meeting_soon' }); }
    var f = { personId: personId, zone: opts.zone, since: now, until: now + opts.minutes, minutes: opts.minutes, visible: opts.visible !== false };
    st.freeNow[personId] = f;
    pushEvent(st, 'free_now.changed', now, { personId: personId, on: true, until: f.until, zone: f.zone });
    return { ok: true, freeNow: f };
  }
  function freeNowClear(st, personId, now) {
    var had = !!st.freeNow[personId];
    if (had) {
      delete st.freeNow[personId];
      pushEvent(st, 'free_now.changed', isNum(now) ? now : null, { personId: personId, on: false });
    }
    return { ok: true, cleared: had };
  }
  function freeNowGet(st, personId, now) { return activeFreeNow(st, personId, now); }
  /* freeNow.near(st, viewerId, { now, zone, zoneTravelMin(a, b), circleOk(id), hasMeetingSoon(id) }) → id[]: «Свободны рядом».
     Включившие и разрешившие показ, не заблокированные, принимающие заявки, проходящие «Круг» зрителя, без встречи в ближайшие 15 минут,
     из той же зоны или с переездом до 5 минут. Порядок: без пониженного приоритета, меньший переезд, больше оставшегося времени, id. */
  function freeNowNear(st, viewerId, opts) {
    opts = opts || {};
    var now = opts.now;
    needNow(now, 'freeNow.near');
    var rows = [];
    Object.keys(st.freeNow).sort().forEach(function (id) {
      var f = st.freeNow[id];
      if (id === viewerId || f.until <= now || f.visible === false) { return; }
      if (blockedPair(st, viewerId, id) || personOf(st, id).acceptsRequests === false) { return; }
      if (typeof opts.circleOk === 'function' && !opts.circleOk(id)) { return; }
      if (meetingSoon(st, id, now, SOON_MIN)) { return; }
      if (typeof opts.hasMeetingSoon === 'function' && opts.hasMeetingSoon(id)) { return; }
      var travel = f.zone === opts.zone ? 0 : (typeof opts.zoneTravelMin === 'function' ? opts.zoneTravelMin(opts.zone, f.zone) : Infinity);
      if (!(travel <= NEAR_TRAVEL_MAX_MIN)) { return; }
      rows.push({ id: id, travel: travel, demoted: demoted(st, id, now) ? 1 : 0, left: f.until - now });
    });
    rows.sort(function (a, b) { return a.demoted - b.demoted || a.travel - b.travel || b.left - a.left || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0); });
    return rows.map(function (r) { return r.id; });
  }
  /* coffee(st, fromId, toId, { now, zone?, reason?, source?, idempotencyKey?, params? }): заявка срочности «Сейчас» «по месту» на 15–30 минут,
     срок ответа meet.coffee.response_min. Лимиты заявок действуют. */
  function coffee(st, fromId, toId, opts) {
    opts = opts || {};
    var now = opts.now;
    needNow(now, 'coffee');
    var params = pickParams(opts);
    var cm = params.get('meet.coffee.min'), start = now + params.get('meet.lead_min').now, end = start + cm[1];
    var fn = activeFreeNow(st, toId, now);
    if (fn) { end = Math.min(end, fn.until); }
    if (end - start < cm[0]) { return fail('no_windows', { reason: 'too_short' }); }
    var spec = {
      from: fromId, to: toId, reason: opts.reason || COFFEE_REASON, source: opts.source || 'free_now',
      windows: [{ start: start, end: end, mode: 'on_site' }], placeMode: 'on_site', now: now, params: params
    };
    if (opts.idempotencyKey != null) { spec.idempotencyKey = opts.idempotencyKey; }
    var zone = opts.zone != null ? opts.zone : (fn ? fn.zone : null);
    return requestResult(st, spec, { responseMin: params.get('meet.coffee.response_min'), zone: zone });
  }

  /* ---------- воронка и табло (RW-MEET-11) ---------- */

  function median(list) {
    if (!list.length) { return null; }
    var a = list.slice().sort(function (x, y) { return x - y; }), n = a.length;
    return n % 2 ? a[(n - 1) / 2] : (a[n / 2 - 1] + a[n / 2]) / 2;
  }
  /* funnel(st, { from, to, fromId?, toId?, source?, urgency? }): from и to — числа: период по времени создания заявки (абсолютные минуты, включительно);
     если from и to строки, это идентификаторы людей (отправитель и адресат). Медиана ответа считается по ответам людей (автоотказ day_full не в счёт). */
  function funnel(st, opts) {
    opts = opts || {};
    var from = isNum(opts.from) ? opts.from : -Infinity, to = isNum(opts.to) ? opts.to : Infinity;
    var fromId = opts.fromId || (typeof opts.from === 'string' ? opts.from : null);
    var toId = opts.toId || (typeof opts.to === 'string' ? opts.to : null);
    var reqs = st.requests.filter(function (r) {
      return r.createdAt >= from && r.createdAt <= to && (!fromId || r.from === fromId) && (!toId || r.to === toId) &&
        (!opts.source || r.source === opts.source) && (!opts.urgency || r.urgency === opts.urgency);
    });
    var res = { sent: reqs.length, opened: 0, accepted: 0, held: 0, useful: 0, declined: 0, expired: 0, cancelled: 0, noshow: 0, medianResponseMin: null, bySource: {} };
    var times = [];
    reqs.forEach(function (r) {
      var bs = res.bySource[r.source] || (res.bySource[r.source] = { sent: 0, accepted: 0 });
      bs.sent += 1;
      /* открыта: лист подтверждения открывали, либо на заявку ответил человек (ответ без открытия через API тоже ответ), иначе воронка
         давала бы «принято» больше «открыто»; автоотказ day_full не ответ человека */
      if (r.openedAt != null || (r.respondedAt != null && !r.auto)) { res.opened += 1; }
      if (r.state === 'declined') { res.declined += 1; }
      if (r.state === 'expired') { res.expired += 1; }
      if (r.state === 'cancelled') { res.cancelled += 1; }
      if ((r.state === 'accepted' || (r.state === 'declined' && !r.auto)) && r.respondedAt != null) { times.push(r.respondedAt - r.createdAt); }
      if (r.state === 'accepted') {
        res.accepted += 1; bs.accepted += 1;
        var m = find(st.meetings, r.meetingId);
        if (m && m.state === 'held') {
          res.held += 1;
          if (m.parties.some(function (p) { return m.outcomes[p] && m.outcomes[p].verdict === 'useful'; })) { res.useful += 1; }
        }
        if (m && m.state === 'noshow') { res.noshow += 1; }
      }
    });
    res.medianResponseMin = median(times);
    var slots = st.slots.filter(function (s) { return s.start >= from && s.start <= to; });
    var booked = slots.filter(function (s) { return s.state === 'booked'; }).length;
    res.tableLoad = { slots: slots.length, booked: booked, free: slots.length - booked };
    return res;
  }

  /* ---------- адаптеры фикстур демо (единственное место чтения FIX.* этим модулем) ---------- */

  var fromFixtures = {
    /* пространства: нетворкинг-зона B2B (24 стола) и комнаты сделок (2) из FIX.PPL.SPACES; окна FIX.windows (11:30–17:30, шаг 30 минут).
       27.02 за столами занято полностью (ответ заказчика, D-04), новые окна уходят на 28.02; часы Экспо 28.02 с 10:00 до 18:00 (D-61)
       шире окон встреч. Менторские и экспертные столы идут своими потоками записи, стенды — заявками экспонентам, кофе — «по месту». */
    spaces: function () {
      var wins = FIX.windows || [];
      var first = wins.length ? wins[0].t : 11 * 60 + 30, last = wins.length ? wins[wins.length - 1].t + 30 : 17 * 60 + 30;
      function hhmm(m) { return pad(Math.floor(m / 60)) + ':' + pad(m % 60); }
      var out = [];
      ((FIX.PPL && FIX.PPL.SPACES) || []).forEach(function (d) {
        var kind = d.id === 'ms-network' ? 'table' : (d.id === 'ms-deal' ? 'deal_room' : null);
        if (!kind) { return; }
        out.push({
          id: d.id, kind: kind, name: d.name, tables: d.units,
          open: [{ day: '27.02', from: hhmm(first), to: hhmm(last), step: 30, booked: true }, { day: '28.02', from: hhmm(first), to: hhmm(last), step: 30 }]
        });
      });
      return out;
    },
    /* люди: все из FIX.PEOPLE и «me»; принимают заявки, блокировок нет, подтверждённых встреч за день нет */
    people: function () {
      var out = { me: { acceptsRequests: true, blocked: [], inboundConfirmed: {} } };
      (FIX.PEOPLE || []).forEach(function (p) { out[p.id] = { acceptsRequests: true, blocked: [], inboundConfirmed: {} }; });
      return out;
    },
    /* названия из словаря: задачи (TASKS), «Могу дать» и «Ищу» (SEEK) */
    labels: function () {
      var d = FIX.dict;
      return {
        task: function (id) { return d && d.name ? d.name('TASKS', id) : String(id); },
        give: function (id) { var e = d && d.get ? d.get('SEEK', id) : null; return e && e.give ? e.give : String(id); },
        seek: function (id) { var e = d && d.get ? d.get('SEEK', id) : null; return e && e.seek ? e.seek : String(id); }
      };
    },
    createState: function (seed) {
      return createState({ spaces: fromFixtures.spaces(), people: fromFixtures.people(), seed: seed });
    }
  };

  L.meet = {
    createState: createState, addSpace: addSpace, generateWindows: generateWindows, setPerson: setPerson,
    visibleSpaces: visibleSpaces, windowsOf: windowsOf,
    urgency: urgency, deadline: deadline, remindAt: remindAt, minLead: minLead,
    suggest: suggest, suggestWindows: suggestWindows, reasonHint: reasonHint, contactCheck: contactCheck,
    createRequest: createRequest, open: open, accept: accept, decline: decline, counter: counter, cancel: cancel,
    tick: tick, markPresent: markPresent, late: late, outcome: outcome, demoted: demoted,
    freeNow: { set: freeNowSet, clear: freeNowClear, get: freeNowGet, near: freeNowNear },
    coffee: coffee, funnel: funnel, fromFixtures: fromFixtures,
    consts: {
      SOURCES: SOURCES, DECLINE_CODES: DECLINE_CODES, CANCEL_CODES: CANCEL_CODES, VERDICTS: VERDICTS, NEXT_STEPS: NEXT_STEPS,
      LATE_EXTEND_MIN: LATE_EXTEND_MIN, SOON_MIN: SOON_MIN, NEAR_TRAVEL_MAX_MIN: NEAR_TRAVEL_MAX_MIN
    },
    /* внутренний слой для intro.js и gather.js (не для экранов) */
    core: {
      DAY: DAY, isNum: isNum, assign: assign, find: find, fail: fail, needNow: needNow, pickParams: pickParams, newId: newId, pushEvent: pushEvent,
      dayOf: dayOf, dayIdx: dayIdx, personOf: personOf, touchPerson: touchPerson, blockedPair: blockedPair, capReached: capReached,
      candidateSlots: candidateSlots, overlapOf: overlapOf, makeMeeting: makeMeeting, bookSlot: bookSlot, freeSlot: freeSlot,
      cancelMeetingCore: cancelMeetingCore, cancelCutoff: cancelCutoff, alternativesCore: alternativesCore, removeHold: removeHold
    }
  };
})();
