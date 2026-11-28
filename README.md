# chepiemove

A professional, Lichess/Chess.com-inspired standard chess game and interactive practice board — 100% static frontend, zero dependencies, ready for GitHub Pages.

## Features

- **Full Standard Chess Rules (FIDE-compliant)**
  - Strict check resolution (when in check, you must move the King, block the check, or capture the checking piece)
  - Pinned piece enforcement (pieces cannot expose their own King to check)
  - King separation rule (both Kings must always maintain at least 1 square difference in x/y)
  - Kingside & Queenside castling (validates unmoved King/Rook, clear path, not in check, never passing through or landing in check)
  - En passant capture (including horizontal discovered-check legality)
  - Interactive pawn promotion picker (Queen, Rook, Bishop, Knight)
  - Checkmate, Stalemate, Insufficient Material, Threefold Repetition, and 50-Move Rule detection
- **Configurable Chess Clocks for Both Sides**
  - Bullet, Blitz, Rapid, Classical, and Unlimited presets
  - Custom time and increment per side (supports equal or asymmetric White/Black clocks)
  - Low-time pulsing alert, tenths-of-a-second countdown under 20s, pause/resume, and timeout detection
- **Professional Board & Animations**
  - Crisp Staunton SVG pieces, embedded algebraic coordinates, and 4 tournament board themes (Tournament Green, Lichess Wood, Slate Blue, Classic Walnut)
  - Smooth FLIP piece-sliding animations, pointer drag-and-drop + click-to-move, capture burst, and pulsing King-in-check glow
  - Standard Algebraic Notation (SAN) move history, captured pieces + material advantage, board flip, undo, and Web Audio sound effects
- **Practice Lab Mode**
  - Drag pieces from the shelf onto the board to study legal moves, set up positions, and launch straight into a live game

## Run locally

Open `index.html` in any modern browser. No build step or dependency installation is needed.

## Deploy

This is a static site deployed via `.github/workflows/deploy-pages.yml` on GitHub Pages.
