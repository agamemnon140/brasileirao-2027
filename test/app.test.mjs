// O app montado em texto, sem navegador: cada seção de cada competição e cada área têm de
// renderizar com os dados de verdade, sem erro e sem número quebrado. O visual é conferido
// no navegador.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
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
  for (const col of ['Título', 'Lib.', 'Pré', 'Sula', 'Queda', 'Em que posição cada um termina', 'Quantos pontos bastam', 'Premissas e como foi calculado', 'Antes da tabela oficial']) assert.ok(a.includes(col), col);
  assert.ok(!/ 0,0 | 100 /.test(a.split('Em que posição')[0].split('Queda')[1] || ''), 'nenhuma chance aparece como 0 ou 100');
  assert.ok(app.renderizar({ comp: 'A', favorito: 'Bahia' }).includes('class="favorito"'));
  const a1 = tela({ comp: 'A1' });
  assert.ok(a1.includes('Variação desde') && a1.includes('Tabela oficial, nenhum jogo disputado') && a1.includes('Série A') && a1.includes('sem série'), 'Paulistão: variação, tabela oficial e a série nacional ao lado do clube');
  assert.ok(a1.includes('rende menos dentro do estadual'));
});

test('jogos: com tabela, a rodada atual com as três chances e o campo de placar; sem tabela, a chance contra cada adversário', () => {
  const a1 = tela({ comp: 'A1', secao: 'jogos' }), html = app.renderizar({ comp: 'A1', secao: 'jogos' });
  assert.ok(a1.includes('Rodada 1 de 8') && a1.includes('Capivariano') && a1.includes('mandante') && a1.includes('dom, 10/01') && a1.includes('Por data, todas as competições'));
  assert.equal((html.match(/type="number"/g) || []).length, 16, 'oito jogos, dois campos de placar cada');
  const a = tela({ comp: 'A', secao: 'jogos', favorito: 'Vasco' });
  assert.ok(a.includes('A tabela ainda não saiu') && a.includes('Vasco contra') && a.includes('Flamengo'));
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

test('Série D e copas: aviso de projeção sobre projeção em todas as seções, e as telas próprias de cada uma', () => {
  for (const id of ['D', 'CB', 'LIB', 'SULA']) for (const s of ['projecao', 'jogos', 'matamata', 'temporada', 'evolucao']) { const t = tela({ comp: id, secao: s }); assert.ok(t.includes('Projeção sobre projeção') && !t.includes('ainda sem números') && !t.includes('em breve'), `${id} ${s}`); }
  for (const id of ['A', 'B', 'C', 'A1', 'A2']) assert.ok(!tela({ comp: id }).includes('Projeção sobre projeção'), id);
  const d = tela({ comp: 'D' });
  for (const x of ['Todos os grupos', 'Grupo A1', 'Top 4', 'Oit.', 'Quar.', 'Acesso', 'Ordem pela chance de acesso', 'Em que posição do grupo cada um termina', 'Passa do grupo: o 4º faz', 'Antes da tabela oficial', 'app de 2026']) assert.ok(d.includes(x), 'D: ' + x);
  const dj = tela({ comp: 'D', secao: 'jogos', favorito: 'Portuguesa-SP' }), linhasDj = app.renderizar({ comp: 'D', secao: 'jogos', favorito: 'Portuguesa-SP' }).match(/<th scope="row" class="clube">[^<]+/g).map(x => x.split('>')[1]);
  assert.ok(dj.includes('Portuguesa-SP contra') && dj.includes('os grupos são projetados'));
  assert.deepEqual(linhasDj.sort(), app.COMPETICOES.find(c => c.id === 'D').grupos.find(g => g.times.includes('Portuguesa-SP')).times.filter(t => t !== 'Portuguesa-SP').sort(), 'Série D, jogos: só os cinco adversários do grupo');
  const dm = tela({ comp: 'D', secao: 'matamata' });
  for (const x of ['2ª fase', '3ª fase', 'Oitavas', 'Quartas', 'Sobe', 'Semifinal', 'Final', 'Título', 'reordenados pela campanha', 'Playoff de acesso']) assert.ok(dm.includes(x), 'D mata-mata: ' + x);
  const dt = tela({ comp: 'D', secao: 'temporada' });
  assert.ok(dt.includes('Campeão:') && dt.includes('Sobem:') && dt.includes('Grupo A16') && dt.includes('32 confrontos') && dt.includes('Os 480 jogos dos grupos') && !dt.includes('Classificação da fase de liga'));
  const cb = tela({ comp: 'CB' });
  for (const x of ['Antes do sorteio oficial', 'Oit.', 'Quar.', 'Semi', 'Final', 'Título', 'Ordem por quem vai mais longe', 'Série A', 'confrontos sorteados de novo', 'cresce a cada data de jogo da copa']) assert.ok(cb.includes(x), 'CB: ' + x);
  assert.ok(!cb.includes('Pts') && !cb.includes('Quantos pontos bastam') && !cb.includes('Em que posição'), 'copa sem grupos não tem pontos nem posições');
  const cbt = tela({ comp: 'CB', secao: 'temporada' });
  for (const x of ['1ª fase: 18 confrontos', '2ª fase: 42 confrontos', '5ª fase: 16 confrontos', 'Semifinal: 2 confrontos', 'Final: ', 'Os confrontos desta temporada também foram sorteados']) assert.ok(cbt.includes(x), 'CB temporada: ' + x);
  assert.ok(tela({ comp: 'CB', secao: 'jogos' }).includes('Os confrontos ainda não foram sorteados'));
  const lib = tela({ comp: 'LIB' });
  for (const x of ['Brasileiros', 'Argentina', 'Bolívia', 'Em que posição do grupo cada um termina', 'Passa do grupo: o 2º faz', 'a cada quilômetro que o visitante sobe', 'Boca Juniors']) assert.ok(lib.includes(x), 'LIB: ' + x);
  const lt = tela({ comp: 'LIB', secao: 'temporada' });
  assert.ok(lt.includes('Fase de grupos, como saiu no sorteio') && lt.includes('Grupo H') && lt.includes('Fase 2: 8 confrontos') && lt.includes('Os 96 jogos dos grupos'));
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
  for (const [ini, textos] of [[{ serie: 'D' }, ['Série D de 2028: 96 vagas', 'vaga do estado', 'ranking da CBF', 'vaga sem dono']], [{ aba: 'estados' }, ['Clubes de cada estado em 2028', 'Série D', 'SP']],
    [{ aba: 'copas' }, ['Brasileiros na Libertadores de 2028', 'Grupos', 'Pré', 'Flamengo']], [{ aba: 'copas', copa: 'sula' }, ['Brasileiros na Sul-Americana de 2028']],
    [{ aba: 'copas', copa: 'cb' }, ['Copa do Brasil de 2028: 128 vagas', '2ª fase', 'Paysandu']], [{ aba: 'ranking' }, ['Ranking Nacional de Clubes de 2028', 'refeitos dos jogos', 'dá o total publicado para 235 dos 235 clubes', 'Flamengo']]]) {
    const t = tela({ area: '2028', ano2028: ini }); ver(t, '2028 ' + JSON.stringify(ini));
    for (const x of [...textos, 'Premissas de 2028', 'repetem a classificação de 2026']) assert.ok(t.includes(x), `2028 ${JSON.stringify(ini)}: ${x}`);
    assert.ok(!t.includes('ainda sem números'), 'nenhuma aba de 2028 fica vazia');
  }
  const nor = tela({ area: 'clube', favorito: 'Noroeste' });
  assert.ok(nor.includes('joga a Série D de 2028') && nor.includes('Copa do Brasil de 2028'), 'clube sem série nacional: a chance de entrar na Série D de 2028');
  assert.ok(tela({ area: 'clube', favorito: 'Flamengo' }).includes('Libertadores de 2028'));
  const aj = tela({ area: 'ajustes' }); ver(aj, 'ajustes');
  for (const x of ['Súmula', 'Gramado', 'Canarinho', 'Gramado é o padrão', 'Do aparelho', 'Conservador', 'Clube favorito', 'Nenhum placar digitado', '20.000 temporadas']) assert.ok(aj.includes(x), x);
});

test('premissa dos estaduais na área 2028: a frase acompanha o que já entrou de 2027', () => {
  const f = app.fraseDosEstaduais, todos = ['AC', 'AL', 'AM', 'AP', 'BA', 'CE', 'DF', 'ES', 'GO', 'MA', 'MG', 'MS', 'MT', 'PA', 'PB', 'PE', 'PI', 'PR', 'RJ', 'RN', 'RO', 'RR', 'RS', 'SC', 'SE', 'TO'];
  const nada = f({ encerrados: [], emAndamento: [], participantes: [], repetem2026: todos });
  assert.equal(nada, f(null)); assert.match(nada, /repetem a classificação de 2026, menos o Paulistão/);
  assert.equal(nada, 'Os estaduais, as copas estaduais e as copas regionais de 2027 repetem a classificação de 2026, menos o Paulistão, que é simulado.');
  const meio = f({ encerrados: ['RJ', 'MG'], emAndamento: ['PA'], participantes: ['RS'], repetem2026: todos.filter(u => !['RJ', 'MG', 'RS', 'PA'].includes(u)) });
  assert.match(meio, /^Dos 26 estaduais fora de São Paulo, 2 já têm o resultado de 2027, 1 entra com a classificação parcial e 1 tem só a lista de quem joga; os outros 22 repetem a classificação de 2026\. O Paulistão é simulado\./);
  const fim = f({ encerrados: todos, emAndamento: [], participantes: [], repetem2026: [] });
  assert.match(fim, /^Dos 26 estaduais fora de São Paulo, 26 já têm o resultado de 2027\. O Paulistão é simulado\./);
  assert.equal(app.PUBLICADA.ano2028.estaduais.encerrados.length + app.PUBLICADA.ano2028.estaduais.emAndamento.length + app.PUBLICADA.ano2028.estaduais.participantes.length + app.PUBLICADA.ano2028.estaduais.repetem2026.length, 26);
});

