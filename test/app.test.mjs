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
  for (const comp of comNumeros) { const t = tela({ comp: comp.id }); for (const c of comp.times) assert.ok(t.includes(c), `${comp.id}: ${c}`); }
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

test('o que ainda não tem números diz por quê', () => {
  for (const id of ['D', 'CB', 'LIB', 'SULA']) { const t = tela({ comp: id }); ver(t, id); assert.ok(t.includes('ainda sem números') && t.includes('em breve') && !t.includes('Projeção'), id); }
  assert.ok(tela({ comp: 'CB' }).includes('06/01/2027'));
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
  assert.ok(cap.includes('lista da imprensa de 30/07/2026'), 'premissa da Série D na tela');
  const y = tela({ area: '2028' }); ver(y, '2028');
  assert.ok(y.includes('Série A de 2028: 20 vagas') && y.includes('Flamengo') && y.includes('sobe da Série B') && y.includes('Premissa') && y.includes('Estados'));
  const aj = tela({ area: 'ajustes' }); ver(aj, 'ajustes');
  for (const x of ['Súmula', 'Gramado', 'Canarinho', 'Do aparelho', 'Conservador', 'Clube favorito', 'Nenhum placar digitado', '20.000 temporadas']) assert.ok(aj.includes(x), x);
});
