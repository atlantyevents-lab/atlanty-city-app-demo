/* Блок F — участники. Этап S5 (демо v3): F1…F12.
   Данные: window.FIX.PPL (data/fx_people.js): люди, компании, продукты, встречи, умная строка (PPL.parseAsk / PPL.runAsk),
   изменяемое состояние сеанса PPL.store. Стили: css/people.css (префикс ppl-).
   Общие помощники блоков F и G выставлены как window.PPLUI (G.js подключается после F.js). */
(function () {
  'use strict';
  const D = window.Demo, F = window.FIX, P = F.PPL, S = P.store;
  const { esc, icon, paren, tag, tariffTag, avatar } = D;
  const plural = D.plural;

  /* ================= общие помощники ================= */

  const person = id => F.person(id);
  /* причина показа живьём из профиля (PS.whyText): запрос и цели читаются текущие, у «Просто знакомиться» запросная причина скрыта */
  const whyText = w => (F.PS && F.PS.whyText) ? F.PS.whyText(w) : (w ? (w.text || '') : '');
  /* параметр маршрута текущего экрана (в mount он не передаётся) */
  function routeParam() { const m = location.hash.match(/^#\/[A-Z]\d+\/([A-Za-z0-9_-]+)/); return m ? m[1] : ''; }

  /* «Назад» идёт по истории оболочки (data-act="nav-back"), а не по собственному стеку: так F2 → H10 → назад → назад
     не зацикливается. Пока внутри приложения ещё не было переходов (прямое открытие экрана), вместо истории
     ставится запасной экран. История браузера читается через Navigation API (в браузерах без него — запасной экран). */
  const NAV = window.navigation || null;
  /* записи истории, которые открывались в этом сеансе страницы: только для них работает nav-back оболочки
     (история браузера ограничена по длине, поэтому номер записи для этого не годится) */
  const SEEN = new Set();
  function markEntry() { try { SEEN.add(NAV.currentEntry.key); } catch (err) { /* без Navigation API */ } }
  if (NAV && NAV.currentEntry) { markEntry(); NAV.addEventListener('currententrychange', markEntry); }
  function prevEntry() {
    try {
      if (NAV && NAV.currentEntry && NAV.currentEntry.index > 0) { return NAV.entries()[NAV.currentEntry.index - 1] || null; }
    } catch (err) { /* без истории */ }
    return null;
  }
  function prevHash() {
    const e = prevEntry();
    try {
      const h = e && e.url ? new URL(e.url).hash : '';
      return /^#\/[A-Z]\d+/.test(h) && h.indexOf('#/A') !== 0 ? h : '';
    } catch (err) { return ''; }
  }
  function backOf(fallback) {
    const e = prevEntry();
    return e && SEEN.has(e.key) && prevHash() ? { backHist: true } : { back: fallback };
  }
  /* источник заявки по экрану, с которого человек пришёл (ссылки других разделов приходят без суффикса источника) */
  function inferSrc() {
    const prev = prevHash();
    if (!prev) { return 'card'; }
    if (/^#\/(F11|G2|G3)/.test(prev)) { return null; }
    if (/^#\/R\d/.test(prev)) { return 'feed'; }
    if (/^#\/F10/.test(prev)) { return 'ask'; }
    if (/^#\/F6/.test(prev)) { return 'coffee'; }
    if (/^#\/G11/.test(prev)) { return 'alt'; }
    if (/^#\/G10/.test(prev)) { return 'hb'; }
    if (/^#\/J\d/.test(prev)) { return 'scan'; }
    if (/^#\/[BN]\d/.test(prev)) { return 'ai'; }
    return 'card';
  }
  /* данные кабинета (S7): значение поля, уровень видимости и согласия; без FIX.PS работают значения ME */
  const myVal = id => (F.PS && F.PS.display) ? F.PS.display(id) : (F.ME[id] || null);
  const myVis = id => (F.PS && F.PS.vis) ? F.PS.vis(id) : ((F.ME.visibility || {})[id] || 'only_me');
  const myConsent = id => (F.PS && F.PS.consents) ? !!F.PS.consents[id] : true;
  const dayId = day => 'd' + String(day).replace('.', '');          /* '27.02' → 'd2702' (маршрут B4) */
  const VIS = {};
  F.TAXO.VISIBILITY.forEach(v => { VIS[v.id] = v.label; });
  const PEOPLE_FORMS = ['человек', 'человека', 'человек'];
  const SRC = { card: 'карточка человека', feed: 'интро или лента', ask: 'подборка по запросу', coffee: 'Предметный кофе', alt: 'альтернатива Секретаря', ai: 'ИИ-подбор', scan: 'скан на стенде', hb: 'Hosted Buyer' };
  const MST = { pending: 'ждёт ответа', confirmed: 'подтверждена', held: 'состоялась', cancelled: 'отменена' };
  const MST_CLS = { pending: 'wait', confirmed: 'ok', held: '', cancelled: 'off' };
  /* подпись состояния встречи: отозванная заявка называется «отозвана», не «отменена» */
  const mstOf = m => (m.status === 'cancelled' && m.withdrawn) ? 'отозвана' : MST[m.status];
  /* что увидит адресат заявки: причина и только те поля, которые ваши настройки видимости открывают всем (D-47) */
  function sees() {
    const goal = myVis('goalsYear') === 'all' ? ((F.PS && F.PS.goalTitle && F.PS.main) ? F.PS.goalTitle(F.PS.main) : '') : '';
    const use = myVis('givePhrase') === 'all' ? (myVal('givePhrase') || '') : '';
    const parts = ['причину'];
    if (goal) { parts.push('вашу цель «' + goal + '»'); }
    if (use) { parts.push('пользу: ' + use); }
    const text = parts.length > 1 ? parts.slice(0, -1).join(', ') + ' и ' + parts[parts.length - 1] : parts[0];
    const note = !goal && !use ? 'Цель и польза скрыты вашими настройками видимости, адресат их не увидит.'
      : !goal ? 'Цель скрыта вашими настройками видимости, адресат её не увидит.'
      : !use ? 'Польза скрыта вашими настройками видимости, адресат её не увидит.' : '';
    return { goal: goal, use: use, text: text, note: note, paren: 'адресат увидит ' + (goal || use ? 'причину' + (goal ? ', цель' : '') + (use ? ' и пользу' : '') : 'только причину') };
  }
  const dateOf = d => P.dayDate(d);
  const when = (d, t) => P.dayTime(d, t);

  /* кнопка «+ Путь» по общему контракту: «В пути» (переход в таймлайн дня) либо «+ Путь» */
  function pathBtn(type, ref, o) {
    o = o || {};
    const cls = o.cls || 'btn-secondary btn-sm';
    const it = F.pathFind(type, ref);
    if (it) {
      return '<button class="btn ' + cls + ' on" data-go="B4/' + dayId(it.day) + '" aria-label="В пути, открыть таймлайн дня">' + icon('check') + 'В пути</button>';
    }
    return '<button class="btn ' + cls + '" data-act="path-add" data-type="' + type + '" data-ref="' + esc(ref) + '"' +
      (o.day ? ' data-day="' + esc(o.day) + '"' : '') + (o.time ? ' data-time="' + esc(o.time) + '"' : '') + '>+ Путь</button>';
  }
  function pathBtnPerson(p, o) {
    o = Object.assign({}, o || {});
    if (!o.time) {
      const s = P.suggest(p.id);
      if (s) { o.day = s.day; o.time = s.label; }
    }
    return pathBtn(p.hb ? 'buyer' : 'person', p.id, o);
  }

  /* встреча с человеком (ожидает или подтверждена): compat-вид из FIX.S4.meet (заявки и встречи)
     через P.liveWith — { id ('rq-'|'mt-'), day, start, dur, place, status: pending|confirmed|held, who } */
  function meetOf(pid) {
    if (P.liveWith) { const x = P.liveWith(pid); if (x) { return x; } }
    for (let i = 0; i < S.meets.length; i++) {
      const m = S.meets[i];
      if (m.who && m.who.type === 'person' && m.who.id === pid && (m.status === 'pending' || m.status === 'confirmed')) { return m; }
    }
    return null;
  }
  function meetWho(m) {
    const w = m.who || {};
    if (w.type === 'person') {
      const p = person(w.id);
      return { name: p ? p.name : w.id, av: p ? p.name : w.id, sub: p ? p.role + ' · ' + p.company : '', go: 'F2/' + w.id };
    }
    if (w.type === 'exhibitor') {
      const ex = F.exhibitor(w.id);
      return { name: (ex ? ex.name : w.id) + (w.rep ? ' · ' + w.rep : ''), av: ex ? ex.name : w.id, sub: ex ? 'стенд ' + ex.stand : '', go: 'H2/' + w.id };
    }
    if (w.type === 'speaker') {
      const sp = F.SPEAKERS[w.key];
      return { name: sp ? sp.name : w.key, av: sp ? sp.name : w.key, sub: sp ? sp.role + ' · ' + sp.company : '', go: 'C5/' + w.key };
    }
    return { name: '', sub: '', go: '' };
  }
  function newMeetId() { return 'mt' + (S.seq++); }

  /* окно, подходящее по времени для подтверждённой картины «11:30–12:00» */
  const range = (start, dur) => start + '–' + P.endOf(start, dur || 30);

  /* лист подтверждения (Q-27): всё, что пишет другому человеку или создаёт запись, идёт через него */
  function confirmSheet(o) {
    D.openSheet('<div class="sheet-title">' + esc(o.title) + '</div>' + (o.body || '') +
      '<div class="ppl-sheet-actions"><button class="btn ' + (o.danger ? 'btn-secondary' : 'btn-primary') + ' btn-block" data-act="' + esc(o.act) + '" data-arg="' + esc(o.arg == null ? '' : o.arg) + '"' + (o.disabled ? ' disabled' : '') + '>' + esc(o.ok) + '</button>' +
      '<button class="btn btn-ghost btn-block" data-act="sheet-close">' + esc(o.cancel || 'Отмена') + '</button></div>');
  }
  const sumRow = (k, v) => '<div><span class="k">' + esc(k) + '</span><span class="v">' + esc(v) + '</span></div>';

  /* ряд чипов под сегментами: Заявки (N) · Моя визитка · Мои контакты · Партнёры */
  function linksRail() {
    const n = P.inboxNew();
    return '<div class="chip-rail ppl-links">' +
      '<button class="chip" data-go="F4">Заявки <span class="n">(' + n + ')</span></button>' +
      '<button class="chip" data-go="F7">Моя визитка</button>' +
      '<button class="chip" data-go="F8">Мои контакты</button>' +
      '<button class="chip" data-go="K1">Партнёры</button></div>';
  }
  const SEG = [['F1', 'Участники'], ['F9', 'Спикеры'], ['G1', 'Встречи']];

  const meetGo = (pid, src) => 'F11/' + pid + (src ? '_' + src : '');
  function meetBtn(p, src, cls) {
    const m = meetOf(p.id);
    if (m) { return '<button class="btn btn-secondary btn-sm" data-go="G4/' + m.id + '">Встреча: ' + esc(MST[m.status]) + '</button>'; }
    return '<button class="btn ' + (cls || 'btn-secondary btn-sm') + '" data-go="' + meetGo(p.id, src) + '">Хочу встретиться</button>';
  }

  /* компактная строка человека: аватар, имя и тариф, должность · компания, причина показа одной строкой,
     одна главная кнопка и «+ Путь» рядом (контурные: заливка оранжевым только у главной кнопки экрана) */
  function personRow(p, o) {
    o = o || {};
    const e = P.ext(p.id);
    const why = o.why != null ? o.why : (e.why ? whyText(e.why) : '');
    const line = o.hit ? '<span class="ppl-hit">' + esc(o.hit) + '</span>' : (why ? '<span class="ppl-why">' + paren(why) + '</span>' : '');
    return '<div class="ppl-row">' +
      '<button class="ppl-main" data-go="F2/' + p.id + '">' + avatar(p.name, 'sm') +
      '<span class="ppl-t"><span class="ppl-name"><span class="nm">' + esc(p.name) + '</span>' + tariffTag(p.tariff) + (p.hb ? '<span class="ppl-hb">Hosted Buyer</span>' : '') + '</span>' +
      '<span class="ppl-role" title="' + esc(p.role + ' · ' + p.company) + '">' + esc(p.role) + ' · ' + esc(p.company) + '</span></span>' +
      '<span class="ppl-chev">' + icon('chevR') + '</span>' + line + '</button>' +
      '<div class="ppl-acts">' + (o.acts != null ? o.acts : meetBtn(p, o.src) + pathBtnPerson(p, { cls: 'ppl-quiet btn-sm' })) + '</div></div>';
  }

  /* ================= умная строка ================= */

  function smartBar(value) {
    return '<div class="ppl-smart">' + icon('spark') +
      '<textarea id="ppl-ask" rows="1" maxlength="200" placeholder="Кого ищете? Опишите фразой" enterkeyhint="search" autocomplete="off" aria-label="Умная строка: запрос обычной фразой">' + esc(value || '') + '</textarea>' +
      '<button class="ppl-go" data-act="ask-go" aria-label="Найти">' + icon('search') + '</button></div>';
  }
  function askExamples() {
    return '<div class="ppl-exs"><div class="ppl-note" style="padding:0 4px">Например:</div>' + P.ASK_EXAMPLES.map((q, i) =>
      '<button class="ppl-ex" data-act="ask-ex" data-arg="' + i + '">' + icon('chevR') + '<span class="ppl-ex-q">«' + esc(q) + '»</span></button>').join('') + '</div>';
  }
  /* поле растёт по тексту до трёх строк, длинная фраза запроса видна целиком */
  function autosize(ta, max) {
    ta.style.height = 'auto';
    ta.style.height = Math.min(ta.scrollHeight, max || 150) + 'px';
    ta.style.overflowY = ta.scrollHeight > (max || 150) ? 'auto' : 'hidden';
  }
  function bindAsk(host) {
    const inp = host.querySelector('#ppl-ask');
    if (!inp) { return; }
    autosize(inp, 84);
    inp.addEventListener('input', () => autosize(inp, 84));
    inp.addEventListener('keydown', ev => { if (ev.key === 'Enter' && !ev.shiftKey) { ev.preventDefault(); runAskPhrase(inp.value); } });
  }
  function runAskPhrase(phrase) {
    phrase = String(phrase || '').trim();
    if (!phrase) { D.toast('Введите запрос обычной фразой'); return; }
    S.ask = { phrase: phrase, chips: P.parseAsk(phrase).chips };
    const st = D.st('F10');
    st.off = {}; st.noai = false;
    if (/^#\/F10/.test(location.hash)) { D.rerender(); } else { location.hash = '#/F10'; }
  }
  D.action('ask-go', () => { const i = document.getElementById('ppl-ask'); runAskPhrase(i ? i.value : ''); });
  D.action('ask-ex', el => runAskPhrase(P.ASK_EXAMPLES[parseInt(el.dataset.arg, 10)]));

  /* ================= F1 «Участники» ================= */

  /* цели для фильтра: только те, которые люди сами открыли всем участникам (D-47) */
  function goalSet() {
    const out = [];
    F.PEOPLE.forEach(p => { const g = P.goalOf(p.id); if (g && out.indexOf(g) < 0) { out.push(g); } });
    return out;
  }

  function f1Filtered(st) {
    return P.filterPeople({ q: st.q || '', tariff: st.tariff || '', industry: st.industry || '', goal: st.goal || '' });
  }
  function f1Count(key, val) {
    const o = { q: '', tariff: '', industry: '', goal: '' };
    const st = D.st('F1');
    ['tariff', 'industry', 'goal'].forEach(k => { o[k] = st[k] || ''; });
    o.q = st.q || '';
    o[key] = val;
    return P.filterPeople(o).length;
  }
  function f1ListHTML(st) {
    const res0 = f1Filtered(st), lim = st.limit || 8;
    const cf = D.circle ? D.circle.filter(res0.map(r => r.p.id)) : null;
    const res = cf && cf.effective ? res0.filter(r => cf.ids.indexOf(r.p.id) >= 0) : res0;
    const has = st.q || st.tariff || st.industry || st.goal;
    let h = (D.circle ? D.circle.bar() : '') + (cf && cf.thin ? D.circle.thin() : '') + '<div class="ppl-count"><span>Найдено: ' + res.length + ' ' + plural(res.length, PEOPLE_FORMS) + '</span>' +
      (has ? '<button data-act="f1-reset">Сбросить</button>' : '') + '</div>';
    if (!res.length) {
      h += '<div class="card ppl-empty"><div class="e-title">Никого не нашли</div>' +
        '<div class="e-text">Снимите часть фильтров или опишите запрос обычной фразой в умной строке.</div>' +
        '<button class="btn btn-secondary btn-sm" data-act="f1-reset">Сбросить фильтры</button></div>';
      return h;
    }
    h += '<div class="ppl-box"><div class="ppl-list">' + res.slice(0, lim).map(r => {
      const hit = r.hits && r.hits.filter(x => x.kind !== 'name').map(x => P.hitLabel(x)).filter(Boolean)[0];
      return personRow(r.p, { hit: hit || '' });
    }).join('') + '</div></div>';
    if (res.length > lim) { h += '<button class="btn btn-secondary btn-block" data-act="f1-more">Показать ещё</button>'; }
    return h;
  }
  function f1CoffeeBlock() {
    if (S.hideCoffee) {
      return '<div class="ppl-box pad"><div class="ppl-note">Блок «Предметный кофе» скрыт. Подбор продолжает работать автоматически, подборка дня доступна по ссылке из меню.</div>' +
        '<button class="btn btn-secondary btn-sm" data-act="coffee-show">Показать блок</button></div>';
    }
    const rows = P.COFFEE_PICKS.slice(0, 3).map(id => {
      const p = person(id), e = P.ext(id);
      return '<button class="ppl-cof-row" data-go="F2/' + id + '">' + avatar(p.name, 'sm') +
        '<span class="grow"><span class="ppl-name">' + esc(p.name) + '</span><span class="ppl-role">' + esc(p.company) + '</span>' +
        '<span class="ppl-why">' + paren(e.why ? whyText(e.why) : '') + '</span></span>' + icon('chevR') + '</button>';
    }).join('');
    return '<div class="ppl-box">' + rows +
      '<div class="ppl-cof-foot"><div class="ppl-note">Подборка дня: ' + P.COFFEE_PICKS.length + ' ' + plural(P.COFFEE_PICKS.length, PEOPLE_FORMS) + ', у каждого есть причина показа. Подбор выполняется автоматически.</div>' +
      '<button class="btn btn-ghost btn-sm" data-act="coffee-hide">Скрыть блок</button></div></div>';
  }

  D.register('F1', {
    tab: 'F1',
    meta: {
      title: 'F1 · Участники',
      role: 'Гость, участник',
      fr: ['FR-PPL-01', 'FR-PPL-09', 'FR-PPL-11', 'FR-PPL-12', 'FR-SRCH-03', 'FR-SRCH-04', 'FR-SRCH-06'],
      ac: ['AC-PPL-05', 'AC-PPL-07', 'AC-SRCH-03', 'AC-SRCH-04'],
      what: [
        'Корень вкладки «Участники»: сегменты «Участники», «Спикеры», «Встречи»; ряд ссылок «Заявки (N)», «Моя визитка», «Мои контакты», «Партнёры».',
        'Умная строка: запрос обычной фразой («подборка предпринимателей стройки», «оборот миллиард плюс», «выходят на международный рынок») ведёт в подборку по запросу F10; под строкой три примера.',
        'Блок «Предметный кофе»: подборка дня, первые три человека с причиной, «Все» ведёт в F6; блок можно скрыть.',
        'Список людей: причина показа, компания и продукт тегами, «+ Путь» и «Хочу встретиться»; поиск по имени, компании, продукту, услуге, хобби; фильтры по тарифу, отрасли и цели; «Показать ещё».'
      ],
      rules: [
        'Список виден всем тарифам (D-07); тариф показан нейтральным тегом, оценок людей и числового совпадения нет (FR-PPL-12).',
        'Поиск не находит поля, закрытые от смотрящего (хобби и польза по уровню видимости D-47).',
        'Скрытие блока «Предметный кофе» не отключает подбор (D-46).',
        'Фильтры комбинируются, счётчик «Найдено» совпадает с выдачей.'
      ],
      depends: ['D-36', 'D-37', 'D-38', 'D-46', 'D-47', 'D-50', 'D-52']
    },
    html(ctx) {
      const st = ctx.state;
      st.q = st.q || '';
      const chip = (key, label) => {
        const val = st[key];
        return '<button class="chip' + (val ? ' on' : '') + '" data-act="f1-open" data-arg="' + key + '">' + esc(val ? label + ': ' + val : label) + icon('chevD') + '</button>';
      };
      return '<div class="scr">' +
        D.head({ eyebrow: esc(F.NOW.dateLong), title: 'Участники', sub: 'Люди, компании, продукты и услуги', paren: paren('подбор выполняется автоматически') }) +
        D.segbar(SEG, 'F1') + linksRail() +
        '<div class="ppl-body">' +
        (!myConsent('profile') ? '<div class="banner warn">' + icon('alert') + '<div class="cap"><b>Ваш профиль скрыт из каталога.</b> Участники вас не найдут. <button class="ppl-inline" data-go="L6">Включить в «Приватности»</button></div></div>' : '') +
        '<div class="ppl-field"><div class="as-row">' + smartBar('') + (D.assistBtn ? D.assistBtn() : '') + '</div>' + askExamples() + '</div>' +
        '<div class="ppl-sec">Предметный кофе<button class="more" data-go="F6">Все</button></div>' + f1CoffeeBlock() +
        freeNowBlock() + (F.GATHER ? F.GATHER.button('') : '') +
        '<div class="ppl-sec">Все участники</div>' +
        '<div class="ppl-search">' + icon('search') + '<input class="input" type="search" id="f1-q" placeholder="Поиск по списку: имя, компания, продукт" value="' + esc(st.q) + '" aria-label="Поиск по списку участников: имя, компания, продукт, услуга, хобби"></div>' +
        '<div class="chip-rail ppl-flt">' + chip('tariff', 'Тариф') + chip('industry', 'Сфера') + chip('goal', 'Цель') + '</div>' +
        '<div class="ppl-wrap" id="f1-wrap">' + f1ListHTML(st) + '</div>' +
        '</div></div>';
    },
    mount(host) {
      bindAsk(host);
      const inp = host.querySelector('#f1-q');
      if (inp) {
        inp.addEventListener('input', () => {
          const st = D.st('F1');
          st.q = inp.value; st.limit = 8;
          const w = host.querySelector('#f1-wrap');
          if (w) { w.innerHTML = f1ListHTML(st); }
        });
      }
    }
  });
  function f1Refresh() {
    const w = document.getElementById('f1-wrap');
    if (w) { w.innerHTML = f1ListHTML(D.st('F1')); }
  }
  /* ================= «Свободен сейчас» / «Свободны рядом» =================
     Статус «свободен сейчас» (30/60 мин + зона) и список свободных рядом — FIX.logic.meet freeNow. */
  function freeNowBlock() {
    const m4 = F.MEET4; if (!m4) { return ''; }
    const st = D.st('F1');
    const mine = m4.freeNowMine();
    const zone = mine ? mine.zone : (st.fnZone || 'magnolia');
    const min = st.fnMin || 30;
    const nearIds = m4.freeNowNear(zone) || [];
    const near = m4.freeNowList(nearIds) || [];
    const zoneChips = m4.ZONES.map(z => '<button class="chip' + (z.id === zone ? ' on' : '') + '" data-act="f1-fn-zone" data-arg="' + z.id + '">' + esc(z.name) + '</button>').join('');
    const durChips = [30, 60].map(mn => '<button class="chip' + (min === mn ? ' on' : '') + '" data-act="f1-fn-min" data-arg="' + mn + '">' + mn + ' мин</button>').join('');
    const myLeft = mine ? Math.max(0, Math.round((mine.until - F.logic.time.now()) / 60)) : 0;
    return '<div class="ppl-sec">Свободен сейчас<button class="more" data-act="f1-fn-off"' + (mine ? '' : ' style="display:none"') + '>Выключить</button></div>' +
      '<div class="ppl-box pad">' +
      (mine
        ? '<div class="banner ok">' + icon('check') + '<div class="grow"><div class="b-title">Вы свободны ещё ' + myLeft + ' мин</div><div class="cap">в зоне «' + esc(m4.zoneName(mine.zone)) + '» — вас видят в «Свободны рядом»</div></div></div>'
        : '<div class="ppl-note">Отметьтесь свободным на 30 или 60 минут — вас увидят в списке «Свободны рядом» в этой зоне.</div>') +
      '<div class="chip-rail" style="margin-top:8px">' + durChips + '</div>' +
      '<div class="chip-rail" style="margin-top:8px">' + zoneChips + '</div>' +
      (!mine ? '<button class="btn btn-secondary btn-block" style="margin-top:10px" data-act="f1-fn-set">Отметить «Свободен сейчас»</button>' : '') +
      (near.length ? '<div class="ppl-sec" style="margin-top:12px">Свободны рядом · ' + near.length + '</div>' : '') +
      near.slice(0, 4).map(x => {
        const p = person(x.id);
        return '<div class="ppl-res"><div class="ppl-main-row"><button class="ppl-main" data-go="F2/' + x.id + '">' + avatar(p ? p.name : x.whoName, 'sm') +
          '<span class="ppl-t"><span class="ppl-name">' + esc(x.whoName) + '</span><span class="ppl-role">' + esc(x.zoneName) + ' · ещё ' + x.leftMin + ' мин</span></span><span class="ppl-chev">' + icon('chevR') + '</span></button></div>' +
          '<div class="ppl-acts" style="padding-left:0"><button class="btn ppl-quiet btn-sm" data-act="f1-coffee" data-arg="' + x.id + '">Предложить кофе</button></div></div>';
      }).join('') +
      (near.length && F.GATHER ? F.GATHER.button('free', 'Собрать стол из свободных рядом') : '') +
      '</div>';
  }
  D.action('f1-fn-min', el => { const st = D.st('F1'); st.fnMin = parseInt(el.dataset.arg, 10); D.rerender(); });
  D.action('f1-fn-zone', el => { const st = D.st('F1'); st.fnZone = el.dataset.arg; D.rerender(); });
  D.action('f1-fn-set', () => {
    const st = D.st('F1'), m4 = F.MEET4;
    const r = m4.freeNowSet(st.fnMin || 30, st.fnZone || 'magnolia');
    if (r && r.ok) { D.toast('Отмечено: свободны ' + (st.fnMin || 30) + ' мин'); D.rerender(); }
    else { D.toast('Не удалось отметить статус'); }
  });
  D.action('f1-fn-off', () => {
    const r = F.MEET4.freeNowClear();
    if (r && r.ok !== false) { D.toast('Статус «Свободен сейчас» снят'); D.rerender(); }
  });
  D.action('f1-coffee', el => {
    const pid = el.dataset.arg, p = person(pid);
    if (!p) { return; }
    if (meetOf(pid)) { D.toast('С этим человеком уже есть встреча или заявка'); return; }
    const r = F.MEET4.coffee(pid, { zone: F.MEET4.freeNowMine() ? F.MEET4.freeNowMine().zone : undefined });
    if (r && r.ok) { D.toast('Приглашение на кофе отправлено: ' + p.name); }
    else { D.toast('Не удалось отправить приглашение на кофе'); }
  });
  D.action('f1-more', () => { const st = D.st('F1'); st.limit = (st.limit || 8) + 8; f1Refresh(); });
  D.action('f1-reset', () => { const st = D.st('F1'); st.q = ''; st.tariff = ''; st.industry = ''; st.goal = ''; st.limit = 8; D.rerender(); });
  D.action('coffee-hide', () => { S.hideCoffee = true; D.rerender(); D.toast('Блок скрыт, подбор продолжает работать'); });
  D.action('coffee-show', () => { S.hideCoffee = false; D.rerender(); });
  D.action('f1-open', el => {
    const key = el.dataset.arg, st = D.st('F1');
    let opts = [], title = '';
    if (key === 'tariff') {
      title = 'Тариф';
      ['Первый класс', 'Бизнес', 'Оптимум', 'Спутник'].forEach(t => opts.push([t, t]));
    } else if (key === 'industry') {
      title = 'Сфера';
      const cnt = {};
      F.PEOPLE.forEach(p => {
        const c = P.company(p.id);
        [c && c.sphere, c && c.sub].forEach(id => { if (id) { const n = F.dict.name('SPHERES', id); cnt[n] = (cnt[n] || 0) + 1; } });
      });
      Object.keys(cnt).sort((a, b) => cnt[b] - cnt[a] || a.localeCompare(b, 'ru')).forEach(i => opts.push([i, i]));
    } else {
      title = 'Цель на форуме';
      goalSet().forEach(g => opts.push([g, g]));
    }
    const cur = st[key] || '';
    D.openSheet('<div class="sheet-title">' + esc(title) + '</div>' +
      (key === 'goal' ? '<div class="ppl-note" style="margin-bottom:6px">Показаны только цели, которые участники сами открыли всем. У остальных цель скрыта и в отбор не входит.</div>' : '') +
      '<div class="ppl-opts">' +
      '<button class="ppl-opt' + (!cur ? ' on' : '') + '" data-act="f1-set" data-arg="' + key + '|">Любой' + (!cur ? icon('check') : '') + '</button>' +
      opts.map(o => {
        const n = f1Count(key, o[0]);
        return '<button class="ppl-opt' + (cur === o[0] ? ' on' : '') + (n ? '' : ' zero') + '" data-act="f1-set" data-arg="' + key + '|' + esc(o[0]) + '"><span>' + esc(o[1]) + ' <span class="n">· ' + n + '</span></span>' + (cur === o[0] ? icon('check') : '') + '</button>';
      }).join('') + '</div>');
  });
  D.action('f1-set', el => {
    const a = el.dataset.arg, i = a.indexOf('|'), st = D.st('F1');
    st[a.slice(0, i)] = a.slice(i + 1); st.limit = 8;
    D.closeSheet(); D.rerender();
  });

  /* ================= F10 «Подборка по запросу» ================= */

  const howOf = r => (r && r.how && r.how.length) ? r.how.join(', ') : '';
  const whyOf = p => { const e = P.ext(p.id); return e.why ? whyText(e.why) : ''; };
  /* строка подборки: что совпало с запросом (или, для «рядом по смыслу», причина показа) одной строкой */
  const resultCard = (p, how, why) => personRow(p, { why: how || why, src: 'ask' });
  function wordsChip(phrase) {
    const w = P.norm(phrase).replace(/[^а-яa-z0-9\s-]/g, ' ').split(/\s+/).filter(x => x.length >= 3);
    return w.length ? [{ id: 'words', kind: 'слова', value: w.join(' '), label: 'слова: ' + w.join(' ') }] : [];
  }

  D.register('F10', {
    tab: 'F1',
    meta: {
      title: 'F10 · Подборка по запросу',
      role: 'Гость, участник',
      fr: ['FR-SRCH-04', 'FR-SRCH-05', 'FR-SRCH-06', 'FR-PPL-10', 'FR-PPL-12'],
      ac: ['AC-SRCH-04', 'AC-SRCH-05', 'AC-SRCH-06', 'AC-PPL-08'],
      what: [
        'Результат умной строки: запрос обычной фразой разобран в чипы фильтров (отрасль, оборот, тема, цель, слова); любой чип снимается нажатием и возвращается снова, выдача обновляется.',
        'От пяти до восьми человек с причиной показа, компанией и продуктом тегами; кнопки «+ Путь» и «Хочу встретиться».',
        'Состояния: пустая выдача (следующий шаг), запрос не разобран, «ИИ недоступен» (поиск по полям, FR-SRCH-06).'
      ],
      rules: [
        'Оборот: отбор только по людям, открывшим его всем участникам; значения оборота в чипах-результатах и причинах не показываются (FR-PROF-09, FR-SRCH-04).',
        'Числовой оценки совпадения и ранга нет; подпись «подбор выполняется автоматически» (D-46).',
        'Один человек показывается не более 20 раз в сутки (правило AI-MATCH).',
        'Примеры запросов и размер подборки 5–8 — параметры; допустимость веса скрытого оборота проверяет юрист (O-32).'
      ],
      depends: ['D-38', 'D-46', 'D-47', 'D-49', 'D-52', 'O-32']
    },
    html(ctx) {
      const st = ctx.state;
      st.off = st.off || {};
      if (!S.ask) { S.ask = { phrase: P.ASK_EXAMPLES[0], chips: P.parseAsk(P.ASK_EXAMPLES[0]).chips }; }
      const ask = S.ask;
      const chips = st.noai ? wordsChip(ask.phrase) : ask.chips;
      const active = chips.filter(c => !st.off[c.id]);
      const chipsHTML = chips.length
        ? '<div class="ppl-chips">' + chips.map(c => {
            const off = !!st.off[c.id];
            return '<button class="chip ' + (off ? 'off' : 'on') + '" data-act="ask-chip" data-arg="' + c.id + '" aria-pressed="' + (!off) + '">' + esc(c.label) + icon(off ? 'plus' : 'x') + '</button>';
          }).join('') + '</div>'
        : '';
      let body = '';
      if (!chips.length) {
        body = '<div class="card ppl-empty"><div class="e-title">Запрос не разобран</div><div class="e-text">Опишите, кого ищете: отрасль, тему или цель. Или откройте каталог и ищите по имени и компании.</div>' +
          '<button class="btn btn-secondary btn-sm" data-go="F1">Открыть каталог</button></div>';
      } else if (!active.length) {
        body = '<div class="card ppl-empty"><div class="e-title">Все чипы сняты</div><div class="e-text">Верните нужный чип или откройте каталог участников.</div>' +
          '<button class="btn btn-secondary btn-sm" data-go="F1">Открыть каталог</button></div>';
      } else {
        const res = P.runAsk(active);
        const total = res.exact.length + res.more.length;
        if (!total) {
          body = '<div class="card ppl-empty"><div class="e-title">Ничего не нашлось</div><div class="e-text">По этим фильтрам людей нет. Снимите один из чипов выше или откройте каталог.</div>' +
            '<button class="btn btn-secondary btn-sm" data-go="F1">Открыть каталог</button></div>';
        } else {
          body = (res.notes.length ? '<div class="banner info">' + icon('lock') + '<div class="cap">' + esc(res.notes[0]) + '</div></div>' : '');
          if (res.exact.length) {
            body += '<div class="ppl-group">Нашлось: ' + res.exact.length + ' ' + plural(res.exact.length, PEOPLE_FORMS) + '</div>' +
              '<div class="ppl-box"><div class="ppl-list">' + res.exact.map(r => resultCard(r.p, howOf(r), whyOf(r.p))).join('') + '</div></div>';
          }
          if (res.more.length) {
            body += (res.exact.length ? '' : '<div class="ppl-group">Точных совпадений нет</div>') + '<div class="ppl-group">Рядом по смыслу</div><div class="ppl-note">Не все признаки совпали, но по профилю и запросу эти люди могут быть полезны.</div>' +
              '<div class="ppl-box"><div class="ppl-list">' + res.more.map(r => resultCard(r.p, '', whyOf(r.p))).join('') + '</div></div>';
          }
        }
      }
      return '<div class="scr">' +
        D.head(Object.assign({ eyebrow: 'Умная строка', title: 'Подборка по запросу', sub: 'Распознано из вашей фразы', paren: paren('подбор выполняется автоматически') }, backOf('F1'))) +
        '<div class="ppl-body">' +
        smartBar(ask.phrase) +
        (st.noai ? '<div class="banner warn">' + icon('alert') + '<div class="cap"><b>ИИ сейчас недоступен.</b> Показан поиск по полям профиля: слова из запроса должны совпасть с именем, компанией, продуктом или отраслью.</div></div>' : '') +
        (chipsHTML ? '<div class="ppl-field"><div class="ppl-note" style="margin-bottom:8px">Фильтры из запроса: нажмите, чтобы снять или вернуть</div>' + chipsHTML + '</div>' : '') +
        body +
        '<div class="ppl-note">Числовых оценок совпадения нет. Оборот и цель учитываются только у тех, кто сам открыл их всем участникам.</div>' +
        '<div class="ppl-acts" style="padding-left:0"><button class="btn btn-ghost btn-sm" data-act="ask-noai">' + (st.noai ? 'Вернуть умный разбор' : 'Показать без ИИ') + '</button>' +
        '<button class="btn btn-ghost btn-sm" data-go="F1">К каталогу</button></div>' +
        '</div></div>';
    },
    mount(host) { bindAsk(host); }
  });
  D.action('ask-chip', el => { const st = D.st('F10'); st.off = st.off || {}; st.off[el.dataset.arg] = !st.off[el.dataset.arg]; D.rerender(); });
  D.action('ask-noai', () => { const st = D.st('F10'); st.noai = !st.noai; st.off = {}; D.rerender(); });

  window.PPLUI = { inferSrc, routeParam, backOf, autosize, dayId, pathBtn, pathBtnPerson, meetOf, meetWho, newMeetId, range, confirmSheet, sumRow, linksRail, SEG,
    meetBtn, meetGo, personRow, MST, MST_CLS, mstOf, SRC, VIS, PEOPLE_FORMS, sees, when, dateOf, myVis, myVal, myConsent };

  /* ================= F2 «Карточка человека» ================= */

  /* названия полей словаря v4: у человека нет «отрасли» и «оборота» — есть сфера компании, масштаб, хобби и «могу дать» */
  const hobbyLine = e => ((e.hobbies || []).map(h => F.dict.name('HOBBIES', h)).concat(e.hobbiesCustom || [])).join(', ');
  const sportLine = e => ((e.sports || []).map(h => F.dict.name('HOBBIES', h)).concat(e.sportsCustom || [])).join(', ');
  const indOf = c => c ? [c.sphere ? F.dict.name('SPHERES', c.sphere) : '', c.sub ? F.dict.name('SPHERES', c.sub) : ''].filter(Boolean).join(' · ') : '';
  const FIELDS = [
    { id: 'site', label: 'Сайт', get: (p, c) => c ? c.site : '' },
    { id: 'sphere', label: 'Сфера', get: (p, c) => indOf(c) },
    { id: 'communities', label: 'Бизнес-сообщества', get: (p, c, e) => (e.communities || []).join(', ') },
    { id: 'hobbies', label: 'Хобби', get: (p, c, e) => hobbyLine(e) },
    { id: 'sports', label: 'Спорт', get: (p, c, e) => sportLine(e) },
    { id: 'givePhrase', label: 'Могу дать', get: (p, c, e) => e.givePhrase },
    { id: 'seek', label: 'Ищу', get: p => P.goalOf(p.id) },
    { id: 'scale', label: 'Масштаб компании', get: (p, c) => c && c.scale ? F.dict.name('SCALE', c.scale) : '' },
    { id: 'request', label: 'Запрос на фестиваль', get: (p, c, e) => e.request },
    { id: 'instagram', label: 'Instagram', get: (p, c, e) => e.instagram },
    { id: 'telegram', label: 'Telegram', get: (p, c, e) => e.telegram }
  ];
  const LEVEL_ORDER = ['all', 'meeting', 'partners', 'only_me'];
  const LEVEL_ICON = { all: 'eye', meeting: 'user', partners: 'briefcase', only_me: 'lock' };
  const HIDDEN_WHY = { meeting: 'откроется после встречи', partners: 'доступно экспонентам и спикерам по согласию', only_me: 'скрыто владельцем' };

  function f2Fields(p) {
    const c = P.company(p.id), e = P.ext(p.id);
    const g = {};
    LEVEL_ORDER.forEach(l => { g[l] = { vis: [], hid: [] }; });
    FIELDS.forEach(f => {
      const a = P.fieldAccess(p.id, f.id);
      const v = f.get(p, c, e);
      if (a.visible) { if (v) { g[a.level].vis.push({ f: f, v: v, a: a }); } }
      else { g[a.level].hid.push({ f: f, a: a }); }
    });
    let h = '';
    LEVEL_ORDER.forEach(l => {
      const gr = g[l];
      if (gr.vis.length) {
        h += '<div class="ppl-grp"><span class="ppl-lvl">' + icon(LEVEL_ICON[l]) + esc(VIS[l]) + '</span>' +
          '<div class="ppl-because">' + icon('eye') + '<span>Видно вам, потому что ' + esc(gr.vis[0].a.because) + '</span></div>' +
          gr.vis.map(x => '<div class="ppl-f"><div class="k">' + esc(x.f.label) + '</div><div class="v">' + esc(x.v) +
            (x.f.id === 'scale' ? ' <span class="ppl-note">открыт владельцем для всех участников</span>' : '') + '</div></div>').join('') + '</div>';
      }
      if (gr.hid.length) {
        h += '<div class="ppl-grp"><div class="ppl-lock">' + icon('lock') + '<div><b>' + esc(gr.hid.map(x => x.f.label).join(', ')) + '</b>: ' + esc(HIDDEN_WHY[l]) +
          (gr.hid.some(x => x.f.id === 'scale') ? '. Масштаб используется только подбором' : '') + '</div></div></div>';
      }
    });
    h += '<div class="ppl-grp"><div class="ppl-lock">' + icon('lock') + '<div><b>Семейное положение, дети</b>: скрыто владельцем, в каталоге не показывается</div></div></div>';
    return h;
  }
  const FSTATE = {
    pending: ['info', 'clock', 'Заявка отправлена', 'Ждём ответа — срок указан в заявке, решение придёт уведомлением.'],
    accepted: ['ok', 'check', 'Получен ответ', 'Ответ на знакомство получен — о встрече можно договориться: «Хочу встретиться» в разделе «Заявки».'],
    declined: ['warn', 'alert', 'Заявка отклонена', 'Отказ виден без деталей; повторная заявка возможна после паузы.'],
    expired: ['info', 'clock', 'Заявка не получила ответа', 'Срок ответа истёк — можно предложить встречу.']
  };

  D.register('F2', {
    tab: 'F1',
    meta: {
      title: 'F2 · Карточка человека',
      role: 'Гость, участник',
      fr: ['FR-PPL-02', 'FR-PPL-10', 'FR-PROF-04', 'FR-PROF-08', 'FR-PROF-09', 'FR-PROF-10', 'FR-SRCH-01'],
      ac: ['AC-PPL-02', 'AC-PPL-06', 'AC-SRCH-01'],
      what: [
        'Поля профиля по четырём уровням видимости (D-47): «Все участники», «Те, с кем у меня встреча», «Экспоненты и спикеры по согласию», «Только вы»; у каждого открытого поля пометка «видно вам, потому что…».',
        'Закрытые от смотрящего поля не показываются, вместо значения причина: «откроется после встречи», «скрыто владельцем». Оборот по умолчанию скрыт.',
        'Причина показа в подборе, компания и продукты (F12, H10), ближайшее окно и стол от системы.',
        'Действия: «Хочу встретиться» (F11), «Познакомиться» (F3), «+ Путь», «Заметка», сохранить в «Мои контакты», своя QR-визитка.'
      ],
      rules: [
        'Тариф виден всем и не редактируется (D-07, FR-PROF-04); показан нейтральным тегом.',
        'Уровень видимости не отключает поле от подбора (D-46); числовых оценок людей нет.',
        'Поле уровня «Те, с кем у меня встреча» открывается по факту: после подтверждённой или состоявшейся встречи (G4, G5) и после принятой заявки на знакомство (F4, F5) с этим человеком (FR-PROF-08); исходно открыты Марина Крылова и Денис Воронов.',
        'Цель человека показывается только если он сам открыл её всем участникам (D-45, D-47); иначе она скрыта и в тегах, и в фильтрах.',
        'Повторная заявка на знакомство невозможна: кнопка недоступна, пока заявка ждёт ответа или принята.'
      ],
      depends: ['D-07', 'D-45', 'D-46', 'D-47', 'D-50']
    },
    html(ctx) {
      const id = (ctx.param && person(ctx.param)) ? ctx.param : 'p05';
      const p = person(id), e = P.ext(id), c = P.company(id), pr = P.products(id);
      const isSaved = !!S.saved[id];
      const sg = P.suggest(id), fw = P.suggestions(id, 4), mt = meetOf(id), rs = P.reqStatus(id);
      const fs = (rs && !mt) ? FSTATE[rs] : null;   /* принятая заявка на встречу уже показана баннером mt */
      const goal = P.goalOf(id), src = inferSrc() || 'card';
      const todayNote = P.todayNote(id);

      let whenHTML;
      if (mt) {
        whenHTML = '<div class="banner ok">' + icon('check') + '<div class="grow"><div class="b-title">Встреча назначена: ' + esc(when(mt.day, range(mt.start, mt.dur))) + '</div>' +
          '<div class="cap">' + esc(mt.place) + ' · ' + esc(MST[mt.status]) + '</div></div>' +
          '<button class="btn btn-ghost btn-sm" data-go="G4/' + mt.id + '">Открыть</button></div>';
      } else if (sg) {
        const others = fw.filter(x => x.day !== sg.day || x.label !== sg.label).map(x => (x.day === sg.day ? '' : P.dayWord(x.day) + ' ') + x.label);
        whenHTML = '<div class="ppl-box pad"><div class="ppl-note">Система предлагает окно и стол</div>' +
          '<div class="ppl-big">' + esc(sg.label) + (sg.table != null ? ', стол ' + sg.table : '') + '</div>' +
          '<div class="ppl-note">' + esc(P.dayWord(sg.day).replace(/^./, ch => ch.toUpperCase())) + ', ' + esc(dateOf(sg.day)) + ' · ' + esc(sg.space || 'по месту') + ' · 30\u00A0минут' + (others.length ? ' · другие окна: ' + esc(others.join(', ')) : '') + '</div>' +
          (todayNote ? '<div class="ppl-note">' + esc(todayNote) + '</div>' : '') +
          '<div class="ppl-acts" style="padding-left:0">' + pathBtnPerson(p, { cls: 'ppl-quiet btn-sm' }) + '<button class="btn ppl-quiet btn-sm" data-go="G2/' + id + '">Другое окно или стол</button></div></div>';
      } else {
        whenHTML = '<div class="banner">' + icon('clock') + '<div class="cap">Ближайшие дни нет общих свободных окон. <button class="ppl-inline" data-go="G11/' + id + '">Что можно сделать</button></div></div>';
      }

      const freeLine = p.hb ? 'Обязательство покупателя: ' + F.freeText(p) + ' встреч' : 'Окна человека на сегодня: ' + F.freeText(p);

      return '<div class="scr">' +
        D.head(Object.assign({ eyebrow: 'Участники', title: esc(p.name), sub: esc(p.role) + ' · ' + esc(p.company),
          actions: '<button class="icon-btn' + (isSaved ? ' on' : '') + '" data-act="f2-save" data-arg="' + id + '" aria-label="' + (isSaved ? 'Убрать из сохранённых' : 'Сохранить') + '">' + icon('bookmark') + '</button>' +
            '<button class="icon-btn" data-go="F7" aria-label="Моя QR-визитка">' + icon('qr') + '</button>' }, backOf('F1'))) +
        '<div class="ppl-body">' +
        '<div class="card ppl-hero">' + avatar(p.name, 'xl accent') +
        '<div class="ppl-meta">' + tariffTag(p.tariff) + (p.hb ? '<span class="ppl-hb">Hosted Buyer</span>' : '') + (goal ? tag('цель: ' + goal) : '') + '</div></div>' +
        (e.why ? '<div class="ppl-box pad edge"><div class="ppl-note">Почему вам показан этот человек</div>' + paren(whyText(e.why)) +
          '<div class="ppl-note">Подбор выполняется автоматически, оценок людей нет.</div></div>' : '') +
        (fs ? '<div class="banner ' + fs[0] + '">' + icon(fs[1]) + '<div><div class="b-title">' + fs[2] + '</div><div class="cap">' + fs[3] + '</div></div></div>' : '') +
        '<div class="ppl-sec">Когда встретиться</div>' + whenHTML +
        '<div class="cap">' + esc(freeLine) + '</div>' +
        (p.hb ? '<div class="banner info">' + icon('star') + '<div class="cap">Приглашённый покупатель. Записаться может участник со своим продуктом. <button class="ppl-inline" data-go="G10">Как это работает</button></div></div>' : '') +
        '<div class="ppl-sec">Профиль</div>' +
        '<div class="ppl-box">' + f2Fields(p) + '</div>' +
        '<div class="banner info">' + icon('eye') + '<div class="cap">Уровень видимости каждого поля задаёт сам участник. <button class="ppl-inline" data-go="L6">Ваши настройки в «Приватности»</button></div></div>' +
        '<div class="ppl-sec">Компания и продукты</div>' +
        '<div class="ppl-box">' +
        (c ? '<button class="ppl-rowlink" data-go="F12/' + c.id + '"><span class="ppl-sq">' + icon('building') + '</span><span class="grow"><span class="r-title">' + esc(c.name) + '</span><span class="r-sub">' + esc(indOf(c)) + '</span></span>' + icon('chevR') + '</button>' : '') +
        pr.map(x => '<button class="ppl-rowlink" data-go="H10/' + x.id + '"><span class="ppl-sq">' + icon('briefcase') + '</span><span class="grow"><span class="r-title">' + esc(x.name) + '</span><span class="r-sub">' + esc(x.kind) + ' · ' + esc(x.short) + '</span></span>' + icon('chevR') + '</button>').join('') +
        '</div>' +
        '<div class="ppl-acts" style="padding-left:0"><button class="btn btn-ghost btn-sm" data-go="M1">Заметка о человеке</button>' +
        f2FreeNowBtn() +
        (coffeeSent(id) ? '<button class="btn ppl-quiet btn-sm" disabled>Кофе: уже есть встреча или заявка</button>' : '<button class="btn ppl-quiet btn-sm" data-act="cof-ask" data-arg="' + id + '">Предложить кофе</button>') + '</div>' +
        '</div>' +
        '<div class="ppl-dock">' +
        (mt ? '<button class="btn btn-primary" data-go="G4/' + mt.id + '">Встреча: ' + esc(MST[mt.status]) + '</button>'
            : '<button class="btn btn-primary" data-go="' + meetGo(id, src) + '">Хочу встретиться</button>') +
        '<button class="btn btn-secondary" data-go="F3/' + id + '"' + (rs === 'pending' || rs === 'accepted' || rs === 'declined' ? ' disabled' : '') + '>Познакомиться</button>' +
        '</div></div>';
    }
  });
  D.action('f2-save', el => {
    const id = el.dataset.arg;
    const was = !!S.saved[id];
    if (was) { delete S.saved[id]; } else { S.saved[id] = true; }
    D.rerender();
    D.toast(was ? 'Убрано из сохранённых' : 'Сохранено в «Мои контакты»');
  });
  /* «Свободен сейчас» на карточке человека: лист с длительностью и зоной (FIX.logic.meet freeNow) */
  function f2FnState() { const st = D.st('F2'); return st.fn || (st.fn = { min: 30, zone: 'magnolia' }); }
  function f2FnSheet() {
    const st = f2FnState(), m4 = F.MEET4, mine = m4.freeNowMine();
    D.openSheet('<div class="sheet-title">Свободен сейчас</div>' +
      '<div class="ppl-note" style="margin-bottom:8px">Вас увидят в списке «Свободны рядом» в этой зоне.</div>' +
      '<div class="chip-rail">' + [30, 60].map(mn => '<button class="chip' + (st.min === mn ? ' on' : '') + '" data-act="f2-fn-min" data-arg="' + mn + '">' + mn + ' мин</button>').join('') + '</div>' +
      '<div class="chip-rail" style="margin-top:8px">' + m4.ZONES.map(z => '<button class="chip' + (st.zone === z.id ? ' on' : '') + '" data-act="f2-fn-zone" data-arg="' + z.id + '">' + esc(z.name) + '</button>').join('') + '</div>' +
      '<div class="ppl-sheet-actions"><button class="btn btn-primary btn-block" data-act="f2-fn-set">Включить</button>' +
      (mine ? '<button class="btn btn-ghost btn-block" data-act="f2-fn-off">Выключить</button>' : '') +
      '<button class="btn btn-ghost btn-block" data-act="sheet-close">Отмена</button></div>');
  }
  function f2FreeNowBtn() {
    const m4 = F.MEET4; if (!m4) { return ''; }
    const mine = m4.freeNowMine();
    if (mine) {
      const left = Math.max(0, Math.round((mine.until - F.logic.time.now()) / 60));
      return '<button class="btn ppl-quiet btn-sm" data-act="f2-fn-ask">Свободен: ' + left + ' мин · ' + esc(m4.zoneName(mine.zone)) + '</button>';
    }
    return '<button class="btn ppl-quiet btn-sm" data-act="f2-fn-ask">Свободен сейчас</button>';
  }
  D.action('f2-fn-ask', () => { f2FnSheet(); });
  D.action('f2-fn-min', el => { f2FnState().min = parseInt(el.dataset.arg, 10); f2FnSheet(); });
  D.action('f2-fn-zone', el => { f2FnState().zone = el.dataset.arg; f2FnSheet(); });
  D.action('f2-fn-set', () => {
    const st = f2FnState(), r = F.MEET4.freeNowSet(st.min, st.zone);
    if (r && r.ok) { D.closeSheet(); D.rerender(); D.toast('Отмечено: свободны ' + st.min + ' мин'); }
    else { D.toast('Не удалось отметить статус'); }
  });
  D.action('f2-fn-off', () => {
    const r = F.MEET4.freeNowClear();
    D.closeSheet(); D.rerender();
    if (r && r.ok !== false) { D.toast('Статус «Свободен сейчас» снят'); }
  });
  D.action('ext-site', el => D.toast('Сайт ' + el.dataset.arg + ' откроется во внешнем браузере (в демо переход не выполняется)'));

  /* ================= F12 «Компания участника» ================= */

  D.register('F12', {
    tab: 'F1',
    meta: {
      title: 'F12 · Компания участника',
      role: 'Гость, участник',
      fr: ['FR-PROF-10', 'FR-PROF-09', 'FR-SRCH-01', 'FR-PPL-10'],
      ac: ['AC-SRCH-01'],
      what: [
        'Карточка компании участника: название, сфера и подотрасль, описание, масштаб (только если владелец открыл его всем), сайт.',
        'Продукты и услуги компании (переход в H10) и люди компании (F2) с «+ Путь» и «Хочу встретиться».',
        'Компания ME (co00) показана как ваша: ссылка на редактирование профиля.'
      ],
      rules: [
        'Страниц компании без владельца-человека нет: поиск идёт по цепочке «человек, компания, продукт» (FR-SRCH-01).',
        'Масштаб скрыт по умолчанию и используется только подбором; значение показывается лишь у компаний, где владелец открыл его (FR-PROF-09).',
        'Проверки компании по ИНН для участников нет (в отличие от экспонентов).',
        'Продукты без цен, заказов и отзывов (D-37).'
      ],
      depends: ['D-37', 'D-38', 'D-47']
    },
    html(ctx) {
      let c = F.company(ctx.param) || F.company('co01');
      const me = c.ownerId === 'me';
      if (me && F.PS && F.PS.val) {
        const b0 = (F.ME.businesses || [])[0] || {};
        c = Object.assign({}, c, { name: F.PS.val.company || c.name,
          sphere: F.PS.val.sphere || b0.sphere || c.sphere, sub: F.PS.val.sub || b0.sub || c.sub,
          scale: F.PS.val.scale || b0.scale || c.scale, site: F.PS.val.site || c.site,
          scaleOpen: myVis('scale') === 'all' });
      }
      const owner = me ? null : person(c.ownerId);
      const pr = F.productsOf(c.id);
      /* видимость сферы и сайта: у своей компании по настройкам «Приватности» (S7), у чужой по настройкам владельца */
      const lvlOf = fid => me ? myVis(fid) : (owner ? P.fieldAccess(owner.id, fid).level : 'all');
      const shown = fid => me ? myVis(fid) !== 'only_me' : (owner ? P.fieldAccess(owner.id, fid).visible : true);
      const showInd = shown('sphere'), showSite = shown('site');
      const hideWhy = fid => esc(me ? 'скрыто вашими настройками «Только вы»; участники этого поля не видят' : HIDDEN_WHY[lvlOf(fid)] || 'скрыто владельцем');
      const revBlock = c.scaleOpen
        ? '<div class="k">Масштаб компании</div><div class="v">' + esc(c.scale ? F.dict.name('SCALE', c.scale) : '') + ' <span class="ppl-note">открыт владельцем для всех участников</span></div>'
        : '<div class="ppl-lock">' + icon('lock') + '<div><b>Масштаб компании</b>: скрыт владельцем' + (me ? '. Откройте его в «Приватности», если хотите показывать участникам' : '') + '. Используется только подбором</div></div>';
      const indRow = showInd
        ? '<div class="ppl-f"><div class="k">Сфера</div><div class="v">' + esc(indOf(c)) + '</div></div>'
        : '<div class="ppl-f"><div class="ppl-lock">' + icon('lock') + '<div><b>Сфера</b>: ' + hideWhy('sphere') + '</div></div></div>';
      const siteRow = showSite
        ? '<div class="ppl-f"><div class="k">Сайт</div><div class="v"><button class="ppl-inline" data-act="ext-site" data-arg="' + esc(c.site) + '">' + icon('link') + esc(c.site) + '</button></div></div>'
        : '<div class="ppl-f"><div class="ppl-lock">' + icon('lock') + '<div><b>Сайт</b>: ' + hideWhy('site') + '</div></div></div>';
      return '<div class="scr">' +
        D.head(Object.assign({ eyebrow: 'Компания участника', title: esc(c.name), sub: showInd ? esc(indOf(c)) : '', paren: paren(me ? 'это ваша компания' : 'владелец: ' + (owner ? owner.name : '')) }, backOf('F1'))) +
        '<div class="ppl-body">' +
        (me ? '<div class="banner info">' + icon('user') + '<div class="cap">Так вашу компанию видят участники. <button class="ppl-inline" data-go="L7">Править в профиле</button><button class="ppl-inline" data-go="L6">Настроить видимость в «Приватности»</button></div></div>' : '') +
        (me && !myConsent('profile') ? '<div class="banner warn">' + icon('alert') + '<div class="cap"><b>Ваш профиль скрыт из каталога.</b> Участники не найдут вас и вашу компанию в поиске. <button class="ppl-inline" data-go="L6">Включить в «Приватности»</button></div></div>' : '') +
        '<div class="ppl-box pad"><div class="ppl-text">' + esc(c.desc) + '</div></div>' +
        '<div class="ppl-box">' +
        '<div class="ppl-grp">' + indRow + siteRow +
        '<div class="ppl-f">' + revBlock + '</div></div></div>' +
        '<div class="ppl-sec">Продукты и услуги</div>' +
        (pr.length ? '<div class="ppl-box">' + pr.map(x => '<button class="ppl-rowlink" data-go="H10/' + x.id + '"><span class="ppl-sq">' + icon('briefcase') + '</span><span class="grow"><span class="r-title">' + esc(x.name) + '</span><span class="r-sub">' + esc(x.kind) + ' · ' + esc(x.short) + '</span></span>' + icon('chevR') + '</button>').join('') + '</div>'
          : '<div class="card ppl-empty"><div class="e-title">Продуктов пока нет</div><div class="e-text">Владелец ещё не добавил продукты и услуги.</div></div>') +
        '<div class="ppl-sec">Люди компании</div>' +
        '<div class="ppl-box">' +
        (me ? '<button class="ppl-rowlink" data-go="L7">' + avatar(F.ME.name, 'sm') + '<span class="grow"><span class="r-title">' + esc(F.ME.name) + ' (вы)</span><span class="r-sub">' + esc(F.ME.company) + '</span></span>' + icon('chevR') + '</button>'
          : (owner ? '<div class="ppl-list">' + personRow(owner, { src: 'card' }) + '</div>' : '')) +
        '</div>' +
        '</div></div>';
    }
  });

  /* ================= F11 «Хочу встретиться» =================
     Окна и места — из suggest meet.js (абсолютные минуты, до трёх); отправка — createRequest. */

  const SRC2MEET = { card: 'profile', feed: 'intro', ask: 'match', coffee: 'coffee', alt: 'suggestion', ai: 'suggestion', scan: 'scan', hb: 'buyer' };
  const RMIN = 10, RMAX = 280;
  function propWindows(pid) {
    const m4 = F.MEET4;
    if (!m4) { return []; }
    try { const s = m4.suggest(pid); return (s && s.windows) || []; } catch (e) { return []; }
  }
  function winText(w) {
    const m4 = F.MEET4, t = m4.whenOf(w.start, w.end);
    return { day: t.day, dayWord: t.dayWord, time: t.time, place: w.mode === 'table' ? m4.spaceName(w.spaceId || '') + (w.tableNo != null ? ', стол ' + w.tableNo : '') : 'по месту', w: w };
  }
  const capWord = s => s ? s.charAt(0).toUpperCase() + s.slice(1) : s;
  const chipWin = x => (x.day === (FIX.NOW && FIX.NOW.day) ? '' : capWord(x.dayWord) + ' ') + x.time.split('–')[0] + (x.place === 'по месту' ? ' · по месту' : '');
  /* предложения окна: список suggest-окон (уже проверены на занятость обеих сторон) */
  function proposalFor(pid) {
    const list = propWindows(pid).map(winText);
    const st = D.st('F11');
    st.pick = st.pick || {};
    const sel = Math.min(st.pick[pid] || 0, Math.max(0, list.length - 1));
    return { list: list, sel: sel, pr: list[sel] || null };
  }
  function pendingMax() { try { return F.logic.params.get('meet.outbound_pending_max'); } catch (e) { return 5; } }
  function sendBlockers(pid, text) {
    if (meetOf(pid)) { return 'У вас уже есть встреча с этим человеком.'; }
    const po = P.pendingOut(), mx = pendingMax();
    if (po >= mx) { return 'Лимит ожидающих заявок исчерпан: ' + po + ' из ' + mx + '. Дождитесь ответа или отзовите одну.'; }
    if (!text || text.trim().length < RMIN) { return 'Напишите сообщение, не короче ' + RMIN + ' знаков.'; }
    return '';
  }

  D.register('F11', {
    tab: 'F1',
    meta: {
      title: 'F11 · Хочу встретиться',
      role: 'Гость, участник',
      fr: ['FR-PPL-10', 'FR-MEET-03', 'FR-MEET-15', 'FR-MEET-16'],
      ac: ['AC-PPL-06', 'AC-MEET-11', 'AC-MEET-12'],
      what: [
        'Сообщение до 280 знаков с подсказкой-примером; 281-й знак не принимается, счётчик живой.',
        'Система предлагает до трёх окон из свободных у вас и у человека (проверка встреч, «Мой путь», переезды); место — стол пространства или «по месту».',
        'Отправка через лист подтверждения: создаётся заявка на встречу в модели meet.* (FIX.S4.meet), источник записан; дальше экран заявки G3.',
        'Состояния: нет общих окон (ведёт в G11), встреча уже назначена, лимит ожидающих заявок.'
      ],
      rules: [
        'Сообщение обязательно (не короче 10 знаков) и не длиннее 280; заявка создаётся только после нажатия подтверждения в листе.',
        'Окна проверены на свободное время обеих сторон, встречи и пункты «Мой путь», занятость столов и переезды между залами.',
        'Лимит ожидающих исходящих заявок — из параметров meet.*; заявка живёт до срока ответа (respond_by). Одна активная заявка на пару людей.',
        'Действие дополняет «Познакомиться» (F3), не заменяет его; переписка в приложении только в Ленте.'
      ],
      depends: ['D-50', 'D-55', 'FR-PPL-10', 'O-24']
    },
    html(ctx) {
      const parts = String(ctx.param || 'p05').split('_');
      const pid = person(parts[0]) ? parts[0] : 'p05';
      S.srcMap = S.srcMap || {};
      S.srcMap[pid] = (parts[1] && SRC[parts[1]]) ? parts[1] : (inferSrc() || S.srcMap[pid] || 'card');
      const p = person(pid);
      const text = S.greeting[pid] || '';
      const prop = proposalFor(pid);
      const mt = meetOf(pid);
      const block = sendBlockers(pid, text);
      const len = text.length;
      const todayNote = P.todayNote(pid);

      let propHTML;
      if (!prop.pr) {
        propHTML = '<div class="card ppl-empty"><div class="e-title">Общих окон нет</div><div class="e-text">В ближайшие дни нет окна, свободного у вас и у собеседника, или все столы заняты.</div>' +
          '<button class="btn btn-secondary btn-sm" data-go="G11/' + pid + '">Что можно сделать</button></div>';
      } else {
        const x = prop.pr;
        propHTML = '<div class="ppl-prop"><div class="lbl">Система предлагает окно и место</div>' +
          '<div class="big">' + esc(capWord(x.dayWord)) + ', ' + esc(x.time.split('–')[0]) + '</div>' +
          '<div class="sub">' + esc(x.place) + ' · ' + esc(x.day) + ' · 30\u00A0минут' + (x.custom ? ' · выбрано вами' : '') + '</div>' +
          (todayNote ? '<div class="sub">' + esc(todayNote) + '</div>' : '') +
          (prop.list.length > 1 ? '<div class="ppl-chips">' + prop.list.map((y, i) =>
            '<button class="chip' + (i === prop.sel ? ' on' : '') + '" data-act="f11-pick" data-arg="' + pid + '|' + i + '">' + esc(chipWin(y)) + '</button>').join('') + '</div>' : '') +
          '<div class="acts"><button class="btn ppl-quiet btn-sm" data-go="G2/' + pid + '">Другое окно или место</button></div></div>';
      }
      return '<div class="scr">' +
        D.head(Object.assign({ eyebrow: 'Предложить встречу', title: 'Хочу встретиться', sub: esc(p.name) + ' · ' + esc(p.company), paren: paren('система предлагает окно и место, вы подтверждаете') }, backOf('F2/' + pid))) +
        '<div class="ppl-body">' +
        '<button class="ppl-who" data-go="F2/' + pid + '">' + avatar(p.name, 'sm') + '<span class="grow"><span class="r-title">' + esc(p.name) + '</span><span class="r-sub">' + esc(p.role) + ' · ' + esc(p.company) + '</span></span>' + tariffTag(p.tariff) + icon('chevR') + '</button>' +
        (mt ? '<div class="banner ok">' + icon('check') + '<div class="cap"><b>У вас уже есть встреча:</b> ' + esc(when(mt.day, range(mt.start, mt.dur))) + ', ' + esc(mt.place) + '. <button class="ppl-inline" data-go="G4/' + mt.id + '">Открыть встречу</button></div></div>' : '') +
        '<div class="field ppl-textarea-wrap"><label for="f11-text">Сообщение <span class="cap">· до 280 знаков, увидит ' + esc(p.name.split(' ')[0]) + '</span></label>' +
        '<textarea class="textarea" id="f11-text" maxlength="280" placeholder="Например: Добрый день! Мы строим региональные склады, давайте за кофе обсудим доставку для ваших магазинов">' + esc(text) + '</textarea>' +
        '<div class="counter"><span id="f11-cnt">' + len + ' / 280</span></div></div>' +
        propHTML +
        '<div class="ppl-note">Человек увидит сообщение и ответит или предложит другое время. Переписка в приложении ведётся только в Ленте.</div>' +
        '<div class="banner warn" id="f11-block" style="' + (block && len ? '' : 'display:none') + '">' + icon('alert') + '<div class="cap" id="f11-block-t">' + esc(block) + '</div></div>' +
        '<button class="btn btn-primary btn-block" id="f11-send" data-act="f11-ask" data-arg="' + pid + '"' + (block || !prop.pr ? ' disabled' : '') + '>Отправить заявку на встречу</button>' +
        '<div class="cap" style="text-align:center" id="f11-hint">' + (block && !len ? 'напишите сообщение, чтобы отправить' : '') + '</div>' +
        '<button class="btn btn-ghost btn-block" data-go="F3/' + pid + '">Только познакомиться, без встречи</button>' +
        '</div></div>';
    },
    mount(host) {
      const ta = host.querySelector('#f11-text');
      if (!ta) { return; }
      const pp = String(routeParam() || 'p05').split('_')[0];
      const pid = person(pp) ? pp : 'p05';
      autosize(ta, 220);
      ta.addEventListener('input', () => {
        const t = ta.value.slice(0, 280);
        S.greeting[pid] = t;
        autosize(ta, 220);
        const cnt = host.querySelector('#f11-cnt'); if (cnt) { cnt.textContent = t.length + ' / 280'; }
        const b = sendBlockers(pid, t), prop = proposalFor(pid);
        const bx = host.querySelector('#f11-block'), bt = host.querySelector('#f11-block-t'), sb = host.querySelector('#f11-send');
        if (bx) { bx.style.display = b && t.length ? '' : 'none'; }
        if (bt) { bt.textContent = b; }
        if (sb) { sb.disabled = !!b || !prop.pr; }
        const hn = host.querySelector('#f11-hint'); if (hn) { hn.textContent = b && !t.length ? 'напишите сообщение, чтобы отправить' : ''; }
      });
    }
  });
  D.action('f11-pick', el => { const a = el.dataset.arg.split('|'); const st = D.st('F11'); st.pick = st.pick || {}; st.pick[a[0]] = parseInt(a[1], 10); D.rerender(); });
  D.action('f11-ask', el => {
    const pid = el.dataset.arg, p = person(pid), text = S.greeting[pid] || '', prop = proposalFor(pid);
    const b = sendBlockers(pid, text);
    if (b || !prop.pr) { D.toast(b || 'Нет предложенного окна'); return; }
    const src = (S.srcMap || {})[pid] || 'card', x = prop.pr;
    confirmSheet({
      title: 'Отправить заявку?',
      body: '<div class="ppl-sheet-sum"><div class="ppl-dl">' + sumRow('С кем', p.name + ' · ' + p.company) +
        sumRow('Когда', capWord(x.dayWord) + ', ' + x.time) + sumRow('Где', x.place) + sumRow('Откуда заявка', SRC[SRC2MEET[src] ? src : 'card'] || SRC[src] || src) + '</div></div>' +
        '<div class="ppl-note">«' + esc(text.length > 120 ? text.slice(0, 120) + '…' : text) + '»</div>' +
        '<div class="ppl-note" style="margin-top:8px">Окно будет предложено в заявке до срока ответа. Заявка живёт до срока из параметров встреч.</div>',
      ok: 'Отправить заявку', act: 'f11-confirm', arg: pid
    });
  });
  D.action('f11-confirm', el => {
    const pid = el.dataset.arg, p = person(pid), text = S.greeting[pid] || '', prop = proposalFor(pid);
    if (sendBlockers(pid, text) || !prop.pr) { D.closeSheet(); return; }
    const src = (S.srcMap || {})[pid] || 'card', w = prop.pr.w;
    const r = F.MEET4.sendRequest({
      to: pid, reason: text.trim(), source: SRC2MEET[src] || 'profile',
      placeMode: w.mode === 'table' ? 'table' : 'on_site',
      windows: [{ start: w.start, end: w.end, mode: w.mode, spaceId: w.spaceId, tableId: w.tableId, tableNo: w.tableNo, slotId: w.slotId }]
    });
    D.closeSheet();
    if (!r.ok) { D.toast(r.error === 'conflict' ? 'С этим человеком уже есть активная заявка или встреча' : 'Не удалось отправить заявку'); return; }
    location.hash = '#/G3/' + r.request.id;
    D.toast('Заявка на встречу отправлена: ' + p.name);
  });

  /* ================= F3 «Заявка на знакомство» ================= */

  const SEG_REQ = [['F4', 'Входящие'], ['F5', 'Исходящие']];

  function f3Cur(pid) {
    const st = D.st('F3');
    st.by = st.by || {};
    return st.by[pid] || (st.by[pid] = { reason: '' });
  }
  /* те же проверки, что у публичного P.sendIntro (дубль, отказ, лимит 5); короткий текст блокирует кнопку, но не пугает сообщением */
  function f3Blockers(pid, text) { return P.introBlock(pid); }

  D.register('F3', {
    tab: 'F1',
    meta: {
      title: 'F3 · Заявка на знакомство',
      role: 'Гость, участник',
      fr: ['FR-PPL-03', 'FR-PPL-04', 'FR-MEET-09'],
      ac: ['AC-PPL-01', 'AC-PPL-02'],
      what: [
        'Форма заявки на знакомство: причина до 280 знаков с живым счётчиком, обязательна (не короче 10 знаков).',
        'Отправка через лист подтверждения; после отправки экран «Ждём ответа» с ссылкой на встречу.',
        'Состояния: заявка уже отправлена или принята (повтор запрещён), отклонена, лимит ожидающих заявок исчерпан.'
      ],
      rules: [
        'Причина обязательна и ограничена 280 знаками; адресат видит её вместе с теми вашими полями (цель, польза), которые настройки видимости открывают всем участникам; закрытое поле «Только вы» адресату не показывается и не обещается.',
        'Заявка живёт до срока ответа из параметров; ответы адресата: ответить или отклонить (FR-PPL-03).',
        'Лимит исходящих ожидающих — из параметров meet.*; принятый ответ ведёт к встрече (заявка на встречу F11/G3).',
        'Заявка на знакомство не чат: внутри приложения чаты есть только в Ленте и в «Мой чат».'
      ],
      depends: ['D-33', 'D-47', 'FR-PPL-03']
    },
    html(ctx) {
      const pid = (ctx.param && person(ctx.param)) ? ctx.param : 'p05';
      const p = person(pid), cur = f3Cur(pid);
      const sentOut = (F.MEET4 ? F.MEET4.introsOut() : []).filter(x => x.other === pid && (x.i.state === 'sent' || x.i.state === 'read'))[0];
      const text = cur.reason || '';
      const len = text.length;
      const block = f3Blockers(pid, text);
      const ok = !block && len >= RMIN && len <= RMAX;

      if (sentOut) {
        const ireason = sentOut.i.reason || '';
        return '<div class="scr">' +
          D.head(Object.assign({ eyebrow: 'Заявка отправлена', title: 'Ждём ответа', sub: esc(p.name) + ' · ' + esc(p.company), paren: paren('ответ придёт уведомлением и в раздел «Заявки»') }, backOf('F2/' + pid))) +
          '<div class="ppl-body">' +
          '<div class="banner ok">' + icon('check') + '<div><div class="b-title">Заявка отправлена: ' + esc(p.name) + '</div><div class="cap">' + esc(sentOut.status) + (ireason ? ': «' + esc(ireason.slice(0, 120)) + (ireason.length > 120 ? '…' : '') + '»' : '') + '</div></div></div>' +
          '<div class="banner">' + icon('clock') + '<div class="cap">Ответ придёт уведомлением и в разделе «Заявки». Если ответа не будет, заявка закроется по сроку.</div></div>' +
          '<button class="btn btn-primary btn-block" data-go="' + meetGo(pid, 'card') + '">' + icon('route') + 'Хочу встретиться</button>' +
          '<button class="btn btn-secondary btn-block" data-go="F5">Мои исходящие</button>' +
          '<button class="btn btn-ghost btn-block" data-go="F1">К участникам</button></div></div>';
      }
      const sv = sees();
      return '<div class="scr">' +
        D.head(Object.assign({ eyebrow: 'Заявка на знакомство', title: 'Почему вы?', sub: esc(p.name) + ' · ' + esc(p.company), paren: paren(sv.paren) }, backOf('F2/' + pid))) +
        '<div class="ppl-body">' +
        '<button class="ppl-who" data-go="F2/' + pid + '">' + avatar(p.name, 'sm') + '<span class="grow"><span class="r-title">' + esc(p.name) + '</span><span class="r-sub">' + esc(p.role) + ' · окна на сегодня: ' + esc(F.freeText(p)) + '</span></span>' + tariffTag(p.tariff) + icon('chevR') + '</button>' +
        '<div class="banner warn" id="f3-block" style="' + (block ? '' : 'display:none') + '">' + icon('alert') + '<div class="cap" id="f3-block-t">' + esc(block) + '</div></div>' +
        '<div class="field ppl-textarea-wrap"><label for="f3-reason">Причина знакомства <span class="cap">· обязательно, до 280 знаков</span></label>' +
        '<textarea class="textarea" id="f3-reason" maxlength="280" placeholder="Что объединяет, что хотите обсудить, какую пользу можете принести">' + esc(text) + '</textarea>' +
        '<div class="counter"><span id="f3-cnt">' + len + ' / 280</span><span class="cap" id="f3-min">' + (len > 0 && len < RMIN ? ' · минимум ' + RMIN + ' знаков' : '') + '</span></div></div>' +
        '<div class="banner">' + icon('info') + '<div class="cap">Адресат увидит ' + esc(sv.text) + '.' + (sv.note ? ' ' + esc(sv.note) + ' <button class="ppl-inline" data-go="L6">Изменить в «Приватности»</button>' : '') + '</div></div>' +
        '<div class="ppl-note">После принятия откроются контакты, которые вы выберете. Чаты в приложении есть только в Ленте, поэтому дальше вы договариваетесь о встрече или пишете в Telegram.</div>' +
        '<button class="btn btn-primary btn-block" id="f3-send" data-act="f3-ask" data-arg="' + pid + '"' + (ok ? '' : ' disabled') + '>Отправить заявку</button>' +
        '<div class="cap" style="text-align:center" id="f3-hint">' + (ok || block ? '' : 'напишите причину, чтобы отправить') + '</div>' +
        '</div></div>';
    },
    mount(host) {
      const ta = host.querySelector('#f3-reason');
      if (!ta) { return; }
      const rp = routeParam();
      const pid = (rp && person(rp)) ? rp : 'p05';
      autosize(ta, 220);
      ta.addEventListener('input', () => {
        const t = ta.value.slice(0, 280), len = t.length;
        autosize(ta, 220);
        f3Cur(pid).reason = t;
        const block = f3Blockers(pid, t);
        const ok = !block && len >= RMIN;
        const g = id => host.querySelector(id);
        if (g('#f3-cnt')) { g('#f3-cnt').textContent = len + ' / 280'; }
        if (g('#f3-min')) { g('#f3-min').textContent = len > 0 && len < RMIN ? ' · минимум ' + RMIN + ' знаков' : ''; }
        if (g('#f3-send')) { g('#f3-send').disabled = !ok; }
        if (g('#f3-hint')) { g('#f3-hint').textContent = ok || block ? '' : 'напишите причину, чтобы отправить'; }
      });
    }
  });
  D.action('f3-ask', el => {
    const pid = el.dataset.arg, p = person(pid), text = f3Cur(pid).reason || '';
    if (f3Blockers(pid, text) || text.trim().length < RMIN) { return; }
    confirmSheet({
      title: 'Отправить заявку?',
      body: '<div class="ppl-sheet-sum"><div class="ppl-dl">' + sumRow('Кому', p.name + ' · ' + p.company) + sumRow('Срок заявки', 'до ответа адресата') + '</div></div>' +
        '<div class="ppl-note">«' + esc(text.length > 140 ? text.slice(0, 140) + '…' : text) + '»</div>' +
        '<div class="ppl-note" style="margin-top:8px">' + esc(p.name.split(' ')[0]) + ' увидит ' + esc(sees().text) + '. Контакты откроются только после принятия.</div>',
      ok: 'Отправить заявку', act: 'f3-confirm', arg: pid
    });
  });
  D.action('f3-confirm', el => {
    const pid = el.dataset.arg, text = f3Cur(pid).reason || '';
    const r = P.sendIntro(pid, text, SRC.card);
    D.closeSheet();
    if (!r.ok) { D.rerender(); D.toast(r.reason); return; }
    D.rerender();
    D.toast('Заявка на знакомство отправлена');
  });

  /* ================= F4 «Входящие заявки» =================
     Знакомства из FIX.logic.intro (внутри FIX.S4.meet): sent/read — ждут ответа,
     replied — есть ответ, declined — отклонено. Принятие = ответ с текстом (replyIntro). */

  const IN_LBL = { sent: 'отправлена', read: 'прочитана', replied: 'есть ответ', declined: 'отклонено' };
  const IN_CLS = { sent: 'wait', read: 'wait', replied: 'ok', declined: 'off' };
  const goalOf = pid => P.goalOf(pid);
  function inCard(x) {
    const p = person(x.other), st = x.i.state, e = P.ext(x.other);
    let acts = '', note = '';
    if (st === 'sent' || st === 'read') {
      acts = '<div class="ppl-acts" style="padding-left:0"><button class="btn btn-secondary btn-sm" data-act="f4-reply" data-arg="' + x.id + '">Ответить</button>' +
        '<button class="btn ppl-quiet btn-sm" data-act="f4-dec" data-arg="' + x.id + '">Отклонить</button></div>';
      note = '<span class="ppl-st wait">' + esc(x.status) + '</span>';
    } else {
      note = '<span class="ppl-st ' + IN_CLS[st] + '">' + esc(x.status) + '</span>';
      if (st === 'replied') {
        acts = '<div class="ppl-acts" style="padding-left:0"><button class="btn btn-secondary btn-sm" data-go="' + meetGo(x.other, 'card') + '">Хочу встретиться</button></div>';
      }
    }
    const rp = x.i.reply;
    const replyTxt = rp && (rp.text || (typeof rp === 'string' ? rp : ''))
      ? '<div class="ppl-note">Ответ отправлен: «' + esc(String(rp.text || rp).slice(0, 100)) + '»</div>' : '';
    return '<div class="ppl-res"><div class="ppl-main-row">' +
      '<button class="ppl-main" data-go="F2/' + x.other + '">' + avatar(p.name, 'sm') +
      '<span class="ppl-t"><span class="ppl-name">' + esc(p.name) + tariffTag(p.tariff) + '</span><span class="ppl-role">' + esc(p.role) + ' · ' + esc(p.company) + '</span></span>' +
      '<span class="ppl-chev">' + icon('chevR') + '</span></button></div>' +
      '<div class="ppl-quote">«' + esc(x.i.reason || '') + '»</div>' +
      (goalOf(x.other) || e.why ? '<div class="ppl-note">' + esc([goalOf(x.other) ? 'Цель: ' + goalOf(x.other) : '', e.why ? whyText(e.why) : ''].filter(Boolean).join(' · ')) + '</div>' : '') +
      replyTxt + note + acts + '</div>';
  }

  D.register('F4', {
    tab: 'F1',
    meta: {
      title: 'F4 · Входящие заявки',
      role: 'Гость, участник',
      fr: ['FR-PPL-03', 'FR-PPL-04', 'FR-MEET-09'],
      ac: ['AC-PPL-01', 'AC-PPL-02'],
      what: [
        'Очередь входящих знакомств с причиной каждого и контекстом отправителя (карточка, подбор, лента).',
        'Счётчик «сегодня принято N из 4» (meet.inbound_confirmed_per_day) совпадает со строками «есть ответ» в списке; ответы: «Ответить» (свободный текст) и «Отклонить».',
        'На «Ответить» — текстовый ответ без выбора контактов: видимость контактов задаётся настройками приватности; после ответа можно отправить заявку на встречу.'
      ],
      rules: [
        'Входящих знакомств принимается не более 4 в день (meet.inbound_confirmed_per_day); исчерпание закрывает «Ответить».',
        'Знакомство не создаёт встречу и не занимает окно — бронь появляется только после заявки на встречу и её принятия.',
        'Отклонённое знакомство видно отправителю как «отклонено» без деталей.',
        'Отклонить можно сразу; отдельного состояния «позже» у знакомства нет.'
      ],
      depends: ['D-47', 'FR-PPL-03', 'FR-PPL-04']
    },
    html() {
      const m4 = F.MEET4;
      /* просмотр = прочтение: sent → read до построения списка */
      if (m4) { m4.introsIn().forEach(x => { if (x.i.state === 'sent') { try { m4.readIntro(x.id); } catch (e) {} } }); }
      const reqs = m4 ? m4.introsIn() : [];
      const pending = reqs.filter(x => x.i.state === 'sent' || x.i.state === 'read');
      const rest = reqs.filter(x => x.i.state !== 'sent' && x.i.state !== 'read');
      const used = P.inAccepted();
      let lim = 4; try { lim = F.logic.params.get('meet.in_day_max'); } catch (e) {}
      return '<div class="scr">' +
        D.head(Object.assign({ eyebrow: 'Заявки', title: 'Входящие', sub: 'Знакомства с участниками', paren: paren('сегодня принято ' + used + ' из ' + lim) }, backOf('F1'))) +
        D.segbar(SEG_REQ, 'F4') +
        '<div class="ppl-body">' +
        (used >= lim ? '<div class="banner warn">' + icon('alert') + '<div class="cap"><b>Лимит на сегодня исчерпан.</b> Новые заявки можно будет принять завтра.</div></div>' : '') +
        (pending.length ? pending.map(inCard).join('') : '<div class="banner ok">' + icon('check') + '<div><div class="b-title">Очередь пуста</div><div class="cap">Новых заявок нет, ответим уведомлением, когда появятся.</div></div></div>') +
        (rest.length ? '<div class="ppl-sec">Ранее</div>' + rest.map(inCard).join('') : '') +
        '<div class="ppl-note">Заявка на знакомство не чат: после ответа можно отправить заявку на встречу.</div>' +
        '</div></div>';
    }
  });
  /* ответ на входящее знакомство — текстовый ответ (replyIntro) */
  D.action('f4-reply', el => {
    const x = (F.MEET4 ? F.MEET4.introsIn().concat(F.MEET4.introsOut()) : []).filter(y => y.id === el.dataset.arg)[0];
    const p = x ? person(x.other) : null;
    D.openSheet('<div class="sheet-title">Ответить на заявку</div>' +
      (p ? '<div class="ppl-note" style="margin-bottom:8px">' + esc(p.name) + ' увидит ваш ответ.</div>' : '') +
      '<div class="field ppl-textarea-wrap"><textarea class="textarea" id="f4-reply-t" maxlength="280" placeholder="Короткий ответ: согласны на знакомство или что обсудить"></textarea></div>' +
      '<div class="ppl-sheet-actions"><button class="btn btn-primary btn-block" data-act="f4-reply-do" data-arg="' + el.dataset.arg + '">Отправить ответ</button>' +
      '<button class="btn btn-ghost btn-block" data-act="sheet-close">Отмена</button></div>');
  });
  D.action('f4-reply-do', el => {
    const t = ((document.getElementById('f4-reply-t') || {}).value || '').trim();
    if (t.length < 3) { D.toast('Напишите ответ, не короче 3 знаков'); return; }
    const r = F.MEET4.replyIntro(el.dataset.arg, t.slice(0, 280));
    D.closeSheet(); D.rerender();
    D.toast(r && r.ok !== false ? 'Ответ отправлен' : 'Не удалось отправить ответ');
  });
  D.action('f4-dec', el => {
    const x = (F.MEET4 ? F.MEET4.introsIn() : []).filter(y => y.id === el.dataset.arg)[0];
    const p = x ? person(x.other) : null;
    confirmSheet({
      title: 'Отклонить заявку?',
      body: '<div class="ppl-note">' + esc(p ? p.name : 'Отправитель') + ' увидит только «отклонено», без деталей.</div>',
      ok: 'Отклонить заявку', act: 'f4-dec-do', arg: el.dataset.arg, danger: true
    });
  });
  D.action('f4-dec-do', el => {
    const r = F.MEET4.declineIntro(el.dataset.arg);
    D.closeSheet(); D.rerender();
    D.toast(r && r.ok !== false ? 'Заявка отклонена' : 'Не удалось отклонить заявку');
  });

  /* ================= F5 «Исходящие заявки» =================
     Знакомства (intro) и заявки на встречу (request) из FIX.S4.meet. */

  const OUT_LBL = { sent: 'ждёт ответа', opened: 'открыта', read: 'прочитано', accepted: 'принята', replied: 'есть ответ', declined: 'отклонена', expired: 'истекла', cancelled: 'отозвана', withdrawn: 'отозвана' };
  const OUT_CLS = { sent: 'wait', opened: 'wait', read: 'wait', accepted: 'ok', replied: 'ok', declined: 'off', expired: '', cancelled: '', withdrawn: '' };

  function outList() {
    const l = [];
    if (F.MEET4) {
      F.MEET4.introsOut().forEach(x => l.push({ id: x.id, kind: 'intro', to: x.other, reason: x.i.reason || '', state: x.i.state, lbl: x.status }));
      F.MEET4.requestsOut().forEach(x => l.push({ id: x.id, kind: 'req', to: x.other, reason: x.r.reason || '', state: x.r.state, lbl: x.status, live: x.live, meeting: x.meeting, open: x.open }));
    }
    return l;
  }
  D.register('F5', {
    tab: 'F1',
    meta: {
      title: 'F5 · Исходящие заявки',
      role: 'Гость, участник',
      fr: ['FR-PPL-03', 'FR-MEET-09'],
      ac: ['AC-PPL-01'],
      what: [
        'Мои отправленные заявки на знакомство с состояниями: ждёт ответа, принята, отклонена, истекла, отозвана.',
        'Для ожидающей — «Отозвать» (лист подтверждения), для принятой — «Хочу встретиться», для истёкшей — «Предложить встречу».',
        'Счётчик ожидающих заявок «N из 5» вместе с заявками на встречу.'
      ],
      rules: [
        'Срок ответа на заявку — из таблицы meet.response.* (сейчас/сегодня/заранее); просроченная закрывается планировщиком, место в лимите возвращается.',
        'Одна активная заявка на пару людей; причина видна адресату, ваши заметки нет.',
        'Лимит ожидающих исходящих заявок — из параметра meet.outbound_pending_max (знакомства его не расходуют).'
      ],
      depends: ['FR-PPL-03', 'FR-MEET-09']
    },
    html() {
      const l = outList();
      const rows = l.map(r => {
        const p = person(r.to);
        let act = '';
        if (r.kind === 'req' && r.open && r.live) { act = '<button class="btn ppl-quiet btn-sm" data-act="f5-wd" data-arg="' + r.id + '">Отозвать</button>'; }
        else if (r.state === 'replied' || (r.kind === 'req' && r.state === 'accepted')) { act = r.meeting ? '<button class="btn btn-secondary btn-sm" data-go="G4/' + r.meeting.id + '">Открыть встречу</button>' : '<button class="btn btn-secondary btn-sm" data-go="' + meetGo(r.to, 'card') + '">Хочу встретиться</button>'; }
        else if (r.state === 'declined' || r.state === 'expired' || r.state === 'cancelled') { act = '<button class="btn btn-secondary btn-sm" data-go="' + meetGo(r.to, 'card') + '">Предложить встречу</button>'; }
        return '<div class="ppl-res"><div class="ppl-main-row"><button class="ppl-main" data-go="F2/' + r.to + '">' + avatar(p.name, 'sm') +
          '<span class="ppl-t"><span class="ppl-name">' + esc(p.name) + '</span><span class="ppl-role">' + esc(p.company) + '</span></span><span class="ppl-chev">' + icon('chevR') + '</span></button></div>' +
          '<div class="ppl-quote">«' + esc(r.reason) + '»</div>' +
          '<div class="ppl-note">' + (r.kind === 'intro' ? 'Знакомство' : 'Заявка на встречу') + '</div>' +
          '<div class="ppl-between"><span class="ppl-st ' + OUT_CLS[r.state] + '">' + esc(r.lbl || OUT_LBL[r.state] || r.state) + '</span>' + act + '</div></div>';
      }).join('');
      const po = F.MEET4 ? F.MEET4.pendingOut() : { count: 0, max: 5 };
      return '<div class="scr">' +
        D.head(Object.assign({ eyebrow: 'Заявки', title: 'Исходящие', sub: 'Отправленные заявки и знакомства', paren: paren('заявки живут до срока ответа') }, backOf('F1'))) +
        D.segbar(SEG_REQ, 'F5') +
        '<div class="ppl-body">' +
        '<div class="ppl-box pad"><div class="ppl-prog"><span class="ppl-note" style="flex:none">Ожидают ответа</span><span class="progress"><i style="width:' + Math.min(100, po.count / Math.max(1, po.max) * 100) + '%"></i></span><b>' + po.count + ' из ' + po.max + '</b></div>' +
        '<div class="ppl-note">В счёт входят заявки на встречи. Знакомства и входящие — в разделе «Заявки».</div></div>' +
        rows +
        '<button class="btn btn-secondary btn-block" data-go="F1">Найти ещё людей</button>' +
        '</div></div>';
    }
  });
  D.action('f5-wd', el => {
    const r = outList().filter(x => x.id === el.dataset.arg)[0];
    if (!r || r.kind !== 'req') { return; }
    const p = person(r.to);
    confirmSheet({
      title: 'Отозвать заявку?',
      body: '<div class="ppl-sheet-sum"><div class="ppl-dl">' + sumRow('Кому', p.name + ' · ' + p.company) + '</div></div><div class="ppl-note">Заявка закроется, место в лимите ожидающих вернётся. Позже можно отправить новую.</div>',
      ok: 'Отозвать заявку', act: 'f5-wd-do', arg: el.dataset.arg, danger: true
    });
  });
  D.action('f5-wd-do', el => {
    const r = F.MEET4.cancelRequest(el.dataset.arg);
    D.closeSheet(); D.rerender();
    D.toast(r && r.ok ? 'Заявка отозвана' : 'Не удалось отозвать заявку');
  });

  /* ================= F6 «Предметный кофе» ================= */

  function coffeePoint(pid) {
    const me = F.ME.tariff, t = person(pid).tariff;
    const lounge = P.COFFEE_POINTS[0], cafe = P.COFFEE_POINTS[1];
    return lounge.tariffs.indexOf(me) >= 0 && lounge.tariffs.indexOf(t) >= 0 ? lounge : cafe;
  }
  /* с человеком уже есть заявка или встреча (одна встреча на человека): «Пригласить» неактивна */
  function coffeeSent(pid) {
    const m = meetOf(pid);
    if (m) { return m.status === 'confirmed' || m.status === 'held' ? 'Встреча уже назначена' : 'Заявка уже отправлена'; }
    return S.invited[pid] ? 'Заявка уже отправлена' : '';
  }
  function coffeeZone(pid) { return coffeePoint(pid).id === 'lounge' ? 'magnolia' : 'edelveis'; }
  function coffeeActs(pid) {
    const p = person(pid), sent = coffeeSent(pid);
    let inv;
    if (sent) { inv = '<button class="btn btn-secondary btn-sm" disabled>' + sent + '</button>'; }
    else { inv = '<button class="btn btn-secondary btn-sm" data-act="cof-ask" data-arg="' + pid + '">Пригласить</button>'; }
    return inv + pathBtnPerson(p, { cls: 'ppl-quiet btn-sm' });
  }

  D.register('F6', {
    tab: 'F1',
    meta: {
      title: 'F6 · Предметный кофе',
      role: 'Гость, участник',
      fr: ['FR-PPL-09', 'FR-PPL-12', 'FR-MEET-03', 'FR-MEET-16'],
      ac: ['AC-PPL-05', 'AC-MEET-12'],
      what: [
        'Подборка дня «Предметный кофе»: девять человек для короткого знакомства, у каждого причина показа одной строкой, аватар, должность и компания.',
        '«Пригласить» через лист подтверждения: окно «по месту» в зоне точки по тарифу (Бизнес-лаунж или кофе-точка), не пересекающееся с «Мой путь» и встречами; создаётся заявка на встречу с источником «Предметный кофе» и срочностью «сейчас». Если с человеком уже есть заявка или встреча, кнопка неактивна: «Заявка уже отправлена».',
        'Счётчик «приглашено» и лимит ожидающих заявок «N из 5»; подпись «подбор выполняется автоматически».'
      ],
      rules: [
        'Свайпа нет: свайп-подбор отложен (D-50); человек сам решает, кого пригласить.',
        'В подборку не попадают люди со скрытым профилем, заблокированные и дети; приглашённый ранее повторно не предлагается (AC-PPL-05).',
        'Размер подборки — параметр (в демо 8–10); на «Участники» показаны первые три и ссылка «Все».',
        'Одна встреча на человека: повторное приглашение невозможно, пока заявка или встреча не отозваны или не отменены.',
        'Скрытие блока на «Участники» не отключает подбор (D-46, трактовка, согласовать с юристом).'
      ],
      depends: ['D-46', 'D-50', 'FR-PPL-09']
    },
    html() {
      const cf6 = D.circle ? D.circle.filter(P.COFFEE_PICKS.slice()) : null;
      const picks = cf6 && cf6.effective ? cf6.ids : P.COFFEE_PICKS;
      const inv = Object.keys(S.invited).length;
      const pts = P.COFFEE_POINTS.filter(x => x.tariffs.indexOf(F.ME.tariff) >= 0);
      const rows = picks.map(id => personRow(person(id), { acts: coffeeActs(id) })).join('');
      return '<div class="scr">' +
        D.head(Object.assign({ eyebrow: esc(F.NOW.dateLong), title: 'Предметный кофе', sub: 'Подборка дня для знакомства', paren: paren('подбор выполняется автоматически') }, backOf('F1'))) +
        '<div class="ppl-body">' +
        '<div class="ppl-kpis"><div class="kpi-cell"><div class="k">В подборке</div><div class="v">' + picks.length + '</div></div>' +
        '<div class="kpi-cell"><div class="k">Приглашено</div><div class="v">' + inv + '</div></div>' +
        '<div class="kpi-cell"><div class="k">Ожидают ответа</div><div class="v">' + (F.MEET4 ? F.MEET4.pendingOut().count : 0) + '<span class="k"> из ' + (F.MEET4 ? F.MEET4.pendingOut().max : 5) + '</span></div></div></div>' +
        '<div class="banner info">' + icon('pin') + '<div class="cap"><b>Точки для кофе по вашему тарифу:</b> ' + esc(pts.map(x => x.name + ' (' + x.note + ')').join('; ')) + '</div></div>' +
        (D.circle ? D.circle.bar() : '') + (cf6 && cf6.thin ? D.circle.thin() : '') +
        '<div class="ppl-box"><div class="ppl-list">' + rows + '</div></div>' +
        '<div class="ppl-note">Подборка пересчитывается каждый день. Каждый человек показан с причиной; числовых оценок совпадения нет.</div>' +
        '<button class="btn btn-ghost btn-block" data-go="F5">Мои заявки</button>' +
        '</div></div>';
    }
  });
  D.action('cof-ask', el => {
    const pid = el.dataset.arg, p = person(pid), pt = coffeePoint(pid);
    if (coffeeSent(pid)) { return; }
    const po = F.MEET4 ? F.MEET4.pendingOut() : { count: 0, max: 5 };
    const full = po.count >= po.max;
    confirmSheet({
      title: 'Пригласить на кофе?',
      body: '<div class="ppl-sheet-sum"><div class="ppl-dl">' + sumRow('Кого', p.name + ' · ' + p.company) + sumRow('Где', pt.name + ' · зона «' + (F.MEET4 ? F.MEET4.zoneName(coffeeZone(pid)) : '') + '»') + sumRow('Откуда заявка', 'Предметный кофе') + '</div></div>' +
        (full ? '<div class="banner warn">' + icon('alert') + '<div class="cap">Лимит ожидающих заявок исчерпан: ' + po.count + ' из ' + po.max + '.</div></div>'
              : '<div class="ppl-note">Приглашение уйдёт сразу как заявка «по месту» в ближайшие окна, ответ придёт уведомлением.</div>'),
      ok: 'Пригласить', act: 'cof-do', arg: pid, disabled: full
    });
  });
  D.action('cof-do', el => {
    const pid = el.dataset.arg, p = person(pid);
    if (coffeeSent(pid)) { D.closeSheet(); return; }
    const r = F.MEET4.coffee(pid, { zone: coffeeZone(pid), source: 'coffee' });
    D.closeSheet();
    if (r && r.ok) {
      S.invited[pid] = true;
      D.rerender(); D.toast('Приглашение отправлено: ' + p.name);
    } else {
      D.rerender(); D.toast('Не удалось отправить приглашение на кофе');
    }
  });

  /* ================= F7 «QR-визитка» ================= */

  D.register('F7', {
    tab: 'F1',
    meta: {
      title: 'F7 · QR-визитка',
      role: 'Гость, участник',
      fr: ['FR-PPL-07', 'FR-PROF-08'],
      ac: ['AC-PPL-02'],
      what: [
        'Показ моей визитки как QR и переход к сканированию чужой.',
        'Переключатели «что передавать при сканировании»: имя, компания, Telegram, Instagram, телефон; у каждого поля значение из профиля и уровень видимости из «Приватности» (S7), незаполненное поле недоступно.',
        'Ссылки на «Мои контакты» и на настройки видимости в «Приватности».'
      ],
      rules: [
        'Передаются только включённые поля; скрытые в скан не попадают.',
        'QR живёт 60 секунд и обновляется; скриншот не принимается.',
        'Сканирование создаёт контакт только при согласии второй стороны; экспонент при сканировании видит профиль по вашим настройкам видимости (D-47); если согласие на передачу контактов выключено, показано предупреждение.'
      ],
      depends: ['D-09', 'D-47', 'токены QR']
    },
    html(ctx) {
      const st = ctx.state;
      st.fields = st.fields || { name: true, company: true, tg: true, ig: false, phone: false };
      const f = st.fields;
      const items = [['name', 'Имя и фамилия', 'name', myVal('name')], ['company', 'Компания и должность', 'company', myVal('company')],
        ['tg', 'Telegram', 'telegram', myVal('telegram')], ['ig', 'Instagram', 'instagram', myVal('instagram')], ['phone', 'Телефон', 'telegram', F.ME.phone]];
      const rows = items.map(r => {
        const has = !!r[3], lvl = r[0] === 'phone' ? 'meeting' : myVis(r[2]);
        return '<label class="toggle-row" style="cursor:pointer"><div><div class="tr-title" style="font-weight:600;font-size:14px">' + r[1] + '</div>' +
          '<div class="tr-sub">' + (has ? esc(r[3]) + ' · ' : 'не заполнено · ') + esc(VIS[lvl]) + '</div></div>' +
          '<span class="toggle"><input type="checkbox" data-f7f="' + r[0] + '"' + (has && f[r[0]] ? ' checked' : '') + (has ? '' : ' disabled') + '><span class="tr"></span></span></label>';
      }).join('');
      return '<div class="scr">' +
        D.head(Object.assign({ eyebrow: 'Контакты', title: 'Моя визитка', sub: 'Обмен без поиска в каталоге', paren: paren('покажите код или сканируйте чужой') }, backOf('F1'))) +
        '<div class="ppl-body">' +
        '<div class="qr-box"><div class="qr" data-qr="f7" style="width:150px;height:150px"></div>' +
        '<div class="qr-caption">' + esc(F.ME.name) + ' · ' + esc(F.ME.company) + '</div>' +
        '<div class="cap">код обновляется каждые 60 секунд</div></div>' +
        (!myConsent('scan') ? '<div class="banner warn">' + icon('alert') + '<div class="cap"><b>Передача контактов экспонентам выключена.</b> Экспонент при сканировании не получит ваш профиль. <button class="ppl-inline" data-go="L6">Включить в «Приватности»</button></div></div>' : '') +
        (!myConsent('profile') ? '<div class="banner warn">' + icon('alert') + '<div class="cap"><b>Профиль скрыт от участников.</b> Вас нет в каталоге, поэтому при обмене визитками человек увидит только выбранные ниже поля. <button class="ppl-inline" data-go="L6">Изменить в «Приватности»</button></div></div>' : '') +
        '<div class="card"><div class="cap" style="margin-bottom:4px">Что передавать при сканировании</div>' + rows + '</div>' +
        '<div class="banner info">' + icon('eye') + '<div class="cap">Остальные поля видны по уровням видимости, которые вы задали. <button class="ppl-inline" data-go="L6">Настроить в «Приватности»</button></div></div>' +
        '<button class="btn btn-primary btn-block" data-go="J1">Сканировать визитку</button>' +
        '<button class="btn btn-ghost btn-block" data-go="F8">Мои контакты · ' + P.CONTACTS.length + '</button>' +
        '</div></div>';
    },
    mount(host) {
      const el = host.querySelector('[data-qr="f7"]');
      if (el) { el.innerHTML = qrPat('visit-' + F.ME.patronymic, 150); }
      host.querySelectorAll('[data-f7f]').forEach(inp => inp.addEventListener('change', () => {
        D.st('F7').fields[inp.dataset.f7f] = inp.checked;
        D.toast('Передача поля ' + (inp.checked ? 'включена' : 'выключена'));
      }));
    }
  });
  /* код-нативный узор QR (как в L1): декоративный */
  function qrPat(seed, px) {
    const N = 21, cell = px / N;
    let h = 2166136261;
    for (let i = 0; i < seed.length; i++) { h ^= seed.charCodeAt(i); h = Math.imul(h, 16777619); }
    let out = '<rect width="' + px + '" height="' + px + '" fill="#fff"/>';
    const bit = (x, y) => { h = (h * 1103515245 + 12345 + x * 97 + y * 31) >>> 0; return (h >>> 8) % 5 < 2; };
    const finder = (fx, fy) => {
      for (let y = 0; y < 7; y++) {
        for (let x = 0; x < 7; x++) {
          const edge = x === 0 || x === 6 || y === 0 || y === 6, core = x >= 2 && x <= 4 && y >= 2 && y <= 4;
          if (edge || core) { out += '<rect x="' + ((fx + x) * cell).toFixed(1) + '" y="' + ((fy + y) * cell).toFixed(1) + '" width="' + cell.toFixed(1) + '" height="' + cell.toFixed(1) + '"/>'; }
        }
      }
    };
    for (let y = 0; y < N; y++) {
      for (let x = 0; x < N; x++) {
        const inF = (x < 8 && y < 8) || (x > N - 9 && y < 8) || (x < 8 && y > N - 9);
        if (!inF && bit(x, y)) { out += '<rect x="' + (x * cell).toFixed(1) + '" y="' + (y * cell).toFixed(1) + '" width="' + cell.toFixed(1) + '" height="' + cell.toFixed(1) + '"/>'; }
      }
    }
    finder(0, 0); finder(N - 7, 0); finder(0, N - 7);
    return '<svg viewBox="0 0 ' + px + ' ' + px + '" width="' + px + '" height="' + px + '" shape-rendering="crispEdges" aria-label="Демонстрационный QR-узор">' + out + '</svg>';
  }

  /* ================= F8 «Мои контакты» ================= */

  function tagLabel(id) { const t = P.CONTACT_TAGS.filter(x => x.id === id)[0]; return t ? t.label : ''; }
  D.register('F8', {
    tab: 'F1',
    meta: {
      title: 'F8 · Мои контакты',
      role: 'Гость, участник',
      fr: ['FR-PPL-07', 'FR-MEET-11'],
      ac: ['AC-PPL-02'],
      what: [
        'Контакты, собранные за фестиваль: имя, компания, метка следующего шага, заметка, где познакомились, дата напоминания.',
        'Фильтр по меткам «Написать», «Договориться о встрече», «Отправить материалы», «Просто знакомство»; метку можно сменить.',
        'Сохранённые из карточек люди и выгрузка контактов по кнопке.'
      ],
      rules: [
        'Контакт появляется только при взаимном согласии на обмен или после встречи.',
        'Метки и заметки видны только вам и не передаются третьим лицам; метки обозначают следующий шаг, а не оценку человека.',
        'Выгрузка в vCard и CSV выполняется по вашему действию, без фоновой отправки.'
      ],
      depends: ['D-47', 'FR-MEET-11']
    },
    html(ctx) {
      const st = ctx.state;
      st.f = st.f || 'all';
      const chip = (id, label, n) => '<button class="chip' + (st.f === id ? ' on' : '') + '" data-act="f8-filter" data-arg="' + id + '">' + esc(label) + (n != null ? ' · ' + n : '') + '</button>';
      const chips = chip('all', 'Все', P.CONTACTS.length) + P.CONTACT_TAGS.map(t => chip(t.id, t.label, P.CONTACTS.filter(c => c.tag === t.id).length)).join('');
      const list = P.CONTACTS.filter(c => st.f === 'all' || c.tag === st.f);
      const rows = list.map(c => {
        const p = person(c.pid);
        return '<div class="ppl-row"><button class="ppl-main" data-go="F2/' + c.pid + '">' + avatar(p.name, 'sm') +
          '<span class="ppl-t"><span class="ppl-name">' + esc(p.name) + '</span><span class="ppl-role">' + esc(p.role) + ' · ' + esc(p.company) + '</span>' +
          '<span class="ppl-role">' + esc(c.note) + '</span><span class="ppl-role">' + esc(c.when) + '</span></span><span class="ppl-chev">' + icon('chevR') + '</span></button>' +
          '<div class="ppl-tags"><button class="ppl-link" data-act="f8-tag" data-arg="' + c.id + '" aria-label="Метка: ' + esc(tagLabel(c.tag)) + ', сменить">' + icon('list') + 'Метка: ' + esc(tagLabel(c.tag)) + '</button>' +
          (c.remind ? '<span class="tag">' + icon('clock') + esc(c.remind) + '</span>' : '') + '</div></div>';
      }).join('');
      const contactIds = P.CONTACTS.map(c => c.pid);
      const savedIds = Object.keys(S.saved).filter(id => contactIds.indexOf(id) < 0 && person(id));
      return '<div class="scr">' +
        D.head(Object.assign({ eyebrow: 'Контакты', title: 'Мои контакты', sub: P.CONTACTS.length + ' ' + plural(P.CONTACTS.length, PEOPLE_FORMS) + ' · по согласию', paren: paren('заметки и метки видны только вам') }, backOf('F1'))) +
        '<div class="chip-rail ppl-links">' + chips + '</div>' +
        '<div class="ppl-body">' +
        (rows ? '<div class="ppl-box"><div class="ppl-list">' + rows + '</div></div>' :
          '<div class="card ppl-empty"><div class="e-title">С такой меткой контактов нет</div><div class="e-text">Выберите другую метку или покажите все контакты.</div><button class="btn btn-secondary btn-sm" data-act="f8-filter" data-arg="all">Показать все</button></div>') +
        (savedIds.length ? '<div class="ppl-sec">Сохранённые</div><div class="ppl-box"><div class="ppl-list">' + savedIds.map(id => personRow(person(id), { why: 'сохранён вами из карточки' })).join('') + '</div></div>' : '') +
        '<button class="btn btn-secondary btn-block" data-act="f8-export">' + icon('download') + 'Выгрузить контакты</button>' +
        '<button class="btn btn-ghost btn-block" data-go="M6">Контакты после события</button>' +
        '</div></div>';
    }
  });
  D.action('f8-filter', el => { D.st('F8').f = el.dataset.arg; D.rerender(); });
  D.action('f8-export', () => D.toast('Файл контактов сформирован (в демо загрузка не выполняется)'));
  D.action('f8-tag', el => {
    const c = P.CONTACTS.filter(x => x.id === el.dataset.arg)[0], p = person(c.pid);
    D.openSheet('<div class="sheet-title">Метка</div><div class="ppl-note" style="margin-bottom:6px">' + esc(p.name) + ': что дальше. Метка видна только вам.</div><div class="ppl-opts">' +
      P.CONTACT_TAGS.map(t => '<button class="ppl-opt' + (c.tag === t.id ? ' on' : '') + '" data-act="f8-tag-set" data-arg="' + c.id + '|' + t.id + '"><span>' + esc(t.label) + '</span>' + (c.tag === t.id ? icon('check') : '') + '</button>').join('') + '</div>');
  });
  D.action('f8-tag-set', el => {
    const a = el.dataset.arg.split('|'), c = P.CONTACTS.filter(x => x.id === a[0])[0];
    c.tag = a[1]; D.closeSheet(); D.rerender(); D.toast('Метка: ' + tagLabel(c.tag));
  });

  /* ================= F9 «Спикеры» ================= */

  function f9ListHTML(f) {
    const q = P.norm(f.q || '');
    const expLine = sp => (sp.expertise || []).map(t => F.dict.name('TASKS', t)).join(' ');
    let keys = Object.keys(F.SPEAKERS);
    if (f.task !== 'all') { keys = keys.filter(k => (F.SPEAKERS[k].expertise || []).indexOf(f.task) >= 0); }
    if (q) { keys = keys.filter(k => { const p = F.SPEAKERS[k]; return P.norm(p.name + ' ' + p.company + ' ' + p.role + ' ' + expLine(p)).indexOf(q) >= 0; }); }
    keys.sort((a, b) => F.SPEAKERS[a].name.localeCompare(F.SPEAKERS[b].name, 'ru'));
    if (!keys.length) {
      return '<div class="card ppl-empty"><div class="e-title">Никого не нашли</div><div class="e-text">Измените запрос или снимите фильтр задачи.</div></div>';
    }
    return '<div class="ppl-count"><span>' + keys.length + ' ' + plural(keys.length, PEOPLE_FORMS) + '</span></div><div class="ppl-box"><div class="list">' + keys.map(k => {
      const p = F.SPEAKERS[k], ns = F.speakerSessions(k).length, mw = F.mentorWindows(k).length;
      const exps = (p.expertise || []).map(t => '<span class="tag accent">' + esc(F.dict.name('TASKS', t)) + '</span>').join(' ');
      return '<button class="row clickable" data-go="C5/' + k + '">' + avatar(p.name, 'sm') + '<div class="grow">' +
        '<div class="r-title">' + esc(p.name) + (mw ? ' <span class="tag">ментор</span>' : '') + '</div>' +
        '<div class="r-sub">' + esc(p.role) + ' · ' + esc(p.company) + '</div>' +
        '<div class="sess-meta" style="margin-top:4px">' + exps +
        '<span class="cap">' + ns + ' ' + plural(ns, ['сессия', 'сессии', 'сессий']) + ' · ' + (mw ? mw + ' ' + plural(mw, ['окно', 'окна', 'окон']) + ' менторства' : 'без менторства') + '</span></div></div>' + icon('chevR') + '</button>';
    }).join('') + '</div></div>';
  }
  D.register('F9', {
    tab: 'F1',
    meta: {
      title: 'F9 · Спикеры',
      role: 'Гость, участник',
      fr: ['FR-PROG-07', 'FR-PPL-01', 'FR-PPL-11'],
      ac: ['AC-PPL-07'],
      what: [
        'Сегмент «Спикеры» вкладки «Участники»: имя, роль, компания, задачи экспертизы, число сессий и менторских окон.',
        'Менторы отмечены тегом; запись к ментору — в карточке спикера (C5) и в виде «Менторские» (D1). В подзаголовке: сколько менторов и сколько менторских окон (по данным окон, а не по числу менторов).',
        'Поиск по имени, компании и роли; фильтр по задачам; тот же ряд ссылок, что на F1.'
      ],
      rules: [
        'Спикер без сессий не показывается: каталог строится по связям с программой.',
        'Оптимум в деловой программе не выступает (D-41): спикеров этого тарифа в демо нет.',
        'Все люди и компании вымышленные.'
      ],
      depends: ['D-36', 'D-41']
    },
    html(ctx) {
      const st = ctx.state;
      const f = st.f || (st.f = { task: 'all', q: '' });
      const chips = ['all'].concat(F.dict.TASKS.map(t => t.id)).map(l =>
        '<button class="chip' + (f.task === l ? ' on' : '') + '" data-act="f9-task" data-arg="' + esc(l) + '">' + (l === 'all' ? 'Все задачи' : esc(F.dict.name('TASKS', l))) + '</button>').join('');
      const keys = Object.keys(F.SPEAKERS), n = keys.length;
      const mentors = keys.filter(k => F.mentorWindows(k).length).length, wins = keys.reduce((a, k) => a + F.mentorWindows(k).length, 0);
      return '<div class="scr">' +
        D.head({ eyebrow: 'Участники', title: 'Спикеры', sub: n + ' ' + plural(n, PEOPLE_FORMS) + ' · ' + mentors + ' ' + plural(mentors, ['ментор', 'ментора', 'менторов']) + ', ' + wins + ' ' + plural(wins, ['окно', 'окна', 'окон']), paren: paren('запись к ментору: в карточке спикера') }) +
        D.segbar(SEG, 'F9') + linksRail() +
        '<div class="ppl-body">' +
        '<div class="ppl-search">' + icon('search') + '<input class="input" type="search" id="f9-q" placeholder="Имя, компания, роль" value="' + esc(f.q || '') + '" aria-label="Поиск спикера"></div>' +
        '<div class="chip-rail ppl-flt">' + chips + '</div>' +
        '<div class="ppl-wrap" id="f9-wrap">' + f9ListHTML(f) + '</div>' +
        '</div></div>';
    },
    mount(host) {
      const inp = host.querySelector('#f9-q');
      if (inp) {
        inp.addEventListener('input', () => {
          const f = D.st('F9').f; f.q = inp.value;
          const w = host.querySelector('#f9-wrap'); if (w) { w.innerHTML = f9ListHTML(f); }
        });
      }
    }
  });
  D.action('f9-task', el => { D.st('F9').f.task = el.dataset.arg; D.rerender(); });
})();
