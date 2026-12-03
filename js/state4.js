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
    var feed = L.feed.createState(SEED);
    try { L.feed.load(feed, L.feed.fromFixtures(F).posts); } catch (e) { /* записи ленты не обязательны для остальных состояний */ }
    return {
      meet: L.meet.fromFixtures.createState(SEED),
      feed: feed,
      track: L.track.create({ max: 500 }),
      ledger: L.points.createLedger()
    };
  }

  var S4 = F.S4 = build();

  S4.tick = function () {
    var now = L.time.now();
    L.meet.tick(S4.meet, now);
    L.feed.expire(S4.feed, now);
  };
  S4.reset = function () {
    var s = build();
    S4.meet = s.meet; S4.feed = s.feed; S4.track = s.track; S4.ledger = s.ledger;
  };

  F.track = function (name, props) {
    try { return L.track.add(S4.track, name, props || {}, L.time.now()); } catch (e) { return null; }
  };
})();
