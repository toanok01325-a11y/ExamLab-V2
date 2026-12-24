(function () {
  'use strict';
  const reducedQuery = matchMedia('(prefers-reduced-motion: reduce)');
  const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));

  // Minimal ripple feedback on primary interactive controls
  document.addEventListener('pointerdown', event => {
    const target = event.target.closest('.button,.icon-button,.nav-action');
    if (!target || reducedQuery.matches || target.disabled) return;
    const bounds = target.getBoundingClientRect();
    const ripple = document.createElement('i');
    ripple.className = 'ripple';
    const diameter = Math.max(bounds.width, bounds.height) * 1.5;
    ripple.style.width = ripple.style.height = `${diameter}px`;
    ripple.style.left = `${event.clientX - bounds.left}px`;
    ripple.style.top = `${event.clientY - bounds.top}px`;
    target.append(ripple);
    ripple.addEventListener('animationend', () => ripple.remove(), { once: true });
    setTimeout(() => ripple.remove(), 650);
  }, { passive: true });

  // Staggered fade-up (40ms step) for newly rendered cards
  const reveal = root => {
    if (!root || !root.querySelectorAll) return;
    root.querySelectorAll('.exam-card:not(.skeleton-card),.review-card').forEach((el, index) => {
      el.classList.add('reveal');
      el.style.setProperty('--reveal-delay', `${Math.min(index * 40, 480)}ms`);
    });
  };
  new MutationObserver(records => records.forEach(record => {
    record.addedNodes.forEach(node => {
      if (node.nodeType !== 1) return;
      if (node.matches('.exam-card,.review-card')) reveal(node.parentElement);
      else reveal(node);
    });
  })).observe(document.body, { childList: true, subtree: true });
  reveal(document);

  // Subtle horizontal swipe drag feedback on question card
  const question = document.getElementById('question-card');
  if (question) {
    let startX = 0;
    let startY = 0;
    let dragging = false;
    question.addEventListener('touchstart', event => {
      if (event.touches.length !== 1 || event.target.closest('.answer-option')) return;
      startX = event.touches[0].clientX;
      startY = event.touches[0].clientY;
      dragging = true;
    }, { passive: true });
    question.addEventListener('touchmove', event => {
      if (!dragging || !event.touches.length || reducedQuery.matches) return;
      const dx = event.touches[0].clientX - startX;
      const dy = event.touches[0].clientY - startY;
      if (Math.abs(dx) > Math.abs(dy) * 1.25) {
        question.style.transform = `translateX(${clamp(dx * 0.25, -24, 24)}px)`;
      }
    }, { passive: true });
    const finish = () => { dragging = false; question.style.transform = ''; };
    question.addEventListener('touchend', finish, { passive: true });
    question.addEventListener('touchcancel', finish, { passive: true });
  }

  // Smooth theme cross-fade via View Transitions when supported
  const themeButton = document.getElementById('theme-toggle');
  if (themeButton && document.startViewTransition && !reducedQuery.matches) {
    let replaying = false;
    themeButton.addEventListener('click', event => {
      if (replaying) { replaying = false; return; }
      event.preventDefault();
      event.stopImmediatePropagation();
      const transition = document.startViewTransition(() => {
        replaying = true;
        themeButton.dispatchEvent(new MouseEvent('click', { bubbles: true }));
      });
      transition.ready.catch(() => {});
    }, true);
  }

  // Results high-score celebration (lazy bokeh video + confetti + count-up)
  const resultPage = document.getElementById('results-page');
  const celebrationVideo = document.getElementById('celebration-video');
  const scorePanel = celebrationVideo ? celebrationVideo.closest('.score-panel') : null;
  const saveData = Boolean(navigator.connection && navigator.connection.saveData);
  const videoAllowed = () => !reducedQuery.matches && !saveData;
  let celebrationEnabled = false;
  let confettiRunning = false;
  let lastCelebratedKey = '';
  let countUpFrame = 0;

  function safePlay(video) {
    if (!video || !videoAllowed() || document.hidden || !celebrationEnabled || !resultPage?.classList.contains('active')) return;
    const p = video.play();
    if (p && typeof p.catch === 'function') p.catch(() => {});
  }

  function safePause(video) {
    if (!video) return;
    try { video.pause(); } catch (_) {}
  }

  function stopCelebrationVideo() {
    celebrationEnabled = false;
    if (scorePanel) scorePanel.classList.remove('is-celebrating');
    if (celebrationVideo) {
      safePause(celebrationVideo);
      celebrationVideo.classList.remove('is-ready');
    }
  }

  if (celebrationVideo) {
    const markReady = () => {
      if (videoAllowed()) celebrationVideo.classList.add('is-ready');
    };
    celebrationVideo.addEventListener('canplay', markReady);
    celebrationVideo.addEventListener('loadeddata', markReady);
    celebrationVideo.addEventListener('error', () => {
      celebrationVideo.classList.add('media-disabled');
    });
    if (!videoAllowed()) celebrationVideo.classList.add('media-disabled');
  }

  function countUpScore(targetScore) {
    cancelAnimationFrame(countUpFrame);
    const valEl = document.querySelector('#score-center b');
    if (!valEl || reducedQuery.matches || !Number.isFinite(targetScore) || targetScore <= 0) return;
    const finalText = valEl.textContent;
    const decimals = (finalText.split('.')[1] || '').length;
    const start = performance.now();
    const duration = 640;
    function step(now) {
      if (!resultPage?.classList.contains('active')) { valEl.textContent = finalText; return; }
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      valEl.textContent = (targetScore * eased).toFixed(decimals);
      if (t < 1) countUpFrame = requestAnimationFrame(step);
      else valEl.textContent = finalText;
    }
    countUpFrame = requestAnimationFrame(step);
  }

  function celebrate(scoreOverride) {
    if (!resultPage?.classList.contains('active')) { stopCelebrationVideo(); return; }
    const score = Number.isFinite(scoreOverride)
      ? scoreOverride
      : parseFloat(document.getElementById('score-center')?.textContent || '0');
    if (!Number.isFinite(score) || score < 8) { stopCelebrationVideo(); return; }

    if (scorePanel) scorePanel.classList.add('is-celebrating');
    celebrationEnabled = true;
    if (celebrationVideo && videoAllowed()) {
      const dataSrc = celebrationVideo.dataset.src;
      if (dataSrc && !celebrationVideo.getAttribute('src')) {
        celebrationVideo.src = dataSrc;
        celebrationVideo.load();
      }
      safePlay(celebrationVideo);
    }

    const key = `${document.getElementById('result-exam-title')?.textContent || ''}|${score}`;
    if (key === lastCelebratedKey || confettiRunning || reducedQuery.matches) return;
    lastCelebratedKey = key;
    countUpScore(score);
    confettiRunning = true;

    const canvas = document.createElement('canvas');
    canvas.className = 'confetti-layer';
    canvas.width = innerWidth * devicePixelRatio;
    canvas.height = innerHeight * devicePixelRatio;
    canvas.style.width = `${innerWidth}px`;
    canvas.style.height = `${innerHeight}px`;
    document.body.append(canvas);
    const ctx = canvas.getContext('2d');
    ctx.scale(devicePixelRatio, devicePixelRatio);
    const palette = ['#4A57E8', '#0B6B51', '#E5BB5E', '#D43B5C'];
    const bits = Array.from({ length: 84 }, () => ({
      x: Math.random() * innerWidth,
      y: -Math.random() * innerHeight * 0.5,
      vx: (Math.random() - 0.5) * 2.2,
      vy: 1.8 + Math.random() * 3.0,
      size: 3 + Math.random() * 4.5,
      color: palette[Math.floor(Math.random() * palette.length)]
    }));
    const start = performance.now();
    function frame(now) {
      ctx.clearRect(0, 0, innerWidth, innerHeight);
      bits.forEach(bit => {
        bit.x += bit.vx;
        bit.y += bit.vy;
        ctx.fillStyle = bit.color;
        ctx.fillRect(bit.x, bit.y, bit.size, bit.size * 1.4);
      });
      if (now - start < 2200) { requestAnimationFrame(frame); return; }
      canvas.remove();
      confettiRunning = false;
    }
    requestAnimationFrame(frame);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) safePause(celebrationVideo);
    else if (celebrationEnabled && resultPage?.classList.contains('active')) safePlay(celebrationVideo);
  });

  if (resultPage) {
    new MutationObserver(() => {
      if (!resultPage.classList.contains('active')) {
        lastCelebratedKey = '';
        stopCelebrationVideo();
      }
    }).observe(resultPage, { attributes: true, attributeFilter: ['class'] });
  }

  window.addEventListener('examlab:results', event => {
    const score = event && event.detail ? Number(event.detail.score10) : NaN;
    celebrate(score);
  });
})();
