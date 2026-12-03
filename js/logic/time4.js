/* Время для логики v4: одна шкала «минуты от 25.02 00:00» и разбор строк дня и времени.
   Используется модулями demo/js/logic/*.js и тестами qa/v4/logic. Без DOM и без обращения к часам системы:
   «сейчас» всегда передаётся параметром (в демо — FIX.NOW). Спецификация: tz/dev/DEV_05_BUSINESS_RULES.md.
   Индекс дня: 0 — 25.02, 3 — 28.02, 4 — 01.03; до 25.02 индексы отрицательные (−1 — 24.02), после 01.03 идут мартовские даты
   (5 — 02.03, 10 — 07.03). Подпись по индексу (dayLabel): из списка DAYS, ниже нуля февраль (25 + индекс), от четырёх и выше
   март (индекс − 3). abs и parse обратимы для дат с 01.02 по 31.03; другие месяцы dayIndex не разбирает. */
(function () {
  'use strict';
  var FIX = window.FIX = window.FIX || {};
  var L = FIX.logic = FIX.logic || {};
  var DAYS = ['25.02', '26.02', '27.02', '28.02', '01.03'];
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function dayIndex(day) {
    var i = DAYS.indexOf(day);
    if (i >= 0) { return i; }
    var d = parseInt(day.slice(0, 2), 10), m = parseInt(day.slice(3, 5), 10);
    return m === 3 ? d + 3 : d - 25;
  }
  /* подпись дня «ДД.ММ» по индексу: список издания, затем февраль до 25.02 и март после 28.02 (01.03 — индекс 4) */
  function dayLabel(i) {
    if (i >= 0 && i < DAYS.length) { return DAYS[i]; }
    return i < 0 ? pad(25 + i) + '.02' : pad(i - 3) + '.03';
  }
  L.time = {
    DAYS: DAYS,
    /* абсолютные минуты от 25.02 00:00: abs('26.02', '10:30') = 2070 */
    abs: function (day, hhmm) {
      return dayIndex(day) * 1440 + parseInt(hhmm.slice(0, 2), 10) * 60 + parseInt(hhmm.slice(3, 5), 10);
    },
    /* обратное преобразование: {day: '26.02', time: '10:30'} */
    parse: function (abs) {
      var d = Math.floor(abs / 1440), r = abs - d * 1440;
      return { day: dayLabel(d), time: pad(Math.floor(r / 60)) + ':' + pad(r % 60) };
    },
    dayOf: function (abs) { return L.time.parse(abs).day; },
    hhmm: function (abs) { return L.time.parse(abs).time; },
    minOfDay: function (abs) { return abs - Math.floor(abs / 1440) * 1440; },
    /* строка 'HH:MM' в минуты от начала дня */
    toMin: function (hhmm) { return parseInt(hhmm.slice(0, 2), 10) * 60 + parseInt(hhmm.slice(3, 5), 10); },
    /* «сейчас» демо: FIX.NOW = { day, time } */
    now: function () { return FIX.NOW ? L.time.abs(FIX.NOW.day, FIX.NOW.time) : L.time.abs('27.02', '11:10'); }
  };
})();
