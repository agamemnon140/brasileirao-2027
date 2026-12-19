// Ingestão dos estaduais (14/12/2026): leitores das fontes contra recortes das páginas reais
// (test/fixtures/ingestao, tirados de data/brutos/estaduais do ramo eval/estaduais-brutos),
// tradução de nomes, junção com o mínimo de fontes e gravação sem trocar o que já está guardado.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { espn, fmf, fgf, fgfFases, wikipedia, normalizarFase, cbf, ge, fpfPr, fcfSc, porFases, fbf, fbfFases, fcfCe, anoPeloDia } from '../scripts/ingestao/leitores.mjs';
import { reduzir, tradutor, tradutorPorChave } from '../scripts/ingestao/nomes.mjs';
import { juntar } from '../scripts/ingestao/juntar.mjs';
import { aplicar, lerCompeticao, comMemoria, rodadasSemPlacar, datasDaFonte, porIdCbf } from '../scripts/ingerir.mjs';
import { NOMES } from '../scripts/compor2027.mjs';
import { COMPETICOES, lerFonte } from '../scripts/ingestao/fontes.mjs';
import { oQueLer, entradasDoPorteiro } from '../scripts/porteiro.mjs';
import { numerarRodadas, tabelaDaFederacao, TABELA_DA_FEDERACAO } from '../scripts/ingestao/tabelas.mjs';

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
  const dia = d => oQueLer(competicoes, resultados.filter(g => g.data < '2027-01-02'), d);
  assert.deepEqual(dia('2027-01-02'), []);
  assert.deepEqual(dia('2027-01-03').map(x => x.comp), ['PERNAMBUCANO'], 'o Pernambucano é o primeiro a começar, em 02/01');
  assert.deepEqual(dia('2027-01-04').map(x => x.comp).sort(), ['CEARENSE', 'GOIANO', 'MINEIRO', 'PERNAMBUCANO']);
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

// ---- os seis estaduais de 15/12/2026 (PR, SC, PE, BA, CE, GO): federação + ge
const resumo = j => [j.casa, j.gc, j.gf, j.penC, j.penF, j.fora, j.data, j.fase];

test('FPF-PR: todos os jogos numa página, fase e rodada pelo atributo; pênaltis não aparecem', () => {
  const js = fpfPr(fx('fpfpr_2026.html'));
  assert.deepEqual(resumo(js[0]), ['GALO MARINGA', 0, 5, null, null, 'MARINGÁ', '2026-02-01', 'rebaixamento']);
  assert.equal(js[0].rodada, 7);
  assert.deepEqual(resumo(js.at(-1)), ['LONDRINA', 0, 0, null, null, 'OPERÁRIO', '2026-03-07', 'final']);
});

test('FCF-SC: pênaltis no placar e jogo ainda sem placar', () => {
  const js = fcfSc(fx('fcfsc.html'));
  assert.equal(js.length, 3);
  assert.deepEqual([js[0].casa, js[0].gc, js[0].gf, js[0].penC, js[0].penF], ['CRICIÚMA', 3, 2, 8, 7]);
  assert.deepEqual(resumo(js[1]), ['SANTA CATARINA', null, null, null, null, 'BRUSQUE SAF', '2027-01-09', 'liga']);
  assert.deepEqual([js[1].rodada, js[1].numero, js[1].hora, js[1].encerrado], [1, 5, '16:00', false]);
});

test('FPF-PE: o clube vem pelo id da CBF no escudo; FGF-GO: pelo arquivo do escudo do mandante', () => {
  const pe = porFases([{ nome: 'Primeira Fase', html: fx('fpfpe_fase1_2027.html') }], 2027), t = tradutor(TABELA_DA_FEDERACAO.PERNAMBUCANO.grupos.flat());
  assert.deepEqual(pe.map(j => [t(j.casa).nome, t(j.fora).nome, j.data, j.hora, j.rodada]), [['Sport', 'Decisão', '2027-01-02', '16:30', 1], ['Íbis', 'Maguary', '2027-01-02', '19:00', 1]]);
  const go = porFases([{ nome: '3ª Fase', html: fx('fgfgo_semis_2026.html') }], 2026, { fases: COMPETICOES.GOIANO.fases });
  assert.equal(go.length, 4);
  assert.deepEqual(resumo(go[2]), ['Goiás', 1, 1, 4, 3, 'Anapolina S.a.f.', '2026-02-28', 'semis']);
  assert.equal(anoPeloDia('SAB', 17, 10, 2027), 2026, 'o turno de outubro do Pernambucano de 2027 é de 2026');
  assert.equal(anoPeloDia('SAB', 2, 1, 2027), 2027);
});

