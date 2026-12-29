/* Study plan helpers: exam countdowns and 30-day activity heatmap. */
(function (global) {
  'use strict';

  const EXAM_DATES_KEY = 'examlab.v1.examDates';
  const DAILY_ACTIVITY_KEY = 'examlab.v1.dailyActivity';
  const MAX_EXAM_DATES = 100;
  const MAX_ACTIVITY_DAYS = 60;
  const DEFAULT_TARGET_SCORE = 8;
  const DATE_KEY_RE = /^\d{4}-\d{2}-\d{2}$/;
  const UNSAFE_KEYS = new Set(['__proto__', 'constructor', 'prototype']);
  const WEEKDAY_LABELS = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];
  const LEVEL_CLASSES = ['level-0', 'level-1', 'level-2', 'level-3', 'level-4'];
  const SVG_NS = 'http://www.w3.org/2000/svg';

  function isValidDateKey(dateKey) {
    if (typeof dateKey !== 'string' || !DATE_KEY_RE.test(dateKey)) return false;
    const parts = dateKey.split('-').map(Number);
    const y = parts[0];
    const m = parts[1];
    const d = parts[2];
    if (m < 1 || m > 12 || d < 1 || d > 31) return false;
    const dt = new Date(y, m - 1, d);
    return dt.getFullYear() === y && dt.getMonth() === m - 1 && dt.getDate() === d;
  }

  function toLocalDateKey(dateInput) {
    if (typeof dateInput === 'string' && isValidDateKey(dateInput)) return dateInput;
    const store = global.ExamStorage;
    if (store && typeof store.getLocalDateKey === 'function') {
      const key = store.getLocalDateKey(dateInput);
      if (isValidDateKey(key)) return key;
    }
    const d = dateInput instanceof Date ? dateInput : (dateInput ? new Date(dateInput) : new Date());
    const valid = Number.isFinite(d.getTime()) ? d : new Date();
    return `${valid.getFullYear()}-${String(valid.getMonth() + 1).padStart(2, '0')}-${String(valid.getDate()).padStart(2, '0')}`;
  }

  function shiftLocalDateKey(dateKey, deltaDays) {
    if (!isValidDateKey(dateKey)) return '';
    const store = global.ExamStorage;
    if (store && typeof store.shiftLocalDateKey === 'function') {
      const shifted = store.shiftLocalDateKey(dateKey, deltaDays);
      if (isValidDateKey(shifted)) return shifted;
    }
    const parts = dateKey.split('-').map(Number);
    const shiftedDate = new Date(parts[0], parts[1] - 1, parts[2] + Math.trunc(Number(deltaDays) || 0));
    return `${shiftedDate.getFullYear()}-${String(shiftedDate.getMonth() + 1).padStart(2, '0')}-${String(shiftedDate.getDate()).padStart(2, '0')}`;
  }

  function formatShortDate(dateKey) {
    if (!isValidDateKey(dateKey)) return '';
    const parts = dateKey.split('-');
    return `${parts[2]}/${parts[1]}`;
  }

  function getWeekdayLabel(dateKey) {
    if (!isValidDateKey(dateKey)) return '';
    const parts = dateKey.split('-').map(Number);
    return WEEKDAY_LABELS[new Date(parts[0], parts[1] - 1, parts[2]).getDay()];
  }

  function clampTargetScore(value) {
    const n = Number(value);
    if (!Number.isFinite(n)) return DEFAULT_TARGET_SCORE;
    return Math.round(Math.min(10, Math.max(1, n)) * 10) / 10;
  }

  function readRawJson(fullKey, fallback) {
    try {
      if (!global.localStorage || typeof global.localStorage.getItem !== 'function') return fallback;
      const raw = global.localStorage.getItem(fullKey);
      if (raw === null) return fallback;
      const parsed = JSON.parse(raw);
      return parsed === null ? fallback : parsed;
    } catch (_) {
      return fallback;
    }
  }

  function writeRawJson(fullKey, value) {
    try {
      if (!global.localStorage || typeof global.localStorage.setItem !== 'function') return false;
      global.localStorage.setItem(fullKey, JSON.stringify(value));
      return true;
    } catch (_) {
      return false;
    }
  }

  function getStorageRef() {
    return global.ExamStorage && typeof global.ExamStorage === 'object' ? global.ExamStorage : null;
  }

  function prefersReducedMotion() {
    try {
      return Boolean(global.matchMedia && global.matchMedia('(prefers-reduced-motion: reduce)').matches);
    } catch (_) {
      return false;
    }
  }

  /* -------------------- 1. Exam Countdown -------------------- */

  function sanitizeExamDates(raw) {
    const clean = {};
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return clean;
    const keys = Object.keys(raw);
    let count = 0;
    for (let i = 0; i < keys.length && count < MAX_EXAM_DATES; i += 1) {
      const rawKey = keys[i];
      const examId = String(rawKey || '').trim().slice(0, 120);
      if (!examId || UNSAFE_KEYS.has(examId)) continue;
      const entry = raw[rawKey];
      if (!entry || typeof entry !== 'object' || Array.isArray(entry)) continue;
      const date = typeof entry.date === 'string' ? entry.date.trim() : '';
      if (!isValidDateKey(date)) continue;
      const rawUpdated = Number(entry.updatedAt);
      const updatedAt = Number.isFinite(rawUpdated) && rawUpdated > 0 ? Math.floor(rawUpdated) : 0;
      clean[examId] = {
        date,
        targetScore: entry.targetScore === undefined || entry.targetScore === null || entry.targetScore === ''
          ? DEFAULT_TARGET_SCORE
          : clampTargetScore(entry.targetScore),
        updatedAt
      };
      count += 1;
    }
    return clean;
  }

  function getExamDates() {
    const store = getStorageRef();
    if (store && typeof store.getExamDates === 'function') {
      return sanitizeExamDates(store.getExamDates());
    }
    return sanitizeExamDates(readRawJson(EXAM_DATES_KEY, {}));
  }

  function setExamDates(map) {
    const clean = sanitizeExamDates(map);
    const store = getStorageRef();
    if (store && typeof store.setExamDates === 'function') {
      return Boolean(store.setExamDates(clean));
    }
    return writeRawJson(EXAM_DATES_KEY, clean);
  }

  function getExamDate(examId) {
    const id = String(examId || '').trim().slice(0, 120);
    if (!id || UNSAFE_KEYS.has(id)) return null;
    const map = getExamDates();
    return Object.prototype.hasOwnProperty.call(map, id) ? map[id] : null;
  }

  function setExamDate(examId, dateKeyOrObj, targetScore) {
    const id = String(examId || '').trim().slice(0, 120);
    if (!id || UNSAFE_KEYS.has(id)) return false;

    let date = '';
    let score = targetScore;
    if (dateKeyOrObj && typeof dateKeyOrObj === 'object' && !Array.isArray(dateKeyOrObj)) {
      date = typeof dateKeyOrObj.date === 'string' ? dateKeyOrObj.date.trim() : '';
      if (score === undefined) score = dateKeyOrObj.targetScore;
    } else {
      date = typeof dateKeyOrObj === 'string' ? dateKeyOrObj.trim() : '';
    }
    if (!isValidDateKey(date)) return false;

    const cleanScore = score === undefined || score === null || score === ''
      ? DEFAULT_TARGET_SCORE
      : clampTargetScore(score);

    const store = getStorageRef();
    if (store && typeof store.setExamDate === 'function') {
      return Boolean(store.setExamDate(id, { date, targetScore: cleanScore, updatedAt: Date.now() }));
    }
    const map = getExamDates();
    map[id] = { date, targetScore: cleanScore, updatedAt: Date.now() };
    return setExamDates(map);
  }

  function removeExamDate(examId) {
    const id = String(examId || '').trim().slice(0, 120);
    if (!id || UNSAFE_KEYS.has(id)) return false;
    const store = getStorageRef();
    if (store && typeof store.removeExamDate === 'function') {
      return Boolean(store.removeExamDate(id));
    }
    const map = getExamDates();
    if (!Object.prototype.hasOwnProperty.call(map, id)) return true;
    delete map[id];
    return setExamDates(map);
  }

  function daysUntil(dateKey, nowDate) {
    if (!isValidDateKey(dateKey)) return null;
    const todayKey = toLocalDateKey(nowDate);
    if (!isValidDateKey(todayKey)) return null;
    const targetParts = dateKey.split('-').map(Number);
    const todayParts = todayKey.split('-').map(Number);
    const targetUtc = Date.UTC(targetParts[0], targetParts[1] - 1, targetParts[2]);
    const todayUtc = Date.UTC(todayParts[0], todayParts[1] - 1, todayParts[2]);
    return Math.round((targetUtc - todayUtc) / 86400000);
  }

  function formatCountdown(days) {
    if (days === null || days === undefined || days === '' || !Number.isFinite(Number(days))) {
      return { label: 'Đặt ngày thi', tone: 'unset' };
    }
    const n = Math.trunc(Number(days));
    if (n === 0) return { label: 'Hôm nay thi!', tone: 'urgent' };
    if (n === 1) return { label: 'Còn 1 ngày', tone: 'urgent' };
    if (n > 1 && n <= 5) return { label: `Còn ${n} ngày`, tone: 'urgent' };
    if (n >= 6 && n <= 14) return { label: `Còn ${n} ngày`, tone: 'soon' };
    if (n > 14) return { label: `Còn ${n} ngày`, tone: 'calm' };
    return { label: `Đã qua ${Math.abs(n)} ngày`, tone: 'past' };
  }

  function cleanShortTitle(title) {
    const text = String(title || '').replace(/\s+/g, ' ').trim();
    if (!text) return '';
    return text.length > 40 ? `${text.slice(0, 39).trim()}…` : text;
  }

  function computePaceSuggestion(opts) {
    const src = opts && typeof opts === 'object' ? opts : {};
    const total = Math.max(0, Math.floor(Number(src.totalQuestions) || 0));
    if (total <= 0) return '';

    const mastered = Math.min(total, Math.max(0, Math.floor(Number(src.masteredCount) || 0)));
    const wrong = Math.max(0, Math.floor(Number(src.wrongCount) || 0));
    const remaining = Math.max(0, total - mastered);
    const hasDays = src.daysLeft !== null && src.daysLeft !== undefined && src.daysLeft !== '' && Number.isFinite(Number(src.daysLeft));
    if (!hasDays) {
      if (remaining === 0) {
        return 'Bạn đã đi trọn đề rồi — duy trì phong độ nha!';
      }
      if (wrong > 0) {
        return `Đặt ngày thi để chia nhịp ôn ${remaining} câu còn lại và ${wrong} câu sai.`;
      }
      return 'Đặt ngày thi để mình tính giúp nhịp ôn mỗi ngày.';
    }

    const daysLeft = Math.trunc(Number(src.daysLeft));
    if (daysLeft < 0) {
      return `Ngày thi đã qua ${Math.abs(daysLeft)} ngày — cập nhật ngày mới nha.`;
    }
    if (daysLeft === 0) {
      if (wrong > 0) {
        return `Hôm nay thi rồi — lướt lại ${wrong} câu sai và giữ bình tĩnh nha!`;
      }
      return 'Hôm nay thi rồi — giữ bình tĩnh và làm bài thật tự tin nha!';
    }
    if (remaining === 0) {
      if (wrong > 0) {
        return `Còn ${daysLeft} ngày: rà lại ${wrong} câu sai cho thật chắc tay.`;
      }
      return `Bạn đã đi trọn đề — dành ${daysLeft} ngày tới ôn nhẹ giữ phong độ.`;
    }

    const pace = Math.ceil(remaining / Math.max(1, daysLeft));
    if (daysLeft === 1) {
      const wrongNote = wrong > 0 ? ` (gồm ${wrong} câu sai)` : '';
      return `Ngày mai thi — ưu tiên ${remaining} câu còn lại${wrongNote}, ngủ sớm nha!`;
    }
    if (wrong > 0 && daysLeft <= 5) {
      return `Ôn ~${pace} câu/ngày và khóa chặt ${wrong} câu sai trước ngày thi.`;
    }
    return `Ôn ~${pace} câu/ngày để đi trọn đề trước ngày thi`;
  }

  function getBadgeInfo(examId, opts) {
    const src = opts && typeof opts === 'object' ? opts : {};
    const id = String(examId || '').trim().slice(0, 120);
    const map = src.examDates && typeof src.examDates === 'object'
      ? sanitizeExamDates(src.examDates)
      : getExamDates();
    const entry = id && Object.prototype.hasOwnProperty.call(map, id) ? map[id] : null;
    if (!entry) {
      return {
        hasDate: false,
        date: '',
        targetScore: DEFAULT_TARGET_SCORE,
        daysLeft: null,
        label: 'Đặt ngày thi',
        tone: 'unset',
        suggestion: ''
      };
    }

    const daysLeft = daysUntil(entry.date, src.nowDate);
    const formatted = formatCountdown(daysLeft);
    const suggestion = computePaceSuggestion({
      totalQuestions: src.totalQuestions,
      masteredCount: src.masteredCount,
      wrongCount: src.wrongCount,
      daysLeft,
      examTitle: src.examTitle
    });

    return {
      hasDate: true,
      date: entry.date,
      targetScore: entry.targetScore,
      daysLeft,
      label: formatted.label,
      tone: formatted.tone,
      suggestion
    };
  }

  function createCalendarIcon() {
    const svg = document.createElementNS(SVG_NS, 'svg');
    svg.setAttribute('viewBox', '0 0 16 16');
    svg.setAttribute('width', '13');
    svg.setAttribute('height', '13');
    svg.setAttribute('fill', 'none');
    svg.setAttribute('stroke', 'currentColor');
    svg.setAttribute('stroke-width', '1.6');
    svg.setAttribute('stroke-linecap', 'round');
    svg.setAttribute('stroke-linejoin', 'round');
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('class', 'exam-countdown-icon');

    const rect = document.createElementNS(SVG_NS, 'rect');
    rect.setAttribute('x', '2');
    rect.setAttribute('y', '3.5');
    rect.setAttribute('width', '12');
    rect.setAttribute('height', '10.5');
    rect.setAttribute('rx', '2');

    const lineTop = document.createElementNS(SVG_NS, 'path');
    lineTop.setAttribute('d', 'M5 2v3M11 2v3M2 6.8h12');

    svg.appendChild(rect);
    svg.appendChild(lineTop);
    return svg;
  }

  function createCountdownBadge(examId, opts) {
    const src = opts && typeof opts === 'object' ? opts : {};
    const info = getBadgeInfo(examId, src);
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `exam-countdown-badge is-${info.tone}${info.hasDate ? ' has-date' : ''}`;
    btn.setAttribute('data-exam-id', String(examId || ''));
    btn.setAttribute('data-tone', info.tone);

    const examLabel = cleanShortTitle(src.examTitle) || 'đề thi này';
    if (info.hasDate) {
      const targetText = `mục tiêu ${info.targetScore}/10`;
      btn.setAttribute('aria-label', `${examLabel}: ${info.label}, ngày ${formatShortDate(info.date)}, ${targetText}. Nhấn để chỉnh ngày thi.`);
      btn.title = info.suggestion || `Ngày thi ${formatShortDate(info.date)} (${targetText})`;
    } else {
      btn.setAttribute('aria-label', `Đặt ngày thi cho ${examLabel}`);
      btn.title = 'Đặt ngày thi để xem đếm ngược và gợi ý số câu ôn mỗi ngày';
    }

    if (info.hasDate) {
      const dot = document.createElement('span');
      dot.className = 'exam-countdown-dot';
      dot.setAttribute('aria-hidden', 'true');
      btn.appendChild(dot);
    } else {
      btn.appendChild(createCalendarIcon());
    }

    const text = document.createElement('span');
    text.className = 'exam-countdown-text';
    text.textContent = info.label;
    btn.appendChild(text);

    if (typeof src.onClick === 'function') {
      btn.addEventListener('click', event => {
        event.stopPropagation();
        src.onClick(examId, info, event);
      });
    }

    return btn;
  }

  /* -------------------- 2. 30-Day Activity Heatmap -------------------- */

  function sanitizeDailyActivity(raw) {
    const clean = {};
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return clean;
    const validPositive = Object.keys(raw)
      .filter(k => {
        if (!isValidDateKey(k)) return false;
        const n = Math.floor(Number(raw[k]));
        return Number.isFinite(n) && n > 0;
      })
      .sort()
      .slice(-MAX_ACTIVITY_DAYS);

    for (let i = 0; i < validPositive.length; i += 1) {
      const k = validPositive[i];
      clean[k] = Math.floor(Number(raw[k]));
    }
    return clean;
  }

  function getDailyActivity() {
    const store = getStorageRef();
    if (store && typeof store.getDailyActivity === 'function') {
      return sanitizeDailyActivity(store.getDailyActivity());
    }
    return sanitizeDailyActivity(readRawJson(DAILY_ACTIVITY_KEY, {}));
  }

  function setDailyActivity(map) {
    const clean = sanitizeDailyActivity(map);
    const store = getStorageRef();
    if (store && typeof store.setDailyActivity === 'function') {
      return Boolean(store.setDailyActivity(clean));
    }
    return writeRawJson(DAILY_ACTIVITY_KEY, clean);
  }

  function recordDailyActivity(count, nowDate) {
    const delta = Math.max(0, Math.floor(Number(count === undefined ? 1 : count) || 0));
    const dateKey = toLocalDateKey(nowDate);
    if (delta <= 0) {
      const current = getDailyActivity();
      return { ok: true, dateKey, count: current[dateKey] || 0 };
    }
    const store = getStorageRef();
    if (store && typeof store.recordDailyActivity === 'function') {
      const result = store.recordDailyActivity(delta, nowDate);
      if (result && typeof result === 'object') {
        return {
          ok: Boolean(result.ok),
          dateKey: result.dateKey || dateKey,
          count: Math.max(0, Math.floor(Number(result.count) || 0))
        };
      }
      const refreshed = getDailyActivity();
      return { ok: Boolean(result), dateKey, count: refreshed[dateKey] || delta };
    }
    const map = getDailyActivity();
    map[dateKey] = (map[dateKey] || 0) + delta;
    const ok = setDailyActivity(map);
    return { ok, dateKey, count: map[dateKey] };
  }

  function mergeFromStudyGoal(activityMap, studyGoal) {
    const combined = {};
    if (activityMap && typeof activityMap === 'object' && !Array.isArray(activityMap)) {
      Object.keys(activityMap).forEach(k => {
        if (!isValidDateKey(k)) return;
        const n = Math.floor(Number(activityMap[k]));
        if (Number.isFinite(n) && n > 0) combined[k] = n;
      });
    }
    const goalDone = studyGoal && typeof studyGoal === 'object' && studyGoal.dailyDone && typeof studyGoal.dailyDone === 'object' && !Array.isArray(studyGoal.dailyDone)
      ? studyGoal.dailyDone
      : null;
    if (goalDone) {
      Object.keys(goalDone).forEach(k => {
        if (!isValidDateKey(k)) return;
        const n = Math.floor(Number(goalDone[k]));
        if (Number.isFinite(n) && n > 0) {
          combined[k] = Math.max(combined[k] || 0, n);
        }
      });
    }
    return sanitizeDailyActivity(combined);
  }

  function getTodayCount(nowDate) {
    const dateKey = toLocalDateKey(nowDate);
    const store = getStorageRef();
    const goal = store && typeof store.getStudyGoal === 'function' ? store.getStudyGoal() : null;
    const merged = mergeFromStudyGoal(getDailyActivity(), goal);
    return merged[dateKey] || 0;
  }

  function getIntensityLevel(count) {
    const n = Math.floor(Number(count) || 0);
    if (n <= 0) return 0;
    if (n <= 9) return 1;
    if (n <= 24) return 2;
    if (n <= 49) return 3;
    return 4;
  }

  function getCssLevelClasses() {
    return LEVEL_CLASSES.slice();
  }

  function buildHeatmapDays(opts) {
    const src = opts && typeof opts === 'object' ? opts : {};
    const span = Math.min(MAX_ACTIVITY_DAYS, Math.max(1, Math.floor(Number(src.days) || 30)));
    const merged = mergeFromStudyGoal(src.activity, src.studyGoal);
    const todayKey = toLocalDateKey(src.nowDate);
    const entries = [];

    for (let offset = -(span - 1); offset <= 0; offset += 1) {
      const dateKey = shiftLocalDateKey(todayKey, offset);
      const count = merged[dateKey] || 0;
      entries.push({
        dateKey,
        label: formatShortDate(dateKey),
        weekdayLabel: getWeekdayLabel(dateKey),
        count,
        level: getIntensityLevel(count),
        isToday: offset === 0
      });
    }
    return entries;
  }

  function getHeatmapSummary(entries) {
    const list = Array.isArray(entries) ? entries : [];
    let totalQuestions = 0;
    let activeDays = 0;
    let bestDay = null;
    let longestStreak = 0;
    let runningStreak = 0;

    for (let i = 0; i < list.length; i += 1) {
      const entry = list[i];
      const count = Math.max(0, Math.floor(Number(entry && entry.count) || 0));
      totalQuestions += count;
      if (count > 0) {
        activeDays += 1;
        runningStreak += 1;
        if (runningStreak > longestStreak) longestStreak = runningStreak;
        if (!bestDay || count > bestDay.count) {
          bestDay = {
            dateKey: entry.dateKey,
            label: entry.label,
            weekdayLabel: entry.weekdayLabel,
            count,
            level: entry.level,
            isToday: Boolean(entry.isToday)
          };
        }
      } else {
        runningStreak = 0;
      }
    }

    let currentStreak = 0;
    for (let i = list.length - 1; i >= 0; i -= 1) {
      const count = Math.max(0, Math.floor(Number(list[i] && list[i].count) || 0));
      if (count > 0) currentStreak += 1;
      else break;
    }

    return {
      totalQuestions,
      activeDays,
      bestDay,
      currentStreak,
      longestStreak
    };
  }

  function formatDayReadout(entry) {
    if (!entry) return '';
    const prefix = entry.isToday ? `Hôm nay (${entry.label})` : `${entry.weekdayLabel}, ${entry.label}`;
    return entry.count > 0 ? `${prefix}: ${entry.count} câu` : `${prefix}: chưa học`;
  }

  function renderHeatmap(container, opts) {
    if (!container || typeof document === 'undefined') return null;
    const src = opts && typeof opts === 'object' ? opts : {};
    const store = getStorageRef();
    const activity = src.activity !== undefined ? src.activity : getDailyActivity();
    const studyGoal = src.studyGoal !== undefined
      ? src.studyGoal
      : (store && typeof store.getStudyGoal === 'function' ? store.getStudyGoal() : null);
    const days = Math.min(MAX_ACTIVITY_DAYS, Math.max(1, Math.floor(Number(src.days) || 30)));
    const entries = buildHeatmapDays({ days, activity, studyGoal, nowDate: src.nowDate });
    const summary = getHeatmapSummary(entries);

    container.replaceChildren();

    const root = document.createElement('div');
    root.className = 'heatmap-widget';
    if (prefersReducedMotion()) {
      root.setAttribute('data-reduced-motion', 'true');
    }

    const head = document.createElement('div');
    head.className = 'heatmap-head';

    const summaryWrap = document.createElement('div');
    summaryWrap.className = 'heatmap-summary-wrap';

    const title = document.createElement('span');
    title.className = 'heatmap-title';
    title.textContent = src.title || `Nhịp học ${days} ngày`;

    const summaryText = document.createElement('span');
    summaryText.className = 'heatmap-summary';
    summaryText.textContent = `${days} ngày qua: ${summary.totalQuestions} câu · ${summary.activeDays} ngày học`;

    summaryWrap.appendChild(title);
    summaryWrap.appendChild(summaryText);

    const readout = document.createElement('span');
    readout.className = 'heatmap-readout';
    readout.setAttribute('aria-live', 'polite');
    const todayEntry = entries[entries.length - 1] || null;
    const defaultReadout = todayEntry ? formatDayReadout(todayEntry) : '';
    readout.textContent = defaultReadout;

    head.appendChild(summaryWrap);
    head.appendChild(readout);

    const grid = document.createElement('div');
    grid.className = 'heatmap-grid';
    grid.setAttribute('role', 'grid');
    grid.setAttribute('aria-label', `Biểu đồ nhiệt hoạt động học ${days} ngày gần nhất`);

    const row = document.createElement('div');
    row.className = 'heatmap-row';
    row.setAttribute('role', 'row');

    const cells = [];
    let pinnedIndex = -1;

    function setActiveCell(index) {
      cells.forEach((cellEl, i) => {
        if (i === index) cellEl.classList.add('is-active');
        else cellEl.classList.remove('is-active');
      });
      if (index >= 0 && entries[index]) {
        readout.textContent = formatDayReadout(entries[index]);
      } else {
        readout.textContent = defaultReadout;
      }
    }

    entries.forEach((entry, index) => {
      const cell = document.createElement('button');
      cell.type = 'button';
      cell.className = `heatmap-cell ${LEVEL_CLASSES[entry.level]}${entry.isToday ? ' is-today' : ''}`;
      cell.setAttribute('role', 'gridcell');
      cell.setAttribute('tabindex', '0');
      cell.setAttribute('data-date', entry.dateKey);
      cell.setAttribute('data-count', String(entry.count));
      cell.setAttribute('data-level', String(entry.level));
      cell.setAttribute('aria-label', `${entry.label}: ${entry.count} câu`);
      cell.title = formatDayReadout(entry);

      cell.addEventListener('pointerenter', () => {
        setActiveCell(index);
      });

      cell.addEventListener('focus', () => {
        setActiveCell(index);
      });

      cell.addEventListener('click', () => {
        pinnedIndex = index;
        setActiveCell(index);
        if (typeof src.onCellSelect === 'function') {
          src.onCellSelect(entry, index);
        }
      });

      cell.addEventListener('keydown', event => {
        let nextIndex = -1;
        if (event.key === 'ArrowRight') nextIndex = Math.min(cells.length - 1, index + 1);
        else if (event.key === 'ArrowLeft') nextIndex = Math.max(0, index - 1);
        else if (event.key === 'Home') nextIndex = 0;
        else if (event.key === 'End') nextIndex = cells.length - 1;
        if (nextIndex >= 0 && nextIndex !== index) {
          event.preventDefault();
          pinnedIndex = nextIndex;
          cells[nextIndex].focus();
        }
      });

      cells.push(cell);
      row.appendChild(cell);
    });

    grid.addEventListener('pointerleave', () => {
      const activeEl = document.activeElement;
      const focusedIndex = cells.indexOf(activeEl);
      if (focusedIndex >= 0) setActiveCell(focusedIndex);
      else if (pinnedIndex >= 0) setActiveCell(pinnedIndex);
      else setActiveCell(-1);
    });

    grid.appendChild(row);

    const footer = document.createElement('div');
    footer.className = 'heatmap-footer';

    const meta = document.createElement('span');
    meta.className = 'heatmap-meta';
    if (summary.activeDays > 0 && summary.bestDay) {
      meta.textContent = `Cao nhất: ${summary.bestDay.count} câu (${summary.bestDay.label}) · Chuỗi: ${summary.currentStreak} ngày`;
    } else {
      meta.textContent = 'Làm vài câu hôm nay để thắp sáng ô đầu tiên nha!';
    }

    const legend = document.createElement('div');
    legend.className = 'heatmap-legend';
    legend.setAttribute('aria-hidden', 'true');

    const lessLabel = document.createElement('span');
    lessLabel.className = 'heatmap-legend-label';
    lessLabel.textContent = 'Ít';
    legend.appendChild(lessLabel);

    LEVEL_CLASSES.forEach(levelClass => {
      const swatch = document.createElement('span');
      swatch.className = `heatmap-legend-swatch ${levelClass}`;
      legend.appendChild(swatch);
    });

    const moreLabel = document.createElement('span');
    moreLabel.className = 'heatmap-legend-label';
    moreLabel.textContent = 'Nhiều';
    legend.appendChild(moreLabel);

    footer.appendChild(meta);
    footer.appendChild(legend);

    root.appendChild(head);
    root.appendChild(grid);
    root.appendChild(footer);
    container.appendChild(root);

    return { entries, summary, element: root };
  }

  global.ExamStudyPlan = {
    EXAM_DATES_KEY,
    DAILY_ACTIVITY_KEY,
    MAX_ACTIVITY_DAYS,
    isValidDateKey,
    toLocalDateKey,
    shiftLocalDateKey,
    sanitizeExamDates,
    getExamDates,
    setExamDates,
    getExamDate,
    setExamDate,
    removeExamDate,
    daysUntil,
    formatCountdown,
    computePaceSuggestion,
    getBadgeInfo,
    createCountdownBadge,
    sanitizeDailyActivity,
    getDailyActivity,
    setDailyActivity,
    recordDailyActivity,
    getTodayCount,
    mergeFromStudyGoal,
    getIntensityLevel,
    getCssLevelClasses,
    buildHeatmapDays,
    getHeatmapSummary,
    renderHeatmap
  };
})(typeof window !== 'undefined' ? window : globalThis);
