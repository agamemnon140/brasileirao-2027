// O Ranking de Clubes da Conmebol: a tabela de pontos, a conta refeita dos jogos contra o
// ranking publicado, a base de 2028 e os pontos de uma temporada sorteada.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { REGRA, HISTORICO, peso, pontosDaCampanha, historicoDaCampanha } from '../engine/rankingConmebol.mjs';
import { anoAAno, ligarOficial, performance, base2028, total2027 } from '../scripts/fontes/ranking_conmebol.mjs';
import { projetar2028, pontosConmebolDaTemporada } from '../engine/ano2028.mjs';
import { preparar, temporada } from '../engine/competicoes.mjs';
import { estadoDe, cfgDe, AJUSTES_PADRAO } from '../engine/projecao.mjs';
import { mulberry32 } from '../engine/rng.mjs';
import { lerEntradas } from '../scripts/projecao.mjs';

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const ler = rel => JSON.parse(fs.readFileSync(path.join(RAIZ, rel), 'utf8'));
const oficial = ler('data/2027/fontes/ranking_conmebol_2026_oficial.json'), gravado = ler('data/2027/fontes/ranking_conmebol_ano_a_ano.json');
const { clubes } = anoAAno(), linhas = ligarOficial(oficial, clubes);
const r1 = x => Math.round(x * 10) / 10, de = (nome, pais) => linhas.find(l => l.nome === nome && l.pais === pais);

test('tabela de pontos: fases cumulativas, título e vice não se somam, prévia a quem a joga, playoff e oitavas uma vez só', () => {
  // campeão da Libertadores com 8 vitórias e 1 empate (o Palmeiras de 2026): 100 + 100 + 200 + 300 + 1000 + 680
  assert.equal(pontosDaCampanha('lib', { grupos: true, oitavas: true, quartas: true, semi: true, final: true, campeao: true, v: 8, e: 1 }), 2380);
  assert.equal(pontosDaCampanha('lib', { grupos: true, oitavas: true, quartas: true, semi: true, final: true, v: 0, e: 0 }), 1200, 'vice');
  assert.equal(pontosDaCampanha('lib', { previa: true }), 25); assert.equal(pontosDaCampanha('lib', { previa: true, grupos: true }), 125, 'quem passa da prévia leva os 25');
  // terceiro do grupo da Libertadores que cai no playoff da Sul-Americana (o Nacional de 2026): 340 + 108
  assert.equal(pontosDaCampanha('lib', { grupos: true, v: 3, e: 0 }) + pontosDaCampanha('sula', { playoff: true, v: 1, e: 0 }), 448);
  assert.equal(pontosDaCampanha('sula', { grupos: true, playoff: true, oitavas: true, v: 0, e: 0 }), 120, 'playoff e oitavas: 60 uma vez');
  assert.equal(pontosDaCampanha('sula', { previa: true, oitavas: true, v: 1 }), 123, 'Santa Cruz de 2016');
  assert.equal(historicoDaCampanha('lib', { grupos: true, oitavas: true, quartas: true, semi: true, final: true, campeao: true, v: 8, e: 1 }), 100 + 30 + 68);
  assert.equal(historicoDaCampanha('sula', { previa: true, grupos: true, oitavas: true, v: 2, e: 1 }), 12, 'no histórico só ficam título, vice, semifinal, vitória e empate');
  for (const copa of ['lib', 'sula']) for (const k of ['campeao', 'vice', 'semi', 'vitoria', 'empate']) assert.ok(Math.abs(HISTORICO[copa][k] - REGRA[copa][k] / 10) < 1e-9, `${copa} ${k}: o histórico é um décimo`);
  assert.deepEqual([2027, 2026, 2018, 2017].map(a => peso(a, 2028)), [1, 0.9, 0.1, 0], 'pesos do ranking de 2028');
  assert.deepEqual([2025, 2016, 2015, 2026].map(a => peso(a, 2026)), [1, 0.1, 0, 0], 'pesos do ranking de 2026');
});

