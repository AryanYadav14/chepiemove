/* Standard Chess Rules Engine — pure, deterministic, FIDE-compliant */
(function (global) {
  const FILES = 'abcdefgh';
  const PIECE_NAMES = { k: 'King', q: 'Queen', r: 'Rook', b: 'Bishop', n: 'Knight', p: 'Pawn' };
  const PIECE_VALUES = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };

  const rowCol = index => [Math.floor(index / 8), index % 8];
  const toIndex = (row, col) => row * 8 + col;
  const onBoard = (row, col) => row >= 0 && row < 8 && col >= 0 && col < 8;
  const opposite = color => (color === 'w' ? 'b' : 'w');
  const squareName = index => {
    const [row, col] = rowCol(index);
    return `${FILES[col]}${8 - row}`;
  };
  const fromSquareName = name => {
    const col = FILES.indexOf(name[0]);
    const row = 8 - Number(name[1]);
    return toIndex(row, col);
  };

  function createStandardBoard() {
    const board = Array(64).fill(null);
    const backRank = ['r', 'n', 'b', 'q', 'k', 'b', 'n', 'r'];
    for (let c = 0; c < 8; c += 1) {
      board[toIndex(0, c)] = 'b' + backRank[c];
      board[toIndex(1, c)] = 'bp';
      board[toIndex(6, c)] = 'wp';
      board[toIndex(7, c)] = 'w' + backRank[c];
    }
    return board;
  }

  function findKing(board, color) {
    return board.indexOf(color + 'k');
  }

  /**
   * Standard chess king-separation rule:
   * Both kings must always have at least 1 square difference in x or y
   * (Chebyshev distance >= 2, i.e., never adjacent on any of the 8 surrounding squares).
   */
  function kingsAreAdjacent(board) {
    const wk = findKing(board, 'w');
    const bk = findKing(board, 'b');
    if (wk === -1 || bk === -1) return false;
    const [wr, wc] = rowCol(wk);
    const [br, bc] = rowCol(bk);
    return Math.abs(wr - br) <= 1 && Math.abs(wc - bc) <= 1;
  }

  function isSquareAttacked(board, attackerColor, square) {
    const [targetRow, targetCol] = rowCol(square);
    for (let index = 0; index < 64; index += 1) {
      const piece = board[index];
      if (!piece || piece[0] !== attackerColor) continue;
      const type = piece[1];
      const [row, col] = rowCol(index);

      if (type === 'p') {
        const dir = attackerColor === 'w' ? -1 : 1;
        if (targetRow === row + dir && Math.abs(targetCol - col) === 1) return true;
        continue;
      }
      if (type === 'n') {
        const dr = Math.abs(targetRow - row);
        const dc = Math.abs(targetCol - col);
        if (dr * dc === 2) return true;
        continue;
      }
      if (type === 'k') {
        if (Math.max(Math.abs(targetRow - row), Math.abs(targetCol - col)) === 1) return true;
        continue;
      }

      const dr = targetRow - row;
      const dc = targetCol - col;
      const isDiag = Math.abs(dr) === Math.abs(dc) && dr !== 0;
      const isLine = (dr === 0) !== (dc === 0);
      if (!((type === 'b' && isDiag) || (type === 'r' && isLine) || (type === 'q' && (isDiag || isLine)))) {
        continue;
      }

      const rStep = Math.sign(dr);
      const cStep = Math.sign(dc);
      let r = row + rStep;
      let c = col + cStep;
      let blocked = false;
      while (r !== targetRow || c !== targetCol) {
        if (board[toIndex(r, c)]) {
          blocked = true;
          break;
        }
        r += rStep;
        c += cStep;
      }
      if (!blocked) return true;
    }
    return false;
  }

  function isKingInCheck(board, color) {
    const kingSq = findKing(board, color);
    if (kingSq === -1) return false;
    return isSquareAttacked(board, opposite(color), kingSq);
  }

  function hasLegalEnPassant(state) {
    if (state.enPassant === null) return false;
    const [epR, epC] = rowCol(state.enPassant);
    const pawnRow = state.turn === 'w' ? epR + 1 : epR - 1;
    if (!onBoard(pawnRow, 0)) return false;
    for (const dc of [-1, 1]) {
      const pc = epC + dc;
      if (!onBoard(pawnRow, pc)) continue;
      const idx = toIndex(pawnRow, pc);
      if (state.board[idx] === state.turn + 'p') {
        const legal = getLegalMovesForSquare(state, idx, true);
        if (legal.some(m => m.enPassant && m.to === state.enPassant)) return true;
      }
    }
    return false;
  }

  function positionKey(state) {
    const b = state.board.map(p => p || '.').join('');
    const c =
      (state.castling.wK ? 'K' : '') +
      (state.castling.wQ ? 'Q' : '') +
      (state.castling.bK ? 'k' : '') +
      (state.castling.bQ ? 'q' : '');
    const ep = hasLegalEnPassant(state) ? state.enPassant : '-';
    return `${b}|${state.turn}|${c || '-'}|${ep}`;
  }

  function createGame(options = {}) {
    const board = options.board ? [...options.board] : createStandardBoard();
    const castling = options.castling
      ? { ...options.castling }
      : {
          wK: board[60] === 'wk' && board[63] === 'wr',
          wQ: board[60] === 'wk' && board[56] === 'wr',
          bK: board[4] === 'bk' && board[7] === 'br',
          bQ: board[4] === 'bk' && board[0] === 'br'
        };
    const state = {
      board,
      turn: options.turn || 'w',
      castling,
      enPassant: options.enPassant ?? null,
      halfMoveClock: options.halfMoveClock || 0,
      fullMoveNumber: options.fullMoveNumber || 1,
      history: [],
      positionCounts: {},
      lastMove: null,
      status: 'playing', // 'playing' | 'checkmate' | 'stalemate' | 'draw' | 'timeout' | 'resigned'
      winner: null, // 'w' | 'b' | null
      endReason: null
    };
    const key = positionKey(state);
    state.positionCounts[key] = 1;
    return state;
  }

  function cloneState(state) {
    return {
      board: [...state.board],
      turn: state.turn,
      castling: { ...state.castling },
      enPassant: state.enPassant,
      halfMoveClock: state.halfMoveClock,
      fullMoveNumber: state.fullMoveNumber,
      lastMove: state.lastMove ? { ...state.lastMove } : null,
      status: state.status,
      winner: state.winner,
      endReason: state.endReason
    };
  }

  function generatePseudoMoves(state, index) {
    const piece = state.board[index];
    if (!piece) return [];
    const color = piece[0];
    const type = piece[1];
    const [row, col] = rowCol(index);
    const moves = [];

    const pushMove = (to, extra = {}) => {
      moves.push({ from: index, to, piece, ...extra });
    };

    if (type === 'p') {
      const dir = color === 'w' ? -1 : 1;
      const startRow = color === 'w' ? 6 : 1;
      const promoRow = color === 'w' ? 0 : 7;

      const oneR = row + dir;
      if (onBoard(oneR, col) && !state.board[toIndex(oneR, col)]) {
        if (oneR === promoRow) {
          ['q', 'r', 'b', 'n'].forEach(promo => pushMove(toIndex(oneR, col), { promotion: promo }));
        } else {
          pushMove(toIndex(oneR, col));
          const twoR = row + dir * 2;
          if (row === startRow && !state.board[toIndex(twoR, col)]) {
            pushMove(toIndex(twoR, col), { doublePawnPush: true });
          }
        }
      }

      for (const dc of [-1, 1]) {
        const cr = row + dir;
        const cc = col + dc;
        if (!onBoard(cr, cc)) continue;
        const targetIdx = toIndex(cr, cc);
        const target = state.board[targetIdx];
        if (target && target[0] !== color) {
          if (cr === promoRow) {
            ['q', 'r', 'b', 'n'].forEach(promo => pushMove(targetIdx, { capture: target, promotion: promo }));
          } else {
            pushMove(targetIdx, { capture: target });
          }
        } else if (state.enPassant === targetIdx) {
          const capturedPawnIdx = toIndex(row, cc);
          const capturedPawn = state.board[capturedPawnIdx];
          if (capturedPawn && capturedPawn === opposite(color) + 'p') {
            pushMove(targetIdx, { capture: capturedPawn, enPassant: true, enPassantCapturedSquare: capturedPawnIdx });
          }
        }
      }
      return moves;
    }

    if (type === 'n') {
      for (const [dr, dc] of [[-2, -1], [-2, 1], [-1, -2], [-1, 2], [1, -2], [1, 2], [2, -1], [2, 1]]) {
        const r = row + dr;
        const c = col + dc;
        if (!onBoard(r, c)) continue;
        const idx = toIndex(r, c);
        const target = state.board[idx];
        if (!target) pushMove(idx);
        else if (target[0] !== color) pushMove(idx, { capture: target });
      }
      return moves;
    }

    if (type === 'k') {
      for (const [dr, dc] of [[-1, -1], [-1, 0], [-1, 1], [0, -1], [0, 1], [1, -1], [1, 0], [1, 1]]) {
        const r = row + dr;
        const c = col + dc;
        if (!onBoard(r, c)) continue;
        const idx = toIndex(r, c);
        const target = state.board[idx];
        if (!target) pushMove(idx);
        else if (target[0] !== color) pushMove(idx, { capture: target });
      }

      // Castling rules: king & rook unmoved, path empty, not in check, does not pass through or land in check
      const homeRow = color === 'w' ? 7 : 0;
      const kingHome = toIndex(homeRow, 4);
      if (index === kingHome && !isSquareAttacked(state.board, opposite(color), kingHome)) {
        const canK = color === 'w' ? state.castling.wK : state.castling.bK;
        const canQ = color === 'w' ? state.castling.wQ : state.castling.bQ;

        if (
          canK &&
          state.board[toIndex(homeRow, 7)] === color + 'r' &&
          !state.board[toIndex(homeRow, 5)] &&
          !state.board[toIndex(homeRow, 6)] &&
          !isSquareAttacked(state.board, opposite(color), toIndex(homeRow, 5)) &&
          !isSquareAttacked(state.board, opposite(color), toIndex(homeRow, 6))
        ) {
          pushMove(toIndex(homeRow, 6), {
            castle: 'K',
            rookFrom: toIndex(homeRow, 7),
            rookTo: toIndex(homeRow, 5)
          });
        }

        if (
          canQ &&
          state.board[toIndex(homeRow, 0)] === color + 'r' &&
          !state.board[toIndex(homeRow, 1)] &&
          !state.board[toIndex(homeRow, 2)] &&
          !state.board[toIndex(homeRow, 3)] &&
          !isSquareAttacked(state.board, opposite(color), toIndex(homeRow, 3)) &&
          !isSquareAttacked(state.board, opposite(color), toIndex(homeRow, 2))
        ) {
          pushMove(toIndex(homeRow, 2), {
            castle: 'Q',
            rookFrom: toIndex(homeRow, 0),
            rookTo: toIndex(homeRow, 3)
          });
        }
      }
      return moves;
    }

    const dirs = {
      b: [[-1, -1], [-1, 1], [1, -1], [1, 1]],
      r: [[-1, 0], [1, 0], [0, -1], [0, 1]],
      q: [[-1, -1], [-1, 0], [-1, 1], [0, -1], [0, 1], [1, -1], [1, 0], [1, 1]]
    }[type];

    for (const [dr, dc] of dirs) {
      let r = row + dr;
      let c = col + dc;
      while (onBoard(r, c)) {
        const idx = toIndex(r, c);
        const target = state.board[idx];
        if (!target) {
          pushMove(idx);
        } else {
          if (target[0] !== color) pushMove(idx, { capture: target });
          break;
        }
        r += dr;
        c += dc;
      }
    }
    return moves;
  }

  function applyMoveToBoard(board, move) {
    const next = [...board];
    const movingPiece = move.promotion ? move.piece[0] + move.promotion : move.piece;
    next[move.to] = movingPiece;
    next[move.from] = null;
    if (move.enPassant) {
      next[move.enPassantCapturedSquare] = null;
    }
    if (move.castle) {
      next[move.rookTo] = next[move.rookFrom];
      next[move.rookFrom] = null;
    }
    return next;
  }

  /**
   * Returns all strictly legal moves for the piece at `index`.
   * Enforces:
   * - If in check, only moves that escape check (king move, block, or capture attacker)
   * - Pinned pieces cannot leave own king in check
   * - Kings can never be adjacent (at least 1 square gap on x or y axis)
   * - En passant cannot expose king to check
   */
  function getLegalMovesForSquare(state, index, ignoreTurn = false) {
    const piece = state.board[index];
    if (!piece) return [];
    if (!ignoreTurn && piece[0] !== state.turn) return [];

    const color = piece[0];
    const pseudo = generatePseudoMoves(state, index);
    return pseudo.filter(move => {
      const nextBoard = applyMoveToBoard(state.board, move);
      if (kingsAreAdjacent(nextBoard)) return false;
      if (isKingInCheck(nextBoard, color)) return false;
      return true;
    });
  }

  function getAllLegalMoves(state, color = state.turn) {
    const all = [];
    for (let i = 0; i < 64; i += 1) {
      const p = state.board[i];
      if (p && p[0] === color) {
        all.push(...getLegalMovesForSquare(state, i, true));
      }
    }
    return all;
  }

  function isInsufficientMaterial(board) {
    const pieces = { w: [], b: [] };
    for (let i = 0; i < 64; i += 1) {
      const p = board[i];
      if (!p || p[1] === 'k') continue;
      const [r, c] = rowCol(i);
      pieces[p[0]].push({ type: p[1], squareColor: (r + c) % 2 });
    }
    const w = pieces.w;
    const b = pieces.b;
    // K vs K
    if (w.length === 0 && b.length === 0) return true;
    // K+B vs K or K+N vs K
    if (w.length === 1 && b.length === 0 && (w[0].type === 'b' || w[0].type === 'n')) return true;
    if (b.length === 1 && w.length === 0 && (b[0].type === 'b' || b[0].type === 'n')) return true;
    // K + same-colored bishops vs K + same-colored bishops (covers K+B vs K, K+B vs K+B, and rare same-color promotions)
    const allPieces = [...w, ...b];
    if (allPieces.length > 0 && allPieces.every(p => p.type === 'b')) {
      const firstColor = allPieces[0].squareColor;
      if (allPieces.every(p => p.squareColor === firstColor)) return true;
    }
    return false;
  }

  function hasSufficientMatingMaterial(board, color) {
    const own = [];
    for (let i = 0; i < 64; i += 1) {
      const p = board[i];
      if (p && p[0] === color && p[1] !== 'k') own.push(p[1]);
    }
    if (own.length === 0) return false;
    if (own.length === 1 && (own[0] === 'b' || own[0] === 'n')) return false;
    return true;
  }

  function formatSAN(stateBefore, move, stateAfter) {
    let san = '';
    if (move.castle === 'K') {
      san = 'O-O';
    } else if (move.castle === 'Q') {
      san = 'O-O-O';
    } else {
      const type = move.piece[1];
      const [fromR, fromC] = rowCol(move.from);
      if (type === 'p') {
        if (move.capture) san += FILES[fromC] + 'x';
        san += squareName(move.to);
        if (move.promotion) san += '=' + move.promotion.toUpperCase();
      } else {
        san += type.toUpperCase();
        // Disambiguation
        const sameTypeMoves = getAllLegalMoves(stateBefore, move.piece[0]).filter(
          m => m.piece === move.piece && m.to === move.to && m.from !== move.from
        );
        if (sameTypeMoves.length > 0) {
          const sameFile = sameTypeMoves.some(m => rowCol(m.from)[1] === fromC);
          const sameRank = sameTypeMoves.some(m => rowCol(m.from)[0] === fromR);
          if (!sameFile) san += FILES[fromC];
          else if (!sameRank) san += String(8 - fromR);
          else san += squareName(move.from);
        }
        if (move.capture) san += 'x';
        san += squareName(move.to);
      }
    }

    if (stateAfter.status === 'checkmate') san += '#';
    else if (isKingInCheck(stateAfter.board, stateAfter.turn)) san += '+';
    return san;
  }

  function makeMove(state, from, to, promotion = 'q') {
    if (state.status !== 'playing') return null;
    const legal = getLegalMovesForSquare(state, from);
    const chosen = legal.find(m => m.to === to && (!m.promotion || m.promotion === promotion));
    if (!chosen) return null;

    const snapshot = cloneState(state);
    const color = chosen.piece[0];
    const type = chosen.piece[1];

    state.board = applyMoveToBoard(state.board, chosen);

    // Update castling rights
    if (type === 'k') {
      if (color === 'w') { state.castling.wK = false; state.castling.wQ = false; }
      else { state.castling.bK = false; state.castling.bQ = false; }
    }
    if (from === 63 || to === 63) state.castling.wK = false;
    if (from === 56 || to === 56) state.castling.wQ = false;
    if (from === 7 || to === 7) state.castling.bK = false;
    if (from === 0 || to === 0) state.castling.bQ = false;

    // Update en passant target square
    if (chosen.doublePawnPush) {
      const [fromR, fromC] = rowCol(from);
      const dir = color === 'w' ? -1 : 1;
      state.enPassant = toIndex(fromR + dir, fromC);
    } else {
      state.enPassant = null;
    }

    // Half-move clock & full-move number
    if (type === 'p' || chosen.capture) state.halfMoveClock = 0;
    else state.halfMoveClock += 1;

    if (color === 'b') state.fullMoveNumber += 1;

    state.turn = opposite(color);
    state.lastMove = { ...chosen };

    const key = positionKey(state);
    state.positionCounts[key] = (state.positionCounts[key] || 0) + 1;

    // Evaluate game end conditions
    const nextMoves = getAllLegalMoves(state, state.turn);
    const inCheck = isKingInCheck(state.board, state.turn);

    if (nextMoves.length === 0) {
      if (inCheck) {
        state.status = 'checkmate';
        state.winner = color;
        state.endReason = 'Checkmate';
      } else {
        state.status = 'stalemate';
        state.winner = null;
        state.endReason = 'Stalemate';
      }
    } else if (isInsufficientMaterial(state.board)) {
      state.status = 'draw';
      state.winner = null;
      state.endReason = 'Insufficient material';
    } else if (state.positionCounts[key] >= 3) {
      state.status = 'draw';
      state.winner = null;
      state.endReason = 'Threefold repetition';
    } else if (state.halfMoveClock >= 100) {
      state.status = 'draw';
      state.winner = null;
      state.endReason = '50-move rule';
    }

    const san = formatSAN(snapshot, chosen, state);
    const record = {
      move: { ...chosen },
      san,
      inCheck,
      key,
      snapshot
    };
    state.history.push(record);
    return record;
  }

  function undoMove(state) {
    if (state.history.length === 0) return null;
    const last = state.history.pop();
    if (state.positionCounts[last.key]) {
      state.positionCounts[last.key] -= 1;
      if (state.positionCounts[last.key] <= 0) delete state.positionCounts[last.key];
    }
    const snap = last.snapshot;
    state.board = [...snap.board];
    state.turn = snap.turn;
    state.castling = { ...snap.castling };
    state.enPassant = snap.enPassant;
    state.halfMoveClock = snap.halfMoveClock;
    state.fullMoveNumber = snap.fullMoveNumber;
    state.lastMove = snap.lastMove ? { ...snap.lastMove } : null;
    state.status = snap.status;
    state.winner = snap.winner;
    state.endReason = snap.endReason;
    return last;
  }

  function handleTimeout(state, timedOutColor) {
    if (state.status !== 'playing') return;
    const opponent = opposite(timedOutColor);
    if (!hasSufficientMatingMaterial(state.board, opponent)) {
      state.status = 'draw';
      state.winner = null;
      state.endReason = 'Timeout vs insufficient material';
    } else {
      state.status = 'timeout';
      state.winner = opponent;
      state.endReason = 'Time out';
    }
  }

  function getCapturedAndMaterial(board) {
    const startCounts = { q: 1, r: 2, b: 2, n: 2, p: 8 };
    const current = {
      w: { q: 0, r: 0, b: 0, n: 0, p: 0 },
      b: { q: 0, r: 0, b: 0, n: 0, p: 0 }
    };
    let whiteScore = 0;
    let blackScore = 0;

    for (const piece of board) {
      if (!piece || piece[1] === 'k') continue;
      const [c, t] = piece;
      current[c][t] += 1;
      if (c === 'w') whiteScore += PIECE_VALUES[t];
      else blackScore += PIECE_VALUES[t];
    }

    const capturedByWhite = [];
    const capturedByBlack = [];
    for (const type of ['q', 'r', 'b', 'n', 'p']) {
      const missingBlack = Math.max(0, startCounts[type] - current.b[type]);
      const missingWhite = Math.max(0, startCounts[type] - current.w[type]);
      for (let i = 0; i < missingBlack; i += 1) capturedByWhite.push('b' + type);
      for (let i = 0; i < missingWhite; i += 1) capturedByBlack.push('w' + type);
    }

    return {
      capturedByWhite,
      capturedByBlack,
      whiteAdvantage: Math.max(0, whiteScore - blackScore),
      blackAdvantage: Math.max(0, blackScore - whiteScore)
    };
  }

  function toFEN(state) {
    let fen = '';
    for (let r = 0; r < 8; r += 1) {
      let empty = 0;
      for (let c = 0; c < 8; c += 1) {
        const p = state.board[toIndex(r, c)];
        if (!p) {
          empty += 1;
        } else {
          if (empty > 0) { fen += empty; empty = 0; }
          fen += p[0] === 'w' ? p[1].toUpperCase() : p[1];
        }
      }
      if (empty > 0) fen += empty;
      if (r < 7) fen += '/';
    }
    const castlingStr =
      (state.castling.wK ? 'K' : '') +
      (state.castling.wQ ? 'Q' : '') +
      (state.castling.bK ? 'k' : '') +
      (state.castling.bQ ? 'q' : '') || '-';
    const epStr = state.enPassant !== null ? squareName(state.enPassant) : '-';
    return `${fen} ${state.turn} ${castlingStr} ${epStr} ${state.halfMoveClock} ${state.fullMoveNumber}`;
  }

  function moveToUCI(move) {
    return `${squareName(move.from)}${squareName(move.to)}${move.promotion || ''}`;
  }

  function findMoveByUCI(state, uci) {
    if (!uci || uci.length < 4) return null;
    const from = fromSquareName(uci.slice(0, 2));
    const to = fromSquareName(uci.slice(2, 4));
    const promo = uci.length >= 5 ? uci[4].toLowerCase() : null;
    const legal = getLegalMovesForSquare(state, from);
    return legal.find(m => m.to === to && (!m.promotion || m.promotion === (promo || 'q'))) || null;
  }

  function uciToSAN(state, uci) {
    const move = findMoveByUCI(state, uci);
    if (!move) return uci || '';
    const temp = createGame({
      board: state.board,
      turn: state.turn,
      castling: state.castling,
      enPassant: state.enPassant,
      halfMoveClock: state.halfMoveClock,
      fullMoveNumber: state.fullMoveNumber
    });
    const rec = makeMove(temp, move.from, move.to, move.promotion || 'q');
    return rec ? rec.san : uci;
  }

  function parseSANMove(state, rawToken) {
    const token = rawToken.replace(/[+#!?]+$/g, '').trim();
    if (!token) return null;
    const legal = getAllLegalMoves(state, state.turn);

    if (token === 'O-O' || token === '0-0') {
      return legal.find(m => m.castle === 'K') || null;
    }
    if (token === 'O-O-O' || token === '0-0-0') {
      return legal.find(m => m.castle === 'Q') || null;
    }

    // Match: [Piece][fromFile][fromRank][x]<toSquare>[=Promo]
    const match = token.match(/^([KQRBN])?([a-h])?([1-8])?x?([a-h][1-8])(?:=([QRBN]))?$/);
    if (!match) return null;

    const pieceType = match[1] ? match[1].toLowerCase() : 'p';
    const fromFile = match[2] ? FILES.indexOf(match[2]) : null;
    const fromRank = match[3] ? 8 - Number(match[3]) : null;
    const toSq = fromSquareName(match[4]);
    const promo = match[5] ? match[5].toLowerCase() : null;

    const candidates = legal.filter(m => {
      if (m.piece[1] !== pieceType) return false;
      if (m.to !== toSq) return false;
      if (promo && m.promotion !== promo) return false;
      if (!promo && m.promotion && m.promotion !== 'q') return false;
      const [fr, fc] = rowCol(m.from);
      if (fromFile !== null && fc !== fromFile) return false;
      if (fromRank !== null && fr !== fromRank) return false;
      return true;
    });

    return candidates[0] || null;
  }

  function exportPGN(history, meta = {}) {
    const now = new Date();
    const dateStr = meta.date || `${now.getFullYear()}.${String(now.getMonth() + 1).padStart(2, '0')}.${String(now.getDate()).padStart(2, '0')}`;
    const result = meta.result || '*';
    const headers = [
      `[Event "${meta.event || 'ChepieMove Live Match'}"]`,
      `[Site "${meta.site || 'ChepieMove'}"]`,
      `[Date "${dateStr}"]`,
      `[Round "${meta.round || '-'}"]`,
      `[White "${meta.white || 'White'}"]`,
      `[Black "${meta.black || 'Black'}"]`,
      `[Result "${result}"]`
    ];
    if (meta.timeControl) headers.push(`[TimeControl "${meta.timeControl}"]`);
    if (meta.termination) headers.push(`[Termination "${meta.termination}"]`);

    const parts = [];
    for (let i = 0; i < history.length; i += 2) {
      const num = Math.floor(i / 2) + 1;
      const wSan = history[i].san;
      const bSan = history[i + 1] ? ` ${history[i + 1].san}` : '';
      parts.push(`${num}. ${wSan}${bSan}`);
    }
    const moveText = parts.length ? `${parts.join(' ')} ${result}` : result;
    return `${headers.join('\n')}\n\n${moveText}`;
  }

  function stripPGNParens(text) {
    let out = '';
    let depth = 0;
    for (let i = 0; i < text.length; i += 1) {
      const ch = text[i];
      if (ch === '(') depth += 1;
      else if (ch === ')') depth = Math.max(0, depth - 1);
      else if (depth === 0) out += ch;
    }
    return out;
  }

  function parsePGN(pgnText) {
    if (!pgnText || !pgnText.trim()) {
      return { error: 'Please paste a PGN to analyze.' };
    }
    const headers = {};
    const headerRegex = /^\s*\[([A-Za-z0-9_]+)\s+"([^"]*)"\]\s*$/gm;
    let match;
    while ((match = headerRegex.exec(pgnText)) !== null) {
      headers[match[1]] = match[2];
    }

    // Remove header lines, brace comments, semicolon comments, variations, NAGs
    let body = pgnText
      .replace(/^\s*\[[^\]]*\]\s*$/gm, ' ')
      .replace(/\{[^}]*\}/g, ' ')
      .replace(/;[^\n]*/g, ' ');
    body = stripPGNParens(body);
    body = body
      .replace(/\$\d+/g, ' ')
      .replace(/\b\d+\.+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();

    const tokens = body
      .split(' ')
      .filter(t => t && !['1-0', '0-1', '1/2-1/2', '*'].includes(t));

    if (tokens.length === 0) {
      return { error: 'No chess moves found in this PGN.' };
    }

    const state = createGame();
    const startFEN = toFEN(state);
    const startBoard = [...state.board];
    const plies = [];

    for (let i = 0; i < tokens.length; i += 1) {
      const tok = tokens[i];
      const move = parseSANMove(state, tok);
      if (!move) {
        return { error: `Could not parse move #${Math.floor(i / 2) + 1} ("${tok}"). Check PGN formatting.` };
      }
      const fenBefore = toFEN(state);
      const color = state.turn;
      const moveNum = state.fullMoveNumber;
      const rec = makeMove(state, move.from, move.to, move.promotion || 'q');
      if (!rec) {
        return { error: `Illegal move "${tok}" at move ${moveNum}.` };
      }
      plies.push({
        ply: i + 1,
        moveNum,
        color,
        san: rec.san,
        uci: moveToUCI(rec.move),
        move: rec.move,
        inCheck: rec.inCheck,
        fenBefore,
        fenAfter: toFEN(state),
        boardAfter: [...state.board]
      });
    }

    return {
      headers,
      startFEN,
      startBoard,
      plies,
      finalStatus: state.status,
      finalWinner: state.winner
    };
  }

  const ChessEngine = {
    FILES,
    PIECE_NAMES,
    PIECE_VALUES,
    rowCol,
    toIndex,
    onBoard,
    opposite,
    squareName,
    fromSquareName,
    createStandardBoard,
    createGame,
    findKing,
    kingsAreAdjacent,
    isSquareAttacked,
    isKingInCheck,
    getLegalMovesForSquare,
    getAllLegalMoves,
    makeMove,
    undoMove,
    handleTimeout,
    isInsufficientMaterial,
    hasSufficientMatingMaterial,
    getCapturedAndMaterial,
    toFEN,
    moveToUCI,
    findMoveByUCI,
    uciToSAN,
    parseSANMove,
    exportPGN,
    parsePGN
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = ChessEngine;
  }
  global.ChessEngine = ChessEngine;
})(typeof window !== 'undefined' ? window : globalThis);
