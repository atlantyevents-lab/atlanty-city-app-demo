/* Блок A — вход и онбординг (раздел S1, демо v3).
   A1–A7: вход, согласия, как работает приложение, установка, Telegram.
   A8–A10: диагностика из трёх шагов. A11: первый путь. A12–A14: усилить путь, питч, уточняющие вопросы.
   Состояние живёт в D.st(id): A8 (кто вы), A9 (цель), A10 (запрос), A11 (путь), A12 (шаги), A13 (питч), A14 (диалог).
   Стили — css/onboarding.css (префикс onb-). Данные — FIX.TAXO, FIX.ME, FIX.PATH_ITEMS (только чтение). */
(function () {
  'use strict';
  const D = window.Demo, F = window.FIX;
  const { esc, icon, paren, tag, plural } = D;
  const T = F.TAXO;
  const ME = F.ME;
  const POLICY = 'https://atlantycity.ru/legal#privacy';

  /* ---------- общие помощники ---------- */
  /* перерисовка с сохранением прокрутки экрана (core.route пересоздаёт весь экран) */
  function rr() {
    const sc = document.querySelector('.scr-host .scr');
    const top = sc ? sc.scrollTop : 0;
    D.rerender();
    const sc2 = document.querySelector('.scr-host .scr');
    if (sc2) sc2.scrollTop = top;
  }
  const onScreen = id => (location.hash || '').indexOf('#/' + id) === 0;
  /* справочники v4 (FIX.dict): цели года — id задач, отрасль — сфера и подотрасль, масштаб — диапазон s1–s6 */
  const dictName = (kind, id) => (F.dict ? F.dict.name(kind, id) : id);
  const taskName = id => dictName('TASKS', id);
  const goalName = id => dictName('GOALS', id);
  const sphereName = id => dictName('SPHERES', id);
  const scaleName = id => dictName('SCALE', id);
  const sphereOf = id => (F.dict && F.dict.SPHERES ? F.dict.SPHERES.find(s => s.id === id) : null);
  const taskOf = id => (F.dict && F.dict.TASKS ? F.dict.TASKS.find(t => t.id === id) : null);
  const domTitle = taskName;
  const lowerFirst = s => s ? s.charAt(0).toLowerCase() + s.slice(1) : s;
  const trimDot = s => String(s || '').trim().replace(/[.!\s]+$/, '');

  /* шаги анкеты v4 (RW-ONB-04): A8P=1, A8B=2, A9=3, A10=4, A10S=5 (A10S — пакет W2-C);
     прогресс хранится в ME.onboarding {step, done}, поэтому переживает перезагрузку */
  const ONB_STEPS = ['A8P', 'A8B', 'A9', 'A10', 'A10S'];
  function resumeStep() {
    const done = (ME.onboarding && ME.onboarding.done) || [];
    for (let i = 0; i < ONB_STEPS.length; i++) { if (done.indexOf(ONB_STEPS[i]) < 0) { return i + 1; } }
    return 0;
  }
  const STEP_SCREEN = { 0: 'A11', 1: 'A8P', 2: 'A8B', 3: 'A9', 4: 'A10', 5: 'A10S' };

  /* ---------- запись введённого в общее состояние профиля (FIX.PS и FIX.ME) ----------
     Контракт с S7 (fx_profile.js): PS.set(id, v) пишет в PS.val и в ME; цели, запрос и горизонт — PS.goals, PS.main,
     PS.request, PS.requestTask, PS.justMeet, PS.horizon и те же поля ME, как делает L8; согласия — PS.consents[ключ L6]
     (булево) вместе с FIX.CONSENTS[i].given (дата выдачи, её показывает L6) и записью в PS.consentLog.
     Экраны A читают введённое обратно из PS (snap, A12, A13), поэтому кабинет и диагностика не расходятся. */
  const PS = F.PS;
  const UI4 = window.UI4;

  /* ---------- онбординг v4: запись шага и пройденных экранов (RW-ONB-04) ----------
     obStep — текущий шаг в ME.onboarding.step (пишется при входе на экран, сразу);
     obDone — экран пройден («Далее»/«Начать»); obDoneAll — весь путь до A11 закрыт. */
  function obStep(id) {
    const o = ME.onboarding = ME.onboarding || { step: null, done: [] };
    if (!o.done) { o.done = []; }
    if (o.step !== id) { o.step = id; }
  }
  function obDone(id) {
    const o = ME.onboarding = ME.onboarding || { step: null, done: [] };
    if (!o.done) { o.done = []; }
    if (o.done.indexOf(id) < 0) { o.done.push(id); }
  }
  function obAllDone() {
    const o = ME.onboarding || {};
    return o.step === 'done' || (o.done || []).indexOf('A11') >= 0;
  }
  /* экран A5/A7 внутри цепочки входа ведёт дальше; из кабинета и после онбординга — назад */
  const onbActive = () => !obAllDone();
  /* снимок демо-участника до любых записей: источник для «Для показа» и признак того, что введён другой человек */
  const DEMO = Object.assign({}, ME, {
    goalsYear: (ME.goalsYear || []).map(g => ({ task: g.task, phrase: g.phrase, main: g.main })),
    biz: (ME.businesses && ME.businesses[0]) || {},
    communities: (ME.communities || []).slice()
  });
  const ONB_DATE = '12.02.2027';
  let onbMin = 40, histReset = false;
  const onbStamp = () => { const m = 18 * 60 + onbMin++, h = Math.floor(m / 60), mm = m % 60; return ONB_DATE + ', ' + h + ':' + (mm < 10 ? '0' : '') + mm; };
  /* запись в журнал изменений целей и запроса (L8): время дня онбординга; прежние записи демо-участника убираются один раз */
  function onbLog(what, from, to) {
    if (!PS || !PS.log) return;
    if (!histReset) { histReset = true; PS.history.length = 0; }
    PS.log(what, from || '—', to || '—');
    if (PS.history[0]) PS.history[0].time = onbStamp();
  }
  /* введён не демо-участник: его личные поля из демо-данных ему не принадлежат */
  const otherPerson = () => !!D.st('A8').other;

  /* A4 → PS.consents: ключи L6 (pd, profile, scan, notify, club), значение — булево; дата и версия — в FIX.CONSENTS и журнале */
  const CONS_KEY = { pd: 'pd', show: 'profile', scan: 'scan', ntf: 'notify', club: 'club' };
  /* заголовки записей согласий в журнале: по ним pushConsents отличает свои записи
     от записей других документов (кодекс A4C, RW-LEG-03 — журнал различает документы) */
  const CONS_LOG_TITLES = (F.CONSENTS || []).map(c => c.title);
  function pushConsents() {
    const v = D.st('A4').val;
    if (!PS || !v) return;
    const log = [];
    onbMin = 40;
    Object.keys(CONS_KEY).forEach(id => {
      const key = CONS_KEY[id], on = !!v[id], fc = (F.CONSENTS || []).find(x => x.id === key);
      PS.consents[key] = on;
      if (fc) fc.given = on ? ONB_DATE : null;
      if (on) log.push({ time: onbStamp(), title: fc ? fc.title : key, to: 'дано', ver: fc ? fc.ver : '' });
    });
    /* чужие записи журнала (кодекс и пр.) сохраняем, свои пересобираем */
    PS.consentLog = PS.consentLog.filter(e => CONS_LOG_TITLES.indexOf(e.title) < 0);
    log.reverse().forEach(e => PS.consentLog.push(e));
  }

  /* ---------- A1 Приветствие ---------- */
  D.register('A1', {
    tab: null,
    meta: {
      title: 'A1 · Приветствие',
      role: 'Гость, первый запуск',
      fr: ['FR-AUTH-02', 'FR-UI-01'],
      ac: ['AC-UI-01', 'AC-AUTH-02'],
      what: [
        'Заставка: логотип Сити, топографические линии, дорожная пиктограмма, название фестиваля, дата, город.',
        'Кнопка «Войти» ведёт к вводу контакта; «Смотреть без входа» открывает «Мой путь» в режиме просмотра.',
        'Три обещания приложения: «Мой путь», «КипяТОЛК и встречи», «Участники».',
        'Нижняя подпись в скобках: напоминание, что данные демонстрационные.'
      ],
      rules: [
        'Вход не требуется для просмотра программы и карты (D-07: список людей виден всем тарифам).',
        'Тема по умолчанию тёмная; светлая — переключателем оболочки.',
        'Все данные вымышленные, даты и залы настоящие.',
        'Порядок входа: контакт (A2), код (A3), согласия (A4), как работает приложение (A6), три шага (A8–A10), первый путь (A11).'
      ],
      depends: ['D-07', 'D-16', 'D-17', 'D-45']
    },
    html() {
      return '<div class="scr">' +
        '<div class="a1-hero onb-a1h topo-host">' +
        D.topo() +
        D.pict('icon-star-square-solid', 'width:150px;right:-48px;top:40px;transform:rotate(12deg)') +
        '<div class="logo-img lg"></div>' +
        '<h1 class="a1-title">Атланты Сити.<br>Зима 2027</h1>' +
        '<div class="a1-dates">25 февраля — 1 марта · Завидово</div>' +
        paren('ваш путь по фестивалю') +
        '</div>' +
        '<div class="a1-points">' +
        '<div class="a1-point"><span class="a1-num">01</span><div><b>Мой путь</b><span>программа на каждый день под вашу цель</span></div></div>' +
        '<div class="a1-point"><span class="a1-num">02</span><div><b>КипяТОЛК и встречи</b><span>решения экспонентов и окна встреч</span></div></div>' +
        '<div class="a1-point"><span class="a1-num">03</span><div><b>Участники</b><span>знакомства по целям и пользе</span></div></div>' +
        '</div>' +
        '<div class="a1-foot onb-a1-foot">' +
        '<button class="btn btn-primary btn-block" data-go="A2">Войти</button>' +
        '<button class="btn btn-ghost btn-block" data-go="B1">Смотреть без входа</button>' +
        paren('демонстрационные данные') +
        '</div>' +
        '</div>';
    }
  });

  /* ---------- A2 Контакт ---------- */
  D.register('A2', {
    tab: null,
    meta: {
      title: 'A2 · Контакт',
      role: 'Гость, вход',
      fr: ['FR-AUTH-01'],
      ac: ['AC-AUTH-01'],
      what: [
        'Поле телефона или e-mail с переключателем способа связи.',
        'Короткий текст о том, зачем нужен контакт и что будет дальше.',
        'Кнопка «Получить код» ведёт на ввод кода; пока контакт не похож на телефон (10 цифр) или e-mail, она неактивна. При смене способа поле очищается.'
      ],
      rules: [
        'Один способ связи достаточен; e-mail и телефон равноправны.',
        'Без входа приложение работает в режиме просмотра (D-07).',
        'Контакт используется для кода входа и важных уведомлений.',
        'Контакт должен быть в базе билетов или приглашений; ответ одинаков для известного и неизвестного контакта.'
      ],
      depends: ['D-07']
    },
    html(ctx) {
      const st = ctx.state;
      st.mode = st.mode || 'phone';
      st.value = st.value != null ? st.value : '';
      const ph = st.mode === 'phone' ? '+7 ___ ___-__-__' : 'name@example.ru';
      return '<div class="scr">' +
        D.head({ back: 'A1', noBell: true, eyebrow: 'Вход', title: 'Ваш контакт', sub: 'Пришлём код — вход без пароля', paren: paren('код действует 5 минут') }) +
        '<div class="onb-body">' +
        '<div class="chips onb-chips">' +
        '<button class="chip' + (st.mode === 'phone' ? ' on' : '') + '" data-act="a2-mode" data-arg="phone">Телефон</button>' +
        '<button class="chip' + (st.mode === 'email' ? ' on' : '') + '" data-act="a2-mode" data-arg="email">E-mail</button></div>' +
        '<div class="field"><label for="a2-value">' + (st.mode === 'phone' ? 'Номер телефона' : 'Электронная почта') + '</label>' +
        '<input class="input" id="a2-value" type="' + (st.mode === 'phone' ? 'tel' : 'email') + '" placeholder="' + ph + '" value="' + esc(st.value) + '">' +
        '<span class="counter">' + esc(st.mode === 'phone' ? 'например +7 900 123-45-67' : 'например alex@demo.ru') + '</span></div>' +
        '<div class="banner">' + icon('info') + '<div class="cap">Контакт нужен для кода входа и важных уведомлений. Программу и карту можно смотреть без входа.</div></div>' +
        '<button class="btn btn-primary btn-block" data-go="A3"' + (contactOk(st) ? '' : ' disabled') + '>Получить код</button>' +
        '<button class="btn btn-ghost btn-block" data-go="B1">Смотреть без входа</button>' +
        '<div class="onb-end"></div></div></div>';
    },
    mount(host) {
      const inp = host.querySelector('#a2-value');
      if (inp) inp.addEventListener('input', () => {
        const st = D.st('A2');
        st.value = inp.value;
        const btn = host.querySelector('.btn-primary');
        if (btn) btn.disabled = !contactOk(st);
      });
    }
  });
  /* контакт годен: телефон — не меньше десяти цифр, e-mail — с «@» и доменом */
  function contactOk(st) {
    const v = (st.value || '').trim();
    return st.mode === 'email' ? /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v) : v.replace(/\D/g, '').length >= 10;
  }
  D.action('a2-mode', el => { const st = D.st('A2'); if (st.mode !== el.dataset.arg) { st.mode = el.dataset.arg; st.value = ''; } rr(); });

  /* ---------- A3 Код ---------- */
  function contactLine() {
    const a2 = D.st('A2'), v = (a2.value || '').trim();
    return v ? 'Отправили код на ' + esc(v) : 'Отправили код на ваш телефон или e-mail';
  }
  D.register('A3', {
    tab: null,
    meta: {
      title: 'A3 · Код',
      role: 'Гость, вход',
      fr: ['FR-AUTH-01'],
      ac: ['AC-AUTH-01', 'AC-AUTH-03'],
      what: [
        'Шесть полей для цифр кода с автопереходом между ними.',
        'Обратный отсчёт действия кода и кнопка «Не пришёл код».',
        'Состояние ошибки: нейтральное сообщение без подсказки, какая цифра неверна (кнопка «Показать пример ошибки»).'
      ],
      rules: [
        'Код — 6 цифр, действует 5 минут, 5 попыток, затем блокировка на 15 минут.',
        'Повторная отправка доступна через 60 секунд после первой.',
        'Ошибка не раскрывает, какая позиция кода неверна.'
      ],
      depends: ['служба кодов']
    },
    html(ctx) {
      const st = ctx.state;
      st.digits = st.digits || ['', '', '', '', '', ''];
      st.err = !!st.err;
      const filled = st.digits.every(d => d);
      const boxes = st.digits.map((d, i) =>
        '<input class="code-box' + (st.err ? ' err' : '') + '" inputmode="numeric" maxlength="1" data-code="' + i + '" value="' + esc(d) + '" aria-label="Цифра ' + (i + 1) + '">').join('');
      return '<div class="scr">' +
        D.head({ back: 'A2', noBell: true, eyebrow: 'Вход', title: 'Введите код', sub: contactLine(), paren: paren('код действует 5 минут') }) +
        '<div class="onb-body">' +
        '<div class="code-row">' + boxes + '</div>' +
        (st.err ? '<div class="banner warn">' + icon('info') + '<div><div class="b-title">Код не подошёл</div><div class="cap">Проверьте цифры и попробуйте ещё раз. Осталось 4 попытки.</div></div></div>' : '') +
        '<div class="cap" style="text-align:center">код действует ещё <span data-countdown>04:32</span></div>' +
        '<button class="btn btn-primary btn-block" data-go="A5"' + (filled && !st.err ? '' : ' disabled') + '>Продолжить</button>' +
        '<button class="btn btn-ghost btn-block" data-act="a3-resend">Не пришёл код</button>' +
        '<button class="btn btn-ghost btn-block" data-act="a3-demoerr">Показать пример ошибки</button>' +
        '<div class="onb-end"></div></div></div>';
    },
    mount(host) {
      const st = D.st('A3');
      const boxes = [...host.querySelectorAll('[data-code]')];
      const sync = () => {
        st.digits = boxes.map(b => b.value.replace(/\D/g, '').slice(0, 1));
        const btn = host.querySelector('.btn-primary');
        if (btn) btn.disabled = !(st.digits.every(d => d) && !st.err);
      };
      boxes.forEach((b, i) => {
        b.addEventListener('input', () => {
          b.value = b.value.replace(/\D/g, '').slice(0, 1);
          if (b.value && i < 5) boxes[i + 1].focus();
          st.err = false;
          host.querySelectorAll('.code-box.err').forEach(x => x.classList.remove('err'));
          const bn = host.querySelector('.banner.warn'); if (bn) bn.remove();
          sync();
        });
        b.addEventListener('keydown', e => { if (e.key === 'Backspace' && !b.value && i > 0) boxes[i - 1].focus(); });
      });
      /* демо-обратный отсчёт */
      const cd = host.querySelector('[data-countdown]');
      let left = 272;
      const t = setInterval(() => {
        if (!document.contains(cd)) { clearInterval(t); return; }
        left--;
        if (left <= 0) { clearInterval(t); cd.textContent = '00:00: запросите новый'; return; }
        cd.textContent = '0' + Math.floor(left / 60) + ':' + String(left % 60).padStart(2, '0');
      }, 1000);
      if (boxes[0]) boxes[0].focus();
    }
  });
  D.action('a3-resend', () => { const s = D.st('A3'); s.digits = ['', '', '', '', '', '']; s.err = false; D.toast('Код отправлен повторно'); rr(); });
  D.action('a3-demoerr', () => { D.st('A3').err = true; rr(); });

  /* ---------- A0 Привет: обещание, выгоды, выбор блоков (RW-ONB-01, RW-ONB-02) ----------
     Тексты — черновик TZ_05 7.3; весь экран без прокрутки на 360×640, фоновая
     топография допустима только здесь. Блоки — FIX.BLOCKS, выбор пишется в ME.blocks
     сразу и определяет разделы анкеты (семья, спорт, «Продукты и услуги»). */
  const A0_BENEFITS = [
    'Путь под вашу задачу: цели подскажут, какие сессии и стенды стоит посетить',
    'Нужные люди: «Ищу» и «Могу дать», сфера и масштаб помогают предлагать встречи, полезные обоим',
    'Время без потерь: расписание без пересечений и с запасом на переходы',
    'Решения под запрос: КипяТОЛК показывает компании по вашей задаче'
  ];
  const A0_DATA = 'Контакты не показываем без вашего согласия. Оборот другим участникам не раскрывается. В ИИ контакты не передаются. Любое поле можно скрыть или удалить в кабинете.';
  function a0Blocks() { return (F.BLOCKS || []).map(b => ({ id: b.id, ic: b.ic, title: b.name, sub: b.hint })); }
  function a0Sel() {
    const cur = (ME.blocks || []).slice();
    const order = (F.BLOCKS || []).map(b => b.id);
    return order.filter(id => cur.indexOf(id) >= 0);
  }
  D.register('A0', {
    tab: null,
    meta: {
      title: 'A0 · Привет',
      role: 'Участник, онбординг',
      fr: ['FR-ONB-01', 'FR-ONB-02'],
      ac: ['AC-ONB-01', 'AC-ONB-12'],
      what: [
        'Приветствие с обещанием результата, четыре выгоды от данных и фраза «как обращаемся с данными».',
        'Выбор блоков участия: шесть карточек, мультивыбор, по умолчанию первые три.',
        '«Начать» ведёт к согласиям (A4); выбор блоков сохраняется сразу.'
      ],
      rules: [
        'Экран умещается без прокрутки на 360×640; фоновая топография только здесь (RW-ONB-01).',
        'Блоки не закрывают функции: снятый блок убирает только необязательные разделы анкеты и метки (RW-ONB-02).',
        'Без блока «Семья и дети» вопросов о семье в анкете нет; с блоком «КипяТОЛК и решения» в карточке бизнеса появляется поле «Продукты и услуги».'
      ],
      depends: ['D-66', 'D-80']
    },
    html() {
      obStep('A0');
      const sel = a0Sel();
      const items = a0Blocks().map(b => ({
        group: 'blocks', id: b.id, ic: b.ic, title: b.title, sub: b.sub, on: sel.indexOf(b.id) >= 0
      }));
      const ben = A0_BENEFITS.map(t =>
        '<div class="onb-ben-i"><span class="onb-ben-ck">' + icon('check') + '</span><span>' + esc(t) + '</span></div>').join('');
      return '<div class="scr onb-hero topo-host">' + D.topo() +
        '<div class="onb-body">' +
        '<div class="onb-hero-t">Привет! Круто, что вы с нами</div>' +
        '<div class="onb-hero-s">За пять минут соберём ваш путь по Атлантам Сити: что посмотреть, с кем познакомиться и какие решения изучить</div>' +
        '<div class="card onb-ben">' + ben + '</div>' +
        '<button class="onb-lnk onb-data" data-go="A6" style="align-self:flex-start"><span>' + esc(A0_DATA) + '</span><span class="onb-data-l">Подробнее — как мы используем данные</span></button>' +
        '<div class="onb-lab" style="margin-top:6px">Что для вас на фестивале важно?</div>' +
        (UI4 ? UI4.cards({ label: 'Блоки участия', items: items }) : '') +
        '<div class="onb-end"></div></div>' +
        '<div class="onb-foot">' +
        '<button class="btn btn-primary btn-block" data-act="a0-start">Начать</button>' +
        '</div></div>';
    },
    mount(host) {
      obStep('A0');
      if (UI4) {
        UI4.mount(host, {
          onCard: (g, id, on) => {
            const order = (F.BLOCKS || []).map(b => b.id);
            let sel = a0Sel();
            if (on) { if (sel.indexOf(id) < 0) { sel.push(id); } }
            else { sel = sel.filter(x => x !== id); }
            ME.blocks = order.filter(x => sel.indexOf(x) >= 0);
            rr();
          }
        });
      }
    }
  });
  D.action('a0-start', () => { obDone('A0'); obStep('A4'); location.hash = '#/A4'; });

  /* ---------- A4 Согласия ---------- */
  const VER = 'редакция от 15.11.2026';
  const CONSENTS = [
    { id: 'pd', req: true, title: 'Обработка персональных данных',
      sub: 'Имя, контакты, данные билета и ответы диагностики: для работы приложения, подбора и связи с организатором', policy: true },
    { id: 'show', title: 'Показывать профиль другим участникам',
      sub: 'Уровни видимости каждого поля вы увидите на следующем шаге' },
    { id: 'scan', title: 'Передавать контакты экспонентам при сканировании',
      sub: 'Экспонент, чей QR-код вы сканируете, увидит поля уровня «Экспоненты и спикеры по согласию». Без согласия — только имя и компания' },
    { id: 'ntf', title: 'Уведомления',
      sub: 'Новости, изменения пути и напоминания о встречах — в Telegram и на e-mail' }
  ];
  /* необязательное согласие клубу «Атланты» — отдельной карточкой, не отмечено (D-44, PD_DEFAULTS) */
  const CLUB_CONSENT = { id: 'club', title: 'Передавать мои данные клубу «Атланты»',
    sub: 'Профиль (имя, компания, сфера, цели и запрос) и итоги фестиваля. Контакты других людей не передаются. Согласие необязательное, можно отозвать в любой момент.' };

  D.register('A4', {
    tab: null,
    meta: {
      title: 'A4 · Согласия',
      role: 'Гость, онбординг',
      fr: ['FR-AUTH-02', 'FR-ONB-08', 'FR-ONB-09'],
      ac: ['AC-AUTH-04', 'AC-ONB-08', 'AC-ONB-09'],
      what: [
        'Пять согласий отдельными пунктами: обработка персональных данных (обязательно, со ссылкой на политику), показ профиля участникам, передача контакта экспоненту с названием получателя, уведомления в Telegram и e-mail, необязательное «Передавать мои данные клубу «Атланты»».',
        'Ни один пункт не отмечен заранее, кроме обязательного (D-59); у каждого — что передаётся и кому.',
        '«Продолжить» активна только после обязательного согласия; без него показана подсказка. Дальше — экран кодекса A4C.'
      ],
      rules: [
        'Согласие на ПДн обязательно; остальные добровольные и отзываются в «Приватность» (L6).',
        'Согласие клубу (D-44) на доступ к функциям не влияет; без него исходящая передача клубу не создаётся.',
        'Текст согласия на передачу контактов экспонентам определяет, что экспонент видит при сканировании (D-47).',
        'Версия текста сохраняется вместе с отметкой (дата редакции в демо вымышленная).',
        'Каждое переключение сразу пишется в общее состояние профиля: «Приватность» (L6) показывает те же значения, дату выдачи и журнал, а F1, F7 и J2 читают их же. Не выданное здесь согласие в L6 не показывается как выданное.'
      ],
      depends: ['D-44', 'D-47', '152-ФЗ', 'O-21']
    },
    html(ctx) {
      const st = ctx.state;
      /* v4 (RW-LEG, D-59): ни один пункт не отмечен заранее, кроме обязательного */
      st.val = st.val || { pd: true, show: false, scan: false, ntf: false, club: false };
      const rows = CONSENTS.map(c =>
        '<div class="toggle-row"><div style="flex:1;min-width:0"><div class="tr-title">' + esc(c.title) + (c.req ? ' <span class="cap">· обязательно</span>' : '') + '</div>' +
        '<div class="tr-sub">' + esc(c.sub) + '</div>' +
        (c.policy ? '<button class="onb-lnk" data-act="a4-policy"><span>Политика обработки персональных данных</span><small>' + esc(POLICY) + '</small></button>' : '') +
        '</div>' +
        '<label class="toggle"><input type="checkbox" data-consent="' + c.id + '" aria-label="' + esc(c.title) + '"' + (st.val[c.id] ? ' checked' : '') + '><span class="tr"></span></label></div>'
      ).join('');

      return '<div class="scr">' +
        D.head({ back: 'A3', noBell: true, eyebrow: 'Перед началом', title: 'Согласия', sub: 'Что приложение делает с вашими данными', paren: paren('отозвать любое согласие можно в разделе приватности') }) +
        '<div class="onb-body">' +
        '<div class="card" style="padding:4px 16px">' + rows + '</div>' +
        '<div class="card onb-club">' +
        '<div class="toggle-row"><div style="flex:1;min-width:0">' +
        '<div class="tr-title">' + esc(CLUB_CONSENT.title) + '</div>' +
        '<div class="onb-club-tags" style="margin:6px 0">' + tag('необязательно') + tag('можно отозвать') + '</div>' +
        '<div class="onb-club-note">' + esc(CLUB_CONSENT.sub) + '</div>' +
        '</div>' +
        '<label class="toggle"><input type="checkbox" data-consent="club" aria-label="' + esc(CLUB_CONSENT.title) + '"' + (st.val.club ? ' checked' : '') + '><span class="tr"></span></label></div>' +
        '</div>' +
        '<div class="onb-note">Тексты согласий: ' + esc(VER) + '. Версия текста сохраняется вместе с отметкой.</div>' +
        '<div class="onb-end"></div></div>' +
        '<div class="onb-foot">' +
        '<div class="onb-note" data-need' + (st.val.pd ? ' hidden' : '') + '>Отметьте обязательное согласие на обработку персональных данных, чтобы продолжить.</div>' +
        '<button class="btn btn-primary btn-block" data-go="A4C"' + (st.val.pd ? '' : ' disabled') + '>Продолжить</button>' +
        '</div></div>';
    },
    mount(host) {
      obStep('A4');
      /* первичная запись: состояния чекбоксов сразу попадают в FIX.PS/FIX.CONSENTS,
         даже если участник ничего не трогал (обязательное уже отмечено) */
      pushConsents();
      host.querySelectorAll('[data-consent]').forEach(inp => {
        inp.addEventListener('change', () => {
          const s = D.st('A4');
          s.val[inp.dataset.consent] = inp.checked;
          pushConsents();
          const btn = host.querySelector('.onb-foot .btn-primary');
          if (btn) btn.disabled = !s.val.pd;
          const need = host.querySelector('[data-need]');
          if (need) need.hidden = !!s.val.pd;
        });
      });
    }
  });
  D.action('a4-policy', () => D.toast('Политика на сайте организатора'));

  /* ---------- A4C Кодекс участника (RW-LEG-01…03, RW-ONB-07) ----------
     Отдельный экран после согласий: резюме из восьми правил черновика (FIX.CODEX_V4),
     строка «Дети и детская программа» со ссылкой на полный текст L10, отметка
     «Я прочитал(а) и согласен(на)» не отмечена — без неё «Далее» неактивна.
     Принятие пишет ME.codeAccepted и запись в журнал согласий (тип «кодекс», версия и дата редакции).
     Отказ — экран с причиной и ссылкой на поддержку; при новой версии кодекса
     (демо-переключатель в консоли P) показывается лист повторного принятия (UI4.maybeCodexSheet). */
  D.register('A4C', {
    tab: null,
    meta: {
      title: 'A4C · Кодекс участника',
      role: 'Гость, онбординг',
      fr: ['FR-ONB-08', 'FR-ONB-09', 'FR-AUTH-06'],
      ac: ['AC-ONB-08', 'AC-ONB-09', 'AC-AUTH-04'],
      what: [
        'Резюме кодекса из восьми правил черновика (редакцию утверждают юрист и руководитель детской программы): уважение, контакты, деловая этика, фото и видео, детская программа, вечерние форматы, безопасность площадки, последствия.',
        'Отдельная строка «Дети и детская программа» со ссылкой на полный текст в разделе «Кодекс участника» (L10).',
        'Отметка «Я прочитал(а) и согласен(на) с кодексом» не стоит заранее: без неё «Далее» неактивна.',
        '«Не согласен» ведёт на экран отказа с причиной и ссылкой на вопросы и ответы (поддержка).',
        'Принятие пишет версию, время и запись в журнал согласий; новая версия редакции просит принять заново.'
      ],
      rules: [
        'Кодекс и согласие на ПДн — разные документы и разные экраны (D-59, RW-LEG-03).',
        'Отказ от кодекса закрывает участие: приложение — часть фестиваля (RW-LEG-01).',
        'Раздел о детях — структура RW-LEG-02; у участников с детьми (L5) показывается напоминание.',
        'Версия и дата редакции сохраняются вместе с отметкой (RW-LEG-01).'
      ],
      depends: ['D-59', 'D-73', 'юрист: текст кодекса и раздела о детях']
    },
    html(ctx) {
      const st = ctx.state;
      st.acc = !!st.acc; st.refused = !!st.refused;
      const cx = F.CODEX_V4 || { summary: [], kids: { title: 'Дети и детская программа', rules: [] }, version: '', date: '' };
      const v = PS.codexVersion ? PS.codexVersion() : cx.version;

      if (st.refused) {
        return '<div class="scr">' +
          D.head({ backAct: 'a4c-back', eyebrow: 'Кодекс участника', title: 'Кодекс не принят', sub: 'без кодекса участие невозможно', paren: paren('правила нужны всем участникам') }) +
          '<div class="onb-body">' +
          '<div class="card" style="padding:16px">' +
          '<div class="onb-why-t" style="font-size:16px">Без принятия кодекса участие в фестивале невозможно.</div>' +
          '<div class="onb-why-d" style="margin-top:8px">Приложение — часть фестиваля, и правила нужны всем участникам. Если вы не согласны с отдельными пунктами или хотите задать вопрос, напишите организаторам: возможно, мы что-то объясним или уточним.</div>' +
          '</div>' +
          '<button class="btn btn-primary btn-block" data-act="a4c-back">Вернуться к кодексу</button>' +
          '<button class="btn btn-ghost btn-block" data-go="L11">Вопросы и ответы</button>' +
          '<div class="onb-end"></div></div></div>';
      }

      const rules = (cx.summary || []).map((r, i) =>
        '<div class="onb-why"><span class="onb-num">' + String(i + 1).padStart(2, '0') + '</span><div class="onb-why-d" style="font-weight:500">' + esc(r) + '</div></div>').join('');
      const kids = cx.kids || { title: 'Дети и детская программа', rules: [] };
      return '<div class="scr">' +
        D.head({ back: 'A4', noBell: true, eyebrow: 'Перед началом', title: 'Кодекс участника', sub: 'правила фестиваля в восьми пунктах', paren: paren('полный текст — в разделе «Кодекс участника»') }) +
        '<div class="onb-body">' +
        '<div class="cab-chips">' + tag('версия ' + v) + (cx.date ? tag('редакция от ' + cx.date) : '') + (cx.draft ? tag('черновик') : '') + '</div>' +
        '<div class="card" style="padding:4px 16px">' + rules + '</div>' +
        '<button class="row clickable cab-row" data-go="L10" style="width:100%">' +
        '<span class="cab-ic">' + icon('user') + '</span><div class="grow"><div class="r-title">' + esc(kids.title) + '</div>' +
        '<div class="r-sub">' + esc(kids.rules.length) + ' ' + plural(kids.rules.length, ['пункт', 'пункта', 'пунктов']) + ': зоны, сопровождение, вечерние форматы, фото — полный текст в кодексе</div></div>' + icon('chevR') + '</button>' +
        '<div class="card" style="padding:4px 16px"><div class="toggle-row">' +
        '<div style="flex:1;min-width:0"><div class="tr-title">Я прочитал(а) и согласен(на) с кодексом</div>' +
        '<div class="tr-sub">Версия ' + esc(v) + (cx.date ? ', редакция от ' + esc(cx.date) : '') + ' сохранится вместе с отметкой.</div></div>' +
        '<label class="toggle"><input type="checkbox" data-a4c-acc aria-label="Я прочитал(а) и согласен(на) с кодексом"' + (st.acc ? ' checked' : '') + '><span class="tr"></span></label></div></div>' +
        '<button class="onb-lnk" data-act="a4c-refuse" style="align-self:flex-start">Не согласен с кодексом</button>' +
        '<div class="onb-end"></div></div>' +
        '<div class="onb-foot">' +
        '<div class="onb-note" data-need' + (st.acc ? ' hidden' : '') + '>Отметьте согласие с кодексом, чтобы продолжить.</div>' +
        '<button class="btn btn-primary btn-block" data-act="a4c-next"' + (st.acc ? '' : ' disabled') + '>Далее</button>' +
        '</div></div>';
    },
    mount(host) {
      obStep('A4C');
      const inp = host.querySelector('[data-a4c-acc]');
      if (inp) inp.addEventListener('change', () => {
        const s = D.st('A4C'); s.acc = inp.checked;
        const btn = host.querySelector('.onb-foot .btn-primary');
        if (btn) btn.disabled = !s.acc;
        const need = host.querySelector('[data-need]');
        if (need) need.hidden = s.acc;
      });
    }
  });
  D.action('a4c-refuse', () => { const s = D.st('A4C'); s.refused = true; rr(); });
  D.action('a4c-back', () => { const s = D.st('A4C'); s.refused = false; s.acc = false; rr(); });
  D.action('a4c-next', () => {
    const s = D.st('A4C');
    if (!s.acc) { D.toast('Отметьте согласие с кодексом, чтобы продолжить', 3000); return; }
    if (PS && PS.codexAccept) { PS.codexAccept(); }
    obDone('A4C'); obStep('A8P');
    location.hash = '#/A8P';
  });

  /* ---------- A5 Установка на экран ---------- */
  const INSTALL_STEPS = {
    ios: [
      'Откройте меню «Поделиться» в Safari (значок квадрата со стрелкой).',
      'Прокрутите вниз и выберите «На экран „Домой“».',
      'Подтвердите «Добавить» — иконка появится на домашнем экране.'
    ],
    android: [
      'Откройте меню браузера (три точки справа вверху).',
      'Выберите «Установить приложение» или «Добавить на главный экран».',
      'Подтвердите — иконка появится рядом с остальными.'
    ]
  };
  D.register('A5', {
    tab: null,
    meta: {
      title: 'A5 · Установка на экран',
      role: 'Участник, онбординг (необязательно)',
      fr: ['FR-UI-04', 'FR-NTF-01', 'FR-ONB-12'],
      ac: ['AC-NTF-02', 'AC-ONB-12'],
      what: [
        'Три шага установки приложения на экран для iOS и Android с переключателем платформы.',
        'Кнопка «Разрешить уведомления» — главный призыв экрана; после нажатия показан статус.',
        'Пояснение, зачем ставить на экран: уведомления и быстрый вход.'
      ],
      rules: [
        'Установка необязательна: веб-версия работает в браузере. Вход на экран — из финала диагностики (A11).',
        'Разрешение на уведомления запрашивается только после согласия в A4.',
        'Шаги различаются для iOS (Safari) и Android (Chrome).',
        'Установка на экран и разрешение push пишутся событиями воронки входа (FR-ONB-12).'
      ],
      depends: ['Web Push', 'D-16']
    },
    html(ctx) {
      const st = ctx.state;
      st.os = st.os || 'ios';
      const fwd = onbActive();
      const steps = INSTALL_STEPS[st.os];
      const list = steps.map((s, i) =>
        '<div class="onb-why"><span class="onb-num">' + String(i + 1).padStart(2, '0') + '</span><div class="onb-why-t" style="font-weight:400">' + esc(s) + '</div></div>').join('');
      return '<div class="scr">' +
        D.head({ backHist: true, eyebrow: 'Необязательно', title: 'Установка на экран', sub: 'Уведомления и быстрый вход в один тап', paren: paren('можно пропустить и вернуться позже') }) +
        '<div class="onb-body">' +
        '<div class="chips onb-chips">' +
        '<button class="chip' + (st.os === 'ios' ? ' on' : '') + '" data-act="a5-os" data-arg="ios">iPhone</button>' +
        '<button class="chip' + (st.os === 'android' ? ' on' : '') + '" data-act="a5-os" data-arg="android">Android</button></div>' +
        '<div class="card" style="padding:4px 16px">' + list + '</div>' +
        (st.allowed
          ? '<div class="banner ok">' + icon('check') + '<div><div class="b-title">Уведомления разрешены</div><div class="cap">Напоминания о пути и встречах придут на это устройство.</div></div></div>'
          : '<button class="btn btn-primary btn-block" data-act="a5-allow">' + icon('bell') + 'Разрешить уведомления</button>') +
        '<button class="btn btn-ghost btn-block" ' + (fwd ? 'data-go="A7"' : 'data-act="nav-back"') + '>' +
          (st.allowed ? (fwd ? 'Далее' : 'Готово') : 'Пропустить') + '</button>' +
        '<div class="onb-end"></div></div></div>';
    },
    mount() { obStep('A5'); }
  });
  D.action('a5-os', el => { D.st('A5').os = el.dataset.arg; rr(); });
  D.action('a5-allow', () => { D.st('A5').allowed = true; D.toast('Уведомления разрешены'); rr(); });

  /* ---------- A7 Telegram ---------- */
  D.register('A7', {
    tab: null,
    meta: {
      title: 'A7 · Telegram',
      role: 'Участник, привязка (необязательно)',
      fr: ['FR-NTF-03'],
      ac: ['AC-NTF-03'],
      what: [
        'Объяснение, зачем привязывать Telegram: важные уведомления и быстрые ответы помощнику.',
        'Кнопки «Привязать» и «Позже» — привязка добровольная; «Позже» и «Готово» возвращают на прежний экран (A11).',
        'После привязки показывается состояние «Telegram привязан».'
      ],
      rules: [
        'Telegram — дополнительный канал, Web Push и SMS остаются основными (матрица B3).',
        'Отвязка доступна в настройках уведомлений.',
        'Бот получает только уведомления и ответы на вопросы помощника — не личные данные.'
      ],
      depends: ['NTF', 'O-09']
    },
    html(ctx) {
      const st = ctx.state;
      const linked = !!st.linked;
      const fwd = onbActive();
      const pt = (n, t) => '<div class="onb-why"><span class="onb-num">' + n + '</span><div class="onb-why-t" style="font-weight:400">' + t + '</div></div>';
      return '<div class="scr">' +
        D.head({ backHist: true, eyebrow: 'Канал уведомлений', title: 'Telegram', sub: 'Важные новости и быстрые ответы', paren: paren('можно привязать позже в настройках') }) +
        '<div class="onb-body">' +
        '<div class="card" style="text-align:center;padding:26px 16px">' +
        '<div class="logo-img" style="width:64px;height:64px;border-radius:18px;margin:0 auto 10px;background-size:28px"></div>' +
        '<div style="font-weight:600;font-size:15px">Бот «Атланты Сити»</div>' +
        '<div class="cap" style="margin-top:4px">@atlanty_city_bot · вымышленный адрес</div></div>' +
        '<div class="card" style="padding:4px 16px">' +
        pt('01', 'Срочные изменения программы и входа — быстрее, чем push.') +
        pt('02', 'Ответы помощника и Штурмана — вопросом в чат.') +
        pt('03', 'Напоминания о встречах дублируются в выбранный канал.') + '</div>' +
        (linked
          ? '<div class="banner ok">' + icon('check') + '<div><div class="b-title">Telegram привязан</div><div class="cap">Уведомления уже идут в выбранные каналы.</div></div></div>'
          : '<button class="btn btn-primary btn-block" data-act="a7-link">' + icon('send') + 'Привязать Telegram</button>') +
        '<button class="btn btn-ghost btn-block" ' + (fwd ? 'data-go="A0"' : 'data-act="nav-back"') + '>' +
          (linked ? (fwd ? 'Далее' : 'Готово') : 'Позже') + '</button>' +
        '<div class="onb-end"></div></div></div>';
    },
    mount() { obStep('A7'); }
  });
  D.action('a7-link', () => { D.st('A7').linked = true; D.toast('Telegram привязан'); rr(); });

  /* ---------- A6 Как работает приложение ---------- */
  const WHY5 = [
    ['Свой путь по фестивалю', 'Цель и запрос превращаются в программу на каждый день, у каждого пункта есть причина.'],
    ['Нужные люди', 'Подбор людей и «Предметный кофе» по вашему запросу, отрасли и пользе для других.'],
    ['Решения под ваш запрос', 'Экспоненты КипяТОЛКа подбираются по задаче, которую вы решаете за 30–90 дней.'],
    ['Меньше лишнего', 'Расписание без пересечений и с запасом времени на переходы между залами.'],
    ['Итоги после фестиваля', 'Контакты, заметки и договорённости собираются в «Мои итоги» и дорожную карту.']
  ];
  /* факты о хранении и защите: только из ТЗ (TZ_01 разд. 10 и 11, D-29, D-46, D-49); формулировки уточняет юрист (O-21) */
  const SAFE5 = [
    ['Хранение в России', 'Данные граждан РФ хранятся и обрабатываются в РФ.'],
    ['ИИ без контактов', 'В языковую модель контакты не передаются, имена шифруются.'],
    ['Контакты скрыты', 'Они раскрываются обменом QR либо вашим согласием на заявку.'],
    ['Оператор назван', 'Организатор и оператор названы в политике обработки персональных данных.'],
    ['Подбор автоматический', 'Правила подбора описаны в политике, оценка совпадения людям не показывается.']
  ];
  const VIS_ICON = { only_me: 'lock', meeting: 'calendar', all: 'people', partners: 'briefcase' };
  const VIS_SHORT = {
    only_me: 'Видите только вы',
    meeting: 'После назначенной встречи',
    all: 'Каталог «Участники»',
    partners: 'При сканировании, по согласию'
  };
  const VIS_WHO = {
    only_me: 'Видите только вы. Эти поля использует подбор, другим участникам они не показываются.',
    meeting: 'Видят те, с кем у вас назначена встреча.',
    all: 'Видят все участники в каталоге «Участники».',
    partners: 'Видят экспоненты и спикеры, если вы дали согласие при сканировании.'
  };
  function profVal(id) {
    switch (id) {
      case 'communities': return ME.communities && ME.communities.length ? ME.communities.join(', ') : 'Не состою';
      case 'goals': return (ME.goalsYear || []).map(g => domTitle(g.task)).join(', ');
      default: return ME[id] || '—';
    }
  }
  function visBlock(level) {
    const lv = T.VISIBILITY.find(v => v.id === level) || T.VISIBILITY[2];
    const list = T.VISIBILITY.map(v =>
      '<button class="onb-vis' + (v.id === lv.id ? ' on' : '') + '" data-act="a6-vis" data-arg="' + v.id + '" aria-pressed="' + (v.id === lv.id) + '">' +
      '<span class="onb-vis-ic">' + icon(VIS_ICON[v.id]) + '</span>' +
      '<span class="grow"><span class="onb-vis-t">' + esc(v.label) + '</span><span class="onb-vis-w">' + esc(VIS_SHORT[v.id]) + '</span></span></button>').join('');
    let rows;
    if (lv.id === 'partners') {
      rows = [['Без согласия', 'имя и компания'], ['С согласием', 'поля, которым вы дали этот уровень']];
    } else {
      const all = T.PROFILE_FIELDS.filter(f => ((ME.visibility || {})[f.id] || f.defaultVis) === lv.id).map(f => [f.label, profVal(f.id)]);
      rows = all.slice(0, 6);
      if (all.length > 6) { const n = all.length - 6; rows.push(['', 'и ещё ' + n + ' ' + plural(n, ['поле', 'поля', 'полей'])]); }
    }
    const ex = '<div class="card onb-ex"><div class="onb-ex-h">Что увидят: ' + esc(lowerFirst(lv.label)) + '</div>' +
      '<div class="onb-ex-who">' + esc(VIS_WHO[lv.id]) + '</div>' +
      rows.map(r => '<div class="onb-ex-row"><span class="k">' + esc(r[0]) + '</span><span class="v">' + esc(r[1]) + '</span></div>').join('') +
      '<div class="onb-ex-foot">' + (D.st('A8').done ? 'Данные из вашего профиля.' : 'Пример на данных демо-участника.') + ' Уровень каждого поля меняется в разделе «Приватность».</div>' +
      '<button class="onb-lnk" data-go="L6"><span>Открыть «Приватность»</span></button></div>';
    return '<div class="onb-vis-list">' + list + '</div>' + ex;
  }

  const VID_LEN = 30;
  let vidTimer = null;
  const mmss = s => '0:' + String(s).padStart(2, '0');
  function paintVid() {
    const s = D.st('A6');
    const box = document.querySelector('[data-vid]');
    if (!box) { clearInterval(vidTimer); return; }
    const pl = box.querySelector('.onb-vid-play');
    pl.innerHTML = icon(s.playing ? 'pause' : 'play');
    pl.setAttribute('aria-label', s.playing ? 'Пауза' : 'Смотреть ролик');
    box.querySelector('.onb-vid-bar i').style.width = (s.pos / VID_LEN * 100) + '%';
    box.querySelector('[data-vt]').textContent = mmss(s.pos);
    box.querySelector('.onb-vid-cap').textContent = s.playing ? 'Идёт воспроизведение (макет плеера)' : (s.pos ? 'Пауза' : 'Как устроено приложение · 30 секунд');
  }

  D.register('A6', {
    tab: null,
    meta: {
      title: 'A6 · Как работает приложение',
      role: 'Участник, онбординг',
      fr: ['FR-ONB-10', 'FR-ONB-08', 'FR-AUTH-06'],
      ac: ['AC-ONB-10', 'AC-ONB-08'],
      what: [
        'Ролик о приложении на 30 секунд: макет плеера (воспроизведение имитируется, внешних запросов нет).',
        'Пять причин, зачем нужны данные: что участник получает взамен.',
        'Четыре уровня видимости (D-47): «Только вы», «Те, с кем у меня встреча», «Все участники», «Экспоненты и спикеры по согласию»; по нажатию на уровень показан пример «что увидят» на данных демо-участника.',
        'Блок «Куда уходят данные и как защищены»: хранение в РФ, контакты не передаются языковой модели, имена шифруются, контакты скрыты, оператор назван в политике, подбор автоматический; подпись «текст уточняется юристом (O-21)».',
        'Выгрузка и удаление данных ведут в Кабинет, «Приватность», вкладка «Мои данные» (L6), и политика ПДн.',
        'Кнопка внизу ведёт на первый непройденный шаг диагностики: «Начать» или «Продолжить с шага N».'
      ],
      rules: [
        'Экран показывается один раз до шага 1 и открывается позже из меню («Как пользоваться»).',
        'Ролик готовят Борис и Александр (D-56); в демо вместо ролика макет плеера.',
        'Прогресс диагностики хранится, поэтому после перерыва кнопка предлагает вернуться на тот же шаг (FR-ONB-12).',
        'Поля, не открытые по уровню, участнику-собеседнику не возвращаются.',
        'Факты о хранении и защите взяты из TZ_01 (разделы 10 и 11) и решений D-29, D-46, D-49; новых юридических утверждений нет.'
      ],
      depends: ['D-47', 'D-56', 'D-45', 'D-29', 'D-46', 'D-49', 'O-21']
    },
    html(ctx) {
      const st = ctx.state;
      st.vis = st.vis || 'all';
      const rs = resumeStep();
      const label = rs === 1 ? 'Начать: анкета' : (rs ? 'Продолжить с шага ' + rs + ' из 5' : 'Открыть первый путь');
      return '<div class="scr">' +
        D.head({ back: 'A4', noBell: true, eyebrow: 'Перед началом', title: 'Как работает приложение', sub: 'Ролик, зачем нужны данные и кто что увидит', paren: paren('около минуты') }) +
        '<div class="onb-body">' +
        '<div class="onb-vid" data-vid>' +
        '<div class="onb-vid-stage"><span class="tag onb-vid-tag">макет</span><button class="onb-vid-play" data-act="a6-play" aria-label="Смотреть ролик">' + icon('play') + '</button>' +
        '<div class="onb-vid-cap">Как устроено приложение · 30 секунд</div></div>' +
        '<div class="onb-vid-bar"><i style="width:0"></i></div>' +
        '<div class="onb-vid-time"><span data-vt>0:00</span><span>' + mmss(VID_LEN) + '</span></div></div>' +

        '<div class="sec-title">Зачем нужны ваши данные</div>' +
        '<div class="card" style="padding:4px 16px">' +
        WHY5.map((w, i) => '<div class="onb-why"><span class="onb-num">' + String(i + 1).padStart(2, '0') + '</span><div><div class="onb-why-t">' + esc(w[0]) + '</div><div class="onb-why-d">' + esc(w[1]) + '</div></div></div>').join('') +
        '</div>' +

        '<div class="sec-title">Кто что увидит</div>' +
        '<div class="onb-vis-box" data-visbox>' + visBlock(st.vis) + '</div>' +

        '<div class="sec-title">Куда уходят данные и как защищены</div>' +
        '<div class="card" style="padding:4px 16px">' +
        SAFE5.map(w => '<div class="onb-why"><span class="onb-num">' + icon('check') + '</span><div><div class="onb-why-t">' + esc(w[0]) + '</div><div class="onb-why-d">' + esc(w[1]) + '</div></div></div>').join('') +
        '</div>' +
        paren('текст уточняется юристом (O-21)') +

        '<div class="sec-title">Ваши данные</div>' +
        '<div class="card" style="padding:2px 16px"><div class="list">' +
        '<button class="row clickable" data-act="a6-data"><div class="grow"><div class="r-title">Выгрузить мои данные</div><div class="r-sub">Кабинет, «Приватность», вкладка «Мои данные»</div></div>' + icon('chevR') + '</button>' +
        '<button class="row clickable" data-act="a6-data"><div class="grow"><div class="r-title">Удалить мои данные</div><div class="r-sub">Кабинет, «Приватность», вкладка «Мои данные»</div></div>' + icon('chevR') + '</button>' +
        '<button class="row clickable" data-act="a4-policy"><div class="grow"><div class="r-title">Политика обработки персональных данных</div><div class="r-sub">' + esc(POLICY) + '</div></div>' + icon('chevR') + '</button>' +
        '</div></div>' +
        '<div class="onb-end"></div></div>' +
        '<div class="onb-foot">' +
        '<button class="btn btn-primary btn-block" data-go="' + STEP_SCREEN[rs] + '">' + label + '</button>' +
        '</div></div>';
    },
    mount() {
      const s = D.st('A6');
      clearInterval(vidTimer);
      s.playing = false;
      s.pos = s.pos || 0;
      paintVid();
    }
  });
  /* ссылки «Выгрузить» и «Удалить»: открыть «Приватность» (L6) сразу на вкладке «Мои данные» */
  D.action('a6-data', () => { D.st('L6').tab = 'data'; location.hash = '#/L6'; });
  D.action('a6-vis', el => {
    const s = D.st('A6');
    s.vis = el.dataset.arg;
    const box = document.querySelector('[data-visbox]');
    if (box) box.innerHTML = visBlock(s.vis);
  });
  D.action('a6-play', () => {
    const s = D.st('A6');
    s.playing = !s.playing;
    clearInterval(vidTimer);
    if (s.playing) {
      vidTimer = setInterval(() => {
        if (!document.querySelector('[data-vid]')) { clearInterval(vidTimer); return; }
        s.pos += 1;
        if (s.pos >= VID_LEN) { s.pos = 0; s.playing = false; clearInterval(vidTimer); D.toast('Ролик закончился (макет)'); }
        paintVid();
      }, 1000);
    }
    paintVid();
  });

  /* ---------- общая полоса шагов анкеты «N из 5» (A8P=1 … A10=4, A10S=5 — W2-C) ---------- */
  const progBar = (n, total) => {
    total = total || 3;
    return '<div class="onb-prog" aria-label="Шаг ' + n + ' из ' + total + '">' +
      Array.from({ length: total }, (_, i) => i + 1).map(i => '<i' + (i <= n ? ' class="on"' : '') + '></i>').join('') + '</div>';
  };

  /* «просто знакомиться» общее для A9 и A10 и хранится в D.st('A10') */
  const jm = () => !!D.st('A10').justMeet;
  const JM_TEXT = 'подбор сделает упор на знакомства, досуг, спорт и семью';

  /* ---------- A8 Шаг 1 из 3: кто вы ---------- */
  function s8() {
    const s = D.st('A8');
    if (!s.init) {
      /* имя, телефон, e-mail и тариф — из билетной базы; сфера, подотрасль и масштаб уже есть в карточке бизнеса */
      const b0 = DEMO.biz || {};
      Object.assign(s, { init: true, name: ME.name, phone: ME.phone, email: ME.email, company: '', site: '', sphere: b0.sphere || '', sub: b0.sub || '', scale: b0.scale || '', comm: [], edit: false, tried: false, done: false });
    }
    return s;
  }
  const siteOk = v => /^(https?:\/\/)?([a-zа-яё0-9-]+\.)+[a-zа-яё]{2,}(\/\S*)?$/i.test(String(v).trim());
  function errs8(s) {
    const e = {};
    if (!s.name.trim()) e.name = 'Укажите имя';
    if (!s.company.trim()) e.company = 'Укажите компанию';
    if (!s.site.trim()) e.site = 'Укажите сайт компании, например example-company.ru';
    else if (!siteOk(s.site)) e.site = 'Похоже на опечатку: нужен адрес вида example-company.ru';
    if (!s.sphere) e.sphere = 'Выберите сферу из списка';
    if (!s.sub) e.sub = 'Выберите подотрасль';
    if (!s.scale) e.scale = 'Выберите диапазон масштаба';
    if (!s.comm.length) e.comm = 'Отметьте сообщества или «Не состою»';
    return e;
  }
  const LBL8 = { name: 'имя', company: 'компания', site: 'сайт', sphere: 'сфера', sub: 'подотрасль', scale: 'масштаб', comm: 'бизнес-сообщества' };
  const sum8 = e => { const k = Object.keys(e); return k.length ? 'Заполните обязательные поля: ' + k.map(x => LBL8[x]).join(', ') : ''; };
  const errBox = (key, e) => '<span class="err-msg" data-err="' + key + '"' + (e[key] ? '' : ' hidden') + '>' + esc(e[key] || '') + '</span>';

  function paint8(host) {
    const s = s8(), e = errs8(s);
    Object.keys(LBL8).forEach(k => host.querySelectorAll('[data-err="' + k + '"]').forEach(b => { b.textContent = e[k] || ''; b.hidden = !e[k]; }));
    [['#a8-name', 'name'], ['#a8-company', 'company'], ['#a8-site', 'site']].forEach(p => {
      const el = host.querySelector(p[0]); if (el) el.classList.toggle('err', !!e[p[1]]);
    });
    const pk = host.querySelector('.onb-pick'); if (pk) pk.classList.toggle('err', !!(e.sphere || e.sub));
    const sm = host.querySelector('[data-sum]');
    if (sm) { const t = sum8(e); sm.textContent = t; sm.hidden = !t; }
  }

  D.register('A8', {
    tab: null,
    meta: {
      title: 'A8 · Шаг 1 из 3: кто вы',
      role: 'Участник, диагностика',
      fr: ['FR-ONB-01', 'FR-ONB-02', 'FR-ONB-06', 'FR-ONB-12'],
      ac: ['AC-ONB-01', 'AC-ONB-02', 'AC-ONB-06', 'AC-ONB-12'],
      what: [
        'Полоса шагов «1 из 3». Карточка «Мы уже знаем это из вашего билета»: имя, телефон, e-mail и тариф предзаполнены и правятся кнопкой «Изменить».',
        'Обязательные поля: компания, сайт, сфера и подотрасль (17 сфер словаря, две ступени), масштаб (6 диапазонов), бизнес-сообщества (можно «Не состою»).',
        'Кнопка «Далее» не блокируется молча: при пустом обязательном поле показаны сообщения у полей и строка внизу, переход не происходит.',
        'Введённое сохраняется (D.st), при возврате с шага 2 поля на месте. Для показа есть ссылка «подставить данные демо-участника».'
      ],
      rules: [
        'Обязательны имя, компания, сайт, сфера, подотрасль, масштаб, бизнес-сообщества (D-45, FR-ONB-02); выбор «Не состою» считает поле заполненным.',
        'Масштаб по умолчанию виден только вам и используется подбором (D-47); значения — шесть диапазонов словаря v4 (TZ_05, 6.4).',
        'Список бизнес-сообществ заказчик не передал (O-17): в демо три варианта.',
        'Семейное положение и дети на этом шаге не спрашиваются: подтверждаются позже в «Усилить путь» (шаг 4).'
      ],
      depends: ['D-45', 'D-47', 'O-17', 'O-18']
    },
    html() {
      const s = s8();
      const e = s.tried ? errs8(s) : {};
      const kv = (k, v) => '<div class="onb-kv"><span class="cap">' + k + '</span><span class="v">' + v + '</span></div>';
      const ticket = '<div class="card onb-tk">' +
        '<div class="onb-tk-h">' + icon('ticket') + 'Мы уже знаем это из вашего билета</div>' +
        (s.edit
          ? '<div class="field"><label for="a8-name">Имя</label><input class="input' + (e.name ? ' err' : '') + '" id="a8-name" autocomplete="name" value="' + esc(s.name) + '">' + errBox('name', e) + '</div>' +
            '<div class="field"><label for="a8-phone">Телефон</label><input class="input" id="a8-phone" type="tel" value="' + esc(s.phone) + '"></div>' +
            '<div class="field"><label for="a8-email">E-mail</label><input class="input" id="a8-email" type="email" value="' + esc(s.email) + '"></div>' +
            kv('Тариф', D.tariffTag(ME.tariff))
          : kv('Имя', esc(s.name || '—')) + kv('Телефон', esc(s.phone || '—')) + kv('E-mail', esc(s.email || '—')) + kv('Тариф', D.tariffTag(ME.tariff)) + errBox('name', e)) +
        '<button class="btn btn-ghost btn-sm" style="align-self:flex-start;min-height:40px" data-act="a8-edit">' + (s.edit ? 'Готово' : 'Изменить') + '</button>' +
        '</div>';

      const scl = F.dict.SCALE.map(x => '<button class="chip' + (s.scale === x.id ? ' on' : '') + '" data-act="a8-scale" data-arg="' + x.id + '" aria-pressed="' + (s.scale === x.id) + '">' + esc(x.name) + '</button>').join('');
      const com = T.COMMUNITIES.map((c, i) => '<button class="chip' + (s.comm.includes(c) ? ' on' : '') + '" data-act="a8-comm" data-arg="' + i + '" aria-pressed="' + s.comm.includes(c) + '">' + esc(c) + '</button>').join('');

      return '<div class="scr">' +
        D.head({ back: 'A6', noBell: true, eyebrow: 'Шаг 1 из 3', title: 'Кто вы', sub: 'Несколько полей, чтобы подобрать людей и решения', paren: paren('около минуты') }) +
        progBar(1) +
        '<div class="onb-body">' + ticket +
        '<div class="field"><label for="a8-company">Компания</label><input class="input' + (e.company ? ' err' : '') + '" id="a8-company" autocomplete="organization" placeholder="Название компании" value="' + esc(s.company) + '">' + errBox('company', e) + '</div>' +
        '<div class="field"><label for="a8-site">Сайт компании</label><input class="input' + (e.site ? ' err' : '') + '" id="a8-site" type="text" inputmode="url" autocomplete="url" placeholder="example-company.ru" value="' + esc(s.site) + '">' + errBox('site', e) + '</div>' +
        '<div class="field"><span class="onb-lab">Сфера и подотрасль</span>' +
        '<button class="onb-pick' + (s.sphere ? '' : ' ph') + (e.sphere ? ' err' : '') + '" data-act="a8-sph-open"><span class="onb-pick-v">' + esc(s.sphere ? sphereName(s.sphere) : 'Выберите сферу') + '</span>' + icon('chevD') + '</button>' + errBox('sphere', e) +
        '<button class="onb-pick' + (s.sub ? '' : ' ph') + (e.sub ? ' err' : '') + '" style="margin-top:8px" data-act="a8-sub-open"><span class="onb-pick-v">' + esc(s.sub ? (sphereOf(s.sphere) ? sphereOf(s.sphere).subs.find(x => x.id === s.sub).name : '') : 'Выберите подотрасль') + '</span>' + icon('chevD') + '</button>' + errBox('sub', e) + '</div>' +
        '<div class="field"><span class="onb-lab">Масштаб бизнеса в год <span class="cap">· видите только вы, использует подбор</span></span><div class="onb-chips">' + scl + '</div>' + errBox('scale', e) + '</div>' +
        '<div class="field"><span class="onb-lab">Бизнес-сообщества <span class="cap">· можно несколько</span></span><div class="onb-chips">' + com + '</div>' + errBox('comm', e) + '</div>' +
        '<button class="onb-lnk" data-act="a8-demo"><span>Для показа: подставить данные демо-участника</span></button>' +
        '<div class="onb-end"></div></div>' +
        '<div class="onb-foot">' +
        '<div class="onb-err" data-sum' + (s.tried && sum8(e) ? '' : ' hidden') + '>' + esc(sum8(e)) + '</div>' +
        '<button class="btn btn-primary btn-block" data-act="a8-next">Далее: цель</button>' +
        '</div></div>';
    },
    mount(host) {
      const s = s8();
      [['#a8-name', 'name'], ['#a8-phone', 'phone'], ['#a8-email', 'email'], ['#a8-company', 'company'], ['#a8-site', 'site']].forEach(p => {
        const el = host.querySelector(p[0]);
        if (el) el.addEventListener('input', () => { s[p[1]] = el.value; if (s.tried) paint8(host); });
      });
    }
  });
  D.action('a8-edit', () => { const s = s8(); s.edit = !s.edit; rr(); });
  D.action('a8-scale', el => { const s = s8(); s.scale = el.dataset.arg; rr(); });
  D.action('a8-comm', el => {
    const s = s8(), v = T.COMMUNITIES[+el.dataset.arg], none = T.COMMUNITIES[0];
    if (v === none) s.comm = s.comm.includes(none) ? [] : [none];
    else { s.comm = s.comm.filter(x => x !== none); const i = s.comm.indexOf(v); if (i >= 0) s.comm.splice(i, 1); else s.comm.push(v); }
    rr();
  });
  D.action('a8-sph-open', () => {
    const s = s8();
    D.openSheet('<div class="onb-sheet"><div class="onb-sheet-h"><div class="sheet-title">Сфера</div><button class="icon-btn" data-act="sheet-close" aria-label="Закрыть">' + icon('x') + '</button></div>' +
      '<div class="cap" style="margin-bottom:6px">Один вариант из ' + F.dict.SPHERES.length + '</div>' +
      '<div class="onb-opts">' + F.dict.SPHERES.map(sp =>
        '<button class="onb-opt' + (sp.id === s.sphere ? ' on' : '') + '" data-act="a8-sph" data-arg="' + sp.id + '"><span>' + esc(sp.name) + '</span>' + (sp.id === s.sphere ? icon('check') : '') + '</button>').join('') + '</div></div>');
  });
  D.action('a8-sph', el => {
    const s = s8(), id = el.dataset.arg;
    if (s.sphere !== id) { s.sphere = id; s.sub = ''; }
    D.closeSheet(); rr();
  });
  D.action('a8-sub-open', () => {
    const s = s8(), sp = sphereOf(s.sphere);
    if (!sp) { D.toast('Сначала выберите сферу'); return; }
    D.openSheet('<div class="onb-sheet"><div class="onb-sheet-h"><div class="sheet-title">Подотрасль · ' + esc(sp.name) + '</div><button class="icon-btn" data-act="sheet-close" aria-label="Закрыть">' + icon('x') + '</button></div>' +
      '<div class="onb-opts">' + sp.subs.map(sub =>
        '<button class="onb-opt' + (sub.id === s.sub ? ' on' : '') + '" data-act="a8-sub" data-arg="' + sub.id + '"><span>' + esc(sub.name) + '</span>' + (sub.id === s.sub ? icon('check') : '') + '</button>').join('') + '</div></div>');
  });
  D.action('a8-sub', el => { s8().sub = el.dataset.arg; D.closeSheet(); rr(); });
  D.action('a8-demo', () => { fillDemo(false); D.toast('Данные демо-участника подставлены'); rr(); });
  D.action('a8-next', () => {
    const s = s8(), e = errs8(s);
    if (Object.keys(e).length) {
      s.tried = true;
      rr();
      const bad = document.querySelector('.scr-host .err-msg:not([hidden])');
      if (bad) bad.scrollIntoView({ block: 'center' });
      return;
    }
    s.tried = false; s.done = true;
    push8();
    location.hash = '#/A9';
  });

  /* ---------- A8P Шаг 1 из 5: профиль человека (RW-PROF-03/04/05, RW-ONB-05) ----------
     Имя, город, фото (образец без загрузки), хобби (~19 значений kind:other + «Своё…»),
     спорт (11 значений kind:sport), экспертиза до пяти (задачи, сферы или своё),
     блок семьи — только при выбранном блоке family. Запись — сразу через PS.set;
     минимум шага: имя и одно хобби, недостающее подсказывает нижняя кнопка. */
  const hobbyOf = kind => (F.dict && F.dict.HOBBIES ? F.dict.HOBBIES.filter(h => h.kind === kind) : []);
  const hasHobby = () => (ME.hobbies || []).length + (ME.hobbiesCustom || []).filter(Boolean).length > 0;
  function s8p() {
    const s = D.st('A8P');
    if (!s.init) { Object.assign(s, { init: true, cust: {}, tried: false }); }
    return s;
  }
  const cust8p = g => { const s = s8p(); s.cust[g] = s.cust[g] || { open: false, closed: false, v: '' }; return s.cust[g]; };
  const toggleArr = (arr, v, on) => {
    const a = (arr || []).slice(), i = a.indexOf(v);
    if (on && i < 0) { a.push(v); }
    if (!on && i >= 0) { a.splice(i, 1); }
    return a;
  };
  /* экспертиза: id задач словаря, названия сфер или свой текст — всё в ME.expertise (до 5) */
  const expIsCustom = v => {
    const tasks = F.dict.TASKS || [], sph = F.dict.SPHERES || [];
    return !tasks.some(t => t.id === v) && !sph.some(s => s.name === v);
  };
  const expCustoms = () => (ME.expertise || []).filter(expIsCustom);
  const a8pMissing = () => {
    const m = [];
    const s = D.st('A8P');
    if (!String(ME.name || '').trim()) { m.push('имя'); }
    const hobbyDraft = (s.cust && s.cust.hobbies && s.cust.hobbies.v || '').trim();
    if (!hasHobby() && !hobbyDraft) { m.push('одно хобби'); }
    return m;
  };
  function commitCustom8p(g) {
    const c = cust8p(g), v = (c.v || '').trim();
    if (g === 'hobbies') {
      const rest = (ME.hobbiesCustom || []).slice(1);
      PS.set('hobbiesCustom', v ? [v].concat(rest) : rest);
    } else if (g === 'sports') {
      const rest = (ME.sportsCustom || []).slice(1);
      PS.set('sportsCustom', v ? [v].concat(rest) : rest);
    } else if (g === 'expertise') {
      const base = (ME.expertise || []).filter(x => !expIsCustom(x));
      PS.set('expertise', v ? base.concat([v]) : base);
    }
  }
  function paint8pFoot(host) {
    const miss = a8pMissing();
    const btn = host.querySelector('.u4-foot .btn-primary');
    if (!btn) { return; }
    if (miss.length) {
      btn.setAttribute('aria-disabled', 'true'); btn.setAttribute('data-u4', 'miss');
      btn.setAttribute('data-miss', miss.join('|')); btn.removeAttribute('data-act');
    } else {
      btn.removeAttribute('aria-disabled'); btn.removeAttribute('data-u4');
      btn.removeAttribute('data-miss'); btn.setAttribute('data-act', 'a8p-next');
    }
  }
  D.register('A8P', {
    tab: null,
    meta: {
      title: 'A8P · Шаг 1 из 5: профиль человека',
      role: 'Участник, анкета',
      fr: ['FR-ONB-03', 'FR-PROF-02'],
      ac: ['AC-ONB-04', 'AC-PROF-01'],
      what: [
        'Имя, город, фото (образец без загрузки), хобби из списка или своё, спорт, экспертиза до пяти тем.',
        'Блок семьи показывается только при выбранном блоке «Семья и дети» на экране «Привет».',
        'Каждый раздел имеет строку «зачем» с листом «Как мы используем эти данные»; значения пишутся сразу.'
      ],
      rules: [
        'Минимум шага: имя и хотя бы одно хобби (RW-ONB-05); остальное можно дополнить позже.',
        '«Своё…» — до 40 знаков; хобби — около 19 значений kind:other, спорт — 11 значений kind:sport из FIX.DICT.',
        'Экспертиза — до пяти: задачи словаря, сферы или свой текст (RW-PROF-05).'
      ],
      depends: ['D-45', 'D-66']
    },
    html() {
      obStep('A8P');
      const miss = a8pMissing();
      const blocks = ME.blocks || [];
      const famOn = blocks.indexOf('family') >= 0;
      const sportTag = blocks.indexOf('sport') >= 0 ? ' ' + tag('из блоков', 'accent') : '';
      const pillItems = (kind, sel) => hobbyOf(kind).map(h => ({ id: h.id, label: h.name, on: (sel || []).indexOf(h.id) >= 0 }));
      const expItems = [];
      (F.dict.TASKS || []).forEach(t => expItems.push({ id: t.id, label: t.short || t.name, on: (ME.expertise || []).indexOf(t.id) >= 0 }));
      (F.dict.SPHERES || []).forEach(sp => expItems.push({ id: 'sph:' + sp.id, label: 'Сфера: ' + sp.name, on: (ME.expertise || []).indexOf(sp.name) >= 0 }));
      const custVal = g => {
        const c = cust8p(g);
        if (c.v) { return c.v; }
        if (g === 'hobbies') { return (ME.hobbiesCustom || [])[0] || ''; }
        if (g === 'sports') { return (ME.sportsCustom || [])[0] || ''; }
        if (g === 'expertise') { return expCustoms()[0] || ''; }
        return '';
      };
      /* поле «Своё…» открыто вручную или показывает сохранённое значение, пока его не закрыли */
      const custOn = g => { const c = cust8p(g); return c.open || (!!custVal(g) && !c.closed); };
      const pills = (gid, items, max, customG) => UI4.pills({
        id: gid, items: items,
        max: max, count: max ? (ME.expertise || []).length : null,
        custom: customG ? { label: 'Своё…', value: custVal(customG), maxLen: 40, on: custOn(customG), hint: 'До 40 знаков' } : null
      });
      const sec = (t, wid, inner, extra) =>
        '<div class="sec-title">' + esc(t) + (extra || '') + '</div>' + UI4.why(wid) + inner;
      return '<div class="scr">' +
        UI4.stepHead({ back: 'A4C', step: 1, total: 5, title: 'Профиль человека', sub: 'Пара минут — и подбор уже знает вас' }) +
        '<div class="onb-body">' +
        '<div class="field"><label for="a8p-name">Имя <span class="cap">· обязательно</span></label>' +
        '<input class="input" id="a8p-name" autocomplete="name" placeholder="Как к вам обращаться" value="' + esc(ME.name || '') + '">' +
        UI4.why('name') + '</div>' +
        '<div class="field"><label for="a8p-city">Город <span class="cap">· необязательно</span></label>' +
        '<input class="input" id="a8p-city" placeholder="Москва" value="' + esc(ME.city || '') + '">' +
        UI4.why('city') + '</div>' +
        '<div class="field"><span class="onb-lab">Фото <span class="cap">· необязательно</span></span>' +
        '<div class="row" style="gap:12px;align-items:center"><span class="u4-card-ic" style="width:44px;height:44px;border-radius:12px;display:flex;align-items:center;justify-content:center;background:var(--surface-2);color:var(--ink-dim)">' + icon('user') + '</span>' +
        '<div class="grow"><div class="r-title" style="font-size:14px">Фото участника</div><div class="r-sub">В демо не загружается — добавите в профиле</div></div></div>' +
        UI4.why('photo') + '</div>' +
        sec('Хобби и увлечения', 'hobbies', pills('hobbies', pillItems('other', ME.hobbies), null, 'hobbies')) +
        sec('Спорт' + sportTag, 'sports', pills('sports', pillItems('sport', ME.sports), null, 'sports')) +
        sec('Экспертиза', 'expertise', pills('expertise', expItems, 5, 'expertise')) +
        (famOn ? sec('Семья и дети', 'family',
          '<div class="onb-lab" style="margin:2px 0 6px">Семейное положение</div><div class="onb-chips">' +
          ['Женат/замужем', 'Не женат/не замужем'].map(v => '<button class="chip' + (ME.family === v ? ' on' : '') + '" data-act="a8p-fam" data-arg="' + esc(v) + '">' + esc(v) + '</button>').join('') + '</div>' +
          '<div class="onb-lab" style="margin:10px 0 6px">Дети</div><div class="onb-chips">' +
          ['Нет', '1 ребёнок', '2 ребёнка', '3+ детей'].map(v => '<button class="chip' + (ME.kids === v ? ' on' : '') + '" data-act="a8p-kids" data-arg="' + esc(v) + '">' + esc(v) + '</button>').join('') + '</div>') : '') +
        (D.datingRow ? D.datingRow() : '') +
        '<div class="onb-end"></div></div>' +
        UI4.stepFoot({ label: 'Далее', act: 'a8p-next', disabled: miss.length > 0, missing: miss,
          hint: miss.length ? 'Для подбора нужны имя и хотя бы одно хобби' : 'Дополнить можно позже в профиле' }) +
        '</div>';
    },
    mount(host) {
      obStep('A8P');
      if (UI4) {
        UI4.mount(host, {
          onPill: (g, id, on) => {
            if (g === 'hobbies') { PS.set('hobbies', toggleArr(ME.hobbies, id, on)); }
            else if (g === 'sports') { PS.set('sports', toggleArr(ME.sports, id, on)); }
            else if (g === 'expertise') {
              const v = id.indexOf('sph:') === 0 ? dictName('SPHERES', id.slice(4)) : id;
              PS.set('expertise', toggleArr(ME.expertise, v, on));
            }
            paint8pFoot(host); rr();
          },
          onCustom: (g, el) => {
            /* UI4 передаёт элемент кнопки: .on = поле сейчас открыто/показывает значение */
            const wasOn = !!(el && el.classList && el.classList.contains('on'));
            const c = cust8p(g);
            if (wasOn) {
              commitCustom8p(g);
              c.open = false; c.closed = true;
            } else {
              c.open = true; c.closed = false;
              if (!c.v) {
                if (g === 'hobbies') { c.v = (ME.hobbiesCustom || [])[0] || ''; }
                else if (g === 'sports') { c.v = (ME.sportsCustom || [])[0] || ''; }
                else if (g === 'expertise') { c.v = expCustoms()[0] || ''; }
              }
            }
            rr();
          },
          onCustomInput: (g, v) => {
            cust8p(g).v = v;
            if (g === 'hobbies' || g === 'sports') { commitCustom8p(g); }
            paint8pFoot(host);
          },
          canAdd: g => g !== 'expertise' || (ME.expertise || []).length < 5,
          limitText: () => 'Можно выбрать не больше 5 тем'
        });
      }
      const bind = (sel, fn) => { const el = host.querySelector(sel); if (el) { el.addEventListener('input', () => fn(el.value)); } };
      bind('#a8p-name', v => { PS.set('name', v); paint8pFoot(host); });
      bind('#a8p-city', v => { PS.set('city', v); });
      paint8pFoot(host);
    }
  });
  D.action('a8p-fam', el => { PS.set('family', ME.family === el.dataset.arg ? '' : el.dataset.arg); rr(); });
  D.action('a8p-kids', el => { PS.set('kids', ME.kids === el.dataset.arg ? '' : el.dataset.arg); rr(); });
  D.action('a8p-next', () => {
    ['hobbies', 'sports', 'expertise'].forEach(commitCustom8p);
    const miss = a8pMissing();
    if (miss.length) { D.toast('Сначала заполните: ' + miss.join(', '), 3400); return; }
    const name = String(ME.name || '').trim(), parts = name.split(/\s+/);
    ME.first = parts[0];
    ME.patronymic = parts.length === 2 ? parts[1] + ' ' + parts[0] : name;
    obDone('A8P'); obStep('A8B');
    location.hash = '#/A8B';
  });

  /* ---------- A8B Шаг 2 из 5: карточки бизнеса (RW-PROF-01/02/07, 6.5) ----------
     От одной до пяти карточек, одна основная; поля и обязательность — таблица 6.5,
     видимость по умолчанию уже в ME.visibility (масштаб, численность, ИНН — «только вы»).
     Сфера и подотрасль — два связанных листа; «Другое» — поле текста. ИНН — подсказка
     из фикстуры FIX.INN_HINTS без сети. «Продукты и услуги» — только при блоке kt. */
  function s8b() {
    const s = D.st('A8B');
    if (!s.init) { Object.assign(s, { init: true, card: 0, tried: false, lastDel: null }); }
    return s;
  }
  function bizAt(i) { return (ME.businesses || [])[i] || null; }
  function bizSet(i, k, v) { const b = bizAt(i); if (b) { b[k] = v; } }
  function newBiz() {
    return { id: 'b' + Date.now().toString(36), name: '', site: '', inn: '', sphere: '', sub: '', subCustom: '',
      scale: '', headcount: '', stage: '', role: '', geoNow: [], geoPlan: [], model: [], segment: [], products: [], main: false };
  }
  function ensureMain() {
    const bs = ME.businesses || [];
    if (bs.length && !bs.some(b => b.main)) { bs[0].main = true; }
  }
  const cardOk = b => !!(b && String(b.name || '').trim() && b.sphere && b.scale && b.role && (String(b.site || '').trim() || String(b.inn || '').trim()));
  const BIZ_MISS_LBL = { name: 'название', siteinn: 'сайт или ИНН', sphere: 'сфера', scale: 'масштаб', role: 'роль' };
  function bizMissing(b) {
    const m = [];
    if (!b || !String(b.name || '').trim()) { m.push('name'); }
    if (!b || !(String(b.site || '').trim() || String(b.inn || '').trim())) { m.push('siteinn'); }
    if (!b || !b.sphere) { m.push('sphere'); }
    if (!b || !b.scale) { m.push('scale'); }
    if (!b || !b.role) { m.push('role'); }
    return m;
  }
  const a8bMissing = () => {
    const bs = ME.businesses || [];
    if (bs.some(cardOk)) { return []; }
    return bizMissing(bizAt(s8b().card)).map(k => BIZ_MISS_LBL[k]);
  };
  const B8B_SINGLE = { 'b-scale': 'scale', 'b-headcount': 'headcount', 'b-stage': 'stage', 'b-role': 'role' };
  const B8B_MULTI = { 'b-geonow': 'geoNow', 'b-geoplan': 'geoPlan', 'b-model': 'model', 'b-segment': 'segment' };
  function paint8bFoot(host) {
    const miss = a8bMissing();
    const btn = host.querySelector('.u4-foot .btn-primary');
    if (!btn) { return; }
    if (miss.length) {
      btn.setAttribute('aria-disabled', 'true'); btn.setAttribute('data-u4', 'miss');
      btn.setAttribute('data-miss', miss.join('|')); btn.removeAttribute('data-act');
    } else {
      btn.removeAttribute('aria-disabled'); btn.removeAttribute('data-u4');
      btn.removeAttribute('data-miss'); btn.setAttribute('data-act', 'a8b-next');
    }
  }
  const dictItems = (kind, val, multi) => (F.dict[kind] || []).map(d => ({
    id: d.id, label: d.name, on: multi ? (val || []).indexOf(d.id) >= 0 : val === d.id
  }));
  D.register('A8B', {
    tab: null,
    meta: {
      title: 'A8B · Шаг 2 из 5: карточки бизнеса',
      role: 'Участник, анкета',
      fr: ['FR-PROF-10', 'FR-ONB-04'],
      ac: ['AC-PROF-01', 'AC-ONB-04'],
      what: [
        'От одной до пяти карточек дела, одна основная; поля и обязательность — таблица 6.5.',
        'Сайт или ИНН (одно из двух), сфера и подотрасль двумя связанными листами, «Другое» — поле текста.',
        'Масштаб — шесть диапазонов, численность — пять, стадия, роль, география, модель и сегмент; «Продукты и услуги» при блоке «КипяТОЛК и решения».'
      ],
      rules: [
        'Видимость по умолчанию: масштаб, численность и ИНН — «только вы», остальное — «все участники» (RW-PROF-07).',
        'Подсказка по ИНН — из фикстуры вымышленных компаний, без сети; ИНН другим не показывается.',
        'Удаление карточки — с тостом «Отменить»; без обязательных полей карточка не считается заполненной (RW-PROF-02).'
      ],
      depends: ['D-13', 'D-66']
    },
    html() {
      obStep('A8B');
      ensureMain();
      const s = s8b();
      const bs = ME.businesses || [];
      const b = bizAt(s.card) || newBiz();
      const kt = (ME.blocks || []).indexOf('kt') >= 0;
      const sp = sphereOf(b.sphere);
      const subCustomOn = b.sphere === 'other' || b.sub === 'other';
      const subEntry = sp && b.sub && b.sub !== 'other' ? (sp.subs || []).find(x => x.id === b.sub) : null;
      const subLbl = b.sub === 'other' ? 'Другое' + (b.subCustom ? ': ' + b.subCustom : '')
        : (subEntry ? subEntry.name : '');
      const field = (id, label, opts) =>
        '<div class="field"><label for="a8b-' + id + '">' + esc(label) + (opts.cap ? ' <span class="cap">' + esc(opts.cap) + '</span>' : '') + '</label>' +
        '<input class="input" id="a8b-' + id + '" data-a8b-f="' + id + '" value="' + esc(opts.val || '') + '" placeholder="' + esc(opts.ph || '') + '">' +
        (opts.why ? UI4.why(opts.why) : '') + (opts.hint ? '<span class="hint">' + esc(opts.hint) + '</span>' : '') + '</div>';
      const pickBtn = (act, val, ph, whyId) =>
        '<button class="onb-pick' + (val ? '' : ' ph') + '" data-act="' + act + '"><span class="onb-pick-v">' + esc(val || ph) + '</span>' + icon('chevD') + '</button>' +
        (whyId ? UI4.why(whyId) : '');
      const sec = (t, inner) => '<div class="sec-title" style="margin-top:14px">' + esc(t) + '</div>' + inner;
      const cards = bs.map((cb, i) =>
        '<button class="chip' + (i === s.card ? ' on' : '') + '" data-act="a8b-card" data-arg="' + i + '">' +
        (i + 1) + '. ' + (cb.main ? 'Основная · ' : '') + esc(String(cb.name || 'Без названия').slice(0, 18)) + '</button>').join('');
      return '<div class="scr">' +
        UI4.stepHead({ back: 'A8P', step: 2, total: 5, title: 'Карточки бизнеса', sub: 'От одного до пяти дел; одна — основная' }) +
        '<div class="onb-body">' +
        '<div class="onb-chips" style="margin-bottom:8px">' + cards +
        (bs.length < 5 ? '<button class="chip" data-act="a8b-add">+ Дело</button>' : '<span class="cap">Не больше пяти карточек</span>') + '</div>' +
        field('name', 'Название', { val: b.name, ph: 'Название компании', cap: '· обязательно', why: 'company' }) +
        field('site', 'Сайт', { val: b.site, ph: 'example-company.ru', cap: '· одно из двух с ИНН', why: 'site' }) +
        field('inn', 'ИНН', { val: b.inn, ph: '10 или 12 цифр', cap: '· только вы', hint: 'По ИНН подставим название и сферу (демо)', why: 'inn' }) +
        '<div class="field"><span class="onb-lab">Сфера и подотрасль <span class="cap">· сфера обязательна</span></span>' +
        pickBtn('a8b-sph-open', b.sphere ? sphereName(b.sphere) : '', 'Выберите сферу', 'sphere') +
        (b.sphere === 'other' ? '' : '<div style="margin-top:8px">' + pickBtn('a8b-sub-open', subLbl, 'Выберите подотрасль', 'sub') + '</div>') +
        (subCustomOn ? field('subCustom', 'Опишите сферу или подотрасль', { val: b.subCustom, ph: 'Свой вариант', cap: '· до 60 знаков' }) : '') +
        '</div>' +
        sec('Масштаб и команда', UI4.pills({ id: 'b-scale', title: 'Масштаб бизнеса в год · только вы', items: dictItems('SCALE', b.scale, false) }) +
          UI4.pills({ id: 'b-headcount', title: 'Численность команды · только вы', items: dictItems('HEADCOUNT', b.headcount, false) })) +
        sec('Стадия и роль', UI4.pills({ id: 'b-stage', title: 'Стадия', items: dictItems('STAGES', b.stage, false) }) +
          UI4.pills({ id: 'b-role', title: 'Роль · обязательно', items: dictItems('ROLES', b.role, false) })) +
        sec('География и планы', UI4.pills({ id: 'b-geonow', title: 'Где работаю сейчас', items: dictItems('GEO_NOW', b.geoNow, true) }) +
          UI4.pills({ id: 'b-geoplan', title: 'Куда расширяюсь', items: dictItems('GEO_PLAN', b.geoPlan, true) })) +
        sec('Модель и сегмент клиентов', UI4.pills({ id: 'b-model', title: 'Модель', items: dictItems('MODELS', b.model, true) }) +
          UI4.pills({ id: 'b-segment', title: 'Сегмент', items: dictItems('SEGMENTS', b.segment, true) })) +
        (kt ? field('products', 'Продукты и услуги', { val: (b.products || []).join(', '), ph: 'Через запятую: складская логистика, фулфилмент', cap: '· необязательно · все участники', hint: 'Чтобы вас находили в КипяТОЛК' }) : '') +
        '<div class="onb-chips" style="margin-top:14px">' +
        (!b.main ? '<button class="chip" data-act="a8b-main" data-arg="' + s.card + '">Сделать основным</button>' : '') +
        (bs.length > 1 ? '<button class="chip" data-act="a8b-del">Удалить карточку</button>' : '') + '</div>' +
        '<div class="onb-end"></div></div>' +
        UI4.stepFoot({ label: 'Далее', act: 'a8b-next', disabled: a8bMissing().length > 0, missing: a8bMissing(),
          hint: 'Обязательные поля карточки: название, сайт или ИНН, сфера, масштаб, роль' }) +
        '</div>';
    },
    mount(host) {
      obStep('A8B');
      ensureMain();
      if (UI4) {
        UI4.mount(host, {
          onPill: (g, id, on) => {
            const i = s8b().card, b = bizAt(i); if (!b) { return; }
            if (B8B_SINGLE[g]) { bizSet(i, B8B_SINGLE[g], on ? id : ''); }
            else if (B8B_MULTI[g]) {
              const k = B8B_MULTI[g], a = (b[k] || []).slice(), ix = a.indexOf(id);
              if (on && ix < 0) { a.push(id); }
              if (!on && ix >= 0) { a.splice(ix, 1); }
              b[k] = a;
            }
            paint8bFoot(host); rr();
          },
          canAdd: () => true
        });
      }
      host.querySelectorAll('[data-a8b-f]').forEach(el => {
        el.addEventListener('input', () => {
          const i = s8b().card, k = el.dataset.a8bF;
          if (k === 'inn') {
            const digits = el.value.replace(/\D/g, '').slice(0, 12);
            if (digits !== el.value) { el.value = digits; }
            bizSet(i, 'inn', digits);
            const hit = (F.INN_HINTS || []).find(h => h.inn === digits);
            const b = bizAt(i);
            if (hit && b && digits.length >= 10) {
              let filled = [];
              if (!String(b.name || '').trim()) { b.name = hit.name; filled.push('название'); }
              if (!b.sphere) { b.sphere = hit.sphere; b.sub = hit.sub || ''; filled.push('сферу'); }
              else if (!b.sub && hit.sub) { b.sub = hit.sub; filled.push('подотрасль'); }
              if (filled.length) { D.toast('Подставили по ИНН: ' + filled.join(', ') + ' (демо)'); rr(); return; }
            }
          } else if (k === 'products') {
            bizSet(i, 'products', el.value.split(',').map(x => x.trim()).filter(Boolean));
          } else if (k === 'subCustom') {
            bizSet(i, 'subCustom', el.value.slice(0, 60));
          } else {
            bizSet(i, k, el.value);
          }
          paint8bFoot(host);
        });
      });
      paint8bFoot(host);
    }
  });
  D.action('a8b-card', el => { s8b().card = +el.dataset.arg; rr(); });
  D.action('a8b-add', () => {
    const bs = ME.businesses || (ME.businesses = []);
    if (bs.length >= 5) { D.toast('Не больше пяти карточек'); return; }
    const nb = newBiz();
    if (!bs.length) { nb.main = true; }
    bs.push(nb);
    s8b().card = bs.length - 1;
    rr();
  });
  D.action('a8b-main', el => {
    const i = +el.dataset.arg;
    (ME.businesses || []).forEach((b, j) => { b.main = j === i; });
    rr();
  });
  D.action('a8b-del', () => {
    const s = s8b(), bs = ME.businesses || [];
    if (bs.length <= 1) { D.toast('Нужна хотя бы одна карточка'); return; }
    const i = Math.min(s.card, bs.length - 1), removed = bs.splice(i, 1)[0];
    ensureMain();
    s.lastDel = { b: removed, i: i };
    s.card = Math.min(i, bs.length - 1);
    D.toast('Карточка удалена', 6000, { act: 'a8b-undo', label: 'Отменить' });
    rr();
  });
  D.action('a8b-undo', () => {
    const s = s8b();
    if (!s.lastDel) { return; }
    const bs = ME.businesses || (ME.businesses = []);
    bs.splice(Math.min(s.lastDel.i, bs.length), 0, s.lastDel.b);
    ensureMain();
    s.card = bs.indexOf(s.lastDel.b);
    s.lastDel = null;
    rr();
  });
  D.action('a8b-sph-open', () => {
    const b = bizAt(s8b().card); if (!b) { return; }
    D.openSheet('<div class="onb-sheet"><div class="onb-sheet-h"><div class="sheet-title">Сфера</div><button class="icon-btn" data-act="sheet-close" aria-label="Закрыть">' + icon('x') + '</button></div>' +
      '<div class="cap" style="margin-bottom:6px">Один вариант из ' + (F.dict.SPHERES || []).length + '</div>' +
      '<div class="onb-opts">' + (F.dict.SPHERES || []).map(sp =>
        '<button class="onb-opt' + (sp.id === b.sphere ? ' on' : '') + '" data-act="a8b-sph" data-arg="' + sp.id + '"><span>' + esc(sp.name) + '</span>' + (sp.id === b.sphere ? icon('check') : '') + '</button>').join('') + '</div></div>');
  });
  D.action('a8b-sph', el => {
    const b = bizAt(s8b().card); if (!b) { return; }
    b.sphere = el.dataset.arg; b.sub = ''; b.subCustom = '';
    D.closeSheet(); rr();
  });
  D.action('a8b-sub-open', () => {
    const b = bizAt(s8b().card); if (!b) { return; }
    const sp = sphereOf(b.sphere);
    if (!sp) { D.toast('Сначала выберите сферу'); return; }
    const opts = (sp.subs || []).map(sub =>
      '<button class="onb-opt' + (sub.id === b.sub ? ' on' : '') + '" data-act="a8b-sub" data-arg="' + sub.id + '"><span>' + esc(sub.name) + '</span>' + (sub.id === b.sub ? icon('check') : '') + '</button>').join('');
    const other = '<button class="onb-opt' + (b.sub === 'other' ? ' on' : '') + '" data-act="a8b-sub" data-arg="other"><span>Другое — свой вариант</span>' + (b.sub === 'other' ? icon('check') : '') + '</button>';
    D.openSheet('<div class="onb-sheet"><div class="onb-sheet-h"><div class="sheet-title">Подотрасль · ' + esc(sp.name) + '</div><button class="icon-btn" data-act="sheet-close" aria-label="Закрыть">' + icon('x') + '</button></div>' +
      '<div class="onb-opts">' + opts + other + '</div></div>');
  });
  D.action('a8b-sub', el => {
    const b = bizAt(s8b().card); if (!b) { return; }
    b.sub = el.dataset.arg;
    if (b.sub !== 'other') { b.subCustom = ''; }
    D.closeSheet(); rr();
  });
  D.action('a8b-next', () => {
    const bs = ME.businesses || [];
    if (!bs.some(cardOk)) {
      const miss = a8bMissing();
      D.toast('Сначала заполните: ' + miss.join(', '), 3400);
      s8b().tried = true; rr();
      return;
    }
    obDone('A8B'); obStep('A9');
    location.hash = '#/A9';
  });

  /* ---------- A9 Шаг 3 из 5: цель на год ---------- */
  function s9() {
    const s = D.st('A9');
    if (!s.init) Object.assign(s, { init: true, tasks: [], main: null, phrases: {}, limit: false, tried: false, done: false });
    return s;
  }
  /* две ступени: большая цель (GOALS), затем задача внутри неё (TASKS); всего до трёх задач, одна главная */
  function pickTask(sheet, id) {
    const s = s9(), i = s.tasks.indexOf(id);
    s.limit = false; s.tried = false;
    if (i >= 0) { s.tasks.splice(i, 1); if (s.main === id) s.main = s.tasks[0] || null; }
    else if (s.tasks.length >= 3) s.limit = true;
    else { s.tasks.push(id); if (!s.main) s.main = id; }
    D.closeSheet(); rr();
  }
  function goalSheet(goalId) {
    const s = s9(), g = F.dict.GOALS.find(x => x.id === goalId), tasks = F.dict.tasksOfGoal(goalId);
    if (!g || !tasks.length) return;
    D.openSheet('<div class="onb-sheet"><div class="onb-sheet-h"><div class="sheet-title">' + esc(g.name) + '</div><button class="icon-btn" data-act="sheet-close" aria-label="Закрыть">' + icon('x') + '</button></div>' +
      '<div class="cap" style="margin-bottom:6px">' + esc(g.name) + ' · выбрано ' + s.tasks.length + ' из 3</div>' +
      '<div class="onb-opts">' + tasks.map(t => {
        const on = s.tasks.includes(t.id);
        return '<button class="onb-opt' + (on ? ' on' : '') + '" data-act="a9-task" data-arg="' + t.id + '"><span>' + esc(t.name) + '</span><span class="cap">' + esc(t.hint) + '</span>' + (on ? icon('check') : '') + '</button>';
      }).join('') + '</div></div>');
  }
  D.register('A9', {
    tab: null,
    meta: {
      title: 'A9 · Шаг 3 из 5: цель',
      role: 'Участник, диагностика',
      fr: ['FR-ONB-04', 'FR-ONB-01'],
      ac: ['AC-ONB-04', 'AC-ONB-12'],
      what: [
        'Вопрос «Что главное в этом году?»: сначала большая цель (шесть направлений словаря v4), затем задача внутри неё.',
        'До трёх задач; у выбранной задачи можно сделать главной (первая выбранная становится главной сама).',
        'Переключатель «Просто знакомиться» сверху: он снимает обязательность задачи на 30–90 дней (A10), цель на год остаётся обязательной (D-45).',
        'У каждой выбранной задачи — формулировка до 140 знаков с примером-подсказкой из словаря.',
        'Состояния: ничего не выбрано (кнопка неактивна, подсказка), четвёртая задача (сообщение «до трёх»), выбрано «Просто знакомиться».'
      ],
      rules: [
        'Цели, задачи и их тексты — словарь FIX.DICT (TZ_05, разделы 6.1–6.2).',
        'При выборе четвёртой задачи она не сохраняется, предлагается снять одну (FR-ONB-04).',
        '«Просто знакомиться» — отметка, а не задача: цель на год всё равно обязательна; режим влияет на запрос A10 и вес окружения в подборе.',
        'Цели правятся позже в «Цели и запросы» (L8) и пересчитывают путь.'
      ],
      depends: ['D-45']
    },
    html() {
      const s = s9(), j = jm();
      /* выбранные задачи: название, «главная», формулировка до 140 знаков с примером из словаря */
      const rows = s.tasks.map(id => {
        const t = taskOf(id);
        if (!t) return '';
        const ph = (s.phrases || {})[id] || '';
        return '<div class="onb-phrase"><div class="onb-phrase-h"><span class="grow onb-dom-t">' + esc(t.name) + '</span>' +
          (s.main === id ? tag('главная', 'fill')
            : '<button class="onb-lnk" data-act="a9-main" data-arg="' + id + '"><span>Сделать главной</span></button>') +
          '<button class="icon-btn" data-act="a9-task" data-arg="' + id + '" aria-label="Убрать задачу ' + esc(t.name) + '">' + icon('x') + '</button></div>' +
          '<input class="input" data-ph="' + id + '" maxlength="140" placeholder="' + esc(t.hint || 'Ваша формулировка') + '" value="' + esc(ph) + '">' +
          '<span class="counter">' + ph.length + ' / 140</span></div>';
      }).join('');
      const cards = F.dict.GOALS.map(g => {
        const ts = F.dict.tasksOfGoal(g.id);
        const n = s.tasks.filter(id => ts.some(t => t.id === id)).length;
        return '<div class="onb-dom' + (n ? ' on' : '') + '">' +
          '<button class="onb-dom-btn" data-act="a9-goal" data-arg="' + g.id + '" aria-pressed="' + !!n + '">' +
          '<span class="onb-ck">' + icon('check') + '</span>' +
          '<span class="grow"><span class="onb-dom-t">' + esc(g.name) + '</span><span class="onb-dom-d">Задачи: ' + ts.map(t => esc(t.short || t.name)).join(', ') + '</span></span>' +
          (n ? '<span class="cap">' + n + ' из ' + ts.length + '</span>' : '') + '</button>' +
          '</div>';
      }).join('');
      return '<div class="scr">' +
        UI4.stepHead({ back: 'A8B', step: 3, total: 5, title: 'Цель на год', sub: 'До трёх задач из шести направлений, одна главная' }) +
        '<div class="onb-body">' +
        '<button class="onb-just' + (j ? ' on' : '') + '" data-act="a9-just" aria-pressed="' + j + '">' + icon('people') +
        '<span class="grow"><span class="onb-just-t">Просто знакомиться</span><span class="onb-just-d">Снимает задачу на 30–90 дней, не цель на год: ' + esc(JM_TEXT) + '</span></span>' + (j ? icon('check') : '') + '</button>' +
        '<div class="u4-count" style="margin-top:10px">Задач на год: <b>' + s.tasks.length + '</b> из 3</div>' +
        (rows ? '<div style="margin-top:8px">' + rows + '</div>' : '') +
        (s.limit ? '<div class="onb-err">Можно выбрать до трёх задач. Снимите одну, чтобы добавить другую.</div>' : '') +
        '<div class="onb-lab" style="margin-top:12px">Задачи по направлениям</div>' +
        '<div class="onb-doms">' + cards + '</div>' +
        '<div class="onb-end"></div></div>' +
        UI4.stepFoot({ label: 'Далее: «Ищу» и «могу дать»', act: 'a9-next', disabled: !s.tasks.length,
          missing: ['Отметьте хотя бы одну задачу года'],
          hint: j ? '«Просто знакомиться» снимает только задачу на 30–90 дней — цель на год обязательна.' : '' }) +
        '</div>';
    },
    mount(host) {
      obStep('A9');
      const s = s9();
      host.querySelectorAll('[data-ph]').forEach(inp => {
        inp.addEventListener('input', () => {
          s.phrases = s.phrases || {};
          s.phrases[inp.dataset.ph] = inp.value;
          const c = inp.parentElement.querySelector('.counter');
          if (c) c.textContent = inp.value.length + ' / 140';
        });
      });
    }
  });
  D.action('a9-goal', el => goalSheet(el.dataset.arg));
  D.action('a9-task', el => pickTask(null, el.dataset.arg));
  D.action('a9-main', el => { const s = s9(); if (s.tasks.includes(el.dataset.arg)) { s.main = el.dataset.arg; rr(); } });
  D.action('a9-just', () => { const s10 = D.st('A10'); s10.justMeet = !s10.justMeet; s9().tried = false; rr(); });
  D.action('a9-next', () => {
    const s = s9();
    /* D-45/RW-GOAL-03: «Просто знакомиться» не снимает цель на год — задача обязательна всегда */
    if (!s.tasks.length) { s.tried = true; rr(); return; }
    s.tried = false; s.done = true;
    push9(true);
    obDone('A9'); obStep('A10');
    location.hash = '#/A10';
  });

  /* ---------- A10 Шаг 4 из 5: задача на 30–90 дней ---------- */
  function s10() {
    const s = D.st('A10');
    if (!s.init) Object.assign(s, { init: true, tasks: [], main: null, text: '', horizon: 60, tried: false, done: false, pushed: false, focusText: false });
    if (s.justMeet == null) s.justMeet = false;
    return s;
  }
  const textOk10 = s => s.text.trim().length >= 10;
  D.register('A10', {
    tab: null,
    meta: {
      title: 'A10 · Шаг 4 из 5: запрос',
      role: 'Участник, диагностика',
      fr: ['FR-ONB-05', 'FR-ONB-01', 'FR-ONB-12'],
      ac: ['AC-ONB-05', 'AC-ONB-12'],
      what: [
        'Вопрос «Что решить за 30–90 дней?»: одна или две задачи словаря (у каждой два шаблона формулировки) или свой текст не короче 10 знаков, горизонт 30, 60 или 90 дней, одна главная «сейчас».',
        'Задача связывается с целью года: у каждой задачи видна её цель, вверху перечислены выбранные цели года.',
        'Кнопка «Подсказать формулировку» подставляет шаблон из словаря в поле (без модели и контактов); кнопка «Просто знакомиться» делает запрос необязательным (цель на год обязательна).',
        'Состояния: запрос пуст (кнопка неактивна с подсказкой), выбраны задачи (у каждой «сейчас» и шаблоны), выбрано «Просто знакомиться».'
      ],
      rules: [
        'Обязательно одно из двух: формулировка запроса от 10 знаков или отметка «Просто знакомиться» (AC-ONB-05, D-45).',
        'Шаблоны — по два на каждую из 18 задач словаря; задача запроса связывается с целью года и по ней подбираются решения КипяТОЛКа; у своего текста задача уточняется вопросами (A14).',
        'Срок запроса 30, 60 или 90 дней: способ задания предложен, согласовать (FR-ONB-05).',
        '«Ищу», «Могу дать» и фраза пользы — следующий шаг A10S; хобби уже введены в A8P.'
      ],
      depends: ['D-45', 'D-57']
    },
    html() {
      const s = s10();
      const j = s.justMeet;
      const text = s.text || '';
      const bad = s.tried && !j && !textOk10(s);
      /* выбранные задачи: «сейчас» — главная, два шаблона формулировки у каждой, связь с целью года */
      const trows = s.tasks.map(id => {
        const t = taskOf(id);
        if (!t) return '';
        const g = t.goal && F.dict.name ? F.dict.name('GOALS', t.goal) : '';
        return '<div class="onb-phrase"><div class="onb-phrase-h"><span class="grow onb-dom-t">' + esc(t.name) + '</span>' +
          (s.main === id ? tag('сейчас', 'fill')
            : '<button class="onb-lnk" data-act="a10-main" data-arg="' + id + '"><span>Сделать главной</span></button>') +
          '<button class="icon-btn" data-act="a10-untask" data-arg="' + id + '" aria-label="Убрать задачу ' + esc(t.name) + '">' + icon('x') + '</button></div>' +
          (t.templates || []).map(tx => '<button class="onb-lnk" data-act="a10-ins" data-tpl="' + esc(tx) + '"><span>' + esc(tx) + '</span></button>').join('') +
          (g ? '<div class="cap" style="margin-top:4px">Цель года: ' + esc(g) + '</div>' : '') + '</div>';
      }).join('');
      const hz = [30, 60, 90].map(h => '<button class="chip' + (s.horizon === h ? ' on' : '') + '" data-act="a10-hz" data-arg="' + h + '" aria-pressed="' + (s.horizon === h) + '">' + h + ' дней</button>').join('');
      const gl = PS && PS.goals.length ? PS.goals.map(g => PS.goalTitle(g.code)).join(', ') : '';
      return '<div class="scr">' +
        UI4.stepHead({ back: 'A9', step: 4, total: 5, title: 'Задача на 30–90 дней', sub: 'Одна или две задачи, срок и формулировка' }) +
        '<div class="onb-body">' +
        (gl ? '<div class="cap" style="margin-bottom:8px">Цели года: ' + esc(gl) + ' — запрос ляжет в них</div>' : '') +
        '<div class="u4-count">Задач запроса: <b>' + s.tasks.length + '</b> из 2</div>' +
        '<button class="btn btn-secondary btn-block" style="margin-top:8px" data-act="a10-task-open">' + icon('plus') + 'Выбрать задачу</button>' +
        (trows ? '<div style="margin-top:8px">' + trows + '</div>' : '') +
        '<div class="field" style="margin-top:12px"><label for="a10-text">Формулировка запроса' + (j ? ' <span class="cap">· необязательно</span>' : '') + '</label>' +
        '<textarea class="textarea' + (bad ? ' err' : '') + '" id="a10-text" maxlength="280" placeholder="Что решить за 30–90 дней. Например: открыть склад в новом регионе и найти партнёра по доставке">' + esc(text) + '</textarea>' +
        '<span class="counter" data-cnt>' + text.length + ' / 280</span>' +
        (s.tasks.length ? '' : '<div class="onb-note">Свой текст: тему запроса уточним вопросами в «Усилить путь».</div>') +
        '<button class="onb-lnk" data-act="a10-suggest" style="margin-top:4px"><span>Подсказать формулировку</span></button></div>' +
        '<div class="field"><span class="onb-lab">Срок</span><div class="onb-chips">' + hz + '</div></div>' +
        '<button class="onb-just' + (j ? ' on' : '') + '" data-act="a9-just" aria-pressed="' + j + '">' + icon('people') +
        '<span class="grow"><span class="onb-just-t">Просто знакомиться</span><span class="onb-just-d">Запрос не обязателен: ' + esc(JM_TEXT) + '</span></span>' + (j ? icon('check') : '') + '</button>' +
        '<div class="onb-end"></div></div>' +
        UI4.stepFoot({ label: 'Далее: «Ищу» и «могу дать»', act: 'a10-next', disabled: !(j || textOk10(s)),
          missing: ['Формулировка запроса от 10 знаков или «Просто знакомиться»'],
          hint: j ? 'Запрос необязателен: вы отметили «Просто знакомиться».' : 'Дальше — «Ищу» и «Могу дать», затем обзор фестиваля.' }) +
        '</div>';
    },
    mount(host) {
      obStep('A10');
      const s = s10();
      const t1 = host.querySelector('#a10-text');
      if (t1) {
        t1.addEventListener('input', () => {
          s.text = t1.value;
          const c = host.querySelector('[data-cnt]'); if (c) c.textContent = t1.value.length + ' / 280';
          if (s.tried && (s.justMeet || textOk10(s))) {
            t1.classList.remove('err');
            const er = host.querySelector('.u4-foot .u4-foot-hint');
            if (er) er.textContent = 'Дальше — «Ищу» и «Могу дать», затем обзор фестиваля.';
          }
        });
        const grow = () => { t1.style.height = 'auto'; t1.style.height = Math.max(112, t1.scrollHeight + 2) + 'px'; };
        grow();
        t1.addEventListener('input', grow);
        if (s.focusText) { s.focusText = false; t1.focus(); }
      }
    }
  });
  /* задачи запроса: лист по целям года, до двух задач; у каждой задачи два шаблона формулировки */
  D.action('a10-task-open', () => {
    const s = s10();
    const rows = F.dict.GOALS.map(g => {
      const ts = F.dict.tasksOfGoal(g.id);
      return '<div class="sec-title" style="margin-top:8px">' + esc(g.name) + '</div>' +
        ts.map(t => '<button class="onb-opt' + (s.tasks.includes(t.id) ? ' on' : '') + '" data-act="a10-task" data-arg="' + t.id + '"><span>' + esc(t.name) + '</span><span class="cap">' + esc(t.hint) + '</span>' + (s.tasks.includes(t.id) ? icon('check') : '') + '</button>').join('');
    }).join('');
    D.openSheet('<div class="onb-sheet"><div class="onb-sheet-h"><div class="sheet-title">Задача на 30–90 дней</div><button class="icon-btn" data-act="sheet-close" aria-label="Закрыть">' + icon('x') + '</button></div>' +
      '<div class="cap" style="margin-bottom:6px">Одна или две задачи; шаблон подставится в поле формулировки</div>' + rows + '</div>');
  });
  D.action('a10-task', el => {
    const s = s10(), id = el.dataset.arg, i = s.tasks.indexOf(id);
    if (i >= 0) { s.tasks.splice(i, 1); if (s.main === id) s.main = s.tasks[0] || null; }
    else if (s.tasks.length >= 2) { D.toast('Можно выбрать до двух задач'); return; }
    else { s.tasks.push(id); if (!s.main) s.main = id; }
    D.closeSheet(); rr();
  });
  D.action('a10-untask', el => {
    const s = s10(), id = el.dataset.arg, i = s.tasks.indexOf(id);
    if (i < 0) return;
    s.tasks.splice(i, 1); if (s.main === id) s.main = s.tasks[0] || null;
    rr();
  });
  D.action('a10-main', el => { const s = s10(); if (s.tasks.includes(el.dataset.arg)) { s.main = el.dataset.arg; rr(); } });
  D.action('a10-ins', el => {
    const s = s10();
    s.text = el.dataset.tpl || '';
    s.focusText = true;
    D.closeSheet(); rr();
  });
  /* «Подсказать формулировку»: шаблоны выбранных задач (или всех, если задач нет); без модели и контактов */
  D.action('a10-suggest', () => {
    const s = s10();
    const pool = s.tasks.length ? s.tasks.map(taskOf).filter(Boolean)
      : F.dict.GOALS.map(g => F.dict.tasksOfGoal(g.id)).reduce((a, b) => a.concat(b), []);
    const rows = F.dict.GOALS.map(g => {
      const ts = pool.filter(t => t.goal === g.id);
      if (!ts.length) return '';
      return '<div class="sec-title" style="margin-top:8px">' + esc(g.name) + '</div>' +
        ts.map(t => '<div class="onb-opt" style="display:block;text-align:left"><div class="onb-dom-t" style="font-weight:600">' + esc(t.name) + '</div>' +
          (t.templates || []).map(tx => '<button class="onb-lnk" data-act="a10-ins" data-tpl="' + esc(tx) + '"><span>' + esc(tx) + '</span></button>').join('') + '</div>').join('');
    }).join('');
    D.openSheet('<div class="onb-sheet"><div class="onb-sheet-h"><div class="sheet-title">Подсказать формулировку</div><button class="icon-btn" data-act="sheet-close" aria-label="Закрыть">' + icon('x') + '</button></div>' +
      '<div class="cap" style="margin-bottom:6px">Шаблон подставится в поле — его можно править</div>' + rows + '</div>');
  });
  D.action('a10-hz', el => { s10().horizon = +el.dataset.arg; rr(); });
  D.action('a10-next', () => {
    const s = s10();
    if (!s.justMeet && !textOk10(s)) { s.tried = true; rr(); const ta = document.querySelector('#a10-text'); if (ta) ta.focus(); return; }
    s.tried = false; s.done = true;
    push10();
    obDone('A10'); obStep('A10S');
    location.hash = '#/A10S';
  });

  /* ---------- A10S Шаг 5 из 5: «Ищу» и «Могу дать» ---------- */
  function s10s() {
    const s = D.st('A10S');
    if (!s.init) Object.assign(s, { init: true, tried: false, done: false });
    return s;
  }
  /* задачи, под которые подбираем подсказки пар: цели года + задача запроса */
  function hintTasks() {
    const ids = {};
    (PS.goals || []).forEach(g => { ids[g.code] = 1; });
    const tn = ME.taskNow || {};
    if (tn.task) ids[tn.task] = 1;
    (tn.tasks || []).forEach(t => { ids[t] = 1; });
    if (PS.requestTask) ids[PS.requestTask] = 1;
    return ids;
  }
  function sgRelevant(p) {
    const ht = hintTasks();
    return (p.tasks || []).some(t => ht[t]);
  }
  function sgHint(which) {
    const rel = (F.dict.SEEK || []).filter(sgRelevant);
    if (!rel.length) return 'По выбранным задачам совпадений нет — выбирайте то, что нужно для целей года.';
    const names = rel.slice(0, 3).map(p => which === 'give' ? p.give : p.seek);
    return 'По вашим задачам: ' + names.join('; ') + (rel.length > 3 ? ' и ещё ' + (rel.length - 3) : '');
  }
  D.register('A10S', {
    tab: null,
    meta: {
      title: 'A10S · Шаг 5 из 5: «Ищу» и «Могу дать»',
      role: 'Участник, диагностика',
      fr: ['FR-ONB-05', 'FR-PROF-08'],
      ac: ['AC-ONB-05'],
      what: [
        'Два списка по двенадцати пилюль из словаря: «Ищу» (чего вам нужно) и «Могу дать» (что вы предлагаете); под каждым списком подсказка по выбранным задачам (SEEK[].tasks / GIVE[].tasks).',
        'Для «Могу дать» — фраза до 140 знаков: её видят те, кто ищет именно это.',
        'Минимум: хотя бы одно значение в каждом списке и фраза от 10 знаков. Это последний шаг анкеты.',
        'Состояния: списки пустые (кнопка неактивна с перечнем недостающего), значения выбраны, фраза заполнена.'
      ],
      rules: [
        '«Ищу» и «Могу дать» — обязательные поля профиля (таблица 5.3); пары «ищу/даю» — из словаря FIX.DICT.',
        'Подсказка под списком подсвечивает пары, чьи задачи пересекаются с целями года и задачей на 30–90 дней; она не ограничивает выбор.',
        'Далее — A15 «Фестиваль за 2 минуты» (один раз), затем сборка пути A11.'
      ],
      depends: ['D-45', 'D-47']
    },
    html() {
      const s = s10s();
      const seek = PS.val.seek || [], give = PS.val.give || [], ph = PS.val.givePhrase || '';
      const miss = [];
      if (!seek.length) miss.push('«Ищу»: хотя бы одно значение');
      if (!give.length) miss.push('«Могу дать»: хотя бы одно значение');
      if (ph.trim().length < 10) miss.push('Фраза «Могу дать» от 10 знаков');
      const badPh = s.tried && ph.trim().length < 10;
      const pillItems = which => (F.dict.SEEK || []).map(p => ({ id: p.id, label: which === 'give' ? p.give : p.seek, on: (which === 'give' ? give : seek).indexOf(p.id) >= 0 }));
      return '<div class="scr">' +
        UI4.stepHead({ back: 'A10', step: 5, total: 5, title: '«Ищу» и «Могу дать»', sub: 'Вас найдут те, кто может дать нужное — и наоборот' }) +
        '<div class="onb-body">' +
        '<div class="field"><span class="onb-lab">Ищу</span>' +
        UI4.pills({ id: 'seek', items: pillItems('seek') }) +
        '<div class="cap" style="margin-top:4px">' + esc(sgHint('seek')) + '</div></div>' +
        '<div class="field" style="margin-top:12px"><span class="onb-lab">Могу дать</span>' +
        UI4.pills({ id: 'give', items: pillItems('give') }) +
        '<div class="cap" style="margin-top:4px">' + esc(sgHint('give')) + '</div></div>' +
        '<div class="field" style="margin-top:12px"><label for="a10s-phrase">Фраза «Могу дать» <span class="cap">· до 140 знаков</span></label>' +
        '<textarea class="textarea' + (badPh ? ' err' : '') + '" id="a10s-phrase" maxlength="140" placeholder="Коротко: что вы можете предложить другим участникам">' + esc(ph) + '</textarea>' +
        '<span class="counter" data-cnt>' + ph.length + ' / 140</span>' +
        '<span class="hint">Её увидят те, кто ищет именно это.</span></div>' +
        '<div class="onb-end"></div></div>' +
        UI4.stepFoot({ label: 'Далее: фестиваль за 2 минуты', act: 'a10s-next', disabled: miss.length > 0, missing: miss,
          hint: 'Это последний шаг анкеты.' }) +
        '</div>';
    },
    mount(host) {
      obStep('A10S');
      const s = s10s();
      const ta = host.querySelector('#a10s-phrase');
      if (ta) {
        ta.addEventListener('input', () => {
          PS.set('givePhrase', ta.value);
          const c = host.querySelector('[data-cnt]'); if (c) c.textContent = ta.value.length + ' / 140';
        });
      }
      UI4.mount(host, {
        onPill: (g, id, on) => {
          const cur = (PS.val[g] || []).slice(), i = cur.indexOf(id);
          if (on && i < 0) cur.push(id);
          if (!on && i >= 0) cur.splice(i, 1);
          PS.set(g, cur);
          rr();
        }
      });
    }
  });
  D.action('a10s-next', () => {
    const s = s10s();
    const seek = PS.val.seek || [], give = PS.val.give || [], ph = (PS.val.givePhrase || '').trim();
    if (!seek.length || !give.length || ph.length < 10) { s.tried = true; rr(); return; }
    s.tried = false; s.done = true;
    obDone('A10S');
    D.st('A11').phase = 'build'; D.st('A11').accepted = false;
    /* A15 показывается один раз: после неё — сборка пути */
    const seen = ME.onboarding && ME.onboarding.a15seen;
    if (seen) { obStep('A11'); location.hash = '#/A11'; }
    else location.hash = '#/A15';
  });

  /* ---------- A15 Фестиваль за 2 минуты ---------- */
  D.register('A15', {
    tab: null,
    meta: {
      title: 'A15 · Фестиваль за 2 минуты',
      role: 'Участник, помощь',
      fr: ['FR-ONB-10'],
      ac: [],
      what: [
        'Обзор фестиваля по агрегатам панели (FIX.PANEL): четыре дня с темами и числом сессий, зоны КипяТОЛК с назначением, легенда форматов, что даёт билет, три выгоды: инструмент, энергия, люди.',
        'Показывается один раз после анкеты; кнопка «Собрать мой путь» ведёт в A11. Позже открывается из «Как пользоваться» (L9).',
        'Данные — снимок панели на дату fetchedAt; мест и фамилий нет, только счётчики и структура.'
      ],
      rules: [
        'RW-FEST-01/02: только агрегаты панели, без числа мест и имён; дата снимка видна; экран можно пропустить переходом дальше.'
      ],
      depends: ['D-45']
    },
    html() {
      const P = F.PANEL || {};
      const days = P.days || [];
      const zones = (P.zonesKT || []).filter(z => z.mapped !== false);
      const ZROLE = {
        rt: 'разговор по теме за одним столом',
        mentor: 'личная встреча с наставником или экспертом',
        meetups: 'небольшие встречи по интересам',
        workshop: 'практика руками: собрать, попробовать, сделать'
      };
      /* легенда форматов — только публичные (FORMAT_INFO[…].public, волна 3); счётчики — снимок панели без изменений */
      const FI = F.FORMAT_INFO || {};
      const fmts = (P.formats || []).filter(x => FI[x.name] && FI[x.name].public === true).slice(0, 10);
      const tiers = P.tiers || [];
      const dstr = P.fetchedAt ? new Date(P.fetchedAt).toLocaleDateString('ru-RU') : '';
      const MON = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];
      const dayTxt = iso => { const m = /^\d{4}-(\d{2})-(\d{2})$/.exec(iso || ''); return m ? (+m[2]) + ' ' + MON[+m[1] - 1] : ''; };
      const dayRows = days.map(d =>
        '<div class="cab-hi"><div class="cab-hi-h"><span class="r-title">' + esc(d.label) + (d.date ? ' · ' + esc(dayTxt(d.date)) : '') + '</span>' +
        '<span class="cap">' + d.sessions + ' ' + D.plural(d.sessions, ['сессия', 'сессии', 'сессий']) + '</span></div>' +
        '<div class="cab-hi-c"><span>' + esc(d.theme || '') + '</span></div></div>').join('');
      const zoneRows = zones.map(z =>
        '<div class="cab-hi"><div class="cab-hi-h"><span class="r-title">' + esc(z.name) + '</span></div>' +
        '<div class="cab-hi-c"><span>' + esc(ZROLE[z.id] || '') + '</span></div></div>').join('');
      const fmtChips = fmts.map(f => '<span class="chip on" style="pointer-events:none">' + esc(f.name) + ' · ' + f.count + '</span>').join('');
      const tierRows = tiers.map(t =>
        '<div class="cab-hi"><div class="cab-hi-h"><span class="r-title">' + esc(t.name) + '</span>' +
        '<span class="cap">' + t.count + ' ' + D.plural(t.count, ['сессия', 'сессии', 'сессий']) + '</span></div></div>').join('');
      const ben = [
        ['Инструмент', 'готовые решения, стенды и мастерские: берите и применяйте'],
        ['Энергия', 'спорт, восстановление и вечерние форматы: ресурс на весь фестиваль'],
        ['Люди', 'знакомства, менторы и равные: круг, который работает весь год']
      ].map(b => '<div class="card" style="margin-bottom:8px"><div class="r-title">' + esc(b[0]) + '</div><div class="r-sub">' + esc(b[1]) + '</div></div>').join('');
      return '<div class="scr">' +
        D.head({ back: 'A10S', noBell: true, eyebrow: 'Фестиваль', title: esc(P.title || 'Атланты Сити Зима 2027'), sub: 'За 2 минуты: четыре дня, зоны и ваш билет', paren: paren('агрегаты панели' + (dstr ? ', снимок от ' + dstr : '')) }) +
        '<div class="onb-body">' +
        '<div class="sec-title">Четыре дня</div><div class="card cab-list"><div class="list">' + dayRows + '</div></div>' +
        '<div class="sec-title">Зоны КипяТОЛК</div><div class="card cab-list"><div class="list">' + zoneRows + '</div></div>' +
        '<div class="sec-title">Форматы программы</div>' +
        '<div class="onb-chips" style="margin-bottom:6px">' + fmtChips + '</div>' +
        '<div class="cap">Формат виден в вашей программе, если у сессии стоит признак публикации; часть программы открывается типом билета.</div>' +
        '<div class="sec-title" style="margin-top:12px">Что даёт билет</div><div class="card cab-list"><div class="list">' + tierRows + '</div></div>' +
        '<div class="cap" style="margin-bottom:4px">Без привязки к билетам — открыто всем участникам.</div>' +
        '<div class="sec-title" style="margin-top:12px">Три выгоды</div>' + ben +
        '<div class="onb-end"></div></div>' +
        '<div class="onb-foot"><button class="btn btn-primary btn-block" data-act="a15-go">Собрать мой путь</button></div></div>';
    },
    mount() {
      /* показывается один раз: дальше — только по кнопке из L9 */
      if (ME.onboarding) ME.onboarding.a15seen = true;
    }
  });
  D.action('a15-go', () => {
    D.st('A11').phase = 'build'; D.st('A11').accepted = false;
    obStep('A11');
    location.hash = '#/A11';
  });

  /* ---------- A8–A10 → PS и ME: запись при подтверждении шага ----------
     Вызываются из «Далее» (A8, A9), «Собрать путь» (A10) и из мест, которые потом меняют те же поля (A12 шаг 5, быстрый аудит, A14). */
  function push8() {
    const a = D.st('A8');
    if (!PS || !a.done) return;
    const name = a.name.trim(), parts = name.split(/\s+/);
    a.other = name !== DEMO.name || a.company.trim() !== DEMO.company;
    PS.set('name', name);
    ME.first = parts[0];
    /* строка билета «Фамилия Имя Отчество»: отчество не спрашивается, для двух слов — «Фамилия Имя» */
    ME.patronymic = name === DEMO.name ? DEMO.patronymic : (parts.length === 2 ? parts[1] + ' ' + parts[0] : name);
    ME.phone = a.phone.trim();
    ME.email = a.email.trim();
    PS.set('company', a.company.trim());
    PS.set('site', a.site.trim());
    /* карточка бизнеса: сфера, подотрасль и масштаб — поля businesses[0]; компании в ME нет отдельного поля */
    const b = (ME.businesses || [])[0];
    if (b) { b.sphere = a.sphere; b.sub = a.sub; b.scale = a.scale; b.scaleCheck = true; }
    PS.set('communities', a.comm.slice());
    /* другой человек: спорт, Instagram и Telegram демо-участника ему не принадлежат; их вводят в «Усилить путь» (A12) */
    if (a.other && !a.blanked) { a.blanked = true; ['sport', 'instagram', 'telegram'].forEach(id => PS.set(id, '')); }
  }
  /* form: запись из формы A9 (там же переключается «Просто знакомиться»); из A12 и A14 эта отметка не трогается */
  function push9(form) {
    const a = D.st('A9');
    if (!PS || !a.done) return;
    const first = !a.pushed, before = PS.goalsLine(), keep = {}, tasks = (a.tasks || []).slice();
    if (!first) PS.goals.forEach(g => { keep[g.code] = g.note; });
    /* формулировка задачи на A9 хранится в note цели; если поле не трогали — остаётся прежняя */
    const ph = a.phrases || {};
    PS.goals = tasks.map(c => ({ code: c, note: Object.prototype.hasOwnProperty.call(ph, c) ? (ph[c] || '') : (keep[c] || '') }));
    PS.main = a.main && tasks.includes(a.main) ? a.main : (tasks[0] || null);
    if (form || first) { PS.justMeet = !!D.st('A10').justMeet; ME.justMeet = PS.justMeet; }
    a.pushed = true;
    const after = PS.goalsLine();
    if (first && !histReset) { histReset = true; PS.history.length = 0; }
    if (after !== before || (first && after)) onbLog('Цели', first ? '' : before, after);
  }
  /* keep: запись из A14 после того, как поля могли поправить в кабинете (срок, «просто знакомиться», хобби остаются как в PS) */
  function push10(keep) {
    const a = D.st('A10');
    if (!PS || !a.done) return;
    const first = !a.pushed;
    const tt = a.main ? taskOf(a.main) : (a.tasks[0] ? taskOf(a.tasks[0]) : null);
    const text = (a.text || '').trim();
    const j = keep && !first ? !!PS.justMeet : !!a.justMeet, hz = keep && !first ? PS.horizon : (a.horizon || 60);
    const oldReq = PS.requestLine(), oldH = PS.horizon;
    PS.request = text; PS.requestTask = tt ? tt.id : '';
    PS.justMeet = j; PS.horizon = hz;
    /* задачи запроса (до двух) — в ME.taskNow.tasks; главная «сейчас» — ME.taskNow.task через PS.requestTask */
    if (ME.taskNow) ME.taskNow.tasks = (a.tasks || []).slice();
    a.pushed = true;
    if (first && !histReset) { histReset = true; PS.history.length = 0; }
    const newReq = PS.requestLine();
    if (first || oldReq !== newReq) onbLog('Запрос на 30–90 дней', first ? '' : oldReq, newReq);
    if (first || oldH !== hz) onbLog('Горизонт запроса', first ? '' : oldH + ' дней', hz + ' дней');
  }

  /* ---------- снимок диагностики: что сейчас в общем состоянии профиля (FIX.PS) ----------
     Введённое в A8–A10 записано туда при подтверждении шага; если шаги не пройдены, там данные демо-участника.
     Читают A11–A14; наружу отдан как Demo.onboarding() (для других разделов, только чтение). */
  function snap() {
    const a9 = D.st('A9'), a10 = D.st('A10'), v = PS.val;
    const sn = {};
    sn.goalsOwn = !!a9.done;
    sn.reqOwn = !!a10.done;
    sn.demo = !(a9.done || a10.done);
    sn.goals = PS.goals.map(g => g.code);
    sn.main = PS.main;
    sn.justMeet = !!PS.justMeet;
    sn.request = sn.justMeet && !a10.done ? '' : (PS.request || '');
    sn.task = sn.request ? (PS.requestTask || null) : null;
    sn.horizon = PS.horizon || 60;
    sn.useful = v.givePhrase || '';
    sn.hobby = (v.hobbiesCustom || []).join(', ');
    sn.company = v.company || '';
    const b0 = (ME.businesses || [])[0] || {};
    sn.sphere = b0.sphere ? sphereName(b0.sphere) : '';
    sn.sub = b0.sub ? ((sphereOf(b0.sphere) || { subs: [] }).subs.find(x => x.id === b0.sub) || {}).name || '' : '';
    sn.site = v.site || '';
    sn.scale = b0.scale ? scaleName(b0.scale) : '';
    sn.name = v.name || '';
    return sn;
  }
  D.onboarding = snap;
  /* для кабинета (L7/L8): снимок анкеты и заголовки первого пути — предпросмотры «Мои блоки» и «добавлено/убрано» */
  D._snapNow = snap;
  D._firstPathTitles = function (sn) {
    try { return firstPath(sn || snap(), ME.blocks).map(r => r.it.title); } catch (e) { return []; }
  };
  /* предпросмотр «Мои блоки» (L7): diff планов path.plan до и после смены блоков —
     тот же день 26.02, вариант «Баланс», профиль из FIX.ME; confirmed/removed пусты,
     это гипотетическая первая сборка, как и прежний счёт по firstPath */
  D.blockDelta = function (on) {
    try {
      const L = F.logic;
      if (L && L.path && L.path.preview && L.profileOf) {
        const pA = L.profileOf('me'), pB = L.profileOf('me');
        if (!pA || !pB) { return { add: 0, del: 0 }; }
        pB.blocks = (on || []).slice();
        const d = L.path.preview(pA, pB, {
          variant: 'balance', now: 0, days: [FIRST_DAY],
          showOtherTickets: !!(F.ME && F.ME.showOtherTickets)
        });
        return { add: (d.added || []).length, del: (d.removed || []).length };
      }
    } catch (e) { /* ниже прежний счёт */ }
    try {
      const sn = snap();
      const a = firstPath(sn, ME.blocks || []).map(r => r.it.title);
      const b = firstPath(sn, on || []).map(r => r.it.title);
      return { add: b.filter(t => a.indexOf(t) < 0).length, del: a.filter(t => b.indexOf(t) < 0).length };
    } catch (e) { return { add: 0, del: 0 }; }
  };

  /* ---------- A11 Ваш первый путь ---------- */
  const FIRST_DAY = '26.02';
  const SOC = { networking: 1, leisure: 1, person: 1, buyer: 1 };
  const SESSION_LIKE = { session: 1, practice: 1, leisure: 1, networking: 1 };
  const TYPE_LABEL = { session: 'Сессия', practice: 'Практика', leisure: 'Досуг', networking: 'Нетворкинг', kipatalk: 'КипяТОЛК',
    stand: 'Стенд', mentor: 'Менторская встреча', person: 'Знакомство', buyer: 'Встреча с покупателем', task: 'Дело' };
  const toMin = t => { const p = String(t).split(':'); return (+p[0]) * 60 + (+p[1]); };

  function itemMeta(it) {
    return {
      sess: SESSION_LIKE[it.type] && F.session ? F.session(it.ref) : null,
      ex: (it.type === 'kipatalk' || it.type === 'stand') && F.exhibitor ? F.exhibitor(it.ref) : null
    };
  }
  /* задача для пункта по разметке словаря v4: tasks сессии/экспонента, метка досуга; главная задача проверяется первой */
  function itemTasks(it) {
    const m = itemMeta(it);
    if (m.sess) return (m.sess.tasks || []).slice();
    if (m.ex) return (m.ex.tasks || []).slice();
    return [];
  }
  const LEISURE_TASKS = ['leisure', 'kids', 'relations', 'energy'];
  function matchTask(it, sn) {
    const ts = itemTasks(it);
    const order = sn.goals.slice();
    if (sn.main && order.includes(sn.main)) { order.splice(order.indexOf(sn.main), 1); order.unshift(sn.main); }
    for (const id of order) if (ts.includes(id)) return id;
    const circ = ['partners', 'relations', 'kids', 'leisure'].find(t => sn.goals.includes(t));
    return circ && (it.type === 'networking' || it.type === 'person' || it.type === 'buyer') ? circ : null;
  }
  function reasonOf(it, sn) {
    const m = itemMeta(it);
    if (sn.justMeet && SOC[it.type]) return { text: 'вы выбрали: просто знакомиться', match: true, req: false };
    if (!sn.justMeet && m.ex && sn.task && (m.ex.tasks || []).includes(sn.task)) return { text: 'ваш запрос: ' + taskName(sn.task), match: true, req: true };
    const leisureHit = sn.justMeet && !SOC[it.type] && itemTasks(it).some(t => LEISURE_TASKS.includes(t));
    const code = sn.justMeet && !SOC[it.type] ? (leisureHit ? itemTasks(it).find(t => LEISURE_TASKS.includes(t)) : null) : matchTask(it, sn);
    if (code) return { text: 'ваша цель: ' + taskName(code), match: true, req: false };
    return { text: 'общая программа первого дня', match: false, req: false };
  }
  /* первый путь: пункты первого дня (26.02) из FIX.PATH_ITEMS, 4–5 штук, без пересечений по времени.
     С запросом — деловые пункты вперёд и не больше одного пункта знакомств; «просто знакомиться» — знакомства и досуг
     вперёд и не больше двух деловых (AC-ONB-05). Статус для показа везде «предложен». */
  /* блоки участия → типы пунктов пути: фильтр ME.blocks и предпросмотр «Мои блоки» в L7 */
  const BLOCK_ITEM = {
    biz: ['session', 'practice', 'stand'], people: ['networking', 'person', 'buyer', 'mentor'],
    kt: ['kipatalk'], sport: ['leisure'], family: ['leisure'], leisure: ['leisure', 'networking']
  };
  function itemBlocks(it) {
    return (F.BLOCKS || []).filter(b => (BLOCK_ITEM[b.id] || []).indexOf(it.type) >= 0).map(b => b.id);
  }
  /* первый путь: состав дня 26.02 строит планировщик path.plan по профилю FIX.ME (profileOf('me')),
     opts: variant 'balance', now 0 (все сессии дня в будущем), days [26.02], showOtherTickets — ME.showOtherTickets.
     Пункты плана переводятся в записи PATH_ITEM-совместимого вида; если модуль недоступен или план
     дал меньше трёх пунктов — прежний отбор из FIX.PATH_ITEMS (firstPathLegacy). */
  function planDayItems(blocks) {
    const L = F.logic;
    if (!L || !L.path || !L.path.plan || !L.profileOf) { return null; }
    let p = null;
    try { p = L.profileOf('me'); } catch (e) { p = null; }
    if (!p) { return null; }
    if (blocks && blocks.length) { p.blocks = blocks.slice(); }
    let plan = null;
    try {
      plan = L.path.plan(p, { variant: 'balance', now: 0, days: [FIRST_DAY], showOtherTickets: !!(F.ME && F.ME.showOtherTickets) });
    } catch (e) { plan = null; }
    if (!plan || !plan.byDay || !plan.byDay[FIRST_DAY]) { return []; }
    const items = [];
    ['morning', 'main', 'evening'].forEach(g => (plan.byDay[FIRST_DAY][g] || []).forEach(it => {
      if (it.state !== 'removed' && it.state !== 'skipped') { items.push(it); }
    }));
    (plan.otherTicket || []).forEach(it => {
      if (it.day === FIRST_DAY && it.state !== 'removed' && it.state !== 'skipped') { items.push(it); }
    });
    return items.sort((a, b) => a.start - b.start);
  }
  function planItemToPath(it) {
    const kind = it.kind === 'workshop' ? 'practice' : it.kind === 'leisure' ? 'leisure' : 'session';
    const s = it.sessionId && F.session ? F.session(it.sessionId) : null;
    const h = it.hall && F.hall ? F.hall(it.hall) : null;
    const ex = s && s.exhibitor && F.exhibitor ? F.exhibitor(s.exhibitor) : null;
    const avail = (it.availableFor || []).map(c => {
      const tn = F.logic && F.logic.adapters && F.logic.adapters.TARIFF_NAME;
      return (tn && tn[c]) || c;
    });
    return {
      id: it.id, type: kind, ref: it.sessionId || it.refId || it.id, day: it.day,
      time: F.fmtTime ? F.fmtTime(it.start % 1440) : '', dur: Math.max(5, it.end - it.start),
      hall: it.hall || '', place: it.place || (h ? h.name : ''), title: it.title,
      reason: it.reason || { kind: 'goal', text: '' }, source: 'ai', status: 'suggested',
      paid: !!(ex && ex.pack && ex.pack !== 'Экспо'), otherTicket: !!it.otherTicket, availableFor: avail
    };
  }
  function firstPath(sn, blocks) {
    try { if (F.pathSyncProgram) F.pathSyncProgram(); } catch (e) { /* данные S3 могут быть не подключены */ }
    const items = planDayItems(blocks);
    if (items && items.length >= 3) {
      return items.map(planItemToPath).map(it => {
        const r = reasonOf(it, sn);
        return { it, r, soc: !!SOC[it.type], score: (r.match ? 2 : 0) + (r.req ? 1 : 0) };
      });
    }
    return firstPathLegacy(sn, blocks);
  }
  /* прежний отбор первого пути из FIX.PATH_ITEMS — запасной вариант, когда планировщик недоступен или пуст */
  function firstPathLegacy(sn, blocks) {
    let pool = (F.PATH_ITEMS || []).filter(it => it.day === FIRST_DAY && !/^pu/.test(it.id) && it.type !== 'task' && it.status !== 'skipped' && it.status !== 'replaced');
    /* RW-GOAL: путь учитывает блоки участия; при пустой выборке фильтр игнорируем, чтобы путь не остался без пунктов */
    if (blocks && blocks.length) {
      const fp = pool.filter(it => { const ib = itemBlocks(it); return !ib.length || ib.some(b => blocks.indexOf(b) >= 0); });
      if (fp.length >= 4) pool = fp;
    }
    const rows = pool.map(it => {
      const r = reasonOf(it, sn);
      return { it, r, soc: !!SOC[it.type], score: (r.match ? 2 : 0) + (r.req ? 1 : 0) };
    }).sort((a, b) => (b.score - a.score) || (toMin(a.it.time) - toMin(b.it.time)));
    const quota = sn.justMeet ? { soc: 9, biz: 2 } : { soc: 1, biz: 9 };
    const chosen = [];
    const clash = r => chosen.some(c => toMin(r.it.time) < toMin(c.it.time) + c.it.dur && toMin(c.it.time) < toMin(r.it.time) + r.it.dur);
    const count = soc => chosen.filter(c => c.soc === soc).length;
    rows.forEach(r => {
      if (chosen.length >= 5 || clash(r)) return;
      if (count(r.soc) >= (r.soc ? quota.soc : quota.biz)) return;
      chosen.push(r);
    });
    if (chosen.length < 4) rows.forEach(r => { if (chosen.length < 4 && !chosen.includes(r) && !clash(r)) chosen.push(r); });
    return chosen.sort((a, b) => toMin(a.it.time) - toMin(b.it.time));
  }
  function linkOf(it) {
    switch (it.type) {
      case 'session': case 'practice': case 'leisure': return 'C3/' + it.ref;
      case 'networking': return /^fp/.test(it.ref) ? 'R4/' + it.ref : 'C3/' + it.ref;
      case 'mentor': return 'C5/' + it.ref;
      case 'kipatalk': case 'stand': return 'H2/' + it.ref;
      case 'person': case 'buyer': return 'F2/' + it.ref;
      default: return null;
    }
  }

  D.register('A11', {
    tab: null,
    meta: {
      title: 'A11 · Ваш первый путь',
      role: 'Участник, диагностика',
      fr: ['FR-ONB-01', 'FR-PATH-05', 'FR-PATH-07'],
      ac: ['AC-ONB-01', 'AC-ONB-05'],
      what: [
        'Состояние загрузки «Собираем ваш путь», затем экран «Ваш путь готов» с подписью «Готово за 3 минуты».',
        'Первым стоит путь: черновик на первый день (26.02) из FIX.PATH_ITEMS, 4–5 пунктов с временем, местом, причиной и ссылкой на карточку; у платных экспонентов метка «на площадке». Путь виден на первом экране.',
        'Ниже компактная сводка введённого, она читается из общего состояния профиля (FIX.PS): имя, компания и отрасль; цель (и остальные цели); запрос на 30–90 дней с темой запроса; у каждой строки «Изменить» (A8, A9, A10).',
        'Кнопка «Принять путь» (ведёт в «Мой путь», B1) закреплена внизу; «Другие версии» (B5), «Усилить путь» (A12), строки установки на экран (A5) и Telegram (A7).'
      ],
      rules: [
        'Пункты выбираются по цели и запросу: деловые вперёд и не больше одного пункта знакомств; при «Просто знакомиться» знакомства и досуг вперёд и не больше двух деловых (AC-ONB-05).',
        'Причина — по таксономии: «ваша цель: …», «ваш запрос: …», «вы выбрали: просто знакомиться»; у пункта без совпадения — «общая программа первого дня».',
        'Статус пунктов прошедших дней для показа считается «предложен» (в данных они done, replaced): общая подпись под списком, а не метка у каждого пункта.',
        'Платные пункты (экспоненты «Экспо+» и «Премиум») подписаны «на площадке»; их доля ограничена параметром менеджера Экспо (30% предложено, согласовать).',
        'Если шаги диагностики не пройдены, показан пример на данных демо-участника (плашка внизу экрана). После новой сборки путь снова надо принять.'
      ],
      depends: ['D-45', 'D-57', 'D-40']
    },
    html(ctx) {
      const st = ctx.state;
      if (st.phase === 'build') {
        /* RW-PATH-05: вопрос про группу «С другим билетом» при сборке пути; по умолчанию «Нет» (ME.showOtherTickets) */
        const oth = st.othert !== undefined ? st.othert : !!(F.ME && F.ME.showOtherTickets);
        return '<div class="scr">' +
          D.head({ back: 'A10S', noBell: true, eyebrow: 'Собираем', title: 'Собираем ваш путь', sub: 'Учитываем цель, запрос и программу первого дня', paren: paren('подбор выполняется автоматически') }) +
          '<div class="onb-body">' +
          '<div class="card onb-build">' + icon('spark') + '<div><div class="card-title">Собираем ваш путь</div><div class="cap">Это займёт несколько секунд</div></div></div>' +
          '<div class="card"><div class="r-title">Показывать, что открывается с другим билетом?</div>' +
          '<div class="cap" style="margin:4px 0 8px">В пути появится группа «С другим билетом» — сессии, доступные с другим тарифом. По умолчанию — нет; изменить можно в настройках.</div>' +
          '<div class="onb-opts">' +
          '<button class="onb-opt' + (oth ? '' : ' on') + '" data-act="a11-othert" data-arg="no"><span>Нет</span>' + (oth ? '' : icon('check')) + '</button>' +
          '<button class="onb-opt' + (oth ? ' on' : '') + '" data-act="a11-othert" data-arg="yes"><span>Да</span>' + (oth ? icon('check') : '') + '</button>' +
          '</div></div>' +
          '<div class="onb-skel"></div><div class="onb-skel"></div><div class="onb-skel"></div>' +
          '<div class="onb-end"></div></div></div>';
      }
      const sn = snap();
      const path = firstPath(sn, ME.blocks);
      const n = path.length;
      const more = sn.goals.filter(c => c !== sn.main);
      const goalV = sn.main ? domTitle(sn.main) : (sn.justMeet ? 'Просто знакомиться' : 'Цель не выбрана');
      const goalM = (sn.main && sn.justMeet ? '<span class="onb-cs-m">и «Просто знакомиться»</span>' : '') +
        (more.length ? '<span class="onb-cs-m">ещё: ' + esc(more.map(domTitle).join(', ')) + '</span>' : '');
      const reqV = sn.request || (sn.justMeet ? 'Не указан: вы выбрали «Просто знакомиться»' : 'Не указан');
      const who = '<div class="onb-cs"><div class="onb-cs-t"><span class="onb-cs-k">Участник</span><span class="onb-cs-v">' + esc(sn.name || '—') + '</span>' +
        '<span class="onb-cs-m">' + esc([sn.company, [sn.sphere, sn.sub].filter(Boolean).join(' · ')].filter(Boolean).join(' · ')) + '</span></div>' +
        '<button class="onb-edit" data-go="A8">Изменить</button></div>';
      const sum = '<div class="card onb-cs-card">' + who +
        '<div class="onb-cs"><div class="onb-cs-t"><span class="onb-cs-k">' + (sn.goals.length > 1 ? 'Главная задача' : 'Задача') + '</span><span class="onb-cs-v">' + esc(goalV) + '</span>' + goalM + '</div>' +
        '<button class="onb-edit" data-go="A9">Изменить</button></div>' +
        '<div class="onb-cs"><div class="onb-cs-t"><span class="onb-cs-k">Запрос на ' + sn.horizon + ' дней</span><span class="onb-cs-v">' + esc(reqV) + '</span>' +
        (sn.task ? '<span class="onb-cs-m">Тема запроса: ' + esc(sn.task) + '</span>' : '') + '</div>' +
        '<button class="onb-edit" data-go="A10">Изменить</button></div>' +
        '</div>';

      const rows = path.map(r => {
        const it = r.it, go = linkOf(it);
        return '<div class="prog-item"><div class="pi-time">' + esc(it.time) + '</div><div class="pi-body">' +
          '<div class="onb-pi-meta"><span>' + esc(TYPE_LABEL[it.type] || '') + '</span><span>' + it.dur + ' мин</span>' + (it.place ? '<span>' + esc(it.place) + '</span>' : '') + '</div>' +
          '<div class="pi-title">' + (go ? '<button class="onb-go" data-go="' + esc(go) + '">' + esc(it.title) + '</button>' : esc(it.title)) + '</div>' +
          '<div class="onb-reason">' + icon('spark') + '<span>' + esc(r.r.text) + '</span></div>' +
          ((it.otherTicket || it.paid) ? '<div class="onb-pi-tags">' +
            (it.otherTicket ? tag('Доступно с билетом ' + (it.availableFor || []).join(', '), 'fill') : tag('на площадке', 'accent')) + '</div>' : '') +
          '</div></div>';
      }).join('');
      const paid = path.filter(r => r.it.paid).length;
      const A5s = D.st('A5').allowed, A7s = D.st('A7').linked;
      const ntf = '<div class="card onb-ntf-rows"><div class="list">' +
        '<button class="row clickable" data-go="A5">' + icon('bell') + '<div class="grow"><div class="r-title">Установить на экран</div><div class="r-sub">' + (A5s ? 'Уведомления разрешены' : 'Уведомления и быстрый вход в один тап') + '</div></div>' + icon('chevR') + '</button>' +
        '<button class="row clickable" data-go="A7">' + icon('send') + '<div class="grow"><div class="r-title">Привязать Telegram</div><div class="r-sub">' + (A7s ? 'Telegram привязан' : 'Срочные изменения пути и ответы помощника') + '</div></div>' + icon('chevR') + '</button>' +
        '</div></div>';

      return '<div class="scr">' +
        D.head({ back: 'A10S', noBell: true, eyebrow: 'Готово за 3 минуты', title: 'Ваш путь готов', sub: 'Первый день, 26 февраля: ' + n + ' ' + plural(n, ['пункт', 'пункта', 'пунктов']) + ' под вашу цель и запрос', paren: paren('подбор выполняется автоматически, менять можно всё') }) +
        '<div class="onb-body">' +
        '<div class="sec-title">Первый день<button class="more" data-go="B4/d2602">Весь день</button></div>' +
        '<div class="card onb-pi-list">' + rows + '</div>' +
        '<div class="onb-note">' + (paid ? 'Метка «на площадке» у решений экспонентов: ' + paid + ' из ' + n + '. ' : '') + 'Все пункты предложены: примите путь, замените или уберите любой из них позже.</div>' +
        (st.accepted ? '<div class="banner ok">' + icon('check') + '<div><div class="b-title">Путь принят</div><div class="cap">Он открыт в «Мой путь». Версии и замены доступны там же.</div></div></div>' : '') +
        sum +
        '<div style="display:flex;gap:8px"><button class="btn btn-secondary btn-block" data-go="B5">Другие версии</button>' +
        '<button class="btn btn-secondary btn-block" data-go="A12">Усилить путь</button></div>' +
        ntf +
        (sn.demo ? '<div class="banner info">' + icon('info') + '<div><div class="cap">Показан пример на данных демо-участника. Пройдите три шага, чтобы собрать свой путь.</div></div></div>' : '') +
        '<div class="onb-end"></div></div>' +
        '<div class="onb-foot">' +
        (st.accepted
          ? '<button class="btn btn-primary btn-block" data-go="B1">Открыть «Мой путь»</button>'
          : '<button class="btn btn-primary btn-block" data-act="a11-accept">Принять путь</button>') +
        '</div></div>';
    },
    mount(host, ctx) {
      obStep('A11');
      const st = D.st('A11');
      if (st.phase === 'build') {
        setTimeout(() => { st.phase = 'ready'; if (onScreen('A11')) D.rerender(); }, 1400);
      }
    }
  });
  /* RW-PATH-05: ответ на вопрос при сборке пути — сразу в ME.showOtherTickets (сохраняется и читают L6, B4) */
  D.action('a11-othert', el => {
    const yes = el.dataset.arg === 'yes';
    D.st('A11').othert = yes;
    if (F.ME) { F.ME.showOtherTickets = yes; }
    D.rerender();
  });
  D.action('a11-accept', () => {
    D.st('A11').accepted = true;
    obDone('A11');
    if (ME.onboarding) { ME.onboarding.step = 'done'; }
    D.toast('Путь принят');
    location.hash = '#/B1';
  });

  /* ---------- A12 Усилить путь ---------- */
  const STEPS = [
    { n: 1, t: 'Спорт', d: 'Подберём спортивные форматы', g: 'подбор будет предлагать спортивные и утренние форматы' },
    { n: 2, t: 'Польза для других подробнее', d: 'Чем можете помочь другим', g: 'вас смогут найти те, кому нужна ваша экспертиза' },
    { n: 3, t: 'Instagram и Telegram', d: 'Видят те, с кем у вас встреча', g: 'карточка станет живее для новых знакомств' },
    { n: 4, t: 'Семья и дети', d: 'Подтвердите данные, полученные от менеджеров', g: 'семейные форматы попадут в подбор' },
    { n: 5, t: 'Ещё цели', d: 'До трёх задач, одна главная', g: 'в пути появятся пункты под новые задачи' },
    { n: 6, t: 'Фото', d: 'Участники узнают вас на встрече', g: 'участники узнают вас на встрече' },
    { n: 7, t: 'Уточняющие вопросы', d: 'Три вопроса: чипами или голосом', go: 'A14', g: 'ответы уточнят подбор и путь' },
    { n: 8, t: 'Питч для интро', d: 'ИИ предлагает, публикуете вы', go: 'A13', g: 'о вас узнают через интро' },
    { n: 9, t: 'Быстрый аудит', d: 'Шесть вопросов по целям года — до минуты', g: 'появятся одна-две задачи, которых не хватало' },
    { n: 10, t: 'Три ролика', d: 'О фестивале, программе и приложении', g: 'быстрее освоитесь в приложении' }
  ];
  /* быстрый аудит: шесть вопросов — по одному на большую цель (RW-GOAL-07); оценки 1–5, не больше минуты */
  const AUDIT_Q = [
    ['growth', 'Рост и рынки: новые клиенты и выручка'],
    ['capital', 'Деньги и капитал: финансы, инвестиции, сделки'],
    ['team_tech', 'Команда и технологии'],
    ['circle', 'Окружение: партнёры, клиенты, связи'],
    ['owner', 'Вы как собственник: приоритеты и ресурс'],
    ['life', 'Семья и жизнь']
  ];
  const VIDEOS = [['О фестивале', '5 минут'], ['О программе', '5 минут'], ['О приложении', '2 минуты']];
  const famField = id => T.PROFILE_FIELDS.find(f => f.id === id);
  const normFamily = v => (v === 'Женат' || v === 'Замужем') ? 'Женат/замужем' : v;

  /* Статус шага считается только по введённому человеком (A8–A10, A12–A14). Данные демо-участника подставляются
     кнопкой «Для показа» (fillDemo), а не берутся из ME молча. */
  function s12() {
    const s = D.st('A12');
    if (!s.init) {
      Object.assign(s, { init: true, skipped: {}, sport: '', use: '', insta: '', tg: '', family: '', kids: '', famOk: false, famTmp: null,
        photo: false, vids: {}, audit: {}, auditDone: false, auditRes: [], auditTasks: [], last: null, dirty: false, goalsEdit: null });
    }
    return s;
  }
  /* для показа: данные демо-участника в A8 и в шагах 1–4 «Усилить путь» (и цели G2+G6, если A9 не пройден) */
  function fillDemo(withGoals) {
    const a8 = s8();
    const b = DEMO.biz || {};
    Object.assign(a8, { company: DEMO.company, site: DEMO.site, sphere: b.sphere || '', sub: b.sub || '', scale: b.scale || '', comm: [T.COMMUNITIES[0]] });
    const s = s12();
    Object.assign(s, { sport: DEMO.sportsCustom && DEMO.sportsCustom[0] || '', use: DEMO.givePhrase || '', insta: DEMO.instagram, tg: DEMO.telegram, family: normFamily(DEMO.family), kids: DEMO.kids, famOk: true });
    push12(1); push12(2); push12(3); push12(4);
    if (withGoals) {
      const a9 = s9();
      if (!a9.done) {
        const g = (DEMO.goalsYear || []).filter(x => x.task).map(x => x.task);
        a9.tasks = g.slice(0, 3); a9.main = (DEMO.goalsYear.find(x => x.main) || {}).task || a9.tasks[0] || null; a9.done = true; push9();
      }
    }
    syncSteps();
  }
  /* A12, шаги 1–4 → PS и ME. Семейное положение подтверждается в самом шаге («Подтвердить данные»); дети записываются как
     заявленное значение (PS.val.kids, ME.kids), а подтверждение по именам остаётся в «Семья и команда» (L5): PS.family.kids не меняется. */
  function push12(n) {
    if (!PS) return;
    const s = s12();
    switch (n) {
      case 1: PS.set('sportsCustom', s.sport.trim() ? [s.sport.trim()] : []); break;
      case 2: {
        const old = PS.val.givePhrase || '', t = (s.use || '').trim();
        PS.set('givePhrase', t);
        if (t !== old) onbLog('Чем могу быть полезен', old, t);
        break;
      }
      case 3: PS.set('instagram', s.insta.trim()); PS.set('telegram', s.tg.trim()); break;
      case 4:
        PS.set('family', s.family);
        PS.set('kids', s.kids);
        PS.family.marital = { value: s.family, state: 'confirmed' };
        break;
      default: break;
    }
  }
  /* введённое в A12 живёт в общем состоянии: если поле позже правили в «Профиле» (L7) или в «Цели и запросы» (L8), A12 это видит */
  function pull12() {
    if (!PS) return;
    const s = s12(), v = PS.val;
    if (s.sport) s.sport = (v.sportsCustom || [])[0] || '';
    if (s.use) s.use = v.givePhrase || '';
    if (s.insta || s.tg) { s.insta = v.instagram || ''; s.tg = v.telegram || ''; }
  }
  /* число выполненных шагов «Усилить путь» читает и «Мой путь» до события (B1/pre): ME.profileStepsDone — это шаги, а не проценты полей */
  function syncSteps() { ME.profileStepsDone = doneCount(); ME.profileStepsTotal = STEPS.length; }
  const useVal = () => {
    const s = s12(), a10 = D.st('A10');
    const entered = (s.use || '').trim() || (a10.done ? (a10.useful || '').trim() : '');
    return entered && PS ? (PS.val.givePhrase || '') : entered;
  };
  const goalsEntered = () => { const a9 = D.st('A9'); return a9.done ? (PS ? PS.goals.length : (a9.tasks || []).length) : 0; };
  function stepDone(n) {
    const s = s12();
    switch (n) {
      case 1: return !!s.sport.trim();
      case 2: return !!useVal();
      case 3: return !!(s.insta.trim() || s.tg.trim());
      case 4: return !!s.famOk;
      case 5: return goalsEntered() >= 2;
      case 6: return !!s.photo;
      case 7: return !!D.st('A14').completed;
      case 8: return !!D.st('A13').progress;
      case 9: return !!s.auditDone;
      case 10: return Object.keys(s.vids).length >= VIDEOS.length;
      default: return false;
    }
  }
  const doneCount = () => STEPS.filter(p => stepDone(p.n)).length;
  function valueOf(n) {
    const s = s12();
    switch (n) {
      case 1: return s.sport;
      case 2: return useVal();
      case 3: return [s.insta, s.tg].filter(Boolean).join(' · ');
      case 4: return s.family + (s.kids ? ' · дети: ' + lowerFirst(s.kids) + ', подтвердите в разделе «Семья и команда»' : '');
      case 5: return 'Задач: ' + goalsEntered() + ' из 3';
      case 6: return 'Фото выбрано';
      case 7: return 'Ответы разобраны, путь обновлён';
      case 8: return D.st('A13').published ? 'Питч отправлен в ленту' : 'Черновики сохранены';
      case 9: return s.auditRes && s.auditRes.length ? 'Предложены задачи: ' + s.auditRes.map(taskName).join(', ') : 'Аудит пройден, задачи можно не добавлять';
      case 10: return 'Просмотрено: ' + VIDEOS.length + ' из ' + VIDEOS.length;
      default: return '';
    }
  }
  const pathLine = id => { const it = F.pathItem && F.pathItem(id); return it ? it.title + ' (' + it.day + ', ' + it.time + ')' : null; };
  /* что пересчёт пути предлагает после шага: берётся из пунктов, которые уже есть в FIX.PATH_ITEMS (источник «ИИ», статус «предложен») */
  const RECALC = {
    1: { ids: ['pi28'], note: 'Спорт учтён: подбор предлагает спортивный и утренний формат.' },
    2: { ids: ['pi31'], note: 'Польза учтена: подбор предлагает менторскую встречу по вашей теме.' },
    3: { ids: [], note: 'Путь не менялся. Instagram и Telegram видят только те, с кем у вас назначена встреча.' },
    4: { ids: ['pi37'], note: 'Семья учтена: подбор предлагает семейный формат.' },
    5: { ids: [], note: 'Новые цели учтены: подбор применит их при следующей пересборке пути.' },
    6: { ids: [], note: 'Путь не менялся. Фото появится в вашей карточке у участников.' },
    7: { ids: [], note: 'Ответы учтены: подбор применил их при пересчёте пути.' },
    8: { ids: [], note: 'Путь не менялся. Питч увидят участники в ленте после проверки модератора.' },
    9: { ids: [], note: 'Аудит учтён. Предложенные задачи добавляются только кнопкой «Добавить в цели».' },
    10: { ids: [], note: 'Путь не менялся. Ролики помогают быстрее освоить приложение.' }
  };
  const visCap = id => {
    const v = (ME.visibility || {})[id] || 'all';
    const lv = T.VISIBILITY.find(x => x.id === v);
    return '<div class="onb-vis-cap">' + icon(v === 'only_me' ? 'lock' : 'eye') + 'Видимость: ' + esc(lv ? lv.label : '') + '</div>';
  };

  function sheetHTML(n) {
    const s = s12(), p = STEPS[n - 1], done = stepDone(n);
    const head = '<div class="sheet-title">' + esc(p.t) + '</div><div class="cap" style="margin-bottom:10px">' + esc(n === 9 ? 'Для тех, кто не знает свою цель: оцените шесть направлений, а мы предложим задачи' : p.d) + (p.g ? ' · Что улучшится: ' + esc(p.g) : '') + '</div>';
    const later = n === 9 && s.auditDone ? '' : (done
      ? '<button class="btn btn-ghost btn-block" data-act="a12-close">Закрыть</button>'
      : '<button class="btn btn-ghost btn-block" data-act="a12-skip" data-arg="' + n + '">Пропустить пока</button>');
    const foot = '<button class="btn btn-primary btn-block" data-act="a12-save" data-arg="' + n + '">Сохранить</button>' + later;
    const chipsOf = (grp, list, cur) => '<div class="onb-chips">' + list.map(v =>
      '<button class="chip' + (cur === v ? ' on' : '') + '" data-act="a12-pick" data-grp="' + grp + '" data-val="' + esc(v) + '">' + esc(v) + '</button>').join('') + '</div>';
    switch (n) {
      case 1: return head + visCap('sports') +
        '<div class="field"><label for="a12-f">Спорт</label><input class="input" id="a12-f" placeholder="Например: горные лыжи, бег по утрам" value="' + esc(s.sport) + '"></div>' + foot;
      case 2: return head + visCap('givePhrase') +
        '<div class="field"><label for="a12-f">Чем могу быть полезен</label><textarea class="textarea" id="a12-f" maxlength="280" placeholder="Опыт, экспертиза, ресурсы: что вы можете предложить другим">' + esc(useVal()) + '</textarea></div>' + foot;
      case 3: return head + visCap('instagram') +
        '<div class="field"><label for="a12-f">Instagram</label><input class="input" id="a12-f" placeholder="@имя" value="' + esc(s.insta) + '"></div>' +
        '<div class="field" style="margin-top:10px"><label for="a12-g">Telegram</label><input class="input" id="a12-g" placeholder="@имя" value="' + esc(s.tg) + '"></div>' + foot;
      case 4: {
        /* значения из билета предложены, но в профиль попадают только после «Подтвердить данные» */
        s.famTmp = { family: s.family || normFamily(ME.family), kids: s.kids || ME.kids };
        return head +
          '<div class="banner info">' + icon('ticket') + '<div class="cap">Эти данные мы получили от менеджеров. Они никому не показываются, пока вы их не подтвердите, и не попадают в подбор. Семейное положение подтверждается здесь; детей и спутника подтвердите по именам в разделе «Семья и команда».</div></div>' +
          '<div class="field" style="margin-top:12px"><span class="onb-lab">Семейное положение <span class="cap">· из вашего билета</span></span>' + chipsOf('family', famField('family').options, s.famTmp.family) + '</div>' +
          '<div class="field" style="margin-top:12px"><span class="onb-lab">Дети <span class="cap">· из вашего билета</span></span>' + chipsOf('kids', famField('kids').options, s.famTmp.kids) + '</div>' +
          '<button class="btn btn-primary btn-block" data-act="a12-save" data-arg="4">Подтвердить данные</button>' + later;
      }
      case 5: {
        const a9 = D.st('A9');
        s.goalsEdit = a9.done ? snap().goals.slice() : [];
        const groups = F.dict.GOALS.map(g => {
          const ts = F.dict.tasksOfGoal(g.id);
          return '<div class="sec-title" style="margin-top:8px">' + esc(g.name) + '</div>' +
            '<div class="onb-chips">' + ts.map(t =>
              '<button class="chip' + (s.goalsEdit.includes(t.id) ? ' on' : '') + '" data-act="a12-goal" data-val="' + t.id + '">' + esc(t.short || t.name) + '</button>').join('') + '</div>';
        }).join('');
        return head + groups +
          '<div class="onb-err" data-glimit hidden style="margin-top:8px">Можно выбрать до трёх задач. Снимите одну, чтобы добавить другую.</div>' + foot;
      }
      case 6: return head +
        '<div class="onb-photo"><div class="onb-photo-ph' + (s.photo ? ' on' : '') + '" data-ph>' + (s.photo ? 'Фото выбрано' : 'фото') + '</div>' +
        '<div><button class="btn btn-secondary btn-sm" style="min-height:40px" data-act="a12-photo">' + (s.photo ? 'Заменить фото' : 'Выбрать фото') + '</button>' +
        '<div class="cap" style="margin-top:6px">Макет: файл в демо не загружается</div></div></div>' + foot;
      case 9: return head +
        '<div class="onb-rate-l onb-rate-top"><span>1 — тревожит</span><span>5 — всё хорошо</span></div>' +
        AUDIT_Q.map((q, i) => '<div class="onb-sph"><div class="onb-sph-t">' + esc(q[1]) + '</div><div class="onb-rate">' +
          [1, 2, 3, 4, 5].map(v => '<button class="chip' + (s.audit[i] === v ? ' on' : '') + '" data-act="a12-rate" data-i="' + i + '" data-val="' + v + '" aria-label="' + esc(q[1]) + ': ' + v + ' из 5">' + v + '</button>').join('') +
          '</div></div>').join('') +
        '<div data-audit-res>' + (s.auditDone ? auditResHTML() : '') + '</div>' +
        '<button class="btn btn-primary btn-block" data-act="a12-audit-do" data-arg="9">' + (s.auditDone ? 'Пересчитать' : 'Показать результат') + '</button>' + later;
      case 10: return head +
        VIDEOS.map((v, i) => '<div class="onb-vd" data-vd="' + i + '"><div class="onb-vd-ph">' + icon('play') + '</div>' +
          '<div class="grow"><div class="onb-vd-t">' + esc(v[0]) + '</div><div class="cap">' + esc(v[1]) + (s.vids[i] ? ' · просмотрен' : '') + '</div></div>' +
          '<button class="btn btn-secondary btn-sm" data-act="a12-vid" data-arg="' + i + '">' + (s.vids[i] ? 'Ещё раз' : 'Смотреть') + '</button></div>').join('') +
        '<div class="onb-note" style="margin-top:8px">Ролики готовятся: в демо воспроизведение имитируется.</div>' +
        '<button class="btn btn-primary btn-block" data-act="a12-close">Закрыть</button>';
      default: return head;
    }
  }
  function auditResHTML() {
    const s = s12();
    if (s.auditRes && s.auditRes.length) {
      /* RW-GOAL-07/D-49: результат — одна-две задачи; цели не меняются без нажатия кнопки */
      return '<div class="banner info" style="margin-top:8px">' + icon('spark') + '<div style="min-width:0"><div class="b-title">Задачи для целей года</div>' +
        '<div class="cap">По вашим оценкам предлагаем: ' + esc(s.auditRes.map(taskName).join(' и ')) + '. Цели не меняются без нажатия.</div>' +
        s.auditRes.map(id => '<button class="btn btn-secondary btn-sm" style="min-height:40px;margin-top:8px;white-space:normal" data-act="a12-audit-add" data-arg="' + id + '">Добавить в цели: ' + esc(taskName(id)) + '</button>').join('') + '</div></div>';
    }
    return '<div class="banner ok" style="margin-top:8px">' + icon('check') + '<div class="cap">Во всех шести направлениях оценки высокие. Новые задачи добавлять не нужно.</div></div>';
  }

  function openStep(n) {
    const s = s12();
    D.openSheet('<div class="onb-sheet">' + sheetHTML(n) + '</div>');
    const fr = document.querySelector('.frame');
    if (!fr) return;
    /* лист закрыт крестом, подложкой или Esc: если состояние менялось внутри, перерисовать список шагов */
    const obs = new MutationObserver(() => {
      if (!fr.querySelector('.sheet-wrap')) { obs.disconnect(); if (s.dirty && onScreen('A12')) { s.dirty = false; rr(); } }
    });
    obs.observe(fr, { childList: true });
  }

  /* RW-PROF-09, D-76: подсказка «Уточните масштаб» при расхождении с открытыми данными (без плашек «проверено»; диапазон и оценку не показываем) */
  function scaleHint12() {
    const od = F.openDataHint ? F.openDataHint('me') : { mismatch: false };
    if (!od.mismatch) return '';
    return '<div class="card onb-next accent-edge" data-scale-hint><div class="onb-ex-h">Уточните масштаб</div>' +
      '<div class="onb-step-d">Открытые данные по ИНН расходятся с вашим диапазоном выручки на ' + od.gap + ' ' + D.plural(od.gap, ['диапазон', 'диапазона', 'диапазонов']) +
      '. Проверьте выбор: от него зависит, в какой «Круг» вы попадаете. Диапазон остаётся у вас.</div>' +
      '<button class="btn btn-secondary" data-go="L7">Открыть профиль</button></div>';
  }

  D.register('A12', {
    tab: null,
    meta: {
      title: 'A12 · Усилить путь',
      role: 'Участник, диагностика',
      fr: ['FR-ONB-03', 'FR-ONB-06', 'FR-ONB-07', 'FR-ONB-11'],
      ac: ['AC-ONB-03', 'AC-ONB-06'],
      what: [
        'Список из ровно десяти шагов с прогрессом «N из 10»: 1 Спорт; 2 Польза для других подробнее; 3 Instagram и Telegram; 4 Семья и дети; 5 Ещё цели; 6 Фото; 7 Уточняющие вопросы; 8 Питч для интро; 9 Быстрый аудит; 10 Три ролика. Счёт идёт по шагам (подпись «шагов выполнено»); при десяти из десяти метка «Все шаги выполнены». Под счётом отдельной строкой заполненность профиля по полям (FIX.PS.fill(), формула FR-PROF-13): то же число, что в кабинете.',
        'Рядом с прогрессом карточка «Следующий шаг» с главной кнопкой, которая открывает именно его. Невыполненные шаги стоят выше выполненных; у каждого чип статуса («Готово», «Пропущено», «Не начато») и кнопка («Открыть» или «Изменить»).',
        'Шаги 1–6, 9 и 10 открываются листом; шаги 7 и 8 ведут в A14 и A13. После шага показан итог пересчёта пути.',
        'Статус шага считается по введённому в A8–A10 и в самом A12 (по умолчанию «Не начато»); введённое пишется в общее состояние профиля (FIX.PS и FIX.ME), поэтому кабинет и «Мой путь» его видят. Ссылка «Для показа: подставить данные демо-участника» заполняет шаги 1–5 данными демо-участника, тогда прогресс «5 из 10».'
      ],
      rules: [
        'Не больше десяти шагов; любой шаг пропускается и открывается позже, пропущенный не блокирует остальные (AC-ONB-03).',
        'Шаг 4: значения из билета только предлагаются, в профиль попадают после «Подтвердить данные»; до подтверждения никому не показываются и не передаются в подбор и в языковую модель (FR-ONB-06; основание — вопрос юристу O-08). Шаг 6 без выбранного фото не засчитывается.',
        'Состав шагов в design/04 отличается от TZ_02 (FR-ONB-03: хобби первым, нет быстрого аудита): в демо действует design/04.',
        'Быстрый аудит: четыре оценки сфер от 1 до 5, предлагается цель по самой низкой оценке (ничья — по порядку вопросов).',
        'Метка о минимуме профиля показывает, пройдены ли три шага диагностики (A8–A10).'
      ],
      depends: ['D-45', 'D-49', 'D-56', 'O-08']
    },
    html() {
      pull12();
      const s = s12();
      syncSteps();
      const n = doneCount(), total = STEPS.length;
      const fill = PS.fill();
      const todo = STEPS.filter(p => !stepDone(p.n) && !s.skipped[p.n]);
      const skipped = STEPS.filter(p => !stepDone(p.n) && s.skipped[p.n]);
      const done = STEPS.filter(p => stepDone(p.n));
      const next = todo[0] || skipped[0] || null;
      const rest = todo.concat(skipped).filter(p => p !== next);
      const minOk = ONB_STEPS.every(id => ((ME.onboarding && ME.onboarding.done) || []).indexOf(id) >= 0);
      const btnOf = (p, primary) => {
        const d = stepDone(p.n);
        const label = d ? 'Изменить' : 'Открыть';
        const cls = 'btn ' + (primary ? 'btn-primary' : (d ? 'btn-ghost' : 'btn-secondary'));
        return p.go ? '<button class="' + cls + '" data-go="' + p.go + '">' + label + '</button>'
          : '<button class="' + cls + '" data-act="a12-open" data-arg="' + p.n + '">' + label + '</button>';
      };
      const row = p => {
        const d = stepDone(p.n), sk = !d && s.skipped[p.n];
        const st = d ? tag('Готово', 'ok') : (sk ? tag('Пропущено') : tag('Не начато'));
        return '<div class="onb-step"><span class="onb-num">' + p.n + '</span>' +
          '<div style="min-width:0"><div class="onb-step-t">' + esc(p.t) + '</div><div class="onb-step-d">' + esc(p.d) + '</div>' +
          (p.g ? '<div class="cap">Что улучшится: ' + esc(p.g) + '</div>' : '') +
          (d ? '<div class="onb-step-v">' + esc(valueOf(p.n)) + '</div>' : '') + '<div class="onb-step-s">' + st + '</div></div>' + btnOf(p, false) + '</div>';
      };
      const rc = s.last && RECALC[s.last] ? (() => {
        const r = RECALC[s.last], lines = r.ids.map(pathLine).filter(Boolean);
        return '<div class="card onb-rc accent-edge"><div class="onb-ex-h">Путь пересчитан по шагу ' + s.last + '</div>' +
          '<ul>' + (lines.length ? lines.map(l => '<li>Предложено в путь: ' + esc(l) + '</li>').join('') + '<li>Убрано: ничего</li>' : '<li>' + esc(r.note) + '</li>') + '</ul>' +
          (lines.length ? '<div class="onb-note">' + esc(r.note) + '</div>' : '') +
          '<button class="onb-lnk" data-go="B1"><span>Открыть «Мой путь»</span></button></div>';
      })() : '';
      const nextCard = next
        ? '<div class="card onb-next accent-edge"><div class="onb-ex-h">Следующий шаг · ' + next.n + ' из ' + total + '</div>' +
          '<div class="onb-next-t">' + esc(next.t) + '</div><div class="onb-step-d">' + esc(next.d) + '</div>' +
          (s.skipped[next.n] ? '<div class="onb-step-s">' + tag('Пропущено') + '</div>' : '') + btnOf(next, true) + '</div>'
        : '<div class="banner ok">' + icon('check') + '<div><div class="b-title">Все десять шагов выполнены</div><div class="cap">Подбор учитывает всё, что вы рассказали.</div></div></div>';
      const minTag = n >= total ? tag('Все шаги выполнены', 'ok')
        : (minOk ? tag('Анкета пройдена', 'ok') : tag('Анкета не пройдена', 'warn'));
      const rs = resumeStep();
      return '<div class="scr">' +
        D.head({ backHist: true, eyebrow: 'Профиль', title: 'Усилить путь', sub: 'Десять шагов, каждый уточняет подбор', paren: paren('любой шаг можно пропустить и вернуться позже') }) +
        '<div class="onb-body">' +
        '<div class="card onb-meter">' +
        '<div class="onb-meter-top"><div class="onb-big">' + n + '<small> из ' + total + '</small></div><div class="onb-meter-l">шагов выполнено</div></div>' +
        '<div class="progress" role="progressbar" aria-valuemin="0" aria-valuemax="' + total + '" aria-valuenow="' + n + '"><i style="width:' + (n / total * 100) + '%"></i></div>' +
        '<div>' + minTag + '</div>' +
        '<div class="cap" data-fill>Заполненность профиля по полям: <b>' + fill.pct + '%</b>, столько же в кабинете</div>' +
        (!minOk && n < total ? '<button class="onb-lnk" data-go="' + STEP_SCREEN[rs] + '"><span>Пройти анкету</span></button>' : '') + '</div>' +
        nextCard + rc + scaleHint12() +
        (rest.length ? '<div class="sec-title">Ещё не выполнено · ' + rest.length + '</div><div class="card onb-steps">' + rest.map(row).join('') + '</div>' : '') +
        (done.length ? '<div class="sec-title">Выполнено · ' + done.length + '</div><div class="card onb-steps">' + done.map(row).join('') + '</div>' : '') +
        '<button class="onb-lnk" data-act="a12-demo"><span>Для показа: подставить данные демо-участника</span></button>' +
        '<button class="btn btn-secondary btn-block" data-go="B1">В «Мой путь»</button>' +
        '<div class="onb-end"></div></div></div>';
    }
  });
  D.action('a12-demo', () => { fillDemo(true); D.toast('Данные демо-участника подставлены'); rr(); });
  D.action('a12-open', el => openStep(+el.dataset.arg));
  D.action('a12-close', () => { D.closeSheet(); s12().dirty = false; rr(); });
  D.action('a12-skip', el => {
    const s = s12(), n = +el.dataset.arg;
    if (!stepDone(n)) s.skipped[n] = true;
    s.dirty = false; D.closeSheet(); D.toast('Шаг ' + n + ' пропущен'); rr();
  });
  D.action('a12-pick', el => {
    const s = s12(), g = el.dataset.grp, v = el.dataset.val;
    if (s.famTmp) s.famTmp[g] = v;
    document.querySelectorAll('.sheet [data-grp="' + g + '"]').forEach(b => b.classList.toggle('on', b.dataset.val === v));
  });
  D.action('a12-goal', el => {
    const s = s12(), code = el.dataset.val, i = s.goalsEdit.indexOf(code);
    const lim = document.querySelector('.sheet [data-glimit]');
    if (i >= 0) { s.goalsEdit.splice(i, 1); el.classList.remove('on'); if (lim) lim.hidden = true; }
    else if (s.goalsEdit.length >= 3) { if (lim) lim.hidden = false; }
    else { s.goalsEdit.push(code); el.classList.add('on'); if (lim) lim.hidden = true; }
  });
  D.action('a12-photo', el => {
    const s = s12(), had = s.photo;
    s.photo = true;
    const ph = document.querySelector('.sheet [data-ph]');
    if (ph) { ph.classList.add('on'); ph.textContent = 'Фото выбрано'; }
    el.textContent = 'Заменить фото';
    D.toast(had ? 'Фото заменено' : 'Фото выбрано');
  });
  D.action('a12-rate', el => {
    const s = s12(), i = +el.dataset.i, v = +el.dataset.val;
    s.audit[i] = v;
    document.querySelectorAll('.sheet [data-act="a12-rate"][data-i="' + i + '"]').forEach(b => b.classList.toggle('on', +b.dataset.val === v));
  });
  D.action('a12-audit-do', () => {
    const s = s12();
    if (AUDIT_Q.some((q, i) => !s.audit[i])) { D.toast('Оцените все шесть направлений'); return; }
    /* результат — одна-две задачи: из самой низкой цели, вторая — если соседняя близка по оценке */
    const ord = AUDIT_Q.map((q, i) => i).sort((a, b) => s.audit[a] - s.audit[b]);
    const low = s.audit[ord[0]];
    const res = [];
    if (low <= 3) {
      const goalsHit = [];
      ord.forEach(i => { if (s.audit[i] <= low + 1 && goalsHit.length < 2) goalsHit.push(AUDIT_Q[i][0]); });
      goalsHit.forEach(gid => {
        const ts = F.dict.tasksOfGoal(gid) || [];
        if (ts[0] && res.indexOf(ts[0].id) < 0 && res.length < 2) res.push(ts[0].id);
        if (ts[1] && res.indexOf(ts[1].id) < 0 && res.length < 2) res.push(ts[1].id);
      });
    }
    s.auditRes = res.slice(0, 2);
    s.auditDone = true; s.last = 9; s.dirty = true;
    const box = document.querySelector('.sheet [data-audit-res]'); if (box) { box.innerHTML = auditResHTML(); box.scrollIntoView({ block: 'center' }); }
    const b = document.querySelector('.sheet [data-act="a12-audit-do"]'); if (b) b.textContent = 'Пересчитать';
    const sk = document.querySelector('.sheet [data-act="a12-skip"]'); if (sk) { sk.setAttribute('data-act', 'a12-close'); sk.removeAttribute('data-arg'); sk.textContent = 'Закрыть'; }
    D.toast('Шаг 9 выполнен');
  });
  D.action('a12-audit-add', el => {
    const s = s12(), a9 = s9(), code = el.dataset.arg;
    const cur = snap().goals.slice();
    if (!code) return;
    if (cur.includes(code)) { D.toast('Эта задача уже выбрана'); el.disabled = true; el.textContent = 'Уже в целях'; return; }
    if (cur.length >= 3) { D.toast('Уже три задачи: снимите одну'); return; }
    const main = snap().main;
    cur.push(code);
    a9.tasks = cur; a9.main = main && cur.includes(main) ? main : code; a9.done = true;
    push9(); syncSteps();
    s.dirty = true;
    el.disabled = true; el.textContent = 'Добавлено в цели';
    D.toast('Задача добавлена в цели');
  });
  D.action('a12-vid', el => {
    const s = s12(), i = +el.dataset.arg;
    s.vids[i] = true; s.dirty = true;
    const row = document.querySelector('.sheet [data-vd="' + i + '"]');
    if (row) { row.querySelector('.cap').textContent = VIDEOS[i][1] + ' · просмотрен'; el.textContent = 'Ещё раз'; }
    if (Object.keys(s.vids).length >= VIDEOS.length) { s.last = 10; D.toast('Шаг 10 выполнен'); }
    else D.toast('Ролик открыт (макет)');
  });
  D.action('a12-save', el => {
    const s = s12(), n = +el.dataset.arg;
    const f = document.querySelector('.sheet #a12-f'), g = document.querySelector('.sheet #a12-g');
    const handle = v => { v = v.trim(); return v && v.charAt(0) !== '@' ? '@' + v : v; };
    switch (n) {
      case 1: if (!f.value.trim()) { D.toast('Впишите ответ или пропустите шаг'); return; } s.sport = f.value.trim(); push12(1); break;
      case 2: if (!f.value.trim()) { D.toast('Впишите ответ или пропустите шаг'); return; } s.use = f.value.trim(); push12(2); break;
      case 3:
        if (!f.value.trim() && !g.value.trim()) { D.toast('Впишите хотя бы один контакт'); return; }
        s.insta = handle(f.value); s.tg = handle(g.value); push12(3); break;
      case 4:
        if (!s.famTmp || !s.famTmp.family || !s.famTmp.kids) { D.toast('Выберите оба значения'); return; }
        s.family = s.famTmp.family; s.kids = s.famTmp.kids; s.famOk = true; push12(4); break;
      case 5: {
        if (!s.goalsEdit || s.goalsEdit.length < 2) { D.toast('Выберите хотя бы две задачи'); return; }
        const a9 = s9(), main = snap().main;
        a9.tasks = s.goalsEdit.slice();
        a9.main = main && a9.tasks.includes(main) ? main : a9.tasks[0];
        a9.done = true;
        push9();
        break;
      }
      case 6: if (!s.photo) { D.toast('Выберите фото или пропустите шаг'); return; } break;
      default: break;
    }
    delete s.skipped[n]; s.last = n; s.dirty = false; syncSteps();
    D.closeSheet(); D.toast('Шаг ' + n + ' выполнен'); rr();
  });

  /* ---------- A13 Ваш питч для интро ---------- */
  const sentences = t => (String(t).match(/[^.!?]+[.!?]+(?=\s|$)/g) || [String(t)]).filter(x => x.trim()).length;
  const feedLim = () => F.FEED_LIMIT || { intro: 400, minIntro: 20 };
  /* автофильтр интро (как в ленте, FR-FEED-06): внешние ссылки и телефоны не принимаются */
  function badContent(t) {
    const x = String(t || '');
    if (/(https?:\/\/|www\.|t\.me\/|\b[a-zа-я0-9-]+\.(ru|com|org|net|рф|io|me|ly|shop|store)\b)/i.test(x)) return true;
    const m = x.match(/\+?\d[\d\s().-]{8,}\d/g) || [];
    return m.some(v => v.replace(/\D/g, '').length >= 10);
  }
  const firstName = nm => String(nm || '').trim().split(/\s+/)[0] || ME.first;
  /* черновик строится только из полей профиля, без выдуманных фактов (AC-ONB-07) и читается как представление живой речью:
     имя и компания, чем занимается, что ищет, чем полезен; variant 1 — короткий */
  function genPitch(variant) {
    const sn = snap();
    const co = F.company && F.company('co00');
    const intro = 'Меня зовут ' + firstName(sn.name) + ', я из компании «' + sn.company + '».';
    const about = (co && sn.company === DEMO.company && co.desc ? (co.desc.match(/^.*?[.!?](?=\s|$)/) || [co.desc])[0] : '');
    const sphere = sn.sphere
      ? 'Наша сфера — ' + lowerFirst([sn.sphere, sn.sub].filter(Boolean).join(', ')) + (about ? ': ' + lowerFirst(trimDot(about)) : '') + '.'
      : (about || '');
    const need = sn.request ? 'Сейчас ' + lowerFirst(trimDot(sn.request)) + '.' : (sn.justMeet ? 'Приехал просто знакомиться.' : '');
    const use = sn.useful ? 'Могу помочь: ' + lowerFirst(trimDot(sn.useful)) + '.' : '';
    const bye = 'Буду рад познакомиться на фестивале.';
    if (variant === 1) return [intro, need, use].filter(Boolean).join(' ');
    let t = [intro, sphere, need, use, bye].filter(Boolean).join(' ');
    if (t.length > feedLim().intro) t = [intro, sphere, need, use].filter(Boolean).join(' ');
    return t;
  }
  function s13() {
    const s = D.st('A13');
    if (!s.init) {
      const who = 'Меня зовут ' + DEMO.first + ', я из компании «' + DEMO.company + '». ';
      const t0 = genPitch(0);
      /* два сохранённых черновика — пример на данных демо-участника; у другого человека черновиков пока нет */
      const sample = otherPerson() ? [] : [
        { id: 'dr1', title: 'Склады и партнёр по доставке', when: 'вчера, 21:10',
          text: who + 'Запускаем склад в новом регионе за один квартал. Ищу партнёра по доставке на юге.' },
        { id: 'dr2', title: 'Закупщики сетей и опыт запуска', when: 'сегодня, 08:05',
          text: who + 'Хочу познакомиться с закупщиками сетей, которым нужна логистика. Могу рассказать, как запустить склад и собрать команду продаж.' }
      ];
      Object.assign(s, { init: true, variant: 0, text: t0, base: t0, cur: null, published: false, postId: null, pubErr: false, progress: false, seq: 3, drafts: sample });
    }
    return s;
  }
  function pvCard(text, clamp) {
    return '<div class="card onb-pv"><div class="onb-pv-h">' + D.avatar(ME.name, 'sm') +
      '<div style="min-width:0"><div class="r-title">' + esc(ME.name) + '</div><div class="cap">Интро · ' + esc(ME.company) + '</div></div></div>' +
      '<div class="onb-pv-text' + (clamp ? ' clamp' : '') + '" data-pv>' + esc(text) + '</div>' +
      '<button class="onb-co-row" data-go="F12/co00">' + icon('building') + '<div><div class="t">' + esc(ME.company) + '</div><div class="s">Карточка компании</div></div>' + icon('chevR') + '</button></div>';
  }

  D.register('A13', {
    tab: null,
    meta: {
      title: 'A13 · Ваш питч для интро',
      role: 'Участник, усиление пути',
      fr: ['FR-ONB-07', 'FR-FEED-05', 'FR-PROF-10'],
      ac: ['AC-ONB-07', 'AC-AI-02'],
      what: [
        'Черновик интро от ИИ из профиля: 3–5 предложений живой речью («Меня зовут…, я из компании…, наша сфера…, сейчас…, могу помочь…»); редактируемое поле со счётчиком знаков (лимит интро из ленты, 400) и предпросмотр записи со ссылкой на карточку компании (F12/co00).',
        '«Предложить заново» меняет вариант черновика (полный и короткий); «Сохранить черновик» добавляет или обновляет запись в списке черновиков (у демо-участника изначально два образца, у другого человека список пуст); открытие черновика поверх несохранённых правок просит подтверждения.',
        '«Опубликовать в ленте» только по нажатию и только после подтверждения в листе; после подтверждения запись создаётся в ленте с пометкой «Проверит модератор», а главная кнопка меняется на «Открыть в ленте» (карточка R4 созданной записи); повторная публикация невозможна.',
        'Подпись «ИИ предлагает, публикуете вы».'
      ],
      rules: [
        'Публикация без нажатия и без подтверждения невозможна (D-49, AC-ONB-07); запись рекламного характера запрещена, о бизнесе рассказывают через интро (D-35); внешние ссылки и телефоны автофильтр отклоняет, как в ленте.',
        'Черновик строится только из полей профиля: название компании, отрасль, описание компании, запрос, польза; фактов, которых нет в профиле, в нём нет. Без ИИ подставляется тот же шаблон из полей профиля (AI-PITCH).',
        'Запись в ленте создаётся по тому же контракту, что и в R3 (FIX.FEED_POSTS, mine, review): видна в ленте с пометкой «Проверит модератор» (D-54).'
      ],
      depends: ['D-49', 'D-35', 'D-54']
    },
    html() {
      const s = s13();
      const lim = feedLim().intro;
      const cur = s.drafts.find(d => d.id === s.cur);
      const drafts = s.drafts.length
        ? '<div class="card onb-draft"><div class="list">' + s.drafts.map(d =>
          '<div class="row"><div class="grow"><div class="r-title">' + esc(d.title) + '</div><div class="r-sub">' + esc(d.when) + ' · ' + sentences(d.text) + ' ' + plural(sentences(d.text), ['предложение', 'предложения', 'предложений']) + '</div></div>' +
          '<button class="btn ' + (s.cur === d.id ? 'btn-ghost' : 'btn-secondary') + '" data-act="a13-open" data-arg="' + d.id + '">' + (s.cur === d.id ? 'Открыт' : 'Открыть') + '</button></div>').join('') + '</div></div>'
        : '<div class="onb-note">Черновиков пока нет: сохраните текст выше, и он появится здесь.</div>';
      const feedGo = s.postId ? 'R4/' + s.postId : 'R1';
      return '<div class="scr">' +
        D.head({ backHist: true, eyebrow: 'Усилить путь · шаг 8', title: 'Ваш питч для интро', sub: 'Коротко о вас и вашей компании для ленты', paren: paren('ИИ предлагает, публикуете вы') }) +
        '<div class="onb-body">' +
        (s.published ? '<div class="banner ok">' + icon('check') + '<div><div class="b-title">Интро отправлено в ленту</div><div class="cap">Запись проверит модератор, затем её увидят участники.</div>' +
          '<button class="onb-lnk" data-go="' + esc(feedGo) + '"><span>Открыть в ленте</span></button></div></div>' : '') +
        '<div class="field"><label for="a13-text">' + (cur ? 'Черновик «' + esc(cur.title) + '»' : 'Текст интро') + '</label>' +
        '<textarea class="textarea' + (s.pubErr ? ' err' : '') + '" id="a13-text" maxlength="' + lim + '" style="min-height:200px" placeholder="Расскажите, кто вы, чем занимаетесь и что ищете">' + esc(s.text) + '</textarea>' +
        '<span class="counter" data-cnt>' + s.text.length + ' / ' + lim + '</span></div>' +
        '<div class="sec-title" style="margin-top:2px">Как увидят в ленте</div>' + pvCard(s.text) +
        '<button class="btn btn-secondary btn-block" data-act="a13-save">' + icon('bookmark') + (cur ? 'Обновить черновик' : 'Сохранить черновик') + '</button>' +
        '<button class="btn btn-ghost btn-block" data-act="a13-regen">' + icon('refresh') + 'Предложить заново</button>' +
        (cur ? '<button class="btn btn-ghost btn-block btn-danger-text" data-act="a13-del">Удалить черновик</button>' : '') +
        '<div class="sec-title">Черновики · ' + s.drafts.length + '</div>' + drafts +
        '<div class="onb-end"></div></div>' +
        '<div class="onb-foot">' +
        (s.published
          ? '<button class="btn btn-primary btn-block" data-go="' + esc(feedGo) + '">Открыть в ленте</button>'
          : (s.pubErr ? '<div class="onb-err" data-puberr>В интро нельзя указывать внешние ссылки и телефоны. Расскажите о себе словами.</div>' : '') +
            '<button class="btn btn-primary btn-block" data-act="a13-pub-ask">Опубликовать в ленте</button>') +
        '</div></div>';
    },
    mount(host) {
      const s = s13();
      const lim = feedLim().intro;
      const ta = host.querySelector('#a13-text');
      const grow = () => { if (ta) { ta.style.height = 'auto'; ta.style.height = Math.max(200, ta.scrollHeight + 2) + 'px'; } };
      grow();
      if (ta) ta.addEventListener('input', () => {
        grow();
        s.text = ta.value;
        const c = host.querySelector('[data-cnt]'); if (c) c.textContent = ta.value.length + ' / ' + lim;
        const pv = host.querySelector('[data-pv]'); if (pv) pv.textContent = ta.value;
        if (s.pubErr) { s.pubErr = false; ta.classList.remove('err'); const er = host.querySelector('[data-puberr]'); if (er) er.remove(); }
      });
    }
  });
  D.action('a13-regen', () => { const s = s13(); s.variant = s.variant ? 0 : 1; s.text = genPitch(s.variant); s.base = s.text; s.cur = null; s.pubErr = false; D.toast('Предложен другой вариант'); rr(); });
  /* открытие черновика: если текст в поле менялся и не сохранён, сначала спрашиваем */
  function openDraft(id) {
    const s = s13(), d = s.drafts.find(x => x.id === id);
    if (!d) return;
    s.cur = d.id; s.text = d.text; s.base = d.text; s.pubErr = false;
    D.closeSheet(); rr();
    const sc = document.querySelector('.scr-host .scr'); if (sc) sc.scrollTop = 0;
  }
  D.action('a13-open', el => {
    const s = s13();
    if (s.text.trim() !== (s.base || '').trim()) {
      D.openSheet('<div class="onb-sheet"><div class="sheet-title">Открыть черновик?</div><div class="cap">Правки в тексте выше не сохранены и пропадут.</div>' +
        '<button class="btn btn-primary btn-block" data-act="a13-open-go" data-arg="' + esc(el.dataset.arg) + '">Открыть черновик</button>' +
        '<button class="btn btn-ghost btn-block" data-act="sheet-close">Вернуться к тексту</button></div>');
      return;
    }
    openDraft(el.dataset.arg);
  });
  D.action('a13-open-go', el => openDraft(el.dataset.arg));
  D.action('a13-save', () => {
    const s = s13(), t = s.text.trim();
    if (t.length < feedLim().minIntro) { D.toast('Напишите хотя бы пару предложений'); return; }
    const cur = s.drafts.find(d => d.id === s.cur);
    if (cur) { cur.text = t; cur.when = 'только что'; }
    else {
      const id = 'dr' + (++s.seq);
      const sn2 = t.match(/[^.!?]+[.!?]*/g) || [t];
      const title = trimDot((sn2[1] || sn2[0]).trim()).slice(0, 40);
      s.drafts.unshift({ id, title: title || 'Черновик ' + s.seq, when: 'только что', text: t });
      s.cur = id;
    }
    s.base = t; s.progress = true; s12().last = 8;
    D.toast('Черновик сохранён');
    rr();
  });
  D.action('a13-del', () => {
    const s = s13(), i = s.drafts.findIndex(d => d.id === s.cur);
    if (i >= 0) { s.drafts.splice(i, 1); s.cur = null; D.toast('Черновик удалён'); rr(); }
  });
  D.action('a13-pub-ask', () => {
    const s = s13(), t = s.text.trim();
    if (s.published) return;
    if (t.length < feedLim().minIntro) { D.toast('Напишите хотя бы пару предложений'); return; }
    if (badContent(t)) { s.pubErr = true; rr(); return; }
    D.openSheet('<div class="onb-sheet"><div class="sheet-title">Опубликовать в ленте?</div>' + pvCard(t, true) +
      '<div class="cap" style="margin-top:10px">Запись проверит модератор, затем её увидят участники. Рекламные посты запрещены: о бизнесе рассказывают через интро.</div>' +
      '<button class="btn btn-primary btn-block" data-act="a13-pub">Опубликовать</button>' +
      '<button class="btn btn-ghost btn-block" data-act="sheet-close">Вернуться к тексту</button></div>');
  });
  D.action('a13-pub', () => {
    const s = s13();
    if (s.published) { D.closeSheet(); return; }
    /* запись создаёт feed.create над FIX.S4.feed (первая запись автора — премодерация, элемент очереди P9): дальше её ведёт раздел «Лента» */
    const cr = F.feedCreatePost ? F.feedCreatePost({ type: 'insight', text: s.text.trim() }, { id: 'me', kind: 'participant' }) : { ok: false };
    if (!cr.ok) { D.closeSheet(); s.pubErr = true; D.toast('Запись не прошла проверку ленты: уберите контакты и ссылки'); rr(); return; }
    s.postId = cr.post.id;
    s.published = true; s.progress = true; s.base = s.text; s12().last = 8;
    D.closeSheet();
    D.toast(cr.queue ? 'Интро ушло на проверку модератору' : 'Интро опубликовано в ленте');
    rr();
    const sc = document.querySelector('.scr-host .scr'); if (sc) sc.scrollTop = 0;
  });

  /* ---------- A14 Уточняющие вопросы ---------- */
  const QS = [
    { q: 'Какой результат для бизнеса вы хотите получить за ближайшие 30–90 дней?', chips: [
      ['Выстроить продажи', 'sales'], ['Выйти в новые регионы', 'new_markets'], ['Закрыть вакансии и усилить команду', 'hire_team'], ['Найти финансирование', 'raise_money']] },
    { q: 'В какой сфере работает ваша компания?', chips: F.dict.SPHERES.slice(0, 4).map(sp => [sp.name]) },
    { q: 'Чем вы можете быть полезны другим участникам?', chips: [
      ['Опыт запуска и масштабирования'], ['Экспертиза в продажах'], ['Контакты поставщиков и закупщиков'], ['Пока только ищу решения', null, null, 'none']] }
  ];
  /* макет голосового ввода: «распознанный» текст берётся из профиля демо-участника */
  const voiceText = q => {
    if (!otherPerson()) {
      const gy = (ME.goalsYear || []).find(g => g.task) || {}, b = (ME.businesses || [])[0] || {};
      return [gy.task ? taskName(gy.task) : 'Открыть склады в двух новых регионах', b.sphere ? sphereName(b.sphere) : '', PS.val.givePhrase || ''][q] || '';
    }
    const sn = snap();
    return [PS.request || 'Хочу найти партнёров и клиентов', sn.sphere, PS.val.givePhrase || ''][q] || '';
  };
  /* Разбор свободного ответа в задачу словаря v4: по корням слов, считается число совпавших корней.
     Граница слова \b в JS не работает с кириллицей, поэтому границы заданы явно. При равенстве побеждает задача раньше
     в списке. */
  const wordRe = w => new RegExp('(^|[^а-яёa-z0-9])' + w + '($|[^а-яёa-z0-9])', 'i');
  const KEYS = [
    ['energy', [/здоров/i, /спорт/i, /медицин/i, /самочувств/i, /врач/i]],
    ['raise_money', [/инвест/i, /финанс/i, /капитал/i, /кредит/i, /лизинг/i, /заём/i, /займ/i]],
    ['income', [/ресурс/i, /выгор/i, /собственник/i, /приоритет/i, /состояни/i, /устал/i, /восстанов/i, /баланс/i]],
    ['ai', [/команд/i, /вакан/i, /найм/i, /персонал/i, wordRe('ии'), /нейросет/i, /искусственн/i, /внедр/i, /автоматиз/i, /сотрудник/i, /эффективн/i]],
    ['sales', [/продаж/i, /выруч/i, /прибыл/i, /клиент/i, /марж/i, /заявк/i, /расход/i, /налог/i, /обращен/i, /воронк/i]],
    ['scale', [/регион/i, /масштаб/i, /рынк/i, /выйти/i, /выход/i, /открыть/i, /расшир/i, /франшиз/i, /канал/i, /экспорт/i]],
    ['leisure', [/семь[яеёи]|семей/i, /отдых/i, wordRe('дет(и|ей|ск[а-я]*)'), /радост/i, /развлеч/i]],
    ['partners', [/партн/i, /связ/i, /знаком/i, /окружен/i, /нетворк/i]]
  ];
  const guessTask = t => {
    let best = null, bestN = 0;
    KEYS.forEach(k => { const n = k[1].filter(re => re.test(t)).length; if (n > bestN) { bestN = n; best = k[0]; } });
    return best;
  };
  /* сфера и подотрасль по названию из ответа: точное или частичное совпадение с именем сферы или подотрасли */
  const matchSphere = t => {
    const x = String(t).trim().toLowerCase(); if (x.length < 3) return null;
    for (const sp of F.dict.SPHERES) {
      if (sp.name.toLowerCase() === x || sp.name.toLowerCase().indexOf(x) >= 0) return { sphere: sp.id, sub: '' };
      for (const sub of sp.subs) if (sub.name.toLowerCase() === x || sub.name.toLowerCase().indexOf(x) >= 0) return { sphere: sp.id, sub: sub.id };
    }
    return null;
  };
  const sphereLabel = p => {
    if (!p) return '';
    const sp = sphereOf(p.sphere);
    const sub = sp ? (sp.subs.find(x => x.id === p.sub) || {}).name : '';
    return [sp ? sp.name : '', sub].filter(Boolean).join(' · ');
  };
  function s14() {
    const s = D.st('A14');
    if (!s.init) Object.assign(s, { init: true, q: 0, ans: [], draft: '', listening: false, phase: 'ask', stick: false, completed: false });
    return s;
  }
  function parsed(s) {
    const a = s.ans;
    const tk = a[0].dom ? taskOf(a[0].dom) : null;
    return {
      task: tk ? tk.id : guessTask(a[0].text),
      request: a[0].text,
      sphere: matchSphere(a[1].text),
      sphereRaw: a[1].text,
      useful: a[2].none ? '' : a[2].text
    };
  }
  const bot = (t, n) => '<div class="onb-msg bot">' + (n ? '<span class="onb-qn">Вопрос ' + n + ' из 3</span>' : '') + esc(t) + '</div>';
  const me = t => '<div class="onb-msg me">' + esc(t) + '</div>';
  function parsedRows(p) {
    const row = (k, v) => '<div class="onb-parsed-row"><div class="onb-parsed-k">' + k + '</div><div class="onb-parsed-v">' + v + '</div></div>';
    return row('Задача', p.task ? esc(taskName(p.task)) : 'Не определена: выберите в «Цели и запросы»') +
      row('Запрос', esc(p.request)) +
      row('Сфера', p.sphere ? esc(sphereLabel(p.sphere)) : esc(p.sphereRaw) + ' <span class="cap">· не из списка, уточните в профиле</span>') +
      row('Польза для других', p.useful ? esc(p.useful) : 'Не указана');
  }

  D.register('A14', {
    tab: null,
    meta: {
      title: 'A14 · Уточняющие вопросы',
      role: 'Участник, усиление пути',
      fr: ['FR-ONB-11', 'FR-AI-04', 'FR-ONB-03'],
      ac: ['AC-ONB-11', 'AC-AI-02'],
      what: [
        'Диалоговая оболочка над управляемым сценарием: три уточняющих вопроса (цель и запрос, отрасль, польза), ответы чипами или текстом.',
        'Кнопка микрофона: макет голосового ввода (состояние «слушаю», затем текст в поле, который виден и правится до отправки); подпись «распознавание речи уточняется».',
        'После третьего ответа бот показывает разобранные поля (цель, запрос, отрасль, польза); сохранение только кнопкой «Подтвердить и обновить путь».',
        'Итог «Путь обновлён» со ссылкой в «Мой путь» (B1); шаг 7 в «Усилить путь» получает статус «Готово».'
      ],
      rules: [
        'Режим «Диагност» разбирает свободные ответы в поля цели, запроса, отрасли и пользы; сам ничего не сохраняет, поля сохраняются после подтверждения (D-49).',
        'Без ИИ все вопросы доступны формой с тем же результатом; недоступность распознавания речи не блокирует ввод с клавиатуры (AC-ONB-11).',
        'Голосовой ввод (Whisper, сверить): сервис и обработка ПДн уточняются (O-22); в демо ответ подставляется из профиля.',
        'Подтверждённые поля обновляют цели, запрос и отрасль в диагностике; путь пересчитывается.'
      ],
      depends: ['D-49', 'D-52', 'O-22']
    },
    html() {
      const s = s14();
      let chat = bot('Задам три коротких вопроса, чтобы точнее настроить путь. Отвечайте чипом, текстом или голосом.');
      for (let i = 0; i < Math.min(s.q, 3); i++) chat += bot(QS[i].q, i + 1) + me(s.ans[i].text);
      let compose = '';
      if (s.q < 3) {
        const q = QS[s.q];
        chat += bot(q.q, s.q + 1) +
          '<div class="onb-quick">' + q.chips.map((c, i) => '<button class="chip" data-act="a14-chip" data-arg="' + i + '">' + esc(c[0]) + '</button>').join('') + '</div>';
        compose = '<div class="onb-compose"><div class="onb-compose-row">' +
          '<button class="icon-btn onb-mic' + (s.listening ? ' on' : '') + '" data-act="a14-mic" aria-label="' + (s.listening ? 'Остановить запись' : 'Голосовой ввод') + '" aria-pressed="' + s.listening + '">' + icon('mic') + '</button>' +
          (s.listening
            ? '<div class="onb-listen"><div class="onb-wave"><i></i><i></i><i></i><i></i><i></i></div><div class="onb-listen-t">Слушаю…</div></div>'
            : '<input class="input" id="a14-in" aria-label="Ваш ответ" placeholder="Напишите ответ" autocomplete="off" value="' + esc(s.draft) + '">') +
          '<button class="icon-btn onb-send" data-act="a14-send" aria-label="Отправить ответ"' + (s.listening ? ' disabled' : '') + '>' + icon('send') + '</button></div>' +
          '<div class="cap">Голосовой ввод: распознавание речи уточняется</div></div>';
      } else if (s.phase === 'parsed') {
        const p = parsed(s);
        chat += bot('Спасибо. Вот как я разобрал ваши ответы. В профиль они попадут после вашего подтверждения.') +
          '<div class="card onb-parsed">' + parsedRows(p) + '</div>' +
          '<button class="btn btn-primary btn-block" data-act="a14-confirm">Подтвердить и обновить путь</button>' +
          '<button class="btn btn-ghost btn-block" data-act="a14-restart">Ответить заново</button>';
      } else {
        const p = parsed(s);
        chat += '<div class="card onb-done accent-edge"><div class="card-head"><div class="card-title">Путь обновлён</div>' + icon('check') + '</div>' +
          '<ul><li>Задача: ' + esc(p.task ? taskName(p.task) : 'без изменений') + '</li><li>Запрос: ' + esc(p.request) + '</li><li>Сфера: ' + esc(p.sphere ? sphereLabel(p.sphere) : p.sphereRaw) + '</li></ul>' +
          '<div class="cap">Путь пересчитан по вашим ответам. Предложенные пункты ждут решения в «Мой путь»: примите, замените или уберите их.</div>' +
          '<button class="btn btn-primary btn-block" data-go="B1">Открыть «Мой путь»</button>' +
          '<button class="btn btn-ghost btn-block" data-act="a14-restart">Пройти ещё раз</button></div>';
      }
      return '<div class="scr">' +
        D.head({ backHist: true, eyebrow: 'Усилить путь · шаг 7', title: 'Уточняющие вопросы', sub: 'Три вопроса, чтобы подбор попал точнее', paren: paren('ИИ только предлагает, сохраняете вы кнопкой') }) +
        '<div class="onb-body"><div class="onb-chat" aria-live="polite">' + chat + '</div><div class="onb-end"></div></div>' + compose + '</div>';
    },
    mount(host) {
      const s = s14();
      const inp = host.querySelector('#a14-in');
      if (inp) {
        inp.addEventListener('input', () => { s.draft = inp.value; });
        inp.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); sendAnswer(); } });
      }
      if (s.stick) { s.stick = false; const sc = host.querySelector('.scr'); if (sc) sc.scrollTop = sc.scrollHeight; }
    }
  });
  let micTimer = null;
  function answer(text, dom, tpl, none) {
    const s = s14();
    s.ans.push({ text, dom: dom || null, tpl: tpl || null, none: !!none });
    s.q += 1; s.draft = ''; s.listening = false;
    if (s.q >= 3) s.phase = 'parsed';
    s.stick = true;
    D.rerender();
  }
  function sendAnswer() {
    const s = s14(), inp = document.querySelector('#a14-in');
    const t = (inp ? inp.value : s.draft).trim();
    if (!t) { D.toast('Напишите ответ или выберите вариант'); return; }
    answer(t, null);
  }
  D.action('a14-chip', el => { const s = s14(), c = QS[s.q].chips[+el.dataset.arg]; if (c) answer(c[0], c[1] || null, c[2] || null, c[3] === 'none'); });
  D.action('a14-send', () => sendAnswer());
  function stopListen() {
    clearTimeout(micTimer);
    const s = s14();
    if (!s.listening) return;
    s.listening = false;
    s.draft = voiceText(s.q);
    if (onScreen('A14')) { s.stick = true; D.rerender(); }
  }
  D.action('a14-mic', () => {
    const s = s14();
    if (s.listening) { stopListen(); return; }
    s.listening = true; s.stick = true;
    D.rerender();
    clearTimeout(micTimer);
    micTimer = setTimeout(stopListen, 1800);
  });
  D.action('a14-restart', () => { const s = s14(); Object.assign(s, { q: 0, ans: [], draft: '', listening: false, phase: 'ask' }); D.rerender(); });
  D.action('a14-confirm', () => {
    const s = s14(), p = parsed(s);
    if (p.task) {
      const a9 = s9(), cur = snap().goals.slice(), main = snap().main;
      if (!cur.includes(p.task) && cur.length < 3) cur.push(p.task);
      a9.tasks = cur; a9.main = main && cur.includes(main) ? main : (cur.includes(p.task) ? p.task : cur[0]); a9.done = true;
      push9();
    }
    const a10 = s10();
    a10.text = p.request; a10.tpl = p.task; a10.own = !p.task; a10.useful = p.useful; a10.done = true;
    push10(true);
    if (p.sphere) {
      const b = (ME.businesses || [])[0];
      if (b) { b.sphere = p.sphere.sphere; if (p.sphere.sub) b.sub = p.sphere.sub; }
      const s8s = s8(); s8s.sphere = p.sphere.sphere; if (p.sphere.sub) s8s.sub = p.sphere.sub;
    }
    s.completed = true; s.phase = 'done'; s.stick = true; s12().last = 7; syncSteps();
    D.toast('Путь обновлён');
    D.rerender();
  });

  /* @@APPEND@@ */
})();
