/* Доступ к сессиям по билету: FIX.logic.access.can(tariff, session, params).
   Договор: qa/v4/LOGIC_API.md, раздел 2. Правила: DEV-05 раздел 5 («Доступ»), D-07, D-26, D-41; приёмка AC-PATH-04, AC-BOOK-05.
   Чистая функция: без DOM, хранилища, Math.random и Date; сессия и параметры не меняются.

   Что и по какому правилу:
   1. Код доступа сессии (поле access) задаёт, каким билетам она открыта: all — всем, biz_fc — Бизнесу и Первому классу,
      fc — Первому классу, sat — только программе «Спутник». С волны 3 FIX.canBook (fx_program.js) — тонкая обёртка над этой функцией:
      правило одно, тест сверяет их ответы на всех фикстурах.
      Билет закрыт — код tariff_closed.
   2. D-26: менторские и экспертные гостиные (формат «Экспертная гостиная» или «Менторская гостиная», менторское окно kind = mentor)
      закрыты для Оптимума независимо от кода доступа. Параметр tariff.optimum.mentor_quota: 0 — запись закрыта; больше нуля —
      Оптимуму открыто столько записей на гостиные за фестиваль, сколько указано, использованное число приходит в ctx.mentorUsed.
      Закрыто по квоте — код mentor_quota. Если сессия закрыта и по коду доступа, и по D-26, возвращается tariff_closed.
   3. Неизвестный билет получает наименьшие права (Оптимум); неизвестный код доступа считается закрытым. */
(function () {
  'use strict';
  var FIX = window.FIX = window.FIX || {};
  var L = FIX.logic = FIX.logic || {};

  var ORDER = ['optimum', 'business', 'first', 'companion'];
  var RU = { 'Оптимум': 'optimum', 'Бизнес': 'business', 'Первый класс': 'first', 'Спутник': 'companion' };

  /* какие билеты допускает каждый код доступа сессии (DEV-05 5, AC-PROG-03, D-07, D-41) */
  var TABLE = {
    all: ['optimum', 'business', 'first', 'companion'],
    biz_fc: ['business', 'first'],
    fc: ['first'],
    sat: ['companion']
  };
  /* форматы менторских и экспертных гостиных (D-26) */
  var LOUNGE_FORMATS = ['Экспертная гостиная', 'Менторская гостиная'];

  function norm(t) {
    if (RU[t]) { return RU[t]; }
    return ORDER.indexOf(t) >= 0 ? t : 'optimum';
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

  /* менторская или экспертная гостиная: сессия по формату либо менторское окно (пункт kind = mentor) */
  function isLounge(s) {
    if (!s) { return false; }
    return s.kind === 'mentor' || LOUNGE_FORMATS.indexOf(s.format) >= 0;
  }

  /* can(tariff, session, params, ctx) → { ok: true } | { ok: false, code: 'tariff_closed' | 'mentor_quota' }
     tariff — код (optimum, business, first, companion) или русское название; ctx.mentorUsed — сколько гостиных уже выбрал Оптимум */
  function can(tariff, session, params, ctx) {
    if (!session || typeof session !== 'object') { throw new Error('access.can: не передана сессия'); }
    var t = norm(tariff);
    var code = session.access || 'all';
    var allowed = TABLE[code];
    if (!allowed || allowed.indexOf(t) < 0) { return { ok: false, code: 'tariff_closed' }; }
    if (t === 'optimum' && isLounge(session)) {
      var quota = Number(param(params, 'tariff.optimum.mentor_quota', 0)) || 0;
      var used = (ctx && Number(ctx.mentorUsed)) || 0;
      if (!(quota > 0) || used >= quota) { return { ok: false, code: 'mentor_quota' }; }
    }
    return { ok: true };
  }

  /* кому доступно: билеты, для которых запись открыта (пометка «доступно: …» у пунктов группы «С другим билетом», RW-PATH-05) */
  function tariffsFor(session, params) {
    return ORDER.filter(function (t) { return can(t, session, params).ok; });
  }

  L.access = {
    can: can,
    tariffsFor: tariffsFor,
    isLounge: isLounge,
    normTariff: norm,
    TABLE: JSON.parse(JSON.stringify(TABLE)),
    LOUNGE_FORMATS: LOUNGE_FORMATS.slice()
  };
})();
