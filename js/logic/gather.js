/* «Собрать стол» v4 (gather): один инициатор, до восьми приглашённых, одна бронь стола на группу (полоса L2).
   Правила: tz/dev/DEV_05_BUSINESS_RULES.md, раздел 11 (волна 5, флаг gather_table), RW-MEET-13, D-81 (пересмотр D-34), событие table.gathered.
   Договор сигнатур: qa/v4/LOGIC_API.md, раздел 3. Состояние — тот же объект st, что у meet.js (поле st.gathers), сериализуемый.

   Флаг: пока gather_table выключен (FIX.logic.flags или opts.flags), каждая функция возвращает { ok: false, code: 'forbidden' } и ничего не пишет.
   Ход: инициатор создаёт сбор с темой (task), зоной (пространство со столами), одним–тремя интервалами и приглашёнными; приглашённые
   отвечают, как на заявку (respond). Бронь одного стола создаётся, когда подтвердили не меньше gather.min_confirmed приглашённых,
   либо за gather.book_before_min минут до начала (tick), если подтвердил хотя бы один. Правила брони те же, что в meet.accept (DEV-05 4.3):
   окно стола выбирается из свободных внутри интервала, у всех подтвердивших нет пересекающихся встреч, при отказе состояние не меняется.
   Групповая встреча — обычная встреча meet.js с несколькими участниками (parties), поэтому напоминания, отметки присутствия, неявка
   и «Свободен сейчас» работают без отдельных правил (meet.tick, meet.markPresent).

   Допущения (повторены в отчёте):
   1. Подтверждения считают только приглашённых: инициатор уже в группе и в число gather.min_confirmed не входит.
   2. Сбор создаётся не позже чем за gather.book_before_min + 1 минуту до начала первого интервала (иначе нет времени на ответы).
   3. В срок gather.book_before_min без подтверждений сбор переходит в expired (причина no_confirmations); если стола нет или у
      подтвердивших пересечения — expired с причиной table_unavailable или booking_overlap. До срока попытки брони повторяются на каждом tick.
   4. Ответ после брони допустим до начала: согласие добавляет человека в ту же встречу, отказ убирает его (инициатор остаётся).
   5. Отмена брони инициатором подчиняется тому же сроку, что отмена встречи (booking.cancel_before_min); перенос — тоже.
   6. Лимиты заявок (исходящие ожидающие, один адресату в сутки, предел входящих в день) к приглашениям не применяются, проверяются
      блокировки и «принимает заявки». */
