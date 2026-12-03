/* База знаний помощника «i» (волна 3, пакет C2): FIX.KB — статьи с источником и датой проверки, группы, примеры, справочник питания,
   контакт службы заботы; FIX.KB_UNANSWERED — вопросы без ответа (в сохранение, видны в консоли «База знаний»).
   Сопоставляет вопрос со статьёй модуль demo/js/logic/kb.js (FIX.logic.kb.answer); здесь только данные и функции сборки текста.
   Договор: qa/v4/W3C_PURE_BRIEF.md, раздел 2; критерии: qa/v4/W3C_ACCEPTANCE.md, пункты 11–16 и контрольные вопросы.

   Правила данных:
   1. Статья: { id, group, q, alts, keys, text, source: { kind, ref, label }, verified, actions?, flag? }. keys — слова-ключи (синонимы через «|»,
      основа — первые пять букв), text — строка или функция (ctx) → строка; ctx собирает FIX.logic.kb.makeCtx().
   2. Числа, часы, названия мест, коды доступа и сроки берутся из данных демо и параметров на момент вопроса (ctx.FIX, ctx.params), в текст
      вручную не вписываются. Исключения — фиксированные решения заказчика (kind: 'decision'), справочник питания и контакт службы заботы:
      они вымышленные и помечены «демонстрационные данные».
   3. Вместимость залов в ответах не называется (D-67). Баллы, рейтинг, мерч и «Собрать стол» не упоминаются, пока флаги выключены;
      статья про них получит поле flag и появится вместе с флагом (W5).
   4. source.ref — для консоли и сверки (файл, номер решения D-xx, поле данных, параметр); source.label — подпись для участника в строке
      «Источник: …»; внутренние коды в текст ответа не попадают.
   Не отвечаем (в источниках нет, ответ «Я пока не знаю»): передача билета другому, парковка и дорога, баллы при выключенном флаге,
   время обеда (обеденного пункта и перерыва в данных нет). */
