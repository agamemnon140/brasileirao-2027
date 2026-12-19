// A composição de 2027 e os dados que o app carrega: gerados a partir dos jogos de 2026, em
// dia com o gerador, e conferidos contra o que a CBF e a imprensa publicaram.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { gerar, serializar, composicao, NOMES, ESTADUAIS_SIMULADOS } from '../scripts/compor2027.mjs';
import { rhoDePartida, memoriaDaSerieA } from '../engine/forca.mjs';

const ler = rel => JSON.parse(fs.readFileSync(fileURLToPath(new URL('../' + rel, import.meta.url)), 'utf8'));
const txt = rel => fs.readFileSync(fileURLToPath(new URL('../' + rel, import.meta.url)), 'utf8');
const G = gerar(), clubes = G.clubes.clubes, comps = Object.fromEntries(G.competicoes.competicoes.map(c => [c.id, c])), P = ler('data/2027/parametros.json');
const conjunto = (a, b, rotulo) => assert.deepEqual([...a].sort(), [...b].sort(), rotulo);

test('clubes.json e competicoes.json estão em dia com o gerador', () => {
  assert.equal(txt('data/2027/clubes.json'), serializar(G.clubes), 'rode `npm run compor`');
  assert.equal(txt('data/2027/competicoes.json'), serializar(G.competicoes), 'rode `npm run compor`');
  assert.equal(txt('data/2027/base2028.json'), serializar(G.base2028), 'rode `npm run compor`');
});

test('parametros.json é o fechamento (03/12/2026, refeito em 11/12 sem o degrau paulista da B e em 14/12 com o G4 de quatro anos; desde 15/12 é o ajuste W com os quatro estaduais), número por número', () => {
  const { _obs, ...p } = P;
  assert.deepEqual(p, ler('eval/out/consolidado.json').parametros2027);
});

test('Séries A, B e C de 2027: 20, 20 e 24 clubes, sem repetição, e quem subiu e caiu é quem a CBF publicou', () => {
  assert.deepEqual(['A', 'B', 'C'].map(s => comps[s].times.length), [20, 20, 24]);
  const todos = ['A', 'B', 'C'].flatMap(s => comps[s].times);
  assert.equal(new Set(todos).size, 64);
  const c = composicao(), n = ids => ids.map(i => NOMES[i]);
  conjunto(n(c.caiu.A), ['Botafogo', 'Internacional', 'Remo', 'Chapecoense'], 'caíram da A');
  conjunto(n(c.subiu.B), ['Novorizontino', 'Juventude', 'Vila Nova', 'Fortaleza'], 'subiram para a A');
  conjunto(n(c.caiu.B), ['Avaí', 'Londrina', 'América-MG', 'Ponte Preta'], 'caíram da B (imprensa, 11/2026)');
  conjunto(n(c.subiu.C), ['Maringá', 'Ferroviária', 'Santa Cruz', 'Inter de Limeira'], 'subiram para a B (CBF, 24/10/2026)');
  conjunto(n(c.subiu.D), ['ABC', 'ASA', 'Gama', 'Goiatuba', 'Nacional-AM', 'Uberlândia'], 'subiram para a C (CBF, 24/10/2026)');
  assert.deepEqual(c.caiu.C.map(i => c.B.nomes[i]), ['Itabaiana', 'Confiança'], 'caíram da C (CBF)');
  // a tabela final da Série A reconstruída é a publicada: Flamengo 82, Palmeiras 75, Cruzeiro 72, Chapecoense 25
  assert.deepEqual([c.tabelas.A[0], c.tabelas.A[1], c.tabelas.A[2], c.tabelas.A[19]].map(x => [NOMES[x.id] || c.B.nomes[x.id], x.P]), [['Flamengo', 82], ['Palmeiras', 75], ['Cruzeiro', 72], ['Chapecoense', 25]]);
});

test('situação de cada clube: série, de onde veio e G12', () => {
  for (const s of ['A', 'B', 'C']) for (const t of comps[s].times) assert.equal(clubes[t].serie, s, t);
  const tipos = s => comps[s].times.reduce((m, t) => ((m[clubes[t].tipo] = (m[clubes[t].tipo] || 0) + 1), m), {});
  assert.deepEqual(tipos('A'), { ficou: 16, subiu: 4 });
  assert.deepEqual(tipos('B'), { caiu: 4, ficou: 12, subiu: 4 });
  assert.deepEqual(tipos('C'), { caiu: 4, ficou: 14, subiu: 6 });
  conjunto(Object.keys(clubes).filter(t => clubes[t].g12), ['Flamengo', 'Fluminense', 'Vasco', 'Botafogo', 'São Paulo', 'Corinthians', 'Palmeiras', 'Santos', 'Grêmio', 'Internacional', 'Atlético-MG', 'Cruzeiro'], 'G12');
  // campanha de 2026 de quem ficou na Série A: soma zero (é desvio da média da liga), Flamengo no topo
  const devA = Object.values(clubes).filter(c => c.em2026?.serie === 'A').map(c => c.em2026.ppj);
  assert.equal(devA.length, 20);
  assert.ok(Math.abs(clubes.Flamengo.dev - (82 / 38 - devA.reduce((a, b) => a + b, 0) / 20)) < 1e-3);
  assert.ok(Object.values(clubes).every(c => c.tipo === 'ficou' || c.dev === 0), 'dev só para quem ficou');
});