test('a performance de 2016 a 2025 refeita dos jogos fecha com a publicada no ranking de 2026, clube a clube', () => {
  assert.equal(linhas.length, 308);
  for (const [pos, nome, , h, p, t] of oficial.clubes) assert.ok(Math.abs(h + p - t) < 0.051, `${pos} ${nome}: histórico + performance = total`);
  const erradas = linhas.filter(l => Math.abs(r1(l.chave ? performance(clubes[l.chave], 2026) : 0) - l.performance) > 0.05);
  assert.deepEqual(erradas.map(l => l.nome), [], 'clubes que não fecham');
  const usados = new Set(linhas.map(l => l.chave).filter(Boolean));
  assert.deepEqual(Object.values(clubes).filter(c => !usados.has(c.chave) && performance(c, 2026) > 0.05).map(c => c.chave), [], 'clube dos jogos com pontos e sem linha oficial');
  assert.equal(gravado.conferido.conferem, 308); assert.equal(gravado.conferido.clubes, 308);
});

test('o ranking de 2027 refeito é o oficial de 14/12/2026, e a base de 2028 é a mesma conta um ano à frente', () => {
  const publicado = Object.fromEntries(ler('data/2027/fontes/ranking_conmebol.json').ranking.map(([, t, p, total]) => [`${t}|${p}`, total]));
  for (const l of linhas) assert.ok(Math.abs(total2027(l.chave ? clubes[l.chave] : null, l) - publicado[`${l.nome}|${l.pais}`]) < 0.051, l.nome);
  // título tardio: o do Santa Fe (16/12/2026) não está no ranking de 2027 e vale 22,5 na base de 2028
  const sf = de('Independiente Santa Fe', 'COL'), sem = structuredClone(clubes[sf.chave]); assert.equal(sem.anos[2026].tardio, 25); delete sem.anos[2026].tardio;
  assert.equal(r1(total2027(clubes[sf.chave], sf)), 1666.2); assert.equal(total2027(sem, sf), total2027(clubes[sf.chave], sf)); assert.ok(Math.abs(base2028(clubes[sf.chave], sf) - base2028(sem, sf) - 22.5) < 1e-9);
  const projecao = { 'Palmeiras|BRA': 10804.6, 'Flamengo|BRA': 9436.7, 'Boca Juniors|ARG': 8074.3, 'River Plate|ARG': 8025.8, 'Atlético Mineiro|BRA': 6202.7, 'Peñarol|URU': 5815.9, 'São Paulo|BRA': 5654.4,
    'Fluminense|BRA': 5508.8, 'LDU Quito|ECU': 5447, 'Nacional|URU': 5408.4, 'Grêmio|BRA': 3856.9, 'Internacional|BRA': 3922.8, 'Junior|COL': 2069, 'Talleres de Córdoba|ARG': 1275.5 };
  for (const [k, v] of Object.entries(projecao)) { const [nome, pais] = k.split('|'), l = de(nome, pais); assert.equal(r1(total2027(clubes[l.chave], l)), v, k); }
  assert.equal(gravado.clubes.find(c => c.nome === 'Grêmio').pos2027, 18, 'o Grêmio é o 18º de 2027');
  // a base de 2028 pela definição: histórico até 2017 mais 2018 a 2026 com os pesos de 2028
  for (const l of linhas.filter(x => x.chave).slice(0, 80)) {
    const c = clubes[l.chave], A = a => (c.anos[a] ? c.anos[a].lib + c.anos[a].sula + c.anos[a].local + (c.anos[a].tardio || 0) : 0);
    let direto = l.historico + (c.anos[2016]?.hist || 0) + (c.anos[2017]?.hist || 0);
    for (let a = 2018; a <= 2026; a++) direto += peso(a, 2028) * A(a);
    assert.ok(Math.abs(direto - base2028(c, l)) < 1e-6, `${l.nome}: ${direto} ≠ ${base2028(c, l)}`);
  }
  // o arquivo gravado é o que o script gera
  const g = Object.fromEntries(gravado.clubes.map(c => [`${c.nome}|${c.pais}`, c]));
  for (const l of linhas) assert.equal(g[`${l.nome}|${l.pais}`].base2028, Math.round(base2028(l.chave ? clubes[l.chave] : null, l) * 100) / 100, l.nome);
});

