/* «Круг общения»: FIX.logic.circle.apply(viewer, candidates, settings, params).
   Договор: qa/v4/LOGIC_API.md, раздел 2. Правила: DEV-05 раздел 7, RW-CIRC-01…05, D-47, D-75, RW-LEG-06, RW-PROF-09.
   Чистая функция: без DOM, хранилища, Math.random и Date; входные объекты не меняются.

   Настройка зрителя (RW-CIRC-01): settings = { tickets: 'all' | набор из optimum, business, first,
   scale: 'all' | 'up' («мой и выше») | 'mine' («только мой»), confirmThin: bool }.
   Кандидат: { id, tariff, mainTariff?, scale?, showScale?, scaleGap? } либо полный профиль (масштаб берётся из карточки бизнеса).
   Результат: { visible: id[], hidden: n, thin: bool, effective: bool, lowered: id[] }; значение масштаба наружу не отдаётся,
   внутри используется только id диапазона (s1…s6, D-47).

   Что и по какому правилу:
   1. Фильтр по билету: считается по тарифу кандидата. Спутник входит в категорию основного участника (mainTariff);
      если она неизвестна, при фильтре по билету такой кандидат скрыт, при «все» виден.
   2. Фильтр по масштабу: кандидат учитывается, только если включил «Показывать мой масштаб при подборе круга» (showScale, RW-CIRC-03).
      Остальные при фильтре по масштабу скрыты, при «все» видны. «Мой и выше» — диапазон не ниже диапазона зрителя,
      «только мой» — тот же. Порядок диапазонов — порядок словаря масштаба. Если у зрителя масштаб неизвестен, фильтр по масштабу
      не применяется (допущение: DEV-05 этот случай не описывает), фильтр по билету работает как обычно.
   3. Порог (D-75): если подходящих людей меньше circle.min_group, thin = true («в этом круге мало участников, расширьте»),
      и фильтр не применяется к выдаче (effective = false, видны все), пока человек не подтвердит (confirmThin = true) или не расширит круг.
      Порог относится к кругу в целом (билет и масштаб вместе).
   4. Достоверность (RW-PROF-09, RW-CIRC-04): диапазон считается заявленным; если открытые данные расходятся с ним на scaleGap диапазонов,
      равное или большее circle.scale_gap_min (по умолчанию 2), вес записи в фильтре по масштабу ×0,5: такие люди идут после остальных
      в visible и перечислены в lowered (для лога подбора, в интерфейсе ярлыков нет).
   5. Зритель всегда виден себе и не входит ни в hidden, ни в подсчёт порога (его записи в ленте не скрываются).
   6. Потребители (RW-CIRC-02): круг применяется к ленте (кроме закреплённого «Важного»), списку «Участники», «Предметному кофе»,
      блоку «Могу помочь» и «Кто идёт»; не применяется к программе, новостям и доступу к функциям — реестр CONSUMERS. */
