/* Записи ленты и чаты (FEED_POSTS, CHATS). Волна 4, пакет B1: FEED_POSTS — записи вида Post из qa/v4/LOGIC_API.md
   (type: important | insight | request | pitch | photo | event | company), их же читает FIX.logic.feed через FIX.S4.feed.
   CHATS — data/fx_shared.js (часть 5.1): ch01 привязан к fp12, ch02 — к fp13.

   Post: { id, type, authorId, authorKind, text, tags, photos, createdAt, state, publishedAt?, saves, responses, reports,
     seek?, task?, context?, until?, reqState?, pitch?, event?, companyId?, packageId?, pinned?, urgent?, rejectCode?,
     // служебные поля интерфейса (не участвуют в ранжировании):
     time ('ЧЧ:ММ' или 'вчера, ЧЧ:ММ'), link?, chatId?, going?[], whenWhere?, attach?, subject?, paid?, title?, returned?, removed?, removedReason? }
     authorKind: organizer (authorId 'org') · participant (id человека) · company (authorId = id экспонента или партнёра,
     companyId — тот же id, packageId: expo | expo_plus | premium | partner — квота D-62).
     tags: до трёх id из словарей TASKS и LABELS (метки сферы); seek/task у request — id словарей SEEK и TASKS;
     pitch: { who, offer, seekWho, offerKind } — offerKind ∈ seek зрителя, seekWho ∈ give зрителя;
     event: { start (абсолютные минуты от 25.02), place }; request: until 'DD.MM' | минуты, reqState open|responded|helped|closed;
     state: published | pending (видна только автору) | hidden | rejected | removed | expired.
   Справочники: FEED_TYPES (виды для настройки ленты), FEED_PROMPTS (R3, черновик до захода B2), FEED_REASONS, FEED_LIMIT. */
