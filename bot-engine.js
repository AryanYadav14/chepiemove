/* ChepieMove Bot Engine — 200 to 2000 ELO Bots powered by Stockfish 19 NNUE + Instant Low-ELO Calibration */
(function (global) {
  const E = global.ChessEngine || (typeof require !== 'undefined' ? require('./engine.js') : null);

  const BOTS = [
    { elo: 200,  name: 'Martin',  tier: 'Beginner',     avatar: '🐣', quote: 'Just happy to move pieces around!' },
    { elo: 300,  name: 'Pebble',  tier: 'Beginner',     avatar: '🪨', quote: 'Wait… knights jump in an L?' },
    { elo: 400,  name: 'Nora',    tier: 'Beginner',     avatar: '🌼', quote: 'I see captures, sometimes I forget defense.' },
    { elo: 500,  name: 'Toby',    tier: 'Beginner',     avatar: '🦊', quote: 'Attack first, ask questions later!' },
    { elo: 600,  name: 'Milo',    tier: 'Casual',       avatar: '🐱', quote: 'Developing pieces — mostly!' },
    { elo: 700,  name: 'Zara',    tier: 'Casual',       avatar: '⚡', quote: 'Watch out for my early Queen raids.' },
    { elo: 800,  name: 'Leo',     tier: 'Casual',       avatar: '🦁', quote: 'Solid basics with a few wild surprises.' },
    { elo: 900,  name: 'Maya',    tier: 'Casual',       avatar: '🎯', quote: 'Leave a piece hanging and it’s mine.' },
    { elo: 1000, name: 'Bruno',   tier: 'Intermediate', avatar: '🐻', quote: 'Principled openings and sturdy play.' },
    { elo: 1100, name: 'Clara',   tier: 'Intermediate', avatar: '🦉', quote: 'I love forks, pins, and skewers.' },
    { elo: 1200, name: 'Sven',    tier: 'Intermediate', avatar: '🛡️', quote: 'Club-ready defense and sharp counters.' },
    { elo: 1300, name: 'Aria',    tier: 'Intermediate', avatar: '🎻', quote: 'Clean tactics powered by Stockfish.' },
    { elo: 1400, name: 'Viktor',  tier: 'Club',         avatar: '♟️', quote: 'Every pawn structure tells a story.' },
    { elo: 1500, name: 'Elena',   tier: 'Club',         avatar: '🔥', quote: 'Punishing inaccuracies with precision.' },
    { elo: 1600, name: 'Dante',   tier: 'Club',         avatar: '⚔️', quote: 'Disciplined tournament calculation.' },
    { elo: 1700, name: 'Kira',    tier: 'Advanced',     avatar: '💎', quote: 'Deep tactics and clean endgame conversion.' },
    { elo: 1800, name: 'Magnar',  tier: 'Advanced',     avatar: '👑', quote: 'Relentless positional squeeze.' },
    { elo: 1900, name: 'Sophia',  tier: 'Advanced',     avatar: '🧠', quote: 'Near-master Stockfish calculation.' },
    { elo: 2000, name: 'Orion',   tier: 'Master',       avatar: '🌌', quote: '2000 ELO Master — bring your A-game.' }
  ];

  const STOCKFISH_BUILDS = [
    {
      name: 'Stockfish 19 NNUE',
      js: 'https://unpkg.com/stockfish@19.0.1/bin/stockfish-19-lite-single.js',
      wasm: 'https://unpkg.com/stockfish@19.0.1/bin/stockfish-19-lite-single.wasm',
      timeoutMs: 12000
    },
    {
      name: 'Stockfish 17.1 NNUE',
      js: 'https://unpkg.com/stockfish@17.1.0/src/stockfish-17.1-lite-single-03e3232.js',
      wasm: 'https://unpkg.com/stockfish@17.1.0/src/stockfish-17.1-lite-single-03e3232.wasm',
      timeoutMs: 14000
    },
    {
      name: 'Stockfish 10',
      js: 'https://cdnjs.cloudflare.com/ajax/libs/stockfish.js/10.0.2/stockfish.js',
      wasm: null,
      timeoutMs: 8000
    }
  ];

  const CP_VAL = { p: 100, n: 320, b: 330, r: 500, q: 900, k: 20000 };
  const PST = {
    p: [
       0,  0,  0,  0,  0,  0,  0,  0,
      50, 50, 50, 50, 50, 50, 50, 50,
      10, 10, 20, 30, 30, 20, 10, 10,
       5,  5, 10, 25, 25, 10,  5,  5,
       0,  0,  0, 22, 22,  0,  0,  0,
       5, -5,-10,  0,  0,-10, -5,  5,
       5, 10, 10,-20,-20, 10, 10,  5,
       0,  0,  0,  0,  0,  0,  0,  0
    ],
    n: [
      -50,-40,-30,-30,-30,-30,-40,-50,
      -40,-20,  0,  0,  0,  0,-20,-40,
      -30,  0, 10, 15, 15, 10,  0,-30,
      -30,  5, 15, 20, 20, 15,  5,-30,
      -30,  0, 15, 20, 20, 15,  0,-30,
      -30,  5, 10, 15, 15, 10,  5,-30,
      -40,-20,  0,  5,  5,  0,-20,-40,
      -50,-40,-30,-30,-30,-30,-40,-50
    ],
    b: [
      -20,-10,-10,-10,-10,-10,-10,-20,
      -10,  0,  0,  0,  0,  0,  0,-10,
      -10,  0,  5, 10, 10,  5,  0,-10,
      -10,  5,  5, 10, 10,  5,  5,-10,
      -10,  0, 10, 10, 10, 10,  0,-10,
      -10, 10, 10, 10, 10, 10, 10,-10,
      -10,  5,  0,  0,  0,  0,  5,-10,
      -20,-10,-10,-10,-10,-10,-10,-20
    ],
    r: [
       0,  0,  0,  0,  0,  0,  0,  0,
       5, 10, 10, 10, 10, 10, 10,  5,
      -5,  0,  0,  0,  0,  0,  0, -5,
      -5,  0,  0,  0,  0,  0,  0, -5,
      -5,  0,  0,  0,  0,  0,  0, -5,
      -5,  0,  0,  0,  0,  0,  0, -5,
      -5,  0,  0,  0,  0,  0,  0, -5,
       0,  0,  0,  5,  5,  0,  0,  0
    ],
    q: [
      -20,-10,-10, -5, -5,-10,-10,-20,
      -10,  0,  0,  0,  0,  0,  0,-10,
      -10,  0,  5,  5,  5,  5,  0,-10,
       -5,  0,  5,  5,  5,  5,  0, -5,
        0,  0,  5,  5,  5,  5,  0, -5,
      -10,  5,  5,  5,  5,  5,  0,-10,
      -10,  0,  5,  0,  0,  0,  0,-10,
      -20,-10,-10, -5, -5,-10,-10,-20
    ],
    k: [
      -30,-40,-40,-50,-50,-40,-40,-30,
      -30,-40,-40,-50,-50,-40,-40,-30,
      -30,-40,-40,-50,-50,-40,-40,-30,
      -30,-40,-40,-50,-50,-40,-40,-30,
      -20,-30,-30,-40,-40,-30,-30,-20,
      -10,-20,-20,-20,-20,-20,-20,-10,
       20, 20,  0,  0,  0,  0, 20, 20,
       20, 30, 10,  0,  0, 10, 30, 20
    ]
  };

  function evalStaticWhite(board) {
    let score = 0;
    for (let i = 0; i < 64; i += 1) {
      const p = board[i];
      if (!p) continue;
      const [c, t] = p;
      const idx = c === 'w' ? i : (7 - Math.floor(i / 8)) * 8 + (i % 8);
      const val = CP_VAL[t] + PST[t][idx];
      score += c === 'w' ? val : -val;
    }
    return score;
  }

  function quiesce(state, alpha, beta, qDepth) {
    const standPat = state.turn === 'w' ? evalStaticWhite(state.board) : -evalStaticWhite(state.board);
    if (standPat >= beta) return beta;
    if (standPat > alpha) alpha = standPat;
    if (qDepth <= 0) return alpha;

    const captures = E.getAllLegalMoves(state, state.turn).filter(m => m.capture || m.promotion);
    captures.sort((a, b) => (b.capture ? CP_VAL[b.capture[1]] : 800) - (a.capture ? CP_VAL[a.capture[1]] : 800));
    for (const m of captures) {
      E.makeMove(state, m.from, m.to, m.promotion || 'q');
      const score = -quiesce(state, -beta, -alpha, qDepth - 1);
      E.undoMove(state);
      if (score >= beta) return beta;
      if (score > alpha) alpha = score;
    }
    return alpha;
  }

  function alphaBeta(state, depth, alpha, beta, useQuiesce) {
    const legal = E.getAllLegalMoves(state, state.turn);
    if (legal.length === 0) {
      if (E.isKingInCheck(state.board, state.turn)) return -9900 - depth * 10;
      return 0;
    }
    if (depth === 0) {
      if (useQuiesce) return quiesce(state, alpha, beta, 3);
      return state.turn === 'w' ? evalStaticWhite(state.board) : -evalStaticWhite(state.board);
    }
    legal.sort((a, b) => (b.capture ? CP_VAL[b.capture[1]] : 0) - (a.capture ? CP_VAL[a.capture[1]] : 0));

    let best = -Infinity;
    for (const m of legal) {
      E.makeMove(state, m.from, m.to, m.promotion || 'q');
      const val = -alphaBeta(state, depth - 1, -beta, -alpha, useQuiesce);
      E.undoMove(state);
      if (val > best) best = val;
      if (val > alpha) alpha = val;
      if (alpha >= beta) break;
    }
    return best;
  }

  // Box-Muller Gaussian random noise for realistic human-like ELO move spread
  function gaussianRandom() {
    const u = Math.max(1e-7, Math.random());
    const v = Math.random();
    return Math.sqrt(-2.0 * Math.log(u)) * Math.cos(2.0 * Math.PI * v);
  }

  function cloneForSearch(state) {
    return E.createGame({
      board: state.board,
      turn: state.turn,
      castling: state.castling,
      enPassant: state.enPassant,
      halfMoveClock: state.halfMoveClock,
      fullMoveNumber: state.fullMoveNumber
    });
  }

  /**
   * Instant calibrated JS move picker for low/casual ELOs (200–1200) and offline fallback for 1300–2000.
   * Executes in ~5–60ms so the bot responds immediately.
   */
  function pickCalibratedLocalMove(state, elo) {
    const legal = E.getAllLegalMoves(state, state.turn);
    if (legal.length === 0) return null;
    if (legal.length === 1) return legal[0];

    const searchState = cloneForSearch(state);

    // 200 ELO: plays mostly random legal moves, only occasionally spots obvious captures/checkmates
    if (elo <= 250) {
      if (Math.random() < 0.65) {
        return legal[Math.floor(Math.random() * legal.length)];
      }
    }

    // Calibrate depth & noise sigma by ELO
    let depth = 0;
    let useQuiesce = false;
    let noiseSigma = 520;

    if (elo <= 300)      { depth = 0; useQuiesce = false; noiseSigma = 480; }
    else if (elo <= 500) { depth = 0; useQuiesce = false; noiseSigma = 310; }
    else if (elo <= 700) { depth = 0; useQuiesce = true;  noiseSigma = 210; }
    else if (elo <= 900) { depth = 1; useQuiesce = false; noiseSigma = 145; }
    else if (elo <= 1100){ depth = 1; useQuiesce = true;  noiseSigma = 95;  }
    else if (elo <= 1300){ depth = 1; useQuiesce = true;  noiseSigma = 55;  }
    else if (elo <= 1600){ depth = 2; useQuiesce = true;  noiseSigma = 25;  }
    else                 { depth = 2; useQuiesce = true;  noiseSigma = 6;   }

    const scored = legal.map(m => {
      E.makeMove(searchState, m.from, m.to, m.promotion || 'q');
      const raw = -alphaBeta(searchState, depth, -20000, 20000, useQuiesce);
      E.undoMove(searchState);

      // Even weaker bots usually play checkmate-in-1 when ELO >= 500
      const isMate1 = raw > 9500;
      const noise = (isMate1 && elo >= 500) ? 0 : gaussianRandom() * noiseSigma;
      return { move: m, raw, noisy: raw + noise };
    });

    scored.sort((a, b) => b.noisy - a.noisy);
    return scored[0].move;
  }

  /* -------------------- Persistent Stockfish 19 Bot Worker (for 1100–2000 ELO) -------------------- */
  class BotStockfishWorker {
    constructor() {
      this.worker = null;
      this.ready = false;
      this.initPromise = null;
      this.configuredElo = null;
    }

    tryLoadBuild(build) {
      return new Promise(resolve => {
        let settled = false;
        let w = null;
        const finish = ok => {
          if (settled) return;
          settled = true;
          clearTimeout(timer);
          if (!ok && w) { try { w.terminate(); } catch {} w = null; }
          if (ok) { this.worker = w; this.ready = true; }
          resolve(ok);
        };
        const timer = setTimeout(() => finish(false), build.timeoutMs);
        try {
          const code = `importScripts('${build.js}');`;
          const blob = new Blob([code], { type: 'application/javascript' });
          const blobUrl = URL.createObjectURL(blob);
          const workerUrl = build.wasm ? `${blobUrl}#${encodeURIComponent(build.wasm)}` : blobUrl;
          w = new Worker(workerUrl);
          setTimeout(() => URL.revokeObjectURL(blobUrl), 4000);
          w.onerror = () => finish(false);
          w.onmessage = e => {
            const line = String(e.data || '').trim();
            if (line === 'uciok') {
              w.postMessage('setoption name Hash value 16');
              w.postMessage('isready');
            } else if (line === 'readyok') {
              finish(true);
            }
          };
          w.postMessage('uci');
        } catch {
          finish(false);
        }
      });
    }

    init() {
      if (this.ready && this.worker) return Promise.resolve(true);
      if (this.initPromise) return this.initPromise;
      if (typeof Worker === 'undefined' || typeof Blob === 'undefined') return Promise.resolve(false);

      this.initPromise = (async () => {
        for (const build of STOCKFISH_BUILDS) {
          const ok = await this.tryLoadBuild(build);
          if (ok) return true;
        }
        this.initPromise = null;
        return false;
      })();
      return this.initPromise;
    }

    resetGame() {
      if (this.ready && this.worker) {
        try { this.worker.postMessage('ucinewgame'); } catch {}
      }
    }

    getBestMoveUCI(fen, elo) {
      if (!this.ready || !this.worker) return Promise.resolve(null);

      // Stockfish UCI_Elo supports 1320..3190. For 1100–1200 we use Skill Level 1–3 + short depth.
      const useUciElo = elo >= 1300;
      const clampedElo = Math.max(1320, Math.min(2000, elo));
      const moveTimeMs = elo >= 1900 ? 280 : elo >= 1600 ? 220 : elo >= 1300 ? 170 : 110;
      const maxDepth = elo >= 1900 ? 13 : elo >= 1600 ? 10 : elo >= 1300 ? 8 : 5;

      return new Promise(resolve => {
        let done = false;
        const finish = uci => {
          if (done) return;
          done = true;
          clearTimeout(timer);
          resolve(uci);
        };
        const timer = setTimeout(() => {
          if (this.worker) try { this.worker.postMessage('stop'); } catch {}
          setTimeout(() => finish(null), 100);
        }, 1800);

        this.worker.onmessage = e => {
          const line = String(e.data || '').trim();
          if (line.startsWith('bestmove')) {
            const parts = line.split(/\s+/);
            const uci = parts[1] && parts[1] !== '(none)' ? parts[1] : null;
            finish(uci);
          }
        };

        if (this.configuredElo !== elo) {
          if (useUciElo) {
            this.worker.postMessage('setoption name UCI_LimitStrength value true');
            this.worker.postMessage(`setoption name UCI_Elo value ${clampedElo}`);
          } else {
            this.worker.postMessage('setoption name UCI_LimitStrength value false');
            const skill = elo >= 1200 ? 3 : elo >= 1100 ? 2 : 1;
            this.worker.postMessage(`setoption name Skill Level value ${skill}`);
          }
          this.configuredElo = elo;
        }

        this.worker.postMessage(`position fen ${fen}`);
        this.worker.postMessage(`go depth ${maxDepth} movetime ${moveTimeMs}`);
      });
    }
  }

  const sfBot = new BotStockfishWorker();

  function prewarm() {
    sfBot.init().catch(() => {});
  }

  function resetBotGame() {
    sfBot.resetGame();
  }

  /**
   * Computes the bot's move nearly instantaneously for any ELO 200..2000.
   * Returns a legal move object { from, to, promotion, ... } from ChessEngine.
   */
  async function getBotMove(state, elo) {
    const legal = E.getAllLegalMoves(state, state.turn);
    if (legal.length === 0) return null;
    if (legal.length === 1) return legal[0];

    // For 1100–2000 ELO, prefer real Stockfish 19 NNUE (instant if warm, else quick init with local fallback)
    if (elo >= 1100 && typeof Worker !== 'undefined') {
      if (!sfBot.ready) {
        // Don't block the player for long if Stockfish is still downloading on move 1; wait max 900ms
        await Promise.race([sfBot.init(), new Promise(r => setTimeout(r, 900))]);
      }
      if (sfBot.ready) {
        const fen = E.toFEN(state);
        const uci = await sfBot.getBestMoveUCI(fen, elo);
        if (uci) {
          const move = E.findMoveByUCI(state, uci);
          if (move) return move;
        }
      }
    }

    return pickCalibratedLocalMove(state, elo);
  }

  /**
   * Bot decides whether to accept a player's draw offer based on current evaluation!
   */
  function evaluateDrawOffer(state, botColor) {
    const whiteCp = evalStaticWhite(state.board);
    const botCp = botColor === 'w' ? whiteCp : -whiteCp;
    // Bot accepts if it's equal or worse (or after move 30 if only slightly better)
    if (botCp <= 45) return true;
    if (state.fullMoveNumber >= 35 && botCp <= 90) return true;
    return false;
  }

  const REACTIONS = {
    start: [
      'Good luck! Have fun.',
      'Ready when you are — let’s play!',
      'Let’s see what opening you’ve got!'
    ],
    capture: [
      'Ooh, nice capture!',
      'Not my piece!',
      'Sharp eye — game on!'
    ],
    botCapture: [
      'I’ll gladly take that!',
      'Free material? Don’t mind if I do.',
      'Got one!'
    ],
    check: [
      'Whoa — check! Gotta watch my King.',
      'Nice check! Let me find a safe square.',
      'Applying pressure, I see!'
    ],
    botCheck: [
      'Check! Watch your King.',
      'Check — your move!',
      'Incoming check!'
    ],
    castle: [
      'Smart castling — king safety first.',
      'Tucking the King away nicely.'
    ],
    drawDeclined: [
      'Nice try! I still think I can win this.',
      'No draw yet — let’s fight it out!',
      'I’m keeping the pressure on!'
    ],
    playerWin: [
      'Well played! You beat me fair and square.',
      'Checkmate! GG — try a higher ELO next!'
    ],
    botWin: [
      'Good game! Want a rematch?',
      'That was a great battle — try again!'
    ]
  };

  function pickReaction(kind) {
    const list = REACTIONS[kind] || REACTIONS.start;
    return list[Math.floor(Math.random() * list.length)];
  }

  function getBotByElo(elo) {
    return BOTS.find(b => b.elo === Number(elo)) || BOTS[6]; // default 800 ELO
  }

  const BotEngine = {
    BOTS,
    getBotByElo,
    prewarm,
    resetBotGame,
    getBotMove,
    evaluateDrawOffer,
    pickReaction
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = BotEngine;
  }
  global.BotEngine = BotEngine;
})(typeof window !== 'undefined' ? window : globalThis);
