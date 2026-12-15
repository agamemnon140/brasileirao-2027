// VERIFICAÇÃO (15/12/2026, 8h50) de eval/estaduais_simples2.mjs: cada comparação dos passos 1 a 5
// medida em TODOS os jogos (nacionais e estaduais), e não só nos dos clubes cuja forma muda.
//
//   node eval/estaduais_simples2_todos.mjs
//
// Por quê: num ajuste conjunto, tirar ou pôr uma coluna mexe nas outras (sem o desconto da Série A,
// o degrau de todas as divisões cai uns 0,12), então o parâmetro age também fora dos jogos dos
// clubes dele. Medir em todos os jogos não dilui a régua: um jogo em que os dois modelos dão o
// mesmo não muda o sinal do intervalo, só a escala.
import { prever } from './estaduais_rj_mg_rs.mjs';
import { regraR1, linhaR1 } from './lib/metricas.mjs';
import { R, modelo } from './estaduais_simples2.mjs';
const T = [2022, 2023, 2024, 2025, 2026], UF4 = ['SP', 'RJ', 'MG', 'RS'];
const W = modelo(true), Wsd = { ...W, semDesconto: true };
const g = o => ({ ...W, grupos: o });
const g4 = (ds, f) => { const o = {}; for (const u of UF4) for (const d of ds) o[`${u}|${d}`] = f(u, d); return o; };
const HOJE = Object.fromEntries(T.map(a => [a, prever(a, { degN: true })]));
const hojeJ = modelo(false, { 'SP|C': 'Série C de SP', 'SP|D': 'Série D de SP', 'SP|N': 'sem série de SP', 'RJ|N': 'sem série RJ', 'MG|N': 'sem série MG', 'RS|N': 'sem série RS' });
const casos = [
  ['1 S × W', R(modelo(false)), R(W)],
  ['2 N dos 4 × W', R(g(g4(['N'], () => 'sem série dos 4'))), R(W)],
  ['2 D dos 4 × W', R(g(g4(['D'], () => 'Série D dos 4'))), R(W)],
  ['2 C dos 4 × W', R(g(g4(['C'], () => 'Série C dos 4'))), R(W)],
  ['3 SP C × W', R(g({ 'SP|C': 'Série C de SP' })), R(W)],
  ['3 SP D × W', R(g({ 'SP|D': 'Série D de SP' })), R(W)],
  ['3 SP N × W', R(g({ 'SP|N': 'sem série de SP' })), R(W)],
  ['3 N por estado × W', R(g(g4(['N'], u => `sem série ${u}`))), R(W)],
  ['4 no ar × W', HOJE, R(W)],
  ['4 forma de hoje refeita × W', R(hojeJ), R(W)],
  ['5 W × W sem desconto', R(W), R(Wsd)],
  ['5b no ar × W sem desconto', HOJE, R(Wsd)],
];
const EST = x => UF4.includes(x.jogo.comp);
for (const [rot, a, b] of casos) {
  console.log(linhaR1(`${rot} | todos os jogos`, regraR1(a, b)));
  console.log(linhaR1('      só estaduais', regraR1(a, b, EST)));
  console.log(linhaR1('      só nacionais', regraR1(a, b, x => !EST(x))));
}