test('fases do Goiano e do Pernambucano: o rótulo da federação vira a fase da competição', () => {
  const de = (id, nome) => porFases([{ nome, html: fx('fgfgo_semis_2026.html') }], 2026, { fases: COMPETICOES[id].fases })[0].fase;
  assert.deepEqual(['1ª Fase / Turno Único', '2ª Fase', '3ª Fase', 'Fase Final', 'Fase Final Play-Off - 5º a 8º', 'Play-Off - 5º a 8º Colocado', 'Play-Off Permanência'].map(n => de('GOIANO', n)),
    ['liga', 'quartas', 'semis', 'final', 'copa-goias-final', 'copa-goias-semis', 'rebaixamento']);
  assert.deepEqual(['Primeira Fase', 'Segunda Fase', 'Semifinal', 'Final'].map(n => de('PERNAMBUCANO', n)), ['liga', 'fase2', 'semis', 'final']);
  assert.equal(normalizarFase('Disputa do 3º Lugar'), 'terceiro');
  assert.equal(normalizarFase('Oitavas de final'), 'oitavas');
});

test('FBF-BA: a página da fase traz os jogos com placar; o nome sai da tabela de classificação', () => {
  const h = fx('fbf_semis_2026.html'), js = fbf(h, 'Fase 2 - Semifinal');
  assert.deepEqual(js.map(resumo), [['Bahia', 4, 2, null, null, 'Juazeirense', '2026-02-28', 'semis'], ['Vitória', 1, 1, null, null, 'Jacuipense', '2026-03-01', 'semis']]);
  assert.deepEqual(fbfFases(h).map(f => f.nome), ['Fase 1 - Classificação', 'Fase 2 - Semifinal', 'Fase 3 - Final']);
});

test('FCF-CE: o JSON da federação, com pênaltis; meia-noite é horário ainda não marcado', () => {
  const js = fcfCe(JSON.parse(fx('fcfce.json')));
  assert.deepEqual(resumo(js.find(j => j.penC !== null)), ['Ceará', 1, 1, 4, 5, 'Fortaleza', '2026-03-08', 'final']);
  const r1 = js.find(j => j.casa === 'Icasa');
  assert.deepEqual([r1.fora, r1.data, r1.hora, r1.encerrado, r1.rodada, r1.fase], ['Maranguape', '2027-01-03', null, false, 1, 'liga']);
});

test('ge: rodada corrente dos pontos corridos e a chave do mata-mata, com pênaltis', () => {
  const js = ge(fx('ge_pernambucano.html'));
  assert.deepEqual(resumo(js.find(j => j.penC !== null)), ['Petrolina', 1, 1, 6, 5, 'Chã Grande', '2026-11-11', 'oitavas']);
  assert.deepEqual(js.filter(j => j.data >= '2027').map(j => [j.casa, j.fora, j.hora, j.encerrado]), [['Sport', 'Decisão', '16:30', false], ['Íbis', 'Maguary', '19:00', false]]);
  assert.throws(() => ge('<html></html>'), /não traz a lista de jogos/);
});

test('lerFonte: os POSTs da FPF-PE, só jogos do ano da edição, e a edição que a FGF-GO ainda não abriu', async () => {
  const pag = '<a class="fase" data-id="1904" data-fase="4662" data-rodada="1" href="javascript:;">Primeira Fase</a>', pedidos = [];
  const buscar = async (url, h, corpo) => { pedidos.push([url.split('/').pop(), corpo]); return corpo ? JSON.stringify({ html: fx('fpfpe_fase1_2027.html') }) : pag; };
  const pe = await lerFonte({ tipo: 'fpfpe', id: 1904 }, 2027, buscar);
  assert.equal(pe.jogos.length, 2);
  assert.deepEqual(pedidos, [['jogos.php?q=1904', undefined], ['jogos_ajax_ver2.php', { idcampeonato: '1904', idfase: '4662', rodada: '1' }]]);
  const g = await lerFonte({ tipo: 'ge', pagina: 'pe/futebol/campeonato-pernambucano' }, 2027, async () => fx('ge_pernambucano.html'));
  assert.ok(g.jogos.every(j => j.data.startsWith('2027')), 'os jogos de outubro e novembro são do turno dos pequenos');
  const lista = ano => async () => `<a href="jogos.php?q=1643">Campeonato Goiano de Profissionais da 1ª Divisão / ${ano}</a>`;
  assert.match((await lerFonte(COMPETICOES.GOIANO.fontes[0], 2027, lista(2026))).erro, /ainda não abriu a edição de 2027/);
});

