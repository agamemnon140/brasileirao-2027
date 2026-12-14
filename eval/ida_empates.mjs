// OS EMPATES DA IDA: A IDA EM BLOCOS, COM O EMPATE QUE ASSENTA (14/12/2026)
//
//   node eval/ida_empates.mjs        (um a dois minutos; grava eval/out/ida_empates.txt e .json)
//
// Pedido do dono (14h33), depois do PR #29: a ida com os gols × 0,904 acerta os gols, mas não os
// empates (29,3% previstos contra 34,3% reais em 613 idas de 2022–2026); e os pênaltis do
// confronto inteiro ainda ficam abaixo do real. O dono prefere tratar o empate pela dinâmica do
// jogo, em blocos, "mais próximo do que está acontecendo por trás do evento".
//
// Base: o motor no ar (main com o PR #29): a ida Poisson com os gols × e^κ (κ ajustado nos anos
// de treino, no replay, como em eval/volta_candidatas.mjs) e a volta em blocos com o elástico de
// quem está atrás (D1, a de cada ano em eval/out/volta_elastico.json).
// Candidatas na ida, todas sobre os λ da base, cada ano com os parâmetros dos outros:
//   I1  a ida em 18 blocos de 5 minutos: com o placar empatado naquele momento, os dois × e^(−c·t);
//       e um fator e^δ nos dois lados o jogo todo, para os gols da ida seguirem certos. Parâmetros
//       δ e c pela verossimilhança dos placares das idas.
//   DC  (referência) Dixon e Coles: o placar Poisson × τ, que tira do 1 a 0 e do 0 a 1 e põe no
//       0 a 0 e no 1 a 1, com ρ pela verossimilhança.
//   I2  (leitura) I1 e, com placar desigual na ida, quem está atrás × e^(a·t).
// Na volta (leitura pedida junto): D2, o elástico D1 mais o "agregado empatado esfria" (os dois
// × e^(−c·t) com o agregado empatado), a e c pela verossimilhança dos placares das voltas.
// Nenhuma candidata mexe na atualização da força (fica como no motor).
// DEPOIS DE VER (14h45, rotuladas como posteriores): I2 acerta os empates (33,7% contra 34,3%)
// porque, na ida, quem está atrás corre atrás do empate; o "empatado assenta" sai perto de zero.
// Acrescentadas I2 contra a base e I3: a ida com o MESMO elástico da volta (quem está atrás no
// placar do confronto naquele momento × e^(a·t), com o a da volta de cada ano, D1) e só δ ajustado.
// REGRA, escrita antes de rodar. I1 entra se passar na R1 nos jogos de ida contra a base e não
// piorar o confronto inteiro (média de 2022–2025 ≤ 0). DC com a mesma regra, só de referência: se
// as duas passarem, fica a de blocos, a menos que DC vença I1 na R1 das idas. D2 entra se passar
// na R1 no confronto inteiro contra D1, com a melhor ida.
import fs from 'node:fs';
import path from 'node:path';
import { RAIZ } from './lib/dados.mjs';
import { ANOS_ESCOLHA, ANO_CONFIRMA, regraR1, linhaR1, media } from './lib/metricas.mjs';
import { preverMotor, confrontosDe, daCopa, chaveJ, pmf } from './lib/idavolta.mjs';

const L = [], p = s => { L.push(s); console.log(s); }, saida = { parametros: {}, calibracao: {}, regua: {} };
const TODOS = [...ANOS_ESCOLHA, ANO_CONFIRMA], treinoDe = a => (a === ANO_CONFIRMA ? ANOS_ESCOLHA : ANOS_ESCOLHA.filter(x => x !== a));
const S = (v, f) => v.reduce((a, x) => a + f(x), 0), pc = x => (100 * x).toFixed(1), f3 = x => (x >= 0 ? '+' : '−') + Math.abs(x).toFixed(3);

