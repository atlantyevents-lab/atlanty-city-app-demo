/* База знаний помощника «i»: FIX.logic.kb.answer(text, ctx) → { found, id, group, q, text, source, verified, actions, score }.
   Договор: qa/v4/W3C_PURE_BRIEF.md, раздел 2; критерии — qa/v4/W3C_ACCEPTANCE.md, пункты 11–16 и таблица контрольных вопросов; тесты — qa/v4/logic/kb.test.mjs.
   Чистая функция: без DOM, хранилища, сети, ИИ, Math.random и Date; «сейчас» берётся из ctx.nowAbs (минуты от 25.02 00:00, FIX.logic.time);
   статьи читаются из window.FIX.KB (данные — demo/data/fx_kb.js), сам модуль данных не содержит. Повтор вопроса даёт тот же ответ.
   Ответа без источника не бывает: статья без source.ref и без даты проверки не публикуется (RW-ADM-05); на неизвестный вопрос модуль
   возвращает { found: false, score } без текста. Выдумывать ответ запрещено.

   Правила сопоставления (авторские, не менять без решения ведущего):
   1. Нормализация: нижний регистр, «ё» как «е», всё кроме букв и цифр — разделитель, слова короче трёх букв и стоп-слова (STOP) отброшены.
      Основа слова — его первые пять букв (как в catalog.js). Повтор слова в вопросе не усиливает совпадение.
   2. Ключи статьи keys — список; каждый ключ — одно слово или несколько слов-синонимов через «|» (любое из них засчитывает ключ);
      слова ключа приводятся к основам так же, как слова вопроса. Оценка статьи — доля ключей, засчитанных основами вопроса.
   3. Вопрос, равный нормализованному q статьи или одному из её alts, получает оценку 1.
   4. Порог — 0,6. Выигрывает наибольшая оценка; при равенстве точное совпадение с q или alts идёт раньше совпадения по ключам, затем
      меньший id (сравнение строк). Регистр, порядок слов и знаки препинания на результат не влияют.
   5. Динамическая статья: text — функция (ctx) → строка; числа, часы, названия мест и коды доступа берутся из данных и параметров
      внутри функции (fx_kb.js). Если функция вернула пустую строку, данных для ответа нет: результат found: false.
   6. Статья доступна, если у неё есть source.ref и verified, её не отключили в консоли (FIX.KB_PUBLISHED[id] === false) и,
      если задан flag, соответствующий флаг функций включён (ctx.flags.get(flag)).
   7. actions — кнопки ответа: [{ label, act, arg }]; act: 'pth-add' (+ Путь, arg — id сессии), 'go' (arg — маршрут), 'upgrade' (лист «Как
      расширить билет», arg — id сессии или пусто), 'rule' (лист «Как устроен порядок»).

   Дополнительно: makeCtx(over) — сборка ctx из данных демо; examples() — примеры по группам (каждый отвечает); unanswered — запись вопросов
   без ответа в явный список состояния (FIX.KB_UNANSWERED), до 100 записей, повтор считается. */
