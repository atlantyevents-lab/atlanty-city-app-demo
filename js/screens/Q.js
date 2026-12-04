/* Блок Q — пилоты волны 5 за флагами функций (D-68, D-81; qa/v4/W5_BRIEF.md).
   Q1–Q3: «Как начисляются баллы», «Рейтинг активности», «Мерч-шоп» (флаг points_pilot); данные и правила — FIX.POINTS (js/pilots.js) над FIX.logic.points.
   Q4, Q5: «Собрать стол» (флаг gather_table) — добавляются в пакете W5-B.
   Без включённого флага экранов нет ни в каталоге, ни в счётчике, ни по ссылке (core.js, признак flag в BLOCKS).
   Дизайн: компоненты и токены существующей системы (карточки, строки списка, лист), без медалей и подиума: деловой тон. Баллы не имеют денежной стоимости и не переводятся. */
(function () {
  const D = window.Demo, F = window.FIX;
  const { esc, icon, paren, tag, avatar } = D;
  const PT = () => F.POINTS;

  const sec = t => '<div class="sec-title">' + t + '</div>';
  const pl = n => D.plural(n, ['балл', 'балла', 'баллов']);
  const sheet = (title, body) => D.openSheet('<div class="sheet-title">' + title + '</div>' + body);
  const stamp = at => { const p = F.logic.time.parse(at); return p.day + ' ' + p.time; };

  /* подписи видов начислений: из describe() (пределы и баллы читаются из параметров консоли) */
  function kindTitle(e) {
    if (e.kind === 'redeem') {
      const it = PT().SHOP.filter(x => 'shop:' + x.id === e.source)[0];
      return 'Мерч: ' + (it ? it.name : 'получение');
    }
    const row = PT().describe().rows.filter(r => r.kind === e.kind)[0];
    return row ? row.title : e.kind;
  }

  /* ---------- Q1 Как начисляются баллы ---------- */
  D.register('Q1', {
    tab: 'B1',
    meta: {
      title: 'Q1 · Как начисляются баллы',
      role: 'Участник, пилот (флаг points_pilot)',
      fr: ['RW-PTS-01', 'RW-PTS-02', 'RW-PTS-03'],
      ac: ['AC-PTS-01', 'AC-PTS-02'],
      what: [
        'Баланс, начисленное за сегодня и остаток до суточного предела; пять видов начислений с баллами и пределами из параметров консоли (points.rules, points.day_cap).',
        'Простыми словами, как работает защита: повторная встреча пары в один день, отклик самому себе и с того же устройства, одна отметка на объект не дают баллов.',
        'История начислений и трат: последние записи, новые выше; ссылки на «Рейтинг активности» и «Мерч-шоп».'
      ],
      rules: [
        'Экран и значок баланса в шапке «Мой путь» есть только при включённом флаге points_pilot; без флага ссылка ведёт на «Мой путь».',
        'Баллы не имеют денежной стоимости и не переводятся другим участникам (RW-PTS-04); слово «карма» не используется.',
        'Значения баллов и пределов задаются в консоли (P17) и действуют сразу; журнал начислений только дописывается.'
      ],
      depends: ['D-32', 'D-68', 'RW-LEG-07']
    },
    html() {
      const P = PT(); P.seed();
      const n = P.balance(), ds = P.day(), info = P.describe(), hist = P.history('me', 12);
      const pct = info.dayCap ? Math.min(100, Math.round(ds.earned / info.dayCap * 100)) : 0;
      const rows = info.rows.map(r => '<div class="row pts-kind"><div class="grow"><div class="r-title">' + esc(r.title) + '</div>' +
        '<div class="r-sub">' + esc(r.protection) + '</div></div><div class="pts-kind-v"><b>+' + r.pts + '</b><span class="cap">до ' + r.cap + ' в день</span></div></div>').join('');
      const notes = info.notes.map(t => '<li>' + esc(t) + '</li>').join('');
      const histHtml = hist.length ? '<div class="list">' + hist.map(e => '<div class="row pts-hist"><div class="grow"><div class="r-title">' + esc(kindTitle(e)) + '</div>' +
        '<div class="r-sub">' + esc(stamp(e.at)) + '</div></div><b class="pts-delta ' + (e.delta < 0 ? 'neg' : 'pos') + '">' + (e.delta > 0 ? '+' : '') + e.delta + '</b></div>').join('') + '</div>'
        : '<div class="cap">Начислений пока нет. Баллы приходят за встречи, отклики на запросы, оценки сессий и отметки по QR.</div>';
      return '<div class="scr">' +
        D.head({ backHist: true, eyebrow: 'Пилот', title: 'Баллы', sub: 'Как они начисляются и на что их можно потратить', paren: paren('баллы не имеют денежной стоимости и не переводятся') }) +
        '<div class="pts-body">' +
        '<div class="card pts-bal"><div class="pts-bal-n" data-pts-balance>' + n + '</div><div class="pts-bal-l">' + pl(n) + ' на счёте</div>' +
        '<div class="progress" role="progressbar" aria-valuemin="0" aria-valuemax="' + info.dayCap + '" aria-valuenow="' + ds.earned + '"><i style="width:' + pct + '%"></i></div>' +
        '<div class="cap">Сегодня начислено ' + ds.earned + ' из ' + info.dayCap + ', до предела осталось ' + ds.left + '</div></div>' +
        '<div class="pts-links"><button class="btn btn-secondary" data-go="Q2">' + icon('star') + 'Рейтинг активности</button>' +
        '<button class="btn btn-secondary" data-go="Q3">' + icon('market') + 'Мерч-шоп</button></div>' +
        sec('Как начисляются баллы') + '<div class="card pts-card"><div class="list">' + rows + '</div></div>' +
        sec('Защита от накруток') + '<div class="card pts-card"><ul class="pts-notes">' + notes + '</ul></div>' +
        sec('История') + '<div class="card pts-card">' + histHtml + '</div>' +
        '<div class="cap pts-legal">Баллы не имеют денежной стоимости и не переводятся другим участникам. Общий предел начислений в сутки: ' + info.dayCap + '.</div>' +
        '<div class="pts-end"></div></div></div>';
    }
  });

  /* ---------- Q2 Рейтинг активности ---------- */
  D.register('Q2', {
    tab: 'B1',
    meta: {
      title: 'Q2 · Рейтинг активности',
      role: 'Участник, пилот (флаг points_pilot)',
      fr: ['RW-PTS-02', 'RW-PTS-03', 'RW-LEG-07'],
      ac: ['AC-PTS-03'],
      what: [
        'Десять лучших по начисленным баллам; строка «Вы на N месте» показывается только участвующим; переключатель «Участвовать в рейтинге» с отдельной записью в журнале согласий.',
        'Без согласия рейтинг не показывается совсем: ни список, ни своё место (RW-LEG-07). Дети и команда организатора в рейтинг не входят.',
        'Призы по итогам выдаются только по правилам стимулирующего мероприятия: они на утверждении юриста (RW-PTS-04).'
      ],
      rules: [
        'Видят рейтинг и попадают в него только согласившиеся; согласие отзывается в любой момент.',
        'Трата баллов в мерч-шопе место не меняет: рейтинг считается по начисленным баллам.',
        'Равные баллы разводит время последнего начисления: раньше выше.'
      ],
      depends: ['D-32', 'D-68', 'RW-LEG-07']
    },
    html() {
      const P = PT(); P.seed();
      const yes = !!F.ME.ratingConsent;
      const board = yes ? P.board(10, 'me') : [], mine = yes ? P.rank() : null;
      const toggle = '<div class="cab-lrow pts-consent"><div class="cab-lmain"><div class="r-title">Участвовать в рейтинге</div>' +
        '<div class="r-sub">' + (yes ? 'Ваше имя и баллы видят участники рейтинга. Согласие можно отозвать в любой момент.' :
          'Рейтинг видят только те, кто в нём участвует. Дети и команда организатора в рейтинг не входят.') + '</div></div>' +
        '<label class="toggle"><input type="checkbox" data-act="q2-consent"' + (yes ? ' checked' : '') + ' aria-label="Участвовать в рейтинге"><span class="tr"></span></label></div>';
      const rowHtml = r => {
        const me = r.personId === 'me', p = me ? null : F.person(r.personId);
        const nm = esc(P.nameOf(r.personId)), sub = me ? esc(F.ME.company) : (p ? esc(p.company) : '');
        return '<div class="row pts-rank' + (me ? ' me' : '') + '" data-rank="' + r.rank + '"><span class="pts-pos">' + r.rank + '</span>' + avatar(me ? F.ME.name : (p ? p.name : '?'), me ? 'accent' : '') +
          '<div class="grow"><div class="r-title">' + nm + '</div><div class="r-sub">' + sub + '</div></div><b class="pts-delta pos">' + r.pts + '</b></div>';
      };
      const list = yes
        ? (board.length ? '<div class="card pts-card"><div class="list">' + board.map(rowHtml).join('') + '</div></div>' : '<div class="cap">Пока никто не набрал баллов.</div>')
        : '<div class="card pts-card"><div class="cap" data-board-off>Включите участие, чтобы увидеть десять лучших и своё место.</div></div>';
      const you = yes ? (mine ? '<div class="banner ok pts-you">' + icon('check') + '<div><div class="b-title">Вы на ' + mine.rank + ' месте из ' + mine.of + '</div><div class="cap">' + mine.pts + ' ' + pl(mine.pts) + ' начислено</div></div></div>'
        : '<div class="banner pts-you">' + icon('info') + '<div class="cap">Вас пока нет в рейтинге: он появится после первых начисленных баллов.</div></div>') : '';
      return '<div class="scr">' +
        D.head({ backHist: true, eyebrow: 'Пилот', title: 'Рейтинг активности', sub: 'Десять лучших по начисленным баллам', paren: paren('виден только участвующим') }) +
        '<div class="pts-body">' + '<div class="card pts-card">' + toggle + '</div>' + you + sec('Десять лучших') + list +
        '<div class="banner pts-legal-b">' + icon('info') + '<div class="cap">Призы по итогам рейтинга выдаются только по правилам стимулирующего мероприятия, которые сейчас на утверждении юриста. Баллы не имеют денежной стоимости и не переводятся.</div></div>' +
        '<button class="btn btn-ghost btn-block" data-go="Q1">Как начисляются баллы</button><div class="pts-end"></div></div></div>';
    }
  });
  D.action('q2-consent', el => {
    PT().setConsent(!!el.checked);
    D.rerender();
    D.toast(el.checked ? 'Вы участвуете в рейтинге активности' : 'Участие в рейтинге отозвано', 2800);
  });

  /* ---------- Q3 Мерч-шоп ---------- */
  function qrSVG(seed, px) {
    const N = 21, cell = px / N;
    let h = 7;
    String(seed).split('').forEach(ch => { h = (h * 31 + ch.charCodeAt(0)) >>> 0; });
    let out = '<rect width="' + px + '" height="' + px + '" fill="#fff"/>';
    const bit = (x, y) => { h = (h * 1103515245 + 12345 + x * 97 + y * 31) >>> 0; return (h >>> 8) % 5 < 2; };
    const box = (x, y) => '<rect x="' + (x * cell).toFixed(1) + '" y="' + (y * cell).toFixed(1) + '" width="' + cell.toFixed(1) + '" height="' + cell.toFixed(1) + '"/>';
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const inF = (x < 8 && y < 8) || (x > N - 9 && y < 8) || (x < 8 && y > N - 9);
      if (!inF && bit(x, y)) out += box(x, y);
    }
    [[0, 0], [N - 7, 0], [0, N - 7]].forEach(([fx, fy]) => {
      for (let y = 0; y < 7; y++) for (let x = 0; x < 7; x++) {
        if (x === 0 || x === 6 || y === 0 || y === 6 || (x >= 2 && x <= 4 && y >= 2 && y <= 4)) out += box(fx + x, fy + y);
      }
    });
    return '<svg class="qr pts-qr" viewBox="0 0 ' + px + ' ' + px + '" width="' + px + '" height="' + px + '" shape-rendering="crispEdges" aria-label="Демонстрационный QR-узор">' + out + '</svg>';
  }
  D.register('Q3', {
    tab: 'B1',
    meta: {
      title: 'Q3 · Мерч-шоп',
      role: 'Участник, пилот (флаг points_pilot)',
      fr: ['RW-PTS-02', 'RW-PTS-03'],
      ac: ['AC-PTS-04'],
      what: [
        'Шесть позиций с ценой в баллах и остатком на площадке; кнопка «Получить» открывает лист подтверждения, после покупки — лист получения с QR и остатком.',
        'Покупка уменьшает баланс и остаток на площадке; при нехватке баллов кнопка неактивна и показано, сколько не хватает.',
        'Баллы не имеют денежной стоимости и не переводятся.'
      ],
      rules: [
        'Выдача товара — на площадке по QR; в демо QR декоративный и не сканируется.',
        'Список, цены и остатки демонстрационные; настоящие позиции согласует организатор.'
      ],
      depends: ['D-68', 'RW-PTS-04']
    },
    html() {
      const P = PT(); P.seed();
      const n = P.balance();
      const cards = P.SHOP.map(it => {
        const ok = n >= it.price && it.stock > 0, need = it.price - n;
        return '<div class="card pts-item" data-item="' + it.id + '"><div class="pts-item-ic">' + icon('market') + '</div><div class="grow"><div class="r-title">' + esc(it.name) + '</div>' +
          '<div class="r-sub"><b>' + it.price + '</b> ' + pl(it.price) + ' · осталось на площадке: <span data-stock>' + it.stock + '</span></div>' +
          (ok ? '' : '<div class="cap">' + (it.stock <= 0 ? 'Закончился' : 'Не хватает ' + need + ' ' + pl(need)) + '</div>') + '</div>' +
          '<button class="btn ' + (ok ? 'btn-primary' : 'btn-secondary') + ' btn-sm pts-buy" data-act="q3-buy" data-arg="' + it.id + '"' + (ok ? '' : ' disabled') + '>Получить</button></div>';
      }).join('');
      return '<div class="scr">' +
        D.head({ backHist: true, eyebrow: 'Пилот', title: 'Мерч-шоп', sub: 'На счёте ' + n + ' ' + pl(n), paren: paren('баллы не имеют денежной стоимости') }) +
        '<div class="pts-body">' + cards +
        '<button class="btn btn-ghost btn-block" data-go="Q1">Как начисляются баллы</button>' +
        '<div class="cap pts-legal">Баллы не имеют денежной стоимости и не переводятся. Позиции и остатки демонстрационные.</div><div class="pts-end"></div></div></div>';
    }
  });
  D.action('q3-buy', el => {
    const it = PT().SHOP.filter(x => x.id === el.dataset.arg)[0];
    if (!it) return;
    const n = PT().balance();
    sheet('Получить «' + esc(it.name) + '»?',
      '<div class="cap">Спишется ' + it.price + ' ' + pl(it.price) + '. На счёте останется ' + (n - it.price) + ' ' + pl(n - it.price) + '. Позицию выдадут на площадке по QR.</div>' +
      '<button class="btn btn-primary btn-block" data-act="q3-buy-do" data-arg="' + it.id + '">Получить за ' + it.price + ' ' + pl(it.price) + '</button>' +
      '<button class="btn btn-ghost btn-block" data-act="sheet-close">Отмена</button>');
  });
  D.action('q3-buy-do', el => {
    const r = PT().buy(el.dataset.arg), it = PT().SHOP.filter(x => x.id === el.dataset.arg)[0];
    if (!r || !r.ok) {
      D.closeSheet();
      D.toast(r && r.code === 'insufficient_points' ? 'Не хватает баллов' : (r && r.code === 'sold_out' ? 'Позиция закончилась' : 'Не получилось оформить'), 2800);
      return;
    }
    D.rerender();
    sheet('Покажите QR на площадке',
      '<div class="pts-qr-box">' + qrSVG(r.voucher.id, 176) + '</div>' +
      '<div class="r-title" style="text-align:center">' + esc(it.name) + '</div>' +
      '<div class="cap" style="text-align:center">Номер выдачи ' + esc(r.voucher.id) + ' · на счёте ' + r.balance + ' ' + pl(r.balance) + ' · осталось на площадке ' + it.stock + '</div>' +
      '<button class="btn btn-primary btn-block" data-act="sheet-close">Готово</button>');
  });
  /* ================= «Собрать стол» (D-81, флаг gather_table): Q4 создание, Q5 карточка стола ================= */
  const GT = () => F.GATHER;
  const M4 = () => F.MEET4;
  const keepScroll = fn => { const s = document.querySelector('.scr'), y = s ? s.scrollTop : 0; fn(); const n = document.querySelector('.scr'); if (n) n.scrollTop = y; };
  const winLabel = w => M4().whenText(w.start, w.end);
  const FAIL_TEXT = { no_confirmations: 'Никто не подтвердил до срока брони.', table_unavailable: 'В выбранной зоне не нашлось свободного стола.', booking_overlap: 'У подтвердивших пересекаются встречи.' };

  function q4() {
    const s = D.st('Q4');
    if (!s.init) { s.init = true; s.goal = ''; s.task = ''; s.zone = 'ms-network'; s.inv = []; s.win = []; s.err = ''; }
    return s;
  }
  const pill = (act, arg, label, on) => '<button type="button" class="u4-pill' + (on ? ' on' : '') + '" role="checkbox" aria-checked="' + (on ? 'true' : 'false') + '" data-act="' + act + '" data-arg="' + esc(arg) + '">' +
    '<span class="u4-pill-ck" aria-hidden="true">' + icon('check') + '</span>' + esc(label) + '</button>';

  D.register('Q4', {
    tab: 'F1',
    meta: {
      title: 'Q4 · Собрать стол',
      role: 'Участник, пилот (флаг gather_table)',
      fr: ['RW-MEET-13'],
      ac: ['AC-MEET-13'],
      what: [
        'Тема из словаря «Задачи» (сначала большая цель), зона со столами, до восьми приглашённых из списка людей и «Свободны рядом», до трёх окон из подсказки по занятости всей группы.',
        'Приглашения уходят как заявки; один стол на группу бронируется, когда подтвердили не меньше gather.min_confirmed человек, либо за gather.book_before_min минут до начала, если подтвердил хотя бы один.',
        'Кнопка «Собрать стол» есть на списке людей и в блоке «Свободны рядом» только при включённом флаге.'
      ],
      rules: [
        'Без флага gather_table экрана нет, логика возвращает forbidden и ничего не пишет (D-81).',
        'Инициатор уже в группе и в число подтверждений не входит; лимиты обычных заявок к приглашениям не применяются, блокировки и «Принимаю заявки» проверяются.',
        'Окно выбирается из свободных окон стола, когда свободны все; при отказе брони состояние не меняется.'
      ],
      depends: ['D-34', 'D-81', 'RW-MEET-13']
    },
    html(ctx) {
      const G = GT(); G.seed();
      const s = q4();
      if (ctx.param === 'free' && !s.freeApplied) { s.freeApplied = true; s.inv = G.freeNow().slice(0, G.maxInvitees()); s.win = []; }
      const goals = F.dict.list('GOALS') || [], tasks = (F.dict.list('TASKS') || []).filter(t => t.goal === s.goal);
      const cands = G.candidates(), max = G.maxInvitees(), free = G.freeNow();
      const top = cands.slice(0, 12), shown = top.concat(s.inv.filter(id => top.indexOf(id) < 0));
      const wins = s.inv.length ? G.windowsFor(s.inv, s.zone) : [];
      s.win = s.win.filter(i => i < wins.length);
      const spaces = (F.S4.meet.spaces || []).filter(x => x.tables > 0);
      const minC = F.logic.params.get('gather.min_confirmed'), before = F.logic.params.get('gather.book_before_min');
      const people = shown.map(id => {
        const p = F.person(id), on = s.inv.indexOf(id) >= 0, full = !on && s.inv.length >= max;
        return '<button type="button" class="row gt-person' + (on ? ' on' : '') + '" role="checkbox" aria-checked="' + (on ? 'true' : 'false') + '" data-act="q4-inv" data-arg="' + id + '"' + (full ? ' disabled' : '') + '>' +
          avatar(p ? p.name : id, on ? 'accent' : '') + '<div class="grow"><div class="r-title">' + esc(p ? p.name : id) + '</div><div class="r-sub">' + esc(p ? p.company : '') + '</div></div>' +
          (free.indexOf(id) >= 0 ? tag('свободен сейчас', 'ok') : '') + '<span class="gt-ck" aria-hidden="true">' + (on ? icon('check') : '') + '</span></button>';
      }).join('');
      const ready = !!(s.task && s.zone && s.inv.length && s.win.length);
      return '<div class="scr">' +
        D.head({ backHist: true, eyebrow: 'Пилот', title: 'Собрать стол', sub: 'Один стол на группу: бронь появится, когда подтвердят ' + minC + ' ' + D.plural(minC, ['человек', 'человека', 'человек']), paren: paren('приглашения уходят как заявки') }) +
        '<div class="gt-body">' +
        sec('О чём стол') + '<div class="gt-pills">' + goals.map(g => pill('q4-goal', g.id, g.name, s.goal === g.id)).join('') + '</div>' +
        (s.goal ? '<div class="gt-pills" data-tasks>' + tasks.map(t => pill('q4-task', t.id, t.name, s.task === t.id)).join('') + '</div>' : '<div class="cap">Выберите большую цель, затем тему стола.</div>') +
        sec('Где') + '<div class="gt-pills">' + spaces.map(sp => pill('q4-zone', sp.id, sp.name + (sp.id === 'ms-deal' ? ' · 2 этаж Конгресс-центра' : ''), s.zone === sp.id)).join('') + '</div>' +
        sec('Кого пригласить · ' + s.inv.length + ' из ' + max) + '<div class="card gt-card"><div class="list">' + (people || '<div class="cap">Подходящих людей нет.</div>') + '</div></div>' +
        sec('Когда') +
        (s.inv.length ? (wins.length ? '<div class="gt-pills" data-wins>' + wins.map((w, i) => pill('q4-win', String(i), winLabel(w), s.win.indexOf(i) >= 0)).join('') + '</div>' +
          '<div class="cap">Окна, когда свободны вы и все приглашённые. Можно выбрать до трёх.</div>'
          : '<div class="banner warn" data-nowins>' + icon('alert') + '<div class="cap">Общего свободного окна у стола нет. Измените состав приглашённых или зону.</div></div>')
          : '<div class="cap">Сначала выберите приглашённых: окна подбираются по занятости всей группы.</div>') +
        (s.err ? '<div class="banner warn gt-err">' + icon('alert') + '<div class="cap">' + esc(s.err) + '</div></div>' : '') +
        '<button class="btn btn-primary btn-block" data-act="q4-send"' + (ready ? '' : ' disabled') + '>Отправить приглашения</button>' +
        '<div class="cap gt-legal">Бронь стола создаётся, когда подтвердили не меньше ' + minC + ' ' + D.plural(minC, ['человек', 'человека', 'человек']) + ', либо за ' + before + ' минут до начала, если подтвердил хотя бы один.</div>' +
        '<div class="pts-end"></div></div></div>';
    }
  });
  D.action('q4-goal', el => keepScroll(() => { const s = q4(); s.goal = el.dataset.arg; if (!(F.dict.list('TASKS') || []).some(t => t.goal === s.goal && t.id === s.task)) s.task = ''; D.rerender(); }));
  D.action('q4-task', el => keepScroll(() => { q4().task = el.dataset.arg; D.rerender(); }));
  D.action('q4-zone', el => keepScroll(() => { const s = q4(); s.zone = el.dataset.arg; s.win = []; D.rerender(); }));
  D.action('q4-inv', el => keepScroll(() => {
    const s = q4(), id = el.dataset.arg, i = s.inv.indexOf(id);
    if (i >= 0) s.inv.splice(i, 1); else if (s.inv.length < GT().maxInvitees()) s.inv.push(id);
    s.win = []; s.err = ''; D.rerender();
  }));
  D.action('q4-win', el => keepScroll(() => {
    const s = q4(), i = +el.dataset.arg, k = s.win.indexOf(i);
    if (k >= 0) s.win.splice(k, 1); else if (s.win.length < 3) s.win.push(i);
    D.rerender();
  }));
  const CREATE_ERR = { blocked: 'Нельзя пригласить: один из участников заблокирован.', not_accepting: 'Кто-то из приглашённых не принимает заявки.' };
  D.action('q4-send', () => {
    const s = q4(), G = GT(), wins = G.windowsFor(s.inv, s.zone);
    const r = G.create({ task: s.task, zone: s.zone, invitees: s.inv.slice(), windows: s.win.map(i => wins[i]).filter(Boolean) });
    if (!r) { D.toast('Функция «Собрать стол» выключена'); return; }
    if (!r.ok) {
      const f = r.fields || {};
      s.err = CREATE_ERR[r.code] || (f.windows === 'too_soon' ? 'До начала меньше ' + F.logic.params.get('gather.book_before_min') + ' минут: выберите окно позже.'
        : f.invitees === 'count' ? 'Пригласите от 1 до ' + G.maxInvitees() + ' человек.' : 'Не получилось отправить приглашения: проверьте тему, зону, людей и окна.');
      D.rerender(); return;
    }
    const id = r.gather.id; s.init = false;
    D.toast('Приглашения отправлены', 2800);
    location.hash = '#/Q5/' + id;
  });

  /* ---------- Q5 Карточка стола ---------- */
  D.register('Q5', {
    tab: 'F1',
    meta: {
      title: 'Q5 · Карточка стола',
      role: 'Участник, пилот (флаг gather_table)',
      fr: ['RW-MEET-13'],
      ac: ['AC-MEET-13'],
      what: [
        'Состояние стола: ждём ответы, стол забронирован (время, зона, номер стола), не состоялся (причина) или отменён; список группы с ответами.',
        'Приглашённый принимает или отказывается кнопками; инициатор переносит стол на другое свободное окно или отменяет его.',
        'Забронированный стол виден в «Мои встречи» (G1) и пунктом в «Мой путь».'
      ],
      rules: [
        'Ответ приглашённого действует до начала стола: согласие добавляет в ту же встречу, отказ убирает.',
        'Перенос и отмена брони — в тот же срок, что отмена встречи (booking.cancel_before_min).',
        'Без флага gather_table экрана нет.'
      ],
      depends: ['D-81', 'RW-MEET-13']
    },
    html(ctx) {
      const G = GT(); G.seed();
      const g = G.find(ctx.param || '');
      if (!g || (g.initiatorId !== 'me' && g.invitees.indexOf('me') < 0)) {
        return '<div class="scr">' + D.head({ backHist: true, eyebrow: 'Стол', title: 'Стол не найден', sub: 'Возможно, он был отменён', paren: paren('откройте «Мои встречи»') }) +
          '<div class="gt-body"><button class="btn btn-secondary btn-block" data-go="G1">К встречам</button></div></div>';
      }
      const mine = g.initiatorId === 'me', mine_r = g.responses.me, M = F.MEET4;
      const m = g.meetingId ? (F.S4.meet.meetings || []).filter(x => x.id === g.meetingId)[0] : null;
      const minC = F.logic.params.get('gather.min_confirmed'), before = F.logic.params.get('gather.book_before_min');
      const when = g.state === 'booked' && g.start != null
        ? '<div class="r-title" data-gt-when>' + esc(M.whenText(g.start, g.end)) + '</div><div class="r-sub">' + esc(G.zoneName(g.zone)) + (m && m.tableNo ? ', стол ' + m.tableNo : '') + '</div>'
        : g.windows.map(w => '<div class="r-title">' + esc(winLabel(w)) + '</div>').join('') + '<div class="r-sub">' + esc(G.zoneName(g.zone)) + '</div>';
      const who = id => G.personName(id);
      const resp = { invited: 'ждём ответ', accepted: 'придёт', declined: 'отказался' };
      const rows = '<div class="row gt-member"><div class="grow"><div class="r-title">' + esc(who(g.initiatorId)) + '</div><div class="r-sub">организатор</div></div>' + tag('в группе', 'ok') + '</div>' +
        g.invitees.map(id => '<div class="row gt-member" data-member="' + id + '"><div class="grow"><div class="r-title">' + esc(who(id)) + '</div><div class="r-sub">' + (id === 'me' ? 'это вы' : '') + '</div></div>' +
          tag(resp[g.responses[id]] || g.responses[id], g.responses[id] === 'accepted' ? 'ok' : (g.responses[id] === 'declined' ? 'warn' : '')) + '</div>').join('');
      const acc = g.invitees.filter(id => g.responses[id] === 'accepted').length;
      const st = g.state === 'open' ? tag('ждём ответы', 'warn') : (g.state === 'booked' ? tag('стол забронирован', 'ok') : tag(G.STATE[g.state]));
      const canAnswer = !mine && (g.state === 'open' || g.state === 'booked');
      const actions = (canAnswer
        ? '<div class="gt-acts"><button class="btn ' + (mine_r === 'accepted' ? 'btn-secondary' : 'btn-primary') + '" data-act="q5-yes" data-arg="' + g.id + '">' + (mine_r === 'accepted' ? 'Вы придёте' : 'Принять') + '</button>' +
          '<button class="btn btn-secondary" data-act="q5-no" data-arg="' + g.id + '">' + (mine_r === 'declined' ? 'Вы отказались' : 'Отказаться') + '</button></div>' : '') +
        (mine && (g.state === 'open' || g.state === 'booked')
          ? '<div class="gt-acts"><button class="btn btn-secondary" data-act="q5-resched" data-arg="' + g.id + '">Перенести</button>' +
            '<button class="btn btn-ghost" data-act="q5-cancel" data-arg="' + g.id + '">Отменить стол</button></div>' : '');
      return '<div class="scr">' +
        D.head({ backHist: true, eyebrow: 'Стол', title: esc(G.taskName(g.task)), sub: mine ? 'Вы собираете стол' : 'Вас приглашает ' + esc(who(g.initiatorId)), paren: paren(esc(G.STATE[g.state])) }) +
        '<div class="gt-body">' +
        '<div class="card gt-card gt-info" data-gather="' + g.id + '" data-state="' + g.state + '"><div style="margin-bottom:8px">' + st + '</div>' + when + '</div>' +
        (g.state === 'open' ? '<div class="banner">' + icon('info') + '<div class="cap">Подтвердили ' + acc + ' из ' + minC + ' нужных для брони. Стол забронируется, когда подтвердят ' + minC + ' ' +
          D.plural(minC, ['человек', 'человека', 'человек']) + ', либо за ' + before + ' минут до начала, если подтвердил хотя бы один.</div></div>' : '') +
        (g.state === 'expired' ? '<div class="banner warn">' + icon('alert') + '<div class="cap">' + esc(FAIL_TEXT[g.failReason] || 'Стол не состоялся.') + '</div></div>' : '') +
        sec('Группа · ' + (1 + g.invitees.length)) + '<div class="card gt-card"><div class="list">' + rows + '</div></div>' + actions +
        '<button class="btn btn-ghost btn-block" data-go="G1">Мои встречи</button><div class="pts-end"></div></div></div>';
    }
  });
  const q5toast = (r, ok, bad) => {
    if (r && r.ok) { D.rerender(); D.toast(ok, 2800); return; }
    const code = r && r.code;
    D.toast(code === 'request_expired' ? 'Стол уже начался' : (code === 'table_unavailable' ? 'Нет свободного стола в выбранное время' : (code === 'invalid_state' && r.reason === 'too_late' ? 'Слишком поздно: срок отмены и переноса прошёл' : bad)), 3200);
  };
  D.action('q5-yes', el => q5toast(GT().respond(el.dataset.arg, true), 'Вы придёте на стол', 'Не получилось ответить'));
  D.action('q5-no', el => q5toast(GT().respond(el.dataset.arg, false), 'Вы отказались от стола', 'Не получилось ответить'));
  D.action('q5-resched', el => q5toast(GT().reschedule(el.dataset.arg), 'Стол перенесён на другое окно', 'Не получилось перенести'));
  D.action('q5-cancel', el => {
    sheet('Отменить стол?', '<div class="cap">Приглашённые увидят, что стол отменён. Бронь стола снимется.</div>' +
      '<button class="btn btn-primary btn-block" data-act="q5-cancel-do" data-arg="' + esc(el.dataset.arg) + '">Отменить стол</button>' +
      '<button class="btn btn-ghost btn-block" data-act="sheet-close">Не отменять</button>');
  });
  D.action('q5-cancel-do', el => { D.closeSheet(); q5toast(GT().cancel(el.dataset.arg), 'Стол отменён', 'Не получилось отменить'); });
})();