// ---------------------------------------------------------------- o motor no ar e os confrontos
const base0 = Object.fromEntries(TODOS.map(a => [a, preverMotor(a)]));
const { confrontos } = confrontosDe(TODOS.flatMap(a => base0[a]));
const idaK = new Set(confrontos.map(c => chaveJ(c.ida.jogo)));
const kappaDe = a => { const cs = confrontos.filter(c => treinoDe(a).includes(c.volta.jogo.ano)); return Math.log(S(cs, c => c.ida.jogo.gc + c.ida.jogo.gf) / S(cs, c => c.ida.lC + c.ida.lF)); };
const RB = Object.fromEntries(TODOS.map(a => [a, preverMotor(a, { mexer: (g, c) => (idaK.has(chaveJ(g)) ? { ...c, total: c.total * Math.exp(kappaDe(a)) } : c) })]));
const SI = Object.fromEntries(TODOS.map(a => [a, new Map(preverMotor(a, { semAtualizar: g => idaK.has(chaveJ(g)) }).filter(daCopa).map(r => [chaveJ(r.jogo), r]))]));
const VE = JSON.parse(fs.readFileSync(path.join(RAIZ, 'eval/out/volta_elastico.json'), 'utf8')), D1 = Object.fromEntries(TODOS.map(a => [a, { a: VE.parD1[a].a, b: 0, c: 0 }]));
// cada confronto com os λ da base: ida (mandante da ida, visitante) e volta (depois da ida real; e sem a ida na força)
const RBk = Object.fromEntries(TODOS.map(a => [a, new Map(RB[a].map(r => [chaveJ(r.jogo), r]))]));
const X = confrontos.map(c => { const a = c.volta.jogo.ano, ri = RBk[a].get(chaveJ(c.ida.jogo)), rv = RBk[a].get(chaveJ(c.volta.jogo)), q = SI[a].get(chaveJ(c.volta.jogo));
  return { ano: a, comp: c.volta.jogo.comp, li: [ri.lC, ri.lF], gi: [c.ida.jogo.gc, c.ida.jogo.gf], lv: [rv.lC, rv.lF], lv0: [q.lC, q.lF], gv: [c.volta.jogo.gc, c.volta.jogo.gf] }; });
p('OS EMPATES DA IDA: A IDA EM BLOCOS, COM O EMPATE QUE ASSENTA\n');
p(`${X.length} confrontos de ida e volta, 2022–2026.`);

// ---------------------------------------------------------------- os modelos de placar
const N = 18, G = 12;
// placar final (x do mandante, y do visitante) em blocos; s0 = vantagem do mandante antes do jogo.
// Pelo saldo D = s0 + x − y naquele momento: atrás × e^(a·t); na frente × e^(b·t); empatado, os dois × e^(−c·t).
function blocos(lH, lA, s0, { a = 0, b = 0, c = 0 } = {}) {
  let P = new Float64Array(G * G); P[0] = 1;
  const p4 = u => { const e = Math.exp(-u), p1 = u * e, p2 = (u * u / 2) * e; return [e, p1, p2, Math.max(0, 1 - e - p1 - p2)]; };
  for (let k = 0; k < N; k++) {
    const t = (k + 0.5) / N, Q = new Float64Array(G * G);
    for (let x = 0; x < G; x++) for (let y = 0; y < G; y++) {
      const q = P[x * G + y]; if (q < 1e-13) continue;
      const D = s0 + x - y; let mh = 0, ma = 0;
      if (D < 0) { mh = a * t; ma = b * t; } else if (D > 0) { ma = a * t; mh = b * t; } else { mh = ma = -c * t; }
      const ph = p4((lH / N) * Math.exp(mh)), pa = p4((lA / N) * Math.exp(ma));
      for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) Q[Math.min(G - 1, x + i) * G + Math.min(G - 1, y + j)] += q * ph[i] * pa[j];
    }
    P = Q;
  }
  return P;
}
const poisson2 = (lH, lA) => { const a = pmf(lH, G - 1), b = pmf(lA, G - 1), P = new Float64Array(G * G); for (let x = 0; x < G; x++) for (let y = 0; y < G; y++) P[x * G + y] = a[x] * b[y]; return P; };
// Dixon e Coles (1997): τ nos quatro placares baixos
const dixonColes = (lH, lA, rho) => { const P = poisson2(lH, lA), t = [[1 - lH * lA * rho, 1 + lH * rho], [1 + lA * rho, 1 - rho]];
  for (let x = 0; x < 2; x++) for (let y = 0; y < 2; y++) P[x * G + y] *= Math.max(1e-9, t[x][y]); let s = 0; for (const v of P) s += v; for (let i = 0; i < P.length; i++) P[i] /= s; return P; };
