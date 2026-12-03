// LEITURA: a força de partida, série por série e peça por peça.
//
//   node eval/partida_por_serie.mjs
//
// Sobre a base KA (memória e ajuste de quem subiu só na Série A), acrescenta uma peça de cada
// vez numa série só e mede o Brier nos jogos daquela série. São cortes para leitura: a régua
// R1 foi fixada para todos os jogos, e aqui cada linha olha uma série. As peças:
//   troca    rebaixado e promovido da série (na D: rebaixado da C e estreante)
//   memória  desvio do clube no ano anterior, para quem ficou na série
//   estado   degrau do estado de origem, ajustado só com os clubes da série (em B e C) ou com
//            Série D e sem série (na D); "estado, um só" usa o mesmo degrau de B a sem série
import path from 'node:path';
import fs from 'node:fs';
import { carregarBrasil, RAIZ } from './lib/dados.mjs';
import { prever } from './copa_do_brasil.mjs';
import { ajustarSementes, COL } from './lib/sementes.mjs';
import { regraR1, linhaR1, ANOS_ESCOLHA, ANO_CONFIRMA } from './lib/metricas.mjs';

const B = carregarBrasil(), TODOS = [...ANOS_ESCOLHA, ANO_CONFIRMA], rodar = v => Object.fromEntries(TODOS.map(a => [a, prever(a, v)]));
const KA = { memoria: ['A'], troca: ['subiu|A'] }, mais = (m, t, uf) => ({ memoria: ['A', ...m], troca: ['subiu|A', ...t], ...(uf ? { uf } : {}) });
const TROCA = { B: ['caiu|B', 'subiu|B'], C: ['caiu|C', 'subiu|C'], D: ['caiu|D', 'novo|D'] }, UF = { B: ['B'], C: ['C'], D: ['D', 'N'] };
const maxRod = {}; for (const g of B.jogos) if (g.liga) maxRod[g.comp + g.ano] = Math.max(maxRod[g.comp + g.ano] || 0, g.rodada);
const q1 = x => x.jogo.liga && x.jogo.rodada <= Math.ceil(maxRod[x.jogo.comp + x.jogo.ano] / 4);
const base = rodar(KA), saida = {};
for (const s of ['B', 'C', 'D']) {
  const daSerie = x => x.jogo.comp === s;
  console.log(`=== Série ${s} (só os jogos dela; base KA) ===`);
  const V = { 'troca': mais([], TROCA[s]), 'memória': mais([s], []), 'troca e memória': mais([s], TROCA[s]), 'estado': mais([], [], UF[s]), 'estado, um só de B a sem série': mais([], [], ['B', 'C', 'D', 'N']), 'troca, memória e estado': mais([s], TROCA[s], UF[s]) };
  for (const [k, v] of Object.entries(V)) { const r = rodar(v), a = regraR1(r, base, daSerie), b = regraR1(r, base, x => daSerie(x) && q1(x)); saida[`${s} ${k}`] = { serie: a, primeiroQuarto: b };
    console.log(linhaR1(k.padEnd(31), a)); console.log(linhaR1('   1º quarto'.padEnd(31), b)); }
}
// A troca de divisão onde ela aparece (A, B e D; na C o coeficiente é zero), em todos os jogos:
// contra a base KA e contra "todos iguais" (K0). E o desenho inteiro que os cortes sugerem.
{ const K0 = rodar({}), T = ['subiu|A', 'caiu|B', 'subiu|B', 'caiu|D', 'novo|D'];
  console.log('=== Todos os jogos ===');
  for (const [k, v] of [['troca em A, B e D', { memoria: ['A'], troca: T }], ['troca em A, B e D; memória em A e D', { memoria: ['A', 'D'], troca: T }], ['idem, mais o degrau do estado na D', { memoria: ['A', 'D'], troca: T, uf: true }]]) {
    const r = rodar(v); saida[`todos ${k}`] = { sobreKA: regraR1(r, base), sobreK0: regraR1(r, K0) };
    console.log(linhaR1(`${k} × KA`, saida[`todos ${k}`].sobreKA)); console.log(linhaR1('   × K0 (todos iguais)', saida[`todos ${k}`].sobreK0)); } }
// coeficientes de troca e memória, com 2022–2026
const f = ajustarSementes(TODOS, { memoria: true, troca: true });
const txt = o => Object.entries(o).map(([k, j]) => `${k} ${f.b[j] >= 0 ? '+' : ''}${f.b[j].toFixed(2)}±${f.ep[j].toFixed(2)}`).join('  ');
console.log(`\nCoeficientes (ρ, 2022–2026): troca ${txt(COL.troca)} | memória ${txt(COL.memoria)}`);
// quantos clubes por estado em B e C: o degrau do estado ali é quase um degrau de clube
const porUf = s => { const t = {}; for (const a of TODOS) for (const [c, d] of Object.entries(B.serieDe[a])) if (d === s) t[B.uf[c]] = (t[B.uf[c]] || 0) + 1; return Object.entries(t).sort((x, y) => y[1] - x[1]).map(([u, n]) => `${u} ${(n / TODOS.length).toFixed(1)}`).join(' '); };
console.log(`Clubes por estado, média por ano — Série B: ${porUf('B')}`); console.log(`                                 — Série C: ${porUf('C')}`);
fs.writeFileSync(path.join(RAIZ, 'eval', 'out', 'partida_por_serie.json'), JSON.stringify(saida, null, 1) + '\n');
