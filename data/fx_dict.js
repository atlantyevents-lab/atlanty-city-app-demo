/* Словари v4 (TZ_05, раздел 6): задачи и большие цели, сферы и подотрасли, масштаб, «Ищу»/«Могу дать»,
   хобби, метки, части суток, зоны КипяТОЛК и таблицы миграции. Создаёт FIX.DICT (данные) и FIX.dict (помощники).
   Подключается первым из data-файлов (раньше fixtures.js: тот читает FIX.DICT при сборке).
   Все названия и составы — из tz/TZ_05_REWORK_V4.md 6.1–6.7; идентификаторы ASCII, в интерфейсе только русские названия. */
(function () {
  'use strict';
  window.FIX = window.FIX || {};
  var FIX = window.FIX;

  /* ---------- 6.1 Задачи и большие цели ---------- */

  var GOALS = [
    { id: 'growth', name: 'Рост и рынки' },
    { id: 'capital', name: 'Деньги и капитал' },
    { id: 'team_tech', name: 'Команда и технологии' },
    { id: 'circle', name: 'Окружение' },
    { id: 'owner', name: 'Собственник' },
    { id: 'life', name: 'Семья и жизнь' }
  ];

  /* templates — два шаблона задачи на 30–90 дней (36 шт.): глагол в инфинитиве, до 90 знаков, без цифр результата */
  var TASKS = [
    { id: 'sales', goal: 'growth', name: 'Вырастить продажи', short: 'Продажи',
      panelTag: 'задача #рост_продаж', oldDomain: 'G1', hint: 'Больше заявок и выручки от текущих клиентов',
      templates: [
        'Выстроить воронку продаж и найти точки, где теряются заявки',
        'Найти каналы, которые дают больше входящих обращений' ] },
    { id: 'new_markets', goal: 'growth', name: 'Выйти на новые рынки', short: 'Новые рынки',
      panelTag: 'задача #новые_рынки', oldDomain: 'G2', hint: 'Новые регионы, каналы или сегменты клиентов',
      templates: [
        'Выбрать новый регион или канал и собрать план выхода',
        'Найти партнёров, которые уже работают на нужном рынке' ] },
    { id: 'scale', goal: 'growth', name: 'Масштабировать бизнес', short: 'Масштаб',
      panelTag: 'задача #масштабировать', oldDomain: 'G2', hint: 'Рост без потери управляемости',
      templates: [
        'Разобрать, что мешает росту: процессы, люди или деньги',
        'Собрать план масштабирования на год с контрольными точками' ] },
    { id: 'launch', goal: 'growth', name: 'Запустить новое', short: 'Запуск',
      panelTag: 'задача #запустить_новое', oldDomain: 'G2', hint: 'Новый продукт, услуга или направление',
      templates: [
        'Проверить идею нового продукта на первых клиентах',
        'Собрать команду и ресурсы для запуска нового направления' ] },
    { id: 'outlook_2027', goal: 'growth', name: 'Понять, что ждёт в 2027', short: 'Тренды 2027',
      panelTag: 'задача #понять_2027', oldDomain: 'G2', hint: 'Тренды и сценарии рынка на следующий год',
      templates: [
        'Разобрать тренды отрасли и выбрать, что взять в работу',
        'Построить сценарии развития рынка на 2027 год' ] },
    { id: 'cut_costs', goal: 'capital', name: 'Сократить расходы', short: 'Расходы',
      panelTag: 'задача #сократить_расходы', oldDomain: 'G1', hint: 'Меньше тратить без потери качества',
      templates: [
        'Найти статьи расходов, которые можно сократить без потерь',
        'Сравнить условия поставщиков и пересмотреть договоры' ] },
    { id: 'raise_money', goal: 'capital', name: 'Привлечь деньги', short: 'Деньги',
      panelTag: 'задача #привлечь_деньги', oldDomain: 'G4', hint: 'Кредит, лизинг, факторинг или инвестиции',
      templates: [
        'Подготовить финансовую модель и список источников финансирования',
        'Выйти на инвесторов или банки с готовым пакетом документов' ] },
    { id: 'exit_deal', goal: 'capital', name: 'Продать бизнес или войти в сделку', short: 'Сделка',
      panelTag: null, oldDomain: 'G4', hint: 'Продажа доли, бизнеса целиком или покупка',
      templates: [
        'Оценить бизнес и подготовить его к продаже или сделке',
        'Найти покупателя или партнёра по сделке и подготовить переговоры' ] },
    { id: 'hire_team', goal: 'team_tech', name: 'Собрать команду', short: 'Команда',
      panelTag: 'задача #собрать_команду', oldDomain: 'G3', hint: 'Найм, удержание и роли в команде',
      templates: [
        'Закрыть ключевые вакансии и собрать план найма',
        'Настроить онбординг и удержание новых сотрудников' ] },
    { id: 'manage', goal: 'team_tech', name: 'Управлять и принимать решения', short: 'Управление',
      panelTag: 'задача #управлять_и_решать', oldDomain: 'G3', hint: 'Процессы, приоритеты и решения собственника',
      templates: [
        'Внедрить ритм управления: цели, встречи, контрольные точки',
        'Разобрать управленческие решения, которые откладываются' ] },
    { id: 'ai', goal: 'team_tech', name: 'Внедрить ИИ', short: 'ИИ',
      panelTag: null, oldDomain: 'G3', hint: 'Где ИИ реально сэкономит время и деньги',
      templates: [
        'Найти процессы, где ИИ даст быстрый эффект, и проверить на пилоте',
        'Собрать план внедрения ИИ в одну функцию компании' ] },
    { id: 'partners', goal: 'circle', name: 'Найти партнёров, клиентов и связи', short: 'Партнёры',
      panelTag: 'задача #найти_партнёров', oldDomain: 'G6', hint: 'Новый круг людей и организаций',
      templates: [
        'Составить список тех, с кем нужно познакомиться, и план подхода',
        'Выстроить партнёрства, которые приведут клиентов и ресурсы' ] },
    { id: 'strategy', goal: 'owner', name: 'Выстроить личную стратегию', short: 'Стратегия',
      panelTag: 'задача #личная_стратегия', oldDomain: 'G5', hint: 'Приоритеты, роли и направление собственника',
      templates: [
        'Собрать личную стратегию на год: приоритеты и роли',
        'Разобрать, куда уходит время собственника, и что делегировать' ] },
    { id: 'income', goal: 'owner', name: 'Вырастить личный доход', short: 'Личный доход',
      panelTag: 'задача #рост_личного_дохода', oldDomain: 'G5', hint: 'Доход собственника и его источники',
      templates: [
        'Разобрать источники личного дохода и точки роста',
        'Спланировать дивиденды и личные финансы на год' ] },
    { id: 'energy', goal: 'owner', name: 'Вернуть энергию и здоровье', short: 'Энергия',
      panelTag: 'задача #энергия_и_здоровье', oldDomain: 'G7', hint: 'Ресурс, сон, нагрузка и восстановление',
      templates: [
        'Настроить режим сна, нагрузки и восстановления',
        'Найти практики и людей, которые помогают сохранять ресурс' ] },
    { id: 'relations', goal: 'life', name: 'Наладить отношения', short: 'Отношения',
      panelTag: 'задача #отношения', oldDomain: 'G8', hint: 'Семья, близкие и круг общения',
      templates: [
        'Выделить время на семью и близких и собрать совместный план',
        'Найти форматы общения, которые подходят всей семье' ] },
    { id: 'kids', goal: 'life', name: 'Дети и преемники', short: 'Дети',
      panelTag: 'задача #дети_и_преемники', oldDomain: 'G8', hint: 'Дети, наследство и передача дела',
      templates: [
        'Подготовить детей или преемников к роли в бизнесе',
        'Разобрать наследство и семейные договорённости о деле' ] },
    { id: 'leisure', goal: 'life', name: 'Отдых и впечатления', short: 'Отдых',
      panelTag: null, oldDomain: 'G8', hint: 'Время для себя, семьи и впечатлений',
      templates: [
        'Запланировать отдых и впечатления на ближайшие месяцы',
        'Собрать семейные форматы и поездки, которые заряжают' ] }
  ];

  /* ---------- 6.3 Отрасли: 17 сфер с подотраслью ---------- */

  function sphere(id, name, subs) {
    return { id: id, name: name, subs: subs.map(function (s) { return { id: id + '.' + s[0], name: s[1] }; }) };
  }

  var SPHERES = [
    sphere('sp_proizvodstvo', 'Производство', [
      ['pishchevaya', 'Пищевая и напитки'], ['lyogkaya', 'Лёгкая промышленность и одежда'],
      ['mashinostroenie', 'Машиностроение и оборудование'], ['himiy', 'Химия, пластик, упаковка'],
      ['mebel', 'Мебель и стройматериалы'], ['elektronika', 'Электроника и приборы'] ]),
    sphere('sp_torgovlya', 'Торговля и e-commerce', [
      ['roznitsa', 'Розница'], ['marketpleysy', 'Маркетплейсы и e-commerce'],
      ['opt', 'Опт и дистрибуция'], ['franshizing', 'Франчайзинг'] ]),
    sphere('sp_stroitelstvo', 'Строительство и недвижимость', [
      ['development', 'Девелопмент жилья'], ['kommercheskaya', 'Коммерческая недвижимость'],
      ['podryad', 'Строительство и подряд'], ['materialy', 'Отделочные материалы и инженерия'],
      ['ekspluataciya', 'Управление и эксплуатация'], ['proektirovanie', 'Проектирование и архитектура'] ]),
    sphere('sp_finansy', 'Финансы и страхование', [
      ['banki', 'Банки и кредитование'], ['investicii', 'Инвестиции и управление капиталом'],
      ['venture', 'Венчур и стартапы'], ['strahovanie', 'Страхование'],
      ['lizing', 'Лизинг и факторинг'], ['fintech', 'Финтех и платежи'] ]),
    sphere('sp_it', 'IT, связь и медиа', [
      ['razrabotka', 'Разработка ПО и SaaS'], ['ii_dannye', 'ИИ и данные'],
      ['telekom', 'Телеком и связь'], ['media', 'Медиа и реклама'], ['kiberbez', 'Кибербезопасность'] ]),
    sphere('sp_uslugi_b2b', 'Профессиональные услуги (B2B)', [
      ['konsalting', 'Консалтинг и стратегия'], ['agentstva', 'Агентства маркетинга и продаж'],
      ['yuristy', 'Юридические и бухгалтерские'], ['podbor', 'Подбор персонала'], ['autsorsing', 'Аутсорсинг и сервис для бизнеса'] ]),
    sphere('sp_obrazovanie', 'Образование и сообщества', [
      ['biznes_obrazovanie', 'Бизнес-образование и тренинги'], ['shkoly', 'Школы и детское образование'],
      ['vuzy', 'Вузы и корпоративное обучение'], ['edtech', 'EdTech'], ['kluby', 'Бизнес-клубы и сообщества'] ]),
    sphere('sp_zdravoohranenie', 'Здравоохранение и социальные услуги', [
      ['kliniki', 'Клиники и диагностика'], ['stomatologiya', 'Стоматология'],
      ['dolgoletie', 'Здоровье и долголетие'], ['farma', 'Фарма и медтех'], ['uhod', 'Уход и социальные услуги'] ]),
    sphere('sp_razvlecheniya', 'Индустрия развлечений, культура и спорт', [
      ['sport_fitnes', 'Спорт и фитнес'], ['meropriyatiya', 'Мероприятия и фестивали'],
      ['muzyka_kino', 'Музыка, кино, шоу'], ['igry', 'Игры и киберспорт'], ['kluby_interesov', 'Клубы по интересам и досуг'] ]),
    sphere('sp_horeca', 'Рестораны и HoReCa', [
      ['restoraany', 'Рестораны и кафе'], ['kofeyni', 'Кофейни и бары'],
      ['kejtering', 'Кейтеринг и доставка еды'], ['postavki_horeca', 'Поставки для HoReCa'] ]),
    sphere('sp_gostinicy', 'Гостиничный бизнес и туризм', [
      ['oteli', 'Отели и курорты'], ['turoperatory', 'Туроператоры и агентства'],
      ['bazy', 'Базы отдыха и глэмпинги'], ['event_turizm', 'Событийный туризм'] ]),
    sphere('sp_transport', 'Транспорт и логистика', [
      ['gruzoperevozki', 'Грузоперевозки'], ['sklady', 'Склады и фулфилмент'],
      ['kurerskaya', 'Курьерская доставка'], ['passazhirskie', 'Пассажирские перевозки'], ['mezhdunarodnaya', 'Международная логистика'] ]),
    sphere('sp_energetika', 'Энергетика, экология и добыча', [
      ['neft_gaz', 'Нефть и газ'], ['elektro', 'Электроэнергетика и ВИЭ'],
      ['dobycha', 'Добыча и металлургия'], ['ekologiya', 'Экология и переработка'], ['energoeffektivnost', 'Энергоэффективность'] ]),
    sphere('sp_agro', 'Сельское хозяйство', [
      ['rastenievodstvo', 'Растениеводство'], ['zhivotnovodstvo', 'Животноводство'],
      ['pererabotka', 'Переработка агропродукции'], ['agrotekh', 'Агротех'] ]),
    sphere('sp_nauka', 'Наука и исследования', [
      ['biotekh', 'Биотех и науки о жизни'], ['materialy', 'Материалы и инженерия'],
      ['kosmos', 'Космос и робототехника'], ['centry', 'Исследовательские центры'] ]),
    sphere('sp_gosudarstvo', 'Государственный сектор и оборонный заказ', [
      ['goszakaz', 'Госзаказ и поставки'], ['oboronka', 'Оборонный заказ и двойные технологии'], ['infra', 'Инфраструктурные проекты'] ]),
    sphere('sp_uslugi_b2c', 'Прочие услуги (B2C)', [
      ['krasota', 'Красота и бьюти'], ['deti', 'Детские товары и услуги'],
      ['bytovye', 'Бытовые услуги и ремонт'], ['obraz_zhizni', 'Образ жизни и сервис'] ]),
    { id: 'other', name: 'Другое', subs: [] }
  ];

  /* ---------- 6.4 Масштаб и численность ---------- */

  /* lo/hi — границы в млн ₽ (hi не включается); segment — сегмент аудитории дирекции */
  var SCALE = [
    { id: 's1', name: 'до 60 млн', segment: 'seg1', lo: 0, hi: 60 },
    { id: 's2', name: '60–200 млн', segment: 'seg1', lo: 60, hi: 200 },
    { id: 's3', name: '200–500 млн', segment: 'seg2', lo: 200, hi: 500 },
    { id: 's4', name: '500–800 млн', segment: 'seg2', lo: 500, hi: 800 },
    { id: 's5', name: '800 млн – 2 млрд', segment: 'seg3', lo: 800, hi: 2000 },
    { id: 's6', name: 'свыше 2 млрд', segment: 'seg4', lo: 2000, hi: Infinity }
  ];
  var SCALE_SEGMENTS = [
    { id: 'seg1', name: 'до 200 млн' }, { id: 'seg2', name: '200–800 млн' },
    { id: 'seg3', name: '800 млн – 2 млрд' }, { id: 'seg4', name: 'свыше 2 млрд' }
  ];
  var HEADCOUNT = [
    { id: 'h1', name: 'до 10' }, { id: 'h2', name: '11–50' }, { id: 'h3', name: '51–250' },
    { id: 'h4', name: '251–1000' }, { id: 'h5', name: 'свыше 1000' }
  ];
  var STAGES = [
    { id: 'st_start', name: 'Старт' }, { id: 'st_growth', name: 'Рост' }, { id: 'st_mature', name: 'Зрелость' },
    { id: 'st_rebuild', name: 'Перестройка' }, { id: 'st_exit', name: 'Подготовка к продаже или передаче' }
  ];
  var ROLES = [
    { id: 'r_owner', name: 'Собственник' }, { id: 'r_coowner', name: 'Совладелец' },
    { id: 'r_ceo', name: 'Наёмный генеральный директор' }, { id: 'r_top', name: 'Топ-менеджер' }, { id: 'r_investor', name: 'Инвестор' }
  ];
  var GEO_NOW = [
    { id: 'g_msk', name: 'Москва и область' }, { id: 'g_spb', name: 'Санкт-Петербург' },
    { id: 'g_ru', name: 'регионы РФ' }, { id: 'g_cis', name: 'СНГ' }, { id: 'g_world', name: 'дальнее зарубежье' }
  ];
  var GEO_PLAN = [
    { id: 'gp_none', name: 'нет' }, { id: 'gp_ru', name: 'регионы РФ' },
    { id: 'gp_cis', name: 'СНГ' }, { id: 'gp_world', name: 'международные рынки' }
  ];
  var MODELS = [
    { id: 'm_b2b', name: 'B2B' }, { id: 'm_b2c', name: 'B2C' }, { id: 'm_b2b2c', name: 'B2B2C' }, { id: 'm_b2g', name: 'B2G' }
  ];
  var SEGMENTS = [
    { id: 'sg_mass', name: 'массовый' }, { id: 'sg_mid', name: 'средний' }, { id: 'sg_premium', name: 'премиум' },
    { id: 'sg_corp', name: 'корпорации' }, { id: 'sg_gov', name: 'государство' }
  ];

  /* ---------- 6.7 «Ищу» и «Могу дать» (12 пар) ---------- */

  var SEEK = [
    { id: 'clients', seek: 'Клиентов и покупателей', give: 'Клиентов и заказы', tasks: ['sales', 'new_markets'] },
    { id: 'partners', seek: 'Партнёров для совместного дела', give: 'Партнёрство и совместный проект', tasks: ['partners', 'scale'] },
    { id: 'suppliers', seek: 'Поставщиков и подрядчиков', give: 'Продукт или услугу на пилот', tasks: ['cut_costs', 'launch'] },
    { id: 'capital', seek: 'Деньги и капитал', give: 'Инвестиции и капитал', tasks: ['raise_money'] },
    { id: 'deal', seek: 'Покупателя или партнёра по сделке', give: 'Опыт сделок, оценки и передачи бизнеса', tasks: ['exit_deal'] },
    { id: 'team', seek: 'Людей в команду', give: 'Работу и стажировку', tasks: ['hire_team'] },
    { id: 'mentor', seek: 'Эксперта или наставника', give: 'Экспертизу и разбор; наставничество', tasks: ['manage', 'strategy'] },
    { id: 'tech', seek: 'Решение или технологию', give: 'Технологию или продукт на пилот', tasks: ['ai', 'cut_costs'] },
    { id: 'market', seek: 'Выход на новый рынок или канал', give: 'Опыт выхода на рынок; площадку и аудиторию', tasks: ['new_markets'] },
    { id: 'peers', seek: 'Совет равных', give: 'Совет и поддержку по-равному', tasks: ['energy', 'outlook_2027'] },
    { id: 'intro', seek: 'Знакомства через общих людей', give: 'Знакомства (интро к нужным людям)', tasks: ['partners'] },
    { id: 'leisure_company', seek: 'Компанию для спорта и отдыха', give: 'Компанию для спорта и отдыха', tasks: ['leisure', 'relations'] }
  ];

  /* ---------- 6.6 Хобби (30, по порядку; sport — спортивные) ---------- */

  var HOBBIES = [
    ['gornye_lyzhi', 'Горные лыжи и сноуборд', 'sport'], ['beg', 'Бег', 'sport'], ['velosiped', 'Велосипед', 'sport'],
    ['plavanie', 'Плавание', 'sport'], ['yoga', 'Йога и растяжка', 'sport'], ['trenazherka', 'Тренажёрный зал', 'sport'],
    ['tennis', 'Теннис и падел', 'sport'], ['golf', 'Гольф', 'sport'], ['edinstva', 'Единоборства', 'sport'],
    ['pokhody', 'Походы и туризм', 'sport'], ['yahhty', 'Яхты и вода', 'sport'],
    ['shahmaty', 'Шахматы и го', 'other'], ['chtenie', 'Чтение', 'other'], ['muzyka', 'Музыка', 'other'],
    ['kino_teatr', 'Кино и театр', 'other'], ['iskusstvo', 'Искусство и коллекционирование', 'other'],
    ['istoriya', 'История', 'other'], ['puteshestviya', 'Путешествия', 'other'], ['yazyki', 'Иностранные языки', 'other'],
    ['kulinarija', 'Кулинария', 'other'], ['vino', 'Вино', 'other'], ['kofe', 'Кофе', 'other'],
    ['gastro', 'Гастротуризм', 'other'], ['ii_gadzhety', 'ИИ и гаджеты', 'other'], ['igry_nastolnye', 'Настольные и компьютерные игры', 'other'],
    ['avto', 'Автомобили и мотоциклы', 'other'], ['semeyny_otdyh', 'Семейный отдых', 'other'],
    ['volonterstvo', 'Волонтёрство и наставничество', 'other'], ['kluby', 'Клубы по интересам', 'other'], ['foto', 'Фотография', 'other']
  ].map(function (h) { return { id: h[0], name: h[1], kind: h[2] }; });

  /* ---------- 6.2 Метки сферы ---------- */

  var LABELS = [
    { id: 'biz', name: 'Бизнес' }, { id: 'sport', name: 'Спорт' }, { id: 'health', name: 'Здоровье' },
    { id: 'personal', name: 'Личное' }, { id: 'family', name: 'Семья' }, { id: 'fun', name: 'Развлечения' }
  ];

  /* части суток: границы заданы данными (6.2), не в коде экранов */
  var DAYPARTS = [
    { id: 'morning', name: 'Утро', from: '00:00', to: '12:00' },
    { id: 'main', name: 'Основная программа', from: '12:00', to: '18:00' },
    { id: 'evening', name: 'Вечер', from: '18:00', to: '24:00' }
  ];

  /* зоны КипяТОЛК (D-67: общей сцены нет) */
  var ZONES_KT = [
    { id: 'rt', name: 'Круглые столы' }, { id: 'mentor', name: 'Менторская' },
    { id: 'meetups', name: 'Митапы' }, { id: 'workshop', name: 'Мастерская' }
  ];

  /* ---------- 6.9 Миграция старых значений (как данные) ---------- */

  var labelOld2new = { 'Бизнес': 'biz', 'Спорт': 'sport', 'Семья': 'family', 'Развлечения': 'fun' };
  var catalogTask2task = {
    'Рост продаж': ['sales'], 'Больше обращений клиентов': ['sales'], 'Масштабирование': ['scale'],
    'Снижение расходов': ['cut_costs'], 'Финансирование': ['raise_money'], 'Эффективная команда': ['hire_team'],
    'Внедрение ИИ': ['ai'], 'Состояние предпринимателя': ['strategy', 'energy'], 'Здоровье': ['energy']
  };
  var industry2sphere = {
    'Торговля и E-commerce': 'sp_torgovlya', 'Строительство и недвижимость': 'sp_stroitelstvo',
    'Производство': 'sp_proizvodstvo', 'Профессиональные услуги (B2B)': 'sp_uslugi_b2b',
    'IT, связь и медиа': 'sp_it', 'Транспорт и логистика': 'sp_transport',
    'Финансы и страхование': 'sp_finansy', 'Здравоохранение и социальные услуги': 'sp_zdravoohranenie',
    'Гостиничный бизнес и туризм': 'sp_gostinicy', 'Индустрия развлечений, культура и спорт': 'sp_razvlecheniya',
    'Энергетика, экология и добыча': 'sp_energetika', 'Образование': 'sp_obrazovanie',
    'Прочие услуги (B2C)': 'sp_uslugi_b2c', 'Сельское хозяйство': 'sp_agro', 'Госсектор': 'sp_gosudarstvo',
    'Нераспределённые': 'other'
  };
  var revenue2scale = { '0–60 млн': 's1', '60–200 млн': 's2', '200–500 млн': 's3', '500 млн–1 млрд': 's4', 'более 1 млрд': 's5' };
  /* domain2tasks собирается из TASKS[].oldDomain ниже */

  var domain2tasks = {};
  TASKS.forEach(function (t) { (domain2tasks[t.oldDomain] = domain2tasks[t.oldDomain] || []).push(t.id); });

  var MIGRATION = { domain2tasks: domain2tasks, catalogTask2task: catalogTask2task,
    labelOld2new: labelOld2new, industry2sphere: industry2sphere, revenue2scale: revenue2scale };

  /* ---------- индекс и помощники ----------
     Индекс раздельный по видам: id пересекаются между справочниками (partners — задача и «Ищу»,
     capital — большая цель и «Ищу»), поэтому ищем только внутри своего вида. */

  var BY_KIND = {};
  function index(kind, list) {
    var m = BY_KIND[kind] = {};
    (list || []).forEach(function (e) { if (e && e.id) { m[e.id] = e; } });
  }
  index('GOALS', GOALS); index('TASKS', TASKS); index('SCALE', SCALE);
  index('HEADCOUNT', HEADCOUNT); index('STAGES', STAGES); index('ROLES', ROLES);
  index('GEO_NOW', GEO_NOW); index('GEO_PLAN', GEO_PLAN); index('MODELS', MODELS);
  index('SEGMENTS', SEGMENTS); index('SEEK', SEEK); index('GIVE', SEEK);
  index('HOBBIES', HOBBIES); index('LABELS', LABELS); index('DAYPARTS', DAYPARTS);
  index('ZONES_KT', ZONES_KT); index('SCALE_SEGMENTS', SCALE_SEGMENTS);
  var SPHERE_MAP = {};
  SPHERES.forEach(function (s) {
    SPHERE_MAP[s.id] = s;
    (s.subs || []).forEach(function (sub) { SPHERE_MAP[sub.id] = sub; });
  });
  BY_KIND.SPHERES = SPHERE_MAP;

  /* ---------- правки словаря из консоли (P11 «Словари», RW-ADM-01) ----------
     FIX.DICT_EDIT — состояние правок организатора: names {'ВИД:id' → строка|{поля}},
     order {вид → [id]}, off {'ВИД:id' → true}, tagMap {'тег панели' → id задачи}, log — журнал.
     Читается localStorage 'atl-dict-v1' (переживает перезагрузку в статической сборке)
     и попадает в diffFIX sync.js (серверный режим, схема 2 не меняется). */
  var EDIT_KEY = 'atl-dict-v1';
  function editDefaults() { return { names: {}, order: {}, off: {}, tagMap: {}, log: [], versions: {} }; }
  function editLoad() {
    try {
      var raw = localStorage.getItem(EDIT_KEY);
      if (raw) {
        var e = JSON.parse(raw);
        if (e && typeof e === 'object') {
          var d = editDefaults();
          Object.keys(d).forEach(function (k) { if (e[k] == null) e[k] = d[k]; });
          return e;
        }
      }
    } catch (err) {}
    return editDefaults();
  }
  var EDIT = editLoad();
  function editSave() { try { localStorage.setItem(EDIT_KEY, JSON.stringify(EDIT)); } catch (e) {} }
  /* GIVE и SEEK — одна таблица пар: правки храним под видом SEEK */
  function normKind(kind) { return kind === 'GIVE' ? 'SEEK' : kind; }
  function editKey(kind, id) { return normKind(kind) + ':' + id; }
  function isOff(kind, id) { return !!EDIT.off[editKey(kind, id)]; }
  function effEntry(kind, id, e) {
    if (!e) return e;
    var o = EDIT.names[editKey(kind, id)];
    var c = e;
    if (o != null) {
      c = {};
      for (var k in e) { if (Object.prototype.hasOwnProperty.call(e, k)) c[k] = e[k]; }
      if (typeof o === 'string') { c.name = o; }
      else { for (var f in o) { if (Object.prototype.hasOwnProperty.call(o, f)) c[f] = o[f]; } }
    }
    if (kind === 'SPHERES' && e.subs) {
      var subs = e.subs.filter(function (s) { return s && !isOff('SPHERES', s.id); });
      subs = subs.map(function (s) { return effEntry('SPHERES', s.id, s); });
      var ord = EDIT.order['SPHERES'];
      if (ord && ord.length) {
        var pos = {}; ord.forEach(function (x, i) { pos[x] = i; });
        subs = subs.map(function (s, i) { return { s: s, i: i }; })
          .sort(function (a, b) {
            var pa = pos[a.s.id], pb = pos[b.s.id];
            if (pa == null && pb == null) return a.i - b.i;
            if (pa == null) return 1; if (pb == null) return -1;
            return pa - pb;
          }).map(function (x) { return x.s; });
      }
      if (c === e) c = {}; for (var k2 in e) { if (Object.prototype.hasOwnProperty.call(e, k2) && k2 !== 'subs') c[k2] = e[k2]; }
      c.subs = subs;
    }
    return c;
  }
  function byOrder(kind) {
    var ord = EDIT.order[normKind(kind)];
    var pos = {};
    if (ord) ord.forEach(function (id, i) { pos[id] = i; });
    return pos;
  }
  function effList(kind) {
    var nk = normKind(kind);
    var base = DICTS[kind] || [];
    var pos = byOrder(kind);
    var out = [];
    base.forEach(function (e, i) {
      if (!e || isOff(kind, e.id)) return;
      out.push({ e: effEntry(kind, e.id, e), i: i });
    });
    if (Object.keys(pos).length) {
      out.sort(function (a, b) {
        var pa = pos[a.e.id], pb = pos[b.e.id];
        if (pa == null && pb == null) return a.i - b.i;
        if (pa == null) return 1; if (pb == null) return -1;
        return pa - pb;
      });
    }
    return out.map(function (x) { return x.e; });
  }

  function getIn(kind, id) { var m = BY_KIND[kind]; return (m && m[id]) || null; }

  function tmin(t) { var m = /^(\d\d):(\d\d)$/.exec(String(t || '')); return m ? (+m[1]) * 60 + (+m[2]) : null; }

  var BUSINESS_TASK_GOALS = ['growth', 'capital', 'team_tech', 'circle'];

  /* Метка сессии по правилу 6.2: основная из атрибута/формата/задач, не больше одной дополнительной.
     s: { tasks:[id], attribute, format, time, label?, label2? } — заданные label/label2 (решение дирекции) не трогаем. */
  function labelsOfSession(s) {
    if (s && s.label) { var o = { label: s.label }; if (s.label2) { o.label2 = s.label2; } return o; }
    var tasks = (s && s.tasks) || [], goalOfTask = {};
    TASKS.forEach(function (t) { goalOfTask[t.id] = t.goal; });
    var has = function (ids) { return tasks.some(function (t) { return ids.indexOf(t) >= 0; }); };
    var business = tasks.some(function (t) { return BUSINESS_TASK_GOALS.indexOf(goalOfTask[t]) >= 0; });
    var sport = s && (s.attribute === 'sports' || /спорт|ski|бег|йога|тренаж/i.test(s.format || ''));
    var eveningFmt = /вечер|кино|синемал|квартирник|афтепати|игр/i.test((s && s.format) || '');
    var mins = s ? tmin(s.time) : null;
    var evening = mins != null && mins >= 18 * 60;
    var attr = s && s.attribute;
    var main;
    if (sport || attr === 'sports') { main = 'sport'; }
    else if (attr === 'entertainment' || eveningFmt || (evening && has(['leisure']))) { main = 'fun'; }
    else if (attr === 'companion' || has(['relations', 'kids'])) { main = 'family'; }
    else if (has(['energy'])) { main = 'health'; }
    else if (has(['strategy', 'income'])) { main = 'personal'; }
    else if (has(['leisure'])) { main = 'family'; }
    else { main = 'biz'; }
    var second = null;
    if (main !== 'biz' && business) { second = 'biz'; }
    else if (main === 'biz' && (evening || eveningFmt) && !has(['leisure'])) { second = 'fun'; }
    else if (main === 'sport' && has(['energy'])) { second = 'health'; }
    else if (main === 'family' && has(['leisure'])) { second = 'fun'; }
    var out = { label: main };
    if (second && second !== main) { out.label2 = second; }
    return out;
  }

  /* сфера по id подотрасли (sp_x.y → sp_x); по id сферы возвращает её же */
  function sphereOf(id) {
    if (!id) { return null; }
    var sid = String(id).indexOf('.') >= 0 ? String(id).split('.')[0] : String(id);
    for (var i = 0; i < SPHERES.length; i++) { if (SPHERES[i].id === sid) { return SPHERES[i]; } }
    return null;
  }

  var dict = {
    list: function (kind) { return effList(kind); },
    get: function (kind, id) { return effEntry(kind, id, getIn(kind, id)); },
    name: function (kind, id) {
      var e = effEntry(kind, id, getIn(kind, id));
      if (!e) { return id || ''; }
      return e.name || e.seek || e.give || id;
    },
    goalOf: function (taskId) { var t = getIn('TASKS', taskId); return t && t.goal ? t.goal : null; },
    tasksOfGoal: function (goalId) { return effList('TASKS').filter(function (t) { return t.goal === goalId; }); },
    sphereOf: sphereOf,
    scaleSegment: function (scaleId) { var s = getIn('SCALE', scaleId); return s ? s.segment : null; },
    daypart: function (timeHHMM) {
      var m = tmin(timeHHMM); if (m == null) { return null; }
      for (var i = 0; i < DAYPARTS.length; i++) {
        if (m >= tmin(DAYPARTS[i].from) && m < tmin(DAYPARTS[i].to)) { return DAYPARTS[i].id; }
      }
      return null;
    },
    labelsOfSession: labelsOfSession,
    hobbyKind: function (id) { var h = getIn('HOBBIES', id); return h ? h.kind : null; }
  };

  var DICTS = {
    GOALS: GOALS, TASKS: TASKS, SPHERES: SPHERES, SCALE: SCALE, SCALE_SEGMENTS: SCALE_SEGMENTS,
    HEADCOUNT: HEADCOUNT, STAGES: STAGES, ROLES: ROLES, GEO_NOW: GEO_NOW, GEO_PLAN: GEO_PLAN,
    MODELS: MODELS, SEGMENTS: SEGMENTS, SEEK: SEEK, GIVE: SEEK, HOBBIES: HOBBIES,
    LABELS: LABELS, DAYPARTS: DAYPARTS, ZONES_KT: ZONES_KT
  };

  /* списки словарей доступны и как свойства помощника (F.dict.TASKS), и через list(kind);
     свойства — геттеры эффективного списка: правки P11 видны сразу в формах */
  Object.keys(DICTS).forEach(function (k) {
    Object.defineProperty(dict, k, { enumerable: true, get: function () { return effList(k); } });
  });

  /* API правок для экрана P11: setName, move (порядок), setOff, setTag, log, version */
  function bumpVersion(kind) { EDIT.versions[normKind(kind)] = (EDIT.versions[normKind(kind)] || 1) + 1; }
  dict.edit = {
    data: EDIT,
    save: editSave,
    isOff: function (kind, id) { return isOff(kind, id); },
    version: function (kind) { return EDIT.versions[normKind(kind)] || 1; },
    setName: function (kind, id, val) {
      var k = editKey(kind, id);
      val = String(val || '').trim();
      if (!val) { delete EDIT.names[k]; }
      else { EDIT.names[k] = val; }
      bumpVersion(kind); editSave();
    },
    setPairName: function (kind, id, field, val) {
      var k = editKey(kind, id);
      var cur = EDIT.names[k]; if (typeof cur !== 'object' || !cur) cur = {};
      val = String(val || '').trim();
      if (val) cur[field] = val; else delete cur[field];
      if (!cur.seek && !cur.give) delete EDIT.names[k]; else EDIT.names[k] = cur;
      bumpVersion(kind); editSave();
    },
    move: function (kind, id, dir) { /* dir: -1 вверх, +1 вниз */
      var nk = normKind(kind);
      var base = DICTS[kind] || [];
      var ord = (EDIT.order[nk] = EDIT.order[nk] || base.map(function (e) { return e && e.id; }).filter(Boolean));
      var i = ord.indexOf(id); if (i < 0) return;
      var j = i + dir;
      if (j < 0 || j >= ord.length) return;
      var t = ord[i]; ord[i] = ord[j]; ord[j] = t;
      bumpVersion(kind); editSave();
    },
    setOff: function (kind, id, off) {
      var k = editKey(kind, id);
      if (off) EDIT.off[k] = true; else delete EDIT.off[k];
      bumpVersion(kind); editSave();
    },
    setTag: function (tag, taskId) {
      /* taskId: undefined — снять переопределение; null/'' — явно «не разобрано»; id — задача */
      if (taskId === undefined) { delete EDIT.tagMap[tag]; }
      else { EDIT.tagMap[tag] = taskId || null; }
      editSave();
    },
    tagTask: function (tag) {
      if (Object.prototype.hasOwnProperty.call(EDIT.tagMap, tag)) { return EDIT.tagMap[tag]; }
      for (var i = 0; i < TASKS.length; i++) { if (TASKS[i].panelTag === tag) return TASKS[i].id; }
      return null;
    },
    log: function (what) {
      EDIT.log.unshift({ t: new Date().toISOString(), who: 'Организатор', what: String(what) });
      EDIT.log = EDIT.log.slice(0, 60);
      editSave();
    },
    reset: function (kind) {
      var nk = normKind(kind);
      Object.keys(EDIT.names).forEach(function (k) { if (k.indexOf(nk + ':') === 0) delete EDIT.names[k]; });
      Object.keys(EDIT.off).forEach(function (k) { if (k.indexOf(nk + ':') === 0) delete EDIT.off[k]; });
      delete EDIT.order[nk]; delete EDIT.versions[nk];
      editSave();
    }
  };

  FIX.DICT = Object.assign({ MIGRATION: MIGRATION }, DICTS);
  FIX.DICT_EDIT = EDIT;
  FIX.dict = dict;
})();
