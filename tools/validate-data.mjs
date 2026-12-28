import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const CATALOG_PATH = path.join(ROOT, 'data', 'exams.json');

// Regex rules detecting hardcoded option-letter references (A/B/C/D) inside explanations,
// while avoiding false positives on legitimate nouns such as "Công ty A", "Bên B", "sản phẩm A",
// "Khu vực C", or "Hàng hóa nhóm A".
const HARDCODED_OPTION_PATTERNS = [
  {
    name: 'prefix/keyword + option letter',
    re: /(?:đáp\s*án|phương\s*án|lựa\s*chọn|câu|ý|chọn|→|=>)\s*[A-D](?![A-Za-zÀ-ỹ0-9])/gi
  },
  {
    name: 'option letter list + đúng/sai',
    re: /(?:^|[\s(,.;:–—])[A-D](?:\s*(?:,|\/|và|hoặc|&)\s*[A-D])*\s+(?:đúng|sai|không\s*đúng|chính\s*xác|nói\s+là|là\s+(?:nhận\s*định|đáp\s*án|phương\s*án)\s*(?:đúng|sai))(?![A-Za-zÀ-ỹ0-9])/giu
  },
  {
    name: 'nên/do đó/vì vậy + option letter',
    re: /(?:nên|do\s+đó|vì\s+vậy|suy\s+ra)\s+(?:nhận\s*định\s+)?[A-D](?![A-Za-zÀ-ỹ0-9])/giu
  },
  {
    name: 'option letter prefix (A. / B: / C))',
    re: /(?:^|\n)\s*[A-D]\s*[.):]\s+\S/gm
  },
  {
    name: 'standalone letter pair in explanation (e.g. "A và B đúng", "Các khoản A, B, C")',
    re: /(?:các\s+(?:khoản|ý|câu|phương\s*án|đáp\s*án)|cả)\s+[A-D](?:\s*(?:,|và|hoặc)\s*[A-D])+(?![A-Za-zÀ-ỹ0-9])/giu
  }
];

// Legitimate Vietnamese noun phrases containing standalone letters A–D
const SAFE_NOUN_RE = /(?<!các\s)(?:công\s*ty|doanh\s*nghiệp|đơn\s*vị|bên|sản\s*phẩm|hàng\s*hóa(?:\s+nhóm)?|nhóm|khu\s*vực|loại|mặt\s*hàng|nhà\s*máy|đối\s*tác|ông|bà|anh|chị|chủ\s+thể|sp)\s+[A-D](?![A-Za-zÀ-ỹ0-9])/giu;

const INTERNAL_NOTE_RE = /\b(?:azota|đề\s*gốc|ảnh\s*chụp|excel)\b/i;

function findHardcodedOptionRefs(text) {
  if (!text || typeof text !== 'string') return [];
  // Strip known legitimate noun phrases (e.g. "sản phẩm A", "Công ty B", "khu vực C", "hàng hóa nhóm A")
  const scrubbed = text.replace(SAFE_NOUN_RE, ' [NOUN] ');
  const hits = [];
  for (const { name, re } of HARDCODED_OPTION_PATTERNS) {
    re.lastIndex = 0;
    let m;
    while ((m = re.exec(scrubbed)) !== null) {
      hits.push(`${name}: "${m[0].trim()}"`);
    }
  }
  return hits;
}

