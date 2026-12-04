// A visão de 2028: regras de vaga aplicadas às temporadas sorteadas de 2027.
import test from 'node:test';
import assert from 'node:assert/strict';
import { lerEntradas } from '../scripts/projecao.mjs';
import { projetar2028, vagasContinentais, carregado, pontosDaSerie, chaveDe, UFS } from '../engine/ano2028.mjs';

const E = lerEntradas(), R = projetar2028(E, { nS: 400, seed: 7 });
const soma = (l, k = 'p') => l.reduce((a, x) => a + x[k], 0) / 100, perto = (v, alvo, tol, r) => assert.ok(Math.abs(v - alvo) <= tol, `${r}: ${v} ≠ ${alvo}`);

test('vagas continentais: a regra reproduz o que valeu de 2026 para 2027, ganhe quem ganhar a Copa do Brasil', () => {
  const A = ['Flamengo', 'Palmeiras', 'Cruzeiro', 'Fluminense', 'Bahia', 'Athletico-PR', 'Santos', 'Red Bull Bragantino', 'Vasco', 'Atlético-MG', 'São Paulo', 'Corinthians', 'Coritiba', 'Vitória', 'Grêmio', 'Mirassol', 'Botafogo', 'Internacional', 'Remo', 'Chapecoense'];
  const i = t => A.indexOf(t), nomes = v => ({ grupos: v.grupos.map(x => A[x]).sort(), pre: v.pre.map(x => A[x]).sort(), sula: v.sula.map(x => A[x]) });
  const base = { ordemA: A.map((_, k) => k), naSerieA: k => k < 16, campeoes: [i('Palmeiras'), -1] }; // Palmeiras campeão da Libertadores; Boca, da Sul-Americana
  const esperado = { grupos: ['Bahia', 'Cruzeiro', 'Flamengo', 'Fluminense', 'Grêmio', 'Palmeiras'], pre: ['Athletico-PR', 'Santos'], sula: ['Red Bull Bragantino', 'Vasco', 'Atlético-MG', 'São Paulo', 'Corinthians', 'Coritiba'] };
  assert.deepEqual(nomes(vagasContinentais({ ...base, copa: [i('Grêmio'), i('Palmeiras')] })), esperado, 'Grêmio campeão');
  assert.deepEqual(nomes(vagasContinentais({ ...base, copa: [i('Palmeiras'), i('Grêmio')] })), esperado, 'Palmeiras campeão: a vaga de grupos passa ao vice');
  // sem campeão continental brasileiro: sete vagas; finalista rebaixado não entra e a vaga volta ao Brasileiro
  const s = nomes(vagasContinentais({ ordemA: base.ordemA, naSerieA: base.naSerieA, campeoes: [-1, -1], copa: [i('Botafogo'), i('Vasco')] }));
  assert.deepEqual(s, { grupos: ['Cruzeiro', 'Flamengo', 'Fluminense', 'Palmeiras', 'Vasco'], pre: ['Athletico-PR', 'Bahia'], sula: ['Santos', 'Red Bull Bragantino', 'Atlético-MG', 'São Paulo', 'Corinthians', 'Coritiba'] });
});

test('ranking: escala de pontos da CBF, o que vem dos anos anteriores e a chave de nomes', () => {
  assert.deepEqual([pontosDaSerie('A', 1), pontosDaSerie('A', 2), pontosDaSerie('B', 5), pontosDaSerie('D', 23), pontosDaSerie('D', 60)], [800, 640, 276, 51, 51]);
  // o que vale em 2028 sem contar 2027: 4·P26 + 3·P25 + 2·P24 + P23, exato
  assert.equal(carregado({ p23: 100, p24: 100, p25: 100, p26: 100 }), 1000);
  assert.equal(carregado({ p26: 51 }), 204, 'estreante: só 2026, com peso 4');
  assert.equal(carregado({ p23: 7, p24: 30, p25: 200, p26: 1000 }), 4000 + 600 + 60 + 7);
  assert.equal(chaveDe('Operário-MS', 'MS'), chaveDe('Operário', 'MS')); assert.notEqual(chaveDe('Operário', 'MS'), chaveDe('Operário', 'MT'));
  assert.equal(chaveDe('América-RN', 'RN'), 'america|RN');
});

