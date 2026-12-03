/* Знакомство v4 (intro): сообщение без ресурсов (полоса L2).
   Правила: tz/dev/DEV_05_BUSINESS_RULES.md, 4.1 (два вида обращения) и 4.4 (лимиты); RW-MEET-01 («Знакомство не создаёт бронь»), RW-MEET-07;
   API-MEETINGS-01 (tz/dev/DEV_03_API.md). Договор сигнатур: qa/v4/LOGIC_API.md, раздел 3.
   Знакомство ничего не бронирует и не блокирует: ни окон, ни столов, ни мягких удержаний. Чатов нет (D-30, D-33): адресат отвечает коротким
   сообщением внутри карточки либо отказывает; перевод в заявку на встречу — обычный createRequest с источником intro (модуль meet.js).
   Состояния: sent → read → replied | declined (DEV-05 4.1). Состояние — тот же объект st, что у meet.js (поле st.intros), сериализуемый.

   Лимиты общие с заявками, но не все:
   - «одному адресату в сутки» (meet.same_recipient_per_day) считает и знакомства, и заявки от отправителя к адресату;
   - пауза после отказа (meet.after_decline_pause_h) действует и после отклонённого знакомства;
   - ответ адресата (reply) открывает канал пары: ответившее знакомство в суточный счёт заявки отправителя знакомства не входит, и он
     может предложить встречу тому же адресату в те же сутки; отказ (decline) и молчание канал не открывают, а для нового знакомства
     ответившее знакомство считается как раньше (вид обращения kind в meet.contactCheck);
   - счётчик «ожидающих исходящих» (meet.outbound_pending_max) знакомства не учитывает (договор L2; в DEV-05 4.1 сказано «общий лимит
     исходящих с заявками», расхождение записано в отчёте).
   Проверки доступа и лимитов делает meet.contactCheck (одна реализация для заявок и знакомств). Бизнес-отказы возвращают { ok: false, code }. */
