// UM DEGRAU SÓ NA LIBERTADORES PARA OS CLUBES DE FORA DO BRASIL E DA ARGENTINA (14/12/2026).
//
//   node eval/libertadores_degrau.mjs     (cerca de três minutos; grava eval/out/libertadores_degrau.txt e .json)
//
// Pedido do dono: "não consigo entender como não há algum erro na simulação da Libertadores,
// quando os times fora do Brasil e da Argentina estão tão fora do esperado. Acho que precisamos
// conseguir fazer algum ajuste de degrau entre os países que faça sentido aqui."
//
// O que se sabe antes desta régua: em dez temporadas (campo de 2027 contra 2017–2026), esses
// clubes chegam às oitavas 55 vezes contra 69 previstas, às quartas 17 contra 27, às semis 4
// contra 11; na Sul-Americana estão no ponto. Nos grupos de 2022–2026, jogo a jogo, fazem 1,09
// ponto por jogo contra 1,14 (−0,05 [−0,14; +0,04]) e se classificam 28 vezes contra 33,4. Um
// degrau por copa ajustado pelos gols de 2022–2026 sai perto de zero (eval/por_copa.mjs): os
// gols de cinco anos não enxergam o efeito, e os anos de 2017–2021, em que o desvio também está,
// ficam fora do ajuste (não há a força de partida dos brasileiros desses anos no motor).
//
// A PEÇA. λ somado à força (no log) de todo clube de fora do Brasil e da Argentina, só nos jogos
// da Libertadores (prévia, grupos e mata-mata). Os degraus dos países e o resto do motor ficam
// como estão; a Sul-Americana não muda. λ não sai dos gols: é calibrado no resultado de dez
// temporadas, e o jogo a jogo diz quanto ele custa.
//
// RÉGUA, escrita antes de rodar (do Claude; o dono decide):
//   Escolha  λ na grade de 0 a −0,30, de 0,025 em 0,025: o que deixa as oitavas, quartas e semis
//            de dez temporadas dos clubes de fora mais perto do real (soma dos desvios divididos
//            pelo desvio padrão de dez temporadas, ao quadrado).
//   J1  jogo a jogo, Libertadores de 2022–2026, cada ano previsto com os outros, contra o motor
//       no ar: não piora — o intervalo de 95% da diferença de Brier de 2022–2025 não fica todo
//       acima de zero, 2026 também não, e a calibração não piora mais de 0,5 ponto.
//   J2  classificados da fase de grupos de 2022–2026 (cada grupo simulado com as chances jogo a
//       jogo): os três blocos dentro da faixa de 90%.
//   J3  dez temporadas com o λ escolhido: na Libertadores, os três blocos dentro da faixa de 90%
//       nas oitavas, quartas e semis.
//   Entra (se o dono aprovar) com J1, J2 e J3. Ao lado: o λ que o jogo a jogo prefere (Brier por
//   λ na grade) e os títulos de 2027.
//
// DEPOIS DE VER (acrescentado na mesma manhã, fora da régua): o λ escolhido (−0,20) acerta as dez
// temporadas e os classificados, mas exagera o brasileiro jogo a jogo. Ao lado, J1 e J2 dos λ
// menores que já põem as dez temporadas dentro da faixa (−0,10 e −0,15).
import fs from 'node:fs';
import path from 'node:path';
import { RAIZ } from './lib/dados.mjs';
import { preverIntegrado } from './integrado.mjs';
import { regraR1, linhaR1, ANOS_ESCOLHA, ANO_CONFIRMA, brier, ic, media } from './lib/metricas.mjs';
import { preparar, temporada } from '../engine/competicoes.mjs';
import { estadoDe, cfgDe, AJUSTES_PADRAO } from '../engine/projecao.mjs';
import { mulberry32 } from '../engine/rng.mjs';
import { lerEntradas } from '../scripts/projecao.mjs';
import { campanhas } from '../scripts/fontes/ranking_conmebol.mjs';

const L = [], p = s => { L.push(s); console.log(s); }, saida = { grade: {}, jogoAJogo: {} }, f4 = x => (x >= 0 ? '+' : '−') + Math.abs(x).toFixed(4), sn = (x, d = 3) => (x >= 0 ? '+' : '−') + Math.abs(x).toFixed(d);
const TODOS = [...ANOS_ESCOLHA, ANO_CONFIRMA], KG = { memoria: ['A'], troca: ['subiu|A'], elite: true };
const bloco = x => (x === 'BRA' ? 'BRA' : x === 'ARG' ? 'ARG' : 'outros'), BL = ['BRA', 'ARG', 'outros'], fora2 = x => !!x && x !== 'BRA' && x !== 'ARG';
const GRADE = Array.from({ length: 13 }, (_, i) => +(-0.025 * i).toFixed(3)), FASES = ['oitavas', 'quartas', 'semi'];

