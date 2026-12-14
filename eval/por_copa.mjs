// O DEGRAU DO ESTRANGEIRO DIFERENTE EM CADA COPA (14/12/2026).
//
//   node eval/por_copa.mjs     (cerca de três minutos; grava eval/out/por_copa.txt e .json)
//
// Pergunta do dono: "certeza que o jogo a jogo não está enviesado?", sobre os clubes de fora do
// Brasil e da Argentina na Libertadores, que chegam menos às oitavas, quartas e semifinais do
// que o motor diz. Conferência feita antes desta régua (conta avulsa, 2022–2026, cada ano
// previsto com os outros): na fase de grupos da Libertadores eles fazem 1,09 ponto por jogo
// contra 1,14 previstos (−0,05 [−0,14; +0,04]; nenhum ano acima), e os argentinos 1,77 contra
// 1,62 (+0,15 [−0,03; +0,33]). Simulando cada grupo com as chances de cada jogo, classificam-se
// 28 clubes de fora contra 33,4 previstos (faixa de 90%: 29 a 38). Na Sul-Americana, os de fora
// estão no ponto (1,10 contra 1,10) e os argentinos abaixo (−0,09). O motor usa um degrau por
// país, igual nas duas copas.
//
// AS CANDIDATAS. Por cima do motor no ar (partida KG, degraus dos países e força própria de cada
// estrangeiro, KGF), um parâmetro por grupo de países, a Libertadores menos a Sul-Americana (a
// coluna vale +½ numa e −½ na outra; o degrau do país fica no meio):
//   C1  só a Argentina;
//   C2  só os outros oito países;
//   C3  as duas.
// O brasileiro é a referência (entra com a força dele). O teste de uma força do Brasil por copa
// (D2, eval/brasil_paises.mjs) não passou; com C1 e C2 juntos ele está contido em C3.
//
// RÉGUA, escrita antes de rodar (do Claude; o dono decide):
//   E1  jogo a jogo, R1 inteira (a a d) nos jogos continentais de 2022–2025, 2026 confirma,
//       contra o motor no ar.
//   E2  classificados da fase de grupos de 2022–2026 (cada grupo simulado com as chances jogo a
//       jogo, previstas fora da amostra): nas duas copas, os três blocos (Brasil, Argentina,
//       outros) dentro da faixa de 90%. No motor no ar, os outros da Libertadores estão fora.
//   E3  semifinais de dez temporadas (o campo de 2027 sorteado 20.000 vezes contra 2017–2026):
//       nenhum bloco que está dentro da faixa de 90% com o motor no ar sai dela, nas duas copas.
//   Entra a que passar nas três. Se mais de uma passar, a de maior ganho na E1 (2022–2025); se a
//   diferença for menor que 0,0005, a de um parâmetro (C1, depois C2) antes de C3.
//   Ao lado, sem decidir: oitavas e quartas de dez temporadas e os títulos de 2027 por bloco.
//
// DEPOIS DE VER O RESULTADO (acrescentado na mesma manhã, fora da régua): nenhuma passa, e os
// coeficientes por copa ficam perto de zero. Para ver onde os clubes de fora perdem a vaga nos
// grupos da Libertadores, com o motor no ar: classificados por faixa de chance e pela ordem de
// favoritismo dentro do grupo. Leitura, sem decisão.
import fs from 'node:fs';
import path from 'node:path';
import { RAIZ } from './lib/dados.mjs';
import { preverIntegrado, fitPaises, CP, ESTR } from './integrado.mjs';
import { regraR1, linhaR1, ANOS_ESCOLHA, ANO_CONFIRMA } from './lib/metricas.mjs';
import { preparar, temporada } from '../engine/competicoes.mjs';
import { estadoDe, cfgDe, AJUSTES_PADRAO } from '../engine/projecao.mjs';
import { mulberry32 } from '../engine/rng.mjs';
import { lerEntradas } from '../scripts/projecao.mjs';
import { campanhas } from '../scripts/fontes/ranking_conmebol.mjs';

