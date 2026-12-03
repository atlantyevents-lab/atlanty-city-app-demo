/* Компоненты v4 (design/07, раздел 3; бриф qa/v4/W2_BRIEF.md, пакет W2-A).
   Карточка выбора, группа пилюль с «Своё…» и пределом, строка «зачем» с листом
   «Как мы используем эти данные», шапка шага, закреплённая нижняя кнопка с
   подсказкой недостающего, лист фильтров (заготовка волны 3).
   Использование: html = UI4.xxx(...); в mount экрана вызвать UI4.mount(root, handlers).
   Данные «зачем» — FIX.WHY; без FIX.WHY строка «зачем» не рисуется.
   В демо-странице demo/qa/ui4.html (без core.js) работают локальные тост и лист. */
(function () {
  'use strict';

  var D = window.Demo || null;
  function esc(s) {
    return D ? D.esc(s) : String(s == null ? '' : s).replace(/[&<>"']/g,
      function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; });
  }
  function icon(name, cls) {
    if (D) { return D.icon(name, cls); }
    var MINI = {
      info: '<circle cx="12" cy="12" r="8.5"/><path d="M12 11v5M12 7.8h.01"/>',
      check: '<path d="M4.5 12.5l5 5L19.5 7"/>',
      x: '<path d="M6 6l12 12M18 6L6 18"/>',
      plus: '<path d="M12 5v14M5 12h14"/>',
      chevR: '<path d="M9 5l7 7-7 7"/>',
      back: '<path d="M19 12H5M11 6l-6 6 6 6"/>',
      filter: '<path d="M4 5.5h16l-6.2 7.2v5.3l-3.6-1.9v-3.4z"/>',
      dot: '<circle cx="12" cy="12" r="4" fill="currentColor" stroke="none"/>',
      user: '<circle cx="12" cy="8" r="3.6"/><path d="M5 20c.7-3.4 3.4-5.2 7-5.2s6.3 1.8 7 5.2"/>',
      userPlus: '<circle cx="10" cy="8" r="3.4"/><path d="M4 19.5c.6-3.2 3-4.9 6-4.9s5.4 1.7 6 4.9"/><path d="M18.5 8v5.5M21 10.7h-5"/>',
      briefcase: '<rect x="3.5" y="7.5" width="17" height="12" rx="2"/><path d="M9 7.5V6a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v1.5M3.5 12.5h17"/>',
      layers: '<path d="M12 3.5l8.5 4.7-8.5 4.7-8.5-4.7z"/><path d="M4 12.8l8 4.4 8-4.4M4 16.8l8 4.4 8-4.4"/>',
      heart: '<path d="M12 20s-7.5-4.6-7.5-10A4.3 4.3 0 0 1 12 7.3 4.3 4.3 0 0 1 19.5 10c0 5.4-7.5 10-7.5 10z"/>',
      spark: '<path d="M12 3.5l1.7 5 5 1.7-5 1.7L12 17.4l-1.7-5.5-5-1.7 5-1.7z"/><path d="M18.5 15.5l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8z"/>'
    };
    var inner = MINI[name] || MINI.info;
    return '<svg class="ic' + (cls ? ' ' + cls : '') + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + inner + '</svg>';
  }
  function FIX() { return window.FIX || {}; }
  function WHY(id) { var w = FIX().WHY; return (w && w[id]) || null; }

  /* ---------- тост и лист: через ядро, иначе локальные заглушки ---------- */
  function toast(msg, ms) {
    if (D) { D.toast(msg, ms); return; }
    var old = document.querySelector('.u4-toast-fb'); if (old) { old.remove(); }
    var t = document.createElement('div');
    t.className = 'u4-toast-fb';
    t.setAttribute('role', 'status');
    t.textContent = msg;
    t.style.cssText = 'position:fixed;left:50%;bottom:96px;transform:translateX(-50%);z-index:9999;' +
      'background:var(--cover,#1B1512);color:var(--cover-ink,#fff);font:600 13.5px var(--font-text);' +
      'padding:10px 18px;border-radius:999px;box-shadow:0 8px 24px rgba(0,0,0,.3);max-width:86vw;text-align:center';
    document.body.appendChild(t);
    setTimeout(function () { t.remove(); }, ms || 3200);
  }
  function sheet(html, mount) {
    /* кнопки внутри листа (data-u4) не всплывают до корня экрана — лист сам их ловит;
       mount(w) вызывается после подключения обработчика, w — .sheet-wrap (ядро) или обёртка (заглушка) */
    function boot(w) {
      w.addEventListener('click', function (ev) {
        var t = ev.target.closest ? ev.target.closest('[data-u4]') : null;
        if (!t) { return; }
        var a = t.getAttribute('data-u4');
        if (a === 'sheet-close') { closeSheet(); }
        else if ((a === 'fsheet-reset' || a === 'fsheet-apply') && typeof w._u4fsheet === 'function') { w._u4fsheet(a.slice(7)); }
      });
      if (mount) { mount(w); }
    }
    if (D) { D.openSheet(html, { mount: boot }); return; }
    var old = document.querySelector('.u4-sheet-fb'); if (old) { old.remove(); }
    var w = document.createElement('div');
    w.className = 'u4-sheet-fb';
    w.innerHTML = '<div class="u4-sheet-fb-scrim" data-u4="sheet-close"></div>' +
      '<div class="sheet" role="dialog" aria-modal="true" style="position:fixed;left:50%;bottom:0;transform:translateX(-50%);' +
      'width:min(430px,100vw);max-height:85%;overflow-y:auto;background:var(--dlg-bg,#fff);color:var(--ink);' +
      'border-radius:20px 20px 0 0;padding:18px 20px calc(18px + env(safe-area-inset-bottom,0px));z-index:9998">' + html + '</div>';
    document.body.appendChild(w);
    boot(w);
  }
  function closeSheet() { if (D) { D.closeSheet(); } var f = document.querySelector('.u4-sheet-fb'); if (f) { f.remove(); } }

  /* ---------- строка «зачем» и лист «Как мы используем эти данные» ---------- */
  /* Лист строится из FIX.WHY (RW-ONB-03): поле, зачем, где используется, кто видит, как удалить. */
  function whySheetHTML(id) {
    var w = WHY(id);
    if (!w) { return '<div class="sheet-title">Как мы используем эти данные</div><div class="cap">Сведения о поле пока не заполнены.</div>'; }
    var row = function (k, v) { return '<div class="u4-whyrow"><div class="k">' + esc(k) + '</div><div class="v">' + esc(v) + '</div></div>'; };
    return '<div class="u4-whysheet">' +
      '<div class="sheet-title">Как мы используем эти данные</div>' +
      '<div class="u4-whylead">' + esc(w.field) + '</div>' +
      '<div class="u4-whysub">' + esc(w.why) + '</div>' +
      '<div class="u4-whyrows">' +
      row('Зачем', w.why) +
      row('Где используется', w.usedIn) +
      row('Кто видит', w.whoSees) +
      row('Как удалить', w.howDelete) +
      '</div>' +
      '<button class="btn btn-primary btn-block" data-u4="sheet-close">Понятно</button></div>';
  }
  /* строка «зачем» под заголовком раздела: одна-две строки, нажатие открывает лист */
  function why(id) {
    var w = WHY(id);
    if (!w) { return ''; }
    return '<button type="button" class="u4-why" data-u4="why" data-arg="' + esc(id) + '" aria-haspopup="dialog">' +
      icon('info') + '<span>Зачем: ' + esc(w.why) + '</span></button>';
  }

  /* ---------- карточка выбора ---------- */
  /* o: {group, id, ic, title, sub, on, off, disabled, attr} → role=checkbox, aria-checked */
  function card(o) {
    o = o || {};
    var cls = 'u4-card' + (o.on ? ' on' : '') + (o.off ? ' off' : '');
    return '<button type="button" class="' + cls + '" role="checkbox" aria-checked="' + (o.on ? 'true' : 'false') + '"' +
      (o.disabled ? ' disabled aria-disabled="true"' : '') +
      ' data-u4-card="' + esc(o.group || '') + '|' + esc(o.id || '') + '"' + (o.attr || '') + '>' +
      '<span class="u4-card-ic">' + icon(o.ic || 'dot') + '</span>' +
      '<span class="u4-card-t">' + esc(o.title) + '</span>' +
      (o.sub ? '<span class="u4-card-s">' + esc(o.sub) + '</span>' : '') +
      '<span class="u4-card-ck" aria-hidden="true">' + icon('check') + '</span></button>';
  }
  /* сетка карточек со счётчиком «N из M» над ней; o.max — предел, o.count — текущее число */
  function cards(o) {
    o = o || {};
    var head = '';
    if (o.max != null) {
      head = '<div class="u4-count">Выбрано <b>' + (o.count == null ? 0 : o.count) + '</b> из ' + o.max + '</div>';
    }
    return head + '<div class="u4-cgrid" role="group" aria-label="' + esc(o.label || '') + '">' +
      (o.items || []).map(function (it) { return card(it); }).join('') + '</div>';
  }

  /* ---------- группа пилюль выбора ---------- */
  /* o: {id(группа), title, items:[{id,label,on,disabled}], max, count, custom:{label,value,maxLen,on,hint}} */
  function pills(o) {
    o = o || {};
    var gid = o.id || '';
    var head = '<div class="u4-pg-head">' +
      (o.title ? '<span class="u4-pg-t">' + esc(o.title) + '</span>' : '<span></span>') +
      (o.max != null ? '<span class="u4-pg-n">Выбрано ' + (o.count == null ? 0 : o.count) + ' из ' + o.max + '</span>' : '') +
      '</div>';
    var ps = (o.items || []).map(function (p) {
      return '<button type="button" class="u4-pill' + (p.on ? ' on' : '') + '" role="checkbox" aria-checked="' + (p.on ? 'true' : 'false') + '"' +
        (p.disabled ? ' disabled aria-disabled="true"' : '') +
        ' data-u4-pill="' + esc(gid) + '|' + esc(p.id) + '">' +
        '<span class="u4-pill-ck" aria-hidden="true">' + icon('check') + '</span>' + esc(p.label) + '</button>';
    }).join('');
    var cust = '';
    if (o.custom) {
      var c = o.custom;
      cust = '<div class="u4-custom">' +
        '<button type="button" class="u4-custom-btn' + (c.on ? ' on' : '') + '" data-u4-custom="' + esc(gid) + '" aria-expanded="' + (c.on ? 'true' : 'false') + '">' +
        icon('plus') + esc(c.label || 'Своё…') + '</button>' +
        (c.on ? '<input type="text" data-u4-custom-input="' + esc(gid) + '" maxlength="' + (c.maxLen || 40) + '" value="' + esc(c.value || '') + '" placeholder="' + esc(c.placeholder || 'Своё значение') + '" aria-label="' + esc(c.label || 'Своё значение') + '">' : '') +
        (c.hint ? '<div class="u4-custom-hint">' + esc(c.hint) + '</div>' : '') +
        '</div>';
    }
    return '<div class="u4-pgroup" role="group" aria-label="' + esc(o.title || gid) + '">' + head +
      '<div class="u4-pills">' + ps + '</div>' + cust + '</div>';
  }

  /* ---------- шапка шага ---------- */
  /* o: {back:'A4'|act, step, total, title, sub, skip:{label, act|go}} — полоса 4 px, «Шаг N из M» */
  function stepHead(o) {
    o = o || {};
    var pct = o.total ? Math.round((o.step / o.total) * 100) : 0;
    var backAttr = o.backAct ? 'data-act="' + esc(o.backAct) + '"' : 'data-go="' + esc(o.back || '') + '"';
    var skip = '';
    if (o.skip) {
      skip = o.skip.go
        ? '<button type="button" class="u4-skip" data-go="' + esc(o.skip.go) + '">' + esc(o.skip.label || 'Пропустить') + '</button>'
        : '<button type="button" class="u4-skip" data-act="' + esc(o.skip.act) + '">' + esc(o.skip.label || 'Пропустить') + '</button>';
    }
    return '<div class="u4-stephead">' +
      '<div class="u4-stephead-top">' +
      '<button type="button" class="u4-back" ' + backAttr + ' aria-label="Назад">' + icon('back') + '</button>' +
      '<div class="u4-prog" role="progressbar" aria-valuemin="1" aria-valuemax="' + (o.total || 1) + '" aria-valuenow="' + (o.step || 1) + '" aria-label="Шаг ' + (o.step || 1) + ' из ' + (o.total || 1) + '"><i style="width:' + pct + '%"></i></div>' +
      '</div>' +
      '<div class="u4-stepmeta"><span class="u4-stepno">Шаг ' + (o.step || 1) + ' из ' + (o.total || 1) + '</span>' + skip + '</div>' +
      (o.title ? '<div class="u4-steptitle">' + esc(o.title) + '</div>' : '') +
      (o.sub ? '<div class="u4-stepsub">' + esc(o.sub) + '</div>' : '') +
      '</div>';
  }

  /* ---------- нижняя кнопка шага ---------- */
  /* o: {label, go(экран)|act, disabled, missing:[строки], hint, back:{label,act|go}}
     Неактивна до минимума; нажатие на неактивную — тост «чего не хватает» (≤2 пункта + «и ещё N»). */
  function stepFoot(o) {
    o = o || {};
    var missAttr = '';
    var btn;
    if (o.disabled) {
      /* неактивна, но нажимается: вместо перехода — тост «чего не хватает» (≤2 пункта + «и ещё N») */
      missAttr = ' data-u4="miss"' + (o.missing && o.missing.length ? ' data-miss="' + esc(o.missing.slice(0, 5).join('|')) + '"' : '');
      btn = '<button type="button" class="btn btn-primary btn-block" aria-disabled="true"' + missAttr + '>' + esc(o.label || 'Далее') + '</button>';
    } else if (o.act) {
      btn = '<button type="button" class="btn btn-primary btn-block" data-act="' + esc(o.act) + '">' + esc(o.label || 'Далее') + '</button>';
    } else {
      btn = '<button type="button" class="btn btn-primary btn-block" data-go="' + esc(o.go || '') + '">' + esc(o.label || 'Далее') + '</button>';
    }
    var back = '';
    if (o.back) {
      back = o.back.go
        ? '<button type="button" class="u4-foot-back" data-go="' + esc(o.back.go) + '">' + esc(o.back.label || 'Назад') + '</button>'
        : '<button type="button" class="u4-foot-back" data-act="' + esc(o.back.act) + '">' + esc(o.back.label || 'Назад') + '</button>';
    }
    var hint = o.hint ? '<div class="u4-foot-hint">' + esc(o.hint) + '</div>' : '';
    return '<div class="u4-foot"><div class="u4-foot-row">' + back + '<div style="flex:1;min-width:0">' + btn + '</div></div>' + hint + '</div>';
  }
  function missToast(listAttr) {
    var parts = String(listAttr || '').split('|').filter(Boolean);
    if (!parts.length) { return; }
    var shown = parts.slice(0, 2).join(', ');
    var rest = parts.length - 2;
    toast('Сначала заполните: ' + shown + (rest > 0 ? ' и ещё ' + rest : ''), 3400);
  }

  /* ---------- лист фильтров (заготовка волны 3) ---------- */
  /* o: {title, applied:[подписи], sections:[{title, items:[{id,label,on}]}], apply:{label:'Показать N', act|go}, reset:{act}}
     Закрытие без применения не меняет фильтры; «Сбросить» снимает всё. Поведение данных — у экранов волны 3. */
  function filterSheet(o) {
    o = o || {};
    var applied = (o.applied || []).map(function (c) {
      return '<span class="chip on">' + esc(c) + '</span>';
    }).join('');
    var secs = (o.sections || []).map(function (s) {
      return '<div class="u4-pgroup"><div class="u4-pg-head"><span class="u4-pg-t">' + esc(s.title) + '</span></div>' +
        '<div class="u4-pills">' + (s.items || []).map(function (p) {
          return '<button type="button" class="u4-pill' + (p.on ? ' on' : '') + '" role="checkbox" aria-checked="' + (p.on ? 'true' : 'false') + '" data-u4-fpill="' + esc(s.id || '') + '|' + esc(p.id) + '">' +
            '<span class="u4-pill-ck" aria-hidden="true">' + icon('check') + '</span>' + esc(p.label) +
            (p.note ? '<i class="u4-pill-note">' + esc(p.note) + '</i>' : '') + '</button>';
        }).join('') + '</div></div>';
    }).join('');
    var applyBtn = o.apply && o.apply.act
      ? '<button type="button" class="btn btn-primary u4-fsheet-apply" data-act="' + esc(o.apply.act) + '">' + esc(o.apply.label || 'Показать') + '</button>'
      : '<button type="button" class="btn btn-primary u4-fsheet-apply" data-u4="fsheet-apply">' + esc((o.apply && o.apply.label) || 'Показать') + '</button>';
    var resetBtn = '<button type="button" class="u4-fsheet-reset" data-u4="fsheet-reset">' + esc((o.reset && o.reset.label) || 'Сбросить') + '</button>';
    return '<div class="u4-fsheet">' +
      '<div class="u4-fsheet-head"><div class="sheet-title" style="margin:0">' + esc(o.title || 'Фильтры') + '</div>' +
      '<button type="button" class="icon-btn" data-u4="sheet-close" aria-label="Закрыть">' + icon('x') + '</button></div>' +
      '<div class="u4-fsheet-chips">' + applied + '</div>' +
      '<div class="u4-fsheet-body">' + secs + '</div>' +
      '<div class="u4-fsheet-foot">' + resetBtn + applyBtn + '</div></div>';
  }

  /* ---------- пустое состояние ---------- */
  function empty(title, sub) {
    return '<div class="u4-empty"><div class="t">' + esc(title) + '</div>' + (sub ? '<div class="s">' + esc(sub) + '</div>' : '') + '</div>';
  }

  /* ---------- связывание: UI4.mount(root, handlers) ----------
     handlers:
       onCard(group, id, on)      — карточка выбора переключена (on — новое состояние)
       onPill(group, id, on)      — пилюля переключена
       onFpill(sec, id, on)       — пилюля внутри листа фильтров
       onCustom(group, on)        — «Своё…» открыто/закрыто
       onCustomInput(group, v)    — ввод в поле «Своё…»
       canAdd(group) → bool       — предел: false → тост «Можно выбрать не больше N» и без onCard
       limitText(group) → str     — текст предела для тоста (по умолчанию «Можно выбрать не больше N»)
       onWhy(id)                  — строка «зачем» (по умолчанию открывает лист FIX.WHY)
       onMiss(list)               — нажатие на неактивную нижнюю кнопку (по умолчанию тост) */
  function mount(root, h) {
    h = h || {};
    if (!root || !root.addEventListener) { return; }
    root.addEventListener('click', function (ev) {
      var t = ev.target.closest ? ev.target.closest('[data-u4-card],[data-u4-pill],[data-u4-custom],[data-u4-fpill],[data-u4="why"],[data-u4="miss"],[data-u4="sheet-close"],[data-u4="fsheet-reset"],[data-u4="fsheet-apply"]') : null;
      if (!t) { return; }
      if (t.hasAttribute('data-u4-card')) {
        var kv = t.getAttribute('data-u4-card').split('|');
        var group = kv[0], id = kv[1];
        var on = t.getAttribute('aria-checked') !== 'true';
        if (on && h.canAdd && h.canAdd(group) === false) {
          toast(h.limitText ? h.limitText(group) : 'Можно выбрать не больше допустимого', 2600);
          return;
        }
        if (h.onCard) { h.onCard(group, id, on, t); }
        return;
      }
      if (t.hasAttribute('data-u4-pill')) {
        var pk = t.getAttribute('data-u4-pill').split('|');
        var pon = t.getAttribute('aria-checked') !== 'true';
        if (pon && h.canAdd && h.canAdd(pk[0]) === false) {
          toast(h.limitText ? h.limitText(pk[0]) : 'Можно выбрать не больше допустимого', 2600);
          return;
        }
        if (h.onPill) { h.onPill(pk[0], pk[1], pon, t); }
        return;
      }
      if (t.hasAttribute('data-u4-custom')) {
        if (h.onCustom) { h.onCustom(t.getAttribute('data-u4-custom'), t); }
        return;
      }
      if (t.hasAttribute('data-u4-fpill')) {
        var fk = t.getAttribute('data-u4-fpill').split('|');
        if (h.onFpill) { h.onFpill(fk[0], fk[1], t.getAttribute('aria-checked') !== 'true', t); }
        return;
      }
      if (t.getAttribute('data-u4') === 'why') {
        var wid = t.getAttribute('data-arg');
        if (h.onWhy) { h.onWhy(wid); } else { sheet(whySheetHTML(wid)); }
        return;
      }
      if (t.getAttribute('data-u4') === 'miss') {
        if (h.onMiss) { h.onMiss(t.getAttribute('data-miss')); } else { missToast(t.getAttribute('data-miss')); }
        return;
      }
      if (t.getAttribute('data-u4') === 'sheet-close') { closeSheet(); return; }
      if (t.getAttribute('data-u4') === 'fsheet-reset' || t.getAttribute('data-u4') === 'fsheet-apply') {
        if (h.onFsheet) { h.onFsheet(t.getAttribute('data-u4').slice(7)); }
      }
    });
    root.addEventListener('input', function (ev) {
      var t = ev.target.closest ? ev.target.closest('[data-u4-custom-input]') : null;
      if (t && h.onCustomInput) { h.onCustomInput(t.getAttribute('data-u4-custom-input'), t.value); }
    });
    /* клавиатура: Enter/Space на помеченных data-a11y работает через ядро; нативные button — сами */
  }

  window.UI4 = {
    esc: esc, icon: icon, toast: toast, sheet: sheet, closeSheet: closeSheet,
    why: why, whySheetHTML: whySheetHTML, WHY: WHY,
    card: card, cards: cards, pills: pills,
    stepHead: stepHead, stepFoot: stepFoot, missToast: missToast,
    filterSheet: filterSheet, empty: empty, mount: mount
  };
})();
