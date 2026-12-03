// LEITURA E TESTE: a intensidade dos ajustes de partida (pergunta do dono em 03/12/2026).
//
//   node eval/intensidade.mjs
//
// Os coeficientes de quem trocou de divisão, da memória e do estado são ajustados para explicar
// a temporada inteira. Como ponto de PARTIDA de um motor que aprende jogo a jogo, o efeito
// ideal pode ser menor. Aqui cada peça entra com 25%, 50%, 75% e 100% do coeficiente.
//
// Duas saídas:
//   1. A grade, peça por peça, contra a base KA. É leitura: são quatro tentativas por peça, e
//      escolher a melhor depois de ver é escolher no escuro com a luz acesa.
//   2. O teste honesto: a intensidade de cada ano de fora é ESCOLHIDA só com os outros anos
//      (o melhor Brier de fora dentro do treino; 0 = não usar a peça) e só então o ano é
//      previsto. Esse é o que vai para a régua R1.
import fs from 'node:fs';
import path from 'node:path';
import { RAIZ } from './lib/dados.mjs';
import { prever } from './copa_do_brasil.mjs';
import { regraR1, linhaR1, ANOS_ESCOLHA, ANO_CONFIRMA, brier } from './lib/metricas.mjs';

const TODOS = [...ANOS_ESCOLHA, ANO_CONFIRMA], GRADE = [0.25, 0.5, 0.75, 1];
const A = { m: ['A'], t: ['subiu|A'] }, V = (m, t, uf) => ({ memoria: [...A.m, ...m], troca: [...A.t, ...t], ...(uf ? { uf: true } : {}) });
const KA = V([], []), rodar = (v, opt) => Object.fromEntries(TODOS.map(a => [a, prever(a, v, opt)]));
const base = rodar(KA), K0 = rodar({});
const serie = s => x => x.jogo.comp === s, soma = r => r.reduce((t, x) => t + brier(x, x.gc, x.gf), 0);
const PECAS = {
  'rebaixado e promovido na B': { v: V([], ['caiu|B', 'subiu|B']), g: ['troca|B'], corte: serie('B') },
  'rebaixado e promovido na C': { v: V([], ['caiu|C', 'subiu|C']), g: ['troca|C'], corte: serie('C') },
  'rebaixado e estreante na D': { v: V([], ['caiu|D', 'novo|D']), g: ['troca|D'], corte: serie('D') },
  'estado na D': { v: V([], [], true), g: ['uf'], corte: serie('D') },
  'memória na B': { v: V(['B'], []), g: ['memoria|B'], corte: serie('B') },
  'memória na D': { v: V(['D'], []), g: ['memoria|D'], corte: serie('D') },
  'troca em B e D': { v: V([], ['caiu|B', 'subiu|B', 'caiu|D', 'novo|D']), g: ['troca|B', 'troca|D'], corte: x => x.jogo.comp === 'B' || x.jogo.comp === 'D' },
  'troca em B e D e estado na D': { v: V([], ['caiu|B', 'subiu|B', 'caiu|D', 'novo|D'], true), g: ['troca|B', 'troca|D', 'uf'], corte: x => x.jogo.comp === 'B' || x.jogo.comp === 'D' },
};
const int = (g, k) => Object.fromEntries(g.map(x => [x, k])), saida = { grade: {}, escolhida: {} };

console.log('=== 1. Grade (leitura): cada peça com parte do coeficiente, contra KA, todos os jogos ===');
for (const [nome, p] of Object.entries(PECAS)) {
  console.log(nome);
  for (const k of GRADE) { const r = rodar(p.v, { intensidade: int(p.g, k) }), t = regraR1(r, base), c = regraR1(r, base, p.corte); (saida.grade[nome] ||= {})[k] = { todos: t, corte: c };
    console.log(linhaR1(`  ${String(k * 100).padStart(3)}%`, t)); console.log(`        só a(s) série(s) da peça: 2022–25 ${c.agregado.media.toFixed(4)} [${c.agregado.lo.toFixed(4)}; ${c.agregado.hi.toFixed(4)}] · anos ${c.melhoram}/4 · 2026 ${c.confirma.media.toFixed(4)} [${c.confirma.lo.toFixed(4)}; ${c.confirma.hi.toFixed(4)}]`); }
}
// a Série A, que já passou: a intensidade está no ponto?
console.log('memória e promovido na A, contra "todos iguais" (K0)');
for (const k of [0.5, 0.75, 1, 1.25, 1.5]) console.log(linhaR1(`  ${String(k * 100).padStart(3)}%`, (saida.grade[`A ${k}`] = regraR1(rodar(KA, { intensidade: int(['memoria|A', 'troca|A'], k) }), K0))));

console.log('\n=== 2. Intensidade escolhida só com os anos de treino (0 = não usar), contra KA ===');
const memo = {};
// Brier do ano t previsto com os anos `tr`, na intensidade k (só os jogos do corte, onde a peça age)
const fora = (nome, p, t, tr, k) => (memo[`${nome}|${t}|${tr.join()}|${k}`] ??= soma(prever(t, k === 0 ? KA : p.v, { treino: tr, intensidade: int(p.g, k) }).filter(p.corte)));
for (const [nome, p] of Object.entries(PECAS)) {
  const escolhas = {}, r = {};
  for (const ano of TODOS) {
    const T = ANOS_ESCOLHA.filter(a => a !== ano); let melhor = Infinity, kk = 0;
    for (const k of [0, ...GRADE]) { const s = T.reduce((x, t) => x + fora(nome, p, t, T.filter(a => a !== t), k), 0); if (s < melhor - 1e-12) { melhor = s; kk = k; } }
    escolhas[ano] = kk; r[ano] = prever(ano, kk === 0 ? KA : p.v, { intensidade: int(p.g, kk) });
  }
  const t = regraR1(r, base), c = regraR1(r, base, p.corte); saida.escolhida[nome] = { escolhas, todos: t, corte: c };
  console.log(linhaR1(`${nome} [intensidade por ano: ${TODOS.map(a => `${a} ${escolhas[a] * 100}%`).join(', ')}]`, t));
  console.log(`        só a(s) série(s) da peça: 2022–25 ${c.agregado.media.toFixed(4)} [${c.agregado.lo.toFixed(4)}; ${c.agregado.hi.toFixed(4)}] · anos ${c.melhoram}/4 · 2026 ${c.confirma.media.toFixed(4)} [${c.confirma.lo.toFixed(4)}; ${c.confirma.hi.toFixed(4)}]`);
}
fs.writeFileSync(path.join(RAIZ, 'eval', 'out', 'intensidade.json'), JSON.stringify(saida, null, 1) + '\n');
