// ESTUDO (15/12/2026, 9h44), depois de eval/paulistas_quartas.mjs: W subestima os clubes da Série D
// e sem série no Paulistão visto da pré-temporada (3,6 esperados nas quartas de 2022–2026 contra 7
// reais, fora dos 90%; o modelo de antes, com o degrau paulista, 5,5). As réguas de hoje cedo
// mediram com a força que se atualiza a cada jogo, o que esconde um erro da força de partida num
// torneio curto; a projeção publicada agora é a de pré-temporada.
//
//   node eval/paulistas_quartas_candidatas.mjs
//
// RÉGUA, ESCRITA ANTES DE RODAR. Candidatas sobre W, cada uma ajustada junto com tudo:
//   B4  bônus para Série D e sem série só dentro dos estaduais, comum aos quatro estados
//   BSP o mesmo, só para os clubes paulistas (no Paulistão)
// e, para comparar, o modelo de antes (degrau paulista). Medidas: (1) R1 em pré-temporada (a força
// de 1º de janeiro, nenhum jogo mexe nela) contra W, nos jogos de estadual com clube da D ou sem
// série; (2) a conta das quartas do A1 (adequada se o total real cair nos 90% centrais); (3) a R1
// de sempre (força que se atualiza), nos mesmos jogos, para ver que não piora. Vai ao dono a mais
// simples (B4 antes de BSP) que passar em (1) e deixar (2) adequada sem falhar (3) com o IC acima
// de zero. Se nenhuma, vai ao dono a escolha entre W e o de antes, com os números.
import fs from 'node:fs';
import path from 'node:path';
import { sitDe, prever } from './estaduais_rj_mg_rs.mjs';
import { regraR1, linhaR1 } from './lib/metricas.mjs';
import { COL } from './lib/sementes.mjs';
import { R, Rpre, modelo, ajuste } from './estaduais_simples2.mjs';
import { avaliar } from './paulistas_quartas.mjs';
import { RAIZ } from './lib/dados.mjs';

const T = [2022, 2023, 2024, 2025, 2026], UF4 = ['SP', 'RJ', 'MG', 'RS'], W = modelo(true);
const age = x => UF4.includes(x.jogo.comp) && [x.jogo.casa, x.jogo.fora].some(c => ['D', 'N'].includes(sitDe(c, x.jogo.ano).div));
const ageSP = x => x.jogo.comp === 'SP' && [x.jogo.casa, x.jogo.fora].some(c => ['D', 'N'].includes(sitDe(c, x.jogo.ano).div));
const ANTES_PRE = Object.fromEntries(T.map(a => [a, prever(a, { degN: true }, { preTemporada: true })])), ANTES = Object.fromEntries(T.map(a => [a, prever(a, { degN: true })]));
const saida = { candidatas: {} };
console.log(linhaR1('antes × W, pré-temporada, jogos de estadual com D ou sem série', regraR1(ANTES_PRE, Rpre(W), age)));
console.log(linhaR1('antes × W, pré-temporada, só Paulistão', regraR1(ANTES_PRE, Rpre(W), ageSP)));
let vai = null;
for (const [nome, m, onde] of [['B4', { ...W, estDN: true }, age], ['BSP', { ...W, estDN: 'SP' }, ageSP]]) {
  const f = ajuste(T, m), r1 = regraR1(Rpre(m), Rpre(W), onde), r3 = regraR1(R(m), R(W), onde), q = avaliar(nome, Rpre(m));
  const passa = r1.adota && q.adequada && !(r3.agregado.lo > 0);
  saida.candidatas[nome] = { bonus: [+f.b[COL.estDN].toFixed(3), +f.ep[COL.estDN].toFixed(3)], desconto: +f.b[COL.spA].toFixed(3), r1pre: r1, r1: r3, quartas: q, passa };
  console.log(`\n${nome}: bônus ${f.b[COL.estDN].toFixed(3)} ± ${f.ep[COL.estDN].toFixed(3)} · desconto da Série A ${f.b[COL.spA].toFixed(3)} · degrau da D ${f.b[COL.nivel.D].toFixed(3)}`);
  console.log(linhaR1(`  (1) ${nome} × W, pré-temporada`, r1));
  console.log(linhaR1(`  (3) ${nome} × W, força que se atualiza`, r3));
  console.log(`  (2) quartas: ${q.real} reais, esperado ${q.esperado} (90%: ${q.faixa90.join(' a ')}) → ${q.adequada ? 'adequada' : 'não adequada'} · Brier ${q.brier} · pontos por jogo ${q.ptsPorJogo.esperado} × ${q.ptsPorJogo.real} reais`);
  if (passa && !vai) vai = nome;
}
saida.vai = vai;
console.log(`\nVai ao dono: ${vai || 'nenhuma candidata passou; a escolha é entre W e o de antes'}`);
fs.writeFileSync(path.join(RAIZ, 'eval', 'out', 'paulistas_quartas_candidatas.json'), JSON.stringify(saida, null, 1) + '\n');
