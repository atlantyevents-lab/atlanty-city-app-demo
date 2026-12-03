/* Общие данные v4: TAXO (форматы, сообщества, видимость, поля профиля), расширенный ME, COMPANIES, PRODUCTS, PACKS, CHATS, VISIBILITY. Расширяет window.FIX (Object.assign). Справочники v4 — FIX.DICT (fx_dict.js). */
/* Наполнение F0b. Подключается после data/fixtures.js, существующих полей FIX не меняет (ME получает только новые поля).
   Все люди и компании вымышленные; сайты вида example-имя.ru; контактов и пригласительных ссылок нет.
   Источники: design/04_REBUILD_V3.md (5.1–5.4, F0b), design/05_TAXONOMY.md, tz/TZ_00_OVERVIEW.md (D-31…D-57),
   tz/TZ_03_MODULES_EXPO_MEETINGS.md (раздел «Пакеты Экспо»).
   Записи ленты и пункты пути живут в fx_feed.js и fx_path.js; чаты встреч (CHATS) — здесь. */
(function () {
  'use strict';
  var FIX = window.FIX;
  if (!FIX || !FIX.ME || !FIX.PEOPLE) { throw new Error('fx_shared.js: сначала подключите data/fixtures.js'); }

  /* ================= таксономии (design/05_TAXONOMY.md) ================= */


  /* Справочник форматов: реестр панели программы (analysis/11_FORMATS_AND_SESSION_TYPES.md,
     panel_2027.json — 27 форматов, 5 групп) плюс служебные форматы демо, которых в панели нет:
     «Интервью», «Развлекательный практикум», «Митап». «Стратегическая сессия» и «Бизнес-разборы»
     панели идут под демо-именами «Страт-сессия» и «Бизнес-разбор» (состав фильтра «Практики», D-41).
     Волна 3: добавлен «Экспертный стол» панели (категория «Гостиная») для круглых столов экспонентов. */
  var FORMATS = [
    'Бизнес-встреча', 'Мастер-класс', 'Кейс', 'Лекция', 'Паблик-ток', 'Дискуссия', 'Личная презентация',
    'Атланты говорят', 'ТЭД', 'Питч-сессия', 'Тренд-репорт', 'Печа-куча', 'Тренинг', 'Квартирник', 'Интервью',
    'Практикум', 'Бизнес-разбор', 'Отношеничная', 'Страт-сессия', 'Развлекательный практикум', 'Митап',
    'Баттл', 'Синемалогия', 'Вечер бизнес-провалов',
    'Знакомишная', 'Партнёришная',
    'Экспертная гостиная', 'Менторская гостиная', 'Точка сборки', 'Экспертный стол'
  ];

  /* Фильтр «Практики» (D-41): шесть форматов; состав подтвердить (по словам Саши «их шесть») */
  var PRACTICE_FORMATS = [
    'Страт-сессия', 'Бизнес-разбор', 'Питч-сессия', 'Практикум', 'Развлекательный практикум', 'Митап'
  ];



  /* Бизнес-сообщества: полный список ждём от заказчика (остаток для уточнения); пока три варианта. Многовыбор. */
  var COMMUNITIES = ['Не состою', 'Клуб «Атланты»', 'Другое'];

  /* Четыре варианта видимости (D-47) и подписи в интерфейсе */
  var VISIBILITY = [
    { id: 'only_me', label: 'Только вы' },
    { id: 'meeting', label: 'Те, с кем у меня встреча' },
    { id: 'all', label: 'Все участники' },
    { id: 'partners', label: 'Экспоненты и спикеры по согласию' }
  ];

  /* Поля профиля (часть 5.3). Идентификаторы полей спецификацией не заданы: выбраны здесь,
     по ним хранится ME.visibility. required — обязательность; defaultVis — видимость по умолчанию. */
  var PROFILE_FIELDS = [
    { id: 'name', label: 'Имя', type: 'text', required: true, defaultVis: 'all' },
    { id: 'company', label: 'Компания', type: 'text', required: true, defaultVis: 'all' },
    { id: 'city', label: 'Город', type: 'text', required: false, defaultVis: 'all' },
    { id: 'site', label: 'Сайт', type: 'link', required: false, defaultVis: 'all' },
    { id: 'sphere', label: 'Сфера', type: 'list', required: true, defaultVis: 'all' },
    { id: 'sub', label: 'Подотрасль', type: 'list', required: false, defaultVis: 'all' },
    { id: 'inn', label: 'ИНН', type: 'text', required: false, defaultVis: 'only_me' },
    { id: 'scale', label: 'Масштаб', type: 'list', required: true, defaultVis: 'only_me' },
    { id: 'headcount', label: 'Численность', type: 'list', required: false, defaultVis: 'only_me' },
    { id: 'stage', label: 'Стадия', type: 'list', required: false, defaultVis: 'all' },
    { id: 'role', label: 'Роль', type: 'list', required: true, defaultVis: 'all' },
    { id: 'geoNow', label: 'Где работает сейчас', type: 'list', required: false, defaultVis: 'all' },
    { id: 'geoPlan', label: 'Куда планирует', type: 'list', required: false, defaultVis: 'all' },
    { id: 'model', label: 'Модель', type: 'list', required: false, defaultVis: 'all' },
    { id: 'segment', label: 'Сегмент', type: 'list', required: false, defaultVis: 'all' },
    { id: 'communities', label: 'Бизнес-сообщества', type: 'multi', required: false, defaultVis: 'all' },
    { id: 'hobbies', label: 'Хобби', type: 'multi', required: true, defaultVis: 'all' },
    { id: 'sports', label: 'Спорт', type: 'multi', required: false, defaultVis: 'all' },
    { id: 'expertise', label: 'Экспертиза', type: 'multi', required: false, defaultVis: 'all' },
    { id: 'seek', label: 'Ищу', type: 'multi', required: true, defaultVis: 'all' },
    { id: 'give', label: 'Могу дать', type: 'multi', required: true, defaultVis: 'all' },
    { id: 'givePhrase', label: 'Фраза «Могу дать»', type: 'text', required: true, defaultVis: 'all' },
    { id: 'goalsYear', label: 'Цели года', type: 'goals', required: true, defaultVis: 'only_me' },
    { id: 'taskNow', label: 'Главная задача сейчас', type: 'tasknow', required: true, defaultVis: 'meeting' },
    { id: 'instagram', label: 'Instagram', type: 'link', required: false, defaultVis: 'meeting' },
    { id: 'family', label: 'Семейное положение', type: 'list', required: false, defaultVis: 'only_me',
      options: ['Женат/замужем', 'Не женат/не замужем'] },
    { id: 'kids', label: 'Дети', type: 'list', required: false, defaultVis: 'only_me',
      options: ['Нет', '1 ребёнок', '2 ребёнка', '3+ детей'] },
    { id: 'telegram', label: 'Telegram', type: 'handle', required: false, defaultVis: 'meeting' }
  ];

  var TAXO = {
    FORMATS: FORMATS, PRACTICE_FORMATS: PRACTICE_FORMATS,
    COMMUNITIES: COMMUNITIES, VISIBILITY: VISIBILITY,
    PROFILE_FIELDS: PROFILE_FIELDS
  };

  /* Блоки участия на экране «Привет» (W2-B, RW-ONB-02): шесть карточек, мультивыбор,
     по умолчанию первые три (совпадает с meAdd.blocks). Имена — из модели волны 2.
     Выбор хранится в ME.blocks и определяет разделы анкеты, метки пути и ленту
     (лента и «Мои блоки» в L7 — следующие пакеты). */
  var BLOCKS4 = [
    { id: 'biz', name: 'Бизнес-программа', ic: 'briefcase', hint: 'Программа деловой части и экспоненты' },
    { id: 'people', name: 'Знакомства и партнёры', ic: 'userPlus', hint: 'Встречи, кофе и нетворкинг' },
    { id: 'kt', name: 'КипяТОЛК и решения', ic: 'layers', hint: 'Витрина решений и тематические зоны' },
    { id: 'sport', name: 'Спорт и здоровье', ic: 'heart', hint: 'Спортивные форматы и сообщества' },
    { id: 'family', name: 'Семья и дети', ic: 'user', hint: 'Детская программа и семейные форматы' },
    { id: 'leisure', name: 'Отдых и вечера', ic: 'moon', hint: 'Вечерние события и досуг' }
  ];

  /* Подсказка по ИНН в карточке бизнеса (W2-B): вымышленные компании и ИНН,
     без обращений в сеть. ИНН хранится в карточке с видимостью «только вы» (6.5). */
  var INN_HINTS = [
    { inn: '7701010101', name: 'ООО «Пример Логистика»', sphere: 'sp_transport', sub: 'sp_transport.sklady' },
    { inn: '7702020202', name: 'АО «Тестовые Технологии»', sphere: 'sp_it', sub: 'sp_it.razrabotka' },
    { inn: '7703030303', name: 'ООО «Демо Агропром»', sphere: 'sp_agro', sub: 'sp_agro.pererabotka' },
    { inn: '7704040404', name: 'ООО «Образец Медицина»', sphere: 'sp_zdravoohranenie', sub: 'sp_zdravoohranenie.kliniki' },
    { inn: '7705050505', name: 'АО «Вымпел Торговля»', sphere: 'sp_torgovlya', sub: 'sp_torgovlya.roznitsa' }
  ];

  /* ================= расширение ME (только новые поля) ================= */

  var visibilityDefaults = {};
  PROFILE_FIELDS.forEach(function (f) { visibilityDefaults[f.id] = f.defaultVis; });

  var meAdd = {
    site: 'example-vector-logistika.ru',
    city: 'Москва',
    instagram: '@ivlasov_demo',
    businesses: [{
      id: 'b1', name: 'Вектор Логистика', site: 'example-vector-logistika.ru',
      sphere: 'sp_transport', sub: 'sp_transport.sklady', scale: 's3', scaleCheck: true, main: true,
      stage: 'st_growth', role: 'r_owner', headcount: 'h3',
      geoNow: ['g_msk'], geoPlan: ['gp_ru'], model: ['m_b2b'], segment: ['sg_mid']
    }],
    communities: ['Клуб «Атланты»'],
    hobbies: ['puteshestviya', 'igry_nastolnye'], hobbiesCustom: [],
    sports: ['gornye_lyzhi', 'beg'], sportsCustom: [],
    expertise: ['scale', 'new_markets', 'partners'],
    seek: ['market', 'partners'], give: ['partners'],
    givePhrase: 'Склады и логистика в новых регионах: ищу партнёров по доставке и продажам',
    goalsYear: [
      { task: 'scale', phrase: 'Открыть склады в двух новых регионах за год', main: true },
      { task: 'partners', phrase: 'Найти партнёра по доставке на юге' },
      { task: 'sales', phrase: 'Познакомиться с закупщиками сетей, которым нужна логистика' }
    ],
    taskNow: { task: 'scale', text: 'Хочу масштабироваться на новые регионы и найти партнёров по складской логистике', horizon: 60 },
    justMeet: false,
    /* v4 (W2-A): блоки главной, «Круг», переключатели видимости, кодекс, онбординг */
    blocks: ['biz', 'people', 'kt'],
    circle: { ticket: 'all', scale: 'all' },
    showScale: false,
    showAttendance: false,
    /* v4 (W3-B): группа «С другим билетом» в пути и скрытые запросы «Могу помочь» (RW-PATH-05, RW-PATH-04) */
    showOtherTickets: false,
    help: { dismissed: [] },
    datingOpen: false,
    codeAccepted: { version: '1.0', at: '26.02.2027' },
    onboarding: { step: null, done: [] },
    profileStepsDone: 5,
    profileStepsTotal: 10,
    visibility: Object.assign({}, visibilityDefaults),
    visibilityDefaults: visibilityDefaults,
    defaults: visibilityDefaults   /* то же значение под коротким именем: «defaults» из задания F0b */
  };
  Object.keys(meAdd).forEach(function (k) {
    if (!(k in FIX.ME)) { FIX.ME[k] = meAdd[k]; }
  });

  /* заявки «Как расширить билет» → менеджеру (D-78, RW-PATH-05): создаются листом D.upgradeSheet,
     видны команде на экране P13; хранятся в состоянии и синхронизируются (diffFIX подхватывает объект) */
  FIX.TICKET_REQUESTS = [];

  /* ================= компании участников (co00 — ME, co01…co18 — люди p01…p18) ================= */

  function co(id, ownerId, name, sphere, sub, scale, scaleOpen, site, desc, productIds) {
    return { id: id, ownerId: ownerId, name: name, sphere: sphere, sub: sub, scale: scale, scaleOpen: scaleOpen,
             site: site, desc: desc, productIds: productIds };
  }

  /* scaleOpen — владелец открыл масштаб для всех участников; по умолчанию масштаб скрыт и используется подбором (D-47). */
  var COMPANIES = [
    co('co00', 'me', 'Вектор Логистика', 'sp_transport', 'sp_transport.sklady', 's3', false, 'example-vector-logistika.ru', 'Региональные склады и складская логистика для производителей и торговых сетей. Запускаем склад под ключ и строим команду продаж.', ['pr01', 'pr02']),
    co('co01', 'p01', 'Северный ветер', 'sp_proizvodstvo', 'sp_proizvodstvo.pishchevaya', 's4', false, 'example-severny-veter.ru', 'Производим продукты питания и выводим их в федеральные сети. Ищем партнёров по дистрибуции и логистике.', ['pr03', 'pr04', 'pr05']),
    co('co02', 'p02', 'Группа Аврона', 'sp_torgovlya', 'sp_torgovlya.roznitsa', 's5', true, 'example-avrona.ru', 'Розничная группа с сетью магазинов и закупкой у региональных поставщиков. Принимаем предложения по упаковке и логистике.', ['pr06']),
    co('co03', 'p03', 'Студия Кедр', 'sp_it', 'sp_it.razrabotka', 's1', false, 'example-kedr.ru', 'Небольшая команда разработчиков и дизайнеров: делаем сайты и клиентские кабинеты для B2B-компаний.', ['pr07']),
    co('co04', 'p04', 'Формула Рост', 'sp_uslugi_b2b', 'sp_uslugi_b2b.konsalting', 's1', false, 'example-formula-rost.ru', 'Консалтинг по продажам для малого и среднего бизнеса. Работаем с отделами продаж и воронками.', ['pr08']),
    co('co05', 'p05', 'АгроПарк Южный', 'sp_agro', 'sp_agro.pererabotka', 's3', true, 'example-agropark-yuzhny.ru', 'Выращиваем и перерабатываем плодоовощную продукцию на юге. Ищем партнёра для расширения переработки.', ['pr09']),
    co('co06', 'p06', 'МедЛайн', 'sp_zdravoohranenie', 'sp_zdravoohranenie.kliniki', 's2', false, 'example-medline.ru', 'Частные клиники и корпоративная медицина. Строим совместные программы с клиниками-партнёрами.', ['pr10']),
    co('co07', 'p07', 'Детский центр «Радуга»', 'sp_obrazovanie', 'sp_obrazovanie.shkoly', 's2', false, 'example-raduga.ru', 'Развивающие занятия для детей в сети филиалов. Ищем единую систему записи и учёта для всех филиалов.', ['pr11']),
    co('co08', 'p08', 'ПромСнаб', 'sp_proizvodstvo', 'sp_proizvodstvo.mashinostroenie', 's3', false, 'example-promsnab.ru', 'Поставляем промышленные комплектующие и складское оборудование. Ищем дилеров в регионах.', ['pr12', 'pr13']),
    co('co09', 'p09', 'Бюро Б', 'sp_uslugi_b2b', 'sp_uslugi_b2b.podbor', 's1', false, 'example-byuro-b.ru', 'Подбор руководителей среднего звена и оценка команд. Работаем с производством и торговлей.', ['pr14']),
    co('co10', 'p10', 'ДронАгро', 'sp_agro', 'sp_agro.agrotekh', 's1', false, 'example-dronagro.ru', 'Съёмка полей дронами и анализ снимков для агропредприятий. Основатель инвестирует в агротех-проекты.', ['pr15']),
    co('co11', 'p11', 'Галантерея «Лён»', 'sp_torgovlya', 'sp_torgovlya.roznitsa', 's1', false, 'example-len.ru', 'Магазин галантереи и товаров для рукоделия. Хотим автоматизировать учёт магазина и склада.', ['pr16']),
    co('co12', 'p12', 'СтройГрупп', 'sp_stroitelstvo', 'sp_stroitelstvo.podryad', 's4', true, 'example-stroygrupp.ru', 'Строим складские и производственные комплексы под ключ. Ищем субподрядчиков и поставщиков материалов.', ['pr17']),
    co('co13', 'p13', 'Кафе «Утро»', 'sp_horeca', 'sp_horeca.restoraany', 's1', false, 'example-utro.ru', 'Кафе с завтраками и кофе в центре города. Думаем о франшизе и ищем поставщиков.', ['pr18']),
    co('co14', 'p14', 'ТрансЛайн', 'sp_transport', 'sp_transport.gruzoperevozki', 's2', false, 'example-translayn.ru', 'Грузоперевозки по югу России и аренда складской техники. Развиваем автопарк и ищем инвестора.', ['pr19', 'pr20']),
    co('co15', 'p15', 'PR-ателье «Вспышка»', 'sp_uslugi_b2b', 'sp_uslugi_b2b.agentstva', 's1', false, 'example-vspyshka.ru', 'Коммуникации для компаний: публикации, мероприятия, работа с отзывами. Ищем клиентов среди участников фестиваля.', ['pr21']),
    co('co16', 'p16', 'СпортКлуб «Атлант»', 'sp_razvlecheniya', 'sp_razvlecheniya.sport_fitnes', 's2', false, 'example-atlant-club.ru', 'Спортивный клуб с залами и секциями. Ищем мобильное приложение для записи и абонементов.', ['pr22']),
    co('co17', 'p17', 'Бренд-студия «Точка»', 'sp_uslugi_b2b', 'sp_uslugi_b2b.agentstva', 's1', false, 'example-tochka.ru', 'Фирменный стиль, упаковка и сайты для небольших компаний. Ищем коллаборации и клиентов.', ['pr23']),
    co('co18', 'p18', 'ЭкоУпаковка', 'sp_proizvodstvo', 'sp_proizvodstvo.himiy', 's3', false, 'example-ecoupakovka.ru', 'Выпускаем упаковку из переработанного картона. Продаём производителям продуктов и интернет-магазинам.', ['pr24'])
  ];

  /* ================= продукты и услуги участников (pr01…pr24) ================= */

  function pr(id, companyId, name, kind, short, site, tasks) {
    return { id: id, companyId: companyId, name: name, kind: kind, short: short, site: site, tasks: tasks, contactVia: 'заявка' };
  }

  var PRODUCTS = [
    pr('pr01', 'co00', 'Региональный склад под ключ', 'услуга', 'Запускаем склад в новом регионе: помещение, команда, учёт и первые отгрузки за один квартал.', 'example-vector-logistika.ru/sklad-pod-klyuch', ['scale', 'launch']),
    pr('pr02', 'co00', 'Ответственное хранение и отгрузка', 'услуга', 'Принимаем, храним и отгружаем товар клиента по его запросам, с ежедневным отчётом по остаткам.', 'example-vector-logistika.ru/khranenie', ['cut_costs']),
    pr('pr03', 'co01', 'Соусы и заправки для общепита', 'продукт', 'Соусы в пакетах на один и три литра для кафе и столовых, поставки раз в неделю по графику.', 'example-severny-veter.ru/sousy', ['sales']),
    pr('pr04', 'co01', 'Продукты под частной маркой сети', 'продукт', 'Выпускаем продукты питания под собственной маркой торговой сети по её рецептуре.', 'example-severny-veter.ru/chm', ['sales']),
    pr('pr05', 'co01', 'Контрактное производство', 'услуга', 'Фасуем и выпускаем продукцию партнёров на наших линиях небольшими партиями.', 'example-severny-veter.ru/kontrakt', ['scale', 'launch']),
    pr('pr06', 'co02', 'Размещение поставщиков в сети', 'услуга', 'Помогаем региональным производителям попасть на полки: требования, пробная партия, график поставок.', 'example-avrona.ru/postavshchikam', ['sales', 'partners']),
    pr('pr07', 'co03', 'Клиентский кабинет для B2B', 'услуга', 'Разрабатываем личный кабинет, где клиент видит документы и ход поставок.', 'example-kedr.ru/kabinet', ['sales']),
    pr('pr08', 'co04', 'Аудит отдела продаж', 'услуга', 'Разбираем воронку и скрипты, показываем, где теряются заявки, и даём план на квартал.', 'example-formula-rost.ru/audit', ['sales', 'manage', 'strategy']),
    pr('pr09', 'co05', 'Переработка плодоовощной продукции', 'услуга', 'Принимаем сырьё и выпускаем замороженные и консервированные полуфабрикаты по давальческой схеме.', 'example-agropark-yuzhny.ru/pererabotka', ['scale']),
    pr('pr10', 'co06', 'Корпоративные медицинские программы', 'услуга', 'Выездные осмотры и прикрепление сотрудников компании к клиникам сети.', 'example-medline.ru/korporativnye', ['energy', 'leisure']),
    pr('pr11', 'co07', 'Каникулярные программы для детей сотрудников', 'услуга', 'Дневные смены и занятия для детей сотрудников компаний в школьные каникулы.', 'example-raduga.ru/kanikuly', ['hire_team', 'kids']),
    pr('pr12', 'co08', 'Складские стеллажи и оборудование', 'продукт', 'Паллетные и полочные стеллажи с монтажом и сервисным обслуживанием.', 'example-promsnab.ru/stellazhi', ['scale']),
    pr('pr13', 'co08', 'Расходные материалы для производства', 'продукт', 'Крепёж, ленты и упаковочные материалы со склада в день обращения.', 'example-promsnab.ru/raskhodniki', ['cut_costs']),
    pr('pr14', 'co09', 'Подбор руководителей среднего звена', 'услуга', 'Ищем и оцениваем кандидатов на позиции начальников отделов и направлений.', 'example-byuro-b.ru/podbor', ['hire_team', 'kids']),
    pr('pr15', 'co10', 'Съёмка полей и карты состояния посевов', 'услуга', 'Облёт полей дроном и карта состояния посевов, чтобы вносить удобрения точечно.', 'example-dronagro.ru/karty', ['cut_costs', 'outlook_2027']),
    pr('pr16', 'co11', 'Товары для рукоделия оптом', 'продукт', 'Нитки, ткани и фурнитура небольшими партиями для мастерских и магазинов.', 'example-len.ru/opt', ['sales']),
    pr('pr17', 'co12', 'Складские комплексы под ключ', 'услуга', 'Проектируем и строим склад от площадки до сдачи, с графиком платежей по этапам.', 'example-stroygrupp.ru/sklady', ['scale']),
    pr('pr18', 'co13', 'Кофе и выпечка для офисов', 'услуга', 'Привозим завтраки и кофе в офис к началу рабочего дня по подписке.', 'example-utro.ru/ofisam', ['hire_team']),
    pr('pr19', 'co14', 'Магистральные перевозки по югу', 'услуга', 'Регулярные рейсы между складами и торговыми сетями юга с отслеживанием груза.', 'example-translayn.ru/perevozki', ['scale']),
    pr('pr20', 'co14', 'Аренда складской техники', 'услуга', 'Погрузчики и штабелёры с оператором на сезон или на смену.', 'example-translayn.ru/tekhnika', ['cut_costs']),
    pr('pr21', 'co15', 'Публикации и мероприятия для компании', 'услуга', 'Готовим публикации о компании и организуем мероприятия для клиентов и партнёров.', 'example-vspyshka.ru/uslugi', ['sales', 'relations', 'outlook_2027']),
    pr('pr22', 'co16', 'Корпоративные спортивные абонементы', 'услуга', 'Абонементы в клуб для команд компаний с общим расписанием и отчётом по посещениям.', 'example-atlant-club.ru/korporativnye', ['energy', 'leisure']),
    pr('pr23', 'co17', 'Фирменный стиль и упаковка', 'услуга', 'Создаём логотип, цвета и упаковку, которые узнают на полке и в интернет-магазине.', 'example-tochka.ru/stil', ['sales', 'launch']),
    pr('pr24', 'co18', 'Упаковка из переработанного картона', 'продукт', 'Коробки и вкладыши по размеру клиента, партия от пяти тысяч штук.', 'example-ecoupakovka.ru/korobki', ['cut_costs'])
  ];

  /* ================= пакеты Экспо (TZ_03, «Пакеты Экспо»; D-27, D-40) ================= */

  /* Квота представителей: «1 вместе с владельцем, у максимального — двое»; входит ли владелец в квоту,
     остаток O-05 (не закрыт), поэтому repsNote одинаковый у всех трёх пакетов.
     Билет: «Экспо» — Оптимум, «Экспо+» — Бизнес (TZ_03). У «Премиум» в TZ_03 билет прямо не назван, написано
     «всё из Экспо+», поэтому указан тот же тариф Бизнес (как у «Экспо+»): подтвердить у заказчика.
     Цены в приложении не показываются и здесь не хранятся. */
  var PACKS = [
    { name: 'Экспо', reps: 1, repsNote: 'вместе с владельцем', contacts: 'без ограничения',
      posts: { company: 0, person: 0 }, workshops: false, ticket: 'Оптимум' },
    { name: 'Экспо+', reps: 1, repsNote: 'вместе с владельцем', contacts: 'без ограничения',
      posts: { company: 1, person: 0 }, workshops: false, ticket: 'Бизнес' },
    { name: 'Премиум', reps: 2, repsNote: 'вместе с владельцем', contacts: 'без ограничения',
      posts: { company: 1, person: 1 }, workshops: true, ticket: 'Бизнес' }
  ];

  /* ================= чаты (часть 5.4; D-33) ================= */

  /* ch00 — чат по билету (группа Telegram): внутри приложения не живёт, ссылки в данных нет (раскрывается по правам).
     ch01…ch03 — чаты встреч: живут в приложении до конца фестиваля. memberIds — участники (me — это ME);
     members равно длине memberIds. from в сообщениях: идентификатор человека, 'me' (сообщения владельца демо)
     или 'mod' (группа админов чатов). postId у ch03 пуст: в списке из 14 записей ленты только две с #ивент
     (fp12 и fp13), для третьего чата записи нет. */
  var CHAT_RULES = 'Чат живёт до конца фестиваля. Без рекламы и рассылок, только вопросы по теме встречи. Модерирует группа админов.';

  var CHATS = [
    { id: 'ch00', kind: 'telegram', title: 'Чат «Бизнес»', tariff: 'Бизнес',
      note: 'откроется в Telegram по ссылке по правам' },

    { id: 'ch01', kind: 'meetup', title: 'Франшиза и поставщики: разговор за столом',
      when: '27.02 · 18:15', place: 'Холл Эдельвейса, у кофе-точки',
      members: 7, memberIds: ['p13', 'p11', 'p07', 'p16', 'p17', 'p04', 'me'], limit: 12,
      postId: 'fp12', owner: 'p13', rules: CHAT_RULES,
      messages: [
        { from: 'mod', text: 'Чат встречи создан. Правило: без рекламы и рассылок, только вопросы по теме встречи.', time: 'вчера, 20:35' },
        { from: 'p13', text: 'Всем привет! Стол на двенадцать мест у кофе-точки в холле Эдельвейса, начинаем в 18:15.', time: 'вчера, 20:40' },
        { from: 'p11', text: 'Буду. Хочу услышать, как считают роялти по франшизе в общепите.', time: 'вчера, 21:02' },
        { from: 'p07', text: 'Приду с вопросом про франшизу детских центров: у нас двенадцать филиалов.', time: 'вчера, 22:15' },
        { from: 'p16', text: 'Присоединюсь. Интересно обсудить поставщиков питания для клубов.', time: '08:31' },
        { from: 'p13', text: 'Отлично, поставщиков разберём вместе. Приходите.', time: '08:40' },
        { from: 'me', text: FIX.ME.first + ', «' + FIX.ME.company + '». Буду, интересует доставка для сетей.', time: '09:20' }
      ], archived: false },

    { id: 'ch02', kind: 'meetup', title: 'Упаковка и логистика: кофе закупщиков и поставщиков',
      when: '28.02 · 10:45', place: 'Лобби основного отеля',
      members: 7, memberIds: ['p02', 'p18', 'p14', 'p01', 'p08', 'p05', 'me'], limit: 10,
      postId: 'fp13', owner: 'p02', rules: CHAT_RULES,
      messages: [
        { from: 'mod', text: 'Чат встречи создан. Правило: без рекламы и рассылок, только вопросы по теме встречи.', time: 'вчера, 22:05' },
        { from: 'p02', text: 'Собираю за одним столом тех, кто закупает и поставляет упаковку и логистику. Десять мест, начало в 10:45.', time: 'вчера, 22:12' },
        { from: 'p18', text: 'Буду с образцами упаковки из переработанного картона. Возьму три варианта.', time: 'вчера, 22:40' },
        { from: 'p14', text: 'Приду. Интересуют склады на юге и совместные рейсы.', time: '07:45' },
        { from: 'p08', text: 'У меня вопрос по паллетам: какие размеры нужны сетям?', time: '08:10' },
        { from: 'p02', text: 'Напишу перед встречей, какие размеры нужны нашим складам.', time: '08:25' },
        { from: 'me', text: FIX.ME.first + ', «' + FIX.ME.company + '». Присоединяюсь, расскажу про региональные склады.', time: '09:05' }
      ], archived: false },

    { id: 'ch03', kind: 'meetup', title: 'Утренняя пробежка и кофе',
      when: '28.02 · 08:00', place: 'Набережная у Главной бухты',
      members: 6, memberIds: ['p16', 'p10', 'p15', 'p06', 'p17', 'me'], limit: 8,
      postId: null, owner: 'p16', rules: CHAT_RULES,
      messages: [
        { from: 'mod', text: 'Чат встречи создан. Правило: без рекламы и рассылок, только вопросы по теме встречи.', time: 'вчера, 18:20' },
        { from: 'p16', text: 'Бежим легко, пять километров по набережной, потом кофе. Темп подстроим под самых медленных.', time: 'вчера, 18:25' },
        { from: 'p10', text: 'Я с вами. Давно не бегал, поэтому темп разговорный.', time: 'вчера, 19:02' },
        { from: 'p15', text: 'Присоединяюсь. Встречаемся у входа на набережную?', time: 'вчера, 19:40' },
        { from: 'p16', text: 'Да, у входа на набережную со стороны Главной бухты в 08:00.', time: 'вчера, 19:46' },
        { from: 'me', text: 'Бег люблю, буду.', time: 'вчера, 20:10' },
        { from: 'p06', text: 'Если успею после ранней встречи, подойду на кофе.', time: '07:50' }
      ], archived: false }
  ];

  /* ================= помощники ================= */

  function byId(list, id) {
    for (var i = 0; i < list.length; i++) { if (list[i].id === id) { return list[i]; } }
    return undefined;
  }

  Object.assign(window.FIX, {
    TAXO: TAXO,
    BLOCKS: BLOCKS4,
    INN_HINTS: INN_HINTS,
    COMPANIES: COMPANIES,
    PRODUCTS: PRODUCTS,
    PACKS: PACKS,
    CHATS: CHATS,
    company: function (id) { return byId(COMPANIES, id); },
    product: function (id) { return byId(PRODUCTS, id); },
    pack: function (name) {
      for (var i = 0; i < PACKS.length; i++) { if (PACKS[i].name === name) { return PACKS[i]; } }
      return undefined;
    },
    chat: function (id) { return byId(CHATS, id); },
    productsOf: function (companyId) { return PRODUCTS.filter(function (p) { return p.companyId === companyId; }); },
    companyOfPerson: function (personId) {
      for (var i = 0; i < COMPANIES.length; i++) { if (COMPANIES[i].ownerId === personId) { return COMPANIES[i]; } }
      return undefined;
    }
  });
})();
