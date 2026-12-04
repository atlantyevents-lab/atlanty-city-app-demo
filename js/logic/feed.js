/* Лента v4: состояние, проверка и создание записей, ранжирование «Для вас», запросы и отклики, сохранения и скрытие.
   Правила: tz/dev/DEV_05_BUSINESS_RULES.md, разделы 6.1–6.4 и 7; tz/TZ_05_REWORK_V4.md, RW-FEED-01…10, RW-LEG-04, RW-LEG-05; решения D-62, D-72.
   Контракт сигнатур: qa/v4/LOGIC_API.md, раздел 4. Чистый модуль: без DOM, localStorage, Math.random и Date; «сейчас» всегда параметр now
   (абсолютные минуты от 25.02 00:00, FIX.logic.time). Подключать после time4.js и params.js. Очередь модерации, решения и журнал ведёт moderation.js
   на том же состоянии (подключать после этого файла). От модулей L1 и L2 модуль не зависит: «Круг» приходит функцией ctx.circleOk(authorId),
   профиль зрителя — ctx.profile, знакомство при отклике — ctx.sendIntro(from, to, context).

   Состояние st (JSON, без функций и дат), создаётся feed.createState(seed, opts):
     v, seed, edition { start, end } (по умолчанию 25.02–28.02),
     refs { tasks, labels, seek (id словарей), names { tasks, labels, seek } (названия для причин), profanity, sensitive, companyQuota },
     seq { post, queue, log }, posts: Post[], authors { id: { total, published, byDay { 'DD.MM': n }, warns, muteUntil } },
     saves { postId: [personId] }, responses { postId: [{ by, at, introId }] }, hiddenBy { personId: [postId] },
     modQueue (элементы очереди модерации) и modLog (журнал решений) — их пишут feed.enqueue и moderation.js.
   Запись Post — как в LOGIC_API, раздел 1, плюс служебные поля: publishedAt, title (у «Важного»), reqState у запросов
   ('open' → 'responded' → 'helped' | 'closed'), helpedBy. Виды записей: important, insight, request, pitch, photo, event, company.

   Допущения там, где DEV-05 не определяет (каждое продублировано в qa/v4/LOGIC_L3_REPORT.md):
   • «Первая запись автора» = у автора ещё нет ни одной опубликованной записи (иначе вторая запись при висящей первой обходила бы премодерацию).
   • Фазы: 25.02 — приезд весь день; 26–28.02 до feed.phase «daypart.evening_start» (18:00) — рабочий день, включая утро до 08:00; после — вечер; с 01.03 — после.
   • Множители фазы на R: «больше» ×1,3, «меньше» ×0,5 (таблица DEV-05 6.3 качественная); у рабочего дня запросы и инсайты усиливаются только при совпадении
     с задачами, записи без совпадения (кроме «Важного») ослабляются.
   • Питч «соответствует seek зрителя»: pitch.offerKind (что предлагает автор, id словаря «Ищу») входит в seek зрителя, либо pitch.seekWho входит в give зрителя.
   • Блок участия → метки: ctx.blockLabels { блок: [метки] }, по умолчанию id блока считается id метки.
   • Тег записи и поле task запроса образуют одно множество для сверки с целями на год.
   • Квоты D-62 считаются на издание (записи в состояниях кроме rejected и removed), для «Премиума» без деления на продукт и эксперта (в Post нет предмета записи).
   • Закреплённое «Важное» не фильтруется Кругом; то же верно для любых записей организаторов (организатор не входит ни в какую категорию билета).
   • Закрытый, помощный и просроченный запрос, прошедшее событие и скрытая зрителем запись из потока исчезают; архив (состояние st) их хранит. */
