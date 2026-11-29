/* ChepieMove — Play Bots (200–2000 ELO), 3D Animations, PGN Export & Stockfish 19 Game Review */
(function () {
  const E = window.ChessEngine;
  const SVGS = window.PIECE_SVGS;
  const BOT = window.BotEngine;
  const REV = window.ReviewEngine;

  const SAMPLE_PGN = `[Event "Chess.com Classic Tactical Sample"]
[Site "ChepieMove"]
[Date "2026.11.29"]
[White "Player 1"]
[Black "Player 2"]
[Result "1-0"]

1. e4 e5 2. Nf3 Nc6 3. Bc4 Bc5 4. c3 Nf6 5. d4 exd4 6. cxd4 Bb4+ 7. Bd2 Bxd2+ 8. Nbxd2 d5 9. exd5 Nxd5 10. Qb3 Nce7 11. O-O O-O 12. Rfe1 c6 13. Ne4 b5 14. Bd3 Nf4 15. Bc2 Be6 16. Qe3 Ned5 17. Qd2 Nxg2 18. Kxg2 Bh3+ 19. Kxh3 Qd7+ 20. Kg2 Qg4+ 21. Ng3 Nf4+ 22. Kg1 Qxf3 23. Be4 Nh3+ 24. Kf1 Qg4 25. Bxc6 1-0`;

  // DOM Elements
  const arenaEl = document.getElementById('arena');
  const boardStageEl = document.getElementById('boardStage');
  const boardEl = document.getElementById('board');
  const boardArrowLayer = document.getElementById('boardArrowLayer');
  const confettiLayer = document.getElementById('confettiLayer');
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
  const topEloChip = document.getElementById('topEloChip');
  const bottomEloChip = document.getElementById('bottomEloChip');
  const topTurnBadge = document.getElementById('topTurnBadge');
  const bottomTurnBadge = document.getElementById('bottomTurnBadge');
  const topCapturedEl = document.getElementById('topCaptured');
  const bottomCapturedEl = document.getElementById('bottomCaptured');
  const botSpeechBubble = document.getElementById('botSpeechBubble');
  const mobileMoveRibbonEl = document.getElementById('mobileMoveRibbon');

  // Bot Setup & Match Views
  const botSetupView = document.getElementById('botSetupView');
  const botMatchView = document.getElementById('botMatchView');
  const botSpotlightAvatar = document.getElementById('botSpotlightAvatar');
  const botSpotlightName = document.getElementById('botSpotlightName');
  const botSpotlightElo = document.getElementById('botSpotlightElo');
  const botSpotlightTier = document.getElementById('botSpotlightTier');
  const botSpotlightQuote = document.getElementById('botSpotlightQuote');
  const botEngineHint = document.getElementById('botEngineHint');
  const botEloGrid = document.getElementById('botEloGrid');
  const pickWhiteBtn = document.getElementById('pickWhiteBtn');
  const pickBlackBtn = document.getElementById('pickBlackBtn');
  const startBotMatchBtn = document.getElementById('startBotMatchBtn');
  const setupCopyPgnBtn = document.getElementById('setupCopyPgnBtn');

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
  const boardResignBtn = document.getElementById('boardResignBtn');

  const view3dBtn = document.getElementById('view3dBtn');
  const match3dBtn = document.getElementById('match3dBtn');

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

  const themePopover = document.getElementById('themePopover');
  const dragGhost = document.getElementById('dragGhost');
  const toastEl = document.getElementById('toast');

  // Application State
  let mode = 'play'; // 'play' (Play Bots) | 'review' (Review Your Match)
  let game = E.createGame();
  let selectedBot = BOT.getBotByElo(800);
  let playerColor = 'w'; // 'w' | 'b'
  let matchStarted = false;
  let botThinking = false;
  let botMoveToken = 0;

  let flipped = false;
  let view3D = false;
  let selectedSquare = null;
  let pendingPromotion = null;
  let soundEnabled = true;
  let audioCtx = null;

  // Focus Mode & PGN State
  let focusMode = false;
  let matchLockedInFocus = false;
  let lastCompletedPGN = '';

  // Review Mode State
  let reviewReport = null;
  let reviewPlyIndex = 0;
  let reviewDepth = 15;
  let reviewAbortCtrl = null;

  // Pointer Drag State
  let dragState = null;

  const botColor = () => E.opposite(playerColor);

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
    } else if (kind === 'victory') {
      playTone(523, 0.12, 'triangle', 0.13, 0);
      playTone(659, 0.12, 'triangle', 0.13, 0.1);
      playTone(784, 0.14, 'triangle', 0.14, 0.2);
      playTone(1046, 0.34, 'triangle', 0.15, 0.32);
    } else if (kind === 'illegal') {
      playWoodImpact(ctx, now, { noiseFreq: 320, noiseQ: 2.2, noiseDur: 0.025, noiseGain: 0.14, bodyStart: 115, bodyEnd: 55, bodyDur: 0.055, bodyGain: 0.22 });
    }
  }

  /* -------------------- Toast, Speech Bubble, Confetti & PGN Helpers -------------------- */
  let toastTimer = null;
  function notify(msg) {
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove('show'), 2600);
  }

  let speechTimer = null;
  function botSay(text, durationMs = 4500) {
    if (mode !== 'play') return;
    botSpeechBubble.textContent = text;
    botSpeechBubble.hidden = false;
    clearTimeout(speechTimer);
    if (durationMs > 0) {
      speechTimer = setTimeout(() => { botSpeechBubble.hidden = true; }, durationMs);
    }
  }

  function launchVictoryConfetti() {
    confettiLayer.innerHTML = '';
    const colors = ['#81b64c', '#f7c631', '#1baca6', '#ffffff', '#e58f2a', '#5c9ce6'];
    for (let i = 0; i < 36; i += 1) {
      const bit = document.createElement('span');
      bit.className = 'confetti-bit';
      bit.style.left = `${5 + Math.random() * 90}%`;
      bit.style.top = `${-10 - Math.random() * 40}px`;
      bit.style.background = colors[i % colors.length];
      bit.style.animationDelay = `${Math.random() * 0.35}s`;
      confettiLayer.appendChild(bit);
    }
    setTimeout(() => { confettiLayer.innerHTML = ''; }, 1900);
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
    const whiteName = playerColor === 'w' ? 'You' : `${selectedBot.name} (${selectedBot.elo})`;
    const blackName = playerColor === 'b' ? 'You' : `${selectedBot.name} (${selectedBot.elo})`;
    const termination = winner
      ? `${winner === 'w' ? whiteName : blackName} won by ${reason}`
      : `Game drawn by ${reason}`;
    return E.exportPGN(history, {
      event: `ChepieMove vs ${selectedBot.name} (${selectedBot.elo} ELO)`,
      site: 'ChepieMove',
      white: whiteName,
      black: blackName,
      result,
      termination
    });
  }

  function saveCompletedPGN(pgn) {
    lastCompletedPGN = pgn;
    sidebarCopyPgnBtn.hidden = !pgn;
    setupCopyPgnBtn.hidden = !pgn;
    loadLastMatchBtn.hidden = !pgn;
  }

  /* -------------------- 3D Tabletop View & Focus Mode -------------------- */
  function toggle3DView() {
    view3D = !view3D;
    document.body.classList.toggle('view-3d', view3D);
    view3dBtn.classList.toggle('active', view3D);
    match3dBtn.classList.toggle('active', view3D);
    notify(view3D ? '3D Tabletop View enabled' : 'Classic 2D View enabled');
  }

  view3dBtn.addEventListener('click', toggle3DView);
  match3dBtn.addEventListener('click', toggle3DView);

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
    if (!silent) notify(lockedByMatch ? `Match vs ${selectedBot.name} (${selectedBot.elo}) — Focus Mode active` : 'Focus Mode enabled');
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

  /* -------------------- Bot Setup UI (200..2000 ELO + White/Black Picker) -------------------- */
  function buildBotGrid() {
    botEloGrid.innerHTML = '';
    BOT.BOTS.forEach(bot => {
      const btn = document.createElement('button');
      btn.className = `bot-card-btn${bot.elo === selectedBot.elo ? ' active' : ''}`;
      btn.dataset.elo = bot.elo;
      btn.setAttribute('role', 'option');
      btn.setAttribute('aria-selected', String(bot.elo === selectedBot.elo));
      btn.innerHTML = `
        <span class="bot-card-emoji">${bot.avatar}</span>
        <span class="bot-card-elo">${bot.elo}</span>
        <span class="bot-card-name">${bot.name}</span>
      `;
      btn.addEventListener('click', () => {
        selectedBot = bot;
        if (bot.elo >= 1100) BOT.prewarm();
        updateBotSpotlight();
        renderPlayerBars();
        playSound('move');
      });
      botEloGrid.appendChild(btn);
    });
  }

  function updateBotSpotlight() {
    botSpotlightAvatar.textContent = selectedBot.avatar;
    botSpotlightName.textContent = selectedBot.name;
    botSpotlightElo.textContent = `${selectedBot.elo} ELO`;
    botSpotlightTier.textContent = `${selectedBot.tier} Bot`;
    botSpotlightQuote.textContent = `“${selectedBot.quote}”`;
    botEngineHint.textContent = selectedBot.elo >= 1100 ? 'Stockfish 19 NNUE' : 'Instant Calibrated AI';
    startBotMatchBtn.textContent = `▶ Play vs ${selectedBot.name} (${selectedBot.elo})`;

    botEloGrid.querySelectorAll('.bot-card-btn').forEach(btn => {
      const isAct = Number(btn.dataset.elo) === selectedBot.elo;
      btn.classList.toggle('active', isAct);
      btn.setAttribute('aria-selected', String(isAct));
    });
  }

  function selectPlayerSide(color) {
    playerColor = color;
    flipped = color === 'b';
    pickWhiteBtn.classList.toggle('active', color === 'w');
    pickBlackBtn.classList.toggle('active', color === 'b');
    pickWhiteBtn.setAttribute('aria-pressed', String(color === 'w'));
    pickBlackBtn.setAttribute('aria-pressed', String(color === 'b'));
    triggerBoardFlip3D();
    renderAll();
  }

  pickWhiteBtn.addEventListener('click', () => selectPlayerSide('w'));
  pickBlackBtn.addEventListener('click', () => selectPlayerSide('b'));

  function showSetupSidebar() {
    matchStarted = false;
    botThinking = false;
    botMoveToken += 1;
    botSetupView.hidden = false;
    botMatchView.hidden = true;
    botSpeechBubble.hidden = true;
    syncFocusUI();
    renderAll();
  }

  function startBotMatch(alreadyMovedFirst = false) {
    botMoveToken += 1;
    if (!alreadyMovedFirst) {
      game = E.createGame();
      selectedSquare = null;
      pendingPromotion = null;
      promotionModal.hidden = true;
      gameOverModal.hidden = true;
      flipped = playerColor === 'b';
    }
    BOT.resetBotGame();
    if (selectedBot.elo >= 1100) BOT.prewarm();

    matchStarted = true;
    botSetupView.hidden = true;
    botMatchView.hidden = false;
    enterFocusMode(true, false);
    botSay(BOT.pickReaction('start'), 4000);
    renderAll();

    // If player chose Black, White Bot makes the opening move immediately!
    if (!alreadyMovedFirst && playerColor === 'b') {
      scheduleBotMove(200);
    }
  }

  startBotMatchBtn.addEventListener('click', () => startBotMatch(false));

  /* -------------------- Instant Bot Turn Execution -------------------- */
  function scheduleBotMove(delayMs = 130) {
    if (mode !== 'play' || !matchStarted || game.status !== 'playing') return;
    if (game.turn !== botColor()) return;

    const myToken = ++botMoveToken;
    botThinking = true;
    renderPlayerBars();
    renderStatus();

    setTimeout(async () => {
      if (myToken !== botMoveToken || mode !== 'play' || game.status !== 'playing' || game.turn !== botColor()) {
        botThinking = false;
        return;
      }

      const botMove = await BOT.getBotMove(game, selectedBot.elo);

      if (myToken !== botMoveToken || mode !== 'play' || game.status !== 'playing' || game.turn !== botColor()) {
        botThinking = false;
        return;
      }

      botThinking = false;
      if (!botMove) return;

      commitMove(botMove.from, botMove.to, botMove.promotion || 'q', true, true);
    }, delayMs);
  }

  /* -------------------- Board Geometry, 3D Animations & Arrow Helpers -------------------- */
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

  function triggerBoardFlip3D() {
    boardStageEl.classList.remove('flipping-3d');
    void boardStageEl.offsetWidth;
    boardStageEl.classList.add('flipping-3d');
    setTimeout(() => boardStageEl.classList.remove('flipping-3d'), 440);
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
        const ring = document.createElement('div');
        ring.className = 'capture-ring';
        capSq.appendChild(ring);
        capSq.appendChild(ghost);
        setTimeout(() => { ghost.remove(); ring.remove(); }, 340);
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
      pieceEl.style.transform = `translate3d(${dx}px, ${dy}px, 14px) scale(1.12)`;
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          pieceEl.style.transition = 'transform 220ms cubic-bezier(0.2, 0.9, 0.25, 1)';
          pieceEl.style.transform = 'translate3d(0, 0, 0) scale(1)';
          const cleanup = () => {
            pieceEl.classList.remove('animating');
            pieceEl.style.transition = '';
            pieceEl.style.transform = '';
            pieceEl.classList.add('landed');
            setTimeout(() => pieceEl.classList.remove('landed'), 230);
          };
          pieceEl.addEventListener('transitionend', cleanup, { once: true });
          setTimeout(cleanup, 240);
        });
      });
    });
  }

  /* -------------------- Board & Player Rendering -------------------- */
  function getActiveBoardData() {
    if (mode === 'review') {
      if (!reviewReport) return { board: E.createStandardBoard(), lastMove: null, reviewPly: null };
      if (reviewPlyIndex === 0) return { board: reviewReport.startBoard, lastMove: null, reviewPly: null };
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

    if (mode === 'play' && selectedSquare !== null && game.turn === playerColor && !botThinking) {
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

      if (lastMove && (sqIndex === lastMove.from || sqIndex === lastMove.to)) sq.classList.add('last-move');
      if (mode === 'play' && sqIndex === selectedSquare) sq.classList.add('selected');
      if ((whiteInCheck && sqIndex === whiteKingSq) || (blackInCheck && sqIndex === blackKingSq)) sq.classList.add('in-check');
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
        const isBotPiece = mode === 'play' && piece[0] !== playerColor;
        pieceEl.className = `piece${isBotPiece ? ' bot-piece' : ''}`;
        pieceEl.dataset.piece = piece;
        pieceEl.innerHTML = SVGS[piece];
        sq.appendChild(pieceEl);
      }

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

    if (reviewPly && ['inaccuracy', 'mistake', 'blunder'].includes(reviewPly.category.key) && reviewPly.bestUCI && reviewPly.bestUCI !== reviewPly.uci) {
      drawBestMoveArrow(reviewPly.bestUCI);
    }
  }

  function updateSelectionHighlights() {
    const legalMap = new Map();
    if (mode === 'play' && selectedSquare !== null && game.turn === playerColor && !botThinking) {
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

    const setupBar = (bar, avatar, nameEl, eloEl, badgeEl, capEl, color) => {
      bar.dataset.color = color;
      const isBotSide = mode === 'play' && color === botColor();
      const isTurn = mode === 'play' && game.status === 'playing' && game.turn === color && (matchStarted || color === 'w');

      bar.classList.toggle('active-turn', isTurn);
      avatar.className = `player-avatar ${color === 'w' ? 'white-avatar' : 'black-avatar'}`;

      if (mode === 'review') {
        avatar.innerHTML = SVGS[color + 'k'];
        nameEl.textContent = color === 'w'
          ? (reviewReport?.headers?.White || 'White')
          : (reviewReport?.headers?.Black || 'Black');
        eloEl.hidden = true;
        badgeEl.hidden = true;
      } else if (isBotSide) {
        avatar.textContent = selectedBot.avatar;
        nameEl.textContent = selectedBot.name;
        eloEl.textContent = `${selectedBot.elo} ELO`;
        eloEl.hidden = false;
        badgeEl.textContent = botThinking ? 'Moving…' : 'Bot';
        badgeEl.hidden = !isTurn;
      } else {
        avatar.innerHTML = SVGS[color + 'k'];
        nameEl.textContent = `You (${color === 'w' ? 'White' : 'Black'})`;
        eloEl.hidden = true;
        badgeEl.textContent = 'Your Turn';
        badgeEl.hidden = !isTurn;
      }

      const captured = color === 'w' ? mat.capturedByWhite : mat.capturedByBlack;
      const advantage = color === 'w' ? mat.whiteAdvantage : mat.blackAdvantage;
      capEl.innerHTML = captured
        .map(p => `<span class="captured-icon">${SVGS[p]}</span>`)
        .join('') + (advantage > 0 ? `<span class="material-adv">+${advantage}</span>` : '');
    };

    setupBar(topPlayerBar, topAvatarEl, topPlayerName, topEloChip, topTurnBadge, topCapturedEl, topColor);
    setupBar(bottomPlayerBar, bottomAvatarEl, bottomPlayerName, bottomEloChip, bottomTurnBadge, bottomCapturedEl, bottomColor);
  }

  function renderStatus() {
    const inCheck = E.isKingInCheck(game.board, game.turn);
    const isPlayerTurn = game.turn === playerColor;

    statusBanner.classList.remove('in-check', 'game-over');
    statusDot.className = 'status-dot';

    if (game.status === 'playing') {
      if (inCheck) {
        statusBanner.classList.add('in-check');
        statusDot.classList.add('check');
        statusHeadline.textContent = isPlayerTurn ? 'You are in Check!' : `${selectedBot.name} is in Check!`;
        statusDetail.textContent = isPlayerTurn ? 'Move your King, block, or capture the attacker' : `${selectedBot.name} must escape check`;
      } else {
        if (game.turn === 'b') statusDot.classList.add('black');
        statusHeadline.textContent = isPlayerTurn ? 'Your turn' : `${selectedBot.name} is moving…`;
        statusDetail.textContent = `Playing vs ${selectedBot.name} (${selectedBot.elo} ELO)`;
      }
    } else {
      statusBanner.classList.add('game-over');
      if (game.winner === playerColor) statusHeadline.textContent = 'You win!';
      else if (game.winner === botColor()) statusHeadline.textContent = `${selectedBot.name} wins`;
      else statusHeadline.textContent = 'Draw';
      statusDetail.textContent = game.endReason || 'Game over';
    }

    const canAct = matchStarted && game.status === 'playing' && !botThinking;
    const minUndoPlies = playerColor === 'w' ? 2 : 3;
    document.getElementById('undoBtn').disabled = !canAct || game.history.length < minUndoPlies;
    document.getElementById('drawBtn').disabled = !canAct;
    document.getElementById('resignBtn').disabled = !canAct;
    boardDrawBtn.disabled = !canAct;
    boardResignBtn.disabled = !canAct;
    syncFocusUI();
  }

  function renderMoveHistory() {
    const count = game.history.length;
    movesCountEl.textContent = `${count} ${count === 1 ? 'ply' : 'plies'}`;
    if (count === 0) {
      movesListEl.innerHTML = '<div class="moves-empty">Make your opening move!</div>';
      mobileMoveRibbonEl.innerHTML = `<span class="ribbon-empty">Ready vs ${selectedBot.name} (${selectedBot.elo} ELO)</span>`;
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

  function attemptPlayerMove(from, to, animate = true) {
    // Strictly enforce: player can ONLY move their own color on their own turn!
    if (game.turn !== playerColor || botThinking) return false;
    const movingPiece = game.board[from];
    if (!movingPiece || movingPiece[0] !== playerColor) return false;

    const legal = E.getLegalMovesForSquare(game, from);
    const matching = legal.filter(m => m.to === to);
    if (matching.length === 0) {
      notify('Illegal move');
      playSound('illegal');
      shakeSquare(from);
      return false;
    }
    if (matching.some(m => m.promotion)) {
      pendingPromotion = { from, to, color: playerColor, animate };
      openPromotionModal(playerColor);
      return true;
    }
    return commitMove(from, to, 'q', animate, false);
  }

  function commitMove(from, to, promotion, animate, isBotMove = false) {
    const record = E.makeMove(game, from, to, promotion);
    if (!record) return false;

    selectedSquare = null;

    // If player moved directly as White before pressing Start, auto-start match & enter Focus Mode!
    if (!matchStarted && !isBotMove) {
      startBotMatch(true);
    }

    let finishedPGN = '';
    if (game.status !== 'playing') {
      finishedPGN = buildMatchPGN(game.history, game.winner, game.endReason);
      saveCompletedPGN(finishedPGN);
      unlockFocusAfterGameEnd();
      if (game.winner === playerColor) {
        playSound('victory');
        launchVictoryConfetti();
        botSay(BOT.pickReaction('playerWin'), 6000);
      } else {
        playSound('gameover');
        if (game.winner === botColor()) botSay(BOT.pickReaction('botWin'), 6000);
      }
    } else if (record.inCheck) {
      playSound('check');
      botSay(BOT.pickReaction(isBotMove ? 'botCheck' : 'check'), 3500);
    } else if (record.move.promotion) {
      playSound('promote');
    } else if (record.move.castle) {
      playSound('castle');
      if (!isBotMove) botSay(BOT.pickReaction('castle'), 3200);
    } else if (record.move.capture) {
      playSound('capture');
      if (E.PIECE_VALUES[record.move.capture[1]] >= 3) {
        botSay(BOT.pickReaction(isBotMove ? 'botCapture' : 'capture'), 3200);
      }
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
      setTimeout(() => showGameOverModal({ winner: game.winner, reason: game.endReason, pgn: finishedPGN }), 280);
    } else if (!isBotMove && game.turn === botColor()) {
      // Trigger Bot's instant response!
      scheduleBotMove(120);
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
        if (req) commitMove(req.from, req.to, type, req.animate, false);
      });
      promotionChoices.appendChild(btn);
    });
    promotionModal.hidden = false;
  }

  promotionCancelBtn.addEventListener('click', () => {
    pendingPromotion = null;
    promotionModal.hidden = true;
    selectedSquare = null;
    updateSelectionHighlights();
  });

  function showGameOverModal({ winner, reason, pgn } = {}) {
    const w = winner !== undefined ? winner : game.winner;
    const r = reason || game.endReason || 'Game over';
    const pgnStr = pgn || lastCompletedPGN;

    if (w === 'w') gameOverScore.textContent = '1 – 0';
    else if (w === 'b') gameOverScore.textContent = '0 – 1';
    else gameOverScore.textContent = '½ – ½';

    if (w === playerColor) gameOverTitle.textContent = 'You Win!';
    else if (w === botColor()) gameOverTitle.textContent = `${selectedBot.name} Wins`;
    else gameOverTitle.textContent = 'Draw';

    gameOverReason.textContent = `by ${r}`;
    gameOverPgnText.value = pgnStr || '';
    document.getElementById('gameOverPgnBox').hidden = !pgnStr;
    reviewThisGameBtn.hidden = !pgnStr;
    gameOverExitFocusBtn.hidden = !focusMode;
    gameOverModal.hidden = false;
  }

  /* -------------------- Bot Draw Evaluation & Resign Handlers -------------------- */
  function handleOfferDrawToBot() {
    if (!matchStarted || game.status !== 'playing' || botThinking) return;
    const accepted = BOT.evaluateDrawOffer(game, botColor());
    if (accepted) {
      botMoveToken += 1;
      game.status = 'draw';
      game.winner = null;
      game.endReason = `${selectedBot.name} accepted draw`;
      const pgn = buildMatchPGN(game.history, null, 'mutual agreement');
      saveCompletedPGN(pgn);
      unlockFocusAfterGameEnd();
      playSound('gameover');
      botSay('Fair enough — draw accepted!', 4500);
      renderAll();
      showGameOverModal({ winner: null, reason: 'Mutual agreement', pgn });
      notify(`${selectedBot.name} accepted your draw offer!`);
    } else {
      playSound('illegal');
      const line = BOT.pickReaction('drawDeclined');
      botSay(line, 4000);
      notify(`${selectedBot.name} (${selectedBot.elo}) declined your draw offer.`);
    }
  }

  function handleResign() {
    if (!matchStarted || game.status !== 'playing') return;
    botMoveToken += 1;
    botThinking = false;
    const winner = botColor();
    const reason = 'Resignation';

    // Save completed match PGN BEFORE resetting board to standard placement
    const pgn = buildMatchPGN(game.history, winner, 'resignation');
    saveCompletedPGN(pgn);
    unlockFocusAfterGameEnd();

    // Reset board back to standard starting piece placement
    game = E.createGame();
    matchStarted = false;
    selectedSquare = null;
    pendingPromotion = null;
    promotionModal.hidden = true;

    playSound('gameover');
    botSay('Good game! Ready for a rematch anytime.', 5000);
    renderAll();

    statusBanner.classList.add('game-over');
    statusHeadline.textContent = `${selectedBot.name} wins`;
    statusDetail.textContent = 'You resigned · Board reset to starting position';
    showGameOverModal({ winner, reason, pgn });
    notify('You resigned. Board reset — copy PGN, review match, or exit Focus Mode.');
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
    const offsetY = state.isTouch ? -Math.min(42, state.size * 0.5) : 0;
    return { x: e.clientX, y: e.clientY + offsetY };
  }

  boardEl.addEventListener('pointerdown', e => {
    if (mode !== 'play' || !e.isPrimary || pendingPromotion || game.status !== 'playing' || botThinking) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;

    // Never allow interacting if it's the Bot's turn (e.g., before clicking Start when Black is chosen)
    if (game.turn !== playerColor) {
      if (!matchStarted && playerColor === 'b') {
        notify(`Click "Play vs ${selectedBot.name}" so White Bot plays first!`);
      }
      return;
    }

    const sqIndex = squareFromPoint(e.clientX, e.clientY);
    if (sqIndex === null) return;

    const piece = game.board[sqIndex];
    // Strictly allow touching ONLY the player's own pieces — Bot pieces can NEVER be moved or altered
    const isOwnPiece = piece && piece[0] === playerColor;

    if (selectedSquare !== null && selectedSquare !== sqIndex) {
      const legal = E.getLegalMovesForSquare(game, selectedSquare);
      if (legal.some(m => m.to === sqIndex)) {
        attemptPlayerMove(selectedSquare, sqIndex, true);
        return;
      }
    }

    if (!isOwnPiece) {
      if (selectedSquare !== null) {
        attemptPlayerMove(selectedSquare, sqIndex, true);
        selectedSquare = null;
        updateSelectionHighlights();
      }
      return;
    }

    if (e.pointerType === 'touch') e.preventDefault();

    const wasAlreadySelected = selectedSquare === sqIndex;
    selectedSquare = sqIndex;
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

    if (canceled) { updateSelectionHighlights(); return; }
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
    if (!attemptPlayerMove(state.from, dropSq, false)) updateSelectionHighlights();
  }

  boardEl.addEventListener('pointermove', handlePointerMove);
  boardEl.addEventListener('pointerup', e => handlePointerEnd(e, false));
  boardEl.addEventListener('pointercancel', e => handlePointerEnd(e, true));
  window.addEventListener('pointermove', handlePointerMove);
  window.addEventListener('pointerup', e => handlePointerEnd(e, false));
  window.addEventListener('pointercancel', e => handlePointerEnd(e, true));
  boardEl.addEventListener('touchmove', e => { if (mode === 'play' && dragState) e.preventDefault(); }, { passive: false });
  boardEl.addEventListener('contextmenu', e => e.preventDefault());

  /* -------------------- Review Your Match (Stockfish 19 NNUE) -------------------- */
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
    reviewProgressText.textContent = 'Loading Stockfish 19 NNUE…';
    reviewProgressPct.textContent = '0%';
    reviewProgressFill.style.width = '0%';

    const result = await REV.analyzeGame(pgnText, {
      depth: reviewDepth,
      signal: reviewAbortCtrl.signal,
      onProgress: ({ stage, done, total, engineName }) => {
        if (stage === 'init') { reviewProgressText.textContent = engineName; return; }
        const pct = total > 0 ? Math.round((done / total) * 100) : 100;
        reviewProgressText.textContent = `${engineName} · Reviewing move ${done} / ${total}`;
        reviewProgressPct.textContent = `${pct}%`;
        reviewProgressFill.style.width = `${pct}%`;
      }
    });

    analyzePgnBtn.disabled = false;
    reviewProgressBox.hidden = true;
    reviewAbortCtrl = null;

    if (result.aborted) { notify('Analysis canceled.'); return; }
    if (result.error) { notify(result.error); playSound('illegal'); return; }

    reviewReport = result;
    reviewPlyIndex = 0;
    renderReviewReportShell();
    renderAll();
    notify(`Game Review complete (${result.engineName})!`);
  }

  analyzePgnBtn.addEventListener('click', () => runStockfishReview(pgnInput.value));
  document.querySelectorAll('#depthPills .depth-pill').forEach(btn => {
    btn.addEventListener('click', () => {
      reviewDepth = Number(btn.dataset.depth) || 15;
      document.querySelectorAll('#depthPills .depth-pill').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
    });
  });
  cancelReviewBtn.addEventListener('click', () => { if (reviewAbortCtrl) reviewAbortCtrl.abort(); });
  loadSamplePgnBtn.addEventListener('click', () => { pgnInput.value = SAMPLE_PGN; notify('Sample game loaded — click "Analyze with Stockfish 19"!'); });
  loadLastMatchBtn.addEventListener('click', () => { if (lastCompletedPGN) { pgnInput.value = lastCompletedPGN; notify('Loaded your last completed match PGN.'); } });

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
  document.getElementById('revFlipBtn').addEventListener('click', () => { flipped = !flipped; triggerBoardFlip3D(); renderAll(); });

  /* -------------------- Mode Switching & Controls -------------------- */
  function setMode(nextMode) {
    if (nextMode === 'review' && matchLockedInFocus) {
      notify('Finish or resign your bot match before switching to Review.');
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
    gameOverModal.hidden = true;
    selectedSquare = null;

    if (isReview) {
      focusMode = false;
      botSpeechBubble.hidden = true;
      evalBarEl.hidden = !reviewReport;
      reviewNavBar.hidden = !reviewReport;
    } else {
      evalBarEl.hidden = true;
      reviewNavBar.hidden = true;
    }
    syncFocusUI();
    renderAll();
  }

  document.getElementById('modePlayBtn').addEventListener('click', () => setMode('play'));
  document.getElementById('modeReviewBtn').addEventListener('click', () => setMode('review'));

  document.getElementById('changeBotBtn').addEventListener('click', () => {
    if (matchLockedInFocus) {
      notify('Resign or finish the current match to pick a different bot.');
      playSound('illegal');
      return;
    }
    game = E.createGame();
    focusMode = false;
    showSetupSidebar();
  });

  document.getElementById('rematchBtn').addEventListener('click', () => {
    gameOverModal.hidden = true;
    startBotMatch(false);
  });

  copyPgnBtn.addEventListener('click', () => {
    copyText(gameOverPgnText.value, 'Match PGN copied!');
    copyPgnBtn.textContent = 'Copied!';
    setTimeout(() => { copyPgnBtn.textContent = 'Copy PGN'; }, 1800);
  });

  sidebarCopyPgnBtn.addEventListener('click', () => copyText(lastCompletedPGN, 'Last match PGN copied!'));
  setupCopyPgnBtn.addEventListener('click', () => copyText(lastCompletedPGN, 'Last match PGN copied!'));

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
    matchLockedInFocus = false;
    focusMode = false;
    showSetupSidebar();
  });

  document.getElementById('reviewBoardBtn').addEventListener('click', () => {
    gameOverModal.hidden = true;
  });

  // Paired Undo: rolls back Bot's reply + Player's last move so the player can NEVER hijack the Bot's turn!
  document.getElementById('undoBtn').addEventListener('click', () => {
    if (!matchStarted || game.status !== 'playing' || botThinking || game.turn !== playerColor) return;
    const minPlies = playerColor === 'w' ? 2 : 3;
    if (game.history.length < minPlies) return;
    E.undoMove(game); // Undo bot reply
    E.undoMove(game); // Undo player's last move
    selectedSquare = null;
    playSound('move');
    renderAll();
    notify('Took back your last move.');
  });

  document.getElementById('flipBtn').addEventListener('click', () => {
    flipped = !flipped;
    triggerBoardFlip3D();
    renderAll();
  });

  document.getElementById('drawBtn').addEventListener('click', handleOfferDrawToBot);
  document.getElementById('resignBtn').addEventListener('click', handleResign);
  boardDrawBtn.addEventListener('click', handleOfferDrawToBot);
  boardResignBtn.addEventListener('click', handleResign);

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

  /* -------------------- Keyboard Shortcuts -------------------- */
  window.addEventListener('keydown', e => {
    if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;
    if (e.key === 'f' || e.key === 'F') {
      flipped = !flipped;
      triggerBoardFlip3D();
      renderAll();
    } else if (e.key === '3') {
      toggle3DView();
    } else if (mode === 'review' && reviewReport) {
      if (e.key === 'ArrowLeft') { e.preventDefault(); goToReviewPly(reviewPlyIndex - 1, true); }
      else if (e.key === 'ArrowRight') { e.preventDefault(); goToReviewPly(reviewPlyIndex + 1, true); }
      else if (e.key === 'Home') { e.preventDefault(); goToReviewPly(0, false); }
      else if (e.key === 'End') { e.preventDefault(); goToReviewPly(reviewReport.plies.length, false); }
    } else if (mode === 'play') {
      if (e.key === 'z' || e.key === 'Z') {
        document.getElementById('undoBtn').click();
      } else if (e.key === 'Escape') {
        if (focusMode) tryExitFocusMode();
        themePopover.hidden = true;
        if (pendingPromotion) promotionCancelBtn.click();
      }
    }
  });

  /* -------------------- Init -------------------- */
  brandIconEl.innerHTML = SVGS.wn;
  document.getElementById('pickWhiteIcon').innerHTML = SVGS.wk;
  document.getElementById('pickBlackIcon').innerHTML = SVGS.bk;
  buildBotGrid();
  updateBotSpotlight();
  syncFocusUI();
  renderAll();
  // Pre-warm Stockfish 19 in background so high-ELO bots respond instantaneously
  BOT.prewarm();
})();
