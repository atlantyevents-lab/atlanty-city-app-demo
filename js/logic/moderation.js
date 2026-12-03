/* Модерация ленты v4: очередь по приоритету, срок ответа, «взять в работу», решения, журнал, повторные жалобы, уведомление автору.
   Правила: tz/dev/DEV_05_BUSINESS_RULES.md, раздел 6.5 (и 6.2, 8); tz/TZ_05_REWORK_V4.md, RW-FEED-08, RW-ADM-04, RW-LEG-05;
   схема данных tz/dev/DEV_02_DATA_MODEL.md (comms.report, comms.moderation_queue, comms.moderation_action); событие AE-62 из tz/dev/DEV_07_ANALYTICS.md.
   Контракт сигнатур: qa/v4/LOGIC_API.md, раздел 4. Чистый модуль: без DOM, localStorage, Math.random и Date; «сейчас» всегда параметр now
   (абсолютные минуты от 25.02 00:00, FIX.logic.time). Работает на состоянии ленты feed.createState: очередь st.modQueue и журнал st.modLog
   в том же состоянии. Элементы «первая запись», «фото», «автофильтр», «запись компании» кладёт в очередь feed.create (feed.enqueue),
   жалобы и решения ведёт этот модуль. Подключается после feed.js (обращения к feed.js идут во время вызова, порядок загрузки не важен).

   Элемент очереди: { id, targetKind: 'post'|'person'|'message'|'chat', targetId, source (report | person_report | first_post | photo | autofilter | company_pre),
     reasons, priority (1 жалоба, 2 первая запись, 3 фото, 4 автофильтр, 5 запись компании), authorId, createdAt, state: 'pending' | 'in_review' | 'resolved',
     count (число жалоб), reportReasons (коды), reporters (кто жаловался), comments? ([{ at, text }], только для консоли), lastAt, alertedAt,
     assignedTo? (кто взял в работу), takenAt?, resolvedAt, repeatOf?, decision? }.
   Состояния: 'pending' — свободен (в договоре «open»), 'in_review' — взят модератором (assignedTo), 'resolved' — решён (как в DEV-02, comms.moderation_queue).
   Срок (dueAt) в элементе не хранится: queue выдаёт его в sla и считает при каждом вызове.
   Запись журнала: { id, itemId, at, by, action, code, durationMin, source, targetKind, targetId, authorId, postFrom, postTo, responseMin, slaMet, notice };
   action — решение (approve, reject, hide, warn, mute) либо take и release (взял в работу, вернул в очередь): у них code, durationMin, postFrom, postTo,
   responseMin, slaMet и notice пустые.

   Допущения там, где DEV-05 не определяет (каждое продублировано в qa/v4/LOGIC_L3_REPORT.md):
   • Срок ответа moderation.sla_min считается для всех источников очереди одинаково, в календарных минутах от создания (dueAt = createdAt + срок);
     DEV-05 6.5 называет срок только для жалобы, а «часы фестиваля» не определяет, поэтому ночь и дни до и после издания не исключаются.
     Просрочка: now строго больше dueAt (ответ ровно в срок не просрочен).
   • Повторная жалоба: тот же заявитель на ту же цель не создаёт ничего нового, пока жив его след в очереди или журнале (идемпотентность);
     другой заявитель, пока жалоба открыта, сливается в тот же элемент (count растёт, срок не сдвигается); после решения новый заявитель
     открывает новый элемент с пометкой repeatOf на прежний.
   • Действия над записью и автором (запись на проверке — первый столбец, жалоба на опубликованную запись — второй):
       approve: опубликовать                          | жалоба отклонена, запись остаётся
       reject(код): отклонить (rejected)              | снять с публикации (removed)
       hide(код): скрыть (hidden)                     | скрыть (hidden)
       warn(код): опубликовать и предупредить автора  | запись остаётся, автору предупреждение
       mute(код, durationMin): отклонить и заглушить автора | скрыть и заглушить автора
     Жалоба на человека: approve, warn, mute; reject и hide к человеку не применимы. Жалобы на сообщение и чат вносятся в ту же очередь,
     состояние чатов ведёт другой модуль, здесь решение журналируется и применяется только к автору (warn, mute).
   • Решение без причины недопустимо (кроме approve): reject, hide, warn и mute требуют код из шаблонов отказов.
   • «Взять в работу» (take) и «Вернуть в очередь» (release): элемент переходит pending ↔ in_review, владелец — тот, кто взял (assignedTo). Повторный take тем же
     модератором идемпотентен (журнал не пополняется), чужим — conflict (owner). release возвращает в pending только владельцу (чужому — conflict; элемент не
     в работе — invalid_state). decide работает из pending и из in_review: из in_review только владельцем, чужому — conflict; у in_review без владельца
     (состояние пришло извне) take занимает элемент, release и decide доступны любому. Срок ответа от взятия не сбрасывается: он считается от создания.
     Журнал получает записи take и release; сводка stats считает решениями только approve, reject, hide, warn, mute. Жалоба на ту же цель, пока элемент в
     работе, сливается в него, владелец остаётся прежним. В CK действий DEV-02 take и release внесены (список расширен решением ведущего от 03.12.2026).
   • Заявитель сразу не видит запись (feed.hide), если её вообще можно скрыть; «Важное» организаторов и записи партнёров остаются в его ленте. */
