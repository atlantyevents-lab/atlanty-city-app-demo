/* Блок G — встречи v4. Экраны G1…G11 на состоянии FIX.S4.meet (модуль FIX.logic.meet:
   заявки sent→opened→accepted/declined/expired/cancelled, встречи scheduled→held/noshow/cancelled,
   «Свободен сейчас», кофе) и знакомствах FIX.logic.intro внутри того же состояния.
   Не-person брони старого хранилища (стенд экспонента mt2, ментор mt3) показаны как legacy-ветки.
   Общие помощники — window.PPLUI (js/screens/F.js, подключается раньше). */
(function () {
  'use strict';
  const D = window.Demo, F = window.FIX, P = F.PPL, S = P.store, U = window.PPLUI;
  const M = F.MEET4 || null;
  const { esc, icon, paren, tag, tariffTag, avatar } = D;
  const plural = D.plural;
  const { routeParam, backOf, autosize, pathBtnPerson, range, confirmSheet, sumRow, linksRail, SEG, MST, MST_CLS, mstOf, SRC, sees, when, dateOf, meetWho } = U;
  const person = id => F.person(id);
  const TT = () => F.logic.time;
  const st4 = () => F.S4 && F.S4.meet;
  const cap1 = s => s ? s.charAt(0).toUpperCase() + s.slice(1) : s;

  /* abs минута → '27.02, 13:30' */
  function absText(a) { const p = TT().parse(a); return P.dayWord(p.day) + ', ' + p.time; }
  function absHM(a) { return TT().hhmm(a); }

  /* ---- чтение состояния ---- */
  function reqEntry(id) {
    if (!M) { return null; }
    return M.requests('in').concat(M.requests('out')).filter(x => x.id === id)[0] || null;
  }
  function meetEntry(id) { return M ? M.meetings().filter(x => x.id === id)[0] || null : null; }
  function introEntry(id) {
    if (!M) { return null; }
    return M.intros('in').concat(M.intros('out')).filter(x => x.id === id)[0] || null;
  }
  /* единый поиск: встреча meet.js → {kind:'m4',v}; не-person бронь → {kind:'legacy',m}; заявка → {kind:'req',v} */
  function findAny(id) {
    var v = meetEntry(id); if (v) { return { kind: 'm4', v: v }; }
    var m = P.meet(id); if (m) { return { kind: 'legacy', m: m }; }
    var r = reqEntry(id); if (r) { return { kind: 'req', v: r }; }
    return null;
  }
  function otherId(x) { return x && x.other != null ? x.other : null; }
  function whoCard4(pid) {
    const p = person(pid);
    if (!p) { return ''; }
    return '<button class="ppl-who" data-go="F2/' + pid + '">' + avatar(p.name, 'sm') + '<span class="grow"><span class="r-title">' + esc(p.name) + '</span><span class="r-sub">' + esc(p.role) + ' · ' + esc(p.company) + '</span></span>' + tariffTag(p.tariff) + icon('chevR') + '</button>';
  }
  /* окно заявки {start,end,mode,spaceId,tableNo} → '27.02… нет — dayWord, время · место' */
  function winDesc(w) {
    if (!w) { return ''; }
    var t = M.whenText(w.start, w.end);
    if (w.mode === 'table') { return t + ' · ' + M.spaceName(w.spaceId || '') + (w.tableNo != null ? ', стол ' + w.tableNo : ''); }
    return t + ' · по месту';
  }
  function reqRow(v) {
    return '<button class="ppl-meet" data-go="G3/' + v.id + '"><span class="tm">' + esc(v.when ? v.when.time.split('–')[0] : '') + '<small>' + esc(v.when ? v.when.dayWord : '') + '</small></span>' +
      '<span class="grow"><span class="r-title">' + esc(v.whoName) + '</span><span class="r-sub">' + esc(v.windows > 1 ? v.windows + ' варианта · ' + v.status : v.status) + '</span>' +
      '<span class="ppl-st ' + (v.open ? 'wait' : (v.state === 'accepted' ? 'ok' : 'wait')) + '">' + esc(v.status) + '</span></span>' + icon('chevR') + '</button>';
  }
  function introRow(x) {
    const dw = x.createdAt ? P.dayWord(TT().dayOf(x.createdAt)) : '';
    return '<button class="ppl-meet" data-go="F4"><span class="tm"><small>' + esc(dw) + '</small></span>' +
      '<span class="grow"><span class="r-title">' + esc(x.whoName) + '</span><span class="r-sub">знакомство · ' + esc(x.status) + '</span>' +
      '<span class="ppl-st ' + (x.state === 'replied' ? 'ok' : 'wait') + '">' + esc(x.state === 'replied' ? 'ответ' : 'новое') + '</span></span>' + icon('chevR') + '</button>';
  }
  function meetRow4(v) {
    const w = v.when;
    return '<button class="ppl-meet" data-go="' + (v.gather ? 'Q5/' + v.gather.id : 'G4/' + v.id) + '"><span class="tm">' + esc(w.time.split('–')[0]) + '<small>' + esc(w.dayWord) + '</small></span>' +
      '<span class="grow"><span class="r-title">' + esc(v.whoName) + '</span><span class="r-sub">' + esc(v.place) + '</span>' +
      '<span class="ppl-st ' + v.statusCls + '">' + esc(v.status) + '</span></span>' + icon('chevR') + '</button>';
  }
  /* стол без брони: приглашения и ожидание ответов; после брони стол приходит обычной встречей */
  function gatherRow(gt) {
    const GT = FIX.GATHER, w0 = gt.windows[0], w = M.whenOf(w0.start, w0.end), who = gt.initiatorId === 'me' ? 'Вы собираете стол' : 'Вас приглашает ' + GT.personName(gt.initiatorId);
    return '<button class="ppl-meet" data-go="Q5/' + gt.id + '"><span class="tm">' + esc(w.time.split('–')[0]) + '<small>' + esc(w.dayWord) + '</small></span>' +
      '<span class="grow"><span class="r-title">Стол: ' + esc(GT.taskName(gt.task)) + '</span><span class="r-sub">' + esc(who) + ' · ' + esc(GT.zoneName(gt.zone)) + '</span>' +
      '<span class="ppl-st ' + (gt.state === 'open' ? 'wait' : 'no') + '">' + esc(GT.STATE[gt.state] || gt.state) + '</span></span>' + icon('chevR') + '</button>';
  }
  function meetRowLegacy(m) {
    const w = meetWho(m);
    return '<button class="ppl-meet" data-go="G4/' + m.id + '"><span class="tm">' + esc(m.start) + '<small>' + esc(P.dayWord(m.day)) + '</small></span>' +
      '<span class="grow"><span class="r-title">' + esc(w.name) + '</span><span class="r-sub">' + esc(m.place) + '</span>' +
      '<span class="ppl-st ' + MST_CLS[m.status] + '">' + esc(mstOf(m)) + '</span></span>' + icon('chevR') + '</button>';
  }

  /* ================= G1 «Встречи: хаб» ================= */

  D.register('G1', {
    tab: 'F1',
    meta: {
      title: 'G1 · Встречи',
      role: 'Гость, участник',
      fr: ['FR-MEET-01', 'FR-MEET-09', 'FR-MEET-15', 'FR-PPL-11'],
      ac: ['AC-MEET-11', 'AC-PPL-07'],
      what: [
        'Мои встречи и заявки на встречи (модель meet.*): запланированные, состоявшиеся, отменённые; входящие заявки и знакомства; исходящие в ожидании.'
      ],
      rules: [
        'Время и место фиксируются при подтверждении; отмена любой стороной до срока (FR-MEET-05).',
        'Окна и столы подбирает система из свободных окон обеих сторон и свободных столов пространств (D-55).'
      ],
      depends: ['D-36', 'D-55']
    },
    html() {
      if (M) { M.tick(); }
      const ms = M ? M.meetings() : [];
      const todayN = (FIX.NOW && FIX.NOW.day) || '27.02';
      const sched = ms.filter(x => x.state === 'scheduled');
      const live = sched.concat(M ? M.legacyMeetings().filter(m => m.status === 'confirmed') : []);
      const today = sched.filter(x => x.when.day === todayN).length +
        (M ? M.legacyMeetings().filter(m => m.status === 'confirmed' && m.day === todayN).length : 0);
      const reqsIn = M ? M.requestsIn().filter(x => x.live) : [];
      const intros = M ? M.introsIn().filter(x => x.state === 'sent' || x.state === 'read') : [];
      const incoming = reqsIn.length + intros.length;
      const pending = M ? M.pendingOut() : { count: 0, max: 5 };
      const youAg = S.agreements.filter(a => a.status === 'you').length;
      const spaces = M ? M.spaces() : [];
      const rows = [], pastRows0 = [];
      sched.forEach(v => rows.push({ k: v.when.startAbs, h: meetRow4(v) }));
      (M ? M.legacyMeetings().filter(m => m.status === 'confirmed') : []).forEach(m => rows.push({ k: 1e12, h: meetRowLegacy(m) }));
      /* «Собрать стол» (пилот, флаг gather_table): ждущие ответа столы; без флага строк нет */
      if (FIX.GATHER) { FIX.GATHER.rows(gt => ({ k: FIX.GATHER.windowStart(gt), h: gatherRow(gt), st: gt.state })).forEach(r => { if (r.st === 'open') rows.push(r); else pastRows0.push(r); }); }
      rows.sort((a, b) => a.k - b.k);
      const pastRows = pastRows0.slice();
      ms.filter(x => x.state !== 'scheduled').forEach(v => pastRows.push({ k: v.when.startAbs, h: meetRow4(v) }));
      (M ? M.legacyMeetings().filter(m => m.status !== 'confirmed') : []).forEach(m => pastRows.push({ k: 0, h: meetRowLegacy(m) }));
      pastRows.sort((a, b) => b.k - a.k);
      return '<div class="scr">' +
        D.head({ eyebrow: esc(F.NOW.dateLong), title: 'Встречи', sub: 'Окна, заявки, договорённости', paren: paren('окна по 30 минут') }) +
        D.segbar(SEG, 'G1') + linksRail() +
        '<div class="ppl-body">' +
        '<div class="ppl-kpis"><div class="kpi-cell"><div class="k">Сегодня</div><div class="v">' + today + '</div></div>' +
        '<div class="kpi-cell"><div class="k">Входящие</div><div class="v">' + incoming + '</div></div>' +
        '<div class="kpi-cell"><div class="k">Ожидают</div><div class="v">' + pending.count + '</div></div></div>' +
        '<div class="ppl-sec">Мои встречи<button class="more" data-go="F1">К людям</button></div>' +
        (rows.length ? '<div class="ppl-box">' + rows.map(r => r.h).join('') + '</div>' :
          '<div class="card ppl-empty"><div class="e-title">Ближайших встреч нет</div><div class="e-text">Откройте карточку человека и отправьте заявку на встречу.</div><button class="btn btn-secondary btn-sm" data-go="F1">К участникам</button></div>') +
        (pastRows.length ? '<div class="ppl-sec">Прошедшие и отменённые</div><div class="ppl-box">' + pastRows.map(r => r.h).join('') + '</div>' : '') +
        (reqsIn.length || intros.length ? '<div class="ppl-sec">Входящие</div><div class="ppl-box">' +
          reqsIn.map(reqRow).join('') + intros.map(introRow).join('') + '</div>' : '') +
        '<div class="ppl-sec">Пространства встреч</div>' +
        spaces.map(sp => '<div class="ppl-space"><span class="h"><span class="t">' + esc(sp.name) + '</span>' + tag(sp.access || 'все участники') + '</span>' +
          '<span class="d">' + esc(sp.desc || '') + '</span>' +
          '<span class="m">' + tag('столов: ' + (Array.isArray(sp.tables) ? sp.tables.length : (sp.tables || sp.units || '—'))) + tag('окна по 30 минут') + '</span>' +
          '<span class="go">Окна и заявки' + icon('chevR') + '</span></div>').join('') +
        '<div class="ppl-sec">Быстро</div>' +
        '<div class="ppl-quick">' +
        '<button class="ppl-q" data-go="G2"><b>' + icon('clock') + 'Окна встреч</b><span>свободное время и столы</span></button>' +
        '<button class="ppl-q" data-go="F4"><b>' + icon('inbox') + 'Заявки</b><span>' + (incoming ? incoming + ' ' + plural(incoming, ['новая', 'новые', 'новых']) : 'новых нет') + '</span></button>' +
        '<button class="ppl-q" data-go="G10"><b>' + icon('star') + 'Приглашённый покупатель</b><span>Hosted Buyer</span></button>' +
        '<button class="ppl-q" data-go="G9"><b>' + icon('check') + 'Договорённости</b><span>' + (youAg ? 'ждут вашего ответа: ' + youAg : 'все согласованы') + '</span></button>' +
        '</div>' +
        '<button class="btn btn-ghost btn-block" data-go="F5">Исходящие заявки · ' + pending.count + ' из ' + pending.max + '</button>' +
        '</div></div>';
    }
  });

  /* ================= G2 «Окна встреч» =================
     Браузер свободного времени: выбор человека → окна, которые предложит система (suggest meet.js). */

  function g2People() {
    return (P.COFFEE_PICKS || []).concat(['p12', 'p19', 'p05', 'p14', 'p02']).filter((v, i, a) => a.indexOf(v) === i && person(v)).slice(0, 9);
  }
  function g2Pick(st, pid) {
    if (!pid || !person(pid)) { pid = g2People()[0]; }
    st.who = pid;
    return pid;
  }
  D.register('G2', {
    tab: 'F1',
    meta: {
      title: 'G2 · Окна встреч',
      role: 'Гость, участник',
      fr: ['FR-MEET-01', 'FR-MEET-02', 'FR-MEET-09'],
      ac: ['AC-MEET-03', 'AC-MEET-09'],
      what: [
        'Выбор человека и окна, которое система предложит для встречи: до трёх вариантов с днём, временем и местом (стол нетворкинг-зоны или «по месту»).',
        'Окна проверены на свободное время обеих сторон, занятость встречами и пунктами «Мой путь» и на переезд между залами.'
      ],
      rules: [
        'Система предлагает только окна без пересечений с встречами и принятыми пунктами «Мой путь» обеих сторон.',
        'Продолжение — форма заявки F11: там же можно выбрать другой вариант.'
      ],
      depends: ['параметры MEET', 'матрица переездов']
    },
    html(ctx) {
      const st = ctx.state;
      const pid = g2Pick(st, ctx.param && person(ctx.param) ? ctx.param : st.who);
      const p = person(pid);
      const s = M ? M.suggest(pid) : { windows: [], reason: 'no_windows' };
      const wins = (s && s.windows) || [];
      const chips = g2People().map(id => {
        const q = person(id);
        return '<button class="chip' + (id === pid ? ' on' : '') + '" data-act="g2-who" data-arg="' + id + '">' + esc(q.name.split(' ')[0]) + '</button>';
      }).join('');
      const rows = wins.map((w, i) => {
        const t = M.whenOf(w.start, w.end);
        return '<div class="ppl-res"><div class="ppl-main-row"><span class="ppl-main" style="cursor:default">' + avatar(p.name, 'sm') +
          '<span class="ppl-t"><span class="ppl-name">' + esc(cap1(t.dayWord)) + ', ' + esc(t.time) + '</span><span class="ppl-role">' + esc(winDesc(w)) + '</span></span></span></div>' +
          '<div class="ppl-acts" style="padding-left:0"><button class="btn btn-secondary btn-sm" data-go="F11/' + pid + '">Выбрать это окно</button></div></div>';
      }).join('');
      return '<div class="scr">' +
        D.head(Object.assign({ eyebrow: 'Встречи', title: 'Окна встреч', sub: esc(p.name) + ' · ' + esc(p.company), paren: paren('система проверяет окна обеих сторон') }, backOf('G1'))) +
        '<div class="ppl-body">' +
        '<div class="chip-rail ppl-spaces">' + chips + '</div>' +
        '<div class="ppl-sec">Свободные окна</div>' +
        (rows || '<div class="card ppl-empty"><div class="e-title">Общих окон нет</div><div class="e-text">В ближайшие дни нет окна, свободного у вас и у этого человека.</div><button class="btn btn-secondary btn-sm" data-go="G11/' + pid + '">Что можно сделать</button></div>') +
        (s && s.onSite ? '<div class="banner info">' + icon('info') + '<div class="cap">Можно встретиться «по месту» — без стола и привязки к окну.</div></div>' : '') +
        '<button class="btn btn-primary btn-block" data-go="F11/' + pid + '">Перейти к заявке на встречу</button>' +
        '</div></div>';
    }
  });
  D.action('g2-who', el => { const st = D.st('G2'); st.who = el.dataset.arg; D.rerender(); });

  /* ================= G3 «Заявка на встречу» =================
     Параметр: rq-N (заявка), mt-N (встреча meet.js → G4), mtN (старая бронь → статус), exNN (экспонент, legacy), pNN → F11. */

  function g3Deadline(r) {
    const p = TT().parse(r.respondBy);
    return 'ответить до ' + P.dayWord(p.day) + ', ' + p.time;
  }
  const DECLINE_OPTS = [['no_time', 'Нет времени'], ['not_relevant', 'Неактуально']];
  const CANCEL_OPTS = [['no_time', 'Нет времени'], ['not_relevant', 'Неактуально'], ['emergency', 'Форс-мажор'], ['other', 'Другое']];

  /* карточка входящей заявки (я — адресат) */
  function g3Incoming(v) {
    const r = v.r, p = person(v.other), open = v.open && v.live;
    const wins = r.windows.map((w, i) =>
      '<button class="card interactive" data-act="g3-win" data-arg="' + v.id + '|' + i + '" style="text-align:left;width:100%">' +
      '<div class="card-row"><div><div class="card-title" style="font-size:17px">' + esc(cap1(M.whenOf(w.start, w.end).dayWord)) + ', ' + esc(M.whenOf(w.start, w.end).time) + '</div>' +
      '<div class="r-sub" style="margin-top:2px">' + esc(winDesc(w)) + '</div></div>' + icon('chevR') + '</div></button>').join('');
    const cur = D.st('G3'); cur.wsel = cur.wsel || {};
    const sel = Math.min(cur.wsel[v.id] || 0, Math.max(0, r.windows.length - 1));
    const chosen = r.windows[sel];
    const body = '<div class="scr">' +
      D.head(Object.assign({ eyebrow: open ? 'Входящая заявка' : 'Заявка на встречу', title: open ? 'Предлагает встречу' : cap1(v.status), sub: esc(p.name) + ' · ' + esc(p.company), paren: paren(open ? g3Deadline(r) : M.srcText(r.source)) }, backOf('G1'))) +
      '<div class="ppl-body">' + whoCard4(v.other) +
      (open ? '<div class="ppl-box pad"><div class="ppl-note">Сообщение</div><div class="ppl-quote">«' + esc(r.reason) + '»</div>' +
        '<div class="ppl-dl" style="margin-top:8px">' + sumRow('Когда', wins ? 'варианты ниже' : '') + sumRow('Где', winDesc(chosen)) + sumRow('Откуда заявка', M.srcText(r.source)) + '</div></div>' +
        '<div class="ppl-sec">Варианты времени</div>' + wins +
        '<div class="banner">' + icon('clock') + '<div class="cap">' + esc(g3Deadline(r)) + '. Окно удерживается за отправителем до вашего ответа.</div></div>' +
        '<button class="btn btn-primary btn-block" data-act="g3-accept" data-arg="' + v.id + '">Принять ' + esc(M.whenOf(chosen.start, chosen.end).time.split('–')[0]) + '</button>' +
        '<button class="btn btn-secondary btn-block" data-go="G5/' + v.id + '">Другое время</button>' +
        '<button class="btn btn-ghost btn-block" data-act="g3-decline-ask" data-arg="' + v.id + '">Отказать</button>'
        : '<div class="ppl-box pad"><div class="ppl-dl">' + sumRow('Состояние', esc(v.status)) + sumRow('Сообщение', '«' + esc(r.reason.slice(0, 140)) + (r.reason.length > 140 ? '…' : '') + '»') + '</div></div>' +
        (v.meeting ? '<button class="btn btn-primary btn-block" data-go="G4/' + v.meeting.id + '">Открыть встречу</button>' : '') +
        '<button class="btn btn-secondary btn-block" data-go="G1">К встречам</button>') +
      '</div></div>';
    return body;
  }
  /* карточка исходящей заявки (я — отправитель) */
  function g3Outgoing(v) {
    const r = v.r, p = person(v.other), open = v.open && v.live;
    const wins = r.windows.map(w => '<div class="ppl-res"><div class="ppl-main-row"><span class="ppl-main" style="cursor:default">' +
      '<span class="ppl-t"><span class="ppl-name">' + esc(cap1(M.whenOf(w.start, w.end).dayWord)) + ', ' + esc(M.whenOf(w.start, w.end).time) + '</span><span class="ppl-role">' + esc(winDesc(w)) + '</span></span></span></div></div>').join('');
    return '<div class="scr">' +
      D.head(Object.assign({ eyebrow: open ? 'Заявка отправлена' : 'Заявка на встречу', title: open ? 'Ждём ответа' : cap1(v.status), sub: esc(p.name) + ' · ' + esc(p.company), paren: paren(M.srcText(r.source)) }, backOf('G1'))) +
      '<div class="ppl-body">' + whoCard4(v.other) +
      '<div class="ppl-box pad"><div class="ppl-dl">' + sumRow('Состояние', esc(v.status)) + (open ? sumRow('Срок', esc(g3Deadline(r))) : '') + sumRow('Откуда заявка', M.srcText(r.source)) + '</div>' +
      '<div class="ppl-quote">«' + esc(r.reason) + '»</div></div>' +
      '<div class="ppl-sec">Предложенные окна</div>' + wins +
      (v.meeting ? '<button class="btn btn-primary btn-block" data-go="G4/' + v.meeting.id + '">Открыть встречу</button>' : '') +
      (open ? '<button class="btn btn-ghost btn-block" data-act="g3-revoke-ask" data-arg="' + v.id + '">Отозвать заявку</button>' : '') +
      (v.state === 'declined' || v.state === 'expired' ? '<button class="btn btn-secondary btn-block" data-go="F11/' + v.other + '">Предложить новое время</button>' : '') +
      '<button class="btn btn-ghost btn-block" data-go="G1">К встречам</button>' +
      '</div></div>';
  }
  /* статус старой (не-person) брони — тот же вид, что был */
  function g3LegacyStatus(m) {
    const w = meetWho(m), pend = m.status === 'pending', conf = m.status === 'confirmed', canc = m.status === 'cancelled';
    return '<div class="scr">' +
      D.head({ back: 'G1', eyebrow: pend ? 'Заявка отправлена' : 'Заявка на встречу', title: pend ? 'Ждём подтверждения' : conf ? 'Встреча подтверждена' : canc ? 'Заявка отозвана' : 'Встреча',
        sub: esc(w.name) + ' · ' + esc(m.space), paren: paren(pend ? 'окно удержано за вами до ответа' : '') }) +
      '<div class="ppl-body">' +
      '<button class="ppl-who" data-go="' + w.go + '">' + avatar(w.av || w.name, 'sm') + '<span class="grow"><span class="r-title">' + esc(w.name) + '</span><span class="r-sub">' + esc(w.sub) + '</span></span>' + icon('chevR') + '</button>' +
      '<div class="ppl-box pad"><div class="ppl-dl">' + sumRow('Когда', when(m.day, range(m.start, m.dur))) + sumRow('Где', m.place) + sumRow('Состояние', mstOf(m)) + '</div>' +
      (m.greeting ? '<div class="ppl-quote">«' + esc(m.greeting) + '»</div>' : '') + '</div>' +
      (conf ? '<button class="btn btn-primary btn-block" data-go="G4/' + m.id + '">Открыть встречу</button>' : '') +
      (pend ? '<button class="btn btn-ghost btn-block" data-act="g4-cancel-ask" data-arg="' + m.id + '">Отозвать заявку</button>' : '') +
      '<button class="btn btn-secondary btn-block" data-go="G1">К встречам</button>' +
      '</div></div>';
  }
  /* упрощённая заявка экспоненту (legacy-хранилище, не-person) */
  function g3Exhibitor(key) {
    const ex = F.exhibitor(key), ee = F.EXH_EXT && F.EXH_EXT[key];
    const st = D.st('G3'); st.ex = st.ex || {};
    const cur = st.ex[key] || (st.ex[key] = { pick: 0, text: '' });
    const wins = [];
    P.DAYS.forEach(day => {
      const cells = g2CellsBooth(key, day);
      cells.forEach(c => { if (c.state === 'free' && wins.length < 4) { wins.push({ day: day, label: c.label }); } });
    });
    const sel = Math.min(cur.pick || 0, Math.max(0, wins.length - 1));
    const pr = wins[sel] || null;
    const block = !ee || ee.accepts !== false ? '' : 'Этот экспонент не принимает встречи через приложение.';
    const text = cur.text || '', len = text.length;
    const noText = !text.trim() || text.trim().length < 10;
    return '<div class="scr">' +
      D.head(Object.assign({ eyebrow: 'Новая встреча', title: 'Заявка на встречу', sub: esc(ex.name) + ' · стенд ' + esc(ex.stand), paren: paren('встреча у стенда экспонента') }, backOf('G1'))) +
      '<div class="ppl-body">' +
      '<div class="ppl-box pad"><div class="r-title" style="font-size:15px">' + esc(ex.name) + '</div><div class="r-sub">' + esc(ex.what || '') + ' · ' + esc(ex.stand) + '</div></div>' +
      (pr ? '<div class="ppl-prop"><div class="lbl">Окно</div><div class="big">' + esc(pr.label) + '</div><div class="sub">' + esc(P.dayWord(pr.day)) + ', ' + esc(pr.day) + ' · 30 минут · у стенда</div>' +
        (wins.length > 1 ? '<div class="ppl-chips">' + wins.map((x, i) => '<button class="chip' + (i === sel ? ' on' : '') + '" data-act="g3-exwin" data-arg="' + key + '|' + i + '">' + esc((x.day === P.DAYS[0] ? '' : P.dayWord(x.day) + ' ') + x.label) + '</button>').join('') + '</div>' : '') + '</div>'
        : '<div class="card ppl-empty"><div class="e-title">Подходящих окон нет</div><div class="e-text">Свободных окон на стенде в ближайшие дни не нашлось.</div></div>') +
      (block ? '<div class="banner warn">' + icon('alert') + '<div class="cap">' + esc(block) + '</div></div>' : '') +
      '<div class="field ppl-textarea-wrap"><label for="g3-extext">Сообщение <span class="cap">· обязательно, до 280 знаков</span></label>' +
      '<textarea class="textarea" id="g3-extext" maxlength="280" placeholder="Что хотите обсудить с представителем">' + esc(text) + '</textarea>' +
      '<div class="counter"><span>' + len + ' / 280</span></div></div>' +
      '<button class="btn btn-primary btn-block" data-act="g3-exsend" data-arg="' + key + '"' + (pr ? '' : ' data-no-win="1"') + (block || !pr || noText ? ' disabled' : '') + '>Отправить заявку на встречу</button>' +
      '</div></div>';
  }
  /* свободные окна стенда экспонента (старое хранилище окон: F.spaceWindows + EXH_EXT) */
  function g2CellsBooth(exId, day) {
    const di = Math.max(0, P.DAYS.indexOf(day)), xe = F.EXH_EXT && F.EXH_EXT[exId];
    let exLeft = xe && xe.windows ? (di === 0 ? xe.windows.free : xe.windows.total) : null;
    const wins = F.spaceWindows('ms-booth') || [];
    return P.WIN.map((label, i) => {
      const s = toMinSafe(label);
      if (di === 0 && s < 11 * 60 + 40) { return { label: label, state: 'off' }; }
      if (P.busyAt(day, label)) { return { label: label, state: 'mebusy' }; }
      if (xe && xe.accepts === false) { return { label: label, state: 'taken' }; }
      if (F.exOnSite && !F.exOnSite(exId, day, label)) { return { label: label, state: 'off' }; }
      if (exLeft != null) { if (exLeft <= 0) { return { label: label, state: 'taken' }; } exLeft--; return { label: label, state: 'free' }; }
      const w = wins[(i + 5 * di) % wins.length];
      if (!w || w.status === 'taken' || w.freeUnits <= 0) { return { label: label, state: 'taken' }; }
      return { label: label, state: 'free' };
    });
  }
  function toMinSafe(t) { return P.toMin(t); }

  D.register('G3', {
    tab: 'F1',
    meta: {
      title: 'G3 · Заявка на встречу',
      role: 'Гость, участник',
      fr: ['FR-MEET-03', 'FR-MEET-04', 'FR-MEET-09', 'FR-MEET-16'],
      ac: ['AC-MEET-03', 'AC-MEET-12'],
      what: [
        'Карточка заявки на встречу по параметру rq-N: входящая (принять окно, «другое время», отказ) или исходящая (статус, срок, отзыв).',
        'Параметры mt-N (встреча), mtN (старая бронь), exNN (экспонент), pNN (форма заявки F11).'
      ],
      rules: [
        'Окно занимается при открытии заявки и освобождается при ответе; заявка живёт до срока ответа из параметров meet.*.',
        'Одна активная заявка на пару людей; лимит исходящих ожидающих — параметр.'
      ],
      depends: ['параметры MEET', 'FR-MEET-03']
    },
    html(ctx) {
      const prm = ctx.param || '';
      if (/^rq-/.test(prm)) {
        const v = reqEntry(prm);
        if (!v) { return '<div class="scr">' + D.head({ back: 'G1', eyebrow: 'Встречи', title: 'Заявка', paren: paren('') }) + '<div class="ppl-body"><div class="card ppl-empty"><div class="e-title">Заявка не найдена</div><div class="e-text">Возможно, она уже закрыта.</div><button class="btn btn-secondary btn-sm" data-go="G1">К встречам</button></div></div></div>'; }
        return v.r.to === 'me' ? g3Incoming(v) : g3Outgoing(v);
      }
      if (/^mt-\d/.test(prm)) {   /* встреча meet.js → G4 */
        return '<div class="scr">' + D.head({ back: 'G1', eyebrow: 'Встреча', title: 'Встреча', paren: paren('') }) +
          '<div class="ppl-body"><div class="card ppl-empty"><div class="e-title">Это встреча</div><div class="e-text">Карточка встречи открывается отдельно.</div>' +
          '<button class="btn btn-primary btn-sm" data-go="G4/' + esc(prm) + '">Открыть встречу</button></div></div></div>';
      }
      if (/^mt\d+$/.test(prm)) {   /* старая бронь mt2/mt3 */
        const m = P.meet(prm);
        if (m) { return g3LegacyStatus(m); }
      }
      if (/^ex\d+/.test(prm) && F.exhibitor(prm)) { return g3Exhibitor(prm); }
      if (/^p\d+/.test(prm) && person(prm)) { return '<div class="scr"><div class="ppl-body"><div class="card ppl-empty"><div class="e-title">Форма заявки</div><div class="e-text">Заявка на встречу с участником оформляется в своём экране.</div><button class="btn btn-primary btn-sm" data-go="F11/' + esc(prm) + '">Открыть форму</button></div></div></div>'; }
      /* без параметра — входящие заявки или хаб */
      const ins = M ? M.requestsIn().filter(x => x.live) : [];
      return '<div class="scr">' + D.head({ back: 'G1', eyebrow: 'Встречи', title: 'Заявки на встречу', paren: paren('входящие и исходящие') }) +
        '<div class="ppl-body">' +
        (ins.length ? '<div class="ppl-sec">Входящие</div><div class="ppl-box">' + ins.map(reqRow).join('') + '</div>' :
          '<div class="card ppl-empty"><div class="e-title">Новых заявок нет</div><div class="e-text">Входящие заявки на встречу появятся здесь.</div></div>') +
        '<button class="btn btn-secondary btn-block" data-go="G1">К встречам</button></div></div>';
    },
    mount(host) {
      const ta = host.querySelector('#g3-extext');
      if (ta) {
        const key = (routeParam() || '');
        const ee = F.EXH_EXT && F.EXH_EXT[key];
        const hardOff = !!(ee && ee.accepts === false);
        autosize(ta, 160);
        ta.addEventListener('input', () => {
          const st = D.st('G3'); st.ex = st.ex || {};
          const cur = st.ex[key] || (st.ex[key] = { pick: 0, text: '' });
          cur.text = ta.value.slice(0, 280);
          const btn = host.querySelector('[data-act="g3-exsend"]');
          if (btn) { btn.disabled = hardOff || btn.dataset.noWin === '1' || cur.text.trim().length < 10; }
        });
      }
    }
  });
  D.action('g3-win', el => { const a = el.dataset.arg.split('|'); const st = D.st('G3'); st.wsel = st.wsel || {}; st.wsel[a[0]] = parseInt(a[1], 10); D.rerender(); });
  D.action('g3-accept', el => {
    const v = reqEntry(el.dataset.arg); if (!v) { return; }
    const st = D.st('G3'); st.wsel = st.wsel || {};
    const wi = Math.min(st.wsel[v.id] || 0, Math.max(0, v.r.windows.length - 1));
    const w = v.r.windows[wi];
    confirmSheet({
      title: 'Принять встречу?',
      body: '<div class="ppl-sheet-sum"><div class="ppl-dl">' + sumRow('С кем', M.personName(v.other) + ' · ' + (person(v.other) ? person(v.other).company : '')) +
        sumRow('Когда', cap1(M.whenOf(w.start, w.end).dayWord) + ', ' + M.whenOf(w.start, w.end).time) + sumRow('Где', winDesc(w)) + '</div></div>' +
        '<div class="ppl-note">Встреча будет подтверждена сразу, ' + esc(M.personName(v.other).split(' ')[0]) + ' получит уведомление.</div>',
      ok: 'Принять и подтвердить', act: 'g3-accept-do', arg: el.dataset.arg + '|' + wi
    });
  });
  /* окно занято: лист с альтернативами из ответа модуля (AC-MEET-09), принятие по alternativeId */
  function altSheet(v, alts) {
    const rows = alts.slice(0, 3).map(x => {
      const t = M.whenOf(x.start, x.end);
      return '<button class="ppl-opt" data-act="g3-alt" data-arg="' + v.id + '|' + esc(x.id) + '"><span>' +
        esc(cap1(t.dayWord)) + ', ' + esc(t.time.split('–')[0]) + ' · ' + esc(winDesc(x)) + '</span>' + icon('chevR') + '</button>';
    }).join('');
    D.openSheet('<div class="sheet-title">Это окно уже занято</div>' +
      '<div class="ppl-note" style="margin-bottom:8px">Выберите другое время — встреча подтвердится сразу, ' + esc(M.personName(v.other).split(' ')[0]) + ' получит уведомление.</div>' +
      '<div class="ppl-opts">' + rows + '</div>' +
      '<div class="ppl-sheet-actions"><button class="btn btn-ghost btn-block" data-act="sheet-close">Отмена</button></div>');
  }
  D.action('g3-accept-do', el => {
    const a = el.dataset.arg.split('|'), v = reqEntry(a[0]);
    if (!v) { D.closeSheet(); return; }
    const r = M.acceptRequest(v.id, { windowIdx: parseInt(a[1], 10) });
    if (!r.ok && r.code === 'table_unavailable' && r.alternatives && r.alternatives.length) { altSheet(v, r.alternatives); return; }
    D.closeSheet();
    if (!r.ok) { D.toast(r.error === 'invalid_state' ? 'Заявка уже закрыта' : 'Не удалось подтвердить встречу'); D.rerender(); return; }
    location.hash = '#/G4/' + r.meeting.id;
    D.toast('Встреча подтверждена');
  });
  D.action('g3-alt', el => {
    const a = el.dataset.arg.split('|'), v = reqEntry(a[0]);
    if (!v) { D.closeSheet(); return; }
    confirmSheet({
      title: 'Принять это время?',
      body: '<div class="ppl-note">Встреча будет подтверждена сразу, ' + esc(M.personName(v.other).split(' ')[0]) + ' получит уведомление.</div>',
      ok: 'Принять и подтвердить', act: 'g3-alt-do', arg: el.dataset.arg
    });
  });
  D.action('g3-alt-do', el => {
    const a = el.dataset.arg.split('|'), v = reqEntry(a[0]);
    if (!v) { D.closeSheet(); return; }
    const r = M.acceptRequest(v.id, { alternativeId: a[1] });
    D.closeSheet();
    if (!r.ok) { D.toast('Не удалось подтвердить встречу'); D.rerender(); return; }
    location.hash = '#/G4/' + r.meeting.id;
    D.toast('Встреча подтверждена');
  });
  D.action('g3-decline-ask', el => {
    const v = reqEntry(el.dataset.arg); if (!v) { return; }
    D.openSheet('<div class="sheet-title">Отказать во встрече?</div>' +
      '<div class="ppl-note" style="margin-bottom:8px">' + esc(M.personName(v.other)) + ' увидит только отказ, без деталей.</div>' +
      '<div class="ppl-opts">' + DECLINE_OPTS.map(o => '<button class="ppl-opt" data-act="g3-decline-do" data-arg="' + el.dataset.arg + '|' + o[0] + '"><span>' + esc(o[1]) + '</span>' + icon('chevR') + '</button>').join('') + '</div>' +
      '<div class="ppl-sheet-actions"><button class="btn btn-ghost btn-block" data-act="sheet-close">Отмена</button></div>');
  });
  D.action('g3-decline-do', el => {
    const a = el.dataset.arg.split('|'), v = reqEntry(a[0]);
    if (!v) { D.closeSheet(); return; }
    const r = M.declineRequest(v.id, a[1]);
    D.closeSheet(); D.rerender();
    D.toast(r.ok ? 'Заявка отклонена' : 'Не удалось отклонить заявку');
  });
  D.action('g3-revoke-ask', el => {
    const v = reqEntry(el.dataset.arg); if (!v) { return; }
    confirmSheet({
      title: 'Отозвать заявку?',
      body: '<div class="ppl-note">Окно освободится, ' + esc(M.personName(v.other).split(' ')[0]) + ' получит уведомление. Позже можно отправить новую.</div>',
      ok: 'Отозвать заявку', act: 'g3-revoke-do', arg: el.dataset.arg, danger: true, cancel: 'Оставить'
    });
  });
  D.action('g3-revoke-do', el => {
    const v = reqEntry(el.dataset.arg);
    if (!v) { D.closeSheet(); return; }
    const r = M.cancelRequest(v.id);
    D.closeSheet(); D.rerender();
    D.toast(r.ok ? 'Заявка отозвана' : 'Не удалось отозвать заявку');
  });
  D.action('g3-exwin', el => { const a = el.dataset.arg.split('|'); const st = D.st('G3'); st.ex = st.ex || {}; const cur = st.ex[a[0]] || (st.ex[a[0]] = { pick: 0, text: '' }); cur.pick = parseInt(a[1], 10); D.rerender(); });
  D.action('g3-exsend', el => {
    const key = el.dataset.arg, st = D.st('G3'), cur = st.ex && st.ex[key];
    const ex = F.exhibitor(key); if (!ex || !cur) { return; }
    /* собираем выбранное окно заново */
    const wins = [];
    P.DAYS.forEach(day => { g2CellsBooth(key, day).forEach(c => { if (c.state === 'free' && wins.length < 4) { wins.push({ day: day, label: c.label }); } }); });
    const pr = wins[Math.min(cur.pick || 0, Math.max(0, wins.length - 1))];
    if (!pr || !cur.text || cur.text.trim().length < 10) { D.toast('Заполните сообщение и выберите окно'); return; }
    const rep = (F.EXH_EXT && F.EXH_EXT[key] && F.EXH_EXT[key].reps && F.EXH_EXT[key].reps[0]) ? F.EXH_EXT[key].reps[0].name : '';
    const m = { id: U.newMeetId(), kind: 'stand', who: { type: 'exhibitor', id: key, rep: rep }, day: pr.day, start: pr.label, dur: 30,
      space: 'Стенд экспонента', place: 'Экспо · ' + ex.stand, table: null, status: 'pending', source: 'по заявке', greeting: cur.text.trim() };
    S.meets.push(m);
    D.toast('Заявка на встречу отправлена');
    location.hash = '#/G3/' + m.id;
  });

  /* ================= G4 «Встреча» =================
     Параметр mt-N (встреча meet.js) или mtN (старая бронь). rq-* → G3. */

  function g4CancelSheet(v) {
    const m = v.m, other = v.other;
    D.openSheet('<div class="sheet-title">Отменить встречу?</div>' +
      '<div class="ppl-note" style="margin-bottom:8px">' + esc(M.personName(other).split(' ')[0]) + ' получит уведомление, окно освободится.</div>' +
      '<div class="ppl-opts">' + CANCEL_OPTS.map(o => '<button class="ppl-opt" data-act="g4-cancel-do" data-arg="' + m.id + '|' + o[0] + '"><span>' + esc(o[1]) + '</span>' + icon('chevR') + '</button>').join('') + '</div>' +
      '<div class="ppl-sheet-actions"><button class="btn btn-ghost btn-block" data-act="sheet-close">Оставить</button></div>');
  }
  D.register('G4', {
    tab: 'F1',
    meta: {
      title: 'G4 · Встреча',
      role: 'Участник встречи',
      fr: ['FR-MEET-04', 'FR-MEET-05', 'FR-MEET-06', 'FR-MEET-16'],
      ac: ['AC-MEET-03', 'AC-MEET-06', 'AC-MEET-12'],
      what: [
        'Карточка встречи: с кем, когда, где (стол или «по месту»), статус, сообщение из заявки.',
        'Для запланированной: «+ Путь», маршрут, «Я на месте», напоминание, отмена с причиной. Для состоявшейся: итог (G8) и договорённости (G9).'
      ],
      rules: [
        'Время и место фиксируются при подтверждении; отмена любой стороной до срока (FR-MEET-05).',
        'Напоминания за 60, 15 и 5 минут (FR-MEET-06).'
      ],
      depends: ['матрица переездов', 'D-55']
    },
    html(ctx) {
      const id = ctx.param || '';
      if (/^rq-/.test(id)) { location.hash = '#/G3/' + id; return '<div class="scr"></div>'; }
      const v = meetEntry(id);
      if (v) {
        const m = v.m, w = v.when, sched = v.state === 'scheduled', held = v.state === 'held';
        const rq = m.requestId ? M.findRequest(m.requestId) : null;
        const startHM = absHM(w.startAbs);
        const marksTxt = [m.marks && m.marks.me ? 'вы отметились' : '', m.marks && m.marks[v.other] ? M.personName(v.other).split(' ')[0] + ' отметился' : ''].filter(Boolean).join(' · ');
        return '<div class="scr">' +
          D.head(Object.assign({ eyebrow: cap1(v.status) + ' · ' + esc(w.time), title: 'Встреча', sub: esc(w.dayLong), paren: paren(rq ? M.srcText(rq.source) : '') }, backOf('G1'))) +
          '<div class="ppl-body">' +
          '<div class="meet-card card"><div class="mc-status ' + v.statusCls + '">' + esc(v.status) + '</div>' + whoCard4(v.other) +
          '<div class="sess-meta" style="margin-top:4px">' + tag(v.place) + tag('30 минут', 'accent') + (rq && rq.source !== 'request' ? tag(M.srcText(rq.source)) : '') + '</div>' +
          '<div class="ppl-dl" style="margin-top:6px">' + sumRow('Когда', esc(cap1(w.dayWord)) + ', ' + esc(w.time)) + sumRow('Где', esc(v.place)) + '</div></div>' +
          (rq && rq.reason ? '<div class="ppl-box pad"><div class="ppl-note">Сообщение</div><div class="ppl-quote">«' + esc(rq.reason) + '»</div></div>' : '') +
          (marksTxt ? '<div class="banner ok">' + icon('check') + '<div class="cap">' + esc(marksTxt) + '</div></div>' : '') +
          (sched ? '<div class="banner">' + icon('bell') + '<div class="cap">Напомним за 60, 15 и 5 минут. Запас на переход до места посчитан по матрице переездов.</div></div>' : '') +
          (v.state === 'noshow' ? '<div class="banner warn">' + icon('alert') + '<div class="cap">Встреча не состоялась: кто-то не пришёл.</div></div>' : '') +
          (v.state === 'cancelled' ? '<div class="banner">' + icon('info') + '<div class="cap">Встреча отменена, окно освобождено.</div></div>' : '') +
          '<div class="ppl-actions">' +
          (sched ? '<div class="grid-2">' + pathBtnPerson(person(v.other), { day: w.day, time: startHM, cls: 'btn-secondary' }) + '<button class="btn btn-secondary" data-go="E4">' + icon('route') + 'Маршрут</button></div>' : '') +
          (sched ? '<button class="btn btn-primary btn-block" data-go="G7/' + id + '">Я на месте</button><button class="btn btn-ghost btn-block" data-go="G6/' + id + '">Как придёт напоминание</button>' : '') +
          (held ? '<button class="btn btn-primary btn-block" data-go="G8/' + id + '">Итог встречи</button><button class="btn btn-ghost btn-block" data-go="G9">Договорённости</button>' : '') +
          ((v.state === 'cancelled' || v.state === 'noshow') && person(v.other) ? '<button class="btn btn-primary btn-block" data-go="F11/' + v.other + '">Предложить новое время</button>' : '') +
          (sched ? '<button class="btn btn-ghost btn-block" data-act="g4-cancel-ask" data-arg="' + id + '">Отменить встречу</button>' : '') +
          '<button class="btn btn-ghost btn-block" data-go="G1">К встречам</button>' +
          '</div>' +
          (sched ? '<div class="ppl-box pad"><div class="ppl-note"><b>Перед встречей</b></div><div class="ppl-note">Придите к ' + esc(startHM) + ': ' + (v.tableNo != null ? 'номер стола ' + v.tableNo + ' подскажут на стойке зоны' : 'место ' + esc(v.place)) + '. QR на билете действует как пропуск.</div></div>' : '') +
          '</div></div>';
      }
      /* legacy-ветка: mt2 стенд, mt3 ментор */
      const mid = (/^mt\d+$/.test(id)) ? id : 'mt2';
      const m = P.meet(mid);
      if (!m) {
        return '<div class="scr">' + D.head({ back: 'G1', eyebrow: 'Встреча', title: 'Встреча не найдена', paren: paren('') }) +
          '<div class="ppl-body"><div class="card ppl-empty"><div class="e-title">Такой встречи нет</div><div class="e-text">Возможно, она уже отменена или ссылка устарела.</div><button class="btn btn-secondary btn-sm" data-go="G1">К встречам</button></div></div></div>';
      }
      const w = meetWho(m);
      const conf = m.status === 'confirmed', pend = m.status === 'pending', held = m.status === 'held', canc = m.status === 'cancelled';
      const wp = m.who && m.who.type === 'person' ? person(m.who.id) : null;
      return '<div class="scr">' +
        D.head(Object.assign({ eyebrow: cap1(mstOf(m)) + ' · ' + esc(range(m.start, m.dur)), title: 'Встреча', sub: esc(P.dayLong(m.day)), paren: paren('') }, backOf('G1'))) +
        '<div class="ppl-body">' +
        '<div class="meet-card card"><div class="mc-status ' + MST_CLS[m.status] + '">' + esc(mstOf(m)) + '</div>' +
        '<button class="ppl-who" data-go="' + w.go + '" style="border:0;padding:0;background:transparent">' + avatar(w.av || w.name, 'sm') + '<span class="grow"><span class="r-title" style="font-size:17px">' + esc(w.name) + '</span><span class="r-sub">' + esc(w.sub) + '</span></span>' + (wp ? tariffTag(wp.tariff) : '') + icon('chevR') + '</button>' +
        '<div class="sess-meta" style="margin-top:4px">' + tag(m.space) + tag('30 минут', 'accent') + (m.source && m.source !== m.space && m.source !== 'по заявке' ? tag(m.source) : '') + '</div>' +
        '<div class="ppl-dl" style="margin-top:6px">' + sumRow('Когда', when(m.day, range(m.start, m.dur))) + sumRow('Где', m.place) + (m.table ? sumRow('Стол', String(m.table)) : '') + '</div></div>' +
        (m.greeting ? '<div class="ppl-box pad"><div class="ppl-note">Приветствие</div><div class="ppl-quote">«' + esc(m.greeting) + '»</div></div>' : '') +
        (conf || pend ? '<div class="banner">' + icon('bell') + '<div class="cap">Напомним за 60, 15 и 5 минут. Запас на переход до места посчитан по матрице переездов.</div></div>' : '') +
        (canc ? '<div class="banner">' + icon('info') + '<div class="cap">Окно освобождено, вторая сторона уведомлена. Можно отправить новую заявку.</div></div>' : '') +
        '<div class="ppl-actions">' +
        (conf || pend ? '<div class="grid-2">' + meetPathBtnLegacy(m, 'btn-secondary') + '<button class="btn btn-secondary" data-go="E4">' + icon('route') + 'Маршрут</button></div>' : '') +
        (conf ? '<button class="btn btn-primary btn-block" data-go="G7/' + m.id + '">Я на месте</button><button class="btn btn-ghost btn-block" data-go="G6/' + m.id + '">Как придёт напоминание</button>' : '') +
        (held ? '<button class="btn btn-primary btn-block" data-go="G8/' + m.id + '">Итог встречи</button><button class="btn btn-ghost btn-block" data-go="G9">Договорённости</button>' : '') +
        (canc && wp ? '<button class="btn btn-primary btn-block" data-go="F11/' + wp.id + '">Предложить новое время</button>' : '') +
        (conf || pend ? '<button class="btn btn-ghost btn-block" data-act="g4-cancel-ask" data-arg="' + m.id + '">' + (pend ? 'Отозвать заявку' : 'Отменить встречу') + '</button>' : '') +
        '</div>' +
        (conf ? '<div class="ppl-box pad"><div class="ppl-note"><b>Перед встречей</b></div><div class="ppl-note">Придите к ' + esc(m.start) + ': ' + (m.table ? 'номер стола ' + m.table + ' подскажут на стойке зоны' : 'место ' + esc(m.place)) + '. QR на билете действует как пропуск.</div></div>' : '') +
        '</div></div>';
    }
  });
  function meetPathBtnLegacy(m, cls) {
    const w = m.who || {};
    if (w.type === 'speaker') { return pathBtnPerson({ id: null }, { cls: cls }); }
    if (w.type === 'exhibitor') { return pathBtnLegacy('stand', w.id, m.day, m.start, cls); }
    const p = person(w.id);
    return p ? pathBtnPerson(p, { day: m.day, time: m.start, cls: cls }) : '';
  }
  function pathBtnLegacy(type, ref, day, time, cls) {
    return '<button class="btn ' + (cls || 'btn-secondary') + '" data-act="path-add" data-type="' + type + '" data-ref="' + esc(ref) + '" data-day="' + esc(day) + '" data-time="' + esc(time) + '">+ Путь</button>';
  }
  /* отмена: meet.js-встреча (с причиной) или legacy-бронь (старое поведение) */
  D.action('g4-cancel-ask', el => {
    const id = el.dataset.arg;
    if (meetEntry(id)) { g4CancelSheet(meetEntry(id)); return; }
    const m = P.meet(id), w = meetWho(m), pend = m.status === 'pending';
    confirmSheet({
      title: pend ? 'Отозвать заявку?' : 'Отменить встречу?',
      body: '<div class="ppl-sheet-sum"><div class="ppl-dl">' + sumRow('С кем', w.name) + sumRow('Когда', P.dayWord(m.day) + ', ' + range(m.start, m.dur)) + sumRow('Где', m.place) + '</div></div>' +
        '<div class="ppl-note">Окно освободится, ' + esc(w.name.split(' ')[0]) + ' получит уведомление.</div>',
      ok: pend ? 'Отозвать заявку' : 'Отменить встречу', act: 'g4-cancel-do', arg: m.id, danger: true, cancel: 'Оставить'
    });
  });
  D.action('g4-cancel-do', el => {
    const a = el.dataset.arg.split('|'), id = a[0], code = a[1];
    const v = meetEntry(id);
    if (v) {
      const r = M.cancelMeeting(id, code || 'other');
      D.closeSheet();
      if (!r.ok) { D.toast(r.error === 'invalid_state' && r.state === 'too_late' ? 'Слишком поздно для отмены' : 'Не удалось отменить встречу'); D.rerender(); return; }
      D.rerender(); D.toast('Встреча отменена, вторая сторона уведомлена'); return;
    }
    /* legacy: старое поведение без причины */
    const m = P.meet(id);
    if (m) {
      const wasPending = m.status === 'pending';
      m.status = 'cancelled'; m.withdrawn = wasPending;
      if (m.kind === 'coffee' && m.who && m.who.type === 'person') { delete S.invited[m.who.id]; }
      D.closeSheet(); D.rerender();
      D.toast(wasPending ? 'Заявка отозвана, вторая сторона уведомлена' : 'Встреча отменена, вторая сторона уведомлена');
    }
  });

  /* ================= G5 «Другое время» =================
     rq-N входящей заявки: встречное предложение — мои окна suggest → counter (встречная заявка). */

  D.register('G5', {
    tab: 'F1',
    meta: {
      title: 'G5 · Другое время',
      role: 'Участник встречи',
      fr: ['FR-MEET-03', 'FR-MEET-05', 'FR-MEET-12'],
      ac: ['AC-MEET-02', 'AC-MEET-03'],
      what: [
        'Встречное предложение времени: варианты, которые система нашла для вас и адресата, с местом.',
        'Отправка «другого времени» создаёт встречную заявку (counter): исходная отклоняется с кодом «другое время».'
      ],
      rules: [
        'Встречное предложение живёт по сроку ответа из параметров meet.*.',
        'Варианты проверены на свободное время обеих сторон и переезды.'
      ],
      depends: ['окна встреч', 'матрица переездов']
    },
    html(ctx) {
      const id = ctx.param || '';
      const v = reqEntry(id);
      const empty = t => '<div class="scr">' + D.head({ back: 'G3/' + id, eyebrow: 'Встреча', title: 'Другое время', paren: paren('') }) +
        '<div class="ppl-body"><div class="card ppl-empty"><div class="e-title">' + esc(t) + '</div><div class="e-text">По этой заявке встречных предложений нет.</div><button class="btn btn-secondary btn-sm" data-go="G3/' + esc(id) + '">К заявке</button></div></div></div>';
      if (!v || v.r.to !== 'me' || !v.open || !v.live) { return empty('Предложений нет'); }
      const r = v.r, p = person(v.other);
      const s = M.suggest(v.other);
      const wins = (s && s.windows) || [];
      const rows = wins.map((w, i) => {
        const t = M.whenOf(w.start, w.end);
        return '<button class="card interactive" data-act="g5-pick" data-arg="' + id + '|' + i + '" style="text-align:left;width:100%">' +
          '<div class="card-row"><div><div class="card-title" style="font-size:18px">' + esc(cap1(t.dayWord)) + ', ' + esc(t.time) + '</div>' +
          '<div class="r-sub" style="margin-top:2px">' + esc(winDesc(w)) + '</div></div>' + icon('chevR') + '</div></button>';
      }).join('');
      const isCounter = !!r.counterOf;
      return '<div class="scr">' +
        D.head(Object.assign({ eyebrow: 'Встреча', title: 'Другое время', sub: esc(M.personName(v.other)) + (isCounter ? ' предлагает варианты' : ' · ваше встречное предложение'), paren: paren('выберите удобный вариант') }, backOf('G3/' + id))) +
        '<div class="ppl-body">' + whoCard4(v.other) +
        (isCounter ? '<div class="banner info">' + icon('clock') + '<div class="cap">Это встречное предложение: примите один из его окон или предложите своё.</div></div>' : '') +
        '<div class="ppl-sec">Варианты, которые подойдут вам обоим</div>' +
        (rows || '<div class="card ppl-empty"><div class="e-title">Свободных окон нет</div><div class="e-text">Сейчас нет окна, свободного у вас и у адресата.</div></div>') +
        '<button class="btn btn-ghost btn-block" data-go="F11/' + v.other + '">Предложить своё время</button>' +
        '<div class="ppl-note">Встречное предложение живёт до срока ответа заявки. Варианты проверены на занятость встречами и пунктами «Мой путь».</div>' +
        '</div></div>';
    }
  });
  D.action('g5-pick', el => {
    const a = el.dataset.arg.split('|'), v = reqEntry(a[0]);
    if (!v) { return; }
    const s = M.suggest(v.other), w = s && s.windows ? s.windows[parseInt(a[1], 10)] : null;
    if (!w) { return; }
    const p = person(v.other);
    confirmSheet({
      title: 'Предложить это время?',
      body: '<div class="ppl-sheet-sum"><div class="ppl-dl">' + sumRow('С кем', M.personName(v.other) + (p ? ' · ' + p.company : '')) +
        sumRow('Когда', cap1(M.whenOf(w.start, w.end).dayWord) + ', ' + M.whenOf(w.start, w.end).time) + sumRow('Где', winDesc(w)) + '</div></div>' +
        '<div class="ppl-note">Исходная заявка закроется, ' + esc(M.personName(v.other).split(' ')[0]) + ' получит встречное предложение с этим окном.</div>',
      ok: 'Предложить время', act: 'g5-do', arg: el.dataset.arg
    });
  });
  D.action('g5-do', el => {
    const a = el.dataset.arg.split('|'), v = reqEntry(a[0]);
    if (!v) { D.closeSheet(); return; }
    const s = M.suggest(v.other), w = s && s.windows ? s.windows[parseInt(a[1], 10)] : null;
    if (!w) { D.closeSheet(); return; }
    const win = { start: w.start, end: w.end, mode: w.mode, spaceId: w.spaceId, tableId: w.tableId, tableNo: w.tableNo, slotId: w.slotId };
    const r = M.counterRequest(v.id, [win]);
    D.closeSheet();
    if (!r.ok) { D.toast('Не удалось отправить встречное предложение'); D.rerender(); return; }
    location.hash = '#/G3/' + r.request.id;
    D.toast('Встречное предложение отправлено');
  });

  /* ================= G6 «Напоминание» ================= */

  D.register('G6', {
    tab: 'F1',
    meta: {
      title: 'G6 · Напоминание о встрече',
      role: 'Участник встречи',
      fr: ['FR-MEET-06', 'FR-MEET-05'],
      ac: ['AC-MEET-06'],
      what: [
        'Напоминание «через 15 минут» (из серии 60, 15 и 5 минут) с кем, где и запасом на переход.',
        'Действия: «Я опаздываю» (уведомление второй стороне, окно ещё на 10 минут), «Маршрут», «Отметить приход».'
      ],
      rules: [
        '«Я опаздываю» оставляет окно за вами ещё на 10 минут и уведомляет вторую сторону (один раз).',
        'Маршрут строится от текущей точки по матрице переездов.'
      ],
      depends: ['каналы уведомлений', 'матрица переездов']
    },
    html(ctx) {
      const id = ctx.param || '';
      const v = meetEntry(id);
      if (v) {
        const w = v.when;
        const sched = v.state === 'scheduled';
        return '<div class="scr">' +
          D.head(Object.assign({ eyebrow: 'Напоминание', title: 'Через 15 минут', sub: 'Встреча ждёт вас', paren: paren('окно удерживается за вами') }, backOf('G4/' + id))) +
          '<div class="ppl-body">' +
          '<div class="banner warn">' + icon('clock') + '<div class="grow"><div class="b-title">' + esc(v.whoName) + '</div><div class="cap">' + esc(cap1(w.dayWord)) + ', ' + esc(w.time) + ' · ' + esc(v.place) + '</div></div></div>' +
          '<div class="ppl-box pad"><div class="ppl-note"><b>Маршрут</b></div><div class="ppl-note">Запас на переход до места посчитан по матрице переездов.</div>' +
          '<button class="btn btn-secondary btn-block" data-go="E4">' + icon('route') + 'Построить маршрут</button></div>' +
          (sched ? '<button class="btn btn-primary btn-block" data-go="G7/' + id + '">Отметить приход</button>' : '') +
          (sched ? '<div class="grid-2"><button class="btn btn-secondary" data-act="g6-late-ask" data-arg="' + id + '">Я опаздываю</button><button class="btn btn-ghost" data-go="G5/' + (v.m.requestId || id) + '">Перенести</button></div>' : '') +
          '<div class="ppl-note">Напоминания приходят за 60, 15 и 5 минут. Каналы настраиваются в разделе «Уведомления».</div>' +
          '</div></div>';
      }
      /* legacy */
      const mid = (/^mt\d+$/.test(id)) ? id : 'mt2';
      const m = P.meet(mid), w = meetWho(m);
      return '<div class="scr">' +
        D.head(Object.assign({ eyebrow: 'Напоминание', title: 'Через 15 минут', sub: 'Встреча ждёт вас', paren: paren('окно удерживается за вами') }, backOf('G4/' + mid))) +
        '<div class="ppl-body">' +
        '<div class="banner warn">' + icon('clock') + '<div class="grow"><div class="b-title">' + esc(w.name) + '</div><div class="cap">' + esc(range(m.start, m.dur)) + ' · ' + esc(m.place) + '</div></div></div>' +
        '<div class="ppl-box pad"><div class="ppl-note"><b>Маршрут</b></div><div class="ppl-note">От вашего следующего события: запас ' + (F.travelMin('magnolia', 'congress') || 9) + ' минут по матрице переездов.</div>' +
        '<button class="btn btn-secondary btn-block" data-go="E4">' + icon('route') + 'Построить маршрут</button></div>' +
        '<button class="btn btn-primary btn-block" data-go="G7/' + mid + '">Отметить приход</button>' +
        '<div class="grid-2"><button class="btn btn-secondary" data-act="g6-late-ask" data-arg="' + mid + '">Я опаздываю</button><button class="btn btn-ghost" data-go="G5/' + mid + '">Перенести</button></div>' +
        '<div class="ppl-note">Напоминания приходят за 60, 15 и 5 минут. Каналы настраиваются в разделе «Уведомления».</div>' +
        '</div></div>';
    }
  });
  D.action('g6-late-ask', el => {
    const id = el.dataset.arg, v = meetEntry(id);
    const name = v ? v.whoName : (P.meet(id) ? meetWho(P.meet(id)).name : '');
    confirmSheet({
      title: 'Сообщить, что опаздываете?',
      body: '<div class="ppl-note">' + esc(name.split(' ')[0]) + ' получит уведомление. Окно останется за вами ещё на 10 минут.</div>',
      ok: 'Сообщить', act: 'g6-late-do', arg: id
    });
  });
  D.action('g6-late-do', el => {
    const id = el.dataset.arg, v = meetEntry(id);
    if (v) {
      const r = M.lateMeeting(id);
      D.closeSheet();
      if (r.ok) { D.toast('Вторая сторона уведомлена, окно за вами ещё 10 минут'); }
      else { D.toast(r.error === 'invalid_state' ? 'Отметка «опаздываю» уже использована или недоступна' : 'Не удалось отправить уведомление'); }
      return;
    }
    D.closeSheet(); D.toast('Вторая сторона уведомлена, окно за вами ещё 10 минут');
  });

  /* ================= G7 «Отметка прихода» ================= */

  D.register('G7', {
    tab: 'F1',
    meta: {
      title: 'G7 · Отметка прихода',
      role: 'Участник встречи',
      fr: ['FR-MEET-06', 'FR-MEET-15'],
      ac: ['AC-MEET-06'],
      what: [
        'Сканирование QR пространства встречи (макет камеры) и карточка точки: стол, зона.',
        '«Я на месте» фиксирует приход вручную (резерв) и ведёт к итогу встречи (G8).'
      ],
      rules: [
        'Отметка фиксируется по QR пространства, не по скриншоту; повторный скан обновляет время.',
        'Без отметки встреча попадает на табло организатора как неявка.'
      ],
      depends: ['QR-токены', 'геозоны стендов']
    },
    html(ctx) {
      const id = ctx.param || '';
      const v = meetEntry(id);
      if (v) {
        const myMark = v.marks && v.marks.me;
        return '<div class="scr">' +
          D.head(Object.assign({ eyebrow: 'Отметка прихода', title: 'Я на месте', sub: esc(v.place), paren: paren('покажите QR пространства или подтвердите вручную') }, backOf('G4/' + id))) +
          '<div class="ppl-body">' +
          '<div class="scan-stage ppl-scan"><div class="scan-frame"><i class="c"></i></div><div class="scan-line"></div>' +
          '<div class="scan-hint">Наведите камеру на QR ' + (v.tableNo != null ? 'у стола ' + v.tableNo : 'в точке встречи') + '</div></div>' +
          '<div class="ppl-box pad"><div class="r-title" style="font-size:15px">' + esc(v.place) + '</div><div class="r-sub">' + esc(v.whoName) + ' · ' + esc(v.when.time) + '</div>' +
          '<div class="ppl-note">Если камера не работает, подтвердите приход кнопкой ниже.</div></div>' +
          (myMark ? '<div class="banner ok">' + icon('check') + '<div class="cap">Приход отмечен. Можно перейти к итогу встречи.</div></div>' : '') +
          '<button class="btn btn-primary btn-block" data-act="g7-here" data-arg="' + id + '">' + (myMark ? 'Перейти к итогу' : 'Я на месте') + '</button>' +
          '</div></div>';
      }
      const mid = (/^mt\d+$/.test(id)) ? id : 'mt2';
      const m = P.meet(mid), w = meetWho(m);
      return '<div class="scr">' +
        D.head(Object.assign({ eyebrow: 'Отметка прихода', title: 'Я на месте', sub: esc(m.space), paren: paren('покажите QR пространства или подтвердите вручную') }, backOf('G4/' + mid))) +
        '<div class="ppl-body">' +
        '<div class="scan-stage ppl-scan"><div class="scan-frame"><i class="c"></i></div><div class="scan-line"></div>' +
        '<div class="scan-hint">Наведите камеру на QR ' + (m.table ? 'у стола ' + m.table : 'в точке встречи') + '</div></div>' +
        '<div class="ppl-box pad"><div class="r-title" style="font-size:15px">' + esc(m.place) + '</div><div class="r-sub">' + esc(w.name) + ' · ' + esc(range(m.start, m.dur)) + '</div>' +
        '<div class="ppl-note">Если камера не работает, подтвердите приход кнопкой ниже.</div></div>' +
        (m.arrived ? '<div class="banner ok">' + icon('check') + '<div class="cap">Приход отмечен. Можно перейти к итогу встречи.</div></div>' : '') +
        '<button class="btn btn-primary btn-block" data-act="g7-here" data-arg="' + mid + '">' + (m.arrived ? 'Перейти к итогу' : 'Я на месте') + '</button>' +
        '</div></div>';
    }
  });
  D.action('g7-here', el => {
    const id = el.dataset.arg, v = meetEntry(id);
    if (v) {
      const r = M.markPresent(id);
      if (r.ok) { location.hash = '#/G8/' + id; D.toast('Приход отмечен: ' + v.place); return; }
      if (r.error === 'invalid_state' || r.error === 'forbidden') { D.toast('Отметка будет доступна незадолго до начала встречи'); return; }
      D.toast('Не удалось отметить приход'); return;
    }
    const m = P.meet(id);
    const first = m && !m.arrived;
    if (m) { m.arrived = true; }
    location.hash = '#/G8/' + id;
    if (first) { D.toast('Приход отмечен: ' + m.place); }
  });

  /* ================= G8 «Итог встречи» =================
     meet.js-встреча (held): вердикт useful/not_now + следующий шаг → outcome().
     legacy-бронь: прежний трёхшаговый поток. */

  const VERDICT_OPTS = [['useful', 'Было полезно'], ['not_now', 'Не в этот раз']];
  const STEP_OPTS = [['message', 'Написать сообщение'], ['meeting', 'Встреча'], ['intro', 'Познакомить'], ['none', 'Ничего']];
  const STEP_RU = { message: 'написать сообщение', meeting: 'встреча', intro: 'познакомить', none: 'ничего' };

  function g8Cur(id) {
    const st = D.st('G8'); st.by = st.by || {};
    if (!st.by[id]) {
      const f = findAny(id);
      const held = f && ((f.kind === 'm4' && f.v.state === 'held') || (f.kind === 'legacy' && (f.m.arrived || f.m.status === 'held')));
      st.by[id] = { arrived: !!held, verdict: null, step: null, note: '', saved: false };
    }
    return st.by[id];
  }
  const g8Id = () => { const r = routeParam(); return findAny(r) ? r : 'mt2'; };

  D.register('G8', {
    tab: 'F1',
    meta: {
      title: 'G8 · Исход встречи',
      role: 'Участник встречи',
      fr: ['FR-MEET-06', 'FR-MEET-10', 'FR-MEET-11'],
      ac: ['AC-MEET-07', 'AC-MEET-08'],
      what: [
        'Отметка «я пришёл», вопрос «Как прошла встреча?»: «Было полезно» или «Не в этот раз».',
        'Следующий шаг: сообщение, встреча, познакомить или ничего; заметка до 280 знаков.',
        'Сохранение: исход остаётся у вас; договорённость уходит второй стороне на подтверждение (G9).'
      ],
      rules: [
        'Экран исхода предлагается после окончания встречи; исход приватен по умолчанию (FR-MEET-10).',
        'Договорённость фиксирует инициатор, вторая сторона подтверждает или правит.'
      ],
      depends: ['FR-MEET-10', 'FR-MEET-11']
    },
    html(ctx) {
      const id = g8Id();
      const f = findAny(id);
      if (!f) { return '<div class="scr">' + D.head({ back: 'G1', eyebrow: 'Встреча', title: 'Итог встречи', paren: paren('') }) + '<div class="ppl-body"><div class="card ppl-empty"><div class="e-title">Встреча не найдена</div></div></div></div>'; }
      if (f.kind === 'm4') { return g8Meet4(f.v, id); }
      return g8Legacy(f.m, id);
    },
    mount(host) {
      const ta = host.querySelector('#g8-note');
      if (ta) {
        const id = g8Id();
        ta.addEventListener('input', () => { g8Cur(id).note = ta.value.slice(0, 280); });
      }
    }
  });
  /* ---- meet.js-ветка ---- */
  function g8Meet4(v, id) {
    const c = g8Cur(id), w = v.when;
    const sub = esc(v.whoName) + ' · ' + esc(v.place);
    const done = v.hasMyOutcome || c.saved;
    if (done) {
      const my = v.outcomes && v.outcomes.me;
      return '<div class="scr">' +
        D.head({ back: 'G1', eyebrow: 'Итог встречи', title: 'Итог сохранён', sub: sub, paren: paren('исход виден только вам') }) +
        '<div class="ppl-body"><div class="banner ok">' + icon('check') + '<div><div class="b-title">' + esc(my ? VERDICT_OPTS.filter(o => o[0] === my.verdict)[0][1] : 'Встреча') + '</div><div class="cap">' +
        (my && my.nextStepKind !== 'none' ? 'Договорённость «' + esc(STEP_RU[my.nextStepKind]) + '» отправлена на подтверждение.' : 'Следующих шагов нет.') + '</div></div></div>' +
        '<button class="btn btn-primary btn-block" data-go="G9">Договорённости</button>' +
        '<button class="btn btn-secondary btn-block" data-go="G1">К встречам</button></div></div>';
    }
    if (c.verdict == null) {
      return '<div class="scr">' +
        D.head(Object.assign({ eyebrow: esc(v.whoName), title: 'Как прошла встреча?', sub: esc(v.place) + ' · ' + esc(v.when.time), paren: paren('исход остаётся у вас') }, backOf('G4/' + id))) +
        '<div class="ppl-body"><div class="ppl-steps">' + VERDICT_OPTS.map(o => '<button class="ppl-step" data-act="g8-verdict" data-arg="' + id + '|' + o[0] + '"><span>' + esc(o[1]) + '</span>' + icon('chevR') + '</button>').join('') + '</div></div></div>';
    }
    if (c.step == null) {
      return '<div class="scr">' +
        D.head({ backAct: 'g8-back', eyebrow: 'Следующий шаг', title: 'Что дальше?', sub: 'Срок: 3 дня на выполнение', paren: paren(VERDICT_OPTS.filter(o => o[0] === c.verdict)[0][1]) }) +
        '<div class="ppl-body"><div class="ppl-steps">' + STEP_OPTS.map(o => '<button class="ppl-step" data-act="g8-step" data-arg="' + id + '|' + o[0] + '"><span>' + esc(o[1]) + '</span>' + icon('chevR') + '</button>').join('') + '</div></div></div>';
    }
    return '<div class="scr">' +
      D.head({ backAct: 'g8-reset', eyebrow: 'Итог встречи', title: 'Сохранить?', sub: sub + ' · ' + esc(v.when.time), paren: paren('исход виден только вам') }) +
      '<div class="ppl-body">' +
      '<div class="ppl-box pad"><div class="r-title" style="font-size:14.5px">' + esc(VERDICT_OPTS.filter(o => o[0] === c.verdict)[0][1]) + '</div>' +
      '<div class="ppl-note">Следующий шаг: ' + esc(STEP_OPTS.filter(o => o[0] === c.step)[0][1]) + (c.step !== 'none' ? ' · срок 3 дня' : '') + '</div></div>' +
      '<div class="field ppl-textarea-wrap"><label for="g8-note">Заметка <span class="cap">· необязательно, до 280 знаков</span></label>' +
      '<textarea class="textarea" id="g8-note" maxlength="280" placeholder="О чём договорились, что прислать, к кому обратиться">' + esc(c.note) + '</textarea>' +
      '<div class="counter"><span>' + c.note.length + ' / 280</span></div></div>' +
      '<button class="btn btn-primary btn-block" data-act="g8-save4" data-arg="' + id + '">Сохранить итог</button></div></div>';
  }
  /* ---- legacy-ветка (прежний поток) ---- */
  function g8Legacy(m, id) {
    const c = g8Cur(id), w = meetWho(m), O = F.MEET_OUTCOME;
    const due = O.dueInDays + ' ' + plural(O.dueInDays, ['день', 'дня', 'дней']);
    const sub = esc(w.name) + ' · ' + esc(m.space);
    if (!c.arrived && !c.saved) {
      return '<div class="scr">' +
        D.head(Object.assign({ eyebrow: 'Встреча · ' + esc(range(m.start, m.dur)), title: 'Отметьте приход', sub: sub, paren: paren('отметка фиксирует ваше участие') }, backOf('G4/' + id))) +
        '<div class="ppl-body"><div class="ppl-box pad" style="text-align:center"><div class="ppl-big">' + esc(range(m.start, m.dur)) + '</div><div class="r-sub">' + esc(w.name) + '</div></div>' +
        '<button class="btn btn-primary btn-block" data-act="g8-arrive" data-arg="' + id + '">' + icon('check') + 'Я пришёл на встречу</button>' +
        '<button class="btn btn-ghost btn-block" data-act="g8-noshow-ask" data-arg="' + id + '">Не смогу прийти</button></div></div>';
    }
    if (c.saved) {
      return '<div class="scr">' +
        D.head({ back: 'G1', eyebrow: 'Итог встречи', title: 'Итог сохранён', sub: sub, paren: paren('исход виден только вам') }) +
        '<div class="ppl-body"><div class="banner ok">' + icon('check') + '<div><div class="b-title">' + esc(c.outcome == null ? 'Встреча отменена' : O.options[c.outcome]) + '</div><div class="cap">' +
        (c.step != null && c.step !== 4 ? 'Договорённость «' + esc(O.nextSteps[c.step]) + '» отправлена на подтверждение, срок ' + due + '.' : 'Следующих шагов нет.') + '</div></div></div>' +
        (c.step != null && c.step !== 4 ? '<button class="btn btn-primary btn-block" data-go="G9">Договорённости</button>' : '') +
        '<button class="btn btn-secondary btn-block" data-go="G1">К встречам</button></div></div>';
    }
    if (c.outcome == null) {
      return '<div class="scr">' +
        D.head(Object.assign({ eyebrow: esc(w.name), title: esc(O.q), sub: esc(range(m.start, m.dur)) + ' · ' + esc(m.space), paren: paren('исход остаётся у вас') }, backOf('G4/' + id))) +
        '<div class="ppl-body"><div class="ppl-steps">' + O.options.map((o, i) => '<button class="ppl-step" data-act="g8-outcome" data-arg="' + id + '|' + i + '"><span>' + esc(o) + '</span>' + icon('chevR') + '</button>').join('') + '</div></div></div>';
    }
    if (c.step == null) {
      return '<div class="scr">' +
        D.head({ backAct: 'g8-back', eyebrow: 'Следующий шаг', title: 'Что дальше?', sub: 'Срок: ' + due + ' на выполнение', paren: paren(O.options[c.outcome]) }) +
        '<div class="ppl-body"><div class="ppl-steps">' + O.nextSteps.map((s, i) => '<button class="ppl-step" data-act="g8-step" data-arg="' + id + '|' + i + '"><span>' + esc(cap1(s)) + '</span>' + icon('chevR') + '</button>').join('') + '</div></div></div>';
    }
    return '<div class="scr">' +
      D.head({ backAct: 'g8-reset', eyebrow: 'Итог встречи', title: 'Сохранить?', sub: esc(w.name) + ' · ' + esc(range(m.start, m.dur)), paren: paren('исход виден только вам') }) +
      '<div class="ppl-body">' +
      '<div class="ppl-box pad"><div class="r-title" style="font-size:14.5px">' + esc(O.options[c.outcome]) + '</div>' +
      '<div class="ppl-note">Следующий шаг: ' + esc(O.nextSteps[c.step]) + (c.step !== 4 ? ' · срок ' + due : '') + '</div></div>' +
      '<div class="field ppl-textarea-wrap"><label for="g8-note">Заметка <span class="cap">· необязательно, до 280 знаков</span></label>' +
      '<textarea class="textarea" id="g8-note" maxlength="280" placeholder="О чём договорились, что прислать, к кому обратиться">' + esc(c.note) + '</textarea>' +
      '<div class="counter"><span>' + c.note.length + ' / 280</span></div></div>' +
      '<button class="btn btn-primary btn-block" data-act="g8-save" data-arg="' + id + '">Сохранить итог</button></div></div>';
  }
  /* действия meet.js-исхода */
  D.action('g8-verdict', el => { const a = el.dataset.arg.split('|'); g8Cur(a[0]).verdict = a[1]; D.rerender(); });
  /* выбор следующего шага: meet.js — строки STEP_OPTS, legacy — индексы O.nextSteps */
  D.action('g8-step', el => {
    const a = el.dataset.arg.split('|'), c = g8Cur(a[0]), f = findAny(a[0]);
    c.step = (f && f.kind === 'm4') ? a[1] : parseInt(a[1], 10);
    D.rerender();
  });
  D.action('g8-back', () => {
    const id = g8Id(), c = g8Cur(id), f = findAny(id);
    if (f && f.kind === 'm4') { c.verdict = null; } else { c.outcome = null; c.step = null; }
    D.rerender();
  });
  D.action('g8-reset', () => { g8Cur(g8Id()).step = null; D.rerender(); });
  D.action('g8-save4', el => {
    const id = el.dataset.arg, c = g8Cur(id), v = meetEntry(id);
    if (!v) { return; }
    const r = M.outcomeMeeting(id, c.verdict, c.step || 'none');
    if (!r.ok) { D.toast('Не удалось сохранить итог'); return; }
    if (c.step && c.step !== 'none') {
      const stepTxt = STEP_OPTS.filter(o => o[0] === c.step)[0][1];
      S.agreements.push({ id: 'ag' + (S.seq++), who: v.other, whoLabel: v.whoName, meetId: id, initiator: 'me',
        step: stepTxt, text: c.note || ('Следующий шаг после встречи: ' + stepTxt.toLowerCase()), due: 'через 3 дня', status: 'wait' });
    }
    c.saved = true;
    D.rerender(); D.toast('Итог сохранён');
  });
  /* действия legacy-исхода (прежние) */
  D.action('g8-arrive', el => { const c = g8Cur(el.dataset.arg); c.arrived = true; c.outcome = null; c.step = null; D.rerender(); D.toast('Приход отмечен'); });
  D.action('g8-outcome', el => { const a = el.dataset.arg.split('|'); g8Cur(a[0]).outcome = parseInt(a[1], 10); D.rerender(); });
  D.action('g8-noshow-ask', el => {
    const f = findAny(el.dataset.arg), m = f && f.kind === 'legacy' ? f.m : null;
    const w = m ? meetWho(m) : { name: 'участник' };
    confirmSheet({
      title: 'Сообщить, что не придёте?',
      body: '<div class="ppl-note">Встреча будет отменена, ' + esc(w.name.split(' ')[0]) + ' получит уведомление, окно освободится.</div>',
      ok: 'Отменить встречу', act: 'g8-noshow-do', arg: el.dataset.arg, danger: true, cancel: 'Оставить'
    });
  });
  D.action('g8-noshow-do', el => {
    const id = el.dataset.arg, f = findAny(id);
    if (f && f.kind === 'm4') {
      const r = M.cancelMeeting(id, 'no_time');
      D.closeSheet();
      if (r.ok) { D.toast('Встреча отменена, вторая сторона уведомлена'); D.rerender(); } else { D.toast('Не удалось отменить встречу'); }
      return;
    }
    const m = f && f.m, c = g8Cur(id);
    if (m) { m.status = 'cancelled'; }
    if (c) { c.saved = true; c.outcome = null; c.step = 4; }
    D.closeSheet(); D.rerender(); D.toast('Встреча отменена, вторая сторона уведомлена');
  });
  D.action('g8-save', el => {
    const m = P.meet(el.dataset.arg), c = g8Cur(m.id), w = meetWho(m), O = F.MEET_OUTCOME;
    if (c.step === 4) { c.saved = true; m.outcome = { result: c.outcome, step: c.step }; m.status = 'held'; D.rerender(); D.toast('Итог встречи сохранён'); return; }
    confirmSheet({
      title: 'Сохранить и предложить договорённость?',
      body: '<div class="ppl-sheet-sum"><div class="ppl-dl">' + sumRow('Исход', O.options[c.outcome]) + sumRow('Следующий шаг', O.nextSteps[c.step]) + sumRow('Срок', O.dueInDays + ' ' + plural(O.dueInDays, ['день', 'дня', 'дней'])) + '</div></div>' +
        '<div class="ppl-note">Исход остаётся у вас. Договорённость уйдёт второй стороне на подтверждение.</div>',
      ok: 'Сохранить и отправить', act: 'g8-do', arg: m.id
    });
  });
  D.action('g8-do', el => {
    const m = P.meet(el.dataset.arg), c = g8Cur(m.id), w = meetWho(m), O = F.MEET_OUTCOME;
    c.saved = true; m.outcome = { result: c.outcome, step: c.step };
    m.status = 'held';
    S.agreements.push({ id: 'ag' + (S.seq++), who: m.who && m.who.type === 'person' ? m.who.id : null, whoLabel: w.name, meetId: m.id, initiator: 'me',
      step: O.nextSteps[c.step], text: c.note || ('Следующий шаг после встречи: ' + O.nextSteps[c.step]), due: 'через ' + O.dueInDays + ' ' + plural(O.dueInDays, ['день', 'дня', 'дней']), status: 'wait' });
    D.closeSheet(); D.rerender(); D.toast('Итог сохранён, договорённость отправлена');
  });
  /* выбор следующего шага: для meet.js-ветки — строки STEP_OPTS, для legacy — индексы (g8-step уже назначен выше) */

  /* ================= G9 «Договорённость» ================= (без изменений модели) */

  const AG_LBL = { wait: 'ждёт подтверждения', you: 'ждёт вашего ответа', done: 'согласовано обеими сторонами' };
  const AG_CLS = { wait: 'wait', you: 'wait', done: 'ok' };
  function agWho(a) {
    if (a.who && person(a.who)) { const p = person(a.who); return { name: p.name, go: 'F2/' + p.id }; }
    return { name: a.whoLabel || 'участник', go: '' };
  }
  function agCard(a) {
    const w = agWho(a), ini = a.initiator === 'me' ? 'вы' : (person(a.initiator) ? person(a.initiator).name : '');
    let acts = '';
    if (a.status === 'you') {
      acts = '<button class="btn btn-primary btn-sm" data-act="g9-ok-ask" data-arg="' + a.id + '">Согласовать</button><button class="btn btn-ghost btn-sm" data-act="g9-edit" data-arg="' + a.id + '">Предложить правку</button>';
    } else if (a.status === 'wait') {
      acts = '<button class="btn btn-ghost btn-sm" data-act="g9-edit" data-arg="' + a.id + '">Изменить</button>';
    }
    const hasMeet = a.meetId && findAny(a.meetId);
    return '<div class="ppl-agr"><div class="tt">' + esc(cap1(a.step)) + '</div>' +
      '<div class="ppl-quote">«' + esc(a.text) + '»</div>' +
      '<div class="ppl-note">Инициатор: ' + esc(ini) + '</div>' +
      '<div class="ppl-tags" style="padding-left:0">' + (w.go ? '<button class="ppl-link" data-go="' + w.go + '">' + icon('user') + esc(w.name) + '</button>' : '<span class="tag">' + esc(w.name) + '</span>') +
      (hasMeet ? '<button class="ppl-link" data-go="G4/' + a.meetId + '">' + icon('clock') + 'Встреча</button>' : '') + '</div>' +
      '<div class="ft"><span class="ppl-st ' + AG_CLS[a.status] + '">' + esc(AG_LBL[a.status]) + '</span>' + tag('срок: ' + a.due, 'tariff') + '</div>' +
      (acts ? '<div class="ppl-acts" style="padding-left:0">' + acts + '</div>' : '') + '</div>';
  }
  D.register('G9', {
    tab: 'F1',
    meta: {
      title: 'G9 · Договорённость',
      role: 'Участник встреч',
      fr: ['FR-MEET-10', 'FR-MEET-11'],
      ac: ['AC-MEET-07', 'AC-MEET-08'],
      what: [
        'Список договорённостей после встреч: следующий шаг, текст, срок, инициатор, ссылка на встречу.',
        'Состояния: «ждёт подтверждения», «ждёт вашего ответа», «согласовано обеими сторонами».'
      ],
      rules: [
        'Договорённость фиксирует инициатор; вторая сторона подтверждает или правит (FR-MEET-10).',
        'Любая правка сбрасывает подтверждение.'
      ],
      depends: ['FR-MEET-10', 'D-47']
    },
    html() {
      const list = S.agreements;
      const you = list.filter(a => a.status === 'you'), wait = list.filter(a => a.status === 'wait'), done = list.filter(a => a.status === 'done');
      return '<div class="scr">' +
        D.head(Object.assign({ eyebrow: 'После встреч', title: 'Договорённости', sub: 'Следующие шаги и их согласование', paren: paren('согласовано, когда ответят обе стороны') }, backOf('G1'))) +
        '<div class="ppl-body">' +
        (you.length ? '<div class="ppl-sec">Ждут вашего ответа</div>' + you.map(agCard).join('') : '') +
        (wait.length ? '<div class="ppl-sec">Ждут подтверждения</div>' + wait.map(agCard).join('') : '') +
        (done.length ? '<div class="ppl-sec">Согласованные</div>' + done.map(agCard).join('') : '') +
        (!list.length ? '<div class="card ppl-empty"><div class="e-title">Договорённостей нет</div><div class="e-text">После встречи отметьте итог: договорённость появится здесь.</div></div>' : '') +
        '<button class="btn btn-secondary btn-block" data-act="g9-new">' + icon('plus') + 'Предложить договорённость</button>' +
        '<div class="ppl-note">Напомним о следующем шаге через 3, 7 и 30 дней: настройка в разделе «Уведомления».</div>' +
        '</div></div>';
    }
  });
  D.action('g9-ok-ask', el => {
    const a = S.agreements.filter(x => x.id === el.dataset.arg)[0], w = agWho(a);
    confirmSheet({
      title: 'Согласовать договорённость?',
      body: '<div class="ppl-sheet-sum"><div class="ppl-dl">' + sumRow('С кем', w.name) + sumRow('Шаг', cap1(a.step)) + sumRow('Срок', a.due) + '</div></div><div class="ppl-quote">«' + esc(a.text) + '»</div>' +
        '<div class="ppl-note" style="margin-top:8px">После вашего ответа договорённость получит статус «согласовано обеими сторонами».</div>',
      ok: 'Согласовать', act: 'g9-ok-do', arg: a.id
    });
  });
  D.action('g9-ok-do', el => {
    const a = S.agreements.filter(x => x.id === el.dataset.arg)[0];
    a.status = 'done'; D.closeSheet(); D.rerender(); D.toast('Договорённость согласована');
  });
  D.action('g9-edit', el => {
    const a = S.agreements.filter(x => x.id === el.dataset.arg)[0];
    D.openSheet('<div class="sheet-title">' + (a.status === 'you' ? 'Предложить правку' : 'Изменить текст') + '</div>' +
      '<div class="ppl-note" style="margin-bottom:8px">После правки подтверждение сбрасывается: вторая сторона согласует текст заново.</div>' +
      '<div class="field ppl-textarea-wrap"><textarea class="textarea" id="g9-text" maxlength="280" aria-label="Текст договорённости">' + esc(a.text) + '</textarea></div>' +
      '<div class="ppl-sheet-actions"><button class="btn btn-primary btn-block" data-act="g9-edit-do" data-arg="' + a.id + '">Отправить на подтверждение</button>' +
      '<button class="btn btn-ghost btn-block" data-act="sheet-close">Отмена</button></div>');
  });
  D.action('g9-edit-do', el => {
    const a = S.agreements.filter(x => x.id === el.dataset.arg)[0], t = (document.getElementById('g9-text') || {}).value || '';
    if (t.trim().length < 5) { D.toast('Опишите договорённость, не короче 5 знаков'); return; }
    a.text = t.trim().slice(0, 280); a.status = 'wait'; a.initiator = 'me';
    D.closeSheet(); D.rerender(); D.toast('Правка отправлена, подтверждение сброшено');
  });
  D.action('g9-new', () => {
    const steps = ['написать сообщение', 'встреча', 'познакомить'];
    D.openSheet('<div class="sheet-title">Предложить договорённость</div>' +
      '<div class="field"><label for="g9-who">С кем</label><select class="input" id="g9-who">' + P.CONTACTS.map(c => '<option value="' + c.pid + '">' + esc(person(c.pid).name) + '</option>').join('') + '</select></div>' +
      '<div class="field" style="margin-top:10px"><label for="g9-step">Следующий шаг</label><select class="input" id="g9-step">' + steps.map(s => '<option>' + esc(s) + '</option>').join('') + '</select></div>' +
      '<div class="field ppl-textarea-wrap" style="margin-top:10px"><label for="g9-text">Что договорились сделать</label><textarea class="textarea" id="g9-text" maxlength="280" placeholder="Например: пришлю расчёт до пятницы"></textarea></div>' +
      '<div class="ppl-note" style="margin-top:8px">Договорённость уйдёт второй стороне на подтверждение, срок 3 дня.</div>' +
      '<div class="ppl-sheet-actions"><button class="btn btn-primary btn-block" data-act="g9-new-do">Отправить на подтверждение</button><button class="btn btn-ghost btn-block" data-act="sheet-close">Отмена</button></div>');
  });
  D.action('g9-new-do', () => {
    const who = (document.getElementById('g9-who') || {}).value, step = (document.getElementById('g9-step') || {}).value, t = ((document.getElementById('g9-text') || {}).value || '').trim();
    if (t.length < 5) { D.toast('Опишите договорённость, не короче 5 знаков'); return; }
    S.agreements.push({ id: 'ag' + (S.seq++), who: who, meetId: null, initiator: 'me', step: step, text: t.slice(0, 280), due: 'через 3 дня', status: 'wait' });
    D.closeSheet(); D.rerender(); D.toast('Договорённость отправлена на подтверждение');
  });

  /* ================= G10 «Hosted Buyer» ================= */

  D.register('G10', {
    tab: 'F1',
    meta: {
      title: 'G10 · Hosted Buyer',
      role: 'Участник, приглашённый покупатель',
      fr: ['FR-MEET-07', 'FR-MEET-09', 'FR-PPL-02'],
      ac: ['AC-MEET-04'],
      what: [
        'Карточка приглашённого покупателя (Hosted Buyer): компания, что ищет, обязательство «20 встреч» и сколько проведено.',
        'Кто может записаться: участник со своим продуктом; показаны ваши продукты и ваша заявка к покупателю.'
      ],
      rules: [
        'Приглашённый покупатель берёт обязательство провести 20 встреч за билет (D-25).',
        'Записаться может участник со своим продуктом.'
      ],
      depends: ['D-25', 'D-07', 'FR-MEET-07']
    },
    html() {
      const hb = F.HB, p = person('p02'), c = P.company('p02'), prods = F.productsOf('co00');
      const m = U.meetOf('p02');
      const meetLink = m && m.id ? (String(m.id).indexOf('rq-') === 0 ? 'G3/' : 'G4/') + m.id : 'G4/mt2';
      return '<div class="scr">' +
        D.head(Object.assign({ eyebrow: 'Приглашённый покупатель', title: esc(hb.name), sub: esc(hb.company) + ' · ' + esc(hb.role), paren: paren('Hosted Buyer · обязательство 20 встреч') }, backOf('G1'))) +
        '<div class="ppl-body">' +
        '<button class="ppl-who" data-go="F2/p02">' + avatar(hb.name, 'sm') + '<span class="grow"><span class="r-title">' + esc(hb.name) + '</span><span class="r-sub">' + esc(hb.company) + (P.goalOf('p02') ? ' · цель: ' + esc(P.goalOf('p02')) : '') + '</span></span><span class="ppl-hb">Hosted Buyer</span>' + icon('chevR') + '</button>' +
        '<div class="ppl-box pad"><div class="ppl-note">Что ищет</div><div class="r-title">' + esc(hb.seeks) + '</div>' +
        (c ? '<div class="ppl-acts" style="padding-left:0"><button class="btn ppl-quiet btn-sm" data-go="F12/' + c.id + '">Компания</button></div>' : '') + '</div>' +
        '<div class="ppl-kpis"><div class="kpi-cell"><div class="k">Обязательство</div><div class="v">' + hb.quota.total + '<span class="k"> встреч</span></div></div>' +
        '<div class="kpi-cell"><div class="k">Проведено</div><div class="v">' + hb.quota.done + '<span class="k"> · осталось ' + hb.quota.left + '</span></div></div></div>' +
        '<div class="ppl-box pad"><div class="ppl-prog"><span class="progress"><i style="width:' + Math.round(hb.quota.done / hb.quota.total * 100) + '%"></i></span><b>' + hb.quota.done + ' из ' + hb.quota.total + '</b></div></div>' +
        '<div class="ppl-sec">Как записаться</div>' +
        '<div class="ppl-box pad"><div class="ppl-note">Записаться может участник со своим продуктом. ' + (prods.length ? 'У вас он есть, можно подавать заявку:' : 'Добавьте продукт в профиль, чтобы записаться.') + '</div>' +
        prods.map(x => '<button class="ppl-rowlink" data-go="H10/' + x.id + '"><span class="ppl-sq">' + icon('briefcase') + '</span><span class="grow"><span class="r-title">' + esc(x.name) + '</span><span class="r-sub">' + esc(x.kind) + '</span></span>' + icon('chevR') + '</button>').join('') + '</div>' +
        (m ? '<div class="ppl-sec">Ваша заявка</div><div class="ppl-box">' + meetRowCompat(m, meetLink) + '</div>' :
          '<button class="btn btn-primary btn-block" data-act="g10-book">Записаться на встречу</button>') +
        '<div class="ppl-note">Заявки покупателя к экспонентам принимаются автоматически, если экспонент это включил.</div>' +
        '</div></div>';
    }
  });
  function meetRowCompat(m, link) {
    const w = meetWho(m);
    return '<button class="ppl-meet" data-go="' + link + '"><span class="tm">' + esc(m.start || '') + '<small>' + esc(P.dayWord(m.day)) + '</small></span>' +
      '<span class="grow"><span class="r-title">' + esc(w.name) + '</span><span class="r-sub">' + esc(m.place || '') + '</span><span class="ppl-st ' + (MST_CLS[m.status] || '') + '">' + esc(mstOf(m)) + '</span></span>' + icon('chevR') + '</button>';
  }
  D.action('g10-book', () => {
    S.srcMap = S.srcMap || {}; S.srcMap.p02 = 'hb';
    location.hash = '#/F11/p02';
  });

  /* ================= G11 «Нет окон» =================
     Альтернативы через suggest meet.js; лист ожидания — волна 5, здесь только варианты и «по месту». */

  function g11Alts(pid) {
    const pool = (P.COFFEE_PICKS || []).concat(['p12', 'p19', 'p20', 'p23']).filter((v, i, a) => a.indexOf(v) === i && v !== pid && person(v));
    const out = [];
    pool.forEach(id => {
      if (out.length >= 3 || U.meetOf(id)) { return; }
      try {
        const s = M ? M.suggest(id) : null;
        if (s && s.windows && s.windows.length) { out.push({ id: id, w: s.windows[0] }); }
      } catch (e) {}
    });
    return out;
  }
  D.register('G11', {
    tab: 'F1',
    meta: {
      title: 'G11 · Нет окон',
      role: 'Участник',
      fr: ['FR-MEET-12', 'FR-MEET-09'],
      ac: ['AC-MEET-09'],
      what: [
        'Нет свободного окна у вас и у выбранного человека: объяснение причины и три альтернативы — другие люди с общим окном.',
        'Из альтернатив — «Хочу встретиться» (F11) с источником «альтернатива Секретаря».'
      ],
      rules: [
        'Альтернативы учитывают вашу программу и матрицу переездов; предлагаются не менее трёх вариантов (AC-MEET-09).'
      ],
      depends: ['окна встреч', 'Секретарь', 'D-55']
    },
    html(ctx) {
      const pid = (ctx.param && person(ctx.param)) ? ctx.param : 'p04';
      const p = person(pid);
      const s = M ? M.suggest(pid) : null;
      const reason = !P.hasAvail(pid) ? 'В ближайшие дни у этого участника нет открытых окон для встреч.' :
        (s && s.reason === 'no_tables_first_day') ? 'Сегодня все столы заняты: ближайшие окна — с завтра.' :
        'Его окна совпадают с вашими встречами и пунктами «Мой путь», или в них заняты все столы.';
      const alts = g11Alts(pid);
      const mine = M ? M.freeNowMine() : null;
      return '<div class="scr">' +
        D.head(Object.assign({ eyebrow: 'Встречи', title: 'Окон нет', sub: esc(p.name) + ' · ' + esc(p.company), paren: paren('Секретарь подобрал три варианта') }, backOf('G2/' + pid))) +
        '<div class="ppl-body">' +
        '<div class="banner info">' + icon('clock') + '<div class="grow"><div class="b-title">Нет общего окна</div><div class="cap">' + esc(reason) + '</div></div></div>' +
        (mine ? '<div class="banner ok">' + icon('check') + '<div class="grow"><div class="b-title">Вы свободны ещё ' + Math.max(0, Math.round((mine.until - TT().now()) / 60)) + ' мин</div><div class="cap">в зоне «' + esc(M.zoneName(mine.zone)) + '» — можно предложить кофе или «по месту».</div></div></div>' : '') +
        '<div class="ppl-sec">Варианты от Секретаря</div>' +
        (alts.length ? alts.map(a => {
          const q = person(a.id), t = M.whenOf(a.w.start, a.w.end);
          return '<div class="ppl-res"><button class="ppl-main" data-go="F2/' + a.id + '">' + avatar(q.name, 'sm') + '<span class="ppl-t"><span class="ppl-name">' + esc(q.name) + tariffTag(q.tariff) + '</span><span class="ppl-role">' + esc(q.role) + ' · ' + esc(q.company) + '</span></span><span class="ppl-chev">' + icon('chevR') + '</span></button>' +
            '<div class="ppl-note">Ближайшее общее окно: ' + esc(cap1(t.dayWord)) + ', ' + esc(t.time) + ' · ' + esc(winDesc(a.w)) + '</div>' +
            '<div class="ppl-acts" style="padding-left:0"><button class="btn btn-secondary btn-sm" data-go="F11/' + a.id + '_alt">Хочу встретиться</button>' +
            '<button class="btn ppl-quiet btn-sm" data-act="g11-coffee" data-arg="' + a.id + '">Предложить кофе</button></div></div>';
        }).join('') : '<div class="card ppl-empty"><div class="e-title">Вариантов пока нет</div><div class="e-text">Общих свободных окон сегодня не осталось. Попробуйте завтра.</div></div>') +
        '<button class="btn btn-ghost btn-block" data-go="G2/' + pid + '">Выбрать другое окно</button>' +
        '</div></div>';
    }
  });
  D.action('g11-coffee', el => {
    const pid = el.dataset.arg, p = person(pid);
    if (!p) { return; }
    if (U.meetOf(pid)) { D.toast('С этим человеком уже есть встреча или заявка'); return; }
    const r = M.coffee(pid, { zone: M.freeNowMine() ? M.freeNowMine().zone : undefined, source: 'coffee' });
    if (r.ok) { D.toast('Приглашение на кофе отправлено: ' + p.name); }
    else { D.toast('Не удалось отправить приглашение на кофе'); }
  });
})();
