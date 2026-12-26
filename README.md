# Quiet Square Chess Studio

## Start the game
1. Extract the complete folder.
2. Double-click `start-windows.bat`.
3. On first launch, the script downloads the official **Stockfish 19 full single-threaded** browser engine (about 94 MB total). Allow the download to finish. The engine JS and matching WASM file are placed in `engine/`.
4. The launcher starts the local server and opens `http://127.0.0.1:8000/index.html`.

The app uses the full engine for computer moves. A separate, much smaller Stockfish 19 Lite single-threaded worker is retained for the evaluation bar to avoid loading two copies of the roughly 94 MB full engine. Both run locally in your browser; the single-threaded build does not require cross-origin-isolation headers.

## Strength / Elo behavior
- **1320–2200:** uses Stockfish's `UCI_LimitStrength` and `UCI_Elo` options with the selected target, and a longer move budget for stronger settings.
- **400–1200:** Stockfish's built-in Elo limiter does not cover these values, so the app uses the engine's `Skill Level` weakness model and shorter searches. These lower values are approximate play-strength presets, not a guaranteed or officially rated Elo.

## FEN export
Click **Export FEN** to download the currently displayed position as `quiet-square-position.fen` and copy the FEN string to the clipboard when browser permissions allow. If you're reviewing a previous move, the exported FEN matches the reviewed position.

## Engine files
The full engine is downloaded from the official `nmrugg/stockfish.js` release `v19.0.1` at first launch. If the download is interrupted, rerun `start-windows.bat`. The existing `stockfish-19-lite-single.js` and `.wasm` files remain for evaluation.

Stockfish.js engine binaries are GPL-3.0 licensed. See https://github.com/nmrugg/stockfish.js for source and license details.


## Studio v2.1 interface

### Three-zone studio layout
- **Left command sidebar** — replaces the old crowded two-row toolbars. Annotate tools (Move, Arrow, Draw, Mark, Circle, Cross), annotation colors, annotation undo/clear, board display toggles (Eval bar, Coordinates) and game actions (Undo, Flip, Hint, Pause, Offer draw, Resign) are grouped into labelled sections. Collapse it to a slim icon rail with the chevron in the sidebar header; the state is remembered.
- **Center board** — responsive board with player bars, clocks, evaluation bar, board caption and opening name. It resizes automatically to fit the available space with proper padding.
- **Right analysis sidebar** — Play, Moves and Study tabs. On short laptop screens the sidebar scrolls cleanly instead of clipping panels.

### Responsive behavior
- **Laptop / desktop:** full three-column studio up to 1760 px wide with generous outer padding. On screens shorter than 860 px tall, vertical chrome compacts so the board stays large.
- **iPad landscape / compact laptops (720–1100 px wide):** the left sidebar automatically becomes a narrow icon rail; the board and right tabs remain side by side.
- **iPad portrait (720–919 px wide):** the board sits above a full-width tabbed panel, with the icon rail on the left.
- **Phones:** single-column flow — board first, sidebar tools as a card below the board, then the tabbed panels.

### Annotations
- Per-position marks: highlights, arrows, freehand drawings, **circles** and **crosses**.
- Colors: coral, blue, lime, gold plus custom color picker.
- **Undo** removes the last mark on the current position (`Ctrl/Cmd+Z` or the sidebar Undo button); Clear removes marks on the current position; Study → Annotations clears everything.
- Right-click-drag still draws an arrow, and right-clicking a square highlights it.

### Evaluation & study
- **Evaluation graph** in the Moves tab: builds live as you play and fills in for every ply after **Analyze full game**. Click the graph (or Tab to it and press Enter) to jump to that position.
- **Evaluation bar modes:** centipawns or **win probability**. Click the eval bar or switch it in Study → Analysis & sound.
- **Game review** shows accuracy bars for White and Black, blunder counts, and adds move tags (`★ ! ?! ? ??`) to the move list and PGN.
- **Export position as PNG** (Moves → Export & share) draws a share-ready image with the current board, pieces, annotations, last-move highlight, coordinates, player names and clocks, turn/opening caption and Quiet Square branding.

### Accessibility & keyboard
- Board squares are keyboard reachable: one tab stop in the grid, **arrow keys** move square focus, **Enter/Space** selects or moves. Focus is preserved when the board rerenders after a move.
- Keyboard shortcuts: `←/→` navigate moves, `Home/End` jump, `M/A/D/K/C/X` pick Move/Arrow/Draw/Mark/Circle/Cross, `U` undo move, `F` flip, `H` hint, `E` eval bar, `G` coordinates, `P` pause clock, `Ctrl/Cmd+Z` undo last annotation, `?` shortcut help, `Esc` cancels the active tool / closes dialogs.
- Toolbar buttons expose `aria-pressed` / `aria-expanded` state, tabs expose `aria-selected`, and screen-reader announcements continue via the live region.

### Other polish
- Copy FEN copies the currently reviewed position; Copy PGN copies a tagged PGN with move numbers, notes and analysis comments.
- Download PGN / FEN, drag-and-drop import, local saved games, autosave resume, share links and PWA support remain available.
- Move sounds use short, subdued, wood-like taps with adjustable volume.
