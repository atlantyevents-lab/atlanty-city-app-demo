/* Данные и помощники встреч v4 (FIX.MEET4): сидирование FIX.S4.meet и чтение для экранов F/G/H/L.
   Состояние — чистый модуль FIX.logic.meet (заявки, встречи, «Свободен сейчас», кофе) и FIX.logic.intro
   (знакомства) внутри FIX.S4.meet; правила живут в модуле, здесь только демо-данные и тонкие обёртки.
   Старые константы REQ_TTL_H/INCOMING_TTL/COUNTER сняты (W4): сроки считает meet.deadline, встречное время —
   meet.counter, удержание окна — meet.open (hold_sec), лимиты — meet.contactCheck. */
(function () {
  'use strict';
  var F = window.FIX = window.FIX || {};
  var M = F.MEET4 = {};

  function L() { return F.logic || {}; }
  function T() { return L().time; }
  function MT() { return L().meet; }
  function IT() { return L().intro; }
  function st() { return F.S4 && F.S4.meet ? F.S4.meet : null; }
  function now() { return T().now(); }
  function abs(day, hhmm) { return T().abs(day, hhmm); }
  function meta(a) { var p = T().parse(a); return { day: p.day, time: p.time }; }
  function hhmm(a) { return T().hhmm(a); }
  function dayOf(a) { return T().dayOf(a); }
  function PPL() { return F.PPL || {}; }
  function dayWord(d) { return PPL().dayWord ? PPL().dayWord(d) : d; }
  function dayLong(d) { return PPL().dayLong ? PPL().dayLong(d) : d; }

  /* ================= сидирование (вызывается из state4.build после createState) =================
     Порядок важен: сначала знакомства, потом заявки — ответившее знакомство открывает канал пары
     для заявки в ту же сторону в те же сутки (meet.sentToRecipient). */
  M.seed = function (meetSt) {
    var mt = MT(), it = IT();
    if (!mt || !it) { return; }
    var A = function (d, t) { return abs(d, t); };

    /* --- знакомства: входящие r1–r4, исходящие o1–o3 (бывшие INCOMING_REQS/OUTGOING_REQS) --- */
    function intro(from, to, reason, at, state) {
      var r = it.send(meetSt, { from: from, to: to, reason: reason, context: { kind: 'card' }, now: at });
      if (!r.ok) { return null; }
      var id = r.intro.id;
      if (state === 'replied') { it.reply(meetSt, id, { by: to, text: 'Здравствуйте! Спасибо за знакомство — будем на связи после фестиваля.', now: at + 90 }); }
      if (state === 'declined') { it.decline(meetSt, id, { by: to, now: at + 60 }); }
      return id;
    }
    intro('p05', 'me', 'Ищем партнёра в переработку агропродукции, ваш опыт в финансах будет полезен для совместной модели.', A('27.02', '08:10'));
    intro('p12', 'me', 'Мы строим складской комплекс под ключ, интересует ваш опыт с субподрядом и материалами.', A('27.02', '09:10'));
    intro('p14', 'me', 'Развиваем автопарк, ищем партнёра по логистике на юге — ваш профиль близок.', A('27.02', '08:00'), 'replied');
    intro('p19', 'me', 'Ищем проекты складской недвижимости, вам может быть интересно партнёрство по перевозкам для наших объектов.', A('27.02', '08:20'), 'replied');
    intro('me', 'p03', 'Студия Кедр: тема автоматизации сервиса совпадает с нашей задачей.', A('27.02', '08:30'), 'replied');
    intro('me', 'p08', 'Ищем дилеров — ваш опыт продаж B2B в регионах.', A('27.02', '09:00'));
    intro('me', 'p09', 'Подбор руководителей — общий интерес к HR-практикам.', A('27.02', '08:40'), 'declined');

    /* --- заявки на встречу --- */
    function request(from, to, reason, source, placeMode, windows, at) {
      return mt.createRequest(meetSt, { from: from, to: to, reason: reason, source: source, placeMode: placeMode, windows: windows, now: at });
    }
    function w(day, t1, t2, mode, spaceId) {
      var o = { start: A(day, t1), end: A(day, t2), mode: mode || 'table' };
      if (spaceId) { o.spaceId = spaceId; }
      return o;
    }

    /* исходящие: приглашение на кофе p12 (бывший mt1) и заявка покупателю p02 (бывший mt4) */
    request('me', 'p12', 'Предметный кофе: короткий разговор о складах и субподряде, 30 минут за столом.', 'coffee', 'on_site',
      [w('27.02', '13:30', '14:00', 'on_site')], A('27.02', '10:30'));
    request('me', 'p02', 'Дмитрий, мы строим региональные склады и можем взять на себя доставку для ваших магазинов.', 'buyer', 'table',
      [w('28.02', '14:00', '14:30', 'table', 'ms-deal')], A('27.02', '10:15'));

    /* принятая заявка: моя встреча с p05 завтра 12:00 за столом нетворкинг-зоны */
    var q4 = request('me', 'p05', 'У нас общая тема по агро-переработке — предлагаю обсудить модель на встрече за столом.', 'match', 'table',
      [w('28.02', '12:00', '12:30', 'table', 'ms-network')], A('27.02', '09:30'));
    if (q4.ok) {
      mt.open(meetSt, q4.request.id, A('27.02', '10:00'), { by: 'p05' });
      mt.accept(meetSt, q4.request.id, { by: 'p05', now: A('27.02', '10:05') });
    }

    /* состоявшаяся встреча со вчера (бывший mt5): p03 предложил «по месту», оба пришли — held, итог не сохранён */
    var q5 = request('p03', 'me', 'Марина, хочу показать нашу задачу по клиентскому кабинету и послушать про вашу студию.', 'match', 'on_site',
      [w('26.02', '15:00', '15:30', 'on_site')], A('26.02', '14:00'));
    if (q5.ok) {
      mt.open(meetSt, q5.request.id, A('26.02', '14:08'), { by: 'me' });
      var ac = mt.accept(meetSt, q5.request.id, { by: 'me', now: A('26.02', '14:12') });
      if (ac.ok) {
        mt.markPresent(meetSt, ac.meeting.id, 'me', A('26.02', '15:05'));
        mt.markPresent(meetSt, ac.meeting.id, 'p03', A('26.02', '15:10'));
      }
    }

    /* входящая открытая заявка: p14 предлагает встречу завтра за столом */
    request('p14', 'me', 'Считаю, что у нас пересечение по логистике на юге — хочу обсудить совместные маршруты.', 'match', 'table',
      [w('28.02', '14:00', '14:30', 'table', 'ms-network')], A('27.02', '10:45'));

    /* «Свободен сейчас»: у троих участников в зонах, близких к бизнес-лаунжу (Магнолия) и баллруму (С) */
    try {
      mt.freeNow.set(meetSt, 'p14', { minutes: 30, zone: 'magnolia', now: A('27.02', '10:55') });
      mt.freeNow.set(meetSt, 'p20', { minutes: 60, zone: 'magnolia', now: A('27.02', '10:40') });
      mt.freeNow.set(meetSt, 'p08', { minutes: 30, zone: 'ballroomS', now: A('27.02', '10:50') });
    } catch (e) { /* «свободен сейчас» — демонстрационные данные, не критично */ }

    mt.tick(meetSt, now());
  };

  /* ================= зоны для «Свободен сейчас» ================= */
  M.ZONES = [
    { id: 'magnolia', name: 'Бизнес-лаунж «Магнолия»' },
    { id: 'edelveis', name: 'Холл «Эдельвейс»' },
    { id: 'ballroomS', name: 'Баллрум (С)' },
    { id: 'congress', name: 'Конгресс-центр' },
    { id: 'expo', name: 'Экспо-зона' }
  ];
  M.zoneName = function (z) {
    for (var i = 0; i < M.ZONES.length; i++) { if (M.ZONES[i].id === z) { return M.ZONES[i].name; } }
    var h = F.hall && F.hall(z);
    return h ? h.name : z;
  };
  /* переезд между зонами для «Свободны рядом»: таблица FIX.travelMin (залы), неизвестная пара — «далеко» */
  M.zoneTravelMin = function (a, b) {
    if (a === b) { return 0; }
    var t = F.travelMin && F.travelMin(a, b);
    return t == null ? 99 : t;
  };
  /* переезд между залами для подсказки окон (suggest.travelMin): неизвестная пара — условные 15 минут */
  M.travelMin = function (a, b) {
    if (a === b) { return 0; }
    var t = F.travelMin && F.travelMin(a, b);
    return t == null ? 15 : t;
  };

  /* ================= чтение: заявки и встречи ================= */
  M.spaces = function () { return MT().visibleSpaces(st()); };
  M.spaceName = function (id) {
    var sp = st().spaces.filter(function (s) { return s.id === id; })[0];
    return sp ? sp.name : id;
  };
  M.findRequest = function (id) { var r = null; st().requests.forEach(function (x) { if (x.id === id) { r = x; } }); return r; };
  M.findMeeting = function (id) { var m = null; st().meetings.forEach(function (x) { if (x.id === id) { m = x; } }); return m; };
  M.meetingByRequest = function (r) { return r && r.meetingId ? M.findMeeting(r.meetingId) : null; };

  M.otherOf = function (r) { return r.from === 'me' ? r.to : r.from; };
  M.personName = function (id) { var p = F.person && F.person(id); return p ? p.name : String(id); };
  M.otherName = function (id) { return M.personName(id); };

  var OPEN = { sent: 1, opened: 1 };
  M.isOpen = function (r) { return !!OPEN[r.state]; };
  M.isLive = function (r) { return M.isOpen(r) && now() <= r.respondBy; };

  /* окно/интервал в абсолютных минутах → { day, dayWord, dayLong, time, range, startAbs, endAbs } */
  M.whenOf = function (startAbs, endAbs) {
    var s = meta(startAbs), e = endAbs != null ? meta(endAbs) : null;
    var time = e && e.day === s.day ? s.time + '–' + e.time : (e ? s.time + ' – ' + e.day + ' ' + e.time : s.time);
    return { day: s.day, dayWord: dayWord(s.day), dayLong: dayLong(s.day), time: time, startAbs: startAbs, endAbs: endAbs };
  };
  M.whenText = function (startAbs, endAbs) { var w = M.whenOf(startAbs, endAbs); return w.dayWord + ', ' + w.time; };

  /* место встречи: стол пространства или «по месту»/зона */
  M.placeOf = function (m) {
    if (!m) { return ''; }
    if (m.mode === 'table') {
      var name = M.spaceName(m.spaceId || '');
      return name + (m.tableNo != null ? ' · стол ' + m.tableNo : '');
    }
    if (m.zone) { return M.zoneName(m.zone); }
    return 'по месту';
  };
  M.placeShort = function (m) { return M.placeOf(m); };

  var ST_RU = {
    sent: 'отправлена', opened: 'открыта', accepted: 'принята', declined: 'отклонена', expired: 'срок истёк',
    cancelled: 'отменена', scheduled: 'запланирована', held: 'состоялась', noshow: 'не состоялась'
  };
  var ST_CLS = {
    sent: 'wait', opened: 'wait', accepted: '', declined: 'wait', expired: 'wait', cancelled: 'wait',
    scheduled: '', held: 'ok', noshow: 'wait'
  };
  M.statusOf = function (kind, state) { return ST_RU[state] || state; };
  M.statusCls = function (kind, state) { return ST_CLS[state] || ''; };

  var SRC_RU = {
    catalog: 'каталог', profile: 'карточка', match: 'подбор', buyer: 'Hosted Buyer', coffee: 'Предметный кофе',
    intro: 'знакомство', request: 'заявка', suggestion: 'подсказка', scan: 'скан', free_now: '«Свободен сейчас»', counter: 'встречное время'
  };
  M.srcText = function (s) { return SRC_RU[s] || s || 'по заявке'; };

  /* заявки: 'in' — входящие ко мне, 'out' — мои исходящие; свежие сверху по первому окну */
  M.requests = function (dir) {
    var out = [], s = st();
    s.requests.forEach(function (r) {
      var mine = dir === 'out' ? r.from === 'me' : r.to === 'me';
      if (!mine) { return; }
      var first = r.windows[0];
      out.push({
        r: r, id: r.id, other: M.otherOf(r),
        when: first ? M.whenOf(first.start, first.end) : null,
        windows: r.windows.length,
        open: M.isOpen(r), live: M.isLive(r),
        state: r.state, status: M.statusOf('request', r.state),
        respondBy: r.respondBy, overdue: M.isOpen(r) && now() > r.respondBy,
        meeting: M.meetingByRequest(r)
      });
    });
    out.sort(function (a, b) { return (a.when ? a.when.startAbs : 0) - (b.when ? b.when.startAbs : 0); });
    return out;
  };
  M.requestsIn = function () { return M.requests('in'); };
  M.requestsOut = function () { return M.requests('out'); };
  M.inboxNew = function () { return M.requests('in').filter(function (x) { return x.live; }).length; };
  M.pendingOut = function () {
    var n = 0, mx = L().params.get('meet.outbound_pending_max');
    st().requests.forEach(function (r) { if (r.from === 'me' && M.isLive(r)) { n++; } });
    return { count: n, max: mx, full: n >= mx };
  };

  /* встречи со мной (person-встречи из meet.js); не-person брони (стенд, ментор) — в PPL.store.meets */
  M.meetings = function () {
    var out = [], s = st();
    s.meetings.forEach(function (m) {
      if (m.parties.indexOf('me') < 0) { return; }
      if (m.gatherId && !(F.flag && F.flag('gather_table'))) { return; }   /* встречи-столы — пилот за флагом: без флага их нет в списках */
      var other = null;
      m.parties.forEach(function (p) { if (p !== 'me') { other = p; } });
      var gt = m.gatherId ? ((s.gatherAll || s.gathers || []).filter(function (x) { return x.id === m.gatherId; })[0] || null) : null;
      out.push({
        m: m, id: m.id, other: other, gather: gt,
        whoName: gt ? ('Стол: ' + (F.GATHER ? F.GATHER.taskName(gt.task) : gt.task) + ' · ' + m.parties.length + ' ' + (window.Demo && window.Demo.plural ? window.Demo.plural(m.parties.length, ['участник', 'участника', 'участников']) : 'участников')) : M.personName(other),
        when: M.whenOf(m.start, m.end), place: M.placeOf(m), mode: m.mode,
        state: m.state, status: M.statusOf('meeting', m.state), statusCls: M.statusCls('meeting', m.state),
        tableNo: m.tableNo, zone: m.zone, slotId: m.slotId,
        outcomes: m.outcomes || {}, hasMyOutcome: !!(m.outcomes && m.outcomes.me),
        marks: m.marks || {}, absent: m.absent || [], lateUsed: !!m.lateUsed
      });
    });
    out.sort(function (a, b) { return a.when.startAbs - b.when.startAbs; });
    return out;
  };
  M.upcoming = function () { return M.meetings().filter(function (x) { return x.state === 'scheduled' || x.state === 'held'; }); };
  M.heldPending = function () { return M.meetings().filter(function (x) { return x.state === 'held' && !x.hasMyOutcome; }); };

  /* не-person встречи старого хранилища (стенд экспонента mt2, ментор mt3) — читаются как есть */
  M.legacyMeetings = function () {
    var out = [];
    ((PPL().store && PPL().store.meets) || []).forEach(function (m) {
      var w = m.who || {};
      if (w.type === 'person') { return; }   /* person-встречи живут в meet.js */
      out.push(m);
    });
    return out;
  };

  /* ================= знакомства (intro) ================= */
  M.intros = function (dir) {
    var box = IT().box(st(), 'me');
    return (dir === 'out' ? box.out : box.in).map(function (i) {
      var other = i.from === 'me' ? i.to : i.from;
      return {
        i: i, id: i.id, other: other, whoName: M.personName(other),
        state: i.state, status: { sent: 'отправлено', read: 'прочитано', replied: 'есть ответ', declined: 'отклонено' }[i.state] || i.state,
        createdAt: i.createdAt, reply: i.reply
      };
    });
  };
  M.introsIn = function () { return M.intros('in'); };
  M.introsOut = function () { return M.intros('out'); };
  M.introById = function (id) { var r = null; st().intros.forEach(function (x) { if (x.id === id) { r = x; } }); return r; };
  M.introNew = function () { return M.intros('in').filter(function (x) { return x.state === 'sent' || x.state === 'read'; }).length; };

  /* ================= занятость и подсказка окон ================= */
  /* внешняя занятость для suggest/busyOf: подтверждённые пункты «Мой путь» (accepted/booked/done) для «me»;
     у других участников внешняя занятость вне встреч не моделируется (их встречи считает meetingBusy) */
  var FIRM = { accepted: 1, booked: 1, done: 1 };
  M.busyOf = function (personId) {
    if (personId !== 'me') { return []; }
    var out = [];
    (F.PATH_ITEMS || []).forEach(function (it) {
      if (!it || !it.day || !it.time || !FIRM[it.status] || it.type === 'task') { return; }
      var from = T().abs(it.day, it.time), to = from + (it.dur || 30);
      out.push({ from: from, to: to, hall: it.hall || null });
    });
    return out;
  };
  M.suggestOpts = function (extra) {
    var o = { now: now(), busyOf: M.busyOf, travelMin: M.travelMin };
    if (extra) { for (var k in extra) { o[k] = extra[k]; } }
    return o;
  };
  /* suggest(toId, {urgency?, placeMode?, count?, spaceId?, horizonDays?}) → { windows, onSite, reason } */
  M.suggest = function (toId, opts) { return MT().suggest(st(), 'me', toId, M.suggestOpts(opts)); };
  M.suggestWindows = function (toId, opts) { return M.suggest(toId, opts).windows; };

  /* свободное окно «по месту»/столом в абсолютных минутах → подпись */
  M.windowLabel = function (w0) {
    if (!w0) { return ''; }
    var t = M.whenText(w0.start, w0.end);
    if (w0.mode === 'table') { return t + ' · ' + M.spaceName(w0.spaceId || '') + (w0.tableNo != null ? ', стол ' + w0.tableNo : ''); }
    return t + ' · по месту';
  };

  /* ================= «Свободен сейчас» ================= */
  M.freeNowMine = function () { return MT().freeNow.get(st(), 'me', now()); }
  M.freeNowSet = function (minutes, zone) {
    return MT().freeNow.set(st(), 'me', { minutes: minutes, zone: zone, now: now() });
  };
  M.freeNowClear = function () { return MT().freeNow.clear(st(), 'me', now()); }
  /* «Свободны рядом»: включившие в моей зоне или с переездом до 5 минут, круг — D.circle.predicate(все id) → fn(id) */
  M.freeNowNear = function (zone, circleOk) {
    var D = window.Demo, ok = circleOk;
    if (!ok && D && D.circle && D.circle.predicate) { ok = D.circle.predicate(Object.keys(st().people || {})); }
    if (!ok) { ok = function () { return true; }; }
    return MT().freeNow.near(st(), 'me', { now: now(), zone: zone, zoneTravelMin: M.zoneTravelMin, circleOk: ok });
  };
  M.freeNowList = function (ids) {
    var out = [];
    (ids || []).forEach(function (id) {
      var f = st().freeNow[id];
      if (f) { out.push({ id: id, whoName: M.personName(id), zone: f.zone, zoneName: M.zoneName(f.zone), leftMin: Math.max(0, Math.round((f.until - now()) / 60)) }); }
    });
    return out;
  };

  /* ================= действия (обёртки над модулем, now и by подставлены) ================= */
  /* пункт «Мой путь», связанный со встречей/заявкой meet.js — перенос прежнего syncPath из G.js:
     ищем person/buyer по id второго участника и дню; отмена снимает пункт (pathRemove),
     принятие/встречное время переводит его на новое время. */
  function pathItemFor(otherId, day) {
    if (!otherId || !day || !F.pathFindAny) { return null; }
    var p = F.person && F.person(otherId);
    var types = (p && p.hb) ? ['buyer', 'person'] : ['person', 'buyer'];
    for (var i = 0; i < types.length; i++) {
      var it = F.pathFindAny(types[i], otherId, day);
      if (it) { return it; }
    }
    return null;
  }
  function syncPathDrop(otherId, day) {
    var it = pathItemFor(otherId, day);
    if (it && F.pathRemove) { F.pathRemove(it.id); }
  }
  function syncPathMove(otherId, startAbs) {
    if (startAbs == null) { return; }
    var d = meta(startAbs);
    var it = pathItemFor(otherId, d.day);
    if (it) { it.time = d.time; }
  }
  function requestDay(r) { return r && r.windows && r.windows.length ? meta(r.windows[0].start).day : null; }
  function meetingOther(m) {
    if (!m) { return null; }
    var o = null;
    (m.parties || []).forEach(function (p) { if (p !== 'me') { o = p; } });
    return o;
  }
  M.sendRequest = function (spec) {
    spec = spec || {};
    spec.from = 'me'; spec.now = spec.now || now();
    var r = MT().createRequest(st(), spec);
    if (r.ok) { try { F.track && F.track('meet_request_sent', { source: spec.source, urgency: r.request.urgency }); } catch (e) {} }
    return r;
  };
  M.openRequest = function (id) { return MT().open(st(), id, now(), { by: 'me' }); };
  M.acceptRequest = function (id, opts) {
    opts = opts || {};
    opts.by = 'me'; opts.now = opts.now || now(); opts.busyOf = M.busyOf;
    var r = MT().accept(st(), id, opts);
    if (r.ok && r.meeting) { syncPathMove(meetingOther(r.meeting), r.meeting.start); }
    if (r.ok) { try { F.track && F.track('meet_accepted', { meetingId: r.meeting.id }); } catch (e) {} }
    return r;
  };
  M.declineRequest = function (id, code) {
    var r = MT().decline(st(), id, { by: 'me', code: code || 'no_time', now: now() });
    if (r.ok) { try { F.track && F.track('meet_declined', { code: code || 'no_time' }); } catch (e) {} }
    return r;
  };
  M.counterRequest = function (id, windows, reason) {
    var rq = M.findRequest(id);
    var r = MT().counter(st(), id, { by: 'me', windows: windows, reason: reason, now: now() });
    /* связанный пункт пути переводим на первое встречное окно — окончательное время встанет при принятии */
    if (r.ok && rq && windows && windows.length) { syncPathMove(M.otherOf(rq), windows[0].start); }
    if (r.ok) { try { F.track && F.track('meet_counter', {}); } catch (e) {} }
    return r;
  };
  M.cancelRequest = function (id) {
    var rq = M.findRequest(id);
    var r = MT().cancel(st(), id, 'me', 'other', now());
    if (r.ok && rq) {
      syncPathDrop(M.otherOf(rq), requestDay(rq));
      /* как в legacy-ветке G.js: после отзыва кофе-заявки человек снова доступен для «Пригласить» */
      try { var ps = FIX.PPL && FIX.PPL.store; if (ps && ps.invited) { delete ps.invited[M.otherOf(rq)]; } } catch (e) {}
    }
    if (r.ok) { try { F.track && F.track('meet_cancelled', { kind: 'request' }); } catch (e) {} }
    return r;
  };
  M.cancelMeeting = function (id, code) {
    var m = M.findMeeting(id);
    var r = MT().cancel(st(), id, 'me', code || 'other', now());
    if (r.ok && m) { syncPathDrop(meetingOther(m), meta(m.start).day); }
    if (r.ok) { try { F.track && F.track('meet_cancelled', { kind: 'meeting' }); } catch (e) {} }
    return r;
  };
  /* знакомство */
  M.sendIntro = function (spec) {
    spec = spec || {};
    spec.from = 'me'; spec.now = spec.now || now();
    var r = IT().send(st(), spec);
    if (r.ok) { try { F.track && F.track('intro_sent', { context: spec.context && spec.context.kind }); } catch (e) {} }
    return r;
  };
  M.readIntro = function (id) { return IT().read(st(), id, { by: 'me', now: now() }); };
  M.replyIntro = function (id, text) {
    var r = IT().reply(st(), id, { by: 'me', text: text, now: now() });
    if (r.ok) { try { F.track && F.track('intro_replied', {}); } catch (e) {} }
    return r;
  };
  M.declineIntro = function (id) {
    var r = IT().decline(st(), id, { by: 'me', now: now() });
    if (r.ok) { try { F.track && F.track('intro_declined', {}); } catch (e) {} }
    return r;
  };
  /* встреча на месте */
  M.markPresent = function (id) { return MT().markPresent(st(), id, 'me', now()); };
  M.lateMeeting = function (id) {
    var r = MT().late(st(), id, now(), { by: 'me' });
    if (r.ok) { try { F.track && F.track('meet_late', {}); } catch (e) {} }
    return r;
  };
  M.outcomeMeeting = function (id, verdict, nextStepKind) {
    var r = MT().outcome(st(), id, 'me', { verdict: verdict, nextStepKind: nextStepKind || 'none', now: now() });
    if (r.ok) { try { F.track && F.track('meet_outcome', { verdict: verdict }); } catch (e) {} }
    if (r.ok && F.POINTS) { try { F.POINTS.meeting(id); } catch (e) { /* пилот баллов не должен ломать итог встречи */ } }
    return r;
  };
  /* кофе «по месту» (срочность «Сейчас», ответ 10 минут) */
  M.coffee = function (toId, opts) {
    opts = opts || {};
    var r = MT().coffee(st(), 'me', toId, { now: now(), reason: opts.reason, zone: opts.zone, source: opts.source });
    if (r.ok) { try { F.track && F.track('coffee_sent', {}); } catch (e) {} }
    return r;
  };
  /* проверки перед отправкой (для экранов: причина отказа по коду) */
  M.checkRequest = function (toId) { return MT().contactCheck(st(), 'me', toId, now(), { outbound: true, kind: 'request' }); }
  M.checkIntro = function (toId) { return MT().contactCheck(st(), 'me', toId, now(), { outbound: false, kind: 'intro' }); }
  M.reasonHint = function (toId) {
    var me = L().profileOf ? L().profileOf('me') : null, them = L().profileOf ? L().profileOf(toId) : null;
    try { return MT().reasonHint(me, them, { labels: MT().fromFixtures.labels() }); } catch (e) { return { text: '', empty: true }; }
  };
  /* воронка для консоли: все заявки демо */
  M.funnel = function (opts) { return MT().funnel(st(), opts || {}); }
  /* тик планировщика по демо-часам (идемпотентно) */
  M.tick = function () { try { F.S4 && F.S4.tick && F.S4.tick(); } catch (e) {} }
})();
