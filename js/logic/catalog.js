/* Порядок выдачи каталога КипяТОЛК: FIX.logic.catalog.rank(companies, viewer, query, nowAbs, params) → массив id компаний (D-70).
   Договор: qa/v4/W3C_PURE_BRIEF.md, раздел 1; критерии приёмки — qa/v4/W3C_ACCEPTANCE.md, пункт 7; тесты — qa/v4/logic/catalog.test.mjs.
   Чистая функция: без DOM, хранилища, сети, Math.random и Date; «сейчас» приходит параметром nowAbs (минуты от 25.02 00:00,
   FIX.logic.time); входные объекты не меняются, результат детерминирован; параметры читаются через params (по умолчанию FIX.logic.params).
   Приоритет платных пакетов выражается только порядком выдачи: ни баннеров, ни выделения, ни числовой оценки у участника нет (D-70).

   Вход.
     companies — [{ id, name, what?, desc?, offer?, products?: [названия строками], tasks?: [id задач], pack: 'Премиум' | 'Экспо+' | 'Экспо' }];
                 форму экспонентов FIX.EXHIBITORS принимает адаптер fromExhibitors(list), профиль человека — fromProfile(profile).
     viewer    — { taskNow?: id задачи, goalsTasks?: [id задач] }; null, пустой объект и пустые списки допустимы.
     query     — строка поиска; пустая строка — запрос не задан.
     nowAbs    — число: «сейчас» в минутах от 25.02 00:00 (в демо FIX.logic.time.now()).

   Правила (авторские, D-70; не менять без решения ведущего):
   1. Нормализация и основы слов: нижний регистр, «ё» как «е», всё кроме букв и цифр — пробел, слова короче трёх букв отброшены,
      основа слова — его первые пять букв.
   2. queryMatch — доля основ запроса, найденных среди основ текста компании (название, what, desc, offer, названия продуктов);
      пустой запрос — 0. Повтор слова в запросе не усиливает совпадение (основы считаются без повторов).
   3. taskMatch — 1, если company.tasks содержит viewer.taskNow, иначе 0; goalsJ — коэффициент Жаккара множества company.tasks
      и множества viewer.goalsTasks (пустое множество — 0).
   4. relevance = 4·queryMatch + 3·taskMatch + 2·goalsJ, округление до четырёх знаков; группы «равной релевантности» строятся по
      округлённому значению.
   5. Порядок: по убыванию relevance; при равной relevance — по рангу пакета (Премиум 0, Экспо+ 1, Экспо 2, неизвестный или пустой 3);
      у равных по relevance и рангу — id по возрастанию (лексикографически) с циклическим сдвигом влево на
      shift = floor(nowAbs / R) mod n, где R = params catalog.rotation_min (60, если параметра нет или он не положителен), n — размер группы:
      out[k] = g[(k + shift) mod n]. Соседний интервал даёт сдвиг ровно на одну позицию в ту же сторону; через n интервалов порядок
      возвращается. Сдвиг не выходит за границы группы: пакеты и релевантности между собой не перемешиваются.
   6. Вход не мутируется; повтор с теми же аргументами даёт тот же результат; записи без строкового id пропускаются, повтор id
      (после первого) отбрасывается. Неверный вызов (companies не массив, nowAbs не число) бросает TypeError, бизнес-случаи — нет.

   Дополнительно: ruleSteps(params) — текст правила для листа «Как устроен порядок» и для статьи базы знаний (один источник текста,
   W3C_ACCEPTANCE C1.6): три шага и число минут вращения из параметров. */
