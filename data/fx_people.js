/* Дополнения людей и подборок. Владелец S5. Расширяет window.FIX (Object.assign). Схемы — design/04_REBUILD_V3.md, часть 5. */
/* Наполнение S5 (экраны F1…F12, G1…G11).
   Подключается после fixtures.js и fx_shared.js. Существующих полей и идентификаторов не меняет, только добавляет:
   — шесть людей p19…p24 с компаниями co19…co24 и продуктами pr25…pr30 (в добавок к p01…p18: подборка по запросу
     должна давать 5–8 людей, на 18 человек отрасль «Строительство и недвижимость» даёт одного);
   — расширение профилей людей (PPL.EXT): хобби, спорт, польза, запрос, контакты и уровни видимости по D-47;
   — мои встречи (MEETS), встречное время (COUNTER), договорённости, предложение окна и стола, нетворкинг-зона B2B;
   — справочник умной строки и подборок (PPL.parseAsk / PPL.runAsk), изменяемое состояние сессии (PPL.store).
   Все люди и компании вымышленные; Telegram и Instagram — демонстрационные псевдонимы, контактов нет. */
(function () {
  'use strict';
  var FIX = window.FIX;
  if (!FIX || !FIX.PEOPLE || !FIX.COMPANIES || !FIX.PRODUCTS || !FIX.TAXO) {
    throw new Error('fx_people.js: сначала подключите data/fixtures.js и data/fx_shared.js');
  }

  /* ================= новые люди, компании, продукты (добавление записей) ================= */

  var NEW_PEOPLE = [
    { id: 'p19', name: 'Андрей Крутов', company: 'Опора Девелопмент', role: 'Генеральный директор', tariff: 'Первый класс', use: 'Ищет проекты складской и коммерческой недвижимости', free: '3 из 4', edu: 'Строительный университет' },
    { id: 'p20', name: 'Вера Лукина', company: 'СК «Фундамент Юг»', role: 'Директор по развитию', tariff: 'Бизнес', use: 'Ищет подрядчиков по инженерным сетям и поставщиков бетона', free: '2 из 4', edu: 'Строительный институт' },
    { id: 'p21', name: 'Степан Рогов', company: 'Парус Девелопмент', role: 'Основатель', tariff: 'Бизнес', use: 'Продаёт коммерческую недвижимость и подбирает участки', free: '1 из 4', edu: 'РЭУ' },
    { id: 'p22', name: 'Нина Пестова', company: 'Отделка Про', role: 'Владелица', tariff: 'Оптимум', use: 'Ищет поставщиков отделочных материалов', free: '0 из 2', edu: '—' },
    { id: 'p23', name: 'Тимофей Басов', company: 'Магистраль Групп', role: 'Основатель', tariff: 'Первый класс', use: 'Выходит на международные рынки: коридор Китай и Россия', free: '3 из 4', edu: 'МАДИ' },
    { id: 'p24', name: 'Алла Верещагина', company: 'Донское масло', role: 'Генеральный директор', tariff: 'Первый класс', use: 'Продаёт масло за рубеж, ищет логистов', free: '2 из 4', edu: 'Аграрный университет' }
  ];

  var NEW_COMPANIES = [
    { id: 'co19', ownerId: 'p19', name: 'Опора Девелопмент', sphere: 'sp_stroitelstvo', sub: 'sp_stroitelstvo.kommercheskaya', scale: 's5', scaleOpen: true, site: 'example-opora.ru',
      desc: 'Девелопер складской и коммерческой недвижимости на юге и в центре. Строим под аренду и под продажу.', productIds: ['pr25'] },
    { id: 'co20', ownerId: 'p20', name: 'СК «Фундамент Юг»', sphere: 'sp_stroitelstvo', sub: 'sp_stroitelstvo.podryad', scale: 's3', scaleOpen: false, site: 'example-fundament-yug.ru',
      desc: 'Строим склады, цеха и торговые центры на юге: от проекта до сдачи объекта.', productIds: ['pr26'] },
    { id: 'co21', ownerId: 'p21', name: 'Парус Девелопмент', sphere: 'sp_stroitelstvo', sub: 'sp_stroitelstvo.kommercheskaya', scale: 's2', scaleOpen: false, site: 'example-parus.ru',
      desc: 'Подбираем участки и объекты коммерческой недвижимости под склады, производство и торговлю.', productIds: ['pr27'] },
    { id: 'co22', ownerId: 'p22', name: 'Отделка Про', sphere: 'sp_stroitelstvo', sub: 'sp_stroitelstvo.podryad', scale: 's1', scaleOpen: false, site: 'example-otdelka-pro.ru',
      desc: 'Отделка офисов, магазинов и складских помещений под ключ небольшой бригадой.', productIds: ['pr28'] },
    { id: 'co23', ownerId: 'p23', name: 'Магистраль Групп', sphere: 'sp_transport', sub: 'sp_transport.mezhdunarodnaya', scale: 's5', scaleOpen: true, site: 'example-magistral.ru',
      desc: 'Международные и междугородные перевозки: коридор между Китаем и Россией, склады в портах и на границе.', productIds: ['pr29'] },
    { id: 'co24', ownerId: 'p24', name: 'Донское масло', sphere: 'sp_proizvodstvo', sub: 'sp_proizvodstvo.pishchevaya', scale: 's5', scaleOpen: false, site: 'example-donskoe-maslo.ru',
      desc: 'Маслозавод: подсолнечное и рапсовое масло для розницы, общепита и экспорта.', productIds: ['pr30'] }
  ];

  var NEW_PRODUCTS = [
    { id: 'pr25', companyId: 'co19', name: 'Склады и производственные площади в аренду', kind: 'услуга',
      short: 'Сдаём склады класса А в Подмосковье и на юге, договор на пять лет с индексацией.', site: 'example-opora.ru/arenda', tasks: ['scale'], contactVia: 'заявка' },
    { id: 'pr26', companyId: 'co20', name: 'Каркасные здания под ключ', kind: 'услуга',
      short: 'Быстровозводимые склады и цеха из металлического каркаса за четыре–шесть месяцев.', site: 'example-fundament-yug.ru/karkas', tasks: ['scale'], contactVia: 'заявка' },
    { id: 'pr27', companyId: 'co21', name: 'Подбор участка под склад или производство', kind: 'услуга',
      short: 'Находим участок с коммуникациями и подъездом, проверяем ограничения до сделки.', site: 'example-parus.ru/uchastki', tasks: ['scale'], contactVia: 'заявка' },
    { id: 'pr28', companyId: 'co22', name: 'Отделка офисов и магазинов', kind: 'услуга',
      short: 'Отделка помещений до 500 квадратных метров за шесть недель, фиксированная смета.', site: 'example-otdelka-pro.ru/otdelka', tasks: ['cut_costs'], contactVia: 'заявка' },
    { id: 'pr29', companyId: 'co23', name: 'Перевозки Китай и Россия', kind: 'услуга',
      short: 'Сборные и прямые отправки из Китая с таможенным оформлением и доставкой до склада.', site: 'example-magistral.ru/kitay', tasks: ['scale', 'new_markets'], contactVia: 'заявка' },
    { id: 'pr30', companyId: 'co24', name: 'Подсолнечное масло, экспортные партии', kind: 'продукт',
      short: 'Нерафинированное и рафинированное масло от 20 тонн, сертификаты для экспорта.', site: 'example-donskoe-maslo.ru/eksport', tasks: ['sales', 'new_markets'], contactVia: 'заявка' }
  ];

  NEW_PEOPLE.forEach(function (p) { FIX.PEOPLE.push(p); });
  NEW_COMPANIES.forEach(function (c) { FIX.COMPANIES.push(c); });
  NEW_PRODUCTS.forEach(function (p) { FIX.PRODUCTS.push(p); });

  /* ================= расширение профилей (D-45, D-47) =================
     vis: уровень видимости по полю. all — «Все участники»; meeting — «Те, с кем у меня встреча»;
     partners — «Экспоненты и спикеры по согласию»; only_me — «Только вы».
     По умолчанию (TZ_05, 6.6): хобби, спорт, «Могу дать», сообщества, сайт, сфера — all;
     запрос, Instagram, Telegram — meeting; масштаб, цели, семья, дети — only_me.
     why — причина показа (design/05, раздел 6): строка из структурированных данных, без оценок;
     avail — окна, в которые человек готов встретиться сегодня (число равно N из «N из M» в поле free). */
  var VIS0 = { hobbies: 'all', sports: 'all', givePhrase: 'all', communities: 'all', request: 'meeting', instagram: 'meeting', telegram: 'meeting',
    seek: 'only_me', family: 'only_me', kids: 'only_me' };

  function ext(o) {
    var vis = Object.assign({}, VIS0, o.vis || {});
    return Object.assign({ communities: ['Не состою'], instagram: '', telegram: '', avail: [] }, o, { vis: vis });
  }

  var EXT = {
    p01: ext({ seek: ['partners'], give: ['market', 'intro'], expertise: ['new_markets', 'sales'], businesses: [{ sphere: 'sp_proizvodstvo', sub: 'sp_proizvodstvo.pishchevaya', scale: 's4', scaleCheck: true }], hobbies: ['pokhody'], hobbiesCustom: ['Рыбалка'], sports: [], sportsCustom: ['Теннис'],
      givePhrase: 'Опыт вывода продуктов на международные рынки и работы с федеральными сетями',
      request: 'Ищем партнёров по дистрибуции и логистике на юге', communities: ['Клуб «Атланты»'],
      instagram: '@asokolova.demo', telegram: '@asokolova_demo',
      why: { kind: 'request', text: 'ваш запрос: Масштабировать бизнес, ищет партнёров по логистике' }, avail: ['12:30', '15:30']  }),
    p02: ext({ seek: ['suppliers', 'suppliers'], give: ['suppliers', 'clients'], expertise: ['cut_costs', 'partners'], businesses: [{ sphere: 'sp_torgovlya', sub: 'sp_torgovlya.roznitsa', scale: 's5', scaleCheck: true }], hobbies: ['muzyka'], hobbiesCustom: ['Коллекционирует винил'], sports: [], sportsCustom: ['Плавание'],
      givePhrase: 'Знаю, как проходят закупки в розничных сетях и что нужно поставщику для первой партии',
      request: 'Ищу поставщиков упаковки и логистики для региональных магазинов',
      instagram: '@davramov.demo', telegram: '@davramov_demo',
      why: { kind: 'goal', goal: 'circle', detail: 'приглашённый покупатель', text: 'ваша цель: Окружение; приглашённый покупатель' },
      avail: ['11:30', '12:00', '12:30', '13:30', '15:00', '15:30', '16:30', '17:00']  }),
    p03: ext({ seek: ['tech', 'clients'], give: ['tech', 'mentor'], expertise: ['ai', 'manage'], businesses: [{ sphere: 'sp_it', sub: 'sp_it.razrabotka', scale: 's1', scaleCheck: true }], hobbies: ['igry_nastolnye'], hobbiesCustom: ['Керамика'], sports: [], sportsCustom: ['Йога'],
      givePhrase: 'Делаем сайты и кабинеты для B2B и умеем объяснять разработку языком собственника',
      request: 'Хочу автоматизировать клиентский сервис в логистике и торговле', communities: ['Клуб «Атланты»'],
      instagram: '@kedr.studio.demo', telegram: '@mkrylova_demo',
      why: { kind: 'overlap', text: 'общее: встреча 26.02, вы обсуждали клиентский кабинет' }, avail: ['15:00']  }),
    p04: ext({ seek: ['peers', 'clients'], give: ['mentor', 'peers'], expertise: ['sales', 'manage'], businesses: [{ sphere: 'sp_uslugi_b2b', sub: 'sp_uslugi_b2b.konsalting', scale: 's1', scaleCheck: true }], hobbies: [], hobbiesCustom: ['Шахматы'], sports: [], sportsCustom: ['Бег'],
      givePhrase: 'Разбираю воронку продаж: где теряются заявки и что исправить за квартал',
      request: 'Ищу экспертов по продажам для клиентов', vis: {  sports: 'only_me'  },
      instagram: '@pgusev.demo', telegram: '@pgusev_demo',
      why: { kind: 'request', text: 'ваш запрос: Масштабировать бизнес, аудит отдела продаж' }, avail: []  }),
    p05: ext({ seek: ['capital', 'partners'], give: ['market', 'peers'], expertise: ['raise_money', 'new_markets'], businesses: [{ sphere: 'sp_agro', sub: 'sp_agro.pererabotka', scale: 's3', scaleCheck: true }], hobbies: [], hobbiesCustom: ['Огород', 'Консервирование'], sports: ['gornye_lyzhi'],
      givePhrase: 'Опыт выхода на экспорт плодоовощной продукции в страны ЕАЭС и работы с переработчиками',
      request: 'Ищу партнёра для расширения переработки', communities: ['Клуб «Атланты»'],
      instagram: '@omartynova.demo', telegram: '@omartynova_demo',
      why: { kind: 'goal', goal: 'growth', text: 'ваша цель: Рост и рынки' }, avail: ['12:30', '15:30', '17:00']  }),
    p06: ext({ seek: ['partners', 'tech'], give: ['partners', 'clients'], expertise: ['partners', 'manage'], businesses: [{ sphere: 'sp_zdravoohranenie', sub: 'sp_zdravoohranenie.kliniki', scale: 's2', scaleCheck: true }], hobbies: [], hobbiesCustom: ['Парусный спорт'], sports: ['gornye_lyzhi'], vis: {  hobbies: 'partners'  },
      givePhrase: 'Организую корпоративные медицинские программы для компаний с филиалами',
      request: 'Ищу партнёров среди клиник и страховых', instagram: '@slapin.demo', telegram: '@slapin_demo',
      why: { kind: 'overlap', text: 'общее: горные лыжи' }, avail: ['11:30', '13:30', '15:00', '16:30']  }),
    p07: ext({ seek: ['tech', 'tech'], give: ['tech', 'mentor'], expertise: ['ai', 'manage'], businesses: [{ sphere: 'sp_obrazovanie', sub: 'sp_obrazovanie.shkoly', scale: 's2', scaleCheck: true }], hobbies: [], hobbiesCustom: ['Путешествия на машине с детьми'], sports: [], sportsCustom: ['Плавание'],
      givePhrase: 'Умею выстраивать единую запись и учёт в сети филиалов',
      request: 'Ищу CRM и систему записи для двенадцати филиалов', instagram: '@vzaytseva.demo', telegram: '@vzaytseva_demo',
      why: { kind: 'overlap', text: 'общее: путешествия на машине' }, avail: []  }),
    p08: ext({ seek: ['clients'], give: ['market', 'intro'], expertise: ['sales', 'new_markets'], businesses: [{ sphere: 'sp_proizvodstvo', sub: 'sp_proizvodstvo.mashinostroenie', scale: 's3', scaleCheck: true }], hobbies: [], hobbiesCustom: ['Рыбалка'], sports: [], sportsCustom: ['Хоккей'],
      givePhrase: 'Поставляю складское оборудование и подскажу, как расставить стеллажи под ваш товар',
      request: 'Ищу дилеров в регионах', instagram: '@isavelyev.demo', telegram: '@isavelyev_demo',
      why: { kind: 'request', text: 'ваш запрос: Масштабировать бизнес, стеллажи для новых складов' }, avail: ['12:00', '15:00']  }),
    p09: ext({ seek: ['peers', 'team'], give: ['team', 'mentor'], expertise: ['hire_team', 'manage'], businesses: [{ sphere: 'sp_uslugi_b2b', sub: 'sp_uslugi_b2b.podbor', scale: 's1', scaleCheck: true }], hobbies: [], hobbiesCustom: ['Садовый дизайн'], sports: [], sportsCustom: ['Пилатес'], vis: {  hobbies: 'only_me'  },
      givePhrase: 'Подбираю руководителей среднего звена и оцениваю команды',
      request: 'Ищу компании, которым нужен подбор руководителей', instagram: '@nburova.demo', telegram: '@nburova_demo',
      why: { kind: 'goal', goal: 'circle', text: 'ваша цель: Окружение' }, avail: ['11:30', '13:30', '16:30']  }),
    p10: ext({ seek: ['capital'], give: ['capital', 'tech'], expertise: ['raise_money', 'ai'], businesses: [{ sphere: 'sp_agro', sub: 'sp_agro.agrotekh', scale: 's1', scaleCheck: true }], hobbies: ['foto'], hobbiesCustom: ['Квадрокоптеры'], sports: [], sportsCustom: ['Бег по утрам'],
      givePhrase: 'Делаю карты состояния полей и помогаю тратить меньше удобрений',
      request: 'Смотрю агротех-проекты для инвестиций', instagram: '@achayka.demo', telegram: '@achayka_demo',
      why: { kind: 'overlap', text: 'общее: бег по утрам' }, avail: ['16:30']  }),
    p11: ext({ seek: ['tech', 'suppliers'], give: ['tech', 'peers'], expertise: ['ai', 'cut_costs'], businesses: [{ sphere: 'sp_torgovlya', sub: 'sp_torgovlya.roznitsa', scale: 's1', scaleCheck: true }], hobbies: ['igry_nastolnye'], hobbiesCustom: ['Рукоделие'], sports: [], sportsCustom: ['Скандинавская ходьба'],
      givePhrase: 'Расскажу, как устроена мелкая розница и что болит у магазина',
      request: 'Ищу учёт для магазина и склада', instagram: '@eshtern.demo', telegram: '@eshtern_demo',
      why: { kind: 'overlap', text: 'общее: настольные игры' }, avail: []  }),
    p12: ext({ seek: ['partners', 'suppliers'], give: ['partners', 'market'], expertise: ['partners', 'scale'], businesses: [{ sphere: 'sp_stroitelstvo', sub: 'sp_stroitelstvo.podryad', scale: 's4', scaleCheck: true }], hobbies: ['pokhody'], sports: ['gornye_lyzhi'],
      givePhrase: 'Строим склады под ключ и знаем, из чего складывается срок и стоимость',
      request: 'Ищу субподрядчиков по инженерным сетям и перевозчиков стройматериалов', communities: ['Клуб «Атланты»'],
      instagram: '@morlov.demo', telegram: '@morlov_demo',
      why: { kind: 'request', text: 'ваш запрос: Масштабировать бизнес, строит склады под ключ' }, avail: ['11:30', '12:30', '15:30', '17:00']  }),
    p13: ext({ seek: ['peers', 'suppliers'], give: ['partners', 'market'], expertise: ['launch', 'sales'], businesses: [{ sphere: 'sp_horeca', sub: 'sp_horeca.restoraany', scale: 's1', scaleCheck: true }], hobbies: ['kulinarija'], hobbiesCustom: ['Кофе'], sports: [], sportsCustom: ['Йога'], vis: {  telegram: 'all'  },
      givePhrase: 'Знаю, как открыть кофейню и посчитать роялти по франшизе',
      request: 'Думаю о франшизе и ищу поставщиков', instagram: '@yfadeeva.demo', telegram: '@yfadeeva_demo',
      why: { kind: 'overlap', text: 'общее: вы идёте на встречу участников 27.02 в 18:15' }, avail: ['12:30']  }),
    p14: ext({ seek: ['capital', 'capital'], give: ['capital', 'deal'], expertise: ['raise_money', 'scale'], businesses: [{ sphere: 'sp_transport', sub: 'sp_transport.gruzoperevozki', scale: 's2', scaleCheck: true }], hobbies: ['puteshestviya'], sports: [], sportsCustom: ['Футбол'], vis: {  instagram: 'only_me'  },
      givePhrase: 'Перевожу грузы по югу России и сдаю в аренду складскую технику',
      request: 'Ищу инвестора в автопарк', instagram: '@dvoronov.demo', telegram: '@dvoronov_demo',
      why: { kind: 'request', text: 'ваш запрос: Масштабировать бизнес, перевозки по югу' }, avail: ['13:30', '16:30']  }),
    p15: ext({ seek: ['partners', 'clients'], give: ['clients', 'intro'], expertise: ['sales', 'partners'], businesses: [{ sphere: 'sp_uslugi_b2b', sub: 'sp_uslugi_b2b.agentstva', scale: 's1', scaleCheck: true }], hobbies: ['kino_teatr'], hobbiesCustom: ['Театр'], sports: [], sportsCustom: ['Бег по утрам'],
      givePhrase: 'Помогаю рассказать о компании так, чтобы её запомнили',
      request: 'Ищу клиентов среди участников фестиваля', instagram: '@klobova.demo', telegram: '@klobova_demo',
      why: { kind: 'overlap', text: 'общее: бег по утрам, оба идёте на пробежку 28.02' }, avail: ['12:00', '15:00', '17:00']  }),
    p16: ext({ seek: ['tech', 'tech'], give: ['leisure_company', 'peers'], expertise: ['ai', 'launch'], businesses: [{ sphere: 'sp_razvlecheniya', sub: 'sp_razvlecheniya.sport_fitnes', scale: 's2', scaleCheck: true }], hobbies: ['gornye_lyzhi'], sports: ['gornye_lyzhi'], sportsCustom: ['Бег'],
      givePhrase: 'Организую корпоративный спорт для команд',
      request: 'Ищу мобильное приложение для клуба', instagram: '@rgladkov.demo', telegram: '@rgladkov_demo',
      why: { kind: 'overlap', text: 'общее: бег и горные лыжи' }, avail: []  }),
    p17: ext({ seek: ['peers', 'clients'], give: ['clients', 'intro'], expertise: ['sales', 'partners'], businesses: [{ sphere: 'sp_uslugi_b2b', sub: 'sp_uslugi_b2b.agentstva', scale: 's1', scaleCheck: true }], hobbies: ['igry_nastolnye', 'iskusstvo'], sports: [], sportsCustom: ['Плавание'],
      givePhrase: 'Делаю фирменный стиль и упаковку, которые видно на полке',
      request: 'Ищу клиентов и коллаборации', instagram: '@smiller.demo', telegram: '@smiller_demo',
      why: { kind: 'overlap', text: 'общее: настольные игры' }, avail: ['13:30', '16:30']  }),
    p18: ext({ seek: ['clients', 'clients'], give: ['market', 'suppliers'], expertise: ['new_markets', 'sales'], businesses: [{ sphere: 'sp_proizvodstvo', sub: 'sp_proizvodstvo.himiy', scale: 's3', scaleCheck: true }], hobbies: [], hobbiesCustom: ['Путешествия на машине'], sports: [], sportsCustom: ['Хоккей'],
      givePhrase: 'Подберу упаковку из переработанного картона под ваш товар и экспорт',
      request: 'Ищу производителей, которым нужна упаковка', instagram: '@gtarasov.demo', telegram: '@gtarasov_demo',
      why: { kind: 'request', text: 'ваш запрос: Масштабировать бизнес, упаковка для регионов' }, avail: ['15:30']  }),
    p19: ext({ seek: ['capital'], give: ['deal', 'market'], expertise: ['raise_money', 'exit_deal'], businesses: [{ sphere: 'sp_stroitelstvo', sub: 'sp_stroitelstvo.kommercheskaya', scale: 's5', scaleCheck: true }], hobbies: [], hobbiesCustom: ['Яхтинг'], sports: [], sportsCustom: ['Гольф'],
      givePhrase: 'Знаю, как выбрать площадку под склад и договориться с банком о проектном финансировании',
      request: 'Ищу проекты складской и коммерческой недвижимости', communities: ['Клуб «Атланты»'],
      instagram: '@akrutov.demo', telegram: '@akrutov_demo',
      why: { kind: 'request', text: 'ваш запрос: Масштабировать бизнес, сдаёт склады на юге' }, avail: ['11:30', '13:30', '16:30']  }),
    p20: ext({ seek: ['partners'], give: ['partners', 'suppliers'], expertise: ['partners', 'scale'], businesses: [{ sphere: 'sp_stroitelstvo', sub: 'sp_stroitelstvo.podryad', scale: 's3', scaleCheck: true }], hobbies: [], hobbiesCustom: ['Садоводство'], sports: [], sportsCustom: ['Велосипед'],
      givePhrase: 'Подскажу, как заложить в смету запас и не сорвать срок',
      request: 'Ищу подрядчиков по инженерным сетям', instagram: '@vlukina.demo', telegram: '@vlukina_demo',
      why: { kind: 'request', text: 'ваш запрос: Масштабировать бизнес, каркасные склады под ключ' }, avail: ['12:00', '15:30']  }),
    p21: ext({ seek: ['clients'], give: ['deal', 'market'], expertise: ['exit_deal', 'sales'], businesses: [{ sphere: 'sp_stroitelstvo', sub: 'sp_stroitelstvo.kommercheskaya', scale: 's2', scaleCheck: true }], hobbies: [], hobbiesCustom: ['Картинг'], sports: [], sportsCustom: ['Тренажёрный зал'],
      givePhrase: 'Помогаю проверить участок: коммуникации, подъезд и ограничения',
      request: 'Ищу покупателей коммерческой недвижимости', instagram: '@srogov.demo', telegram: '@srogov_demo',
      why: { kind: 'request', text: 'ваш запрос: Масштабировать бизнес, подбирает участки под склады' }, avail: ['17:00']  }),
    p22: ext({ seek: ['tech'], give: ['suppliers', 'peers'], expertise: ['cut_costs', 'partners'], businesses: [{ sphere: 'sp_stroitelstvo', sub: 'sp_stroitelstvo.podryad', scale: 's1', scaleCheck: true }], hobbies: [], hobbiesCustom: ['Пэчворк'], sports: [], sportsCustom: ['Скандинавская ходьба'],
      givePhrase: 'Расскажу, как принять работу у подрядчика и что проверить до акта',
      request: 'Ищу поставщиков отделочных материалов', instagram: '@npestova.demo', telegram: '@npestova_demo',
      why: { kind: 'goal', goal: 'circle', text: 'ваша цель: Окружение' }, avail: []  }),
    p23: ext({ seek: ['capital'], give: ['market', 'intro'], expertise: ['new_markets', 'raise_money'], businesses: [{ sphere: 'sp_transport', sub: 'sp_transport.mezhdunarodnaya', scale: 's5', scaleCheck: true }], hobbies: ['yahhty'], sports: [], sportsCustom: ['Бег'],
      givePhrase: 'Опыт выхода на международные рынки и таможенного оформления небольших грузов',
      request: 'Ищу инвестора в склады на границе', communities: ['Клуб «Атланты»'],
      instagram: '@tbasov.demo', telegram: '@tbasov_demo',
      why: { kind: 'request', text: 'ваш запрос: Масштабировать бизнес, международные перевозки' }, avail: ['12:00', '13:30', '17:00']  }),
    p24: ext({ seek: ['clients'], give: ['market', 'suppliers'], expertise: ['new_markets', 'sales'], businesses: [{ sphere: 'sp_proizvodstvo', sub: 'sp_proizvodstvo.pishchevaya', scale: 's5', scaleCheck: true }], hobbies: [], hobbiesCustom: ['Конный спорт'], sports: [], sportsCustom: ['Верховая езда'],
      givePhrase: 'Опыт экспорта продуктов питания в Казахстан и Китай и работы с сертификацией',
      request: 'Ищу логистов для экспортных партий', instagram: '@averesh.demo', telegram: '@averesh_demo',
      why: { kind: 'goal', goal: 'circle', text: 'ваша цель: Окружение' }, avail: ['11:30', '15:00']  })
  };

  /* Цели (D-45, D-47): по умолчанию «Только вы». Эти люди сами открыли цель всем участникам, только у них
     цель видна в карточке, в фильтре «Цель» на F1 и в подборке по запросу; у остальных цель не показывается нигде. */
  var GOALS_OPEN = ['p01', 'p02', 'p05', 'p06', 'p08', 'p10', 'p12', 'p14', 'p19', 'p20', 'p23', 'p24'];
  GOALS_OPEN.forEach(function (id) { EXT[id].vis.seek = 'all'; });

  /* «Круг» по масштабу (RW-CIRC-03, RW-LEG-06): масштаб участвует в подборе круга только у тех, кто включил «Показывать мой масштаб при подборе круга».
     Здесь согласились четырнадцать человек: десять в диапазонах s3 и выше (зрителю с s3 «мой масштаб и выше» даёт ровно порог circle.min_group)
     и четверо ниже; «только мой масштаб» (s3) даёт четверых — меньше порога, круг не действует и показывается «в этом круге мало участников». */
  var SCALE_OPEN = ['p01', 'p02', 'p05', 'p08', 'p12', 'p18', 'p19', 'p20', 'p23', 'p24', 'p03', 'p06', 'p14', 'p21'];
  SCALE_OPEN.forEach(function (id) { EXT[id].showScale = true; });

  /* Окна на завтра (28.02): ближайшие свободные окна, когда все сегодняшние пересекаются с «Мой путь». Те, у кого нет окон
     сегодня (p04, p07, p11, p16, p22), не принимают встречи и завтра. Данные демонстрационные. */
  var AVAIL2 = {
    p01: ['11:30', '13:00', '15:30'], p02: ['11:30', '12:30', '14:00', '15:00', '16:30', '17:00'], p03: ['13:30', '16:00'],
    p05: ['11:30', '14:30', '16:00'], p06: ['12:00', '14:00', '15:30', '17:00'], p08: ['12:30', '15:00'],
    p09: ['11:30', '14:30', '16:30'], p10: ['13:00', '16:00'], p12: ['11:30', '13:30', '15:00', '16:30'],
    p13: ['12:00', '15:30'], p14: ['12:30', '14:00', '16:30'], p15: ['11:30', '14:30', '17:00'],
    p17: ['13:00', '15:30'], p18: ['12:00', '14:30'], p19: ['12:30', '15:00', '17:00'], p20: ['11:30', '14:00', '16:00'],
    p21: ['13:30', '16:30'], p23: ['12:30', '14:30', '16:00'], p24: ['12:00', '13:30', '16:30']
  };
  Object.keys(EXT).forEach(function (id) { EXT[id].avail2 = AVAIL2[id] || []; });

  /* Карточки бизнеса людей — та же форма, что у ME.businesses (6.5): id, name (название
     компании человека), site (её домен), main у первой; множественные поля — массивы id словаря.
     Поля stage/role/headcount/geoNow/geoPlan/model/segment у карточек людей не заданы — допускают отсутствие. */
  Object.keys(EXT).forEach(function (pid) {
    var c = FIX.companyOfPerson(pid);
    (EXT[pid].businesses || []).forEach(function (b, i) {
      b.id = 'b' + (i + 1);
      if (c) { b.name = c.name; b.site = c.site; }
      b.main = i === 0;
      ['geoNow', 'geoPlan', 'model', 'segment'].forEach(function (k) {
        if (b[k] != null && !Array.isArray(b[k])) { b[k] = [b[k]]; }
      });
    });
  });

  /* Состоявшиеся встречи с владельцем демо: по ним открывается уровень «Те, с кем у меня встреча» (FR-PROF-08).
     Здесь только исходные (до начала сеанса); дальше уровень открывают подтверждённые встречи (G4, G5) и принятые заявки (F4):
     см. met(pid) ниже, она читает живое состояние. */
  var MET = {
    p03: 'у вас была встреча 26.02, стенд А-12 · Экспо',
    p14: 'у вас была встреча 26.02, вечерний нетворкинг'
  };

  /* ================= окна, нетворкинг-зона B2B, пространства ================= */

  var WIN = FIX.windows.map(function (w) { return w.label; });        /* 11:30 … 17:00, шаг 30 минут */
  var NET = {
    id: 'ms-network', name: 'Нетворкинг-зона B2B', tables: 24, cap: 2,
    place: 'место уточняется по планировке Экспо',
    note: 'Столы с номерами 1–24 демонстрационные: вместимость, место и оформление зоны уточняются по планировке Экспо.'
  };
  /* Дни, на которые можно назначить встречу: сегодня (27.02) и завтра (28.02). Окна нетворкинг-зоны B2B одни и те же,
     раскладка столов по дням разная. */
  var DAYS = ['27.02', '28.02'];
  var DAY_WORD = { '27.02': 'сегодня', '28.02': 'завтра' };
  var DAY_LONG = { '25.02': '25 февраля, четверг', '26.02': '26 февраля, пятница', '27.02': '27 февраля, суббота', '28.02': '28 февраля, воскресенье' };
  function dayWord(d) { return DAY_WORD[d] || d; }
  function dayLong(d) { return DAY_LONG[d] || (String(d).slice(0, 2).replace(/^0/, '') + ' февраля'); }
  function dayDate(d) { return String(d).slice(0, 2).replace(/^0/, '') + ' февраля'; }
  function dayIdx(d) { var i = DAYS.indexOf(d); return i < 0 ? 0 : i; }
  /* «сегодня, 12:30» / «завтра, 28.02, 11:30»: подпись дня и времени одной строкой */
  function dayTime(d, t) { return DAY_WORD[d] ? DAY_WORD[d] + (d === '27.02' ? '' : ', ' + d) + ', ' + t : d + ', ' + t; }

  /* столы, занятые в окне wi в день day: детерминированная раскладка; сегодня в пиковое окно 14:30 свободных нет */
  function netBusy(wi, day) {
    var di = dayIdx(day), seed = wi + 12 * di, busy = {};
    for (var n = 1; n <= NET.tables; n++) { if ((seed * 31 + n * 17 + 7) % 10 < 4) { busy[n] = 1; } }
    if (di === 0 && (wi === 1 || wi === 8)) { busy[18] = 1; } else { delete busy[18]; }
    if (di === 0 && wi === 6) { for (var k = 1; k <= NET.tables; k++) { busy[k] = 1; } }
    return busy;
  }
  function netFree(wi, day) {
    var b = netBusy(wi, day || '27.02'), out = [];
    for (var n = 1; n <= NET.tables; n++) { if (!b[n]) { out.push(n); } }
    return out;
  }

  /* Пространства встреч v3: два разных пространства (D-55) плюс прежние. Идентификаторы ms-* как в MEETING_SPACES */
  var SPACES = [
    { id: 'ms-network', name: 'Нетворкинг-зона B2B', short: 'Нетворкинг-зона B2B', type: 'network',
      desc: 'Столы с номерами для встреч участников. Система предлагает окно и стол, вы подтверждаете.',
      place: NET.place, units: NET.tables, cap: NET.cap, access: 'все участники' },
    { id: 'ms-mentor', name: 'Менторская', short: 'Менторская', type: 'mentor',
      desc: 'Рецепция и сервис ментора, окна по 30 минут, столы 1–8. Запись к конкретному ментору в разделе «Менторские».',
      place: 'Магнолия, 9-й этаж', units: 8, cap: 2, access: 'Бизнес и Первый класс' },
    { id: 'ms-deal', name: 'Комнаты сделок', short: 'Комнаты сделок', type: 'deal',
      desc: 'Залы Дойбица и Шоша на 2-м этаже Конгресс-центра, по записи в окнах без сессий программы.',
      place: 'Конгресс-центр, 2-й этаж · Дойбица и Шоша (Экспо)', units: 2, cap: 8, access: 'по заявке' },
    { id: 'ms-expert', name: 'Экспертный стол', short: 'Экспертный стол', type: 'expert',
      desc: 'Столы экспертной гостиной, ведёт спикер.',
      place: 'Соболь, 2-й этаж Экспо', units: 3, cap: 12, access: 'по записи' },
    { id: 'ms-booth', name: 'Стенд экспонента', short: 'Стенд экспонента', type: 'booth',
      desc: 'Встреча у стенда с представителем экспонента.',
      place: 'Экспо', units: 6, cap: 4, access: 'по заявке' },
    { id: 'ms-coffee', name: 'Кофе-точка', short: 'Кофе-точка', type: 'coffee',
      desc: 'Короткий кофе без брони стола.',
      place: 'холл Эдельвейса', units: 2, cap: 2, access: 'свободно' }
  ];

  /* ================= мои встречи (источник правды для G1, G4…G9) =================
     Согласовано с пунктами пути fx_path.js: pi10 (13:00, Михаил Орлов), pi12 (14:00, стенд ТехноСклад),
     pi13 (14:30, Дмитрий Аврамов), pi15 (16:00, менторская Елена Сорока). Пункты со статусом accepted — это
     заявки, которые ждут ответа второй стороны (pending); booked — подтверждены. mt5 — состоявшаяся 26.02. */
  var MEETS = [
    { id: 'mt1', kind: 'coffee', who: { type: 'person', id: 'p12' }, day: '27.02', start: '13:00', dur: 30,
      space: 'Предметный кофе', place: 'Бизнес-лаунж · Магнолия, 9-й этаж', table: null, status: 'pending', source: 'Предметный кофе',
      greeting: 'Михаил, добрый день! Мы строим склады на юге, давайте за кофе обсудим сроки и стоимость.' },
    { id: 'mt2', kind: 'stand', who: { type: 'exhibitor', id: 'ex01', rep: 'Ольга Рябова' }, day: '27.02', start: '14:00', dur: 30,
      space: 'Стенд экспонента', place: 'Экспо · Зона 1 · А-12', table: null, status: 'confirmed', source: 'по заявке',
      greeting: 'Хочу разобрать план нашего склада и понять, с чего начать внедрение.' },
    { id: 'mt4', kind: 'buyer', who: { type: 'person', id: 'p02' }, day: '27.02', start: '14:30', dur: 30,
      space: 'Комнаты сделок', place: 'Дойбица · Конгресс-центр, 2-й этаж', table: null, status: 'pending', source: 'Hosted Buyer',
      greeting: 'Дмитрий, мы строим региональные склады и можем взять на себя доставку для ваших магазинов.' },
    { id: 'mt3', kind: 'mentor', who: { type: 'speaker', key: 'soroka' }, day: '27.02', start: '16:00', dur: 30,
      space: 'Менторская', place: 'Менторская · Магнолия, 9-й этаж · стол 2', table: 2, status: 'confirmed', source: 'менторская',
      greeting: 'Хочу обсудить, как выстроить команду продаж в новом регионе.' },
    { id: 'mt5', kind: 'meet', who: { type: 'person', id: 'p03' }, day: '26.02', start: '15:00', dur: 30,
      space: 'Стенд экспонента', place: 'Экспо · Зона 1 · А-12', table: null, status: 'held', source: 'по заявке', outcome: null,
      greeting: 'Марина, хочу показать нашу задачу по клиентскому кабинету.' }
  ];

  /* Встречное время (G5) и лимиты заявок с W4 считает модуль FIX.logic.meet: counter(), contactCheck(),
     pendingOut, deadline. Константы REQ_TTL_H / INCOMING_TTL / COUNTER / LIMITS сняты. */

  /* Договорённости (G9): initiator me или идентификатор человека; status: wait — ждёт подтверждения второй стороны,
     you — ждёт вашего подтверждения, done — согласовано обеими сторонами. Срок по умолчанию — 3 дня (MEET_OUTCOME.dueInDays). */
  var AGREEMENTS = [
    { id: 'ag1', who: 'p03', meetId: 'mt5', initiator: 'me', step: 'отправить материалы',
      text: 'Пришлю расчёт и пример клиентского кабинета до 28.02', due: 'через 3 дня', status: 'wait' },
    { id: 'ag2', who: 'p14', meetId: null, initiator: 'p14', step: 'созвон после фестиваля',
      text: 'Созвонимся в марте и обсудим совместные рейсы на юг', due: 'через 5 дней', status: 'you' }
  ];

  /* Точки для «Предметного кофе»: допуск по тарифу (D-26 не относится: лаунж Бизнес и Первый класс) */
  var COFFEE_POINTS = [
    { id: 'lounge', name: 'Бизнес-лаунж · Магнолия, 9-й этаж', note: 'для Бизнеса и Первого класса, 12:00–18:00', tariffs: ['Бизнес', 'Первый класс'] },
    { id: 'coffee', name: 'Кофе-точка · холл Эдельвейса', note: 'для всех тарифов', tariffs: ['Оптимум', 'Бизнес', 'Первый класс', 'Спутник'] }
  ];
  var COFFEE_PICKS = ['p05', 'p14', 'p23', 'p01', 'p08', 'p20', 'p15', 'p13', 'p10'];

  /* Контакты (F8): метки — собственные пометки следующего шага (не оценки людей), видны только вам */
  var CONTACT_TAGS = [
    { id: 'write', label: 'Написать' }, { id: 'meet', label: 'Договориться о встрече' },
    { id: 'send', label: 'Отправить материалы' }, { id: 'know', label: 'Просто знакомство' }
  ];
  var CONTACTS = [
    { id: 'c1', pid: 'p03', tag: 'send', note: 'кабинет для клиентов, пришлю расчёт', when: '26.02, стенд А-12 · Экспо', remind: 'написать 04.03' },
    { id: 'c2', pid: 'p14', tag: 'meet', note: 'совместные рейсы на юг, созвон в марте', when: '26.02, вечерний нетворкинг', remind: 'написать 05.03' },
    { id: 'c3', pid: 'p01', tag: 'write', note: 'дистрибуция и логистика на юге', when: '26.02, кейс про маржу', remind: 'написать 04.03' },
    { id: 'c4', pid: 'p04', tag: 'know', note: 'аудит воронки продаж', when: '27.02, дискуссия', remind: '' },
    { id: 'c5', pid: 'p02', tag: 'meet', note: 'приглашённый покупатель, упаковка и логистика', when: '27.02, Комната сделок', remind: 'написать 03.03' }
  ];

  /* Сроки заявок, лимиты и встречное время с W4 — в модуле FIX.logic.meet (params + contactCheck).
     Здесь остаются только данные раздела «Участники». */

  /* ================= помощники ================= */

  function norm(s) { return String(s == null ? '' : s).toLowerCase().replace(/ё/g, 'е'); }
  function toMin(t) { return parseInt(t.slice(0, 2), 10) * 60 + parseInt(t.slice(3), 10); }
  function fmt(m) { return String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'); }
  function endOf(start, dur) { return fmt(toMin(start) + (dur || 30)); }
  function winIdx(label) { return WIN.indexOf(label); }
  function person(id) { return FIX.person(id); }
  function extOf(id) { return EXT[id] || ext({}); }
  function companyOf(id) { return FIX.companyOfPerson(id) || null; }
  function productsOf(id) { var c = companyOf(id); return c ? FIX.productsOf(c.id) : []; }

  /* mutable-состояние сессии: общее для экранов F и G.
     Встречи с людьми (person) с W4 живут в FIX.S4.meet (модуль FIX.logic.meet), здесь остаются
     только не-person брони старого хранилища (стенд экспонента mt2, ментор mt3). */
  var store = {
    meets: MEETS.filter(function (m) { return !(m.who && m.who.type === 'person'); }).map(function (m) { return Object.assign({}, m); }),
    out: [],            /* новые исходящие заявки на знакомство: {id, to, reason, status, at} */
    inPath: {},         /* pid → { time, id } добавлено в «Мой путь» */
    invited: {},        /* pid → true: приглашён на кофе */
    saved: {},          /* pid → true: сохранён */
    waitlist: {},       /* pid → позиция */
    agreements: AGREEMENTS.map(function (a) { return Object.assign({}, a); }),
    greeting: {},       /* pid → приветствие, набранное в F11 */
    hideCoffee: false,
    withdrawn: {},      /* id исходящей заявки → true: отозвана */
    inDec: {},          /* id входящей заявки → accepted | later | declined */
    inShared: {},       /* id входящей заявки → список переданных контактов */
    seq: 10
  };

  /* ---------- встречи и заявки v4 ----------
     Живое состояние — FIX.S4.meet (модуль FIX.logic.meet для заявок/встреч и FIX.logic.intro для знакомств).
     Ниже — compat-помощники в старых форматах, которые читают экраны F/G/H/I/J. */
  function M4() { return FIX.MEET4 || null; }
  function S4S() { return FIX.S4 && FIX.S4.meet ? FIX.S4.meet : null; }
  function TT() { return FIX.logic && FIX.logic.time; }
  function absMeta(a) { var p = TT().parse(a); return { day: p.day, time: p.time }; }
  function overlapAbs(s1, e1, s2, e2) { return s1 < e2 && s2 < e1; }

  /* встреча/заявка meet.js → старый вид { id, day, start 'HH:MM', dur, status, who, place, table } для compat-кода */
  function entToOld(m) {
    var w = absMeta(m.start), other = '';
    (m.parties || []).forEach(function (x) { if (x !== 'me') { other = x; } });
    var st = m.state === 'scheduled' ? 'confirmed' : (m.state === 'held' ? 'held' : 'cancelled');
    return { id: m.id, kind: 'meet', who: { type: 'person', id: other }, day: w.day, start: w.time,
      dur: Math.max(15, Math.round((m.end - m.start) / 60)), status: st,
      place: M4() ? M4().placeOf(m) : '', space: '', table: m.tableNo != null ? m.tableNo : null,
      source: '', greeting: '', raw: m };
  }
  function reqToOld(r) {
    var w = r.windows && r.windows[0] ? absMeta(r.windows[0].start) : { day: (FIX.NOW && FIX.NOW.day) || '27.02', time: '12:00' };
    var place = '';
    if (w && r.windows && r.windows[0]) {
      var w0 = r.windows[0];
      place = w0.mode === 'table' ? (M4() ? M4().spaceName(w0.spaceId || '') : '') + (w0.tableNo != null ? ', стол ' + w0.tableNo : '') : 'по месту';
    }
    return { id: r.id, kind: 'meet', who: { type: 'person', id: r.from === 'me' ? r.to : r.from }, day: w.day, start: w.time,
      dur: 30, status: 'pending', place: place, space: '', table: null, source: M4() ? M4().srcText(r.source) : '', greeting: r.reason, raw: r };
  }
  /* живое состояние meet.js готово (в тестах модулей S4 может не быть — тогда compat-помощники пустые) */
  function meetReady() { return !!(M4() && S4S()); }
  /* ближайшая по времени живая сущность с человеком: подтверждённая/состоявшаяся встреча или открытая заявка */
  function liveWith(pid) {
    var m4 = M4(); if (!meetReady()) { return null; }
    var ms = m4.meetings().filter(function (x) { return x.other === pid && (x.state === 'scheduled' || x.state === 'held'); });
    if (ms.length) { return entToOld(ms[0].m); }
    var rs = m4.requests('in').concat(m4.requests('out')).filter(function (x) { return x.other === pid && (x.state === 'sent' || x.state === 'opened'); });
    if (rs.length) { return reqToOld(rs[0].r); }
    return null;
  }
  /* псевдо-встреча старого вида, занимающая окно day+label: встречи meet.js (scheduled/held) и открытые заявки со мной */
  function meet4At(day, label, dur) {
    var st = S4S(); if (!st || !TT()) { return null; }
    var s = TT().abs(day, label), e = s + (dur || 30), i, m, r, w;
    for (i = 0; i < st.meetings.length; i++) {
      m = st.meetings[i];
      if (m.state !== 'scheduled' && m.state !== 'held') { continue; }
      if (m.parties.indexOf('me') < 0) { continue; }
      if (overlapAbs(s, e, m.start, m.end)) { return entToOld(m); }
    }
    for (i = 0; i < st.requests.length; i++) {
      r = st.requests[i];
      if (r.state !== 'sent' && r.state !== 'opened') { continue; }
      if (r.from !== 'me' && r.to !== 'me') { continue; }
      for (var j = 0; j < (r.windows || []).length; j++) {
        w = r.windows[j];
        if (overlapAbs(s, e, w.start, w.end)) { return reqToOld(r); }
      }
    }
    return null;
  }

  /* число входящих заявок и знакомств, ждущих ответа (заявки на встречу + интро) */
  function inboxNew() {
    var m4 = M4();
    return meetReady() ? m4.inboxNew() + m4.introNew() : 0;
  }
  /* принято сегодня входящих заявок на знакомство (ответы «replied» в intro.box) */
  function inAccepted() {
    var m4 = M4();
    if (!meetReady()) { return 0; }
    return m4.introsIn().filter(function (x) { return x.state === 'replied'; }).length;
  }

  function overlap1(s1, d1, s2, d2) { return s1 < s2 + d2 && s2 < s1 + d1; }
  /* встречи, занимающие время (без отменённых), на день: старое хранилище + meet.js */
  function meetAt(day, label, dur) {
    var s = toMin(label);
    for (var i = 0; i < store.meets.length; i++) {
      var m = store.meets[i];
      if (m.day === day && m.status !== 'cancelled' && overlap1(s, dur || 30, toMin(m.start), m.dur || 30)) { return m; }
    }
    var m4 = meet4At(day, label, dur);
    return m4;
  }
  /* принятые и записанные пункты «Мой путь» (accepted, booked, done), кроме дел из пяти минут: окно, которое с ними пересекается, занято */
  var FIRM = { accepted: 1, booked: 1, done: 1 };
  function pathAt(day, label, dur) {
    var s = toMin(label), items = FIX.PATH_ITEMS || [];
    for (var i = 0; i < items.length; i++) {
      var it = items[i];
      if (!FIRM[it.status] || it.type === 'task' || it.day !== day || !it.time) { continue; }
      if (overlap1(s, dur || 30, toMin(it.time), it.dur || 30)) { return it; }
    }
    return null;
  }
  /* чем занято окно у владельца демо: { kind: 'meet', m } | { kind: 'path', it } | null */
  function busyAt(day, label, dur) {
    var m = meetAt(day, label, dur);
    if (m) { return { kind: 'meet', m: m }; }
    var it = pathAt(day, label, dur);
    return it ? { kind: 'path', it: it } : null;
  }
  /* прежний вид: занятость сегодняшних окон встречами по времени начала (для совместимости) */
  function meBusy() {
    var out = {}, day = (FIX.NOW && FIX.NOW.day) || '27.02';
    store.meets.forEach(function (m) {
      if (m.day === day && m.status !== 'cancelled') { out[m.start] = m; }
    });
    var st = S4S();
    if (st) {
      st.meetings.forEach(function (m) {
        if (m.state !== 'scheduled' && m.state !== 'held') { return; }
        var w = absMeta(m.start);
        if (w.day === day && m.parties.indexOf('me') >= 0) { out[w.time] = entToOld(m); }
      });
    }
    return out;
  }
  /* ожидающие исходящие заявки на встречу (meet.outbound_pending_max) — числом, как раньше */
  function pendingOut() {
    var m4 = M4();
    return meetReady() ? m4.pendingOut().count : 0;
  }
  /* статус моей заявки к человеку: встреча (sent/opened → pending, accepted, declined) или знакомство (sent/read → pending, replied → accepted, declined) */
  function reqStatus(pid) {
    var m4 = M4();
    if (!meetReady()) { return null; }
    var rs = m4.requestsOut().filter(function (x) { return x.other === pid; });
    if (rs.length) {
      var st = rs[0].r.state;
      if (st === 'sent' || st === 'opened') { return 'pending'; }
      if (st === 'accepted') { return 'accepted'; }
      if (st === 'expired') { return 'expired'; }
      if (st === 'declined') { return 'declined'; }
      return null;
    }
    var ins = m4.introsOut().filter(function (x) { return x.other === pid; });
    if (ins.length) {
      var st2 = ins[0].i.state;
      return (st2 === 'sent' || st2 === 'read') ? 'pending' : (st2 === 'replied' ? 'accepted' : 'declined');
    }
    return null;
  }
  /* Открывает ли человек поля уровня «Те, с кем у меня встреча» (FR-PROF-08): читает живое состояние сеанса.
     Возвращает строку-основание или null. Основания: исходные встречи (MET); подтверждённая или состоявшаяся встреча;
     принятая заявка на знакомство в любую сторону (ответ «replied» в intro). */
  function met(pid) {
    var i, m4;
    if (MET[pid]) { return MET[pid]; }
    m4 = M4();
    if (!meetReady()) { return null; }
    var ms = m4.meetings().filter(function (x) { return x.other === pid && (x.state === 'scheduled' || x.state === 'held'); });
    if (ms.length) {
      var x = ms[0];
      return (x.state === 'held' ? 'у вас состоялась встреча: ' : 'у вас подтверждена встреча: ') + M4().whenText(x.when.startAbs, x.when.endAbs);
    }
    var st = S4S();
    if (st) {
      for (i = 0; i < st.intros.length; i++) {
        var it = st.intros[i];
        if (it.state === 'replied' && ((it.from === 'me' && it.to === pid) || (it.from === pid && it.to === 'me'))) {
          return 'вы обменялись ответами на знакомство';
        }
      }
    }
    return null;
  }
  function meetWith(pid) { return met(pid); }

  /* может ли владелец демо (участник, не экспонент и не спикер) видеть поле человека, и почему */
  function fieldAccess(pid, fieldId) {
    var e = extOf(pid), lvl = e.vis[fieldId] || 'all';
    if (fieldId === 'scale') { var c = companyOf(pid); lvl = c && c.scaleOpen ? 'all' : 'only_me'; }
    if (lvl === 'all') { return { level: lvl, visible: true, because: 'поле открыто для всех участников' }; }
    if (lvl === 'meeting') {
      var mt = met(pid);
      return mt ? { level: lvl, visible: true, because: mt }
                : { level: lvl, visible: false, because: 'откроется после встречи' };
    }
    if (lvl === 'partners') { return { level: lvl, visible: false, because: 'доступно экспонентам и спикерам по согласию' }; }
    return { level: lvl, visible: false, because: 'видно только владельцу' };
  }
  /* «Ищу» человека показывается только если он сам открыл поле (по D-47); возвращает название первой пары */
  function goalOf(pid) {
    var e = extOf(pid), s = (e.seek || [])[0];
    if (!s || !fieldAccess(pid, 'seek').visible) { return null; }
    var pair = (FIX.DICT.SEEK || []).filter(function (x) { return x.id === s; })[0];
    return pair ? pair.seek : s;
  }

  /* у человека вообще есть окна для встреч на ближайшие дни (иначе встреча невозможна, экран G11).
     В новой модели окна считает suggest meet.js: занятость встреч и пунктов «Мой путь» и переходы уже внутри. */
  function hasAvail(pid) { return slots(pid).length > 0; }
  /* окна, которые система предлагает для встречи со мной → человек (suggest meet.js, до трёх).
     Compat-вид: { day, label 'HH:MM', end, table, space, mode, spaceId, tableNo, startAbs, endAbs, wi }. */
  function slots(pid) {
    var m4 = M4();
    if (!m4 || !pid || pid === 'me') { return []; }
    var s;
    try { s = m4.suggest(pid); } catch (e) { return []; }
    if (!s || !s.windows || !s.windows.length) { return []; }
    return s.windows.map(function (w) {
      var a = absMeta(w.start), b = w.end != null ? absMeta(w.end) : null;
      return { day: a.day, label: a.time, end: b ? b.time : '', wi: 0,
        table: w.tableNo != null ? w.tableNo : null,
        space: w.mode === 'table' ? m4.spaceName(w.spaceId || '') : 'по месту',
        mode: w.mode || 'table', spaceId: w.spaceId || null, tableNo: w.tableNo != null ? w.tableNo : null,
        startAbs: w.start, endAbs: w.end };
    });
  }
  /* прежний вид: свободные окна сегодня (подписи) */
  function freeWindows(pid) {
    var td = (FIX.NOW && FIX.NOW.day) || '27.02';
    return slots(pid).filter(function (s) { return s.day === td; }).map(function (s) { return s.label; });
  }
  /* предложение системы: первое свободное окно (предпочтительно за столом) — compat-вид { day, label, table, space, end } */
  function suggest(pid) {
    var sl = slots(pid);
    if (!sl.length) { return null; }
    return sl.filter(function (s) { return s.table != null; })[0] || sl[0];
  }
  /* все предложения по человеку для G3/F2: до трёх вариантов окно + место */
  function suggestions(pid, limit) { return slots(pid).slice(0, limit || 3); }
  /* почему сегодня нет предложения: ближайшее свободное окно — не сегодня */
  function todayNote(pid) {
    var sl = slots(pid), td = (FIX.NOW && FIX.NOW.day) || '27.02';
    if (!sl.length || sl[0].day === td) { return ''; }
    return 'Сегодня общих окон нет: ближайшее — ' + dayWord(sl[0].day) + ', ' + sl[0].label + '.';
  }

  /* ---------- поиск и фильтры вкладки «Участники» (FR-SRCH-03) ---------- */

  function searchParts(p) {
    var c = companyOf(p.id), e = extOf(p.id), parts = [];
    parts.push({ kind: 'name', text: p.name });
    parts.push({ kind: 'role', text: p.role });
    if (c) {
      parts.push({ kind: 'company', text: c.name });
      parts.push({ kind: 'industry', text: c.sphere ? FIX.dict.name('SPHERES', c.sphere) : '' });
      if (c.sub) { parts.push({ kind: 'industry', text: FIX.dict.name('SPHERES', c.sub) }); }
      parts.push({ kind: 'companyDesc', text: c.desc });
    }
    productsOf(p.id).forEach(function (pr) {
      parts.push({ kind: pr.kind === 'услуга' ? 'service' : 'product', text: pr.name, extra: pr.short });
    });
    if (fieldAccess(p.id, 'hobbies').visible) { parts.push({ kind: 'hobby', text: (e.hobbies || []).map(function (h) { return FIX.dict.name('HOBBIES', h); }).concat(e.hobbiesCustom || []).join(', ') }); }
    if (fieldAccess(p.id, 'sports').visible) { parts.push({ kind: 'sport', text: (e.sports || []).map(function (h) { return FIX.dict.name('HOBBIES', h); }).concat(e.sportsCustom || []).join(', ') }); }
    if (fieldAccess(p.id, 'givePhrase').visible) { parts.push({ kind: 'usefulness', text: e.givePhrase }); }
    return parts;
  }
  /* возвращает null (не найдено) или список звеньев, по которым нашлось */
  function matchQuery(p, q) {
    var tokens = norm(q).split(/\s+/).filter(Boolean);
    if (!tokens.length) { return []; }
    var parts = searchParts(p), hits = [];
    for (var i = 0; i < tokens.length; i++) {
      var found = null;
      for (var j = 0; j < parts.length && !found; j++) {
        if (norm(parts[j].text + ' ' + (parts[j].extra || '')).indexOf(tokens[i]) >= 0) { found = parts[j]; }
      }
      if (!found) { return null; }
      if (!hits.some(function (h) { return h.kind === found.kind && h.text === found.text; })) { hits.push({ kind: found.kind, text: found.text }); }
    }
    return hits;
  }
  var HIT_LABEL = { name: '', role: 'нашлось по должности', company: 'нашлось по компании', industry: 'нашлось по сфере',
    companyDesc: 'нашлось по описанию компании', product: 'нашлось по продукту', service: 'нашлось по услуге',
    hobby: 'нашлось по хобби', sport: 'нашлось по спорту', usefulness: 'нашлось по полю «Могу дать»' };
  function hitLabel(h) {
    var l = HIT_LABEL[h.kind];
    if (!l) { return ''; }
    return (h.kind === 'product' || h.kind === 'service') ? l + ' «' + h.text + '»' : l;
  }

  function people() { return FIX.PEOPLE; }
  function industryOf(p) { var c = companyOf(p.id); return c && c.sphere ? FIX.dict.name('SPHERES', c.sphere) : ''; }
  /* названия сферы и подотрасли компании — для фильтров и чипов умной строки (оба уровня FIX.DICT.SPHERES) */
  function indNames(p) {
    var c = companyOf(p.id), out = [];
    if (c && c.sphere) { out.push(FIX.dict.name('SPHERES', c.sphere)); }
    if (c && c.sub) { out.push(FIX.dict.name('SPHERES', c.sub)); }
    return out;
  }

  function filterPeople(opt) {
    opt = opt || {};
    var out = [];
    people().forEach(function (p) {
      if (opt.tariff && p.tariff !== opt.tariff) { return; }
      if (opt.industry && indNames(p).indexOf(opt.industry) < 0) { return; }
      if (opt.goal && goalOf(p.id) !== opt.goal) { return; }
      var hits = [];
      if (opt.q && opt.q.trim()) {
        hits = matchQuery(p, opt.q);
        if (hits === null) { return; }
      }
      out.push({ p: p, hits: hits });
    });
    return out;
  }

  /* ---------- умная строка (FR-SRCH-04, FR-SRCH-05) ---------- */

  var INDUSTRY_WORDS = [
    [/стро[йи]к|строител|недвижим|девелоп|застройщ/, 'Строительство и недвижимость'],
    [/логист|склад|перевоз|транспорт|грузоперевоз/, 'Транспорт и логистика'],
    [/агро|сельск|ферм|аграр|урожа/, 'Сельское хозяйство'],
    [/производств|завод|фабрик/, 'Производство'],
    [/розниц|торгов|магазин|e-?commerce|маркетплейс/, 'Торговля и e-commerce'],
    [/разработ|софт|digital|программ|медиа|связь/, 'IT, связь и медиа'],
    [/медицин|клиник|здравоохран|стоматолог/, 'Здравоохранение и социальные услуги'],
    [/образован|школ|обучен|детск|edtech/, 'Образование и сообщества'],
    [/кафе|ресторан|общепит|кейтеринг/, 'Рестораны и HoReCa'],
    [/гостин|отел|туризм|базы отдыха|глэмпинг/, 'Гостиничный бизнес и туризм'],
    [/спорт|развлечен|фитнес|кино|шоу|игры|клубы по интересам/, 'Индустрия развлечений, культура и спорт'],
    [/консалт|юрист|подбор персонал|рекрут|пиар|pr\b|аутсорсинг/, 'Профессиональные услуги (B2B)'],
    [/финанс|страхов|банк|инвест|лизинг|факторинг|венчур/, 'Финансы и страхование'],
    [/энерг|нефт|газ|электро|добыч|металлург|эколог/, 'Энергетика, экология и добыча'],
    [/наук|исследован|биотех|космос|робототех/, 'Наука и исследования'],
    [/госзаказ|оборон|государствен|инфраструктурн/, 'Государственный сектор и оборонный заказ']
  ];
  /* Масштаб в умной строке сравнивается по диапазонам FIX.DICT.SCALE (шесть диапазонов s1…s6, от меньшего к большему).
     Границы в миллионах: [0, 60, 200, 500, 800, 2000, ∞]; диапазон i покрывает [B[i], B[i+1]).
     «до 60 млн» даёт только первый диапазон, «60–200 млн» только второй, «от 200 млн» и выше — с третьего, «миллиард плюс» — предпоследний и выше. */
  var SCALE_IDS = FIX.DICT.SCALE.map(function (s) { return s.id; });
  var SCALE_NAMES = FIX.DICT.SCALE.map(function (s) { return s.name; });
  var REV_B = [0, 60, 200, 500, 800, 2000, Infinity];
  var WORD_NUM = { 'шестьдесят': 60, 'двести': 200, 'пятьсот': 500, 'восемьсот': 800, 'два': 2 };
  var RE_N = '(\\d+(?:[.,]\\d+)?|шестьдесят|двести|пятьсот|восемьсот|два)', RE_U = '(млн|миллион\\w*|млрд|миллиард\\w*)';
  var RE_N2 = '(\\d+(?:[.,]\\d+)?|шестьдесят|двести|пятьсот|восемьсот|два|миллиард\\w*)';
  var RE_RANGE = new RegExp('(?:от\\s+)?' + RE_N + '\\s*' + RE_U + '?\\s*(?:-|–|—|до)\\s*' + RE_N2 + '\\s*' + RE_U + '?');
  var RE_ONE = new RegExp(RE_N + '\\s*' + RE_U + '|(?:^|[^а-я])(миллиард\\w*|млрд)');
  function revVal(n, unit, dflt) {
    if (/^миллиард/.test(n)) { return 1000; }
    var v = WORD_NUM[n] != null ? WORD_NUM[n] : parseFloat(String(n).replace(',', '.'));
    var u = unit || dflt || 'млн';
    return /^(млрд|миллиард)/.test(u) ? v * 1000 : v;
  }
  function revFirst(v) { for (var i = 0; i < 6; i++) { if (REV_B[i + 1] > v) { return i; } } return 5; }      /* первый диапазон, который заканчивается выше v */
  function revLast(v) { for (var i = 5; i >= 0; i--) { if (REV_B[i] < v) { return i; } } return 0; }          /* последний диапазон, который начинается ниже v */
  function revB(v) { return v >= 1000 ? (v / 1000) + ' млрд' : v + ' млн'; }
  function revLabel(lo, hi) {
    if (lo === 0 && hi === 5) { return 'любой масштаб'; }
    if (lo === hi) { return SCALE_NAMES[lo]; }
    if (lo === 0) { return 'до ' + revB(REV_B[hi + 1]); }
    if (hi === 5) { return 'от ' + revB(REV_B[lo]); }
    var a = REV_B[lo], b = REV_B[hi + 1];
    return (b >= 1000 && a < 1000 ? revB(a) : String(a)) + '–' + revB(b);
  }
  /* возвращает { lo, hi } (индексы диапазонов справочника) или null, если оборот во фразе не назван */
  function parseRevenue(s) {
    var m = RE_RANGE.exec(s), lo, hi;
    if (m && (m[2] || m[4] || /^миллиард/.test(m[3]))) {
      var u2 = m[4] || m[2], a = revVal(m[1], m[2], u2), b = revVal(m[3], m[4], u2);
      if (a > b) { var t = a; a = b; b = t; }
      lo = revFirst(a); hi = revLast(b);
      return { lo: lo, hi: Math.max(lo, hi) };
    }
    m = RE_ONE.exec(s);
    if (!m) { return null; }
    var v = m[3] ? 1000 : revVal(m[1], m[2]), at = m.index, before = s.slice(Math.max(0, at - 16), at), after = s.slice(at + m[0].length, at + m[0].length + 14);
    if (/(?:^|[^а-я])(до|менее|меньше|не более|не выше|не больше)\s*$/.test(before)) { hi = revLast(v); return { lo: 0, hi: hi }; }
    if (/(?:^|[^а-я])(от|более|больше|свыше|выше|не менее|минимум)\s*$/.test(before) || /^\s*(плюс|\+|и более|и больше|и выше)/.test(after)) { lo = revFirst(v); return { lo: lo, hi: 5 }; }
    lo = revFirst(v);                                                                       /* без уточнения: диапазон, в который попадает сумма */
    for (var i = 5; i >= 0; i--) { if (REV_B[i] <= v) { lo = i; break; } }
    return { lo: lo, hi: lo };
  }
  var SEEK_NAME = {};
  (FIX.DICT.SEEK || []).forEach(function (x) { SEEK_NAME[x.id] = x.seek; });
  var GOAL_WORDS = [
    [/ищут партн|ищу партн|ищет партн|ищем партн/, SEEK_NAME.partners || 'partners'],
    [/инвестор|ищут инвест|инвестиру/, SEEK_NAME.capital || 'capital'],
    [/покупател|закупщик|закупк/, SEEK_NAME.suppliers || 'suppliers'],
    [/продают|продаю/, SEEK_NAME.clients || 'clients'],
    [/ментор/, SEEK_NAME.mentor || 'mentor']
  ];
  var INTL = /междунар|экспорт|зарубеж|за границ|внешн[а-я]+ рын|китай|казахстан/;

  /* примеры запросов обычной фразой (прозрачные подсказки в строке; решение заказчика, A-23) */
  var ASK_EXAMPLES = ['подборка предпринимателей стройки', 'оборот миллиард плюс', 'выходят на международный рынок'];

  /* подотрасль сферы, которую называет запрос (например «маркетплейс» → «Маркетплейсы и e-commerce»),
     или null: совпадение по словам названия с префиксным стемом (длина токена от 5) */
  function subMatch(sphereName, s) {
    var sp = (FIX.DICT.SPHERES || []).filter(function (x) { return x.name === sphereName; })[0];
    if (!sp || !sp.subs) { return null; }
    var toks = s.split(/[^а-яa-z0-9]+/).filter(function (w) { return w.length >= 5; });
    for (var i = 0; i < sp.subs.length; i++) {
      var words = norm(sp.subs[i].name).split(/[^а-яa-z0-9]+/).filter(function (w) { return w.length >= 4 && w !== 'и'; });
      for (var j = 0; j < words.length; j++) {
        for (var k = 0; k < toks.length; k++) {
          if (words[j].indexOf(toks[k]) === 0 || toks[k].indexOf(words[j]) === 0) { return sp.subs[i]; }
        }
      }
    }
    return null;
  }

  function parseAsk(phrase) {
    var s = norm(phrase).trim(), chips = [], i;
    if (!s) { return { chips: [], phrase: '' }; }
    for (i = 0; i < INDUSTRY_WORDS.length; i++) {
      if (INDUSTRY_WORDS[i][0].test(s)) {
        var sph = INDUSTRY_WORDS[i][1], sub = subMatch(sph, s);
        chips.push(sub
          ? { id: 'ind', kind: 'отрасль', value: sub.name, label: 'подотрасль: ' + sph + ' · ' + sub.name }
          : { id: 'ind', kind: 'отрасль', value: sph, label: 'сфера: ' + sph });
        break;
      }
    }
    var rv = parseRevenue(s);
    if (rv) {
      var rl = revLabel(rv.lo, rv.hi);
      chips.push({ id: 'rev', kind: 'оборот', value: rl, lo: rv.lo, hi: rv.hi, label: 'масштаб: ' + rl + ', у открывших' });
    }
    if (INTL.test(s)) { chips.push({ id: 'intl', kind: 'тема', value: 'международный рынок', label: 'тема: международный рынок' }); }
    for (i = 0; i < GOAL_WORDS.length; i++) {
      if (GOAL_WORDS[i][0].test(s)) { chips.push({ id: 'goal', kind: 'цель', value: GOAL_WORDS[i][1], label: 'ищет: ' + GOAL_WORDS[i][1] + ', у открывших' }); break; }
    }
    if (!chips.length) {
      var words = s.replace(/[^а-яa-z0-9\s-]/g, ' ').split(/\s+/).filter(function (w) { return w.length >= 4; });
      if (words.length) { chips.push({ id: 'words', kind: 'слова', value: words.join(' '), label: 'слова: ' + words.join(' ') }); }
    }
    return { chips: chips, phrase: phrase };
  }

  var REV_ORDER = SCALE_NAMES;
  function intlText(p) {
    var c = companyOf(p.id), e = extOf(p.id), t = [];
    if (c) { t.push(c.desc); }
    productsOf(p.id).forEach(function (pr) { t.push(pr.name + ' ' + pr.short); });
    if (fieldAccess(p.id, 'givePhrase').visible) { t.push(e.givePhrase); }
    return norm(t.join(' '));
  }

  /* chips — оставшиеся (не снятые) чипы. Возвращает { exact: [{p, how}], more: [{p, how}], notes: [] }.
     Оборот: отбор только по людям, открывшим его всем участникам; значения оборота в результатах и причинах не показываются. */
  function runAsk(chips) {
    var exact = [], more = [], notes = [], active = chips || [];
    var hasRev = active.some(function (c) { return c.id === 'rev'; }), hasGoal = active.some(function (c) { return c.id === 'goal'; });
    var onlyWords = active.length > 0 && active.every(function (c) { return c.id === 'words'; });
    people().forEach(function (p) {
      var c = companyOf(p.id), how = [], ok = true;
      active.forEach(function (ch) {
        if (!ok) { return; }
        if (ch.id === 'ind') {
          /* чип «сфера» хранит название сферы или подотрасли из FIX.DICT.SPHERES; у компании сравниваем оба уровня */
          if (indNames(p).indexOf(ch.value) >= 0) { how.push('сфера совпала'); } else { ok = false; }
        } else if (ch.id === 'rev') {
          var ri = c ? SCALE_IDS.indexOf(c.scale) : -1;
          if (c && c.scaleOpen && ri >= ch.lo && ri <= ch.hi) { how.push('масштаб открыт владельцем'); } else { ok = false; }
        } else if (ch.id === 'intl') {
          if (INTL.test(intlText(p))) { how.push('выход на международный рынок'); } else { ok = false; }
        } else if (ch.id === 'goal') {
          if (goalOf(p.id) === ch.value) { how.push('поле «Ищу» открыто владельцем: ' + ch.value); } else { ok = false; }
        } else if (ch.id === 'words') {
          var h = matchQuery(p, ch.value);
          if (h && h.length) { how.push(hitLabel(h[0]) || 'нашлось по имени'); } else { ok = false; }
        }
      });
      if (ok && active.length) { exact.push({ p: p, how: how }); }
    });
    if (hasRev || hasGoal) {
      notes.push((hasRev && hasGoal ? 'Масштаб и «Ищу» учитываются' : hasRev ? 'Масштаб учитывается' : '«Ищу» учитывается') +
        ' только у тех, кто открыл ' + (hasRev && hasGoal ? 'их' : hasRev ? 'его' : 'её') + ' всем участникам. У остальных значение не показывается и в отбор не входит.');
    }
    exact = exact.slice(0, 8);
    /* добор до пяти («рядом по смыслу»): смежные признаки; порядок по полезности для владельца демо. Тех, у кого открытое значение
       оборота или цели противоречит условию, не берём; закрытый оборот лишь исключает явное противоречие и нигде не показывается. */
    var ids = exact.map(function (r) { return r.p.id; });
    if (exact.length < 5 && active.length && !onlyWords) {
      var order = hasRev ? ['p24', 'p01', 'p14', 'p12', 'p05', 'p08'] : ['p12', 'p14', 'p05', 'p08', 'p01', 'p20', 'p23', 'p18'];
      var activeInd = active.filter(function (c) { return c.id === 'ind'; })[0];
      var rc = active.filter(function (c) { return c.id === 'rev'; })[0];
      var pool = order;
      if (rc) {
        pool = people().map(function (x) { return x.id; }).filter(function (id) {
          var cc = companyOf(id), ri = cc ? SCALE_IDS.indexOf(cc.scale) : -1;
          return cc && !cc.scaleOpen && ri >= rc.lo - 1 && ri <= rc.hi + 1;
        });
        pool.sort(function (x, y) {
          var dx = Math.abs(SCALE_IDS.indexOf(companyOf(x).scale) - (rc.lo + rc.hi) / 2), dy = Math.abs(SCALE_IDS.indexOf(companyOf(y).scale) - (rc.lo + rc.hi) / 2);
          return dx - dy || (order.indexOf(x) < 0 ? 99 : order.indexOf(x)) - (order.indexOf(y) < 0 ? 99 : order.indexOf(y));
        });
      }
      pool.forEach(function (pid) {
        if (ids.indexOf(pid) >= 0 || exact.length + more.length >= 5) { return; }
        var pp = person(pid);
        if (!pp) { return; }
        if (activeInd && indNames(pp).indexOf(activeInd.value) >= 0) { return; }
        if (hasGoal && goalOf(pid)) { return; }
        more.push({ p: pp, how: [] });
      });
    }
    return { exact: exact, more: more, notes: notes };
  }

  /* ---------- заявка на знакомство: единый путь для F3 и для других разделов (H9, H10 и т. д.) ----------
     С W4 состояние — intro-модуль внутри FIX.S4.meet (sent → read → replied | declined). */
  var INTRO_WHY = {
    duplicate: 'Заявка на знакомство уже отправлена.', declined: 'Раньше заявку отклонили.',
    limit: 'Лимит заявок исчерпан.', cooldown: 'Слишком скоро после прошлого ответа.',
    text: 'Причина: от 10 до 280 знаков.', not_found: 'Человек не найден.', forbidden: 'Действие недоступно.',
    invalid_state: 'Заявка уже закрыта.', no_channel: 'Сначала примите заявку на знакомство.'
  };
  function introReason(r) {
    var c = (r && (r.code || r.error)) || '';
    return INTRO_WHY[c] || 'Не удалось отправить заявку.';
  }
  /* текст причины отказа или пустая строка: заявку этому человеку можно отправить */
  function introBlock(pid) {
    if (!person(pid)) { return 'Человек не найден.'; }
    var m4 = M4();
    if (!meetReady()) { return ''; }
    var outs = m4.introsOut().filter(function (x) { return x.other === pid; });
    for (var i = 0; i < outs.length; i++) {
      var st = outs[i].i.state;
      if (st === 'sent' || st === 'read') { return 'Заявка на знакомство уже отправлена. Дождитесь ответа.'; }
      if (st === 'replied') { return 'На заявку уже ответили: продолжите в разделе «Заявки».'; }
      if (st === 'declined') { return 'Человек отклонил заявку на знакомство.'; }
    }
    var chk = m4.checkIntro(pid);
    if (chk && chk.ok === false) { return introReason(chk); }
    return '';
  }
  /* sendIntro(pid, reason, source): создаёт заявку на знакомство через FIX.logic.intro (контекст 'card').
     source оставлен в сигнатуре для вызовов H9/H10, в модели intro источник — context.kind. */
  function sendIntro(pid, reason, source) {
    var b = introBlock(pid), t = String(reason == null ? '' : reason).trim();
    if (b) { return { ok: false, reason: b, code: 'dup', id: null }; }
    if (t.length < 10) { return { ok: false, reason: 'Напишите причину не короче 10 знаков.', code: 'short', id: null }; }
    var m4 = M4();
    if (!meetReady()) { return { ok: false, reason: 'Знакомства пока недоступны.', code: 'error', id: null }; }
    var r = m4.sendIntro({ to: pid, reason: t.slice(0, 280), context: { kind: 'card' } });
    if (r && r.ok) { return { ok: true, reason: '', code: '', id: r.intro ? r.intro.id : null }; }
    return { ok: false, reason: introReason(r), code: (r && (r.code || r.error)) || 'error', id: null };
  }

  /* ================= публикация ================= */

  Object.assign(window.FIX, {
    PPL: {
      store: store, EXT: EXT, MET: MET,
      WIN: WIN, NET: NET, SPACES: SPACES, MEETS: MEETS, AGREEMENTS: AGREEMENTS,
      COFFEE_POINTS: COFFEE_POINTS, COFFEE_PICKS: COFFEE_PICKS, CONTACTS: CONTACTS, CONTACT_TAGS: CONTACT_TAGS,
      ASK_EXAMPLES: ASK_EXAMPLES, REV_ORDER: REV_ORDER,
      norm: norm, toMin: toMin, fmt: fmt, endOf: endOf, winIdx: winIdx,
      ext: extOf, company: companyOf, products: productsOf, industryOf: industryOf,
      inboxNew: inboxNew, inAccepted: inAccepted,
      meBusy: meBusy, pendingOut: pendingOut, reqStatus: reqStatus, meetWith: meetWith, met: met, fieldAccess: fieldAccess, goalOf: goalOf,
      freeWindows: freeWindows, slots: slots, hasAvail: hasAvail, suggest: suggest, suggestions: suggestions, todayNote: todayNote, netFree: netFree,
      DAYS: DAYS, dayWord: dayWord, dayLong: dayLong, dayDate: dayDate, dayTime: dayTime, busyAt: busyAt, meetAt: meetAt, pathAt: pathAt,
      introBlock: introBlock, sendIntro: sendIntro, liveWith: liveWith,
      matchQuery: matchQuery, hitLabel: hitLabel, filterPeople: filterPeople,
      parseAsk: parseAsk, runAsk: runAsk,
      space: function (id) { for (var i = 0; i < SPACES.length; i++) { if (SPACES[i].id === id) { return SPACES[i]; } } return null; },
      meet: function (id) {
        for (var i = 0; i < store.meets.length; i++) { if (store.meets[i].id === id) { return store.meets[i]; } }
        var m4 = M4();
        if (meetReady()) {
          var mv = m4.meetings().filter(function (x) { return x.id === id; })[0];
          if (mv) { return entToOld(mv.m); }
          var rv = m4.requestsIn().concat(m4.requestsOut()).filter(function (x) { return x.id === id; })[0];
          if (rv) { return reqToOld(rv.r); }
        }
        return null;
      }
    }
  });
})();
