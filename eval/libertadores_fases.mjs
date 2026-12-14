// O DEGRAU DOS DE FORA NA LIBERTADORES, UM NOS GRUPOS E OUTRO NO MATA-MATA (14/12/2026).
//
//   node eval/libertadores_fases.mjs     (cerca de três minutos; grava eval/out/libertadores_fases.txt e .json)
//
// Pergunta do dono, depois de eval/libertadores_degrau.mjs (λ único de −0,10 a −0,20): "e se o
// corte for 0,1 na fase de grupos e 0,2 no mata-mata?"
//
// A PEÇA. Para todo clube de fora do Brasil e da Argentina na Libertadores: λg somado à força na
// prévia e nos grupos, λm de oitavas em diante (no motor, `ajusteMataMata` de engine/copas.mjs
// leva a diferença λm − λg só aos confrontos de mata-mata). O dono falou de grupos e mata-mata;
// a prévia vai com os grupos, por ser antes do mata-mata. O resto do motor fica como está.
//
// A CANDIDATA DO DONO: λg = −0,10, λm = −0,20. Ao lado, para comparar: (0, 0) o motor no ar,
// (−0,10, −0,10) o λ único, (−0,10, −0,30).
//
// RÉGUA, escrita antes de rodar (a mesma de eval/libertadores_degrau.mjs):
//   J1  jogo a jogo, Libertadores de 2022–2026, cada ano previsto com os outros, contra o motor no
//       ar: não piora (intervalo de 95% de 2022–2025 e de 2026 não todo acima de zero; calibração
//       não piora mais de 0,5 ponto).
//   J2  classificados dos grupos de 2022–2026: os três blocos dentro da faixa de 90%.
//   J3  dez temporadas (campo de 2027 contra 2017–2026): os três blocos dentro da faixa de 90%
//       nas oitavas, quartas e semis.
//   Ao lado: J1 só no mata-mata; os confrontos de mata-mata de 2022–2026 (quantos os de fora
//   passaram contra quantos o motor dava, com as chances de cada jogo); finais e títulos.
import fs from 'node:fs';
import path from 'node:path';
import { RAIZ } from './lib/dados.mjs';
import { preverIntegrado } from './integrado.mjs';
import { regraR1, linhaR1, ANOS_ESCOLHA, ANO_CONFIRMA } from './lib/metricas.mjs';
import { preparar, temporada } from '../engine/competicoes.mjs';
import { estadoDe, cfgDe, AJUSTES_PADRAO } from '../engine/projecao.mjs';
import { mulberry32 } from '../engine/rng.mjs';
import { lerEntradas } from '../scripts/projecao.mjs';
import { campanhas } from '../scripts/fontes/ranking_conmebol.mjs';

const L = [], p = s => { L.push(s); console.log(s); }, saida = { formas: {} }, sn = (x, d = 2) => (x >= 0 ? '+' : '−') + Math.abs(x).toFixed(d);
const TODOS = [...ANOS_ESCOLHA, ANO_CONFIRMA], KG = { memoria: ['A'], troca: ['subiu|A'], elite: true };
const bloco = x => (x === 'BRA' ? 'BRA' : x === 'ARG' ? 'ARG' : 'outros'), BL = ['BRA', 'ARG', 'outros'], fora2 = x => !!x && x !== 'BRA' && x !== 'ARG';
const FASES = ['oitavas', 'quartas', 'semi'], F5 = [...FASES, 'final'];
const FORMAS = [[0, 0], [-0.1, -0.1], [-0.1, -0.2], [-0.1, -0.3]], DONO = '−0,10 / −0,20', nome = ([g, m]) => `${sn(g)} / ${sn(m)}`.replace(/\./g, ',');

p('O DEGRAU DOS DE FORA NA LIBERTADORES, UM NOS GRUPOS E OUTRO NO MATA-MATA\n');