const L = [], p = s => { L.push(s); console.log(s); }, saida = { coeficientes: {}, E1: {}, E2: {}, E3: {}, aoLado: {} }, r3 = x => +x.toFixed(3), sn = (x, d = 3) => (x >= 0 ? '+' : '−') + Math.abs(x).toFixed(d);
const TODOS = [...ANOS_ESCOLHA, ANO_CONFIRMA], KG = { memoria: ['A'], troca: ['subiu|A'], elite: true };
const ehCont = x => x.jogo.comp === 'lib' || x.jogo.comp === 'sula';
const bloco = x => (x === 'BRA' ? 'BRA' : x === 'ARG' ? 'ARG' : 'outros'), BL = ['BRA', 'ARG', 'outros'];
const FORMAS = { 'motor no ar': null, 'C1 (Argentina)': { arg: true }, 'C2 (outros)': { out: true }, 'C3 (as duas)': { arg: true, out: true } };
const NOMES = Object.keys(FORMAS), CAND = NOMES.slice(1);

p('O DEGRAU DO ESTRANGEIRO DIFERENTE EM CADA COPA\n');

// ---------------------------------------------------------------- os ajustes de 2022–2026
const fit = {};
for (const n of NOMES) {
  const f = fitPaises(TODOS, KG, true, false, true, null, FORMAS[n]); fit[n] = f;
  saida.coeficientes[n] = { degraus: Object.fromEntries(ESTR.map(s => [s, r3(f.b[CP.pais[s]])])), kappa: r3(f.b[CP.forca]), altitude: r3(f.b[CP.alt]),
    argLibMenosSula: FORMAS[n]?.arg ? [r3(f.b[CP.copa.arg]), r3(f.ep[CP.copa.arg])] : null, outLibMenosSula: FORMAS[n]?.out ? [r3(f.b[CP.copa.out]), r3(f.ep[CP.copa.out])] : null };
  const c = saida.coeficientes[n];
  p(`${n.padEnd(15)} ${c.argLibMenosSula ? `Argentina, Libertadores − Sul-Americana ${sn(c.argLibMenosSula[0])} ± ${c.argLibMenosSula[1].toFixed(3)} · ` : ''}${c.outLibMenosSula ? `outros ${sn(c.outLibMenosSula[0])} ± ${c.outLibMenosSula[1].toFixed(3)} · ` : ''}κ ${c.kappa.toFixed(3)} · ARG ${sn(c.degraus.ARG)} · ECU ${sn(c.degraus.ECU)} · COL ${sn(c.degraus.COL)} · BOL ${sn(c.degraus.BOL)}`);
}

// ---------------------------------------------------------------- E1
const R = Object.fromEntries(NOMES.map(n => [n, Object.fromEntries(TODOS.map(a => [a, preverIntegrado(a, KG, { forcaEstr: true, porCopaEstr: FORMAS[n] })]))]));
p('\nE1. Jogo a jogo, contra o motor no ar (cada ano previsto com os outros):');
for (const n of CAND) {
  saida.E1[n] = {};
  for (const [rot, f] of [['jogos continentais', ehCont], ['Libertadores', x => x.jogo.comp === 'lib'], ['Sul-Americana', x => x.jogo.comp === 'sula'], ['fase de grupos', x => ehCont(x) && x.jogo.papel === 'grupos'], ['mata-mata', x => ehCont(x) && x.jogo.papel === 'finais']]) {
    const r = regraR1(R[n], R['motor no ar'], f); saida.E1[n][rot] = r; p(`  ${n.padEnd(15)} ${linhaR1(rot, r)}`); }
  saida.E1[n].passa = saida.E1[n]['jogos continentais'].adota;
}

