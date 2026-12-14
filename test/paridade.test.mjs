// Paridade do núcleo com o motor original do brasileiro-2026.
//
// Os vetores em test/dourado/nucleo.json foram produzidos pelo motor ORIGINAL (no
// paulistao-2027, scripts/gerar_dourado.mjs). Este teste roda o porte sobre as mesmas
// entradas e exige igualdade a 1e-12. Se falhar, o núcleo deixou de ser o modelo que o
// eval/ do brasileiro-2026 mediu.

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

import * as M from '../engine/core.mjs';
import { mulberry32 } from '../engine/rng.mjs';
import { CFG_MODELO } from '../engine/config.mjs';

const N = JSON.parse(fs.readFileSync(fileURLToPath(new URL('./dourado/nucleo.json', import.meta.url)), 'utf8'));
const TOL = 1e-12;

function igual(obtido, esperado, caminho = '') {
  if (typeof esperado === 'number') {
    assert.equal(typeof obtido, 'number', `${caminho}: esperado número`);
    const d = Math.abs(obtido - esperado), esc = Math.max(1, Math.abs(esperado));
    assert.ok(d <= TOL * esc, `${caminho}: obtido ${obtido}, esperado ${esperado} (Δ ${d})`);
  } else if (Array.isArray(esperado)) {
    assert.ok(Array.isArray(obtido), `${caminho}: esperado array`);
    assert.equal(obtido.length, esperado.length, `${caminho}: tamanho`);
    esperado.forEach((e, k) => igual(obtido[k], e, `${caminho}[${k}]`));
  } else if (esperado && typeof esperado === 'object') {
    for (const k of Object.keys(esperado)) igual(obtido[k], esperado[k], `${caminho}.${k}`);
  } else {
    assert.equal(obtido, esperado, caminho);
  }
}

test('config do modelo é a do original (menos os lambdas por série)', () => {
  // `volta` é daqui (o drift que volta à força de partida): null deixa valer a de cada
  // competição; a paridade com o laço de 2026 é conferida com o passeio livre do original
  // `semObj` também é daqui: o app de 2026 no commit de referência é anterior ao ajuste (v4.98)
  // `voltaDoEstrangeiro` é da regra "a forma é do clube" (05/12/2026): 0,95 = preso, decisão do dono
  // `mataMata` é do confronto de ida e volta (14/12/2026; engine/mataMata.mjs): null = o do arquivo de parâmetros
  const { lambdas, ...resto } = N.cfg, { volta, semObj, voltaDoEstrangeiro, mataMata, ...modelo } = CFG_MODELO;
  assert.equal(volta, null); assert.equal(semObj, null); assert.equal(voltaDoEstrangeiro, 0.95); assert.equal(mataMata, null);
  assert.deepEqual(modelo, resto);
});

test('poissonProb, suavLog, calcProbs', () => {
  for (const c of N.poissonProb) igual(M.poissonProb(c.l, c.k), c.v, `poissonProb(${c.l},${c.k})`);
  for (const c of N.suavLog) igual(M.suavLog(c.s), c.v, `suavLog(${c.s})`);
  for (const c of N.calcProbs) igual(M.calcProbs(c.lC, c.lF), c.v, `calcProbs(${c.lC},${c.lF})`);
});

test('initLeague: média, spread e atk/def iniciais em quatro conjuntos de semente', () => {
  for (const c of N.initLeague) {
    const cfg = { ...N.cfg, ...c.extra };
    const times = Object.keys(c.elos);
    const lg = M.initLeague(times, t => c.elos[t], cfg);
    const rot = `initLeague[${c.conjunto}/${c.variacao}]`;
    igual({ mean: lg.mean, spread: lg.spread, aA: lg.aA, aD: lg.aD }, { mean: c.mean, spread: c.spread, aA: c.aA, aD: c.aD }, rot);
    for (const t of times) igual(lg.initAD(c.elos[t]), c.initAD[t], `${rot}.${t}`);
  }
});

test('calcL nos dois modos, incluindo os limites de corte', () => {
  for (const c of N.calcL) igual(M.calcL(...c.args), c.v, `calcL(${JSON.stringify(c.args)})`);
});

test('updR passo a passo, três presets, dois modos', () => {
  for (const c of N.updR) {
    const times = Object.keys(c.elos);
    const lg = M.initLeague(times, t => c.elos[t], N.cfg);
    const ml = M.mlDe(N.cfg.lambdas.A);
    const el = { ...c.elos }, at = {}, df = {};
    times.forEach(t => { const x = lg.initAD(c.elos[t]); at[t] = x.atk; df[t] = x.def; });
    c.jogos.forEach(([a, b, gc, gf], k) => {
      const { lC, lF } = M.calcL(at[a], df[a], at[b], df[b], el[a], el[b], ml.mc, ml.mf, N.cfg.homeAdv, c.eo, N.cfg.c0Log);
      M.updR(el, at, df, a, b, gc, gf, lC, lF, N.cfg, c.ak, c.eo);
      igual({ lC, lF, el, at, df }, c.passos[k], `updR[${c.ak}/eo=${c.eo}] passo ${k}`);
    });
  }
});

test('sorteios: mesma semente, mesma sequência (poissonRandom, boxMuller, applyDrift)', () => {
  for (const c of N.poissonRandom) {
    const rnd = mulberry32(c.seed);
    igual(Array.from({ length: c.v.length }, () => M.poissonRandom(c.l, rnd)), c.v, `poissonRandom(${c.l})`);
  }
  const rb = mulberry32(N.boxMuller.seed);
  igual(Array.from({ length: N.boxMuller.v.length }, () => M.boxMuller(rb)), N.boxMuller.v, 'boxMuller');
  for (const c of N.applyDrift) {
    const rnd = mulberry32(c.seed);
    const el = { ...c.antes.el }, at = { ...c.antes.at }, df = { ...c.antes.df };
    for (let r = 0; r < c.vezes; r++) M.applyDrift(c.times, el, at, df, c.sigma, rnd);
    igual({ el, at, df }, c.depois, `applyDrift(σ=${c.sigma})`);
  }
});
