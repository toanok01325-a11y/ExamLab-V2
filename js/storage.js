/* Safe, versioned browser storage. All methods degrade gracefully when storage is unavailable. */
(function (global) {
  'use strict';
  const PREFIX = 'examlab.v1.';
  const DATA_KEYS = ['history', 'historySnapshots', 'draft', 'customExams', 'lastResults', 'wrongBook', 'studyGoal', 'examDates', 'dailyActivity', 'syncMeta', 'focus', 'ytSaved', 'notes', 'vouchers', 'toanReplies', 'userName', 'profileName', 'shareResults', 'dailyRewardDate', 'bugBountyDate'];
  const DATE_KEY_RE = /^\d{4}-\d{2}-\d{2}$/;
  const UNSAFE_OBJECT_KEYS = new Set(['__proto__', 'constructor', 'prototype']);
  const MAX_ACTIVITY_DAYS = 60;
  const FOCUS_PRESETS = ['25-5', '50-10', '15-3'];
  const YT_VIDEO_ID_RE = /^[a-zA-Z0-9_-]{11}$/;
  const YT_LIST_ID_RE = /^[a-zA-Z0-9_-]{10,64}$/;
  const YT_MAX_SAVED = 20;
  const defaults = {
    history: [],
    historySnapshots: [],
    draft: null,
    customExams: [],
    lastResults: {},
    wrongBook: [],
    studyGoal: { dailyTarget: 20, dailyDone: {}, streak: 0, lastActiveDate: '' },
    examDates: {},
    dailyActivity: {},
    syncMeta: null,
    focus: { preset: '25-5', autoSwitch: false, sessionsByDate: {} },
    ytSaved: [],
    notes: {},
    vouchers: [],
    toanReplies: {},
    sound: false,
    userName: '',
    profileName: '',
    shareResults: true,
    dailyRewardDate: '',
    bugBountyDate: '',
    theme: 'light'
  };

  function toLocalDateKey(dateInput) {
    const d = dateInput instanceof Date ? dateInput : (dateInput ? new Date(dateInput) : new Date());
    if (!Number.isFinite(d.getTime())) {
      const now = new Date();
      return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    }
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }

  function isValidCalendarDateKey(dateKey) {
    const s = String(dateKey || '').trim();
    if (!DATE_KEY_RE.test(s)) return false;
    const [y, m, d] = s.split('-').map(Number);
    if (!Number.isInteger(y) || !Number.isInteger(m) || !Number.isInteger(d)) return false;
    if (m < 1 || m > 12 || d < 1 || d > 31) return false;
    const check = new Date(Date.UTC(y, m - 1, d));
    return (
      check.getUTCFullYear() === y &&
      check.getUTCMonth() === m - 1 &&
      check.getUTCDate() === d
    );
  }

  function shiftLocalDateKey(dateKey, deltaDays) {
    if (!isValidCalendarDateKey(dateKey)) return '';
    const [y, m, d] = String(dateKey).trim().split('-').map(Number);
    const shifted = new Date(y, m - 1, d + deltaDays);
    return toLocalDateKey(shifted);
  }

  function sanitizeExamDates(raw) {
    const out = {};
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
    Object.keys(raw).forEach(key => {
      const id = String(key || '').trim().slice(0, 120);
      if (!id || UNSAFE_OBJECT_KEYS.has(id)) return;
      const entry = raw[key];
      let dateStr = '';
      let rawTarget = 8;
      if (typeof entry === 'string') {
        dateStr = entry.trim();
      } else if (entry && typeof entry === 'object' && !Array.isArray(entry)) {
        dateStr = String(entry.date || '').trim();
        if (entry.targetScore !== undefined && entry.targetScore !== null && entry.targetScore !== '') {
          rawTarget = Number(entry.targetScore);
        }
      } else {
        return;
      }
      if (!isValidCalendarDateKey(dateStr)) return;
      const targetScore = Number.isFinite(rawTarget)
        ? Math.min(10, Math.max(1, Math.round(rawTarget * 10) / 10))
        : 8;
      out[id] = { date: dateStr, targetScore };
    });
    return out;
  }

  function sanitizeDailyActivity(raw) {
    const out = {};
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
    const valid = Object.keys(raw)
      .filter(k => !UNSAFE_OBJECT_KEYS.has(k) && isValidCalendarDateKey(k))
      .map(k => ({ key: k, val: Math.floor(Number(raw[k])) }))
      .filter(item => Number.isFinite(item.val) && item.val > 0)
      .sort((a, b) => a.key.localeCompare(b.key))
      .slice(-MAX_ACTIVITY_DAYS);
    valid.forEach(item => {
      out[item.key] = item.val;
    });
    return out;
  }

  function sanitizeStudyGoal(value) {
    const src = value && typeof value === 'object' && !Array.isArray(value) ? value : {};
    const rawTarget = Number(src.dailyTarget);
    const dailyTarget = Number.isFinite(rawTarget) ? Math.min(500, Math.max(1, Math.round(rawTarget))) : 20;
    const rawDone = src.dailyDone && typeof src.dailyDone === 'object' && !Array.isArray(src.dailyDone) ? src.dailyDone : {};
    const validDates = Object.keys(rawDone)
      .filter(k => DATE_KEY_RE.test(k))
      .sort()
      .slice(-120);
    const dailyDone = {};
    validDates.forEach(k => {
      const n = Math.floor(Number(rawDone[k]));
      if (Number.isFinite(n) && n > 0) dailyDone[k] = n;
    });
    const rawStreak = Math.floor(Number(src.streak));
    const streak = Number.isFinite(rawStreak) && rawStreak > 0 ? rawStreak : 0;
    const lastActiveDate = typeof src.lastActiveDate === 'string' && DATE_KEY_RE.test(src.lastActiveDate)
      ? src.lastActiveDate
      : '';
    return { dailyTarget, dailyDone, streak, lastActiveDate };
  }

  function sanitizeFocus(value) {
    const src = value && typeof value === 'object' && !Array.isArray(value) ? value : {};
    const preset = FOCUS_PRESETS.includes(src.preset) ? src.preset : '25-5';
    const autoSwitch = Boolean(src.autoSwitch);
    const rawSessions = src.sessionsByDate && typeof src.sessionsByDate === 'object' && !Array.isArray(src.sessionsByDate)
      ? src.sessionsByDate
      : {};
    const validDates = Object.keys(rawSessions)
      .filter(k => DATE_KEY_RE.test(k))
      .sort()
      .slice(-120);
    const sessionsByDate = {};
    validDates.forEach(k => {
      const n = Math.floor(Number(rawSessions[k]));
      if (Number.isFinite(n) && n > 0) sessionsByDate[k] = n;
    });
    return { preset, autoSwitch, sessionsByDate };
  }
  let lastError = null;
  let errorHandler = null;

  function isQuotaError(err) {
    return Boolean(
      err && (
        err.name === 'QuotaExceededError' ||
        err.name === 'NS_ERROR_DOM_QUOTA_REACHED' ||
        err.code === 22 ||
        err.code === 1014
      )
    );
  }

  function reportError(err, key) {
    lastError = isQuotaError(err) ? 'quota' : 'storage';
    if (typeof errorHandler === 'function') {
      try { errorHandler(lastError, key); } catch (_) { /* ignore listener failure */ }
    }
  }

  function read(key, fallback) {
    try {
      const raw = global.localStorage.getItem(PREFIX + key);
      if (raw === null) return fallback;
      const value = JSON.parse(raw);
      return value === null ? fallback : value;
    } catch (_) {
      return fallback;
    }
  }

  function write(key, value) {
    try {
      global.localStorage.setItem(PREFIX + key, JSON.stringify(value));
      lastError = null;
      return true;
    } catch (err) {
      reportError(err, key);
      return false;
    }
  }

  function remove(key) {
    try {
      global.localStorage.removeItem(PREFIX + key);
      lastError = null;
      return true;
    } catch (err) {
      reportError(err, key);
      return false;
    }
  }

  function isValidDraft(value) {
    return Boolean(
      value &&
      typeof value === 'object' &&
      !Array.isArray(value) &&
      typeof value.examId === 'string' &&
      typeof value.examTitle === 'string' &&
      Array.isArray(value.questions) &&
      value.questions.length > 0 &&
      value.questions.every(q =>
        q && typeof q === 'object' && typeof q.text === 'string' && Array.isArray(q.options) && q.options.length === 4
      )
    );
  }

  function normalizeWrongItem(item) {
    const rawBox = Math.floor(Number(item && item.box));
    const box = Number.isFinite(rawBox) ? Math.min(2, Math.max(0, rawBox)) : 0;
    const rawNext = Number(item && item.nextReviewAt);
    const nextReviewAt = Number.isFinite(rawNext) && rawNext > 0 ? rawNext : 0;
    return {
      ...item,
      wrongCount: Math.max(1, Math.floor(Number(item && item.wrongCount) || 1)),
      box,
      nextReviewAt
    };
  }

  function isValidWrongItem(item) {
    return Boolean(
      item &&
      typeof item === 'object' &&
      !Array.isArray(item) &&
      typeof item.key === 'string' &&
      typeof item.text === 'string' &&
      Array.isArray(item.options) &&
      item.options.length === 4 &&
      Number.isInteger(item.answerIndex) &&
      item.answerIndex >= 0 &&
      item.answerIndex <= 3
    );
  }

  function sanitizeHistory(list) {
    return Array.isArray(list)
      ? list.filter(item => item && typeof item === 'object' && !Array.isArray(item)).slice(-100)
      : [];
  }

  function sanitizeHistorySnapshot(item) {
    if (!item || typeof item !== 'object' || Array.isArray(item)) return null;
    const examId = typeof item.examId === 'string' ? item.examId.trim().slice(0, 120) : '';
    if (!examId) return null;
    if (!Array.isArray(item.qIds) || !item.qIds.length || !Array.isArray(item.picks)) return null;
    const qIds = item.qIds.map(id => (typeof id === 'string' ? id.trim().slice(0, 120) : ''));
    if (qIds.every(id => !id)) return null;
    const len = qIds.length;
    const picks = qIds.map((_, idx) => {
      const p = item.picks[idx];
      if (p === null || p === undefined || p === -1 || p === '') return null;
      const n = Number(p);
      return Number.isInteger(n) && n >= 0 && n <= 3 ? n : null;
    });
    const flags = Array.isArray(item.flags)
      ? Array.from(new Set(item.flags.map(Number).filter(n => Number.isInteger(n) && n >= 0 && n < len)))
      : [];
    const total = Math.max(0, Math.floor(Number(item.total) || len));
    const correct = Math.min(total, Math.max(0, Math.floor(Number(item.correct) || 0)));
    const wrong = Math.min(total - correct, Math.max(0, Math.floor(Number(item.wrong) || 0)));
    const blank = Math.min(total - correct - wrong, Math.max(0, Math.floor(Number(item.blank) || Math.max(0, total - correct - wrong))));
    const rawScore = Number(item.score);
    const score = Number.isFinite(rawScore) ? Math.min(10, Math.max(0, Math.round(rawScore * 100) / 100)) : 0;
    const durationMs = Math.max(0, Math.floor(Number(item.durationMs) || 0));
    const finishedAt = Number.isFinite(Number(item.finishedAt)) && Number(item.finishedAt) > 0 ? Math.floor(Number(item.finishedAt)) : 0;
    if (!finishedAt) return null;
    return {
      examId,
      qIds,
      picks,
      flags,
      durationMs,
      score,
      correct,
      wrong,
      blank,
      total,
      mode: item.mode === 'practice' ? 'practice' : 'exam',
      finishedAt
    };
  }

  function writeSnapshotsWithQuotaGuard(list) {
    const sorted = (Array.isArray(list) ? list : [])
      .map(sanitizeHistorySnapshot)
      .filter(Boolean)
      .sort((a, b) => a.finishedAt - b.finishedAt)
      .slice(-15);
    const tiers = [15, 10, 5, 2, 0];
    for (let i = 0; i < tiers.length; i += 1) {
      const limit = tiers[i];
      const sliced = limit === 0 ? [] : sorted.slice(-limit);
      try {
        global.localStorage.setItem(PREFIX + 'historySnapshots', JSON.stringify(sliced));
        lastError = null;
        return { ok: true, kept: sliced.length, trimmed: sliced.length < sorted.length };
      } catch (err) {
        if (!isQuotaError(err)) {
          return { ok: false, kept: 0, trimmed: false };
        }
      }
    }
    return { ok: false, kept: 0, trimmed: true };
  }

  function sanitizeToanReplies(map) {
    if (!map || typeof map !== 'object' || Array.isArray(map)) return {};
    const clean = {};
    Object.entries(map).slice(-200).forEach(([k, v]) => {
      const qid = String(k || '').trim().slice(0, 120);
      if (!qid || !v || typeof v !== 'object' || Array.isArray(v)) return;
      const reply = String(v.reply || '').trim().slice(0, 1500);
      if (!reply) return;
      clean[qid] = {
        reply,
        answeredAt: v.answeredAt || '',
        questionPreview: String(v.questionPreview || '').trim().slice(0, 180)
      };
    });
    return clean;
  }

  const Store = {
    getLastError: () => lastError,
    onError: handler => { errorHandler = typeof handler === 'function' ? handler : null; },

    getHistory: () => {
      const value = read('history', defaults.history);
      return Array.isArray(value)
        ? value.filter(item => item && typeof item === 'object' && !Array.isArray(item))
        : defaults.history.slice();
    },
    addHistory: item => {
      if (!item || typeof item !== 'object' || Array.isArray(item)) return false;
      const list = Store.getHistory();
      list.push(item);
      return write('history', list.slice(-100));
    },
    setHistory: list => write('history', sanitizeHistory(list)),

    getHistorySnapshots: () => {
      const value = read('historySnapshots', defaults.historySnapshots);
      return Array.isArray(value) ? value.map(sanitizeHistorySnapshot).filter(Boolean).slice(-15) : [];
    },
    setHistorySnapshots: list => writeSnapshotsWithQuotaGuard(list),
    saveHistorySnapshot: snap => {
      const clean = sanitizeHistorySnapshot(snap);
      if (!clean) return { ok: false, kept: 0, trimmed: false };
      const existing = Store.getHistorySnapshots().filter(
        s => !(s.examId === clean.examId && s.finishedAt === clean.finishedAt)
      );
      existing.push(clean);
      return writeSnapshotsWithQuotaGuard(existing);
    },
    removeHistorySnapshot: (examId, finishedAt) => {
      if (!examId || !finishedAt) return false;
      const next = Store.getHistorySnapshots().filter(
        s => !(s.examId === examId && Number(s.finishedAt) === Number(finishedAt))
      );
      return writeSnapshotsWithQuotaGuard(next).ok;
    },

    getLastResults: () => {
      const value = read('lastResults', defaults.lastResults);
      return value && typeof value === 'object' && !Array.isArray(value) ? value : {};
    },
    saveLastResult: (examId, summary) => {
      if (typeof examId !== 'string' || !examId || !summary || typeof summary !== 'object') return false;
      const map = Store.getLastResults();
      map[examId] = summary;
      return write('lastResults', map);
    },
    setLastResults: map => write(
      'lastResults',
      map && typeof map === 'object' && !Array.isArray(map) ? map : {}
    ),

    getWrongBook: () => {
      const value = read('wrongBook', defaults.wrongBook);
      return Array.isArray(value) ? value.filter(isValidWrongItem).map(normalizeWrongItem) : [];
    },
    saveWrongBook: list => write(
      'wrongBook',
      Array.isArray(list) ? list.filter(isValidWrongItem).map(normalizeWrongItem).slice(-300) : []
    ),
    addWrongQuestions: items => {
      if (!Array.isArray(items) || !items.length) return true;
      const current = Store.getWrongBook();
      const byKey = new Map(current.map(item => [item.key, item]));
      const now = Date.now();
      items.forEach(item => {
        if (!isValidWrongItem(item)) return;
        const prev = byKey.get(item.key);
        if (prev) {
          byKey.set(item.key, normalizeWrongItem({
            ...prev,
            ...item,
            wrongCount: (Number(prev.wrongCount) || 1) + 1,
            box: 0,
            nextReviewAt: now
          }));
        } else {
          byKey.set(item.key, normalizeWrongItem({
            ...item,
            wrongCount: Number(item.wrongCount) || 1,
            box: 0,
            nextReviewAt: now
          }));
        }
      });
      const sorted = Array.from(byKey.values()).slice(-300);
      return write('wrongBook', sorted);
    },
    updateWrongQuestion: (key, patch) => {
      if (typeof key !== 'string' || !patch || typeof patch !== 'object') return false;
      const list = Store.getWrongBook();
      let updated = false;
      const next = list.map(item => {
        if (item.key !== key) return item;
        updated = true;
        return normalizeWrongItem({ ...item, ...patch });
      });
      return updated ? write('wrongBook', next) : false;
    },
    removeWrongQuestion: key => {
      if (typeof key !== 'string') return false;
      const next = Store.getWrongBook().filter(item => item.key !== key);
      return write('wrongBook', next);
    },
    restoreWrongQuestion: item => {
      if (!isValidWrongItem(item)) return false;
      const list = Store.getWrongBook().filter(x => x.key !== item.key);
      list.push(normalizeWrongItem(item));
      return write('wrongBook', list.slice(-300));
    },
    clearWrongBook: () => write('wrongBook', []),

    getDraft: () => {
      const value = read('draft', null);
      if (value === null) return null;
      if (!isValidDraft(value)) {
        remove('draft');
        return null;
      }
      return value;
    },
    saveDraft: value => (isValidDraft(value) ? write('draft', value) : false),
    clearDraft: () => remove('draft'),

    getCustomExams: () => {
      const value = read('customExams', defaults.customExams);
      return Array.isArray(value)
        ? value.filter(item => item && typeof item === 'object' && !Array.isArray(item))
        : defaults.customExams.slice();
    },
    saveCustomExams: list => write('customExams', Array.isArray(list) ? list : []),

    getTheme: () => {
      const value = read('theme', null);
      if (value === 'dark' || value === 'light') return value;
      try {
        if (global.matchMedia && global.matchMedia('(prefers-color-scheme: dark)').matches) return 'dark';
      } catch (_) { /* ignore */ }
      return defaults.theme;
    },
    setTheme: value => write('theme', value === 'dark' ? 'dark' : 'light'),

    getFontSize: () => {
      const value = Number(read('fontSize', 1));
      return Number.isFinite(value) ? Math.min(1.2, Math.max(0.8, value)) : 1;
    },
    setFontSize: value => write('fontSize', Math.min(1.2, Math.max(0.8, Number(value) || 1))),

    getUserName: () => {
      const value = read('userName', defaults.userName);
      return typeof value === 'string' ? value.trim().slice(0, 60) : '';
    },
    setUserName: value => write('userName', String(value || '').trim().slice(0, 60)),

    getProfileName: () => {
      try {
        const raw = global.localStorage.getItem(PREFIX + 'profileName');
        if (raw !== null) {
          let parsed = raw;
          try {
            const tmp = JSON.parse(raw);
            if (typeof tmp === 'string') parsed = tmp;
            else if (tmp === null) parsed = '';
          } catch (_) {
            // Allow plain unquoted string stored directly in localStorage
          }
          const clean = String(parsed || '').trim().slice(0, 60);
          if (clean) return clean;
        }
      } catch (_) { /* ignore storage restrictions */ }
      return Store.getUserName();
    },
    setProfileName: value => write('profileName', String(value || '').trim().slice(0, 60)),

    getShareResults: () => {
      const value = read('shareResults', defaults.shareResults);
      return value !== false;
    },
    setShareResults: value => write('shareResults', Boolean(value)),

    getDailyRewardDate: () => {
      const value = read('dailyRewardDate', defaults.dailyRewardDate);
      return typeof value === 'string' && DATE_KEY_RE.test(value) ? value : '';
    },
    setDailyRewardDate: dateKey => {
      const clean = typeof dateKey === 'string' && DATE_KEY_RE.test(dateKey) ? dateKey : toLocalDateKey();
      return write('dailyRewardDate', clean);
    },

    getBugBountyDate: () => {
      const value = read('bugBountyDate', defaults.bugBountyDate);
      return typeof value === 'string' && DATE_KEY_RE.test(value) ? value : '';
    },
    setBugBountyDate: dateKey => {
      const clean = typeof dateKey === 'string' && DATE_KEY_RE.test(dateKey) ? dateKey : toLocalDateKey();
      return write('bugBountyDate', clean);
    },

    getLocalDateKey: dateInput => toLocalDateKey(dateInput),
    isValidCalendarDateKey: dateKey => isValidCalendarDateKey(dateKey),
    shiftLocalDateKey: (dateKey, deltaDays) => shiftLocalDateKey(dateKey, deltaDays),
    sanitizeExamDates: raw => sanitizeExamDates(raw),
    getExamDates: () => sanitizeExamDates(read('examDates', defaults.examDates)),
    setExamDates: map => write('examDates', sanitizeExamDates(map)),
    getExamDate: examId => {
      const id = String(examId || '').trim().slice(0, 120);
      if (!id || UNSAFE_OBJECT_KEYS.has(id)) return null;
      const map = sanitizeExamDates(read('examDates', defaults.examDates));
      return Object.prototype.hasOwnProperty.call(map, id) ? map[id] : null;
    },
    setExamDate: (examId, dateKeyOrObj, targetScore) => {
      const id = String(examId || '').trim().slice(0, 120);
      if (!id || UNSAFE_OBJECT_KEYS.has(id)) return false;
      const map = sanitizeExamDates(read('examDates', defaults.examDates));
      let dateStr = '';
      let rawTarget = targetScore;
      if (typeof dateKeyOrObj === 'string') {
        dateStr = dateKeyOrObj.trim();
      } else if (dateKeyOrObj && typeof dateKeyOrObj === 'object' && !Array.isArray(dateKeyOrObj)) {
        dateStr = String(dateKeyOrObj.date || '').trim();
        if (rawTarget === undefined && dateKeyOrObj.targetScore !== undefined) {
          rawTarget = dateKeyOrObj.targetScore;
        }
      }
      if (!isValidCalendarDateKey(dateStr)) return false;
      const prev = Object.prototype.hasOwnProperty.call(map, id) ? map[id] : null;
      const parsedTarget = rawTarget !== undefined && rawTarget !== null && rawTarget !== ''
        ? Number(rawTarget)
        : (prev ? prev.targetScore : 8);
      const cleanTarget = Number.isFinite(parsedTarget)
        ? Math.min(10, Math.max(1, Math.round(parsedTarget * 10) / 10))
        : 8;
      map[id] = { date: dateStr, targetScore: cleanTarget };
      return write('examDates', map);
    },
    removeExamDate: examId => {
      const id = String(examId || '').trim().slice(0, 120);
      if (!id || UNSAFE_OBJECT_KEYS.has(id)) return false;
      const map = sanitizeExamDates(read('examDates', defaults.examDates));
      if (!Object.prototype.hasOwnProperty.call(map, id)) return true;
      delete map[id];
      return write('examDates', map);
    },
    sanitizeDailyActivity: raw => sanitizeDailyActivity(raw),
    getDailyActivity: () => sanitizeDailyActivity(read('dailyActivity', defaults.dailyActivity)),
    setDailyActivity: map => write('dailyActivity', sanitizeDailyActivity(map)),
    recordDailyActivity: (count = 1, nowDate) => {
      const delta = Math.max(0, Math.floor(Number(count) || 0));
      const dateKey = toLocalDateKey(nowDate);
      const map = sanitizeDailyActivity(read('dailyActivity', defaults.dailyActivity));
      if (delta <= 0) return true;
      map[dateKey] = (map[dateKey] || 0) + delta;
      return write('dailyActivity', sanitizeDailyActivity(map));
    },
    getStudyGoal: () => sanitizeStudyGoal(read('studyGoal', defaults.studyGoal)),
    setStudyGoal: value => write('studyGoal', sanitizeStudyGoal(value)),
    setDailyTarget: target => {
      const goal = sanitizeStudyGoal(read('studyGoal', defaults.studyGoal));
      const n = Math.round(Number(target));
      goal.dailyTarget = Number.isFinite(n) ? Math.min(500, Math.max(1, n)) : 20;
      return write('studyGoal', goal);
    },
    recordStudyProgress: (count = 1, nowDate) => {
      const delta = Math.max(0, Math.floor(Number(count) || 0));
      const goal = sanitizeStudyGoal(read('studyGoal', defaults.studyGoal));
      const today = toLocalDateKey(nowDate);
      const yesterday = shiftLocalDateKey(today, -1);
      if (delta > 0) {
        goal.dailyDone[today] = (goal.dailyDone[today] || 0) + delta;
      }
      if (goal.lastActiveDate === today) {
        if (goal.streak < 1) goal.streak = 1;
      } else if (goal.lastActiveDate === yesterday) {
        goal.streak = Math.max(1, goal.streak + 1);
      } else {
        goal.streak = 1;
      }
      goal.lastActiveDate = today;
      const ok = write('studyGoal', goal);
      if (delta > 0) {
        Store.recordDailyActivity(delta, nowDate);
      }
      return ok;
    },

    getNotes: () => {
      const value = read('notes', defaults.notes);
      if (!value || typeof value !== 'object' || Array.isArray(value)) return {};
      const clean = {};
      Object.entries(value).slice(-500).forEach(([k, v]) => {
        if (typeof k === 'string' && k.trim() && typeof v === 'string' && v.trim()) {
          clean[k.trim().slice(0, 120)] = v.slice(0, 1000);
        }
      });
      return clean;
    },
    getNote: key => {
      if (typeof key !== 'string' || !key.trim()) return '';
      const map = Store.getNotes();
      return typeof map[key.trim()] === 'string' ? map[key.trim()] : '';
    },
    setNote: (key, content) => {
      if (typeof key !== 'string' || !key.trim()) return false;
      const map = Store.getNotes();
      const k = key.trim().slice(0, 120);
      const val = String(content || '').trim().slice(0, 1000);
      if (!val) delete map[k];
      else map[k] = val;
      return write('notes', map);
    },
    setNotes: map => {
      if (!map || typeof map !== 'object' || Array.isArray(map)) return write('notes', {});
      const clean = {};
      Object.entries(map).slice(-500).forEach(([k, v]) => {
        if (typeof k === 'string' && k.trim() && typeof v === 'string' && v.trim()) {
          clean[k.trim().slice(0, 120)] = v.trim().slice(0, 1000);
        }
      });
      return write('notes', clean);
    },

    getVouchers: () => {
      const value = read('vouchers', defaults.vouchers);
      if (!Array.isArray(value)) return [];
      const seen = new Set();
      const out = [];
      value.forEach(item => {
        if (!item || typeof item !== 'object' || Array.isArray(item)) return;
        const dateKey = typeof item.dateKey === 'string' && item.dateKey.trim() ? item.dateKey.trim().slice(0, 32) : '';
        if (!dateKey || seen.has(dateKey)) return;
        seen.add(dateKey);
        const title = typeof item.title === 'string' ? item.title.trim().slice(0, 240) : '';
        if (!title) return;
        out.push({
          id: typeof item.id === 'string' && item.id.trim() ? item.id.trim().slice(0, 64) : `v-${dateKey}`,
          dateKey,
          title,
          note: typeof item.note === 'string' ? item.note.trim().slice(0, 240) : '',
          redeemed: Boolean(item.redeemed),
          redeemedAt: item.redeemed && Number.isFinite(Number(item.redeemedAt)) ? Number(item.redeemedAt) : 0
        });
      });
      return out.slice(-200);
    },
    setVouchers: list => {
      const seen = new Set();
      const out = [];
      (Array.isArray(list) ? list : []).forEach(item => {
        if (!item || typeof item !== 'object' || Array.isArray(item)) return;
        const dateKey = typeof item.dateKey === 'string' && item.dateKey.trim() ? item.dateKey.trim().slice(0, 32) : '';
        if (!dateKey || seen.has(dateKey)) return;
        const title = typeof item.title === 'string' ? item.title.trim().slice(0, 240) : '';
        if (!title) return;
        seen.add(dateKey);
        out.push({
          id: typeof item.id === 'string' && item.id.trim() ? item.id.trim().slice(0, 64) : `v-${dateKey}`,
          dateKey,
          title,
          note: typeof item.note === 'string' ? item.note.trim().slice(0, 240) : '',
          redeemed: Boolean(item.redeemed),
          redeemedAt: item.redeemed && Number.isFinite(Number(item.redeemedAt)) ? Number(item.redeemedAt) : 0
        });
      });
      return write('vouchers', out.slice(-200));
    },
    addVoucher: item => {
      if (!item || typeof item !== 'object') return false;
      const dateKey = typeof item.dateKey === 'string' && item.dateKey.trim() ? item.dateKey.trim().slice(0, 32) : toLocalDateKey();
      const list = Store.getVouchers();
      if (list.some(v => v.dateKey === dateKey)) return false;
      const title = String(item.title || '').trim().slice(0, 240);
      if (!title) return false;
      list.push({
        id: typeof item.id === 'string' && item.id.trim() ? item.id.trim().slice(0, 64) : `v-${dateKey}-${Date.now()}`,
        dateKey,
        title,
        note: String(item.note || '').trim().slice(0, 240),
        redeemed: Boolean(item.redeemed),
        redeemedAt: item.redeemed ? Date.now() : 0
      });
      return write('vouchers', list.slice(-200));
    },
    redeemVoucher: (id, redeemed = true) => {
      if (typeof id !== 'string' || !id) return false;
      const list = Store.getVouchers();
      let updated = false;
      const next = list.map(v => {
        if (v.id !== id) return v;
        updated = true;
        return { ...v, redeemed: Boolean(redeemed), redeemedAt: redeemed ? Date.now() : 0 };
      });
      return updated ? write('vouchers', next) : false;
    },

    getToanReplies: () => sanitizeToanReplies(read('toanReplies', defaults.toanReplies)),
    setToanReplies: map => write('toanReplies', sanitizeToanReplies(map)),
    mergeToanReplies: items => {
      const current = Store.getToanReplies();
      let added = 0;
      let updated = 0;
      (Array.isArray(items) ? items : []).forEach(item => {
        if (!item || typeof item !== 'object') return;
        const qid = String(item.questionId || '').trim().slice(0, 120);
        const reply = String(item.reply || '').trim().slice(0, 1500);
        if (!qid || !reply) return;
        const prev = current[qid];
        const nextEntry = {
          reply,
          answeredAt: item.answeredAt || '',
          questionPreview: String(item.questionPreview || (prev && prev.questionPreview) || '').trim().slice(0, 180)
        };
        if (!prev) {
          current[qid] = nextEntry;
          added += 1;
        } else if (prev.reply !== nextEntry.reply || String(prev.answeredAt) !== String(nextEntry.answeredAt)) {
          current[qid] = nextEntry;
          updated += 1;
        }
      });
      const ok = write('toanReplies', sanitizeToanReplies(current));
      return { ok, added, updated, total: Object.keys(current).length };
    },

    getSoundEnabled: () => read('sound', defaults.sound) === true,
    setSoundEnabled: value => write('sound', Boolean(value)),

    getFocus: () => sanitizeFocus(read('focus', defaults.focus)),
    setFocus: value => write('focus', sanitizeFocus(value)),
    recordFocusSession: nowDate => {
      const focus = sanitizeFocus(read('focus', defaults.focus));
      const today = toLocalDateKey(nowDate);
      focus.sessionsByDate[today] = (focus.sessionsByDate[today] || 0) + 1;
      const ok = write('focus', sanitizeFocus(focus));
      return { ok, countToday: focus.sessionsByDate[today] || 0 };
    },

    getYtSaved: () => sanitizeYtSaved(read('ytSaved', defaults.ytSaved)),
    setYtSaved: list => write('ytSaved', sanitizeYtSaved(list)),
    addYtSaved: item => {
      const clean = sanitizeYtEntry(item);
      if (!clean) return { ok: false, duplicate: false, item: null };
      const current = sanitizeYtSaved(read('ytSaved', defaults.ytSaved));
      const key = `${clean.videoId}|${clean.listId}`;
      const existing = current.find(entry => `${entry.videoId}|${entry.listId}` === key);
      if (existing) {
        return { ok: true, duplicate: true, item: existing };
      }
      const next = [clean].concat(current).slice(0, YT_MAX_SAVED);
      const ok = write('ytSaved', next);
      return { ok, duplicate: false, item: clean };
    },
    removeYtSaved: id => {
      if (typeof id !== 'string' || !id.trim()) return false;
      const next = sanitizeYtSaved(read('ytSaved', defaults.ytSaved)).filter(entry => entry.id !== id);
      return write('ytSaved', next);
    },

    clearAll: () => DATA_KEYS.every(key => remove(key))
  };

  function sanitizeYtEntry(raw, idx = 0) {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
    const rawVid = typeof raw.videoId === 'string' ? raw.videoId.trim() : '';
    const rawList = typeof raw.listId === 'string' ? raw.listId.trim() : '';
    const videoId = YT_VIDEO_ID_RE.test(rawVid) ? rawVid : '';
    const listId = YT_LIST_ID_RE.test(rawList) ? rawList : '';
    if (!videoId && !listId) return null;
    const fallbackTitle = listId && !videoId ? 'Playlist YouTube' : 'Video YouTube';
    const title = typeof raw.title === 'string' && raw.title.trim()
      ? raw.title.trim().slice(0, 80)
      : fallbackTitle;
    const subtitle = typeof raw.subtitle === 'string' && raw.subtitle.trim()
      ? raw.subtitle.trim().slice(0, 120)
      : (listId && !videoId ? 'Playlist đã lưu' : 'Link YouTube đã lưu');
    const mood = typeof raw.mood === 'string' && raw.mood.trim()
      ? raw.mood.trim().toLowerCase().slice(0, 24)
      : (listId && !videoId ? 'playlist' : 'saved');
    const idSeed = raw.id && typeof raw.id === 'string' && raw.id.trim()
      ? raw.id.trim().slice(0, 80)
      : `yt-${videoId || listId}-${Date.now()}-${idx}`;
    const addedAt = Number.isFinite(Number(raw.addedAt)) && Number(raw.addedAt) > 0
      ? Math.floor(Number(raw.addedAt))
      : Date.now();
    return { id: idSeed, title, subtitle, mood, videoId, listId, addedAt };
  }

  function sanitizeYtSaved(list) {
    if (!Array.isArray(list)) return [];
    const seen = new Set();
    const out = [];
    list.forEach((raw, idx) => {
      const clean = sanitizeYtEntry(raw, idx);
      if (!clean) return;
      const key = `${clean.videoId}|${clean.listId}`;
      if (seen.has(key)) return;
      seen.add(key);
      out.push(clean);
    });
    return out.slice(0, YT_MAX_SAVED);
  }

  global.ExamStorage = Store;
})(window);
