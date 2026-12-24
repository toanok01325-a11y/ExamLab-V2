/* Non-blocking Google Sheets / Apps Script webhook integration for ExamLab V2.
   Uses text/plain simple POST with mode: 'no-cors' to avoid CORS preflight blocks
   on Apps Script /exec endpoints while sending full JSON in postData.contents. */
(function (global) {
  'use strict';

  const WEBHOOK_URL = 'https://script.google.com/macros/s/AKfycbwGVyYS6t-fpP9xRP_-NOde7gt1fIbXsNnCvNOHLY2lnVHTfvlrvAbZPJzdNdmrPhry9Q/exec';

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
      const name = global.ExamStorage && typeof global.ExamStorage.getUserName === 'function'
        ? global.ExamStorage.getUserName()
        : '';
      return String(name || '').trim();
    } catch (_) {
      return '';
    }
  }

  function postPayload(payload, opts = {}) {
    if (!WEBHOOK_URL || typeof global.fetch !== 'function') {
      return Promise.resolve({ ok: false, reason: 'unavailable' });
    }
    if (global.navigator && global.navigator.onLine === false) {
      return Promise.resolve({ ok: false, reason: 'offline' });
    }
    try {
      return global.fetch(WEBHOOK_URL, {
        method: 'POST',
        mode: 'no-cors',
        keepalive: Boolean(opts.keepalive),
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify(payload)
      })
        .then(() => ({ ok: true }))
        .catch(() => ({ ok: false, reason: 'network' }));
    } catch (_) {
      return Promise.resolve({ ok: false, reason: 'network' });
    }
  }

  function sendExamResult(record) {
    if (!record || record.previewOnly) return Promise.resolve({ ok: false, reason: 'skipped' });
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
    return postPayload(payload, { keepalive: true });
  }

  function sendFeedback(data) {
    const message = String((data && data.message) || '').trim().slice(0, 1000);
    if (!message) return Promise.resolve({ ok: false, reason: 'empty' });
    const sender = String((data && data.sender) || getSavedName() || '').trim().slice(0, 80) || 'Ẩn danh';
    const mood = String((data && data.mood) || 'Nhắn nhủ').trim().slice(0, 40);
    const context = String((data && data.context) || '').trim().slice(0, 160);
    return postPayload({
      type: 'feedback',
      sender,
      mood,
      message,
      context
    });
  }

  global.ExamTelemetry = {
    WEBHOOK_URL,
    sendExamResult,
    sendFeedback,
    detectDevice
  };
})(window);