(function () {
  'use strict';
  var FIX = window.FIX;
  if (!FIX || !FIX.PEOPLE) { throw new Error('fx_feed.js: сначала подключите data/fixtures.js'); }

  var L = function () { return FIX.logic && FIX.logic.time; };
  /* день 'DD.MM' → индекс от 25.02 (25.02→0 … 28.02→3, дальше март) */
  function dayIdx(day) {
    var m = /^(\d\d)\.(\d\d)$/.exec(String(day || ''));
    if (!m) { return 2; }
    var d = Number(m[1]), mo = Number(m[2]);
    if (mo === 2) { return d - 25; }
    if (mo === 3) { return d + 4; }
    return 2;
  }
  function absMin(day, hhmm) { return dayIdx(day) * 1440 + Number(String(hhmm).slice(0, 2)) * 60 + Number(String(hhmm).slice(3, 5)); }
  var NOW_MIN = absMin('27.02', '11:10');

  function orgPost(o) { return Object.assign({ authorId: 'org', authorKind: 'organizer', tags: [], photos: [], saves: 0, responses: 0, reports: 0, state: 'published' }, o); }
  function personPost(o) { return Object.assign({ authorKind: 'participant', tags: [], photos: [], saves: 0, responses: 0, reports: 0, state: 'published' }, o); }
  function companyPost(o) { return Object.assign({ authorKind: 'company', tags: [], photos: [], saves: 0, responses: 0, reports: 0, state: 'published' }, o); }

  /* createdAt — абсолютные минуты от 25.02 00:00 (time4.abs); 27.02 = 2880, «сейчас» демо 11:10 = 3550 */
  var FEED_POSTS = [
    orgPost({ id: 'fp01', type: 'important', title: 'Срочно: изменение входа', pinned: true, urgent: true, link: 'E1',
      time: '09:15', createdAt: 3435,
      text: 'Срочно: с 18:00 вход на территорию только через главный вход Экспо. Остальные входы закрываются, учитывайте это при переходах между площадками.' }),

    orgPost({ id: 'fp02', type: 'important', title: 'Изменение в программе', pinned: true, urgent: true, link: 'C3/s2707',
      time: '10:42', createdAt: 3522,
      text: 'Изменение в программе: «Бизнес-разбор: продукт есть, клиентов нет» в 14:00 проходит в зале Соболь, 2-й этаж Экспо. Время начала прежнее.' }),

    orgPost({ id: 'fp03', type: 'insight', link: 'C3/s2702', tags: ['scale', 'biz'], time: '11:04', createdAt: 3544,
      text: 'Инсайт с сессии «Кейс: маржа в логистике — считаем честно»: считайте маржу по каждой машине и по каждому дню. Средняя цифра по тонне прячет холостые рейсы, где теряются деньги.' }),

    orgPost({ id: 'fp04', type: 'insight', link: 'C3/s2702', tags: ['scale'], time: '10:30', createdAt: 3510,
      attach: { kind: 'file', name: 'Расчёт маржи по машине.xlsx', size: '86 КБ' },
      text: 'Материал к сессии «Кейс: маржа в логистике — считаем честно»: таблица расчёта маржи по машине и по дню. Подставьте свои рейсы и посмотрите, где маржа уходит.' }),

    orgPost({ id: 'fp05', type: 'insight', link: 'D1', tags: ['manage', 'biz'], time: '08:40', createdAt: 3400,
      text: 'Ментор time: сегодня Андрей Ковалёв принимает в Магнолии, окно 15:30, стол 2. Тема встречи: партнёрские каналы продаж. Запись открыта в разделе «Менторские».' }),

    companyPost({ id: 'fp06', type: 'company', authorId: 'ex01', companyId: 'ex01', packageId: 'premium', subject: 'company', paid: true,
      link: 'H2/ex01', tags: ['scale', 'ai'], time: '09:40', createdAt: 3460,
      text: 'ТехноСклад на стенде А-12 разбирает план вашего склада и показывает, какие операции переносятся в WMS первыми. Двенадцать внедрений, средний срок три месяца.' }),

    companyPost({ id: 'fp07', type: 'company', authorId: 'ex01', companyId: 'ex01', packageId: 'premium', subject: 'person', paid: true,
      link: 'H2/ex01', tags: ['scale'], time: '10:15', createdAt: 3495,
      text: 'Ольга Рябова, представитель «ТехноСклад», в 15:30 ведёт круглый стол «WMS без боли — с чего начать». Десять мест, приходите со схемой своего склада.' }),

    companyPost({ id: 'fp08', type: 'company', authorId: 'ex04', companyId: 'ex04', packageId: 'expo_plus', subject: 'company', paid: true,
      link: 'H2/ex04', tags: ['sales'], time: '09:05', createdAt: 3425,
      text: 'ПотокКлиентов проводит аудит каналов привлечения для производств и сервисных компаний, стенд В-11 в зоне 2. По итогам участник получает план на квартал. У клиентов входящие заявки выросли в три раза.' }),

    personPost({ id: 'fp09', type: 'insight', authorId: 'p03', link: 'F12/co03', tags: ['launch', 'biz'],
      time: 'вчера, 19:20', createdAt: 2600,
      text: 'Меня зовут Марина, студия «Кедр» делает сайты и клиентские кабинеты для B2B-компаний. Ищу тех, кто уже автоматизировал клиентский сервис, чтобы сверить подходы за кофе.' }),

    personPost({ id: 'fp10', type: 'request', authorId: 'p05', seek: 'partners', task: 'launch', until: '28.02', reqState: 'open',
      time: '08:20', createdAt: 3380,
      text: 'Ищу партнёра в переработку плодоовощной продукции на юге: нужен цех или инвестор в совместную модель. Расчёт покажу на встрече.' }),

    personPost({ id: 'fp11', type: 'insight', authorId: 'p12', link: 'F12/co12', tags: ['scale', 'partners'],
      time: 'вчера, 21:05', createdAt: 2705,
      text: 'Михаил, «СтройГрупп». Строим складские и производственные комплексы под ключ. Ищу субподрядчиков по инженерным сетям и перевозчиков стройматериалов в регионы.' }),

    personPost({ id: 'fp12', type: 'event', authorId: 'p13', chatId: 'ch01',
      event: { start: absMin('27.02', '18:15'), place: 'холл Эдельвейса, у кофе-точки' },
      whenWhere: '27.02 · 18:15 · холл Эдельвейса, у кофе-точки', going: ['p11', 'p07', 'p16', 'p17', 'p04'],
      tags: ['partners', 'fun'], time: '08:50', createdAt: 3410,
      text: 'Собираю за одним столом тех, кто думает о франшизе или ищет поставщиков для общепита. 27.02 в 18:15, холл Эдельвейса у кофе-точки, двенадцать мест. Чат встречи уже открыт.' }),

    personPost({ id: 'fp13', type: 'event', authorId: 'p02', chatId: 'ch02',
      event: { start: absMin('28.02', '10:45'), place: 'лобби основного отеля' },
      whenWhere: '28.02 · 10:45 · лобби основного отеля', going: ['p18', 'p14', 'p01', 'p08', 'p05'],
      tags: ['partners', 'biz'], time: 'вчера, 22:10', createdAt: 2770,
      text: 'Хочу собрать закупщиков и поставщиков упаковки и логистики на кофе: 28.02 в 10:45, лобби основного отеля, десять мест. Приходите с вопросами и образцами. Чат встречи открыт.' }),

    /* питч на партнёрство: offerKind ∈ «Ищу» зрителя, seekWho ∈ «Могу дать» зрителя (feed.relevance → pitchMatch) */
    personPost({ id: 'fp14', type: 'pitch', authorId: 'p18',
      pitch: { who: '«АгроТрейд»', offer: 'Доставку сборных грузов по югу и на Кавказ', seekWho: 'clients', offerKind: 'suppliers' },
      tags: ['partners', 'scale'], time: '10:05', createdAt: 3485,
      text: '«АгроТрейд»: возим сборные грузы по югу и на Кавказ, склад в Краснодаре. Ищем производственные компании, которым нужна регулярная логистика без своего автопарка.' }),

    /* фото с площадки: запись-заметка участника (тип photo), до 4 снимков */
    personPost({ id: 'fp15', type: 'photo', authorId: 'p11',
      photos: [{ name: 'Стенд «ТехноСклад», утро' }, { name: 'Холл Эдельвейса, 18:15' }],
      tags: ['fun'], time: 'вчера, 21:40', createdAt: absMin('26.02', '21:40'),
      text: 'Вчерашний нетворкинг у кофе-точки: стол собрался полный, разговоры про франшизу и поставщиков.' }),

    /* записи компаний: пакеты и квоты D-62 (Экспо 0, Экспо+ 1, Премиум 2, партнёры 1) */
    companyPost({ id: 'fp16', type: 'company', authorId: 'k5', companyId: 'k5', packageId: 'partner',
      link: 'K2/k5', tags: ['biz'], time: '09:50', createdAt: 3470,
      text: 'Партнёр фестиваля «Логистика Юг» считает маршрут перевозки на месте и держит штаб помощи на площадке. Если нужно отправить оборудование или образцы домой, подойдите в штаб и расскажите, что везём.' })
  ];

  /* Запросы «Могу помочь» (DEV_05 3.5): записи типа request — единый источник; FEED_REQUESTS ниже —
     живое представление над FIX.S4.feed.posts (path.help читает Post как есть). */
  var REQUESTS = [
    { id: 'hr01', authorId: 'p12', seek: 'partners', task: 'scale',
      text: 'Ищу партнёра по складской логистике на юге: нужны DryHubs и транспортники, которые возят сборные грузы.',
      until: '28.02', createdAt: 3450, time: '09:30' },
    { id: 'hr02', authorId: 'p19', seek: 'market', task: 'new_markets',
      text: 'Выходит на рынок Казахстана: нужен кто-то с опытом сертификации и первых клиентов там.',
      until: '28.02', createdAt: 3465, time: '09:45' },
    { id: 'hr03', authorId: 'p21', task: 'partners',
      text: 'Строю сеть упаковочных производств: ищу технолога упаковки и партнёра по сырью.',
      until: '27.02', createdAt: 3440, time: '09:20' },
    { id: 'hr04', authorId: 'p02', seek: 'partners',
      text: 'Ищу партнёра по оптовым поставкам стройматериалов для региональных объектов.',
      until: '26.02', createdAt: 3400, time: '08:40' },
    { id: 'hr05', authorId: 'me', seek: 'partners', task: 'scale',
      text: 'Собственный запрос: ищу партнёров по логистике (не должен показываться самому себе).',
      until: '28.02', createdAt: 3445, time: '09:25' },
    { id: 'hr06', authorId: 'p24', task: 'cut_costs',
      text: 'Ищу бухгалтера на аутсорс для ИП на УСН: закрытие года и зарплатный проект.',
      until: '28.02', createdAt: 3475, time: '09:55' }
  ];
  REQUESTS.forEach(function (r) {
    FEED_POSTS.push(personPost({ id: r.id, type: 'request', authorId: r.authorId, seek: r.seek, task: r.task,
      until: r.until, reqState: 'open', text: r.text, createdAt: r.createdAt, time: r.time }));
  });

  /* Виды записей для настройки ленты (R2): «Важное» организаторов скрыть нельзя (одна строка, без замка — D-72, RW-FEED-02) */
  var FEED_TYPES = [
    { id: 'insight', label: 'Инсайты', desc: 'Выводы сессий, материалы и заметки участников' },
    { id: 'request', label: 'Запросы', desc: 'Участники ищут партнёров, решения и совет' },
    { id: 'pitch', label: 'Питчи', desc: 'Предложения в ответ на запросы зрителя' },
    { id: 'photo', label: 'Фото', desc: 'Снимки с площадки и со встреч' },
    { id: 'event', label: 'События', desc: 'Приглашения за стол и в чат встречи' },
    { id: 'company', label: 'Компании', desc: 'Записи компаний-участников фестиваля' },
    { id: 'important', label: 'Важное', desc: 'Важные сообщения организаторов', locked: true }
  ];

  /* Прозрачные примеры-подсказки в поле записи (D-34) по типам Post (форма — заход B2); старые ключи оставлены для совместимости */
  var FEED_PROMPTS = {
    insight: 'Вывод с сессии «Кейс: маржа в логистике»: считайте маржу по каждой машине и дню — средняя по тонне прячет холостые рейсы.',
    request: 'Ищу партнёра по доставке на юге: нужен перевозчик с рейсами между складами. Расскажу о задаче на встрече.',
    pitch: '«АгроТрейд»: возим сборные грузы по югу и на Кавказ, склад в Краснодаре. Ищем производства, которым нужна регулярная логистика.',
    photo: 'Вчерашний нетворкинг у кофе-точки: стол собрался полный, разговоры про франшизу и поставщиков.',
    event: 'Собираю за одним столом тех, кто думает о франшизе или ищет поставщиков для общепита. Приходите с вопросами.',
    intro: 'Меня зовут ' + FIX.ME.first + ', «' + FIX.ME.company + '». Запускаем региональные склады под ключ. Ищу тех, кто выходит в новые регионы, чтобы сверить опыт за кофе.',
    ask: 'Ищу партнёра по доставке на юге: нужен перевозчик с рейсами между складами. Расскажу о задаче на встрече.',
    eventWhen: '28.02 · 10:45 · лобби основного отеля'
  };

  /* Причины жалобы на запись, сообщение и участника (FR-FEED-09, FR-CHAT-05) */
  var FEED_REASONS = ['Реклама', 'Оскорбление', 'Спам', 'Другое'];

  /* Лимит длины записи: параметр (feed.max_chars по видам в params); в демо 400 знаков */
  var FEED_LIMIT = { intro: 400, minIntro: 20 };

  /* ================= журнал жалоб и модерация: контракт для консоли (P9, заход B3) =================
     Ленту и чаты ведёт R.js. Записи ленты (жалобы на записи, первые записи, фото, автофильтр, записи компаний) ведёт
     FIX.logic.moderation над FIX.S4.feed; консоль читает их через FIX.feedModRows() и решает через FIX.feedModerate().
     Чаты, сообщения и участники чатов остаются в контракте ниже.

     FIX.FEED_REPORTS — журнал жалоб участника демо на чаты, сообщения и участников (пишет FIX.feedReport):
       { id: 'rp01', kind: 'chat' | 'message' | 'person', ref, reason, time, by: 'me', chatId?, msg?, person?, resolved? }

     FIX.feedModItems() — очередь чатов: чаты с pending и сгруппированные жалобы FEED_REPORTS как kind 'complaint'.
     FIX.feedModDecide(id, action, reason) — approve | return | delete; решение пишется в FIX.FEED_MOD_LOG.
     FIX.MODERATION_QUEUE_FEED(opts?) / FIX.moderationResolve(kind, id, action, reason) — реестр чатов для P9 (контракт S8).
     FIX.feedReportPost(postId, причина) — жалоба на запись (moderation.report); FIX.feedModRows(opts?) — строки очереди с sla;
     FIX.feedModerate(действие, itemId, { by, code?, durationMin?, note? }) — take | release | approve | reject | hide | warn | mute;
     FIX.feedSeed(st) — начальная очередь демо. */
  var FEED_REPORTS = [];
  var FEED_MOD_LOG = [];
  var FEED_NOTICES = [];
  var feedClock = 0;

  function pad2(n) { return (n < 10 ? '0' : '') + n; }
  /* демо-часы чатов и журнала: каждая минута после 11:10 */
  function feedNow() { feedClock++; var m = 11 * 60 + 10 + feedClock; return pad2(Math.floor(m / 60)) + ':' + pad2(m % 60); }
  function byId(list, id) { for (var i = 0; i < list.length; i++) { if (list[i].id === id) { return list[i]; } } return undefined; }
  function nextId(list, prefix) {
    var n = list.length + 1, id;
    do { id = prefix + pad2(n); n++; } while (byId(list, id));
    return id;
  }
  function personName(ref) {
    if (ref === 'me') { return FIX.ME.name; }
    var pe = FIX.person && FIX.person(ref);
    return pe ? pe.name : String(ref);
  }
  /* имя автора записи для очереди модерации */
  function authorOfPost(p) {
    if (!p) { return { type: 'person', ref: '', name: '' }; }
    var k = p.authorKind || 'participant';
    if (k === 'organizer') { return { type: 'org', ref: 'Атланты Сити', name: 'Атланты Сити' }; }
    if (k === 'company') {
      var ex = FIX.exhibitor && FIX.exhibitor(p.authorId);
      var pt = (FIX.PARTNERS || []).filter(function (x) { return x.id === p.authorId; })[0];
      return { type: 'company', ref: p.authorId, name: ex ? ex.name : (pt ? pt.name : p.authorId) };
    }
    return { type: 'person', ref: p.authorId, name: personName(p.authorId) };
  }
  /* все записи: состояние FIX.S4.feed — источник истины (туда же попадают записи, созданные в приложении) */
  function allPosts() {
    if (FIX.S4 && FIX.S4.feed && Array.isArray(FIX.S4.feed.posts) && FIX.S4.feed.posts.length) { return FIX.S4.feed.posts; }
    return FEED_POSTS;
  }
  function feedPost(id) { return byId(allPosts(), id) || byId(FEED_POSTS, id); }
  function chatOfPostId(pid) {
    var chats = FIX.CHATS || [];
    for (var i = 0; i < chats.length; i++) { if (chats[i].postId === pid) { return chats[i]; } }
    return undefined;
  }
  function setState(post, state, code) {
    if (FIX.S4 && FIX.S4.feed && FIX.logic && FIX.logic.feed) {
      try { FIX.logic.feed.setPostState(FIX.S4.feed, post.id, state, L() ? L().now() : NOW_MIN, code); return; } catch (e) { /* ниже — прямое присваивание */ }
    }
    post.state = state;
    if (code) { post.rejectCode = code; }
  }

  function feedReport(r) {
    var rep = { id: nextId(FEED_REPORTS, 'rp'), kind: r.kind, ref: r.ref, reason: r.reason, time: feedNow(), by: 'me' };
    ['chatId', 'msg', 'person'].forEach(function (k) { if (r[k] !== undefined && r[k] !== null) { rep[k] = r[k]; } });
    FEED_REPORTS.push(rep);
    return rep;
  }

  function complaintGroups() {
    var groups = [], idx = {};
    FEED_REPORTS.forEach(function (r) {
      if (r.resolved || r.kind === 'post') { return; }       // жалобы на записи ведёт moderation.js (очередь FIX.S4.feed.modQueue)
      var key = r.kind + ':' + r.ref;
      if (!idx[key]) { idx[key] = { target: r.kind, ref: r.ref, reports: [] }; groups.push(idx[key]); }
      idx[key].reports.push(r);
    });
    return groups;
  }

  function feedModItems() {
    var out = [];
    (FIX.CHATS || []).forEach(function (c) {
      if (c.kind !== 'meetup' || !c.pending || c.draft || c.closed || c.returned) { return; }
      out.push({ id: 'chat:' + c.id, kind: 'chat', area: 'chat', ref: c.id,
        author: { type: 'person', ref: c.owner, name: personName(c.owner) },
        text: c.title + ' · ' + c.when + (c.place ? ' · ' + c.place : ''), time: c.created || c.when, reasons: [], status: 'pending' });
    });
    complaintGroups().forEach(function (g) {
      var last = g.reports[g.reports.length - 1], reasons = [];
      g.reports.forEach(function (r) { if (reasons.indexOf(r.reason) < 0) { reasons.push(r.reason); } });
      var it = { id: 'complaint:' + g.target + ':' + g.ref, kind: 'complaint', target: g.target, ref: g.ref, count: g.reports.length,
        reasons: reasons, time: last.time, status: 'pending', area: 'chat' };
      if (g.target === 'chat') {
        var c = byId(FIX.CHATS || [], g.ref);
        it.chatId = g.ref; it.author = { type: 'person', ref: c ? c.owner : '', name: c ? personName(c.owner) : g.ref }; it.text = c ? c.title : '';
      } else if (g.target === 'message') {
        var cm = String(g.ref).split(':'), ch = byId(FIX.CHATS || [], cm[0]), m = ch && ch.messages ? ch.messages[Number(cm[1])] : null;
        it.chatId = cm[0]; it.msg = Number(cm[1]);
        it.author = { type: 'person', ref: m ? m.from : '', name: m ? personName(m.from) : '' }; it.text = m ? m.text : '';
      } else {
        it.chatId = last.chatId || ''; it.author = { type: 'person', ref: g.ref, name: personName(g.ref) };
        it.text = 'Жалоба на участника чата: ' + personName(g.ref);
      }
      out.push(it);
    });
    return out;
  }

  function feedNotice(kind, ref, text) {
    var n = { id: nextId(FEED_NOTICES, 'nt'), to: 'me', kind: kind, ref: ref, text: text, time: feedNow(), seen: false };
    FEED_NOTICES.push(n);
    return n;
  }
  function pushUniq(list, v) { if (list.indexOf(v) < 0) { list.push(v); } }

  function feedModDecide(id, action, reason) {
    if (['approve', 'return', 'delete'].indexOf(action) < 0) { return null; }
    var it = null, items = feedModItems();
    for (var i = 0; i < items.length; i++) { if (items[i].id === id) { it = items[i]; break; } }
    if (!it) { return null; }
    var why = reason || '';
    var ch, ct;
    if (it.kind === 'chat') {
      ch = byId(FIX.CHATS || [], it.ref);
      if (action === 'approve') { ch.pending = false; ch.draft = false; delete ch.returned; }
      else if (action === 'return') { ch.returned = why || 'нужны правки'; }
      else { ch.pending = false; ch.closed = why || 'нарушение правил чатов'; }
      if (ch.owner === 'me') {
        feedNotice(action, ch.id, action === 'approve' ? 'Чат «' + ch.title + '» открыт для участников.'
          : action === 'return' ? 'Чат «' + ch.title + '» возвращён. Причина: ' + ch.returned + '.'
          : 'Чат «' + ch.title + '» закрыт. Причина: ' + ch.closed + '.');
      }
    } else {
      ct = it.target;
      if (ct === 'chat') {
        ch = byId(FIX.CHATS || [], it.ref);
        if (ch && action === 'return') { ch.warned = why || 'напоминание о правилах'; }
        if (ch && action === 'delete') { ch.closed = why || 'нарушение правил чатов'; ch.pending = false; }
      } else if (ct === 'message') {
        ch = byId(FIX.CHATS || [], it.chatId);
        var msg = ch && ch.messages ? ch.messages[it.msg] : null;
        if (msg && action === 'return') { msg.hidden = why || 'скрыто модератором'; }
        if (msg && action === 'delete') { msg.removed = true; }
      } else if (ct === 'person') {
        ch = byId(FIX.CHATS || [], it.chatId);
        if (ch && action === 'return') { ch.muted = ch.muted || []; pushUniq(ch.muted, it.ref); }
        if (ch && action === 'delete') { ch.blocked = ch.blocked || []; pushUniq(ch.blocked, it.ref); }
      }
      FEED_REPORTS.forEach(function (r) { if (!r.resolved && r.kind === ct && r.ref === it.ref) { r.resolved = action; } });
    }
    var log = { id: nextId(FEED_MOD_LOG, 'ml'), itemId: id, kind: it.kind, ref: it.ref, action: action, reason: why, time: feedNow(),
      status: action === 'approve' ? 'approved' : 'rejected', text: it.text, author: it.author, area: it.area, queued: it.time };
    if (it.kind === 'complaint') { log.target = it.target; log.count = it.count; log.reasons = it.reasons; }
    FEED_MOD_LOG.push(log);
    return log;
  }

  /* ---- единый реестр для консоли (контракт S8) ---- */
  function queueEntry(it) {
    var rep = it.kind === 'complaint';
    var e = { kind: rep ? 'report' : it.kind, id: rep ? it.target + ':' + it.ref : it.ref, text: it.text, author: it.author,
      ts: it.time, status: 'pending', area: it.area };
    if (rep) {
      e.target = it.target; e.ref = it.ref; e.count = it.count; e.reasons = it.reasons;
      ['chatId', 'msg'].forEach(function (k) { if (it[k] !== undefined) { e[k] = it[k]; } });
    }
    return e;
  }
  function logEntry(l) {
    var rep = l.kind === 'complaint';
    var e = { kind: rep ? 'report' : l.kind, id: rep ? l.itemId.replace(/^complaint:/, '') : l.ref, text: l.text, author: l.author,
      ts: l.time, status: l.status, area: l.area, action: l.action, reason: l.reason };
    if (rep) { e.target = l.target; e.ref = l.ref; e.count = l.count; e.reasons = l.reasons; }
    return e;
  }
  function moderationQueue(opts) {
    var out = feedModItems().map(queueEntry);
    if (opts && opts.all) { FEED_MOD_LOG.forEach(function (l) { out.push(logEntry(l)); }); }
    return out;
  }
  function moderationResolve(kind, id, action, reason) {
    var act = action === 'reject' ? 'return' : action;
    var itemId = kind === 'report' ? 'complaint:' + id : kind === 'chat' ? kind + ':' + id : '';
    if (!itemId) { return null; }
    return feedModDecide(itemId, act, reason);
  }

  /* ================= W4-B3: модерация записей на FIX.logic.moderation над FIX.S4.feed =================
     Очередь, срок ответа, «взять в работу», решения и журнал ведёт moderation.js; здесь — тонкая связка с интерфейсом:
     жалоба участника (feedReportPost), решение с последствиями для чата записи и уведомлением автору (feedModerate),
     начальная очередь демо (feedSeed). Чаты, сообщения и участники чатов остаются в контракте FEED_REPORTS/FEED_MOD_LOG. */
  var REASON_CODE = { 'Реклама': 'ad_like', 'Оскорбление': 'rude', 'Спам': 'spam', 'Другое': 'other' };
  function modState() { return FIX.S4 && FIX.S4.feed; }
  function modLogic() { return FIX.logic && FIX.logic.moderation; }
  function feedTrack(ae) { if (ae && ae.name && FIX.track) { try { FIX.track(ae.name, ae.props); } catch (e) { /* событие не критично */ } } }

  /* Жалоба участника на запись: moderation.report (приоритет 1); запись у заявителя скрывается внутри модуля, если её можно скрыть. */
  function feedReportPost(postId, reasonText) {
    var st = modState(), lg = modLogic();
    if (!st || !lg) { return { ok: false, code: 'no_state' }; }
    var r = lg.report(st, { targetKind: 'post', targetId: postId, reporterId: 'me', reason: REASON_CODE[reasonText] || 'other', now: feedNowAbs() });
    if (r.ok) { feedTrack(r.ae); }
    return r;
  }

  /* Строки очереди модерации по записям (жалобы, первые записи, фото, автофильтр, записи компаний): moderation.queue с sla. */
  function feedModRows(opts) {
    var st = modState(), lg = modLogic();
    if (!st || !lg) { return []; }
    return lg.queue(st, feedNowAbs(), Object.assign({ all: true }, opts || {})).filter(function (r) { return r.targetKind === 'post'; });
  }

  /* Что нужно сделать после решения: чат записи открывается при публикации и закрывается при скрытии, автору демо уходит уведомление. */
  function afterModeration(res) {
    var post = res.post, n = res.notice;
    feedTrack(res.ae);
    if (post && post.authorId === 'me' && n) { feedNotice(res.log.action === 'approve' ? 'approve' : res.log.action, post.id, n.text); }
    var ch = post ? chatOfPostId(post.id) : null;
    if (ch && post) {
      if (post.state === 'published') { ch.pending = false; ch.draft = false; delete ch.returned; }
      else if (post.state === 'hidden' || post.state === 'removed') { ch.pending = false; ch.closed = 'запись скрыта модератором'; }
    }
  }

  /* Единая точка действий модератора из консоли: take | release | approve | reject | hide | warn | mute. */
  function feedModerate(action, itemId, opts) {
    var st = modState(), lg = modLogic();
    if (!st || !lg) { return { ok: false, code: 'no_state' }; }
    opts = Object.assign({}, opts, { now: feedNowAbs() });
    if (action === 'take') { return lg.take(st, itemId, opts); }
    if (action === 'release') { return lg.release(st, itemId, opts); }
    var res = lg.decide(st, itemId, action, opts);
    if (res.ok) { afterModeration(res); }
    return res;
  }

  /* Начальная очередь демо (27.02, 11:10): записи создаёт feed.create, жалобы — moderation.report; время создания смещено назад,
     чтобы часть элементов была в сроке, а часть просрочена (moderation.sla_min = 15). Владелец демо — новый автор: пример hr05 из данных
     не считается ни одобренной записью, ни записью за сутки, поэтому его первая запись из R3 и A13 проходит премодерацию (RW-FEED-07),
     а три записи в сутки (feed.posts_per_day) он публикует сам. */
  function feedSeed(st) {
    var lg = FIX.logic;
    if (!st || !lg || !lg.feed || !lg.moderation || !lg.time) { return; }
    var now = lg.time.now();
    function mk(ago, draft, author, extra) {
      var r = lg.feed.create(st, draft, author, now - ago);
      if (!r.ok) { return null; }
      var p = r.post;
      p.time = lg.time.parse(p.createdAt).time;
      if (extra) { Object.keys(extra).forEach(function (k) { p[k] = extra[k]; }); }
      return p;
    }
    var comp = function (id, pack) { return { id: id, kind: 'company', companyId: id, packageId: pack }; };
    mk(41, { type: 'company', text: 'КлиентПоток разбирает воронку B2B-продаж на стенде Б-04: приносите свои цифры по этапам, и мы покажем, где теряются заявки. Разбор занимает 20 минут, запись у стенда.' },
      comp('ex02', 'premium'), { subject: 'company', paid: true, link: 'H2/ex02' });
    mk(27, { type: 'company', text: 'Павел Нестеров, руководитель внедрений «ИнтеллектОпс», в 16:30 показывает на стенде А-20, как автоматизировать приём заявок без найма людей. Принесите описание своего процесса, разберём его на месте.' },
      comp('ex06', 'premium'), { subject: 'person', paid: true, link: 'H2/ex06' });
    mk(3, { type: 'company', text: 'Логистик Про считает доставку по вашему маршруту на стенде Б-09 в Зоне 1: приносите адреса и объёмы, расчёт готов за 15 минут. По итогам вы получите сравнение трёх вариантов.' },
      comp('ex11', 'expo_plus'), { subject: 'company', paid: true, link: 'H2/ex11' });
    mk(14, { type: 'request', seek: 'tech', until: '28.02', task: 'sales',
      text: 'Ищу CRM для записи детей и учёта абонементов: двенадцать филиалов детского центра. Хочу сверить опыт с теми, кто уже внедрял такую систему.' },
      { id: 'p07', kind: 'participant' });
    mk(4, { type: 'request', seek: 'partners', until: '28.02', task: 'partners',
      text: 'Ищу агротех-проекты для инвестиций и пилот на полях юга: готов дать площадку и данные по дронам. Подробности расскажу на встрече.' },
      { id: 'p10', kind: 'participant' });
    mk(11, { type: 'photo', photos: [{ id: 'f02', mb: 0.02 }], text: 'Утренний кофе у площадки: кому интересно обсудить онлайн-запись клиентов, подходите к столу у входа.' },
      { id: 'p09', kind: 'participant' });
    mk(9, { type: 'insight', text: 'Личный опыт: после диагноза пересобрал режим работы и делегировал операционку. Делюсь выводами с сессии про управление собой.' },
      { id: 'p03', kind: 'participant' });
    var rep = function (ago, target, who, code) { lg.moderation.report(st, { targetKind: 'post', targetId: target, reporterId: who, reason: code, now: now - ago }); };
    rep(22, 'fp11', 'p03', 'ad_like');
    rep(18, 'fp11', 'p05', 'ad_like');
    rep(6, 'fp08', 'p13', 'other');
    if (st.authors && st.authors.me) { st.authors.me.published = 0; st.authors.me.byDay = {}; }
  }

  /* FEED_REQUESTS — живое представление запросов ленты для «Могу помочь» (B1): запросы типа request
     из состояния FIX.S4.feed. Свойство-геттер: sync.js и старый код читают его как массив. */
  function feedRequests() {
    return allPosts().filter(function (p) { return p.type === 'request'; });
  }

  /* ---- W4-B2: форма записи R3, фото, «Мои записи» ----
     Фото ленты: 8 встроенных нейтральных изображений demo/assets/feed/f01…f08.webp
     (скрипт qa/v4/tools/make_feed_images.py; без людей и внешних адресов, ~2 КБ каждое).
     Выбор из них или «Без фото»; до feed.photos_max (4); лимит размера и геоданные проверяет
     feed.validate по полям mb/bytes (встроенные снимки заведомо меньше feed.photo_max_mb). */
  var FEED_PHOTOS = [];
  for (var fi = 1; fi <= 8; fi++) {
    var fid = 'f' + (fi < 10 ? '0' : '') + fi;
    FEED_PHOTOS.push({ id: fid, src: 'assets/feed/' + fid + '.webp', name: 'Снимок с площадки ' + fi });
  }

  function feedNowAbs() { return L() ? L().now() : NOW_MIN; }

  /* Проверка черновика через FIX.logic.feed.validate над FIX.S4.feed — экран не дублирует правила.
     author: { id, kind: 'participant'|'company'|'organizer', companyId?, packageId? }. */
  function feedValidate(draft, author) {
    var st = FIX.S4 && FIX.S4.feed, lg = FIX.logic && FIX.logic.feed;
    if (!st || !lg) { return { ok: false, code: 'no_state' }; }
    try { return lg.validate(st, draft, author || { id: 'me', kind: 'participant' }, feedNowAbs()); }
    catch (e) { return { ok: false, code: 'validation_failed' }; }
  }

  /* Создание записи через feed.create: состояние, суточный счётчик, очередь модерации — в FIX.S4.feed;
     запись зеркалируется в FEED_POSTS (персистентность и F.post). Возвращает результат create. */
  function feedCreatePost(draft, author, opts) {
    var st = FIX.S4 && FIX.S4.feed, lg = FIX.logic && FIX.logic.feed;
    if (!st || !lg) { return { ok: false, code: 'no_state' }; }
    var r;
    try { r = lg.create(st, draft, author || { id: 'me', kind: 'participant' }, feedNowAbs(), opts); }
    catch (e) { return { ok: false, code: 'validation_failed' }; }
    if (!r.ok) { return r; }
    var p = r.post;
    p.time = feedNow();
    if (!byId(FEED_POSTS, p.id)) { FEED_POSTS.unshift(p); }
    if (r.ae && FIX.track) { try { FIX.track(r.ae.name, r.ae.props); } catch (e) { /* событие не критично */ } }
    return r;
  }

  /* «Мои записи»: все записи автора в любом состоянии (на проверке, опубликована, возвращена, закрыта),
     новые сверху — для списка в R1 и карточки R4. */
  function feedMyPosts(authorId) {
    return allPosts().filter(function (p) { return p.authorId === (authorId || 'me'); })
      .sort(function (a, b) { return (b.createdAt || 0) - (a.createdAt || 0); });
  }

  Object.assign(window.FIX, {
    FEED_POSTS: FEED_POSTS,
    FEED_TYPES: FEED_TYPES,
    FEED_KINDS: FEED_TYPES,          // прежнее имя: экраны настройки читают его до перевода на FEED_TYPES
    FEED_PROMPTS: FEED_PROMPTS,
    FEED_REASONS: FEED_REASONS,
    FEED_LIMIT: FEED_LIMIT,
    FEED_REPORTS: FEED_REPORTS,
    FEED_MOD_LOG: FEED_MOD_LOG,
    FEED_NOTICES: FEED_NOTICES,
    feedNow: feedNow,
    feedPost: feedPost,
    feedRequests: feedRequests,
    feedReport: feedReport,
    feedModItems: feedModItems,
    feedModDecide: feedModDecide,
    MODERATION_QUEUE_FEED: moderationQueue,
    moderationResolve: moderationResolve,
    feedReportPost: feedReportPost,
    feedModRows: feedModRows,
    feedModerate: feedModerate,
    feedSeed: feedSeed,
    FEED_PHOTOS: FEED_PHOTOS,
    feedValidate: feedValidate,
    feedCreatePost: feedCreatePost,
    feedMyPosts: feedMyPosts,
    post: feedPost
  });
  /* FEED_REQUESTS — getter: всегда свежая выборка из состояния ленты; запись игнорируется (синхронизация не ломает) */
  Object.defineProperty(window.FIX, 'FEED_REQUESTS', {
    get: feedRequests, set: function () {}, configurable: true, enumerable: true
  });
})();
