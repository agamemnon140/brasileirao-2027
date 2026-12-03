// Rascunho: pesoCasa por serie, com e sem restricao de sentido unico na escada A->D.
// Jogo a jogo, 2022-2025, escolha sempre com um ano de fora. Nada e gravado no repo.
const path = require('path');
const RAIZ = process.argv[2];
const { loadEngine } = require(path.join(RAIZ, 'scripts', 'engine.cjs'));
const W = require(path.join(RAIZ, 'eval', 'lib', 'walkforward.cjs'));
const { carregar } = require(path.join(RAIZ, 'eval', 'hist', 'parametros.cjs'));
const E = loadEngine(['DEFAULT_CFG', 'initLeague', 'getML', 'calcL', 'updR']);
const cfg0 = E.DEFAULT_CFG;
const TOTAL = { A: 2.46, B: 2.13, C: 2.23, D: 2.31 }, SER = ['A', 'B', 'C', 'D'], ANOS = [2022, 2023, 2024, 2025];
const GRADE = []; for (let p = 54; p <= 68; p++) GRADE.push(p / 100);
const comCfg = (serie, m) => { const c = structuredClone(cfg0); Object.assign(c.lambdas[serie], m); return c; };
function prng(seed) { let s = seed >>> 0; return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const bj = p => (p.pH - p.oH) ** 2 + (p.pD - p.oD) ** 2 + (p.pA - p.oA) ** 2;

// D[serie][ano][p] = { b:[brier por jogo], h:[pH - oH por jogo] } ; 'vig' = config vigente
const D = {}, OBS = {};
for (const cel of carregar()) {
  const { ano, serie } = cel; (D[serie] = D[serie] || {})[ano] = {};
  const roda = cfg => cel.ligas.flatMap(l => W.aPreds(W.walkForward(E, l.times, cel.sementes.iguais, l.res, cfg, serie, cfg0.defaultAlpha, false), 0));
  for (const p of GRADE) { const ps = roda(comCfg(serie, { pesoCasa: p, total: TOTAL[serie] })); D[serie][ano][p] = { b: ps.map(bj), h: ps.map(x => x.pH - x.oH) }; }
  const pv = roda(cfg0); D[serie][ano].vig = { b: pv.map(bj), h: pv.map(x => x.pH - x.oH) };
  const todos = cel.ligas.flatMap(l => l.res); const o = OBS[serie] = OBS[serie] || { n: 0, m: 0, e: 0, gc: 0, gf: 0 };
  o.n += todos.length; o.m += todos.filter(r => r.gc > r.gf).length; o.e += todos.filter(r => r.gc === r.gf).length; o.gc += todos.reduce((a, r) => a + r.gc, 0); o.gf += todos.reduce((a, r) => a + r.gf, 0);
}
const soma = a => a.reduce((x, y) => x + y, 0);
const somaB = (serie, anos, p) => anos.reduce((a, y) => a + soma(D[serie][y][p].b), 0);
const nJ = (serie, anos) => anos.reduce((a, y) => a + D[serie][y][0.6].b.length, 0);
const f4 = x => x.toFixed(4), pp = x => (x >= 0 ? '+' : '') + (x * 100).toFixed(1);

console.log('== Observado 2022-2025 e config vigente');
for (const s of SER) { const o = OBS[s]; console.log(`  Serie ${s}: ${o.n} jogos | mandante vence ${(100 * o.m / o.n).toFixed(1)}% | empate ${(100 * o.e / o.n).toFixed(1)}% | fracao dos gols em casa ${(o.gc / (o.gc + o.gf)).toFixed(3)} | pesoCasa vigente ${cfg0.lambdas[s].pesoCasa}`); }

console.log('\n== Curva por serie, quatro anos juntos (Brier medio | vies de casa em pp)');
for (const s of SER) {
  const n = nJ(s, ANOS);
  const linha = GRADE.filter(p => Math.round(p * 100) % 2 === 0).map(p => `${p.toFixed(2)}: ${f4(somaB(s, ANOS, p) / n)} ${pp(ANOS.reduce((a, y) => a + soma(D[s][y][p].h), 0) / n)}`).join(' | ');
  const ot = GRADE.reduce((m, p) => somaB(s, ANOS, p) < somaB(s, ANOS, m) ? p : m, GRADE[0]);
  const porAno = ANOS.map(y => { const o = GRADE.reduce((m, p) => soma(D[s][y][p].b) < soma(D[s][y][m].b) ? p : m, GRADE[0]); return `${y}: ${o.toFixed(2)}`; }).join(', ');
  const zero = GRADE.reduce((m, p) => Math.abs(ANOS.reduce((a, y) => a + soma(D[s][y][p].h), 0)) < Math.abs(ANOS.reduce((a, y) => a + soma(D[s][y][m].h), 0)) ? p : m, GRADE[0]);
  console.log(`  Serie ${s}: otimo de Brier ${ot.toFixed(2)} (por ano: ${porAno}) | zera o vies em ${zero.toFixed(2)}\n     ${linha}`);
}

// ---- estrategias, cada uma devolve o vetor {A,B,C,D} que minimiza o Brier somado nos anos dados
const custo = (v, anos) => SER.reduce((a, s) => a + somaB(s, anos, v[s]), 0);
function melhor(anos, valido) {
  let best = null, bc = Infinity;
  for (const a of GRADE) for (const b of GRADE) for (const c of GRADE) for (const d of GRADE) {
    if (!valido(a, b, c, d)) continue;
    const v = { A: a, B: b, C: c, D: d }, k = custo(v, anos);
    if (k < bc - 1e-12) { bc = k; best = v; }
  }
  return best;
}
// pre-computa somas para acelerar
const cache = {}; const sB0 = somaB; 
const EST = {
  'unico':            (a, b, c, d) => a === b && b === c && c === d,
  'livre por serie':  () => true,
  'sobe na escada (A<=B<=C<=D)': (a, b, c, d) => a <= b && b <= c && c <= d,
  'desce na escada (A>=B>=C>=D)': (a, b, c, d) => a >= b && b >= c && c >= d,
  'A x resto (A<=B=C=D)': (a, b, c, d) => b === c && c === d && a <= b,
  'A, B, C=D (A<=B, C=D livre)': (a, b, c, d) => c === d,
};
// tabela de somas por (serie, conjunto de anos, p) para o brute force
const T = {}; const chave = anos => anos.join(',');
function prep(anos) { const k = chave(anos); if (T[k]) return; T[k] = {}; for (const s of SER) { T[k][s] = {}; for (const p of GRADE) T[k][s][p] = sB0(s, anos, p); } }
function melhorRapido(anos, valido) {
  prep(anos); const t = T[chave(anos)]; let best = null, bc = Infinity;
  for (const a of GRADE) for (const b of GRADE) for (const c of GRADE) for (const d of GRADE) {
    if (!valido(a, b, c, d)) continue;
    const k = t.A[a] + t.B[b] + t.C[c] + t.D[d];
    if (k < bc - 1e-12) { bc = k; best = { A: a, B: b, C: c, D: d }; }
  }
  return best;
}
const fmtV = v => SER.map(s => `${s} ${v[s].toFixed(2)}`).join(' · ');

console.log('\n== Ajuste nos quatro anos juntos (referencia; nao e teste)');
const TODOS = {};
for (const [nome, val] of Object.entries(EST)) { TODOS[nome] = melhorRapido(ANOS, val); const n = SER.reduce((a, s) => a + nJ(s, ANOS), 0); console.log(`  ${nome.padEnd(30)} ${fmtV(TODOS[nome])} | Brier ${f4(custo(TODOS[nome], ANOS) / n)}`); }

console.log('\n== Teste com um ano de fora (escolhe em tres anos, pontua no quarto)');
const fora = {};   // fora[nome] = { porCel: {serie|ano: [brier por jogo]}, vet: {ano: v} }
for (const [nome, val] of Object.entries(EST)) {
  fora[nome] = { porCel: {}, vet: {}, h: {} };
  for (const y of ANOS) {
    const v = melhorRapido(ANOS.filter(a => a !== y), val); fora[nome].vet[y] = v;
    for (const s of SER) { fora[nome].porCel[s + '|' + y] = D[s][y][v[s]].b; fora[nome].h[s + '|' + y] = D[s][y][v[s]].h; }
  }
}
fora.vigente = { porCel: {}, h: {}, vet: {} };
for (const y of ANOS) for (const s of SER) { fora.vigente.porCel[s + '|' + y] = D[s][y].vig.b; fora.vigente.h[s + '|' + y] = D[s][y].vig.h; }
const cels = SER.flatMap(s => ANOS.map(y => s + '|' + y));
function comparar(a, b) {   // a menos b, jogos fora da amostra
  let melhores = 0; const dif = [];
  for (const c of cels) { const xa = fora[a].porCel[c], xb = fora[b].porCel[c]; if (soma(xa) < soma(xb) - 1e-12) melhores++; for (let i = 0; i < xa.length; i++) dif.push(xa[i] - xb[i]); }
  const m = soma(dif) / dif.length, rnd = prng(7), bs = [];
  for (let k = 0; k < 1000; k++) { let t = 0; for (let i = 0; i < dif.length; i++) t += dif[Math.floor(rnd() * dif.length)]; bs.push(t / dif.length); }
  bs.sort((x, y) => x - y);
  return { m, lo: bs[25], hi: bs[975], melhores };
}
for (const nome of [...Object.keys(EST), 'vigente']) {
  const n = cels.reduce((a, c) => a + fora[nome].porCel[c].length, 0), br = cels.reduce((a, c) => a + soma(fora[nome].porCel[c]), 0) / n;
  const cu = nome === 'unico' ? null : comparar(nome, 'unico'), cv = nome === 'vigente' ? null : comparar(nome, 'vigente');
  const vies = SER.map(s => { const hs = ANOS.flatMap(y => fora[nome].h[s + '|' + y]); return `${s} ${pp(soma(hs) / hs.length)}`; }).join(' ');
  console.log(`  ${nome.padEnd(30)} Brier ${f4(br)}${cv ? ` | x vigente ${cv.m.toFixed(4)} [${cv.lo.toFixed(4)}; ${cv.hi.toFixed(4)}] ${cv.melhores}/16` : ''}${cu ? ` | x unico ${cu.m >= 0 ? '+' : ''}${cu.m.toFixed(4)} [${cu.lo.toFixed(4)}; ${cu.hi.toFixed(4)}] ${cu.melhores}/16` : ''}\n      vies de casa por serie (pp): ${vies}`);
  if (nome !== 'vigente') console.log('      escolhas por ano de fora: ' + ANOS.map(y => `${y}: ${fmtV(fora[nome].vet[y])}`).join(' || '));
}

// ---- 2026 como confirmacao: vetores ajustados em 2022-2025 aplicados a 2026 (semente do app)
{
  const SIMB = ['DEFAULT_CFG', 'initLeague', 'getML', 'calcL', 'updR', 'ufOfTeam', 'simMC', 'parseTab', 'calcClassif',
    'SA_NM', 'SA_RANKING', 'SA_TAB', 'SA_DATES', 'SB_NM', 'SB_RANKING', 'SB_TAB', 'SB_DATES', 'SC_NM', 'SC_RANKING', 'SC_TAB', 'SC_DATES',
    'SD_TIMES', 'SD_INFO', 'CB_TEAMS', 'CB_R32', 'CB_RES_IDA', 'CB_RES_VOLTA', 'CB_ELOS'];
  const E2 = loadEngine(SIMB), c0 = E2.DEFAULT_CFG;
  const dados = require(path.join(RAIZ, 'eval', 'lib', 'appdata.cjs')).load();
  const { contextos } = require(path.join(RAIZ, 'eval', 'poder.cjs'));
  const ctxs = contextos(E2, dados).filter(c => SER.includes(c.sk));
  const roda = (ctx, m) => { const cfg = m ? (() => { const c = structuredClone(c0); Object.assign(c.lambdas[ctx.sk], m); return c; })() : c0; const ge = t => (ctx.ranking[t] ? ctx.ranking[t].elo : 1500); return W.aPreds(W.walkForward(E2, ctx.times, ge, ctx.res, cfg, ctx.sk, c0.defaultAlpha, false), 0); };
  console.log('\n== 2026 (semente do app): vetores ajustados em 2022-2025');
  const base = {}; for (const ctx of ctxs) base[ctx.sk] = roda(ctx, { pesoCasa: TODOS['unico'].A, total: TOTAL[ctx.sk] });
  for (const nome of [...Object.keys(EST), 'vigente']) {
    let dif = [], tot = 0, n = 0; const vies = [];
    for (const ctx of ctxs) {
      const ps = nome === 'vigente' ? roda(ctx, null) : roda(ctx, { pesoCasa: TODOS[nome][ctx.sk], total: TOTAL[ctx.sk] });
      ps.forEach((p, i) => { dif.push(bj(p) - bj(base[ctx.sk][i])); tot += bj(p); n++; });
      vies.push(`${ctx.sk} ${pp(soma(ps.map(x => x.pH - x.oH)) / ps.length)}`);
    }
    const m = soma(dif) / dif.length, rnd = prng(11), bs = [];
    for (let k = 0; k < 1000; k++) { let t = 0; for (let i = 0; i < dif.length; i++) t += dif[Math.floor(rnd() * dif.length)]; bs.push(t / dif.length); }
    bs.sort((x, y) => x - y);
    console.log(`  ${nome.padEnd(30)} Brier ${f4(tot / n)} | x unico ${m >= 0 ? '+' : ''}${m.toFixed(4)} [${bs[25].toFixed(4)}; ${bs[975].toFixed(4)}] | vies de casa: ${vies.join(' ')}`);
  }
}
