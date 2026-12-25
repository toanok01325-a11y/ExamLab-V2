(function () {
  'use strict';
  const reducedQuery = matchMedia('(prefers-reduced-motion: reduce)');
  const finePointerQuery = matchMedia('(hover: hover) and (pointer: fine)');
  const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));

  const getElementTarget = event => (event && event.target && event.target.nodeType === 1 ? event.target : null);

  // ---------- 1. Desktop Spotlight & Subtle 3D Tilt (rAF throttled, off on touch) ----------
  let clearActiveCard = () => {};
  if (finePointerQuery.matches) {
    let pendingEvent = null;
    let tiltFrame = 0;
    let activeCard = null;

    const resetCard = card => {
      if (!card) return;
      card.style.removeProperty('--mouse-x');
      card.style.removeProperty('--mouse-y');
      card.style.removeProperty('transform');
    };

    clearActiveCard = () => {
      if (tiltFrame) {
        cancelAnimationFrame(tiltFrame);
        tiltFrame = 0;
      }
      pendingEvent = null;
      if (activeCard) {
        resetCard(activeCard);
        activeCard = null;
      }
    };

    const applyPointerEffect = () => {
      tiltFrame = 0;
      const event = pendingEvent;
      pendingEvent = null;
      if (!event || reducedQuery.matches) {
        clearActiveCard();
        return;
      }
      const target = getElementTarget(event);
      const card = target ? target.closest('.exam-card:not(.skeleton-card),.stat-card') : null;
      if (card !== activeCard) {
        if (activeCard) resetCard(activeCard);
        activeCard = card;
      }
      if (!card || !card.isConnected) {
        if (activeCard) clearActiveCard();
        return;
      }
      const rect = card.getBoundingClientRect();
      if (rect.width < 2 || rect.height < 2) return;
      const px = event.clientX - rect.left;
      const py = event.clientY - rect.top;
      card.style.setProperty('--mouse-x', `${Math.round(px)}px`);
      card.style.setProperty('--mouse-y', `${Math.round(py)}px`);
      const nx = px / rect.width - 0.5;
      const ny = py / rect.height - 0.5;
      const rx = clamp(-ny * 7, -3.5, 3.5);
      const ry = clamp(nx * 7, -3.5, 3.5);
      card.style.transform = `perspective(820px) rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg) translateY(-3px)`;
    };

    document.addEventListener('pointermove', event => {
      if (reducedQuery.matches) return;
      pendingEvent = event;
      if (!tiltFrame) tiltFrame = requestAnimationFrame(applyPointerEffect);
    }, { passive: true });

    document.addEventListener('pointerout', event => {
      const target = getElementTarget(event);
      const card = target ? target.closest('.exam-card,.stat-card') : null;
      if (card && !card.contains(event.relatedTarget)) {
        resetCard(card);
        if (activeCard === card) activeCard = null;
      }
    }, { passive: true });

    document.addEventListener('pointerleave', clearActiveCard, { passive: true });
    document.documentElement.addEventListener('pointerleave', clearActiveCard, { passive: true });
    window.addEventListener('blur', clearActiveCard);
    document.addEventListener('visibilitychange', () => { if (document.hidden) clearActiveCard(); });
    if (typeof reducedQuery.addEventListener === 'function') {
      reducedQuery.addEventListener('change', e => { if (e.matches) clearActiveCard(); });
    } else if (typeof reducedQuery.addListener === 'function') {
      reducedQuery.addListener(e => { if (e.matches) clearActiveCard(); });
    }
    window.addEventListener('examlab:dashboard', clearActiveCard);
    window.addEventListener('examlab:results', clearActiveCard);
  }

  // ---------- 2. Minimal Ripple Feedback ----------
  document.addEventListener('pointerdown', event => {
    const el = getElementTarget(event);
    const target = el ? el.closest('.button,.icon-button,.nav-action') : null;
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

  // ---------- 3. Sliding Pill Indicator for Segmented Controls & Tabs ----------
  function syncSlidingPill(container) {
    if (!container || container.getClientRects().length === 0) return;
    const active = container.querySelector('.active');
    if (!active) return;
    let pill = container.querySelector('.sliding-pill');
    if (!pill) {
      pill = document.createElement('span');
      pill.className = 'sliding-pill';
      pill.setAttribute('aria-hidden', 'true');
      container.prepend(pill);
    }
    const cRect = container.getBoundingClientRect();
    const aRect = active.getBoundingClientRect();
    const tx = aRect.left - cRect.left;
    const ty = aRect.top - cRect.top;
    pill.style.width = `${Math.max(0, aRect.width)}px`;
    pill.style.height = `${Math.max(0, aRect.height)}px`;
    pill.style.transform = `translate3d(${tx}px, ${ty}px, 0)`;
    container.classList.add('has-sliding-pill');
  }

  function syncAllPills() {
    document.querySelectorAll('.tab-list, .sheet-filter.segmented, .wrong-mode-switch').forEach(syncSlidingPill);
  }

  const pillObserver = new MutationObserver(() => requestAnimationFrame(syncAllPills));
  document.querySelectorAll('.tab-list, .sheet-filter.segmented, .wrong-mode-switch').forEach(container => {
    pillObserver.observe(container, { attributes: true, subtree: true, attributeFilter: ['class'] });
  });
  window.addEventListener('resize', () => requestAnimationFrame(syncAllPills), { passive: true });
  document.addEventListener('click', event => {
    const el = getElementTarget(event);
    if (el && el.closest('.tab-list, .sheet-filter.segmented, .wrong-mode-switch, #open-question-list, #open-import, #open-wrong-book')) {
      setTimeout(syncAllPills, 40);
    }
  }, { passive: true });

  // ---------- 4. Staggered fade-up (40ms) for newly added cards ----------
  const reveal = root => {
    if (!root || !root.querySelectorAll) return;
    root.querySelectorAll('.exam-card:not(.skeleton-card),.review-card').forEach((el, index) => {
      el.classList.add('reveal');
      el.style.setProperty('--reveal-delay', `${Math.min(index * 40, 440)}ms`);
    });
  };
  new MutationObserver(records => {
    let cardsMutated = false;
    records.forEach(record => {
      if (record.target && record.target.nodeType === 1 && record.target.matches && record.target.matches('.exam-grid,.stats-grid')) {
        cardsMutated = true;
      }
      record.addedNodes.forEach(node => {
        if (node.nodeType !== 1) return;
        if (node.matches('.exam-card,.review-card')) reveal(node.parentElement);
        else reveal(node);
      });
    });
    if (cardsMutated) clearActiveCard();
  }).observe(document.body, { childList: true, subtree: true });
  reveal(document);

  // ---------- 5. Hero Count-Up Helper ----------
  function animateNumber(el, target, suffix = '') {
    if (!el || !Number.isFinite(target) || reducedQuery.matches) return;
    const safeTarget = Math.max(0, Math.round(target));
    let start = null;
    const duration = 680;
    const step = now => {
      if (start === null) start = now;
      const t = Math.max(0, Math.min(1, (now - start) / duration));
      const eased = Math.max(0, Math.min(1, 1 - Math.pow(1 - t, 3)));
      const value = Math.max(0, Math.min(safeTarget, Math.round(safeTarget * eased)));
      el.textContent = `${value}${suffix}`;
      if (t < 1) requestAnimationFrame(step);
      else el.textContent = `${safeTarget}${suffix}`;
    };
    requestAnimationFrame(step);
  }

  window.addEventListener('examlab:dashboard', event => {
    const detail = event && event.detail ? event.detail : null;
    if (!detail || reducedQuery.matches) return;
    if (Number.isFinite(detail.totalQuestions) && detail.totalQuestions > 0) {
      animateNumber(document.getElementById('hero-total'), detail.totalQuestions);
    }
    if (Number.isFinite(detail.attempts) && detail.attempts > 0) {
      animateNumber(document.getElementById('hero-attempts'), detail.attempts);
    }
    if (Number.isFinite(detail.accuracy)) {
      animateNumber(document.getElementById('hero-ring-value'), detail.accuracy, '%');
    }
  });

  // ---------- 6. Subtle Horizontal Swipe Drag Feedback ----------
  const question = document.getElementById('question-card');
  if (question) {
    const getSwipeCfg = () => window.ExamSwipeConfig || { minDx: 56, ratio: 1.4, maxDt: 800 };
    let startX = 0;
    let startY = 0;
    let dragging = false;
    const finish = () => {
      dragging = false;
      question.style.transform = '';
      question.classList.remove('is-swiping');
    };
    question.addEventListener('touchstart', event => {
      const el = getElementTarget(event);
      if (event.touches.length !== 1 || !el || el.closest('button,.answer-option')) {
        finish();
        return;
      }
      startX = event.touches[0].clientX;
      startY = event.touches[0].clientY;
      dragging = true;
    }, { passive: true });
    question.addEventListener('touchmove', event => {
      if (!dragging || reducedQuery.matches) return;
      if (event.touches.length !== 1) { finish(); return; }
      const dx = event.touches[0].clientX - startX;
      const dy = event.touches[0].clientY - startY;
      if (Math.abs(dx) > 10 && Math.abs(dx) > Math.abs(dy) * getSwipeCfg().ratio) {
        question.classList.add('is-swiping');
        question.style.transform = `translateX(${clamp(dx * 0.25, -26, 26)}px)`;
        try {
          const sel = window.getSelection && window.getSelection();
          if (sel && sel.rangeCount > 0) sel.removeAllRanges();
        } catch (_) { /* ignore */ }
      } else {
        question.classList.remove('is-swiping');
        question.style.transform = '';
      }
    }, { passive: true });
    question.addEventListener('touchend', finish, { passive: true });
    question.addEventListener('touchcancel', finish, { passive: true });
  }

  // ---------- 7. Smooth Theme Cross-Fade ----------
  const themeButtons = document.querySelectorAll('#theme-toggle, #exam-theme-toggle');
  if (themeButtons.length && document.startViewTransition && !reducedQuery.matches) {
    themeButtons.forEach(themeButton => {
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
    });
  }

  // ---------- 8. Results Celebration (>= 70% / 7.0/10): Confetti + Stars + Count-Up ----------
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
    document.querySelectorAll('.confetti-layer').forEach(node => node.remove());
    confettiRunning = false;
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
    const start = null;
    const duration = 740;
    let firstFrame = start;
    function step(now) {
      if (!resultPage?.classList.contains('active')) { valEl.textContent = finalText; return; }
      if (firstFrame === null) firstFrame = now;
      const t = Math.max(0, Math.min(1, (now - firstFrame) / duration));
      const eased = Math.max(0, Math.min(1, 1 - Math.pow(1 - t, 3)));
      const val = Math.max(0, targetScore * eased);
      valEl.textContent = val.toFixed(decimals);
      if (t < 1) countUpFrame = requestAnimationFrame(step);
      else valEl.textContent = finalText;
    }
    countUpFrame = requestAnimationFrame(step);
  }

  function drawStar(ctx, x, y, r, rot, color) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.fillStyle = color;
    ctx.beginPath();
    for (let i = 0; i < 4; i += 1) {
      const a = (i * Math.PI) / 2;
      ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      const b = a + Math.PI / 4;
      ctx.lineTo(Math.cos(b) * (r * 0.32), Math.sin(b) * (r * 0.32));
    }
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function celebrate(scoreOverride) {
    if (!resultPage?.classList.contains('active')) { stopCelebrationVideo(); return; }
    const score = Number.isFinite(scoreOverride)
      ? scoreOverride
      : parseFloat(document.getElementById('score-center')?.textContent || '0');
    if (!Number.isFinite(score)) { stopCelebrationVideo(); return; }

    countUpScore(score);

    // Bokeh video for >= 8.0, confetti + stars for >= 7.0 (70%+)
    if (score >= 8) {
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
    } else {
      stopCelebrationVideo();
    }

    if (score < 7) return;
    const key = `${document.getElementById('result-exam-title')?.textContent || ''}|${score}`;
    if (key === lastCelebratedKey || confettiRunning || reducedQuery.matches) return;
    lastCelebratedKey = key;
    confettiRunning = true;

    const dpr = Math.max(1, devicePixelRatio || 1);
    const canvas = document.createElement('canvas');
    canvas.className = 'confetti-layer';
    canvas.width = innerWidth * dpr;
    canvas.height = innerHeight * dpr;
    canvas.style.width = `${innerWidth}px`;
    canvas.style.height = `${innerHeight}px`;
    document.body.append(canvas);
    const ctx = canvas.getContext('2d');
    ctx.scale(dpr, dpr);

    const palette = ['#4A57E8', '#7C5CFF', '#14B8A6', '#F59E0B', '#EC4899'];
    const bits = Array.from({ length: 96 }, (_, i) => ({
      x: Math.random() * innerWidth,
      y: -Math.random() * innerHeight * 0.45,
      vx: (Math.random() - 0.5) * 2.6,
      vy: 2.0 + Math.random() * 3.4,
      rot: Math.random() * Math.PI,
      vr: (Math.random() - 0.5) * 0.14,
      size: 3.5 + Math.random() * 5,
      isStar: i % 4 === 0,
      color: palette[Math.floor(Math.random() * palette.length)]
    }));

    const start = performance.now();
    const duration = 3000;
    function frame(now) {
      if (!canvas.isConnected) return;
      const elapsed = now - start;
      const alpha = elapsed > 2300 ? Math.max(0, 1 - (elapsed - 2300) / 700) : 1;
      ctx.clearRect(0, 0, innerWidth, innerHeight);
      ctx.globalAlpha = alpha;
      bits.forEach(bit => {
        bit.x += bit.vx;
        bit.y += bit.vy;
        bit.rot += bit.vr;
        if (bit.isStar) {
          drawStar(ctx, bit.x, bit.y, bit.size * 1.35, bit.rot, bit.color);
        } else {
          ctx.save();
          ctx.translate(bit.x, bit.y);
          ctx.rotate(bit.rot);
          ctx.fillStyle = bit.color;
          ctx.fillRect(-bit.size / 2, -bit.size * 0.7, bit.size, bit.size * 1.4);
          ctx.restore();
        }
      });
      ctx.globalAlpha = 1;
      if (elapsed < duration) {
        requestAnimationFrame(frame);
        return;
      }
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