test('força de partida: a regra dá os números do fechamento', () => {
  const rho = t => +rhoDePartida(clubes[t], P).rho.toFixed(3), r3 = x => +x.toFixed(3), D = P.degrau, A = P.serieA;
  // Série A, desde 14/12: campanha de 2026 e o bônus de Flamengo e Palmeiras; o G4 saiu (a memória pelo
  // intervalo entre os campeonatos chegou a entrar e saiu antes de ir ao ar)
  const mem = A.memoria;
  assert.equal(A.intervalo, undefined); assert.equal(memoriaDaSerieA(P), A.memoria);
  assert.equal(clubes.Flamengo.flaPal, true); assert.equal(clubes.Palmeiras.flaPal, true); assert.equal(clubes.Bahia.flaPal, undefined);
  for (const t of Object.keys(clubes)) assert.equal(clubes[t].g4, undefined, `${t}: o G4 saiu de clubes.json`);
  assert.equal(rho('Flamengo'), r3(mem * clubes.Flamengo.dev + A.flamengoPalmeiras));
  assert.equal(rho('Palmeiras'), r3(mem * clubes.Palmeiras.dev + A.flamengoPalmeiras));
  assert.equal(rho('Bahia'), r3(mem * clubes.Bahia.dev));
  assert.equal(rho('Atlético-MG'), 0, 'ficou na média da Série A de 2026; o G4 de 2023 não conta mais');
  assert.equal(rho('Fortaleza'), A.promovido, 'subiu da B');
  assert.equal(rho('Novorizontino'), A.promovido, 'subiu da B');
  assert.equal(rho('Botafogo'), r3(D.B + P.serieB.rebaixado + P.serieB.g12), 'G12 rebaixado: degrau da B, rebaixado e G12');
  assert.equal(rho('Remo'), r3(D.B + P.serieB.rebaixado));
  assert.equal(rho('Criciúma'), D.B, 'Série B sem ajuste');
  assert.equal(rho('Santa Cruz'), D.B, 'promovido à B não tem ajuste');
  assert.equal(rho('Avaí'), D.C, 'Série C: nenhum ajuste, nem para o rebaixado');
  assert.equal(rho('Botafogo-SP'), D.B, 'paulista da Série B: sem degrau paulista desde 11/12 (eval/paulistas_bc.mjs)');
  // desde 15/12/2026 (W, eval/estaduais_simples2.mjs): sem degrau paulista; SP leva o estado como os outros
  assert.equal(rho('Guarani'), D.C, 'paulista da Série C: só o degrau da série');
  assert.equal(rho('Portuguesa-SP'), r3(D.D + P.estado.SP), 'paulista da Série D');
  assert.equal(rho('Capivariano'), r3(D.D + P.serieD.estreante + P.estado.SP), 'paulista estreante na Série D');
  assert.equal(rho('Juventus'), r3(D.N + P.estado.SP), 'paulista sem série nacional');
  assert.equal(D.N, D.D, 'o sem série vale o degrau da Série D');
  assert.equal(P.paulista, undefined); assert.equal(P.estadual.semSerie, undefined);
  // o estado entra pela metade na Série D e em quem não tem série
  assert.equal(+rhoDePartida({ serie: 'D', tipo: 'caiu', uf: 'AC' }, P).rho.toFixed(3), r3(D.D + P.serieD.rebaixado + P.estado.AC));
  assert.equal(+rhoDePartida({ serie: null, tipo: null, uf: 'DF' }, P).rho.toFixed(3), r3(D.N + P.estado.DF));
  assert.equal(rhoDePartida({ serie: 'C', tipo: 'ficou', uf: 'AC', dev: 0.5 }, P).rho, D.C, 'estado e memória não entram na Série C');
  assert.equal(rhoDePartida({ serie: 'B', tipo: 'caiu', flaPal: true }, P).rho, r3(D.B + P.serieB.rebaixado), 'o bônus não entra fora da Série A');
  // os números do fechamento: G4 fora, memória e o bônus (desde 15/12, do ajuste W com os quatro estaduais)
  assert.deepEqual(A, { memoria: 0.147, flamengoPalmeiras: 0.225, promovido: -0.096 });
});

test('Paulistão A1: a tabela publicada é o sorteio, com 4 mandos para cada um e todo time uma vez por rodada', () => {
  const sorteio = ler('data/2027/fontes/a1_sorteio.json'), tab = comps.A1.tabela, par = (a, b) => [a, b].sort().join('|');
  conjunto(tab.map(j => par(j.casa, j.fora)), sorteio.confrontos.map(([a, b]) => par(a, b)), 'os 64 jogos da tabela são os 64 confrontos do sorteio');
  for (let r = 1; r <= 8; r++) assert.equal(new Set(tab.filter(j => j.rodada === r).flatMap(j => [j.casa, j.fora])).size, 16, `rodada ${r}`);
  for (const t of comps.A1.times) assert.equal(tab.filter(j => j.casa === t).length, 4, t);
  assert.deepEqual([tab[0].data, tab.at(-1).data], ['2027-01-10', '2027-02-14']);
  const pote = Object.fromEntries(Object.entries(sorteio.potes).flatMap(([p, ts]) => ts.map(t => [t, p])));
  for (const t of comps.A1.times) assert.equal(tab.filter(j => (j.casa === t || j.fora === t) && pote[j.casa] === pote[j.fora]).length, 3, `${t}: três jogos contra o próprio pote`);
  // quem joga o Paulistão e série nacional tem o mesmo nome nos dois lugares, e a série certa
  assert.deepEqual(['Palmeiras', 'Novorizontino', 'Botafogo-SP', 'Guarani', 'Portuguesa-SP', 'Juventus'].map(t => clubes[t].serie), ['A', 'A', 'B', 'C', 'D', null]);
  assert.deepEqual(['Ponte Preta', 'Inter de Limeira', 'XV de Piracicaba', 'Taubaté'].map(t => clubes[t].serie), ['C', 'B', 'D', null]);
  assert.equal(comps.A1.gols.descontoSerieA, P.descontoSerieANoPaulistao);
});

test('Paulistão A2: a tabela da FPF, turno único com 7 ou 8 mandos para cada um e todo time uma vez por rodada', () => {
  const tab = comps.A2.tabela, par = (a, b) => [a, b].sort().join('|');
  assert.equal(tab.length, 120);
  assert.equal(new Set(tab.map(j => par(j.casa, j.fora))).size, 120, 'cada confronto uma vez');
  for (let r = 1; r <= 15; r++) assert.equal(new Set(tab.filter(j => j.rodada === r).flatMap(j => [j.casa, j.fora])).size, 16, `rodada ${r}`);
  for (const t of comps.A2.times) assert.ok([7, 8].includes(tab.filter(j => j.casa === t).length), t);
  assert.deepEqual([tab[0].casa, tab[0].fora, tab[0].data, tab.at(-1).data], ['Monte Azul', 'São José-SP', '2027-01-17', '2027-03-20']);
});