test('uma temporada sorteada: os pontos distribuídos fecham com a tabela, e quem desce para a Sul-Americana é quem caiu na Libertadores', () => {
  const E = lerEntradas(), C = Object.fromEntries(E.competicoes.map(c => [c.id, c])), estado = estadoDe(E, { ajustes: AJUSTES_PADRAO }), cfg = cfgDe(AJUSTES_PADRAO);
  const P = { LIB: preparar(C.LIB, estado, cfg), SULA: preparar(C.SULA, estado, cfg) };
  for (const seed of [1, 2, 3]) {
    const rnd = mulberry32(seed), rndD = mulberry32(seed + 99), L = temporada(P.LIB, rnd, rndD), S = temporada(P.SULA, rnd, rndD, false, L);
    // todo jogo dos grupos em diante distribui 80 pontos na Libertadores (vitória, ou dois empates) e 48 na Sul-Americana
    const todos = n => Int32Array.from({ length: n }, (_, i) => i), soma = v => v.reduce((a, x) => a + x, 0);
    const pl = new Float64Array(P.LIB.n), ps = new Float64Array(P.SULA.n);
    pontosConmebolDaTemporada('lib', L, todos(P.LIB.n), pl, new Uint8Array(P.LIB.n)); pontosConmebolDaTemporada('sula', S, todos(P.SULA.n), ps, new Uint8Array(P.SULA.n));
    assert.equal(soma(pl), 19 * 25 + 32 * 100 + 16 * 100 + 8 * 200 + 4 * 300 + 500 + 1000 + 125 * 80, `semente ${seed}: Libertadores`);
    assert.equal(soma(ps), 32 * 15 + 32 * 60 + 24 * 60 + 8 * 120 + 4 * 180 + 300 + 600 + 141 * 48, `semente ${seed}: Sul-Americana`);
    assert.ok(pl[L.ev.titulo[0]] >= 1700 && Math.max(...pl) === pl[L.ev.titulo[0]], 'o campeão é quem mais pontua');
    // os doze que descem: quatro da Fase 3 nos grupos, oito terceiros no playoff
    const m = P.SULA.deLib, desceG = L.desce.grupos.map(i => m[i]), desceP = L.desce.playoff.map(i => m[i]);
    for (const i of desceG) assert.ok(S.ev.grupos.includes(i), 'eliminado da Fase 3 nos grupos da Sul-Americana');
    for (const i of desceP) assert.ok(S.ev.playoff.includes(i), 'terceiro de grupo no playoff');
    const daLib = new Set(C.LIB.times.map((_, i) => m[i])), naSula = new Set([...S.ev.grupos, ...S.ev.playoff].filter(i => daLib.has(i)));
    assert.deepEqual([...naSula].sort((a, b) => a - b), [...desceG, ...desceP].sort((a, b) => a - b), 'ninguém mais da Libertadores joga a Sul-Americana');
    assert.ok(!naSula.has(m[L.ev.titulo[0]]), 'o campeão da Libertadores não joga a Sul-Americana');
  }
});

