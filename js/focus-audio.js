/* Focus Dock: Pomodoro timer, Web Audio API ambient noise synthesizer, and study music player.
 * Zero dependencies, zero external audio assets required, lazy AudioContext & lazy playlist loading.
 */
(function (global) {
  'use strict';

  const PLAYLIST_URL = './data/playlist.json?v=24';
  const YT_PRESETS_URL = './data/youtube-presets.json?v=24';
  const YT_VIDEO_ID_RE = /^[a-zA-Z0-9_-]{11}$/;
  const YT_LIST_ID_RE = /^[a-zA-Z0-9_-]{10,64}$/;
  const YT_MAX_SAVED = 20;
  const YT_ALLOWED_HOSTS = new Set([
    'youtube.com',
    'www.youtube.com',
    'm.youtube.com',
    'music.youtube.com',
    'youtube-nocookie.com',
    'www.youtube-nocookie.com',
    'youtu.be'
  ]);
  const YT_MOOD_LABELS = {
    lofi: 'Lo-fi',
    playlist: 'Playlist',
    live: 'Live',
    piano: 'Piano',
    ambient: 'Ambient',
    saved: 'Đã lưu'
  };
  const PRESETS = {
    '25-5': { id: '25-5', label: '25 / 5', workMin: 25, breakMin: 5 },
    '50-10': { id: '50-10', label: '50 / 10', workMin: 50, breakMin: 10 },
    '15-3': { id: '15-3', label: '15 / 3', workMin: 15, breakMin: 3 }
  };
  const AMBIENT_DEFS = {
    rain: { label: 'Tiếng mưa', defaultVol: 55, maxGain: 0.24 },
    white: { label: 'Tiếng ồn trắng dịu', defaultVol: 35, maxGain: 0.14 },
    brown: { label: 'Tiếng ồn nâu', defaultVol: 50, maxGain: 0.32 }
  };
  const RING_CIRCUMFERENCE = 2 * Math.PI * 52;
  const MOOD_LABELS = {
    lofi: 'Lo-fi',
    ballad: 'Ballad',
    chill: 'Chill',
    local: 'Từ máy'
  };
  const AUDIO_EXT_RE = /\.(mp3|m4a|wav|ogg|aac|flac|opus)$/i;

  const $ = id => document.getElementById(id);

  const state = {
    initialized: false,
    open: false,
    activeTab: 'pomodoro',
    musicSource: 'youtube', // 'youtube' | 'local'
    isOnline: typeof navigator !== 'undefined' ? navigator.onLine !== false : true,
    baseTitle: 'ExamLab — Luyện thi thông minh',
    lastTrigger: null,
    // Pomodoro
    preset: '25-5',
    autoSwitch: false,
    chimeEnabled: true,
    phase: 'work',
    running: false,
    hasStarted: false,
    remainingMs: 25 * 60 * 1000,
    endTime: null,
    tickTimer: null,
    lastTitleClock: '',
    // Ambient Web Audio (dedicated AudioContext, separate from exam SFX)
    ambientVol: { rain: 0, white: 0, brown: 0 },
    ambientLastNonZero: { rain: 55, white: 35, brown: 50 },
    // YouTube embed player
    ytPresetsLoaded: false,
    ytPresetsLoading: false,
    ytPresetsError: false,
    ytPresets: [],
    ytMounted: false,
    ytActive: null,
    // Local MP3 player
    playlistLoaded: false,
    playlistLoading: false,
    playlistError: false,
    remoteTracks: [],
    localTracks: [],
    currentTrackId: null,
    isPlaying: false,
    musicVolume: 70,
    repeatMode: 'all', // 'all' | 'one'
    shuffle: false,
    isSeeking: false,
    failedStreak: 0
  };

  let deps = {
    notify: () => {},
    getProfileName: () => '',
    onBeforeOpen: () => {}
  };

  let focusCtx = null;
  const ambientNodes = { rain: null, white: null, brown: null };
  const ambientBuffers = { rain: null, white: null, brown: null };
  const ambientStopTimers = { rain: null, white: null, brown: null };

  const audio = new Audio();
  audio.preload = 'none';
  let loadedTrackSrc = '';
  let loadedTrackId = '';

  function formatMMSS(ms) {
    const totalSec = Math.max(0, Math.ceil(ms / 1000));
    const mins = Math.floor(totalSec / 60);
    const secs = totalSec % 60;
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }

  function formatSec(sec) {
    if (!Number.isFinite(sec) || sec < 0) return '00:00';
    const whole = Math.floor(sec);
    const mins = Math.floor(whole / 60);
    const rem = whole % 60;
    return `${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
  }

  function getPresetObj() {
    return PRESETS[state.preset] || PRESETS['25-5'];
  }

  function getPhaseDurationMs(phase = state.phase) {
    const p = getPresetObj();
    return (phase === 'break' ? p.breakMin : p.workMin) * 60 * 1000;
  }

  function getTodayKey() {
    if (global.ExamStorage && typeof global.ExamStorage.getLocalDateKey === 'function') {
      return global.ExamStorage.getLocalDateKey();
    }
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }

  function getTodaySessions() {
    if (!global.ExamStorage || typeof global.ExamStorage.getFocus !== 'function') return 0;
    const saved = global.ExamStorage.getFocus();
    const map = saved && saved.sessionsByDate ? saved.sessionsByDate : {};
    return Math.max(0, Math.floor(Number(map[getTodayKey()]) || 0));
  }

  function persistFocusPrefs() {
    if (!global.ExamStorage || typeof global.ExamStorage.getFocus !== 'function') return;
    const current = global.ExamStorage.getFocus();
    global.ExamStorage.setFocus({
      ...current,
      preset: state.preset,
      autoSwitch: state.autoSwitch
    });
  }

  function loadFocusPrefs() {
    if (!global.ExamStorage || typeof global.ExamStorage.getFocus !== 'function') return;
    const saved = global.ExamStorage.getFocus();
    state.preset = PRESETS[saved.preset] ? saved.preset : '25-5';
    state.autoSwitch = Boolean(saved.autoSwitch);
    state.remainingMs = getPhaseDurationMs('work');
  }

  function notify(msg, duration = 3000) {
    if (typeof deps.notify === 'function') deps.notify(msg, duration);
  }

  function getLearnerName() {
    try {
      const name = typeof deps.getProfileName === 'function' ? deps.getProfileName() : '';
      return String(name || '').trim() || 'bạn';
    } catch (_) {
      return 'bạn';
    }
  }

  function isAnyAmbientPlaying() {
    return state.ambientVol.rain > 0 || state.ambientVol.white > 0 || state.ambientVol.brown > 0;
  }

  function isDockActive() {
    return state.running || isAnyAmbientPlaying() || state.isPlaying || state.ytMounted;
  }

  // ---------- Dedicated Web AudioContext (lazy, strictly user-triggered) ----------
  function ensureFocusContext() {
    try {
      const Ctor = global.AudioContext || global.webkitAudioContext;
      if (!Ctor) return null;
      if (!focusCtx) focusCtx = new Ctor();
      if (focusCtx.state === 'suspended') {
        focusCtx.resume().catch(() => {});
      }
      return focusCtx;
    } catch (_) {
      return null;
    }
  }

  function playGentleChime() {
    if (!state.chimeEnabled) return;
    try {
      const ctx = ensureFocusContext();
      if (!ctx) return;
      const now = ctx.currentTime;
      const notes = [
        { freq: 523.25, delay: 0, dur: 1.4, peak: 0.055 },
        { freq: 783.99, delay: 0.14, dur: 1.5, peak: 0.04 },
        { freq: 1046.5, delay: 0.3, dur: 1.6, peak: 0.028 }
      ];
      notes.forEach(n => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(n.freq, now + n.delay);
        gain.gain.setValueAtTime(0.0001, now + n.delay);
        gain.gain.linearRampToValueAtTime(n.peak, now + n.delay + 0.035);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + n.delay + n.dur);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + n.delay);
        osc.stop(now + n.delay + n.dur + 0.05);
      });
    } catch (_) { /* ignore Web Audio failure */ }
  }

  // ---------- Ambient Noise Buffers & Smooth Nodes ----------
  function createNoiseBuffer(ctx, key) {
    if (ambientBuffers[key] && ambientBuffers[key].sampleRate === ctx.sampleRate) {
      return ambientBuffers[key];
    }
    const sampleRate = ctx.sampleRate || 44100;
    const durationSec = key === 'white' ? 3 : 4;
    const length = Math.floor(sampleRate * durationSec);
    const buffer = ctx.createBuffer(1, length, sampleRate);
    const data = buffer.getChannelData(0);

    if (key === 'white') {
      for (let i = 0; i < length; i += 1) {
        data[i] = (Math.random() * 2 - 1) * 0.72;
      }
    } else if (key === 'brown') {
      let lastOut = 0;
      let maxAbs = 0.001;
      for (let i = 0; i < length; i += 1) {
        const white = Math.random() * 2 - 1;
        lastOut = (lastOut + 0.02 * white) / 1.02;
        data[i] = lastOut;
        const abs = Math.abs(lastOut);
        if (abs > maxAbs) maxAbs = abs;
      }
      const norm = 0.85 / maxAbs;
      for (let i = 0; i < length; i += 1) data[i] *= norm;
    } else {
      // Rain: Paul Kellet pink noise blended subtly with warm brown body
      let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
      let brown = 0;
      let maxAbs = 0.001;
      for (let i = 0; i < length; i += 1) {
        const white = Math.random() * 2 - 1;
        b0 = 0.99886 * b0 + white * 0.0555179;
        b1 = 0.99332 * b1 + white * 0.0750759;
        b2 = 0.96900 * b2 + white * 0.1538520;
        b3 = 0.86650 * b3 + white * 0.3104856;
        b4 = 0.55000 * b4 + white * 0.5329522;
        b5 = -0.7616 * b5 - white * 0.0168980;
        const pink = b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362;
        b6 = white * 0.115926;
        brown = (brown + 0.02 * white) / 1.02;
        const val = pink * 0.11 + brown * 1.4;
        data[i] = val;
        const abs = Math.abs(val);
        if (abs > maxAbs) maxAbs = abs;
      }
      const norm = 0.85 / maxAbs;
      for (let i = 0; i < length; i += 1) data[i] *= norm;
    }

    // Gentle short edge crossfade so the loop seam is inaudible
    const fadeSamples = Math.min(2048, Math.floor(length * 0.02));
    for (let i = 0; i < fadeSamples; i += 1) {
      const t = i / fadeSamples;
      const tailIdx = length - fadeSamples + i;
      const blended = data[i] * t + data[tailIdx] * (1 - t);
      data[i] = blended;
      data[tailIdx] = blended;
    }

    ambientBuffers[key] = buffer;
    return buffer;
  }

  function startAmbientNode(key) {
    if (ambientStopTimers[key]) {
      clearTimeout(ambientStopTimers[key]);
      ambientStopTimers[key] = null;
    }
    if (ambientNodes[key]) return ambientNodes[key];
    const ctx = ensureFocusContext();
    if (!ctx) return null;

    const source = ctx.createBufferSource();
    source.buffer = createNoiseBuffer(ctx, key);
    source.loop = true;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0, ctx.currentTime);

    const extras = [];
    if (key === 'rain') {
      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.setValueAtTime(175, ctx.currentTime);
      hp.Q.setValueAtTime(0.5, ctx.currentTime);

      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(1250, ctx.currentTime);
      lp.Q.setValueAtTime(0.65, ctx.currentTime);

      // Gentle rain swell via slow LFO on filter cutoff & subtle gain modulation
      const modGain = ctx.createGain();
      modGain.gain.setValueAtTime(0.88, ctx.currentTime);
      const lfo = ctx.createOscillator();
      lfo.type = 'sine';
      lfo.frequency.setValueAtTime(0.11, ctx.currentTime);
      const lfoDepth = ctx.createGain();
      lfoDepth.gain.setValueAtTime(0.12, ctx.currentTime);
      const lfoFreqDepth = ctx.createGain();
      lfoFreqDepth.gain.setValueAtTime(240, ctx.currentTime);

      lfo.connect(lfoDepth);
      lfoDepth.connect(modGain.gain);
      lfo.connect(lfoFreqDepth);
      lfoFreqDepth.connect(lp.frequency);

      source.connect(hp);
      hp.connect(lp);
      lp.connect(modGain);
      modGain.connect(gain);
      gain.connect(ctx.destination);

      lfo.start();
      extras.push(hp, lp, modGain, lfo, lfoDepth, lfoFreqDepth);
    } else if (key === 'white') {
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(2200, ctx.currentTime);
      lp.Q.setValueAtTime(0.5, ctx.currentTime);

      source.connect(lp);
      lp.connect(gain);
      gain.connect(ctx.destination);
      extras.push(lp);
    } else {
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(460, ctx.currentTime);
      lp.Q.setValueAtTime(0.6, ctx.currentTime);

      source.connect(lp);
      lp.connect(gain);
      gain.connect(ctx.destination);
      extras.push(lp);
    }

    source.start();
    const bundle = { source, gain, extras };
    ambientNodes[key] = bundle;
    return bundle;
  }

  function stopAmbientNodeAfterFade(key) {
    if (ambientStopTimers[key]) clearTimeout(ambientStopTimers[key]);
    ambientStopTimers[key] = setTimeout(() => {
      ambientStopTimers[key] = null;
      if (state.ambientVol[key] > 0) return;
      const bundle = ambientNodes[key];
      if (!bundle) return;
      ambientNodes[key] = null;
      try { bundle.source.stop(); } catch (_) { /* ignore */ }
      try { bundle.source.disconnect(); } catch (_) { /* ignore */ }
      bundle.extras.forEach(node => {
        try { if (typeof node.stop === 'function') node.stop(); } catch (_) { /* ignore */ }
        try { node.disconnect(); } catch (_) { /* ignore */ }
      });
      try { bundle.gain.disconnect(); } catch (_) { /* ignore */ }
    }, 420);
  }

  function setAmbientVolume(key, rawPercent) {
    if (!AMBIENT_DEFS[key]) return;
    const vol = Math.min(100, Math.max(0, Math.round(Number(rawPercent) || 0)));
    state.ambientVol[key] = vol;
    if (vol > 0) state.ambientLastNonZero[key] = vol;

    try {
      if (vol > 0) {
        const bundle = startAmbientNode(key);
        if (bundle && focusCtx) {
          const target = (vol / 100) * AMBIENT_DEFS[key].maxGain;
          const now = focusCtx.currentTime;
          bundle.gain.gain.cancelScheduledValues(now);
          bundle.gain.gain.setTargetAtTime(target, now, 0.08);
        }
      } else if (ambientNodes[key] && focusCtx) {
        const now = focusCtx.currentTime;
        ambientNodes[key].gain.gain.cancelScheduledValues(now);
        ambientNodes[key].gain.gain.setTargetAtTime(0, now, 0.06);
        stopAmbientNodeAfterFade(key);
      }
    } catch (_) { /* ignore Web Audio errors */ }

    renderAmbientUI();
    renderFabUI();
  }

  function toggleAmbientChannel(key) {
    if (!AMBIENT_DEFS[key]) return;
    if (state.ambientVol[key] > 0) {
      setAmbientVolume(key, 0);
    } else {
      setAmbientVolume(key, state.ambientLastNonZero[key] || AMBIENT_DEFS[key].defaultVol);
    }
  }

  function muteAllAmbient() {
    ['rain', 'white', 'brown'].forEach(key => setAmbientVolume(key, 0));
  }

  // ---------- Pomodoro Logic (timestamp-based) ----------
  function syncDocumentTitle() {
    if (state.running) {
      const clock = formatMMSS(state.remainingMs);
      if (clock !== state.lastTitleClock) {
        state.lastTitleClock = clock;
        document.title = `(${clock}) ExamLab`;
      }
    } else if (state.lastTitleClock) {
      state.lastTitleClock = '';
      document.title = state.baseTitle;
    }
  }

  function stopPomodoroInterval() {
    if (state.tickTimer) {
      clearInterval(state.tickTimer);
      state.tickTimer = null;
    }
  }

  function handlePhaseComplete() {
    const preset = getPresetObj();
    const who = getLearnerName();
    if (state.phase === 'work') {
      if (global.ExamStorage && typeof global.ExamStorage.recordFocusSession === 'function') {
        global.ExamStorage.recordFocusSession();
      }
      playGentleChime();
      notify(`Xong ${preset.workMin} phút rồi ${who} ơi, đứng vươn vai uống miếng nước nghỉ ${preset.breakMin} phút nhé!`, 6000);
      state.phase = 'break';
      state.remainingMs = getPhaseDurationMs('break');
    } else {
      playGentleChime();
      notify(`Hết ${preset.breakMin} phút nghỉ rồi ${who} ơi, quay lại học tiếp thật tập trung nhé!`, 5500);
      state.phase = 'work';
      state.remainingMs = getPhaseDurationMs('work');
    }

    if (state.autoSwitch) {
      state.running = true;
      state.hasStarted = true;
      state.endTime = Date.now() + state.remainingMs;
      startPomodoroInterval();
    } else {
      state.running = false;
      state.hasStarted = false;
      state.endTime = null;
      stopPomodoroInterval();
    }
    syncDocumentTitle();
    renderPomodoroUI();
    renderFabUI();
  }

  function tickPomodoro() {
    if (!state.running || !Number.isFinite(state.endTime)) return;
    const left = Math.max(0, state.endTime - Date.now());
    state.remainingMs = left;
    if (left <= 0) {
      handlePhaseComplete();
      return;
    }
    syncDocumentTitle();
    renderPomodoroUI();
    renderFabUI();
  }

  function startPomodoroInterval() {
    stopPomodoroInterval();
    state.tickTimer = setInterval(tickPomodoro, 250);
  }

  function togglePomodoro() {
    if (state.running) {
      // Pause
      if (Number.isFinite(state.endTime)) {
        state.remainingMs = Math.max(0, state.endTime - Date.now());
      }
      state.running = false;
      state.endTime = null;
      stopPomodoroInterval();
    } else {
      // Start / Resume (user gesture allows preparing chime AudioContext lazily)
      if (state.chimeEnabled) ensureFocusContext();
      if (state.remainingMs <= 0) state.remainingMs = getPhaseDurationMs(state.phase);
      state.running = true;
      state.hasStarted = true;
      state.endTime = Date.now() + state.remainingMs;
      startPomodoroInterval();
    }
    syncDocumentTitle();
    renderPomodoroUI();
    renderFabUI();
  }

  function resetPomodoro() {
    state.running = false;
    state.hasStarted = false;
    state.endTime = null;
    stopPomodoroInterval();
    state.phase = 'work';
    state.remainingMs = getPhaseDurationMs('work');
    syncDocumentTitle();
    renderPomodoroUI();
    renderFabUI();
  }

  function skipPomodoroPhase() {
    const wasRunning = state.running;
    state.phase = state.phase === 'work' ? 'break' : 'work';
    state.remainingMs = getPhaseDurationMs(state.phase);
    if (wasRunning) {
      state.endTime = Date.now() + state.remainingMs;
      state.hasStarted = true;
    } else {
      state.endTime = null;
      state.hasStarted = false;
    }
    syncDocumentTitle();
    renderPomodoroUI();
    renderFabUI();
  }

  function selectPreset(presetId) {
    if (!PRESETS[presetId]) return;
    state.preset = presetId;
    persistFocusPrefs();
    resetPomodoro();
  }

  // ---------- Study Music Player ----------
  function getAllTracks() {
    return state.remoteTracks.concat(state.localTracks);
  }

  function findTrackIndexById(id) {
    const list = getAllTracks();
    return list.findIndex(t => t.id === id);
  }

  function getCurrentTrack() {
    const list = getAllTracks();
    if (!list.length) return null;
    const idx = list.findIndex(t => t.id === state.currentTrackId);
    return idx >= 0 ? list[idx] : list[0];
  }

  function sanitizeRemoteTrack(raw, idx) {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
    const id = typeof raw.id === 'string' && raw.id.trim() ? raw.id.trim().slice(0, 80) : `track-${idx + 1}`;
    const title = typeof raw.title === 'string' ? raw.title.trim().slice(0, 120) : '';
    const src = typeof raw.src === 'string' ? raw.src.trim() : '';
    if (!title || !src) return null;
    // Allow relative paths only (e.g. assets/audio/song.mp3)
    if (/^(?:\/|https?:|data:|javascript:)/i.test(src) || src.includes('..')) return null;
    const artist = typeof raw.artist === 'string' && raw.artist.trim() ? raw.artist.trim().slice(0, 80) : 'Nhạc học';
    const mood = typeof raw.mood === 'string' ? raw.mood.trim().toLowerCase() : 'chill';
    return {
      id,
      title,
      artist,
      mood: MOOD_LABELS[mood] ? mood : 'chill',
      src: src.startsWith('./') ? src : `./${src}`,
      isLocal: false
    };
  }

  async function ensurePlaylistLoaded() {
    if (state.playlistLoaded || state.playlistLoading) return;
    state.playlistLoading = true;
    renderMusicUI();
    try {
      const res = await fetch(PLAYLIST_URL, { cache: 'no-cache' });
      if (!res.ok) {
        state.remoteTracks = [];
        state.playlistLoaded = true;
        state.playlistError = false;
      } else {
        const data = await res.json();
        const seen = new Set();
        const parsed = [];
        if (Array.isArray(data)) {
          data.forEach((raw, idx) => {
            const clean = sanitizeRemoteTrack(raw, idx);
            if (!clean || seen.has(clean.id)) return;
            seen.add(clean.id);
            parsed.push(clean);
          });
        }
        state.remoteTracks = parsed;
        state.playlistLoaded = true;
        state.playlistError = false;
      }
    } catch (_) {
      state.remoteTracks = [];
      state.playlistLoaded = true;
      state.playlistError = true;
    } finally {
      state.playlistLoading = false;
      if (!state.currentTrackId) {
        const first = getAllTracks()[0];
        if (first) state.currentTrackId = first.id;
      }
      renderMusicUI();
    }
  }

  function syncMediaSession(track) {
    try {
      if (!('mediaSession' in navigator) || !navigator.mediaSession) return;
      if (track && typeof global.MediaMetadata === 'function') {
        navigator.mediaSession.metadata = new global.MediaMetadata({
          title: track.title,
          artist: track.artist || 'Nhạc học',
          album: 'ExamLab — Góc tập trung'
        });
      } else {
        navigator.mediaSession.metadata = null;
      }
      navigator.mediaSession.playbackState = state.isPlaying ? 'playing' : (track ? 'paused' : 'none');
    } catch (_) { /* ignore unsupported MediaSession */ }
  }

  function initMediaSessionHandlers() {
    try {
      if (!('mediaSession' in navigator) || !navigator.mediaSession) return;
      const ms = navigator.mediaSession;
      ms.setActionHandler('play', () => { playCurrentTrack(); });
      ms.setActionHandler('pause', () => { pauseMusic(); });
      ms.setActionHandler('previoustrack', () => { stepTrack(-1, true); });
      ms.setActionHandler('nexttrack', () => { stepTrack(1, true); });
      ms.setActionHandler('seekto', details => {
        if (!details || !Number.isFinite(details.seekTime) || !Number.isFinite(audio.duration)) return;
        audio.currentTime = Math.min(audio.duration, Math.max(0, details.seekTime));
        renderMusicProgress();
      });
    } catch (_) { /* ignore unsupported handlers */ }
  }

  function ensureTrackSrcAssigned(track) {
    if (!track) return false;
    if (loadedTrackId !== track.id || loadedTrackSrc !== track.src) {
      loadedTrackId = track.id;
      loadedTrackSrc = track.src;
      audio.src = track.src;
      audio.load();
    }
    audio.volume = Math.min(1, Math.max(0, state.musicVolume / 100));
    return true;
  }

  function playCurrentTrack(resetFailed = false) {
    if (resetFailed) state.failedStreak = 0;
    const track = getCurrentTrack();
    if (!track) {
      notify('Chưa có bài nhạc nào. Bấm "+ Chọn MP3 từ máy" để nghe ngay nha.');
      return;
    }
    if (state.ytMounted) {
      stopYouTube(true);
      notify('Đã dừng nhạc YouTube để phát file MP3 từ máy, tránh chồng nhạc nhé.', 3000);
    }
    state.currentTrackId = track.id;
    ensureTrackSrcAssigned(track);
    syncMediaSession(track);
    const playPromise = audio.play();
    if (playPromise && typeof playPromise.then === 'function') {
      playPromise.then(() => {
        state.isPlaying = true;
        state.failedStreak = 0;
        syncMediaSession(track);
        renderMusicUI();
        renderFabUI();
      }).catch(err => {
        // Ignore AbortError when quickly switching tracks
        if (err && err.name === 'AbortError') return;
        state.isPlaying = false;
        syncMediaSession(track);
        renderMusicUI();
        renderFabUI();
        if (err && err.name === 'NotAllowedError') {
          notify('Chạm nút Phát một lần nữa để trình duyệt cho phép phát nhạc nhé.');
        }
      });
    } else {
      state.isPlaying = true;
      renderMusicUI();
      renderFabUI();
    }
  }

  function pauseMusic() {
    try { audio.pause(); } catch (_) { /* ignore */ }
    state.isPlaying = false;
    syncMediaSession(getCurrentTrack());
    renderMusicUI();
    renderFabUI();
  }

  function togglePlayMusic() {
    if (state.isPlaying) pauseMusic();
    else playCurrentTrack(true);
  }

  function stepTrack(direction, manual = false) {
    const list = getAllTracks();
    if (!list.length) return;
    if (manual) state.failedStreak = 0;
    let idx = list.findIndex(t => t.id === state.currentTrackId);
    if (idx < 0) idx = 0;
    let nextIdx = idx;
    if (state.shuffle && list.length > 1) {
      let tries = 0;
      do {
        nextIdx = Math.floor(Math.random() * list.length);
        tries += 1;
      } while (nextIdx === idx && tries < 6);
      if (nextIdx === idx) nextIdx = (idx + 1) % list.length;
    } else {
      nextIdx = (idx + direction + list.length) % list.length;
    }
    const nextTrack = list[nextIdx];
    state.currentTrackId = nextTrack.id;
    const shouldPlay = manual || state.isPlaying;
    if (shouldPlay) playCurrentTrack(manual);
    else {
      loadedTrackId = '';
      loadedTrackSrc = '';
      syncMediaSession(nextTrack);
      renderMusicUI();
    }
  }

  function selectTrack(trackId) {
    const list = getAllTracks();
    const target = list.find(t => t.id === trackId);
    if (!target) return;
    state.currentTrackId = target.id;
    state.failedStreak = 0;
    playCurrentTrack(true);
  }

  function handleLocalFiles(fileList) {
    const files = Array.from(fileList || []);
    if (!files.length) return;
    let added = 0;
    let firstAddedId = '';
    files.forEach((file, idx) => {
      const isAudio = (file.type && file.type.startsWith('audio/')) || AUDIO_EXT_RE.test(file.name || '');
      if (!isAudio) return;
      const objUrl = URL.createObjectURL(file);
      const cleanName = String(file.name || `Bài nhạc ${idx + 1}`).replace(/\.[^.]+$/, '').trim().slice(0, 120) || 'Bài nhạc từ máy';
      const track = {
        id: `local-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
        title: cleanName,
        artist: 'File từ máy',
        mood: 'local',
        src: objUrl,
        isLocal: true
      };
      state.localTracks.push(track);
      if (!firstAddedId) firstAddedId = track.id;
      added += 1;
    });

    if (!added) {
      notify('Vui lòng chọn file âm thanh (.mp3, .m4a, .wav, .ogg).');
      return;
    }
    notify(`Đã thêm ${added} bài vào danh sách nghe tạm.`, 2600);
    if (!state.isPlaying && firstAddedId) {
      state.currentTrackId = firstAddedId;
      renderMusicUI();
      playCurrentTrack(true);
    } else {
      if (!state.currentTrackId && firstAddedId) state.currentTrackId = firstAddedId;
      renderMusicUI();
    }
  }

  function removeLocalTrack(trackId) {
    const idx = state.localTracks.findIndex(t => t.id === trackId);
    if (idx < 0) return;
    const removed = state.localTracks[idx];
    const wasCurrent = state.currentTrackId === removed.id;
    const wasPlaying = state.isPlaying;
    state.localTracks.splice(idx, 1);

    if (wasCurrent) {
      try { audio.pause(); audio.removeAttribute('src'); audio.load(); } catch (_) { /* ignore */ }
      loadedTrackId = '';
      loadedTrackSrc = '';
      state.isPlaying = false;
      const remaining = getAllTracks();
      state.currentTrackId = remaining.length ? remaining[0].id : null;
      syncMediaSession(getCurrentTrack());
      if (wasPlaying && state.currentTrackId) playCurrentTrack(true);
    }

    try { URL.revokeObjectURL(removed.src); } catch (_) { /* ignore */ }
    renderMusicUI();
    renderFabUI();
  }

  function revokeAllLocalUrls() {
    state.localTracks.forEach(track => {
      try { URL.revokeObjectURL(track.src); } catch (_) { /* ignore */ }
    });
    state.localTracks = [];
  }

  function bindAudioEvents() {
    audio.addEventListener('timeupdate', () => {
      if (!state.isSeeking) renderMusicProgress();
    });
    audio.addEventListener('loadedmetadata', () => {
      renderMusicProgress();
    });
    audio.addEventListener('playing', () => {
      state.isPlaying = true;
      state.failedStreak = 0;
      syncMediaSession(getCurrentTrack());
      renderMusicUI();
      renderFabUI();
    });
    audio.addEventListener('pause', () => {
      if (!audio.ended) {
        state.isPlaying = false;
        syncMediaSession(getCurrentTrack());
        renderMusicUI();
        renderFabUI();
      }
    });
    audio.addEventListener('ended', () => {
      if (state.repeatMode === 'one') {
        audio.currentTime = 0;
        playCurrentTrack(false);
        return;
      }
      const list = getAllTracks();
      if (list.length <= 1) {
        audio.currentTime = 0;
        playCurrentTrack(false);
        return;
      }
      stepTrack(1, false);
    });
    audio.addEventListener('error', () => {
      if (!loadedTrackSrc) return;
      const track = getCurrentTrack();
      const title = track ? track.title : 'bài hát';
      state.isPlaying = false;
      state.failedStreak += 1;
      const list = getAllTracks();
      if (list.length > 1 && state.failedStreak < list.length && state.repeatMode !== 'one') {
        notify(`Không phát được "${title}" — đang chuyển sang bài kế tiếp.`, 3200);
        const curIdx = findTrackIndexById(state.currentTrackId);
        const nextTrack = list[(Math.max(0, curIdx) + 1) % list.length];
        state.currentTrackId = nextTrack.id;
        playCurrentTrack(false);
      } else {
        notify(`Không phát được "${title}". Kiểm tra lại đường dẫn file âm thanh nha.`, 3600);
        loadedTrackId = '';
        loadedTrackSrc = '';
        syncMediaSession(track);
        renderMusicUI();
        renderFabUI();
      }
    });
  }

  // ---------- YouTube Embed Player (Strict Regex + Lazy Mount + Background Survival) ----------
  function parseYouTubeInput(raw) {
    const trimmed = String(raw || '').trim();
    if (!trimmed) {
      return { ok: false, error: 'Bạn dán một link YouTube trước nhé (video, live, shorts hoặc playlist).' };
    }
    let candidate = trimmed;
    if (!/^https?:\/\//i.test(candidate)) {
      if (/^(?:www\.|m\.|music\.)?(?:youtube(?:-nocookie)?\.com|youtu\.be)\//i.test(candidate)) {
        candidate = `https://${candidate}`;
      } else {
        return { ok: false, error: 'Link chưa hợp lệ. Hãy dùng link youtube.com, youtu.be hoặc playlist YouTube nhé.' };
      }
    }
    let url;
    try {
      url = new URL(candidate);
    } catch (_) {
      return { ok: false, error: 'Không đọc được đường dẫn này. Kiểm tra lại link YouTube nha.' };
    }
    if (url.protocol !== 'https:' && url.protocol !== 'http:') {
      return { ok: false, error: 'Chỉ hỗ trợ link YouTube https:// hoặc http:// thôi nhé.' };
    }
    const host = url.hostname.toLowerCase();
    if (!YT_ALLOWED_HOSTS.has(host)) {
      return { ok: false, error: 'Chỉ hỗ trợ đường dẫn từ YouTube (youtube.com / youtu.be).' };
    }

    const segments = url.pathname.split('/').filter(Boolean);
    let rawVideo = '';
    const rawList = url.searchParams.get('list') || '';

    if (host === 'youtu.be') {
      rawVideo = segments[0] || '';
    } else if (url.pathname === '/watch') {
      rawVideo = url.searchParams.get('v') || '';
    } else if (segments[0] === 'live' || segments[0] === 'shorts') {
      rawVideo = segments[1] || '';
    } else if (segments[0] === 'embed' && segments[1] && segments[1] !== 'videoseries') {
      rawVideo = segments[1];
    }

    const videoId = YT_VIDEO_ID_RE.test(rawVideo.trim()) ? rawVideo.trim() : '';
    const listId = YT_LIST_ID_RE.test(rawList.trim()) ? rawList.trim() : '';

    if (!videoId && !listId) {
      return { ok: false, error: 'Không tìm thấy mã video hoặc playlist YouTube hợp lệ trong link này.' };
    }
    return {
      ok: true,
      videoId,
      listId,
      key: `${videoId}|${listId}`
    };
  }

  function buildSafeEmbedUrl(videoId, listId) {
    const cleanVid = typeof videoId === 'string' && YT_VIDEO_ID_RE.test(videoId.trim()) ? videoId.trim() : '';
    const cleanList = typeof listId === 'string' && YT_LIST_ID_RE.test(listId.trim()) ? listId.trim() : '';
    if (!cleanVid && !cleanList) return '';

    const base = cleanVid
      ? `https://www.youtube-nocookie.com/embed/${cleanVid}`
      : 'https://www.youtube-nocookie.com/embed/videoseries';
    const params = new URLSearchParams();
    if (cleanList) params.set('list', cleanList);
    params.set('autoplay', '1');
    params.set('rel', '0');
    params.set('modestbranding', '1');
    const finalUrl = `${base}?${params.toString()}`;
    return finalUrl.startsWith('https://www.youtube-nocookie.com/embed/') ? finalUrl : '';
  }

  function sanitizeYtPreset(raw, idx) {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
    const rawVid = typeof raw.videoId === 'string' ? raw.videoId.trim() : '';
    const rawList = typeof raw.listId === 'string' ? raw.listId.trim() : '';
    const videoId = YT_VIDEO_ID_RE.test(rawVid) ? rawVid : '';
    const listId = YT_LIST_ID_RE.test(rawList) ? rawList : '';
    if (!videoId && !listId) return null;
    const id = typeof raw.id === 'string' && raw.id.trim() ? raw.id.trim().slice(0, 80) : `yt-preset-${idx + 1}`;
    const title = typeof raw.title === 'string' && raw.title.trim() ? raw.title.trim().slice(0, 100) : 'Kênh học YouTube';
    const subtitle = typeof raw.subtitle === 'string' && raw.subtitle.trim() ? raw.subtitle.trim().slice(0, 140) : '';
    const mood = typeof raw.mood === 'string' ? raw.mood.trim().toLowerCase() : (listId && !videoId ? 'playlist' : 'lofi');
    return {
      id,
      title,
      subtitle,
      mood: YT_MOOD_LABELS[mood] ? mood : 'lofi',
      videoId,
      listId,
      key: `${videoId}|${listId}`
    };
  }

  function getYtSavedList() {
    if (!global.ExamStorage || typeof global.ExamStorage.getYtSaved !== 'function') return [];
    return global.ExamStorage.getYtSaved().map(item => ({
      ...item,
      key: `${item.videoId || ''}|${item.listId || ''}`
    }));
  }

  async function ensureYtPresetsLoaded() {
    if (state.ytPresetsLoaded || state.ytPresetsLoading) return;
    state.ytPresetsLoading = true;
    state.ytPresetsError = false;
    renderYouTubeUI();
    try {
      const res = await fetch(YT_PRESETS_URL, { cache: 'no-cache' });
      if (!res.ok) throw new Error('yt_presets_http');
      const data = await res.json();
      const seen = new Set();
      const parsed = [];
      if (Array.isArray(data)) {
        data.forEach((raw, idx) => {
          const clean = sanitizeYtPreset(raw, idx);
          if (!clean || seen.has(clean.id)) return;
          seen.add(clean.id);
          parsed.push(clean);
        });
      }
      state.ytPresets = parsed;
      state.ytPresetsLoaded = true;
      state.ytPresetsError = false;
    } catch (_) {
      state.ytPresets = [];
      state.ytPresetsLoaded = true;
      state.ytPresetsError = true;
    } finally {
      state.ytPresetsLoading = false;
      renderYouTubeUI();
    }
  }

  function setYtFormError(message) {
    const errEl = $('yt-form-error');
    if (!errEl) return;
    const text = String(message || '').trim();
    errEl.textContent = text;
    errEl.classList.toggle('hidden', !text);
  }

  function inferYtBadge(entry) {
    if (!entry) return 'YouTube';
    if (entry.mood && YT_MOOD_LABELS[entry.mood]) return YT_MOOD_LABELS[entry.mood];
    if (entry.listId && !entry.videoId) return 'Playlist';
    return 'YouTube';
  }

  function playYouTubeEntry(entry) {
    if (!entry) return false;
    const embedUrl = buildSafeEmbedUrl(entry.videoId, entry.listId);
    if (!embedUrl) {
      setYtFormError('Mã video hoặc playlist YouTube không hợp lệ.');
      return false;
    }
    if (!state.isOnline) {
      renderYouTubeUI();
      notify('Đang ngoại tuyến — bật Tiếng mưa/ồn nền hoặc chọn MP3 từ máy để nghe tiếp nhé.', 3600);
      return false;
    }
    setYtFormError('');

    // Prevent dual playback between local MP3 and YouTube
    if (state.isPlaying) {
      pauseMusic();
      notify('Đã tạm dừng file MP3 để phát nhạc YouTube nhé.', 2600);
    }

    const frameBox = $('yt-frame-box');
    if (!frameBox) return false;

    const iframe = document.createElement('iframe');
    iframe.className = 'yt-embed-iframe';
    iframe.src = embedUrl;
    iframe.title = entry.title || 'Trình phát nhạc học YouTube';
    iframe.referrerPolicy = 'strict-origin-when-cross-origin';
    iframe.allow = 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share';
    iframe.allowFullscreen = true;
    iframe.loading = 'eager';
    frameBox.replaceChildren(iframe);

    state.ytMounted = true;
    state.ytActive = {
      key: `${entry.videoId || ''}|${entry.listId || ''}`,
      title: entry.title || (entry.listId && !entry.videoId ? 'Playlist YouTube' : 'Video YouTube'),
      badge: inferYtBadge(entry),
      videoId: entry.videoId || '',
      listId: entry.listId || ''
    };

    syncPanelVisibility();
    renderYouTubeUI();
    renderFabUI();
    return true;
  }

  function stopYouTube(silent = false) {
    const frameBox = $('yt-frame-box');
    if (frameBox) frameBox.replaceChildren();
    const hadMounted = state.ytMounted;
    state.ytMounted = false;
    state.ytActive = null;
    syncPanelVisibility();
    renderYouTubeUI();
    renderFabUI();
    if (!silent && hadMounted) {
      notify('Đã dừng và gỡ trình phát YouTube.', 2200);
    }
  }

  function handleYtPlaySubmit(ev) {
    if (ev && typeof ev.preventDefault === 'function') ev.preventDefault();
    const urlInput = $('yt-url-input');
    const nameInput = $('yt-name-input');
    const parsed = parseYouTubeInput(urlInput ? urlInput.value : '');
    if (!parsed.ok) {
      setYtFormError(parsed.error);
      if (urlInput) {
        try { urlInput.focus(); } catch (_) { /* ignore */ }
      }
      return;
    }
    const customName = nameInput ? nameInput.value.trim().slice(0, 60) : '';
    const title = customName || (parsed.listId && !parsed.videoId ? 'Playlist YouTube' : 'Nhạc YouTube');
    const played = playYouTubeEntry({
      title,
      mood: parsed.listId && !parsed.videoId ? 'playlist' : 'saved',
      videoId: parsed.videoId,
      listId: parsed.listId
    });
    if (played) {
      notify(`Đang mở "${title}" trên YouTube.`, 2600);
    }
  }

  function handleYtSaveClick() {
    const urlInput = $('yt-url-input');
    const nameInput = $('yt-name-input');
    const parsed = parseYouTubeInput(urlInput ? urlInput.value : '');
    if (!parsed.ok) {
      setYtFormError(parsed.error);
      if (urlInput) {
        try { urlInput.focus(); } catch (_) { /* ignore */ }
      }
      return;
    }
    if (!global.ExamStorage || typeof global.ExamStorage.addYtSaved !== 'function') {
      notify('Không thể lưu link trên trình duyệt này.');
      return;
    }
    const customName = nameInput ? nameInput.value.trim().slice(0, 60) : '';
    const fallbackTitle = parsed.listId && !parsed.videoId ? 'Playlist YouTube' : 'Video YouTube';
    const title = customName || fallbackTitle;
    const res = global.ExamStorage.addYtSaved({
      id: `yt-${parsed.videoId || parsed.listId}-${Date.now()}`,
      title,
      subtitle: parsed.listId && parsed.videoId
        ? 'Video kèm playlist đã lưu'
        : (parsed.listId ? 'Playlist YouTube đã lưu' : 'Video / Live đã lưu'),
      mood: parsed.listId && !parsed.videoId ? 'playlist' : 'saved',
      videoId: parsed.videoId,
      listId: parsed.listId,
      addedAt: Date.now()
    });
    if (!res || !res.ok) {
      notify('Bộ nhớ đầy — xóa bớt link cũ rồi lưu lại nhé.');
      return;
    }
    setYtFormError('');
    if (res.duplicate) {
      notify('Link này đã có sẵn trong tủ nhạc của bạn rồi nha.', 2800);
    } else {
      if (urlInput) urlInput.value = '';
      if (nameInput) nameInput.value = '';
      notify(`Đã lưu "${title}" vào tủ nhạc cá nhân.`, 2600);
    }
    renderYouTubeUI();
  }

  function handleRemoveYtSaved(id, title) {
    if (!global.ExamStorage || typeof global.ExamStorage.removeYtSaved !== 'function') return;
    global.ExamStorage.removeYtSaved(id);
    renderYouTubeUI();
    notify(`Đã xóa "${title || 'mục đã lưu'}" khỏi tủ nhạc.`, 2200);
  }

  // ---------- Rendering ----------
  function renderFabUI() {
    const fab = $('focus-dock-toggle');
    const dot = $('focus-fab-dot');
    const timerSpan = $('focus-fab-timer');
    const musicSpan = $('focus-fab-music');
    if (!fab) return;
    const active = isDockActive();
    const showMini = state.running || (state.hasStarted && state.remainingMs < getPhaseDurationMs(state.phase));
    const showMusicChip = !showMini && (state.ytMounted || state.isPlaying);
    fab.classList.toggle('is-active', active);
    fab.classList.toggle('has-timer', showMini || showMusicChip);
    if (dot) dot.classList.toggle('is-on', active);
    if (timerSpan) {
      timerSpan.textContent = showMini ? formatMMSS(state.remainingMs) : '';
      timerSpan.classList.toggle('hidden', !showMini);
    }
    if (musicSpan) {
      musicSpan.textContent = state.ytMounted ? '♪ YT' : '♪ MP3';
      musicSpan.classList.toggle('hidden', !showMusicChip);
    }
    const statusParts = [];
    if (state.running) statusParts.push(`Pomodoro ${formatMMSS(state.remainingMs)}`);
    if (isAnyAmbientPlaying()) statusParts.push('âm nền đang bật');
    if (state.ytMounted) statusParts.push(`YouTube đang chạy${state.ytActive ? ': ' + state.ytActive.title : ''}`);
    else if (state.isPlaying) statusParts.push('nhạc MP3 đang phát');
    const label = state.open
      ? 'Đóng Góc tập trung'
      : statusParts.length
        ? `Mở Góc tập trung (${statusParts.join(', ')})`
        : 'Mở Góc tập trung';
    fab.setAttribute('aria-label', label);
    fab.setAttribute('aria-expanded', state.open ? 'true' : 'false');
  }

  function renderPomodoroUI() {
    const clock = $('pomo-clock');
    const phaseLabel = $('pomo-phase-label');
    const ring = $('pomo-ring-fill');
    const toggleBtn = $('pomo-toggle');
    const sessionCount = $('pomo-session-count');
    const autoChk = $('pomo-auto-switch');
    const chimeBtn = $('pomo-chime-toggle');
    const skipBtn = $('pomo-skip');

    const totalMs = Math.max(1, getPhaseDurationMs(state.phase));
    const ratio = Math.max(0, Math.min(1, state.remainingMs / totalMs));

    if (clock) clock.textContent = formatMMSS(state.remainingMs);
    if (phaseLabel) {
      phaseLabel.textContent = state.phase === 'work' ? 'Tập trung' : 'Nghỉ ngắn';
      phaseLabel.classList.toggle('is-break', state.phase === 'break');
    }
    if (ring) {
      ring.style.strokeDasharray = `${RING_CIRCUMFERENCE.toFixed(2)}`;
      ring.style.strokeDashoffset = `${(RING_CIRCUMFERENCE * (1 - ratio)).toFixed(2)}`;
      ring.classList.toggle('is-break', state.phase === 'break');
    }
    if (toggleBtn) {
      toggleBtn.textContent = state.running ? 'Tạm dừng' : (state.hasStarted ? 'Tiếp tục' : 'Bắt đầu');
    }
    if (skipBtn) {
      skipBtn.setAttribute('aria-label', state.phase === 'work' ? 'Bỏ qua sang giờ nghỉ' : 'Bỏ qua sang phiên học');
    }
    if (sessionCount) {
      const done = getTodaySessions();
      sessionCount.textContent = `${done} phiên hôm nay`;
    }
    if (autoChk) autoChk.checked = state.autoSwitch;
    if (chimeBtn) {
      chimeBtn.setAttribute('aria-pressed', state.chimeEnabled ? 'true' : 'false');
      chimeBtn.classList.toggle('is-on', state.chimeEnabled);
      chimeBtn.textContent = state.chimeEnabled ? 'Chuông báo: Bật' : 'Chuông báo: Tắt';
    }
    document.querySelectorAll('[data-pomo-preset]').forEach(btn => {
      const active = btn.dataset.pomoPreset === state.preset;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-pressed', active ? 'true' : 'false');
    });
  }

  function renderAmbientUI() {
    ['rain', 'white', 'brown'].forEach(key => {
      const vol = state.ambientVol[key];
      const slider = $(`ambient-${key}-slider`);
      const valueEl = $(`ambient-${key}-val`);
      const toggleBtn = $(`ambient-${key}-toggle`);
      if (slider && document.activeElement !== slider) slider.value = String(vol);
      if (slider) slider.style.setProperty('--range-pct', `${vol}%`);
      if (valueEl) valueEl.textContent = `${vol}%`;
      if (toggleBtn) {
        toggleBtn.classList.toggle('is-on', vol > 0);
        toggleBtn.setAttribute('aria-pressed', vol > 0 ? 'true' : 'false');
      }
    });
    const muteAllBtn = $('ambient-mute-all');
    if (muteAllBtn) muteAllBtn.disabled = !isAnyAmbientPlaying();
  }

  function renderMusicProgress() {
    const seek = $('focus-music-seek');
    const timeEl = $('focus-music-time');
    const dur = Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration : 0;
    const cur = Number.isFinite(audio.currentTime) && audio.currentTime > 0 ? audio.currentTime : 0;
    if (seek) {
      const pct = dur > 0 ? Math.min(100, Math.max(0, (cur / dur) * 100)) : 0;
      if (!state.isSeeking) seek.value = String(Math.round(pct * 10));
      seek.style.setProperty('--range-pct', `${pct}%`);
      seek.disabled = dur <= 0;
    }
    if (timeEl) {
      timeEl.textContent = `${formatSec(cur)} / ${formatSec(dur)}`;
    }
  }

  function buildYtRow(entry, isSaved) {
    const row = document.createElement('div');
    const isCurrent = Boolean(state.ytMounted && state.ytActive && state.ytActive.key === entry.key);
    row.className = 'yt-preset-row' + (isCurrent ? ' is-current' : '');
    row.setAttribute('role', 'listitem');

    const pickBtn = document.createElement('button');
    pickBtn.type = 'button';
    pickBtn.className = 'yt-preset-pick';
    pickBtn.setAttribute('aria-pressed', isCurrent ? 'true' : 'false');
    pickBtn.setAttribute('aria-label', isCurrent ? `Đang phát ${entry.title}` : `Phát ${entry.title} trên YouTube`);
    pickBtn.addEventListener('click', () => {
      if (isCurrent) {
        notify('Kênh này đang phát — bấm "Dừng & Gỡ player" để tắt nhé.', 2400);
        return;
      }
      playYouTubeEntry(entry);
    });

    const meta = document.createElement('div');
    meta.className = 'yt-preset-meta';
    const titleRow = document.createElement('div');
    titleRow.className = 'yt-preset-title-row';
    const name = document.createElement('strong');
    name.textContent = entry.title;
    const badge = document.createElement('span');
    badge.className = 'yt-kind-badge' + (entry.mood === 'live' ? ' is-live' : (isCurrent ? ' is-playing' : ''));
    badge.textContent = isCurrent ? 'Đang phát' : inferYtBadge(entry);
    titleRow.append(name, badge);
    meta.append(titleRow);
    if (entry.subtitle) {
      const sub = document.createElement('small');
      sub.textContent = entry.subtitle;
      meta.append(sub);
    }

    const icon = document.createElement('span');
    icon.className = 'yt-preset-icon';
    icon.setAttribute('aria-hidden', 'true');
    icon.textContent = isCurrent ? '♪' : '▸';
    pickBtn.append(icon, meta);
    row.append(pickBtn);

    if (isSaved) {
      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'icon-button yt-saved-del';
      delBtn.textContent = '×';
      delBtn.setAttribute('aria-label', `Xóa ${entry.title} khỏi tủ nhạc đã lưu`);
      delBtn.title = 'Xóa khỏi tủ nhạc đã lưu';
      delBtn.addEventListener('click', () => handleRemoveYtSaved(entry.id, entry.title));
      row.append(delBtn);
    }

    return row;
  }

  function renderYouTubeUI() {
    const offlineBanner = $('yt-offline-banner');
    const playerWrap = $('yt-player-wrap');
    const nowTitle = $('yt-now-title');
    const nowBadge = $('yt-now-badge');
    const savedSection = $('yt-saved-section');
    const savedCount = $('yt-saved-count');
    const savedListEl = $('yt-saved-list');
    const loadingEl = $('yt-presets-loading');
    const errorEl = $('yt-presets-error');
    const presetsEl = $('yt-presets-list');
    const playUrlBtn = $('yt-play-url');

    if (offlineBanner) offlineBanner.classList.toggle('hidden', state.isOnline);
    if (playUrlBtn) playUrlBtn.disabled = !state.isOnline;

    if (playerWrap) playerWrap.classList.toggle('hidden', !state.ytMounted);
    if (nowTitle) nowTitle.textContent = state.ytActive ? state.ytActive.title : 'Đang phát';
    if (nowBadge) {
      const txt = state.ytActive ? state.ytActive.badge : 'YouTube';
      nowBadge.textContent = txt;
      nowBadge.classList.toggle('is-live', txt === 'Live');
    }

    const saved = getYtSavedList();
    if (savedSection) savedSection.classList.toggle('hidden', saved.length === 0);
    if (savedCount) savedCount.textContent = `${saved.length}/${YT_MAX_SAVED}`;
    if (savedListEl) {
      savedListEl.replaceChildren(...saved.map(item => buildYtRow(item, true)));
    }

    if (loadingEl) loadingEl.classList.toggle('hidden', !state.ytPresetsLoading);
    if (errorEl) {
      errorEl.classList.toggle('hidden', !state.ytPresetsError || state.ytPresets.length > 0);
    }
    if (presetsEl) {
      presetsEl.replaceChildren(...state.ytPresets.map(item => buildYtRow(item, false)));
    }
  }

  function renderMusicUI() {
    const tracks = getAllTracks();
    const current = getCurrentTrack();
    const titleEl = $('focus-track-title');
    const artistEl = $('focus-track-artist');
    const playBtn = $('focus-play-toggle');
    const prevBtn = $('focus-prev');
    const nextBtn = $('focus-next');
    const repeatBtn = $('focus-repeat-btn');
    const shuffleBtn = $('focus-shuffle-btn');
    const volSlider = $('focus-music-vol');
    const volVal = $('focus-music-vol-val');
    const listEl = $('focus-playlist');
    const emptyEl = $('focus-playlist-empty');
    const loadingEl = $('focus-playlist-loading');

    document.querySelectorAll('[data-music-source]').forEach(btn => {
      const active = btn.dataset.musicSource === state.musicSource;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-selected', active ? 'true' : 'false');
    });

    if (titleEl) titleEl.textContent = current ? current.title : 'Chưa chọn bài nhạc';
    if (artistEl) artistEl.textContent = current ? current.artist : 'Bấm "+ Chọn MP3 từ máy" để nghe ngay';
    if (playBtn) {
      playBtn.setAttribute('aria-label', state.isPlaying ? 'Tạm dừng nhạc' : 'Phát nhạc');
      playBtn.classList.toggle('is-playing', state.isPlaying);
      playBtn.setAttribute('aria-pressed', state.isPlaying ? 'true' : 'false');
    }
    if (prevBtn) prevBtn.disabled = tracks.length === 0;
    if (nextBtn) nextBtn.disabled = tracks.length === 0;
    if (repeatBtn) {
      const isOne = state.repeatMode === 'one';
      repeatBtn.classList.toggle('active', isOne);
      repeatBtn.setAttribute('aria-pressed', isOne ? 'true' : 'false');
      repeatBtn.textContent = isOne ? 'Lặp: 1 bài' : 'Lặp: Tất cả';
    }
    if (shuffleBtn) {
      shuffleBtn.classList.toggle('active', state.shuffle);
      shuffleBtn.setAttribute('aria-pressed', state.shuffle ? 'true' : 'false');
    }
    if (volSlider) {
      volSlider.value = String(state.musicVolume);
      volSlider.style.setProperty('--range-pct', `${state.musicVolume}%`);
    }
    if (volVal) volVal.textContent = `${state.musicVolume}%`;

    renderMusicProgress();

    if (loadingEl) loadingEl.classList.toggle('hidden', !state.playlistLoading);
    if (emptyEl) {
      emptyEl.classList.toggle('hidden', state.playlistLoading || tracks.length > 0);
    }
    if (listEl) {
      if (!tracks.length) {
        listEl.replaceChildren();
      } else {
        listEl.replaceChildren(...tracks.map(track => {
          const row = document.createElement('div');
          const isCurrent = Boolean(current && current.id === track.id);
          row.className = 'focus-track-row' + (isCurrent ? ' is-current' : '');

          const pickBtn = document.createElement('button');
          pickBtn.type = 'button';
          pickBtn.className = 'focus-track-pick';
          pickBtn.setAttribute('aria-label', `Phát ${track.title}`);
          pickBtn.addEventListener('click', () => {
            if (isCurrent && state.isPlaying) pauseMusic();
            else selectTrack(track.id);
          });

          const meta = document.createElement('div');
          meta.className = 'focus-track-meta';
          const name = document.createElement('strong');
          name.textContent = track.title;
          const sub = document.createElement('small');
          const moodLabel = MOOD_LABELS[track.mood] || track.mood;
          sub.textContent = `${track.artist} · ${moodLabel}`;
          meta.append(name, sub);

          const badge = document.createElement('span');
          badge.className = 'focus-track-status';
          badge.setAttribute('aria-hidden', 'true');
          badge.textContent = isCurrent && state.isPlaying ? '♪' : '▸';
          pickBtn.append(badge, meta);

          row.append(pickBtn);

          if (track.isLocal) {
            const delBtn = document.createElement('button');
            delBtn.type = 'button';
            delBtn.className = 'icon-button focus-track-del';
            delBtn.textContent = '×';
            delBtn.setAttribute('aria-label', `Xóa ${track.title} khỏi danh sách tạm`);
            delBtn.title = 'Xóa khỏi danh sách tạm';
            delBtn.addEventListener('click', () => removeLocalTrack(track.id));
            row.append(delBtn);
          }

          return row;
        }));
      }
    }

    renderYouTubeUI();
  }

  function syncPanelVisibility() {
    const pomoPanel = $('focus-panel-pomodoro');
    const ambientPanel = $('focus-panel-ambient');
    const musicPanel = $('focus-panel-music');
    const ytPanel = $('music-source-youtube');
    const localPanel = $('music-source-local');

    if (pomoPanel) pomoPanel.classList.toggle('hidden', state.activeTab !== 'pomodoro');
    if (ambientPanel) ambientPanel.classList.toggle('hidden', state.activeTab !== 'ambient');

    const musicVisible = state.activeTab === 'music';
    if (musicPanel) {
      if (musicVisible) {
        musicPanel.classList.remove('hidden', 'is-yt-bg');
        musicPanel.inert = false;
        musicPanel.setAttribute('aria-hidden', 'false');
      } else if (state.ytMounted) {
        // Keep YouTube iframe in render tree (no display:none) so audio keeps playing in background
        musicPanel.classList.remove('hidden');
        musicPanel.classList.add('is-yt-bg');
        musicPanel.inert = true;
        musicPanel.setAttribute('aria-hidden', 'true');
      } else {
        musicPanel.classList.remove('is-yt-bg');
        musicPanel.classList.add('hidden');
        musicPanel.inert = false;
        musicPanel.setAttribute('aria-hidden', 'true');
      }
    }

    const ytVisible = state.musicSource === 'youtube';
    if (ytPanel) {
      if (ytVisible) {
        ytPanel.classList.remove('hidden', 'is-yt-bg');
        ytPanel.inert = false;
        ytPanel.setAttribute('aria-hidden', 'false');
      } else if (state.ytMounted) {
        ytPanel.classList.remove('hidden');
        ytPanel.classList.add('is-yt-bg');
        ytPanel.inert = true;
        ytPanel.setAttribute('aria-hidden', 'true');
      } else {
        ytPanel.classList.remove('is-yt-bg');
        ytPanel.classList.add('hidden');
        ytPanel.inert = false;
        ytPanel.setAttribute('aria-hidden', 'true');
      }
    }
    if (localPanel) {
      localPanel.classList.toggle('hidden', ytVisible);
    }
  }

  function switchMusicSource(source) {
    state.musicSource = source === 'local' ? 'local' : 'youtube';
    document.querySelectorAll('[data-music-source]').forEach(btn => {
      const active = btn.dataset.musicSource === state.musicSource;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-selected', active ? 'true' : 'false');
    });
    syncPanelVisibility();
    if (state.musicSource === 'youtube') ensureYtPresetsLoaded();
    else ensurePlaylistLoaded();
  }

  function switchTab(tabId) {
    if (!['pomodoro', 'ambient', 'music'].includes(tabId)) tabId = 'pomodoro';
    state.activeTab = tabId;
    document.querySelectorAll('[data-focus-tab]').forEach(btn => {
      const active = btn.dataset.focusTab === tabId;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-selected', active ? 'true' : 'false');
    });
    syncPanelVisibility();
    if (tabId === 'music') {
      if (state.musicSource === 'youtube') ensureYtPresetsLoaded();
      else ensurePlaylistLoaded();
    }
  }

  function open(triggerEl) {
    const drawer = $('focus-drawer');
    if (!drawer) return;
    if (typeof deps.onBeforeOpen === 'function') deps.onBeforeOpen();
    if (triggerEl && triggerEl.nodeType === 1) state.lastTrigger = triggerEl;
    else if (!state.lastTrigger) state.lastTrigger = $('focus-dock-toggle');
    state.open = true;
    drawer.inert = false;
    drawer.classList.remove('is-closed');
    drawer.setAttribute('aria-hidden', 'false');
    renderPomodoroUI();
    renderAmbientUI();
    renderMusicUI();
    renderFabUI();
    switchTab(state.activeTab);
  }

  function close(restoreFocus = true) {
    const drawer = $('focus-drawer');
    if (!drawer || !state.open) return;
    const focusInside = drawer.contains(document.activeElement);
    if (focusInside) {
      if (restoreFocus && state.lastTrigger && state.lastTrigger.isConnected) {
        try { state.lastTrigger.focus(); } catch (_) { /* ignore */ }
      } else {
        try { document.activeElement.blur(); } catch (_) { /* ignore */ }
      }
    }
    state.open = false;
    // Never use display:none here so an active YouTube iframe keeps playing smoothly in background
    drawer.classList.add('is-closed');
    drawer.setAttribute('aria-hidden', 'true');
    drawer.inert = true;
    renderFabUI();
    if (!focusInside && restoreFocus && state.lastTrigger && state.lastTrigger.isConnected) {
      try { state.lastTrigger.focus(); } catch (_) { /* ignore */ }
    }
  }

  function toggle(triggerEl) {
    if (state.open) close(true);
    else open(triggerEl);
  }

  function onDataCleared() {
    loadFocusPrefs();
    renderPomodoroUI();
    renderYouTubeUI();
    renderFabUI();
  }

  function bindUI() {
    const fab = $('focus-dock-toggle');
    if (fab) fab.addEventListener('click', ev => toggle(ev.currentTarget));
    const closeBtn = $('close-focus-drawer');
    if (closeBtn) closeBtn.addEventListener('click', () => close(true));

    document.querySelectorAll('[data-focus-tab]').forEach(btn => {
      btn.addEventListener('click', () => switchTab(btn.dataset.focusTab));
    });
    document.querySelectorAll('[data-music-source]').forEach(btn => {
      btn.addEventListener('click', () => switchMusicSource(btn.dataset.musicSource));
    });

    // Pomodoro bindings
    document.querySelectorAll('[data-pomo-preset]').forEach(btn => {
      btn.addEventListener('click', () => selectPreset(btn.dataset.pomoPreset));
    });
    const pomoToggle = $('pomo-toggle');
    if (pomoToggle) pomoToggle.addEventListener('click', togglePomodoro);
    const pomoReset = $('pomo-reset');
    if (pomoReset) pomoReset.addEventListener('click', resetPomodoro);
    const pomoSkip = $('pomo-skip');
    if (pomoSkip) pomoSkip.addEventListener('click', skipPomodoroPhase);
    const pomoAuto = $('pomo-auto-switch');
    if (pomoAuto) {
      pomoAuto.addEventListener('change', () => {
        state.autoSwitch = Boolean(pomoAuto.checked);
        persistFocusPrefs();
      });
    }
    const pomoChime = $('pomo-chime-toggle');
    if (pomoChime) {
      pomoChime.addEventListener('click', () => {
        state.chimeEnabled = !state.chimeEnabled;
        if (state.chimeEnabled) ensureFocusContext();
        renderPomodoroUI();
      });
    }

    // Ambient bindings
    ['rain', 'white', 'brown'].forEach(key => {
      const slider = $(`ambient-${key}-slider`);
      const toggleBtn = $(`ambient-${key}-toggle`);
      if (slider) {
        slider.addEventListener('input', () => {
          slider.style.setProperty('--range-pct', `${slider.value}%`);
          setAmbientVolume(key, slider.value);
        });
      }
      if (toggleBtn) {
        toggleBtn.addEventListener('click', () => toggleAmbientChannel(key));
      }
    });
    const muteAll = $('ambient-mute-all');
    if (muteAll) muteAll.addEventListener('click', muteAllAmbient);

    // YouTube bindings
    const ytForm = $('yt-url-form');
    if (ytForm) ytForm.addEventListener('submit', handleYtPlaySubmit);
    const ytSaveBtn = $('yt-save-url');
    if (ytSaveBtn) ytSaveBtn.addEventListener('click', handleYtSaveClick);
    const ytStopBtn = $('yt-stop-btn');
    if (ytStopBtn) ytStopBtn.addEventListener('click', () => stopYouTube(false));
    const ytUrlInput = $('yt-url-input');
    if (ytUrlInput) ytUrlInput.addEventListener('input', () => setYtFormError(''));
    const offlineToAmbient = $('yt-offline-to-ambient');
    if (offlineToAmbient) offlineToAmbient.addEventListener('click', () => switchTab('ambient'));
    const offlineToLocal = $('yt-offline-to-local');
    if (offlineToLocal) offlineToLocal.addEventListener('click', () => switchMusicSource('local'));

    // Local MP3 bindings
    const playBtn = $('focus-play-toggle');
    if (playBtn) playBtn.addEventListener('click', togglePlayMusic);
    const prevBtn = $('focus-prev');
    if (prevBtn) prevBtn.addEventListener('click', () => stepTrack(-1, true));
    const nextBtn = $('focus-next');
    if (nextBtn) nextBtn.addEventListener('click', () => stepTrack(1, true));
    const repeatBtn = $('focus-repeat-btn');
    if (repeatBtn) {
      repeatBtn.addEventListener('click', () => {
        state.repeatMode = state.repeatMode === 'all' ? 'one' : 'all';
        renderMusicUI();
      });
    }
    const shuffleBtn = $('focus-shuffle-btn');
    if (shuffleBtn) {
      shuffleBtn.addEventListener('click', () => {
        state.shuffle = !state.shuffle;
        renderMusicUI();
      });
    }
    const volSlider = $('focus-music-vol');
    if (volSlider) {
      volSlider.addEventListener('input', () => {
        state.musicVolume = Math.min(100, Math.max(0, Math.round(Number(volSlider.value) || 0)));
        audio.volume = state.musicVolume / 100;
        volSlider.style.setProperty('--range-pct', `${state.musicVolume}%`);
        const valEl = $('focus-music-vol-val');
        if (valEl) valEl.textContent = `${state.musicVolume}%`;
      });
    }
    const seek = $('focus-music-seek');
    if (seek) {
      seek.addEventListener('pointerdown', () => { state.isSeeking = true; });
      seek.addEventListener('pointerup', () => { state.isSeeking = false; });
      seek.addEventListener('pointercancel', () => { state.isSeeking = false; });
      seek.addEventListener('input', () => {
        const dur = Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration : 0;
        const pct = Math.min(100, Math.max(0, Number(seek.value) / 10));
        seek.style.setProperty('--range-pct', `${pct}%`);
        const timeEl = $('focus-music-time');
        if (timeEl && dur > 0) {
          timeEl.textContent = `${formatSec((pct / 100) * dur)} / ${formatSec(dur)}`;
        }
      });
      seek.addEventListener('change', () => {
        state.isSeeking = false;
        const dur = Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration : 0;
        if (dur > 0) {
          audio.currentTime = (Math.min(1000, Math.max(0, Number(seek.value))) / 1000) * dur;
        }
        renderMusicProgress();
      });
    }
    const mp3Input = $('focus-mp3-input');
    if (mp3Input) {
      mp3Input.addEventListener('change', () => {
        handleLocalFiles(mp3Input.files);
        mp3Input.value = '';
      });
    }

    global.addEventListener('online', () => {
      state.isOnline = true;
      renderYouTubeUI();
      renderFabUI();
    });
    global.addEventListener('offline', () => {
      state.isOnline = false;
      renderYouTubeUI();
      renderFabUI();
    });
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden && state.running) tickPomodoro();
    });
    global.addEventListener('beforeunload', revokeAllLocalUrls);
  }

  function init(options = {}) {
    if (state.initialized) return;
    state.initialized = true;
    deps = { ...deps, ...options };
    state.baseTitle = document.title || state.baseTitle;
    state.isOnline = typeof navigator !== 'undefined' ? navigator.onLine !== false : true;
    loadFocusPrefs();
    bindAudioEvents();
    initMediaSessionHandlers();
    bindUI();
    syncPanelVisibility();
    renderPomodoroUI();
    renderAmbientUI();
    renderMusicUI();
    renderFabUI();
  }

  global.ExamFocus = {
    init,
    open,
    close,
    toggle,
    stopYouTube,
    isOpen: () => state.open,
    isActive: isDockActive,
    onDataCleared,
    getState: () => ({
      open: state.open,
      activeTab: state.activeTab,
      musicSource: state.musicSource,
      isOnline: state.isOnline,
      preset: state.preset,
      autoSwitch: state.autoSwitch,
      phase: state.phase,
      running: state.running,
      remainingMs: state.remainingMs,
      todaySessions: getTodaySessions(),
      ambientVol: { ...state.ambientVol },
      ytPresetsLoaded: state.ytPresetsLoaded,
      ytPresetCount: state.ytPresets.length,
      ytSavedCount: getYtSavedList().length,
      ytMounted: state.ytMounted,
      ytActive: state.ytActive ? { ...state.ytActive } : null,
      playlistLoaded: state.playlistLoaded,
      trackCount: getAllTracks().length,
      localTrackCount: state.localTracks.length,
      isPlaying: state.isPlaying,
      musicVolume: state.musicVolume,
      audioContextCreated: Boolean(focusCtx)
    })
  };
})(window);
