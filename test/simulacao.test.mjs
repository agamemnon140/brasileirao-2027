// As peças de simulação de 2027 (engine/simulacao.mjs) contra o porte do motor de 2026
// (engine/liga.mjs) e contra casos feitos à mão.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { initLeague } from '../engine/core.mjs';
import { simLigaUma, computeCurrentAD } from '../engine/liga.mjs';
import { mulberry32 } from '../engine/rng.mjs';
import { novaCampanha, somarJogo, faseDeLiga, ordenar, confronto } from '../engine/simulacao.mjs';
import { rodizio, turnoEReturno, turnoUnico, sortearMandos } from '../engine/sorteio.mjs';

const L = JSON.parse(fs.readFileSync(fileURLToPath(new URL('./dourado/liga.json', import.meta.url)), 'utf8')).entradas;

// Série A de 2026 como o app de 2026 a tinha embutida, cortada numa rodada R em que todos os
// jogos até R têm placar: aí "aprender dentro da simulação" (2026) e "força pronta + placar
// fixo" (2027) têm de dar a MESMA tabela em cada simulação, com a mesma semente.
// Os jogos adiados da base (três da 4ª rodada) ganham um placar inventado, 1 × 1, só para a
// base ficar completa até a 18ª; vale igual para os dois lados da comparação.
const RES = [...L.res, ...L.tab.filter(j => j.rodada <= 18 && !L.res.some(r => r.c === j.casa && r.f === j.fora)).map(j => ({ c: j.casa, f: j.fora, gc: 1, gf: 1, r: j.rodada }))];
function paridade(R, nS) {
  const { times, elos, cfg, ml } = L, getElo = t => elos[t], idx = Object.fromEntries(times.map((t, i) => [t, i])), n = times.length;
  const tab = [...L.tab].sort((a, b) => a.rodada - b.rodada), res = RES.filter(r => r.r <= R);
  const lg = initLeague(times, getElo, cfg), ak = cfg.defaultAlpha;
  const atual = computeCurrentAD(times, getElo, res, cfg, ml.mc, ml.mf, ak);
  const jogos = tab.map(j => ({ c: idx[j.casa], f: idx[j.fora], r: j.rodada }));
  const fixos = tab.map(j => { const r = res.find(x => x.c === j.casa && x.f === j.fora); return r ? [r.gc, r.gf] : null; });
  const rndA = mulberry32(99), rndB = mulberry32(99);
  for (let s = 0; s < nS; s++) {
    const velho = simLigaUma({ times, getElo, tab, res, cfg, mc: ml.mc, mf: ml.mf, ak, lg, rnd: rndA });
    const at = Float64Array.from(times, t => atual.atk[t]), df = Float64Array.from(times, t => atual.def[t]);
    const T = faseDeLiga({ n, jogos, fixos, at, df, gols: { mc: ml.mc, mf: ml.mf }, sigma: cfg.drift, rodadaReal: R, rnd: rndB, T: novaCampanha(n) });
    for (const l of velho.cl) { const i = idx[l.time]; assert.deepEqual([T.P[i], T.V[i], T.SG[i], T.GP[i]], [l.P, l.V, l.SG, l.GP], `R=${R} sim ${s} ${l.time}`); }
  }
}
test('paridade com o motor de 2026: mesma tabela em cada simulação, antes da 1ª rodada e no meio do campeonato', () => {
  assert.equal(RES.filter(r => r.r <= 18).length, 180);
  paridade(0, 40);
  paridade(7, 40);
  paridade(18, 40);
});

test('rodízio: todo par uma vez, cada time uma vez por rodada; turno e returno espelha o mando', () => {
  for (const n of [4, 16, 20, 24]) {
    const times = Array.from({ length: n }, (_, i) => 't' + i), rod = rodizio(times);
    assert.equal(rod.length, n - 1);
    for (const jogos of rod) assert.equal(new Set(jogos.flat()).size, n);
    assert.equal(new Set(rod.flat().map(([a, b]) => [a, b].sort().join('|'))).size, n * (n - 1) / 2);
    const tr = turnoEReturno(times);
    assert.equal(new Set(tr.map(j => j.casa + '|' + j.fora)).size, n * (n - 1), 'todo par em cada casa');
    assert.equal(Math.max(...tr.map(j => j.rodada)), 2 * (n - 1));
    const mandos = Object.fromEntries(times.map(t => [t, 0])); tr.forEach(j => mandos[j.casa]++);
    assert.ok(times.every(t => mandos[t] === n - 1));
  }
});

test('mando sorteado: equilibrado (metade em casa) e 50/50 em cada confronto', () => {
  const times = Array.from({ length: 24 }, (_, i) => i), pares = turnoUnico(times).map(p => [p.a, p.b]), rnd = mulberry32(5), casa = new Array(pares.length).fill(0), N = 800;
  for (let s = 0; s < N; s++) {
    const m = sortearMandos(times, pares, rnd), em = new Array(24).fill(0);
    m.forEach(([c], k) => { em[c]++; if (c === pares[k][0]) casa[k]++; assert.deepEqual([...m[k]].sort((a, b) => a - b), [...pares[k]].sort((a, b) => a - b)); });
    assert.ok(em.every(v => v === 11 || v === 12), 'cada time manda 11 ou 12 dos 23 jogos');
  }
  for (const v of casa) assert.ok(Math.abs(v / N - 0.5) < 0.09, `mando de um confronto em ${(v / N * 100).toFixed(0)}%`);
});

