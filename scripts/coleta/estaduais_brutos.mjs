// Coleta bruta das fontes dos estaduais (14/12/2026): grava a resposta de cada endereço como veio,
// em data/brutos/estaduais/, para escrever e testar os leitores de scripts/ingestao/ contra
// páginas reais. Só leitura comum, uma vez por endereço; recusa fica registrada no índice.
//
//   node scripts/coleta/estaduais_brutos.mjs                    os endereços de PADRAO
//   node scripts/coleta/estaduais_brutos.mjs --extras a,b       mais estes
//   ... --extras fmf:1:1899                                     FMF, página d=1, temporada 1899 (Módulo I 2026)
//   ... --extras fases:pe:1651 ou fases:go:1643                 FPF-PE e FGF-GO (mesmo sistema): a página da competição e,
//                                                               por fase, a lista de jogos que ela pede ao abrir a aba
//   ... --extras fcfce:422 ou fcfce:ano:2027                    FCF-CE: as fases e os jogos do campeonato 422, pelo JSON que a
//                                                               página lê; ou os campeonatos do ano
//   ... --extras fbf:465                                        FBF-BA: as rodadas da fase 465 e os jogos de cada uma
//   ... --extras fgfano:2027 ou fgfano:2025:pe                  FGF-GO (ou FPF-PE): a lista de competições do ano (seletor da página)
//   ... --extras fcfce:docs:439                                 FCF-CE: os documentos do campeonato 439 (regulamento, tabela)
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

// FMF: a temporada se escolhe no seletor da página (postback do ASP.NET), como faz quem a abre
// no navegador. "fmf:<d>:<id da temporada>" pede a página d com a temporada escolhida.
async function fmfTemporada(pedido) {
  const [, d, ano] = pedido.split(':'), url = `https://fmf.com.br/Competicoes/ProxJogos.aspx?d=${d}`;
  const r0 = await fetch(url, { headers: NAVEGADOR, signal: AbortSignal.timeout(60000) });
  const h = await r0.text(), campo = n => (h.match(new RegExp(`id="${n}" value="([^"]*)"`)) || [])[1] || '';
  const corpo = new URLSearchParams({ __EVENTTARGET: 'ctl00$ContentPlaceHolder1$cmbAno', __EVENTARGUMENT: '', __VIEWSTATE: campo('__VIEWSTATE'),
    __VIEWSTATEGENERATOR: campo('__VIEWSTATEGENERATOR'), __EVENTVALIDATION: campo('__EVENTVALIDATION'), 'ctl00$ContentPlaceHolder1$cmbAno': ano });
  const cookie = (r0.headers.getSetCookie?.() || []).map(c => c.split(';')[0]).join('; ');
  return fetch(url, { method: 'POST', headers: { ...NAVEGADOR, 'Content-Type': 'application/x-www-form-urlencoded', Referer: url, ...(cookie ? { Cookie: cookie } : {}) }, body: corpo, signal: AbortSignal.timeout(60000) });
}

// FPF-PE e FGF-GO: a página jogos.php?q=<id> traz as abas das fases; cada aba pede a lista de jogos
// (POST com campeonato, fase e rodada). Guarda { pagina, fases: [{ fase, nome, resposta }] }.
export const SISTEMA_FASES = {
  pe: { base: 'https://www.fpf-pe.com.br/pt/competicoes/', jogos: 'jogos_ajax_ver2.php' },
  go: { base: 'https://www.fgf.esp.br/pt/competicoes/', jogos: 'jogos_ajax_ver3.php' },
};
async function porFases(pedido) {
  const [, uf, id] = pedido.split(':'), cfg = SISTEMA_FASES[uf], pag = `${cfg.base}jogos.php?q=${id}`;
  const h = await (await fetch(pag, { headers: NAVEGADOR, signal: AbortSignal.timeout(60000) })).text(), fases = [];
  for (const m of h.matchAll(/<a[^>]*data-id="(\d+)"[^>]*data-fase="(\d+)"[^>]*data-rodada="(\d+)"[^>]*>\s*([^<]*)/g)) {
    const r = await fetch(cfg.base + cfg.jogos, { method: 'POST', headers: { ...NAVEGADOR, 'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8', 'X-Requested-With': 'XMLHttpRequest', Referer: pag },
      body: new URLSearchParams({ idcampeonato: m[1], idfase: m[2], rodada: m[3] }), signal: AbortSignal.timeout(60000) });
    fases.push({ fase: m[2], nome: m[4].trim(), status: r.status, resposta: await r.text() });
  }
  return { pagina: pag, fases };
}
// FCF-CE: o site monta a página com um JSON próprio (rotas championships, phases, games-byRound).
const FCFCE = 'https://www.futebolcearense.com.br/2023/api/v2/?route=';
async function fcfCe(pedido) {
  const [, a, ano] = pedido.split(':'), ler = async q => { const r = await fetch(FCFCE + q, { headers: NAVEGADOR, signal: AbortSignal.timeout(60000) }); const t = await r.text(); try { return JSON.parse(t); } catch { return { status: r.status, texto: t.slice(0, 500) }; } };
  if (a === 'docs') return ler(`documents&camp=${ano}&orderBy=categoria&diretion=ASC&categories=26,9,20,19,14,3,31`);
  if (a === 'ano') {
    const anos = await ler(`years&year=${ano}`), id = Array.isArray(anos) && anos[0] ? anos[0].id : null;
    return { anos, campeonatos: id ? await ler(`championships&year=${id}&orderBy=campeonato_id&direction=asc`) : null };
  }
  const fases = await ler(`phases&championshipId=${a}&orderBy=fase_id&direction=ASC`), jogos = [];
  for (const f of Array.isArray(fases) ? fases : []) {
    const id = f.id ?? f.fase_id;
    jogos.push({ fase: id, jogos: await ler(`games-byRound&phase=${id}&championship=${a}&orderBy=data_hora&relation=homeTeam,awayTeam,round,referee,stadium,broadcastingStation`) });
  }
  return { fases, jogos };
}

