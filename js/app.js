(function () {
  'use strict';

  const $ = id => document.getElementById(id);
  const letters = ['A', 'B', 'C', 'D'];
  const pageIds = ['dashboard', 'exam-page', 'results-page', 'history-page', 'wrong-book-page', 'timeline-page'];
  const dialogIds = ['setup-modal', 'import-modal', 'confirm-modal', 'action-modal', 'expired-modal', 'goal-modal', 'shortcuts-modal', 'feedback-modal', 'voucher-modal', 'voucher-jar-modal', 'exam-date-modal', 'cloud-sync-modal', 'question-sheet'];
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
    lowComfort: 'Điểm luyện tập không nói lên gì đâu, xem lại mấy câu sai rồi nghỉ ngơi nha.',
    perfectPraise: 'Tuyệt đối 10/10 luôn rồi {who} ơi! Quá đỉnh, mai ghé làm vài câu nhẹ giữ chuỗi 🔥 nha.',
    highPraise: 'Làm chắc tay quá trời! Thưởng nhẹ 5 phút nghỉ mắt, mai mở lại giữ chuỗi 🔥 nhé {who}.'
  };

  const HEART_MESSAGES = {
    morning: [
      'Chào buổi sáng {who}! Uống ngụm nước ấm rồi làm vài câu khởi động nhẹ nha ☀️',
      'Sáng nay tinh thần tươi tắn quá — chúc {who} ôn đâu chắc đó, cả ngày vui vẻ!',
      'Mỗi sáng 10 phút là đi thi nhẹ tênh. Cố lên nha {who} 🌱',
      'Nắng đẹp rồi nè {who}, học từ từ thôi đừng áp lực quá nha.',
      'Một chiếc tim buổi sáng tiếp năng lượng — hôm nay {who} chắc chắn làm tốt! 💛'
    ],
    afternoon: [
      'Buổi chiều dễ buồn ngủ lắm, {who} vươn vai hít thở sâu xíu rồi ôn tiếp nha 🌤️',
      'Gắng thêm một đoạn nữa thôi {who}, sắp tới giờ nghỉ ngơi thoải mái rồi!',
      'Nếu thấy bài hơi dài, {who} chia nhỏ từng 5 câu làm cho nhẹ đầu nhé ✨',
      'Chiều nay {who} chăm chỉ quá trời, Toàn chấm ngay 10 điểm nỗ lực!',
      'Có mệt thì nghỉ tay 5 phút nha {who}, thi xong mình đi ăn món ngon xả stress.'
    ],
    night: [
      'Khuya rồi đó {who}, học nốt câu này rồi đi ngủ sớm cho mai tỉnh táo nha 🌙',
      'Đừng thức quá muộn kẻo mệt mắt nghe {who}, giấc ngủ cũng giúp nhớ bài lâu hơn đó!',
      'Cảm ơn {who} hôm nay đã cố gắng thật nhiều — chúc ngủ thật ngon nhé ✨',
      'Đêm yên tĩnh ôn nhẹ vài thẻ thôi {who}, phần còn lại để sáng mai giải quyết nha.',
      'Giữ sức khỏe là ưu tiên số 1 đó {who}, đắp chăn ngủ ngon rồi mai giữ chuỗi tiếp nha ♥'
    ]
  };

  const EXPLANATION_LABEL_RE = /^(Công thức|Thế số|Tính toán|Mẹo tránh bẫy|Lưu ý)\s*:/i;
  const TIMELINE_PHASES = [
    { id: 'all', label: 'Tất cả' },
    { id: '1930-1945', label: '1930–1945' },
    { id: '1945-1954', label: '1945–1954' },
    { id: '1954-1975', label: '1954–1975' },
    { id: '1975-2018', label: '1975–2018' }
  ];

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
  let importDraftState = null;
  let activeExamDateExam = null;
  let pendingCloudPull = null;
  let isSyncBusy = false;
  let pendingFeedbackMood = 'Nhắn nhủ';
  let pendingFeedbackImage = null;
  let feedbackImageGen = 0;
  let isCompressingFeedbackImage = false;
  let feedbackContextOverride = '';
  let pendingFeedbackQuestionId = '';
  let pendingVoucherClaimText = '';
  let pendingDailyVoucher = false;
  let activeVoucherMeta = null;
  let userEditedDuration = false;
  let practiceTimerHidden = false;
  let lastCorrectFeedbackIdx = -1;
  let lastWrongFeedbackIdx = -1;
  let practiceFeedbackByKey = {};
  let wrongBookMode = 'list';
  let wrongBoxFilter = 'all';
  let wrongTopicFilter = 'all';
  let flashcardIndex = 0;
  let flashcardFlipped = false;
  let flashcardUndoToken = 0;
  let historyExamFilter = 'all';
  let historyModeFilter = 'all';
  let historyUndoToken = 0;
  let timelineEvents = [];
  let timelinePhaseFilter = 'all';
  let timelineLoading = false;
  let timelineLoaded = false;
  let pendingTimelineOpen = false;
  let soundEnabled = false;
  let audioCtx = null;
  let toolsDrawerOpen = false;
  let activeDrawerTab = 'formulas';
  let lastToolsTrigger = null;
  let calcHistory = [];
  let noteSaveTimer = null;
  let lastHeartMsgIdx = { morning: -1, afternoon: -1, night: -1 };

  function isVirtualExamId(id) {
    return id === 'wrong-book' || id === 'trap-drill' || id === 'timeline-drill';
  }

  function ensureAudioContext() {
    try {
      const Ctor = window.AudioContext || window.webkitAudioContext;
      if (!Ctor) return null;
      if (!audioCtx) audioCtx = new Ctor();
      if (audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
      return audioCtx;
    } catch (_) {
      return null;
    }
  }

  function playTone(startFreq, endFreq, durationSec, peakGain, type = 'sine', delaySec = 0) {
    if (!soundEnabled) return;
    try {
      const ctx = ensureAudioContext();
      if (!ctx) return;
      const now = ctx.currentTime + delaySec;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(startFreq, now);
      if (endFreq && endFreq !== startFreq) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + durationSec);
      }
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(peakGain, now + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + durationSec + 0.02);
    } catch (_) { /* ignore Web Audio unavailability */ }
  }

  function playSoundTick() {
    playTone(540, 410, 0.05, 0.05, 'triangle', 0);
  }

  function playSoundTing() {
    playTone(880, 880, 0.16, 0.055, 'sine', 0);
    playTone(1174.66, 1174.66, 0.24, 0.05, 'sine', 0.075);
  }

  function syncSoundButton() {
    const btn = $('sound-toggle');
    if (!btn) return;
    btn.classList.toggle('is-on', soundEnabled);
    btn.setAttribute('aria-pressed', soundEnabled ? 'true' : 'false');
    const label = soundEnabled ? 'Tắt âm thanh phản hồi' : 'Bật âm thanh phản hồi';
    btn.setAttribute('aria-label', label);
    btn.setAttribute('title', label);
  }

  soundEnabled = ExamStorage.getSoundEnabled();
  syncSoundButton();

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

  function appendFormattedExplanation(container, rawText, options = {}) {
    if (!container) return;
    container.replaceChildren();
    if (options.lead) {
      const leadEl = document.createElement('p');
      leadEl.className = 'exp-lead';
      leadEl.textContent = options.lead;
      container.append(leadEl);
    }
    const clean = typeof rawText === 'string' ? rawText.replace(/\r/g, '') : '';
    const lines = clean.split('\n').map(line => line.trim()).filter(Boolean);
    if (!lines.length && options.emptyText) {
      const emptyEl = document.createElement('p');
      emptyEl.className = 'exp-line muted';
      emptyEl.textContent = options.emptyText;
      container.append(emptyEl);
      return;
    }
    lines.forEach(line => {
      const p = document.createElement('p');
      p.className = 'exp-line';
      const match = line.match(EXPLANATION_LABEL_RE);
      if (match) {
        const strong = document.createElement('strong');
        strong.className = 'exp-label';
        strong.textContent = match[0];
        const rest = line.slice(match[0].length);
        p.append(strong, document.createTextNode(rest));
      } else {
        p.textContent = line;
      }
      container.append(p);
    });
  }

  function getQuestionNoteKey(q) {
    if (!q) return '';
    if (typeof q.questionId === 'string' && q.questionId.trim()) return q.questionId.trim();
    if (typeof q.id === 'string' && q.id.trim()) return q.id.trim();
    return normalizeVi(q.text || '').slice(0, 64);
  }

  // Pure shunting-yard arithmetic evaluator (zero eval / Function)
  function safeEvaluateCalc(rawExpr) {
    const cleaned = String(rawExpr || '')
      .replace(/\s+/g, '')
      .replace(/,/g, '.')
      .replace(/×/g, '*')
      .replace(/÷/g, '/')
      .replace(/−/g, '-');
    if (!cleaned) return { ok: false, error: '' };
    if (/[^0-9+\-*/%.()]/.test(cleaned)) return { ok: false, error: 'Ký tự chưa hợp lệ' };

    const tokens = [];
    let i = 0;
    while (i < cleaned.length) {
      const ch = cleaned[i];
      if ((ch >= '0' && ch <= '9') || ch === '.') {
        let numStr = '';
        let dots = 0;
        while (i < cleaned.length && ((cleaned[i] >= '0' && cleaned[i] <= '9') || cleaned[i] === '.')) {
          if (cleaned[i] === '.') dots += 1;
          if (dots > 1) return { ok: false, error: 'Số thập phân sai' };
          numStr += cleaned[i];
          i += 1;
        }
        const val = parseFloat(numStr);
        if (!Number.isFinite(val)) return { ok: false, error: 'Số không hợp lệ' };
        tokens.push({ type: 'num', value: val });
        continue;
      }
      if (ch === '%') {
        if (!tokens.length || tokens[tokens.length - 1].type !== 'num') {
          return { ok: false, error: 'Dùng % sau số' };
        }
        tokens[tokens.length - 1].value /= 100;
        i += 1;
        continue;
      }
      if (ch === '(' || ch === ')') {
        tokens.push({ type: 'paren', value: ch });
        i += 1;
        continue;
      }
      if ('+-*/'.includes(ch)) {
        const prev = tokens[tokens.length - 1];
        const isUnary = !prev || prev.type === 'op' || (prev.type === 'paren' && prev.value === '(');
        if (isUnary && (ch === '-' || ch === '+')) {
          if (ch === '-') tokens.push({ type: 'num', value: 0 });
          tokens.push({ type: 'op', value: ch });
        } else if (isUnary) {
          return { ok: false, error: 'Biểu thức thiếu số' };
        } else {
          tokens.push({ type: 'op', value: ch });
        }
        i += 1;
        continue;
      }
      return { ok: false, error: 'Ký tự chưa hợp lệ' };
    }

    const prec = { '+': 1, '-': 1, '*': 2, '/': 2 };
    const output = [];
    const ops = [];
    for (const tok of tokens) {
      if (tok.type === 'num') {
        output.push(tok.value);
      } else if (tok.type === 'op') {
        while (ops.length && ops[ops.length - 1].type === 'op' && prec[ops[ops.length - 1].value] >= prec[tok.value]) {
          output.push(ops.pop());
        }
        ops.push(tok);
      } else if (tok.value === '(') {
        ops.push(tok);
      } else {
        let matched = false;
        while (ops.length) {
          const top = ops.pop();
          if (top.type === 'paren' && top.value === '(') { matched = true; break; }
          output.push(top);
        }
        if (!matched) return { ok: false, error: 'Ngoặc chưa khớp' };
      }
    }
    while (ops.length) {
      const top = ops.pop();
      if (top.type === 'paren') return { ok: false, error: 'Ngoặc chưa khớp' };
      output.push(top);
    }

    const stack = [];
    for (const item of output) {
      if (typeof item === 'number') {
        stack.push(item);
      } else {
        const b = stack.pop();
        const a = stack.pop();
        if (a === undefined || b === undefined) return { ok: false, error: 'Biểu thức chưa đủ' };
        if (item.value === '/' && b === 0) return { ok: false, error: 'Không thể chia 0' };
        let res = 0;
        if (item.value === '+') res = a + b;
        else if (item.value === '-') res = a - b;
        else if (item.value === '*') res = a * b;
        else if (item.value === '/') res = a / b;
        if (!Number.isFinite(res)) return { ok: false, error: 'Vượt giới hạn tính' };
        stack.push(res);
      }
    }
    if (stack.length !== 1) return { ok: false, error: 'Biểu thức chưa đúng' };
    const rounded = Math.round(stack[0] * 1e6) / 1e6;
    return { ok: true, value: rounded, formatted: formatCalcNumber(rounded) };
  }

  function formatCalcNumber(num) {
    if (!Number.isFinite(num)) return '0';
    try {
      return num.toLocaleString('vi-VN', { maximumFractionDigits: 4 });
    } catch (_) {
      return String(num);
    }
  }

  function applyQuestionFontScale(size) {
    document.documentElement.style.setProperty('--question-scale', size);
    document.documentElement.dataset.largeFont = size >= 1.1 ? 'true' : 'false';
  }

  function changeQuestionFont(delta) {
    const size = Math.min(1.2, Math.max(0.8, Math.round((ExamStorage.getFontSize() + delta) * 10) / 10));
    ExamStorage.setFontSize(size);
    applyQuestionFontScale(size);
  }

  function stopClock() {
    if (window.examClock) {
      clearInterval(window.examClock);
      window.examClock = null;
    }
  }

  function setAppInert(isInert) {
    const app = $('app');
    if (app) {
      app.inert = Boolean(isInert);
      if (isInert) app.setAttribute('inert', '');
      else app.removeAttribute('inert');
    }
    const focusDock = $('focus-dock');
    if (focusDock) {
      focusDock.inert = Boolean(isInert);
      if (isInert) focusDock.setAttribute('inert', '');
      else focusDock.removeAttribute('inert');
    }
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

    document.querySelectorAll('.egg-toast.show').forEach(node => node.classList.remove('show'));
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
    pendingFeedbackQuestionId = '';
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

    document.querySelectorAll('.egg-toast.show').forEach(node => node.classList.remove('show'));
    if (id !== 'exam-page' && toolsDrawerOpen) closeToolsDrawer(false);
    scrollPageTop();
    if (id === 'dashboard') renderDashboard();
    else if (id === 'exam-page') renderQuestion();
    else if (id === 'results-page' && lastResult) renderResults();
    else if (id === 'history-page') renderHistoryPage();
    else if (id === 'wrong-book-page') renderWrongBookPage();
    else if (id === 'timeline-page') ensureTimelineLoadedAndRender();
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
    if (!isValidDraft(d) || (!isVirtualExamId(d.examId) && !exams.some(e => e && e.id === d.examId))) {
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

  function isCustomExam(exam, customIdSet) {
    if (!exam || typeof exam !== 'object') return false;
    if (exam.isCustom || exam.custom) return true;
    if (customIdSet) return customIdSet.has(exam.id);
    return ExamStorage.getCustomExams().some(c => c && c.id === exam.id);
  }

  function markCloudLocalUpdated() {
    if (window.ExamCloudSync && typeof window.ExamCloudSync.markLocalUpdated === 'function') {
      window.ExamCloudSync.markLocalUpdated();
    }
  }

  function renderActivityHeatmap() {
    const container = $('heatmap-container');
    if (!container || !window.ExamStudyPlan || typeof window.ExamStudyPlan.renderHeatmap !== 'function') return;
    window.ExamStudyPlan.renderHeatmap(container, { days: 30 });
  }

  function loadCatalog() {
    renderSkeletons();
    fetch('./data/exams.json?v=25', { cache: 'no-cache' })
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
        const customList = ExamStorage.getCustomExams().map(item => ({ ...item, isCustom: true, custom: true }));
        exams = catalogExams.concat(customList);
        if (catalogExams.length > 0) pruneOrphanDraft();
        $('exam-grid').setAttribute('aria-busy', 'false');
        renderDashboard();
        if (pendingTimelineOpen || $('timeline-page').classList.contains('active')) {
          pendingTimelineOpen = false;
          ensureTimelineLoadedAndRender();
        }
      })
      .catch(() => {
        exams = ExamStorage.getCustomExams().map(item => ({ ...item, isCustom: true, custom: true }));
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
    const jarBtn = $('open-voucher-jar');
    if (jarBtn) {
      const voucherCount = ExamStorage.getVouchers().length;
      jarBtn.textContent = `🏺 Hũ thưởng (${voucherCount})`;
      jarBtn.classList.toggle('has-vouchers', voucherCount > 0);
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
      ringFill.style.opacity = ringPct > 0 ? '1' : '0';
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
    renderActivityHeatmap();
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

    const trapBtn = $('hero-trap-drill');
    if (trapBtn) {
      const trapCount = Math.min(20, allWrong.filter(item => (Number(item.wrongCount) || 1) >= 2).length);
      trapBtn.classList.toggle('hidden', trapCount <= 0);
      if (trapCount > 0) trapBtn.textContent = `Bẫy hay sai (${trapCount} câu)`;
    }

    const rawDraft = ExamStorage.getDraft();
    const draft = isValidDraft(rawDraft) && (!exams.length || isVirtualExamId(rawDraft.examId) || exams.some(e => e && e.id === rawDraft.examId)) ? rawDraft : null;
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
    const customIdSet = new Set(ExamStorage.getCustomExams().map(c => c && c.id).filter(Boolean));
    const wrongByExam = {};
    allWrong.forEach(item => {
      if (item && item.examId) wrongByExam[item.examId] = (wrongByExam[item.examId] || 0) + 1;
    });
    const examDatesMap = window.ExamStudyPlan && typeof window.ExamStudyPlan.getExamDates === 'function'
      ? window.ExamStudyPlan.getExamDates()
      : {};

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
        const customFlag = isCustomExam(e, customIdSet);
        const card = document.createElement('article');
        card.className = 'exam-card' + (customFlag ? ' is-custom-exam' : '');

        const top = document.createElement('div');
        top.className = 'exam-card-top';
        const topLeft = document.createElement('div');
        topLeft.className = 'exam-card-top-left';
        const cat = document.createElement('span');
        cat.className = 'exam-category';
        cat.dataset.cat = categorySlug(e.category);
        cat.textContent = e.category;
        topLeft.append(cat);
        if (customFlag) {
          const customBadge = document.createElement('span');
          customBadge.className = 'custom-exam-badge';
          customBadge.textContent = 'Đề tự thêm';
          topLeft.append(customBadge);
        }
        const diff = document.createElement('span');
        diff.className = 'difficulty';
        diff.textContent = e.difficulty;
        top.append(topLeft, diff);

        const title = document.createElement('h3');
        title.textContent = e.title;

        const desc = document.createElement('p');
        desc.textContent = e.description || 'Củng cố kiến thức với bộ câu hỏi chọn lọc.';

        const totalQ = getExamQuestionCount(e);
        const meta = document.createElement('div');
        meta.className = 'exam-meta';
        meta.textContent = `◷ ${e.durationMinutes} phút · ▤ ${totalQ} câu`;

        const prev = lastResults[e.id];
        const attempts = attemptCounts[e.id] || (prev ? 1 : 0);
        const masteredCount = prev && Number.isFinite(Number(prev.correct)) ? Math.max(0, Math.floor(Number(prev.correct))) : 0;
        const wrongCount = wrongByExam[e.id] || 0;

        if (window.ExamStudyPlan && typeof window.ExamStudyPlan.createCountdownBadge === 'function') {
          const badgeEl = window.ExamStudyPlan.createCountdownBadge(e.id, {
            examDates: examDatesMap,
            totalQuestions: totalQ,
            masteredCount,
            wrongCount,
            examTitle: e.title,
            onClick: (_id, _info, ev) => openExamDateModal(e, ev && ev.currentTarget)
          });
          meta.append(badgeEl);
        }

        const lastLine = document.createElement('p');
        if (prev && Number.isFinite(Number(prev.score10))) {
          lastLine.className = 'exam-last-score';
          lastLine.textContent = `Gần nhất ${prev.score10}/10 · ${attempts} lượt`;
        } else {
          lastLine.className = 'exam-last-score is-empty';
          lastLine.textContent = 'Chưa có lượt làm';
        }

        let paceTip = null;
        if (window.ExamStudyPlan && typeof window.ExamStudyPlan.getBadgeInfo === 'function') {
          const info = window.ExamStudyPlan.getBadgeInfo(e.id, {
            examDates: examDatesMap,
            totalQuestions: totalQ,
            masteredCount,
            wrongCount,
            examTitle: e.title
          });
          if (info && info.hasDate && info.suggestion) {
            paceTip = document.createElement('p');
            paceTip.className = 'exam-pace-tip';
            paceTip.textContent = info.suggestion;
            paceTip.title = info.suggestion;
          }
        }

        const actions = document.createElement('div');
        actions.className = 'exam-card-actions';
        const startBtn = safeButton('Bắt đầu →', 'button primary', () => setupExam(e, startBtn));
        actions.append(startBtn);
        if (categorySlug(e.category) === 'lsd' && !customFlag) {
          const tlBtn = safeButton('Timeline sự kiện', 'button subtle compact timeline-card-btn', () => showPage('timeline-page'));
          tlBtn.setAttribute('aria-label', 'Xem Timeline sự kiện Lịch sử Đảng');
          actions.append(tlBtn);
        }

        const foot = document.createElement('div');
        foot.className = 'exam-card-foot';
        foot.append(meta, lastLine);
        if (paceTip) foot.append(paceTip);
        foot.append(actions);

        if (customFlag) {
          const customActions = document.createElement('div');
          customActions.className = 'custom-exam-actions';
          const exportBtn = safeButton('Xuất JSON', 'text-button custom-exam-action-btn', () => exportExam(e));
          const delBtn = safeButton('Xóa', 'text-button custom-exam-action-btn is-danger', () => deleteExam(e.id, delBtn));
          customActions.append(exportBtn, delBtn);
          foot.append(customActions);
        }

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

  function persistActiveVoucher() {
    if (!activeVoucherMeta) return false;
    const saved = ExamStorage.addVoucher(activeVoucherMeta);
    if (saved) {
      markCloudLocalUpdated();
      renderStudyGoal();
    }
    return saved;
  }

  function renderDueReminder(el) {
    if (!el) return;
    const dueCount = ExamStorage.getWrongBook().filter(isWrongDue).length;
    if (dueCount > 0) {
      el.textContent = `Còn ${dueCount} thẻ Sổ tay đến hạn — mai mở 5 phút giữ chuỗi 🔥 nhé.`;
      el.classList.remove('hidden');
    } else {
      el.textContent = '';
      el.classList.add('hidden');
    }
  }

  function renderVoucherJar() {
    const listEl = $('voucher-jar-list');
    const emptyEl = $('voucher-jar-empty');
    renderDueReminder($('voucher-jar-due-hint'));
    if (!listEl || !emptyEl) return;
    const vouchers = ExamStorage.getVouchers().slice().reverse();
    emptyEl.classList.toggle('hidden', vouchers.length > 0);
    listEl.replaceChildren(...vouchers.map(v => {
      const card = document.createElement('article');
      card.className = 'voucher-jar-item' + (v.redeemed ? ' is-redeemed' : '');

      const head = document.createElement('div');
      head.className = 'voucher-jar-head';
      const datePill = document.createElement('span');
      datePill.className = 'voucher-date-pill num';
      datePill.textContent = v.dateKey;
      const status = document.createElement('span');
      status.className = 'voucher-status-pill' + (v.redeemed ? ' is-done' : '');
      status.textContent = v.redeemed ? 'Đã đổi ✓' : 'Chưa đổi';
      head.append(datePill, status);

      const title = document.createElement('p');
      title.className = 'voucher-jar-title';
      title.textContent = v.title;

      card.append(head, title);
      if (v.note) {
        const note = document.createElement('p');
        note.className = 'voucher-jar-note muted';
        note.textContent = v.note;
        card.append(note);
      }
      const btn = safeButton(
        v.redeemed ? 'Đã đổi với Toàn ✓' : 'Đánh dấu đã đổi với Toàn ✓',
        v.redeemed ? 'button secondary compact voucher-redeem-btn' : 'button primary compact voucher-redeem-btn',
        () => {
          ExamStorage.redeemVoucher(v.id, !v.redeemed);
          markCloudLocalUpdated();
          renderVoucherJar();
          renderStudyGoal();
          notify(v.redeemed ? 'Đã chuyển lại thành chưa đổi.' : 'Đã đánh dấu đã đổi với Toàn ✓');
        }
      );
      btn.setAttribute('aria-pressed', v.redeemed ? 'true' : 'false');
      card.append(btn);
      return card;
    }));
  }

  function openVoucherJarModal(triggerEl) {
    renderVoucherJar();
    openDialog('voucher-jar-modal', triggerEl);
  }

  function openVoucherModal(opts = {}) {
    text('voucher-eyebrow', opts.eyebrow || 'PHẦN THƯỞNG HÔM NAY');
    text('voucher-title', opts.title || 'Thẻ thưởng nhỏ cho bạn!');
    text('voucher-text', opts.text || '');
    text('voucher-note', opts.note || '');
    pendingVoucherClaimText = opts.claimMessage || '';
    activeVoucherMeta = opts.voucherMeta || null;
    if (activeVoucherMeta && opts.autoSave !== false) {
      persistActiveVoucher();
    }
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
    const voucherMeta = {
      id: `v-${today}`,
      dateKey: today,
      title: picked,
      note,
      redeemed: false,
      redeemedAt: 0
    };
    openVoucherModal({
      eyebrow: reason === 'flashcards' ? 'HOÀN THÀNH SỔ TAY' : 'ĐẠT MỤC TIÊU NGÀY',
      title: '🎉 Phần thưởng nhỏ hôm nay!',
      text: picked,
      note,
      claimMessage: `[Chốt đơn Voucher ngày ${today}] ${picked}`,
      voucherMeta
    });
    return true;
  }

  function syncSetupDurationVisibility() {
    const checked = document.querySelector('input[name="mode"]:checked');
    const isPractice = Boolean(checked && checked.value === 'practice');
    const group = $('setup-duration-group');
    if (group) group.classList.toggle('hidden', isPractice);
  }

  function recalcSetupDuration(countValue) {
    if (!activeExam || userEditedDuration) return;
    const checked = document.querySelector('input[name="mode"]:checked');
    if (checked && checked.value === 'practice') return;
    const total = Math.max(1, getExamQuestionCount(activeExam));
    const origDur = Math.max(1, Number(activeExam.durationMinutes) || 15);
    const count = Math.min(total, Math.max(1, Number(countValue) || total));
    const scaled = count === total ? origDur : Math.max(5, Math.round((origDur / total) * count));
    const durInput = $('setup-duration');
    if (durInput) durInput.value = scaled;
  }

  function setupExam(exam, triggerEl) {
    activeExam = exam;
    userEditedDuration = false;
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
    syncSetupDurationVisibility();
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

  function switchImportTab(tabName) {
    const isText = tabName === 'text';
    document.querySelectorAll('[data-import-tab]').forEach(b => b.classList.toggle('active', b.dataset.importTab === tabName));
    const fileTab = $('file-tab');
    const textTab = $('text-tab');
    if (fileTab) fileTab.classList.toggle('hidden', isText);
    if (textTab) textTab.classList.toggle('hidden', !isText);
    const footer = $('import-text-footer');
    if (footer) footer.classList.toggle('hidden', !isText);
  }

  function resetImportPreviewUI() {
    importDraftState = null;
    const panel = $('import-preview-panel');
    if (panel) panel.classList.add('hidden');
    const summary = $('import-preview-summary');
    if (summary) summary.replaceChildren();
    const notes = $('import-preview-notes');
    if (notes) {
      notes.replaceChildren();
      notes.classList.add('hidden');
    }
    const list = $('import-preview-list');
    if (list) list.replaceChildren();
    const saveBtn = $('save-import-btn');
    if (saveBtn) saveBtn.disabled = true;
    const exportBtn = $('export-import-json-btn');
    if (exportBtn) exportBtn.disabled = true;
    text('parse-preview', '0 câu nhận diện');
    text('parse-error', '');
  }

  function resetImportModal() {
    clearImportFeedback();
    resetImportPreviewUI();
    const rawFile = $('raw-file-input');
    if (rawFile) rawFile.value = '';
    switchImportTab('file');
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
    wrap.classList.toggle('is-locked', showPracticeState);

    q.options.forEach((option, n) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'answer-option';
      b.setAttribute('role', 'radio');
      b.setAttribute('aria-checked', chosen === n ? 'true' : 'false');
      if (showPracticeState && chosen !== n) b.setAttribute('aria-disabled', 'true');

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
      appendFormattedExplanation(feedback, q.explanation || '', { lead });
      const retryRow = document.createElement('div');
      retryRow.className = 'practice-retry-row';
      const retryOneBtn = safeButton('Làm lại câu này', 'button secondary compact practice-retry-btn', () => {
        if (!session) return;
        delete session.answers[i];
        delete practiceFeedbackByKey[feedbackKey];
        saveDraft();
        renderQuestion(0, false);
      });
      retryRow.append(retryOneBtn);
      feedback.append(retryRow);
    }

    syncToolsDrawerState();
    renderQuestionGrid();
  }

  function chooseAnswer(n) {
    if (!session) return;
    const i = session.currentIndex || 0;
    const wasAnswered = session.answers[i] !== undefined;
    if (session.mode === 'practice' && wasAnswered) {
      return;
    }
    session.answers[i] = n;
    const curQ = session.questions[i];
    if (session.mode === 'practice' && curQ && n === curQ.displayAnswerIndex) {
      playSoundTing();
    } else {
      playSoundTick();
    }
    let reachedGoalNow = false;
    const countedSet = Array.isArray(session.countedGoalIndices) ? session.countedGoalIndices : [];
    const alreadyCounted = countedSet.includes(i);
    if (!wasAnswered && !alreadyCounted) {
      countedSet.push(i);
      session.countedGoalIndices = countedSet;
      const today = ExamStorage.getLocalDateKey();
      const beforeGoal = ExamStorage.getStudyGoal();
      const beforeDone = Math.max(0, Number(beforeGoal.dailyDone[today]) || 0);
      const target = Math.max(1, Number(beforeGoal.dailyTarget) || 20);
      ExamStorage.recordStudyProgress(1);
      markCloudLocalUpdated();
      renderActivityHeatmap();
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
      isHistoryReview: Boolean(extra.isHistoryReview),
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

  function resolveOriginalOptionIndex(q, chosenDisplayIdx) {
    if (!Number.isInteger(chosenDisplayIdx) || chosenDisplayIdx < 0 || chosenDisplayIdx > 3) return null;
    if (q && Array.isArray(q.optionMap) && q.optionMap.length === 4) {
      const mapped = Number(q.optionMap[chosenDisplayIdx]);
      if (Number.isInteger(mapped) && mapped >= 0 && mapped <= 3) return mapped;
    }
    if (q && Array.isArray(q.options) && q.options[chosenDisplayIdx] !== undefined) {
      const origBank = exams.find(e => e && e.id === (sourceExam && sourceExam.id) && Array.isArray(e.questions));
      if (origBank) {
        const origQ = origBank.questions.find(item => item && item.id && item.id === q.id);
        if (origQ && Array.isArray(origQ.options)) {
          const found = origQ.options.indexOf(q.options[chosenDisplayIdx]);
          if (found >= 0 && found <= 3) return found;
        }
      }
    }
    return chosenDisplayIdx;
  }

  function buildHistorySnapshot(record) {
    if (!record || record.mode !== 'exam' || record.isSubsetPractice || record.previewOnly || record.isHistoryReview) return null;
    if (!record.examId || isVirtualExamId(record.examId) || !Array.isArray(record.questions) || !record.questions.length) return null;
    const qIds = record.questions.map((q, idx) => (q && typeof q.id === 'string' && q.id.trim() ? q.id.trim() : `q${idx + 1}`));
    const picks = record.questions.map((q, idx) => {
      const chosen = record.answers ? record.answers[idx] : undefined;
      return chosen === undefined ? null : resolveOriginalOptionIndex(q, Number(chosen));
    });
    const flags = Array.isArray(record.flags)
      ? Array.from(new Set(record.flags.map(Number).filter(n => Number.isInteger(n) && n >= 0 && n < qIds.length)))
      : [];
    return {
      examId: record.examId,
      qIds,
      picks,
      flags,
      durationMs: Math.max(0, Math.floor(Number(record.elapsedMs) || 0)),
      score: Number(record.score10) || 0,
      correct: Math.max(0, Number(record.correct) || 0),
      wrong: Math.max(0, Number(record.wrong) || 0),
      blank: Math.max(0, Number(record.blank) || 0),
      total: Math.max(0, Number(record.total) || qIds.length),
      mode: 'exam',
      finishedAt: Number(record.finishedAt) || Date.now()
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
    if (!record || record.isHistoryReview || record.previewOnly) return;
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
    const snap = buildHistorySnapshot(record);
    if (snap && typeof ExamStorage.saveHistorySnapshot === 'function') {
      ExamStorage.saveHistorySnapshot(snap);
    }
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
    markCloudLocalUpdated();
    renderActivityHeatmap();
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
    const isHistReview = Boolean(r.isHistoryReview);
    const histBadge = $('results-history-badge');
    if (histBadge) histBadge.classList.toggle('hidden', !isHistReview);
    const histBackBtn = $('results-history-back');
    if (histBackBtn) histBackBtn.classList.toggle('hidden', !isHistReview);
    if (isHistReview) {
      const scorePanel = document.querySelector('.score-panel');
      if (scorePanel) scorePanel.classList.remove('is-celebrating');
      const vid = $('celebration-video');
      if (vid && typeof vid.pause === 'function') {
        try { vid.pause(); } catch (_) { /* ignore */ }
      }
      document.querySelectorAll('.confetti-layer').forEach(node => node.remove());
    }

    text('result-exam-title', r.examTitle);
    const s = Number(r.score10) || 0;
    text(
      'results-title',
      isHistReview
        ? 'Xem lại bài thi'
        : s >= 8.5 ? RESULTS_COPY.highTitle : s >= 6.5 ? RESULTS_COPY.midTitle : RESULTS_COPY.lowTitle
    );
    const pct = r.total ? Math.round(r.correct / r.total * 100) : 0;
    const timeWrap = $('result-time');
    if (timeWrap) {
      const totalSec = Math.max(0, Math.floor((Number(r.elapsedMs) || 0) / 1000));
      const answeredCount = Math.max(0, (Number(r.total) || 0) - (Number(r.blank) || 0));
      const line1 = document.createElement('span');
      line1.textContent = `Thời gian làm: ${Math.floor(totalSec / 60)} phút ${totalSec % 60} giây`;
      const line2 = document.createElement('span');
      line2.textContent = `Tỷ lệ đúng: ${pct}% (${r.correct}/${r.total} câu)`;
      const nodes = [line1, line2];
      if (answeredCount > 0) {
        const avgSec = Math.max(1, Math.round(totalSec / answeredCount));
        const orig = resolveOriginalExam(r);
        const origTotal = orig ? getExamQuestionCount(orig) : r.total;
        const origDurMin = orig && Number(orig.durationMinutes) > 0 ? Number(orig.durationMinutes) : 0;
        let paceText = `Tốc độ TB: ${avgSec} giây/câu`;
        if (origTotal > 0 && origDurMin > 0) {
          const estSec = avgSec * origTotal;
          const diffMin = Math.round((origDurMin * 60 - estSec) / 60);
          if (diffMin > 0) paceText += ` · nếu làm full ${origTotal} câu: dư ~${diffMin} phút`;
          else if (diffMin < 0) paceText += ` · nếu làm full ${origTotal} câu: thiếu ~${Math.abs(diffMin)} phút`;
          else paceText += ` · nếu làm full ${origTotal} câu: vừa kịp giờ`;
        }
        const lineSpeed = document.createElement('span');
        lineSpeed.className = 'result-speed-line';
        lineSpeed.textContent = paceText;
        nodes.push(lineSpeed);
      }
      if (isHistReview) {
        const lineHist = document.createElement('span');
        lineHist.textContent = `Nộp lúc: ${formatDateTime(r.finishedAt)}`;
        nodes.push(lineHist);
      } else if (r.previewOnly) {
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
      const who = ExamStorage.getProfileName() || 'bạn';
      if (isHistReview) {
        comfortEl.textContent = '';
        comfortEl.classList.add('hidden');
      } else if (s >= 10) {
        comfortEl.textContent = RESULTS_COPY.perfectPraise.replace(/\{who\}/g, who);
        comfortEl.classList.remove('hidden');
      } else if (s >= 8) {
        comfortEl.textContent = RESULTS_COPY.highPraise.replace(/\{who\}/g, who);
        comfortEl.classList.remove('hidden');
      } else if (s < 6.5) {
        comfortEl.textContent = RESULTS_COPY.lowComfort;
        comfortEl.classList.remove('hidden');
      } else {
        comfortEl.textContent = '';
        comfortEl.classList.add('hidden');
      }
    }

    renderDueReminder($('results-due-hint'));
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
    if (!isHistReview) {
      window.dispatchEvent(new CustomEvent('examlab:results', { detail: { score10: r.score10 } }));
      if (pendingDailyVoucher) {
        setTimeout(() => {
          if ($('results-page').classList.contains('active') && !activeDialogId) {
            maybeTriggerDailyVoucher('goal');
          }
        }, 420);
      }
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
        const explanation = document.createElement('div');
        explanation.className = 'explanation';
        appendFormattedExplanation(explanation, q.explanation);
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
        openAskToan(r.examTitle || 'Bài thi', i + 1, q.text, ev.currentTarget, q.id || '');
      });
      askBtn.setAttribute('aria-label', `Hỏi Toàn về câu ${i + 1}`);
      actions.append(askBtn);
      card.append(actions);

      list.append(card);
    });
  }

  function historyEntryKey(item) {
    if (!item) return '';
    return `${item.examId || ''}|${Number(item.finishedAt) || 0}|${Number(item.score10 ?? item.score) || 0}`;
  }

  function findSnapshotForHistory(item, snapshots) {
    if (!item || !item.examId || !Array.isArray(snapshots) || !snapshots.length) return null;
    const fAt = Number(item.finishedAt) || 0;
    return snapshots.find(s => s && s.examId === item.examId && Number(s.finishedAt) === fAt) || null;
  }

  function deleteHistoryWithUndo(targetItem, matchingSnap) {
    const myToken = ++historyUndoToken;
    const allHist = ExamStorage.getHistory();
    const removeIdx = allHist.findIndex(h =>
      h && h.examId === targetItem.examId &&
      Number(h.finishedAt) === Number(targetItem.finishedAt) &&
      Number(h.score10) === Number(targetItem.score10) &&
      Number(h.correct) === Number(targetItem.correct)
    );
    if (removeIdx < 0) return;
    const removedEntry = allHist[removeIdx];
    const nextHist = allHist.slice(0, removeIdx).concat(allHist.slice(removeIdx + 1));
    ExamStorage.setHistory(nextHist);
    if (matchingSnap && typeof ExamStorage.removeHistorySnapshot === 'function') {
      ExamStorage.removeHistorySnapshot(matchingSnap.examId, matchingSnap.finishedAt);
    }
    renderHistoryPage();
    renderStats();
    notify('Đã xóa 1 lượt lịch sử.', 5000, {
      label: 'Hoàn tác',
      onClick: () => {
        if (myToken !== historyUndoToken) return;
        historyUndoToken += 1;
        const curr = ExamStorage.getHistory();
        const insertAt = Math.min(removeIdx, curr.length);
        curr.splice(insertAt, 0, removedEntry);
        ExamStorage.setHistory(curr);
        if (matchingSnap && typeof ExamStorage.saveHistorySnapshot === 'function') {
          ExamStorage.saveHistorySnapshot(matchingSnap);
        }
        renderHistoryPage();
        renderStats();
        notify('Đã khôi phục lượt lịch sử.');
      }
    });
  }

  async function openHistoryReview(item, snap, btnEl) {
    if (!snap) return;
    const targetExam = exams.find(e => e && e.id === snap.examId);
    if (!targetExam) {
      notify('Không tìm thấy bộ đề gốc (có thể đã bị xóa) nên chưa xem lại được.');
      return;
    }
    const prevLabel = btnEl ? btnEl.textContent : '';
    if (btnEl) {
      btnEl.disabled = true;
      btnEl.textContent = 'Đang tải...';
    }
    try {
      const loaded = await ensureExamLoaded(targetExam);
      const qById = new Map();
      loaded.questions.forEach(q => {
        if (q && q.id) qById.set(q.id, q);
      });
      const reconstructed = [];
      const answers = {};
      const oldToNewIdx = new Map();
      snap.qIds.forEach((qid, oldIdx) => {
        const origQ = qById.get(qid);
        if (!origQ) return;
        const newIdx = reconstructed.length;
        oldToNewIdx.set(oldIdx, newIdx);
        reconstructed.push({
          ...origQ,
          options: origQ.options.slice(),
          optionMap: [0, 1, 2, 3],
          answerIndex: origQ.answerIndex,
          displayAnswerIndex: origQ.answerIndex
        });
        const pick = snap.picks[oldIdx];
        if (Number.isInteger(pick) && pick >= 0 && pick <= 3) {
          answers[newIdx] = pick;
        }
      });
      if (!reconstructed.length) {
        notify('Bộ đề gốc đã thay đổi nên chưa mở lại được chi tiết bài làm.');
        return;
      }
      const mappedFlags = (snap.flags || [])
        .map(oldIdx => oldToNewIdx.get(oldIdx))
        .filter(n => Number.isInteger(n));
      let correct = 0;
      let wrong = 0;
      let blank = 0;
      const topics = {};
      reconstructed.forEach((q, idx) => {
        const ans = answers[idx];
        const isCorrect = ans === q.displayAnswerIndex;
        if (ans === undefined) blank += 1;
        else if (isCorrect) correct += 1;
        else wrong += 1;
        const tKey = q.topic || 'Khác';
        if (!topics[tKey]) topics[tKey] = { correct: 0, total: 0 };
        topics[tKey].total += 1;
        if (isCorrect) topics[tKey].correct += 1;
      });
      const total = reconstructed.length;
      sourceExam = loaded;
      activeExam = loaded;
      lastResult = {
        examId: loaded.id,
        sourceExamId: loaded.id,
        examTitle: item.examTitle || loaded.title,
        mode: snap.mode || 'exam',
        isSubsetPractice: false,
        isHistoryReview: true,
        previewOnly: true,
        score10: total ? Math.round((correct / total) * 1000) / 100 : (Number.isFinite(Number(snap.score)) ? Number(snap.score) : 0),
        correct,
        wrong,
        blank,
        total,
        flagged: mappedFlags.length,
        elapsedMs: snap.durationMs || 0,
        questions: reconstructed,
        answers,
        flags: mappedFlags,
        topics,
        finishedAt: snap.finishedAt || item.finishedAt || Date.now()
      };
      showPage('results-page');
    } catch (err) {
      notify(err && err.message ? err.message : 'Không thể tải dữ liệu bộ đề để xem lại.');
    } finally {
      if (btnEl) {
        btnEl.disabled = false;
        btnEl.textContent = prevLabel;
      }
    }
  }

  function renderHistoryPage() {
    const rawAsc = ExamStorage.getHistory();
    const snapshots = typeof ExamStorage.getHistorySnapshots === 'function' ? ExamStorage.getHistorySnapshots() : [];

    // Compute progress deltas against immediately preceding full run of same examId
    const prevScoreByExam = new Map();
    const deltaByRef = new WeakMap();
    rawAsc.forEach(item => {
      if (!item || !item.examId || item.isSubsetPractice) return;
      const curScore = Number(item.score10);
      if (!Number.isFinite(curScore)) return;
      if (prevScoreByExam.has(item.examId)) {
        const prevScore = prevScoreByExam.get(item.examId);
        deltaByRef.set(item, {
          prev: prevScore,
          cur: curScore,
          diff: Math.round((curScore - prevScore) * 10) / 10
        });
      }
      prevScoreByExam.set(item.examId, curScore);
    });

    // Populate exam filter options
    const filterBar = $('history-filter-bar');
    if (filterBar) filterBar.classList.toggle('hidden', rawAsc.length === 0);
    const examSelect = $('history-exam-filter');
    if (examSelect) {
      const seenExams = new Map();
      rawAsc.forEach(item => {
        if (!item) return;
        const id = item.examId || item.examTitle || 'khac';
        if (!seenExams.has(id)) seenExams.set(id, item.examTitle || id);
      });
      if (historyExamFilter !== 'all' && !seenExams.has(historyExamFilter)) {
        historyExamFilter = 'all';
      }
      const opts = [
        { value: 'all', label: 'Mọi bộ đề' },
        ...Array.from(seenExams.entries()).map(([value, label]) => ({ value, label }))
      ];
      examSelect.replaceChildren(...opts.map(o => {
        const opt = document.createElement('option');
        opt.value = o.value;
        opt.textContent = o.label;
        return opt;
      }));
      examSelect.value = historyExamFilter;
    }
    document.querySelectorAll('[data-history-mode]').forEach(btn => {
      const active = btn.dataset.historyMode === historyModeFilter;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-pressed', active ? 'true' : 'false');
    });

    const hist = rawAsc.slice().reverse().filter(item => {
      if (!item) return false;
      const itemExamKey = item.examId || item.examTitle || 'khac';
      if (historyExamFilter !== 'all' && itemExamKey !== historyExamFilter) return false;
      if (historyModeFilter === 'exam' && item.mode === 'practice') return false;
      if (historyModeFilter === 'practice' && item.mode !== 'practice') return false;
      return true;
    });

    text(
      'history-summary',
      rawAsc.length === hist.length
        ? `${rawAsc.length} lượt thi`
        : `${hist.length} / ${rawAsc.length} lượt thi`
    );

    const list = $('history-list');
    list.replaceChildren();
    $('history-empty').classList.toggle('hidden', rawAsc.length > 0);
    const filteredEmpty = $('history-filtered-empty');
    if (filteredEmpty) filteredEmpty.classList.toggle('hidden', !(rawAsc.length > 0 && hist.length === 0));

    hist.forEach(item => {
      const snap = findSnapshotForHistory(item, snapshots);
      const delta = deltaByRef.get(item) || null;
      const card = document.createElement('article');
      card.className = 'review-card history-card ' +
        ((Number(item.score10) || 0) >= 8 ? 'is-correct' : (Number(item.score10) || 0) >= 5 ? 'is-flagged' : 'is-blank') +
        (snap ? ' has-snapshot' : '');

      const headRow = document.createElement('div');
      headRow.className = 'history-card-head';
      const h = document.createElement('h3');
      h.textContent = item.examTitle || 'Bài thi';
      headRow.append(h);

      if (delta) {
        const badge = document.createElement('span');
        const dir = delta.diff > 0 ? 'is-up' : delta.diff < 0 ? 'is-down' : 'is-flat';
        badge.className = `history-delta ${dir} num`;
        const sign = delta.diff > 0 ? '+' : '';
        badge.textContent = `${delta.prev.toFixed(1)} → ${delta.cur.toFixed(1)} (${sign}${delta.diff.toFixed(1)})`;
        headRow.append(badge);
      }

      const meta = document.createElement('p');
      meta.className = 'exam-meta';
      const tag = document.createElement('span');
      tag.className = 'mode-tag' + (item.mode === 'practice' ? ' is-practice' : '');
      tag.textContent = modeLabel(item.mode);
      const timeSpan = document.createElement('span');
      timeSpan.textContent = formatDateTime(item.finishedAt);
      meta.append(tag, timeSpan);
      if (item.isSubsetPractice) {
        const subTag = document.createElement('span');
        subTag.className = 'subset-tag';
        subTag.textContent = 'Luyện nhanh';
        meta.append(subTag);
      }

      const blankCount = Number.isFinite(Number(item.blank))
        ? Number(item.blank)
        : Math.max(0, (Number(item.total) || 0) - (Number(item.correct) || 0) - (Number(item.wrong) || 0));
      const wrongCount = Number.isFinite(Number(item.wrong))
        ? Number(item.wrong)
        : Math.max(0, (Number(item.total) || 0) - (Number(item.correct) || 0) - blankCount);

      const stats = document.createElement('p');
      stats.className = 'review-answer';
      stats.textContent = `Điểm: ${item.score10 ?? 0}/10 · Đúng ${item.correct ?? 0}/${item.total ?? 0} · Sai ${wrongCount} · Bỏ trống ${blankCount}`;

      const actions = document.createElement('div');
      actions.className = 'review-card-actions';
      if (snap) {
        const viewBtn = safeButton('Xem lại chi tiết →', 'button secondary compact', ev => {
          ev.stopPropagation();
          openHistoryReview(item, snap, viewBtn);
        });
        actions.append(viewBtn);
        card.addEventListener('click', ev => {
          const el = ev.target && ev.target.nodeType === 1 ? ev.target : null;
          if (el && el.closest('button,a')) return;
          openHistoryReview(item, snap, viewBtn);
        });
      }
      const delBtn = safeButton('Xóa', 'text-button history-del-btn', ev => {
        ev.stopPropagation();
        deleteHistoryWithUndo(item, snap);
      });
      delBtn.setAttribute('aria-label', `Xóa lượt thi ${item.examTitle || 'này'}`);
      actions.append(delBtn);

      card.append(headRow, meta, stats, actions);
      list.append(card);
    });
  }

  function startTrapDrill() {
    const traps = ExamStorage.getWrongBook()
      .filter(item => (Number(item.wrongCount) || 1) >= 2)
      .sort((a, b) => {
        const diff = (Number(b.wrongCount) || 1) - (Number(a.wrongCount) || 1);
        if (diff !== 0) return diff;
        return (Number(b.lastWrongAt) || 0) - (Number(a.lastWrongAt) || 0);
      })
      .slice(0, 20);
    if (!traps.length) {
      notify('Hiện chưa có câu bẫy nào bị sai từ 2 lần trở lên.');
      return;
    }
    const questions = traps.map((item, idx) => ({
      id: item.questionId || `trap-${idx + 1}`,
      topic: item.topic || 'Bẫy hay sai',
      text: item.text,
      options: item.options.slice(),
      optionMap: [0, 1, 2, 3],
      answerIndex: item.answerIndex,
      displayAnswerIndex: item.answerIndex,
      explanation: item.explanation || ''
    }));
    const base = {
      id: 'trap-drill',
      title: `Bẫy hay sai (${questions.length} câu)`,
      category: 'Bẫy hay sai',
      difficulty: 'Nâng cao',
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

  function extractHistoryEventMeta(q, examId, seqIndex) {
    const textStr = String(q.text || '');
    const ansStr = String((q.options && q.options[q.answerIndex]) || '');
    const expStr = String(q.explanation || '');
    const topicStr = String(q.topic || '');
    const topicNorm = normalizeVi(topicStr);
    const YEAR_RE = /\b(18[89]\d|19\d\d|20[0-2]\d)\b/g;
    const RANGE_RE = /\b(18[89]\d|19\d\d|20[0-2]\d)\s*[–—-]\s*(18[89]\d|19\d\d|20[0-2]\d)\b/;

    const pickFrom = str => {
      if (!str) return null;
      const range = str.match(RANGE_RE);
      if (range) {
        const y1 = Number(range[1]);
        const y2 = Number(range[2]);
        if (y1 >= 1880 && y2 <= 2025) return { year: y1, label: `${y1}–${y2}` };
      }
      const matches = str.match(YEAR_RE);
      if (matches && matches.length) {
        const nums = matches.map(Number).filter(y => y >= 1880 && y <= 2025);
        if (nums.length) return { year: Math.min(...nums), label: String(nums[0]) };
      }
      return null;
    };

    const extracted = pickFrom(textStr) || pickFrom(ansStr) || pickFrom(expStr);
    let sortYear = extracted ? extracted.year : 1930;
    let yearLabel = extracted ? extracted.label : '';

    if (!extracted) {
      if (topicNorm.includes('boi canh')) { sortYear = 1920; yearLabel = 'Đầu TK XX'; }
      else if (topicNorm.includes('thanh lap')) { sortYear = 1930; yearLabel = '1930'; }
      else if (topicNorm.includes('1930')) { sortYear = 1939; yearLabel = '1930–1945'; }
      else if (topicNorm.includes('chong phap')) { sortYear = 1946; yearLabel = '1945–1954'; }
      else if (topicNorm.includes('chong my')) { sortYear = 1960; yearLabel = '1954–1975'; }
      else if (topicNorm.includes('1975') && topicNorm.includes('1986')) { sortYear = 1976; yearLabel = '1975–1986'; }
      else if (topicNorm.includes('doi moi') && topicNorm.includes('1991')) { sortYear = 1991; yearLabel = '1986–1996'; }
      else if (topicNorm.includes('cnh')) { sortYear = 1998; yearLabel = '1996–2011'; }
      else if (topicNorm.includes('2011')) { sortYear = 2011; yearLabel = '2011–2018'; }
      else if (examId && examId.includes('81')) { sortYear = 1986; yearLabel = '1975–2018'; }
      else { sortYear = 1930; yearLabel = '1930–1945'; }
    }

    let phase = '1930-1945';
    if (examId && examId.includes('81')) {
      phase = '1975-2018';
    } else if (sortYear >= 1976 || (sortYear === 1975 && (topicNorm.includes('1975–1986') || normalizeVi(textStr).includes('hiep thuong')))) {
      phase = '1975-2018';
    } else if (sortYear >= 1955 || (sortYear === 1954 && topicNorm.includes('chong my'))) {
      phase = '1954-1975';
    } else if (sortYear >= 1946 || (sortYear === 1945 && topicNorm.includes('chong phap'))) {
      phase = '1945-1954';
    } else {
      phase = '1930-1945';
    }

    return {
      key: `${examId}::${q.id || seqIndex}`,
      examId,
      seqIndex,
      phase,
      sortYear,
      yearLabel,
      question: q
    };
  }

  function renderTimelinePage() {
    const list = $('timeline-list');
    const emptyEl = $('timeline-empty');
    const loadEl = $('timeline-loading');
    const practiceBtn = $('timeline-practice-phase');
    if (loadEl) loadEl.classList.toggle('hidden', !timelineLoading);
    if (!list) return;

    const chipHolder = $('timeline-phase-chips');
    if (chipHolder) {
      chipHolder.replaceChildren(...TIMELINE_PHASES.map(ph => {
        const count = ph.id === 'all'
          ? timelineEvents.length
          : timelineEvents.filter(ev => ev.phase === ph.id).length;
        const active = timelinePhaseFilter === ph.id;
        const label = timelineLoaded ? `${ph.label} (${count})` : ph.label;
        const b = safeButton(label, 'filter-chip' + (active ? ' active' : ''), () => {
          timelinePhaseFilter = ph.id;
          renderTimelinePage();
        });
        b.dataset.timelinePhase = ph.id;
        b.setAttribute('aria-pressed', active ? 'true' : 'false');
        return b;
      }));
    }

    const filtered = timelinePhaseFilter === 'all'
      ? timelineEvents
      : timelineEvents.filter(ev => ev.phase === timelinePhaseFilter);

    if (practiceBtn) {
      practiceBtn.disabled = filtered.length === 0;
      practiceBtn.textContent = filtered.length > 0
        ? `Ôn nhanh giai đoạn này (${filtered.length} câu)`
        : 'Ôn nhanh giai đoạn này';
    }

    if (timelineLoading) {
      list.replaceChildren();
      if (emptyEl) emptyEl.classList.add('hidden');
      text('timeline-summary', 'Đang tải dữ liệu...');
      return;
    }

    text(
      'timeline-summary',
      `${filtered.length} mốc sự kiện${timelinePhaseFilter !== 'all' ? ` · giai đoạn ${timelinePhaseFilter.replace('-', '–')}` : ' · sắp xếp tăng dần theo năm'}`
    );

    if (emptyEl) emptyEl.classList.toggle('hidden', filtered.length > 0);
    list.replaceChildren();

    filtered.forEach(evItem => {
      const q = evItem.question;
      const card = document.createElement('article');
      card.className = 'timeline-card panel';

      const yearCol = document.createElement('div');
      yearCol.className = 'timeline-year-col';
      const yearBadge = document.createElement('span');
      yearBadge.className = 'timeline-year-badge num';
      yearBadge.textContent = evItem.yearLabel;
      const dot = document.createElement('i');
      dot.className = 'timeline-dot';
      dot.setAttribute('aria-hidden', 'true');
      yearCol.append(yearBadge, dot);

      const body = document.createElement('div');
      body.className = 'timeline-body';
      const topic = document.createElement('span');
      topic.className = 'topic-label';
      topic.textContent = q.topic || 'Lịch sử Đảng';

      const stem = document.createElement('h3');
      stem.className = 'timeline-question';
      stem.textContent = q.text;

      const details = document.createElement('details');
      details.className = 'review-details timeline-details';
      const summary = document.createElement('summary');
      summary.textContent = 'Xem đáp án & giải thích';
      const inner = document.createElement('div');
      inner.className = 'timeline-answer-wrap';
      const ans = document.createElement('p');
      ans.className = 'review-answer';
      ans.textContent = `Đáp án đúng: ${q.options[q.answerIndex]}`;
      inner.append(ans);
      if (q.explanation) {
        const expDiv = document.createElement('div');
        expDiv.className = 'explanation';
        appendFormattedExplanation(expDiv, q.explanation);
        inner.append(expDiv);
      }
      details.append(summary, inner);

      body.append(topic, stem, details);
      card.append(yearCol, body);
      list.append(card);
    });
  }

  async function ensureTimelineLoadedAndRender() {
    if (timelineLoaded) {
      renderTimelinePage();
      return;
    }
    const historyExams = exams.filter(e => e && !isCustomExam(e) && categorySlug(e.category) === 'lsd');
    if (!historyExams.length) {
      if (!exams.length) {
        pendingTimelineOpen = true;
        timelineLoading = true;
        renderTimelinePage();
        return;
      }
      timelineLoaded = true;
      timelineEvents = [];
      renderTimelinePage();
      return;
    }
    if (timelineLoading) {
      renderTimelinePage();
      return;
    }
    timelineLoading = true;
    renderTimelinePage();
    try {
      const loadedBanks = await Promise.all(historyExams.map(ensureExamLoaded));
      const seen = new Set();
      const events = [];
      let seq = 0;
      loadedBanks.forEach(bank => {
        (bank.questions || []).forEach(q => {
          const dedupKey = normalizeVi(q.text).slice(0, 140);
          if (!dedupKey || seen.has(dedupKey)) return;
          seen.add(dedupKey);
          events.push(extractHistoryEventMeta(q, bank.id, seq++));
        });
      });
      events.sort((a, b) => a.sortYear - b.sortYear || a.seqIndex - b.seqIndex);
      timelineEvents = events;
      timelineLoaded = true;
    } catch (err) {
      notify(err && err.message ? err.message : 'Không thể tải dữ liệu Lịch sử Đảng để dựng Timeline.');
    } finally {
      timelineLoading = false;
      renderTimelinePage();
    }
  }

  function startTimelinePhasePractice() {
    const filtered = timelinePhaseFilter === 'all'
      ? timelineEvents
      : timelineEvents.filter(ev => ev.phase === timelinePhaseFilter);
    if (!filtered.length) return;
    const label = timelinePhaseFilter === 'all' ? 'Tổng hợp' : timelinePhaseFilter.replace('-', '–');
    const questions = filtered.map((ev, idx) => ({
      ...ev.question,
      id: ev.question.id || `tl-${idx + 1}`,
      options: ev.question.options.slice(),
      optionMap: [0, 1, 2, 3],
      answerIndex: ev.question.answerIndex,
      displayAnswerIndex: ev.question.answerIndex
    }));
    const base = {
      id: 'timeline-drill',
      title: `Timeline Lịch sử Đảng · ${label}`,
      category: 'Lịch sử Đảng',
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
      shuffleAnswers: true
    });
  }

  function getToanReplyFor(item) {
    if (!item || typeof ExamStorage.getToanReplies !== 'function') return null;
    const map = ExamStorage.getToanReplies();
    const qid = item.questionId || item.id || '';
    if (qid && map[qid]) return map[qid];
    if (item.key && map[item.key]) return map[item.key];
    return null;
  }

  function buildToanReplyNode(replyObj) {
    const box = document.createElement('div');
    box.className = 'toan-reply-box';
    const head = document.createElement('strong');
    head.className = 'toan-reply-title';
    head.textContent = 'Toàn nhắn riêng về câu này:';
    const body = document.createElement('p');
    body.className = 'toan-reply-text';
    body.textContent = replyObj.reply;
    box.append(head, body);
    if (replyObj.answeredAt) {
      const ts = Number(replyObj.answeredAt);
      const timeText = Number.isFinite(ts) && ts > 0 ? formatDateTime(ts) : String(replyObj.answeredAt).trim();
      if (timeText) {
        const meta = document.createElement('small');
        meta.className = 'muted';
        meta.textContent = timeText;
        box.append(meta);
      }
    }
    return box;
  }

  async function handleCheckToanReplies(btnEl) {
    if (!window.ExamTelemetry || typeof window.ExamTelemetry.fetchReplies !== 'function') {
      notify('Chưa có trả lời mới từ Toàn.');
      return;
    }
    const prevLabel = btnEl ? btnEl.textContent : '';
    if (btnEl) {
      btnEl.disabled = true;
      btnEl.textContent = 'Đang kiểm tra...';
    }
    try {
      const userName = ExamStorage.getProfileName();
      const res = await window.ExamTelemetry.fetchReplies(userName);
      if (res && res.ok && res.hasEndpoint && Array.isArray(res.replies) && res.replies.length > 0) {
        const merged = ExamStorage.mergeToanReplies(res.replies);
        if ($('wrong-book-page').classList.contains('active')) renderWrongBookPage();
        const changed = (merged.added || 0) + (merged.updated || 0);
        if (changed > 0) {
          notify(`Đã nhận ${changed} lời nhắn trả lời mới từ Toàn 💌`, 4000);
        } else {
          notify('Chưa có trả lời mới từ Toàn (đã hiển thị các tin đã nhận).', 3200);
        }
      } else if (res && res.reason === 'offline') {
        notify('Bạn đang ngoại tuyến — thử kiểm tra lại khi có mạng nhé.', 3000);
      } else {
        notify('Chưa có trả lời mới từ Toàn.', 3000);
      }
    } catch (_) {
      notify('Chưa có trả lời mới từ Toàn.', 3000);
    } finally {
      if (btnEl) {
        btnEl.disabled = false;
        btnEl.textContent = prevLabel;
      }
    }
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
    markCloudLocalUpdated();
    renderWrongBookPage();
    renderDashboard();
    notify('Đã xóa câu khỏi sổ tay.', 5500, {
      label: 'Hoàn tác',
      onClick: () => {
        ExamStorage.restoreWrongQuestion(snapshot);
        markCloudLocalUpdated();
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
      appendFormattedExplanation(expEl, item.explanation || '', { emptyText: 'Chưa có giải thích cho câu hỏi này.' });
      expEl.classList.toggle('muted', !item.explanation);
    }
    const noteEl = $('flashcard-note');
    if (noteEl) {
      const savedNote = ExamStorage.getNote(getQuestionNoteKey(item));
      if (savedNote) {
        noteEl.textContent = `📝 Ghi chú của bạn: ${savedNote}`;
        noteEl.classList.remove('hidden');
      } else {
        noteEl.textContent = '';
        noteEl.classList.add('hidden');
      }
    }
    const replyEl = $('flashcard-toan-reply');
    if (replyEl) {
      const replyObj = getToanReplyFor(item);
      if (replyObj) {
        replyEl.replaceChildren(...buildToanReplyNode(replyObj).childNodes);
        replyEl.classList.remove('hidden');
      } else {
        replyEl.replaceChildren();
        replyEl.classList.add('hidden');
      }
    }
    setFlashcardFlipped(flashcardFlipped);
    $('flashcard-prev').disabled = items.length <= 1;
    $('flashcard-next').disabled = items.length <= 1;
  }

  function restoreFlashcardSnapshot(snapshot, prevFlipped, myToken) {
    if (myToken !== flashcardUndoToken) return;
    flashcardUndoToken += 1;
    ExamStorage.restoreWrongQuestion(snapshot);
    markCloudLocalUpdated();
    const after = getFilteredWrongBook(getOrderedFlashcards());
    const idx = after.findIndex(x => x.key === snapshot.key);
    flashcardIndex = idx >= 0 ? idx : 0;
    flashcardFlipped = Boolean(prevFlipped);
    renderWrongBookPage();
    renderDashboard();
    notify('Đã hoàn tác đánh giá thẻ.');
  }

  function handleFlashcardForgot() {
    const items = getFilteredWrongBook(getOrderedFlashcards());
    if (!items.length) return;
    const current = items[flashcardIndex];
    const snapshot = { ...current, options: Array.isArray(current.options) ? current.options.slice() : [] };
    const prevFlipped = flashcardFlipped;
    const myToken = ++flashcardUndoToken;
    const nextKey = items.length > 1 ? items[(flashcardIndex + 1) % items.length].key : current.key;
    ExamStorage.updateWrongQuestion(current.key, {
      box: 0,
      nextReviewAt: Date.now(),
      wrongCount: (current.wrongCount || 1) + 1
    });
    markCloudLocalUpdated();
    const reordered = getFilteredWrongBook(getOrderedFlashcards());
    const nextIdx = reordered.findIndex(x => x.key === nextKey);
    flashcardFlipped = false;
    flashcardIndex = nextIdx >= 0 ? nextIdx : 0;
    renderWrongBookPage();
    notify('Đã đưa thẻ về nhóm Mới sai.', 5000, {
      label: 'Hoàn tác',
      onClick: () => restoreFlashcardSnapshot(snapshot, prevFlipped, myToken, false)
    });
  }

  function handleFlashcardKnown(triggerEl) {
    const dueBefore = ExamStorage.getWrongBook().filter(isWrongDue).length;
    const items = getFilteredWrongBook(getOrderedFlashcards());
    if (!items.length) return;
    const current = items[flashcardIndex];
    const snapshot = { ...current, options: Array.isArray(current.options) ? current.options.slice() : [] };
    const prevFlipped = flashcardFlipped;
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
          const myToken = ++flashcardUndoToken;
          ExamStorage.updateWrongQuestion(current.key, {
            box: 2,
            nextReviewAt: Date.now() + 3 * 86400000
          });
          ExamStorage.removeWrongQuestion(current.key);
          markCloudLocalUpdated();
          const after = getFilteredWrongBook(getOrderedFlashcards());
          const idx = after.findIndex(x => x.key === nextKey);
          flashcardIndex = idx >= 0 ? idx : 0;
          flashcardFlipped = false;
          renderWrongBookPage();
          renderDashboard();
          const dueAfter = ExamStorage.getWrongBook().filter(isWrongDue).length;
          if (dueBefore > 0 && dueAfter === 0) maybeTriggerDailyVoucher('flashcards');
          notify('Đã gỡ câu đã thuộc khỏi sổ tay.', 5000, {
            label: 'Hoàn tác',
            onClick: () => restoreFlashcardSnapshot(snapshot, prevFlipped, myToken, true)
          });
        },
        onCancel: () => {
          renderWrongBookPage();
        }
      });
      return;
    }

    const myToken = ++flashcardUndoToken;
    ExamStorage.updateWrongQuestion(current.key, {
      box: nextBox,
      nextReviewAt: Date.now() + delayDays * 86400000
    });
    markCloudLocalUpdated();
    flashcardFlipped = false;
    const reordered = getFilteredWrongBook(getOrderedFlashcards());
    const nextIdx = reordered.findIndex(x => x.key === nextKey);
    flashcardIndex = nextIdx >= 0 ? nextIdx : 0;
    renderWrongBookPage();
    renderDashboard();
    const dueAfter = ExamStorage.getWrongBook().filter(isWrongDue).length;
    if (dueBefore > 0 && dueAfter === 0) maybeTriggerDailyVoucher('flashcards');
    notify('Đã chuyển thẻ sang Đang nhớ (ôn lại sau 1 ngày).', 5000, {
      label: 'Hoàn tác',
      onClick: () => restoreFlashcardSnapshot(snapshot, prevFlipped, myToken, false)
    });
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
        const exp = document.createElement('div');
        exp.className = 'explanation';
        appendFormattedExplanation(exp, item.explanation);
        details.append(summary, exp);
        card.append(details);
      }
      const savedNote = ExamStorage.getNote(getQuestionNoteKey(item));
      if (savedNote) {
        const noteBox = document.createElement('p');
        noteBox.className = 'personal-note-box';
        noteBox.textContent = `📝 Ghi chú của bạn: ${savedNote}`;
        card.append(noteBox);
      }
      const replyObj = getToanReplyFor(item);
      if (replyObj) {
        card.append(buildToanReplyNode(replyObj));
      }

      const actions = document.createElement('div');
      actions.className = 'review-card-actions';
      const qNumMatch = String(item.questionId || '').match(/\d+/);
      const qNum = qNumMatch ? Number(qNumMatch[0]) : idx + 1;
      const askBtn = safeButton('? Hỏi Toàn', 'button subtle compact ask-toan-btn', ev => {
        openAskToan(item.examTitle || 'Sổ tay câu sai', qNum, item.text, ev.currentTarget, item.questionId || '');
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
    if (window.ExamImporter && typeof window.ExamImporter.downloadExamJson === 'function') {
      const res = window.ExamImporter.downloadExamJson(e);
      if (res && res.ok) notify(`Đã xuất tệp ${res.filename}.`);
      else notify((res && res.message) || 'Chưa xuất được tệp JSON lúc này.');
      return;
    }
    const blob = new Blob([JSON.stringify(e, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = e.id + '.json';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  function deleteExam(id, triggerEl) {
    const target = exams.find(e => e && e.id === id);
    const label = target && target.title ? `"${target.title}"` : 'bộ đề tự nhập này';
    openConfirmDialog({
      eyebrow: 'XÁC NHẬN XÓA',
      title: 'Xóa đề tự nhập?',
      message: `Bộ đề ${label} sẽ bị gỡ khỏi thư viện trên thiết bị của bạn (có thể Hoàn tác trong 5 giây).`,
      confirmLabel: 'Xóa bộ đề',
      cancelLabel: 'Hủy',
      triggerEl,
      onConfirm: () => {
        let removed = null;
        let removedIndex = -1;
        if (window.ExamImporter && typeof window.ExamImporter.removeCustomExam === 'function') {
          const res = window.ExamImporter.removeCustomExam(id);
          if (!res || !res.ok) return;
          removed = res.removed;
          removedIndex = res.index;
        } else {
          const list = ExamStorage.getCustomExams();
          removedIndex = list.findIndex(e => e && e.id === id);
          if (removedIndex === -1) return;
          removed = list[removedIndex];
          const custom = list.filter(e => e && e.id !== id);
          if (!ExamStorage.saveCustomExams(custom)) return;
        }
        exams = exams.filter(e => e.id !== id);
        const draft = ExamStorage.getDraft();
        if (draft && draft.examId === id) {
          stopClock();
          session = null;
          ExamStorage.clearDraft();
        }
        markCloudLocalUpdated();
        renderDashboard();
        notify('Đã xóa bộ đề tự nhập.', 5000, {
          label: 'Hoàn tác',
          onClick: () => {
            if (!removed) return;
            let ok = false;
            if (window.ExamImporter && typeof window.ExamImporter.restoreCustomExam === 'function') {
              ok = Boolean(window.ExamImporter.restoreCustomExam(removed, removedIndex).ok);
            } else {
              const cur = ExamStorage.getCustomExams().filter(item => item && item.id !== removed.id);
              const at = removedIndex >= 0 ? Math.min(cur.length, removedIndex) : cur.length;
              cur.splice(at, 0, removed);
              ok = ExamStorage.saveCustomExams(cur);
            }
            if (!ok) {
              notify('Chưa khôi phục được bộ đề vì bộ nhớ đầy.');
              return;
            }
            const catalogOnly = exams.filter(item => !isCustomExam(item));
            const nextCustom = ExamStorage.getCustomExams().map(item => ({ ...item, isCustom: true, custom: true }));
            exams = catalogOnly.concat(nextCustom);
            markCloudLocalUpdated();
            renderDashboard();
            notify(`Đã khôi phục đề "${removed.title}".`);
          }
        });
      }
    });
  }

  function clearAllUserData(triggerEl) {
    openConfirmDialog({
      eyebrow: 'CẢNH BÁO',
      title: 'Xóa toàn bộ dữ liệu?',
      message: 'Sẽ xóa lịch sử làm bài (kèm bản xem lại chi tiết), bài làm dở, sổ tay câu sai, ngày thi, lịch hoạt động 30 ngày, thông tin đồng bộ, phiên Pomodoro, lời nhắn trả lời, điểm gần nhất và các đề tự nhập. Giao diện sáng/tối, cỡ chữ và âm thanh được giữ nguyên.',
      confirmLabel: 'Xóa tất cả',
      cancelLabel: 'Hủy',
      triggerEl,
      onConfirm: () => {
        stopClock();
        session = null;
        lastResult = null;
        sourceExam = null;
        pendingExpiredDraft = null;
        historyExamFilter = 'all';
        historyModeFilter = 'all';
        ExamStorage.clearAll();
        if (window.ExamFocus && typeof window.ExamFocus.onDataCleared === 'function') {
          window.ExamFocus.onDataCleared();
        }
        exams = exams.filter(e => !isCustomExam(e));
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
      historySnapshots: ExamStorage.getHistorySnapshots(),
      customExams: ExamStorage.getCustomExams(),
      lastResults: ExamStorage.getLastResults(),
      wrongBook: ExamStorage.getWrongBook(),
      studyGoal: ExamStorage.getStudyGoal(),
      examDates: typeof ExamStorage.getExamDates === 'function' ? ExamStorage.getExamDates() : {},
      dailyActivity: typeof ExamStorage.getDailyActivity === 'function' ? ExamStorage.getDailyActivity() : {},
      focus: typeof ExamStorage.getFocus === 'function' ? ExamStorage.getFocus() : { preset: '25-5', autoSwitch: false, sessionsByDate: {} },
      ytSaved: typeof ExamStorage.getYtSaved === 'function' ? ExamStorage.getYtSaved() : [],
      notes: ExamStorage.getNotes(),
      vouchers: ExamStorage.getVouchers(),
      toanReplies: ExamStorage.getToanReplies()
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
    if (backup.notes && typeof backup.notes === 'object' && !Array.isArray(backup.notes)) {
      const mergedNotes = { ...ExamStorage.getNotes() };
      Object.entries(backup.notes).forEach(([k, v]) => {
        if (typeof k === 'string' && k.trim() && typeof v === 'string' && v.trim()) {
          if (!mergedNotes[k]) mergedNotes[k] = v.trim().slice(0, 1000);
        }
      });
      ExamStorage.setNotes(mergedNotes);
    }
    if (Array.isArray(backup.vouchers) && backup.vouchers.length) {
      const vMap = new Map(ExamStorage.getVouchers().map(v => [v.dateKey, v]));
      backup.vouchers.forEach(item => {
        if (!item || typeof item !== 'object' || typeof item.dateKey !== 'string' || !item.dateKey.trim()) return;
        const prev = vMap.get(item.dateKey);
        if (prev) {
          vMap.set(item.dateKey, {
            ...prev,
            redeemed: Boolean(prev.redeemed || item.redeemed),
            redeemedAt: prev.redeemedAt || Number(item.redeemedAt) || 0
          });
        } else {
          vMap.set(item.dateKey, item);
        }
      });
      ExamStorage.setVouchers(Array.from(vMap.values()));
    }
    if (Array.isArray(backup.historySnapshots) && backup.historySnapshots.length && typeof ExamStorage.setHistorySnapshots === 'function') {
      const snapMap = new Map(
        ExamStorage.getHistorySnapshots().map(s => [`${s.examId}|${s.finishedAt}`, s])
      );
      backup.historySnapshots.forEach(s => {
        if (!s || typeof s !== 'object' || !s.examId || !s.finishedAt) return;
        snapMap.set(`${s.examId}|${s.finishedAt}`, s);
      });
      ExamStorage.setHistorySnapshots(Array.from(snapMap.values()));
    }
    if (backup.toanReplies && typeof backup.toanReplies === 'object' && !Array.isArray(backup.toanReplies) && typeof ExamStorage.setToanReplies === 'function') {
      const mergedReplies = { ...ExamStorage.getToanReplies() };
      Object.entries(backup.toanReplies).forEach(([qid, entry]) => {
        if (!qid || !entry || typeof entry !== 'object' || typeof entry.reply !== 'string' || !entry.reply.trim()) return;
        if (!mergedReplies[qid]) mergedReplies[qid] = entry;
      });
      ExamStorage.setToanReplies(mergedReplies);
    }
    if (backup.focus && typeof backup.focus === 'object' && !Array.isArray(backup.focus) && typeof ExamStorage.setFocus === 'function') {
      const currFocus = ExamStorage.getFocus();
      const inc = backup.focus;
      const mergedSessions = { ...(currFocus.sessionsByDate || {}) };
      if (inc.sessionsByDate && typeof inc.sessionsByDate === 'object' && !Array.isArray(inc.sessionsByDate)) {
        Object.keys(inc.sessionsByDate).forEach(k => {
          const val = Math.floor(Number(inc.sessionsByDate[k]));
          if (Number.isFinite(val) && val > 0) mergedSessions[k] = Math.max(mergedSessions[k] || 0, val);
        });
      }
      ExamStorage.setFocus({
        preset: typeof inc.preset === 'string' ? inc.preset : currFocus.preset,
        autoSwitch: typeof inc.autoSwitch === 'boolean' ? inc.autoSwitch : currFocus.autoSwitch,
        sessionsByDate: mergedSessions
      });
      if (window.ExamFocus && typeof window.ExamFocus.onDataCleared === 'function') {
        window.ExamFocus.onDataCleared();
      }
    }
    if (Array.isArray(backup.ytSaved) && backup.ytSaved.length && typeof ExamStorage.setYtSaved === 'function') {
      const existingYt = ExamStorage.getYtSaved();
      ExamStorage.setYtSaved(existingYt.concat(backup.ytSaved));
      if (window.ExamFocus && typeof window.ExamFocus.onDataCleared === 'function') {
        window.ExamFocus.onDataCleared();
      }
    }

    if (backup.examDates && typeof backup.examDates === 'object' && !Array.isArray(backup.examDates) && typeof ExamStorage.setExamDates === 'function') {
      const mergedDates = { ...ExamStorage.getExamDates() };
      const cleanIncoming = typeof ExamStorage.sanitizeExamDates === 'function'
        ? ExamStorage.sanitizeExamDates(backup.examDates)
        : {};
      Object.entries(cleanIncoming).forEach(([examId, entry]) => {
        if (!mergedDates[examId]) mergedDates[examId] = entry;
      });
      ExamStorage.setExamDates(mergedDates);
    }
    if (backup.dailyActivity && typeof backup.dailyActivity === 'object' && !Array.isArray(backup.dailyActivity) && typeof ExamStorage.setDailyActivity === 'function') {
      const mergedAct = { ...ExamStorage.getDailyActivity() };
      const cleanAct = typeof ExamStorage.sanitizeDailyActivity === 'function'
        ? ExamStorage.sanitizeDailyActivity(backup.dailyActivity)
        : {};
      Object.entries(cleanAct).forEach(([dateKey, count]) => {
        mergedAct[dateKey] = Math.max(mergedAct[dateKey] || 0, count);
      });
      ExamStorage.setDailyActivity(mergedAct);
    }

    const normalizedCustom = nextExams.map(item => ({ ...item, isCustom: true, custom: true }));
    exams = exams.filter(item => !isCustomExam(item)).concat(normalizedCustom);
    markCloudLocalUpdated();
    renderDashboard();
    notify(`Khôi phục xong: ${accepted.length} đề mới, ${validHistory.length} lượt thi đã gộp.`);
  }

  function importExam(exam) {
    const v = ExamParser.validateExam(exam);
    if (!v.ok) throw Error(v.errors.slice(0, 3).join(' '));
    exam.custom = true;
    exam.isCustom = true;
    if (exams.some(e => e.id === exam.id)) exam.id = 'custom-' + Date.now();
    const list = ExamStorage.getCustomExams();
    list.push(exam);
    if (!ExamStorage.saveCustomExams(list)) throw Error('Bộ nhớ thiết bị không đủ.');
    exams.push(exam);
    markCloudLocalUpdated();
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
  applyQuestionFontScale(ExamStorage.getFontSize());

  // Mode card selection sync (avoids stale :has(:checked) border on mobile WebKit)
  document.querySelectorAll('input[name="mode"]').forEach(radio => {
    radio.addEventListener('change', () => {
      syncModeCards();
      syncSetupDurationVisibility();
      recalcSetupDuration($('setup-count').value);
    });
  });
  const setupDurationInput = $('setup-duration');
  if (setupDurationInput) {
    setupDurationInput.addEventListener('input', () => { userEditedDuration = true; });
    setupDurationInput.addEventListener('change', () => { userEditedDuration = true; });
  }
  syncModeCards();
  syncSetupDurationVisibility();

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
  const heroTrapBtn = $('hero-trap-drill');
  if (heroTrapBtn) heroTrapBtn.addEventListener('click', startTrapDrill);
  const soundToggleBtn = $('sound-toggle');
  if (soundToggleBtn) {
    soundToggleBtn.addEventListener('click', () => {
      soundEnabled = !soundEnabled;
      ExamStorage.setSoundEnabled(soundEnabled);
      syncSoundButton();
      if (soundEnabled) playSoundTick();
      notify(soundEnabled ? 'Đã bật âm thanh phản hồi nhẹ.' : 'Đã tắt âm thanh phản hồi.', 2000);
    });
  }
  const resultsHistoryBackBtn = $('results-history-back');
  if (resultsHistoryBackBtn) resultsHistoryBackBtn.addEventListener('click', () => showPage('history-page'));
  const historyExamFilterEl = $('history-exam-filter');
  if (historyExamFilterEl) {
    historyExamFilterEl.addEventListener('change', () => {
      historyExamFilter = historyExamFilterEl.value || 'all';
      renderHistoryPage();
    });
  }
  document.querySelectorAll('[data-history-mode]').forEach(btn => {
    btn.addEventListener('click', () => {
      historyModeFilter = btn.dataset.historyMode || 'all';
      renderHistoryPage();
    });
  });
  const timelineHomeBtn = $('timeline-home');
  if (timelineHomeBtn) timelineHomeBtn.addEventListener('click', () => showPage('dashboard'));
  const timelinePracticeBtn = $('timeline-practice-phase');
  if (timelinePracticeBtn) timelinePracticeBtn.addEventListener('click', startTimelinePhasePractice);
  const checkRepliesBtn = $('check-toan-replies');
  if (checkRepliesBtn) {
    checkRepliesBtn.addEventListener('click', ev => handleCheckToanReplies(ev.currentTarget));
  }
  const feedbackCheckRepliesBtn = $('feedback-check-replies');
  if (feedbackCheckRepliesBtn) {
    feedbackCheckRepliesBtn.addEventListener('click', ev => handleCheckToanReplies(ev.currentTarget));
  }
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
      openAskToan(item.examTitle || 'Sổ tay câu sai', qNum, item.text, ev.currentTarget, item.questionId || '');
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
      openAskToan(origTitle, idx + 1, q.text, ev.currentTarget, q.id || '');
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
        markCloudLocalUpdated();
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
    recalcSetupDuration(next);
  });
  $('setup-count-inc').addEventListener('click', () => {
    if (!activeExam) return;
    const max = Math.max(1, getExamQuestionCount(activeExam));
    const next = Math.min(max, (Number($('setup-count').value) || 0) + 1);
    $('setup-count').value = next;
    syncSetupPresets(max);
    recalcSetupDuration(next);
  });
  $('setup-count').addEventListener('input', () => {
    if (!activeExam) return;
    syncSetupPresets(Math.max(1, getExamQuestionCount(activeExam)));
    recalcSetupDuration($('setup-count').value);
  });
  document.querySelectorAll('[data-preset-count]').forEach(btn => {
    btn.addEventListener('click', () => {
      if (!activeExam) return;
      const max = Math.max(1, getExamQuestionCount(activeExam));
      const val = btn.dataset.presetCount;
      const next = val === 'all' ? max : Math.min(max, Number(val) || max);
      $('setup-count').value = next;
      syncSetupPresets(max);
      recalcSetupDuration(next);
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
    if (!isValidDraft(d) || (exams.length && !isVirtualExamId(d.examId) && !exams.some(e => e && e.id === d.examId))) {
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
      markCloudLocalUpdated();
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
    pendingFeedbackQuestionId = typeof opts.questionId === 'string' ? opts.questionId.trim().slice(0, 120) : '';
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
  function openAskToan(examTitle, questionNumber, questionText, triggerEl, questionId = '') {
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
      questionId: typeof questionId === 'string' ? questionId : '',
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
  const openVoucherJarBtn = $('open-voucher-jar');
  if (openVoucherJarBtn) {
    openVoucherJarBtn.addEventListener('click', ev => {
      openVoucherJarModal(ev.currentTarget);
    });
  }
  const voucherSaveBtn = $('voucher-save-heart');
  if (voucherSaveBtn) {
    voucherSaveBtn.addEventListener('click', () => {
      persistActiveVoucher();
      activeVoucherMeta = null;
      closeDialog(true);
    });
  }
  const voucherClaimBtn = $('voucher-claim');
  if (voucherClaimBtn) {
    voucherClaimBtn.addEventListener('click', ev => {
      persistActiveVoucher();
      activeVoucherMeta = null;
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
      if (pendingFeedbackQuestionId) {
        payload.questionId = pendingFeedbackQuestionId;
      }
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

  function renderConfirmChips(container, indices, chipClass) {
    if (!container) return;
    const MAX_CHIPS = 12;
    const shown = indices.slice(0, MAX_CHIPS);
    const nodes = shown.map(idx => {
      const btn = safeButton(`Câu ${idx + 1}`, `confirm-chip ${chipClass}`, () => {
        if (!session) return;
        session.currentIndex = idx;
        saveDraft();
        closeDialog(false);
        renderQuestion();
        const card = $('question-card');
        if (card) card.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
      return btn;
    });
    const extra = indices.length - shown.length;
    if (extra > 0) {
      const more = document.createElement('span');
      more.className = 'confirm-chip-more num';
      more.textContent = `+${extra} câu khác`;
      nodes.push(more);
    }
    container.replaceChildren(...nodes);
  }

  $('submit-exam').addEventListener('click', ev => {
    if (!session) return;
    const total = session.questions.length;
    const blankIndices = [];
    for (let i = 0; i < total; i += 1) {
      if (session.answers[i] === undefined) blankIndices.push(i);
    }
    const flagIndices = Array.isArray(session.flags)
      ? session.flags.filter(i => Number.isInteger(i) && i >= 0 && i < total).sort((a, b) => a - b)
      : [];
    const done = total - blankIndices.length;
    text('confirm-summary', `Đã làm: ${done} / ${total} câu · Bỏ trống: ${blankIndices.length} · Gắn cờ: ${flagIndices.length}`);
    const blankWrap = $('confirm-blank-wrap');
    if (blankWrap) blankWrap.classList.toggle('hidden', blankIndices.length === 0);
    renderConfirmChips($('confirm-blank-chips'), blankIndices, 'is-blank');
    const flagWrap = $('confirm-flag-wrap');
    if (flagWrap) flagWrap.classList.toggle('hidden', flagIndices.length === 0);
    renderConfirmChips($('confirm-flag-chips'), flagIndices, 'is-flagged');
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

  // ---------- Exam Countdown Modal & Heatmap Scroll ----------
  function updateExamDatePacePreview() {
    const preview = $('exam-date-pace-preview');
    if (!preview || !activeExamDateExam) return;
    if (!window.ExamStudyPlan || typeof window.ExamStudyPlan.computePaceSuggestion !== 'function') {
      preview.textContent = '';
      return;
    }
    const totalQ = getExamQuestionCount(activeExamDateExam);
    const prev = ExamStorage.getLastResults()[activeExamDateExam.id];
    const masteredCount = prev && Number.isFinite(Number(prev.correct)) ? Math.max(0, Math.floor(Number(prev.correct))) : 0;
    const wrongCount = ExamStorage.getWrongBook().filter(w => w && w.examId === activeExamDateExam.id).length;
    const dateVal = ($('exam-date-input') && $('exam-date-input').value || '').trim();
    const targetVal = Number($('exam-target-score-input') && $('exam-target-score-input').value);
    const hasTarget = Number.isFinite(targetVal) && targetVal >= 1 && targetVal <= 10;

    if (!dateVal) {
      preview.textContent = window.ExamStudyPlan.computePaceSuggestion({
        totalQuestions: totalQ,
        masteredCount,
        wrongCount,
        examTitle: activeExamDateExam.title
      });
      return;
    }
    if (!window.ExamStudyPlan.isValidDateKey(dateVal)) {
      preview.textContent = 'Ngày thi chưa hợp lệ — bạn chọn lại từ lịch nhé.';
      return;
    }
    const daysLeft = window.ExamStudyPlan.daysUntil(dateVal);
    const badge = window.ExamStudyPlan.formatCountdown(daysLeft);
    const pace = window.ExamStudyPlan.computePaceSuggestion({
      totalQuestions: totalQ,
      masteredCount,
      wrongCount,
      daysLeft,
      examTitle: activeExamDateExam.title
    });
    const targetSuffix = hasTarget ? ` · Mục tiêu ${Math.round(targetVal * 10) / 10}/10` : '';
    preview.textContent = `${badge.label}${targetSuffix}${pace ? ' — ' + pace : ''}`;
  }

  function openExamDateModal(exam, triggerEl) {
    if (!exam) return;
    activeExamDateExam = exam;
    text('exam-date-exam-name', exam.title || 'Bộ đề ôn tập');
    text('exam-date-error', '');
    const existing = window.ExamStudyPlan && typeof window.ExamStudyPlan.getExamDate === 'function'
      ? window.ExamStudyPlan.getExamDate(exam.id)
      : (typeof ExamStorage.getExamDate === 'function' ? ExamStorage.getExamDate(exam.id) : null);
    const dateInput = $('exam-date-input');
    const scoreInput = $('exam-target-score-input');
    const removeBtn = $('exam-date-remove');
    if (dateInput) dateInput.value = existing ? existing.date : '';
    if (scoreInput) scoreInput.value = existing ? String(existing.targetScore) : '8';
    if (removeBtn) removeBtn.classList.toggle('hidden', !existing);
    updateExamDatePacePreview();
    openDialog('exam-date-modal', triggerEl);
  }

  const scrollHeatmapBtn = $('scroll-heatmap');
  if (scrollHeatmapBtn) {
    scrollHeatmapBtn.addEventListener('click', () => {
      const target = $('heatmap-section');
      if (!target) return;
      const reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      target.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'center' });
    });
  }

  const examDateInput = $('exam-date-input');
  if (examDateInput) examDateInput.addEventListener('input', updateExamDatePacePreview);
  if (examDateInput) examDateInput.addEventListener('change', updateExamDatePacePreview);
  const examTargetInput = $('exam-target-score-input');
  if (examTargetInput) examTargetInput.addEventListener('input', updateExamDatePacePreview);

  const examDateSaveBtn = $('exam-date-save');
  if (examDateSaveBtn) {
    examDateSaveBtn.addEventListener('click', () => {
      if (!activeExamDateExam) return;
      const dateVal = ($('exam-date-input') && $('exam-date-input').value || '').trim();
      const rawScore = ($('exam-target-score-input') && $('exam-target-score-input').value || '').trim();
      if (!dateVal || (window.ExamStudyPlan && !window.ExamStudyPlan.isValidDateKey(dateVal))) {
        text('exam-date-error', 'Bạn chọn một ngày thi hợp lệ trước khi lưu nhé.');
        return;
      }
      const parsedScore = rawScore === '' ? 8 : Number(rawScore);
      if (!Number.isFinite(parsedScore) || parsedScore < 1 || parsedScore > 10) {
        text('exam-date-error', 'Điểm mục tiêu cần nằm trong khoảng từ 1 đến 10.');
        return;
      }
      const ok = window.ExamStudyPlan && typeof window.ExamStudyPlan.setExamDate === 'function'
        ? window.ExamStudyPlan.setExamDate(activeExamDateExam.id, dateVal, parsedScore)
        : ExamStorage.setExamDate(activeExamDateExam.id, dateVal, parsedScore);
      if (!ok) {
        text('exam-date-error', 'Chưa lưu được ngày thi. Bạn thử lại nhé.');
        return;
      }
      markCloudLocalUpdated();
      renderDashboard();
      closeDialog(true);
      notify(`Đã lưu ngày thi cho "${activeExamDateExam.title}".`);
    });
  }

  const examDateRemoveBtn = $('exam-date-remove');
  if (examDateRemoveBtn) {
    examDateRemoveBtn.addEventListener('click', () => {
      if (!activeExamDateExam) return;
      const ok = window.ExamStudyPlan && typeof window.ExamStudyPlan.removeExamDate === 'function'
        ? window.ExamStudyPlan.removeExamDate(activeExamDateExam.id)
        : ExamStorage.removeExamDate(activeExamDateExam.id);
      if (!ok) {
        text('exam-date-error', 'Chưa xóa được ngày thi lúc này.');
        return;
      }
      markCloudLocalUpdated();
      renderDashboard();
      closeDialog(true);
      notify(`Đã xóa ngày thi của "${activeExamDateExam.title}".`);
    });
  }

  // ---------- Cloud Sync Modal (Opt-in Manual Google Sheets Sync) ----------
  function setSyncFeedback(message, tone = 'neutral') {
    const el = $('sync-feedback');
    if (!el) return;
    el.classList.remove('hidden', 'is-ok', 'is-warn', 'is-soft');
    if (!message) {
      el.textContent = '';
      el.classList.add('hidden');
      return;
    }
    el.textContent = message;
    if (tone === 'ok') el.classList.add('is-ok');
    else if (tone === 'warn') el.classList.add('is-warn');
    else if (tone === 'soft') el.classList.add('is-soft');
  }

  function formatSyncTime(ts) {
    const num = Number(ts);
    if (!Number.isFinite(num) || num <= 0) return 'Chưa có';
    return formatDateTime(num);
  }

  function estimateSyncPayloadKb() {
    if (!window.ExamCloudSync || typeof window.ExamCloudSync.buildPayload !== 'function') return '';
    try {
      const sized = window.ExamCloudSync.enforceSizeLimit(window.ExamCloudSync.buildPayload());
      return `~${(sized.charCount / 1024).toFixed(1)} KB`;
    } catch (_) {
      return '';
    }
  }

  function refreshSyncStatusUI() {
    if (!window.ExamCloudSync || typeof window.ExamCloudSync.getSyncMeta !== 'function') return;
    const meta = window.ExamCloudSync.getSyncMeta();
    const statusEl = $('sync-status-text');
    const rowEl = $('sync-meta-row');
    const sizeText = estimateSyncPayloadKb();
    if (statusEl) {
      if (meta.lastPushAt || meta.lastPullAt) {
        const who = meta.name ? `${meta.name}${meta.hasPin ? ' · ••••' : ''}` : 'Tài khoản gần nhất';
        statusEl.textContent = `Sẵn sàng đồng bộ cho ${who}`;
      } else {
        statusEl.textContent = 'Chưa đồng bộ lần nào trên máy này.';
      }
    }
    if (rowEl) {
      const parts = [
        `Đẩy gần nhất: ${formatSyncTime(meta.lastPushAt)}`,
        `Kéo gần nhất: ${formatSyncTime(meta.lastPullAt)}`
      ];
      if (sizeText) parts.push(`Gói tin: ${sizeText}`);
      rowEl.textContent = parts.join(' · ');
    }
  }

  function hideSyncChoicePanel() {
    pendingCloudPull = null;
    const panel = $('sync-choice-panel');
    if (panel) panel.classList.add('hidden');
  }

  function setSyncBusy(busy) {
    isSyncBusy = Boolean(busy);
    ['sync-push-btn', 'sync-pull-btn', 'sync-apply-merge', 'sync-apply-overwrite'].forEach(id => {
      const el = $(id);
      if (el) el.disabled = isSyncBusy;
    });
  }

  function renderSyncChoicePanel(pullResult) {
    const panel = $('sync-choice-panel');
    if (!panel || !pullResult || !pullResult.cloudData || !window.ExamCloudSync) return;
    pendingCloudPull = pullResult;
    const localState = window.ExamCloudSync.buildPayload();
    const diff = window.ExamCloudSync.summarizeDiff(localState, pullResult.cloudData);
    const metaParts = [];
    if (diff.cloudUpdatedAt) metaParts.push(`Cập nhật: ${formatDateTime(diff.cloudUpdatedAt)}`);
    if (diff.cloudDevice) metaParts.push(`Từ: ${diff.cloudDevice}`);
    if (diff.newerSide === 'cloud') metaParts.push('Bản đám mây mới hơn');
    else if (diff.newerSide === 'local') metaParts.push('Bản trên máy mới hơn');
    text('sync-choice-meta', metaParts.join(' · '));
    text('sync-choice-summary', diff.summaryText);

    const diffEl = $('sync-choice-diff');
    if (diffEl) {
      const rows = [
        ['Sổ tay câu sai', diff.counts.wrongBook],
        ['Ghi chú cá nhân', diff.counts.notes],
        ['Voucher', diff.counts.vouchers],
        ['Lịch sử làm bài', diff.counts.history],
        ['Ngày thi', diff.counts.examDates],
        ['Nhạc YouTube', diff.counts.ytSaved]
      ];
      diffEl.replaceChildren(...rows.map(([label, stat]) => {
        const chip = document.createElement('span');
        chip.className = 'sync-diff-pill num';
        chip.textContent = `${label}: máy ${stat.local} / mây ${stat.cloud}`;
        return chip;
      }));
    }
    panel.classList.remove('hidden');
    if (typeof panel.scrollIntoView === 'function') {
      const reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      panel.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'nearest' });
    }
  }

  function openCloudSyncModal(triggerEl) {
    if (!window.ExamCloudSync) {
      notify('Tính năng đồng bộ đám mây hiện chưa sẵn sàng.');
      return;
    }
    const meta = window.ExamCloudSync.getSyncMeta();
    const nameInput = $('sync-name-input');
    const pinInput = $('sync-pin-input');
    const fallbackName = (typeof ExamStorage.getProfileName === 'function' ? ExamStorage.getProfileName() : '')
      || (typeof ExamStorage.getUserName === 'function' ? ExamStorage.getUserName() : '');
    if (nameInput) nameInput.value = meta.name || fallbackName || '';
    if (pinInput) pinInput.value = meta.pin || '';
    hideSyncChoicePanel();
    setSyncFeedback('');
    setSyncBusy(false);
    refreshSyncStatusUI();
    openDialog('cloud-sync-modal', triggerEl);
  }

  function refreshAllAfterSyncApply() {
    if (window.ExamFocus && typeof window.ExamFocus.onDataCleared === 'function') {
      window.ExamFocus.onDataCleared();
    }
    renderDashboard();
    if ($('wrong-book-page').classList.contains('active')) renderWrongBookPage();
    if ($('history-page').classList.contains('active')) renderHistoryPage();
  }

  const openCloudSyncBtn = $('open-cloud-sync');
  if (openCloudSyncBtn) {
    openCloudSyncBtn.addEventListener('click', ev => openCloudSyncModal(ev.currentTarget));
  }

  const syncPinInput = $('sync-pin-input');
  if (syncPinInput) {
    syncPinInput.addEventListener('input', () => {
      syncPinInput.value = syncPinInput.value.replace(/\D+/g, '').slice(0, 4);
    });
  }

  const syncPushBtn = $('sync-push-btn');
  if (syncPushBtn) {
    syncPushBtn.addEventListener('click', async () => {
      if (isSyncBusy || !window.ExamCloudSync) return;
      hideSyncChoicePanel();
      const name = ($('sync-name-input') && $('sync-name-input').value || '').trim();
      const pin = ($('sync-pin-input') && $('sync-pin-input').value || '').trim();
      setSyncBusy(true);
      setSyncFeedback('Đang đẩy dữ liệu học tập lên đám mây...', 'neutral');
      try {
        const res = await window.ExamCloudSync.pushSync({ name, pin });
        refreshSyncStatusUI();
        if (res && res.ok) {
          setSyncFeedback(res.message, 'ok');
          notify(res.message);
        } else {
          const tone = res && (res.reason === 'not_supported' || res.reason === 'offline') ? 'warn' : 'soft';
          setSyncFeedback((res && res.message) || 'Chưa đẩy được dữ liệu lúc này.', tone);
        }
      } catch (_) {
        setSyncFeedback('Chưa kết nối được Google Sheets lúc này. Dữ liệu trên máy vẫn an toàn nha.', 'soft');
      } finally {
        setSyncBusy(false);
      }
    });
  }

  const syncPullBtn = $('sync-pull-btn');
  if (syncPullBtn) {
    syncPullBtn.addEventListener('click', async () => {
      if (isSyncBusy || !window.ExamCloudSync) return;
      hideSyncChoicePanel();
      const name = ($('sync-name-input') && $('sync-name-input').value || '').trim();
      const pin = ($('sync-pin-input') && $('sync-pin-input').value || '').trim();
      setSyncBusy(true);
      setSyncFeedback('Đang kiểm tra bản lưu trên đám mây...', 'neutral');
      try {
        const res = await window.ExamCloudSync.pullSync({ name, pin });
        refreshSyncStatusUI();
        if (res && res.ok && res.found && res.cloudData) {
          setSyncFeedback(res.message + ' Chọn cách áp dụng bên dưới nhé.', 'ok');
          renderSyncChoicePanel(res);
        } else if (res && res.ok && !res.found) {
          setSyncFeedback(res.message, 'warn');
        } else {
          const tone = res && (res.reason === 'not_supported' || res.reason === 'offline') ? 'warn' : 'soft';
          setSyncFeedback((res && res.message) || 'Chưa tải được dữ liệu lúc này.', tone);
        }
      } catch (_) {
        setSyncFeedback('Chưa kết nối được Google Sheets lúc này. Dữ liệu trên máy vẫn nguyên vẹn nha.', 'soft');
      } finally {
        setSyncBusy(false);
      }
    });
  }

  function applyPendingCloudSync(mode) {
    if (!pendingCloudPull || !pendingCloudPull.cloudData || !window.ExamCloudSync) return;
    const res = window.ExamCloudSync.applyState(pendingCloudPull.cloudData, mode);
    hideSyncChoicePanel();
    refreshSyncStatusUI();
    refreshAllAfterSyncApply();
    setSyncFeedback(res.summary, res.ok ? 'ok' : 'warn');
    notify(res.summary);
  }

  const syncMergeBtn = $('sync-apply-merge');
  if (syncMergeBtn) syncMergeBtn.addEventListener('click', () => applyPendingCloudSync('merge'));
  const syncOverwriteBtn = $('sync-apply-overwrite');
  if (syncOverwriteBtn) syncOverwriteBtn.addEventListener('click', () => applyPendingCloudSync('overwrite'));
  const syncCancelBtn = $('sync-apply-cancel');
  if (syncCancelBtn) {
    syncCancelBtn.addEventListener('click', () => {
      hideSyncChoicePanel();
      setSyncFeedback('Đã hủy áp dụng bản đám mây. Dữ liệu trên máy giữ nguyên.', 'neutral');
    });
  }

  // ---------- Import & Backup (V4 Smart Importer) ----------
  function getImportMeta() {
    const title = ($('raw-title') && $('raw-title').value || '').trim();
    const categoryVal = ($('raw-category') && $('raw-category').value || '').trim();
    const diffVal = ($('raw-difficulty') && $('raw-difficulty').value) || 'Trung bình';
    const durVal = Number($('raw-duration') && $('raw-duration').value);
    return {
      title: title || 'Đề tự tạo',
      category: categoryVal || 'Tự tạo',
      difficulty: diffVal,
      ...(Number.isFinite(durVal) && durVal >= 1 ? { durationMinutes: Math.round(durVal) } : {})
    };
  }

  function updateImportActionButtons() {
    const saveBtn = $('save-import-btn');
    const exportBtn = $('export-import-json-btn');
    const list = importDraftState && Array.isArray(importDraftState.draftQuestions) ? importDraftState.draftQuestions : [];
    const missing = list.filter(q => !(Number.isInteger(q.answerIndex) && q.answerIndex >= 0 && q.answerIndex <= 3)).length;
    const ready = list.length > 0 && missing === 0;
    if (saveBtn) {
      saveBtn.disabled = !ready;
      saveBtn.textContent = ready ? `Lưu bộ đề (${list.length} câu)` : 'Lưu bộ đề';
    }
    if (exportBtn) exportBtn.disabled = !ready;
  }

  function renderImportPreviewSummary() {
    const summaryEl = $('import-preview-summary');
    if (!summaryEl || !importDraftState) return;
    const list = importDraftState.draftQuestions || [];
    const validCount = list.filter(q => Number.isInteger(q.answerIndex) && q.answerIndex >= 0 && q.answerIndex <= 3).length;
    const needsCount = list.length - validCount;
    const pills = [
      { text: `Hợp lệ: ${validCount}`, cls: 'is-ok' },
      { text: `Thiếu đáp án: ${needsCount}`, cls: needsCount > 0 ? 'is-warn' : 'is-muted' },
      { text: `Đã gộp trùng: ${importDraftState.duplicatesRemoved || 0}`, cls: (importDraftState.duplicatesRemoved || 0) > 0 ? 'is-info' : 'is-muted' },
      { text: `Bỏ qua: ${(importDraftState.skipped || []).length}`, cls: (importDraftState.skipped || []).length > 0 ? 'is-warn' : 'is-muted' }
    ];
    if (importDraftState.answerKeyApplied > 0) {
      pills.push({ text: `Bảng đáp án: ${importDraftState.answerKeyApplied}`, cls: 'is-info' });
    }
    summaryEl.replaceChildren(...pills.map(p => {
      const span = document.createElement('span');
      span.className = `import-stat-pill num ${p.cls}`;
      span.textContent = p.text;
      return span;
    }));
    const skipNote = (importDraftState.skipped || []).length ? ` · ${(importDraftState.skipped || []).length} bỏ qua` : '';
    const needNote = needsCount > 0 ? ` · ${needsCount} thiếu đáp án` : '';
    text('parse-preview', `${list.length} câu nhận diện${needNote}${skipNote}`);
    updateImportActionButtons();
  }

  function renderImportPreview() {
    const panel = $('import-preview-panel');
    const notesEl = $('import-preview-notes');
    const listEl = $('import-preview-list');
    if (!panel || !notesEl || !listEl || !importDraftState) return;

    renderImportPreviewSummary();

    const detailBlocks = [];
    if (Array.isArray(importDraftState.duplicateItems) && importDraftState.duplicateItems.length) {
      const d = document.createElement('details');
      d.className = 'import-note-details';
      const s = document.createElement('summary');
      s.textContent = `Đã gộp ${importDraftState.duplicateItems.length} câu trùng nội dung`;
      const ul = document.createElement('ul');
      importDraftState.duplicateItems.forEach(item => {
        const li = document.createElement('li');
        li.textContent = `${item.label} trùng với Câu ${item.keptNumber}: ${item.snippet}`;
        ul.append(li);
      });
      d.append(s, ul);
      detailBlocks.push(d);
    }
    if (Array.isArray(importDraftState.skipped) && importDraftState.skipped.length) {
      const d = document.createElement('details');
      d.className = 'import-note-details is-warn';
      const s = document.createElement('summary');
      s.textContent = `Đã bỏ qua ${importDraftState.skipped.length} mục chưa đủ điều kiện`;
      const ul = document.createElement('ul');
      importDraftState.skipped.forEach(item => {
        const li = document.createElement('li');
        li.textContent = `${item.label || 'Mục'}: ${item.reason || 'Thiếu dữ liệu câu hỏi'}`;
        ul.append(li);
      });
      d.append(s, ul);
      detailBlocks.push(d);
    }
    if (Array.isArray(importDraftState.schemaWarnings) && importDraftState.schemaWarnings.length) {
      const d = document.createElement('details');
      d.className = 'import-note-details';
      const s = document.createElement('summary');
      s.textContent = `Lưu ý định dạng (${importDraftState.schemaWarnings.length})`;
      const ul = document.createElement('ul');
      importDraftState.schemaWarnings.slice(0, 8).forEach(msg => {
        const li = document.createElement('li');
        li.textContent = msg;
        ul.append(li);
      });
      d.append(s, ul);
      detailBlocks.push(d);
    }
    notesEl.replaceChildren(...detailBlocks);
    notesEl.classList.toggle('hidden', detailBlocks.length === 0);

    const questions = importDraftState.draftQuestions || [];
    listEl.replaceChildren(...questions.map((q, idx) => {
      const card = document.createElement('article');
      const hasAns = Number.isInteger(q.answerIndex) && q.answerIndex >= 0 && q.answerIndex <= 3;
      card.className = 'import-q-card' + (hasAns ? ' is-ready' : ' needs-answer');
      card.setAttribute('role', 'listitem');

      const head = document.createElement('div');
      head.className = 'import-q-head';
      const num = document.createElement('strong');
      num.className = 'num';
      num.textContent = `Câu ${idx + 1}`;
      const badge = document.createElement('span');
      badge.className = 'import-q-status' + (hasAns ? ' is-ok' : ' is-warn');
      badge.textContent = hasAns ? `Đáp án: ${letters[q.answerIndex]}` : 'Cần chọn đáp án';
      head.append(num, badge);

      const textEl = document.createElement('p');
      textEl.className = 'import-q-text';
      textEl.textContent = q.text || '';

      card.append(head, textEl);

      if (q.showQuickPick) {
        const pickRow = document.createElement('div');
        pickRow.className = 'import-quick-pick';
        pickRow.setAttribute('role', 'group');
        pickRow.setAttribute('aria-label', `Chọn đáp án đúng cho Câu ${idx + 1}`);
        letters.forEach((letter, optIdx) => {
          const optText = Array.isArray(q.options) && q.options[optIdx] ? q.options[optIdx] : '';
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'import-pick-btn' + (q.answerIndex === optIdx ? ' is-selected' : '');
          btn.setAttribute('aria-pressed', q.answerIndex === optIdx ? 'true' : 'false');
          btn.textContent = `${letter}`;
          btn.title = optText ? `${letter}. ${optText}` : letter;
          btn.addEventListener('click', () => {
            q.answerIndex = optIdx;
            q.needsAnswer = false;
            badge.className = 'import-q-status is-ok';
            badge.textContent = `Đáp án: ${letter}`;
            card.classList.remove('needs-answer');
            card.classList.add('is-ready');
            pickRow.querySelectorAll('.import-pick-btn').forEach((other, j) => {
              const active = j === optIdx;
              other.classList.toggle('is-selected', active);
              other.setAttribute('aria-pressed', active ? 'true' : 'false');
            });
            renderImportPreviewSummary();
          });
          pickRow.append(btn);
        });
        card.append(pickRow);
      }

      return card;
    }));

    panel.classList.toggle('hidden', questions.length === 0 && detailBlocks.length === 0);
  }

  function runSmartImportParse(rawSource, fillMetaFromParsed = false) {
    clearImportFeedback();
    const raw = String(rawSource || '');
    const trimmed = raw.trim();
    if (!trimmed) {
      resetImportPreviewUI();
      showImportError('Bạn dán nội dung đề hoặc chọn tệp .txt/.json trước nhé!');
      return null;
    }
    if (!window.ExamImporter) {
      showImportError('Trình nhập đề thông minh chưa sẵn sàng. Bạn tải lại trang thử nhé.');
      return null;
    }
    const looksJson = trimmed.startsWith('{') || trimmed.startsWith('[');
    const metaInput = getImportMeta();
    const parsed = looksJson
      ? window.ExamImporter.parseJson(raw, metaInput)
      : window.ExamImporter.parseText(raw, metaInput);

    if (!parsed || (!parsed.draftQuestions.length && !(parsed.skipped || []).length)) {
      resetImportPreviewUI();
      showImportError((parsed && parsed.error) || 'Chưa nhận diện được câu hỏi nào. Bạn thử bấm "Dán mẫu thử" để xem định dạng nhé!');
      return parsed;
    }

    if (fillMetaFromParsed && parsed.meta) {
      const titleEl = $('raw-title');
      if (titleEl && !titleEl.value.trim() && parsed.meta.title && parsed.meta.title !== 'Đề tự tạo') {
        titleEl.value = parsed.meta.title;
      }
      const catEl = $('raw-category');
      if (catEl && !catEl.value.trim() && parsed.meta.category && parsed.meta.category !== 'Tự tạo') {
        catEl.value = parsed.meta.category;
      }
      const diffEl = $('raw-difficulty');
      if (diffEl && parsed.meta.difficulty) diffEl.value = parsed.meta.difficulty;
      const durEl = $('raw-duration');
      if (durEl && !durEl.value.trim() && parsed.meta.durationMinutes) {
        durEl.value = String(parsed.meta.durationMinutes);
      }
    }

    importDraftState = {
      ...parsed,
      draftQuestions: parsed.draftQuestions.map(q => ({
        ...q,
        showQuickPick: !(Number.isInteger(q.answerIndex) && q.answerIndex >= 0 && q.answerIndex <= 3)
      }))
    };
    if (parsed.error && !parsed.draftQuestions.length) {
      showImportError(parsed.error);
    }
    renderImportPreview();
    if (fillMetaFromParsed) {
      const panel = $('import-preview-panel');
      if (panel && !panel.classList.contains('hidden') && typeof panel.scrollIntoView === 'function') {
        const reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        panel.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'nearest' });
      }
    }
    return parsed;
  }

  document.querySelectorAll('[data-import-tab]').forEach(b => {
    b.addEventListener('click', () => {
      switchImportTab(b.dataset.importTab);
      clearImportFeedback();
    });
  });

  async function handleImportFileSelected(file, fromFileTab = false) {
    if (!file) return;
    clearImportFeedback();
    try {
      if (file.size > 2 * 1024 * 1024) throw Error('Tệp vượt quá 2 MB. Vui lòng chọn tệp nhỏ hơn.');
      const content = await file.text();
      const isJsonFile = /\.json$/i.test(file.name) || content.trim().startsWith('{') || content.trim().startsWith('[');
      if (fromFileTab && isJsonFile && !window.ExamImporter) {
        let data;
        try {
          data = JSON.parse(content);
        } catch (_) {
          throw Error('Tệp không phải định dạng JSON hợp lệ. Vui lòng kiểm tra lại.');
        }
        importExam(data);
        return;
      }
      const rawBox = $('raw-text');
      if (rawBox) rawBox.value = content;
      const titleEl = $('raw-title');
      if (titleEl && !titleEl.value.trim() && file.name) {
        titleEl.value = file.name.replace(/\.(txt|json)$/i, '').replace(/[_-]+/g, ' ').trim().slice(0, 120);
      }
      if (fromFileTab) switchImportTab('text');
      const parsed = runSmartImportParse(content, true);
      if (fromFileTab && parsed && parsed.draftQuestions.length && parsed.needsAnswerCount === 0 && !parsed.duplicatesRemoved && !(parsed.skipped || []).length && isJsonFile) {
        const built = window.ExamImporter.buildExam(parsed.draftQuestions, getImportMeta());
        if (built.ok) {
          const saved = window.ExamImporter.saveCustomExam(built.exam);
          if (!saved.ok) {
            showImportError(saved.message);
            return;
          }
          exams.push({ ...saved.exam, isCustom: true, custom: true });
          markCloudLocalUpdated();
          renderDashboard();
          notify(saved.message);
          closeDialog(true);
        }
      }
    } catch (err) {
      showImportError(err && err.message ? err.message : 'Không thể đọc tệp đề thi này. Vui lòng thử lại.');
    }
  }

  $('json-file').addEventListener('change', async e => {
    const input = e.target;
    const file = input.files && input.files[0];
    input.value = '';
    await handleImportFileSelected(file, true);
  });

  const rawFileInput = $('raw-file-input');
  if (rawFileInput) {
    rawFileInput.addEventListener('change', async e => {
      const input = e.target;
      const file = input.files && input.files[0];
      input.value = '';
      await handleImportFileSelected(file, false);
    });
  }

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

  const loadSampleBtn = $('load-import-sample');
  if (loadSampleBtn) {
    loadSampleBtn.addEventListener('click', () => {
      if (!window.ExamImporter) return;
      const rawBox = $('raw-text');
      if (rawBox) rawBox.value = window.ExamImporter.getSampleText();
      const titleEl = $('raw-title');
      if (titleEl && !titleEl.value.trim()) titleEl.value = 'Đề mẫu thử ExamLab';
      runSmartImportParse(rawBox ? rawBox.value : '', true);
    });
  }

  const parseImportBtn = $('parse-import-btn');
  if (parseImportBtn) {
    parseImportBtn.addEventListener('click', () => {
      runSmartImportParse($('raw-text').value, true);
    });
  }

  let rawParseTimer = null;
  $('raw-text').addEventListener('input', () => {
    if (rawParseTimer) clearTimeout(rawParseTimer);
    rawParseTimer = setTimeout(() => {
      const val = $('raw-text').value;
      if (!val.trim()) {
        resetImportPreviewUI();
        return;
      }
      runSmartImportParse(val, false);
    }, 280);
  });

  const saveImportBtn = $('save-import-btn');
  if (saveImportBtn) {
    saveImportBtn.addEventListener('click', () => {
      clearImportFeedback();
      if (!importDraftState || !window.ExamImporter) {
        runSmartImportParse($('raw-text').value, true);
      }
      if (!importDraftState || !importDraftState.draftQuestions.length) {
        showImportError('Chưa có câu hỏi nào để lưu. Bạn bấm "Phân tích & Xem trước" trước nhé.');
        return;
      }
      const built = window.ExamImporter.buildExam(importDraftState.draftQuestions, getImportMeta());
      if (!built.ok) {
        showImportError(built.errors[0] || 'Còn câu chưa chọn đáp án đúng (A–D).');
        return;
      }
      const saved = window.ExamImporter.saveCustomExam(built.exam);
      if (!saved.ok) {
        showImportError(saved.message || 'Chưa lưu được bộ đề.');
        return;
      }
      exams.push({ ...saved.exam, isCustom: true, custom: true });
      markCloudLocalUpdated();
      renderDashboard();
      notify(saved.message);
      closeDialog(true);
    });
  }

  const exportImportBtn = $('export-import-json-btn');
  if (exportImportBtn) {
    exportImportBtn.addEventListener('click', () => {
      clearImportFeedback();
      if (!importDraftState || !window.ExamImporter || !importDraftState.draftQuestions.length) return;
      const built = window.ExamImporter.buildExam(importDraftState.draftQuestions, getImportMeta());
      if (!built.ok) {
        showImportError(built.errors[0] || 'Còn câu chưa chọn đáp án đúng (A–D).');
        return;
      }
      const res = window.ExamImporter.downloadExamJson(built.exam);
      if (res && res.ok) notify(`Đã xuất tệp ${res.filename}.`);
      else showImportError((res && res.message) || 'Chưa xuất được tệp JSON lúc này.');
    });
  }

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

  // ---------- Formulas & Scratchpad Drawer (Exam Room, shortcut C) ----------
  function syncToolsDrawerState() {
    const isExamMode = Boolean(session && session.mode !== 'practice');
    const lockEl = $('drawer-formulas-lock');
    const contentEl = $('drawer-formulas-content');
    if (lockEl) lockEl.classList.toggle('hidden', !isExamMode);
    if (contentEl) contentEl.classList.toggle('hidden', isExamMode);

    const noteInput = $('drawer-note-input');
    const noteCount = $('drawer-note-count');
    const noteStatus = $('drawer-note-status');
    if (noteInput && session) {
      const q = session.questions[session.currentIndex || 0];
      const key = getQuestionNoteKey(q);
      if (noteInput.dataset.noteKey !== key) {
        noteInput.dataset.noteKey = key;
        const val = ExamStorage.getNote(key);
        noteInput.value = val;
        if (noteCount) noteCount.textContent = `${val.length} / 1000`;
        if (noteStatus) noteStatus.textContent = val ? 'Đã lưu ghi chú' : 'Tự động lưu';
      }
    }
  }

  function switchDrawerTab(tabName) {
    activeDrawerTab = tabName === 'scratch' ? 'scratch' : 'formulas';
    document.querySelectorAll('[data-drawer-tab]').forEach(btn => {
      const active = btn.dataset.drawerTab === activeDrawerTab;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-selected', active ? 'true' : 'false');
    });
    const fPanel = $('drawer-panel-formulas');
    const sPanel = $('drawer-panel-scratch');
    if (fPanel) fPanel.classList.toggle('hidden', activeDrawerTab !== 'formulas');
    if (sPanel) sPanel.classList.toggle('hidden', activeDrawerTab !== 'scratch');
    syncToolsDrawerState();
  }

  function openToolsDrawer(triggerEl, preferredTab) {
    const drawer = $('tools-drawer');
    if (!drawer || !session) return;
    if (window.ExamFocus && typeof window.ExamFocus.isOpen === 'function' && window.ExamFocus.isOpen()) {
      window.ExamFocus.close(false);
    }
    if (triggerEl && triggerEl.nodeType === 1) lastToolsTrigger = triggerEl;
    else if (!lastToolsTrigger) lastToolsTrigger = $('open-tools-drawer');
    toolsDrawerOpen = true;
    drawer.classList.remove('hidden');
    drawer.setAttribute('aria-hidden', 'false');
    const btn = $('open-tools-drawer');
    if (btn) btn.setAttribute('aria-expanded', 'true');
    document.body.classList.add('drawer-open');
    const targetTab = preferredTab || (session.mode === 'practice' ? activeDrawerTab : 'scratch');
    switchDrawerTab(targetTab);
  }

  function closeToolsDrawer(restoreFocus = true) {
    const drawer = $('tools-drawer');
    if (!drawer) return;
    flushPendingNoteSave();
    toolsDrawerOpen = false;
    drawer.classList.add('hidden');
    drawer.setAttribute('aria-hidden', 'true');
    const btn = $('open-tools-drawer');
    if (btn) btn.setAttribute('aria-expanded', 'false');
    document.body.classList.remove('drawer-open');
    if (restoreFocus && lastToolsTrigger && lastToolsTrigger.isConnected) {
      try { lastToolsTrigger.focus(); } catch (_) { /* ignore */ }
    }
  }

  function toggleToolsDrawer(triggerEl) {
    if (toolsDrawerOpen) closeToolsDrawer(true);
    else openToolsDrawer(triggerEl);
  }

  function flushPendingNoteSave() {
    if (noteSaveTimer) {
      clearTimeout(noteSaveTimer);
      noteSaveTimer = null;
    }
    const noteInput = $('drawer-note-input');
    if (!noteInput || !noteInput.dataset.noteKey) return;
    const prevVal = ExamStorage.getNote(noteInput.dataset.noteKey);
    ExamStorage.setNote(noteInput.dataset.noteKey, noteInput.value);
    if (String(prevVal || '').trim() !== String(noteInput.value || '').trim()) {
      markCloudLocalUpdated();
    }
    const status = $('drawer-note-status');
    if (status) status.textContent = noteInput.value.trim() ? 'Đã lưu ghi chú' : 'Tự động lưu';
  }

  function renderCalcHistory() {
    const list = $('calc-history');
    if (!list) return;
    if (!calcHistory.length) {
      const li = document.createElement('li');
      li.className = 'muted';
      li.textContent = 'Chưa có phép tính nào.';
      list.replaceChildren(li);
      return;
    }
    list.replaceChildren(...calcHistory.map(entry => {
      const li = document.createElement('li');
      li.textContent = `${entry.expr} = ${entry.formatted}`;
      return li;
    }));
  }

  function runCalcEvaluation() {
    const input = $('calc-input');
    const out = $('calc-result');
    if (!input || !out) return;
    const raw = input.value.trim();
    if (!raw) { out.textContent = '= 0'; out.classList.remove('is-error'); return; }
    const res = safeEvaluateCalc(raw);
    if (!res.ok) {
      out.textContent = res.error || 'Chưa tính được';
      out.classList.add('is-error');
      return;
    }
    out.classList.remove('is-error');
    out.textContent = `= ${res.formatted}`;
    calcHistory.unshift({ expr: raw, formatted: res.formatted, value: res.value });
    calcHistory = calcHistory.slice(0, 3);
    renderCalcHistory();
  }

  const openToolsBtn = $('open-tools-drawer');
  if (openToolsBtn) openToolsBtn.addEventListener('click', ev => toggleToolsDrawer(ev.currentTarget));
  const closeToolsBtn = $('close-tools-drawer');
  if (closeToolsBtn) closeToolsBtn.addEventListener('click', () => closeToolsDrawer(true));
  const drawerSwitchScratch = $('drawer-switch-scratch');
  if (drawerSwitchScratch) drawerSwitchScratch.addEventListener('click', () => switchDrawerTab('scratch'));
  document.querySelectorAll('[data-drawer-tab]').forEach(btn => {
    btn.addEventListener('click', () => switchDrawerTab(btn.dataset.drawerTab));
  });

  const calcInput = $('calc-input');
  if (calcInput) {
    calcInput.addEventListener('keydown', ev => {
      if (ev.key === 'Enter') {
        ev.preventDefault();
        runCalcEvaluation();
      }
    });
    calcInput.addEventListener('input', () => {
      const out = $('calc-result');
      if (!out) return;
      const raw = calcInput.value.trim();
      if (!raw) { out.textContent = '= 0'; out.classList.remove('is-error'); return; }
      const res = safeEvaluateCalc(raw);
      if (res.ok) {
        out.textContent = `= ${res.formatted}`;
        out.classList.remove('is-error');
      } else {
        out.classList.remove('is-error');
      }
    });
  }
  document.querySelectorAll('.calc-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      if (!calcInput) return;
      const action = btn.dataset.calcAction;
      const val = btn.dataset.calcVal;
      if (action === 'clear') {
        calcInput.value = '';
        const out = $('calc-result');
        if (out) { out.textContent = '= 0'; out.classList.remove('is-error'); }
      } else if (action === 'back') {
        calcInput.value = calcInput.value.slice(0, -1);
      } else if (action === 'eval') {
        runCalcEvaluation();
      } else if (val !== undefined) {
        calcInput.value += val;
      }
      calcInput.focus({ preventScroll: true });
    });
  });
  renderCalcHistory();

  const drawerNoteInput = $('drawer-note-input');
  if (drawerNoteInput) {
    drawerNoteInput.addEventListener('input', () => {
      const countEl = $('drawer-note-count');
      const statusEl = $('drawer-note-status');
      if (countEl) countEl.textContent = `${drawerNoteInput.value.length} / 1000`;
      if (statusEl) statusEl.textContent = 'Đang lưu...';
      clearTimeout(noteSaveTimer);
      noteSaveTimer = setTimeout(flushPendingNoteSave, 260);
    });
    drawerNoteInput.addEventListener('blur', flushPendingNoteSave);
  }
  const drawerNoteClear = $('drawer-note-clear');
  if (drawerNoteClear && drawerNoteInput) {
    drawerNoteClear.addEventListener('click', () => {
      drawerNoteInput.value = '';
      flushPendingNoteSave();
      const countEl = $('drawer-note-count');
      if (countEl) countEl.textContent = '0 / 1000';
      notify('Đã xóa ghi chú câu này.');
    });
  }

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

    // Focus dock Escape handling & shortcut collision guard
    const rawTarget = e.target;
    const rawTargetEl = rawTarget && rawTarget.nodeType === 1 ? rawTarget : null;
    const inFocusDock = Boolean(rawTargetEl && rawTargetEl.closest('#focus-dock'));
    const focusDrawerOpen = Boolean(window.ExamFocus && typeof window.ExamFocus.isOpen === 'function' && window.ExamFocus.isOpen());
    if (focusDrawerOpen && e.key === 'Escape' && (inFocusDock || !toolsDrawerOpen)) {
      e.preventDefault();
      window.ExamFocus.close(true);
      return;
    }
    if (inFocusDock) {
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
    const targetEl = target && target.nodeType === 1 ? target : null;
    if (toolsDrawerOpen && e.key === 'Escape') {
      e.preventDefault();
      closeToolsDrawer(true);
      return;
    }
    if (targetEl && (
      targetEl.matches('input,textarea,select,[contenteditable=""],[contenteditable=true]')
      || targetEl.closest('#tools-drawer .drawer-notes-area, #tools-drawer .mini-calc')
    )) {
      return;
    }
    if (e.key === 'Enter' && session.mode === 'practice' && session.answers[session.currentIndex || 0] !== undefined) {
      const isAnswerOption = Boolean(targetEl && targetEl.closest('.answer-option, .option-btn'));
      const isBlockedControl = Boolean(targetEl && (
        targetEl.closest('a, #timer, #pause-practice, .exam-top button, .exam-bottom button, .modal button, .desktop-question-nav button, .text-size-controls button, .practice-retry-btn, #tools-drawer')
        || (!isAnswerOption && targetEl.closest('button, [role="button"]'))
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
    else if (e.key.toLowerCase() === 'c' && !e.repeat) { e.preventDefault(); toggleToolsDrawer(); }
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
  const initialPage = initialHash === 'history-page' || initialHash === 'wrong-book-page' || initialHash === 'timeline-page' ? initialHash : 'dashboard';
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
    const pickHeartMessage = () => {
      const now = new Date();
      const mins = now.getHours() * 60 + now.getMinutes();
      const bucket = mins >= 300 && mins < 720 ? 'morning' : mins >= 720 && mins < 1290 ? 'afternoon' : 'night';
      const pool = HEART_MESSAGES[bucket];
      const idx = pickNonRepeatingIndex(pool.length, lastHeartMsgIdx[bucket]);
      lastHeartMsgIdx[bucket] = idx;
      const who = ExamStorage.getProfileName() || 'bạn';
      return pool[idx].replace(/\{who\}/g, who);
    };
    const positionEggToast = toastEl => {
      if (!toastEl) return;
      const footer = $('site-footer');
      if (!footer || footer.classList.contains('hidden')) {
        toastEl.style.removeProperty('bottom');
        return;
      }
      const links = footer.querySelector('.footer-links') || footer;
      const rect = links.getBoundingClientRect();
      const vh = window.innerHeight || 768;
      if (rect.top < vh && rect.bottom > 0) {
        const needed = Math.ceil(vh - rect.top + 16);
        toastEl.style.bottom = `${Math.max(120, Math.min(vh - 96, needed))}px`;
      } else {
        toastEl.style.removeProperty('bottom');
      }
    };
    const trigger = el => {
      burst(el);
      const message = pickHeartMessage();
      if (!eggToast) {
        eggToast = document.createElement('div');
        eggToast.className = 'egg-toast';
        eggToast.setAttribute('role', 'status');
        eggToast.setAttribute('aria-live', 'polite');
        document.body.appendChild(eggToast);
      }
      eggToast.textContent = message;
      positionEggToast(eggToast);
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

  if (window.ExamFocus && typeof window.ExamFocus.init === 'function') {
    window.ExamFocus.init({
      notify,
      getProfileName: () => ExamStorage.getProfileName(),
      onBeforeOpen: () => {
        if (toolsDrawerOpen) closeToolsDrawer(false);
      }
    });
  }

  loadCatalog();
})();