(function () {
  'use strict';
  var FIX = window.FIX = window.FIX || {};
  var L = FIX.logic = FIX.logic || {};

  function M() {
    if (!L.meet || !L.meet.core) { throw new Error('logic.gather: сначала подключите demo/js/logic/meet.js'); }
    return L.meet;
  }
  function flagOn(opts) {
    var f = opts && opts.flags && typeof opts.flags.get === 'function' ? opts.flags : L.flags;
    return !!(f && typeof f.get === 'function' && f.get('gather_table'));
  }
  function off() { return { ok: false, code: 'forbidden', reason: 'flag_off' }; }
  function needSt(st, who) {
    if (!st || !Array.isArray(st.gathers)) { throw new Error('logic.gather.' + who + ': нужно состояние meet.createState(...)'); }
  }
  function firstStart(windows) {
    var m = Infinity;
    windows.forEach(function (w) { if (w.start < m) { m = w.start; } });
    return m;
  }
  function acceptedIds(g) { return g.invitees.filter(function (id) { return g.responses[id] === 'accepted'; }); }
  function normWindows(list, now) {
    if (!Array.isArray(list) || list.length < 1 || list.length > 3) { return { fields: { windows: 'count' } }; }
    var out = [];
    for (var i = 0; i < list.length; i++) {
      var w = list[i];
      if (!w || !M().core.isNum(w.start) || !M().core.isNum(w.end)) { return { fields: { windows: 'format' } }; }
      if (!(w.end > w.start)) { return { fields: { windows: 'range' } }; }
      if (w.start < now) { return { fields: { windows: 'past' } }; }
      out.push({ start: w.start, end: w.end });
    }
    return { windows: out };
  }

  /* create(st, { initiatorId, task, zone, windows: [{ start, end }] (1–3), invitees: id[] (1–gather.max_invitees), now, flags?, params? }) → { ok, gather } */
  function create(st, spec) {
    if (!flagOn(spec)) { return off(); }
    needSt(st, 'create');
    var core = M().core, now = spec.now;
    core.needNow(now, 'gather.create');
    var params = core.pickParams(spec), by = spec.initiatorId;
    if (typeof by !== 'string' || !by) { throw new Error('logic.gather.create: initiatorId — идентификатор человека'); }
    var fields = {}, space = core.find(st.spaces, spec.zone);
    if (typeof spec.task !== 'string' || !spec.task.trim()) { fields.task = 'empty'; }
    if (!space || space.tables <= 0) { fields.zone = 'unknown'; }
    var inv = spec.invitees;
    if (!Array.isArray(inv) || inv.length < 1 || inv.length > params.get('gather.max_invitees')) { fields.invitees = 'count'; }
    else if (inv.some(function (id) { return typeof id !== 'string' || !id; })) { fields.invitees = 'format'; }
    else if (inv.indexOf(by) >= 0) { fields.invitees = 'self'; }
    else if (inv.some(function (id, i) { return inv.indexOf(id) !== i; })) { fields.invitees = 'duplicate'; }
    var nw = normWindows(spec.windows, now);
    if (nw.fields) { core.assign(fields, nw.fields); }
    else if (firstStart(nw.windows) - params.get('gather.book_before_min') <= now) { fields.windows = 'too_soon'; }
    if (Object.keys(fields).length) { return core.fail('validation_failed', { fields: fields }); }

    var blocked = inv.filter(function (id) { return core.blockedPair(st, by, id); });
    if (blocked.length) { return core.fail('blocked', { ids: blocked }); }
    var closed = inv.filter(function (id) { return core.personOf(st, id).acceptsRequests === false; });
    if (closed.length) { return core.fail('not_accepting', { ids: closed }); }

    var g = {
      id: core.newId(st, 'gt'), initiatorId: by, task: spec.task.trim(), zone: spec.zone, windows: nw.windows, invitees: inv.slice(),
      responses: {}, state: 'open', createdAt: now, bookAt: firstStart(nw.windows) - params.get('gather.book_before_min'),
      slotId: null, meetingId: null, start: null, end: null, members: [by], failReason: null
    };
    inv.forEach(function (id) { g.responses[id] = 'invited'; });
    st.gathers.push(g);
    core.pushEvent(st, 'table.created', now, { tableId: g.id, organizerPersonId: by, inviteeCount: inv.length, spaceId: g.zone });
    return { ok: true, gather: g };
  }

  /* бронь одного стола на группу без изменения состояния при отказе; при успехе записывает встречу, окно, сбор и событие */
  function tryBook(st, g, now, opts) {
    var core = M().core, members = [g.initiatorId].concat(acceptedIds(g)), sawFree = false, overlap = null;
    for (var i = 0; i < g.windows.length; i++) {
      var w = g.windows[i];
      var cands = core.candidateSlots(st, { start: w.start, end: w.end, spaceId: g.zone }, now, {});
      for (var j = 0; j < cands.length; j++) {
        var s = cands[j];
        sawFree = true;
        var ov = core.overlapOf(st, members, s.start, s.end);
        if (ov) { overlap = ov; continue; }
        var m = core.makeMeeting(st, { gatherId: g.id, parties: members, start: s.start, end: s.end, mode: 'table', slot: s, zone: g.zone }, now);
        core.bookSlot(s, m.id);
        g.state = 'booked'; g.slotId = s.id; g.meetingId = m.id; g.start = s.start; g.end = s.end; g.members = members.slice(); g.bookedAt = now;
        core.pushEvent(st, 'table.gathered', now, { tableId: g.id, organizerPersonId: g.initiatorId, memberCount: members.length, spaceId: s.spaceId, startAt: s.start, endAt: s.end });
        return { ok: true, meeting: m };
      }
    }
    if (!sawFree) {
      var w0 = g.windows[0];
      return core.fail('table_unavailable', {
        alternatives: core.alternativesCore(st, { base: w0.start, now: now, parties: members, spaceId: g.zone, params: core.pickParams(opts), busyOf: opts && opts.busyOf, len: w0.end - w0.start, padSite: false })
      });
    }
    return core.fail('booking_overlap', { 'with': overlap.meetingId });
  }

  /* respond(st, gatherId, personId, accept, now, opts?) → { ok, gather, booked, meeting? }.
     Когда подтвердивших стало gather.min_confirmed, бронь создаётся сразу; если стола нет, ответ принят, а бронь ждёт (bookFailure). */
  function respond(st, id, personId, accept, now, opts) {
    if (!flagOn(opts)) { return off(); }
    needSt(st, 'respond');
    var core = M().core;
    core.needNow(now, 'gather.respond');
    var params = core.pickParams(opts), g = core.find(st.gathers, id);
    if (!g) { return core.fail('not_found'); }
    if (g.invitees.indexOf(personId) < 0) { return core.fail('forbidden', { reason: 'not_invited' }); }
    if (g.state !== 'open' && g.state !== 'booked') { return core.fail('invalid_state', { state: g.state }); }
    var start = g.state === 'booked' ? g.start : firstStart(g.windows);
    if (now >= start) { return core.fail('request_expired', { state: g.state }); }
    var yes = !!accept, res;
    if (g.state === 'open') {
      g.responses[personId] = yes ? 'accepted' : 'declined';
      res = { ok: true, gather: g, booked: false };
      if (yes && acceptedIds(g).length >= params.get('gather.min_confirmed')) {
        var b = tryBook(st, g, now, opts);
        if (b.ok) { res.booked = true; res.meeting = b.meeting; }
        else { res.bookFailure = b; }
      }
      return res;
    }
    var m = core.find(st.meetings, g.meetingId);
    if (yes) {
      if (m.parties.indexOf(personId) >= 0) { return { ok: true, gather: g, meeting: m, booked: true, duplicate: true }; }
      var ov = core.overlapOf(st, [personId], m.start, m.end, m.id);
      if (ov) { return core.fail('booking_overlap', { 'with': ov.meetingId }); }
      g.responses[personId] = 'accepted';
      m.parties.push(personId);
      g.members.push(personId);
      return { ok: true, gather: g, meeting: m, booked: true, joined: true };
    }
    g.responses[personId] = 'declined';
    var k = m.parties.indexOf(personId);
    if (k >= 0) {
      m.parties.splice(k, 1);
      delete m.marks[personId];
      g.members = g.members.filter(function (x) { return x !== personId; });
    }
    return { ok: true, gather: g, meeting: m, booked: true };
  }

  /* tick(st, now, opts?) → { ok, booked: id[], expired: id[] }: повтор брони при достаточном числе подтверждений и срок gather.book_before_min */
  function tick(st, now, opts) {
    if (!flagOn(opts)) { return off(); }
    needSt(st, 'tick');
    var core = M().core;
    core.needNow(now, 'gather.tick');
    var minConfirmed = core.pickParams(opts).get('gather.min_confirmed');
    var out = { ok: true, booked: [], expired: [] };
    function expire(g, reason) {
      g.state = 'expired'; g.failReason = reason; g.expiredAt = now;
      out.expired.push(g.id);
      core.pushEvent(st, 'table.expired', now, { tableId: g.id, reason: reason });
    }
    st.gathers.forEach(function (g) {
      if (g.state !== 'open') { return; }
      var acc = acceptedIds(g).length, due = now >= g.bookAt;
      if (acc >= minConfirmed || (due && acc >= 1)) {
        var b = tryBook(st, g, now, opts);
        if (b.ok) { out.booked.push(g.id); return; }
        if (due) { expire(g, b.code); }
        return;
      }
      if (due) { expire(g, 'no_confirmations'); }
    });
    return out;
  }

  /* cancel(st, gatherId, byId, reasonCode, now, opts?): отмена инициатором; бронь снимается, окно стола возвращается в пул */
  function cancel(st, id, by, reasonCode, now, opts) {
    if (!flagOn(opts)) { return off(); }
    needSt(st, 'cancel');
    var core = M().core, meet = M();
    core.needNow(now, 'gather.cancel');
    var g = core.find(st.gathers, id);
    if (!g) { return core.fail('not_found'); }
    if (g.initiatorId !== by) { return core.fail('forbidden', { reason: 'not_initiator' }); }
    if (g.state === 'open') {
      g.state = 'cancelled'; g.cancelledAt = now;
      core.pushEvent(st, 'table.cancelled', now, { tableId: g.id, byPersonId: by });
      return { ok: true, gather: g };
    }
    if (g.state !== 'booked') { return core.fail('invalid_state', { state: g.state }); }
    var code = reasonCode == null ? 'other' : reasonCode;
    if (meet.consts.CANCEL_CODES.indexOf(code) < 0) { return core.fail('validation_failed', { fields: { reasonCode: 'unknown' } }); }
    var m = core.find(st.meetings, g.meetingId), cut = core.cancelCutoff(m, core.pickParams(opts));
    if (now > cut) { return core.fail('invalid_state', { state: g.state, reason: 'too_late', cutoff: cut }); }
    core.cancelMeetingCore(st, m, by, code, now);
    g.state = 'cancelled'; g.cancelledAt = now;
    core.pushEvent(st, 'table.cancelled', now, { tableId: g.id, byPersonId: by });
    return { ok: true, gather: g, meeting: m };
  }

  /* reschedule(st, gatherId, { by, windows, now, flags?, params? }): перенос инициатором на другие интервалы. Открытый сбор получает новые интервалы
     и срок брони; забронированный переезжает в свободное окно стола (все участники свободны), при отказе всё остаётся как было. */
  function reschedule(st, id, spec) {
    if (!flagOn(spec)) { return off(); }
    needSt(st, 'reschedule');
    var core = M().core, now = spec.now;
    core.needNow(now, 'gather.reschedule');
    var params = core.pickParams(spec), g = core.find(st.gathers, id);
    if (!g) { return core.fail('not_found'); }
    if (g.initiatorId !== spec.by) { return core.fail('forbidden', { reason: 'not_initiator' }); }
    if (g.state !== 'open' && g.state !== 'booked') { return core.fail('invalid_state', { state: g.state }); }
    var nw = normWindows(spec.windows, now);
    if (nw.fields) { return core.fail('validation_failed', { fields: nw.fields }); }
    var before = params.get('gather.book_before_min');
    if (g.state === 'open') {
      if (firstStart(nw.windows) - before <= now) { return core.fail('validation_failed', { fields: { windows: 'too_soon' } }); }
      g.windows = nw.windows;
      g.bookAt = firstStart(nw.windows) - before;
      core.pushEvent(st, 'table.rescheduled', now, { tableId: g.id, byPersonId: spec.by });
      return { ok: true, gather: g };
    }
    var m = core.find(st.meetings, g.meetingId), cut = core.cancelCutoff(m, params);
    if (now > cut) { return core.fail('invalid_state', { state: g.state, reason: 'too_late', cutoff: cut }); }
    var chosen = null, sawFree = false, overlap = null;
    for (var i = 0; i < nw.windows.length && !chosen; i++) {
      var w = nw.windows[i], cands = core.candidateSlots(st, { start: w.start, end: w.end, spaceId: g.zone }, now, {});
      for (var j = 0; j < cands.length; j++) {
        sawFree = true;
        var ov = core.overlapOf(st, m.parties, cands[j].start, cands[j].end, m.id);
        if (ov) { overlap = ov; continue; }
        chosen = cands[j];
        break;
      }
    }
    if (!chosen) {
      if (!sawFree) {
        var w0 = nw.windows[0];
        return core.fail('table_unavailable', {
          alternatives: core.alternativesCore(st, { base: w0.start, now: now, parties: m.parties, spaceId: g.zone, params: params, busyOf: spec.busyOf, len: w0.end - w0.start, padSite: false })
        });
      }
      return core.fail('booking_overlap', { 'with': overlap.meetingId });
    }
    var old = core.find(st.slots, m.slotId);
    if (old && old.meetingId === m.id) { core.freeSlot(old); }
    core.bookSlot(chosen, m.id);
    m.slotId = chosen.id; m.spaceId = chosen.spaceId; m.tableId = chosen.tableId; m.tableNo = chosen.tableNo;
    m.start = chosen.start; m.end = chosen.end;
    m.marks = {}; m.reminded = []; m.extendMin = 0; m.lateUsed = false;
    g.windows = nw.windows; g.slotId = chosen.id; g.start = chosen.start; g.end = chosen.end;
    core.pushEvent(st, 'table.rescheduled', now, { tableId: g.id, byPersonId: spec.by, startAt: g.start, endAt: g.end });
    return { ok: true, gather: g, meeting: m };
  }

  L.gather = { create: create, respond: respond, tick: tick, cancel: cancel, reschedule: reschedule };
})();