test('2028 fecha: 20, 20, 28 e 96 clubes nas séries, 128 na Copa do Brasil, seis na Sul-Americana, sete a nove na Libertadores', () => {
  for (const [s, n] of [['A', 20], ['B', 20], ['C', 28], ['D', 96]]) perto(R.estados.reduce((a, e) => a + e[s], 0), n, 0.08, 'Série ' + s); // 27 valores arredondados
  assert.deepEqual(R.estados.map(e => e.uf), UFS);
  assert.deepEqual(['A', 'B', 'C', 'D'].map(s => R.estados.reduce((a, e) => a + e.em2027[s], 0)), [20, 20, 24, 96]);
  perto(soma(R.serieD) + R.semDono.serieD, 96, 0.02, 'Série D');
  perto(soma(R.serieD, 'caiu'), 2, 0.001, 'dois caem da Série C'); perto(soma(R.serieD, 'estadual') + R.semDono.serieD, 64, 0.02, '64 vagas das federações');
  for (const x of R.serieD) perto(x.caiu + x.estadual + x.fase3 + x.ranking, x.p, 0.03, x.time);
  perto(soma(R.sulAmericana), 6, 0.001, 'Sul-Americana');
  const lib = soma(R.libertadores); assert.ok(lib > 7.5 && lib < 8.4, 'Libertadores: ' + lib); perto(soma(R.libertadores, 'pre'), 2, 0.001, 'pré');
  perto(soma(R.copaDoBrasil) + R.semDono.copaDoBrasil, 128, 0.05, 'Copa do Brasil');
  perto(soma(R.copaDoBrasil, 'serieA'), 20, 0.001, 'Série A'); perto(soma(R.copaDoBrasil, 'estadual') + R.semDono.copaDoBrasil, 102, 0.001, 'estados'); perto(soma(R.copaDoBrasil, 'fase2'), 66, 0.001, '2ª fase');
  // ninguém vai às duas copas continentais, e ninguém joga a Série D estando nas Séries A a C de 2028
  for (const x of R.libertadores) { const s = R.sulAmericana.find(y => y.time === x.time); assert.ok(x.p + (s ? s.p : 0) <= 100.01, x.time); }
});

test('2028, o que a premissa "repete 2026" dá: campeões regionais, cotas dos estados e São Paulo pelo Paulistão simulado', () => {
  const cb = Object.fromEntries(R.copaDoBrasil.map(x => [x.time, x])), d = Object.fromEntries(R.serieD.map(x => [x.time, x]));
  for (const t of ['Paysandu', 'Anápolis', 'Avaí']) assert.equal(cb[t].p, 100, t + ': campeão regional de 2026 fora da Série A');
  // Copa do Nordeste: Vitória e Fortaleza estão na Série A; a vaga é deles só se caírem, senão é do Sport
  // (e do ABC, quarto de 2026, quando o Sport sobe para a Série A; o ABC também pode levar a vaga de campeão da Série C)
  { const v = cb.Sport.campeao + cb['Vitória'].campeao + cb.Fortaleza.campeao; assert.ok(v > 70 && v <= 100.01 && v + cb.ABC.campeao >= 99.9, 'vaga do Nordeste: ' + v); }
  assert.ok(cb.Sport.campeao > 30 && cb.Flamengo.serieA > 85 && cb.Flamengo.p === 100);
  // estado com cota 2 e fila estável: os dois primeiros da fila de 2026 entram quase sempre
  const sp = R.estados.find(e => e.uf === 'SP'), ac = R.estados.find(e => e.uf === 'AC');
  assert.ok(sp.D >= 4 && ac.D >= 2, 'cotas: SP 4, AC 2');
  // São Paulo: a vaga vem do Paulistão simulado, então mais de quatro clubes disputam, e a Copa Paulista de 2026 vale para o São José
  assert.ok(R.serieD.filter(x => x.uf === 'SP' && x.estadual > 1).length > 4);
  assert.ok(d['São José-SP'].p > 80);
  // quem cai da Série C entra pela primeira via; clube da Série A não aparece na Série D
  assert.ok(!d.Flamengo && R.serieD.filter(x => x.caiu > 0).every(x => E.clubes[x.time].serie === 'C'));
  // ranking: Flamengo e Palmeiras no alto, e a posição do meio dentro da faixa
  assert.deepEqual(R.ranking.slice(0, 2).map(x => x.time).sort(), ['Flamengo', 'Palmeiras']);
  for (const x of R.ranking.slice(0, 50)) assert.ok(x.p10 <= x.pos + 1 && x.p90 >= x.pos - 1 && x.pts > 0, x.time);
  // a base do ranking diz de onde veio e, enquanto a final da Copa do Brasil de 2026 não entra, quem a joga
  assert.equal(R.rankingBase.conferido.conferem, R.rankingBase.conferido.clubes);
  const F = E.base2028.finalDaCopa2026;
  if (F) { assert.deepEqual(R.rankingBase.finalDaCopa2026, F); assert.equal(F.finalistas.length, 2); perto(F.finalistas[0].pTitulo + F.finalistas[1].pTitulo, 1, 1e-9, 'chances da final'); }
  else assert.equal(R.rankingBase.finalDaCopa2026, null);
  assert.deepEqual(projetar2028(E, { nS: 30, seed: 5 }), projetar2028(E, { nS: 30, seed: 5 }), 'mesma semente, mesmo resultado');
});