test('ranking da Conmebol de 2028 na visão: base, pontos de 2027 e posição de cada clube', () => {
  const E = lerEntradas(), Y = projetar2028(E, { nS: 300, seed: 11 }), K = Y.conmebol, de28 = t => K.clubes.find(x => x.time === t);
  assert.ok(K && K.clubes.length >= 100 && K.conferido.conferem === 308);
  assert.deepEqual(K.clubes.slice(0, 2).map(x => x.time), ['Palmeiras', 'Flamengo']);
  K.clubes.forEach((x, i) => { if (i) assert.ok(x.pts <= K.clubes[i - 1].pts, 'ordem pela média de pontos'); assert.ok(x.p10 <= x.p50 && x.p50 <= x.p90 && x.q[0] <= x.q[2], x.time); });
  // quem não joga as copas de 2027 fica na base (o campeão brasileiro pode levar 50); quem joga só sobe
  const inter = de28('Internacional'); assert.ok(!inter.joga && inter.pts >= inter.ja && inter.pts <= inter.ja + 50);
  const gremio = de28('Grêmio'); assert.equal(gremio.joga, 'LIB'); assert.equal(gremio.hoje, 18); assert.ok(gremio.pts > gremio.ja + 300 && gremio.q[0] >= gremio.ja + 100, 'fase de grupos garantida: ao menos 100 pontos');
  assert.equal(de28('Atlético-MG').joga, 'SULA'); assert.ok(de28('Boca Juniors').pais === 'ARG' && de28('Boca Juniors').joga === 'LIB');
  // a base bate com a fonte, e os novos entram com zero
  const base = Object.fromEntries(E.base2028.conmebol.clubes.map(c => [`${c.nome}|${c.pais}`, c]));
  for (const x of K.clubes) assert.equal(x.ja, Math.round(base[`${x.time}|${x.pais}`].base), x.time);
  assert.deepEqual(E.base2028.conmebol.novos.sort(), ['Albion', 'Deportes La Serena', 'Deportes Limache', 'Instituto']);
  for (const id of ['LIB', 'SULA']) for (const t of E.competicoes.find(c => c.id === id).times) if (!E.clubes[t].vaga) assert.ok(E.base2028.conmebol.clubes.some(c => c.app && c.nome === t), `${t} no ranking`);
  // quem não joga as copas só sobe pelo título nacional: no máximo 50 pontos
  const racing = de28('Racing Club'); assert.ok(!racing.joga && racing.pts >= racing.ja && racing.pts <= racing.ja + 50 && racing.q[2] <= racing.ja + 50 + 13);
});