(function () {
  'use strict';
  var FIX = window.FIX = window.FIX || {};
  var V = '03.12.2026';

  /* ---------- помощники сборки текста ---------- */

  var TNAME = { optimum: 'Оптимум', business: 'Бизнес', first: 'Первый класс', companion: 'Спутник' };
  var MONTH = { '02': 'февраля', '03': 'марта', '01': 'января' };
  var STATUS = { suggested: 'предложено', accepted: 'принято', booked: 'запись подтверждена' };

  function ru(n, f) {
    var a = Math.abs(n) % 100, b = a % 10;
    if (a > 10 && a < 20) { return f[2]; }
    if (b > 1 && b < 5) { return f[1]; }
    return b === 1 ? f[0] : f[2];
  }
  /* 120 → «2 часа», 15 → «15 минут», 90 → «90 минут» */
  function dur(m) {
    m = Number(m) || 0;
    if (m > 0 && m % 60 === 0) { var h = m / 60; return h + ' ' + ru(h, ['час', 'часа', 'часов']); }
    return m + ' ' + ru(m, ['минута', 'минуты', 'минут']);
  }
  function dayWord(day) {
    var p = String(day).split('.');
    return Number(p[0]) + ' ' + (MONTH[p[1]] || p[1]);
  }
  function pick(list, id) { return (list || []).filter(function (x) { return x && x.id === id; })[0] || null; }
  function hallOf(ctx, id) { return pick(ctx.halls, id); }
  function hallPlace(ctx, id) {
    var h = hallOf(ctx, id);
    return h ? h.name + ' (' + h.place + ')' : '';
  }
  function quota(ctx) { return Number(ctx.params.get('tariff.optimum.mentor_quota')) || 0; }
  function points(ctx) { return (ctx.FIX.PPL && ctx.FIX.PPL.COFFEE_POINTS) || []; }
  function point(ctx, id) { return pick(points(ctx), id); }
  function myTariff(ctx) { return ctx.access.normTariff(ctx.me.tariff); }
  function sessionStart(ctx, s) { return ctx.time.abs(s.day, s.time); }
  function sessionEnd(ctx, s) { return sessionStart(ctx, s) + (Number(s.dur) || 0); }
  function can(ctx, s) { return ctx.access.can(ctx.me.tariff, s, ctx.params).ok; }
  function mapAction(ctx, hallId) {
    var h = hallOf(ctx, hallId);
    return h && h.pinId ? [{ label: 'Показать на карте', act: 'go', arg: 'E3/' + h.pinId }] : [{ label: 'Показать на карте', act: 'go', arg: 'E1' }];
  }

  /* ---------- билет и гостиные ---------- */

  function codesOpen(ctx, t) {
    var TB = ctx.access.TABLE, LB = ctx.FIX.ACCESS_LABEL || {};
    return Object.keys(TB).filter(function (c) { return c !== 'all' && TB[c].indexOf(t) >= 0; }).map(function (c) { return '«' + (LB[c] || c) + '»'; });
  }
  function loungesOpenFor(ctx, t) { return ctx.access.TABLE.biz_fc.indexOf(t) >= 0; }
  function loungeLine(ctx, t) {
    if (loungesOpenFor(ctx, t)) {
      var lp = point(ctx, 'lounge');
      return 'Экспертные и менторские гостиные: запись открыта.' + (lp ? ' ' + lp.name + ': ' + lp.note + '.' : '');
    }
    var q = quota(ctx);
    return 'Экспертные и менторские гостиные: ' + (q > 0 ? 'запись открыта по квоте, не больше ' + q + ' ' + ru(q, ['записи', 'записей', 'записей']) + ' за фестиваль.' : 'запись закрыта.');
  }
  function ticketText(ctx, t, subject) {
    var extra = codesOpen(ctx, t);
    return subject + ' открывает все сессии «для всех билетов»' + (extra.length ? ' и сессии ' + extra.join(', ') : '') + '. ' + loungeLine(ctx, t);
  }

  /* ---------- «сейчас»: пути, ближайшие пункты, планировщик ---------- */

  var memo = typeof WeakMap === 'function' ? new WeakMap() : null;
  function memoized(ctx, key, fn) {
    if (!memo || !ctx || typeof ctx !== 'object') { return fn(); }
    var m = memo.get(ctx);
    if (!m) { m = {}; memo.set(ctx, m); }
    if (!(key in m)) { m[key] = fn(); }
    return m[key];
  }

  /* ближайший после «сейчас» пункт пути (дела не считаются: это короткие поручения, а не места) */
  function nextItem(ctx) {
    var best = null;
    (ctx.pathItems || []).forEach(function (p) {
      if (!p || p.type === 'task' || ['suggested', 'accepted', 'booked'].indexOf(p.status) < 0) { return; }
      var st = ctx.time.abs(p.day, p.time);
      if (st <= ctx.nowAbs) { return; }
      if (!best || st < best.st || (st === best.st && p.id < best.p.id)) { best = { p: p, st: st }; }
    });
    return best ? best.p : null;
  }
  /* принятый или подтверждённый пункт пути (не дело), который идёт в минуту t */
  function busyAt(ctx, t) {
    var hit = null;
    (ctx.pathItems || []).forEach(function (p) {
      if (!p || p.type === 'task' || ['accepted', 'booked'].indexOf(p.status) < 0) { return; }
      var a = ctx.time.abs(p.day, p.time);
      if (a <= t && t < a + (Number(p.dur) || 0) && (!hit || a < ctx.time.abs(hit.day, hit.time))) { hit = p; }
    });
    return hit;
  }
  function itemLine(ctx, p) {
    var h = p.hall ? hallOf(ctx, p.hall) : null;
    return ctx.time.hhmm(ctx.time.abs(p.day, p.time)) + ' · ' + p.title + ' — ' + (h ? h.name + ', ' + h.place : (p.place || 'место уточняется'));
  }

  /* до трёх вариантов «через час»: пункты плана «Баланс» от «сейчас», не пересекающиеся с уже принятыми или записанными пунктами пути.
     Окно «через час» — начало не раньше чем через 30 и не позже чем через 150 минут; если вариантов меньше трёх, добираются ближайшие следующие */
  function hourOptions(ctx) {
    return memoized(ctx, 'hour', function () {
      if (!ctx.profile || !ctx.path) { return []; }
      var day = ctx.time.dayOf(ctx.nowAbs);
      var plan = ctx.path.plan(ctx.profile, { variant: 'balance', now: ctx.nowAbs, days: [day] });
      var busy = (ctx.pathItems || []).filter(function (p) { return p && p.type !== 'task' && ['accepted', 'booked'].indexOf(p.status) >= 0 && p.day === day; })
        .map(function (p) { var a = ctx.time.abs(p.day, p.time); return [a, a + (Number(p.dur) || 0)]; });
      var lim = Number(ctx.params.get('help.max_suggestions')) || 3;
      var cand = plan.items.filter(function (it) {
        return it.state === 'proposed' && it.sessionId && it.start >= ctx.nowAbs + 30 &&
          !busy.some(function (b) { return it.start < b[1] && it.end > b[0]; });
      }).sort(function (a, b) { return a.start - b.start || (a.id < b.id ? -1 : 1); });
      var near = cand.filter(function (it) { return it.start <= ctx.nowAbs + 150; });
      var rest = cand.filter(function (it) { return it.start > ctx.nowAbs + 150; });
      return near.concat(rest).slice(0, lim);
    });
  }

  /* ---------- вечер и дресс-код ---------- */

  function eveningStart(ctx) {
    var v = String(ctx.params.get('daypart.evening_start'));
    return ctx.time.toMin ? ctx.time.toMin(v) : (Number(v.slice(0, 2)) * 60 + Number(v.slice(3)));
  }
  function dressText(ctx, name) {
    var d = (ctx.dress || []).filter(function (x) { return x.name === name; })[0];
    return d ? d.text : '';
  }
  function eveningEvents(ctx, fromNow) {
    var ev = eveningStart(ctx);
    return (ctx.sessions || []).filter(function (s) {
      var st = sessionStart(ctx, s);
      return ctx.time.minOfDay(st) >= ev && (!fromNow || st >= ctx.nowAbs);
    });
  }

  /* ---------- статьи ---------- */

  function A(id, group, q, alts, keys, text, source, extra) {
    var a = { id: id, group: group, q: q, alts: alts, keys: keys, text: text, source: source, verified: V };
    if (extra) { Object.keys(extra).forEach(function (k) { a[k] = extra[k]; }); }
    return a;
  }
  function S(kind, ref, label) { return { kind: kind, ref: ref, label: label }; }
  function upgrade(arg) { return function () { return [{ label: 'Как расширить билет', act: 'upgrade', arg: arg || '' }]; }; }

  var G_INCLUDE = 'включено|включает|включают|входит|входят|даёт|дает|открывает|доступно|доступ|предоставляет|предлагает';
  var Q_OPTIMUM = 'оптимум|оптимума|оптимуму|оптимумом|оптимуме';
  var Q_BUSINESS = 'бизнес|бизнеса|бизнесу|бизнесом|бизнесе';

  var ARTICLES = [
    /* ===== Про билет ===== */
    A('kb01', 'ticket', 'Что включено в мой билет?',
      ['Что входит в мой билет?', 'Что даёт мой билет?', 'Что мне доступно по билету?', 'Что открывает мой тариф?'],
      [G_INCLUDE, 'мой|мое|моего|моем|мои|моя', 'билет|билета|билету|тариф|тарифа|пропуск'],
      function (ctx) { return ticketText(ctx, myTariff(ctx), 'Ваш билет — «' + ctx.me.tariff + '». Он'); },
      S('data', 'demo/js/logic/access.js: TABLE; FIX.ME.tariff; FIX.PPL.COFFEE_POINTS; FIX.ACCESS_LABEL', 'Матрица билетов'),
      { actions: function () { return [{ label: 'Как расширить билет', act: 'upgrade', arg: '' }]; } }),
    A('kb02', 'ticket', 'Что включено в бизнес-билет?',
      ['Что входит в билет Бизнес?', 'Что даёт тариф Бизнес?', 'Что открывает бизнес-билет?'],
      [G_INCLUDE, Q_BUSINESS, 'билет|билета|билету|тариф|тарифа|пропуск'],
      function (ctx) { return ticketText(ctx, 'business', 'Билет «' + TNAME.business + '»'); },
      S('data', 'demo/js/logic/access.js: TABLE; FIX.PPL.COFFEE_POINTS; FIX.ACCESS_LABEL', 'Матрица билетов')),
    A('kb03', 'ticket', 'Что даёт «Первый класс»?',
      ['Что включено в Первый класс?', 'Что входит в билет Первый класс?', 'Что открывает Первый класс?'],
      [G_INCLUDE, 'первый|первого|первому|первым|первом', 'класс|класса|классу|классом'],
      function (ctx) { return ticketText(ctx, 'first', 'Билет «' + TNAME.first + '»'); },
      S('data', 'demo/js/logic/access.js: TABLE; FIX.PPL.COFFEE_POINTS; FIX.ACCESS_LABEL', 'Матрица билетов')),
    A('kb04', 'ticket', 'Что входит в «Оптимум»?',
      ['Что включено в Оптимум?', 'Что даёт билет Оптимум?', 'Что открывает тариф Оптимум?'],
      [G_INCLUDE, Q_OPTIMUM],
      function (ctx) { return ticketText(ctx, 'optimum', 'Билет «' + TNAME.optimum + '»'); },
      S('data', 'demo/js/logic/access.js: TABLE; tariff.optimum.mentor_quota; FIX.ACCESS_LABEL', 'Матрица билетов'),
      { actions: upgrade('') }),
    A('kb05', 'ticket', 'Что такое «Спутник»?',
      ['Что даёт билет Спутник?', 'Что входит в «Спутник»?', 'Что включено в билет Спутник?'],
      ['спутник|спутника|спутнику|спутником|спутнике'],
      function (ctx) {
        var h = (ctx.halls || []).filter(function (x) { return /Спутник/.test(x.note || ''); })[0];
        return 'Билет «' + TNAME.companion + '» — билет сопровождающего участника. ' + ticketText(ctx, 'companion', 'Он') +
          (h ? ' Программа «Спутник» проходит в зале «' + h.name + '» (' + h.place + ').' : '');
      },
      S('data', 'demo/js/logic/access.js: TABLE; FIX.HALLS (note «Спутник»)', 'Матрица билетов и залы')),
    A('kb06', 'ticket', 'Чем отличается Оптимум от Бизнеса?',
      ['В чём разница между Оптимумом и Бизнесом?', 'Чем Бизнес отличается от Оптимума?', 'Оптимум или Бизнес: разница'],
      ['отличается|отличие|отличия|отличаются|разница|разницу|различие|различия|сравнить|сравнение', Q_OPTIMUM, Q_BUSINESS],
      function (ctx) {
        var lb = (ctx.FIX.ACCESS_LABEL || {}).biz_fc || 'Бизнес и Первый класс', q = quota(ctx);
        return 'Оба билета открывают все сессии «для всех билетов». Бизнес дополнительно открывает сессии «' + lb + '» и запись на экспертные и менторские гостиные, ' +
          'а ещё Бизнес-лаунж. У Оптимума гостиные ' + (q > 0 ? 'открыты по квоте, не больше ' + q + ' ' + ru(q, ['записи', 'записей', 'записей']) + ' за фестиваль' : 'закрыты') + '.';
      },
      S('data', 'demo/js/logic/access.js: TABLE, LOUNGE_FORMATS; tariff.optimum.mentor_quota', 'Матрица билетов'),
      { actions: upgrade('') }),
    A('kb07', 'ticket', 'Можно ли Оптимуму на менторскую гостиную?',
      ['Может ли Оптимум записаться на гостиную?', 'Оптимум и экспертная гостиная', 'Доступны ли гостиные Оптимуму?'],
      [Q_OPTIMUM, 'менторскую|менторская|менторской|менторские|менторских|ментор|ментора|экспертную|экспертная|экспертной|экспертные|экспертных',
        'гостиную|гостиная|гостиной|гостиные|гостиных|гостиную'],
      function (ctx) {
        var q = quota(ctx);
        return q > 0
          ? 'Оптимум может записаться на экспертные и менторские гостиные по квоте: не больше ' + q + ' ' + ru(q, ['записи', 'записей', 'записей']) + ' за фестиваль.'
          : 'Нет: для билета «Оптимум» запись на менторские и экспертные гостиные закрыта, они остаются для Бизнеса и Первого класса. Расширить билет можно в листе «Как расширить билет».';
      },
      S('param', 'tariff.optimum.mentor_quota; D-26', 'Правило доступа к гостиным'),
      { actions: upgrade('') }),
    A('kb08', 'ticket', 'Как расширить билет?',
      ['Как сменить тариф?', 'Как перейти на другой билет?', 'Как поменять билет?', 'Как повысить билет?'],
      ['расширить|расширение|расширения|апгрейд|повысить|сменить|поменять|изменить|купить|доплатить|перейти', 'билет|билета|билету|тариф|тарифа|тарифу'],
      function (ctx) {
        return 'Расширить билет можно на сайте: страница откроется в браузере. Если нужна помощь, напишите менеджеру, заявку увидит команда организаторов. ' +
          'Оплаты в приложении нет. Сейчас у Вас «' + ctx.me.tariff + '».';
      },
      S('decision', 'D-78; D-08', 'Решение организаторов о тарифах'),
      { actions: upgrade('') }),
    A('kb09', 'ticket', 'Почему мне не открывается сессия?',
      ['Почему сессия закрыта?', 'Почему я не могу записаться на сессию?', 'Почему недоступна запись?'],
      ['почему|отчего', 'открывается|открыта|доступна|доступно|недоступна|закрыта|закрыто|закрыт|записаться|записывается|запись|записи',
        'сессия|сессию|сессии|сессий|гостиная|гостиную|гостиной|воркшоп|воркшопе|лекция|лекцию'],
      function (ctx) {
        var q = quota(ctx), w = Number(ctx.params.get('waitlist.confirm_min')) || 0;
        return 'Есть три причины. Билет: у сессии свой доступ, а у Вас «' + ctx.me.tariff + '»; такие сессии показаны с пометкой, билет можно расширить. ' +
          'Гостиные: Оптимуму запись на экспертные и менторские гостиные ' + (q > 0 ? 'открыта по квоте, не больше ' + q + ' ' + ru(q, ['записи', 'записей', 'записей']) + ' за фестиваль' : 'закрыта') + '. ' +
          'Нет мест: можно встать в лист ожидания; когда место освободится, на подтверждение дадут ' + dur(w) + '.';
      },
      S('data', 'demo/js/logic/access.js: can; tariff.optimum.mentor_quota; waitlist.confirm_min', 'Правила записи'),
      { actions: upgrade('') }),

    /* ===== Про сейчас ===== */
    A('kb11', 'now', 'На что сходить через час?',
      ['Что посетить через час?', 'Куда пойти через час?', 'Что выбрать на ближайший час?', 'Что успеть через час?'],
      ['сходить|посмотреть|посетить|пойти|идти|выбрать|успеть|сходим|пойду', 'через', 'час|часа|часу|часом|часе'],
      function (ctx) {
        var opts = hourOptions(ctx), cur = busyAt(ctx, ctx.nowAbs + 60);
        var head = cur ? 'Через час у Вас уже запланировано: ' + itemLine(ctx, cur) + '.\n' : '';
        if (!opts.length) { return head + 'В ближайшие часы по Вашим задачам и билету свободных вариантов не нашлось. Загляните в «Программу»: там все сессии дня.'; }
        return head + (cur ? 'Свободные варианты позже:\n' : 'Подойдёт:\n') + opts.map(function (it, i) {
          return (i + 1) + ') ' + ctx.time.hhmm(it.start) + ' · ' + it.title + ' — ' + (it.place || (hallOf(ctx, it.hall) || {}).name || 'место уточняется') +
            (it.reason && it.reason.text ? ' (' + it.reason.text + ')' : '');
        }).join('\n');
      },
      S('data', 'demo/js/logic/path.js: plan (вариант «Баланс»); FIX.NOW; help.max_suggestions', 'Ваш путь и программа'),
      { actions: function (ctx) { return hourOptions(ctx).map(function (it) { return { label: '+ Путь', act: 'pth-add', arg: it.sessionId }; }); } }),
    A('kb12', 'now', 'Что идёт сейчас?',
      ['Что проходит сейчас?', 'Какие сессии идут прямо сейчас?', 'Что сейчас в программе?'],
      ['идёт|идет|идут|проходит|проходят|происходит|начинается|шумит', 'сейчас|сейчас'],
      function (ctx) {
        var list = (ctx.sessions || []).filter(function (s) {
          return sessionStart(ctx, s) <= ctx.nowAbs && ctx.nowAbs < sessionEnd(ctx, s) && can(ctx, s);
        }).sort(function (a, b) { return sessionStart(ctx, a) - sessionStart(ctx, b) || (a.id < b.id ? -1 : 1); }).slice(0, 5);
        if (!list.length) { return 'Сейчас, в ' + ctx.time.hhmm(ctx.nowAbs) + ', открытых для Вашего билета сессий нет. Ближайшие — в «Программе».'; }
        return 'Сейчас, в ' + ctx.time.hhmm(ctx.nowAbs) + ':\n' + list.map(function (s) {
          return s.time + ' · ' + s.title + ' — ' + hallPlace(ctx, s.hall);
        }).join('\n');
      },
      S('data', 'FIX.SESSIONS; FIX.NOW; demo/js/logic/access.js: can', 'Программа фестиваля'),
      { actions: function () { return [{ label: 'Открыть в программе', act: 'go', arg: 'C1' }]; } }),
    A('kb13', 'now', 'Что у меня дальше?',
      ['Что дальше по моему пути?', 'Какой у меня следующий пункт?', 'Что дальше в моём расписании?'],
      ['дальше|следующий|следующее|ближайший|ближайшее|далее', 'меня|мой|мое|моего|моем|мои|моя|мне', 'путь|пути|расписание|расписании|плане|план'],
      function (ctx) {
        var p = nextItem(ctx);
        if (!p) { return 'В Вашем пути больше нет ближайших пунктов. Добавьте сессии через «+ Путь» в «Программе».'; }
        return 'Дальше в Вашем пути: ' + itemLine(ctx, p) + ' (' + (STATUS[p.status] || p.status) + ').';
      },
      S('data', 'FIX.PATH_ITEMS; FIX.NOW', 'Ваш путь'),
      { actions: function () { return [{ label: 'Открыть путь', act: 'go', arg: 'B1' }]; } }),
    A('kb14', 'now', 'Куда мне идти сейчас?',
      ['Куда идти дальше?', 'Где проходит мой ближайший пункт?', 'Куда идти на следующую сессию?'],
      ['куда', 'идти|пойти|идти|идёт|идет', 'сейчас|дальше|следующий|ближайший'],
      function (ctx) {
        var p = nextItem(ctx);
        if (!p) { return 'Ближайших пунктов в Вашем пути нет. Когда Вы добавите сессию, здесь появится место.'; }
        var h = p.hall ? hallOf(ctx, p.hall) : null;
        return 'Ближайший пункт Вашего пути — «' + p.title + '» в ' + ctx.time.hhmm(ctx.time.abs(p.day, p.time)) + '. Место: ' +
          (h ? h.name + ', ' + h.place : (p.place || 'уточняется')) + '. Маршрут покажет карта.';
      },
      S('data', 'FIX.PATH_ITEMS; FIX.HALLS (место); FIX.NOW', 'Ваш путь и карта площадки'),
      { actions: function (ctx) { var p = nextItem(ctx); return p ? mapAction(ctx, p.hall) : []; } }),
    A('kb15', 'now', 'Что будет вечером?',
      ['Какая вечерняя программа?', 'Что вечером?', 'Куда пойти вечером?'],
      ['вечером|вечер|вечерняя|вечерние|вечернюю|вечера', 'будет|программа|программы|событие|события|мероприятия|мероприятие|пойти|происходит|идёт|идет'],
      function (ctx) {
        var day = ctx.time.dayOf(ctx.nowAbs);
        var byStart = function (a, b) { return sessionStart(ctx, a) - sessionStart(ctx, b) || (a.id < b.id ? -1 : 1); };
        var list = eveningEvents(ctx, false).filter(function (s) { return s.day === day && (s.label === 'fun' || s.label2 === 'fun'); }).sort(byStart);
        var more = eveningEvents(ctx, false).filter(function (s) { return s.day === day; }).length - list.length;
        if (!list.length) { return 'Вечерних событий отдыха сегодня нет. Вечерняя программа дня — в разделе «Программа».'; }
        return 'Вечером, ' + dayWord(day) + ':\n' + list.map(function (s) {
          return s.time + ' · ' + s.title + ' — ' + hallPlace(ctx, s.hall) + (s.dress ? ', дресс-код «' + s.dress + '»' : '');
        }).join('\n') + (more > 0 ? '\nОстальные вечерние сессии дня — в «Программе».' : '');
      },
      S('data', 'FIX.SESSIONS (label, dress); daypart.evening_start; FIX.NOW', 'Программа фестиваля'),
      { actions: function () { return [{ label: 'Открыть в программе', act: 'go', arg: 'C1' }]; } }),
    A('kb16', 'now', 'Какие у меня встречи сегодня?',
      ['Что у меня по встречам?', 'Какие встречи запланированы на сегодня?', 'Есть ли у меня встречи сегодня?'],
      ['встречи|встреча|встречу|встреч|встречам', 'меня|мой|мои|моя|мне|моих', 'сегодня'],
      function (ctx) {
        var m = (ctx.meetings || []).filter(function (x) { return x && x.status !== 'declined' && x.status !== 'cancelled'; });
        if (!m.length) { return 'Сегодня у Вас пока нет подтверждённых встреч. Договориться можно в «Участниках».'; }
        return 'Встречи сегодня:\n' + m.map(function (x) { return x.time + ' · ' + x.with_ + ' — ' + x.space; }).join('\n');
      },
      S('data', 'FIX.MY_MEETINGS', 'Ваши встречи'),
      { actions: function () { return [{ label: 'Открыть встречи', act: 'go', arg: 'F1' }]; } }),

    /* ===== Про площадку ===== */
    A('kb18', 'venue', 'Где нормально поесть?',
      ['Где можно поесть?', 'Где пообедать?', 'Где поужинать?', 'Где кафе и рестораны?', 'Где можно перекусить?'],
      ['поесть|пообедать|поужинать|перекусить|позавтракать|покушать|кафе|ресторан|рестораны|столовая|еда|еду|питание|питания|пообедаем'],
      function (ctx) {
        var food = (ctx.FIX.KB && ctx.FIX.KB.FOOD) || [];
        if (!food.length) { return ''; }
        return 'Где поесть (демонстрационные данные: справочник питания подтвердит дирекция):\n' + food.map(function (f) {
          var h = hallOf(ctx, f.hall);
          return f.name + ' — ' + (h ? h.place : 'место уточняется') + ', ' + f.hours;
        }).join('\n');
      },
      S('data', 'demo/data/fx_kb.js: FOOD (демонстрационные данные); FIX.HALLS; D-77', 'Справочник питания (демо)'),
      { actions: function (ctx) { return mapAction(ctx, ((ctx.FIX.KB.FOOD || [])[0] || {}).hall); } }),
    A('kb19', 'venue', 'Где выпить кофе?',
      ['Где кофе?', 'Где можно выпить кофе?', 'Где кофе-точка?', 'Где взять кофе?'],
      ['кофе|кофейня|кофейни|кофеёк|кофе-точка|кофепойнт', 'выпить|где|взять|попить|найти|точка|точку|точки'],
      function (ctx) {
        var cp = point(ctx, 'coffee');
        if (!cp) { return ''; }
        var lp = point(ctx, 'lounge');
        return cp.name + ' — ' + cp.note + '.' + (lp && lp.tariffs.indexOf(ctx.me.tariff) >= 0 ? ' Для Вашего билета есть ещё ' + lp.name + ': ' + lp.note + '.' : '');
      },
      S('data', 'FIX.PPL.COFFEE_POINTS', 'Точки встреч за кофе'),
      { actions: function (ctx) { return mapAction(ctx, 'edelveis'); } }),
    A('kb20', 'venue', 'Где бизнес-лаунж?',
      ['Где находится Бизнес-лаунж?', 'Как пройти в бизнес-лаунж?', 'Когда работает бизнес-лаунж?'],
      ['лаунж|лаундж|лаунджа|лаунжа', 'бизнес|бизнеса|бизнес-лаунж|где|находится|работает|открыт'],
      function (ctx) {
        var lp = point(ctx, 'lounge');
        if (!lp) { return ''; }
        var open = lp.tariffs.indexOf(ctx.me.tariff) >= 0;
        return lp.name + ': ' + lp.note + '.' + (open ? '' : ' Ваш билет «' + ctx.me.tariff + '» вход в лаунж не открывает; для всех тарифов работает кофе-точка.');
      },
      S('data', 'FIX.PPL.COFFEE_POINTS; FIX.HALLS (magnolia)', 'Точки встреч за кофе'),
      { actions: function (ctx) { return mapAction(ctx, 'magnolia'); } }),
    A('kb21', 'venue', 'Какой дресс-код на вечеринку?',
      ['Какой дресс-код вечером?', 'Во что одеться на вечернюю программу?', 'Какой дресс-код на вечерние события?'],
      ['дресс-код|дресс|одеться|одежда|одежды|одеваться|наряд', 'вечеринку|вечеринка|вечеринки|вечером|вечер|вечерние|вечерний|вечернюю|вечерние'],
      function (ctx) {
        var ev = eveningEvents(ctx, true).filter(function (s) { return s.dress; }).sort(function (a, b) { return sessionStart(ctx, a) - sessionStart(ctx, b) || (a.id < b.id ? -1 : 1); });
        var codes = (ctx.dress || []).map(function (d) { return '«' + d.name + '»: ' + d.text; });
        if (!codes.length) { return ''; }
        return 'Дресс-код задан у каждого вечернего события.\n' + codes.join('\n') + (ev.length ? '\nБлижайшие события:\n' + ev.slice(0, 6).map(function (s) {
          return dayWord(s.day) + ', ' + s.time + ' · ' + s.title + ' — «' + s.dress + '»';
        }).join('\n') : '');
      },
      S('data', 'FIX.DRESS; FIX.SESSIONS (dress); daypart.evening_start; D-77', 'Дресс-код событий'),
      { actions: function () { return [{ label: 'Открыть в программе', act: 'go', arg: 'C1' }]; } }),
    A('kb22', 'venue', 'Какой дресс-код на вечере открытия?',
      ['Во что одеться на вечер открытия?', 'Дресс-код вечера открытия', 'Какой образ на открытие?'],
      ['дресс-код|дресс|одеться|одежда|образ|наряд', 'открытия|открытие|открытию|открытии', 'вечере|вечер|вечера|вечеру'],
      function (ctx) {
        var s = (ctx.sessions || []).filter(function (x) { return x.id === 's2503'; })[0];
        if (!s || !s.dress) { return ''; }
        return '«' + s.title + '» — ' + dayWord(s.day) + ', ' + s.time + '. Дресс-код: «' + s.dress + '». ' + dressText(ctx, s.dress);
      },
      S('data', 'FIX.SESSIONS s2503 (dress); FIX.DRESS', 'Дресс-код событий')),
    A('kb23', 'venue', 'Где комнаты сделок?',
      ['Где находятся комнаты сделок?', 'Как пройти в комнаты сделок?', 'Где проходят деловые встречи с покупателями?'],
      ['комнаты|комнат|комнату|комнатах', 'сделок|сделки|сделка'],
      function (ctx) {
        var d = hallOf(ctx, 'doybitsa'), s = hallOf(ctx, 'shosha');
        if (!d || !s) { return ''; }
        return 'Комнаты сделок — залы «' + d.name + '» и «' + s.name + '», ' + d.place + '. Работают по записи в окнах без сессий.';
      },
      S('decision', 'D-61; FIX.HALLS (doybitsa, shosha)', 'Площадки Экспо'),
      { actions: function (ctx) { return mapAction(ctx, 'doybitsa'); } }),
    A('kb24', 'venue', 'Когда работает Экспо?',
      ['Часы работы Экспо', 'Во сколько открыто Экспо?', 'Когда открыто Экспо?'],
      ['работает|открыто|открыт|открывается|закрывается|часы|время|режим', 'экспо'],
      function (ctx) {
        var H = ctx.FIX.EXPO_HOURS || {};
        var days = Object.keys(H).filter(function (d) { return H[d]; });
        if (!days.length) { return ''; }
        return 'Экспо работает: ' + days.map(function (d) { return dayWord(d) + ' — ' + H[d][0] + '–' + H[d][1]; }).join('; ') + '.';
      },
      S('decision', 'D-61; FIX.EXPO_HOURS', 'Часы работы Экспо')),
    A('kb25', 'venue', 'Что такое КипяТОЛК?',
      ['Что такое КипяТОЛК и где он?', 'Что это за площадка КипяТОЛК?', 'Расскажи про КипяТОЛК'],
      ['кипятолк|кипятолка|кипятолку|кипятолком|кипятолке', 'такое|площадка|площадки|площадку|значит|означает|расскажи|рассказать|объясни|описание|зона|зоны'],
      function (ctx) {
        var h = hallOf(ctx, 'congress'), z = (ctx.FIX.DICT.ZONES_KT || []).map(function (x) { return x.name; });
        if (!h || !z.length) { return ''; }
        return 'КипяТОЛК — площадка Экспо (' + h.place + ') без сцены и выступлений. Здесь четыре зоны малых форматов и митапов: ' + z.join(', ') + '. ' +
          'Запись на форматы с ограничением мест — в «Программе», в карточке сессии.';
      },
      S('decision', 'D-67; FIX.DICT.ZONES_KT; FIX.HALLS (congress)', 'Площадка КипяТОЛК'),
      { actions: function (ctx) { return [{ label: 'Открыть КипяТОЛК', act: 'go', arg: 'H1' }].concat(mapAction(ctx, 'congress')); } }),
    A('kb26', 'venue', 'Где и когда проходит фестиваль?',
      ['Когда и где проходит Атланты Сити?', 'Когда фестиваль?', 'Где проходит фестиваль?', 'Даты и место фестиваля'],
      ['где|место|локация|проходит|проводится', 'когда|даты|дата|дни', 'фестиваль|фестиваля|фестивалю|атланты|сити'],
      function (ctx) {
        var d = ctx.FIX.DAYS || [], ev = ctx.FIX.KB.EVENT || {};
        if (!d.length || !ev.place) { return ''; }
        var f = d[0].id.split('.'), l = d[d.length - 1].id.split('.');
        return '«' + ev.name + '. ' + (ctx.me.edition || ev.edition) + '» проходит ' + Number(f[0]) + '–' + Number(l[0]) + ' ' + (MONTH[l[1]] || l[1]) + ' в ' + ev.place + '.';
      },
      S('map', 'FIX.DAYS; FIX.ME.edition; карта «План Завидово» (E1)', 'Программа и карта фестиваля'),
      { actions: function () { return [{ label: 'Показать на карте', act: 'go', arg: 'E1' }]; } }),
    A('kb27', 'venue', 'Как найти зал или стенд?',
      ['Как найти зал?', 'Как найти стенд на площадке?', 'Как найти нужное место?', 'Как пройти к залу?'],
      ['найти|искать|пройти|добраться|дойти|найду|находится', 'зал|зала|залы|залу|стенд|стенда|стенду|стенды|место|места|площадка|площадки'],
      function (ctx) {
        var h = hallOf(ctx, 'edelveis'), ex = (ctx.FIX.EXHIBITORS || [])[0];
        if (!h) { return ''; }
        return 'Откройте «План Завидово» и нажмите «Показать на карте». У каждого зала и стенда в карточке есть поле «Место». Например: зал «' + h.name + '» — ' + h.place +
          (ex && ex.stand ? '; стенд «' + ex.name + '» — ' + ex.stand : '') + '.';
      },
      S('map', 'FIX.HALLS (place); FIX.EXHIBITORS (stand); карта «План Завидово» (E1)', 'Карта площадки'),
      { actions: function () { return [{ label: 'Показать на карте', act: 'go', arg: 'E1' }]; } }),
    A('kb28', 'venue', 'Куда обратиться за помощью на площадке?',
      ['Где служба заботы?', 'К кому обратиться за помощью?', 'Кто поможет на площадке?', 'Как связаться со службой заботы?'],
      ['помощь|помощью|помочь|поможет|обратиться|заботы|забота|служба|службу|поддержка|поддержку|связаться', 'площадке|площадка|площадки|фестивале|фестиваль|помощь|помощью|заботы'],
      function (ctx) {
        var s = (ctx.FIX.KB || {}).SUPPORT;
        if (!s) { return ''; }
        return s.name + ' (демонстрационные данные): ' + s.desk + ', ' + s.hours + '; телефон ' + s.phone + '. Вопрос можно передать и из этого окна: ответ придёт уведомлением.';
      },
      S('data', 'demo/data/fx_kb.js: SUPPORT (демонстрационные данные); FIX.KB_UNANSWERED', 'Служба заботы (демо)')),

    /* ===== Про людей и компании ===== */
    A('kb30', 'people', 'Как договориться о встрече?',
      ['Как назначить встречу?', 'Как отправить заявку на встречу?', 'Как пригласить человека на встречу?', 'Как записаться на встречу с участником?'],
      ['договориться|назначить|запросить|пригласить|организовать|записаться|отправить', 'встречу|встреча|встречи|встреч|заявку|заявка|заявки'],
      function (ctx) {
        var P = ctx.params, now = P.get('meet.response.now'), today = P.get('meet.response.today'), adv = P.get('meet.response.advance');
        return 'Откройте карточку человека и нажмите «Предложить встречу»: напишите причину (до ' + P.get('meet.reason_max_chars') + ' знаков) и выберите окна, приложение предложит три варианта на пересечении свободного времени. ' +
          'Заявка ничего не бронирует: стол закрепляется, когда человек соглашается. Срок ответа зависит от срочности: «Сейчас» — ' + dur(now.minutes) + ', «Сегодня» — ' + dur(today.hours * 60) + ', «Заранее» — ' + dur(adv.hours * 60) + '.';
      },
      S('param', 'DEV-05 4.4; meet.reason_max_chars; meet.response.now; meet.response.today; meet.response.advance', 'Правила встреч'),
      { actions: function () { return [{ label: 'Открыть «Участники»', act: 'go', arg: 'F1' }]; } }),
    A('kb31', 'people', 'Как найти партнёра или эксперта?',
      ['Как найти партнёра?', 'Как найти эксперта?', 'Как найти нужного человека?', 'Как искать людей?'],
      ['найти|искать|найду|подобрать|поиск', 'партнёра|партнера|партнёры|партнеры|партнёров|эксперта|эксперт|эксперты|экспертов|человека|людей|человек'],
      function () {
        return 'Откройте «Участники»: список и подбор показывают, кому Вы можете быть полезны и кто полезен Вам. Укажите в профиле «Ищу» и «Могу дать», и подбор учтёт это. ' +
          'Настройте «Круг» по билету и масштабу, а для короткого знакомства используйте «Предметный кофе».';
      },
      S('tz', 'tz/TZ_05_REWORK_V4.md: «Ищу» и «Могу дать»; «Круг»; «Предметный кофе»', 'Подбор людей'),
      { actions: function () { return [{ label: 'Открыть «Участники»', act: 'go', arg: 'F1' }]; } }),
    A('kb32', 'people', 'Кто идёт на сессию?',
      ['Кто идёт на сессию?', 'Кого я увижу на сессии?', 'Как узнать, кто идёт на сессию?', 'Кто записан на сессию?'],
      ['кто|кого|кому', 'идёт|идет|идут|записан|записаны|пойдет|пойдёт|будет|будут', 'сессию|сессия|сессии|сессий|встречу|выступление|воркшоп'],
      function (ctx) {
        var min = Number(ctx.params.get('attendance.min_visible')) || 0;
        return 'В карточке сессии есть блок «Кто идёт». Имена видны только у тех, кто сам разрешил показывать, что идёт на сессию. ' +
          'Если таких участников меньше ' + min + ', имена скрыты: Вы увидите число пришедших и причину, по которой стоит познакомиться.';
      },
      S('param', 'attendance.min_visible; RW-PROG-05', 'Правила показа «Кто идёт»')),
    A('kb33', 'people', 'Как работает «Круг»?',
      ['Что такое Круг?', 'Как настроить Круг?', 'Как устроен Круг участников?', 'Круг по билету и масштабу'],
      ['круг|круга|кругу|кругом|круге'],
      function (ctx) {
        var min = Number(ctx.params.get('circle.min_group')) || 0;
        return '«Круг» ограничивает списки людей по билету и по масштабу бизнеса: так Вы видите тех, кто ближе по формату участия. ' +
          'Масштаб учитывается только у участников, которые сами разрешили показывать его при подборе круга, а значение оборота никому не показывается. ' +
          'Если в круге меньше ' + min + ' участников, приложение предложит расширить круг.';
      },
      S('decision', 'D-75; circle.min_group; FIX.ME.circle', 'Правила «Круга»'),
      { actions: function () { return [{ label: 'Настроить «Круг»', act: 'go', arg: 'F1' }]; } }),
    A('kb34', 'people', 'Что вы делаете с моими данными?',
      ['Зачем вам мои данные?', 'Как используются мои данные?', 'Кто видит мои данные?', 'Как удалить мои данные?'],
      ['данные|данных|данными|данным|информацию|информация|информации|персональные', 'делаете|используете|используются|храните|хранятся|видит|видят|зачем|удалить|удаление|собираете', 'мои|моих|моим|мой|моя'],
      function (ctx) {
        var del = ((ctx.FIX.WHY || {}).name || {}).howDelete;
        if (!del) { return ''; }
        return 'Данные нужны, чтобы собрать Ваш путь, подобрать знакомства и помочь организаторам. Видимость каждого поля решаете Вы: только Вы, те, с кем у Вас встреча, все участники, экспоненты и спикеры — по Вашему согласию. ' +
          'Как убрать данные: ' + del;
      },
      S('data', 'FIX.WHY; docs/PD_DEFAULTS.md; D-47', 'Политика данных'),
      { actions: function () { return [{ label: 'Открыть приватность', act: 'go', arg: 'L6' }]; } }),
    A('kb35', 'people', 'Как скрыть мои данные?',
      ['Как ограничить видимость профиля?', 'Как настроить видимость?', 'Как скрыть профиль?', 'Как спрятать мои контакты?'],
      ['скрыть|спрятать|ограничить|закрыть|настроить|видимость|видимости|приватность|приватности', 'мои|моих|мой|моя|данные|данных|профиль|профиля|контакты|контактов|телефон|почту'],
      function (ctx) {
        var me = ctx.me;
        return 'Откройте «Кабинет» → «Приватность»: там переключатели показа. У каждого поля профиля свой выбор: только Вы, те, с кем у Вас встреча, все участники. ' +
          'Показ того, что Вы идёте на сессию, сейчас ' + (me.showAttendance ? 'включён' : 'выключен') + ', показ масштаба при подборе круга — ' + (me.showScale ? 'включён' : 'выключен') + '.';
      },
      S('data', 'demo/js/screens/L.js: L6; FIX.ME.showAttendance; FIX.ME.showScale; D-47', 'Настройки приватности'),
      { actions: function () { return [{ label: 'Открыть приватность', act: 'go', arg: 'L6' }]; } }),
    A('kb36', 'people', 'Что в кодексе участника?',
      ['Какие правила у кодекса участника?', 'Что написано в кодексе?', 'Какие правила поведения на фестивале?', 'Расскажи про кодекс'],
      ['кодекс|кодекса|кодексе|кодексу|кодексом|этики'],
      function (ctx) {
        var c = ctx.FIX.CODEX_V4;
        if (!c || !c.full || !c.full.length) { return ''; }
        return 'В кодексе участника (версия ' + c.version + ' от ' + c.date + ') ' + c.full.length + ' ' + ru(c.full.length, ['раздел', 'раздела', 'разделов']) + ': ' +
          c.full.map(function (s) { return s.title; }).join(', ') + '.' + (c.draft ? ' Текст проходит юридическую проверку.' : '');
      },
      S('data', 'FIX.CODEX_V4', 'Кодекс участника'),
      { actions: function () { return [{ label: 'Открыть кодекс', act: 'go', arg: 'A4C' }]; } }),
    A('kb37', 'people', 'Как проходит детская программа и можно ли с детьми?',
      ['Можно ли приехать с детьми?', 'Что с детской программой?', 'Правила для детей на фестивале', 'Можно ли с ребёнком?'],
      ['детская|детской|детскую|детские|детей|дети|детям|ребёнок|ребенок|ребёнком|ребенком|детьми', 'программа|программы|программе|программу|площадка|площадке|фестивале|можно|приехать|взять'],
      function (ctx) {
        var k = ((ctx.FIX.CODEX_V4 || {}).kids || {}).rules;
        if (!k || !k.length) { return ''; }
        return 'Что сказано в кодексе участника: ' + k.join(' ') + ' Правила для спутников и детей опубликованы на сайте atlantycity.ru. ' +
          'Расписание и состав детской программы организатор пока не передал в приложение: уточните у службы заботы.';
      },
      S('decision', 'D-28; FIX.CODEX_V4.kids', 'Кодекс участника, раздел о детях'),
      { actions: function () { return [{ label: 'Открыть кодекс', act: 'go', arg: 'A4C' }]; } }),
    A('kb38', 'people', 'Как записаться на воркшоп экспонента?',
      ['Как попасть на воркшоп компании?', 'Как записаться на воркшоп?', 'Где записаться на воркшоп экспонента?', 'Как записаться на мастер-класс компании?'],
      ['воркшоп|воркшопе|воркшопы|воркшопов|воркшопу|мастер-класс|мастерская|мастерскую', 'записаться|запись|записи|попасть|записывается|запишусь', 'экспонента|экспонент|компании|компания|компанию|стенда'],
      function () {
        return 'Откройте «КипяТОЛК», выберите компанию и в её карточке — «Воркшопы». Нажмите на воркшоп: откроется карточка сессии в «Программе», там кнопка «Записаться». ' +
          'Запись идёт только в «Программе»: в каталоге КипяТОЛК кнопок записи нет.';
      },
      S('tz', 'qa/v4/W3_BRIEF.md: воркшопы экспонентов (RW-KT); qa/v4/W3C_ACCEPTANCE.md п. 9', 'Каталог КипяТОЛК и программа'),
      { actions: function () { return [{ label: 'Открыть КипяТОЛК', act: 'go', arg: 'H1' }]; } }),
    A('kb40', 'people', 'Как устроен порядок компаний в КипяТОЛК?',
      ['Почему компании идут в таком порядке?', 'По какому правилу сортируются компании?', 'Как работает порядок в каталоге?', 'Почему эта компания выше?'],
      ['порядок|порядка|порядке|порядку|сортировка|сортируются|выше|раньше|ранжирование|очерёдность', 'компаний|компании|компания|компанию|каталог|каталоге|каталога|кипятолк|кипятолке'],
      function (ctx) {
        var r = ctx.catalog.ruleSteps(ctx.params);
        return r.steps.join(' ');
      },
      S('decision', 'D-70; demo/js/logic/catalog.js: ruleSteps; catalog.rotation_min', 'Правило порядка каталога'),
      { actions: function () { return [{ label: 'Открыть правило', act: 'rule', arg: '' }]; } }),

    /* ===== дополнительные статьи из параметров (не вошли в контрольные вопросы) ===== */
    A('kb41', 'ticket', 'Как отменить запись на сессию?',
      ['Как отказаться от записи?', 'До какого времени можно отменить запись?', 'Как снять запись на сессию?'],
      ['отменить|отмена|отказаться|снять|отмены|отменю', 'запись|записи|записью|запись', 'сессию|сессия|сессии|сессий|встречу'],
      function (ctx) {
        var m = Number(ctx.params.get('booking.cancel_before_min')) || 0;
        return 'Запись можно отменить в карточке сессии не позднее чем за ' + dur(m) + ' до начала: место сразу освободится для других участников.';
      },
      S('param', 'booking.cancel_before_min', 'Правила записи')),
    A('kb42', 'ticket', 'Как работает лист ожидания?',
      ['Что такое лист ожидания?', 'Что делать, если мест нет?', 'Как встать в лист ожидания?'],
      ['ожидания|ожидание|ожидании|очередь|очереди|мест|нет', 'лист|листе|листа|листу|работает|встать'],
      function (ctx) {
        var w = Number(ctx.params.get('waitlist.confirm_min')) || 0;
        return 'Если мест нет, встаньте в лист ожидания в карточке сессии. Когда место освободится, придёт уведомление; подтвердить запись нужно в течение ' + dur(w) + ', иначе место получит следующий участник.';
      },
      S('param', 'waitlist.confirm_min', 'Правила записи')),
    A('kb43', 'ticket', 'Сколько действует доступ после фестиваля?',
      ['До какого числа работает приложение?', 'Как долго доступно приложение после фестиваля?', 'Когда закроется доступ?'],
      ['действует|доступ|доступа|доступно|работает|закроется|срок|долго', 'после|фестиваля|фестиваль|числа|числу'],
      function (ctx) {
        var u = String(ctx.params.get('access.until'));
        var p = u.split('.');
        return 'Доступ к приложению после фестиваля сохраняется до ' + Number(p[0]) + ' ' + (p[1] === '08' ? 'августа' : p[1]) + ' ' + p[2] + ' года: примерно до следующего фестиваля.';
      },
      S('param', 'access.until; D-18', 'Срок доступа')),
    A('kb44', 'ticket', 'Где мой билет и как пройти по QR?',
      ['Где найти мой QR?', 'Как пройти на площадку по билету?', 'Где мой QR-код?', 'Как показать билет на входе?'],
      ['билет|билета|qr|кьюар|кода|код', 'пройти|проход|показать|найти|где|вход|входе|стойке'],
      function (ctx) {
        var f = (ctx.FIX.FAQ || []).filter(function (x) { return x.id === 'q2'; })[0];
        return f ? f.a : '';
      },
      S('data', 'FIX.FAQ q2; qr.ttl_sec', 'Вопросы и ответы')),
    A('kb45', 'now', 'Как получить напоминание о сессии?',
      ['Как не пропустить начало сессии?', 'Когда приходят напоминания?', 'Как включить напоминания?'],
      ['напоминание|напоминания|напоминаний|напомнить|напомнит|уведомление|уведомления|пропустить', 'сессии|сессию|сессия|начало|начала|встречи'],
      function (ctx) {
        var r = ctx.params.get('session.reminders_min');
        if (!Array.isArray(r) || !r.length) { return ''; }
        return 'После записи на сессию напоминания приходят за ' + r.map(function (x) { return dur(Math.abs(x)); }).join(' и за ') + ' до начала. Каналы и тихие часы настраиваются в «Кабинете».';
      },
      S('param', 'session.reminders_min', 'Правила уведомлений'))
  ];

  /* ---------- примеры для листа «Что можно спросить»: формулировки q статей, в каждой группе не меньше шести ---------- */

  var EXAMPLES = {
    ticket: ['Что включено в мой билет?', 'Чем отличается Оптимум от Бизнеса?', 'Как расширить билет?', 'Почему мне не открывается сессия?', 'Что такое «Спутник»?', 'Как отменить запись на сессию?', 'Как работает лист ожидания?'],
    now: ['На что сходить через час?', 'Что идёт сейчас?', 'Что у меня дальше?', 'Куда мне идти сейчас?', 'Что будет вечером?', 'Какие у меня встречи сегодня?', 'Как получить напоминание о сессии?'],
    venue: ['Где нормально поесть?', 'Где выпить кофе?', 'Где бизнес-лаунж?', 'Какой дресс-код на вечеринку?', 'Где комнаты сделок?', 'Когда работает Экспо?', 'Что такое КипяТОЛК?', 'Куда обратиться за помощью на площадке?'],
    people: ['Как договориться о встрече?', 'Как найти партнёра или эксперта?', 'Кто идёт на сессию?', 'Как работает «Круг»?', 'Что вы делаете с моими данными?', 'Что в кодексе участника?', 'Как устроен порядок компаний в КипяТОЛК?']
  };

  FIX.KB = {
    VERIFIED: V,
    GROUPS: [
      { id: 'ticket', name: 'Про билет' },
      { id: 'now', name: 'Про сейчас' },
      { id: 'venue', name: 'Про площадку' },
      { id: 'people', name: 'Про людей и компании' }
    ],
    ARTICLES: ARTICLES,
    EXAMPLES: EXAMPLES,
    /* факт события: название и место (карта «План Завидово»); издание берётся из FIX.ME.edition */
    EVENT: { name: 'Атланты Сити', edition: 'Зима 2027', place: 'Завидово' },
    /* справочник питания — вымышленный, на основе залов и площадок демо; реальные точки подтвердит дирекция (D-77) */
    FOOD: [
      { id: 'food1', name: 'Ресторан основного отеля', hall: 'edelveis', hours: '07:30–23:00' },
      { id: 'food2', name: 'Кафе у входа в Экспо', hall: 'congress', hours: '09:00–18:30' },
      { id: 'food3', name: 'Бар основного отеля', hall: 'edelveis', hours: '18:00–01:00' },
      { id: 'food4', name: 'Кофейня в Рэдиссон', hall: 'ballroomB', hours: '08:00–20:00' }
    ],
    /* контакт службы заботы — вымышленный; телефон в формате демо-данных приложения */
    SUPPORT: { name: 'Служба заботы', desk: 'Информационная стойка Экспо', hours: 'ежедневно 09:00–21:00', phone: '+7 4822 00-00-00 (демо)' }
  };

  /* состояние консоли «База знаний» лежит в отдельных объектах FIX (их сохраняет sync.js; сама FIX.KB содержит функции и не сохраняется):
     KB_PUBLISHED — отключённые статьи: id → false (по умолчанию доступны все статьи с источником и датой);
     KB_UNANSWERED — вопросы без ответа: { id, text, norm, count, at, forwarded, handled }, до 100 записей */
  FIX.KB_PUBLISHED = {};
  FIX.KB_UNANSWERED = [];
})();
