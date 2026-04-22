/* ===================================
   PATTERN NEXUS — GAME ENGINE
   =================================== */

'use strict';

// ─── LEVEL CONFIG ───────────────────
const LEVELS = [
  { level: 1,  grid: 3, cells: 3,  showTime: 1200, inputTime: 10, toNextLevel: 30,  pointsPerCell: 10 },
  { level: 2,  grid: 3, cells: 4,  showTime: 1100, inputTime: 10, toNextLevel: 50,  pointsPerCell: 12 },
  { level: 3,  grid: 4, cells: 4,  showTime: 1000, inputTime: 12, toNextLevel: 80,  pointsPerCell: 15 },
  { level: 4,  grid: 4, cells: 5,  showTime: 950,  inputTime: 12, toNextLevel: 120, pointsPerCell: 18 },
  { level: 5,  grid: 4, cells: 6,  showTime: 900,  inputTime: 14, toNextLevel: 180, pointsPerCell: 20 },
  { level: 6,  grid: 5, cells: 7,  showTime: 850,  inputTime: 14, toNextLevel: 250, pointsPerCell: 23 },
  { level: 7,  grid: 5, cells: 8,  showTime: 800,  inputTime: 16, toNextLevel: 340, pointsPerCell: 25 },
  { level: 8,  grid: 5, cells: 9,  showTime: 750,  inputTime: 16, toNextLevel: 450, pointsPerCell: 28 },
  { level: 9,  grid: 6, cells: 10, showTime: 700,  inputTime: 18, toNextLevel: 580, pointsPerCell: 30 },
  { level: 10, grid: 6, cells: 12, showTime: 650,  inputTime: 18, toNextLevel: 750, pointsPerCell: 35 },
];

// ─── STATE ──────────────────────────
const state = {
  levelIndex: 0,
  score: 0,
  streak: 0,
  lives: 3,
  pattern: [],
  userClicks: [],
  phase: 'idle', // idle | showing | input | result
  timerInterval: null,
  timerLeft: 0,
  replayUsed: false,
};

// ─── DOM REFS ───────────────────────
const dom = {
  grid:          document.getElementById('grid'),
  startBtn:      document.getElementById('startBtn'),
  replayBtn:     document.getElementById('replayBtn'),
  levelDisplay:  document.getElementById('levelDisplay'),
  scoreDisplay:  document.getElementById('scoreDisplay'),
  streakDisplay: document.getElementById('streakDisplay'),
  livesDisplay:  document.getElementById('livesDisplay'),
  statusText:    document.getElementById('statusText'),
  statusSub:     document.getElementById('statusSub'),
  statusIcon:    document.getElementById('statusIcon'),
  progressFill:  document.getElementById('progressFill'),
  progressGlow:  document.getElementById('progressGlow'),
  progressText:  document.getElementById('progressText'),
  timerWrap:     document.getElementById('timerWrap'),
  timerRing:     document.getElementById('timerRing'),
  timerNum:      document.getElementById('timerNum'),
  overlay:       document.getElementById('overlay'),
  overlayIcon:   document.getElementById('overlayIcon'),
  overlayTitle:  document.getElementById('overlayTitle'),
  overlayMsg:    document.getElementById('overlayMsg'),
  overlayBtn:    document.getElementById('overlayBtn'),
  ovScore:       document.getElementById('ovScore'),
  ovAccuracy:    document.getElementById('ovAccuracy'),
  popContainer:  document.getElementById('popContainer'),
};

// ─── HELPERS ────────────────────────
function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function sleep(ms) {
  return new Promise(r => setTimeout(r, ms));
}

function pad(n, len = 2) {
  return String(n).padStart(len, '0');
}

function getLevelCfg() {
  return LEVELS[Math.min(state.levelIndex, LEVELS.length - 1)];
}

// ─── SCORE FLOATS ───────────────────
function spawnPop(text, x, y, type = 'positive') {
  const el = document.createElement('div');
  el.className = `score-pop ${type}`;
  el.textContent = text;
  el.style.left = `${x}px`;
  el.style.top  = `${y}px`;
  dom.popContainer.appendChild(el);
  el.addEventListener('animationend', () => el.remove());
}