test('memória entre leituras: o ge virou a rodada, e vale o que ele disse antes; o que a fonte diz hoje passa na frente', () => {
  const j = (o) => ({ casa: 'Sport', fora: 'Decisão', data: '2027-01-02', fase: 'liga', gc: 2, gf: 0, penC: null, penF: null, encerrado: true, adiado: false, ...o });
  // dia 1: só o ge tem o placar
  const dia1 = juntar({ fpfpe: [j({ gc: null, gf: null, encerrado: false })], ge: [j()] }, { minimo: 2 });
  assert.equal(dia1.gravar.length, 0);
  assert.deepEqual(dia1.aguardando[0].placares, [{ fonte: 'ge', gc: 2, gf: 0 }]);
  // dia 2: a federação publicou e o ge já mostra a 2ª rodada
  const dia2 = () => ({ fpfpe: [j()], ge: [j({ casa: 'Maguary', fora: 'Sport', data: '2027-01-06', gc: null, gf: null, encerrado: false })] });
  assert.equal(juntar(dia2(), { minimo: 2 }).gravar.length, 0, 'sem memória o jogo ficaria esperando para sempre');
  const r = juntar(comMemoria(dia2(), dia1.aguardando), { minimo: 2 });
  assert.deepEqual(r.gravar.map(g => [g.casa, g.gc, g.gf, g.fora, g.fontes.join('+')]), [['Sport', 2, 0, 'Decisão', 'fpfpe+ge']]);
  // se o ge ainda mostra o jogo e corrigiu o placar, vale o de hoje
  const corrigido = comMemoria({ fpfpe: [j({ gc: 1 })], ge: [j({ gc: 1 })] }, dia1.aguardando);
  assert.equal(juntar(corrigido, { minimo: 2 }).gravar[0].gc, 1);
  // sem a federação, o lembrado não conta duas vezes como fonte
  assert.equal(juntar(comMemoria({ ge: [j()] }, dia1.aguardando), { minimo: 2 }).gravar.length, 0);
});

test('PR, SC, PE, BA, CE e GO: tabela completa, grupos do regulamento, nomes das fontes reconhecidos', () => {
  const E = JSON.parse(fs.readFileSync(`${RAIZ}/data/2027/estaduais_jogos.json`, 'utf8')).competicoes, P = JSON.parse(fs.readFileSync(`${RAIZ}/data/2027/fontes/estaduais_tabelas_pdf.json`, 'utf8'));
  for (const [id, cfg] of Object.entries(TABELA_DA_FEDERACAO)) {
    assert.deepEqual(E[id].grupos, cfg.grupos, id);
    assert.equal(tabelaDaFederacao(id, E[id].tabela.map(j => ({ ...j, fase: 'liga' }))).length, cfg.jogos, id);
    assert.ok(E[id].tabela.every(j => /^2027-0[12]-/.test(j.data) && j.rodada >= 1), id);
    // competições do app desde 15/12/2026: o placar vai para resultados.json, e toda fase que a fonte nomeia o formato tem
    assert.equal(COMPETICOES[id].destino, 'resultados', id); assert.deepEqual(appDe(id).times, E[id].participantes, id);
  }
  // no PDF vale a data-base até o jogo ter horário marcado
  const g = P.GOIANO.jogos.find(j => j.casa === 'Goiatuba' && j.rodada === 1), um = h => tabelaDaFederacao('GOIANO', [{ casa: g.casa, fora: g.fora, data: '2027-01-06', fase: 'liga', ...h }], P.GOIANO.jogos).find(j => j.casa === g.casa && j.fora === g.fora);
  assert.deepEqual(um({}), { casa: 'Goiatuba', fora: 'Rio Verde', rodada: 1, data: '2027-01-07', provisoria: true });
  assert.deepEqual(um({ hora: '20:00' }), { casa: 'Goiatuba', fora: 'Rio Verde', rodada: 1, data: '2027-01-06' });
  assert.throws(() => tabelaDaFederacao('CATARINENSE', []), /pede 45/);
  const t = tradutor(TABELA_DA_FEDERACAO.BAIANO.grupos.flat());
  assert.deepEqual(['Feira FC', 'Barcelona de Ilhéus', 'Fluminense', 'SSA FC', 'Porto', 'Vitória'].map(n => t(n).nome), ['Feira Forte', 'Feira Forte', 'Fluminense de Feira', 'SSA', 'Porto-BA', 'Vitória']);
});

