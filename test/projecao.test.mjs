// O que a Action publica: a projeção, o arquivo de previsões e a série da Evolução têm de
// estar em dia com os dados e com o motor.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { lerEntradas, impressoes, lerPrevisoes, evolucaoDe } from '../scripts/projecao.mjs';
import { projetarCompeticao, composicao2028, colunasDe, valorDe, variacao, normalizarRegistro, comNumeros, N_SIMS, AJUSTES_PADRAO, cfgDe, mesmoModelo, VOLTAS } from '../engine/projecao.mjs';
import { voltaDe } from '../engine/competicoes.mjs';

const txt = rel => fs.readFileSync(fileURLToPath(new URL('../' + rel, import.meta.url)), 'utf8');
const E = lerEntradas(), proj = JSON.parse(txt('data/2027/projecao.json')), previsoes = lerPrevisoes(), comps = comNumeros(E.competicoes);

test('projecao.json está em dia: mesmas entradas, mesmo motor', () => {
  assert.deepEqual(proj.impressoes, impressoes(E), 'rode `node scripts/projetar.mjs --gravar`');
  assert.equal(proj.nS, N_SIMS);
  assert.deepEqual(Object.keys(proj.competicoes), comps.map(c => c.id));
});

test('refazer a simulação dá exatamente o que está publicado (Paulistão A1, 20 mil temporadas)', () => {
  assert.deepEqual(projetarCompeticao(E, 'A1'), proj.competicoes.A1);
});

test('arquivo de previsões: começa nas duas linhas do paulistao-2027, só cresce, e a última linha de cada competição é a projeção publicada', () => {
  assert.deepEqual(previsoes.slice(0, 2).map(x => [x.v, x.competicao, x.quando.slice(0, 10)]), [[1, 'A1', '2026-11-15'], [1, 'A2', '2026-11-15']]);
  for (let i = 1; i < previsoes.length; i++) assert.ok(previsoes[i].quando >= previsoes[i - 1].quando, 'ordem de data');
  for (const c of comps) {
    // a última linha tem os NÚMEROS publicados; a impressão pode ser mais velha, porque mexer
    // no motor sem mudar a previsão de uma competição não arquiva uma linha repetida
    const u = previsoes.filter(x => x.competicao === c.id).at(-1);
    for (const l of proj.competicoes[c.id].linhas) assert.deepEqual(u.times[l.time], { pts: l.pts, zonas: l.zonas, ev: l.ev, posF: l.posF }, `${c.id} ${l.time}`);
    assert.ok(u.config.premissas.length > 0 && u.config.partida.includes('fechamento'));
  }
});

test('evolucao.json está em dia e a linha antiga do Paulistão é lida no formato de hoje', () => {
  assert.equal(txt('data/2027/evolucao.json'), JSON.stringify(evolucaoDe(previsoes, E)) + '\n');
  const ev = JSON.parse(txt('data/2027/evolucao.json')).competicoes;
  assert.equal(ev.A1.length, 2); assert.ok(ev.A1[0].partida.includes('paulistao-2027'));
  const cols = colunasDe(comps.find(c => c.id === 'A1')), i = 1 + cols.findIndex(c => c.id === 'titulo');
  assert.equal(ev.A1[0].times.Palmeiras[i], 30.47, 'título do Palmeiras na projeção de 14/11');
  assert.equal(ev.A1[1].times.Palmeiras[i], proj.competicoes.A1.linhas.find(l => l.time === 'Palmeiras').ev.titulo);
  // Série A: a primeira previsão (incerteza solta) e a de 04/12, com a incerteza presa
  assert.equal(ev.A.length, 2);
  const daA = previsoes.filter(x => x.competicao === 'A');
  assert.deepEqual(daA.map(x => x.config.volta ?? 1), [1, 0.95]);
  assert.ok(daA[1].times.Palmeiras.zonas.rebaixado < daA[0].times.Palmeiras.zonas.rebaixado / 2, 'a queda do Palmeiras cai para menos da metade');
});

test('variação desde a previsão anterior: pontos percentuais por coluna', () => {
  const comp = comps.find(c => c.id === 'A1'), cols = colunasDe(comp), ant = normalizarRegistro(previsoes.filter(x => x.competicao === 'A1').at(-2));
  const v = variacao(proj.competicoes.A1, ant, cols), pal = proj.competicoes.A1.linhas.find(l => l.time === 'Palmeiras');
  assert.equal(v.desde, ant.quando);
  assert.equal(v.porTime.Palmeiras.titulo, +(pal.ev.titulo - 30.47).toFixed(2));
  assert.equal(v.porTime.Palmeiras.classificado, +(valorDe(pal, cols[0]) - ant.times.Palmeiras.zonas.classificado).toFixed(2));
  assert.equal(variacao(proj.competicoes.A, null, colunasDe(comps[0])), null);
});

