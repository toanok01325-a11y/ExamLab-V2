/* Safe, versioned browser storage. All methods degrade gracefully when storage is unavailable. */
(function (global) {
  'use strict';
  const PREFIX = 'examlab.v1.';
  const DATA_KEYS = ['history', 'draft', 'customExams', 'lastResults', 'wrongBook'];
  const defaults = {
    history: [],
    draft: null,
    customExams: [],
    lastResults: {},
    wrongBook: [],
    theme: 'light'
  };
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
      return Array.isArray(value) ? value.filter(isValidWrongItem) : [];
    },
    saveWrongBook: list => write(
      'wrongBook',
      Array.isArray(list) ? list.filter(isValidWrongItem).slice(-300) : []
    ),
    addWrongQuestions: items => {
      if (!Array.isArray(items) || !items.length) return true;
      const current = Store.getWrongBook();
      const byKey = new Map(current.map(item => [item.key, item]));
      items.forEach(item => {
        if (!isValidWrongItem(item)) return;
        const prev = byKey.get(item.key);
        if (prev) {
          byKey.set(item.key, {
            ...prev,
            ...item,
            wrongCount: (Number(prev.wrongCount) || 1) + 1
          });
        } else {
          byKey.set(item.key, { ...item, wrongCount: Number(item.wrongCount) || 1 });
        }
      });
      const sorted = Array.from(byKey.values()).slice(-300);
      return write('wrongBook', sorted);
    },
    removeWrongQuestion: key => {
      if (typeof key !== 'string') return false;
      const next = Store.getWrongBook().filter(item => item.key !== key);
      return write('wrongBook', next);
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
      return Number.isFinite(value) ? Math.min(1.4, Math.max(0.8, value)) : 1;
    },
    setFontSize: value => write('fontSize', Math.min(1.4, Math.max(0.8, Number(value) || 1))),

    clearAll: () => DATA_KEYS.every(key => remove(key))
  };

  global.ExamStorage = Store;
})(window);
