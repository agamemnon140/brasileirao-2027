// VERIFICAÇÃO (15/12/2026, 9h26). Dono (9h25): "Mas com isso o bônus de série d e sem série nos
// estaduais foi recalculado?" Não tinha sido: em W não há bônus só dos estaduais, e os bônus
// testados em eval/estaduais_simples2.mjs valiam em todo jogo do clube. A parte 7 de
// eval/estaduais_simples.mjs (+0,148, não passou) usou o método errado (ajuste só nos estaduais).
//
//   node eval/estaduais_simples2_bonus_est.mjs
//
// RÉGUA, ESCRITA ANTES DE RODAR: W + um bônus para o clube da Série D e o sem série que vale só
// DENTRO dos quatro estaduais (como o desconto da Série A: entra no jogo, não na força), ajustado
// junto com tudo, contra W. Medido pela R1 nos jogos de estadual com clube da Série D ou sem série
// (onde ele age) e em todos os jogos. Passa nas duas: candidato a ir ao ar, o dono decide; em
// nenhuma: não entra; uma sim e outra não: o dono decide.
import fs from 'node:fs';
import path from 'node:path';
import { sitDe } from './estaduais_rj_mg_rs.mjs';
import { regraR1, linhaR1 } from './lib/metricas.mjs';
import { COL } from './lib/sementes.mjs';
import { R, modelo, ajuste } from './estaduais_simples2.mjs';
import { RAIZ } from './lib/dados.mjs';

const T = [2022, 2023, 2024, 2025, 2026], W = modelo(true), WB = { ...W, estDN: true }, UF4 = ['SP', 'RJ', 'MG', 'RS'];
const age = x => UF4.includes(x.jogo.comp) && [x.jogo.casa, x.jogo.fora].some(c => ['D', 'N'].includes(sitDe(c, x.jogo.ano).div));
const r1 = regraR1(R(WB), R(W), age), r2 = regraR1(R(WB), R(W));
console.log(linhaR1('W + bônus só nos estaduais × W, jogos de estadual com clube da D ou sem série', r1));
console.log(linhaR1('W + bônus só nos estaduais × W, todos os jogos', r2));
console.log(linhaR1('   só nacionais', regraR1(R(WB), R(W), x => !UF4.includes(x.jogo.comp))));
const f = ajuste(T, WB), f0 = ajuste(T, W);
const n = { bonus: [+f.b[COL.estDN].toFixed(3), +f.ep[COL.estDN].toFixed(3)], desconto: [+f.b[COL.spA].toFixed(3), +f0.b[COL.spA].toFixed(3)], degrauD: [+f.b[COL.nivel.D].toFixed(3), +f0.b[COL.nivel.D].toFixed(3)] };
console.log(`\nNúmeros (2022–2026): bônus D e sem série nos estaduais ${n.bonus[0]} ± ${n.bonus[1]} · desconto da Série A ${n.desconto[0]} (W: ${n.desconto[1]}) · degrau da D ${n.degrauD[0]} (W: ${n.degrauD[1]})`);
fs.writeFileSync(path.join(RAIZ, 'eval', 'out', 'estaduais_simples2_bonus_est.json'), JSON.stringify({ r1Onde: r1, r1Todos: r2, numeros: n }, null, 1) + '\n');