// ---- Série A pela API da CBF (19/12/2026)
const cbfJogo = (casa, fora, rodada, data, gc = null, gf = null, hora = '16:00', ids = []) => ({ rodada: String(rodada), data: ' ' + data.split('-').reverse().join('/'), hora, mandante: { id: ids[0] || null, nome: casa, gols: gc === null ? null : String(gc), panaltis: '0' }, visitante: { id: ids[1] || null, nome: fora, gols: gf === null ? null : String(gf), panaltis: '0' } });
const anosDaA = { campeonatos: [{ nome: 'Campeonato Brasileiro', categorias: [{ nome: 'Série A', anos: '2026,2027', id_campeonato: '111,222' }] }] };

test('Série A: os nomes que a CBF usou em 2026 acham os 20 clubes na tabela de 2027', () => {
  const tab = appDe('A').tabela, t = tradutorPorChave(tab, { porIdCbf: NOMES }), achados = new Set();
  const usados = new Map(['A', 'B'].flatMap(s => cbf(JSON.parse(fs.readFileSync(`${RAIZ}/data/cbf/${s}/2026.json`, 'utf8')).jogos)).map(g => [g.idCasa, g.casa]));
  for (const [idCasa, casa] of usados) for (const j of tab.filter(x => x.rodada <= 2)) { const x = t({ casa, idCasa, fora: j.fora }); if (x.jogo) achados.add(x.jogo.casa); const y = t({ casa: j.casa, fora: casa, idFora: idCasa }); if (y.jogo) achados.add(y.jogo.fora); }
  assert.deepEqual([...achados].sort(), [...timesDe('A')].sort());
  assert.equal(t({ casa: 'Atlético Mineiro', idCasa: '62194', fora: 'Juventude' }).jogo.casa, 'Atlético-MG', 'o id da SAF não é o da tabela NOMES');
});

test('Série A pela ingestão: só as rodadas com jogo sem placar, e vale o dia da CBF, não a data-base', async () => {
  const tab = appDe('A').tabela.filter(j => j.rodada <= 3).map(j => ({ ...j, data: ['2027-01-27', '2027-02-03', '2027-02-10'][j.rodada - 1] }));
  const guardados = tab.filter(j => j.rodada === 1).map(j => ({ comp: 'A', casa: j.casa, fora: j.fora, gc: 1, gf: 0 }));
  assert.deepEqual(rodadasSemPlacar('A', tab, guardados), [2, 3]);
  assert.deepEqual(rodadasSemPlacar('A', tab, guardados.slice(1)), [1, 2, 3], 'um jogo adiado mantém a rodada dele na leitura');
  const pedidos = [], buscar = async url => {
    pedidos.push(url); if (/anos$/.test(url)) return JSON.stringify(anosDaA);
    const r = +url.match(/rodada\/(\d+)/)[1];
    return JSON.stringify({ jogos: [{ grupo: 'GRUPO ÚNICO', jogo: r === 2 ? [cbfJogo('Flamengo', 'Athletico Paranaense', 2, '2027-02-04', 2, 1, '21:30')] : [cbfJogo('Palmeiras', 'Vasco da Gama Saf', 3, '2027-02-11', null, null, '00:00')] }] });
  };
  const r = await lerCompeticao('A', [], 2027, buscar, tab, [], [2, 3]);
  assert.deepEqual(pedidos.slice(1).map(u => u.match(/campeonato\/(\d+)\/rodada\/(\d+)/).slice(1).join('/')), ['222/2', '222/3'], 'a edição de 2027 e só as duas rodadas');
  assert.deepEqual(r.gravar.map(g => [g.casa, g.fora, g.gc, g.gf, g.data]), [['Flamengo', 'Athletico-PR', 2, 1, '2027-02-04']], 'a data é a da CBF');
  assert.equal(aplicar([], 'A', r.gravar, tab, '2027-02-04').novos.length, 0, 'no dia do jogo, não: o placar pode ser parcial');
  assert.deepEqual(aplicar([], 'A', r.gravar, tab, '2027-02-05').novos[0], { comp: 'A', casa: 'Flamengo', fora: 'Athletico-PR', gc: 2, gf: 1, data: '2027-02-04', rodada: 2, fontes: ['cbf'] });
  assert.deepEqual(datasDaFonte(tab, r.lidos, {}, '2027-02-05'), { 'Flamengo|Athletico-PR': { data: '2027-02-04', hora: '21:30' }, 'Palmeiras|Vasco': { data: '2027-02-11' } }, 'meia-noite é hora ainda não marcada');
});