(function () {
  'use strict';
  var FIX = window.FIX = window.FIX || {};
  var L = FIX.logic = FIX.logic || {};

  /* ===================== справочные константы (в бою это ref) ===================== */

  var TYPES = ['important', 'insight', 'request', 'pitch', 'photo', 'event', 'company'];
  /* кто какие виды публикует (DEV-05 6.1) */
  var TYPES_BY_KIND = {
    organizer: ['important', 'insight', 'event', 'photo'],
    participant: ['insight', 'request', 'pitch', 'photo', 'event'],
    company: ['company']
  };
  var PACKAGES = ['expo', 'expo_plus', 'premium', 'partner'];
  /* D-62: число записей компании на издание по пакету */
  var REF_COMPANY_QUOTA = { expo: 0, expo_plus: 1, premium: 2, partner: 1 };
  /* какой ключ feed.max_chars ограничивает текст вида */
  var TEXT_LIMIT_KEY = { important: null, insight: 'insight', request: 'request_context', pitch: 'pitch', photo: 'caption', event: 'caption', company: 'insight' };

  function rev(s) { return s.split('').reverse().join(''); }
  /* Нецензурная лексика (RW-FEED-08, DEV-05 6.2): короткий список основ; совпадение по вхождению в слово после ё→е.
     Основы грубых слов записаны задом наперёд, чтобы исходник не содержал их открытым текстом; в бою список лежит в ref и правится модератором. */
  var REF_PROFANITY = ['идиот', 'дебил', 'кретин', 'тупиц', 'урод', 'мразь', 'сволоч', 'придурок', 'дурак']
    .concat(['йух', 'дзип', 'тялб', 'дялб', 'кадум', 'пулаз', 'родип', 'радип', 'хюлш', 'табе', 'лабе'].map(rev));
  /* Данные о здоровье и частной жизни (RW-LEG-05): совпадение по началу слова не отклоняет запись, а отправляет её в очередь проверки. */
  var REF_SENSITIVE = ['диагноз', 'болезн', 'заболева', 'болею', 'лечени', 'лечусь', 'онколог', 'депресси', 'инвалид', 'беременн',
    'психиатр', 'аборт', 'развод', 'любовниц', 'любовник', 'интимн', 'вероисповед', 'религи', 'суицид'];

  /* приоритет очереди модерации: жалоба, первая запись, фото, автофильтр (DEV-05 6.5); проверка записи компании идёт последней */
  var PRIORITY = { report: 1, person_report: 1, first_post: 2, photo: 3, autofilter: 4, company_pre: 5 };

  /* Веса ранга и уровни R из DEV-05 6.3 (формулы, не параметры реестра) */
  var W = { R: 0.45, F: 0.25, C: 0.15, D: 0.15 };
  var R_LEVEL = { match: 1, goal: 0.6, block: 0.5, other: 0.2 };
  var MULT = { more: 1.3, less: 0.5 };
  var PINNED_RANK = 2;
  var POPULAR_MIN = 3;
  var EPS = 1e-9;
  /* фазы мероприятия (DEV-05 6.3): виды, которым множитель на R «больше» или «меньше» */
  var PHASES = {
    before: { more: ['request'], moreMatched: [], less: ['company'], companyPerDay: 1 },
    arrival: { more: ['important', 'event', 'photo'], moreMatched: [], less: ['company'] },
    work: { more: ['important'], moreMatched: ['request', 'insight'], less: [], offTask: true },
    evening: { more: ['event', 'photo'], moreMatched: [], less: ['pitch'] },
    after: { more: ['important', 'insight', 'pitch'], moreMatched: [], less: ['event'] }
  };
  /* шаблоны «почему вы это видите»: те же ключи, что у подбора; подстановки только названия словарей */
  var WHY = {
    seek_give: ['Автор ищет то, что вы можете дать: «{x}»', 'Автор ищет то, что вы можете дать'],
    task_now: ['У вас в работе задача «{x}»', 'Запись по вашей задаче на ближайшие месяцы'],
    pitch_seek: ['Предложение по вашему запросу «{x}»', 'Предложение по вашему запросу'],
    goal_year: ['Совпадает с вашей целью на год: «{x}»', 'Совпадает с вашей целью на год'],
    block: ['Тема из ваших блоков: «{x}»', 'Тема из ваших блоков'],
    urgent: ['Срочное сообщение организаторов'],
    important: ['Важное сообщение организаторов'],
    pinned: ['Закреплено организаторами'],
    phase_before: ['До фестиваля: показываем запросы на подготовку'],
    phase_arrival: ['День приезда: показываем важное, приглашения и фото'],
    phase_work: ['Рабочий день: запросы по вашим задачам и инсайты после сессий'],
    phase_evening: ['Вечер: показываем события и фото'],
    phase_after: ['После фестиваля: итоги, инсайты и предложения о партнёрстве'],
    popular: ['Записью заинтересовались участники'],
    company_share: ['Записи компаний показываем не чаще одной из шести'],
    fresh: ['Недавняя запись в ленте']
  };

  /* ===================== мелкие помощники ===================== */

  function T() { return L.time; }
  function clone(v) { return v === undefined ? v : JSON.parse(JSON.stringify(v)); }
  function isNum(x) { return typeof x === 'number' && isFinite(x); }
  function has(arr, v) { return Array.isArray(arr) && arr.indexOf(v) >= 0; }
  function trim(s) { return typeof s === 'string' ? s.replace(/^\s+|\s+$/g, '') : ''; }
  function round6(x) { return Math.round(x * 1e6) / 1e6; }
  function needNow(now, where) {
    if (!isNum(now)) { throw new TypeError('feed.' + where + ': now должен быть числом (минуты от 25.02 00:00)'); }
    return now;
  }
  function pget(params, key) { return (params || L.params).get(key); }
  /* необязательный параметр: в реестре ключа может не быть */
  function popt(params, key, dflt) { try { return (params || L.params).get(key); } catch (e) { return dflt; } }
  function fail(code, extra) {
    var r = { ok: false, code: code };
    if (extra) { Object.keys(extra).forEach(function (k) { r[k] = extra[k]; }); }
    return r;
  }
  function dayKey(abs) { return T().dayOf(abs); }
  function intersects(a, b) {
    for (var i = 0; i < a.length; i++) { if (b.indexOf(a[i]) >= 0) { return a[i]; } }
    return null;
  }
  function pad(n, w) { var s = String(n); while (s.length < w) { s = '0' + s; } return s; }

  /* ===================== справочники и состояние ===================== */

  /* Справочники из данных демо (тонкий адаптер): действующие записи словарей без отключённых консолью */
  function refsFromFixtures(fx) {
    fx = fx || FIX;
    if (!fx.dict && !fx.DICT) { return null; }
    function list(kind) {
      if (fx.dict && fx.dict.list) { return fx.dict.list(kind) || []; }
      return (fx.DICT && fx.DICT[kind]) || [];
    }
    function ids(kind) { return list(kind).map(function (e) { return e.id; }); }
    function names(kind) {
      var m = {};
      list(kind).forEach(function (e) { m[e.id] = e.name || e.seek || e.give || e.id; });
      return m;
    }
    var seekNames = {};
    list('SEEK').forEach(function (e) { seekNames[e.id] = e.seek || e.name || e.id; });
    return { tasks: ids('TASKS'), labels: ids('LABELS'), seek: ids('SEEK'), names: { tasks: names('TASKS'), labels: names('LABELS'), seek: seekNames } };
  }

  function buildRefs(given) {
    var fx = refsFromFixtures(FIX) || { tasks: [], labels: [], seek: [], names: { tasks: {}, labels: {}, seek: {} } };
    var g = given || {};
    var names = clone(g.names || fx.names) || {};
    ['tasks', 'labels', 'seek'].forEach(function (k) { names[k] = names[k] || {}; });
    return {
      tasks: (g.tasks || fx.tasks).slice(),
      labels: (g.labels || fx.labels).slice(),
      seek: (g.seek || fx.seek).slice(),
      names: names,
      profanity: (g.profanity || REF_PROFANITY).slice(),
      sensitive: (g.sensitive || REF_SENSITIVE).slice(),
      companyQuota: clone(g.companyQuota || REF_COMPANY_QUOTA)
    };
  }

  var DEFAULT_EDITION = { start: '25.02', end: '28.02' };

  /* opts: { refs?, edition? }; seed хранится для воспроизводимости, на порядок ленты не влияет */
  function createState(seed, opts) {
    opts = opts || {};
    return {
      v: 1, seed: seed === undefined ? 0 : seed,
      edition: clone(opts.edition || DEFAULT_EDITION),
      refs: buildRefs(opts.refs),
      seq: { post: 0, queue: 0, log: 0 },
      posts: [], authors: {}, saves: {}, responses: {}, hiddenBy: {},
      modQueue: [], modLog: []
    };
  }

  function get(st, id) {
    for (var i = 0; i < st.posts.length; i++) { if (st.posts[i].id === id) { return st.posts[i]; } }
    return null;
  }
  function nextPostId(st) {
    var id;
    do { st.seq.post += 1; id = 'fq' + pad(st.seq.post, 3); } while (get(st, id));
    return id;
  }
  function authorRec(st, id) {
    if (!st.authors[id]) { st.authors[id] = { total: 0, published: 0, byDay: {}, warns: 0, muteUntil: null }; }
    return st.authors[id];
  }
  function normAuthor(a) {
    a = a || {};
    if (a.id === undefined || a.id === null || a.id === '') { throw new TypeError('feed: у автора нет id'); }
    return { id: a.id, kind: a.kind || a.authorKind, companyId: a.companyId, packageId: a.packageId };
  }

  /* ===================== фаза и свежесть ===================== */

  /* Фаза по таблице DEV-05 6.3: before — до 25.02; arrival — 25.02; work — 26–28.02 до начала вечера; evening — после; after — с 01.03 */
  function phase(now, edition, params) {
    var t = T(), ed = edition || DEFAULT_EDITION;
    var startAbs = t.abs(ed.start, '00:00');
    var endAbs = t.abs(ed.end, '00:00') + 1440;
    if (now < startAbs) { return 'before'; }
    if (now >= endAbs) { return 'after'; }
    if (Math.floor(now / 1440) === Math.floor(startAbs / 1440)) { return 'arrival'; }
    var eveningStart = t.toMin(popt(params, 'daypart.evening_start', '18:00'));
    return t.minOfDay(now) < eveningStart ? 'work' : 'evening';
  }
  /* τ свежести: в дни фестиваля короче, до и после длиннее (параметр feed.tau_h) */
  function tau(ph, params) {
    var v = pget(params, 'feed.tau_h');
    return (ph === 'before' || ph === 'after') ? v.other : v.event_days;
  }

  /* срок актуальности запроса: число — абсолютная минута, 'DD.MM' — до конца этого дня */
  function untilAbs(u) {
    if (isNum(u)) { return u; }
    if (typeof u === 'string' && /^\d\d\.\d\d$/.test(u)) { return T().abs(u, '00:00') + 1440; }
    return null;
  }
  function eventEnd(post, params) {
    var ev = post.event;
    if (!ev || !isNum(ev.start)) { return null; }
    if (isNum(ev.end)) { return ev.end; }
    return ev.start + popt(params, 'feed.event_visible_min', 60);
  }

  /* ===================== автофильтры (DEV-05 6.2) ===================== */

  var RE_EMAIL = /[A-Za-z0-9._%+\-]+@[A-Za-z0-9\-]+(?:\.[A-Za-z0-9\-]+)*\.[A-Za-z]{2,}/;
  var RE_PHONE = [
    /\+\d[\d\s\-().]{8,}\d/,                                                        // международный формат с плюсом
    /(^|[^\d])[78][\s\-]?\(?\d{3}\)?[\s\-]?\d{3}[\s\-]?\d{2}[\s\-]?\d{2}(?!\d)/,    // 8 999 123-45-67, 89991234567
    /(^|[^\d])\(?\d{3}\)?[\s\-.]\d{3}[\s\-.]\d{2}[\s\-.]\d{2}(?!\d)/,               // 999 123 45 67
    /(^|[^\d])\(?\d{3}\)?[\s\-.]\d{3}[\s\-.]\d{4}(?!\d)/                            // 999-123-4567
    /* сплошная цепочка цифр не считается телефоном: ИНН, ОГРН и артикулы — обычные числа (F-07) */
  ];
  var TLD = 'ru|com|org|net|io|me|su|info|biz|co|ua|by|kz|app|dev|ly|gl|tv|xyz|online|site|shop|store|cc|pro|tech|club|top|рф';
  var RE_LINK = [
    /https?:\/\//i, /(^|[^A-Za-z0-9])www\./i, /(^|[^A-Za-z0-9])t\.me\//i,
    /* домен «имя.зона»: метки могут быть кириллическими (вектор-логистика.рф), зона — из словаря TLD целиком в одном регистре */
    new RegExp('(^|[^A-Za-zА-Яа-яЁё0-9\\-.@])(?:[A-Za-zА-Яа-яЁё0-9][A-Za-zА-Яа-яЁё0-9\\-]*\\.)+(?:' + TLD + ')(?![A-Za-zА-Яа-яЁё0-9])', 'i')
  ];
  var RE_HANDLE = /(^|[^A-Za-z0-9_@.])@[A-Za-z][A-Za-z0-9_]{2,31}(?![A-Za-z0-9_])/;
  /* цены и промокоды в питче (RW-FEED-03): сумма с валютой либо слова про цену и промокод */
  var RE_PRICE = [
    /\d[\d\s.,]*\s*(?:₽|руб(?:лей|ля|ль|лям|лях|\.)?(?![а-яё])|р\.|тыс\.?\s*р|usd|eur|\$|€|долл|евро)/i,
    /(?:₽|\$|€)\s*\d/,
    /(^|[^а-яёa-z])(?:цена|цены|цене|цену|ценой|ценах|ценам|ценами|стоимост|прайс|скидк|скидо|промокод|промо-код|купон)/i
  ];

  function anyRe(list, s) { for (var i = 0; i < list.length; i++) { if (list[i].test(s)) { return true; } } return false; }
  function words(s) { return String(s || '').toLowerCase().replace(/ё/g, 'е').split(/[^a-zа-я0-9]+/).filter(function (w) { return w; }); }
  function wordHit(s, stems, prefixOnly) {
    var ws = words(s);
    for (var i = 0; i < ws.length; i++) {
      for (var j = 0; j < stems.length; j++) {
        var at = ws[i].indexOf(stems[j]);
        if (prefixOnly ? at === 0 : at >= 0) { return true; }
      }
    }
    return false;
  }

  /* свободные тексты черновика: поле → строка */
  function textFields(draft) {
    var out = [];
    function add(field, v) { if (typeof v === 'string' && v) { out.push({ field: field, value: v }); } }
    add('title', draft.title); add('text', draft.text); add('context', draft.context);
    if (draft.pitch) { add('pitch.who', draft.pitch.who); add('pitch.offer', draft.pitch.offer); }
    if (draft.event) { add('event.place', draft.event.place); }
    return out;
  }
  function firstField(fields, test) {
    for (var i = 0; i < fields.length; i++) { if (test(fields[i].value)) { return fields[i].field; } }
    return null;
  }

  /* ===================== проверка и создание записи ===================== */

  function quotaTable(st, params) { return popt(params, 'feed.company_quota', null) || st.refs.companyQuota || REF_COMPANY_QUOTA; }
  function quotaUsed(st, companyId) {
    var n = 0;
    st.posts.forEach(function (p) {
      if (p.type === 'company' && p.companyId === companyId && p.state !== 'rejected' && p.state !== 'removed') { n += 1; }
    });
    return n;
  }
  function limitChars(type, params) {
    var key = TEXT_LIMIT_KEY[type];
    return key ? pget(params, 'feed.max_chars')[key] : null;
  }
  function photoList(draft) { return Array.isArray(draft.photos) ? draft.photos : []; }

  /* Структура по виду: обязательные поля, длины, словарные id, фото. Возвращает отказ или null. */
  function checkStructure(st, draft, type, now, params) {
    var refs = st.refs, f = [];
    var text = trim(draft.text), pitch = draft.pitch || {};
    // 1. обязательные поля
    if (type === 'important' || type === 'insight' || type === 'company') {
      if (!text) { f.push('text'); }
    } else if (type === 'request') {
      if (!draft.seek) { f.push('seek'); }
      if (draft.until === undefined || draft.until === null || draft.until === '') { f.push('until'); }
    } else if (type === 'pitch') {
      if (!trim(pitch.who)) { f.push('pitch.who'); }
      if (!pitch.seekWho) { f.push('pitch.seekWho'); }
      if (!trim(pitch.offer)) { f.push('pitch.offer'); }
    } else if (type === 'photo') {
      if (photoList(draft).length === 0) { f.push('photos'); }
    } else if (type === 'event') {
      if (!text) { f.push('text'); }
      if (!draft.event || !isNum(draft.event.start)) { f.push('event.start'); }
      if (!draft.event || !trim(draft.event.place)) { f.push('event.place'); }
    }
    if (f.length) { return fail('required_missing', { fields: f }); }
    // 2. значения срока и времени события
    if (type === 'request') {
      var ua = untilAbs(draft.until);
      if (ua === null || ua <= now) { return fail('validation_failed', { fields: ['until'] }); }
    }
    if (type === 'event' && draft.event.start < now) { return fail('validation_failed', { fields: ['event.start'] }); }
    // 3. длины
    var limit = limitChars(type, params);
    if (limit !== null) {
      if (text.length > limit) { f.push('text'); }
      if (type === 'request' && trim(draft.context).length > limit) { f.push('context'); }
      if (type === 'pitch' && trim(pitch.offer).length > limit) { f.push('pitch.offer'); }
    }
    if (f.length) { return fail('too_long', { fields: f, limit: limit }); }
    // 4. словарные id: теги, задача, «Ищу»
    var tags = draft.tags === undefined ? [] : draft.tags;
    var bad = [];
    if (!Array.isArray(tags) || tags.length > pget(params, 'feed.tags_max')) { bad.push('tags'); }
    else if (tags.some(function (t) { return !has(refs.tasks, t) && !has(refs.labels, t); })) { bad.push('tags'); }
    if (draft.task !== undefined && draft.task !== null && !has(refs.tasks, draft.task)) { bad.push('task'); }
    if (type === 'request' && !has(refs.seek, draft.seek)) { bad.push('seek'); }
    if (type === 'pitch' && !has(refs.seek, pitch.seekWho)) { bad.push('pitch.seekWho'); }
    if (bad.length) { return fail('tags_invalid', { fields: bad }); }
    // 5. фото
    var photos = photoList(draft);
    if (photos.length > pget(params, 'feed.photos_max')) { return fail('photos_limit', { fields: ['photos'] }); }
    var maxMb = pget(params, 'feed.photo_max_mb');
    var big = photos.some(function (p) {
      if (p && typeof p === 'object') {
        if (isNum(p.mb) && p.mb > maxMb) { return true; }
        if (isNum(p.bytes) && p.bytes > maxMb * 1024 * 1024) { return true; }
      }
      return false;
    });
    if (big) { return fail('photo_too_big', { fields: ['photos'], limitMb: maxMb }); }
    return null;
  }

  /* feed.validate(st, draft, author, now) → { ok: true, queue?: 'premod'|'review', reasons? } | { ok: false, code, fields? }
     Порядок проверок: вид и автор → пауза автора → лимиты (суточный, квота D-62) → структура → контакты → грубая лексика → цены в питче. */
  function validate(st, draft, author, now, opts) {
    needNow(now, 'validate');
    var params = (opts && opts.params) || L.params;
    var a = normAuthor(author);
    if (!draft || typeof draft !== 'object') { return fail('validation_failed', { fields: ['draft'] }); }
    var type = draft.type;
    if (TYPES.indexOf(type) < 0 || (TYPES_BY_KIND[a.kind] || []).indexOf(type) < 0) { return fail('forbidden_type', { fields: ['type'] }); }
    var rec = st.authors[a.id] || null;
    if (rec && isNum(rec.muteUntil) && rec.muteUntil > now) { return fail('forbidden', { reason: 'muted', until: rec.muteUntil }); }
    if (a.kind === 'participant') {
      var limit = pget(params, 'feed.posts_per_day');
      var used = rec ? (rec.byDay[dayKey(now)] || 0) : 0;
      if (used >= limit) { return fail('daily_limit', { limit: limit, used: used }); }
    }
    if (a.kind === 'company') {
      var miss = [];
      if (!a.companyId) { miss.push('companyId'); }
      if (!has(PACKAGES, a.packageId)) { miss.push('packageId'); }
      if (miss.length) { return fail('required_missing', { fields: miss }); }
      var quota = quotaTable(st, params)[a.packageId];
      var usedQ = quotaUsed(st, a.companyId);
      if (usedQ >= quota) { return fail('quota_exceeded', { quota: quota, used: usedQ, packageId: a.packageId }); }
    }
    var bad = checkStructure(st, draft, type, now, params);
    if (bad) { return bad; }
    var fields = textFields(draft), hit;
    if ((hit = firstField(fields, function (s) { return RE_EMAIL.test(s); }))) { return fail('contains_email', { fields: [hit] }); }
    if ((hit = firstField(fields, function (s) { return anyRe(RE_PHONE, s); }))) { return fail('contains_phone', { fields: [hit] }); }
    if ((hit = firstField(fields, function (s) { return anyRe(RE_LINK, s); }))) { return fail('contains_link', { fields: [hit] }); }
    if ((hit = firstField(fields, function (s) { return RE_HANDLE.test(s); }))) { return fail('contains_handle', { fields: [hit] }); }
    if ((hit = firstField(fields, function (s) { return wordHit(s, st.refs.profanity, false); }))) { return fail('profanity', { fields: [hit] }); }
    if (type === 'pitch' && (hit = firstField(fields, function (s) { return anyRe(RE_PRICE, s); }))) { return fail('price_in_pitch', { fields: [hit] }); }
    // очередь: первая запись — премодерация; запись компании и слова про здоровье и частную жизнь — проверка
    var reasons = [], queue = null;
    if (a.kind === 'participant' && pget(params, 'feed.first_post_premoderation') && !(rec && rec.published > 0)) {
      queue = 'premod'; reasons.push('first_post');
      if (photoList(draft).length > 0) { reasons.push('photo'); }
    }
    if (a.kind === 'company') { queue = queue || 'review'; reasons.push('company_pre'); }
    if (a.kind !== 'organizer' && firstField(fields, function (s) { return wordHit(s, st.refs.sensitive, true); })) {
      queue = queue || 'review'; reasons.push('autofilter');
    }
    return queue ? { ok: true, queue: queue, reasons: reasons } : { ok: true };
  }

  /* элемент очереди модерации (comms.moderation_queue): приоритет по источнику; срок считает moderation.js по createdAt */
  function enqueue(st, spec, now) {
    needNow(now, 'enqueue');
    st.seq.queue += 1;
    var reasons = (spec.reasons && spec.reasons.length ? spec.reasons : [spec.source]).slice();
    var priority = 99;
    reasons.forEach(function (r) { if (PRIORITY[r] !== undefined && PRIORITY[r] < priority) { priority = PRIORITY[r]; } });
    var source = spec.source || reasons[0];
    var item = {
      id: 'mq' + pad(st.seq.queue, 3), targetKind: spec.targetKind, targetId: spec.targetId, source: source, reasons: reasons, priority: priority,
      authorId: spec.authorId === undefined ? null : spec.authorId, createdAt: now, state: 'pending', count: spec.count || 1,
      reportReasons: (spec.reportReasons || []).slice(), reporters: (spec.reporters || []).slice(), alertedAt: null, resolvedAt: null
    };
    st.modQueue.push(item);
    return item;
  }

  /* feed.create(st, draft, author, now) → { ok, post, queue, item? } | отказ validate */
  function create(st, draft, author, now, opts) {
    var v = validate(st, draft, author, now, opts);
    if (!v.ok) { return v; }
    var a = normAuthor(author), type = draft.type;
    var tags = [];
    (draft.tags || []).forEach(function (t) { if (tags.indexOf(t) < 0) { tags.push(t); } });
    var photos = photoList(draft).map(function (p) { return (p && typeof p === 'object') ? p.id : p; });
    var text = trim(draft.text);
    if (!text && type === 'pitch') { text = trim(draft.pitch.offer); }
    if (!text && type === 'request') { text = trim(draft.context); }
    var post = {
      id: nextPostId(st), type: type, authorId: a.id, authorKind: a.kind, text: text, tags: tags, photos: photos,
      createdAt: now, publishedAt: null, state: v.queue ? 'pending' : 'published',
      pinned: type === 'important' && !!draft.pinned, urgent: type === 'important' && !!draft.urgent,
      saves: 0, responses: 0, reports: 0
    };
    if (a.kind === 'company') { post.companyId = a.companyId; post.packageId = a.packageId; }
    if (type === 'important' && trim(draft.title)) { post.title = trim(draft.title); }
    if (draft.seek !== undefined && draft.seek !== null) { post.seek = draft.seek; }
    if (draft.task !== undefined && draft.task !== null) { post.task = draft.task; }
    if (type === 'request') {
      if (trim(draft.context)) { post.context = trim(draft.context); }
      post.until = draft.until; post.reqState = 'open';
    }
    if (type === 'pitch') { post.pitch = clone(draft.pitch); }
    if (type === 'event') { post.event = clone(draft.event); }
    var rec = authorRec(st, a.id);
    rec.total += 1;
    rec.byDay[dayKey(now)] = (rec.byDay[dayKey(now)] || 0) + 1;
    if (!v.queue) { post.publishedAt = now; rec.published += 1; }
    st.posts.push(post);
    var item = null;
    if (v.queue) { item = enqueue(st, { targetKind: 'post', targetId: post.id, source: v.reasons[0], reasons: v.reasons, authorId: a.id }, now); }
    return {
      ok: true, post: post, queue: v.queue || null, item: item,
      ae: { name: 'feed_post_published', props: { type: type, state: post.state, photos: photos.length } }
    };
  }

  /* Загрузка готовых записей (например из fromFixtures) в состояние: счётчики авторов и суточный счётчик учитывают их. */
  function normPost(p) {
    var q = clone(p);
    q.tags = q.tags || []; q.photos = q.photos || [];
    q.saves = q.saves || 0; q.responses = q.responses || 0; q.reports = q.reports || 0;
    q.state = q.state || 'published';
    if (q.type === 'request' && !q.reqState) { q.reqState = 'open'; }
    if (q.state === 'published' && !isNum(q.publishedAt)) { q.publishedAt = q.createdAt; }
    return q;
  }
  function load(st, posts) {
    var n = 0;
    (posts || []).forEach(function (p) {
      var q = normPost(p);
      if (get(st, q.id)) { return; }
      st.posts.push(q); n += 1;
      var rec = authorRec(st, q.authorId);
      rec.total += 1;
      if (q.state === 'published') { rec.published += 1; }
      if (q.authorKind === 'participant' && isNum(q.createdAt)) { rec.byDay[dayKey(q.createdAt)] = (rec.byDay[dayKey(q.createdAt)] || 0) + 1; }
    });
    return { ok: true, count: n };
  }

  /* Переходы состояния записи (используют модерация и срок): pending → published | rejected | hidden; published → hidden | removed | expired;
     hidden → published | removed. Публикация пишет publishedAt и счётчик автора, отказ — rejectCode. */
  var TRANSITIONS = {
    pending: ['published', 'rejected', 'hidden'],
    published: ['hidden', 'removed', 'expired'],
    hidden: ['published', 'removed']
  };
  function setPostState(st, postId, state, now, code) {
    var p = get(st, postId);
    if (!p) { return fail('not_found'); }
    if (!has(TRANSITIONS[p.state] || [], state)) { return fail('invalid_state', { from: p.state, to: state }); }
    var was = p.state;
    p.state = state;
    if (state === 'published') {
      if (!isNum(p.publishedAt)) { p.publishedAt = now; }
      if (was === 'pending') { authorRec(st, p.authorId).published += 1; }
    }
    if ((state === 'rejected' || state === 'removed' || state === 'hidden') && code) { p.rejectCode = code; }
    return { ok: true, post: p, from: was };
  }

  /* ===================== ранжирование «Для вас» ===================== */

  function isUnhideable(p) { return p.type === 'important' || p.packageId === 'partner' || p.locked === true; }
  function isPinned(p) { return p.type === 'important' && !!p.pinned; }
  function bypassesCircle(p) { return p.type === 'important' || p.authorKind === 'organizer'; }
  function tagsOf(p) {
    var t = (p.tags || []).slice();
    if (p.task && t.indexOf(p.task) < 0) { t.push(p.task); }
    return t;
  }
  function labelsOfBlocks(blocks, map) {
    var out = [];
    (blocks || []).forEach(function (b) {
      var ls = map && map[b] ? map[b] : [b];
      ls.forEach(function (l) { if (out.indexOf(l) < 0) { out.push(l); } });
    });
    return out;
  }
  /* питч «соответствует seek зрителя»: что предлагает автор входит в «Ищу» зрителя, либо кого ищет автор входит в «Могу дать» зрителя */
  function pitchMatch(post, give, seek) {
    var pt = post.pitch || {};
    if (pt.offerKind && has(seek, pt.offerKind)) { return { key: 'pitch_seek', id: pt.offerKind }; }
    var sw = pt.seekWho || post.seek;
    if (sw && has(give, sw)) { return { key: 'seek_give', id: sw }; }
    return null;
  }
  /* R и список сработавших сигналов (по убыванию веса): seek_give, task_now, pitch_seek, goal_year, block */
  function relevance(post, profile, blockLabels) {
    var give = profile.give || [], seek = profile.seek || [];
    var goals = (profile.goalsYear || []).map(function (g) { return g && g.task; });
    var taskNow = profile.taskNow && profile.taskNow.task;
    var R = R_LEVEL.other, keys = [], ids = {}, m;
    if (post.type === 'request') {
      if (post.seek && has(give, post.seek)) { keys.push('seek_give'); ids.seek_give = post.seek; R = R_LEVEL.match; }
      if (taskNow && post.task === taskNow) { keys.push('task_now'); ids.task_now = taskNow; R = R_LEVEL.match; }
    } else if (post.type === 'pitch') {
      m = pitchMatch(post, give, seek);
      if (m) { keys.push(m.key); ids[m.key] = m.id; R = R_LEVEL.match; }
    }
    var tags = tagsOf(post), g = intersects(tags, goals), b = intersects(tags, blockLabels);
    if (g) { keys.push('goal_year'); ids.goal_year = g; R = Math.max(R, R_LEVEL.goal); }
    if (b) { keys.push('block'); ids.block = b; R = Math.max(R, R_LEVEL.block); }
    return { R: R, keys: keys, ids: ids };
  }
  function typeMult(post, cfg, matched) {
    var t = post.type;
    if (cfg.more.indexOf(t) >= 0) { return { m: MULT.more, boost: true }; }
    if (matched && cfg.moreMatched.indexOf(t) >= 0) { return { m: MULT.more, boost: true }; }
    if (cfg.less.indexOf(t) >= 0) { return { m: MULT.less, boost: false }; }
    if (cfg.offTask && !matched && t !== 'important') { return { m: MULT.less, boost: false }; }
    return { m: 1, boost: false };
  }
  function fillWhy(key, id, names) {
    var tpl = WHY[key], kind = (key === 'seek_give' || key === 'pitch_seek') ? 'seek' : (key === 'block' ? 'labels' : 'tasks');
    var nm = (id && names && names[kind] && names[kind][id]) || '';
    if (tpl.length > 1) { return nm ? tpl[0].replace('{x}', nm) : tpl[1]; }
    return tpl[0];
  }
  /* причины для одной записи: до match.reasons штук, только шаблоны и названия словарей (в тексте нет значений свободных полей профиля) */
  function whyOf(post, item, ph, names, maxN) {
    var keys = [];
    if (isPinned(post)) { keys = (post.urgent ? ['urgent'] : []).concat(['important', 'pinned']); }
    else {
      if (post.type === 'important') { keys.push(post.urgent ? 'urgent' : 'important'); }
      keys = keys.concat(item.keys);
      if (item.boost) { keys.push('phase_' + ph); }
      if (item.popular) { keys.push('popular'); }
      if (post.type === 'company') { keys.push('company_share'); }
      keys.push('fresh');
    }
    var out = [], seen = {};
    keys.forEach(function (k) {
      if (seen[k] || out.length >= maxN) { return; }
      seen[k] = true;
      out.push({ key: k, text: fillWhy(k, item.ids ? item.ids[k] : null, names) });
    });
    return out;
  }

  function seedEntry(e) {
    if (typeof e === 'string') { return { authorId: e, type: null, company: false }; }
    return { authorId: e.authorId, type: e.type || null, company: e.authorKind === 'company' || e.type === 'company' };
  }
  function runLen(tail, c) {
    var n = 0;
    for (var i = tail.length - 1; i >= 0; i--) {
      var e = tail[i];
      if (e.authorId === c.post.authorId && (e.type === null || c.post.type === null || e.type === c.post.type)) { n += 1; } else { break; }
    }
    return n;
  }
  function companiesIn(tail, k) {
    var n = 0;
    for (var i = Math.max(0, tail.length - k); i < tail.length; i++) { if (tail[i].company) { n += 1; } }
    return n;
  }

  /* feed.rank(st, viewer, posts, ctx) → [{ post, rank, why: [{ key, text }] }]
     ctx: { now, profile, circleOk(authorId), seenAuthors?, params?, blockLabels?, edition?, debug? }.
     Порядок: закреплённое «Важное» → остальное по rank = 0,45·R + 0,25·F + 0,15·C + 0,15·D с жадной сборкой, где D зависит от уже выбранных подряд
     (не больше author_run_max подряд от автора, записей компаний не больше n из of подряд идущих). rank — оценка на момент выбора, порядок задаёт позиция.
     Функция чистая: st и posts не меняются; значения R и rank наружу к участнику не выдаются (только why).
     ctx.debug добавляет к строке parts { R (релевантность до множителя фазы), mult (множитель фазы), F, C, D } для журнала подбора и тестов. */
  function rank(st, viewer, posts, ctx) {
    ctx = ctx || {};
    var params = ctx.params || L.params;
    var now = needNow(ctx.now, 'rank');
    var vid = (viewer && typeof viewer === 'object') ? viewer.id : viewer;
    var profile = ctx.profile || ((viewer && typeof viewer === 'object') ? viewer : {});
    var ph = phase(now, ctx.edition || st.edition, params);
    var cfg = PHASES[ph], tauH = tau(ph, params);
    var hidden = (st.hiddenBy && st.hiddenBy[vid]) || [];
    var blockLabels = labelsOfBlocks(profile.blocks, ctx.blockLabels);
    var runMax = pget(params, 'feed.diversity.author_run_max');
    var share = pget(params, 'feed.company_share');
    var maxWhy = Math.max(1, Math.min(pget(params, 'match.reasons'), 2));
    var list = posts || st.posts;

    // 1. кто виден: состояние, срок, скрытие зрителем
    var pinned = [], cands = [];
    list.forEach(function (p) {
      var own = p.authorId === vid;
      if (p.state === 'pending') { if (!own) { return; } }
      else if (p.state !== 'published') { return; }
      if (has(hidden, p.id) && !isUnhideable(p)) { return; }
      if (p.type === 'request') {
        if (p.reqState === 'closed' || p.reqState === 'helped') { return; }
        var ua = untilAbs(p.until);
        if (ua !== null && ua <= now) { return; }
      }
      if (p.type === 'event') {
        var ee = eventEnd(p, params);
        if (ee !== null && ee <= now) { return; }
      }
      if (isPinned(p)) { pinned.push(p); return; }
      // Круг: ко всему, кроме закреплённого и записей организаторов; свои записи зритель видит всегда
      if (!own && !bypassesCircle(p) && typeof ctx.circleOk === 'function' && !ctx.circleOk(p.authorId)) { return; }
      cands.push(p);
    });

    // 2. закреплённое «Важное»: срочное выше, затем новее
    pinned.sort(function (a, b) {
      if (!!a.urgent !== !!b.urgent) { return a.urgent ? -1 : 1; }
      if (a.createdAt !== b.createdAt) { return b.createdAt - a.createdAt; }
      return a.id < b.id ? -1 : (a.id > b.id ? 1 : 0);
    });

    // 3. R, F, C и «базовая» часть ранга
    var maxSig = 0;
    cands.forEach(function (p) { maxSig = Math.max(maxSig, (p.saves || 0) + (p.responses || 0)); });
    var items = cands.map(function (p) {
      var rel = relevance(p, profile, blockLabels);
      var matched = rel.R > R_LEVEL.other;
      var tm = typeMult(p, cfg, matched);
      var age = Math.max(0, now - (isNum(p.createdAt) ? p.createdAt : now)) / 60;
      var F = Math.exp(-age / tauH);
      var sig = (p.saves || 0) + (p.responses || 0);
      var C = maxSig > 0 ? Math.log(1 + sig) / Math.log(1 + maxSig) : 0;
      return {
        post: p, R: rel.R, F: F, C: C, keys: rel.keys, ids: rel.ids, boost: tm.boost, mult: tm.m,
        popular: sig >= POPULAR_MIN && C >= 0.5, company: p.type === 'company' || p.authorKind === 'company',
        base: W.R * rel.R * tm.m + W.F * F + W.C * C
      };
    });
    items.sort(function (a, b) {
      if (Math.abs(a.base - b.base) > EPS) { return b.base - a.base; }
      if (a.post.createdAt !== b.post.createdAt) { return b.post.createdAt - a.post.createdAt; }
      return a.post.id < b.post.id ? -1 : (a.post.id > b.post.id ? 1 : 0);
    });
    // до фестиваля записей компаний не больше N на день создания (DEV-05 6.3, таблица фаз)
    if (cfg.companyPerDay) {
      var perDay = {};
      items = items.filter(function (it) {
        if (!it.company) { return true; }
        var d = dayKey(it.post.createdAt);
        perDay[d] = (perDay[d] || 0) + 1;
        return perDay[d] <= cfg.companyPerDay;
      });
    }

    // 4. жадная сборка с разнообразием (D) и ограничениями; сначала ослабляется доля компаний, затем длина серии автора
    var tail = (ctx.seenAuthors || []).map(seedEntry);
    pinned.forEach(function (p) { tail.push({ authorId: p.authorId, type: p.type, company: false }); });
    var rem = items.slice(), order = [];
    while (rem.length) {
      var pick = -1, pickRank = -1, pickD = 0;
      for (var pass = 0; pass < 3 && pick < 0; pass++) {
        for (var i = 0; i < rem.length; i++) {
          var c = rem[i], run = runLen(tail, c);
          if (pass < 2 && run >= runMax) { continue; }
          if (pass < 1 && c.company && companiesIn(tail, share.of - 1) >= share.n) { continue; }
          var D = 1 - Math.min(1, run / runMax);
          var rk = c.base + W.D * D;
          if (pick < 0 || rk > pickRank + EPS) { pick = i; pickRank = rk; pickD = D; }
        }
      }
      var chosen = rem.splice(pick, 1)[0];
      chosen.D = pickD; chosen.rank = pickRank;
      order.push(chosen);
      tail.push({ authorId: chosen.post.authorId, type: chosen.post.type, company: chosen.company });
    }

    // 5. результат: закреплённое, затем поток
    var out = [];
    pinned.forEach(function (p) {
      out.push({ post: p, rank: PINNED_RANK, why: whyOf(p, { keys: [], ids: {} }, ph, st.refs.names, maxWhy) });
    });
    order.forEach(function (it) {
      var row = { post: it.post, rank: round6(it.rank), why: whyOf(it.post, it, ph, st.refs.names, maxWhy) };
      if (ctx.debug) { row.parts = { R: round6(it.R), F: round6(it.F), C: round6(it.C), D: round6(it.D), mult: it.mult }; }
      out.push(row);
    });
    return out;
  }

  /* feed.why(st, viewer, post, ctx) → причины для одной записи («Почему вы это видите» по нажатию), те же шаблоны, что у rank */
  function why(st, viewer, post, ctx) {
    ctx = ctx || {};
    var params = ctx.params || L.params;
    var now = needNow(ctx.now, 'why');
    var profile = ctx.profile || ((viewer && typeof viewer === 'object') ? viewer : {});
    var ph = phase(now, ctx.edition || st.edition, params);
    var rel = relevance(post, profile, labelsOfBlocks(profile.blocks, ctx.blockLabels));
    var tm = typeMult(post, PHASES[ph], rel.R > R_LEVEL.other);
    var sig = (post.saves || 0) + (post.responses || 0);
    var item = { keys: rel.keys, ids: rel.ids, boost: tm.boost, popular: sig >= POPULAR_MIN };
    return whyOf(post, item, ph, st.refs.names, Math.max(1, Math.min(pget(params, 'match.reasons'), 2)));
  }

  /* ===================== запросы: отклик, «Помогло», закрытие, срок ===================== */

  /* feed.respond(st, postId, responderId, ctx): отклик создаёт знакомство через ctx.sendIntro(from, to, context) и увеличивает responses.
     Отказ знакомства (limit_recipient_day и другие) возвращается как есть, состояние не меняется. ctx.now — время отклика и проверка срока. */
  function respond(st, postId, responderId, ctx) {
    ctx = ctx || {};
    var p = get(st, postId);
    if (!p) { return fail('not_found'); }
    if (p.type !== 'request') { return fail('forbidden_type'); }
    if (p.authorId === responderId) { return fail('forbidden', { reason: 'self' }); }
    if (p.state !== 'published' || p.reqState === 'helped' || p.reqState === 'closed') { return fail('invalid_state', { reqState: p.reqState }); }
    var ua = untilAbs(p.until);
    if (isNum(ctx.now) && ua !== null && ua <= ctx.now) { return fail('request_expired'); }
    var list = st.responses[postId] || [];
    for (var i = 0; i < list.length; i++) { if (list[i].by === responderId) { return fail('conflict', { reason: 'already_responded' }); } }
    var intro = null, introId = null;
    if (typeof ctx.sendIntro === 'function') {
      var res = ctx.sendIntro(responderId, p.authorId, { kind: 'request', postId: p.id, seek: p.seek || null, task: p.task || null });
      if (res && res.ok === false) { return fail(res.code || 'conflict', { intro: res }); }
      intro = res || null;
      introId = (res && (res.introId || (res.intro && res.intro.id))) || null;
    }
    list.push({ by: responderId, at: isNum(ctx.now) ? ctx.now : null, introId: introId });
    st.responses[postId] = list;
    p.responses = list.length;
    if (p.reqState === 'open') { p.reqState = 'responded'; }
    return { ok: true, post: p, intro: intro, ae: { name: 'request_state_changed', props: { state: 'responded' } } };
  }

  /* feed.markHelped(st, postId, byId[, responderId]): только автор; helperId — кому засчитан отклик (по умолчанию первый откликнувшийся) */
  function markHelped(st, postId, byId, responderId) {
    var p = get(st, postId);
    if (!p) { return fail('not_found'); }
    if (p.type !== 'request') { return fail('forbidden_type'); }
    if (p.authorId !== byId) { return fail('forbidden', { reason: 'not_author' }); }
    if (p.reqState !== 'open' && p.reqState !== 'responded') { return fail('invalid_state', { reqState: p.reqState }); }
    var list = st.responses[postId] || [];
    var helper = null;
    if (responderId !== undefined && responderId !== null) {
      if (!list.some(function (r) { return r.by === responderId; })) { return fail('validation_failed', { fields: ['responderId'] }); }
      helper = responderId;
    } else if (list.length) { helper = list[0].by; }
    p.reqState = 'helped'; p.helpedBy = helper;
    return { ok: true, post: p, helperId: helper, ae: { name: 'request_state_changed', props: { state: 'helped' } } };
  }

  /* feed.close(st, postId, byId): автор закрывает запрос; отклики после этого скрыты */
  function close(st, postId, byId) {
    var p = get(st, postId);
    if (!p) { return fail('not_found'); }
    if (p.type !== 'request') { return fail('forbidden_type'); }
    if (p.authorId !== byId) { return fail('forbidden', { reason: 'not_author' }); }
    if (p.reqState !== 'open' && p.reqState !== 'responded') { return fail('invalid_state', { reqState: p.reqState }); }
    p.reqState = 'closed';
    return { ok: true, post: p, ae: { name: 'request_state_changed', props: { state: 'closed' } } };
  }

  /* feed.responses(st, postId, byId): отклики видит только автор и только пока запрос не закрыт */
  function responsesOf(st, postId, byId) {
    var p = get(st, postId);
    if (!p) { return fail('not_found'); }
    if (p.authorId !== byId) { return fail('forbidden', { reason: 'not_author' }); }
    if (p.reqState === 'closed') { return { ok: true, hidden: true, responses: [] }; }
    return { ok: true, hidden: false, responses: clone(st.responses[postId] || []) };
  }

  /* feed.expire(st, now): запросы с истёкшим сроком закрываются по сроку (помогло остаётся помогло), прошедшие события уходят в состояние expired */
  function expire(st, now, opts) {
    needNow(now, 'expire');
    var params = (opts && opts.params) || L.params;
    var ids = [];
    st.posts.forEach(function (p) {
      if (p.state !== 'published') { return; }
      var gone = false;
      if (p.type === 'request') {
        var ua = untilAbs(p.until);
        if (ua !== null && ua <= now) {
          gone = true;
          if (p.reqState === 'open' || p.reqState === 'responded') { p.reqState = 'closed'; }
        }
      } else if (p.type === 'event') {
        var ee = eventEnd(p, params);
        if (ee !== null && ee <= now) { gone = true; }
      }
      if (gone) { p.state = 'expired'; ids.push(p.id); }
    });
    return { ok: true, expired: ids };
  }

  /* ===================== сохранения и скрытие ===================== */

  /* feed.save(st, postId, personId): одно сохранение от человека; автор свою запись не сохраняет (не накручивает счётчик) */
  function save(st, postId, personId) {
    var p = get(st, postId);
    if (!p) { return fail('not_found'); }
    if (p.state !== 'published') { return fail('invalid_state', { state: p.state }); }
    if (p.authorId === personId) { return fail('forbidden', { reason: 'self' }); }
    var list = st.saves[postId] || (st.saves[postId] = []);
    if (list.indexOf(personId) >= 0) { return { ok: true, post: p, saves: p.saves, added: false }; }
    list.push(personId);
    p.saves = list.length;
    return { ok: true, post: p, saves: p.saves, added: true };
  }
  function unsave(st, postId, personId) {
    var p = get(st, postId);
    if (!p) { return fail('not_found'); }
    var list = st.saves[postId] || [], i = list.indexOf(personId);
    if (i < 0) { return { ok: true, post: p, saves: p.saves, removed: false }; }
    list.splice(i, 1);
    p.saves = list.length;
    return { ok: true, post: p, saves: p.saves, removed: true };
  }
  /* feed.hide(st, postId, personId): зритель скрывает запись у себя; «Важное» организаторов и записи партнёров остаются в ленте всегда (RW-FEED-02, D-35) */
  function hide(st, postId, personId) {
    var p = get(st, postId);
    if (!p) { return fail('not_found'); }
    if (isUnhideable(p)) { return fail('forbidden', { reason: 'unhideable' }); }
    var list = st.hiddenBy[personId] || (st.hiddenBy[personId] = []);
    if (list.indexOf(postId) < 0) { list.push(postId); }
    return { ok: true, post: p };
  }

  /* ===================== фильтры-типы ленты ===================== */

  /* RW-FEED-01: фильтры «Запросы», «Инсайты», «Питчи», «Фото и события»; фильтров и чипов по источнику (компании, организаторы) нет.
     Закреплённое «Важное» остаётся на виду при любом фильтре; записи компаний показываются в потоке «Для вас». */
  var FILTERS = [
    { id: 'requests', label: 'Запросы', types: ['request'] },
    { id: 'insights', label: 'Инсайты', types: ['insight'] },
    { id: 'pitches', label: 'Питчи', types: ['pitch'] },
    { id: 'media', label: 'Фото и события', types: ['photo', 'event'] }
  ];
  /* feed.filter(rows, filterId): строки rank (или записи) под выбранным фильтром; 'all' и пустое значение возвращают всё */
  function filterRows(rows, filterId) {
    if (!filterId || filterId === 'all') { return rows.slice(); }
    var f = null;
    FILTERS.forEach(function (x) { if (x.id === filterId) { f = x; } });
    if (!f) { throw new TypeError('feed.filter: неизвестный фильтр ' + filterId); }
    return rows.filter(function (r) { var p = r.post || r; return isPinned(p) || f.types.indexOf(p.type) >= 0; });
  }

  /* ===================== тонкий адаптер данных демо ===================== */

  var KIND_V3 = { news: 'important', digest: 'important', insight: 'insight', mentor: 'event', intro: 'pitch', ask: 'request', event: 'event' };
  /* feed.fromFixtures(fx) → { posts: Post[], refs }: записи FIX.FEED_POSTS в виде Post (записи, уже имеющие вид v4, берутся как есть) */
  function fromFixtures(fx) {
    fx = fx || FIX;
    var demoNow = T().now();
    var posts = (fx.FEED_POSTS || []).map(function (p) {
      if (p.type && TYPES.indexOf(p.type) >= 0 && p.authorId) { return normPost(p); }
      var a = p.author || {};
      var company = a.type === 'exhibitor' || a.type === 'partner';
      var type = company ? 'company' : (KIND_V3[p.kind] || 'insight');
      var out = {
        id: p.id, type: type, authorId: a.type === 'org' ? 'org' : a.ref,
        authorKind: a.type === 'org' ? 'organizer' : (company ? 'company' : 'participant'),
        text: p.text || '', tags: [], photos: [],
        createdAt: isNum(p.createdAt) ? p.createdAt : demoNow - (p.ago || 0),
        state: p.removed ? 'removed' : (p.review ? 'pending' : 'published'), saves: 0, responses: 0, reports: 0
      };
      if (company) { out.companyId = a.ref; if (a.type === 'partner') { out.packageId = 'partner'; } }
      if (type === 'important') { out.pinned = !!(p.locked || p.urgent); out.urgent = !!p.urgent; }
      var m = type === 'event' && p.whenWhere ? /^(\d\d\.\d\d) · (\d\d:\d\d) · (.*)$/.exec(p.whenWhere) : null;
      if (m) { out.event = { start: T().abs(m[1], m[2]), place: m[3] }; }
      return normPost(out);
    });
    return { posts: posts, refs: refsFromFixtures(fx) };
  }

  L.feed = {
    TYPES: TYPES.slice(), PACKAGES: PACKAGES.slice(), PRIORITY: clone(PRIORITY), PHASES: clone(PHASES), WHY: clone(WHY),
    WEIGHTS: clone(W), R_LEVEL: clone(R_LEVEL), MULT: clone(MULT),
    createState: createState, phase: phase, tau: tau,
    validate: validate, create: create, load: load, get: get, enqueue: enqueue, setPostState: setPostState,
    rank: rank, why: why,
    respond: respond, markHelped: markHelped, close: close, responses: responsesOf, expire: expire,
    save: save, unsave: unsave, hide: hide,
    FILTERS: clone(FILTERS), filter: filterRows,
    isUnhideable: isUnhideable, untilAbs: untilAbs,
    fromFixtures: fromFixtures, refsFromFixtures: refsFromFixtures
  };
})();
