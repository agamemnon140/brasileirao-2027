// O porteiro: quais competições ler hoje, só pelo calendário e pelos placares já guardados.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { oQueLer, hojeEmSaoPaulo } from '../scripts/porteiro.mjs';
import { ESTADUAIS_SIMULADOS } from '../scripts/compor2027.mjs';

// Os estaduais lidos das fontes (competições do app desde 14 e 15/12/2026) ficam de fora: o porteiro
// deles tem o teste próprio em test/ingestao.test.mjs
const comps = JSON.parse(fs.readFileSync(fileURLToPath(new URL('../data/2027/competicoes.json', import.meta.url)), 'utf8')).competicoes.filter(c => !(c.id in ESTADUAIS_SIMULADOS))
  // as datas-base: o dia real de cada jogo muda conforme a CBF marca (data/2027/datas_cbf.json)
  .map(c => (c.id === 'CB' ? { ...c, tabela: c.tabela.map(j => ({ ...j, data: '2027-01-06' })) } : c));
const r1 = comps.find(c => c.id === 'A1').tabela.filter(j => j.rodada === 1), placar = j => ({ comp: 'A1', casa: j.casa, fora: j.fora, gc: 1, gf: 0 });
// a 1ª fase da Copa do Brasil (06/01) é o primeiro jogo de 2027 com data na tabela
const cb1 = comps.find(c => c.id === 'CB').tabela.map(j => ({ comp: 'CB', casa: j.casa, fora: j.fora, gc: 1, gf: 0 }));

test('sem jogo encerrado, nada a ler; no dia do jogo ainda não; no dia seguinte, só a competição que jogou', () => {
  assert.deepEqual(oQueLer(comps, [], '2026-12-03'), []);
  assert.deepEqual(oQueLer(comps, [], '2027-01-06'), [], 'a 1ª fase da Copa do Brasil é em 06/01: nesse dia ainda não acabou');
  assert.deepEqual(oQueLer(comps, [], '2027-01-07'), [{ comp: 'CB', devendo: 20, desde: '2027-01-06' }]);
  assert.deepEqual(oQueLer(comps, cb1, '2027-01-10'), [], 'a 1ª rodada do A1 é em 10/01: nesse dia ainda não acabou');
  assert.deepEqual(oQueLer(comps, cb1, '2027-01-11'), [{ comp: 'A1', devendo: 8, desde: '2027-01-10' }]);
  assert.deepEqual(oQueLer(comps, cb1, '2027-01-14').map(x => [x.comp, x.devendo]), [['A1', 16]]);
});

test('placar guardado quita o jogo; jogo adiado continua cobrando a leitura até o placar chegar', () => {
  assert.deepEqual(oQueLer(comps, [...cb1, ...r1.map(placar)], '2027-01-11'), []);
  assert.deepEqual(oQueLer(comps, [...cb1, ...r1.slice(1).map(placar)], '2027-01-12'), [{ comp: 'A1', devendo: 1, desde: '2027-01-10' }]);
  assert.deepEqual(oQueLer(comps, r1.slice(1).map(placar), '2027-02-01').find(x => x.comp === 'A1').desde, '2027-01-10');
  assert.deepEqual(oQueLer(comps, [...cb1, { ...placar(r1[0]), gc: null, gf: null }, ...r1.slice(1).map(placar)], '2027-01-11').map(x => x.devendo), [1], 'jogo sem placar não quita');
  assert.deepEqual(oQueLer(comps, cb1.slice(3), '2027-01-11').find(x => x.comp === 'CB'), { comp: 'CB', devendo: 3, desde: '2027-01-06' });
});

test('competição sem tabela nunca é lida, e o dia é o de São Paulo', () => {
  assert.ok(oQueLer(comps, [], '2027-12-31').every(x => comps.find(c => c.id === x.comp).tabela));
  assert.equal(hojeEmSaoPaulo(new Date('2027-01-11T02:30:00Z')), '2027-01-10', '23h30 de domingo em São Paulo ainda é dia 10');
  assert.equal(hojeEmSaoPaulo(new Date('2027-01-11T08:23:00Z')), '2027-01-11');
});
