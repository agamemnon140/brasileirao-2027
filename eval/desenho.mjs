// TESTE: o desenho da força de partida que saiu das perguntas do dono em 03/12/2026.
//
//   node eval/desenho.mjs
//
//   Série A   memória do ano anterior e ajuste de quem subiu, coeficiente inteiro
//   Série B   clube do G12 com o coeficiente inteiro (decisão do dono: a metade subestimava o
//             que esses clubes fizeram); rebaixado com metade; nada para o promovido
//   Série C   nenhum ajuste
//   Série D   rebaixado da C, estreante e degrau do estado, metade do coeficiente
//
// Contra a variante que já tinha passado (KA, só Série A) e contra "todos iguais" (K0), pela
// régua R1, em todos os jogos e série por série. Atenção ao que NÃO foi escolhido às cegas: a
// meia intensidade saiu de uma grade de quatro valores, o G12 (e a sua intensidade inteira) e o
// corte do promovido saíram
// de variações da Série B olhadas em 2022–2026. O relatório diz isso.
import fs from 'node:fs';
import path from 'node:path';
import { RAIZ } from './lib/dados.mjs';
import { prever } from './copa_do_brasil.mjs';
import { ajustarSementes, COL } from './lib/sementes.mjs';
import { regraR1, linhaR1, ANOS_ESCOLHA, ANO_CONFIRMA } from './lib/metricas.mjs';

export const DESENHO = { memoria: ['A'], troca: ['subiu|A', 'caiu|B', 'caiu|D', 'novo|D'], g12B: true, uf: true };
export const INTENSIDADE = { 'troca|B': 0.5, 'g12|B': 1, 'troca|D': 0.5, uf: 0.5 };
const TODOS = [...ANOS_ESCOLHA, ANO_CONFIRMA], rodar = (v, opt) => Object.fromEntries(TODOS.map(a => [a, prever(a, v, opt)]));

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(RAIZ, 'eval', 'desenho.mjs')) {
  const KA = rodar({ memoria: ['A'], troca: ['subiu|A'] }), K0 = rodar({}), F = rodar(DESENHO, { intensidade: INTENSIDADE }), F1 = rodar(DESENHO), saida = {};
  const l = (n, c, b, f) => { const r = regraR1(c, b, f); saida[n] = r; console.log(linhaR1(n, r)); };
  l('desenho × só Série A (KA) [todos os jogos]', F, KA); l('desenho × todos iguais (K0) [todos os jogos]', F, K0);
  for (const s of ['A', 'B', 'C', 'D', 'CB']) l(`   desenho × K0 [${s === 'CB' ? 'Copa do Brasil' : 'Série ' + s}]`, F, K0, x => x.jogo.comp === s);
  l('mesmo desenho com tudo inteiro × K0 [todos os jogos]', F1, K0); l('desenho (metade) × desenho inteiro [todos os jogos]', F, F1);
  const f = ajustarSementes(TODOS, DESENHO), c = (j, k = 1) => `${f.b[j] * k >= 0 ? '+' : ''}${(f.b[j] * k).toFixed(3)}`;
  console.log(`\nValores para 2027 (ρ; ajuste com 2022–2026, ridge do estado ${f.ridgeUf}), já na intensidade do desenho:`);
  console.log(`  degrau da divisão: ${Object.entries(COL.nivel).map(([k, j]) => `${k} ${c(j)}±${f.ep[j].toFixed(2)}`).join('  ')}`);
  console.log(`  Série A: memória ${c(COL.memoria.A)} por ponto por jogo (±${f.ep[COL.memoria.A].toFixed(2)}); promovido ${c(COL.troca['subiu|A'])} (±${f.ep[COL.troca['subiu|A']].toFixed(2)})`);
  console.log(`  Série B: rebaixado ${c(COL.troca['caiu|B'], 0.5)} (inteiro ${c(COL.troca['caiu|B'])}±${f.ep[COL.troca['caiu|B']].toFixed(2)}); G12 ${c(COL.g12B)}±${f.ep[COL.g12B].toFixed(2)} (inteiro)`);
  console.log(`  Série D: rebaixado ${c(COL.troca['caiu|D'], 0.5)} (inteiro ${c(COL.troca['caiu|D'])}±${f.ep[COL.troca['caiu|D']].toFixed(2)}); estreante ${c(COL.troca['novo|D'], 0.5)} (inteiro ${c(COL.troca['novo|D'])}±${f.ep[COL.troca['novo|D']].toFixed(2)})`);
  console.log(`  estado (Série D e sem série), já pela metade: ${Object.entries(COL.uf).map(([k, j]) => `${k} ${c(j, 0.5)}`).join(' ')}`);
  saida.valores = { nivel: Object.fromEntries(Object.entries(COL.nivel).map(([k, j]) => [k, +f.b[j].toFixed(3)])), memoriaA: +f.b[COL.memoria.A].toFixed(3), promovidoA: +f.b[COL.troca['subiu|A']].toFixed(3),
    rebaixadoB: +(f.b[COL.troca['caiu|B']] * 0.5).toFixed(3), g12B: +f.b[COL.g12B].toFixed(3), rebaixadoD: +(f.b[COL.troca['caiu|D']] * 0.5).toFixed(3), estreanteD: +(f.b[COL.troca['novo|D']] * 0.5).toFixed(3),
    estado: Object.fromEntries(Object.entries(COL.uf).map(([k, j]) => [k, +(f.b[j] * 0.5).toFixed(3)])), ridgeUf: f.ridgeUf };
  fs.writeFileSync(path.join(RAIZ, 'eval', 'out', 'desenho.json'), JSON.stringify(saida, null, 1) + '\n');
}
