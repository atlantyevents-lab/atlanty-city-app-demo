/* Помощник «i» (волна 3, пакет C2): значок «i» рядом со строкой поиска и лист «Что можно спросить».
   Работает без ИИ и без сети: вопрос сопоставляет FIX.logic.kb.answer с базой знаний FIX.KB (demo/data/fx_kb.js), ответ показывает карточку
   «текст, источник, дата проверки, кнопки». Не найден ответ — карточка «Я пока не знаю ответа» и кнопка «Передать вопрос службе заботы»
   (запись FIX.KB_UNANSWERED, её видно в консоли «База знаний», P14). Выдумывать ответ запрещено (RW-ASSIST, D-49, критерии C2.11–C2.15).
   Использование: D.assistBtn() — кнопка «i» (рядом со строкой поиска на B1, F1, H1, Z2); D.assistOpen(вопрос?) — открыть лист.
   Состояние листа — D.st('_assist') ({ q, res, rec }); оно не сохраняется между сессиями. Кнопки ответа (kb.js, правило 7):
   pth-add → «+ Путь» (общее действие path-add), go → переход, upgrade → лист «Как расширить билет», rule → лист «Как устроен порядок». */
(function () {
  'use strict';
  var D = window.Demo, F = window.FIX;
  if (!D || !F || !F.logic || !F.logic.kb) { return; }
  var esc = D.esc, icon = D.icon;
  var KB = F.logic.kb;

  function st() { return D.st('_assist'); }
  function ctx() { return KB.makeCtx(); }

  /* кнопка «i»: 44 px, значок информации; подпись для чтения с экрана объясняет назначение */
  D.assistBtn = function (cls) {
    return '<button type="button" class="as-i' + (cls ? ' ' + cls : '') + '" data-act="kb-open" aria-haspopup="dialog" aria-label="Что можно спросить: подсказки и ответы">' + icon('info') + '</button>';
  };

  /* ---------- содержимое листа ---------- */

  function groupsHTML() {
    var ex = KB.examples(ctx());
    return (F.KB.GROUPS || []).map(function (g) {
      var list = ex[g.id] || [];
      if (!list.length) { return ''; }
      return '<div class="as-grp"><div class="as-gt" role="heading" aria-level="3">' + esc(g.name) + '</div><div class="as-pills">' +
        list.map(function (q) { return '<button type="button" class="u4-pill as-pill" data-act="kb-ask" data-arg="' + esc(q) + '">' + esc(q) + '</button>'; }).join('') +
        '</div></div>';
    }).join('');
  }

  /* строки ответа: перевод строки в тексте — отдельная строка карточки */
  function linesHTML(text) {
    var parts = String(text).split('\n');
    return parts.map(function (p) { return '<div class="as-line">' + esc(p) + '</div>'; }).join('');
  }

  function actionBtn(a) {
    var lbl = esc(a.label || 'Открыть'), arg = esc(a.arg == null ? '' : a.arg);
    if (a.act === 'pth-add') { return '<button type="button" class="btn btn-secondary as-act" data-act="path-add" data-type="session" data-ref="' + arg + '">' + lbl + '</button>'; }
    if (a.act === 'go') { return '<button type="button" class="btn btn-secondary as-act" data-act="kb-go" data-arg="' + arg + '">' + lbl + '</button>'; }
    if (a.act === 'upgrade') { return '<button type="button" class="btn btn-secondary as-act" data-act="kb-upgrade" data-arg="' + arg + '">' + lbl + '</button>'; }
    if (a.act === 'rule') { return '<button type="button" class="btn btn-secondary as-act" data-act="kb-rule">' + lbl + '</button>'; }
    return '';
  }

  function answerHTML(res) {
    if (!res.found) {
      var rec = (F.KB_UNANSWERED || []).filter(function (r) { return r.id === st().rec; })[0];
      var sent = !!(rec && rec.forwarded);
      return '<div class="as-card as-unknown" tabindex="-1" id="as-ans"><div class="as-ut">Я пока не знаю ответа</div>' +
        '<div class="as-us">' + (sent ? 'Вопрос передан службе заботы. Ответ придёт уведомлением.' : 'Вопрос записан. Передайте его службе заботы: ответ придёт уведомлением.') + '</div>' +
        (sent ? '<div class="as-sent">' + icon('check') + 'Передано</div>'
          : '<button type="button" class="btn btn-primary btn-block" data-act="kb-fwd">Передать вопрос службе заботы</button>') +
        '<button type="button" class="as-back" data-act="kb-home">Все вопросы</button></div>';
    }
    var src = res.source && res.source.label ? res.source.label : '';
    return '<div class="as-card as-answer" tabindex="-1" id="as-ans">' +
      '<div class="as-q">' + esc(res.q) + '</div>' +
      '<div class="as-text">' + linesHTML(res.text) + '</div>' +
      '<div class="as-src">Источник: ' + esc(src) + '</div>' +
      '<div class="as-ver">Проверено ' + esc(res.verified) + '</div>' +
      ((res.actions && res.actions.length) ? '<div class="as-acts">' + res.actions.map(actionBtn).join('') + '</div>' : '') +
      '<button type="button" class="as-back" data-act="kb-home">Все вопросы</button></div>';
  }

  function bodyHTML() {
    var s = st();
    return s.res ? answerHTML(s.res) : groupsHTML();
  }
  function sheetHTML() {
    var s = st();
    return '<div class="as-sheet"><div class="sheet-title">Что можно спросить</div>' +
      '<div class="as-hint">Ответы собраны из программы, правил и справочников приложения; у каждого есть источник и дата проверки.</div>' +
      '<div class="as-ask"><input id="as-q" class="input" type="text" maxlength="200" autocomplete="off" placeholder="Например: где поесть" value="' + esc(s.q || '') + '" aria-label="Ваш вопрос">' +
      '<button type="button" class="btn btn-primary as-send" data-act="kb-send">Спросить</button></div>' +
      '<div class="as-body" id="as-body" aria-live="polite">' + bodyHTML() + '</div></div>';
  }
  function repaint() {
    var b = document.getElementById('as-body');
    if (b) { b.innerHTML = bodyHTML(); }
    var q = document.getElementById('as-q');
    if (q) { q.value = st().q || ''; }
    var a = document.getElementById('as-ans');
    if (a && a.focus) { try { a.focus({ preventScroll: true }); } catch (e) { a.focus(); } }
  }

  /* ---------- вопрос и ответ ---------- */

  function ask(text) {
    var s = st(), q = String(text == null ? '' : text).replace(/\s+/g, ' ').trim();
    if (!q) { D.toast('Введите вопрос или выберите один из примеров'); return; }
    var c = ctx();
    s.q = q;
    s.res = KB.answer(q, c);
    s.rec = null;
    if (!s.res.found) {
      if (!Array.isArray(F.KB_UNANSWERED)) { F.KB_UNANSWERED = []; }
      var rec = KB.unanswered.add(F.KB_UNANSWERED, q, c.nowAbs);
      s.rec = rec ? rec.id : null;
    }
    repaint();
  }

  D.assistOpen = function (prefill) {
    var s = st();
    s.res = null; s.rec = null; s.q = '';
    D.openSheet(sheetHTML(), {
      mount: function (w) {
        var inp = w.querySelector('#as-q');
        if (inp) { inp.addEventListener('keydown', function (ev) { if (ev.key === 'Enter') { ev.preventDefault(); ask(inp.value); } }); }
      }
    });
    if (prefill) { ask(prefill); }
  };

  D.action('kb-open', function () { D.assistOpen(); });
  D.action('kb-ask', function (el) { ask(el.dataset.arg); });
  D.action('kb-send', function () { var inp = document.getElementById('as-q'); ask(inp ? inp.value : ''); });
  D.action('kb-home', function () { var s = st(); s.res = null; s.rec = null; s.q = ''; repaint(); });
  D.action('kb-fwd', function () {
    var s = st(), rec = KB.unanswered.forward(F.KB_UNANSWERED || [], s.rec);
    if (!rec) { return; }
    repaint();
    D.toast('Вопрос передан службе заботы');
  });
  /* кнопки ответа: переход закрывает лист, лист «Как расширить билет» и правило каталога открываются поверх */
  D.action('kb-go', function (el) {
    var route = el.dataset.arg || 'B1';
    D.closeSheet();
    if (location.hash === '#/' + route) { D.rerender(); } else { location.hash = '#/' + route; }
  });
  D.action('kb-upgrade', function (el) {
    D.closeSheet();
    if (D.upgradeSheet) { D.upgradeSheet(el.dataset.arg || ''); }
  });
  D.action('kb-rule', function () {
    D.closeSheet();
    if (D.catalogRuleSheet) { D.catalogRuleSheet(); }
  });
})();