// ─── AMBIENT PARTICLES ──────────────
function spawnParticles() {
  const container = document.getElementById('particles');
  for (let i = 0; i < 30; i++) {
    const p = document.createElement('div');
    p.className = 'particle';
    p.style.left     = `${Math.random() * 100}vw`;
    p.style.top      = `${Math.random() * 100}vh`;
    p.style.width    = `${1 + Math.random() * 2}px`;
    p.style.height   = p.style.width;
    p.style.opacity  = `${0.2 + Math.random() * 0.5}`;
    p.style.animationDuration  = `${4 + Math.random() * 10}s`;
    p.style.animationDelay     = `${Math.random() * 8}s`;
    p.style.background = Math.random() > 0.5 ? '#00f5ff' : '#8b5cf6';
    container.appendChild(p);
  }
  // Moving scanline
  const scanline = document.createElement('div');
  scanline.className = 'scanline-moving';
  document.body.appendChild(scanline);
}

// ─── BUILD GRID ──────────────────────
function buildGrid(gridSize) {
  const cfg = getLevelCfg();
  dom.grid.innerHTML = '';
  dom.grid.style.gridTemplateColumns = `repeat(${gridSize}, 1fr)`;

  const cellSize = Math.min(
    Math.floor((Math.min(window.innerWidth - 80, 520) - (gridSize - 1) * 8) / gridSize),
    90
  );

  const total = gridSize * gridSize;
  for (let i = 0; i < total; i++) {
    const cell = document.createElement('div');
    cell.className = 'cell locked';
    cell.dataset.index = i;
    cell.style.width  = `${cellSize}px`;
    cell.style.height = `${cellSize}px`;
    cell.addEventListener('click', onCellClick);
    dom.grid.appendChild(cell);
  }
}

function getCells() {
  return Array.from(dom.grid.querySelectorAll('.cell'));
}

// ─── STAT DISPLAY ───────────────────
function updateHUD() {
  const cfg = getLevelCfg();

  dom.levelDisplay.textContent  = pad(state.levelIndex + 1);
  dom.scoreDisplay.textContent  = pad(state.score, 4);
  dom.streakDisplay.textContent = `×${state.streak}`;
  dom.livesDisplay.textContent  = '♦'.repeat(state.lives) + '◇'.repeat(3 - state.lives);

  const pct = Math.min((state.score / cfg.toNextLevel) * 100, 100);
  dom.progressFill.style.width = `${pct}%`;
  dom.progressGlow.style.left  = `calc(${pct}% - 20px)`;
  dom.progressText.textContent = `${state.score} / ${cfg.toNextLevel}`;
}

function bumpStat(el) {
  el.classList.remove('bump');
  void el.offsetWidth; // reflow
  el.classList.add('bump');
  el.addEventListener('animationend', () => el.classList.remove('bump'), { once: true });
}

// ─── STATUS ─────────────────────────
function setStatus(text, sub = '', icon = '◈') {
  dom.statusText.textContent = text;
  dom.statusSub.textContent  = sub;
  dom.statusIcon.textContent = icon;
}

// ─── TIMER ──────────────────────────
const CIRC = 263.89;

function startTimer(seconds, onEnd) {
  clearInterval(state.timerInterval);
  state.timerLeft = seconds;
  dom.timerWrap.classList.add('active');
  dom.timerNum.textContent = seconds;
  dom.timerRing.style.strokeDashoffset = 0;
  dom.timerRing.style.stroke = '#00f5ff';

  state.timerInterval = setInterval(() => {
    state.timerLeft--;
    dom.timerNum.textContent = state.timerLeft;

    const pct = 1 - (state.timerLeft / seconds);
    dom.timerRing.style.strokeDashoffset = pct * CIRC;

    // Color shift as time runs out
    if (state.timerLeft <= 3) {
      dom.timerRing.style.stroke = '#ef4444';
      dom.timerNum.style.color   = '#ef4444';
    } else if (state.timerLeft <= Math.floor(seconds / 3)) {
      dom.timerRing.style.stroke = '#fbbf24';
      dom.timerNum.style.color   = '#fbbf24';
    }

    if (state.timerLeft <= 0) {
      clearInterval(state.timerInterval);
      dom.timerWrap.classList.remove('active');
      dom.timerNum.style.color = '#00f5ff';
      onEnd();
    }
  }, 1000);
}

function stopTimer() {
  clearInterval(state.timerInterval);
  dom.timerWrap.classList.remove('active');
  dom.timerNum.style.color = '#00f5ff';
}

