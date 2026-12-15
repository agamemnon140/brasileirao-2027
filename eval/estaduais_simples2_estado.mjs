// VERIFICAÇÃO (15/12/2026, 8h58) antes de pôr W no ar. Dono (8h56): "o desnível entre os estados
// na série d se mantém?"
//
//   node eval/estaduais_simples2_estado.mjs
//
// RÉGUA, ESCRITA ANTES DE RODAR: W (com o desconto da Série A, como o dono decidiu) contra W sem o
// efeito do estado (a coluna do estado da Série D e do sem série fora do ajuste). Pelo princípio do
// dono, o efeito do estado fica só se W passar pela R1 contra W sem ele, medido nos jogos de todo
// clube da Série D ou sem série (onde ele age) e, como em eval/estaduais_simples2_todos.mjs, em
// todos os jogos. Se não passar nas duas medidas, o desnível sai; se passar em uma e não na outra,
// o dono decide.
import fs from 'node:fs';
import path from 'node:path';
import { sitDe } from './estaduais_rj_mg_rs.mjs';
import { regraR1, linhaR1 } from './lib/metricas.mjs';
import { COL } from './lib/sementes.mjs';
import { R, modelo, ajuste } from './estaduais_simples2.mjs';
import { RAIZ } from './lib/dados.mjs';

const T = [2022, 2023, 2024, 2025, 2026], W = modelo(true), WsE = { ...W, semEstado: true };
const age = x => [x.jogo.casa, x.jogo.fora].some(c => ['D', 'N'].includes(sitDe(c, x.jogo.ano).div));
const r1 = regraR1(R(W), R(WsE), age), r2 = regraR1(R(W), R(WsE));
console.log(linhaR1('W × W sem estado, jogos de clube da Série D ou sem série', r1));
console.log(linhaR1('W × W sem estado, todos os jogos', r2));
console.log(linhaR1('   só estaduais', regraR1(R(W), R(WsE), x => ['SP', 'RJ', 'MG', 'RS'].includes(x.jogo.comp))));
console.log(linhaR1('   só nacionais', regraR1(R(W), R(WsE), x => !['SP', 'RJ', 'MG', 'RS'].includes(x.jogo.comp))));

// o desnível: a força de partida de um clube da Série D de cada estado, no ar e em W
const P = JSON.parse(fs.readFileSync(path.join(RAIZ, 'data', '2027', 'parametros.json'), 'utf8'));
const f = ajuste(T, W), fs0 = ajuste(T, WsE);
const linhas = Object.entries(COL.uf).map(([u, j]) => ({ uf: u, noAr: P.degrau.D + (P.estado[u] || 0) + (u === 'SP' ? P.paulista.D : 0), W: f.b[COL.nivel.D] + 0.5 * f.b[j], epW: 0.5 * f.ep[j] }));
const ord = k => [...linhas].sort((a, z) => z[k] - a[k]).map(x => x.uf);
const oAr = ord('noAr'), oW = ord('W');
console.log('\nSérie D, força de partida pelo estado (degrau da D + estado; SP no ar com o degrau paulista):');
for (const x of [...linhas].sort((a, z) => z.W - a.W)) console.log(`  ${x.uf}  no ar ${x.noAr.toFixed(3)} (${oAr.indexOf(x.uf) + 1}º)  W ${x.W.toFixed(3)} ± ${x.epW.toFixed(3)} (${oW.indexOf(x.uf) + 1}º)`);
const amp = k => Math.max(...linhas.map(x => x[k])) - Math.min(...linhas.map(x => x[k])), dp = k => { const m = linhas.reduce((s, x) => s + x[k], 0) / linhas.length; return Math.sqrt(linhas.reduce((s, x) => s + (x[k] - m) ** 2, 0) / linhas.length); };
console.log(`  amplitude: no ar ${amp('noAr').toFixed(3)}, W ${amp('W').toFixed(3)} · desvio entre estados: no ar ${dp('noAr').toFixed(3)}, W ${dp('W').toFixed(3)} · degrau da D sem estado ${fs0.b[COL.nivel.D].toFixed(3)}`);
fs.writeFileSync(path.join(RAIZ, 'eval', 'out', 'estaduais_simples2_estado.json'), JSON.stringify({ r1Onde: r1, r1Todos: r2, linhas }, null, 1) + '\n');
