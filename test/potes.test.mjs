// Potes dos sorteios da Libertadores e da Sul-Americana de 2027: a posição de todos vem do
// ranking refeito dos jogos, que fecha com o oficial de 14/12/2026; na Sul-Americana, o
// pote de cada clube só se fecha depois da Fase 1, e a projeção traz a chance de cada um.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { montarEstado, umaTemporada } from '../engine/competicoes.mjs';

const ler = a => JSON.parse(fs.readFileSync(fileURLToPath(new URL(`../${a}`, import.meta.url)), 'utf8'));
const comps = ler('data/2027/competicoes.json').competicoes, C = Object.fromEntries(comps.map(c => [c.id, c]));
const estado = montarEstado({ clubes: ler('data/2027/clubes.json').clubes, P: ler('data/2027/parametros.json'), comps });

test('posição para os potes: o ranking refeito é o oficial de 2027, nas 308 linhas (total e posição)', () => {
  const of = ler('data/2027/fontes/ranking_conmebol.json'), rc = ler('data/2027/fontes/ranking_conmebol_ano_a_ano.json'), por = new Map(rc.clubes.map(c => [`${c.nome}|${c.pais}`, c]));
  assert.equal(of.publicadoEm, '2026-12-14'); assert.equal(of.ranking.length, 308); assert.equal(rc.clubes.length, 308);
  assert.deepEqual(of.ranking.filter(([pos, t, p, total]) => { const c = por.get(`${t}|${p}`); return !c || c.pos2027 !== pos || Math.abs(c.total2027 - total) > 0.051; }), []);
  assert.deepEqual(rc.conferido2027, { publicadoEm: '2026-12-14', clubes: 308, conferem: 308 });
  // a lista oficial está em ordem, e quem empata divide a posição
  of.ranking.forEach(([pos, t, , total], i) => { if (i) { const a = of.ranking[i - 1]; assert.ok(total <= a[3], t); assert.equal(pos, total === a[3] ? a[0] : i + 1, t); } });
  // a posição de cada participante é a do ranking; sem posição, só quem nunca pontuou
  const O = { ...C.LIB.potes.ordem, ...C.SULA.potes.ordem };
  for (const [t, v] of Object.entries({ 'Palmeiras': 1, 'Atlético-MG': 5, 'LDU Quito': 9, 'Athletico-PR': 19, 'Santos': 24, 'Universidad Católica-CHI': 31, 'América de Cali': 33, 'Alianza Lima': 41, 'Universidad de Chile': 42, 'Independiente Santa Fe': 45, 'Bucaramanga': 95, 'Aucas': 114, 'Recoleta': 116, 'Cusco FC': 124, 'Everton de Viña del Mar': 128 })) assert.equal(O[t], v, t);
  assert.deepEqual(C.SULA.times.filter(t => !(t in O)).sort(), ['Albion', 'Deportes La Serena', 'Deportes Limache', 'Instituto']);
});

test('Sul-Americana: um clube de cada pote em cada grupo, e os quatro que caem na Fase 3 da Libertadores no pote 4', () => {
  const S = C.SULA;
  for (let seed = 1; seed <= 40; seed++) {
    const T = umaTemporada(S, estado, seed), ev = T.eventos;
    const potes = [1, 2, 3, 4].map(k => ev[`pote${k}`]);
    assert.ok(potes.every(p => p.length === 8), `semente ${seed}: oito por pote`);
    assert.deepEqual(potes.flat().sort(), T.grupos.flatMap(g => g.linhas.map(x => x.time)).sort());
    for (const g of T.grupos) for (const p of potes) assert.equal(g.linhas.filter(x => p.includes(x.time)).length, 1, `semente ${seed}, ${g.nome}`);
    // os 28 que não vêm da Libertadores: os potes de cima são os mais bem colocados
    const R = S.potes.ordem, pos = t => R[t] ?? Infinity, daLib = potes[3].filter(t => C.LIB.times.includes(t));
    assert.equal(daLib.length, 4, `semente ${seed}: os quatro da Libertadores no pote 4`);
    for (let k = 0; k < 2; k++) assert.ok(Math.max(...potes[k].map(pos)) <= Math.min(...potes[k + 1].map(pos)), `semente ${seed}: pote ${k + 1} antes do ${k + 2}`);
  }
});

test('projeção: a chance em cada pote da Sul-Americana soma a chance de jogar os grupos', () => {
  const L = ler('data/2027/projecao.json').competicoes.SULA.linhas;
  for (const l of L) { const s = [1, 2, 3, 4].reduce((a, k) => a + (l.ev[`pote${k}`] || 0), 0); assert.ok(Math.abs(s - (l.ev.grupos || 0)) < 0.05, l.time); }
  const de = t => L.find(l => l.time === t).ev;
  for (const t of ['Atlético-MG', 'São Paulo', 'Corinthians', 'Estudiantes', 'Lanús']) assert.equal(de(t).pote1, 100, t);
  assert.ok(de('LDU Quito').pote1 > 70 && Math.abs(de('LDU Quito').pote1 - de('LDU Quito').grupos) < 0.05, 'LDU: se passa da Fase 1, é cabeça');
  assert.ok(de('Instituto').pote4 > 90 && Math.abs(de('Athletico-PR').pote4 - de('Athletico-PR').grupos) < 0.05, 'sem ponto no ranking e quem desce da Libertadores: pote 4');
});