(function () {
  'use strict';
  var FIX = window.FIX = window.FIX || {};
  var L = FIX.logic = FIX.logic || {};

  var TICKET_ORDER = ['optimum', 'business', 'first'];
  var TICKET_NAME = { optimum: 'Оптимум', business: 'Бизнес', first: 'Первый класс' };
  var RU = { 'Оптимум': 'optimum', 'Бизнес': 'business', 'Первый класс': 'first', 'Спутник': 'companion' };
  var ANY_TARIFF = ['optimum', 'business', 'first', 'companion'];
  var SCALE_ALIAS = { all: 'all', up: 'up', mine: 'mine', mine_up: 'up', mine_and_up: 'up', my_and_up: 'up', mineup: 'up',
    only_mine: 'mine', my: 'mine', same: 'mine' };
  var SCALE_ORDER_DEFAULT = ['s1', 's2', 's3', 's4', 's5', 's6'];
  /* потребители круга (RW-CIRC-02) */
  var CONSUMERS = {
    applied: ['feed', 'people', 'coffee', 'help', 'attendance'],
    exempt: ['program', 'news', 'access', 'pinned_important']
  };

  function param(params, key, def) {
    var P = params || L.params;
    try {
      var v = P.get(key);
      return v === undefined ? def : v;
    } catch (e) {
      return def;
    }
  }

  /* порядок диапазонов масштаба — из словаря фикстур; settings.scaleOrder имеет приоритет */
  function fromFixturesScaleOrder() {
    var d = FIX.DICT && FIX.DICT.SCALE;
    return Array.isArray(d) && d.length ? d.map(function (e) { return e.id; }) : SCALE_ORDER_DEFAULT.slice();
  }

  function normTariff(t) {
    if (RU[t]) { return RU[t]; }
    return ANY_TARIFF.indexOf(t) >= 0 ? t : null;
  }

  /* настройка круга в виде, с которым работает apply (RW-CIRC-01) */
  function normalize(s) {
    var out = { tickets: 'all', scale: 'all', confirmThin: false };
    if (!s || typeof s !== 'object') { return out; }
    if (Array.isArray(s.tickets)) {
      var set = [];
      s.tickets.forEach(function (t) {
        var code = normTariff(t);
        if (TICKET_ORDER.indexOf(code) >= 0 && set.indexOf(code) < 0) { set.push(code); }
      });
      /* пустой набор и все три категории — то же, что «все» */
      if (set.length > 0 && set.length < TICKET_ORDER.length) {
        out.tickets = TICKET_ORDER.filter(function (t) { return set.indexOf(t) >= 0; });
      }
    }
    if (SCALE_ALIAS[s.scale]) { out.scale = SCALE_ALIAS[s.scale]; }
    out.confirmThin = s.confirmThin === true;
    return out;
  }

  /* id диапазона масштаба человека: поле scale либо основная (или первая) карточка бизнеса */
  function scaleOf(p) {
    if (!p) { return null; }
    if (typeof p.scale === 'string' && p.scale) { return p.scale; }
    var bs = Array.isArray(p.businesses) ? p.businesses : [];
    var withScale = bs.filter(function (b) { return b && typeof b.scale === 'string' && b.scale; });
    var main = withScale.filter(function (b) { return b.main; })[0] || withScale[0];
    return main ? main.scale : null;
  }

  /* категория билета кандидата для фильтра: Спутник — категория основного участника, иначе null */
  function ticketCategory(c) {
    var t = normTariff(c.tariff);
    if (t === 'companion') {
      var m = normTariff(c.mainTariff);
      return TICKET_ORDER.indexOf(m) >= 0 ? m : null;
    }
    return TICKET_ORDER.indexOf(t) >= 0 ? t : null;
  }

  /* apply: см. шапку файла. Неверный вызов (нет зрителя, кандидаты не массив) бросает исключение, бизнес-случаи — нет */
  function apply(viewer, candidates, settings, params) {
    if (!viewer || typeof viewer !== 'object') { throw new Error('circle.apply: не передан зритель'); }
    if (!Array.isArray(candidates)) { throw new Error('circle.apply: кандидаты должны быть массивом'); }
    var st = normalize(settings);
    var minGroup = Number(param(params, 'circle.min_group', 10));
    var gapMin = Number(param(params, 'circle.scale_gap_min', 2));
    var order = settings && Array.isArray(settings.scaleOrder) && settings.scaleOrder.length ? settings.scaleOrder : fromFixturesScaleOrder();
    var rank = function (id) { return id ? order.indexOf(id) : -1; };
    var viewerRank = rank(scaleOf(viewer));

    var ticketsActive = st.tickets !== 'all';
    var scaleApplicable = st.scale !== 'all' && viewerRank >= 0;
    var active = ticketsActive || scaleApplicable;

    var seen = Object.create(null);
    var entries = [];
    var matchedCount = 0;
    candidates.forEach(function (c, idx) {
      if (!c || typeof c.id !== 'string' || seen[c.id]) { return; }
      seen[c.id] = true;
      if (c.id === viewer.id) { entries.push({ id: c.id, idx: idx, ok: true, w: 1 }); return; }
      var ok = true, w = 1;
      if (ticketsActive) {
        var cat = ticketCategory(c);
        ok = cat !== null && st.tickets.indexOf(cat) >= 0;
      }
      if (ok && scaleApplicable) {
        var r = rank(scaleOf(c));
        ok = c.showScale === true && r >= 0 && (st.scale === 'mine' ? r === viewerRank : r >= viewerRank);
        if (ok && Number(c.scaleGap) >= gapMin) { w = 0.5; }
      }
      if (ok) { matchedCount++; }
      entries.push({ id: c.id, idx: idx, ok: ok, w: w });
    });

    var thin = active && matchedCount < minGroup;
    var effective = active && !(thin && !st.confirmThin);
    var visible, hidden = 0, lowered = [];
    if (!effective) {
      visible = entries.map(function (e) { return e.id; });
    } else {
      var shown = entries.filter(function (e) { return e.ok; });
      /* стабильно: сначала полный вес, затем сниженный; внутри — порядок входа */
      shown.sort(function (a, b) { return b.w - a.w || a.idx - b.idx; });
      visible = shown.map(function (e) { return e.id; });
      lowered = shown.filter(function (e) { return e.w < 1; }).map(function (e) { return e.id; });
      hidden = entries.length - shown.length;
    }
    return { visible: visible, hidden: hidden, thin: thin, effective: effective, lowered: lowered };
  }

  /* predicate: функция id → проходит ли человек круг зрителя (для ctx.circleOk у ленты, «Могу помочь» и «Кто идёт»);
     пока круг не действует, проходят все, зритель проходит всегда */
  function predicate(viewer, candidates, settings, params) {
    var r = apply(viewer, candidates, settings, params);
    if (!r.effective) { return function () { return true; }; }
    var set = Object.create(null);
    r.visible.forEach(function (id) { set[id] = true; });
    set[viewer.id] = true;
    return function (id) { return set[id] === true; };
  }

  function joinNames(list) {
    if (list.length <= 1) { return list.join(''); }
    return list.slice(0, -1).join(', ') + ' и ' + list[list.length - 1];
  }

  /* чип включённого круга (RW-CIRC-05): «Круг: Бизнес, мой масштаб и выше»; круг «все» — null */
  function chip(settings) {
    var st = normalize(settings);
    var parts = [];
    if (st.tickets !== 'all') { parts.push(joinNames(st.tickets.map(function (t) { return TICKET_NAME[t]; }))); }
    if (st.scale === 'up') { parts.push('мой масштаб и выше'); }
    if (st.scale === 'mine') { parts.push('только мой масштаб'); }
    if (!parts.length) { return null; }
    return { text: 'Круг: ' + parts.join(', '), tickets: st.tickets, scale: st.scale };
  }

  /* применяется ли круг к потребителю (RW-CIRC-02); неизвестный потребитель не входит в реестр — круг не применяется */
  function appliesTo(consumer) { return CONSUMERS.applied.indexOf(consumer) >= 0; }

  L.circle = {
    apply: apply,
    predicate: predicate,
    chip: chip,
    normalize: normalize,
    scaleOf: scaleOf,
    appliesTo: appliesTo,
    CONSUMERS: JSON.parse(JSON.stringify(CONSUMERS))
  };
})();
