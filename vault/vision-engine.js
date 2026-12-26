/* ============================================================================
 * ChepieMove Vault — Shift-Invariant Chess Vision & Live Game State Tracker
 * Exact 1:1 port of our verified Python + OpenCV vision engine into pure JS:
 * 1) Strict 8x8 Checkerboard BBox Detector (9-line Sobel projection + parity)
 * 2) 64x64 Per-Square Features + Pure Jet-Black Ratio (<72) White/Black split
 * 3) Auto White vs. Black Orientation Detector
 * 4) +/-8px Shift-Invariant TM_CCOEFF_NORMED Piece Classifier + Legal FEN Solver
 * 5) LiveGameTracker (startpos, 1-ply, 2-ply, 1..4-ply takeback, auto-FEN sync)
 * ============================================================================ */
(function (global) {
  'use strict';

  const ChessLib =
    global.ChessCoreLib || (typeof require !== 'undefined' ? require('./chess-core.js') : null);
  const { ChessCore, STARTING_FEN, makeSq, sqFile, sqRank, sqDistance } = ChessLib;

  const BOARD_PX = 512;
  const TILE_PX = 64;
  const CORE_PAD = 10; // [10..54] => 44x44 inner core
  const TMPL_SIZE = TILE_PX - 2 * CORE_PAD; // 44
  const SEARCH_PAD = 2; // [2..62] => 60x60 search window (+/-8px translation tolerance!)
  const SEARCH_SIZE = TILE_PX - 2 * SEARCH_PAD; // 60

  const PIECE_KEYS = ['wp', 'wn', 'wb', 'wr', 'wq', 'wk', 'bp', 'bn', 'bb', 'br', 'bq', 'bk'];
  const NON_KING_TYPES = ['p', 'n', 'b', 'r', 'q'];
  const ALL_TYPES = ['p', 'n', 'b', 'r', 'q', 'k'];

  function screenRcToSquare(row, col, orientation = 'w') {
    if (orientation === 'w') {
      return makeSq(col, 7 - row);
    }
    return makeSq(7 - col, row);
  }

  function screenIdxToSquare(idx, orientation = 'w') {
    return screenRcToSquare(idx >> 3, idx & 7, orientation);
  }

  function squareToScreenIdx(sq, orientation = 'w') {
    const f = sqFile(sq);
    const r = sqRank(sq);
    if (orientation === 'w') {
      return (7 - r) * 8 + f;
    }
    return r * 8 + (7 - f);
  }

  // Box-area downsampling matching cv2.INTER_AREA (exact grayscale float32)
  function rgbaToResizedGray(rgba, srcW, srcH, dstW, dstH) {
    const gray = new Float32Array(dstW * dstH);
    const scaleX = srcW / dstW;
    const scaleY = srcH / dstH;

    for (let dy = 0; dy < dstH; dy += 1) {
      const sy0 = dy * scaleY;
      const sy1 = (dy + 1) * scaleY;
      const iy0 = Math.floor(sy0);
      const iy1 = Math.min(srcH, Math.ceil(sy1));

      for (let dx = 0; dx < dstW; dx += 1) {
        const sx0 = dx * scaleX;
        const sx1 = (dx + 1) * scaleX;
        const ix0 = Math.floor(sx0);
        const ix1 = Math.min(srcW, Math.ceil(sx1));

        let acc = 0;
        let wSum = 0;
        for (let y = iy0; y < iy1; y += 1) {
          const wy = Math.min(y + 1, sy1) - Math.max(y, sy0);
          const rowOff = y * srcW;
          for (let x = ix0; x < ix1; x += 1) {
            const wx = Math.min(x + 1, sx1) - Math.max(x, sx0);
            const w = wx * wy;
            const p = (rowOff + x) * 4;
            // OpenCV BT.601 luminance: 0.299 R + 0.587 G + 0.114 B
            const luma = 0.299 * rgba[p] + 0.587 * rgba[p + 1] + 0.114 * rgba[p + 2];
            acc += luma * w;
            wSum += w;
          }
        }
        gray[dy * dstW + dx] = wSum > 0 ? acc / wSum : 0;
      }
    }
    return gray;
  }

  function computeSobel(gray, w, h) {
    const gx = new Float32Array(w * h);
    const gy = new Float32Array(w * h);
    const clampX = (x) => (x < 0 ? 0 : x >= w ? w - 1 : x);
    const clampY = (y) => (y < 0 ? 0 : y >= h ? h - 1 : y);

    for (let y = 0; y < h; y += 1) {
      const ym = clampY(y - 1) * w;
      const y0 = y * w;
      const yp = clampY(y + 1) * w;
      for (let x = 0; x < w; x += 1) {
        const xm = clampX(x - 1);
        const xp = clampX(x + 1);
        const tl = gray[ym + xm];
        const tc = gray[ym + x];
        const tr = gray[ym + xp];
        const ml = gray[y0 + xm];
        const mr = gray[y0 + xp];
        const bl = gray[yp + xm];
        const bc = gray[yp + x];
        const br = gray[yp + xp];

        gx[y0 + x] = (-tl + tr - 2 * ml + 2 * mr - bl + br) * 0.25;
        gy[y0 + x] = (-tl - 2 * tc - tr + bl + 2 * bc + br) * 0.25;
      }
    }
    return { gx, gy };
  }

  function medianOf(arr) {
    const copy = arr.slice().sort((a, b) => a - b);
    const m = copy.length >> 1;
    return copy.length % 2 === 1 ? copy[m] : 0.5 * (copy[m - 1] + copy[m]);
  }

  // -------------------------------------------------------------------------
  // 1. Strict 8x8 Checkerboard BBox Detector
  // -------------------------------------------------------------------------
  function scoreCheckerboardStrict(gray, sw, sh, x0, y0, side) {
    if (x0 < 0 || y0 < 0 || x0 + side > sw || y0 + side > sh || side < 64) return null;

    const step = side / 8.0;
    const offsets = [
      [0.14, 0.14],
      [0.86, 0.14],
      [0.14, 0.86],
      [0.86, 0.86],
    ];
    const cellLuma = new Float32Array(64);
    const evenVals = [];
    const oddVals = [];
    const samples = [0, 0, 0, 0];

    for (let r = 0; r < 8; r += 1) {
      for (let c = 0; c < 8; c += 1) {
        for (let k = 0; k < 4; k += 1) {
          const px = Math.min(sw - 1, Math.max(0, Math.round(x0 + (c + offsets[k][0]) * step)));
          const py = Math.min(sh - 1, Math.max(0, Math.round(y0 + (r + offsets[k][1]) * step)));
          samples[k] = gray[py * sw + px];
        }
        samples.sort((a, b) => a - b);
        const val = 0.5 * (samples[1] + samples[2]);
        cellLuma[r * 8 + c] = val;
        if ((r + c) % 2 === 0) evenVals.push(val);
        else oddVals.push(val);
      }
    }

    const evenMed = medianOf(evenVals);
    const oddMed = medianOf(oddVals);
    const contrast = Math.abs(evenMed - oddMed);
    if (contrast < 16.0) return null;

    const tol = Math.max(18.0, contrast * 0.48);
    let totalGood = 0;
    let minRowGood = 8;
    const colGood = new Int32Array(8);

    for (let r = 0; r < 8; r += 1) {
      let rowGood = 0;
      for (let c = 0; c < 8; c += 1) {
        const val = cellLuma[r * 8 + c];
        const expected = (r + c) % 2 === 0 ? evenMed : oddMed;
        const opposite = (r + c) % 2 === 0 ? oddMed : evenMed;
        const dExp = Math.abs(val - expected);
        const dOpp = Math.abs(val - opposite);
        if (dExp < dOpp && dExp <= tol) {
          rowGood += 1;
          colGood[c] += 1;
          totalGood += 1;
        }
      }
      if (rowGood < minRowGood) minRowGood = rowGood;
    }

    let minColGood = 8;
    for (let c = 0; c < 8; c += 1) if (colGood[c] < minColGood) minColGood = colGood[c];
    if (minRowGood < 6 || minColGood < 6 || totalGood < 56) return null;

    let outsideNonBoard = 0;
    for (let k = 0; k < 8; k += 2) {
      const flanks = [
        [-1, k],
        [8, k],
        [k, -1],
        [k, 8],
      ];
      for (const [fr, fc] of flanks) {
        const cx = x0 + (fc + 0.16) * step;
        const cy = y0 + (fr + 0.16) * step;
        if (cx < 0 || cx >= sw || cy < 0 || cy >= sh) {
          outsideNonBoard += 1;
          continue;
        }
        const val = gray[Math.round(cy) * sw + Math.round(cx)];
        const expected = (fr + fc) % 2 === 0 ? evenMed : oddMed;
        if (Math.abs(val - expected) > tol * 0.75) outsideNonBoard += 1;
      }
    }

    let spreadSum = 0;
    for (const v of evenVals) spreadSum += Math.abs(v - evenMed);
    for (const v of oddVals) spreadSum += Math.abs(v - oddMed);
    const spread = spreadSum / 64.0;
    const purity = contrast / (spread + 5.0);

    return {
      totalGood,
      purity,
      score: (totalGood / 64.0) * purity * (1.0 + outsideNonBoard / 32.0),
    };
  }

  function detectBoardBbox(rgba, vw, vh) {
    const scale = Math.min(1.0, 640.0 / vw);
    const sw = Math.max(64, Math.round(vw * scale));
    const sh = Math.max(64, Math.round(vh * scale));

    const gray = rgbaToResizedGray(rgba, vw, vh, sw, sh);
    const { gx, gy } = computeSobel(gray, sw, sh);

    const n = sw * sh;
    for (let i = 0; i < n; i += 1) {
      const ax = Math.abs(gx[i]);
      const ay = Math.abs(gy[i]);
      gx[i] = ax > 10.0 ? Math.min(ax, 80.0) : 0.0;
      gy[i] = ay > 10.0 ? Math.min(ay, 80.0) : 0.0;
    }

    const colEdges = new Float32Array(sw);
    for (let y = 0; y < sh; y += 1) {
      const row = y * sw;
      for (let x = 0; x < sw; x += 1) colEdges[x] += gx[row + x];
    }

    const minSide = Math.floor(Math.min(sw, sh) * 0.28);
    const maxSide = Math.floor(Math.min(sw, sh) * 0.98);
    const candidates = [];
    const localRowEdges = new Float32Array(sh);

    for (let side = minSide; side <= maxSide; side += 4) {
      const step = side / 8.0;
      const numX = Math.floor((sw - side) / 2) + 1;
      if (numX <= 0) continue;

      const xEntries = [];
      for (let xi = 0; xi < numX; xi += 1) {
        const x = xi * 2;
        let sc = 0;
        for (let k = 0; k <= 8; k += 1) {
          const w = k === 0 || k === 8 ? 0.55 : 1.0;
          const lx = Math.max(1, Math.min(sw - 2, Math.round(x + k * step)));
          sc += w * (colEdges[lx] + 0.5 * colEdges[lx - 1] + 0.5 * colEdges[lx + 1]);
          if (k < 8) {
            const mx = Math.max(0, Math.min(sw - 1, Math.round(x + (k + 0.5) * step)));
            sc -= 0.45 * colEdges[mx];
          }
        }
        xEntries.push([x, sc]);
      }
      xEntries.sort((a, b) => b[1] - a[1]);

      const xPeaks = [];
      for (const [cx, csc] of xEntries) {
        if (xPeaks.every(([px]) => Math.abs(cx - px) >= step * 0.5)) {
          xPeaks.push([cx, csc]);
          if (xPeaks.length >= 2) break;
        }
      }

      const numY = Math.floor((sh - side) / 2) + 1;
      if (numY <= 0) continue;

      for (const [bx, bxScore] of xPeaks) {
        const bxEnd = Math.min(sw - 1, bx + side);
        for (let y = 0; y < sh; y += 1) {
          let sum = 0;
          const row = y * sw;
          for (let x = bx + 1; x < bxEnd; x += 1) sum += gy[row + x];
          localRowEdges[y] = sum;
        }

        const yEntries = [];
        for (let yi = 0; yi < numY; yi += 1) {
          const y = yi * 2;
          let sc = 0;
          for (let k = 0; k <= 8; k += 1) {
            const w = k === 0 || k === 8 ? 0.55 : 1.0;
            const ly = Math.max(1, Math.min(sh - 2, Math.round(y + k * step)));
            sc += w * (localRowEdges[ly] + 0.5 * localRowEdges[ly - 1] + 0.5 * localRowEdges[ly + 1]);
            if (k < 8) {
              const my = Math.max(0, Math.min(sh - 1, Math.round(y + (k + 0.5) * step)));
              sc -= 0.45 * localRowEdges[my];
            }
          }
          yEntries.push([y, sc]);
        }
        yEntries.sort((a, b) => b[1] - a[1]);

        const yPeaks = [];
        for (const [cy, csc] of yEntries) {
          if (yPeaks.every(([py]) => Math.abs(cy - py) >= step * 0.45)) {
            yPeaks.push([cy, csc]);
            if (yPeaks.length >= 3) break;
          }
        }

        for (const [by, byScore] of yPeaks) {
          const chk = scoreCheckerboardStrict(gray, sw, sh, bx, by, side);
          if (!chk) continue;
          const edgeDensity = (Math.max(0, bxScore) + Math.max(0, byScore)) / side;
          candidates.push({ x: bx, y: by, side, score: edgeDensity * chk.score });
        }
      }
    }

    if (candidates.length === 0) return null;
    candidates.sort((a, b) => b.score - a.score);
    const best = candidates[0];

    let refinedScore = -1.0;
    let refined = best;
    for (const ds of [-4, -2, 0, 2, 4]) {
      const s = best.side + ds;
      if (s < minSide || s > maxSide) continue;
      const step = s / 8.0;
      for (let dy = -3; dy <= 3; dy += 1) {
        const y = best.y + dy;
        if (y < 0 || y + s > sh) continue;
        for (let dx = -3; dx <= 3; dx += 1) {
          const x = best.x + dx;
          if (x < 0 || x + s > sw) continue;
          const chk = scoreCheckerboardStrict(gray, sw, sh, x, y, s);
          if (!chk) continue;
          let vEdge = 0;
          let hEdge = 0;
          for (let k = 0; k <= 8; k += 1) {
            const lx = Math.min(sw - 1, Math.round(x + k * step));
            const ly = Math.min(sh - 1, Math.round(y + k * step));
            for (let yy = y; yy < y + s; yy += 2) vEdge += gx[yy * sw + lx];
            for (let xx = x; xx < x + s; xx += 2) hEdge += gy[ly * sw + xx];
          }
          const sc = ((vEdge + hEdge) / s) * chk.score;
          if (sc > refinedScore) {
            refinedScore = sc;
            refined = { x, y, side: s, score: sc };
          }
        }
      }
    }

    return {
      x: Math.round(refined.x / scale),
      y: Math.round(refined.y / scale),
      w: Math.round(refined.side / scale),
      h: Math.round(refined.side / scale),
    };
  }

  // -------------------------------------------------------------------------
  // 2. 64x64 Per-Square Feature Extraction & Pure-Black Color Split (<72)
  // -------------------------------------------------------------------------
  function analyzeBoardImage(rgba, srcW, srcH) {
    const gray =
      srcW === BOARD_PX && srcH === BOARD_PX
        ? (() => {
            const g = new Float32Array(BOARD_PX * BOARD_PX);
            for (let i = 0; i < BOARD_PX * BOARD_PX; i += 1) {
              const p = i * 4;
              g[i] = 0.299 * rgba[p] + 0.587 * rgba[p + 1] + 0.114 * rgba[p + 2];
            }
            return g;
          })()
        : rgbaToResizedGray(rgba, srcW, srcH, BOARD_PX, BOARD_PX);

    const { gx, gy } = computeSobel(gray, BOARD_PX, BOARD_PX);
    const gradMag = new Float32Array(BOARD_PX * BOARD_PX);
    for (let i = 0; i < BOARD_PX * BOARD_PX; i += 1) {
      gradMag[i] = Math.hypot(gx[i], gy[i]);
    }

    const squares = new Array(64);
    const coreCount = TMPL_SIZE * TMPL_SIZE; // 1936

    for (let r = 0; r < 8; r += 1) {
      for (let c = 0; c < 8; c += 1) {
        const y0 = r * TILE_PX;
        const x0 = c * TILE_PX;

        const coreGray = new Float32Array(coreCount);
        const coreGrad = new Float32Array(coreCount);
        const searchGrad = new Float32Array(SEARCH_SIZE * SEARCH_SIZE);

        let gradSum = 0;
        let graySum = 0;
        let graySqSum = 0;
        let pureBlackCount = 0;

        let ci = 0;
        for (let dy = CORE_PAD; dy < TILE_PX - CORE_PAD; dy += 1) {
          const rowOff = (y0 + dy) * BOARD_PX + x0;
          for (let dx = CORE_PAD; dx < TILE_PX - CORE_PAD; dx += 1) {
            const gv = gray[rowOff + dx];
            const ev = gradMag[rowOff + dx];
            coreGray[ci] = gv;
            coreGrad[ci] = ev;
            ci += 1;
            graySum += gv;
            graySqSum += gv * gv;
            gradSum += ev;
            if (gv < 72.0) pureBlackCount += 1;
          }
        }

        let si = 0;
        for (let dy = SEARCH_PAD; dy < TILE_PX - SEARCH_PAD; dy += 1) {
          const rowOff = (y0 + dy) * BOARD_PX + x0;
          for (let dx = SEARCH_PAD; dx < TILE_PX - SEARCH_PAD; dx += 1) {
            searchGrad[si] = gradMag[rowOff + dx];
            si += 1;
          }
        }

        const edgeEnergy = gradSum / coreCount;
        const meanGray = graySum / coreCount;
        const lumaStd = Math.sqrt(Math.max(0, graySqSum / coreCount - meanGray * meanGray));
        const occupancy = edgeEnergy * 1.65 + lumaStd * 0.65;

        // Pure jet-black pixel ratio (< 72 luma):
        // White pieces (even White Rook on dark a1!) => 4..12% (<72) -> score 88..96
        // Black pieces (even thin Black Pawn on light h7!) => 24..61% (<72) -> score 39..76
        const pureBlackRatio = pureBlackCount / coreCount;
        const pieceBodyLuma = (1.0 - pureBlackRatio) * 100.0;

        squares[r * 8 + c] = {
          occupancy,
          pieceBodyLuma,
          coreGray,
          coreGrad,
          searchGrad,
        };
      }
    }

    // Unpoisoned bimodal gap calibration for Empty vs Occupied
    const occSorted = squares.map((s) => s.occupancy).sort((a, b) => a - b);
    const emptyFloor = occSorted[24];
    const maxEmptyLo = Math.min(40.0, Math.max(emptyFloor + 14.0, 18.0));

    let bestGap = 0.0;
    let occThreshold = maxEmptyLo;
    for (let i = 28; i < 64; i += 1) {
      const lo = occSorted[i - 1];
      const hi = occSorted[i];
      const gap = hi - lo;
      if (lo <= maxEmptyLo && gap >= 6.0 && gap > bestGap) {
        bestGap = gap;
        occThreshold = 0.5 * (lo + hi);
      }
    }

    // White vs Black split on occupied squares
    // Black pieces (even shifted thin pawns) <= 81, White pieces (even a1 Rook) >= 87
    const occLumas = squares
      .filter((s) => s.occupancy >= occThreshold)
      .map((s) => s.pieceBodyLuma)
      .sort((a, b) => a - b);

    let colorSplit = 83.5;
    if (occLumas.length >= 2) {
      let maxCgap = 0.0;
      let bestCmid = 83.5;
      for (let i = 1; i < occLumas.length; i += 1) {
        const lo = occLumas[i - 1];
        const hi = occLumas[i];
        const g = hi - lo;
        if (lo < 85.5 && hi > 83.5 && g > maxCgap) {
          maxCgap = g;
          bestCmid = 0.5 * (lo + hi);
        }
      }
      if (maxCgap >= 4.0) colorSplit = bestCmid;
    }

    const obsMap = new Array(64);
    for (let i = 0; i < 64; i += 1) {
      const s = squares[i];
      if (s.occupancy < occThreshold) obsMap[i] = '.';
      else obsMap[i] = s.pieceBodyLuma >= colorSplit ? 'W' : 'B';
    }

    return {
      squares,
      obsMap,
      occThreshold,
      colorSplit,
      gray512: gray,
    };
  }

  function boardToObsMap(board, orientation = 'w') {
    const out = new Array(64);
    for (let idx = 0; idx < 64; idx += 1) {
      const sq = screenIdxToSquare(idx, orientation);
      const p = board.pieceAt(sq);
      out[idx] = p ? (p.color === 'w' ? 'W' : 'B') : '.';
    }
    return out;
  }

  function countMapMatches(obsMap, board, orientation = 'w') {
    const exp = boardToObsMap(board, orientation);
    let m = 0;
    for (let i = 0; i < 64; i += 1) if (obsMap[i] === exp[i]) m += 1;
    return m;
  }

  function detectBoardOrientation(obsMap, fallback = 'w') {
    const wRows = [];
    const bRows = [];
    for (let idx = 0; idx < 64; idx += 1) {
      if (obsMap[idx] === 'W') wRows.push(idx >> 3);
      else if (obsMap[idx] === 'B') bRows.push(idx >> 3);
    }
    if (wRows.length === 0 || bRows.length === 0) return { orientation: fallback, confidence: 0.0 };

    let wBottom = 0;
    let bBottom = 0;
    let wSum = 0;
    let bSum = 0;
    for (const r of wRows) {
      wSum += r;
      if (r >= 5) wBottom += 1;
      if (r <= 2) bBottom += 1;
    }
    for (const r of bRows) {
      bSum += r;
      if (r >= 5) bBottom += 1;
      if (r <= 2) wBottom += 1;
    }
    const avgDiff = wSum / wRows.length - bSum / bRows.length;

    if (wBottom >= bBottom + 2 && avgDiff > 0.4) {
      return { orientation: 'w', confidence: Math.min(1.0, Math.abs(avgDiff) / 4.0) };
    }
    if (bBottom >= wBottom + 2 && avgDiff < -0.4) {
      return { orientation: 'b', confidence: Math.min(1.0, Math.abs(avgDiff) / 4.0) };
    }
    if (Math.abs(avgDiff) >= 1.0) {
      return {
        orientation: avgDiff > 0 ? 'w' : 'b',
        confidence: Math.min(1.0, Math.abs(avgDiff) / 4.0),
      };
    }
    return { orientation: fallback, confidence: 0.0 };
  }

  // -------------------------------------------------------------------------
  // 3. Shift-Invariant TM_CCOEFF_NORMED Piece Classifier & Legality FEN Solver
  // -------------------------------------------------------------------------
  function prepareTemplate(raw44) {
    const n = TMPL_SIZE * TMPL_SIZE;
    let sum = 0;
    for (let i = 0; i < n; i += 1) sum += raw44[i];
    const mean = sum / n;
    const centered = new Float32Array(n);
    let normSq = 0;
    for (let i = 0; i < n; i += 1) {
      const v = raw44[i] - mean;
      centered[i] = v;
      normSq += v * v;
    }
    return {
      raw: raw44,
      centered,
      norm: Math.sqrt(normSq) || 1e-6,
    };
  }

  function decodeBase64Int16(b64, scale = 1000.0) {
    let bytes;
    if (typeof Buffer !== 'undefined') {
      const buf = Buffer.from(b64, 'base64');
      bytes = new Uint8Array(buf.buffer, buf.byteOffset, buf.byteLength);
    } else {
      const bin = global.atob(b64);
      bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i += 1) bytes[i] = bin.charCodeAt(i);
    }
    const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    const len = bytes.byteLength >> 1;
    const out = new Float32Array(len);
    for (let i = 0; i < len; i += 1) {
      out[i] = dv.getInt16(i * 2, true) / scale;
    }
    return out;
  }

  // Exact TM_CCOEFF_NORMED at offset (ox, oy) inside 60x60 searchGrad
  function nccAt(search60, tmplObj, ox, oy) {
    const tc = tmplObj.centered;
    const n = TMPL_SIZE * TMPL_SIZE;
    let sumI = 0;
    let sumI2 = 0;
    let dot = 0;
    let ti = 0;

    for (let y = 0; y < TMPL_SIZE; y += 1) {
      const rowOff = (oy + y) * SEARCH_SIZE + ox;
      for (let x = 0; x < TMPL_SIZE; x += 1) {
        const iv = search60[rowOff + x];
        sumI += iv;
        sumI2 += iv * iv;
        dot += iv * tc[ti];
        ti += 1;
      }
    }
    const varI = sumI2 - (sumI * sumI) / n;
    if (varI <= 1e-6) return 0.0;
    return dot / (Math.sqrt(varI) * tmplObj.norm);
  }

  // Fast 2-stage coarse (stride-2) + fine (+/-2 around top-2 peaks) +/-8px search
  function matchTemplateMax(search60, tmplObj) {
    const maxOff = SEARCH_SIZE - TMPL_SIZE; // 16
    let best1 = -2.0;
    let bx1 = 8;
    let by1 = 8;
    let best2 = -2.0;
    let bx2 = 8;
    let by2 = 8;

    for (let oy = 0; oy <= maxOff; oy += 2) {
      for (let ox = 0; ox <= maxOff; ox += 2) {
        const sc = nccAt(search60, tmplObj, ox, oy);
        if (sc > best1) {
          best2 = best1;
          bx2 = bx1;
          by2 = by1;
          best1 = sc;
          bx1 = ox;
          by1 = oy;
        } else if (sc > best2) {
          best2 = sc;
          bx2 = ox;
          by2 = oy;
        }
      }
    }

    let best = best1;
    const peaks = [
      [bx1, by1],
      [bx2, by2],
    ];
    for (const [px, py] of peaks) {
      const yStart = Math.max(0, py - 2);
      const yEnd = Math.min(maxOff, py + 2);
      const xStart = Math.max(0, px - 2);
      const xEnd = Math.min(maxOff, px + 2);
      for (let oy = yStart; oy <= yEnd; oy += 1) {
        for (let ox = xStart; ox <= xEnd; ox += 1) {
          if ((ox & 1) === 0 && (oy & 1) === 0) continue;
          const sc = nccAt(search60, tmplObj, ox, oy);
          if (sc > best) best = sc;
        }
      }
    }
    return best;
  }

  class PieceClassifier {
    constructor() {
      this.templates = {};
    }

    loadFromJson(jsonObj) {
      const scale = jsonObj.scale || 1000.0;
      const map = jsonObj.templates || {};
      this.templates = {};
      for (const key of PIECE_KEYS) {
        if (map[key]) {
          const arr = decodeBase64Int16(map[key], scale);
          if (arr.length === TMPL_SIZE * TMPL_SIZE) {
            this.templates[key] = prepareTemplate(arr);
          }
        }
      }
      return this.hasTemplates();
    }

    hasTemplates() {
      return PIECE_KEYS.every((k) => Boolean(this.templates[k]));
    }

    learnFromBoard(features, board, orientation = 'w') {
      const buckets = {};
      for (let idx = 0; idx < 64; idx += 1) {
        const sq = screenIdxToSquare(idx, orientation);
        const p = board.pieceAt(sq);
        if (!p) continue;
        const key = p.color + p.type;
        if (!buckets[key]) buckets[key] = [];
        buckets[key].push(features.squares[idx].coreGrad);
      }
      const n = TMPL_SIZE * TMPL_SIZE;
      for (const key of Object.keys(buckets)) {
        const patches = buckets[key];
        const meanPatch = new Float32Array(n);
        for (const patch of patches) {
          for (let i = 0; i < n; i += 1) meanPatch[i] += patch[i];
        }
        const inv = 1.0 / patches.length;
        for (let i = 0; i < n; i += 1) meanPatch[i] *= inv;
        this.templates[key] = prepareTemplate(meanPatch);
      }
    }

    scoreSquare(searchGrad60, colorChar) {
      const oppChar = colorChar === 'w' ? 'b' : 'w';
      const scores = {};
      for (const t of ALL_TYPES) {
        const sOwn = matchTemplateMax(searchGrad60, this.templates[colorChar + t]);
        const sOpp = matchTemplateMax(searchGrad60, this.templates[oppChar + t]);
        scores[t] = 0.82 * sOwn + 0.18 * sOpp;
      }
      return scores;
    }

    scanToLegalFen(features, orientation = 'w', preferredTurn = 'w') {
      if (!this.hasTemplates()) return null;

      const obsMap = features.obsMap;
      const squares = features.squares;
      const whiteEntries = [];
      const blackEntries = [];

      for (let idx = 0; idx < 64; idx += 1) {
        const tag = obsMap[idx];
        if (tag === '.') continue;
        const sq = screenIdxToSquare(idx, orientation);
        const rankIdx = sqRank(sq);
        const colorChar = tag === 'W' ? 'w' : 'b';
        const scores = this.scoreSquare(squares[idx].searchGrad, colorChar);

        if (rankIdx === 0 || rankIdx === 7) scores.p = -9.0;

        const rankedNonKing = NON_KING_TYPES.slice().sort((a, b) => scores[b] - scores[a]);
        const kingAdv = scores.k * 1.45 - scores[rankedNonKing[0]] * 0.45;
        const entry = { idx, sq, color: colorChar, scores, rankedNonKing, kingAdv };
        if (colorChar === 'w') whiteEntries.push(entry);
        else blackEntries.push(entry);
      }

      if (whiteEntries.length === 0 || blackEntries.length === 0) return null;

      let bestPair = null;
      let bestPairScore = -999.0;
      for (const we of whiteEntries) {
        for (const be of blackEntries) {
          if (sqDistance(we.sq, be.sq) < 2) continue;
          const sc = we.kingAdv + be.kingAdv;
          if (sc > bestPairScore) {
            bestPairScore = sc;
            bestPair = [we, be];
          }
        }
      }
      if (!bestPair) return null;

      const [wkEntry, bkEntry] = bestPair;
      const allEntries = whiteEntries.concat(blackEntries);
      const assigned = new Map();
      let confSum = 0;

      for (const e of allEntries) {
        if (e === wkEntry || e === bkEntry) {
          assigned.set(e.sq, { color: e.color, type: 'k' });
          confSum += e.scores.k;
        } else {
          const topT = e.rankedNonKing[0];
          assigned.set(e.sq, { color: e.color, type: topT });
          confSum += e.scores[topT];
        }
      }
      const avgConf = confSum / allEntries.length;

      function buildBoard(pieceMap, turnChar) {
        const b = ChessCore.empty();
        for (const [sq, pc] of pieceMap.entries()) b.setPiece(sq, pc);
        b.turn = turnChar;
        const e1 = b.pieceAt(4);
        if (e1 && e1.color === 'w' && e1.type === 'k') {
          const h1 = b.pieceAt(7);
          const a1 = b.pieceAt(0);
          b.castling.K = Boolean(h1 && h1.color === 'w' && h1.type === 'r');
          b.castling.Q = Boolean(a1 && a1.color === 'w' && a1.type === 'r');
        }
        const e8 = b.pieceAt(60);
        if (e8 && e8.color === 'b' && e8.type === 'k') {
          const h8 = b.pieceAt(63);
          const a8 = b.pieceAt(56);
          b.castling.k = Boolean(h8 && h8.color === 'b' && h8.type === 'r');
          b.castling.q = Boolean(a8 && a8.color === 'b' && a8.type === 'r');
        }
        return b;
      }

      const oppTurn = preferredTurn === 'w' ? 'b' : 'w';
      for (const tChar of [preferredTurn, oppTurn]) {
        const b = buildBoard(assigned, tChar);
        if (b.isValid()) {
          return {
            fen: b.fen(),
            turn: tChar,
            confidence: avgConf,
            pieceCount: allEntries.length,
          };
        }
      }

      // Legality repair: if non-moving king is in illegal check, try 2nd-best template on attacker
      const entryBySq = new Map(allEntries.map((e) => [e.sq, e]));
      for (const tChar of [preferredTurn, oppTurn]) {
        const repaired = new Map(assigned);
        const b = buildBoard(repaired, tChar);
        const nonMoving = tChar === 'w' ? 'b' : 'w';
        const ksq = b.kingSq(nonMoving);
        if (ksq >= 0) {
          const atts = b.attackers(tChar, ksq);
          for (const attSq of atts) {
            const attEntry = entryBySq.get(attSq);
            if (!attEntry || attEntry === wkEntry || attEntry === bkEntry) continue;
            for (let i = 1; i < attEntry.rankedNonKing.length; i += 1) {
              repaired.set(attSq, { color: attEntry.color, type: attEntry.rankedNonKing[i] });
              const testB = buildBoard(repaired, tChar);
              if (testB.isValid()) {
                return {
                  fen: testB.fen(),
                  turn: tChar,
                  confidence: avgConf,
                  pieceCount: allEntries.length,
                };
              }
            }
          }
        }
      }
      return null;
    }
  }

  // -------------------------------------------------------------------------
  // 4. Hybrid Live Game State Tracker
  // -------------------------------------------------------------------------
  function verifyMovePost(boardBefore, mv, obsMap, orientation, nextMove = null) {
    const fIdx = squareToScreenIdx(mv.from, orientation);
    const tIdx = squareToScreenIdx(mv.to, orientation);
    const myTag = boardBefore.turn === 'w' ? 'W' : 'B';

    const originOverwritten = nextMove !== null && nextMove.to === mv.from;
    if (!originOverwritten && obsMap[fIdx] === myTag) return false;

    const destOverwritten =
      nextMove !== null && (nextMove.from === mv.to || nextMove.to === mv.to);
    if (!destOverwritten && obsMap[tIdx] !== myTag) return false;

    return true;
  }

  function countPieceChangesByColor(oldBoard, newBoard) {
    let wChanged = 0;
    let bChanged = 0;
    for (let sq = 0; sq < 64; sq += 1) {
      const a = oldBoard.pieceAt(sq);
      const b = newBoard.pieceAt(sq);
      if (!a && !b) continue;
      if (a && b && a.color === b.color && a.type === b.type) continue;
      if ((a && a.color === 'w') || (b && b.color === 'w')) wChanged += 1;
      if ((a && a.color === 'b') || (b && b.color === 'b')) bChanged += 1;
    }
    return [wChanged, bChanged];
  }

  class LiveGameTracker {
    constructor(classifier) {
      this.classifier = classifier;
      this.board = new ChessCore(STARTING_FEN);
      this.historyFens = [this.board.fen()];
      this.moveSans = [];
      this.orientation = 'w';
      this.initialized = false;
      this.uncertainStreak = 0;
    }

    resetToFen(fen, orientation = null) {
      this.board = new ChessCore(fen);
      this.historyFens = [this.board.fen()];
      this.moveSans = [];
      if (orientation === 'w' || orientation === 'b') this.orientation = orientation;
      this.initialized = true;
      this.uncertainStreak = 0;
    }

    resetNewGame(orientation = null) {
      this.resetToFen(STARTING_FEN, orientation);
    }

    pushMove(mv) {
      const san = this.board.push(mv);
      this.historyFens.push(this.board.fen());
      this.moveSans.push(san);
      return san;
    }

    undoPlies(count) {
      const undone = [];
      for (let i = 0; i < count; i += 1) {
        if (this.historyFens.length <= 1) break;
        this.historyFens.pop();
        if (this.moveSans.length > 0) undone.push(this.moveSans.pop());
      }
      this.board = new ChessCore(this.historyFens[this.historyFens.length - 1]);
      return undone.reverse();
    }

    detectStartpos(features) {
      const startB = new ChessCore(STARTING_FEN);
      let bestOri = this.orientation;
      let bestM = 0;
      for (const ori of ['w', 'b']) {
        const m = countMapMatches(features.obsMap, startB, ori);
        if (m > bestM) {
          bestM = m;
          bestOri = ori;
        }
      }
      return { isStart: bestM >= 63, ori: bestOri, matches: bestM };
    }

    syncDirectlyFromImage(rgba, w, h, opts = {}) {
      const {
        playerSide = 'auto',
        inferTurnFromDiff = false,
        forceScan = false,
        forceMyTurn = false,
      } = opts;

      const features = analyzeBoardImage(rgba, w, h);
      const { orientation: autoOri } = detectBoardOrientation(features.obsMap, this.orientation);
      const effectiveSide = playerSide === 'auto' ? autoOri : playerSide;
      this.orientation = effectiveSide;

      const st = this.detectStartpos(features);
      if (st.isStart) {
        this.resetNewGame(st.ori);
        this.classifier.learnFromBoard(features, this.board, st.ori);
        return {
          status: 'synced-startpos',
          fen: this.board.fen(),
          orientation: st.ori,
          turn: this.board.turn,
          autoDetectedSide: true,
          matches: st.matches,
          changed: true,
          shouldAnalyze: this.board.turn === st.ori,
          moves: this.moveSans.slice(),
        };
      }

      const curM = countMapMatches(features.obsMap, this.board, effectiveSide);
      if (this.initialized && !forceScan && !this.board.isGameOver() && curM >= 63) {
        return {
          status: 'already-synced',
          fen: this.board.fen(),
          orientation: effectiveSide,
          turn: this.board.turn,
          autoDetectedSide: playerSide === 'auto',
          matches: curM,
          changed: false,
          shouldAnalyze: forceMyTurn || this.board.turn === effectiveSide,
          moves: this.moveSans.slice(),
        };
      }

      const scanned = this.classifier.scanToLegalFen(features, effectiveSide, effectiveSide);
      if (!scanned) {
        return {
          status: 'scan-failed',
          fen: this.board.fen(),
          orientation: effectiveSide,
          turn: this.board.turn,
          autoDetectedSide: playerSide === 'auto',
          matches: curM,
          changed: false,
          shouldAnalyze: false,
          moves: this.moveSans.slice(),
        };
      }

      let targetFen = scanned.fen;
      let targetTurn = scanned.turn;

      if (inferTurnFromDiff && !forceMyTurn && this.initialized && !this.board.isGameOver()) {
        const newB = new ChessCore(targetFen);
        const [wCh, bCh] = countPieceChangesByColor(this.board, newB);
        const myCh = effectiveSide === 'w' ? wCh : bCh;
        const oppCh = effectiveSide === 'w' ? bCh : wCh;
        if (myCh > 0 && oppCh === 0) {
          const oppTurn = effectiveSide === 'w' ? 'b' : 'w';
          const altB = newB.clone();
          altB.turn = oppTurn;
          if (altB.isValid()) {
            targetFen = altB.fen();
            targetTurn = oppTurn;
          }
        }
      }

      const prevPlacement = this.initialized ? this.board.boardFen() : '';
      this.resetToFen(targetFen, effectiveSide);
      const postM = countMapMatches(features.obsMap, this.board, effectiveSide);
      const boardChanged = this.board.boardFen() !== prevPlacement;

      return {
        status: 'synced-fen-scan',
        fen: this.board.fen(),
        orientation: effectiveSide,
        turn: this.board.turn,
        autoDetectedSide: playerSide === 'auto',
        matches: postM,
        confidence: Math.round(scanned.confidence * 1000) / 1000,
        pieceCount: scanned.pieceCount,
        changed: boardChanged || forceScan,
        shouldAnalyze: targetTurn === effectiveSide,
        moves: this.moveSans.slice(),
      };
    }

    processLiveFrame(rgba, w, h, opts = {}) {
      const { playerSide = 'auto', forceScan = false, forceMyTurn = false } = opts;

      if (
        !this.initialized ||
        forceScan ||
        ((playerSide === 'w' || playerSide === 'b') && playerSide !== this.orientation)
      ) {
        return this.syncDirectlyFromImage(rgba, w, h, {
          playerSide,
          inferTurnFromDiff: false,
          forceScan,
          forceMyTurn,
        });
      }

      const effectiveSide = playerSide === 'auto' ? this.orientation : playerSide;
      const features = analyzeBoardImage(rgba, w, h);
      const obsMap = features.obsMap;
      const curMatch = countMapMatches(obsMap, this.board, this.orientation);

      // Auto-detect New Game reset
      if ((this.historyFens.length > 1 || this.board.isGameOver()) && curMatch <= 61) {
        const st = this.detectStartpos(features);
        if (st.isStart && st.matches >= curMatch + 3) {
          this.resetNewGame(st.ori);
          this.classifier.learnFromBoard(features, this.board, st.ori);
          return {
            status: 'new-game-detected',
            fen: this.board.fen(),
            orientation: st.ori,
            turn: this.board.turn,
            matches: st.matches,
            changed: true,
            shouldAnalyze: this.board.turn === st.ori,
            moves: this.moveSans.slice(),
          };
        }
      }

      if (curMatch >= 63) {
        this.uncertainStreak = 0;
        return {
          status: 'idle',
          fen: this.board.fen(),
          orientation: this.orientation,
          turn: this.board.turn,
          matches: curMatch,
          changed: false,
          shouldAnalyze: false,
          moves: this.moveSans.slice(),
        };
      }

      const candidates = [];

      // A) Undo / Takeback (1..4 plies) + Replace-Last-Move
      if (this.historyFens.length >= 2) {
        const maxUndo = Math.min(4, this.historyFens.length - 1);
        for (let u = 1; u <= maxUndo; u += 1) {
          const histB = new ChessCore(this.historyFens[this.historyFens.length - 1 - u]);
          const um = countMapMatches(obsMap, histB, this.orientation);
          if (um >= 62 && um >= curMatch + 2) {
            candidates.push({ kind: 'undo', undoCount: u, moves: [], matches: um, ply: u });
          }
          if (u <= 2) {
            for (const am of histB.legalMoves()) {
              if (am.promotion && am.promotion !== 'q') continue;
              if (!verifyMovePost(histB, am, obsMap, this.orientation)) continue;
              const sim = histB.clone();
              sim._applyMoveUnchecked(am);
              const amM = countMapMatches(obsMap, sim, this.orientation);
              if (amM >= 62 && amM >= curMatch + 2) {
                candidates.push({ kind: 'undo', undoCount: u, moves: [am], matches: amM, ply: u + 1 });
              }
            }
          }
        }
      }

      // B) 1-ply legal moves
      const legal1 = this.board.legalMoves().filter((m) => !m.promotion || m.promotion === 'q');
      for (const m1 of legal1) {
        if (!verifyMovePost(this.board, m1, obsMap, this.orientation)) continue;
        const sim1 = this.board.clone();
        sim1._applyMoveUnchecked(m1);
        const m1Match = countMapMatches(obsMap, sim1, this.orientation);
        if (m1Match > curMatch) {
          candidates.push({ kind: 'move', undoCount: 0, moves: [m1], matches: m1Match, ply: 1 });
        }
      }

      candidates.sort(
        (a, b) =>
          b.matches - a.matches ||
          (a.kind === 'undo' ? 1 : 0) - (b.kind === 'undo' ? 1 : 0) ||
          a.ply - b.ply
      );

      // C) 2-ply legal move pairs (user move + instant bot reply!)
      if (candidates.length === 0 || candidates[0].matches < 63) {
        const baseMap = boardToObsMap(this.board, this.orientation);
        const plausible1 = legal1.filter(
          (m1) =>
            obsMap[squareToScreenIdx(m1.from, this.orientation)] !==
              baseMap[squareToScreenIdx(m1.from, this.orientation)] ||
            obsMap[squareToScreenIdx(m1.to, this.orientation)] !==
              baseMap[squareToScreenIdx(m1.to, this.orientation)]
        );
        for (const m1 of plausible1) {
          const sim1 = this.board.clone();
          sim1._applyMoveUnchecked(m1);
          for (const m2 of sim1.legalMoves()) {
            if (m2.promotion && m2.promotion !== 'q') continue;
            if (!verifyMovePost(this.board, m1, obsMap, this.orientation, m2)) continue;
            if (!verifyMovePost(sim1, m2, obsMap, this.orientation)) continue;
            const sim2 = sim1.clone();
            sim2._applyMoveUnchecked(m2);
            const m2Match = countMapMatches(obsMap, sim2, this.orientation);
            if (m2Match > curMatch) {
              candidates.push({ kind: 'move', undoCount: 0, moves: [m1, m2], matches: m2Match, ply: 2 });
            }
          }
        }
      }

      // D) Flipped-turn check if freshly scanned mid-game and opponent moved first
      if (this.historyFens.length === 1 && (candidates.length === 0 || candidates[0].matches < 62)) {
        const flipped = this.board.clone();
        flipped.turn = flipped.turn === 'w' ? 'b' : 'w';
        if (flipped.isValid()) {
          for (const om of flipped.legalMoves()) {
            if (om.promotion && om.promotion !== 'q') continue;
            if (!verifyMovePost(flipped, om, obsMap, this.orientation)) continue;
            const simO = flipped.clone();
            simO._applyMoveUnchecked(om);
            const omMatch = countMapMatches(obsMap, simO, this.orientation);
            if (omMatch >= 62 && omMatch >= curMatch + 2) {
              candidates.push({
                kind: 'flipped-move',
                undoCount: 0,
                moves: [om],
                simFen: simO.fen(),
                matches: omMatch,
                ply: 1,
              });
            }
          }
        }
      }

      candidates.sort(
        (a, b) =>
          b.matches - a.matches ||
          (a.kind === 'undo' ? 1 : 0) - (b.kind === 'undo' ? 1 : 0) ||
          a.ply - b.ply
      );

      if (candidates.length > 0) {
        const best = candidates[0];
        const secondM = candidates.length > 1 ? candidates[1].matches : 0;
        if (best.matches >= 62 && best.matches >= curMatch + 2 && best.matches > secondM) {
          this.uncertainStreak = 0;
          let appliedSans = [];
          let undoneSans = [];
          if (best.kind === 'flipped-move') {
            this.resetToFen(best.simFen, this.orientation);
            appliedSans = [this.board.uciOf(best.moves[0])];
          } else {
            if (best.undoCount > 0) undoneSans = this.undoPlies(best.undoCount);
            for (const mv of best.moves) appliedSans.push(this.pushMove(mv));
          }
          return {
            status: best.undoCount > 0 ? 'undo-detected' : 'move-detected',
            fen: this.board.fen(),
            orientation: this.orientation,
            turn: this.board.turn,
            matches: best.matches,
            detectedMoves: appliedSans,
            undoneMoves: undoneSans,
            changed: true,
            shouldAnalyze: this.board.turn === effectiveSide,
            moves: this.moveSans.slice(),
          };
        }
      }

      // E) Automatic FEN Auto-Sync fallback after 2 mismatched polls
      this.uncertainStreak += 1;
      if (this.uncertainStreak >= 2) {
        this.uncertainStreak = 0;
        return this.syncDirectlyFromImage(rgba, w, h, {
          playerSide,
          inferTurnFromDiff: true,
          forceScan: true,
        });
      }

      return {
        status: 'settling-mismatch',
        fen: this.board.fen(),
        orientation: this.orientation,
        turn: this.board.turn,
        matches: curMatch,
        changed: false,
        shouldAnalyze: false,
        moves: this.moveSans.slice(),
      };
    }
  }

  const VisionLib = {
    BOARD_PX,
    TILE_PX,
    screenRcToSquare,
    screenIdxToSquare,
    squareToScreenIdx,
    detectBoardBbox,
    analyzeBoardImage,
    boardToObsMap,
    countMapMatches,
    detectBoardOrientation,
    PieceClassifier,
    LiveGameTracker,
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = VisionLib;
  }
  global.ChepieVision = VisionLib;
})(typeof window !== 'undefined' ? window : globalThis);
