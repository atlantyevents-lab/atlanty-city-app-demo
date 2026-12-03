/* fx_panel.js — агрегаты снимка панели программы (экран P12 «Снимок панели», RW-ADM-02).
   Сгенерировано qa/v4/tools/make_panel_agg.mjs из analysis/panel/panel_2027.json и PANEL_SNAPSHOT.md.
   Только счётчики и структура: названий сессий, фамилий и текстов панели здесь нет. */
(function () {
  'use strict';
  window.FIX = window.FIX || {};
  FIX.PANEL = {
 "edition": "2027",
 "title": "Атланты Сити Зима 2027",
 "fetchedAt": "2026-12-02T17:26:51.573Z",
 "totals": {
  "sessions": 307,
  "halls": 8,
  "formats": 41,
  "formatsUsed": 35,
  "withTask": 148,
  "withoutTask": 159,
  "withoutFormat": 8
 },
 "days": [
  {
   "id": "2027-d1",
   "label": "День 1",
   "date": "2027-02-25",
   "theme": "знакомство и погружение",
   "sessions": 17,
   "withTask": 6,
   "withFormat": 16,
   "taskShare": 35.3,
   "formatShare": 94.1
  },
  {
   "id": "2027-d2",
   "label": "День 2",
   "date": "2027-02-26",
   "theme": "деньги и продажи",
   "sessions": 100,
   "withTask": 49,
   "withFormat": 98,
   "taskShare": 49,
   "formatShare": 98
  },
  {
   "id": "2027-d3",
   "label": "День 3",
   "date": "2027-02-27",
   "theme": "люди, ИИ и рынки",
   "sessions": 100,
   "withTask": 49,
   "withFormat": 98,
   "taskShare": 49,
   "formatShare": 98
  },
  {
   "id": "2027-d4",
   "label": "День 4",
   "date": "2027-02-28",
   "theme": "собственник и капитал",
   "sessions": 90,
   "withTask": 44,
   "withFormat": 87,
   "taskShare": 48.9,
   "formatShare": 96.7
  }
 ],
 "halls": [
  {
   "id": "hall27z_200",
   "name": "Магнолия",
   "capacity": 80,
   "sessions": 48,
   "withTask": 23,
   "withFormat": 48,
   "taskShare": 47.9,
   "formatShare": 100
  },
  {
   "id": "hall27z_congress",
   "name": "КипяТОЛК",
   "capacity": 250,
   "sessions": 61,
   "withTask": 12,
   "withFormat": 60,
   "taskShare": 19.7,
   "formatShare": 98.4
  },
  {
   "id": "hall_mwj411lza9qwsl4",
   "name": "Баллрум (С)",
   "capacity": 200,
   "sessions": 42,
   "withTask": 21,
   "withFormat": 39,
   "taskShare": 50,
   "formatShare": 92.9
  },
  {
   "id": "hall27z_70",
   "name": "Соболь",
   "capacity": 70,
   "sessions": 23,
   "withTask": 11,
   "withFormat": 23,
   "taskShare": 47.8,
   "formatShare": 100
  },
  {
   "id": "hall27z_edelweiss",
   "name": "Эдельвейс",
   "capacity": 400,
   "sessions": 43,
   "withTask": 25,
   "withFormat": 40,
   "taskShare": 58.1,
   "formatShare": 93
  },
  {
   "id": "hall27z_120",
   "name": "Баллрум (Б)",
   "capacity": 400,
   "sessions": 54,
   "withTask": 27,
   "withFormat": 53,
   "taskShare": 50,
   "formatShare": 98.1
  },
  {
   "id": "hall27z_100",
   "name": "Дойбица",
   "capacity": 50,
   "sessions": 19,
   "withTask": 13,
   "withFormat": 19,
   "taskShare": 68.4,
   "formatShare": 100
  },
  {
   "id": "hall_mwhsevttewwkin3",
   "name": "Шоша",
   "capacity": 40,
   "sessions": 17,
   "withTask": 16,
   "withFormat": 17,
   "taskShare": 94.1,
   "formatShare": 100
  }
 ],
 "formatsTotal": 41,
 "formatsUsed": 35,
 "formats": [
  {
   "name": "Практикум",
   "count": 36
  },
  {
   "name": "Мастер-класс",
   "count": 30
  },
  {
   "name": "Кейс",
   "count": 27
  },
  {
   "name": "Экспертный стол",
   "count": 23
  },
  {
   "name": "Лекция",
   "count": 21
  },
  {
   "name": "Бизнес-встреча",
   "count": 20
  },
  {
   "name": "Знакомишная",
   "count": 17
  },
  {
   "name": "Митап",
   "count": 13
  },
  {
   "name": "Паблик-ток",
   "count": 12
  },
  {
   "name": "Дискуссия",
   "count": 9
  },
  {
   "name": "Баттл",
   "count": 8
  },
  {
   "name": "Бизнес-разборы",
   "count": 8
  },
  {
   "name": "Партнёришная",
   "count": 8
  },
  {
   "name": "Атланты говорят",
   "count": 6
  },
  {
   "name": "Личная презентация",
   "count": 6
  },
  {
   "name": "Менторская гостиная",
   "count": 6
  },
  {
   "name": "ТЭД",
   "count": 6
  },
  {
   "name": "Закрытые 30 минут",
   "count": 5
  },
  {
   "name": "Точка сборки",
   "count": 5
  },
  {
   "name": "Отношеничная",
   "count": 4
  },
  {
   "name": "Питч-сессия",
   "count": 4
  },
  {
   "name": "Спортивная активность",
   "count": 3
  },
  {
   "name": "Стратегическая сессия",
   "count": 3
  },
  {
   "name": "Вечер бизнес-провалов",
   "count": 2
  },
  {
   "name": "Дуэт горизонта",
   "count": 2
  },
  {
   "name": "Квартирник",
   "count": 2
  },
  {
   "name": "Печа-куча",
   "count": 2
  },
  {
   "name": "Синемалогия",
   "count": 2
  },
  {
   "name": "Тренд-репорт",
   "count": 2
  },
  {
   "name": "Тренинг",
   "count": 2
  },
  {
   "name": "Атланты думают",
   "count": 1
  },
  {
   "name": "Ворлд-кафе",
   "count": 1
  },
  {
   "name": "Закрытие",
   "count": 1
  },
  {
   "name": "Открытие",
   "count": 1
  },
  {
   "name": "Форсайт-столы",
   "count": 1
  }
 ],
 "states": {
  "publication": {
   "staging": 307
  },
  "status": {
   "draft": 307
  }
 },
 "attributes": {
  "без атрибута": 151,
  "мастерская": 82,
  "спутник": 18,
  "доклад": 47,
  "развлечение": 6,
  "спорт": 3
 },
 "tiers": [
  {
   "name": "без привязки к билетам",
   "count": 151
  },
  {
   "name": "business + first + optimum",
   "count": 91
  },
  {
   "name": "business + first",
   "count": 37
  },
  {
   "name": "business + first + optimum + sputnik",
   "count": 28
  }
 ],
 "timeOfDay": {
  "main": 173,
  "morning": 97,
  "evening": 37
 },
 "zonesKT": [
  {
   "id": "rt",
   "name": "Круглые столы",
   "sessions": 18,
   "mapped": true
  },
  {
   "id": "mentor",
   "name": "Менторская",
   "sessions": 6,
   "mapped": true
  },
  {
   "id": "meetups",
   "name": "Митапы",
   "sessions": 11,
   "mapped": true
  },
  {
   "id": "workshop",
   "name": "Мастерская",
   "sessions": 14,
   "mapped": true
  },
  {
   "id": "stage",
   "name": "Сцена",
   "sessions": 12,
   "mapped": false
  }
 ],
 "zoneSessions": 61,
 "coverage": {
  "threshold": 100,
  "days": [
   {
    "id": "2027-d1",
    "label": "День 1",
    "date": "2027-02-25",
    "theme": "знакомство и погружение",
    "sessions": 17,
    "withTask": 6,
    "withFormat": 16,
    "taskShare": 35.3,
    "formatShare": 94.1
   },
   {
    "id": "2027-d2",
    "label": "День 2",
    "date": "2027-02-26",
    "theme": "деньги и продажи",
    "sessions": 100,
    "withTask": 49,
    "withFormat": 98,
    "taskShare": 49,
    "formatShare": 98
   },
   {
    "id": "2027-d3",
    "label": "День 3",
    "date": "2027-02-27",
    "theme": "люди, ИИ и рынки",
    "sessions": 100,
    "withTask": 49,
    "withFormat": 98,
    "taskShare": 49,
    "formatShare": 98
   },
   {
    "id": "2027-d4",
    "label": "День 4",
    "date": "2027-02-28",
    "theme": "собственник и капитал",
    "sessions": 90,
    "withTask": 44,
    "withFormat": 87,
    "taskShare": 48.9,
    "formatShare": 96.7
   }
  ],
  "halls": [
   {
    "id": "hall27z_200",
    "name": "Магнолия",
    "capacity": 80,
    "sessions": 48,
    "withTask": 23,
    "withFormat": 48,
    "taskShare": 47.9,
    "formatShare": 100
   },
   {
    "id": "hall27z_congress",
    "name": "КипяТОЛК",
    "capacity": 250,
    "sessions": 61,
    "withTask": 12,
    "withFormat": 60,
    "taskShare": 19.7,
    "formatShare": 98.4
   },
   {
    "id": "hall_mwj411lza9qwsl4",
    "name": "Баллрум (С)",
    "capacity": 200,
    "sessions": 42,
    "withTask": 21,
    "withFormat": 39,
    "taskShare": 50,
    "formatShare": 92.9
   },
   {
    "id": "hall27z_70",
    "name": "Соболь",
    "capacity": 70,
    "sessions": 23,
    "withTask": 11,
    "withFormat": 23,
    "taskShare": 47.8,
    "formatShare": 100
   },
   {
    "id": "hall27z_edelweiss",
    "name": "Эдельвейс",
    "capacity": 400,
    "sessions": 43,
    "withTask": 25,
    "withFormat": 40,
    "taskShare": 58.1,
    "formatShare": 93
   },
   {
    "id": "hall27z_120",
    "name": "Баллрум (Б)",
    "capacity": 400,
    "sessions": 54,
    "withTask": 27,
    "withFormat": 53,
    "taskShare": 50,
    "formatShare": 98.1
   },
   {
    "id": "hall27z_100",
    "name": "Дойбица",
    "capacity": 50,
    "sessions": 19,
    "withTask": 13,
    "withFormat": 19,
    "taskShare": 68.4,
    "formatShare": 100
   },
   {
    "id": "hall_mwhsevttewwkin3",
    "name": "Шоша",
    "capacity": 40,
    "sessions": 17,
    "withTask": 16,
    "withFormat": 17,
    "taskShare": 94.1,
    "formatShare": 100
   }
  ]
 },
 "prev": {
  "sessions": 151,
  "formats": 32,
  "halls": 8,
  "capacityDiff": [
   {
    "hall": "КипяТОЛК",
    "from": 500,
    "to": 250
   },
   {
    "hall": "Баллрум (Б)",
    "from": 250,
    "to": 400
   },
   {
    "hall": "Баллрум (С)",
    "from": 150,
    "to": 200
   }
  ]
 },
 "diff": {
  "sessions": {
   "from": 151,
   "to": 307
  },
  "formats": {
   "from": 32,
   "to": 41
  },
  "halls": {
   "from": 8,
   "to": 8
  }
 },
 "discrepancies": [
  {
   "code": "kt_capacity",
   "text": "КипяТОЛК: в панели 250 мест, по решению D-67 — 500",
   "panel": 250,
   "spec": 500
  },
  {
   "code": "stage_zone",
   "text": "Зона «Сцена»: 12 сессий — по D-67 общей сцены нет, нужен перенос дирекцией",
   "sessions": 12
  },
  {
   "code": "no_task",
   "text": "Сессии без тега задачи",
   "sessions": 159
  },
  {
   "code": "no_format",
   "text": "Сессии без формата",
   "sessions": 8
  },
  {
   "code": "no_public",
   "text": "Форматы без признака публикации public",
   "formats": 41
  }
 ],
 "taskTags": [
  {
   "tag": "задача #сократить_расходы",
   "sessions": 26,
   "task": "cut_costs"
  },
  {
   "tag": "задача #масштабировать",
   "sessions": 24,
   "task": "scale"
  },
  {
   "tag": "задача #найти_партнёров",
   "sessions": 21,
   "task": "partners"
  },
  {
   "tag": "задача #рост_продаж",
   "sessions": 15,
   "task": "sales"
  },
  {
   "tag": "задача #личная_стратегия",
   "sessions": 14,
   "task": "strategy"
  },
  {
   "tag": "задача #привлечь_деньги",
   "sessions": 14,
   "task": "raise_money"
  },
  {
   "tag": "задача #управлять_и_решать",
   "sessions": 14,
   "task": "manage"
  },
  {
   "tag": "задача #собрать_команду",
   "sessions": 13,
   "task": "hire_team"
  },
  {
   "tag": "задача #энергия_и_здоровье",
   "sessions": 13,
   "task": "energy"
  },
  {
   "tag": "задача #запустить_новое",
   "sessions": 11,
   "task": "launch"
  },
  {
   "tag": "задача #дети_и_преемники",
   "sessions": 9,
   "task": "kids"
  },
  {
   "tag": "задача #отношения",
   "sessions": 8,
   "task": "relations"
  },
  {
   "tag": "задача #понять_2027",
   "sessions": 6,
   "task": "outlook_2027"
  },
  {
   "tag": "задача #рост_личного_дохода",
   "sessions": 6,
   "task": "income"
  },
  {
   "tag": "задача #новые_рынки",
   "sessions": 5,
   "task": "new_markets"
  }
 ],
 "unmappedTags": []
};
})();
