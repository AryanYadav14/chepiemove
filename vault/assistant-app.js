/* ============================================================================
 * ChepieMove Vault — Full Browser-Native Stockfish 19 Live Screen Assistant
 * Runs 100% client-side on GitHub Pages with ZERO server needed:
 * - Two-door PBKDF2-SHA256 + 4-day signed HMAC token gate
 * - Exact shift-invariant Sobel + pure-black (<72) vision tracker
 * - Auto White/Black detection + 3 one-click quick actions + strict turn guard
 * - Vendored Stockfish 19 NNUE WASM Web Worker
 * ============================================================================ */
(function () {
  'use strict';

  const Auth = window.ChepieVaultAuth;
  const { ChessCore, STARTING_FEN } = window.ChessCoreLib;
  const Vision = window.ChepieVision;
  const StockfishClient = window.Stockfish19BrowserClient;

  // ---- Gate Elements ----
  const gateScreen = document.getElementById('gateScreen');
  const gateCard = document.getElementById('gateCard');
  const gateStep1 = document.getElementById('gateStep1');
  const gateStep2 = document.getElementById('gateStep2');
  const gateTitle = document.getElementById('gateTitle');
  const gateSub = document.getElementById('gateSub');
  const gateForm = document.getElementById('gateForm');
  const gateInput = document.getElementById('gateInput');
  const gateErr = document.getElementById('gateErr');
  const gateSubmitBtn = document.getElementById('gateSubmitBtn');
  const vaultShell = document.getElementById('vaultShell');

  let gateStage = 1;
  let assistantBooted = false;

  function setGateStage(stage) {
    gateStage = stage;
    gateInput.value = '';
    gateErr.textContent = '';
    if (stage === 1) {
      Auth.startGateSession();
      gateStep1.className = 'gate-step active';
      gateStep1.textContent = 'Door 1';
      gateStep2.className = 'gate-step';
      gateStep2.textContent = 'Door 2';
      gateTitle.textContent = 'Security Door 1 of 2';
      gateSub.textContent = 'Enter the first passcode to unlock Door 2.';
      gateSubmitBtn.textContent = 'Continue';
    } else {
      gateStep1.className = 'gate-step done';
      gateStep1.textContent = '✓ Door 1';
      gateStep2.className = 'gate-step active';
      gateStep2.textContent = 'Door 2';
      gateTitle.textContent = 'Security Door 2 of 2';
      gateSub.textContent = 'Door 1 verified. Enter the second passcode to enter.';
      gateSubmitBtn.textContent = 'Unlock Vault';
    }
    setTimeout(() => gateInput.focus(), 40);
  }

  function shakeGate(msg) {
    gateErr.textContent = msg;
    gateCard.classList.remove('shake');
    void gateCard.offsetWidth;
    gateCard.classList.add('shake');
    gateInput.select();
  }

  gateForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const code = gateInput.value.trim();
    if (!code) return;
    gateSubmitBtn.disabled = true;
    gateSubmitBtn.textContent = 'Verifying…';
    try {
      if (gateStage === 1) {
        const res = await Auth.verifyDoor1(code);
        if (res.ok) {
          setGateStage(2);
        } else if (res.locked) {
          shakeGate(`Too many attempts. Try again in ${res.retryAfterSec}s.`);
        } else {
          shakeGate('Incorrect passcode for Door 1.');
        }
      } else {
        const res = await Auth.verifyDoor2(code);
        if (res.ok) {
          await unlockVaultUI(res.session);
        } else if (res.needsDoor1) {
          setGateStage(1);
          shakeGate('Door 1 expired — please start from Door 1.');
        } else if (res.locked) {
          shakeGate(`Too many attempts. Try again in ${res.retryAfterSec}s.`);
        } else {
          shakeGate('Incorrect passcode for Door 2.');
        }
      }
    } finally {
      gateSubmitBtn.disabled = false;
      if (gateStage === 1) gateSubmitBtn.textContent = 'Continue';
      else if (gateStage === 2) gateSubmitBtn.textContent = 'Unlock Vault';
    }
  });

  async function checkEntryGate() {
    const check = await Auth.validateSession();
    if (check.valid) {
      await unlockVaultUI(check);
    } else {
      vaultShell.hidden = true;
      gateScreen.hidden = false;
      setGateStage(1);
    }
  }

  async function unlockVaultUI(sessionInfo) {
    gateScreen.hidden = true;
    vaultShell.hidden = false;
    const tokenBadge = document.getElementById('tokenBadge');
    if (tokenBadge && sessionInfo) {
      tokenBadge.textContent = `🔓 ${Auth.formatRemaining(sessionInfo.remainingMs)}`;
    }
    if (!assistantBooted) {
      assistantBooted = true;
      await bootAssistant();
    }
  }

  // ---- Main Assistant App (only boots AFTER valid 4-day token) ----
  async function bootAssistant() {
    const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
    const RANKS = ['8', '7', '6', '5', '4', '3', '2', '1'];
    const UNICODE = {
      P: '♙', N: '♘', B: '♗', R: '♖', Q: '♕', K: '♔',
      p: '♟', n: '♞', b: '♝', r: '♜', q: '♛', k: '♚',
    };

    const engineBadge = document.getElementById('engineBadge');
    const tokenBadge = document.getElementById('tokenBadge');
    const lockVaultBtn = document.getElementById('lockVaultBtn');
    const notifBadge = document.getElementById('notifBadge');
    const watchBadge = document.getElementById('watchBadge');
    const syncBadge = document.getElementById('syncBadge');
    const turnBadge = document.getElementById('turnBadge');

    const sideAutoBtn = document.getElementById('sideAutoBtn');
    const sideWhiteBtn = document.getElementById('sideWhiteBtn');
    const sideBlackBtn = document.getElementById('sideBlackBtn');
    const quickResyncBtn = document.getElementById('quickResyncBtn');
    const quickBestMoveBtn = document.getElementById('quickBestMoveBtn');
    const quickUndoSyncBtn = document.getElementById('quickUndoSyncBtn');
    const assistantReply = document.getElementById('assistantReply');
    const notifPermBtn = document.getElementById('notifPermBtn');
    const testNotifBtn = document.getElementById('testNotifBtn');
    const pipBtn = document.getElementById('pipBtn');
    const shareScreenBtn = document.getElementById('shareScreenBtn');
    const stopScreenBtn = document.getElementById('stopScreenBtn');
    const autoDetectBtn = document.getElementById('autoDetectBtn');
    const watchToggleBtn = document.getElementById('watchToggleBtn');
    const scanNowBtn = document.getElementById('scanNowBtn');
    const resetGameBtn = document.getElementById('resetGameBtn');
    const fenInput = document.getElementById('fenInput');
    const loadFenBtn = document.getElementById('loadFenBtn');
    const analyzeNowBtn = document.getElementById('analyzeNowBtn');
    const undoMoveBtn = document.getElementById('undoMoveBtn');

    const screenVideo = document.getElementById('screenVideo');
    const screenCanvas = document.getElementById('screenCanvas');
    const screenCtx = screenCanvas.getContext('2d');
    const previewPlaceholder = document.getElementById('previewPlaceholder');
    const watcherCropCanvas = document.getElementById('watcherCropCanvas');
    const watcherCropCtx = watcherCropCanvas.getContext('2d');
    const fpsLabel = document.getElementById('fpsLabel');
    const calibHint = document.getElementById('calibHint');

    const pipCanvas = document.getElementById('pipCanvas');
    const pipCtx = pipCanvas.getContext('2d');
    const pipVideo = document.getElementById('pipVideo');

    const bestMoveLabel = document.getElementById('bestMoveLabel');
    const bestMoveMain = document.getElementById('bestMoveMain');
    const bestMoveDetail = document.getElementById('bestMoveDetail');
    const bestMoveEval = document.getElementById('bestMoveEval');
    const bestMoveDepth = document.getElementById('bestMoveDepth');
    const bestMoveTime = document.getElementById('bestMoveTime');
    const pvList = document.getElementById('pvList');

    const depthSlider = document.getElementById('depthSlider');
    const depthVal = document.getElementById('depthVal');
    const timeSlider = document.getElementById('timeSlider');
    const timeVal = document.getElementById('timeVal');
    const notifyToggle = document.getElementById('notifyToggle');
    const onlyMyTurnToggle = document.getElementById('onlyMyTurnToggle');
    const soundToggle = document.getElementById('soundToggle');
    const voiceToggle = document.getElementById('voiceToggle');

    const chessboardEl = document.getElementById('chessboard');
    const movesBox = document.getElementById('movesBox');
    const logBox = document.getElementById('logBox');

    // Offscreen canvases for motion diff, 512x512 crop, and full-frame detection
    const diffCanvas = document.createElement('canvas');
    diffCanvas.width = 128;
    diffCanvas.height = 128;
    const diffCtx = diffCanvas.getContext('2d', { willReadFrequently: true });

    const cropCanvas512 = document.createElement('canvas');
    cropCanvas512.width = 512;
    cropCanvas512.height = 512;
    const cropCtx512 = cropCanvas512.getContext('2d', { willReadFrequently: true });

    const fullDetectCanvas = document.createElement('canvas');
    const fullDetectCtx = fullDetectCanvas.getContext('2d', { willReadFrequently: true });

    // Local Vision + Stockfish 19 instances
    const classifier = new Vision.PieceClassifier();
    const tracker = new Vision.LiveGameTracker(classifier);
    const sf19 = new StockfishClient('vendor/stockfish-19-lite-single.js');

    // State
    let sideMode = 'auto';
    let playerSide = 'w';
    let currentFen = STARTING_FEN;
    let currentTurn = 'w';
    let currentMoves = [];
    let lastBestMove = null;
    let lastNotifiedFen = null;
    let selectedSquare = null;

    let mediaStream = null;
    let videoTrack = null;
    let displaySurface = 'unknown';
    let imageCapture = null;
    let trackReader = null;
    let latestVideoFrame = null;
    let framesReceived = 0;
    let lastFpsTime = Date.now();
    let lastFpsFrames = 0;
    let lastFrameArrivalAt = 0;
    let settleTimer = null;

    let isWatching = false;
    let monitorLocked = false;
    let boardRect = null;
    let isDragging = false;
    let dragStart = null;
    let previewRaf = null;
    let tickWorker = null;

    let prevSample = null;
    let lastSentSample = null;
    let stableTicks = 0;
    let processingFrame = false;
    let forceSendNext = false;

    let activeNotification = null;
    let audioCtx = null;
    let keepAliveOsc = null;
    let pipStream = null;

    function addLog(msg, kind = '') {
      const t = new Date().toLocaleTimeString([], { hour12: false });
      const div = document.createElement('div');
      div.className = `log-entry ${kind}`;
      div.textContent = `[${t}] ${msg}`;
      logBox.prepend(div);
      while (logBox.children.length > 100) logBox.removeChild(logBox.lastChild);
    }

    // Periodic 4-day token expiry watcher
    setInterval(async () => {
      const st = await Auth.validateSession();
      if (!st.valid) {
        stopScreenShare();
        vaultShell.hidden = true;
        gateScreen.hidden = false;
        setGateStage(1);
        shakeGate('4-day session expired — please authenticate again.');
      } else if (tokenBadge) {
        tokenBadge.textContent = `🔓 ${Auth.formatRemaining(st.remainingMs)}`;
      }
    }, 60000);

    lockVaultBtn.addEventListener('click', () => {
      stopScreenShare();
      Auth.revokeSession();
      vaultShell.hidden = true;
      gateScreen.hidden = false;
      setGateStage(1);
    });

    // Load exported vision templates + boot Stockfish 19 WASM worker in parallel
    async function initEngines() {
      try {
        const [tmplRes, engineName] = await Promise.all([
          fetch('templates.json').then((r) => {
            if (!r.ok) throw new Error(`HTTP ${r.status} loading templates`);
            return r.json();
          }),
          sf19.init(),
        ]);
        classifier.loadFromJson(tmplRes);
        engineBadge.textContent = `${engineName} (Live Browser)`;
        engineBadge.className = 'badge ok';
        addLog(`Loaded 12 piece templates + ${engineName} WASM worker!`, 'highlight');
      } catch (err) {
        engineBadge.textContent = 'Engine Init Error';
        engineBadge.className = 'badge err';
        addLog(`Startup error: ${err.message}`, 'warn');
      }
    }

    // --- Keep-Alive Audio & Chime ---
    function startKeepAliveAudio() {
      try {
        if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
        if (audioCtx.state === 'suspended') audioCtx.resume();
        if (!keepAliveOsc) {
          keepAliveOsc = audioCtx.createOscillator();
          const gain = audioCtx.createGain();
          keepAliveOsc.frequency.value = 30;
          gain.gain.value = 0.00001;
          keepAliveOsc.connect(gain);
          gain.connect(audioCtx.destination);
          keepAliveOsc.start();
        }
      } catch {}
    }

    function stopKeepAliveAudio() {
      if (keepAliveOsc) {
        try { keepAliveOsc.stop(); } catch {}
        try { keepAliveOsc.disconnect(); } catch {}
        keepAliveOsc = null;
      }
    }

    function playChime() {
      if (!soundToggle.checked) return;
      try {
        if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
        if (audioCtx.state === 'suspended') audioCtx.resume();
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(740, audioCtx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(988, audioCtx.currentTime + 0.08);
        gain.gain.setValueAtTime(0.08, audioCtx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.22);
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        osc.start();
        osc.stop(audioCtx.currentTime + 0.23);
      } catch {}
    }

    function speakMove(text) {
      if (!voiceToggle.checked || !('speechSynthesis' in window)) return;
      try {
        window.speechSynthesis.cancel();
        const u = new SpeechSynthesisUtterance(text);
        u.rate = 1.08;
        window.speechSynthesis.speak(u);
      } catch {}
    }

    // --- Notifications & Floating PiP ---
    function updateNotifBadge() {
      if (!('Notification' in window)) {
        notifBadge.textContent = 'Notifications: Unsupported';
        notifBadge.className = 'badge err';
        notifPermBtn.disabled = true;
        return;
      }
      const p = Notification.permission;
      if (p === 'granted') {
        notifBadge.textContent = 'Notifications: Allowed';
        notifBadge.className = 'badge ok';
        notifPermBtn.textContent = 'Notifications Enabled ✓';
      } else if (p === 'denied') {
        notifBadge.textContent = 'Notifications: Blocked';
        notifBadge.className = 'badge err';
        notifPermBtn.textContent = 'Notifications Blocked';
      } else {
        notifBadge.textContent = 'Notifications: Not Set';
        notifBadge.className = 'badge warn';
        notifPermBtn.textContent = 'Enable Notifications';
      }
    }

    async function requestNotificationPermission() {
      if (!('Notification' in window)) return;
      const res = await Notification.requestPermission();
      updateNotifBadge();
      addLog(`Notification permission: ${res}`, res === 'granted' ? 'highlight' : 'warn');
    }

    function sendMoveNotification(readable, evalStr, depth) {
      if (!notifyToggle.checked) return;
      if (!('Notification' in window) || Notification.permission !== 'granted') return;
      try {
        if (activeNotification) {
          try { activeNotification.close(); } catch {}
          activeNotification = null;
        }
        const n = new Notification(`Play: ${readable.title}`, {
          body: `${readable.detail}  •  Eval ${evalStr}  •  Stockfish 19 (d${depth})`,
          tag: `sf19-move-${Date.now()}`,
          silent: false,
        });
        activeNotification = n;
        setTimeout(() => { try { n.close(); } catch {} }, 8000);
      } catch {}
    }

    function drawPipCard(header, mainText, subText, accent = '#10b981') {
      const w = pipCanvas.width;
      const h = pipCanvas.height;
      pipCtx.fillStyle = '#0f1218';
      pipCtx.fillRect(0, 0, w, h);
      pipCtx.fillStyle = accent;
      pipCtx.fillRect(0, 0, w, 6);
      pipCtx.fillStyle = accent;
      pipCtx.font = 'bold 14px "Segoe UI", sans-serif';
      pipCtx.fillText(header, 16, 30);
      pipCtx.fillStyle = '#ffffff';
      pipCtx.font = 'bold 30px "Segoe UI", sans-serif';
      pipCtx.fillText(mainText, 16, 74);
      pipCtx.fillStyle = '#cbd5e1';
      pipCtx.font = '15px ui-monospace, Consolas, monospace';
      pipCtx.fillText(subText, 16, 108);
    }

    async function togglePipWidget() {
      try {
        if (document.pictureInPictureElement) {
          await document.exitPictureInPicture();
          return;
        }
        drawPipCard(
          'STOCKFISH 19 ASSISTANT',
          lastBestMove ? lastBestMove.title : 'Ready to watch',
          lastBestMove ? lastBestMove.detail : 'Share screen to begin',
          '#10b981'
        );
        if (!pipStream) {
          pipStream = pipCanvas.captureStream(10);
          pipVideo.srcObject = pipStream;
        }
        await pipVideo.play();
        await pipVideo.requestPictureInPicture();
      } catch (err) {
        addLog(`Floating widget error: ${err.message}`, 'warn');
      }
    }

    // --- Background-Safe Frame Reader ---
    function startBackgroundFrameReader(track) {
      stopBackgroundFrameReader();
      videoTrack = track;
      try {
        displaySurface = (track.getSettings && track.getSettings().displaySurface) || 'unknown';
      } catch {
        displaySurface = 'unknown';
      }
      if (typeof window.ImageCapture === 'function') {
        try { imageCapture = new window.ImageCapture(track); } catch { imageCapture = null; }
      }
      if (typeof window.MediaStreamTrackProcessor === 'function') {
        try {
          const proc = new window.MediaStreamTrackProcessor({ track });
          trackReader = proc.readable.getReader();
          (async () => {
            try {
              while (true) {
                const { value: frame, done } = await trackReader.read();
                if (done) break;
                if (latestVideoFrame) { try { latestVideoFrame.close(); } catch {} }
                latestVideoFrame = frame;
                framesReceived++;
                lastFrameArrivalAt = Date.now();
                if (isWatching) {
                  if (settleTimer) clearTimeout(settleTimer);
                  settleTimer = setTimeout(() => {
                    settleTimer = null;
                    if (isWatching) pollWatchLoop();
                  }, 260);
                }
              }
            } catch {}
          })();
        } catch {
          trackReader = null;
        }
      }
    }

    function stopBackgroundFrameReader() {
      if (settleTimer) { clearTimeout(settleTimer); settleTimer = null; }
      if (trackReader) { try { trackReader.cancel(); } catch {} trackReader = null; }
      if (latestVideoFrame) { try { latestVideoFrame.close(); } catch {} latestVideoFrame = null; }
      imageCapture = null;
      videoTrack = null;
      framesReceived = 0;
    }

    async function acquireFreshFrame() {
      if (latestVideoFrame) {
        try {
          const cloned = latestVideoFrame.clone();
          return { source: cloned, release: () => { try { cloned.close(); } catch {} } };
        } catch {}
      }
      if (imageCapture && videoTrack && videoTrack.readyState === 'live') {
        try {
          const bmp = await imageCapture.grabFrame();
          framesReceived++;
          return { source: bmp, release: () => { try { bmp.close(); } catch {} } };
        } catch {}
      }
      if (screenVideo && screenVideo.readyState >= 2) {
        return { source: screenVideo, release: () => {} };
      }
      return null;
    }

    function startTicker(cb) {
      stopTicker();
      const code = `let id = setInterval(() => postMessage('tick'), 220); onmessage = (e) => { if (e.data === 'stop') clearInterval(id); };`;
      const url = URL.createObjectURL(new Blob([code], { type: 'application/javascript' }));
      tickWorker = new Worker(url);
      tickWorker._url = url;
      tickWorker.onmessage = () => cb();
    }

    function stopTicker() {
      if (tickWorker) {
        tickWorker.postMessage('stop');
        tickWorker.terminate();
        if (tickWorker._url) URL.revokeObjectURL(tickWorker._url);
        tickWorker = null;
      }
    }

    // --- Pixel Grabbing & Delta Check ---
    function grabFullRgba(source) {
      const vw = source.displayWidth || source.videoWidth || screenCanvas.width;
      const vh = source.displayHeight || source.videoHeight || screenCanvas.height;
      fullDetectCanvas.width = vw;
      fullDetectCanvas.height = vh;
      fullDetectCtx.drawImage(source, 0, 0, vw, vh);
      return { data: fullDetectCtx.getImageData(0, 0, vw, vh).data, w: vw, h: vh };
    }

    function grabCrop512Rgba(source, rect) {
      cropCtx512.drawImage(source, rect.x, rect.y, rect.w, rect.h, 0, 0, 512, 512);
      return cropCtx512.getImageData(0, 0, 512, 512).data;
    }

    function sampleCroppedPixels(source, rect) {
      diffCtx.drawImage(source, rect.x, rect.y, rect.w, rect.h, 0, 0, 128, 128);
      return diffCtx.getImageData(0, 0, 128, 128).data;
    }

    function computeFrameDelta(a, b) {
      if (!a || !b || a.length !== b.length) return { mean: 999, changedBlocks: 64 };
      let sum = 0;
      let changedBlocks = 0;
      for (let r = 0; r < 8; r++) {
        for (let c = 0; c < 8; c++) {
          let tileSum = 0;
          let count = 0;
          for (let dy = 3; dy < 13; dy += 2) {
            const y = r * 16 + dy;
            for (let dx = 3; dx < 13; dx += 2) {
              const x = c * 16 + dx;
              const off = (y * 128 + x) * 4;
              tileSum += (Math.abs(a[off] - b[off]) + Math.abs(a[off + 1] - b[off + 1]) + Math.abs(a[off + 2] - b[off + 2])) / 3;
              count++;
            }
          }
          const tileMean = tileSum / count;
          sum += tileMean;
          if (tileMean > 10) changedBlocks++;
        }
      }
      return { mean: sum / 64, changedBlocks };
    }

    // --- UI Helpers ---
    function parseFenBoard(fen) {
      const placement = (fen || '').split(' ')[0] || '';
      const rows = placement.split('/');
      const grid = {};
      for (let r = 0; r < 8 && r < rows.length; r++) {
        let f = 0;
        for (const ch of rows[r]) {
          if (ch >= '1' && ch <= '8') f += Number(ch);
          else {
            grid[FILES[f] + RANKS[r]] = ch;
            f++;
          }
        }
      }
      return grid;
    }

    function setAssistantReply(text, kind = '') {
      assistantReply.textContent = text;
      assistantReply.className = `assistant-reply ${kind}`.trim();
    }

    function setPlayerSideUI(side, mode = null) {
      playerSide = side === 'b' ? 'b' : 'w';
      if (mode) sideMode = mode;
      sideAutoBtn.classList.toggle('active', sideMode === 'auto');
      sideWhiteBtn.classList.toggle('active', sideMode === 'w');
      sideBlackBtn.classList.toggle('active', sideMode === 'b');
      sideAutoBtn.textContent =
        sideMode === 'auto'
          ? `Auto (${playerSide === 'w' ? 'White' : 'Black'})`
          : 'Auto Side';
    }

    function getRequestedSide() {
      return sideMode === 'auto' ? 'auto' : playerSide;
    }

    function updateSyncBadge(matches) {
      if (matches === null || matches === undefined) {
        syncBadge.textContent = 'Board Sync: —';
        syncBadge.className = 'badge';
        return;
      }
      syncBadge.textContent = `Board Sync: ${matches}/64`;
      syncBadge.className = matches >= 62 ? 'badge ok' : matches >= 55 ? 'badge warn' : 'badge err';
    }

    function renderBoard() {
      const grid = parseFenBoard(currentFen);
      turnBadge.textContent = `Turn: ${currentTurn === 'w' ? 'White' : 'Black'}${currentTurn === playerSide ? ' (You)' : ' (Opponent)'}`;
      turnBadge.className = currentTurn === playerSide ? 'badge ok' : 'badge';
      fenInput.value = currentFen;

      chessboardEl.innerHTML = '';
      for (let row = 0; row < 8; row++) {
        for (let col = 0; col < 8; col++) {
          const file = playerSide === 'w' ? FILES[col] : FILES[7 - col];
          const rank = playerSide === 'w' ? RANKS[row] : RANKS[7 - row];
          const sq = file + rank;
          const isLight = (row + col) % 2 === 0;

          const sqEl = document.createElement('div');
          sqEl.className = `sq ${isLight ? 'light' : 'dark'}`;
          if (lastBestMove && lastBestMove.from === sq) sqEl.classList.add('best-from');
          if (lastBestMove && lastBestMove.to === sq) sqEl.classList.add('best-to');
          if (selectedSquare === sq) sqEl.classList.add('selected');

          const pChar = grid[sq];
          if (pChar) {
            const span = document.createElement('span');
            span.className = pChar === pChar.toUpperCase() ? 'piece-w' : 'piece-b';
            span.textContent = UNICODE[pChar] || '';
            sqEl.appendChild(span);
          }

          if (row === 7 || col === 7) {
            const coord = document.createElement('span');
            coord.className = 'sq-coord';
            coord.textContent = sq;
            sqEl.appendChild(coord);
          }

          sqEl.addEventListener('click', () => handleSquareClick(sq));
          chessboardEl.appendChild(sqEl);
        }
      }

      if (!currentMoves.length) {
        movesBox.textContent = 'Synced live position.';
      } else {
        const lines = [];
        for (let i = 0; i < currentMoves.length; i += 2) {
          const num = Math.floor(i / 2) + 1;
          lines.push(`${num}. ${currentMoves[i]} ${currentMoves[i + 1] || ''}`.trim());
        }
        movesBox.textContent = lines.join('\n');
        movesBox.scrollTop = movesBox.scrollHeight;
      }
    }

    function applyAnalysisResult(analysis, fen, turn, triggerNotify = true) {
      if (!analysis) return;

      if (analysis.gameOver) {
        lastBestMove = null;
        bestMoveLabel.textContent = 'GAME OVER';
        bestMoveMain.textContent = analysis.eval || 'Game Over';
        bestMoveDetail.textContent = 'Move: —';
        bestMoveEval.textContent = 'Eval: —';
        drawPipCard('GAME OVER', analysis.eval || 'Game Over', 'Start a new game on your chess site', '#f59e0b');
        renderBoard();
        return;
      }

      const isMyTurn = turn === playerSide;

      // Strict Your-Turn-Only guard
      if (onlyMyTurnToggle.checked && !isMyTurn) {
        lastBestMove = null;
        bestMoveLabel.textContent = 'WAITING FOR OPPONENT MOVE…';
        bestMoveMain.textContent = 'Your move played — waiting…';
        bestMoveDetail.textContent = 'Move: —';
        drawPipCard('WAITING FOR OPPONENT…', 'Waiting for reply…', 'Watching live screen…', '#64748b');
        renderBoard();
        return;
      }

      const readable = analysis.readable;
      if (!readable) return;
      lastBestMove = readable;

      bestMoveLabel.textContent = isMyTurn ? 'YOUR TURN — PLAY THIS MOVE' : 'OPPONENT TURN — EXPECTED MOVE';
      bestMoveMain.textContent = readable.title;
      bestMoveDetail.textContent = `Move: ${readable.detail}`;
      bestMoveEval.textContent = `Eval: ${analysis.eval}`;
      bestMoveDepth.textContent = `Depth: ${analysis.depth}`;
      bestMoveTime.textContent = `Time: ${analysis.elapsedMs}ms`;

      drawPipCard(
        isMyTurn ? 'YOUR TURN — PLAY THIS MOVE' : 'OPPONENT TURN',
        readable.title,
        `${readable.detail}  |  Eval ${analysis.eval}  |  d${analysis.depth}`,
        isMyTurn ? '#10b981' : '#64748b'
      );

      pvList.innerHTML = '';
      for (const line of analysis.multipv || []) {
        const item = document.createElement('div');
        item.className = 'pv-item';
        const title = (line.readable && line.readable.title) || (line.pv && line.pv[0]) || '—';
        item.innerHTML = `
          <span class="pv-eval">${line.eval}</span>
          <span class="pv-move">${title}</span>
          <span class="pv-line">${(line.pv || []).join(' ')}</span>
        `;
        pvList.appendChild(item);
      }

      renderBoard();
      addLog(`SF19: ${readable.title} [${readable.san}] (${analysis.eval}, d${analysis.depth})`, isMyTurn ? 'highlight' : '');

      const shouldAlert = triggerNotify && fen !== lastNotifiedFen && (!onlyMyTurnToggle.checked || isMyTurn);
      if (shouldAlert) {
        lastNotifiedFen = fen;
        sendMoveNotification(readable, analysis.eval, analysis.depth);
        playChime();
        speakMove(readable.title);
      }
    }

    // --- Local Browser Vision & Engine Pipeline ---
    async function detectBoardLocal({ notifyNow = false } = {}) {
      if (!mediaStream) return false;
      const frameObj = await acquireFreshFrame();
      if (!frameObj) return false;
      processingFrame = true;
      try {
        const { data: fullRgba, w, h } = grabFullRgba(frameObj.source);
        const rect = Vision.detectBoardBbox(fullRgba, w, h);
        if (!rect) {
          addLog('Could not find an 8×8 chessboard yet. Drag a box over the board on the preview.', 'warn');
          setAssistantReply('Could not find an 8×8 chessboard on screen — make sure the board is visible.', 'warn');
          return false;
        }

        boardRect = rect;
        watchToggleBtn.disabled = false;
        scanNowBtn.disabled = false;
        drawWatcherCrop(frameObj.source);

        const cropRgba = grabCrop512Rgba(frameObj.source, boardRect);
        const sync = tracker.syncDirectlyFromImage(cropRgba, 512, 512, {
          playerSide: getRequestedSide(),
          inferTurnFromDiff: false,
          forceScan: true,
        });

        const detectedSide = sync.orientation || playerSide;
        setPlayerSideUI(detectedSide);
        currentFen = sync.fen || currentFen;
        currentTurn = sync.turn || currentTurn;
        currentMoves = sync.moves || [];
        updateSyncBadge(sync.matches);
        lastNotifiedFen = null;
        lastSentSample = sampleCroppedPixels(frameObj.source, boardRect);
        prevSample = lastSentSample;
        renderBoard();

        const sideLabel = playerSide === 'w' ? 'White' : 'Black';
        addLog(
          `Detected board (${boardRect.w}×${boardRect.h}, Playing as ${sideLabel}) — ${sync.status} (${sync.matches}/64).`,
          sync.matches >= 62 ? 'highlight' : 'warn'
        );

        const isMyTurn = currentTurn === playerSide;
        if (
          ['synced-startpos', 'synced-fen-scan', 'already-synced'].includes(sync.status) &&
          (isMyTurn || !onlyMyTurnToggle.checked)
        ) {
          const analysis = await sf19.analyze(currentFen, {
            depth: Number(depthSlider.value),
            movetimeMs: Number(timeSlider.value),
            multipv: 3,
          });
          if (analysis && analysis.readable && (isMyTurn || !onlyMyTurnToggle.checked)) {
            applyAnalysisResult(analysis, currentFen, currentTurn, isWatching || notifyNow);
            setAssistantReply(
              `✓ Synced ${sync.matches}/64 (Playing as ${sideLabel}) — Best move: ${analysis.readable.title} (${analysis.eval})`,
              'ok'
            );
          }
        } else if (!isMyTurn) {
          lastBestMove = null;
          bestMoveLabel.textContent = 'WAITING FOR OPPONENT MOVE…';
          bestMoveMain.textContent = 'Synced — waiting for opponent…';
          bestMoveDetail.textContent = 'Move: —';
          renderBoard();
          setAssistantReply(
            `✓ Synced ${sync.matches}/64 (Playing as ${sideLabel}) — Waiting for opponent to move.`,
            'ok'
          );
        }
        return true;
      } catch (err) {
        addLog(`Detect board failed: ${err.message}`, 'warn');
        setAssistantReply(`Resync error: ${err.message}`, 'warn');
        return false;
      } finally {
        frameObj.release();
        processingFrame = false;
      }
    }

    async function processCroppedFrameLocal(source, { forceScan = false, forceMyTurn = false, notifyNow = true } = {}) {
      if (!boardRect || processingFrame) return null;
      processingFrame = true;
      try {
        drawWatcherCrop(source);
        const cropRgba = grabCrop512Rgba(source, boardRect);
        lastSentSample = sampleCroppedPixels(source, boardRect);

        const result = tracker.processLiveFrame(cropRgba, 512, 512, {
          playerSide: forceScan ? getRequestedSide() : playerSide,
          forceScan,
          forceMyTurn,
        });

        if (
          result.orientation &&
          (sideMode === 'auto' || result.status === 'new-game-detected' || result.status === 'synced-startpos')
        ) {
          setPlayerSideUI(result.orientation);
        }
        if (typeof result.matches === 'number') {
          updateSyncBadge(result.matches);
        }

        if (result.status === 'settling-mismatch') {
          setTimeout(() => {
            forceSendNext = true;
            if (isWatching) pollWatchLoop();
          }, 280);
          return result;
        }

        let analysis = null;
        if (result.changed || forceMyTurn) {
          currentFen = result.fen;
          currentTurn = result.turn;
          currentMoves = result.moves || [];
          lastBestMove = null;
          lastNotifiedFen = null;
          renderBoard();

          if (result.status === 'move-detected') {
            addLog(`Detected: ${(result.detectedMoves || []).join(' → ')} (${result.matches}/64)`, 'highlight');
          } else if (result.status === 'undo-detected') {
            addLog(`Takeback/Sync: undid [${(result.undoneMoves || []).join(' ')}] → ${(result.detectedMoves || []).join(' ')} (${result.matches}/64)`, 'highlight');
          } else if (result.status === 'new-game-detected' || result.status === 'synced-startpos') {
            addLog(`Auto-synced to New Game (${playerSide === 'w' ? 'White' : 'Black'}, ${result.matches}/64)!`, 'highlight');
          } else if (result.status === 'synced-fen-scan') {
            addLog(`Auto-scanned live board (${result.pieceCount} pieces, ${Math.round((result.confidence || 0) * 100)}% conf, ${result.matches}/64).`, 'highlight');
          }

          const isMyTurn = currentTurn === playerSide;
          if (isMyTurn || !onlyMyTurnToggle.checked) {
            analysis = await sf19.analyze(currentFen, {
              depth: Number(depthSlider.value),
              movetimeMs: Number(timeSlider.value),
              multipv: 3,
            });
            if (analysis) applyAnalysisResult(analysis, currentFen, currentTurn, notifyNow);
          } else {
            bestMoveLabel.textContent = 'WAITING FOR OPPONENT MOVE…';
            bestMoveMain.textContent =
              result.detectedMoves && result.detectedMoves.length
                ? `You played ${result.detectedMoves[result.detectedMoves.length - 1]}`
                : 'Synced — waiting for opponent…';
            bestMoveDetail.textContent = 'Move: —';
            drawPipCard('WAITING FOR OPPONENT…', bestMoveMain.textContent, 'Watching live screen…', '#64748b');
            renderBoard();
          }
        }
        return { ...result, analysis };
      } catch (err) {
        addLog(`Vision poll error: ${err.message}`, 'warn');
        return null;
      } finally {
        processingFrame = false;
      }
    }

    // --- Continuous Live Watch Loop ---
    async function pollWatchLoop() {
      if (!isWatching || !mediaStream || processingFrame) return;
      if (displaySurface !== 'browser' && !document.hidden) return;

      const now = Date.now();
      if (now - lastFpsTime >= 1500) {
        const fps = (framesReceived - lastFpsFrames) / ((now - lastFpsTime) / 1000);
        fpsLabel.textContent = `(${fps.toFixed(1)} fps)`;
        lastFpsTime = now;
        lastFpsFrames = framesReceived;
      }

      if (displaySurface !== 'browser' && !monitorLocked) {
        const ok = await detectBoardLocal();
        if (ok) monitorLocked = true;
        return;
      }

      if (!boardRect) return;

      const frameObj = await acquireFreshFrame();
      if (!frameObj) return;

      try {
        const sample = sampleCroppedPixels(frameObj.source, boardRect);
        const motion = computeFrameDelta(sample, prevSample);
        prevSample = sample;

        const screenStaticMs = lastFrameArrivalAt ? now - lastFrameArrivalAt : 0;

        if (!forceSendNext) {
          if (screenStaticMs >= 220) {
            stableTicks = 2;
          } else if (motion.changedBlocks >= 1 || motion.mean > 3.5) {
            stableTicks = 0;
            return;
          } else {
            stableTicks++;
            if (stableTicks < 2) return;
          }

          const sinceSent = computeFrameDelta(sample, lastSentSample);
          if (sinceSent.changedBlocks < 1 && sinceSent.mean < 2.2) return;
        }

        forceSendNext = false;
        stableTicks = 0;
        await processCroppedFrameLocal(frameObj.source, { forceScan: false });
      } finally {
        frameObj.release();
      }
    }

    // --- Preview Canvas & Manual Calibration ---
    function drawWatcherCrop(source) {
      if (!source || !boardRect || boardRect.w < 40) return;
      try {
        watcherCropCtx.drawImage(
          source,
          boardRect.x, boardRect.y, boardRect.w, boardRect.h,
          0, 0, watcherCropCanvas.width, watcherCropCanvas.height
        );
        watcherCropCtx.strokeStyle = 'rgba(56, 189, 248, 0.45)';
        watcherCropCtx.lineWidth = 1;
        const step = watcherCropCanvas.width / 8;
        watcherCropCtx.beginPath();
        for (let i = 1; i < 8; i++) {
          watcherCropCtx.moveTo(i * step, 0);
          watcherCropCtx.lineTo(i * step, watcherCropCanvas.height);
          watcherCropCtx.moveTo(0, i * step);
          watcherCropCtx.lineTo(watcherCropCanvas.width, i * step);
        }
        watcherCropCtx.stroke();
      } catch {}
    }

    function startPreviewLoop() {
      const draw = () => {
        if (!mediaStream) return;
        const src = latestVideoFrame || (screenVideo.readyState >= 2 ? screenVideo : null);
        if (src) {
          const vw = src.displayWidth || src.videoWidth || screenCanvas.width;
          const vh = src.displayHeight || src.videoHeight || screenCanvas.height;
          if (vw && vh && (screenCanvas.width !== vw || screenCanvas.height !== vh)) {
            screenCanvas.width = vw;
            screenCanvas.height = vh;
          }
          try {
            screenCtx.drawImage(src, 0, 0, screenCanvas.width, screenCanvas.height);
            if (boardRect && boardRect.w > 20 && boardRect.h > 20) {
              drawGridOverlay(screenCtx, boardRect);
              drawWatcherCrop(src);
            }
          } catch {}
        }
        previewRaf = requestAnimationFrame(draw);
      };
      previewRaf = requestAnimationFrame(draw);
    }

    function drawGridOverlay(ctx, rect) {
      ctx.save();
      ctx.strokeStyle = isWatching ? '#10b981' : '#38bdf8';
      ctx.lineWidth = Math.max(2, screenCanvas.width / 500);
      ctx.strokeRect(rect.x, rect.y, rect.w, rect.h);

      ctx.strokeStyle = isWatching ? 'rgba(16, 185, 129, 0.5)' : 'rgba(56, 189, 248, 0.5)';
      ctx.lineWidth = Math.max(1, screenCanvas.width / 1000);
      const sw = rect.w / 8;
      const sh = rect.h / 8;
      ctx.beginPath();
      for (let i = 1; i < 8; i++) {
        ctx.moveTo(rect.x + i * sw, rect.y);
        ctx.lineTo(rect.x + i * sw, rect.y + rect.h);
        ctx.moveTo(rect.x, rect.y + i * sh);
        ctx.lineTo(rect.x + rect.w, rect.y + i * sh);
      }
      ctx.stroke();
      ctx.restore();
    }

    function getCanvasCoords(e) {
      const b = screenCanvas.getBoundingClientRect();
      return {
        x: Math.round((e.clientX - b.left) * (screenCanvas.width / b.width)),
        y: Math.round((e.clientY - b.top) * (screenCanvas.height / b.height)),
      };
    }

    screenCanvas.addEventListener('mousedown', (e) => {
      if (!mediaStream) return;
      isDragging = true;
      dragStart = getCanvasCoords(e);
      boardRect = { x: dragStart.x, y: dragStart.y, w: 0, h: 0 };
    });

    window.addEventListener('mousemove', (e) => {
      if (!isDragging || !dragStart) return;
      const p = getCanvasCoords(e);
      let dx = p.x - dragStart.x;
      let dy = p.y - dragStart.y;
      if (e.shiftKey) {
        const s = Math.max(Math.abs(dx), Math.abs(dy));
        dx = Math.sign(dx || 1) * s;
        dy = Math.sign(dy || 1) * s;
      }
      boardRect = {
        x: dx >= 0 ? dragStart.x : dragStart.x + dx,
        y: dy >= 0 ? dragStart.y : dragStart.y + dy,
        w: Math.abs(dx),
        h: Math.abs(dy),
      };
    });

    window.addEventListener('mouseup', async () => {
      if (!isDragging) return;
      isDragging = false;
      dragStart = null;
      if (boardRect && boardRect.w >= 40 && boardRect.h >= 40) {
        watchToggleBtn.disabled = false;
        scanNowBtn.disabled = false;
        const f = await acquireFreshFrame();
        if (f) {
          try { await processCroppedFrameLocal(f.source, { forceScan: true }); }
          finally { f.release(); }
        }
      }
    });

    document.querySelectorAll('[data-nudge]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        if (!boardRect) return;
        const [axis, val] = btn.dataset.nudge.split(':');
        const d = Number(val);
        if (axis === 'x') boardRect.x = Math.max(0, boardRect.x + d);
        if (axis === 'y') boardRect.y = Math.max(0, boardRect.y + d);
        if (axis === 's') { boardRect.w = Math.max(40, boardRect.w + d); boardRect.h = Math.max(40, boardRect.h + d); }
        const f = await acquireFreshFrame();
        if (f) {
          try { await processCroppedFrameLocal(f.source, { forceScan: true }); }
          finally { f.release(); }
        }
      });
    });

    // --- Screen Share & Watch Controls ---
    async function startScreenShare() {
      try {
        mediaStream = await navigator.mediaDevices.getDisplayMedia({
          video: { frameRate: { ideal: 10, max: 15 } },
          audio: false,
          preferCurrentTab: false,
        });
        const track = mediaStream.getVideoTracks()[0];
        startBackgroundFrameReader(track);
        screenVideo.srcObject = mediaStream;
        await screenVideo.play();

        previewPlaceholder.style.display = 'none';
        screenCanvas.style.display = 'block';
        stopScreenBtn.disabled = false;
        autoDetectBtn.disabled = false;
        watchToggleBtn.disabled = false;
        shareScreenBtn.textContent = 'Change Shared Screen';

        track.addEventListener('ended', () => stopScreenShare());

        setTimeout(async () => {
          if (!mediaStream) return;
          screenCanvas.width = screenVideo.videoWidth;
          screenCanvas.height = screenVideo.videoHeight;
          startPreviewLoop();

          if (displaySurface === 'browser') {
            monitorLocked = true;
            calibHint.innerHTML = '<b>Chess tab shared ✓</b> — Board scanned! Click <b>Start Watching</b> and switch to your chess tab.';
            await detectBoardLocal();
          } else {
            monitorLocked = false;
            calibHint.innerHTML = '<b>Entire Screen / Window shared:</b> Click <b>Start Watching</b> and switch to your chess tab — vision will lock on automatically!';
          }
        }, 350);
      } catch (err) {
        addLog(`Screen share cancelled: ${err.message}`, 'warn');
      }
    }

    function stopScreenShare() {
      stopWatching();
      stopBackgroundFrameReader();
      if (previewRaf) { cancelAnimationFrame(previewRaf); previewRaf = null; }
      if (mediaStream) { mediaStream.getTracks().forEach((t) => t.stop()); mediaStream = null; }
      screenVideo.srcObject = null;
      screenCanvas.style.display = 'none';
      previewPlaceholder.style.display = 'block';
      stopScreenBtn.disabled = true;
      autoDetectBtn.disabled = true;
      watchToggleBtn.disabled = true;
      scanNowBtn.disabled = true;
      updateSyncBadge(null);
      fpsLabel.textContent = '';
      shareScreenBtn.textContent = 'Share Screen';
      addLog('Screen sharing stopped.');
    }

    async function startWatching() {
      if (!mediaStream) return;
      if ('Notification' in window && Notification.permission === 'default') {
        await requestNotificationPermission();
      }
      startKeepAliveAudio();
      isWatching = true;
      watchToggleBtn.textContent = '⏸ Pause Watching';
      watchToggleBtn.className = 'danger';
      watchBadge.textContent = 'Watcher: Active';
      watchBadge.className = 'badge ok';

      if (displaySurface === 'browser' && boardRect) {
        const f = await acquireFreshFrame();
        if (f) {
          try { await processCroppedFrameLocal(f.source, { forceScan: true }); }
          finally { f.release(); }
        }
      }

      addLog('Continuous live watcher started! Switch to your chess tab.', 'highlight');
      startTicker(() => pollWatchLoop());
    }

    function stopWatching() {
      isWatching = false;
      stopTicker();
      stopKeepAliveAudio();
      watchToggleBtn.textContent = '▶ Start Watching';
      watchToggleBtn.className = 'success';
      watchBadge.textContent = 'Watcher: Stopped';
      watchBadge.className = 'badge';
    }

    // --- Manual Board Click & Controls ---
    async function handleSquareClick(sq) {
      if (!selectedSquare) {
        selectedSquare = sq;
        renderBoard();
        return;
      }
      if (selectedSquare === sq) {
        selectedSquare = null;
        renderBoard();
        return;
      }
      const fromSq = selectedSquare;
      selectedSquare = null;
      const san = tracker.board.pushUci(fromSq + sq) || tracker.board.pushUci(fromSq + sq + 'q');
      if (!san) {
        renderBoard();
        return;
      }
      tracker.historyFens.push(tracker.board.fen());
      tracker.moveSans.push(san);
      currentFen = tracker.board.fen();
      currentTurn = tracker.board.turn;
      currentMoves = tracker.moveSans.slice();
      lastNotifiedFen = null;
      addLog(`Manual move: ${san}`);
      renderBoard();
      const analysis = await sf19.analyze(currentFen, {
        depth: Number(depthSlider.value),
        movetimeMs: Number(timeSlider.value),
        multipv: 3,
      });
      if (analysis) applyAnalysisResult(analysis, currentFen, currentTurn, true);
    }

    notifPermBtn.addEventListener('click', requestNotificationPermission);
    pipBtn.addEventListener('click', togglePipWidget);

    testNotifBtn.addEventListener('click', async () => {
      if ('Notification' in window && Notification.permission !== 'granted') await requestNotificationPermission();
      sendMoveNotification({ title: 'Knight to f3', detail: 'g1 → f3 (Nf3)' }, '+1.43', Number(depthSlider.value));
      playChime();
      speakMove('Knight to f3');
      addLog('Sent test notification.');
    });

    shareScreenBtn.addEventListener('click', startScreenShare);
    stopScreenBtn.addEventListener('click', stopScreenShare);
    autoDetectBtn.addEventListener('click', () => detectBoardLocal());

    watchToggleBtn.addEventListener('click', () => {
      if (isWatching) { stopWatching(); addLog('Watcher paused.'); }
      else startWatching();
    });

    scanNowBtn.addEventListener('click', async () => {
      if (!mediaStream || !boardRect) return;
      const f = await acquireFreshFrame();
      if (!f) return;
      try { await processCroppedFrameLocal(f.source, { forceScan: true }); }
      finally { f.release(); }
    });

    resetGameBtn.addEventListener('click', () => {
      tracker.resetNewGame();
      currentFen = tracker.board.fen();
      currentTurn = tracker.board.turn;
      currentMoves = [];
      lastBestMove = null;
      lastNotifiedFen = null;
      renderBoard();
      addLog('Reset to starting position.');
    });

    loadFenBtn.addEventListener('click', async () => {
      const fen = fenInput.value.trim();
      if (!fen) return;
      try {
        const b = new ChessCore(fen);
        if (!b.isValid()) throw new Error('Invalid chess position');
        tracker.resetToFen(b.fen(), playerSide);
        currentFen = tracker.board.fen();
        currentTurn = tracker.board.turn;
        currentMoves = [];
        lastNotifiedFen = null;
        renderBoard();
        addLog('Loaded custom FEN.', 'highlight');
        const analysis = await sf19.analyze(currentFen, {
          depth: Number(depthSlider.value),
          movetimeMs: Number(timeSlider.value),
          multipv: 3,
        });
        if (analysis) applyAnalysisResult(analysis, currentFen, currentTurn, false);
      } catch (err) {
        addLog(`Invalid FEN: ${err.message}`, 'warn');
      }
    });

    analyzeNowBtn.addEventListener('click', async () => {
      if (mediaStream && boardRect) {
        const f = await acquireFreshFrame();
        if (f) {
          try { await processCroppedFrameLocal(f.source, { forceScan: true }); }
          finally { f.release(); }
          return;
        }
      }
      lastNotifiedFen = null;
      const analysis = await sf19.analyze(currentFen, {
        depth: Number(depthSlider.value),
        movetimeMs: Number(timeSlider.value),
        multipv: 3,
      });
      if (analysis) applyAnalysisResult(analysis, currentFen, currentTurn, true);
    });

    undoMoveBtn.addEventListener('click', () => {
      const undone = tracker.undoPlies(1);
      currentFen = tracker.board.fen();
      currentTurn = tracker.board.turn;
      currentMoves = tracker.moveSans.slice();
      lastBestMove = null;
      renderBoard();
      if (undone.length) addLog(`Undid: ${undone.join(' ')}`);
    });

    // --- 3 One-Click Pre-Defined Quick Actions (Zero Typing!) ---
    quickResyncBtn.addEventListener('click', async () => {
      if (!mediaStream) {
        setAssistantReply('Please click "Share Screen" first so I can see your chessboard.', 'warn');
        return;
      }
      setAssistantReply('Re-detecting board, White/Black side, and scanning all 64 squares…');
      await detectBoardLocal({ notifyNow: true });
    });

    quickBestMoveBtn.addEventListener('click', async () => {
      if (mediaStream && boardRect) {
        setAssistantReply('Scanning your live board & asking Stockfish 19 for your best move…');
        const f = await acquireFreshFrame();
        if (f) {
          let data = null;
          try {
            data = await processCroppedFrameLocal(f.source, {
              forceScan: true,
              forceMyTurn: true,
              notifyNow: true,
            });
          } finally {
            f.release();
          }
          if (data && data.analysis && data.analysis.readable) {
            setAssistantReply(
              `✓ Best move (${playerSide === 'w' ? 'White' : 'Black'}): ${data.analysis.readable.title} [${data.analysis.readable.detail}] • Eval ${data.analysis.eval}`,
              'ok'
            );
          } else {
            setAssistantReply('Synced live board — check the Synced Board above.', 'ok');
          }
          return;
        }
      }
      setAssistantReply('Analyzing current position with Stockfish 19…');
      lastNotifiedFen = null;
      const analysis = await sf19.analyze(currentFen, {
        depth: Number(depthSlider.value),
        movetimeMs: Number(timeSlider.value),
        multipv: 3,
      });
      if (analysis && analysis.readable) {
        applyAnalysisResult(analysis, currentFen, currentTurn, true);
        setAssistantReply(`✓ Best move: ${analysis.readable.title} (${analysis.eval})`, 'ok');
      }
    });

    quickUndoSyncBtn.addEventListener('click', async () => {
      if (mediaStream && boardRect) {
        setAssistantReply('Syncing after your takeback/undo and recomputing best move…');
        const f = await acquireFreshFrame();
        if (f) {
          let data = null;
          try {
            data = await processCroppedFrameLocal(f.source, {
              forceScan: true,
              forceMyTurn: true,
              notifyNow: true,
            });
          } finally {
            f.release();
          }
          if (data && data.analysis && data.analysis.readable) {
            setAssistantReply(
              `✓ Synced after undo (${data.matches}/64) — Play: ${data.analysis.readable.title} (${data.analysis.eval})`,
              'ok'
            );
          } else {
            setAssistantReply('✓ Synced to your live board after undo.', 'ok');
          }
          return;
        }
      }
      tracker.undoPlies(1);
      currentFen = tracker.board.fen();
      currentTurn = tracker.board.turn;
      currentMoves = tracker.moveSans.slice();
      lastBestMove = null;
      renderBoard();
      setAssistantReply('✓ Undid last move.', 'ok');
    });

    sideAutoBtn.addEventListener('click', async () => {
      sideMode = 'auto';
      setPlayerSideUI(playerSide, 'auto');
      if (mediaStream) {
        setAssistantReply('Auto-detecting whether you are playing White or Black…');
        await detectBoardLocal({ notifyNow: false });
      } else {
        setAssistantReply('Auto Side enabled — will detect White/Black automatically when you share screen.');
      }
    });

    sideWhiteBtn.addEventListener('click', async () => {
      setPlayerSideUI('w', 'w');
      tracker.orientation = 'w';
      renderBoard();
      if (mediaStream && boardRect) {
        const f = await acquireFreshFrame();
        if (f) {
          try { await processCroppedFrameLocal(f.source, { forceScan: true }); }
          finally { f.release(); }
        }
      }
    });

    sideBlackBtn.addEventListener('click', async () => {
      setPlayerSideUI('b', 'b');
      tracker.orientation = 'b';
      renderBoard();
      if (mediaStream && boardRect) {
        const f = await acquireFreshFrame();
        if (f) {
          try { await processCroppedFrameLocal(f.source, { forceScan: true }); }
          finally { f.release(); }
        }
      }
    });

    depthSlider.addEventListener('input', () => { depthVal.textContent = depthSlider.value; });
    timeSlider.addEventListener('input', () => { timeVal.textContent = `${timeSlider.value}ms`; });

    updateNotifBadge();
    renderBoard();
    drawPipCard('STOCKFISH 19 ASSISTANT', 'Ready to watch', 'Share screen to begin', '#3b82f6');
    await initEngines();
  }

  checkEntryGate();
})();
