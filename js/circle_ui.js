/* «Круг общения» в интерфейсе (волна 3, пакет C3; D-47, D-75, RW-CIRC-01…05): настройка, чип «Круг: …» с крестиком, фильтр списка людей,
   сообщение «в этом круге мало участников» и кнопка «Расширить круг». Правила считает FIX.logic.circle (apply, chip, normalize); здесь только
   состояние (FIX.ME.circle: { ticket, tickets, scale }), лист настройки и разметка. Круг применяется к спискам людей: «Участники», «Предметный кофе»,
   «Могу помочь», «Кто идёт»; к программе, новостям и доступу не применяется (CONSUMERS в circle.js). Масштаб учитывается только у тех, кто сам
   включил «Показывать мой масштаб при подборе круга» (ME.showScale, по умолчанию выключено); значение оборота нигде не показывается.
   API: D.circle.settings(), bar(), thin(), filter(ids), predicate(ids), active(); действия circle-open / -tk / -sc / -ss / -apply / -reset / -clear / -widen. */
(function () {
  'use strict';
  var D = window.Demo, F = window.FIX;
  if (!D || !F || !F.logic || !F.logic.circle) { return; }
  var C = F.logic.circle, esc = D.esc, icon = D.icon;
  var TICKETS = [['optimum', 'Оптимум'], ['business', 'Бизнес'], ['first', 'Первый класс']];
  var SCALES = [['all', 'Все'], ['up', 'Мой и выше'], ['mine', 'Только мой']];
  var draft = null;

  /* состояние круга участника: ME.circle.tickets — выбранные билеты (пусто = все), ME.circle.scale — all | up | mine */
  function mine() {
    var m = F.ME;
    if (!m.circle || typeof m.circle !== 'object') { m.circle = { ticket: 'all', scale: 'all' }; }
    if (!Array.isArray(m.circle.tickets)) { m.circle.tickets = []; }
    return m.circle;
  }
  function settings() {
    var c = mine();
    return C.normalize({ tickets: c.tickets.length ? c.tickets : 'all', scale: c.scale || 'all' });
  }
  function active() { return !!C.chip(settings()); }

  /* фильтр списка id: круг не действует, пока подходящих меньше circle.min_group (thin) — тогда видны все и показывается сообщение */
  function filter(ids) {
    ids = (ids || []).slice();
    if (!active()) { return { ids: ids, hidden: 0, thin: false, effective: false, lowered: [] }; }
    var cands = ids.map(function (id) { return F.logic.profileOf(id); }).filter(Boolean);
    var r = C.apply(F.logic.profileOf('me'), cands, settings(), F.logic.params);
    if (!r.effective) { return { ids: ids, hidden: 0, thin: !!r.thin, effective: false, lowered: [] }; }
    var vis = {}, low = {};
    r.visible.forEach(function (id) { vis[id] = true; });
    (r.lowered || []).forEach(function (id) { low[id] = true; });
    /* порядок входа сохраняется; записи со сниженным весом (расхождение с открытыми данными) идут после остальных */
    var keep = ids.filter(function (id) { return id === 'me' || vis[id] === true; });
    var out = keep.filter(function (id) { return !low[id]; }).concat(keep.filter(function (id) { return low[id]; }));
    return { ids: out, hidden: r.hidden, thin: false, effective: true, lowered: r.lowered || [] };
  }
  function predicate(ids) {
    var f = filter(ids), set = {};
    f.ids.forEach(function (id) { set[id] = true; });
    return function (id) { return !f.effective || id === 'me' || set[id] === true; };
  }

  /* строка круга над списком: чип с крестиком, когда круг включён, и пунктирный чип настройки */
  function bar() {
    var chip = C.chip(settings());
    if (chip) {
      return '<div class="cr-bar"><span class="cr-chip">' + esc(chip.text) + '<button type="button" data-act="circle-clear" aria-label="Снять круг">' + icon('x') + '</button></span>' +
        '<button type="button" class="cr-chip cr-chip-open" data-act="circle-open">Настроить</button></div>';
    }
    return '<div class="cr-bar"><button type="button" class="cr-chip cr-chip-open" data-act="circle-open">Круг: все участники</button></div>';
  }
  function thin() {
    var min = F.logic.params.get('circle.min_group');
    return '<div class="cr-thin"><div class="t">В этом круге мало участников</div>' +
      '<div class="s">Подходит меньше ' + min + ' человек, поэтому список показан целиком. Расширьте круг, чтобы выбрать его по-другому.</div>' +
      '<button type="button" class="btn btn-secondary" data-act="circle-widen">Расширить круг</button></div>';
  }

  /* ---------- лист настройки ---------- */
  function pill(act, arg, label, on) {
    return '<button type="button" class="u4-pill' + (on ? ' on' : '') + '" role="checkbox" aria-checked="' + (on ? 'true' : 'false') + '" data-act="' + act + '" data-arg="' + esc(arg) + '">' +
      '<span class="u4-pill-ck" aria-hidden="true">' + icon('check') + '</span>' + esc(label) + '</button>';
  }
  function sheetBody() {
    var tk = draft.tickets, sc = draft.scale, ss = !!F.ME.showScale;
    return '<div class="sheet-title">Круг общения</div>' +
      '<div class="cap">Круг сужает списки людей: «Участники», «Предметный кофе», «Могу помочь» и «Кто идёт». Программу и новости он не меняет.</div>' +
      '<div class="u4-pgroup"><div class="u4-pg-head"><span class="u4-pg-t">Билет</span></div><div class="u4-pills">' +
      pill('circle-tk', 'all', 'Все билеты', !tk.length) + TICKETS.map(function (t) { return pill('circle-tk', t[0], t[1], tk.indexOf(t[0]) >= 0); }).join('') + '</div></div>' +
      '<div class="u4-pgroup"><div class="u4-pg-head"><span class="u4-pg-t">Масштаб бизнеса</span></div><div class="u4-pills">' +
      SCALES.map(function (s) { return pill('circle-sc', s[0], s[1], sc === s[0]); }).join('') + '</div></div>' +
      '<div class="u4-pgroup"><div class="u4-pg-head"><span class="u4-pg-t">Показывать мой масштаб при подборе круга</span></div><div class="u4-pills">' +
      pill('circle-ss', 'yes', 'Показывать', ss) + pill('circle-ss', 'no', 'Не показывать', !ss) + '</div></div>' +
      '<div class="cr-note">Масштаб учитывается только у тех, кто сам разрешил показывать его при подборе круга. Значение оборота никому не показывается: видны только диапазоны.</div>' +
      '<div class="con-sheet-btns"><button type="button" class="btn btn-ghost" data-act="circle-reset">Сбросить</button>' +
      '<button type="button" class="btn btn-primary" data-act="circle-apply">Применить</button></div>';
  }
  function repaint() {
    var w = document.querySelector('.cr-sheet');
    if (w) { w.innerHTML = sheetBody(); }
  }
  function open() {
    var c = mine();
    draft = { tickets: c.tickets.slice(), scale: c.scale || 'all' };
    D.openSheet('<div class="cr-sheet">' + sheetBody() + '</div>');
  }
  function reset() { var c = mine(); c.tickets = []; c.ticket = 'all'; c.scale = 'all'; }

  D.action('circle-open', function () { open(); });
  D.action('circle-tk', function (el) {
    var id = el.dataset.arg;
    if (!draft) { return; }
    if (id === 'all') { draft.tickets = []; }
    else {
      var i = draft.tickets.indexOf(id);
      if (i >= 0) { draft.tickets.splice(i, 1); } else { draft.tickets.push(id); }
      if (draft.tickets.length === TICKETS.length) { draft.tickets = []; }
    }
    repaint();
  });
  D.action('circle-sc', function (el) { if (draft) { draft.scale = el.dataset.arg; repaint(); } });
  D.action('circle-ss', function (el) { F.ME.showScale = el.dataset.arg === 'yes'; repaint(); });
  D.action('circle-reset', function () { if (draft) { draft.tickets = []; draft.scale = 'all'; repaint(); } });
  D.action('circle-apply', function () {
    if (!draft) { return; }
    var c = mine();
    c.tickets = draft.tickets.slice();
    c.ticket = c.tickets.length ? 'sel' : 'all';
    c.scale = draft.scale;
    D.closeSheet();
    D.rerender();
    var chip = C.chip(settings());
    D.toast(chip ? chip.text : 'Круг снят: показаны все участники');
  });
  D.action('circle-clear', function () { reset(); D.rerender(); D.toast('Круг снят: показаны все участники'); });
  D.action('circle-widen', function () { reset(); D.rerender(); D.toast('Круг расширен: показаны все участники'); });

  /* ---------- «Личные знакомства»: поле под флагом dating_field (RW-PROF-06, D-32); флаг выключен — поля нет нигде ---------- */
  D.datingRow = function () {
    if (!F.flag || !F.flag('dating_field')) { return ''; }
    var on = F.ME.datingOpen === true;
    return '<div class="card cr-dating"><div class="r-title">Личные знакомства</div>' +
      '<div class="cap" style="margin:4px 0 8px">Поле для тех, кто открыт к личным знакомствам на фестивале. Видимость взаимная: Вы видите только тех, кто тоже включил поле, и они видят только Вас. ' +
      'Нужно отдельное согласие; в деловом подборе поле не участвует.</div>' +
      '<div class="u4-pills">' + pill('dating-set', 'yes', 'Открыт(а) к знакомствам', on) + pill('dating-set', 'no', 'Не показывать', !on) + '</div></div>';
  };
  D.action('dating-set', function (el) {
    if (!F.flag || !F.flag('dating_field')) { return; }
    var want = el.dataset.arg === 'yes';
    if ((F.ME.datingOpen === true) === want) { return; }
    F.ME.datingOpen = want;
    if (F.PS && Array.isArray(F.PS.consentLog)) {
      F.PS.consentLog.unshift({ time: F.PS.stamp ? F.PS.stamp() : '', title: 'Личные знакомства', to: want ? 'дано' : 'отозвано', ver: '1.0' });
    }
    D.rerender();
    D.toast(want ? 'Согласие на личные знакомства записано в журнал' : 'Показ в личных знакомствах выключен');
  });

  D.circle = { settings: settings, active: active, filter: filter, predicate: predicate, bar: bar, thin: thin, chipText: function () { var c = C.chip(settings()); return c ? c.text : 'Круг: все участники'; } };
})();
