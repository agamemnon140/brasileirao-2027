// Rascunho: calibracao JOGO A JOGO por quarto do campeonato, 2022-2025 e 2026,
// config vigente e candidata (pesoCasa 0,60 + total observado). Nada e gravado no repo.
const path = require('path');
const RAIZ = process.argv[2];
const { loadEngine } = require(path.join(RAIZ, 'scripts', 'engine.cjs'));
const W = require(path.join(RAIZ, 'eval', 'lib', 'walkforward.cjs'));
const M = require(path.join(RAIZ, 'eval', 'lib', 'metrics.cjs'));
const TOTAL = { A: 2.46, B: 2.13, C: 2.23, D: 2.31 };
const comCfg = (cfg0, serie, m) => { const c = structuredClone(cfg0); Object.assign(c.lambdas[serie], m); return c; };
function prng(seed) { let s = seed >>> 0; return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const quarto = (r, H) => Math.min(3, Math.floor(4 * (r - 1) / H));

// uma liga -> lista de jogos {q, serie, v:{pH,pD,pA}, c:{...}, b:{...}, oH,oD,oA}
function liga(E, cfg0, serie, times, ge, res, H) {
  const lv = W.walkForward(E, times, ge, res, cfg0, serie, cfg0.defaultAlpha, false);
  const lc = W.walkForward(E, times, ge, res, comCfg(cfg0, serie, { pesoCasa: 0.60, total: TOTAL[serie] }), serie, cfg0.defaultAlpha, false);
  const pv = W.aPreds(lv, 0), pcd = W.aPreds(lc, 0), pb = M.baselineWalkForward(pv);
  return lv.map((g, i) => ({ q: quarto(g.r, H), serie, v: pv[i], c: pcd[i], b: pb[i], oH: g.oH, oD: g.oD, oA: g.oA }));
}

const FX = [0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 1.01], ROT = ['0–10', '10–20', '20–30', '30–40', '40–50', '50–60', '60%+'];
const brier = (js, k) => js.reduce((a, j) => a + (j[k].pH - j.oH) ** 2 + (j[k].pD - j.oD) ** 2 + (j[k].pA - j.oA) ** 2, 0) / js.length;
function faixas(js, k) {
  const s = ROT.map(() => [0, 0, 0]);
  for (const j of js) for (const [p, o] of [[j[k].pH, j.oH], [j[k].pD, j.oD], [j[k].pA, j.oA]]) { let i = 0; while (p >= FX[i + 1]) i++; s[i][0]++; s[i][1] += p; s[i][2] += o; }
  return s;
}
function relatorio(tit, js) {
  console.log(`\n######## ${tit}: ${js.length} jogos`);
  const pp = x => (x >= 0 ? '+' : '') + (x * 100).toFixed(1), pc = x => (x * 100).toFixed(1);
  for (const k of ['v', 'c']) {
    console.log(`  --- ${k === 'v' ? 'config vigente' : 'candidata (pesoCasa 0,60 + total observado)'}`);
    for (const [rot, sel] of [['1o quarto', j => j.q === 0], ['2o quarto', j => j.q === 1], ['3o quarto', j => j.q === 2], ['4o quarto', j => j.q === 3], ['tudo', () => true]]) {
      const g = js.filter(sel); if (!g.length) continue;
      const n = g.length, bm = brier(g, k), bb = brier(g, 'b');
      const mH = g.reduce((a, j) => a + j[k].pH, 0) / n, oH = g.reduce((a, j) => a + j.oH, 0) / n, vH = g.reduce((a, j) => a + j[k].pH * (1 - j[k].pH), 0);
      const mD = g.reduce((a, j) => a + j[k].pD, 0) / n, oD = g.reduce((a, j) => a + j.oD, 0) / n, vD = g.reduce((a, j) => a + j[k].pD * (1 - j[k].pD), 0);
      const f = faixas(g, k), tot = f.reduce((a, x) => a + x[0], 0);
      const ece = f.reduce((a, x) => a + (x[0] ? x[0] / tot * Math.abs(x[2] / x[0] - x[1] / x[0]) : 0), 0);
      // bootstrap por jogo para o IC de cada faixa
      const rnd = prng(20261203), difs = ROT.map(() => []);
      for (let b = 0; b < 600; b++) { const am = []; for (let i = 0; i < n; i++) am.push(g[Math.floor(rnd() * n)]); faixas(am, k).forEach((x, i) => { if (x[0]) difs[i].push((x[2] - x[1]) / x[0]); }); }
      const linhaF = f.map((x, i) => { if (x[0] < 30) return null; const d = difs[i].sort((a, b) => a - b), lo = d[Math.floor(d.length * 0.025)], hi = d[Math.floor(d.length * 0.975)]; return `${ROT[i]}: ${pc(x[1] / x[0])}->${pc(x[2] / x[0])}${(lo > 0 || hi < 0) ? '*' : ''} (n${x[0]})`; }).filter(Boolean).join(' | ');
      console.log(`  ${rot.padEnd(9)} n ${String(n).padStart(4)} | Brier ${bm.toFixed(4)} x taxa-base ${bb.toFixed(4)} (habilidade ${pc(1 - bm / bb)}%) | ECE ${pc(ece)} pp | casa prev-obs ${pp(mH - oH)} (z ${((mH - oH) * n / Math.sqrt(vH)).toFixed(1)}) | empate ${pp(mD - oD)} (z ${((mD - oD) * n / Math.sqrt(vD)).toFixed(1)})`);
      console.log(`            ${linhaF}`);
    }
  }
}

// ---------- 2022-2025
{
  const E = loadEngine(['DEFAULT_CFG', 'initLeague', 'getML', 'calcL', 'updR']);
  const { carregar } = require(path.join(RAIZ, 'eval', 'hist', 'parametros.cjs'));
  const js = [];
  for (const cel of carregar()) for (const l of cel.ligas) js.push(...liga(E, E.DEFAULT_CFG, cel.serie, l.times, cel.sementes.iguais, l.res, l.H));
  relatorio('2022-2025, quatro series, semente "todos iguais"', js);
  for (const s of ['A', 'B', 'C', 'D']) relatorio('2022-2025 Serie ' + s, js.filter(j => j.serie === s));
}
// ---------- 2026
{
  const SIMB = ['DEFAULT_CFG', 'initLeague', 'getML', 'calcL', 'updR', 'ufOfTeam', 'simMC', 'parseTab', 'calcClassif',
    'SA_NM', 'SA_RANKING', 'SA_TAB', 'SA_DATES', 'SB_NM', 'SB_RANKING', 'SB_TAB', 'SB_DATES', 'SC_NM', 'SC_RANKING', 'SC_TAB', 'SC_DATES',
    'SD_TIMES', 'SD_INFO', 'CB_TEAMS', 'CB_R32', 'CB_RES_IDA', 'CB_RES_VOLTA', 'CB_ELOS'];
  const E = loadEngine(SIMB);
  const dados = require(path.join(RAIZ, 'eval', 'lib', 'appdata.cjs')).load();
  const { contextos } = require(path.join(RAIZ, 'eval', 'poder.cjs'));
  const js = [];
  for (const ctx of contextos(E, dados)) {
    if (!['A', 'B', 'C', 'D'].includes(ctx.sk)) continue;
    const ge = t => (ctx.ranking[t] ? ctx.ranking[t].elo : 1500);
    const H = ctx.res.reduce((m, r) => Math.max(m, r.r || 0), 0);
    js.push(...liga(E, E.DEFAULT_CFG, ctx.sk, ctx.times, ge, ctx.res, H));
  }
  relatorio('2026, quatro series, semente do app', js);
  for (const s of ['A', 'B']) relatorio('2026 Serie ' + s, js.filter(j => j.serie === s));
}
