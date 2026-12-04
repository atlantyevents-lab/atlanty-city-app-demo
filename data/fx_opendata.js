/* Открытые данные по ИНН для сверки масштаба (RW-PROF-09, RW-CIRC-04, D-76, D-39; волна 4). Демо-фикстура: оценка диапазона выручки
   по открытой отчётности у части участников. В продукте источник — Checko или DaData (интеграция волны 4, DEV-04); значения диапазона
   нигде не показываются: участнику — подсказка «Уточните масштаб», консоли — только размер расхождения и вес записи в «Круге».
   Диапазоны — FIX.dict.SCALE (s1…s6). У троих расхождение два диапазона и больше: владелец демо (s3 против s1), p02 (s5 против s3), p19 (s5 против s2);
   у остальных расхождение 0 или 1 — вес не снижается. Плашек «проверено» нет: это оценка по открытым данным, не подтверждение (D-39). */
(function () {
  'use strict';
  var FIX = window.FIX;
  if (!FIX) { throw new Error('fx_opendata.js: сначала подключите data/fixtures.js'); }

  var ESTIMATES = { me: 's1', p02: 's3', p19: 's2', p01: 's3', p08: 's2', p23: 's4', p05: 's3', p12: 's4', p24: 's5' };

  var OPEN_DATA = {
    source: 'Открытые данные по ИНН (демо; в продукте Checko или DaData, волна 4)',
    note: 'Оценка диапазона выручки по открытой отчётности. Диапазон участника и оценка никому не показываются.',
    estimates: ESTIMATES
  };

  function scaleOrder() { return ((FIX.dict && FIX.dict.SCALE) || []).map(function (s) { return s.id; }); }

  /* заявленный диапазон: у «me» — главная карточка бизнеса профиля, у людей — первая карточка расширения PPL.EXT */
  function declaredScale(id) {
    var list = id === 'me' ? ((FIX.ME && FIX.ME.businesses) || []) : (((FIX.PPL && FIX.PPL.EXT && FIX.PPL.EXT[id]) || {}).businesses || []);
    var main = list.filter(function (b) { return b && b.main; })[0] || list[0];
    return main ? main.scale : null;
  }

  /* scaleGapOf(id) → число диапазонов между заявленным и оценкой по открытым данным; null, если оценки или заявленного диапазона нет */
  function scaleGapOf(id) {
    var est = ESTIMATES[id], decl = declaredScale(id), order = scaleOrder();
    if (!est || !decl) { return null; }
    var a = order.indexOf(est), b = order.indexOf(decl);
    return a < 0 || b < 0 ? null : Math.abs(a - b);
  }

  /* openDataHint(id) → { gap, mismatch } — расхождение не меньше circle.scale_gap_min (по умолчанию 2): подсказка «Уточните масштаб», вес в «Круге» ×0,5 */
  function openDataHint(id) {
    var gap = scaleGapOf(id), min = 2;
    try { min = Number(FIX.logic.params.get('circle.scale_gap_min')) || 2; } catch (e) { /* параметры ещё не подключены — значение по умолчанию */ }
    return { gap: gap, min: min, mismatch: gap !== null && gap >= min };
  }

  Object.assign(FIX, { OPEN_DATA: OPEN_DATA, scaleGapOf: scaleGapOf, openDataHint: openDataHint });
})();