test('2028: clube das Séries A a C soma 100% entre as séries; as séries fecham em 20, 20 e 28, com os seis que sobem da Série D', () => {
  const c = composicao2028(E, proj);
  for (const [t, x] of Object.entries(c.clubes)) { if (x.de === 'D') { assert.ok(x.A === 0 && x.B === 0 && x.D === 0 && x.C === proj.competicoes.D.linhas.find(l => l.time === t).ev.acesso, t); continue; } assert.ok(Math.abs(x.A + x.B + x.C + x.D - 100) < 0.05, t); }
  assert.ok(Math.abs(c.esperado.A - 20) < 0.02 && Math.abs(c.esperado.B - 20) < 0.02 && Math.abs(c.esperado.C - 28) < 0.06 && Math.abs(c.esperado.D - 2) < 0.02, JSON.stringify(c.esperado));
  assert.deepEqual(c.semDono, { C: 0, D: 94 });
  assert.ok(!c.clubes['Vaga em aberto (SC)'], 'vaga sem dono não entra na lista de 2028');
  assert.deepEqual(c.clubes['Portuguesa-SP'].caminhos.map(x => x[0]), ['sobe da Série D', 'não sobe: a vaga na Série D de 2028 depende do estadual']);
  assert.equal(c.clubes.Botafogo.de, 'B'); assert.ok(c.clubes.Botafogo.A > 40);
  assert.deepEqual(c.clubes.Flamengo.caminhos.map(x => x[0]), ['permanece na Série A', 'cai para a Série B']);
  assert.equal(c.series.A[0], 'Flamengo');
});

test('incerteza por competição (decisão de 04/12): presa nas Séries A, B e C, solta no resto; o ajuste da tela vale para todas', () => {
  assert.deepEqual(AJUSTES_PADRAO, { preset: 'conservador', drift: 15, volta: null }); assert.deepEqual(VOLTAS, [null, 1, 0.95]);
  assert.equal(cfgDe().volta, null); assert.equal(cfgDe({ preset: 'base', drift: 30, volta: 0.95 }).volta, 0.95); assert.equal(cfgDe({ preset: 'base', drift: 30 }).volta, null, 'ajuste guardado sem o campo');
  assert.ok(mesmoModelo({ preset: 'conservador', drift: 15 }) && mesmoModelo(AJUSTES_PADRAO) && !mesmoModelo({ ...AJUSTES_PADRAO, volta: 0.95 }) && !mesmoModelo({ ...AJUSTES_PADRAO, volta: 1 }) && !mesmoModelo({ ...AJUSTES_PADRAO, drift: 0 }));
  const E = lerEntradas(), C = Object.fromEntries(E.competicoes.map(c => [c.id, c])), cfg = cfgDe();
  assert.deepEqual(Object.keys(C).map(id => [id, voltaDe(C[id], cfg)]), [['A', 0.95], ['B', 0.95], ['C', 0.95], ['D', 1], ['CB', 1], ['LIB', 1], ['SULA', 1], ['A1', 1], ['A2', 1]]);
  assert.equal(voltaDe(C.A, cfgDe({ ...AJUSTES_PADRAO, volta: 1 })), 1); assert.equal(voltaDe(C.D, cfgDe({ ...AJUSTES_PADRAO, volta: 0.95 })), 0.95);
  const P = JSON.parse(fs.readFileSync(fileURLToPath(new URL('../data/2027/projecao.json', import.meta.url)), 'utf8'));
  assert.equal(P.ajustes.volta, null, 'a publicada usa a de cada competição');
  // Série A: a publicada (presa) contra a solta, que valeu até 04/12
  const presa = projetarCompeticao(E, 'A', { nS: 4000 }), solta = projetarCompeticao(E, 'A', { nS: 4000, ajustes: { ...AJUSTES_PADRAO, volta: 1 } });
  const l = (r, t) => r.linhas.find(x => x.time === t);
  for (const t of ['Flamengo', 'Palmeiras']) {
    assert.ok(l(presa, t).zonas.rebaixado < 0.6 * l(solta, t).zonas.rebaixado, `${t}: queda ${l(solta, t).zonas.rebaixado} → ${l(presa, t).zonas.rebaixado}`);
    assert.ok(l(presa, t).zonas.titulo > l(solta, t).zonas.titulo && l(presa, t).p90 - l(presa, t).p10 < l(solta, t).p90 - l(solta, t).p10, t);
  }
  assert.ok(l(P.competicoes.A, 'Palmeiras').zonas.rebaixado < 5 && l(P.competicoes.A, 'Flamengo').zonas.rebaixado < 3, 'publicada: favoritos com queda baixa');
  // o meio da tabela quase não muda: quem está na média continua com a mesma chance de cair
  assert.ok(Math.abs(l(presa, 'São Paulo').zonas.rebaixado - l(solta, 'São Paulo').zonas.rebaixado) < 2.5);
  // o último a se salvar sobe para perto do que os campeonatos reais mostram (41 a 44 pontos nos últimos cinco anos)
  const c16 = r => r.cortes.find(c => c.zona === 'rebaixado'); assert.equal(c16(solta).pos, 16); assert.ok(c16(presa).p50 > c16(solta).p50);
  // Série D e copas: a publicada é a solta, e o ajuste "solta em tudo" não muda nada nelas
  assert.deepEqual(projetarCompeticao(E, 'A1', { nS: 500 }).linhas.map(x => x.pts), projetarCompeticao(E, 'A1', { nS: 500, ajustes: { ...AJUSTES_PADRAO, volta: 1 } }).linhas.map(x => x.pts));
});