(function () {
  'use strict';
  var FIX = window.FIX = window.FIX || {};
  var L = FIX.logic = FIX.logic || {};

  /* контекст знакомства (DEV-02, 2.7: meetings.intro.context_kind) */
  var CONTEXT_KINDS = ['card', 'request', 'coffee', 'feed', 'scan', 'product'];

  function M() {
    if (!L.meet || !L.meet.core) { throw new Error('logic.intro: сначала подключите demo/js/logic/meet.js'); }
    return L.meet;
  }
  function needSt(st, who) {
    if (!st || !Array.isArray(st.intros)) { throw new Error('logic.intro.' + who + ': нужно состояние meet.createState(...)'); }
  }
  function trimText(x) { return typeof x === 'string' ? x.trim() : ''; }

  /* send(st, { from, to, reason, context?: { kind, id? | postId? }, now, idempotencyKey?, params? }) → { ok, intro } либо отказ:
     validation_failed (причина, контекст, сам себе), blocked, not_accepting, paused_after_decline, limit_recipient_day.
     Повтор с тем же idempotencyKey возвращает то же знакомство (duplicate: true), другое тело — idempotency_conflict. */
  function send(st, spec) {
    needSt(st, 'send');
    if (!spec) { throw new Error('logic.intro.send: нужны параметры знакомства'); }
    var core = M().core, now = spec.now;
    core.needNow(now, 'intro.send');
    var from = spec.from, to = spec.to;
    if (typeof from !== 'string' || !from || typeof to !== 'string' || !to) {
      throw new Error('logic.intro.send: from и to — идентификаторы людей');
    }
    var params = core.pickParams(spec);
    var ctx = spec.context == null ? { kind: 'card' } : spec.context;
    /* идентификатор объекта контекста: id, а из ленты (feed.respond) он приходит как postId */
    var ctxId = ctx && ctx.id != null ? ctx.id : (ctx && ctx.postId != null ? ctx.postId : null);
    var reason = trimText(spec.reason);
    var idemKey = null, sig = null;
    if (spec.idempotencyKey != null) {
      idemKey = 'in|' + from + '|' + spec.idempotencyKey;
      sig = JSON.stringify([to, reason, ctx.kind, ctxId == null ? null : String(ctxId)]);
      var prev = st.idem[idemKey];
      if (prev) {
        if (prev.sig !== sig) { return core.fail('idempotency_conflict'); }
        return { ok: true, intro: core.find(st.intros, prev.id), duplicate: true };
      }
    }
    var fields = {};
    if (!reason) { fields.reason = 'empty'; }
    else if (reason.length > params.get('meet.reason_max_chars')) { fields.reason = 'too_long'; }
    if (from === to) { fields.to = 'self'; }
    if (!ctx || CONTEXT_KINDS.indexOf(ctx.kind) < 0) { fields.context = 'unknown'; }
    if (Object.keys(fields).length) { return core.fail('validation_failed', { fields: fields }); }

    var chk = M().contactCheck(st, from, to, now, { params: params, outbound: false, kind: 'intro' });
    if (!chk.ok) { return chk; }

    var intro = {
      id: core.newId(st, 'in'), from: from, to: to, reason: reason,
      context: ctxId != null ? { kind: ctx.kind, id: String(ctxId) } : { kind: ctx.kind },
      state: 'sent', createdAt: now, readAt: null, repliedAt: null, declinedAt: null, reply: null
    };
    st.intros.push(intro);
    if (idemKey) { st.idem[idemKey] = { id: intro.id, sig: sig }; }
    var ev = { introId: intro.id, fromPersonId: from, toPersonId: to, contextKind: ctx.kind, state: 'sent' };
    if (ctxId != null) { ev.contextId = String(ctxId); }
    core.pushEvent(st, 'intro.sent', now, ev);
    return { ok: true, intro: intro };
  }

  /* общий вход для ответов адресата: знакомство есть, действует адресат, оно ещё не закрыто (open: true — закрытое тоже допустимо) */
  function gate(st, id, by, who, open) {
    needSt(st, who);
    var core = M().core, i = core.find(st.intros, id);
    if (!i) { return core.fail('not_found'); }
    if (by != null && by !== i.to) { return core.fail('forbidden'); }
    if (!open && (i.state === 'replied' || i.state === 'declined')) { return core.fail('invalid_state', { state: i.state }); }
    return { ok: true, intro: i };
  }

  /* read(st, id, { by?, now }): адресат открыл знакомство (sent → read); повторное открытие, в том числе уже закрытого ответом или отказом, ничего не меняет */
  function read(st, id, opts) {
    opts = opts || {};
    var g = gate(st, id, opts.by, 'read', true);
    if (!g.ok) { return g; }
    if (g.intro.state === 'sent') {
      g.intro.state = 'read';
      g.intro.readAt = M().core.isNum(opts.now) ? opts.now : null;
    }
    return { ok: true, intro: g.intro };
  }
  /* reply(st, id, { by?, text, now }): короткий ответ внутри карточки (до meet.reason_max_chars знаков), sent | read → replied */
  function reply(st, id, opts) {
    opts = opts || {};
    var core = M().core, now = opts.now;
    core.needNow(now, 'intro.reply');
    var g = gate(st, id, opts.by, 'reply');
    if (!g.ok) { return g; }
    var text = trimText(opts.text);
    if (!text) { return core.fail('validation_failed', { fields: { text: 'empty' } }); }
    if (text.length > core.pickParams(opts).get('meet.reason_max_chars')) { return core.fail('validation_failed', { fields: { text: 'too_long' } }); }
    var i = g.intro;
    if (i.readAt == null) { i.readAt = now; }
    i.state = 'replied'; i.repliedAt = now; i.reply = text;
    var ev = { introId: i.id, fromPersonId: i.from, toPersonId: i.to, contextKind: i.context.kind, state: 'replied' };
    if (i.context.id != null) { ev.contextId = i.context.id; }
    core.pushEvent(st, 'intro.replied', now, ev);
    return { ok: true, intro: i };
  }
  /* decline(st, id, { by?, now }): отказ адресата, sent | read → declined; включает паузу meet.after_decline_pause_h для этой пары */
  function decline(st, id, opts) {
    opts = opts || {};
    var core = M().core, now = opts.now;
    core.needNow(now, 'intro.decline');
    var g = gate(st, id, opts.by, 'decline');
    if (!g.ok) { return g; }
    var i = g.intro;
    if (i.readAt == null) { i.readAt = now; }
    i.state = 'declined'; i.declinedAt = now;
    core.pushEvent(st, 'intro.declined', now, { introId: i.id, fromPersonId: i.from, toPersonId: i.to });
    return { ok: true, intro: i };
  }
  /* box(st, personId) → { in: [...], out: [...] }: входящие и исходящие знакомства, новые сверху */
  function box(st, personId) {
    needSt(st, 'box');
    /* порядок создания в массиве — устойчивый признак «новее» при равном времени */
    function pick(side) {
      return st.intros.map(function (i, n) { return { i: i, n: n }; })
        .filter(function (x) { return x.i[side] === personId; })
        .sort(function (a, b) { return b.i.createdAt - a.i.createdAt || b.n - a.n; })
        .map(function (x) { return x.i; });
    }
    return { 'in': pick('to'), out: pick('from') };
  }

  L.intro = { send: send, read: read, reply: reply, decline: decline, box: box, CONTEXT_KINDS: CONTEXT_KINDS };
})();