// ---------------------------------------------------------------- E2
p('\nE2. Fase de grupos de 2022–2026, fora da amostra: pontos por jogo (previsto → feito) e classificados (cada grupo simulado 4.000 vezes com as chances jogo a jogo):');
for (const n of NOMES) {
  const o = (saida.E2[n] = {});
  for (const copa of ['lib', 'sula']) {
    const jogos = TODOS.flatMap(a => R[n][a]).filter(r => r.jogo.comp === copa && r.jogo.papel === 'grupos' && r.jogo.gc !== null);
    const PA = {}, grupos = {}; for (const r of jogos) { PA[r.jogo.casa] = r.jogo.casaPais; PA[r.jogo.fora] = r.jogo.foraPais; (grupos[r.jogo.ano + r.jogo.secao] ||= []).push(r); }
    const pts = Object.fromEntries(BL.map(b => [b, [0, 0, 0]]));
    for (const r of jogos) { const j = r.jogo; pts[bloco(j.casaPais)][0] += 3 * r.pH + r.pD; pts[bloco(j.casaPais)][1] += j.gc > j.gf ? 3 : j.gc === j.gf ? 1 : 0; pts[bloco(j.casaPais)][2]++;
      pts[bloco(j.foraPais)][0] += 3 * r.pA + r.pD; pts[bloco(j.foraPais)][1] += j.gf > j.gc ? 3 : j.gc === j.gf ? 1 : 0; pts[bloco(j.foraPais)][2]++; }
    const rnd = mulberry32(9), pois = l => { const lim = Math.exp(-l); let k = 0, q = 1; do { k++; q *= rnd(); } while (q > lim); return k - 1; };
    const tab = (js, sim) => { const t = {}; for (const r of js) { const j = r.jogo; const [a, b] = sim ? [pois(r.lC), pois(r.lF)] : [j.gc, j.gf];
        for (const [x, u, v] of [[j.casa, a, b], [j.fora, b, a]]) { const e = (t[x] ||= { p: 0, sg: 0, gp: 0 }); e.p += u > v ? 3 : u === v ? 1 : 0; e.sg += u - v; e.gp += u; } }
      return Object.entries(t).sort((x, y) => y[1].p - x[1].p || y[1].sg - x[1].sg || y[1].gp - x[1].gp || rnd() - 0.5).map(x => x[0]); };
    const GS = Object.values(grupos).filter(js => js.length === 12), NS = 4000, real = { BRA: 0, ARG: 0, outros: 0 }, sims = Object.fromEntries(BL.map(b => [b, new Int16Array(NS)]));
    for (const js of GS) for (const x of tab(js, false).slice(0, 2)) real[bloco(PA[x])]++;
    for (let s = 0; s < NS; s++) for (const js of GS) for (const x of tab(js, true).slice(0, 2)) sims[bloco(PA[x])][s]++;
    const r = Object.fromEntries(BL.map(b => { const v = [...sims[b]].sort((x, y) => x - y), lo = v[Math.floor(0.05 * NS)], hi = v[Math.floor(0.95 * NS)];
      return [b, { pontosPorJogo: [+(pts[b][0] / pts[b][2]).toFixed(2), +(pts[b][1] / pts[b][2]).toFixed(2)], classificados: { previsto: +(v.reduce((s, x) => s + x, 0) / NS).toFixed(1), real: real[b], faixa: [lo, hi], dentro: real[b] >= lo && real[b] <= hi } }]; }));
    o[copa] = { grupos: GS.length, ...r };
    if (n === 'motor no ar' && copa === 'lib') { // o ao lado de depois de ver
      const cl = GS.flatMap(js => { const ch = {}; for (let s = 0; s < NS; s++) for (const x of tab(js, true).slice(0, 2)) ch[x] = (ch[x] || 0) + 1;
        const re = tab(js, false), ord = re.slice().sort((a, b) => (ch[b] || 0) - (ch[a] || 0)); return re.map(x => ({ b: bloco(PA[x]), p: (ch[x] || 0) / NS, y: re.indexOf(x) < 2 ? 1 : 0, ordem: ord.indexOf(x) + 1 })); });
      const soma = k => `n=${k.length} ${k.reduce((s, c) => s + c.p, 0).toFixed(1)} → ${k.reduce((s, c) => s + c.y, 0)}`;
      saida.aoLado.ordemNoGrupo = {};
      for (let ordem = 1; ordem <= 4; ordem++) saida.aoLado.ordemNoGrupo[ordem] = Object.fromEntries(BL.map(b => { const k = cl.filter(c => c.b === b && c.ordem === ordem); return [b, [k.length, +k.reduce((s, c) => s + c.p, 0).toFixed(1), k.reduce((s, c) => s + c.y, 0)]]; }));
      p('  ao lado, motor no ar, Libertadores: classificados pela ordem de favoritismo no grupo (n · previsto → real)');
      for (let ordem = 1; ordem <= 4; ordem++) p(`     ${ordem}º favorito: ` + BL.map(b => `${b} ${soma(cl.filter(c => c.b === b && c.ordem === ordem))}`).join(' · '));
    }
    p(`  ${n.padEnd(15)} ${copa === 'lib' ? 'Libertadores ' : 'Sul-Americana'} ` + BL.map(b => `${b} ${r[b].pontosPorJogo[0].toFixed(2)} → ${r[b].pontosPorJogo[1].toFixed(2)} pts, ${r[b].classificados.previsto.toFixed(1)} → ${r[b].classificados.real} [${r[b].classificados.faixa[0]} a ${r[b].classificados.faixa[1]}]${r[b].classificados.dentro ? '' : ' FORA'}`).join(' · '));
  }
  o.passa = ['lib', 'sula'].every(c => BL.every(b => o[c][b].classificados.dentro));
}

