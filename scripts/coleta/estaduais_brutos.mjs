// Coleta bruta das fontes dos estaduais (14/12/2026): grava a resposta de cada endereço como veio,
// em data/brutos/estaduais/, para escrever e testar os leitores de scripts/ingestao/ contra
// páginas reais. Só leitura comum, uma vez por endereço; recusa fica registrada no índice.
//
//   node scripts/coleta/estaduais_brutos.mjs                    os endereços de PADRAO
//   node scripts/coleta/estaduais_brutos.mjs --extras a,b       mais estes
//
// Pedido pelo scripts/coleta/pedido.json: { "estaduais": { "extras": ["https://..."] } }.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const DESTINO = path.join(RAIZ, 'data', 'brutos', 'estaduais');
const NAVEGADOR = {
  'User-Agent': 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/141.0.0.0 Safari/537.36',
  'Accept': 'application/json, text/html;q=0.9, */*;q=0.8',
  'Accept-Language': 'pt-BR,pt;q=0.9',
};
const WIKI_UA = { 'User-Agent': 'brasileirao-2027-coleta/1.0 (https://github.com/agamemnon140/brasileirao-2027)' };
const ESPN = 'https://site.api.espn.com/apis/site/v2/sports/soccer';
const WIKI = 'https://pt.wikipedia.org/w/api.php?action=parse&prop=wikitext&format=json&redirects=1&page=';

const wiki = pag => WIKI + encodeURIComponent(pag);
export const PADRAO = [
  ...['paulista', 'carioca', 'mineiro', 'gaucho'].flatMap(e => ['2026', '2027'].map(a => `${ESPN}/bra.camp.${e}/scoreboard?dates=${a}`)),
  'https://fmf.com.br/Competicoes/ProxJogos.aspx?d=1',
  'https://fmf.com.br/Competicoes/ProxJogos.aspx?d=2',
  'https://www.fgf.com.br/competicoes?categoria=profissional&competicao=23',
  'https://www.fgf.com.br/public/uploads/noticias/fgf-40be990de329fb8c340a98812a01463e.pdf',
  'https://www.fferj.com.br/campeonatos/estadual/profissional/serie-a?genero=MASCULINO',
  ...['Campeonato Paulista de Futebol de 2026', 'Campeonato Paulista de Futebol de 2026 - Série A2',
    'Campeonato Carioca de Futebol de 2026', 'Campeonato Mineiro de Futebol de 2026', 'Campeonato Gaúcho de Futebol de 2026',
    'Campeonato Paulista de Futebol de 2027', 'Campeonato Paulista de Futebol de 2027 - Série A2',
    'Campeonato Carioca de Futebol de 2027', 'Campeonato Mineiro de Futebol de 2027', 'Campeonato Gaúcho de Futebol de 2027'].map(wiki),
];

export const nomeDoArquivo = url => {
  const u = new URL(url);
  if (u.host === 'pt.wikipedia.org') return 'wiki_' + (u.searchParams.get('page') || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^A-Za-z0-9._-]+/g, '_');
  const base = (u.host.replace(/^www\./, '') + u.pathname + (u.search ? '_' + decodeURIComponent(u.search.slice(1)) : ''))
    .normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^A-Za-z0-9._-]+/g, '_').replace(/_+/g, '_').slice(0, 150);
  return base;
};

async function baixar(url) {
  const t0 = Date.now();
  try {
    const r = await fetch(url, { headers: url.startsWith(WIKI) ? WIKI_UA : NAVEGADOR, redirect: 'follow', signal: AbortSignal.timeout(60000) });
    const corpo = Buffer.from(await r.arrayBuffer());
    const tipo = r.headers.get('content-type') || '';
    const ext = /pdf/.test(tipo) ? '.pdf' : /json/.test(tipo) ? '.json' : /html/.test(tipo) ? '.html' : '.txt';
    const arq = nomeDoArquivo(url) + ext;
    if (r.ok) fs.writeFileSync(path.join(DESTINO, arq), corpo);
    return { url, status: r.status, tipo, bytes: corpo.length, ms: Date.now() - t0, arquivo: r.ok ? arq : null, final: r.url };
  } catch (e) {
    return { url, status: 0, erro: `${e.name}: ${e.message}${e.cause ? ' | ' + (e.cause.code || e.cause.message) : ''}` };
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  fs.mkdirSync(DESTINO, { recursive: true });
  const i = process.argv.indexOf('--extras');
  const extras = i > 0 && process.argv[i + 1] ? process.argv[i + 1].split(',').filter(Boolean) : [];
  const indice = { coletadoEm: new Date().toISOString(), itens: [] };
  for (const url of [...PADRAO, ...extras]) {
    const x = await baixar(url);
    indice.itens.push(x);
    console.log(`${x.status} ${x.bytes ?? '-'} bytes ${x.arquivo || x.erro || ''} | ${url}`);
  }
  fs.writeFileSync(path.join(DESTINO, '_indice.json'), JSON.stringify(indice, null, 1) + '\n');
  if (indice.itens.every(x => x.status !== 200)) process.exit(1);
}
