/* Пилоты волны 5 (D-68, D-81): «Баллы» за флагом points_pilot — обёртки над FIX.logic.points, хуки событий, сид рейтинга, мерч-шоп, лог защиты.
   Правила: tz/dev/DEV_05_BUSINESS_RULES.md, раздел 10; tz/TZ_05_REWORK_V4.md, RW-PTS-01…05, RW-LEG-07; qa/v4/W5_BRIEF.md.
   Главное правило: при выключенном флаге обёртки ничего не делают и ничего не пишут (ни журнал, ни лог, ни сид); интерфейс участника без флага не знает слов
   «Баллы», «Рейтинг активности», «Мерч». Журнал — FIX.S4.ledger (только дописывается), лог защиты от накруток — FIX.S4.pointsLog. Значения баллов и пределов
   читаются из FIX.logic.params (points.rules, points.day_cap, points.insight_saves_min) — меняются в консоли P17. Баллы не имеют денежной стоимости и не переводятся. */
(function () {
  'use strict';
  var F = window.FIX, L = F.logic;
  function S4() { return F.S4; }
  function P() { return L.points; }
  function now() { return L.time.now(); }
  function on() { return !!(F.flag && F.flag('points_pilot')); }

  /* ---------- данные пилота (демо) ---------- */

  /* мерч-шоп: шесть позиций с ценой в баллах и остатком на площадке */
  var SHOP = [
    { id: 'merch01', name: 'Блокнот «Атланты Сити»', price: 60, stock: 40 },
    { id: 'merch02', name: 'Термокружка', price: 120, stock: 25 },
    { id: 'merch03', name: 'Футболка фестиваля', price: 200, stock: 18 },
    { id: 'merch04', name: 'Худи «Зима 2027»', price: 350, stock: 8 },
    { id: 'merch05', name: 'Шопер с логотипом', price: 90, stock: 30 },
    { id: 'merch06', name: 'Набор значков', price: 40, stock: 60 }
  ];
  /* согласие на участие в рейтинге (RW-LEG-07): у демо-людей — отдельный список; у владельца демо ME.ratingConsent (по умолчанию нет) */
  var RATING_CONSENT = ['p01', 'p02', 'p05', 'p06', 'p08', 'p10', 'p12', 'p14', 'p19', 'p20', 'p23', 'p24'];
  /* дети и команда организатора в рейтинг не попадают, даже если у них есть начисления */
  var RATING_EXCLUDED = ['org01', 'kid01'];
  /* стартовые начисления демо-людей до «сейчас» (26.02 и 25.02): вид, число; суточные пределы не превышены; у p03 нет согласия, у org01 и kid01 исключены */
  var SEED = {
    p05: [['26.02', 'meeting_useful', 3], ['26.02', 'request_helped', 2], ['26.02', 'qr_checkin', 4], ['25.02', 'session_rated', 3]],
    p12: [['26.02', 'meeting_useful', 3], ['26.02', 'request_helped', 1], ['25.02', 'qr_checkin', 5]],
    p01: [['26.02', 'meeting_useful', 2], ['26.02', 'request_helped', 2]],
    p08: [['26.02', 'meeting_useful', 2], ['26.02', 'session_rated', 4], ['26.02', 'qr_checkin', 3]],
    p20: [['26.02', 'meeting_useful', 1], ['26.02', 'request_helped', 2], ['26.02', 'qr_checkin', 5]],
    p23: [['26.02', 'meeting_useful', 2]],
    p14: [['26.02', 'request_helped', 2], ['26.02', 'session_rated', 3]],
    p19: [['26.02', 'meeting_useful', 1], ['26.02', 'qr_checkin', 4]],
    p02: [['26.02', 'session_rated', 5], ['26.02', 'qr_checkin', 3]],
    p06: [['26.02', 'qr_checkin', 6]],
    p10: [['26.02', 'qr_checkin', 3]],
    p24: [['26.02', 'qr_checkin', 2]],
    p03: [['26.02', 'meeting_useful', 2]],
    org01: [['26.02', 'meeting_useful', 3]],
    kid01: [['26.02', 'request_helped', 2]]
  };
  var SEED_CTX = {
    meeting_useful: function (p, i) { return { meetingId: 'seed-m-' + p + '-' + i, partnerId: 'seedp-' + p + '-' + i, bothUseful: true }; },
    request_helped: function (p, i) { return { postId: 'seed-r-' + p + '-' + i, authorId: 'seeda-' + p + '-' + i }; },
    session_rated: function (p, i) { return { sessionId: 'seed-s-' + p + '-' + i }; },
    qr_checkin: function (p, i) { return { objectId: 'seed-o-' + p + '-' + i }; }
  };

  function log(entry) { var s = S4(); s.pointsLog = s.pointsLog || []; s.pointsLog.unshift(entry); if (s.pointsLog.length > 60) { s.pointsLog.length = 60; } }

  /* стартовые начисления: только при включённом флаге и один раз за журнал; без флага журнал пуст */
  function seed() {
    var s = S4();
    if (!on() || !s || s.pointsSeeded || !P()) { return; }
    s.pointsSeeded = true;
    Object.keys(SEED).forEach(function (pid) {
      SEED[pid].forEach(function (row) {
        for (var i = 1; i <= row[2]; i++) {
          var ctx = SEED_CTX[row[1]](pid, i);
          ctx.personId = pid; ctx.now = L.time.abs(row[0], '12:00') + i; ctx.idemKey = 'seed:' + pid + ':' + row[1] + ':' + row[0] + ':' + i;
          P().award(s.ledger, row[1], ctx);
        }
      });
    });
  }

  /* ---------- начисление и защита ---------- */

  /* award(kind, ctx): без флага → null и ничего не пишется; нулевые исходы (защита, пределы) уходят в лог защиты консоли */
  function award(kind, ctx) {
    if (!on()) { return null; }
    seed();
    var c = Object.assign({ personId: 'me', now: now() }, ctx || {});
    var r = P().award(S4().ledger, kind, c);
    if (r && r.ok && !(r.pts > 0)) { log({ at: c.now, kind: kind, personId: c.personId, reason: r.reason || 'capped', capped: !!r.capped }); }
    if (r && !r.ok) { log({ at: c.now, kind: kind, personId: c.personId, reason: r.code || 'failed', capped: false }); }
    return r;
  }
  /* встреча с отметкой «полезно» у обеих сторон: баллы каждому; вызывается после итога владельца демо и после итога собеседника */
  function meeting(meetingId) {
    if (!on()) { return null; }
    var st = S4().meet, m = (st.meetings || []).filter(function (x) { return x.id === meetingId; })[0];
    if (!m || m.state !== 'held' || m.parties.length !== 2) { return null; }
    seed();
    var both = m.parties.every(function (p) { return m.outcomes[p] && m.outcomes[p].verdict === 'useful'; });
    var res = P().awardMeeting(S4().ledger, { meetingId: m.id, a: m.parties[0], b: m.parties[1], bothUseful: both, now: now() });
    (res.results || []).forEach(function (r, i) {
      if (r && r.ok && !(r.pts > 0)) { log({ at: now(), kind: 'meeting_useful', personId: m.parties[i], reason: r.reason || 'capped', capped: !!r.capped }); }
    });
    return res;
  }
  /* «Помогло» у автора запроса: баллы откликнувшимся (по записи — один раз на человека) */
  function helped(postId) {
    if (!on()) { return null; }
    var p = F.post(postId), list = (S4().feed.responses[postId] || []);
    if (!p || p.reqState !== 'helped') { return null; }
    return list.map(function (x) { return award('request_helped', { personId: x.by, postId: postId, authorId: p.authorId }); });
  }
  /* инсайт сохранили не меньше points.insight_saves_min разных людей: баллы автору (одно начисление за запись) */
  function saved(postId) {
    if (!on()) { return null; }
    var p = F.post(postId), savers = (S4().feed.saves[postId] || []).map(function (id) { return { id: id }; });
    if (!p || p.type !== 'insight' || p.authorKind === 'company') { return null; }
    return award('insight_saved', { personId: p.authorId, postId: postId, savers: savers, params: L.params });
  }
  function rated(sessionId) { return award('session_rated', { sessionId: sessionId }); }
  function checkin(personId, objectId) { return award('qr_checkin', { personId: personId, objectId: objectId }); }

  /* ---------- чтение ---------- */

  function consentIds() { return RATING_CONSENT.concat(F.ME && F.ME.ratingConsent ? ['me'] : []); }
  function boardOpts() { return { consent: consentIds(), excluded: RATING_EXCLUDED }; }
  function balance(id) { return P().balance(S4().ledger, id || 'me'); }
  function board(n, viewer) { seed(); var o = boardOpts(); if (viewer) { o.viewer = viewer; } return P().leaderboard(S4().ledger, o, n || 10); }
  function rank() { seed(); return P().rankOf(S4().ledger, 'me', boardOpts()); }
  function history(id, limit) { return P().history(S4().ledger, id || 'me', { limit: limit || 12 }); }
  function day() { return P().dayStatus(S4().ledger, 'me', now(), L.params); }
  function describe() { return P().describe(L.params); }
  function nameOf(id) { if (id === 'me') { return F.ME.name + ' (вы)'; } var p = F.person(id); return p ? p.name : (id === 'org01' ? 'Команда организатора' : (id === 'kid01' ? 'Участник детской программы' : id)); }

  /* согласие на участие в рейтинге: отдельная запись в журнале согласий (RW-LEG-07) */
  function setConsent(yes) {
    F.ME.ratingConsent = !!yes;
    var PS = F.PS;
    if (PS && PS.consentLog) { PS.consentLog.unshift({ time: PS.stamp ? PS.stamp() : '', title: 'Участие в рейтинге активности', to: yes ? 'дано' : 'отозвано', ver: 'пилот, текст на утверждении юриста' }); }
    return F.ME.ratingConsent;
  }

  /* покупка в мерч-шопе: баллы тратятся, остаток на площадке уменьшается, выдача по QR (voucher) */
  function buy(itemId) {
    if (!on()) { return null; }
    var it = SHOP.filter(function (x) { return x.id === itemId; })[0];
    if (!it) { return { ok: false, code: 'not_found' }; }
    if (it.stock <= 0) { return { ok: false, code: 'sold_out' }; }
    seed();
    var s = S4(); s.pointsBuys = (s.pointsBuys || 0) + 1;
    var r = P().redeem(s.ledger, 'me', { id: it.id, price: it.price, now: now(), idemKey: 'buy:' + it.id + ':' + s.pointsBuys });
    if (r && r.ok) { it.stock -= 1; }
    return r;
  }

  /* значок баланса в шапке «Мой путь»: только при флаге; ведёт в «Как начисляются баллы» */
  function badge() {
    if (!on()) { return ''; }
    var n = balance(), D = window.Demo;
    var w = D && D.plural ? D.plural(n, ['балл', 'балла', 'баллов']) : 'баллов';
    return '<button class="pts-badge" data-go="Q1" aria-label="Баллы: ' + n + '"><b>' + n + '</b><span>' + w + '</span></button>';
  }

  /* ================= «Собрать стол» (D-81, флаг gather_table) ================= */
  /* Обёртки над FIX.logic.gather и состоянием FIX.S4.meet.gathers: подсказка окон по занятости всей группы, создание, ответ приглашённого, отмена, перенос,
     запись в «Мой путь» при брони, стартовое приглашение от демо-человека. Без флага ничего не делают и ничего не пишут (логика возвращает forbidden). */
  function gOn() { return !!(F.flag && F.flag('gather_table')); }
  function gst() { return S4().meet; }
  function gcore() { return L.meet.core; }
  function taskName(id) { var e = F.dict && F.dict.get ? F.dict.get('TASKS', id) : null; return e ? e.name : String(id); }
  function zoneName(id) { var sp = (gst().spaces || []).filter(function (x) { return x.id === id; })[0]; return sp ? sp.name : String(id); }
  function gfind(id) { return (gst().gathers || []).filter(function (g) { return g.id === id; })[0] || null; }
  function gmine() {
    return (gst().gathers || []).filter(function (g) { return g.initiatorId === 'me' || g.invitees.indexOf('me') >= 0; }).sort(function (a, b) { return b.createdAt - a.createdAt; });
  }
  function personName(id) { return id === 'me' ? F.ME.name : (F.person && F.person(id) ? F.person(id).name : String(id)); }
  function gmax() { return Number(L.params.get('gather.max_invitees')); }
  /* кто сейчас свободен рядом (видимые «Свободны рядом») */
  function gfree() {
    var st = gst(), t = now();
    return Object.keys(st.freeNow || {}).filter(function (id) { var f = st.freeNow[id]; return id !== 'me' && f && f.until > t && f.visible !== false; });
  }
  /* кого можно пригласить: принимают заявки, не заблокированы, проходят «Круг»; свободные рядом идут первыми */
  function gcands() {
    var ids = (F.PEOPLE || []).map(function (p) { return p.id; }), me = L.profileOf('me'), blocked = (me && me.blocked) || [];
    ids = ids.filter(function (id) { var pr = L.profileOf(id); return pr && pr.acceptsRequests !== false && blocked.indexOf(id) < 0; });
    var ok = window.Demo && window.Demo.circle ? window.Demo.circle.predicate(ids) : function () { return true; };
    ids = ids.filter(ok);
    var free = gfree();
    return free.filter(function (x) { return ids.indexOf(x) >= 0; }).concat(ids.filter(function (x) { return free.indexOf(x) < 0; }));
  }

  /* подсказка окон: до трёх свободных окон стола в зоне, когда свободны все (владелец демо, инициатор и приглашённые): нет пересекающихся встреч и
     занятых пунктов «Мой путь»; не раньше чем через gather.book_before_min + 5 минут (иначе нет времени на ответы) */
  function windowsFor(invitees, zone, initiator) {
    var st = gst(), c = gcore(), t = now(), before = Number(L.params.get('gather.book_before_min'));
    var members = [initiator || 'me'].concat(invitees || []).filter(function (x, i, a) { return a.indexOf(x) === i; });
    var busy = {};
    members.forEach(function (id) { try { busy[id] = F.MEET4.busyOf(id) || []; } catch (e) { busy[id] = []; } });
    var slots = st.slots.filter(function (s) { return s.spaceId === zone && s.state === 'free' && s.start > t + before + 5; }).sort(function (a, b) { return a.start - b.start; });
    var out = [];
    for (var i = 0; i < slots.length && out.length < 3; i++) {
      var s = slots[i];
      if (out.length && s.start - out[out.length - 1].start < 60) { continue; }
      if (c.overlapOf(st, members, s.start, s.end)) { continue; }
      var hit = members.some(function (id) { return busy[id].some(function (b) { return s.start < b.to && b.from < s.end; }); });
      if (!hit) { out.push({ start: s.start, end: s.end }); }
    }
    return out;
  }

  /* запись брони в «Мой путь»: пункт «Стол: тема» (тип person у другого участника группы: так его рисуют все экраны пути); при отмене пункт снимается */
  function gpath(g) {
    if (!g || !F.pathAdd) { return; }
    var s = S4(); s.gatherPath = s.gatherPath || {};
    var inGroup = g.members && g.members.indexOf('me') >= 0;
    if (g.state === 'booked' && inGroup && !s.gatherPath[g.id]) {
      var ref = g.initiatorId !== 'me' ? g.initiatorId : (g.members.filter(function (x) { return x !== 'me'; })[0] || null);
      var p = L.time.parse(g.start), m = (gst().meetings || []).filter(function (x) { return x.id === g.meetingId; })[0];
      var it = ref ? F.pathAdd('person', ref, { day: p.day, time: p.time, dur: g.end - g.start, title: 'Стол: ' + taskName(g.task),
        place: zoneName(g.zone) + (m && m.tableNo ? ', стол ' + m.tableNo : '') }) : null;
      if (it) { s.gatherPath[g.id] = it.id; }
    } else if ((g.state === 'cancelled' || g.state === 'expired') && s.gatherPath[g.id]) {
      if (F.pathRemove) { F.pathRemove(s.gatherPath[g.id]); }
      delete s.gatherPath[g.id];
    }
  }
  /* синхронизация пунктов пути со столами; при выключенном флаге пункты столов снимаются (рубильник пилота), при включении возвращаются */
  function gsync() {
    var st = S4(); st.gatherPath = st.gatherPath || {};
    if (!gOn()) {
      Object.keys(st.gatherPath).forEach(function (gid) { if (F.pathRemove) { F.pathRemove(st.gatherPath[gid]); } delete st.gatherPath[gid]; });
      return;
    }
    gmine().forEach(gpath);
  }

  /* стартовое приглашение от демо-человека: владелец демо видит карточку стола с кнопками «Принять» и «Отказаться» (один раз, только при флаге) */
  function gseed() {
    var s = S4();
    if (!gOn() || !s || s.gatherSeeded) { return; }
    s.gatherSeeded = true;
    var inv = ['me', 'p12', 'p20'], w = windowsFor(inv, 'ms-network', 'p05');
    if (!w.length) { return; }
    var task = (F.dict.get('TASKS', 'partners') ? 'partners' : ((F.dict.list('TASKS')[0] || {}).id));
    var r = L.gather.create(gst(), { initiatorId: 'p05', task: task, zone: 'ms-network', windows: w.slice(0, 2), invitees: inv, now: now() });
    if (r && r.ok) { L.gather.respond(gst(), r.gather.id, 'p12', true, now()); }
  }

  function gcreate(spec) {
    if (!gOn()) { return null; }
    gseed();
    var r = L.gather.create(gst(), { initiatorId: 'me', task: spec.task, zone: spec.zone, windows: spec.windows, invitees: spec.invitees, now: now() });
    if (r && r.ok && F.track) { try { F.track('meeting_requested', { urgency: 'advance', source: 'request', place_mode: 'table', windows: Math.min(3, Math.max(1, spec.windows.length)) }); } catch (e) { /* событие не критично */ } }
    return r;
  }
  function grespond(id, yes) {
    if (!gOn()) { return null; }
    var r = L.gather.respond(gst(), id, 'me', !!yes, now());
    if (r && r.ok) { gsync(); }
    return r;
  }
  function gcancel(id) {
    if (!gOn()) { return null; }
    var r = L.gather.cancel(gst(), id, 'me', 'other', now());
    if (r && r.ok) { gsync(); }
    return r;
  }
  function gresched(id) {
    if (!gOn()) { return null; }
    var g = gfind(id);
    if (!g) { return { ok: false, code: 'not_found' }; }
    var w = windowsFor(g.invitees, g.zone, g.initiatorId).filter(function (x) { return x.start !== g.start; });
    if (!w.length) { return { ok: false, code: 'table_unavailable', alternatives: [] }; }
    var r = L.gather.reschedule(gst(), id, { by: 'me', windows: w, now: now() });
    if (r && r.ok) { var s = S4(); if (s.gatherPath && s.gatherPath[id]) { if (F.pathRemove) { F.pathRemove(s.gatherPath[id]); } delete s.gatherPath[id]; } gpath(gfind(id)); }
    return r;
  }
  function gtick() {
    if (!gOn()) { return null; }
    var r = L.gather.tick(gst(), now());
    gsync();
    return r;
  }
  /* строки «Мои встречи» (G1): незабронированные и несостоявшиеся столы; забронированные приходят как обычные встречи с ссылкой на карточку стола */
  function gRows(fn) {
    if (!gOn()) { return []; }
    gseed();
    return gmine().filter(function (g) { return g.state !== 'booked'; }).map(function (g) { return fn(g); });
  }
  var G_STATE = { open: 'ждём ответы', booked: 'стол забронирован', expired: 'не состоялся', cancelled: 'отменён' };
  function button(arg, label) {
    if (!gOn()) { return ''; }
    return '<button class="btn btn-secondary btn-block gt-btn" data-go="Q4' + (arg ? '/' + arg : '') + '">' + (label || 'Собрать стол') + '</button>';
  }

  F.GATHER = {
    on: gOn, seed: gseed, find: gfind, mine: gmine, windowsFor: windowsFor, create: gcreate, respond: grespond, cancel: gcancel, reschedule: gresched,
    tick: gtick, sync: gsync, taskName: taskName, zoneName: zoneName, personName: personName, rows: gRows, button: button, STATE: G_STATE,
    maxInvitees: gmax, freeNow: gfree, candidates: gcands,
    windowStart: function (g) { return g && g.windows && g.windows[0] ? g.windows[0].start : 0; },
    events: function () { return (gst().events || []).filter(function (e) { return /^table\./.test(e.name || e.type || ''); }); }
  };

  F.POINTS = {
    on: on, seed: seed, award: award, meeting: meeting, helped: helped, saved: saved, rated: rated, checkin: checkin,
    consentIds: consentIds, balance: balance, board: board, rank: rank, history: history, day: day, describe: describe, nameOf: nameOf,
    setConsent: setConsent, buy: buy, badge: badge, SHOP: SHOP, EXCLUDED: RATING_EXCLUDED, SEED: SEED,
    log: function () { return (S4().pointsLog || []).slice(); }
  };
})();
