/* Слой состояния волн 4–5 (FIX.S4): встречи, лента, события аналитики и журнал баллов — сериализуемые состояния чистых модулей
   FIX.logic.meet / feed / track / points. Экраны вызывают функции модулей над этими состояниями и не хранят правил у себя;
   sync.js сохраняет FIX.S4 как обычный объект FIX. «Собрать стол» (FIX.logic.gather) и знакомства (FIX.logic.intro) живут в состоянии
   встреч (FIX.S4.meet.gathers / intros), отдельного состояния у них нет.
   API: FIX.S4.tick() — пересчёт сроков по демо-часам (meet.tick, feed.expire); FIX.S4.reset() — состояние с нуля из данных демо;
   FIX.track(name, props) — тонкая обёртка над track.add (белый список имён AE-NN, запрещённые ключи отбрасывает модуль, до 500 записей).
   Данные: пространства и люди — meet.fromFixtures (fx_people.js), записи ленты — feed.fromFixtures (fx_feed.js). */
(function () {
  'use strict';
  var F = window.FIX = window.FIX || {};
  var L = F.logic;
  if (!L || !L.meet || !L.feed || !L.track || !L.points || !L.time) { return; }
  var SEED = 'atlanty-demo-v4';

  function build() {
    var meetSt = L.meet.fromFixtures.createState(SEED);
    /* демо-записи встреч и знакомств (fx_meet4.js): заявки, встреча-«held», «Свободен сейчас» */
    if (F.MEET4 && F.MEET4.seed) { try { F.MEET4.seed(meetSt); } catch (e) { /* демо-данные не критичны для остальных состояний */ } }
    var feed = L.feed.createState(SEED);
    try { L.feed.load(feed, L.feed.fromFixtures(F).posts); } catch (e) { /* записи ленты не обязательны для остальных состояний */ }
    /* начальная очередь модерации демо (fx_feed.js): записи на проверке и жалобы со сроками ответа */
    if (F.feedSeed) { try { F.feedSeed(feed); } catch (e) { /* очередь демо не критична для остальных состояний */ } }
    return {
      meet: meetSt,
      feed: feed,
      track: L.track.create({ max: 500 }),
      ledger: L.points.createLedger()
    };
  }

  var S4 = F.S4 = build();
  S4.alerts = []; S4.pointsLog = []; S4.pointsSeeded = false; S4.pointsBuys = 0; S4.gatherSeeded = false; S4.gatherPath = {};

  S4.tick = function () {
    var now = L.time.now();
    L.meet.tick(S4.meet, now);
    L.feed.expire(S4.feed, now);
    if (L.gather && L.flags.get('gather_table')) { try { L.gather.tick(S4.meet, now); if (F.GATHER) { F.GATHER.sync(); } } catch (e) { /* пилот столов не должен ломать пересчёт сроков */ } }
    /* оповещение дежурному о каждом просроченном элементе очереди модерации — один раз (DEV-05 6.5); журнал оповещений — S4.alerts */
    if (L.moderation && L.moderation.tick) {
      var r = L.moderation.tick(S4.feed, now);
      if (r && r.alerts && r.alerts.length) {
        S4.alerts = (S4.alerts || []).concat(r.alerts.map(function (a) { return { at: now, to: a.to, template: a.template, itemId: a.itemId, source: a.source, overdueMin: a.overdueMin }; }));
      }
    }
  };
  S4.reset = function () {
    var s = build();
    S4.meet = s.meet; S4.feed = s.feed; S4.track = s.track; S4.ledger = s.ledger; S4.alerts = []; S4.pointsLog = []; S4.pointsSeeded = false; S4.pointsBuys = 0; S4.gatherSeeded = false; S4.gatherPath = {};
  };

  F.track = function (name, props) {
    try { return L.track.add(S4.track, name, props || {}, L.time.now()); } catch (e) { return null; }
  };
})();