test('Série A: a tabela básica da CBF, 380 jogos, returno espelhado, 9 ou 10 mandos por turno e as datas-base do calendário', () => {
  const tab = comps.A.tabela, chave = j => `${j.casa}|${j.fora}`, daRodada = r => tab.filter(j => j.rodada === r);
  assert.equal(tab.length, 380); assert.equal(new Set(tab.map(chave)).size, 380, 'cada par uma vez em cada casa');
  for (let r = 1; r <= 38; r++) assert.equal(new Set(daRodada(r).flatMap(j => [j.casa, j.fora])).size, 20, `rodada ${r}`);
  for (let r = 1; r <= 19; r++) assert.deepEqual(daRodada(r).map(chave).sort(), daRodada(r + 19).map(j => `${j.fora}|${j.casa}`).sort(), `rodadas ${r} e ${r + 19}`);
  for (const t of comps.A.times) assert.ok([9, 10].includes(tab.filter(j => j.casa === t && j.rodada <= 19).length), t);
  // as datas-base, na fonte; a tabela do app troca pelo dia que a CBF marca (data/2027/datas_cbf.json)
  assert.deepEqual(ler('data/2027/fontes/serie_a_tabela.json').rodadas.map(r => r.data), comps.A.datas.rodadas);
  const marcadas = ler('data/2027/datas_cbf.json').jogos.A || {};
  for (const j of tab) if (marcadas[chave(j)]) assert.equal(j.data, marcadas[chave(j)].data, chave(j)); else assert.equal(j.data, comps.A.datas.rodadas[j.rodada - 1], chave(j));
  // o jogo 330 está impresso como rodada 34 no PDF; é da 33
  assert.equal(tab.find(j => j.casa === 'Vila Nova' && j.fora === 'Novorizontino').rodada, 33);
  assert.deepEqual([chave(tab[0]), chave(tab.at(-1))], ['Fluminense|Mirassol', 'Fortaleza|São Paulo']);
});

// A Supercopa espera o placar da final da Copa do Brasil de 2026 nos dados da CBF.
const finalCB2026Pendente = ler('data/2027/fontes/ranking_ano_a_ano.json').pendencias.some(x => x.ano === 2026);

test('todas as vinte competições têm participantes (a Supercopa, depois da final da Copa do Brasil de 2026); o que é projeção de lista ou de sorteio está marcado', () => {
  assert.deepEqual(G.competicoes.competicoes.map(c => c.grupo), ['nacional', 'nacional', 'nacional', 'nacional', 'copas', 'copas', 'copas', 'copas', 'copas', ...Array(11).fill('estadual')]);
  for (const c of G.competicoes.competicoes) {
    if (c.id === 'SUPER' && finalCB2026Pendente) { assert.match(c.aguardando, /final da Copa do Brasil de 2026 \(Palmeiras × Grêmio\)/); continue; }
    assert.equal(c.aguardando, undefined, c.id); assert.equal(new Set(c.times).size, c.times.length, `${c.id}: clube repetido`); for (const t of c.times) assert.ok(clubes[t], `${c.id}: ${t} fora de clubes.json`);
  }
  assert.ok(comps.D.projetada.length > 40); for (const id of ['D', 'LIB', 'SULA']) assert.ok(comps[id].premissas.length >= 4, id);
  for (const id of ['A', 'B', 'C', 'CB', 'LIB', 'SULA', 'A1', 'A2', 'SUPER', 'RECOPA', ...Object.keys(ESTADUAIS_SIMULADOS)]) assert.equal(comps[id].projetada, undefined, id);
  assert.ok(comps.CB.premissas.length >= 4);
});

test('Carioca, Mineiro, Gaúcho e Paranaense: dois grupos de seis, 36 jogos entre os grupos, os números comuns dos estaduais (W, 15/12)', () => {
  const EJ = ler('data/2027/estaduais_jogos.json'), cruzados = Object.entries(ESTADUAIS_SIMULADOS).filter(([id]) => comps[id].formato === 'gruposCruzados');
  assert.deepEqual(cruzados.map(x => x[0]), ['CARIOCA', 'MINEIRO', 'GAUCHO', 'PARANAENSE']);
  for (const [id, uf] of cruzados) {
    const c = comps[id], [A, B] = c.grupos.map(g => new Set(g.times));
    assert.equal(c.uf, uf); assert.equal(c.formato, 'gruposCruzados'); assert.deepEqual(c.grupos.map(g => [g.id, g.times.length]), [['A', 6], ['B', 6]]);
    assert.deepEqual(c.times, EJ.competicoes[id].participantes, `${id}: participantes como as fontes listam`);
    for (const t of c.times) { assert.equal(clubes[t].uf, uf, `${id}: ${t}`); assert.ok(A.has(t) !== B.has(t), `${id}: ${t} num grupo só`); }
    assert.equal(c.tabela.length, 36); assert.ok(c.tabela.every(j => A.has(j.casa) !== A.has(j.fora)), `${id}: todo jogo da 1ª fase é entre os grupos`);
    assert.equal(new Set(c.tabela.map(j => [j.casa, j.fora].sort().join('|'))).size, 36, `${id}: cada par uma vez`);
    const { metadeDoEstado: m1, ...g1 } = c.gols, { metadeDoEstado: m0, ...g0 } = comps.A1.gols;
    assert.deepEqual(g1, g0, `${id}: gols, mando e desconto do Paulistão (eval/estaduais_rj_mg_rs.mjs, E1 e E2 não passaram)`);
  }
  // gols e mando de todos os estaduais são os do ajuste conjunto (W), com o desconto da Série A
  // e (IE4, 15/12) a outra metade do efeito do estado para a Série D e o sem série: o estado inteiro dentro do estadual
  assert.deepEqual(P.estadual, { estadoInteiro: true });
  for (const [id, uf] of [['A1', 'SP'], ['A2', 'SP'], ...Object.entries(ESTADUAIS_SIMULADOS)]) assert.deepEqual(comps[id].gols, { total: P.paulistao.total, pesoCasa: P.paulistao.pesoCasa, descontoSerieA: P.descontoSerieANoPaulistao, metadeDoEstado: P.estado[uf] }, id);
  const ie4 = ler('eval/out/estaduais_ie4_outros.json'); assert.equal(ie4.funciona, true, 'IE4 funciona em Carioca, Mineiro e Gaúcho pela régua');
  for (const uf of ['SP', 'RJ', 'MG', 'RS']) { const x = ie4.forcas[uf]; assert.ok(Math.max(x.D, x['D que caiu da C']) < x.C, `${uf}: a Série D fica abaixo da C dentro do estadual`); }
  // W passou pela conferência contra o que estava no ar (eval/estaduais_simples2.mjs); o desconto da Série A falhou por um fio e fica como premissa do dono
  const W = ler('eval/out/estaduais_simples2.json'), r5 = W.passos.find(x => x.rotulo === '5 desconto').r;
  assert.equal(W.vaiAoAr, true); assert.equal(r5.adota, false); assert.ok(r5.agregado.hi > 0 && r5.agregado.hi < 0.0001 && r5.melhoram === 4, 'por um fio');
  assert.equal(P.descontoSerieANoPaulistao, W.numeros.W.descontoSerieA);
  assert.deepEqual([P.degrau.B, P.degrau.C, P.degrau.D], ['B', 'C', 'D'].map(d => W.numeros.W.degrau[d]));
});