// ---------------------------------------------------------------- E3 e o ao lado (campo de 2027)
const E = lerEntradas(), C = Object.fromEntries(E.competicoes.map(c => [c.id, c])), cfg = cfgDe(AJUSTES_PADRAO), NS = 20000, FASES = ['oitavas', 'quartas', 'semi'];
const { C: H } = campanhas(), real = {};
for (const [id, copa] of [['LIB', 'lib'], ['SULA', 'sula']]) { real[id] = Object.fromEntries([...FASES, 'titulo'].map(f => [f, { BRA: 0, ARG: 0, outros: 0 }]));
  for (let ano = 2017; ano <= 2026; ano++) for (const [k, c] of Object.entries(H[ano][copa])) { const b = bloco(k.split('|')[1]); for (const f of FASES) if (c[f]) real[id][f][b]++; if (c.campeao) real[id].titulo[b]++; } }
p('\nE3. Dez temporadas, o campo de 2027 sorteado 20.000 vezes contra 2017–2026 (previsto → real [faixa de 90%]); a semifinal decide, oitavas e quartas ao lado:');
for (const n of NOMES) {
  const c = saida.coeficientes[n], Ex = { ...E, parametros: { ...E.parametros, continentais: { ...E.parametros.continentais, pais: c.degraus, forcaConmebol: c.kappa, altitudePorKm: +c.altitude.toFixed(2) } } };
  saida.E3[n] = {};
  for (const id of ['LIB', 'SULA']) {
    const estado = estadoDe(Ex, { ajustes: AJUSTES_PADRAO }), h = id === 'LIB' ? 0.5 : -0.5;
    for (const t of C[id].times) { const pa = E.clubes[t].pais; if (!pa || pa === 'BRA') continue;
      const d = h * (pa === 'ARG' ? (c.argLibMenosSula?.[0] || 0) : (c.outLibMenosSula?.[0] || 0)); if (d) { estado.forca.atk[t] *= Math.exp(d); estado.forca.def[t] *= Math.exp(-d); } }
    const P = preparar(C[id], estado, cfg), pais = C[id].times.map(t => E.clubes[t].pais || 'BRA'), rnd = mulberry32(77), rndD = mulberry32(78);
    const dist = Object.fromEntries(FASES.map(f => [f, Object.fromEntries(BL.map(b => [b, new Array(17).fill(0)]))])), tit = { BRA: 0, ARG: 0, outros: 0 };
    for (let s = 0; s < NS; s++) { const T = temporada(P, rnd, rndD);
      for (const f of FASES) { const k = { BRA: 0, ARG: 0, outros: 0 }; for (const i of T.ev[f]) k[bloco(pais[i])]++; for (const b of BL) dist[f][b][k[b]]++; }
      for (const i of T.ev.titulo) tit[bloco(pais[i])]++; }
    const dez = q => { let d = [1]; for (let t = 0; t < 10; t++) { const nd = new Array(d.length + q.length - 1).fill(0); d.forEach((a, i) => q.forEach((v, j) => { nd[i + j] += a * v; })); d = nd; } return d; };
    const o = (saida.E3[n][id] = {});
    for (const f of FASES) o[f] = Object.fromEntries(BL.map(b => { const q = dist[f][b].map(v => v / NS), d = dez(q), r = real[id][f][b]; let a = 0, lo = 0, hi = 0;
      for (let i = 0; i < d.length; i++) { a += d[i]; if (a < 0.05) lo = i + 1; if (a < 0.95) hi = i + 1; }
      return [b, { previsto: +(10 * q.reduce((s, v, j) => s + v * j, 0)).toFixed(1), real: r, faixa: [lo, hi], dentro: r >= lo && r <= hi }]; }));
    o.titulos2027 = Object.fromEntries(BL.map(b => [b, +(tit[b] / NS).toFixed(3)]));
    for (const f of FASES) p(`  ${n.padEnd(15)} ${id === 'LIB' ? 'Libertadores ' : 'Sul-Americana'} ${f.padEnd(7)} ` + BL.map(b => { const x = o[f][b]; return `${b} ${x.previsto.toFixed(1)} → ${x.real} [${x.faixa[0]} a ${x.faixa[1]}]${x.dentro ? '' : ' FORA'}`; }).join(' · '));
    p(`  ${''.padEnd(15)} ${''.padEnd(13)} título de 2027: ` + BL.map(b => `${b} ${(100 * o.titulos2027[b]).toFixed(0)}%`).join(' · '));
  }
}
for (const n of CAND) saida.E3[n].passa = ['LIB', 'SULA'].every(id => BL.every(b => !saida.E3['motor no ar'][id].semi[b].dentro || saida.E3[n][id].semi[b].dentro));

