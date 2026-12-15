// Ingestão dos estaduais (14/12/2026): leitores das fontes contra recortes das páginas reais
// (test/fixtures/ingestao, tirados de data/brutos/estaduais do ramo eval/estaduais-brutos),
// tradução de nomes, junção com o mínimo de fontes e gravação sem trocar o que já está guardado.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { espn, fmf, fgf, fgfFases, wikipedia, normalizarFase, cbf } from '../scripts/ingestao/leitores.mjs';
import { reduzir, tradutor, tradutorPorChave } from '../scripts/ingestao/nomes.mjs';
import { juntar } from '../scripts/ingestao/juntar.mjs';
import { aplicar, lerCompeticao } from '../scripts/ingerir.mjs';
import { oQueLer, entradasDoPorteiro } from '../scripts/porteiro.mjs';
import { numerarRodadas } from '../scripts/ingestao/tabelas.mjs';

const fx = f => fs.readFileSync(fileURLToPath(new URL(`./fixtures/ingestao/${f}`, import.meta.url)), 'utf8');
const RAIZ = fileURLToPath(new URL('..', import.meta.url));
// as competições do app (desde 14/12/2026, noite, também Carioca, Mineiro e Gaúcho)
const COMPS_APP = JSON.parse(fs.readFileSync(`${RAIZ}/data/2027/competicoes.json`, 'utf8')).competicoes, appDe = id => COMPS_APP.find(c => c.id === id), timesDe = id => appDe(id).times;

test('ESPN: dia em São Paulo, pênaltis, fase e jogo adiado', () => {
  const js = espn(fx('espn_carioca.json'));
  assert.equal(js.length, 4);
  const noite = js.find(j => j.hora === '21:30');
  assert.equal(noite.data, '2026-01-14', '00h30 UTC do dia 15 é 21h30 do dia 14 em São Paulo');
  const final = js.find(j => j.penC !== null);
  assert.deepEqual([final.casa, final.gc, final.gf, final.penC, final.penF, final.fora, final.fase], ['Fluminense', 0, 0, 4, 5, 'Flamengo', 'final']);
  const adiado = js.find(j => j.adiado);
  assert.ok(adiado && !adiado.encerrado && adiado.gc === null);
});

test('fase: rótulos das fontes viram as fases da competição', () => {
  assert.equal(normalizarFase('taca-guanabara---quarterfinals'), 'quartas');
  assert.equal(normalizarFase('FINAIS'), 'final');
  assert.equal(normalizarFase('Quarta rodada'), 'liga', '"quarta rodada" não é quartas de final');
  assert.equal(normalizarFase('trofeu-inconfidencia---finals'), 'inconfidencia-final');
  assert.equal(normalizarFase('Troféu Farroupilha'), 'farroupilha');
  assert.equal(normalizarFase('Quadrangular 9º ao 12º'), 'rebaixamento');
  assert.equal(normalizarFase('Taça Rio Final'), 'taca-rio-final');
});

test('FMF: a final do Módulo II de 2026 com pênaltis e a 1ª rodada do Mineiro de 2027 sem placar', () => {
  const fin = fmf(fx('fmf_final_modulo2_2026.html'));
  assert.equal(fin.length, 2);
  const volta = fin.find(j => j.numero === 72);
  assert.deepEqual([volta.casa, volta.gc, volta.gf, volta.penC, volta.penF, volta.fora, volta.fase, volta.data], ['DEMOCRATA SL', 1, 2, 3, 5, 'VILLA NOVA', 'final', '2026-08-15']);
  const r1 = fmf(fx('fmf_rodada1_2027.html'));
  assert.equal(r1.length, 6);
  assert.deepEqual([r1[0].casa, r1[0].fora, r1[0].data, r1[0].numero, r1[0].gc, r1[0].encerrado], ['NORTH ESPORTE CLUBE', 'URT', '2027-01-03', 1, null, false]);
});

test('FGF: pênaltis no cartão e a data do cartão quando o endereço traz 01-01-1900', () => {
  const far = fgf(fx('fgf_farroupilha_2026.html'));
  const pen = far.find(j => j.penC !== null);
  assert.deepEqual([pen.casa, pen.gc, pen.gf, pen.penC, pen.penF, pen.fora, pen.data], ['Caxias', 0, 1, 2, 3, 'São Luiz', '2026-02-21']);
  const q = fgf(fx('fgf_quadrangular_2026.html'));
  assert.equal(q.length, 12);
  assert.ok(q.every(j => j.data && j.data.startsWith('2026-')), 'nenhum jogo com 1900');
  assert.equal(q.find(j => j.casa === 'Avenida' && j.fora === 'Monsoon').data, '2026-02-14');
  assert.ok(fgfFases(fx('fgf_quadrangular_2026.html')).some(f => f.nome === 'Troféu Farroupilha' && /fase=3857/.test(f.url)));
});