// a ida de cada modelo: { tipo, par } → matriz do placar da ida
const IDA = {
  base: (l) => poisson2(l[0], l[1]),
  I1: (l, q) => blocos(l[0] * Math.exp(q.d), l[1] * Math.exp(q.d), 0, { c: q.c }),
  I2: (l, q) => blocos(l[0] * Math.exp(q.d), l[1] * Math.exp(q.d), 0, { a: q.a, c: q.c }),
  DC: (l, q) => dixonColes(l[0], l[1], q.rho),
  I3: (l, q) => blocos(l[0] * Math.exp(q.d), l[1] * Math.exp(q.d), 0, { a: q.a }),
};
const logvIda = (k, tipo, q) => S(k, x => Math.log(Math.max(1e-12, IDA[tipo](x.li, q)[Math.min(G - 1, x.gi[0]) * G + Math.min(G - 1, x.gi[1])])));
const logvVolta = (k, q) => S(k, x => Math.log(Math.max(1e-12, blocos(x.lv[0], x.lv[1], x.gi[1] - x.gi[0], q)[Math.min(G - 1, x.gv[0]) * G + Math.min(G - 1, x.gv[1])])));
function ajustar(f, nomes, ini) {
  let q = { ...ini }, best = f(q), passo = 0.2;
  while (passo > 0.005) { let m = false; for (const n of nomes) for (const sg of [1, -1]) { const t = { ...q, [n]: q[n] + sg * passo }, l = f(t); if (l > best + 1e-9) { best = l; q = t; m = true; } } if (!m) passo /= 2; }
  return { ...q, logv: best };
}
const PAR = {};
for (const a of [...TODOS, 'todos']) {
  const k = a === 'todos' ? X : X.filter(x => treinoDe(a).includes(x.ano)), l0 = logvIda(k, 'base', {});
  const I1 = ajustar(q => logvIda(k, 'I1', q), ['d', 'c'], { d: 0, c: 0 }), I2 = ajustar(q => logvIda(k, 'I2', q), ['d', 'c', 'a'], { d: 0, c: 0, a: 0 }), DC = ajustar(q => logvIda(k, 'DC', q), ['rho'], { rho: 0 });
  const D2 = ajustar(q => logvVolta(k, q), ['a', 'c'], { a: 0.3, b: 0, c: 0 }), aV = a === 'todos' ? VE.D1_todos.a : D1[a].a, I3 = ajustar(q => logvIda(k, 'I3', q), ['d'], { d: 0, a: aV });
  PAR[a] = { I1: { ...I1, ganho: I1.logv - l0 }, I2: { ...I2, ganho: I2.logv - l0 }, DC: { ...DC, ganho: DC.logv - l0 }, I3: { ...I3, ganho: I3.logv - l0 }, D2 };
}
saida.parametros = PAR;
p('\nParâmetros (cada ano com os outros; "todos" = 2022–2026, o que iria ao motor):');
for (const a of [...TODOS, 'todos']) { const q = PAR[a];
  p(`  ${String(a).padEnd(5)} I1: δ ${f3(q.I1.d)}, empatado ×e^(−${q.I1.c.toFixed(3)}·t) (no fim ×${Math.exp(-q.I1.c).toFixed(2)}), log-v +${q.I1.ganho.toFixed(1)} · I2: atrás ×e^(${q.I2.a.toFixed(3)}·t), empatado ×e^(−${q.I2.c.toFixed(3)}·t), +${q.I2.ganho.toFixed(1)} · DC: ρ ${f3(q.DC.rho)}, +${q.DC.ganho.toFixed(1)} · volta D2: atrás ×e^(${q.D2.a.toFixed(3)}·t), empatado ×e^(−${q.D2.c.toFixed(3)}·t) · I3: δ ${f3(q.I3.d)} com o a da volta ${q.I3.a.toFixed(3)}, +${q.I3.ganho.toFixed(1)}`); }

// ---------------------------------------------------------------- medidas
const resumo = (P, s0) => { let h = 0, d = 0, w = 0, pa = 0, pp = 0, pb = 0;
  for (let x = 0; x < G; x++) for (let y = 0; y < G; y++) { const q = P[x * G + y]; if (x > y) h += q; else if (x === y) d += q; else w += q; const t = s0 + x - y; if (t > 0) pa += q; else if (t === 0) pp += q; else pb += q; }
  const s = h + d + w; return { pH: h / s, pD: d / s, pA: w / s, casa: pa / s, pen: pp / s, fora: pb / s }; };
