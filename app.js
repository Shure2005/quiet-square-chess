(() => {
const $ = id => document.getElementById(id);
if (!window.Chess) {
  if ($('engineStatus')) $('engineStatus').textContent = 'OFFLINE';
  if ($('engineDesc')) $('engineDesc').textContent = 'Could not load chess rules library';
  if ($('board')) $('board').innerHTML = '<div style="padding:30px;color:var(--text)">Chess rules library could not load. Check your internet connection and refresh.</div>';
  return;
}

// ---------- State ----------
let game = new Chess();
let human = 'w';
let orientation = 'w';
let selected = null;
let legal = [];
let lastMove = null;
let tool = 'move';
let marksByPly = {}; // key: ply number (int) -> array of marks
let currentPlyView = 0;
let drag = null;
let history = [];
let gameStarted = false;
let thinking = false;
let clocks = { w: 600, b: 600 };
let increment = 0;
let clockMode = '600';
let timer = null;
let lastTick = Date.now();
let clockArmed = false;
let clockPaused = false;
let endReason = '';
let viewPly = 0;
let reviewMode = false;
let stockfish = null;
let analysisEngine = null;
let engineReady = false;
let analysisReady = false;
let searching = false;
let analysisSide = 'w';
let latestEval = 0;
let latestDepth = 0;
let gameResult = '*';
let premove = null;
let markColor = '#ff786d';
let suppressClick = false;
let soundEnabled = true;
let soundVolume = 100;
let audioContext = null;
let boardLight = '#e8e8d8';
let boardDark = '#7d9875';
let analyzeDepth = 10;
let showCoords = true;
let hintPending = false;
let hintResolver = null;
let batchAnalyzing = false;
let evalResolver = null;
let perMoveAnalysis = {}; // plyIndex -> { cpl, tag, badgeClass }
let activeTab = 'moves';
let lastTelemetry = { depth: 0, nodes: 0, nps: 0, pv: '' };
let pendingBatchToken = 0;
let evalMode = 'cp'; // 'cp' | 'win'
let latestMate = false;
let evalByPly = {}; // ply -> white-centric centipawns (mate = +/-100000)
let focusedSq = null;
let railCollapsed = false;

const pieceFallback = { wk:'♔', wq:'♕', wr:'♖', wb:'♗', wn:'♘', wp:'♙', bk:'♚', bq:'♛', br:'♜', bb:'♝', bn:'♞', bp:'♟' };
const pieceFiles = { k:'king', q:'queen', r:'rook', b:'bishop', n:'knight', p:'pawn' };
const SETTINGS_KEY = 'quietSquareSettings_v2';
const SESSION_KEY = 'quietSquareSession_v2';
const SAVED_GAMES_KEY = 'quietSquareSavedGames_v2';

const OPENING_BOOK = {
  "e4 e5":"Open Game","e4 e5 Nf3 Nc6":"Open Game, King's Knight","e4 e5 Nf3 Nc6 Bb5":"Ruy Lopez",
  "e4 e5 Nf3 Nc6 Bb5 a6":"Ruy Lopez, Morphy Defense","e4 e5 Nf3 Nc6 Bb5 a6 Ba4":"Ruy Lopez, Morphy Defense",
  "e4 e5 Nf3 Nc6 Bb5 Nf6":"Ruy Lopez, Berlin Defense","e4 e5 Nf3 Nc6 Bb5 a6 Bxc6":"Ruy Lopez, Exchange",
  "e4 e5 Nf3 Nc6 Bc4":"Italian Game","e4 e5 Nf3 Nc6 Bc4 Bc5":"Italian Game, Giuoco Piano",
  "e4 e5 Nf3 Nc6 Bc4 Nf6":"Italian Game, Two Knights Defense","e4 e5 Nf3 Nc6 d4":"Scotch Game",
  "e4 e5 Nf3 Nf6":"Petrov's Defense","e4 e5 Nf3 d6":"Philidor Defense","e4 e5 Nc3":"Vienna Game",
  "e4 e5 Bc4":"Bishop's Opening","e4 e5 f4":"King's Gambit",
  "e4 c5":"Sicilian Defense","e4 c5 Nf3":"Sicilian Defense","e4 c5 Nf3 d6":"Sicilian, Najdorf variation",
  "e4 c5 Nf3 Nc6":"Sicilian, Old Sicilian","e4 c5 Nf3 e6":"Sicilian, Kan variation",
  "e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6":"Sicilian, Najdorf","e4 c5 c3":"Sicilian, Alapin",
  "e4 c5 Nc3":"Sicilian, Closed","e4 c5 Nf3 d6 Bb5+":"Sicilian, Moscow",
  "e4 e6":"French Defense","e4 e6 d4 d5":"French Defense","e4 e6 d4 d5 Nc3":"French, Classical",
  "e4 e6 d4 d5 e5":"French, Advance","e4 e6 d4 d5 Nd2":"French, Tarrasch",
  "e4 c6":"Caro-Kann Defense","e4 c6 d4 d5":"Caro-Kann Defense","e4 c6 d4 d5 Nc3 dxe4 Nxe4":"Caro-Kann, Classical",
  "e4 c6 d4 d5 e5":"Caro-Kann, Advance","e4 c6 d4 d5 Nc3":"Caro-Kann, Main Line",
  "e4 d5":"Scandinavian Defense","e4 Nf6":"Alekhine's Defense","e4 d6":"Pirc Defense","e4 g6":"Modern Defense",
  "d4 d5":"Closed Game","d4 d5 c4":"Queen's Gambit","d4 d5 c4 e6":"Queen's Gambit Declined",
  "d4 d5 c4 dxc4":"Queen's Gambit Accepted","d4 d5 c4 c6":"Slav Defense","d4 d5 c4 e5":"Queen's Gambit, Albin Countergambit",
  "d4 Nf6":"Indian Game","d4 Nf6 c4":"Indian Game","d4 Nf6 c4 g6":"King's Indian Defense",
  "d4 Nf6 c4 e6":"Nimzo-Indian / Queen's Indian","d4 Nf6 c4 e6 Nc3 Bb4":"Nimzo-Indian Defense",
  "d4 Nf6 c4 e6 Nf3 b6":"Queen's Indian Defense","d4 Nf6 c4 e6 g3":"Catalan",
  "d4 Nf6 c4 g6 Nc3 d5":"Grünfeld Defense","d4 f5":"Dutch Defense","d4 c5":"Old Benoni",
  "Nf3 d5":"Réti Opening","Nf3 Nf6":"Réti Opening","c4":"English Opening","c4 e5":"English, Reversed Sicilian",
  "c4 Nf6":"English, Anglo-Indian","c4 c5":"English, Symmetrical","b3":"Nimzo-Larsen Attack",
  "f4":"Bird's Opening","g3":"Benko Opening"
};

// ---------- Helpers ----------
const sqName = (r, c) => String.fromCharCode(97 + c) + (8 - r);
function parseSq(s) { return { r: 8 - Number(s[1]), c: s.charCodeAt(0) - 97 }; }
function boardCoords(r, c) {
  if (orientation === 'b') { r = 7 - r; c = 7 - c; }
  return { x: c * 100 + 50, y: r * 100 + 50 };
}
function liveMoves() { return game.history({ verbose: true }); }
function displayGame() {
  if (!reviewMode) return game;
  const g = new Chess(), moves = liveMoves();
  for (let i = 0; i < Math.min(viewPly, moves.length); i++) g.move(moves[i]);
  return g;
}
function currentMarks() { return marksByPly[viewPly] || []; }
function setCurrentMarks(arr) {
  if (!arr || !arr.length) delete marksByPly[viewPly];
  else marksByPly[viewPly] = arr;
  renderMarks();
}
function announce(text) {
  const el = $('ariaLive');
  if (!el) return;
  el.textContent = '';
  setTimeout(() => { el.textContent = text; }, 40);
}
function flashHint(text) {
  const el = $('boardHint');
  if (!el) return;
  el.textContent = text;
  clearTimeout(flashHint._t);
  flashHint._t = setTimeout(() => renderInfo(), 2600);
}
function formatEval(score, mate) {
  if (mate) return (score > 0 ? '+M' : '−M') + Math.max(1, Math.abs(Math.round(score / 100000)));
  return (score > 0 ? '+' : '') + (score / 100).toFixed(2);
}
function winProbFromCp(score) {
  if (score >= 100000) return 100;
  if (score <= -100000) return 0;
  return 100 / (1 + Math.exp(-0.00368208 * Math.max(-3000, Math.min(3000, score))));
}
function evalDisplay(score, mate) {
  if (evalMode !== 'win') return formatEval(score, mate);
  const p = winProbFromCp(score);
  if (p >= 99.5) return '100%';
  if (p <= 0.5) return '0%';
  return Math.round(p) + '%';
}

// ---------- Settings ----------
function loadSettings() {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY) || localStorage.getItem('quietSquareSettings');
    if (!raw) return;
    const s = JSON.parse(raw);
    if (s.theme === 'light' || s.theme === 'dark') {
      document.documentElement.dataset.theme = s.theme;
      if ($('themeBtn')) $('themeBtn').textContent = s.theme === 'light' ? '☾' : '☼';
    }
    if (typeof s.sound === 'boolean') {
      soundEnabled = s.sound;
      if ($('soundBtn')) {
        $('soundBtn').textContent = soundEnabled ? '♫' : '♩';
        $('soundBtn').setAttribute('aria-pressed', String(soundEnabled));
      }
    }
    if (typeof s.soundVolume === 'number') {
      soundVolume = Math.max(0, Math.min(100, s.soundVolume));
      if ($('soundVolume')) $('soundVolume').value = soundVolume;
      if ($('volLabel')) $('volLabel').textContent = soundVolume + '%';
    }
    if (s.boardLight) boardLight = s.boardLight;
    if (s.boardDark) boardDark = s.boardDark;
    if (s.elo && $('elo') && [...$('elo').options].some(o => o.value === s.elo)) $('elo').value = s.elo;
    if (s.time && $('time') && [...$('time').options].some(o => o.value === s.time)) $('time').value = s.time;
    if (typeof s.analysisDepth === 'number') {
      analyzeDepth = Math.max(5, Math.min(20, s.analysisDepth));
      if ($('analysisDepth')) $('analysisDepth').value = analyzeDepth;
      if ($('depthLabel')) $('depthLabel').textContent = analyzeDepth;
    }
    if (typeof s.showCoords === 'boolean') showCoords = s.showCoords;
    if (s.evalMode === 'win' || s.evalMode === 'cp') evalMode = s.evalMode;
    if (typeof s.railCollapsed === 'boolean') railCollapsed = s.railCollapsed;
  } catch (e) { console.warn('Quiet Square: settings load failed', e); }
}
function saveSettings() {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify({
      theme: document.documentElement.dataset.theme || 'dark',
      sound: soundEnabled,
      soundVolume,
      boardLight, boardDark,
      elo: $('elo') ? $('elo').value : '1200',
      time: $('time') ? $('time').value : '600',
      analysisDepth: analyzeDepth,
      showCoords,
      evalMode,
      railCollapsed
    }));
  } catch (e) { console.warn('Quiet Square: settings save failed', e); }
}

// ---------- Autosave session ----------
function saveSession() {
  try {
    if (!game) return;
    const moves = liveMoves();
    if (!moves.length && !positionNotes.trim()) return;
    const pgn = buildPGNString({ includeNotes: true });
    localStorage.setItem(SESSION_KEY, JSON.stringify({
      pgn,
      human,
      clockMode,
      notes: $('notes') ? $('notes').value : '',
      savedAt: Date.now()
    }));
    if ($('resumeBtn')) $('resumeBtn').style.display = 'inline-flex';
  } catch (e) { /* quota */ }
}
function checkSession() {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    if (!raw) return;
    const s = JSON.parse(raw);
    if (s && s.pgn && s.pgn.trim()) {
      if ($('resumeBtn')) $('resumeBtn').style.display = 'inline-flex';
    }
  } catch (_) {}
}

// ---------- Board colours ----------
function applyBoardColors() {
  document.documentElement.style.setProperty('--light', boardLight);
  document.documentElement.style.setProperty('--dark', boardDark);
  const l = $('boardLightColor'), d = $('boardDarkColor');
  if (l) l.value = boardLight;
  if (d) d.value = boardDark;
  document.querySelectorAll('#themePresets .theme-preset').forEach(b => {
    b.classList.toggle('active', b.dataset.light === boardLight && b.dataset.dark === boardDark);
  });
}

// ---------- Sound ----------
function audio() {
  if (!soundEnabled) return null;
  try {
    const C = window.AudioContext || window.webkitAudioContext;
    if (!C) return null;
    if (!audioContext) audioContext = new C();
    return audioContext;
  } catch (_) { return null; }
}
function playSound(kind) {
  if (!soundEnabled || soundVolume <= 0) return;
  const ctx = audio();
  if (!ctx) return;
  const presets = {
    start: [[185,0,.075,.045],[245,.095,.075,.04]],
    move: [[205,0,.052,.052]],
    capture: [[155,0,.075,.06],[225,.028,.045,.022]],
    illegal: [[105,0,.07,.045]],
    check: [[285,0,.065,.045],[235,.075,.065,.035]],
    mate: [[235,0,.065,.04],[175,.08,.075,.04],[125,.18,.12,.045]],
    timeover: [[160,0,.075,.04],[130,.12,.075,.04],[100,.24,.12,.04]]
  };
  const volScale = soundVolume / 100;
  const play = () => {
    if (!soundEnabled) return;
    const t = ctx.currentTime + .012;
    for (const [freq, offset, dur, vol] of (presets[kind] || presets.move)) {
      const o = ctx.createOscillator(), g = ctx.createGain(), f = ctx.createBiquadFilter();
      o.type = 'triangle';
      o.frequency.setValueAtTime(freq, t + offset);
      o.frequency.exponentialRampToValueAtTime(Math.max(55, freq * .62), t + offset + dur);
      f.type = 'lowpass';
      f.frequency.setValueAtTime(1050, t + offset);
      g.gain.setValueAtTime(.0001, t + offset);
      g.gain.exponentialRampToValueAtTime(Math.min(.95, vol * 2.15 * volScale), t + offset + .004);
      g.gain.exponentialRampToValueAtTime(.0001, t + offset + dur);
      o.connect(f); f.connect(g); g.connect(ctx.destination);
      o.start(t + offset); o.stop(t + offset + dur + .01);
    }
  };
  if (ctx.state === 'suspended') ctx.resume().then(play).catch(() => {});
  else play();
}
function playMoveSound(m) {
  if (game.game_over() && game.in_checkmate()) { playSound('mate'); return; }
  if (game.in_check()) { playSound('check'); return; }
  playSound(m.captured ? 'capture' : 'move');
}

