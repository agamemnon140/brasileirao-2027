// Potes dos sorteios da Libertadores e da Sul-Americana de 2027 (14/12/2026): a posição de todos
// vem do ranking refeito dos jogos, conferido com a projeção da imprensa; na Sul-Americana, o
// pote de cada clube só se fecha depois da Fase 1, e a projeção traz a chance de cada um.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { montarEstado, umaTemporada } from '../engine/competicoes.mjs';

const ler = a => JSON.parse(fs.readFileSync(fileURLToPath(new URL(`../${a}`, import.meta.url)), 'utf8'));
const comps = ler('data/2027/competicoes.json').competicoes, C = Object.fromEntries(comps.map(c => [c.id, c]));
const estado = montarEstado({ clubes: ler('data/2027/clubes.json').clubes, P: ler('data/2027/parametros.json'), comps });

test('posição para os potes: o ranking refeito bate com a projeção da imprensa nos 50 primeiros, fora os títulos nacionais que ela não contava', () => {
  const proj = ler('data/2027/fontes/ranking_conmebol.json').ranking, O = { ...C.LIB.potes.ordem, ...C.SULA.potes.ordem };
  const difere = proj.map(([t], k) => [t, k + 1]).filter(([t, k]) => O[t] !== undefined && O[t] !== k).map(([t, k]) => `${t} ${k}→${O[t]}`);
  assert.deepEqual(difere, ['Universidad de Chile 41→42', 'Alianza Lima 42→41'], 'só o título peruano de 13/12 muda a ordem');
  // vaga sem dono: a posição do mais bem colocado dos candidatos
  const A = ler('data/2027/fontes/ranking_conmebol_ano_a_ano.json').clubes, pos = k => A.find(c => `${c.nome}|${c.pais}` === k).pos2027;
  const P = ler('data/2027/fontes/continentais_participantes.json').libertadores, vagas = [...P.grupos, ...P.fase2].filter(x => x.candidatos);
  assert.equal(vagas.length, 3);
  for (const x of vagas) assert.equal(C.LIB.potes.ordem[x.nome], Math.min(...x.candidatos.map(pos)), x.nome);
  // na Sul-Americana, quem nunca pontuou fica sem posição (e vai para trás, em ordem sorteada)
  assert.deepEqual(C.SULA.times.filter(t => !(t in C.SULA.potes.ordem)).sort(), ['Albion', 'Chile, 4ª vaga da Sul-Americana', 'Colômbia, 4ª vaga da Sul-Americana', 'Deportes La Serena', 'Deportes Limache', 'Instituto']);
  assert.ok(C.SULA.potes.ordem['LDU Quito'] === 9 && C.LIB.potes.ordem.Aucas === 114);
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
