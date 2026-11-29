/* ChepieMove Game Review Engine — Stockfish 19 NNUE WASM + Accurate Chess.com Classifier */
(function (global) {
  const E = global.ChessEngine || (typeof require !== 'undefined' ? require('./engine.js') : null);

  // Ordered engine ladder: newest, strongest single-threaded NNUE WASM first (zero COOP/COEP headers needed)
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

  // Exact Chess.com Game Review move categories, badges & colors
  const CLASSIFICATIONS = {
    brilliant:  { key: 'brilliant',  label: 'Brilliant',  symbol: '!!', color: '#1baca6', desc: 'A bold, winning tactical sacrifice!' },
    great:      { key: 'great',      label: 'Great Move', symbol: '!',  color: '#5c8bb0', desc: 'The only strong move in a critical position.' },
    best:       { key: 'best',       label: 'Best',       symbol: '★',  color: '#81b64c', desc: 'The engine’s top choice.' },
    excellent:  { key: 'excellent',  label: 'Excellent',  symbol: '✓',  color: '#96bc4b', desc: 'A very strong move, nearly as good as the best.' },
    good:       { key: 'good',       label: 'Good',       symbol: '✓',  color: '#95b776', desc: 'A solid move, though slightly stronger options existed.' },
    book:       { key: 'book',       label: 'Book',       symbol: '📖', color: '#a88865', desc: 'Standard opening theory.' },
    inaccuracy: { key: 'inaccuracy', label: 'Inaccuracy', symbol: '?!', color: '#f7c631', desc: 'A slight slip that gives the opponent better chances.' },
    mistake:    { key: 'mistake',    label: 'Mistake',    symbol: '?',  color: '#e58f2a', desc: 'A significant error that worsens your position.' },
    blunder:    { key: 'blunder',    label: 'Blunder',    symbol: '??', color: '#ca3431', desc: 'A severe mistake that loses material or the game.' }
  };

  // Curated Opening Book (UCI move sequences -> ECO Opening Name)
  const OPENING_BOOK = [
    { name: 'Italian Game: Giuoco Piano', moves: ['e2e4', 'e7e5', 'g1f3', 'b8c6', 'f1c4', 'f8c5', 'c2c3', 'g8f6', 'd2d3'] },
    { name: 'Italian Game: Two Knights Defense', moves: ['e2e4', 'e7e5', 'g1f3', 'b8c6', 'f1c4', 'g8f6', 'f3g5', 'd7d5', 'e4d5'] },
    { name: 'Italian Game: Fried Liver Attack', moves: ['e2e4', 'e7e5', 'g1f3', 'b8c6', 'f1c4', 'g8f6', 'f3g5', 'd7d5', 'e4d5', 'f6d5', 'g5f7'] },
    { name: 'Italian Game: Evans Gambit', moves: ['e2e4', 'e7e5', 'g1f3', 'b8c6', 'f1c4', 'f8c5', 'b2b4', 'c5b4', 'c2c3'] },
    { name: 'Ruy Lopez: Morphy Defense', moves: ['e2e4', 'e7e5', 'g1f3', 'b8c6', 'f1b5', 'a7a6', 'b5a4', 'g8f6', 'e1g1', 'f8e7'] },
    { name: 'Ruy Lopez: Berlin Defense', moves: ['e2e4', 'e7e5', 'g1f3', 'b8c6', 'f1b5', 'g8f6', 'e1g1', 'f6e4'] },
    { name: 'Ruy Lopez: Exchange Variation', moves: ['e2e4', 'e7e5', 'g1f3', 'b8c6', 'f1b5', 'a7a6', 'b5c6', 'd7c6'] },
    { name: 'Scotch Game', moves: ['e2e4', 'e7e5', 'g1f3', 'b8c6', 'd2d4', 'e5d4', 'f3d4', 'g8f6'] },
    { name: 'Four Knights Game', moves: ['e2e4', 'e7e5', 'g1f3', 'b8c6', 'b1c3', 'g8f6', 'f1b5', 'f8b4'] },
    { name: 'Petrov Defense', moves: ['e2e4', 'e7e5', 'g1f3', 'g8f6', 'f3e5', 'd7d6', 'e5f3', 'f6e4'] },
    { name: 'King’s Gambit', moves: ['e2e4', 'e7e5', 'f2f4', 'e5f4', 'g1f3', 'g7g5'] },
    { name: 'Vienna Game', moves: ['e2e4', 'e7e5', 'b1c3', 'g8f6', 'f2f4', 'd7d5'] },
    { name: 'Philidor Defense', moves: ['e2e4', 'e7e5', 'g1f3', 'd7d6', 'd2d4', 'g8f6'] },
    { name: 'Sicilian Defense: Open / Najdorf', moves: ['e2e4', 'c7c5', 'g1f3', 'd7d6', 'd2d4', 'c5d4', 'f3d4', 'g8f6', 'b1c3', 'a7a6'] },
    { name: 'Sicilian Defense: Dragon', moves: ['e2e4', 'c7c5', 'g1f3', 'd7d6', 'd2d4', 'c5d4', 'f3d4', 'g8f6', 'b1c3', 'g7g6'] },
    { name: 'Sicilian Defense: Classical', moves: ['e2e4', 'c7c5', 'g1f3', 'b8c6', 'd2d4', 'c5d4', 'f3d4', 'g8f6', 'b1c3'] },
    { name: 'Sicilian Defense: Alapin', moves: ['e2e4', 'c7c5', 'c2c3', 'g8f6', 'e4e5', 'f6d5', 'd2d4'] },
    { name: 'Sicilian Defense: Closed', moves: ['e2e4', 'c7c5', 'b1c3', 'b8c6', 'g2g3', 'g7g6', 'f1g2', 'f8g7'] },
    { name: 'French Defense: Advance', moves: ['e2e4', 'e7e6', 'd2d4', 'd7d5', 'e4e5', 'c7c5', 'c2c3', 'b8c6'] },
    { name: 'French Defense: Classical', moves: ['e2e4', 'e7e6', 'd2d4', 'd7d5', 'b1c3', 'g8f6', 'c1g5', 'f8e7'] },
    { name: 'French Defense: Exchange', moves: ['e2e4', 'e7e6', 'd2d4', 'd7d5', 'e4d5', 'e6d5', 'g1f3', 'g8f6'] },
    { name: 'Caro-Kann Defense: Classical', moves: ['e2e4', 'c7c6', 'd2d4', 'd7d5', 'b1c3', 'd5e4', 'c3e4', 'c8f5'] },
    { name: 'Caro-Kann Defense: Advance', moves: ['e2e4', 'c7c6', 'd2d4', 'd7d5', 'e4e5', 'c8f5', 'g1f3', 'e7e6'] },
    { name: 'Scandinavian Defense', moves: ['e2e4', 'd7d5', 'e4d5', 'd8d5', 'b1c3', 'd5a5', 'd2d4', 'g8f6'] },
    { name: 'Pirc Defense', moves: ['e2e4', 'd7d6', 'd2d4', 'g8f6', 'b1c3', 'g7g6', 'g1f3', 'f8g7'] },
    { name: 'Alekhine Defense', moves: ['e2e4', 'g8f6', 'e4e5', 'f6d5', 'd2d4', 'd7d6'] },
    { name: 'Queen’s Gambit Declined', moves: ['d2d4', 'd7d5', 'c2c4', 'e7e6', 'b1c3', 'g8f6', 'c1g5', 'f8e7'] },
    { name: 'Queen’s Gambit Accepted', moves: ['d2d4', 'd7d5', 'c2c4', 'd5c4', 'g1f3', 'g8f6', 'e2e3'] },
    { name: 'Slav Defense', moves: ['d2d4', 'd7d5', 'c2c4', 'c7c6', 'g1f3', 'g8f6', 'b1c3', 'd5c4'] },
    { name: 'London System', moves: ['d2d4', 'd7d5', 'c1f4', 'g8f6', 'e2e3', 'c7c5', 'c2c3', 'b8c6'] },
    { name: 'London System (vs Nf6)', moves: ['d2d4', 'g8f6', 'c1f4', 'd7d5', 'e2e3', 'e7e6', 'g1f3', 'f8d6'] },
    { name: 'King’s Indian Defense', moves: ['d2d4', 'g8f6', 'c2c4', 'g7g6', 'b1c3', 'f8g7', 'e2e4', 'd7d6', 'g1f3', 'e8g8'] },
    { name: 'Nimzo-Indian Defense', moves: ['d2d4', 'g8f6', 'c2c4', 'e7e6', 'b1c3', 'f8b4', 'e2e3', 'e8g8'] },
    { name: 'Grünfeld Defense', moves: ['d2d4', 'g8f6', 'c2c4', 'g7g6', 'b1c3', 'd7d5', 'c4d5', 'f6d5'] },
    { name: 'English Opening', moves: ['c2c4', 'e7e5', 'b1c3', 'g8f6', 'g2g3', 'd7d5', 'c4d5', 'f6d5'] },
    { name: 'English Opening: Symmetrical', moves: ['c2c4', 'c7c5', 'b1c3', 'b8c6', 'g2g3', 'g7g6', 'f1g2', 'f8g7'] },
    { name: 'Réti Opening', moves: ['g1f3', 'd7d5', 'c2c4', 'd5c4', 'e2e3', 'g8f6'] },
    { name: 'Scholar’s Mate Attack', moves: ['e2e4', 'e7e5', 'f1c4', 'b8c6', 'd1h5'] }
  ];

  const BOOK_PREFIXES = new Map();
  OPENING_BOOK.forEach(entry => {
    for (let len = 1; len <= entry.moves.length; len += 1) {
      const key = entry.moves.slice(0, len).join(' ');
      if (!BOOK_PREFIXES.has(key)) BOOK_PREFIXES.set(key, entry.name);
    }
  });

  function lookupBook(uciHistory) {
    return BOOK_PREFIXES.get(uciHistory.join(' ')) || null;
  }

  // Standard Chess.com / Lichess Win Probability Sigmoid (cp from White's perspective -> 0..100%)
  function cpToWinPercent(cp) {
    if (cp >= 9000) return 100;
    if (cp <= -9000) return 0;
    const clamped = Math.max(-1500, Math.min(1500, cp));
    return 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * clamped)) - 1);
  }

  function scoreToCpWhite(scoreObj, turn) {
    if (!scoreObj) return 0;
    const sign = turn === 'w' ? 1 : -1;
    if (scoreObj.type === 'mate') {
      // mate 0 means the side to move (`turn`) is ALREADY checkmated!
      if (scoreObj.value === 0) return -10000 * sign;
      const m = scoreObj.value * sign;
      if (m > 0) return 10000 - Math.min(50, Math.abs(scoreObj.value)) * 10;
      return -10000 + Math.min(50, Math.abs(scoreObj.value)) * 10;
    }
    return scoreObj.value * sign;
  }

  function formatEvalText(scoreObj, turn) {
    if (!scoreObj) return '0.0';
    const sign = turn === 'w' ? 1 : -1;
    if (scoreObj.type === 'mate') {
      if (scoreObj.value === 0) return '#';
      const m = scoreObj.value * sign;
      return m > 0 ? `+M${Math.abs(m)}` : `-M${Math.abs(m)}`;
    }
    const pawns = (scoreObj.value * sign) / 100;
    if (Math.abs(pawns) < 0.05) return '0.0';
    return `${pawns > 0 ? '+' : ''}${pawns.toFixed(1)}`;
  }

  function isForcedMateFor(scoreObj, turn, targetColor) {
    if (!scoreObj || scoreObj.type !== 'mate') return false;
    if (scoreObj.value === 0) return turn !== targetColor; // side to move is mated -> opponent won
    return (scoreObj.value > 0 && turn === targetColor) || (scoreObj.value < 0 && turn !== targetColor);
  }

  /* -------------------- Built-in Fallback JS Chess Evaluator (Offline Safety Net) -------------------- */
  const PST = {
    p: [
       0,  0,  0,  0,  0,  0,  0,  0,
      50, 50, 50, 50, 50, 50, 50, 50,
      10, 10, 20, 30, 30, 20, 10, 10,
       5,  5, 10, 25, 25, 10,  5,  5,
       0,  0,  0, 20, 20,  0,  0,  0,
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
  const CP_VAL = { p: 100, n: 320, b: 330, r: 500, q: 900, k: 20000 };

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

  function stateFromFEN(fen) {
    const parts = fen.split(' ');
    const rows = parts[0].split('/');
    const board = Array(64).fill(null);
    for (let r = 0; r < 8; r += 1) {
      let c = 0;
      for (const ch of rows[r]) {
        if (ch >= '1' && ch <= '8') {
          c += Number(ch);
        } else {
          const color = ch === ch.toUpperCase() ? 'w' : 'b';
          board[r * 8 + c] = color + ch.toLowerCase();
          c += 1;
        }
      }
    }
    const castlingStr = parts[2] || '-';
    return E.createGame({
      board,
      turn: parts[1] || 'w',
      castling: {
        wK: castlingStr.includes('K'),
        wQ: castlingStr.includes('Q'),
        bK: castlingStr.includes('k'),
        bQ: castlingStr.includes('q')
      },
      enPassant: parts[3] && parts[3] !== '-' ? E.fromSquareName(parts[3]) : null,
      halfMoveClock: Number(parts[4]) || 0,
      fullMoveNumber: Number(parts[5]) || 1
    });
  }

  function detectTerminalEval(fen) {
    const state = stateFromFEN(fen);
    const legal = E.getAllLegalMoves(state, state.turn);
    if (legal.length === 0) {
      if (E.isKingInCheck(state.board, state.turn)) {
        return {
          turn: state.turn,
          terminal: 'checkmate',
          winner: E.opposite(state.turn),
          lines: [{ uci: null, score: { type: 'mate', value: 0 } }]
        };
      }
      return {
        turn: state.turn,
        terminal: 'stalemate',
        winner: null,
        lines: [{ uci: null, score: { type: 'cp', value: 0 } }]
      };
    }
    return null;
  }

  function quiesce(state, alpha, beta, qDepth = 3) {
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

  function alphaBeta(state, depth, alpha, beta) {
    const legal = E.getAllLegalMoves(state, state.turn);
    if (legal.length === 0) {
      if (E.isKingInCheck(state.board, state.turn)) return -9900 - depth * 10;
      return 0;
    }
    if (depth === 0) {
      return quiesce(state, alpha, beta, 3);
    }
    legal.sort((a, b) => (b.capture ? CP_VAL[b.capture[1]] : 0) - (a.capture ? CP_VAL[a.capture[1]] : 0));

    let best = -Infinity;
    for (const m of legal) {
      E.makeMove(state, m.from, m.to, m.promotion || 'q');
      const val = -alphaBeta(state, depth - 1, -beta, -alpha);
      E.undoMove(state);
      if (val > best) best = val;
      if (val > alpha) alpha = val;
      if (alpha >= beta) break;
    }
    return best;
  }

  function evaluateFallbackFEN(fen) {
    const terminal = detectTerminalEval(fen);
    if (terminal) return terminal;

    const state = stateFromFEN(fen);
    const legal = E.getAllLegalMoves(state, state.turn);
    const scored = [];
    for (const m of legal) {
      E.makeMove(state, m.from, m.to, m.promotion || 'q');
      const val = -alphaBeta(state, 1, -20000, 20000);
      E.undoMove(state);
      scored.push({
        uci: E.moveToUCI(m),
        score: Math.abs(val) > 9000
          ? { type: 'mate', value: val > 0 ? 1 : -1 }
          : { type: 'cp', value: val }
      });
    }
    scored.sort((a, b) => {
      const av = a.score.type === 'mate' ? (a.score.value > 0 ? 10000 : -10000) : a.score.value;
      const bv = b.score.type === 'mate' ? (b.score.value > 0 ? 10000 : -10000) : b.score.value;
      return bv - av;
    });
    return { turn: state.turn, terminal: null, lines: scored.slice(0, 3) };
  }

  /* -------------------- Reusable Persistent Stockfish 19 NNUE Web Worker -------------------- */
  class StockfishClient {
    constructor() {
      this.worker = null;
      this.ready = false;
      this.engineName = 'Built-in Engine';
    }

    tryLoadBuild(build) {
      return new Promise(resolve => {
        let settled = false;
        let w = null;
        let detectedName = build.name;

        const finish = ok => {
          if (settled) return;
          settled = true;
          clearTimeout(timer);
          if (!ok && w) {
            try { w.terminate(); } catch {}
            w = null;
          }
          if (ok) {
            this.worker = w;
            this.ready = true;
            this.engineName = detectedName;
          }
          resolve(ok);
        };

        const timer = setTimeout(() => finish(false), build.timeoutMs);

        try {
          const code = `importScripts('${build.js}');`;
          const blob = new Blob([code], { type: 'application/javascript' });
          const blobUrl = URL.createObjectURL(blob);
          // Pass exact .wasm URL in worker hash — nmrugg/stockfish.js reads location.hash for WASM!
          const workerUrl = build.wasm
            ? `${blobUrl}#${encodeURIComponent(build.wasm)}`
            : blobUrl;

          w = new Worker(workerUrl);
          // Delay revoking blobUrl slightly so worker startup always reads it cleanly
          setTimeout(() => URL.revokeObjectURL(blobUrl), 4000);

          w.onerror = () => finish(false);

          w.onmessage = e => {
            const line = String(e.data || '').trim();
            if (line.startsWith('id name ')) {
              const rawName = line.slice(8).trim();
              if (rawName) detectedName = build.name;
            } else if (line === 'uciok') {
              w.postMessage('setoption name Hash value 32');
              w.postMessage('setoption name MultiPV value 3');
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

    async init(onStatus) {
      if (this.ready && this.worker) {
        this.worker.postMessage('ucinewgame');
        return true;
      }
      if (typeof Worker === 'undefined' || typeof Blob === 'undefined') {
        return false;
      }

      for (const build of STOCKFISH_BUILDS) {
        if (onStatus) onStatus(`Loading ${build.name}…`);
        const ok = await this.tryLoadBuild(build);
        if (ok) return true;
      }
      this.engineName = 'Built-in Engine';
      return false;
    }

    evaluateFEN(fen, depth = 15) {
      // Handle Checkmate & Stalemate deterministically BEFORE querying Stockfish!
      // Prevents `info depth 0 score mate 0` (which has no PV) from ever being misread as 0.00!
      const terminal = detectTerminalEval(fen);
      if (terminal) return Promise.resolve(terminal);

      if (!this.ready || !this.worker) {
        return Promise.resolve(evaluateFallbackFEN(fen));
      }

      const turn = fen.split(' ')[1] || 'w';
      const maxTimeMs = depth >= 18 ? 11000 : depth >= 15 ? 6500 : 4000;

      return new Promise(resolve => {
        // Track exact scores per depth + multipv so aspiration bounds or partial depths never corrupt results
        let bestCompleteDepth = -1;
        let bestCompleteMap = new Map();
        const depthMaps = new Map();
        const fallbackMap = new Map();
        let done = false;

        const finish = () => {
          if (done) return;
          done = true;
          clearTimeout(timer);

          // Pick the deepest depth that has at least multipv 1
          let chosenMap = bestCompleteMap;
          if (chosenMap.size === 0) {
            const depths = [...depthMaps.keys()].sort((a, b) => b - a);
            for (const d of depths) {
              if (depthMaps.get(d).has(1)) {
                chosenMap = depthMaps.get(d);
                break;
              }
            }
          }
          if (chosenMap.size === 0) chosenMap = fallbackMap;

          const lines = [...chosenMap.entries()]
            .sort((a, b) => a[0] - b[0])
            .map(([, val]) => val);

          resolve({
            turn,
            terminal: null,
            lines: lines.length ? lines : [{ uci: null, score: { type: 'cp', value: 0 } }]
          });
        };

        const timer = setTimeout(() => {
          if (this.worker) this.worker.postMessage('stop');
          setTimeout(finish, 120);
        }, maxTimeMs);

        this.worker.onmessage = e => {
          const line = String(e.data || '').trim();
          if (line.startsWith('info ') && line.includes(' score ')) {
            const scoreMatch = line.match(/\bscore (cp|mate) (-?\d+)/);
            if (!scoreMatch) return;

            const isBound = line.includes('upperbound') || line.includes('lowerbound');
            const depthMatch = line.match(/\bdepth (\d+)/);
            const infoDepth = depthMatch ? Number(depthMatch[1]) : 0;
            const mpvMatch = line.match(/\bmultipv (\d+)/);
            const mpv = mpvMatch ? Number(mpvMatch[1]) : 1;
            const pvMatch = line.match(/\bpv ([a-h][1-8][a-h][1-8][qrbn]?)/);

            const entry = {
              uci: pvMatch ? pvMatch[1] : null,
              score: { type: scoreMatch[1], value: Number(scoreMatch[2]) }
            };

            if (!fallbackMap.has(mpv) || !isBound) {
              fallbackMap.set(mpv, entry);
            }
            if (!isBound && (pvMatch || (entry.score.type === 'mate' && entry.score.value === 0))) {
              if (!depthMaps.has(infoDepth)) depthMaps.set(infoDepth, new Map());
              const dMap = depthMaps.get(infoDepth);
              dMap.set(mpv, entry);
              if (dMap.has(1) && infoDepth >= bestCompleteDepth) {
                bestCompleteDepth = infoDepth;
                bestCompleteMap = dMap;
              }
            }
          } else if (line.startsWith('bestmove')) {
            finish();
          }
        };

        this.worker.postMessage(`position fen ${fen}`);
        this.worker.postMessage(`go depth ${depth}`);
      });
    }

    stop() {
      if (this.worker && this.ready) {
        try { this.worker.postMessage('stop'); } catch {}
      }
    }

    terminate() {
      if (this.worker) {
        try { this.worker.terminate(); } catch {}
      }
      this.worker = null;
      this.ready = false;
      this.engineName = 'Built-in Engine';
    }
  }

  // Keep a single warm Stockfish 19 instance across reviews so re-analyzing is instant!
  const sharedClient = new StockfishClient();

  /* -------------------- Move Classification & Accuracy Calculator -------------------- */
  function materialScoreForColor(board, color) {
    let sum = 0;
    for (const p of board) {
      if (p && p[0] === color && p[1] !== 'k') sum += E.PIECE_VALUES[p[1]];
    }
    return sum;
  }

  function isPieceSacrifice(plyObj, boardBefore) {
    const moving = plyObj.move.piece;
    const type = moving[1];
    if (type === 'p' || type === 'k') return false;
    const color = moving[0];
    const opp = E.opposite(color);
    const val = E.PIECE_VALUES[type];
    const capVal = plyObj.move.capture ? E.PIECE_VALUES[plyObj.move.capture[1]] : 0;

    if (E.isSquareAttacked(plyObj.boardAfter, opp, plyObj.move.to) && val > capVal) {
      const defended = E.isSquareAttacked(plyObj.boardAfter, color, plyObj.move.to);
      if (!defended || val >= 3) {
        const matBefore = materialScoreForColor(boardBefore, color) - materialScoreForColor(boardBefore, opp);
        const matAfter = materialScoreForColor(plyObj.boardAfter, color) - materialScoreForColor(plyObj.boardAfter, opp);
        if (matAfter <= matBefore + 1) return true;
      }
    }
    return false;
  }

  function classifyMove({
    plyObj,
    boardBefore,
    evalBefore,
    evalAfter,
    bookName,
    bestMoveSAN
  }) {
    const color = plyObj.color;
    const opp = E.opposite(color);
    const bestLine = evalBefore.lines[0];
    const secondLine = evalBefore.lines[1] || null;
    const afterLine = evalAfter.lines[0];

    const bestUCI = bestLine ? bestLine.uci : null;
    const bestCpWhite = bestLine ? scoreToCpWhite(bestLine.score, color) : 0;
    const secondCpWhite = secondLine ? scoreToCpWhite(secondLine.score, color) : null;

    // 0. Terminal Checkmate delivered by this move -> ALWAYS Best or Great Move (NEVER a Blunder!)
    if (evalAfter.terminal === 'checkmate' && evalAfter.winner === color) {
      const cpWhiteMate = color === 'w' ? 10000 : -10000;
      let category = CLASSIFICATIONS.best;
      let coachText = `${plyObj.san} is Checkmate! Best Move!`;

      if (secondCpWhite !== null) {
        const secondWin = color === 'w' ? cpToWinPercent(secondCpWhite) : 100 - cpToWinPercent(secondCpWhite);
        if (100 - secondWin >= 20) {
          category = CLASSIFICATIONS.great;
          coachText = `${plyObj.san}! Great Move — delivering the winning Checkmate!`;
        }
      }

      return {
        category,
        winLoss: 0,
        cpLoss: 0,
        evalCpWhite: cpWhiteMate,
        evalText: '#',
        bestUCI,
        bestSAN: plyObj.san,
        coachText
      };
    }

    // Standard evaluation conversion (evalAfter is from opponent's perspective `opp`)
    const afterCpWhite = afterLine ? scoreToCpWhite(afterLine.score, opp) : 0;
    const winBefore = color === 'w' ? cpToWinPercent(bestCpWhite) : 100 - cpToWinPercent(bestCpWhite);
    const winAfter = color === 'w' ? cpToWinPercent(afterCpWhite) : 100 - cpToWinPercent(afterCpWhite);
    const winLoss = Math.max(0, winBefore - winAfter);

    const cpBeforeMover = color === 'w' ? bestCpWhite : -bestCpWhite;
    const cpAfterMover = color === 'w' ? afterCpWhite : -afterCpWhite;
    const cpLoss = Math.max(0, cpBeforeMover - cpAfterMover);

    const isTopMove = Boolean(bestUCI && plyObj.uci === bestUCI);
    const evalText = evalAfter.terminal === 'stalemate'
      ? '0.0'
      : formatEvalText(afterLine ? afterLine.score : { type: 'cp', value: 0 }, opp);

    // 1. Stalemate caused by mover when winning -> Blunder
    if (evalAfter.terminal === 'stalemate') {
      if (cpBeforeMover >= 220) {
        return {
          category: CLASSIFICATIONS.blunder,
          winLoss: Math.max(25, winLoss),
          cpLoss,
          evalCpWhite: 0,
          evalText: '0.0',
          bestUCI,
          bestSAN: bestMoveSAN,
          coachText: `${plyObj.san}?? is a Blunder — it allows Stalemate!${bestMoveSAN ? ` Best was ${bestMoveSAN}.` : ''}`
        };
      }
      return {
        category: CLASSIFICATIONS.best,
        winLoss: 0,
        cpLoss: 0,
        evalCpWhite: 0,
        evalText: '0.0',
        bestUCI,
        bestSAN: bestMoveSAN,
        coachText: `${plyObj.san} secures a Stalemate draw.`
      };
    }

    // 2. Book Move (standard opening theory within first 14 plies)
    if (bookName && plyObj.ply <= 14) {
      return {
        category: CLASSIFICATIONS.book,
        winLoss: 0,
        cpLoss: 0,
        evalCpWhite: afterCpWhite,
        evalText,
        bestUCI,
        bestSAN: bestMoveSAN,
        coachText: `${plyObj.san} is a Book Move (${bookName}).`
      };
    }

    // 3. Forced Mate Transitions (handles +M3 -> +M4, missed mate, allowed mate, forced defense cleanly!)
    const hadMateForMover = bestLine && isForcedMateFor(bestLine.score, color, color);
    const hasMateForMover = afterLine && isForcedMateFor(afterLine.score, opp, color);
    const wasGettingMated = bestLine && isForcedMateFor(bestLine.score, color, opp);
    const nowGettingMated = afterLine && isForcedMateFor(afterLine.score, opp, opp);

    // 4. Brilliant Move (!!): Tactical sacrifice that keeps top engine strength in a non-trivial position
    const sacrifice = isPieceSacrifice(plyObj, boardBefore);
    if (
      sacrifice &&
      !nowGettingMated &&
      (isTopMove || winLoss <= 2.2) &&
      cpAfterMover >= -40 &&
      cpBeforeMover < 650
    ) {
      return {
        category: CLASSIFICATIONS.brilliant,
        winLoss: Math.min(winLoss, 1),
        cpLoss,
        evalCpWhite: afterCpWhite,
        evalText,
        bestUCI,
        bestSAN: bestMoveSAN,
        coachText: `${plyObj.san}!! is a Brilliant Move — a bold tactical sacrifice!`
      };
    }

    // 5. Great Move (!): Only winning or saving move when 2nd best alternative is dramatically worse
    if ((isTopMove || winLoss <= 1.5) && secondCpWhite !== null && !nowGettingMated) {
      const secondWin = color === 'w' ? cpToWinPercent(secondCpWhite) : 100 - cpToWinPercent(secondCpWhite);
      const onlyMoveGap = winBefore - secondWin;
      if (onlyMoveGap >= 16 && cpAfterMover >= -150) {
        return {
          category: CLASSIFICATIONS.great,
          winLoss: Math.min(winLoss, 1),
          cpLoss,
          evalCpWhite: afterCpWhite,
          evalText,
          bestUCI,
          bestSAN: bestMoveSAN,
          coachText: `${plyObj.san}! is a Great Move — the only strong move in this critical position.`
        };
      }
    }

    // 6. Chess.com Expected-Points (Win-Probability Loss) Partition
    let category;
    if (isTopMove) {
      category = CLASSIFICATIONS.best;
    } else if (hadMateForMover && hasMateForMover) {
      // Still a forced checkmate, just slightly slower than the fastest mate
      category = CLASSIFICATIONS.excellent;
    } else if (winLoss <= 1.2 && !nowGettingMated) {
      category = CLASSIFICATIONS.best;
    } else if (hasMateForMover) {
      category = CLASSIFICATIONS.excellent;
    } else if (wasGettingMated && nowGettingMated) {
      // Already facing an unstoppable forced mate — not a blunder to play forced defense
      category = CLASSIFICATIONS.good;
    } else if (!wasGettingMated && nowGettingMated) {
      // Allowed forced checkmate!
      category = CLASSIFICATIONS.blunder;
    } else if (hadMateForMover && cpAfterMover < 220) {
      // Missed forced mate AND lost winning advantage
      category = CLASSIFICATIONS.blunder;
    } else if (hadMateForMover && cpAfterMover < 550) {
      // Missed forced mate into a smaller advantage
      category = CLASSIFICATIONS.mistake;
    } else if (winLoss <= 3.5) {
      category = CLASSIFICATIONS.excellent;
    } else if (winLoss <= 7.0) {
      category = CLASSIFICATIONS.good;
    } else if (winLoss <= 12.5) {
      category = CLASSIFICATIONS.inaccuracy;
    } else if (winLoss <= 21.0) {
      category = CLASSIFICATIONS.mistake;
    } else {
      category = CLASSIFICATIONS.blunder;
    }

    const article = ['Inaccuracy', 'Excellent'].includes(category.label) ? 'an' : 'a';
    let coachText = `${plyObj.san} is ${article} ${category.label}.`;
    if (category.key === 'best') {
      coachText = `${plyObj.san} is the Best Move!`;
    } else if (['inaccuracy', 'mistake', 'blunder'].includes(category.key) && bestMoveSAN && bestMoveSAN !== plyObj.san) {
      const beforeEvalStr = formatEvalText(bestLine ? bestLine.score : { type: 'cp', value: 0 }, color);
      coachText += ` Best was ${bestMoveSAN} (${beforeEvalStr}).`;
    }

    return {
      category,
      winLoss,
      cpLoss,
      evalCpWhite: afterCpWhite,
      evalText,
      bestUCI,
      bestSAN: bestMoveSAN,
      coachText
    };
  }

  function moveAccuracy(winLoss) {
    const raw = 103.1668 * Math.exp(-0.04354 * winLoss) - 3.1669;
    return Math.max(0, Math.min(100, raw));
  }

  async function analyzeGame(pgnText, { onProgress, depth = 15, signal } = {}) {
    const parsed = E.parsePGN(pgnText);
    if (parsed.error) return { error: parsed.error };

    if (onProgress) {
      onProgress({
        stage: 'init',
        done: 0,
        total: parsed.plies.length,
        engineName: sharedClient.ready ? sharedClient.engineName : 'Loading Stockfish 19 NNUE…'
      });
    }

    await sharedClient.init(statusText => {
      if (onProgress) onProgress({ stage: 'init', done: 0, total: parsed.plies.length, engineName: statusText });
    });
    const engineName = `${sharedClient.engineName} (d${depth})`;

    const fens = [parsed.startFEN, ...parsed.plies.map(p => p.fenAfter)];
    const evals = [];

    for (let i = 0; i < fens.length; i += 1) {
      if (signal && signal.aborted) {
        sharedClient.stop();
        return { aborted: true };
      }
      if (onProgress) {
        onProgress({
          stage: 'analyzing',
          done: i,
          total: fens.length - 1,
          engineName
        });
      }
      const ev = await sharedClient.evaluateFEN(fens[i], depth);
      evals.push(ev);
    }

    if (signal && signal.aborted) return { aborted: true };

    const uciSoFar = [];
    let detectedOpening = 'Custom / Unclassified Opening';
    let stillInBook = true;

    const counts = {
      w: { brilliant: 0, great: 0, best: 0, excellent: 0, good: 0, book: 0, inaccuracy: 0, mistake: 0, blunder: 0 },
      b: { brilliant: 0, great: 0, best: 0, excellent: 0, good: 0, book: 0, inaccuracy: 0, mistake: 0, blunder: 0 }
    };
    const accSums = { w: [], b: [] };

    const reviewedPlies = parsed.plies.map((plyObj, idx) => {
      uciSoFar.push(plyObj.uci);
      let bookName = null;
      if (stillInBook) {
        bookName = lookupBook(uciSoFar);
        if (bookName) detectedOpening = bookName;
        else stillInBook = false;
      }

      const boardBefore = idx === 0 ? parsed.startBoard : parsed.plies[idx - 1].boardAfter;
      const stateBefore = stateFromFEN(plyObj.fenBefore);
      const bestUCI = evals[idx].lines[0] ? evals[idx].lines[0].uci : null;
      const bestMoveSAN = bestUCI ? E.uciToSAN(stateBefore, bestUCI) : null;

      const result = classifyMove({
        plyObj,
        boardBefore,
        evalBefore: evals[idx],
        evalAfter: evals[idx + 1],
        bookName,
        bestMoveSAN
      });

      counts[plyObj.color][result.category.key] += 1;
      accSums[plyObj.color].push(moveAccuracy(result.winLoss));

      return {
        ...plyObj,
        ...result
      };
    });

    const avg = arr => (arr.length ? Math.round((arr.reduce((a, b) => a + b, 0) / arr.length) * 10) / 10 : 100);

    return {
      headers: parsed.headers,
      startBoard: parsed.startBoard,
      startEvalCpWhite: evals[0]?.lines[0] ? scoreToCpWhite(evals[0].lines[0].score, 'w') : 20,
      startEvalText: evals[0]?.lines[0] ? formatEvalText(evals[0].lines[0].score, 'w') : '+0.2',
      plies: reviewedPlies,
      opening: parsed.headers.Opening || detectedOpening,
      engineName,
      accuracy: { w: avg(accSums.w), b: avg(accSums.b) },
      counts
    };
  }

  const ReviewEngine = {
    CLASSIFICATIONS,
    analyzeGame,
    classifyMove,
    cpToWinPercent,
    detectTerminalEval,
    lookupBook
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = ReviewEngine;
  }
  global.ReviewEngine = ReviewEngine;
})(typeof window !== 'undefined' ? window : globalThis);