test('jogo adiado: sem dia novo na CBF fica sem data e para de cobrar; com dia novo, cobra no dia seguinte a ele', () => {
  const tab = [['A', 'B'], ['C', 'D'], ['E', 'F']].map(([casa, fora]) => ({ casa, fora, rodada: 5, data: '2027-03-10' }));
  const lido = (casa, fora, dataDaFonte, encerrado, hora = '19:00') => ({ casa, fora, rodada: 5, dataDaFonte, hora, encerrado });
  const rodada = [lido('A', 'B', '2027-03-10', true), lido('C', 'D', '2027-03-11', true)], velho = lido('E', 'F', '2027-03-10', false);
  const deve = (datas, dia) => oQueLer([{ id: 'A', tabela: tab.map(t => ({ ...t, data: datas[`${t.casa}|${t.fora}`]?.data ?? (datas[`${t.casa}|${t.fora}`] ? null : t.data) })) }], [['A', 'B'], ['C', 'D']].map(([casa, fora]) => ({ comp: 'A', casa, fora, gc: 1, gf: 1 })), dia).length;
  const dois = datasDaFonte(tab, [...rodada, velho], {}, '2027-03-12');
  assert.equal(dois['E|F'].data, '2027-03-10', 'até dois dias depois pode ser só o placar que atrasou'); assert.equal(deve(dois, '2027-03-13'), 1);
  const tres = datasDaFonte(tab, [...rodada, velho], dois, '2027-03-13');
  assert.deepEqual(tres['E|F'], { data: null, adiado: true }); assert.equal(deve(tres, '2027-04-30'), 0);
  const marcado = datasDaFonte(tab, [lido('E', 'F', '2027-05-19', false, '21:30')], tres, '2027-05-03');
  assert.deepEqual(marcado['E|F'], { data: '2027-05-19', hora: '21:30' }); assert.equal(deve(marcado, '2027-05-19'), 0); assert.equal(deve(marcado, '2027-05-20'), 1);
  // a rodada inteira sem placar é problema da fonte: as datas ficam e a cobrança (e o alarme) continua
  const parada = datasDaFonte(tab, [lido('A', 'B', '2027-03-10', false), lido('C', 'D', '2027-03-11', false), velho], {}, '2027-03-20');
  assert.ok(Object.values(parada).every(x => x.data)); assert.equal(deve(parada, '2027-03-20'), 1);
});

test('Copa do Brasil de 2027: os 20 jogos da 1ª fase, como a API da CBF os escreve, casam com a chave do app', () => {
  const tab = appDe('CB').tabela.filter(j => j.fase === 'fase1'), nomeNaCbf = JSON.parse(fs.readFileSync(`${RAIZ}/data/2027/fontes/copa_do_brasil_2027.json`, 'utf8')).nomeNaCbf, t = tradutorPorChave(tab, { porIdCbf: porIdCbf(), nomeNaCbf });
  // num_jogo;data;hora;id;mandante;id;visitante, lido em 19/12/2026
  const jogos = fx('cbf_cb_fase1_2027.txt').trim().split('\n').map(l => l.split(';')).map(([, , , idCasa, casa, idFora, fora]) => t({ casa, idCasa, fora, idFora }));
  assert.deepEqual(jogos.filter(x => !x.jogo), []); assert.equal(new Set(jogos.map(x => x.jogo)).size, 20);
});