test('Wikipédia: matriz da 1ª fase (célula vazia não é jogo) e Footballbox com a fase da seção', () => {
  const m = wikipedia(fx('wiki_paulista_2026_matriz.txt'), 2026);
  assert.equal(m.length, 64, 'a matriz de 16 tem 240 células; só 64 são jogos');
  assert.deepEqual(m.find(j => j.casa === 'Botafogo-SP' && j.fora === 'Capivariano') && [m.find(j => j.casa === 'Botafogo-SP' && j.fora === 'Capivariano').gc, m.find(j => j.casa === 'Botafogo-SP' && j.fora === 'Capivariano').gf], [0, 1]);
  assert.ok(m.some(j => j.casa === 'Corinthians' && j.fora === 'Palmeiras' && j.gc === 0 && j.gf === 1), 'placar dentro de link ([[Derby Paulista|0-1]])');
  const c = wikipedia(fx('wiki_carioca_2026.txt'), 2026);
  assert.deepEqual(c.map(j => j.fase), ['liga', 'taca-rio-final', 'final']);
  assert.deepEqual([c[1].gc, c[1].gf], [3, 1], 'travessão longo no placar (3 — 1)');
  assert.deepEqual([c[0].casa, c[0].fora, c[0].data], ['Volta Redonda', 'Boavista-RJ', '2026-01-14']);
});

test('nomes: forma reduzida, apelidos e participante ambíguo', () => {
  assert.equal(reduzir('CRUZEIRO - SAF'), 'cruzeiro');
  assert.equal(reduzir('Sampaio Correa RJ'), reduzir('Sampaio Corrêa-RJ'));
  const mg = tradutor(timesDe('MINEIRO'));
  assert.equal(mg('ATLÉTICO SAF').nome, 'Atlético-MG');
  assert.equal(mg('MINAS DO SUL E.C.').nome, 'Itabirito');
  assert.equal(mg('America Mineiro').nome, 'América-MG');
  assert.equal(mg('NORTH ESPORTE CLUBE').nome, 'North');
  assert.ok(mg('Athletic').erro, 'quem não joga o Mineiro de 2027 não é reconhecido');
  const rj = tradutor(timesDe('CARIOCA')), sp = tradutor(timesDe('A1'));
  assert.equal(rj('Portuguesa').nome, 'Portuguesa-RJ');
  assert.equal(sp('Portuguesa').nome, 'Portuguesa-SP');
  assert.equal(rj('Americano Campos').nome, 'Americano');
  assert.equal(sp('CA Juventus').nome, 'Juventus');
  assert.throws(() => tradutor(['Portuguesa-SP', 'Portuguesa-RJ']), /mesma forma reduzida/);
});

const j = (casa, fora, data, gc, gf, extra = {}) => ({ casa, fora, data, gc, gf, penC: null, penF: null, encerrado: gc !== null, adiado: false, fase: 'liga', ...extra });

test('juntar: duas fontes iguais gravam; diferentes divergem; uma só espera; sem data se junta ao par', () => {
  const r = juntar({
    espn: [j('A', 'B', '2027-01-10', 1, 0), j('C', 'D', '2027-01-10', 2, 2), j('E', 'F', '2027-01-11', 0, 0), j('G', 'H', '2027-01-12', null, null)],
    wikipedia: [j('A', 'B', null, 1, 0), j('C', 'D', '2027-01-11', 1, 1), j('G', 'H', '2027-01-14', null, null)],
  }, { minimo: 2 });
  assert.deepEqual(r.gravar.map(g => [g.casa, g.gc, g.gf, g.data, g.fontes.join('+')]), [['A', 1, 0, '2027-01-10', 'espn+wikipedia']]);
  assert.deepEqual(r.divergencias.map(d => d.casa), ['C']);
  assert.deepEqual(r.aguardando.map(d => d.casa), ['E']);
  assert.ok(r.agenda.some(a => a.casa === 'G' && a.data === '2027-01-12'), 'remarcação de 2 dias é o mesmo jogo; a data da ESPN vale sobre a da Wikipédia');
  const um = juntar({ wikipedia: [j('A', 'B', null, 3, 1)] }, { minimo: 1 });
  assert.equal(um.gravar.length, 1);
});