p('UM DEGRAU SÓ NA LIBERTADORES PARA OS CLUBES DE FORA DO BRASIL E DA ARGENTINA\n');

// ---------------------------------------------------------------- dez temporadas, por λ
const E = lerEntradas(), C = Object.fromEntries(E.competicoes.map(c => [c.id, c])), cfg = cfgDe(AJUSTES_PADRAO), NS = 20000;
const { C: H } = campanhas(), real = Object.fromEntries([...FASES, 'final', 'titulo'].map(f => [f, { BRA: 0, ARG: 0, outros: 0 }]));
for (let ano = 2017; ano <= 2026; ano++) for (const [k, c] of Object.entries(H[ano].lib)) { const b = bloco(k.split('|')[1]); for (const f of [...FASES, 'final']) if (c[f]) real[f][b]++; if (c.campeao) real.titulo[b]++; }
const dezTemporadas = lam => {
  const estado = estadoDe(E, { ajustes: AJUSTES_PADRAO });
  if (lam) for (const t of C.LIB.times) if (fora2(E.clubes[t].pais)) { estado.forca.atk[t] *= Math.exp(lam); estado.forca.def[t] *= Math.exp(-lam); }
  const P = preparar(C.LIB, estado, cfg), pais = C.LIB.times.map(t => E.clubes[t].pais || 'BRA'), rnd = mulberry32(77), rndD = mulberry32(78);
  const F = [...FASES, 'final'], dist = Object.fromEntries(F.map(f => [f, Object.fromEntries(BL.map(b => [b, new Array(17).fill(0)]))])), tit = { BRA: 0, ARG: 0, outros: 0 }, porClube = {};
  for (let s = 0; s < NS; s++) { const T = temporada(P, rnd, rndD);
    for (const f of F) { const k = { BRA: 0, ARG: 0, outros: 0 }; for (const i of T.ev[f]) k[bloco(pais[i])]++; for (const b of BL) dist[f][b][k[b]]++; }
    for (const i of T.ev.titulo) { tit[bloco(pais[i])]++; porClube[C.LIB.times[i]] = (porClube[C.LIB.times[i]] || 0) + 1; } }
  const dez = q => { let d = [1]; for (let t = 0; t < 10; t++) { const nd = new Array(d.length + q.length - 1).fill(0); d.forEach((a, i) => q.forEach((v, j) => { nd[i + j] += a * v; })); d = nd; } return d; };
  const o = {};
  for (const f of F) o[f] = Object.fromEntries(BL.map(b => { const q = dist[f][b].map(v => v / NS), d = dez(q), r = real[f][b], m = d.reduce((s, v, j) => s + v * j, 0), sd = Math.sqrt(d.reduce((s, v, j) => s + v * (j - m) ** 2, 0)); let a = 0, lo = 0, hi = 0;
    for (let i = 0; i < d.length; i++) { a += d[i]; if (a < 0.05) lo = i + 1; if (a < 0.95) hi = i + 1; }
    return [b, { previsto: +m.toFixed(1), real: r, faixa: [lo, hi], dentro: r >= lo && r <= hi, z: +((r - m) / sd).toFixed(2) }]; }));
  o.titulos2027 = Object.fromEntries(BL.map(b => [b, +(tit[b] / NS).toFixed(3)]));
  o.clubes2027 = Object.entries(porClube).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([t, n]) => [t, +(n / NS).toFixed(3)]);
  o.distancia = +FASES.reduce((s, f) => s + o[f].outros.z ** 2, 0).toFixed(2);
  return o;
};
p('Dez temporadas da Libertadores (campo de 2027 sorteado 20.000 vezes contra 2017–2026), clubes de fora do Brasil e da Argentina, previsto → real:');
for (const lam of GRADE) { const o = (saida.grade[lam] = dezTemporadas(lam));
  p(`  λ ${sn(lam)}  ` + FASES.map(f => `${f} ${o[f].outros.previsto.toFixed(1)} → ${o[f].outros.real} [${o[f].outros.faixa[0]} a ${o[f].outros.faixa[1]}]${o[f].outros.dentro ? '' : ' FORA'}`).join(' · ') + ` · distância ${o.distancia.toFixed(2)}`); }
const lamE = GRADE.reduce((m, l) => (saida.grade[l].distancia < saida.grade[m].distancia ? l : m), 0);
saida.escolhido = lamE; p(`→ λ escolhido: ${sn(lamE)}`);