test('Catarinense, Pernambucano, Baiano, Cearense e Goiano (15/12/2026): todo par joga a conta certa, sem grupo na classificação; o Feira Forte com o id e o passado do Barcelona', () => {
  const EJ = ler('data/2027/estaduais_jogos.json');
  for (const [id, n, jogos, porClube] of [['CATARINENSE', 10, 45, [9]], ['PERNAMBUCANO', 10, 45, [9]], ['BAIANO', 10, 45, [9]], ['CEARENSE', 10, 45, [9]], ['GOIANO', 12, 48, [8]]]) {
    const c = comps[id]; assert.equal(c.times.length, n, id); assert.equal(c.grupos, undefined, `${id}: classificação única`); assert.equal(c.uf, ESTADUAIS_SIMULADOS[id]);
    assert.equal(c.tabela.length, jogos, id); assert.equal(new Set(c.tabela.map(j => [j.casa, j.fora].sort().join('|'))).size, jogos, `${id}: cada par uma vez`);
    for (const t of c.times) { assert.equal(clubes[t].uf, c.uf, t); assert.ok(porClube.includes(c.tabela.filter(j => j.casa === t || j.fora === t).length), `${id}: ${t}`); }
    assert.deepEqual(Object.keys(c.tabela[0]).sort(), ['casa', 'data', 'fora', 'rodada']);
  }
  // no Goiano, ninguém pega clube do próprio grupo do regulamento
  const g = new Map(EJ.competicoes.GOIANO.grupos.flatMap((ts, k) => ts.map(t => [t, k]))); assert.ok(comps.GOIANO.tabela.every(j => g.get(j.casa) !== g.get(j.fora)));
  assert.equal(clubes['Feira Forte'].cbf, '57800'); assert.equal(clubes['Barcelona-BA'], undefined);
  const ba = ler('data/2027/base2028.json'); assert.equal(ba.copaDoBrasil.ufs.BA.estadual.ordem.indexOf('Feira Forte'), 6, 'o 7º do Baiano de 2026');
  // a conferência com 2022–2026 (eval/seis_estaduais.mjs): o modelo serve e nenhum número próprio passou
  const s = ler('eval/out/seis_estaduais.json'); assert.equal(s.serve, true); assert.equal(s.fica, 'S0'); assert.ok(s.passos.every(p => !p.r1.adota) && s.depoisDeVer.every(p => !p.r1.adota));
});

test('Supercopa e Recopa: os campeões de 2026, nas datas do calendário da CBF, com o mando de cada jogo', () => {
  const R = comps.RECOPA, cal = ler('data/2027/fontes/calendario_cbf.json');
  assert.deepEqual(R.times, ['Palmeiras', 'Boca Juniors']); assert.equal(clubes['Boca Juniors'].pais, 'ARG');
  assert.deepEqual(R.tabela.map(j => [j.casa, j.fora, j.data, j.nome]), [['Boca Juniors', 'Palmeiras', cal.recopa[0], 'Ida'], ['Palmeiras', 'Boca Juniors', cal.recopa[1], 'Volta']]);
  assert.deepEqual(R.gols, comps.LIB.gols); assert.ok(R.altitude);
  if (finalCB2026Pendente) return;
  const S = comps.SUPER;
  assert.deepEqual(S.times, ['Flamengo', 'Palmeiras'], 'campeão brasileiro e campeão da Copa do Brasil de 2026');
  assert.deepEqual(S.tabela, [{ casa: 'Flamengo', fora: 'Palmeiras', rodada: 1, data: cal.supercopa[0], neutro: true, nome: 'Final' }]);
  assert.deepEqual(S.gols, comps.CB.gols);
});

test('Série D projetada: 16 grupos de seis, 96 clubes, os dois que caíram da Série C e a vaga em aberto', () => {
  const D = comps.D;
  assert.equal(D.grupos.length, 16); for (const g of D.grupos) assert.equal(g.times.length, 6, g.id);
  conjunto(D.grupos.flatMap(g => g.times), D.times, 'os grupos são os 96');
  for (const t of D.times) assert.equal(clubes[t].serie, 'D', t);
  conjunto(D.times.filter(t => clubes[t].tipo === 'caiu'), composicao().caiu.C.map(id => Object.keys(clubes).find(t => clubes[t].cbf === id)), 'caíram da Série C');
  assert.deepEqual(D.times.filter(t => clubes[t].vaga), ['Vaga em aberto (SC)']);
  // nenhum clube das Séries A, B e C, nem quem subiu da Série D de 2026
  for (const t of [...comps.A.times, ...comps.B.times, ...comps.C.times]) assert.ok(!D.times.includes(t), t);
  // os paulistas da Série D são os mesmos clubes do Paulistão
  conjunto(D.times.filter(t => clubes[t].uf === 'SP'), [...comps.A1.times, ...comps.A2.times].filter(t => clubes[t].serie === 'D'), 'paulistas da Série D');
  const r = rhoDePartida(clubes['Itabaiana'], P); assert.ok(Math.abs(r.rho - (P.degrau.D + P.serieD.rebaixado + P.estado.SE)) < 1e-9, 'rebaixado da C: degrau + ajuste + estado');
});

