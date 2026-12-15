// RESULTADO NEGATIVO (15/12/2026, 16h58). Dono: "Você olhou o impacto disso na serie D? Nos confrontões
// entre estados?" Não tinha olhado em separado: eval/dez_estados.mjs mediu os nacionais juntos.
//
//   node eval/dez_estados_serie_d.mjs   ->  eval/out/dez_estados_serie_d.json
//
// W10 (o modelo do ar reajustado com dez estaduais) contra W4 (o do ar), na Série D e entre estados.
// Conclusão: W10 NÃO vai ao ar. Nos jogos entre estados empata, e baixa Pernambuco e Goiás na Série D
// por causa do clube SEM SÉRIE desses estados, que não joga a Série D: no modelo os dois valem o mesmo,
// e o estadual só compara clubes do mesmo estado, não mede a força de um estado contra outro.
import fs from 'node:fs';
import path from 'node:path';
import { rodar, ajuste, MODELOS, sit } from './dez_estados.mjs';
import { COL, ajustarSementes } from './lib/sementes.mjs';
import { DESENHO } from './desenho.mjs';
import { RAIZ } from './lib/dados.mjs';
import { regraR1, linhaR1, media, ANOS_ESCOLHA, ANO_CONFIRMA } from './lib/metricas.mjs';

const TODOS = [...ANOS_ESCOLHA, ANO_CONFIRMA], SEIS = ['PR', 'SC', 'PE', 'BA', 'CE', 'GO'], DEZ = ['SP', 'RJ', 'MG', 'RS', ...SEIS];
const uf = (c, a) => sit(c, a).uf, div = (c, a) => sit(c, a).div, ufs = x => [uf(x.jogo.casa, x.jogo.ano), uf(x.jogo.fora, x.jogo.ano)];
const D = x => x.jogo.comp === 'D', inter = x => { const [a, b] = ufs(x); return a !== b; }, tem = (x, L) => ufs(x).some(u => L.includes(u)), saida = { r1: {}, estados: {}, estadual: {} };
for (const [rot, pre] of [['durante a temporada', false], ['da pré-temporada', true]]) { console.log(`\nW10 × W4, ${rot}`); saida.r1[rot] = {};
  for (const [n, f] of [['Série D', D], ['Série D entre estados', x => D(x) && inter(x)], ['   com clube de PE ou GO', x => D(x) && inter(x) && tem(x, ['PE', 'GO'])], ['   com clube dos seis', x => D(x) && inter(x) && tem(x, SEIS)], ['Série D dentro do estado', x => D(x) && !inter(x)], ['Copa do Brasil entre estados, com D ou sem série', x => x.jogo.comp === 'CB' && inter(x) && [x.jogo.casa, x.jogo.fora].some(c => ['D', 'N'].includes(div(c, x.jogo.ano)))]]) {
    const r = saida.r1[rot][n.trim()] = regraR1(rodar(MODELOS.W10, pre), rodar(MODELOS.W4, pre), f); console.log('  ' + linhaR1(n, r)); } }
// o efeito de cada estado (inteiro) só pelos jogos nacionais, no ar e em W10; e os pontos na Série D contra outro estado
const nac = ajustarSementes(TODOS, { ...DESENHO, spA: false, flaPal: true, nEqD: true }, { extras: [], sit, lam: 10 }), w4 = ajuste(TODOS, MODELOS.W4), w10 = ajuste(TODOS, MODELOS.W10);
const pre = { W4: rodar(MODELOS.W4, true), W10: rodar(MODELOS.W10, true) }, pts = x => [x.gc > x.gf ? 3 : x.gc === x.gf ? 1 : 0, x.gf > x.gc ? 3 : x.gc === x.gf ? 1 : 0];
const lista = (k, vale) => TODOS.flatMap(a => pre[k][a].flatMap(x => { const [p, q] = pts(x), o = []; if (vale(x, x.jogo.casa, x.jogo.fora, a)) o.push([3 * x.pH + x.pD, p]); if (vale(x, x.jogo.fora, x.jogo.casa, a)) o.push([3 * x.pA + x.pD, q]); return o; }));
const tres = vale => { const A = lista('W4', vale), B = lista('W10', vale); return { noAr: +media(A.map(v => v[0])).toFixed(2), W10: +media(B.map(v => v[0])).toFixed(2), real: +media(A.map(v => v[1])).toFixed(2), n: A.length }; };
console.log('\nEfeito do estado (inteiro): só jogos nacionais, no ar, W10 | pontos por jogo na Série D contra outro estado: no ar, W10, real');
for (const u of DEZ) { const j = COL.uf[u], e = saida.estados[u] = { soNacionais: +nac.b[j].toFixed(2), noAr: +w4.b[j].toFixed(2), W10: +w10.b[j].toFixed(2), serieDFora: tres((x, c, o, a) => D(x) && uf(c, a) === u && uf(o, a) !== u) }; console.log(`  ${u}: ${e.soNacionais}, ${e.noAr}, ${e.W10} | ${e.serieDFora.noAr}, ${e.serieDFora.W10}, ${e.serieDFora.real} (${e.serieDFora.n})`); }
console.log('\nNo estadual, contra clube da A, B ou C: pontos por jogo no ar, W10, real');
for (const [n, U] of [['PE', ['PE']], ['GO', ['GO']], ['SC, PR, BA e CE', ['SC', 'PR', 'BA', 'CE']]]) for (const d of ['D', 'N']) { const t = saida.estadual[`${n}|${d}`] = tres((x, c, o, a) => U.includes(x.jogo.comp) && div(c, a) === d && ['A', 'B', 'C'].includes(div(o, a))); console.log(`  ${n}, ${d === 'D' ? 'Série D' : 'sem série'}: ${t.noAr}, ${t.W10}, ${t.real} (${t.n})`); }
fs.writeFileSync(path.join(RAIZ, 'eval', 'out', 'dez_estados_serie_d.json'), JSON.stringify(saida, null, 1) + '\n');