// ---------------------------------------------------------------- dez temporadas
const E = lerEntradas(), C = Object.fromEntries(E.competicoes.map(c => [c.id, c])), cfg = cfgDe(AJUSTES_PADRAO), NS = 20000;
const { C: H } = campanhas(), real = Object.fromEntries([...F5, 'titulo'].map(f => [f, { BRA: 0, ARG: 0, outros: 0 }]));
for (let ano = 2017; ano <= 2026; ano++) for (const [k, c] of Object.entries(H[ano].lib)) { const b = bloco(k.split('|')[1]); for (const f of F5) if (c[f]) real[f][b]++; if (c.campeao) real.titulo[b]++; }
const dezTemporadas = ([lg, lm]) => {
  const estado = estadoDe(E, { ajustes: AJUSTES_PADRAO }), fora = C.LIB.times.map(t => fora2(E.clubes[t].pais));
  if (lg) C.LIB.times.forEach((t, i) => { if (fora[i]) { estado.forca.atk[t] *= Math.exp(lg); estado.forca.def[t] *= Math.exp(-lg); } });
  const P = preparar(C.LIB, estado, cfg); if (lm !== lg) P.ajusteMataMata = Float64Array.from(fora, f => (f ? lm - lg : 0));
  const pais = C.LIB.times.map(t => E.clubes[t].pais || 'BRA'), rnd = mulberry32(77), rndD = mulberry32(78);
  const dist = Object.fromEntries(F5.map(f => [f, Object.fromEntries(BL.map(b => [b, new Array(17).fill(0)]))])), tit = { BRA: 0, ARG: 0, outros: 0 }, porClube = {};
  for (let s = 0; s < NS; s++) { const T = temporada(P, rnd, rndD);
    for (const f of F5) { const k = { BRA: 0, ARG: 0, outros: 0 }; for (const i of T.ev[f]) k[bloco(pais[i])]++; for (const b of BL) dist[f][b][k[b]]++; }
    for (const i of T.ev.titulo) { tit[bloco(pais[i])]++; porClube[C.LIB.times[i]] = (porClube[C.LIB.times[i]] || 0) + 1; } }
  const dez = q => { let d = [1]; for (let t = 0; t < 10; t++) { const nd = new Array(d.length + q.length - 1).fill(0); d.forEach((a, i) => q.forEach((v, j) => { nd[i + j] += a * v; })); d = nd; } return d; };
  const o = {};
  for (const f of F5) o[f] = Object.fromEntries(BL.map(b => { const q = dist[f][b].map(v => v / NS), d = dez(q), r = real[f][b], m = d.reduce((s, v, j) => s + v * j, 0); let a = 0, lo = 0, hi = 0;
    for (let i = 0; i < d.length; i++) { a += d[i]; if (a < 0.05) lo = i + 1; if (a < 0.95) hi = i + 1; }
    return [b, { previsto: +m.toFixed(1), real: r, faixa: [lo, hi], dentro: r >= lo && r <= hi }]; }));
  o.titulos2027 = Object.fromEntries(BL.map(b => [b, +(tit[b] / NS).toFixed(3)]));
  o.clubes2027 = Object.entries(porClube).sort((a, b) => b[1] - a[1]).slice(0, 10).map(([t, n]) => [t, +(n / NS).toFixed(3)]);
  return o;
};

