/* Non-blocking Google Sheets / Apps Script webhook integration for ExamLab V2.
   Uses text/plain simple POST (no CORS preflight) with a 10s AbortController timeout. */
(function (global) {
  'use strict';

  const WEBHOOK_URL = 'https://script.google.com/macros/s/AKfycby2adzCUABCXnOmv875T52XCdnyBbaW8_ZT8Qz8PmkfFJLveEskXFkm-CrtrtkjySMDRA/exec';
  const REQUEST_TIMEOUT_MS = 10000;
  const IMAGE_TIMEOUT_MS = 25000;

  function detectDevice() {
    const w = global.innerWidth || 0;
    const h = global.innerHeight || 0;
    const kind = w && w < 600 ? 'Mobile' : w && w < 1024 ? 'Tablet' : 'Desktop';
    return w && h ? `${kind} ${w}×${h}` : kind;
  }

  function formatDuration(ms) {
    const totalSec = Math.max(0, Math.floor((Number(ms) || 0) / 1000));
    const mins = Math.floor(totalSec / 60);
    const secs = totalSec % 60;
    return mins > 0 ? `${mins} phút ${secs} giây` : `${secs} giây`;
  }

  function formatWeakTopics(topics) {
    if (!topics || typeof topics !== 'object') return '';
    return Object.entries(topics)
      .map(([name, v]) => {
        const total = Number(v && v.total) || 0;
        const correct = Number(v && v.correct) || 0;
        const pct = total ? Math.round((correct / total) * 100) : 100;
        return { name, correct, total, pct };
      })
      .filter(t => t.total > 0 && t.pct < 70)
      .sort((a, b) => a.pct - b.pct)
      .slice(0, 5)
      .map(t => `${t.name} (${t.pct}%)`)
      .join(', ');
  }

  function getSavedName() {
    try {
      if (global.ExamStorage) {
        if (typeof global.ExamStorage.getProfileName === 'function') {
          const p = String(global.ExamStorage.getProfileName() || '').trim();
          if (p) return p;
        }
        if (typeof global.ExamStorage.getUserName === 'function') {
          return String(global.ExamStorage.getUserName() || '').trim();
        }
      }
      return '';
    } catch (_) {
      return '';
    }
  }

  function isShareResultsEnabled() {
    try {
      if (global.ExamStorage && typeof global.ExamStorage.getShareResults === 'function') {
        return global.ExamStorage.getShareResults() !== false;
      }
      return true;
    } catch (_) {
      return true;
    }
  }

  async function postWithTimeout(mode, body, keepalive, timeoutMs = REQUEST_TIMEOUT_MS) {
    const hasAbort = typeof AbortController === 'function';
    const controller = hasAbort ? new AbortController() : null;
    const ms = Number.isFinite(Number(timeoutMs)) && Number(timeoutMs) > 0 ? Number(timeoutMs) : REQUEST_TIMEOUT_MS;
    const timer = controller ? setTimeout(() => controller.abort(), ms) : null;
    try {
      const init = {
        method: 'POST',
        mode,
        redirect: 'follow',
        keepalive: Boolean(keepalive),
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body
      };
      if (controller) init.signal = controller.signal;
      return await global.fetch(WEBHOOK_URL, init);
    } finally {
      if (timer) clearTimeout(timer);
    }
  }

  async function postPayload(payload, opts = {}) {
    if (!WEBHOOK_URL || typeof global.fetch !== 'function') {
      return { ok: false, reason: 'unavailable' };
    }
    if (global.navigator && global.navigator.onLine === false) {
      return { ok: false, reason: 'offline' };
    }
    const body = JSON.stringify(payload);
    const timeoutMs = opts.timeoutMs || REQUEST_TIMEOUT_MS;
    try {
      const res = await postWithTimeout('cors', body, opts.keepalive, timeoutMs);
      if (!res || !res.ok) {
        return { ok: false, reason: 'server', status: res ? res.status : 0 };
      }
      const ctype = ((res.headers && res.headers.get('content-type')) || '').toLowerCase();
      if (ctype.includes('application/json')) {
        try {
          const data = await res.json();
          if (data && data.ok === false) {
            return { ok: false, reason: 'server', error: String(data.error || '') };
          }
          if (data && (data.discordOk === false || (typeof data.discordStatus === 'number' && data.discordStatus >= 400))) {
            return {
              ok: false,
              reason: 'server',
              status: data.discordStatus || res.status,
              discordOk: false,
              error: String(data.discordError || data.error || '')
            };
          }
          return {
            ok: true,
            mode: 'cors',
            verified: true,
            ...(data && typeof data.discordStatus === 'number' ? { discordStatus: data.discordStatus } : {}),
            ...(data && typeof data.hasImage === 'boolean' ? { hasImage: data.hasImage } : {})
          };
        } catch (_) {
          return { ok: false, reason: 'server', error: 'invalid-json' };
        }
      }
      if (ctype.includes('text/html')) {
        return { ok: false, reason: 'server', error: 'non-json' };
      }
      return { ok: true, mode: 'cors', verified: true };
    } catch (err) {
      if (err && err.name === 'AbortError') {
        return { ok: false, reason: 'timeout' };
      }
      // Standard CORS fetch rejected (network down or missing CORS header on redirect).
      if (global.navigator && global.navigator.onLine === false) {
        return { ok: false, reason: 'offline' };
      }
      if (opts.allowNoCorsFallback) {
        try {
          await postWithTimeout('no-cors', body, opts.keepalive, timeoutMs);
          return { ok: true, mode: 'no-cors', verified: false };
        } catch (fallbackErr) {
          if (fallbackErr && fallbackErr.name === 'AbortError') {
            return { ok: false, reason: 'timeout' };
          }
        }
      }
      return { ok: false, reason: 'network' };
    }
  }

  function sendExamResult(record) {
    if (!record || record.previewOnly || !isShareResultsEnabled()) {
      return Promise.resolve({ ok: false, reason: 'skipped' });
    }
    const userName = getSavedName() || 'Ẩn danh';
    const payload = {
      type: 'exam_result',
      userName,
      examTitle: String(record.examTitle || '').slice(0, 140),
      mode: record.mode === 'practice' ? 'Ôn tập' : 'Thi thật',
      score: Number.isFinite(Number(record.score10)) ? Number(record.score10) : '',
      correct: Math.max(0, Number(record.correct) || 0),
      wrong: Math.max(0, Number(record.wrong) || 0),
      blank: Math.max(0, Number(record.blank) || 0),
      total: Math.max(0, Number(record.total) || 0),
      durationText: formatDuration(record.elapsedMs),
      weakTopics: formatWeakTopics(record.topics),
      device: detectDevice()
    };
    return postPayload(payload, { keepalive: true, allowNoCorsFallback: true });
  }

  function sendFeedback(data) {
    const message = String((data && data.message) || '').trim().slice(0, 1000);
    if (!message) return Promise.resolve({ ok: false, reason: 'empty' });
    const sender = String((data && data.sender) || getSavedName() || '').trim().slice(0, 80) || 'Ẩn danh';
    const mood = String((data && data.mood) || 'Nhắn nhủ').trim().slice(0, 40);
    const context = String((data && data.context) || '').trim().slice(0, 160);
    const questionId = String((data && data.questionId) || '').trim().slice(0, 120);
    const payload = {
      type: 'feedback',
      sender,
      mood,
      message,
      context
    };
    if (questionId) payload.questionId = questionId;
    let imageBase64 = typeof (data && data.imageBase64) === 'string' ? data.imageBase64.trim() : '';
    let detectedMime = '';
    const dataUrlMatch = imageBase64.match(/^data:([^;]+);base64,([\s\S]+)$/i);
    if (dataUrlMatch) {
      detectedMime = dataUrlMatch[1].trim().toLowerCase();
      imageBase64 = dataUrlMatch[2].replace(/\s+/g, '');
    } else if (imageBase64) {
      imageBase64 = imageBase64.replace(/\s+/g, '');
    }
    const hasImage = Boolean(imageBase64);
    if (hasImage) {
      const rawMime = (String((data && data.imageMime) || detectedMime || '').trim().toLowerCase() || 'image/jpeg').slice(0, 40);
      payload.imageBase64 = imageBase64;
      payload.imageMime = /^image\/(jpeg|png|webp|gif)$/.test(rawMime) ? rawMime : 'image/jpeg';
    }
    // Never use sendBeacon or fetch keepalive for feedback (64KB browser limit drops images).
    return postPayload(payload, {
      keepalive: false,
      allowNoCorsFallback: false,
      timeoutMs: hasImage ? IMAGE_TIMEOUT_MS : REQUEST_TIMEOUT_MS
    });
  }

  async function fetchReplies(userName) {
    if (!WEBHOOK_URL || typeof global.fetch !== 'function') {
      return { ok: false, reason: 'unavailable', hasEndpoint: false, replies: [] };
    }
    if (global.navigator && global.navigator.onLine === false) {
      return { ok: false, reason: 'offline', hasEndpoint: false, replies: [] };
    }
    const cleanUser = String(userName || getSavedName() || '').trim().slice(0, 60);
    const sep = WEBHOOK_URL.includes('?') ? '&' : '?';
    const url = `${WEBHOOK_URL}${sep}action=replies&user=${encodeURIComponent(cleanUser)}`;
    const hasAbort = typeof AbortController === 'function';
    const controller = hasAbort ? new AbortController() : null;
    const timer = controller ? setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS) : null;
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
        return { ok: false, reason: 'server', hasEndpoint: false, replies: [] };
      }
      const ctype = ((res.headers && res.headers.get('content-type')) || '').toLowerCase();
      if (!ctype.includes('application/json')) {
        return { ok: false, reason: 'server', hasEndpoint: false, replies: [] };
      }
      const data = await res.json();
      if (!data || data.ok === false) {
        return { ok: false, reason: 'server', hasEndpoint: false, replies: [] };
      }
      // Graceful fallback for older Apps Script deployments without action=replies
      if (!Array.isArray(data.replies)) {
        return { ok: true, hasEndpoint: false, replies: [] };
      }
      const replies = data.replies
        .filter(item => item && typeof item === 'object')
        .map(item => ({
          questionId: String(item.questionId || item.question_id || '').trim().slice(0, 120),
          reply: String(item.reply || item.answer || '').trim().slice(0, 1500),
          answeredAt: item.answeredAt || item.timestamp || Date.now(),
          questionPreview: String(item.questionPreview || item.context || '').trim().slice(0, 180)
        }))
        .filter(item => item.questionId && item.reply);
      return { ok: true, hasEndpoint: true, replies };
    } catch (err) {
      if (err && err.name === 'AbortError') {
        return { ok: false, reason: 'timeout', hasEndpoint: false, replies: [] };
      }
      if (global.navigator && global.navigator.onLine === false) {
        return { ok: false, reason: 'offline', hasEndpoint: false, replies: [] };
      }
      return { ok: false, reason: 'network', hasEndpoint: false, replies: [] };
    } finally {
      if (timer) clearTimeout(timer);
    }
  }

  global.ExamTelemetry = {
    WEBHOOK_URL,
    sendExamResult,
    sendFeedback,
    fetchReplies,
    detectDevice
  };
})(window);
