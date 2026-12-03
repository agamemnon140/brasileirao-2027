// A composição de 2027 e os dados que o app carrega: gerados a partir dos jogos de 2026, em
// dia com o gerador, e conferidos contra o que a CBF e a imprensa publicaram.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { gerar, serializar, composicao, NOMES } from '../scripts/compor2027.mjs';
import { rhoDePartida } from '../engine/forca.mjs';

const ler = rel => JSON.parse(fs.readFileSync(fileURLToPath(new URL('../' + rel, import.meta.url)), 'utf8'));
const txt = rel => fs.readFileSync(fileURLToPath(new URL('../' + rel, import.meta.url)), 'utf8');
const G = gerar(), clubes = G.clubes.clubes, comps = Object.fromEntries(G.competicoes.competicoes.map(c => [c.id, c])), P = ler('data/2027/parametros.json');
const conjunto = (a, b, rotulo) => assert.deepEqual([...a].sort(), [...b].sort(), rotulo);

test('clubes.json e competicoes.json estão em dia com o gerador', () => {
  assert.equal(txt('data/2027/clubes.json'), serializar(G.clubes), 'rode `npm run compor`');
  assert.equal(txt('data/2027/competicoes.json'), serializar(G.competicoes), 'rode `npm run compor`');
});

test('parametros.json é o fechamento de 03/12/2026, número por número', () => {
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
  const rho = t => +rhoDePartida(clubes[t], P).rho.toFixed(3);
  assert.equal(rho('Flamengo'), +(P.serieA.memoria * clubes.Flamengo.dev).toFixed(3));
  assert.equal(rho('Atlético-MG'), 0, 'ficou na média da Série A de 2026');
  assert.equal(rho('Fortaleza'), -0.112, 'subiu da B');
  assert.equal(rho('Botafogo'), +(-0.427 + 0.045 + 0.263).toFixed(3), 'G12 rebaixado: degrau da B, rebaixado e G12');
  assert.equal(rho('Remo'), +(-0.427 + 0.045).toFixed(3));
  assert.equal(rho('Criciúma'), -0.427, 'Série B sem ajuste');
  assert.equal(rho('Santa Cruz'), -0.427, 'promovido à B não tem ajuste');
  assert.equal(rho('Avaí'), -0.483, 'Série C: nenhum ajuste, nem para o rebaixado');
  assert.equal(rho('Guarani'), +(-0.483 + 0.097).toFixed(3), 'paulista da Série C');
  assert.equal(rho('Portuguesa-SP'), +(-0.835 + 0.286).toFixed(3), 'paulista da Série D');
  assert.equal(rho('Capivariano'), +(-0.835 - 0.035 + 0.286).toFixed(3), 'paulista estreante na Série D');
  assert.equal(rho('Juventus'), +(-1.092 + 0.457).toFixed(3), 'paulista sem série nacional');
  // fora de São Paulo o estado entra pela metade na Série D e em quem não tem série
  assert.equal(+rhoDePartida({ serie: 'D', tipo: 'caiu', uf: 'AC' }, P).rho.toFixed(3), +(-0.835 + 0.065 - 0.369).toFixed(3));
  assert.equal(+rhoDePartida({ serie: null, tipo: null, uf: 'DF' }, P).rho.toFixed(3), +(-1.092 + 0.198).toFixed(3));
  assert.equal(rhoDePartida({ serie: 'C', tipo: 'ficou', uf: 'AC', dev: 0.5 }, P).rho, -0.483, 'estado e memória não entram na Série C');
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

test('o que ainda não tem números está marcado, com o motivo', () => {
  for (const id of ['D', 'CB', 'LIB', 'SULA']) { assert.ok(comps[id].aguardando.length > 20, id); assert.equal(comps[id].times, undefined); }
  assert.deepEqual(G.competicoes.competicoes.map(c => c.grupo), ['nacional', 'nacional', 'nacional', 'nacional', 'copas', 'copas', 'copas', 'estadual', 'estadual']);
});