// ---------------------------------------------------------------- jogo a jogo, grupos e confrontos
const ajusteDe = ([lg, lm]) => (lg || lm ? g => { if (g.comp !== 'lib') return 0; const l = g.papel === 'finais' ? lm : lg; return l * ((fora2(g.casaPais) ? 1 : 0) - (fora2(g.foraPais) ? 1 : 0)); } : null);
const rodar = f => Object.fromEntries(TODOS.map(a => [a, preverIntegrado(a, KG, { forcaEstr: true, ajuste: ajusteDe(f) })]));
const ehLib = x => x.jogo.comp === 'lib';
const classificados = Rx => {
  const jogos = TODOS.flatMap(a => Rx[a]).filter(r => r.jogo.comp === 'lib' && r.jogo.papel === 'grupos' && r.jogo.gc !== null), PA = {}, grupos = {};
  for (const r of jogos) { PA[r.jogo.casa] = r.jogo.casaPais; PA[r.jogo.fora] = r.jogo.foraPais; (grupos[r.jogo.ano + r.jogo.secao] ||= []).push(r); }
  const rnd = mulberry32(9), pois = l => { const lim = Math.exp(-l); let k = 0, q = 1; do { k++; q *= rnd(); } while (q > lim); return k - 1; };
  const tab = (js, sim) => { const t = {}; for (const r of js) { const j = r.jogo; const [a, b] = sim ? [pois(r.lC), pois(r.lF)] : [j.gc, j.gf];
      for (const [x, u, v] of [[j.casa, a, b], [j.fora, b, a]]) { const e = (t[x] ||= { p: 0, sg: 0, gp: 0 }); e.p += u > v ? 3 : u === v ? 1 : 0; e.sg += u - v; e.gp += u; } }
    return Object.entries(t).sort((x, y) => y[1].p - x[1].p || y[1].sg - x[1].sg || y[1].gp - x[1].gp || rnd() - 0.5).map(x => x[0]); };
  const GS = Object.values(grupos).filter(js => js.length === 12), N = 4000, rl = { BRA: 0, ARG: 0, outros: 0 }, sims = Object.fromEntries(BL.map(b => [b, new Int16Array(N)]));
  for (const js of GS) for (const x of tab(js, false).slice(0, 2)) rl[bloco(PA[x])]++;
  for (let s = 0; s < N; s++) for (const js of GS) for (const x of tab(js, true).slice(0, 2)) sims[bloco(PA[x])][s]++;
  return Object.fromEntries(BL.map(b => { const v = [...sims[b]].sort((x, y) => x - y), lo = v[Math.floor(0.05 * N)], hi = v[Math.floor(0.95 * N)];
    return [b, { previsto: +(v.reduce((s, x) => s + x, 0) / N).toFixed(1), real: rl[b], faixa: [lo, hi], dentro: rl[b] >= lo && rl[b] <= hi }]; }));
};
// confrontos de ida e volta (oitavas, quartas, semis): chance de o clube de fora passar, pelos dois
// jogos sorteados com as médias de cada um (empate no agregado: pênaltis, meio a meio)
const confrontos = Rx => {
  const pares = {}; for (const r of TODOS.flatMap(a => Rx[a]).filter(r => ehLib(r) && r.jogo.papel === 'finais' && !r.jogo.secao.startsWith('Final'))) {
    const j = r.jogo, k = `${j.ano}|${j.secao}|${[j.casaNome, j.foraNome].sort().join('×')}`; (pares[k] ||= []).push(r); }
  const rnd = mulberry32(31), pois = l => { const lim = Math.exp(-l); let k = 0, q = 1; do { k++; q *= rnd(); } while (q > lim); return k - 1; };
  const o = Object.fromEntries(['oitavas', 'quartas', 'semi'].map(f => [f, { n: 0, previsto: 0, real: 0 }])), contra = { BRA: { n: 0, previsto: 0, real: 0 }, ARG: { n: 0, previsto: 0, real: 0 } };
  for (const [k, js] of Object.entries(pares)) { if (js.length !== 2) continue; const [a, b] = js, A = a.jogo.casaNome, PA = a.jogo.casaPais, PB = a.jogo.foraPais;
    if (fora2(PA) === fora2(PB)) continue; const foraEhA = fora2(PA), outro = bloco(foraEhA ? PB : PA);
    const golsA = (r, sim) => (r.jogo.casaNome === A ? (sim ? [pois(r.lC), pois(r.lF)] : [r.jogo.gc, r.jogo.gf]) : (sim ? [pois(r.lF), pois(r.lC)] : [r.jogo.gf, r.jogo.gc]));
    const agg = sim => { const x = golsA(a, sim), y = golsA(b, sim), d = x[0] + y[0] - x[1] - y[1]; return d > 0 ? 1 : d < 0 ? 0 : 0.5; };
    let s = 0; for (let t = 0; t < 4000; t++) s += agg(true); const pA = s / 4000, ra = agg(false);
    const pf = foraEhA ? pA : 1 - pA, rf = foraEhA ? ra : 1 - ra, fase = k.split('|')[1].startsWith('Round') ? 'oitavas' : k.split('|')[1].startsWith('Quarter') ? 'quartas' : 'semi';
    for (const x of [o[fase], contra[outro]]) { x.n++; x.previsto += pf; x.real += rf; } }
  for (const x of [...Object.values(o), ...Object.values(contra)]) x.previsto = +x.previsto.toFixed(1);
  return { porFase: o, porAdversario: contra };
};