// ─── SHOW PATTERN ────────────────────
async function showPattern() {
  const cfg   = getLevelCfg();
  const cells = getCells();
  state.phase = 'showing';

  setStatus('MEMORIZE THE PATTERN', 'Watch carefully...', '◉');

  // Lock all cells
  cells.forEach(c => { c.classList.add('locked'); c.classList.remove('highlight', 'correct', 'wrong', 'missed'); });

  // Stagger highlight cells
  for (const idx of state.pattern) {
    cells[idx].classList.add('highlight');
    await sleep(cfg.showTime);
    cells[idx].classList.remove('highlight');
    await sleep(200);
  }

  // Brief pause then enter input mode
  await sleep(400);
  enterInputMode();
}

// ─── INPUT MODE ──────────────────────
function enterInputMode() {
  const cfg = getLevelCfg();
  state.phase      = 'input';
  state.userClicks = [];

  const cells = getCells();
  cells.forEach(c => c.classList.remove('locked'));

  setStatus('REPLICATE THE PATTERN', `Select ${cfg.cells} cells`, '▶');

  dom.replayBtn.style.display = state.replayUsed ? 'none' : 'inline-flex';

  startTimer(cfg.inputTime, () => {
    // Time's up — treat remaining pattern cells as missed
    if (state.phase === 'input') finalizeRound(true);
  });
}

// ─── CELL CLICK ──────────────────────
function onCellClick(e) {
  if (state.phase !== 'input') return;
  const cell  = e.currentTarget;
  const idx   = parseInt(cell.dataset.index);

  if (state.userClicks.includes(idx)) return; // already clicked

  state.userClicks.push(idx);

  // Ripple effect
  const rect = cell.getBoundingClientRect();
  const ripple = document.createElement('div');
  ripple.className = 'cell-ripple';
  const size = Math.max(rect.width, rect.height);
  ripple.style.cssText = `width:${size}px;height:${size}px;left:${(rect.width - size) / 2}px;top:${(rect.height - size) / 2}px`;
  cell.appendChild(ripple);
  ripple.addEventListener('animationend', () => ripple.remove());

  const isCorrect = state.pattern.includes(idx);
  const cfg       = getLevelCfg();

  if (isCorrect) {
    cell.classList.add('correct', 'locked');
    state.streak++;
    const bonus   = state.streak >= 3 ? Math.floor(cfg.pointsPerCell * 0.5) : 0;
    const pts     = cfg.pointsPerCell + bonus;
    state.score  += pts;

    bumpStat(dom.scoreDisplay);
    bumpStat(dom.streakDisplay);

    const cr = cell.getBoundingClientRect();
    spawnPop(`+${pts}`, cr.left + cr.width / 2, cr.top, 'positive');
    if (bonus > 0) spawnPop(`STREAK ×${state.streak}!`, cr.left + cr.width / 2, cr.top - 30, 'bonus');
  } else {
    cell.classList.add('wrong', 'locked');
    state.streak = 0;
    state.score  = Math.max(0, state.score - 5);

    bumpStat(dom.scoreDisplay);

    const cr = cell.getBoundingClientRect();
    spawnPop('-5', cr.left + cr.width / 2, cr.top, 'negative');
  }

  updateHUD();

  // Check if all pattern cells clicked (or too many wrongs)
  const correctClicks = state.userClicks.filter(i => state.pattern.includes(i));
  const wrongClicks   = state.userClicks.filter(i => !state.pattern.includes(i));

  if (correctClicks.length === state.pattern.length) {
    // All correct!
    stopTimer();
    setTimeout(() => finalizeRound(false), 400);
  } else if (wrongClicks.length >= 2) {
    // Too many mistakes
    stopTimer();
    setTimeout(() => finalizeRound(false), 400);
  }
}

