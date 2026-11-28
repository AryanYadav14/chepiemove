/* ChepieMove — Standard Chess, Acoustic Sounds, PGN Export & Stockfish Game Review */
(function () {
  const E = window.ChessEngine;
  const SVGS = window.PIECE_SVGS;
  const REV = window.ReviewEngine;

  const SAMPLE_PGN = `[Event "Chess.com Classic Tactical Sample"]
[Site "ChepieMove"]
[Date "2026.11.28"]
[White "Player 1"]
[Black "Player 2"]
[Result "1-0"]

1. e4 e5 2. Nf3 Nc6 3. Bc4 Bc5 4. c3 Nf6 5. d4 exd4 6. cxd4 Bb4+ 7. Bd2 Bxd2+ 8. Nbxd2 d5 9. exd5 Nxd5 10. Qb3 Nce7 11. O-O O-O 12. Rfe1 c6 13. Ne4 b5 14. Bd3 Nf4 15. Bc2 Be6 16. Qe3 Ned5 17. Qd2 Nxg2 18. Kxg2 Bh3+ 19. Kxh3 Qd7+ 20. Kg2 Qg4+ 21. Ng3 Nf4+ 22. Kg1 Qxf3 23. Be4 Nh3+ 24. Kf1 Qg4 25. Bxc6 1-0`;

  // DOM Elements
  const arenaEl = document.getElementById('arena');
  const boardEl = document.getElementById('board');
  const boardArrowLayer = document.getElementById('boardArrowLayer');
  const evalBarEl = document.getElementById('evalBar');
  const evalFillWhite = document.getElementById('evalFillWhite');
  const evalScoreTop = document.getElementById('evalScoreTop');
  const evalScoreBottom = document.getElementById('evalScoreBottom');
  const brandIconEl = document.getElementById('brandIcon');

  const topAvatarEl = document.getElementById('topAvatar');
  const bottomAvatarEl = document.getElementById('bottomAvatar');
  const topPlayerBar = document.getElementById('topPlayerBar');
  const bottomPlayerBar = document.getElementById('bottomPlayerBar');
  const topPlayerName = document.getElementById('topPlayerName');
  const bottomPlayerName = document.getElementById('bottomPlayerName');
  const topTurnBadge = document.getElementById('topTurnBadge');
  const bottomTurnBadge = document.getElementById('bottomTurnBadge');
  const topCapturedEl = document.getElementById('topCaptured');
  const bottomCapturedEl = document.getElementById('bottomCaptured');
  const topClockEl = document.getElementById('topClock');
  const bottomClockEl = document.getElementById('bottomClock');
  const mobileMoveRibbonEl = document.getElementById('mobileMoveRibbon');

  const statusBanner = document.getElementById('statusBanner');
  const statusDot = document.getElementById('statusDot');
  const statusHeadline = document.getElementById('statusHeadline');
  const statusDetail = document.getElementById('statusDetail');
  const movesListEl = document.getElementById('movesList');
  const movesCountEl = document.getElementById('movesCount');

  const belowBoardBar = document.getElementById('belowBoardBar');
  const reviewNavBar = document.getElementById('reviewNavBar');
  const focusModeBtn = document.getElementById('focusModeBtn');
  const focusModeBtnLabel = document.getElementById('focusModeBtnLabel');
  const focusEnterIcon = document.getElementById('focusEnterIcon');
  const focusExitIcon = document.getElementById('focusExitIcon');
  const focusLockNote = document.getElementById('focusLockNote');
  const boardDrawBtn = document.getElementById('boardDrawBtn');
  const boardDrawLabel = document.getElementById('boardDrawLabel');
  const boardResignBtn = document.getElementById('boardResignBtn');
  const drawOfferBanner = document.getElementById('drawOfferBanner');
  const drawOfferTitle = document.getElementById('drawOfferTitle');
  const drawOfferSubtitle = document.getElementById('drawOfferSubtitle');
  const acceptDrawBtn = document.getElementById('acceptDrawBtn');
  const declineDrawBtn = document.getElementById('declineDrawBtn');

  const promotionModal = document.getElementById('promotionModal');
  const promotionChoices = document.getElementById('promotionChoices');
  const promotionCancelBtn = document.getElementById('promotionCancelBtn');
  const gameOverModal = document.getElementById('gameOverModal');
  const gameOverScore = document.getElementById('gameOverScore');
  const gameOverTitle = document.getElementById('gameOverTitle');
  const gameOverReason = document.getElementById('gameOverReason');
  const gameOverPgnText = document.getElementById('gameOverPgnText');
  const copyPgnBtn = document.getElementById('copyPgnBtn');
  const reviewThisGameBtn = document.getElementById('reviewThisGameBtn');
  const gameOverExitFocusBtn = document.getElementById('gameOverExitFocusBtn');
  const sidebarCopyPgnBtn = document.getElementById('sidebarCopyPgnBtn');

  const gamePanel = document.getElementById('gamePanel');
  const reviewPanel = document.getElementById('reviewPanel');
  const reviewInputView = document.getElementById('reviewInputView');
  const reviewReportView = document.getElementById('reviewReportView');
  const pgnInput = document.getElementById('pgnInput');
  const loadLastMatchBtn = document.getElementById('loadLastMatchBtn');
  const loadSamplePgnBtn = document.getElementById('loadSamplePgnBtn');
  const analyzePgnBtn = document.getElementById('analyzePgnBtn');
  const reviewProgressBox = document.getElementById('reviewProgressBox');
  const reviewProgressText = document.getElementById('reviewProgressText');
  const reviewProgressPct = document.getElementById('reviewProgressPct');
  const reviewProgressFill = document.getElementById('reviewProgressFill');
  const cancelReviewBtn = document.getElementById('cancelReviewBtn');

  const reportEngineBadge = document.getElementById('reportEngineBadge');
  const reportOpening = document.getElementById('reportOpening');
  const whiteAccVal = document.getElementById('whiteAccVal');
  const blackAccVal = document.getElementById('blackAccVal');
  const coachBadge = document.getElementById('coachBadge');
  const coachMoveTitle = document.getElementById('coachMoveTitle');
  const coachEval = document.getElementById('coachEval');
  const coachText = document.getElementById('coachText');
  const tabMovesBtn = document.getElementById('tabMovesBtn');
  const tabSummaryBtn = document.getElementById('tabSummaryBtn');
  const reviewMovesWrap = document.getElementById('reviewMovesWrap');
  const reviewSummaryWrap = document.getElementById('reviewSummaryWrap');
  const reviewMovesList = document.getElementById('reviewMovesList');
  const summaryTable = document.getElementById('summaryTable');

  const timeModal = document.getElementById('timeModal');
  const timeControlBtn = document.getElementById('timeControlBtn');
  const timeControlLabel = document.getElementById('timeControlLabel');
  const syncTimeCheckbox = document.getElementById('syncTimeCheckbox');
  const whiteMinutesInput = document.getElementById('whiteMinutes');
  const whiteIncrementInput = document.getElementById('whiteIncrement');
  const blackMinutesInput = document.getElementById('blackMinutes');
  const blackIncrementInput = document.getElementById('blackIncrement');

  const themePopover = document.getElementById('themePopover');
  const dragGhost = document.getElementById('dragGhost');
  const toastEl = document.getElementById('toast');

  // Application State
  let mode = 'play'; // 'play' | 'review'
  let game = E.createGame();
  let flipped = false;
  let selectedSquare = null;
  let pendingPromotion = null;
  let soundEnabled = true;
  let audioCtx = null;

  // Match, Focus & PGN State
  let focusMode = false;
  let matchLockedInFocus = false;
  let pendingDrawOffer = null; // { by: 'w'|'b', to: 'b'|'w' } | null
  let lastCompletedPGN = '';

  // Review Mode State
  let reviewReport = null; // Result from ReviewEngine.analyzeGame
  let reviewPlyIndex = 0; // 0 = start position, 1..N = after ply i
  let reviewAbortCtrl = null;

  // Pointer Drag State
  let dragState = null;

  // Chess Clock State (milliseconds)
  let timeConfig = {
    wBaseMs: 10 * 60 * 1000,
    wIncMs: 0,
    bBaseMs: 10 * 60 * 1000,
    bIncMs: 0,
    unlimited: false
  };
  let clock = {
    wMs: timeConfig.wBaseMs,
    bMs: timeConfig.bBaseMs,
    running: false,
    paused: false,
    lastTick: 0,
    rafId: null,
    lowTickedSec: { w: null, b: null }
  };

  /* -------------------- Acoustic Chess Sound Engine -------------------- */
  let noiseBuffer = null;

  function getAudio() {
    if (!soundEnabled) return null;
    if (!audioCtx) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return null;
      audioCtx = new Ctx();
    }
    if (audioCtx.state === 'suspended') audioCtx.resume();
    return audioCtx;
  }

  function getNoiseBuffer(ctx) {
    if (noiseBuffer && noiseBuffer.sampleRate === ctx.sampleRate) return noiseBuffer;
    const length = Math.floor(ctx.sampleRate * 0.12);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = Math.random() * 2 - 1;
    noiseBuffer = buffer;
    return buffer;
  }

  function playWoodImpact(ctx, startTime, {
    noiseFreq = 820, noiseQ = 1.6, noiseDur = 0.032, noiseGain = 0.24,
    bodyStart = 185, bodyEnd = 72, bodyDur = 0.055, bodyGain = 0.32
  } = {}) {
    const noise = ctx.createBufferSource();
    noise.buffer = getNoiseBuffer(ctx);
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(noiseFreq, startTime);
    filter.Q.setValueAtTime(noiseQ, startTime);

    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.0001, startTime);
    nGain.gain.linearRampToValueAtTime(noiseGain, startTime + 0.0025);
    nGain.gain.exponentialRampToValueAtTime(0.0001, startTime + noiseDur);
    noise.connect(filter).connect(nGain).connect(ctx.destination);
    noise.start(startTime);
    noise.stop(startTime + noiseDur + 0.005);

    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(bodyStart, startTime);
    osc.frequency.exponentialRampToValueAtTime(bodyEnd, startTime + bodyDur);
    const oGain = ctx.createGain();
    oGain.gain.setValueAtTime(0.0001, startTime);
    oGain.gain.linearRampToValueAtTime(bodyGain, startTime + 0.003);
    oGain.gain.exponentialRampToValueAtTime(0.0001, startTime + bodyDur);
    osc.connect(oGain).connect(ctx.destination);
    osc.start(startTime);
    osc.stop(startTime + bodyDur + 0.008);
  }

  function playTone(freq, duration, type, volume, delay = 0, endFreq = null) {
    const ctx = getAudio();
    if (!ctx) return;
    const t = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (endFreq) osc.frequency.exponentialRampToValueAtTime(endFreq, t + duration);
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(volume, t + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + duration);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + duration + 0.01);
  }

  function playSound(kind) {
    if (!soundEnabled) return;
    const ctx = getAudio();
    if (!ctx) return;
    const now = ctx.currentTime;

    if (kind === 'move') {
      playWoodImpact(ctx, now, { noiseFreq: 760, noiseQ: 1.8, noiseDur: 0.028, noiseGain: 0.22, bodyStart: 175, bodyEnd: 74, bodyDur: 0.048, bodyGain: 0.3 });
    } else if (kind === 'capture') {
      playWoodImpact(ctx, now, { noiseFreq: 1950, noiseQ: 1.1, noiseDur: 0.036, noiseGain: 0.36, bodyStart: 255, bodyEnd: 62, bodyDur: 0.068, bodyGain: 0.42 });
      playWoodImpact(ctx, now + 0.026, { noiseFreq: 1350, noiseQ: 1.5, noiseDur: 0.024, noiseGain: 0.16, bodyStart: 145, bodyEnd: 58, bodyDur: 0.045, bodyGain: 0.18 });
    } else if (kind === 'castle') {
      playWoodImpact(ctx, now, { noiseFreq: 760, noiseDur: 0.026, noiseGain: 0.22, bodyStart: 170, bodyEnd: 72, bodyDur: 0.046, bodyGain: 0.28 });
      playWoodImpact(ctx, now + 0.095, { noiseFreq: 920, noiseDur: 0.03, noiseGain: 0.25, bodyStart: 195, bodyEnd: 82, bodyDur: 0.052, bodyGain: 0.3 });
    } else if (kind === 'check') {
      playWoodImpact(ctx, now, { noiseFreq: 1150, noiseDur: 0.03, noiseGain: 0.28, bodyStart: 210, bodyEnd: 75, bodyDur: 0.055, bodyGain: 0.32 });
      playTone(620, 0.12, 'sine', 0.11, 0.015, 580);
      playTone(930, 0.14, 'triangle', 0.08, 0.02, 880);
    } else if (kind === 'promote') {
      playWoodImpact(ctx, now, { noiseFreq: 980, noiseDur: 0.03, noiseGain: 0.24, bodyStart: 190, bodyEnd: 80, bodyDur: 0.05, bodyGain: 0.28 });
      playTone(440, 0.09, 'triangle', 0.11, 0.03);
      playTone(659, 0.16, 'triangle', 0.13, 0.095);
    } else if (kind === 'gameover') {
      playWoodImpact(ctx, now, { noiseFreq: 850, noiseDur: 0.032, noiseGain: 0.22, bodyStart: 180, bodyEnd: 68, bodyDur: 0.055, bodyGain: 0.28 });
      playTone(392, 0.18, 'triangle', 0.12, 0.05);
      playTone(330, 0.2, 'triangle', 0.12, 0.16);
      playTone(262, 0.34, 'triangle', 0.14, 0.28);
    } else if (kind === 'illegal') {
      playWoodImpact(ctx, now, { noiseFreq: 320, noiseQ: 2.2, noiseDur: 0.025, noiseGain: 0.14, bodyStart: 115, bodyEnd: 55, bodyDur: 0.055, bodyGain: 0.22 });
    } else if (kind === 'tick') {
      playTone(880, 0.028, 'sine', 0.045, 0);
    }
  }

  /* -------------------- Toast & Clipboard Helpers -------------------- */
  let toastTimer = null;
  function notify(msg) {
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove('show'), 2600);
  }

  async function copyText(text, successMsg = 'PGN copied to clipboard!') {
    if (!text) return;
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(text);
      } else {
        const tmp = document.createElement('textarea');
        tmp.value = text;
        document.body.appendChild(tmp);
        tmp.select();
        document.execCommand('copy');
        tmp.remove();
      }
      notify(successMsg);
    } catch {
      notify('Select the PGN box and press Ctrl+C to copy.');
    }
  }

  function buildMatchPGN(history, winner, reason) {
    const result = winner === 'w' ? '1-0' : winner === 'b' ? '0-1' : '1/2-1/2';
    const tc = timeConfig.unlimited
      ? '-'
      : `${Math.round(timeConfig.wBaseMs / 1000)}+${Math.round(timeConfig.wIncMs / 1000)}`;
    const termination = winner
      ? `${winner === 'w' ? 'White' : 'Black'} won by ${reason}`
      : `Game drawn by ${reason}`;
    return E.exportPGN(history, {
      event: 'ChepieMove Live Match',
      site: 'ChepieMove',
      white: 'White',
      black: 'Black',
      result,
      timeControl: tc,
      termination
    });
  }

  function saveCompletedPGN(pgn) {
    lastCompletedPGN = pgn;
    sidebarCopyPgnBtn.hidden = !pgn;
    loadLastMatchBtn.hidden = !pgn;
  }

  /* -------------------- Focus Mode Controller -------------------- */
  function syncFocusUI() {
    document.body.classList.toggle('focus-mode', focusMode && mode === 'play');
    focusLockNote.hidden = !(focusMode && matchLockedInFocus && mode === 'play');

    focusModeBtn.classList.remove('locked', 'can-exit');
    if (focusMode) {
      focusEnterIcon.hidden = true;
      focusExitIcon.hidden = false;
      if (matchLockedInFocus) {
        focusModeBtnLabel.textContent = 'Focus Locked';
        focusModeBtn.classList.add('locked');
        focusModeBtn.title = 'Resign or finish the match to exit Focus Mode';
      } else {
        focusModeBtnLabel.textContent = 'Exit Focus Mode';
        focusModeBtn.classList.add('can-exit');
        focusModeBtn.title = 'Exit Focus Mode';
      }
    } else {
      focusEnterIcon.hidden = false;
      focusExitIcon.hidden = true;
      focusModeBtnLabel.textContent = 'Focus Mode';
      focusModeBtn.title = 'Enter Focus Mode';
    }
  }

  function enterFocusMode(lockedByMatch = false, silent = false) {
    if (mode !== 'play') return;
    focusMode = true;
    if (lockedByMatch) matchLockedInFocus = true;
    themePopover.hidden = true;
    syncFocusUI();
    if (!silent) notify(lockedByMatch ? 'Match started — Focus Mode active' : 'Focus Mode enabled');
  }

  function tryExitFocusMode() {
    if (!focusMode) return;
    if (matchLockedInFocus) {
      notify('Resign or finish the match to exit Focus Mode.');
      playSound('illegal');
      return;
    }
    focusMode = false;
    syncFocusUI();
    notify('Exited Focus Mode');
  }

  function unlockFocusAfterGameEnd() {
    matchLockedInFocus = false;
    syncFocusUI();
  }

  focusModeBtn.addEventListener('click', () => {
    if (!focusMode) enterFocusMode(false);
    else tryExitFocusMode();
  });

  /* -------------------- Chess Clocks -------------------- */
  function formatClock(ms) {
    if (timeConfig.unlimited) return '∞';
    const clamped = Math.max(0, ms);
    const totalSec = Math.floor(clamped / 1000);
    const hours = Math.floor(totalSec / 3600);
    const mins = Math.floor((totalSec % 3600) / 60);
    const secs = totalSec % 60;
    if (clamped < 20000) {
      const tenths = Math.floor((clamped % 1000) / 100);
      return `${mins}:${String(secs).padStart(2, '0')}.${tenths}`;
    }
    if (hours > 0) return `${hours}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }

  function updateTimeLabel() {
    if (timeConfig.unlimited) {
      timeControlLabel.textContent = '∞ Unlimited';
      return;
    }
    const wMin = Math.round(timeConfig.wBaseMs / 60000);
    const wInc = Math.round(timeConfig.wIncMs / 1000);
    const bMin = Math.round(timeConfig.bBaseMs / 60000);
    const bInc = Math.round(timeConfig.bIncMs / 1000);
    timeControlLabel.textContent = (wMin === bMin && wInc === bInc)
      ? `${wMin} + ${wInc}`
      : `W ${wMin}+${wInc} · B ${bMin}+${bInc}`;
  }

  function stopClockImmediately() {
    if (clock.rafId) {
      cancelAnimationFrame(clock.rafId);
      clock.rafId = null;
    }
    clock.running = false;
    clock.paused = false;
    document.getElementById('pauseClockLabel').textContent = 'Pause';
    renderClocks();
  }

  function resetClocks() {
    stopClockImmediately();
    clock.wMs = timeConfig.wBaseMs;
    clock.bMs = timeConfig.bBaseMs;
    clock.lowTickedSec = { w: null, b: null };
    renderClocks();
  }

  function startClockIfNeeded() {
    if (mode !== 'play' || timeConfig.unlimited || game.status !== 'playing') return;
    if (!clock.running) {
      clock.running = true;
      clock.paused = false;
      clock.lastTick = performance.now();
      tickClock();
    }
  }

  function tickClock() {
    if (!clock.running || clock.paused || game.status !== 'playing' || mode !== 'play' || timeConfig.unlimited) {
      clock.rafId = null;
      return;
    }
    const now = performance.now();
    const dt = now - clock.lastTick;
    clock.lastTick = now;

    const side = game.turn;
    if (side === 'w') clock.wMs = Math.max(0, clock.wMs - dt);
    else clock.bMs = Math.max(0, clock.bMs - dt);

    const remaining = side === 'w' ? clock.wMs : clock.bMs;
    if (remaining > 0 && remaining <= 10000) {
      const sec = Math.ceil(remaining / 1000);
      if (clock.lowTickedSec[side] !== sec) {
        clock.lowTickedSec[side] = sec;
        playSound('tick');
      }
    }

    renderClocks();

    if (remaining <= 0) {
      pendingDrawOffer = null;
      stopClockImmediately();
      E.handleTimeout(game, side);
      const pgn = buildMatchPGN(game.history, game.winner, game.endReason);
      saveCompletedPGN(pgn);
      unlockFocusAfterGameEnd();
      playSound('gameover');
      renderStatus();
      showGameOverModal({ winner: game.winner, reason: game.endReason, pgn });
      return;
    }

    clock.rafId = requestAnimationFrame(tickClock);
  }

  function togglePauseClock() {
    if (mode !== 'play' || timeConfig.unlimited || !clock.running || game.status !== 'playing') return;
    clock.paused = !clock.paused;
    document.getElementById('pauseClockLabel').textContent = clock.paused ? 'Resume' : 'Pause';
    if (!clock.paused) {
      clock.lastTick = performance.now();
      tickClock();
      notify('Clock resumed.');
    } else {
      if (clock.rafId) { cancelAnimationFrame(clock.rafId); clock.rafId = null; }
      notify('Clock paused.');
    }
    renderStatus();
  }

  function renderClocks() {
    const topColor = flipped ? 'w' : 'b';
    const bottomColor = flipped ? 'b' : 'w';
    const applyClock = (el, color) => {
      const ms = color === 'w' ? clock.wMs : clock.bMs;
      el.textContent = formatClock(ms);
      el.classList.toggle('active', game.status === 'playing' && clock.running && game.turn === color && !clock.paused);
      el.classList.toggle('low-time', !timeConfig.unlimited && ms > 0 && ms < 20000 && game.turn === color && game.status === 'playing' && clock.running);
      el.classList.toggle('flagged', !timeConfig.unlimited && ms <= 0);
    };
    applyClock(topClockEl, topColor);
    applyClock(bottomClockEl, bottomColor);
  }

  /* -------------------- Board Geometry & Arrow Helpers -------------------- */
  function displayOrder() {
    const order = [];
    if (!flipped) {
      for (let i = 0; i < 64; i += 1) order.push(i);
    } else {
      for (let i = 63; i >= 0; i -= 1) order.push(i);
    }
    return order;
  }

  function getSquareEl(index) {
    return boardEl.querySelector(`.square[data-index="${index}"]`);
  }

  function squareCenterSVG(sqIndex) {
    const [row, col] = E.rowCol(sqIndex);
    const vRow = flipped ? 7 - row : row;
    const vCol = flipped ? 7 - col : col;
    return { x: vCol * 100 + 50, y: vRow * 100 + 50 };
  }

  function drawBestMoveArrow(uci, color = 'rgba(129, 182, 76, 0.85)') {
    boardArrowLayer.innerHTML = '';
    if (!uci || uci.length < 4) return;
    const fromSq = E.fromSquareName(uci.slice(0, 2));
    const toSq = E.fromSquareName(uci.slice(2, 4));
    const a = squareCenterSVG(fromSq);
    const b = squareCenterSVG(toSq);
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const len = Math.hypot(dx, dy);
    if (len < 1) return;
    const ux = dx / len;
    const uy = dy / len;
    const headLen = 34;
    const lineEndX = b.x - ux * (headLen * 0.72);
    const lineEndY = b.y - uy * (headLen * 0.72);

    boardArrowLayer.innerHTML = `
      <defs>
        <marker id="sfArrowHead" markerWidth="4.2" markerHeight="4.2" refX="2.2" refY="2.1" orient="auto">
          <polygon points="0 0, 4.2 2.1, 0 4.2" fill="${color}" />
        </marker>
      </defs>
      <line x1="${a.x}" y1="${a.y}" x2="${lineEndX}" y2="${lineEndY}"
        stroke="${color}" stroke-width="18" stroke-linecap="round" marker-end="url(#sfArrowHead)" />
    `;
  }

  function squareFromPoint(clientX, clientY) {
    const rect = boardEl.getBoundingClientRect();
    if (clientX < rect.left || clientX > rect.right || clientY < rect.top || clientY > rect.bottom) return null;
    const relX = Math.floor(((clientX - rect.left) / rect.width) * 8);
    const relY = Math.floor(((clientY - rect.top) / rect.height) * 8);
    const col = Math.max(0, Math.min(7, relX));
    const row = Math.max(0, Math.min(7, relY));
    return flipped ? (7 - row) * 8 + (7 - col) : row * 8 + col;
  }

  function animateMoveTransition(movesToAnimate, capturedInfo) {
    if (capturedInfo) {
      const capSq = getSquareEl(capturedInfo.square);
      if (capSq) {
        const ghost = document.createElement('div');
        ghost.className = 'capture-ghost';
        ghost.innerHTML = SVGS[capturedInfo.piece];
        capSq.appendChild(ghost);
        setTimeout(() => ghost.remove(), 240);
      }
    }
    movesToAnimate.forEach(({ from, to }) => {
      const fromSq = getSquareEl(from);
      const toSq = getSquareEl(to);
      if (!fromSq || !toSq) return;
      const pieceEl = toSq.querySelector('.piece');
      if (!pieceEl) return;
      const fromRect = fromSq.getBoundingClientRect();
      const toRect = toSq.getBoundingClientRect();
      const dx = fromRect.left - toRect.left;
      const dy = fromRect.top - toRect.top;
      pieceEl.classList.add('animating');
      pieceEl.style.transition = 'none';
      pieceEl.style.transform = `translate(${dx}px, ${dy}px)`;
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          pieceEl.style.transition = 'transform 200ms cubic-bezier(0.2, 0.9, 0.25, 1)';
          pieceEl.style.transform = 'translate(0, 0)';
          const cleanup = () => {
            pieceEl.classList.remove('animating');
            pieceEl.style.transition = '';
            pieceEl.style.transform = '';
          };
          pieceEl.addEventListener('transitionend', cleanup, { once: true });
          setTimeout(cleanup, 230);
        });
      });
    });
  }

  /* -------------------- Board & Player Rendering -------------------- */
  function getActiveBoardData() {
    if (mode === 'review') {
      if (!reviewReport) {
        return { board: E.createStandardBoard(), lastMove: null, reviewPly: null };
      }
      if (reviewPlyIndex === 0) {
        return { board: reviewReport.startBoard, lastMove: null, reviewPly: null };
      }
      const ply = reviewReport.plies[reviewPlyIndex - 1];
      return { board: ply.boardAfter, lastMove: ply.move, reviewPly: ply };
    }
    return { board: game.board, lastMove: game.lastMove, reviewPly: null };
  }

  function renderBoard() {
    boardEl.innerHTML = '';
    boardArrowLayer.innerHTML = '';

    const { board: curBoard, lastMove, reviewPly } = getActiveBoardData();
    const order = displayOrder();
    const legalMap = new Map();

    if (mode === 'play' && selectedSquare !== null) {
      E.getLegalMovesForSquare(game, selectedSquare).forEach(m => {
        if (!legalMap.has(m.to)) legalMap.set(m.to, m);
      });
    }

    const whiteInCheck = E.isKingInCheck(curBoard, 'w');
    const blackInCheck = E.isKingInCheck(curBoard, 'b');
    const whiteKingSq = E.findKing(curBoard, 'w');
    const blackKingSq = E.findKing(curBoard, 'b');

    order.forEach((sqIndex, visualPos) => {
      const [row, col] = E.rowCol(sqIndex);
      const visualRow = Math.floor(visualPos / 8);
      const visualCol = visualPos % 8;
      const piece = curBoard[sqIndex];

      const sq = document.createElement('div');
      sq.className = `square ${(row + col) % 2 ? 'dark' : 'light'}`;
      sq.dataset.index = sqIndex;
      sq.setAttribute('role', 'gridcell');
      sq.setAttribute('aria-label', `${E.squareName(sqIndex)}${piece ? ` ${piece[0] === 'w' ? 'White' : 'Black'} ${E.PIECE_NAMES[piece[1]]}` : ''}`);

      if (lastMove && (sqIndex === lastMove.from || sqIndex === lastMove.to)) {
        sq.classList.add('last-move');
      }
      if (mode === 'play' && sqIndex === selectedSquare) {
        sq.classList.add('selected');
      }
      if ((whiteInCheck && sqIndex === whiteKingSq) || (blackInCheck && sqIndex === blackKingSq)) {
        sq.classList.add('in-check');
      }
      if (legalMap.has(sqIndex)) {
        const lm = legalMap.get(sqIndex);
        sq.classList.add(lm.capture || curBoard[sqIndex] ? 'legal-capture' : 'legal-move');
      }

      if (visualCol === 0) {
        const rankLabel = document.createElement('span');
        rankLabel.className = 'coord-rank';
        rankLabel.textContent = String(8 - row);
        sq.appendChild(rankLabel);
      }
      if (visualRow === 7) {
        const fileLabel = document.createElement('span');
        fileLabel.className = 'coord-file';
        fileLabel.textContent = E.FILES[col];
        sq.appendChild(fileLabel);
      }

      if (piece) {
        const pieceEl = document.createElement('div');
        pieceEl.className = 'piece';
        pieceEl.dataset.piece = piece;
        pieceEl.innerHTML = SVGS[piece];
        sq.appendChild(pieceEl);
      }

      // On-Board Chess.com Classification Badge in Review Mode
      if (reviewPly && sqIndex === reviewPly.move.to) {
        const badge = document.createElement('span');
        badge.className = 'square-review-badge';
        badge.style.background = reviewPly.category.color;
        badge.textContent = reviewPly.category.symbol;
        badge.title = `${reviewPly.san}: ${reviewPly.category.label}`;
        sq.appendChild(badge);
      }

      boardEl.appendChild(sq);
    });

    // Show Stockfish best-move arrow in Review mode on Inaccuracy, Mistake, or Blunder
    if (reviewPly && ['inaccuracy', 'mistake', 'blunder'].includes(reviewPly.category.key) && reviewPly.bestUCI && reviewPly.bestUCI !== reviewPly.uci) {
      drawBestMoveArrow(reviewPly.bestUCI);
    }
  }

  /**
   * Updates selection and legal-move highlight classes IN PLACE without rebuilding board DOM.
   * Critical for mobile touch drag-and-drop: replacing DOM nodes during pointerdown cancels touch capture!
   */
  function updateSelectionHighlights() {
    const legalMap = new Map();
    if (mode === 'play' && selectedSquare !== null) {
      E.getLegalMovesForSquare(game, selectedSquare).forEach(m => {
        if (!legalMap.has(m.to)) legalMap.set(m.to, m);
      });
    }
    const squares = boardEl.children;
    for (let i = 0; i < squares.length; i += 1) {
      const sq = squares[i];
      const idx = Number(sq.dataset.index);
      sq.classList.toggle('selected', mode === 'play' && idx === selectedSquare);
      const lm = legalMap.get(idx);
      const isCap = Boolean(lm && (lm.capture || game.board[idx]));
      const isMove = Boolean(lm && !isCap);
      sq.classList.toggle('legal-move', isMove);
      sq.classList.toggle('legal-capture', isCap);
    }
  }

  function renderPlayerBars() {
    const { board: curBoard } = getActiveBoardData();
    const topColor = flipped ? 'w' : 'b';
    const bottomColor = flipped ? 'b' : 'w';
    const mat = E.getCapturedAndMaterial(curBoard);

    const wName = (mode === 'review' && reviewReport?.headers?.White) ? reviewReport.headers.White : 'White';
    const bName = (mode === 'review' && reviewReport?.headers?.Black) ? reviewReport.headers.Black : 'Black';

    const setupBar = (bar, avatar, nameEl, badgeEl, capEl, color) => {
      bar.dataset.color = color;
      const isTurn = mode === 'play' && game.status === 'playing' && game.turn === color;
      bar.classList.toggle('active-turn', isTurn);
      avatar.className = `player-avatar ${color === 'w' ? 'white-avatar' : 'black-avatar'}`;
      avatar.innerHTML = SVGS[color + 'k'];
      nameEl.textContent = color === 'w' ? wName : bName;
      badgeEl.hidden = !isTurn;

      const captured = color === 'w' ? mat.capturedByWhite : mat.capturedByBlack;
      const advantage = color === 'w' ? mat.whiteAdvantage : mat.blackAdvantage;
      capEl.innerHTML = captured
        .map(p => `<span class="captured-icon">${SVGS[p]}</span>`)
        .join('') + (advantage > 0 ? `<span class="material-adv">+${advantage}</span>` : '');
    };

    setupBar(topPlayerBar, topAvatarEl, topPlayerName, topTurnBadge, topCapturedEl, topColor);
    setupBar(bottomPlayerBar, bottomAvatarEl, bottomPlayerName, bottomTurnBadge, bottomCapturedEl, bottomColor);
    if (mode === 'play') renderClocks();
  }

  function renderStatus() {
    const turnName = game.turn === 'w' ? 'White' : 'Black';
    const inCheck = E.isKingInCheck(game.board, game.turn);

    statusBanner.classList.remove('in-check', 'game-over');
    statusDot.className = 'status-dot';

    if (game.status === 'playing') {
      if (inCheck) {
        statusBanner.classList.add('in-check');
        statusDot.classList.add('check');
        statusHeadline.textContent = `${turnName} is in Check!`;
        statusDetail.textContent = 'Move King, block the check, or capture the attacker';
      } else {
        if (game.turn === 'b') statusDot.classList.add('black');
        statusHeadline.textContent = `${turnName} to move`;
        if (clock.paused) statusDetail.textContent = 'Clock paused';
        else if (game.history.length === 0) statusDetail.textContent = 'Make a move to start match & Focus Mode';
        else statusDetail.textContent = timeConfig.unlimited ? 'Unlimited time' : 'Live match in progress';
      }
    } else {
      statusBanner.classList.add('game-over');
      statusHeadline.textContent = game.winner ? `${game.winner === 'w' ? 'White' : 'Black'} wins` : 'Draw';
      statusDetail.textContent = game.endReason || 'Game over';
    }

    const canActInGame = game.status === 'playing';
    const hasMoves = game.history.length > 0;
    const drawOffered = Boolean(pendingDrawOffer);
    document.getElementById('undoBtn').disabled = !hasMoves || !canActInGame;
    document.getElementById('pauseClockBtn').disabled = timeConfig.unlimited || !clock.running || !canActInGame;
    document.getElementById('drawBtn').disabled = !canActInGame || drawOffered;
    document.getElementById('resignBtn').disabled = !canActInGame;
    boardDrawBtn.disabled = !canActInGame || drawOffered;
    boardDrawLabel.textContent = drawOffered ? 'Offered…' : 'Draw';
    boardResignBtn.disabled = !canActInGame;
    syncDrawOfferUI();
    syncFocusUI();
  }

  function syncDrawOfferUI() {
    if (!pendingDrawOffer || game.status !== 'playing' || mode !== 'play') {
      drawOfferBanner.hidden = true;
      return;
    }
    const fromName = pendingDrawOffer.by === 'w' ? 'White' : 'Black';
    const toName = pendingDrawOffer.to === 'w' ? 'White' : 'Black';
    drawOfferTitle.textContent = `${fromName} offers a draw`;
    drawOfferSubtitle.textContent = `${toName}, do you accept or decline?`;
    drawOfferBanner.hidden = false;
  }

  function renderMoveHistory() {
    const count = game.history.length;
    movesCountEl.textContent = `${count} ${count === 1 ? 'ply' : 'plies'}`;
    if (count === 0) {
      movesListEl.innerHTML = '<div class="moves-empty">Make your first move to begin the match.</div>';
      mobileMoveRibbonEl.innerHTML = '<span class="ribbon-empty">Make a move to start the match</span>';
      return;
    }

    let html = '';
    let ribbonHtml = '';
    for (let i = 0; i < count; i += 2) {
      const moveNum = Math.floor(i / 2) + 1;
      const wRec = game.history[i];
      const bRec = game.history[i + 1];
      const wLatest = i === count - 1 ? ' latest' : '';
      const bLatest = i + 1 === count - 1 ? ' latest' : '';

      html += `<div class="move-row">
        <span class="move-num">${moveNum}.</span>
        <span class="move-cell${wLatest}">${wRec.san}</span>
        <span class="move-cell${bLatest}">${bRec ? bRec.san : ''}</span>
      </div>`;

      ribbonHtml += `<span class="ribbon-num">${moveNum}.</span><span class="ribbon-ply${wLatest}">${wRec.san}</span>`;
      if (bRec) ribbonHtml += `<span class="ribbon-ply${bLatest}">${bRec.san}</span>`;
    }
    movesListEl.innerHTML = html;
    movesListEl.scrollTop = movesListEl.scrollHeight;
    mobileMoveRibbonEl.innerHTML = ribbonHtml;
    mobileMoveRibbonEl.scrollLeft = mobileMoveRibbonEl.scrollWidth;
  }

  function renderAll() {
    renderBoard();
    renderPlayerBars();
    if (mode === 'play') {
      renderStatus();
      renderMoveHistory();
    } else {
      renderReviewStep();
    }
  }

  /* -------------------- Move Execution & Promotion -------------------- */
  function shakeSquare(sqIndex) {
    const pieceEl = getSquareEl(sqIndex)?.querySelector('.piece');
    if (!pieceEl) return;
    pieceEl.classList.remove('illegal-shake');
    void pieceEl.offsetWidth;
    pieceEl.classList.add('illegal-shake');
    setTimeout(() => pieceEl.classList.remove('illegal-shake'), 320);
  }

  function attemptMove(from, to, animate = true) {
    const legal = E.getLegalMovesForSquare(game, from);
    const matching = legal.filter(m => m.to === to);
    if (matching.length === 0) {
      if (game.board[from]) {
        notify('Illegal move');
        playSound('illegal');
        shakeSquare(from);
      }
      return false;
    }
    if (matching.some(m => m.promotion)) {
      pendingPromotion = { from, to, color: game.board[from][0], animate };
      openPromotionModal(game.board[from][0]);
      return true;
    }
    return commitMove(from, to, 'q', animate);
  }

  function commitMove(from, to, promotion, animate) {
    const wasFirstMove = game.history.length === 0;
    const movingColor = game.turn;
    const record = E.makeMove(game, from, to, promotion);
    if (!record) return false;

    selectedSquare = null;

    if (pendingDrawOffer && movingColor === pendingDrawOffer.to) {
      pendingDrawOffer = null;
    }

    if (wasFirstMove && game.status === 'playing') {
      enterFocusMode(true, false);
    }

    if (!timeConfig.unlimited) {
      if (clock.running) {
        if (movingColor === 'w') clock.wMs += timeConfig.wIncMs;
        else clock.bMs += timeConfig.bIncMs;
      } else {
        startClockIfNeeded();
      }
      if (game.status !== 'playing') stopClockImmediately();
    }

    let finishedPGN = '';
    if (game.status !== 'playing') {
      pendingDrawOffer = null;
      finishedPGN = buildMatchPGN(game.history, game.winner, game.endReason);
      saveCompletedPGN(finishedPGN);
      unlockFocusAfterGameEnd();
      playSound('gameover');
    } else if (record.inCheck) {
      playSound('check');
      notify(`Check! ${game.turn === 'w' ? 'White' : 'Black'} must defend the King.`);
    } else if (record.move.promotion) {
      playSound('promote');
    } else if (record.move.castle) {
      playSound('castle');
    } else if (record.move.capture) {
      playSound('capture');
    } else {
      playSound('move');
    }

    renderAll();

    if (animate) {
      const animList = [{ from: record.move.from, to: record.move.to }];
      if (record.move.castle) animList.push({ from: record.move.rookFrom, to: record.move.rookTo });
      const capInfo = record.move.capture
        ? { square: record.move.enPassant ? record.move.enPassantCapturedSquare : record.move.to, piece: record.move.capture }
        : null;
      animateMoveTransition(animList, capInfo);
    }

    if (game.status !== 'playing') {
      setTimeout(() => showGameOverModal({ winner: game.winner, reason: game.endReason, pgn: finishedPGN }), 240);
    }
    return true;
  }

  function openPromotionModal(color) {
    promotionChoices.innerHTML = '';
    ['q', 'r', 'b', 'n'].forEach(type => {
      const btn = document.createElement('button');
      btn.className = 'promo-btn';
      btn.title = E.PIECE_NAMES[type];
      btn.innerHTML = SVGS[color + type];
      btn.addEventListener('click', () => {
        const req = pendingPromotion;
        pendingPromotion = null;
        promotionModal.hidden = true;
        if (req) commitMove(req.from, req.to, type, req.animate);
      });
      promotionChoices.appendChild(btn);
    });
    promotionModal.hidden = false;
  }

  promotionCancelBtn.addEventListener('click', () => {
    pendingPromotion = null;
    promotionModal.hidden = true;
    selectedSquare = null;
    renderBoard();
  });

  function showGameOverModal({ winner, reason, pgn } = {}) {
    const w = winner !== undefined ? winner : game.winner;
    const r = reason || game.endReason || 'Game over';
    const pgnStr = pgn || lastCompletedPGN;

    if (w === 'w') {
      gameOverScore.textContent = '1 – 0';
      gameOverTitle.textContent = 'White Wins';
    } else if (w === 'b') {
      gameOverScore.textContent = '0 – 1';
      gameOverTitle.textContent = 'Black Wins';
    } else {
      gameOverScore.textContent = '½ – ½';
      gameOverTitle.textContent = 'Draw';
    }
    gameOverReason.textContent = `by ${r}`;
    gameOverPgnText.value = pgnStr || '';
    document.getElementById('gameOverPgnBox').hidden = !pgnStr;
    reviewThisGameBtn.hidden = !pgnStr;
    gameOverExitFocusBtn.hidden = !focusMode;
    gameOverModal.hidden = false;
  }

  /* -------------------- Two-Sided Draw Offer & Resign Handlers -------------------- */
  function handleOfferDraw() {
    if (game.status !== 'playing' || pendingDrawOffer) return;
    const by = game.turn;
    const to = E.opposite(by);
    pendingDrawOffer = { by, to };
    playTone(520, 0.08, 'sine', 0.09, 0);
    playTone(660, 0.1, 'sine', 0.09, 0.07);
    renderStatus();
    notify(`${by === 'w' ? 'White' : 'Black'} offered a draw — waiting for ${to === 'w' ? 'White' : 'Black'} to respond.`);
  }

  function handleAcceptDraw() {
    if (game.status !== 'playing' || !pendingDrawOffer) return;
    pendingDrawOffer = null;
    stopClockImmediately();
    game.status = 'draw';
    game.winner = null;
    game.endReason = 'Mutual agreement';
    const pgn = buildMatchPGN(game.history, null, game.endReason);
    saveCompletedPGN(pgn);
    unlockFocusAfterGameEnd();
    playSound('gameover');
    renderAll();
    showGameOverModal({ winner: null, reason: game.endReason, pgn });
    notify('Draw accepted — timer stopped. PGN is ready to copy or review.');
  }

  function handleDeclineDraw() {
    if (!pendingDrawOffer) return;
    const decliner = pendingDrawOffer.to === 'w' ? 'White' : 'Black';
    pendingDrawOffer = null;
    playSound('illegal');
    renderStatus();
    notify(`${decliner} declined the draw offer — play continues.`);
  }

  function handleResign() {
    if (game.status !== 'playing') return;
    const loser = game.turn;
    const winner = E.opposite(loser);
    const reason = `${loser === 'w' ? 'White' : 'Black'} resigned`;

    // Capture full PGN of the match BEFORE resetting the board to standard placement
    const pgn = buildMatchPGN(game.history, winner, reason);
    saveCompletedPGN(pgn);

    pendingDrawOffer = null;
    stopClockImmediately();
    unlockFocusAfterGameEnd();

    // Reset board back to standard starting piece placement
    game = E.createGame();
    selectedSquare = null;
    pendingPromotion = null;
    promotionModal.hidden = true;
    resetClocks();

    playSound('gameover');
    renderAll();

    statusBanner.classList.add('game-over');
    statusHeadline.textContent = `${winner === 'w' ? 'White' : 'Black'} wins`;
    statusDetail.textContent = `${reason} · Board reset to starting position`;
    showGameOverModal({ winner, reason, pgn });
    notify(`${reason}. Board reset — copy PGN or review your match!`);
  }

  /* -------------------- Pointer Drag-and-Drop & Mobile Touch Response -------------------- */
  function releaseDragCapture(pointerId) {
    try {
      if (boardEl.hasPointerCapture && boardEl.hasPointerCapture(pointerId)) {
        boardEl.releasePointerCapture(pointerId);
      }
    } catch {}
  }

  function clearDragVisuals() {
    dragGhost.hidden = true;
    if (dragState) {
      const srcPiece = getSquareEl(dragState.from)?.querySelector('.piece');
      if (srcPiece) srcPiece.classList.remove('dragging-source');
      if (dragState.lastHoverSq !== null) {
        getSquareEl(dragState.lastHoverSq)?.classList.remove('drag-over', 'drag-over-legal');
      }
    }
  }

  function dragAimPoint(e, state) {
    // Lift dragged piece slightly above finger on touch screens so target square is always visible
    const offsetY = state.isTouch ? -Math.min(42, state.size * 0.5) : 0;
    return { x: e.clientX, y: e.clientY + offsetY };
  }

  boardEl.addEventListener('pointerdown', e => {
    if (mode !== 'play' || !e.isPrimary || pendingPromotion || game.status !== 'playing') return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;

    const sqIndex = squareFromPoint(e.clientX, e.clientY);
    if (sqIndex === null) return;

    const piece = game.board[sqIndex];
    const isOwnPiece = piece && piece[0] === game.turn;

    // Tap-to-move: if a piece is already selected and user taps a legal destination, move smoothly
    if (selectedSquare !== null && selectedSquare !== sqIndex) {
      const legal = E.getLegalMovesForSquare(game, selectedSquare);
      if (legal.some(m => m.to === sqIndex)) {
        attemptMove(selectedSquare, sqIndex, true);
        return;
      }
    }

    if (!isOwnPiece) {
      if (selectedSquare !== null) {
        attemptMove(selectedSquare, sqIndex, true);
        selectedSquare = null;
        updateSelectionHighlights();
      }
      return;
    }

    // Prevent default touch scroll/selection right on the board
    if (e.pointerType === 'touch') e.preventDefault();

    const wasAlreadySelected = selectedSquare === sqIndex;
    selectedSquare = sqIndex;
    // Update highlights IN PLACE so the touched DOM node is never destroyed mid-gesture!
    updateSelectionHighlights();

    const sqEl = getSquareEl(sqIndex);
    const sqRect = sqEl ? sqEl.getBoundingClientRect() : { width: boardEl.getBoundingClientRect().width / 8 };
    const isTouch = e.pointerType === 'touch';
    const legalDestinations = new Set(E.getLegalMovesForSquare(game, sqIndex).map(m => m.to));

    dragState = {
      from: sqIndex,
      piece,
      pointerId: e.pointerId,
      isTouch,
      startX: e.clientX,
      startY: e.clientY,
      dragging: false,
      wasAlreadySelected,
      legalDestinations,
      size: sqRect.width * (isTouch ? 1.15 : 0.94),
      lastHoverSq: null
    };

    // Capture pointer directly on boardEl so mobile browsers deliver every pointermove & pointerup reliably
    try {
      if (boardEl.setPointerCapture) boardEl.setPointerCapture(e.pointerId);
    } catch {}
  });

  function handlePointerMove(e) {
    if (!dragState || e.pointerId !== dragState.pointerId) return;
    if (dragState.isTouch) e.preventDefault();

    const dx = e.clientX - dragState.startX;
    const dy = e.clientY - dragState.startY;
    const threshold = dragState.isTouch ? 4 : 5;
    if (!dragState.dragging && Math.hypot(dx, dy) > threshold) {
      dragState.dragging = true;
      dragGhost.innerHTML = SVGS[dragState.piece];
      dragGhost.style.width = `${dragState.size}px`;
      dragGhost.style.height = `${dragState.size}px`;
      dragGhost.hidden = false;
      const srcPiece = getSquareEl(dragState.from)?.querySelector('.piece');
      if (srcPiece) srcPiece.classList.add('dragging-source');
    }
    if (!dragState.dragging) return;

    const aim = dragAimPoint(e, dragState);
    dragGhost.style.left = `${aim.x}px`;
    dragGhost.style.top = `${aim.y}px`;

    const overSq = squareFromPoint(aim.x, aim.y);
    if (dragState.lastHoverSq !== overSq) {
      if (dragState.lastHoverSq !== null) {
        getSquareEl(dragState.lastHoverSq)?.classList.remove('drag-over', 'drag-over-legal');
      }
      if (overSq !== null) {
        const hoverEl = getSquareEl(overSq);
        if (hoverEl) {
          hoverEl.classList.add('drag-over');
          if (dragState.legalDestinations.has(overSq)) hoverEl.classList.add('drag-over-legal');
        }
      }
      dragState.lastHoverSq = overSq;
    }
  }

  function handlePointerEnd(e, canceled = false) {
    if (!dragState || e.pointerId !== dragState.pointerId) return;
    const state = dragState;
    clearDragVisuals();
    releaseDragCapture(e.pointerId);
    dragState = null;

    if (canceled) {
      updateSelectionHighlights();
      return;
    }

    if (!state.dragging) {
      if (state.wasAlreadySelected) {
        selectedSquare = null;
        updateSelectionHighlights();
      }
      return;
    }

    const aim = dragAimPoint(e, state);
    const dropSq = squareFromPoint(aim.x, aim.y);
    if (dropSq === null || dropSq === state.from) {
      updateSelectionHighlights();
      return;
    }
    if (!attemptMove(state.from, dropSq, false)) {
      updateSelectionHighlights();
    }
  }

  boardEl.addEventListener('pointermove', handlePointerMove);
  boardEl.addEventListener('pointerup', e => handlePointerEnd(e, false));
  boardEl.addEventListener('pointercancel', e => handlePointerEnd(e, true));
  // Fallback listeners on window in case pointer capture isn't supported
  window.addEventListener('pointermove', handlePointerMove);
  window.addEventListener('pointerup', e => handlePointerEnd(e, false));
  window.addEventListener('pointercancel', e => handlePointerEnd(e, true));
  // Extra iOS Safari guard: block touch-scrolling while dragging a piece on the board
  boardEl.addEventListener('touchmove', e => {
    if (mode === 'play' && dragState) e.preventDefault();
  }, { passive: false });
  boardEl.addEventListener('contextmenu', e => e.preventDefault());

  /* -------------------- Review Your Match (Stockfish Analysis & Stepping) -------------------- */
  function updateEvalBar(cpWhite, evalText) {
    const winPctWhite = REV.cpToWinPercent(cpWhite);
    const clampedPct = Math.max(4, Math.min(96, winPctWhite));
    evalFillWhite.style.height = `${clampedPct}%`;
    if (cpWhite >= 0) {
      evalScoreTop.textContent = '';
      evalScoreBottom.textContent = evalText;
    } else {
      evalScoreTop.textContent = evalText;
      evalScoreBottom.textContent = '';
    }
  }

  function renderReviewReportShell() {
    if (!reviewReport) return;
    reviewInputView.hidden = true;
    reviewReportView.hidden = false;
    evalBarEl.hidden = false;
    reviewNavBar.hidden = false;

    reportEngineBadge.textContent = reviewReport.engineName;
    reportOpening.textContent = reviewReport.opening;
    whiteAccVal.textContent = `${reviewReport.accuracy.w.toFixed(1)}%`;
    blackAccVal.textContent = `${reviewReport.accuracy.b.toFixed(1)}%`;

    // Build clickable color-coded move list
    let mHtml = '';
    const plies = reviewReport.plies;
    for (let i = 0; i < plies.length; i += 2) {
      const moveNum = Math.floor(i / 2) + 1;
      const wp = plies[i];
      const bp = plies[i + 1];
      mHtml += `<div class="rev-move-row">
        <span class="move-num">${moveNum}.</span>
        <button class="rev-move-btn" data-ply="${wp.ply}">
          <span>${wp.san}</span>
          <span class="rev-pill" style="background:${wp.category.color}" title="${wp.category.label}">${wp.category.symbol}</span>
        </button>
        ${bp ? `<button class="rev-move-btn" data-ply="${bp.ply}">
          <span>${bp.san}</span>
          <span class="rev-pill" style="background:${bp.category.color}" title="${bp.category.label}">${bp.category.symbol}</span>
        </button>` : '<span></span>'}
      </div>`;
    }
    reviewMovesList.innerHTML = mHtml;
    reviewMovesList.querySelectorAll('.rev-move-btn').forEach(btn => {
      btn.addEventListener('click', () => goToReviewPly(Number(btn.dataset.ply), true));
    });

    // Build Chess.com-style Category Breakdown Table
    const order = ['brilliant', 'great', 'best', 'excellent', 'good', 'book', 'inaccuracy', 'mistake', 'blunder'];
    summaryTable.innerHTML = order.map(key => {
      const cat = REV.CLASSIFICATIONS[key];
      const wCnt = reviewReport.counts.w[key] || 0;
      const bCnt = reviewReport.counts.b[key] || 0;
      return `<div class="summary-row">
        <span class="summary-count">${wCnt}</span>
        <div class="summary-label-cell">
          <span class="rev-pill" style="background:${cat.color}">${cat.symbol}</span>
          <span>${cat.label}</span>
        </div>
        <span class="summary-count">${bCnt}</span>
      </div>`;
    }).join('');
  }

  function renderReviewStep() {
    if (!reviewReport) {
      evalBarEl.hidden = true;
      reviewNavBar.hidden = true;
      return;
    }

    const total = reviewReport.plies.length;
    document.getElementById('revStartBtn').disabled = reviewPlyIndex <= 0;
    document.getElementById('revPrevBtn').disabled = reviewPlyIndex <= 0;
    document.getElementById('revNextBtn').disabled = reviewPlyIndex >= total;
    document.getElementById('revEndBtn').disabled = reviewPlyIndex >= total;

    reviewMovesList.querySelectorAll('.rev-move-btn').forEach(btn => {
      const isAct = Number(btn.dataset.ply) === reviewPlyIndex;
      btn.classList.toggle('active', isAct);
      if (isAct) btn.scrollIntoView({ block: 'nearest' });
    });

    if (reviewPlyIndex === 0) {
      updateEvalBar(reviewReport.startEvalCpWhite, reviewReport.startEvalText);
      coachBadge.textContent = '★';
      coachBadge.style.background = '#81b64c';
      coachMoveTitle.textContent = 'Starting Position';
      coachEval.textContent = reviewReport.startEvalText;
      coachText.textContent = `${total} moves analyzed by ${reviewReport.engineName}. Step forward with ▶ or click any move.`;
    } else {
      const ply = reviewReport.plies[reviewPlyIndex - 1];
      updateEvalBar(ply.evalCpWhite, ply.evalText);
      coachBadge.textContent = ply.category.symbol;
      coachBadge.style.background = ply.category.color;
      coachMoveTitle.textContent = `${ply.moveNum}.${ply.color === 'b' ? '..' : ''} ${ply.san} · ${ply.category.label}`;
      coachEval.textContent = ply.evalText;
      coachText.textContent = ply.coachText;
    }
  }

  function goToReviewPly(nextIdx, withSound = true) {
    if (!reviewReport) return;
    const clamped = Math.max(0, Math.min(reviewReport.plies.length, nextIdx));
    if (clamped === reviewPlyIndex) return;
    const prevIdx = reviewPlyIndex;
    reviewPlyIndex = clamped;
    renderBoard();
    renderPlayerBars();
    renderReviewStep();

    if (withSound && clamped > 0) {
      const ply = reviewReport.plies[clamped - 1];
      if (clamped === prevIdx + 1) {
        if (ply.inCheck) playSound('check');
        else if (ply.move.castle) playSound('castle');
        else if (ply.move.capture) playSound('capture');
        else playSound('move');
        animateMoveTransition([{ from: ply.move.from, to: ply.move.to }], null);
      } else {
        playSound('move');
      }
    }
  }

  async function runStockfishReview(pgnText) {
    if (reviewAbortCtrl) reviewAbortCtrl.abort();
    reviewAbortCtrl = new AbortController();

    analyzePgnBtn.disabled = true;
    reviewProgressBox.hidden = false;
    reviewProgressText.textContent = 'Connecting to Stockfish…';
    reviewProgressPct.textContent = '0%';
    reviewProgressFill.style.width = '0%';

    const result = await REV.analyzeGame(pgnText, {
      depth: 11,
      signal: reviewAbortCtrl.signal,
      onProgress: ({ stage, done, total, engineName }) => {
        if (stage === 'init') {
          reviewProgressText.textContent = engineName;
          return;
        }
        const pct = total > 0 ? Math.round((done / total) * 100) : 100;
        reviewProgressText.textContent = `${engineName} · Reviewing move ${done} / ${total}`;
        reviewProgressPct.textContent = `${pct}%`;
        reviewProgressFill.style.width = `${pct}%`;
      }
    });

    analyzePgnBtn.disabled = false;
    reviewProgressBox.hidden = true;
    reviewAbortCtrl = null;

    if (result.aborted) {
      notify('Analysis canceled.');
      return;
    }
    if (result.error) {
      notify(result.error);
      playSound('illegal');
      return;
    }

    reviewReport = result;
    reviewPlyIndex = 0;
    renderReviewReportShell();
    renderAll();
    notify(`Game Review complete (${result.engineName})!`);
  }

  analyzePgnBtn.addEventListener('click', () => {
    runStockfishReview(pgnInput.value);
  });

  cancelReviewBtn.addEventListener('click', () => {
    if (reviewAbortCtrl) reviewAbortCtrl.abort();
  });

  loadSamplePgnBtn.addEventListener('click', () => {
    pgnInput.value = SAMPLE_PGN;
    notify('Sample game loaded — click "Analyze with Stockfish"!');
  });

  loadLastMatchBtn.addEventListener('click', () => {
    if (!lastCompletedPGN) return;
    pgnInput.value = lastCompletedPGN;
    notify('Loaded your last completed match PGN.');
  });

  document.getElementById('newReviewBtn').addEventListener('click', () => {
    reviewReport = null;
    reviewPlyIndex = 0;
    reviewReportView.hidden = true;
    reviewInputView.hidden = false;
    evalBarEl.hidden = true;
    reviewNavBar.hidden = true;
    renderAll();
  });

  tabMovesBtn.addEventListener('click', () => {
    tabMovesBtn.classList.add('active');
    tabSummaryBtn.classList.remove('active');
    reviewMovesWrap.hidden = false;
    reviewSummaryWrap.hidden = true;
  });

  tabSummaryBtn.addEventListener('click', () => {
    tabSummaryBtn.classList.add('active');
    tabMovesBtn.classList.remove('active');
    reviewSummaryWrap.hidden = false;
    reviewMovesWrap.hidden = true;
  });

  document.getElementById('revStartBtn').addEventListener('click', () => goToReviewPly(0, false));
  document.getElementById('revPrevBtn').addEventListener('click', () => goToReviewPly(reviewPlyIndex - 1, true));
  document.getElementById('revNextBtn').addEventListener('click', () => goToReviewPly(reviewPlyIndex + 1, true));
  document.getElementById('revEndBtn').addEventListener('click', () => goToReviewPly(reviewReport ? reviewReport.plies.length : 0, false));
  document.getElementById('revFlipBtn').addEventListener('click', () => { flipped = !flipped; renderAll(); });

  /* -------------------- Mode Switching & Controls -------------------- */
  function setMode(nextMode) {
    if (nextMode === 'review' && matchLockedInFocus) {
      notify('Finish or resign your live match before switching to Review.');
      playSound('illegal');
      return;
    }

    mode = nextMode;
    arenaEl.dataset.mode = mode;
    document.getElementById('modePlayBtn').classList.toggle('active', mode === 'play');
    document.getElementById('modeReviewBtn').classList.toggle('active', mode === 'review');
    document.getElementById('modePlayBtn').setAttribute('aria-selected', String(mode === 'play'));
    document.getElementById('modeReviewBtn').setAttribute('aria-selected', String(mode === 'review'));

    const isReview = mode === 'review';
    gamePanel.hidden = isReview;
    reviewPanel.hidden = !isReview;
    belowBoardBar.hidden = isReview;
    timeControlBtn.hidden = isReview;
    gameOverModal.hidden = true;
    drawOfferBanner.hidden = true;
    selectedSquare = null;

    if (isReview) {
      if (clock.rafId) { cancelAnimationFrame(clock.rafId); clock.rafId = null; }
      focusMode = false;
      evalBarEl.hidden = !reviewReport;
      reviewNavBar.hidden = !reviewReport;
    } else {
      evalBarEl.hidden = true;
      reviewNavBar.hidden = true;
      if (clock.running && !clock.paused && game.status === 'playing') {
        clock.lastTick = performance.now();
        tickClock();
      }
    }
    syncFocusUI();
    renderAll();
  }

  function startNewGame() {
    game = E.createGame();
    selectedSquare = null;
    pendingPromotion = null;
    pendingDrawOffer = null;
    promotionModal.hidden = true;
    gameOverModal.hidden = true;
    matchLockedInFocus = false;
    resetClocks();
    syncFocusUI();
    renderAll();
  }

  document.getElementById('modePlayBtn').addEventListener('click', () => setMode('play'));
  document.getElementById('modeReviewBtn').addEventListener('click', () => setMode('review'));

  document.getElementById('newGameBtn').addEventListener('click', () => {
    if (matchLockedInFocus) {
      notify('Resign or draw the current match before starting a new game.');
      playSound('illegal');
      return;
    }
    startNewGame();
    notify('New standard chess game ready.');
  });

  document.getElementById('rematchBtn').addEventListener('click', () => {
    startNewGame();
    notify('New match ready!');
  });

  copyPgnBtn.addEventListener('click', () => {
    copyText(gameOverPgnText.value, 'Match PGN copied!');
    copyPgnBtn.textContent = 'Copied!';
    setTimeout(() => { copyPgnBtn.textContent = 'Copy PGN'; }, 1800);
  });

  sidebarCopyPgnBtn.addEventListener('click', () => {
    copyText(lastCompletedPGN, 'Last match PGN copied!');
  });

  reviewThisGameBtn.addEventListener('click', () => {
    const pgn = gameOverPgnText.value || lastCompletedPGN;
    gameOverModal.hidden = true;
    matchLockedInFocus = false;
    focusMode = false;
    setMode('review');
    if (pgn) {
      pgnInput.value = pgn;
      reviewReport = null;
      reviewReportView.hidden = true;
      reviewInputView.hidden = false;
      runStockfishReview(pgn);
    }
  });

  gameOverExitFocusBtn.addEventListener('click', () => {
    gameOverModal.hidden = true;
    tryExitFocusMode();
  });

  document.getElementById('reviewBoardBtn').addEventListener('click', () => {
    gameOverModal.hidden = true;
  });

  document.getElementById('undoBtn').addEventListener('click', () => {
    if (game.status !== 'playing') return;
    if (!E.undoMove(game)) return;
    selectedSquare = null;
    gameOverModal.hidden = true;
    playSound('move');
    renderAll();
  });

  document.getElementById('flipBtn').addEventListener('click', () => {
    flipped = !flipped;
    renderAll();
  });

  document.getElementById('pauseClockBtn').addEventListener('click', togglePauseClock);
  document.getElementById('drawBtn').addEventListener('click', handleOfferDraw);
  document.getElementById('resignBtn').addEventListener('click', handleResign);
  boardDrawBtn.addEventListener('click', handleOfferDraw);
  boardResignBtn.addEventListener('click', handleResign);
  acceptDrawBtn.addEventListener('click', handleAcceptDraw);
  declineDrawBtn.addEventListener('click', handleDeclineDraw);

  /* -------------------- Theme & Sound Controls -------------------- */
  document.getElementById('themeBtn').addEventListener('click', e => {
    e.stopPropagation();
    themePopover.hidden = !themePopover.hidden;
  });

  document.querySelectorAll('.theme-option').forEach(btn => {
    btn.addEventListener('click', () => {
      document.body.dataset.theme = btn.dataset.theme;
      document.querySelectorAll('.theme-option').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      themePopover.hidden = true;
    });
  });

  document.addEventListener('click', e => {
    if (!themePopover.hidden && !themePopover.contains(e.target) && e.target.id !== 'themeBtn') {
      themePopover.hidden = true;
    }
  });

  document.getElementById('soundBtn').addEventListener('click', () => {
    soundEnabled = !soundEnabled;
    document.getElementById('soundIconOn').hidden = !soundEnabled;
    document.getElementById('soundIconOff').hidden = soundEnabled;
    document.getElementById('soundBtn').title = soundEnabled ? 'Sound on' : 'Sound muted';
    if (soundEnabled) playSound('move');
  });

  /* -------------------- Time Control Modal -------------------- */
  function openTimeModal() {
    whiteMinutesInput.value = timeConfig.unlimited ? 0 : Math.round(timeConfig.wBaseMs / 60000);
    whiteIncrementInput.value = timeConfig.unlimited ? 0 : Math.round(timeConfig.wIncMs / 1000);
    blackMinutesInput.value = timeConfig.unlimited ? 0 : Math.round(timeConfig.bBaseMs / 60000);
    blackIncrementInput.value = timeConfig.unlimited ? 0 : Math.round(timeConfig.bIncMs / 1000);
    syncTimeCheckbox.checked = whiteMinutesInput.value === blackMinutesInput.value && whiteIncrementInput.value === blackIncrementInput.value;
    timeModal.hidden = false;
  }

  timeControlBtn.addEventListener('click', openTimeModal);
  document.getElementById('closeTimeModalBtn').addEventListener('click', () => { timeModal.hidden = true; });
  document.getElementById('cancelTimeBtn').addEventListener('click', () => { timeModal.hidden = true; });
  timeModal.addEventListener('click', e => { if (e.target === timeModal) timeModal.hidden = true; });

  document.querySelectorAll('.preset-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const min = Number(btn.dataset.min);
      const inc = Number(btn.dataset.inc);
      document.querySelectorAll('.preset-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      whiteMinutesInput.value = min;
      whiteIncrementInput.value = inc;
      blackMinutesInput.value = min;
      blackIncrementInput.value = inc;
      syncTimeCheckbox.checked = true;
    });
  });

  function syncBlackFromWhite() {
    if (!syncTimeCheckbox.checked) return;
    blackMinutesInput.value = whiteMinutesInput.value;
    blackIncrementInput.value = whiteIncrementInput.value;
  }

  whiteMinutesInput.addEventListener('input', () => { document.querySelectorAll('.preset-btn').forEach(b => b.classList.remove('active')); syncBlackFromWhite(); });
  whiteIncrementInput.addEventListener('input', () => { document.querySelectorAll('.preset-btn').forEach(b => b.classList.remove('active')); syncBlackFromWhite(); });
  blackMinutesInput.addEventListener('input', () => { document.querySelectorAll('.preset-btn').forEach(b => b.classList.remove('active')); syncTimeCheckbox.checked = false; });
  blackIncrementInput.addEventListener('input', () => { document.querySelectorAll('.preset-btn').forEach(b => b.classList.remove('active')); syncTimeCheckbox.checked = false; });
  syncTimeCheckbox.addEventListener('change', syncBlackFromWhite);

  document.getElementById('applyTimeBtn').addEventListener('click', () => {
    const wMin = Math.max(0, Math.min(180, Number(whiteMinutesInput.value) || 0));
    const wInc = Math.max(0, Math.min(60, Number(whiteIncrementInput.value) || 0));
    const bMin = Math.max(0, Math.min(180, Number(blackMinutesInput.value) || 0));
    const bInc = Math.max(0, Math.min(60, Number(blackIncrementInput.value) || 0));
    const unlimited = wMin === 0 && bMin === 0;
    timeConfig = {
      wBaseMs: unlimited ? 600000 : Math.max(10000, wMin * 60 * 1000),
      wIncMs: wInc * 1000,
      bBaseMs: unlimited ? 600000 : Math.max(10000, bMin * 60 * 1000),
      bIncMs: bInc * 1000,
      unlimited
    };
    updateTimeLabel();
    timeModal.hidden = true;
    startNewGame();
    notify(unlimited ? 'Unlimited time selected.' : `Clock set: ${timeControlLabel.textContent}`);
  });

  /* -------------------- Keyboard Shortcuts -------------------- */
  window.addEventListener('keydown', e => {
    if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;
    if (e.key === 'f' || e.key === 'F') {
      flipped = !flipped;
      renderAll();
    } else if (mode === 'review' && reviewReport) {
      if (e.key === 'ArrowLeft') { e.preventDefault(); goToReviewPly(reviewPlyIndex - 1, true); }
      else if (e.key === 'ArrowRight') { e.preventDefault(); goToReviewPly(reviewPlyIndex + 1, true); }
      else if (e.key === 'Home') { e.preventDefault(); goToReviewPly(0, false); }
      else if (e.key === 'End') { e.preventDefault(); goToReviewPly(reviewReport.plies.length, false); }
    } else if (mode === 'play') {
      if (e.key === 'z' || e.key === 'Z') {
        document.getElementById('undoBtn').click();
      } else if (e.code === 'Space') {
        e.preventDefault();
        togglePauseClock();
      } else if (e.key === 'Escape') {
        if (focusMode) tryExitFocusMode();
        timeModal.hidden = true;
        themePopover.hidden = true;
        if (pendingPromotion) promotionCancelBtn.click();
      }
    }
  });

  /* -------------------- Init -------------------- */
  brandIconEl.innerHTML = SVGS.wn;
  updateTimeLabel();
  syncFocusUI();
  renderAll();
})();