test('juntar: pênaltis de uma fonte entram; pênaltis diferentes divergem; fase mais específica vence', () => {
  const r = juntar({ fgf: [j('A', 'B', '2026-02-21', 0, 1, { penC: 2, penF: 3, fase: 'farroupilha' })], espn: [j('A', 'B', '2026-02-21', 0, 1, { fase: 'farroupilha-final' })] });
  assert.deepEqual([r.gravar[0].penC, r.gravar[0].penF, r.gravar[0].fase], [2, 3, 'farroupilha-final']);
  const d = juntar({ fgf: [j('A', 'B', '2026-02-21', 0, 0, { penC: 4, penF: 3 })], espn: [j('A', 'B', '2026-02-21', 0, 0, { penC: 3, penF: 4 })] });
  assert.equal(d.divergencias.length, 1);
});

test('aplicar: rodada pela tabela, fase só no mata-mata, e o que está guardado não é trocado', () => {
  const tab = [{ casa: 'A', fora: 'B', rodada: 3 }];
  const um = aplicar([], 'A1', [{ casa: 'A', fora: 'B', data: '2027-01-20', fase: 'liga', gc: 2, gf: 1, fontes: ['espn', 'wikipedia'] }], tab);
  assert.deepEqual(um.jogos[0], { comp: 'A1', casa: 'A', fora: 'B', gc: 2, gf: 1, data: '2027-01-20', rodada: 3, fontes: ['espn', 'wikipedia'] });
  const de_novo = aplicar(um.jogos, 'A1', [{ casa: 'A', fora: 'B', data: '2027-01-20', fase: 'liga', gc: 2, gf: 1, fontes: ['espn'] }], tab);
  assert.equal(de_novo.novos.length, 0);
  const outro = aplicar(um.jogos, 'A1', [{ casa: 'A', fora: 'B', data: '2027-01-20', fase: 'liga', gc: 0, gf: 0, fontes: ['espn', 'wikipedia'] }], tab);
  assert.equal(outro.conflitos.length, 1);
  assert.equal(outro.jogos[0].gc, 2, 'o guardado fica');
  const mm = aplicar(um.jogos, 'A1', [{ casa: 'A', fora: 'B', data: '2027-03-07', fase: 'final', gc: 1, gf: 1, penC: 4, penF: 5, fontes: ['espn', 'wikipedia'] }], tab);
  assert.deepEqual(mm.novos[0], { comp: 'A1', casa: 'A', fora: 'B', gc: 1, gf: 1, data: '2027-03-07', fase: 'final', penC: 4, penF: 5, fontes: ['espn', 'wikipedia'] });
});

test('tabelas de 2027: Carioca, Mineiro e Gaúcho com 36 jogos, seis por clube; o porteiro cobra o Mineiro a partir de 04/01', () => {
  const E = JSON.parse(fs.readFileSync(`${RAIZ}/data/2027/estaduais_jogos.json`, 'utf8'));
  for (const id of ['CARIOCA', 'MINEIRO', 'GAUCHO']) {
    const t = E.competicoes[id].tabela, n = {};
    for (const g of t) for (const c of [g.casa, g.fora]) n[c] = (n[c] || 0) + 1;
    assert.equal(t.length, 36, id);
    assert.deepEqual(Object.keys(n).sort(), [...timesDe(id)].sort(), id);
    assert.deepEqual(t.map(j => ({ casa: j.casa, fora: j.fora, rodada: j.rodada, data: j.data })), appDe(id).tabela, `${id}: a tabela do app é a lida das fontes`);
    assert.ok(Object.values(n).every(x => x === 6), id);
  }
  const { competicoes, resultados } = entradasDoPorteiro(RAIZ);
  assert.deepEqual(oQueLer(competicoes, resultados, '2027-01-03'), []);
  assert.deepEqual(oQueLer(competicoes, resultados, '2027-01-04'), [{ comp: 'MINEIRO', devendo: 1, desde: '2027-01-03' }]);
});

test('porteiro: jogo da agenda (mata-mata) só se quita com o placar da mesma fase', () => {
  const comps = [{ id: 'X', tabela: [{ casa: 'A', fora: 'B', data: '2027-01-10' }, { casa: 'A', fora: 'B', data: '2027-03-01', fase: 'final', daAgenda: true }] }];
  assert.deepEqual(oQueLer(comps, [{ comp: 'X', casa: 'A', fora: 'B', gc: 1, gf: 0 }], '2027-03-02'), [{ comp: 'X', devendo: 1, desde: '2027-03-01' }]);
  assert.deepEqual(oQueLer(comps, [{ comp: 'X', casa: 'A', fora: 'B', gc: 1, gf: 0 }, { comp: 'X', casa: 'A', fora: 'B', gc: 0, gf: 0, fase: 'final' }], '2027-03-02'), []);
});

