/* События аналитики v4: кольцевой буфер, белый список событий AE и свойств, запрет персональных данных, счётчики и ряды по времени.
   Правила: tz/dev/DEV_07_ANALYTICS.md, раздел 1 (принципы A2, A7, A9), раздел 2 (словарь AE-01…AE-62), 6.1 (проверки качества данных).
   Контракт сигнатур: qa/v4/LOGIC_API.md, раздел 4. Чистый модуль: без DOM, localStorage, Math.random, Date и сети; «сейчас» всегда параметр now
   (абсолютные минуты от 25.02 00:00, FIX.logic.time). Внешних запросов ради аналитики нет (A9): буфер живёт в памяти и сериализуется как JSON.

   Буфер buf = { v, max, seq, events: [{ seq, name, ae, ts, props }], evicted, rejected: { unknown_event, pii_found }, droppedKeys }.
   Правила приёма события track.add(buf, name, props, now):
   • имя только из словаря AE (62 имени); неизвестное имя отклоняется кодом unknown_event, в буфер не попадает (DEV-07, 6.1: «неизвестное имя отклоняется»);
   • у каждого события свой список свойств из таблицы раздела 2 плюс общие screen, platform, edition, app_version; остальные ключи отбрасываются
     с причиной not_allowed, событие остаётся;
   • персональные ключи (name, phone, email, text, contact и родственные: имена, телефоны, почта, тексты, адреса, ссылки, запросы, идентификатор человека)
     отбрасываются всегда с причиной personal, событие остаётся (A2, A7);
   • значения только примитивы-коды: строка из латиницы, цифр, «_» и «-» до 64 знаков, целое число, булево, список таких кодов до 12 штук; перечисления и диапазоны
     из таблицы раздела 2 проверяются по списку значений; прочее отбрасывается с причиной bad_value;
   • если в значении разрешённого свойства найден e-mail, телефон или ссылка, событие целиком удаляется кодом pii_found (DEV-07, 6.1: находка — удаление события);
   • буфер кольцевой: при переполнении (по умолчанию 500 событий) уходит самое старое, счётчик evicted растёт, номер seq не повторяется.

   Допущения (продублированы в qa/v4/LOGIC_L3_REPORT.md): набор допустимых ключей по событию берётся из столбца «Свойства» DEV-07 дословно; для свойств, у которых
   значения не названы (results_bucket у AE-31, code у AE-45, mode и tokens_bucket у AE-54, flag у AE-57), проверяется только форма кода;
   корзина results_bucket у AE-24 записывается как 0, 1-9, 10+ (в таблице «1–9» с длинным тире). */