(function () {
  'use strict';
  var FIX = window.FIX = window.FIX || {};
  var L = FIX.logic = FIX.logic || {};

  var STEM_LEN = 5;
  var MIN_WORD = 3;
  var THRESHOLD = 0.6;
  var UNANSWERED_MAX = 100;
  var STOP = ['что', 'как', 'это', 'эти', 'этот', 'для', 'или', 'при', 'про', 'его', 'она', 'они', 'оно', 'нас', 'вас', 'нам', 'вам', 'мне',
    'тоже', 'можно', 'нужно', 'надо', 'есть', 'будет', 'будут', 'чтобы', 'если', 'только', 'там', 'тут', 'еще', 'уже', 'чем', 'так',
    'какой', 'какая', 'какие', 'какое', 'какую', 'каких', 'которые', 'который', 'меня'];

  function round4(x) { return Math.round(x * 10000) / 10000; }
  function cmpStr(a, b) { return a < b ? -1 : (a > b ? 1 : 0); }

  /* ---------- нормализация и основы (правило 1) ---------- */

  function words(text) {
    var s = String(text == null ? '' : text).toLowerCase().replace(/ё/g, 'е').replace(/[^a-zа-я0-9]+/g, ' ');
    var out = [];
    s.split(' ').forEach(function (w) { if (w.length >= MIN_WORD && STOP.indexOf(w) < 0) { out.push(w); } });
    return out;
  }
  function normalize(text) { return words(text).join(' '); }
  function stemSet(text) {
    var set = Object.create(null);
    words(text).forEach(function (w) { set[w.slice(0, STEM_LEN)] = true; });
    return set;
  }

  /* ключ статьи → список основ (синонимы через «|»); пустой ключ не засчитывается никогда */
  function keyStems(key) {
    var out = [];
    String(key == null ? '' : key).split('|').forEach(function (w) {
      var t = String(w).toLowerCase().replace(/ё/g, 'е').replace(/[^a-zа-я0-9]+/g, '');
      if (t) { out.push(t.slice(0, STEM_LEN)); }
    });
    return out;
  }

  /* ---------- доступность статьи (правило 6) ---------- */

  function flagOn(ctx, name) {
    try {
      var f = (ctx && ctx.flags) || L.flags;
      return !!(f && f.get(name));
    } catch (e) {
      return false;
    }
  }
  function kbData() { return (window.FIX && window.FIX.KB) || { ARTICLES: [], GROUPS: [], EXAMPLES: {} }; }
  function hasSource(a) {
    return !!(a && a.source && typeof a.source.ref === 'string' && a.source.ref && typeof a.verified === 'string' && /^\d\d\.\d\d\.\d{4}$/.test(a.verified));
  }
  function available(a, ctx) {
    var pub = (window.FIX && window.FIX.KB_PUBLISHED) || {};
    if (!hasSource(a) || pub[a.id] === false) { return false; }
    return !a.flag || flagOn(ctx, a.flag);
  }
  function articles(ctx) { return (kbData().ARTICLES || []).filter(function (a) { return available(a, ctx); }); }

  /* ---------- оценка (правила 2–4) ---------- */

  /* → { s: оценка 0…1, exact: совпадение с q или alts } */
  function scoreOf(a, qNorm, qStems) {
    if (qNorm && (qNorm === normalize(a.q) || (a.alts || []).some(function (x) { return qNorm === normalize(x); }))) { return { s: 1, exact: true }; }
    var keys = Array.isArray(a.keys) ? a.keys : [];
    if (!keys.length) { return { s: 0, exact: false }; }
    var hit = 0;
    keys.forEach(function (k) { if (keyStems(k).some(function (st) { return qStems[st]; })) { hit++; } });
    return { s: round4(hit / keys.length), exact: false };
  }

  function answer(text, ctx) {
    if (typeof text !== 'string') { throw new TypeError('kb.answer: вопрос должен быть строкой'); }
    var qNorm = normalize(text), qStems = stemSet(text);
    if (!qNorm) { return { found: false, score: 0 }; }
    var best = null;
    articles(ctx).forEach(function (a) {
      var r = scoreOf(a, qNorm, qStems);
      if (!best || r.s > best.s || (r.s === best.s && ((r.exact && !best.exact) || (r.exact === best.exact && cmpStr(a.id, best.a.id) < 0)))) {
        best = { a: a, s: r.s, exact: r.exact };
      }
    });
    if (!best || best.s < THRESHOLD) { return { found: false, score: best ? best.s : 0 }; }
    var a = best.a, body = typeof a.text === 'function' ? a.text(ctx || makeCtx()) : a.text;
    if (typeof body !== 'string' || !body) { return { found: false, score: best.s }; }
    var actions = typeof a.actions === 'function' ? a.actions(ctx || makeCtx()) : (Array.isArray(a.actions) ? a.actions : []);
    return {
      found: true, id: a.id, group: a.group, q: a.q, text: body, source: { kind: a.source.kind, ref: a.source.ref, label: a.source.label || '' },
      verified: a.verified, actions: Array.isArray(actions) ? actions : [], score: best.s
    };
  }

  /* примеры по группам: каждая формулировка — q статьи, доступной сейчас */
  function examples(ctx) {
    var data = kbData(), ok = Object.create(null), out = {};
    articles(ctx).forEach(function (a) { ok[normalize(a.q)] = true; });
    (data.GROUPS || []).forEach(function (g) {
      out[g.id] = ((data.EXAMPLES || {})[g.id] || []).filter(function (q) { return ok[normalize(q)]; }).slice();
    });
    return out;
  }

  /* ---------- сборка ctx из данных демо (адаптер) ---------- */

  function makeCtx(over) {
    var F = window.FIX || {};
    var T = L.time;
    var ctx = {
      FIX: F,
      me: F.ME || {},
      profile: L.profileOf ? L.profileOf('me') : null,
      nowAbs: T ? T.now() : 0,
      sessions: L.sessionsOf ? L.sessionsOf() : (F.SESSIONS || []),
      pathItems: F.PATH_ITEMS || [],
      params: L.params,
      flags: L.flags,
      halls: F.HALLS || [],
      dress: F.DRESS || [],
      meetings: F.MY_MEETINGS || [],
      time: T,
      access: L.access,
      catalog: L.catalog,
      path: L.path
    };
    if (over && typeof over === 'object') { Object.keys(over).forEach(function (k) { ctx[k] = over[k]; }); }
    return ctx;
  }

  /* ---------- вопросы без ответа (правило «не знаю», C2.14) ---------- */

  /* стамп демо-часов «ДД.ММ ЧЧ:ММ» из абсолютных минут */
  function stamp(nowAbs) {
    var T = L.time;
    return T ? T.dayOf(nowAbs) + ' ' + T.hhmm(nowAbs) : '';
  }
  /* add(list, text, nowAbs) → запись: повтор того же нормализованного вопроса увеличивает count; список — до 100 записей
     (при переполнении уходит самая старая обработанная, иначе самая старая); list меняется на месте */
  function unansweredAdd(list, text, nowAbs) {
    if (!Array.isArray(list)) { throw new TypeError('kb.unanswered.add: list должен быть массивом'); }
    var raw = String(text == null ? '' : text).replace(/\s+/g, ' ').trim().slice(0, 200);
    var norm = normalize(raw);
    if (!norm) { return null; }
    var rec = null;
    list.forEach(function (r) { if (!rec && r && r.norm === norm) { rec = r; } });
    if (rec) {
      rec.count = (rec.count || 1) + 1;
      rec.at = stamp(nowAbs);
      rec.handled = false;
      return rec;
    }
    rec = { id: 'ua' + (list.reduce(function (m, r) { return Math.max(m, Number(String((r && r.id) || '').slice(2)) || 0); }, 0) + 1), text: raw, norm: norm, count: 1, at: stamp(nowAbs), forwarded: false, handled: false };
    list.push(rec);
    while (list.length > UNANSWERED_MAX) {
      var idx = -1;
      list.forEach(function (r, i) { if (idx < 0 && r.handled) { idx = i; } });
      list.splice(idx < 0 ? 0 : idx, 1);
    }
    return rec;
  }
  function unansweredForward(list, id) {
    var rec = null;
    (Array.isArray(list) ? list : []).forEach(function (r) { if (r && r.id === id) { rec = r; } });
    if (!rec) { return null; }
    rec.forwarded = true;
    return rec;
  }
  function unansweredHandle(list, id) {
    var rec = null;
    (Array.isArray(list) ? list : []).forEach(function (r) { if (r && r.id === id) { rec = r; } });
    if (!rec) { return null; }
    rec.handled = true;
    return rec;
  }

  L.kb = {
    THRESHOLD: THRESHOLD,
    STOP: STOP.slice(),
    normalize: normalize,
    answer: answer,
    examples: examples,
    articles: articles,
    available: available,
    makeCtx: makeCtx,
    unanswered: { MAX: UNANSWERED_MAX, add: unansweredAdd, forward: unansweredForward, handle: unansweredHandle }
  };
})();
