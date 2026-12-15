// A visão de 2028: regras de vaga aplicadas às temporadas sorteadas de 2027.
import test from 'node:test';
import assert from 'node:assert/strict';
import { lerEntradas } from '../scripts/projecao.mjs';
import { projetar2028, vagasContinentais, carregado, pontosDaSerie, chaveDe, UFS, ESTADUAL_SIMULADO } from '../engine/ano2028.mjs';

const E = lerEntradas(), R = projetar2028(E, { nS: 400, seed: 7 }), SIMULADAS = Object.keys(ESTADUAL_SIMULADO);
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
  perto(soma(R.serieD) + R.semDono.serieD + R.foraDaLista.serieD, 96, 0.02, 'Série D');
  perto(soma(R.serieD, 'caiu'), 2, 0.001, 'dois caem da Série C'); perto(soma(R.serieD, 'estadual') + R.semDono.serieD + R.foraDaLista.serieD, 64, 0.02, '64 vagas das federações');
  perto(R.serieDVagas.estadual.media, 64, 0.06, 'a vaga do clube de fora da lista conta como vaga do estado');
  for (const x of R.serieD) perto(x.caiu + x.estadual + x.fase3 + x.ranking, x.p, 0.03, x.time);
  perto(soma(R.sulAmericana), 6, 0.001, 'Sul-Americana');
  const lib = soma(R.libertadores); assert.ok(lib > 7.5 && lib < 8.4, 'Libertadores: ' + lib); perto(soma(R.libertadores, 'pre'), 2, 0.001, 'pré');
  perto(soma(R.copaDoBrasil) + R.semDono.copaDoBrasil + R.foraDaLista.copaDoBrasil, 128, 0.05, 'Copa do Brasil');
  perto(soma(R.copaDoBrasil, 'serieA'), 20, 0.001, 'Série A'); perto(soma(R.copaDoBrasil, 'estadual') + R.semDono.copaDoBrasil + R.foraDaLista.copaDoBrasil, 102, 0.006, 'estados'); // as vagas sem dono saem arredondadas a 0,01
  perto(soma(R.copaDoBrasil, 'fase2'), 62, 0.006, 'pulam a 1ª fase: 60 na 2ª e dois da Série B na 3ª (regulamento de 2027)');
  // ninguém vai às duas copas continentais, e ninguém joga a Série D estando nas Séries A a C de 2028
  for (const x of R.libertadores) { const s = R.sulAmericana.find(y => y.time === x.time); assert.ok(x.p + (s ? s.p : 0) <= 100.01, x.time); }
});

