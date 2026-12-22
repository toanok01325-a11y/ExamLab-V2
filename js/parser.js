(function (global) {
  'use strict';
  const letters = ['A', 'B', 'C', 'D'];

  function validateExam(exam) {
    const errors = [];
    if (!exam || typeof exam !== 'object' || Array.isArray(exam)) {
      return { ok: false, errors: ['Đề thi phải là một object JSON.'] };
    }
    for (const key of ['id', 'title', 'category', 'difficulty']) {
      if (typeof exam[key] !== 'string' || !exam[key].trim()) errors.push(`Thiếu trường ${key}.`);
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
      for (const key of ['id', 'topic', 'text', 'explanation']) {
        if (typeof question[key] !== 'string' || !question[key].trim()) errors.push(`Câu ${number}: thiếu ${key}.`);
      }
      if (ids.has(question.id)) errors.push(`ID câu hỏi bị trùng: ${question.id}.`);
      ids.add(question.id);
      if (!Array.isArray(question.options) || question.options.length !== 4 || question.options.some(option => typeof option !== 'string' || !option.trim())) {
        errors.push(`Câu ${number} phải có đúng 4 phương án dạng chữ.`);
      }
      if (!Number.isInteger(question.answerIndex) || question.answerIndex < 0 || question.answerIndex > 3) {
        errors.push(`Câu ${number}: answerIndex phải từ 0 đến 3.`);
      }
    });
    return { ok: errors.length === 0, errors };
  }

  function parseRaw(source, meta = {}) {
    const normalized = String(source || '').replace(/^\uFEFF/, '').replace(/\r/g, '')
      .replace(/\s*\/\s*(?=(?:[A-Da-d]\s*[.)、:-]|Đáp\s*án\b|Giải\s*thích\s*:|(?:Câu\s*)?\d+\s*[:.)-]))/gi, '\n');
    const lines = normalized.split('\n').map(line => line.trim()).filter(Boolean);
    const questionStart = /^(?:Câu\s*)?(\d+)\s*[:.)-]\s*(.*)$/i;
    const optionStart = /^([A-D])\s*[.)、:-]\s*(.*)$/i;
    const answerStart = /^Đáp\s*án(?:\s+đúng)?\s*(?::|là)\s*([A-D])\b/i;
    const explanationStart = /^Giải\s*thích\s*:\s*(.*)$/i;
    const parsed = [];
    let current = null;
    let mode = 'question';

    const finish = () => {
      if (!current) return;
      const text = current.textParts.join(' ').trim();
      if (text && current.options.every(Boolean) && current.answer) {
        parsed.push({
          id: `q${current.number}`,
          topic: current.topic || 'Tổng hợp',
          text,
          options: current.options,
          answerIndex: letters.indexOf(current.answer),
          explanation: current.explanationParts.join(' ').trim() || `Đáp án đúng là ${current.answer}.`
        });
      }
    };

    for (const line of lines) {
      const start = line.match(questionStart);
      if (start) {
        finish();
        current = { number: start[1], textParts: start[2] ? [start[2]] : [], options: ['', '', '', ''], answer: '', explanationParts: [] };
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
    return { exam, recognized: parsed.length, ...validateExam(exam) };
  }

  global.ExamParser = { validateExam, parseRaw, letters };
})(window);
