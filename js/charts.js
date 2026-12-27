/* Responsive canvas charts.
   Draws at device-pixel ratio, supports area fill, date labels, hover/tap/keyboard tooltip,
   screen-reader summary list, gradient glowing score ring with draw-in animation,
   and redraws on resize / theme change / visibility. */
(function (global) {
  'use strict';

  const jobs = new Map();
  const observers = new Map();
  let scheduled = false;
  let lastPoints = [];
  let lastValues = [];
  let activeIndex = -1;
  let tooltipBound = false;
  let scoreAnimFrame = 0;

  function themeColor(name, fallback) {
    const value = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
    return value || fallback;
  }

  function isReducedMotion() {
    try {
      return Boolean(global.matchMedia && global.matchMedia('(prefers-reduced-motion: reduce)').matches);
    } catch (_) {
      return false;
    }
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

  function shortTime(ts) {
    const d = new Date(Number(ts));
    if (!Number.isFinite(d.getTime())) return '';
    return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  }

  function hideTooltip() {
    const tip = document.getElementById('chart-tooltip');
    if (tip) {
      tip.classList.add('hidden');
      tip.classList.remove('is-below');
    }
  }

  function ensureSrNodes(canvas) {
    const panel = canvas ? canvas.parentElement : null;
    if (!panel) return { list: null, live: null };
    let list = document.getElementById('chart-sr-list');
    if (!list) {
      list = document.createElement('ul');
      list.id = 'chart-sr-list';
      list.className = 'sr-only';
      list.setAttribute('aria-label', 'Danh sách điểm các bài gần nhất');
      panel.appendChild(list);
    }
    let live = document.getElementById('chart-sr-live');
    if (!live) {
      live = document.createElement('div');
      live.id = 'chart-sr-live';
      live.className = 'sr-only';
      live.setAttribute('aria-live', 'polite');
      live.setAttribute('aria-atomic', 'true');
      panel.appendChild(live);
    }
    return { list, live };
  }

  function truncateTitle(str, max) {
    const clean = String(str || '').trim();
    if (clean.length <= max) return clean;
    const cut = clean.slice(0, max);
    const spaceIdx = cut.lastIndexOf(' ');
    const base = spaceIdx > max * 0.5 ? cut.slice(0, spaceIdx) : cut;
    return base.replace(/[,;:\-–—\s]+$/, '') + '…';
  }

  function formatPointLabel(pt, index, total) {
    const datePart = shortDate(pt.item.finishedAt);
    const timePart = shortTime(pt.item.finishedAt);
    const stamp = datePart && timePart ? `${datePart} ${timePart}` : datePart;
    const title = pt.item.examTitle ? truncateTitle(pt.item.examTitle, 24) : 'Bài thi';
    const prefix = Number.isInteger(index) && Number.isInteger(total) ? `Bài ${index + 1}/${total}: ` : '';
    return `${prefix}${title}: ${pt.score.toFixed(1)}/10${stamp ? ' · ' + stamp : ''}`;
  }

  function syncSrSummary(canvas, values) {
    const { list, live } = ensureSrNodes(canvas);
    if (!list) return;
    while (list.firstChild) list.removeChild(list.firstChild);
    values.forEach((item, idx) => {
      const li = document.createElement('li');
      const score = Math.max(0, Math.min(10, Number(item.score10) || 0));
      const datePart = shortDate(item.finishedAt);
      const title = item.examTitle ? String(item.examTitle) : 'Bài thi';
      li.textContent = `Bài ${idx + 1}: ${title} — ${score.toFixed(1)}/10${datePart ? ' ngày ' + datePart : ''}`;
      list.appendChild(li);
    });
    if (!values.length && live) live.textContent = '';
  }

  function showTooltip(canvas, pt, announce) {
    const tip = document.getElementById('chart-tooltip');
    if (!tip || !canvas || !pt) return;
    const panel = canvas.parentElement;
    const panelRect = panel ? panel.getBoundingClientRect() : null;
    const canvasRect = canvas.getBoundingClientRect();
    const offsetX = panelRect ? canvasRect.left - panelRect.left : 0;
    const offsetY = panelRect ? canvasRect.top - panelRect.top : 0;
    const panelW = panelRect ? panelRect.width : canvasRect.width;
    const panelH = panelRect ? panelRect.height : canvasRect.height;

    const label = formatPointLabel(pt);
    tip.textContent = label;
    tip.classList.remove('hidden', 'is-below');

    const tipW = tip.offsetWidth || 180;
    const tipH = tip.offsetHeight || 38;
    const edgePad = 8;
    const rawX = offsetX + pt.x;
    const halfW = tipW / 2;
    const x = tipW + edgePad * 2 >= panelW
      ? panelW / 2
      : Math.max(halfW + edgePad, Math.min(panelW - halfW - edgePad, rawX));

    const anchorY = offsetY + pt.y;
    const placeBelow = anchorY - tipH - 16 < edgePad;
    if (placeBelow) {
      tip.classList.add('is-below');
      tip.style.top = `${Math.min(panelH - tipH - 14, Math.max(edgePad, anchorY))}px`;
    } else {
      tip.style.top = `${Math.max(tipH + 14, Math.min(panelH - edgePad, anchorY))}px`;
    }
    tip.style.left = `${x}px`;

    if (announce) {
      const { live } = ensureSrNodes(canvas);
      const idx = lastPoints.indexOf(pt);
      if (live) live.textContent = formatPointLabel(pt, idx >= 0 ? idx : null, lastPoints.length);
    }
  }

  function redrawActiveProgress(canvas, announce) {
    drawProgressFrame(canvas, lastValues, activeIndex);
    if (activeIndex >= 0 && lastPoints[activeIndex]) {
      showTooltip(canvas, lastPoints[activeIndex], announce);
    } else {
      hideTooltip();
    }
  }

  function bindTooltip(canvas) {
    if (!canvas || tooltipBound) return;
    tooltipBound = true;
    const pick = event => {
      if (!lastPoints.length) return;
      const rect = canvas.getBoundingClientRect();
      const clientX = event.touches ? event.touches[0].clientX : event.clientX;
      const mx = clientX - rect.left;
      if (mx < 12 || mx > rect.width - 2) {
        activeIndex = -1;
        redrawActiveProgress(canvas, false);
        return;
      }
      let nearestIdx = 0;
      let best = Infinity;
      lastPoints.forEach((pt, idx) => {
        const d = Math.abs(pt.x - mx);
        if (d < best) { best = d; nearestIdx = idx; }
      });
      if (nearestIdx !== activeIndex) {
        activeIndex = nearestIdx;
        redrawActiveProgress(canvas, false);
      } else if (activeIndex >= 0) {
        showTooltip(canvas, lastPoints[activeIndex], false);
      }
    };
    canvas.addEventListener('pointermove', pick, { passive: true });
    canvas.addEventListener('pointerdown', pick, { passive: true });
    canvas.addEventListener('pointerleave', () => {
      if (document.activeElement !== canvas) {
        activeIndex = -1;
        redrawActiveProgress(canvas, false);
      }
    }, { passive: true });
    canvas.addEventListener('focus', () => {
      if (!lastPoints.length) return;
      activeIndex = activeIndex >= 0 && activeIndex < lastPoints.length ? activeIndex : lastPoints.length - 1;
      redrawActiveProgress(canvas, true);
    });
    canvas.addEventListener('blur', () => {
      activeIndex = -1;
      redrawActiveProgress(canvas, false);
    });
    canvas.addEventListener('keydown', event => {
      if (!lastPoints.length) return;
      const len = lastPoints.length;
      if (event.key === 'ArrowRight') {
        event.preventDefault();
        activeIndex = activeIndex < 0 ? 0 : (activeIndex + 1) % len;
        redrawActiveProgress(canvas, true);
      } else if (event.key === 'ArrowLeft') {
        event.preventDefault();
        activeIndex = activeIndex < 0 ? len - 1 : (activeIndex - 1 + len) % len;
        redrawActiveProgress(canvas, true);
      } else if (event.key === 'Home') {
        event.preventDefault();
        activeIndex = 0;
        redrawActiveProgress(canvas, true);
      } else if (event.key === 'End') {
        event.preventDefault();
        activeIndex = len - 1;
        redrawActiveProgress(canvas, true);
      } else if (event.key === 'Escape') {
        activeIndex = -1;
        redrawActiveProgress(canvas, false);
      }
    });
  }

  function drawProgressFrame(canvas, values, highlightIdx) {
    const state = setup(canvas);
    if (!state) return;
    const { ctx, w, h } = state;
    ctx.clearRect(0, 0, w, h);
    lastPoints = [];

    if (!values.length) {
      hideTooltip();
      return;
    }

    const pad = { left: 34, right: 20, top: 14, bottom: 28 };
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

    if (points.length > 1) {
      const areaGrad = ctx.createLinearGradient(0, pad.top, 0, pad.top + innerH);
      areaGrad.addColorStop(0, primary + '42');
      areaGrad.addColorStop(0.65, '#7C5CFF18');
      areaGrad.addColorStop(1, primary + '00');
      ctx.fillStyle = areaGrad;
      ctx.beginPath();
      ctx.moveTo(points[0].x, pad.top + innerH);
      points.forEach(pt => ctx.lineTo(pt.x, pt.y));
      ctx.lineTo(points[points.length - 1].x, pad.top + innerH);
      ctx.closePath();
      ctx.fill();

      const strokeGrad = ctx.createLinearGradient(pad.left, 0, w - pad.right, 0);
      strokeGrad.addColorStop(0, primary);
      strokeGrad.addColorStop(0.55, '#7C5CFF');
      strokeGrad.addColorStop(1, '#14B8A6');
      ctx.strokeStyle = strokeGrad;
      ctx.lineWidth = 2.75;
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      ctx.beginPath();
      points.forEach((pt, idx) => (idx ? ctx.lineTo(pt.x, pt.y) : ctx.moveTo(pt.x, pt.y)));
      ctx.stroke();
    }

    ctx.textAlign = 'center';
    ctx.fillStyle = muted;
    ctx.font = '11px system-ui, -apple-system, sans-serif';
    const dates = points.map(pt => shortDate(pt.item.finishedAt));
    const uniqueDates = new Set(dates.filter(Boolean));
    const times = points.map(pt => shortTime(pt.item.finishedAt));
    const uniqueTimes = new Set(times.filter(Boolean));
    const sameDayMulti = uniqueDates.size === 1 && points.length > 1;
    const step = points.length > 6 && w < 420 ? 2 : 1;
    points.forEach((pt, idx) => {
      if (idx % step !== 0 && idx !== points.length - 1) return;
      let lbl = '';
      if (sameDayMulti) {
        lbl = uniqueTimes.size > 1 ? times[idx] : `#${idx + 1}`;
      } else {
        lbl = dates[idx];
      }
      if (lbl) ctx.fillText(lbl, pt.x, h - 8);
    });
    if (sameDayMulti) {
      const onlyDate = Array.from(uniqueDates)[0];
      if (onlyDate) {
        ctx.textAlign = 'right';
        ctx.fillStyle = muted;
        ctx.font = '10px system-ui, -apple-system, sans-serif';
        ctx.fillText(onlyDate, w - pad.right, pad.top - 2);
        ctx.textAlign = 'center';
      }
    }

    points.forEach((pt, idx) => {
      const isHighlighted = idx === highlightIdx;
      if (isHighlighted) {
        ctx.fillStyle = primary + '30';
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, 10, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = surface;
      ctx.strokeStyle = primary;
      ctx.lineWidth = isHighlighted ? 3 : 2.5;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, isHighlighted ? 5.5 : 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    });
  }

  function paintProgress(canvas, items) {
    const values = items.slice(-10);
    lastValues = values;
    if (activeIndex >= values.length) activeIndex = -1;

    if (values.length) {
      const avg = (values.reduce((s, it) => s + (Number(it.score10) || 0), 0) / values.length).toFixed(1);
      canvas.tabIndex = 0;
      canvas.setAttribute('aria-label', `Biểu đồ điểm ${values.length} bài gần nhất, trung bình ${avg} trên 10. Dùng phím mũi tên trái hoặc phải để xem từng bài.`);
    } else {
      canvas.tabIndex = -1;
      activeIndex = -1;
      canvas.setAttribute('aria-label', 'Chưa có dữ liệu biểu đồ tiến độ');
    }

    syncSrSummary(canvas, values);
    drawProgressFrame(canvas, values, activeIndex);
    if (activeIndex >= 0 && lastPoints[activeIndex]) {
      showTooltip(canvas, lastPoints[activeIndex], false);
    } else {
      hideTooltip();
    }
    bindTooltip(canvas);
  }

  function drawScoreFrame(canvas, targetPercent, progress) {
    const state = setup(canvas);
    if (!state) return;
    const { ctx, w, h } = state;
    const cx = w / 2;
    const cy = h / 2;
    const radius = Math.min(w, h) * 0.4;
    const pct = Math.max(0, Math.min(100, targetPercent * progress));

    ctx.clearRect(0, 0, w, h);
    ctx.lineWidth = Math.max(12, radius * 0.19);
    ctx.lineCap = 'round';
    ctx.strokeStyle = themeColor('--ring-track', themeColor('--track-bg', '#C7D0E6'));
    ctx.beginPath();
    ctx.arc(cx, cy, radius, -Math.PI / 2, Math.PI * 1.5);
    ctx.stroke();

    if (pct > 0) {
      const grad = ctx.createLinearGradient(0, 0, w, h);
      if (targetPercent >= 80) {
        grad.addColorStop(0, '#0E9F6E');
        grad.addColorStop(0.55, '#14B8A6');
        grad.addColorStop(1, '#38BDF8');
        ctx.shadowColor = 'rgba(20, 184, 166, 0.35)';
      } else if (targetPercent >= 50) {
        grad.addColorStop(0, '#4A57E8');
        grad.addColorStop(0.55, '#7C5CFF');
        grad.addColorStop(1, '#14B8A6');
        ctx.shadowColor = 'rgba(74, 87, 232, 0.35)';
      } else {
        grad.addColorStop(0, '#E59D2E');
        grad.addColorStop(1, '#D43B5C');
        ctx.shadowColor = 'rgba(212, 59, 92, 0.28)';
      }
      ctx.shadowBlur = 10;
      ctx.strokeStyle = grad;
      ctx.beginPath();
      ctx.arc(cx, cy, radius, -Math.PI / 2, -Math.PI / 2 + (Math.PI * 2 * pct) / 100);
      ctx.stroke();
      ctx.shadowBlur = 0;
    }
  }

  function paintScore(canvas, percent, animate) {
    const normalized = Math.max(0, Math.min(100, Number(percent) || 0));
    canvas.setAttribute('aria-label', `Tỷ lệ trả lời đúng ${Math.round(normalized)}%`);

    if (!animate || isReducedMotion() || normalized <= 0) {
      cancelAnimationFrame(scoreAnimFrame);
      drawScoreFrame(canvas, normalized, 1);
      return;
    }

    cancelAnimationFrame(scoreAnimFrame);
    let start = null;
    const duration = 760;
    const step = now => {
      if (!canvas.isConnected) return;
      if (start === null) start = now;
      const t = Math.max(0, Math.min(1, (now - start) / duration));
      const eased = Math.max(0, Math.min(1, 1 - Math.pow(1 - t, 3)));
      drawScoreFrame(canvas, normalized, eased);
      if (t < 1) scoreAnimFrame = requestAnimationFrame(step);
    };
    scoreAnimFrame = requestAnimationFrame(step);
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
    let animatedOnce = false;
    mount(canvas, () => {
      paintScore(canvas, percent, !animatedOnce);
      animatedOnce = true;
    });
  }

  function redraw() {
    schedule();
  }

  global.ExamCharts = { progress, score, redraw };

  global.addEventListener('resize', schedule, { passive: true });
  global.addEventListener('orientationchange', schedule, { passive: true });
})(window);
