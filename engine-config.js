// Quiet Square engine configuration.
//
// The full Stockfish 19 single-threaded WASM build is used for computer moves.
// The lite build is used for the evaluation bar and for hint requests.
// Each JS worker must sit beside its matching .wasm binary; do not rename one
// side independently. See engine/README.txt.
//
// This file is authoritative: app.js reads both paths from here. Editing it
// is enough to redirect either worker; you do not need to edit app.js.
window.QUIET_ENGINE_CONFIG = {
  workerPath: './engine/stockfish-19-single.js',
  analysisWorkerPath: './engine/stockfish-19-lite-single.js',
};