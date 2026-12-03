// Rascunho: mesma calibracao do eval, com faixas finas nas caudas. Nada e gravado no repo.
const path = require('path');
const RAIZ = process.argv[2], qual = process.argv[3];
const Z = require(path.join(RAIZ, 'eval', 'zonas2026.cjs'));
const F = [0, 0.005, 0.02, 0.05, 0.1, 0.2, 0.3, 0.4, 0.6, 0.7, 0.8, 0.9, 0.95, 0.98, 0.995, 1.0001];
const R = ['<0,5%', '0,5–2%', '2–5%', '5–10%', '10–20%', '20–30%', '30–40%', '40–60%', '60–70%', '70–80%', '80–90%', '90–95%', '95–98%', '98–99,5%', '>99,5%'];
Z.FAIXAS.length = 0; F.forEach(x => Z.FAIXAS.push(x));
Z.ROTULO.length = 0; R.forEach(x => Z.ROTULO.push(x));
const pc = x => (x * 100).toFixed(1) + '%', pp = x => (x >= 0 ? '+' : '') + (x * 100).toFixed(1);
const imprime = (tit, c) => { console.log('== ' + tit + ` | ${c.n} previsoes, ${c.clubes} clubes, ECE ${(c.ece * 100).toFixed(2)} pp`); for (const f of c.faixas) if (f.n) console.log(`  ${f.faixa.padEnd(9)} | n ${String(f.n).padStart(5)} | casos ${String(f.casos ?? '').padStart(4)} | previsto ${pc(f.previsto).padStart(6)} | aconteceu ${pc(f.observado).padStart(6)} | ${pp(f.diferenca)} [${pp(f.ic95[0])}; ${pp(f.ic95[1])}]${f.compativel ? '' : '  <- fora'}`); };
if (qual === '2026') {
  const { out } = Z.rodar({ drift: null, preset: null });
  imprime('2026, quatro series', out.geral.calibracao);
  for (const s of ['A', 'B', 'C', 'D']) imprime('2026 Serie ' + s, out.series[s].calibracao);
  imprime('2026 segunda metade', out.geral.segundaMetade);
} else {
  const H = require(path.join(RAIZ, 'eval', 'hist', 'calibracao.cjs'));
  const d = qual === 'hist' ? null : Number(qual.replace('hist', ''));
  const out = H.rodar({ drift: d, preset: null });
  imprime(`2022-2025, drift ${out.drift}`, out.geral.calibracao);
  for (const s of ['A', 'B', 'C', 'D']) imprime(`2022-2025 Serie ${s}, drift ${out.drift}`, out.series[s].calibracao);
  imprime(`2022-2025 segunda metade, drift ${out.drift}`, out.geral.segundaMetade);
}