test('Copa do Brasil: a lista da CBF, 40 na 1ª fase, 60 na 2ª, oito na 3ª e a Série A na 5ª; a 1ª fase é a do sorteio de 10/12/2026', () => {
  const e = comps.CB.entradas, F = ler('data/2027/fontes/copa_do_brasil_2027.json');
  assert.deepEqual([e.fase1.length, e.fase2.length, e.fase3.length, e.fase5.length], [40, 60, 8, 20]);
  conjunto(e.fase5, comps.A.times, 'a Série A inteira entra na 5ª fase');
  conjunto(e.fase3, ['Sport', 'Paysandu', 'Anápolis', 'Avaí', 'Maringá', 'Uberlândia', 'Criciúma', 'Atlético-GO'], 'seis campeões e os dois melhores da Série B de 2026 que não subiram');
  conjunto(Object.values(e).flat(), comps.CB.times, 'entradas = participantes');
  assert.equal(comps.CB.times.filter(t => clubes[t].vaga).length, 0);
  for (const t of ['Botafogo', 'Internacional', 'Ceará', 'Remo']) assert.ok(e.fase2.includes(t), t);
  assert.deepEqual(comps.CB.fases.map(f => f.jogos), ['unico', 'unico', 'unico', 'unico', 'idaVolta', 'idaVolta', 'idaVolta', 'idaVolta', 'neutro']);
  // o sorteio: mandantes da CBF (em negrito na notícia), sem dois do mesmo estado
  assert.equal(comps.CB.tabela.length, 20);
  for (const [casa, fora] of [['Vitória-ES', 'Porto-BA'], ['Paraná', 'Novo Hamburgo'], ['Luverdense', 'Gurupi'], ['Madureira', 'Serra'], ['Marcílio Dias', 'Primavera-SP']]) assert.ok(comps.CB.tabela.some(j => j.casa === casa && j.fora === fora), `${casa} × ${fora}`);
  for (const j of comps.CB.tabela) assert.notEqual(clubes[j.casa].uf, clubes[j.fora].uf);
  // sede e ranking: toda a fase 1 a 4 tem sede no estado do clube; só participante tem pontos
  for (const t of [...e.fase1, ...e.fase2, ...e.fase3]) { assert.equal(F.sedes[t].uf, clubes[t].uf, t); assert.equal(comps.CB.sedes[t].length, 2); }
  assert.ok(Object.keys(comps.CB.rnc).every(t => comps.CB.times.includes(t)));
  assert.deepEqual(['Flamengo', 'Palmeiras', 'Botafogo', 'Novorizontino', 'Vila Nova'].map(t => comps.CB.rnc[t]), [15832, 15480, 12264, 5609, 5128]);
});

test('copas continentais: a chave das fases prévias é a do sorteio de 17/12/2026, com as cabeças do ranking oficial decidindo em casa', () => {
  const L = comps.LIB, S = comps.SULA, R = L.potes.ordem, decide = f => L.chave[f].map(c => c.decide);
  assert.deepEqual([L.chave.fase1.length, L.chave.fase2.length, L.chave.fase3.length, S.chave.fase1.length], [3, 8, 4, 16]);
  const melhores = (l, k) => [...l].sort((a, b) => R[a] - R[b]).slice(0, k);
  conjunto(decide('fase1'), melhores(L.entradas.fase1, 3), 'cabeças da Fase 1'); conjunto(decide('fase2'), melhores(L.entradas.fase2, 8), 'cabeças da Fase 2');
  const de = t => L.chave.fase2.find(c => c.decide === t);
  assert.equal(de('Santos').ida, 'Everton de Viña del Mar'); assert.equal(de('Athletico-PR').ida, 'E1'); assert.deepEqual(L.chave.fase1[0], { id: 'E1', ida: 'Real Potosí', decide: 'Melgar' });
  assert.deepEqual(L.chave.fase3, [['C1', 'C8'], ['C2', 'C7'], ['C3', 'C6'], ['C4', 'C5']]);
  conjunto(S.chave.fase1.flatMap(c => [c.ida, c.decide]), Object.values(S.entradas.fase1).flat(), 'Fase 1 da Sul-Americana');
  for (const c of S.chave.fase1) assert.equal(clubes[c.ida].pais, clubes[c.decide].pais, c.ida);
  // a tabela: ida e volta de todo confronto com os dois clubes conhecidos (3 da Fase 1 e 5 da Fase 2; os 16 da Sul-Americana)
  assert.deepEqual([L.tabela.length, S.tabela.length], [16, 32]);
  const jogo = (c, casa, fora) => { const j = c.tabela.find(x => x.casa === casa && x.fora === fora); return j && [j.data, j.fase, j.nome]; };
  assert.deepEqual(jogo(L, 'Everton de Viña del Mar', 'Santos'), ['2027-02-17', 'fase2', 'Fase 2, ida']); assert.deepEqual(jogo(L, 'Santos', 'Everton de Viña del Mar'), ['2027-02-24', 'fase2', 'Fase 2, volta']);
  assert.deepEqual(jogo(S, 'Guaraní-PAR', 'Cerro Porteño'), ['2027-03-03', 'fase1', 'Fase 1, ida']); assert.deepEqual(jogo(S, 'LDU Quito', 'Libertad-ECU'), ['2027-03-10', 'fase1', 'Fase 1, volta']);
  assert.ok([...L.times, ...S.times].every(t => !clubes[t].vaga), 'nenhuma vaga sem dono');
});

