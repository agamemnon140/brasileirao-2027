// O ranking da FIFA para o Mundial de Clubes de 2029 (14/12/2026): a regra, os pontos de 2025 e 2026
// refeitos dos jogos e a projeção ao fim de 2027 na visão de 2028.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { pontosMundialDaCampanha, faseMundial, MUNDIAL } from '../engine/rankingConmebol.mjs';

const perto = (v, alvo, tol, r) => assert.ok(Math.abs(v - alvo) <= tol, `${r}: ${v} ≠ ${alvo}`);
const ler = a => JSON.parse(fs.readFileSync(fileURLToPath(new URL(`../${a}`, import.meta.url)), 'utf8'));

test('regra da FIFA: 3 por vitória, 1 por empate, 3 por fase alcançada da fase de grupos à final; o título não soma fase', () => {
  assert.deepEqual(MUNDIAL, { fase: 3, vitoria: 3, empate: 1, vagasRanking: 2, porPais: 2 });
  const campeao = { grupos: true, oitavas: true, quartas: true, semi: true, final: true, campeao: true, v: 8, e: 3 };
  assert.equal(pontosMundialDaCampanha(campeao), 3 * 5 + 3 * 8 + 3, 'o Flamengo de 2025: 42');
  assert.equal(pontosMundialDaCampanha({ previa: true, eliminadoNaPrevia: true, v: 0, e: 0 }), 0, 'a fase preliminar não conta');
  assert.deepEqual([faseMundial(campeao), faseMundial({ grupos: true }), faseMundial({})], [6, 1, 0]);
});

test('2025 e 2026 refeitos dos jogos: batem com as tabelas publicadas para os de cima', () => {
  const L = ler('data/2027/base2028.json').conmebol.clubes, m = (n, p) => L.find(c => c.nome === n && c.pais === p).mundial;
  assert.deepEqual([m('Palmeiras', 'BRA').p25, m('Palmeiras', 'BRA').p26, m('Palmeiras', 'BRA').campeao], [46, 39, 2026]);
  assert.deepEqual([m('Flamengo', 'BRA').p25 + m('Flamengo', 'BRA').p26, m('Flamengo', 'BRA').campeao], [80, 2025]);
  assert.equal(m('Estudiantes', 'ARG').p25 + m('Estudiantes', 'ARG').p26, 62); assert.equal(m('LDU Quito', 'ECU').p25 + m('LDU Quito', 'ECU').p26, 61);
  assert.equal(m('Racing Club', 'ARG').p25, 35); assert.equal(m('Cerro Porteño', 'PAR').p25 + m('Cerro Porteño', 'PAR').p26, 34);
});

test('projeção fechada ao fim de 2028: campeões de 2025 e 2026 dentro, regra de 32 com limite por país, hipótese de 48 sem ele', () => {
  const W = ler('data/2027/projecao.json').ano2028.mundial;
  assert.deepEqual(W.classificados, [{ time: 'Flamengo', pais: 'BRA', ano: 2025 }, { time: 'Palmeiras', pais: 'BRA', ano: 2026 }]);
  assert.deepEqual(W.formatos, { 32: { vagas: 6, porPais: 2 }, 48: { vagas: 9, porPais: null } });
  for (const x of W.clubes.filter(c => c.pais === 'BRA')) {
    assert.equal(x.vaga['32'], 0, `${x.time}: com 32, o Brasil já tem dois campeões`);
    if (!x.classificado) assert.ok(x.dentro['32'] <= x.campeao27 + x.campeao28 + 0.01 && x.dentro['32'] >= Math.max(x.campeao27, x.campeao28) - 0.01, `${x.time}: com 32, brasileiro só entra campeão (de 2027, de 2028 ou dos dois)`);
  }
  for (const f of ['32', '48']) {
    perto(W.brasileiros[f].reduce((s, v) => s + v, 0), 100, 0.1, `brasileiros (${f})`);
    assert.equal(W.brasileiros[f][0] + W.brasileiros[f][1], 0, `${f}: Flamengo e Palmeiras sempre dentro`);
  }
  assert.equal(W.brasileiros['32'].slice(5).reduce((s, v) => s + v, 0), 0, 'com 32, no máximo quatro brasileiros (os quatro campeões)');
  assert.ok(W.clubes.some(x => x.pais === 'BRA' && x.vaga['48'] > 10), 'com 48, um brasileiro entra pelo ranking');
  for (const x of W.clubes) { assert.ok(x.vaga['48'] + 0.01 >= x.vaga['32'] - 0.5, `${x.time}: mais vagas, não menos chance`); assert.ok(x.dentro['32'] <= 100.001 && x.dentro['48'] <= 100.001); }
  const est = W.clubes.find(x => x.time === 'Estudiantes'); assert.ok(!est.joga2027 && est.p27 === 0 && est.joga28 > 0 && est.joga28 < 50, 'Estudiantes: fora da Libertadores de 2027, às vezes na de 2028');
  const idv = W.clubes.find(x => x.time === 'Independiente del Valle'); assert.ok(idv.joga2027 && idv.joga28 === 100 && idv.p28 > 0);
  for (const k of ['campeaoDe', 'campeaoDe28']) perto(Object.values(W[k]).reduce((s, v) => s + v, 0), 100, 0.1, k);
});