// ---------------------------------------------------------------- jogo a jogo (J1) e grupos (J2)
const comLam = lam => (lam ? g => (g.comp === 'lib' ? lam * ((fora2(g.casaPais) ? 1 : 0) - (fora2(g.foraPais) ? 1 : 0)) : 0) : null);
const rodar = lam => Object.fromEntries(TODOS.map(a => [a, preverIntegrado(a, KG, { forcaEstr: true, ajuste: comLam(lam) })]));
const R0 = rodar(0), ehLib = x => x.jogo.comp === 'lib';
p('\nAo lado: o jogo a jogo na grade (Libertadores, 2022–2026, cada ano previsto com os outros; Brier do λ menos o do motor):');
for (const lam of GRADE.filter(l => l && Math.round(-l * 1000) % 50 === 0 || l === lamE)) {
  const R = lam === 0 ? R0 : rodar(lam), d = ic(TODOS.flatMap(a => R[a].filter(ehLib).map((r, i) => brier(r, r.gc, r.gf) - brier(R0[a].filter(ehLib)[i], r.gc, r.gf))));
  saida.jogoAJogo[lam] = { R, d }; p(`  λ ${sn(lam)}  ${f4(d.media)} [${f4(d.lo)}; ${f4(d.hi)}] n=${d.n}`);
}
const RE = saida.jogoAJogo[lamE]?.R || rodar(lamE), j1 = regraR1(RE, R0, ehLib);
saida.J1 = { ...j1, passa: !(j1.agregado.lo > 0) && !(j1.confirma.lo > 0) && j1.d };
p(`\nJ1. Jogo a jogo com λ ${sn(lamE)}, Libertadores: ${linhaR1('Libertadores', j1)}`);
p(`    não piora: ${saida.J1.passa ? 'sim' : 'NÃO'}`);
for (const [rot, f] of [['grupos', x => ehLib(x) && x.jogo.papel === 'grupos'], ['mata-mata', x => ehLib(x) && x.jogo.papel === 'finais'], ['prévia', x => ehLib(x) && x.jogo.papel === 'preliminar']]) p(`    ${linhaR1(rot, regraR1(RE, R0, f))}`);

const classificados = Rx => {
  const jogos = TODOS.flatMap(a => Rx[a]).filter(r => r.jogo.comp === 'lib' && r.jogo.papel === 'grupos' && r.jogo.gc !== null), PA = {}, grupos = {}, pts = Object.fromEntries(BL.map(b => [b, [0, 0, 0]]));
  for (const r of jogos) { const j = r.jogo; PA[j.casa] = j.casaPais; PA[j.fora] = j.foraPais; (grupos[j.ano + j.secao] ||= []).push(r);
    pts[bloco(j.casaPais)][0] += 3 * r.pH + r.pD; pts[bloco(j.casaPais)][1] += j.gc > j.gf ? 3 : j.gc === j.gf ? 1 : 0; pts[bloco(j.casaPais)][2]++;
    pts[bloco(j.foraPais)][0] += 3 * r.pA + r.pD; pts[bloco(j.foraPais)][1] += j.gf > j.gc ? 3 : j.gc === j.gf ? 1 : 0; pts[bloco(j.foraPais)][2]++; }
  const rnd = mulberry32(9), pois = l => { const lim = Math.exp(-l); let k = 0, q = 1; do { k++; q *= rnd(); } while (q > lim); return k - 1; };
  const tab = (js, sim) => { const t = {}; for (const r of js) { const j = r.jogo; const [a, b] = sim ? [pois(r.lC), pois(r.lF)] : [j.gc, j.gf];
      for (const [x, u, v] of [[j.casa, a, b], [j.fora, b, a]]) { const e = (t[x] ||= { p: 0, sg: 0, gp: 0 }); e.p += u > v ? 3 : u === v ? 1 : 0; e.sg += u - v; e.gp += u; } }
    return Object.entries(t).sort((x, y) => y[1].p - x[1].p || y[1].sg - x[1].sg || y[1].gp - x[1].gp || rnd() - 0.5).map(x => x[0]); };
  const GS = Object.values(grupos).filter(js => js.length === 12), N = 4000, rl = { BRA: 0, ARG: 0, outros: 0 }, sims = Object.fromEntries(BL.map(b => [b, new Int16Array(N)]));
  for (const js of GS) for (const x of tab(js, false).slice(0, 2)) rl[bloco(PA[x])]++;
  for (let s = 0; s < N; s++) for (const js of GS) for (const x of tab(js, true).slice(0, 2)) sims[bloco(PA[x])][s]++;
  return Object.fromEntries(BL.map(b => { const v = [...sims[b]].sort((x, y) => x - y), lo = v[Math.floor(0.05 * N)], hi = v[Math.floor(0.95 * N)];
    return [b, { pontosPorJogo: [+(pts[b][0] / pts[b][2]).toFixed(2), +(pts[b][1] / pts[b][2]).toFixed(2)], previsto: +(v.reduce((s, x) => s + x, 0) / N).toFixed(1), real: rl[b], faixa: [lo, hi], dentro: rl[b] >= lo && rl[b] <= hi }]; }));
};
p('\nJ2. Grupos da Libertadores de 2022–2026 (pontos por jogo, previsto → feito; classificados, previsto → real [faixa de 90%]):');
for (const [rot, Rx] of [['motor no ar', R0], [`λ ${sn(lamE)}`, RE]]) { const o = classificados(Rx); saida.J2 = saida.J2 || {}; saida.J2[rot] = o;
  p(`  ${rot.padEnd(12)} ` + BL.map(b => `${b} ${o[b].pontosPorJogo[0].toFixed(2)} → ${o[b].pontosPorJogo[1].toFixed(2)} pts, ${o[b].previsto.toFixed(1)} → ${o[b].real} [${o[b].faixa[0]} a ${o[b].faixa[1]}]${o[b].dentro ? '' : ' FORA'}`).join(' · ')); }
