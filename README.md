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


## Latest interface updates
- Annotation colours include a native custom colour picker.
- Light and dark board square colours can be customised in the annotation drawer and reset to defaults.
- Copy FEN copies the currently reviewed position to the clipboard.
- Copy PGN copies a tagged, standard PGN with move numbers and result to the clipboard; no file is downloaded.
- Move sounds use short, subdued, wood-like taps.
