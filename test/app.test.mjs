// O app montado em texto, sem navegador: cada seção de cada competição e cada área têm de
// renderizar com os dados de verdade, sem erro e sem número quebrado. O visual é conferido
// no navegador.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { build } from 'vite';

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
// Dentro de node_modules para que o pacote gerado ache o React; não vai para o git.
const SAIDA = path.join(RAIZ, 'node_modules', '.brasileirao-ssr');
await build({ configFile: path.join(RAIZ, 'vite.config.js'), logLevel: 'silent', build: { ssr: path.join(RAIZ, 'app', 'ssr.jsx'), outDir: SAIDA, emptyOutDir: true } });
const app = await import(pathToFileURL(path.join(SAIDA, 'ssr.js')).href);

const texto = html => html.replace(/<!-- -->/g, '').replace(/<[^>]+>/g, ' ').replace(/&#x27;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/\s+/g, ' ');
const ver = (t, rotulo) => assert.ok(!/undefined|NaN|\[object|Infinity/.test(t), `${rotulo}: valor quebrado em "${(t.match(/.{40}(undefined|NaN|\[object|Infinity).{40}/) || [''])[0]}"`);
const tela = inicial => texto(app.renderizar(inicial));
const comNumeros = app.COMPETICOES.filter(c => !c.aguardando);

test('cada seção de cada competição renderiza com a projeção publicada', () => {
  for (const comp of comNumeros) for (const s of app.SECOES.filter(x => !x.quando || x.quando(comp))) {
    const t = tela({ comp: comp.id, secao: s.id, favorito: comp.times[3] });
    ver(t, `${comp.id} ${s.id}`);
    assert.ok(t.includes('Brasileirão 2027') && t.includes(comp.nome), `${comp.id} ${s.id}: cabeçalho`);
    assert.ok(comp.times.some(c => t.includes(c)), `${comp.id} ${s.id}: nenhum clube na tela`);
  }
});

test('navegação em dois níveis: três grupos, as competições do grupo, as seções da competição e a barra de baixo', () => {
  const t = tela({ comp: 'B' });
  for (const x of ['Nacional', 'Copas', 'Estadual', 'Série A', 'Série B', 'Série C', 'Série D', 'Projeção', 'Jogos', 'Mata-mata', 'Uma temporada', 'Evolução', 'Competições', 'Clube', '2028', 'Ajustes']) assert.ok(t.includes(x), x);
  assert.ok(!t.includes('Paulistão A1') && !t.includes('Libertadores'), 'só as competições do grupo aberto');
  assert.ok(!tela({ comp: 'A' }).includes('Mata-mata'), 'pontos corridos não tem a seção de mata-mata');
  assert.ok(tela({ comp: 'A1' }).includes('Paulistão A2'));
});

test('projeção: todos os clubes, as colunas da competição, "<1" no lugar de zero e o favorito marcado', () => {
  // até 48 clubes, todos na tela; acima disso, os 40 primeiros e o botão para ver o resto
  for (const comp of comNumeros) { const t = tela({ comp: comp.id }), L = app.PUBLICADA.competicoes[comp.id].linhas;
    if (comp.times.length <= 48) for (const c of comp.times) assert.ok(t.includes(c), `${comp.id}: ${c}`);
    else assert.ok(t.includes(`Mostrar os outros ${comp.times.length - 40} clubes`) && t.includes([...L].sort((a, b) => b.ev.titulo - a.ev.titulo)[0].time), comp.id); }
  const a = tela({ comp: 'A' });
  for (const col of ['Título', 'Lib.', 'Pré', 'Sula', 'Queda', 'Em que posição cada um termina', 'Quantos pontos bastam', 'Premissas e como foi calculado', 'Tabela oficial, nenhum jogo disputado']) assert.ok(a.includes(col), col);
  assert.ok(!/ 0,0 | 100 /.test(a.split('Em que posição')[0].split('Queda')[1] || ''), 'nenhuma chance aparece como 0 ou 100');
  assert.ok(app.renderizar({ comp: 'A', favorito: 'Bahia' }).includes('class="favorito"'));
  const a1 = tela({ comp: 'A1' });
  for (const v of ['Chances', 'Pontos', 'Posições']) assert.ok(a.includes(v), `vista ${v} na Série A`);
  assert.ok(tela({ comp: 'LIB' }).includes('Até onde vai') && tela({ comp: 'D' }).includes('Até onde vai'), 'vista "até onde vai" nas copas e na Série D');
  assert.ok(a1.includes('Variação') && a1.includes('Tabela oficial, nenhum jogo disputado') && a1.includes('Série A') && a1.includes('sem série'), 'Paulistão: variação, tabela oficial e a série nacional ao lado do clube');
  assert.ok(a1.includes('rende menos dentro do estadual'));
});

test('jogos: com tabela, a rodada atual com as três chances e o campo de placar; sem tabela, a chance contra cada adversário', () => {
  const a1 = tela({ comp: 'A1', secao: 'jogos' }), html = app.renderizar({ comp: 'A1', secao: 'jogos' });
  assert.ok(a1.includes('Rodada 1 de 8') && a1.includes('Capivariano') && a1.includes('mandante') && a1.includes('dom, 10/01') && a1.includes('Por data, todas as competições'));
  assert.equal((html.match(/type="number"/g) || []).length, 16, 'oito jogos, dois campos de placar cada');
  const a = tela({ comp: 'A', secao: 'jogos', favorito: 'Vasco' });
  assert.ok(a.includes('Rodada 1 de 38') && /qua, 27\/01|qui, 28\/01/.test(a) && a.includes('Vila Nova') && !a.includes('A tabela ainda não saiu'), 'Série A: tabela da CBF desde 19/12');
  const b = tela({ comp: 'B', secao: 'jogos', favorito: 'Botafogo' });
  assert.ok(b.includes('A tabela ainda não saiu') && b.includes('Botafogo contra') && b.includes('Internacional'));
});

test('rodada atual: a do próximo dia com jogo; jogo adiado não prende a tela na rodada dele', () => {
  const j = (rodada, data, placar = null) => ({ rodada, data, placar });
  const jogos = [j(5, '2027-03-10', [1, 0]), j(5, null), j(6, '2027-03-13'), j(6, '2027-03-14'), j(7, '2027-03-20')];
  assert.equal(app.rodadaAtual(jogos, '2027-03-12'), 6, 'adiado sem data');
  assert.equal(app.rodadaAtual([...jogos.slice(0, 1), j(5, '2027-08-11'), ...jogos.slice(2)], '2027-03-12'), 6, 'adiado para agosto');
  assert.equal(app.rodadaAtual(jogos, '2027-03-15'), 7);
  assert.equal(app.rodadaAtual([j(5, '2027-03-20'), j(7, '2027-03-20'), j(7, '2027-03-20')], '2027-03-15'), 7, 'no mesmo dia, a rodada com mais jogos');
  assert.equal(app.rodadaAtual([j(37, '2027-11-28', [0, 0]), j(38, '2027-12-01', [0, 0])], '2027-12-05'), undefined, 'acabou: a tela fica na última');
  assert.deepEqual([{ data: '2027-03-14', hora: '18:30' }, { data: '2027-03-14', hora: '16:00' }, { data: '2027-03-14' }, { data: null }].map(app.quandoBR), ['dom, 14/03, 18h30', 'dom, 14/03, 16h', 'dom, 14/03', 'data a definir']);
});

test('"e se": avisa que os números não são os publicados e espera a simulação do aparelho', () => {
  const placares = { 'A1|Capivariano|Palmeiras': { comp: 'A1', casa: 'Capivariano', fora: 'Palmeiras', gc: 2, gf: 0, rodada: 1, data: '2027-01-10' } };
  const t = tela({ comp: 'A1', placares });
  assert.ok(t.includes('E se.') && t.includes('1 placar digitado') && t.includes('Voltar ao publicado') && t.includes('Simulando 10.000 temporadas'));
  const m = tela({ comp: 'A', ajustes: { preset: 'base', drift: 15 } });
  assert.ok(m.includes('modelo alterado nos Ajustes'));
  // com o resultado do aparelho em mãos, a tela mostra o jogo como digitado
  const j = tela({ comp: 'A1', secao: 'jogos', placares, calculada: app.PUBLICADA.competicoes.A1 });
  assert.ok(j.includes('placar digitado por você'));
  assert.ok(!tela({ comp: 'A1' }).includes('E se.'));
});

test('Supercopa e Recopa: os jogos marcados com as chances, sem fases nem mata-mata, e a decisão no cartão do clube', () => {
  for (const comp of comNumeros.filter(c => c.formato === 'final')) {
    const ids = app.SECOES.filter(x => !x.quando || x.quando(comp)).map(x => x.id);
    assert.deepEqual(ids, ['projecao', 'jogos', 'temporada', 'evolucao'], comp.id);
    const p = tela({ comp: comp.id }), j = tela({ comp: comp.id, secao: 'jogos' });
    assert.ok(p.includes('Jogos marcados, nenhum disputado') && p.includes('Título') && !p.includes('Projeção sobre projeção'), comp.id);
    assert.ok(j.includes(comp.tabela.length > 1 ? 'empate no agregado vai aos pênaltis' : 'empate vai aos pênaltis') && j.includes('gols esperados'), comp.id);
  }
  const r = tela({ comp: 'RECOPA', secao: 'jogos' });
  assert.ok(/ida, \w+, 17\/02/.test(r) && /volta, \w+, 24\/02/.test(r) && r.includes('Boca Juniors'), r);
  const c = tela({ area: 'clube', favorito: 'Palmeiras' });
  assert.ok(c.includes('Abrir Recopa'));
  const sup = app.COMPETICOES.find(x => x.id === 'SUPER');
  if (sup.aguardando) assert.ok(tela({ comp: 'SUPER' }).includes('ainda sem números'));
  else assert.ok(/final, \w+, 24\/01, campo neutro/.test(tela({ comp: 'SUPER', secao: 'jogos' })) && c.includes('Supercopa, final') && c.includes('campo neutro'));
});

test('Série D e copas: aviso de projeção sobre projeção em todas as seções, e as telas próprias de cada uma', () => {
  for (const s of ['projecao', 'jogos', 'matamata', 'temporada', 'evolucao']) { const t = tela({ comp: 'D', secao: s }); assert.ok(t.includes('Projeção sobre projeção') && !t.includes('ainda sem números'), `D ${s}`); }
  for (const id of ['A', 'B', 'C', 'CB', 'LIB', 'SULA', 'A1', 'A2']) assert.ok(!tela({ comp: id }).includes('Projeção sobre projeção'), id);
  const d = tela({ comp: 'D' });
  for (const x of ['Todos os grupos', 'Grupo A1', 'Top 4', 'Oit.', 'Quar.', 'Acesso', 'Ordem pela chance de acesso', 'Em que posição do grupo cada um termina', 'Passa do grupo: o 4º faz', 'Antes da tabela oficial', 'app de 2026']) assert.ok(d.includes(x), 'D: ' + x);
  const dj = tela({ comp: 'D', secao: 'jogos', favorito: 'Portuguesa-SP' }), linhasDj = app.renderizar({ comp: 'D', secao: 'jogos', favorito: 'Portuguesa-SP' }).match(/<th scope="row" class="clube"><span class="nome-clube">(?:<img[^>]*>|<span class="escudo[^"]*"[^>]*><\/span>)<span class="n">[^<]+/g).map(x => x.split('>').at(-1));
  assert.ok(dj.includes('Portuguesa-SP contra') && dj.includes('os grupos são projetados'));
  assert.deepEqual(linhasDj.sort(), app.COMPETICOES.find(c => c.id === 'D').grupos.find(g => g.times.includes('Portuguesa-SP')).times.filter(t => t !== 'Portuguesa-SP').sort(), 'Série D, jogos: só os cinco adversários do grupo');
  const dm = tela({ comp: 'D', secao: 'matamata' });
  for (const x of ['2ª fase', '3ª fase', 'Oitavas', 'Quartas', 'Sobe', 'Semifinal', 'Final', 'Título', 'reordenados pela campanha', 'Playoff de acesso']) assert.ok(dm.includes(x), 'D mata-mata: ' + x);
  const dt = tela({ comp: 'D', secao: 'temporada' });
  assert.ok(dt.includes('Campeão:') && dt.includes('Sobem:') && dt.includes('Grupo A16') && dt.includes('32 confrontos') && dt.includes('Os 480 jogos dos grupos') && !dt.includes('Classificação da fase de liga'));
  const cb = tela({ comp: 'CB' });
  for (const x of ['1ª fase sorteada pela CBF', 'Oit.', 'Quar.', 'Semi', 'Final', 'Título', 'Ordem por quem vai mais longe', 'Série A', 'confrontos da 2ª fase em diante sorteados de novo', 'cresce a cada data de jogo da copa']) assert.ok(cb.includes(x), 'CB: ' + x);
  assert.ok(!cb.includes('Pts') && !cb.includes('Quantos pontos bastam') && !cb.includes('Em que posição'), 'copa sem grupos não tem pontos nem posições');
  const cbt = tela({ comp: 'CB', secao: 'temporada' });
  for (const x of ['1ª fase: 20 confrontos', '2ª fase: 40 confrontos', '5ª fase: 16 confrontos', 'Semifinal: 2 confrontos', 'Final: ', 'Da 2ª fase em diante, os confrontos desta temporada também foram sorteados']) assert.ok(cbt.includes(x), 'CB temporada: ' + x);
  const cbj = tela({ comp: 'CB', secao: 'jogos' });
  for (const x of ['Os 20 jogos da 1ª fase', 'Vitória-ES', 'Porto-BA', '1ª fase, ', '06/01', 'Os jogos']) assert.ok(cbj.includes(x), 'CB jogos: ' + x);
  assert.ok(!cbj.includes('Os confrontos ainda não foram sorteados') && !cbj.includes('Rodada 1 de 1'));
  const cbf = tela({ comp: 'CB', secao: 'classificacao' });
  for (const x of ['Como sai cada confronto', '40 clubes', '60 clubes', '8 clubes', 'a até 800 km', 'regulamento de 2027']) assert.ok(cbf.includes(x), 'CB fases: ' + x);
  const lib = tela({ comp: 'LIB' });
  for (const x of ['Brasileiros', 'River Plate', 'The Strongest', 'Aucas', 'Em que posição do grupo cada um termina', 'Passa do grupo: o 2º faz', 'a cada quilômetro que o visitante sobe', 'Boca Juniors']) assert.ok(lib.includes(x), 'LIB: ' + x);
  // a chave sorteada pela Conmebol em 17/12: os jogos marcados, quem pode chegar a cada confronto e a chance de passar
  const lj = tela({ comp: 'LIB', secao: 'jogos', favorito: 'Santos' });
  for (const x of ['sorteio da Conmebol de 17/12/2026', 'Fase 1', 'Real Potosí × Melgar', 'Real Potosí ou Melgar × Athletico-PR', 'Everton de Viña del Mar × Santos', 'Passa: Santos ', 'O Santos decide em casa', 'América de Cali ou Coquimbo Unido', 'Os grupos saem em 17/03/2027', 'Santos contra']) assert.ok(lj.includes(x), 'LIB jogos: ' + x);
  assert.ok(!lj.includes('ainda não foram sorteados') && lib.includes('Fases prévias sorteadas pela Conmebol') && lib.includes('com os grupos e o mata-mata sorteados de novo'));
  const sj = tela({ comp: 'SULA', secao: 'jogos' });
  for (const x of ['Guaraní-PAR × Cerro Porteño', 'Libertad-ECU × LDU Quito', 'fase 1, ida', 'Os grupos saem em 17/03/2027']) assert.ok(sj.includes(x), 'SULA jogos: ' + x);
  assert.ok(tela({ comp: 'SULA' }).includes('Fase 1 sorteada pela Conmebol') && tela({ comp: 'SULA', secao: 'temporada' }).includes('Dos grupos em diante, os confrontos desta temporada'));
  const lt = tela({ comp: 'LIB', secao: 'temporada' });
  assert.ok(lt.includes('Fase de grupos, como saiu no sorteio') && lt.includes('Grupo H') && lt.includes('Fase 2: 8 confrontos') && lt.includes('Os 96 jogos dos grupos'));
  // adversários prováveis: as duas leituras
  const ag = tela({ comp: 'CB', secao: 'matamata', favorito: 'Palmeiras' }), as = tela({ comp: 'CB', secao: 'matamata', favorito: 'Palmeiras', leituraAdv: 'se' });
  assert.ok(ag.includes('Em todas as temporadas') && ag.includes('Se chegar à fase') && ag.includes('contando as em que ele não chega lá') && !ag.includes('Joga a fase em'));
  assert.ok(as.includes('Só as temporadas em que o Palmeiras chega a cada fase') && as.includes('Joga a fase em 28% das temporadas') && !as.includes('número instável'), 'CB, se chegar: a base de cada fase');
  assert.ok(tela({ comp: 'CB', secao: 'matamata', favorito: 'Capivariano', leituraAdv: 'se' }).includes('poucas, número instável'), 'fase rara: aviso de amostra pequena');
  const cq = tela({ comp: 'C', secao: 'matamata', favorito: 'Guarani', leituraAdv: 'se' });
  assert.ok(cq.includes('a soma passa de 100%'), 'quadrangular: três adversários');
  const sm = tela({ comp: 'SULA', secao: 'matamata' });
  assert.ok(sm.includes('terceiro de grupo da Libertadores') && sm.includes('Playoff'));
  assert.ok(tela({ comp: 'CB' }).includes('06/01'));
});

test('clube, 2028 e ajustes', () => {
  const vazio = tela({ area: 'clube' }); ver(vazio, 'clube vazio'); assert.ok(vazio.includes('Escolha um clube'));
  for (const c of ['Botafogo', 'Palmeiras', 'Guarani', 'Juventus', 'Capivariano']) {
    const t = tela({ area: 'clube', favorito: c }); ver(t, 'clube ' + c);
    assert.ok(t.includes('Força') && t.includes('força de partida') && t.includes('Próximos jogos'), c);
  }
  const bot = tela({ area: 'clube', favorito: 'Botafogo' });
  assert.ok(bot.includes('clube do G12 na Série B') && bot.includes('Série B') && bot.includes('Onde joga em 2028') && bot.includes('sobe pelo playoff'));
  const pal = tela({ area: 'clube', favorito: 'Palmeiras' });
  assert.ok(pal.includes('Paulistão A1') && pal.includes('Série A') && pal.includes('Capivariano') && pal.includes('dom, 10/01'), 'duas competições e o próximo jogo com data');
  const cap = tela({ area: 'clube', favorito: 'Capivariano' });
  assert.ok(cap.includes('Série D') && cap.includes('pontos no grupo') && cap.includes('Copa do Brasil') && cap.includes('sobe da Série D'), 'Série D, Copa do Brasil e o caminho para 2028');
  // copas: quem joga a Libertadores também tem o cartão da Sul-Americana (pode descer); quem não joga copa continental não tem nenhum
  const fla = tela({ area: 'clube', favorito: 'Flamengo' }), mir = tela({ area: 'clube', favorito: 'Mirassol' }), vas = tela({ area: 'clube', favorito: 'Vasco' });
  assert.ok(fla.includes('Abrir Libertadores') && fla.includes('Abrir Copa do Brasil') && fla.includes('Abrir Sul-Americana') && fla.includes('Só nas temporadas em que o Flamengo cai da Libertadores'));
  assert.ok(mir.includes('Abrir Copa do Brasil') && !mir.includes('Abrir Libertadores') && !mir.includes('Abrir Sul-Americana'));
  assert.ok(vas.includes('Abrir Sul-Americana') && !vas.includes('Abrir Libertadores') && !vas.includes('cai da Libertadores'));
  assert.ok(!app.CLUBES.some(c => c.startsWith('Vaga em aberto') || c === 'Boca Juniors'), 'vaga e clube estrangeiro não são escolhíveis');
  const y = tela({ area: '2028' }); ver(y, '2028');
  assert.ok(y.includes('Série A de 2028: 20 vagas') && y.includes('Flamengo') && y.includes('sobe da Série B') && y.includes('Premissa') && y.includes('Estados'));
  for (const [ini, textos] of [[{ serie: 'D' }, ['Série D de 2028: 96 vagas', 'vaga do estado', 'ranking da CBF', 'clube de fora da lista']], [{ aba: 'estados' }, ['Clubes de cada estado em 2028', 'Série D', 'SP']],
    [{ aba: 'copas' }, ['Brasileiros na Libertadores de 2028', 'Grupos', 'Pré', 'Flamengo']], [{ aba: 'copas', copa: 'sula' }, ['Brasileiros na Sul-Americana de 2028']],
    [{ aba: 'copas', copa: 'cb' }, ['Copa do Brasil de 2028: 128 vagas', '2ª fase', 'Paysandu']], [{ aba: 'ranking' }, ['Ranking Nacional de Clubes de 2028', 'refeitos dos jogos', 'dá o total publicado para 235 dos 235 clubes', 'Flamengo']],
    [{ aba: 'ranking', ranking: 'conmebol' }, ['Ranking de Clubes da Conmebol de 2028', 'fecha com a publicada em 308 dos 308 clubes', 'Boca Juniors', 'Grêmio', 'Só brasileiros', 'Campeonatos nacionais de 2027: quem pode ser campeão', 'Uruguai', 'Peñarol', 'o favorito foi campeão em']],
    [{ aba: 'ranking', ranking: 'conmebol', aberto: 'Grêmio|BRA' }, ['Grêmio: os pontos no ranking de 2028', 'o que 2027 acrescenta, na Libertadores', 'hoje é a 18ª']],
    [{ aba: 'ranking', ranking: 'conmebol', aberto: 'Internacional|BRA' }, ['não joga nenhuma das duas copas']],
    [{ aba: 'estaduais' }, ['Estaduais de 2027: quem é favorito', 'Rio de Janeiro', 'Flamengo', 'Amapá', 'Santos-AP', 'a publicar', 'Copas estaduais de 2027', 'Vale em 2028', 'Copa Paulista', 'Copa FGF', 'Série D + CB', '~07/03', '~17/10']],
    [{ aba: 'estaduais', uf: 'RJ' }, ['Estadual de Rio de Janeiro de 2027', 'O Carioca é simulado jogo a jogo', 'Top 4', 'CB 28', 'D 28', 'Madureira', 'Americano', 'Copa Rio de 2027', 'Termina: ~26/09 (quando terminou em 2026', 'clube de fora da lista', 'pulando quem ficou com a da Série D']],
    [{ aba: 'estaduais', uf: 'PA' }, ['Estadual de Pará de 2027', 'Classificação sorteada a cada temporada', 'Top 4', 'CB 28', 'D 28', 'correlação 0,63']],
    [{ aba: 'estaduais', uf: 'PE' }, ['Estadual de Pernambuco de 2027', 'O Pernambucano é simulado jogo a jogo', 'Íbis', 'Petrolina']],
    [{ aba: 'estaduais', uf: 'SP' }, ['Estadual de São Paulo de 2027', 'simulado jogo a jogo', 'Palmeiras']],
    [{ aba: 'ranking', ranking: 'mundial' }, ['Ranking da Conmebol para o Mundial de Clubes de 2029', 'Flamengo (campeão de 2025) e Palmeiras (campeão de 2026)', 'classificado', 'Estudiantes', 'Vaga pelo ranking', 'Campeão 2028', '48 clubes (hipótese)', 'Premissas da Libertadores de 2028']]]) {
    const t = tela({ area: '2028', ano2028: ini }); ver(t, '2028 ' + JSON.stringify(ini));
    for (const x of [...textos, 'Premissas de 2028', 'são sorteados a cada temporada']) assert.ok(t.includes(x), `2028 ${JSON.stringify(ini)}: ${x}`);
    assert.ok(!t.includes('ainda sem números'), 'nenhuma aba de 2028 fica vazia');
  }
  const nor = tela({ area: 'clube', favorito: 'Noroeste' });
  assert.ok(nor.includes('joga a Série D de 2028') && nor.includes('Copa do Brasil de 2028'), 'clube sem série nacional: a chance de entrar na Série D de 2028');
  assert.ok(tela({ area: 'clube', favorito: 'Flamengo' }).includes('Libertadores de 2028'));
  const aj = tela({ area: 'ajustes' }); ver(aj, 'ajustes');
  for (const x of ['Súmula', 'Gramado', 'Canarinho', 'Súmula é o padrão', 'Do aparelho', 'Conservador', 'Clube favorito', 'Nenhum placar digitado', '20.000 temporadas', 'Publicada', 'Solta em tudo', 'Presa em tudo', 'conteve 92% com a solta e 84% com a presa', 'na D é a solta que acerta', 'A publicada segue o clube: presa para os clubes das Séries A, B e C em qualquer competição e para os estrangeiros das copas continentais, solta para os demais (Série D e sem série)', 'regra adotada em 05/12, sem medida que a escolha', 'nenhuma forma previu melhor que a solta quem chega a cada fase, nem a que segue o clube', 'O Paulistão não tem medida', 'a incerteza de cada clube']) assert.ok(aj.includes(x), x);
});

test('o que a tela ganhou em 04/12: sigla do estado, ordenar pelo cabeçalho, o 16º, escolha por série e o detalhe de 2028', () => {
  const a = app.renderizar({ comp: 'A' }), ta = texto(a);
  // sigla do estado ao lado do nome; quem já a traz no nome fica sem
  assert.ok(a.includes('<span class="n">Flamengo</span><span class="uf">RJ</span>') && a.includes('<span class="n">Athletico-PR</span></span>'), 'sigla do estado');
  assert.ok(app.renderizar({ comp: 'LIB' }).includes('<span class="n">Boca Juniors</span><span class="uf" title="Argentina">ARG</span>'), 'sigla do país');
  // todo cabeçalho da tabela de chances ordena
  for (const c of ['Clube', 'Pts', 'Título', 'Lib.', 'Queda']) assert.ok(new RegExp(`<button type="button" class="ord">${c}</button>`).test(a), 'cabeçalho que ordena: ' + c);
  assert.ok(ta.includes('Toque no título de uma coluna para ordenar por ela'));
  for (const id of ['B', 'C', 'D', 'CB', 'LIB', 'SULA', 'A1', 'A2']) assert.ok(app.renderizar({ comp: id }).includes('class="ord"'), id + ': cabeçalho que ordena');
  assert.ok(app.renderizar({ comp: 'LIB', secao: 'jogos' }).includes('class="ord"') && app.renderizar({ comp: 'A', secao: 'temporada' }).includes('class="ord"'), 'as outras tabelas também ordenam');
  // quantos pontos bastam: o último que se salva, não o primeiro que cai
  assert.ok(ta.includes('Para não cair: o 16º, último a se salvar, faz') && !ta.includes('primeiro a cair'));
  assert.deepEqual(app.PUBLICADA.competicoes.A.cortes.map(c => c.pos), [1, 4, 5, 11, 16]);
  assert.ok(ta.includes('com a incerteza presa à força de partida, que é a publicada nesta série') && ta.includes('é puxada de volta à força de partida'));
  assert.ok(tela({ comp: 'D' }).includes('na Série D é a forma que acerta a largura das faixas de pontos') && !tela({ comp: 'D' }).includes('a forma é do clube'));
  // copas e Paulistão (05/12): a forma é do clube, rotulada como premissa, com o que foi e o que não foi medido
  for (const [id, x] of [['CB', 'nas copas, a regra não previu melhor nem pior que deixar todos soltos'], ['CB', 'para os demais (Série D e sem série) cresce sem limite'], ['LIB', 'os estrangeiros tratados como clubes de primeira divisão'], ['LIB', 'Aqui a escolha pesa: com o estrangeiro preso como o brasileiro'], ['SULA', 'ficou em 61% na Libertadores e 46% na Sul-Americana'], ['SULA', 'com o brasileiro preso e o estrangeiro solto seria 46% e 35%'], ['A1', 'no Paulistão não há medida']]) { const t = tela({ comp: id }); assert.ok(t.includes('Premissa de 05/12/2026, a forma é do clube') && t.includes(x), `${id}: ${x}`); }
  assert.ok(!tela({ comp: 'A1' }).includes('cresce a cada rodada futura, sem limite.'), 'o Paulistão já não é todo solto'); assert.ok(!tela({ comp: 'CB' }).includes('Aqui a escolha pesa'), 'o aviso é das copas continentais');
  assert.ok(tela({ comp: 'A', ajustes: { preset: 'conservador', drift: 15, volta: 1 } }).includes('modelo alterado nos Ajustes') && !tela({ comp: 'A', ajustes: { preset: 'conservador', drift: 15, volta: null } }).includes('E se.'));
  assert.ok(tela({ comp: 'B' }).includes('Para não cair: o 16º') && tela({ comp: 'C' }).includes('Para não cair: o 22º') && tela({ comp: 'A1' }).includes('Para não cair: o 14º'));
  // Clube: primeiro a série, depois o clube; no começo do ano, a força é um número só
  const vazio = app.renderizar({ area: 'clube' });
  assert.ok(vazio.includes('aria-label="Série do clube"') && vazio.includes('Escolher entre 20 clubes') && vazio.includes('<option value="Flamengo">Flamengo (RJ)</option>') && !vazio.includes('<option value="Botafogo">'), 'a lista abre na Série A');
  assert.ok(app.renderizar({ area: 'clube', favorito: 'Botafogo' }).includes('<option value="Botafogo" selected="">Botafogo (RJ)</option>'), 'com clube escolhido, a lista abre na série dele');
  const sp = tela({ area: 'clube', favorito: 'São Paulo' });
  assert.ok(sp.includes('No começo do ano a força é um número só, tirado dos pontos por jogo de 2026:') && sp.includes('marque 1% a menos e sofra 1% a mais'), 'São Paulo: um número, não ataque e defesa');
  const flaG4 = tela({ area: 'clube', favorito: 'Flamengo' }), gre = tela({ area: 'clube', favorito: 'Grêmio' });
  // desde 14/12, 11h53: o G4 saiu; Flamengo e Palmeiras têm o bônus
  assert.ok(flaG4.includes('tirado dos pontos por jogo de 2026 e do bônus de Flamengo e Palmeiras') && flaG4.includes('Flamengo ou Palmeiras +0,23') && !flaG4.includes('G4'), 'Flamengo: a peça do bônus');
  assert.ok(gre.includes('tirado dos pontos por jogo de 2026:') && !gre.includes('G4'), 'Grêmio: só a campanha');
  assert.ok(sp.includes('Em 2026, na Série A: 49 pontos em 38 jogos, 44 gols marcados (13º ataque) e 43 sofridos (3ª defesa) entre 20 clubes') && sp.includes('O modelo não herda esse perfil'), 'São Paulo: o que foi 2026');
  assert.ok(!sp.includes('gols marcados −') && sp.includes('Em que posição termina'));
  // 2028: toda linha abre um detalhe
  const fla = tela({ area: '2028', ano2028: { aba: 'ranking', aberto: 'Flamengo|RJ' } }); ver(fla, 'ranking aberto');
  for (const x of ['Flamengo: os pontos no ranking de 2028', 'já contados, de 2023 a 2026', 'o que 2027 acrescenta, já com o peso 5', 'Ao lado dos vizinhos de posição', 'Faixas que se cruzam']) assert.ok(fla.includes(x), 'ranking: ' + x);
  const spE = tela({ area: '2028', ano2028: { aba: 'estados', aberto: 'SP' } }); ver(spE, 'estado aberto');
  for (const x of ['São Paulo: quantos clubes em cada série de 2028', '6 clubes', '7 clubes', 'Em 2027 são 7', 'Os clubes do estado e a chance em cada série', 'Palmeiras', 'Guarani']) assert.ok(spE.includes(x), 'estado: ' + x);
  const serA = tela({ area: '2028', ano2028: { aberto: 'Palmeiras' } }); ver(serA, 'série aberta');
  for (const x of ['Onde o Palmeiras joga em 2028', 'Posição na Série A de 2027']) assert.ok(serA.includes(x), 'séries: ' + x);
  assert.ok(!serA.includes('Por qual caminho'), 'na Série A o caminho repetiria as duas barras de cima');
  const serB = tela({ area: '2028', ano2028: { serie: 'B', aberto: 'Botafogo' } }); ver(serB, 'série B aberta');
  for (const x of ['Onde o Botafogo joga em 2028', 'Por qual caminho', 'sobe direto (1º ou 2º)', 'sobe pelo playoff', 'Posição na Série B de 2027']) assert.ok(serB.includes(x), 'séries: ' + x);
  const cop = tela({ area: '2028', ano2028: { aba: 'copas', aberto: 'Flamengo' } }); ver(cop, 'copa aberta');
  for (const x of ['Copas continentais de 2028', 'Por onde vem a vaga na Libertadores', 'pela posição no Brasileiro de 2027', 'Copa do Brasil de 2028']) assert.ok(cop.includes(x), 'copas: ' + x);
  ver(tela({ area: '2028', ano2028: { aba: 'copas', copa: 'cb', aberto: 'Paysandu|PA' } }), 'Copa do Brasil aberta');
  ver(tela({ area: '2028', ano2028: { serie: 'D', aberto: 'Noroeste|SP' } }), 'Série D aberta');
  // Libertadores e Sul-Americana: a premissa dos potes está na tela
  assert.ok(tela({ comp: 'LIB' }).includes('com os potes prováveis') && tela({ comp: 'SULA' }).includes('com os potes prováveis'));
});

test('premissa dos estaduais na área 2028: a frase acompanha o que já entrou de 2027', () => {
  const f = app.fraseDosEstaduais, todos = ['AC', 'AL', 'AM', 'AP', 'BA', 'CE', 'DF', 'ES', 'GO', 'MA', 'MG', 'MS', 'MT', 'PA', 'PB', 'PE', 'PI', 'PR', 'RJ', 'RN', 'RO', 'RR', 'RS', 'SC', 'SE', 'TO'];
  // simulados jogo a jogo, pela visão de 2028 publicada: Paulistão e os nove de 14 e 15/12/2026
  assert.deepEqual(app.PUBLICADA.ano2028.estaduais2027.filter(e => e.como === 'simulado').map(e => e.uf).sort(), ['BA', 'CE', 'GO', 'MG', 'PE', 'PR', 'RJ', 'RS', 'SC', 'SP']);
  const nada = f({ encerrados: [], emAndamento: [], participantes: [], repetem2026: todos });
  assert.equal(nada, f(null)); assert.match(nada, /^Paulistão, Carioca, Mineiro, Gaúcho, Paranaense, Catarinense, Pernambucano, Baiano, Cearense e Goiano são simulados jogo a jogo\. Os outros 17 estaduais de 2027 são sorteados a cada temporada, pela classificação de 2026 e pela série de cada clube em 2027\./);
  assert.match(f(null, ['SP']), /^O Paulistão é simulado jogo a jogo\. Os outros 26 estaduais de 2027 são sorteados/);
  assert.match(nada, /Copas estaduais ainda sem resultado de 2027: campeão sorteado por igual/); assert.match(nada, /As copas regionais repetem 2026\.$/);
  // o que é simulado não entra na conta do que é sorteado, mesmo que a federação já tenha terminado
  const meio = f({ encerrados: ['AM', 'PB', 'RJ'], emAndamento: ['PA'], participantes: ['MT', 'RS'], repetem2026: todos.filter(u => !['AM', 'PB', 'RJ', 'PA', 'MT', 'RS'].includes(u)) });
  assert.match(meio, /^Paulistão, .* e Goiano são simulados jogo a jogo\. Dos outros 17 estaduais, 2 já têm o resultado de 2027 e 1 entra com a classificação parcial; os outros 14 são sorteados a cada temporada, pela classificação de 2026 e pela série de cada clube em 2027 \(1 deles já com a lista de quem joga\)\./);
  const fim = f({ encerrados: todos, emAndamento: [], participantes: [], repetem2026: [] });
  assert.match(fim, /^Paulistão, .* e Goiano são simulados jogo a jogo\. Dos outros 17 estaduais, 17 já têm o resultado de 2027\./);
  assert.equal(app.PUBLICADA.ano2028.estaduais.encerrados.length + app.PUBLICADA.ano2028.estaduais.emAndamento.length + app.PUBLICADA.ano2028.estaduais.participantes.length + app.PUBLICADA.ano2028.estaduais.repetem2026.length, 26);
});


test('clube: faixa de pontos, até onde vai nas copas e o cartão de cansaço e motivação com o que foi medido', () => {
  const pal = tela({ area: 'clube', favorito: 'Palmeiras' }), l = app.PUBLICADA.competicoes.A.linhas.find(x => x.time === 'Palmeiras');
  assert.ok(pal.includes(`de ${l.p10} a ${l.p90} em 8 de cada 10 temporadas; ${l.p50} na do meio`), 'faixa de pontos do clube');
  assert.ok(pal.includes('Salva 42') && pal.includes('Título 79'), 'linhas do que costuma bastar');
  const f2 = v => (v < 0 ? '−' : '+') + Math.abs(v).toFixed(2).replace('.', ','), ler = f => JSON.parse(fs.readFileSync(path.join(RAIZ, 'eval', 'out', f), 'utf8'));
  // motivação: a regra decidida em novembro, a frequência simulada e a conferência na base longa (eval/motivacao.mjs)
  const M = ler('motivacao.json').regraDeNovembro.morto;
  assert.ok(pal.includes('Cansaço e motivação') && pal.includes(`Sem objetivo no fim: ${Math.round(l.semObj.temporadas)}% das temporadas`) && pal.includes('divididos por 1,23'));
  assert.ok(pal.includes(`${f2(M.A.media)} ponto por jogo, com intervalo de ${f2(M.A.lo)} a ${f2(M.A.hi)}`), `conferência: ${f2(M.A.media)} [${f2(M.A.lo)}; ${f2(M.A.hi)}]`);
  assert.ok(M.A.hi < 0 && M.B.hi < 0 && ler('motivacao.json').regraDeNovembro.advMorto.A.lo > 0, 'na base longa o efeito existe dos dois lados do confronto');
  assert.ok(!pal.includes('não desconta motivação') && !pal.includes('não rendeu menos'), 'a leitura errada de 05/12 saiu da tela');
  // cansaço: as rodadas com copa nos 4 dias seguintes, pelo calendário e pela chance de o clube estar na fase
  const C = ler('congestao.json').efeitos;
  assert.equal(f2(C.depois.media), '−0,10'); assert.ok(C.depois.existe && C.depois.relevante && !C.antes.existe, 'calendário: o jogo de copa seguinte passou no limite, o anterior não');
  assert.ok(pal.includes('0,10 ponto a menos por jogo') && pal.includes('não está no modelo') && pal.includes('Antes de jogo de copa:'));
  const R = app.rodadasAntesDeCopa('A', 'Palmeiras'), r9 = R.find(x => x.rodada === 9), r1 = R.find(x => x.rodada === 1);
  assert.equal(R.length, 38); assert.equal(r9.data, '2027-04-04'); assert.ok(r9.p > 99 && r9.perto[0].comp === 'LIB' && r9.perto[0].data === '2027-04-07', '9ª rodada: domingo antes da 1ª rodada dos grupos da Libertadores');
  assert.equal(r1.p, 0, '1ª rodada: nenhuma data de copa do Palmeiras nos 4 dias seguintes');
  // clube de Série C: sem ajuste e sem a faixa do calendário
  const pon = tela({ area: 'clube', favorito: 'Ponte Preta' });
  assert.ok(pon.includes('não desconta o time sem objetivo') && !pon.includes('Antes de jogo de copa:'));
  // ajustes: a chave
  assert.ok(tela({ area: 'ajustes' }).includes('Time sem objetivo nas rodadas finais'));
});

test('escudos: todo nome de clube leva escudo, bandeira ou inicial; endereços só da CBF e do Commons, um por clube', () => {
  for (const comp of comNumeros) {
    const html = app.renderizar({ comp: comp.id, secao: 'projecao' });
    const nomes = html.match(/<span class="nome-clube[^"]*">.{0,900}?<span class="n">/g) || [];
    assert.ok(nomes.length >= Math.min(comp.times.length, 40), `${comp.id}: nomes na tela`);
    for (const n of nomes) assert.match(n, /^<span class="nome-clube[^"]*">(<img class="escudo (cbf|wikidata|wikipedia|bandeira)"[^>]*src="https:\/\/[^"]+"[^>]*>|<span class="escudo sem" aria-hidden="true" data-s=".">)/, `${comp.id}: ${n.slice(0, 160)}`);
  }
  const html = app.renderizar({ comp: 'A', secao: 'projecao' });
  // Série A inteira sem a plaquinha branca: Commons ou Wikipédia na frente, o da CBF de reserva
  for (const t of app.COMPETICOES.find(c => c.id === 'A').times) {
    const e = app.ESCUDOS[t];
    assert.ok(e && e.fonte !== 'cbf' && e.reserva?.length, `${t}: escudo sem fundo, com a reserva da CBF`);
  }
  assert.match(html, /<img class="escudo (wikidata|wikipedia)"[^>]*src="https:\/\/[a-z.]*wikimedia\.org\//, 'escudo sem fundo na tabela da Série A');
  // desde 18/12 nenhuma vaga de país está aberta; se uma voltar a aparecer, leva a bandeira
  const dadosClubes = JSON.parse(fs.readFileSync(path.join(RAIZ, 'data/2027/clubes.json'), 'utf8')).clubes, EN = { ARG: 'Argentina', BOL: 'Bolivia', CHI: 'Chile', COL: 'Colombia', ECU: 'Ecuador', PAR: 'Paraguay', PER: 'Peru', URU: 'Uruguay', VEN: 'Venezuela' };
  const vaga = app.COMPETICOES.find(c => c.id === 'LIB').times.find(t => dadosClubes[t]?.vaga);
  if (vaga) assert.ok(app.renderizar({ comp: 'LIB', secao: 'projecao' }).includes(`Flag_of_${EN[dadosClubes[vaga].pais]}.svg`), `vaga de país com a bandeira (${vaga})`);
  const usados = {};
  for (const [t, e] of Object.entries(app.ESCUDOS)) {
    assert.match(e.url, e.fonte === 'cbf' ? /^https:\/\/conteudo\.cbf\.com\.br\/clubes\/\d+\/escudo\.jpg$/ : /^https:\/\/[a-z.]*wikimedia\.org\//, t);
    for (const r of e.reserva || []) assert.match(r, /^https:\/\/conteudo\.cbf\.com\.br\/clubes\/\d+\/escudo\.jpg$/, `${t}: reserva`);
    assert.ok(!usados[e.url], `${t} e ${usados[e.url]} com o mesmo escudo`); usados[e.url] = t;
  }
});

test('pedidos de 05/12 (noite): classificação atual, potes, histórico, últimas temporadas e Série D de 2028', () => {
  const a = tela({ comp: 'A', secao: 'classificacao' });
  assert.ok(a.includes('Nenhum jogo de 2027 com placar') && a.includes('Flamengo') && a.includes('GP'), 'Série A: tabela zerada');
  const d = tela({ comp: 'D', secao: 'classificacao' });
  assert.ok(d.includes('Grupo A1') && d.includes('Manaus'), 'Série D: um grupo por tabela');
  const lib = tela({ comp: 'LIB', secao: 'classificacao' });
  for (const x of ['Pote 1', 'Pote 4', 'os 4 que passam da Fase 3', 'Palmeiras', 'Quem entra em cada fase']) assert.ok(lib.includes(x), 'Libertadores: ' + x);
  const sp = tela({ comp: 'SULA', secao: 'classificacao' });
  for (const x of ['Potes prováveis do sorteio dos grupos', 'os 4 eliminados da Fase 3 da Libertadores', 'Pote 1', 'Pote 4', 'LDU Quito', 'com menos de 1%']) assert.ok(sp.includes(x), 'Sul-Americana: ' + x);
  assert.ok(!sp.includes('terceiros colocados que descem'), 'Sul-Americana: quem desce aos grupos é quem cai na Fase 3');
  assert.ok(tela({ comp: 'CB', secao: 'classificacao' }).includes('5ª fase'), 'Copa do Brasil: fases de entrada');
  const h = tela({ comp: 'A', secao: 'historico' });
  assert.ok(h.includes('Série A de 2026') && h.includes('Flamengo') && h.includes('Campeão'), 'Histórico da Série A');
  assert.ok(tela({ comp: 'LIB', secao: 'historico' }).includes('Campeão'), 'Histórico da Libertadores');
  assert.ok(tela({ comp: 'A1', secao: 'historico' }).includes('Paulistão A1 de 2026'), 'Histórico do Paulistão');
  const c = tela({ area: 'clube', favorito: 'Corinthians' });
  assert.ok(c.includes('Últimas temporadas') && c.includes('2021') && c.includes('Campeão'), 'Clube: últimas temporadas (Corinthians campeão da Copa do Brasil de 2025)');
  assert.ok(c.includes('mais provável'), 'Clube: leitura da posição');
  const y = tela({ area: '2028', ano2028: { serie: 'D' } });
  // a fila do ranking, na ordem do ranking, com a linha de corte e quem entra por outro caminho (14/12/2026)
  const FR = app.PUBLICADA.ano2028.serieDVagas.filaRanking, iC = FR.findIndex(x => x.pts < app.PUBLICADA.ano2028.serieDVagas.corte.p50);
  for (const x of ['Como as 96 vagas se dividem', 'Classificados duas vezes', 'A fila do ranking da CBF', 'linha de corte, na temporada do meio', 'linha de corte alta', 'linha de corte baixa', 'na Série D, pela vaga', 'Est.', '3ª f.', 'Rank.', 'Ver a fila inteira', 'dessas, de um clube de fora da lista', 'tem dono; só não tem nome', FR[iC].time]) assert.ok(y.includes(x), '2028, Série D: ' + x);
  for (let k = 1; k < FR.length; k++) assert.ok(FR[k].pts <= FR[k - 1].pts, 'fila na ordem do ranking');
  for (const x of FR) assert.ok(Math.abs(x.acima + x.outro + x.ranking + x.fora - 100) < 0.6 && Math.abs(x.estado + x.fase3 - x.outro) < 0.02, `${x.time}: os destinos somam 100 e "outro" é estado + 3ª fase`);
});

test('filtro por estado na área 2028 e a vaga pelo estadual no Paulistão', () => {
  const sp = tela({ area: '2028', ano2028: { serie: 'D', uf: 'SP' } }), todos = tela({ area: '2028', ano2028: { serie: 'D' } });
  assert.ok(sp.includes('Só os clubes de São Paulo') && sp.includes('Água Santa') && !sp.includes('Manauara'), '2028, Série D, SP');
  assert.ok(todos.includes('Manauara'), '2028, Série D, todos');
  assert.ok(!tela({ area: '2028', ano2028: { aba: 'ranking', uf: 'AC' } }).includes('Flamengo'), 'ranking filtrado');
  const est = tela({ area: '2028', ano2028: { aba: 'estados', uf: 'SP' } });
  assert.ok(est.includes('Total (A a D)') && est.includes('21 clubes'), '2028, estado aberto: distribuição do total');
  const a1 = tela({ comp: 'A1' });
  assert.ok(a1.includes('Vaga D') && a1.includes('três vagas da Série D'), 'Paulistão A1: coluna da vaga pelo estadual');
  assert.ok(!tela({ comp: 'A2' }).includes('Vaga D'), 'Paulistão A2: sem a coluna (só haveria a Copa Paulista, não simulada)');
});

// 15/12/2026 (pedido do dono): a subaba Forças nos Ajustes, com o ranking de cada clube simulado
// antes da temporada e agora, filtros por série, estado e país, e como a força de partida é montada.
test('Ajustes, Forças: ranking dos clubes simulados com filtros e os critérios da força de partida, com os números no ar', () => {
  const P = app.ENTRADAS.parametros, F = app.PUBLICADA.forca;
  assert.ok(tela({ area: 'ajustes' }).includes('Aparência'), 'a subaba padrão continua sendo a das preferências');
  const t = tela({ area: 'ajustes', telaAjustes: { aba: 'forcas' } }); ver(t, 'forças');
  const n = Object.keys(F).filter(c => !app.ENTRADAS.clubes[c].vaga).length;
  for (const x of ['Antes da temporada', 'Agora', 'Todos os países', 'Brasil', 'Argentina', `${n} de ${n} clubes`, 'Como a força de partida é montada', 'A série de 2027', 'Flamengo e Palmeiras', 'Clube estrangeiro', 'Não entram na força, entram no jogo']) assert.ok(t.includes(x), x);
  // o primeiro é o de maior força de partida
  const melhor = Object.keys(F).filter(c => !app.ENTRADAS.clubes[c].vaga).sort((a, b) => F[b].rho - F[a].rho)[0];
  assert.ok(t.includes(`# Clube Série Força Geral 1 ${melhor}`), `o primeiro é ${melhor}`);
  // os critérios vêm de parametros.json
  for (const v of [P.degrau.D, P.serieB.g12, Math.min(...Object.values(P.estado)), P.descontoSerieANoPaulistao]) assert.ok(t.includes(String(Math.abs(v).toFixed(2)).replace('.', ',')), String(v));
  // filtros: país, série e estado
  const arg = tela({ area: 'ajustes', telaAjustes: { aba: 'forcas', pais: 'ARG', momento: 'agora' } }), nArg = Object.values(app.ENTRADAS.clubes).filter(c => c.pais === 'ARG').length;
  assert.ok(arg.includes(`${nArg} de ${n} clubes`) && arg.includes('Desde o começo') && !arg.includes(' Flamengo RJ'), 'só os argentinos, com a coluna de agora');
  const sp = tela({ area: 'ajustes', telaAjustes: { aba: 'forcas', serie: 'N', uf: 'SP' } }), nSp = Object.values(app.ENTRADAS.clubes).filter(c => c.uf === 'SP' && !c.serie && !c.vaga && (!c.pais || c.pais === 'BRA')).length;
  assert.ok(sp.includes(`${nSp} de ${n} clubes`) && sp.includes('sem série'), 'só os paulistas sem série');
  assert.ok(tela({ area: 'ajustes', telaAjustes: { aba: 'forcas', pais: 'ARG', serie: 'A' } }).includes('Nenhum clube com esses filtros'));
});

test('celular (15/12/2026): a copa dos eliminados do estadual tem rótulo curto na coluna, com o nome inteiro no título', () => {
  for (const [comp, nome, curto] of [['CARIOCA', 'Taça Rio', 'T. Rio'], ['MINEIRO', 'Troféu Inconfidência', 'Inconf.'], ['GAUCHO', 'Taça Farroupilha', 'Farroup.']]) {
    const html = app.renderizar({ comp });
    assert.ok(html.includes(`title="${nome}"`) && html.includes(`>${curto}<`), `${comp}: ${curto}`);
  }
});
