/* Блок R — «Лента и чаты». Этап S6: R1 Лента, R2 Настройка ленты, R3 Новая запись, R4 Карточка записи,
   R5 Мой чат, R6 Чат встречи, R7 Создать чат встречи. Данные: FIX.FEED_POSTS, FEED_KINDS, FEED_PROMPTS, FEED_REASONS,
   FEED_LIMIT (data/fx_feed.js) и FIX.CHATS (data/fx_shared.js, только чтение; новые чаты и сообщения добавляются в память).
   Стили — css/feed.css (префикс fd-). Состояние раздела живёт в D.st('R'), состояние экранов — в D.st(<id экрана>). */
(function () {
  'use strict';
  const D = window.Demo, F = window.FIX;
  const { esc, icon, paren, tag, avatar, plural } = D;

  /* ---------- общее состояние раздела ---------- */
  const S = D.st('R');
  if (!S.ready) {
    Object.assign(S, {
      ready: true,
      cfg: { hidden: {}, people: [] },   // сохранённая настройка ленты: скрытые виды и люди
      once: null,                        // настройка «Только в этот раз» (не сохраняется)
      reported: {},                      // postId → причина жалобы (запись скрыта у заявителя)
      sent: {},                          // postId → причина жалобы на нескрываемую запись (запись остаётся в ленте)
      going: {},                         // postId → отметка «Иду» владельца демо
      left: {}, joined: {},              // chatId (у архивного примера 'arch:chatId') → вышел из чата / вошёл в чат
      msgHidden: {},                     // 'chatId:индекс' → сообщение скрыто жалобой
      reports: [],                       // журнал жалоб демо (дубль в FIX.FEED_REPORTS, его читает консоль)
      rsel: null,                        // выбранная причина в листе жалобы
      keepBox: null, keepBoxAt: 0, keepBoxHash: ''   // прокрутка переписки R6 при перерисовке (экран .scr хранит оболочка)
    });
  }

  const cfg = () => S.once || S.cfg;
  const go = id => { location.hash = '#/' + id; };

  /* Правила и тексты, которые повторяются на нескольких экранах */
  const MOD_NOTE = 'Запись проверит модератор. Участники увидят её после проверки.';
  const CHAT_TERM = 'Чат встречи живёт до конца фестиваля; модерирует группа админов.';

  /* Автофильтр интро и чатов: внешние ссылки и телефоны не принимаются, внутренние ссылки допустимы (FR-FEED-06, FR-CHAT-07).
     Ссылка: протокол, www, t.me, e-mail или любой домен «имя.зона» с зоной из двух и более букв (.ru, .рф, .tech, .xyz…);
     зона пишется целиком строчными или прописными, иначе это конец предложения без пробела («конец.Начало»).
     Телефон: 10–11 цифр с «+», скобками, дефисами либо российская запись 8/7 и десять цифр; число без этих признаков
     (оборот, ИНН) телефоном не считается. */
  function hasLink(s) {
    if (/(https?:\/\/|hxxps?:\/\/|www\.|t\.me\/|[a-z0-9._-]+@[a-z0-9-]+\.[a-z]{2,})/i.test(s)) return true;
    return /[A-Za-zА-Яа-яЁё0-9][A-Za-zА-Яа-яЁё0-9-]*\.(?:[a-zа-яё]{2,}|[A-ZА-ЯЁ]{2,})(?![A-Za-zА-Яа-яЁё0-9-])/.test(s);
  }
  function hasPhone(s) {
    const m = s.match(/\+?[\d(][\d\s().-]{7,}\d/g) || [];
    for (let i = 0; i < m.length; i++) {
      const t = m[i].trim(), d = t.replace(/\D/g, '');
      if (d.length < 10) continue;
      const plus = t.charAt(0) === '+';
      if (plus && d.length <= 15) return true;
      if (d.length > 11) continue;
      const marked = /[()]/.test(t) || /\d\s?[-–]\s?\d/.test(t);
      const ru = d.length === 11 && /^[78][\s-]?\d{3}[\s-]?\d{3}[\s-]?\d{2}[\s-]?\d{2}$/.test(t);
      if (marked || ru) return true;
    }
    return false;
  }
  function badContent(t) {
    const s = String(t || '');
    if (hasLink(s)) return 'ссылки';
    if (hasPhone(s)) return 'телефоны';
    return '';
  }
  const BAD_TEXT = 'В записи нельзя указывать внешние ссылки и телефоны. Расскажите о себе словами: контакты откроются после знакомства.';

  /* ---------- люди и авторы ---------- */
  const nameOf = id => id === 'me' ? F.ME.name : ((F.person(id) || {}).name || id);
  const firstName = n => String(n || '').split(' ')[0];

  /* ---------- лента: состояние FIX.S4.feed, ранжирование FIX.logic.feed ---------- */
  const feedSt = () => (F.S4 && F.S4.feed) || null;
  const feedLogic = () => (F.logic && F.logic.feed) || null;
  const nowMin = () => (F.logic && F.logic.time ? F.logic.time.now() : 3550);
  const viewerProfile = () => { try { return F.logic && F.logic.profileOf ? F.logic.profileOf('me') : {}; } catch (e) { return {}; } };
  const allAuthorIds = () => { const st = feedSt(); return st ? st.posts.map(p => p.authorId).filter(Boolean) : []; };
  function circleOkFn() { return D.circle ? D.circle.predicate(allAuthorIds()) : function () { return true; }; }
  function rankCtx() { return { now: nowMin(), profile: viewerProfile(), circleOk: circleOkFn() }; }
  const isPinnedPost = p => p.type === 'important' && !!p.pinned;
  const isMine = p => p.authorId === 'me';
  const isUnhideable = p => { const L = feedLogic(); return !!(L && L.isUnhideable ? L.isUnhideable(p) : (isPinnedPost(p) || p.packageId === 'partner')); };
  const savedByMe = p => { const st = feedSt(); return !!(st && st.saves && (st.saves[p.id] || []).indexOf('me') >= 0); };
  const respondedByMe = p => { const st = feedSt(); return !!(st && st.responses && (st.responses[p.id] || []).some(r => r.by === 'me')); };
  /* настройка ленты: скрытые виды и люди; закреплённое «Важное» и свои записи не сужаются (D-72) */
  function settingsVisible(p) {
    if (isPinnedPost(p) || isMine(p)) return true;
    if (S.reported[p.id]) return false;
    const c = cfg();
    if (c.hidden[p.type]) return false;
    if (c.people.indexOf(p.authorId) >= 0) return false;
    return true;
  }
  /* поток: feed.rank по профилю FIX.ME и демо-часам → пилюля feed.filter → настройка; возвращает [{post,rank,why}] */
  function rankedRows(filterId) {
    const st = feedSt(), L = feedLogic();
    if (!st || !L) return [];
    let rows = [];
    try { rows = L.rank(st, 'me', undefined, rankCtx()) || []; } catch (e) { rows = []; }
    try { rows = L.filter(rows, filterId || 'all'); } catch (e) { /* неизвестный фильтр — без фильтра */ }
    return rows.filter(r => settingsVisible(r.post || r));
  }

  function authorOf(p) {
    if (p.authorKind === 'organizer') {
      return { name: 'Атланты Сити', sub: 'Организаторы', go: '', cls: 'accent', pid: null };
    }
    if (p.authorKind === 'company') {
      const ex = F.exhibitor && F.exhibitor(p.authorId);
      const pt = (F.PARTNERS || []).find(x => x.id === p.authorId);
      if (ex) { return { name: ex.name || p.authorId, sub: 'Компания' + (ex.stand ? ' · ' + ex.stand : ''), go: 'H2/' + p.authorId, cls: '', pid: null }; }
      if (pt) { return { name: pt.name || p.authorId, sub: 'Партнёр фестиваля', go: 'K2/' + p.authorId, cls: '', pid: null }; }
      return { name: p.authorId, sub: 'Компания', go: '', cls: '', pid: null };
    }
    const pid = p.authorId;
    if (pid === 'me') return { name: F.ME.name, sub: 'Вы · ' + F.ME.company, go: 'L7', cls: '', pid: 'me' };
    const pe = F.person(pid) || {};
    return { name: pe.name || pid, sub: [pe.role, pe.company].filter(Boolean).join(' · '), go: 'F2/' + pid, cls: '', pid: pid };
  }

  /* ---------- «Иду», чат записи ---------- */
  function chatOfPost(p) {
    if (p.chatId) return F.chat(p.chatId);
    return (F.CHATS || []).find(c => c.postId === p.id);
  }
  function isGoing(p) {
    if (S.going[p.id] !== undefined) return S.going[p.id];
    return !!(F.pathFind && F.pathFind('networking', p.id));
  }
  function goingIds(p) {
    const ids = (p.going || []).slice();
    if (isGoing(p)) ids.unshift('me');
    return ids;
  }
  /* мест нет: отметок «Иду» столько, сколько мест в чате записи (лимит из данных), а сам участник не отмечен */
  function noSeats(p) {
    const ch = chatOfPost(p);
    return !!(ch && ch.limit && !isGoing(p) && goingIds(p).length >= ch.limit);
  }

  /* ---------- общие кнопки ---------- */
  function pathBtn(type, ref, o) {
    o = o || {};
    const it = F.pathFind ? F.pathFind(type, ref, o.day, o.time) : null;
    if (it) {
      return '<button class="btn btn-secondary btn-sm fd-b in" data-go="B4/' + dayId(it.day) + '">' + icon('check') + 'В пути</button>';
    }
    return '<button class="btn btn-secondary btn-sm fd-b" data-act="path-add" data-type="' + type + '" data-ref="' + esc(ref) + '"' +
      (o.day ? ' data-day="' + esc(o.day) + '"' : '') + (o.time ? ' data-time="' + esc(o.time) + '"' : '') + '>+ Путь</button>';
  }
  const goBtn = (to, label, cls, extra) =>
    '<button class="btn ' + (cls || 'btn-secondary') + ' btn-sm fd-b' + (extra || '') + '" data-go="' + esc(to) + '">' + label + '</button>';

  function linkLabel(link) {
    return ({ E1: 'На карте', C3: 'К сессии', D1: 'Менторские', B8: 'Открыть дайджест', F12: 'Компания автора', H2: 'Карточка решения', K2: 'Карточка партнёра' })[String(link).split('/')[0]] || 'Открыть';
  }

  /* ---------- вид записи: тип, значок и тон левой линии (design/07, цвета из токенов) ---------- */
  const TYPE_VIEW = {
    important: { ic: 'alert', label: 'Важное', tone: 'err' },
    insight: { ic: 'spark', label: 'Инсайт', tone: 'ok' },
    request: { ic: 'help', label: 'Запрос', tone: 'accent' },
    pitch: { ic: 'briefcase', label: 'Питч', tone: 'warn' },
    photo: { ic: 'grid', label: 'Фото', tone: 'dim' },
    event: { ic: 'calendar', label: 'Событие', tone: 'ok' },
    company: { ic: 'building', label: 'Компания', tone: 'warn' }
  };
  const viewOf = p => TYPE_VIEW[p.type] || { ic: 'dot', label: 'Запись', tone: 'dim' };

  /* название тега: id словаря TASKS или LABELS (метки сферы) → имя; неизвестный id показываем как есть */
  function tagName(id) {
    const d = F.dict;
    if (!d || !d.name) return id;
    const t = d.name('TASKS', id), l = d.name('LABELS', id), s = d.name('SEEK', id);
    return (t && t !== id) ? t : (l && l !== id ? l : (s && s !== id ? s : id));
  }
  /* метки записи: до трёх из словаря «Задачи» и меток сферы + служебные (срочно, проверка, сохранено) */
  function tagsHTML(p) {
    const t = [];
    (p.tags || []).slice(0, 3).forEach(x => t.push(tag(tagName(x))));
    if (p.urgent) t.push(tag('срочно', 'urgent'));
    if (p.paid && p.type === 'company') t.push(tag('на площадке'));
    if (p.review || p.state === 'pending') t.push('<span class="tag fd-review">' + icon('clock') + 'Проверит модератор</span>');
    if (p.returned || p.state === 'rejected') t.push('<span class="tag fd-review">' + icon('alert') + 'Возвращена</span>');
    if (p.state === 'hidden' && isMine(p)) t.push('<span class="tag fd-review">' + icon('eye') + 'Скрыта модератором</span>');
    if (p.state === 'removed' && isMine(p)) t.push('<span class="tag fd-review">' + icon('alert') + 'Снята с публикации</span>');
    return t.join('');
  }
  /* верхняя строка карточки: значок и подпись типа, организаторы, время */
  function kindRow(p, o) {
    const v = viewOf(p);
    return '<div class="fd-kind"><span class="fd-kic">' + icon(v.ic) + '</span><span class="fd-klabel">' + esc(v.label) + '</span>' +
      (p.authorKind === 'organizer' ? '<span class="fd-kcap">Организаторы</span>' : '') +
      (o && o.noTime ? '' : '<span class="fd-time">' + esc(p.time || '') + '</span>') + '</div>';
  }
  function authorRow(p, o) {
    if (p.authorKind === 'organizer') return '';
    const a = authorOf(p);
    const inner = avatar(a.name, a.cls) + '<span class="fd-who"><span class="fd-name">' + esc(a.name) + '</span><span class="fd-sub">' + esc(a.sub) + '</span></span>';
    return '<div class="fd-head">' + (a.go && !(o && o.plain)
      ? '<button class="fd-author" data-go="' + esc(a.go) + '">' + inner + '</button>'
      : '<div class="fd-author">' + inner + '</div>') + '</div>';
  }
  const tagsRow = p => { const h = tagsHTML(p); return h ? '<div class="fd-tags">' + h + '</div>' : ''; };

  /* ---------- содержимое карточки по видам ---------- */
  function fileHTML(p, full) {
    const a = p.attach; if (!a) return '';
    const inner = icon('file') + '<span class="fd-file-t"><b>' + esc(a.name) + '</b><span class="cap">' + esc(a.size || '') + '</span></span>' +
      (full ? '<span class="fd-file-go">Открыть</span>' : '');
    return full
      ? '<button class="fd-file" data-act="r-file" data-arg="' + esc(a.name) + '">' + inner + '</button>'
      : '<div class="fd-file">' + inner + '</div>';
  }
  function eventHTML(p, full) {
    const ids = goingIds(p), ch = chatOfPost(p);
    let h = '';
    const when = p.whenWhere || (p.event && p.event.place ? (F.logic && F.logic.time ? F.logic.time.hhmm(p.event.start) + ' · ' : '') + p.event.place : '');
    if (when) h += '<div class="fd-when">' + icon('pin') + '<span>' + esc(when) + '</span></div>';
    if (!ids.length) {
      h += '<div class="fd-going"><span class="cap">Пока никто не отметился</span></div>';
    } else {
      const stack = ids.slice(0, 5).map(id => avatar(nameOf(id), 'sm')).join('');
      h += '<div class="fd-going"><div class="avatar-stack">' + stack + '</div><span class="cap"><b>Идут: ' + ids.length + '</b>' +
        (ch && ch.limit ? ' из ' + ch.limit : '') + '</span></div>';
    }
    return h;
  }
  function photosHTML(p) {
    if (!p.photos || !p.photos.length) return '';
    /* записи хранят фото идентификаторами встроенного набора (feed.create); объекты {src,name} — из старых данных */
    const pool = F.FEED_PHOTOS || [];
    const items = p.photos.slice(0, 4).map(ph0 => {
      const ph = typeof ph0 === 'string' ? (pool.find(x => x.id === ph0) || { id: ph0, name: ph0 }) : (ph0 || {});
      return ph.src
        ? '<div class="fd-photo"><img class="fd-photo-img" src="' + esc(ph.src) + '" alt="' + esc(ph.name || 'Фото') + '" loading="lazy"><span class="fd-photo-t">' + esc(ph.name || 'Фото') + '</span></div>'
        : '<div class="fd-photo"><span class="fd-photo-ic">' + icon('grid') + '</span><span class="fd-photo-t">' + esc(ph.name || 'Фото') + '</span></div>';
    }).join('');
    return '<div class="fd-photos">' + items + '</div>';
  }
  function pitchHTML(p) {
    if (p.type !== 'pitch' || !p.pitch) return '';
    return '<div class="fd-pitch">' + icon('briefcase') + '<span class="fd-pitch-t"><b>' + esc(p.pitch.who || '') + '</b>' +
      '<span class="cap">' + esc([p.pitch.offer, p.pitch.seekWho ? 'ищет: ' + tagName(p.pitch.seekWho) : ''].filter(Boolean).join(' · ')) + '</span></span></div>';
  }
  function requestHTML(p) {
    if (p.type !== 'request') return '';
    const until = p.until ? String(p.until) : '';
    const n = p.responses || 0;
    return '<div class="fd-req">' + icon('help') + '<span class="fd-req-t"><span class="cap">Запрос' +
      (until ? ' · до ' + esc(until) : '') + (n ? ' · откликов: ' + n : '') + '</span></span></div>';
  }
  function extraHTML(p, full) {
    let h = '';
    if (p.attach) h += fileHTML(p, full);
    if (p.type === 'event') h += eventHTML(p, full);
    h += pitchHTML(p) + requestHTML(p) + photosHTML(p);
    return h;
  }

  /* ---------- кнопки действий по видам (design/07: «Откликнуться» / «Сохранить») ---------- */
  function saveBtn(p) {
    const on = savedByMe(p);
    return '<button class="btn btn-sm fd-b ' + (on ? 'btn-primary' : 'btn-secondary') + '" data-act="r-save" data-arg="' + esc(p.id) +
      '" aria-pressed="' + on + '">' + (on ? icon('check') : icon('bookmark')) + (on ? 'Сохранено' : 'Сохранить') + '</button>';
  }
  function actsHTML(p) {
    if (isMine(p)) {
      if (p.returned || p.state === 'rejected') return '<div class="fd-acts">' + goBtn('R3', 'Написать заново', 'btn-secondary', ' wide') + '</div>';
      if (p.state === 'pending') return '';
      if (p.type === 'event' && !chatOfPost(p)) return '<div class="fd-acts">' + goBtn('R7/' + p.id, 'Создать чат встречи', 'btn-secondary', ' wide') + '</div>';
      if (p.type === 'event') return '<div class="fd-acts">' + goBtn('R6/' + chatOfPost(p).id, 'Чат встречи', 'btn-secondary', ' wide') + '</div>';
      return '';
    }
    const a = authorOf(p);
    let acts = '';
    if (p.type === 'request') {
      acts = respondedByMe(p)
        ? '<button class="btn btn-primary btn-sm fd-b" disabled aria-disabled="true">' + icon('check') + 'Вы откликнулись</button>'
        : '<button class="btn btn-primary btn-sm fd-b" data-act="r-respond" data-arg="' + esc(p.id) + '">' + icon('arrowUR') + 'Откликнуться</button>';
    } else if (p.type === 'pitch' && a.pid) {
      acts = goBtn('F11/' + a.pid, 'Откликнуться', 'btn-primary', ' wide');
    } else if (p.type === 'event') {
      const ch = chatOfPost(p), on = isGoing(p), full = noSeats(p);
      const going = full
        ? '<button class="btn btn-sm fd-b btn-secondary" disabled aria-disabled="true">Мест нет</button>'
        : '<button class="btn btn-sm fd-b ' + (on ? 'btn-primary' : 'btn-secondary') + '" data-act="r-going" data-arg="' + esc(p.id) +
          '" aria-pressed="' + on + '">' + (on ? icon('check') : '') + 'Иду</button>';
      acts = going + (ch ? goBtn('R6/' + ch.id, 'Чат встречи', 'btn-secondary') : '');
    } else if (p.link) {
      acts = goBtn(p.link, linkLabel(p.link), 'btn-secondary', ' wide');
    } else if (a.go && a.go.indexOf('H2/') === 0) {
      acts = goBtn(a.go, 'Карточка компании', 'btn-secondary', ' wide');
    } else if (a.go && a.go.indexOf('K2/') === 0) {
      acts = goBtn(a.go, 'Карточка партнёра', 'btn-secondary', ' wide');
    }
    return '<div class="fd-acts">' + acts + saveBtn(p) +
      '<button class="btn btn-ghost btn-sm fd-b wide" data-act="r-why" data-arg="' + esc(p.id) + '">' + icon('spark') + 'Почему вы это видите</button></div>';
  }

  /* ---------- карточка записи в ленте (R1) и в полном виде (R4) ---------- */
  /* причина решения модератора для автора: название шаблона отказа по коду (moderation.TEMPLATES), код участнику не показываем */
  function modReason(p) {
    const T = F.logic && F.logic.moderation && F.logic.moderation.TEMPLATES;
    const t = T && p.rejectCode ? T[p.rejectCode] : null;
    return p.returned || (t ? t.title : '') || 'запись не соответствует правилам ленты';
  }
  function mineNote(p) {
    if (!isMine(p)) return '';
    return '<div class="cap fd-mine">' + (p.returned || p.state === 'rejected' ? 'Модератор вернул запись. Причина: ' + esc(modReason(p)) + '.'
      : p.state === 'hidden' ? 'Модератор скрыл запись. Причина: ' + esc(modReason(p)) + '.'
        : p.state === 'removed' ? 'Запись снята с публикации. Причина: ' + esc(modReason(p)) + '.'
          : p.state === 'pending' ? 'Ваша запись. Видна вам, у участников появится после проверки модератора.'
            : 'Ваша запись опубликована: её видят участники.') + '</div>';
  }
  function cardHTML(p, o) {
    o = o || {};
    const v = viewOf(p);
    return '<article class="card interactive fd-card fd-t-' + v.tone + (o.pinned ? ' fd-pinned' : '') +
      '" data-go="R4/' + esc(p.id) + '" data-post="' + esc(p.id) + '" data-type="' + esc(p.type) + '">' +
      kindRow(p) + authorRow(p) + tagsRow(p) +
      (p.title ? '<div class="fd-title">' + esc(p.title) + '</div>' : '') +
      '<p class="fd-text">' + esc(p.text) + '</p>' +
      extraHTML(p, false) + mineNote(p) + actsHTML(p) +
      '</article>';
  }

  /* ---------- листы подтверждения ---------- */
  function reasonsHTML() {
    return '<div class="fd-reasons">' + (F.FEED_REASONS || []).map(r =>
      '<button class="chip fd-chip" data-act="r-reason" data-arg="' + esc(r) + '">' + esc(r) + '</button>').join('') + '</div>';
  }
  /* Лист жалобы: kind — post | chat | msg | user. Подтверждение кнопкой в листе (FR-FEED-09, FR-CHAT-05).
     «Важное» организаторов и записи партнёров показываются всегда (D-72, RW-FEED-02): жалоба уходит модератору, запись остаётся в ленте. */
  function openReport(o) {
    S.rsel = null; S.report = o;
    const title = { post: 'Пожаловаться на запись', chat: 'Пожаловаться на чат', msg: 'Пожаловаться на сообщение', user: 'Пожаловаться на участника' }[o.kind];
    const note = o.kind === 'post'
      ? (o.locked ? 'Важные сообщения организаторов и записи партнёров показываются всегда: обращение получит модератор, а запись останется в ленте.'
        : 'Запись сразу скроется у вас. Обращение получат главный модератор и дежурный.')
      : o.kind === 'msg'
        ? 'Сообщение сразу скроется у вас. Обращение получит группа админов чатов.'
        : o.kind === 'chat'
          ? 'Обращение получит группа админов чатов. Чтобы пожаловаться на сообщение или участника, нажмите на сообщение в переписке.'
          : 'Обращение получит группа админов чатов; решение и причина попадут в журнал.';
    D.openSheet('<div class="sheet-title">' + esc(title) + '</div>' +
      (o.preview ? '<div class="fd-quote">' + esc(o.preview) + '</div>' : '') +
      '<div class="cap" style="margin:10px 0 8px">Причина</div>' + reasonsHTML() +
      '<p class="cap" style="margin-top:12px">' + esc(note) + '</p>' +
      '<button class="btn btn-primary btn-block" data-act="r-report-send" disabled>Отправить жалобу</button>' +
      '<button class="btn btn-ghost btn-block" data-act="sheet-close">Отмена</button>');
  }
  D.action('r-reason', el => {
    S.rsel = el.dataset.arg;
    document.querySelectorAll('.fd-reasons .chip').forEach(c => c.classList.toggle('on', c === el));
    const b = document.querySelector('[data-act="r-report-send"]'); if (b) b.removeAttribute('disabled');
  });
  /* жалоба на запись — moderation.report над FIX.S4.feed (очередь P9 с приоритетом 1); на чат, сообщение и участника — журнал
     FIX.FEED_REPORTS, очередь чатов читает его через FIX.MODERATION_QUEUE_FEED() */
  function logReport(o, why) {
    if (o.kind === 'post') return F.feedReportPost ? F.feedReportPost(o.id, why) : { ok: false, code: 'no_state' };
    if (!F.feedReport) return null;
    if (o.kind === 'chat') F.feedReport({ kind: 'chat', ref: o.id, reason: why });
    else if (o.kind === 'msg') F.feedReport({ kind: 'message', ref: o.id, reason: why, chatId: o.chatId, msg: Number(String(o.id).split(':')[1]) });
    else F.feedReport({ kind: 'person', ref: o.id, reason: why, chatId: o.chatId, person: o.id });
  }
  D.action('r-report-send', () => {
    const o = S.report, why = S.rsel; if (!o || !why) return;
    S.reports.push({ kind: o.kind, id: o.id, reason: why });
    const res = logReport(o, why);
    D.closeSheet();
    if (o.kind === 'post') {
      if (res && !res.ok) { D.toast('Жалобу отправить не удалось: запись уже изменена'); D.rerender(); return; }
      const p = F.post(o.id);
      const locked = p ? isUnhideable(p) : !!o.locked;
      if (locked) {
        S.sent[o.id] = why;
        D.toast('Жалоба отправлена модератору. Запись остаётся в ленте: показывается всегда');
        D.rerender();
        return;
      }
      S.reported[o.id] = why;
      D.toast('Жалоба отправлена. Запись скрыта у вас');
      if (/^#\/R4/.test(location.hash)) { go('R1'); } else { D.rerender(); }
    } else if (o.kind === 'msg') {
      S.msgHidden[o.id] = true;
      D.toast('Жалоба отправлена. Сообщение скрыто у вас');
      D.rerender();
    } else {
      D.toast('Жалоба отправлена группе админов чатов');
    }
  });

  /* Выход из раздела сбрасывает «Только в этот раз»; уход с R2 сбрасывает неприменённый черновик */
  window.addEventListener('hashchange', () => {
    const m = location.hash.match(/^#\/([A-Z])(\d+)/);
    if (!m || m[1] !== 'R') S.once = null;
    if (!(m && m[1] === 'R' && m[2] === '2')) D.st('R2').draft = null;
  });

  /* ---------- общие части экрана ---------- */
  const seg = active => '<div class="fd-segwrap">' + D.segbar([['R1', 'Лента'], ['R5', 'Мой чат']], active) + '</div>';
  function emptyBox(title, text, btn, ic) {
    return '<div class="empty fd-empty">' + icon(ic || 'feed') + '<div class="e-title">' + esc(title) + '</div><div class="e-text">' + esc(text) + '</div>' + (btn || '') + '</div>';
  }

  /* ---------- «Мои записи» (B2): все записи автора в любом состоянии, новые сверху ---------- */
  const MY_STATE = {
    pending: 'на проверке', published: 'опубликована', rejected: 'возвращена',
    hidden: 'скрыта', removed: 'удалена', expired: 'срок истёк'
  };
  const REQ_STATE = { open: 'ищет помощи', responded: 'есть отклики', helped: 'помогло', closed: 'закрыт' };
  function myStateLabel(p) {
    if (p.type === 'request' && p.state === 'published' && p.reqState && p.reqState !== 'open') {
      return 'опубликована · ' + (REQ_STATE[p.reqState] || p.reqState);
    }
    return MY_STATE[p.state] || (p.returned ? 'возвращена' : 'на проверке');
  }
  function myPostsHTML() {
    const list = F.feedMyPosts ? F.feedMyPosts('me') : [];
    if (!list.length) return '';
    const vIcon = { pending: 'clock', published: 'check', rejected: 'alert', hidden: 'eye', removed: 'minusCircle', expired: 'clock' };
    const rows = list.slice(0, 8).map(p => {
      const st = p.state === 'pending' || p.returned || p.state === 'rejected' ? 'warn' : (p.state === 'published' ? 'ok' : '');
      return '<button class="fd-myrow" data-go="R4/' + esc(p.id) + '">' +
        '<span class="fd-my-ic ' + st + '">' + icon(vIcon[p.state] || 'feed') + '</span>' +
        '<span class="fd-my-t"><b>' + esc((p.text || '').slice(0, 90)) + (String(p.text || '').length > 90 ? '…' : '') + '</b>' +
        '<span class="cap">' + esc(viewOf(p).label) + ' · ' + esc(myStateLabel(p)) +
        (p.type === 'request' && p.responses ? ' · откликов: ' + p.responses : '') + '</span></span>' + icon('chevR') + '</button>';
    }).join('');
    return '<section class="fd-my"><div class="sec-title fd-sec">Мои записи · ' + list.length + '</div>' +
      '<div class="card fd-box fd-mybox">' + rows + '</div></section>';
  }

  /* ======================= R1 Лента ======================= */
  D.register('R1', {
    tab: 'R1',
    meta: {
      title: 'R1 · Лента',
      role: 'Участник: лента записей (корневой экран вкладки «Лента»)',
      fr: ['FR-FEED-01', 'FR-FEED-02', 'FR-FEED-03', 'FR-FEED-08', 'FR-FEED-12', 'FR-UI-08'],
      ac: ['AC-FEED-01', 'AC-FEED-03', 'AC-FEED-08', 'AC-FEED-12'],
      what: [
        'Сегменты «Лента» и «Мой чат», пилюли-фильтры «Запросы», «Инсайты», «Питчи», «Фото и события», чип «Круг», кнопка «Настроить» (R2), плавающая «+» (R3).',
        'Секция «Важное»: закреплённые сообщения организаторов — при любом фильтре и круге. Ниже поток «Для вас»: записи ранжируются по вашему профилю и демо-часам, не больше двух подряд от одного автора.',
        'Карточка записи: тип, автор или компания со стендом, текст, до трёх тегов из словаря «Задачи» и меток сферы. Действия: «Откликнуться» у запроса, «Сохранить», «Почему вы это видите», переход в карточку R4.',
        'Состояния: фильтр без записей, настройка «Только в этот раз», своя запись на проверке, запись скрыта жалобой или настройкой.'
      ],
      rules: [
        'Источники ленты: организаторы, компании-участники и записи участников; внешних лент и соцсетей нет.',
        'Важные сообщения организаторов показываются всегда и не сужаются фильтрами и кругом (D-72); записи компаний — не чаще одной из шести подряд (D-62).',
        'Скрытые настройкой виды и авторы не попадают в ленту; «Важное» и свои записи видны всегда.',
        'Отметка «Иду» не создаёт записи в расписании; когда мест нет, вместо неё «Мест нет».'
      ],
      depends: ['D-33', 'D-62', 'D-72', 'D-54']
    },
    html(ctx) {
      const L = feedLogic();
      const fids = ['all'].concat(L ? L.FILTERS.map(x => x.id) : []);
      const f = fids.indexOf(ctx.param) >= 0 ? ctx.param : 'all';
      const rows = rankedRows(f);
      const pinned = rows.filter(r => isPinnedPost(r.post || r));
      const stream = rows.filter(r => !isPinnedPost(r.post || r));
      const all = rankedRows('all');
      const streamAll = all.filter(r => !isPinnedPost(r.post || r));
      /* счётчики пилюль — по потоку «Для вас» без фильтра вида */
      const pillN = fid => {
        const fl = L && L.FILTERS.find(x => x.id === fid);
        if (!fl) return 0;
        return streamAll.filter(r => fl.types.indexOf((r.post || r).type) >= 0).length;
      };

      let chips = '<button class="chip fd-chip' + (f === 'all' ? ' on' : '') + '" data-go="R1">Все <span class="fd-n">' + all.length + '</span></button>';
      (L ? L.FILTERS : []).forEach(fl => {
        const n = pillN(fl.id);
        if (!n && f !== fl.id) return;
        chips += '<button class="chip fd-chip' + (f === fl.id ? ' on' : '') + '" data-go="R1/' + fl.id + '">' + esc(fl.label) +
          ' <span class="fd-n">' + n + '</span></button>';
      });

      const hiddenTypes = Object.keys(cfg().hidden).filter(k => cfg().hidden[k]).length;
      const hiddenPeople = (cfg().people || []).length;
      const note = S.once
        ? '<div class="banner info fd-notice">' + icon('eye') + '<div class="grow"><div class="b-title">Настройка только на этот раз</div>' +
          '<div class="cap">Сохранённая настройка вернётся, когда вы выйдете из раздела «Лента».</div>' +
          '<button class="feed-link" data-act="r-once-reset">Вернуть сохранённую ' + icon('chevR') + '</button></div></div>'
        : '';
      /* решения модератора по записям и чатам владельца демо (FIX.FEED_NOTICES) */
      const notices = (F.FEED_NOTICES || []).filter(n => n.to === 'me' && !n.seen).map(n =>
        '<div class="banner info fd-notice">' + icon('info') + '<div class="grow"><div class="b-title">' + (n.kind === 'approve' ? 'Модератор одобрил' : 'Решение модератора') + '</div>' +
        '<div class="cap">' + esc(n.text) + '</div><button class="feed-link" data-act="r-notice-seen" data-arg="' + esc(n.id) + '">Понятно</button></div></div>').join('');

      const filterLabel = f === 'all' ? 'Все записи' : ((L.FILTERS.find(x => x.id === f) || {}).label || 'Все записи');
      const meta = '<div class="fd-meta"><span class="cap"><b>' + esc(filterLabel) + '</b> · ' + rows.length + ' ' +
        plural(rows.length, ['запись', 'записи', 'записей']) +
        (hiddenTypes + hiddenPeople ? ' · скрыто: ' + (hiddenTypes + hiddenPeople) : '') + '</span>' +
        '<button class="btn btn-secondary btn-sm fd-b" data-go="R2">' + icon('cog') + 'Настроить</button></div>';

      const pin = pinned.length
        ? '<section class="fd-pinbox" aria-label="Важное"><div class="fd-pinhead">' + icon('pin') + '<b>Важное</b><span class="cap">закреплено организаторами</span></div>' +
          '<div class="fd-list">' + pinned.map(r => cardHTML(r.post || r, { pinned: true })).join('') + '</div></section>'
        : '';
      const list = stream.length
        ? '<div class="fd-list">' + stream.map(r => cardHTML(r.post || r)).join('') + '</div>'
        : emptyBox('Записей нет', f === 'all'
          ? 'Все виды скрыты настройкой или записи закончились. Включите виды в настройке ленты.'
          : 'В этом фильтре пока ничего нет или он скрыт настройкой. Посмотрите все записи.',
          '<button class="btn btn-secondary btn-sm fd-b" data-go="' + (f === 'all' ? 'R2' : 'R1') + '">' + (f === 'all' ? 'Настроить ленту' : 'Показать все') + '</button>');

      const myChats = (F.CHATS || []).filter(c => c.kind === 'meetup' && isMemberOf(c));
      const teaser = '<button class="card interactive fd-teaser" data-go="R5">' + icon('chat') +
        '<span class="grow"><b>Мой чат</b><span class="cap">Чат по билету «' + esc(F.ME.tariff) + '» и ' + myChats.length + ' ' +
        plural(myChats.length, ['чат встречи', 'чата встреч', 'чатов встреч']) + '</span></span>' + icon('chevR') + '</button>';

      /* просмотр ленты — событие аналитики feed_post_viewed по записям потока (до 20, один раз на адрес) */
      const hkey = location.hash;
      if (S.feedSeen !== hkey && F.track) {
        S.feedSeen = hkey;
        rows.slice(0, 20).forEach((r, i) => { const p = r.post || r; F.track('feed_post_viewed', { post_id: p.id, type: p.type, position: i }); });
      }

      return '<div class="scr">' +
        D.head({ eyebrow: 'Лента и чаты', title: 'Лента', sub: 'Важное от организаторов и записи для вас', paren: paren('для вас — по вашему профилю') }) +
        seg('R1') + D.chipRail(chips) +
        '<div class="fd-body">' + notices + note + (D.circle ? D.circle.bar() : '') + meta + pin + myPostsHTML() +
        '<div class="sec-title fd-sec">Для вас</div>' + list + (f === 'all' ? teaser : '') + '</div>' +
        '</div>' +
        /* плавающая «+» лежит рядом с .scr в оболочке экрана: не прокручивается и не входит в сетку содержимого */
        '<div class="fd-fab-wrap"><button class="fd-fab" data-go="R3" aria-label="Новая запись">' + icon('plus') + '</button></div>';
    }
  });

  D.action('r-notice-seen', el => {
    const n = (F.FEED_NOTICES || []).find(x => x.id === el.dataset.arg); if (n) n.seen = true;
    D.rerender();
  });

  D.action('r-once-reset', () => { S.once = null; D.toast('Сохранённая настройка вернулась'); D.rerender(); });
  D.action('r-going', el => {
    const p = F.post(el.dataset.arg); if (!p) return;
    const on = !isGoing(p);
    if (on && noSeats(p)) { D.toast('Мест нет: все места на встречу заняты'); return; }
    S.going[p.id] = on;
    if (on && F.track) { F.track('feed_post_action', { action: 'going', type: p.type }); }
    D.toast(on ? 'Отметка «Иду» поставлена. В расписание встреча не добавляется' : 'Отметка «Иду» снята');
    D.rerender();
  });
  D.action('r-file', el => D.toast('Файл «' + el.dataset.arg + '» откроется на телефоне; в демо он не загружается'));

  /* «Сохранить» — feed.save/unsave в состоянии FIX.S4.feed (одно сохранение от человека, свою запись нельзя) */
  D.action('r-save', el => {
    const L = feedLogic(), st = feedSt();
    const p = F.post(el.dataset.arg);
    if (!p || !L || !st) { D.toast('Не удалось сохранить запись'); return; }
    const on = savedByMe(p);
    const r = on ? L.unsave(st, p.id, 'me') : L.save(st, p.id, 'me');
    if (r.ok) {
      if (F.track) { F.track('feed_post_action', { action: 'save', type: p.type }); }
      if (!on && F.POINTS) { try { F.POINTS.saved(p.id); } catch (e) { /* пилот баллов не должен ломать сохранение */ } }
      D.toast(on ? 'Запись убрана из сохранённых' : 'Запись сохранена');
      D.rerender();
    } else {
      D.toast(r.code === 'forbidden' ? 'Свою запись сохранять не нужно' : 'Не удалось сохранить запись');
    }
  });

  /* «Откликнуться» на запрос — feed.respond: отклик создаёт знакомство через meet (ctx.sendIntro),
     отказ знакомства возвращается как есть, состояние ленты не меняется */
  D.action('r-respond', el => {
    const L = feedLogic(), st = feedSt();
    const p = F.post(el.dataset.arg);
    if (!p || !L || !st) { D.toast('Запись не найдена'); return; }
    const ctx = {
      now: nowMin(),
      profile: viewerProfile(),
      sendIntro: (from, to, ci) => {
        if (from !== 'me' || !F.MEET4 || !F.MEET4.sendIntro) { return { ok: false, code: 'forbidden' }; }
        const r = F.MEET4.sendIntro({
          to: to,
          reason: ('Отклик на запрос в ленте: ' + (p.text || '')).slice(0, 280),
          context: { kind: 'request', id: ci && ci.postId }
        });
        return r && r.ok
          ? { ok: true, intro: r.intro, introId: (r.intro && r.intro.id) || null }
          : { ok: false, code: (r && r.code) || 'conflict' };
      }
    };
    const r = L.respond(st, p.id, 'me', ctx);
    if (r.ok) {
      if (F.track) {
        F.track('feed_post_action', { action: 'respond', type: p.type });
        if (r.ae) { try { F.track(r.ae.name, r.ae.props); } catch (e) { /* событие не критично */ } }
      }
      D.toast(r.intro ? 'Отклик отправлен: знакомство создано' : 'Отклик сохранён');
      D.rerender();
      return;
    }
    const WHY = {
      request_expired: 'Срок запроса истёк', already_responded: 'Вы уже откликнулись',
      invalid_state: 'Запрос уже закрыт или на него уже откликнулись', forbidden: 'Нельзя откликнуться на свою запись',
      not_found: 'Запись не найдена', limit_recipient_day: 'Суточный лимит обращений к этому участнику исчерпан',
      paused_after_decline: 'Участник недавно отказал в знакомстве — действует пауза',
      not_accepting: 'Участник сейчас не принимает обращения', blocked: 'Обращения к участнику закрыты'
    };
    D.toast(WHY[r.code] || 'Не получилось откликнуться на запрос');
    if (r.code === 'already_responded' || r.code === 'invalid_state' || r.code === 'request_expired') { D.rerender(); }
  });

  /* «Почему вы это видите» — feed.why: до двух причин шаблонами словаря, без значений профиля */
  D.action('r-why', el => {
    const L = feedLogic(), st = feedSt();
    const p = F.post(el.dataset.arg);
    if (!p || !L || !st) { return; }
    let why = [];
    try { why = L.why(st, 'me', p, rankCtx()) || []; } catch (e) { why = []; }
    const items = why.length
      ? why.map(w => '<div class="fd-why-i">' + icon('spark') + '<span>' + esc(w.text) + '</span></div>').join('')
      : '<div class="cap">Запись показана всем участникам без персонального подбора.</div>';
    D.openSheet('<div class="sheet-title">Почему вы это видите</div>' +
      '<div class="fd-whylist">' + items + '</div>' +
      '<p class="cap" style="margin-top:12px">Порядок и подбор записей меняются вместе с вашим профилем и временем фестиваля.</p>' +
      '<button class="btn btn-secondary btn-block" data-act="sheet-close">Понятно</button>');
  });

  /* участие в чате: общий помощник для R1 и экранов чатов */
  const skey = (c, arch) => (arch ? 'arch:' : '') + c.id;   // у архивного примера своё состояние: выход из него не затрагивает живой чат
  function isMemberOf(c, arch) {
    const k = skey(c, arch);
    if (S.left[k]) return false;
    return S.joined[k] === true || (c.memberIds || []).indexOf('me') >= 0;
  }

  /* ======================= R2 Настройка ленты ======================= */
  const R2_KIND_ORDER = ['insight', 'request', 'pitch', 'photo', 'event', 'company'];
  const cloneCfg = c => ({ hidden: Object.assign({}, c.hidden), people: c.people.slice() });

  D.register('R2', {
    tab: 'R1',
    meta: {
      title: 'R2 · Настройка ленты',
      role: 'Участник: настройка ленты',
      fr: ['FR-FEED-03', 'FR-FEED-04'],
      ac: ['AC-FEED-03', 'AC-FEED-04'],
      what: [
        'Переключатели видов записей: инсайты, запросы, питчи, фото, события и компании.',
        'Одна строка про «Важное»: важные сообщения организаторов показываются всегда (D-72).',
        'Список скрытых людей с кнопкой «Вернуть» (скрыть автора можно в карточке записи R4).',
        'Кнопки «Сохранить» (настройка действует всегда) и «Только в этот раз» (настройка не сохраняется).',
        'Выход из экрана с несохранёнными изменениями открывает лист «Сохранить настройки?» с выбором «Сохранить», «Не сохранять», «Остаться».'
      ],
      rules: [
        'Важные сообщения организаторов показываются всегда и настройкой не отключаются (D-72); остальные виды скрываются настройкой.',
        'Скрытый вид и скрытый человек не попадают в ленту и в уведомления типа «Лента».',
        '«Только в этот раз» применяется до выхода из раздела и не меняет сохранённую настройку.'
      ],
      depends: ['D-72', 'D-54']
    },
    html(ctx) {
      const st = ctx.state;
      if (!st.draft) st.draft = cloneCfg(cfg());
      const d = st.draft;
      const types = (F.FEED_TYPES || []).filter(t => !t.locked);
      const rows = R2_KIND_ORDER.map(id => {
        const k = types.find(t => t.id === id) || { id: id, label: id, desc: '' };
        return '<label class="toggle-row fd-set"><span class="fd-set-t"><span class="tr-title">' + esc(k.label) + '</span>' +
          '<span class="tr-sub">' + esc(k.desc || '') + '</span></span>' +
          '<span class="toggle"><input type="checkbox" data-act="r2-kind" data-arg="' + id + '"' + (d.hidden[id] ? '' : ' checked') + ' aria-label="' + esc(k.label) + '"><span class="tr"></span></span></label>';
      }).join('');
      const importantRow = '<div class="toggle-row fd-set"><span class="fd-set-t"><span class="tr-title">Важное</span>' +
        '<span class="tr-sub">Важные сообщения организаторов показываются всегда</span></span></div>';
      const ppl = d.people.length
        ? d.people.map(id => {
          const pe = F.person(id) || { name: id, role: '', company: '' };
          return '<div class="row fd-person"><button class="fd-plink" data-go="F2/' + esc(id) + '">' + avatar(pe.name, 'sm') +
            '<span class="fd-who"><span class="fd-name">' + esc(pe.name) + '</span><span class="fd-sub">' + esc([pe.role, pe.company].filter(Boolean).join(' · ')) + '</span></span></button>' +
            '<button class="btn btn-secondary btn-sm fd-b" data-act="r2-unhide" data-arg="' + esc(id) + '">Вернуть</button></div>';
        }).join('')
        : '<div class="fd-none cap">Вы никого не скрывали. Скрыть автора записи можно в её карточке.</div>';
      const reported = Object.keys(S.reported).length;
      return '<div class="scr">' +
        D.head({ back: 'R1', eyebrow: 'Лента', title: 'Настройка ленты', sub: 'Какие записи показывать', paren: paren('важное показывается всегда') }) +
        '<div class="fd-body">' +
        '<div class="sec-title fd-sec">Виды записей</div>' +
        '<div class="card fd-box">' + importantRow + rows + '</div>' +
        '<div class="sec-title fd-sec">Скрытые люди</div>' +
        '<div class="card fd-box">' + ppl + '</div>' +
        (reported ? '<div class="cap">Скрыто жалобами: ' + reported + ' ' + plural(reported, ['запись', 'записи', 'записей']) + '. Решение принимает модератор.</div>' : '') +
        '<p class="cap fd-hint">«Сохранить» оставляет настройку насовсем. «Только в этот раз» действует, пока вы в разделе «Лента», и не меняет сохранённую.</p>' +
        '</div>' +
        '<div class="fd-foot"><button class="btn btn-primary" data-act="r2-save">Сохранить</button>' +
        '<button class="btn btn-secondary" data-act="r2-once">Только в этот раз</button></div>' +
        '</div>';
    },
  });
  D.action('r2-kind', el => {
    const st = D.st('R2'); if (!st.draft) return;
    st.draft.hidden[el.dataset.arg] = !el.checked;
  });
  D.action('r2-unhide', el => {
    const st = D.st('R2'); if (!st.draft) return;
    st.draft.people = st.draft.people.filter(x => x !== el.dataset.arg);
    D.rerender();
  });
  D.action('r2-save', () => {
    const st = D.st('R2'); if (!st.draft) return;
    S.cfg = cloneCfg(st.draft); S.once = null; st.draft = null;
    D.toast('Настройка ленты сохранена');
    go('R1');
  });
  /* Несохранённые изменения не теряются молча: уход с R2 (кнопка «назад», вкладки, меню) открывает лист «Сохранить настройки?» */
  function r2Dirty() {
    const d = D.st('R2').draft, c = cfg();
    if (!d || !/^#\/R2(\/|$)/.test(location.hash)) return false;
    if (R2_KIND_ORDER.some(id => !!d.hidden[id] !== !!c.hidden[id])) return true;
    return d.people.slice().sort().join() !== c.people.slice().sort().join();
  }
  document.addEventListener('click', ev => {
    if (!r2Dirty()) return;
    const t = ev.target.closest && ev.target.closest('[data-go]');
    if (!t || t.closest('.sheet-wrap')) return;
    const to = t.getAttribute('data-go');
    if (/^R2(\/|$)/.test(to)) return;
    ev.preventDefault(); ev.stopPropagation();
    S.leaveTo = to;
    D.openSheet('<div class="sheet-title">Сохранить настройки?</div>' +
      '<p class="fd-rules-t">Вы изменили настройку ленты. Сохраните её, чтобы лента осталась такой, или выйдите без сохранения.</p>' +
      '<button class="btn btn-primary btn-block" data-act="r2-leave-save">Сохранить</button>' +
      '<button class="btn btn-secondary btn-block" data-act="r2-leave-drop">Не сохранять</button>' +
      '<button class="btn btn-ghost btn-block" data-act="sheet-close">Остаться</button>');
  }, true);
  D.action('r2-leave-save', () => {
    const st = D.st('R2'); if (st.draft) { S.cfg = cloneCfg(st.draft); S.once = null; st.draft = null; }
    D.closeSheet(); D.toast('Настройка ленты сохранена'); go(S.leaveTo || 'R1');
  });
  D.action('r2-leave-drop', () => { D.st('R2').draft = null; D.closeSheet(); go(S.leaveTo || 'R1'); });
  D.action('r2-once', () => {
    const st = D.st('R2'); if (!st.draft) return;
    S.once = cloneCfg(st.draft); st.draft = null;
    D.toast('Настройка применена только на этот раз');
    go('R1');
  });

  /* ======================= R3 Новая запись (W4-B2: типы Post, feed.validate/create) ======================= */
  /* Виды формы — типы записи Post для участника (DEV_05 6.1): инсайт, запрос, питч, фото, событие.
     Проверка и создание — только через FIX.feedValidate/feedCreatePost → FIX.logic.feed над FIX.S4.feed. */
  const R3_OPTS = [
    ['insight', 'Инсайт', 'Выводы сессий, материалы и заметки'],
    ['request', 'Запрос', 'Что вам нужно от участников фестиваля'],
    ['pitch', 'Питч', 'Предложение в ответ на чужой запрос'],
    ['photo', 'Фото', 'Снимок с площадки или встречи'],
    ['event', 'Событие', 'Приглашаете за стол и в чат встречи']
  ];
  const lim = () => (F.FEED_LIMIT || { intro: 400, minIntro: 20 });
  /* ключ лимита feed.max_chars по типу записи (TEXT_LIMIT_KEY в feed.js) */
  const CHAR_KEY = { insight: 'insight', request: 'request_context', pitch: 'pitch', photo: 'caption', event: 'caption', company: 'insight', important: 'insight' };
  function charLimit(type) {
    try { return (F.logic && F.logic.params ? F.logic.params.get('feed.max_chars') : {})[CHAR_KEY[type] || 'insight'] || 400; }
    catch (e) { return 400; }
  }
  function photosMax() { try { return (F.logic && F.logic.params ? F.logic.params.get('feed.photos_max') : 4) || 4; } catch (e) { return 4; } }
  function tagsMax() { try { return (F.logic && F.logic.params ? F.logic.params.get('feed.tags_max') : 3) || 3; } catch (e) { return 3; } }
  function dictEntries(kind) { try { return (F.dict && F.dict.list ? F.dict.list(kind) : []) || []; } catch (e) { return []; } }
  function dictName(kind, id) { try { return (F.dict && F.dict.name ? F.dict.name(kind, id) : id) || id; } catch (e) { return id; } }
  const FEED_PHOTOS = () => (F.FEED_PHOTOS || []);

  /* подсказки по кодам отказа feed.validate (тексты — словарь экрана, правила не дублируются) */
  const VWHY = {
    contains_phone: 'В тексте телефон: контакты открываются после знакомства.',
    contains_email: 'В тексте e-mail: контакты открываются после знакомства.',
    contains_link: 'В записи нельзя внешние ссылки. Расскажите о себе словами.',
    contains_handle: 'В записи нельзя имя пользователя или @-ник.',
    profanity: 'В записи недопустимая лексика. Переформулируйте текст.',
    price_in_pitch: 'В питче нельзя указывать цены, скидки и промокоды.',
    too_long: 'Слишком длинно.',
    required_missing: 'Заполните обязательные поля записи.',
    tags_invalid: 'Теги — только из словаря «Задачи» и меток сферы, не больше ' + tagsMax() + '.',
    photos_limit: 'Не больше ' + photosMax() + ' фото в записи.',
    photo_too_big: 'Фото больше 5 МБ не принимаются.',
    daily_limit: 'Лимит — 3 записи в сутки. Продолжите завтра.',
    quota_exceeded: 'Лимит записей компании по пакету исчерпан.',
    forbidden_type: 'Этот вид записи вам недоступен.',
    validation_failed: 'Проверьте поля записи: срок, время или формат.',
    muted: 'Публикация временно ограничена модератором.',
    forbidden: 'Публикация временно ограничена.',
    no_state: 'Лента недоступна.'
  };
  function vmsg(code, fields) {
    if (code === 'too_long') { const l = fields && fields.limit; return 'Слишком длинно: не больше ' + (l || charLimit('insight')) + ' знаков'; }
    return VWHY[code] || 'Запись не прошла проверку.';
  }

  /* черновик формы → draft для feed.validate/create */
  function r3Draft(st) {
    const t = (st.text || '').trim();
    const d = { type: st.kind, text: t, tags: (st.tags || []).slice() };
    const ph = (st.photos || []).map(x => ({ id: x.id, mb: 0.02 }));
    if (ph.length) d.photos = ph;
    if (st.kind === 'request') {
      d.seek = st.seek; d.until = (st.until || '').trim() || '28.02';
      d.context = t; if (st.task) d.task = st.task;
    } else if (st.kind === 'pitch') {
      d.pitch = { who: (st.pitchWho || '').trim(), offer: t, seekWho: st.pitchSeek };
      if (st.pitchOfferKind) d.pitch.offerKind = st.pitchOfferKind;
    } else if (st.kind === 'photo') {
      d.photos = ph; d.context = t;
    } else if (st.kind === 'event') {
      const m = /(\d\d\.\d\d)\s*·\s*(\d\d:\d\d)\s*·\s*(.*)$/.exec((st.when || '').trim());
      if (m && F.logic && F.logic.time) { d.event = { start: F.logic.time.abs(m[1], m[2]), place: m[3] }; }
      else { d.event = { start: -1, place: '' }; }
    }
    return d;
  }

  /* живая проверка формы: сначала структура/подсказки полей, затем feed.validate (правила не дублируются) */
  function r3Check(st) {
    const t = (st.text || '').trim(), e = {}, type = st.kind || 'insight';
    const limC = charLimit(type), minC = lim().minIntro;
    const needsText = type !== 'photo';                 // у фото подпись необязательна, у остальных текст — ядро записи
    if (needsText && !t.length) e.text = 'Напишите текст записи';
    else if (t.length && t.length < minC) e.text = 'Напишите ещё хотя бы ' + (minC - t.length) + ' ' + plural(minC - t.length, ['знак', 'знака', 'знаков']);
    else if (t.length > limC) e.text = 'Слишком длинно: не больше ' + limC + ' ' + plural(limC, ['знак', 'знака', 'знаков']);
    if (type === 'request' && !(st.seek)) e.seek = 'Выберите, что вы ищете';
    if (type === 'request' && !(st.until || '').trim()) e.until = 'Укажите срок актуальности запроса';
    if (type === 'pitch' && !(st.pitchWho || '').trim()) e.pitchWho = 'Укажите, кто вы';
    if (type === 'pitch' && !(st.pitchSeek)) e.pitchSeek = 'Укажите, чего вы ищете';
    if (type === 'photo' && !(st.photos || []).length) e.photos = 'Выберите хотя бы одно фото';
    if (type === 'event') {
      const w = (st.when || '').trim();
      if (w.length < 6) e.when = 'Укажите, когда и где вы встречаетесь';
    }
    if (Object.keys(e).length) return e;
    /* feed.validate — единый источник правил: контакты, лексика, цены в питче, лимиты, очередь */
    const v = F.feedValidate ? F.feedValidate(r3Draft(st)) : { ok: true };
    if (!v.ok) e.__v = vmsg(v.code, v.fields);
    return e;
  }

  /* предпросмотр записи в листе подтверждения (вид Post — как в состоянии ленты) */
  function previewHTML(st) {
    const type = st.kind || 'insight';
    const p = { type: type, authorId: 'me', authorKind: 'participant', state: 'pending',
      createdAt: nowMin(), time: '', saves: 0, responses: 0, reports: 0, tags: (st.tags || []).slice(), photos: (st.photos || []).map(x => ({ name: x.name })) };
    if (type === 'request') { p.seek = st.seek; p.until = (st.until || '').trim() || '28.02'; p.reqState = 'open'; }
    if (type === 'pitch' && st.pitchWho) { p.pitch = { who: st.pitchWho, offer: (st.text || '').trim(), seekWho: st.pitchSeek }; }
    if (type === 'event') { p.whenWhere = (st.when || '').trim(); }
    return '<div class="card fd-preview fd-card fd-t-' + viewOf(p).tone + '">' + kindRow(p, { noTime: true }) + authorRow(p, { plain: true }) + tagsRow(p) +
      '<p class="fd-text full">' + esc(st.text.trim()) + '</p>' +
      (type === 'event' ? '<div class="fd-when">' + icon('pin') + '<span>' + esc(st.when.trim()) + '</span></div>' : '') + '</div>';
  }

  function seekOptions(sel, idp) {
    return dictEntries('SEEK').map(s =>
      '<option value="' + esc(s.id) + '"' + (sel === s.id ? ' selected' : '') + '>' + esc(dictName('SEEK', s.id)) + '</option>').join('');
  }
  function tagChipsHTML(st) {
    const all = dictEntries('TASKS').map(t => ({ id: t.id, name: dictName('TASKS', t.id) }))
      .concat(dictEntries('LABELS').map(t => ({ id: t.id, name: dictName('LABELS', t.id) })));
    const on = st.tags || [];
    return '<div class="fd-tagbox">' + all.map(t =>
      '<button class="chip fd-tag' + (on.indexOf(t.id) >= 0 ? ' on' : '') + '" data-act="r3-tag" data-arg="' + esc(t.id) + '">' + esc(t.name) + '</button>').join('') + '</div>' +
      '<div class="cap">Теги из словаря «Задачи» и меток сферы, до ' + tagsMax() + '.</div>';
  }
  function photosHTMLForm(st) {
    const on = st.photos || [], mx = photosMax();
    const thumbs = FEED_PHOTOS().map(ph =>
      '<button class="fd-thumb' + (on.some(x => x.id === ph.id) ? ' on' : '') + '" data-act="r3-photo" data-arg="' + esc(ph.id) + '" aria-pressed="' + on.some(x => x.id === ph.id) + '">' +
      '<img src="' + esc(ph.src) + '" alt="' + esc(ph.name) + '" loading="lazy"></button>').join('');
    return '<div class="fd-photosel"><div class="fd-thumbrow">' + thumbs + '</div>' +
      '<div class="fd-fline"><span class="cap">Встроенные снимки или «Без фото». До ' + mx + ' фото, до 5 МБ каждое; геоданные удаляются.</span>' +
      (on.length ? '<button class="btn btn-ghost btn-sm fd-b" data-act="r3-photo-clear">Без фото</button>' : '') + '</div></div>';
  }

  D.register('R3', {
    tab: 'R1',
    meta: {
      title: 'R3 · Новая запись',
      role: 'Участник: публикация записи ленты',
      fr: ['FR-FEED-02', 'FR-FEED-05', 'FR-FEED-06', 'FR-CHAT-01'],
      ac: ['AC-FEED-02', 'AC-FEED-05', 'AC-FEED-06', 'AC-CHAT-01'],
      what: [
        'Выбор типа записи: «Инсайт», «Запрос», «Питч», «Фото», «Событие»; в поле прозрачный пример-подсказка и кнопка «Вставить пример».',
        'Теги — только из словаря «Задачи» и меток сферы, до трёх; у запроса — «что ищете» и срок, у питча — кто, что предлагаете и кого ищете, у фото — выбор снимка, у события — «когда и где» и чат встречи.',
        'Проверка записи — правилами ленты: телефоны, e-mail, внешние ссылки, имена пользователей и нецензурная лексика отклоняются; цены и промокоды в питче запрещены; слова о здоровье и частной жизни отправляют запись на проверку (RW-LEG-05); лимит — 3 записи в сутки, первая запись автора проходит премодерацию.',
        'Публикация только по кнопке и после подтверждения в листе с предпросмотром; запись видна автору сразу, участникам — по правилам очереди.',
        'Состояния: короткий и слишком длинный текст, не заполнены обязательные поля вида, отклонено автофильтром.'
      ],
      rules: [
        'Участник публикует запись одного из пяти типов: инсайт, запрос, питч, фото, событие; других способов создать запись нет.',
        'Платные публикации в ленте доступны только компаниям по пакету (D-62); запись компании проходит предварительную проверку менеджера Экспо.',
        'Лимиты длины — параметры feed.max_chars: инсайт 600, контекст запроса 280, питч 400, подпись к фото и событию 280 знаков.',
        'Место для события организует автор, приложение его не бронирует; запись-событие не создаёт сессии, записи на сессию и файла календаря.'
      ],
      depends: ['D-62', 'D-33', 'D-34', 'D-54', 'RW-FEED-08', 'RW-LEG-05']
    },
    html(ctx) {
      const st = ctx.state;
      st.kind = st.kind || 'insight'; st.text = st.text || ''; st.when = st.when || '';
      st.tags = st.tags || []; st.photos = st.photos || [];
      st.seek = st.seek || 'partners'; st.until = st.until || '28.02';
      st.pitchWho = st.pitchWho || ''; st.pitchSeek = st.pitchSeek || 'clients'; st.pitchOfferKind = st.pitchOfferKind || '';
      const prompt = F.FEED_PROMPTS || {};
      const opts = R3_OPTS.map(o =>
        '<button class="fd-opt' + (st.kind === o[0] ? ' on' : '') + '" data-act="r3-kind" data-arg="' + o[0] + '" role="radio" aria-checked="' + (st.kind === o[0]) + '">' +
        '<span class="fd-radio"></span><span class="fd-set-t"><span class="tr-title">' + esc(o[1]) + '</span><span class="tr-sub">' + esc(o[2]) + '</span></span></button>').join('');
      const ch = st.chatId ? F.chat(st.chatId) : null;
      const isReq = st.kind === 'request', isPitch = st.kind === 'pitch', isPhoto = st.kind === 'photo', isEv = st.kind === 'event';
      const extra =
        (isReq ? '<div class="fd-grid2">' +
          '<div class="field"><label for="r3-seek">Что вы ищете</label><select class="input" id="r3-seek">' + seekOptions(st.seek) + '</select></div>' +
          '<div class="field"><label for="r3-until">Актуально до</label><input class="input" id="r3-until" type="text" autocomplete="off" placeholder="28.02" value="' + esc(st.until) + '">' +
          '<div class="hint">Запрос закроется по сроку или когда вы отметите «Помогло».</div></div></div>' : '') +
        (isPitch ? '<div class="fd-grid2">' +
          '<div class="field"><label for="r3-pwho">Кто вы</label><input class="input" id="r3-pwho" type="text" autocomplete="off" maxlength="80" placeholder="Например: «АгроТрейд», склад в Краснодаре" value="' + esc(st.pitchWho) + '"></div>' +
          '<div class="field"><label for="r3-pseek">Кого ищете</label><select class="input" id="r3-pseek">' + seekOptions(st.pitchSeek) + '</select></div></div>' +
          '<div class="field"><label for="r3-pkind">Что предлагаете (необязательно)</label><select class="input" id="r3-pkind"><option value="">—</option>' + seekOptions(st.pitchOfferKind || '', 'pk') + '</select>' +
          '<div class="hint">В питче нельзя цены, скидки и промокоды.</div></div>' : '') +
        (isPhoto || !isEv ? photosHTMLForm(st) : '') +
        tagChipsHTML(st) +
        (isEv ? '<div class="field"><label for="r3-when">Когда и где</label>' +
          '<input class="input" id="r3-when" type="text" autocomplete="off" placeholder="' + esc(prompt.eventWhen || '28.02 · 10:45 · лобби основного отеля') + '" value="' + esc(st.when) + '">' +
          '<div class="hint">Место организуете вы: приложение его не бронирует.</div><div class="err-msg" id="r3-werr" hidden></div></div>' + photosHTMLForm(st) +
          (ch
            ? '<div class="banner ok">' + icon('chat') + '<div class="grow"><div class="b-title">Чат встречи создан</div><div class="cap">' + esc(ch.title) + '. Он откроется для участников после публикации записи.</div>' +
              '<button class="feed-link" data-go="R6/' + esc(ch.id) + '">Открыть чат ' + icon('chevR') + '</button></div></div>'
            : '<button class="btn btn-secondary btn-block" id="r3-chat" data-go="R7/draft" disabled>' + icon('chat') + 'Создать чат встречи</button>')
        : '');
      const textLabel = isPitch ? 'Текст предложения' : isPhoto ? 'Подпись к фото' : isReq ? 'Текст запроса' : 'Текст записи';
      return '<div class="scr">' +
        D.head({ back: 'R1', eyebrow: 'Лента', title: 'Новая запись', sub: 'Запись для участников фестиваля', paren: paren('запись проверит модератор') }) +
        '<div class="fd-body nofab">' +
        '<div class="sec-title fd-sec">Что публикуем</div>' +
        '<div class="fd-opts" role="radiogroup" aria-label="Тип записи">' + opts + '</div>' +
        '<div class="banner info fd-rule">' + icon('info') + '<div class="grow"><div class="b-title">Правила записи</div>' +
        '<div class="cap">Без телефонов, e-mail, внешних ссылок и имён пользователей; в питче — без цен и промокодов. Слова о здоровье и частной жизни отправляют запись на проверку. Лимит — 3 записи в сутки.</div>' +
        '<button class="feed-link" data-go="L10">Кодекс участника ' + icon('chevR') + '</button></div></div>' +
        extra +
        '<div class="field"><label for="r3-text">' + esc(textLabel) + '</label>' +
        '<textarea class="textarea fd-ta" id="r3-text" rows="6" placeholder="' + esc(prompt[st.kind] || prompt.insight || '') + '">' + esc(st.text) + '</textarea>' +
        '<div class="fd-fline"><button class="btn btn-ghost btn-sm fd-b" data-act="r3-example">Вставить пример</button>' +
        '<span class="counter" id="r3-count"><span id="r3-n">0</span> / ' + charLimit(st.kind) + '</span></div>' +
        '<div class="err-msg" id="r3-err" hidden></div></div>' +
        (isEv && !ch ? '<p class="cap fd-hint">Чат встречи необязателен: запись можно опубликовать без него, а чат создать позже в карточке записи.</p>' : '') +
        '<button class="btn btn-primary btn-block" id="r3-pub" data-act="r3-publish" disabled>Опубликовать</button>' +
        '<p class="cap fd-note">' + icon('clock') + MOD_NOTE + '</p>' +
        '</div></div>';
    },
    mount(root) {
      const st = D.st('R3');
      const ta = root.querySelector('#r3-text'), wh = root.querySelector('#r3-when');
      const err = root.querySelector('#r3-err'), werr = root.querySelector('#r3-werr');
      const pub = root.querySelector('#r3-pub'), chat = root.querySelector('#r3-chat');
      const bind = (id, key) => { const el = root.querySelector(id); if (el) el.addEventListener('input', () => { st[key] = el.value; refresh(); }); };
      bind('#r3-seek', 'seek'); bind('#r3-until', 'until'); bind('#r3-pwho', 'pitchWho');
      bind('#r3-pseek', 'pitchSeek'); bind('#r3-pkind', 'pitchOfferKind');
      const refresh = () => {
        if (ta) st.text = ta.value;
        if (wh) st.when = wh.value;
        const e = r3Check(st), len = st.text.trim().length;
        const n = root.querySelector('#r3-n'); if (n) n.textContent = len;
        /* текстовые ошибки полей показываем под своим полем, ошибку проверки — в #r3-err */
        const vErr = e.__v || '';
        delete e.__v;
        const first = Object.keys(e)[0];
        const msg = vErr || (first ? e[first] : '');
        if (err) { err.hidden = !msg; err.textContent = msg; }
        if (ta) ta.classList.toggle('err', !!(e.text && len > 0) || !!vErr);
        const showW = !!(wh && st.when.trim().length > 0 && e.when);
        if (werr) { werr.hidden = !showW; werr.textContent = showW ? e.when : ''; }
        if (wh) wh.classList.toggle('err', showW);
        const ok = !Object.keys(e).length && !vErr;
        if (pub) pub.disabled = !ok;
        if (chat) chat.disabled = !ok;
      };
      if (ta) ta.addEventListener('input', refresh);
      if (wh) wh.addEventListener('input', refresh);
      refresh();
    }
  });
  D.action('r3-kind', el => {
    const st = D.st('R3');
    if (st.chatId && el.dataset.arg !== 'event') { D.toast('Чат встречи уже создан: запись остаётся событием'); return; }
    st.kind = el.dataset.arg; D.rerender();
  });
  D.action('r3-tag', el => {
    const st = D.st('R3');
    const id = el.dataset.arg, on = st.tags || (st.tags = []);
    const i = on.indexOf(id);
    if (i >= 0) { on.splice(i, 1); }
    else if (on.length < tagsMax()) { on.push(id); }
    else { D.toast('Не больше ' + tagsMax() + ' тегов'); return; }
    D.rerender();
  });
  D.action('r3-photo', el => {
    const st = D.st('R3');
    const ph = FEED_PHOTOS().find(x => x.id === el.dataset.arg); if (!ph) return;
    const on = st.photos || (st.photos = []);
    const i = on.findIndex(x => x.id === ph.id);
    if (i >= 0) { on.splice(i, 1); }
    else if (on.length < photosMax()) { on.push({ id: ph.id, src: ph.src, name: ph.name }); }
    else { D.toast('Не больше ' + photosMax() + ' фото'); return; }
    D.rerender();
  });
  D.action('r3-photo-clear', () => { const st = D.st('R3'); st.photos = []; D.rerender(); });
  D.action('r3-example', () => {
    const st = D.st('R3'); st.text = (F.FEED_PROMPTS || {})[st.kind] || (F.FEED_PROMPTS || {}).insight || '';
    if (st.kind === 'event') st.when = st.when || (F.FEED_PROMPTS || {}).eventWhen || '';
    D.rerender();
  });
  D.action('r3-publish', () => {
    const st = D.st('R3');
    const e = r3Check(st);
    if (Object.keys(e).length) { D.toast(e.__v || e[Object.keys(e)[0]] || 'Проверьте текст записи'); return; }
    D.openSheet('<div class="sheet-title">Опубликовать запись?</div>' + previewHTML(st) +
      '<p class="cap" style="margin-top:12px">' + esc(MOD_NOTE) + '</p>' +
      '<button class="btn btn-primary btn-block" data-act="r3-confirm">Опубликовать</button>' +
      '<button class="btn btn-ghost btn-block" data-act="sheet-close">Продолжить редактирование</button>');
  });
  D.action('r3-confirm', () => {
    const st = D.st('R3');
    const e = r3Check(st);
    if (Object.keys(e).length) { D.closeSheet(); return; }
    const draft = r3Draft(st);
    if (st.kind === 'event' && st.chatId) {
      const m = /(\d\d\.\d\d)\s*·\s*(\d\d:\d\d)\s*·\s*(.*)$/.exec((st.when || '').trim());
      if (m && F.logic && F.logic.time) { draft.event = { start: F.logic.time.abs(m[1], m[2]), place: m[3] }; }
    }
    const r = F.feedCreatePost ? F.feedCreatePost(draft, { id: 'me', kind: 'participant' }) : { ok: false, code: 'no_state' };
    if (!r.ok) {
      D.closeSheet();
      D.toast(vmsg(r.code, r.fields));
      return;
    }
    const p = r.post;
    if (st.kind === 'event' && st.chatId && p) {
      p.chatId = st.chatId; p.whenWhere = (st.when || '').trim();
      const ch = F.chat(st.chatId);
      if (ch) { ch.postId = p.id; ch.draft = false; }     // запись отправлена: метка «ждёт публикации записи» снимается, чат ждёт проверки
    }
    st.text = ''; st.when = ''; st.chatId = null; st.tags = []; st.photos = [];
    D.closeSheet();
    D.toast(r.queue ? 'Запись отправлена на проверку: первую запись и записи с особыми темами проверяет модератор' : 'Запись опубликована в ленте');
    go('R1');
  });

  /* ======================= R4 Карточка записи ======================= */
  function r4Title(p) {
    const v = viewOf(p);
    if (p.type === 'insight' && p.attach) return 'Материал';
    if (p.type === 'company' && p.packageId === 'partner') return 'Партнёр';
    return v.label;
  }
  function goingListHTML(p) {
    const ids = goingIds(p);
    let h = '<div class="sec-title fd-sec">Идут · ' + ids.length + '</div>';
    if (!ids.length) return h + '<div class="card fd-box"><div class="fd-none cap">Пока никто не отметился. Отметка «Иду» не добавляет встречу в расписание.</div></div>';
    h += '<div class="card fd-box">' + ids.map(id => {
      if (id === 'me') {
        return '<div class="row fd-person"><span class="fd-plink">' + avatar(F.ME.name, 'sm') + '<span class="fd-who"><span class="fd-name">Вы</span><span class="fd-sub">' +
          esc(F.ME.name + ' · ' + F.ME.company) + '</span></span></span></div>';
      }
      const pe = F.person(id) || { name: id };
      return '<div class="row fd-person"><button class="fd-plink" data-go="F2/' + esc(id) + '">' + avatar(pe.name, 'sm') + '<span class="fd-who"><span class="fd-name">' +
        esc(pe.name) + '</span><span class="fd-sub">' + esc([pe.role, pe.company].filter(Boolean).join(' · ')) + '</span></span>' + icon('chevR') + '</button></div>';
    }).join('') + '</div>' +
      '<div class="cap">Отметка «Иду» не создаёт записи в расписании: встреча добавляется в «Мой путь» отдельно.</div>';
    return h;
  }

  /* жизненный цикл своего запроса (B2): open → responded → helped|closed; отклики и кнопки видит только автор */
  function reqAdminHTML(p) {
    if (!isMine(p) || p.type !== 'request' || p.state !== 'published') return '';
    const L = feedLogic(), st = feedSt();
    const rs = { open: 'Запрос открыт: ищет помощи', responded: 'На запрос откликнулись', helped: 'Помогло: запрос закрыт', closed: 'Запрос закрыт' }[p.reqState] || 'Запрос';
    let who = '';
    if (L && st && p.reqState !== 'closed') {
      try {
        const r = L.responses(st, p.id, 'me');
        if (r.ok && !r.hidden && r.responses.length) {
          who = '<div class="fd-reqwho">' + r.responses.map(x => {
            const pe = F.person(x.by) || {};
            return '<button class="fd-plink" data-go="F2/' + esc(x.by) + '">' + avatar(pe.name || x.by, 'sm') +
              '<span class="fd-who"><span class="fd-name">' + esc(pe.name || x.by) + '</span></span></button>';
          }).join('') + '</div>';
        }
      } catch (e) { /* отклики — лучшее усилие */ }
    }
    const acts = (p.reqState === 'open' || p.reqState === 'responded')
      ? '<div class="fd-acts"><button class="btn btn-primary btn-sm fd-b" data-act="r4-helped" data-arg="' + esc(p.id) + '">' + icon('check') + 'Помогло</button>' +
        '<button class="btn btn-secondary btn-sm fd-b" data-act="r4-close" data-arg="' + esc(p.id) + '">Закрыть запрос</button></div>'
      : '';
    return '<section class="fd-my"><div class="sec-title fd-sec">Ваш запрос</div><div class="card fd-box">' +
      '<div class="fd-reqstate">' + icon('help') + '<span class="fd-reqtxt"><b>' + esc(rs) + '</b>' +
      (p.until ? '<span class="cap"> · до ' + esc(p.until) + '</span>' : '') + '</span></div>' + who + acts +
      '<div class="cap" style="margin-top:8px">Отклики видны только вам; после отметки «Помогло» или закрытия список скрывается.</div></div></section>';
  }

  D.register('R4', {
    tab: 'R1',
    meta: {
      title: 'R4 · Карточка записи',
      role: 'Участник: запись ленты целиком',
      fr: ['FR-FEED-01', 'FR-FEED-09', 'FR-FEED-12', 'FR-FEED-04'],
      ac: ['AC-FEED-09', 'AC-FEED-12'],
      what: [
        'Полный текст записи, автор (ссылка на профиль, карточку решения или карточку партнёра), метки и вложение.',
        'Действия по виду записи те же, что в ленте; для события список «Иду» со счётчиком и ссылка на чат встречи.',
        'Свой запрос: состояние «ищет помощи / есть отклики / помогло / закрыт», список откликнувшихся (виден только автору) и кнопки «Помогло» и «Закрыть запрос».',
        'Кнопки «Пожаловаться» (лист с причинами и подтверждением) и «Скрыть автора» (для интро).',
        'Состояния: запись не найдена, запись скрыта жалобой, своя запись на проверке модератора.'
      ],
      rules: [
        'Жалоба сразу скрывает запись у заявителя; обращение получают главный модератор и дежурный.',
        'Причины жалобы: реклама, оскорбление, спам, другое.',
        'Список «Иду» показан участникам (по спецификации v3); в ТЗ видимость списка автору — предложение, согласовать.',
        'Пакет экспонента в записи не показывается.'
      ],
      depends: ['D-35', 'D-54']
    },
    html(ctx) {
      const p = ctx.param ? F.post(ctx.param) : null;
      const wrap = inner => '<div class="scr">' + inner + '</div>';
      const gone = p => !p || p.state === 'expired' || ((p.removed || p.state === 'removed') && !isMine(p)) ||
        ((p.state === 'pending' || p.state === 'rejected' || p.state === 'hidden' || p.returned) && !isMine(p));
      if (gone(p)) {
        return wrap(D.head({ backHist: true, eyebrow: 'Запись ленты', title: 'Запись не найдена', paren: paren('возможно, срок жизни записи вышел') }) +
          '<div class="fd-body nofab">' + emptyBox('Нет такой записи', 'Она могла быть удалена модератором или скрыта настройкой.',
            '<button class="btn btn-secondary btn-sm fd-b" data-go="R1">В ленту</button>') + '</div>');
      }
      if (S.reported[p.id]) {
        return wrap(D.head({ backHist: true, eyebrow: 'Запись ленты', title: 'Запись скрыта', paren: paren('жалоба отправлена') }) +
          '<div class="fd-body nofab">' + emptyBox('Вы пожаловались', 'Запись скрыта у вас. Причина: ' + String(S.reported[p.id]).toLowerCase() + '. Решение принимает модератор.',
            '<button class="btn btn-secondary btn-sm fd-b" data-go="R1">В ленту</button>') + '</div>');
      }
      const a = authorOf(p), v = viewOf(p);
      const co = p.link && p.link.indexOf('F12/') === 0 ? F.company(p.link.slice(4)) : null;
      const ch = p.type === 'event' ? chatOfPost(p) : null;
      const canHide = a.pid && a.pid !== 'me';
      const locked = isUnhideable(p);
      const retWhy = p.returned || p.state === 'rejected';
      const warnBox = (title, text) => '<div class="banner warn fd-notice">' + icon('alert') + '<div class="grow"><div class="b-title">' + title + '</div><div class="cap">' + text + '</div></div></div>';
      const state = (p.state === 'pending' || p.review)
        ? '<div class="banner info fd-notice">' + icon('clock') + '<div class="grow"><div class="b-title">Запись на проверке</div><div class="cap">Её видите вы. У участников она появится после проверки модератора.</div></div></div>'
        : retWhy ? warnBox('Модератор вернул запись', 'Причина: ' + esc(modReason(p)) + '. Напишите запись заново.')
          : p.state === 'hidden' ? warnBox('Модератор скрыл запись', 'Причина: ' + esc(modReason(p)) + '. В ленте её нет.')
            : (p.state === 'removed' || p.removed) ? warnBox('Запись снята с публикации', 'Причина: ' + esc(modReason(p)) + '.')
              : '';
      const card = '<article class="card fd-card fd-full fd-t-' + v.tone + '" data-post="' + esc(p.id) + '">' + kindRow(p, { noTime: true }) + authorRow(p) + tagsRow(p) +
        (p.title ? '<div class="fd-title">' + esc(p.title) + '</div>' : '') +
        '<p class="fd-text full">' + esc(p.text) + '</p>' +
        extraHTML(p, true) +
        (co ? '<button class="fd-ref" data-go="F12/' + esc(co.id) + '">' + icon('building') + '<span class="fd-ref-t"><b>' + esc(co.name) + '</b><span class="cap">Компания автора</span></span>' + icon('chevR') + '</button>' : '') +
        (ch ? '<div class="cap fd-chatline">' + icon('chat') + '<span>Чат встречи: ' + esc(ch.title) + ', участников ' + memberIdsOf(ch).length + ' из ' + esc(ch.limit) + '</span></div>' : '') +
        mineNote(p) + actsHTML(p) + '</article>';
      const tt = String(p.time || '');
      const at = /^вчера, /.test(tt) ? 'вчера в ' + esc(tt.replace(/^вчера, /, '')) : 'в ' + esc(tt);
      const sub = isMine(p)
        ? (p.state === 'pending' ? 'Отправлена на проверку ' : p.returned || p.state === 'rejected' ? 'Возвращена ' : p.state === 'hidden' ? 'Скрыта ' : p.state === 'removed' ? 'Снята ' : 'Опубликована ') + at
        : 'Опубликовано ' + at;
      const tools = isMine(p) ? '' : S.sent[p.id]
        ? '<div class="banner info fd-notice">' + icon('check') + '<div class="grow"><div class="b-title">Жалоба отправлена</div><div class="cap">Причина: ' + esc(String(S.sent[p.id]).toLowerCase()) + '. Модератор рассмотрит её; запись остаётся в ленте.</div></div></div>'
        : '<div class="fd-tools">' +
          '<button class="btn btn-ghost btn-sm fd-b" data-act="r4-report" data-arg="' + esc(p.id) + '">' + icon('alert') + 'Пожаловаться</button>' +
          (canHide ? '<button class="btn btn-secondary btn-sm fd-b" data-act="r4-hide" data-arg="' + esc(a.pid) + '">' + icon('minusCircle') + 'Скрыть автора</button>' : '') + '</div>';
      /* открытие записи — событие feed_post_viewed */
      if (F.track && S.feedOpen !== p.id) { S.feedOpen = p.id; F.track('feed_post_viewed', { post_id: p.id, type: p.type, position: 0 }); }
      return wrap(D.head({ backHist: true, eyebrow: 'Запись ленты', title: r4Title(p), sub, paren: locked ? paren('важное показывается всегда') : '' }) +
        '<div class="fd-body nofab">' + state + card + reqAdminHTML(p) +
        (p.type === 'event' ? goingListHTML(p) : '') + tools +
        '</div>');
    }
  });
  D.action('r4-report', el => {
    const p = F.post(el.dataset.arg); if (!p) return;
    openReport({ kind: 'post', id: p.id, locked: isUnhideable(p), preview: p.text.length > 110 ? p.text.slice(0, 107) + '…' : p.text });
  });
  D.action('r4-hide', el => {
    const pid = el.dataset.arg; if (!pid) return;
    [S.cfg, S.once].forEach(c => { if (c && c.people.indexOf(pid) < 0) c.people.push(pid); });
    D.toast('Автор скрыт. Вернуть его можно в настройке ленты');
    go('R1');
  });
  /* «Помогло» / «Закрыть запрос» — feed.markHelped/close; событие request_state_changed уходит через r.ae */
  const reqDone = (el, fn, okText) => {
    const L = feedLogic(), st = feedSt(), p = F.post(el.dataset.arg);
    if (!p || !L || !st || !fn) { D.toast('Запись не найдена'); return; }
    const r = fn.call(L, st, p.id, 'me');
    if (r && r.ok) {
      if (r.ae && F.track) { try { F.track(r.ae.name, r.ae.props); } catch (e) { /* событие не критично */ } }
      if (fn === L.markHelped && F.POINTS) { try { F.POINTS.helped(p.id); } catch (e) { /* пилот баллов не должен ломать отметку */ } }
      D.toast(okText); D.rerender();
    } else {
      D.toast('Не получилось: запрос уже закрыт или истёк');
    }
  };
  D.action('r4-helped', el => reqDone(el, feedLogic() && feedLogic().markHelped, 'Отметка «Помогло» поставлена: запрос закрыт'));
  D.action('r4-close', el => reqDone(el, feedLogic() && feedLogic().close, 'Запрос закрыт'));

  /* ======================= чаты: общие помощники ======================= */
  const chatsOf = kind => (F.CHATS || []).filter(c => c.kind === kind);
  function memberIdsOf(c, arch) {
    const ids = (c.memberIds || []).filter(id => id !== 'me');
    if (isMemberOf(c, arch)) ids.unshift('me');
    return ids;
  }
  const isFull = (c, arch) => !isMemberOf(c, arch) && memberIdsOf(c, arch).length >= (c.limit || 0);
  const sender = from => from === 'me' ? 'Вы' : from === 'mod' ? 'Модератор' : firstName(nameOf(from));
  const msgGone = (c, m, i) => !!(S.msgHidden[c.id + ':' + i] || (m && (m.hidden || m.removed)));
  function lastMsg(c) {
    const ms = c.messages || [];
    for (let i = ms.length - 1; i >= 0; i--) { if (!msgGone(c, ms[i], i)) return ms[i]; }
    return null;
  }
  const hhmm = t => String(t || '').replace(/^вчера, /, '');
  const nowTime = () => F.feedNow ? F.feedNow() : F.NOW.time;
  function chatParam() {
    const m = location.hash.match(/^#\/R6\/(arch-)?(ch\d+)/);
    return m ? { arch: !!m[1], id: m[2] } : null;
  }
  /* метки чата: до публикации записи «ждёт публикации записи», после неё чат ждёт проверки модератора */
  function chatTags(c, arch) {
    const t = [];
    if (arch || c.archived) t.push(tag('архивирован'));
    if (c.closed) t.push('<span class="tag fd-review">' + icon('lock') + 'закрыт модератором</span>');
    else if (c.returned) t.push('<span class="tag fd-review">' + icon('alert') + 'возвращён модератором</span>');
    else if (c.pending && c.draft) t.push('<span class="tag fd-review">' + icon('clock') + 'ждёт публикации записи</span>');
    else if (c.pending) t.push('<span class="tag fd-review">' + icon('clock') + 'проверит модератор</span>');
    if (c.owner === 'me') t.push(tag('ваш чат', 'accent'));
    return t.join('');
  }

  /* ======================= R5 Мой чат ======================= */
  D.register('R5', {
    tab: 'R1',
    meta: {
      title: 'R5 · Мой чат',
      role: 'Участник: чат по билету и чаты встреч (сегмент вкладки «Лента»)',
      fr: ['FR-CHAT-08', 'FR-CHAT-04', 'FR-CHAT-10', 'FR-CHAT-11', 'FR-UI-08'],
      ac: ['AC-CHAT-08', 'AC-CHAT-10'],
      what: [
        '«Чат по моему билету»: строка с пометкой «откроется в Telegram» (группа по праву тарифа; только своего тарифа).',
        '«Чаты встреч» — чаты, в которых вы участвуете: название, число участников, время встречи, последнее сообщение, метки «архивирован», «ждёт публикации записи», «ваш чат».',
        'Пустое состояние, если чатов нет; пример архивного чата по ссылке внизу.',
        'Подпись: чат встречи живёт до конца фестиваля, модерирует группа админов.'
      ],
      rules: [
        'Чатов по тарифам внутри приложения нет (D-30, D-33): чат по билету — группа Telegram, ссылка раскрывается по правам.',
        'Общего чата для всех участников нет; единственные чаты в приложении — чаты встреч.',
        'Ссылку на группу тарифа, которой нет по праву, не показываем.'
      ],
      depends: ['D-30', 'D-33', 'D-54']
    },
    html() {
      const tg = chatsOf('telegram')[0];
      const mine = chatsOf('meetup').filter(c => isMemberOf(c));
      const tgRow = tg
        ? '<button class="card interactive fd-teaser" data-go="R6/' + tg.id + '">' + icon('send') +
          '<span class="grow"><b>' + esc(tg.title) + '</b><span class="cap">Группа Telegram для билета «' + esc(tg.tariff) + '»</span>' +
          '<span class="fd-ctags">' + tag('откроется в Telegram', 'accent') + '</span></span>' + icon('chevR') + '</button>'
        : '<div class="card fd-box"><div class="fd-none cap">Чат по билету появится после оплаты билета.</div></div>';
      const rows = mine.map(c => {
        const lm = lastMsg(c), n = memberIdsOf(c).length;
        return '<button class="fd-crow" data-go="R6/' + esc(c.id) + '">' +
          '<span class="fd-cic">' + icon('chat') + '</span>' +
          '<span class="fd-ct"><span class="fd-ctitle">' + esc(c.title) + '</span>' +
          '<span class="fd-cmeta">' + n + ' ' + plural(n, ['участник', 'участника', 'участников']) + ' · ' + esc(c.when) + '</span>' +
          (lm ? '<span class="fd-clast"><b>' + esc(sender(lm.from)) + ':</b> ' + esc(lm.text) + '</span>' : '') +
          '<span class="fd-ctags">' + chatTags(c) + '</span></span>' +
          '<span class="fd-cr">' + (lm ? '<span class="fd-ctime">' + esc(hhmm(lm.time)) + '</span>' : '') + icon('chevR') + '</span></button>';
      }).join('');
      const list = mine.length
        ? '<div class="card fd-box fd-clist">' + rows + '</div>'
        : emptyBox('Чатов встреч пока нет', 'Откликнитесь на запись-событие в ленте: кнопка «Чат встречи» откроет чат.',
          '<button class="btn btn-secondary btn-sm fd-b" data-go="R1/media">События и фото</button>', 'chat');
      return '<div class="scr">' +
        D.head({ eyebrow: 'Лента и чаты', title: 'Мой чат', sub: 'Чат по билету и чаты встреч', paren: paren(CHAT_TERM.toLowerCase().replace(/\.$/, '')) }) +
        seg('R5') +
        '<div class="fd-body nofab">' +
        '<div class="sec-title fd-sec">Чат по моему билету</div>' + tgRow +
        '<div class="sec-title fd-sec">Чаты встреч · ' + mine.length + '</div>' + list +
        '<button class="btn btn-ghost btn-block fd-b" data-go="R6/arch-ch01">Пример: чат после конца фестиваля</button>' +
        '</div></div>';
    }
  });

  /* ======================= R6 Чат встречи ======================= */
  function tgScreen(c) {
    return '<div class="scr">' +
      D.head({ back: 'R5', eyebrow: 'Мой чат', title: 'Чат по билету', sub: 'Группа Telegram · билет «' + esc(c.tariff) + '»', paren: paren('откроется в Telegram') }) +
      '<div class="fd-body nofab">' +
      '<div class="card fd-box fd-tgbox"><div class="fd-tgic">' + icon('send') + '</div>' +
      '<div class="fd-tgt"><b>' + esc(c.title) + '</b><span class="cap">Этот чат живёт в Telegram, внутри приложения его нет. Ссылка раскрывается по праву вашего тарифа.</span></div></div>' +
      '<button class="btn btn-primary btn-block" data-act="r6-tg">' + icon('arrowUR') + 'Открыть в Telegram</button>' +
      '<button class="btn btn-ghost btn-block" data-go="R5">Вернуться в «Мой чат»</button>' +
      '<p class="cap">В демо переход в Telegram не выполняется: внешних запросов нет. Чаты встреч живут в приложении и открываются из ленты.</p>' +
      '</div></div>';
  }
  function msgHTML(c, m, i) {
    const t = hhmm(m.time);
    if (S.msgHidden[c.id + ':' + i]) return '<div class="fd-hid cap">' + icon('eye') + 'Сообщение скрыто: жалоба отправлена группе админов</div>';
    if (m.hidden || m.removed) return '<div class="fd-hid cap">' + icon('eye') + 'Сообщение скрыто модератором</div>';
    if (m.from === 'me') {
      return '<div class="fd-m me"><div class="fd-bub"><span class="fd-bt">' + esc(m.text) + '</span><span class="fd-mt">' + esc(t) + '</span></div></div>';
    }
    if (m.from === 'mod') {
      return '<div class="fd-m"><div class="fd-bub mod"><span class="fd-bn">' + tag('Модератор', 'accent') + '<b>Группа админов</b></span>' +
        '<span class="fd-bt">' + esc(m.text) + '</span><span class="fd-mt">' + esc(t) + '</span></div></div>';
    }
    const pe = F.person(m.from) || { name: m.from };
    return '<div class="fd-m"><button class="fd-mav" data-go="F2/' + esc(m.from) + '" aria-label="Профиль: ' + esc(pe.name) + '">' + avatar(pe.name, 'sm') + '</button>' +
      '<button class="fd-bub other" data-act="r6-msg" data-arg="' + i + '">' +
      '<span class="fd-bn"><b>' + esc(pe.name) + '</b>' + (m.from === c.owner ? '<span class="fd-own">автор чата</span>' : '') + '</span>' +
      '<span class="fd-bt">' + esc(m.text) + '</span><span class="fd-mt">' + esc(t) + '</span></button></div>';
  }
  function thread(c) {
    let h = '', day = '';
    (c.messages || []).forEach((m, i) => {
      const d = /^вчера/.test(m.time) ? 'Вчера' : 'Сегодня';
      if (d !== day) { day = d; h += '<div class="fd-day"><span>' + d + '</span></div>'; }
      h += msgHTML(c, m, i);
    });
    return h;
  }

  D.register('R6', {
    tab: 'R1',
    meta: {
      title: 'R6 · Чат встречи',
      role: 'Участник чата встречи (чат по билету ch00 открывает Telegram)',
      fr: ['FR-CHAT-02', 'FR-CHAT-03', 'FR-CHAT-04', 'FR-CHAT-05', 'FR-CHAT-06', 'FR-CHAT-07', 'FR-CHAT-11'],
      ac: ['AC-CHAT-02', 'AC-CHAT-03', 'AC-CHAT-04', 'AC-CHAT-05', 'AC-CHAT-07', 'AC-CHAT-11'],
      what: [
        'Компактная шапка: название чата, время и место в одну строку; под ней закреплённое правило и «Участники N из M». «Правила чата», «Пожаловаться на чат» и «Выйти из чата» в меню «…» в шапке; переписке отдана больше половины экрана.',
        'Сообщения: свои справа, чужие слева с именем (профиль по нажатию на аватар), метка «Модератор» у группы админов; решение модератора скрывает сообщение у всех.',
        'Поле ввода: отправка добавляет сообщение (только текст, до 500 знаков; телефоны и внешние ссылки отклоняются).',
        '«Пожаловаться» на чат, сообщение (нажать на сообщение) и участника; «Выйти из чата» с подтверждением; жалоба скрывает сообщение у заявителя.',
        'Состояния по параметру маршрута: ch01, ch02, ch03 — обычный чат; arch-ch01 — «чат архивирован» (чтение есть, записи нет; выход из примера не затрагивает живой чат); ch00 — чат по билету, открывает Telegram; вы вышли из чата, мест нет, ждёт публикации записи, чат проверит модератор, возвращён или закрыт модератором, чат не найден.'
      ],
      rules: [
        'Чат живёт до конца фестиваля, затем архивируется; модерирует отдельная группа админов (D-33, D-54).',
        'Читать и писать могут только участники; вложений, голосовых, реакций и личных сообщений нет (предложение, согласовать).',
        'Лимиты длины и частоты сообщений — параметры, значения не заданы: в демо 500 знаков, частота не ограничена.',
        'Заблокированные друг другом и блокировка в чате (FR-CHAT-06/07) в демо не показаны.'
      ],
      depends: ['D-30', 'D-33', 'D-54']
    },
    html(ctx) {
      const wrap = inner => '<div class="scr">' + inner + '</div>';
      const pr = (ctx.param || '').match(/^(arch-)?(ch\d+)$/);
      const c = pr ? F.chat(pr[2]) : null;
      if (!c) {
        return wrap(D.head({ back: 'R5', eyebrow: 'Мой чат', title: 'Чат не найден', paren: paren('проверьте ссылку') }) +
          '<div class="fd-body nofab">' + emptyBox('Нет такого чата', 'Чат мог быть закрыт группой админов или не существует.',
            '<button class="btn btn-secondary btn-sm fd-b" data-go="R5">К моим чатам</button>', 'chat') + '</div>');
      }
      if (c.kind === 'telegram') return tgScreen(c);

      const arch = !!pr[1] || !!c.archived;
      const member = isMemberOf(c, arch);
      const ids = memberIdsOf(c, arch);
      const eyebrow = arch ? 'Чат архивирован' : 'Лента и чаты';
      const sub = '<b class="fd-ctt">' + esc(c.title) + '</b>', pr2 = paren(c.when + (c.place ? ' · ' + c.place : ''));

      if (!member) {
        const full = isFull(c, arch), wasIn = !!S.left[skey(c, arch)];
        return wrap(D.head({ backHist: true, eyebrow, title: 'Чат встречи', sub, paren: pr2 }) +
          '<div class="fd-body nofab">' + (arch
            ? emptyBox(wasIn ? 'Вы вышли из архива' : 'Вы не в этом чате', 'Чат архивирован: вступить нельзя. Это пример: архив можно открыть заново.',
              '<button class="btn btn-secondary btn-sm fd-b" data-act="r6-join" data-arg="' + esc(c.id) + '">Открыть пример заново</button>', 'chat')
            : emptyBox(wasIn ? 'Вы вышли из чата' : 'Вы не в этом чате',
              full ? 'Мест нет: лимит участников ' + c.limit + ' достигнут.' : 'Читать и писать могут только участники. Свободно мест: ' + (c.limit - ids.length) + ' из ' + c.limit + '.',
              full ? '' : '<button class="btn btn-primary btn-sm fd-b" data-act="r6-join" data-arg="' + esc(c.id) + '">Вступить в чат</button>', 'chat')) + '</div>');
      }

      const st = ctx.state;
      const pin = String(c.rules || 'Без рекламы и рассылок, только вопросы по теме встречи').replace(/^Чат живёт до конца фестиваля\.\s*/, '');
      /* состояние чата у автора: до публикации записи, на проверке, возвращён или закрыт модератором */
      let pend = '';
      if (c.closed) pend = '<div class="fd-pend off">' + icon('lock') + '<span><b>Чат закрыт модератором.</b> Причина: ' + esc(c.closed) + '.</span></div>';
      else if (c.returned) pend = '<div class="fd-pend off">' + icon('alert') + '<span><b>Модератор вернул чат.</b> Причина: ' + esc(c.returned) + '.</span></div>';
      else if (arch) pend = '';
      else if (c.pending && c.draft) pend = '<button class="fd-pend" data-go="R3">' + icon('clock') +
        '<span><b>Ждёт публикации записи.</b> Участники войдут, когда запись появится в ленте. К черновику записи</span>' + icon('chevR') + '</button>';
      else if (c.pending) pend = '<button class="fd-pend" data-go="' + (c.postId ? 'R4/' + esc(c.postId) : 'R3') + '">' + icon('clock') +
        '<span><b>Чат проверит модератор.</b> Участники войдут после проверки. ' + (c.postId ? 'К записи' : 'К черновику записи') + '</span>' + icon('chevR') + '</button>';
      const composer = arch
        ? '<div class="fd-compose off">' + icon('lock') + '<span>Чат архивирован: запись закрыта</span></div>'
        : c.closed
          ? '<div class="fd-compose off">' + icon('lock') + '<span>Чат закрыт: писать нельзя</span></div>'
          : '<div class="fd-cerr err-msg" id="r6-err" hidden></div>' +
          '<div class="fd-compose"><input class="fd-input" id="r6-in" type="text" autocomplete="off" placeholder="Сообщение" value="' + esc((st.drafts || {})[c.id] || '') + '" aria-label="Сообщение">' +
          '<button class="fd-send" data-act="r6-send" aria-label="Отправить">' + icon('send') + '</button></div>';

      return '<div class="scr fd-chatscr">' +
        D.head({ backHist: true, noBell: true, right: '<button class="icon-btn" data-act="r6-menu" aria-label="Меню чата">' + icon('more') + '</button>',
          eyebrow, title: 'Чат встречи', sub, paren: pr2 }) +
        '<div class="fd-strip">' + pend +
        '<div class="fd-prow"><button class="fd-pin" data-act="r6-rules">' + icon('bookmark') + '<span><b>Правило</b> ' + esc(pin) + '</span></button>' +
        '<button class="fd-mem" data-act="r6-members">Участники<span class="fd-sbn">' + ids.length + ' из ' + esc(c.limit) + '</span></button></div></div>' +
        '<div class="fd-msgs" id="r6-msgs">' + thread(c) + '</div>' +
        '<div class="fd-foot2">' + composer + '</div>' +
        '</div>';
    },
    mount(root, ctx) {
      const box = root.querySelector('#r6-msgs');
      if (box) {
        const keep = S.keepBox != null && S.keepHash === location.hash && Date.now() - S.keepAt < 1500;
        box.scrollTop = keep ? S.keepBox : box.scrollHeight;
      }
      S.keepBox = null;
      const inp = root.querySelector('#r6-in'); if (!inp) return;
      const st = D.st('R6');
      const cid = (chatParam() || {}).id;
      inp.addEventListener('input', () => { st.drafts = st.drafts || {}; st.drafts[cid] = inp.value; const e = root.querySelector('#r6-err'); if (e) e.hidden = true; });
      inp.addEventListener('keydown', ev => { if (ev.key === 'Enter') { ev.preventDefault(); send(); } });
      if (S.refocus) { inp.focus(); S.refocus = false; }
    }
  });
  /* прокрутка переписки сохраняется при перерисовке (жалоба, листы): запоминаем в момент нажатия */
  document.addEventListener('click', ev => {
    if (!/^#\/R6\//.test(location.hash) || !ev.target.closest('[data-act]')) return;
    const b = document.querySelector('#r6-msgs'); S.keepBox = b ? b.scrollTop : null; S.keepAt = Date.now(); S.keepHash = location.hash;
  }, true);

  function send() {
    const c = chatParam() && F.chat(chatParam().id); if (!c) return;
    const inp = document.querySelector('#r6-in'), err = document.querySelector('#r6-err'); if (!inp) return;
    const text = inp.value.trim(), st = D.st('R6');
    const fail = m => { if (err) { err.textContent = m; err.hidden = false; } };
    if (!text) { fail('Напишите сообщение'); return; }
    if (text.length > 500) { fail('Слишком длинно: не больше 500 знаков'); return; }
    if (badContent(text)) { fail('В чате нельзя отправлять телефоны и внешние ссылки'); return; }
    c.messages.push({ from: 'me', text, time: nowTime() });
    st.drafts = st.drafts || {}; st.drafts[c.id] = ''; S.refocus = true; S.keepBox = null;
    D.rerender();
  }
  D.action('r6-send', send);
  D.action('r6-tg', () => D.toast('В демо переход в Telegram не выполняется'));
  D.action('r6-join', el => {
    const c = F.chat(el.dataset.arg), pc = chatParam(), arch = !!(pc && pc.arch) || !!(c && c.archived); if (!c) return;
    if (isFull(c, arch)) { D.toast('Мест нет: лимит участников достигнут'); return; }
    S.left[skey(c, arch)] = false; S.joined[skey(c, arch)] = true;
    D.toast(arch ? 'Архив открыт' : 'Вы вошли в чат'); D.rerender();
  });
  D.action('r6-rules', () => {
    const pc = chatParam(), c = pc && F.chat(pc.id); if (!c) return;
    const own = c.owner === 'me' ? 'Вы' : nameOf(c.owner);
    D.openSheet('<div class="sheet-title">Правила чата</div>' +
      '<p class="fd-rules-t">' + esc(c.rules || '') + '</p>' +
      '<div class="list"><div class="row"><div class="grow"><div class="r-title">Название</div><div class="r-sub fd-wrap">' + esc(c.title) + '</div></div></div>' +
      '<div class="row"><div class="grow"><div class="r-title">Когда</div><div class="r-sub">' + esc(c.when) + '</div></div></div>' +
      '<div class="row"><div class="grow"><div class="r-title">Где</div><div class="r-sub">' + esc(c.place || 'место уточняет автор') + '</div></div></div>' +
      '<div class="row"><div class="grow"><div class="r-title">Автор чата</div><div class="r-sub">' + esc(own) + '</div></div></div>' +
      '<div class="row"><div class="grow"><div class="r-title">Лимит участников</div><div class="r-sub">' + esc(c.limit) + '</div></div></div></div>' +
      '<p class="cap" style="margin-top:10px">' + esc(CHAT_TERM) + ' Только текстовые сообщения.</p>' +
      '<button class="btn btn-secondary btn-block" data-act="sheet-close">Понятно</button>');
  });
  D.action('r6-members', () => {
    const pc = chatParam(), c = pc && F.chat(pc.id); if (!c) return;
    const ids = memberIdsOf(c, pc.arch || c.archived);
    const rows = ids.map(id => {
      if (id === 'me') {
        return '<div class="row fd-person"><span class="fd-plink">' + avatar(F.ME.name, 'sm') + '<span class="fd-who"><span class="fd-name">Вы' + (c.owner === 'me' ? ' · автор чата' : '') +
          '</span><span class="fd-sub">' + esc(F.ME.name + ' · ' + F.ME.company) + '</span></span></span></div>';
      }
      const pe = F.person(id) || { name: id };
      return '<div class="row fd-person"><button class="fd-plink" data-go="F2/' + esc(id) + '">' + avatar(pe.name, 'sm') + '<span class="fd-who"><span class="fd-name">' + esc(pe.name) +
        (id === c.owner ? ' · автор чата' : '') + '</span><span class="fd-sub">' + esc([pe.role, pe.company].filter(Boolean).join(' · ')) + '</span></span>' + icon('chevR') + '</button></div>';
    }).join('');
    D.openSheet('<div class="sheet-title">Участники · ' + ids.length + ' из ' + esc(c.limit) + '</div>' +
      '<div class="list">' + rows + '</div>' +
      '<p class="cap" style="margin-top:10px">Профили детей в чатах не участвуют. Модерирует группа админов чатов.</p>' +
      '<button class="btn btn-secondary btn-block" data-act="sheet-close">Закрыть</button>');
  });
  /* меню «…» в шапке чата: правила, жалоба на чат, выход (в шапке остаётся место для переписки) */
  D.action('r6-menu', () => {
    D.openSheet('<div class="sheet-title">Чат встречи</div>' +
      '<button class="btn btn-secondary btn-block" data-act="r6-rules">' + icon('bookmark') + 'Правила чата</button>' +
      '<button class="btn btn-secondary btn-block" data-act="r6-report">' + icon('alert') + 'Пожаловаться на чат</button>' +
      '<button class="btn btn-secondary btn-block" data-act="r6-leave">' + icon('back') + 'Выйти из чата</button>' +
      '<button class="btn btn-ghost btn-block" data-act="sheet-close">Закрыть</button>');
  });
  D.action('r6-report', () => {
    const pc = chatParam(); if (!pc) return;
    openReport({ kind: 'chat', id: pc.id });
  });
  D.action('r6-msg', el => {
    const pc = chatParam(), c = pc && F.chat(pc.id), i = Number(el.dataset.arg), m = c && c.messages[i]; if (!m) return;
    const pe = F.person(m.from) || { name: m.from };
    D.openSheet('<div class="sheet-title">Сообщение</div>' +
      '<div class="fd-quote"><b>' + esc(pe.name) + '</b><br>' + esc(m.text) + '</div>' +
      '<button class="btn btn-secondary btn-block" data-act="r6-rep-msg" data-arg="' + i + '">Пожаловаться на сообщение</button>' +
      '<button class="btn btn-secondary btn-block" data-act="r6-rep-user" data-arg="' + esc(m.from) + '">Пожаловаться на участника</button>' +
      '<button class="btn btn-ghost btn-block" data-go="F2/' + esc(m.from) + '">Открыть профиль</button>');
  });
  D.action('r6-rep-msg', el => {
    const pc = chatParam(), c = pc && F.chat(pc.id), i = Number(el.dataset.arg), m = c && c.messages[i]; if (!m) return;
    openReport({ kind: 'msg', id: c.id + ':' + i, preview: m.text });
  });
  D.action('r6-rep-user', el => openReport({ kind: 'user', id: el.dataset.arg, preview: nameOf(el.dataset.arg) }));
  D.action('r6-leave', () => {
    const pc = chatParam(), c = pc && F.chat(pc.id); if (!c) return;
    const arch = pc.arch || c.archived;
    D.openSheet('<div class="sheet-title">Выйти из чата?</div>' +
      '<p class="fd-rules-t">' + (arch
        ? 'Архив чата «' + esc(c.title) + '» исчезнет из вашего списка. Вернуться в него нельзя: чат архивирован.'
        : 'Вы перестанете получать сообщения чата «' + esc(c.title) + '». Вернуться можно, пока в чате есть места.' +
          (c.owner === 'me' ? ' Вы автор чата: после вашего выхода его ведёт группа админов.' : '')) + '</p>' +
      '<button class="btn btn-primary btn-block" data-act="r6-leave-ok" data-arg="' + esc(c.id) + '">Выйти из чата</button>' +
      '<button class="btn btn-ghost btn-block" data-act="sheet-close">Остаться</button>');
  });
  D.action('r6-leave-ok', el => {
    const c = F.chat(el.dataset.arg), pc = chatParam(), arch = !!(pc && pc.arch) || !!(c && c.archived); if (!c) return;
    S.left[skey(c, arch)] = true; S.joined[skey(c, arch)] = false;
    D.closeSheet(); D.toast('Вы вышли из чата'); go('R5');
  });

  /* ======================= R7 Создать чат встречи ======================= */
  const R7_RULES = 'Чат живёт до конца фестиваля. Без рекламы и рассылок, только вопросы по теме встречи. Модерирует группа админов.';
  function splitWhen(w) {
    const parts = String(w || '').split(' · ').map(x => x.trim()).filter(Boolean);
    if (parts.length >= 3) return { when: parts[0] + ' · ' + parts[1], place: parts.slice(2).join(' · ') };
    return { when: parts.join(' · '), place: '' };
  }
  function r7Check(st) {
    const e = {};
    if (st.title.trim().length < 5) e.title = 'Назовите чат: не меньше 5 знаков';
    else if (badContent(st.title)) e.title = 'В названии нельзя указывать ссылки и телефоны';
    if (st.when.trim().length < 3) e.when = 'Укажите время встречи';
    if (st.place.trim().length < 3) e.place = 'Укажите место встречи';
    if (st.rules.trim().length < 10) e.rules = 'Напишите правило хотя бы в одно предложение';
    else if (badContent(st.rules)) e.rules = 'В правилах нельзя указывать ссылки и телефоны';
    return e;
  }
  function nextChatId() { let n = 4; while (F.chat('ch' + String(n).padStart(2, '0'))) n++; return 'ch' + String(n).padStart(2, '0'); }

  D.register('R7', {
    tab: 'R1',
    meta: {
      title: 'R7 · Создать чат встречи',
      role: 'Автор записи-события: создание чата встречи',
      fr: ['FR-CHAT-01', 'FR-CHAT-04', 'FR-CHAT-06', 'FR-FEED-05'],
      ac: ['AC-CHAT-01', 'AC-FEED-05'],
      what: [
        'Поля: название, время, место, лимит участников (шаг 1, от 2 до 30), правила чата.',
        'Предзаполнение «когда и где» из черновика записи R3 (маршрут R7/draft) или из своей записи (R7 с идентификатором записи).',
        'Создание только по кнопке с подтверждением в листе; после создания открывается R6 нового чата, автор становится владельцем.',
        'Состояния: не заполнены поля (подсказки, кнопка неактивна), ссылки и телефоны в названии и правилах отклоняются; у записи уже есть чат или запись чужая (создать чат нельзя).'
      ],
      rules: [
        'Чат привязан к записи-событию и становится доступным участникам после её публикации (проверяет модератор).',
        'Место организует автор, приложение его не бронирует (D-34). Чат живёт до конца фестиваля, модерирует группа админов (D-33).',
        'Создание чата без записи ленты допущено только в данных F0b (ch03); из интерфейса чат создаётся из записи-события.'
      ],
      depends: ['D-33', 'D-34', 'D-54']
    },
    html(ctx) {
      const st = ctx.state, key = ctx.param || 'new';
      const own = key !== 'draft' && F.post(key) ? F.post(key) : null;
      if (own && (!isMine(own) || chatOfPost(own))) {
        const ex = chatOfPost(own);
        return '<div class="scr">' + D.head({ back: 'R4/' + own.id, eyebrow: 'Чат встречи', title: ex ? 'Чат уже создан' : 'Чат создаёт автор', paren: paren('один чат на запись-событие') }) +
          '<div class="fd-body nofab">' + emptyBox(ex ? 'У записи уже есть чат' : 'Создать чат может автор записи',
            ex ? 'К одной записи-событию привязан один чат встречи.' : 'Участники входят в чат по кнопке «Чат встречи» на записи.',
            ex ? '<button class="btn btn-secondary btn-sm fd-b" data-go="R6/' + esc(ex.id) + '">Открыть чат</button>' : '<button class="btn btn-secondary btn-sm fd-b" data-go="R4/' + esc(own.id) + '">К записи</button>', 'chat') + '</div></div>';
      }
      /* черновик записи уже имеет чат: второй чат на ту же запись не создаётся (возврат по истории браузера) */
      const dch = key === 'draft' && D.st('R3').chatId ? F.chat(D.st('R3').chatId) : null;
      if (dch) {
        return '<div class="scr">' + D.head({ back: 'R3', eyebrow: 'Чат встречи', title: 'Чат уже создан', paren: paren('один чат на запись-событие') }) +
          '<div class="fd-body nofab">' + emptyBox('У записи уже есть чат', 'К одной записи-событию привязан один чат встречи: «' + dch.title + '».',
            '<button class="btn btn-secondary btn-sm fd-b" data-go="R6/' + esc(dch.id) + '">Открыть чат</button>', 'chat') + '</div></div>';
      }
      if (st.key !== key) {
        st.key = key; st.title = ''; st.limit = 10; st.rules = R7_RULES; st.when = ''; st.place = ''; st.src = null;
      }
      /* время и место берутся из записи: если автор поменял «когда и где» в R3 (или запись), форма подхватывает новое значение */
      const src = key === 'draft' ? (D.st('R3').when || '') : ((F.post(key) || {}).whenWhere || '');
      if (st.src !== src) { const sp = splitWhen(src); st.when = sp.when; st.place = sp.place; st.src = src; }
      const post = key !== 'draft' && F.post(key) ? F.post(key) : null;
      const back = key === 'draft' ? 'R3' : post ? 'R4/' + post.id : 'R5';
      const fld = (id, label, val, ph, hint) =>
        '<div class="field"><label for="' + id + '">' + label + '</label><input class="input" id="' + id + '" type="text" autocomplete="off" placeholder="' + esc(ph) + '" value="' + esc(val) + '">' +
        (hint ? '<div class="hint">' + hint + '</div>' : '') + '<div class="err-msg" id="' + id + '-e" hidden></div></div>';
      return '<div class="scr">' +
        D.head({ back, eyebrow: 'Чат встречи', title: 'Создать чат', sub: 'Для участников вашей записи-события', paren: paren('чат живёт до конца фестиваля') }) +
        '<div class="fd-body nofab">' +
        fld('r7-title', 'Название чата', st.title, 'Франшиза и поставщики: разговор за столом') +
        fld('r7-when', 'Время', st.when, '28.02 · 10:45') +
        fld('r7-place', 'Место', st.place, 'Лобби основного отеля', 'Место организуете вы: приложение его не бронирует.') +
        '<div class="field"><label>Лимит участников</label><div class="fd-step">' +
        '<button class="fd-stepb" data-act="r7-lim" data-arg="-1" aria-label="Меньше"' + (st.limit <= 2 ? ' disabled' : '') + '>' + icon('minus') + '</button>' +
        '<span class="fd-stepn" aria-live="polite">' + st.limit + '</span>' +
        '<button class="fd-stepb" data-act="r7-lim" data-arg="1" aria-label="Больше"' + (st.limit >= 30 ? ' disabled' : '') + '>' + icon('plus') + '</button></div>' +
        '<div class="hint">Вы входите в число участников. От 2 до 30.</div></div>' +
        '<div class="field"><label for="r7-rules">Правила чата</label><textarea class="textarea" id="r7-rules" rows="4">' + esc(st.rules) + '</textarea>' +
        '<div class="hint">Закрепляются вверху чата.</div><div class="err-msg" id="r7-rules-e" hidden></div></div>' +
        '<div class="banner info">' + icon('info') + '<div class="cap">' + esc(CHAT_TERM) + ' Только текстовые сообщения; вложений и личных сообщений нет.</div></div>' +
        '<button class="btn btn-primary btn-block" id="r7-go" data-act="r7-create" disabled>Создать чат</button>' +
        '</div></div>';
    },
    mount(root) {
      if (!root.querySelector('#r7-title')) return;     // экран «Чат уже создан» или «Чат создаёт автор»: формы нет
      const st = D.st('R7');
      const map = { 'r7-title': 'title', 'r7-when': 'when', 'r7-place': 'place', 'r7-rules': 'rules' };
      const refresh = () => {
        Object.keys(map).forEach(id => { const el = root.querySelector('#' + id); if (el) st[map[id]] = el.value; });
        const e = r7Check(st);
        Object.keys(map).forEach(id => {
          const el = root.querySelector('#' + id), er = root.querySelector('#' + id + '-e');
          const show = !!(el && st[map[id]].trim().length > 0 && e[map[id]]);
          if (er) { er.hidden = !show; er.textContent = show ? e[map[id]] : ''; }
          if (el) el.classList.toggle('err', show);
        });
        const b = root.querySelector('#r7-go'); if (b) b.disabled = Object.keys(e).length > 0;
      };
      Object.keys(map).forEach(id => { const el = root.querySelector('#' + id); if (el) el.addEventListener('input', refresh); });
      refresh();
    }
  });
  D.action('r7-lim', el => {
    const st = D.st('R7'); st.limit = Math.max(2, Math.min(30, st.limit + Number(el.dataset.arg))); D.rerender();
  });
  D.action('r7-create', () => {
    const st = D.st('R7');
    if (Object.keys(r7Check(st)).length) { D.toast('Заполните поля чата'); return; }
    D.openSheet('<div class="sheet-title">Создать чат встречи?</div>' +
      '<div class="card fd-preview"><div class="card-title">' + esc(st.title.trim()) + '</div>' +
      '<div class="r-sub">' + esc(st.when.trim()) + ' · ' + esc(st.place.trim()) + '</div>' +
      '<div class="r-sub">Участников до ' + st.limit + ', вы автор чата</div>' +
      '<p class="fd-rules-t">' + esc(st.rules.trim()) + '</p></div>' +
      '<p class="cap" style="margin-top:12px">Участники смогут войти после публикации записи-события; запись проверит модератор.</p>' +
      '<button class="btn btn-primary btn-block" data-act="r7-confirm">Создать чат</button>' +
      '<button class="btn btn-ghost btn-block" data-act="sheet-close">Продолжить редактирование</button>');
  });
  D.action('r7-confirm', () => {
    const st = D.st('R7');
    if (Object.keys(r7Check(st)).length) { D.closeSheet(); return; }
    const key = st.key, post = key !== 'draft' ? F.post(key) : null;
    const id = nextChatId();
    const chat = {
      id, kind: 'meetup', title: st.title.trim(), when: st.when.trim(), place: st.place.trim(),
      members: 1, memberIds: ['me'], limit: st.limit, postId: post ? post.id : null, owner: 'me', rules: st.rules.trim(),
      messages: [{ from: 'mod', text: 'Чат встречи создан. ' + st.rules.trim(), time: F.NOW.time }],
      archived: false, mine: true, pending: key === 'draft' || !!post,
      draft: key === 'draft',            // true: запись-событие ещё не опубликована (метка «ждёт публикации записи»); после публикации чат уходит на проверку модератору
      created: nowTime()
    };
    F.CHATS.push(chat);
    if (key === 'draft') D.st('R3').chatId = id;
    else if (post) post.chatId = id;
    st.key = null;
    D.closeSheet();
    D.toast('Чат встречи создан');
    /* форма создания заменяется чатом в истории: «назад» из чата ведёт к записи, а не к пустой форме */
    location.replace('#/R6/' + id);
  });
})();