// ---------- Evaluation & telemetry ----------
function updateEval(score, depth, mate = false) {
  latestEval = score;
  latestDepth = depth;
  latestMate = mate;
  let fillPct;
  if (evalMode === 'win') {
    fillPct = winProbFromCp(score);
  } else {
    const clamped = Math.max(-800, Math.min(800, score));
    fillPct = 50 + clamped / 16;
  }
  fillPct = Math.max(0, Math.min(100, fillPct));
  if ($('evalFill')) $('evalFill').style.height = fillPct + '%';
  if ($('evalScore')) $('evalScore').textContent = evalDisplay(score, mate);
  if ($('evalDesc')) $('evalDesc').textContent = Math.abs(score) < 35 ? 'Equal' : score > 0 ? 'White better' : 'Black better';
  if ($('evalDepth')) $('evalDepth').textContent = mate ? 'M' : (depth ? 'D' + depth : '—');
  if ($('telEval')) $('telEval').textContent = formatEval(score, mate);
  if (depth && $('telDepth')) $('telDepth').textContent = depth;
  if (!batchAnalyzing) {
    const ply = reviewMode ? viewPly : liveMoves().length;
    evalByPly[ply] = score;
    renderEvalGraph();
  }
}
function updateTelemetry(depth, nodes, nps, pvSan) {
  if (depth && $('telDepth')) $('telDepth').textContent = depth;
  if (nodes && $('telNodes')) $('telNodes').textContent = nodes > 999999 ? (nodes / 1e6).toFixed(1) + 'M' : nodes > 999 ? (nodes / 1e3).toFixed(1) + 'k' : nodes;
  if (nps && $('telNps')) $('telNps').textContent = nps > 999999 ? (nps / 1e6).toFixed(1) + 'M/s' : nps > 999 ? (nps / 1e3).toFixed(0) + 'k/s' : nps;
  if (pvSan && $('pvLine')) $('pvLine').innerHTML = '<b>PV:</b> ' + pvSan;
}
function uciPvToSan(fen, uciMoves) {
  try {
    const g = new Chess(fen);
    const out = [];
    for (const uci of uciMoves.slice(0, 8)) {
      const m = g.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci.slice(4, 5) || 'q' });
      if (!m) break;
      out.push((out.length % 2 === 0 ? (Math.floor(g.history().length / 2) + 1) + '. ' : '') + m.san);
    }
    return out.join(' ');
  } catch (_) { return ''; }
}

// ---------- Annotations (per-ply) ----------
function renderMarks() {
  const svg = $('annotations');
  if (!svg) return;
  svg.innerHTML = '';
  const marks = currentMarks();
  for (const m of marks) {
    if (m.type === 'highlight') {
      const q = parseSq(m.sq), p = boardCoords(q.r, q.c);
      const r = document.createElementNS(svg.namespaceURI, 'rect');
      r.setAttribute('x', p.x - 49); r.setAttribute('y', p.y - 49);
      r.setAttribute('width', 98); r.setAttribute('height', 98);
      r.setAttribute('rx', 5); r.setAttribute('fill', m.color || markColor);
      r.setAttribute('fill-opacity', '.42');
      svg.appendChild(r);
    } else if (m.type === 'circle' && m.sq) {
      const q = parseSq(m.sq), p = boardCoords(q.r, q.c);
      const c = document.createElementNS(svg.namespaceURI, 'circle');
      c.setAttribute('cx', p.x); c.setAttribute('cy', p.y); c.setAttribute('r', 39);
      c.setAttribute('fill', 'none'); c.setAttribute('stroke', m.color || markColor);
      c.setAttribute('stroke-width', 9); c.setAttribute('stroke-opacity', '.95');
      c.setAttribute('stroke-linecap', 'round');
      svg.appendChild(c);
    } else if (m.type === 'cross' && m.sq) {
      const q = parseSq(m.sq), p = boardCoords(q.r, q.c);
      const col = m.color || markColor, o = 27;
      for (const [dx1, dy1, dx2, dy2] of [[-o, -o, o, o], [-o, o, o, -o]]) {
        const l = document.createElementNS(svg.namespaceURI, 'line');
        l.setAttribute('x1', p.x + dx1); l.setAttribute('y1', p.y + dy1);
        l.setAttribute('x2', p.x + dx2); l.setAttribute('y2', p.y + dy2);
        l.setAttribute('stroke', col); l.setAttribute('stroke-width', 11);
        l.setAttribute('stroke-linecap', 'round'); l.setAttribute('stroke-opacity', '.95');
        svg.appendChild(l);
      }
    } else if (m.type === 'arrow') {
      const a = parseSq(m.from), b = parseSq(m.to);
      const p1 = boardCoords(a.r, a.c), p2 = boardCoords(b.r, b.c);
      const dx = p2.x - p1.x, dy = p2.y - p1.y, len = Math.hypot(dx, dy);
      if (len < 1) continue;
      const ux = dx / len, uy = dy / len, col = m.color || markColor;
      const l = document.createElementNS(svg.namespaceURI, 'line');
      for (const [k, v] of Object.entries({
        x1: p1.x, y1: p1.y, x2: p2.x - ux * 18, y2: p2.y - uy * 18,
        stroke: col, 'stroke-width': 11, 'stroke-linecap': 'round', 'stroke-opacity': '.9'
      })) l.setAttribute(k, v);
      svg.appendChild(l);
      const h = document.createElementNS(svg.namespaceURI, 'polygon');
      h.setAttribute('points', `${p2.x},${p2.y} ${p2.x - ux * 30 - uy * 14},${p2.y - uy * 30 + ux * 14} ${p2.x - ux * 30 + uy * 14},${p2.y - uy * 30 - ux * 14}`);
      h.setAttribute('fill', col);
      svg.appendChild(h);
    } else if (m.type === 'draw' && m.points && m.points.length > 1) {
      const l = document.createElementNS(svg.namespaceURI, 'polyline');
      l.setAttribute('points', m.points.map(p => `${p.x},${p.y}`).join(' '));
      l.setAttribute('fill', 'none');
      l.setAttribute('stroke', m.color || markColor);
      l.setAttribute('stroke-width', 8);
      l.setAttribute('stroke-linecap', 'round');
      l.setAttribute('stroke-linejoin', 'round');
      l.setAttribute('stroke-opacity', '.92');
      svg.appendChild(l);
    }
  }
}
function pointerPoint(e) {
  const r = $('annotations').getBoundingClientRect();
  return { x: (e.clientX - r.left) / r.width * 800, y: (e.clientY - r.top) / r.height * 800 };
}
function pointSquare(p) {
  let c = Math.floor(p.x / 100), r = Math.floor(p.y / 100);
  if (c < 0 || c > 7 || r < 0 || r > 7) return null;
  if (orientation === 'b') { r = 7 - r; c = 7 - c; }
  return sqName(r, c);
}

const ann = $('annotations');
ann.addEventListener('pointerdown', e => {
  if (e.button === 2) return; // right click handled at board level
  if (tool === 'move') return;
  e.preventDefault();
  try { ann.setPointerCapture(e.pointerId); } catch (_) {}
  const p = pointerPoint(e), sq = pointSquare(p);
  if (tool === 'highlight' || tool === 'circle' || tool === 'cross') {
    if (!sq) return;
    const arr = currentMarks().slice();
    const i = arr.findIndex(m => m.type === tool && m.sq === sq);
    if (i >= 0) arr.splice(i, 1); else arr.push({ type: tool, sq, color: markColor });
    setCurrentMarks(arr); return;
  }
  drag = { sq, points: [p], pointerId: e.pointerId };
});
function undoLastMark() {
  const arr = currentMarks().slice();
  if (!arr.length) { flashHint('No annotations to undo'); return; }
  arr.pop();
  setCurrentMarks(arr);
  flashHint('Last annotation undone');
}
ann.addEventListener('pointermove', e => {
  if (!drag || drag.pointerId !== e.pointerId) return;
  const p = pointerPoint(e);
  if (tool === 'draw') {
    const prev = drag.points[drag.points.length - 1];
    if (Math.hypot(p.x - prev.x, p.y - prev.y) > 2) drag.points.push(p);
    renderMarks();
    const l = document.createElementNS(ann.namespaceURI, 'polyline');
    l.setAttribute('points', drag.points.map(pt => `${pt.x},${pt.y}`).join(' '));
    l.setAttribute('fill', 'none');
    l.setAttribute('stroke', markColor);
    l.setAttribute('stroke-width', 8);
    l.setAttribute('stroke-linecap', 'round');
    l.setAttribute('stroke-linejoin', 'round');
    ann.appendChild(l);
  }
});
ann.addEventListener('pointerup', e => {
  if (!drag || drag.pointerId !== e.pointerId) return;
  const arr = currentMarks().slice();
  const to = pointSquare(pointerPoint(e));
  if (tool === 'arrow' && drag.sq && to && drag.sq !== to) arr.push({ type: 'arrow', from: drag.sq, to, color: markColor });
  if (tool === 'draw' && drag.points.length > 1) arr.push({ type: 'draw', points: drag.points, color: markColor });
  drag = null;
  setCurrentMarks(arr);
});
ann.addEventListener('pointercancel', () => { drag = null; renderMarks(); });

// Right-click quick annotations + left drag move
let boardDrag = null;
let rightDrag = null;
const boardEl = $('board');

boardEl.addEventListener('contextmenu', e => e.preventDefault());

boardEl.addEventListener('pointerdown', e => {
  const sq = e.target.closest('.sq')?.dataset.sq;
  if (!sq) return;
  if (e.button === 2) {
    e.preventDefault();
    rightDrag = { from: sq, id: e.pointerId, moved: false };
    try { boardEl.setPointerCapture(e.pointerId); } catch (_) {}
    return;
  }
  if (tool !== 'move' || reviewMode) return;
  boardDrag = { from: sq, id: e.pointerId };
});

document.addEventListener('pointermove', e => {
  if (rightDrag && rightDrag.id === e.pointerId) {
    rightDrag.moved = true;
  }
});

document.addEventListener('pointerup', e => {
  // Right-click release: arrow or highlight
  if (rightDrag && rightDrag.id === e.pointerId) {
    const from = rightDrag.from;
    const rect = boardEl.getBoundingClientRect();
    const c = Math.floor((e.clientX - rect.left) / (rect.width / 8));
    const r = Math.floor((e.clientY - rect.top) / (rect.height / 8));
    let to = null;
    if (c >= 0 && c < 8 && r >= 0 && r < 8) {
      let rr = r, cc = c;
      if (orientation === 'b') { rr = 7 - r; cc = 7 - c; }
      to = sqName(rr, cc);
    }
    const arr = currentMarks().slice();
    if (to && to !== from) {
      arr.push({ type: 'arrow', from, to, color: markColor });
      setCurrentMarks(arr);
    } else if (to === from) {
      const i = arr.findIndex(m => m.type === 'highlight' && m.sq === from);
      if (i >= 0) arr.splice(i, 1); else arr.push({ type: 'highlight', sq: from, color: markColor });
      setCurrentMarks(arr);
    }
    rightDrag = null;
    return;
  }
  // Left drag move
  if (!boardDrag || boardDrag.id !== e.pointerId) return;
  const from = boardDrag.from;
  const rect = boardEl.getBoundingClientRect();
  const c = Math.floor((e.clientX - rect.left) / (rect.width / 8));
  const r = Math.floor((e.clientY - rect.top) / (rect.height / 8));
  let to = null;
  if (c >= 0 && c < 8 && r >= 0 && r < 8) {
    let rr = r, cc = c;
    if (orientation === 'b') { rr = 7 - r; cc = 7 - c; }
    to = sqName(rr, cc);
  }
  boardDrag = null;
  if (to && from !== to) {
    suppressClick = true;
    onSquare(from);
    onSquare(to);
    setTimeout(() => suppressClick = false, 220);
  }
});
boardEl.addEventListener('pointercancel', () => { boardDrag = null; rightDrag = null; });