test('campeões nacionais de 2027: chances por país, medidas fora da amostra, e o sorteio na visão de 2028', async () => {
  const { montar, ajustar, chances, MODELOS, ESCOLHA, PAISES, TITULOS_POR_ANO } = await import('../scripts/fontes/campeoes_nacionais.mjs');
  const M = ler('data/2027/fontes/campeoes_nacionais.json'), E = lerEntradas(), N = E.base2028.conmebol.nacionais;
  // os dados do ajuste: nove países, 2018 a 2026; todos os títulos de 2026, até o do Santa Fe (16/12)
  const { casos } = montar(ESCOLHA.decaimento);
  assert.equal(casos.length, 81); assert.equal(casos.reduce((s, c) => s + c.campeoes.length, 0), 98);
  const de26 = p => casos.find(c => c.ano === 2026 && c.pais === p), nome26 = p => de26(p).campeoes.map(i => de26(p).cand[i].k);
  assert.deepEqual(nome26('PER'), ['Alianza Lima|PER']); assert.deepEqual(nome26('BOL'), ['Always Ready|BOL']); assert.deepEqual(nome26('COL').sort(), ['Junior|COL', 'Santa Fe|COL']);
  const uru18 = casos.find(c => c.ano === 2018 && c.pais === 'URU'); assert.equal(uru18.cand[uru18.campeoes[0]].k, 'Peñarol|URU');
  // os coeficientes gravados são os do ajuste, e a força nas copas pesa a favor
  const w = ajustar(casos, MODELOS[ESCOLHA.modelo]), c = M.coeficientes;
  for (const [a, b] of [[w[0], c.forca], [w[1], c.nivel[1]], [w[2], c.nivel[2]], [w[3], c.nivel[3]], [w[4], c.outro]]) assert.ok(Math.abs(a - b) < 0.002, `${a} ≠ ${b}`);
  assert.ok(c.forca > 1 && c.nivel[3] < c.nivel[2] && c.nivel[2] < 0 && M.decaimentoPontos === ESCOLHA.decaimentoPontos);
  assert.ok(M.avaliacao.perda < M.avaliacao.todosIguais.perda - 0.4 && M.avaliacao.acerto > 0.25 && M.avaliacao.comTitulos >= M.avaliacao.perda, 'melhor que chance igual; títulos não melhoram');
  // pontos com desconto e histórico somados: melhor que a primeira versão, e o desconto escolhido está na faixa chata
  assert.ok(M.avaliacao.perda < M.avaliacao.anterior.perda - 0.03, 'melhor que √pontos e √histórico separados');
  const desc = Object.fromEntries(M.avaliacao.descontos.map(x => [x.desconto, x.perda]));
  assert.ok(Math.abs(desc[ESCOLHA.decaimentoPontos] - Math.min(...Object.values(desc))) < 0.005 && desc[1] > desc[ESCOLHA.decaimentoPontos] + 0.02, 'sem desconto é pior');
  // os pontos com desconto de cada clube: o ano passado inteiro, os anteriores cada vez menos
  const valle = uru18 && casos.find(k => k.ano === 2026 && k.pais === 'ECU').cand.find(k => k.k === 'Independiente del Valle|ECU');
  assert.ok(valle.d > valle.r * 0.7 && valle.d < valle.r * 1.6 && valle.h < 0.1, 'Independiente del Valle: força recente, quase sem histórico');
  for (const caso of casos.slice(0, 20)) { const { p, outro } = chances(caso.cand, MODELOS[ESCOLHA.modelo], w); assert.ok(Math.abs(p.reduce((s, v) => s + v, 0) + outro - 1) < 1e-9); }
  // 2027: os nove países, chances que somam 1 com o "outro", favoritos que fazem sentido
  assert.deepEqual(N.paises.map(x => x.pais), PAISES);
  for (const x of N.paises) {
    assert.equal(x.titulos, TITULOS_POR_ANO[x.pais]);
    assert.ok(Math.abs(x.cand.reduce((s, v) => s + v[1], 0) + x.outro - 1) < 1e-3 && x.outro > 0 && x.outro < 0.15, x.pais);
    for (const [nome] of x.cand) assert.ok(E.base2028.conmebol.clubes.some(k => k.nome === nome && k.pais === x.pais), `${nome} (${x.pais}) no ranking`);
    x.cand.forEach((v, i) => { if (i) assert.ok(v[1] <= x.cand[i - 1][1]); });
  }
  const de = p => N.paises.find(x => x.pais === p).cand.map(v => v[0]);
  assert.deepEqual(de('URU').slice(0, 2), ['Peñarol', 'Nacional-URU']); assert.deepEqual(de('PAR').slice(0, 3), ['Olimpia', 'Cerro Porteño', 'Libertad']);
  assert.ok(de('ECU').slice(0, 2).includes('Independiente del Valle') && N.paises.find(x => x.pais === 'ECU').cand.find(v => v[0] === 'Independiente del Valle')[1] > 0.18 && de('ARG').slice(0, 2).includes('River Plate') && de('ARG').slice(0, 2).includes('Boca Juniors'));
  // na visão: a chance de ser campeão no ano bate com a do modelo (um título) ou com 1 − (1 − p)² (dois)
  const Y = projetar2028(E, { nS: 4000, seed: 5 }), V = Y.conmebol.nacionais;
  for (const x of V.paises) { const m = N.paises.find(k => k.pais === x.pais), f = x.favoritos[0], p = m.cand[0][1], esperado = (x.titulos === 2 ? 1 - (1 - p) ** 2 : p) * 100;
    assert.equal(f.time, m.cand[0][0]); assert.ok(Math.abs(f.p - esperado) < 3.5, `${x.pais}: ${f.p} ≠ ${esperado}`); }
  assert.ok(V.avaliacao.titulos === 98 && V.modelo === ESCOLHA.modelo);
});
