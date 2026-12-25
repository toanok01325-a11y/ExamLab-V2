(function () {
  'use strict';

  const $ = id => document.getElementById(id);
  const letters = ['A', 'B', 'C', 'D'];
  const pageIds = ['dashboard', 'exam-page', 'results-page', 'history-page', 'wrong-book-page'];
  const dialogIds = ['setup-modal', 'import-modal', 'confirm-modal', 'action-modal', 'expired-modal', 'goal-modal', 'shortcuts-modal', 'feedback-modal', 'voucher-modal', 'question-sheet'];
  const FOCUSABLE_SELECTOR = [
    'button:not([disabled])',
    '[href]',
    'input:not([disabled]):not([type="hidden"])',
    'select:not([disabled])',
    'textarea:not([disabled])',
    '[tabindex]:not([tabindex="-1"])'
  ].join(',');

  // ---------- Editable UX Copy & Reward Constants ----------
  const DAILY_VOUCHER_MESSAGES = [
    '🧋 Voucher 01 ly trà sữa full topping — Đạt mục tiêu hôm nay rồi, thưởng lớn thôi!',
    '🍲 Voucher 01 chầu ăn vặt / đi lẩu sau thi — Chăm chỉ thế này không thưởng hơi phí!',
    '🌙 10 điểm nỗ lực hôm nay! Ngưng nhìn màn hình 5 phút uống miếng nước rồi nghỉ mắt nha.',
    '🛵 Voucher 01 lượt Toàn chở đi lượn phố xả stress sau đợt thi này.'
  ];

  const PRACTICE_CORRECT_MESSAGES = [
    '✓ Chuẩn luôn rồi nè!',
    '✓ Giỏi quá trời!',
    '✓ Câu này không làm khó được {who} đâu!',
    '✓ Nhớ bài siêu chắc luôn.'
  ];

  const PRACTICE_WRONG_MESSAGES = [
    '✕ Suýt trúng thôi, nhớ lại chỗ này nha:',
    '✕ Không sao đâu, sai ở đây để đi thi đúng!',
    '✕ Gặp câu hơi lắt léo rồi, xem nhanh giải thích nhé:'
  ];

  const BUG_BOUNTY_MOOD = '🐛 Báo lỗi đề / web';
  const BUG_BOUNTY_REWARD = {
    eyebrow: 'THÁM TỬ SĂN LỖI',
    title: '🏆 Chiến công thám tử săn bug!',
    text: 'Bắt quả tang lỗi của Toàn rồi — ghi sổ +1 phần thưởng nhỏ để Toàn đền công nha!',
    note: 'Cảm ơn thám tử rất nhiều! Toàn sẽ kiểm tra và sửa sớm nhất có thể.'
  };

  const RESULTS_COPY = {
    highTitle: 'Xuất sắc quá trời!',
    midTitle: 'Làm tốt lắm rồi đó!',
    lowTitle: 'Xong một lượt ôn bài rồi!',
    lowGrade: 'Mới khởi động thôi',
    lowComfort: 'Điểm luyện tập không nói lên gì đâu, xem lại mấy câu sai rồi nghỉ ngơi nha.'
  };

  const SWIPE_CONFIG = { minDx: 56, ratio: 1.4, maxDt: 800 };
  window.ExamSwipeConfig = SWIPE_CONFIG;

  let exams = [];
  let activeExam = null;
  let sourceExam = null;
  let session = null;
  let lastResult = null;
  let pendingExpiredDraft = null;
  let category = 'Tất cả';
  let questionFilter = 'all';
  let toastTimer = null;
  let searchTimer = null;
  let activeDialogId = null;
  let lastFocusedEl = null;
  let actionConfirmHandler = null;
  let actionCancelHandler = null;
  let lastQuotaToastAt = 0;
  let lastRenderedQuestionIndex = null;
  let lastAnsweredCount = 0;
  let lastDashboardAnimated = false;
  let pendingGoalTarget = 20;
  let pendingFeedbackMood = 'Nhắn nhủ';
  let pendingFeedbackImage = null;
  let feedbackImageGen = 0;
  let isCompressingFeedbackImage = false;
  let feedbackContextOverride = '';
  let pendingVoucherClaimText = '';
  let pendingDailyVoucher = false;
  let practiceTimerHidden = false;
  let lastCorrectFeedbackIdx = -1;
  let lastWrongFeedbackIdx = -1;
  let practiceFeedbackByKey = {};
  let wrongBookMode = 'list';
  let wrongBoxFilter = 'all';
  let wrongTopicFilter = 'all';
  let flashcardIndex = 0;
  let flashcardFlipped = false;

  function text(id, value) {
    const el = $(id);
    if (el) el.textContent = value;
  }

  function normalizeVi(value) {
    return String(value || '')
      .toLocaleLowerCase('vi')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/đ/g, 'd')
      .trim();
  }

  function notify(message, duration = 2600, action = null) {
    const el = $('toast');
    if (!el) return;
    clearTimeout(toastTimer);
    if (action && typeof action.onClick === 'function' && action.label) {
      el.classList.add('has-action');
      const msg = document.createElement('span');
      msg.textContent = message;
      const btn = safeButton(action.label, 'toast-action', () => {
        clearTimeout(toastTimer);
        el.classList.remove('show', 'has-action');
        action.onClick();
      });
      el.replaceChildren(msg, btn);
    } else {
      el.classList.remove('has-action');
      el.textContent = message;
    }
    el.classList.add('show');
    toastTimer = setTimeout(() => el.classList.remove('show', 'has-action'), duration);
  }

  function formatQuestionForCopy(q, includeAnswer) {
    if (!q || typeof q.text !== 'string') return '';
    const lines = [q.text.trim()];
    if (Array.isArray(q.options)) {
      q.options.forEach((opt, i) => lines.push(`${letters[i]}. ${opt}`));
    }
    if (includeAnswer) {
      const idx = Number.isInteger(q.displayAnswerIndex) ? q.displayAnswerIndex : q.answerIndex;
      if (Number.isInteger(idx) && q.options && q.options[idx] !== undefined) {
        lines.push(`Đáp án đúng: ${letters[idx]}. ${q.options[idx]}`);
      }
      if (q.explanation) lines.push(`Giải thích: ${q.explanation}`);
    }
    return lines.join('\n');
  }

  function fallbackCopyText(payload) {
    try {
      const ta = document.createElement('textarea');
      ta.value = payload;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      const ok = typeof document.execCommand === 'function' && document.execCommand('copy');
      ta.remove();
      return Boolean(ok);
    } catch (_) {
      return false;
    }
  }

  function copyQuestionText(q, includeAnswer) {
    const payload = formatQuestionForCopy(q, includeAnswer);
    if (!payload) return;
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      navigator.clipboard.writeText(payload)
        .then(() => notify('Đã sao chép!'))
        .catch(() => {
          if (fallbackCopyText(payload)) notify('Đã sao chép!');
          else notify('Trình duyệt chưa cho phép sao chép tự động.');
        });
    } else if (fallbackCopyText(payload)) {
      notify('Đã sao chép!');
    } else {
      notify('Thiết bị này không hỗ trợ sao chép nhanh.');
    }
  }

  function syncConnectionStatus() {
    const pill = $('connection-pill');
    const label = $('connection-text');
    const online = navigator.onLine !== false;
    if (pill) pill.classList.toggle('is-offline', !online);
    if (label) label.textContent = online ? 'Sẵn sàng học' : 'Đang học ngoại tuyến';
  }

  function isWrongDue(item) {
    return (Number(item && item.nextReviewAt) || 0) <= Date.now();
  }

  function notifyStorageError(kind) {
    const now = Date.now();
    if (now - lastQuotaToastAt < 1800) return;
    lastQuotaToastAt = now;
    if (kind === 'quota') {
      notify('Bộ nhớ trình duyệt đã đầy. Hãy xóa bớt lịch sử hoặc đề tự tạo rồi thử lại.', 4200);
    } else {
      notify('Không thể lưu dữ liệu vào bộ nhớ trình duyệt.', 3200);
    }
  }

  ExamStorage.onError(kind => notifyStorageError(kind));

  function safeButton(label, cls, handler) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = cls;
    b.textContent = label;
    b.addEventListener('click', handler);
    return b;
  }

  function changeQuestionFont(delta) {
    const size = Math.min(1.4, Math.max(0.8, Math.round((ExamStorage.getFontSize() + delta) * 10) / 10));
    ExamStorage.setFontSize(size);
    document.documentElement.style.setProperty('--question-scale', size);
  }

  function stopClock() {
    if (window.examClock) {
      clearInterval(window.examClock);
      window.examClock = null;
    }
  }

  function setAppInert(isInert) {
    const app = $('app');
    if (!app) return;
    app.inert = Boolean(isInert);
    if (isInert) app.setAttribute('inert', '');
    else app.removeAttribute('inert');
  }

  function getFocusableElements(container) {
    if (!container) return [];
    return Array.from(container.querySelectorAll(FOCUSABLE_SELECTOR)).filter(el => {
      if (el.disabled || el.getAttribute('aria-hidden') === 'true') return false;
      if (el.closest('.hidden')) return false;
      return el.getClientRects().length > 0;
    });
  }

  function openDialog(id, triggerEl) {
    const backdrop = $('modal-backdrop');
    const dialog = $(id);
    if (!backdrop || !dialog) return;

    if (!activeDialogId) {
      const candidate = triggerEl || document.activeElement;
      lastFocusedEl = candidate && candidate.nodeType === 1 && !backdrop.contains(candidate) ? candidate : null;
    }

    dialogIds.forEach(dialogId => {
      const node = $(dialogId);
      if (node) node.classList.add('hidden');
    });

    backdrop.classList.remove('hidden');
    backdrop.setAttribute('aria-hidden', 'false');
    dialog.classList.remove('hidden');
    document.body.style.overflow = 'hidden';
    setAppInert(true);
    activeDialogId = id;

    setTimeout(() => {
      if (activeDialogId !== id) return;
      const focusables = getFocusableElements(dialog);
      if (focusables.length) focusables[0].focus();
      else {
        dialog.setAttribute('tabindex', '-1');
        dialog.focus();
      }
    }, 30);
  }

  function buildTimeGreeting(nowDate = new Date()) {
    const name = ExamStorage.getProfileName();
    const mins = nowDate.getHours() * 60 + nowDate.getMinutes();
    if (mins >= 300 && mins < 660) {
      return name
        ? `Chào buổi sáng, ${name}! Làm 5 câu khởi động đầu ngày nha\u00A0☀️`
        : 'Chào buổi sáng! Làm 5 câu khởi động đầu ngày nha\u00A0☀️';
    }
    if (mins >= 660 && mins < 1140) {
      return name
        ? `Buổi chiều êm dịu, ${name}, làm vài câu cho tỉnh táo nha\u00A0🌤️`
        : 'Buổi chiều êm dịu, làm vài câu cho tỉnh táo nha\u00A0🌤️';
    }
    if (mins >= 1140 && mins < 1350) {
      return name
        ? `Buổi tối nhẹ nhàng thôi, ${name}, ôn từ từ đừng vội\u00A0✨`
        : 'Buổi tối nhẹ nhàng thôi, ôn từ từ đừng vội\u00A0✨';
    }
    return name
      ? `Muộn rồi đó ${name}, học thêm chút nữa thôi rồi đi ngủ sớm nha\u00A0🌙`
      : 'Muộn rồi đó, học thêm chút nữa thôi rồi đi ngủ sớm nha\u00A0🌙';
  }

  function pickNonRepeatingIndex(length, lastIdx) {
    if (length <= 1) return 0;
    let idx = Math.floor(Math.random() * length);
    if (idx === lastIdx) idx = (idx + 1 + Math.floor(Math.random() * (length - 1))) % length;
    return idx;
  }

  function pickPracticeFeedback(isCorrect, key) {
    if (key && practiceFeedbackByKey[key]) return practiceFeedbackByKey[key];
    const pool = isCorrect ? PRACTICE_CORRECT_MESSAGES : PRACTICE_WRONG_MESSAGES;
    const prevIdx = isCorrect ? lastCorrectFeedbackIdx : lastWrongFeedbackIdx;
    const nextIdx = pickNonRepeatingIndex(pool.length, prevIdx);
    if (isCorrect) lastCorrectFeedbackIdx = nextIdx;
    else lastWrongFeedbackIdx = nextIdx;
    const who = ExamStorage.getProfileName() || 'bạn';
    const message = pool[nextIdx].replace(/\{who\}/g, who);
    if (key) practiceFeedbackByKey[key] = message;
    return message;
  }

  function setFeedbackSendBusy(busy, label) {
    const btn = $('send-feedback');
    if (!btn) return;
    btn.disabled = Boolean(busy);
    if (typeof label === 'string') btn.textContent = label;
  }

  function resetFeedbackImage() {
    feedbackImageGen += 1;
    pendingFeedbackImage = null;
    isCompressingFeedbackImage = false;
    setFeedbackSendBusy(false, 'Gửi lời nhắn');
    const input = $('feedback-image-input');
    if (input) input.value = '';
    const preview = $('feedback-image-preview');
    if (preview) preview.classList.add('hidden');
    const thumb = $('feedback-image-thumb');
    if (thumb) thumb.removeAttribute('src');
    text('feedback-image-name', '');
    text('feedback-image-size', '');
    text('feedback-image-label', 'Đính kèm ảnh chụp màn hình');
  }

  function resetFeedbackModalState() {
    resetFeedbackImage();
    feedbackContextOverride = '';
    pendingFeedbackMood = 'Nhắn nhủ';
    const msgEl = $('feedback-message');
    if (msgEl) msgEl.value = '';
    const errEl = $('feedback-error');
    if (errEl) errEl.textContent = '';
    text('feedback-eyebrow', 'HỘP THƯ GÓP Ý');
    text('feedback-title', 'Nhắn cho Toàn');
    syncFeedbackMoods('Nhắn nhủ');
    updateFeedbackCounter();
  }

  function closeDialog(restoreFocus = true, options = {}) {
    const backdrop = $('modal-backdrop');
    if (!backdrop) return;
    const prevFocus = lastFocusedEl;
    const closingId = activeDialogId;
    const pendingCancel = !options.skipCancel && closingId === 'action-modal' ? actionCancelHandler : null;

    if (closingId === 'feedback-modal') {
      resetFeedbackModalState();
    }

    dialogIds.forEach(dialogId => {
      const node = $(dialogId);
      if (node) node.classList.add('hidden');
    });

    backdrop.classList.add('hidden');
    backdrop.setAttribute('aria-hidden', 'true');
    document.body.style.overflow = '';
    setAppInert(false);
    activeDialogId = null;
    actionConfirmHandler = null;
    actionCancelHandler = null;
    lastFocusedEl = null;

    if (restoreFocus && prevFocus && prevFocus.isConnected && typeof prevFocus.focus === 'function') {
      try { prevFocus.focus(); } catch (_) { /* ignore unfocusable node */ }
    }
    if (pendingCancel) pendingCancel();
  }

  // Backward-compatible internal aliases
  function openModal(id, triggerEl) { openDialog(id, triggerEl); }
  function closeModal(restoreFocus) { closeDialog(restoreFocus); }

  function openConfirmDialog(opts) {
    text('action-eyebrow', opts.eyebrow || 'XÁC NHẬN');
    text('action-title', opts.title || 'Xác nhận thao tác');
    text('action-message', opts.message || '');
    text('action-confirm', opts.confirmLabel || 'Đồng ý');
    text('action-cancel', opts.cancelLabel || 'Hủy');
    actionConfirmHandler = typeof opts.onConfirm === 'function' ? opts.onConfirm : null;
    actionCancelHandler = typeof opts.onCancel === 'function' ? opts.onCancel : null;
    openDialog('action-modal', opts.triggerEl);
  }

  function pageHash(id) {
    return id === 'dashboard' ? '#home' : '#' + id;
  }

  function scrollPageTop() {
    try {
      window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
    } catch (_) {
      window.scrollTo(0, 0);
    }
    if (document.documentElement) document.documentElement.scrollTop = 0;
    if (document.body) document.body.scrollTop = 0;
  }

  function showPage(id, options = {}) {
    if (!pageIds.includes(id)) id = 'dashboard';
    pageIds.forEach(x => {
      const page = $(x);
      if (page) page.classList.toggle('active', x === id);
    });
    document.body.classList.toggle('in-exam', id === 'exam-page');
    const footer = $('site-footer');
    if (footer) footer.classList.toggle('hidden', id === 'exam-page');

    if (options.push !== false && window.history && typeof window.history.pushState === 'function') {
      const currentStatePage = window.history.state && window.history.state.page;
      if (currentStatePage !== id) {
        try {
          window.history.pushState({ page: id }, '', pageHash(id));
        } catch (_) { /* ignore restricted history environments */ }
      }
    }

    scrollPageTop();
    if (id === 'dashboard') renderDashboard();
    else if (id === 'exam-page') renderQuestion();
    else if (id === 'results-page' && lastResult) renderResults();
    else if (id === 'history-page') renderHistoryPage();
    else if (id === 'wrong-book-page') renderWrongBookPage();
    scrollPageTop();
  }

  function isValidDraft(d) {
    return Boolean(
      d &&
      typeof d === 'object' &&
      !Array.isArray(d) &&
      typeof d.examId === 'string' &&
      typeof d.examTitle === 'string' &&
      Array.isArray(d.questions) &&
      d.questions.length > 0 &&
      d.questions.every(q => q && typeof q === 'object' && typeof q.text === 'string' && Array.isArray(q.options) && q.options.length === 4)
    );
  }

  function pruneOrphanDraft() {
    const d = ExamStorage.getDraft();
    if (!d) return;
    if (!isValidDraft(d) || (d.examId !== 'wrong-book' && !exams.some(e => e && e.id === d.examId))) {
      ExamStorage.clearDraft();
    }
  }

  function renderSkeletons() {
    const grid = $('exam-grid');
    if (!grid) return;
    grid.setAttribute('aria-busy', 'true');
    const cards = Array.from({ length: 3 }, () => {
      const card = document.createElement('article');
      card.className = 'exam-card skeleton-card';
      card.setAttribute('aria-hidden', 'true');
      ['short', 'title', 'med', 'btn'].forEach(cls => {
        const line = document.createElement('span');
        line.className = `skeleton-line ${cls}`;
        card.append(line);
      });
      return card;
    });
    grid.replaceChildren(...cards);
    $('no-exams').classList.add('hidden');
  }

  function getExamQuestionCount(exam) {
    if (!exam) return 0;
    if (Array.isArray(exam.questions)) return exam.questions.length;
    return Number(exam.questionCount) || 0;
  }

  async function ensureExamLoaded(exam) {
    if (!exam) throw Error('Không tìm thấy bộ đề.');
    if (Array.isArray(exam.questions) && exam.questions.length > 0) return exam;
    if (!exam.file || typeof exam.file !== 'string') throw Error('Bộ đề chưa có dữ liệu câu hỏi.');
    const url = exam.file.startsWith('./') ? exam.file : './' + exam.file;
    const res = await fetch(url);
    if (!res.ok) throw Error('Không thể tải file câu hỏi. Hãy kiểm tra kết nối mạng.');
    const data = await res.json();
    if (!data || !Array.isArray(data.questions) || !data.questions.length) {
      throw Error('Dữ liệu câu hỏi không hợp lệ.');
    }
    exam.questions = data.questions;
    exam.questionCount = data.questions.length;
    exam.loaded = true;
    return exam;
  }

  function loadCatalog() {
    renderSkeletons();
    fetch('./data/exams.json?v=19', { cache: 'no-cache' })
      .then(r => {
        if (!r.ok) throw Error('catalog');
        return r.json();
      })
      .then(list => {
        const items = Array.isArray(list) ? list : [];
        const catalogExams = items
          .filter(item => item && typeof item === 'object' && typeof item.id === 'string' && typeof item.file === 'string')
          .map(item => ({
            ...item,
            questionCount: Number(item.questionCount) || 0,
            questions: null,
            loaded: false
          }));
        exams = catalogExams.concat(ExamStorage.getCustomExams());
        if (catalogExams.length > 0) pruneOrphanDraft();
        $('exam-grid').setAttribute('aria-busy', 'false');
        renderDashboard();
      })
      .catch(() => {
        exams = ExamStorage.getCustomExams();
        $('exam-grid').setAttribute('aria-busy', 'false');
        renderDashboard();
        notify('Không thể tải danh sách đề mẫu. Vui lòng thử lại khi có mạng.');
      });
  }

  function formatDateTime(ts) {
    const num = Number(ts);
    if (!Number.isFinite(num) || num <= 0) return '—';
    try {
      return new Date(num).toLocaleString('vi-VN', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      });
    } catch (_) {
      return new Date(num).toLocaleString();
    }
  }

  function modeLabel(mode) {
    return mode === 'practice' ? 'Ôn tập' : 'Thi thật';
  }

  function setDeltaBadge(id, label, dir) {
    const el = $(id);
    if (!el) return;
    el.classList.remove('up', 'down', 'hidden');
    if (!label) {
      el.classList.add('hidden');
      el.textContent = '';
      return;
    }
    el.textContent = label;
    if (dir === 'up') el.classList.add('up');
    else if (dir === 'down') el.classList.add('down');
  }

  function getEffectiveStreak(goal) {
    if (!goal || !goal.lastActiveDate) return 0;
    const today = ExamStorage.getLocalDateKey();
    const yesterday = ExamStorage.shiftLocalDateKey(today, -1);
    if (goal.lastActiveDate === today || goal.lastActiveDate === yesterday) {
      return Math.max(0, Number(goal.streak) || 0);
    }
    return 0;
  }

  function renderStudyGoal() {
    const strip = $('study-goal-strip');
    if (!strip) return;
    const goal = ExamStorage.getStudyGoal();
    const today = ExamStorage.getLocalDateKey();
    const done = Math.max(0, Number(goal.dailyDone[today]) || 0);
    const target = Math.max(1, Number(goal.dailyTarget) || 20);
    const streak = getEffectiveStreak(goal);
    const pct = Math.min(100, Math.round((done / target) * 100));

    text('goal-progress-text', `${done} / ${target} câu hôm nay`);
    const streakPill = $('goal-streak-pill');
    if (streakPill) {
      streakPill.textContent = `🔥 ${streak} ngày`;
      streakPill.classList.toggle('is-active', streak > 0);
      streakPill.classList.toggle('is-done', done >= target);
    }
    const bar = $('goal-progress-bar');
    if (bar) bar.style.width = `${pct}%`;
    const pb = $('goal-progressbar');
    if (pb) {
      pb.setAttribute('aria-valuemax', String(target));
      pb.setAttribute('aria-valuenow', String(Math.min(done, target)));
    }
  }

  function syncGoalPresets(value) {
    document.querySelectorAll('[data-goal-target]').forEach(btn => {
      const active = Number(btn.dataset.goalTarget) === Number(value);
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-pressed', active ? 'true' : 'false');
    });
  }

  function openGoalModal(triggerEl) {
    const goal = ExamStorage.getStudyGoal();
    const today = ExamStorage.getLocalDateKey();
    const done = Math.max(0, Number(goal.dailyDone[today]) || 0);
    const streak = getEffectiveStreak(goal);
    pendingGoalTarget = goal.dailyTarget || 20;
    syncGoalPresets(pendingGoalTarget);
    text('goal-modal-summary', `Hôm nay bạn đã làm ${done} câu · Chuỗi học liên tiếp: ${streak} ngày.`);
    openDialog('goal-modal', triggerEl);
  }

  function formatExamTitleWithCount(title, count) {
    const clean = String(title || '').trim();
    if (!clean) return `${count} câu`;
    if (clean.includes(`(${count} câu)`)) return clean;
    const stripped = clean.replace(/\s*\(\d+\s*câu\)\s*$/i, '').trim();
    return `${stripped || clean} · ${count} câu`;
  }

  function renderStats() {
    renderStudyGoal();
    const hist = ExamStorage.getHistory().filter(x => !x.isSubsetPractice && Number.isFinite(Number(x.total)) && Number(x.total) >= 0);
    const avg = hist.length
      ? hist.reduce((a, x) => a + (Number.isFinite(Number(x.score10)) ? Number(x.score10) : 0), 0) / hist.length
      : null;
    const total = hist.reduce((a, x) => a + (Number(x.total) || 0), 0);
    const correct = hist.reduce((a, x) => a + (Number(x.correct) || 0), 0);
    const acc = total ? Math.round((correct / total) * 100) : null;

    text('stat-count', hist.length);
    text('stat-average', avg !== null ? avg.toFixed(1) : '—');
    text('stat-accuracy', acc !== null ? acc + '%' : '—');
    text('hero-attempts', hist.length);
    text('hero-accuracy', acc !== null ? acc + '%' : '—');

    const ringFill = $('hero-ring-fill');
    const ringValue = $('hero-ring-value');
    const ringPct = acc !== null ? acc : 0;
    if (ringFill) {
      const circumference = 238.76;
      ringFill.style.strokeDashoffset = String(circumference - (circumference * ringPct) / 100);
    }
    if (ringValue) ringValue.textContent = acc !== null ? `${acc}%` : '0%';

    // Deltas comparing latest attempt against prior attempts
    if (hist.length >= 2) {
      const last = hist[hist.length - 1];
      const prior = hist.slice(0, -1);
      const priorAvg = prior.reduce((a, x) => a + (Number(x.score10) || 0), 0) / prior.length;
      const scoreDiff = (Number(last.score10) || 0) - priorAvg;
      const priorTotal = prior.reduce((a, x) => a + (Number(x.total) || 0), 0);
      const priorCorrect = prior.reduce((a, x) => a + (Number(x.correct) || 0), 0);
      const priorAcc = priorTotal ? (priorCorrect / priorTotal) * 100 : 0;
      const accDiff = Math.round((acc ?? 0) - priorAcc);
      setDeltaBadge('stat-count-delta', `+1 mới nhất`, 'up');
      setDeltaBadge(
        'stat-average-delta',
        scoreDiff >= 0 ? `↗ +${scoreDiff.toFixed(1)}` : `↘ ${scoreDiff.toFixed(1)}`,
        scoreDiff >= 0 ? 'up' : 'down'
      );
      setDeltaBadge(
        'stat-accuracy-delta',
        accDiff >= 0 ? `↗ +${accDiff}%` : `↘ ${accDiff}%`,
        accDiff >= 0 ? 'up' : 'down'
      );
    } else if (hist.length === 1) {
      setDeltaBadge('stat-count-delta', 'Bắt đầu tốt', 'up');
      setDeltaBadge('stat-average-delta', '', '');
      setDeltaBadge('stat-accuracy-delta', '', '');
    } else {
      setDeltaBadge('stat-count-delta', '', '');
      setDeltaBadge('stat-average-delta', '', '');
      setDeltaBadge('stat-accuracy-delta', '', '');
    }

    $('chart-empty').classList.toggle('hidden', hist.length > 0);
    ExamCharts.progress($('progress-chart'), hist);
  }

  function categorySlug(name) {
    const n = normalizeVi(name);
    if (n.includes('thue')) return 'thue';
    if (n.includes('lich su')) return 'lsd';
    return 'custom';
  }

  function renderDashboard() {
    renderStats();
    text('hero-greeting', buildTimeGreeting());
    text('hero-total', exams.reduce((sum, exam) => sum + getExamQuestionCount(exam), 0));

    const allWrong = ExamStorage.getWrongBook();
    const dueWrong = allWrong.filter(isWrongDue).length;
    text(
      'open-wrong-book',
      dueWrong > 0
        ? `Sổ tay (${dueWrong} đến hạn)`
        : allWrong.length > 0
          ? `Sổ tay câu sai (${allWrong.length})`
          : 'Sổ tay câu sai'
    );

    const rawDraft = ExamStorage.getDraft();
    const draft = isValidDraft(rawDraft) && (!exams.length || rawDraft.examId === 'wrong-book' || exams.some(e => e && e.id === rawDraft.examId)) ? rawDraft : null;
    if (rawDraft && !draft && exams.length) ExamStorage.clearDraft();

    $('resume-banner').classList.toggle('hidden', !draft);
    if (draft) {
      const expired = draft.mode !== 'practice' && !draft.paused && ExamEngine.remainingMs(draft) <= 0;
      text('resume-detail', `${formatExamTitleWithCount(draft.examTitle, draft.questions.length)}${expired ? ' · Đã quá giờ' : ''}`);
    }

    const cats = ['Tất cả', ...new Set(exams.map(e => e.category))];
    if (category !== 'Tất cả' && !cats.includes(category)) category = 'Tất cả';
    const holder = $('category-chips');
    holder.replaceChildren(...cats.map(c => {
      const count = c === 'Tất cả' ? exams.length : exams.filter(e => e.category === c).length;
      const b = safeButton(`${c} (${count})`, 'filter-chip' + (category === c ? ' active' : ''), () => {
        category = c;
        renderDashboard();
      });
      b.setAttribute('aria-pressed', category === c ? 'true' : 'false');
      return b;
    }));

    const diffSelect = $('difficulty-filter');
    if (diffSelect) {
      const hideDifficulty = exams.length <= 3;
      diffSelect.classList.toggle('hidden', hideDifficulty);
      if (hideDifficulty) diffSelect.value = 'all';
    }

    const queryNorm = normalizeVi($('search-input').value);
    const difficulty = diffSelect ? diffSelect.value : 'all';
    const hasActiveFilter = Boolean(queryNorm || category !== 'Tất cả' || (difficulty && difficulty !== 'all'));
    const clearBtn = $('clear-filters');
    if (clearBtn) clearBtn.classList.toggle('hidden', !hasActiveFilter);

    const lastResults = ExamStorage.getLastResults();
    const attemptCounts = {};
    ExamStorage.getHistory().forEach(item => {
      if (item && item.examId && !item.isSubsetPractice) attemptCounts[item.examId] = (attemptCounts[item.examId] || 0) + 1;
    });

    const grid = $('exam-grid');
    grid.replaceChildren();

    exams
      .filter(e => {
        if (category !== 'Tất cả' && e.category !== category) return false;
        if (difficulty && difficulty !== 'all' && e.difficulty !== difficulty) return false;
        if (!queryNorm) return true;
        return (
          normalizeVi(e.title).includes(queryNorm) ||
          normalizeVi(e.category).includes(queryNorm) ||
          normalizeVi(e.description).includes(queryNorm)
        );
      })
      .forEach(e => {
        const card = document.createElement('article');
        card.className = 'exam-card';

        const top = document.createElement('div');
        top.className = 'exam-card-top';
        const cat = document.createElement('span');
        cat.className = 'exam-category';
        cat.dataset.cat = categorySlug(e.category);
        cat.textContent = e.category;
        const diff = document.createElement('span');
        diff.className = 'difficulty';
        diff.textContent = e.difficulty;
        top.append(cat, diff);

        const title = document.createElement('h3');
        title.textContent = e.title;

        const desc = document.createElement('p');
        desc.textContent = e.description || 'Củng cố kiến thức với bộ câu hỏi chọn lọc.';

        const meta = document.createElement('div');
        meta.className = 'exam-meta';
        meta.textContent = `◷ ${e.durationMinutes} phút · ▤ ${getExamQuestionCount(e)} câu`;

        const prev = lastResults[e.id];
        const attempts = attemptCounts[e.id] || (prev ? 1 : 0);
        const lastLine = prev && Number.isFinite(Number(prev.score10)) ? (() => {
          const lp = document.createElement('p');
          lp.className = 'exam-last-score';
          lp.textContent = `Gần nhất ${prev.score10}/10 · ${attempts} lượt`;
          return lp;
        })() : null;

        const actions = document.createElement('div');
        actions.className = 'exam-card-actions';
        const startBtn = safeButton('Bắt đầu →', 'button primary', () => setupExam(e, startBtn));
        actions.append(startBtn);
        if (e.custom) {
          actions.append(
            safeButton('Xuất JSON', 'text-button', () => exportExam(e)),
            safeButton('Xóa', 'text-button', ev => deleteExam(e.id, ev.currentTarget))
          );
        }

        const foot = document.createElement('div');
        foot.className = 'exam-card-foot';
        foot.append(meta);
        if (lastLine) foot.append(lastLine);
        foot.append(actions);

        card.append(top, title, desc, foot);
        grid.append(card);
      });

    $('no-exams').classList.toggle('hidden', grid.children.length > 0);
    if (!lastDashboardAnimated && exams.length > 0) {
      lastDashboardAnimated = true;
      const histAll = ExamStorage.getHistory().filter(x => !x.isSubsetPractice && Number.isFinite(Number(x.total)) && Number(x.total) >= 0);
      const tQ = histAll.reduce((a, x) => a + (Number(x.total) || 0), 0);
      const tC = histAll.reduce((a, x) => a + (Number(x.correct) || 0), 0);
      window.dispatchEvent(new CustomEvent('examlab:dashboard', {
        detail: {
          totalQuestions: exams.reduce((sum, ex) => sum + getExamQuestionCount(ex), 0),
          attempts: histAll.length,
          accuracy: tQ ? Math.round((tC / tQ) * 100) : null
        }
      }));
    }
    if (pendingDailyVoucher && !activeDialogId && $('dashboard').classList.contains('active')) {
      setTimeout(() => {
        if ($('dashboard').classList.contains('active') && !activeDialogId) {
          maybeTriggerDailyVoucher('goal');
        }
      }, 280);
    }
  }

  function syncModeCards() {
    document.querySelectorAll('.mode-card').forEach(card => {
      const radio = card.querySelector('input[type="radio"]');
      card.classList.toggle('is-selected', Boolean(radio && radio.checked));
    });
  }

  function syncSetupPresets(maxCount) {
    const cur = Number($('setup-count').value);
    document.querySelectorAll('[data-preset-count]').forEach(btn => {
      const val = btn.dataset.presetCount;
      const isAll = val === 'all';
      const target = isAll ? maxCount : Number(val);
      btn.disabled = !isAll && target > maxCount;
      btn.classList.toggle('active', cur === target);
      btn.setAttribute('aria-pressed', cur === target ? 'true' : 'false');
    });
  }

  function openVoucherModal(opts = {}) {
    text('voucher-eyebrow', opts.eyebrow || 'PHẦN THƯỞNG HÔM NAY');
    text('voucher-title', opts.title || 'Thẻ thưởng nhỏ cho bạn!');
    text('voucher-text', opts.text || '');
    text('voucher-note', opts.note || '');
    pendingVoucherClaimText = opts.claimMessage || '';
    const claimBtn = $('voucher-claim');
    if (claimBtn) claimBtn.textContent = opts.claimLabel || 'Chốt đơn đòi Toàn ngay 💌';
    openDialog('voucher-modal', opts.triggerEl);
  }

  function maybeTriggerDailyVoucher(reason = 'goal') {
    const today = ExamStorage.getLocalDateKey();
    if (ExamStorage.getDailyRewardDate() === today) return false;
    const goal = ExamStorage.getStudyGoal();
    const done = Math.max(0, Number(goal.dailyDone[today]) || 0);
    const target = Math.max(1, Number(goal.dailyTarget) || 20);
    if (reason === 'goal' && done < target) return false;
    if (activeDialogId) {
      pendingDailyVoucher = true;
      return false;
    }
    pendingDailyVoucher = false;
    ExamStorage.setDailyRewardDate(today);
    const picked = DAILY_VOUCHER_MESSAGES[Math.floor(Math.random() * DAILY_VOUCHER_MESSAGES.length)];
    const name = ExamStorage.getProfileName();
    const note = reason === 'flashcards'
      ? (name ? `Tuyệt quá ${name} ơi, hôm nay ôn hết thẻ đến hạn rồi đó!` : 'Tuyệt quá, hôm nay đã ôn hết thẻ đến hạn rồi đó!')
      : (name ? `${name} đã chạm mốc ${done}/${target} câu hôm nay rồi đó!` : `Đã chạm mốc ${done}/${target} câu hôm nay rồi đó!`);
    openVoucherModal({
      eyebrow: reason === 'flashcards' ? 'HOÀN THÀNH SỔ TAY' : 'ĐẠT MỤC TIÊU NGÀY',
      title: '🎉 Phần thưởng nhỏ hôm nay!',
      text: picked,
      note,
      claimMessage: `[Chốt đơn Voucher ngày ${today}] ${picked}`
    });
    return true;
  }

  function setupExam(exam, triggerEl) {
    activeExam = exam;
    const total = getExamQuestionCount(exam);
    text('setup-exam-name', formatExamTitleWithCount(exam.title, total));
    $('setup-count').max = Math.max(1, total);
    $('setup-count').value = Math.max(1, total);
    $('setup-duration').value = exam.durationMinutes;
    const nameInput = $('setup-user-name');
    if (nameInput) nameInput.value = ExamStorage.getProfileName();
    const shareToggle = $('setup-share-results');
    if (shareToggle) shareToggle.checked = ExamStorage.getShareResults();
    syncModeCards();
    syncSetupPresets(Math.max(1, total));
    openDialog('setup-modal', triggerEl);
  }

  function startExam(exam, opts = {}) {
    activeExam = exam;
    const orig = opts.sourceExam || exams.find(e => e.id === exam.id) || exam;
    sourceExam = orig;
    pendingExpiredDraft = null;
    session = ExamEngine.createSession(exam, opts);
    session.sourceExamId = orig && orig.id ? orig.id : exam.id;
    session.isSubsetPractice = Boolean(opts.isSubsetPractice);
    session.currentIndex = 0;
    lastRenderedQuestionIndex = 0;
    lastAnsweredCount = 0;
    lastResult = null;
    practiceTimerHidden = false;
    practiceFeedbackByKey = {};
    closeDialog(false);
    showPage('exam-page');
    saveDraft(true);
    startClock();
  }

  function saveDraft(force = false) {
    if (!session) return false;
    if (!force && !$('exam-page').classList.contains('active')) return false;
    return ExamStorage.saveDraft(session);
  }

  function formatPracticeElapsedLabel(curSession) {
    if (practiceTimerHidden) return 'Đang ôn tập';
    const elapsedMs = typeof ExamEngine.elapsedMs === 'function'
      ? ExamEngine.elapsedMs(curSession)
      : Math.max(0, Date.now() - (Number(curSession.startedAt) || Date.now()) - (Number(curSession.totalPausedMs) || 0));
    const s = Math.floor(elapsedMs / 1000);
    const m = Math.floor(s / 60);
    const sec = s % 60;
    return `Đã ôn ${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
  }

  function syncTimerModeAttributes(isPractice) {
    const timerEl = $('timer');
    if (!timerEl) return;
    timerEl.classList.toggle('is-practice-timer', isPractice);
    if (isPractice) {
      timerEl.classList.remove('warning', 'danger');
      timerEl.setAttribute('role', 'button');
      timerEl.setAttribute('tabindex', '0');
      timerEl.setAttribute('aria-pressed', practiceTimerHidden ? 'true' : 'false');
      timerEl.setAttribute('title', practiceTimerHidden ? 'Chạm để hiện lại thời gian ôn' : 'Chạm để ẩn đồng hồ khi ôn tập');
      timerEl.setAttribute('aria-label', practiceTimerHidden ? 'Đang ẩn thời gian ôn tập. Chạm để hiện lại.' : 'Chạm để ẩn thời gian ôn tập.');
    } else {
      timerEl.setAttribute('role', 'timer');
      timerEl.removeAttribute('tabindex');
      timerEl.removeAttribute('aria-pressed');
      timerEl.removeAttribute('title');
      timerEl.removeAttribute('aria-label');
    }
  }

  function startClock() {
    stopClock();
    if (!session) return;
    const isPractice = session.mode === 'practice';
    $('pause-practice').classList.toggle('hidden', !isPractice);
    $('pause-practice').textContent = session.paused ? 'Tiếp tục' : 'Tạm dừng';
    $('pause-practice').setAttribute('aria-pressed', session.paused ? 'true' : 'false');
    syncTimerModeAttributes(isPractice);

    const updateTick = () => {
      if (!session) {
        stopClock();
        return;
      }
      const timerEl = $('timer');
      if (isPractice) {
        const label = formatPracticeElapsedLabel(session);
        if (timerEl && timerEl.textContent !== label) timerEl.textContent = label;
        return;
      }
      const ms = ExamEngine.remainingMs(session);
      const s = Math.ceil(ms / 1000);
      const m = Math.floor(s / 60);
      const sec = s % 60;
      const timerLabel = `${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
      if (timerEl.textContent !== timerLabel) timerEl.textContent = timerLabel;
      timerEl.classList.toggle('warning', ms < session.durationMs * 0.2 && ms > 120000);
      timerEl.classList.toggle('danger', ms <= 120000);
      if (ms <= 0) {
        finishExam(true);
      }
    };

    updateTick();
    if (session) {
      window.examClock = setInterval(updateTick, 250);
    }
  }

  function syncNavButtons() {
    const i = session ? (session.currentIndex || 0) : 0;
    const last = session && session.questions ? session.questions.length - 1 : 0;
    ['prev-question', 'desktop-prev'].forEach(id => {
      const b = $(id);
      if (b) b.disabled = i <= 0;
    });
    ['next-question', 'desktop-next'].forEach(id => {
      const b = $(id);
      if (b) b.disabled = i >= last;
    });
  }

  function clearImportFeedback() {
    const err = $('import-error');
    if (err) {
      err.textContent = '';
      err.classList.add('hidden');
    }
    text('parse-error', '');
    const msg = $('import-message');
    if (msg) msg.classList.add('hidden');
  }

  function showImportError(message) {
    const err = $('import-error');
    if (err) {
      err.textContent = message;
      err.classList.remove('hidden');
    }
    text('parse-error', message);
    const msg = $('import-message');
    if (msg) msg.classList.add('hidden');
  }

  function resetImportModal() {
    clearImportFeedback();
    document.querySelectorAll('[data-import-tab]').forEach(b => b.classList.toggle('active', b.dataset.importTab === 'file'));
    $('file-tab').classList.remove('hidden');
    $('text-tab').classList.add('hidden');
    const footer = $('import-text-footer');
    if (footer) footer.classList.add('hidden');
  }

  function renderQuestion(focusOptionIndex, triggerOptionFeedback) {
    if (!session) return;
    const i = session.currentIndex || 0;
    const q = session.questions[i];
    if (!q) return;

    const qCard = $('question-card');
    if (qCard && lastRenderedQuestionIndex !== null && lastRenderedQuestionIndex !== i) {
      const dirClass = i > lastRenderedQuestionIndex ? 'slide-next' : 'slide-prev';
      qCard.classList.remove('slide-next', 'slide-prev');
      void qCard.offsetWidth;
      qCard.classList.add(dirClass);
      qCard.addEventListener('animationend', () => qCard.classList.remove(dirClass), { once: true });
    }
    lastRenderedQuestionIndex = i;

    text('exam-title-short', session.examTitle);
    const badge = $('exam-mode-badge');
    if (badge) {
      badge.textContent = modeLabel(session.mode);
      badge.classList.toggle('is-practice', session.mode === 'practice');
    }
    text('question-number', `Câu ${i + 1} / ${session.questions.length}`);
    text('question-topic', q.topic);
    text('question-text', q.text);
    const answeredCount = Object.keys(session.answers).length;
    const progEl = $('exam-progress');
    progEl.style.width = `${answeredCount / session.questions.length * 100}%`;
    if (answeredCount > lastAnsweredCount) {
      progEl.classList.remove('is-shimmering');
      void progEl.offsetWidth;
      progEl.classList.add('is-shimmering');
      progEl.addEventListener('animationend', () => progEl.classList.remove('is-shimmering'), { once: true });
    }
    lastAnsweredCount = answeredCount;
    text('exam-progress-text', `${answeredCount}/${session.questions.length}`);
    text('bottom-count', `${answeredCount} / ${session.questions.length}`);
    text('desktop-count', `${answeredCount}/${session.questions.length}`);

    const flaggedNow = session.flags.includes(i);
    $('flag-label').textContent = flaggedNow ? 'Đã gắn cờ' : 'Gắn cờ';
    $('flag-question').classList.toggle('is-flagged', flaggedNow);
    $('flag-question').setAttribute('aria-pressed', flaggedNow ? 'true' : 'false');
    $('flag-symbol').textContent = flaggedNow ? '⚑' : '⚐';

    const desktopFlag = $('desktop-flag');
    if (desktopFlag) {
      desktopFlag.classList.toggle('is-flagged', flaggedNow);
      desktopFlag.setAttribute('aria-pressed', flaggedNow ? 'true' : 'false');
      $('desktop-flag-symbol').textContent = flaggedNow ? '⚑' : '⚐';
      $('desktop-flag-text').textContent = flaggedNow ? 'Đã gắn cờ' : 'Gắn cờ';
    }

    syncNavButtons();
    const wrap = $('answer-options');
    wrap.replaceChildren();
    const chosen = session.answers[i];
    const showPracticeState = session.mode === 'practice' && chosen !== undefined;

    q.options.forEach((option, n) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'answer-option';
      b.setAttribute('role', 'radio');
      b.setAttribute('aria-checked', chosen === n ? 'true' : 'false');

      let stateGlyph = '';
      if (showPracticeState) {
        if (n === q.displayAnswerIndex) {
          b.classList.add('correct', 'correct-glow');
          stateGlyph = '✓';
        } else if (chosen === n) {
          b.classList.add('wrong');
          if (triggerOptionFeedback && n === focusOptionIndex) b.classList.add('shake-wrong');
          stateGlyph = '✕';
        }
      } else if (chosen === n) {
        b.classList.add('selected');
        stateGlyph = '✓';
      }

      const letter = document.createElement('span');
      letter.className = 'answer-letter';
      letter.setAttribute('aria-hidden', 'true');
      letter.textContent = letters[n];
      const label = document.createElement('span');
      label.className = 'answer-label';
      label.textContent = option;
      const stateIcon = document.createElement('span');
      stateIcon.className = 'answer-state-icon';
      stateIcon.setAttribute('aria-hidden', 'true');
      stateIcon.textContent = stateGlyph;
      b.append(letter, label, stateIcon);
      b.addEventListener('click', () => chooseAnswer(n));
      wrap.append(b);
    });

    if (Number.isInteger(focusOptionIndex) && wrap.children[focusOptionIndex]) {
      wrap.children[focusOptionIndex].focus({ preventScroll: true });
    }

    const feedback = $('review-feedback');
    feedback.classList.remove('is-correct', 'is-wrong');
    feedback.classList.toggle('hidden', !showPracticeState);
    if (showPracticeState) {
      const ok = chosen === q.displayAnswerIndex;
      feedback.classList.add(ok ? 'is-correct' : 'is-wrong');
      const feedbackKey = `${session.startedAt || 0}:${i}:${chosen}`;
      const lead = pickPracticeFeedback(ok, feedbackKey);
      feedback.textContent = lead + (q.explanation ? ' ' + q.explanation : '');
    }

    renderQuestionGrid();
  }

  function chooseAnswer(n) {
    if (!session) return;
    const i = session.currentIndex || 0;
    const wasAnswered = session.answers[i] !== undefined;
    session.answers[i] = n;
    let reachedGoalNow = false;
    if (!wasAnswered) {
      const today = ExamStorage.getLocalDateKey();
      const beforeGoal = ExamStorage.getStudyGoal();
      const beforeDone = Math.max(0, Number(beforeGoal.dailyDone[today]) || 0);
      const target = Math.max(1, Number(beforeGoal.dailyTarget) || 20);
      ExamStorage.recordStudyProgress(1);
      if (beforeDone < target && beforeDone + 1 >= target && ExamStorage.getDailyRewardDate() !== today) {
        reachedGoalNow = true;
      }
    }
    saveDraft();
    renderQuestion(n, true);
    if (reachedGoalNow) {
      if (session.mode === 'practice') {
        maybeTriggerDailyVoucher('goal');
      } else {
        pendingDailyVoucher = true;
        notify('🎉 Đã đạt mục tiêu ngày hôm nay! Nộp bài xong nhận thẻ thưởng nha.');
      }
    }
  }

  function renderQuestionGrid() {
    if (!session) return;
    ['sheet-question-grid', 'desktop-question-grid'].forEach(id => {
      const grid = $(id);
      if (!grid) return;
      grid.replaceChildren();
      session.questions.forEach((q, i) => {
        if (questionFilter === 'unanswered' && session.answers[i] !== undefined) return;
        if (questionFilter === 'flagged' && !session.flags.includes(i)) return;
        const b = document.createElement('button');
        b.type = 'button';
        b.textContent = i + 1;
        b.setAttribute(
          'aria-label',
          `Câu ${i + 1}${session.answers[i] !== undefined ? ', đã làm' : ''}${session.flags.includes(i) ? ', gắn cờ' : ''}`
        );
        if (session.answers[i] !== undefined) b.classList.add('answered');
        const currentNow = i === (session.currentIndex || 0);
        if (currentNow) {
          b.classList.add('current');
          b.setAttribute('aria-current', 'step');
        }
        if (session.flags.includes(i)) b.classList.add('flagged');
        b.addEventListener('click', () => {
          session.currentIndex = i;
          saveDraft();
          renderQuestion();
          if (id === 'sheet-question-grid') closeDialog(false);
          $('question-card').scrollIntoView({ behavior: 'smooth', block: 'start' });
        });
        grid.append(b);
      });
    });

    document.querySelectorAll('[data-question-filter]').forEach(button => {
      const active = button.dataset.questionFilter === questionFilter;
      button.classList.toggle('active', active);
      button.setAttribute('aria-pressed', active ? 'true' : 'false');
    });
  }

  function openSheet(triggerEl) {
    if (!session) return;
    renderQuestionGrid();
    openDialog('question-sheet', triggerEl);
  }

  function buildResultRecord(sourceSession, extra = {}) {
    const result = ExamEngine.score(sourceSession);
    return {
      examId: sourceSession.examId,
      sourceExamId: sourceSession.sourceExamId || sourceSession.examId,
      examTitle: sourceSession.examTitle,
      mode: sourceSession.mode || 'exam',
      isSubsetPractice: Boolean(sourceSession.isSubsetPractice),
      score10: result.score10,
      correct: result.correct,
      total: result.total,
      wrong: result.wrong,
      blank: result.blank,
      flagged: result.flagged,
      elapsedMs: result.elapsedMs,
      questions: sourceSession.questions,
      answers: sourceSession.answers || {},
      flags: Array.isArray(sourceSession.flags) ? sourceSession.flags : [],
      topics: result.topics,
      finishedAt: Date.now(),
      previewOnly: Boolean(extra.previewOnly)
    };
  }

  function extractWrongEntries(record) {
    const entries = [];
    record.questions.forEach((q, idx) => {
      const chosen = record.answers[idx];
      if (chosen === undefined || chosen === q.displayAnswerIndex) return;
      const stableId = q.id || normalizeVi(q.text).slice(0, 64);
      const displayIdx = Number.isInteger(q.displayAnswerIndex) ? q.displayAnswerIndex : q.answerIndex;
      entries.push({
        key: `${record.examId || 'exam'}::${stableId}`,
        examId: record.examId || '',
        examTitle: record.examTitle || 'Đề thi',
        questionId: q.id || `w-${idx + 1}`,
        topic: q.topic || 'Tổng hợp',
        text: q.text,
        options: Array.isArray(q.options) ? q.options.slice() : [],
        answerIndex: displayIdx,
        displayAnswerIndex: displayIdx,
        explanation: typeof q.explanation === 'string' ? q.explanation : '',
        lastChosenIndex: chosen,
        lastWrongAt: record.finishedAt
      });
    });
    return entries;
  }

  function persistCompletedResult(record) {
    const summary = {
      examId: record.examId,
      examTitle: record.examTitle,
      mode: record.mode,
      score10: record.score10,
      correct: record.correct,
      wrong: record.wrong,
      blank: record.blank,
      total: record.total,
      flagged: record.flagged,
      elapsedMs: record.elapsedMs,
      finishedAt: record.finishedAt
    };
    if (record.isSubsetPractice) summary.isSubsetPractice = true;
    ExamStorage.addHistory(summary);
    if (record.examId && !record.isSubsetPractice) ExamStorage.saveLastResult(record.examId, summary);
    const answeredCount = Math.max(0, (Number(record.total) || 0) - (Number(record.blank) || 0));
    if (answeredCount > 0) {
      const goal = ExamStorage.getStudyGoal();
      const today = ExamStorage.getLocalDateKey();
      if (goal.lastActiveDate !== today) {
        ExamStorage.recordStudyProgress(0);
      }
    }
    const wrongEntries = extractWrongEntries(record);
    if (wrongEntries.length) ExamStorage.addWrongQuestions(wrongEntries);
    if (window.ExamTelemetry && typeof window.ExamTelemetry.sendExamResult === 'function') {
      window.ExamTelemetry.sendExamResult(record);
    }
  }

  function finishExam(auto) {
    if (!session) return;
    stopClock();
    const record = buildResultRecord(session);
    persistCompletedResult(record);
    ExamStorage.clearDraft();
    lastResult = record;
    session = null;
    pendingExpiredDraft = null;
    closeDialog(false);
    showPage('results-page');
    if (auto) notify('Hết giờ — bài thi đã được tự động nộp.');
  }

  function renderResults() {
    const r = lastResult;
    if (!r) return;
    text('result-exam-title', r.examTitle);
    const s = Number(r.score10) || 0;
    text(
      'results-title',
      s >= 8.5 ? RESULTS_COPY.highTitle : s >= 6.5 ? RESULTS_COPY.midTitle : RESULTS_COPY.lowTitle
    );
    const pct = r.total ? Math.round(r.correct / r.total * 100) : 0;
    const timeWrap = $('result-time');
    if (timeWrap) {
      const line1 = document.createElement('span');
      line1.textContent = `Thời gian làm: ${Math.floor(r.elapsedMs / 60000)} phút ${Math.floor(r.elapsedMs / 1000) % 60} giây`;
      const line2 = document.createElement('span');
      line2.textContent = `Tỷ lệ đúng: ${pct}% (${r.correct}/${r.total} câu)`;
      const nodes = [line1, line2];
      if (r.previewOnly) {
        const line3 = document.createElement('span');
        line3.textContent = 'Xem lại bài dở quá giờ (chưa nộp)';
        nodes.push(line3);
      }
      timeWrap.replaceChildren(...nodes);
    }
    text('result-correct', r.correct);
    text('result-wrong', r.wrong);
    text('result-blank', r.blank);
    text('result-flagged', r.flagged);

    const scoreCenter = $('score-center');
    if (scoreCenter) {
      scoreCenter.textContent = '';
      const scoreValue = document.createElement('b');
      scoreValue.textContent = String(r.score10);
      const scoreUnit = document.createElement('small');
      scoreUnit.textContent = '/ 10';
      scoreCenter.append(scoreValue, scoreUnit);
    }

    const gradeEl = $('score-grade');
    const comfortEl = $('score-comfort');
    if (gradeEl) {
      gradeEl.classList.remove('is-excellent', 'is-good', 'is-fair', 'is-low');
      if (s >= 9) { gradeEl.textContent = 'Xuất sắc'; gradeEl.classList.add('is-excellent'); }
      else if (s >= 8) { gradeEl.textContent = 'Tốt'; gradeEl.classList.add('is-good'); }
      else if (s >= 6.5) { gradeEl.textContent = 'Khá'; gradeEl.classList.add('is-fair'); }
      else { gradeEl.textContent = RESULTS_COPY.lowGrade; gradeEl.classList.add('is-low'); }
    }
    if (comfortEl) {
      const showComfort = s < 6.5;
      comfortEl.classList.toggle('hidden', !showComfort);
      comfortEl.textContent = showComfort ? RESULTS_COPY.lowComfort : '';
    }

    ExamCharts.score($('score-chart'), r.total ? 100 * r.correct / r.total : 0);

    const topics = $('topic-analysis');
    topics.replaceChildren();
    Object.entries(r.topics).forEach(([name, v]) => {
      const pctNum = v.total ? Math.round((v.correct / v.total) * 100) : 0;
      const canDrill = v.correct < v.total;
      const row = document.createElement('div');
      row.className = 'topic-row' + (pctNum < 50 ? ' is-weak' : '') + (canDrill ? ' has-drill' : '');
      const label = document.createElement('span');
      label.className = 'topic-name';
      label.textContent = name;
      const bar = document.createElement('div');
      bar.className = 'topic-bar';
      const fill = document.createElement('i');
      fill.style.width = `${pctNum}%`;
      bar.append(fill);
      const percent = document.createElement('b');
      percent.textContent = `${v.correct}/${v.total} (${pctNum}%)`;
      row.append(label, bar, percent);
      if (canDrill) {
        const drillBtn = safeButton('Luyện ngay', 'button subtle compact topic-drill-btn', () => startTopicDrill(name));
        drillBtn.setAttribute('aria-label', `Luyện ngay chủ đề ${name}`);
        row.append(drillBtn);
      } else {
        const mastered = document.createElement('span');
        mastered.className = 'topic-mastered';
        mastered.textContent = '✓ Vững';
        row.append(mastered);
      }
      topics.append(row);
    });

    $('retry-wrong').disabled = !r.wrong;
    $('retry-wrong').classList.toggle('hidden', !r.wrong);
    renderReview();
    window.dispatchEvent(new CustomEvent('examlab:results', { detail: { score10: r.score10 } }));
    if (pendingDailyVoucher) {
      setTimeout(() => {
        if ($('results-page').classList.contains('active') && !activeDialogId) {
          maybeTriggerDailyVoucher('goal');
        }
      }, 420);
    }
  }

  function renderReview() {
    const r = lastResult;
    if (!r) return;
    const filter = $('review-filter').value;
    const list = $('review-list');
    list.replaceChildren();

    r.questions.forEach((q, i) => {
      const ans = r.answers[i];
      const correct = ans === q.displayAnswerIndex;
      const flagged = r.flags.includes(i);
      if (filter === 'wrong' && (ans === undefined || correct)) return;
      if (filter === 'correct' && !correct) return;
      if (filter === 'blank' && ans !== undefined) return;
      if (filter === 'flagged' && !flagged) return;

      const card = document.createElement('article');
      const statusClass = ans === undefined ? 'is-blank' : correct ? 'is-correct' : 'is-wrong';
      card.className = `review-card ${statusClass}${flagged ? ' is-flagged' : ''}`;

      const h = document.createElement('h3');
      h.textContent = `${i + 1}. ${q.text}`;

      const status = document.createElement('p');
      status.textContent = (ans === undefined ? '○ Chưa trả lời' : correct ? '✓ Trả lời đúng' : '✕ Trả lời sai') + (flagged ? ' · ⚑ Đã gắn cờ' : '');

      const answer = document.createElement('p');
      answer.className = 'review-answer';
      answer.textContent = `Đáp án đúng: ${letters[q.displayAnswerIndex]}. ${q.options[q.displayAnswerIndex]}`;

      if (ans !== undefined && !correct) {
        const chosen = document.createElement('p');
        chosen.textContent = `Bạn chọn: ${letters[ans]}. ${q.options[ans]}`;
        card.append(h, status, chosen, answer);
      } else {
        card.append(h, status, answer);
      }

      if (q.explanation) {
        const details = document.createElement('details');
        details.className = 'review-details';
        const summary = document.createElement('summary');
        summary.textContent = 'Xem giải thích';
        const explanation = document.createElement('p');
        explanation.className = 'explanation';
        explanation.textContent = q.explanation;
        details.append(summary, explanation);
        card.append(details);
      }

      const actions = document.createElement('div');
      actions.className = 'review-card-actions';
      if (!correct) {
        actions.append(safeButton('Làm lại câu này', 'button secondary compact', () => {
          const orig = (r.sourceExamId && exams.find(e => e.id === r.sourceExamId))
            || (r.examId && exams.find(e => e.id === r.examId))
            || sourceExam;
          const base = {
            id: r.examId || 'retry-one',
            title: r.examTitle || 'Ôn lại câu hỏi',
            category: 'Ôn tập',
            difficulty: 'Trung bình',
            durationMinutes: 2,
            questions: [q]
          };
          startExam(base, {
            mode: 'practice',
            sourceExam: orig || base,
            isSubsetPractice: true,
            questions: [{ ...q, options: q.options.slice(), answerIndex: q.displayAnswerIndex, displayAnswerIndex: q.displayAnswerIndex }],
            durationMinutes: 2,
            shuffleQuestions: false,
            shuffleAnswers: false
          });
        }));
      }
      const askBtn = safeButton('? Hỏi Toàn', 'button subtle compact ask-toan-btn', ev => {
        openAskToan(r.examTitle || 'Bài thi', i + 1, q.text, ev.currentTarget);
      });
      askBtn.setAttribute('aria-label', `Hỏi Toàn về câu ${i + 1}`);
      actions.append(askBtn);
      card.append(actions);

      list.append(card);
    });
  }

  function renderHistoryPage() {
    const hist = ExamStorage.getHistory().slice().reverse();
    text('history-summary', `${hist.length} lượt thi`);
    const list = $('history-list');
    list.replaceChildren();
    $('history-empty').classList.toggle('hidden', hist.length > 0);

    hist.forEach(item => {
      const card = document.createElement('article');
      card.className = 'review-card ' + ((Number(item.score10) || 0) >= 8 ? 'is-correct' : (Number(item.score10) || 0) >= 5 ? 'is-flagged' : 'is-blank');

      const h = document.createElement('h3');
      h.textContent = item.examTitle || 'Bài thi';

      const meta = document.createElement('p');
      meta.className = 'exam-meta';
      const tag = document.createElement('span');
      tag.className = 'mode-tag' + (item.mode === 'practice' ? ' is-practice' : '');
      tag.textContent = modeLabel(item.mode);
      const timeSpan = document.createElement('span');
      timeSpan.textContent = formatDateTime(item.finishedAt);
      meta.append(tag, timeSpan);

      const blankCount = Number.isFinite(Number(item.blank))
        ? Number(item.blank)
        : Math.max(0, (Number(item.total) || 0) - (Number(item.correct) || 0) - (Number(item.wrong) || 0));
      const wrongCount = Number.isFinite(Number(item.wrong))
        ? Number(item.wrong)
        : Math.max(0, (Number(item.total) || 0) - (Number(item.correct) || 0) - blankCount);

      const stats = document.createElement('p');
      stats.className = 'review-answer';
      stats.textContent = `Điểm: ${item.score10 ?? 0}/10 · Đúng ${item.correct ?? 0}/${item.total ?? 0} · Sai ${wrongCount} · Bỏ trống ${blankCount}`;

      card.append(h, meta, stats);
      list.append(card);
    });
  }

  function startWrongBookPractice(items) {
    if (!Array.isArray(items) || !items.length) return;
    const questions = items.map((item, idx) => ({
      id: item.questionId || `wb-${idx + 1}`,
      topic: item.topic || 'Tổng hợp',
      text: item.text,
      options: item.options.slice(),
      answerIndex: item.answerIndex,
      displayAnswerIndex: item.answerIndex,
      explanation: item.explanation || ''
    }));
    const base = {
      id: 'wrong-book',
      title: 'Ôn tập sổ tay câu sai',
      category: 'Sổ tay câu sai',
      difficulty: 'Trung bình',
      durationMinutes: Math.max(1, questions.length),
      questions
    };
    startExam(base, {
      mode: 'practice',
      sourceExam: base,
      isSubsetPractice: true,
      questions,
      durationMinutes: Math.max(1, questions.length),
      shuffleQuestions: false,
      shuffleAnswers: false
    });
  }

  function leitnerBoxLabel(box) {
    if (box >= 2) return 'Sắp thuộc';
    if (box === 1) return 'Đang nhớ';
    return 'Mới sai';
  }

  function startTopicDrill(topicName) {
    if (!lastResult || !Array.isArray(lastResult.questions)) return;
    const orig = (lastResult.sourceExamId && exams.find(e => e.id === lastResult.sourceExamId))
      || (lastResult.examId && exams.find(e => e.id === lastResult.examId))
      || sourceExam;
    const topicQuestions = lastResult.questions
      .filter(q => (q.topic || 'Khác') === topicName)
      .map((q, idx) => ({
        id: q.id || `topic-${idx + 1}`,
        topic: q.topic || topicName,
        text: q.text,
        options: q.options.slice(),
        answerIndex: Number.isInteger(q.displayAnswerIndex) ? q.displayAnswerIndex : q.answerIndex,
        displayAnswerIndex: Number.isInteger(q.displayAnswerIndex) ? q.displayAnswerIndex : q.answerIndex,
        explanation: q.explanation || ''
      }));
    if (!topicQuestions.length) return;
    const base = {
      id: lastResult.examId || 'topic-drill',
      title: `Luyện chủ đề: ${topicName}`,
      category: topicName,
      difficulty: 'Trung bình',
      durationMinutes: Math.max(1, topicQuestions.length),
      questions: topicQuestions
    };
    startExam(base, {
      mode: 'practice',
      sourceExam: orig || base,
      isSubsetPractice: true,
      questions: topicQuestions,
      durationMinutes: Math.max(1, topicQuestions.length),
      shuffleQuestions: false,
      shuffleAnswers: false
    });
  }

  function getOrderedFlashcards(sourceItems) {
    const base = Array.isArray(sourceItems) ? sourceItems.slice() : ExamStorage.getWrongBook().slice();
    return base.sort((a, b) => {
      const boxDiff = (a.box || 0) - (b.box || 0);
      if (boxDiff !== 0) return boxDiff;
      const reviewDiff = (a.nextReviewAt || 0) - (b.nextReviewAt || 0);
      if (reviewDiff !== 0) return reviewDiff;
      return (b.wrongCount || 1) - (a.wrongCount || 1);
    });
  }

  function getFilteredWrongBook(list) {
    return list.filter(item => {
      if (wrongTopicFilter !== 'all' && (item.topic || 'Tổng hợp') !== wrongTopicFilter) return false;
      const box = Math.min(2, Math.max(0, Number(item.box) || 0));
      if (wrongBoxFilter === 'due') return isWrongDue(item);
      if (wrongBoxFilter === '0' || wrongBoxFilter === '1' || wrongBoxFilter === '2') {
        return String(box) === wrongBoxFilter;
      }
      return true;
    });
  }

  function deleteWrongWithUndo(item) {
    const snapshot = { ...item, options: Array.isArray(item.options) ? item.options.slice() : [] };
    ExamStorage.removeWrongQuestion(item.key);
    renderWrongBookPage();
    renderDashboard();
    notify('Đã xóa câu khỏi sổ tay.', 5500, {
      label: 'Hoàn tác',
      onClick: () => {
        ExamStorage.restoreWrongQuestion(snapshot);
        renderWrongBookPage();
        renderDashboard();
        notify('Đã khôi phục câu hỏi về sổ tay.');
      }
    });
  }

  function setFlashcardFlipped(flipped, ensureFocus = false) {
    flashcardFlipped = Boolean(flipped);
    const stage = $('flashcard-stage');
    const inner = $('flashcard-inner');
    const front = $('flashcard-front');
    const back = $('flashcard-back');
    const active = document.activeElement;
    const frontHadFocus = Boolean(front && active && front.contains(active));
    const backHadFocus = Boolean(back && active && back.contains(active));

    if (stage && ((flashcardFlipped && frontHadFocus) || (!flashcardFlipped && backHadFocus) || ensureFocus)) {
      stage.focus({ preventScroll: true });
    }

    if (inner) inner.classList.toggle('is-flipped', flashcardFlipped);
    if (front) {
      front.setAttribute('aria-hidden', flashcardFlipped ? 'true' : 'false');
      front.inert = flashcardFlipped;
    }
    if (back) {
      back.setAttribute('aria-hidden', flashcardFlipped ? 'false' : 'true');
      back.inert = !flashcardFlipped;
    }
  }

  function renderFlashcard() {
    const items = getFilteredWrongBook(getOrderedFlashcards());
    const wrap = $('wrong-book-flashcard');
    if (!wrap) return;
    if (!items.length || wrongBookMode !== 'flashcard') {
      wrap.classList.add('hidden');
      return;
    }
    wrap.classList.remove('hidden');
    if (flashcardIndex >= items.length) flashcardIndex = 0;
    if (flashcardIndex < 0) flashcardIndex = items.length - 1;
    const item = items[flashcardIndex];
    const box = Math.min(2, Math.max(0, Number(item.box) || 0));

    text('flashcard-counter', `Thẻ ${flashcardIndex + 1} / ${items.length}`);
    const badge = $('flashcard-box-badge');
    if (badge) {
      badge.className = `leitner-badge box-${box}`;
      badge.textContent = leitnerBoxLabel(box);
    }
    text('flashcard-topic', item.topic || 'Tổng hợp');
    text('flashcard-wrong-count', `Sai ${item.wrongCount || 1} lần`);
    text('flashcard-question', item.text);
    text('flashcard-answer', `${letters[item.answerIndex]}. ${item.options[item.answerIndex]}`);
    const expEl = $('flashcard-explanation');
    if (expEl) {
      expEl.textContent = item.explanation || 'Chưa có giải thích cho câu hỏi này.';
      expEl.classList.toggle('muted', !item.explanation);
    }
    setFlashcardFlipped(flashcardFlipped);
    $('flashcard-prev').disabled = items.length <= 1;
    $('flashcard-next').disabled = items.length <= 1;
  }

  function handleFlashcardForgot() {
    const items = getFilteredWrongBook(getOrderedFlashcards());
    if (!items.length) return;
    const current = items[flashcardIndex];
    const nextKey = items.length > 1 ? items[(flashcardIndex + 1) % items.length].key : current.key;
    ExamStorage.updateWrongQuestion(current.key, {
      box: 0,
      nextReviewAt: Date.now(),
      wrongCount: (current.wrongCount || 1) + 1
    });
    const reordered = getFilteredWrongBook(getOrderedFlashcards());
    const nextIdx = reordered.findIndex(x => x.key === nextKey);
    flashcardFlipped = false;
    flashcardIndex = nextIdx >= 0 ? nextIdx : 0;
    renderWrongBookPage();
    notify('Đã đưa thẻ về nhóm Mới sai để ưu tiên ôn lại.');
  }

  function handleFlashcardKnown(triggerEl) {
    const dueBefore = ExamStorage.getWrongBook().filter(isWrongDue).length;
    const items = getFilteredWrongBook(getOrderedFlashcards());
    if (!items.length) return;
    const current = items[flashcardIndex];
    const snapshot = { ...current, options: Array.isArray(current.options) ? current.options.slice() : [] };
    const nextKey = items.length > 1 ? items[(flashcardIndex + 1) % items.length].key : current.key;
    const nextBox = Math.min(2, (Number(current.box) || 0) + 1);
    const delayDays = nextBox === 1 ? 1 : 3;

    if (nextBox >= 2) {
      openConfirmDialog({
        eyebrow: 'ĐÃ NẮM VỮNG',
        title: 'Gỡ khỏi sổ tay câu sai?',
        message: 'Bạn đã ôn vững câu này ở mức Sắp thuộc. Bạn có muốn gỡ khỏi sổ tay câu sai để danh sách gọn hơn không?',
        confirmLabel: 'Gỡ khỏi sổ tay',
        cancelLabel: 'Hủy',
        triggerEl,
        onConfirm: () => {
          ExamStorage.updateWrongQuestion(current.key, {
            box: 2,
            nextReviewAt: Date.now() + 3 * 86400000
          });
          ExamStorage.removeWrongQuestion(current.key);
          const after = getFilteredWrongBook(getOrderedFlashcards());
          const idx = after.findIndex(x => x.key === nextKey);
          flashcardIndex = idx >= 0 ? idx : 0;
          flashcardFlipped = false;
          renderWrongBookPage();
          const dueAfter = ExamStorage.getWrongBook().filter(isWrongDue).length;
          if (!(dueBefore > 0 && dueAfter === 0 && maybeTriggerDailyVoucher('flashcards'))) {
            notify('Đã gỡ câu đã thuộc khỏi sổ tay.', 5500, {
              label: 'Hoàn tác',
              onClick: () => {
                ExamStorage.restoreWrongQuestion({ ...snapshot, box: 2 });
                renderWrongBookPage();
                notify('Đã khôi phục câu hỏi về sổ tay.');
              }
            });
          }
        },
        onCancel: () => {
          renderWrongBookPage();
        }
      });
      return;
    }

    ExamStorage.updateWrongQuestion(current.key, {
      box: nextBox,
      nextReviewAt: Date.now() + delayDays * 86400000
    });
    flashcardFlipped = false;
    const reordered = getFilteredWrongBook(getOrderedFlashcards());
    const nextIdx = reordered.findIndex(x => x.key === nextKey);
    flashcardIndex = nextIdx >= 0 ? nextIdx : 0;
    renderWrongBookPage();
    const dueAfter = ExamStorage.getWrongBook().filter(isWrongDue).length;
    if (!(dueBefore > 0 && dueAfter === 0 && maybeTriggerDailyVoucher('flashcards'))) {
      notify('Tốt lắm! Đã chuyển thẻ sang Đang nhớ (ôn lại sau 1 ngày).');
    }
  }

  function appendWrongBookCards(list, items) {
    list.replaceChildren();
    items.forEach((item, idx) => {
      const card = document.createElement('article');
      card.className = 'review-card is-wrong';
      const box = Math.min(2, Math.max(0, Number(item.box) || 0));

      const topRow = document.createElement('div');
      topRow.className = 'wrong-card-head';
      const badge = document.createElement('span');
      badge.className = `leitner-badge box-${box}`;
      badge.textContent = leitnerBoxLabel(box);
      topRow.append(badge);
      if (isWrongDue(item)) {
        const due = document.createElement('span');
        due.className = 'due-tag';
        due.textContent = 'Đến hạn';
        topRow.append(due);
      }

      const h = document.createElement('h3');
      h.textContent = item.text;

      const meta = document.createElement('p');
      meta.className = 'exam-meta';
      meta.textContent = `${item.examTitle || 'Đề thi'} · ${item.topic || 'Tổng hợp'} · Sai ${item.wrongCount || 1} lần · ${formatDateTime(item.lastWrongAt)}`;

      const answer = document.createElement('p');
      answer.className = 'review-answer';
      answer.textContent = `Đáp án đúng: ${letters[item.answerIndex]}. ${item.options[item.answerIndex]}`;

      card.append(topRow, h, meta, answer);
      if (item.explanation) {
        const details = document.createElement('details');
        details.className = 'review-details';
        const summary = document.createElement('summary');
        summary.textContent = 'Xem giải thích';
        const exp = document.createElement('p');
        exp.className = 'explanation';
        exp.textContent = item.explanation;
        details.append(summary, exp);
        card.append(details);
      }

      const actions = document.createElement('div');
      actions.className = 'review-card-actions';
      const qNumMatch = String(item.questionId || '').match(/\d+/);
      const qNum = qNumMatch ? Number(qNumMatch[0]) : idx + 1;
      const askBtn = safeButton('? Hỏi Toàn', 'button subtle compact ask-toan-btn', ev => {
        openAskToan(item.examTitle || 'Sổ tay câu sai', qNum, item.text, ev.currentTarget);
      });
      actions.append(
        safeButton('Ôn lại câu này', 'button secondary compact', () => startWrongBookPractice([item])),
        askBtn,
        safeButton('Sao chép', 'text-button', () => copyQuestionText(item, true)),
        safeButton('Xóa', 'text-button', () => deleteWrongWithUndo(item))
      );
      card.append(actions);
      list.append(card);
    });
  }

  function renderWrongBookFilters(allItems) {
    const bar = $('wrong-filter-bar');
    if (!bar) return;
    bar.classList.toggle('hidden', allItems.length === 0);
    if (!allItems.length) return;

    const topics = ['all', ...new Set(allItems.map(i => i.topic || 'Tổng hợp'))];
    if (!topics.includes(wrongTopicFilter)) wrongTopicFilter = 'all';
    const sel = $('wrong-topic-filter');
    if (sel) {
      sel.replaceChildren(...topics.map(t => {
        const opt = document.createElement('option');
        opt.value = t;
        opt.textContent = t === 'all' ? 'Mọi chủ đề' : t;
        return opt;
      }));
      sel.value = wrongTopicFilter;
    }

    const chipDefs = [
      { id: 'all', label: `Tất cả (${allItems.length})` },
      { id: 'due', label: `Đến hạn (${allItems.filter(isWrongDue).length})` },
      { id: '0', label: `Mới sai (${allItems.filter(i => (i.box || 0) === 0).length})` },
      { id: '1', label: `Đang nhớ (${allItems.filter(i => (i.box || 0) === 1).length})` },
      { id: '2', label: `Sắp thuộc (${allItems.filter(i => (i.box || 0) >= 2).length})` }
    ];
    const holder = $('wrong-filter-chips');
    if (holder) {
      holder.replaceChildren(...chipDefs.map(def => {
        const active = wrongBoxFilter === def.id;
        const b = safeButton(def.label, 'filter-chip' + (active ? ' active' : ''), () => {
          wrongBoxFilter = def.id;
          flashcardIndex = 0;
          flashcardFlipped = false;
          renderWrongBookPage();
        });
        b.setAttribute('aria-pressed', active ? 'true' : 'false');
        return b;
      }));
    }
  }

  function setWrongBookMode(mode) {
    wrongBookMode = mode === 'flashcard' ? 'flashcard' : 'list';
    flashcardFlipped = false;
    document.querySelectorAll('[data-wrong-mode]').forEach(btn => {
      const active = btn.dataset.wrongMode === wrongBookMode;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-pressed', active ? 'true' : 'false');
    });
    renderWrongBookPage();
  }

  function renderWrongBookPage() {
    const allItems = ExamStorage.getWrongBook().slice().reverse();
    const dueCount = allItems.filter(isWrongDue).length;
    text('wrong-book-summary', `${allItems.length} câu cần ôn${dueCount > 0 ? ` · ${dueCount} đến hạn` : ''}`);
    $('clear-wrong-book').disabled = allItems.length === 0;
    const printWrongBtn = $('print-wrong-book');
    if (printWrongBtn) printWrongBtn.disabled = allItems.length === 0;
    const modeSwitch = $('wrong-mode-switch');
    if (modeSwitch) modeSwitch.classList.toggle('hidden', allItems.length === 0);

    renderWrongBookFilters(allItems);
    const filtered = getFilteredWrongBook(allItems);
    const retryBtn = $('retry-wrong-book');
    if (retryBtn) {
      retryBtn.disabled = filtered.length === 0;
      retryBtn.textContent = filtered.length > 0 ? `Ôn lại (${filtered.length} câu)` : 'Ôn lại (0 câu)';
    }
    const list = $('wrong-book-list');
    list.classList.remove('is-print-fallback');
    $('wrong-book-empty').classList.toggle('hidden', allItems.length > 0);
    const filteredEmpty = $('wrong-filtered-empty');
    if (filteredEmpty) filteredEmpty.classList.toggle('hidden', !(allItems.length > 0 && filtered.length === 0));

    list.classList.toggle('hidden', wrongBookMode === 'flashcard' || filtered.length === 0);

    if (wrongBookMode === 'flashcard' && filtered.length > 0) {
      list.replaceChildren();
      renderFlashcard();
      return;
    }
    const wrap = $('wrong-book-flashcard');
    if (wrap) wrap.classList.add('hidden');

    appendWrongBookCards(list, filtered);
  }

  function exportExam(e) {
    const blob = new Blob([JSON.stringify(e, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = e.id + '.json';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  function deleteExam(id, triggerEl) {
    openConfirmDialog({
      eyebrow: 'XÁC NHẬN XÓA',
      title: 'Xóa đề tự nhập?',
      message: 'Bộ đề tự nhập này sẽ bị xóa khỏi thiết bị của bạn.',
      confirmLabel: 'Xóa bộ đề',
      cancelLabel: 'Hủy',
      triggerEl,
      onConfirm: () => {
        const custom = ExamStorage.getCustomExams().filter(e => e.id !== id);
        if (!ExamStorage.saveCustomExams(custom)) return;
        exams = exams.filter(e => e.id !== id);
        const draft = ExamStorage.getDraft();
        if (draft && draft.examId === id) {
          stopClock();
          session = null;
          ExamStorage.clearDraft();
        }
        renderDashboard();
        notify('Đã xóa bộ đề tự nhập.');
      }
    });
  }

  function clearAllUserData(triggerEl) {
    openConfirmDialog({
      eyebrow: 'CẢNH BÁO',
      title: 'Xóa toàn bộ dữ liệu?',
      message: 'Sẽ xóa lịch sử làm bài, bài làm dở, sổ tay câu sai, điểm gần nhất và các đề tự nhập. Giao diện sáng/tối và cỡ chữ được giữ nguyên.',
      confirmLabel: 'Xóa tất cả',
      cancelLabel: 'Hủy',
      triggerEl,
      onConfirm: () => {
        stopClock();
        session = null;
        lastResult = null;
        sourceExam = null;
        pendingExpiredDraft = null;
        ExamStorage.clearAll();
        exams = exams.filter(e => !e.custom);
        renderHistoryPage();
        renderDashboard();
        notify('Đã xóa toàn bộ dữ liệu học tập.');
        showPage('dashboard');
      }
    });
  }

  function downloadJson(filename, value) {
    const url = URL.createObjectURL(new Blob([JSON.stringify(value, null, 2)], { type: 'application/json' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function exportBackup() {
    downloadJson('examlab-backup-' + new Date().toISOString().slice(0, 10) + '.json', {
      format: 'examlab-backup',
      version: 1,
      exportedAt: new Date().toISOString(),
      history: ExamStorage.getHistory(),
      customExams: ExamStorage.getCustomExams(),
      lastResults: ExamStorage.getLastResults(),
      wrongBook: ExamStorage.getWrongBook(),
      studyGoal: ExamStorage.getStudyGoal()
    });
    notify('Đã tải file sao lưu.');
  }

  function sanitizeSummaryEntry(item, fallbackExamId = '') {
    if (!item || typeof item !== 'object' || Array.isArray(item)) return null;
    const total = Number(item.total);
    const correct = Number(item.correct);
    const score10 = Number(item.score10);
    if (!Number.isFinite(total) || total < 0 || !Number.isFinite(correct) || correct < 0 || !Number.isFinite(score10)) {
      return null;
    }
    const clampedTotal = Math.floor(total);
    const clampedCorrect = Math.min(clampedTotal, Math.floor(correct));
    const rawWrong = Number(item.wrong);
    const rawBlank = Number(item.blank);
    const wrong = Number.isFinite(rawWrong) && rawWrong >= 0 ? Math.min(clampedTotal - clampedCorrect, Math.floor(rawWrong)) : Math.max(0, clampedTotal - clampedCorrect);
    const blank = Number.isFinite(rawBlank) && rawBlank >= 0 ? Math.min(clampedTotal - clampedCorrect - wrong, Math.floor(rawBlank)) : Math.max(0, clampedTotal - clampedCorrect - wrong);
    const finishedAt = Number(item.finishedAt);
    const elapsedMs = Number(item.elapsedMs);
    const flagged = Number(item.flagged);
    return {
      examId: typeof item.examId === 'string' && item.examId ? item.examId : fallbackExamId,
      examTitle: typeof item.examTitle === 'string' && item.examTitle.trim() ? item.examTitle.trim() : 'Bài thi',
      mode: item.mode === 'practice' ? 'practice' : 'exam',
      score10: Math.min(10, Math.max(0, Math.round(score10 * 100) / 100)),
      correct: clampedCorrect,
      wrong,
      blank,
      total: clampedTotal,
      flagged: Number.isFinite(flagged) && flagged >= 0 ? Math.floor(flagged) : 0,
      elapsedMs: Number.isFinite(elapsedMs) && elapsedMs >= 0 ? Math.floor(elapsedMs) : 0,
      finishedAt: Number.isFinite(finishedAt) && finishedAt > 0 ? Math.floor(finishedAt) : Date.now(),
      ...(item.isSubsetPractice ? { isSubsetPractice: true } : {})
    };
  }

  async function restoreBackup(file) {
    if (!file) return;
    if (file.size > 20 * 1024 * 1024) throw Error('Tệp sao lưu vượt quá 20 MB.');
    const backup = JSON.parse(await file.text());
    if (!backup || backup.format !== 'examlab-backup' || backup.version !== 1 || !Array.isArray(backup.history) || !Array.isArray(backup.customExams)) {
      throw Error('Tệp không đúng định dạng bản sao lưu ExamLab.');
    }

    const currentExams = ExamStorage.getCustomExams();
    const byId = new Map(currentExams.map(item => [item.id, item]));
    const accepted = [];
    for (let i = 0; i < backup.customExams.length; i += 1) {
      const candidate = backup.customExams[i];
      if (!ExamParser.validateExam(candidate).ok) continue;
      const copy = JSON.parse(JSON.stringify(candidate));
      if (byId.has(copy.id)) {
        if (JSON.stringify(byId.get(copy.id)) === JSON.stringify(copy)) continue;
        copy.id = copy.id + '-import-' + Date.now() + '-' + i;
      }
      byId.set(copy.id, copy);
      accepted.push(copy);
    }
    const nextExams = currentExams.concat(accepted);

    const validHistory = backup.history.map(item => sanitizeSummaryEntry(item)).filter(Boolean);
    const historyMap = new Map(
      ExamStorage.getHistory().map(item => [
        `${item.examId || item.examTitle || ''}|${item.finishedAt || ''}|${item.score10 || 0}|${item.correct || 0}|${item.total || 0}`,
        item
      ])
    );
    validHistory.forEach(item => {
      historyMap.set(
        `${item.examId || item.examTitle || ''}|${item.finishedAt || ''}|${item.score10 || 0}|${item.correct || 0}|${item.total || 0}`,
        item
      );
    });
    const nextHistory = Array.from(historyMap.values()).slice(-100);

    if (!ExamStorage.saveCustomExams(nextExams)) throw Error('Không đủ bộ nhớ để khôi phục đề.');
    if (!ExamStorage.setHistory(nextHistory)) {
      ExamStorage.saveCustomExams(currentExams);
      throw Error('Không đủ bộ nhớ để khôi phục lịch sử.');
    }

    if (backup.lastResults && typeof backup.lastResults === 'object' && !Array.isArray(backup.lastResults)) {
      const nextLastResults = { ...ExamStorage.getLastResults() };
      Object.entries(backup.lastResults).forEach(([examId, entry]) => {
        if (typeof examId !== 'string' || !examId.trim()) return;
        const clean = sanitizeSummaryEntry(entry, examId);
        if (clean) nextLastResults[examId] = clean;
      });
      ExamStorage.setLastResults(nextLastResults);
    }
    if (Array.isArray(backup.wrongBook) && backup.wrongBook.length) {
      const existingWrong = ExamStorage.getWrongBook();
      const wrongMap = new Map(existingWrong.map(item => [item.key, item]));
      backup.wrongBook.forEach(item => {
        if (!item || typeof item !== 'object' || typeof item.key !== 'string') return;
        const prev = wrongMap.get(item.key);
        if (prev) {
          wrongMap.set(item.key, {
            ...prev,
            ...item,
            wrongCount: Math.max(Number(prev.wrongCount) || 1, Number(item.wrongCount) || 1)
          });
        } else {
          wrongMap.set(item.key, { ...item, wrongCount: Number(item.wrongCount) || 1 });
        }
      });
      ExamStorage.saveWrongBook(Array.from(wrongMap.values()));
    }
    if (backup.studyGoal && typeof backup.studyGoal === 'object' && !Array.isArray(backup.studyGoal)) {
      const currGoal = ExamStorage.getStudyGoal();
      const incoming = backup.studyGoal;
      const mergedDone = { ...currGoal.dailyDone };
      if (incoming.dailyDone && typeof incoming.dailyDone === 'object' && !Array.isArray(incoming.dailyDone)) {
        Object.keys(incoming.dailyDone).forEach(k => {
          const val = Math.floor(Number(incoming.dailyDone[k]));
          if (Number.isFinite(val) && val > 0) {
            mergedDone[k] = Math.max(mergedDone[k] || 0, val);
          }
        });
      }
      const incDate = typeof incoming.lastActiveDate === 'string' ? incoming.lastActiveDate : '';
      const pickIncoming = incDate > currGoal.lastActiveDate;
      ExamStorage.setStudyGoal({
        dailyTarget: Number(incoming.dailyTarget) || currGoal.dailyTarget,
        dailyDone: mergedDone,
        streak: pickIncoming ? Math.max(0, Math.floor(Number(incoming.streak) || 0)) : currGoal.streak,
        lastActiveDate: pickIncoming ? incDate : currGoal.lastActiveDate
      });
    }

    exams = exams.filter(item => !item.custom).concat(nextExams);
    renderDashboard();
    notify(`Khôi phục xong: ${accepted.length} đề mới, ${validHistory.length} lượt thi đã gộp.`);
  }

  function importExam(exam) {
    const v = ExamParser.validateExam(exam);
    if (!v.ok) throw Error(v.errors.slice(0, 3).join(' '));
    exam.custom = true;
    if (exams.some(e => e.id === exam.id)) exam.id = 'custom-' + Date.now();
    const list = ExamStorage.getCustomExams();
    list.push(exam);
    if (!ExamStorage.saveCustomExams(list)) throw Error('Bộ nhớ thiết bị không đủ.');
    exams.push(exam);
    renderDashboard();
    notify('Đã thêm đề vào thư viện.');
    closeDialog(true);
  }

  function formatSkippedSummary(skipped) {
    if (!Array.isArray(skipped) || !skipped.length) return '';
    const shown = skipped.slice(0, 3).map(s => `${s.label} (${s.reason})`).join('; ');
    return skipped.length > 3 ? `${shown}; và ${skipped.length - 3} câu khác` : shown;
  }

  function goPrevQuestion() {
    if (!session) return;
    const next = Math.max(0, (session.currentIndex || 0) - 1);
    if (next === (session.currentIndex || 0)) return;
    session.currentIndex = next;
    saveDraft();
    renderQuestion();
  }

  function goNextQuestion() {
    if (!session) return;
    const next = Math.min(session.questions.length - 1, (session.currentIndex || 0) + 1);
    if (next === (session.currentIndex || 0)) return;
    session.currentIndex = next;
    saveDraft();
    renderQuestion();
  }

  function toggleFlagCurrent() {
    if (!session) return;
    ExamEngine.toggleFlag(session, session.currentIndex || 0);
    saveDraft();
    renderQuestion();
  }

  // Theme & Font initialization
  function syncThemeMeta(theme) {
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.content = theme === 'dark' ? '#0E1120' : '#F6F7FB';
  }
  function syncThemeButton(theme) {
    const label = theme === 'dark' ? 'Chuyển sang giao diện sáng' : 'Chuyển sang giao diện tối';
    document.querySelectorAll('#theme-toggle, #exam-theme-toggle').forEach(btn => {
      btn.setAttribute('aria-label', label);
      btn.setAttribute('title', label);
    });
  }
  function handleThemeToggle() {
    const dark = document.documentElement.dataset.theme !== 'dark';
    const next = dark ? 'dark' : 'light';
    document.documentElement.dataset.theme = next;
    ExamStorage.setTheme(next);
    syncThemeMeta(next);
    syncThemeButton(next);
    renderStats();
    ExamCharts.redraw();
  }
  document.querySelectorAll('#theme-toggle, #exam-theme-toggle').forEach(btn => {
    btn.addEventListener('click', handleThemeToggle);
  });
  const brandLink = document.querySelector('.brand');
  if (brandLink) {
    brandLink.addEventListener('click', ev => {
      ev.preventDefault();
      showPage('dashboard');
    });
  }
  const initTheme = ExamStorage.getTheme();
  document.documentElement.dataset.theme = initTheme;
  syncThemeMeta(initTheme);
  syncThemeButton(initTheme);
  document.documentElement.style.setProperty('--question-scale', ExamStorage.getFontSize());

  // Mode card selection sync (avoids stale :has(:checked) border on mobile WebKit)
  document.querySelectorAll('input[name="mode"]').forEach(radio => {
    radio.addEventListener('change', syncModeCards);
  });
  syncModeCards();

  // Hero quick-start: 5 random questions in Practice mode (isSubsetPractice: true)
  const heroQuickStartBtn = $('hero-quick-start');
  if (heroQuickStartBtn) {
    heroQuickStartBtn.addEventListener('click', async () => {
      if (!exams.length) {
        notify('Chưa có bộ đề nào để khởi động.');
        return;
      }
      const hist = ExamStorage.getHistory();
      let target = null;
      for (let i = hist.length - 1; i >= 0; i -= 1) {
        const entry = hist[i];
        if (entry && entry.examId) {
          const found = exams.find(e => e.id === entry.examId);
          if (found) { target = found; break; }
        }
      }
      if (!target) {
        target = exams.find(e => normalizeVi(e.category).includes('thue') || normalizeVi(e.id).includes('thue')) || exams[0];
      }
      const prevLabel = heroQuickStartBtn.textContent;
      heroQuickStartBtn.disabled = true;
      heroQuickStartBtn.textContent = 'Đang chuẩn bị đề...';
      try {
        const loaded = await ensureExamLoaded(target);
        const limit = Math.min(5, loaded.questions.length);
        const baseLabel = (loaded.category || loaded.title || 'Tổng hợp')
          .replace(/\s*\(\d+\s*câu\)\s*$/i, '')
          .trim();
        const quickTitle = `Khởi động nhanh · ${baseLabel}`;
        startExam({ ...loaded, title: quickTitle }, {
          mode: 'practice',
          sourceExam: loaded,
          isSubsetPractice: true,
          shuffleQuestions: true,
          shuffleAnswers: true,
          limit,
          durationMinutes: 5
        });
      } catch (err) {
        notify(err && err.message ? err.message : 'Không thể tải bộ đề khởi động.');
      } finally {
        heroQuickStartBtn.disabled = false;
        heroQuickStartBtn.textContent = prevLabel;
      }
    });
  }

  // Dashboard filters (debounced, diacritic-insensitive search)
  $('search-input').addEventListener('input', () => {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(renderDashboard, 180);
  });
  $('difficulty-filter').addEventListener('change', renderDashboard);
  $('clear-filters').addEventListener('click', () => {
    $('search-input').value = '';
    $('difficulty-filter').value = 'all';
    category = 'Tất cả';
    renderDashboard();
  });
  $('chart-empty-cta').addEventListener('click', ev => {
    if (exams.length) setupExam(exams[0], ev.currentTarget);
  });

  // Dashboard navigation
  $('open-import').addEventListener('click', ev => {
    resetImportModal();
    openDialog('import-modal', ev.currentTarget);
  });
  $('open-history').addEventListener('click', () => showPage('history-page'));
  $('open-wrong-book').addEventListener('click', () => showPage('wrong-book-page'));
  $('history-home').addEventListener('click', () => showPage('dashboard'));
  $('wrong-home').addEventListener('click', () => showPage('dashboard'));
  $('clear-all-data').addEventListener('click', ev => clearAllUserData(ev.currentTarget));
  $('retry-wrong-book').addEventListener('click', () => {
    const filtered = getFilteredWrongBook(ExamStorage.getWrongBook().slice().reverse());
    if (!filtered.length) return;
    startWrongBookPractice(filtered);
  });
  const printWrongBtn = $('print-wrong-book');
  if (printWrongBtn) {
    printWrongBtn.addEventListener('click', () => {
      const list = $('wrong-book-list');
      const items = getFilteredWrongBook(ExamStorage.getWrongBook().slice().reverse());
      if (list && items.length) {
        appendWrongBookCards(list, items);
        list.classList.add('is-print-fallback');
      }
      window.print();
    });
  }
  const wrongTopicSel = $('wrong-topic-filter');
  if (wrongTopicSel) {
    wrongTopicSel.addEventListener('change', () => {
      wrongTopicFilter = wrongTopicSel.value || 'all';
      flashcardIndex = 0;
      flashcardFlipped = false;
      renderWrongBookPage();
    });
  }
  const wrongClearFiltersBtn = $('wrong-clear-filters');
  if (wrongClearFiltersBtn) {
    wrongClearFiltersBtn.addEventListener('click', () => {
      wrongBoxFilter = 'all';
      wrongTopicFilter = 'all';
      flashcardIndex = 0;
      flashcardFlipped = false;
      renderWrongBookPage();
    });
  }
  const flashcardCopyBtn = $('flashcard-copy');
  if (flashcardCopyBtn) {
    flashcardCopyBtn.addEventListener('click', () => {
      const items = getFilteredWrongBook(getOrderedFlashcards());
      if (items[flashcardIndex]) copyQuestionText(items[flashcardIndex], true);
    });
  }
  const flashcardAskBtn = $('flashcard-ask-toan');
  if (flashcardAskBtn) {
    flashcardAskBtn.addEventListener('click', ev => {
      const items = getFilteredWrongBook(getOrderedFlashcards());
      const item = items[flashcardIndex];
      if (!item) return;
      const qNumMatch = String(item.questionId || '').match(/\d+/);
      const qNum = qNumMatch ? Number(qNumMatch[0]) : flashcardIndex + 1;
      openAskToan(item.examTitle || 'Sổ tay câu sai', qNum, item.text, ev.currentTarget);
    });
  }
  const copyExamQBtn = $('copy-question');
  if (copyExamQBtn) {
    copyExamQBtn.addEventListener('click', () => {
      if (!session) return;
      const q = session.questions[session.currentIndex || 0];
      const includeAns = session.mode === 'practice' && session.answers[session.currentIndex || 0] !== undefined;
      copyQuestionText(q, includeAns);
    });
  }
  const askExamBtn = $('ask-toan-exam');
  if (askExamBtn) {
    askExamBtn.addEventListener('click', ev => {
      if (!session) return;
      const idx = session.currentIndex || 0;
      const q = session.questions[idx];
      if (!q) return;
      const origTitle = (sourceExam && sourceExam.title) || session.examTitle || 'Đề ôn tập';
      openAskToan(origTitle, idx + 1, q.text, ev.currentTarget);
    });
  }
  const timerToggleEl = $('timer');
  if (timerToggleEl) {
    const togglePracticeTimer = () => {
      if (!session || session.mode !== 'practice') return;
      practiceTimerHidden = !practiceTimerHidden;
      syncTimerModeAttributes(true);
      timerToggleEl.textContent = formatPracticeElapsedLabel(session);
    };
    timerToggleEl.addEventListener('click', togglePracticeTimer);
    timerToggleEl.addEventListener('keydown', ev => {
      if (!session || session.mode !== 'practice') return;
      if (ev.key === 'Enter' || ev.key === ' ') {
        ev.preventDefault();
        ev.stopPropagation();
        togglePracticeTimer();
      }
    });
  }
  const printResultsBtn = $('print-results');
  if (printResultsBtn) printResultsBtn.addEventListener('click', () => window.print());

  // Print fallback: ensure wrong-book prints neatly even when user hits Ctrl+P on Flashcard mode
  window.addEventListener('beforeprint', () => {
    if ($('wrong-book-page').classList.contains('active')) {
      const list = $('wrong-book-list');
      const items = getFilteredWrongBook(ExamStorage.getWrongBook().slice().reverse());
      if (list && items.length && wrongBookMode === 'flashcard') {
        appendWrongBookCards(list, items);
        list.classList.add('is-print-fallback');
      }
    }
  });
  window.addEventListener('afterprint', () => {
    if ($('wrong-book-page').classList.contains('active')) {
      renderWrongBookPage();
    }
  });

  // Live online / offline status pill
  window.addEventListener('online', syncConnectionStatus);
  window.addEventListener('offline', syncConnectionStatus);
  syncConnectionStatus();

  // Flashcard horizontal touch swipe (left -> next, right -> prev)
  const fcStage = $('flashcard-stage');
  let fcJustSwiped = false;
  let fcJustSwipedTimer = null;
  if (fcStage) {
    let fcTouch = null;
    fcStage.addEventListener('touchstart', ev => {
      const el = ev.target && ev.target.nodeType === 1 ? ev.target : null;
      if (ev.touches.length !== 1 || !el || el.closest('button')) { fcTouch = null; return; }
      fcTouch = { x: ev.touches[0].clientX, y: ev.touches[0].clientY, t: Date.now() };
    }, { passive: true });
    fcStage.addEventListener('touchmove', ev => {
      if (ev.touches.length > 1) fcTouch = null;
    }, { passive: true });
    fcStage.addEventListener('touchend', ev => {
      if (!fcTouch || !ev.changedTouches || !ev.changedTouches.length || ev.touches.length > 0) { fcTouch = null; return; }
      const dx = ev.changedTouches[0].clientX - fcTouch.x;
      const dy = ev.changedTouches[0].clientY - fcTouch.y;
      const dt = Date.now() - fcTouch.t;
      fcTouch = null;
      if (dt > SWIPE_CONFIG.maxDt || Math.abs(dx) < SWIPE_CONFIG.minDx || Math.abs(dx) < Math.abs(dy) * SWIPE_CONFIG.ratio) return;
      fcJustSwiped = true;
      clearTimeout(fcJustSwipedTimer);
      fcJustSwipedTimer = setTimeout(() => { fcJustSwiped = false; }, 320);
      const items = getFilteredWrongBook(getOrderedFlashcards());
      if (items.length <= 1) return;
      flashcardFlipped = false;
      flashcardIndex += dx < 0 ? 1 : -1;
      renderFlashcard();
    }, { passive: true });
    fcStage.addEventListener('touchcancel', () => { fcTouch = null; }, { passive: true });
  }
  document.querySelectorAll('[data-wrong-mode]').forEach(btn => {
    btn.addEventListener('click', () => setWrongBookMode(btn.dataset.wrongMode));
  });
  const flipBtn = $('flashcard-flip-btn');
  if (flipBtn) flipBtn.addEventListener('click', () => setFlashcardFlipped(!flashcardFlipped));
  const unflipBtn = $('flashcard-unflip-btn');
  if (unflipBtn) unflipBtn.addEventListener('click', () => setFlashcardFlipped(false));
  const fcFront = $('flashcard-front');
  if (fcFront) {
    fcFront.addEventListener('click', ev => {
      if (fcJustSwiped) return;
      if (ev.target && ev.target.nodeType === 1 && ev.target.closest('button')) return;
      setFlashcardFlipped(true);
    });
  }
  const fcForgot = $('flashcard-forgot');
  if (fcForgot) fcForgot.addEventListener('click', handleFlashcardForgot);
  const fcKnown = $('flashcard-known');
  if (fcKnown) fcKnown.addEventListener('click', ev => handleFlashcardKnown(ev.currentTarget));
  const fcPrev = $('flashcard-prev');
  if (fcPrev) {
    fcPrev.addEventListener('click', () => {
      flashcardFlipped = false;
      flashcardIndex -= 1;
      renderFlashcard();
    });
  }
  const fcNext = $('flashcard-next');
  if (fcNext) {
    fcNext.addEventListener('click', () => {
      flashcardFlipped = false;
      flashcardIndex += 1;
      renderFlashcard();
    });
  }
  $('clear-wrong-book').addEventListener('click', ev => {
    openConfirmDialog({
      eyebrow: 'XÁC NHẬN',
      title: 'Xóa toàn bộ sổ tay câu sai?',
      message: 'Tất cả câu sai đã lưu sẽ bị xóa khỏi thiết bị.',
      confirmLabel: 'Xóa tất cả',
      cancelLabel: 'Hủy',
      triggerEl: ev.currentTarget,
      onConfirm: () => {
        ExamStorage.clearWrongBook();
        renderWrongBookPage();
        renderDashboard();
        notify('Đã xóa sổ tay câu sai.');
      }
    });
  });

  // Centralized dialog listeners
  document.querySelectorAll('[data-close-modal]').forEach(b => b.addEventListener('click', () => closeDialog(true)));
  $('modal-backdrop').addEventListener('click', e => {
    if (e.target === $('modal-backdrop')) closeDialog(true);
  });
  dialogIds.forEach(id => {
    const el = $(id);
    if (el) el.addEventListener('click', e => e.stopPropagation());
  });
  $('action-cancel').addEventListener('click', () => {
    closeDialog(true);
  });
  $('action-confirm').addEventListener('click', () => {
    const cb = actionConfirmHandler;
    closeDialog(false, { skipCancel: true });
    if (cb) cb();
  });

  // Setup stepper & presets
  $('setup-count-dec').addEventListener('click', () => {
    if (!activeExam) return;
    const max = Math.max(1, getExamQuestionCount(activeExam));
    const next = Math.max(1, (Number($('setup-count').value) || max) - 1);
    $('setup-count').value = next;
    syncSetupPresets(max);
  });
  $('setup-count-inc').addEventListener('click', () => {
    if (!activeExam) return;
    const max = Math.max(1, getExamQuestionCount(activeExam));
    const next = Math.min(max, (Number($('setup-count').value) || 0) + 1);
    $('setup-count').value = next;
    syncSetupPresets(max);
  });
  $('setup-count').addEventListener('input', () => {
    if (activeExam) syncSetupPresets(Math.max(1, getExamQuestionCount(activeExam)));
  });
  document.querySelectorAll('[data-preset-count]').forEach(btn => {
    btn.addEventListener('click', () => {
      if (!activeExam) return;
      const max = Math.max(1, getExamQuestionCount(activeExam));
      const val = btn.dataset.presetCount;
      $('setup-count').value = val === 'all' ? max : Math.min(max, Number(val) || max);
      syncSetupPresets(max);
    });
  });

  // Setup & Start exam (lazy-loads question JSON on demand)
  $('start-exam').addEventListener('click', async () => {
    if (!activeExam) return;
    const requestedExam = activeExam;
    const btn = $('start-exam');
    const prevLabel = btn.textContent;
    btn.disabled = true;
    btn.textContent = 'Đang tải đề...';
    try {
      const loaded = await ensureExamLoaded(requestedExam);
      if (activeExam !== requestedExam || activeDialogId !== 'setup-modal') return;
      const nameInput = $('setup-user-name');
      if (nameInput) {
        ExamStorage.setProfileName(nameInput.value);
        ExamStorage.setUserName(nameInput.value);
      }
      const shareToggle = $('setup-share-results');
      if (shareToggle) {
        ExamStorage.setShareResults(shareToggle.checked);
      }
      const max = loaded.questions.length;
      const mode = document.querySelector('input[name=mode]:checked').value;
      startExam(loaded, {
        mode,
        sourceExam: loaded,
        shuffleQuestions: $('shuffle-questions').checked,
        shuffleAnswers: $('shuffle-answers').checked,
        limit: Math.min(max, Math.max(1, Number($('setup-count').value) || max)),
        durationMinutes: Math.max(1, Number($('setup-duration').value) || loaded.durationMinutes)
      });
    } catch (err) {
      if (activeExam === requestedExam && activeDialogId === 'setup-modal') {
        notify(err && err.message ? err.message : 'Không thể tải dữ liệu đề thi.');
      }
    } finally {
      btn.disabled = false;
      btn.textContent = prevLabel;
    }
  });

  // Resume / Discard / Expired draft handling
  $('resume-btn').addEventListener('click', ev => {
    const d = ExamStorage.getDraft();
    if (!isValidDraft(d) || (exams.length && d.examId !== 'wrong-book' && !exams.some(e => e && e.id === d.examId))) {
      stopClock();
      session = null;
      ExamStorage.clearDraft();
      renderDashboard();
      notify('Bài làm dở thuộc bộ đề cũ đã được dọn.');
      return;
    }

    const isExpired = d.mode !== 'practice' && !d.paused && ExamEngine.remainingMs(d) <= 0;
    if (isExpired) {
      pendingExpiredDraft = d;
      const done = Object.keys(d.answers || {}).length;
      text('expired-summary', `Bài "${d.examTitle}" đã hết thời gian làm bài (${done} / ${d.questions.length} câu đã trả lời).`);
      openDialog('expired-modal', ev.currentTarget);
      return;
    }

    pendingExpiredDraft = null;
    const rawIdx = Math.floor(Number(d.currentIndex));
    d.currentIndex = Number.isFinite(rawIdx) ? Math.max(0, Math.min(d.questions.length - 1, rawIdx)) : 0;
    if (!d.answers || typeof d.answers !== 'object' || Array.isArray(d.answers)) d.answers = {};
    if (!Array.isArray(d.flags)) d.flags = [];
    session = d;
    lastRenderedQuestionIndex = d.currentIndex;
    lastAnsweredCount = Object.keys(d.answers).length;
    practiceTimerHidden = false;
    practiceFeedbackByKey = {};
    const matched = exams.find(e => e.id === (d.sourceExamId || d.examId));
    sourceExam = matched || null;
    activeExam = exams.find(e => e.id === d.examId) || {
      id: d.examId,
      title: d.examTitle,
      questions: d.questions,
      durationMinutes: Math.max(1, Math.round((d.durationMs || 900000) / 60000)),
      category: 'Tự tạo'
    };
    showPage('exam-page');
    startClock();
  });

  $('expired-submit').addEventListener('click', () => {
    const d = pendingExpiredDraft;
    if (!d) { closeDialog(true); return; }
    stopClock();
    const record = buildResultRecord(d);
    persistCompletedResult(record);
    ExamStorage.clearDraft();
    lastResult = record;
    session = null;
    pendingExpiredDraft = null;
    closeDialog(false);
    showPage('results-page');
    notify('Đã nộp bài làm quá giờ.');
  });

  $('expired-retry').addEventListener('click', async () => {
    const d = pendingExpiredDraft;
    if (!d) { closeDialog(true); return; }
    const btn = $('expired-retry');
    const prevLabel = btn.textContent;
    btn.disabled = true;
    btn.textContent = 'Đang tải đề...';
    let base = exams.find(e => e.id === d.examId) || {
      id: d.examId,
      title: d.examTitle,
      category: d.category || 'Tự tạo',
      difficulty: 'Trung bình',
      durationMinutes: Math.max(1, Math.round((d.durationMs || 900000) / 60000)),
      questions: d.questions
    };
    try {
      base = await ensureExamLoaded(base);
    } catch (_) {
      base = { ...base, questions: d.questions };
    } finally {
      btn.disabled = false;
      btn.textContent = prevLabel;
    }
    if (pendingExpiredDraft !== d || activeDialogId !== 'expired-modal') return;
    stopClock();
    ExamStorage.clearDraft();
    pendingExpiredDraft = null;
    startExam(base, {
      mode: d.mode || 'exam',
      sourceExam: base,
      isSubsetPractice: Boolean(d.isSubsetPractice) || d.examId === 'wrong-book',
      durationMinutes: Math.max(1, Math.round((d.durationMs || base.durationMinutes * 60000) / 60000)),
      shuffleQuestions: false,
      shuffleAnswers: false
    });
  });

  $('expired-review').addEventListener('click', () => {
    const d = pendingExpiredDraft;
    if (!d) { closeDialog(true); return; }
    stopClock();
    session = null;
    lastResult = buildResultRecord(d, { previewOnly: true });
    pendingExpiredDraft = null;
    closeDialog(false);
    showPage('results-page');
  });

  $('discard-draft').addEventListener('click', () => {
    stopClock();
    session = null;
    pendingExpiredDraft = null;
    ExamStorage.clearDraft();
    renderDashboard();
    notify('Đã xóa bài làm dở.');
  });

  // Exam room controls
  $('font-smaller').addEventListener('click', () => changeQuestionFont(-0.1));
  $('font-larger').addEventListener('click', () => changeQuestionFont(0.1));
  $('pause-practice').addEventListener('click', () => {
    if (!session || session.mode !== 'practice') return;
    if (session.paused) ExamEngine.resume(session);
    else ExamEngine.pause(session);
    $('pause-practice').textContent = session.paused ? 'Tiếp tục' : 'Tạm dừng';
    $('pause-practice').setAttribute('aria-pressed', session.paused ? 'true' : 'false');
    saveDraft();
  });

  [
    ['prev-question', goPrevQuestion],
    ['desktop-prev', goPrevQuestion],
    ['next-question', goNextQuestion],
    ['desktop-next', goNextQuestion],
    ['flag-question', toggleFlagCurrent],
    ['desktop-flag', toggleFlagCurrent]
  ].forEach(([id, handler]) => {
    const el = $(id);
    if (el) el.addEventListener('click', handler);
  });

  $('open-question-list').addEventListener('click', ev => openSheet(ev.currentTarget));
  $('close-sheet').addEventListener('click', () => closeDialog(true));
  const openGoalBtn = $('open-goal-modal');
  if (openGoalBtn) openGoalBtn.addEventListener('click', ev => openGoalModal(ev.currentTarget));
  document.querySelectorAll('[data-goal-target]').forEach(btn => {
    btn.addEventListener('click', () => {
      pendingGoalTarget = Number(btn.dataset.goalTarget) || 20;
      syncGoalPresets(pendingGoalTarget);
    });
  });
  const saveGoalBtn = $('save-goal');
  if (saveGoalBtn) {
    saveGoalBtn.addEventListener('click', () => {
      ExamStorage.setDailyTarget(pendingGoalTarget);
      renderStudyGoal();
      closeDialog(true);
      notify(`Đã đặt mục tiêu ${pendingGoalTarget} câu/ngày.`);
    });
  }
  const openShortcutsBtn = $('open-shortcuts');
  if (openShortcutsBtn) {
    openShortcutsBtn.addEventListener('click', ev => openDialog('shortcuts-modal', ev.currentTarget));
  }

  // Author feedback mailbox (Google Sheets webhook + compressed image + bug bounty)
  function getFeedbackContext() {
    if (feedbackContextOverride) return feedbackContextOverride;
    if ($('results-page').classList.contains('active') && lastResult) return `Kết quả: ${lastResult.examTitle}`;
    if ($('history-page').classList.contains('active')) return 'Lịch sử làm bài';
    if ($('wrong-book-page').classList.contains('active')) return 'Sổ tay câu sai';
    if ($('exam-page').classList.contains('active') && session) return `Đang làm: ${session.examTitle}`;
    return 'Trang chủ';
  }
  function syncFeedbackMoods(mood) {
    pendingFeedbackMood = mood || 'Nhắn nhủ';
    document.querySelectorAll('[data-feedback-mood]').forEach(btn => {
      const active = btn.dataset.feedbackMood === pendingFeedbackMood;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-pressed', active ? 'true' : 'false');
    });
    const bugHint = $('feedback-bug-hint');
    if (bugHint) bugHint.classList.toggle('hidden', pendingFeedbackMood !== BUG_BOUNTY_MOOD);
  }
  function updateFeedbackCounter() {
    const msgEl = $('feedback-message');
    const countEl = $('feedback-count');
    if (msgEl && countEl) countEl.textContent = `${msgEl.value.length} / 1000`;
    if (msgEl && msgEl.value.trim()) {
      const errEl = $('feedback-error');
      if (errEl) errEl.textContent = '';
    }
  }
  function openFeedbackModal(opts = {}) {
    const senderEl = $('feedback-sender');
    if (senderEl) senderEl.value = ExamStorage.getProfileName();
    const errEl = $('feedback-error');
    if (errEl) errEl.textContent = '';
    feedbackContextOverride = opts.contextOverride || '';
    text('feedback-eyebrow', opts.eyebrow || 'HỘP THƯ GÓP Ý');
    text('feedback-title', opts.title || 'Nhắn cho Toàn');
    text('feedback-context', `Màn hiện tại: ${getFeedbackContext()}`);
    resetFeedbackImage();
    syncFeedbackMoods(opts.mood || 'Nhắn nhủ');
    const msgEl = $('feedback-message');
    if (msgEl) {
      msgEl.value = typeof opts.prefill === 'string' ? opts.prefill.slice(0, 1000) : '';
    }
    updateFeedbackCounter();
    openDialog('feedback-modal', opts.triggerEl);
    if (msgEl && typeof opts.prefill === 'string') {
      setTimeout(() => {
        if (activeDialogId !== 'feedback-modal') return;
        msgEl.focus();
        const end = msgEl.value.length;
        try { msgEl.setSelectionRange(end, end); } catch (_) { /* ignore */ }
      }, 45);
    }
  }
  function shortExamLabel(examTitle) {
    let label = String(examTitle || 'Đề ôn tập')
      .replace(/^ngân hàng câu hỏi trắc nghiệm\s+/i, '')
      .replace(/\s*\([^)]*\)\s*/g, ' ')
      .replace(/\s*[—-]\s*tổng hợp\s*$/i, '')
      .replace(/\s+/g, ' ')
      .trim();
    if (label.length > 22) {
      const cut = label.slice(0, 21);
      const sp = cut.lastIndexOf(' ');
      label = (sp >= 12 ? cut.slice(0, sp) : cut).trim() + '…';
    }
    return label || 'Đề ôn tập';
  }
  function openAskToan(examTitle, questionNumber, questionText, triggerEl) {
    const compact = String(questionText || '').replace(/\s+/g, ' ').trim();
    const shortTitle = shortExamLabel(examTitle);
    const prefix = `${shortTitle} · Câu ${questionNumber}: "`;
    const suffix = '" — ';
    const maxTotal = 70;
    const avail = Math.max(18, maxTotal - prefix.length - suffix.length);
    let snippet = compact;
    if (compact.length > avail) {
      const sliced = compact.slice(0, Math.max(10, avail - 1));
      const cut = sliced.lastIndexOf(' ');
      snippet = (cut >= Math.floor(avail * 0.55) ? sliced.slice(0, cut) : sliced).trim() + '…';
    }
    const prefill = `${prefix}${snippet}${suffix}`;
    openFeedbackModal({
      eyebrow: 'HỎI NHANH VỀ CÂU HỎI',
      title: 'Hỏi Toàn câu này',
      mood: 'Nhắn nhủ',
      prefill,
      contextOverride: `Hỏi câu ${questionNumber} · ${shortTitle}`,
      triggerEl
    });
  }
  function formatBytes(bytes) {
    const b = Number(bytes) || 0;
    if (b < 1024) return `${b} B`;
    if (b < 1024 * 1024) return `${Math.round(b / 1024)} KB`;
    return `${(b / (1024 * 1024)).toFixed(1)} MB`;
  }
  function compressFeedbackImage(file) {
    return new Promise((resolve, reject) => {
      const mime = String((file && file.type) || '').toLowerCase();
      const name = String((file && file.name) || '').toLowerCase();
      const hasImageExt = /\.(jpe?g|png|webp|gif|bmp|heic|heif|avif)$/.test(name);
      if (!file || (mime ? !mime.startsWith('image/') : !hasImageExt)) {
        reject(Error('Tệp này không phải hình ảnh hợp lệ. Bạn chọn ảnh JPG, PNG hoặc WebP nhé.'));
        return;
      }
      if (file.size > 15 * 1024 * 1024) {
        reject(Error('Ảnh gốc hơi lớn (trên 15 MB). Bạn chọn ảnh nhẹ hơn nhé.'));
        return;
      }
      const objectUrl = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => {
        try {
          const MAX_DIM = 960;
          const MAX_BYTES = 240 * 1024;
          const MIN_DIM = 480;
          const QUALITY_STEPS = [0.7, 0.58, 0.46];
          const srcW = img.naturalWidth || img.width || 1;
          const srcH = img.naturalHeight || img.height || 1;
          let maxEdge = Math.min(MAX_DIM, Math.max(srcW, srcH));
          const canvas = document.createElement('canvas');
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            reject(Error('Thiết bị chưa hỗ trợ nén ảnh này. Bạn thử gửi lời nhắn không kèm ảnh nhé.'));
            return;
          }

          let best = null;
          for (let scalePass = 0; scalePass < 4; scalePass++) {
            const scale = Math.min(1, maxEdge / Math.max(srcW, srcH));
            const targetW = Math.max(1, Math.round(srcW * scale));
            const targetH = Math.max(1, Math.round(srcH * scale));
            canvas.width = targetW;
            canvas.height = targetH;
            ctx.fillStyle = '#FFFFFF';
            ctx.fillRect(0, 0, targetW, targetH);
            ctx.drawImage(img, 0, 0, targetW, targetH);

            for (let qIdx = 0; qIdx < QUALITY_STEPS.length; qIdx++) {
              const dataUrl = canvas.toDataURL('image/jpeg', QUALITY_STEPS[qIdx]);
              const commaIdx = dataUrl.indexOf(',');
              const base64 = commaIdx >= 0 ? dataUrl.slice(commaIdx + 1) : '';
              if (!base64) continue;
              const approxBytes = Math.round((base64.length * 3) / 4);
              best = {
                base64,
                mime: 'image/jpeg',
                dataUrl,
                name: file.name || 'anh-chup-man-hinh.jpg',
                bytes: approxBytes
              };
              if (approxBytes <= MAX_BYTES) {
                resolve(best);
                return;
              }
            }
            if (maxEdge <= MIN_DIM) break;
            maxEdge = Math.max(MIN_DIM, Math.round(maxEdge * 0.8));
          }

          if (!best) {
            reject(Error('Không thể nén ảnh này. Bạn thử chọn ảnh khác nhé.'));
            return;
          }
          if (best.bytes > 250 * 1024) {
            reject(Error('Ảnh sau khi nén vẫn lớn hơn 250 KB. Bạn cắt gọn ảnh hoặc chọn ảnh khác nhé.'));
            return;
          }
          resolve(best);
        } catch (_) {
          reject(Error('Không thể xử lý ảnh này. Bạn thử chọn ảnh khác nhé.'));
        } finally {
          URL.revokeObjectURL(objectUrl);
        }
      };
      img.onerror = () => {
        URL.revokeObjectURL(objectUrl);
        reject(Error('Không thể đọc ảnh này. Bạn thử chọn ảnh JPG hoặc PNG khác nhé.'));
      };
      img.src = objectUrl;
    });
  }

  const openFeedbackBtn = $('open-feedback');
  if (openFeedbackBtn) {
    openFeedbackBtn.addEventListener('click', ev => {
      openFeedbackModal({ triggerEl: ev.currentTarget });
    });
  }
  const voucherSaveBtn = $('voucher-save-heart');
  if (voucherSaveBtn) {
    voucherSaveBtn.addEventListener('click', () => closeDialog(true));
  }
  const voucherClaimBtn = $('voucher-claim');
  if (voucherClaimBtn) {
    voucherClaimBtn.addEventListener('click', ev => {
      const claimText = pendingVoucherClaimText || 'Cho mình chốt đơn phần thưởng hôm nay với Toàn nha 💌';
      pendingVoucherClaimText = '';
      openFeedbackModal({
        mood: 'Nhắn nhủ',
        prefill: claimText,
        contextOverride: 'Chốt đơn phần thưởng',
        triggerEl: ev.currentTarget
      });
    });
  }
  const feedbackImageInput = $('feedback-image-input');
  if (feedbackImageInput) {
    feedbackImageInput.addEventListener('change', async ev => {
      const myGen = ++feedbackImageGen;
      const input = ev.target;
      const file = input.files && input.files[0];
      const errEl = $('feedback-error');
      if (!file) return;
      if (errEl) errEl.textContent = '';
      isCompressingFeedbackImage = true;
      setFeedbackSendBusy(true, 'Đang nén ảnh...');
      text('feedback-image-label', 'Đang nén ảnh...');
      try {
        const compressed = await compressFeedbackImage(file);
        if (myGen !== feedbackImageGen) return;
        pendingFeedbackImage = compressed;
        isCompressingFeedbackImage = false;
        setFeedbackSendBusy(false, 'Gửi lời nhắn');
        const thumb = $('feedback-image-thumb');
        if (thumb) thumb.src = compressed.dataUrl;
        text('feedback-image-name', compressed.name);
        text('feedback-image-size', `Đã nén · ${formatBytes(compressed.bytes)}`);
        text('feedback-image-label', 'Đổi ảnh khác');
        const preview = $('feedback-image-preview');
        if (preview) preview.classList.remove('hidden');
      } catch (err) {
        if (myGen !== feedbackImageGen) return;
        resetFeedbackImage();
        if (errEl) errEl.textContent = (err && err.message) || 'Không thể đính kèm ảnh này.';
      }
    });
  }
  const feedbackImageClear = $('feedback-image-clear');
  if (feedbackImageClear) {
    feedbackImageClear.addEventListener('click', () => resetFeedbackImage());
  }
  document.querySelectorAll('[data-feedback-mood]').forEach(btn => {
    btn.addEventListener('click', () => syncFeedbackMoods(btn.dataset.feedbackMood));
  });
  const feedbackMsgEl = $('feedback-message');
  if (feedbackMsgEl) feedbackMsgEl.addEventListener('input', updateFeedbackCounter);
  const sendFeedbackBtn = $('send-feedback');
  if (sendFeedbackBtn) {
    sendFeedbackBtn.addEventListener('click', async () => {
      if (isCompressingFeedbackImage) return;
      const msgEl = $('feedback-message');
      const senderEl = $('feedback-sender');
      const errEl = $('feedback-error');
      const msg = msgEl ? msgEl.value.trim() : '';
      if (!msg) {
        if (errEl) errEl.textContent = 'Vui lòng nhập nội dung lời nhắn trước khi gửi.';
        if (msgEl) msgEl.focus();
        return;
      }
      if (errEl) errEl.textContent = '';
      const sender = senderEl ? senderEl.value.trim() : '';
      if (sender) {
        ExamStorage.setProfileName(sender);
        ExamStorage.setUserName(sender);
      }
      const hadImage = Boolean(pendingFeedbackImage && pendingFeedbackImage.base64);
      const wasBugReport = pendingFeedbackMood === BUG_BOUNTY_MOOD;
      const payload = {
        sender: sender || 'Ẩn danh',
        mood: pendingFeedbackMood,
        message: msg,
        context: getFeedbackContext()
      };
      if (hadImage) {
        payload.imageBase64 = pendingFeedbackImage.base64;
        payload.imageMime = pendingFeedbackImage.mime;
      }
      const prevLabel = sendFeedbackBtn.textContent;
      sendFeedbackBtn.disabled = true;
      sendFeedbackBtn.textContent = hadImage ? 'Đang gửi ảnh...' : 'Đang gửi...';
      try {
        const res = window.ExamTelemetry
          ? await window.ExamTelemetry.sendFeedback(payload)
          : { ok: false, reason: 'unavailable' };
        if (res.ok) {
          if (msgEl) msgEl.value = '';
          resetFeedbackImage();
          syncFeedbackMoods('Nhắn nhủ');
          updateFeedbackCounter();
          closeDialog(!wasBugReport);
          notify(
            res.verified === false
              ? 'Đã chuyển tin nhắn tới Toàn rồi nha 💌'
              : 'Đã gửi tin nhắn tới Toàn rồi nha 💌'
          );
          if (wasBugReport) {
            const today = ExamStorage.getLocalDateKey();
            if (ExamStorage.getBugBountyDate() !== today) {
              ExamStorage.setBugBountyDate(today);
              openVoucherModal({
                eyebrow: BUG_BOUNTY_REWARD.eyebrow,
                title: BUG_BOUNTY_REWARD.title,
                text: BUG_BOUNTY_REWARD.text,
                note: BUG_BOUNTY_REWARD.note,
                claimMessage: `[Săn bug ngày ${today}] Báo cáo lỗi vừa gửi — cho thám tử ghi sổ +1 phần thưởng nhỏ nha Toàn!`
              });
            }
          }
        } else if (res.reason === 'offline') {
          if (errEl) errEl.textContent = 'Bạn đang ngoại tuyến. Hãy kết nối mạng rồi gửi lại nhé.';
        } else if (res.reason === 'timeout') {
          if (errEl) {
            errEl.textContent = hadImage
              ? 'Gửi ảnh quá thời gian (25 giây). Bạn thử lại hoặc bỏ ảnh gửi lời nhắn trước nhé.'
              : 'Kết nối quá thời gian (10 giây). Bạn vui lòng thử gửi lại nhé.';
          }
        } else if (res.reason === 'network') {
          if (errEl) errEl.textContent = 'Không thể kết nối máy chủ. Bạn kiểm tra mạng và thử lại nhé.';
        } else if (res.discordOk === false) {
          if (errEl) errEl.textContent = 'Lời nhắn đã lưu nhưng chưa chuyển được ảnh sang Discord. Toàn sẽ kiểm tra ngay nhé!';
        } else {
          if (errEl) errEl.textContent = 'Chưa gửi được lúc này. Bạn thử lại sau ít phút nhé.';
        }
      } finally {
        sendFeedbackBtn.disabled = false;
        sendFeedbackBtn.textContent = prevLabel;
      }
    });
  }
  document.querySelectorAll('[data-question-filter]').forEach(b => {
    b.addEventListener('click', () => {
      questionFilter = b.dataset.questionFilter;
      renderQuestionGrid();
    });
  });

  $('exit-exam').addEventListener('click', ev => {
    openConfirmDialog({
      eyebrow: 'THOÁT PHÒNG THI',
      title: 'Lưu và thoát bài làm?',
      message: 'Bài làm hiện tại sẽ được lưu để bạn có thể tiếp tục sau.',
      confirmLabel: 'Lưu và thoát',
      cancelLabel: 'Ở lại',
      triggerEl: ev.currentTarget,
      onConfirm: () => {
        saveDraft(true);
        stopClock();
        session = null;
        showPage('dashboard');
      }
    });
  });

  $('submit-exam').addEventListener('click', ev => {
    if (!session) return;
    const done = Object.keys(session.answers).length;
    text('confirm-summary', `Đã làm: ${done} / ${session.questions.length} câu · Bỏ trống: ${session.questions.length - done} · Gắn cờ: ${session.flags.length}`);
    openDialog('confirm-modal', ev.currentTarget);
  });
  $('cancel-submit').addEventListener('click', () => closeDialog(true));
  $('confirm-submit').addEventListener('click', () => finishExam(false));

  // Results controls
  function resolveOriginalExam(result) {
    if (!result) return null;
    return (result.sourceExamId && exams.find(e => e.id === result.sourceExamId))
      || (result.examId && exams.find(e => e.id === result.examId))
      || sourceExam
      || activeExam
      || {
        id: result.examId,
        title: result.examTitle,
        category: 'Ôn tập',
        difficulty: 'Cơ bản',
        durationMinutes: 15,
        questions: result.questions
      };
  }
  $('results-home').addEventListener('click', () => showPage('dashboard'));
  $('results-home-top').addEventListener('click', () => showPage('dashboard'));
  $('retry-all').addEventListener('click', ev => {
    if (!lastResult) return;
    setupExam(resolveOriginalExam(lastResult), ev.currentTarget);
  });
  $('retry-wrong').addEventListener('click', () => {
    if (!lastResult) return;
    const orig = resolveOriginalExam(lastResult);
    const retry = ExamEngine.retryWrong({ ...lastResult, questions: lastResult.questions });
    retry.examId = orig.id;
    retry.examTitle = orig.title;
    retry.category = orig.category;
    startExam(orig, {
      mode: 'practice',
      sourceExam: orig,
      isSubsetPractice: true,
      questions: retry.questions,
      durationMinutes: Math.max(1, Math.ceil(retry.durationMs / 60000))
    });
  });
  $('review-filter').addEventListener('change', renderReview);

  // Import & Backup
  document.querySelectorAll('[data-import-tab]').forEach(b => {
    b.addEventListener('click', () => {
      document.querySelectorAll('[data-import-tab]').forEach(x => x.classList.toggle('active', x === b));
      const isText = b.dataset.importTab === 'text';
      $('file-tab').classList.toggle('hidden', isText);
      $('text-tab').classList.toggle('hidden', !isText);
      const footer = $('import-text-footer');
      if (footer) footer.classList.toggle('hidden', !isText);
      clearImportFeedback();
    });
  });

  $('json-file').addEventListener('change', async e => {
    const input = e.target;
    const file = input.files && input.files[0];
    input.value = '';
    if (!file) return;
    clearImportFeedback();
    try {
      if (file.size > 2 * 1024 * 1024) throw Error('Tệp vượt quá 2 MB. Vui lòng chọn tệp nhỏ hơn.');
      let data;
      try {
        data = JSON.parse(await file.text());
      } catch (_) {
        throw Error('Tệp không phải định dạng JSON hợp lệ. Vui lòng kiểm tra lại.');
      }
      importExam(data);
    } catch (err) {
      showImportError(err && err.message ? err.message : 'Không thể đọc tệp đề thi này. Vui lòng thử lại.');
    }
  });

  $('backup-export').addEventListener('click', exportBackup);
  $('backup-import-trigger').addEventListener('click', () => {
    clearImportFeedback();
    $('backup-file').click();
  });
  $('backup-file').addEventListener('change', async event => {
    clearImportFeedback();
    const file = event.target.files && event.target.files[0];
    if (!file) {
      event.target.value = '';
      return;
    }
    try {
      await restoreBackup(file);
    } catch (error) {
      text('import-message', error.message || 'Không thể đọc tệp sao lưu.');
      $('import-message').classList.remove('hidden');
    } finally {
      event.target.value = '';
    }
  });

  $('download-template').addEventListener('click', () => {
    const sample = {
      id: 'my-exam',
      title: 'Đề mẫu của tôi',
      category: 'Tự tạo',
      difficulty: 'Cơ bản',
      durationMinutes: 15,
      questions: [{
        id: 'q1',
        topic: 'Chủ đề',
        text: 'Nội dung câu hỏi?',
        options: ['Phương án A', 'Phương án B', 'Phương án C', 'Phương án D'],
        answerIndex: 0,
        explanation: 'Giải thích đáp án.'
      }]
    };
    downloadJson('examlab-template.json', sample);
  });

  $('raw-text').addEventListener('input', () => {
    const result = ExamParser.parseRaw($('raw-text').value, { title: 'X' });
    const skipNote = result.skippedCount ? ` · ${result.skippedCount} câu bỏ qua` : '';
    text('parse-preview', `${result.recognized} câu nhận diện${skipNote}`);
    text(
      'parse-error',
      result.skippedCount
        ? `Bỏ qua: ${formatSkippedSummary(result.skipped)}`
        : (result.recognized && !result.ok ? result.errors[0] : '')
    );
  });

  $('import-text').addEventListener('click', () => {
    clearImportFeedback();
    try {
      const parsed = ExamParser.parseRaw($('raw-text').value, { title: $('raw-title').value.trim() || 'Đề tự tạo' });
      if (!parsed.recognized) {
        const reason = parsed.skippedCount ? ` Đã bỏ qua ${parsed.skippedCount} câu: ${formatSkippedSummary(parsed.skipped)}.` : '';
        throw Error(`Chưa nhận diện được câu nào.${reason} Hãy dán theo mẫu: Câu 1: … / A. … / B. … / C. … / D. … / Đáp án: A`);
      }
      if (!parsed.ok) throw Error(parsed.errors[0]);
      importExam(parsed.exam);
      if (parsed.skippedCount) {
        notify(`Đã thêm ${parsed.recognized} câu, bỏ qua ${parsed.skippedCount} câu: ${formatSkippedSummary(parsed.skipped)}.`, 4000);
      }
    } catch (e) {
      showImportError(e && e.message ? e.message : 'Không thể tạo đề từ văn bản đã dán.');
    }
  });

  // Swipe switching in exam room (unified thresholds with motion.js)
  $('exit-exam').addEventListener('pointerdown', e => e.stopPropagation());
  let touchStart = null;
  $('question-card').addEventListener('touchstart', e => {
    const el = e.target && e.target.nodeType === 1 ? e.target : null;
    if (e.touches.length !== 1 || !el || el.closest('button,.answer-option')) { touchStart = null; return; }
    touchStart = { x: e.touches[0].clientX, y: e.touches[0].clientY, t: Date.now() };
  }, { passive: true });
  $('question-card').addEventListener('touchmove', e => {
    if (e.touches.length > 1) touchStart = null;
  }, { passive: true });
  $('question-card').addEventListener('touchend', e => {
    if (!touchStart || !session || !e.changedTouches || !e.changedTouches.length || e.touches.length > 0) {
      touchStart = null;
      return;
    }
    const dx = e.changedTouches[0].clientX - touchStart.x;
    const dy = e.changedTouches[0].clientY - touchStart.y;
    const dt = Date.now() - touchStart.t;
    touchStart = null;
    if (dt > SWIPE_CONFIG.maxDt || Math.abs(dx) < SWIPE_CONFIG.minDx || Math.abs(dx) < Math.abs(dy) * SWIPE_CONFIG.ratio) return;
    const cur = session.currentIndex || 0;
    const next = Math.max(0, Math.min(session.questions.length - 1, cur + (dx < 0 ? 1 : -1)));
    if (next === cur) return;
    session.currentIndex = next;
    saveDraft();
    renderQuestion();
    $('question-card').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, { passive: true });
  $('question-card').addEventListener('touchcancel', () => { touchStart = null; }, { passive: true });

  // Global keyboard handler: dialog focus trap + Escape + exam shortcuts
  document.addEventListener('keydown', e => {
    if (activeDialogId) {
      if (e.key === 'Escape' || (e.key === '?' && !e.repeat && activeDialogId === 'shortcuts-modal')) {
        closeDialog(true);
        e.preventDefault();
        return;
      }
      if (e.key === 'Tab') {
        const dialog = $(activeDialogId);
        const focusables = getFocusableElements(dialog);
        if (!focusables.length) {
          e.preventDefault();
          return;
        }
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (e.shiftKey && (document.activeElement === first || !dialog.contains(document.activeElement))) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && (document.activeElement === last || !dialog.contains(document.activeElement))) {
          e.preventDefault();
          first.focus();
        }
      }
      return;
    }

    // Flashcard shortcuts inside Wrong Book
    if ($('wrong-book-page').classList.contains('active') && wrongBookMode === 'flashcard') {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const t = e.target;
      if (t && t.nodeType === 1 && t.matches('input,textarea,select,[contenteditable=""],[contenteditable=true]')) return;
      const items = getFilteredWrongBook(getOrderedFlashcards());
      if (!items.length) return;
      if (e.key === ' ' || e.key === 'Enter') {
        if (t && t.nodeType === 1 && t.closest('button,a')) return;
        e.preventDefault();
        if (e.repeat) return;
        setFlashcardFlipped(!flashcardFlipped, true);
        return;
      }
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
        e.preventDefault();
        if (e.repeat || items.length <= 1) return;
        flashcardFlipped = false;
        flashcardIndex += e.key === 'ArrowLeft' ? -1 : 1;
        renderFlashcard();
        return;
      }
    }

    if (!$('exam-page').classList.contains('active') || !session) return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const target = e.target;
    if (target && target.nodeType === 1 && target.matches('input,textarea,select,[contenteditable=""],[contenteditable=true]')) return;
    if (e.key === 'Enter' && session.mode === 'practice' && session.answers[session.currentIndex || 0] !== undefined) {
      const el = target && target.nodeType === 1 ? target : null;
      const isAnswerOption = Boolean(el && el.closest('.answer-option, .option-btn'));
      const isBlockedControl = Boolean(el && (
        el.closest('a, #timer, #pause-practice, .exam-top button, .exam-bottom button, .modal button, .desktop-question-nav button, .text-size-controls button')
        || (!isAnswerOption && el.closest('button, [role="button"]'))
      ));
      if (isBlockedControl) return;
      if ((session.currentIndex || 0) < session.questions.length - 1) {
        e.preventDefault();
        if (e.repeat) return;
        goNextQuestion();
        return;
      }
    }
    if (e.key === '?' && !e.repeat) { openDialog('shortcuts-modal'); e.preventDefault(); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); if (e.repeat) return; goPrevQuestion(); }
    else if (e.key === 'ArrowRight') { e.preventDefault(); if (e.repeat) return; goNextQuestion(); }
    else if (e.key.toLowerCase() === 'f' && !e.repeat) { toggleFlagCurrent(); }
    else if (/^[1-4]$/.test(e.key)) { if (e.repeat) return; chooseAnswer(Number(e.key) - 1); }
    else if (/^[a-d]$/i.test(e.key)) { if (e.repeat) return; chooseAnswer(letters.indexOf(e.key.toUpperCase())); }
  });

  // Personalization via URL query param (?u=...) before replaceState touches URL
  try {
    const params = new URLSearchParams(window.location.search);
    const urlName = (params.get('u') || '').trim().slice(0, 60);
    if (urlName) {
      ExamStorage.setProfileName(urlName);
      ExamStorage.setUserName(urlName);
    }
  } catch (_) { /* ignore invalid URL query */ }

  // History API (Back button navigation + PWA shortcut hash support)
  const initialHash = (window.location.hash || '').replace(/^#/, '');
  const initialPage = initialHash === 'history-page' || initialHash === 'wrong-book-page' ? initialHash : 'dashboard';
  if (window.history && typeof window.history.replaceState === 'function') {
    try {
      window.history.replaceState({ page: initialPage }, '', pageHash(initialPage));
    } catch (_) { /* ignore */ }
  }
  if (initialPage !== 'dashboard') {
    showPage(initialPage, { push: false });
  }
  window.addEventListener('popstate', e => {
    if (activeDialogId) closeDialog(false);
    const hashPage = (window.location.hash || '').replace(/^#/, '');
    const targetPage = e.state && typeof e.state.page === 'string' && pageIds.includes(e.state.page)
      ? e.state.page
      : (pageIds.includes(hashPage) ? hashPage : 'dashboard');
    if ($('exam-page').classList.contains('active') && targetPage !== 'exam-page' && session) {
      saveDraft(true);
      stopClock();
      session = null;
    }
    if (targetPage === 'results-page' && !lastResult) {
      showPage('dashboard', { push: false });
      return;
    }
    if (targetPage === 'exam-page' && !session) {
      showPage('dashboard', { push: false });
      return;
    }
    showPage(targetPage, { push: false });
  });

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) saveDraft();
  });
  window.addEventListener('pagehide', () => saveDraft());
  window.addEventListener('resize', () => {
    if ($('dashboard').classList.contains('active')) renderStats();
    if ($('results-page').classList.contains('active') && lastResult) {
      ExamCharts.score($('score-chart'), lastResult.total ? 100 * lastResult.correct / lastResult.total : 0);
    }
  });

  if ('serviceWorker' in navigator) {
    let swRefreshing = false;
    let waitingWorker = null;
    const updateToast = $('sw-update-toast');
    const reloadBtn = $('sw-reload-btn');
    const showUpdateToast = worker => {
      waitingWorker = worker;
      if (updateToast) updateToast.classList.remove('hidden');
    };
    if (reloadBtn) {
      reloadBtn.addEventListener('click', () => {
        if (waitingWorker) waitingWorker.postMessage({ type: 'SKIP_WAITING' });
        else window.location.reload();
      });
    }
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (swRefreshing) return;
      swRefreshing = true;
      window.location.reload();
    });
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js', { scope: './' })
        .then(reg => {
          if (reg.waiting && navigator.serviceWorker.controller) {
            showUpdateToast(reg.waiting);
          }
          reg.addEventListener('updatefound', () => {
            const installing = reg.installing;
            if (!installing) return;
            installing.addEventListener('statechange', () => {
              if (installing.state === 'installed' && navigator.serviceWorker.controller) {
                showUpdateToast(installing);
              }
            });
          });
        })
        .catch(() => {});
    }, { once: true });
  }

  (function initFooterEasterEgg() {
    const heart = $('footer-heart');
    const author = $('footer-author');
    if (!heart && !author) return;
    let taps = 0;
    let tapTimer = null;
    let eggTimer = null;
    let eggToast = null;
    const reduced = () => window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const burst = el => {
      if (reduced() || !el) return;
      const r = el.getBoundingClientRect();
      const cx = r.left + r.width / 2;
      const cy = r.top + r.height / 2;
      const glyphs = ['♥', '✦', '♥', '✧', '♥', '❤', '✨', '♥'];
      for (let i = 0; i < 10; i += 1) {
        const p = document.createElement('span');
        p.className = 'egg-particle';
        p.textContent = glyphs[i % glyphs.length];
        p.style.left = cx + 'px';
        p.style.top = cy + 'px';
        p.style.color = i % 2 === 0 ? '#e14d6c' : '#7c6cf0';
        const angle = (Math.PI * 2 * i) / 10 + (Math.random() - 0.5) * 0.4;
        const dist = 46 + Math.random() * 58;
        p.style.setProperty('--tx', `${Math.round(Math.cos(angle) * dist)}px`);
        p.style.setProperty('--ty', `${Math.round(Math.sin(angle) * dist - 38)}px`);
        p.style.setProperty('--rot', `${Math.round((Math.random() - 0.5) * 60)}deg`);
        p.style.setProperty('--dur', `${950 + Math.round(Math.random() * 450)}ms`);
        document.body.appendChild(p);
        p.addEventListener('animationend', () => p.remove(), { once: true });
        setTimeout(() => { if (p.parentNode) p.remove(); }, 1700);
      }
    };
    const trigger = el => {
      burst(el);
      const name = ExamStorage.getProfileName();
      const message = name
        ? `Cố lên nha ${name}, học vừa sức thôi đừng thức khuya quá, thi xong đi chơi với Toàn nhé ♥`
        : 'Cố lên nha, học vừa sức thôi đừng thức khuya quá, thi xong đi chơi với Toàn nhé ♥';
      if (!eggToast) {
        eggToast = document.createElement('div');
        eggToast.className = 'egg-toast';
        eggToast.setAttribute('role', 'status');
        eggToast.setAttribute('aria-live', 'polite');
        document.body.appendChild(eggToast);
      }
      eggToast.textContent = message;
      eggToast.classList.add('show');
      clearTimeout(eggTimer);
      eggTimer = setTimeout(() => eggToast.classList.remove('show'), 5000);
    };
    if (heart) heart.addEventListener('click', () => trigger(heart));
    if (author) {
      const onTap = () => {
        taps += 1;
        clearTimeout(tapTimer);
        if (taps >= 3) {
          taps = 0;
          trigger(author);
          return;
        }
        tapTimer = setTimeout(() => { taps = 0; }, 900);
      };
      author.addEventListener('click', onTap);
      author.addEventListener('keydown', e => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onTap();
        }
      });
    }
  })();

  loadCatalog();
})();
