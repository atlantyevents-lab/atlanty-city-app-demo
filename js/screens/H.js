/* Блок H — «КипяТОЛК» (S4a): H1 Решения, H2 Карточка решения, H3 Мой список «Изучить», H4 Маршрут по стендам,
   H5 КипяТОЛК, H6 Предложения, H7 Отметка стенда, H8 Экспо: стенды и зоны, H9 Продукты участников, H10 Продукт участника.
   Данные: FIX.EXHIBITORS, KIPATALK, STAND_ROUTE (fixtures.js), FIX.EXH_EXT, EXPO_ZONES, STAND_GEO, rankExhibitors (fx_market.js),
   FIX.COMPANIES, PRODUCTS, PACKS (fx_shared.js), контракт «+ Путь» FIX.pathFind / pathAdd (fx_path.js, действия в Z.js).
   Состояние «Изучить» живёт в D.st('H3'), записи на КипяТОЛК — в D.st('H5'), сохранённые предложения — в D.st('H6'). */
(function () {
  'use strict';
  const D = window.Demo, F = window.FIX;
  const { esc, icon, paren, tag } = D;
  const NOW = F.NOW;
  const ME = F.ME;

  /* ================= общие помощники ================= */
  const ex = id => F.exhibitor(id);
  const ext = id => F.exExt(id) || {};
  const toMin = t => { const p = String(t).split(':'); return Number(p[0]) * 60 + Number(p[1]); };
  const fmtT = m => String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
  const dayId = d => 'd' + String(d).replace('.', '');            /* 27.02 → d2702 (маршрут B4) */
  const isPast = (day, time) => day < NOW.day || (day === NOW.day && toMin(time) < toMin(NOW.time));
  /* Словарь (подробно в шапке data/fx_market.js): «на площадке» — метка платного размещения (пакеты «Экспо+» и «Премиум», как в B.js paidTag);
     пакет — тег «Экспонент» / «Пакет Экспо+» / «Пакет Премиум»; физическое присутствие — «На стенде сейчас», часы — «Часы работы стендов сегодня».
     Присутствие и часы «на площадке» не называются. */
  const PAID = { 'Экспо+': true, 'Премиум': true };
  const isPaid = e => !!PAID[e.pack];                              /* платное размещение: пакеты «Экспо+» и «Премиум» */
  const packLabel = e => e.pack === 'Экспо' ? 'Экспонент' : 'Пакет ' + e.pack;
  const packTag = e => tag(packLabel(e), 'tariff');
  const paidTag = e => isPaid(e) ? tag('на площадке', 'fill') : '';      /* платное размещение: тот же тег, что paidTag в B.js */
  const packTags = e => packTag(e) + paidTag(e);                       /* тег пакета и рядом метка платного размещения */
  const kindOf = e => e.pack === 'Премиум' ? 'prem' : (e.pack === 'Экспо+' ? 'plus' : 'base');
  const logoLetters = name => (String(name).replace(/[^А-ЯЁA-Z]/g, '').slice(0, 2) || String(name).slice(0, 2)).toUpperCase();
  const planSt = e => String(e.stand).split('·').map(s => s.trim());   /* ['Зона 1', 'А-12'] */
  const DISCLAIMER = 'Сделки заключаются участниками самостоятельно, организаторы не отвечают за сделки';
  /* срок спецпредложения: одна формула для карточки H1 и карточки H2 (в данных уже целая фраза: «сегодня», «до 28.02», «сегодня до 18:00») */
  const untilText = x => String(x.offerUntil || '').trim();

  /* Переход из листа: закрыть лист и открыть экран */
  D.action('mk-go', el => { D.closeSheet(); location.hash = '#/' + el.dataset.arg; });

  /* Прокрутку, рейки чипов и тост при перерисовке сохраняет ядро (core.js route, paintToast): своих обходов нет. */
  const reg = (id, def) => D.register(id, def);

  /* «Назад»: если внутри демо уже были переходы — возврат по истории (data-act="nav-back" в D.head, ядро), чтобы из ленты, пути
     или карты человек вернулся туда, откуда пришёл; при открытии экрана «с нуля» — жёсткая ссылка на родителя раздела.
     «С нуля» = ни одного перехода и хэш равен хэшу загрузки (порядок слушателей hashchange не важен). */
  const HASH0 = location.hash;                                    /* хэш при загрузке страницы */
  let NAVS = 0;
  window.addEventListener('hashchange', () => { NAVS++; });
  const backOpt = fallback => ((NAVS > 0 || location.hash !== HASH0) ? { backHist: true } : { back: fallback });
  const capFirst = t => String(t).charAt(0).toUpperCase() + String(t).slice(1);
  const secTitle = t => '<div class="sec-title" role="heading" aria-level="2">' + t + '</div>';
  /* неизвестный идентификатор: честное состояние вместо молчаливой подстановки первой записи */
  function notFound(eyebrow, title, text, parent, btn) {
    return '<div class="scr">' +
      D.head(Object.assign({ eyebrow: esc(eyebrow), title: esc(title), sub: esc(text) }, backOpt(parent))) +
      '<div class="mkt-body"><div class="empty topo-host">' + D.topo() + '<div class="e-title">' + esc(title) + '</div><div class="e-text">' + esc(text) + '</div>' +
      '<button class="btn btn-primary mkt-empty-btn" data-go="' + esc(parent) + '">' + esc(btn) + '</button></div></div></div>';
  }

  /* ---------- «Изучить»: единый список (H3), используют H1, H2, H8, H7 ---------- */
  const STATUSES = ['хочу посетить', 'посетил', 'связаться'];
  function study() {
    const s = D.st('H3');
    if (!s.list) { s.list = F.STAND_ROUTE.map(r => r.ex); s.status = {}; s.notes = {}; }
    return s;
  }
  const inStudy = id => study().list.indexOf(id) >= 0;
  D.action('mk-study', el => {
    const s = study(), id = el.dataset.arg, i = s.list.indexOf(id);
    let msg;
    if (i >= 0) { s.list.splice(i, 1); msg = 'Убрано из «Изучить»'; }
    else { s.list.push(id); msg = 'Добавлено в «Изучить»'; }
    D.rerender();
    D.toast(msg);
  });
  function studyBtn(id, cls) {
    const on = inStudy(id);
    return '<button class="btn btn-secondary' + (on ? ' is-on' : '') + (cls ? ' ' + cls : '') + '" data-act="mk-study" data-arg="' + esc(id) + '">' +
      (on ? icon('check') + 'В списке' : 'Изучить') + '</button>';
  }
  /* «+ Путь» по общему контракту: добавленное показывается как «В пути» с переходом в таймлайн B4 */
  function pathBtn(type, ref, o) {
    o = o || {};
    const it = F.pathFind(type, ref, o.day, o.time);
    const cls = 'btn btn-secondary' + (o.cls ? ' ' + o.cls : '');
    if (it) return '<button class="' + cls + ' is-on" data-go="B4/' + dayId(it.day) + '">' + icon('check') + 'В пути</button>';
    return '<button class="' + cls + '" data-act="path-add" data-type="' + type + '" data-ref="' + esc(ref) + '"' +
      (o.day ? ' data-day="' + esc(o.day) + '"' : '') + (o.time ? ' data-time="' + esc(o.time) + '"' : '') + '>+ Путь</button>';
  }
  /* экспонент без окон на стенде: кнопки «Предложить встречу» нет, текст не противоречит контакту (встречи без записи, на стенде) */
  const noMeetText = () => 'Встречи без записи: подойдите на стенд' + (F.EXPO_HOURS[NOW.day] ? ' в часы работы стендов' : '');
  function meetBtn(e) {
    const x = ext(e.id);
    return x.accepts
      ? '<button class="btn btn-primary btn-block" data-go="G3/' + e.id + '">Предложить встречу</button>'
      : '<div class="mkt-nomeet">' + icon('info') + noMeetText() + '</div>';
  }

  /* Заметка к решению (общая для H2 и H3) */
  D.action('mk-note', el => {
    const id = el.dataset.arg, e = ex(id), cur = study().notes[id] || '';
    D.openSheet('<div class="mkt-sheet"><div class="sheet-title">Заметка</div>' +
      '<div class="mkt-sh-s">' + esc(e.name) + '. Заметку видите только вы.</div>' +
      '<div class="field mkt-sh-box"><textarea class="textarea" id="mk-note-ta" maxlength="280" placeholder="Что запомнить по этому решению">' + esc(cur) + '</textarea>' +
      '<div class="counter"><span id="mk-note-cnt">' + cur.length + ' / 280</span></div></div>' +
      '<button class="btn btn-primary btn-block" data-act="mk-note-save" data-arg="' + esc(id) + '">Сохранить</button></div>', {
      mount(w) {
        const ta = w.querySelector('#mk-note-ta'), c = w.querySelector('#mk-note-cnt');
        if (ta) ta.addEventListener('input', () => { if (c) c.textContent = ta.value.length + ' / 280'; });
      }
    });
  });
  D.action('mk-note-save', el => {
    const ta = document.querySelector('#mk-note-ta');
    study().notes[el.dataset.arg] = ta ? ta.value.trim().slice(0, 280) : '';
    D.closeSheet();
    D.rerender();
    D.toast('Заметка сохранена');
  });

  /* ---------- присутствие на стенде и причина показа ---------- */
  function presence(e) {
    if (!F.EXPO_HOURS[NOW.day]) return { away: true, text: 'Стенды сегодня закрыты' };
    if (F.exOnSite(e.id, NOW.day, NOW.time)) return { away: false, text: 'На стенде сейчас' };
    const back = F.exAwayUntil(e.id, NOW.day, NOW.time);
    return { away: true, text: back ? 'Отошёл, вернётся в ' + back : 'Сейчас не на стенде' };
  }
  /* day=true добавляет вторую строку: присутствие в течение дня (часы работы Экспо) */
  const presHTML = (e, day) => {
    const p = presence(e), h = F.EXPO_HOURS[NOW.day];
    return '<div class="mkt-pres' + (p.away ? ' away' : '') + '"><i></i>' + esc(p.text) + '</div>' +
      (day && h ? '<div class="mkt-pres-day">Часы работы стендов сегодня: ' + esc(h[0] + '–' + h[1]) + '</div>' : '');
  };
  /* словарь v4: задачи — id, показываем название */
  const taskNm = id => (F.dict ? F.dict.name('TASKS', id) : id);
  const taskTags = e => (e.tasks || []).map(taskNm).join(' · ');
  /* строка сферы компании для подзаголовков: подотрасль, иначе сфера */
  const companyLine = c => {
    if (!c) return '';
    const dict = F.dict || {};
    const sub = c.sub ? dict.name('SPHERES', c.sub) : '';
    return sub || (c.sphere ? dict.name('SPHERES', c.sphere) : '');
  };
  /* ================= H1 КипяТОЛК: единый каталог (волна 3, пакет C1; D-67, D-69, D-70, D-72) =================
     Компании (экспоненты со стендом и компании участников) и «Продукты и услуги» в одном каталоге: поиск, переключатель, лист фильтров
     на UI4.filterSheet (черновик → «Показать N» → применение), ссылка «Как устроен порядок». Платное участие влияет только на порядок
     выдачи (FIX.logic.catalog.rank): сначала то, что подходит под запрос и задачи человека, затем пакет, затем вращение; баннеров,
     плашек и меток пакета нет, слова «Экспо» нет. Запись на воркшопы живёт только в «Программе» (ссылки из карточки компании). */
  const CAT = F.logic.catalog;
  const subLabel = id => (id && F.dict ? F.dict.name('SPHERES', id) : '');
  const viewerOf = () => CAT.fromProfile(F.logic.profileOf('me'));
  const normText = t => String(t == null ? '' : t).toLowerCase().replace(/ё/g, 'е');
  const qTokens = q => normText(q).split(/[^a-zа-я0-9]+/).filter(w => w.length > 1);
  const emptyF = () => ({ tasks: [], subs: [], meet: false, offer: false, work: false, stand: false });
  const KF = st => st.f || (st.f = emptyF());
  const FLAG_LABELS = { meet: 'Принимает встречи', offer: 'Есть предложение участникам', work: 'Есть воркшоп', stand: 'На стенде в КипяТОЛК' };
  const FLAG_KEYS = ['meet', 'offer', 'work', 'stand'];
  const nApplied = f => f.tasks.length + f.subs.length + FLAG_KEYS.filter(k => f[k]).length;

  /* позиции каталога: экспоненты (стенд, пакет только для порядка) и компании участников с продуктами */
  function catItems() {
    const exs = F.EXHIBITORS.map(e => {
      const x = ext(e.id);
      return { kind: 'ex', id: e.id, name: e.name, what: e.what, desc: e.desc, offer: e.offer, products: [], tasks: (e.tasks || []).slice(), pack: e.pack,
        sub: (F.EXH_SPHERE || {})[e.id] || '', accepts: !!x.accepts, offerOn: !!x.offerOn, workshop: !!e.workshop, stand: planSt(e)[1] || '' };
    });
    const cos = (F.COMPANIES || []).filter(c => c.id !== 'co00' && (c.productIds || []).length).map(c => {
      const prods = (F.PRODUCTS || []).filter(p => p.companyId === c.id), tasks = [];
      prods.forEach(p => (p.tasks || []).forEach(t => { if (tasks.indexOf(t) < 0) tasks.push(t); }));
      const lead = String(c.desc || '').split('. ')[0].replace(/[.]$/, '');
      return { kind: 'co', id: c.id, name: c.name, what: lead || companyLine(c), desc: c.desc, offer: '', products: prods.map(p => p.name), tasks, pack: undefined,
        sub: c.sub || c.sphere || '', accepts: false, offerOn: false, workshop: false, stand: '' };
    });
    return exs.concat(cos);
  }
  const itemText = it => normText([it.name, it.what, it.desc, it.offer, it.products.join(' '), it.tasks.map(taskNm).join(' '), subLabel(it.sub)].join(' '));
  function passesItem(it, f, toks) {
    if (f.tasks.length && !it.tasks.some(t => f.tasks.indexOf(t) >= 0)) return false;
    if (f.subs.length && f.subs.indexOf(it.sub) < 0) return false;
    if (f.meet && !it.accepts) return false;
    if (f.offer && !it.offerOn) return false;
    if (f.work && !it.workshop) return false;
    if (f.stand && it.kind !== 'ex') return false;
    if (toks.length) { const text = itemText(it); if (!toks.every(t => text.indexOf(t) >= 0)) return false; }
    return true;
  }
  /* порядок выдачи: фильтры и поиск отбирают, FIX.logic.catalog.rank упорядочивает (D-70) */
  function orderedItems(st, v) {
    const items = catItems().filter(it => passesItem(it, KF(st), qTokens(st.q)));
    const order = CAT.rank(items, v, st.q || '', F.logic.time.now());
    const by = {}; items.forEach(it => { by[it.id] = it; });
    return order.map(id => by[id]);
  }
  function prItems(st, v) {
    const f = KF(st), toks = qTokens(st.q);
    const order = CAT.rank(catItems().filter(it => it.kind === 'co'), v, st.q || '', F.logic.time.now());
    const pos = id => { const i = order.indexOf(id); return i < 0 ? order.length : i; };
    return (F.PRODUCTS || []).filter(p => {
      const r = prodPerson(p);
      if (r.own && ownHidden()) return false;
      if (f.tasks.length && !(p.tasks || []).some(t => f.tasks.indexOf(t) >= 0)) return false;
      if (f.subs.length && f.subs.indexOf(r.company.sub || r.company.sphere || '') < 0) return false;
      if (toks.length) {
        const text = normText(p.name + ' ' + p.short + ' ' + p.kind + ' ' + (r.company.name || '') + ' ' + (r.person ? r.person.name : ME.name));
        if (!toks.every(t => text.indexOf(t) >= 0)) return false;
      }
      return true;
    }).sort((a, b) => pos(a.companyId) - pos(b.companyId) || (a.id < b.id ? -1 : 1));
  }
  function reasonFor(it, v) {
    if (v.taskNow && it.tasks.indexOf(v.taskNow) >= 0) return 'ваш запрос: ' + taskNm(v.taskNow);
    const hit = it.tasks.find(t => (v.goalsTasks || []).indexOf(t) >= 0);
    return hit ? 'ваша цель: ' + taskNm(hit) : '';
  }

  /* карточка компании: одинаковая у всех, без баннеров и меток пакета; стенд — «Стенд А-12 · КипяТОЛК» */
  function coCard(it, v) {
    const isEx = it.kind === 'ex', reason = reasonFor(it, v);
    const tags = it.tasks.slice(0, 2).map(t => tag(taskNm(t), 'accent')).join('') + (it.workshop ? tag('воркшоп', 'ok') : '') + (it.accepts ? tag('принимает встречи') : '');
    return '<div class="card kt-co" data-go="' + (isEx ? 'H2/' : 'F12/') + it.id + '" data-co="' + esc(it.id) + '">' +
      '<div class="kt-co-name">' + esc(it.name) + '</div><div class="kt-co-what">' + esc(it.what) + '</div>' +
      (isEx ? '<div class="kt-co-stand">' + icon('pin') + 'Стенд ' + esc(it.stand) + ' · КипяТОЛК</div>'
        : '<div class="kt-co-stand">' + esc(subLabel(it.sub)) + '</div>') +
      (reason ? '<div class="kt-reason">' + esc(reason) + '</div>' : '') +
      (it.offerOn ? '<div class="kt-offer"><b>Предложение участникам · ' + esc(untilText(ext(it.id))) + '</b>' + esc(it.offer) + '</div>' : '') +
      (tags ? '<div class="kt-meta">' + tags + '</div>' : '') +
      (isEx ? '<div class="kt-acts">' + studyBtn(it.id) + pathBtn('stand', it.id) +
        (it.accepts ? '<button class="btn btn-primary" data-go="G3/' + it.id + '">Предложить встречу</button>' : '') + '</div>' : '') +
      '</div>';
  }
  const ktEmpty = () => '<div class="empty"><div class="e-title">Ничего не нашлось</div><div class="e-text">Измените запрос или снимите фильтры.</div>' +
    '<button class="btn btn-secondary mkt-empty-btn" data-act="kt-reset">Сбросить фильтры и поиск</button></div>';
  function h1List(st) {
    const v = viewerOf();
    if (st.kind === 'pr') {
      const list = prItems(st, v);
      if (!list.length) { return ktEmpty(); }
      return '<div class="kt-count">Найдено: ' + list.length + ' ' + D.plural(list.length, ['продукт или услуга', 'продукта или услуги', 'продуктов или услуг']) + '</div>' +
        '<div class="card mkt-prod-card">' + list.map(prodRow).join('') + '</div>';
    }
    const items = orderedItems(st, v);
    if (!items.length) { return ktEmpty(); }
    return '<div class="kt-count">Найдено: ' + items.length + ' ' + D.plural(items.length, ['компания', 'компании', 'компаний']) + '</div>' +
      '<div class="kt-list">' + items.map(it => coCard(it, v)).join('') + '</div>';
  }

  const h1def = {
    tab: 'H1',
    meta: {
      title: 'H1 · КипяТОЛК',
      role: 'Гость, участник',
      fr: ['RW-KT-01', 'RW-KT-02', 'RW-KT-03', 'FR-EXPO-01', 'FR-SRCH-03'],
      ac: ['AC-EXPO-06', 'AC-EXPO-09'],
      what: [
        'Корень вкладки «КипяТОЛК»: строка поиска со значком «i» (помощник), переключатель «Компании» / «Продукты и услуги», кнопка «Фильтры» со счётчиком применённых, значок карты в шапке, ссылка «Как устроен порядок».',
        'Единый каталог: экспоненты со стендом и компании участников в одном списке, одинаковые карточки; у компании со стендом строка «Стенд А-12 · КипяТОЛК». Сегментов «Решения», «Экспо», «КипяТОЛК», «Мой список» нет.',
        'Лист фильтров на том же компоненте, что в «Программе»: «Задача», «Сфера и подотрасль», «Принимает встречи», «Есть предложение участникам», «Есть воркшоп», «На стенде в КипяТОЛК»; «Показать N» равно числу карточек, «Сбросить» снимает всё.',
        'Кнопки карточки: «Изучить» (список «Изучить» на экране «Мой путь»), «+ Путь», «Предложить встречу».'
      ],
      rules: [
        'Порядок выдачи считает FIX.logic.catalog.rank (D-70): релевантность запросу и задачам человека, затем пакет (Премиум, Экспо+, Экспо), затем вращение равных каждые catalog.rotation_min минут; баннеров, цветных выделений и меток пакета нет, правило раскрыто в листе «Как устроен порядок».',
        'Записей компаний не считаем рекламой (D-72): пометок «Реклама», «Экспонент» и токена маркировки нет.',
        'Слова «Экспо» на экране нет (D-69, замечание Миши): поиск, фильтры, карточки и лист правила говорят «КипяТОЛК», «стенд», «компания».'
      ],
      depends: ['D-67', 'D-69', 'D-70', 'D-72', 'RW-KT-01…03']
    },
    html(ctx) {
      const st = D.st('H1');
      if (!st.kind) { st.kind = 'co'; }
      const n = nApplied(KF(st));
      return '<div class="scr">' +
        D.head({ eyebrow: 'Каталог', title: 'КипяТОЛК', sub: 'Компании, решения и услуги участников', paren: paren('порядок зависит от вашего запроса и задач') }) +
        '<div class="mkt-body"><div class="kt-tools">' +
        '<div class="as-row"><div class="mkt-search"><input class="input" type="search" id="h1-q" placeholder="Компания или продукт" value="' + esc(st.q || '') + '" aria-label="Поиск по каталогу" autocomplete="off"></div>' + D.assistBtn() + '</div>' +
        '<div class="kt-kind" role="group" aria-label="Что показывать">' +
        '<button class="chip' + (st.kind === 'co' ? ' on' : '') + '" data-act="kt-kind" data-arg="co" aria-pressed="' + (st.kind === 'co') + '">Компании</button>' +
        '<button class="chip' + (st.kind === 'pr' ? ' on' : '') + '" data-act="kt-kind" data-arg="pr" aria-pressed="' + (st.kind === 'pr') + '">Продукты и услуги</button></div>' +
        '<div class="kt-filter"><button class="btn btn-secondary" data-act="kt-filters" aria-label="Фильтры' + (n ? ', применено ' + n : '') + '">' + icon('filter') + 'Фильтры' + (n ? ' · ' + n : '') + '</button>' +
        '<button class="kt-rule" data-act="kt-rule">Как устроен порядок</button></div></div>' +
        '<div id="h1-list">' + h1List(st) + '</div>' +
        '<div class="mkt-more"><button class="mkt-row" data-go="H6"><div class="grow"><div class="r-title">Предложения участникам</div><div class="r-sub">скидки, демо и приглашения на сегодня</div></div>' + icon('chevR') + '</button>' +
        '<button class="mkt-row" data-go="H5"><div class="grow"><div class="r-title">Воркшопы и круглые столы</div><div class="r-sub">расписание и запись — в «Программе»</div></div>' + icon('chevR') + '</button>' +
        '<button class="mkt-row" data-go="H8"><div class="grow"><div class="r-title">Схема стендов</div><div class="r-sub">где найти компанию</div></div>' + icon('chevR') + '</button></div>' +
        '</div></div>';
    },
    mount(host) {
      const inp = host.querySelector('#h1-q');
      if (inp) inp.addEventListener('input', () => {
        const st = D.st('H1'); st.q = inp.value;
        const box = host.querySelector('#h1-list');
        if (box) { box.innerHTML = h1List(st); }
      });
    }
  };
  reg('H1', h1def);

  D.action('kt-kind', el => { const s = D.st('H1'); s.kind = el.dataset.arg === 'pr' ? 'pr' : 'co'; D.rerender(); });
  D.action('kt-reset', () => { const s = D.st('H1'); s.f = emptyF(); s.q = ''; D.rerender(); });
  /* лист «Как устроен порядок»: текст правила один с базой знаний (FIX.logic.catalog.ruleSteps) */
  D.catalogRuleSheet = function () {
    const r = CAT.ruleSteps(F.logic.params);
    D.openSheet('<div class="mkt-sheet kt-rule-sheet"><div class="sheet-title">' + esc(r.title) + '</div>' +
      '<ol>' + r.steps.map(s => '<li>' + esc(s) + '</li>').join('') + '</ol>' +
      '<button class="btn btn-primary btn-block" data-act="sheet-close">Понятно</button></div>');
  };
  D.action('kt-rule', () => D.catalogRuleSheet());

  /* ---------- лист фильтров КипяТОЛК: черновик → «Показать N» → H1.f ---------- */
  const ktSheet = () => D.st('_ktSheet');
  const cloneF = f => ({ tasks: f.tasks.slice(), subs: f.subs.slice(), meet: !!f.meet, offer: !!f.offer, work: !!f.work, stand: !!f.stand });
  function ktCount(draft) {
    const st = D.st('H1'), v = viewerOf();
    return st.kind === 'pr' ? prItems({ f: draft, q: st.q }, v).length : catItems().filter(it => passesItem(it, draft, qTokens(st.q))).length;
  }
  function ktSubs() {
    const seen = {}, out = [];
    catItems().forEach(it => { if (it.sub && !seen[it.sub]) { seen[it.sub] = true; out.push({ id: it.sub, label: subLabel(it.sub) }); } });
    return out.sort((a, b) => a.label.localeCompare(b.label, 'ru'));
  }
  function ktSections(draft) {
    const secs = [
      { id: 'task', title: 'Задача', items: (F.dict.TASKS || []).map(t => ({ id: t.id, label: t.name, on: draft.tasks.indexOf(t.id) >= 0 })) },
      { id: 'sub', title: 'Сфера и подотрасль', items: ktSubs().map(s => ({ id: s.id, label: s.label, on: draft.subs.indexOf(s.id) >= 0 })) }
    ];
    if (D.st('H1').kind !== 'pr') {
      secs.push({ id: 'flag', title: 'Показывать', items: FLAG_KEYS.map(k => ({ id: k, label: FLAG_LABELS[k], on: !!draft[k] })) });
    }
    return secs;
  }
  function ktChips(draft) {
    return draft.tasks.map(taskNm).concat(draft.subs.map(subLabel), FLAG_KEYS.filter(k => draft[k]).map(k => FLAG_LABELS[k]));
  }
  function ktSheetHTML() {
    const draft = ktSheet().draft;
    return UI4.filterSheet({ title: 'Фильтры', applied: ktChips(draft).slice(0, 8), sections: ktSections(draft), apply: { label: 'Показать ' + ktCount(draft) }, reset: { label: 'Сбросить' } });
  }
  function ktSync() {
    const s = ktSheet(), w = s.wrap;
    if (!w) { return; }
    const ab = w.querySelector('.u4-fsheet-apply');
    if (ab) { ab.textContent = 'Показать ' + ktCount(s.draft); }
    const ch = w.querySelector('.u4-fsheet-chips');
    if (ch) { ch.innerHTML = ktChips(s.draft).slice(0, 8).map(c => '<span class="chip on">' + esc(c) + '</span>').join(''); }
  }
  function ktFpill(sec, id, on, t) {
    const d = ktSheet().draft;
    if (!d) { return; }
    if (sec === 'flag') { d[id] = on; }
    else {
      const arr = sec === 'task' ? d.tasks : d.subs, i = arr.indexOf(id);
      if (on && i < 0) { arr.push(id); } else if (!on && i >= 0) { arr.splice(i, 1); }
    }
    if (t) { t.classList.toggle('on', on); t.setAttribute('aria-checked', on ? 'true' : 'false'); }
    ktSync();
  }
  function ktFsheet(action) {
    const s = ktSheet();
    if (!s.draft) { D.closeSheet(); return; }
    if (action === 'reset') {
      s.draft = emptyF();
      const fs = s.wrap && s.wrap.querySelector('.u4-fsheet');
      if (fs) { fs.outerHTML = ktSheetHTML(); }
      ktSync();
      return;
    }
    D.st('H1').f = cloneF(s.draft);
    D.closeSheet();
    D.rerender();
  }
  D.action('kt-filters', () => {
    const s = ktSheet();
    s.draft = cloneF(KF(D.st('H1')));
    UI4.sheet(ktSheetHTML(), w => {
      s.wrap = w;
      w._u4fsheet = ktFsheet;
      UI4.mount(w, { onFpill: ktFpill });
      ktSync();
    });
  });

  /* ================= H2 Карточка решения ================= */
  const block = (title, inner) => '<div class="card"><div class="mkt-card-h">' + title + '</div>' + inner + '</div>';

  /* Строка расписания КипяТОЛК внутри карточки решения: запись — одна кнопка, она же создаёт пункт «Мой путь»;
     у прошедшего события мест нет (подпись «прошёл»). */
  function ktRowH2(k) {
    const i = ktInfo(k);
    const when = k.day + ' · ' + k.time + '–' + ktEnd(k);
    let btn;
    if (i.past) btn = '';
    else if (i.booked) btn = '<button class="btn btn-secondary btn-sm is-on" data-act="h5-ask" data-arg="' + esc(i.key) + '">' + icon('check') + 'Вы записаны</button>' + ktPathLink(k);
    else if (i.full) btn = '<span class="mkt-st">мест нет</span>';
    else btn = '<button class="btn btn-primary btn-sm" data-act="h5-ask" data-arg="' + esc(i.key) + '">Записаться</button>';
    return '<div class="mkt-kt-row"><div class="grow"><div class="mkt-kt-t">' + esc(ktKind(k) + ': ' + ktName(k)) + '</div>' +
      '<div class="mkt-kt-s">' + esc(when) + ' · ' + (i.past ? 'прошёл' : esc(ktSeats(k, i))) + '</div></div>' +
      (btn ? '<div class="mkt-kt-acts">' + btn + '</div>' : '') + '</div>';
  }

  reg('H2', {
    tab: 'H1',
    meta: {
      title: 'H2 · Карточка компании',
      role: 'Гость, участник',
      fr: ['FR-EXPO-02', 'FR-EXPO-03', 'FR-EXPO-12', 'FR-EXPO-14'],
      ac: ['AC-EXPO-02', 'AC-EXPO-11'],
      what: [
        'Компания, решение, для кого, кейсы, предложение участникам (по желанию компании), воркшопы со ссылками в «Программу», стенд со ссылками на схему и карту, контактное лицо по правам, заметка, пост компании.',
        'Действия: «Предложить встречу» (G3), «Изучить» (список «Изучить» на экране «Мой путь»), «+ Путь», «Заметка». Кнопок записи на воркшопы здесь нет: запись идёт в карточке сессии в «Программе».',
        'Присутствие на стенде в эту минуту («На стенде сейчас») и часы работы стендов; окна встреч на стенде сегодня (из данных компании).',
        'Компания без окон на стенде: кнопки «Предложить встречу» нет, показано «Встречи без записи: подойдите на стенд в часы работы стендов».'
      ],
      rules: [
        'Плашек проверки компаний нет; проверка в приложении и рекламе не упоминается (D-39). Метки пакета и платного размещения не показываются: приоритет выражается только порядком в каталоге (D-70).',
        'Внизу дисклеймер: «Сделки заключаются участниками самостоятельно, организаторы не отвечают за сделки» (FR-EXPO-14, текст согласовать с юристом).',
        'Контактное лицо показывается по правам: телефон и почта открываются при встрече или сканировании с согласием (D-47).',
        'Спецпредложение участникам желательное, формат и срок индивидуальны (D-40); срок собирается одной формулой untilText; если спецпредложения нет, блок «На стенде» показывает обычное предложение компании.'
      ],
      depends: ['D-37', 'D-39', 'D-40', 'D-47']
    },
    html(ctx) {
      if (ctx.param && !ex(ctx.param)) return notFound('КипяТОЛК', 'Компания не найдена', 'Такой компании нет в каталоге: откройте её из списка.', 'H1', 'К каталогу');
      const id = ctx.param || 'ex01';
      const e = ex(id), x = ext(id);
      const note = study().notes[id] || '';
      const wks = companyWorkshops(id);
      const posts = (F.FEED_POSTS || []).filter(p => p.type === 'company' && p.authorKind === 'company' && p.authorId === id);
      const st = planSt(e);
      const win = x.windows;
      const tags = (taskTags(e) ? tag(taskTags(e), 'accent') : '') + (e.workshop ? tag('воркшоп', 'ok') : '');

      const company = '<div class="card"><div class="mkt-co"><span class="mkt-logo" aria-hidden="true">' + esc(logoLetters(e.name)) + '</span>' +
        '<div class="grow"><div class="mkt-co-name">' + esc(e.name) + '</div><div class="mkt-co-site">' + esc(x.site || '') + '</div></div></div>' +
        '<div class="mkt-meta">' + tags + '</div>' + presHTML(e, true) + '</div>';

      const acts = '<div class="mkt-acts">' + meetBtn(e) +
        '<div class="mkt-acts2">' + studyBtn(id) + pathBtn('stand', id) + '</div>' +
        '<button class="btn btn-ghost btn-block" data-act="mk-note" data-arg="' + id + '">' + (note ? 'Изменить заметку' : 'Заметка') + '</button></div>';

      const offer = x.offerOn
        ? '<div class="mkt-special">' + tag(untilText(x), 'accent') + '<div class="mkt-text">' + esc(e.offer) + '</div></div>'
        : '<div class="mkt-text">' + esc(e.offer) + '</div>';

      const standCard = '<div class="mkt-zone-card"><div class="mkt-kt-t">Стенд ' + esc(st[1] || '') + ' · ' + esc(st[0] || '') + '</div>' +
        '<div class="mkt-kt-s">' + esc(e.format) + (win ? ' · сегодня свободно ' + win.free + ' ' + D.plural(win.free, ['окно', 'окна', 'окон']) + ' из ' + win.total : (x.accepts ? '' : ' · встречи без записи')) + '</div>' +
        '<div class="mkt-btn-row"><button class="btn btn-secondary btn-sm" data-go="H8/' + id + '">Схема стендов</button>' +
        '<button class="btn btn-secondary btn-sm" data-go="E3/congress">Показать на карте</button>' +
        '<button class="btn btn-ghost btn-sm" data-go="H7/' + id + '">Отметка стенда</button></div></div>';

      const reps = (x.reps || []).map(r => '<div class="mkt-rep">' + esc(r.name) + '<span class="mkt-rep-r">' + esc(r.role) + '</span></div>').join('');
      const contact = reps + '<div class="mkt-note">' + (x.accepts
        ? 'Связаться можно через заявку на встречу. '
        : 'Встречи без записи: подойдите на стенд ' + esc(st[1] || '') + ' в часы работы стендов. ') +
        'Телефон и почта открываются при встрече или после сканирования с вашего согласия.</div>';

      const postCard = posts.map(p =>
        '<button class="mkt-post" data-go="R4/' + p.id + '"><span class="mkt-post-k">' + esc((p.tags && p.tags[0]) || 'Решения для роста бизнеса') + ' · ' + esc(p.time) + '</span>' +
        '<span class="mkt-post-t">' + esc(p.text) + '</span></button>').join('');

      return '<div class="scr">' +
        D.head(Object.assign({ eyebrow: 'Компания', title: esc(e.name), sub: esc(e.what) }, backOpt('H1'))) +
        '<div class="mkt-body">' + company + acts +
        block('Решение', '<div class="mkt-text">' + esc(e.desc) + '</div>') +
        block('Для кого', '<div class="mkt-text">' + esc(x.forWhom || '') + '</div>') +
        block('Кейсы', '<div class="mkt-cases"><div class="mkt-case">' + esc(capFirst(e.cases)) + '</div>' +
          (x.casesMore || []).map(c => '<div class="mkt-case">' + esc(c) + '</div>').join('') + '</div>') +
        block(x.offerOn ? 'Предложение участникам' : 'На стенде', offer) +
        (wks.length ? block('Воркшопы', '<div class="mkt-rows">' + wks.map(wkRow).join('') + '</div>' +
          '<div class="mkt-note">Запись — в карточке сессии в «Программе».</div>' +
          '<button class="mkt-lk" data-act="kt-zone" data-arg="' + esc(wks[0].zone || '') + '">Открыть в «Программе»</button>') : '') +
        block('Стенд', standCard) +
        block('Контактное лицо', contact) +
        (note ? block('Ваша заметка', '<div class="mkt-note-box">' + esc(note) + '</div>') : '') +
        (postCard ? block('Пост компании', postCard) : '') +
        '<div class="mkt-disc">' + esc(DISCLAIMER) + '</div></div></div>';
    }
  });

  /* ================= H8 Экспо: стенды и зоны ================= */
  function standMatches(e, f) {
    if (f === 'mine') return inStudy(e.id);
    if (f === 'meet') return !!ext(e.id).accepts;
    return true;
  }

  /* название стенда в две строки: по пробелу или по смене регистра («ТехноСклад» → «Техно» / «Склад»); слишком длинные части обрезаются */
  function nameLines(name) {
    let parts = String(name).split(' ');
    if (parts.length === 1) parts = String(name).replace(/([а-яёa-z])([А-ЯЁA-Z])/g, '$1 $2').split(' ');
    if (parts.length > 2) parts = [parts[0], parts.slice(1).join(' ')];
    return parts.map(t => t.length > 11 ? t.slice(0, 10) + '…' : t);
  }
  const SVG_H = 352;                                               /* высота схемы (viewBox 330×352), см. fx_market.js */

  function expoSVG(st) {
    const Z = F.EXPO_ZONES, A = F.EXPO_AREAS, G = F.STAND_GEO, EN = F.EXPO_ENTRY;
    let s = '<svg viewBox="0 0 330 ' + SVG_H + '" role="img" aria-label="Схема стендов: зоны 1–3, КипяТОЛК, зона митапов, главный вход">';
    Z.forEach(z => {
      s += '<rect class="mkt-zone" x="' + z.x + '" y="' + z.y + '" width="' + z.w + '" height="' + z.h + '" rx="12"/>' +
        '<text class="mkt-zone-t" x="' + (z.x + 10) + '" y="' + (z.y + 15) + '">' + esc(z.name.toUpperCase()) + '</text>';
    });
    A.forEach(a => {
      const sel = st.sel === a.id;
      s += '<g class="mkt-stand-g mkt-area-g' + (sel ? ' sel' : '') + '" data-act="h8-pick" data-arg="' + a.id + '" role="button" tabindex="0" aria-label="' + esc(a.name + ': ' + a.note) + '">' +
        '<rect class="mkt-area ' + a.id + '" x="' + a.x + '" y="' + a.y + '" width="' + a.w + '" height="' + a.h + '" rx="12"/>' +
        '<text class="mkt-area-t" x="' + (a.x + 12) + '" y="' + (a.y + 26) + '">' + esc(a.name.toUpperCase()) + '</text>' +
        '<text class="mkt-area-n" x="' + (a.x + 12) + '" y="' + (a.y + 43) + '">' + esc(a.note) + '</text></g>';
    });
    s += '<rect class="mkt-entry" x="' + EN.x + '" y="' + EN.y + '" width="' + EN.w + '" height="' + EN.h + '" rx="10"/>' +
      '<text class="mkt-entry-t" x="' + EN.cx + '" y="' + (EN.cy + 4) + '" text-anchor="middle">Главный вход</text>';
    F.EXHIBITORS.forEach(e => {
      const g = G[e.id]; if (!g) return;
      const match = standMatches(e, st.f), mine = inStudy(e.id), x = ext(e.id);
      s += '<g class="mkt-stand-g' + (mine ? ' mine' : '') + (st.sel === e.id ? ' sel' : '') + (match ? '' : ' dim') + '" data-act="h8-pick" data-arg="' + e.id + '" role="button" tabindex="0" aria-label="' + esc('Стенд ' + g.code + ', ' + e.name) + '">' +
        '<rect class="mkt-stand" x="' + g.x + '" y="' + g.y + '" width="' + g.w + '" height="' + g.h + '" rx="9"/>' +
        '<text class="mkt-stand-code" x="' + (g.x + 8) + '" y="' + (g.y + 19) + '">' + esc(g.code) + '</text>' +
        nameLines(e.name).map((t, i) => '<text class="mkt-stand-name" x="' + (g.x + 8) + '" y="' + (g.y + 35 + i * 12.5) + '">' + esc(t) + '</text>').join('') +
        (x.accepts ? '<circle class="mkt-stand-meet" cx="' + (g.x + g.w - 11) + '" cy="' + (g.y + 12) + '" r="4.5"/>' : '') + '</g>';
    });
    return s + '</svg>';
  }

  function h8Sel(st) {
    if (st.sel === 'kt') {
      return '<div class="card mkt-sel"><div class="mkt-sel-h"><div><div class="card-title">Зона КипяТОЛК</div><div class="mkt-kt-s">Круглые столы и воркшопы · Экспо, 1-й этаж</div></div></div>' +
        '<div class="mkt-text">Круглые столы и воркшопы компаний; запись — в «Программе», в карточке сессии.</div>' +
        '<div class="mkt-btn-row"><button class="btn btn-primary btn-sm" data-go="H5">Расписание</button><button class="btn btn-secondary btn-sm" data-go="E2">План этажа</button></div></div>';
    }
    if (st.sel === 'mt') {
      return '<div class="card mkt-sel"><div class="mkt-sel-h"><div><div class="card-title">Зона митапов</div><div class="mkt-kt-s">Вместимость не определена: по записи</div></div></div>' +
        '<div class="mkt-text">Здесь проходят питч-сессии и митапы, зона открыта всем тарифам. Расписание — в «Программе».</div>' +
        '<div class="mkt-btn-row"><button class="btn btn-primary btn-sm" data-go="C1">Программа</button><button class="btn btn-secondary btn-sm" data-go="E3/congress">На карте</button></div></div>';
    }
    const e = st.sel && ex(st.sel);
    if (!e) {
      return '<div class="banner info">' + icon('route') + '<div><div class="b-title">Нажмите на стенд</div>' +
        '<div class="cap">Откроется краткая карточка с переходом в решение. Обход стендов из списка «Изучить» — в «Маршруте по Экспо».</div></div></div>' +
        '<button class="btn btn-secondary btn-block" data-go="H4">' + icon('route') + 'Маршрут по стендам</button>';
    }
    const g = F.STAND_GEO[e.id], x = ext(e.id);
    return '<div class="card mkt-sel"><div class="mkt-sel-h"><div class="grow"><button class="mkt-lk plain mkt-sel-name" data-go="H2/' + e.id + '">' + esc(e.name) + icon('chevR') + '</button>' +
      '<div class="mkt-kt-s">' + esc(e.what) + '</div></div></div>' +
      '<div class="mkt-meta">' + tag('Зона ' + g.zone + ' · ' + g.code) + (x.accepts ? tag('принимает встречи') : tag('встречи без записи')) + '</div>' +
      presHTML(e) +
      '<div class="mkt-btn-row"><button class="btn btn-primary btn-sm" data-go="H2/' + e.id + '">Карточка</button><button class="btn btn-secondary btn-sm" data-go="E3/congress">На карте</button></div>' +
      '<div class="mkt-acts2">' + studyBtn(e.id) + pathBtn('stand', e.id) + '</div>' +
      (x.accepts ? '<button class="btn btn-secondary btn-block" data-go="G3/' + e.id + '">Предложить встречу</button>' : '') + '</div>';
  }

  reg('H8', {
    tab: 'H1',
    meta: {
      title: 'H8 · Схема стендов',
      role: 'Гость, участник',
      fr: ['FR-EXPO-09', 'FR-EXPO-10', 'FR-EXPO-05'],
      ac: ['AC-EXPO-07'],
      what: [
        'Схема экспозоны: три зоны со стендами из каталога экспонентов, зоны КипяТОЛК и митапов, главный вход.',
        'Фильтры «Все», «Мои «Изучить»», «Принимают встречи» (стенды вне фильтра приглушены; счётчик «показано N из 12»).',
        'Нажатие на стенд — краткая карточка: «Карточка» (H2), «На карте» (E3), «Изучить», «+ Путь», «Предложить встречу» (G3); нажатие на зону КипяТОЛК или митапов — описание зоны.',
        'Подсказка и переход в «Маршрут по стендам» (H4); параметр маршрута H8 с идентификатором экспонента выбирает стенд.'
      ],
      rules: [
        'Схема демонстрационная: положение стендов условное, привязка стенда к карточке — по полю «стенд» экспонента (AC-EXPO-02).',
        'Рамка стенда — он в списке «Изучить»; зелёная точка — экспонент принимает встречи на стенде.',
        'В краткой карточке стенда рядом с тегом пакета у «Экспо+» и «Премиум» метка «на площадке» (платное размещение); присутствие — «На стенде сейчас».',
        'Вместимость зоны митапов не определена, подпись «по записи» (O-31).'
      ],
      depends: ['D-37', 'FR-PROG-14 (зона митапов)', 'план Экспо']
    },
    html(ctx) {
      const st = ctx.state;
      if (!st.f) st.f = 'all';
      if (ctx.param !== st.pp) { st.pp = ctx.param; if (ctx.param && ex(ctx.param)) { st.sel = ctx.param; st.f = 'all'; st.scrollSel = true; } }
      const all = F.EXHIBITORS.filter(e => F.STAND_GEO[e.id]);
      const nMine = all.filter(e => inStudy(e.id)).length, nMeet = all.filter(e => ext(e.id).accepts).length;
      const shown = all.filter(e => standMatches(e, st.f)).length;
      const chip = (id, label, n) => '<button class="chip' + (st.f === id ? ' on' : '') + '" data-act="h8-filter" data-arg="' + id + '">' + label + ' · ' + n + '</button>';
      return '<div class="scr">' +
        D.head(Object.assign({ eyebrow: esc(NOW.dateLong), title: 'Схема стендов', sub: 'Стенды по зонам, КипяТОЛК и митапы', paren: paren('схема демонстрационная') }, backOpt('H1'))) +
        '<div class="chip-rail mkt-rail">' + chip('all', 'Все', all.length) + chip('mine', 'Мои «Изучить»', nMine) + chip('meet', 'Принимают встречи', nMeet) + '</div>' +
        '<div class="mkt-body">' +
        '<div class="mkt-expo">' + expoSVG(st) +
        '<div class="mkt-legend"><span><i></i>в «Изучить»</span><span><i class="m"></i>принимает встречи</span><span><i class="s"></i>выбран</span></div></div>' +
        '<div class="cap">Показано ' + shown + ' из ' + all.length + ' ' + D.plural(all.length, ['стенда', 'стендов', 'стендов']) + '</div>' +
        (st.f === 'mine' && !nMine ? '<div class="empty"><div class="e-title">Список пуст</div><div class="e-text">Нажмите «Изучить» в карточке решения, и стенд появится здесь.</div></div>' : '') +
        h8Sel(st) +
        '</div></div>';
    },
    mount(host) {
      /* строки названия длиннее стенда (62 единицы схемы) слегка сжимаются по ширине, чтобы не обрезаться */
      host.querySelectorAll('.mkt-stand-name').forEach(t => {
        if (t.getComputedTextLength && t.getComputedTextLength() > 62) { t.setAttribute('textLength', '62'); t.setAttribute('lengthAdjust', 'spacingAndGlyphs'); }
      });
      host.querySelectorAll('.mkt-stand-g').forEach(g => g.addEventListener('keydown', ev => {
        if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); g.dispatchEvent(new MouseEvent('click', { bubbles: true })); }
      }));
      /* выбранный стенд (нажатие или вход из H2): карточка стенда — в центр экрана; ядро применяет прокрутку до mount */
      const st = D.st('H8');
      if (st.scrollSel) { st.scrollSel = false; const c = host.querySelector('.mkt-sel'); if (c && c.scrollIntoView) c.scrollIntoView({ block: 'center' }); }
    }
  });
  D.action('h8-filter', el => { D.st('H8').f = el.dataset.arg; D.rerender(); });
  D.action('h8-pick', el => {
    const st = D.st('H8');
    st.sel = (st.sel === el.dataset.arg) ? null : el.dataset.arg;
    st.scrollSel = !!st.sel;
    D.rerender();
  });

  /* ================= H9 Продукты участников, H10 Продукт участника ================= */
  const prodPerson = p => {
    let c = F.company(p.companyId) || {};
    /* своя компания читается живьём (PS.val), как в F12: переименование в онбординге видно и здесь */
    if (c.ownerId === 'me' && F.PS && F.PS.val) {
      const pb = (ME.businesses || [])[0] || {};
      c = Object.assign({}, c, { name: F.PS.val.company || c.name, sphere: F.PS.val.sphere || pb.sphere || c.sphere,
        sub: F.PS.val.sub || pb.sub || c.sub, scale: F.PS.val.scale || pb.scale || c.scale,
        site: F.PS.val.site || c.site });
    }
    return { company: c, own: c.ownerId === 'me', person: c.ownerId === 'me' ? null : F.person(c.ownerId) };
  };
  /* Свои продукты в каталоге: при скрытом профиле (отозвано согласие «Показывать профиль»)
     или компании на уровне «Только вы» они не показываются — то же правило, что в поиске (Z2)
     и карточке компании (F12): L6 обещает «компания и продукты не будут помечены как ваши». */
  const ownHidden = () => {
    const ps = F.PS;
    return !ps || !ps.profileVisible() || ps.vis('company') === 'only_me';
  };
  /* Заявка на знакомство по продукту — заявка раздела «Участники» (S5): FIX.PPL.store.out, тот же вид, что создаёт F3.
     Состояние не копируется: «отправлена / принята / отклонена» читается через PPL.reqStatus, лимит — PPL.pendingOut() и PPL.LIMITS.
     Заявка видна в F5 «Исходящие», повторная заявка этому человеку блокируется и здесь, и в F3. */
  const PPL = F.PPL;
  const pendingMax = () => { try { return F.logic.params.get('meet.outbound_pending_max'); } catch (e) { return 5; } };
  function introBlock(pid) {
    const rs = PPL.reqStatus(pid);
    if (rs === 'pending' || rs === 'accepted') return 'Заявка этому человеку уже отправлена. Повторно знакомиться по заявке нельзя.';
    if (rs === 'declined') return 'Человек отклонил заявку. Новую заявку отправить нельзя.';
    if (PPL.pendingOut() >= pendingMax()) return 'Лимит ожидающих заявок исчерпан: ' + PPL.pendingOut() + ' из ' + pendingMax() + '. Дождитесь ответа или отзовите одну в «Исходящих».';
    return '';
  }
  /* блок действия: свой продукт / заявка отправлена или принята / отклонена / кнопка «Предложить знакомство» */
  function introAct(p, r, cls) {
    if (r.own) return '<div class="mkt-own">Ваш продукт: его видят участники в поиске и интро</div>';
    if (!r.person) return '';
    const rs = PPL.reqStatus(r.person.id);
    if (rs === 'pending') return '<div class="mkt-prod-sent">' + icon('check') + 'Заявка на знакомство отправлена<button class="mkt-lk" data-go="F5">Исходящие</button></div>';
    if (rs === 'accepted') return '<div class="mkt-prod-sent">' + icon('check') + 'Заявка принята<button class="mkt-lk" data-go="F2/' + r.person.id + '">К человеку</button></div>';
    if (rs === 'declined') return '<div class="mkt-own">Человек отклонил заявку на знакомство</div>';
    return '<button class="btn btn-secondary ' + cls + '" data-act="h9-ask" data-arg="' + p.id + '">Предложить знакомство</button>';
  }

  function prodRow(p) {
    const r = prodPerson(p);
    return '<div class="mkt-prod"><div class="mkt-prod-h"><button class="mkt-prod-name" data-go="H10/' + p.id + '">' + esc(p.name) + '</button>' + tag(p.kind) + '</div>' +
      '<div class="mkt-prod-meta"><button class="mkt-lk plain" data-go="F12/' + esc(r.company.id) + '">' + esc(r.company.name) + '</button>' +
      '<span class="mkt-dot-sep">·</span>' +
      (r.own ? '<span class="mkt-own-n">' + esc(ME.name) + ' (вы)</span>'
        : (r.person ? '<button class="mkt-lk plain" data-go="F2/' + r.person.id + '">' + esc(r.person.name) + '</button>' : '')) + '</div>' +
      '<div class="mkt-prod-desc">' + esc(p.short) + '</div>' +
      '<div class="mkt-prod-site">' + esc(p.site) + '</div>' + introAct(p, r, 'btn-block mkt-prod-btn') + '</div>';
  }
  /* H9 — прямая ссылка на каталог в режиме «Продукты и услуги» (переключатель H1): один экран, одна логика */
  reg('H9', {
    tab: 'H1',
    meta: Object.assign({}, h1def.meta, { title: 'H9 · Продукты и услуги' }),
    html(ctx) { D.st('H1').kind = 'pr'; return h1def.html(ctx); },
    mount: h1def.mount
  });

  /* «Предложить знакомство»: лист с причиной и подтверждением кнопкой; чата в приложении нет (D-33), заявка уходит человеку на рассмотрение */
  D.action('h9-ask', el => {
    const p = F.product(el.dataset.arg); if (!p) return;
    const r = prodPerson(p); if (!r.person) return;
    const L = { reasonMin: 10, reasonMax: 280, outPending: pendingMax() }, block = introBlock(r.person.id);
    D.openSheet('<div class="mkt-sheet"><div class="sheet-title">Заявка на знакомство</div>' +
      '<div class="mkt-sh-t">' + esc(r.person.name) + ' · ' + esc(r.company.name) + '</div>' +
      '<div class="mkt-sh-s">Продукт: «' + esc(p.name) + '». ' + esc(r.person.name.split(' ')[0]) + ' получит заявку и решит, принять её. После принятия откроются контакты, которые вы выберете. Чата в приложении нет.</div>' +
      (block ? '<div class="banner warn">' + icon('alert') + '<div class="cap">' + esc(block) + '</div></div>' : '') +
      '<div class="field mkt-sh-box"><label for="h9-msg">Почему хотите познакомиться <span class="cap">· обязательно, от ' + L.reasonMin + ' знаков</span></label>' +
      '<textarea class="textarea" id="h9-msg" maxlength="' + L.reasonMax + '" placeholder="Например: подойдёт ли «' + esc(p.name) + '» моей компании"' + (block ? ' disabled' : '') + '></textarea>' +
      '<div class="counter"><span id="h9-cnt">0 / ' + L.reasonMax + '</span></div></div>' +
      '<div class="cap mkt-sh-lim">Ожидают ответа: ' + PPL.pendingOut() + ' из ' + L.outPending + '. Заявка живёт до срока ответа.</div>' +
      '<button class="btn btn-primary btn-block" id="h9-send" data-act="h9-send" data-arg="' + p.id + '" disabled>Отправить заявку</button>' +
      '<button class="btn btn-ghost btn-block" data-act="sheet-close">Не сейчас</button></div>', {
      mount(w) {
        const ta = w.querySelector('#h9-msg'), c = w.querySelector('#h9-cnt'), b = w.querySelector('#h9-send');
        if (ta) ta.addEventListener('input', () => {
          if (c) c.textContent = ta.value.length + ' / ' + L.reasonMax;
          if (b) b.disabled = !!block || ta.value.trim().length < L.reasonMin;
        });
      }
    });
  });
  D.action('h9-send', el => {
    const p = F.product(el.dataset.arg); if (!p) return;
    const r = prodPerson(p); if (!r.person) return;
    const L = { reasonMin: 10, reasonMax: 280 }, ta = document.querySelector('#h9-msg'), text = (ta ? ta.value : '').trim();
    if (introBlock(r.person.id) || text.length < L.reasonMin) return;
    const sr = PPL.sendIntro(r.person.id, 'Продукт «' + p.name + '»: ' + text, 'card');
    if (!sr.ok) { D.toast(sr.reason || 'Не удалось отправить заявку'); return; }
    D.closeSheet();
    D.rerender();
    D.toast('Заявка на знакомство отправлена');
  });

  reg('H10', {
    tab: 'H1',
    meta: {
      title: 'H10 · Продукт участника',
      role: 'Участник',
      fr: ['FR-EXPO-11', 'FR-EXPO-14', 'FR-PROF-10'],
      ac: ['AC-EXPO-08', 'AC-EXPO-11'],
      what: [
        'Карточка продукта или услуги: название, вид, описание, задача каталога.',
        'Компания (F12) и человек-владелец (F2) ссылками; остальные продукты компании; ссылка на сайт (в демо не открывается).',
        'Кнопка «Предложить знакомство» (заявка на знакомство из раздела «Участники», лист с подтверждением); статус заявки совпадает с F3 и F5.'
      ],
      rules: [
        'Без заказов, отзывов, цен и точек на карте (D-37).',
        'Дисклеймер о сделках внизу карточки (FR-EXPO-14).',
        'Описание проходит автофильтр телефонов и внешних ссылок, кроме сайта компании (предложение, согласовать).'
      ],
      depends: ['D-37', 'D-38', 'D-39']
    },
    html(ctx) {
      if (ctx.param && !F.product(ctx.param)) return notFound('КипяТОЛК', 'Продукт не найден', 'Такого продукта или услуги нет: откройте его из каталога.', 'H1', 'К каталогу');
      const p = F.product(ctx.param || 'pr01');
      const r = prodPerson(p);
      if (r.own && ownHidden()) return notFound('КипяТОЛК', 'Продукт не найден', 'Ваши продукты скрыты настройками видимости: включите показ профиля или уровень компании в «Приватности» (L6).', 'H1', 'К каталогу');
      const others = (F.productsOf(r.company.id) || []).filter(o => o.id !== p.id);
      const acts = introAct(p, r, 'btn-block mkt-p-btn');
      const personRow = r.own
        ? '<div class="mkt-row"><div class="grow"><div class="r-title">' + esc(ME.name) + ' (вы)</div><div class="r-sub">владелец компании</div></div></div>'
        : (r.person ? '<button class="mkt-row" data-go="F2/' + r.person.id + '"><div class="grow"><div class="r-title">' + esc(r.person.name) + '</div><div class="r-sub">' + esc(r.person.role) + '</div></div>' + icon('chevR') + '</button>' : '');
      return '<div class="scr">' +
        D.head(Object.assign({ eyebrow: (p.kind === 'услуга' ? 'Услуга участника' : 'Продукт участника'), title: p.name.length > 30 ? '<span class="mkt-h-long">' + esc(p.name) + '</span>' : esc(p.name), sub: esc(r.company.name) }, backOpt('H1'))) +
        '<div class="mkt-body">' +
        '<div class="card mkt-p-card"><div class="mkt-meta">' + tag(p.kind) + ((p.tasks || []).length ? tag((p.tasks || []).map(taskNm).join(' · '), 'accent') : '') + '</div>' +
        '<div class="mkt-text">' + esc(p.short) + '</div>' +
        '<div class="mkt-site-row">' + icon('link') + '<span class="mkt-prod-site">' + esc(p.site) + '</span></div>' +
        '<button class="btn btn-ghost btn-sm mkt-site-btn" data-act="h10-site">Открыть сайт</button></div>' +
        (acts ? '<div class="mkt-acts">' + acts + '</div>' : '') +
        '<div class="card"><div class="mkt-card-h">Компания и человек</div><div class="mkt-rows">' +
        '<button class="mkt-row" data-go="F12/' + esc(r.company.id) + '"><div class="grow"><div class="r-title">' + esc(r.company.name) + '</div><div class="r-sub">' + esc(companyLine(r.company)) + '</div></div>' + icon('chevR') + '</button>' +
        personRow + '</div></div>' +
        (others.length ? '<div class="card"><div class="mkt-card-h">Ещё у компании</div><div class="mkt-rows">' +
          others.map(o => '<button class="mkt-row" data-go="H10/' + o.id + '"><div class="grow"><div class="r-title">' + esc(o.name) + '</div><div class="r-sub">' + esc(o.kind) + '</div></div>' + icon('chevR') + '</button>').join('') + '</div></div>' : '') +
        '<div class="mkt-disc">' + esc(DISCLAIMER) + '</div></div></div>';
    }
  });
  D.action('h10-site', () => D.toast('В демо сайты не открываются'));

  /* ================= H3 Мой список «Изучить» ================= */
  const savedOffers = () => { const s = D.st('H6'); return s.saved || (s.saved = {}); };

  reg('H3', {
    tab: 'H1',
    meta: {
      title: 'H3 · Изучить',
      role: 'Гость, участник',
      fr: ['FR-EXPO-04', 'FR-EXPO-05', 'FR-EXPO-09'],
      ac: ['AC-EXPO-03', 'AC-EXPO-07'],
      what: [
        'Список «Изучить» (единственное место «Мой список», открывается с экрана «Мой путь»): компании по порядку добавления, у каждой статус (хочу посетить, посетил, связаться), заметка, «+ Путь», «Убрать».',
        'Вкладка «Сохранено»: предложения, сохранённые в H6.',
        'Пустое состояние и переход в «Маршрут по стендам» (H4).'
      ],
      rules: [
        '«Изучить» из каталога (H1), карточки (H2) и схемы (H8) добавляет компанию сюда и в маршрут по стендам.',
        'Отметка посещения сканированием метки стенда (H7) ставит статус «посетил».',
        'Список синхронизируется между устройствами и работает без сети (AC-EXPO-03); в демо хранится на экране.',
        'Меток пакета и платного размещения нет: приоритет выражается только порядком в каталоге (D-70).'
      ],
      depends: ['D-37', 'FR-EXPO-07']
    },
    html(ctx) {
      const st = ctx.state, s = study();
      st.tab = st.tab || 'study';
      const list = s.list.filter(id => ex(id));
      const saved = F.OFFERS.filter(o => savedOffers()[o.id]);
      const items = list.map((id, i) => {
        const e = ex(id), cur = s.status[id] || STATUSES[0], g = planSt(e);
        return '<div class="card mkt-li"><div class="mkt-li-h"><span class="pill-count">' + (i + 1) + '</span>' +
          '<div class="grow"><button class="mkt-li-name" data-go="H2/' + id + '">' + esc(e.name) + '<span class="mkt-li-what"> · ' + esc(e.what) + '</span></button>' +
          '<div class="r-sub">' + esc(g[0] + ' · ' + g[1]) + ' · ' + esc(taskTags(e)) + '</div>' +
          '</div></div>' +
          '<div class="mkt-li-row"><button class="chip' + (cur === STATUSES[0] ? '' : ' on') + '" data-act="h3-status" data-arg="' + id + '" aria-label="Статус: ' + esc(cur) + '. Нажмите, чтобы сменить">' + esc(cur) + '</button>' +
          pathBtn('stand', id, { cls: 'btn-sm' }) + '</div>' +
          (s.notes[id] ? '<div class="cap">заметка: ' + esc(s.notes[id]) + '</div>' : '') +
          '<div class="mkt-li-acts"><button class="btn btn-ghost btn-sm" data-act="mk-note" data-arg="' + id + '">' + (s.notes[id] ? 'Изменить заметку' : 'Заметка') + '</button>' +
          '<button class="btn btn-ghost btn-sm btn-danger-text" data-act="mk-study" data-arg="' + id + '">Убрать</button></div></div>';
      }).join('');
      const savedRows = saved.map(o => {
        const xo = (F.OFFERS_EXT || {})[o.id] || {};
        return '<div class="mkt-row"><div class="grow"><div class="r-title">' + esc(o.from) + '</div><div class="r-sub">' + esc(o.text) + '</div>' +
          '<div class="r-sub">' + esc(o.until) + '</div></div>' +
          '<div class="mkt-li-side">' + (xo.go ? '<button class="btn btn-ghost btn-sm" data-go="' + xo.go + '">Открыть</button>' : '') +
          '<button class="btn btn-ghost btn-sm" data-act="h6-save" data-arg="' + o.id + '">Убрать</button></div></div>';
      }).join('');
      const empty = (t, txt, btn) => '<div class="empty topo-host">' + D.topo() + '<div class="e-title">' + t + '</div><div class="e-text">' + txt + '</div>' + (btn || '') + '</div>';
      return '<div class="scr">' +
        D.head(Object.assign({ eyebrow: 'Мой путь', title: 'Изучить', sub: 'Компании, которые вы хотите посмотреть', paren: paren('список попадает в маршрут по стендам') }, backOpt('B1'))) +
        '<div class="chip-rail mkt-rail">' +
        '<button class="chip' + (st.tab === 'study' ? ' on' : '') + '" data-act="h3-tab" data-arg="study">Изучить · ' + list.length + '</button>' +
        '<button class="chip' + (st.tab === 'saved' ? ' on' : '') + '" data-act="h3-tab" data-arg="saved">Сохранено · ' + saved.length + '</button></div>' +
        '<div class="mkt-body">' +
        (st.tab === 'study'
          ? (items || empty('Список пуст', 'Нажмите «Изучить» в карточке компании, и она появится здесь.', '<button class="btn btn-secondary mkt-empty-btn" data-go="H1">К каталогу</button>')) +
            (list.length ? '<button class="btn btn-primary btn-block" data-go="H4">' + icon('route') + 'Построить маршрут по стендам</button>' +
              '<button class="btn btn-secondary btn-block" data-go="H8">Показать на схеме стендов</button>' : '')
          : (savedRows ? '<div class="card mkt-prod-card"><div class="mkt-rows">' + savedRows + '</div></div>'
            : empty('Ничего не сохранено', 'Сохранённые предложения участникам появятся здесь.', '<button class="btn btn-secondary mkt-empty-btn" data-go="H6">К предложениям</button>'))) +
        '</div></div>';
    }
  });
  D.action('h3-tab', el => { D.st('H3').tab = el.dataset.arg; D.rerender(); });
  D.action('h3-status', el => {
    const s = study(), id = el.dataset.arg;
    const next = STATUSES[(STATUSES.indexOf(s.status[id] || STATUSES[0]) + 1) % STATUSES.length];
    s.status[id] = next;
    D.rerender();
    D.toast('Статус: ' + next);
  });

  /* ================= H4 Маршрут по стендам ================= */
  /* Порядок обхода — жадный по схеме от главного входа (AC-EXPO-04). Переход: 2 минуты и больше, по расстоянию на схеме;
     остановка на стенде — параметр демо (предложение, согласовать). */
  const VISIT_MIN = 5;
  const walkMin = d => Math.max(2, Math.round(d / 40));
  function buildRoute(ids) {
    const G = F.STAND_GEO, EN = F.EXPO_ENTRY;
    const left = ids.filter(id => G[id]);
    let cur = { cx: EN.cx, cy: EN.cy };
    const out = [];
    while (left.length) {
      let bi = 0, bd = Infinity;
      left.forEach((id, i) => { const d = Math.hypot(cur.cx - G[id].cx, cur.cy - G[id].cy); if (d < bd) { bd = d; bi = i; } });
      const id = left.splice(bi, 1)[0];
      out.push({ ex: id, n: out.length + 1, walk: walkMin(bd), geo: G[id] });
      cur = G[id];
    }
    return out;
  }
  function routeSVG(route) {
    const Z = F.EXPO_ZONES, A = F.EXPO_AREAS, EN = F.EXPO_ENTRY, G = F.STAND_GEO;
    let s = '<svg viewBox="0 0 330 ' + SVG_H + '" role="img" aria-label="Схема обхода стендов из списка «Изучить»">';
    Z.forEach(z => { s += '<rect class="mkt-zone" x="' + z.x + '" y="' + z.y + '" width="' + z.w + '" height="' + z.h + '" rx="12"/>' +
      '<text class="mkt-zone-t" x="' + (z.x + 10) + '" y="' + (z.y + 15) + '">' + esc(z.name.toUpperCase()) + '</text>'; });
    A.forEach(a => { s += '<rect class="mkt-area ' + a.id + '" x="' + a.x + '" y="' + a.y + '" width="' + a.w + '" height="' + a.h + '" rx="12"/>' +
      '<text class="mkt-area-t" x="' + (a.x + 12) + '" y="' + (a.y + 26) + '">' + esc(a.name.toUpperCase()) + '</text>'; });
    s += '<rect class="mkt-entry" x="' + EN.x + '" y="' + EN.y + '" width="' + EN.w + '" height="' + EN.h + '" rx="10"/>' +
      '<text class="mkt-entry-t" x="' + EN.cx + '" y="' + (EN.cy + 4) + '" text-anchor="middle">Главный вход</text>';
    const inRoute = {}; route.forEach(r => { inRoute[r.ex] = r.n; });
    F.EXHIBITORS.forEach(e => { const g = G[e.id]; if (!g) return;
      s += '<rect class="mkt-stand' + (inRoute[e.id] ? ' on' : ' faint') + '" x="' + g.x + '" y="' + g.y + '" width="' + g.w + '" height="' + g.h + '" rx="9"/>'; });
    let pts = EN.cx + ',' + (EN.y);
    route.forEach(r => { pts += ' ' + r.geo.cx + ',' + r.geo.cy; });
    if (route.length) s += '<polyline class="mkt-route-line" points="' + pts + '"/>';
    route.forEach(r => { s += '<circle class="mkt-route-dot" cx="' + r.geo.cx + '" cy="' + r.geo.cy + '" r="11"/>' +
      '<text class="mkt-route-n" x="' + r.geo.cx + '" y="' + r.geo.cy + '">' + r.n + '</text>'; });
    return s + '</svg>';
  }

  reg('H4', {
    tab: 'H1',
    meta: {
      title: 'H4 · Маршрут по стендам',
      role: 'Гость, участник',
      fr: ['FR-EXPO-05', 'FR-MAP-04'],
      ac: ['AC-EXPO-04'],
      what: [
        'Маршрут по стендам из списка «Изучить»: схема с номерами точек, порядок обхода списком, время перехода между стендами и общее время.',
        'Старт у главного входа Экспо; при изменении списка маршрут перестраивается.',
        'Пустое состояние, переходы в карточку решения (H2), на схему стендов (H8) и на карту.'
      ],
      rules: [
        'Порядок — жадный обход по схеме от главного входа (последовательность не длиннее жадного, AC-EXPO-04).',
        'Время перехода считается по расстоянию на схеме, от двух минут; на стенд заложено ' + VISIT_MIN + ' минут (параметр демо, согласовать).',
        'События КипяТОЛК экспонентов из списка «Изучить» подсвечены в расписании КипяТОЛК (FR-EXPO-05): метка «в вашем списке «Изучить»».'
      ],
      depends: ['план Экспо', 'список «Изучить» (H3)']
    },
    html() {
      const route = buildRoute(study().list);
      const n = route.length;
      const total = route.reduce((a, r) => a + r.walk + VISIT_MIN, 0);
      const steps = route.map(r => {
        const e = ex(r.ex), g = planSt(e);
        return '<button class="prog-item mkt-step" data-go="H2/' + r.ex + '"><div class="pi-time">' + r.n + '</div><div class="pi-body">' +
          '<div class="pi-title">' + esc(e.name) + '</div><div class="pi-sub">' + esc(e.what) + '</div>' +
          '<div class="pi-sub">' + esc(g[0] + ' · ' + g[1]) + ' · ' + (r.n === 1 ? 'от входа' : 'переход') + ' ' + r.walk + ' ' + D.plural(r.walk, ['минута', 'минуты', 'минут']) + '</div></div>' +
          icon('chevR') + '</button>';
      }).join('');
      return '<div class="scr">' +
        D.head(Object.assign({ eyebrow: esc(NOW.dateLong), title: 'Маршрут по стендам',
          sub: n ? n + ' ' + D.plural(n, ['стенд', 'стенда', 'стендов']) + ' · около ' + total + ' мин' : 'Список «Изучить» пока пуст',
          paren: paren('время обхода с переходами между зонами') }, backOpt('H3'))) +
        '<div class="mkt-body">' +
        (n
          ? '<div class="mkt-expo">' + routeSVG(route) + '</div>' +
            '<div class="card mkt-prod-card">' + secTitle('Порядок обхода').replace('class="sec-title"', 'class="sec-title mkt-st-t"') + steps + '</div>' +
            '<div class="banner">' + icon('clock') + '<div class="cap">Старт: главный вход Экспо. На каждый стенд заложено ' + VISIT_MIN + ' минут, переходы считаются по схеме.</div></div>' +
            '<div class="mkt-btn-row"><button class="btn btn-secondary" data-go="H8">Схема стендов</button><button class="btn btn-secondary" data-go="E3/congress">На карте</button></div>'
          : '<div class="empty topo-host">' + D.topo() + '<div class="e-title">Маршрута пока нет</div><div class="e-text">Добавьте решения в «Изучить», и обход построится сам.</div>' +
            '<button class="btn btn-primary mkt-empty-btn" data-go="H1">К решениям</button></div>') +
        '</div></div>';
    }
  });

  /* ================= H5 Воркшопы и круглые столы: переход в «Программу» (волна 3, пакет C1) =================
     Записи в каталоге КипяТОЛК нет (D-67, замечание Миши): расписание, места и кнопка «Записаться» живут в «Программе» (карточка сессии C3).
     Экран остался переходом: зоны КипяТОЛК открывают «Программу» с фильтром зала и зоны, воркшопы компаний ведут в карточки сессий. */
  const ZONE_HINT = { rt: 'Круглые столы и экспертные разговоры', mentor: 'Менторские встречи', meetups: 'Митапы и знакомства', workshop: 'Воркшопы компаний' };
  const dayLabel = d => { const x = (F.DAYS || []).find(y => y.id === d); return x ? d + ' · ' + x.week : d; };
  const zoneName = id => { const z = ((F.DICT || {}).ZONES_KT || []).find(y => y.id === id); return z ? z.name : ''; };
  const sessionPlace = s => { const h = F.hall ? F.hall(s.hall) : null; return [h ? h.name : '', zoneName(s.zone)].filter(Boolean).join(' · '); };
  const companyWorkshops = id => (F.SESSIONS || []).filter(s => s.exhibitor && (!id || s.exhibitor === id))
    .sort((a, b) => (a.day + a.time).localeCompare(b.day + b.time) || (a.id < b.id ? -1 : 1));
  const wkRow = s => '<button class="kt-wk" data-go="C3/' + s.id + '"><span class="grow"><span class="kt-wk-t">' + esc(s.title) + '</span>' +
    '<span class="kt-wk-s">' + esc(s.day + ' · ' + s.time + ' · ' + sessionPlace(s)) + '</span></span>' + icon('chevR') + '</button>';

  reg('H5', {
    tab: 'H1',
    meta: {
      title: 'H5 · Воркшопы и круглые столы',
      role: 'Гость, участник',
      fr: ['RW-KT-01', 'RW-KT-03'],
      ac: ['AC-EXPO-07'],
      what: [
        'Переход из каталога КипяТОЛК: четыре зоны малых форматов и митапов, воркшопы компаний по дням.',
        'Зона открывает «Программу» с фильтром зала и зоны; воркшоп открывает карточку сессии, где есть «Записаться».'
      ],
      rules: [
        'Записи на воркшопы и круглые столы в каталоге нет: одна запись живёт в «Программе» (карточка сессии, лист ожидания, «Мой путь»).',
        'Числа мест участнику не показываются (D-67); КипяТОЛК — площадка без сцены.'
      ],
      depends: ['D-67', 'RW-KT-01…03']
    },
    html() {
      const zones = (F.DICT.ZONES_KT || []).map(z => '<button class="mkt-row" data-act="kt-zone" data-arg="' + z.id + '"><div class="grow"><div class="r-title">' + esc(z.name) + '</div>' +
        '<div class="r-sub">' + esc(ZONE_HINT[z.id] || '') + '</div></div>' + icon('chevR') + '</button>').join('');
      const byDay = {};
      companyWorkshops().forEach(s => { (byDay[s.day] = byDay[s.day] || []).push(s); });
      const days = Object.keys(byDay).sort().map(d => '<div class="mkt-sec">' + secTitle(esc(dayLabel(d))) + '</div>' +
        '<div class="card"><div class="mkt-rows">' + byDay[d].map(wkRow).join('') + '</div></div>').join('');
      return '<div class="scr">' +
        D.head(Object.assign({ eyebrow: 'КипяТОЛК', title: 'Воркшопы и столы', sub: 'Расписание и запись — в «Программе»' }, backOpt('H1'))) +
        '<div class="mkt-body">' +
        '<div class="banner info">' + icon('info') + '<div class="cap">КипяТОЛК — площадка без сцены: четыре зоны малых форматов и митапов. Записаться можно в карточке сессии в «Программе».</div></div>' +
        '<div class="mkt-sec">' + secTitle('Зоны') + '</div><div class="card"><div class="mkt-rows">' + zones + '</div></div>' + days +
        '</div></div>';
    }
  });
  /* зона КипяТОЛК → «Программа» с фильтром зала и зоны (общее состояние фильтра программы D.st('_prog').f) */
  D.action('kt-zone', el => {
    const z = el.dataset.arg;
    D.st('_prog').f = { day: 'all', halls: ['congress'], zones: z ? [z] : [] };
    location.hash = '#/C1';
  });

  /* ================= H6 Предложения ================= */
  reg('H6', {
    tab: 'H1',
    meta: {
      title: 'H6 · Предложения',
      role: 'Гость, участник',
      fr: ['FR-PART-03', 'FR-EXPO-02'],
      ac: ['AC-PART-03'],
      what: [
        'Лента предложений участникам на сегодня: от партнёров, экспонентов, участников и организатора; у каждого вид, срок и переход к источнику.',
        '«Сохранить» кладёт предложение в «Мой список», вкладка «Сохранено» (H3).'
      ],
      rules: [
        'Предложения экспонентов и партнёров публикуются после модерации; просроченные скрываются.',
        'Частота: не больше одной рассылки в час на человека, кроме срочных.',
        'Спецпредложение у экспонента желательное, не обязательное условие (D-40).'
      ],
      depends: ['D-40', 'FR-PART-06', 'модерация предложений']
    },
    html() {
      const kindTag = { 'партнёр': 'accent', 'экспонент': '', 'участник': '', 'организатор': 'tariff' };
      const rows = F.OFFERS.map(o => {
        const xo = (F.OFFERS_EXT || {})[o.id] || {};
        const isSaved = !!savedOffers()[o.id];
        const name = xo.go ? '<button class="mkt-off-from" data-go="' + xo.go + '">' + esc(o.from) + '</button>' : '<span class="mkt-off-from">' + esc(o.from) + '</span>';
        return '<div class="feed-item"><span class="feed-kind"></span><div class="grow">' +
          '<div class="mkt-off-head">' + name + tag(o.kind, kindTag[o.kind] || '') + (xo.type ? tag(xo.type) : '') + '</div>' +
          '<div class="feed-text">' + esc(o.text) + '</div><div class="feed-time">' + esc(o.until) + '</div>' +
          '<div class="mkt-off-acts">' + (xo.go ? '<button class="mkt-lk" data-go="' + xo.go + '">' + esc(xo.label || 'Открыть') + icon('chevR') + '</button>' : '') +
          '<button class="mkt-lk" data-act="h6-save" data-arg="' + o.id + '">' + (isSaved ? icon('check') + 'Сохранено' : 'Сохранить') + '</button></div></div></div>';
      }).join('');
      return '<div class="scr">' +
        D.head(Object.assign({ eyebrow: 'КипяТОЛК', title: 'Предложения', sub: 'Предложения участникам на сегодня', paren: paren('публикуются после модерации') }, backOpt('H1'))) +
        '<div class="mkt-body"><div class="card mkt-prod-card"><div class="list">' + rows + '</div></div>' +
        '<button class="btn btn-secondary btn-block" data-go="H3">Сохранённые: Мой список</button></div></div>';
    }
  });
  D.action('h6-save', el => {
    const m = savedOffers(), id = el.dataset.arg;
    let msg;
    if (m[id]) { delete m[id]; msg = 'Убрано из сохранённых'; } else { m[id] = true; msg = 'Предложение сохранено'; }
    D.rerender();
    D.toast(msg);
  });

  /* ================= H7 Отметка стенда ================= */
  reg('H7', {
    tab: 'H1',
    meta: {
      title: 'H7 · Отметка стенда',
      role: 'Гость, участник',
      fr: ['FR-EXPO-07'],
      ac: ['AC-EXPO-05'],
      what: [
        'Сканирование QR-метки стенда: в демо камера — заглушка, отметку ставит кнопка «Отметить стенд».',
        'Результат: стенд, экспонент, время визита; статус в «Изучить» становится «посетил».',
        'Действия после визита: «Предложить встречу» (G3), «Заметка», «Изучить».'
      ],
      rules: [
        'Метка идентифицирует стенд и не даёт прав (FR-EXPO-07).',
        'Отметка создаётся один раз за 30 минут (AC-EXPO-05); повторное нажатие сообщает об этом.',
        'Визит попадает в «Мои итоги» и в воронку экспонента.'
      ],
      depends: ['метки стендов', 'D-47']
    },
    html(ctx) {
      const st = ctx.state;
      if (ctx.param && !ex(ctx.param)) return notFound('КипяТОЛК', 'Стенд не найден', 'Такого стенда нет на схеме: откройте его из каталога.', 'H8', 'К схеме стендов');
      const id = ctx.param || F.STAND_CHECK.ex;
      const e = ex(id), g = planSt(e), x = ext(id);
      const seen = (st.seen || (st.seen = {}))[id];
      return '<div class="scr">' +
        D.head(Object.assign({ eyebrow: 'Стенд · ' + esc(g[0]), title: 'Стенд ' + esc(g[1]), sub: esc(e.name), paren: paren('метка привязана к стенду') }, backOpt('H2/' + id))) +
        '<div class="mkt-body">' +
        '<div class="scan-stage"><div class="scan-frame"><i class="c"></i></div><div class="scan-hint">Наведите камеру на метку стенда ' + esc(g[1]) + '</div></div>' +
        (seen
          ? '<div class="scan-result scan-ok"><div class="card-row">' + icon('check') + '<div><div class="r-title">Визит отмечен · ' + esc(seen) + '</div>' +
            '<div class="r-sub">' + esc(e.name) + ' · стенд ' + esc(g[1]) + '. Повторная отметка возможна через 30 минут.</div></div></div></div>'
          : '<button class="btn btn-primary btn-block" data-act="h7-scan" data-arg="' + id + '">' + icon('scan') + 'Отметить стенд</button>') +
        '<div class="mkt-acts2">' +
        (x.accepts ? '<button class="btn ' + (seen ? 'btn-primary' : 'btn-secondary') + '" data-go="G3/' + id + '">Предложить встречу</button>' : '<button class="btn btn-secondary" data-go="H2/' + id + '">Карточка</button>') +
        '<button class="btn btn-secondary" data-act="mk-note" data-arg="' + id + '">Заметка</button></div>' +
        studyBtn(id, 'btn-block') + '</div></div>';
    }
  });
  D.action('h7-scan', el => {
    const st = D.st('H7'), id = el.dataset.arg;
    st.seen = st.seen || {};
    if (st.seen[id]) { D.toast('Визит уже отмечен'); return; }
    st.seen[id] = NOW.time;
    if (inStudy(id)) study().status[id] = 'посетил';
    D.rerender();
    D.toast('Визит отмечен');
  });
})();