// ---------- Board rendering ----------
function renderBoard() {
  const b = $('board');
  if (!b) return;
  const activeSq = document.activeElement && b.contains(document.activeElement) && document.activeElement.dataset
    ? document.activeElement.dataset.sq : null;
  const dg = displayGame();
  b.innerHTML = '';
  const arr = dg.board();
  const tabSq = focusedSq || (orientation === 'w' ? 'e1' : 'e8');
  for (let vr = 0; vr < 8; vr++) for (let vc = 0; vc < 8; vc++) {
    const r = orientation === 'w' ? vr : 7 - vr;
    const c = orientation === 'w' ? vc : 7 - vc;
    const s = sqName(r, c), p = arr[r][c];
    const el = document.createElement('button');
    el.type = 'button';
    el.className = 'sq ' + ((r + c) % 2 === 0 ? 'light' : 'dark');
    el.dataset.sq = s;
    el.tabIndex = s === (activeSq || tabSq) ? 0 : -1;
    el.setAttribute('role', 'gridcell');
    el.setAttribute('aria-label', s + (p ? ' ' + (p.color === 'w' ? 'white ' : 'black ') + p.type : ''));
    if (lastMove && (lastMove.from === s || lastMove.to === s) && !reviewMode) el.classList.add('last');
    if (selected === s && !reviewMode) el.classList.add('selected');
    if (legal.includes(s) && !reviewMode) el.classList.add('legal');
    if (premove && (premove.from === s || premove.to === s)) el.classList.add('premove');
    if (p) {
      const piece = document.createElement('img');
      piece.className = 'piece-icon ' + (p.color === 'w' ? 'white-piece' : 'black-piece');
      piece.alt = (p.color === 'w' ? 'White ' : 'Black ') + p.type;
      piece.draggable = false;
      piece.src = new URL('icons/' + pieceFiles[p.type] + '-' + p.color + '.svg', document.baseURI).href;
      piece.onerror = () => {
        const fb = document.createElement('span');
        fb.className = 'piece ' + (p.color === 'w' ? 'white-piece' : 'black-piece');
        fb.textContent = pieceFallback[p.color + p.type];
        piece.replaceWith(fb);
      };
      el.appendChild(piece);
    }
    if (showCoords && vc === 0) {
      const co = document.createElement('span');
      co.className = 'coords coord-rank';
      co.textContent = String(8 - r);
      el.appendChild(co);
    }
    if (showCoords && vr === 7) {
      const co = document.createElement('span');
      co.className = 'coords coord-file';
      co.textContent = String.fromCharCode(97 + c);
      el.appendChild(co);
    }
    el.addEventListener('click', () => { focusedSq = s; if (suppressClick) return; onSquare(s); });
    b.appendChild(el);
  }
  if (activeSq) {
    const again = b.querySelector('.sq[data-sq="' + activeSq + '"]');
    if (again) { try { again.focus({ preventScroll: true }); } catch (_) { again.focus(); } }
  }
  renderMarks();
  renderInfo();
}

// Keyboard board navigation: arrow keys move square focus, Enter/Space plays
boardEl.addEventListener('keydown', e => {
  const cur = e.target && e.target.closest ? e.target.closest('.sq') : null;
  if (!cur) return;
  const keys = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'];
  if (!keys.includes(e.key)) return;
  e.preventDefault();
  e.stopPropagation();
  const cells = [...boardEl.querySelectorAll('.sq')];
  const idx = cells.indexOf(cur);
  if (idx < 0) return;
  let vr = Math.floor(idx / 8), vc = idx % 8;
  if (e.key === 'ArrowUp') vr = Math.max(0, vr - 1);
  else if (e.key === 'ArrowDown') vr = Math.min(7, vr + 1);
  else if (e.key === 'ArrowLeft') vc = Math.max(0, vc - 1);
  else if (e.key === 'ArrowRight') vc = Math.min(7, vc + 1);
  const next = cells[vr * 8 + vc];
  if (!next || next === cur) return;
  cells.forEach(c => { c.tabIndex = -1; });
  next.tabIndex = 0;
  focusedSq = next.dataset.sq;
  next.focus();
});

function pseudoTargets(from) {
  const p = game.get(from);
  if (!p) return [];
  const { r, c } = parseSq(from), out = [];
  const add = (rr, cc) => {
    if (rr < 0 || rr > 7 || cc < 0 || cc > 7) return false;
    const q = game.get(sqName(rr, cc));
    if (q && q.color === p.color) return false;
    out.push(sqName(rr, cc));
    return !q;
  };
  if (p.type === 'n') {
    for (const [dr, dc] of [[-2,-1],[-2,1],[-1,-2],[-1,2],[1,-2],[1,2],[2,-1],[2,1]]) add(r + dr, c + dc);
  } else if (p.type === 'k') {
    for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) if (dr || dc) add(r + dr, c + dc);
  } else {
    const dirs = [];
    if (p.type === 'b' || p.type === 'q') dirs.push([-1,-1],[-1,1],[1,-1],[1,1]);
    if (p.type === 'r' || p.type === 'q') dirs.push([-1,0],[1,0],[0,-1],[0,1]);
    for (const [dr, dc] of dirs) {
      let rr = r + dr, cc = c + dc;
      while (rr >= 0 && rr < 8 && cc >= 0 && cc < 8) {
        const q = game.get(sqName(rr, cc));
        if (q && q.color === p.color) break;
        out.push(sqName(rr, cc));
        if (q) break;
        rr += dr; cc += dc;
      }
    }
    if (p.type === 'p') {
      const d = p.color === 'w' ? -1 : 1, start = p.color === 'w' ? 6 : 1;
      if (!game.get(sqName(r + d, c))) {
        out.push(sqName(r + d, c));
        if (r === start && !game.get(sqName(r + 2 * d, c))) out.push(sqName(r + 2 * d, c));
      }
      for (const dc of [-1, 1]) {
        const rr = r + d, cc = c + dc;
        if (rr >= 0 && rr < 8 && cc >= 0 && cc < 8) {
          const q = game.get(sqName(rr, cc));
          if (q && q.color !== p.color) out.push(sqName(rr, cc));
          if (game.ep_square && game.ep_square === sqName(rr, cc)) out.push(sqName(rr, cc));
        }
      }
    }
  }
  return [...new Set(out)];
}

function onSquare(s) {
  if (reviewMode) return;
  if (!gameStarted || game.game_over()) return;
  if (tool !== 'move') return;
  const p = game.get(s), myTurn = game.turn() === human;
  if (!myTurn) {
    if (selected && legal.includes(s)) {
      premove = { from: selected, to: s };
      selected = null; legal = [];
      renderBoard();
      flashHint('Premove queued · dashed squares mark it');
      return;
    }
    if (p && p.color === human) { selected = s; legal = pseudoTargets(s); premove = null; renderBoard(); return; }
    selected = null; legal = []; renderBoard(); return;
  }
  if (thinking) return;
  if (selected && legal.includes(s)) { makeMove(selected, s); return; }
  if (selected && s !== selected && !(p && p.color === human)) playSound('illegal');
  if (p && p.color === human) {
    selected = s;
    legal = game.moves({ square: s, verbose: true }).map(m => m.to);
    renderBoard();
  } else {
    selected = null; legal = []; renderBoard();
  }
}

// ---------- Promotion ----------
function choosePromotion() {
  return new Promise(resolve => {
    const modal = $('promoteModal');
    if (!modal) { resolve('q'); return; }
    modal.classList.add('open');
    const buttons = modal.querySelectorAll('[data-piece]');
    const cleanup = () => {
      modal.classList.remove('open');
      buttons.forEach(b => { b.onclick = null; });
    };
    buttons.forEach(b => {
      b.onclick = () => { cleanup(); resolve(b.dataset.piece); };
    });
  });
}

async function makeMove(from, to) {
  const options = { from, to };
  const piece = game.get(from);
  if (piece && piece.type === 'p' && (to[1] === '8' || to[1] === '1')) {
    options.promotion = await choosePromotion();
    if (!gameStarted) return;
  }
  const m = game.move(options);
  if (!m) { playSound('illegal'); return; }
  playMoveSound(m);
  announce((m.color === human ? 'You played ' : 'Computer played ') + m.san);
  history = liveMoves();
  lastMove = { from: m.from, to: m.to };
  selected = null; legal = [];
  viewPly = history.length; reviewMode = false;
  clocks[m.color] += increment;
  armClock();
  saveSession();
  renderBoard(); renderMoves(); refreshAnalysis();
  if (game.game_over()) { finishGame(); return; }
  if (game.turn() !== human) setTimeout(computerMove, 130);
}

// ---------- Material ----------
function updateMaterialIndicators() {
  const values = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
  const totals = { w: 0, b: 0 };
  const pos = displayGame().board();
  for (const row of pos) for (const p of row) if (p) totals[p.color] += values[p.type] || 0;
  const diff = totals.w - totals.b;
  const set = (id, side) => {
    const el = $(id);
    if (!el) return;
    el.innerHTML = '';
    const taken = {};
    for (const m of liveMoves()) if (m.captured && m.color === side) {
      taken[m.captured] = (taken[m.captured] || 0) + 1;
    }
    const cap = document.createElement('span');
    cap.className = 'mat-captured';
    const order = ['q', 'r', 'b', 'n', 'p'];
    const names = { q:'queen', r:'rook', b:'bishop', n:'knight', p:'pawn' };
    for (const type of order) {
      for (let i = 0; i < (taken[type] || 0); i++) {
        const img = document.createElement('img');
        img.className = 'mat-piece';
        img.alt = names[type] + ' captured';
        img.src = 'icons/' + names[type] + '-' + (side === 'w' ? 'b' : 'w') + '.svg';
        img.onerror = () => { img.replaceWith(document.createTextNode(({ q:'♛', r:'♜', b:'♝', n:'♞', p:'♟' })[type])); };
        cap.appendChild(img);
      }
    }
    if (cap.childNodes.length) el.appendChild(cap);
    const edge = side === 'w' ? diff : -diff;
    if (edge !== 0) {
      const strong = document.createElement('strong');
      strong.className = 'mat-edge';
      strong.textContent = (edge > 0 ? '+' : '−') + Math.abs(edge);
      strong.title = (edge > 0 ? 'This player' : 'Opponent') + ' is ahead by ' + Math.abs(edge);
      el.appendChild(strong);
    }
  };
  set('topMaterial', orientation === 'w' ? 'b' : 'w');
  set('bottomMaterial', orientation === 'w' ? 'w' : 'b');
}

// ---------- Opening name ----------
function openingNameFor(g) {
  const moves = g.history();
  if (!moves.length) return '';
  for (let len = moves.length; len >= 1; len--) {
    const key = moves.slice(0, len).join(' ');
    if (OPENING_BOOK[key]) return OPENING_BOOK[key];
  }
  return '';
}

// ---------- Info ----------
function renderInfo() {
  const dg = displayGame();
  const turn = dg.turn();
  const check = dg.in_check();
  let label = endReason || (dg.game_over() ? 'Game over' : (turn === 'w' ? 'White' : 'Black') + ' to move' + (check ? ' · Check!' : ''));
  if (reviewMode && !endReason) label = 'Review · ' + (viewPly === 0 ? 'Start' : 'Ply ' + viewPly);
  if ($('turnLabel')) $('turnLabel').textContent = label;
  if ($('openingName')) $('openingName').textContent = openingNameFor(dg);
  if ($('boardHint')) {
    $('boardHint').textContent = tool === 'move' ? 'Click or drag a piece'
      : tool === 'arrow' ? 'Drag arrow · right-click also works'
      : tool === 'draw' ? 'Drag to sketch'
      : tool === 'circle' ? 'Click a square to circle it'
      : tool === 'cross' ? 'Click a square to cross it'
      : 'Click a square to highlight';
  }
  const topSide = orientation === 'w' ? 'b' : 'w';
  const bottomSide = orientation;
  const topIsHuman = topSide === human;
  const bottomIsHuman = bottomSide === human;
  if ($('topName')) $('topName').textContent = (topIsHuman ? 'You' : 'Computer') + ' · ' + (topSide === 'w' ? 'White' : 'Black');
  if ($('bottomName')) $('bottomName').textContent = (bottomIsHuman ? 'You' : 'Computer') + ' · ' + (bottomSide === 'w' ? 'White' : 'Black');
  if ($('topAvatar')) $('topAvatar').textContent = topSide === 'w' ? '♔' : '♚';
  if ($('bottomAvatar')) $('bottomAvatar').textContent = bottomSide === 'w' ? '♙' : '♟';
  if ($('topDetail')) $('topDetail').textContent = topIsHuman ? 'Your side' : 'Stockfish · ' + $('elo').value + ' Elo target';
  if ($('bottomDetail')) $('bottomDetail').textContent = bottomIsHuman ? 'Your side' : 'Stockfish · ' + $('elo').value + ' Elo target';
  updateMaterialIndicators();
  if ($('engineStatus')) {
    $('engineStatus').textContent = searching ? 'THINKING'
      : game.game_over() ? 'FINISHED'
      : engineReady ? 'STOCKFISH'
      : stockfish ? 'LOADING'
      : 'FALLBACK';
  }
  if ($('navState')) {
    $('navState').textContent = reviewMode
      ? `Reviewing ply ${viewPly} of ${liveMoves().length} · live game preserved`
      : 'Live position · navigation preserves game';
  }
  if ($('firstMove')) $('firstMove').disabled = viewPly === 0 && !reviewMode;
  if ($('prevMove')) $('prevMove').disabled = viewPly === 0 && !reviewMode;
  if ($('nextMove')) $('nextMove').disabled = !reviewMode || viewPly >= liveMoves().length;
  if ($('lastMove')) $('lastMove').disabled = !reviewMode;
}

// ---------- Navigation ----------
function navigateTo(ply) {
  viewPly = Math.max(0, Math.min(liveMoves().length, ply));
  reviewMode = viewPly !== liveMoves().length;
  selected = null; legal = [];
  const moves = liveMoves();
  lastMove = viewPly ? { from: moves[viewPly - 1].from, to: moves[viewPly - 1].to } : null;
  renderBoard();
  renderMoves();
  refreshAnalysis();
}

// ---------- Moves list ----------
function renderMoves() {
  const el = $('moves');
  if (!el) return;
  const hist = liveMoves();
  el.innerHTML = '';
  if (!hist.length) {
    el.innerHTML = '<div class="empty-state"><div class="empty-glyph" aria-hidden="true">♞</div><div class="empty-title">No moves yet</div><div class="empty-text">Play a move, or import a PGN / FEN to begin studying.</div></div>';
    if ($('moveCount')) $('moveCount').textContent = 'Your game, move by move.';
    renderEvalGraph();
    return;
  }
  for (let i = 0; i < hist.length; i += 2) {
    const row = document.createElement('div');
    row.className = 'movegrid';
    const n = document.createElement('span');
    n.className = 'move-num';
    n.textContent = (i / 2 + 1) + '.';
    row.appendChild(n);
    for (let j = i; j < Math.min(i + 2, hist.length); j++) {
      const m = hist[j];
      const btn = document.createElement('button');
      btn.className = 'move' + (viewPly === j + 1 ? ' active' : '');
      btn.title = 'Review after move ' + (j + 1);
      const ana = perMoveAnalysis[j];
      if (ana && ana.tag) {
        const badge = document.createElement('span');
        badge.className = 'move-badge ' + ana.badgeClass;
        badge.textContent = ana.tag;
        btn.appendChild(badge);
      }
      const sanSpan = document.createElement('span');
      sanSpan.textContent = m.san;
      btn.appendChild(sanSpan);
      btn.addEventListener('click', () => navigateTo(j + 1));
      row.appendChild(btn);
    }
    if (row.children.length === 2) row.appendChild(document.createElement('span'));
    el.appendChild(row);
  }
  if ($('moveCount')) {
    $('moveCount').textContent = hist.length + ' ply · ' + Math.ceil(hist.length / 2) + ' moves';
  }
  renderEvalGraph();
}

