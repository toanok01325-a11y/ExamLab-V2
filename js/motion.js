(function () {
  'use strict';
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
  const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));

  if (fine) {
    document.addEventListener('pointermove', event => {
      const card = event.target.closest('.exam-card,.stat-card,.answer-option');
      if (!card) return;
      const box = card.getBoundingClientRect();
      card.style.setProperty('--mx', `${event.clientX - box.left}px`);
      card.style.setProperty('--my', `${event.clientY - box.top}px`);
      if (!card.matches('.hero-art,.exam-card')) return;
      const x = (event.clientX - box.left) / box.width - .5;
      const y = (event.clientY - box.top) / box.height - .5;
      card.style.transform = `perspective(700px) rotateX(${clamp(-y * 7, -3.5, 3.5)}deg) rotateY(${clamp(x * 7, -3.5, 3.5)}deg) translateY(-2px)`;
    }, {passive:true});
    document.addEventListener('pointerout', event => {
      const card = event.target.closest('.exam-card,.stat-card,.answer-option,.hero-art');
      if (card && !card.contains(event.relatedTarget)) card.style.transform = '';
    }, {passive:true});
  }

  document.addEventListener('pointerdown', event => {
    const target = event.target.closest('.button,.icon-button,.nav-action,.answer-option');
    if (!target || reduced || target.disabled) return;
    const bounds = target.getBoundingClientRect();
    const ripple = document.createElement('i');
    ripple.className = 'ripple';
    const diameter = Math.max(bounds.width, bounds.height) * 1.7;
    ripple.style.width = ripple.style.height = `${diameter}px`;
    ripple.style.left = `${event.clientX - bounds.left}px`;
    ripple.style.top = `${event.clientY - bounds.top}px`;
    target.append(ripple);
    ripple.addEventListener('animationend', () => ripple.remove(), {once:true});
    setTimeout(() => ripple.remove(), 750);
  }, {passive:true});

  const reveal = root => {
    if (!root || !root.querySelectorAll) return;
    root.querySelectorAll('.exam-card,.review-item').forEach((el, index) => {
      el.classList.add('reveal');
      el.style.setProperty('--reveal-delay', `${Math.min(index * 38, 650)}ms`);
    });
  };
  new MutationObserver(records => records.forEach(record => {
    record.addedNodes.forEach(node => {
      if (node.nodeType !== 1) return;
      if (node.matches('.exam-card,.review-item')) reveal(node.parentElement);
      reveal(node);
    });
  })).observe(document.body, {childList:true,subtree:true});
  reveal(document);

  const question = document.getElementById('question-card');
  if (question) {
    let startX = 0, startY = 0, dragging = false;
    question.addEventListener('touchstart', event => {
      if (event.touches.length !== 1 || event.target.closest('.answer-option')) return;
      startX = event.touches[0].clientX; startY = event.touches[0].clientY; dragging = true;
    }, {passive:true});
    question.addEventListener('touchmove', event => {
      if (!dragging || !event.touches.length) return;
      const dx = event.touches[0].clientX - startX, dy = event.touches[0].clientY - startY;
      if (Math.abs(dx) > Math.abs(dy) * 1.25) question.style.transform = `translateX(${clamp(dx * .28,-30,30)}px)`;
    }, {passive:true});
    const finish = () => { dragging = false; question.style.transform = ''; };
    question.addEventListener('touchend', finish, {passive:true});
    question.addEventListener('touchcancel', finish, {passive:true});
  }
  const timer = document.getElementById('timer');
  if (timer) new MutationObserver(() => {
    const parts = timer.textContent.split(':').map(Number);
    timer.classList.toggle('urgent', parts.length === 2 && parts[0] < 2);
  }).observe(timer, {childList:true,characterData:true,subtree:true});

  const themeButton = document.getElementById('theme-toggle');
  if (themeButton && document.startViewTransition && !reduced) {
    let replaying = false;
    themeButton.addEventListener('click', event => {
      if (replaying) { replaying = false; return; }
      event.preventDefault(); event.stopImmediatePropagation();
      const rect = themeButton.getBoundingClientRect();
      const radius = Math.hypot(Math.max(rect.left, innerWidth - rect.left), Math.max(rect.top, innerHeight - rect.top));
      const transition = document.startViewTransition(() => {
        replaying = true;
        themeButton.dispatchEvent(new MouseEvent('click', {bubbles:true}));
      });
      transition.ready.then(() => document.documentElement.animate(
        {clipPath:[`circle(0px at ${rect.left + rect.width/2}px ${rect.top + rect.height/2}px)`,`circle(${radius}px at ${rect.left + rect.width/2}px ${rect.top + rect.height/2}px)`]},
        {duration:480,easing:'ease-in-out',pseudoElement:'::view-transition-new(root)'}
      )).catch(() => {});
    }, true);
  }

  const resultPage = document.getElementById('results-page');
  const heroVideo = document.getElementById('hero-video');
  const heroBox = heroVideo ? heroVideo.closest('.hero') : null;
  const celebrationVideo = document.getElementById('celebration-video');
  const scorePanel = celebrationVideo ? celebrationVideo.closest('.score-panel') : null;
  const reducedQuery = matchMedia('(prefers-reduced-motion: reduce)');
  const saveData = Boolean(navigator.connection && navigator.connection.saveData);
  const videoAllowed = () => !reducedQuery.matches && !saveData;
  const inView = new WeakMap();
  let celebrationEnabled = false;
  let confettiRunning = false;
  let lastCelebratedKey = '';
  let countUpFrame = 0;

  function safePlay(video) {
    if (!video || !videoAllowed() || document.hidden) return;
    if (video === heroVideo && !document.getElementById('dashboard')?.classList.contains('active')) return;
    if (video === celebrationVideo && (!celebrationEnabled || !resultPage?.classList.contains('active'))) return;
    if (inView.get(video) === false) return;
    const p = video.play();
    if (p && typeof p.catch === 'function') p.catch(() => {});
  }

  function safePause(video) {
    if (!video) return;
    try { video.pause(); } catch (_) {}
  }

  function disableVideo(video) {
    if (!video) return;
    safePause(video);
    video.classList.remove('is-ready');
    video.classList.add('media-disabled');
    video.removeAttribute('autoplay');
    if (video === heroVideo && heroBox) heroBox.classList.remove('has-video-ready');
  }

  function attachCanPlay(video, onReady) {
    if (!video) return;
    const markReady = () => {
      if (!videoAllowed()) return;
      video.classList.add('is-ready');
      if (onReady) onReady();
    };
    if (video.readyState >= 3) markReady();
    video.addEventListener('canplay', markReady, { once: false });
    video.addEventListener('loadeddata', markReady, { once: false });
    video.addEventListener('error', () => disableVideo(video));
  }

  function syncHeroVideo() {
    if (!heroVideo) return;
    if (!videoAllowed()) {
      disableVideo(heroVideo);
      return;
    }
    heroVideo.classList.remove('media-disabled');
    const dashActive = document.getElementById('dashboard')?.classList.contains('active');
    if (dashActive && !document.hidden && inView.get(heroVideo) !== false) safePlay(heroVideo);
    else safePause(heroVideo);
  }

  function ensureCelebrationSource() {
    if (!celebrationVideo || !videoAllowed()) return false;
    const dataSrc = celebrationVideo.dataset.src;
    if (dataSrc && !celebrationVideo.getAttribute('src')) {
      celebrationVideo.src = dataSrc;
      celebrationVideo.load();
    }
    celebrationVideo.classList.remove('media-disabled');
    return true;
  }

  function stopCelebrationVideo() {
    celebrationEnabled = false;
    if (scorePanel) scorePanel.classList.remove('is-celebrating');
    if (celebrationVideo) {
      safePause(celebrationVideo);
      celebrationVideo.classList.remove('is-ready');
    }
  }

  function countUpScore(targetScore) {
    cancelAnimationFrame(countUpFrame);
    const valEl = document.querySelector('#score-center b');
    if (!valEl || !videoAllowed() || !Number.isFinite(targetScore) || targetScore <= 0) return;
    const finalText = valEl.textContent;
    const decimals = (finalText.split('.')[1] || '').length;
    const start = performance.now();
    const duration = 680;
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
    const parsed = Number.isFinite(scoreOverride)
      ? scoreOverride
      : parseFloat(document.getElementById('score-center')?.textContent || '0');
    const score = Number.isFinite(parsed) ? parsed : 0;

    if (score < 8) {
      stopCelebrationVideo();
      return;
    }

    if (scorePanel) scorePanel.classList.add('is-celebrating');
    celebrationEnabled = true;
    if (ensureCelebrationSource()) {
      safePlay(celebrationVideo);
    } else if (celebrationVideo) {
      disableVideo(celebrationVideo);
    }

    const key = `${document.getElementById('result-exam-title')?.textContent || ''}|${score}`;
    if (key === lastCelebratedKey || confettiRunning || reducedQuery.matches) return;
    lastCelebratedKey = key;
    countUpScore(score);
    confettiRunning = true;
    const canvas = document.createElement('canvas'); canvas.className = 'confetti-layer';
    canvas.width = innerWidth * devicePixelRatio; canvas.height = innerHeight * devicePixelRatio;
    canvas.style.width = `${innerWidth}px`; canvas.style.height = `${innerHeight}px`; document.body.append(canvas);
    const ctx = canvas.getContext('2d'); ctx.scale(devicePixelRatio, devicePixelRatio);
    const palette = ['#4f5fe8', '#18a98c', '#edb548', '#ee7187'];
    const bits = Array.from({ length: 105 }, () => ({ x: Math.random() * innerWidth, y: -Math.random() * innerHeight * .6, vx: (Math.random() - .5) * 2.4, vy: 1.8 + Math.random() * 3.2, size: 3 + Math.random() * 5, color: palette[Math.floor(Math.random() * palette.length)] }));
    const start = performance.now();
    function frame(now) {
      ctx.clearRect(0, 0, innerWidth, innerHeight);
      bits.forEach(bit => { bit.x += bit.vx; bit.y += bit.vy; ctx.fillStyle = bit.color; ctx.fillRect(bit.x, bit.y, bit.size, bit.size * 1.45); });
      if (now - start < 2500) { requestAnimationFrame(frame); return; }
      canvas.remove();
      confettiRunning = false;
    }
    requestAnimationFrame(frame);
  }

  if (heroVideo) {
    attachCanPlay(heroVideo, () => { if (heroBox) heroBox.classList.add('has-video-ready'); });
    if (!videoAllowed()) {
      disableVideo(heroVideo);
      heroVideo.querySelectorAll('source').forEach(s => s.remove());
      heroVideo.removeAttribute('src');
      try { heroVideo.load(); } catch (_) {}
    } else {
      syncHeroVideo();
    }
  }
  if (celebrationVideo) {
    attachCanPlay(celebrationVideo);
    if (!videoAllowed()) disableVideo(celebrationVideo);
  }

  if (typeof IntersectionObserver === 'function') {
    const observer = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        const video = entry.target;
        inView.set(video, entry.isIntersecting);
        if (entry.isIntersecting) safePlay(video);
        else safePause(video);
      });
    }, { threshold: 0.05 });
    if (heroVideo) observer.observe(heroVideo);
    if (celebrationVideo) observer.observe(celebrationVideo);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      safePause(heroVideo);
      safePause(celebrationVideo);
    } else {
      syncHeroVideo();
      if (celebrationEnabled && resultPage?.classList.contains('active')) safePlay(celebrationVideo);
    }
  });

  if (typeof reducedQuery.addEventListener === 'function') {
    reducedQuery.addEventListener('change', () => {
      if (videoAllowed()) {
        syncHeroVideo();
        if (celebrationEnabled && resultPage?.classList.contains('active') && ensureCelebrationSource()) safePlay(celebrationVideo);
      } else {
        disableVideo(heroVideo);
        disableVideo(celebrationVideo);
      }
    });
  }

  const dashboardPage = document.getElementById('dashboard');
  if (dashboardPage) {
    new MutationObserver(syncHeroVideo).observe(dashboardPage, { attributes: true, attributeFilter: ['class'] });
  }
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

  // Existing app handlers remain the source of truth; this adds a native ripple reveal only.
  const cards = document.querySelectorAll('.exam-card');
  cards.forEach(card => card.addEventListener('click', () => card.classList.add('pressed'), {passive:true}));
})();
