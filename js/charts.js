/* Responsive canvas charts.
   Draws at device-pixel ratio, redraws on resize / theme change and — via ResizeObserver —
   the first time a canvas becomes visible (pages are display:none until active, so a canvas
   can legitimately measure 0x0 and must never be painted in that state). */
(function (global) {
  'use strict';

  const jobs = new Map();
  const observers = new Map();
  let scheduled = false;

  function themeColor(name, fallback) {
    const value = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
    return value || fallback;
  }

  function sizeOf(canvas) {
    const rect = canvas.getBoundingClientRect();
    return { width: rect.width, height: rect.height };
  }

  function setup(canvas) {
    if (!canvas || !canvas.isConnected) return null;
    const { width, height } = sizeOf(canvas);
    if (width < 2 || height < 2) return null;
    const dpr = Math.max(1, global.devicePixelRatio || 1);
    const bufferWidth = Math.round(width * dpr);
    const bufferHeight = Math.round(height * dpr);
    if (canvas.width !== bufferWidth) canvas.width = bufferWidth;
    if (canvas.height !== bufferHeight) canvas.height = bufferHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { ctx, w: width, h: height };
  }

  function paintProgress(canvas, items) {
    const state = setup(canvas);
    if (!state) return;
    const { ctx, w, h } = state;
    ctx.clearRect(0, 0, w, h);

    const values = items.slice(-10);
    // nothing to plot yet: keep the panel clean so the empty-state message stays readable
    if (!values.length) return;

    const pad = { left: 26, right: 8, top: 12, bottom: 24 };
    const innerW = Math.max(1, w - pad.left - pad.right);
    const innerH = Math.max(1, h - pad.top - pad.bottom);

    ctx.font = '10px system-ui';
    ctx.textAlign = 'right';
    ctx.fillStyle = themeColor('--muted', '#777d94');
    [0, 5, 10].forEach(value => {
      const y = pad.top + innerH - value / 10 * innerH;
      ctx.strokeStyle = themeColor('--line', '#e6e8f0');
      ctx.beginPath();
      ctx.moveTo(pad.left, y);
      ctx.lineTo(w - pad.right, y);
      ctx.stroke();
      ctx.fillText(String(value), pad.left - 7, y + 3);
    });

    ctx.strokeStyle = themeColor('--primary', '#635bdb');
    ctx.lineWidth = 2.5;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    values.forEach((item, index) => {
      const x = values.length > 1 ? pad.left + index * innerW / (values.length - 1) : pad.left + innerW / 2;
      const score = Math.max(0, Math.min(10, Number(item.score10) || 0));
      const y = pad.top + innerH - score / 10 * innerH;
      if (index) ctx.lineTo(x, y); else ctx.moveTo(x, y);
    });
    ctx.stroke();

    values.forEach((item, index) => {
      const x = values.length > 1 ? pad.left + index * innerW / (values.length - 1) : pad.left + innerW / 2;
      const score = Math.max(0, Math.min(10, Number(item.score10) || 0));
      const y = pad.top + innerH - score / 10 * innerH;
      ctx.fillStyle = themeColor('--primary', '#635bdb');
      ctx.beginPath();
      ctx.arc(x, y, 3, 0, Math.PI * 2);
      ctx.fill();
    });
  }

  function paintScore(canvas, percent) {
    const state = setup(canvas);
    if (!state) return;
    const { ctx, w, h } = state;
    const cx = w / 2;
    const cy = h / 2;
    const radius = Math.min(w, h) * .39;

    ctx.clearRect(0, 0, w, h);
    ctx.lineWidth = Math.max(11, radius * .19);
    ctx.lineCap = 'round';
    ctx.strokeStyle = themeColor('--surface-2', '#f0f2f8');
    ctx.beginPath();
    ctx.arc(cx, cy, radius, -Math.PI / 2, Math.PI * 1.5);
    ctx.stroke();

    const normalized = Math.max(0, Math.min(100, Number(percent) || 0));
    if (normalized > 0) {
      ctx.strokeStyle = themeColor('--primary', '#635bdb');
      ctx.beginPath();
      ctx.arc(cx, cy, radius, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * normalized / 100);
      ctx.stroke();
    }
  }

  function flush() {
    scheduled = false;
    jobs.forEach((job, canvas) => {
      if (!canvas.isConnected) {
        jobs.delete(canvas);
        return;
      }
      try { job(); } catch (_) { /* a broken canvas must never break the app */ }
    });
  }

  function schedule() {
    if (scheduled) return;
    scheduled = true;
    if (typeof global.requestAnimationFrame === 'function') {
      global.requestAnimationFrame(flush);
    } else {
      setTimeout(flush, 16);
    }
  }

  function mount(canvas, job) {
    if (!canvas) return;
    jobs.set(canvas, job);
    if (typeof global.ResizeObserver === 'function' && !observers.has(canvas)) {
      const observer = new global.ResizeObserver(schedule);
      observer.observe(canvas);
      observers.set(canvas, observer);
    }
    schedule();
  }

  function progress(canvas, items) {
    const values = Array.isArray(items) ? items.slice() : [];
    mount(canvas, () => paintProgress(canvas, values));
  }

  function score(canvas, percent) {
    mount(canvas, () => paintScore(canvas, percent));
  }

  function redraw() {
    schedule();
  }

  global.ExamCharts = { progress, score, redraw };

  global.addEventListener('resize', schedule, { passive: true });
  global.addEventListener('orientationchange', schedule, { passive: true });
})(window);