saida.J2.passa = BL.every(b => saida.J2[`λ ${sn(lamE)}`][b].dentro);

// ---------------------------------------------------------------- J3 e veredito
const g = saida.grade[lamE], g0 = saida.grade[0];
p(`\nJ3. Dez temporadas com λ ${sn(lamE)}, os três blocos (previsto → real [faixa]):`);
for (const f of [...FASES, 'final']) p(`  ${f.padEnd(8)} ` + BL.map(b => `${b} ${g0[f][b].previsto.toFixed(1)} → ${g[f][b].previsto.toFixed(1)} (real ${g[f][b].real}) [${g[f][b].faixa[0]} a ${g[f][b].faixa[1]}]${g[f][b].dentro ? '' : ' FORA'}`).join(' · '));
saida.J3 = { passa: FASES.every(f => BL.every(b => g[f][b].dentro)) };
p(`  título de 2027: ${BL.map(b => `${b} ${(100 * g0.titulos2027[b]).toFixed(0)}% → ${(100 * g.titulos2027[b]).toFixed(0)}%`).join(' · ')}`);
p(`  favoritos de 2027: ${g.clubes2027.map(([t, v]) => `${t} ${(100 * v).toFixed(1)}%`).join(', ')}`);
saida.entra = !!(lamE && saida.J1.passa && saida.J2.passa && saida.J3.passa);
p('\nAo lado, depois de ver: λ menores, J1 (Libertadores) e J2 (classificados de fora), e as dez temporadas:');
saida.aoLado = {};
for (const lam of [-0.1, -0.15]) { const Rx = saida.jogoAJogo[lam]?.R || rodar(lam), j = regraR1(Rx, R0, ehLib), c = classificados(Rx), gx = saida.grade[lam];
  saida.aoLado[lam] = { J1: { agregado: j.agregado, confirma: j.confirma, eceBase: j.eceBase, eceCand: j.eceCand, naoPiora: !(j.agregado.lo > 0) && !(j.confirma.lo > 0) && j.d }, J2: c, J3: FASES.every(f => BL.every(b => gx[f][b].dentro)), titulos2027: gx.titulos2027 };
  p(`  λ ${sn(lam)}  ${linhaR1('Libertadores', j)}`);
  p(`            grupos: ` + BL.map(b => `${b} ${c[b].pontosPorJogo[0].toFixed(2)} → ${c[b].pontosPorJogo[1].toFixed(2)} pts, ${c[b].previsto.toFixed(1)} → ${c[b].real} [${c[b].faixa[0]} a ${c[b].faixa[1]}]${c[b].dentro ? '' : ' FORA'}`).join(' · '));
  p(`            dez temporadas, os três blocos dentro em oitavas, quartas e semis: ${saida.aoLado[lam].J3 ? 'sim' : 'NÃO'} · título de 2027 ${BL.map(b => `${b} ${(100 * gx.titulos2027[b]).toFixed(0)}%`).join(' · ')}`); }
p(`\nVeredito: J1 ${saida.J1.passa ? 'passa' : 'não'} · J2 ${saida.J2.passa ? 'passa' : 'não'} · J3 ${saida.J3.passa ? 'passa' : 'não'} → ${saida.entra ? `λ ${sn(lamE)} pode entrar (decisão do dono)` : 'não entra'}`);
for (const k of Object.keys(saida.jogoAJogo)) delete saida.jogoAJogo[k].R;
fs.writeFileSync(path.join(RAIZ, 'eval/out/libertadores_degrau.txt'), L.join('\n') + '\n');
fs.writeFileSync(path.join(RAIZ, 'eval/out/libertadores_degrau.json'), JSON.stringify(saida, null, 1) + '\n');