// ---------- Evaluation graph ----------
function renderEvalGraph() {
  const box = $('evalGraph');
  if (!box) return;
  const total = liveMoves().length;
  const entries = Object.entries(evalByPly)
    .map(([k, v]) => [Number(k), v])
    .filter(([p, v]) => Number.isFinite(p) && p >= 0 && p <= total && typeof v === 'number')
    .sort((a, b) => a[0] - b[0]);
  const info = $('evalGraphInfo');
  if (info) {
    const curInfo = evalByPly[viewPly];
    if (typeof curInfo === 'number') {
      info.textContent = (reviewMode ? 'Ply ' + viewPly + ' · ' : '') + formatEval(curInfo, Math.abs(curInfo) >= 100000);
    } else info.textContent = reviewMode ? 'Ply ' + viewPly : 'Live evaluation';
  }
  if (!entries.length || (total === 0 && entries.length === 1)) {
    box.classList.remove('has-data');
    box.innerHTML = '<div class="evalgraph-empty">Evaluation graph builds as you play</div>';
    box.setAttribute('aria-label', 'Evaluation graph. No evaluation data yet.');
    return;
  }
  box.classList.add('has-data');
  const W = 300, H = 88, padX = 10, padY = 9, mid = H / 2;
  const xFor = p => total === 0 ? padX + 14 : padX + (p / total) * (W - padX * 2);
  const yFor = v => {
    const c = Math.max(-800, Math.min(800, v));
    return mid - (c / 800) * (mid - padY);
  };
  const pts = entries.map(([p, v]) => ({ p, x: xFor(p), y: yFor(v), v }));
  const curPly = Math.min(viewPly, total);
  const cursorX = xFor(curPly);
  let s = `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true">`;
  s += `<line class="eg-mid" x1="0" y1="${mid}" x2="${W}" y2="${mid}"/>`;
  if (pts.length > 1) {
    const line = pts.map(pt => `${pt.x.toFixed(1)},${pt.y.toFixed(1)}`).join(' ');
    const area = `M${pts[0].x.toFixed(1)},${H} L` + line.replace(/ /g, ' L') + ` L${pts[pts.length - 1].x.toFixed(1)},${H} Z`;
    s += `<path class="eg-area" d="${area}"/>`;
    s += `<polyline class="eg-line" points="${line}"/>`;
  }
  if (pts.length <= 48) {
    for (const pt of pts) s += `<circle class="eg-empty-dot" cx="${pt.x.toFixed(1)}" cy="${pt.y.toFixed(1)}" r="1.8"/>`;
  }
  s += `<line class="eg-cursor" x1="${cursorX.toFixed(1)}" y1="0" x2="${cursorX.toFixed(1)}" y2="${H}"/>`;
  const curPt = pts.find(pt => pt.p === curPly);
  if (curPt) s += `<circle class="eg-dot" cx="${curPt.x.toFixed(1)}" cy="${curPt.y.toFixed(1)}" r="3.4"/>`;
  s += '</svg>';
  box.innerHTML = s;
  const curLabel = evalByPly[viewPly];
  box.setAttribute('aria-label', `Evaluation graph, ${total} plies.` + (typeof curLabel === 'number' ? ` Current ${formatEval(curLabel, Math.abs(curLabel) >= 100000)}.` : '') + ' Click to jump to a move.');
}
const egEl = $('evalGraph');
if (egEl) {
  egEl.addEventListener('click', e => {
    const total = liveMoves().length;
    if (!total) return;
    const r = egEl.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width));
    navigateTo(Math.round(ratio * total));
  });
  egEl.addEventListener('keydown', e => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      const total = liveMoves().length;
      if (total) navigateTo((reviewMode ? viewPly : total) >= total ? 0 : Math.min(total, viewPly + 1));
    }
  });
}

// ---------- Fallback material eval ----------
function evaluate(g) {
  const vals = { p: 100, n: 320, b: 335, r: 500, q: 900, k: 0 };
  let score = 0;
  for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) {
    const p = g.board()[r][c];
    if (!p) continue;
    let v = vals[p.type];
    const center = 3.5 - (Math.abs(3.5 - r) + Math.abs(3.5 - c)) / 2;
    v += center * (p.type === 'n' || p.type === 'b' ? 8 : p.type === 'p' ? 4 : 1);
    if (p.type === 'p') v += (p.color === 'w' ? (6 - r) : (r - 1)) * 3;
    score += (p.color === 'w' ? v : -v);
  }
  return score;
}
function minimax(g, depth, alpha, beta, maximizing) {
  if (g.game_over()) return g.in_check() ? (maximizing ? -99999 : 99999) : 0;
  if (depth === 0) return evaluate(g);
  const moves = g.moves({ verbose: true });
  moves.sort((a, b) => ((b.captured ? 1 : 0) - (a.captured ? 1 : 0)) + (b.promotion ? 3 : 0));
  if (maximizing) {
    let best = -Infinity;
    for (const m of moves) {
      g.move(m);
      best = Math.max(best, minimax(g, depth - 1, alpha, beta, false));
      g.undo();
      alpha = Math.max(alpha, best);
      if (beta <= alpha) break;
    }
    return best;
  } else {
    let best = Infinity;
    for (const m of moves) {
      g.move(m);
      best = Math.min(best, minimax(g, depth - 1, alpha, beta, true));
      g.undo();
      beta = Math.min(beta, best);
      if (beta <= alpha) break;
    }
    return best;
  }
}

// ---------- Engines ----------
function createEngine(pathOverride) {
  try {
    const cfg = window.QUIET_ENGINE_CONFIG || {};
    const path = pathOverride || cfg.workerPath || './engine/stockfish-19-single.js';
    const w = new Worker(path);
    w._quietLocalEngine = true;
    return w;
  } catch (e) {
    console.error('Could not start Stockfish worker:', e);
    return null;
  }
}

function initEngine() {
  if ($('engineTitle')) $('engineTitle').textContent = 'Stockfish 19 Full';
  const cfg = window.QUIET_ENGINE_CONFIG || {};
  stockfish = createEngine(cfg.workerPath || './engine/stockfish-19-single.js');
  if (!stockfish) {
    if ($('engineDesc')) $('engineDesc').textContent = 'Full Stockfish unavailable · run installer';
    if ($('engineStatus')) $('engineStatus').textContent = 'ENGINE MISSING';
    return;
  }
  let gotUci = false;
  const readyTimer = setTimeout(() => {
    if (!engineReady) {
      if ($('engineDesc')) $('engineDesc').textContent = 'Full Stockfish did not become ready.';
      if ($('engineStatus')) $('engineStatus').textContent = 'ENGINE ERROR';
      try { stockfish.terminate(); } catch (_) {}
      stockfish = null;
    }
  }, 45000);

  stockfish.onmessage = e => {
    const line = String(e.data || '').trim();
    if (line.startsWith('info ') && line.includes(' score cp ') && !searching) {
      const cp = line.match(/ score cp (-?\d+)/), dep = line.match(/ depth (\d+)/);
      if (cp) updateEval(Number(cp[1]) * (game.turn() === 'w' ? 1 : -1), dep ? Number(dep[1]) : 0);
    } else if (line.startsWith('info ') && line.includes(' score mate ') && !searching) {
      const mt = line.match(/ score mate (-?\d+)/), dep = line.match(/ depth (\d+)/);
      if (mt) updateEval((Number(mt[1]) > 0 ? 100000 : -100000) * (game.turn() === 'w' ? 1 : -1), dep ? Number(dep[1]) : 0, true);
    }
    if (line === 'uciok' && !gotUci) {
      gotUci = true;
      stockfish.postMessage('setoption name Hash value 64');
      stockfish.postMessage('isready');
    }
    if (line === 'readyok') {
      engineReady = true;
      clearTimeout(readyTimer);
      if ($('engineDesc')) $('engineDesc').textContent = 'Full NNUE · single-threaded WASM · strength-limited';
      if ($('engineStatus')) $('engineStatus').textContent = 'READY';
      refreshAnalysis();
    }
    if (line.startsWith('bestmove ')) {
      searching = false; thinking = false;
      const uci = line.split(/\s+/)[1];
      if (uci && uci !== '(none)' && gameStarted && !game.game_over() && game.turn() !== human) {
        const m = game.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci.slice(4, 5) || 'q' });
        if (m) {
          playMoveSound(m);
          history = liveMoves();
          lastMove = { from: m.from, to: m.to };
          viewPly = history.length; reviewMode = false;
          clocks[m.color] += increment;
          armClock();
          saveSession();
          announce('Computer played ' + m.san);
          renderBoard(); renderMoves();
          if (game.game_over()) finishGame();
          if (premove) {
            const pm = premove; premove = null;
            if (game.turn() === human && gameStarted && game.moves({ square: pm.from, verbose: true }).some(x => x.to === pm.to))
              setTimeout(() => makeMove(pm.from, pm.to), 80);
          }
          refreshAnalysis();
        }
      }
      renderInfo(); renderClocks();
    }
  };
  stockfish.onerror = err => {
    engineReady = false;
    clearTimeout(readyTimer);
    console.error('Stockfish worker error:', err);
    if ($('engineDesc')) $('engineDesc').textContent = 'Full Stockfish worker failed. Verify stockfish-19-single files.';
    if ($('engineStatus')) $('engineStatus').textContent = 'ENGINE ERROR';
    try { stockfish.terminate(); } catch (_) {}
    stockfish = null;
  };
  stockfish.postMessage('uci');
}

function configureStrength(elo) {
  if (!stockfish || !engineReady) return;
  if (elo >= 1320) {
    stockfish.postMessage('setoption name UCI_LimitStrength value true');
    stockfish.postMessage('setoption name UCI_Elo value ' + Math.max(1320, Math.min(3190, Math.round(elo))));
    stockfish.postMessage('setoption name Skill Level value 20');
  } else {
    stockfish.postMessage('setoption name UCI_LimitStrength value false');
    const skill = Math.max(0, Math.min(10, Math.round((elo - 400) / (1320 - 400) * 10)));
    stockfish.postMessage('setoption name Skill Level value ' + skill);
  }
}
function moveBudgetForElo(elo) {
  if (elo < 600) return 180;
  if (elo < 800) return 240;
  if (elo < 1000) return 320;
  if (elo < 1200) return 420;
  if (elo < 1320) return 520;
  if (elo < 1600) return 700;
  if (elo < 1900) return 900;
  return 1200;
}

function computerMove() {
  if (game.game_over() || game.turn() === human || thinking || !gameStarted) return;
  thinking = true; searching = true; renderInfo();
  if (engineReady && stockfish) {
    const elo = Number($('elo').value);
    configureStrength(elo);
    stockfish.postMessage('position fen ' + game.fen());
    stockfish.postMessage('go movetime ' + moveBudgetForElo(elo));
    return;
  }
  // Fallback JS minimax — clearly not Stockfish
  setTimeout(() => {
    if (!gameStarted || game.game_over()) { thinking = false; searching = false; return; }
    const elo = Number($('elo').value);
    const depth = elo < 600 ? 1 : elo < 1100 ? 2 : elo < 1700 ? 2 : 3;
    const moves = game.moves({ verbose: true });
    if (!moves.length) { thinking = false; searching = false; finishGame(); return; }
    const scored = [];
    for (const m of moves) {
      game.move(m);
      let score = minimax(game, depth - 1, -Infinity, Infinity, game.turn() === 'w');
      game.undo();
      if (human === 'w') score = -score;
      scored.push({ m, score: score + (Math.random() - .5) * (elo < 1000 ? 220 : elo < 1500 ? 80 : 18) });
    }
    scored.sort((a, b) => b.score - a.score);
    let choice = scored[0].m;
    if (elo < 700 && Math.random() < .35) choice = scored[Math.floor(Math.random() * Math.min(5, scored.length))].m;
    const m = game.move({ from: choice.from, to: choice.to, promotion: choice.promotion });
    if (m) {
      playMoveSound(m);
      history = liveMoves();
      lastMove = { from: m.from, to: m.to };
      viewPly = history.length; reviewMode = false;
      clocks[m.color] += increment;
      armClock();
      saveSession();
      announce('Computer played ' + m.san);
    }
    thinking = false; searching = false;
    renderBoard(); renderMoves(); refreshAnalysis();
    if (game.game_over()) finishGame();
    if (premove) {
      const pm = premove; premove = null;
      if (game.turn() === human && gameStarted) {
        const valid = game.moves({ square: pm.from, verbose: true }).some(x => x.to === pm.to);
        if (valid) setTimeout(() => makeMove(pm.from, pm.to), 80);
      }
    }
    renderInfo(); renderClocks();
  }, 50);
}

function finishGame() {
  stopClock();
  gameStarted = false;
  const result = game.in_checkmate() ? (game.turn() === 'w' ? '0-1' : '1-0') : game.in_draw() ? '1/2-1/2' : '*';
  gameResult = result; endReason = '';
  const msg = game.in_checkmate() ? 'Checkmate — ' + (game.turn() === 'w' ? 'Black' : 'White') + ' wins.'
    : game.in_draw() ? 'Draw.' : 'Game over.';
  if ($('turnLabel')) $('turnLabel').textContent = msg;
  if ($('engineStatus')) $('engineStatus').textContent = 'FINISHED';
  announce(msg);
  saveSession();
  renderInfo();
  renderClocks();
}

