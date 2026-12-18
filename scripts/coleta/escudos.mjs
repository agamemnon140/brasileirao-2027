// O endereço do escudo de cada clube que o app mostra. Não baixa nem guarda imagem: grava o
// endereço que a fonte publica e confere que ele responde com uma imagem, pedido como o app
// pede (sem referenciador).
//
//   NODE_EXTRA_CA_CERTS=scripts/sonda/cbf-ca.pem node scripts/coleta/escudos.mjs
//   node scripts/coleta/escudos.mjs --so-alvos      só a ligação clube → fonte, sem rede
//
// De onde vem cada um:
//   clube brasileiro   o da API do site da CBF: o mandante e o visitante de cada jogo trazem o
//                      endereço do escudo (o coletor de jogos joga esses campos fora). Vale o
//                      da edição mais recente em que o clube jogou, de 2021 a 2026, lido numa
//                      rodada em que ele jogou. O id vem de clubes.json; quem não tem (o
//                      estreante, o clube que só aparece na visão de 2028) é ligado pelo nome e
//                      pela UF nos jogos da CBF.
//                      Na frente dele, quando o Wikidata tem o clube com o mesmo nome no mesmo
//                      estado, o logotipo do Commons (PNG sem fundo): o da CBF é JPG de fundo
//                      branco, que no tema escuro vira uma plaquinha branca. O da CBF fica de
//                      `reserva`, para quando o do Commons não carregar.
//   clube estrangeiro  o logotipo do clube no Wikidata (P154), servido pelo Wikimedia Commons.
//   e brasileiro fora  Procura pelo nome, com filtro de país e de clube de futebol. Sem
//   da CBF             logotipo no item (o de muito clube não é livre e não está no Commons), a
//                      imagem do topo do artigo do clube na Wikipédia em português, em inglês ou
//                      em espanhol, nessa ordem: é o escudo, quase sempre um arquivo só daquela
//                      Wikipédia. É a mesma regra que os brasileiros da CBF já seguem.
//   vaga sem dono      nada: o app mostra a bandeira do país, ou um círculo vazio.
//   sem fonte          nada: o app mostra a inicial.
//
// Saída: data/2027/escudos.json.
//
// Três extras, pedidos em scripts/coleta/pedido.json (só imprimem, não mudam a saída):
//   "escudosOlhar": true      para conferir a olho sem navegador: imprime no log, em base64, a
//                             miniatura de cada escudo que mudou desde a última coleta (os que não
//                             são da CBF). Quem pediu lê e monta a folha de contato; o log pode ser apagado depois.
//   "escudosExplorar": true   os candidatos do Wikidata (item, tipo, logotipo, artigos e a imagem
//                             de cada artigo) para cada clube que ficou sem escudo ou só com o da
//                             CBF: é o material para ligar a mão (ITEM_WD, PREFERE_ARTIGO).
//                             Com "sem", só os que ficaram sem escudo nenhum.
//   "escudosVer": true        as miniaturas de tudo o que o Wikidata e as Wikipédias têm para os
//                             clubes barrados a mão (SEM_COMMONS): o logotipo do item e a imagem
//                             do artigo em português, inglês e espanhol, para escolher qual vale.
//   "escudosSoVer": {…}       o mesmo para os itens pedidos, { clube: item }, e mais nada: não
//                             faz a coleta nem muda a saída.
//
// E um que encurta a coleta, para quando entram poucos clubes:
//   "escudosSo": ["Íbis", …]  lê só estes e junta ao que já está em escudos.json.
//
// O Commons recusa quem pede depressa (HTTP 429): as imagens do Wikimedia são conferidas uma de
// cada vez, com espera. Se mesmo assim a conferência falha, fica o escudo da coleta anterior; o
// endereço novo, que veio da API, entra marcado `conferido: false` quando não havia anterior.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { carregarBrasil, normNome, SERIES } from '../../eval/lib/dados.mjs';
import { MANUAL } from '../compor2027.mjs';

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const ler = rel => JSON.parse(fs.readFileSync(path.join(RAIZ, rel), 'utf8'));
const API = 'https://www.cbf.com.br/api/cbf';
const UA = 'brasileirao-2027/0.1 (https://github.com/agamemnon140/brasileirao-2027)';
const NAVEGADOR = { 'User-Agent': 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/141.0.0.0 Safari/537.36', 'Accept-Language': 'pt-BR,pt;q=0.9' };
const dormir = ms => new Promise(r => setTimeout(r, ms));

// Wikidata: país do clube estrangeiro (sigla do app → item) e o que conta como clube de futebol.
const PAIS_WD = { BRA: 'Q155', ARG: 'Q414', BOL: 'Q750', CHI: 'Q298', COL: 'Q739', ECU: 'Q736', PAR: 'Q733', PER: 'Q419', URU: 'Q77', VEN: 'Q717' };
const CLUBE_WD = new Set(['Q476028', 'Q103229495', 'Q15944511', 'Q847017', 'Q20639856']);
// Nome que a busca do Wikidata acha melhor que o nome do app. Chave: nome do app.
const BUSCA = {
  'Junior': 'Junior de Barranquilla', 'Universidad Católica-ECU': 'Universidad Católica Quito', 'Nacional-PAR': 'Club Nacional Asunción',
  'Libertad-ECU': 'Libertad Fútbol Club Loja', 'Barcelona-ECU': 'Barcelona Sporting Club', 'Guaraní-PAR': 'Club Guaraní', 'Always Ready': 'Club Always Ready',
  'Melgar': 'FBC Melgar', 'Atlético Nacional': 'Atlético Nacional Medellín', 'Bolívar': 'Club Bolívar',
  'Olimpia': 'Club Olimpia', 'Universitario': 'Club Universitario de Deportes', 'Instituto': 'Instituto Atlético Central Córdoba',
  'Estudiantes': 'Estudiantes de La Plata', 'Belgrano': 'Club Atlético Belgrano', 'Metropolitanos': 'Metropolitanos Fútbol Club', 'Carabobo': 'Carabobo Fútbol Club',
  'Macará': 'Club Social y Deportivo Macará', 'Sportivo Trinidense': 'Sportivo Trinidense', 'Independiente Rivadavia': 'Independiente Rivadavia Mendoza',
  'Juventus': 'Clube Atlético Juventus',
  'River Plate': 'Club Atlético River Plate', 'Nacional-URU': 'Club Nacional de Football', 'Liverpool': 'Liverpool Fútbol Club',
  'Real Potosí': 'Club Real Potosí', 'Universidad de Chile': 'Club Universidad de Chile', 'Deportes La Serena': 'Club de Deportes La Serena',
  'Ñublense': 'Club Deportivo Ñublense', 'Recoleta': 'Deportivo Recoleta', 'Nacional-PAR': 'Club Nacional', 'Libertad-ECU': 'Libertad Fútbol Club',
  // os seis estaduais de 15/12
  'Paranavaí': 'Atlético Clube Paranavaí', 'Íbis': 'Íbis Sport Club', 'Vitória das Tabocas': 'Acadêmica Vitória', 'Fluminense de Feira': 'Fluminense de Feira Futebol Clube',
  'SSA': 'SSA Futebol Clube', 'Itapipoca': 'Itapipoca Esporte Clube', 'Rio Verde': 'Esporte Clube Rio Verde',
  // os que entraram em 18/12, com o sorteio das fases prévias
  'Universidad Católica-CHI': 'Club Deportivo Universidad Católica', 'Bucaramanga': 'Atlético Bucaramanga',
  // os que entraram na revisão de 14/12
  'Aucas': 'Sociedad Deportiva Aucas', 'LDU Quito': 'Liga Deportiva Universitaria de Quito',
  // os que entraram na revisão de 13/12
  'Libertad': 'Club Libertad', 'The Strongest': 'Club The Strongest', 'Gimnasia La Plata': 'Club de Gimnasia y Esgrima La Plata',
  'Barracas Central': 'Club Atlético Barracas Central', 'Nacional Potosí': 'Club Atlético Nacional Potosí', 'Aurora': 'Club Aurora',
  'Guabirá': 'Club Deportivo Guabirá', 'Independiente Medellín': 'Deportivo Independiente Medellín', 'Sportivo Ameliano': 'Club Sportivo Ameliano',
  'Sporting Cristal': 'Club Sporting Cristal', 'Cusco FC': 'Cusco Fútbol Club', 'Cienciano': 'Club Cienciano', 'Racing-URU': 'Racing Club de Montevideo',
  'Albion': 'Albion Football Club', 'Portuguesa-VEN': 'Portuguesa Fútbol Club', 'Universidad Central': 'Universidad Central de Venezuela Fútbol Club',
  'Academia Puerto Cabello': 'Academia Puerto Cabello', 'Montevideo Wanderers': 'Montevideo Wanderers Fútbol Club',
};

// ---------- quem precisa de escudo ----------

const tiraUf = (t, uf) => (uf && t.endsWith(`-${uf}`) ? t.slice(0, -uf.length - 1) : t);

// { nome: { uf, pais, cbf } } — os clubes do simulador e os que só aparecem na visão de 2028.
export function alvos() {
  const clubes = ler('data/2027/clubes.json').clubes, out = {};
  for (const [t, c] of Object.entries(clubes)) if (!c.vaga) out[t] = { uf: c.uf || null, pais: c.pais || null, cbf: c.cbf || null };
  const visto = o => { if (Array.isArray(o)) return o.forEach(visto); if (!o || typeof o !== 'object') return;
    if (typeof o.time === 'string' && !out[o.time] && !clubes[o.time] && o.uf) out[o.time] = { uf: o.uf, pais: null, cbf: null };
    Object.values(o).forEach(visto); };
  visto(ler('data/2027/projecao.json').ano2028);
  return out;
}

// Ligações conferidas a mão (nome | UF → id da CBF), por cima da regra. null: não ligar.
const LIGAR = {
  'Democrata GV|MG': '20432', // EC Democrata, manda jogos no Mamudão, Governador Valadares
  'Democrata SL|MG': '20393', // Democrata FC, Arena do Jacaré, Sete Lagoas
  'Galo Maringá|PR': null,    // a regra o ligaria ao Maringá FC, que é outro clube
};

// Liga o clube brasileiro sem id ao id raiz da CBF: nome normalizado e UF; depois, todas as
// palavras de um nome dentro do outro, com a mesma UF, se um só casar. Devolve { id, como } ou null.
export function ligarPorNome(t, uf, br) {
  const chave = `${t}|${uf}`;
  if (chave in LIGAR) return LIGAR[chave] ? { id: br.raiz(LIGAR[chave]), como: 'manual' } : null;
  if (MANUAL.idsCbf[chave]) return { id: br.raiz(MANUAL.idsCbf[chave]), como: 'manual' };
  const ids = Object.keys(br.nomes).filter(id => br.uf[id] === uf);
  const apelido = Object.entries(MANUAL.apelidos).find(([, v]) => v === t);
  const alvo = normNome(apelido ? apelido[0].split('|')[0] : tiraUf(t, uf));
  const igual = ids.filter(id => normNome(br.nomes[id]) === alvo);
  if (igual.length === 1) return { id: igual[0], como: 'nome' };
  if (igual.length > 1 || !alvo) return null;
  const palavras = s => s.split(' ').filter(Boolean), dentro = (a, b) => palavras(a).every(p => palavras(b).includes(p));
  const contido = ids.filter(id => { const n = normNome(br.nomes[id]); return n && (dentro(alvo, n) || dentro(n, alvo)); });
  return contido.length === 1 ? { id: contido[0], como: `palavras de "${br.nomes[contido[0]]}"` } : null;
}

// Clube sem jogo nacional desde 2021, mas com id e escudo na CBF: a FPF-PE mostra o escudo pelo endereço
// da CBF (conferido nas páginas do Pernambucano de 2026 e 2027, scripts/ingestao/nomes.mjs).
const ESCUDO_CBF = { 'Vitória das Tabocas': '20330', 'Íbis': '35760' };

// Para cada id raiz, a aparição mais recente: { idBruto, comp, ano, idCampeonato, rodada }, e
// `antigos`: os outros ids do mesmo clube, do mais recente para o mais antigo. O clube que vira
// SAF ganha id novo, e o id novo pode ainda não ter imagem (Brasil de Pelotas, 2026).
function aparicoes(br) {
  const out = {}, visto = {};
  for (const comp of [...SERIES, 'CB']) for (let ano = 2021; ano <= 2026; ano++) {
    const arq = path.join(RAIZ, 'data', 'cbf', comp, `${ano}.json`);
    if (!fs.existsSync(arq)) continue;
    const j = JSON.parse(fs.readFileSync(arq, 'utf8'));
    for (const g of j.jogos) for (const lado of [g.mandante, g.visitante]) {
      const raiz = br.raiz(String(lado.id)), a = out[raiz], r = g.rodada_pedida;
      ((visto[raiz] ||= {})[String(lado.id)] = Math.max(visto[raiz][String(lado.id)] || 0, ano));
      // mais recente vence; no mesmo ano, a liga vence a copa e a rodada menor vence (menos leituras)
      if (!a || ano > a.ano || (ano === a.ano && ((a.comp === 'CB' && comp !== 'CB') || (a.comp === comp && r < a.rodada))))
        out[raiz] = { idBruto: String(lado.id), comp, ano, idCampeonato: j.id_campeonato, rodada: r };
    }
  }
  for (const [raiz, a] of Object.entries(out)) a.antigos = Object.entries(visto[raiz]).filter(([id]) => id !== a.idBruto).sort((x, y) => y[1] - x[1]).map(([id]) => id);
  return out;
}

export function plano() {
  const br = carregarBrasil(), ap = aparicoes(br), cbf = {}, wikidata = {}, ufs = {}, ligacoes = [], todos = alvos();
  // o id que clubes.json já dá a um clube não vale para outro pelo nome (há dois Rio Brancos no ES)
  const usados = new Set(Object.values(todos).filter(a => a.cbf).map(a => br.raiz(String(a.cbf))));
  for (const [t, a] of Object.entries(todos)) {
    ufs[t] = a.uf;
    if (a.pais) { wikidata[t] = a.pais; continue; }
    let id = a.cbf ? br.raiz(String(a.cbf)) : null, como = 'clubes.json';
    if (!id) { const l = ligarPorNome(t, a.uf, br); if (l && !usados.has(l.id)) { id = l.id; como = l.como; usados.add(id); } else if (l) ligacoes.push(`${t} (${a.uf}) NÃO ligado a ${br.nomes[l.id]} [${l.id}]: o id já é de outro clube`); }
    if (id && ap[id]) { cbf[t] = { ...ap[id], nomeCbf: br.nomes[id] }; if (como !== 'clubes.json') ligacoes.push(`${t} (${a.uf}) → ${br.nomes[id]} [${id}], ${como}`); }
    else wikidata[t] = 'BRA';
  }
  return { cbf, wikidata, ufs, ligacoes };
}

// ---------- leitura ----------

async function json(url, headers, tentativas = 5) {
  let erro;
  for (let t = 1; t <= tentativas; t++) {
    try {
      const r = await fetch(url, { headers, signal: AbortSignal.timeout(60000) });
      if (r.status === 429) { erro = new Error('HTTP 429'); await dormir(1000 * Math.min(60, Number(r.headers.get('retry-after')) || 10 * t)); continue; }
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return await r.json();
    } catch (e) { erro = e; await dormir(1200 * t); }
  }
  throw new Error(`${url}: ${erro.message}`);
}

// A imagem responde? Pede como o app (sem referenciador) e devolve o endereço final.
async function conferir(url) {
  try {
    const r = await fetch(url, { headers: { 'User-Agent': UA }, redirect: 'follow', signal: AbortSignal.timeout(15000) });
    const tipo = r.headers.get('content-type') || '', corpo = r.ok ? await r.arrayBuffer() : null;
    if (!r.ok || !tipo.startsWith('image/') || !corpo || corpo.byteLength < 100) return { ok: false, espera: Number(r.headers.get('retry-after')) || 0, motivo: `HTTP ${r.status} ${tipo} ${corpo ? corpo.byteLength : 0} B` };
    return { ok: true, final: r.url, tipo, bytes: corpo.byteLength, corpo };
  } catch (e) { return { ok: false, rede: true, motivo: `${e.message}${e.cause ? ` (${e.cause.code || e.cause.message})` : ''}` }; }
}

// Para o Wikimedia: de novo quando recusa por excesso de pedidos, com a espera que ele manda.
async function conferirComCalma(url) {
  let c = await conferir(url);
  for (let k = 1; k <= 4 && !c.ok && (c.rede || /HTTP (429|5\d\d)/.test(c.motivo)); k++) { await dormir(1000 * Math.min(90, c.espera || 10 * k)); c = await conferir(url); }
  return c;
}

// O campo do escudo no objeto do clube: o primeiro url_* ou *escudo* que pareça imagem.
const urlDoEscudo = o => {
  const c = Object.entries(o || {}).filter(([k, v]) => typeof v === 'string' && /^https?:\/\//.test(v) && /escudo|url_|logo|imagem/i.test(k));
  return (c.find(([k]) => /escudo/i.test(k)) || c[0] || [])[1] || null;
};

async function daCbf(pedidos) {
  const porLeitura = {};
  for (const [t, p] of Object.entries(pedidos)) ((porLeitura[`${p.idCampeonato}|${p.rodada}`] ||= []).push(t));
  const out = {}, falhas = {};
  let mostrou = false;
  for (const [chave, ts] of Object.entries(porLeitura)) {
    const [idc, r] = chave.split('|');
    let j;
    try { j = await json(`${API}/jogos/campeonato/${idc}/rodada/${r}/fase`, { ...NAVEGADOR, Accept: 'application/json' }); }
    catch (e) { for (const t of ts) falhas[t] = e.message; continue; }
    const lados = {};
    for (const g of j.jogos || []) for (const x of g.jogo || []) for (const o of [x.mandante, x.visitante]) if (o && o.id !== undefined) lados[String(o.id)] = o;
    if (!mostrou && Object.values(lados)[0]) { const o = Object.values(lados)[0]; console.log(`CBF, campos do clube: ${Object.keys(o).join(', ')}`); mostrou = true; }
    for (const t of ts) {
      const p = pedidos[t], o = lados[p.idBruto], url = urlDoEscudo(o);
      // reserva: o mesmo endereço com os ids antigos do clube, quando o endereço segue o padrão
      const reserva = url && url.includes(`/${p.idBruto}/`) ? p.antigos.map(id => url.replace(`/${p.idBruto}/`, `/${id}/`)) : [];
      if (url) out[t] = { url, ...(reserva.length ? { reserva } : {}), fonte: 'cbf', ref: `${p.comp} ${p.ano}, id ${p.idBruto} (${o.nome})` };
      else falhas[t] = o ? `sem campo de escudo (${Object.keys(o).join(',')})` : `id ${p.idBruto} fora da rodada ${r}`;
    }
    await dormir(200);
  }
  return { out, falhas };
}

const WD = 'https://www.wikidata.org/w/api.php';
const valores = (e, p) => (e.claims?.[p] || []).filter(c => c.mainsnak?.datavalue).map(c => ({ v: c.mainsnak.datavalue.value, rank: c.rank, fim: !!c.qualifiers?.P582 }));

const ESTADO = { AC: 'Acre', AL: 'Alagoas', AM: 'Amazonas', AP: 'Amapá', BA: 'Bahia', CE: 'Ceará', DF: 'Distrito Federal', ES: 'Espírito Santo', GO: 'Goiás', MA: 'Maranhão',
  MG: 'Minas Gerais', MS: 'Mato Grosso do Sul', MT: 'Mato Grosso', PA: 'Pará', PB: 'Paraíba', PE: 'Pernambuco', PI: 'Piauí', PR: 'Paraná', RJ: 'Rio de Janeiro', RN: 'Rio Grande do Norte',
  RO: 'Rondônia', RR: 'Roraima', RS: 'Rio Grande do Sul', SC: 'Santa Catarina', SE: 'Sergipe', SP: 'São Paulo', TO: 'Tocantins' };
const entidades = async ids => (ids.length ? (await json(`${WD}?action=wbgetentities&format=json&props=claims|labels|descriptions|sitelinks&sitefilter=ptwiki|enwiki|eswiki&languages=pt|es|en&ids=${ids.slice(0, 50).join('|')}`, { 'User-Agent': UA })).entities || {} : {});
const rotulo = e => e?.labels?.pt?.value || e?.labels?.es?.value || e?.labels?.en?.value || '';
// O clube brasileiro fica no estado certo? Sobe até três níveis pela localização (P131) e pela
// sede (P159) e procura o nome do estado. Há dois Santos, dois Vascos, dois Barcelonas.
async function noEstado(e, uf) {
  let ids = [...valores(e, 'P131'), ...valores(e, 'P159')].map(x => x.v.id), nomes = [];
  for (let nivel = 0; nivel < 3 && ids.length; nivel++) {
    const es = await entidades(ids);
    nomes.push(...Object.values(es).map(rotulo));
    ids = Object.values(es).flatMap(x => valores(x, 'P131').map(y => y.v.id));
  }
  return nomes.includes(ESTADO[uf]);
}

// A busca de texto do Wikidata, com filtro de país e de clube de futebol. A busca por começo
// de nome (wbsearchentities) não acha "Club Nacional de Football" por "Nacional", nem o River
// entre os doze primeiros "River Plate"; esta acha. Devolve os ids, do mais ao menos relevante.
async function buscaComPais(termo, pais, soClube = true) {
  const filtro = `haswbstatement:P17=${PAIS_WD[pais]}${soClube ? ` haswbstatement:${[...CLUBE_WD].map(q => 'P31=' + q).join('|')}` : ''}`;
  const r = await json(`${WD}?action=query&list=search&format=json&srnamespace=0&srlimit=8&srsearch=${encodeURIComponent(`${termo} ${filtro}`)}`, { 'User-Agent': UA });
  return (r.query?.search || []).map(x => x.title);
}

// A imagem do topo de um artigo da Wikipédia, em miniatura de 120 px: { url, arq } ou null.
// `pilicense=any`: o escudo costuma ser arquivo só daquela Wikipédia, que a consulta padrão
// esconde na inglesa. Só PNG e SVG, a menos de `qualquer` (para explorar).
async function imagemDoArtigo(wiki, titulo, qualquer = false) {
  const r = await json(`https://${wiki}.wikipedia.org/w/api.php?action=query&prop=pageimages&piprop=thumbnail|name&pilicense=any&pithumbsize=120&format=json&redirects=1&titles=${encodeURIComponent(titulo)}`, { 'User-Agent': UA });
  const p = Object.values(r.query?.pages || {})[0];
  return p?.thumbnail?.source && (qualquer || SEM_FUNDO.test(p.pageimage || '')) ? { url: p.thumbnail.source, arq: p.pageimage } : null;
}
const WIKIS = ['pt', 'en', 'es'];

async function doWikidata(pedidos, ufs) {
  const out = {}, falhas = {};
  let n = 0;
  for (const [t, pais] of Object.entries(pedidos)) {
    if (++n % 20 === 0) console.log(`  Wikidata: ${n} de ${Object.keys(pedidos).length}`);
    const termos = [...new Set([BUSCA[t], t.replace(/-[A-Z]{2,3}$/, '')].filter(Boolean))];
    try {
      const ids = new Set(ITEM_WD[t] ? [ITEM_WD[t]] : []);
      if (!ids.size) for (const termo of termos) {
        for (const lang of ['pt', 'es']) {
          const s = await json(`${WD}?action=wbsearchentities&format=json&type=item&limit=12&language=${lang}&search=${encodeURIComponent(termo)}`, { 'User-Agent': UA });
          (s.search || []).forEach(x => ids.add(x.id));
          await dormir(400);
        }
        try { (await buscaComPais(termo, pais)).forEach(id => ids.add(id)); } catch (e) { console.log(`  busca de texto por ${termo}: ${e.message}`); }
        await dormir(400);
      }
      if (!ids.size) { falhas[t] = `nada na busca por ${termos.join(' / ')}`; continue; }
      const ents = await entidades([...ids]);
      // item escolhido a mão: vale como está, sem filtro de tipo, país ou estado
      const fixo = !!ITEM_WD[t];
      const doPais = [...ids].map(id => ents[id]).filter(e => e && (fixo || (valores(e, 'P31').some(x => CLUBE_WD.has(x.v.id)) && valores(e, 'P17').some(x => x.v.id === PAIS_WD[pais]))));
      const cand = [];
      for (const e of doPais) if (fixo || pais !== 'BRA' || await noEstado(e, ufs[t])) cand.push(e);
      const comLogo = PREFERE_ARTIGO.has(t) || IMAGEM_DE[t] ? null : cand.find(e => valores(e, 'P154').some(x => SEM_FUNDO.test(x.v)));
      if (comLogo) {
        const logos = valores(comLogo, 'P154').filter(x => SEM_FUNDO.test(x.v)), escolhido = logos.find(x => x.rank === 'preferred') || logos.filter(x => !x.fim).pop() || logos.pop();
        out[t] = { url: `https://commons.wikimedia.org/wiki/Special:FilePath/${encodeURIComponent(escolhido.v)}?width=120`, fonte: 'wikidata', ref: `${comLogo.id} (${rotulo(comLogo)}${fixo ? ', manual' : ''}), ${escolhido.v}` };
        continue;
      }
      // sem logotipo no item: a imagem do artigo do primeiro candidato que tiver uma
      for (const e of cand) {
        for (const w of IMAGEM_DE[t] ? [IMAGEM_DE[t]] : WIKIS) {
          const titulo = e.sitelinks?.[`${w}wiki`]?.title, im = titulo ? await imagemDoArtigo(w, titulo) : null;
          if (im) { out[t] = { url: im.url, fonte: 'wikipedia', ref: `${e.id} (${rotulo(e)}${fixo ? ', manual' : ''}), artigo "${titulo}" (${w}), ${im.arq}` }; break; }
          if (titulo) await dormir(250);
        }
        if (out[t]) break;
      }
      const comJpg = out[t] ? null : cand.find(e => valores(e, 'P154').length);
      if (comJpg) { const l = valores(comJpg, 'P154').pop(); out[t] = { url: `https://commons.wikimedia.org/wiki/Special:FilePath/${encodeURIComponent(l.v)}?width=120`, fonte: 'wikidata', ref: `${comJpg.id} (${rotulo(comJpg)}${fixo ? ', manual' : ''}), ${l.v}` }; }
      if (!out[t]) falhas[t] = cand.length ? `${cand.map(e => `${e.id} ${rotulo(e)}`).join('; ')}: sem logotipo e sem escudo PNG ou SVG nos artigos` : doPais.length ? `${doPais.map(e => `${e.id} ${rotulo(e)}`).join('; ')}: fora de ${ufs[t]}` : `nenhum clube de ${pais} na busca por ${termos.join(' / ')}`;
    } catch (e) { falhas[t] = e.message; }
    await dormir(400);
  }
  return { out, falhas };
}

// Para ligar a mão: o que o Wikidata tem para cada clube sem escudo bom. Só imprime.
async function explorar(nomes, paises, ufs, nomesCbf) {
  console.log(`::group::Explorar ${nomes.length} clubes no Wikidata`);
  for (const t of nomes) {
    const pais = paises[t] || 'BRA', termos = [...new Set([BUSCA[t], t.replace(/-[A-Z]{2,3}$/, ''), nomesCbf[t]].filter(Boolean))];
    console.log(`EXPLORAR ${t} [${ufs[t] || pais}], termos: ${termos.join(' / ')}`);
    try {
      const ids = new Set();
      for (const termo of termos) {
        const s = await json(`${WD}?action=wbsearchentities&format=json&type=item&limit=8&language=pt&search=${encodeURIComponent(termo)}`, { 'User-Agent': UA });
        (s.search || []).forEach(x => ids.add(x.id));
        try { (await buscaComPais(termo, pais, false)).forEach(id => ids.add(id)); } catch { /* fica a busca por nome */ }
        await dormir(300);
      }
      const ents = await entidades([...ids]);
      for (const id of ids) {
        const e = ents[id];
        if (!e || !valores(e, 'P17').some(x => x.v.id === PAIS_WD[pais])) continue;
        const artigos = [];
        for (const w of WIKIS) { const titulo = e.sitelinks?.[`${w}wiki`]?.title; if (!titulo) continue; const im = await imagemDoArtigo(w, titulo, true); artigos.push(`${w} "${titulo}"${im ? ` → ${im.arq}` : ''}`); await dormir(200); }
        const d = e.descriptions?.pt?.value || e.descriptions?.en?.value || e.descriptions?.es?.value || '';
        console.log(`  ${id} | ${rotulo(e)} | ${d} | P31 ${valores(e, 'P31').map(x => x.v.id).join(',')}${pais === 'BRA' ? ` | no estado: ${await noEstado(e, ufs[t]) ? 'sim' : 'não'}` : ''} | P154 ${valores(e, 'P154').map(x => x.v).join(' ; ') || '—'} | ${artigos.join(' | ') || 'sem artigo'}`);
      }
    } catch (e) { console.log(`  falhou: ${e.message}`); }
  }
  console.log('::endgroup::');
}

// As miniaturas de tudo o que há para um item: o logotipo e a imagem de cada artigo. Só imprime.
async function ver(lista) {
  console.log(`::group::Ver: o que o Wikidata e as Wikipédias têm para ${lista.length} clubes`);
  const ents = {};
  for (let i = 0; i < lista.length; i += 40) Object.assign(ents, await entidades(lista.slice(i, i + 40).map(x => x.id)));
  for (const { t, id, motivo } of lista) {
    const e = ents[id];
    if (!e) { console.log(`VER-SEM\t${t}\t${id}\tnão veio do Wikidata`); continue; }
    const imgs = valores(e, 'P154').filter(x => SEM_FUNDO.test(x.v)).map(x => ({ de: 'P154', arq: x.v, url: `https://commons.wikimedia.org/wiki/Special:FilePath/${encodeURIComponent(x.v)}?width=120` }));
    for (const w of WIKIS) { const titulo = e.sitelinks?.[`${w}wiki`]?.title; if (!titulo) continue; const im = await imagemDoArtigo(w, titulo); if (im) imgs.push({ de: w, arq: im.arq, url: im.url }); await dormir(250); }
    console.log(`VER-ITEM\t${t}\t${id}\t${rotulo(e)}\t${motivo || ''}\t${imgs.map(x => `${x.de}: ${x.arq}`).join(' | ') || 'nada em PNG ou SVG'}`);
    const vistos = new Set();
    for (const im of imgs) {
      const chave = im.arq.replace(/_/g, ' ');
      if (vistos.has(chave)) continue; vistos.add(chave);
      const c = await conferirComCalma(im.url);
      if (!c.ok) { console.log(`VER-SEM\t${t}\t${id}\t${im.de}: ${im.arq} não respondeu (${c.motivo})`); continue; }
      const b64 = Buffer.from(c.corpo).toString('base64'), n = Math.ceil(b64.length / 3000);
      for (let k = 0; k < n; k++) console.log(`VER\t${t}\t${im.de}\t${k + 1}/${n}\t${b64.slice(k * 3000, (k + 1) * 3000)}`);
      await dormir(700);
    }
  }
  console.log('::endgroup::');
}

// ---------- Commons para os brasileiros ----------

// Uma consulta só: todo clube de futebol do Brasil no Wikidata, com o logotipo (se tiver), o
// artigo na Wikipédia em português (se tiver), o estado (pela sigla ISO, BR-XX, de algum lugar
// acima da cidade ou da sede) e os nomes em português e inglês. Uns 2.800 clubes, 25 s.
const SPARQL = `SELECT ?c ?logo ?rank ?fim ?iso ?artigo (GROUP_CONCAT(DISTINCT ?n; separator="|") AS ?nomes) WHERE {
  ?c wdt:P17 wd:Q155 ; wdt:P31 ?tipo .
  VALUES ?tipo { ${[...CLUBE_WD].map(q => 'wd:' + q).join(' ')} }
  OPTIONAL { ?c p:P154 ?st . ?st ps:P154 ?logo ; wikibase:rank ?rank . FILTER(?rank != wikibase:DeprecatedRank) OPTIONAL { ?st pq:P582 ?fim } }
  OPTIONAL { ?artigo schema:about ?c ; schema:isPartOf <https://pt.wikipedia.org/> }
  OPTIONAL { ?c (wdt:P131|wdt:P159)/wdt:P131* ?e . ?e wdt:P300 ?iso . FILTER(STRSTARTS(?iso, "BR-")) }
  OPTIONAL { { ?c rdfs:label ?n } UNION { ?c skos:altLabel ?n } FILTER(LANG(?n) IN ("pt", "pt-br", "en")) }
} GROUP BY ?c ?logo ?rank ?fim ?iso ?artigo`;

// A imagem do topo do artigo da Wikipédia em português (o escudo, nos artigos de clube), em
// miniatura de 120 px. { título pedido: { url, arq } }, só PNG e SVG.
async function imagensDosArtigos(titulos) {
  const out = {};
  for (let i = 0; i < titulos.length; i += 40) {
    const lote = titulos.slice(i, i + 40);
    const r = await json(`https://pt.wikipedia.org/w/api.php?action=query&prop=pageimages&piprop=thumbnail|name&pithumbsize=120&format=json&redirects=1&titles=${encodeURIComponent(lote.join('|'))}`, { 'User-Agent': UA });
    const final = Object.fromEntries(lote.map(t => [t, t]));
    for (const x of [...(r.query?.normalized || []), ...(r.query?.redirects || [])]) for (const t of lote) if (final[t] === x.from) final[t] = x.to;
    const pag = Object.fromEntries(Object.values(r.query?.pages || {}).map(p => [p.title, p]));
    for (const t of lote) { const p = pag[final[t]]; if (p?.thumbnail?.source && SEM_FUNDO.test(p.pageimage || '')) out[t] = { url: p.thumbnail.source, arq: p.pageimage }; }
    await dormir(400);
  }
  return out;
}

// Conferidos a olho em 05/12, lado a lado com o escudo da CBF no navegador: onde o do Commons é
// de outro desenho, fica o da CBF. Nome do app → o que se viu. Em 13/12 saíram daqui os que
// estavam barrados porque a busca pelo nome casava com outro clube: agora o item é escolhido a
// mão (ITEM_WD). Os que ficam são os de desenho diferente do da CBF, que só se resolve olhando os
// dois lado a lado (o extra "escudosVer" mostra o que há).
const SEM_COMMONS = {
  'Blumenau': 'dois desenhos (BEC e o tricolor), sem saber qual a CBF usa',
  'Operário-MT': 'dois clubes com o nome em Várzea Grande, sem saber qual é',
  'Pantanal': 'dois clubes com o nome, sem saber qual é',
  'Araguaína': 'outras cores', 'Galvez': 'outras cores',
};
// O logotipo do Wikidata é antigo, ou são dois e um é antigo, e o do artigo da Wikipédia é o
// atual. (Tombense: o losango é o antigo, o redondo "desde 1914" o atual. Treze: o item traz
// também o "13" antigo. Nacional-AM: o do artigo é o de 2021.) Nos estrangeiros, o logotipo do
// item é um PNG de fundo branco e o do artigo não: Libertad, Independiente Medellín, Gimnasia.
const PREFERE_ARTIGO = new Set(['Coritiba', 'Osasco Sporting', 'Tombense', 'Treze', 'Nacional-AM', 'Libertad', 'Independiente Medellín', 'Gimnasia La Plata']);
// O item certo, escolhido a mão. (Para o Brasil de Pelotas os dois candidatos eram Grêmio e
// Esportivo: fica o da CBF.) Três motivos:
//   dois candidatos com o mesmo nome no estado            São Paulo
//   a busca pelo nome casava com outro clube (05/12)      Sport (trazia o América-PE), América-MG,
//       ABC (Natal Scorpions), Joinville (América-SC), Atlético (Ferroviário), América de Propriá,
//       Betim (Ipatinga), Democrata SL (o de Governador Valadares), Capital-TO, Porto Velho,
//       FC Cascavel, Osasco Sporting (o item ainda se chama Oeste)
//       Na segunda leitura de 13/12, vistos os escudos do item que a busca achava: São Joseense
//       (era o Prudentópolis), Porto Vitória (Vitória-ES), Monte Roraima (Atlético Roraima),
//       Maricá (EC Maricá), Real Ariquemes (Ariquemes FC), Dourados (Glória de Dourados),
//       Maranhão (Americano), Cusco FC (Deportivo Garcilaso), Desportiva Aracaju (Confiança)
//   o item existe mas não diz o estado, ou tem outro nome  os demais; o rótulo do item traz o
//       nome do clube e a cidade, conferidos na exploração de 13/12
const ITEM_WD = {
  'São Paulo': 'Q38568',
  'Sport': 'Q219098', 'América-MG': 'Q338285', 'ABC': 'Q287129', 'Joinville': 'Q2035444', 'Atlético': 'Q2946174',
  'América de Propriá': 'Q4749633', 'Betim': 'Q65165267', 'Democrata SL': 'Q3022181', 'Capital-TO': 'Q25430861',
  'Porto Velho': 'Q61002496', 'FC Cascavel': 'Q5510503', 'Osasco Sporting': 'Q966183',
  'ABECAT': 'Q48867267', 'CSE': 'Q949546', 'IAPE': 'Q6041616', 'Manauara': 'Q108686294', 'Votuporanguense': 'Q5136494',
  'Porto-BA': 'Q128554051', 'Decisão': 'Q10372660', 'Maguary': 'Q16494805',
  'Atlético Piauiense': 'Q131743681', 'Capitão Poço': 'Q108305484', 'Gramadense': 'Q133271735', 'Monsoon': 'Q113374573',
  'Sport Sinop': 'Q107349549', 'Bataguassu': 'Q137325538', 'North': 'Q114555493', 'Centro Oeste': 'Q114045942',
  'Tuntum': 'Q108865129', 'Nova Mutum': 'Q65160517', 'Primavera': 'Q113519315', 'Falcon': 'Q109376820',
  'Foz do Iguaçu': 'Q7208003', 'Jaguar': 'Q114367469', 'Tirol': 'Q109876427',
  'Maranhão': 'Q3287448', 'São Joseense': 'Q28680247', 'Porto Vitória': 'Q107970809', 'Monte Roraima': 'Q130543705',
  'Maricá': 'Q30932303', 'Real Ariquemes': 'Q25431383', 'Dourados': 'Q106325801',
  'SSA': 'Q133865887', 'Feira Forte': 'Q106325458', // os dois itens não dizem o estado; o Feira Forte é o do Barcelona de Ilhéus, com o nome novo
  'Cusco FC': 'Q602397', 'Desportiva Aracaju': 'Q132680349',
};
// O artigo em português não tem escudo em PNG ou SVG e o de outra Wikipédia tem. (Carabobo: o
// do artigo em português é um PNG de fundo branco; o do artigo em inglês não tem fundo.)
const IMAGEM_DE = { 'Decisão': 'en', 'Maguary': 'en', 'Desportiva Aracaju': 'en', 'Sousa': 'en', 'Carabobo': 'en' };
// Só PNG e SVG (servido como PNG): JPG e GIF do Commons costumam ser foto ou ter fundo.
const SEM_FUNDO = /\.(svg|png)$/i;

// Os barrados a mão e o item que a busca acha para cada um: é o que o extra "escudosVer" mostra.
const PARA_VER = [];

// { nome do app: { url, ref } } para os brasileiros que têm escudo da CBF.
async function commonsBrasil(pedidos) {
  const r = await json(`https://query.wikidata.org/sparql?format=json&query=${encodeURIComponent(SPARQL)}`, { 'User-Agent': UA, Accept: 'application/sparql-results+json' });
  const Q = {};
  for (const b of r.results.bindings) {
    const id = b.c.value.split('/').pop(), q = (Q[id] ||= { id, logos: [], ufs: new Set(), nomes: new Set(), artigo: null });
    if (b.logo) q.logos.push({ arq: decodeURIComponent(b.logo.value.split('/').pop()), pref: b.rank.value.endsWith('PreferredRank'), fim: !!b.fim });
    if (b.artigo) q.artigo = decodeURIComponent(b.artigo.value.split('/wiki/').pop()).replace(/_/g, ' ');
    if (b.iso) q.ufs.add(b.iso.value.slice(3));
    for (const n of (b.nomes?.value || '').split('|')) if (n) q.nomes.add(normNome(n));
  }
  const todos = Object.values(Q);
  console.log(`Wikidata: ${todos.length} clubes brasileiros, ${todos.filter(q => q.logos.length).length} com logotipo, ${todos.filter(q => q.ufs.size).length} com estado.`);
  const out = {}, ligacoes = [], semLogo = {}, outraWiki = {};
  for (const [t, p] of Object.entries(pedidos)) {
    const apelido = Object.entries(MANUAL.apelidos).find(([, v]) => v === t);
    const alvos = [...new Set([tiraUf(t, p.uf), t, p.nomeCbf, apelido && apelido[0].split('|')[0]].filter(Boolean).map(normNome).filter(Boolean))];
    const doEstado = todos.filter(q => q.ufs.has(p.uf));
    // O item fixado que a consulta não trouxe (o do ABC não veio em 13/12) é lido direto.
    if (ITEM_WD[t] && !Q[ITEM_WD[t]]) {
      const e = (await entidades([ITEM_WD[t]]))[ITEM_WD[t]];
      if (e) Q[e.id] = { id: e.id, logos: valores(e, 'P154').map(x => ({ arq: x.v, pref: x.rank === 'preferred', fim: x.fim })), ufs: new Set([p.uf]), nomes: new Set(), artigo: e.sitelinks?.ptwiki?.title || null };
    }
    let cand = ITEM_WD[t] ? [Q[ITEM_WD[t]]].filter(Boolean) : doEstado.filter(q => alvos.some(a => q.nomes.has(a))), como = ITEM_WD[t] ? 'manual' : 'nome';
    if (!cand.length && !ITEM_WD[t]) {
      const palavras = s => s.split(' ').filter(Boolean), dentro = (a, b) => palavras(a).every(x => palavras(b).includes(x));
      cand = doEstado.filter(q => [...q.nomes].some(n => alvos.some(a => dentro(a, n) || dentro(n, a)))); como = 'palavras';
    }
    if (SEM_COMMONS[t]) { for (const q of cand.slice(0, 4)) PARA_VER.push({ t, id: q.id, motivo: `barrado a mão: ${SEM_COMMONS[t]}` }); if (!cand.length) console.log(`  ${t}: barrado a mão (${SEM_COMMONS[t]}) e sem candidato pelo nome em ${p.uf}`); continue; }
    // Mais de um com o mesmo nome no estado (o time feminino, o time B, o clube antigo): vale o
    // item mais antigo do Wikidata, que costuma ser o do clube principal. Conferido a olho depois.
    if (cand.length > 1) { cand.sort((a, b) => Number(a.id.slice(1)) - Number(b.id.slice(1))); ligacoes.push(`${t} (${p.uf}): ${cand.length} candidatos (${cand.map(q => q.id).join(', ')}), vale ${cand[0].id}`); como += ', o mais antigo'; cand = cand.slice(0, 1); }
    if (ITEM_WD[t] && !cand.length) ligacoes.push(`${t}: o item ${ITEM_WD[t]}, escolhido a mão, não está entre os clubes de futebol do Brasil no Wikidata`);
    if (cand.length !== 1) continue;
    if (IMAGEM_DE[t]) { outraWiki[t] = { q: cand[0], como }; continue; }
    const q = cand[0], logo = q.logos.find(l => l.pref) || q.logos.find(l => !l.fim) || q.logos[0];
    // Sem logotipo PNG ou SVG no Wikidata: a imagem do artigo na Wikipédia (o escudo, quase
    // sempre; às vezes um arquivo só da Wikipédia em português, usado lá como uso justo).
    if (!logo || !SEM_FUNDO.test(logo.arq) || PREFERE_ARTIGO.has(t)) { if (q.artigo) semLogo[t] = { q, como }; else if (logo) ligacoes.push(`${t} (${p.uf}): ${q.id} tem ${logo.arq}, que não é PNG nem SVG, e não tem artigo`); continue; }
    out[t] = { url: `https://commons.wikimedia.org/wiki/Special:FilePath/${encodeURIComponent(logo.arq)}?width=120`, fonte: 'wikidata', ref: `${q.id} (${como}), ${logo.arq}` };
  }
  const imgs = await imagensDosArtigos([...new Set(Object.values(semLogo).map(x => x.q.artigo))]);
  for (const [t, { q, como }] of Object.entries(semLogo)) {
    const im = imgs[q.artigo];
    if (im) out[t] = { url: im.url, fonte: 'wikipedia', ref: `${q.id} (${como}), artigo "${q.artigo}", ${im.arq}` };
    else ligacoes.push(`${t}: ${q.id} sem logotipo e sem escudo PNG ou SVG no artigo "${q.artigo}"`);
  }
  for (const [t, { q, como }] of Object.entries(outraWiki)) {
    const w = IMAGEM_DE[t], titulo = (await entidades([q.id]))[q.id]?.sitelinks?.[`${w}wiki`]?.title, im = titulo ? await imagemDoArtigo(w, titulo) : null;
    if (im) out[t] = { url: im.url, fonte: 'wikipedia', ref: `${q.id} (${como}), artigo "${titulo}" (${w}), ${im.arq}` };
    else ligacoes.push(`${t}: ${q.id} sem escudo PNG ou SVG no artigo em ${w}`);
  }
  if (ligacoes.length) console.log(`Commons e Wikipédia, não ligados:\n  ${ligacoes.join('\n  ')}`);
  return out;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  // Só ver, sem coleta: { clube: item } em "escudosSoVer" no pedido. Um minuto em vez de doze.
  const soVer = ler('scripts/coleta/pedido.json').escudosSoVer;
  if (soVer && !process.argv.includes('--so-alvos')) { await ver(Object.entries(soVer).map(([t, id]) => ({ t, id, motivo: 'pedido' }))); process.exit(0); }
  const pl = plano(), so = ler('scripts/coleta/pedido.json').escudosSo || null;
  if (so) for (const k of ['cbf', 'wikidata']) pl[k] = Object.fromEntries(Object.entries(pl[k]).filter(([t]) => so.includes(t)));
  console.log(`CBF: ${Object.keys(pl.cbf).length} clubes, ${new Set(Object.values(pl.cbf).map(p => p.idCampeonato + '|' + p.rodada)).size} leituras. Wikidata: ${Object.keys(pl.wikidata).length} clubes.`);
  console.log(`Ligados pelo nome (${pl.ligacoes.length}):\n  ${pl.ligacoes.join('\n  ')}`);
  console.log(`Para o Wikidata: ${Object.entries(pl.wikidata).map(([t, p]) => `${t} [${p}]`).join(', ')}`);
  if (process.argv.includes('--so-alvos')) process.exit(0);

  const cbf = await daCbf(pl.cbf);
  console.log(`CBF: ${Object.keys(cbf.out).length} endereços, ${Object.keys(cbf.falhas).length} sem.`);
  const wd = await doWikidata(pl.wikidata, pl.ufs);
  for (const [t, id] of Object.entries(ESCUDO_CBF)) if (pl.wikidata[t]) {
    const e = { url: `https://conteudo.cbf.com.br/clubes/${id}/escudo.jpg`, ref: `id ${id}, pelo site da FPF-PE` };
    if (wd.out[t]) Object.assign(wd.out[t], { reserva: [e.url], cbf: e.ref }); else { cbf.out[t] = { ...e, fonte: 'cbf' }; delete wd.falhas[t]; }
  }
  let br = {};
  try { br = await commonsBrasil(Object.fromEntries(Object.keys(cbf.out).map(t => [t, { uf: pl.ufs[t], nomeCbf: pl.cbf[t]?.nomeCbf }]))); }
  catch (e) { console.log(`::warning::Commons dos brasileiros: ${e.message}; ficam os da CBF`); }
  console.log(`Lidos: CBF ${Object.keys(cbf.out).length} (${Object.keys(br).length} também no Commons), Wikidata ${Object.keys(wd.out).length}. Conferindo as imagens…`);
  const guardado = so ? ler('data/2027/escudos.json') : { escudos: {}, sem: {} }, valem = alvos(), fora = o => Object.fromEntries(Object.entries(o).filter(([t]) => valem[t] && !so?.includes(t))); // clube que saiu dos dados sai daqui
  const escudos = fora(guardado.escudos), naoConferidos = [], sem = { ...fora(guardado.sem), ...cbf.falhas, ...wd.falhas }, fila = Object.entries({ ...cbf.out, ...wd.out });
  const pedido = ler('scripts/coleta/pedido.json'), miniaturas = {};
  const anterior = (() => { try { return ler('data/2027/escudos.json'); } catch { return {}; } })(), antes = anterior.escudos || {};
  // A Action não alcança conteudo.cbf.com.br (05/12/2026: a conexão expira, UND_ERR_CONNECT_TIMEOUT;
  // o servidor não atende o datacenter). No navegador abre: 227 de 227 conferidos no Chrome do
  // dono em 05/12, o do Brasil de Pelotas pela reserva. Se as três primeiras tentativas falham
  // na rede, as outras nem são tentadas (cada uma esperaria 15 s). O endereço fica, marcado; o
  // app mostra a inicial se a imagem não carregar.
  let cbfFora = 0;
  // Um item do Wikidata, um clube: se a busca pelo nome deu a um clube sem escudo da CBF o item
  // que já é de outro (a Desportiva Aracaju recebia o do Confiança), ele fica sem.
  const qid = e => (/^(Q\d+) /.exec(e?.ref || '') || [])[1];
  const dono = {};
  for (const [t, e] of Object.entries(br)) if (qid(e)) dono[qid(e)] = t;
  for (const [t, e] of Object.entries(wd.out)) {
    const q = qid(e);
    if (q && dono[q] && dono[q] !== t) { sem[t] = `${q} é o item de ${dono[q]}: a busca pelo nome achou outro clube`; delete wd.out[t]; for (let i = fila.length - 1; i >= 0; i--) if (fila[i][0] === t) fila.splice(i, 1); }
    else if (q) dono[q] = t;
  }
  // Não conferiu por recusa ou rede (não por a imagem não existir): se a escolha é a mesma da
  // coleta anterior, fica aquele escudo, já conferido; se mudou, fica o endereço novo, marcado.
  const semConferir = [], recusou = c => c.rede || /HTTP (429|5\d\d)/.test(c.motivo);
  const ficaSemConferir = (t, novo, c) => {
    if (!recusou(c)) return false;
    const a = antes[t];
    if (a && a.fonte !== 'cbf' && a.ref === novo.ref) { escudos[t] = a; semConferir.push(`${t}: fica o de ${anterior.lidoEm?.slice(0, 10)}, mesma escolha (${c.motivo})`); }
    else { escudos[t] = { ...novo, conferido: false }; semConferir.push(`${t}: endereço novo, não conferido (${c.motivo})`); }
    return true;
  };
  // Os da CBF, seis de cada vez (um servidor lento não pode prender o resto). Os do Wikimedia, um
  // de cada vez e com espera: com seis em paralelo o Commons recusou 26 de 92 (HTTP 429, 13/12).
  const filaCbf = fila.filter(([, e]) => e.fonte === 'cbf'), filaWm = fila.filter(([, e]) => e.fonte !== 'cbf');
  await Promise.all(Array.from({ length: 6 }, async () => {
    for (let x = filaCbf.shift(); x; x = filaCbf.shift()) {
      const [t, e] = x, c = cbfFora >= 3 ? { ok: false, rede: true, motivo: 'não tentado' } : await conferir(e.url);
      if (c.ok) escudos[t] = { ...e, tipo: c.tipo, bytes: c.bytes };
      else if (c.rede) { escudos[t] = { ...e, conferido: false }; naoConferidos.push(c.motivo); if (c.motivo !== 'não tentado') cbfFora++; }
      else sem[t] = `${e.fonte}: ${e.url} não respondeu com imagem (${c.motivo})`;
    }
  }));
  for (const [t, e] of filaWm) {
    const c = await conferirComCalma(e.url);
    if (c.ok) { escudos[t] = { ...e, url: e.fonte === 'wikidata' ? c.final : e.url, tipo: c.tipo, bytes: c.bytes }; miniaturas[t] = c.corpo; }
    else if (!ficaSemConferir(t, e, c)) sem[t] = `${e.fonte}: ${e.url} não respondeu com imagem (${c.motivo})`;
    await dormir(600);
  }
  // O do Commons na frente do da CBF, que vira reserva. Conferido aqui (o Commons a Action alcança).
  for (const [t, e] of Object.entries(br)) {
    const cbfDele = escudos[t];
    if (!cbfDele) continue;
    const c = await conferirComCalma(e.url), novo = { reserva: [cbfDele.url, ...(cbfDele.reserva || [])], fonte: e.fonte, ref: e.ref, cbf: cbfDele.ref };
    if (c.ok) { escudos[t] = { url: c.final, ...novo, tipo: c.tipo, bytes: c.bytes }; miniaturas[t] = c.corpo; }
    else if (!ficaSemConferir(t, { url: e.url, ...novo }, c)) console.log(`  Commons de ${t} não respondeu (${c.motivo}); fica o da CBF`);
    await dormir(600);
  }
  if (semConferir.length) console.log(`Wikimedia, ${semConferir.length} não conferidos:\n  ${semConferir.join('\n  ')}`);
  const ord = o => Object.fromEntries(Object.entries(o).sort(([a], [b]) => a.localeCompare(b, 'pt-BR')));
  const saida = {
    _obs: 'Gerado por `node scripts/coleta/escudos.mjs` (workflow "Coletar dados"); não editar. Só o endereço publicado pela fonte, conferido no dia: a imagem não é copiada. Clube sem escudo aqui aparece no app com a inicial.',
    lidoEm: new Date().toISOString(),
    escudos: ord(escudos), sem: ord(sem)
  };
  fs.writeFileSync(path.join(RAIZ, 'data/2027/escudos.json'), JSON.stringify(saida, null, 1) + '\n');
  if (naoConferidos.length) console.log(`CBF: ${naoConferidos.length} endereços não conferidos por falha de rede; motivos: ${[...new Set(naoConferidos)].join(' | ')}`);
  const porFonte = Object.values(escudos).reduce((a, e) => ({ ...a, [e.fonte]: (a[e.fonte] || 0) + 1 }), {});
  console.log(`Escudos: ${Object.keys(escudos).length} (${Object.entries(porFonte).map(([f, n]) => `${f} ${n}`).join(', ')}). Sem: ${Object.keys(sem).length}.`);
  for (const [t, m] of Object.entries(ord(sem))) console.log(`  sem ${t}: ${m}`);
  for (const [t, e] of Object.entries(escudos).filter(([, e]) => e.fonte !== 'cbf')) console.log(`  ${e.fonte} ${t}: ${e.ref}${e.cbf ? `  [CBF: ${e.cbf}]` : ''}`);
  if (Object.keys(escudos).length < 100) { console.error('::error::menos de 100 escudos: a fonte mudou?'); process.exit(1); }

  // Para conferir a olho sem navegador: a miniatura de cada escudo que mudou, em base64, em
  // pedaços de 3.000 caracteres. A imagem não vai para o repositório; fica só no log da Action.
  if (pedido.escudosOlhar) {
    const mudou = Object.keys(escudos).filter(t => miniaturas[t] && antes[t]?.url !== escudos[t].url).sort((a, b) => a.localeCompare(b, 'pt-BR'));
    console.log(`::group::Olhar: ${mudou.length} escudos que mudaram desde ${anterior.lidoEm || 'sempre'}`);
    for (const t of mudou) {
      const b64 = Buffer.from(miniaturas[t]).toString('base64'), n = Math.ceil(b64.length / 3000);
      for (let k = 0; k < n; k++) console.log(`OLHAR\t${t}\t${escudos[t].fonte}\t${k + 1}/${n}\t${b64.slice(k * 3000, (k + 1) * 3000)}`);
    }
    console.log('::endgroup::');
  }
  if (pedido.escudosVer && PARA_VER.length) await ver(PARA_VER);
  if (pedido.escudosExplorar) {
    const paises = Object.fromEntries(Object.entries(pl.wikidata).filter(([, p]) => p !== 'BRA')), nomesCbf = Object.fromEntries(Object.entries(pl.cbf).map(([t, p]) => [t, p.nomeCbf]));
    // todo clube só com o da CBF; dos sem escudo, os que jogam em 2027 (os outros só aparecem na visão de 2028)
    const de2027 = ler('data/2027/clubes.json').clubes;
    const alvosDaBusca = [...(pedido.escudosExplorar === 'sem' ? [] : Object.keys(escudos).filter(t => escudos[t].fonte === 'cbf')), ...Object.keys(sem).filter(t => de2027[t])].sort((a, b) => a.localeCompare(b, 'pt-BR'));
    await explorar(alvosDaBusca, paises, pl.ufs, nomesCbf);
  }
}
