/* ============================================================================
 * ChepieMove Vault — FIDE-Compliant Chess Core (FEN, Legal Moves, SAN, Validation)
 * Zero external dependencies; matches python-chess semantics for vision & SF19.
 * Square indexing: sq = rank * 8 + file (0 = a1 .. 7 = h1, 56 = a8 .. 63 = h8)
 * ============================================================================ */
(function (global) {
  'use strict';

  const FILES = 'abcdefgh';
  const STARTING_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
  const PIECE_NAMES = {
    p: 'Pawn',
    n: 'Knight',
    b: 'Bishop',
    r: 'Rook',
    q: 'Queen',
    k: 'King',
  };

  function makeSq(file, rank) {
    return rank * 8 + file;
  }
  function sqFile(sq) {
    return sq & 7;
  }
  function sqRank(sq) {
    return sq >> 3;
  }
  function sqName(sq) {
    return FILES[sq & 7] + String((sq >> 3) + 1);
  }
  function parseSq(name) {
    if (!name || name.length < 2) return -1;
    const f = FILES.indexOf(name[0].toLowerCase());
    const r = Number(name[1]) - 1;
    if (f < 0 || f > 7 || r < 0 || r > 7) return -1;
    return r * 8 + f;
  }
  function sqDistance(a, b) {
    return Math.max(Math.abs((a & 7) - (b & 7)), Math.abs((a >> 3) - (b >> 3)));
  }

  class ChessCore {
    constructor(fen = STARTING_FEN) {
      this.squares = new Array(64).fill(null); // null or { color: 'w'|'b', type: 'p'|'n'|'b'|'r'|'q'|'k' }
      this.turn = 'w';
      this.castling = { K: false, Q: false, k: false, q: false };
      this.epSquare = -1;
      this.halfmove = 0;
      this.fullmove = 1;
      if (fen !== null) {
        this.loadFen(fen);
      }
    }

    static empty() {
      const b = new ChessCore(null);
      return b;
    }

    clone() {
      const b = new ChessCore(null);
      for (let i = 0; i < 64; i += 1) {
        const p = this.squares[i];
        b.squares[i] = p ? { color: p.color, type: p.type } : null;
      }
      b.turn = this.turn;
      b.castling = { ...this.castling };
      b.epSquare = this.epSquare;
      b.halfmove = this.halfmove;
      b.fullmove = this.fullmove;
      return b;
    }

    loadFen(fen) {
      const parts = String(fen || '').trim().split(/\s+/);
      if (parts.length < 1) throw new Error('Empty FEN');
      const ranks = parts[0].split('/');
      if (ranks.length !== 8) throw new Error('Invalid FEN ranks');

      this.squares.fill(null);
      for (let rIdx = 0; rIdx < 8; rIdx += 1) {
        const rank = 7 - rIdx;
        let file = 0;
        for (const ch of ranks[rIdx]) {
          if (ch >= '1' && ch <= '8') {
            file += Number(ch);
          } else {
            const lower = ch.toLowerCase();
            if (!PIECE_NAMES[lower] || file > 7) throw new Error(`Bad FEN char: ${ch}`);
            this.squares[makeSq(file, rank)] = {
              color: ch === lower ? 'b' : 'w',
              type: lower,
            };
            file += 1;
          }
        }
        if (file !== 8) throw new Error('Invalid FEN rank width');
      }

      this.turn = parts[1] === 'b' ? 'b' : 'w';
      const cStr = parts[2] || '-';
      this.castling = {
        K: cStr.includes('K'),
        Q: cStr.includes('Q'),
        k: cStr.includes('k'),
        q: cStr.includes('q'),
      };
      this.epSquare = parts[3] && parts[3] !== '-' ? parseSq(parts[3]) : -1;
      this.halfmove = parts[4] ? Math.max(0, parseInt(parts[4], 10) || 0) : 0;
      this.fullmove = parts[5] ? Math.max(1, parseInt(parts[5], 10) || 1) : 1;
    }

    pieceAt(sq) {
      return sq >= 0 && sq < 64 ? this.squares[sq] : null;
    }

    setPiece(sq, piece) {
      this.squares[sq] = piece ? { color: piece.color, type: piece.type } : null;
    }

    boardFen() {
      const rows = [];
      for (let rank = 7; rank >= 0; rank -= 1) {
        let s = '';
        let empty = 0;
        for (let file = 0; file < 8; file += 1) {
          const p = this.squares[makeSq(file, rank)];
          if (!p) {
            empty += 1;
          } else {
            if (empty > 0) {
              s += String(empty);
              empty = 0;
            }
            s += p.color === 'w' ? p.type.toUpperCase() : p.type;
          }
        }
        if (empty > 0) s += String(empty);
        rows.push(s);
      }
      return rows.join('/');
    }

    fen() {
      let cStr = '';
      if (this.castling.K) cStr += 'K';
      if (this.castling.Q) cStr += 'Q';
      if (this.castling.k) cStr += 'k';
      if (this.castling.q) cStr += 'q';
      if (!cStr) cStr = '-';
      const ep = this.epSquare >= 0 ? sqName(this.epSquare) : '-';
      return `${this.boardFen()} ${this.turn} ${cStr} ${ep} ${this.halfmove} ${this.fullmove}`;
    }

    kingSq(color) {
      for (let sq = 0; sq < 64; sq += 1) {
        const p = this.squares[sq];
        if (p && p.color === color && p.type === 'k') return sq;
      }
      return -1;
    }

    attackers(attackerColor, targetSq) {
      const tf = sqFile(targetSq);
      const tr = sqRank(targetSq);
      const res = [];

      // Pawns
      const pawnRank = attackerColor === 'w' ? tr - 1 : tr + 1;
      if (pawnRank >= 0 && pawnRank < 8) {
        for (const df of [-1, 1]) {
          const pf = tf + df;
          if (pf >= 0 && pf < 8) {
            const psq = makeSq(pf, pawnRank);
            const p = this.squares[psq];
            if (p && p.color === attackerColor && p.type === 'p') res.push(psq);
          }
        }
      }

      // Knights
      const kJumps = [
        [-2, -1], [-2, 1], [-1, -2], [-1, 2],
        [1, -2], [1, 2], [2, -1], [2, 1],
      ];
      for (const [df, dr] of kJumps) {
        const nf = tf + df;
        const nr = tr + dr;
        if (nf >= 0 && nf < 8 && nr >= 0 && nr < 8) {
          const nsq = makeSq(nf, nr);
          const p = this.squares[nsq];
          if (p && p.color === attackerColor && p.type === 'n') res.push(nsq);
        }
      }

      // King
      for (let df = -1; df <= 1; df += 1) {
        for (let dr = -1; dr <= 1; dr += 1) {
          if (df === 0 && dr === 0) continue;
          const kf = tf + df;
          const kr = tr + dr;
          if (kf >= 0 && kf < 8 && kr >= 0 && kr < 8) {
            const ksq = makeSq(kf, kr);
            const p = this.squares[ksq];
            if (p && p.color === attackerColor && p.type === 'k') res.push(ksq);
          }
        }
      }

      // Diagonals (Bishop / Queen)
      const diagDirs = [[-1, -1], [-1, 1], [1, -1], [1, 1]];
      for (const [df, dr] of diagDirs) {
        let f = tf + df;
        let r = tr + dr;
        while (f >= 0 && f < 8 && r >= 0 && r < 8) {
          const sq = makeSq(f, r);
          const p = this.squares[sq];
          if (p) {
            if (p.color === attackerColor && (p.type === 'b' || p.type === 'q')) res.push(sq);
            break;
          }
          f += df;
          r += dr;
        }
      }

      // Straight lines (Rook / Queen)
      const lineDirs = [[-1, 0], [1, 0], [0, -1], [0, 1]];
      for (const [df, dr] of lineDirs) {
        let f = tf + df;
        let r = tr + dr;
        while (f >= 0 && f < 8 && r >= 0 && r < 8) {
          const sq = makeSq(f, r);
          const p = this.squares[sq];
          if (p) {
            if (p.color === attackerColor && (p.type === 'r' || p.type === 'q')) res.push(sq);
            break;
          }
          f += df;
          r += dr;
        }
      }

      return res;
    }

    isSquareAttacked(attackerColor, targetSq) {
      return this.attackers(attackerColor, targetSq).length > 0;
    }

    isInCheck(color = this.turn) {
      const ksq = this.kingSq(color);
      if (ksq < 0) return false;
      return this.isSquareAttacked(color === 'w' ? 'b' : 'w', ksq);
    }

    isValid() {
      let wk = 0;
      let bk = 0;
      let wkSq = -1;
      let bkSq = -1;
      for (let sq = 0; sq < 64; sq += 1) {
        const p = this.squares[sq];
        if (!p) continue;
        const r = sqRank(sq);
        if (p.type === 'p' && (r === 0 || r === 7)) return false;
        if (p.type === 'k') {
          if (p.color === 'w') {
            wk += 1;
            wkSq = sq;
          } else {
            bk += 1;
            bkSq = sq;
          }
        }
      }
      if (wk !== 1 || bk !== 1) return false;
      if (sqDistance(wkSq, bkSq) < 2) return false;
      // Non-moving side's king cannot be in check!
      const nonMoving = this.turn === 'w' ? 'b' : 'w';
      if (this.isSquareAttacked(this.turn, nonMoving === 'w' ? wkSq : bkSq)) return false;
      return true;
    }

    _pseudoLegalMoves() {
      const moves = [];
      const us = this.turn;
      const them = us === 'w' ? 'b' : 'w';

      for (let sq = 0; sq < 64; sq += 1) {
        const p = this.squares[sq];
        if (!p || p.color !== us) continue;
        const f = sqFile(sq);
        const r = sqRank(sq);

        if (p.type === 'p') {
          const dir = us === 'w' ? 1 : -1;
          const startRank = us === 'w' ? 1 : 6;
          const promoRank = us === 'w' ? 7 : 0;
          const r1 = r + dir;
          if (r1 >= 0 && r1 < 8) {
            const fwd1 = makeSq(f, r1);
            if (!this.squares[fwd1]) {
              if (r1 === promoRank) {
                for (const pr of ['q', 'r', 'b', 'n']) moves.push({ from: sq, to: fwd1, promotion: pr });
              } else {
                moves.push({ from: sq, to: fwd1, promotion: null });
                if (r === startRank) {
                  const fwd2 = makeSq(f, r + 2 * dir);
                  if (!this.squares[fwd2]) {
                    moves.push({ from: sq, to: fwd2, promotion: null });
                  }
                }
              }
            }
            for (const df of [-1, 1]) {
              const cf = f + df;
              if (cf < 0 || cf > 7) continue;
              const capSq = makeSq(cf, r1);
              const target = this.squares[capSq];
              if ((target && target.color === them) || capSq === this.epSquare) {
                if (r1 === promoRank) {
                  for (const pr of ['q', 'r', 'b', 'n']) moves.push({ from: sq, to: capSq, promotion: pr });
                } else {
                  moves.push({ from: sq, to: capSq, promotion: null });
                }
              }
            }
          }
          continue;
        }

        if (p.type === 'n') {
          const jumps = [
            [-2, -1], [-2, 1], [-1, -2], [-1, 2],
            [1, -2], [1, 2], [2, -1], [2, 1],
          ];
          for (const [df, dr] of jumps) {
            const nf = f + df;
            const nr = r + dr;
            if (nf < 0 || nf > 7 || nr < 0 || nr > 7) continue;
            const tsq = makeSq(nf, nr);
            if (!this.squares[tsq] || this.squares[tsq].color === them) {
              moves.push({ from: sq, to: tsq, promotion: null });
            }
          }
          continue;
        }

        if (p.type === 'k') {
          for (let df = -1; df <= 1; df += 1) {
            for (let dr = -1; dr <= 1; dr += 1) {
              if (df === 0 && dr === 0) continue;
              const nf = f + df;
              const nr = r + dr;
              if (nf < 0 || nf > 7 || nr < 0 || nr > 7) continue;
              const tsq = makeSq(nf, nr);
              if (!this.squares[tsq] || this.squares[tsq].color === them) {
                moves.push({ from: sq, to: tsq, promotion: null });
              }
            }
          }
          // Castling
          if (us === 'w' && sq === 4 && !this.isSquareAttacked('b', 4)) {
            if (
              this.castling.K &&
              !this.squares[5] &&
              !this.squares[6] &&
              this.squares[7] &&
              this.squares[7].color === 'w' &&
              this.squares[7].type === 'r' &&
              !this.isSquareAttacked('b', 5) &&
              !this.isSquareAttacked('b', 6)
            ) {
              moves.push({ from: 4, to: 6, promotion: null });
            }
            if (
              this.castling.Q &&
              !this.squares[3] &&
              !this.squares[2] &&
              !this.squares[1] &&
              this.squares[0] &&
              this.squares[0].color === 'w' &&
              this.squares[0].type === 'r' &&
              !this.isSquareAttacked('b', 3) &&
              !this.isSquareAttacked('b', 2)
            ) {
              moves.push({ from: 4, to: 2, promotion: null });
            }
          } else if (us === 'b' && sq === 60 && !this.isSquareAttacked('w', 60)) {
            if (
              this.castling.k &&
              !this.squares[61] &&
              !this.squares[62] &&
              this.squares[63] &&
              this.squares[63].color === 'b' &&
              this.squares[63].type === 'r' &&
              !this.isSquareAttacked('w', 61) &&
              !this.isSquareAttacked('w', 62)
            ) {
              moves.push({ from: 60, to: 62, promotion: null });
            }
            if (
              this.castling.q &&
              !this.squares[59] &&
              !this.squares[58] &&
              !this.squares[57] &&
              this.squares[56] &&
              this.squares[56].color === 'b' &&
              this.squares[56].type === 'r' &&
              !this.isSquareAttacked('w', 59) &&
              !this.isSquareAttacked('w', 58)
            ) {
              moves.push({ from: 60, to: 58, promotion: null });
            }
          }
          continue;
        }

        const dirs = [];
        if (p.type === 'b' || p.type === 'q') dirs.push([-1, -1], [-1, 1], [1, -1], [1, 1]);
        if (p.type === 'r' || p.type === 'q') dirs.push([-1, 0], [1, 0], [0, -1], [0, 1]);
        for (const [df, dr] of dirs) {
          let nf = f + df;
          let nr = r + dr;
          while (nf >= 0 && nf < 8 && nr >= 0 && nr < 8) {
            const tsq = makeSq(nf, nr);
            const target = this.squares[tsq];
            if (!target) {
              moves.push({ from: sq, to: tsq, promotion: null });
            } else {
              if (target.color === them) moves.push({ from: sq, to: tsq, promotion: null });
              break;
            }
            nf += df;
            nr += dr;
          }
        }
      }
      return moves;
    }

    _applyMoveUnchecked(mv) {
      const p = this.squares[mv.from];
      const target = this.squares[mv.to];
      const us = p.color;
      const isCapture = Boolean(target) || (p.type === 'p' && mv.to === this.epSquare);

      // En passant capture
      if (p.type === 'p' && mv.to === this.epSquare) {
        const capSq = makeSq(sqFile(mv.to), sqRank(mv.from));
        this.squares[capSq] = null;
      }

      // Castling rook shift
      if (p.type === 'k' && Math.abs(sqFile(mv.to) - sqFile(mv.from)) === 2) {
        if (mv.to === 6) {
          this.squares[5] = this.squares[7];
          this.squares[7] = null;
        } else if (mv.to === 2) {
          this.squares[3] = this.squares[0];
          this.squares[0] = null;
        } else if (mv.to === 62) {
          this.squares[61] = this.squares[63];
          this.squares[63] = null;
        } else if (mv.to === 58) {
          this.squares[59] = this.squares[56];
          this.squares[56] = null;
        }
      }

      this.squares[mv.to] = mv.promotion
        ? { color: us, type: mv.promotion }
        : { color: us, type: p.type };
      this.squares[mv.from] = null;

      // Update castling rights
      if (mv.from === 4 || mv.to === 4) {
        this.castling.K = false;
        this.castling.Q = false;
      }
      if (mv.from === 60 || mv.to === 60) {
        this.castling.k = false;
        this.castling.q = false;
      }
      if (mv.from === 7 || mv.to === 7) this.castling.K = false;
      if (mv.from === 0 || mv.to === 0) this.castling.Q = false;
      if (mv.from === 63 || mv.to === 63) this.castling.k = false;
      if (mv.from === 56 || mv.to === 56) this.castling.q = false;

      // Update en passant square
      if (p.type === 'p' && Math.abs(sqRank(mv.to) - sqRank(mv.from)) === 2) {
        this.epSquare = makeSq(sqFile(mv.from), (sqRank(mv.from) + sqRank(mv.to)) >> 1);
      } else {
        this.epSquare = -1;
      }

      this.halfmove = p.type === 'p' || isCapture ? 0 : this.halfmove + 1;
      if (us === 'b') this.fullmove += 1;
      this.turn = us === 'w' ? 'b' : 'w';
    }

    legalMoves() {
      const pseudo = this._pseudoLegalMoves();
      const legal = [];
      const us = this.turn;
      const them = us === 'w' ? 'b' : 'w';

      for (const mv of pseudo) {
        const sim = this.clone();
        sim._applyMoveUnchecked(mv);
        const ksq = sim.kingSq(us);
        if (ksq >= 0 && !sim.isSquareAttacked(them, ksq)) {
          legal.push(mv);
        }
      }
      return legal;
    }

    isGameOver() {
      return this.legalMoves().length === 0;
    }

    uciOf(mv) {
      return sqName(mv.from) + sqName(mv.to) + (mv.promotion || '');
    }

    san(mv) {
      const p = this.squares[mv.from];
      if (!p) return this.uciOf(mv);

      let out = '';
      if (p.type === 'k' && Math.abs(sqFile(mv.to) - sqFile(mv.from)) === 2) {
        out = sqFile(mv.to) === 6 ? 'O-O' : 'O-O-O';
      } else {
        const isCapture = Boolean(this.squares[mv.to]) || (p.type === 'p' && mv.to === this.epSquare);
        if (p.type !== 'p') {
          out += p.type.toUpperCase();
          // Disambiguation among legal moves of same piece type to same destination
          const peers = this.legalMoves().filter(
            (m) =>
              m.from !== mv.from &&
              m.to === mv.to &&
              this.squares[m.from] &&
              this.squares[m.from].type === p.type
          );
          if (peers.length > 0) {
            const sameFile = peers.some((m) => sqFile(m.from) === sqFile(mv.from));
            const sameRank = peers.some((m) => sqRank(m.from) === sqRank(mv.from));
            if (!sameFile) out += FILES[sqFile(mv.from)];
            else if (!sameRank) out += String(sqRank(mv.from) + 1);
            else out += sqName(mv.from);
          }
        } else if (isCapture) {
          out += FILES[sqFile(mv.from)];
        }
        if (isCapture) out += 'x';
        out += sqName(mv.to);
        if (mv.promotion) out += '=' + mv.promotion.toUpperCase();
      }

      const sim = this.clone();
      sim._applyMoveUnchecked(mv);
      if (sim.isInCheck(sim.turn)) {
        out += sim.legalMoves().length === 0 ? '#' : '+';
      }
      return out;
    }

    push(mv) {
      const s = this.san(mv);
      this._applyMoveUnchecked(mv);
      return s;
    }

    pushUci(uci) {
      const clean = String(uci || '').trim().toLowerCase();
      if (clean.length < 4) return null;
      const from = parseSq(clean.slice(0, 2));
      const to = parseSq(clean.slice(2, 4));
      const promo = clean.length >= 5 ? clean[4] : null;
      const mv = this.legalMoves().find(
        (m) => m.from === from && m.to === to && (m.promotion || null) === (promo || (m.promotion ? 'q' : null))
      );
      if (!mv) return null;
      return this.push(mv);
    }

    pushSan(sanStr) {
      const clean = String(sanStr || '').trim().replace(/[+#?!]+$/g, '');
      const legal = this.legalMoves();
      for (const mv of legal) {
        const s = this.san(mv).replace(/[+#]+$/g, '');
        if (s === clean) return this.push(mv);
      }
      return null;
    }

    formatMoveReadable(uci) {
      if (!uci || uci.length < 4) return null;
      const from = parseSq(uci.slice(0, 2));
      const to = parseSq(uci.slice(2, 4));
      const promo = uci.length >= 5 ? uci[4].toLowerCase() : null;
      const mv = this.legalMoves().find(
        (m) => m.from === from && m.to === to && (m.promotion || null) === promo
      );
      if (!mv) return null;

      const p = this.squares[from];
      const san = this.san(mv);
      const fromSq = sqName(from);
      const toSq = sqName(to);
      const isCapture = Boolean(this.squares[to]) || (p.type === 'p' && to === this.epSquare);

      let title;
      if (san.startsWith('O-O-O')) {
        title = 'Castles Queenside';
      } else if (san.startsWith('O-O')) {
        title = 'Castles Kingside';
      } else {
        const pname = PIECE_NAMES[p.type] || 'Piece';
        title = isCapture ? `${pname} takes ${toSq}` : `${pname} to ${toSq}`;
        if (promo) title += ` (Promote to ${PIECE_NAMES[promo] || 'Queen'})`;
      }

      if (san.endsWith('#')) title += ' — Checkmate!';
      else if (san.endsWith('+')) title += ' — Check!';

      return {
        san,
        uci,
        from: fromSq,
        to: toSq,
        title,
        detail: `${fromSq} → ${toSq} (${san})`,
      };
    }
  }

  const exportsObj = {
    ChessCore,
    STARTING_FEN,
    FILES,
    PIECE_NAMES,
    makeSq,
    sqFile,
    sqRank,
    sqName,
    parseSq,
    sqDistance,
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = exportsObj;
  }
  global.ChessCoreLib = exportsObj;
})(typeof window !== 'undefined' ? window : globalThis);
