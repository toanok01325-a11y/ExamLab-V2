/* Smart multi-format exam importer for ExamLab.
 * Vanilla ES2020, zero runtime dependencies, ReDoS-safe linear scanning.
 */
(function (global) {
  'use strict';

  const LETTERS = ['A', 'B', 'C', 'D'];
  const DIFFICULTIES = ['Cơ bản', 'Trung bình', 'Nâng cao'];
  const SINGLE_EXAM_SOFT_LIMIT_BYTES = Math.floor(1.5 * 1024 * 1024);
  const STORAGE_SOFT_LIMIT_BYTES = Math.floor(4.5 * 1024 * 1024);
  const MAX_TITLE_LENGTH = 120;
  const MAX_CATEGORY_LENGTH = 60;
  const MAX_TOPIC_LENGTH = 80;
  const DEFAULT_TOPIC = 'Tổng hợp';

  const SAMPLE_IMPORT_TEXT = [
    'Câu 1: [Kiến thức chung] Tỷ lệ 500 / 1.000 tương ứng với bao nhiêu phần trăm?',
    '*A. 50%',
    'B. 5%',
    'C. 25%',
    'D. 75%',
    'Giải thích: Ta lấy 500 chia cho 1.000 được 0,5.',
    'Đổi sang phần trăm: 0,5 × 100% = 50%.',
    '',
    'Câu 2: Thủ đô của nước Cộng hòa xã hội chủ nghĩa Việt Nam là thành phố nào?',
    'A) Thành phố Hồ Chí Minh',
    'B) Hà Nội',
    'C) Đà Nẵng',
    'D) Huế',
    'Đáp án: B',
    'Giải thích: Hà Nội là thủ đô của Việt Nam theo Hiến pháp.',
    '',
    'Câu 3: Trong một năm dương lịch không nhuận có bao nhiêu ngày?',
    'a. 364 ngày',
    'b. 366 ngày',
    'c. 365 ngày',
    'd. 360 ngày',
    'Đáp án đúng: C',
    'Hướng dẫn: Năm không nhuận có tháng 2 gồm 28 ngày.',
    'Tổng số ngày trong năm là 365 ngày.'
  ].join('\n');

  function getSampleText() {
    return SAMPLE_IMPORT_TEXT;
  }

  function cleanInlineSpaces(text) {
    return String(text || '')
      .replace(/[\u00A0\u200B\uFEFF]/g, ' ')
      .replace(/\t+/g, '  ')
      .replace(/ {2,}/g, ' ')
      .trim();
  }

  function stripDiacritics(text) {
    return String(text || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/đ/g, 'd')
      .replace(/Đ/g, 'D');
  }

  function normalizeStem(text, options = {}) {
    let s = String(text || '')
      .normalize('NFC')
      .replace(/[\u00A0\u200B\uFEFF]/g, ' ')
      .toLowerCase();
    if (options.stripDiacritics) {
      s = stripDiacritics(s).toLowerCase();
    }
    s = s.replace(/[^\p{L}\p{N}\s]+/gu, ' ');
    return s.replace(/\s+/g, ' ').trim();
  }

  function slugify(text) {
    const clean = stripDiacritics(String(text || ''))
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');
    return (clean || 'de-tu-tao').slice(0, 28).replace(/-+$/g, '') || 'de';
  }

  function snippetOf(text, maxLen = 72) {
    const s = cleanInlineSpaces(text);
    if (s.length <= maxLen) return s;
    const cut = s.slice(0, maxLen);
    const lastSpace = cut.lastIndexOf(' ');
    return `${(lastSpace > 24 ? cut.slice(0, lastSpace) : cut).trim()}…`;
  }

  function estimateBytes(value) {
    let str = '';
    if (typeof value === 'string') {
      str = value;
    } else {
      try {
        str = JSON.stringify(value) || '';
      } catch (_) {
        str = '';
      }
    }
    if (typeof TextEncoder !== 'undefined') {
      return new TextEncoder().encode(str).length;
    }
    return str.length * 2;
  }

  function estimateStorageUsedBytes() {
    try {
      const ls = global.localStorage;
      if (!ls || typeof ls.length !== 'number') return 0;
      let total = 0;
      for (let i = 0; i < ls.length; i += 1) {
        const key = ls.key(i);
        if (key === null) continue;
        const val = ls.getItem(key) || '';
        total += estimateBytes(key) + estimateBytes(val);
      }
      return total;
    } catch (_) {
      return 0;
    }
  }

  function sanitizeMeta(meta = {}, questionCount = 0) {
    const rawTitle = typeof meta.title === 'string' ? meta.title.trim() : '';
    const title = (rawTitle || 'Đề tự tạo').slice(0, MAX_TITLE_LENGTH);
    const rawCategory = typeof meta.category === 'string' ? meta.category.trim() : '';
    const category = (rawCategory || 'Tự tạo').slice(0, MAX_CATEGORY_LENGTH);
    const difficulty = DIFFICULTIES.includes(meta.difficulty) ? meta.difficulty : 'Trung bình';
    const rawDuration = Number(meta.durationMinutes);
    const defaultDuration = Math.max(10, Math.round(Math.max(1, questionCount) * 0.75));
    const durationMinutes = Number.isFinite(rawDuration) && rawDuration >= 1
      ? Math.min(300, Math.round(rawDuration))
      : defaultDuration;
    return { title, category, difficulty, durationMinutes };
  }

  function isCorrectMarkToken(token) {
    return /^(?:\*{1,2}|\[[xX]\]|\([xX]\)|[✓√✔])$/.test(token);
  }

  // Linear-time option header parser (no nested quantifiers).
  function matchOptionLine(rawLine) {
    const line = String(rawLine || '').trim();
    if (!line) return null;
    const match = line.match(
      /^(\*{1,2}|\[[xX]\]|\([xX]\)|[✓√✔])?\s*([A-Da-d])\s*(\*)?\s*([.):、])\s*(.*)$/
    );
    if (!match) return null;

    const prefixMark = match[1] || '';
    const letter = match[2].toUpperCase();
    const midStar = match[3] || '';
    const restRaw = match[5] || '';

    // Keep text inside normal ratio strings intact; require either separator punctuation or content.
    let isCorrect = Boolean(prefixMark && isCorrectMarkToken(prefixMark)) || midStar === '*';
    let text = restRaw.trim();

    // Strip matching trailing bold asterisks when option started with "**".
    if (prefixMark === '**' && text.endsWith('**') && text.length > 2) {
      text = text.slice(0, -2).trim();
    }

    // Check trailing correctness marker (*, ✓, √, ✔) while avoiding math like "5 * 3".
    const trailingCheck = text.match(/^(.*?[^\s(])\s*([✓√✔])$/);
    if (trailingCheck) {
      text = trailingCheck[1].trim();
      isCorrect = true;
    } else {
      const trailingStar = text.match(/^(.*?[^\s(*])\s*\*$/);
      if (trailingStar && !/\d$/.test(trailingStar[1].trim())) {
        text = trailingStar[1].trim();
        isCorrect = true;
      } else {
        const trailingSpacedStar = text.match(/^(.+?)\s+\*$/);
        if (trailingSpacedStar) {
          text = trailingSpacedStar[1].trim();
          isCorrect = true;
        }
      }
    }

    return {
      letter,
      optionIndex: LETTERS.indexOf(letter),
      text: cleanInlineSpaces(text),
      isCorrect
    };
  }

  function matchAnswerLine(rawLine) {
    const line = String(rawLine || '').trim();
    if (!line) return null;
    const validRe = /^(?:Đáp\s*án(?:\s+đúng)?(?:\s+là)?|ĐA|DA|D\/A|Key|Answer|Ans)\s*(?::|là|=|-|–|—)?\s*\(?([A-Da-d])\)?\.?$/i;
    const m = line.match(validRe);
    if (m) {
      return { valid: true, letter: m[1].toUpperCase(), raw: line };
    }
    const prefixRe = /^(?:Đáp\s*án(?:\s+đúng)?(?:\s+là)?|ĐA|DA|D\/A|Key|Answer|Ans)\s*(?::|là|=)\s*(\S+)/i;
    const bad = line.match(prefixRe);
    if (bad) {
      return { valid: false, letter: '', invalidToken: bad[1], raw: line };
    }
    return null;
  }

  function matchExplanationLine(rawLine) {
    const line = String(rawLine || '').trim();
    const m = line.match(/^(?:[-•*]\s*)?(?:Giải\s*thích(?:\s+đáp\s*án)?|Hướng\s*dẫn(?:\s+giải)?|Lời\s*giải|Gợi\s*ý)\s*:\s*(.*)$/i);
    if (!m) return null;
    return { text: m[1].trim() };
  }

  function matchAnswerKeyHeading(rawLine) {
    const line = String(rawLine || '').trim();
    if (!line) return false;
    return /^(?:BẢNG\s+)?(?:ĐÁP\s*ÁN(?:\s+(?:ĐÚNG|CHUẨN|THAM\s+KHẢO|CUỐI\s+ĐỀ|TRẮC\s+NGHIỆM))?|ANSWER\s+KEY|KEYS?)\s*[:：\-–—]?$/i.test(line);
  }

  // Extract answer key pairs linearly without touching numeric ratios like "500 / 1.000".
  function parseAnswerKeyLine(rawLine, options = {}) {
    const line = String(rawLine || '').trim();
    if (!line) return null;

    const pairRe = /(?:câu\s*)?(\d{1,4})(?:\s*[.):\-–—]\s*|\s*)([A-Da-d])(?=$|[\s,;|/])/gi;
    const pairs = [];
    const consumedRanges = [];
    let match;

    while ((match = pairRe.exec(line)) !== null) {
      const num = Number(match[1]);
      if (!Number.isInteger(num) || num < 1) return null;
      pairs.push({ number: num, letter: match[2].toUpperCase() });
      consumedRanges.push([match.index, match.index + match[0].length]);
    }

    if (!pairs.length) return null;

    // Verify that nothing outside matched pairs exists except simple delimiters.
    let cursor = 0;
    for (let i = 0; i < consumedRanges.length; i += 1) {
      const [start, end] = consumedRanges[i];
      const gap = line.slice(cursor, start);
      if (gap && !/^[\s,;|/–—-]+$/.test(gap)) return null;
      cursor = end;
    }
    const tail = line.slice(cursor);
    if (tail && !/^[\s,;|/.–—-]+$/.test(tail)) return null;

    // Disambiguate single-pair lines so normal short headings aren't misread.
    if (pairs.length === 1 && !options.inKeySection) {
      const compactMatch = /^(?:câu\s*)?\d{1,4}\s*[:\-–—]\s*[A-Da-d]\.?$/i.test(line)
        || /^\d{1,4}[A-Da-d]$/i.test(line)
        || /^\d{1,4}\.[A-Da-d]$/i.test(line);
      if (!compactMatch || !options.allowSinglePair) return null;
    }

    return pairs;
  }

  function extractTopicTag(text) {
    let rest = String(text || '').trim();
    let topic = '';

    // Form 1: Leading [Chủ đề] with at least one letter (avoids stripping pure years like [2025]).
    const bracket = rest.match(/^\[([^\]\r\n]{1,60})\]\s*(.*)$/);
    if (bracket && /\p{L}/u.test(bracket[1])) {
      topic = cleanInlineSpaces(bracket[1]).slice(0, MAX_TOPIC_LENGTH);
      rest = bracket[2].trim();
      return { topic, rest };
    }

    // Form 2: Leading (Chủ đề: ...) or (Topic: ...).
    const paren = rest.match(/^\(\s*(?:Chủ\s*đề|Topic)\s*:\s*([^)\r\n]{1,60})\)\s*(.*)$/i);
    if (paren && /\p{L}/u.test(paren[1])) {
      topic = cleanInlineSpaces(paren[1]).slice(0, MAX_TOPIC_LENGTH);
      rest = paren[2].trim();
      return { topic, rest };
    }

    return { topic, rest };
  }

  function matchQuestionHeader(rawLine) {
    const line = String(rawLine || '').trim();
    if (!line) return null;

    // Explicit "Câu N [Topic]: ..." / "Câu N (Chủ đề: ...): ..." / "Câu N: ..." / "Câu N - ..."
    const explicit = line.match(
      /^Câu\s*(\d{1,4})(?:\s+(\[[^\]\r\n]{1,60}\]|\(\s*(?:Chủ\s*đề|Topic)\s*:\s*[^)\r\n]{1,60}\)))?\s*[:.)\-–—]\s*(.*)$/i
    );
    if (explicit) {
      const preTopic = explicit[2] ? extractTopicTag(explicit[2]).topic : '';
      const after = extractTopicTag(explicit[3] || '');
      return {
        explicit: true,
        number: Number(explicit[1]),
        topic: preTopic || after.topic || '',
        rest: after.rest
      };
    }

    // Bare numeric header: "1. ...", "1) ...", "1: ..." (requires whitespace after delimiter, never matches "1.000").
    const bare = line.match(/^(\d{1,4})\s*[:.)]\s+(.*)$/);
    if (bare) {
      // Avoid misreading pure ratio fragments like "500 / 1.000".
      const after = extractTopicTag(bare[2] || '');
      return {
        explicit: false,
        number: Number(bare[1]),
        topic: after.topic || '',
        rest: after.rest
      };
    }

    return null;
  }

  function findInlineMarkerPositions(line) {
    const positions = [];
    const markerRe = /(?:^|[\s|]|(?:\s+\/\s+))((?:\*{1,2}|\[[xX]\]|\([xX]\)|[✓√✔])?\s*([A-Da-d])\s*\*?\s*[.):])/g;
    let match;
    while ((match = markerRe.exec(line)) !== null) {
      const full = match[0];
      const token = match[1];
      const offset = match.index + full.indexOf(token);
      positions.push({
        start: match.index,
        tokenStart: offset,
        letter: match[2].toUpperCase(),
        isStart: match.index === 0
      });
    }
    return positions;
  }

  // Expand single-line collapsed items safely without corrupting ratios such as "500 / 1.000".
  function expandSingleLine(rawLine) {
    const line = String(rawLine || '').trim();
    if (!line) return [];

    // Do not split answer key lines (e.g. "1A 2C 3D" or "Câu 1: A Câu 2: C").
    if (parseAnswerKeyLine(line, { inKeySection: false, allowSinglePair: false })) {
      return [line];
    }

    let body = line;
    let trailingExplanation = null;
    const expRe = /(?:\s+|\s*[|]\s*)(?=(?:Giải\s*thích(?:\s+đáp\s*án)?|Hướng\s*dẫn(?:\s+giải)?|Lời\s*giải|Gợi\s*ý)\s*:)/i;
    const expIdx = body.search(expRe);
    if (expIdx > 0) {
      trailingExplanation = body.slice(expIdx).replace(/^[\s|]+/, '').trim();
      body = body.slice(0, expIdx).replace(/\s*\|\s*$/, '').trim();
    }

    let trailingAnswer = null;
    const ansRe = /(?:\s+|\s*[|]\s*)(?=(?:Đáp\s*án(?:\s+đúng)?(?:\s+là)?|ĐA|DA|D\/A|Key|Answer|Ans)\s*(?::|là|=)\s*[A-Da-d])/i;
    const ansIdx = body.search(ansRe);
    if (ansIdx > 0) {
      trailingAnswer = body.slice(ansIdx).replace(/^[\s|]+/, '').trim();
      body = body.slice(0, ansIdx).replace(/\s*\|\s*$/, '').trim();
    }

    const candidates = findInlineMarkerPositions(body);
    const hasOrderedABCD = (() => {
      let want = 0;
      for (let i = 0; i < candidates.length; i += 1) {
        if (candidates[i].letter === LETTERS[want]) {
          want += 1;
          if (want === 4) return true;
        }
      }
      return false;
    })();

    const parts = [];
    if (hasOrderedABCD) {
      const selected = [];
      let want = 0;
      for (let i = 0; i < candidates.length; i += 1) {
        if (candidates[i].letter === LETTERS[want]) {
          selected.push(candidates[i]);
          want += 1;
          if (want === 4) break;
        }
      }
      let cursor = 0;
      for (let i = 0; i < selected.length; i += 1) {
        const chunk = body.slice(cursor, selected[i].start).replace(/\s*[|]\s*$/, '').trim();
        if (chunk) parts.push(chunk);
        cursor = selected[i].tokenStart;
      }
      const lastChunk = body.slice(cursor).trim();
      if (lastChunk) parts.push(lastChunk);
    } else if (body) {
      parts.push(body);
    }

    if (trailingAnswer) parts.push(trailingAnswer);
    if (trailingExplanation) parts.push(trailingExplanation);
    return parts;
  }

  function questionRichness(q) {
    let score = 0;
    if (Number.isInteger(q.answerIndex) && q.answerIndex >= 0 && q.answerIndex <= 3) score += 4;
    if (q.explanation) score += 2;
    if (q.topic && q.topic !== DEFAULT_TOPIC) score += 1;
    return score;
  }

  function dedupeDraftQuestions(items) {
    const byKey = new Map();
    const kept = [];
    const duplicateItems = [];
    let duplicatesRemoved = 0;

    for (let i = 0; i < items.length; i += 1) {
      const candidate = items[i];
      const key = normalizeStem(candidate.text);
      if (!key || !byKey.has(key)) {
        if (key) byKey.set(key, kept.length);
        kept.push({ ...candidate });
        continue;
      }

      duplicatesRemoved += 1;
      const existingIdx = byKey.get(key);
      const existing = kept[existingIdx];
      const existScore = questionRichness(existing);
      const candScore = questionRichness(candidate);
      const candLen = candidate.options.reduce((sum, opt) => sum + opt.length, 0);
      const existLen = existing.options.reduce((sum, opt) => sum + opt.length, 0);

      let winner = existing;
      let loser = candidate;
      if (candScore > existScore || (candScore === existScore && candLen > existLen)) {
        winner = { ...candidate };
        loser = existing;
      } else {
        winner = { ...existing };
      }

      const mergedFields = [];
      const winnerHasAns = Number.isInteger(winner.answerIndex) && winner.answerIndex >= 0 && winner.answerIndex <= 3;
      const loserHasAns = Number.isInteger(loser.answerIndex) && loser.answerIndex >= 0 && loser.answerIndex <= 3;
      if (!winnerHasAns && loserHasAns) {
        winner.answerIndex = loser.answerIndex;
        winner.needsAnswer = false;
        winner.answerSource = loser.answerSource;
        winner.warning = '';
        mergedFields.push('đáp án');
      }
      if (!winner.explanation && loser.explanation) {
        winner.explanation = loser.explanation;
        mergedFields.push('giải thích');
      }
      if ((!winner.topic || winner.topic === DEFAULT_TOPIC) && loser.topic && loser.topic !== DEFAULT_TOPIC) {
        winner.topic = loser.topic;
        mergedFields.push('chủ đề');
      }
      if (!winner.answerKeyConflict && loser.answerKeyConflict) {
        winner.answerKeyConflict = loser.answerKeyConflict;
      }

      kept[existingIdx] = winner;
      duplicateItems.push({
        number: candidate.originalNumber,
        label: `Câu ${candidate.originalNumber}`,
        snippet: snippetOf(candidate.text),
        keptNumber: winner.originalNumber,
        mergedFields
      });
    }

    const draftQuestions = kept.map((q, idx) => ({
      ...q,
      id: `q${idx + 1}`,
      needsAnswer: !(Number.isInteger(q.answerIndex) && q.answerIndex >= 0 && q.answerIndex <= 3)
    }));

    return { draftQuestions, duplicatesRemoved, duplicateItems };
  }

  function buildParseSummary(draftQuestions, extra) {
    const validCount = draftQuestions.filter(
      q => Number.isInteger(q.answerIndex) && q.answerIndex >= 0 && q.answerIndex <= 3
    ).length;
    const needsAnswerCount = draftQuestions.length - validCount;
    const answerKeyApplied = draftQuestions.filter(q => q.answerSource === 'key').length;
    const meta = sanitizeMeta(extra.meta || {}, draftQuestions.length);

    return {
      ok: extra.ok !== false,
      draftQuestions,
      validCount,
      needsAnswerCount,
      duplicatesRemoved: extra.duplicatesRemoved || 0,
      duplicateItems: extra.duplicateItems || [],
      skipped: extra.skipped || [],
      answerKeyApplied,
      schemaWarnings: extra.schemaWarnings || [],
      error: extra.error || '',
      meta
    };
  }

  function parseText(source, meta = {}) {
    const normalized = String(source || '')
      .replace(/^\uFEFF/, '')
      .replace(/\r\n/g, '\n')
      .replace(/\r/g, '\n')
      .replace(/[\u00A0\u200B]/g, ' ')
      .replace(/\t+/g, '  ');

    const rawLines = normalized.split('\n');
    const expandedLines = [];
    for (let i = 0; i < rawLines.length; i += 1) {
      const trimmed = rawLines[i].trim();
      if (!trimmed) continue;
      if (matchAnswerKeyHeading(trimmed)) {
        expandedLines.push(trimmed);
        continue;
      }
      const expanded = expandSingleLine(trimmed);
      for (let j = 0; j < expanded.length; j += 1) {
        expandedLines.push(expanded[j]);
      }
    }

    const rawQuestions = [];
    const skipped = [];
    const answerKeyMap = new Map();
    let current = null;
    let mode = 'idle'; // idle | question | options | answer | explanation | answerKey
    let inKeySection = false;
    let lastOptionIndex = -1;
    let rawCount = 0;

    const finishCurrent = () => {
      if (!current) return;
      rawCount += 1;
      const text = cleanInlineSpaces(current.textParts.join(' '));
      const options = current.options.map(opt => cleanInlineSpaces(opt));
      const missingLetters = [];
      for (let i = 0; i < 4; i += 1) {
        if (!options[i]) missingLetters.push(LETTERS[i]);
      }

      if (!text || missingLetters.length > 0) {
        const reasons = [];
        if (!text) reasons.push('thiếu nội dung câu hỏi');
        if (missingLetters.length > 0) {
          reasons.push(`chưa đủ 4 phương án (thiếu ${missingLetters.join(', ')})`);
        }
        skipped.push({
          number: current.number,
          label: `Câu ${current.number}`,
          index: rawCount,
          reason: reasons.join('; ')
        });
        current = null;
        return;
      }

      let answerIndex = null;
      let answerSource = '';
      let warning = '';
      if (current.answerLetter) {
        answerIndex = LETTERS.indexOf(current.answerLetter);
        answerSource = current.answerSource || 'inline';
      } else if (current.invalidAnswer) {
        warning = `Đáp án "${current.invalidAnswer}" chưa hợp lệ, bạn chọn lại nhé.`;
      }

      rawQuestions.push({
        originalNumber: current.number,
        topic: current.topic || (typeof meta.category === 'string' && meta.category.trim()) || DEFAULT_TOPIC,
        text,
        options,
        answerIndex,
        answerSource,
        explanation: current.explanationParts.map(p => p.trim()).filter(Boolean).join('\n').trim(),
        needsAnswer: answerIndex === null,
        warning,
        answerKeyConflict: ''
      });
      current = null;
      lastOptionIndex = -1;
    };

    const recordAnswerKeyPairs = pairs => {
      for (let i = 0; i < pairs.length; i += 1) {
        if (!answerKeyMap.has(pairs[i].number)) {
          answerKeyMap.set(pairs[i].number, pairs[i].letter);
        }
      }
    };

    for (let i = 0; i < expandedLines.length; i += 1) {
      const line = expandedLines[i];

      // 1. Answer key heading (e.g. "ĐÁP ÁN", "BẢNG ĐÁP ÁN", "KEY").
      if (matchAnswerKeyHeading(line)) {
        finishCurrent();
        inKeySection = true;
        mode = 'answerKey';
        continue;
      }

      // 2. Answer key table lines (checked before question headers so "1. A 2. B" stays a key table).
      const allowSinglePair = inKeySection || !current || current.options.every(opt => Boolean(opt.trim()));
      const keyPairs = parseAnswerKeyLine(line, { inKeySection, allowSinglePair });
      if (keyPairs && (inKeySection || keyPairs.length >= 2 || (current && current.options.every(Boolean)))) {
        finishCurrent();
        recordAnswerKeyPairs(keyPairs);
        inKeySection = true;
        mode = 'answerKey';
        continue;
      }

      // 3. Inside answerKey section, keep reading valid single pairs or wait for next explicit question.
      if (mode === 'answerKey') {
        const expHeader = matchQuestionHeader(line);
        if (expHeader && expHeader.explicit) {
          inKeySection = false;
          current = {
            number: expHeader.number,
            explicit: true,
            topic: expHeader.topic,
            textParts: expHeader.rest ? [expHeader.rest] : [],
            options: ['', '', '', ''],
            answerLetter: '',
            answerSource: '',
            invalidAnswer: '',
            explanationParts: [],
            inExplanationList: false
          };
          mode = 'question';
          lastOptionIndex = -1;
        }
        continue;
      }

      // 4. Question header.
      const qHeader = matchQuestionHeader(line);
      if (qHeader) {
        const canStartBare = (() => {
          if (!current) return true;
          if (mode === 'explanation') {
            // Inside an explicit "Câu N" explanation, keep bare numbered steps (1., 2., ...) in the explanation.
            if (current.explicit) return false;
            if (current.inExplanationList) return false;
            return qHeader.number === current.number + 1;
          }
          if (mode === 'options' || mode === 'answer') return true;
          // In question mode: start new item only if it looks like a separate question, not a sub-step.
          return current.options.some(Boolean) || qHeader.number === current.number + 1;
        })();

        if (qHeader.explicit || canStartBare) {
          finishCurrent();
          inKeySection = false;
          current = {
            number: qHeader.number,
            explicit: qHeader.explicit,
            topic: qHeader.topic,
            textParts: qHeader.rest ? [qHeader.rest] : [],
            options: ['', '', '', ''],
            answerLetter: '',
            answerSource: '',
            invalidAnswer: '',
            explanationParts: [],
            inExplanationList: false
          };
          mode = 'question';
          lastOptionIndex = -1;
          continue;
        }
        if (mode === 'explanation') {
          current.inExplanationList = true;
        }
      }

      if (!current) continue;

      // 5. Inline answer line.
      const answerMatch = matchAnswerLine(line);
      if (answerMatch) {
        if (answerMatch.valid) {
          current.answerLetter = answerMatch.letter;
          current.answerSource = 'inline';
          current.invalidAnswer = '';
        } else if (!current.answerLetter) {
          current.invalidAnswer = answerMatch.invalidToken;
        }
        mode = 'answer';
        continue;
      }

      // 6. Explanation line.
      const expMatch = matchExplanationLine(line);
      if (expMatch) {
        if (expMatch.text) current.explanationParts.push(expMatch.text);
        mode = 'explanation';
        continue;
      }

      // 7. Option line (ignored if we are already reading multiline explanation unless all options weren't filled yet).
      if (mode !== 'explanation' || current.options.some(opt => !opt.trim())) {
        const optMatch = matchOptionLine(line);
        if (optMatch) {
          current.options[optMatch.optionIndex] = optMatch.text;
          if (optMatch.isCorrect) {
            current.answerLetter = optMatch.letter;
            current.answerSource = 'starred';
            current.invalidAnswer = '';
          }
          lastOptionIndex = optMatch.optionIndex;
          mode = 'options';
          continue;
        }
      }

      // 8. Continuation lines.
      if (mode === 'explanation') {
        current.explanationParts.push(line);
      } else if (mode === 'options' && lastOptionIndex >= 0) {
        const prev = current.options[lastOptionIndex];
        current.options[lastOptionIndex] = prev ? `${prev} ${line}` : line;
      } else if (mode === 'question') {
        current.textParts.push(line);
      }
    }

    finishCurrent();

    // Apply end-of-document answer key ONLY to questions without inline/starred answer.
    for (let i = 0; i < rawQuestions.length; i += 1) {
      const q = rawQuestions[i];
      const keyLetter = answerKeyMap.get(q.originalNumber);
      if (!keyLetter) continue;
      if (q.answerIndex === null) {
        q.answerIndex = LETTERS.indexOf(keyLetter);
        q.answerSource = 'key';
        q.needsAnswer = false;
        q.warning = '';
      } else if (LETTERS[q.answerIndex] !== keyLetter) {
        q.answerKeyConflict = keyLetter;
      }
    }

    const deduped = dedupeDraftQuestions(rawQuestions);
    return buildParseSummary(deduped.draftQuestions, {
      ok: true,
      duplicatesRemoved: deduped.duplicatesRemoved,
      duplicateItems: deduped.duplicateItems,
      skipped,
      meta
    });
  }

  function normalizeJsonAnswerIndex(raw) {
    if (Number.isInteger(raw) && raw >= 0 && raw <= 3) {
      return { valid: true, value: raw, invalidToken: '' };
    }
    if (typeof raw === 'string') {
      const t = raw.trim().toUpperCase();
      const letterIdx = LETTERS.indexOf(t);
      if (letterIdx !== -1) return { valid: true, value: letterIdx, invalidToken: '' };
      if (/^[0-3]$/.test(t)) return { valid: true, value: Number(t), invalidToken: '' };
      if (t) return { valid: false, value: null, invalidToken: t };
    }
    if (raw !== undefined && raw !== null && raw !== '') {
      return { valid: false, value: null, invalidToken: String(raw) };
    }
    return { valid: false, value: null, invalidToken: '' };
  }

  function parseJson(rawText, fallbackMeta = {}) {
    let data = rawText;
    if (typeof rawText === 'string') {
      const clean = rawText.replace(/^\uFEFF/, '').trim();
      if (!clean) {
        return buildParseSummary([], {
          ok: false,
          error: 'Nội dung JSON đang trống. Bạn dán hoặc chọn tệp JSON có dữ liệu nhé!',
          meta: fallbackMeta
        });
      }
      try {
        data = JSON.parse(clean);
      } catch (_) {
        return buildParseSummary([], {
          ok: false,
          error: 'Tệp JSON chưa đúng cú pháp nên chưa đọc được. Bạn kiểm tra lại dấu ngoặc hoặc dấu phẩy nhé!',
          meta: fallbackMeta
        });
      }
    }

    let rawList = null;
    const derivedMeta = { ...fallbackMeta };
    const schemaWarnings = [];

    if (Array.isArray(data)) {
      rawList = data;
    } else if (data && typeof data === 'object' && Array.isArray(data.questions)) {
      rawList = data.questions;
      if (!derivedMeta.title && typeof data.title === 'string') derivedMeta.title = data.title;
      if (!derivedMeta.category && typeof data.category === 'string') derivedMeta.category = data.category;
      if (!derivedMeta.difficulty && DIFFICULTIES.includes(data.difficulty)) derivedMeta.difficulty = data.difficulty;
      if (!derivedMeta.durationMinutes && Number.isFinite(Number(data.durationMinutes)) && Number(data.durationMinutes) >= 1) {
        derivedMeta.durationMinutes = Number(data.durationMinutes);
      }
      if (global.ExamParser && typeof global.ExamParser.validateExam === 'function') {
        const check = global.ExamParser.validateExam(data);
        if (!check.ok && Array.isArray(check.errors)) {
          schemaWarnings.push(...check.errors);
        }
      }
    } else {
      return buildParseSummary([], {
        ok: false,
        error: 'Dữ liệu JSON cần là một đề thi ExamLab (có mảng questions) hoặc danh sách câu hỏi.',
        meta: derivedMeta
      });
    }

    const rawQuestions = [];
    const skipped = [];
    const defaultTopic = (typeof derivedMeta.category === 'string' && derivedMeta.category.trim()) || DEFAULT_TOPIC;

    for (let i = 0; i < rawList.length; i += 1) {
      const item = rawList[i];
      const num = i + 1;
      if (!item || typeof item !== 'object' || Array.isArray(item)) {
        skipped.push({ number: num, label: `Câu ${num}`, index: num, reason: 'dữ liệu câu hỏi không hợp lệ' });
        continue;
      }

      const text = cleanInlineSpaces(typeof item.text === 'string' ? item.text : (typeof item.question === 'string' ? item.question : ''));
      const rawOptions = Array.isArray(item.options) ? item.options : [];
      const options = rawOptions.slice(0, 4).map(opt => (typeof opt === 'string' ? cleanInlineSpaces(opt) : ''));
      const missingLetters = [];
      for (let k = 0; k < 4; k += 1) {
        if (!options[k]) missingLetters.push(LETTERS[k]);
      }

      if (!text || rawOptions.length !== 4 || missingLetters.length > 0) {
        const reasons = [];
        if (!text) reasons.push('thiếu nội dung câu hỏi');
        if (rawOptions.length !== 4) reasons.push(`cần đúng 4 phương án (đang có ${rawOptions.length})`);
        else if (missingLetters.length > 0) reasons.push(`thiếu phương án ${missingLetters.join(', ')}`);
        skipped.push({ number: num, label: `Câu ${num}`, index: num, reason: reasons.join('; ') });
        continue;
      }

      const ans = normalizeJsonAnswerIndex(item.answerIndex);
      const topic = typeof item.topic === 'string' && item.topic.trim()
        ? cleanInlineSpaces(item.topic).slice(0, MAX_TOPIC_LENGTH)
        : defaultTopic;
      const explanation = typeof item.explanation === 'string' ? item.explanation.trim() : '';

      rawQuestions.push({
        originalNumber: num,
        topic,
        text,
        options,
        answerIndex: ans.valid ? ans.value : null,
        answerSource: ans.valid ? 'json' : '',
        explanation,
        needsAnswer: !ans.valid,
        warning: ans.invalidToken ? `Đáp án "${ans.invalidToken}" chưa hợp lệ, bạn chọn lại nhé.` : '',
        answerKeyConflict: ''
      });
    }

    const deduped = dedupeDraftQuestions(rawQuestions);
    return buildParseSummary(deduped.draftQuestions, {
      ok: true,
      duplicatesRemoved: deduped.duplicatesRemoved,
      duplicateItems: deduped.duplicateItems,
      skipped,
      schemaWarnings,
      meta: derivedMeta
    });
  }

  function buildExam(draftQuestions, meta = {}) {
    const errors = [];
    const unresolvedIndices = [];

    if (!Array.isArray(draftQuestions) || !draftQuestions.length) {
      return {
        ok: false,
        exam: null,
        errors: ['Chưa có câu hỏi nào để tạo đề. Bạn dán nội dung hoặc chọn tệp đề trước nhé!'],
        unresolvedIndices
      };
    }

    const cleanMeta = sanitizeMeta(meta, draftQuestions.length);
    const questions = [];

    for (let i = 0; i < draftQuestions.length; i += 1) {
      const q = draftQuestions[i];
      const num = i + 1;
      if (!q || typeof q !== 'object') {
        errors.push(`Câu ${num}: dữ liệu chưa hợp lệ.`);
        unresolvedIndices.push(i);
        continue;
      }

      const text = cleanInlineSpaces(q.text);
      const options = Array.isArray(q.options)
        ? q.options.map(opt => cleanInlineSpaces(opt))
        : [];
      const rawAns = q.answerIndex;
      const ans = typeof rawAns === 'number'
        ? rawAns
        : (typeof rawAns === 'string' && /^[0-3]$/.test(rawAns.trim()) ? Number(rawAns.trim()) : NaN);
      let rowValid = true;

      if (!text) {
        errors.push(`Câu ${num}: còn thiếu nội dung câu hỏi.`);
        rowValid = false;
      }
      if (options.length !== 4 || options.some(opt => !opt)) {
        errors.push(`Câu ${num}: cần đủ 4 phương án A, B, C, D không để trống.`);
        rowValid = false;
      }
      if (!Number.isInteger(ans) || ans < 0 || ans > 3) {
        errors.push(`Câu ${num}: chưa chọn đáp án đúng (A–D).`);
        unresolvedIndices.push(i);
        rowValid = false;
      }
      if (!rowValid) continue;

      const topic = typeof q.topic === 'string' && q.topic.trim()
        ? cleanInlineSpaces(q.topic).slice(0, MAX_TOPIC_LENGTH)
        : (cleanMeta.category || DEFAULT_TOPIC);
      const explanation = typeof q.explanation === 'string' ? q.explanation.trim() : '';

      questions.push({
        id: `q${questions.length + 1}`,
        topic,
        text,
        options,
        answerIndex: ans,
        explanation
      });
    }

    if (errors.length > 0 || !questions.length) {
      return {
        ok: false,
        exam: null,
        errors: errors.length ? errors : ['Không có câu hỏi hợp lệ nào để lưu.'],
        unresolvedIndices
      };
    }

    const shortTs = Date.now().toString(36);
    const id = typeof meta.id === 'string' && meta.id.trim()
      ? meta.id.trim().slice(0, 100)
      : `custom-${slugify(cleanMeta.title)}-${shortTs}`;

    const exam = {
      id,
      title: cleanMeta.title,
      category: cleanMeta.category,
      difficulty: cleanMeta.difficulty,
      durationMinutes: cleanMeta.durationMinutes,
      questionCount: questions.length,
      isCustom: true,
      createdAt: Date.now(),
      questions
    };

    if (global.ExamParser && typeof global.ExamParser.validateExam === 'function') {
      const check = global.ExamParser.validateExam(exam);
      if (!check.ok) {
        return {
          ok: false,
          exam: null,
          errors: check.errors || ['Cấu trúc đề thi chưa hợp lệ.'],
          unresolvedIndices
        };
      }
    }

    return { ok: true, exam, errors: [], unresolvedIndices: [] };
  }

  function saveCustomExam(exam) {
    if (!exam || typeof exam !== 'object' || !Array.isArray(exam.questions) || !exam.questions.length) {
      return {
        ok: false,
        reason: 'invalid',
        message: 'Đề thi chưa hợp lệ nên chưa thể lưu.',
        bytes: 0,
        exam: null
      };
    }

    const bytes = estimateBytes(exam);
    if (bytes > SINGLE_EXAM_SOFT_LIMIT_BYTES) {
      return {
        ok: false,
        reason: 'size_limit',
        message: 'Đề này hơi lớn so với bộ nhớ trình duyệt (tối đa khoảng 1,5 MB mỗi đề). Bạn thử chia nhỏ đề rồi nhập lại nhé!',
        bytes,
        exam: null
      };
    }

    const store = global.ExamStorage;
    if (!store || typeof store.getCustomExams !== 'function' || typeof store.saveCustomExams !== 'function') {
      return {
        ok: false,
        reason: 'storage',
        message: 'Bộ nhớ trình duyệt hiện chưa sẵn sàng để lưu đề.',
        bytes,
        exam: null
      };
    }

    const usedBytes = estimateStorageUsedBytes();
    if (usedBytes + bytes > STORAGE_SOFT_LIMIT_BYTES) {
      return {
        ok: false,
        reason: 'quota',
        message: 'Bộ nhớ trình duyệt gần đầy rồi. Bạn xóa bớt đề tự tạo cũ hoặc tải về bản sao lưu JSON trước nhé!',
        bytes,
        exam: null
      };
    }

    const existing = store.getCustomExams();
    const existingIds = new Set(existing.map(item => item && item.id).filter(Boolean));
    let nextId = typeof exam.id === 'string' && exam.id.trim()
      ? exam.id.trim()
      : `custom-${slugify(exam.title)}-${Date.now().toString(36)}`;
    if (existingIds.has(nextId)) {
      let suffix = 2;
      while (existingIds.has(`${nextId}-${suffix}`)) suffix += 1;
      nextId = `${nextId}-${suffix}`;
    }

    const savedExam = {
      ...exam,
      id: nextId,
      questionCount: exam.questions.length,
      isCustom: true,
      createdAt: Number.isFinite(Number(exam.createdAt)) && Number(exam.createdAt) > 0
        ? Math.floor(Number(exam.createdAt))
        : Date.now()
    };

    const nextList = existing.slice();
    nextList.push(savedExam);

    let ok = false;
    try {
      ok = Boolean(store.saveCustomExams(nextList));
    } catch (err) {
      const isQuota = Boolean(
        err && (
          err.name === 'QuotaExceededError' ||
          err.name === 'NS_ERROR_DOM_QUOTA_REACHED' ||
          err.code === 22 ||
          err.code === 1014
        )
      );
      return {
        ok: false,
        reason: isQuota ? 'quota' : 'storage',
        message: isQuota
          ? 'Bộ nhớ trình duyệt đã đầy nên chưa lưu được đề mới. Bạn xóa bớt đề cũ rồi thử lại nhé!'
          : 'Chưa lưu được đề vào trình duyệt. Bạn thử lại sau nhé!',
        bytes,
        exam: null
      };
    }

    if (!ok) {
      const errType = typeof store.getLastError === 'function' ? store.getLastError() : 'storage';
      const isQuota = errType === 'quota';
      return {
        ok: false,
        reason: isQuota ? 'quota' : 'storage',
        message: isQuota
          ? 'Bộ nhớ trình duyệt đã đầy nên chưa lưu được đề mới. Bạn xóa bớt đề cũ rồi thử lại nhé!'
          : 'Chưa lưu được đề vào trình duyệt. Bạn thử lại sau nhé!',
        bytes,
        exam: null
      };
    }

    return {
      ok: true,
      reason: '',
      message: `Đã lưu đề "${savedExam.title}" (${savedExam.questions.length} câu)!`,
      bytes,
      exam: savedExam
    };
  }

  function removeCustomExam(examId) {
    const store = global.ExamStorage;
    if (!examId || !store || typeof store.getCustomExams !== 'function' || typeof store.saveCustomExams !== 'function') {
      return { ok: false, removed: null, index: -1 };
    }
    const list = store.getCustomExams();
    const index = list.findIndex(item => item && item.id === examId);
    if (index === -1) {
      return { ok: false, removed: null, index: -1 };
    }
    const removed = list[index];
    const nextList = list.filter((_, i) => i !== index);
    const ok = Boolean(store.saveCustomExams(nextList));
    if (!ok) {
      return { ok: false, removed: null, index: -1 };
    }
    return { ok: true, removed, index };
  }

  function restoreCustomExam(exam, index) {
    const store = global.ExamStorage;
    if (!exam || typeof exam !== 'object' || typeof exam.id !== 'string' || !exam.id.trim()) {
      return { ok: false, exam: null, index: -1 };
    }
    if (!store || typeof store.getCustomExams !== 'function' || typeof store.saveCustomExams !== 'function') {
      return { ok: false, exam: null, index: -1 };
    }
    const list = store.getCustomExams().filter(item => item && item.id !== exam.id);
    const insertAt = Number.isInteger(index) ? Math.max(0, Math.min(list.length, index)) : list.length;
    list.splice(insertAt, 0, exam);
    const ok = Boolean(store.saveCustomExams(list));
    return { ok, exam: ok ? exam : null, index: ok ? insertAt : -1 };
  }

  function exportExamJson(exam) {
    if (!exam || typeof exam !== 'object' || !Array.isArray(exam.questions)) return '';
    const clean = {
      id: String(exam.id || `custom-${slugify(exam.title)}`),
      title: String(exam.title || 'Đề tự tạo'),
      category: String(exam.category || 'Tự tạo'),
      difficulty: DIFFICULTIES.includes(exam.difficulty) ? exam.difficulty : 'Trung bình',
      durationMinutes: Number.isInteger(exam.durationMinutes) && exam.durationMinutes >= 1 ? exam.durationMinutes : 15,
      questionCount: exam.questions.length,
      questions: exam.questions.map((q, idx) => ({
        id: typeof q.id === 'string' && q.id.trim() ? q.id.trim() : `q${idx + 1}`,
        topic: typeof q.topic === 'string' && q.topic.trim() ? q.topic.trim() : DEFAULT_TOPIC,
        text: String(q.text || '').trim(),
        options: Array.isArray(q.options) ? q.options.slice(0, 4).map(opt => String(opt || '').trim()) : [],
        answerIndex: Number.isInteger(q.answerIndex) ? q.answerIndex : 0,
        explanation: typeof q.explanation === 'string' ? q.explanation.trim() : ''
      }))
    };
    return JSON.stringify(clean, null, 2);
  }

  function downloadExamJson(exam, customFilename) {
    const jsonText = exportExamJson(exam);
    if (!jsonText) return { ok: false, message: 'Chưa có dữ liệu đề để tải về.' };
    if (
      typeof document === 'undefined' ||
      typeof Blob === 'undefined' ||
      typeof URL === 'undefined' ||
      typeof URL.createObjectURL !== 'function'
    ) {
      return { ok: false, message: 'Trình duyệt hiện chưa hỗ trợ tải tệp trực tiếp.' };
    }

    const baseName = slugify(customFilename || (exam && (exam.title || exam.id)) || 'de-examlab');
    const filename = baseName.endsWith('.json') ? baseName : `${baseName}.json`;
    const blob = new Blob([jsonText], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    link.style.display = 'none';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => {
      try {
        URL.revokeObjectURL(url);
      } catch (_) { /* ignore */ }
    }, 1000);
    return { ok: true, filename };
  }

  global.ExamImporter = {
    LETTERS,
    DIFFICULTIES,
    SINGLE_EXAM_SOFT_LIMIT_BYTES,
    SAMPLE_IMPORT_TEXT,
    getSampleText,
    normalizeStem,
    parseText,
    parseJson,
    buildExam,
    estimateBytes,
    saveCustomExam,
    removeCustomExam,
    restoreCustomExam,
    exportExamJson,
    downloadExamJson
  };
})(window);