// ---------------------------------------------------------------- veredito
p('\nVeredito pela régua:');
const passam = [];
for (const n of CAND) { const ok = saida.E1[n].passa && saida.E2[n].passa && saida.E3[n].passa; if (ok) passam.push(n);
  p(`  ${n.padEnd(15)} E1 ${saida.E1[n].passa ? 'passa' : 'não'} · E2 ${saida.E2[n].passa ? 'passa' : 'não'} · E3 ${saida.E3[n].passa ? 'passa' : 'não'} → ${ok ? 'PASSA' : 'não passa'}`); }
const ganho = n => saida.E1[n]['jogos continentais'].agregado?.media ?? 0;
passam.sort((a, b) => (Math.abs(ganho(a) - ganho(b)) < 0.0005 ? CAND.indexOf(a) - CAND.indexOf(b) : ganho(a) - ganho(b)));
saida.escolhida = passam[0] || null;
p(`  → ${saida.escolhida ? `entra ${saida.escolhida} (se o dono aprovar)` : 'nenhuma entra'}`);

fs.writeFileSync(path.join(RAIZ, 'eval/out/por_copa.txt'), L.join('\n') + '\n');
fs.writeFileSync(path.join(RAIZ, 'eval/out/por_copa.json'), JSON.stringify(saida, null, 1) + '\n');