const R0 = rodar([0, 0]);
for (const f of FORMAS) {
  const n = nome(f), Rx = f[0] || f[1] ? rodar(f) : R0, o = (saida.formas[n] = {});
  o.dez = dezTemporadas(f);
  if (f[0] || f[1]) { const j = regraR1(Rx, R0, ehLib), jm = regraR1(Rx, R0, x => ehLib(x) && x.jogo.papel === 'finais'), jg = regraR1(Rx, R0, x => ehLib(x) && x.jogo.papel !== 'finais');
    o.J1 = { agregado: j.agregado, confirma: j.confirma, eceBase: j.eceBase, eceCand: j.eceCand, passa: !(j.agregado.lo > 0) && !(j.confirma.lo > 0) && j.d, mataMata: { agregado: jm.agregado, confirma: jm.confirma }, antes: { agregado: jg.agregado } };
    p(`${n}  ${linhaR1('Libertadores', j)}`); p(`${''.padEnd(13)}  ${linhaR1('mata-mata', jm)}`); p(`${''.padEnd(13)}  ${linhaR1('prévia e grupos', jg)}`); }
  else p(`${n}  (o motor no ar)`);
  o.J2 = classificados(Rx); o.confrontos = confrontos(Rx);
  p(`${''.padEnd(13)}  grupos 2022–26, classificados: ` + BL.map(b => `${b} ${o.J2[b].previsto.toFixed(1)} → ${o.J2[b].real} [${o.J2[b].faixa[0]} a ${o.J2[b].faixa[1]}]${o.J2[b].dentro ? '' : ' FORA'}`).join(' · '));
  p(`${''.padEnd(13)}  confrontos 2022–26, os de fora passam (previsto → real): ` + Object.entries(o.confrontos.porFase).map(([k, x]) => `${k} ${x.previsto.toFixed(1)} → ${x.real} de ${x.n}`).join(' · ') + ' · contra ' + Object.entries(o.confrontos.porAdversario).map(([k, x]) => `${k} ${x.previsto.toFixed(1)} → ${x.real} de ${x.n}`).join(' · '));
  for (const fa of F5) p(`${''.padEnd(13)}  dez temporadas, ${fa.padEnd(7)} ` + BL.map(b => { const x = o.dez[fa][b]; return `${b} ${x.previsto.toFixed(1)} → ${x.real} [${x.faixa[0]} a ${x.faixa[1]}]${x.dentro ? '' : ' FORA'}`; }).join(' · '));
  p(`${''.padEnd(13)}  título de 2027: ${BL.map(b => `${b} ${(100 * o.dez.titulos2027[b]).toFixed(0)}%`).join(' · ')} · ${o.dez.clubes2027.slice(0, 6).map(([t, v]) => `${t} ${(100 * v).toFixed(1)}%`).join(', ')}\n`);
  o.J2passa = BL.every(b => o.J2[b].dentro); o.J3passa = FASES.every(fa => BL.every(b => o.dez[fa][b].dentro));
}
const d = saida.formas[DONO]; saida.dono = { J1: d.J1.passa, J2: d.J2passa, J3: d.J3passa, entra: d.J1.passa && d.J2passa && d.J3passa };
p(`Veredito da candidata do dono (${DONO}): J1 ${d.J1.passa ? 'passa' : 'não'} · J2 ${d.J2passa ? 'passa' : 'não'} · J3 ${d.J3passa ? 'passa' : 'não'} → ${saida.dono.entra ? 'pode entrar (decisão do dono)' : 'não entra'}`);
fs.writeFileSync(path.join(RAIZ, 'eval/out/libertadores_fases.txt'), L.join('\n') + '\n');
fs.writeFileSync(path.join(RAIZ, 'eval/out/libertadores_fases.json'), JSON.stringify(saida, null, 1) + '\n');
