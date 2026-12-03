// O replay cronológico dos backtests mora no motor desde que o app passou a usá-lo
// (engine/forca.mjs): a força que vai ao ar é atualizada pela mesma função que foi medida.
// Com uma liga só, partida igual e w = 1, ele É o walk-forward do brasileiro-2026
// (test/replay.test.mjs).
export { replay, forcaSimetrica, normalizadores } from '../../engine/forca.mjs';
