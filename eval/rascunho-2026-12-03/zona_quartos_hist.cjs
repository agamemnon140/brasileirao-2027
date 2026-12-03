// Rascunho: calibracao das zonas em 2022-2025 separada por quarto do campeonato.
// Captura os registros que eval/hist/calibracao.cjs passa a calibrar(); nada e gravado no repo.
const path = require('path');
const RAIZ = process.argv[2];
const Z = require(path.join(RAIZ, 'eval', 'zonas2026.cjs'));
const orig = Z.calibrar; let todos = [];
Z.calibrar = (recs, B) => { if (recs.length > todos.length) todos = recs; return orig(recs, 50); };
const H = require(path.join(RAIZ, 'eval', 'hist', 'calibracao.cjs'));
H.rodar({ drift: null, preset: null });
const pc = x => (x * 100).toFixed(1), pp = x => (x >= 0 ? '+' : '') + (x * 100).toFixed(1);
const brier = rs => rs.reduce((a, r) => a + (r.p - r.o) ** 2, 0) / rs.length;
console.log(`registros: ${todos.length}`);
for (const q of ['q1', 'q2', 'q3', 'q4']) {
  const rs = todos.filter(r => Z.noBloco(r, q)), c = orig(rs, 2000);
  console.log(`== ${q}: ${rs.length} previsoes | Brier ${brier(rs).toFixed(4)} | ECE ${pc(c.ece)} pp`);
  for (const f of c.faixas) if (f.n) console.log(`  ${f.faixa.padEnd(9)} | n ${String(f.n).padStart(5)} | ${pc(f.previsto).padStart(5)} -> ${pc(f.observado).padStart(5)} | ${pp(f.diferenca)} [${pp(f.ic95[0])}; ${pp(f.ic95[1])}]${f.compativel ? '' : '  <- fora'}`);
}
