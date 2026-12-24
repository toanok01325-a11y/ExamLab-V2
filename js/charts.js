/* Responsive canvas charts.
   Draws at device-pixel ratio, supports area fill, date labels, hover/tap tooltip,
   accessible text alternative, and redraws on resize / theme change / visibility. */
(function (global) {
  'use strict';

  const jobs = new Map();
  const observers = new Map();
  let scheduled = false;
  let lastPoints = [];
  let tooltipBound = false;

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

  function shortDate(ts) {
    const d = new Date(Number(ts));
    if (!Number.isFinite(d.getTime())) return '';
    return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`;
  }

  function hideTooltip() {
    const tip = document.getElementById('chart-tooltip');
    if (tip) tip.classList.add('hidden');
  }

  function showTooltip(canvas, pt) {
    const tip = document.getElementById('chart-tooltip');
    if (!tip || !canvas) return;
    const panel = canvas.parentElement;
    const panelRect = panel ? panel.getBoundingClientRect() : null;
    const canvasRect = canvas.getBoundingClientRect();
    const offsetX = panelRect ? canvasRect.left - panelRect.left : 0;
    const offsetY = panelRect ? canvasRect.top - panelRect.top : 0;
    const x = Math.max(96, Math.min((panelRect ? panelRect.width : canvasRect.width) - 96, offsetX + pt.x));
    const y = Math.max(46, offsetY + pt.y);
    const datePart = shortDate(pt.item.finishedAt);
    const title = pt.item.examTitle ? String(pt.item.examTitle).slice(0, 26) : 'Bài thi';
    tip.textContent = `${title}: ${pt.score.toFixed(1)}/10${datePart ? ' · ' + datePart : ''}`;
    tip.style.left = `${x}px`;
    tip.style.top = `${y}px`;
    tip.classList.remove('hidden');
  }

  function bindTooltip(canvas) {
    if (!canvas || tooltipBound) return;
    tooltipBound = true;
    const pick = event => {
      if (!lastPoints.length) return;
      const rect = canvas.getBoundingClientRect();
      const clientX = event.touches ? event.touches[0].clientX : event.clientX;
      const mx = clientX - rect.left;
      let nearest = null;
      let best = Infinity;
      lastPoints.forEach(pt => {
        const d = Math.abs(pt.x - mx);
        if (d < best) { best = d; nearest = pt; }
      });
      if (nearest && best < 42) showTooltip(canvas, nearest);
      else hideTooltip();
    };
    canvas.addEventListener('pointermove', pick, { passive: true });
    canvas.addEventListener('pointerdown', pick, { passive: true });
    canvas.addEventListener('pointerleave', hideTooltip, { passive: true });
  }

  function paintProgress(canvas, items) {
    const values = items.slice(-10);
    if (values.length) {
      const avg = (values.reduce((s, it) => s + (Number(it.score10) || 0), 0) / values.length).toFixed(1);
      canvas.setAttribute('aria-label', `Biểu đồ điểm ${values.length} bài gần nhất, trung bình ${avg} trên 10`);
    } else {
      canvas.setAttribute('aria-label', 'Chưa có dữ liệu biểu đồ tiến độ');
    }

    const state = setup(canvas);
    if (!state) return;
    const { ctx, w, h } = state;
    ctx.clearRect(0, 0, w, h);
    lastPoints = [];
    hideTooltip();

    if (!values.length) return;

    const pad = { left: 28, right: 14, top: 14, bottom: 28 };
    const innerW = Math.max(1, w - pad.left - pad.right);
    const innerH = Math.max(1, h - pad.top - pad.bottom);
    const primary = themeColor('--primary', '#4A57E8');
    const muted = themeColor('--muted', '#5A6376');
    const lineColor = themeColor('--line', 'rgba(25,29,46,.11)');
    const surface = themeColor('--surface', '#FFFFFF');

    ctx.font = '11px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillStyle = muted;
    [0, 5, 10].forEach(value => {
      const y = pad.top + innerH - (value / 10) * innerH;
      ctx.strokeStyle = lineColor;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(pad.left, y);
      ctx.lineTo(w - pad.right, y);
      ctx.stroke();
      ctx.fillText(String(value), pad.left - 7, y + 4);
    });

    const points = values.map((item, index) => {
      const x = values.length > 1 ? pad.left + (index * innerW) / (values.length - 1) : pad.left + innerW / 2;
      const score = Math.max(0, Math.min(10, Number(item.score10) || 0));
      const y = pad.top + innerH - (score / 10) * innerH;
      return { x, y, score, item };
    });
    lastPoints = points;

    // Area fill under curve
    if (points.length > 1) {
      const grad = ctx.createLinearGradient(0, pad.top, 0, pad.top + innerH);
      grad.addColorStop(0, primary + '38');
      grad.addColorStop(1, primary + '00');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(points[0].x, pad.top + innerH);
      points.forEach(pt => ctx.lineTo(pt.x, pt.y));
      ctx.lineTo(points[points.length - 1].x, pad.top + innerH);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = primary;
      ctx.lineWidth = 2.5;
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      ctx.beginPath();
      points.forEach((pt, idx) => (idx ? ctx.lineTo(pt.x, pt.y) : ctx.moveTo(pt.x, pt.y)));
      ctx.stroke();
    }

    // X-axis date labels (avoid crowding on narrow widths)
    ctx.textAlign = 'center';
    ctx.fillStyle = muted;
    ctx.font = '11px system-ui, -apple-system, sans-serif';
    const step = points.length > 6 && w < 420 ? 2 : 1;
    points.forEach((pt, idx) => {
      if (idx % step !== 0 && idx !== points.length - 1) return;
      const lbl = shortDate(pt.item.finishedAt);
      if (lbl) ctx.fillText(lbl, pt.x, h - 8);
    });

    // Data dots
    points.forEach(pt => {
      ctx.fillStyle = surface;
      ctx.strokeStyle = primary;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    });

    bindTooltip(canvas);
  }

  function paintScore(canvas, percent) {
    const normalized = Math.max(0, Math.min(100, Number(percent) || 0));
    canvas.setAttribute('aria-label', `Tỷ lệ trả lời đúng ${Math.round(normalized)}%`);

    const state = setup(canvas);
    if (!state) return;
    const { ctx, w, h } = state;
    const cx = w / 2;
    const cy = h / 2;
    const radius = Math.min(w, h) * 0.4;

    ctx.clearRect(0, 0, w, h);
    ctx.lineWidth = Math.max(12, radius * 0.19);
    ctx.lineCap = 'round';
    ctx.strokeStyle = themeColor('--surface-2', '#EFF2F9');
    ctx.beginPath();
    ctx.arc(cx, cy, radius, -Math.PI / 2, Math.PI * 1.5);
    ctx.stroke();

    if (normalized > 0) {
      ctx.strokeStyle = normalized >= 80
        ? themeColor('--green', '#0B6B51')
        : normalized >= 50
          ? themeColor('--primary', '#4A57E8')
          : themeColor('--flag-dot', '#B87500');
      ctx.beginPath();
      ctx.arc(cx, cy, radius, -Math.PI / 2, -Math.PI / 2 + (Math.PI * 2 * normalized) / 100);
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
      try { job(); } catch (_) { /* keep UI intact */ }
    });
  }

  function schedule() {
    if (scheduled) return;
    scheduled = true;
    if (typeof global.requestAnimationFrame === 'function') global.requestAnimationFrame(flush);
    else setTimeout(flush, 16);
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