// FBF-BA: a página pede as rodadas de uma fase e, depois, os jogos de uma rodada (dois GETs que devolvem HTML).
async function fbfFase(pedido) {
  const fase = pedido.split(':')[1], ler = async u => { const r = await fetch('https://www.fbf.org.br/' + u, { headers: { ...NAVEGADOR, 'X-Requested-With': 'XMLHttpRequest' }, signal: AbortSignal.timeout(60000) }); return { status: r.status, texto: await r.text() }; };
  const rodadas = await ler(`load_rodadas?fase_id=${fase}`), jogos = [];
  for (const m of rodadas.texto.matchAll(/<option value="(\d+)"[^>]*>([^<]*)</g)) jogos.push({ rodada: m[1], nome: m[2].trim(), ...(await ler(`load_jogos?rodadas=${m[1]}`)) });
  return { fase, rodadas, jogos };
}
async function fgfAno(pedido) { // fgfano:2027 (Goiás) ou fgfano:2025:pe (Pernambuco, mesmo sistema)
  const [, ano, uf] = pedido.split(':'), pag = SISTEMA_FASES[uf || 'go'].base;
  const r = await fetch(pag, { method: 'POST', headers: { ...NAVEGADOR, 'Content-Type': 'application/x-www-form-urlencoded', Referer: pag }, body: new URLSearchParams({ exercicio: ano }), signal: AbortSignal.timeout(60000) });
  return { status: r.status, html: await r.text() };
}

async function baixar(url) {
  const t0 = Date.now();
  try {
    if (/^(fases|fcfce|fbf|fgfano):/.test(url)) {
      const ler = { fases: porFases, fcfce: fcfCe, fbf: fbfFase, fgfano: fgfAno }[url.split(':')[0]];
      const corpo = Buffer.from(JSON.stringify(await ler(url), null, 1)), arq = url.replace(/:/g, '_') + '.json';
      fs.writeFileSync(path.join(DESTINO, arq), corpo);
      return { url, status: 200, bytes: corpo.length, ms: Date.now() - t0, arquivo: arq };
    }
    if (url.startsWith('fmf:')) {
      const r = await fmfTemporada(url), corpo = Buffer.from(await r.arrayBuffer()), arq = url.replace(/:/g, '_') + '.html';
      if (r.ok) fs.writeFileSync(path.join(DESTINO, arq), corpo);
      return { url, status: r.status, bytes: corpo.length, ms: Date.now() - t0, arquivo: r.ok ? arq : null };
    }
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
  const so = process.argv.includes('--so-extras');
  for (const url of [...(so ? [] : PADRAO), ...extras]) {
    const x = await baixar(url);
    indice.itens.push(x);
    console.log(`${x.status} ${x.bytes ?? '-'} bytes ${x.arquivo || x.erro || ''} | ${url}`);
  }
  fs.writeFileSync(path.join(DESTINO, '_indice.json'), JSON.stringify(indice, null, 1) + '\n');
  if (indice.itens.every(x => x.status !== 200)) process.exit(1);
}