(function () {
  'use strict';
  var FIX = window.FIX = window.FIX || {};
  var L = FIX.logic = FIX.logic || {};

  /* ===================== справочные константы (в бою это ref) ===================== */

  var ACTIONS = ['approve', 'reject', 'hide', 'warn', 'mute'];
  var TARGET_KINDS = ['post', 'person', 'message', 'chat'];
  var COMMENT_MAX = 280;
  /* подписи источников очереди для консоли */
  var SOURCES = {
    report: 'Жалоба', person_report: 'Жалоба на человека', first_post: 'Первая запись', photo: 'Фото',
    autofilter: 'Автофильтр', company_pre: 'Запись компании'
  };
  /* шаблоны отказов и причин жалоб (DEV-05 6.5, RW-ADM-04): код → название и текст автору; без пометок, без слова «реклама» */
  var TEMPLATES = {
    spam: { title: 'Спам', text: 'Запись похожа на массовую рассылку или повтор одного и того же текста. Расскажите о своей задаче своими словами и опубликуйте снова.' },
    contacts: { title: 'Контакты в тексте', text: 'В записи есть телефон, адрес почты, ссылка или имя в мессенджере. Контакты передаются в приложении после знакомства, поэтому уберите их из текста.' },
    off_topic: { title: 'Не по теме', text: 'Запись не связана с задачами участников фестиваля. Опишите, чем можете помочь или что ищете, и опубликуйте снова.' },
    photo_rights: { title: 'Права на фото', text: 'Мы не можем опубликовать фото, на которое у вас нет прав или согласия людей на снимке. Загрузите свой снимок.' },
    children_photo: { title: 'Фото детей', text: 'Фото детей других людей без согласия законных представителей публиковать нельзя по кодексу участника. Выберите другой снимок.' },
    ad_like: { title: 'Похоже на коммерческое объявление', text: 'Запись читается как объявление о продаже. Расскажите о задаче, опыте или вопросе, а предложение компании оформите через карточку компании.' },
    rude: { title: 'Грубый тон', text: 'В записи есть грубые или оскорбительные выражения. Перескажите мысль спокойно и опубликуйте снова.' },
    other: { title: 'Другая причина', text: 'Запись не соответствует правилам ленты. Подробности пришлёт модератор в ответе на ваше обращение.' }
  };
  var CODES = Object.keys(TEMPLATES);
  /* шаблоны уведомления автору о решении: id → начало текста (дальше идёт текст шаблона отказа) */
  var NOTICE_HEAD = {
    post_approved: 'Запись опубликована.',
    post_rejected: 'Запись не опубликована.',
    post_removed: 'Запись снята с публикации.',
    post_hidden: 'Запись скрыта модератором.',
    author_warned: 'Предупреждение от модератора.',
    author_muted: 'Публикации приостановлены до {until}.'
  };

  /* ===================== мелкие помощники ===================== */

  function T() { return L.time; }
  function clone(v) { return v === undefined ? v : JSON.parse(JSON.stringify(v)); }
  function isNum(x) { return typeof x === 'number' && isFinite(x); }
  function has(arr, v) { return Array.isArray(arr) && arr.indexOf(v) >= 0; }
  function pad(n, w) { var s = String(n); while (s.length < w) { s = '0' + s; } return s; }
  function needNow(now, where) {
    if (!isNum(now)) { throw new TypeError('moderation.' + where + ': now должен быть числом (минуты от 25.02 00:00)'); }
    return now;
  }
  function pget(params, key) { return (params || L.params).get(key); }
  function fail(code, extra) {
    var r = { ok: false, code: code };
    if (extra) { Object.keys(extra).forEach(function (k) { r[k] = extra[k]; }); }
    return r;
  }
  function feed() {
    if (!L.feed) { throw new TypeError('moderation: подключите feed.js (состояние и записи ленты)'); }
    return L.feed;
  }
  function present(x) { return x !== undefined && x !== null && x !== ''; }

  /* состояние ленты: очередь и журнал на месте, счётчики последовательностей */
  function ensure(st) {
    if (!st || typeof st !== 'object' || !Array.isArray(st.posts)) { throw new TypeError('moderation: нужно состояние ленты feed.createState'); }
    st.modQueue = st.modQueue || [];
    st.modLog = st.modLog || [];
    st.seq = st.seq || {};
    st.seq.queue = st.seq.queue || 0;
    st.seq.log = st.seq.log || 0;
    st.authors = st.authors || {};
    st.hiddenBy = st.hiddenBy || {};
    return st;
  }
  function authorOf(st, id) {
    if (!st.authors[id]) { st.authors[id] = { total: 0, published: 0, byDay: {}, warns: 0, muteUntil: null }; }
    return st.authors[id];
  }
  function findItem(st, id) {
    for (var i = 0; i < st.modQueue.length; i++) { if (st.modQueue[i].id === id) { return st.modQueue[i]; } }
    return null;
  }
  function isOpen(it) { return it.state !== 'resolved'; }

  /* ===================== срок ответа ===================== */

  /* срок элемента: создание + moderation.sla_min; параметр читается при каждом вызове, поэтому изменение в консоли действует сразу (DEV-05, раздел 1) */
  function dueOf(it, params) { return it.createdAt + pget(params, 'moderation.sla_min'); }
  /* sla: { dueAt, minutesLeft (отрицательное при просрочке), overdue, overdueMin } */
  function slaOf(it, now, params) {
    var due = dueOf(it, params);
    return { dueAt: due, minutesLeft: due - now, overdue: now > due, overdueMin: now > due ? now - due : 0 };
  }

  /* ===================== очередь ===================== */

  function postSummary(st, it) {
    if (it.targetKind !== 'post') { return { kind: it.targetKind, id: it.targetId }; }
    var p = feed().get(st, it.targetId);
    if (!p) { return { kind: 'post', id: it.targetId, missing: true }; }
    return { kind: 'post', id: p.id, type: p.type, authorId: p.authorId, authorKind: p.authorKind, state: p.state, text: p.text, photos: (p.photos || []).length };
  }
  function rowOf(st, it, now, params) {
    var r = clone(it);
    delete r.reporters;                                    // кто жаловался, консоли не нужно: достаточно числа жалоб
    r.label = SOURCES[it.source] || it.source;
    r.assignedTo = present(it.assignedTo) ? it.assignedTo : null;
    r.takenAt = isNum(it.takenAt) ? it.takenAt : null;
    r.sla = slaOf(it, now, params);
    r.repeat = !!it.repeatOf;
    r.target = postSummary(st, it);
    if (it.repeatOf) {
      var prev = findItem(st, it.repeatOf);
      r.previous = prev && prev.decision ? { itemId: prev.id, action: prev.decision.action, code: prev.decision.code, at: prev.decision.at } : null;
    }
    return r;
  }
  /* порядок очереди: приоритет (жалоба, первая запись, фото, автофильтр, запись компании), затем срок (старые выше), затем идентификатор */
  function byQueueOrder(params) {
    return function (a, b) {
      if (a.priority !== b.priority) { return a.priority - b.priority; }
      var da = dueOf(a, params), db = dueOf(b, params);
      if (da !== db) { return da - db; }
      return a.id < b.id ? -1 : (a.id > b.id ? 1 : 0);
    };
  }

  /* moderation.queue(st, now[, { all?, source?, state?, owner?, params? }]) → строки очереди по приоритету с sla; решённые только при opts.all (после ожидающих).
     Свободные и взятые в работу идут одним списком в одном порядке; state ('pending', 'in_review') и owner (кто взял) только сужают выборку.
     Функция чистая: состояние не меняется, строки — копии. */
  function queue(st, now, opts) {
    ensure(st);
    needNow(now, 'queue');
    opts = opts || {};
    var params = opts.params || L.params;
    var src = opts.source === undefined ? null : [].concat(opts.source);
    var states = opts.state === undefined ? null : [].concat(opts.state);
    var owner = present(opts.owner) ? opts.owner : null;
    var open = [], done = [];
    st.modQueue.forEach(function (it) {
      if (src && src.indexOf(it.source) < 0) { return; }
      if (states && states.indexOf(it.state) < 0) { return; }
      if (owner !== null && it.assignedTo !== owner) { return; }
      (isOpen(it) ? open : done).push(it);
    });
    open.sort(byQueueOrder(params));
    var rows = open.map(function (it) { return rowOf(st, it, now, params); });
    if (opts.all) {
      done.sort(function (a, b) { return (a.resolvedAt - b.resolvedAt) || (a.id < b.id ? -1 : 1); });
      done.forEach(function (it) { rows.push(rowOf(st, it, now, params)); });
    }
    return rows;
  }

  /* moderation.tick(st, now) → { ok, alerts }: оповещение дежурному о каждой просроченной позиции один раз (DEV-05 6.5: просрочка отправляет оповещение) */
  function tick(st, now, opts) {
    ensure(st);
    needNow(now, 'tick');
    var params = (opts && opts.params) || L.params;
    var over = st.modQueue.filter(function (it) { return isOpen(it) && !isNum(it.alertedAt) && now > dueOf(it, params); });
    over.sort(byQueueOrder(params));
    var alerts = over.map(function (it) {
      it.alertedAt = now;
      return { to: 'duty', template: 'sla_overdue', itemId: it.id, source: it.source, overdueMin: now - dueOf(it, params) };
    });
    return { ok: true, alerts: alerts };
  }

  /* ===================== взять в работу и вернуть ===================== */

  /* запись журнала для take и release: поля те же, что у решения, но без причины, записи и срока (это не решение, а передача элемента) */
  function noteOf(st, it, action, by, now) {
    st.seq.log += 1;
    var entry = {
      id: 'ml' + pad(st.seq.log, 3), itemId: it.id, at: now, by: by, action: action, code: null, durationMin: null,
      source: it.source, targetKind: it.targetKind, targetId: it.targetId, authorId: present(it.authorId) ? it.authorId : null,
      postFrom: null, postTo: null, responseMin: null, slaMet: null, notice: null
    };
    st.modLog.push(entry);
    return entry;
  }
  /* общая проверка вызова take и release: элемент найден и не решён, модератор назван. Порядок отказов: now (исключение), not_found, invalid_state, validation_failed */
  function handoff(st, itemId, opts, where) {
    ensure(st);
    opts = opts || {};
    var now = needNow(opts.now, where);
    var it = findItem(st, itemId);
    if (!it) { return { err: fail('not_found') }; }
    if (!isOpen(it)) { return { err: fail('invalid_state', { state: it.state }) }; }
    if (!present(opts.by)) { return { err: fail('validation_failed', { fields: ['by'] }) }; }
    return { it: it, now: now, by: opts.by };
  }

  /* moderation.take(st, itemId, { by, now }) → { ok, item, repeated, log? } или отказ.
     pending → in_review, владелец by. Повтор тем же модератором: ok, repeated = true, журнал и время взятия не меняются. Другой модератор: conflict (owner). */
  function take(st, itemId, opts) {
    var a = handoff(st, itemId, opts, 'take');
    if (a.err) { return a.err; }
    var it = a.it;
    if (it.state === 'in_review' && present(it.assignedTo)) {
      if (it.assignedTo === a.by) { return { ok: true, item: it, repeated: true }; }
      return fail('conflict', { owner: it.assignedTo });
    }
    it.state = 'in_review'; it.assignedTo = a.by; it.takenAt = a.now;
    return { ok: true, item: it, repeated: false, log: noteOf(st, it, 'take', a.by, a.now) };
  }

  /* moderation.release(st, itemId, { by, now }) → { ok, item, log } или отказ.
     in_review → pending только владельцем (чужому conflict); элемент не в работе — invalid_state; у in_review без владельца вернуть может любой. */
  function release(st, itemId, opts) {
    var a = handoff(st, itemId, opts, 'release');
    if (a.err) { return a.err; }
    var it = a.it;
    if (it.state !== 'in_review') { return fail('invalid_state', { state: it.state }); }
    if (present(it.assignedTo) && it.assignedTo !== a.by) { return fail('conflict', { owner: it.assignedTo }); }
    it.state = 'pending'; it.assignedTo = null; it.takenAt = null;
    return { ok: true, item: it, log: noteOf(st, it, 'release', a.by, a.now) };
  }

  /* ===================== жалобы ===================== */

  function sameTarget(it, kind, id) { return it.targetKind === kind && it.targetId === id && (it.source === 'report' || it.source === 'person_report'); }
  function reportedBy(st, kind, id, reporterId) {
    return st.modQueue.some(function (it) { return sameTarget(it, kind, id) && has(it.reporters, reporterId); });
  }
  function lastResolved(st, kind, id) {
    var best = null;
    st.modQueue.forEach(function (it) {
      if (sameTarget(it, kind, id) && it.state === 'resolved' && (!best || it.resolvedAt >= best.resolvedAt)) { best = it; }
    });
    return best;
  }
  function reportEvent(kind, post, reason) {
    if (kind === 'post') { return { name: 'feed_post_action', props: { action: 'report', type: post.type } }; }
    if (kind === 'person') { return { name: 'person_report', props: { action: 'report', reason: reason } }; }
    return { name: 'chat_event', props: { action: 'reported' } };
  }

  /* moderation.report(st, { targetKind, targetId, reporterId, reason, comment?, authorId?, now }) → { ok, item, created, merged, duplicate, hiddenForReporter, ae }
     Жалоба на запись, человека, сообщение или чат попадает в одну очередь с приоритетом 1 (DEV-05 6.5). Повторная жалоба: см. допущения в начале файла. */
  function report(st, spec) {
    ensure(st);
    spec = spec || {};
    var now = needNow(spec.now, 'report');
    var f = [];
    if (TARGET_KINDS.indexOf(spec.targetKind) < 0) { f.push('targetKind'); }
    if (!present(spec.targetId)) { f.push('targetId'); }
    if (!present(spec.reporterId)) { f.push('reporterId'); }
    if (CODES.indexOf(spec.reason) < 0) { f.push('reason'); }
    if (present(spec.comment) && (typeof spec.comment !== 'string' || spec.comment.length > COMMENT_MAX)) { f.push('comment'); }
    if (f.length) { return fail('validation_failed', { fields: f }); }
    var kind = spec.targetKind, post = null, authorId = present(spec.authorId) ? spec.authorId : null;
    if (kind === 'post') {
      post = feed().get(st, spec.targetId);
      if (!post) { return fail('not_found'); }
      if (post.authorId === spec.reporterId) { return fail('forbidden', { reason: 'self' }); }
      if (post.state !== 'published') { return fail('invalid_state', { state: post.state }); }
      authorId = post.authorId;
    } else if (kind === 'person') {
      if (spec.targetId === spec.reporterId) { return fail('forbidden', { reason: 'self' }); }
      authorId = spec.targetId;
    } else if (authorId !== null && authorId === spec.reporterId) {
      return fail('forbidden', { reason: 'self' });
    }
    var source = kind === 'person' ? 'person_report' : 'report';
    var open = null;
    st.modQueue.forEach(function (it) { if (!open && isOpen(it) && sameTarget(it, kind, spec.targetId)) { open = it; } });
    if (reportedBy(st, kind, spec.targetId, spec.reporterId)) {
      var seen = open || lastResolved(st, kind, spec.targetId);
      return { ok: true, item: seen, created: false, merged: false, duplicate: true, hiddenForReporter: false, ae: null };
    }
    var item, merged = false;
    if (open) {
      item = open; merged = true;
      item.count += 1;
      item.reporters.push(spec.reporterId);
      if (item.reportReasons.indexOf(spec.reason) < 0) { item.reportReasons.push(spec.reason); }
      item.lastAt = now;
    } else {
      var prev = lastResolved(st, kind, spec.targetId);
      item = feed().enqueue(st, {
        targetKind: kind, targetId: spec.targetId, source: source, reasons: [source], authorId: authorId,
        count: 1, reportReasons: [spec.reason], reporters: [spec.reporterId]
      }, now);
      item.lastAt = now;
      if (prev) { item.repeatOf = prev.id; }
    }
    if (present(spec.comment)) {                           // комментарий заявителя видит только модератор; автору он не уходит
      item.comments = item.comments || [];
      item.comments.push({ at: now, text: spec.comment });
    }
    var hidden = false;
    if (post) {
      post.reports = (post.reports || 0) + 1;
      hidden = feed().hide(st, post.id, spec.reporterId).ok === true;        // FR-FEED-09: у заявителя запись скрывается сразу
    }
    return { ok: true, item: item, created: !merged, merged: merged, duplicate: false, hiddenForReporter: hidden, ae: reportEvent(kind, post, spec.reason) };
  }

  /* ===================== решения ===================== */

  /* Что решение делает с записью и автором (таблица в начале файла). Возвращает { postTo, warn, mute, template, effect? } или { err } или { na } */
  function planOf(it, post, action) {
    var p = { postTo: null, warn: false, mute: false, template: null };
    if (it.targetKind === 'post') {
      if (!post) { return { err: fail('not_found', { reason: 'post' }) }; }
      if (it.source !== 'report') {                                         // запись ждёт проверки до публикации
        if (post.state !== 'pending') { return { err: fail('invalid_state', { reason: 'post_state', state: post.state }) }; }
        if (action === 'approve') { p.postTo = 'published'; p.template = 'post_approved'; }
        else if (action === 'reject') { p.postTo = 'rejected'; p.template = 'post_rejected'; }
        else if (action === 'hide') { p.postTo = 'hidden'; p.template = 'post_hidden'; }
        else if (action === 'warn') { p.postTo = 'published'; p.warn = true; p.template = 'author_warned'; }
        else { p.postTo = 'rejected'; p.mute = true; p.template = 'author_muted'; }
        return p;
      }
      if (action === 'approve') { return p; }                                // жалоба отклонена, запись остаётся
      if (action === 'warn') { p.warn = true; p.template = 'author_warned'; return p; }
      if (post.state !== 'published' && post.state !== 'hidden') { return { err: fail('invalid_state', { reason: 'post_state', state: post.state }) }; }
      var shown = post.state === 'published';
      if (action === 'reject') { p.postTo = 'removed'; p.template = 'post_removed'; }
      else if (action === 'hide') { p.postTo = shown ? 'hidden' : null; p.template = 'post_hidden'; }
      else { p.postTo = shown ? 'hidden' : null; p.mute = true; p.template = 'author_muted'; }
      return p;
    }
    if (action === 'approve') { return p; }
    if (action === 'warn') { p.warn = true; p.template = 'author_warned'; return p; }
    if (action === 'mute') { p.mute = true; p.template = 'author_muted'; return p; }
    if (it.targetKind === 'person') { return { na: true }; }
    p.template = action === 'reject' ? 'post_removed' : 'post_hidden';        // сообщение или чат: состояние ведёт другой модуль
    p.effect = true;
    return p;
  }
  function untilText(until) {
    var t = T().parse(until);
    return t.day + ' ' + t.time;
  }
  function noticeOf(template, to, code, until) {
    if (!template || !present(to)) { return null; }
    var head = NOTICE_HEAD[template].replace('{until}', isNum(until) ? untilText(until) : '');
    var text = template === 'post_approved' ? head : head + ' ' + TEMPLATES[code].text;
    var n = { to: to, template: template, code: template === 'post_approved' ? null : code, text: text };
    if (isNum(until)) { n.until = until; }
    return n;
  }
  function durationOf(opts) {
    var d = opts.durationMin !== undefined ? opts.durationMin : (opts.muteMin !== undefined ? opts.muteMin : opts.duration);
    return d;
  }

  /* moderation.decide(st, itemId, action, { code?, durationMin?, by, now, note? })
     → { ok, item, post, notice, log, effect?, ae } или отказ (not_found, invalid_state, validation_failed, conflict) с неизменным состоянием.
     Работает из pending и из in_review; из in_review решает владелец (или любой, если владельца нет), чужому — conflict (owner).
     Единственный шаг, который может не получиться (смена состояния записи), выполняется первым: при отказе ничего не записано. */
  function decide(st, itemId, action, opts) {
    ensure(st);
    opts = opts || {};
    var now = needNow(opts.now, 'decide');
    var params = opts.params || L.params;
    var it = findItem(st, itemId);
    if (!it) { return fail('not_found'); }
    if (!isOpen(it)) { return fail('invalid_state', { state: it.state }); }
    var dur = durationOf(opts), f = [];
    if (ACTIONS.indexOf(action) < 0) { f.push('action'); }
    if (!present(opts.by)) { f.push('by'); }
    if (action !== 'approve' && ACTIONS.indexOf(action) >= 0 && CODES.indexOf(opts.code) < 0) { f.push('code'); }
    if (action === 'mute' && !(isNum(dur) && dur > 0 && Math.floor(dur) === dur)) { f.push('durationMin'); }
    if (f.length) { return fail('validation_failed', { fields: f }); }
    if (it.state === 'in_review' && present(it.assignedTo) && it.assignedTo !== opts.by) { return fail('conflict', { owner: it.assignedTo }); }   // элемент ведёт другой модератор

    var post = it.targetKind === 'post' ? feed().get(st, it.targetId) : null;
    var plan = planOf(it, post, action);
    if (plan.err) { return plan.err; }
    if (plan.na) { return fail('validation_failed', { fields: ['action'], reason: 'not_applicable' }); }
    var authorId = post ? post.authorId : (it.targetKind === 'person' ? it.targetId : it.authorId);
    if ((plan.warn || plan.mute) && !present(authorId)) { return fail('validation_failed', { fields: ['authorId'] }); }

    var postFrom = post ? post.state : null;
    if (plan.postTo) {
      var res = feed().setPostState(st, post.id, plan.postTo, now, plan.postTo === 'published' ? undefined : opts.code);
      if (!res.ok) { return res; }
    }
    var until = null;
    if (plan.warn) { authorOf(st, authorId).warns += 1; }
    if (plan.mute) {
      var rec = authorOf(st, authorId);
      until = now + dur;
      if (isNum(rec.muteUntil) && rec.muteUntil > until) { until = rec.muteUntil; }
      rec.muteUntil = until;
    }
    var code = action === 'approve' ? null : opts.code;
    var due = dueOf(it, params), responseMin = Math.max(0, now - it.createdAt), slaMet = now <= due;
    var notice = noticeOf(plan.template, authorId, code, until);
    it.state = 'resolved'; it.resolvedAt = now;
    it.decision = { action: action, code: code, by: opts.by, at: now };
    st.seq.log += 1;
    var entry = {
      id: 'ml' + pad(st.seq.log, 3), itemId: it.id, at: now, by: opts.by, action: action, code: code, durationMin: action === 'mute' ? dur : null,
      source: it.source, targetKind: it.targetKind, targetId: it.targetId, authorId: present(authorId) ? authorId : null,
      postFrom: postFrom, postTo: post ? post.state : null, responseMin: responseMin, slaMet: slaMet, notice: notice
    };
    if (present(opts.note)) { entry.note = String(opts.note); }
    st.modLog.push(entry);
    var out = {
      ok: true, item: it, post: post, notice: notice, log: entry,
      ae: { name: 'moderation_decided', props: { action: action, source: it.source, response_s: responseMin * 60, sla_met: slaMet } }
    };
    if (plan.effect) { out.effect = { kind: it.targetKind, id: it.targetId, action: action }; }
    return out;
  }

  /* ===================== журнал, сводка, состояние автора ===================== */

  /* moderation.log(st[, { itemId?, targetId?, by?, action?, authorId? }]) → копии записей журнала в порядке записи; журнал только дописывается */
  function log(st, filter) {
    ensure(st);
    filter = filter || {};
    return st.modLog.filter(function (e) {
      return Object.keys(filter).every(function (k) { return filter[k] === undefined || e[k] === filter[k]; });
    }).map(clone);
  }

  /* moderation.stats(st, now) → { pending, inReview, overdue, bySource, repeat, decided, slaMet } для отчёта «Очередь модерации» (MET-19):
     pending — все нерешённые (свободные и взятые в работу), inReview — из них взятые; decided и slaMet считают только решения (approve, reject, hide, warn, mute),
     записи take и release в них не входят */
  function stats(st, now, opts) {
    ensure(st);
    needNow(now, 'stats');
    var params = (opts && opts.params) || L.params;
    var out = { pending: 0, inReview: 0, overdue: 0, bySource: {}, repeat: 0, decided: 0, slaMet: 0 };
    st.modQueue.forEach(function (it) {
      if (!isOpen(it)) { return; }
      out.pending += 1;
      if (it.state === 'in_review') { out.inReview += 1; }
      out.bySource[it.source] = (out.bySource[it.source] || 0) + 1;
      if (now > dueOf(it, params)) { out.overdue += 1; }
      if (it.repeatOf) { out.repeat += 1; }
    });
    st.modLog.forEach(function (e) {
      if (ACTIONS.indexOf(e.action) < 0) { return; }
      out.decided += 1;
      if (e.slaMet) { out.slaMet += 1; }
    });
    return out;
  }

  /* moderation.muteState(st, authorId, now) → { muted, until, minutesLeft, warns } */
  function muteState(st, authorId, now) {
    ensure(st);
    needNow(now, 'muteState');
    var rec = st.authors[authorId];
    var until = rec && isNum(rec.muteUntil) ? rec.muteUntil : null;
    var muted = until !== null && until > now;
    return { muted: muted, until: muted ? until : null, minutesLeft: muted ? until - now : 0, warns: rec ? rec.warns : 0 };
  }

  L.moderation = {
    ACTIONS: ACTIONS.slice(), CODES: CODES.slice(), TARGET_KINDS: TARGET_KINDS.slice(), SOURCES: clone(SOURCES), TEMPLATES: clone(TEMPLATES),
    NOTICE_HEAD: clone(NOTICE_HEAD),
    report: report, queue: queue, take: take, release: release, decide: decide, tick: tick, log: log, stats: stats, muteState: muteState, sla: slaOf
  };
})();