// ─── FINALIZE ROUND ──────────────────
async function finalizeRound(timeUp) {
  state.phase = 'result';
  stopTimer();

  const cells         = getCells();
  const correctClicks = state.userClicks.filter(i => state.pattern.includes(i));
  const wrongClicks   = state.userClicks.filter(i => !state.pattern.includes(i));
  const missedCells   = state.pattern.filter(i => !state.userClicks.includes(i));

  // Lock everything
  cells.forEach(c => c.classList.add('locked'));

  // Reveal missed cells
  for (const idx of missedCells) {
    if (!cells[idx].classList.contains('correct')) {
      cells[idx].classList.add('missed');
    }
  }

  const accuracy = Math.round((correctClicks.length / state.pattern.length) * 100);
  const perfect  = missedCells.length === 0 && wrongClicks.length === 0;

  if (perfect) {
    setStatus('PERFECT SYNC!', 'Neural pattern matched!', '★');
  } else if (timeUp) {
    setStatus('TIME EXPIRED', 'Pattern lost...', '⊗');
    state.lives--;
    state.streak = 0;
    updateHUD();
  } else if (wrongClicks.length >= 2) {
    setStatus('PATTERN DISRUPTED', 'Too many errors', '⊗');
    state.lives--;
    state.streak = 0;
    updateHUD();
  } else {
    setStatus('ROUND COMPLETE', `Accuracy: ${accuracy}%`, '◈');
  }

  dom.replayBtn.style.display = 'none';

  await sleep(1200);

  // Check lives
  if (state.lives <= 0) {
    showOverlay('game-over');
    return;
  }

  // Check level up
  const cfg = getLevelCfg();
  if (state.score >= cfg.toNextLevel) {
    showOverlay('level-up', accuracy);
    return;
  }

  // Next round
  await sleep(300);
  startRound();
}

// ─── OVERLAY ─────────────────────────
function showOverlay(type, accuracy = 100) {
  dom.overlay.style.display = 'flex';
  dom.ovScore.textContent   = state.score;
  dom.ovAccuracy.textContent = `${accuracy}%`;

  if (type === 'level-up') {
    dom.overlayIcon.textContent  = '🚀';
    dom.overlayTitle.textContent = `LEVEL ${state.levelIndex + 1} COMPLETE`;
    dom.overlayMsg.textContent   = 'Neural sync achieved. Advancing system...';
    dom.overlayBtn.textContent   = 'NEXT LEVEL';

    dom.overlayBtn.onclick = () => {
      dom.overlay.style.display = 'none';
      state.levelIndex = Math.min(state.levelIndex + 1, LEVELS.length - 1);
      state.replayUsed = false;
      updateHUD();
      startRound();
    };
  } else if (type === 'game-over') {
    dom.overlayIcon.textContent  = '💀';
    dom.overlayTitle.textContent = 'NEURAL COLLAPSE';
    dom.overlayMsg.textContent   = 'Memory circuits overloaded. System failure.';
    dom.overlayBtn.textContent   = 'RESTART';
    dom.overlayBtn.onclick = () => {
      dom.overlay.style.display = 'none';
      resetGame();
    };
  }
}

// ─── REPLAY PATTERN ──────────────────
dom.replayBtn.addEventListener('click', () => {
  if (state.phase !== 'input' || state.replayUsed) return;
  state.replayUsed = true;
  dom.replayBtn.style.display = 'none';
  stopTimer();

  // Briefly dim cells
  const cells = getCells();
  cells.forEach(c => c.classList.add('locked'));
  setStatus('REPLAYING PATTERN', 'One-time replay...', '↺');
  setTimeout(() => showPattern(), 300);
});

// ─── START ROUND ─────────────────────
function startRound() {
  const cfg = getLevelCfg();
  buildGrid(cfg.grid);

  // Generate pattern
  const total   = cfg.grid * cfg.grid;
  const indices = shuffle([...Array(total).keys()]);
  state.pattern = indices.slice(0, cfg.cells);
  state.replayUsed = false;

  dom.replayBtn.style.display = 'none';
  updateHUD();

  setStatus('LOADING PATTERN...', 'Stand by', '◉');
  setTimeout(() => showPattern(), 600);
}

// ─── START GAME ──────────────────────
dom.startBtn.addEventListener('click', () => {
  dom.startBtn.style.display = 'none';
  startRound();
});

// ─── RESET GAME ──────────────────────
function resetGame() {
  state.levelIndex = 0;
  state.score      = 0;
  state.streak     = 0;
  state.lives      = 3;
  state.pattern    = [];
  state.userClicks = [];
  state.phase      = 'idle';
  state.replayUsed = false;
  stopTimer();

  dom.startBtn.style.display  = 'inline-flex';
  dom.replayBtn.style.display = 'none';
  dom.grid.innerHTML          = '';
  setStatus('INITIALIZING NEURAL PATTERN...', 'Prepare your memory circuits', '◈');
  updateHUD();
}

// ─── BOOT ────────────────────────────
(function init() {
  spawnParticles();
  updateHUD();
  setStatus('WELCOME TO PATTERN NEXUS', 'Press START to begin', '◈');

  // Build an empty demo grid for looks
  const cfg = getLevelCfg();
  buildGrid(cfg.grid);
})();