test('copas continentais: 47 e 44 clubes, os brasileiros publicados, país e altitude de cada estrangeiro', () => {
  const L = comps.LIB.entradas, S = comps.SULA.entradas, br = l => l.filter(t => !clubes[t].pais);
  assert.deepEqual([L.fase1.length, L.fase2.length, L.grupos.length], [6, 13, 28]);
  conjunto(br(L.grupos), ['Palmeiras', 'Flamengo', 'Cruzeiro', 'Fluminense', 'Bahia', 'Grêmio'], 'Libertadores, grupos');
  conjunto(br(L.fase2), ['Athletico-PR', 'Santos'], 'Libertadores, Fase 2');
  conjunto(br(S.grupos), ['Red Bull Bragantino', 'Vasco', 'Atlético-MG', 'São Paulo', 'Corinthians', 'Coritiba'], 'Sul-Americana');
  assert.equal(S.grupos.length, 12); assert.deepEqual(Object.keys(S.fase1).sort(), ['BOL', 'CHI', 'COL', 'ECU', 'PAR', 'PER', 'URU', 'VEN']);
  for (const [p, l] of Object.entries(S.fase1)) { assert.equal(l.length, 4, p); for (const t of l) assert.equal(clubes[t].pais, p, t); }
  assert.equal(comps.LIB.times.length, 47); assert.equal(comps.SULA.times.length, 44 + 47, 'a Sul-Americana lista também quem pode descer da Libertadores');
  // a liga de cada país nos grupos da Libertadores: 6 da Argentina, 6 do Brasil, 2 de cada um dos outros
  const porPais = {}; for (const t of L.grupos) porPais[clubes[t].pais || 'BRA'] = (porPais[clubes[t].pais || 'BRA'] || 0) + 1;
  assert.deepEqual(porPais, { BRA: 6, ARG: 6, BOL: 2, CHI: 2, COL: 2, ECU: 2, PAR: 2, PER: 2, URU: 2, VEN: 2 });
  for (const t of [...comps.LIB.times, ...comps.SULA.times]) { const c = clubes[t]; if (!c.pais) continue;
    assert.ok(c.vaga ? c.alt === undefined : typeof c.alt === 'number', `${t}: altitude ou vaga`);
    // desde 14/12: o degrau do país e a força própria pelo ranking da Conmebol (a vaga leva a média do país)
    const extra = c.forcaConmebol ? [[`pontos nas copas da Conmebol (${c.forcaConmebol.toFixed(2).replace('.', ',')})`, P.continentais.forcaConmebol * c.forcaConmebol]] : [];
    assert.deepEqual(rhoDePartida(c, P), { rho: P.continentais.pais[c.pais] + (extra[0]?.[1] || 0), pecas: [[`clube estrangeiro (${c.pais})`, P.continentais.pais[c.pais]], ...extra] }, t);
    assert.ok(c.vaga ? c.forcaConmebol > 0 : true, `${t}: vaga com a média do país`); }
  assert.deepEqual(['Boca Juniors', 'River Plate', 'Belgrano', 'Instituto'].map(t => clubes[t].forcaConmebol), [2.418, 2.315, 0.41, undefined]);
  assert.equal(P.continentais.forcaConmebol, 0.167);
  assert.equal(clubes['Bolívar'].alt, 3640); assert.equal(clubes['Always Ready'].alt, 4090);
  assert.deepEqual(comps.LIB.gols, { total: P.continentais.total, pesoCasa: P.continentais.pesoCasa });
  assert.deepEqual([comps.LIB.altitude.porKm, comps.LIB.altitude.piso], [0.38, 1500]);
  // casas possíveis de uma vaga: as dos clubes do país em 2022–2026; na Bolívia, quase todas na altitude
  const bo = comps.LIB.altitude.casas.BOL; assert.ok(bo.length >= 20 && bo.filter(a => a > 2500).length > bo.length / 2 && bo.includes(416));
});

// ---------------------------------------------------------------- estaduais de 2027
import { aplicarEstaduais2027, moldeDaFila } from '../scripts/compor2027.mjs';

const baseEst = () => {
  const ufs = {}, fila = {};
  for (const u of ['AC', 'AL', 'AM', 'AP', 'BA', 'CE', 'DF', 'ES', 'GO', 'MA', 'MG', 'MS', 'MT', 'PA', 'PB', 'PE', 'PI', 'PR', 'RJ', 'RN', 'RO', 'RR', 'RS', 'SC', 'SE', 'SP', 'TO']) { ufs[u] = { estadual: { nome: 'Estadual', vagas: 2, ordem: [`${u}1`, `${u}2`, `${u}3`, `${u}4`] }, copas: [] }; fila[u] = [`${u}2`, `${u}3`, `${u}4`]; }
  ufs.RJ.copas = [{ nome: 'Copa Rio', vagas: 1, decidida: true, ordem: ['RJ9', 'RJ3'] }]; fila.RJ = ['RJ2', 'RJ9', 'RJ3', 'RJ4'];
  ufs.SP.copas = [{ nome: 'Copa Paulista', vagas: 1, decidida: true, ordem: ['SP8', 'SP9'] }];
  return { serieD: { cotas: {}, fila, copaPaulista: ['SP8'], molde: { RJ: ['e', 'Copa Rio', 'e', 'e'], RS: ['e', 'Copa FGF', 'e'] } }, copaDoBrasil: { ufs, regionais: [{ nome: 'Copa do Nordeste', ordem: ['BA1', 'CE1', 'PE1', 'RN1'], ufs: ['BA', 'CE', 'PE', 'RN'] }] } };
};
const vazio = () => ({ atualizadoEm: null, estados: Object.fromEntries(Object.keys(baseEst().copaDoBrasil.ufs).map(u => [u, { situacao: 'repete2026' }])), regionais: {} });
const conhece = (n, uf) => new RegExp(`^${uf}\\d$`).test(n);
const prova = { fontes: ['https://exemplo.org/tabela'], conferidoEm: '2027-03-08' };

test('estaduais de 2027: sem dado novo nada muda; o arquivo do repositório é válido', () => {
  const r = aplicarEstaduais2027(baseEst(), vazio(), conhece);
  assert.deepEqual(r.base, baseEst());
  assert.equal(r.resumo.repetem2026.length, 26); assert.deepEqual(r.resumo.encerrados, []);
  const R27 = G.base2028.estaduais2027;
  assert.equal(R27.encerrados.length + R27.emAndamento.length + R27.participantes.length + R27.repetem2026.length, 26, 'os 26 estados fora de São Paulo, cada um numa situação');
});

test('estaduais de 2027: lista de participantes tira quem não joga e põe os outros no fim', () => {
  const e = vazio(); e.estados.RJ = { situacao: 'participantes', ...prova, participantes: ['RJ1', 'RJ2', 'RJ4', 'RJ5'] };
  const r = aplicarEstaduais2027(baseEst(), e, conhece);
  assert.deepEqual(r.base.copaDoBrasil.ufs.RJ.estadual.ordem, ['RJ1', 'RJ2', 'RJ4', 'RJ5'], 'RJ3 caiu: sai da ordem; RJ5 subiu: entra no fim');
  assert.deepEqual(r.base.serieD.fila.RJ, ['RJ2', 'RJ9', 'RJ4', 'RJ1', 'RJ5'], 'RJ9 chegou à fila por fora do estadual de 2026 e fica; RJ3 jogou o de 2026, não joga o de 2027 e sai');
  assert.deepEqual(r.resumo.participantes, ['RJ']);
  assert.deepEqual(r.base.copaDoBrasil.ufs.MG, baseEst().copaDoBrasil.ufs.MG, 'os outros estados não mudam');
});