// ---------- Tool selection ----------
function setTool(t) {
  tool = t;
  document.querySelectorAll('[data-tool]').forEach(b => {
    const on = b.dataset.tool === t;
    b.classList.toggle('active', on);
    b.setAttribute('aria-pressed', String(on));
  });
  if ($('annotations')) $('annotations').classList.toggle('active', t !== 'move');
  renderBoard();
}

// ---------- Lite analysis engine ----------
function refreshAnalysis() {
  if (batchAnalyzing) return;
  if (!game || game.game_over()) {
    updateEval(game && game.in_checkmate() ? (game.turn() === 'w' ? -1000 : 1000) : 0, latestDepth);
    return;
  }
  const target = displayGame();
  if (analysisEngine && analysisReady) {
    analysisSide = target.turn();
    analysisEngine.postMessage('stop');
    analysisEngine.postMessage('position fen ' + target.fen());
    analysisEngine.postMessage('go depth ' + analyzeDepth);
  } else {
    updateEval(evaluate(target), 0);
  }
}

function parseInfoLine(line, fenForPv, isLive) {
  if (!line.startsWith('info ')) return;
  if (line.includes(' score cp ') || line.includes(' score mate ')) {
    const dep = line.match(/ depth (\d+)/);
    const nodes = line.match(/ nodes (\d+)/);
    const nps = line.match(/ nps (\d+)/);
    const pvMatch = line.match(/ pv (.+)$/);
    let depth = dep ? Number(dep[1]) : latestDepth;
    if (nodes || nps || pvMatch) {
      const pvSan = pvMatch && fenForPv ? uciPvToSan(fenForPv, pvMatch[1].trim().split(/\s+/)) : '';
      updateTelemetry(depth, nodes ? Number(nodes[1]) : 0, nps ? Number(nps[1]) : 0, pvSan);
    }
    if (isLive && !searching) {
      const cp = line.match(/ score cp (-?\d+)/);
      const mt = line.match(/ score mate (-?\d+)/);
      if (cp) updateEval(Number(cp[1]) * (analysisSide === 'w' ? 1 : -1), depth);
      else if (mt) updateEval((Number(mt[1]) > 0 ? 100000 : -100000) * (analysisSide === 'w' ? 1 : -1), depth, true);
    }
  }
}

function initAnalysis() {
  const cfg = window.QUIET_ENGINE_CONFIG || {};
  analysisEngine = createEngine(cfg.analysisWorkerPath || './engine/stockfish-19-lite-single.js');
  if (!analysisEngine) { analysisReady = false; return; }
  const readyTimer = setTimeout(() => {
    if (!analysisReady) {
      try { analysisEngine.terminate(); } catch (_) {}
      analysisEngine = null;
    }
  }, 18000);

  analysisEngine.onmessage = e => {
    const line = String(e.data || '');
    if (line === 'uciok') { analysisEngine.postMessage('isready'); return; }
    if (line === 'readyok') {
      analysisReady = true;
      clearTimeout(readyTimer);
      refreshAnalysis();
      return;
    }
    if (evalResolver) {
      // Batch single-position eval request
      const mt = line.match(/ score mate (-?\d+)/);
      const cp = line.match(/ score cp (-?\d+)/);
      if (mt || cp) {
        evalResolver.last = {
          cp: cp ? Number(cp[1]) : (Number(mt[1]) > 0 ? 1000 : -1000),
          mate: mt ? Number(mt[1]) : 0
        };
      }
      if (line.startsWith('bestmove ')) {
        const resolve = evalResolver.resolve;
        const res = evalResolver.last || { cp: 0, mate: 0 };
        evalResolver = null;
        resolve(res);
      }
      return;
    }
    if (hintPending) {
      if (line.startsWith('bestmove ')) {
        hintPending = false;
        const uci = line.split(/\s+/)[1];
        const r = hintResolver; hintResolver = null;
        if (r) r(uci && uci !== '(none)' ? uci : null);
        refreshAnalysis();
      }
      return;
    }
    parseInfoLine(line, displayGame().fen(), true);
  };

  analysisEngine.onerror = () => {
    analysisReady = false;
    try { analysisEngine.terminate(); } catch (_) {}
    analysisEngine = null;
  };
  analysisEngine.postMessage('uci');
}

// Evaluate a single FEN with lite engine for the batch game analyzer
function evalFenWithLite(fen, depth) {
  return new Promise(resolve => {
    if (!analysisEngine || !analysisReady) { resolve({ cp: 0, mate: 0 }); return; }
    evalResolver = { resolve, last: null };
    analysisEngine.postMessage('stop');
    analysisEngine.postMessage('position fen ' + fen);
    analysisEngine.postMessage('go depth ' + depth);
  });
}

// ---------- Full-game analysis ----------
async function analyzeFullGame() {
  if (!analysisEngine || !analysisReady) {
    flashHint('Analysis engine not ready yet');
    return;
  }
  const moves = liveMoves();
  if (!moves.length) { flashHint('Play some moves first'); return; }

  const btn = $('analyzeGameBtn');
  if (btn) { btn.disabled = true; btn.innerHTML = '<svg class="ico" aria-hidden="true"><use href="#i-zap"/></svg> Analyzing…'; }
  batchAnalyzing = true;
  const token = ++pendingBatchToken;

  const depth = Math.max(6, Math.min(12, analyzeDepth));
  const g = new Chess();
  const evals = [];
  evals.push(scoreToWhiteCp(await evalFenWithLite(g.fen(), depth), g.turn()));

  for (let i = 0; i < moves.length; i++) {
    if (token !== pendingBatchToken) return;
    g.move(moves[i]);
    const res = await evalFenWithLite(g.fen(), depth);
    evals.push(scoreToWhiteCp(res, g.turn()));
    if (btn) btn.innerHTML = '<svg class="ico" aria-hidden="true"><use href="#i-zap"/></svg> Analyzing ' + (i + 1) + '/' + moves.length + '…';
  }

  // Feed white-centric evaluations to the evaluation graph for every ply
  evalByPly = {};
  evals.forEach((v, i) => { evalByPly[i] = v; });
  renderEvalGraph();

  perMoveAnalysis = {};
  let whiteCplSum = 0, blackCplSum = 0, whiteMoves = 0, blackMoves = 0;
  let whiteBlunders = 0, blackBlunders = 0;
  for (let i = 0; i < moves.length; i++) {
    const moverColor = i % 2 === 0 ? 'w' : 'b';
    const before = evals[i]; // white-centric cp
    const after = evals[i + 1];
    // perspective of mover
    const beforeMover = moverColor === 'w' ? before : -before;
    const afterMover = moverColor === 'w' ? after : -after;
    const cpl = Math.max(0, beforeMover - afterMover);
    let tag = '', badgeClass = '';
    if (cpl <= 15) { tag = '★'; badgeClass = 'badge-best'; }
    else if (cpl <= 45) { tag = '!'; badgeClass = 'badge-good'; }
    else if (cpl <= 100) { tag = '?!'; badgeClass = 'badge-inaccuracy'; }
    else if (cpl <= 250) { tag = '?'; badgeClass = 'badge-mistake'; }
    else { tag = '??'; badgeClass = 'badge-blunder'; }

    perMoveAnalysis[i] = { cpl, tag, badgeClass };
    if (moverColor === 'w') { whiteCplSum += cpl; whiteMoves++; if (cpl > 250) whiteBlunders++; }
    else { blackCplSum += cpl; blackMoves++; if (cpl > 250) blackBlunders++; }
  }

  const avgW = whiteMoves ? whiteCplSum / whiteMoves : 0;
  const avgB = blackMoves ? blackCplSum / blackMoves : 0;
  const accW = Math.max(0, Math.min(100, 100 - avgW / 3.2));
  const accB = Math.max(0, Math.min(100, 100 - avgB / 3.2));

  const summary = $('analysisSummary');
  if (summary) {
    summary.style.display = 'block';
    summary.innerHTML = `
      <div class="acc-row"><span class="lbl">White</span><span class="acc-bar"><i style="width:${accW.toFixed(1)}%"></i></span><span class="val">${accW.toFixed(1)}%</span></div>
      <div class="acc-row"><span class="lbl">Black</span><span class="acc-bar"><i style="width:${accB.toFixed(1)}%"></i></span><span class="val">${accB.toFixed(1)}%</span></div>
      <div class="acc-sub">Blunders — White: <span class="blun">${whiteBlunders}</span> · Black: <span class="blun">${blackBlunders}</span></div>
      <div class="acc-sub">Depth ${depth} · tags added to moves, graph &amp; PGN</div>
    `;
  }
  renderMoves();
  saveSession();

  batchAnalyzing = false;
  evalResolver = null;
  if (btn) { btn.disabled = false; btn.innerHTML = '<svg class="ico" aria-hidden="true"><use href="#i-zap"/></svg> Analyze full game'; }
  refreshAnalysis();
  flashHint('Game analyzed — tags added to moves');
}

function scoreToWhiteCp(res, sideToMove) {
  let cp = res.cp;
  if (res.mate) cp = res.mate > 0 ? 1000 : -1000;
  return sideToMove === 'w' ? cp : -cp;
}

// ---------- Tabs ----------
function switchTab(name) {
  activeTab = name;
  document.querySelectorAll('.side-tabs button').forEach(b => {
    const on = b.dataset.tab === name;
    b.classList.toggle('active', on);
    b.setAttribute('aria-selected', String(on));
  });
  document.querySelectorAll('.tab-panel').forEach(p => p.classList.toggle('active', p.dataset.panel === name));
}

document.querySelectorAll('.side-tabs button').forEach(b => {
  b.onclick = () => switchTab(b.dataset.tab);
});

// ---------- Controls: theme, sound, etc. ----------
if ($('themeBtn')) $('themeBtn').onclick = () => {
  const root = document.documentElement;
  root.dataset.theme = root.dataset.theme === 'light' ? 'dark' : 'light';
  $('themeBtn').textContent = root.dataset.theme === 'light' ? '☾' : '☼';
  saveSettings();
};

if ($('soundBtn')) $('soundBtn').onclick = () => {
  soundEnabled = !soundEnabled;
  $('soundBtn').textContent = soundEnabled ? '♫' : '♩';
  $('soundBtn').setAttribute('aria-pressed', String(soundEnabled));
  if (soundEnabled) { playSound('move'); audio(); }
  saveSettings();
};

// Tool buttons (inline + drawer)
document.querySelectorAll('[data-tool]').forEach(b => b.onclick = () => setTool(b.dataset.tool));

if ($('evalToggle')) $('evalToggle').onclick = () => {
  const w = $('evalWrap');
  const show = w.style.display === 'none';
  w.style.display = show ? '' : 'none';
  $('evalToggle').setAttribute('aria-pressed', String(show));
  if ($('evalToggle2')) $('evalToggle2').textContent = show ? 'Hide eval bar' : 'Show eval bar';
};
if ($('evalToggle2')) $('evalToggle2').onclick = () => $('evalToggle').click();

// Left command rail collapse
function applyRailState() {
  const app = $('app');
  if (app) app.classList.toggle('rail-collapsed', railCollapsed);
  const btn = $('railToggle');
  if (btn) {
    btn.setAttribute('aria-expanded', String(!railCollapsed));
    btn.setAttribute('aria-label', railCollapsed ? 'Expand sidebar' : 'Collapse sidebar');
    btn.title = railCollapsed ? 'Expand sidebar' : 'Collapse sidebar';
  }
}
if ($('railToggle')) $('railToggle').onclick = () => {
  railCollapsed = !railCollapsed;
  applyRailState();
  saveSettings();
};

// Evaluation display mode (centipawns / win probability)
function applyEvalModeUI() {
  document.querySelectorAll('#evalModeSeg button').forEach(b => b.classList.toggle('active', b.dataset.value === evalMode));
  updateEval(latestEval, latestDepth, latestMate);
  renderEvalGraph();
}
function setEvalMode(mode) {
  evalMode = mode === 'win' ? 'win' : 'cp';
  applyEvalModeUI();
  saveSettings();
  flashHint(evalMode === 'win' ? 'Evaluation shown as win probability' : 'Evaluation shown in centipawns');
}
document.querySelectorAll('#evalModeSeg button').forEach(b => {
  b.onclick = () => setEvalMode(b.dataset.value);
});
if ($('evalWrap')) {
  $('evalWrap').title = 'Evaluation bar — click to switch centipawns / win probability';
  $('evalWrap').addEventListener('click', () => setEvalMode(evalMode === 'win' ? 'cp' : 'win'));
  $('evalWrap').addEventListener('keydown', e => {
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setEvalMode(evalMode === 'win' ? 'cp' : 'win'); }
  });
}

// Shortcuts modal + backdrop dismissal for dismissible modals
if ($('shortcutsBtn')) $('shortcutsBtn').onclick = () => $('shortcutsModal').classList.add('open');
if ($('closeShortcuts')) $('closeShortcuts').onclick = () => $('shortcutsModal').classList.remove('open');
['shortcutsModal', 'importModal'].forEach(id => {
  const m = $(id);
  if (m) m.addEventListener('click', e => { if (e.target === m) m.classList.remove('open'); });
});

// Color picks (inline + drawer)
document.querySelectorAll('.colorpick').forEach(b => {
  b.style.setProperty('--mark-color', b.dataset.color);
  b.onclick = () => {
    markColor = b.dataset.color;
    const custom = $('markColorCustom');
    if (custom) custom.value = markColor;
    document.querySelectorAll('.colorpick').forEach(x => x.classList.toggle('active', x.dataset.color === markColor));
  };
});
if ($('markColorCustom')) $('markColorCustom').addEventListener('input', () => {
  markColor = $('markColorCustom').value;
  document.querySelectorAll('.colorpick').forEach(x => x.classList.remove('active'));
});
if ($('undoMarkBtn')) $('undoMarkBtn').onclick = undoLastMark;
if ($('testSoundBtn')) $('testSoundBtn').onclick = () => { audio(); playSound('move'); };

