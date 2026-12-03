/* Реестр параметров логики v4: значения по умолчанию из tz/dev/DEV_05_BUSINESS_RULES.md, раздел 1.
   FIX.logic.params.get('meet.outbound_pending_max') → 5. Составные параметры — объекты. В демо значения может менять консоль
   (экран «Параметры»), тесты подставляют свои через params.set или передают объект params в функции. Без DOM и без хранилища. */
(function () {
  'use strict';
  var FIX = window.FIX = window.FIX || {};
  var L = FIX.logic = FIX.logic || {};
  var DEFAULTS = {
    'auth.otp.digits': 6, 'auth.otp.ttl_min': 5, 'auth.otp.attempts': 5, 'auth.otp.lockout_min': 15,
    'qr.ttl_sec': 60, 'qr.offline_grace_min': 15, 'qr.screenshot_reject_sec': 90,
    'access.until': '28.08.2027',
    'tariff.optimum.mentor_quota': 0,
    'session.walkin_share_pct': 20, 'booking.cancel_before_min': 120, 'waitlist.confirm_min': 15,
    'session.reminders_min': [-60, -10],
    'daypart.morning_end': '12:00', 'daypart.evening_start': '18:00',
    'goals.year_max': 3, 'goals.task_now_max': 2, 'goals.task_now.custom_min_chars': 10, 'goals.phrase_max': 140,
    'profile.cards_max': 5, 'profile.expertise_max': 5,
    'match.shows_per_day': 20, 'match.exposure_per_day': 30, 'match.repeat_pause_h': 12, 'match.reasons': 2,
    'help.max_suggestions': 3,
    'path.items_day_max': 6, 'path.balanced': 6, 'path.max_business': 8, 'path.other_ticket_max_share_pct': 20, 'path.gap_show_min': 25,
    'path.buffer_min': 5, 'path.travel_unknown_min': 12, 'path.lunch_window': { from: '13:00', to: '14:00' }, 'path.leisure_business_max': 3,
    'path.alternatives_max': 5, 'path.stand_min': 15,
    'circle.min_group': 10, 'circle.scale_gap_min': 2, 'attendance.min_visible': 5, 'attendance.avatars_max': 6, 'attendance.introduce_max': 3,
    'catalog.rotation_min': 60,
    'meet.reason_max_chars': 280, 'meet.hold_sec': 120,
    'meet.outbound_pending_max': 5, 'meet.inbound_confirmed_per_day': 4, 'meet.same_recipient_per_day': 1, 'meet.after_decline_pause_h': 24,
    'meet.response.now': { minutes: 15, notLaterThanBeforeMin: 10 },
    'meet.response.today': { hours: 3, notLaterThanBeforeMin: 60 },
    'meet.response.advance': { hours: 24, notLaterThanBeforeMin: 60 },
    'meet.remind_recipient_min': { now: 7, today: 90, advance: 720 },
    'meet.urgency.now_within_h': 2, 'meet.urgency.today_within_h': 24,
    'meet.free_now.durations_min': [30, 60], 'meet.coffee.min': [15, 30], 'meet.coffee.response_min': 10,
    'meet.reminders_min': [-60, -15, -5], 'meet.late_mark_min': 15, 'meet.noshow_after_min': 20, 'meet.noshow.demotion_h': 24,
    'meet.min_len_min': { coffee: 15, table: 30 }, 'meet.day_bounds': { from: '08:00', to: '22:00' }, 'meet.lead_min': { now: 10, other: 60 },
    'buyer.meetings_commitment': 20,
    'feed.posts_per_day': 3, 'feed.photo_max_mb': 5, 'feed.photos_max': 4,
    'feed.max_chars': { insight: 600, request_context: 280, pitch: 400, caption: 280 },
    'feed.tags_max': 3, 'feed.diversity.author_run_max': 2, 'feed.company_share': { n: 1, of: 6 },
    'feed.first_post_premoderation': true, 'moderation.sla_min': 15,
    'feed.tau_h': { event_days: 8, other: 48 }, 'feed.event_visible_min': 60,
    'feed.company_quota': null,   /* null: берётся таблица пакетов из словаря (D-62, DEV-05 6.1) */
    'notify.mass_per_hour': 2, 'notify.cancel_window_min': 5, 'notify.quiet_hours': { from: '23:00', to: '07:00' },
    'ai.daily_limit': 30,
    'points.day_cap': 120, 'points.insight_saves_min': 3,
    'points.rules': {
      meeting_useful: { pts: 20, cap: 60 }, request_helped: { pts: 15, cap: 45 }, session_rated: { pts: 3, cap: 15 },
      qr_checkin: { pts: 2, cap: 20 }, insight_saved: { pts: 10, cap: 30 }
    },
    'gather.min_confirmed': 3, 'gather.max_invitees': 8, 'gather.book_before_min': 60
  };
  var FLAGS = { dating_field: false, points_pilot: false, gather_table: false, tabs_v4: true };
  function clone(v) { return v === undefined ? v : JSON.parse(JSON.stringify(v)); }
  var cur = clone(DEFAULTS);
  /* переопределения параметров (экран «Параметры» консоли) лежат в живом объекте FIX.PARAMS_OVR: его сохраняет sync.js,
     get/all/snapshot читают их поверх значений по умолчанию */
  if (!FIX.PARAMS_OVR || typeof FIX.PARAMS_OVR !== 'object') { FIX.PARAMS_OVR = {}; }
  function val(key) { return Object.prototype.hasOwnProperty.call(FIX.PARAMS_OVR, key) ? FIX.PARAMS_OVR[key] : cur[key]; }
  function merged() {
    var o = clone(cur);
    Object.keys(FIX.PARAMS_OVR).forEach(function (k) { if (k in o) { o[k] = clone(FIX.PARAMS_OVR[k]); } });
    return o;
  }
  L.params = {
    DEFAULTS: DEFAULTS,
    get: function (key) {
      if (!(key in cur)) { throw new Error('logic.params: неизвестный параметр ' + key); }
      return clone(val(key));
    },
    has: function (key) { return key in cur; },
    set: function (key, value) {
      if (!(key in DEFAULTS)) { throw new Error('logic.params: неизвестный параметр ' + key); }
      FIX.PARAMS_OVR[key] = clone(value);
    },
    reset: function () {
      cur = clone(DEFAULTS);
      Object.keys(FIX.PARAMS_OVR).forEach(function (k) { delete FIX.PARAMS_OVR[k]; });
    },
    all: function () { return merged(); },
    /* набор для передачи в функции: params.snapshot() → объект, из которого логика читает через get */
    snapshot: function () {
      var snap = merged();
      return { get: function (k) { if (!(k in snap)) { throw new Error('logic.params: неизвестный параметр ' + k); } return clone(snap[k]); } };
    }
  };
  /* флаги функций (ops.feature_flag): в демо переключаются экраном «Флаги функций» (консоль, P15).
     Состояние лежит в живом объекте FIX.FLAGS: его сохраняет sync.js как часть FIX, а чтение идёт через FIX.flag(имя) и L.flags.get */
  if (!FIX.FLAGS || typeof FIX.FLAGS !== 'object') { FIX.FLAGS = clone(FLAGS); }
  L.flags = {
    DEFAULTS: FLAGS,
    get: function (name) { return !!FIX.FLAGS[name]; },
    set: function (name, value) { FIX.FLAGS[name] = !!value; },
    all: function () { return clone(FIX.FLAGS); },
    reset: function () {
      Object.keys(FIX.FLAGS).forEach(function (k) { delete FIX.FLAGS[k]; });
      Object.keys(FLAGS).forEach(function (k) { FIX.FLAGS[k] = FLAGS[k]; });
    }
  };
  FIX.flag = FIX.flag || function (name) { return L.flags.get(name); };
})();