test('2028: campeões regionais (repetem 2026), cotas dos estados e São Paulo pelo Paulistão simulado', () => {
  const cb = Object.fromEntries(R.copaDoBrasil.map(x => [x.time, x])), d = Object.fromEntries(R.serieD.map(x => [x.time, x]));
  for (const t of ['Paysandu', 'Anápolis', 'Avaí']) assert.equal(cb[t].p, 100, t + ': campeão regional de 2026 fora da Série A');
  // Copa do Nordeste: Vitória e Fortaleza estão na Série A; a vaga é deles só se caírem, senão é do Sport
  // (e do ABC, quarto de 2026, quando o Sport sobe para a Série A; o ABC também pode levar a vaga de campeão da Série C)
  { const v = cb.Sport.campeao + cb['Vitória'].campeao + cb.Fortaleza.campeao; assert.ok(v > 70 && v <= 100.01 && v + cb.ABC.campeao >= 99.9, 'vaga do Nordeste: ' + v); }
  // Flamengo: pela Série A ou pelo Carioca, que desde 14/12/2026 é simulado (cair e ficar fora dos cinco no estadual é raro, não impossível)
  assert.ok(cb.Sport.campeao > 30 && cb.Flamengo.serieA > 85 && cb.Flamengo.p > 99);
  const sp = R.estados.find(e => e.uf === 'SP'), ac = R.estados.find(e => e.uf === 'AC');
  assert.ok(sp.D >= 4 && ac.D >= 2, 'cotas: SP 4, AC 2');
  // São Paulo: a vaga vem do Paulistão simulado, então mais de quatro clubes disputam; a Copa
  // Paulista de 2027 é sorteada (desde 14/12/2026), e o São José, campeão de 2026, não leva de novo
  assert.ok(R.serieD.filter(x => x.uf === 'SP' && x.estadual > 1).length > 4);
  assert.ok(d['São José-SP'].estadual < 20, 'São José-SP pela vaga do estado: ' + d['São José-SP'].estadual);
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

test('atalho dos estaduais (14/12/2026): classificação sorteada, posição e série contam, copas sorteadas, resultado de 2027 fixo', () => {
  // sem resultado de 2027, os 17 estados que não são simulados (dez são, desde 15/12/2026) são sorteados
  assert.equal(R.atalho.sorteados.length, 17); for (const u of SIMULADAS) assert.ok(!R.atalho.sorteados.includes(u), u);
  const d = Object.fromEntries(R.serieD.map(x => [x.time, x])), est = t => (d[t] ? d[t].estadual : 0);
  // a vaga do estado se espalha: no Pará, mais de quatro clubes com chance de verdade
  assert.ok(R.serieD.filter(x => x.uf === 'PA' && x.estadual > 10).length > 4);
  // a posição de 2026 conta: o primeiro fora das Séries A a C no Paraense de 2026 (Cametá, 3º, da Série D de 2027) contra o último (São Francisco, 12º, sem série)
  assert.ok(est('Cametá') > est('São Francisco-PA') + 5, `Cametá ${est('Cametá')} × São Francisco ${est('São Francisco-PA')}`);
  // copas estaduais: campeões mais "clube de fora" somam 100%, e o de fora vale um participante a mais
  for (const c of R.copasEstaduais) {
    const soma = c.campeoes.reduce((a, x) => a + x.p, 0) + c.fora; assert.ok(soma > 99.9 && soma <= 100.01, `${c.nome}: ${soma}`);
    perto(c.fora, 100 / (c.clubes + 1), 8, `${c.nome}: clube de fora`);
    // a vaga pela copa (14/12/2026): a da Copa do Brasil sempre tem dono; a da Série D só quando o campeão está livre
    const sD = c.campeoes.reduce((a, x) => a + x.d, 0) + c.foraD, sCB = c.campeoes.reduce((a, x) => a + x.cb, 0) + c.foraCB;
    assert.equal(c.campeoes.length, c.clubes, `${c.nome}: todos os clubes do sorteio`);
    perto(sCB, 100 * c.vagas.CB, 0.05, `${c.nome}: vaga na Copa do Brasil`);
    assert.ok(sD <= 100 * c.vagas.D + 0.01 && (!c.vagas.D || sD > 50), `${c.nome}: vaga na Série D ${sD}`);
    for (const x of c.campeoes) assert.ok(x.d <= x.p + 0.01, `${c.nome}, ${x.time}: só o campeão fica com a vaga da Série D`);
    perto(c.foraD, c.vagas.D ? c.fora : 0, 0.01, `${c.nome}: o de fora da lista sempre está livre`);
  }
  assert.ok(R.copasEstaduais.find(c => c.nome === 'Copa Paulista').vagas.D === 1 && R.copasEstaduais.find(c => c.nome === 'Copa Paulista').vagas.CB === 1, 'Copa Paulista: Série D e Copa do Brasil');
  assert.ok(R.copasEstaduais.some(c => c.nome === 'Copa Paulista') && R.copasEstaduais.some(c => c.nome === 'Copa FGF'), 'as copas da Copa do Brasil e as do molde da Série D');
  assert.ok(R.semDono.copaDoBrasil < 0.05 && R.semDono.serieD < 0.05, 'sem dono nos dados, quase nada: ' + JSON.stringify(R.semDono));
  assert.ok(R.foraDaLista.copaDoBrasil > 0.5 && R.foraDaLista.copaDoBrasil < 3 && R.foraDaLista.serieD > 0.2 && R.foraDaLista.serieD < 1.2, 'clube de fora da lista: ' + JSON.stringify(R.foraDaLista));
  // com o resultado de 2027, o estado sai do sorteio: a fila escrita à mão vale, e o lugar "@" da copa é sorteado
  const E2 = structuredClone(E), b = E2.base2028;
  b.estaduais2027 = { ...b.estaduais2027, repetem2026: b.estaduais2027.repetem2026.filter(u => u !== 'SE'), encerrados: ['SE'] };
  b.serieD.fila.SE = ['Guarany-SE', '@Copa do Governador'];
  const R2 = projetar2028(E2, { nS: 300, seed: 7 }), d2 = Object.fromEntries(R2.serieD.map(x => [x.time, x]));
  assert.ok(!R2.atalho.sorteados.includes('SE'));
  assert.ok(d2['Guarany-SE'].estadual > 80, 'Guarany, primeiro da fila escrita: ' + d2['Guarany-SE'].estadual);
  assert.ok((d2.Lagarto?.estadual || 0) < 20, 'Lagarto, fora da fila escrita, só pela Copa do Governador: ' + d2.Lagarto?.estadual);
});

test('estaduais de 2027 (14/12/2026, noite): a classificação inteira, com a Série A sorteada também', () => {
  assert.equal(R.estaduais2027.length, 27);
  for (const e of R.estaduais2027) {
    const t = e.clubes.reduce((a, c) => a + c.campeao, 0); perto(t, 100, 0.5, `${e.uf}: chance de título soma ${t}`);
    for (const c of e.clubes) perto(c.dist.reduce((a, v) => a + v, 0), 100, 0.5, `${e.uf}, ${c.time}: posições somam 100`);
  }
  const pe = R.estaduais2027.find(e => e.uf === 'PE'), sport = pe.clubes.find(c => c.time === 'Sport');
  assert.equal(pe.como, 'simulado'); assert.ok(sport.campeao > 10 && sport.campeao < 40, 'Sport, Náutico e Santa Cruz dividem o favoritismo no jogo a jogo: ' + sport.campeao);
  assert.ok(pe.clubes.filter(c => c.campeao >= 5).length >= 3, 'mais de um candidato ao título em Pernambuco');
  for (const u of SIMULADAS) assert.equal(R.estaduais2027.find(e => e.uf === u).como, 'simulado', u);
  // os simulados além de São Paulo: os participantes de 2027 (quem caiu em 2026 sai, quem subiu entra)
  for (const [u, id] of Object.entries(ESTADUAL_SIMULADO).filter(([u]) => u !== 'SP')) assert.deepEqual(R.estaduais2027.find(e => e.uf === u).clubes.map(c => c.time).sort(), [...E.competicoes.find(c => c.id === id).times].sort(), u);
  // o campeão de 2026 repete, na média dos 17 estados sorteados, perto do que se viu de 2022 a 2026 (46%)
  const rep = R.estaduais2027.filter(e => e.como === 'sorteado').map(e => e.clubes.find(c => c.pos2026 === 1).campeao);
  perto(rep.reduce((a, b) => a + b, 0) / rep.length, 46, 8, 'repetição do campeão');
  // sem Série A no estado, o sorteio é o do atalho e o favorito é o campeão de 2026 (Amapá: Santos-AP)
  const ap = R.estaduais2027.find(e => e.uf === 'AP'); assert.equal([...ap.clubes].sort((a, b) => b.campeao - a.campeao)[0].time, 'Santos-AP');
});

test('detalhe de 2028: a distribuição de clubes por estado, a faixa de pontos do ranking e o caminho até a Libertadores', () => {
  // estados: as chances de cada número de clubes somam 100% e dão a média publicada
  for (const e of R.estados) for (const s of 'ABCD') {
    const d = e.dist[s], total = d.p.reduce((a, b) => a + b, 0), media = d.p.reduce((a, v, k) => a + v * (d.de + k), 0) / 100;
    perto(total, 100, 0.2, `${e.uf} Série ${s}: soma`); perto(media, e[s], 0.03, `${e.uf} Série ${s}: média`);
    assert.ok(d.de >= 0 && d.p.length >= 1 && d.p[0] > 0 && d.p.at(-1) > 0, `${e.uf} Série ${s}: pontas sem zero`);
  }
  const sp = R.estados.find(e => e.uf === 'SP'), ac = R.estados.find(e => e.uf === 'AC');
  assert.ok(sp.dist.A.p.length >= 4 && sp.dist.A.de <= 6 && sp.dist.A.de + sp.dist.A.p.length - 1 >= 7, 'São Paulo: de 6 a 7 clubes na Série A estão na distribuição');
  assert.deepEqual(ac.dist.A, { de: 0, p: [100] }, 'Acre: nenhum clube na Série A em todas as temporadas');
  // ranking: sete quantis em ordem, nunca abaixo do que já está contado, e a média dentro da faixa
  for (const x of R.ranking) {
    assert.equal(x.q.length, 7); for (let k = 1; k < 7; k++) assert.ok(x.q[k] >= x.q[k - 1], x.time);
    assert.ok(x.q[0] >= x.ja - 5 && x.pts >= x.q[0] - 5 && x.pts <= x.q[6] + 5 && x.p10 <= x.p50 && x.p50 <= x.p90, x.time);
  }
  const fla = R.ranking.find(x => x.time === 'Flamengo'), acre = R.ranking.find(x => x.ja > 0 && x.serie === null);
  assert.ok(fla.q[5] - fla.q[1] > 1000 && fla.ja > 9000, 'Flamengo: a faixa de 2027 é larga e o que vem de trás é grande');
  assert.ok(acre.q[6] - acre.q[0] < 1500, 'clube fora das séries de 2027: a faixa é estreita');
  // Libertadores: os três caminhos somam a chance de ir
  for (const x of R.libertadores) perto(x.via.titulo + x.via.copa + x.via.brasileiro, x.p, 0.03, x.time);
  assert.ok(R.libertadores.find(x => x.time === 'Flamengo').via.brasileiro > R.libertadores.find(x => x.time === 'Flamengo').via.copa);
  const v = vagasContinentais({ ordemA: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12], naSerieA: () => true, campeoes: [3, -1], copa: [9, 0] });
  assert.deepEqual(v.via, { titulo: [3], copa: [9, 0], brasileiro: [1, 2, 4, 5, 6] }); assert.deepEqual([...v.grupos].sort(), [1, 2, 3, 4, 5, 9]); assert.deepEqual(v.pre, [0, 6]);
});
