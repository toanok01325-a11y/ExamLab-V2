(function (global) {
  'use strict';
  const letters = ['A', 'B', 'C', 'D'];

  const fieldLabels = {
    id: 'mã định danh',
    title: 'tên đề',
    category: 'danh mục',
    difficulty: 'độ khó',
    topic: 'chủ đề',
    text: 'nội dung câu hỏi'
  };

  function validateExam(exam) {
    const errors = [];
    if (!exam || typeof exam !== 'object' || Array.isArray(exam)) {
      return { ok: false, errors: ['Dữ liệu đề thi phải có dạng JSON hợp lệ.'] };
    }
    for (const key of ['id', 'title', 'category', 'difficulty']) {
      if (typeof exam[key] !== 'string' || !exam[key].trim()) errors.push(`Thiếu thông tin ${fieldLabels[key] || key}.`);
    }
    if (!['Cơ bản', 'Trung bình', 'Nâng cao'].includes(exam.difficulty)) errors.push('Độ khó không hợp lệ.');
    if (!Number.isInteger(exam.durationMinutes) || exam.durationMinutes < 1) errors.push('Thời gian phải là số phút nguyên dương.');
    if (!Array.isArray(exam.questions) || !exam.questions.length) errors.push('Đề phải có ít nhất một câu hỏi.');

    const ids = new Set();
    (Array.isArray(exam.questions) ? exam.questions : []).forEach((question, index) => {
      const number = index + 1;
      if (!question || typeof question !== 'object' || Array.isArray(question)) {
        errors.push(`Câu ${number} không hợp lệ.`);
        return;
      }
      for (const key of ['id', 'topic', 'text']) {
        if (typeof question[key] !== 'string' || !question[key].trim()) errors.push(`Câu ${number}: thiếu ${fieldLabels[key] || key}.`);
      }
      if (question.explanation !== undefined && typeof question.explanation !== 'string') {
        errors.push(`Câu ${number}: phần giải thích phải là văn bản.`);
      }
      if (ids.has(question.id)) errors.push(`Mã câu hỏi bị trùng: ${question.id}.`);
      ids.add(question.id);
      if (!Array.isArray(question.options) || question.options.length !== 4 || question.options.some(option => typeof option !== 'string' || !option.trim())) {
        errors.push(`Câu ${number} phải có đúng 4 phương án dạng chữ.`);
      }
      if (!Number.isInteger(question.answerIndex) || question.answerIndex < 0 || question.answerIndex > 3) {
        errors.push(`Câu ${number}: đáp án đúng phải nằm trong khoảng từ A đến D (0–3).`);
      }
    });
    return { ok: errors.length === 0, errors };
  }

  function expandSingleLine(line) {
    let body = line;
    let trailing = null;
    const expIdx = line.search(/\s+Giải\s*thích\s*:/i);
    if (expIdx !== -1) {
      body = line.slice(0, expIdx).trim();
      trailing = line.slice(expIdx).trim();
    }
    const hasAllOptions =
      /(?:^|\s)A\s*[.)、:-]\s+.+\s+B\s*[.)、:-]\s+.+\s+C\s*[.)、:-]\s+.+\s+D\s*[.)、:-]\s+/i.test(body);
    let parts;
    if (hasAllOptions) {
      parts = body
        .split(/\s+(?=[A-D]\s*[.)、:-]\s+|Đáp\s*án(?:\s+đúng)?\s*(?::|là)\s*)/i)
        .map(part => part.trim())
        .filter(Boolean);
    } else {
      const ansIdx = body.search(/\s+Đáp\s*án(?:\s+đúng)?\s*(?::|là)\s*/i);
      parts = ansIdx !== -1
        ? [body.slice(0, ansIdx).trim(), body.slice(ansIdx).trim()].filter(Boolean)
        : [body];
    }
    if (trailing) parts.push(trailing);
    return parts;
  }

  function parseRaw(source, meta = {}) {
    const normalized = String(source || '')
      .replace(/^\uFEFF/, '')
      .replace(/\r/g, '')
      .replace(/\s*[\/|]\s*(?=(?:[A-Da-d]\s*[.)、:-]\s+|Đáp\s*án(?:\s+đúng)?\s*(?::|là)\s*|Giải\s*thích\s*:|Câu\s*\d+\s*[:.)-]\s*|\d+\s*[:.)-]\s+))/gi, '\n');
    const lines = normalized
      .split('\n')
      .map(line => line.trim())
      .filter(Boolean)
      .flatMap(expandSingleLine);
    const questionStart = /^(?:Câu\s*(\d+)\s*[:.)-]\s*|(\d+)\s*[:.)-]\s+)(.*)$/i;
    const optionStart = /^([A-D])\s*[.)、:-]\s*(.*)$/i;
    const answerStart = /^Đáp\s*án(?:\s+đúng)?\s*(?::|là)\s*([A-D])\b/i;
    const answerAny = /^Đáp\s*án(?:\s+đúng)?\s*(?::|là)\s*(\S+)/i;
    const explanationStart = /^Giải\s*thích\s*:\s*(.*)$/i;
    const parsed = [];
    const skipped = [];
    let rawCount = 0;
    let current = null;
    let mode = 'question';

    const finish = () => {
      if (!current) return;
      rawCount += 1;
      const text = current.textParts.join(' ').trim();
      const options = current.options.map(opt => opt.trim());
      const reasons = [];
      if (!text) reasons.push('thiếu nội dung câu hỏi');
      const missingLetters = [];
      for (let i = 0; i < 4; i += 1) {
        if (!options[i]) missingLetters.push(letters[i]);
      }
      if (missingLetters.length) reasons.push(`thiếu phương án ${missingLetters.join(', ')}`);
      if (current.invalidAnswer) reasons.push(`đáp án không hợp lệ (${current.invalidAnswer})`);
      else if (!current.answer) reasons.push('thiếu đáp án đúng');

      if (reasons.length) {
        skipped.push({
          number: Number(current.number),
          label: `Câu ${current.number}`,
          index: rawCount,
          reason: reasons.join('; ')
        });
        return;
      }

      parsed.push({
        id: `q${parsed.length + 1}`,
        topic: current.topic || 'Tổng hợp',
        text,
        options,
        answerIndex: letters.indexOf(current.answer),
        explanation: current.explanationParts.join(' ').trim() || `Đáp án đúng là ${current.answer}.`
      });
    };

    for (const line of lines) {
      const start = line.match(questionStart);
      if (start) {
        finish();
        const num = start[1] || start[2];
        const rest = start[3] || '';
        current = { number: num, textParts: rest ? [rest] : [], options: ['', '', '', ''], answer: '', invalidAnswer: '', explanationParts: [] };
        mode = 'question';
        continue;
      }
      if (!current) continue;
      const option = line.match(optionStart);
      if (option) {
        current.options[letters.indexOf(option[1].toUpperCase())] = option[2].trim();
        mode = 'options';
        continue;
      }
      const answer = line.match(answerStart);
      if (answer) {
        current.answer = answer[1].toUpperCase();
        current.invalidAnswer = '';
        mode = 'answer';
        continue;
      }
      const badAnswer = line.match(answerAny);
      if (badAnswer) {
        current.answer = '';
        current.invalidAnswer = badAnswer[1];
        mode = 'answer';
        continue;
      }
      const explanation = line.match(explanationStart);
      if (explanation) {
        if (explanation[1]) current.explanationParts.push(explanation[1]);
        mode = 'explanation';
        continue;
      }
      if (mode === 'explanation') current.explanationParts.push(line);
      else if (mode === 'question') current.textParts.push(line);
    }
    finish();

    const exam = {
      id: meta.id || `custom-${Date.now()}`,
      title: meta.title || 'Đề tự tạo',
      category: meta.category || 'Tự tạo',
      difficulty: meta.difficulty || 'Cơ bản',
      durationMinutes: Number(meta.durationMinutes || 15),
      questions: parsed
    };
    return { exam, recognized: parsed.length, skipped, skippedCount: skipped.length, ...validateExam(exam) };
  }

  global.ExamParser = { validateExam, parseRaw, letters };
})(window);
