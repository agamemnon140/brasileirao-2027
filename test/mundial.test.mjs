// O ranking da FIFA para o Mundial de Clubes de 2029 (14/12/2026): a regra, os pontos de 2025 e 2026
// refeitos dos jogos e a projeção ao fim de 2027 na visão de 2028.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { pontosMundialDaCampanha, faseMundial, MUNDIAL } from '../engine/rankingConmebol.mjs';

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

test('projeção ao fim de 2027: campeões de 2025 e 2026 dentro, brasileiro sem vaga pelo ranking, duas vagas por temporada', () => {
  const W = ler('data/2027/projecao.json').ano2028.mundial;
  assert.deepEqual(W.classificados, [{ time: 'Flamengo', pais: 'BRA', ano: 2025 }, { time: 'Palmeiras', pais: 'BRA', ano: 2026 }]);
  for (const x of W.clubes.filter(c => c.pais === 'BRA')) assert.equal(x.vaga, 0, `${x.time}: o Brasil já tem dois campeões`);
  // cada vaga vem arredondada a duas casas: a soma pode passar de 200 em até meio centésimo por clube
  const soma = W.clubes.reduce((s, x) => s + x.vaga, 0); assert.ok(soma > 195 && soma <= 200 + 0.005 * W.clubes.length, `duas vagas por temporada: ${soma}`);
  const est = W.clubes.find(x => x.time === 'Estudiantes'); assert.ok(est.vaga > 80 && !est.joga2027 && est.p27 === 0);
  assert.ok(Math.abs(Object.values(W.campeaoDe).reduce((s, v) => s + v, 0) - 100) < 0.1);
});
