// LEITURA: a partida na Série B, variações pedidas pelo dono em 03/12/2026.
//
//   node eval/serie_b.mjs
//
// Sobre a base KA (memória e promovido só na Série A), o que prevê melhor os jogos da Série B:
//   o rebaixado e o promovido como estão; só o rebaixado; o rebaixado separado pela posição na
//   Série A do ano anterior (17º–18º e 19º–20º); o rebaixado com inclinação no desvio que teve
//   na A; o clube do G12 na B (Vasco, Grêmio e Cruzeiro em 2022, Santos em 2024).
// Cada variação com o coeficiente inteiro e pela metade. São 20 rebaixados e 4 casos de G12 em
// cinco anos: a régua R1 raramente fecha com isso, e as linhas servem para ver o sentido.
import fs from 'node:fs';
import path from 'node:path';
import { carregarBrasil, RAIZ } from './lib/dados.mjs';
import { prever } from './copa_do_brasil.mjs';
import { ajustarSementes, COL } from './lib/sementes.mjs';
import { regraR1, linhaR1, ANOS_ESCOLHA, ANO_CONFIRMA } from './lib/metricas.mjs';

const B = carregarBrasil(), TODOS = [...ANOS_ESCOLHA, ANO_CONFIRMA], rodar = (v, opt) => Object.fromEntries(TODOS.map(a => [a, prever(a, v, opt)]));
const KA = { memoria: ['A'], troca: ['subiu|A'] }, com = (t, extra = {}) => ({ memoria: ['A'], troca: ['subiu|A', ...t], ...extra });
const V = {
  'rebaixado e promovido': com(['caiu|B', 'subiu|B']),
  'só rebaixado': com(['caiu|B']),
  'só promovido': com(['subiu|B']),
  'rebaixado por posição (17º–18º, 19º–20º) e promovido': com(['subiu|B'], { caiuB: 'posicao' }),
  'rebaixado por posição, sem promovido': com([], { caiuB: 'posicao' }),
  'rebaixado com o desvio que teve na A, e promovido': com(['caiu|B', 'subiu|B'], { caiuB: 'desvio' }),
  'G12 na B (sem rebaixado nem promovido)': com([], { g12B: true }),
  'G12, rebaixado e promovido': com(['caiu|B', 'subiu|B'], { g12B: true }),
  'G12 e rebaixado, sem promovido': com(['caiu|B'], { g12B: true }),
  'G12 e rebaixado por posição, sem promovido': com([], { caiuB: 'posicao', g12B: true }),
};
const base = rodar(KA), naB = x => x.jogo.comp === 'B', saida = {};
const curta = (r, f) => { const c = regraR1(r, base, f); return `${c.agregado.media >= 0 ? '+' : '−'}${Math.abs(c.agregado.media).toFixed(4)} [${c.agregado.lo.toFixed(4)}; ${c.agregado.hi.toFixed(4)}] · anos ${c.melhoram}/4 (${ANOS_ESCOLHA.map(a => (c.anos[a] >= 0 ? '+' : '−') + Math.abs(c.anos[a]).toFixed(4)).join(' ')}) · 2026 ${c.confirma.media >= 0 ? '+' : '−'}${Math.abs(c.confirma.media).toFixed(4)} [${c.confirma.lo.toFixed(4)}; ${c.confirma.hi.toFixed(4)}]`; };
console.log('Série B, só os jogos dela, contra KA');
for (const [k, v] of Object.entries(V)) for (const i of [1, 0.5]) {
  const r = rodar(v, { intensidade: { 'troca|B': i, 'g12|B': i } }), t = regraR1(r, base); saida[`${k} ${i * 100}%`] = { serieB: regraR1(r, base, naB), todos: t };
  console.log(`${(k + ' ' + i * 100 + '%').padEnd(60)} ${curta(r, naB)} | todos os jogos: ${t.adota ? 'PASSA' : 'não passa (' + ['a', 'b', 'c', 'd'].filter(x => !t[x]).join(',') + ')'}`);
}
const f = ajustarSementes(TODOS, { memoria: ['A'], troca: ['subiu|A', 'caiu|B', 'subiu|B'], caiuB: 'posicao', g12B: true }), f2 = ajustarSementes(TODOS, com(['caiu|B', 'subiu|B'], { caiuB: 'desvio' })), f3 = ajustarSementes(TODOS, com(['caiu|B', 'subiu|B'])), f4 = ajustarSementes(TODOS, com([], { caiuB: 'posicao' }));
const c = (fit, j) => `${fit.b[j] >= 0 ? '+' : ''}${fit.b[j].toFixed(2)}±${fit.ep[j].toFixed(2)}`;
console.log(`\nCoeficientes (ρ, 2022–2026):`);
console.log(`  rebaixado ${c(f3, COL.troca['caiu|B'])}, promovido ${c(f3, COL.troca['subiu|B'])}`);
console.log(`  por posição: 17º–18º ${c(f4, COL.caiuB['17-18'])}, 19º–20º ${c(f4, COL.caiuB['19-20'])}`);
console.log(`  com G12 no modelo: G12 na B ${c(f, COL.g12B)}, rebaixado 17º–18º ${c(f, COL.caiuB['17-18'])}, 19º–20º ${c(f, COL.caiuB['19-20'])}, promovido ${c(f, COL.troca['subiu|B'])}`);
console.log(`  rebaixado ${c(f2, COL.troca['caiu|B'])} mais ${c(f2, COL.caiuBdev)} por ponto por jogo de desvio na A`);
fs.writeFileSync(path.join(RAIZ, 'eval', 'out', 'serie_b.json'), JSON.stringify(saida, null, 1) + '\n');