test('estaduais de 2027: encerrado troca a ordem e a fila; copa e regional entram quando decididas', () => {
  const e = vazio();
  e.estados.RJ = { situacao: 'encerrado', ...prova, participantes: ['RJ1', 'RJ2', 'RJ4', 'RJ5'], estadual: { ordem: ['RJ4', 'RJ1', 'RJ5', 'RJ2'] }, filaSerieD: ['RJ5', 'RJ9', 'RJ2'],
    copas: [{ nome: 'Copa Rio', decidida: true, ordem: ['RJ5', 'RJ6'] }], clubesNovos: [] };
  e.estados.SP = { situacao: 'repete2026', ...prova, copas: [{ nome: 'Copa Paulista', decidida: true, ordem: ['SP7', 'SP6'], paraSerieD: ['SP6'] }] };
  e.regionais['Copa do Nordeste'] = { ...prova, ordem: ['PE2', 'BA1', 'CE1', 'RN1'], ufs: ['PE', 'BA', 'CE', 'RN'] };
  const r = aplicarEstaduais2027(baseEst(), e, conhece);
  assert.deepEqual(r.base.copaDoBrasil.ufs.RJ.estadual.ordem, ['RJ4', 'RJ1', 'RJ5', 'RJ2']);
  assert.deepEqual(r.base.serieD.fila.RJ, ['RJ5', 'RJ9', 'RJ2']);
  assert.deepEqual(r.base.copaDoBrasil.ufs.RJ.copas[0].ordem, ['RJ5', 'RJ6']);
  assert.deepEqual(r.base.serieD.copaPaulista, ['SP6']); assert.deepEqual(r.base.copaDoBrasil.ufs.SP.copas[0].ordem, ['SP7', 'SP6']);
  assert.deepEqual(r.base.copaDoBrasil.regionais[0].ordem, ['PE2', 'BA1', 'CE1', 'RN1']);
  // classificação parcial: mesmos campos, outra etiqueta
  const p = vazio(); p.estados.MG = { situacao: 'em_andamento', ...prova, participantes: ['MG1', 'MG2', 'MG3'], estadual: { ordem: ['MG3', 'MG1', 'MG2'] }, filaSerieD: ['MG3', 'MG2'] };
  const rp = aplicarEstaduais2027(baseEst(), p, conhece);
  assert.deepEqual(rp.base.copaDoBrasil.ufs.MG.estadual.ordem, ['MG3', 'MG1', 'MG2']); assert.deepEqual(rp.resumo.emAndamento, ['MG']); assert.deepEqual(rp.resumo.encerrados, []);
  assert.deepEqual(r.resumo.encerrados, ['RJ']); assert.deepEqual(r.resumo.regionaisEncerradas, ['Copa do Nordeste']); assert.deepEqual(r.resumo.copasDecididas, ['Copa Rio (RJ)', 'Copa Paulista (SP)']);
});

test('estaduais de 2027 (14/12/2026): datas previstas, lugar de copa na fila escrita à mão e copa que só dá vaga na Série D', () => {
  const e = vazio();
  e.estados.RJ = { situacao: 'encerrado', ...prova, participantes: ['RJ1', 'RJ2', 'RJ4', 'RJ5'], estadual: { ordem: ['RJ4', 'RJ1', 'RJ5', 'RJ2'] }, filaSerieD: ['RJ5', '@Copa Rio', 'RJ2'],
    encerramentoPrevisto: { estadual: '2027-03-07', copas: { 'Copa Rio': '2027-09-26' }, fontes: ['https://exemplo.org/tabela'], conferidoEm: '2026-12-14' } };
  e.estados.RS = { situacao: 'repete2026', ...prova, copas: [{ nome: 'Copa FGF', decidida: true, ordem: ['RS7', 'RS2'] }] };
  e.estados.MG = { situacao: 'repete2026', encerramentoPrevisto: { estadual: '2027-03-07', teto: true, fontes: ['https://exemplo.org/cbf'], conferidoEm: '2026-12-14' } };
  e.regionaisPrevisto = { fim: '2027-06-13', teto: true, fontes: ['https://exemplo.org/cbf'], conferidoEm: '2026-12-14' };
  const r = aplicarEstaduais2027(baseEst(), e, conhece);
  assert.deepEqual(r.base.serieD.fila.RJ, ['RJ5', '@Copa Rio', 'RJ2'], 'o lugar da copa que ainda não acabou fica marcado; o motor sorteia o campeão');
  assert.deepEqual(r.base.serieD.copasDecididas, { 'RS|Copa FGF': ['RS7'] }, 'Copa FGF: só Série D, sem vaga na Copa do Brasil; vale o campeão');
  assert.equal(r.base.copaDoBrasil.ufs.RS.copas.length, 0);
  assert.deepEqual(r.resumo.datas.RJ, { estadual: '2027-03-07', teto: false, copas: { 'Copa Rio': '2027-09-26' }, fontes: ['https://exemplo.org/tabela'], conferidoEm: '2026-12-14' });
  assert.equal(r.resumo.datas.MG.teto, true); assert.equal(r.resumo.regionaisPrevisto.fim, '2027-06-13');
  // copa da Copa do Brasil decidida em 2027: marcada, para o motor não sorteá-la
  const c = vazio(); c.estados.RJ = { situacao: 'repete2026', ...prova, copas: [{ nome: 'Copa Rio', decidida: true, ordem: ['RJ9', 'RJ3'], paraSerieD: ['RJ9'] }] };
  const rc = aplicarEstaduais2027(baseEst(), c, conhece);
  assert.equal(rc.base.copaDoBrasil.ufs.RJ.copas[0].de2027, true); assert.deepEqual(rc.base.serieD.copasDecididas, { 'RJ|Copa Rio': ['RJ9'] });
  const com = (uf, dado, extra = {}) => { const x = vazio(); x.estados[uf] = dado; Object.assign(x, extra); return () => aplicarEstaduais2027(baseEst(), x, conhece); };
  assert.throws(com('RJ', { situacao: 'encerrado', ...prova, participantes: ['RJ1', 'RJ2'], estadual: { ordem: ['RJ2', 'RJ1'] }, filaSerieD: ['RJ2', '@Copa Carioca'] }), /não é uma copa deste estado/);
  assert.throws(com('MG', { situacao: 'repete2026', encerramentoPrevisto: { estadual: '07/03/2027', fontes: ['https://exemplo.org'], conferidoEm: '2026-12-14' } }), /AAAA-MM-DD/);
  assert.throws(com('MG', { situacao: 'repete2026', encerramentoPrevisto: { estadual: '2027-03-07', conferidoEm: '2026-12-14' } }), /sem fonte/);
  assert.throws(com('MG', { situacao: 'repete2026', encerramentoPrevisto: { copas: { 'Copa Rio': '2027-09-26' }, fontes: ['https://exemplo.org'], conferidoEm: '2026-12-14' } }), /não existe nas regras deste estado/);
  // a final de 2026 como estimativa (14/12/2026): só copa do estado e só data de 2026
  assert.throws(com('RJ', { situacao: 'repete2026', encerramentoPrevisto: { copasEm2026: { 'Copa Rio': '2027-09-26' }, fontes: ['https://exemplo.org'], conferidoEm: '2026-12-14' } }), /data de 2026/);
  assert.throws(com('MG', { situacao: 'repete2026', encerramentoPrevisto: { copasEm2026: { 'Copa Rio': '2026-09-26' }, fontes: ['https://exemplo.org'], conferidoEm: '2026-12-14' } }), /não existe nas regras deste estado/);
  assert.throws(com('RS', { situacao: 'repete2026', ...prova, copas: [{ nome: 'Copa Gaúcha', decidida: true, ordem: ['RS1'] }] }), /não existe nas regras de 2027/);
});

