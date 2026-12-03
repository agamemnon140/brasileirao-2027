// O replay de várias competições, reduzido a uma liga só, tem de ser o walk-forward do
// motor de 2026. O dourado vem do index.html do brasileiro-2026 (scripts/gerar_dourado_replay.cjs).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { replay, normalizadores, forcaSimetrica } from '../eval/lib/replay.mjs';
import { ajustar } from '../eval/lib/poisson.mjs';
import { mulberry32 } from '../engine/rng.mjs';
import { poissonRandom } from '../engine/core.mjs';

const D = JSON.parse(fs.readFileSync(new URL('./dourado/replay_2026A.json', import.meta.url), 'utf8'));

test('replay de uma liga reproduz os λ do motor de 2026 (Série A, 370 jogos)', () => {
  const clubes = Object.keys(D.sementes);
  const forca = { atk: Object.fromEntries(clubes.map(c => [c, D.sementes[c].atk])), def: Object.fromEntries(clubes.map(c => [c, D.sementes[c].def])) };
  const out = replay(D.jogos.map(g => ({ casa: g.c, fora: g.f, gc: g.gc, gf: g.gf })), forca, () => ({ ...D.lambdas, Ka: 1, Kd: 1, w: 1 }), { alpha: D.alpha });
  assert.equal(out.length, D.jogos.length);
  out.forEach((r, i) => { assert.ok(Math.abs(r.lC - D.jogos[i].lC) < 1e-9, `λ casa no jogo ${i}`); assert.ok(Math.abs(r.lF - D.jogos[i].lF) < 1e-9, `λ fora no jogo ${i}`); });
});

test('a escala global não muda a previsão da liga: força ×k com normalizadores da própria liga', () => {
  const clubes = Object.keys(D.sementes), k = 0.61;
  const forca = { atk: Object.fromEntries(clubes.map(c => [c, D.sementes[c].atk * k])), def: Object.fromEntries(clubes.map(c => [c, D.sementes[c].def / k])) };
  const K = normalizadores(clubes, forca);
  const out = replay(D.jogos.map(g => ({ casa: g.c, fora: g.f, gc: g.gc, gf: g.gf })), forca, () => ({ ...D.lambdas, ...K, w: 1 }), { alpha: D.alpha });
  out.forEach((r, i) => assert.ok(Math.abs(r.lC - D.jogos[i].lC) < 1e-9 && Math.abs(r.lF - D.jogos[i].lF) < 1e-9, `jogo ${i}`));
});

test('peso 0 não mexe na força; partida simétrica dá atk·def = 1', () => {
  const f = forcaSimetrica({ a: 0.2, b: -0.1 });
  assert.ok(Math.abs(f.atk.a * f.def.a - 1) < 1e-12);
  const antes = JSON.stringify(f);
  replay([{ casa: 'a', fora: 'b', gc: 3, gf: 0 }], f, () => ({ total: 2.5, pesoCasa: 0.6, w: 0 }));
  assert.equal(JSON.stringify(f), antes);
});

test('Poisson recupera degrau, mando e inclinação de dados simulados', () => {
  const rnd = mulberry32(7), n = 40, rho = Array.from({ length: n }, (_, i) => (i < 20 ? 0 : -0.4) + 0.3 * (rnd() - 0.5));
  const x = rho.map((r, i) => (i < 20 ? 0 : -0.4) === 0 ? r : r + 0.4); // parte contínua, conhecida
  const linhas = [];
  for (let rep = 0; rep < 6; rep++) for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    if (i === j) continue;
    const d = rho[i] - rho[j];
    // colunas: 0 mu, 1 mando, 2 degrau do grupo de baixo, 3 inclinação
    const xi = [[2, (i >= 20) - (j >= 20)], [3, x[i] - x[j]]];
    linhas.push({ y: poissonRandom(Math.exp(0.1 + 0.3 + d), rnd), x: [[0, 1], [1, 1], ...xi] });
    linhas.push({ y: poissonRandom(Math.exp(0.1 - d), rnd), x: [[0, 1], ...xi.map(([k, v]) => [k, -v])] });
  }
  const { b } = ajustar(linhas, 4);
  assert.ok(Math.abs(b[0] - 0.1) < 0.03 && Math.abs(b[1] - 0.3) < 0.03 && Math.abs(b[2] + 0.4) < 0.03 && Math.abs(b[3] - 1) < 0.1, JSON.stringify(b));
});

test('peso por lado: só o lado com peso muda, e muda igual ao jogo de peso inteiro', () => {
  const g = [{ casa: 'a', fora: 'b', gc: 2, gf: 1 }], ctx = { total: 2.4, pesoCasa: 0.6 };
  const cheio = forcaSimetrica({ a: 0.1, b: -0.2 }), meio = forcaSimetrica({ a: 0.1, b: -0.2 }), ini = forcaSimetrica({ a: 0.1, b: -0.2 });
  replay(g, cheio, () => ({ ...ctx, w: 1 })); replay(g, meio, () => ({ ...ctx, wCasa: 1, wFora: 0 }));
  assert.equal(meio.atk.a, cheio.atk.a); assert.equal(meio.def.a, cheio.def.a);
  assert.equal(meio.atk.b, ini.atk.b); assert.equal(meio.def.b, ini.def.b);
  assert.notEqual(cheio.atk.b, ini.atk.b);
});

test('régua R1: candidata igual à base não é adotada; candidata melhor em tudo é', async () => {
  const { regraR1 } = await import('../eval/lib/metricas.mjs');
  const rnd = mulberry32(3), anos = [2022, 2023, 2024, 2025, 2026];
  const base = Object.fromEntries(anos.map(a => [a, Array.from({ length: 300 }, () => { const r = rnd(); return { pH: 0.4, pD: 0.3, pA: 0.3, gc: r < 0.5 ? 1 : 0, gf: r < 0.5 ? 0 : r < 0.75 ? 0 : 1 }; })]));
  const melhor = Object.fromEntries(anos.map(a => [a, base[a].map(x => ({ ...x, pH: 0.5, pD: 0.25, pA: 0.25 }))]));
  assert.equal(regraR1(base, base).adota, false);
  const r = regraR1(melhor, base);
  assert.ok(r.adota && r.agregado.hi < 0 && r.melhoram === 4, JSON.stringify(r.agregado));
  assert.equal(regraR1(base, melhor).adota, false);
});