// Clear marks
function clearCurrentPlyMarks() {
  setCurrentMarks([]);
  flashHint('Annotations cleared for this position');
}
if ($('inlineClearMarks')) $('inlineClearMarks').onclick = clearCurrentPlyMarks;
if ($('drawerClearMarks')) $('drawerClearMarks').onclick = clearCurrentPlyMarks;
if ($('clearMarksDrawer')) $('clearMarksDrawer').onclick = () => {
  marksByPly = {};
  renderMarks();
  flashHint('All annotations cleared');
};
if ($('clearAllMarksBtn')) $('clearAllMarksBtn').onclick = () => {
  marksByPly = {};
  renderMarks();
  flashHint('All annotations cleared');
};

// Coords toggle
function syncCoordsUI() {
  if ($('coordsLabel')) $('coordsLabel').textContent = showCoords ? 'On' : 'Off';
  if ($('coordsToggle')) $('coordsToggle').setAttribute('aria-pressed', String(showCoords));
  document.querySelectorAll('#coordsSeg button').forEach(x => {
    if (x.dataset.value === 'on') x.classList.toggle('active', showCoords);
    else if (x.dataset.value === 'off') x.classList.toggle('active', !showCoords);
  });
}
if ($('coordsToggle')) $('coordsToggle').onclick = () => {
  showCoords = !showCoords;
  syncCoordsUI();
  renderBoard();
  saveSettings();
  flashHint(showCoords ? 'Coordinates on' : 'Coordinates off');
};
document.querySelectorAll('#coordsSeg button').forEach(b => {
  b.onclick = () => {
    showCoords = b.dataset.value === 'toggle' ? !showCoords : b.dataset.value === 'on';
    syncCoordsUI();
    renderBoard();
    saveSettings();
  };
});

// Board themes
document.querySelectorAll('#themePresets .theme-preset').forEach(b => {
  b.onclick = () => {
    boardLight = b.dataset.light;
    boardDark = b.dataset.dark;
    applyBoardColors();
    saveSettings();
  };
});
if ($('boardLightColor')) $('boardLightColor').addEventListener('input', () => {
  boardLight = $('boardLightColor').value;
  applyBoardColors();
  saveSettings();
});
if ($('boardDarkColor')) $('boardDarkColor').addEventListener('input', () => {
  boardDark = $('boardDarkColor').value;
  applyBoardColors();
  saveSettings();
});
if ($('resetBoardColors')) $('resetBoardColors').onclick = () => {
  boardLight = '#e8e8d8';
  boardDark = '#7d9875';
  applyBoardColors();
  saveSettings();
};

// Analysis drawer open/close
if ($('annotateBtn')) $('annotateBtn').onclick = () => {
  const d = $('annotationDrawer');
  d.classList.add('open');
  d.setAttribute('aria-hidden', 'false');
};
if ($('closeAnnotations')) $('closeAnnotations').onclick = () => {
  const d = $('annotationDrawer');
  d.classList.remove('open');
  d.setAttribute('aria-hidden', 'true');
  setTool('move');
};
if ($('drawerCloseMove')) $('drawerCloseMove').onclick = () => {
  $('annotationDrawer').classList.remove('open');
  $('annotationDrawer').setAttribute('aria-hidden', 'true');
  setTool('move');
};

// Depth & volume sliders
if ($('analysisDepth')) $('analysisDepth').addEventListener('input', () => {
  analyzeDepth = Number($('analysisDepth').value);
  if ($('depthLabel')) $('depthLabel').textContent = analyzeDepth;
  saveSettings();
  refreshAnalysis();
});
if ($('soundVolume')) $('soundVolume').addEventListener('input', () => {
  soundVolume = Number($('soundVolume').value);
  if ($('volLabel')) $('volLabel').textContent = soundVolume + '%';
  saveSettings();
});

// Flip
if ($('flipBtn')) $('flipBtn').onclick = () => {
  orientation = orientation === 'w' ? 'b' : 'w';
  renderBoard();
  renderClocks();
};

// Hint
if ($('hintBtn')) $('hintBtn').onclick = () => {
  if (!analysisEngine || !analysisReady) { flashHint('Analysis engine not ready'); return; }
  const target = displayGame();
  if (target.game_over()) { flashHint('Game is over'); return; }
  hintPending = true;
  hintResolver = uci => {
    if (uci) {
      const from = uci.slice(0, 2), to = uci.slice(2, 4);
      const arr = currentMarks().slice();
      arr.push({ type: 'arrow', from, to, color: '#e6c77b' });
      setCurrentMarks(arr);
      flashHint('Hint: ' + from + ' → ' + to);
    } else flashHint('No hint available');
  };
  analysisEngine.postMessage('stop');
  analysisEngine.postMessage('position fen ' + target.fen());
  analysisEngine.postMessage('go movetime 700');
};

// Elo / Time controls
if ($('elo')) $('elo').onchange = () => {
  if ($('eloLabel')) $('eloLabel').textContent = $('elo').value + ' Elo';
  configureStrength(Number($('elo').value));
  saveSettings();
  renderInfo();
};
if ($('time')) $('time').onchange = () => saveSettings();

// Side selector
document.querySelectorAll('#sideSeg button').forEach(b => b.onclick = () => {
  document.querySelectorAll('#sideSeg button').forEach(x => x.classList.toggle('active', x === b));
});

// ---------- Game setup ----------
function setRailLabel(id, text) {
  const b = $(id);
  if (!b) return;
  const label = b.querySelector('.rail-label');
  if (label) label.textContent = text; else b.textContent = text;
}
function setResignUI(resigned) {
  const b = $('resignBtn');
  if (!b) return;
  b.disabled = !!resigned;
  setRailLabel('resignBtn', resigned ? 'Resigned' : 'Resign');
}
function setPauseUI() {
  const b = $('pauseClockBtn');
  if (!b) return;
  const glyph = b.querySelector('.rail-glyph');
  if (glyph) glyph.textContent = clockPaused ? '▶' : '⏸';
  setRailLabel('pauseClockBtn', clockPaused ? 'Resume' : 'Pause');
  b.classList.toggle('active', clockPaused && gameStarted);
  b.setAttribute('aria-pressed', String(clockPaused));
}
function setupGame(side) {
  playSound('start');
  human = side === 'random' ? (Math.random() < .5 ? 'w' : 'b') : side === 'white' ? 'w' : 'b';
  orientation = human;
  game = new Chess();
  history = []; marksByPly = {}; selected = null; legal = []; lastMove = null;
  viewPly = 0; reviewMode = false; gameStarted = true; thinking = false; searching = false;
  gameResult = '*'; endReason = '';
  perMoveAnalysis = {};
  evalByPly = {}; focusedSq = null;
  if ($('analysisSummary')) $('analysisSummary').style.display = 'none';
  setResignUI(false);
  clockArmed = false; clockPaused = false; premove = null;
  clockMode = $('time').value;
  const parts = clockMode.split('+');
  clocks = { w: parts[0] === 'none' ? 0 : Number(parts[0]), b: parts[0] === 'none' ? 0 : Number(parts[0]) };
  increment = Number(parts[1] || 0);
  stopClock();
  renderClocks();
  renderBoard();
  renderMoves();
  if ($('engineStatus')) $('engineStatus').textContent = engineReady ? 'READY' : stockfish ? 'LOADING' : 'FALLBACK';
  if ($('notes')) $('notes').value = '';
  if ($('pauseClockBtn')) $('pauseClockBtn').style.display = clockMode === 'none' ? 'none' : 'inline-flex';
  setPauseUI();
  switchTab('moves');
  refreshAnalysis();
  if (human === 'b') setTimeout(computerMove, 250);
  saveSession();
}
if ($('startBtn')) $('startBtn').onclick = () => setupGame(document.querySelector('#sideSeg button.active').dataset.value);
if ($('newBtn')) $('newBtn').onclick = () => setupGame(document.querySelector('#sideSeg button.active').dataset.value);

// ---------- Clocks ----------
function stopClock() { if (timer) clearInterval(timer); timer = null; }
function startClock() {
  lastTick = Date.now();
  renderClocks();
  if (clockMode === 'none' || !clockArmed || clockPaused) return;
  timer = setInterval(() => {
    if (!gameStarted || game.game_over() || !clockArmed || clockPaused) { lastTick = Date.now(); return; }
    const now = Date.now(), dt = (now - lastTick) / 1000;
    lastTick = now;
    const side = game.turn();
    clocks[side] = Math.max(0, clocks[side] - dt);
    renderClocks();
    if (clocks[side] <= 0) {
      playSound('timeover');
      gameStarted = false;
      stopClock();
      if ($('turnLabel')) $('turnLabel').textContent = (side === 'w' ? 'White' : 'Black') + ' ran out of time';
      gameResult = side === 'w' ? '0-1' : '1-0';
      if ($('engineStatus')) $('engineStatus').textContent = 'TIME';
      announce((side === 'w' ? 'White' : 'Black') + ' ran out of time');
      renderInfo();
      saveSession();
    }
  }, 100);
}
function armClock() {
  if (clockMode === 'none' || clockArmed || clockPaused) return;
  clockArmed = true;
  lastTick = Date.now();
  if (!timer) startClock();
  renderClocks();
}
function renderClocks() {
  const topEl = $('topClock'), bottomEl = $('bottomClock');
  if (!topEl || !bottomEl) return;
  const topSide = orientation === 'w' ? 'b' : 'w', bottomSide = orientation === 'w' ? 'w' : 'b';
  topEl.textContent = formatTime(clocks[topSide]);
  bottomEl.textContent = formatTime(clocks[bottomSide]);
  topEl.classList.toggle('active', game.turn() === topSide && gameStarted && clockArmed && !clockPaused);
  bottomEl.classList.toggle('active', game.turn() === bottomSide && gameStarted && clockArmed && !clockPaused);
  topEl.classList.toggle('low-time', clockMode !== 'none' && clocks[topSide] > 0 && clocks[topSide] <= 30);
  bottomEl.classList.toggle('low-time', clockMode !== 'none' && clocks[bottomSide] > 0 && clocks[bottomSide] <= 30);
  topEl.classList.toggle('paused', clockPaused && gameStarted);
  bottomEl.classList.toggle('paused', clockPaused && gameStarted);
}
function formatTime(t) {
  if (clockMode === 'none') return '∞';
  t = Math.ceil(t);
  return Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0');
}
if ($('pauseClockBtn')) $('pauseClockBtn').onclick = () => {
  if (!gameStarted || clockMode === 'none') return;
  clockPaused = !clockPaused;
  if (clockPaused) {
    stopClock();
  } else {
    lastTick = Date.now();
    if (clockArmed && !timer) startClock();
  }
  setPauseUI();
  renderClocks();
  flashHint(clockPaused ? 'Clock paused' : 'Clock resumed');
};

// ---------- Draw offer ----------
if ($('drawOfferBtn')) $('drawOfferBtn').onclick = async () => {
  if (!gameStarted || game.game_over()) return;
  if (!confirm('Offer a draw to Stockfish?')) return;
  let evalCp = latestEval;
  if (analysisEngine && analysisReady) {
    batchAnalyzing = true;
    const res = await evalFenWithLite(game.fen(), Math.min(10, analyzeDepth));
    batchAnalyzing = false;
    evalCp = scoreToWhiteCp(res, game.turn());
    refreshAnalysis();
  }
  const abs = Math.abs(evalCp);
  const insufficient = (typeof game.insufficient_material === 'function' && game.insufficient_material());
  const repetition = (typeof game.in_threefold_repetition === 'function' && game.in_threefold_repetition());
  if (abs <= 80 || insufficient || repetition) {
    gameStarted = false;
    gameResult = '1/2-1/2';
    endReason = 'DRAW AGREED — Stockfish accepted draw offer';
    stopClock();
    if ($('turnLabel')) $('turnLabel').textContent = endReason;
    if ($('engineStatus')) $('engineStatus').textContent = 'DRAW';
    announce('Draw agreed.');
    renderInfo();
    renderClocks();
    saveSession();
  } else {
    playSound('illegal');
    const sideBetter = evalCp > 0 ? 'White' : 'Black';
    flashHint(`Stockfish declines draw (${sideBetter} ${(abs / 100).toFixed(2)} better)`);
  }
};

// ---------- Undo / Nav ----------
if ($('undoBtn')) $('undoBtn').onclick = () => {
  if (thinking || !gameStarted) return;
  if (game.history().length) {
    game.undo();
    if (game.turn() !== human && game.history().length) game.undo();
    history = liveMoves();
    viewPly = history.length; reviewMode = false;
    lastMove = history.length ? { from: history[history.length - 1].from, to: history[history.length - 1].to } : null;
    selected = null; legal = [];
    perMoveAnalysis = {};
    Object.keys(evalByPly).forEach(k => { if (Number(k) > history.length) delete evalByPly[k]; });
    if ($('analysisSummary')) $('analysisSummary').style.display = 'none';
    renderBoard(); renderMoves(); refreshAnalysis(); renderClocks(); renderInfo();
    saveSession();
  }
};
if ($('firstMove')) $('firstMove').onclick = () => navigateTo(0);
if ($('prevMove')) $('prevMove').onclick = () => navigateTo((reviewMode ? viewPly : liveMoves().length) - 1);
if ($('nextMove')) $('nextMove').onclick = () => navigateTo((reviewMode ? viewPly : liveMoves().length) + 1);
if ($('lastMove')) $('lastMove').onclick = () => navigateTo(liveMoves().length);
if ($('clearNotes')) $('clearNotes').onclick = () => { $('notes').value = ''; saveSession(); };
if ($('notes')) $('notes').addEventListener('input', () => { clearTimeout(saveSession._t); saveSession._t = setTimeout(saveSession, 600); });

