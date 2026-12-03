/* Шаблоны причин пункта пути и блока «Могу помочь»: FIX.logic.pathReasons.
   Справочная реализация ref.path_reason_template (tz/dev/DEV_02_DATA_MODEL.md): код, сигнал, текст, подстановки.
   Договор: qa/v4/LOGIC_API.md, раздел 2; правило DEV-05 3.3, п. 7: причина пункта — самое весомое слагаемое оценки, текст из этого словаря.
   Подстановки только из списка placeholders и только значения, видимые человеку: названия словарей (задача, блок, формат) и имя
   спикера из программы. Масштаб и оборот в причинах не используются (D-47); числовой оценки совпадения и внутренних кодов в текстах нет:
   в подстановки path.js передаёт названия из словарей, а не id. Без DOM, хранилища, Math.random и Date.

   Что и по какому правилу:
   - render и reason: текст по коду и подстановкам, как раньше; неверный вызов (неизвестный код, нет подстановки) — исключение.
   - top(components, max): из слагаемых оценки пункта (код, вес, подстановки) выбирает причины для карточки: по убыванию веса,
     при равных весах — по порядку шаблонов, одинаковый код один раз; не больше MAX_PER_ITEM (две, как «match.reasons» в подборе людей,
     DEV-05 2.4; больше двух на пункт не показываем). Первая причина — основная (поле Item.reason), обе — в Item.reasons.
   - looksInternal(text): признак, что в текст просочился внутренний код (id словаря вида raise_money) или числовая оценка совпадения;
     для тестов и проверок интерфейса. */
(function () {
  'use strict';
  var FIX = window.FIX = window.FIX || {};
  var L = FIX.logic = FIX.logic || {};

  /* больше двух причин на пункт не показываем (DEV-05 2.4 для подбора; для пути — требование полосы L1) */
  var MAX_PER_ITEM = 2;

  /* signal — слагаемое оценки path.plan, по которому выбирается код; порядок записей — порядок приоритета при равных слагаемых */
  var TEMPLATES = [
    { code: 'task_now', signal: 'taskNow', text_ru: 'ваша задача сейчас: {task}', placeholders: ['task'] },
    { code: 'goal_year', signal: 'goalsYear', text_ru: 'ваша цель на год: {task}', placeholders: ['task'] },
    { code: 'block_label', signal: 'label', text_ru: 'ваш блок: {block}', placeholders: ['block'] },
    { code: 'speaker_expertise', signal: 'speaker', text_ru: 'спикер {speaker} разбирается в вашей задаче: {task}', placeholders: ['speaker', 'task'] },
    { code: 'format_pref', signal: 'format', text_ru: 'формат «{format}» подходит блоку «{block}»', placeholders: ['format', 'block'] },
    { code: 'anchor_morning', signal: 'anchor', text_ru: 'утро: активность по вашему блоку «{block}»', placeholders: ['block'] },
    { code: 'anchor_evening', signal: 'anchor', text_ru: 'вечер: одно событие по вашему блоку «{block}»', placeholders: ['block'] },
    { code: 'variant_pick', signal: 'variant', text_ru: 'вариант пути «{variant}»', placeholders: ['variant'] },
    { code: 'added_by_user', signal: 'user', text_ru: 'вы добавили', placeholders: [] },
    { code: 'user_removed', signal: 'user', text_ru: 'вы убрали', placeholders: [] },
    { code: 'other_ticket', signal: 'access', text_ru: 'доступно с билетом: {tariffs}', placeholders: ['tariffs'] },
    /* блок «Могу помочь» (DEV-05 3.5) */
    { code: 'help_give', signal: 'give', text_ru: 'автор ищет «{seek}», у вас это в «Могу дать»', placeholders: ['seek'] },
    { code: 'help_expert', signal: 'expertise', text_ru: 'запрос по вашей экспертизе: {task}', placeholders: ['task'] }
  ];

  var BY_CODE = {};
  var ORDER = {};
  TEMPLATES.forEach(function (t, i) { BY_CODE[t.code] = t; ORDER[t.code] = i; });

  function get(code) { return BY_CODE[code] || null; }

  /* render(code, vars) → строка. Неизвестный код и нехватка подстановок — неверный вызов (исключение) */
  function render(code, vars) {
    var t = BY_CODE[code];
    if (!t) { throw new Error('pathReasons.render: неизвестный код ' + code); }
    var v = vars || {};
    return t.text_ru.replace(/\{(\w+)\}/g, function (m, name) {
      if (t.placeholders.indexOf(name) < 0 || v[name] === undefined || v[name] === null || v[name] === '') {
        throw new Error('pathReasons.render: для ' + code + ' не задана подстановка ' + name);
      }
      return String(v[name]);
    });
  }

  /* reason(code, vars) → { key, text } в форме поля Item.reason */
  function reason(code, vars) { return { key: code, text: render(code, vars) }; }

  /* top(components, max) → [{ key, text }]; components: [{ code, weight, vars }]. Слагаемые с весом не больше нуля
     и с неизвестным кодом пропускаются; порядок стабилен: вес по убыванию, порядок шаблонов, порядок входа */
  function top(components, max) {
    var n = Math.floor(Number(max));
    var cap = n >= 1 ? Math.min(n, MAX_PER_ITEM) : MAX_PER_ITEM;
    var list = [];
    (Array.isArray(components) ? components : []).forEach(function (c, i) {
      if (c && BY_CODE[c.code] && Number(c.weight) > 0) { list.push({ c: c, i: i }); }
    });
    list.sort(function (a, b) {
      return Number(b.c.weight) - Number(a.c.weight) || ORDER[a.c.code] - ORDER[b.c.code] || a.i - b.i;
    });
    var out = [], seen = {};
    for (var k = 0; k < list.length && out.length < cap; k++) {
      var code = list[k].c.code;
      if (seen[code]) { continue; }
      seen[code] = true;
      out.push(reason(code, list[k].c.vars));
    }
    return out;
  }

  /* true, если в тексте внутренний код (raise_money) или числовая оценка совпадения («87%», «4 балла», score) */
  function looksInternal(text) {
    var s = String(text);
    return /[A-Za-z]+_[A-Za-z0-9_]+/.test(s) ||
      /\b(score|rank|weight)\b/i.test(s) ||
      /\d\s*%/.test(s) ||
      /\d+(?:[.,]\d+)?\s*балл/i.test(s) ||
      /совпадени[ея]\s*[:\-]?\s*\d/i.test(s);
  }

  L.pathReasons = {
    TEMPLATES: JSON.parse(JSON.stringify(TEMPLATES)),
    MAX_PER_ITEM: MAX_PER_ITEM,
    get: get,
    render: render,
    reason: reason,
    top: top,
    looksInternal: looksInternal,
    codes: function () { return TEMPLATES.map(function (t) { return t.code; }); }
  };
})();
