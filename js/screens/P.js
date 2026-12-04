/* Блок P — консоль организатора (рабочий стол 1440×900): P1 табло встреч, P2 аккредитация, P3 уведомления,
   P4 дашборд (залы, план-факт, воронка входа), P5 параметры (D-40, D-46, D-48, D-49, D-55), P6 синхронизация,
   P7 оценки спикеров, P8 план-факт путей, P9 модерация, P10 ИИ: режимы, лимиты, бюджет,
   P11 словари (RW-ADM-01), P12 снимок панели (RW-ADM-02).
   Стили — css/console.css (префикс con-) и общие классы консоли из app.css. */
(function () {
  const D = window.Demo, F = window.FIX;
  const { esc, icon, tag } = D;

  const NAV = [
    ['P1', 'Табло встреч', 'grid'], ['P2', 'Аккредитация', 'scan'], ['P3', 'Уведомления', 'bell'],
    ['P4', 'Дашборд', 'layers'], ['P5', 'Параметры', 'cog'], ['P6', 'Программа', 'program'], ['P7', 'Оценки', 'star'],
    ['P8', 'План-факт путей', 'chart'], ['P9', 'Модерация', 'inbox'], ['P10', 'ИИ и бюджет', 'sparkle'],
    ['P11', 'Словари', 'list'], ['P12', 'Снимок панели', 'file'], ['P13', 'Обращения', 'inbox'],
    ['P14', 'База знаний', 'list'], ['P15', 'Флаги функций', 'cog'], ['P16', 'События (демо)', 'list'], ['P17', 'Пилоты', 'star']
  ];
  /* экраны площадки в рамке телефона: сканеры допуска и зала */
  const NAV_FIELD = [['O1', 'Допуск гостей', 'qr'], ['O5', 'Сканер зала', 'scan']];

  /* ---------- общие помощники консоли ---------- */
  /* перерисовка с сохранением прокрутки рабочей области и правой колонки */
  function rerender() {
    const m = document.querySelector('.c-main'), r = document.querySelector('.c-right');
    const my = m ? m.scrollTop : 0, ry = r ? r.scrollTop : 0;
    D.rerender();
    const m2 = document.querySelector('.c-main'), r2 = document.querySelector('.c-right');
    if (m2) m2.scrollTop = my;
    if (r2) r2.scrollTop = ry;
  }
  const fmt = n => Number(n).toLocaleString('ru');
  const pctOf = (a, b) => b ? Math.round(a / b * 100) : 0;
  const t2m = t => { const p = String(t).split(':'); return (+p[0]) * 60 + (+p[1]); };
  const m2t = m => String(Math.floor(m / 60) % 24).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
  /* группы менее 5 человек не показываются (FR-ANL-05): малое число заменяется подписью */
  const thr = n => (n > 0 && n < 5) ? 'меньше 5' : fmt(n);
  /* переключатель-кнопка; label нужен для доступности */
  const sw = (act, arg, on, label, extra, cls) =>
    '<button class="con-sw' + (cls ? ' ' + cls : '') + '" role="switch" aria-checked="' + !!on + '" aria-pressed="' + !!on + '" aria-label="' + esc(label) + '" data-act="' + act + '"' +
    (arg != null ? ' data-arg="' + esc(arg) + '"' : '') + (extra || '') + '></button>';
  const nothing = t => '<span class="con-unset">' + esc(t || 'не задано') + '</span>';
  /* запись журнала аудита (FR-ADM-03): автор, действие, причина, значение до и после */
  const audit = (who, what, reason, before, after) => F.opsAudit(who, what, reason, before, after);
  /* диалог подтверждения на рабочем столе: заголовок, содержимое и кнопки */
  function dialog(title, bodyHtml, okLabel, okAct, okArg, opts) {
    opts = opts || {};
    D.openSheet('<div class="sheet-title">' + esc(title) + '</div>' + bodyHtml +
      '<div class="con-sheet-btns"><button class="btn btn-ghost" data-act="sheet-close">Отмена</button>' +
      '<button class="btn ' + (opts.danger ? 'btn-secondary con-danger' : 'btn-primary') + '" data-act="' + okAct + '"' +
      (okArg != null ? ' data-arg="' + esc(okArg) + '"' : '') + '>' + esc(okLabel) + '</button></div>');
  }
  const val = id => { const el = document.getElementById(id); return el ? el.value.trim() : ''; };
  const setErr = (id, msg) => {
    const el = document.getElementById(id + '-err'), inp = document.getElementById(id);
    if (el) el.textContent = msg || '';
    if (inp) inp.classList.toggle('err', !!msg);
  };

  D.register('P1', {
    tab: null,
    meta: {
      title: 'P1 · Табло встреч',
      role: 'Команда организатора',
      fr: ['FR-MEET-13'],
      ac: ['AC-MEET-10'],
      what: [
        'Консоль рабочего стола: боковое меню, метрики встреч за день, загрузка пространств.',
        'Карточки пространств: занятость окон за день полосой и легендой.',
        'Правая колонка: идущие встречи, неявки, очередь переносов и блокировок.'
      ],
      rules: [
        'Табло обновляется не реже раза в 10 секунд; ручной перенос пишется в журнал и уведомляет стороны.',
        'Неявки фиксируются по отметке прихода; повторная неявка влияет на приоритет в листах ожидания.',
        'Все числа — из фикстур консоли; данных реальных гостей нет.'
      ],
      depends: ['D-12', 'права ролей ADM']
    },
    html(ctx) {
      const C = F.CONSOLE, M = C.meetings;
      const total = F.windows.length;

      const nav = navHtml('P1');

      const tiles = [
        ['Заявок сегодня', M.requests], ['Подтверждено', M.confirmed], ['Состоялось', M.held], ['Неявок', M.noShow]
      ].map(([l, v]) => '<div class="stat-tile"><span class="num">' + v + '</span><span class="lbl">' + l + '</span></div>').join('');

      const spaceCards = F.MEETING_SPACES.map(sp => {
        const wins = F.spaceWindows(sp.id);
        const taken = wins.filter(w => w.status === 'taken').length;
        const free = total - taken;
        const pctT = Math.round(taken / total * 100), pctF = 100 - pctT;
        return '<div class="space-card"><div class="sc-head"><div><div class="sc-name">' + esc(sp.name) + ' ' + esc(sp.num) + '</div>' +
          '<div class="sc-place">' + esc(sp.place) + ' · до ' + sp.cap + ' чел.</div></div>' +
          '<div style="text-align:right"><div style="font-family:var(--font-display);font-size:22px">' + free + '/' + total + '</div><div class="cap">окон свободно</div></div></div>' +
          '<div class="sc-bar"><i style="width:' + pctT + '%;background:var(--accent-solid)"></i><i style="width:' + pctF + '%;background:var(--surface-2)"></i></div>' +
          '<div class="sc-legend"><span><i class="legend-dot" style="background:var(--accent-solid)"></i>занято <b>' + taken + '</b></span>' +
          '<span><i class="legend-dot" style="background:var(--surface-2);border:1px solid var(--line)"></i>свободно <b>' + free + '</b></span></div></div>';
      }).join('');

      const cur = C.current.map(c =>
        '<div class="feed-item"><span class="feed-kind"></span><div style="flex:1"><div class="feed-time">' + esc(c.time) + ' · ' + esc(c.space) + '</div>' +
        '<div class="feed-text">' + esc(c.who) + ' ' + tag(c.note) + '</div></div></div>').join('');

      const noShow = C.noShows.map(n =>
        '<div class="feed-item"><span class="feed-kind" style="background:var(--err)"></span><div style="flex:1"><div class="feed-text"><b>' + esc(n.name) + '</b></div>' +
        '<div class="feed-time">' + esc(n.space) + ' · ' + esc(n.time) + ' · не пришёл</div></div>' +
        '<button class="btn btn-ghost btn-sm" data-act="p1-noshow" data-arg="' + esc(n.name) + '">перенести</button></div>').join('');

      const queue = C.queue.map(q =>
        '<div class="feed-item"><span class="feed-kind" style="background:var(--accent-solid)"></span><div style="flex:1"><div class="feed-text">' + esc(q.text) + '</div>' +
        '<div class="feed-time">' + esc(q.time) + '</div></div></div>').join('');

      return '<div class="console">' +
        '<aside class="c-side"><div class="c-logo">АТЛАНТЫ.<br>СИТИ · ЗИМА</div>' + nav +
        '<div style="margin-top:auto;padding:10px;font-size:12px;color:var(--ink-dim)">консоль организатора<br>' + esc(C.today) + '</div></aside>' +
        '<main class="c-main"><h2>Табло встреч</h2>' +
        '<div class="c-sub">' + esc(F.NOW.dateLong) + ' · обновляется каждые 10 секунд · демо-данные</div>' +
        '<div class="stat-tiles four" style="margin-bottom:18px">' + tiles + '</div>' +
        '<div class="sec-title" style="margin-top:0">Пространства</div>' +
        '<div style="display:grid;grid-template-columns:1fr 1fr;gap:14px">' + spaceCards + '</div></main>' +
        '<aside class="c-right"><div class="sec-title" style="margin-top:0">Сейчас</div><div>' + cur + '</div>' +
        '<div class="sec-title">Неявки · ' + C.noShows.length + '</div><div>' + noShow + '</div>' +
        '<div class="sec-title">Очередь · ' + C.queue.length + '</div><div>' + queue + '</div>' +
        '<div class="banner" style="margin-top:14px">' + icon('info') + '<div class="cap">Ручной перенос и блокировка пишутся в журнал и уведомляют обе стороны.</div></div></aside>' +
        '</div>';
    }
  });
  D.action('p1-noshow', el => D.toast('Перенос оформлен: ' + el.dataset.arg + ' › лист ожидания'));

  /* ---------- общая разметка консоли ---------- */
  function navHtml(activeId) {
    return NAV.map(([id, label, ic]) =>
      '<button class="c-nav-item' + (id === activeId ? ' on' : '') + '" data-go="' + id + '">' + icon(ic) + '<span>' + esc(label) + '</span></button>').join('') +
      '<div class="con-nav-sec">Площадка</div>' +
      NAV_FIELD.map(([id, label, ic]) =>
        '<button class="c-nav-item" data-go="' + id + '">' + icon(ic) + '<span>' + esc(label) + '</span></button>').join('');
  }
  function consoleShell(activeId, title, sub, mainHtml, rightHtml) {
    return '<div class="console' + (rightHtml ? '' : ' con-wide') + '">' +
      '<aside class="c-side"><div class="c-logo">АТЛАНТЫ.<br>СИТИ · ЗИМА</div>' + navHtml(activeId) +
      '<div style="margin-top:auto;padding:10px;font-size:12px;color:var(--ink-dim)">консоль организатора<br>' + esc(F.CONSOLE.today) + '</div></aside>' +
      '<main class="c-main"><h2>' + esc(title) + '</h2><div class="c-sub">' + esc(sub) + ' · демо-данные</div>' + mainHtml + '</main>' +
      (rightHtml ? '<aside class="c-right">' + rightHtml + '</aside>' : '') +
      '</div>';
  }

  /* ---------- P2 Очередь аккредитации ---------- */
  D.register('P2', {
    tab: null,
    meta: {
      title: 'P2 · Аккредитация экспонентов',
      role: 'Команда организатора',
      fr: ['FR-ACC-03', 'FR-ACC-04'],
      ac: ['AC-ACC-02'],
      what: [
        'Таблица заявок экспонентов с результатом проверки по ИНН (ДаДата и Checko).',
        'Флаги проверки: регистрация менее 6 месяцев, расхождение названия.',
        'Правая панель с деталями и действия: принять, запросить исправления, отклонить.'
      ],
      rules: [
        'Проверка по ИНН идёт по двум источникам; расхождение — флаг, не отказ.',
        '«Запросить исправления» возвращает заявку экспоненту с комментарием.',
        'Все решения пишутся в журнал аккредитации.'
      ],
      depends: ['реестр экспонентов', 'интеграции ДаДата/Checko']
    },
    html(ctx) {
      const st = ctx.state;
      st.sel = st.sel || 'a1';
      st.dec = st.dec || {};
      const rows = F.ACC_QUEUE.map(a => {
        const stt = st.dec[a.id] || 'new';
        const lbl = { new: 'новая', ok: 'принята', fix: 'на исправлении', no: 'отклонена' }[stt];
        return '<tr class="queue-row' + (st.sel === a.id ? ' on' : '') + '" data-act="p2-sel" data-arg="' + a.id + '">' +
          '<td><div class="co">' + esc(a.company) + '</div><div class="chk">ИНН ' + esc(a.inn) + ' · ' + esc(a.pack) + '</div></td>' +
          '<td>' + esc(a.contact) + '</td>' +
          '<td>' + (a.flag ? '<span class="flag">' + icon('alert') + esc(a.flag) + '</span>' : '<span class="chk">—</span>') + '</td>' +
          '<td><span class="pill-count">' + lbl + '</span></td></tr>';
      }).join('');

      const a = F.ACC_QUEUE.find(x => x.id === st.sel) || F.ACC_QUEUE[0];
      const stt = st.dec[a.id] || 'new';
      const detail = '<div class="acc-panel"><div class="cap" style="margin-bottom:4px">Заявка · ' + esc(a.id.toUpperCase()) + '</div>' +
        '<div style="font-weight:700;font-size:16px">' + esc(a.company) + '</div>' +
        '<div class="cap" style="margin-top:2px">' + esc(a.contact) + ' · пакет ' + esc(a.pack) + ' · ИНН ' + esc(a.inn) + '</div>' +
        '<div class="cap" style="margin-top:10px;font-weight:600">Проверка ИНН</div>' +
        '<div class="chk" style="margin-top:4px">' + esc(a.check) + '</div>' +
        (a.flag ? '<div class="flag" style="margin-top:8px">' + icon('alert') + ' ' + esc(a.flag) + '</div>' : '') +
        '<div style="display:flex;flex-direction:column;gap:8px;margin-top:14px">' +
        (stt === 'new' || stt === 'fix'
          ? '<button class="btn btn-primary btn-block" data-act="p2-ok" data-arg="' + a.id + '">Принять</button>' +
            '<button class="btn btn-secondary btn-block" data-act="p2-fix" data-arg="' + a.id + '">Запросить исправления</button>' +
            '<button class="btn btn-ghost btn-block" data-act="p2-no" data-arg="' + a.id + '">Отклонить</button>'
          : '<div class="banner ok">' + icon('check') + '<div class="cap">Решение по заявке уже принято: ' + { ok: 'принята', fix: 'на исправлении', no: 'отклонена' }[stt] + '.</div></div>') +
        '</div></div>';

      const main = '<div class="sec-title" style="margin-top:0">Очередь аккредитации · ' + F.ACC_QUEUE.length + '</div>' +
        '<div class="acc-tbl-wrap"><table class="c-table"><thead><tr><th>Компания</th><th>Контакт</th><th>Флаг</th><th>Статус</th></tr></thead><tbody>' + rows + '</tbody></table></div>' +
        '<div class="cap" style="margin-top:10px">Проверка по ИНН: ДаДата и Checko · решения в журнале</div>';

      return consoleShell('P2', 'Аккредитация', F.NOW.dateLong + ' · очередь заявок экспонентов', main, detail);
    }
  });
  ['ok', 'fix', 'no'].forEach(k => {
    D.action('p2-' + k, el => {
      const st = D.st('P2');
      st.dec = st.dec || {};
      st.dec[el.dataset.arg] = k === 'ok' ? 'ok' : k === 'fix' ? 'fix' : 'no';
      rerender();
      D.toast(k === 'ok' ? 'Заявка принята' : k === 'fix' ? 'Запрошены исправления' : 'Заявка отклонена');
    });
  });
  D.action('p2-sel', el => { D.st('P2').sel = el.dataset.arg; rerender(); });

  /* ---------- P3 Консоль уведомлений ---------- */
  D.register('P3', {
    tab: null,
    meta: {
      title: 'P3 · Уведомления',
      role: 'Команда организатора',
      fr: ['FR-NTF-06', 'FR-NTF-07', 'FR-NTF-08'],
      ac: ['AC-NTF-05'],
      what: [
        'Форма составления: заголовок, текст, аудитория, расписание отправки.',
        'Окно отмены 5 минут после отправки и лимит 2 рассылки в час.',
        'Предпросмотр уведомления на телефоне.'
      ],
      rules: [
        'Отправленное уведомление можно отменить в течение 5 минут.',
        'Не более 2 рассылок в час на площадку; срочные идут вне лимита.',
        'Аудитория — сегменты по тарифу и роли.'
      ],
      depends: ['матрица каналов TZ_01 §7', 'D-09']
    },
    html(ctx) {
      const st = ctx.state;
      const N = F.NTFC;
      st.title = st.title != null ? st.title : N.preview.title;
      st.text = st.text != null ? st.text : N.preview.text;
      st.aud = st.aud || 0;
      st.sched = st.sched || 0;
      st.sent = !!st.sent;

      const audChips = N.audience.map((a, i) =>
        '<button class="chip' + (st.aud === i ? ' on' : '') + '" data-act="p3-aud" data-arg="' + i + '">' + esc(a) + '</button>').join('');
      const schedChips = N.schedule.map((s, i) =>
        '<button class="chip' + (st.sched === i ? ' on' : '') + '" data-act="p3-sched" data-arg="' + i + '">' + esc(s) + '</button>').join('');

      const left = N.hourlyLimit - N.sentToday;
      const main = '<div class="sec-title" style="margin-top:0">Новое уведомление</div>' +
        '<div class="acc-tbl-wrap" style="padding:18px"><div style="display:grid;grid-template-columns:1.4fr 1fr;gap:18px">' +
        '<div>' +
        '<div class="field" style="margin-bottom:12px"><label for="p3-t">Заголовок</label><input class="input" id="p3-t" maxlength="80" value="' + esc(st.title) + '"></div>' +
        '<div class="field" style="margin-bottom:12px"><label for="p3-x">Текст</label><textarea class="textarea" id="p3-x" maxlength="280" style="min-height:80px">' + esc(st.text) + '</textarea></div>' +
        '<div class="cap" style="margin-bottom:6px">Аудитория</div><div class="chips" style="margin-bottom:12px">' + audChips + '</div>' +
        '<div class="cap" style="margin-bottom:6px">Когда</div><div class="chips">' + schedChips + '</div>' +
        '</div>' +
        '<div><div class="cap" style="margin-bottom:8px">Предпросмотр на телефоне</div>' +
        '<div class="ntf-phone"><div class="np-head">Атланты Сити</div>' +
        '<div class="np-item"><b>' + esc(st.title) + '</b><span>' + esc(st.text) + '</span></div>' +
        '<div class="np-item"><b>Сессия начнётся через час</b><span>«Практикум: юнит-экономика» — Дойбица, 12:30.</span></div>' +
        '<div class="np-app">'+ esc(F.NOW.dateLong) + ' · ' + esc(F.NOW.time) + '</div></div>' +
        '<div style="margin-top:12px" class="banner">' + icon('clock') + '<div class="cap">Окно отмены — ' + N.cancelWindow + ' ' + D.plural(N.cancelWindow, ['минута', 'минуты', 'минут']) + ' после отправки.</div></div>' +
        '<div style="margin-top:8px" class="' + (left > 0 ? 'ntf-ok' : 'ntf-lim') + '">' +
        (left > 0 ? 'Лимит: отправлено ' + N.sentToday + ' из ' + N.hourlyLimit + ' за час — осталось ' + left : 'Лимит исчерпан: ' + N.hourlyLimit + ' рассылки в час') + '</div>' +
        '</div></div>' +
        '<div style="margin-top:14px;display:flex;gap:10px">' +
        '<button class="btn btn-primary" data-act="p3-send"' + ((st.title && st.text && left > 0) ? '' : ' disabled') + '>Отправить</button>' +
        '<button class="btn btn-ghost" data-act="p3-reset">Сбросить</button></div>' +
        (st.sent ? '<div class="banner ok" style="margin-top:12px">' + icon('check') + '<div><div class="b-title">Отправлено</div><div class="cap">Уведомление ушло аудитории «' + esc(N.audience[st.aud]) + '». Отмена возможна ' + N.cancelWindow + ' ' + D.plural(N.cancelWindow, ['минута', 'минуты', 'минут']) + '.</div></div>' +
          '<button class="btn btn-ghost btn-sm" data-act="p3-cancel">Отменить рассылку</button></div>' : '') +
        '</div>';

      const right = '<div class="sec-title" style="margin-top:0">Правила</div>' +
        '<div class="banner">' + icon('info') + '<div class="cap">Не более ' + N.hourlyLimit + ' рассылок в час на площадку. Срочные уведомления идут вне лимита.</div></div>' +
        '<div class="banner">' + icon('clock') + '<div class="cap">После отправки есть ' + N.cancelWindow + ' минут на отмену — дальше уведомления уже у людей.</div></div>' +
        '<div class="banner">' + icon('bell') + '<div class="cap">Доставки по каналам из матрицы: Web Push, Telegram, SMS, e-mail — по типу и настройкам гостя.</div></div>';

      return consoleShell('P3', 'Уведомления', F.NOW.dateLong + ' · рассылки и push', main, right);
    },
    mount(host) {
      const t = host.querySelector('#p3-t'), x = host.querySelector('#p3-x');
      if (t) t.addEventListener('input', () => { D.st('P3').title = t.value; });
      if (x) x.addEventListener('input', () => { D.st('P3').text = x.value; });
    }
  });
  D.action('p3-aud', el => { D.st('P3').aud = parseInt(el.dataset.arg, 10); rerender(); });
  D.action('p3-sched', el => { D.st('P3').sched = parseInt(el.dataset.arg, 10); rerender(); });
  D.action('p3-send', () => {
    const st = D.st('P3');
    if (!st.title || !st.text) return;
    st.sent = true;
    F.NTFC.sentToday += 1;
    rerender();
    D.toast('Уведомление отправлено');
  });
  D.action('p3-cancel', () => {
    const st = D.st('P3');
    st.sent = false;
    F.NTFC.sentToday = Math.max(0, F.NTFC.sentToday - 1);
    rerender();
    D.toast('Рассылка отменена в окне ' + F.NTFC.cancelWindow + ' минут');
  });
  D.action('p3-reset', () => {
    const st = D.st('P3');
    st.title = F.NTFC.preview.title; st.text = F.NTFC.preview.text;
    rerender();
  });

  /* ---------- P4 Дашборд ---------- */
  /* Загрузка залов: вход и выход по отметкам сканеров залов O5 (FR-CHK-07, FR-ANL-08). Данные HALL_FLOW общие с O5,
     поэтому скан на экране O5 меняет числа здесь. Группы менее 5 человек не показываются (FR-ANL-05). */
  function hallLoadHtml() {
    let total = 0;
    /* пороги загрузки: от 80% — заполнен, от 50% — загружен, ниже — свободен (подпись под таблицей) */
    const loadTone = p => p >= 80 ? 'var(--err)' : p >= 50 ? 'var(--warn)' : 'var(--accent-solid)';
    const rows = F.HALL_IDS.map(id => {
      const h = F.hall(id), fl = F.HALL_FLOW[id], inside = fl.entered - fl.exited, hs = F.opsHallSession(id), s = hs.s;
      total += inside;
      const p = Math.min(100, pctOf(inside, h.cap));
      const closed = s && s.access && s.access !== 'all';
      const sess = s
        ? '<button class="con-lnk" data-go="C3/' + esc(s.id) + '">' + esc(s.title) + '</button><div class="chk">' +
          (hs.state === 'now' ? 'идёт, начало ' : 'дальше, начало ') + esc(s.time) + (closed ? ' · закрытая' : '') + '</div>'
        : nothing('сессий больше нет');
      return '<tr><td><button class="con-lnk" data-go="E3/' + id + '">' + esc(h.short) + '</button><div class="chk">до ' + h.cap + ' ' + D.plural(h.cap, ['места', 'мест', 'мест']) + '</div></td>' +
        '<td>' + sess + '</td><td class="num">' + fmt(fl.entered) + '</td><td class="num">' + fmt(fl.exited) + '</td>' +
        '<td><div class="con-load"><span class="con-bar"><i style="width:' + p + '%;background:' + loadTone(p) + '"></i></span><span class="con-load-v">' + fmt(inside) + ' <small>' + p + '%</small></span></div></td></tr>';
    }).join('');
    return '<div class="acc-panel" style="padding:8px 16px 12px">' +
      '<table class="c-table con-halltbl"><thead><tr><th>Зал</th><th>Сессия сейчас</th><th class="num">Вошло</th><th class="num">Вышло</th><th>В зале сейчас, доля вместимости</th></tr></thead><tbody>' + rows + '</tbody></table>' +
      '<div class="cap" style="margin-top:8px">В залах сейчас: <b>' + fmt(total) + '</b> · по отметкам сканеров залов, обновляется не позднее чем через 10 секунд · ' +
      'цвет полосы: до 50% — свободен, 50–79% — загружен, от 80% — заполнен · группы людей меньше 5 не показываются</div></div>';
  }
  function stackHtml(s, withLegend) {
    const p = k => Math.max(0, pctOf(s[k], s.planned));
    return '<div class="con-stack" role="img" aria-label="Выполнено ' + p('done') + '%, заменено ' + p('replaced') + '%, пропущено ' + p('skipped') + '%, впереди ' + p('ahead') + '%">' +
      '<i class="st-done" style="width:' + (s[('done')] / s.planned * 100) + '%"></i><i class="st-rep" style="width:' + (s.replaced / s.planned * 100) + '%"></i>' +
      '<i class="st-skip" style="width:' + (s.skipped / s.planned * 100) + '%"></i><i class="st-ahead" style="width:' + (s.ahead / s.planned * 100) + '%"></i></div>' +
      (withLegend
        ? '<div class="con-legend"><span><i class="legend-dot st-done"></i>выполнено <b>' + fmt(s.done) + '</b></span><span><i class="legend-dot st-rep"></i>заменено <b>' + fmt(s.replaced) + '</b></span>' +
          '<span><i class="legend-dot st-skip"></i>пропущено <b>' + fmt(s.skipped) + '</b></span><span><i class="legend-dot st-ahead"></i>впереди <b>' + fmt(s.ahead) + '</b></span></div>'
        : '');
  }
  function funnelHtml() {
    const OF = F.ONB_FUNNEL, base = OF.steps[0].v;
    const row = (s, i, prev) => '<div class="con-fn"><span class="fn-l">' + esc(s.label) +
      (prev ? '<small>потеряно на шаге: ' + fmt(prev.v - s.v) + '</small>' : '') + '</span>' +
      '<span class="con-bar"><i style="width:' + pctOf(s.v, base) + '%"></i></span><span class="fn-v">' + fmt(s.v) + '</span><span class="fn-p">' + pctOf(s.v, base) + '%</span></div>';
    return OF.steps.map((s, i) => row(s, i, i > 0 ? OF.steps[i - 1] : null)).join('') +
      '<div class="con-fn-sep">После входа</div>' + OF.side.map(s => row(s, 0, null)).join('');
  }

  D.register('P4', {
    tab: null,
    meta: {
      title: 'P4 · Дашборд',
      role: 'Команда организатора',
      fr: ['FR-ANL-04', 'FR-ANL-07', 'FR-ANL-08', 'FR-ANL-10', 'FR-CHK-04', 'FR-ADM-10'],
      ac: ['AC-ANL-01', 'AC-ANL-05', 'AC-ANL-06', 'AC-ANL-08', 'AC-CHK-06'],
      what: [
        'Активации билетов, активные пользователи по часам, заполняемость залов по записи, воронка встреч, оценки сессий (как в v2).',
        'Новое: загрузка залов по отметкам входа и выхода (сканер зала O5), план-факт путей и воронка входа (вход, шаги диагностики, «Усилить путь»).',
        'Ссылки в «План-факт путей» (P8), на карту зала (E3) и в карточку сессии (C3).'
      ],
      rules: [
        'Все числа из фикстур; загрузка залов считается как вошло минус вышло и меняется после скана на экране O5.',
        'Группы меньше 5 человек не показываются (FR-ANL-05); персональные перемещения в дашборд не попадают, только агрегаты.',
        'Воронка входа: «Путь принят» совпадает с числом участников в плане-факте путей; медианное время прохождения диагностики ориентир — 3 минуты (D-45).',
        'Загрузка залов обновляется не позднее чем через 10 секунд после отметки (AC-CHK-06).'
      ],
      depends: ['D-45', 'D-48', 'FR-ANL-05']
    },
    html(ctx) {
      const DSH = F.DASH, C = F.CONSOLE;
      const actPct = Math.round(DSH.activations.done / DSH.activations.total * 100);
      const nowH = +String(F.NOW.time).split(':')[0];
      const W = 560, H = 160, maxV = Math.max(...DSH.hourly.map(h => h.v));
      const bw = W / DSH.hourly.length;
      const hourly = '<svg class="chart" viewBox="0 0 ' + W + ' ' + H + '">' +
        '<line class="grid-l" x1="0" y1="' + (H - 20) + '" x2="' + W + '" y2="' + (H - 20) + '"/>' +
        DSH.hourly.map((h, i) => {
          const fut = +h.h > nowH; /* часы позже текущего — прогноз, не факт */
          const bh = h.v / maxV * (H - 40);
          return '<rect class="bar' + (fut ? ' fut' : '') + '" x="' + (i * bw + 4).toFixed(1) + '" y="' + (H - 20 - bh).toFixed(1) + '" width="' + (bw - 8).toFixed(1) + '" height="' + bh.toFixed(1) + '" rx="3">' +
            '<title>' + h.h + ':00 — ' + h.v + (fut ? ' (прогноз)' : '') + '</title></rect>' +
            '<text class="lbl" x="' + (i * bw + bw / 2).toFixed(1) + '" y="' + (H - 4) + '" text-anchor="middle">' + h.h + '</text>' +
            '<text class="val" x="' + (i * bw + bw / 2).toFixed(1) + '" y="' + (H - 24 - bh).toFixed(1) + '" text-anchor="middle">' + h.v + '</text>';
        }).join('') + '</svg>';
      const fill = DSH.fill.map(f =>
        '<div class="funnel-row"><div class="fr-label">' + esc(f.label) + '</div>' +
        '<div class="fr-bar"><i style="width:' + f.pct + '%"></i></div>' +
        '<div class="fr-val">' + f.pct + '%</div></div>').join('');
      /* воронка встреч — из FIX.logic.meet (FIX.MEET4.funnel) когда состояние готово, иначе фикстура */
      const fn4 = (F.MEET4 && F.S4 && F.S4.meet) ? F.MEET4.funnel() : null;
      const fm = fn4 ? { requests: fn4.sent, confirmed: fn4.accepted, held: fn4.held, noShow: fn4.noshow } : C.meetings;
      const m = fm, mMax = Math.max(1, m.requests);
      const funnel = [['Заявки', m.requests], ['Подтверждено', m.confirmed], ['Состоялось', m.held], ['Неявки', m.noShow]].map(([l, v]) =>
        '<div class="funnel-row"><div class="fr-label">' + l + '</div>' +
        '<div class="fr-bar"><i style="width:' + Math.round(v / mMax * 100) + '%;background:' + (l === 'Неявки' ? 'var(--err)' : 'var(--accent-solid)') + '"></i></div>' +
        '<div class="fr-val">' + v + '</div></div>').join('');
      const ratings = DSH.ratings.map(r =>
        '<div class="funnel-row"><div class="fr-label">' + r.stars + ' из 5</div>' +
        '<div class="fr-bar"><i style="width:' + r.pct + '%"></i></div>' +
        '<div class="fr-val">' + r.pct + '%</div></div>').join('');

      const pf = F.pfSum('all'), OF = F.ONB_FUNNEL;
      const pfPanel = '<div class="acc-panel"><div class="con-ph"><div class="cap">План-факт путей · все дни</div><button class="con-lnk" data-go="P8">Подробно</button></div>' +
        '<div class="con-pf-big"><span class="num">' + fmt(pf.done) + '</span><span class="cap">выполнено из ' + fmt(pf.planned) + ' запланированных пунктов · ' + fmt(F.PF.people) + ' ' + D.plural(F.PF.people, ['участник', 'участника', 'участников']) + ' с путём</span></div>' +
        stackHtml(pf, true) + '</div>';
      const onbPanel = '<div class="acc-panel"><div class="cap" style="margin-bottom:8px">Воронка входа · от активации билета до принятого пути</div>' + funnelHtml() +
        '<div class="cap" style="margin-top:8px">Медианное время прохождения трёх шагов: <b>' + esc(OF.median) + '</b> (ориентир — 3 минуты)</div></div>';

      /* «Требует внимания»: очереди и отклонения со ссылками на экраны решений */
      const attn = [];
      const pendMod = modPendingCount();
      if (pendMod) attn.push({ n: pendMod, txt: 'записей ждут решения модератора', go: 'P9', lbl: 'Открыть модерацию' });
      const newAcc = (F.ACC_QUEUE || []).filter(a => !((D.st('P2').dec) || {})[a.id]).length;
      if (newAcc) attn.push({ n: newAcc, txt: 'новых заявок на аккредитацию', go: 'P2', lbl: 'Открыть аккредитацию' });
      if (fm.noShow) attn.push({ n: fm.noShow, txt: 'неявок на встречах за день', go: 'P1', lbl: 'Табло встреч' });
      const attnPanel = attn.length
        ? '<div class="acc-panel" style="border-color:var(--warn)"><div class="con-ph"><div class="cap" style="color:var(--warn);font-weight:700">Требует внимания</div></div>' +
          attn.map(a => '<button class="con-lnk" style="width:100%;justify-content:space-between" data-go="' + a.go + '">' +
            '<span><b>' + a.n + '</b> ' + esc(a.txt) + '</span><span>' + esc(a.lbl) + ' ' + icon('chevR') + '</span></button>').join('') + '</div>'
        : '';

      const main = '<div class="stat-tiles four" style="margin-bottom:16px">' +
        '<div class="stat-tile"><span class="num">' + DSH.activations.done.toLocaleString('ru') + '</span><span class="lbl">активаций · из ' + DSH.activations.total.toLocaleString('ru') + '</span></div>' +
        '<div class="stat-tile"><span class="num">' + actPct + '%</span><span class="lbl">билетов активировано</span></div>' +
        '<div class="stat-tile"><span class="num">' + fm.held + '</span><span class="lbl">встреч состоялось · из ' + fm.requests + ' заявок</span></div>' +
        '<div class="stat-tile"><span class="num">' + fm.noShow + '</span><span class="lbl">неявок</span></div></div>' +
        attnPanel +
        '<div class="sec-title" style="margin-top:16px">Загрузка залов · вход и выход</div>' + hallLoadHtml() +
        '<div class="con-grid2" style="margin-top:16px">' + pfPanel + onbPanel + '</div>' +
        '<div class="sec-title">Активные пользователи по часам</div>' +
        '<div class="acc-tbl-wrap" style="padding:14px">' + hourly +
        '<div class="cap" style="margin-top:6px">Сейчас ' + esc(F.NOW.time) + ' — столбцы позже ' + nowH + ':00 прогнозные (приглушены), подписи над столбцами — значения.</div></div>' +
        '<div class="con-grid2" style="margin-top:16px">' +
        '<div class="acc-panel"><div class="cap" style="margin-bottom:8px">Заполняемость залов по записи</div>' + fill + '</div>' +
        '<div class="acc-panel"><div class="cap" style="margin-bottom:8px">Воронка встреч</div>' + funnel + '</div></div>' +
        '<div class="acc-panel" style="margin-top:14px"><div class="cap" style="margin-bottom:8px">Оценки сессий</div>' + ratings + '</div>' + metricsPanel();

      /* «Больше всего людей» — по числу человек (opsInside), а не по доле вместимости */
      const hallPeople = F.HALL_IDS.map(id => ({ id: id, n: F.opsInside(id), p: pctOf(F.opsInside(id), F.hall(id).cap) }));
      const topN = hallPeople.slice().sort((a, b) => b.n - a.n)[0];
      const topP = hallPeople.slice().sort((a, b) => b.p - a.p)[0];
      const right = '<div class="sec-title" style="margin-top:0">Итого за день</div>' +
        '<div class="banner">' + icon('star') + '<div class="cap">Пик активности — ' + (function (pk) { return pk.h + ':00 (' + pk.v + ' активных)'; })(DSH.hourly.reduce((a, b) => a.v > b.v ? a : b)) + '. Часы после ' + F.NOW.time.slice(0, 2) + ':00 на графике — прогноз.</div></div>' +
        '<div class="banner">' + icon('check') + '<div class="cap">Конверсия воронки встреч: ' + Math.round(m.held / m.requests * 100) + '% от заявок до состоявшихся.</div></div>' +
        '<div class="banner">' + icon('building') + '<div class="cap">Больше всего людей сейчас в зале «' + esc(F.hall(topN.id).short) + '»: ' + fmt(topN.n) + ' (' + topN.p + '% вместимости). По доле заполнен «' + esc(F.hall(topP.id).short) + '» — ' + topP.p + '%.</div></div>' +
        '<div class="banner">' + icon('route') + '<div class="cap">Путь принят у ' + pctOf(OF.steps[4].v, OF.steps[0].v) + '% активировавших билет. Диагностику не закончили ' + fmt(OF.steps[0].v - OF.steps[3].v) + ' ' + D.plural(OF.steps[0].v - OF.steps[3].v, ['человек', 'человека', 'человек']) + '.</div></div>' +
        '<div class="banner">' + icon('info') + '<div class="cap">Все числа демо. Загрузка залов меняется после скана на экране «Сканер зала».</div></div>' +
        '<button class="btn btn-secondary btn-block" style="margin-top:6px" data-go="O5">Открыть сканер зала</button>';
      return consoleShell('P4', 'Дашборд', F.NOW.dateLong + ' · метрики площадки', main, right);
    }
  });

  /* ---------- P5 Параметры ---------- */
  /* Параметры новых модулей (D-40, D-46, D-49, FR-ADM-08): значения, которые заказчик не назвал, показываются «не задано».
     Меняются в листе с подтверждением и пишутся в журнал аудита (FR-ADM-03). Волонтёры залов и параметры зоны B2B — здесь же. */
  const STATUS_TAG = {
    set: () => tag('задано', 'ok'),
    suggested: () => tag('предложено, согласовать', 'accent'),
    clarify: () => tag('уточнить', 'warn'),
    unset: () => tag('не задано')
  };
  const PHINT = {
    pct: 'Целое число от 0 до 100, в процентах',
    int: 'Целое число, 0 или больше',
    hours: 'Число часов, 1 или больше',
    text: 'Короткая формулировка до 120 знаков'
  };
  const byName = (a, b) => a.name.localeCompare(b.name, 'ru');
  function auditFeed(limit) {
    return F.AUDIT.slice(0, limit).map(e =>
      '<div class="feed-item"><span class="feed-kind"></span><div style="flex:1;min-width:0"><div class="feed-time">' + esc(e.t) + ' · ' + esc(e.who) + '</div>' +
      '<div class="feed-text">' + esc(e.what) + '</div>' +
      (e.reason ? '<div class="feed-time">причина: ' + esc(e.reason) + '</div>' : '') +
      (e.before || e.after ? '<div class="feed-time">было: ' + esc(e.before || 'не задано') + ' · стало: ' + esc(e.after || 'не задано') + '</div>' : '') + '</div></div>').join('');
  }
  function volCell(shId, hId) {
    const ids = (F.HALL_ASSIGN[shId] || {})[hId] || [];
    const me = ids.indexOf(F.O5_ME.vol) >= 0;
    return '<button class="con-cell' + (me ? ' is-me' : '') + '" data-act="p5-vol" data-arg="' + shId + '|' + hId + '" aria-label="Назначить волонтёров: ' + esc(F.hall(hId).short) + ', ' + esc(F.SHIFTS.filter(s => s.id === shId)[0].label) + '">' +
      ids.map(i => '<span>' + esc((F.opsVolunteer(i) || {}).name || '—') + '</span>').join('') + '</button>';
  }

  D.register('P5', {
    tab: null,
    meta: {
      title: 'P5 · Параметры',
      role: 'Команда организатора',
      fr: ['FR-ADM-04', 'FR-ADM-08', 'FR-ADM-10', 'FR-ADM-03', 'FR-CHK-07', 'FR-PATH-06', 'FR-PATH-07', 'FR-FEED-08', 'FR-AI-07'],
      ac: ['AC-ADM-06', 'AC-ADM-01', 'AC-ADM-08', 'AC-PATH-06', 'AC-CHK-07'],
      what: [
        'Параметры новых модулей: доля платных пунктов в пути (30%, значение предложено), число пересборок в сутки, квоты постов по пакетам «Экспо», «Экспо+», «Премиум», срок жизни записи в ленте, лимиты чатов, лимит ИИ, подбор. Значения, которые заказчик не назвал, показаны «не задано».',
        'Волонтёры залов по сменам: на зал и смену назначают двух (D-48); назначение меняет доступ в сканере зала O5.',
        'Нетворкинг-зона B2B: вместимость, место, брендирование, номера столов (D-55); пока место и столы не заполнены, зона участникам не показывается.',
        'Флаги функций и параметры из ТЗ (раздел 4) как в v2. Журнал изменений справа.'
      ],
      rules: [
        'Каждый параметр меняется без релиза и применяется не позднее чем через 60 секунд; изменение пишется в журнал со значениями до и после (AC-ADM-06).',
        'Изменение, флаг и назначение подтверждаются нажатием кнопки в листе.',
        'Статусы значений: задано решением заказчика, предложено (согласовать), уточнить, не задано. Выдуманных значений нет.',
        'Квота постов «Экспо» равна 0 по трактовке заказчика D-40 (уточнить, O-19); правило квот не редактируется здесь, оно задано пакетами.'
      ],
      depends: ['D-40', 'D-46', 'D-48', 'D-49', 'D-55', 'O-19', 'O-23', 'O-27', 'O-33']
    },
    html(ctx) {
      const st = ctx.state;
      st.grp = st.grp || 'all';
      const prm = F.PARAMS_V3.filter(p => st.grp === 'all' || p.group === st.grp);
      const grpChips = F.PARAM_GROUPS.map(g =>
        '<button class="chip' + (st.grp === g[0] ? ' on' : '') + '" data-act="p5-grp" data-arg="' + g[0] + '">' + esc(g[1]) + '</button>').join('');
      /* лимиты ИИ по режимам живут на экране P10: здесь строка-сводка по ним (FR-AI-07) */
      const aiSet = F.AI_MODES.filter(m => m.limit != null).length;
      const aiLimRow = '<tr><td><div class="t-name">Лимит ИИ по режимам</div><div class="chk">FR-AI-07 · меняет: админ · девять режимов, значения задаются на экране «ИИ и бюджет»</div></td>' +
        '<td class="con-v">' + (aiSet ? 'задан у ' + aiSet + ' из ' + F.AI_MODES.length : nothing()) + '</td><td>' + (aiSet ? STATUS_TAG.set() : STATUS_TAG.unset()) + '</td>' +
        '<td class="r"><button class="btn btn-ghost btn-sm" data-go="P10">Открыть</button></td></tr>';
      const rows = prm.map(p =>
        '<tr><td><div class="t-name">' + esc(p.name) + '</div><div class="chk">' + esc(p.ref) + ' · меняет: ' + esc(p.who) + (p.note ? ' · ' + esc(p.note) : '') + '</div></td>' +
        '<td class="con-v">' + (p.value == null ? nothing() : esc(p.value)) + '</td><td>' + STATUS_TAG[p.status]() + '</td>' +
        '<td class="r">' + (p.kind === 'fixed' ? '<span class="cap">правило</span>' : '<button class="btn btn-ghost btn-sm" data-act="p5-edit" data-arg="' + p.id + '">Изменить</button>') + '</td></tr>' +
        (p.id === 'n03' ? aiLimRow : '')).join('');
      const unset = F.PARAMS_V3.filter(p => p.status === 'unset').length;

      const jump = [['p5-new', 'Новые модули'], ['p5-vol', 'Волонтёры залов'], ['p5-b2b', 'Зона B2B'], ['p5-w4', 'Правила волны 4'], ['p5-codex', 'Кодекс и согласия'], ['p5-flags', 'Флаги'], ['p5-old', 'Параметры из ТЗ']]
        .map(j => '<button class="chip" data-act="p5-jump" data-arg="' + j[0] + '">' + j[1] + '</button>').join('');

      const hallRows = F.HALL_IDS.map(h =>
        '<tr><td class="t-name">' + esc(F.hall(h).short) + '</td>' + F.SHIFTS.map(s => '<td>' + volCell(s.id, h) + '</td>').join('') + '</tr>').join('');
      const vol = '<div class="acc-panel" style="padding:8px 14px"><table class="c-table con-voltbl"><thead><tr><th>Зал</th>' +
        F.SHIFTS.map(s => '<th>' + esc(s.label) + ' · ' + esc(s.from) + '–' + esc(s.to) + '</th>').join('') + '</tr></thead><tbody>' + hallRows + '</tbody></table>' +
        '<div class="cap" style="margin-top:6px">На зал и смену назначают двух волонтёров-админов (D-48). Нажмите на ячейку, чтобы изменить. Выделена ячейка волонтёра, чьё устройство открыто в сканере зала.</div></div>';

      const zoneReady = !!(F.B2B_ZONE.filter(z => z.id === 'place')[0].value && F.B2B_ZONE.filter(z => z.id === 'tables')[0].value);
      const zone = '<div class="acc-panel">' + F.B2B_ZONE.map(z =>
        '<div class="toggle-row"><div><div class="tr-title" style="font-weight:500;font-size:14px">' + esc(z.label) + '</div></div><div class="con-v">' +
        (z.value == null ? nothing() : esc(z.value)) + '</div></div>').join('') +
        '<div style="display:flex;gap:12px;align-items:center;margin-top:10px"><button class="btn btn-secondary btn-sm" data-act="p5-zone">Заполнить параметры зоны</button>' +
        '<span class="cap">' + (zoneReady ? 'Место и столы заполнены: зона показывается участникам.' : 'Пока место и столы не заполнены, зона участникам не показывается.') + '</span></div></div>';

      const cxPending = !!(F.CODEX_V4 && F.CODEX_V4.pending);
      const flags = '<div class="acc-panel">' + F.PARAM_FLAGS.map(f =>
        '<div class="toggle-row"><div class="tr-title" style="font-weight:500;font-size:14px">' + esc(f.name) + '</div>' + sw('p5-flag', f.id, f.on, f.name) + '</div>').join('') +
        /* демо-переключатель новой версии кодекса (RW-LEG-01): при включении у принявших 1.0
           показывается лист повторного принятия (L10), версия в A4C/L10 меняется на pending */
        '<div class="toggle-row"><div class="tr-title" style="font-weight:500;font-size:14px">Демо: новая версия кодекса участника</div>' +
        sw('p5-codexver', '', cxPending, 'Демо: новая версия кодекса участника') + '</div>' +
        '<div class="cap" style="margin-top:8px">Действующая версия кодекса: ' + esc(F.CODEX_V4 ? (F.CODEX_V4.pending || F.CODEX_V4.version) : '—') +
        '. Пока переключатель включён, участникам с принятием старой версии показывается лист повторного принятия.</div>' +
        '<div class="cap" style="margin-top:4px">Режимы ИИ включаются на экране «ИИ и бюджет» (P10).</div></div>';

      const old = F.PARAMS.map(p =>
        '<tr><td class="t-name">' + esc(p.param) + '</td><td>' + esc(p.value) + '</td><td class="cap">' + esc(p.who) + '</td></tr>').join('');

      const main = '<div class="chips" style="margin-bottom:6px">' + jump + '</div>' +
        '<div class="sec-title" id="p5-new" style="margin-top:6px">Параметры новых модулей</div>' +
        '<div class="cap" style="margin-bottom:8px">Решения D-40, D-46, D-48, D-49 и параметры из ТЗ (FR-ADM-08). Не задано заказчиком: ' + (unset + (aiSet ? 0 : 1)) + ' из ' + (F.PARAMS_V3.length + 1) + '.</div>' +
        '<div class="chips" style="margin-bottom:6px">' + grpChips + '</div>' +
        '<div class="acc-panel" style="padding:4px 14px"><table class="c-table con-ptbl"><thead><tr><th>Параметр</th><th>Значение</th><th>Статус</th><th></th></tr></thead><tbody>' + rows + '</tbody></table></div>' +
        '<div class="sec-title" id="p5-vol">Волонтёры залов по сменам</div>' + vol +
        '<div class="sec-title" id="p5-b2b">Нетворкинг-зона B2B</div>' + zone +
        w3Block() + w4Block() + clockBlock() + codexBlock() +
        '<div class="sec-title" id="p5-flags">Флаги функций</div>' + flags +
        '<div class="sec-title" id="p5-old">Параметры и лимиты из ТЗ, раздел 4</div>' +
        '<div class="acc-panel" style="padding:8px 14px;overflow-x:auto"><table class="c-table"><thead><tr><th>Параметр</th><th>Значение</th><th>Меняет</th></tr></thead><tbody>' + old + '</tbody></table></div>';

      const right = '<div class="sec-title" style="margin-top:0">Журнал изменений</div>' + auditFeed(7) +
        '<div class="banner" style="margin-top:14px">' + icon('info') + '<div class="cap">Значения по умолчанию из ТЗ. Квота Оптимума = 0: запись на менторские и гостиные закрыта, они доступны тарифам Бизнес и Первый класс.</div></div>' +
        '<div class="banner" style="margin-top:8px">' + icon('clock') + '<div class="cap">Изменение применяется не позднее чем через 60 секунд, подтверждённые встречи не пересчитываются.</div></div>';
      return consoleShell('P5', 'Параметры', 'квоты, лимиты, волонтёры, флаги функций', main, right);
    }
  });
  D.action('p5-grp', el => { D.st('P5').grp = el.dataset.arg; rerender(); });
  D.action('p5-jump', el => {
    const t = document.getElementById(el.dataset.arg);
    if (t && t.scrollIntoView) t.scrollIntoView({ block: 'start', behavior: 'smooth' });
  });

  /* изменение параметра нового модуля */
  D.action('p5-edit', el => {
    const p = F.PARAMS_V3.filter(x => x.id === el.dataset.arg)[0];
    if (!p) return;
    const cur = p.value == null ? '' : (p.kind === 'text' ? String(p.value) : String(p.value).replace(/[^\d]/g, ''));
    dialog('Изменить параметр',
      '<div class="con-sheet-lead"><b>' + esc(p.name) + '</b><div class="cap" style="margin-top:2px">' + esc(p.ref) + ' · меняет: ' + esc(p.who) + '</div></div>' +
      '<div class="con-field"><label for="p5-v">Новое значение</label>' +
      '<input class="input" id="p5-v" value="' + esc(cur) + '" ' + (p.kind === 'text' ? 'maxlength="120"' : 'inputmode="numeric" maxlength="4"') + ' autocomplete="off">' +
      '<div class="con-hint">' + esc(PHINT[p.kind] || '') + '</div><div class="con-err" id="p5-v-err"></div></div>' +
      '<div class="con-sheet-note">Сейчас: ' + (p.value == null ? 'не задано' : esc(p.value)) + '. Изменение применится не позднее чем через 60 секунд и запишется в журнал со значениями до и после.</div>',
      'Сохранить', 'p5-save', p.id);
  });
  D.action('p5-save', el => {
    const p = F.PARAMS_V3.filter(x => x.id === el.dataset.arg)[0];
    if (!p) return;
    const v = val('p5-v');
    let out;
    if (p.kind === 'text') {
      if (!v) { setErr('p5-v', 'Введите значение'); return; }
      out = v;
    } else {
      if (!/^\d+$/.test(v)) { setErr('p5-v', 'Введите целое число'); return; }
      const n = parseInt(v, 10);
      if (p.kind === 'pct' && n > 100) { setErr('p5-v', 'Доля не может быть больше 100%'); return; }
      if (p.kind === 'hours' && n < 1) { setErr('p5-v', 'Срок не меньше 1 часа'); return; }
      if (p.id === 'n10' && (n < 1 || n > 4)) { setErr('p5-v', 'Волонтёров на смену — от 1 до 4'); return; }
      if (p.id === 'n03' && n < 1) { setErr('p5-v', 'Лимит не меньше 1 запроса'); return; }
      out = p.kind === 'pct' ? n + '%' : p.kind === 'hours' ? n + ' ч' : String(n);
    }
    const before = p.value == null ? 'не задано' : p.value;
    p.value = out; p.status = 'set'; p.note = 'изменено в консоли';
    if (p.id === 'n03') F.AI_TOTAL.perPerson = parseInt(out, 10);
    audit('Администратор', 'Параметр «' + p.name + '»', '', before, out);
    D.closeSheet();
    rerender();
    D.toast('Параметр сохранён: ' + out);
  });

  /* волонтёры зала на смену */
  const volN = () => { const p = F.PARAMS_V3.filter(x => x.id === 'n10')[0]; const n = p ? parseInt(p.value, 10) : 2; return n >= 1 && n <= 4 ? n : 2; };
  const VOL_ORD = ['Первый', 'Второй', 'Третий', 'Четвёртый'], VOL_ID = ['p5-va', 'p5-vb', 'p5-vc', 'p5-vd'];
  D.action('p5-vol', el => {
    const parts = el.dataset.arg.split('|'), shId = parts[0], hId = parts[1];
    const sh = F.SHIFTS.filter(s => s.id === shId)[0], ids = F.HALL_ASSIGN[shId][hId];
    const opts = sel => F.VOLUNTEERS.slice().sort(byName).map(v => '<option value="' + v.id + '"' + (v.id === sel ? ' selected' : '') + '>' + esc(v.name) + '</option>').join('');
    dialog('Волонтёры зала',
      '<div class="con-sheet-lead"><b>' + esc(F.hall(hId).short) + '</b> · ' + esc(sh.label) + ', ' + esc(sh.from) + '–' + esc(sh.to) + '</div>' +
      Array.from({ length: volN() }, (_, i) => '<div class="con-field"><label for="' + VOL_ID[i] + '">' + VOL_ORD[i] + ' волонтёр</label><select class="input" id="' + VOL_ID[i] + '">' + opts(ids[i]) + '</select>' + (i === volN() - 1 ? '<div class="con-err" id="' + VOL_ID[i] + '-err"></div>' : '') + '</div>').join('') +
      '<div class="con-sheet-note">Волонтёров на смену: ' + volN() + ' (параметр «Волонтёров-сканеров на смену в зале»). Один волонтёр работает в одном зале смены. Назначение меняет доступ к сканеру зала; запись попадёт в журнал.</div>',
      'Назначить', 'p5-vol-save', el.dataset.arg);
  });
  D.action('p5-vol-save', el => {
    const parts = el.dataset.arg.split('|'), shId = parts[0], hId = parts[1];
    const n = volN(), sel = Array.from({ length: n }, (_, i) => val(VOL_ID[i])), errId = VOL_ID[n - 1];
    if (sel.some((v, i) => sel.indexOf(v) !== i)) { setErr(errId, n === 2 ? 'Выберите двух разных волонтёров' : 'Выберите разных волонтёров'); return; }
    const clash = F.HALL_IDS.filter(h => h !== hId && (F.HALL_ASSIGN[shId][h] || []).some(v => sel.indexOf(v) >= 0))[0];
    if (clash) {
      const who = (F.HALL_ASSIGN[shId][clash] || []).filter(v => sel.indexOf(v) >= 0)[0];
      setErr(errId, (F.opsVolunteer(who) || {}).name + ' уже назначен(а) в зал «' + F.hall(clash).short + '» этой смены');
      return;
    }
    const nm = ids => ids.map(i => (F.opsVolunteer(i) || {}).name).join(', ');
    const before = nm(F.HALL_ASSIGN[shId][hId]);
    F.HALL_ASSIGN[shId][hId] = sel;
    audit('Администратор', 'Назначение волонтёров: ' + F.hall(hId).short + ', ' + F.SHIFTS.filter(s => s.id === shId)[0].label, '', before, nm(sel));
    D.closeSheet();
    rerender();
    D.toast('Волонтёры назначены: ' + F.hall(hId).short);
  });

  /* параметры нетворкинг-зоны B2B (D-55) */
  D.action('p5-zone', () => {
    const z = F.B2B_ZONE;
    const f = (id, label, hint, num) => {
      const cur = z.filter(x => x.id === id)[0].value;
      return '<div class="con-field"><label for="p5-z-' + id + '">' + label + '</label><input class="input" id="p5-z-' + id + '" value="' + esc(cur == null ? '' : cur) + '" maxlength="80"' +
        (num ? ' inputmode="numeric"' : '') + '><div class="con-hint">' + hint + '</div><div class="con-err" id="p5-z-' + id + '-err"></div></div>';
    };
    dialog('Нетворкинг-зона B2B',
      f('cap', 'Вместимость, человек', 'Целое число; оставьте пустым, если не определена', true) +
      f('place', 'Место на планировке Экспо', 'Название или номер площадки') +
      f('brand', 'Брендирование', 'Кто оформляет зону') +
      f('tables', 'Номера столов', 'Например: 1–12') +
      '<div class="con-sheet-note">Значения заказчик не называл (D-55): уточняются по планировке Экспо. Пустые поля остаются «не задано».</div>',
      'Сохранить', 'p5-zone-save');
  });
  D.action('p5-zone-save', () => {
    const capV = val('p5-z-cap');
    if (capV && !/^\d+$/.test(capV)) { setErr('p5-z-cap', 'Введите целое число'); return; }
    let changed = 0;
    F.B2B_ZONE.forEach(zz => {
      const v = val('p5-z-' + zz.id) || null;
      if (v !== zz.value) {
        audit('Администратор', 'Нетворкинг-зона B2B: ' + zz.label.toLowerCase(), '', zz.value == null ? 'не задано' : zz.value, v == null ? 'не задано' : v);
        zz.value = v; changed++;
      }
    });
    D.closeSheet();
    rerender();
    D.toast(changed ? 'Параметры зоны сохранены' : 'Изменений нет');
  });

  /* флаги функций с подтверждением */
  D.action('p5-flag', el => {
    const f = F.PARAM_FLAGS.filter(x => x.id === el.dataset.arg)[0];
    if (!f) return;
    dialog(f.on ? 'Выключить функцию?' : 'Включить функцию?',
      '<div class="con-sheet-lead"><b>' + esc(f.name) + '</b></div><div class="cap" style="font-size:13.5px;line-height:1.5;color:var(--ink)">' +
      (f.on ? 'Функция перестанет показываться участникам; выключенный флаг не показывает интерфейс.' : 'Функция появится у участников не позднее чем через 60 секунд.') + '</div>' +
      '<div class="con-sheet-note">Изменение запишется в журнал со значениями до и после.</div>',
      f.on ? 'Выключить' : 'Включить', 'p5-flag-ok', f.id);
  });
  D.action('p5-flag-ok', el => {
    const f = F.PARAM_FLAGS.filter(x => x.id === el.dataset.arg)[0];
    if (!f) return;
    f.on = !f.on;
    audit('Администратор', 'Флаг функции «' + f.name + '»', '', f.on ? 'выключено' : 'включено', f.on ? 'включено' : 'выключено');
    D.closeSheet();
    rerender();
    D.toast(f.name + ': ' + (f.on ? 'включено' : 'выключено'));
  });
  /* демо-переключатель версии кодекса: pending=следующая минорная → PS.codexPending()=true
     у принявших старую (RW-LEG-01); после принятия pending становится действующей версией */
  const codexToggle = () => {
    const cx = F.CODEX_V4;
    if (!cx) { return; }
    const was = !!cx.pending;
    if (was) { cx.pending = null; }
    else {
      const p = String(cx.version || '1.0').split('.');
      cx.pending = (parseInt(p[0], 10) || 1) + '.' + ((parseInt(p[1], 10) || 0) + 1);
    }
    audit('Администратор', 'Демо: версия кодекса участника', 'проверка повторного принятия (RW-LEG-01)', was ? cx.pending || cx.version : cx.version, was ? cx.version : cx.pending);
    rerender();
    D.toast(was ? 'Действующая версия кодекса: ' + cx.version : 'Подставлена версия кодекса ' + cx.pending + ' — у принявших ' + cx.version + ' появится лист повторного принятия', 3600);
  };
  D.action('p5-codexver', codexToggle);
  D.action('p5-codexreq', codexToggle);

  /* ---------- P6 Синхронизация программы ---------- */
  D.register('P6', {
    tab: null,
    meta: {
      title: 'P6 · Синхронизация программы',
      role: 'Команда организатора',
      fr: ['FR-INT-05'],
      ac: ['AC-INT-05'],
      what: [
        'Журнал изменений фида программы: версия, время, что изменилось, источник.',
        'Последняя версия фида и статус синхронизации.',
        'Фильтр по источнику: фид программы или ручной редактор.'
      ],
      rules: [
        'Каждое изменение фида — новая версия с меткой времени.',
        'Изменения помечаются в приложении пользователей меткой «изменено».',
        'Ручные правки редактора и фида не конфликтуют: приоритет у фида по расписанию.'
      ],
      depends: ['фид программы', 'редактор']
    },
    html(ctx) {
      const last = F.SYNC_JOURNAL[0];
      const rows = F.SYNC_JOURNAL.map(j =>
        '<tr><td class="cap">' + esc(j.ver) + '</td><td class="cap">' + esc(j.time) + '</td>' +
        '<td class="t-name">' + esc(j.what) + '</td><td class="cap">' + esc(j.by) + '</td></tr>').join('');
      const main = '<div class="sec-title" style="margin-top:0">Статус</div>' +
        '<div class="stat-tiles four" style="margin-bottom:16px">' +
        '<div class="stat-tile"><span class="num">' + esc(last.ver) + '</span><span class="lbl">последняя версия</span></div>' +
        '<div class="stat-tile"><span class="num">' + esc(last.time) + '</span><span class="lbl">обновлено</span></div>' +
        '<div class="stat-tile"><span class="num">' + F.SYNC_JOURNAL.length + '</span><span class="lbl">изменений за 2 дня</span></div>' +
        '<div class="stat-tile"><span class="num" style="color:var(--ok)">ок</span><span class="lbl">синхронизация</span></div></div>' +
        '<div class="sec-title">Журнал изменений</div>' +
        '<div class="acc-panel" style="padding:8px 14px;overflow-x:auto"><table class="c-table"><thead><tr><th>Версия</th><th>Время</th><th>Изменение</th><th>Источник</th></tr></thead><tbody>' + rows + '</tbody></table></div>';
      const right = '<div class="sec-title" style="margin-top:0">Как это работает</div>' +
        '<div class="banner">' + icon('info') + '<div class="cap">Фид публикуется по расписанию; каждое изменение получает версию. Пользователи видят метку «изменено» у затронутых сессий.</div></div>' +
        '<div class="banner">' + icon('refresh') + '<div class="cap">Записанным на изменённую сессию уходит уведомление по каналам из их настроек.</div></div>';
      return consoleShell('P6', 'Синхронизация программы', 'журнал фида · последняя версия ' + last.ver, main, right);
    }
  });

  /* ---------- P7 Оценки спикеров ---------- */
  D.register('P7', {
    tab: null,
    meta: {
      title: 'P7 · Оценки спикеров',
      role: 'Команда организатора',
      fr: ['FR-NOTE-05'],
      ac: ['AC-NOTE-05'],
      what: [
        'Агрегированные оценки спикеров: средняя, число оценок, распределение.',
        'Показ только при не менее 5 оценках — анонимность малого числа.',
        'Распределение оценок столбцами 1–5.'
      ],
      rules: [
        'Спикер виден в рейтинге при 5+ оценках; меньше — скрыт до порога.',
        'Оценки анонимны: видны только агрегаты, не голоса.',
        'Распределение считается по шкале 1–5 после сессии.'
      ],
      depends: ['оценки сессий', 'анонимность']
    },
    html(ctx) {
      /* порядок: по убыванию средней; ниже порога в 5 оценок — только в «Мало оценок» (FR-ANL-05) */
      const shown = F.SPEAKER_RATINGS.filter(r => r.show).slice().sort((a, b) => b.avg - a.avg);
      const rows = shown.map(r => {
        const max = Math.max.apply(null, r.dist);
        const bars = r.dist.map((v, i) =>
          '<div class="vbar-col" style="height:56px"><div class="vbar" style="height:' + Math.round(v / max * 100) + '%"></div>' +
          '<div class="vbar-lbl">' + (5 - i) + '</div></div>').join('');
        return '<div class="acc-panel"><div style="display:flex;justify-content:space-between;align-items:baseline;gap:10px;flex-wrap:wrap">' +
          '<div><b>' + esc(r.speaker) + '</b> <span class="cap">· ' + r.count + ' оценок</span></div>' +
          '<div style="font-family:var(--font-display);font-size:24px;color:var(--accent-display)">' + r.avg.toFixed(1) + ' <span class="cap" style="font-family:var(--font-accent);font-size:11px">из 5</span></div></div>' +
          '<div class="vbars" style="height:56px;margin-top:10px">' + bars + '</div></div>';
      }).join('');
      const hidden = F.SPEAKER_RATINGS.filter(r => !r.show).map(r =>
        '<div class="feed-item"><span class="feed-kind"></span><div class="feed-text"><b>' + esc(r.speaker) + '</b> — ' + r.count + ' ' + D.plural(r.count, ['оценка', 'оценки', 'оценок']) + ', покажется при 5+</div></div>').join('');
      const main = '<div class="sec-title" style="margin-top:0">Спикеры · по убыванию средней · ' + shown.length + ' ' + D.plural(shown.length, ['спикер', 'спикера', 'спикеров']) + '</div>' + rows;
      const right = '<div class="sec-title" style="margin-top:0">Мало оценок</div>' + hidden +
        '<div class="banner" style="margin-top:14px">' + icon('info') + '<div class="cap">Порог показа — 5 оценок: защита от деанонимизации при малом числе голосов. Спикеры ниже порога видны только здесь, без средней и распределения.</div></div>';
      return consoleShell('P7', 'Оценки спикеров', 'агрегаты и распределение · демо-оценки · порог 5 оценок', main, right);
    }
  });

  /* ---------- P8 План-факт путей ---------- */
  /* Запланировано — пункты, принятые в путь; выполнено — по отметке прихода (сканер зала, встреча, стенд) или вручную;
     срезы по дням, залам и типам; группы меньше 5 человек не показываются (FR-ANL-05, FR-ANL-07, FR-PATH-16). */
  function pfRowHtml(r, by, selDay) {
    const lbl = (by === 'hall' && r.key !== 'none')
      ? '<button class="con-lnk" data-go="E3/' + esc(r.key) + '">' + esc(r.label) + '</button>'
      : '<span class="t-name">' + esc(r.label) + '</span>';
    if (r.hidden) {
      return '<tr class="con-hidden"><td>' + lbl + '</td><td class="num">меньше 5</td><td colspan="6"><span class="con-unset">меньше 5 человек не показываются</span></td></tr>';
    }
    const s = r.sum, passed = s.done + s.replaced + s.skipped;
    const p = passed ? pctOf(s.done, passed) : null;
    return '<tr' + (by === 'day' && selDay === r.key.slice(0, 5) ? ' class="on"' : '') + '><td>' + lbl + '</td><td class="num">' + fmt(r.people) + '</td>' +
      '<td class="num">' + fmt(s.planned) + '</td><td class="num">' + fmt(s.done) + '</td><td class="num">' + fmt(s.replaced) + '</td>' +
      '<td class="num">' + fmt(s.skipped) + '</td><td class="num">' + fmt(s.ahead) + '</td>' +
      '<td>' + (p == null ? '<span class="con-unset">окна впереди</span>' : '<div class="con-load"><span class="con-bar"><i style="width:' + p + '%"></i></span><span class="con-load-v" style="width:44px">' + p + '%</span></div>') + '</td></tr>';
  }
  D.register('P8', {
    tab: null,
    meta: {
      title: 'P8 · План-факт путей',
      role: 'Команда организатора',
      fr: ['FR-ANL-07', 'FR-ANL-05', 'FR-PATH-16', 'FR-ADM-10', 'FR-CHK-09'],
      ac: ['AC-ANL-05', 'AC-ADM-08'],
      what: [
        'Сводные показатели: запланировано, выполнено, заменено, пропущено; отдельно пункты, до которых ещё не дошло время.',
        'Срезы по дням, залам и типам пунктов с выбором дня; доля выполненных среди наступивших.',
        'Порог «меньше 5 человек не показываются»: такой срез показан строкой без чисел. Проверочный путь одного участника для сверки пересчёта.'
      ],
      rules: [
        'Запланировано — пункты, принятые в путь; предложенные и не принятые не считаются.',
        '«Выполнен» ставится по отметке прихода (сканер зала O5, отметка на встрече, посещение стенда) либо вручную; «пропущен» — по окончании окна без отметки (предложение, согласовать).',
        'Срезы с числом участников меньше 5 не показываются (FR-ANL-05); индивидуальные пути экспонентам и спикерам не передаются.',
        'Итоги по дням, залам и типам суммируются из одних и тех же ячеек и совпадают между собой.'
      ],
      depends: ['D-48', 'D-46', 'FR-ANL-05']
    },
    html(ctx) {
      const st = ctx.state;
      st.day = st.day || 'all'; st.by = st.by || 'day';
      const day = st.day, by = st.by;
      const sum = F.pfSum(day), people = F.PF.peopleCap(day);
      const dayChips = [['all', 'Все дни']].concat(F.DAYS.map(d => [d.id, d.label + ' · ' + d.week])).map(d =>
        '<button class="chip' + (day === d[0] ? ' on' : '') + '" data-act="p8-day" data-arg="' + d[0] + '">' + esc(d[1]) + '</button>').join('');
      const tile = (n, lbl, k) => '<div class="stat-tile"><span class="num">' + fmt(n) + '</span><span class="lbl">' + lbl + '</span>' +
        (k ? '<span class="sub">' + pctOf(n, sum.planned) + '% от запланированных</span>' : '<span class="sub">пункты, принятые в путь</span>') + '</div>';
      const tiles = '<div class="con-tiles5">' + tile(sum.planned, 'запланировано', 0) + tile(sum.done, 'выполнено', 1) + tile(sum.replaced, 'заменено', 1) +
        tile(sum.skipped, 'пропущено', 1) + tile(sum.ahead, 'впереди', 1) + '</div>';
      const by3 = [['day', 'По дням'], ['hall', 'По залам'], ['type', 'По типам пунктов']].map(b =>
        '<button class="seg' + (by === b[0] ? ' on' : '') + '" data-act="p8-by" data-arg="' + b[0] + '">' + b[1] + '</button>').join('');
      const rows = F.pfRows(by, day);
      const hiddenN = rows.filter(r => r.hidden).length;
      const smp = F.pfSample('all');
      const main = '<div class="chips" style="margin-bottom:10px" role="group" aria-label="День">' + dayChips + '</div>' +
        tiles +
        '<div class="acc-panel" style="margin-top:14px">' + stackHtml(sum, true) +
        '<div class="cap" style="margin-top:8px">Участников с путём: <b>' + fmt(people) + '</b> · ' + (day === 'all' ? 'за все четыре дня' : 'за ' + esc(day)) + '</div></div>' +
        '<div class="sec-title">Срезы</div>' +
        '<div class="segbar con-seg" role="group" aria-label="Срез">' + by3 + '</div>' +
        '<div class="acc-panel" style="margin-top:12px;padding:4px 14px 10px"><table class="c-table con-pftbl"><thead><tr><th>' + (by === 'day' ? 'День' : by === 'hall' ? 'Зал' : 'Тип пункта') + '</th>' +
        '<th class="num">Участников</th><th class="num">Запланировано</th><th class="num">Выполнено</th><th class="num">Заменено</th><th class="num">Пропущено</th><th class="num">Впереди</th><th>Выполнено от наступивших</th></tr></thead>' +
        '<tbody>' + rows.map(r => pfRowHtml(r, by, day)).join('') + '</tbody></table>' +
        '<div class="con-pf-foot"><span class="cap">Скрыто срезов: <b>' + hiddenN + '</b>. Группы меньше 5 человек не показываются.</span>' +
        (hiddenN ? '' : '<button class="chip" data-act="p8-demo-hidden">Показать пример скрытого среза</button>') + '</div></div>';

      const right = '<div class="sec-title" style="margin-top:0">Как считается</div>' +
        '<div class="banner">' + icon('route') + '<div class="cap"><b>Запланировано</b> — пункты, принятые в путь. Предложенные и не принятые не считаются.</div></div>' +
        '<div class="banner">' + icon('check') + '<div class="cap"><b>Выполнено</b> — по отметке прихода: сканер зала, отметка на встрече, посещение стенда или вручную.</div></div>' +
        '<div class="banner">' + icon('clock') + '<div class="cap"><b>Пропущено</b> — окно закончилось без отметки (предложение, согласовать). <b>Впереди</b> — окно ещё не наступило.</div></div>' +
        '<div class="sec-title">Проверка пересчёта</div>' +
        '<div class="acc-panel" style="padding:12px 14px"><div class="cap" style="margin-bottom:6px">Путь одного участника на фикстуре (' + esc(F.ME.name) + ')</div>' +
        '<div class="con-smp"><span>запланировано <b>' + smp.planned + '</b></span><span>выполнено <b>' + smp.done + '</b></span><span>заменено <b>' + smp.replaced + '</b></span>' +
        '<span>пропущено <b>' + smp.skipped + '</b></span><span>впереди <b>' + smp.ahead + '</b></span></div>' +
        '<div class="cap" style="margin-top:6px">Предложено и не принято: ' + smp.suggested + ' ' + D.plural(smp.suggested, ['пункт', 'пункта', 'пунктов']) + '. В план-факт они не входят.</div></div>' +
        '<div class="banner" style="margin-top:12px">' + icon('lock') + '<div class="cap">Срезы меньше 5 человек не показываются; индивидуальные пути и перемещения экспонентам и спикерам не передаются.</div></div>';
      return consoleShell('P8', 'План-факт путей', F.NOW.dateLong + ' · сколько пунктов «Моего пути» выполнено', main, right);
    }
  });
  D.action('p8-day', el => { D.st('P8').day = el.dataset.arg; rerender(); });
  D.action('p8-by', el => { D.st('P8').by = el.dataset.arg; rerender(); });
  D.action('p8-demo-hidden', () => { const s = D.st('P8'); s.day = '25.02'; s.by = 'type'; rerender(); });

  /* ---------- P9 Модерация: лента (FIX.logic.moderation над FIX.S4.feed) и чаты ---------- */
  /* Лента: очередь «жалобы, первые записи, фото, автофильтр, записи компаний» по приоритету DEV-05 6.5 с индикатором срока ответа
     (moderation.sla_min), «Взять в работу» и «Вернуть в очередь» (take, release), решения approve | reject | hide | warn | mute с кодом
     из шаблонов отказов, журнал решений. Чаты встреч: жалобы на сообщения, участников и чаты, новые чаты до одобрения (D-33, D-54);
     роль «группа админов чатов» ленту не видит. Все действия подтверждаются в листе и пишутся в журнал аудита (FR-ADM-07, AC-ADM-05). */
  const MOD_AREA = { chief: 'feed', duty: 'feed', chats: 'chat' };
  const MOD_WHO = { chief: 'Главный модератор', duty: 'Дежурный', chats: 'Группа админов чатов' };
  const MOD_BY = { chief: 'chief', duty: 'duty' };
  const MOD_NAME = { chief: 'Главный модератор', duty: 'Дежурный', manager: 'Менеджер Экспо' };
  const FEED_TABS = [['queue', 'Очередь'], ['done', 'Решено']];
  const FEED_SRC = [['all', 'Все'], ['report', 'Жалобы'], ['first_post', 'Первые записи'], ['photo', 'Фото'], ['autofilter', 'Автофильтр'], ['company_pre', 'Компании']];
  const POST_TYPE = { important: 'Важное', insight: 'Инсайт', request: 'Запрос', pitch: 'Питч', photo: 'Фото', event: 'Событие', company: 'Запись компании' };
  const POST_STATE = { pending: 'на проверке', published: 'опубликована', rejected: 'возвращена автору', hidden: 'скрыта', removed: 'снята с публикации', expired: 'срок истёк' };
  const ACT_LOG = { take: 'Взял в работу', release: 'Вернул в очередь', approve: 'Одобрил', reject: 'Отклонил', hide: 'Скрыл', warn: 'Предупредил автора', mute: 'Запретил писать на время' };
  const MUTE_OPTS = [[30, '30 минут'], [120, '2 часа'], [1440, '1 сутки']];
  const CHAT_TABS = [['chat-msg', 'Сообщения'], ['chat-user', 'Участники'], ['chat-room', 'Чаты встреч'], ['done', 'Решено']];
  /* какие виды записей попадают во вкладку: «Чаты встреч» — жалобы на чат целиком и новые чаты, ждущие одобрения */
  const TAB_KINDS = { 'chat-msg': ['chat-msg'], 'chat-user': ['chat-user'], 'chat-room': ['chat-room', 'chat-new'] };
  const MOD_KIND = { 'chat-msg': 'Жалоба на сообщение', 'chat-user': 'Жалоба на участника', 'chat-room': 'Жалоба на чат', 'chat-new': 'Чат встречи' };
  const MOD_ACT = {
    ok: { label: 'Одобрить', past: 'Одобрено', needReason: false },
    ret: { label: 'Вернуть с причиной', past: 'Возвращено с причиной', needReason: true },
    hide: { label: 'Скрыть сообщение', past: 'Скрыто сообщение', needReason: true },
    rm: { label: 'Удалить сообщение', past: 'Удалено сообщение', needReason: true, danger: true },
    mute: { label: 'Запретить писать на время', past: 'Запрещено писать на время', needReason: true },
    block: { label: 'Заблокировать в чате', past: 'Заблокирован участник в чате', needReason: true, danger: true },
    close: { label: 'Закрыть чат', past: 'Закрыт чат', needReason: true, danger: true },
    warn: { label: 'Предупредить чат', past: 'Чат предупреждён', needReason: true },
    dismiss: { label: 'Оставить без действий', past: 'Жалоба отклонена', needReason: false }
  };
  const MOD_ACTS_BY_KIND = {
    'chat-msg': ['hide', 'rm', 'close', 'dismiss'], 'chat-user': ['mute', 'block', 'close', 'dismiss'],
    'chat-room': ['warn', 'close', 'dismiss'], 'chat-new': ['ok', 'ret', 'close']
  };
  /* Действия P9 для чатов → действие контракта FIX.moderationResolve (approve | reject | delete). Мягкие (вернуть, скрыть, запретить писать,
     предупредить) — 'reject'; жёсткие (удалить, заблокировать, закрыть чат) — 'delete'; одобрить и «оставить без действий» — 'approve'. */
  const FEED_ACT = { ok: 'approve', dismiss: 'approve', ret: 'reject', hide: 'reject', mute: 'reject', warn: 'reject', rm: 'delete', block: 'delete', close: 'delete' };
  /* подпись решения для чатов (в Решено): вид × действие контракта */
  const FEED_DONE = {
    'chat-msg': { approve: 'Жалоба отклонена', return: 'Скрыто сообщение', delete: 'Удалено сообщение' },
    'chat-user': { approve: 'Жалоба отклонена', return: 'Запрещено писать на время', delete: 'Заблокирован участник в чате' },
    'chat-room': { approve: 'Жалоба отклонена', return: 'Чат предупреждён', delete: 'Закрыт чат' },
    'chat-new': { approve: 'Чат одобрен', return: 'Чат возвращён автору', delete: 'Закрыт чат' }
  };
  const tMin = t => { const m = /(\d\d):(\d\d)/.exec(String(t || '')); return m ? (+m[1]) * 60 + (+m[2]) : -1; };
  const clock = abs => F.logic.time.parse(abs).time;
  const modTpl = () => (F.logic && F.logic.moderation ? F.logic.moderation.TEMPLATES : {});
  const tplTitle = code => (modTpl()[code] || {}).title || code || '—';

  /* ----- лента: строки очереди moderation.queue и подписи ----- */
  const srcMatch = (r, s) => s === 'all' || (s === 'report' ? (r.source === 'report' || r.source === 'person_report')
    : s === 'photo' ? (r.reasons || []).indexOf('photo') >= 0 : r.source === s);
  const isOpenRow = r => r.state !== 'resolved';
  function feedRowsAll() { return F.feedModRows ? F.feedModRows() : []; }
  function feedListFor(st) {
    const all = feedRowsAll();
    if (st.tab === 'done') return all.filter(r => !isOpenRow(r)).reverse();
    return all.filter(r => isOpenRow(r) && srcMatch(r, st.src || 'all'));
  }
  function slaBadge(r) {
    if (!isOpenRow(r)) return '';
    const s = r.sla;
    return s.overdue ? '<span class="pill-count con-sla over">просрочено на ' + s.overdueMin + ' мин</span>'
      : '<span class="pill-count con-sla">осталось ' + s.minutesLeft + ' мин</span>';
  }
  function whoRow(r) {
    const t = r.target || {};
    if (t.authorKind === 'company') {
      const ex = F.exhibitor(t.authorId), pt = (F.PARTNERS || []).filter(x => x.id === t.authorId)[0];
      return { name: ex ? ex.name : pt ? pt.name : t.authorId, sub: ex ? 'экспонент' : 'партнёр', go: ex ? 'H2/' + t.authorId : pt ? 'K2/' + t.authorId : null };
    }
    if (t.authorKind === 'organizer') return { name: 'Атланты Сити', sub: 'организатор фестиваля', go: null };
    return modWho(t.authorId, 'person');
  }
  function stateLabel(r) {
    if (r.state === 'in_review') return 'в работе: ' + (MOD_NAME[r.assignedTo] || r.assignedTo || '—');
    if (r.state === 'resolved') return decisionLabel(r);
    return 'свободно';
  }
  /* что решение сделало с записью (DEV-05 6.5, таблица решений) */
  function decisionLabel(r) {
    const d = r.decision || {}, rep = r.source === 'report' || r.source === 'person_report';
    return ({
      approve: rep ? 'Жалоба отклонена, запись остаётся' : 'Опубликовано',
      reject: rep ? 'Снято с публикации' : 'Отклонено, возвращено автору',
      hide: 'Скрыто',
      warn: rep ? 'Автору предупреждение, запись остаётся' : 'Опубликовано, автор предупреждён',
      mute: 'Автору запрещено писать на время'
    })[d.action] || 'Решено';
  }
  function feedDecisions(r) {
    const rep = r.source === 'report' || r.source === 'person_report';
    return [
      { act: 'approve', label: rep ? 'Отклонить жалобу' : 'Опубликовать', code: false },
      { act: 'reject', label: rep ? 'Снять с публикации' : 'Отклонить с причиной', code: true },
      { act: 'hide', label: 'Скрыть', code: true },
      { act: 'warn', label: rep ? 'Предупредить автора' : 'Опубликовать и предупредить', code: true },
      { act: 'mute', label: 'Запретить писать на время', code: true, mute: true }
    ];
  }
  function feedStats() {
    const st = F.S4 && F.S4.feed, lg = F.logic && F.logic.moderation;
    return st && lg ? lg.stats(st, F.logic.time.now()) : { pending: 0, inReview: 0, overdue: 0, decided: 0, slaMet: 0 };
  }
  /* число ждущих решения для дашборда: лента (moderation.stats) и чаты (прежняя очередь) */
  function modPendingCount() {
    return feedStats().pending + modAll().filter(x => x.area === 'chat' && x.status === 'pending').length;
  }

  /* ----- чаты: прежняя очередь консоли и контракт FIX.MODERATION_QUEUE_FEED ----- */
  function feedKind(q) {
    if (q.kind === 'chat') return 'chat-new';
    return q.target === 'message' ? 'chat-msg' : q.target === 'person' ? 'chat-user' : 'chat-room';
  }
  function feedItem(q, doneIdx) {
    const kind = feedKind(q), done = q.status !== 'pending', area = q.area;
    const it = { id: done ? 'fd' + doneIdx : 'f:' + q.kind + ':' + q.id, src: 'feed', fkind: q.kind, fid: q.id, kind: kind, area: area,
      time: q.ts, text: q.text, author: q.author, count: q.count || 0, reasons: q.reasons || [] };
    if (q.kind === 'report') {
      if (q.target === 'chat') it.chatId = q.chatId || q.ref;
      else if (q.target === 'message') { const p = String(q.ref).split(':'); it.chatId = q.chatId || p[0]; it.msg = q.msg != null ? q.msg : Number(p[1]); }
      else { it.chatId = q.chatId || ''; it.person = q.ref; }
    } else if (q.kind === 'chat') it.chatId = q.id;
    it.reason = it.reasons.join(', ');
    if (!done) { it.status = 'pending'; return it; }
    const fa = q.action || (q.status === 'approved' ? 'approve' : 'return');
    it.status = 'done';
    it.act = (FEED_DONE[kind] || {})[fa] || 'Решено';
    it.by = MOD_WHO.chats;
    it.reasonPicked = q.reason || '';
    it.resTime = q.ts;
    return it;
  }
  /* единый список чатов: прежняя очередь консоли + очередь чатов участников (ждущие решения и решённые), новые сверху */
  function modAll() {
    const old = F.MOD_QUEUE;
    let di = 0;
    const feed = typeof F.MODERATION_QUEUE_FEED === 'function'
      ? F.MODERATION_QUEUE_FEED({ all: true }).map(q => feedItem(q, q.status === 'pending' ? -1 : di++)) : [];
    const all = old.concat(feed);
    const key = x => tMin(x.resTime || x.time);
    return all.map((x, i) => [x, i]).sort((a, b) => (key(b[0]) - key(a[0])) || (a[1] - b[1])).map(p => p[0]);
  }
  const modItem = id => modAll().filter(x => x.id === id)[0];
  const modActs = it => {
    const base = MOD_ACTS_BY_KIND[it.kind] || [];
    /* у жалобы из ленты на сообщение или участника «закрыть чат» не предусмотрено контрактом: чат закрывается по жалобе на чат целиком */
    return it.src === 'feed' && (it.kind === 'chat-msg' || it.kind === 'chat-user') ? base.filter(k => k !== 'close') : base;
  };
  function modWho(ref, type) {
    if (type === 'exhibitor') { const ex = F.exhibitor(ref); return { name: ex ? ex.name : ref, sub: 'экспонент', go: 'H2/' + ref }; }
    if (ref === 'me') return { name: F.ME.name, sub: F.ME.company, go: null };
    const p = F.person(ref);
    return p ? { name: p.name, sub: p.company, go: 'F2/' + ref } : { name: ref, sub: '', go: null };
  }
  /* автор записи очереди чатов: человек (в том числе владелец демо через FIX.ME) */
  function feedWho(a) {
    a = a || {};
    if (a.type === 'person' || a.type === 'exhibitor') return modWho(a.ref, a.type);
    return { name: a.name || a.ref || '—', sub: 'организатор фестиваля', go: null };
  }
  /* то же для записей, пришедших из чатов участников (контракт S6) */
  function feedInfo(it) {
    const who = feedWho(it.author);
    const ch = it.chatId ? (F.chat(it.chatId) || {}) : {};
    const chT = ch.title ? 'чат «' + ch.title + '»' : '';
    const chIn = ch.title ? 'в чате «' + ch.title + '»' : 'в чате встречи';
    const cnt = it.count + ' ' + D.plural(it.count, ['жалоба', 'жалобы', 'жалоб']);
    if (it.kind === 'chat-msg') return { who: who, text: it.text, sub: chT || 'чат', subj: 'сообщение ' + chIn };
    if (it.kind === 'chat-user') return { who: who, text: it.text, sub: chT || 'чат участника', subj: 'участник «' + who.name + '» ' + chIn };
    if (it.kind === 'chat-room') return { who: who, text: it.text, sub: 'жалоба на ' + (chT || 'чат встречи') + ' · ' + cnt, subj: 'жалоба на ' + (chT || 'чат встречи') };
    return { who: who, text: it.text, sub: 'новый чат встречи, ждёт одобрения', subj: 'новый ' + (chT || 'чат встречи') };
  }
  /* автор, текст и подпись элемента очереди чатов */
  function modInfo(it) {
    if (it.src === 'feed') return feedInfo(it);
    const ch = F.chat(it.chatId) || {};
    if (it.kind === 'chat-msg') {
      const m = (ch.messages || [])[it.msg] || {};
      const a = modWho(m.from, 'person');
      return { who: a, text: m.text || '', sub: 'чат «' + (ch.title || it.chatId) + '»', chat: ch, subj: 'сообщение в чате «' + (ch.title || it.chatId) + '»' };
    }
    const a = modWho(it.person, 'person');
    return { who: a, text: 'Жалоба на участника чата. Причина: ' + it.reason + '.', sub: 'чат «' + (ch.title || it.chatId) + '»', chat: ch, subj: 'участник «' + a.name + '» в чате «' + (ch.title || it.chatId) + '»' };
  }
  const modStatusLbl = it => it.act || 'Решено';
  function modTabItems(st) {
    const mine = modAll().filter(x => x.area === 'chat');
    if (st.tab === 'done') return mine.filter(x => x.status !== 'pending');
    return mine.filter(x => x.status === 'pending' && (TAB_KINDS[st.tab] || []).indexOf(x.kind) >= 0);
  }
  function modInit(st) {
    if (!st.role) st.role = 'chief';
    const feed = MOD_AREA[st.role] === 'feed';
    const tabs = feed ? FEED_TABS : CHAT_TABS;
    if (!st.tab || !tabs.some(t => t[0] === st.tab)) st.tab = tabs[0][0];
    if (feed) {
      if (!st.src || !FEED_SRC.some(s => s[0] === st.src)) st.src = 'all';
      const rows = feedListFor(st);
      if (!st.fsel || !rows.some(r => r.id === st.fsel)) st.fsel = rows.length ? rows[0].id : null;
    } else {
      const items = modTabItems(st);
      if (!st.sel || !items.some(x => x.id === st.sel)) st.sel = items.length ? items[0].id : null;
    }
  }

  /* ----- экран ----- */
  function feedMain(st) {
    const stats = feedStats(), all = feedRowsAll();
    const open = all.filter(isOpenRow), doneN = all.length - open.length;
    const roleChips = F.MOD_ROLES.map(r =>
      '<button class="chip' + (st.role === r.id ? ' on' : '') + '" data-act="p9-role" data-arg="' + r.id + '">' + esc(r.name) + '</button>').join('');
    const role = F.MOD_ROLES.filter(r => r.id === st.role)[0];
    const tabBtns = FEED_TABS.map(t => '<button class="seg' + (st.tab === t[0] ? ' on' : '') + '" data-act="p9-tab" data-arg="' + t[0] + '">' +
      esc(t[1]) + ' · ' + (t[0] === 'done' ? doneN : open.length) + '</button>').join('');
    const tiles = '<div class="stat-tiles four" style="margin-bottom:14px">' +
      '<div class="stat-tile"><span class="num">' + (stats.pending - stats.inReview) + '</span><span class="lbl">свободно в очереди</span></div>' +
      '<div class="stat-tile"><span class="num">' + stats.inReview + '</span><span class="lbl">в работе</span></div>' +
      '<div class="stat-tile' + (stats.overdue ? ' warn' : '') + '"><span class="num">' + stats.overdue + '</span><span class="lbl">просрочено</span></div>' +
      '<div class="stat-tile"><span class="num">' + stats.decided + '</span><span class="lbl">решено · в срок ' + stats.slaMet + '</span></div></div>';
    const srcRow = st.tab === 'done' ? '' : '<div class="chips con-srcrow" role="group" aria-label="Источник">' + FEED_SRC.map(s => {
      const n = open.filter(r => srcMatch(r, s[0])).length;
      return '<button class="chip' + (st.src === s[0] ? ' on' : '') + '" data-act="p9f-src" data-arg="' + s[0] + '">' + esc(s[1]) + ' · ' + n + '</button>';
    }).join('') + '</div>';
    const rows = feedListFor(st), done = st.tab === 'done';
    const body = rows.map(r => {
      const t = r.target || {}, who = whoRow(r);
      return '<tr class="queue-row' + (st.fsel === r.id ? ' on' : '') + '" data-act="p9f-sel" data-arg="' + esc(r.id) + '">' +
        '<td>' + (done ? '<span class="cap">' + esc(clock(r.resolvedAt)) + '</span>' : slaBadge(r)) + '</td>' +
        '<td><div class="t-name">' + esc(r.label) + '</div><div class="chk">' + esc(POST_TYPE[t.type] || 'Запись') +
        ((r.reasons || []).indexOf('photo') >= 0 ? ' · фото' : '') + (r.count > 1 ? ' · жалоб: ' + r.count : '') + (r.repeat ? ' · повторная' : '') + '</div></td>' +
        '<td>' + esc(who.name) + '<div class="chk">' + esc(who.sub || '') + '</div></td>' +
        '<td><div class="con-clip">' + esc(t.text || '') + '</div></td>' +
        '<td><span class="pill-count' + (r.state === 'in_review' ? ' con-state-mine' : '') + '">' + esc(stateLabel(r)) + '</span></td></tr>';
    }).join('');
    const empty = '<div class="con-empty">' + icon('check') + '<div><div class="b-title">' + (done ? 'Решений пока нет' : 'Очередь пуста') + '</div>' +
      '<div class="cap">' + (done ? 'Принятые решения появятся здесь вместе с записью в журнале.' : 'Новые записи и жалобы появятся здесь, как только поступят.') + '</div></div></div>';
    const lg = F.logic.moderation.log(F.S4.feed).slice(-8).reverse();
    const subj = e => {
      const p = F.post(e.targetId);
      return p ? whoRow({ target: { authorKind: p.authorKind, authorId: p.authorId } }).name + ' · ' + (POST_TYPE[p.type] || 'запись') : e.targetId;
    };
    const jr = lg.length ? '<table class="c-table con-modlog"><thead><tr><th>Время</th><th>Кто</th><th>Действие</th><th>Причина</th><th>Было и стало</th><th>Срок</th></tr></thead><tbody>' +
      lg.map(e => '<tr><td class="cap">' + esc(clock(e.at)) + '</td><td>' + esc(MOD_NAME[e.by] || e.by) + '</td>' +
        '<td>' + esc(ACT_LOG[e.action] || e.action) + '<div class="chk">' + esc(subj(e)) + '</div></td>' +
        '<td class="cap">' + esc(e.code ? tplTitle(e.code) : '—') + '</td>' +
        '<td class="cap">' + (e.postFrom ? esc((POST_STATE[e.postFrom] || e.postFrom) + ' · ' + (POST_STATE[e.postTo] || e.postTo)) : '—') + '</td>' +
        '<td class="cap">' + (e.slaMet === null ? '—' : e.slaMet ? 'в срок' : 'просрочено') + '</td></tr>').join('') + '</tbody></table>'
      : '<div class="cap">Записей пока нет.</div>';
    return '<div class="cap" style="margin-bottom:6px">Вы смотрите очередь как</div>' +
      '<div class="chips" role="group" aria-label="Роль">' + roleChips + '</div>' +
      '<div class="banner" style="margin:4px 0 14px">' + icon('inbox') + '<div class="cap">' + esc(role.note) + '</div></div>' +
      tiles + '<div class="segbar con-seg" role="group" aria-label="Очередь">' + tabBtns + '</div>' + srcRow +
      '<div class="acc-tbl-wrap" style="margin-top:12px">' + (rows.length
        ? '<table class="c-table con-modtbl con-modq"><thead><tr><th>' + (done ? 'Время' : 'Срок ответа') + '</th><th>Что</th><th>Автор</th><th>Текст</th><th>Состояние</th></tr></thead><tbody>' + body + '</tbody></table>'
        : empty) + '</div>' +
      '<div class="sec-title">Журнал решений</div><div class="acc-panel" style="padding:4px 14px 10px">' + jr + '</div>';
  }
  function feedDetail(st) {
    const r = st.fsel ? feedRowsAll().filter(x => x.id === st.fsel)[0] : null;
    if (!r) return '<div class="banner">' + icon('info') + '<div class="cap">Выберите запись в таблице: справа появятся текст, срок ответа и действия.</div></div>';
    const t = r.target || {}, who = whoRow(r), post = F.post(t.id) || {};
    const me = MOD_BY[st.role], mine = r.assignedTo === me, other = r.state === 'in_review' && r.assignedTo && !mine;
    const photos = (post.photos || []).map(id => (F.FEED_PHOTOS || []).filter(p => p.id === id)[0]).filter(Boolean);
    const rep = r.source === 'report' || r.source === 'person_report';
    let acts = '';
    if (isOpenRow(r)) {
      const take = r.state === 'pending' || other
        ? '<button class="btn btn-secondary btn-block" data-act="p9f-take" data-arg="' + esc(r.id) + '">Взять в работу</button>'
        : mine ? '<button class="btn btn-secondary btn-block" data-act="p9f-release" data-arg="' + esc(r.id) + '">Вернуть в очередь</button>' : '';
      const decs = other ? '' : feedDecisions(r).map((d, i) =>
        '<button class="btn ' + (i === 0 ? 'btn-primary' : 'btn-secondary') + ' btn-block" data-act="p9f-act" data-arg="' + esc(r.id) + '|' + d.act + '">' + esc(d.label) + '</button>').join('');
      acts = (other ? '<div class="banner warn" style="margin-top:14px">' + icon('lock') + '<div class="cap"><b>В работе: ' + esc(MOD_NAME[r.assignedTo] || r.assignedTo) + '.</b> ' +
        'Решение принимает тот, кто взял запись; вернуть её в очередь тоже может только он.</div></div>' : '') +
        '<div style="display:flex;flex-direction:column;gap:8px;margin-top:14px">' + take + decs + '</div>';
    } else {
      const lg = F.logic.moderation.log(F.S4.feed, { itemId: r.id }).filter(e => e.notice || ['approve', 'reject', 'hide', 'warn', 'mute'].indexOf(e.action) >= 0).pop();
      acts = '<div class="banner ok" style="margin-top:14px">' + icon('check') + '<div class="cap"><b>' + esc(decisionLabel(r)) + '</b> · ' + esc(MOD_NAME[(r.decision || {}).by] || (r.decision || {}).by || '') +
        (r.decision && r.decision.code ? '<br>Причина: ' + esc(tplTitle(r.decision.code)) : '') +
        (lg && lg.notice ? '<br>Автору отправлено: ' + esc(lg.notice.text) : '') + '<br>Запись в журнале.</div></div>';
    }
    const reps = rep ? '<div class="cap" style="margin:10px 0 4px;font-weight:600">Жалобы · ' + r.count + '</div><div class="cap">Причины: ' +
      (r.reportReasons || []).map(tplTitle).map(esc).join(', ') + '</div>' +
      (r.comments && r.comments.length ? r.comments.map(c => '<div class="con-quote" style="margin-top:6px">' + esc(c.text) + '</div>').join('') : '') : '';
    const prev = r.repeat && r.previous ? '<div class="banner info" style="margin-top:10px">' + icon('info') + '<div class="cap">Повторная жалоба. Прошлое решение: ' +
      esc(ACT_LOG[r.previous.action] || r.previous.action) + (r.previous.code ? ' · ' + esc(tplTitle(r.previous.code)) : '') + '.</div></div>' : '';
    const sla = isOpenRow(r) ? '<div class="cap" style="margin-top:6px">Срок ответа до ' + esc(clock(r.sla.dueAt)) + ' · ' + slaBadge(r) + '</div>' : '';
    return '<div class="acc-panel"><div class="cap" style="margin-bottom:4px">' + esc(r.label) + ' · ' + esc(r.id.toUpperCase()) + ' · создано ' + esc(clock(r.createdAt)) + '</div>' +
      '<div style="font-weight:700;font-size:16px">' + (who.go ? '<button class="con-lnk" style="font-size:16px" data-go="' + esc(who.go) + '">' + esc(who.name) + '</button>' : esc(who.name)) + '</div>' +
      '<div class="cap" style="margin-top:2px">' + esc(who.sub || '') + ' · ' + esc(POST_TYPE[t.type] || 'Запись') + ' · сейчас ' + esc(POST_STATE[t.state] || t.state) + '</div>' + sla +
      '<div class="cap" style="margin:12px 0 4px;font-weight:600">Запись</div><div class="con-quote">' + esc(t.text || '') + '</div>' +
      (photos.length ? '<div class="con-photos">' + photos.map(p => '<img src="' + esc(p.src) + '" alt="' + esc(p.name) + '">').join('') + '</div>' : '') +
      reps + prev + acts + '</div>';
  }

  D.register('P9', {
    tab: null,
    meta: {
      title: 'P9 · Модерация: лента и чаты',
      role: 'Главный модератор, дежурный, группа админов чатов',
      fr: ['FR-ADM-07', 'FR-ADM-03', 'FR-ADM-10', 'FR-FEED-07', 'FR-FEED-09', 'FR-FEED-10', 'FR-CHAT-05', 'FR-CHAT-06', 'RW-FEED-07', 'RW-FEED-08', 'RW-ADM-04'],
      ac: ['AC-ADM-05', 'AC-ADM-01', 'AC-CHAT-05', 'AC-CHAT-06'],
      what: [
        'Очередь ленты по приоритету: жалобы, первые записи авторов, фото, автофильтр, записи компаний на проверку менеджера Экспо. У каждой строки индикатор срока ответа: «осталось N мин» или «просрочено на N мин».',
        '«Взять в работу» закрепляет запись за модератором, «Вернуть в очередь» отпускает её; чужую запись взять или решить нельзя, экран показывает, кто её ведёт. Переключатель роли помогает проверить это одному человеку.',
        'Решения: опубликовать или отклонить жалобу, отклонить с причиной, скрыть, предупредить автора, запретить писать на время. Для всех, кроме одобрения, нужна причина из шаблонов отказов; текст шаблона уходит автору.',
        'Журнал решений ленты: время, кто, действие, причина, было и стало, уложились ли в срок. Очередь чатов встреч: жалобы на сообщения, участников и чаты, новые чаты до одобрения; группа админов чатов ленту не видит.'
      ],
      rules: [
        'Приоритет очереди: жалоба, первая запись автора, фото, автофильтр, запись компании (DEV-05 6.5); внутри приоритета выше запись с более ранним сроком.',
        'Срок ответа moderation.sla_min считается в календарных минутах от создания элемента и меняется в параметрах консоли сразу; «часы фестиваля» не моделируются (DQ-01).',
        'Первая запись автора проходит проверку до публикации, следующие публикуются сразу и проверяются по жалобам и автофильтру; слова о здоровье и частной жизни отправляют запись в очередь (RW-LEG-05).',
        'Новости организаторов и записи партнёров участник скрыть не может; жалоба на них уходит модератору, запись остаётся (D-35, D-72).',
        'Каждое решение пишется в журнал с автором, временем и причиной (AC-ADM-05); автору уходит уведомление с кодом причины. Срок ограничения «запретить писать» выбирается из списка: заказчик его не задавал (O-34).'
      ],
      depends: ['D-33', 'D-35', 'D-54', 'D-72', 'O-34']
    },
    html(ctx) {
      const st = ctx.state;
      modInit(st);
      if (MOD_AREA[st.role] === 'feed') {
        const main = feedMain(st), role = F.MOD_ROLES.filter(r => r.id === st.role)[0];
        const right = '<div class="sec-title" style="margin-top:0">Запись</div>' + feedDetail(st) +
          '<div class="banner" style="margin-top:14px">' + icon('clock') + '<div class="cap">Срок ответа ' + F.logic.params.get('moderation.sla_min') + ' минут: меняется в «Параметрах».</div></div>' +
          '<div class="banner" style="margin-top:8px">' + icon('lock') + '<div class="cap">Группа админов чатов видит только чаты и не видит очередь ленты.</div></div>';
        return consoleShell('P9', 'Модерация', 'лента участников и компаний · ' + esc(role.name), main, right);
      }
      const tabs = CHAT_TABS;
      /* счётчики вкладок считаются от объединённой очереди: прежняя F.MOD_QUEUE + очередь чатов FIX.MODERATION_QUEUE_FEED */
      const mine = modAll().filter(x => x.area === 'chat');
      const cnt = t => t === 'done' ? mine.filter(x => x.status !== 'pending').length
        : mine.filter(x => x.status === 'pending' && (TAB_KINDS[t] || []).indexOf(x.kind) >= 0).length;
      const roleChips = F.MOD_ROLES.map(r =>
        '<button class="chip' + (st.role === r.id ? ' on' : '') + '" data-act="p9-role" data-arg="' + r.id + '">' + esc(r.name) + '</button>').join('');
      const role = F.MOD_ROLES.filter(r => r.id === st.role)[0];
      const tabBtns = tabs.map(t => '<button class="seg' + (st.tab === t[0] ? ' on' : '') + '" data-act="p9-tab" data-arg="' + t[0] + '">' + esc(t[1]) + ' · ' + cnt(t[0]) + '</button>').join('');
      const items = modTabItems(st);
      const done = st.tab === 'done';
      const body = items.length ? items.map(it => {
        const inf = modInfo(it);
        return '<tr class="queue-row' + (st.sel === it.id ? ' on' : '') + '" data-act="p9-sel" data-arg="' + it.id + '"><td class="cap">' + esc(done ? (it.resTime || it.time) : it.time) + '</td>' +
          '<td><div class="t-name">' + esc(MOD_KIND[it.kind]) + '</div><div class="chk">' + esc(inf.sub) + '</div></td>' +
          '<td>' + esc(inf.who.name) + '<div class="chk">' + esc(inf.who.sub) + '</div></td>' +
          '<td><div class="con-clip">' + esc(inf.text) + '</div></td>' +
          '<td>' + (done ? '<span class="pill-count">' + esc(modStatusLbl(it)) + '</span>' : (it.reason ? '<span class="pill-count">' + esc(it.reason) + '</span>' : '')) + '</td></tr>';
      }).join('') : '';
      const empty = '<div class="con-empty">' + icon('check') + '<div><div class="b-title">' + (done ? 'Решений пока нет' : 'Очередь пуста') + '</div>' +
        '<div class="cap">' + (done ? 'Принятые решения появятся здесь вместе с записью в журнале.' : 'Новые жалобы и чаты появятся здесь, как только поступят.') + '</div></div></div>';

      /* журнал: чатам — записи группы админов (роль не видит чужую очередь) */
      const mineAudit = F.AUDIT.filter(e => e.who === MOD_WHO.chats).slice(0, 6);
      const aud = mineAudit.length ? '<table class="c-table"><thead><tr><th>Время</th><th>Кто</th><th>Действие</th><th>Причина</th><th>Было и стало</th></tr></thead><tbody>' +
        mineAudit.map(e => '<tr><td class="cap">' + esc(e.t) + '</td><td>' + esc(e.who) + '</td><td>' + esc(e.what) + '</td><td class="cap">' + esc(e.reason || '—') + '</td>' +
          '<td class="cap">' + esc(e.before || '—') + ' · ' + esc(e.after || '—') + '</td></tr>').join('') + '</tbody></table>'
        : '<div class="cap">Записей пока нет.</div>';

      const waitTabs = tabs.filter(t => t[0] !== 'done');
      const tiles = '<div class="stat-tiles' + (waitTabs.length === 3 ? ' four' : '') + '" style="margin-bottom:14px">' + waitTabs.map(t =>
        '<div class="stat-tile"><span class="num">' + cnt(t[0]) + '</span><span class="lbl">' + esc(t[1]) + '</span></div>').join('') +
        '<div class="stat-tile"><span class="num">' + cnt('done') + '</span><span class="lbl">решено</span></div></div>';

      const main = '<div class="cap" style="margin-bottom:6px">Вы смотрите очередь как</div>' +
        '<div class="chips" role="group" aria-label="Роль">' + roleChips + '</div>' +
        '<div class="banner" style="margin:4px 0 14px">' + icon('msg') + '<div class="cap">' + esc(role.note) + '</div></div>' +
        tiles +
        '<div class="segbar con-seg" role="group" aria-label="Очередь">' + tabBtns + '</div>' +
        '<div class="acc-tbl-wrap" style="margin-top:12px">' + (items.length
          ? '<table class="c-table con-modtbl"><thead><tr><th>Время</th><th>Что</th><th>Автор</th><th>Текст</th><th>' + (done ? 'Решение' : 'Причина') + '</th></tr></thead><tbody>' + body + '</tbody></table>'
          : empty) + '</div>' +
        '<div class="sec-title">Журнал действий</div><div class="acc-panel" style="padding:4px 14px 10px">' + aud + '</div>';

      const it = st.sel ? modItem(st.sel) : null;
      let detail;
      if (!it) {
        detail = '<div class="banner">' + icon('info') + '<div class="cap">Выберите запись в таблице: справа появятся текст и действия.</div></div>';
      } else {
        const inf = modInfo(it);
        const acts = modActs(it).map((k, i) => {
          const a = MOD_ACT[k];
          return '<button class="btn ' + (i === 0 ? 'btn-primary' : 'btn-secondary' + (a.danger ? ' con-danger' : '')) + ' btn-block" data-act="p9-act" data-arg="' + it.id + '|' + k + '">' + esc(a.label) + '</button>';
        }).join('');
        const idLbl = String(it.fid).replace(':', ' · ').toUpperCase();
        detail = '<div class="acc-panel"><div class="cap" style="margin-bottom:4px">' + esc(MOD_KIND[it.kind]) + ' · ' + esc(idLbl) + ' · ' + esc(it.resTime || it.time) + '</div>' +
          '<div style="font-weight:700;font-size:16px">' + (inf.who.go ? '<button class="con-lnk" style="font-size:16px" data-go="' + esc(inf.who.go) + '">' + esc(inf.who.name) + '</button>' : esc(inf.who.name)) + '</div>' +
          '<div class="cap" style="margin-top:2px">' + esc(inf.who.sub) + (inf.sub ? ' · ' + esc(inf.sub) : '') + '</div>' +
          '<div class="cap" style="margin-top:6px">Источник: чаты встреч участников</div>' +
          '<div class="cap" style="margin:12px 0 4px;font-weight:600">' + (it.kind === 'chat-new' ? 'Чат' : it.kind === 'chat-room' ? 'Чат, на который жалуются' : 'Сообщение') + '</div>' +
          '<div class="con-quote">' + esc(inf.text) + '</div>' +
          '<div class="cap" style="margin-top:10px">Причина жалобы: <b>' + esc(it.reason) + '</b>' + (it.src === 'feed' && it.count ? ' · ' + it.count + ' ' + D.plural(it.count, ['жалоба', 'жалобы', 'жалоб']) : '') + '</div>' +
          (it.status === 'pending'
            ? '<div style="display:flex;flex-direction:column;gap:8px;margin-top:14px">' + acts + '</div>'
            : '<div class="banner ok" style="margin-top:14px">' + icon('check') + '<div class="cap"><b>' + esc(modStatusLbl(it)) + '</b>' + (it.by ? ' · ' + esc(it.by) : '') +
              (it.reasonPicked ? '<br>Причина: ' + esc(it.reasonPicked) : '') + (it.note ? '<br>Комментарий: ' + esc(it.note) : '') + '<br>Запись в журнале, автор уведомлён.</div></div>') +
          '</div>';
      }
      const right = '<div class="sec-title" style="margin-top:0">Запись</div>' + detail +
        '<div class="banner" style="margin-top:14px">' + icon('clock') + '<div class="cap">Срок ограничения участника в чате заказчик не задавал.</div></div>' +
        '<div class="banner" style="margin-top:8px">' + icon('lock') + '<div class="cap">Группа админов чатов видит только чаты и не видит очередь ленты.</div></div>';
      return consoleShell('P9', 'Модерация', 'чаты встреч · ' + esc(role.name), main, right);
    }
  });
  D.action('p9-role', el => { const s = D.st('P9'); s.role = el.dataset.arg; s.tab = null; s.sel = null; s.fsel = null; rerender(); });
  D.action('p9-tab', el => { const s = D.st('P9'); s.tab = el.dataset.arg; s.sel = null; s.fsel = null; rerender(); });
  D.action('p9-sel', el => { D.st('P9').sel = el.dataset.arg; rerender(); });
  D.action('p9f-sel', el => { D.st('P9').fsel = el.dataset.arg; rerender(); });
  D.action('p9f-src', el => { const s = D.st('P9'); s.src = el.dataset.arg; s.fsel = null; rerender(); });

  /* ----- действия над записью ленты: взять в работу, вернуть, решение ----- */
  const conflictMsg = r => 'Запись уже в работе: ' + (MOD_NAME[r.owner] || r.owner || 'другой модератор');
  const feedRowById = id => feedRowsAll().filter(x => x.id === id)[0];
  D.action('p9f-take', el => {
    const st = D.st('P9'), r = feedRowById(el.dataset.arg), by = MOD_BY[st.role];
    if (!r) return;
    const res = F.feedModerate('take', r.id, { by: by });
    if (!res.ok) { D.toast(res.code === 'conflict' ? conflictMsg(res) : 'Запись уже решена'); rerender(); return; }
    if (!res.repeated) F.opsAudit(MOD_WHO[st.role], 'Взято в работу: ' + (r.label || '').toLowerCase() + ' ' + r.id.toUpperCase(), '', 'свободно', 'в работе');
    D.toast('Запись в работе у вас');
    rerender();
  });
  D.action('p9f-release', el => {
    const st = D.st('P9'), r = feedRowById(el.dataset.arg), by = MOD_BY[st.role];
    if (!r) return;
    const res = F.feedModerate('release', r.id, { by: by });
    if (!res.ok) { D.toast(res.code === 'conflict' ? conflictMsg(res) : 'Запись не в работе'); rerender(); return; }
    F.opsAudit(MOD_WHO[st.role], 'Возвращено в очередь: ' + (r.label || '').toLowerCase() + ' ' + r.id.toUpperCase(), '', 'в работе', 'свободно');
    D.toast('Запись возвращена в очередь');
    rerender();
  });
  /* лист подтверждения решения */
  D.action('p9f-act', el => {
    const parts = el.dataset.arg.split('|'), r = feedRowById(parts[0]), st = D.st('P9');
    if (!r || !isOpenRow(r)) return;
    const d = feedDecisions(r).filter(x => x.act === parts[1])[0];
    if (!d) return;
    st.code = null; st.dur = null;
    const rep = r.source === 'report' || r.source === 'person_report', who = whoRow(r);
    const lead = {
      approve: rep ? 'Жалоба будет закрыта, запись остаётся в ленте.' : 'Запись будет опубликована в ленте. Автор получит уведомление.',
      reject: rep ? 'Запись будет снята с публикации. Автор получит уведомление с причиной.' : 'Запись вернётся автору с причиной, в ленте её не будет. Автор сможет исправить и отправить снова.',
      hide: 'Запись будет скрыта из ленты. Автор получит уведомление с причиной.',
      warn: rep ? 'Запись остаётся, автор получит предупреждение с причиной.' : 'Запись будет опубликована, автор получит предупреждение с причиной.',
      mute: 'Запись не будет показана, а автор не сможет публиковать на выбранное время. Он получит уведомление с причиной.'
    }[d.act];
    const codes = d.code
      ? '<div class="cap" style="margin:8px 0 6px;font-weight:600">Причина</div><div class="con-reasons" role="group" aria-label="Причина">' +
        Object.keys(modTpl()).map(c => '<button class="chip" data-act="p9f-code" data-arg="' + c + '">' + esc(tplTitle(c)) + '</button>').join('') + '</div>' +
        '<div class="cap con-tplprev" id="p9-tplprev">Выберите причину: её текст уйдёт автору.</div>'
      : '';
    const dur = d.mute
      ? '<div class="cap" style="margin:8px 0 6px;font-weight:600">На сколько запретить писать</div><div class="con-reasons" role="group" aria-label="Срок">' +
        MUTE_OPTS.map(o => '<button class="chip" data-act="p9f-dur" data-arg="' + o[0] + '">' + esc(o[1]) + '</button>').join('') + '</div>'
      : '';
    const note = d.code ? '<div class="con-field"><label for="p9-note">Комментарий для журнала (необязательно)</label><textarea class="textarea" id="p9-note" maxlength="200" style="min-height:64px" placeholder="Что видно модератору"></textarea></div>' : '';
    dialog(d.label + '?',
      '<div class="con-sheet-lead"><b>' + esc(r.label) + ': ' + esc(who.name) + '</b><div class="cap" style="margin-top:2px">' + esc(POST_TYPE[(r.target || {}).type] || 'Запись') + '</div></div>' +
      '<div class="cap" style="font-size:13.5px;line-height:1.5;color:var(--ink)">' + lead + '</div>' + codes + dur + note +
      '<div class="con-sheet-note">Как ' + esc(MOD_WHO[st.role].toLowerCase()) + '. Действие запишется в журнал с автором, временем и причиной.</div>',
      d.label, 'p9f-do', r.id + '|' + d.act, { danger: d.act === 'reject' && rep });
    const ok = document.querySelector('.sheet [data-act="p9f-do"]');
    if (ok && (d.code || d.mute)) ok.setAttribute('disabled', 'disabled');
  });
  const feedOkState = d => { const st = D.st('P9'); return !!st.code === !!d.code && (!d.mute || !!st.dur); };
  const syncDo = () => {
    const ok = document.querySelector('.sheet [data-act="p9f-do"]');
    if (!ok) return;
    const parts = ok.dataset.arg.split('|'), r = feedRowById(parts[0]);
    const d = r && feedDecisions(r).filter(x => x.act === parts[1])[0];
    if (d && feedOkState(d)) ok.removeAttribute('disabled'); else ok.setAttribute('disabled', 'disabled');
  };
  D.action('p9f-code', el => {
    const st = D.st('P9');
    st.code = el.dataset.arg;
    document.querySelectorAll('.sheet .con-reasons [data-act="p9f-code"]').forEach(c => c.classList.toggle('on', c === el));
    const pv = document.getElementById('p9-tplprev');
    if (pv) pv.textContent = 'Автор получит: ' + ((modTpl()[st.code] || {}).text || '');
    syncDo();
  });
  D.action('p9f-dur', el => {
    const st = D.st('P9');
    st.dur = Number(el.dataset.arg);
    document.querySelectorAll('.sheet .con-reasons [data-act="p9f-dur"]').forEach(c => c.classList.toggle('on', c === el));
    syncDo();
  });
  D.action('p9f-do', el => {
    const parts = el.dataset.arg.split('|'), r = feedRowById(parts[0]), st = D.st('P9');
    if (!r) return;
    const d = feedDecisions(r).filter(x => x.act === parts[1])[0];
    if (!d || !feedOkState(d)) return;
    const note = val('p9-note'), by = MOD_BY[st.role], who = whoRow(r);
    const opts = { by: by };
    if (d.code) opts.code = st.code;
    if (d.mute) opts.durationMin = st.dur;
    if (note) opts.note = note;
    const res = F.feedModerate(d.act, r.id, opts);
    if (!res.ok) {
      D.closeSheet(); st.code = null; st.dur = null;
      D.toast(res.code === 'conflict' ? conflictMsg(res) : res.code === 'invalid_state' ? 'Запись уже решена' : 'Решение не принято: ' + (res.code || 'ошибка'));
      rerender(); return;
    }
    const why = d.code ? tplTitle(st.code) + (note ? ' — ' + note : '') : '';
    const e = F.opsAudit(MOD_WHO[st.role], (ACT_LOG[d.act] || d.act) + ': ' + (r.label || '').toLowerCase() + ' · ' + who.name, why,
      POST_STATE[(res.log || {}).postFrom] || 'в очереди', POST_STATE[(res.log || {}).postTo] || decisionLabel(res.item).toLowerCase());
    if (e && res.log) e.t = clock(res.log.at);
    st.code = null; st.dur = null; st.fsel = null;
    D.closeSheet();
    rerender();
    D.toast(res.notice ? decisionLabel(res.item) + ', автор уведомлён' : decisionLabel(res.item));
  });

  /* ----- действия над чатами (очередь чатов встреч) ----- */
  D.action('p9-act', el => {
    const parts = el.dataset.arg.split('|'), it = modItem(parts[0]), a = MOD_ACT[parts[1]];
    if (!it || !a) return;
    const st = D.st('P9'), inf = modInfo(it), area = it.area;
    st.reason = (area === 'chat' && it.reason && MOD_ACT[parts[1]].needReason && F.MOD_REASONS.chat.indexOf(it.reason) >= 0) ? it.reason : null;
    const isNewChat = it.kind === 'chat-new';
    const lead = {
      ok: isNewChat ? 'Чат будет открыт для участников. Автор получит уведомление.' : 'Решение будет записано, автор получит уведомление.',
      ret: isNewChat ? 'Чат вернётся автору с причиной и останется на проверке. Автор сможет исправить и отправить снова.' : 'Решение будет записано, автор получит уведомление с причиной.',
      hide: 'Сообщение будет скрыто для участников чата. Автор получит уведомление типа «Чаты встреч».',
      rm: 'Сообщение будет удалено, автор получит уведомление с причиной.',
      mute: 'Участник не сможет писать в чате на время, которое определяет группа админов. Он получит уведомление.',
      block: 'Участник будет заблокирован в этом чате и получит уведомление. Остальные чаты и приложение ему доступны.',
      close: 'Чат будет закрыт: чтение останется, писать будет нельзя. Участники получат уведомление.',
      warn: 'Чат получит предупреждение о правилах (напоминание в чате). Автор чата получит уведомление.',
      dismiss: 'Жалоба будет закрыта без действий в отношении автора.'
    }[parts[1]];
    const reasons = a.needReason
      ? '<div class="cap" style="margin:8px 0 6px;font-weight:600">Причина</div><div class="con-reasons" role="group" aria-label="Причина">' +
        F.MOD_REASONS.chat.map(r => '<button class="chip' + (st.reason === r ? ' on' : '') + '" data-act="p9-reason" data-arg="' + esc(r) + '">' + esc(r) + '</button>').join('') + '</div>' +
        '<div class="con-field"><label for="p9-note">Комментарий автору (необязательно)</label><textarea class="textarea" id="p9-note" maxlength="200" style="min-height:64px" placeholder="Что исправить"></textarea></div>'
      : '';
    dialog(a.label + '?',
      '<div class="con-sheet-lead"><b>' + esc(MOD_KIND[it.kind]) + ': ' + esc(inf.who.name) + '</b><div class="cap" style="margin-top:2px">' + esc(inf.subj) + '</div></div>' +
      '<div class="cap" style="font-size:13.5px;line-height:1.5;color:var(--ink)">' + lead + '</div>' + reasons +
      '<div class="con-sheet-note">Как ' + esc(MOD_WHO[st.role].toLowerCase()) + '. Действие запишется в журнал с автором, временем и причиной.</div>',
      a.label, 'p9-do', it.id + '|' + parts[1], { danger: !!a.danger });
    const ok = document.querySelector('.sheet [data-act="p9-do"]');
    if (ok && a.needReason && !st.reason) ok.setAttribute('disabled', 'disabled');
  });
  D.action('p9-reason', el => {
    const st = D.st('P9');
    st.reason = el.dataset.arg;
    document.querySelectorAll('.con-reasons .chip').forEach(c => c.classList.toggle('on', c === el));
    const ok = document.querySelector('.sheet [data-act="p9-do"]');
    if (ok) ok.removeAttribute('disabled');
  });
  D.action('p9-do', el => {
    const parts = el.dataset.arg.split('|'), it = modItem(parts[0]), a = MOD_ACT[parts[1]], st = D.st('P9');
    if (!it || !a || it.status !== 'pending') return;
    if (a.needReason && !st.reason) return;
    const note = val('p9-note'), inf = modInfo(it), who = MOD_WHO[st.role];
    const k = parts[1], isNewChat = it.kind === 'chat-new';
    const after = k === 'ok' ? (isNewChat ? 'чат открыт' : 'решение записано') : k === 'ret' ? (isNewChat ? 'чат возвращён автору' : 'возвращено с причиной') : a.past.toLowerCase();
    const before = isNewChat ? 'чат ждёт одобрения' : 'жалоба в очереди';
    const why = a.needReason ? st.reason + (note ? ' — ' + note : '') : '';
    let log = null;
    if (it.src === 'feed') {
      /* жалоба на чат, сообщение или участника и новый чат участников: решение проходит через контракт S6, он же меняет статус в R5, R6 и уведомляет автора */
      log = F.moderationResolve(it.fkind, it.fid, FEED_ACT[k], why);
      if (!log) { st.reason = null; st.sel = null; D.closeSheet(); rerender(); D.toast('Запись уже решена'); return; }
    } else {
      it.status = 'done';
      it.act = a.label; it.by = who; it.note = note; it.reasonPicked = a.needReason ? st.reason : (it.reason || '');
    }
    const ae = F.opsAudit(who, a.past + ': ' + inf.subj, why, before, after);
    if (log) ae.t = log.time;                 // время в журнале консоли совпадает со временем решения в очереди
    else it.resTime = ae.t;
    st.reason = null; st.sel = null;
    D.closeSheet();
    rerender();
    D.toast(k === 'ok' ? (isNewChat ? 'Чат открыт, автор уведомлён' : 'Решение записано') : k === 'dismiss' ? 'Жалоба отклонена' : a.past + ', автор уведомлён');
  });

  /* ---------- P10 ИИ: режимы, лимиты, бюджет ---------- */
  /* Девять режимов (D-49, FR-ADM-09): лимит, статус, замена без ИИ, переключатели. Бюджет в токенах и оценка стоимости
     не внесены: «ждём оценку Руслана» (Q-26, O-23). Режим нельзя включить без бюджета (AC-AI-13). */
  const aiStatus = m => m.on ? (m.fb ? 'Замена без ИИ' : 'Включён') : (m.budget == null ? 'Выключен: нет бюджета' : 'Выключен');
  const aiMode = id => F.AI_MODES.filter(m => m.id === id)[0];
  function aiRow(m) {
    const lock = m.budget == null, fbLock = !m.on;
    return '<div class="con-ai-row" role="row" data-act="p10-cfg" data-arg="' + m.id + '">' +
      '<div class="ai-n"><b>' + esc(m.name) + '</b><span>' + esc(m.code) + '</span></div>' +
      '<div class="ai-fb">' + esc(m.fallback) + '</div>' +
      '<div class="ai-v">' + (m.limit == null ? nothing() : fmt(m.limit) + ' в сутки') + '</div>' +
      '<div class="ai-v">' + (m.budget == null ? nothing('ждём оценку Руслана') : fmt(m.budget) + ' токенов в сутки') + '</div>' +
      '<div class="ai-v">' + (m.cost == null ? nothing('ждём оценку Руслана') : fmt(m.cost) + ' ₽ в сутки') + '</div>' +
      '<div class="ai-v">' + tag(aiStatus(m), m.on ? (m.fb ? '' : 'accent') : '') + '</div>' +
      '<div class="ai-s">' + sw('p10-on', m.id, m.on, 'Режим ИИ «' + m.name + '»', '', lock ? 'is-locked' : '') + '</div>' +
      '<div class="ai-s">' + sw('p10-fb', m.id, m.on ? m.fb : true, 'Замена без ИИ «' + m.name + '»', '', fbLock ? 'is-locked' : '') + '</div></div>';
  }
  D.register('P10', {
    tab: null,
    meta: {
      title: 'P10 · ИИ: режимы, лимиты, бюджет',
      role: 'Администратор, команда организатора',
      fr: ['FR-ADM-09', 'FR-ADM-10', 'FR-AI-05', 'FR-AI-07', 'FR-AI-08', 'FR-AI-09', 'FR-ANL-11'],
      ac: ['AC-ADM-07', 'AC-AI-12', 'AC-AI-13', 'AC-AI-14', 'AC-ANL-09'],
      what: [
        'Таблица девяти режимов ИИ: Диагност, Автор питча, Планировщик пути, Подбор людей, Подборщик решений, Умный поиск, Секретарь, FAQ, Хроникёр.',
        'У каждого: замена без ИИ, лимит на человека, бюджет в токенах и оценка стоимости («ждём оценку Руслана»), статус и два переключателя: «Режим ИИ» и «Замена без ИИ».',
        'Выбранный режим: что делает, замена, порог выпуска, настройка лимита и бюджета. Общий лимит человека и механизмы снижения стоимости.'
      ],
      rules: [
        'Режим нельзя включить в production без внесённого бюджета в токенах; пока значение не внесено, консоль показывает «ждём оценку Руслана» (AC-AI-13). Цифр стоимости в демо нет.',
        'Выключенный режим работает через замену без ИИ без сообщений об ошибке модели (AC-AI-14); переключатель замены у включённого режима переводит его на замену вручную.',
        'Общий лимит человека (значение задаётся в параметрах, P5) действует вместе с лимитом режима: запрос расходует оба (предложение, согласовать). Лимиты меняются без релиза, применяются не позднее чем через 60 секунд.',
        'В модель уходит полный набор данных без контактов, имена шифруются; зарубежные модели не получают данных людей (D-49).'
      ],
      depends: ['D-49', 'D-46', 'Q-26', 'O-23', 'O-29']
    },
    html(ctx) {
      const M = F.AI_MODES;
      const nOn = M.filter(m => m.on).length, nNoBud = M.filter(m => m.budget == null).length, nFb = M.filter(m => !m.on || m.fb).length;
      const tiles = '<div class="stat-tiles four" style="margin-bottom:14px">' +
        '<div class="stat-tile"><span class="num">' + M.length + '</span><span class="lbl">режимов ИИ</span></div>' +
        '<div class="stat-tile"><span class="num">' + nOn + '</span><span class="lbl">включено</span></div>' +
        '<div class="stat-tile"><span class="num">' + nNoBud + '</span><span class="lbl">без бюджета</span></div>' +
        '<div class="stat-tile"><span class="num">' + nFb + ' из ' + M.length + '</span><span class="lbl">работают на замене без ИИ</span></div></div>';
      const head = '<div class="con-ai-row con-ai-head" role="row"><div>Режим</div><div>Чем заменяем</div><div>Лимит на человека</div><div>Бюджет в токенах</div><div>Оценка стоимости</div><div>Статус</div><div>Режим ИИ</div><div>Замена без ИИ</div></div>';
      const notes = '<div class="con-grid2" style="margin-top:14px">' +
        '<div class="acc-panel"><div class="cap" style="margin-bottom:6px">Общие правила</div>' +
        '<dl class="con-dl"><dt>Общий лимит человека</dt><dd>' + F.AI_TOTAL.perPerson + ' запросов в сутки; действует вместе с лимитом режима: запрос расходует оба (предложение, согласовать)</dd>' +
        '<dt>Общий предел бюджета</dt><dd>' + (F.AI_TOTAL.budget == null ? nothing('ждём оценку Руслана') : fmt(F.AI_TOTAL.budget) + ' токенов в сутки') + ', с автоотключением</dd>' +
        '<dt>Данные в модель</dt><dd>Полный набор без контактов, имена шифруются; зарубежные модели не получают данных людей (D-49).</dd></dl></div>' +
        '<div class="acc-panel"><div class="cap" style="margin-bottom:6px">Метрики и стоимость</div>' +
        '<dl class="con-dl"><dt>Метрики вызовов</dt><dd>Число вызовов, токены и доля замен по режимам появятся после включения режимов (ai_run).</dd>' +
        '<dt>Как снизить стоимость</dt><dd>Ночной предрасчёт путей, кэш версий, малая модель для маршрутизации, лимит пересборок (<button class="con-lnk" data-go="P5">параметр в P5</button>).</dd></dl></div></div>';
      const main = tiles +
        '<div class="banner warn" style="margin-bottom:14px">' + icon('lock') + '<div class="cap"><b>Режим нельзя включить без бюджета в токенах.</b> Пока значения не внесены, поля «бюджет в токенах» и «оценка стоимости» показывают «ждём оценку Руслана». Нажмите на строку, чтобы открыть режим.</div></div>' +
        '<div class="con-ai" role="table" aria-label="Режимы ИИ">' + head + M.map(m => aiRow(m)).join('') + '</div>' + notes;
      return consoleShell('P10', 'ИИ: режимы, лимиты, бюджет', 'девять режимов, замена без ИИ · стоимость не оценена', main, null);
    }
  });
  /* режим ИИ: включение требует бюджета и подтверждения */
  D.action('p10-on', el => {
    const m = aiMode(el.dataset.arg);
    if (!m) return;
    if (m.budget == null) { D.toast('Нельзя включить: ждём оценку Руслана'); return; }
    dialog(m.on ? 'Выключить режим?' : 'Включить режим в production?',
      '<div class="con-sheet-lead"><b>' + esc(m.name) + '</b> · ' + esc(m.code) + '</div>' +
      '<div class="cap" style="font-size:13.5px;line-height:1.5;color:var(--ink)">' + (m.on
        ? 'Запросы режима пойдут в замену без ИИ: ' + esc(m.fallback) + '. Ошибок модели участники не увидят.'
        : 'Порог выпуска: ' + esc(m.gate) + '. Включайте режим только после подтверждения порога отчётом.') + '</div>' +
      '<div class="con-sheet-note">Изменение применится не позднее чем через 60 секунд и запишется в журнал.</div>',
      m.on ? 'Выключить' : 'Включить', 'p10-on-ok', m.id);
  });
  D.action('p10-on-ok', el => {
    const m = aiMode(el.dataset.arg);
    if (!m) return;
    m.on = !m.on;
    if (m.on) m.fb = false;
    audit('Администратор', 'Режим ИИ «' + m.name + '»', '', m.on ? 'выключен' : 'включён', m.on ? 'включён' : 'выключен');
    D.closeSheet();
    rerender();
    D.toast(m.name + ': ' + (m.on ? 'включён' : 'выключен, работает замена'));
  });
  /* замена без ИИ: у выключенного режима включена всегда */
  D.action('p10-fb', el => {
    const m = aiMode(el.dataset.arg);
    if (!m) return;
    if (!m.on) { D.toast('Режим выключен: замена без ИИ включена всегда'); return; }
    dialog(m.fb ? 'Вернуть режим на ИИ?' : 'Перевести на замену без ИИ?',
      '<div class="con-sheet-lead"><b>' + esc(m.name) + '</b> · ' + esc(m.code) + '</div>' +
      '<div class="cap" style="font-size:13.5px;line-height:1.5;color:var(--ink)">' + (m.fb
        ? 'Запросы снова пойдут в модель в рамках лимита и бюджета.'
        : 'Запросы пойдут в замену: ' + esc(m.fallback) + '. Сообщений об ошибке модели не будет.') + '</div>' +
      '<div class="con-sheet-note">Изменение применится не позднее чем через 60 секунд и запишется в журнал.</div>',
      m.fb ? 'Вернуть на ИИ' : 'Перевести на замену', 'p10-fb-ok', m.id);
  });
  D.action('p10-fb-ok', el => {
    const m = aiMode(el.dataset.arg);
    if (!m) return;
    m.fb = !m.fb;
    audit('Администратор', 'Замена без ИИ «' + m.name + '»', '', m.fb ? 'выключена' : 'включена', m.fb ? 'включена' : 'выключена');
    D.closeSheet();
    rerender();
    D.toast(m.name + ': ' + (m.fb ? 'замена без ИИ включена' : 'снова на ИИ'));
  });
  /* лимит, бюджет и оценка стоимости режима (значения вносит администратор по оценке Руслана) */
  D.action('p10-cfg', el => {
    const m = aiMode(el.dataset.arg);
    if (!m) return;
    const f = (id, label, cur, hint) => '<div class="con-field"><label for="p10-' + id + '">' + label + '</label><input class="input" id="p10-' + id + '" value="' + esc(cur == null ? '' : cur) +
      '" inputmode="numeric" maxlength="9" autocomplete="off"><div class="con-hint">' + hint + '</div><div class="con-err" id="p10-' + id + '-err"></div></div>';
    dialog('Режим «' + m.name + '»',
      '<div class="con-sheet-lead"><span class="cap">' + esc(m.code) + ' · ' + esc(aiStatus(m)) + '</span></div>' +
      '<dl class="con-dl"><dt>Что делает</dt><dd>' + esc(m.does) + '</dd><dt>Замена без ИИ</dt><dd>' + esc(m.fallback) + '</dd><dt>Порог выпуска</dt><dd>' + esc(m.gate) + '</dd></dl>' +
      f('lim', 'Лимит запросов на человека в сутки', m.limit, 'Действует вместе с общим лимитом ' + F.AI_TOTAL.perPerson + ' запросов в сутки. Пусто: не задан.') +
      f('bud', 'Бюджет в токенах в сутки', m.budget, 'Вносится по оценке Руслана. Пусто: ждём оценку, режим включить нельзя.') +
      f('cost', 'Оценка стоимости, ₽ в сутки', m.cost, 'Вносится по оценке Руслана. Пусто: ждём оценку.') +
      '<div class="con-sheet-note">Цифр по умолчанию нет: значения вносит администратор. Изменение применится не позднее чем через 60 секунд и запишется в журнал.</div>',
      'Сохранить', 'p10-cfg-ok', m.id);
  });
  D.action('p10-cfg-ok', el => {
    const m = aiMode(el.dataset.arg);
    if (!m) return;
    const vals = { lim: val('p10-lim'), bud: val('p10-bud'), cost: val('p10-cost') };
    let bad = false;
    Object.keys(vals).forEach(k => {
      if (vals[k] && (!/^\d+$/.test(vals[k]) || parseInt(vals[k], 10) < 1)) { setErr('p10-' + k, 'Введите целое число больше нуля'); bad = true; } else setErr('p10-' + k, '');
    });
    if (bad) return;
    const nv = { limit: vals.lim ? parseInt(vals.lim, 10) : null, budget: vals.bud ? parseInt(vals.bud, 10) : null, cost: vals.cost ? parseInt(vals.cost, 10) : null };
    const lbl = { limit: 'лимит', budget: 'бюджет в токенах', cost: 'оценка стоимости' };
    let changed = 0;
    Object.keys(nv).forEach(k => {
      const old = m[k] == null ? null : m[k];
      if (old !== nv[k]) {
        audit('Администратор', 'Режим ИИ «' + m.name + '»: ' + lbl[k], '', old == null ? 'не задано' : String(old), nv[k] == null ? 'не задано' : String(nv[k]));
        m[k] = nv[k]; changed++;
      }
    });
    if (nv.budget == null && m.on) { m.on = false; m.fb = true; }
    D.closeSheet();
    rerender();
    D.toast(changed ? 'Сохранено: ' + m.name : 'Изменений нет');
  });

  /* ---------- P11 Словари (RW-ADM-01) ----------
     Список справочников v4 с версиями; таблица значений (название, id, порядок, включено);
     правки имени/порядка/отключения хранятся в FIX.DICT_EDIT и сразу видны в FIX.dict и формах.
     Справа: соответствие тегов панели задачам, очередь «Не разобрано», журнал изменений. */
  const DICT_KINDS = [
    ['GOALS', 'Большие цели'], ['TASKS', 'Задачи'], ['SPHERES', 'Сферы и подотрасли'],
    ['SCALE', 'Масштаб бизнеса'], ['HEADCOUNT', 'Численность'], ['STAGES', 'Стадии бизнеса'],
    ['ROLES', 'Роли'], ['GEO_NOW', 'География: сейчас'], ['GEO_PLAN', 'География: планы'],
    ['MODELS', 'Бизнес-модели'], ['SEGMENTS', 'Сегменты'], ['SEEK', 'Ищу / Могу дать'],
    ['HOBBIES', 'Хобби'], ['LABELS', 'Метки'], ['DAYPARTS', 'Части суток'], ['ZONES_KT', 'Зоны КипяТОЛК']
  ];
  const dictEdit = () => (F.dict && F.dict.edit) || null;
  const kindLabel = k => { const d = DICT_KINDS.find(x => x[0] === k); return d ? d[1] : k; };

  function p11Rows(kind) {
    const ed = dictEdit(); if (!ed) return '';
    const base = F.dict.list(kind) || [];
    const off = id => ed.isOff(kind, id);
    const ordBtn = (id, dir, dis) =>
      '<button class="btn btn-ghost btn-sm" style="min-width:40px;padding:0 10px" data-act="p11-move" data-arg="' +
      esc(kind + '|' + id + '|' + dir) + '"' + (dis ? ' disabled' : '') + ' aria-label="' + (dir < 0 ? 'Выше' : 'Ниже') + '">' +
      (dir < 0 ? '<span style="display:inline-block;transform:rotate(180deg)">' + icon('chevD') + '</span>' : icon('chevD')) + '</button>';
    const nameBtn = (id, label, field) =>
      '<button class="btn btn-ghost" style="min-height:40px;justify-content:flex-start;text-align:left" data-act="p11-rename" data-arg="' +
      esc(kind + '|' + id + (field ? '|' + field : '')) + '">' + esc(label) + '</button>';
    const offSw = (id, on) =>
      '<button class="con-sw" role="switch" aria-checked="' + !on + '" aria-label="' + (on ? 'Отключить' : 'Включить') + ' значение" data-act="p11-off" data-arg="' +
      esc(kind + '|' + id + '|' + (on ? '0' : '1')) + '"></button>';
    let html = '';
    if (kind === 'SPHERES') {
      base.forEach((sp, i) => {
        html += '<tr><td>' + nameBtn(sp.id, sp.name) + '</td><td class="cap">' + esc(sp.id) + '</td>' +
          '<td class="r">' + ordBtn(sp.id, -1, i === 0) + ordBtn(sp.id, 1, i === base.length - 1) + '</td>' +
          '<td class="r">' + offSw(sp.id, off(sp.id)) + '</td></tr>';
        (sp.subs || []).forEach(sub => {
          html += '<tr class="con-subrow"><td style="padding-left:26px">' + nameBtn(sub.id, sub.name) +
            ' <span class="cap">подотрасль</span></td><td class="cap">' + esc(sub.id) + '</td>' +
            '<td class="r cap">—</td><td class="r">' + offSw(sub.id, off(sub.id)) + '</td></tr>';
        });
      });
      return html;
    }
    if (kind === 'SEEK') {
      base.forEach((x, i) => {
        html += '<tr><td>' + nameBtn(x.id, x.seek, 'seek') + '</td><td>' + nameBtn(x.id, x.give, 'give') + '</td>' +
          '<td class="cap">' + esc(x.id) + '</td>' +
          '<td class="r">' + ordBtn(x.id, -1, i === 0) + ordBtn(x.id, 1, i === base.length - 1) + '</td>' +
          '<td class="r">' + offSw(x.id, off(x.id)) + '</td></tr>';
      });
      return html;
    }
    base.forEach((x, i) => {
      const nm = x.name || x.seek || x.give || x.id;
      html += '<tr><td>' + nameBtn(x.id, nm) + '</td><td class="cap">' + esc(x.id) + '</td>' +
        '<td class="r">' + ordBtn(x.id, -1, i === 0) + ordBtn(x.id, 1, i === base.length - 1) + '</td>' +
        '<td class="r">' + offSw(x.id, off(x.id)) + '</td></tr>';
    });
    return html;
  }

  function p11TagRows() {
    const P = F.PANEL; if (!P || !P.taskTags) return '';
    const tasks = F.dict.TASKS || [];
    return P.taskTags.map(t => {
      const cur = dictEdit() ? dictEdit().tagTask(t.tag) : null;
      return '<tr><td class="cap" style="font-family:var(--font-mono,monospace)">' + esc(t.tag) + '</td>' +
        '<td class="num">' + t.sessions + '</td><td>' +
        '<select class="input" style="min-height:40px" data-p11tag="' + esc(t.tag) + '">' +
        '<option value="">— не разобрано</option>' +
        tasks.map(x => '<option value="' + esc(x.id) + '"' + (cur === x.id ? ' selected' : '') + '>' + esc(x.name) + '</option>').join('') +
        '</select></td></tr>';
    }).join('');
  }

  D.register('P11', {
    tab: null,
    meta: {
      title: 'P11 · Словари',
      role: 'Команда организатора',
      fr: ['RW-ADM-01'],
      ac: [],
      what: [
        'Список справочников v4 с версиями; таблица значений: название, id, порядок, включено.',
        'Правка названия, порядка и отключение значения сохраняется в состоянии демо и сразу видна в формах.',
        'Таблица «тег панели — задача» и очередь «Не разобрано»; журнал изменений словаря.'
      ],
      rules: [
        'Отключённое значение скрывается из списков выбора, но ссылки из данных продолжают разрешаться.',
        'Имена справочников — из TZ_05 6.1–6.7; правки — состояние демо, не исходные данные.'
      ],
      depends: ['D-64', 'TZ_05 6.1–6.9, 7.17']
    },
    html(ctx) {
      const ed = dictEdit();
      const st = D.st('P11');
      const kind = DICT_KINDS.some(k => k[0] === st.kind) ? st.kind : 'TASKS';
      const list = F.dict.list(kind) || [];
      const isPair = kind === 'SEEK';
      const isSphere = kind === 'SPHERES';

      const dictChips = DICT_KINDS.map(([k, label]) => {
        const n = (F.dict.list(k) || []).length;
        const v = ed ? ed.version(k) : 1;
        return '<button class="chip" style="min-height:40px" data-act="p11-kind" data-arg="' + k + '" aria-pressed="' + (k === kind) + '">' +
          esc(label) + ' <span class="cap">v' + v + ' · ' + n + '</span></button>';
      }).join('');

      const thead = isSphere
        ? '<tr><th>Название</th><th>ID</th><th class="r">Порядок</th><th class="r">Вкл.</th></tr>'
        : isPair
        ? '<tr><th>Ищу</th><th>Могу дать</th><th>ID</th><th class="r">Порядок</th><th class="r">Вкл.</th></tr>'
        : '<tr><th>Название</th><th>ID</th><th class="r">Порядок</th><th class="r">Вкл.</th></tr>';

      const main =
        '<div class="sec-title" style="margin-top:0">Справочник</div>' +
        '<div style="display:flex;flex-wrap:wrap;gap:8px;margin-bottom:14px">' + dictChips + '</div>' +
        '<div class="acc-panel" style="padding:8px 14px;overflow-x:auto">' +
        '<table class="c-table"><thead>' + thead + '</thead><tbody>' + p11Rows(kind) + '</tbody></table></div>' +
        '<div style="margin-top:10px;display:flex;gap:10px;align-items:center">' +
        '<button class="btn btn-ghost btn-sm" data-act="p11-reset" data-arg="' + kind + '">Сбросить правки ' + esc(kindLabel(kind).toLowerCase()) + '</button>' +
        '<span class="cap">версия v' + (ed ? ed.version(kind) : 1) + ' · значений: ' + list.length + '</span></div>';

      // правая колонка: теги панели, неразобранное, журнал
      const P = F.PANEL || {};
      const unmapped = (P.taskTags || []).filter(t => ed && !ed.tagTask(t.tag));
      const tagRows = p11TagRows();
      const right =
        '<div class="sec-title" style="margin-top:0">Теги панели и задачи</div>' +
        (tagRows ? '<div class="acc-panel" style="padding:4px 14px;overflow-x:auto"><table class="c-table"><thead><tr><th>Тег панели</th><th class="num">Сессий</th><th>Задача</th></tr></thead><tbody>' + tagRows + '</tbody></table></div>'
          : '<div class="cap">нет данных снимка панели</div>') +
        '<div class="sec-title">Не разобрано · ' + unmapped.length + '</div>' +
        (unmapped.length
          ? unmapped.map(t => '<div class="feed-item"><span class="feed-kind" style="background:var(--warn,#e0a030)"></span><div style="flex:1"><div class="feed-text cap">' + esc(t.tag) + '</div><div class="feed-time">' + t.sessions + ' ' + D.plural(t.sessions, ['сессия', 'сессии', 'сессий']) + '</div></div></div>').join('')
          : '<div class="cap">Все теги панели сопоставлены задачам.</div>') +
        '<div class="sec-title">Журнал изменений</div>' +
        ((ed && ed.data.log.length)
          ? ed.data.log.slice(0, 10).map(e => '<div class="feed-item"><span class="feed-kind" style="background:var(--accent-solid)"></span><div style="flex:1"><div class="feed-text">' + esc(e.what) + '</div><div class="feed-time">' + esc(e.who) + ' · ' + esc(new Date(e.t).toLocaleString('ru-RU')) + '</div></div></div>').join('')
          : '<div class="cap">Изменений ещё не было.</div>');

      return consoleShell('P11', 'Словари', 'справочники v4 · правки сохраняются в состоянии демо', main, right);
    },
    mount(host) {
      host.querySelectorAll('select[data-p11tag]').forEach(sel => {
        sel.addEventListener('change', () => {
          const ed = dictEdit(); if (!ed) return;
          const tag = sel.getAttribute('data-p11tag');
          const v = sel.value;
          ed.setTag(tag, v === '' ? null : v);
          ed.log('Соответствие: ' + tag + ' = ' + (v === '' ? 'не разобрано' : (F.dict.name('TASKS', v) || v)));
          rerender();
        });
      });
    }
  });

  function p11ArgParse(arg) { const p = String(arg || '').split('|'); return { kind: p[0], id: p[1], field: p[2], val: p[3] }; }
  D.action('p11-kind', el => { D.st('P11').kind = el.dataset.arg; rerender(); });
  D.action('p11-rename', el => {
    const a = p11ArgParse(el.dataset.arg);
    const cur = (F.dict.get(a.kind, a.id) || {});
    const curName = a.field ? (cur[a.field] || '') : (cur.name || '');
    dialog('Название значения',
      '<div class="con-field"><label>' + esc(kindLabel(a.kind)) + ' · ' + esc(a.id) + (a.field ? ' · ' + esc(a.field === 'seek' ? 'Ищу' : 'Могу дать') : '') + '</label>' +
      '<input class="input" id="p11-name-in" maxlength="80" value="' + esc(curName) + '"></div>' +
      '<div class="con-sheet-note">Изменение сразу видно в формах и списках выбора. Пустое поле вернёт исходное название.</div>',
      'Сохранить', 'p11-name-ok', el.dataset.arg);
    setTimeout(() => { const i = document.getElementById('p11-name-in'); if (i) i.focus(); }, 60);
  });
  D.action('p11-name-ok', el => {
    const a = p11ArgParse(el.dataset.arg);
    const ed = dictEdit(); if (!ed) return;
    const v = val('p11-name-in');
    if (a.field) { ed.setPairName(a.kind, a.id, a.field, v); }
    else { ed.setName(a.kind, a.id, v); }
    ed.log('Словарь «' + kindLabel(a.kind) + '»: ' + a.id + (a.field ? '.' + a.field : '') + ' = «' + (v || 'исходное') + '»');
    D.closeSheet(); rerender();
    D.toast('Сохранено в словаре');
  });
  D.action('p11-move', el => {
    const a = p11ArgParse(el.dataset.arg);
    const ed = dictEdit(); if (!ed) return;
    ed.move(a.kind, a.id, parseInt(a.field, 10));
    ed.log('Словарь «' + kindLabel(a.kind) + '»: порядок ' + a.id + (a.field === '-1' ? ' выше' : ' ниже'));
    rerender();
  });
  D.action('p11-off', el => {
    const a = p11ArgParse(el.dataset.arg);
    const ed = dictEdit(); if (!ed) return;
    const off = a.field === '1';
    ed.setOff(a.kind, a.id, off);
    ed.log('Словарь «' + kindLabel(a.kind) + '»: ' + a.id + (off ? ' отключено' : ' включено'));
    rerender();
  });
  D.action('p11-reset', el => {
    const ed = dictEdit(); if (!ed) return;
    ed.reset(el.dataset.arg);
    ed.log('Словарь «' + kindLabel(el.dataset.arg) + '»: правки сброшены');
    rerender();
    D.toast('Правки словаря сброшены');
  });

  /* ---------- P12 Снимок панели (RW-ADM-02) ----------
     Дата и сводка снимка панели, различия с предыдущим, покрытие разметки по дням и залам
     (порог публикации 100%), расхождения, соответствие тегов задачам. «Применить снимок» — тост + журнал. */
  function p12CovTable(rows, keyName) {
    return '<div class="acc-panel" style="padding:4px 14px;overflow-x:auto"><table class="c-table"><thead><tr><th>' + keyName + '</th>' +
      '<th class="num">Сессий</th><th class="num">С задачей</th><th class="num">С форматом</th><th>Порог 100%</th></tr></thead><tbody>' +
      rows.map(r => {
        const okT = r.taskShare >= 100, okF = r.formatShare >= 100;
        return '<tr><td class="t-name">' + esc(r.label || r.name || r.id) + '</td>' +
          '<td class="num">' + r.sessions + '</td>' +
          '<td class="num">' + r.taskShare + '%</td><td class="num">' + r.formatShare + '%</td>' +
          '<td>' + (okT && okF ? '<span class="cap" style="color:var(--ok,#3a7)">готово</span>' :
            '<span style="color:var(--warn,#c80)">не полное покрытие</span>') + '</td></tr>';
      }).join('') + '</tbody></table></div>';
  }

  D.register('P12', {
    tab: null,
    meta: {
      title: 'P12 · Снимок панели',
      role: 'Команда организатора',
      fr: ['RW-ADM-02'],
      ac: [],
      what: [
        'Снимок программы из панели: дата журнала, сводка по сессиям, залам, форматам и состояниям.',
        'Различия с предыдущим снимком, покрытие разметки по дням и залам с порогом публикации 100%, расхождения.',
        '«Применить снимок» фиксирует применение в демо (тост и запись в журнал).'
      ],
      rules: [
        'Данные — только агрегаты panel_2027.json: названий сессий и фамилий в снимке нет.',
        'Публикация программы требует 100% разметки задачами и форматами.'
      ],
      depends: ['D-66', 'D-67', 'TZ_05 7.17']
    },
    html(ctx) {
      const P = F.PANEL || {};
      const T = P.totals || {};
      if (!P.totals) return consoleShell('P12', 'Снимок панели', 'нет данных fx_panel.js', '<div class="cap">Файл данных не загружен.</div>', '');
      const st = D.st('P12');

      const tiles = [
        ['Сессий', T.sessions], ['Залов', T.halls], ['Форматов', T.formatsUsed + ' из ' + T.formats],
        ['С задачей', T.withTask + ' · ' + Math.round(T.withTask / T.sessions * 100) + '%']
      ].map(([l, v]) => '<div class="stat-tile"><span class="num">' + v + '</span><span class="lbl">' + l + '</span></div>').join('');

      const diffRows = P.diff ? [
        ['Сессий', 'было ' + P.diff.sessions.from + ', стало ' + P.diff.sessions.to],
        ['Форматов', 'было ' + P.diff.formats.from + ', стало ' + P.diff.formats.to],
        ['Залов', 'было ' + P.diff.halls.from + ', стало ' + P.diff.halls.to]
      ] : [];
      (P.prev && P.prev.capacityDiff || []).forEach(c => diffRows.push(['Вместимость · ' + c.hall, 'было ' + c.from + ', стало ' + c.to + ' ' + D.plural(c.to, ['место', 'места', 'мест'])]));

      const zones = (P.zonesKT || []).map(z =>
        '<div class="feed-item"><span class="feed-kind" style="background:' + (z.mapped ? 'var(--accent-solid)' : 'var(--err)') + '"></span>' +
        '<div style="flex:1"><div class="feed-text">' + esc(z.name) + (z.mapped ? '' : ' · нет в словаре') + '</div>' +
        '<div class="feed-time">' + z.sessions + ' ' + D.plural(z.sessions, ['сессия', 'сессии', 'сессий']) + '</div></div></div>').join('');

      const main =
        '<div class="stat-tiles four" style="margin-bottom:16px">' + tiles + '</div>' +
        '<div class="sec-title" style="margin-top:0">Снимок от ' + esc((P.fetchedAt || '').slice(0, 10)) + ' · ' + esc(P.title || '') + '</div>' +
        '<div class="acc-panel" style="padding:8px 14px"><table class="c-table"><thead><tr><th>Показатель</th><th>Изменение</th></tr></thead><tbody>' +
        diffRows.map(r => '<tr><td>' + esc(r[0]) + '</td><td class="num">' + esc(r[1]) + '</td></tr>').join('') +
        '</tbody></table></div>' +
        '<div class="sec-title">Покрытие разметки по дням</div>' + p12CovTable(P.coverage.days || [], 'День') +
        '<div class="sec-title">Покрытие разметки по залам</div>' + p12CovTable(P.coverage.halls || [], 'Зал') +
        '<div class="sec-title">Расхождения · ' + (P.discrepancies || []).length + '</div>' +
        '<div class="acc-panel" style="padding:8px 14px">' + (P.discrepancies || []).map(d =>
          '<div class="feed-item"><span class="feed-kind" style="background:var(--err)"></span><div style="flex:1"><div class="feed-text">' + esc(d.text) + '</div></div></div>').join('') + '</div>' +
        '<div class="sec-title">Зоны КипяТОЛК · ' + (P.zoneSessions || 0) + ' ' + D.plural(P.zoneSessions || 0, ['сессия', 'сессии', 'сессий']) + '</div>' + zones +
        '<div class="sec-title">Форматы программы · ' + (P.formatsUsed || 0) + '</div>' +
        '<div class="acc-panel" style="padding:4px 14px;overflow-x:auto"><table class="c-table"><thead><tr><th>Формат</th><th class="num">Сессий</th></tr></thead><tbody>' +
        (P.formats || []).map(f => '<tr><td>' + esc(f.name) + '</td><td class="num">' + f.count + '</td></tr>').join('') + '</tbody></table></div>';

      const tags = P.taskTags || [];
      const unmapped = tags.filter(t => !(dictEdit() && dictEdit().tagTask(t.tag)));
      const right =
        '<button class="btn btn-primary btn-block" data-act="p12-apply" style="min-height:48px">Применить снимок</button>' +
        (st.applied ? '<div class="cap" style="margin-top:8px">Последнее применение: ' + esc(st.applied) + '</div>' : '') +
        '<div class="sec-title">Теги задач · ' + tags.length + '</div>' +
        '<div class="cap">Сопоставлено: ' + (tags.length - unmapped.length) + ' из ' + tags.length +
        (unmapped.length ? ' · не разобрано: ' + unmapped.length : '') + '. Разбор — на экране «Словари» (P11).</div>' +
        '<div class="sec-title">Время начала</div>' +
        '<div class="acc-panel" style="padding:8px 14px"><table class="c-table"><tbody>' +
        [['До 12:00', 'morning'], ['12:00–18:00', 'main'], ['После 18:00', 'evening']].map(([l, k]) =>
          '<tr><td>' + l + '</td><td class="num">' + ((P.timeOfDay || {})[k] || 0) + '</td></tr>').join('') + '</tbody></table></div>' +
        '<div class="sec-title">Состояния публикации</div>' +
        '<div class="cap">' + Object.keys(P.states && P.states.publication || {}).map(k => esc(k) + ': ' + P.states.publication[k]).join(' · ') + '</div>';

      return consoleShell('P12', 'Снимок панели', 'программа из панели · ' + esc(P.fetchedAt || '') + ' · демо-данные', main, right);
    }
  });
  D.action('p12-apply', () => {
    const P = F.PANEL || {}, T = P.totals || {};
    D.st('P12').applied = new Date().toLocaleString('ru-RU');
    audit('Организатор', 'Применён снимок панели 2027', 'публикация программы',
      P.prev ? P.prev.sessions + ' ' + D.plural(P.prev.sessions, ['сессия', 'сессии', 'сессий']) : 'нет данных',
      T.sessions + ' ' + D.plural(T.sessions, ['сессия', 'сессии', 'сессий']) + ' · ' + (T.formatsUsed || 0) + ' ' + D.plural(T.formatsUsed || 0, ['формат', 'формата', 'форматов']));
    rerender();
    D.toast('Снимок применён: программа обновлена (' + (T.sessions || 0) + ' ' + D.plural(T.sessions || 0, ['сессия', 'сессии', 'сессий']) + ')');
  });

  /* ---------- P13 · Обращения: заявки «Как расширить билет» от участников (D-78, RW-PATH-05) ---------- */
  const REQ_STATUS = { new: 'новая', in_work: 'в работе', done: 'закрыта' };
  D.register('P13', {
    tab: null,
    meta: {
      title: 'P13 · Обращения',
      role: 'Команда организатора',
      fr: ['RW-PATH-05'],
      ac: [],
      what: [
        'Заявки участников «Написать менеджеру» из листа «Как расширить билет»: сессия, тариф участника, время отправки.',
        'Статус заявки: новая, в работе, закрыта. Менеджер отвечает вне приложения, здесь фиксируется ход.'
      ],
      rules: [
        'Заявка создаётся только действием участника в листе «Как расширить билет»; оплаты в приложении нет (D-08).',
        'Открытые заявки видны первыми; группа «меньше 5» не применяется — список персональный.'
      ],
      depends: ['D-78', 'RW-PATH-05']
    },
    html(ctx) {
      const reqs = Array.isArray(F.TICKET_REQUESTS) ? F.TICKET_REQUESTS.slice() : [];
      const open = reqs.filter(r => r.status !== 'done');
      const closed = reqs.filter(r => r.status === 'done');
      const row = r =>
        '<tr><td>' + esc(r.session || '—') + '</td><td>' + esc(r.tariff || '—') + '</td>' +
        '<td>' + esc((r.at || '').slice(0, 16).replace('T', ' ')) + '</td>' +
        '<td>' + esc(REQ_STATUS[r.status] || r.status || 'новая') + '</td>' +
        '<td><button class="btn btn-ghost btn-sm" data-act="p13-req" data-arg="' + esc(r.id) + '">' +
        (r.status === 'done' ? 'Вернуть в работу' : 'Закрыть') + '</button></td></tr>';
      const main =
        '<div class="sec-title" style="margin-top:0">Открытые · ' + open.length + '</div>' +
        (open.length ? '<div class="acc-panel" style="padding:4px 14px;overflow-x:auto"><table class="c-table"><thead><tr>' +
          '<th>Сессия</th><th>Тариф</th><th>Отправлена</th><th>Статус</th><th></th></tr></thead><tbody>' +
          open.map(row).join('') + '</tbody></table></div>'
          : '<div class="cap">Открытых заявок нет. Они появляются, когда участник нажимает «Написать менеджеру» в листе «Как расширить билет».</div>') +
        '<div class="sec-title">Закрытые · ' + closed.length + '</div>' +
        (closed.length ? '<div class="acc-panel" style="padding:4px 14px;overflow-x:auto"><table class="c-table"><thead><tr>' +
          '<th>Сессия</th><th>Тариф</th><th>Отправлена</th><th>Статус</th><th></th></tr></thead><tbody>' +
          closed.map(row).join('') + '</tbody></table></div>'
          : '<div class="cap">Закрытых заявок пока нет.</div>');
      const right =
        '<div class="sec-title" style="margin-top:0">Как работает</div>' +
        '<div class="cap">Участник видит лист «Как расширить билет» на закрытой для его тарифа сессии. ' +
        'Кнопка «Написать менеджеру» создаёт заявку здесь; страница тарифов открывается на сайте (в демо не открывается).</div>' +
        '<div class="sec-title">Всего заявок</div><div class="stat-tile"><span class="num">' + reqs.length + '</span></div>';
      return consoleShell('P13', 'Обращения', 'заявки на расширение билета', main, right);
    }
  });
  D.action('p13-req', el => {
    const r = (F.TICKET_REQUESTS || []).find(x => x.id === el.dataset.arg);
    if (!r) { return; }
    r.status = r.status === 'done' ? 'new' : 'done';
    audit('Менеджер', r.status === 'done' ? 'Закрыта заявка на билет' : 'Заявка возвращена в работу',
      'обращение ' + r.id, '', r.session || 'без сессии');
    rerender();
    D.toast(r.status === 'done' ? 'Заявка закрыта' : 'Заявка снова открыта');
  });

  /* ---------- P5: параметры правил волны 3 (реестр DEV-05, FIX.logic.params) ----------
     Значения меняются сразу для всех экранов (порядок каталога, пороги «Круга» и «Кто идёт», сборка пути); переопределения хранятся в FIX.PARAMS_OVR. */
  /* [ключ, подпись, единица, минимум, максимум]: границы — столбец «диапазон» реестра DEV-05, раздел 1 (RW-ADM-03: границы и проверка значений);
     у времени ЧЧ:ММ границы тоже время. Изменение действует сразу и пишется в журнал со значениями до и после. */
  const W3_PARAMS = [
    ['daypart.morning_end', 'Конец утра (группа «Утро»)', 'время ЧЧ:ММ', '10:00', '14:00'],
    ['daypart.evening_start', 'Начало вечера (группа «Вечер»)', 'время ЧЧ:ММ', '16:00', '20:00'],
    ['circle.min_group', 'Порог «Круга»: меньше — предупреждение «мало участников»', 'человек', 3, 50],
    ['circle.scale_gap_min', 'Расхождение масштаба с открытыми данными, при котором вес снижается', 'диапазонов', 1, 5],
    ['attendance.min_visible', 'Порог «Кто идёт»: имена видны от стольких разрешивших', 'человек', 3, 20],
    ['attendance.avatars_max', 'Аватаров в стопке «Кто идёт»', 'штук', 1, 12],
    ['attendance.introduce_max', 'Людей в блоке «С кем познакомиться»', 'штук', 1, 6],
    ['catalog.rotation_min', 'Шаг вращения равных компаний в каталоге КипяТОЛК', 'минут', 15, 240],
    ['path.items_day_max', 'Пунктов в день, не больше', 'штук', 3, 12],
    ['path.balanced', 'Деловых пунктов в варианте «Баланс»', 'штук', 3, 12],
    ['path.max_business', 'Деловых пунктов в варианте «Максимум бизнеса»', 'штук', 3, 12],
    ['path.leisure_business_max', 'Деловых пунктов в варианте «Отдых и семья»', 'штук', 0, 6],
    ['path.other_ticket_max_share_pct', 'Доля группы «С другим билетом» в списке дня', '%', 0, 40],
    ['path.gap_show_min', 'Показывать промежуток между пунктами от', 'минут', 10, 60],
    ['path.buffer_min', 'Запас между соседними пунктами', 'минут', 0, 30],
    ['path.travel_unknown_min', 'Переезд, если связи между залами нет', 'минут', 0, 60],
    ['path.alternatives_max', 'Вариантов замены пункта, до', 'штук', 3, 5],
    ['path.stand_min', 'Время на стенд', 'минут', 5, 60]
  ];
  const W4_PARAMS = [
    ['meet.reason_max_chars', 'Причина заявки на встречу, знаков не больше', 'знаков', 100, 500],
    ['meet.hold_sec', 'Мягкое удержание окна при открытии заявки', 'секунд', 30, 300],
    ['meet.outbound_pending_max', 'Исходящих ожидающих заявок, не больше', 'штук', 1, 20],
    ['meet.inbound_confirmed_per_day', 'Входящих подтверждённых встреч в день, не больше', 'штук', 1, 10],
    ['meet.same_recipient_per_day', 'Заявок одному адресату в день', 'штук', 1, 3],
    ['meet.after_decline_pause_h', 'Пауза после отказа', 'часов', 0, 72],
    ['meet.coffee.response_min', 'Срок ответа на «Предложить кофе»', 'минут', 5, 30],
    ['meet.noshow.demotion_h', 'Понижение в подсказках после неявки', 'часов', 0, 72],
    ['buyer.meetings_commitment', 'Встреч у приглашённого покупателя', 'встреч', 1, 40],
    ['feed.posts_per_day', 'Записей участника в сутки', 'штук', 1, 10],
    ['feed.tags_max', 'Тегов в записи', 'штук', 1, 5],
    ['feed.diversity.author_run_max', 'Записей подряд от одного автора в потоке', 'штук', 1, 5],
    ['feed.event_visible_min', 'Сколько запись-событие остаётся в потоке после начала', 'минут', 15, 240],
    ['moderation.sla_min', 'Срок ответа модератора на жалобу и проверку записи', 'минут', 5, 60]
  ];
  /* параметры пилотов волны 5 (DEV-05, разделы 10 и 11): показываются на экране P17 «Пилоты» */
  const W5_PARAMS = [
    ['points.day_cap', 'Итоговый предел баллов в сутки', 'баллов', 30, 500],
    ['points.insight_saves_min', 'Сколько людей должны сохранить инсайт, чтобы автор получил баллы', 'человек', 2, 10],
    ['gather.min_confirmed', '«Собрать стол»: подтверждений для брони стола', 'человек', 1, 8],
    ['gather.max_invitees', '«Собрать стол»: приглашённых, не больше', 'человек', 1, 8],
    ['gather.book_before_min', '«Собрать стол»: бронь за столько минут до начала', 'минут', 15, 180]
  ];
  const ALL_PARAMS = W3_PARAMS.concat(W4_PARAMS, W5_PARAMS);
  const w3Row = ([key, label, unit, lo, hi]) => {
    const v = F.logic.params.get(key), def = F.logic.params.DEFAULTS[key], changed = JSON.stringify(v) !== JSON.stringify(def);
    return '<tr><td>' + esc(label) + '<div class="kbc-ref">' + esc(key) + ' · от ' + esc(String(lo)) + ' до ' + esc(String(hi)) + '</div></td><td class="num"><b>' + esc(String(v)) + '</b> <span class="cap">' + esc(unit) + '</span>' +
      (changed ? '<div class="kbc-ref">по умолчанию ' + esc(String(def)) + '</div>' : '') + '</td>' +
      '<td><button class="btn btn-ghost btn-sm" data-act="p5w3-edit" data-arg="' + esc(key) + '">Изменить</button></td></tr>';
  };
  const paramTable = list => '<div class="acc-panel" style="padding:4px 14px;overflow-x:auto"><table class="c-table con-ptbl"><thead><tr><th>Параметр</th><th>Значение</th><th></th></tr></thead><tbody>' +
    list.map(w3Row).join('') + '</tbody></table></div>';
  const w3Block = () => '<div class="sec-title">Параметры правил · волна 3</div>' +
    '<div class="cap" style="margin-bottom:8px">Реестр DEV-05. Значение действует сразу: порядок каталога, пороги «Круга» и «Кто идёт», сборка пути.</div>' + paramTable(W3_PARAMS);
  const w4Block = () => '<div class="sec-title" id="p5-w4">Параметры правил · волна 4</div>' +
    '<div class="cap" style="margin-bottom:8px">Встречи, лента и модерация (RW-ADM-03). Границы из реестра DEV-05; значение вне границ не сохраняется. Действует сразу: лимиты заявок, срок ответа модератора, число записей в сутки.</div>' + paramTable(W4_PARAMS);
  D.action('p5w3-edit', el => {
    const row = ALL_PARAMS.filter(x => x[0] === el.dataset.arg)[0];
    if (!row) { return; }
    const cur = F.logic.params.get(row[0]);
    dialog('Изменить параметр',
      '<div class="con-sheet-lead"><b>' + esc(row[1]) + '</b></div><div class="cap">' + esc(row[0]) + ' · сейчас ' + esc(String(cur)) + ' ' + esc(row[2]) + ' · допустимо от ' + esc(String(row[3])) + ' до ' + esc(String(row[4])) + '</div>' +
      '<div class="field" style="margin-top:10px"><input class="input" id="p5w3-v" type="text" inputmode="' + (typeof cur === 'number' ? 'numeric' : 'text') + '" value="' + esc(String(cur)) + '" aria-label="Новое значение">' +
      '<div class="u4-err" id="p5w3-v-err"></div></div><div class="con-sheet-note">Изменение запишется в журнал со значениями до и после.</div>',
      'Сохранить', 'p5w3-save', row[0]);
  });
  D.action('p5w3-save', el => {
    const key = el.dataset.arg, row = ALL_PARAMS.filter(x => x[0] === key)[0];
    if (!row) { return; }
    const cur = F.logic.params.get(key), raw = val('p5w3-v');
    let next;
    if (typeof cur === 'number') {
      next = Number(raw.replace(',', '.'));
      if (raw === '' || !isFinite(next) || Math.floor(next) !== next) { setErr('p5w3-v', 'Введите целое число от ' + row[3] + ' до ' + row[4]); return; }
      if (next < row[3] || next > row[4]) { setErr('p5w3-v', 'Значение вне границ: от ' + row[3] + ' до ' + row[4]); return; }
    } else {
      if (!/^[0-2][0-9]:[0-5][0-9]$/.test(raw)) { setErr('p5w3-v', 'Введите время в формате ЧЧ:ММ'); return; }
      if (raw < row[3] || raw > row[4]) { setErr('p5w3-v', 'Время вне границ: от ' + row[3] + ' до ' + row[4]); return; }
      next = raw;
    }
    F.logic.params.set(key, next);
    audit('Администратор', 'Параметр «' + row[1] + '»', key, String(cur), String(next));
    D.closeSheet();
    rerender();
    D.toast('Параметр сохранён: ' + next);
  });

  /* ---------- P5: демо-часы (W4-A) ----------
     Сдвиг «сейчас» для проверки сроков: заявки на встречу истекают по таблице meet.response.*,
     «Свободен сейчас» гаснет по времени, записи ленты устаревают. Пишет FIX.NOW и PATH_NOW,
     затем прогоняет FIX.S4.tick — истечения применяются сразу. «Вернуть» — к началу демо (27.02 11:10). */
  function clockNow() { return F.NOW ? F.NOW.day + ' ' + F.NOW.time : ''; }
  function clockDateLong(day) {
    var dl = F.PPL && F.PPL.dayLong ? F.PPL.dayLong(day) : day;
    return /\.03$/.test(day) ? dl.replace('февраля', 'марта') : dl;
  }
  function shiftClock(min) {
    const T = F.logic && F.logic.time;
    if (!T || !F.NOW) { return false; }
    const a = T.abs(F.NOW.day, F.NOW.time) + min;
    if (a < T.abs('25.02', '00:00') || a >= T.abs('02.03', '00:00')) { return false; }
    const p = T.parse(a);
    F.NOW.day = p.day; F.NOW.time = p.time; F.NOW.dateLong = clockDateLong(p.day);
    if (F.PATH_NOW) { F.PATH_NOW.day = p.day; F.PATH_NOW.time = p.time; }
    return true;
  }
  const clockBlock = () => '<div class="sec-title">Демо-часы</div>' +
    '<div class="acc-panel"><div class="cap" style="margin-bottom:8px">Сдвиг «сейчас» для проверки сроков: заявки на встречу истекают по таблице meet.response.*, «Свободен сейчас» гаснет по времени, записи ленты устаревают. Часы меняют FIX.NOW и PATH_NOW, затем прогоняется FIX.S4.tick.</div>' +
    '<div class="cap" style="margin-bottom:8px">Сейчас: <b>' + esc(clockNow()) + '</b></div>' +
    '<div style="display:flex;gap:8px;flex-wrap:wrap">' +
    '<button class="btn btn-secondary btn-sm" data-act="p5-clock" data-arg="15">+15 минут</button>' +
    '<button class="btn btn-secondary btn-sm" data-act="p5-clock" data-arg="60">+1 час</button>' +
    '<button class="btn btn-secondary btn-sm" data-act="p5-clock" data-arg="1440">+1 день</button>' +
    '<button class="btn btn-ghost btn-sm" data-act="p5-clock" data-arg="reset">Вернуть</button></div></div>';
  D.action('p5-clock', el => {
    const a = el.dataset.arg;
    if (a === 'reset') {
      if (F.NOW) { F.NOW.day = '27.02'; F.NOW.time = '11:10'; F.NOW.dateLong = clockDateLong('27.02'); }
      if (F.PATH_NOW) { F.PATH_NOW.day = '27.02'; F.PATH_NOW.time = '11:10'; }
    } else if (!shiftClock(parseInt(a, 10))) {
      D.toast('Демо-часы: выход за пределы фестиваля (25.02–01.03)');
      return;
    }
    try { F.S4 && F.S4.tick(); } catch (e) {}
    audit('Администратор', 'Демо-часы сдвинуты', a === 'reset' ? 'сброс к началу демо' : '+' + a + ' мин', '', clockNow());
    rerender();
    D.toast('Демо-часы: ' + clockNow());
  });


  /* ---------- P14 · База знаний помощника «i» (RW-ADM-05, C2.17) ---------- */
  const KIND_NAME = { tz: 'ТЗ', decision: 'Решение', data: 'Данные', param: 'Параметр', map: 'Карта' };
  const kbHasSource = a => !!(a && a.source && a.source.ref && /^[0-9][0-9][.][0-9][0-9][.][0-9]{4}$/.test(a.verified || ''));
  const kbPublished = a => kbHasSource(a) && (F.KB_PUBLISHED || {})[a.id] !== false;
  D.register('P14', {
    tab: null,
    meta: {
      title: 'P14 · База знаний',
      role: 'Команда организатора',
      fr: ['RW-ADM-05', 'RW-ASSIST-01'],
      ac: [],
      what: [
        'Статьи помощника «i»: группа, вопрос, источник, дата проверки, переключатель публикации. Без источника и даты проверки статью опубликовать нельзя.',
        'Вопросы без ответа: что спросили участники, сколько раз, передан ли вопрос службе заботы; кнопка «Отметить обработанным».'
      ],
      rules: [
        'Ответ собирается из данных и параметров демо на момент вопроса; числа и часы в тексте вручную не пишутся.',
        'Вместимость залов, баллы, рейтинг, мерч и «Собрать стол» в ответах не упоминаются, пока флаги выключены (экран P15).',
        'Выключенная статья перестаёт отвечать; вопрос участника по ней попадает в «Вопросы без ответа».'
      ],
      depends: ['RW-ADM-05', 'D-49', 'D-77']
    },
    html() {
      const arts = (F.KB && F.KB.ARTICLES) || [];
      const groups = {};
      ((F.KB && F.KB.GROUPS) || []).forEach(g => { groups[g.id] = g.name; });
      const rows = arts.map(a => {
        const ok = kbHasSource(a), on = kbPublished(a);
        return '<tr class="' + (on ? '' : 'kbc-off') + '"><td class="kbc-grp">' + esc(groups[a.group] || a.group) + '</td>' +
          '<td class="kbc-q">' + esc(a.q) + '</td>' +
          '<td><div>' + esc(KIND_NAME[a.source && a.source.kind] || '') + '</div><div class="kbc-ref">' + esc((a.source && a.source.ref) || 'источник не указан') + '</div></td>' +
          '<td>' + esc(a.verified || '—') + '</td>' +
          '<td>' + sw('p14-pub', a.id, on, 'Публикация: ' + a.q, ok ? '' : ' disabled aria-disabled="true"') + '</td></tr>';
      }).join('');
      const un = (F.KB_UNANSWERED || []).slice().sort((x, y) => (x.handled ? 1 : 0) - (y.handled ? 1 : 0) || (y.count || 0) - (x.count || 0));
      const unRows = un.map(r =>
        '<tr class="' + (r.handled ? 'kbc-off' : '') + '"><td class="kbc-q">' + esc(r.text) + '</td><td class="num">' + (r.count || 1) + '</td>' +
        '<td>' + esc(r.at || '') + '</td><td>' + (r.forwarded ? 'да' : 'нет') + '</td>' +
        '<td>' + (r.handled ? '<span class="con-unset">обработан</span>'
          : '<button class="btn btn-ghost btn-sm" data-act="p14-done" data-arg="' + esc(r.id) + '">Отметить обработанным</button>') + '</td></tr>').join('');
      const pubN = arts.filter(kbPublished).length, openN = un.filter(r => !r.handled).length;
      const main =
        '<div class="sec-title" style="margin-top:0">Статьи · ' + arts.length + '</div>' +
        '<div class="acc-panel" style="padding:4px 14px;overflow-x:auto"><table class="c-table kbc-tbl"><thead><tr>' +
        '<th>Группа</th><th>Вопрос</th><th>Источник</th><th>Проверено</th><th>Публикация</th></tr></thead><tbody>' + rows + '</tbody></table></div>' +
        '<div class="sec-title">Вопросы без ответа · ' + un.length + '</div>' +
        (un.length ? '<div class="acc-panel" style="padding:4px 14px;overflow-x:auto"><table class="c-table kbc-tbl"><thead><tr>' +
          '<th>Вопрос</th><th class="num">Повторов</th><th>Когда</th><th>Передан службе заботы</th><th></th></tr></thead><tbody>' + unRows + '</tbody></table></div>'
          : '<div class="cap">Пока таких вопросов нет. Они появляются, когда помощник не нашёл ответ и участник задал вопрос.</div>');
      const right =
        '<div class="sec-title" style="margin-top:0">Состояние</div>' +
        '<div class="stat-tile"><span class="num">' + pubN + ' из ' + arts.length + '</span><span class="cap">статей опубликовано</span></div>' +
        '<div class="stat-tile"><span class="num">' + openN + '</span><span class="cap">вопросов ждут обработки</span></div>' +
        '<div class="sec-title">Проверено</div><div class="cap">' + esc((F.KB && F.KB.VERIFIED) || '—') + '</div>';
      return consoleShell('P14', 'База знаний', 'ответы помощника «i» и вопросы без ответа', main, right);
    }
  });
  D.action('p14-pub', el => {
    const a = ((F.KB && F.KB.ARTICLES) || []).find(x => x.id === el.dataset.arg);
    if (!a || !kbHasSource(a)) { D.toast('Без источника и даты проверки статью опубликовать нельзя'); return; }
    if (!F.KB_PUBLISHED) { F.KB_PUBLISHED = {}; }
    const was = kbPublished(a);
    if (was) { F.KB_PUBLISHED[a.id] = false; } else { delete F.KB_PUBLISHED[a.id]; }
    audit('Администратор', 'Публикация статьи помощника', a.q, was ? 'опубликована' : 'снята', was ? 'снята' : 'опубликована');
    rerender();
    D.toast(was ? 'Статья снята с публикации' : 'Статья опубликована');
  });
  D.action('p14-done', el => {
    const r = F.logic.kb.unanswered.handle(F.KB_UNANSWERED || [], el.dataset.arg);
    if (!r) { return; }
    audit('Администратор', 'Вопрос без ответа обработан', r.text, '', 'обработан');
    rerender();
    D.toast('Вопрос отмечен обработанным');
  });

  /* ---------- P15 · Флаги функций (C3.19) ---------- */
  const FLAG_INFO = {
    dating_field: ['Личные знакомства', 'Поле «Личные знакомства» в профиле (A8P) и в кабинете (L7), взаимная видимость и отдельное согласие. Выключено: функция ждёт юридической проверки (волна 3).'],
    points_pilot: ['Баллы (пилот)', 'Пилот поощрений за активность и ответы помощника про баллы. Выключено: пилот включают после основных волн (D-32).'],
    gather_table: ['Собрать стол', 'Групповая бронь стола на несколько участников. Выключено до волны 5 (D-34).'],
    tabs_v4: ['Новый порядок вкладок', 'Мой путь, Программа, Лента, Участники, КипяТОЛК (D-69). Выключенный флаг возвращает прежний порядок: КипяТОЛК третьей.']
  };
  D.register('P15', {
    tab: null,
    meta: {
      title: 'P15 · Флаги функций',
      role: 'Команда организатора',
      fr: ['RW-ADM-06'],
      ac: [],
      what: [
        'Четыре флага функций: «Личные знакомства», «Баллы (пилот)», «Собрать стол», «Новый порядок вкладок». Состояние хранится в FIX.FLAGS, переключается здесь и сохраняется между сессиями.',
        'Каждое переключение — через подтверждение и запись в журнал со значениями до и после.'
      ],
      rules: [
        'Выключенный флаг не показывает интерфейс функции участникам и не попадает в ответы помощника.',
        '«Личные знакомства» выключено по умолчанию до заключения юриста; включённое поле показывается в A8P и L7 и требует отдельного согласия (журнал согласий).'
      ],
      depends: ['D-32', 'D-34', 'D-69', 'RW-ADM-06']
    },
    html() {
      const FL = F.logic.flags;
      const rows = Object.keys(FLAG_INFO).map(k => {
        const on = FL.get(k);
        return '<div class="kbc-flag"><div class="grow"><div class="kbc-flag-t">' + esc(FLAG_INFO[k][0]) + ' · <span class="cap">' + (on ? 'включено' : 'выключено') + '</span></div>' +
          '<div class="kbc-flag-s">' + esc(FLAG_INFO[k][1]) + '</div></div>' + sw('p15-flag', k, on, FLAG_INFO[k][0]) + '</div>';
      }).join('');
      const main = '<div class="acc-panel" style="padding:4px 14px">' + rows + '</div>';
      const right = '<div class="sec-title" style="margin-top:0">Как работают флаги</div>' +
        '<div class="cap">Флаг включает или выключает функцию целиком. По умолчанию включён только новый порядок вкладок; остальные функции ждут решения заказчика и юриста.</div>';
      return consoleShell('P15', 'Флаги функций', 'включение функций без выпуска новой версии', main, right);
    }
  });
  D.action('p15-flag', el => {
    const k = el.dataset.arg, info = FLAG_INFO[k];
    if (!info) { return; }
    const on = F.logic.flags.get(k);
    dialog(on ? 'Выключить функцию?' : 'Включить функцию?',
      '<div class="con-sheet-lead"><b>' + esc(info[0]) + '</b></div><div class="cap" style="font-size:13.5px;line-height:1.5;color:var(--ink)">' + esc(info[1]) + '</div>' +
      '<div class="con-sheet-note">Изменение запишется в журнал со значениями до и после.</div>',
      on ? 'Выключить' : 'Включить', 'p15-flag-ok', k);
  });
  D.action('p15-flag-ok', el => {
    const k = el.dataset.arg, info = FLAG_INFO[k];
    if (!info) { return; }
    const was = F.logic.flags.get(k);
    F.logic.flags.set(k, !was);
    if (F.GATHER) { try { F.GATHER.sync(); } catch (e) { /* пункты столов в пути подстраиваются под флаг; сбой не должен ломать переключение */ } }
    audit('Администратор', 'Флаг функции «' + info[0] + '»', '', was ? 'включено' : 'выключено', was ? 'выключено' : 'включено');
    D.closeSheet();
    rerender();
    D.toast(info[0] + ': ' + (was ? 'выключено' : 'включено'));
  });
  /* ================= W4-C: метрики, события, кодекс и согласия (RW-ADM-03, 06, 07) ================= */

  /* ---------- метрики по DEV-07: буфер событий FIX.S4.track, состояния встреч и ленты, стартовые данные демо ---------- */
  /* Каждая плитка: значение, ориентир и порог тревоги из таблицы MET DEV-07; источник — «события и состояния демо» или «стартовые данные демо».
     Числа когорты фестиваля (воронка, подтверждённые дни, установки на экран «Домой») — стартовые данные, остальное считается из состояния. */
  const BASE_COHORT = { dayConfirmedPct: 68, installs: 912, phoneLogins: 1620, codexV10: 1412, consents: { pd: 1620, profile: 1470, scan: 1233, notify: 1388, club: 346 } };
  function metrics4() {
    const S4 = F.S4, L = F.logic, now = L.time.now();
    const fn = L.meet.funnel(S4.meet), ms = L.moderation.stats(S4.feed, now), OF = F.ONB_FUNNEL;
    const active = F.PEOPLE.length + 1;
    const pct = (a, b) => (b ? Math.round(a / b * 1000) / 10 : null);
    const ru = v => (v === null || v === undefined ? '—' : String(v).replace('.', ','));
    const evs = name => L.track.list(S4.track, { name: name });
    const rows = [];
    const add = (id, name, value, text, target, status, src) => rows.push({ id: id, name: name, value: value, text: text, target: target, status: status, src: src });
    const by = (v, okF, badF) => (v === null ? 'none' : (okF(v) ? 'ok' : (badF(v) ? 'bad' : 'warn')));
    const dayStart = Math.floor(now / 1440) * 1440;

    const m1 = pct(OF.steps[OF.steps.length - 1].v, OF.steps[0].v);
    add('MET-01', 'От входа до принятого пути', m1, ru(m1) + '%', 'ориентир 60%, тревога ниже 45%', by(m1, v => v >= 60, v => v < 45), 'стартовые данные демо');
    add('MET-04', 'Подтверждённые дни к 26.02', BASE_COHORT.dayConfirmedPct, BASE_COHORT.dayConfirmedPct + '%', 'ориентир 70%, тревога ниже 55%',
      by(BASE_COHORT.dayConfirmedPct, v => v >= 70, v => v < 55), 'стартовые данные демо');
    const answered = fn.accepted + fn.declined + fn.expired, m6 = pct(fn.accepted, answered);
    add('MET-06', 'Принятые заявки на встречи', m6, ru(m6) + '%', 'ориентир не меньше 50%, тревога ниже 40%', by(m6, v => v >= 50, v => v < 40), 'состояние встреч демо');
    const m7 = fn.medianResponseMin;
    add('MET-07', 'Медиана времени ответа на заявку', m7, m7 === null ? '—' : m7 + ' мин', 'ориентир не больше 30 минут, тревога выше 45', by(m7, v => v <= 30, v => v > 45), 'состояние встреч демо');
    const m8 = Math.round(fn.held / active * 100) / 100;
    add('MET-08', 'Встреч на участника', m8, ru(m8), 'ориентир не меньше 3 к концу фестиваля', 'none', 'состояние встреч демо');
    /* доля «Полезно» считается среди встреч, по которым уже есть итог хотя бы от одного участника (MET-09) */
    const withOut = S4.meet.meetings.filter(m => Object.keys(m.outcomes || {}).length > 0);
    const usefulN = withOut.filter(m => Object.keys(m.outcomes).some(k => m.outcomes[k] && m.outcomes[k].verdict === 'useful')).length;
    const m9 = pct(usefulN, withOut.length);
    add('MET-09', 'Встречи с итогом «Полезно»', m9, ru(m9) + (m9 === null ? '' : '%'), 'ориентир не меньше 70%, тревога ниже 55%', by(m9, v => v >= 70, v => v < 55), 'состояние встреч демо: итогов ' + withOut.length);
    const todayPosts = S4.feed.posts.filter(p => p.authorKind === 'participant' && p.state === 'published' && typeof p.createdAt === 'number' && p.createdAt >= dayStart).length;
    const m12 = Math.round(todayPosts / active * 1000) / 10;
    add('MET-12', 'Записей ленты на 100 человек в день', m12, ru(m12), 'ориентир не меньше 5, тревога ниже 3', by(m12, v => v >= 5, v => v < 3), 'состояние ленты демо');
    const views = evs('feed_post_viewed').length;
    const flags = evs('feed_post_action').filter(e => e.props && (e.props.action === 'report' || e.props.action === 'hide')).length;
    const m13 = views ? Math.round(flags / views * 1000) / 10 : null;
    add('MET-13', 'Жалобы и скрытия на 100 показов', m13, ru(m13), 'ориентир не больше 1, тревога выше 2', by(m13, v => v <= 1, v => v > 2), 'события этого сеанса: показов ' + views);
    const m14 = pct(BASE_COHORT.installs, BASE_COHORT.phoneLogins);
    add('MET-14', 'Установки на экран «Домой» среди входивших с телефона', m14, ru(m14) + '%', 'ориентир не меньше 50%, тревога ниже 35%', by(m14, v => v >= 50, v => v < 35), 'стартовые данные демо');
    const m19 = ms.decided ? pct(ms.slaMet, ms.decided) : null;
    add('MET-19', 'Решения модератора в срок', m19, (m19 === null ? '—' : ru(m19) + '%') + ' · просрочено ' + ms.overdue,
      'срок ' + L.params.get('moderation.sla_min') + ' минут; любая просрочка подсвечивается', ms.overdue ? 'bad' : (m19 === null ? 'none' : 'ok'), 'очередь модерации демо');
    return rows;
  }
  F.metrics4 = metrics4;
  const STATUS_LBL = { ok: 'в норме', warn: 'ниже ориентира', bad: 'тревога', none: 'без порога' };
  function metricsPanel() {
    const rows = metrics4();
    return '<div class="sec-title" id="p4-met" style="margin-top:16px">Метрики (DEV-07)</div>' +
      '<div class="cap" style="margin-bottom:8px">Считаются по событиям этого сеанса, состояниям встреч, ленты и модерации и по стартовым данным демо; ориентиры и пороги — таблица MET в DEV-07.</div>' +
      '<div class="met-grid">' + rows.map(r =>
        '<div class="met-tile met-' + r.status + '" data-met="' + r.id + '"><div class="met-id">' + r.id + ' · ' + STATUS_LBL[r.status] + '</div>' +
        '<div class="met-val">' + esc(r.text) + '</div><div class="met-name">' + esc(r.name) + '</div>' +
        '<div class="cap">' + esc(r.target) + '</div><div class="cap met-src">' + esc(r.src) + '</div></div>').join('') + '</div>';
  }

  /* ---------- кодекс и согласия: версии, принявшие, повторное принятие (RW-ADM-07) ---------- */
  function codexBlock() {
    const cx = F.CODEX_V4 || { version: '1.0', date: '', pending: null }, me = F.ME.codeAccepted || {};
    const cur = cx.version, pend = cx.pending;
    const acc10 = BASE_COHORT.codexV10 + (me.version === '1.0' ? 1 : 0);
    const accNew = pend ? (me.version === pend ? 1 : 0) : 0;
    const total = BASE_COHORT.phoneLogins;
    const vrows = [['' + cur, cx.date || '—', pend ? 'принята, ждёт новую версию' : 'действует', acc10, pend ? 'нужно повторное принятие: ' + (acc10 - accNew) : 'повторное принятие не нужно']];
    if (pend) vrows.push([pend, 'демо', 'ожидает принятия', accNew, 'приняли ' + accNew + ' из ' + acc10]);
    const vt = '<div class="acc-panel" style="padding:4px 14px;overflow-x:auto"><table class="c-table con-ptbl" id="p5-codex-tbl"><thead><tr><th>Версия</th><th>Дата</th><th>Состояние</th><th class="num">Приняли</th><th>Повторное принятие</th></tr></thead><tbody>' +
      vrows.map(r => '<tr><td><b>' + esc(r[0]) + '</b></td><td>' + esc(r[1]) + '</td><td>' + esc(r[2]) + '</td><td class="num">' + fmt(r[3]) + ' из ' + fmt(total) + '</td><td class="cap">' + esc(r[4]) + '</td></tr>').join('') +
      '</tbody></table></div>';
    const crows = (F.CONSENTS || []).map(c => '<tr><td>' + esc(c.title) + '</td><td class="cap">' + esc(c.ver || 'версия не названа') + '</td><td class="num">' + fmt(BASE_COHORT.consents[c.id] || 0) + ' из ' + fmt(total) + '</td></tr>').join('');
    const ct = '<div class="acc-panel" style="padding:4px 14px;overflow-x:auto"><table class="c-table con-ptbl"><thead><tr><th>Согласие</th><th>Редакция документа</th><th class="num">Дали согласие</th></tr></thead><tbody>' + crows + '</tbody></table></div>';
    const who = F.PEOPLE.slice(0, 6).map((p, i) => '<tr><td>' + esc(p.name) + '</td><td>' + esc(cur) + '</td><td class="cap">' + (12 + i) + '.02.2027</td></tr>').join('') +
      '<tr><td>' + esc(F.ME.name) + ' (демо-участник)</td><td>' + esc(me.version || '—') + '</td><td class="cap">' + esc(me.at || '—') + '</td></tr>';
    const wt = '<div class="acc-panel" style="padding:4px 14px;overflow-x:auto"><div class="cap" style="margin:8px 0 4px">Принявшие по версиям: первые записи списка (демо-данные), полный список выгружается по запросу</div><table class="c-table con-ptbl"><thead><tr><th>Участник</th><th>Версия</th><th>Принята</th></tr></thead><tbody>' + who + '</tbody></table></div>';
    return '<div class="sec-title" id="p5-codex">Кодекс и согласия</div>' +
      '<div class="cap" style="margin-bottom:8px">Версии кодекса участника, число принявших и повторное принятие при выходе новой версии (RW-ADM-07, RW-LEG-01). Переключатель новой версии — в блоке «Флаги функций» ниже.</div>' +
      vt + '<div style="margin:10px 0 6px;display:flex;gap:8px;flex-wrap:wrap"><button class="btn btn-secondary btn-sm" data-act="p5-codexreq">' +
      (pend ? 'Отменить повторное принятие' : 'Запросить повторное принятие') + '</button></div>' + ct + wt;
  }

  /* ---------- P16 События (демо): буфер аналитики, счётчики, сверка масштаба «Круга», оповещения модератору ---------- */
  const evTime = ts => F.logic.time.parse(ts).day + ' ' + F.logic.time.parse(ts).time;
  const evProps = p => Object.keys(p || {}).map(k => k + '=' + (Array.isArray(p[k]) ? p[k].join(',') : p[k])).join(' · ');
  D.register('P16', {
    tab: null,
    meta: {
      title: 'P16 · События (демо)',
      role: 'Команда организатора, инженер данных',
      fr: ['RW-ADM-06', 'RW-CIRC-04', 'RW-PROF-09', 'RW-FEED-08'],
      ac: ['AC-ADM-06'],
      what: [
        'Буфер событий аналитики FIX.S4.track: последние события с кодами свойств, счётчики по именам, размер буфера, вытеснено и отклонено (неизвестное имя, персональные данные).',
        'Сверка масштаба в «Круге»: у кого включён показ масштаба, на сколько диапазонов расходится заявленное с открытыми данными по ИНН и какой вес записи в фильтре; диапазоны и оценки не показываются.',
        'Оповещения дежурному модератору о просроченных элементах очереди (по одному на элемент).'
      ],
      rules: [
        'В событиях нет имён, телефонов, почты и текстов (DEV-07, A2, A7); неизвестное имя события отклоняется и считается.',
        'Диапазон выручки видит только сам участник: консоль получает размер расхождения и вес записи в «Круге» (D-47, D-76).',
        'Вес записи со сверкой «два диапазона и больше» снижается вдвое (circle.scale_gap_min), плашек «проверено» нет (D-39).'
      ],
      depends: ['D-39', 'D-47', 'D-76', 'RW-ADM-06']
    },
    html() {
      try { F.S4.tick(); } catch (e) { /* пересчёт сроков — лучшее усилие */ }
      const S4 = F.S4, L = F.logic, st = L.track.stats(S4.track), counts = L.track.counts(S4.track);
      const names = Object.keys(counts).sort((a, b) => counts[b] - counts[a] || (a < b ? -1 : 1));
      const recent = L.track.list(S4.track, { limit: 25 }).reverse();
      const tiles = '<div class="stat-tiles four" style="margin-bottom:14px">' +
        '<div class="stat-tile"><span class="num">' + st.size + '</span><span class="lbl">событий в буфере из ' + st.max + '</span></div>' +
        '<div class="stat-tile"><span class="num">' + st.total + '</span><span class="lbl">принято за сеанс</span></div>' +
        '<div class="stat-tile"><span class="num">' + st.evicted + '</span><span class="lbl">вытеснено из буфера</span></div>' +
        '<div class="stat-tile"><span class="num">' + (st.rejected.unknown_event + st.rejected.pii_found) + '</span><span class="lbl">отклонено: имя или данные</span></div></div>';
      const cnt = '<div class="acc-panel" style="padding:4px 14px;overflow-x:auto"><table class="c-table con-evtbl" id="p16-counts"><thead><tr><th>Событие</th><th>Код</th><th class="num">Сколько</th></tr></thead><tbody>' +
        (names.length ? names.slice(0, 16).map(n => '<tr><td>' + esc(n) + '</td><td class="cap">AE-' + esc(String((L.track.AE[n] || {}).id || '').replace(/^AE-/, '')) + '</td><td class="num">' + counts[n] + '</td></tr>').join('')
          : '<tr><td colspan="3" class="cap">Событий пока нет: откройте ленту, заявку на встречу или оставьте жалобу.</td></tr>') + '</tbody></table></div>';
      const rec = '<div class="acc-panel" style="padding:4px 14px;overflow-x:auto"><table class="c-table con-evtbl" id="p16-recent"><thead><tr><th>Время</th><th>Событие</th><th>Свойства</th></tr></thead><tbody>' +
        (recent.length ? recent.map(e => '<tr><td class="cap">' + esc(evTime(e.ts)) + '</td><td>' + esc(e.name) + '</td><td class="cap">' + esc(evProps(e.props) || '—') + '</td></tr>').join('')
          : '<tr><td colspan="3" class="cap">Буфер пуст.</td></tr>') + '</tbody></table></div>';
      /* сверка масштаба: только участники с включённым показом и оценкой открытых данных; диапазон и оценка не выводятся */
      const min = L.params.get('circle.scale_gap_min');
      const circ = F.PEOPLE.map(p => ({ p: p, prof: L.profileOf(p.id) })).filter(x => x.prof && x.prof.showScale && x.prof.scaleGap !== undefined);
      const me = L.profileOf('me');
      const crow = x => '<tr><td>' + esc(x.p.name) + '</td><td class="num">' + x.prof.scaleGap + '</td><td>' + (x.prof.scaleGap >= min ? '×0,5 · ниже в списке «Круга»' : '×1') + '</td></tr>';
      const meRow = me && me.scaleGap !== undefined ? '<tr><td>' + esc(F.ME.name) + ' (демо-участник)</td><td class="num">' + me.scaleGap + '</td><td>' + (me.scaleGap >= min ? 'подсказка «Уточните масштаб»' : '×1') + '</td></tr>' : '';
      const low = circ.filter(x => x.prof.scaleGap >= min).length + (me && me.scaleGap >= min ? 1 : 0);
      const cir = '<div class="acc-panel" style="padding:4px 14px;overflow-x:auto"><div class="cap" style="margin:8px 0 4px">Порог расхождения: ' + min + ' ' + D.plural(min, ['диапазон', 'диапазона', 'диапазонов']) +
        ' · вес снижен у ' + low + ' из ' + (circ.length + (meRow ? 1 : 0)) + ' сверенных. Диапазоны и оценки не показываются.</div>' +
        '<table class="c-table con-evtbl" id="p16-circle"><thead><tr><th>Участник</th><th class="num">Расхождение, диапазонов</th><th>Вес в «Круге»</th></tr></thead><tbody>' + meRow + circ.map(crow).join('') + '</tbody></table></div>';
      const al = (S4.alerts || []);
      const alt = '<div class="acc-panel" style="padding:8px 14px"><div class="cap">' + (al.length ? 'Оповещений дежурному о просрочке: ' + al.length + '. ' +
        al.slice(-5).reverse().map(a => esc(a.itemId) + ' (просрочено на ' + a.overdueMin + ' мин)').join('; ') + '.' : 'Просроченных элементов очереди с оповещением нет.') + '</div></div>';
      const main = tiles + '<div class="sec-title" style="margin-top:0">Счётчики по именам событий</div>' + cnt +
        '<div class="sec-title">Последние события</div>' + rec +
        '<div class="sec-title" id="p16-circ">Сверка масштаба в «Круге» (RW-PROF-09)</div>' + cir +
        '<div class="sec-title">Оповещения модератору</div>' + alt;
      const right = '<div class="sec-title" style="margin-top:0">Что здесь</div>' +
        '<div class="cap">Буфер аналитики живёт в памяти демо и не уходит за пределы страницы: внешних запросов нет (A9). Имена событий — словарь DEV-07 (62 события), свойства — коды.</div>' +
        '<div class="banner" style="margin-top:12px">' + icon('lock') + '<div class="cap">В событиях нет имён, телефонов, почты и текстов; найденные персональные данные удаляют событие целиком.</div></div>';
      return consoleShell('P16', 'События (демо)', 'буфер аналитики, сверка масштаба, оповещения', main, right);
    }
  });
  /* ================= W5: консоль «Пилоты» (баллы и «Собрать стол») ================= */
  /* P17 видна всегда: параметры, журнал начислений, лог защиты от накруток, рейтинг, заглушка про правила стимулирующего мероприятия (RW-PTS-04).
     Флаги переключаются здесь и на P15; при выключенном флаге интерфейс участника функции не показывает. */
  const GUARD_REASON = {
    repeat_pair: 'Повторная встреча пары в тот же день', self: 'Отклик самому себе', same_device: 'Тот же аккаунт или устройство',
    duplicate_object: 'Повторная отметка на тот же объект', not_both_useful: 'Не оба участника отметили «Полезно»',
    not_enough_savers: 'Инсайт сохранили меньше нужного числа людей', kind_cap: 'Предел вида начислений за сутки',
    day_cap: 'Общий предел начислений за сутки', capped: 'Предел начислений', forbidden: 'Функция выключена флагом', validation_failed: 'Не хватает данных события'
  };
  const RULE_KINDS = ['meeting_useful', 'request_helped', 'session_rated', 'qr_checkin', 'insight_saved'];
  const ptsName = id => (F.POINTS ? F.POINTS.nameOf(id) : id);
  const ptsKind = k => { const r = F.logic.points.describe().rows.filter(x => x.kind === k)[0]; return r ? r.title : (k === 'redeem' ? 'Получение мерча' : k); };
  const ptsWhen = at => { const p = F.logic.time.parse(at); return p.day + ' ' + p.time; };
  const pilotFlag = (flag, label) => {
    const on = F.logic.flags.get(flag);
    return '<div class="toggle-row"><div><div class="tr-title" style="font-weight:500;font-size:14px">' + esc(label) + '</div><div class="cap">' + (on ? 'включено: функция видна участникам' : 'выключено: участники функцию не видят') + '</div></div>' +
      sw('p15-flag', flag, on, label) + '</div>';
  };
  function pointsBlock() {
    const on = F.logic.flags.get('points_pilot'), led = F.S4.ledger, all = led.entries.slice().sort((a, b) => (b.at - a.at) || (b.seq - a.seq)).slice(0, 14);
    const info = F.logic.points.describe();
    const rules = '<div class="acc-panel" style="padding:4px 14px;overflow-x:auto"><table class="c-table con-ptbl" id="p17-rules"><thead><tr><th>Вид начисления</th><th class="num">Баллов</th><th class="num">Предел в сутки</th><th></th></tr></thead><tbody>' +
      info.rows.map(r => '<tr><td>' + esc(r.title) + '<div class="kbc-ref">points.rules.' + esc(r.kind) + '</div></td><td class="num"><b>' + r.pts + '</b></td><td class="num"><b>' + r.cap + '</b></td>' +
        '<td><button class="btn btn-ghost btn-sm" data-act="p17-rule-edit" data-arg="' + esc(r.kind) + '">Изменить</button></td></tr>').join('') + '</tbody></table></div>';
    const ledger = '<div class="acc-panel" style="padding:4px 14px;overflow-x:auto"><table class="c-table con-evtbl" id="p17-ledger"><thead><tr><th>Время</th><th>Участник</th><th>Событие</th><th class="num">Баллы</th><th>Источник</th></tr></thead><tbody>' +
      (all.length ? all.map(e => '<tr><td class="cap">' + esc(ptsWhen(e.at)) + '</td><td>' + esc(ptsName(e.personId)) + '</td><td>' + esc(ptsKind(e.kind)) + '</td><td class="num">' + (e.delta > 0 ? '+' : '') + e.delta + '</td><td class="cap">' + esc(e.source || '') + '</td></tr>').join('')
        : '<tr><td colspan="5" class="cap">Журнал пуст' + (on ? '.' : ': флаг выключен, начислений нет.') + '</td></tr>') + '</tbody></table></div>';
    const log = F.POINTS ? F.POINTS.log() : [];
    const guard = '<div class="acc-panel" style="padding:4px 14px;overflow-x:auto"><table class="c-table con-evtbl" id="p17-guard"><thead><tr><th>Время</th><th>Участник</th><th>Событие</th><th>Причина отказа</th></tr></thead><tbody>' +
      (log.length ? log.slice(0, 12).map(x => '<tr><td class="cap">' + esc(ptsWhen(x.at)) + '</td><td>' + esc(ptsName(x.personId)) + '</td><td>' + esc(ptsKind(x.kind)) + '</td><td>' + esc(GUARD_REASON[x.reason] || x.reason) + '</td></tr>').join('')
        : '<tr><td colspan="4" class="cap">Срабатываний защиты пока нет.</td></tr>') + '</tbody></table></div>';
    const board = F.POINTS ? F.POINTS.board(10) : [];
    const excl = F.POINTS ? F.POINTS.EXCLUDED.filter(id => led.entries.some(e => e.personId === id)).length : 0;
    const rate = '<div class="acc-panel" style="padding:4px 14px;overflow-x:auto"><table class="c-table con-evtbl" id="p17-board"><thead><tr><th>Место</th><th>Участник</th><th class="num">Баллы</th></tr></thead><tbody>' +
      (board.length ? board.map(r => '<tr><td>' + r.rank + '</td><td>' + esc(ptsName(r.personId)) + '</td><td class="num">' + r.pts + '</td></tr>').join('') : '<tr><td colspan="3" class="cap">Рейтинг пуст: нет согласившихся с начислениями.</td></tr>') + '</tbody></table>' +
      '<div class="cap" style="margin:8px 0">В рейтинг входят только согласившиеся; исключены дети и команда организатора (в журнале у исключённых есть начисления: ' + excl + ').</div></div>';
    return pilotFlag('points_pilot', 'Баллы и рейтинг активности') +
      '<div class="sec-title">Параметры баллов</div>' + paramTable(W5_PARAMS.filter(p => p[0].indexOf('points.') === 0)) +
      '<div class="sec-title">Баллы и пределы по видам</div>' + rules +
      '<div class="sec-title">Журнал начислений</div>' + ledger +
      '<div class="sec-title">Защита от накруток</div>' + guard +
      '<div class="sec-title">Рейтинг активности</div>' + rate +
      '<div class="banner" style="margin-top:12px">' + icon('info') + '<div><div class="b-title">Правила стимулирующего мероприятия</div><div class="cap">На утверждении юриста. Призы по итогам рейтинга выдаются только по утверждённым правилам (RW-PTS-04); до утверждения участникам обещаний нет.</div></div></div>';
  }
  /* «Собрать стол» (W5-B): блок подключается функцией gatherBlock, если она определена ниже в файле */
  D.register('P17', {
    tab: null,
    meta: {
      title: 'P17 · Пилоты',
      role: 'Команда организатора',
      fr: ['RW-PTS-01', 'RW-PTS-02', 'RW-PTS-04', 'RW-MEET-13', 'RW-ADM-03'],
      ac: ['AC-PTS-01', 'AC-MEET-13'],
      what: [
        'Баллы: флаг, параметры (суточный предел, порог сохранений инсайта), баллы и пределы по видам начислений, журнал начислений, лог защиты от накруток, рейтинг активности.',
        '«Собрать стол»: флаг, параметры (минимум подтверждений, число приглашённых, бронь за N минут до начала), список столов и их состояния.',
        'Заглушка про правила стимулирующего мероприятия: на утверждении юриста.'
      ],
      rules: [
        'Выключенный флаг убирает функцию из интерфейса участника целиком; журнал при выключенном флаге не пишется.',
        'Изменение параметра или флага подтверждается нажатием кнопки в листе и записывается в журнал со значениями до и после.',
        'В рейтинге только согласившиеся участники; дети и команда организатора исключены.'
      ],
      depends: ['D-32', 'D-34', 'D-68', 'D-81', 'RW-LEG-07']
    },
    html() {
      if (F.POINTS && F.logic.flags.get('points_pilot')) { F.POINTS.seed(); }
      const main = '<div class="sec-title" style="margin-top:0">Баллы (пилот, D-68)</div>' + pointsBlock() +
        (typeof gatherBlock === 'function' ? gatherBlock() : '');
      const right = '<div class="sec-title" style="margin-top:0">Как это работает</div>' +
        '<div class="cap">Оба пилота выключены по умолчанию (D-68, D-81). Включение действует сразу, без перезагрузки: участник получает значок баланса, экраны баллов и кнопку «Собрать стол».</div>' +
        '<div class="banner" style="margin-top:12px">' + icon('lock') + '<div class="cap">Баллы не имеют денежной стоимости и не переводятся; слово «карма» в интерфейсе не используется.</div></div>';
      return consoleShell('P17', 'Пилоты', 'баллы и «Собрать стол»: флаги, параметры, журналы', main, right);
    }
  });
  D.action('p17-rule-edit', el => {
    const k = el.dataset.arg, rule = F.logic.params.get('points.rules')[k];
    if (!rule) { return; }
    dialog('Баллы и предел вида',
      '<div class="con-sheet-lead"><b>' + esc(ptsKind(k)) + '</b></div><div class="cap">points.rules.' + esc(k) + ' · сейчас ' + rule.pts + ' баллов, предел ' + rule.cap + ' в сутки</div>' +
      '<div class="field" style="margin-top:10px"><label class="cap" for="p17-pts">Баллов за событие (1–100)</label><input class="input" id="p17-pts" type="text" inputmode="numeric" value="' + rule.pts + '"><div class="u4-err" id="p17-pts-err"></div></div>' +
      '<div class="field" style="margin-top:10px"><label class="cap" for="p17-cap">Предел вида в сутки (от числа баллов до общего предела)</label><input class="input" id="p17-cap" type="text" inputmode="numeric" value="' + rule.cap + '"><div class="u4-err" id="p17-cap-err"></div></div>' +
      '<div class="con-sheet-note">Изменение запишется в журнал со значениями до и после.</div>', 'Сохранить', 'p17-rule-save', k);
  });
  D.action('p17-rule-save', el => {
    const k = el.dataset.arg, rules = F.logic.params.get('points.rules'), cur = rules[k];
    if (!cur) { return; }
    const num = id => { const raw = val(id).replace(',', '.'); const n = Number(raw); return raw !== '' && isFinite(n) && Math.floor(n) === n ? n : NaN; };
    const pts = num('p17-pts'), cap = num('p17-cap'), dayCap = F.logic.params.get('points.day_cap');
    let bad = false;
    if (!(pts >= 1 && pts <= 100)) { setErr('p17-pts', 'Введите целое число от 1 до 100'); bad = true; }
    if (!(cap >= (pts >= 1 ? pts : 1) && cap <= dayCap)) { setErr('p17-cap', 'Предел: от ' + (pts >= 1 ? pts : 1) + ' до ' + dayCap); bad = true; }
    if (bad) { return; }
    rules[k] = { pts: pts, cap: cap };
    F.logic.params.set('points.rules', rules);
    audit('Администратор', 'Баллы: «' + ptsKind(k) + '»', 'points.rules.' + k, cur.pts + ' баллов, предел ' + cur.cap, pts + ' баллов, предел ' + cap);
    D.closeSheet(); rerender(); D.toast('Сохранено: ' + pts + ' баллов, предел ' + cap + ' в сутки');
  });
  /* ---------- P17: блок «Собрать стол» (W5-B): флаг, параметры, столы, доменные события table.* ---------- */
  function gatherBlock() {
    const GT = F.GATHER, on = F.logic.flags.get('gather_table');
    const list = (F.S4.meet.gathers || []).slice().sort((a, b) => b.createdAt - a.createdAt);
    const ST = { open: 'ждём ответы', booked: 'забронирован', expired: 'не состоялся', cancelled: 'отменён' };
    const rows = list.length ? list.map(g => {
      const acc = g.invitees.filter(id => g.responses[id] === 'accepted').length, w = g.start != null ? g.start : (g.windows[0] || {}).start;
      return '<tr data-gather="' + esc(g.id) + '"><td>' + esc(g.id) + '</td><td>' + esc(GT.personName(g.initiatorId)) + '</td><td>' + esc(GT.taskName(g.task)) + '<div class="kbc-ref">' + esc(GT.zoneName(g.zone)) + '</div></td>' +
        '<td class="cap">' + esc(w != null ? ptsWhen(w) : '—') + '</td><td>' + esc(ST[g.state] || g.state) + (g.failReason ? '<div class="kbc-ref">' + esc(g.failReason) + '</div>' : '') + '</td><td class="num">' + acc + ' из ' + g.invitees.length + '</td></tr>';
    }).join('') : '<tr><td colspan="6" class="cap">Столов нет' + (on ? '.' : ': флаг выключен, функция участникам не видна.') + '</td></tr>';
    const tbl = '<div class="acc-panel" style="padding:4px 14px;overflow-x:auto"><table class="c-table con-evtbl" id="p17-gathers"><thead><tr><th>Стол</th><th>Организатор</th><th>Тема и зона</th><th>Время</th><th>Состояние</th><th class="num">Подтвердили</th></tr></thead><tbody>' + rows + '</tbody></table></div>';
    const ev = GT ? GT.events() : [];
    const cnt = {}; ev.forEach(e => { cnt[e.type] = (cnt[e.type] || 0) + 1; });
    const EVN = { 'table.created': 'создан', 'table.gathered': 'собран (бронь стола)', 'table.cancelled': 'отменён', 'table.rescheduled': 'перенесён' };
    const evt = '<div class="acc-panel" style="padding:4px 14px;overflow-x:auto"><div class="cap" style="margin:8px 0 4px">События домена встреч (в продукте уходят в журнал исходящих событий); словарь аналитики DEV-07 событий столов не содержит.</div>' +
      '<table class="c-table con-evtbl" id="p17-gevents"><thead><tr><th>Событие</th><th class="num">Сколько</th></tr></thead><tbody>' +
      (Object.keys(EVN).map(k => '<tr><td>' + esc(EVN[k]) + '<div class="kbc-ref">' + k + '</div></td><td class="num">' + (cnt[k] || 0) + '</td></tr>').join('')) + '</tbody></table></div>';
    return '<div class="sec-title" style="margin-top:22px">«Собрать стол» (пилот, D-81)</div>' + pilotFlag('gather_table', '«Собрать стол»') +
      '<div class="sec-title">Параметры стола</div>' + paramTable(W5_PARAMS.filter(p => p[0].indexOf('gather.') === 0)) +
      '<div class="sec-title">Столы</div>' + tbl + '<div class="sec-title">События</div>' + evt;
  }
})();