(function () {
  'use strict';
  var FIX = window.FIX = window.FIX || {};
  var L = FIX.logic = FIX.logic || {};

  var PACK_RANK = { 'Премиум': 0, 'Экспо+': 1, 'Экспо': 2 };
  var PACK_UNKNOWN = 3;
  var STEM_LEN = 5;
  var MIN_WORD = 3;
  var ROTATION_DEFAULT = 60;
  var WEIGHT = { query: 4, task: 3, goals: 2 };

  function param(params, key, def) {
    var P = params || L.params;
    try {
      var v = P.get(key);
      return v === undefined ? def : v;
    } catch (e) {
      return def;
    }
  }

  /* ---------- нормализация (правило 1) ---------- */

  /* слова текста: нижний регистр, «ё» как «е», не буквы и не цифры — разделители, слова короче трёх знаков отброшены */
  function words(text) {
    var s = String(text == null ? '' : text).toLowerCase().replace(/ё/g, 'е').replace(/[^a-zа-я0-9]+/g, ' ');
    var out = [];
    s.split(' ').forEach(function (w) { if (w.length >= MIN_WORD) { out.push(w); } });
    return out;
  }
  /* нормализованная строка: слова через один пробел */
  function normalize(text) { return words(text).join(' '); }
  /* основы слов в порядке появления (с повторами) */
  function stems(text) { return words(text).map(function (w) { return w.slice(0, STEM_LEN); }); }
  /* основы без повторов */
  function stemSet(text) {
    var set = Object.create(null), list = [];
    stems(text).forEach(function (s) { if (!set[s]) { set[s] = true; list.push(s); } });
    return { has: set, list: list };
  }

  /* ---------- мелкие помощники ---------- */

  function strList(v) {
    var out = [], seen = Object.create(null);
    (Array.isArray(v) ? v : []).forEach(function (x) {
      if (typeof x === 'string' && x && !seen[x]) { seen[x] = true; out.push(x); }
    });
    return out;
  }
  function round4(x) { return Math.round(x * 10000) / 10000; }
  function mod(a, n) { return ((a % n) + n) % n; }
  function cmpStr(a, b) { return a < b ? -1 : (a > b ? 1 : 0); }

  /* коэффициент Жаккара двух множеств строк; пустое множество — 0 */
  function jaccard(a, b) {
    if (!a.length || !b.length) { return 0; }
    var inA = Object.create(null), inter = 0;
    a.forEach(function (x) { inA[x] = true; });
    b.forEach(function (x) { if (inA[x]) { inter++; } });
    var union = a.length + b.length - inter;
    return union ? inter / union : 0;
  }

  function packRank(c) {
    var p = c && c.pack;
    return typeof p === 'string' && Object.prototype.hasOwnProperty.call(PACK_RANK, p) ? PACK_RANK[p] : PACK_UNKNOWN;
  }

  /* текст компании для сравнения с запросом: название, what, desc, offer и названия продуктов */
  function textOf(c) {
    var parts = [c.name, c.what, c.desc, c.offer];
    (Array.isArray(c.products) ? c.products : []).forEach(function (p) {
      parts.push(typeof p === 'string' ? p : (p && typeof p.name === 'string' ? p.name : ''));
    });
    return parts.join(' ');
  }

  /* зритель: допустимы null, пустой объект и профиль без задач */
  function viewerOf(v) {
    var o = v && typeof v === 'object' ? v : {};
    return { taskNow: typeof o.taskNow === 'string' && o.taskNow ? o.taskNow : null, goalsTasks: strList(o.goalsTasks) };
  }

  /* ---------- релевантность (правила 2–4) ---------- */

  function scoreWith(company, qList, viewer) {
    var queryMatch = 0;
    if (qList.length) {
      var have = stemSet(textOf(company)).has, hit = 0;
      qList.forEach(function (s) { if (have[s]) { hit++; } });
      queryMatch = hit / qList.length;
    }
    var tasks = strList(company.tasks);
    var taskMatch = viewer.taskNow && tasks.indexOf(viewer.taskNow) >= 0 ? 1 : 0;
    var goalsJ = jaccard(tasks, viewer.goalsTasks);
    return {
      queryMatch: queryMatch,
      taskMatch: taskMatch,
      goalsJ: goalsJ,
      relevance: round4(WEIGHT.query * queryMatch + WEIGHT.task * taskMatch + WEIGHT.goals * goalsJ)
    };
  }

  /* score(company, viewer, query) → { queryMatch, taskMatch, goalsJ, relevance }: слагаемые и округлённая релевантность одной компании
     (для тестов и подписей причин; участнику числовая оценка не показывается) */
  function score(company, viewer, query) {
    if (!company || typeof company !== 'object') { throw new TypeError('catalog.score: нужна компания'); }
    return scoreWith(company, stemSet(query).list, viewerOf(viewer));
  }

  /* ---------- порядок выдачи (правила 5–6) ---------- */

  function rotationMin(params) {
    var r = Number(param(params, 'catalog.rotation_min', ROTATION_DEFAULT));
    return r > 0 && isFinite(r) ? r : ROTATION_DEFAULT;
  }

  function rank(companies, viewer, query, nowAbs, params) {
    if (!Array.isArray(companies)) { throw new TypeError('catalog.rank: companies должен быть массивом'); }
    if (typeof nowAbs !== 'number' || !isFinite(nowAbs)) { throw new TypeError('catalog.rank: nowAbs должен быть числом (минуты от 25.02 00:00)'); }
    var interval = Math.floor(nowAbs / rotationMin(params));
    var qList = stemSet(query).list;
    var v = viewerOf(viewer);
    var seen = Object.create(null), rows = [];
    companies.forEach(function (c) {
      if (!c || typeof c.id !== 'string' || c.id === '' || seen[c.id]) { return; }
      seen[c.id] = true;
      rows.push({ id: c.id, rel: scoreWith(c, qList, v).relevance, pack: packRank(c) });
    });
    rows.sort(function (a, b) { return b.rel - a.rel || a.pack - b.pack || cmpStr(a.id, b.id); });
    var out = [], i = 0;
    while (i < rows.length) {
      var j = i + 1;
      while (j < rows.length && rows[j].rel === rows[i].rel && rows[j].pack === rows[i].pack) { j++; }
      var n = j - i, shift = mod(interval, n);
      for (var k = 0; k < n; k++) { out.push(rows[i + (k + shift) % n].id); }
      i = j;
    }
    return out;
  }

  /* ---------- адаптеры данных демо ---------- */

  /* FIX.EXHIBITORS → форма companies: те же поля; продукты — только названия строками */
  function fromExhibitors(list) {
    return (Array.isArray(list) ? list : []).filter(function (e) { return e && typeof e === 'object'; }).map(function (e) {
      var o = { id: e.id, name: e.name, pack: e.pack, tasks: strList(e.tasks), products: [] };
      ['what', 'desc', 'offer'].forEach(function (k) { if (e[k] != null) { o[k] = String(e[k]); } });
      (Array.isArray(e.products) ? e.products : []).forEach(function (p) {
        var nm = typeof p === 'string' ? p : (p && typeof p.name === 'string' ? p.name : '');
        if (nm) { o.products.push(nm); }
      });
      return o;
    });
  }

  /* профиль человека (FIX.ME или FIX.logic.profileOf(id): taskNow — { task }, goalsYear — [{ task }]) → viewer */
  function fromProfile(p) {
    var o = p && typeof p === 'object' ? p : {};
    var goals = (Array.isArray(o.goalsYear) ? o.goalsYear : []).map(function (g) { return g && g.task; });
    return { taskNow: o.taskNow && typeof o.taskNow.task === 'string' && o.taskNow.task ? o.taskNow.task : null, goalsTasks: strList(goals) };
  }

  /* ---------- текст правила: один источник для листа «Как устроен порядок» и статьи базы знаний ---------- */

  /* «каждые 60 минут», «каждую минуту», «каждые 21 минуту», «каждые 22 минуты» */
  function everyMinutes(n) {
    var i = Math.floor(n), d10 = i % 10, d100 = i % 100;
    if (i === 1) { return 'каждую минуту'; }
    var word = d100 >= 11 && d100 <= 14 ? 'минут' : (d10 === 1 ? 'минуту' : (d10 >= 2 && d10 <= 4 ? 'минуты' : 'минут'));
    return 'каждые ' + n + ' ' + word;
  }

  function ruleSteps(params) {
    var r = rotationMin(params);
    return {
      title: 'Как устроен порядок',
      steps: [
        'Сначала показывается то, что подходит под ваш запрос и ваши задачи.',
        'Среди одинаково подходящих выше стоит компания с более полным участием в фестивале.',
        'У равных порядок меняется по кругу ' + everyMinutes(r) + ': список сдвигается на одну позицию.'
      ],
      rotationMin: r
    };
  }

  L.catalog = {
    rank: rank,
    score: score,
    fromExhibitors: fromExhibitors,
    fromProfile: fromProfile,
    normalize: normalize,
    stems: stems,
    ruleSteps: ruleSteps,
    PACK_RANK: JSON.parse(JSON.stringify(PACK_RANK))
  };
})();