test('rodadas pela ordem das datas', () => {
  const r = numerarRodadas([j('A', 'B', '2027-01-10'), j('C', 'D', '2027-01-10'), j('A', 'C', '2027-01-14'), j('B', 'D', '2027-01-15')], 2);
  assert.deepEqual(r.map(x => x.rodada), [1, 1, 2, 2]);
});

test('CBF: resposta da API por rodada, pênaltis só no empate, data dd/mm/aaaa', () => {
  const js = cbf(fx('cbf_rodada1_2026.json'));
  assert.equal(js.length, 2);
  const a = js.find(j => j.numero === 1), b = js.find(j => j.numero === 10);
  assert.deepEqual([a.casa, a.gc, a.gf, a.penC, a.penF, a.fora, a.data, a.idCasa], ['Ji-paraná', 2, 0, null, null, 'Pantanal SAF', '2026-02-18', '20293'], 'panaltis "0" sem empate não é disputa');
  assert.deepEqual([b.gc, b.gf, b.penC, b.penF], [1, 1, 3, 5]);
});

test('Copa do Brasil: o jogo é achado na chave sorteada; mando invertido e jogo fora da chave não entram', () => {
  const chave = [{ casa: 'Ji-Paraná', fora: 'Pantanal', rodada: 1, data: '2026-02-18', fase: 'fase1' }, { casa: 'Atlético-MG', fora: 'Galvez', rodada: 1, data: '2026-02-18', fase: 'fase1' }, { casa: 'Atlético-GO', fora: 'Galvez-2', rodada: 1, data: '2026-02-18', fase: 'fase1' }];
  const t = tradutorPorChave(chave, { porIdCbf: { 20003: 'Atlético-MG' }, nomeNaCbf: {} });
  assert.equal(t({ casa: 'Ji-paraná', fora: 'Pantanal SAF' }).jogo, chave[0]);
  assert.equal(t({ casa: 'Atlético Mineiro SAF', idCasa: '20003', fora: 'Galvez' }).jogo, chave[1], 'Atlético pelo id da CBF');
  assert.match(t({ casa: 'Pantanal SAF', fora: 'Ji-paraná' }).erro, /mando é de Ji-Paraná/);
  assert.ok(t({ casa: 'Flamengo', fora: 'Palmeiras' }).foraDaChave);
});

test('Copa do Brasil pela ingestão: edição da CBF, rodadas até duas vazias, só jogo da chave, só dia que já passou', async () => {
  const anos = { campeonatos: [{ nome: 'Copa do Brasil', categorias: [{ nome: 'Profissional', anos: '2027', id_campeonato: '999' }] }] };
  const r1 = JSON.parse(fx('cbf_rodada1_2026.json'));
  for (const g of r1.jogos) for (const x of g.jogo) x.data = ' 06/01/2027';
  const pedidos = [], buscar = async url => { pedidos.push(url); return JSON.stringify(/anos$/.test(url) ? anos : /rodada\/1\//.test(url) ? r1 : { jogos: [] }); };
  const chave = [{ casa: 'Ji-Paraná', fora: 'Pantanal', rodada: 1, data: '2027-01-06', fase: 'fase1' }];
  const r = await lerCompeticao('CB', [], 2027, buscar, chave);
  assert.deepEqual(r.gravar.map(g => [g.casa, g.fora, g.gc, g.gf, g.fase, g.fontes.join()]), [['Ji-Paraná', 'Pantanal', 2, 0, 'fase1', 'cbf']]);
  assert.equal(r.foraDaChave, 1, 'o outro jogo da rodada não está na chave do teste');
  assert.equal(pedidos.filter(u => /rodada/.test(u)).length, 3, 'rodada 1 com jogos, 2 e 3 vazias: para');
  assert.equal(aplicar([], 'CB', r.gravar, chave, '2027-01-06').novos.length, 0, 'no dia do jogo ainda não entra');
  assert.deepEqual(aplicar([], 'CB', r.gravar, chave, '2027-01-07').novos[0], { comp: 'CB', casa: 'Ji-Paraná', fora: 'Pantanal', gc: 2, gf: 0, data: '2027-01-06', rodada: 1, fase: 'fase1', fontes: ['cbf'] });
  const sem = await lerCompeticao('CB', [], 2027, async url => JSON.stringify(/anos$/.test(url) ? { campeonatos: [] } : {}), chave);
  assert.match(sem.problemas[0].erro, /ainda não lista a edição de 2027/);
});
