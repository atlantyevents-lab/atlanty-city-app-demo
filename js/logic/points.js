/* Баллы и рейтинг активности v4 (пилот, флаг points_pilot, выключен): журнал начислений, пределы, защита от накруток, рейтинг, трата в мерч-шопе.
   Правила: tz/dev/DEV_05_BUSINESS_RULES.md, раздел 10; tz/TZ_05_REWORK_V4.md, RW-PTS-01…05, RW-LEG-07; решение D-68.
   Контракт сигнатур: qa/v4/LOGIC_API.md, раздел 4. Чистый модуль: без DOM, localStorage, Math.random и Date; «сейчас» всегда параметр now
   (абсолютные минуты от 25.02 00:00, FIX.logic.time). Значения баллов и пределов не зашиты: читаются из FIX.logic.params
   (points.rules, points.day_cap) или из ctx.params. Флаг читается из FIX.logic.flags либо из ctx.flags (объект с методом get).

   Журнал ledger = { v, seq, clock, entries, idem }; entries только дописываются: { id, seq, at, day, personId, kind, delta, source, idemKey, pair?, partnerId?, voucher? }
   (событие, источник, дельта, ключ идемпотентности, как в DEV-05, раздел 10). Баланс — агрегат по entries, отдельного хранимого остатка нет.

   Результат award: { ok: true, pts, capped } в трёх видах:
     • начислено: pts больше 0 (и entry), capped истинно, если пределы урезали сумму;
     • ничего не начислено по пределу: pts = 0, capped = true, reason 'kind_cap' (предел вида) или 'day_cap' (общий предел);
     • ничего не начислено по защите или условию: pts = 0, capped = false, reason (self, same_device, repeat_pair, duplicate_object, not_both_useful, not_enough_savers);
   отказ вызова: { ok: false, code: 'forbidden' } (флаг выключен, в журнал ничего не пишется), 'validation_failed' (нет вида или обязательных полей ctx),
   'conflict' (ключ идемпотентности использован для другого вида или человека). Нулевые исходы в журнал не пишутся.

   Допущения там, где DEV-05 не определяет (каждое продублировано в qa/v4/LOGIC_L3_REPORT.md):
   • Предел суток считается по календарным суткам now (граница 00:00) и по начисленным баллам; трата баллов предел не освобождает.
   • Если до предела осталось меньше, чем даёт событие, начисляется остаток (capped = true): итоговая сумма суток не превышает 120.
   • «Встреча с отметкой полезно у обеих сторон»: вызывающий передаёт ctx.bothUseful = true (итоги встреч ведёт модуль встреч); баллы каждому
     начисляются отдельным вызовом (по одному на человека) либо через awardMeeting. Повторная встреча пары в один день: любая запись этой пары
     за сутки от другой встречи закрывает начисление обеим сторонам.
   • Проверка устройств по тому, что передано в ctx: meeting_useful — deviceId против partnerDeviceId; request_helped — deviceId автора против responderDeviceId
     (строка или список); insight_saved — устройство каждого сохранившего (savers[].deviceId; если не передано, сохранивший считается отдельным устройством)
     и authorDeviceId. Идентификаторы устройств в журнал не записываются.
   • «Инсайт, сохранённый тремя и более»: порог читается из параметра points.insight_saves_min через переданный ctx.params (снимок или реестр, у describe — params);
     если в снимке ключа нет или значение не целое число от 1, порог 3. Ключ в реестр params.js вносит другой исполнитель.
     Засчитываются сохранившие с разными идентификаторами и разными устройствами, без автора и без тех, кто с его устройства; одно начисление за инсайт.
   • Одна запись на объект: session_rated, qr_checkin — по человеку и объекту, request_helped — по человеку и записи, insight_saved — по автору и записи,
     meeting_useful — по человеку и встрече.
   • Рейтинг по начисленным баллам (положительные записи): трата не меняет место. Только согласившиеся (consent) и не исключённые (excluded: дети и команда организатора);
     смотреть его тоже может только согласившийся (необязательный opts.viewer);
     равные баллы разводит время последнего начисления (раньше выше), затем идентификатор.
   • Чтение (balance, history, leaderboard, rankOf, dayStatus, describe) от флага не зависит: при выключенном флаге журнал пуст; скрывает «Баллы» и рейтинг интерфейс.
   • Передачи баллов между людьми и перевода в деньги в модуле нет, и функции для этого не предусмотрены (RW-PTS-04). */
