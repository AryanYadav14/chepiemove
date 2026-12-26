/* ============================================================================
 * ChepieMove Vault — Browser-Native Stockfish 19 WASM Web Worker Client
 * Runs vendored stockfish-19-lite-single.js/.wasm directly on GitHub Pages
 * (zero backend server, zero COOP/COEP headers, full MultiPV=3 UCI support).
 * ============================================================================ */
(function (global) {
  'use strict';

  const ChessLib =
    global.ChessCoreLib || (typeof require !== 'undefined' ? require('./chess-core.js') : null);
  const { ChessCore } = ChessLib;

  class Stockfish19BrowserClient {
    constructor(scriptUrl = 'vendor/stockfish-19-lite-single.js') {
      this.scriptUrl = scriptUrl;
      this.worker = null;
      this.ready = false;
      this.engineName = 'Stockfish 19 WASM';
      this.listeners = new Set();
      this.activeJob = null;
      this.jobSeq = 0;
    }

    async init() {
      if (this.ready && this.worker) return this.engineName;
      if (this.worker) {
        try {
          this.worker.terminate();
        } catch (_) {}
        this.worker = null;
      }

      const workerUrl = new URL(this.scriptUrl, global.location.href).href;
      this.worker = new Worker(workerUrl);

      this.worker.onmessage = (ev) => {
        const line = typeof ev.data === 'string' ? ev.data : String(ev.data || '');
        if (!line) return;
        for (const fn of this.listeners) {
          try {
            fn(line);
          } catch (_) {}
        }
      };

      await new Promise((resolve, reject) => {
        const timer = setTimeout(() => {
          this.listeners.delete(onLine);
          reject(new Error('Stockfish 19 WASM initialization timed out'));
        }, 15000);

        const onLine = (line) => {
          if (line.startsWith('id name ')) {
            this.engineName = line.slice(8).trim() || 'Stockfish 19 WASM';
          } else if (line === 'uciok') {
            this.worker.postMessage('setoption name MultiPV value 3');
            this.worker.postMessage('setoption name Hash value 32');
            this.worker.postMessage('isready');
          } else if (line === 'readyok') {
            clearTimeout(timer);
            this.listeners.delete(onLine);
            this.ready = true;
            resolve();
          }
        };
        this.listeners.add(onLine);
        this.worker.postMessage('uci');
      });

      return this.engineName;
    }

    stopCurrent() {
      if (this.activeJob) {
        this.activeJob.cancelled = true;
        try {
          if (this.worker) this.worker.postMessage('stop');
        } catch (_) {}
      }
    }

    async analyze(fen, opts = {}) {
      if (!this.ready || !this.worker) {
        await this.init();
      }
      const depth = Math.max(8, Math.min(22, Number(opts.depth) || 15));
      const movetimeMs = Math.max(250, Math.min(5000, Number(opts.movetimeMs) || 900));
      const multipv = Math.max(1, Math.min(3, Number(opts.multipv) || 3));

      // Validate position first & check for game over
      const board = new ChessCore(fen);
      if (!board.isValid()) {
        throw new Error('Invalid chess position');
      }
      if (board.isGameOver()) {
        return {
          fen,
          bestmove: null,
          ponder: null,
          depth: 0,
          eval: board.isInCheck(board.turn) ? 'Checkmate' : 'Draw',
          pv: [],
          multipv: [],
          elapsedMs: 0,
          readable: null,
          gameOver: true,
        };
      }

      // Cancel any prior search cleanly
      this.stopCurrent();

      const mySeq = ++this.jobSeq;
      const job = { seq: mySeq, cancelled: false };
      this.activeJob = job;

      const t0 = performance.now();
      const linesByPv = new Map();
      let bestDepth = 0;

      const result = await new Promise((resolve, reject) => {
        const timeoutMs = movetimeMs + 4500;
        const timer = setTimeout(() => {
          cleanup();
          try {
            this.worker.postMessage('stop');
          } catch (_) {}
          resolve({ bestmove: null, ponder: null, timedOut: true });
        }, timeoutMs);

        const cleanup = () => {
          clearTimeout(timer);
          this.listeners.delete(onLine);
        };

        const onLine = (line) => {
          if (line.startsWith('info ') && line.includes(' pv ') && line.includes(' score ')) {
            const dMatch = line.match(/\bdepth\s+(\d+)/);
            const pvIdxMatch = line.match(/\bmultipv\s+(\d+)/);
            const scMatch = line.match(/\bscore\s+(cp|mate)\s+(-?\d+)/);
            const pvMatch = line.match(/\bpv\s+(.+)$/);
            if (!scMatch || !pvMatch) return;

            const d = dMatch ? parseInt(dMatch[1], 10) : 0;
            const pvIdx = pvIdxMatch ? parseInt(pvIdxMatch[1], 10) : 1;
            const scType = scMatch[1];
            const scVal = parseInt(scMatch[2], 10);
            const pvMoves = pvMatch[1].trim().split(/\s+/);
            if (d > bestDepth) bestDepth = d;

            // Format eval from White's perspective (matching chess_engine.py)
            const whiteSign = board.turn === 'w' ? 1 : -1;
            const wVal = scVal * whiteSign;
            let evalStr;
            if (scType === 'mate') {
              evalStr = wVal > 0 ? `#${wVal}` : `#-${Math.abs(wVal)}`;
            } else {
              const pawns = wVal / 100;
              evalStr = `${pawns >= 0 ? '+' : ''}${pawns.toFixed(2)}`;
            }

            linesByPv.set(pvIdx, {
              multipv: pvIdx,
              depth: d,
              eval: evalStr,
              pv: pvMoves.slice(0, 6),
              readable: board.formatMoveReadable(pvMoves[0]),
            });
          } else if (line.startsWith('bestmove ')) {
            cleanup();
            const parts = line.trim().split(/\s+/);
            const bm = parts[1] && parts[1] !== '(none)' ? parts[1] : null;
            const ponder = parts[3] && parts[3] !== '(none)' ? parts[3] : null;
            resolve({ bestmove: bm, ponder, timedOut: false });
          }
        };

        this.listeners.add(onLine);
        this.worker.postMessage(`setoption name MultiPV value ${multipv}`);
        this.worker.postMessage(`position fen ${fen}`);
        this.worker.postMessage(`go depth ${depth} movetime ${movetimeMs}`);
      });

      const elapsedMs = Math.round(performance.now() - t0);
      const pvList = Array.from(linesByPv.entries())
        .sort((a, b) => a[0] - b[0])
        .map(([, v]) => v);

      const bestmove = result.bestmove || (pvList[0] && pvList[0].pv[0]) || null;
      const topLine = pvList[0] || null;
      const readable = bestmove ? board.formatMoveReadable(bestmove) : null;

      return {
        fen,
        bestmove,
        ponder: result.ponder || null,
        depth: bestDepth || (topLine ? topLine.depth : depth),
        eval: topLine ? topLine.eval : '+0.00',
        pv: topLine ? topLine.pv : bestmove ? [bestmove] : [],
        multipv: pvList,
        elapsedMs,
        readable,
        cancelled: job.cancelled,
      };
    }

    terminate() {
      if (this.worker) {
        try {
          this.worker.terminate();
        } catch (_) {}
        this.worker = null;
        this.ready = false;
      }
    }
  }

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { Stockfish19BrowserClient };
  }
  global.Stockfish19BrowserClient = Stockfish19BrowserClient;
})(typeof window !== 'undefined' ? window : globalThis);
