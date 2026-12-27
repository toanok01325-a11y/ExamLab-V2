(function (global) {
  'use strict';

  function shuffle(items, random = Math.random) {
    const out = items.slice();
    for (let i = out.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [out[i], out[j]] = [out[j], out[i]];
    }
    return out;
  }

  function prepare(exam, options = {}) {
    let questions = exam.questions.map(q => ({
      ...q,
      options: q.options.slice(),
      optionMap: [0, 1, 2, 3],
      answerIndex: q.answerIndex,
      displayAnswerIndex: q.answerIndex
    }));
    if (options.shuffleQuestions) questions = shuffle(questions);
    if (Number(options.limit) > 0) questions = questions.slice(0, Number(options.limit));
    if (options.shuffleAnswers) {
      questions = questions.map(q => {
        const pairs = q.options.map((text, index) => ({ text, index }));
        const mixed = shuffle(pairs);
        return {
          ...q,
          options: mixed.map(x => x.text),
          optionMap: mixed.map(x => x.index),
          displayAnswerIndex: mixed.findIndex(x => x.index === q.answerIndex)
        };
      });
    }
    return questions;
  }

  function createSession(exam, opts = {}) {
    const questions = opts.questions || prepare(exam, opts);
    const durationMs = Math.max(1, Number(opts.durationMinutes || exam.durationMinutes)) * 60000;
    const now = Date.now();
    return {
      examId: exam.id,
      examTitle: exam.title,
      category: exam.category,
      questions,
      answers: {},
      flags: [],
      mode: opts.mode || 'exam',
      isSubsetPractice: Boolean(opts.isSubsetPractice),
      startedAt: now,
      endTimestamp: now + durationMs,
      durationMs,
      paused: false,
      pausedRemaining: 0,
      pausedAt: null,
      totalPausedMs: 0
    };
  }

  function remainingMs(session, now = Date.now()) {
    if (session.paused) return session.pausedRemaining;
    return Math.max(0, session.endTimestamp - now);
  }

  function elapsedMs(session, now = Date.now()) {
    if (session.mode === 'practice') {
      const startedAt = Number(session.startedAt);
      const hasStartedAt = Number.isFinite(startedAt) && startedAt > 0;
      const hasPausedAt = Number.isFinite(Number(session.pausedAt));
      if (hasStartedAt && (!session.paused || hasPausedAt)) {
        const totalPaused = Math.max(0, Number(session.totalPausedMs) || 0);
        const activePause = session.paused ? Math.max(0, now - Number(session.pausedAt)) : 0;
        return Math.max(0, now - startedAt - totalPaused - activePause);
      }
      // Fallback for legacy drafts saved without startedAt/pausedAt
      const rawRemaining = session.paused ? (Number(session.pausedRemaining) || 0) : (Number(session.endTimestamp) - now);
      return Math.max(0, (Number(session.durationMs) || 0) - rawRemaining);
    }
    return Math.max(0, (session.durationMs || 0) - remainingMs(session, now));
  }

  function pause(session, now = Date.now()) {
    if (!session.paused) {
      session.pausedRemaining = remainingMs(session, now);
      session.pausedAt = now;
      session.paused = true;
    }
    return session;
  }

  function resume(session, now = Date.now()) {
    if (session.paused) {
      if (Number.isFinite(Number(session.pausedAt))) {
        session.totalPausedMs = Math.max(0, Number(session.totalPausedMs) || 0) + Math.max(0, now - Number(session.pausedAt));
      }
      session.pausedAt = null;
      session.endTimestamp = now + session.pausedRemaining;
      session.paused = false;
    }
    return session;
  }

  function toggleFlag(session, index) {
    const s = new Set(session.flags || []);
    s.has(index) ? s.delete(index) : s.add(index);
    session.flags = Array.from(s);
    return session.flags;
  }

  function score(session, now = Date.now()) {
    let correct = 0;
    let wrong = 0;
    let blank = 0;
    const topics = {};
    session.questions.forEach((q, i) => {
      const a = session.answers[i];
      const isCorrect = a === q.displayAnswerIndex;
      if (a === undefined) blank++;
      else if (isCorrect) correct++;
      else wrong++;
      const key = q.topic || 'Khác';
      if (!topics[key]) topics[key] = { correct: 0, total: 0 };
      topics[key].total++;
      if (isCorrect) topics[key].correct++;
    });
    const total = session.questions.length;
    return {
      correct,
      wrong,
      blank,
      total,
      percent: total ? Math.round((correct / total) * 100) : 0,
      score10: total ? Math.round((correct / total) * 1000) / 100 : 0,
      topics,
      elapsedMs: elapsedMs(session, now),
      flagged: (session.flags || []).length,
      wrongQuestions: session.questions.filter((q, i) => session.answers[i] !== undefined && session.answers[i] !== q.displayAnswerIndex)
    };
  }

  function retryWrong(session) {
    const wrong = score(session).wrongQuestions.map(q => ({ ...q, options: q.options.slice() }));
    const now = Date.now();
    const durationMs = Math.max(60000, wrong.length * 60000);
    return {
      ...session,
      questions: wrong,
      answers: {},
      flags: [],
      startedAt: now,
      endTimestamp: now + durationMs,
      durationMs,
      paused: false,
      pausedRemaining: 0,
      pausedAt: null,
      totalPausedMs: 0,
      mode: 'practice',
      isSubsetPractice: true
    };
  }

  global.ExamEngine = {
    shuffle,
    prepare,
    createSession,
    remainingMs,
    elapsedMs,
    pause,
    resume,
    toggleFlag,
    score,
    retryWrong
  };
})(window);

