/* Manual opt-in Laptop <-> Phone cloud sync via Google Apps Script webhook.
   Stores sync preferences locally under examlab.v1.syncMeta. Zero background polling. */
(function (global) {
  'use strict';

  const SYNC_META_KEY = 'examlab.v1.syncMeta';
  const SCHEMA_VERSION = 4;
  const NETWORK_TIMEOUT_MS = 20000;
  const DEFAULT_MAX_CHARS = 42000;
  const MIN_MAX_CHARS = 2000;

  const LIMITS = {
    wrongBook: 250,
    notes: 300,
    noteValueChars: 600,
    vouchers: 150,
    dailyDays: 60,
    ytSaved: 20,
    historyPush: 60,
    historyMerge: 100,
    examDates: 60
  };

  const DATE_KEY_RE = /^\d{4}-\d{2}-\d{2}$/;
  const PIN_RE = /^\d{4}$/;
  const YT_VIDEO_ID_RE = /^[a-zA-Z0-9_-]{11}$/;
  const YT_LIST_ID_RE = /^[a-zA-Z0-9_-]{10,64}$/;

  function hasStorage() {
    try {
      return Boolean(global.localStorage && typeof global.localStorage.getItem === 'function');
    } catch (_) {
      return false;
    }
  }

  function getExamStorage() {
    return global.ExamStorage && typeof global.ExamStorage === 'object' ? global.ExamStorage : null;
  }

  function getWebhookUrl() {
    const t = global.ExamTelemetry;
    return t && typeof t.WEBHOOK_URL === 'string' ? t.WEBHOOK_URL.trim() : '';
  }

  function detectDevice() {
    try {
      const t = global.ExamTelemetry;
      if (t && typeof t.detectDevice === 'function') {
        const d = String(t.detectDevice() || '').trim();
        if (d) return d.slice(0, 60);
      }
    } catch (_) {
      /* ignore */
    }
    const w = Number(global.innerWidth) || 0;
    const h = Number(global.innerHeight) || 0;
    const kind = w && w < 600 ? 'Mobile' : w && w < 1024 ? 'Tablet' : 'Desktop';
    return w && h ? `${kind} ${w}×${h}` : kind;
  }

  function isOffline() {
    return Boolean(global.navigator && global.navigator.onLine === false);
  }

  function safeTimestamp(value, fallback = 0) {
    const n = Number(value);
    return Number.isFinite(n) && n > 0 ? Math.floor(n) : fallback;
  }

  function clipStr(value, maxLen) {
    if (value === null || value === undefined) return '';
    return String(value).trim().slice(0, maxLen);
  }

  function normalizeSlug(input) {
    const raw = String(input || '').trim().slice(0, 60);
    if (!raw) return '';
    let s = raw.replace(/đ/g, 'd').replace(/Đ/g, 'D');
    if (typeof s.normalize === 'function') {
      s = s.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    }
    return s
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 48);
  }

  function getDefaultName() {
    const store = getExamStorage();
    if (!store) return '';
    try {
      if (typeof store.getProfileName === 'function') {
        const p = clipStr(store.getProfileName(), 60);
        if (p) return p;
      }
      if (typeof store.getUserName === 'function') {
        return clipStr(store.getUserName(), 60);
      }
    } catch (_) {
      /* ignore */
    }
    return '';
  }

  function defaultSyncMeta() {
    return {
      name: getDefaultName(),
      hasPin: false,
      pin: '',
      lastPushAt: 0,
      lastPullAt: 0,
      lastSyncKey: '',
      updatedAt: 0
    };
  }

  function sanitizeSyncMeta(raw) {
    const src = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
    const rawName = typeof src.name === 'string' ? clipStr(src.name, 60) : '';
    const digits = typeof src.pin === 'string' || typeof src.pin === 'number'
      ? String(src.pin).replace(/\D/g, '').slice(0, 4)
      : '';
    const pin = PIN_RE.test(digits) ? digits : '';
    const hasPin = Boolean(pin);
    return {
      name: rawName,
      hasPin,
      pin,
      lastPushAt: safeTimestamp(src.lastPushAt, 0),
      lastPullAt: safeTimestamp(src.lastPullAt, 0),
      lastSyncKey: clipStr(src.lastSyncKey, 80),
      updatedAt: safeTimestamp(src.updatedAt, 0)
    };
  }

  function getSyncMeta() {
    if (!hasStorage()) return defaultSyncMeta();
    try {
      const raw = global.localStorage.getItem(SYNC_META_KEY);
      if (!raw) return defaultSyncMeta();
      const parsed = JSON.parse(raw);
      const clean = sanitizeSyncMeta(parsed);
      if (!clean.name) clean.name = getDefaultName();
      return clean;
    } catch (_) {
      return defaultSyncMeta();
    }
  }

  function saveSyncMeta(patch) {
    const current = getSyncMeta();
    const nextPatch = patch && typeof patch === 'object' && !Array.isArray(patch) ? patch : {};
    const mergedRaw = {
      ...current,
      ...nextPatch
    };
    if (nextPatch.pin === '' || nextPatch.hasPin === false) {
      mergedRaw.pin = '';
      mergedRaw.hasPin = false;
    }
    const clean = sanitizeSyncMeta(mergedRaw);
    if (hasStorage()) {
      try {
        global.localStorage.setItem(SYNC_META_KEY, JSON.stringify(clean));
      } catch (_) {
        /* ignore storage restrictions */
      }
    }
    return clean;
  }

  function markLocalUpdated(ts) {
    const stamp = safeTimestamp(ts, Date.now());
    saveSyncMeta({ updatedAt: stamp });
    return stamp;
  }

  function getLocalUpdatedAt() {
    return getSyncMeta().updatedAt || 0;
  }

  function buildSyncKey(name, pin) {
    const resolvedName = name === undefined
      ? (getSyncMeta().name || getDefaultName())
      : clipStr(name, 60);
    const slug = normalizeSlug(resolvedName);
    const rawPin = pin === undefined
      ? (getSyncMeta().pin || '')
      : String(pin === null ? '' : pin).trim();
    const cleanPin = rawPin.replace(/\D/g, '');

    if (!slug) {
      return {
        valid: false,
        reason: 'missing_name',
        message: 'Bạn nhập tên đồng bộ trước nhé (ví dụ: tên của bạn).',
        key: '',
        slug: '',
        name: resolvedName,
        label: '',
        hasPin: false,
        pin: ''
      };
    }

    if (rawPin !== '' && !PIN_RE.test(cleanPin)) {
      return {
        valid: false,
        reason: 'invalid_pin',
        message: 'Mã PIN đồng bộ cần đúng 4 chữ số (hoặc để trống nếu không đặt).',
        key: '',
        slug,
        name: resolvedName,
        label: resolvedName,
        hasPin: false,
        pin: ''
      };
    }

    const hasPin = PIN_RE.test(cleanPin);
    const key = hasPin ? `${slug}-${cleanPin}` : slug;
    const label = hasPin ? `${resolvedName} · ••••` : resolvedName;
    return {
      valid: true,
      reason: 'ok',
      message: '',
      key,
      slug,
      name: resolvedName,
      label,
      hasPin,
      pin: hasPin ? cleanPin : ''
    };
  }

  function sanitizeDateCountMap(rawMap, maxDays = LIMITS.dailyDays) {
    if (!rawMap || typeof rawMap !== 'object' || Array.isArray(rawMap)) return {};
    const keys = Object.keys(rawMap)
      .filter(k => DATE_KEY_RE.test(k))
      .sort()
      .slice(-maxDays);
    const out = {};
    keys.forEach(k => {
      const n = Math.floor(Number(rawMap[k]));
      if (Number.isFinite(n) && n > 0) out[k] = n;
    });
    return out;
  }

  function sanitizeWrongItem(item) {
    if (!item || typeof item !== 'object' || Array.isArray(item)) return null;
    const key = clipStr(item.key, 160);
    const text = clipStr(item.text, 600);
    if (!key || !text || !Array.isArray(item.options) || item.options.length !== 4) return null;
    const answerIndex = Number(item.answerIndex);
    if (!Number.isInteger(answerIndex) || answerIndex < 0 || answerIndex > 3) return null;
    const rawBox = Math.floor(Number(item.box));
    const box = Number.isFinite(rawBox) ? Math.min(2, Math.max(0, rawBox)) : 0;
    const rawWrong = Math.floor(Number(item.wrongCount));
    const out = {
      key,
      examId: clipStr(item.examId, 120),
      examTitle: clipStr(item.examTitle, 120),
      topic: clipStr(item.topic, 100),
      text,
      options: item.options.map(opt => clipStr(opt, 240)),
      answerIndex,
      explanation: clipStr(item.explanation, 600),
      wrongCount: Number.isFinite(rawWrong) && rawWrong > 0 ? rawWrong : 1,
      box,
      nextReviewAt: safeTimestamp(item.nextReviewAt, 0),
      lastWrongAt: safeTimestamp(item.lastWrongAt, 0)
    };
    return out;
  }

  function sanitizeWrongBook(list, limit = LIMITS.wrongBook) {
    if (!Array.isArray(list)) return [];
    const byKey = new Map();
    list.forEach(raw => {
      const clean = sanitizeWrongItem(raw);
      if (!clean) return;
      byKey.set(clean.key, clean);
    });
    return Array.from(byKey.values()).slice(-limit);
  }

  function sanitizeNotes(rawMap, maxEntries = LIMITS.notes, maxValChars = LIMITS.noteValueChars) {
    if (!rawMap || typeof rawMap !== 'object' || Array.isArray(rawMap)) return {};
    const entries = Object.entries(rawMap)
      .filter(([k, v]) => typeof k === 'string' && k.trim() && typeof v === 'string' && v.trim())
      .slice(-maxEntries);
    const out = {};
    entries.forEach(([k, v]) => {
      out[k.trim().slice(0, 120)] = v.trim().slice(0, maxValChars);
    });
    return out;
  }

  function sanitizeVouchers(list, limit = LIMITS.vouchers) {
    if (!Array.isArray(list)) return [];
    const seen = new Set();
    const out = [];
    list.forEach(item => {
      if (!item || typeof item !== 'object' || Array.isArray(item)) return;
      const dateKey = clipStr(item.dateKey, 32);
      const title = clipStr(item.title, 200);
      if (!dateKey || !title || seen.has(dateKey)) return;
      seen.add(dateKey);
      const redeemed = Boolean(item.redeemed);
      out.push({
        id: clipStr(item.id, 64) || `v-${dateKey}`,
        dateKey,
        title,
        note: clipStr(item.note, 200),
        redeemed,
        redeemedAt: redeemed ? safeTimestamp(item.redeemedAt, 0) : 0
      });
    });
    return out.slice(-limit);
  }

  function sanitizeStudyGoal(raw, maxDays = LIMITS.dailyDays) {
    const src = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
    const rawTarget = Number(src.dailyTarget);
    const dailyTarget = Number.isFinite(rawTarget) ? Math.min(500, Math.max(1, Math.round(rawTarget))) : 20;
    const rawStreak = Math.floor(Number(src.streak));
    const streak = Number.isFinite(rawStreak) && rawStreak > 0 ? rawStreak : 0;
    const lastActiveDate = typeof src.lastActiveDate === 'string' && DATE_KEY_RE.test(src.lastActiveDate)
      ? src.lastActiveDate
      : '';
    return {
      dailyTarget,
      dailyDone: sanitizeDateCountMap(src.dailyDone, maxDays),
      streak,
      lastActiveDate
    };
  }

  function sanitizeExamDates(rawMap, limit = LIMITS.examDates) {
    if (!rawMap || typeof rawMap !== 'object' || Array.isArray(rawMap)) return {};
    const out = {};
    Object.entries(rawMap).slice(0, limit).forEach(([examId, val]) => {
      const id = clipStr(examId, 120);
      if (!id || !val || typeof val !== 'object' || Array.isArray(val)) return;
      const date = typeof val.date === 'string' && DATE_KEY_RE.test(val.date.trim())
        ? val.date.trim()
        : '';
      const rawScore = val.targetScore === null || val.targetScore === undefined || val.targetScore === ''
        ? null
        : Number(val.targetScore);
      const targetScore = rawScore !== null && Number.isFinite(rawScore)
        ? Math.min(10, Math.max(0, Math.round(rawScore * 100) / 100))
        : null;
      if (!date && targetScore === null) return;
      const entry = { date, targetScore };
      const uAt = safeTimestamp(val.updatedAt, 0);
      if (uAt) entry.updatedAt = uAt;
      out[id] = entry;
    });
    return out;
  }

  function sanitizeYtSaved(list, limit = LIMITS.ytSaved) {
    if (!Array.isArray(list)) return [];
    const seen = new Set();
    const out = [];
    list.forEach((raw, idx) => {
      if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return;
      const rawVid = clipStr(raw.videoId, 24);
      const rawList = clipStr(raw.listId, 80);
      const videoId = YT_VIDEO_ID_RE.test(rawVid) ? rawVid : '';
      const listId = YT_LIST_ID_RE.test(rawList) ? rawList : '';
      if (!videoId && !listId) return;
      const dedupeKey = `${videoId}|${listId}`;
      if (seen.has(dedupeKey)) return;
      seen.add(dedupeKey);
      out.push({
        id: clipStr(raw.id, 80) || `yt-${videoId || listId}-${idx}`,
        title: clipStr(raw.title, 80) || (listId && !videoId ? 'Playlist YouTube' : 'Video YouTube'),
        subtitle: clipStr(raw.subtitle, 100),
        mood: clipStr(raw.mood, 24).toLowerCase() || (listId && !videoId ? 'playlist' : 'saved'),
        videoId,
        listId,
        addedAt: safeTimestamp(raw.addedAt, 0)
      });
    });
    return out.slice(0, limit);
  }

  function sanitizeHistoryItem(raw) {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
    const total = Math.max(0, Math.floor(Number(raw.total) || 0));
    const correct = Math.max(0, Math.floor(Number(raw.correct) || 0));
    const wrong = Math.max(0, Math.floor(Number(raw.wrong) || 0));
    const blank = Math.max(0, Math.floor(Number(raw.blank) || Math.max(0, total - correct - wrong)));
    const rawScore = Number(raw.score10 !== undefined ? raw.score10 : raw.score);
    const score10 = Number.isFinite(rawScore) ? Math.min(10, Math.max(0, Math.round(rawScore * 100) / 100)) : 0;
    const finishedAt = safeTimestamp(raw.finishedAt !== undefined ? raw.finishedAt : raw.date, 0);
    const elapsedMs = Math.max(0, Math.floor(Number(raw.elapsedMs !== undefined ? raw.elapsedMs : raw.durationMs) || 0));
    const flagged = Math.max(0, Math.floor(Number(raw.flagged) || 0));
    const out = {
      examId: clipStr(raw.examId, 120),
      examTitle: clipStr(raw.examTitle, 120),
      mode: raw.mode === 'practice' ? 'practice' : 'exam',
      score10,
      correct,
      wrong,
      blank,
      total,
      flagged,
      elapsedMs,
      finishedAt
    };
    if (raw.isSubsetPractice) out.isSubsetPractice = true;
    return out;
  }

  function historyDedupeKey(item) {
    const score = item.score10 !== undefined ? item.score10 : item.score;
    return `${item.examId || ''}|${item.finishedAt || 0}|${item.mode || 'exam'}|${score}|${item.total}`;
  }

  function sanitizeHistory(list, limit = LIMITS.historyPush) {
    if (!Array.isArray(list)) return [];
    const seen = new Set();
    const out = [];
    list.forEach(raw => {
      const clean = sanitizeHistoryItem(raw);
      if (!clean) return;
      const key = historyDedupeKey(clean);
      if (seen.has(key)) return;
      seen.add(key);
      out.push(clean);
    });
    out.sort((a, b) => (a.finishedAt || 0) - (b.finishedAt || 0));
    return limit > 0 ? out.slice(-limit) : [];
  }

  function sanitizeState(raw, opts = {}) {
    const src = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
    const historyLimit = Number.isFinite(Number(opts.historyLimit)) ? Number(opts.historyLimit) : LIMITS.historyPush;
    return {
      schemaVersion: SCHEMA_VERSION,
      updatedAt: safeTimestamp(src.updatedAt, 0),
      device: clipStr(src.device, 60),
      wrongBook: sanitizeWrongBook(src.wrongBook, LIMITS.wrongBook),
      notes: sanitizeNotes(src.notes, LIMITS.notes, LIMITS.noteValueChars),
      vouchers: sanitizeVouchers(src.vouchers, LIMITS.vouchers),
      studyGoal: sanitizeStudyGoal(src.studyGoal, LIMITS.dailyDays),
      dailyActivity: sanitizeDateCountMap(src.dailyActivity, LIMITS.dailyDays),
      examDates: sanitizeExamDates(src.examDates, LIMITS.examDates),
      ytSaved: sanitizeYtSaved(src.ytSaved, LIMITS.ytSaved),
      history: sanitizeHistory(src.history, historyLimit)
    };
  }

  function readLocalFromStorage() {
    const store = getExamStorage();
    const safeCall = (fnName, fallback) => {
      if (!store || typeof store[fnName] !== 'function') return fallback;
      try {
        const res = store[fnName]();
        return res === undefined || res === null ? fallback : res;
      } catch (_) {
        return fallback;
      }
    };
    return {
      wrongBook: safeCall('getWrongBook', []),
      notes: safeCall('getNotes', {}),
      vouchers: safeCall('getVouchers', []),
      studyGoal: safeCall('getStudyGoal', { dailyTarget: 20, dailyDone: {}, streak: 0, lastActiveDate: '' }),
      dailyActivity: safeCall('getDailyActivity', {}),
      examDates: safeCall('getExamDates', {}),
      ytSaved: safeCall('getYtSaved', []),
      history: safeCall('getHistory', [])
    };
  }

  function buildPayload(opts = {}) {
    const source = opts.state && typeof opts.state === 'object' ? opts.state : readLocalFromStorage();
    const updatedAt = safeTimestamp(opts.updatedAt, safeTimestamp(source.updatedAt, getLocalUpdatedAt() || Date.now()));
    const device = clipStr(opts.device || source.device || detectDevice(), 60);
    return sanitizeState({
      ...source,
      updatedAt,
      device
    }, { historyLimit: LIMITS.historyPush });
  }

  function cloneJson(value) {
    return JSON.parse(JSON.stringify(value));
  }

  function enforceSizeLimit(payload, maxChars = DEFAULT_MAX_CHARS) {
    const limit = Math.max(MIN_MAX_CHARS, Math.floor(Number(maxChars) || DEFAULT_MAX_CHARS));
    const current = cloneJson(sanitizeState(payload, { historyLimit: LIMITS.historyPush }));
    let charCount = JSON.stringify(current).length;
    if (charCount <= limit) {
      return { ok: true, payload: current, charCount, trimmed: false, tooLarge: false };
    }

    let trimmed = false;
    const measure = () => {
      charCount = JSON.stringify(current).length;
      return charCount <= limit;
    };

    // 1. Progressively drop oldest history entries
    const historySteps = [40, 25, 15, 5, 0];
    for (const cap of historySteps) {
      if (current.history.length > cap) {
        current.history = cap === 0 ? [] : current.history.slice(-cap);
        trimmed = true;
        if (measure()) return { ok: true, payload: current, charCount, trimmed, tooLarge: false };
      }
    }

    // 2. Shorten wrongBook explanations before dropping items
    const expCaps = [220, 80, 0];
    for (const expCap of expCaps) {
      let changed = false;
      current.wrongBook = current.wrongBook.map(item => {
        if (item.explanation && item.explanation.length > expCap) {
          changed = true;
          return { ...item, explanation: expCap === 0 ? '' : item.explanation.slice(0, expCap) };
        }
        return item;
      });
      if (changed) {
        trimmed = true;
        if (measure()) return { ok: true, payload: current, charCount, trimmed, tooLarge: false };
      }
    }

    // 3. Keep most relevant/recent wrongBook items
    const wrongCaps = [180, 120, 80, 50, 25, 10];
    if (current.wrongBook.length > 10) {
      const sortedWrong = current.wrongBook.slice().sort((a, b) => {
        const tsDiff = (b.lastWrongAt || 0) - (a.lastWrongAt || 0);
        if (tsDiff !== 0) return tsDiff;
        return (b.wrongCount || 0) - (a.wrongCount || 0);
      });
      for (const cap of wrongCaps) {
        if (sortedWrong.length > cap) {
          current.wrongBook = sortedWrong.slice(0, cap);
          trimmed = true;
          if (measure()) return { ok: true, payload: current, charCount, trimmed, tooLarge: false };
        }
      }
    }

    // 4. Trim notes length then count
    const noteLenCaps = [300, 160];
    for (const nCap of noteLenCaps) {
      let changed = false;
      Object.keys(current.notes).forEach(k => {
        if (current.notes[k].length > nCap) {
          current.notes[k] = current.notes[k].slice(0, nCap);
          changed = true;
        }
      });
      if (changed) {
        trimmed = true;
        if (measure()) return { ok: true, payload: current, charCount, trimmed, tooLarge: false };
      }
    }

    const noteCountCaps = [150, 60, 20];
    for (const countCap of noteCountCaps) {
      const keys = Object.keys(current.notes);
      if (keys.length > countCap) {
        const nextNotes = {};
        keys.slice(-countCap).forEach(k => { nextNotes[k] = current.notes[k]; });
        current.notes = nextNotes;
        trimmed = true;
        if (measure()) return { ok: true, payload: current, charCount, trimmed, tooLarge: false };
      }
    }

    // 5. Trim vouchers and older daily logs
    const voucherCaps = [80, 30, 10];
    for (const vCap of voucherCaps) {
      if (current.vouchers.length > vCap) {
        current.vouchers = current.vouchers.slice(-vCap);
        trimmed = true;
        if (measure()) return { ok: true, payload: current, charCount, trimmed, tooLarge: false };
      }
    }

    const goalDays = Object.keys(current.studyGoal.dailyDone || {});
    if (goalDays.length > 30) {
      current.studyGoal.dailyDone = sanitizeDateCountMap(current.studyGoal.dailyDone, 30);
      trimmed = true;
      if (measure()) return { ok: true, payload: current, charCount, trimmed, tooLarge: false };
    }

    const actDays = Object.keys(current.dailyActivity || {});
    if (actDays.length > 30) {
      current.dailyActivity = sanitizeDateCountMap(current.dailyActivity, 30);
      trimmed = true;
      if (measure()) return { ok: true, payload: current, charCount, trimmed, tooLarge: false };
    }

    const ok = measure();
    return { ok, payload: current, charCount, trimmed, tooLarge: !ok };
  }

  function looksLikeNotSupportedError(message) {
    return /unknown|invalid.?type|unsupported|not.?supported|sync_push|sync_pull|action/i.test(String(message || ''));
  }

  async function parseResponseJson(res) {
    const ctype = ((res.headers && typeof res.headers.get === 'function' ? res.headers.get('content-type') : '') || '').toLowerCase();
    const rawText = typeof res.text === 'function' ? await res.text() : '';
    const trimmed = String(rawText || '').trim();
    if (ctype.includes('text/html') || /^<!doctype|^<html/i.test(trimmed)) {
      return { ok: false, kind: 'html', data: null };
    }
    if (!trimmed) {
      return { ok: false, kind: 'empty', data: null };
    }
    try {
      const data = JSON.parse(trimmed);
      if (!data || typeof data !== 'object') {
        return { ok: false, kind: 'invalid_json', data: null };
      }
      return { ok: true, kind: 'json', data };
    } catch (_) {
      return { ok: false, kind: 'invalid_json', data: null };
    }
  }

  async function pushSync(opts = {}) {
    const keyInfo = buildSyncKey(opts.name, opts.pin);
    if (!keyInfo.valid) {
      return {
        ok: false,
        reason: keyInfo.reason,
        message: keyInfo.message,
        updatedAt: 0,
        charCount: 0,
        trimmed: false
      };
    }

    const webhookUrl = getWebhookUrl();
    if (!webhookUrl || typeof global.fetch !== 'function') {
      return {
        ok: false,
        reason: 'unavailable',
        message: 'Chưa kết nối được dịch vụ đồng bộ trên trình duyệt này.',
        updatedAt: 0,
        charCount: 0,
        trimmed: false
      };
    }

    if (isOffline()) {
      return {
        ok: false,
        reason: 'offline',
        message: 'Bạn đang ngoại tuyến, khi có mạng hãy bấm đẩy dữ liệu lại nha.',
        updatedAt: 0,
        charCount: 0,
        trimmed: false
      };
    }

    const rawPayload = opts.payload ? opts.payload : buildPayload();
    const sized = enforceSizeLimit(rawPayload, opts.maxChars || DEFAULT_MAX_CHARS);
    if (sized.tooLarge) {
      return {
        ok: false,
        reason: 'too_large',
        message: 'Dữ liệu hơi lớn so với giới hạn đám mây. Bạn thử xuất tệp sao lưu trước nhé.',
        updatedAt: 0,
        charCount: sized.charCount,
        trimmed: true
      };
    }

    const updatedAt = safeTimestamp(sized.payload.updatedAt, Date.now());
    sized.payload.updatedAt = updatedAt;

    const hasAbort = typeof AbortController === 'function';
    const controller = hasAbort ? new AbortController() : null;
    const timeoutMs = safeTimestamp(opts.timeoutMs, NETWORK_TIMEOUT_MS);
    const timer = controller ? setTimeout(() => controller.abort(), timeoutMs) : null;

    try {
      const init = {
        method: 'POST',
        mode: 'cors',
        redirect: 'follow',
        keepalive: false,
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({
          type: 'sync_push',
          key: keyInfo.key,
          label: keyInfo.label,
          updatedAt,
          device: sized.payload.device || detectDevice(),
          data: sized.payload
        })
      };
      if (controller) init.signal = controller.signal;

      const res = await global.fetch(webhookUrl, init);
      if (!res || !res.ok) {
        return {
          ok: false,
          reason: 'server',
          message: 'Máy chủ Google Sheets đang bận, bạn thử lại sau chút nhé.',
          updatedAt: 0,
          charCount: sized.charCount,
          trimmed: sized.trimmed
        };
      }

      const parsed = await parseResponseJson(res);
      if (!parsed.ok) {
        return {
          ok: false,
          reason: parsed.kind === 'html' ? 'server' : 'invalid_json',
          message: parsed.kind === 'html'
            ? 'Máy chủ trả về trang lỗi thay vì dữ liệu. Bạn kiểm tra lại bản triển khai Mã.gs nhé.'
            : 'Phản hồi đồng bộ chưa đúng định dạng JSON.',
          updatedAt: 0,
          charCount: sized.charCount,
          trimmed: sized.trimmed
        };
      }

      const data = parsed.data;
      if (data.ok === false) {
        const errMsg = String(data.error || data.message || '');
        if (looksLikeNotSupportedError(errMsg)) {
          return {
            ok: false,
            reason: 'not_supported',
            needsScriptUpdate: true,
            message: 'Bản Google Apps Script hiện tại chưa hỗ trợ đẩy dữ liệu đồng bộ. Bạn cập nhật Mã.gs mới giúp mình nha.',
            updatedAt: 0,
            charCount: sized.charCount,
            trimmed: sized.trimmed
          };
        }
        return {
          ok: false,
          reason: 'server',
          message: errMsg || 'Chưa lưu được dữ liệu lên đám mây, bạn thử lại nhé.',
          updatedAt: 0,
          charCount: sized.charCount,
          trimmed: sized.trimmed
        };
      }

      const hasSyncAck = data.syncOk === true || data.saved === true || data.type === 'sync_push';
      if (!hasSyncAck) {
        return {
          ok: false,
          reason: 'not_supported',
          needsScriptUpdate: true,
          message: 'Bản Google Apps Script hiện tại chưa hỗ trợ đồng bộ đám mây. Bạn cập nhật Mã.gs mới giúp mình nha.',
          updatedAt: 0,
          charCount: sized.charCount,
          trimmed: sized.trimmed
        };
      }

      const savedAt = safeTimestamp(data.updatedAt, updatedAt);
      saveSyncMeta({
        name: keyInfo.name,
        hasPin: keyInfo.hasPin,
        pin: keyInfo.pin,
        lastPushAt: Date.now(),
        lastSyncKey: keyInfo.key,
        updatedAt: Math.max(getLocalUpdatedAt(), savedAt)
      });

      const trimNote = sized.trimmed ? ' (đã rút gọn nhẹ lịch sử cũ để gửi nhanh hơn)' : '';
      return {
        ok: true,
        reason: 'ok',
        message: `Đã đẩy dữ liệu của ${keyInfo.label} lên đám mây thành công${trimNote}!`,
        updatedAt: savedAt,
        charCount: sized.charCount,
        trimmed: sized.trimmed
      };
    } catch (err) {
      if (err && err.name === 'AbortError') {
        return {
          ok: false,
          reason: 'timeout',
          message: 'Kết nối quá 20 giây chưa phản hồi. Bạn thử bấm đẩy lại nhé.',
          updatedAt: 0,
          charCount: sized.charCount,
          trimmed: sized.trimmed
        };
      }
      if (isOffline()) {
        return {
          ok: false,
          reason: 'offline',
          message: 'Mất kết nối mạng giữa chừng. Dữ liệu trên máy vẫn an toàn nha.',
          updatedAt: 0,
          charCount: sized.charCount,
          trimmed: sized.trimmed
        };
      }
      return {
        ok: false,
        reason: 'network',
        message: 'Chưa kết nối được Google Sheets lúc này. Dữ liệu trên máy vẫn nguyên vẹn nha.',
        updatedAt: 0,
        charCount: sized.charCount,
        trimmed: sized.trimmed
      };
    } finally {
      if (timer) clearTimeout(timer);
    }
  }

  async function pullSync(opts = {}) {
    const keyInfo = buildSyncKey(opts.name, opts.pin);
    if (!keyInfo.valid) {
      return {
        ok: false,
        reason: keyInfo.reason,
        message: keyInfo.message,
        cloudData: null,
        updatedAt: 0,
        device: '',
        found: false
      };
    }

    const webhookUrl = getWebhookUrl();
    if (!webhookUrl || typeof global.fetch !== 'function') {
      return {
        ok: false,
        reason: 'unavailable',
        message: 'Chưa kết nối được dịch vụ đồng bộ trên trình duyệt này.',
        cloudData: null,
        updatedAt: 0,
        device: '',
        found: false
      };
    }

    if (isOffline()) {
      return {
        ok: false,
        reason: 'offline',
        message: 'Bạn đang ngoại tuyến, khi có mạng hãy thử kéo dữ liệu lại nha.',
        cloudData: null,
        updatedAt: 0,
        device: '',
        found: false
      };
    }

    const sep = webhookUrl.includes('?') ? '&' : '?';
    const url = `${webhookUrl}${sep}action=sync_pull&key=${encodeURIComponent(keyInfo.key)}`;
    const hasAbort = typeof AbortController === 'function';
    const controller = hasAbort ? new AbortController() : null;
    const timeoutMs = safeTimestamp(opts.timeoutMs, NETWORK_TIMEOUT_MS);
    const timer = controller ? setTimeout(() => controller.abort(), timeoutMs) : null;

    try {
      const init = {
        method: 'GET',
        mode: 'cors',
        redirect: 'follow',
        cache: 'no-store'
      };
      if (controller) init.signal = controller.signal;

      const res = await global.fetch(url, init);
      if (!res || !res.ok) {
        return {
          ok: false,
          reason: 'server',
          message: 'Máy chủ Google Sheets đang bận, bạn thử lại sau chút nhé.',
          cloudData: null,
          updatedAt: 0,
          device: '',
          found: false
        };
      }

      const parsed = await parseResponseJson(res);
      if (!parsed.ok) {
        return {
          ok: false,
          reason: parsed.kind === 'html' ? 'server' : 'invalid_json',
          message: parsed.kind === 'html'
            ? 'Máy chủ trả về trang lỗi thay vì dữ liệu. Bạn kiểm tra lại bản triển khai Mã.gs nhé.'
            : 'Phản hồi tải dữ liệu chưa đúng định dạng JSON.',
          cloudData: null,
          updatedAt: 0,
          device: '',
          found: false
        };
      }

      const data = parsed.data;
      if (data.ok === false) {
        const errMsg = String(data.error || data.message || '');
        if (looksLikeNotSupportedError(errMsg)) {
          return {
            ok: false,
            reason: 'not_supported',
            needsScriptUpdate: true,
            message: 'Bản Google Apps Script hiện tại chưa hỗ trợ kéo dữ liệu đồng bộ. Bạn cập nhật Mã.gs mới giúp mình nha.',
            cloudData: null,
            updatedAt: 0,
            device: '',
            found: false
          };
        }
        return {
          ok: false,
          reason: 'server',
          message: errMsg || 'Chưa tải được dữ liệu từ đám mây.',
          cloudData: null,
          updatedAt: 0,
          device: '',
          found: false
        };
      }

      const hasSyncEndpoint = typeof data.found === 'boolean'
        || data.hasSync === true
        || data.action === 'sync_pull'
        || data.type === 'sync_pull';
      if (!hasSyncEndpoint) {
        return {
          ok: false,
          reason: 'not_supported',
          needsScriptUpdate: true,
          message: 'Bản Google Apps Script hiện tại chưa hỗ trợ kéo dữ liệu đồng bộ. Bạn cập nhật Mã.gs mới giúp mình nha.',
          cloudData: null,
          updatedAt: 0,
          device: '',
          found: false
        };
      }

      if (data.found === false) {
        saveSyncMeta({
          name: keyInfo.name,
          hasPin: keyInfo.hasPin,
          pin: keyInfo.pin,
          lastSyncKey: keyInfo.key
        });
        return {
          ok: true,
          reason: 'not_found',
          found: false,
          message: `Chưa thấy bản lưu đám mây nào cho ${keyInfo.label}. Bạn bấm Đẩy lên trước nhé!`,
          cloudData: null,
          updatedAt: 0,
          device: ''
        };
      }

      let rawCloud = data.data;
      if (rawCloud === undefined && typeof data.payloadJson === 'string') {
        try {
          rawCloud = JSON.parse(data.payloadJson);
        } catch (_) {
          rawCloud = null;
        }
      }
      if (!rawCloud || typeof rawCloud !== 'object' || Array.isArray(rawCloud)) {
        return {
          ok: false,
          reason: 'invalid_data',
          message: 'Bản dữ liệu trên đám mây không đọc được. Dữ liệu trên máy vẫn giữ nguyên.',
          cloudData: null,
          updatedAt: 0,
          device: '',
          found: true
        };
      }

      const cloudData = sanitizeState(rawCloud, { historyLimit: LIMITS.historyMerge });
      const updatedAt = safeTimestamp(data.updatedAt, cloudData.updatedAt);
      const device = clipStr(data.device || cloudData.device, 60);
      cloudData.updatedAt = updatedAt;
      cloudData.device = device;

      saveSyncMeta({
        name: keyInfo.name,
        hasPin: keyInfo.hasPin,
        pin: keyInfo.pin,
        lastPullAt: Date.now(),
        lastSyncKey: keyInfo.key
      });

      return {
        ok: true,
        reason: 'ok',
        found: true,
        message: `Đã tải bản lưu của ${keyInfo.label} từ đám mây.`,
        cloudData,
        updatedAt,
        device
      };
    } catch (err) {
      if (err && err.name === 'AbortError') {
        return {
          ok: false,
          reason: 'timeout',
          message: 'Kết nối quá 20 giây chưa phản hồi. Bạn thử bấm kéo lại nhé.',
          cloudData: null,
          updatedAt: 0,
          device: '',
          found: false
        };
      }
      if (isOffline()) {
        return {
          ok: false,
          reason: 'offline',
          message: 'Mất kết nối mạng giữa chừng. Dữ liệu trên máy vẫn an toàn nha.',
          cloudData: null,
          updatedAt: 0,
          device: '',
          found: false
        };
      }
      return {
        ok: false,
        reason: 'network',
        message: 'Chưa kết nối được Google Sheets lúc này. Dữ liệu trên máy vẫn nguyên vẹn nha.',
        cloudData: null,
        updatedAt: 0,
        device: '',
        found: false
      };
    } finally {
      if (timer) clearTimeout(timer);
    }
  }

  function mergeDateCountMaps(localMap, cloudMap, maxDays = LIMITS.dailyDays) {
    const keys = new Set([...Object.keys(localMap || {}), ...Object.keys(cloudMap || {})]);
    const valid = Array.from(keys).filter(k => DATE_KEY_RE.test(k)).sort().slice(-maxDays);
    const out = {};
    valid.forEach(k => {
      const n = Math.max(Math.floor(Number(localMap[k]) || 0), Math.floor(Number(cloudMap[k]) || 0));
      if (n > 0) out[k] = n;
    });
    return out;
  }

  function mergeStates(localState, cloudState) {
    const local = sanitizeState(localState, { historyLimit: LIMITS.historyMerge });
    const cloud = sanitizeState(cloudState, { historyLimit: LIMITS.historyMerge });
    const localTs = local.updatedAt || 0;
    const cloudTs = cloud.updatedAt || 0;
    const preferCloud = cloudTs > localTs;

    // 1. wrongBook: union by key
    const wrongMap = new Map();
    local.wrongBook.forEach(item => wrongMap.set(item.key, { ...item, options: item.options.slice() }));
    cloud.wrongBook.forEach(cItem => {
      const lItem = wrongMap.get(cItem.key);
      if (!lItem) {
        wrongMap.set(cItem.key, { ...cItem, options: cItem.options.slice() });
        return;
      }
      const lTime = safeTimestamp(lItem.lastWrongAt, 0);
      const cTime = safeTimestamp(cItem.lastWrongAt, 0);
      let base;
      let other;
      if (cTime > lTime) {
        base = cItem;
        other = lItem;
      } else if (lTime > cTime) {
        base = lItem;
        other = cItem;
      } else if (cItem.box !== lItem.box) {
        base = cItem.box > lItem.box ? cItem : lItem;
        other = base === cItem ? lItem : cItem;
      } else {
        base = preferCloud ? cItem : lItem;
        other = base === cItem ? lItem : cItem;
      }
      wrongMap.set(cItem.key, {
        ...base,
        options: base.options.slice(),
        explanation: base.explanation || other.explanation || '',
        wrongCount: Math.max(lItem.wrongCount || 1, cItem.wrongCount || 1),
        box: base.box,
        nextReviewAt: safeTimestamp(base.nextReviewAt, safeTimestamp(other.nextReviewAt, 0)),
        lastWrongAt: Math.max(lTime, cTime)
      });
    });
    const wrongBook = Array.from(wrongMap.values()).slice(-LIMITS.wrongBook);

    // 2. notes: merge per key
    const noteKeys = new Set([...Object.keys(local.notes), ...Object.keys(cloud.notes)]);
    const notesRaw = {};
    noteKeys.forEach(k => {
      const lv = local.notes[k] || '';
      const cv = cloud.notes[k] || '';
      if (lv && !cv) notesRaw[k] = lv;
      else if (cv && !lv) notesRaw[k] = cv;
      else if (lv === cv) notesRaw[k] = lv;
      else if (cloudTs > localTs) notesRaw[k] = cv;
      else if (localTs > cloudTs) notesRaw[k] = lv;
      else notesRaw[k] = cv.length >= lv.length ? cv : lv;
    });
    const notes = sanitizeNotes(notesRaw, LIMITS.notes, LIMITS.noteValueChars);

    // 3. vouchers: union by dateKey preserving redeemed: true
    const voucherMap = new Map();
    local.vouchers.forEach(v => voucherMap.set(v.dateKey, { ...v }));
    cloud.vouchers.forEach(cv => {
      const lv = voucherMap.get(cv.dateKey);
      if (!lv) {
        voucherMap.set(cv.dateKey, { ...cv });
        return;
      }
      const redeemed = Boolean(lv.redeemed || cv.redeemed);
      let redeemedAt = 0;
      if (lv.redeemed && cv.redeemed) {
        const lt = safeTimestamp(lv.redeemedAt, 0);
        const ct = safeTimestamp(cv.redeemedAt, 0);
        redeemedAt = lt && ct ? Math.min(lt, ct) : (lt || ct);
      } else if (lv.redeemed) {
        redeemedAt = safeTimestamp(lv.redeemedAt, 0);
      } else if (cv.redeemed) {
        redeemedAt = safeTimestamp(cv.redeemedAt, 0);
      }
      voucherMap.set(cv.dateKey, {
        id: lv.id || cv.id,
        dateKey: cv.dateKey,
        title: (lv.title && lv.title.length >= cv.title.length) ? lv.title : cv.title,
        note: (lv.note && lv.note.length >= cv.note.length) ? lv.note : cv.note,
        redeemed,
        redeemedAt
      });
    });
    const vouchers = Array.from(voucherMap.values())
      .sort((a, b) => a.dateKey.localeCompare(b.dateKey))
      .slice(-LIMITS.vouchers);

    // 4. studyGoal: max dailyDone, newer lastActiveDate/streak, newer dailyTarget
    const lGoal = local.studyGoal;
    const cGoal = cloud.studyGoal;
    const dailyDone = mergeDateCountMaps(lGoal.dailyDone, cGoal.dailyDone, LIMITS.dailyDays);
    let lastActiveDate = '';
    let streak = 0;
    if (cGoal.lastActiveDate > lGoal.lastActiveDate) {
      lastActiveDate = cGoal.lastActiveDate;
      streak = cGoal.streak;
    } else if (lGoal.lastActiveDate > cGoal.lastActiveDate) {
      lastActiveDate = lGoal.lastActiveDate;
      streak = lGoal.streak;
    } else {
      lastActiveDate = lGoal.lastActiveDate || cGoal.lastActiveDate;
      streak = Math.max(lGoal.streak, cGoal.streak);
    }
    const studyGoal = {
      dailyTarget: preferCloud ? cGoal.dailyTarget : lGoal.dailyTarget,
      dailyDone,
      streak,
      lastActiveDate
    };

    // 5. dailyActivity: max per day
    const dailyActivity = mergeDateCountMaps(local.dailyActivity, cloud.dailyActivity, LIMITS.dailyDays);

    // 6. examDates: per examId, newer updatedAt or cloud on tie
    const examDateKeys = new Set([...Object.keys(local.examDates), ...Object.keys(cloud.examDates)]);
    const examDatesRaw = {};
    examDateKeys.forEach(id => {
      const ld = local.examDates[id];
      const cd = cloud.examDates[id];
      if (ld && !cd) {
        examDatesRaw[id] = { ...ld };
      } else if (cd && !ld) {
        examDatesRaw[id] = { ...cd };
      } else {
        const lEntryTs = safeTimestamp(ld.updatedAt, localTs);
        const cEntryTs = safeTimestamp(cd.updatedAt, cloudTs);
        examDatesRaw[id] = cEntryTs >= lEntryTs ? { ...cd } : { ...ld };
      }
    });
    const examDates = sanitizeExamDates(examDatesRaw, LIMITS.examDates);

    // 7. ytSaved: union by videoId|listId, capped 20
    const ytMap = new Map();
    const putYt = item => {
      const dedupeKey = `${item.videoId}|${item.listId}`;
      if (!ytMap.has(dedupeKey)) ytMap.set(dedupeKey, { ...item });
    };
    (preferCloud ? cloud.ytSaved : local.ytSaved).forEach(putYt);
    (preferCloud ? local.ytSaved : cloud.ytSaved).forEach(putYt);
    const ytSaved = Array.from(ytMap.values()).slice(0, LIMITS.ytSaved);

    // 8. history: deduplicate, sort ascending, keep latest 100
    const history = sanitizeHistory([...local.history, ...cloud.history], LIMITS.historyMerge);

    return {
      schemaVersion: SCHEMA_VERSION,
      updatedAt: Math.max(localTs, cloudTs),
      device: preferCloud ? (cloud.device || local.device) : (local.device || cloud.device),
      wrongBook,
      notes,
      vouchers,
      studyGoal,
      dailyActivity,
      examDates,
      ytSaved,
      history
    };
  }

  function summarizeDiff(localState, cloudState) {
    const local = sanitizeState(localState, { historyLimit: LIMITS.historyMerge });
    const cloud = sanitizeState(cloudState, { historyLimit: LIMITS.historyMerge });

    const countSetDiff = (lKeys, cKeys) => {
      const lSet = new Set(lKeys);
      const cSet = new Set(cKeys);
      let onlyCloud = 0;
      let onlyLocal = 0;
      cSet.forEach(k => { if (!lSet.has(k)) onlyCloud += 1; });
      lSet.forEach(k => { if (!cSet.has(k)) onlyLocal += 1; });
      return { local: lSet.size, cloud: cSet.size, onlyCloud, onlyLocal };
    };

    const counts = {
      wrongBook: countSetDiff(local.wrongBook.map(x => x.key), cloud.wrongBook.map(x => x.key)),
      notes: countSetDiff(Object.keys(local.notes), Object.keys(cloud.notes)),
      vouchers: countSetDiff(local.vouchers.map(x => x.dateKey), cloud.vouchers.map(x => x.dateKey)),
      history: countSetDiff(local.history.map(historyDedupeKey), cloud.history.map(historyDedupeKey)),
      examDates: countSetDiff(Object.keys(local.examDates), Object.keys(cloud.examDates)),
      ytSaved: countSetDiff(local.ytSaved.map(x => `${x.videoId}|${x.listId}`), cloud.ytSaved.map(x => `${x.videoId}|${x.listId}`)),
      dailyActivity: {
        local: Object.keys(local.dailyActivity).length,
        cloud: Object.keys(cloud.dailyActivity).length
      }
    };

    const localUpdatedAt = local.updatedAt || 0;
    const cloudUpdatedAt = cloud.updatedAt || 0;
    const newerSide = cloudUpdatedAt > localUpdatedAt
      ? 'cloud'
      : localUpdatedAt > cloudUpdatedAt
        ? 'local'
        : 'same';

    const parts = [];
    if (counts.wrongBook.cloud) parts.push(`${counts.wrongBook.cloud} câu sổ tay`);
    if (counts.notes.cloud) parts.push(`${counts.notes.cloud} ghi chú`);
    if (counts.vouchers.cloud) parts.push(`${counts.vouchers.cloud} voucher`);
    if (counts.history.cloud) parts.push(`${counts.history.cloud} lượt làm bài`);
    if (counts.examDates.cloud) parts.push(`${counts.examDates.cloud} ngày thi`);
    if (counts.ytSaved.cloud) parts.push(`${counts.ytSaved.cloud} nhạc YouTube`);

    const summaryText = parts.length
      ? `Bản đám mây có ${parts.join(', ')}.`
      : 'Bản đám mây hiện chưa có dữ liệu học tập.';

    return {
      localUpdatedAt,
      cloudUpdatedAt,
      cloudDevice: cloud.device || '',
      newerSide,
      counts,
      summaryText
    };
  }

  function applyState(state, mode = 'merge') {
    const store = getExamStorage();
    if (!store) {
      return {
        ok: false,
        mode,
        errors: ['storage-unavailable'],
        counts: null,
        summary: 'Chưa truy cập được bộ nhớ trình duyệt để lưu dữ liệu.'
      };
    }

    const applyMode = mode === 'overwrite' ? 'overwrite' : 'merge';
    const next = applyMode === 'overwrite'
      ? sanitizeState(state, { historyLimit: LIMITS.historyMerge })
      : mergeStates(buildPayload(), state);

    const errors = [];
    const safeWrite = (fnName, value, label) => {
      if (typeof store[fnName] !== 'function') return;
      try {
        const res = store[fnName](value);
        if (res === false) errors.push(label);
      } catch (_) {
        errors.push(label);
      }
    };

    safeWrite('saveWrongBook', next.wrongBook, 'wrongBook');
    safeWrite('setNotes', next.notes, 'notes');
    safeWrite('setVouchers', next.vouchers, 'vouchers');
    safeWrite('setStudyGoal', next.studyGoal, 'studyGoal');
    safeWrite('setDailyActivity', next.dailyActivity, 'dailyActivity');
    safeWrite('setExamDates', next.examDates, 'examDates');
    safeWrite('setYtSaved', next.ytSaved, 'ytSaved');
    safeWrite('setHistory', next.history, 'history');

    const stamp = Math.max(next.updatedAt || 0, Date.now());
    markLocalUpdated(stamp);

    const counts = {
      wrongBook: next.wrongBook.length,
      notes: Object.keys(next.notes).length,
      vouchers: next.vouchers.length,
      history: next.history.length,
      examDates: Object.keys(next.examDates).length,
      ytSaved: next.ytSaved.length,
      dailyActivityDays: Object.keys(next.dailyActivity).length
    };

    const verb = applyMode === 'overwrite' ? 'Đã khôi phục đè' : 'Đã gộp thông minh';
    const summaryParts = [
      `${counts.wrongBook} câu sổ tay`,
      `${counts.notes} ghi chú`,
      `${counts.vouchers} voucher`,
      `${counts.history} lượt làm bài`
    ];
    if (counts.examDates > 0) summaryParts.push(`${counts.examDates} ngày thi`);
    const summary = errors.length
      ? `${verb} một phần (${errors.join(', ')} chưa lưu được).`
      : `${verb}: ${summaryParts.join(', ')}.`;

    return {
      ok: errors.length === 0,
      mode: applyMode,
      errors,
      counts,
      updatedAt: stamp,
      summary
    };
  }

  global.ExamCloudSync = {
    SCHEMA_VERSION,
    DEFAULT_MAX_CHARS,
    SYNC_META_KEY,
    getSyncMeta,
    saveSyncMeta,
    buildSyncKey,
    markLocalUpdated,
    getLocalUpdatedAt,
    buildPayload,
    enforceSizeLimit,
    pushSync,
    pullSync,
    mergeStates,
    applyState,
    summarizeDiff
  };
})(window);
