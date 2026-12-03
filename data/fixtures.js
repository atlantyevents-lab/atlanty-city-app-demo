/* Демонстрационные данные «Атланты Сити. Зима 2027» (v4: словарь FIX.DICT вместо рычагов, G-доменов и старых справочников). Все люди и компании вымышленные;
   залы, даты и форматы — настоящие. Числа в интерфейсе берутся только отсюда. */
window.FIX = Object.assign(window.FIX || {}, (function () {

  const ME = {
    name: 'Игорь Власов',
    first: 'Игорь',
    patronymic: 'Власов Игорь Олегович',
    company: 'Вектор Логистика',
    tariff: 'Бизнес',
    edition: 'Зима 2027',
    phone: '+7 900 123-45-67',
    email: 'i.vlasov@vector-logistika.ru',
    telegram: '@ivlasov_demo',
    memberSince: 'с 12.02.2027'
  };

  /* Демо-день — 27.02.2027 (суббота), текущее время 11:10 */
  const NOW = { day: '27.02', time: '11:10', dateLong: '27 февраля, суббота' };

  const DAYS = [
    { id: '25.02', label: '25.02', week: 'чт', title: 'Заезд', note: 'Регистрация, welcome-день' },
    { id: '26.02', label: '26.02', week: 'пт', title: 'День 1' },
    { id: '27.02', label: '27.02', week: 'сб', title: 'День 2', demo: true },
    { id: '28.02', label: '28.02', week: 'вс', title: 'День 3' }
  ];

  /* Залы — по панели программы 24.11 (решение заказчика): КипяТОЛК — зал congress (id сохранён),
     Шоша добавлена; Эдельвейс 400 и Магнолия 80 — по вместимости панельных залов.
     У Баллрума два зала, (С) — программа «Спутник».
     geo: демо-координаты точки зала (схема, не изыскание); siteId — метка E1 «Курорт»;
     pinId — метка E6 «Бухта»; mapNote — особая подпись листа точки. */
  const HALLS = [
    { id: 'congress', short: 'КипяТОЛК', name: 'КипяТОЛК', place: 'Экспо, 1-й этаж', cap: 500, zone: 'экспо', note: '4 камерных сектора, без общей сцены',
      geo: [36.5220, 56.5908], siteId: 'pin_bay', pinId: 'congress' },
    { id: 'edelveis', short: 'Эдельвейс', name: 'Эдельвейс', place: 'Основной отель, 1-й этаж', cap: 400, zone: 'отель',
      geo: [36.5238, 56.5920], siteId: 'pin_bay', pinId: 'erbelia', mapNote: 'основной отель: Эрбелия, 1-й этаж' },
    { id: 'magnolia', short: 'Магнолия', name: 'Магнолия', place: 'Основной отель, 9-й этаж', cap: 80, zone: 'отель', note: 'Бизнес и Первый класс',
      geo: [36.5241, 56.5917], siteId: 'pin_bay', pinId: 'erbelia', mapNote: 'основной отель: Эрбелия, 9-й этаж' },
    { id: 'ballroomB', short: 'Баллрум Б', name: 'Баллрум (Б)', place: 'Рэдиссон, 1-й этаж', cap: 400, zone: 'отель',
      geo: [36.5193, 56.5950], siteId: 'pin_bay', pinId: 'radisson' },
    { id: 'ballroomS', short: 'Баллрум С', name: 'Баллрум (С)', place: 'Рэдиссон, 1-й этаж', cap: 200, zone: 'отель', note: 'программа «Спутник»',
      geo: [36.5195, 56.5948], siteId: 'pin_bay', pinId: 'radisson' },
    { id: 'doybitsa', short: 'Дойбица', name: 'Дойбица', place: 'Экспо, 2-й этаж', cap: 50, zone: 'экспо',
      geo: [36.5217, 56.5906], siteId: 'pin_bay', pinId: 'congress' },
    { id: 'sobol', short: 'Соболь', name: 'Соболь', place: 'Экспо, 2-й этаж', cap: 70, zone: 'экспо',
      geo: [36.5215, 56.5904], siteId: 'pin_bay', pinId: 'congress' },
    { id: 'shosha', short: 'Шоша', name: 'Шоша', place: 'Экспо, 2-й этаж', cap: 40, zone: 'экспо',
      geo: [36.5213, 56.5902], siteId: 'pin_bay', pinId: 'congress' }
  ];
  /* Площадки E1 «Курорт» — 10 меток из OSM (pin_*). Точка «Вы здесь» — у Главной бухты. */
  const SITES = [
    { id: 'pin_bay', num: 1, name: 'Главная бухта', note: 'аквапарк, Конгресс Холл, отели — вся программа фестиваля' },
    { id: 'pin_yacht', num: 2, name: 'Яхт-клуб, причалы, пляж', note: 'активности и сервисы курорта' },
    { id: 'pin_family', num: 3, name: 'Семейный парк', note: 'активности и сервисы курорта' },
    { id: 'pin_banya', num: 4, name: 'Бани и причал', note: 'активности и сервисы курорта' },
    { id: 'pin_yamskaya', num: 5, name: 'Ямская слобода', note: 'активности и сервисы курорта' },
    { id: 'pin_akvatoriya', num: 6, name: 'Мультиспорт «Акватория лета»', note: 'активности и сервисы курорта' },
    { id: 'pin_ski', num: 7, name: 'Горка (зимняя трасса)', note: 'активности и сервисы курорта' },
    { id: 'pin_river', num: 8, name: 'Речной вокзал (строится)', note: 'активности и сервисы курорта' },
    { id: 'pin_golf', num: 9, name: 'Гольф-клуб', note: 'активности и сервисы курорта' },
    { id: 'pin_yamles', num: 10, name: 'Ямской лес', note: 'активности и сервисы курорта' }
  ];
  const YOU_ARE = [36.5206, 56.5900]; // «Вы здесь» — набережная у Главной бухты (демо)

  const hall = id => HALLS.find(h => h.id === id);

  /* Минуты переезда между точками (демо-матрица) */
  const TRAVEL = [
    ['edelveis', 'magnolia', 4], ['magnolia', 'edelveis', 4],
    ['edelveis', 'congress', 9], ['congress', 'edelveis', 9],
    ['congress', 'ballroomB', 12], ['ballroomB', 'congress', 12],
    ['ballroomB', 'ballroomS', 2], ['ballroomS', 'ballroomB', 2],
    ['magnolia', 'doybitsa', 10], ['doybitsa', 'magnolia', 10],
    ['doybitsa', 'sobol', 3], ['sobol', 'doybitsa', 3],
    ['doybitsa', 'shosha', 2], ['shosha', 'doybitsa', 2],
    ['sobol', 'shosha', 2], ['shosha', 'sobol', 2],
    ['shosha', 'congress', 4], ['congress', 'shosha', 4],
    ['shosha', 'magnolia', 10], ['magnolia', 'shosha', 10],
    ['shosha', 'ballroomB', 6], ['ballroomB', 'shosha', 6],
    ['doybitsa', 'congress', 4], ['congress', 'doybitsa', 4],
    ['congress', 'sobol', 4], ['sobol', 'congress', 4],
    ['ballroomB', 'sobol', 6], ['sobol', 'ballroomB', 6],
    ['edelveis', 'ballroomB', 8], ['ballroomB', 'edelveis', 8],
    ['magnolia', 'ballroomS', 3], ['ballroomS', 'magnolia', 3]
  ];
  const travelMin = (a, b) => {
    const f = TRAVEL.find(t => t[0] === a && t[1] === b);
    return f ? f[2] : null;
  };

  /* Спикеры — 24 вымышленных. mw: окна менторских встреч [день, время, стол 1–8] в Магнолии.
     У 10 спикеров окна есть; запись для Оптимума закрыта (access гостиной). */
  const SPEAKERS = {
    levin:    { name: 'Роман Левин',    company: 'СеверЛогистик',        role: 'операционный директор', expertise: ['cut_costs', 'raise_money'], mentor: { done: 31, mw: [['26.02','12:00',2],['26.02','15:30',5],['27.02','11:00',1],['28.02','14:00',3]] } },
    soroka:   { name: 'Елена Сорока',   company: 'Кофейная сеть «Зерно»', role: 'основатель, 14 точек',    expertise: ['sales', 'cut_costs'],           mentor: { done: 23, mw: [['26.02','13:30',4],['27.02','12:30',6],['27.02','16:00',2],['28.02','11:30',7]] } },
    garipov:  { name: 'Тимур Гарипов',  company: 'Финтех-стартап «Рассвет»', role: 'CTO',                   expertise: ['manage', 'hire_team'],        mentor: { done: 12, mw: [['26.02','16:30',1],['27.02','10:30',3],['28.02','15:30',5]] } },
    vetrova:  { name: 'Ольга Ветрова',  company: 'HR-агентство «Кадр»',   role: 'HR-директор, 600 человек', expertise: ['hire_team', 'cut_costs'],        mentor: { done: 15, mw: [['26.02','11:30',6],['27.02','14:30',4],['28.02','10:30',2]] } },
    frolov:   { name: 'Максим Фролов',  company: '«КлиентПоток»',         role: 'предприниматель, три выхода', expertise: ['scale', 'sales'],    mw: [] },
    demina:   { name: 'Наталья Демина', company: '«ФинСтарт»',           role: 'финансовый директор',    expertise: ['cut_costs', 'raise_money'],    mentor: { done: 18, mw: [['26.02','10:30',3],['27.02','13:30',7],['28.02','12:30',1]] } },
    kovalev:  { name: 'Андрей Ковалёв', company: 'Школа B2B-продаж «Вектор»', role: 'эксперт по продажам', expertise: ['sales', 'partners'],            mentor: { done: 27, mw: [['26.02','14:30',5],['27.02','15:30',2],['28.02','16:30',4]] } },
    roshchina:{ name: 'Светлана Рощина',company: '«Переговорная»',        role: 'бизнес-тренер',          expertise: ['strategy', 'energy'],       mentor: { done: 19, mw: [['26.02','17:30',8],['27.02','17:00',3],['28.02','13:30',6]] } },
    markov:   { name: 'Денис Марков',   company: '«АгроПак»',             role: 'коммерческий директор',  expertise: ['raise_money', 'exit_deal'] },
    zhukova:  { name: 'Ирина Жукова',   company: 'Юрфирма «Щит и Меч»',   role: 'юрист по сделкам',       expertise: ['raise_money', 'kids'] },
    belyaev:  { name: 'Сергей Беляев',  company: '«ИнвестКапитал»',       role: 'инвестиционный аналитик', expertise: ['exit_deal', 'raise_money'], mentor: { done: 14, mw: [['27.02','11:30',5],['28.02','11:00',8]] } },
    krylova:  { name: 'Мария Крылова',  company: '«БрендЛаб»',            role: 'бренд-стратег',          expertise: ['launch', 'scale'] },

    orlov:    { name: 'Виктор Орлов',   company: '«ЭкспортПуть»',         role: 'директор по экспорту',   expertise: ['scale', 'new_markets'] },
    smirnova: { name: 'Анна Смирнова',  company: '«Люди Про»',            role: 'HR-методолог',           expertise: ['hire_team', 'manage'] },
    tarasov:  { name: 'Игорь Тарасов',  company: '«СофтАрхитект»',        role: 'архитектор ИИ-решений',  expertise: ['manage', 'hire_team'], mentor: { done: 11, mw: [['26.02','12:30',8],['27.02','12:00',6],['28.02','14:30',2]] } },
    belova:   { name: 'Оксана Белова',  company: '«Учебный центр „Старт“»', role: 'методист',              expertise: ['manage', 'hire_team'] },
    gromov:   { name: 'Артём Громов',   company: '«Данные и Ко»',         role: 'аналитик данных',        expertise: ['cut_costs', 'raise_money'] },
    filippova: { name: 'Юлия Филиппова', company: '«Ритейл-Эксперт»',      role: 'эксперт по рознице',    expertise: ['sales'] },
    zaitsev:  { name: 'Никита Зайцев',  company: '«Продажи без отдела»',   role: 'основатель',             expertise: ['sales'] },
    morozova: { name: 'Дарья Морозова', company: '«Семейный капитал»',    role: 'наследственный управляющий', expertise: ['exit_deal', 'raise_money'] },
    volkov:   { name: 'Григорий Волков', company: '«ПромСтройМонтаж»',    role: 'генеральный директор',   expertise: ['raise_money', 'cut_costs'] },
    nikitina: { name: 'Софья Никитина', company: '«Гостиничный сервис»',  role: 'операционный директор',  expertise: ['sales'] },
    safonov:  { name: 'Роман Сафонов',  company: '«ТурПоток»',            role: 'основатель турагентства', expertise: ['new_markets', 'scale'] },
    ermakova: { name: 'Любовь Ермакова', company: '«КлинингПро»',         role: 'CEO сети клининга',      expertise: ['strategy'], mentor: { done: 13, mw: [['27.02','10:00',4],['27.02','15:00',8],['28.02','12:00',3]] } }
  };

  /* Форматы — реестр панели программы (analysis/11_FORMATS_AND_SESSION_TYPES.md): 30 позиций (29 прежних и «Экспертный стол» из снимка панели, волна 3),
     те же, что в TAXO.FORMATS (fx_shared.js); имена — как в панели, служебные демо-форматы добавлены.
     FORMAT_GROUPS — прежние группы цвета метки (деловая / гостиные и мастер-классы / для сопровождающих),
     используются progFilter; пять групп панели — FIX.FORMAT_GROUPS_PANEL в fx_program.js. */
  const FORMATS = [
    'Бизнес-встреча', 'Мастер-класс', 'Кейс', 'Лекция', 'Паблик-ток', 'Дискуссия', 'Личная презентация',
    'Атланты говорят', 'ТЭД', 'Питч-сессия', 'Тренд-репорт', 'Печа-куча', 'Тренинг', 'Квартирник', 'Интервью',
    'Практикум', 'Бизнес-разбор', 'Отношеничная', 'Страт-сессия', 'Развлекательный практикум', 'Митап',
    'Баттл', 'Синемалогия', 'Вечер бизнес-провалов',
    'Знакомишная', 'Партнёришная',
    'Экспертная гостиная', 'Менторская гостиная', 'Точка сборки', 'Экспертный стол'
  ];
  const FORMAT_GROUPS = {
    'деловая': ['Кейс', 'Дискуссия', 'Лекция', 'Интервью', 'Бизнес-разбор', 'Практикум', 'Питч-сессия'],
    'гостиные и мастер-классы': ['Экспертная гостиная', 'Экспертный стол'],
    'для сопровождающих': ['Атланты говорят']
  };
  const formatGroup = f => {
    for (const g in FORMAT_GROUPS) if (FORMAT_GROUPS[g].indexOf(f) >= 0) return g;
    return 'деловая';
  };

  /*
   * Сессии. Поля: id, day, time, dur (мин), title, format, hall, tasks (id задач словаря),
   * speakers[], cap, left (мест осталось), access: all|biz_fc|fc|sat, label/label2 (метки досуга),
   * changed (метка «изменено»), desc
   */
  const SESSIONS = [
    /* ---------- 25.02, заезд ---------- */
    { id: 's2501', day: '25.02', time: '12:00', dur: 90, title: 'Welcome-встреча: как устроен фестиваль', format: 'Атланты говорят', hall: 'edelveis', tasks: ['strategy'], label: 'biz', labelSrc: 'director', speakers: [], cap: 400, left: 120, access: 'all', desc: 'Регистрация, правила площадки, навигация по приложению.' },
    { id: 's2502', day: '25.02', time: '15:00', dur: 60, title: 'Нетворкинг заезда: знакомимся до старта', format: 'Атланты говорят', hall: 'ballroomB', tasks: ['strategy', 'partners'], label: 'biz', labelSrc: 'director', speakers: [], cap: 250, left: 40, access: 'all', desc: 'Свободный формат, координатор собирает таблицы интересов.' },
    { id: 's2503', day: '25.02', time: '18:30', dur: 120, title: 'Вечер открытия: слово основателей', format: 'Атланты говорят', hall: 'edelveis', tasks: ['scale'], label: 'fun', label2: 'biz', labelSrc: 'director', speakers: ['frolov'], cap: 400, left: 210, access: 'all', desc: 'Короткие выступления команды и партнёров, концерт.' },
    { id: 's2504', day: '25.02', time: '11:00', dur: 60, title: 'Заселение и welcome-кофе в лобби', format: 'Атланты говорят', hall: 'edelveis', tasks: ['strategy'], label: 'biz', labelSrc: 'director', speakers: [], cap: 200, left: 60, access: 'all', desc: 'Карта корпусов, куда идти с чемоданом, где завтрак.' },
    { id: 's2505', day: '25.02', time: '16:30', dur: 90, title: 'Экскурсия по экспо-зоне: план на три дня', format: 'Атланты говорят', hall: 'edelveis', tasks: ['scale'], label: 'biz', labelSrc: 'director', speakers: ['orlov'], cap: 300, left: 90, access: 'all', desc: 'Зоны, стенды, где будет КипяТОЛК. Маршрут по интересам.' },

    /* ---------- 26.02, день 1 ---------- */
    { id: 's2601', day: '26.02', time: '10:00', dur: 60, title: 'Утренняя зарядка и дыхание', format: 'Атланты говорят', hall: 'edelveis', tasks: ['energy'], label: 'sport', labelSrc: 'director', speakers: [], cap: 60, left: 18, access: 'all', desc: 'Спортивная разминка с тренером, все уровни.' },
    { id: 's2602', day: '26.02', time: '09:00', dur: 60, title: 'Кейс: сеть складов выросла с 3 до 11 точек за два года', format: 'Кейс', hall: 'ballroomB', tasks: ['cut_costs'], label: 'biz', labelSrc: 'dict', speakers: ['levin'], cap: 400, left: 96, access: 'all', desc: 'Что пришлось менять в процессах, людях и учёте на каждом этапе роста.' },
    { id: 's2603', day: '26.02', time: '12:00', dur: 60, title: 'Практикум: считаем юнит-экономику за 60 минут', format: 'Практикум', hall: 'doybitsa', tasks: ['cut_costs'], label: 'biz', labelSrc: 'dict', speakers: ['demina'], cap: 50, left: 12, access: 'all', desc: 'Своя таблица, свой продукт: считаем вместе на примере участника.' },
    { id: 's2604', day: '26.02', time: '13:30', dur: 90, title: 'Бизнес-разбор: заявка есть, сделки нет — где теряем', format: 'Бизнес-разбор', hall: 'magnolia', tasks: ['sales'], label: 'biz', labelSrc: 'dict', speakers: ['kovalev'], cap: 40, left: 7, access: 'biz_fc', desc: 'Разбор воронки участника на живых цифрах, вопросы из зала.' },
    { id: 's2605', day: '26.02', time: '15:30', dur: 60, title: 'Дискуссия: где искать первых 100 клиентов B2B', format: 'Дискуссия', hall: 'edelveis', tasks: ['sales'], label: 'biz', labelSrc: 'dict', speakers: ['kovalev', 'soroka'], cap: 400, left: 88, access: 'all', desc: 'Каналы, которые сработали у спикеров, и честная цена каждого.' },
    { id: 's2606', day: '26.02', time: '17:00', dur: 60, title: 'Экспертная гостиная: найм линейного персонала в 2027', format: 'Экспертная гостиная', hall: 'sobol', tasks: ['hire_team', 'outlook_2027'], label: 'biz', labelSrc: 'dict', speakers: ['vetrova'], cap: 12, left: 3, access: 'biz_fc', desc: 'Столы по 8–12 мест, модератор держит регламент.' },
    { id: 's2607', day: '26.02', time: '19:00', dur: 90, title: 'Вечер «Спутник»: детская программа и родительский нетворкинг', format: 'Атланты говорят', hall: 'ballroomS', tasks: ['relations', 'kids'], label: 'family', labelSrc: 'director', speakers: [], cap: 150, left: 55, access: 'sat', desc: 'Параллельно: детский клуб в соседнем зале.' },
    { id: 's2608', day: '26.02', time: '10:00', dur: 60, title: 'Лекция: как читать управленческую отчётность', format: 'Лекция', hall: 'ballroomB', tasks: ['cut_costs'], label: 'biz', labelSrc: 'dict', speakers: ['gromov'], cap: 250, left: 60, access: 'all', desc: 'P&L, cash-flow, точка безубыточности — на языке собственника.' },
    { id: 's2609', day: '26.02', time: '11:30', dur: 60, title: 'Дискуссия: кредит, лизинг или своя касса — выбор финансирования', format: 'Дискуссия', hall: 'edelveis', tasks: ['raise_money'], label: 'biz', labelSrc: 'dict', speakers: ['demina', 'volkov'], cap: 400, left: 140, access: 'all', desc: 'Три реальных решения с цифрами: что выбрали и почему.' },
    { id: 's2610', day: '26.02', time: '13:30', dur: 60, title: 'Кейс: подняли цену на 18% и не потеряли ни клиента', format: 'Кейс', hall: 'edelveis', tasks: ['sales'], label: 'biz', labelSrc: 'dict', speakers: ['filippova'], cap: 400, left: 210, access: 'all', desc: 'Как готовили клиентов, что говорили менеджеры, где был риск.' },
    { id: 's2611', day: '26.02', time: '15:00', dur: 45, title: 'Практикум: считаем маржу по SKU за 45 минут', format: 'Практикум', hall: 'doybitsa', tasks: ['cut_costs'], label: 'biz', labelSrc: 'dict', speakers: ['gromov'], cap: 50, left: 15, access: 'all', desc: 'Свои позиции на доске, общая методика сверки.' },
    { id: 's2612', day: '26.02', time: '16:30', dur: 60, title: 'Интервью: как «АгроПак» пережил два неурожая', format: 'Интервью', hall: 'ballroomB', tasks: ['raise_money'], label: 'biz', labelSrc: 'dict', speakers: ['markov'], cap: 250, left: 70, access: 'all', desc: 'Подушка, страховка, разговор с банком — что спасло.' },
    { id: 's2613', day: '26.02', time: '18:00', dur: 60, title: 'Экспертная гостиная: дебиторка — как её вернуть без суда', format: 'Экспертная гостиная', hall: 'sobol', tasks: ['raise_money'], label: 'biz', label2: 'fun', labelSrc: 'dict', speakers: ['zhukova'], cap: 30, left: 8, access: 'biz_fc', desc: 'Претензии, рассрочки, коллекторы: границы дозволенного.' },
    { id: 's2614', day: '26.02', time: '12:30', dur: 60, title: 'Дискуссия: повторные продажи — система, а не удача', format: 'Дискуссия', hall: 'edelveis', tasks: ['sales'], label: 'biz', labelSrc: 'dict', speakers: ['nikitina', 'filippova'], cap: 400, left: 180, access: 'all', desc: 'Программы лояльности, которые окупаются за квартал.' },
    { id: 's2615', day: '26.02', time: '13:00', dur: 60, title: 'Практикум: карта пути клиента за один вечер', format: 'Практикум', hall: 'doybitsa', tasks: ['sales'], label: 'biz', labelSrc: 'dict', speakers: ['soroka'], cap: 50, left: 20, access: 'all', desc: 'От первого касания до рекомендации: рисуем свою карту.' },
    { id: 's2616', day: '26.02', time: '14:30', dur: 60, title: 'Кейс: сарафан заменили рассылкой — выросли в 2,4 раза', format: 'Кейс', hall: 'ballroomB', tasks: ['sales'], label: 'biz', labelSrc: 'dict', speakers: ['zaitsev'], cap: 250, left: 95, access: 'all', desc: 'Сегменты, триггеры, честная цена канала.' },
    { id: 's2617', day: '26.02', time: '14:30', dur: 60, title: 'Дискуссия: B2B-продажи без отдела продаж', format: 'Дискуссия', hall: 'edelveis', tasks: ['sales'], label: 'biz', labelSrc: 'dict', speakers: ['kovalev', 'frolov'], cap: 400, left: 160, access: 'all', desc: 'Основатели продают сами: как устроено у них.' },
    { id: 's2618', day: '26.02', time: '17:30', dur: 60, title: 'Экспертная гостиная: удержание клиентов в сезон спада', format: 'Экспертная гостиная', hall: 'magnolia', tasks: ['sales'], label: 'biz', labelSrc: 'dict', speakers: ['filippova'], cap: 12, left: 4, access: 'biz_fc', desc: 'Что работает, когда новых клиентов нет.' },
    { id: 's2619', day: '26.02', time: '19:30', dur: 90, title: 'Вечерний нетворкинг: первый день, итоги', format: 'Атланты говорят', hall: 'ballroomB', tasks: ['strategy', 'partners'], label: 'fun', label2: 'biz', labelSrc: 'director', speakers: [], cap: 250, left: 120, access: 'all', desc: 'Свободные столы, бар, знакомства по интересам.' },

    /* ---------- 27.02, день 2 (демо) ---------- */
    { id: 's2701', day: '27.02', time: '09:00', dur: 60, title: 'Атланты говорят: как устроен день', format: 'Атланты говорят', hall: 'edelveis', tasks: ['strategy'], label: 'biz', labelSrc: 'director', speakers: [], cap: 400, left: 140, access: 'all', desc: 'Карта дня, правила записи, где что происходит.' },
    { id: 's2702', day: '27.02', time: '10:00', dur: 60, title: 'Кейс: маржа в логистике — считаем честно', format: 'Кейс', hall: 'edelveis', tasks: ['cut_costs'], label: 'biz', labelSrc: 'dict', speakers: ['levin'], cap: 400, left: 74, access: 'all', desc: 'Из чего складывается маржа на маршруте и где она утекает.' },
    { id: 's2703', day: '27.02', time: '11:00', dur: 60, title: 'Дискуссия: ИИ в операционке — что внедрять первым', format: 'Дискуссия', hall: 'edelveis', tasks: ['ai', 'manage'], label: 'biz', labelSrc: 'dict', speakers: ['garipov', 'demina'], cap: 400, left: 160, access: 'all', desc: 'Три кейса внедрения, что сработало и что сгорело бюджет.' },
    { id: 's2704', day: '27.02', time: '11:35', dur: 60, title: 'Экспертная гостиная: продажи через партнёрскую сеть', format: 'Экспертная гостиная', hall: 'magnolia', tasks: ['sales', 'partners'], label: 'biz', labelSrc: 'dict', speakers: ['kovalev'], cap: 12, left: 4, access: 'biz_fc', desc: 'Формат «стол 8–12»: модератор, регламент, вопросы по таймеру.' },
    { id: 's2705', day: '27.02', time: '12:30', dur: 90, title: 'Практикум: юнит-экономика для нетехнаря', format: 'Практикум', hall: 'doybitsa', tasks: ['cut_costs'], label: 'biz', labelSrc: 'dict', speakers: ['demina', 'soroka'], cap: 50, left: 9, access: 'all', desc: 'Считаем продукт кофейни и онлайн-школы на одном листе.' },
    { id: 's2706', day: '27.02', time: '14:30', dur: 60, title: 'Питч-сессия: пять команд, пять минут', format: 'Питч-сессия', hall: 'congress', tasks: ['scale'], label: 'biz', labelSrc: 'director', speakers: ['frolov'], cap: 500, left: 230, access: 'all', desc: 'Пять отобранных команд по пять минут, затем вопросы зала.' },
    { id: 's2707', day: '27.02', time: '14:00', dur: 60, title: 'Бизнес-разбор: продукт есть, клиентов нет', format: 'Бизнес-разбор', hall: 'sobol', tasks: ['sales'], label: 'biz', labelSrc: 'dict', speakers: ['soroka'], cap: 30, left: 6, access: 'biz_fc', changed: true, desc: 'Кейс участника: как перестроить первые касания.' },
    { id: 's2708', day: '27.02', time: '15:00', dur: 60, title: 'Дискуссия: команда под нагрузкой — удержание без бюджета', format: 'Дискуссия', hall: 'edelveis', tasks: ['hire_team'], label: 'biz', labelSrc: 'dict', speakers: ['vetrova', 'garipov'], cap: 400, left: 120, access: 'all', desc: 'Системы мотивации, которые держат людей в кризис роста.' },
    { id: 's2709', day: '27.02', time: '15:00', dur: 60, title: 'Кейс: WMS-система за три месяца — что сломалось', format: 'Кейс', hall: 'doybitsa', tasks: ['manage'], label: 'biz', labelSrc: 'dict', speakers: ['garipov'], cap: 40, left: 11, access: 'all', desc: 'Честный разбор внедрения: сроки, деньги, люди.' },
    { id: 's2710', day: '27.02', time: '15:30', dur: 60, title: 'Атланты говорят: состояние предпринимателя', format: 'Атланты говорят', hall: 'ballroomS', tasks: ['strategy', 'energy'], label: 'health', label2: 'family', labelSrc: 'director', speakers: ['roshchina'], cap: 150, left: 64, access: 'sat', changed: true, desc: 'О нагрузке, решениях и сне. Формат разговора, не лекции.' },
    { id: 's2711', day: '27.02', time: '16:00', dur: 60, title: 'Экспертная гостиная: выход на новые регионы', format: 'Экспертная гостиная', hall: 'sobol', tasks: ['new_markets'], label: 'biz', labelSrc: 'dict', speakers: ['frolov'], cap: 12, left: 5, access: 'biz_fc', desc: 'Как выбирали первый город и что оказалось сложнее всего.' },
    { id: 's2712', day: '27.02', time: '17:00', dur: 60, title: 'Практикум: переговоры о цене — разбор живых кейсов', format: 'Практикум', hall: 'doybitsa', tasks: ['strategy'], label: 'personal', labelSrc: 'dict', speakers: ['roshchina'], cap: 40, left: 14, access: 'all', desc: 'Участники приносят свои кейсы, разбор в парах.' },
    { id: 's2713', day: '27.02', time: '17:00', dur: 60, title: 'Кейс: факторинг против кредита — математика решения', format: 'Кейс', hall: 'ballroomB', tasks: ['raise_money'], label: 'biz', labelSrc: 'dict', speakers: ['levin'], cap: 250, left: 21, access: 'all', desc: 'Считаем два сценария на одном договоре.' },
    { id: 's2714', day: '27.02', time: '18:00', dur: 60, title: 'Дискуссия: B2B-продажи без отдела продаж', format: 'Дискуссия', hall: 'edelveis', tasks: ['sales'], label: 'biz', labelSrc: 'dict', speakers: ['filippova'], cap: 400, left: 180, access: 'all', desc: 'Основатели продают сами: как устроено у них.' },
    { id: 's2715', day: '27.02', time: '19:00', dur: 90, title: 'Вечерний нетворкинг: бар основного отеля', format: 'Атланты говорят', hall: 'edelveis', tasks: ['strategy', 'partners'], label: 'fun', label2: 'biz', labelSrc: 'director', speakers: [], cap: 400, left: 260, access: 'all', desc: 'Музыка, еда, свободные столы для разговоров.' },
    { id: 's2716', day: '27.02', time: '21:00', dur: 60, title: 'Атланты говорят: итоги дня и вопросы спикерам', format: 'Атланты говорят', hall: 'edelveis', tasks: ['cut_costs'], label: 'biz', labelSrc: 'director', speakers: ['levin', 'vetrova'], cap: 200, left: 45, access: 'all', desc: 'Вопросы из чата, короткие ответы, планы на завтра.' },
    { id: 's27018', day: '27.02', time: '11:00', dur: 60, title: 'Лекция: найм без HR — скрининг за 15 минут', format: 'Лекция', hall: 'ballroomB', tasks: ['hire_team'], label: 'biz', labelSrc: 'dict', speakers: ['smirnova'], cap: 250, left: 80, access: 'all', desc: 'Вопросы, которые отсеивают 80% кандидатов честно.' },
    { id: 's27019', day: '27.02', time: '12:30', dur: 60, title: 'Дискуссия: ИИ-ассистенты в поддержке — где граница', format: 'Дискуссия', hall: 'ballroomB', tasks: ['ai', 'cut_costs'], label: 'biz', labelSrc: 'dict', speakers: ['tarasov', 'belova'], cap: 400, left: 190, access: 'all', desc: 'Что отдаём машине, что оставляем людям.' },
    { id: 's27020', day: '27.02', time: '14:00', dur: 60, title: 'Практикум: скрипт онбординга нового сотрудника', format: 'Практикум', hall: 'doybitsa', tasks: ['hire_team'], label: 'biz', labelSrc: 'dict', speakers: ['belova'], cap: 50, left: 22, access: 'all', desc: 'Первые две недели: чек-лист, наставник, точки контроля.' },
    { id: 's27021', day: '27.02', time: '15:30', dur: 60, title: 'Кейс: команда из 8 человек делает работу 30 — система', format: 'Кейс', hall: 'ballroomB', tasks: ['hire_team'], label: 'biz', labelSrc: 'dict', speakers: ['vetrova'], cap: 250, left: 66, access: 'all', desc: 'Роли, регламенты, что автоматизировали и что нет.' },
    { id: 's27022', day: '27.02', time: '17:00', dur: 60, title: 'Экспертная гостиная: удержание топов — что реально работает', format: 'Экспертная гостиная', hall: 'sobol', tasks: ['manage'], label: 'biz', labelSrc: 'dict', speakers: ['garipov'], cap: 12, left: 5, access: 'biz_fc', desc: 'Опционы, менторство, проекты — честный разбор.' },
    { id: 's27023', day: '27.02', time: '12:00', dur: 60, title: 'Кейс: выход в новый город за 90 дней', format: 'Кейс', hall: 'edelveis', tasks: ['new_markets'], label: 'biz', labelSrc: 'dict', speakers: ['safonov'], cap: 400, left: 140, access: 'all', desc: 'Первые 10 клиентов, первые ошибки, точка окупаемости.' },
    { id: 's27024', day: '27.02', time: '14:00', dur: 60, title: 'Дискуссия: франшиза или свои точки — честный счёт', format: 'Дискуссия', hall: 'edelveis', tasks: ['launch'], label: 'biz', labelSrc: 'dict', speakers: ['krylova'], cap: 400, left: 150, access: 'all', desc: 'Роялти против контроля: где граница.' },
    { id: 's27025', day: '27.02', time: '16:00', dur: 60, title: 'Практикум: тест нового рынка на $500', format: 'Практикум', hall: 'doybitsa', tasks: ['new_markets', 'launch'], label: 'biz', labelSrc: 'dict', speakers: ['orlov'], cap: 50, left: 17, access: 'all', desc: 'Лендинг, реклама, 20 интервью — план проверки спроса.' },
    { id: 's27026', day: '27.02', time: '18:30', dur: 60, title: 'Атланты говорят: здоровье предпринимателя', format: 'Атланты говорят', hall: 'ballroomS', tasks: ['energy'], label: 'health', label2: 'family', labelSrc: 'director', speakers: ['roshchina'], cap: 150, left: 70, access: 'sat', desc: 'Сон, спорт, границы — разговор с врачом и психологом.' },
    { id: 's27027', day: '27.02', time: '10:00', dur: 60, title: 'Лекция: контент-маркетинг без контент-мейкера', format: 'Лекция', hall: 'ballroomB', tasks: ['scale', 'outlook_2027'], label: 'biz', labelSrc: 'dict', speakers: ['krylova'], cap: 250, left: 88, access: 'all', desc: 'Что публиковать, где и как измерять результат.' },
    { id: 's27028', day: '27.02', time: '13:30', dur: 60, title: 'Дискуссия: partner-каналы — с кем идти в рост', format: 'Дискуссия', hall: 'ballroomB', tasks: ['scale'], label: 'biz', labelSrc: 'dict', speakers: ['orlov', 'safonov'], cap: 400, left: 200, access: 'all', desc: 'Банки, ритейл, агрегаторы: что реально даёт клиентов.' },

    /* ---------- 28.02, день 3 ---------- */
    { id: 's2801', day: '28.02', time: '09:30', dur: 60, title: 'Утренняя зарядка и дыхание', format: 'Атланты говорят', hall: 'edelveis', tasks: ['energy'], label: 'sport', labelSrc: 'director', speakers: [], cap: 60, left: 25, access: 'all', desc: 'Последняя разминка фестиваля.' },
    { id: 's2802', day: '28.02', time: '09:00', dur: 60, title: 'Кейс: как «КлиентПоток» сократил цикл сделки вдвое', format: 'Кейс', hall: 'ballroomB', tasks: ['scale'], label: 'biz', labelSrc: 'dict', speakers: ['krylova'], cap: 400, left: 110, access: 'all', desc: 'CRM-автоматизация: что настроили первыми.' },
    { id: 's2803', day: '28.02', time: '12:30', dur: 60, title: 'Дискуссия: партнёрства, которые работают', format: 'Дискуссия', hall: 'edelveis', tasks: ['raise_money'], label: 'biz', labelSrc: 'dict', speakers: ['markov'], cap: 400, left: 150, access: 'all', desc: 'Кросс-промо, совместные продукты, реферальные схемы.' },
    { id: 's2804', day: '28.02', time: '13:30', dur: 60, title: 'Экспертная гостиная: финансы малого бизнеса', format: 'Экспертная гостиная', hall: 'sobol', tasks: ['raise_money'], label: 'biz', labelSrc: 'dict', speakers: ['gromov'], cap: 12, left: 6, access: 'biz_fc', desc: 'Подушка, кредитка, факторинг: честный разбор.' },
    { id: 's2805', day: '28.02', time: '15:30', dur: 60, title: 'Практикум: упаковка оффера за один вечер', format: 'Практикум', hall: 'doybitsa', tasks: ['sales'], label: 'biz', labelSrc: 'dict', speakers: ['zaitsev'], cap: 50, left: 18, access: 'all', desc: 'Превращаем описание услуги в оффер, который продаёт.' },
    { id: 's2806', day: '28.02', time: '16:30', dur: 90, title: 'Атланты говорят: итоги и закрытие фестиваля', format: 'Атланты говорят', hall: 'edelveis', tasks: ['strategy'], label: 'biz', label2: 'fun', labelSrc: 'director', speakers: ['roshchina'], cap: 400, left: 300, access: 'all', desc: 'Церемония закрытия, вручение наград, анонсы лета.' },
    { id: 's2807', day: '28.02', time: '18:30', dur: 60, title: 'Экспертная гостиная: состояние предпринимателя', format: 'Экспертная гостиная', hall: 'magnolia', tasks: ['strategy', 'energy'], label: 'health', label2: 'personal', labelSrc: 'director', speakers: ['ermakova'], cap: 12, left: 8, access: 'biz_fc', desc: 'Вечерний формат для Бизнеса и Первого класса.' },
    { id: 's2808', day: '28.02', time: '10:00', dur: 60, title: 'Лекция: как подготовить компанию к продаже', format: 'Лекция', hall: 'ballroomB', tasks: ['exit_deal'], label: 'biz', labelSrc: 'dict', speakers: ['belyaev'], cap: 250, left: 75, access: 'all', desc: 'Финансовая модель, команда, зависимости — что смотрит покупатель.' },
    { id: 's2809', day: '28.02', time: '13:30', dur: 60, title: 'Дискуссия: инвестиции в команду или в продукт', format: 'Дискуссия', hall: 'edelveis', tasks: ['exit_deal'], label: 'biz', labelSrc: 'dict', speakers: ['markov', 'morozova'], cap: 400, left: 160, access: 'all', desc: 'Где точка возврата: два кейса с разной стратегией.' },
    { id: 's2810', day: '28.02', time: '14:00', dur: 60, title: 'Кейс: разделили бизнес с партнёром без суда', format: 'Кейс', hall: 'ballroomB', tasks: ['raise_money'], label: 'biz', labelSrc: 'dict', speakers: ['zhukova'], cap: 250, left: 82, access: 'all', desc: 'Соглашение о выходе, оценка доли, график выплат.' },
    { id: 's2811', day: '28.02', time: '14:30', dur: 60, title: 'Практикум: таблица рисков для своего бизнеса', format: 'Практикум', hall: 'doybitsa', tasks: ['raise_money'], label: 'biz', labelSrc: 'dict', speakers: ['morozova'], cap: 50, left: 19, access: 'all', desc: 'Десять рисков, вероятность и цена — своя матрица.' },
    { id: 's2812', day: '28.02', time: '16:00', dur: 60, title: 'Экспертная гостиная: наследование бизнеса — что предусмотреть', format: 'Экспертная гостиная', hall: 'sobol', tasks: ['kids', 'exit_deal'], label: 'family', label2: 'biz', labelSrc: 'dict', speakers: ['zhukova', 'morozova'], cap: 12, left: 7, access: 'biz_fc', desc: 'Устав, доверенности, преемник — разговор без табу.' },
    { id: 's2813', day: '28.02', time: '18:00', dur: 60, title: 'Дискуссия: когда пора остановиться и продать', format: 'Дискуссия', hall: 'edelveis', tasks: ['exit_deal'], label: 'biz', label2: 'fun', labelSrc: 'dict', speakers: ['belyaev', 'markov'], cap: 250, left: 90, access: 'all', desc: 'Сигналы, оценки, переговоры о цене.' },
    { id: 's2814', day: '28.02', time: '11:30', dur: 60, title: 'Лекция: делегирование, которое не разваливается', format: 'Лекция', hall: 'edelveis', tasks: ['strategy'], label: 'personal', labelSrc: 'dict', speakers: ['ermakova'], cap: 400, left: 130, access: 'all', desc: 'Что отдавать, что контролировать, как не быть bottleneck.' },
    { id: 's2815', day: '28.02', time: '12:30', dur: 60, title: 'Практикум: личная операционная система собственника', format: 'Практикум', hall: 'doybitsa', tasks: ['strategy', 'income'], label: 'personal', labelSrc: 'dict', speakers: ['ermakova'], cap: 50, left: 16, access: 'all', desc: 'Календарь, решения, энергия — система на неделю.' },
    { id: 's2816', day: '28.02', time: '15:30', dur: 60, title: 'Интервью: три выхода и что осталось после каждого', format: 'Интервью', hall: 'ballroomB', tasks: ['strategy'], label: 'personal', labelSrc: 'dict', speakers: ['ermakova'], cap: 250, left: 70, access: 'all', desc: 'Деньги, команда, смысл — честный счёт.' },
    { id: 's2817', day: '28.02', time: '19:00', dur: 90, title: 'Вечер закрытия: награждение и тосты', format: 'Атланты говорят', hall: 'ballroomB', tasks: ['strategy', 'leisure'], label: 'fun', labelSrc: 'director', speakers: [], cap: 250, left: 60, access: 'all', desc: 'Итоги фестиваля, лучшие истории, до встречи летом.' },
    { id: 's2818', day: '28.02', time: '12:00', dur: 60, title: 'Дискуссия: второй бизнес после первого — когда', format: 'Дискуссия', hall: 'ballroomB', tasks: ['scale'], label: 'biz', labelSrc: 'dict', speakers: ['krylova'], cap: 400, left: 170, access: 'all', desc: 'Фокус против диверсификации: два мнения.' },

    /* --- добивка расписания: параллельные сессии и малые залы --- */
    { id: 's2620', day: '26.02', time: '12:00', dur: 60, title: 'Лекция: налоги для малого бизнеса без бухгалтера', format: 'Лекция', hall: 'ballroomB', tasks: ['cut_costs'], label: 'biz', labelSrc: 'dict', speakers: ['volkov'], cap: 400, left: 150, access: 'all', desc: 'УСН, патент, НПД: что выбрать и когда пересматривать.' },
    { id: 's2621', day: '26.02', time: '11:00', dur: 60, title: 'Практикум: первый десяток клиентов за месяц', format: 'Практикум', hall: 'doybitsa', tasks: ['sales'], label: 'biz', labelSrc: 'dict', speakers: ['zaitsev'], cap: 50, left: 21, access: 'all', desc: 'Список из 50 имён, три касания, честная воронка.' },
    { id: 's2622', day: '26.02', time: '13:00', dur: 60, title: 'Интервью: сервис, который возвращает клиентов', format: 'Интервью', hall: 'ballroomB', tasks: ['sales'], label: 'biz', labelSrc: 'dict', speakers: ['nikitina'], cap: 250, left: 78, access: 'all', desc: 'Как устроен гостевой сервис в сети из 30 объектов.' },
    { id: 's2623', day: '26.02', time: '15:00', dur: 60, title: 'Экспертная гостиная: ценообразование без боли', format: 'Экспертная гостиная', hall: 'magnolia', tasks: ['cut_costs'], label: 'biz', labelSrc: 'dict', speakers: ['gromov'], cap: 12, left: 5, access: 'biz_fc', desc: 'Себестоимость, рынок, ценность — три опоры цены.' },
    { id: 's2624', day: '26.02', time: '17:00', dur: 60, title: 'Дискуссия: деньги и данные — где пересекаются', format: 'Дискуссия', hall: 'edelveis', tasks: ['raise_money'], label: 'biz', labelSrc: 'dict', speakers: ['volkov'], cap: 400, left: 190, access: 'all', desc: 'Какие цифры реально влияют на решение, а какие шум.' },
    { id: 's2625', day: '26.02', time: '18:00', dur: 60, title: 'Практикум: план-факт за один вечер', format: 'Практикум', hall: 'doybitsa', tasks: ['cut_costs'], label: 'biz', label2: 'fun', labelSrc: 'dict', speakers: ['volkov'], cap: 50, left: 24, access: 'all', desc: 'Простой шаблон, который показывает отклонение за минуту.' },
    { id: 's2626', day: '26.02', time: '11:30', dur: 60, title: 'Экспертная гостиная: переговоры с закупками', format: 'Экспертная гостиная', hall: 'sobol', tasks: ['raise_money'], label: 'biz', labelSrc: 'dict', speakers: ['zhukova'], cap: 30, left: 9, access: 'biz_fc', desc: 'Условия, отсрочки, гарантии — что просить у поставщика.' },
    { id: 's2627', day: '26.02', time: '17:30', dur: 60, title: 'Атланты говорят: вечерний разговор о продажах', format: 'Атланты говорят', hall: 'ballroomB', tasks: ['strategy'], label: 'biz', labelSrc: 'director', speakers: [], cap: 250, left: 110, access: 'all', desc: 'Разговорный формат: что мешает продавать собственнику.' },
    { id: 's2628', day: '26.02', time: '13:30', dur: 60, title: 'Питч-сессия: пять идей для малого бизнеса', format: 'Питч-сессия', hall: 'congress', tasks: ['scale'], label: 'biz', labelSrc: 'director', speakers: ['orlov'], cap: 500, left: 240, access: 'all', desc: 'Пять коротких питчей, голоса зала, приз зрительских симпатий.' },
    { id: 's2629', day: '26.02', time: '15:30', dur: 60, title: 'Лекция: три сценария кредита — честный счёт', format: 'Лекция', hall: 'ballroomB', tasks: ['raise_money'], label: 'biz', labelSrc: 'dict', speakers: [], cap: 250, left: 85, access: 'all', desc: 'Аннуитет, дифференцированный, лизинг: считаем на примере.' },
    { id: 's2630', day: '26.02', time: '18:30', dur: 60, title: 'Атланты говорят: афиша завтрашнего дня', format: 'Атланты говорят', hall: 'ballroomB', tasks: ['strategy'], label: 'biz', labelSrc: 'director', speakers: [], cap: 400, left: 320, access: 'all', desc: 'Кураторы показывают программу дня 2 и отвечают на вопросы.' },
    { id: 's2631', day: '26.02', time: '12:00', dur: 60, title: 'Экспертная гостиная: юнит-экономика розницы', format: 'Экспертная гостиная', hall: 'magnolia', tasks: ['cut_costs'], label: 'biz', labelSrc: 'dict', speakers: [], cap: 12, left: 6, access: 'biz_fc', desc: 'Точка безубыточности точки: считаем вместе.' },
    { id: 's2632', day: '26.02', time: '18:30', dur: 60, title: 'Экспертная гостиная: сезонный спад — план Б', format: 'Экспертная гостиная', hall: 'magnolia', tasks: ['sales'], label: 'biz', label2: 'fun', labelSrc: 'dict', speakers: ['nikitina'], cap: 12, left: 4, access: 'biz_fc', desc: 'Что делать с командой и арендой в мёртвый сезон.' },
    { id: 's2633', day: '26.02', time: '12:30', dur: 60, title: 'Экспертная гостиная: MVP за месяц', format: 'Экспертная гостиная', hall: 'sobol', tasks: ['launch', 'scale'], label: 'biz', labelSrc: 'dict', speakers: ['safonov'], cap: 30, left: 11, access: 'all', desc: 'Как проверить спрос до того, как строить продукт.' },
    { id: 's2634', day: '26.02', time: '15:00', dur: 60, title: 'Экспертная гостиная: зачем бизнесу ESG-отчёт', format: 'Экспертная гостиная', hall: 'sobol', tasks: ['raise_money', 'outlook_2027'], label: 'biz', labelSrc: 'dict', speakers: ['belyaev'], cap: 30, left: 13, access: 'all', desc: 'Что реально спрашивают заказчики и банки.' },
    { id: 's2635', day: '26.02', time: '09:00', dur: 60, title: 'Открытие дня: зарядка и карта фестиваля', format: 'Атланты говорят', hall: 'edelveis', tasks: ['energy'], label: 'biz', label2: 'sport', labelSrc: 'director', speakers: [], cap: 400, left: 200, access: 'all', desc: 'Старт дня 1: где что, как записаться, где есть кофе.' },

    /* --- 27.02 добивка малых залов --- */
    { id: 's27039', day: '27.02', time: '10:30', dur: 60, title: 'Экспертная гостиная: оценка кандидата с ИИ', format: 'Экспертная гостиная', hall: 'magnolia', tasks: ['ai', 'hire_team'], label: 'biz', labelSrc: 'dict', speakers: ['smirnova'], cap: 12, left: 5, access: 'biz_fc', desc: 'Скоринг, тестовые, живое собеседование — честный разбор.' },
    { id: 's27040', day: '27.02', time: '15:00', dur: 60, title: 'Экспертная гостиная: переговоры с закупками', format: 'Экспертная гостиная', hall: 'magnolia', tasks: ['sales'], label: 'biz', labelSrc: 'dict', speakers: ['zaitsev'], cap: 12, left: 3, access: 'biz_fc', desc: 'Скидки, отсрочки, эксклюзив — что реально выбивают.' },
    { id: 's27041', day: '27.02', time: '18:30', dur: 60, title: 'Экспертная гостиная: состояние после сделки', format: 'Экспертная гостиная', hall: 'magnolia', tasks: ['strategy'], label: 'personal', labelSrc: 'dict', speakers: [], cap: 12, left: 6, access: 'biz_fc', desc: 'Психология продавца: деньги пришли, а радости нет.' },
    { id: 's27042', day: '27.02', time: '13:00', dur: 60, title: 'Экспертная гостиная: где теряется маржа', format: 'Экспертная гостиная', hall: 'magnolia', tasks: ['cut_costs'], label: 'biz', labelSrc: 'dict', speakers: [], cap: 12, left: 5, access: 'biz_fc', desc: 'Пять скрытых утечек, которые видны только в цифрах.' },
    { id: 's27043', day: '27.02', time: '10:30', dur: 60, title: 'Экспертная гостиная: ИИ в найме и онбординге', format: 'Экспертная гостиная', hall: 'sobol', tasks: ['ai', 'hire_team'], label: 'biz', labelSrc: 'dict', speakers: ['tarasov'], cap: 30, left: 10, access: 'all', desc: 'Что автоматизировать, а что оставить человеку.' },
    { id: 's27044', day: '27.02', time: '12:30', dur: 60, title: 'Экспертная гостиная: сервис и возвраты клиентов', format: 'Экспертная гостиная', hall: 'sobol', tasks: ['sales'], label: 'biz', labelSrc: 'dict', speakers: ['nikitina'], cap: 30, left: 12, access: 'all', desc: 'Претензии, отзывы, лояльность — система или импровизация.' },
    { id: 's27045', day: '27.02', time: '18:00', dur: 60, title: 'Экспертная гостиная: структурирование сделки', format: 'Экспертная гостиная', hall: 'sobol', tasks: ['exit_deal'], label: 'biz', label2: 'fun', labelSrc: 'dict', speakers: ['belyaev'], cap: 30, left: 9, access: 'all', desc: 'SPA, earn-out, гарантии — что просить в договоре.' },

    /* --- 28.02 добивка --- */
    { id: 's2826', day: '28.02', time: '10:30', dur: 60, title: 'Лекция: личная операционная система собственника', format: 'Лекция', hall: 'edelveis', tasks: ['strategy', 'income'], label: 'personal', labelSrc: 'dict', speakers: [], cap: 400, left: 140, access: 'all', desc: 'Календарь, решения, энергия — система на неделю.' },
    { id: 's2827', day: '28.02', time: '14:30', dur: 60, title: 'Практикум: роли в компании без собственника в центре', format: 'Практикум', hall: 'edelveis', tasks: ['strategy'], label: 'personal', labelSrc: 'dict', speakers: [], cap: 400, left: 150, access: 'all', desc: 'Кто что решает, когда босса нет: матрица ответственности.' },
    { id: 's2828', day: '28.02', time: '10:30', dur: 60, title: 'Экспертная гостиная: отпуск собственника', format: 'Экспертная гостиная', hall: 'magnolia', tasks: ['strategy'], label: 'personal', labelSrc: 'dict', speakers: [], cap: 12, left: 7, access: 'biz_fc', desc: 'Можно ли уехать на две недели и не разбудить пожар.' },
    { id: 's2829', day: '28.02', time: '14:00', dur: 60, title: 'Экспертная гостиная: семейный бизнес и границы', format: 'Экспертная гостиная', hall: 'magnolia', tasks: ['kids', 'income'], label: 'family', label2: 'biz', labelSrc: 'dict', speakers: ['morozova'], cap: 12, left: 5, access: 'biz_fc', desc: 'Роли родни, распределение, конфликты — до кризиса.' },
    { id: 's2830', day: '28.02', time: '16:30', dur: 60, title: 'Экспертная гостиная: cash-flow вместо прибыли', format: 'Экспертная гостиная', hall: 'magnolia', tasks: ['cut_costs'], label: 'biz', labelSrc: 'dict', speakers: [], cap: 12, left: 4, access: 'biz_fc', desc: 'Почему прибыль есть, а денег нет: разбор на цифрах.' },
    { id: 's2831', day: '28.02', time: '12:00', dur: 60, title: 'Экспертная гостиная: удержание франчайзи', format: 'Экспертная гостиная', hall: 'magnolia', tasks: ['sales'], label: 'biz', labelSrc: 'dict', speakers: [], cap: 12, left: 6, access: 'biz_fc', desc: 'Сеть изнутри: стандарты, поддержка, общие промо.' },
    { id: 's2832', day: '28.02', time: '10:30', dur: 60, title: 'Экспертная гостиная: условия договора поставки', format: 'Экспертная гостиная', hall: 'sobol', tasks: ['raise_money'], label: 'biz', labelSrc: 'dict', speakers: [], cap: 30, left: 11, access: 'all', desc: 'Штрафы, форс-мажор, односторонний отказ — красные флаги.' },
    { id: 's2833', day: '28.02', time: '11:30', dur: 60, title: 'Экспертная гостиная: ритуалы принятия решений', format: 'Экспертная гостиная', hall: 'sobol', tasks: ['strategy'], label: 'personal', labelSrc: 'dict', speakers: [], cap: 30, left: 14, access: 'all', desc: 'Как не решать всё в голове и не откладывать важное.' },
    { id: 's2834', day: '28.02', time: '15:00', dur: 60, title: 'Экспертная гостиная: банкротство контрагента — план', format: 'Экспертная гостиная', hall: 'sobol', tasks: ['cut_costs'], label: 'biz', labelSrc: 'dict', speakers: [], cap: 30, left: 8, access: 'all', desc: 'Признаки, действия, что спасти в первую очередь.' },
    { id: 's2835', day: '28.02', time: '12:30', dur: 60, title: 'Практикум: структура сделки для юриста', format: 'Практикум', hall: 'congress', zone: 'workshop', tasks: ['exit_deal'], label: 'biz', labelSrc: 'dict', speakers: [], cap: 500, left: 180, access: 'all', desc: 'Term sheet своими словами: что должно быть до договора.' },
    { id: 's2836', day: '28.02', time: '16:30', dur: 60, title: 'Интервью: построила замену себе за два года', format: 'Интервью', hall: 'ballroomB', tasks: ['strategy'], label: 'personal', labelSrc: 'dict', speakers: [], cap: 250, left: 88, access: 'all', desc: 'Кого растила, какие процессы отдала, что осталось.' },
    { id: 's2837', day: '28.02', time: '17:00', dur: 60, title: 'Практикум: финансовая модель для покупателя', format: 'Практикум', hall: 'doybitsa', tasks: ['raise_money'], label: 'biz', labelSrc: 'dict', speakers: [], cap: 50, left: 20, access: 'all', desc: 'Три сценария, sensitivity, что покупатель проверит первым.' },
    { id: 's2838', day: '28.02', time: '18:00', dur: 60, title: 'Атланты говорят: афтепати перед отъездом', format: 'Атланты говорят', hall: 'ballroomB', tasks: ['strategy', 'leisure'], label: 'fun', labelSrc: 'director', speakers: [], cap: 250, left: 100, access: 'all', desc: 'Неформальный вечер: музыка, разговоры, обмен контактами.' },
    { id: 's2839', day: '28.02', time: '19:00', dur: 90, title: 'Вечер «Спутник»: семейный фестиваль', format: 'Атланты говорят', hall: 'ballroomS', tasks: ['relations', 'kids'], label: 'family', labelSrc: 'director', speakers: [], cap: 150, left: 80, access: 'sat', desc: 'Детская программа и родительский нетворкинг параллельно.' }
  ];

  const sessionsOf = day => SESSIONS.filter(s => s.day === day).sort((a, b) => a.time.localeCompare(b.time));
  const session = id => SESSIONS.find(s => s.id === id);
  const speaker = key => SPEAKERS[key];
  const tasksOf = s => s.tasks || [];
  const parallel = s => SESSIONS.filter(x => x.day === s.day && x.hall !== s.hall && x.time === s.time);
  const sameHall = (s, n) => SESSIONS.filter(x => x.day === s.day && x.hall === s.hall && x.id !== s.id).sort((a, b) => a.time.localeCompare(b.time)).slice(0, n || 3);
  const speakerSessions = key => SESSIONS.filter(s => s.speakers.indexOf(key) >= 0).sort((a, b) => (a.day + a.time).localeCompare(b.day + b.time));

  /* КипяТОЛК — круглые столы и воркшопы в экспо-зоне Конгресс-центра.
     Три экспонента «Премиум», по окну 30 минут в день, три дня, места 8–10. */
  const KIPATALK = [
    { ex: 'ex01', day: '26.02', time: '11:30', dur: 30, cap: 10, signed: 6, title: 'Круглый стол: WMS без боли — с чего начать' },
    { ex: 'ex02', day: '26.02', time: '15:30', dur: 30, cap: 8, signed: 5, title: 'Круглый стол: воронка B2B за 30 минут' },
    { ex: 'ex06', day: '26.02', time: '17:00', dur: 30, cap: 10, signed: 7, title: 'Воркшоп: упаковка оффера для экспонента' },
    { ex: 'ex01', day: '27.02', time: '15:30', dur: 30, cap: 10, signed: 5, title: 'Круглый стол: WMS без боли — с чего начать' },
    { ex: 'ex02', day: '27.02', time: '12:00', dur: 30, cap: 8, signed: 4, title: 'Круглый стол: воронка B2B за 30 минут' },
    { ex: 'ex06', day: '27.02', time: '18:00', dur: 30, cap: 10, signed: 8, title: 'Воркшоп: упаковка оффера для экспонента' },
    { ex: 'ex01', day: '28.02', time: '12:00', dur: 30, cap: 10, signed: 3, title: 'Круглый стол: WMS без боли — с чего начать' },
    { ex: 'ex02', day: '28.02', time: '16:30', dur: 30, cap: 8, signed: 6, title: 'Круглый стол: воронка B2B за 30 минут' },
    { ex: 'ex06', day: '28.02', time: '11:00', dur: 30, cap: 10, signed: 4, title: 'Воркшоп: упаковка оффера для экспонента' }
  ];

  /* Фильтр программы — общий для C1 (список), C7 (сетка), D1 (менторские). */
  const progFilter = f => {
    f = f || {};
    return SESSIONS.filter(s => {
      if (f.day && s.day !== f.day) return false;
      if (f.halls && f.halls.length && f.halls.indexOf(s.hall) < 0) return false;
      if (f.tasks && f.tasks.length && !(s.tasks || []).some(t => f.tasks.indexOf(t) >= 0)) return false;
      if (f.speakers && f.speakers.length && !s.speakers.some(k => f.speakers.indexOf(k) >= 0)) return false;
      if (f.formats && f.formats.length && f.formats.indexOf(s.format) < 0) return false;
      if (f.groups && f.groups.length && f.groups.indexOf(formatGroup(s.format)) < 0) return false;
      if (f.booked && !isBooked(s.id)) return false;
      if (f.avail) {
        if (s.access === 'biz_fc' && ME.tariff !== 'Бизнес' && ME.tariff !== 'Первый класс') return false;
        if (s.access === 'fc' && ME.tariff !== 'Первый класс') return false;
        if (s.access === 'sat') return false;
      }
      return true;
    }).sort((a, b) => (a.day + a.time).localeCompare(b.day + b.time));
  };

  /* Экспоненты — вымышленные */
  const EXHIBITORS = [
    { id: 'ex01', name: 'ТехноСклад', what: 'WMS-система для складов', tasks: ['scale', 'ai'], stand: 'Зона 1 · А-12', pack: 'Премиум', format: 'остров 3×3', offer: 'Аудит склада под внедрение WMS: карта процессов и оценка сроков', cases: '12 внедрений, средний срок 3 месяца', workshop: true, desc: 'Автоматизация складских операций: приёмка, размещение, сборка, инвентаризация.' },
    { id: 'ex02', name: 'КлиентПоток', what: 'CRM для B2B-продаж', tasks: ['sales'], stand: 'Зона 1 · Б-04', pack: 'Премиум', format: 'остров 3×3', offer: 'Диагностика воронки продаж за 30 минут', cases: 'сокращение цикла сделки вдвое у 40 клиентов', workshop: true, desc: 'Воронки, задачи, аналитика сделок. Внедрение за неделю.' },
    { id: 'ex03', name: 'ФинКапитал', what: 'Факторинг для поставщиков', tasks: ['raise_money', 'partners', 'exit_deal'], stand: 'Зона 2 · В-07', pack: 'Экспо', format: 'стол', offer: 'Предварительное решение по заявке на месте', cases: 'финансирование оборотки до 50 млн ₽', workshop: false, desc: 'Досрочная оплата дебиторки. Решение по заявке за 2 дня.' },
    { id: 'ex04', name: 'ПотокКлиентов', what: 'Привлечение B2B-клиентов', tasks: ['sales', 'relations', 'income'], stand: 'Зона 2 · В-11', pack: 'Экспо+', format: 'остров 3×3', offer: 'Аудит каналов привлечения и план на квартал', cases: 'рост входящих заявок в 3 раза', workshop: false, desc: 'Привлечение клиентов для производств и сервисных компаний через каналы и контент.' },
    { id: 'ex05', name: 'ПерсоналПлюс', what: 'Подбор линейного персонала', tasks: ['hire_team'], stand: 'Зона 3 · Г-02', pack: 'Экспо', format: 'стол', offer: 'Тест кандидата в день обращения', cases: 'закрытие вакансии за 5 дней', workshop: false, desc: 'Рекрутинг складов, производства, логистики.' },
    { id: 'ex06', name: 'ИнтеллектОпс', what: 'ИИ-автоматизация процессов', tasks: ['ai', 'manage'], stand: 'Зона 1 · А-20', pack: 'Премиум', format: 'остров 3×3', offer: 'Разбор процесса на предмет автоматизации', cases: '15 внедрений, окупаемость от 4 месяцев', workshop: true, desc: 'ИИ-ассистенты для поддержки, документооборота, отчётности.' },
    { id: 'ex07', name: 'Эксперт Лизинг', what: 'Лизинг оборудования', tasks: ['raise_money', 'partners', 'exit_deal'], stand: 'Зона 2 · В-03', pack: 'Экспо', format: 'стол', offer: 'Расчёт платежа по вашему сценарию', cases: 'более 200 сделок за 5 лет', workshop: false, desc: 'Лизинг станков, техники, спецтранспорта.' },
    { id: 'ex08', name: 'ЭнергоЭффект', what: 'Энергоаудит помещений', tasks: ['cut_costs'], stand: 'Зона 3 · Г-08', pack: 'Экспо+', format: 'стол', offer: 'Экспресс-оценка энергопотерь по счетам', cases: 'снижение затрат на энергию до 25%', workshop: false, desc: 'Аудит, модернизация, возврат инвестиций через тариф.' },
    { id: 'ex09', name: 'МедПрофи', what: 'Корпоративная медицина', tasks: ['energy'], stand: 'Зона 3 · Г-14', pack: 'Экспо+', format: 'остров 3×3', offer: 'Пакет осмотров для команды до 20 человек', cases: 'обслуживание 60 компаний', workshop: false, desc: 'Выездные осмотры, вакцинация, телемедицина.' },
    { id: 'ex10', name: 'БизнесКоуч', what: 'Коучинг собственников', tasks: ['strategy', 'energy', 'income'], stand: 'Зона 3 · Г-19', pack: 'Экспо', format: 'стол', offer: 'Пробная сессия 45 минут на стенде', cases: '400+ часов сессий', workshop: false, desc: 'Работа с выгоранием, решениями, границами.' },
    { id: 'ex11', name: 'Логистик Про', what: 'Аутсорсинг доставки', tasks: ['scale', 'manage'], stand: 'Зона 1 · Б-09', pack: 'Экспо+', format: 'остров 3×3', offer: 'Расчёт доставки по вашему маршруту', cases: 'сеть из 40 городов', workshop: false, desc: 'Склады, доставка, возвраты для интернет-магазинов.' },
    { id: 'ex12', name: 'Налоговый Щит', what: 'Налоговое сопровождение', tasks: ['cut_costs'], stand: 'Зона 2 · В-16', pack: 'Экспо', format: 'стол', offer: 'Проверка налоговой нагрузки за 20 минут', cases: 'снижение налогов на 10–18%', workshop: false, desc: 'Легальные схемы, сопровождение проверок.' }
  ];
  const exhibitor = id => EXHIBITORS.find(e => e.id === id);

  /* Воркшопы и круглые столы экспонентов как сессии Программы (волна 3, W3-D, RW-PROG-04, D-67).
     Источник один — KIPATALK выше: девять окон становятся сессиями kw01…kw09 по порядку записей. Зал congress (КипяТОЛК),
     зона rt у круглого стола и workshop у воркшопа, exhibitor — id экспонента, остаток left = cap − signed; запись на них
     такая же, как на любую сессию. Формат круглого стола — «Экспертный стол» (формат снимка панели 02.12, категория «Гостиная»;
     решение ведущего; в модуле доступа он не входит в LOUNGE_FORMATS, поэтому D-26 на него не распространяется и окна открыты
     всем билетам), у воркшопа — «Практикум». FIX.WORKSHOPS и FIX.EXH_WORKSHOP ниже считаются из этих сессий. */
  KIPATALK.forEach((k, i) => {
    const e = exhibitor(k.ex), table = k.title.indexOf('Круглый стол') === 0;
    SESSIONS.push({
      id: 'kw' + String(i + 1).padStart(2, '0'), day: k.day, time: k.time, dur: k.dur, title: k.title,
      format: table ? 'Экспертный стол' : 'Практикум', hall: 'congress', zone: table ? 'rt' : 'workshop', exhibitor: k.ex,
      tasks: ((e && e.tasks) || []).slice(0, 3), label: 'biz', labelSrc: 'dict', speakers: [],
      cap: k.cap, left: k.cap - k.signed, access: 'all',
      desc: table
        ? 'Малая группа за одним столом: компания «' + (e ? e.name : k.ex) + '» разбирает тему с участниками, вопросы по ходу разговора.'
        : 'Практическая работа в малой группе: компания «' + (e ? e.name : k.ex) + '» показывает приём на примерах участников.'
    });
  });

  /* Люди — 18 вымышленных участников */
  const PEOPLE = [
    { id: 'p01', name: 'Анна Соколова', company: 'Северный ветер', role: 'Коммерческий директор', tariff: 'Бизнес', use: 'Вывод продуктов в федеральные сети', free: '2 из 4', edu: 'МГУ, MBA' },
    { id: 'p02', name: 'Дмитрий Аврамов', company: 'Группа Аврона', role: 'Директор по закупкам', tariff: 'Первый класс', use: 'Ищет поставщиков упаковки и логистики', free: '12 из 20', hb: true },
    { id: 'p03', name: 'Марина Крылова', company: 'Студия Кедр', role: 'Основатель', tariff: 'Бизнес', use: 'Автоматизация клиентского сервиса', free: '1 из 4', edu: 'СПбГУ' },
    { id: 'p04', name: 'Павел Гусев', company: 'Формула Рост', role: 'CEO', tariff: 'Оптимум', use: 'Ищет экспертов по продажам для клиентов', free: '0 из 2', edu: 'РАНХиГС' },
    { id: 'p05', name: 'Ольга Мартынова', company: 'АгроПарк Южный', role: 'Финансовый директор', tariff: 'Бизнес', use: 'Привлечение партнёра в переработку', free: '3 из 4', edu: 'Финансовый университет' },
    { id: 'p06', name: 'Сергей Лапин', company: 'МедЛайн', role: 'Коммерческий директор', tariff: 'Первый класс', use: 'Совместные программы с клиниками', free: '4 из 4', edu: 'Медицинский институт' },
    { id: 'p07', name: 'Виктория Зайцева', company: 'Детский центр «Радуга»', role: 'Владелец', tariff: 'Оптимум', use: 'CRM и записи для 12 филиалов', free: '0 из 2', edu: 'Педагогическое' },
    { id: 'p08', name: 'Игорь Савельев', company: 'ПромСнаб', role: 'Директор по продажам', tariff: 'Бизнес', use: 'Ищет дилеров в регионах', free: '2 из 4', edu: 'Инженер' },
    { id: 'p09', name: 'Наталья Бурова', company: 'Бюро Б', role: 'HR-директор', tariff: 'Первый класс', use: 'Подбор руководителей среднего звена', free: '3 из 4', edu: 'МГУ' },
    { id: 'p10', name: 'Артём Чайка', company: 'ДронАгро', role: 'Основатель', tariff: 'Бизнес', use: 'Смотрит агротех-проекты', free: '1 из 4', edu: 'ИТМО' },
    { id: 'p11', name: 'Елена Штерн', company: 'Галантерея «Лён»', role: 'Владелица', tariff: 'Оптимум', use: 'Автоматизация магазина и склада', free: '0 из 2', edu: '—' },
    { id: 'p12', name: 'Михаил Орлов', company: 'СтройГрупп', role: 'Коммерческий директор', tariff: 'Бизнес', use: 'Субподряд и материалы', free: '4 из 4', edu: 'Строительный институт' },
    { id: 'p13', name: 'Юлия Фадеева', company: 'Кафе «Утро»', role: 'Совладелица', tariff: 'Оптимум', use: 'Франшиза и поставщики', free: '1 из 2', edu: '—' },
    { id: 'p14', name: 'Денис Воронов', company: 'ТрансЛайн', role: 'CEO', tariff: 'Бизнес', use: 'Развитие автопарка, поиск инвестора', free: '2 из 4', edu: 'МГТУ им. Баумана' },
    { id: 'p15', name: 'Ксения Лобова', company: 'PR-ателье «Вспышка»', role: 'Директор', tariff: 'Первый класс', use: 'Клиенты из attendee-списка', free: '3 из 4', edu: 'Факультет журналистики' },
    { id: 'p16', name: 'Роман Гладков', company: 'СпортКлуб «Атлант»', role: 'Основатель', tariff: 'Бизнес', use: 'Мобильное приложение клуба', free: '0 из 4', edu: '—' },
    { id: 'p17', name: 'Софья Миллер', company: 'Бренд-студия «Точка»', role: 'Арт-директор', tariff: 'Спутник', use: 'Клиенты и коллаборации', free: '2 из 2', edu: 'Британка' },
    { id: 'p18', name: 'Глеб Тарасов', company: 'ЭкоУпаковка', role: 'Коммерческий директор', tariff: 'Бизнес', use: 'B2B-продажи упаковки', free: '1 из 4', edu: 'Инженер' }
  ];
  const person = id => PEOPLE.find(p => p.id === id);

  /* Цели на форуме (справочник) */
  const GOALS = window.FIX.DICT.SEEK.map(x => x.id);

  /* Менторы менторской гостиной — это спикеры с окнами mw (зал Магнолия, столы 1–8).
     id = ключ спикера; окна по 30 минут лежат в speaker(key).mentor.mw. */
  const MENTORS = Object.keys(SPEAKERS)
    .filter(k => SPEAKERS[k].mentor && SPEAKERS[k].mentor.mw && SPEAKERS[k].mentor.mw.length)
    .map(k => {
      const s = SPEAKERS[k];
      return { id: k, name: s.name, role: s.role, topic: window.FIX.dict.name('TASKS', (s.expertise || [])[0]) || '', rating: 4.5 + ((k.length * 7) % 5) / 10, done: s.mentor.done || 0, mw: s.mentor.mw };
    });
  const mentor = id => MENTORS.find(m => m.id === id);
  const mentorWindows = key => {
    const m = mentor(key);
    return m ? m.mw.map(w => ({ day: w[0], time: w[1], table: w[2] })) : [];
  };

  /* Контур встреч: пространства */
  const MEETING_SPACES = [
    { id: 'ms-deal', name: 'Комнаты сделок', num: 'Дойбица · Шоша', place: 'Конгресс-центр, 2-й этаж (Экспо)', type: 'deal', cap: 8, units: 2, owner: 'команда' },
    { id: 'ms-mentor', name: 'Менторский стол', num: '1–8', place: 'Магнолия', type: 'mentor', cap: 2, units: 8, owner: 'менторы' },
    { id: 'ms-expert', name: 'Стол экспертной гостиной', num: 'A–C', place: 'Соболь', type: 'expert', cap: 12, units: 3, owner: 'спикеры' },
    { id: 'ms-booth', name: 'Стенд экспонента', num: 'у стенда', place: 'Экспо', type: 'booth', cap: 4, units: 6, owner: 'экспоненты' },
    { id: 'ms-coffee', name: 'Кофе-точка', num: '1', place: 'холл Эдельвейса', type: 'coffee', cap: 2, units: 2, owner: 'свободно' }
  ];

  const SPACE_TYPES = [
    { id: 'all', label: 'Все пространства' },
    { id: 'deal', label: 'Комнаты сделок' },
    { id: 'mentor', label: 'Менторские' },
    { id: 'expert', label: 'Экспертные' },
    { id: 'booth', label: 'Стенды' },
    { id: 'coffee', label: 'Кофе' }
  ];

  /* Окна встреч: 11:30–17:30 с шагом 30 минут */
  const WIN_START = 11 * 60 + 30;
  const WIN_END = 17 * 60 + 30;
  const WIN_STEP = 30;
  const windows = [];
  for (let t = WIN_START; t < WIN_END; t += WIN_STEP) {
    windows.push({ t, label: fmtTime(t), free: null });
  }
  function fmtTime(min) {
    const h = Math.floor(min / 60), m = min % 60;
    return String(h).padStart(2, '0') + ':' + String(m).padStart(2, '0');
  }

  /* Детерминированная занятость окон: часть занята у каждой точки.
     key = spaceId + windowIndex › статус free|taken|mine */
  const BUSY = {
    'ms-deal':  { 0: 'taken', 1: 'free', 2: 'free', 3: 'taken', 4: 'free', 5: 'taken', 6: 'free', 7: 'free', 8: 'taken', 9: 'free', 10: 'free', 11: 'taken' },
    'ms-mentor':{ 0: 'free', 1: 'taken', 2: 'free', 3: 'free', 4: 'taken', 5: 'free', 6: 'free', 7: 'taken', 8: 'free', 9: 'free', 10: 'taken', 11: 'free' },
    'ms-expert':{0: 'taken', 1: 'taken', 2: 'free', 3: 'free', 4: 'free', 5: 'taken', 6: 'free', 7: 'free', 8: 'free', 9: 'taken', 10: 'free', 11: 'free' },
    'ms-booth': { 0: 'free', 1: 'free', 2: 'taken', 3: 'free', 4: 'free', 5: 'free', 6: 'taken', 7: 'free', 8: 'free', 9: 'free', 10: 'taken', 11: 'free' },
    'ms-coffee':{ 0: 'free', 1: 'taken', 2: 'free', 3: 'free', 4: 'free', 5: 'taken', 6: 'free', 7: 'free', 8: 'free', 9: 'taken', 10: 'free', 11: 'free' }
  };
  /* Залы «Комнат сделок» (Дойбица и Шоша, 2-й этаж): сессии программы приоритетнее —
     окно свободно для записи только если в соответствующем зале нет сессии (решение заказчика). */
  const DEAL_HALLS = ['doybitsa', 'shosha'];
  const t2min = t => { const m = /(\d+):(\d+)/.exec(String(t || '')); return m ? (+m[1]) * 60 + (+m[2]) : -1; };
  const dealHallsFree = (day, t0, t1) => DEAL_HALLS.filter(h =>
    !SESSIONS.some(s => s.day === day && s.hall === h && t2min(s.time) < t1 && t0 < t2min(s.time) + s.dur));
  /* у каждой точки — отдельные «комнаты/столы»: для демо показываем сводку по точке */
  const spaceWindows = spaceId => {
    const sp = MEETING_SPACES.find(s => s.id === spaceId) || { cap: 4, units: 4 };
    const units = sp.units || 1;
    let seed = 0;
    for (let i = 0; i < spaceId.length; i++) seed = (seed * 31 + spaceId.charCodeAt(i)) >>> 0;
    return windows.map((w, i) => {
      const status = (BUSY[spaceId] && BUSY[spaceId][i]) || 'free';
      /* детерминированное число свободных комнат/столов в окне (демо-раскладка) */
      const busyUnits = status === 'taken' ? units : Math.min((seed + i * 7) % (units + 1), units - 1);
      let freeUnits = units - busyUnits, st = status;
      if (spaceId === 'ms-deal') {
        /* зал, занятый сессией программы, в это окно для записи недоступен */
        const freeHalls = dealHallsFree(CONSOLE.today, w.t, w.t + WIN_STEP);
        const sessUnits = units - freeHalls.length;
        freeUnits = Math.max(0, Math.min(freeUnits, freeHalls.length));
        if (sessUnits > 0 && freeUnits === 0) { st = 'taken'; }
      }
      return { t: w.t, label: w.label, status: st, freeUnits, units, cap: sp.cap };
    });
  };

  /* Записи пользователя на демо-день */
  const MY_BOOKINGS = ['s2704', 's2705', 's2712'];
  const isBooked = id => MY_BOOKINGS.includes(id);

  /* Лента организаторов */
  const FEED = [
    { id: 'f1', kind: 'change', time: '10:42', text: '«Бизнес-разбор: продукт есть, клиентов нет» перенесена из Конгресс-центра в Соболь, начало в 14:00 без изменений.', link: 'C1' },
    { id: 'f2', kind: 'urgent', time: '09:15', text: 'С 18:00 вход на территорию только через главный вход Экспо. Остальные входы закрываются.', link: 'E1' },
    { id: 'f3', kind: 'news', time: '08:30', text: 'Вечерний нетворкинг в баре основного отеля в 19:00. Дресс-код — деловой casual.', link: null },
    { id: 'f4', kind: 'news', time: '08:00', text: 'Запись на воркшопы экспонентов открыта до 25 февраля. Места видны в карточках решений.', link: 'H1' },
    { id: 'f5', kind: 'change', time: '07:50', text: '«Атланты говорят: состояние предпринимателя» — зал сменён на Баллрум, начало в 15:30.', link: 'C3' },
    { id: 'f6', kind: 'news', time: 'вчера', text: 'В программе новая сессия: «Практикум: переговоры о цене — разбор живых кейсов», Дойбица, 16:30.', link: 'C1' }
  ];

  /* Подсказка Секретаря для «Сегодня» */
  const SECRETARY_TODAY = 'в 11:35 экспертная гостиная, на переход хватит 4 минуты';

  /* Метрики консоли (демо-числа) */
  const CONSOLE = {
    activations: { done: 1640, total: 2050 },
    peak: 1180,
    meetings: { requests: 412, confirmed: 287, held: 241, noShow: 18 },
    today: '27.02',
    /* идущие сейчас встречи (11:10) */
    current: [
      { time: '10:30–11:30', space: 'Менторский стол 4', who: 'Анна Соколова · Дмитрий Аврамов', note: 'Hosted Buyer' },
      { time: '11:00–12:00', space: 'Дойбица · комната сделок', who: 'Павел Гусев · Елена Сорока', note: 'заявка из каталога' }
    ],
    noShows: [
      { name: 'Кирилл Восток', space: 'Менторский стол 3', time: '10:30' },
      { name: 'Ольга Репина', space: 'Дойбица · комната сделок', time: '11:00' }
    ],
    queue: [
      { text: 'Перенос: «стол 5 в комнату сделок Дойбица», гость просил ближе к сцене', time: '10:58' },
      { text: 'Блокировка: менторский стол 7 до 13:00 (тренинг команды)', time: '10:12' }
    ]
  };

  /* ---------- данные экранов фазы B (уровень 1) ---------- */

  /* C4: записи пользователя на демо-день (id сессий) — берётся из MY_BOOKINGS + демо-записи */
  const MY_DAY = [
    { session: 's2704', note: 'Экспертная гостиная, записаны' },
    { session: 's2705', note: 'Практикум, записаны' },
    { session: 's2712', note: 'Практикум, записаны' },
    { meeting: 'mtg1', note: 'Встреча с ТехноСклад, 14:00' }
  ];

  /* B3: матрица уведомлений тип × канал — по таблице TZ_01 раздел 7.
     1 = можно включить, 'fixed' = всегда включён (срочное). */
  const NOTIF_TYPES = [
    { id: 'ann', name: 'Анонсы, новости, итоги дня', def: { wp: 0, tg: 1, sms: 0, em: 1 } },
    { id: 'rem-s', name: 'Напоминание о сессии (−60 и −10 мин)', def: { wp: 1, tg: 1, sms: 0, em: 0 } },
    { id: 'meet', name: 'Встречи: заявки, подтверждения, переносы', def: { wp: 1, tg: 1, sms: 1, em: 0 } },
    { id: 'rem-m', name: 'Напоминание о встрече (−60, −15, −5 мин)', def: { wp: 1, tg: 1, sms: 0, em: 0 } },
    { id: 'prog', name: 'Изменение расписания по записи', def: { wp: 1, tg: 1, sms: 1, em: 0 } },
    { id: 'code', name: 'Код входа', def: { wp: 0, tg: 0, sms: 1, em: 1 } },
    { id: 'urgent', name: 'Срочное по площадке', def: { wp: 1, tg: 1, sms: 1, em: 0 }, urgent: true }
  ];
  const QUIET_HOURS = { from: '23:00', to: '07:00' };

  /* F1: разделы каталога */
  const CATALOG_TABS = [
    { id: 'all', label: 'Все' }, { id: 'speakers', label: 'Спикеры' },
    { id: 'expo', label: 'Экспоненты' }, { id: 'partners', label: 'Партнёры' }
  ];

  /* F3/F4: заявки на знакомства */
  const INCOMING_REQS = [
    { id: 'r1', from: 'p05', reason: 'Ищем партнёра в переработку агропродукции, ваш опыт в финансах будет полезен для совместной модели.', status: 'new' },
    { id: 'r2', from: 'p12', reason: 'Мы строим складской комплекс под ключ, интересует ваш опыт с субподрядом и материалами.', status: 'new' },
    { id: 'r3', from: 'p14', reason: 'Развиваем автопарк, ищем партнёра по логистике на юге — ваш профиль близок.', status: 'done' }
  ];
  const OUTGOING_REQS = [
    { id: 'o1', to: 'p03', reason: 'Студия Кедр: тема автоматизации сервиса совпадает с нашей задачей.', status: 'accepted' },
    { id: 'o2', to: 'p08', reason: 'Ищем дилеров — ваш опыт продаж B2B в регионах.', status: 'pending' },
    { id: 'o3', to: 'p09', reason: 'Подбор руководителей — общий интерес к HR-практикам.', status: 'declined' }
  ];
  const REQ_LIMIT = { day: 4, used: 2 }; // входящих заявок сегодня из 4

  /* G-блок: встречи */
  const MY_MEETINGS = [
    { id: 'mtg1', with_: 'ТехноСклад · Игорь Власов', time: '14:00–14:30', space: 'Стенд А-12 · Экспо', status: 'confirmed' },
    { id: 'mtg2', with_: 'Елена Сорока', time: '15:30–16:00', space: 'Менторский стол 2 · Магнолия', status: 'confirmed' }
  ];
  const MEET_REQ = { addressee: 'ТехноСклад', rep: 'Ольга Рябова, представитель', slots: ['13:00', '14:00', '15:00'], spaces: 'Стенд А-12 · Экспо' };
  const HB = { name: 'Дмитрий Аврамов', company: 'Группа Аврона', role: 'директор по закупкам',
    badge: 'приглашённый покупатель', quota: { done: 8, left: 12, total: 20 }, autoAccept: true,
    seeks: 'упаковка, паллеты, складская техника' };
  function freeText(p) { return p && p.hb ? 'осталось ' + p.free : 'свободно ' + (p ? p.free : ''); }
  const MEET_OUTCOME = {
    q: 'Как прошла встреча?',
    options: ['Было полезно', 'Не в этот раз'],
    nextSteps: ['повторная встреча', 'отправить материалы', 'познакомить с коллегой', 'созвон после фестиваля', 'ничего'],
    dueInDays: 3
  };

  /* H-блок: Экспо */
  const EXPO_FILTERS = [
    { id: 'all', label: 'Все' }, ...window.FIX.DICT.TASKS.map(t => ({ id: t.id, label: t.name }))
  ];
  const STAND_ROUTE = [
    { n: 1, ex: 'ex01', name: 'ТехноСклад', zone: 'Зона 1 · А-12' },
    { n: 2, ex: 'ex06', name: 'ИнтеллектОпс', zone: 'Зона 1 · А-20' },
    { n: 3, ex: 'ex02', name: 'КлиентПоток', zone: 'Зона 1 · Б-04' },
    { n: 4, ex: 'ex03', name: 'ФинКапитал', zone: 'Зона 2 · В-07' },
    { n: 5, ex: 'ex08', name: 'ЭнергоЭффект', zone: 'Зона 3 · Г-08' },
    { n: 6, ex: 'ex12', name: 'Налоговый Щит', zone: 'Зона 2 · В-16' }
  ];
  const EXPO_WALK_MIN = 42;

  /* I-блок: кабинет экспонента (вид «ТехноСклад») */
  const EXH = {
    company: 'ТехноСклад', what: 'WMS-система для складов',
    pack: 'Премиум', status: 'карточка опубликована',
    tasks: [
      'Загрузить фото стенда и двух сотрудников',
      'Ответить на 3 вопроса о продукте в карточке',
      'Подтвердить участие в воркшопе 15:30',
      'Раздать бейджи команды на стойке'
    ],
    kpi: [
      { label: 'Просмотры карточки', value: '1 284', delta: '+18% к вчера' },
      { label: 'В «Изучить» добавили', value: '96', delta: '+11 к вчера' },
      { label: 'Запросы встреч', value: '23', delta: '7 подтверждено' },
      { label: 'Контакты получено', value: '31', delta: '4 горячих' }
    ],
    upcoming: [
      { time: '14:00', who: 'Игорь Власов · Вектор Логистика', space: 'Стенд А-12', status: 'confirmed' },
      { time: '15:30', who: 'Марина Крылова · Студия Кедр', space: 'Стенд А-12', status: 'confirmed' },
      { time: '16:30', who: 'Павел Гусев · Формула Рост', space: 'Стенд А-12', status: 'pending' }
    ],
    contacts: [
      { id: 'c1', name: 'Игорь Власов', company: 'Вектор Логистика', role: 'владелец', heat: 'hot', note: 'WMS для 3 складов, бюджет обсуждали', step: 'отправить расчёт' },
      { id: 'c2', name: 'Дмитрий Аврамов', company: 'Группа Аврона', role: 'директор по закупкам', heat: 'hot', note: 'Hosted Buyer, ищет WMS под ритейл', step: 'подготовить демо-стенд' },
      { id: 'c3', name: 'Марина Крылова', company: 'Студия Кедр', role: 'основатель', heat: 'warm', note: 'CRM + WMS связка', step: 'познакомить с КлиентПоток' },
      { id: 'c4', name: 'Павел Гусев', company: 'Формула Рост', role: 'CEO', heat: 'warm', note: 'консалтинг, не целевой', step: '—' },
      { id: 'c5', name: 'Ольга Мартынова', company: 'АгроПарк Южный', role: 'финансовый директор', heat: 'cold', note: 'спрашивала только про цену', step: '—' },
      { id: 'c6', name: 'Сергей Лапин', company: 'МедЛайн', role: 'коммерческий директор', heat: 'cold', note: 'оставил визитку, без запроса', step: '—' }
    ],
    funnel: [
      { label: 'Показы карточки', value: 1284 },
      { label: 'В «Изучить»', value: 96 },
      { label: 'Запросы встреч', value: 23 },
      { label: 'Состоявшиеся', value: 14 }
    ],
    hourly: [
      { h: '10', v: 34 }, { h: '11', v: 58 }, { h: '12', v: 41 }, { h: '13', v: 22 },
      { h: '14', v: 67 }, { h: '15', v: 73 }, { h: '16', v: 51 }, { h: '17', v: 29 }
    ],
    median: { funnel: [980, 71, 17, 10], note: 'медиана по экспонентам, демо-числа' }
  };

  /* J-блок: сканер контактов */
  const SCAN_RESULTS = {
    consent: { name: 'Игорь Власов', company: 'Вектор Логистика', role: 'владелец', contacts: ['Telegram @ivlasov_demo', 'i.vlasov@vector-logistika.ru', '+7 900 123-45-67'] },
    noConsent: { name: 'Марина Крылова', company: 'Студия Кедр', role: 'основатель' },
    selfScanned: '10:42'
  };

  /* M3: оценки сессий дня — только записанные/отмеченные */
  const DAY_RATINGS = ['s2704', 's2705', 's2712', 's2703'];
  const RATING_TAGS = ['полезно', 'применимо', 'вдохновило', 'слабый формат'];

  /* N-блок: ИИ-экраны */
  const AI_FAQ = {
    q: 'Где проходит Бизнес-лаунж и когда?',
    a: 'Бизнес-лаунж — на 9 этаже основного отеля, зал «Магнолия», с 12:00 до 18:00. Вход по вашему тарифу «Бизнес».',
    source: 'Памятка участника, раздел «Залы и этажи»',
    tariffNote: 'ответ учитывает ваш тариф'
  };
  const NAV_DAYS = [
    { id: 'n1', title: 'День встреч и нетворкинга', desc: 'Утро — две встречи, день — экспо-обход по списку «Изучить», вечер — нетворкинг у Конгресс-центра.', load: '6 точек · 3 встречи', pick: true },
    { id: 'n2', title: 'День программы', desc: 'Три сессии с запасом на переходы: утренняя дискуссия, кейс в конгресс-центре, вечерняя «Атланты говорят».', load: '4 события · без встреч', pick: false },
    { id: 'n3', title: 'День экспонентов', desc: 'Обход всех 12 стендов по графу дорожек, три воркшопа и одна встреча на стенде «ТехноСклад».', load: '15 точек · плотно', pick: false }
  ];
  const SECRETARY_ALT = {
    cancelled: 'Кейс: маржа в логистике — считаем честно',
    hall: 'Конгресс-центр',
    was: '10:00–11:00',
    alts: [
      { title: 'Кейс: WMS-система за три месяца — что сломалось', time: '15:00–16:00', hall: 'Дойбица', move: 'переход 4 мин', note: 'ближе к вашему следующему событию' },
      { title: 'Бизнес-разбор: заявка есть, сделки нет — где теряем', time: '13:30–15:00', hall: 'Магнолия', move: 'переход 4 мин', note: 'формат тише, для Бизнеса' },
      { title: 'Экспертная гостиная: продажи через партнёрскую сеть', time: '11:35–12:35', hall: 'Магнолия', move: 'успеете, запас 4 мин', note: 'стол 8–12, модератор' }
    ]
  };
  const PEOPLE_PICKS = [
    { person: 'p05', why: ['цель «инвестиции» совпадает с вашей «ищу партнёра»', 'общая тема: агро и логистика', 'свободны окна на сегодня'], rank: 1 },
    { person: 'p12', why: ['строительство и склады — ваша сфера', 'у вас общие контакты: Елена Сорока', 'просматривает карточки экспонентов'], rank: 2 },
    { person: 'p14', why: ['логистика — прямое пересечение', 'цель «инвестиции» рядом с «ищу партнёра»', 'был на сессии «маржа в логистике»'], rank: 3 }
  ];

  /* O1: сканер допуска — три исхода */
  const SCAN_STATES = [
    { id: 'ok', label: 'В списке', text: 'Игорь Власов · тариф Бизнес', tone: 'ok' },
    { id: 'deny', label: 'Нет в списке', text: 'Гость не найден в базе билетов', tone: 'err' },
    { id: 'dup', label: 'Уже отмечен', text: 'Игорь Власов · уже отмечен в 10:42', tone: 'warn' }
  ];

  /* P-блок: консоль */
  const ACC_QUEUE = [
    { id: 'a1', company: 'Складские Решения', inn: '7721456789', contact: 'Андрей Петров', pack: 'Экспо', flag: 'название расходится с ИНН', check: 'ДаДата: ООО «Складские Решения» ок · Checko: расхождение в названии', status: 'new' },
    { id: 'a2', company: 'ЭкоТара', inn: '5032154890', contact: 'Мария Сомова', pack: 'Экспо+', flag: 'регистрация менее 6 месяцев', check: 'ДаДата: ООО «ЭкоТара» ок · Checko: ИНН действителен, дата рег. 14.01.2027', status: 'new' },
    { id: 'a3', company: 'ФрешЛогистик', inn: '7718234567', contact: 'Олег Гусаров', pack: 'Экспо', flag: null, check: 'ДаДата: ООО «ФрешЛогистик» ок · Checko: сведения актуальны', status: 'new' }
  ];
  const NTFC = {
    audience: ['Все участники', 'Тариф Бизнес', 'Тариф Первый класс', 'Экспоненты', 'Команда площадки'],
    schedule: ['Отправить сейчас', 'Отложить на 18:00', 'Завтра 09:00'],
    cancelWindow: 5,
    hourlyLimit: 2,
    sentToday: 1,
    preview: { title: 'Изменение в программе', text: '«Практикум: юнит-экономика» в 12:30 перенесён в Дойбицу, Экспо, 2-й этаж.' }
  };
  const DASH = {
    activations: { done: 1640, total: 2050 },
    hourly: [
      { h: '08', v: 210 }, { h: '09', v: 480 }, { h: '10', v: 720 }, { h: '11', v: 690 },
      { h: '12', v: 540 }, { h: '13', v: 380 }, { h: '14', v: 410 }, { h: '15', v: 460 },
      { h: '16', v: 520 }, { h: '17', v: 610 }, { h: '18', v: 430 }, { h: '19', v: 260 }
    ],
    fill: [
      { label: 'Эдельвейс', pct: 78 }, { label: 'Конгресс-центр', pct: 64 },
      { label: 'Баллрум', pct: 41 }, { label: 'Магнолия', pct: 88 }
    ],
    ratings: [ { stars: 5, pct: 46 }, { stars: 4, pct: 31 }, { stars: 3, pct: 14 }, { stars: 2, pct: 6 }, { stars: 1, pct: 3 } ]
  };

  /* E-блок: схема Завидово */
  const MAP_ZONES = [
    { id: 'otel', name: 'Основной отель', note: 'Эрбелия · Эдельвейс 1 этаж · 400 · Магнолия 9 этаж · 80', x: 60, y: 60, w: 220, h: 150 },
    { id: 'magnolia', short: 'Магнолия', name: 'Магнолия', note: '9-й этаж · 80', x: 60, y: 250, w: 220, h: 90 },
    { id: 'congress', short: 'Конгресс-центр', name: 'Конгресс-центр', note: '2-й этаж: Дойбица 50 · Соболь 70 · Шоша 40 · комнаты сделок', x: 330, y: 60, w: 240, h: 170 },
    { id: 'radisson', name: 'Рэдиссон', note: 'Баллрум (Б) · 1 этаж · 250 · Баллрум (С) · 150', x: 330, y: 270, w: 240, h: 110 },
    { id: 'expo', name: 'Экспо', note: 'КипяТОЛК · 500 · Соболь, Дойбица, Шоша', x: 620, y: 60, w: 280, h: 330 }
  ];
  const MAP_LAYERS = [
    { id: 'halls', label: 'Залы' }, { id: 'food', label: 'Питание' },
    { id: 'svc', label: 'Сервисы' }, { id: 'stands', label: 'Стенды' }
  ];
  const ROUTE_DEMO = { from: 'Главный вход Экспо', to: 'Эдельвейс', min: 6, path: 'вход › аллея к отелю › холл 1-го этажа' };

  /* ---------- данные уровня 2 ---------- */

  /* D3/D6: лист ожидания и освобождение места */
  const WAITLIST = { session: 's2711', title: 'Экспертная гостиная: выход на новые регионы',
    hall: 'Соболь', was: '16:00–17:00', pos: 3, autoAdvance: true, confirmMin: 15 };
  const FREED_SEAT = { session: 's2707', title: 'Бизнес-разбор: продукт есть, клиентов нет',
    hall: 'Соболь', time: '14:00–15:00', pack: 'Бизнес и Первый класс' };

  /* E2: план этажа Конгресс-центра */
  /* E2: план этажа Конгресс-центра. Координаты — в px холста 330×h (схема без масштаба).
     rooms — помещения с подписями; marks — вход и лестница (не «комнаты», в список не входят). */
  const CONGRESS_FLOORS = [
    { id: 'f1', label: '1 этаж', h: 270, rooms: [
      { id: 'stage', name: 'КипяТОЛК', note: '4 камерных сектора · 500 мест', x: 12, y: 12, w: 148, h: 172 },
      { id: 'expo', name: 'Выставка', note: 'стенды экспонентов', x: 168, y: 12, w: 150, h: 172 },
      { id: 'kiptalk', name: 'Столы КипяТОЛК', note: 'сектора по 125 мест · воркшопы', x: 118, y: 196, w: 202, h: 60 }
    ], marks: [
      { kind: 'entry', x: 12, y: 196, w: 98, h: 60 }
    ]},
    { id: 'f2', label: '2-й этаж', h: 270, rooms: [
      { id: 'doybitsa', name: 'Дойбица', note: '50 мест · практикумы', x: 12, y: 12, w: 96, h: 180 },
      { id: 'sobol', name: 'Соболь', note: '70 мест · экспертные', x: 114, y: 12, w: 96, h: 180 },
      { id: 'shosha', name: 'Шоша', note: '40 мест', x: 220, y: 12, w: 98, h: 180 }
    ], marks: [
      { kind: 'stairs', x: 12, y: 204, w: 306, h: 54 }
    ]}
  ];

  /* E3: точка на карте — зал Магнолия сегодня */
  const POINT_MAGNOLIA = {
    hall: 'magnolia', name: 'Магнолия', place: 'Основной отель, 9-й этаж', cap: 80,
    note: 'Бизнес и Первый класс · Бизнес-лаунж 12:00–18:00',
    today: ['Экспертная гостиная: продажи через партнёрскую сеть · 11:35', 'Менторская гостиная · окна по 30 минут']
  };

  /* F6: пара дня «НеРэндом кофе» */
  const COFFEE = {
    a: 'p05', b: 'p12', time: '13:00', point: 'Бизнес-лаунж, 9-й этаж',
    reasons: ['общая тема: агро и логистика', 'у обоих цель рядом с «инвестиции»', 'оба свободны в это время']
  };

  /* F8: мои контакты */
  const MY_CONTACTS = [
    { name: 'Игорь Власов', company: 'Вектор Логистика', tag: 'тёплый', note: 'WMS для 3 складов', when: 'сегодня, стенд А-12' },
    { name: 'Марина Крылова', company: 'Студия Кедр', tag: 'горячий', note: 'CRM + WMS связка', when: 'вчера, экспо' },
    { name: 'Павел Гусев', company: 'Формула Рост', tag: 'тёплый', note: 'консалтинг по продажам', when: '27.02, дискуссия' },
    { name: 'Анна Соколова', company: 'Северный ветер', tag: 'холодный', note: 'производство, ждёт звонка', when: '26.02, кейс' },
    { name: 'Дмитрий Аврамов', company: 'Группа Аврона', tag: 'горячий', note: 'Hosted Buyer, упаковка', when: 'сегодня, менторский стол 4' }
  ];

  /* G5: встречное время */
  const COUNTER = {
    orig: { time: '14:00–14:30', space: 'Стенд А-12 · Экспо', who: 'ТехноСклад · Ольга Рябова' },
    proposals: [
      { time: '13:00–13:30', space: 'Стенд А-12 · Экспо', note: 'окно свободно, ближе к обеду' },
      { time: '15:00–15:30', space: 'Стенд А-12 · Экспо', note: 'после вашей встречи в 14:30' },
      { time: '14:30–15:00', space: 'Дойбица · комнаты сделок', note: 'другой формат, переход 4 мин' }
    ]
  };

  /* G7: точка встречи для отметки */
  const CHECKIN_POINT = { name: 'Стенд А-12 · ТехноСклад', zone: 'Зона 1', note: 'покажите QR на экране — отметка фиксируется по геозоне стенда' };

  /* H5: экспо-расписание — воркшопы. Единый источник — KIPATALK (через сессии kw01…kw09 выше):
     одно окно дня NOW.day на экспонента (нет — первое по дате). */
  const _ktRange = k => {
    const p = k.time.split(':').map(Number), e = p[0] * 60 + p[1] + (k.dur || 30);
    return k.time + '–' + String(Math.floor(e / 60)).padStart(2, '0') + ':' + String(e % 60).padStart(2, '0');
  };
  const _ktExhibitors = [];
  KIPATALK.forEach(k => { if (_ktExhibitors.indexOf(k.ex) < 0) _ktExhibitors.push(k.ex); });
  const _ktWindow = ex => {
    const same = SESSIONS.filter(s => s.exhibitor === ex);
    return same.filter(k => k.day === NOW.day).sort((a, b) => a.time.localeCompare(b.time))[0] ||
      same.slice().sort((a, b) => (a.day + a.time).localeCompare(b.day + b.time))[0];
  };
  /* booked — значения прежних записей (true только у ex01) */
  const _ktBooked = { ex01: true };
  const WORKSHOPS = _ktExhibitors.map(ex => {
    const k = _ktWindow(ex);
    return { ex: ex, title: k.title, time: _ktRange(k), place: 'КипяТОЛК · экспо-зона',
      left: k.left, booked: !!_ktBooked[ex] };
  });

  /* H6: предложения участникам от партнёров и экспонентов */
  const OFFERS = [
    { id: 'o1', from: 'ФинКапитал', kind: 'партнёр', text: 'Предварительное решение по заявке на факторинг — на стенде В-07, без записи.', until: 'сегодня до 18:00' },
    { id: 'o2', from: 'ТехноСклад', kind: 'экспонент', text: 'Демо WMS на живом складе-симуляторе, стенд А-12, каждый час с 12:00.', until: 'сегодня' },
    { id: 'o3', from: 'БизнесКоуч', kind: 'экспонент', text: 'Пробная сессия 45 минут для участников с записью на Бизнес-ланч.', until: 'до конца дня' },
    { id: 'o4', from: 'Северный ветер', kind: 'участник', text: 'Ищем подрядчика на линию розлива — готов обсудить на встрече.', until: 'до 28.02' },
    { id: 'o5', from: 'Атланты Сити', kind: 'организатор', text: 'Экскурсия по горнолыжному склону для всех тарифов, запись в приложении.', until: 'мест 40' }
  ];

  /* H7: отметка стенда после скана */
  const STAND_CHECK = { stand: 'А-12', ex: 'ex01', name: 'ТехноСклад',
    visited: 'первый визит сегодня', note: 'метка привязана к стенду, повторный скан обновляет время визита' };

  /* I-блок уровень 2 */
  const FUNNEL_STAGES = ['новый', 'контакт', 'встреча', 'предложение', 'договорённость', 'не актуально'];
  const EXH_TEAM = [
    { name: 'Ольга Рябова', role: 'представитель', status: 'в команде' },
    { name: 'Анна Верт', role: 'представитель', status: 'приглашение отправлено' }
  ];
  const EXH_REQUESTS = [
    { id: 'q1', who: 'Игорь Власов', company: 'Вектор Логистика', time: '14:00–14:30', space: 'Стенд А-12', status: 'confirmed' },
    { id: 'q2', who: 'Павел Гусев', company: 'Формула Рост', time: '16:30–17:00', space: 'Стенд А-12', status: 'pending' },
    { id: 'q3', who: 'Наталья Демина', company: 'ГК «СтройМост»', time: '15:00–15:30', space: 'Стенд А-12', status: 'pending' },
    { id: 'q4', who: 'Олег Тарасов', company: 'АгроХолдинг Юг', time: '17:30–18:00', space: 'Стенд А-12', status: 'declined' }
  ];
  /* Окна воркшопа — из сессий kw (источник KIPATALK) по экспоненту ex01 (как видят участники в КипяТОЛК).
     Состав записавшихся: прежние имена, число имён не больше signed. */
  const EXH_WORKSHOP = (function () {
    const prevLists = {
      '26.02 · 11:30': ['Игорь Власов', 'Марина Крылова', 'Сергей Лапин', 'Ольга Мартынова', 'Анна Соколова'],
      '27.02 · 15:30': ['Павел Гусев', 'Наталья Бурова', 'Артём Чайка'],
      '28.02 · 12:00': ['Михаил Орлов', 'Ксения Лобова', 'Роман Гладков', 'Софья Миллер', 'Елена Штерн']
    };
    const wins = SESSIONS.filter(s => s.exhibitor === 'ex01')
      .sort((a, b) => (a.day + a.time).localeCompare(b.day + b.time));
    return {
      title: wins.length ? wins[0].title : '',
      place: 'круглые столы, экспо-зона',
      windows: wins.map(k => {
        const key = k.day + ' · ' + k.time;
        const signed = k.cap - k.left;
        return { when: key, signed: signed, cap: k.cap,
          list: (prevLists[key] || []).slice(0, signed) };
      })
    };
  })();

  /* J-блок уровень 2 */
  const SCAN_TAGS = { heat: ['горячий', 'тёплый', 'холодный'], interest: ['партнёрство', 'инвестиции', 'продукт', 'найм', 'экспертиза'] };
  const PENDING_SCANS = [
    { name: 'Игорь Власов', company: 'Вектор Логистика', time: '11:02', status: 'ждёт отправки' },
    { name: 'Марина Крылова', company: 'Студия Кедр', time: '11:05', status: 'ждёт отправки' },
    { name: 'Павел Гусев', company: 'Формула Рост', time: '11:07', status: 'ждёт отправки' }
  ];
  const SCANNED_BY = [
    { name: 'Ольга Мартынова', company: 'АгроПарк Южный', time: '10:58', place: 'стенд А-12' },
    { name: 'Сергей Лапин', company: 'МедЛайн', time: '10:41', place: 'круглый стол · экспо' },
    { name: 'Анна Соколова', company: 'Северный ветер', time: '09:55', place: 'экспертная гостиная' }
  ];

  /* K-блок: партнёры (вымышленные, без реальных логотипов) */
  const PARTNERS = [
    { id: 'k1', name: 'Северный ветер', status: 'генеральный', desc: 'Производство продуктов питания, якорный партнёр фестиваля.', offers: ['кейс на сцене Конгресс-центра', 'промо-стенд у входа'] },
    { id: 'k2', name: 'ФинКапитал', status: 'генеральный', desc: 'Факторинг и финансирование оборотки для участников.', offers: ['предварительное решение на стенде', 'партнёрская рассылка'] },
    { id: 'k3', name: 'ТехноСклад', status: 'отраслевой', desc: 'WMS-системы, экспонент Зоны 1.', offers: ['демо на симуляторе склада', 'аудит под внедрение'] },
    { id: 'k4', name: 'МедЛайн', status: 'отраслевой', desc: 'Корпоративная медицина, экспонент Зоны 3.', offers: ['пакет осмотров для команды', 'спонсорство Спутника'] },
    { id: 'k5', name: 'Логистика Юг', status: 'сервисный', desc: 'Перевозки и склады для юга России.', offers: ['расчёт маршрута на месте', 'штаб помощи на площадке'] },
    { id: 'k6', name: 'Радио «Город»', status: 'сервисный', desc: 'Городское радио, медиапартнёр.', offers: ['прямой эфир с площадки', 'подкаст-рубрика об итогах'] }
  ];
  const MY_OFFERS = [
    { id: 'mo1', partner: 'ФинКапитал', text: 'Совместный разбор финансирования оборотки для малого бизнеса', status: 'на рассмотрении' },
    { id: 'mo2', partner: 'ТехноСклад', text: 'Круглый стол «склад будущего» для экспонентов Зоны 1', status: 'принято' }
  ];

  /* L-блок уровень 2 */
  const BOOKING_PAY = {
    dates: '25–28 февраля 2027', nights: 3, place: 'Основной отель, стандарт', guests: '2 взрослых',
    amount: '36 000 ₽', discount: '−3 600 ₽', promo: 'CITY27', source: 'канал «Атланты Сити»',
    total: '32 400 ₽', paid: '28.01.2027'
  };
  const HOTEL_BOOKING = {
    hotel: 'Основной отель', dates: '25–28 февраля, заезд с 14:00', room: 'Стандарт, 1 номер, 2 взрослых',
    booking: 'BK-2027-04812', contact: 'стойка регистрации, 1-й этаж · +7 4822 00-00-00 (демо)'
  };
  const FAMILY = {
    satellite: 'Елена Соколова', satelliteRole: 'супруг(а)', kids: [{ name: 'Миша', age: 9 }, { name: 'Алиса', age: 6 }],
    satellitePerm: 'списание в программах Спутника и детского клуба',
    consents: ['дети могут участвовать в детском клубе', 'фото детей не публикуется', 'Спутник включён в билет']
  };
  const PROFILE_FIELDS = [
    { field: 'Имя и фамилия', value: 'Александр Бабий', vis: 'публично' },
    { field: 'Компания и должность', value: 'Атланты Сити · директор', vis: 'публично' },
    { field: 'Telegram', value: '@alex_demo', vis: 'по запросу' },
    { field: 'E-mail', value: 'alex@demo.ru', vis: 'по запросу' },
    { field: 'Телефон', value: '+7 900 000-00-00', vis: 'только для подбора' },
    { field: 'О себе', value: 'предприниматель, организатор', vis: 'публично' },
    { field: 'Индустрия и размер бизнеса', value: 'ивенты · до 50', vis: 'только для подбора' },
    { field: 'Дата рождения', value: 'не указана', vis: 'скрыто' }
  ];
  const VISIBILITY = ['публично', 'по запросу', 'только для подбора', 'скрыто'];

  /* M-блок уровень 2 */
  const NOTES = [
    { id: 'n1', title: 'Кейс Левина: маржа в логистике', session: 's2702', time: 'сегодня, 10:30', tags: ['кейс', 'логистика'], text: 'Маржа утекает на холостых рейсах — считать по машине, не по тонне.' },
    { id: 'n2', title: 'Вопрос Деминой про факторинг', session: 's2713', time: 'сегодня, 17:00', tags: ['финансы', 'вопрос'], text: 'Спросить про ставку при сезонности.' },
    { id: 'n3', title: 'Идея: юнит-экономика кофейни', session: 's2705', time: 'сегодня, 12:30', tags: ['практикум', 'идея'], text: 'Перенести таблицу на свой продукт — онлайн-школа.' },
    { id: 'n4', title: 'Контакт: Игорь Власов', session: null, time: 'сегодня, 14:00', tags: ['контакт', 'встреча'], text: 'WMS для 3 складов, бюджет считали вместе. Следующий шаг — расчёт.' },
    { id: 'n5', title: 'Переговоры о цене', session: 's2712', time: 'сегодня, 16:30', tags: ['практикум', 'навык'], text: 'Приём «якорь по объёму» — разобрать в парах.' }
  ];
  const NOTE_TAGS = ['кейс', 'идея', 'вопрос', 'контакт', 'встреча', 'навык', 'цифра'];

  /* N-блок уровень 2 */
  const PICKER_TASK = { text: 'Нужен подрядчик на автоматизацию склада: приёмка, размещение, сборка.',
    picks: [
      { ex: 'ex06', why: 'ИИ-автоматизация процессов — их профиль', score: '9 из 10' },
      { ex: 'ex01', why: 'WMS под ключ, 12 внедрений, срок 3 месяца', score: '8 из 10' },
      { ex: 'ex11', why: 'складская логистика и аутсорсинг', score: '7 из 10' },
      { ex: 'ex03', why: 'финансирование внедрения — факторинг оборотки', score: '6 из 10' },
      { ex: 'ex02', why: 'CRM для заказов на складе — частичное пересечение', score: '5 из 10' }
    ] };
  const CHRONICLE = {
    meeting: 'ТехноСклад · Игорь Власов · 14:00', outcome: 'Было полезно', step: 'отправить расчёт',
    draft: 'Игорь, добрый день! Спасибо за встречу на стенде А-12 — обсудили WMS для трёх складов и ориентир по бюджету. Пришлю расчёт внедрения до вечера, как договорились. Если удобно — продолжим в команде сделок в четверг. С уважением, Александр'
  };

  /* O-блок уровень 2 */
  const DESK_GUEST = { name: 'Кирилл Восток', ticket: 'Оптимум', note: 'не найден в списке регистрации',
    issue: 'код входа на сегодня: 482 913 · действует 5 минут, 5 попыток' };
  const ADMISSION_STATS = {
    days: [
      { day: '25.02', entered: 980, expected: 1100 }, { day: '26.02', entered: 1720, expected: 1900 },
      { day: '27.02', entered: 1640, expected: 2050 }, { day: '28.02', entered: 0, expected: 1200, future: true }
    ],
    halls: [
      { name: 'Главный вход Экспо', v: 890 }, { name: 'Вход отеля', v: 420 },
      { name: 'Рэдиссон', v: 210 }, { name: 'Спутник', v: 120 }
    ]
  };

  /* P-блок уровень 2 */
  const PARAMS = [
    { param: 'Квота Оптимума на гостиные', value: '0 — запись закрыта', who: 'менеджер программы' },
    { param: 'Срок жизни заявки на встречу', value: '12 часов', who: 'админ' },
    { param: 'Лимит входящих подтверждённых встреч в день', value: '4', who: 'админ, по роли' },
    { param: 'Лимит исходящих ожидающих заявок', value: '5', who: 'админ' },
    { param: 'Длительность окна по типу пространства', value: '20 / 30 / 60 минут', who: 'менеджер программы' },
    { param: 'Запас времени на переход', value: 'матрица переездов издания', who: 'админ' },
    { param: 'Обязательство приглашённого покупателя', value: '20 встреч', who: 'менеджер Экспо' },
    { param: 'Раннее окно записи у приглашённых покупателей', value: 'выключено', who: 'менеджер Экспо' },
    { param: 'Приглашённые покупатели (план)', value: '50–100', who: 'менеджер Экспо' },
    { param: 'Доля мест «для пришедших на месте»', value: '20%', who: 'менеджер программы' },
    { param: 'Лимит рассылок', value: 'не более 2 в час; срочные — вне лимита', who: 'модератор' },
    { param: 'Окно отмены запланированной рассылки', value: '5 минут', who: 'модератор' },
    { param: 'Напоминания о встрече', value: '−60, −15, −5 минут', who: 'админ' },
    { param: 'Срок доступа после события', value: '180 дней', who: 'админ' },
    { param: 'Время жизни QR-токена', value: '60 секунд при связи', who: 'служба безопасности' },
    { param: 'Запас офлайн-сканера для токена', value: '15 минут; скриншот не принимается через 90 с онлайн', who: 'служба безопасности' },
    { param: 'Код входа', value: '6 цифр, 5 минут, 5 попыток, блокировка 15 минут', who: 'служба безопасности' },
    { param: 'Удержание выбранного окна', value: '120 секунд', who: 'админ' },
    { param: 'Длина причины заявки', value: 'до 280 знаков', who: 'админ' },
    { param: 'Срок отмены записи и встречи', value: 'за 2 часа', who: 'менеджер программы' },
    { param: 'Подтверждение места из листа ожидания', value: '15 минут', who: 'менеджер программы' },
    { param: 'Напоминание о сессии', value: '−60 и −10 минут', who: 'админ' },
    { param: 'Лимит запросов к помощнику на человека', value: '30 в сутки', who: 'админ' },
    { param: 'Лимит показов человека в подборе', value: '20 в сутки', who: 'инженер данных' }
  ];
  const PARAM_FLAGS = [
    { id: 'f1', name: 'Подборщик решений (ИИ)', on: true },
    { id: 'f2', name: 'Хроникёр встреч (ИИ)', on: true },
    { id: 'f3', name: 'Автоприём встреч у Hosted Buyer', on: true },
    { id: 'f4', name: 'Внешний бот для экспонентов', on: false },
    { id: 'f5', name: 'Резервный режим без сети (стойка)', on: true }
  ];
  const SYNC_JOURNAL = [
    { ver: '2027.02.27.2', time: '10:58', what: '«Бизнес-разбор: продукт есть, клиентов нет» › Соболь, 2-й этаж', by: 'фид программы' },
    { ver: '2027.02.27.1', time: '07:50', what: '«Атланты говорят: состояние предпринимателя» › Баллрум', by: 'фид программы' },
    { ver: '2027.02.26.4', time: '18:20', what: 'Добавлена сессия «Практикум: переговоры о цене» (Дойбица, 16:30)', by: 'редактор' },
    { ver: '2027.02.26.3', time: '12:05', what: 'Изменена ёмкость Дойбицы: 60 › 50', by: 'редактор' },
    { ver: '2027.02.26.2', time: '09:40', what: 'Опубликована программа дня 2', by: 'фид программы' }
  ];
  const SPEAKER_RATINGS = [
    { speaker: 'Роман Левин', key: 'levin', avg: 4.6, count: 38, dist: [62, 24, 9, 3, 2], show: true },
    { speaker: 'Елена Сорока', key: 'soroka', avg: 4.8, count: 21, dist: [71, 19, 6, 2, 2], show: true },
    { speaker: 'Ольга Ветрова', key: 'vetrova', avg: 4.4, count: 17, dist: [53, 29, 12, 4, 2], show: true },
    { speaker: 'Тимур Гарипов', key: 'garipov', avg: 4.2, count: 12, dist: [42, 33, 17, 5, 3], show: true },
    { speaker: 'Светлана Рощина', key: 'roshchina', avg: 4.5, count: 4, dist: [50, 25, 15, 5, 5], show: false }
  ];

  return {
    ME, NOW, DAYS, HALLS, hall, travelMin, SPEAKERS, speaker, FORMATS,
    FORMAT_GROUPS, formatGroup, KIPATALK,
    SESSIONS, sessionsOf, session, EXHIBITORS, exhibitor,
    parallel, sameHall, speakerSessions, tasksOf, progFilter, mentorWindows,
    PEOPLE, person, GOALS, MEETING_SPACES, SPACE_TYPES,
    WIN_START, WIN_END, WIN_STEP, windows, spaceWindows, fmtTime,
    FEED, SECRETARY_TODAY, CONSOLE, MY_BOOKINGS, isBooked, MENTORS, mentor,
    MY_DAY, NOTIF_TYPES, NOTIF_CHANNELS: ['Web Push', 'Telegram', 'SMS', 'E-mail'], QUIET_HOURS,
    CATALOG_TABS, INCOMING_REQS, OUTGOING_REQS, REQ_LIMIT,
    MY_MEETINGS, MEET_REQ, HB, freeText, MEET_OUTCOME,
    EXPO_FILTERS, STAND_ROUTE, EXPO_WALK_MIN,
    EXH, SCAN_RESULTS, DAY_RATINGS, RATING_TAGS,
    AI_FAQ, NAV_DAYS, SECRETARY_ALT, PEOPLE_PICKS,
    SCAN_STATES, ACC_QUEUE, NTFC, DASH, MAP_ZONES, MAP_LAYERS, ROUTE_DEMO,
    WAITLIST, FREED_SEAT, CONGRESS_FLOORS, POINT_MAGNOLIA, COFFEE, MY_CONTACTS,
    COUNTER, CHECKIN_POINT, WORKSHOPS, OFFERS, STAND_CHECK,
    FUNNEL_STAGES, EXH_TEAM, EXH_REQUESTS, EXH_WORKSHOP,
    SITES, YOU_ARE,
    SCAN_TAGS, PENDING_SCANS, SCANNED_BY, PARTNERS, MY_OFFERS,
    BOOKING_PAY, HOTEL_BOOKING, FAMILY, PROFILE_FIELDS, VISIBILITY,
    NOTES, NOTE_TAGS, PICKER_TASK, CHRONICLE, DESK_GUEST, ADMISSION_STATS,
    PARAMS, PARAM_FLAGS, SYNC_JOURNAL, SPEAKER_RATINGS
  };
})());