const reg = (q, real) => ({ pH: q[0], pD: q[1], pA: q[2], gc: real > 0 ? 1 : 0, gf: real < 0 ? 1 : 0 });
// modelo = { ida: tipo, volta: 'D1'|'D2' }
function medir(mod) {
  const ida = {}, volta = {}, inteiro = {};
  for (const a of TODOS) { ida[a] = []; volta[a] = []; inteiro[a] = [];
    const qi = mod.ida === 'base' ? {} : PAR[a][mod.ida], qv = mod.volta === 'D2' ? PAR[a].D2 : D1[a];
    for (const x of X.filter(z => z.ano === a)) {
      const Pi = IDA[mod.ida](x.li, qi), ri = resumo(Pi, 0); ida[a].push({ pH: ri.pH, pD: ri.pD, pA: ri.pA, gc: x.gi[0], gf: x.gi[1] });
      // na volta, dado o placar real da ida (pelo mandante da volta: vantagem = gols dele na ida − do outro)
      const s = x.gi[1] - x.gi[0], rv = resumo(blocos(x.lv[0], x.lv[1], s, qv), s); volta[a].push(reg([rv.casa, rv.pen, rv.fora], s + x.gv[0] - x.gv[1]));
      // antes da ida: o placar da ida pelo modelo e a volta (sem a ida na força) em cada vantagem possível
      const porS = {}; for (let i = 0; i < G; i++) for (let j = 0; j < G; j++) { const w = Pi[i * G + j]; if (w > 1e-8) porS[j - i] = (porS[j - i] || 0) + w; }
      let A = 0, P = 0, B = 0; for (const [k, w] of Object.entries(porS)) { const o = resumo(blocos(x.lv0[0], x.lv0[1], Number(k), qv), Number(k)); A += w * o.casa; P += w * o.pen; B += w * o.fora; }
      const t = A + P + B; inteiro[a].push(reg([A / t, P / t, B / t], (x.gi[1] + x.gv[0]) - (x.gi[0] + x.gv[1])));
    } }
  return { ida, volta, inteiro };
}
const MODS = { base: { ida: 'base', volta: 'D1' }, I1: { ida: 'I1', volta: 'D1' }, DC: { ida: 'DC', volta: 'D1' }, I2: { ida: 'I2', volta: 'D1' }, 'base+D2': { ida: 'base', volta: 'D2' }, 'I1+D2': { ida: 'I1', volta: 'D2' }, I3: { ida: 'I3', volta: 'D1' }, 'I3+D2': { ida: 'I3', volta: 'D2' } };
const M = Object.fromEntries(Object.entries(MODS).map(([k, m]) => [k, medir(m)]));

p('\nCalibração, previsto→real, 2022–2026 (cada ano com os parâmetros dos outros):');
for (const [nome, m] of Object.entries(M)) {
  const i = TODOS.flatMap(a => m.ida[a]), it = TODOS.flatMap(a => m.inteiro[a]), n = i.length;
  const o = { empates: [S(i, r => r.pD) / n, i.filter(r => r.gc === r.gf).length / n], vitoriaCasa: [S(i, r => r.pH) / n, i.filter(r => r.gc > r.gf).length / n], penaltis: [S(it, r => r.pD) / n, it.filter(r => !r.gc && !r.gf).length / n] };
  saida.calibracao[nome] = o;
  p(`  ${nome.padEnd(8)} ida: empates ${pc(o.empates[0])}→${pc(o.empates[1])}%, vitória do mandante ${pc(o.vitoriaCasa[0])}→${pc(o.vitoriaCasa[1])}% · confronto inteiro: pênaltis ${pc(o.penaltis[0])}→${pc(o.penaltis[1])}%`);
}
// placares baixos na ida: 0 a 0, 1 a 1, 1 a 0 e 0 a 1, previsto → real
{ const tab = {}; for (const nome of ['base', 'I1', 'DC', 'I2', 'I3']) { const m = MODS[nome], o = { '0-0': 0, '1-1': 0, '1-0': 0, '0-1': 0 };
    for (const a of TODOS) { const qi = m.ida === 'base' ? {} : PAR[a][m.ida]; for (const x of X.filter(z => z.ano === a)) { const P = IDA[m.ida](x.li, qi); o['0-0'] += P[0]; o['1-1'] += P[G + 1]; o['1-0'] += P[G]; o['0-1'] += P[1]; } }
    tab[nome] = Object.fromEntries(Object.entries(o).map(([k, v]) => [k, v / X.length])); }
  const real = { '0-0': X.filter(x => !x.gi[0] && !x.gi[1]).length / X.length, '1-1': X.filter(x => x.gi[0] === 1 && x.gi[1] === 1).length / X.length, '1-0': X.filter(x => x.gi[0] === 1 && !x.gi[1]).length / X.length, '0-1': X.filter(x => !x.gi[0] && x.gi[1] === 1).length / X.length };
  saida.placaresBaixos = { ...tab, real };
  p('  placares da ida (base · I1 · DC · I2 · I3 · real): ' + Object.keys(real).map(k => `${k} ${pc(tab.base[k])} · ${pc(tab.I1[k])} · ${pc(tab.DC[k])} · ${pc(tab.I2[k])} · ${pc(tab.I3[k])} · ${pc(real[k])}`).join(' | '));
}