// ---------- Clipboard & download ----------
async function copyText(text) {
  try {
    if (navigator.clipboard && window.isSecureContext) { await navigator.clipboard.writeText(text); return true; }
  } catch (e) { /* fallback */ }
  const ta = document.createElement('textarea');
  ta.value = text;
  ta.setAttribute('readonly', '');
  ta.style.position = 'fixed';
  ta.style.opacity = '0';
  ta.style.left = '-9999px';
  document.body.appendChild(ta);
  ta.select();
  ta.setSelectionRange(0, ta.value.length);
  let ok = false;
  try { ok = document.execCommand('copy'); } catch (_) {}
  ta.remove();
  return ok;
}
function downloadFile(filename, text, mime = 'text/plain') {
  const blob = new Blob([text], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}
function showCopyResult(btn, ok, label) {
  if (!btn) return;
  const old = btn.innerHTML || btn.textContent;
  btn.textContent = ok ? '✓ Copied' : '✗ Failed';
  btn.style.borderColor = ok ? 'var(--accent)' : '#d97979';
  setTimeout(() => { btn.innerHTML = old; btn.style.borderColor = ''; }, 1400);
}

// ---------- Export position as PNG ----------
function hexToRgb(hex) {
  let h = String(hex || '').replace('#', '');
  if (h.length === 3) h = h.split('').map(ch => ch + ch).join('');
  if (h.length !== 6) return { r: 120, g: 140, b: 110 };
  return { r: parseInt(h.slice(0, 2), 16), g: parseInt(h.slice(2, 4), 16), b: parseInt(h.slice(4, 6), 16) };
}
function isLightHex(hex) {
  const { r, g, b } = hexToRgb(hex);
  return (0.299 * r + 0.587 * g + 0.114 * b) > 150;
}
function loadPieceImage(src) {
  return new Promise(resolve => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}
async function exportPositionPng() {
  const btn = $('exportPngBtn');
  if (btn) btn.disabled = true;
  try {
    const dg = displayGame();
    const rows = dg.board();
    const marks = currentMarks();
    const light = isLightHex(document.documentElement.dataset.theme === 'light' ? '#eef0e8' : '#141915');
    const bg = light ? '#eef0e8' : '#0e120f';
    const panel = light ? '#ffffff' : '#161c17';
    const line = light ? '#d9e0d2' : '#2a332a';
    const text = light ? '#1b2419' : '#eef2e9';
    const muted = light ? '#657162' : '#96a193';
    const accent = light ? '#4e7d1a' : '#c8f169';
    const W = 960, pad = 40, topH = 62, square = 110, boardPx = square * 8, boardX = pad, boardY = pad + topH;
    const footerH = 86, H = boardY + boardPx + footerH + pad - 8;
    const canvas = document.createElement('canvas');
    canvas.width = W; canvas.height = H;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas unavailable');

    // Background
    ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = panel;
    const rr = (x, y, w, h, r) => { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); };
    rr(boardX - 8, boardY - 8, boardPx + 16, boardPx + 16, 16); ctx.fill();
    ctx.strokeStyle = line; ctx.lineWidth = 1.5; ctx.stroke();

    // Top player strip
    const topSide = orientation === 'w' ? 'b' : 'w';
    const bottomSide = orientation;
    const sideLabel = c => c === 'w' ? 'White' : 'Black';
    const topIsHuman = topSide === human;
    const bottomIsHuman = bottomSide === human;
    ctx.textBaseline = 'middle';
    ctx.fillStyle = text; ctx.font = '700 22px "DM Sans", "Segoe UI", sans-serif'; ctx.textAlign = 'left';
    ctx.fillText((topIsHuman ? 'You' : 'Computer') + ' · ' + sideLabel(topSide), boardX, pad + 20);
    ctx.fillStyle = muted; ctx.font = '500 15px "DM Sans", "Segoe UI", sans-serif';
    const topDetail = topIsHuman ? 'Human player' : 'Stockfish · ' + ($('elo') ? $('elo').value : '1200') + ' Elo';
    ctx.fillText(topDetail, boardX, pad + 44);
    ctx.textAlign = 'right'; ctx.fillStyle = text; ctx.font = '600 22px "DM Mono", Consolas, monospace';
    const topClock = $('topClock') ? $('topClock').textContent : '';
    ctx.fillText(topClock, boardX + boardPx, pad + 30);

    // Squares
    for (let vr = 0; vr < 8; vr++) for (let vc = 0; vc < 8; vc++) {
      const r = orientation === 'w' ? vr : 7 - vr;
      const c = orientation === 'w' ? vc : 7 - vc;
      const sx = boardX + vc * square, sy = boardY + vr * square;
      const isLight = (r + c) % 2 === 0;
      ctx.fillStyle = isLight ? boardLight : boardDark;
      ctx.fillRect(sx, sy, square, square);
    }
    // Last-move highlight
    if (lastMove) {
      const hl = ['from', 'to'];
      for (const key of hl) {
        const pos = parseSq(lastMove[key]);
        const vr = orientation === 'w' ? pos.r : 7 - pos.r;
        const vc = orientation === 'w' ? pos.c : 7 - pos.c;
        ctx.fillStyle = accent; ctx.globalAlpha = 0.34;
        ctx.fillRect(boardX + vc * square, boardY + vr * square, square, square);
        ctx.globalAlpha = 1;
      }
    }
    // Coordinates
    if (showCoords) {
      ctx.font = '700 13px "DM Mono", Consolas, monospace'; ctx.textBaseline = 'alphabetic';
      for (let vr = 0; vr < 8; vr++) for (let vc = 0; vc < 8; vc++) {
        const r = orientation === 'w' ? vr : 7 - vr;
        const c = orientation === 'w' ? vc : 7 - vc;
        const sx = boardX + vc * square, sy = boardY + vr * square;
        const sqLight = (r + c) % 2 === 0;
        ctx.fillStyle = sqLight ? 'rgba(30,42,26,0.62)' : 'rgba(255,255,248,0.8)';
        ctx.textAlign = 'right';
        if (vr === 7) ctx.fillText(String.fromCharCode(97 + c), sx + square - 7, sy + square - 7);
        ctx.textAlign = 'left';
        if (vc === 0) ctx.fillText(String(8 - r), sx + 7, sy + 18);
      }
    }
    // Pieces
    ctx.textBaseline = 'middle';
    const needed = [];
    for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) {
      const p = rows[r][c];
      if (!p) continue;
      const vr = orientation === 'w' ? r : 7 - r;
      const vc = orientation === 'w' ? c : 7 - c;
      const file = pieceFiles[p.type] + '-' + p.color + '.svg';
      needed.push({ p, vr, vc, file });
    }
    const uniqueFiles = [...new Set(needed.map(n => n.file))];
    const imgs = await Promise.all(uniqueFiles.map(f => loadPieceImage(new URL('icons/' + f, document.baseURI).href)));
    const imgMap = {}; uniqueFiles.forEach((f, i) => { imgMap[f] = imgs[i]; });
    const margin = square * 0.07;
    for (const n of needed) {
      const sx = boardX + n.vc * square, sy = boardY + n.vr * square;
      const img = imgMap[n.file];
      if (img && img.naturalWidth) {
        ctx.drawImage(img, sx + margin, sy + margin, square - margin * 2, square - margin * 2);
      } else {
        const glyph = pieceFallback[n.p.color + n.p.type] || '';
        ctx.font = '700 ' + Math.round(square * 0.7) + 'px "DejaVu Sans", "Segoe UI Symbol", serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = n.p.color === 'w' ? '#fffef7' : '#171c18';
        ctx.strokeStyle = n.p.color === 'w' ? '#22281f' : '#fff9e8';
        ctx.lineWidth = 3;
        ctx.strokeText(glyph, sx + square / 2, sy + square / 2);
        ctx.fillText(glyph, sx + square / 2, sy + square / 2);
      }
    }
    // Annotations (clipped to board)
    const mScale = square / 100;
    const px = sq => {
      const pos = parseSq(sq);
      const vr = orientation === 'w' ? pos.r : 7 - pos.r;
      const vc = orientation === 'w' ? pos.c : 7 - pos.c;
      return { x: boardX + (vc + 0.5) * square, y: boardY + (vr + 0.5) * square };
    };
    ctx.save();
    ctx.beginPath(); ctx.rect(boardX, boardY, boardPx, boardPx); ctx.clip();
    for (const m of marks) {
      const col = m.color || markColor;
      ctx.strokeStyle = col; ctx.fillStyle = col; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      if (m.type === 'highlight' && m.sq) {
        const p = px(m.sq);
        ctx.globalAlpha = 0.42;
        ctx.fillRect(p.x - 49 * mScale, p.y - 49 * mScale, 98 * mScale, 98 * mScale);
        ctx.globalAlpha = 1;
      } else if (m.type === 'circle' && m.sq) {
        const p = px(m.sq);
        ctx.beginPath(); ctx.arc(p.x, p.y, 39 * mScale, 0, Math.PI * 2);
        ctx.lineWidth = 9 * mScale; ctx.stroke();
      } else if (m.type === 'cross' && m.sq) {
        const p = px(m.sq), o = 27 * mScale;
        ctx.lineWidth = 11 * mScale;
        ctx.beginPath(); ctx.moveTo(p.x - o, p.y - o); ctx.lineTo(p.x + o, p.y + o); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(p.x - o, p.y + o); ctx.lineTo(p.x + o, p.y - o); ctx.stroke();
      } else if (m.type === 'arrow' && m.from && m.to) {
        const p1 = px(m.from), p2 = px(m.to);
        const dx = p2.x - p1.x, dy = p2.y - p1.y, len = Math.hypot(dx, dy);
        if (len < 1) continue;
        const ux = dx / len, uy = dy / len;
        ctx.globalAlpha = 0.9; ctx.lineWidth = 11 * mScale;
        ctx.beginPath(); ctx.moveTo(p1.x, p1.y); ctx.lineTo(p2.x - ux * 18 * mScale, p2.y - uy * 18 * mScale); ctx.stroke();
        ctx.globalAlpha = 1; ctx.beginPath();
        ctx.moveTo(p2.x, p2.y);
        ctx.lineTo(p2.x - ux * 30 * mScale - uy * 14 * mScale, p2.y - uy * 30 * mScale + ux * 14 * mScale);
        ctx.lineTo(p2.x - ux * 30 * mScale + uy * 14 * mScale, p2.y - uy * 30 * mScale - ux * 14 * mScale);
        ctx.closePath(); ctx.fill();
      } else if (m.type === 'draw' && m.points && m.points.length > 1) {
        ctx.globalAlpha = 0.92; ctx.lineWidth = 8 * mScale;
        ctx.beginPath();
        m.points.forEach((pt, i) => {
          const X = boardX + (pt.x / 800) * boardPx, Y = boardY + (pt.y / 800) * boardPx;
          if (i === 0) ctx.moveTo(X, Y); else ctx.lineTo(X, Y);
        });
        ctx.stroke(); ctx.globalAlpha = 1;
      }
    }
    ctx.restore();

    // Bottom strip
    const footY = boardY + boardPx + 28;
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillStyle = text; ctx.font = '700 21px "DM Sans", "Segoe UI", sans-serif';
    const turnText = $('turnLabel') ? $('turnLabel').textContent : '';
    ctx.fillText(turnText, boardX, footY + 4);
    ctx.fillStyle = muted; ctx.font = '500 15px "DM Sans", "Segoe UI", sans-serif';
    const opening = $('openingName') ? $('openingName').textContent : '';
    if (opening) ctx.fillText(opening, boardX, footY + 32);
    ctx.textAlign = 'right'; ctx.fillStyle = accent; ctx.font = '700 16px "Manrope", "Segoe UI", sans-serif';
    ctx.fillText('quiet square / studio', boardX + boardPx, footY + 8);
    ctx.fillStyle = muted; ctx.font = '600 12px "DM Mono", Consolas, monospace';
    ctx.fillText((bottomIsHuman ? 'You' : 'Computer') + ' · ' + sideLabel(bottomSide) + '  ·  local & private', boardX + boardPx, footY + 30);

    const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
    if (!blob) throw new Error('PNG encoding failed');
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'quiet-square-position-' + Date.now() + '.png';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
    flashHint('Position exported as PNG');
  } catch (err) {
    console.warn('Quiet Square: PNG export failed', err);
    flashHint('Could not export PNG');
  } finally {
    if (btn) btn.disabled = false;
  }
}
if ($('exportPngBtn')) $('exportPngBtn').onclick = exportPositionPng;

// ---------- PGN ----------
function buildPGNString(opts = {}) {
  const moves = liveMoves();
  let result = gameResult || '*';
  if (game.in_checkmate()) result = game.turn() === 'w' ? '0-1' : '1-0';
  else if (game.in_draw()) result = '1/2-1/2';
  const now = new Date();
  const dateTag = [now.getUTCFullYear(), String(now.getUTCMonth() + 1).padStart(2, '0'), String(now.getUTCDate()).padStart(2, '0')].join('.');
  const timeTag = [now.getUTCHours(), now.getUTCMinutes(), now.getUTCSeconds()].map(v => String(v).padStart(2, '0')).join(':');
  const esc = v => String(v ?? '').replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/[\r\n]/g, ' ');
  const termination = endReason.includes('resignation') ? (human === 'w' ? 'White resigned' : 'Black resigned')
    : endReason.includes('DRAW') ? 'Draw agreed'
    : game.in_checkmate() ? (result === '1-0' ? 'White won by checkmate' : 'Black won by checkmate')
    : game.in_draw() ? 'Draw' : result !== '*' ? 'Game ended' : 'Unterminated';
  const whiteName = human === 'w' ? 'Human' : 'Stockfish 19';
  const blackName = human === 'b' ? 'Human' : 'Stockfish 19';
  const tags = [
    ['Event', 'Live Chess'], ['Site', 'Quiet Square Chess Studio'], ['Date', dateTag], ['Round', '-'],
    ['White', whiteName], ['Black', blackName], ['Result', result],
    ['Timezone', 'UTC'], ['UTCDate', dateTag], ['UTCTime', timeTag],
    ['WhiteElo', human === 'w' ? '?' : String($('elo').value)],
    ['BlackElo', human === 'b' ? '?' : String($('elo').value)],
    ['TimeControl', String(clockMode || 600)],
    ['Termination', termination]
  ];
  let out = tags.map(([k, v]) => `[${k} "${esc(v)}"]`).join('\n') + '\n\n';
  const tokens = [];
  for (let i = 0; i < moves.length; i += 2) {
    tokens.push((Math.floor(i / 2) + 1) + '.', moves[i].san);
    if (moves[i + 1]) tokens.push(moves[i + 1].san);
  }
  tokens.push(result);
  let lines = [], line = '';
  for (const token of tokens) {
    if (line && (line + ' ' + token).length > 80) { lines.push(line); line = token; }
    else line += (line ? ' ' : '') + token;
  }
  if (line) lines.push(line);
  const note = $('notes') ? $('notes').value.trim() : '';
  if (note && opts.includeNotes !== false) {
    lines.push('', '{ Notes: ' + note.replace(/[{}]/g, '').replace(/[\r\n]+/g, ' ') + ' }');
  }
  // Attach analysis comments if present
  if (Object.keys(perMoveAnalysis).length) {
    const comments = Object.entries(perMoveAnalysis)
      .filter(([, a]) => a.cpl > 45)
      .map(([ply, a]) => `ply ${Number(ply) + 1}: ${a.tag} (${a.cpl}cp)`).join('; ');
    if (comments) lines.push('', '{ Analysis: ' + comments + ' }');
  }
  return out + lines.join('\n') + '\n';
}