function main() {
  const errors = [];
  const catalog = JSON.parse(fs.readFileSync(CATALOG_PATH, 'utf8'));
  if (!Array.isArray(catalog) || !catalog.length) {
    throw new Error('data/exams.json must be a non-empty array.');
  }

  let totalQuestions = 0;
  let multilineCount = 0;
  const examIds = new Set();

  for (const entry of catalog) {
    if (!entry.id || examIds.has(entry.id)) errors.push(`Duplicate/missing exam id: ${entry.id}`);
    examIds.add(entry.id);

    const filePath = path.join(ROOT, entry.file);
    const bank = JSON.parse(fs.readFileSync(filePath, 'utf8'));
    if (!Array.isArray(bank.questions)) {
      errors.push(`${entry.file}: missing questions array`);
      continue;
    }
    if (bank.questions.length !== entry.questionCount) {
      errors.push(`${entry.id}: questionCount mismatch (${entry.questionCount} vs ${bank.questions.length})`);
    }

    const qIds = new Set();
    const stems = new Map();

    bank.questions.forEach((q, idx) => {
      totalQuestions += 1;
      const loc = `${entry.id}#${q.id || idx + 1}`;
      for (const field of ['id', 'topic', 'text']) {
        if (typeof q[field] !== 'string' || !q[field].trim()) {
          errors.push(`${loc}: missing/empty ${field}`);
        }
      }
      if (qIds.has(q.id)) errors.push(`${loc}: duplicate question id`);
      qIds.add(q.id);

      const normStem = String(q.text || '').trim().toLowerCase().replace(/\s+/g, ' ');
      if (stems.has(normStem)) {
        errors.push(`${loc}: duplicate stem with ${stems.get(normStem)}`);
      } else {
        stems.set(normStem, q.id);
      }

      if (!Array.isArray(q.options) || q.options.length !== 4 || q.options.some(o => typeof o !== 'string' || !o.trim())) {
        errors.push(`${loc}: options must have 4 non-empty strings`);
      } else {
        const optNorms = q.options.map(o => o.trim().toLowerCase().replace(/\s+/g, ' '));
        if (new Set(optNorms).size !== 4) {
          errors.push(`${loc}: duplicate option text`);
        }
      }

      if (!Number.isInteger(q.answerIndex) || q.answerIndex < 0 || q.answerIndex > 3) {
        errors.push(`${loc}: answerIndex must be 0..3`);
      }

      const exp = typeof q.explanation === 'string' ? q.explanation : '';
      if (exp.includes('\n')) multilineCount += 1;
      if (INTERNAL_NOTE_RE.test(exp)) {
        errors.push(`${loc}: internal audit note leaked into explanation`);
      }

      const optionRefs = findHardcodedOptionRefs(exp);
      if (optionRefs.length) {
        errors.push(`${loc}: hardcoded option letter in explanation -> ${optionRefs.join('; ')}`);
      }
    });
  }

  // Self-test regexes to ensure no false positives on legitimate nouns & true positives on option refs
  const mustCatch = [
    'Phân tích → C sai.',
    'Do đó đáp án B chính xác.',
    'Vì vậy ý A không đúng.',
    'Nhận định D sai.',
    'Các khoản A, B, C đều không được trừ.',
    'A và B đúng.'
  ];
  const mustAllow = [
    'Công ty A bán hàng cho Bên B tại Khu vực C.',
    'Hàng hóa nhóm A chịu thuế suất 10%, sản phẩm B không chịu thuế.',
    'Thuế GTGT đầu vào của sản phẩm A được khấu trừ.'
  ];
  for (const s of mustCatch) {
    if (!findHardcodedOptionRefs(s).length) errors.push(`Self-test FAILED (should catch): ${s}`);
  }
  for (const s of mustAllow) {
    if (findHardcodedOptionRefs(s).length) errors.push(`Self-test FAILED (false positive): ${s}`);
  }

  // Optional validation for data/playlist.json (empty [] is valid and expected before adding tracks)
  const playlistPath = path.join(ROOT, 'data', 'playlist.json');
  let playlistSummary = 'playlist skipped (absent)';
  if (fs.existsSync(playlistPath)) {
    const playlist = JSON.parse(fs.readFileSync(playlistPath, 'utf8'));
    if (!Array.isArray(playlist)) {
      errors.push('data/playlist.json: must be a JSON array');
    } else {
      const seenIds = new Set();
      playlist.forEach((track, idx) => {
        const loc = `playlist[${idx}]`;
        if (!track || typeof track !== 'object' || Array.isArray(track)) {
          errors.push(`${loc}: must be an object`);
          return;
        }
        if (typeof track.id !== 'string' || !track.id.trim()) {
          errors.push(`${loc}: missing/empty id`);
        } else if (seenIds.has(track.id.trim())) {
          errors.push(`${loc}: duplicate id "${track.id}"`);
        } else {
          seenIds.add(track.id.trim());
        }
        if (typeof track.title !== 'string' || !track.title.trim()) {
          errors.push(`${loc}: missing/empty title`);
        }
        if (track.artist !== undefined && typeof track.artist !== 'string') {
          errors.push(`${loc}: artist must be a string`);
        }
        if (track.mood !== undefined && typeof track.mood !== 'string') {
          errors.push(`${loc}: mood must be a string`);
        }
        if (typeof track.src !== 'string' || !track.src.trim()) {
          errors.push(`${loc}: missing/empty src`);
        } else if (/^(?:\/|https?:|data:|javascript:)/i.test(track.src.trim()) || track.src.includes('..')) {
          errors.push(`${loc}: src must be a safe relative path (e.g. assets/audio/ten-bai.mp3)`);
        }
      });
      playlistSummary = `playlist ${playlist.length} track(s)`;
    }
  }

  // Validate data/youtube-presets.json (id, title, subtitle, mood, strict videoId/listId regex)
  const ytPresetsPath = path.join(ROOT, 'data', 'youtube-presets.json');
  const YT_VIDEO_ID_RE = /^[a-zA-Z0-9_-]{11}$/;
  const YT_LIST_ID_RE = /^[a-zA-Z0-9_-]{10,64}$/;
  let ytSummary = 'youtube-presets skipped (absent)';
  if (fs.existsSync(ytPresetsPath)) {
    const ytPresets = JSON.parse(fs.readFileSync(ytPresetsPath, 'utf8'));
    if (!Array.isArray(ytPresets) || !ytPresets.length) {
      errors.push('data/youtube-presets.json: must be a non-empty JSON array');
    } else {
      const seenYtIds = new Set();
      ytPresets.forEach((item, idx) => {
        const loc = `youtube-presets[${idx}]`;
        if (!item || typeof item !== 'object' || Array.isArray(item)) {
          errors.push(`${loc}: must be an object`);
          return;
        }
        if (typeof item.id !== 'string' || !item.id.trim()) {
          errors.push(`${loc}: missing/empty id`);
        } else if (seenYtIds.has(item.id.trim())) {
          errors.push(`${loc}: duplicate id "${item.id}"`);
        } else {
          seenYtIds.add(item.id.trim());
        }
        if (typeof item.title !== 'string' || !item.title.trim()) {
          errors.push(`${loc}: missing/empty title`);
        }
        if (item.subtitle !== undefined && typeof item.subtitle !== 'string') {
          errors.push(`${loc}: subtitle must be a string`);
        }
        if (item.mood !== undefined && typeof item.mood !== 'string') {
          errors.push(`${loc}: mood must be a string`);
        }
        const rawVid = typeof item.videoId === 'string' ? item.videoId.trim() : '';
        const rawList = typeof item.listId === 'string' ? item.listId.trim() : '';
        if (item.videoId !== undefined && typeof item.videoId !== 'string') {
          errors.push(`${loc}: videoId must be a string`);
        }
        if (item.listId !== undefined && typeof item.listId !== 'string') {
          errors.push(`${loc}: listId must be a string`);
        }
        if (rawVid && !YT_VIDEO_ID_RE.test(rawVid)) {
          errors.push(`${loc}: invalid videoId "${rawVid}" (expected 11 chars [a-zA-Z0-9_-])`);
        }
        if (rawList && !YT_LIST_ID_RE.test(rawList)) {
          errors.push(`${loc}: invalid listId "${rawList}" (expected 10..64 chars [a-zA-Z0-9_-])`);
        }
        if (!rawVid && !rawList) {
          errors.push(`${loc}: must provide videoId and/or listId`);
        }
      });
      ytSummary = `youtube-presets ${ytPresets.length} preset(s)`;
    }
  }

  if (errors.length) {
    console.error(`Validation FAILED (${errors.length} error(s)):`);
    errors.forEach(e => console.error('  -', e));
    process.exit(1);
  }
  console.log(`Validated ${catalog.length} banks, ${totalQuestions} questions, ${multilineCount} multiline explanations, 0 hardcoded option refs, ${playlistSummary}, ${ytSummary}.`);
}

main();