p('\nRégua R1 (Brier; negativo = melhor):');
const comparar = (rot, c, b) => { const o = (saida.regua[rot] = {});
  for (const [k, n] of [['ida', 'jogos de ida'], ['volta', 'desfecho na volta'], ['inteiro', 'confronto inteiro']]) { const r = regraR1(M[c][k], M[b][k]); o[n] = { adota: r.adota, agregado: r.agregado, anos: r.anos, melhoram: r.melhoram, confirma: r.confirma, eceBase: r.eceBase, eceCand: r.eceCand }; p(`  ${rot.padEnd(14)} ` + linhaR1(n.padEnd(18), r)); } };
comparar('I1 × base', 'I1', 'base'); comparar('DC × base', 'DC', 'base'); comparar('I1 × DC', 'I1', 'DC'); comparar('I2 × I1', 'I2', 'I1');
comparar('D2 × D1 (base)', 'base+D2', 'base'); comparar('I1+D2 × I1', 'I1+D2', 'I1');
comparar('I2 × base', 'I2', 'base'); comparar('I3 × base', 'I3', 'base'); comparar('I3 × I2', 'I3', 'I2'); comparar('I3+D2 × I3', 'I3+D2', 'I3');
const bb = (R) => media(ANOS_ESCOLHA.flatMap(a => R[a].map(r => (r.pH - (r.gc > r.gf)) ** 2 + (r.pD - (r.gc === r.gf)) ** 2 + (r.pA - (r.gc < r.gf)) ** 2)));
p(`\nBrier da base, 2022–2025: idas ${bb(M.base.ida).toFixed(4)} · confronto inteiro ${bb(M.base.inteiro).toFixed(4)}`);

const R = saida.regua, passa = (k, c) => R[k][c].adota, naoPiora = k => R[k]['confronto inteiro'].agregado.media <= 0;
const v = saida.veredito = {
  I1: passa('I1 × base', 'jogos de ida') && naoPiora('I1 × base'),
  DC: passa('DC × base', 'jogos de ida') && naoPiora('DC × base'),
  DCvenceI1: R['I1 × DC']['jogos de ida'].agregado.lo > 0 && R['I1 × DC']['jogos de ida'].melhoram <= 1,
};
v.ida = v.I1 && !v.DCvenceI1 ? 'I1' : v.DC ? 'DC' : 'base';
v.D2 = v.ida === 'I1' ? passa('I1+D2 × I1', 'confronto inteiro') : passa('D2 × D1 (base)', 'confronto inteiro');
p(`\n→ pela regra: I1 ${v.I1 ? 'PASSA' : 'não passa'} · DC ${v.DC ? 'passa' : 'não passa'} (referência)${v.DCvenceI1 ? ' · DC vence I1' : ''} · ida no motor: ${v.ida} · D2 ${v.D2 ? 'PASSA' : 'não passa'}`);

fs.writeFileSync(path.join(RAIZ, 'eval/out/ida_empates.txt'), L.join('\n') + '\n');
fs.writeFileSync(path.join(RAIZ, 'eval/out/ida_empates.json'), JSON.stringify(saida, (k, x) => (typeof x === 'number' ? +x.toFixed(5) : x), 1) + '\n');