(function () {
  'use strict';
  var FIX = window.FIX = window.FIX || {};
  var L = FIX.logic = FIX.logic || {};

  /* ===================== справочные константы ===================== */

  var KINDS = ['meeting_useful', 'request_helped', 'session_rated', 'qr_checkin', 'insight_saved'];
  var INSIGHT_MIN_SAVES = 3;
  /* какие поля ctx обязательны для вида (кроме personId и now) */
  var REQUIRED = {
    meeting_useful: ['meetingId', 'partnerId'], request_helped: ['postId', 'authorId'], session_rated: ['sessionId'],
    qr_checkin: ['objectId'], insight_saved: ['postId']
  };
  /* подписи для экрана «Как начисляются баллы» (RW-PTS-03) */
  var TITLES = {
    meeting_useful: 'Встреча, которую оба участника отметили «полезно»',
    request_helped: 'Отклик на запрос, который автор отметил «помогло»',
    session_rated: 'Оценка сессии',
    qr_checkin: 'Отметка по QR на сессии или стенде',
    insight_saved: 'Инсайт, который сохранили не меньше {n} участников'
  };
  var PROTECTION = {
    meeting_useful: 'Повторные встречи одной пары в один день баллов не дают',
    request_helped: 'Автор не может отметить собственный отклик с другого аккаунта',
    session_rated: 'Одна оценка на сессию',
    qr_checkin: 'Одна отметка на объект',
    insight_saved: 'Сохранения должны быть от разных людей с разных устройств'
  };
  var NOTES = ['За отправленные заявки и реакции баллы не начисляются.', 'Баллы не имеют денежной стоимости и не переводятся другому участнику.'];

  /* ===================== мелкие помощники ===================== */

  function T() { return L.time; }
  function clone(v) { return v === undefined ? v : JSON.parse(JSON.stringify(v)); }
  function isNum(x) { return typeof x === 'number' && isFinite(x); }
  function present(x) { return x !== undefined && x !== null && x !== ''; }
  function pad(n, w) { var s = String(n); while (s.length < w) { s = '0' + s; } return s; }
  function needNow(now, where) {
    if (!isNum(now)) { throw new TypeError('points.' + where + ': now должен быть числом (минуты от 25.02 00:00)'); }
    return now;
  }
  function pget(params, key) { return (params || L.params).get(key); }
  function popt(params, key, dflt) { try { return (params || L.params).get(key); } catch (e) { return dflt; } }
  function fail(code, extra) {
    var r = { ok: false, code: code };
    if (extra) { Object.keys(extra).forEach(function (k) { r[k] = extra[k]; }); }
    return r;
  }
  function flagOn(ctx) {
    var f = ctx && ctx.flags && typeof ctx.flags.get === 'function' ? ctx.flags : L.flags;
    return !!(f && f.get('points_pilot'));
  }
  function off() { return fail('forbidden', { reason: 'flag_off' }); }
  function checkLedger(l, where) {
    if (!l || typeof l !== 'object' || !Array.isArray(l.entries) || !l.idem) { throw new TypeError('points.' + where + ': нужен журнал points.createLedger'); }
    return l;
  }
  function inSet(set, id) {
    if (!set) { return false; }
    if (typeof set.has === 'function') { return !!set.has(id); }
    return Array.isArray(set) && set.indexOf(id) >= 0;
  }
  /* порог сохранений для награды за инсайт: points.insight_saves_min из переданного params (снимок или реестр); нет ключа или значение не целое от 1 — 3 */
  function minSaves(params) {
    var v = popt(params, 'points.insight_saves_min', INSIGHT_MIN_SAVES);
    return (isNum(v) && v >= 1 && Math.floor(v) === v) ? v : INSIGHT_MIN_SAVES;
  }
  function titleOf(kind, params) {
    return (TITLES[kind] || kind).replace('{n}', String(minSaves(params)));
  }

  /* ===================== журнал ===================== */

  function createLedger() { return { v: 1, seq: 0, clock: 0, entries: [], idem: {} }; }

  function mine(ledger, personId) { return ledger.entries.filter(function (e) { return e.personId === personId; }); }
  function sum(list, test) { return list.reduce(function (s, e) { return test(e) ? s + e.delta : s; }, 0); }
  function balance(ledger, personId) { checkLedger(ledger, 'balance'); return sum(mine(ledger, personId), function () { return true; }); }
  function earned(ledger, personId) { checkLedger(ledger, 'earned'); return sum(mine(ledger, personId), function (e) { return e.delta > 0; }); }
  /* начислено за сутки (положительные записи), весь день или один вид */
  function earnedOn(ledger, personId, day, kind) {
    return sum(mine(ledger, personId), function (e) { return e.delta > 0 && e.day === day && (kind === null || e.kind === kind); });
  }

  /* points.history(ledger, personId[, { limit? }]) → копии записей, новые выше (по времени, затем по номеру) */
  function history(ledger, personId, opts) {
    checkLedger(ledger, 'history');
    var list = mine(ledger, personId).slice().sort(function (a, b) { return (b.at - a.at) || (b.seq - a.seq); });
    if (opts && isNum(opts.limit) && opts.limit >= 0) { list = list.slice(0, opts.limit); }
    return clone(list);
  }

  /* ===================== защита от накруток ===================== */

  function sharesDevice(mark, others) {
    if (!present(mark)) { return false; }
    return Array.isArray(others) ? others.indexOf(mark) >= 0 : mark === others;
  }
  /* число засчитанных сохранивших: разные люди, разные устройства, без автора и без устройства автора */
  function distinctSavers(ctx, authorId) {
    var ids = {}, devs = {}, n = 0;
    if (present(ctx.authorDeviceId)) { devs[String(ctx.authorDeviceId)] = true; }
    (ctx.savers || []).forEach(function (s) {
      var obj = s !== null && typeof s === 'object';
      var id = obj ? s.id : s, dev = obj && present(s.deviceId) ? s.deviceId : id;
      if (!present(id) || id === authorId || ids[String(id)] || devs[String(dev)]) { return; }
      ids[String(id)] = true; devs[String(dev)] = true; n += 1;
    });
    return n;
  }
  /* → { reason, … } (ничего не начисляется) или { source, pair } (можно начислять) */
  function protect(ledger, kind, ctx, day, params) {
    var person = ctx.personId, source, pair = null;
    if (kind === 'meeting_useful') {
      if (person === ctx.partnerId) { return { reason: 'self' }; }
      if (present(ctx.deviceId) && ctx.deviceId === ctx.partnerDeviceId) { return { reason: 'same_device' }; }
      if (ctx.bothUseful !== true) { return { reason: 'not_both_useful' }; }
      source = 'meeting:' + ctx.meetingId;
      pair = [String(person), String(ctx.partnerId)].sort().join('~');
    } else if (kind === 'request_helped') {
      if (person === ctx.authorId) { return { reason: 'self' }; }
      if (sharesDevice(ctx.deviceId, ctx.responderDeviceId)) { return { reason: 'same_device' }; }
      source = 'post:' + ctx.postId;
    } else if (kind === 'session_rated') {
      source = 'session:' + ctx.sessionId;
    } else if (kind === 'qr_checkin') {
      source = 'qr:' + ctx.objectId;
    } else {
      var have = distinctSavers(ctx, person), need = minSaves(params);
      if (have < need) { return { reason: 'not_enough_savers', have: have, need: need }; }
      source = 'post:' + ctx.postId;
    }
    var dup = ledger.entries.some(function (e) { return e.personId === person && e.kind === kind && e.source === source; });
    if (dup) { return { reason: 'duplicate_object' }; }
    if (pair) {
      var again = ledger.entries.some(function (e) { return e.kind === kind && e.pair === pair && e.day === day && e.source !== source; });
      if (again) { return { reason: 'repeat_pair' }; }
    }
    return { source: source, pair: pair };
  }

  /* ===================== начисление ===================== */

  function zero(reason, capped, extra) {
    var r = { ok: true, pts: 0, capped: !!capped, reason: reason };
    if (extra) { Object.keys(extra).forEach(function (k) { r[k] = extra[k]; }); }
    return r;
  }
  function remember(ledger, ctx, kind, res) {
    if (present(ctx.idemKey)) { ledger.idem[ctx.idemKey] = { kind: kind, personId: ctx.personId, res: clone(res) }; }
    return res;
  }

  /* points.award(ledger, kind, ctx) → { ok, pts, capped, … } (виды и исходы — в начале файла).
     ctx: { personId, now, idemKey?, flags?, params? } и поля вида: meeting_useful — meetingId, partnerId, bothUseful, deviceId?, partnerDeviceId?;
     request_helped — postId, authorId, deviceId?, responderDeviceId?; session_rated — sessionId; qr_checkin — objectId;
     insight_saved — postId, savers: [{ id, deviceId? }], authorDeviceId?. */
  function award(ledger, kind, ctx) {
    checkLedger(ledger, 'award');
    ctx = ctx || {};
    if (!flagOn(ctx)) { return off(); }
    var now = needNow(ctx.now, 'award');
    var params = ctx.params || L.params;
    var rules = pget(params, 'points.rules');
    if (KINDS.indexOf(kind) < 0 || !Object.prototype.hasOwnProperty.call(rules, kind)) { return fail('validation_failed', { fields: ['kind'] }); }
    var rule = rules[kind], miss = [];
    if (!present(ctx.personId)) { miss.push('personId'); }
    REQUIRED[kind].forEach(function (f) { if (!present(ctx[f])) { miss.push(f); } });
    if (kind === 'insight_saved' && !Array.isArray(ctx.savers)) { miss.push('savers'); }
    if (miss.length) { return fail('validation_failed', { fields: miss }); }
    var person = ctx.personId;
    if (present(ctx.idemKey)) {
      var seen = ledger.idem[ctx.idemKey];
      if (seen) {
        if (seen.kind !== kind || seen.personId !== person) { return fail('conflict', { reason: 'idem_key_reused' }); }
        var again = clone(seen.res);
        again.replayed = true;
        return again;
      }
    }
    var day = T().dayOf(now);
    var p = protect(ledger, kind, ctx, day, params);
    if (p.reason) {
      var extra = null;
      if (p.have !== undefined) { extra = { have: p.have, need: p.need }; }
      return remember(ledger, ctx, kind, zero(p.reason, false, extra));
    }
    var kindLeft = rule.cap - earnedOn(ledger, person, day, kind);
    var dayLeft = pget(params, 'points.day_cap') - earnedOn(ledger, person, day, null);
    var grant = Math.max(0, Math.min(rule.pts, kindLeft, dayLeft));
    if (grant === 0) { return remember(ledger, ctx, kind, zero(kindLeft <= 0 ? 'kind_cap' : 'day_cap', true)); }
    ledger.seq += 1;
    var entry = {
      id: 'pt' + pad(ledger.seq, 4), seq: ledger.seq, at: now, day: day, personId: person, kind: kind, delta: grant, source: p.source,
      idemKey: present(ctx.idemKey) ? ctx.idemKey : null
    };
    if (p.pair) { entry.pair = p.pair; entry.partnerId = ctx.partnerId; }
    ledger.entries.push(entry);
    if (now > ledger.clock) { ledger.clock = now; }
    return remember(ledger, ctx, kind, { ok: true, pts: grant, capped: grant < rule.pts, kind: kind, personId: person, entry: clone(entry) });
  }

  /* points.awardMeeting(ledger, { meetingId, a, b, bothUseful, deviceA?, deviceB?, now, idemKey?, flags?, params? }) → { ok, results: [для a, для b] }:
     два начисления «каждому» одним вызовом; идемпотентность по idemKey с суффиксом человека */
  function awardMeeting(ledger, spec) {
    checkLedger(ledger, 'awardMeeting');
    spec = spec || {};
    if (!flagOn(spec)) { return off(); }
    var base = { meetingId: spec.meetingId, bothUseful: spec.bothUseful, now: spec.now, flags: spec.flags, params: spec.params };
    function one(person, partner, dev, partnerDev) {
      var c = { personId: person, partnerId: partner, deviceId: dev, partnerDeviceId: partnerDev };
      Object.keys(base).forEach(function (k) { c[k] = base[k]; });
      if (present(spec.idemKey)) { c.idemKey = spec.idemKey + ':' + person; }
      return award(ledger, 'meeting_useful', c);
    }
    var ra = one(spec.a, spec.b, spec.deviceA, spec.deviceB);
    if (ra.ok === false) { return ra; }
    var rb = one(spec.b, spec.a, spec.deviceB, spec.deviceA);
    if (rb.ok === false) { return rb; }
    return { ok: true, results: [ra, rb] };
  }

  /* ===================== трата ===================== */

  /* points.redeem(ledger, personId, item[, { now?, idemKey?, flags? }]) → { ok, spent, balance, voucher } | отказ
     item: { id, price (целое число баллов; псевдонимы cost и pts), now?, idemKey? }. Без now берётся время последней записи журнала. Выдача товара по QR — вне логики. */
  function redeem(ledger, personId, item, ctx) {
    checkLedger(ledger, 'redeem');
    ctx = ctx || {};
    item = item || {};
    if (!flagOn(ctx)) { return off(); }
    var f = [];
    var price = item.price !== undefined ? item.price : (item.cost !== undefined ? item.cost : item.pts);      // цена в баллах: price, допустимы псевдонимы cost и pts
    if (!present(personId)) { f.push('personId'); }
    if (!present(item.id)) { f.push('item.id'); }
    if (!(isNum(price) && price > 0 && Math.floor(price) === price)) { f.push('item.price'); }
    if (f.length) { return fail('validation_failed', { fields: f }); }
    var key = present(ctx.idemKey) ? ctx.idemKey : item.idemKey;
    if (present(key)) {
      var seen = ledger.idem[key];
      if (seen) {
        if (seen.kind !== 'redeem' || seen.personId !== personId) { return fail('conflict', { reason: 'idem_key_reused' }); }
        var again = clone(seen.res);
        again.replayed = true;
        return again;
      }
    }
    var have = balance(ledger, personId);
    if (have < price) { return fail('insufficient_points', { balance: have, price: price }); }
    var now = isNum(ctx.now) ? ctx.now : (isNum(item.now) ? item.now : ledger.clock);
    ledger.seq += 1;
    var voucher = 'rd' + pad(ledger.seq, 4);
    var entry = {
      id: 'pt' + pad(ledger.seq, 4), seq: ledger.seq, at: now, day: T().dayOf(now), personId: personId, kind: 'redeem', delta: -price,
      source: 'shop:' + item.id, idemKey: present(key) ? key : null, voucher: voucher
    };
    ledger.entries.push(entry);
    if (now > ledger.clock) { ledger.clock = now; }
    var res = { ok: true, spent: price, balance: have - price, voucher: { id: voucher, itemId: item.id, status: 'issued' }, entry: clone(entry) };
    if (present(key)) { ledger.idem[key] = { kind: 'redeem', personId: personId, res: clone(res) }; }
    return res;
  }

  /* ===================== рейтинг активности ===================== */

  /* людей в рейтинге: согласившиеся и не исключённые, с положительным числом начисленных баллов; порядок — см. допущения */
  function standings(ledger, opts) {
    opts = opts || {};
    var by = {};
    ledger.entries.forEach(function (e) {
      if (e.delta <= 0) { return; }
      var r = by[e.personId] || (by[e.personId] = { personId: e.personId, pts: 0, last: -Infinity, lastSeq: 0 });
      r.pts += e.delta;
      if (e.at > r.last || (e.at === r.last && e.seq > r.lastSeq)) { r.last = e.at; r.lastSeq = e.seq; }
    });
    var rows = Object.keys(by).map(function (k) { return by[k]; }).filter(function (r) {
      return inSet(opts.consent, r.personId) && !inSet(opts.excluded, r.personId);
    });
    rows.sort(function (a, b) {
      if (a.pts !== b.pts) { return b.pts - a.pts; }
      if (a.last !== b.last) { return a.last - b.last; }
      if (a.lastSeq !== b.lastSeq) { return a.lastSeq - b.lastSeq; }
      return String(a.personId) < String(b.personId) ? -1 : (String(a.personId) > String(b.personId) ? 1 : 0);
    });
    return rows;
  }

  /* points.leaderboard(ledger, { consent: Set | id[], excluded: Set | id[], viewer? }, n = 10) → [{ rank, personId, pts }]
     viewer — кто смотрит рейтинг: если назван и не согласился (или исключён), рейтинг ему не показывается (RW-PTS-03: рейтинг виден только согласившимся) */
  function leaderboard(ledger, opts, n) {
    checkLedger(ledger, 'leaderboard');
    var top = n === undefined ? 10 : n;
    if (!isNum(top) || top < 0 || Math.floor(top) !== top) { throw new TypeError('points.leaderboard: n должно быть целым числом от 0'); }
    if (opts && opts.viewer !== undefined && opts.viewer !== null && !(inSet(opts.consent, opts.viewer) && !inSet(opts.excluded, opts.viewer))) { return []; }
    return standings(ledger, opts).slice(0, top).map(function (r, i) { return { rank: i + 1, personId: r.personId, pts: r.pts }; });
  }

  /* points.rankOf(ledger, personId, { consent, excluded }) → { rank, pts, of } или null, если человека нет в рейтинге (не согласился, исключён, баллов нет) */
  function rankOf(ledger, personId, opts) {
    checkLedger(ledger, 'rankOf');
    var rows = standings(ledger, opts);
    for (var i = 0; i < rows.length; i++) {
      if (rows[i].personId === personId) { return { rank: i + 1, pts: rows[i].pts, of: rows.length }; }
    }
    return null;
  }

  /* ===================== экран «Как начисляются баллы» ===================== */

  /* points.dayStatus(ledger, personId, now[, params]) → { day, earned, left, kinds: { вид: { earned, cap, left } } }: сколько уже начислено за сутки и что осталось */
  function dayStatus(ledger, personId, now, params) {
    checkLedger(ledger, 'dayStatus');
    needNow(now, 'dayStatus');
    var rules = pget(params, 'points.rules'), day = T().dayOf(now), kinds = {};
    Object.keys(rules).forEach(function (k) {
      var got = earnedOn(ledger, personId, day, k);
      kinds[k] = { earned: got, cap: rules[k].cap, left: Math.max(0, rules[k].cap - got) };
    });
    var total = earnedOn(ledger, personId, day, null), cap = pget(params, 'points.day_cap');
    return { day: day, earned: total, left: Math.max(0, cap - total), kinds: kinds };
  }

  /* points.describe([params]) → { dayCap, rows: [{ kind, title, pts, cap, protection }], notes }: виды, баллы и пределы из реестра параметров */
  function describe(params) {
    var rules = pget(params, 'points.rules');
    var rows = Object.keys(rules).map(function (k) {
      return { kind: k, title: titleOf(k, params), pts: rules[k].pts, cap: rules[k].cap, protection: PROTECTION[k] || '' };
    });
    return { dayCap: pget(params, 'points.day_cap'), rows: rows, notes: NOTES.slice() };
  }

  L.points = {
    KINDS: KINDS.slice(), TITLES: clone(TITLES), PROTECTION: clone(PROTECTION), NOTES: NOTES.slice(), INSIGHT_MIN_SAVES: INSIGHT_MIN_SAVES,
    createLedger: createLedger, award: award, awardMeeting: awardMeeting, balance: balance, earned: earned, history: history,
    leaderboard: leaderboard, rankOf: rankOf, redeem: redeem, dayStatus: dayStatus, describe: describe
  };
})();