test('desempate pelos jogos: saldo e gols pró decidem antes do confronto direto', () => {
  // 0: 1×0 e 0×0 contra 1, 0×1 e 0×0 contra 2 → 5 pts, 1 V, saldo 0. 1: 1×0 contra 2 e mais
  // dois empates e duas derrotas → 5 pts, 1 V, saldo −1: decide o saldo, com qualquer chave.
  const G = novaCampanha(3);
  somarJogo(G, 0, 1, 1, 0); somarJogo(G, 1, 0, 0, 0); somarJogo(G, 0, 2, 0, 1); somarJogo(G, 1, 2, 1, 0); somarJogo(G, 2, 1, 1, 0); somarJogo(G, 1, 2, 0, 0); somarJogo(G, 2, 0, 0, 0);
  assert.deepEqual([G.P[0], G.V[0], G.SG[0], G.P[1], G.V[1], G.SG[1]], [5, 1, 0, 5, 1, -1]);
  assert.equal(ordenar(G, [0, 1], 'cbf', [0.9, 0.1, 0])[0], 0);
  // 0 e 1 iguais em pontos, vitórias e saldo; 0 fez mais gols
  const V = novaCampanha(3);
  somarJogo(V, 0, 1, 1, 0); somarJogo(V, 1, 0, 2, 1); somarJogo(V, 0, 2, 1, 1); somarJogo(V, 1, 2, 0, 0);
  assert.deepEqual([V.P[0], V.V[0], V.SG[0], V.GP[0], V.P[1], V.V[1], V.SG[1], V.GP[1]], [4, 1, 0, 3, 4, 1, 0, 2]);
  assert.deepEqual(ordenar(V, [0, 1, 2], 'cbf', [0.9, 0.1, 0.5]).slice(0, 2), [0, 1]);
  // somarJogo guarda o confronto direto: pontos e gols de cada um contra o outro
  assert.deepEqual([V.hp[0 * 3 + 1], V.hp[1 * 3 + 0], V.hg[0 * 3 + 1], V.hg[1 * 3 + 0]], [3, 3, 2, 2]);
});

test('desempate, o que o confronto direto decide: dois clubes iguais em tudo; três empatados vão ao sorteio; a FPF não usa', () => {
  // por construção direta dos vetores que `ordenar` lê
  const U = novaCampanha(3), n = 3;
  U.P.set([10, 10, 3]); U.V.set([3, 3, 1]); U.SG.set([2, 2, -4]); U.GP.set([7, 7, 2]);
  U.hp[0 * n + 1] = 4; U.hp[1 * n + 0] = 1; U.hg[0 * n + 1] = 2; U.hg[1 * n + 0] = 1;
  assert.deepEqual(ordenar(U, [0, 1, 2], 'cbf', [0.9, 0.1, 0.5]), [0, 1, 2], 'cbf: o confronto direto passa na frente do sorteio');
  assert.deepEqual(ordenar(U, [0, 1, 2], 'sorteio', [0.9, 0.1, 0.5]), [1, 0, 2], 'FPF: direto ao sorteio');
  U.hp[0 * n + 1] = 3; U.hp[1 * n + 0] = 3; U.hg[0 * n + 1] = 3; U.hg[1 * n + 0] = 2;
  assert.deepEqual(ordenar(U, [0, 1, 2], 'cbf', [0.9, 0.1, 0.5]), [0, 1, 2], 'pontos iguais no confronto: decide o saldo do confronto');
  // três empatados em tudo: confronto direto não vale, decide o sorteio
  const W = novaCampanha(3);
  W.P.set([5, 5, 5]); W.V.set([1, 1, 1]); W.SG.set([0, 0, 0]); W.GP.set([4, 4, 4]); W.hp[0 * 3 + 1] = 6;
  assert.deepEqual(ordenar(W, [0, 1, 2], 'cbf', [0.9, 0.1, 0.5]), [1, 2, 0]);
});

test('mata-mata: jogo único na casa do melhor, ida e volta com a volta na casa do melhor, pênaltis no empate, placar real respeitado', () => {
  const at = Float64Array.of(1, 1), df = Float64Array.of(1, 1), gols = { mc: 1.4, mf: 1.0 }, rnd = mulberry32(8);
  let pen = 0, vm = 0;
  for (let s = 0; s < 4000; s++) {
    const u = confronto({ melhor: 0, pior: 1, tipo: 'unico', at, df, gols, rnd });
    assert.equal(u.jogos.length, 1); assert.equal(u.jogos[0].c, 0);
    if (u.penaltis) { pen++; assert.equal(u.jogos[0].gc, u.jogos[0].gf); } else assert.equal(u.vencedor, u.jogos[0].gc > u.jogos[0].gf ? 0 : 1);
    if (u.vencedor === 0) vm++;
    const iv = confronto({ melhor: 0, pior: 1, tipo: 'idaVolta', at, df, gols, rnd });
    assert.deepEqual(iv.jogos.map(j => j.c), [1, 0], 'o pior manda a ida');
  }
  assert.ok(pen / 4000 > 0.2 && pen / 4000 < 0.34, `empates em jogo único: ${(pen / 40).toFixed(1)}%`);
  assert.ok(vm / 4000 > 0.52 && vm / 4000 < 0.62, `mandante avança em ${(vm / 40).toFixed(1)}%`);
  const real = confronto({ melhor: 0, pior: 1, tipo: 'idaVolta', at, df, gols, rnd, reais: { ida: [1, 0], volta: [1, 0], penaltis: 'pior' } });
  assert.equal(real.penaltis, true); assert.equal(real.vencedor, 1); assert.ok(real.jogos.every(j => j.real));
  const T = novaCampanha(2);
  confronto({ melhor: 0, pior: 1, tipo: 'unico', at, df, gols, rnd, T, reais: { unico: [2, 2], penaltis: 'melhor' } });
  assert.deepEqual([T.P[0], T.P[1]], [1, 1], 'classificação nos pênaltis soma como empate na campanha');
});