if ($('fenBtn')) $('fenBtn').onclick = async () => {
  const target = displayGame();
  const ok = await copyText(target.fen());
  showCopyResult($('fenBtn'), ok, 'FEN');
};
if ($('pgnBtn')) $('pgnBtn').onclick = async () => {
  const ok = await copyText(buildPGNString());
  showCopyResult($('pgnBtn'), ok, 'PGN');
};
if ($('downloadPgnBtn')) $('downloadPgnBtn').onclick = () => {
  downloadFile('quiet-square-' + Date.now() + '.pgn', buildPGNString(), 'application/x-chess-pgn');
  flashHint('PGN downloaded');
};
if ($('downloadFenBtn')) $('downloadFenBtn').onclick = () => {
  downloadFile('quiet-square-' + Date.now() + '.fen', displayGame().fen(), 'text/plain');
  flashHint('FEN downloaded');
};

// ---------- Share link ----------
async function copyShareLink() {
  const moves = liveMoves();
  let hash = '';
  if (moves.length) {
    const pgn = buildPGNString({ includeNotes: true });
    hash = '#pgn=' + encodeURIComponent(pgn);
  } else {
    hash = '#fen=' + encodeURIComponent(displayGame().fen());
  }
  const url = location.origin + location.pathname + hash;
  try {
    history.replaceState(null, '', hash);
  } catch (_) {}
  const ok = await copyText(url);
  flashHint(ok ? 'Share link copied to clipboard' : 'Could not copy link');
}
if ($('copyLinkBtn')) $('copyLinkBtn').onclick = copyShareLink;
if ($('copyLinkBtn2')) $('copyLinkBtn2').onclick = copyShareLink;

function checkHashOnLoad() {
  const h = location.hash || '';
  try {
    if (h.startsWith('#fen=')) {
      const fen = decodeURIComponent(h.slice(5));
      const g = new Chess(fen);
      loadImportedGame(g, 'fen');
    } else if (h.startsWith('#pgn=')) {
      const pgn = decodeURIComponent(h.slice(5));
      const g = new Chess();
      g.load_pgn(pgn);
      if (g.history().length) loadImportedGame(g, 'pgn');
    }
  } catch (e) { console.warn('Quiet Square: invalid share link', e); }
}

// ---------- Saved games ----------
function getSavedGames() {
  try { return JSON.parse(localStorage.getItem(SAVED_GAMES_KEY) || '[]'); } catch (_) { return []; }
}
function setSavedGames(arr) {
  try { localStorage.setItem(SAVED_GAMES_KEY, JSON.stringify(arr)); } catch (_) {}
}
function renderSavedGames() {
  const el = $('savedGamesList');
  if (!el) return;
  const arr = getSavedGames();
  if (!arr.length) {
    el.innerHTML = '<div class="empty" style="padding:10px 4px">No saved games yet.</div>';
    return;
  }
  el.innerHTML = '';
  for (const g of arr.slice().reverse()) {
    const item = document.createElement('div');
    item.className = 'saved-item';
    item.innerHTML = `
      <div class="saved-meta">
        <div class="saved-name">${g.name || 'Saved game'}</div>
        <div class="saved-sub">${new Date(g.savedAt).toLocaleString()} · ${g.movesCount || 0} ply</div>
      </div>
      <div class="saved-actions">
        <button class="secondary" data-load="${g.id}">Load</button>
        <button class="secondary" data-del="${g.id}">✕</button>
      </div>
    `;
    item.querySelector('[data-load]').onclick = () => {
      try {
        const cg = new Chess();
        cg.load_pgn(g.pgn);
        loadImportedGame(cg, 'pgn');
        switchTab('moves');
        flashHint('Loaded saved game');
      } catch (_) { flashHint('Could not load saved game'); }
    };
    item.querySelector('[data-del]').onclick = () => {
      setSavedGames(getSavedGames().filter(x => x.id !== g.id));
      renderSavedGames();
    };
    el.appendChild(item);
  }
}
if ($('saveGameBtn')) $('saveGameBtn').onclick = () => {
  if (!game.history().length) { flashHint('Nothing to save yet'); return; }
  const arr = getSavedGames();
  const label = (human === 'w' ? 'White' : 'Black') + ' vs ' + ($('elo').value) + ' · ' + (gameResult || '*');
  arr.push({
    id: 'g_' + Date.now(),
    name: label,
    savedAt: Date.now(),
    movesCount: game.history().length,
    pgn: buildPGNString({ includeNotes: true })
  });
  setSavedGames(arr);
  renderSavedGames();
  flashHint('Game saved locally');
};

// ---------- Resign ----------
if ($('resignBtn')) $('resignBtn').onclick = () => {
  if (!gameStarted || gameResult !== '*' || game.game_over()) return;
  if (!confirm('Resign this game?')) return;
  gameResult = human === 'w' ? '0-1' : '1-0';
  endReason = 'RESIGNED — ' + (human === 'w' ? 'Black' : 'White') + ' wins by resignation';
  gameStarted = false; thinking = false; searching = false; clockArmed = false;
  stopClock();
  if (stockfish) try { stockfish.postMessage('stop'); } catch (_) {}
  if (analysisEngine) try { analysisEngine.postMessage('stop'); } catch (_) {}
  if ($('engineStatus')) $('engineStatus').textContent = 'RESIGNED';
  setResignUI(true);
  announce('You resigned.');
  renderInfo(); renderClocks(); saveSession();
};

// ---------- Import ----------
function loadImportedGame(g, type) {
  game = g;
  history = liveMoves();
  marksByPly = {}; selected = null; legal = []; premove = null;
  viewPly = history.length;
  reviewMode = type === 'pgn';
  gameStarted = type === 'fen';
  thinking = false; searching = false;
  gameResult = '*'; endReason = '';
  perMoveAnalysis = {};
  if ($('analysisSummary')) $('analysisSummary').style.display = 'none';
  evalByPly = {}; focusedSq = null;
  if (type === 'fen') {
    human = g.turn();
    orientation = human;
    lastMove = null;
  } else {
    lastMove = history.length ? { from: history[history.length - 1].from, to: history[history.length - 1].to } : null;
  }
  setResignUI(type !== 'fen');
  if ($('pauseClockBtn')) $('pauseClockBtn').style.display = 'none';
  stopClock();
  renderClocks();
  renderBoard();
  renderMoves();
  refreshAnalysis();
  announce(type === 'fen' ? 'Position loaded.' : 'Game loaded for review.');
}
if ($('importBtn')) $('importBtn').onclick = () => {
  $('importText').value = '';
  $('importError').textContent = '';
  $('importModal').classList.add('open');
  $('importText').focus();
};
if ($('closeImport')) $('closeImport').onclick = () => $('importModal').classList.remove('open');
if ($('importCancel')) $('importCancel').onclick = () => $('importModal').classList.remove('open');
if ($('importConfirm')) $('importConfirm').onclick = () => {
  const text = $('importText').value.trim();
  if (!text) { $('importError').textContent = 'Nothing to import.'; return; }
  // Try FEN
  if (text.includes('/') && text.split(/\s+/).length >= 4) {
    try {
      const g = new Chess(text);
      loadImportedGame(g, 'fen');
      $('importModal').classList.remove('open');
      switchTab('moves');
      return;
    } catch (_) {}
  }
  // Try PGN
  try {
    const g = new Chess();
    g.load_pgn(text);
    if (g.history().length > 0) {
      loadImportedGame(g, 'pgn');
      $('importModal').classList.remove('open');
      switchTab('moves');
      return;
    }
  } catch (_) {}
  $('importError').textContent = 'Could not parse as a valid FEN or PGN.';
};

// Drag and drop import
let dragCounter = 0;
window.addEventListener('dragenter', e => {
  e.preventDefault();
  dragCounter++;
  if ($('dropHint')) $('dropHint').classList.add('show');
});
window.addEventListener('dragover', e => e.preventDefault());
window.addEventListener('dragleave', e => {
  e.preventDefault();
  dragCounter--;
  if (dragCounter <= 0 && $('dropHint')) $('dropHint').classList.remove('show');
});
window.addEventListener('drop', e => {
  e.preventDefault();
  dragCounter = 0;
  if ($('dropHint')) $('dropHint').classList.remove('show');
  const file = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    const text = String(reader.result || '').trim();
    $('importText').value = text;
    if ($('importConfirm')) $('importConfirm').click();
  };
  reader.readAsText(file);
});

// ---------- Resume autosave ----------
if ($('resumeBtn')) $('resumeBtn').onclick = () => {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    if (!raw) return;
    const s = JSON.parse(raw);
    if (!s.pgn) return;
    const g = new Chess();
    g.load_pgn(s.pgn);
    if (!g.history().length) return;
    loadImportedGame(g, 'pgn');
    if ($('notes') && s.notes) $('notes').value = s.notes;
    if (s.clockMode && $('time')) $('time').value = s.clockMode;
    switchTab('moves');
    flashHint('Resumed last game');
  } catch (_) { flashHint('Could not resume session'); }
};

// ---------- Analyze button ----------
if ($('analyzeGameBtn')) $('analyzeGameBtn').onclick = analyzeFullGame;

// ---------- Keyboard shortcuts ----------
document.addEventListener('keydown', e => {
  const tag = e.target && e.target.tagName;
  if (e.key === 'Escape') {
    let handled = false;
    document.querySelectorAll('.modal-backdrop.open').forEach(m => {
      if (m.id !== 'promoteModal') { m.classList.remove('open'); handled = true; }
    });
    if (tool !== 'move') { setTool('move'); handled = true; }
    if (handled) e.preventDefault();
    return;
  }
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (e.target && e.target.isContentEditable)) return;
  if ((e.ctrlKey || e.metaKey) && !e.altKey && (e.key === 'z' || e.key === 'Z')) {
    if (e.shiftKey) return;
    e.preventDefault();
    undoLastMark();
    return;
  }
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (document.querySelector('.modal-backdrop.open')) return;
  switch (e.key) {
    case 'ArrowLeft': e.preventDefault(); navigateTo((reviewMode ? viewPly : liveMoves().length) - 1); break;
    case 'ArrowRight': e.preventDefault(); navigateTo((reviewMode ? viewPly : liveMoves().length) + 1); break;
    case 'Home': e.preventDefault(); navigateTo(0); break;
    case 'End': e.preventDefault(); navigateTo(liveMoves().length); break;
    case 'u': case 'U': e.preventDefault(); if ($('undoBtn')) $('undoBtn').click(); break;
    case 'f': case 'F': e.preventDefault(); if ($('flipBtn')) $('flipBtn').click(); break;
    case 'h': case 'H': e.preventDefault(); if ($('hintBtn')) $('hintBtn').click(); break;
    case 'm': case 'M': e.preventDefault(); setTool('move'); break;
    case 'a': case 'A': e.preventDefault(); setTool('arrow'); break;
    case 'd': case 'D': e.preventDefault(); setTool('draw'); break;
    case 'k': case 'K': e.preventDefault(); setTool('highlight'); break;
    case 'c': case 'C': e.preventDefault(); setTool('circle'); break;
    case 'x': case 'X': e.preventDefault(); setTool('cross'); break;
    case 'e': case 'E': e.preventDefault(); if ($('evalToggle')) $('evalToggle').click(); break;
    case 'g': case 'G': e.preventDefault(); if ($('coordsToggle')) $('coordsToggle').click(); break;
    case 'p': case 'P': e.preventDefault(); if ($('pauseClockBtn') && $('pauseClockBtn').style.display !== 'none') $('pauseClockBtn').click(); break;
    case '?': e.preventDefault(); if ($('shortcutsBtn')) $('shortcutsBtn').click(); break;
  }
});

// ---------- PWA service worker ----------
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  });
}

// ---------- Init ----------
loadSettings();
applyBoardColors();
applyRailState();
if ($('eloLabel')) $('eloLabel').textContent = ($('elo') ? $('elo').value : '1200') + ' Elo';
if ($('depthLabel')) $('depthLabel').textContent = analyzeDepth;
if ($('volLabel')) $('volLabel').textContent = soundVolume + '%';
syncCoordsUI();
applyEvalModeUI();
renderBoard();
renderMoves();
renderSavedGames();
checkSession();
if ($('topClock')) $('topClock').textContent = '10:00';
if ($('bottomClock')) $('bottomClock').textContent = '10:00';
initEngine();
initAnalysis();
updateEval(0, 0);
if ($('engineDesc')) $('engineDesc').textContent = 'Loading full Stockfish 19 single-threaded engine…';
checkHashOnLoad();
switchTab('moves');

})();