// Gera test/dourado/replay_2026A.json: o walk-forward da Série A de 2026 feito pelo motor
// ORIGINAL (index.html do brasileiro-2026), jogo a jogo, com os λ de cada partida. O teste
// test/replay.test.mjs exige que eval/lib/replay.mjs, partindo dos mesmos atk/def, chegue
// aos mesmos λ. Uso (uma vez; o resultado fica versionado):
//
//   node scripts/gerar_dourado_replay.cjs /caminho/do/brasileiro-2026
const fs = require('fs'), path = require('path');
const R26 = path.resolve(process.argv[2] || '../brasileiro-2026');
const { loadEngine } = require(path.join(R26, 'scripts/engine.cjs'));
const W = require(path.join(R26, 'eval/lib/walkforward.cjs'));
const A = require(path.join(R26, 'eval/lib/appdata.cjs')).load();
const E = loadEngine(['DEFAULT_CFG', 'SA_RANKING', 'initLeague', 'getML', 'calcL', 'updR']);
const cfg = E.DEFAULT_CFG, times = Object.keys(E.SA_RANKING), ge = t => E.SA_RANKING[t].elo;
const lg = E.initLeague(times, ge, cfg);
const sementes = Object.fromEntries(times.map(t => [t, lg.initAD(ge(t))]));
const jogos = W.walkForward(E, times, ge, A.merged.A, cfg, 'A', cfg.defaultAlpha, false)
  .map(g => ({ r: g.r, c: g.c, f: g.f, gc: g.gc, gf: g.gf, lC: g.lC, lF: g.lF }));
const out = { origem: 'brasileiro-2026 index.html, Série A 2026, walkForward em modo ATK/DEF', lambdas: cfg.lambdas.A, alpha: cfg.alphas[cfg.defaultAlpha], sementes, jogos };
fs.writeFileSync(path.join(__dirname, '..', 'test', 'dourado', 'replay_2026A.json'), JSON.stringify(out) + '\n');
console.log(`${jogos.length} jogos, ${times.length} clubes, lambdas ${JSON.stringify(cfg.lambdas.A)}, alpha ${JSON.stringify(out.alpha)}`);