(function () {
  'use strict';
  var FIX = window.FIX = window.FIX || {};
  var L = FIX.logic = FIX.logic || {};

  /* ===================== словарь событий (раздел 2 DEV-07) ===================== */

  /* Правила свойств: s — код; v — версия; d — дата; i — целое; i:a-b — целое в границах; b — булево; l — список кодов; e:x|y — одно из значений */
  var STEPS = 'e:welcome|consents|codex|person|business|goals|seek_give|overview|path|strengthen';
  var URGENCY = 'e:now|today|advance';
  var BUCKET = 'e:0|1-9|10+';
  var DEFS = [
    ['app_installed', { platform: 'e:ios|android|other' }],
    ['app_launch', { display_mode: 'e:standalone|browser', version: 'v' }],
    ['push_permission_result', { result: 'e:granted|denied|dismissed' }],
    ['telegram_linked', { via: 'e:code|link' }],
    ['otp_requested', { channel: 'e:sms|email', resend: 'b' }],
    ['login_succeeded', { is_new: 'b', channel: 'e:sms|email' }],
    ['onboarding_step_viewed', { step: STEPS, pre_consent: 'b' }],
    ['onboarding_step_completed', { step: STEPS, duration_ms: 'i', skipped: 'b' }],
    ['onboarding_step_abandoned', { step: STEPS, reason: 'e:close|back|timeout' }],
    ['blocks_selected', { blocks: 'l', count: 'i' }],
    ['consent_decided', { kind: 's', action: 'e:granted|revoked', doc_version: 'v' }],
    ['codex_accepted', { version: 'v', first_try: 'b' }],
    ['profile_ready', { since_start_s: 'i', cards: 'i' }],
    ['quick_audit_completed', { duration_s: 'i', tasks_added: 'i' }],
    ['goal_main_chosen', { has_task: 'b', just_meet: 'b', horizon_days: 'e:30|60|90' }],
    ['path_built', { reason_code: 'e:first|goals_changed|blocks_changed|session_changed|manual', added: 'i', removed: 'i', versions: 'i' }],
    ['path_item_changed', { change: 'e:added|removed|replaced|confirmed|done|skipped|conflict', kind: 's', source: 's', daypart: 'e:morning|main|evening' }],
    ['day_confirmed', { day: 'd', items: 'i', show_going: 'b' }],
    ['path_version_selected', { kind: 'e:max_business|balance|rest_family' }],
    ['other_ticket_shown', { count: 'i' }],
    ['other_ticket_clicked', { item_kind: 's' }],
    ['help_block_shown', { count: 'i:1-3' }],
    ['help_action', { action: 'e:respond|dismiss' }],
    ['program_filtered', { filters: 'l', results_bucket: BUCKET }],
    ['session_viewed', { session_id: 's', format: 's', label: 's', bookable: 'b' }],
    ['who_goes_opened', { visible_bucket: 'e:under5|5plus' }],
    ['booking_attempted', { session_id: 's', result: 'e:confirmed|waitlisted|overlap|closed|ticket_required|full' }],
    ['booking_cancelled', { by: 'e:person|system|concierge', lead_min: 'i' }],
    ['waitlist_offer_result', { result: 'e:confirmed|expired|declined' }],
    ['session_rated', { session_id: 's', stars: 'i:1-5', tags: 'i' }],
    ['catalog_viewed', { kind: 'e:companies|products', filters_count: 'i', results_bucket: 's' }],
    ['company_viewed', { company_id: 's', from: 'e:catalog|search|path|map|post' }],
    ['study_toggled', { company_id: 's', on: 'b' }],
    ['stand_visited', { stand_id: 's' }],
    ['search_performed', { groups: 'l', q_len: 'i', results: 'i' }],
    ['assistant_hint_opened', { group: 'e:ticket|now|venue|people|rules', example: 'b' }],
    ['people_list_viewed', { filters_count: 'i', circle_on: 'b' }],
    ['suggestion_shown', { band: 'e:business|casual|coffee', count: 'i' }],
    ['coffee_invited', { minutes: 'i:15-30' }],
    ['circle_changed', { tickets_all: 'b', scale_mode: 'e:all|mine_up|mine_only' }],
    ['person_report', { action: 'e:block|report', reason: 's' }],
    ['intro_sent', { context_kind: 'e:card|request|coffee|feed|scan|product' }],
    ['meeting_requested', { urgency: URGENCY, source: 'e:catalog|profile|match|buyer|coffee|intro|request|suggestion|scan|free_now|counter', place_mode: 'e:table|on_site', windows: 'i:1-3' }],
    ['meeting_request_opened', { urgency: URGENCY }],
    ['meeting_responded', { result: 'e:accepted|declined|expired', code: 's', response_s: 'i', auto: 'b' }],
    ['meeting_held', { result: 'e:held|noshow', both_checked_in: 'b' }],
    ['meeting_outcome', { verdict: 'e:useful|not_now', next_step_kind: 'e:message|meeting|intro|none' }],
    ['free_now_set', { minutes: 'e:30|60' }],
    ['feed_post_viewed', { post_id: 's', type: 's', position: 'i' }],
    ['feed_post_published', { type: 's', state: 'e:pending|published', photos: 'i:0-4' }],
    ['feed_post_action', { action: 'e:save|respond|going|hide|report', type: 's' }],
    ['request_state_changed', { state: 'e:responded|helped|closed' }],
    ['chat_event', { action: 'e:opened|joined|message|reported|archived', members: 'i' }],
    ['assistant_asked', { mode: 's', fallback: 'b', with_source: 'b', tokens_bucket: 's' }],
    ['voice_input_used', { result: 'e:ok|failed|cancelled' }],
    ['entry_scanned', { result: 'e:ok|not_in_list|already|wrong_hall|revoked|manual', offline: 'b' }],
    ['hall_scanned', { hall_id: 's', direction: 'e:in|out', flag: 's', offline: 'b' }],
    ['contact_scanned', { company_id: 's', has_consent: 'b', first: 'b', offline: 'b' }],
    ['offer_event', { offer_id: 's', event: 'e:view|click|response' }],
    ['workshop_signup', { session_id: 's', company_id: 's' }],
    ['console_action', { kind: 'e:dictionary_publish|param_change|flag_change|snapshot_apply|import_apply|broadcast_sent', role: 's' }],
    ['moderation_decided', { action: 'e:approve|reject|hide|warn|mute', source: 's', response_s: 'i', sla_met: 'b' }]
  ];
  /* общие поля всех событий, которые клиент может приложить к свойствам (person_ref и session_ref добавляет транспорт, не логика) */
  var COMMON = { screen: 's', platform: 'e:ios|android|web', edition: 's', app_version: 'v' };

  /* Персональные и свободные поля, которых в событиях быть не может (A2, A7). Сравнение без учёта регистра, camelCase приводится к snake_case. */
  var PERSONAL = ['name', 'first_name', 'last_name', 'middle_name', 'patronymic', 'surname', 'full_name', 'fullname', 'fio', 'nickname', 'login', 'username', 'user_name',
    'phone', 'phone_number', 'mobile', 'tel', 'email', 'e_mail', 'mail', 'telegram', 'tg', 'whatsapp', 'viber', 'instagram', 'handle',
    'text', 'message', 'msg', 'body', 'comment', 'comments', 'note', 'notes', 'query', 'q', 'search', 'title', 'description', 'caption', 'content',
    'contact', 'contacts', 'address', 'link', 'url', 'photo', 'avatar', 'person_id', 'user_id', 'member_id', 'person', 'user', 'ip', 'token', 'password', 'secret',
    'inn', 'company_name', 'birthday', 'birthdate', 'geo', 'lat', 'lng', 'lon', 'location'];

  var AE_BY_NAME = {}, NAMES = [];
  DEFS.forEach(function (d, i) {
    var id = 'AE-' + (i < 9 ? '0' : '') + (i + 1);
    AE_BY_NAME[d[0]] = { id: id, props: d[1] };
    NAMES.push(d[0]);
  });

  /* ===================== мелкие помощники ===================== */

  function clone(v) { return v === undefined ? v : JSON.parse(JSON.stringify(v)); }
  function isNum(x) { return typeof x === 'number' && isFinite(x); }
  function isInt(x) { return isNum(x) && Math.floor(x) === x && Math.abs(x) <= 2147483647; }
  function needNow(now, where) {
    if (!isNum(now)) { throw new TypeError('track.' + where + ': now должен быть числом (минуты от 25.02 00:00)'); }
    return now;
  }
  function fail(code, extra) {
    var r = { ok: false, code: code };
    if (extra) { Object.keys(extra).forEach(function (k) { r[k] = extra[k]; }); }
    return r;
  }
  function snake(key) { return String(key).replace(/([a-z0-9])([A-Z])/g, '$1_$2').replace(/[^A-Za-z0-9]+/g, '_').toLowerCase(); }
  function isPersonal(key) { return PERSONAL.indexOf(snake(key)) >= 0; }
  function checkBuf(buf, where) {
    if (!buf || typeof buf !== 'object' || !Array.isArray(buf.events) || !isNum(buf.max)) { throw new TypeError('track.' + where + ': нужен буфер track.create'); }
    return buf;
  }

  /* ===================== проверка значений ===================== */

  var RE_CODE = /^[A-Za-z0-9][A-Za-z0-9_\-]{0,63}$/;
  var RE_VERSION = /^\d+(?:\.\d+){0,3}$/;
  var RE_DATE = /^(?:\d{2}\.\d{2}|\d{4}-\d{2}-\d{2})$/;
  /* маски ПДн для значений разрешённых свойств (DEV-07, 6.1): e-mail, телефон, ссылка */
  var RE_EMAIL = /[A-Za-z0-9._%+\-]+@[A-Za-z0-9\-]+(?:\.[A-Za-z0-9\-]+)*\.[A-Za-z]{2,}/;
  var RE_PHONE = [/\+\d[\d\s\-().]{8,}\d/, /(^|[^\d])\(?\d{3}\)?[\s\-.]\d{3}[\s\-.]\d{2}[\s\-.]\d{2}(?!\d)/, /^\+?\d{10,15}$/];
  var RE_LINK = [/https?:\/\//i, /(^|[^A-Za-z0-9])www\./i, /(^|[^A-Za-z0-9])t\.me\//i,
    /(^|[^A-Za-z0-9\-.@])(?:[A-Za-z0-9][A-Za-z0-9\-]*\.)+(?:ru|com|org|net|io|me|su|info|biz|co|ua|by|kz|app|dev|ly|gl|tv|xyz|online|site|shop|store|cc|pro|tech|club|top)(?![A-Za-z0-9])/i];
  function looksPersonal(s) {
    if (RE_EMAIL.test(s)) { return true; }
    return RE_PHONE.concat(RE_LINK).some(function (re) { return re.test(s); });
  }
  function piiIn(v) {
    if (typeof v === 'string') { return looksPersonal(v); }
    if (Array.isArray(v)) { return v.some(function (x) { return typeof x === 'string' && looksPersonal(x); }); }
    return false;
  }

  /* значение под правилом: true, если подходит */
  function fits(rule, v) {
    if (rule === 'b') { return typeof v === 'boolean'; }
    if (rule === 'i') { return isInt(v); }
    if (rule === 's') { return typeof v === 'string' && RE_CODE.test(v); }
    if (rule === 'v') { return typeof v === 'string' && (RE_VERSION.test(v) || RE_CODE.test(v)); }
    if (rule === 'd') { return typeof v === 'string' && RE_DATE.test(v); }
    if (rule === 'l') { return Array.isArray(v) && v.length <= 12 && v.every(function (x) { return typeof x === 'string' && RE_CODE.test(x); }); }
    if (rule.indexOf('i:') === 0) {
      var lim = rule.slice(2).split('-');
      return isInt(v) && v >= Number(lim[0]) && v <= Number(lim[1]);
    }
    if (rule.indexOf('e:') === 0) {
      if (typeof v !== 'string' && !isNum(v)) { return false; }
      return rule.slice(2).split('|').indexOf(String(v)) >= 0;
    }
    return false;
  }

  /* track.sanitize(name, props) → { ok, props, dropped: [{ key, reason }] } | { ok: false, code: 'unknown_event' | 'pii_found' }; ничего не пишет */
  function sanitize(name, props) {
    if (typeof name !== 'string') { throw new TypeError('track: имя события должно быть строкой'); }
    if (props !== undefined && props !== null && (typeof props !== 'object' || Array.isArray(props))) { throw new TypeError('track: props должен быть объектом'); }
    var def = Object.prototype.hasOwnProperty.call(AE_BY_NAME, name) ? AE_BY_NAME[name] : null;
    if (!def) { return fail('unknown_event', { name: name }); }
    var src = props || {}, out = {}, dropped = [], found = null;
    Object.keys(src).sort().forEach(function (k) {
      var v = src[k];
      if (v === undefined) { return; }
      if (isPersonal(k)) { dropped.push({ key: k, reason: 'personal' }); return; }
      var rule = Object.prototype.hasOwnProperty.call(def.props, k) ? def.props[k] : (Object.prototype.hasOwnProperty.call(COMMON, k) ? COMMON[k] : null);
      if (!rule) { dropped.push({ key: k, reason: 'not_allowed' }); return; }
      if (piiIn(v)) { if (found === null) { found = k; } return; }
      if (!fits(rule, v)) { dropped.push({ key: k, reason: 'bad_value' }); return; }
      out[k] = clone(v);
    });
    if (found !== null) { return fail('pii_found', { name: name, key: found }); }
    return { ok: true, name: name, ae: def.id, props: out, dropped: dropped };
  }

  /* ===================== кольцевой буфер ===================== */

  /* track.create({ max: 500 }) → буфер; max — целое от 1 */
  function create(opts) {
    var max = opts && opts.max !== undefined ? opts.max : 500;
    if (!isInt(max) || max < 1) { throw new TypeError('track.create: max должен быть целым числом от 1'); }
    return { v: 1, max: max, seq: 0, events: [], evicted: 0, rejected: { unknown_event: 0, pii_found: 0 }, droppedKeys: 0 };
  }

  /* track.add(buf, name, props, now) → { ok: true, event, dropped } | { ok: false, code: 'unknown_event' | 'pii_found' }
     При переполнении самое старое событие уходит из буфера. Входной props не меняется. */
  function add(buf, name, props, now) {
    checkBuf(buf, 'add');
    needNow(now, 'add');
    var s = sanitize(name, props);
    if (!s.ok) { buf.rejected[s.code] = (buf.rejected[s.code] || 0) + 1; return s; }
    buf.seq += 1;
    var ev = { seq: buf.seq, name: s.name, ae: s.ae, ts: now, props: s.props };
    buf.events.push(ev);
    while (buf.events.length > buf.max) { buf.events.shift(); buf.evicted += 1; }
    buf.droppedKeys += s.dropped.length;
    return { ok: true, event: clone(ev), dropped: s.dropped };
  }

  function matching(buf, name) {
    return buf.events.filter(function (e) { return name === undefined || name === null || e.name === name; });
  }

  /* track.counts(buf[, name]) → число событий с этим именем в буфере; без имени — объект { имя: число } по алфавиту */
  function counts(buf, name) {
    checkBuf(buf, 'counts');
    if (name !== undefined && name !== null) { return matching(buf, name).length; }
    var by = {};
    buf.events.forEach(function (e) { by[e.name] = (by[e.name] || 0) + 1; });
    var out = {};
    Object.keys(by).sort().forEach(function (k) { out[k] = by[k]; });
    return out;
  }

  /* track.series(buf, name, bucketMin) → [{ start, end, count }]: корзины по bucketMin минут (от 25.02 00:00) от первой до последней с событиями,
     пустые между ними с нулём; name null — все события */
  function series(buf, name, bucketMin) {
    checkBuf(buf, 'series');
    if (!isInt(bucketMin) || bucketMin < 1) { throw new TypeError('track.series: bucketMin должен быть целым числом минут от 1'); }
    var ev = matching(buf, name);
    if (!ev.length) { return []; }
    var lo = Infinity, hi = -Infinity, by = {};
    ev.forEach(function (e) {
      var b = Math.floor(e.ts / bucketMin);
      by[b] = (by[b] || 0) + 1;
      if (b < lo) { lo = b; }
      if (b > hi) { hi = b; }
    });
    var out = [];
    for (var b = lo; b <= hi; b++) { out.push({ start: b * bucketMin, end: (b + 1) * bucketMin, count: by[b] || 0 }); }
    return out;
  }

  /* track.list(buf[, { name?, limit? }]) → копии событий от старых к новым; limit оставляет последние */
  function list(buf, opts) {
    checkBuf(buf, 'list');
    opts = opts || {};
    var ev = matching(buf, opts.name);
    if (isInt(opts.limit) && opts.limit >= 0) { ev = opts.limit === 0 ? [] : ev.slice(-opts.limit); }
    return clone(ev);
  }

  /* track.stats(buf) → { size, max, total, evicted, rejected: { unknown_event, pii_found }, droppedKeys } */
  function stats(buf) {
    checkBuf(buf, 'stats');
    return { size: buf.events.length, max: buf.max, total: buf.seq, evicted: buf.evicted, rejected: clone(buf.rejected), droppedKeys: buf.droppedKeys };
  }

  /* track.clear(buf): очистка очереди (например, после отказа от согласия pd, DEV-07 A4); счётчики отказов и номер seq сохраняются */
  function clear(buf) {
    checkBuf(buf, 'clear');
    var n = buf.events.length;
    buf.events.length = 0;
    return { ok: true, removed: n };
  }

  var AE_EXPORT = {};
  NAMES.forEach(function (n) { AE_EXPORT[n] = { id: AE_BY_NAME[n].id, props: clone(AE_BY_NAME[n].props) }; });

  L.track = {
    AE: AE_EXPORT, NAMES: NAMES.slice(), COMMON_PROPS: clone(COMMON), PERSONAL_KEYS: PERSONAL.slice(), MAX_DEFAULT: 500,
    create: create, add: add, sanitize: sanitize, counts: counts, series: series, list: list, stats: stats, clear: clear
  };
})();