test('molde da fila da Série D: de onde veio cada lugar em 2026', () => {
  const fila = { RJ: ['A', 'B', 'C'], SC: ['A', null] };
  const como = { RJ: [{ via: '4º do Carioca' }, { via: 'campeão da Copa Rio 2026 (...)' }, { via: '8º do Carioca' }], SC: [{ via: 'Catarinense' }, { via: 'Copa Santa Catarina — mesma regra da Copa Paulista' }] };
  assert.deepEqual(moldeDaFila(como, fila), { RJ: ['e', 'Copa Rio', 'e'], SC: ['e', 'Copa Santa Catarina'] }, 'vale a primeira copa citada');
  assert.throws(() => moldeDaFila({ RJ: [{ via: 'campeão da Copa Carioca' }] }, { RJ: ['A'] }), /copa sem nome conhecido/);
  assert.throws(() => moldeDaFila({ RJ: [] }, { RJ: ['A'] }), /explica 0/);
  assert.deepEqual(moldeDaFila({ PI: [{ via: '3º, vaga na Copa do Brasil de 2027' }] }, { PI: ['A'] }), { PI: ['e'] }, 'citar a Copa do Brasil não faz do lugar um lugar de copa');
});

test('estaduais de 2027: o que não está certo para a composição, em vez de entrar torto', () => {
  const com = (uf, dado, extra = {}) => { const e = vazio(); e.estados[uf] = dado; Object.assign(e, extra); return () => aplicarEstaduais2027(baseEst(), e, conhece); };
  assert.throws(com('RJ', { situacao: 'encerrado', participantes: ['RJ1', 'RJ2'], estadual: { ordem: ['RJ1', 'RJ2'] }, filaSerieD: ['RJ2'] }), /sem fonte/);
  assert.throws(com('RJ', { situacao: 'encerrado', ...prova, participantes: ['RJ1', 'RJ2'], estadual: { ordem: ['RJ1'] }, filaSerieD: ['RJ2'] }), /mesmos clubes/);
  assert.throws(com('RJ', { situacao: 'participantes', ...prova, participantes: ['RJ1', 'Flamengo'] }), /não é um clube conhecido/);
  assert.doesNotThrow(com('RJ', { situacao: 'participantes', ...prova, participantes: ['RJ1', 'Estreante'], clubesNovos: ['Estreante'] }));
  assert.throws(com('RJ', { situacao: 'participantes', ...prova, participantes: ['RJ1', 'RJ2'], clubesNovos: ['RJ2'] }), /já é conhecido/);
  assert.throws(com('RJ', { situacao: 'encerrado', ...prova, participantes: ['RJ1', 'RJ2'], estadual: { ordem: ['RJ2', 'RJ1'] }, filaSerieD: ['RJ7'] }), /sem ter jogado/);
  assert.doesNotThrow(com('RJ', { situacao: 'encerrado', ...prova, participantes: ['RJ1', 'RJ2'], estadual: { ordem: ['RJ2', 'RJ1'] }, filaSerieD: ['RJ2', 'RJ7'], outrasVias: [{ clube: 'RJ7', via: 'campeão da copa da federação de 2027' }] }));
  assert.throws(com('MG', { situacao: 'encerrado', ...prova, participantes: ['MG1', 'MG2'], estadual: { ordem: ['MG2', 'MG1'] }, filaSerieD: ['MG3'] }), /sem ter jogado/, 'jogou o estadual de 2026 e não o de 2027: não tem como estar na fila');
  assert.throws(com('RJ', { situacao: 'acabou' }), /não existe/);
  assert.throws(com('RJ', { situacao: 'repete2026', ...prova, copas: [{ nome: 'Copa Carioca', decidida: true, ordem: ['RJ1'] }] }), /não existe nas regras de 2027/);
  assert.throws(com('RJ', { situacao: 'repete2026', ...prova, copas: [{ nome: 'Copa Rio', decidida: false, ordem: ['RJ1'] }] }), /depois de decidida/);
  assert.throws(com('SP', { situacao: 'encerrado', ...prova, participantes: ['SP1'], estadual: { ordem: ['SP1'] }, filaSerieD: ['SP1'] }), /Paulistão é simulado/);
  assert.throws(com('RJ', { situacao: 'repete2026' }, { regionais: { 'Copa Verde': { ...prova, ordem: ['PA1'], ufs: ['PA'] } } }), /não existe nas regras de 2027/);
  const falta = vazio(); delete falta.estados.TO;
  assert.throws(() => aplicarEstaduais2027(baseEst(), falta, conhece), /faltam TO/);
});
