// Leitores das fontes de resultados dos estaduais (14/12/2026). Cada leitor recebe o que a fonte
// devolveu (JSON ou HTML) e devolve a mesma forma, com os nomes COMO A FONTE ESCREVE (a tradução
// para os nomes do repositório é de scripts/ingestao/nomes.mjs):
//
//   { casa, fora, data: 'AAAA-MM-DD' (dia em São Paulo) | null, hora, gc, gf, penC, penF,
//     encerrado: bool, adiado: bool, fase, numero, local }
//
// gc/gf são null enquanto não há placar. fase é a da competição normalizada (normalizarFase):
// 'liga', 'quartas', 'semis', 'final', 'rebaixamento' ou um torneio paralelo com a fase
// ('taca-rio-semis', 'inconfidencia-final', 'farroupilha'...).
//
// Medido em 14/12/2026 com as páginas de data/brutos/estaduais (ramo eval/estaduais-brutos):
// ESPN (scoreboard?dates=AAAA), FMF (ProxJogos.aspx), FGF (competicoes?...&fase=), Wikipédia
// (wikitexto: módulo "sports results" e predefinição Footballbox).

const semAcento = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '');
export const diaEmSaoPaulo = iso => new Date(iso).toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' });
export const horaEmSaoPaulo = iso => new Date(iso).toLocaleTimeString('pt-BR', { timeZone: 'America/Sao_Paulo', hour: '2-digit', minute: '2-digit' });
const num = x => (x === null || x === undefined || x === '' || Number.isNaN(Number(x)) ? null : Number(x));
const MESES = { janeiro: 1, fevereiro: 2, marco: 3, abril: 4, maio: 5, junho: 6, julho: 7, agosto: 8, setembro: 9, outubro: 10, novembro: 11, dezembro: 12 };
const dois = n => String(n).padStart(2, '0');

// Fase da competição a partir do rótulo da fonte (português ou o slug em inglês da ESPN).
export function normalizarFase(rotulo) {
  const s = semAcento(rotulo).toLowerCase();
  const etapa = /oitavas|round of 16/.test(s) ? 'oitavas' : /quartas|quarter/.test(s) ? 'quartas' : /semi/.test(s) ? 'semis' : /final|finais/.test(s) ? 'final' : null;
  const paralelo = /taca[- ]rio/.test(s) ? 'taca-rio' : /inconfid/.test(s) ? 'inconfidencia' : /farroup/.test(s) ? 'farroupilha' : null;
  if (paralelo) return etapa ? `${paralelo}-${etapa}` : paralelo;
  if (/releg|rebaix|descenso|quadrangular|grupo x|perman/.test(s)) return 'rebaixamento';
  if (/lugar/.test(s)) return /3|terceiro/.test(s) ? 'terceiro' : /5|quinto/.test(s) ? 'quinto' : 'lugar';
  return etapa || 'liga';
}
// Entre duas fases do mesmo jogo, fica a mais específica ('farroupilha-final' a 'farroupilha').
export const faseMaisEspecifica = (a, b) => (!a ? b : !b ? a : b.startsWith(a) && b.length > a.length ? b : a);

// ---------------------------------------------------------------- ESPN
export function espn(json) {
  const j = typeof json === 'string' ? JSON.parse(json) : json;
  return (j.events || []).map(e => {
    const c = (e.competitions && e.competitions[0]) || {}, lados = c.competitors || [];
    const casa = lados.find(x => x.homeAway === 'home') || lados[0], fora = lados.find(x => x.homeAway === 'away') || lados[1];
    const tipo = (e.status && e.status.type) || {}, encerrado = !!tipo.completed && tipo.state === 'post';
    return {
      casa: casa.team.displayName, fora: fora.team.displayName,
      data: diaEmSaoPaulo(e.date), hora: horaEmSaoPaulo(e.date),
      gc: encerrado ? num(casa.score) : null, gf: encerrado ? num(fora.score) : null,
      penC: encerrado ? num(casa.shootoutScore) : null, penF: encerrado ? num(fora.shootoutScore) : null,
      encerrado, adiado: /POSTPONED|CANCELED|SUSPENDED/.test(tipo.name || ''),
      fase: normalizarFase(e.season && e.season.slug), numero: null, local: (c.venue && c.venue.fullName) || null, id: e.id,
    };
  });
}

// ---------------------------------------------------------------- CBF (API do site)
// /api/cbf/jogos/campeonato/<edição>/rodada/<n>/fase devolve { jogos: [{ grupo, jogo: [...] }] };
// na Copa do Brasil cada confronto é um grupo, a rodada 1 é a ida (ou o jogo único) e a 2 a volta.
// Cada jogo traz mandante/visitante { id, nome, gols, panaltis } e data " dd/mm/aaaa". "panaltis"
// é a grafia da API; vem "0" a 0 quando não houve disputa, então só conta com empate no placar.
export function cbf(respostas) {
  const lista = [].concat(respostas).flatMap(r => {
    const j = typeof r === 'string' ? JSON.parse(r) : r;
    if (j && j.mandante) return [j]; // jogo já compactado (data/cbf/<comp>/<ano>.json)
    return Array.isArray(j) ? j : (j.jogos || []).flatMap(g => (g.jogo || []).map(x => ({ ...x, grupo: g.grupo })));
  });
  return lista.map(x => {
    const m = x.mandante || {}, v = x.visitante || {}, d = String(x.data || '').trim().match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
    const gc = num(m.gols), gf = num(v.gols), encerrado = gc !== null && gf !== null;
    const pc = num(m.panaltis), pf = num(v.panaltis), pen = encerrado && gc === gf && pc !== null && pf !== null && pc + pf > 0;
    return { casa: String(m.nome || '').trim(), fora: String(v.nome || '').trim(), idCasa: m.id ? String(m.id) : null, idFora: v.id ? String(v.id) : null,
      data: d ? `${d[3]}-${d[2]}-${d[1]}` : null, hora: x.hora || null, gc: encerrado ? gc : null, gf: encerrado ? gf : null,
      penC: pen ? pc : null, penF: pen ? pf : null, encerrado, adiado: false, fase: null, numero: num(x.num_jogo), grupo: x.grupo || null, local: x.local || null, id: x.id_jogo || null };
  });
}

// ---------------------------------------------------------------- HTML em fichas de texto
const entidades = s => s.replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;|&#039;/g, "'")
  .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n))).replace(/&times;/g, '×').replace(/&lt;/g, '<').replace(/&gt;/g, '>');
export const fichas = html => entidades(String(html).replace(/<script[\s\S]*?<\/script>/gi, ' ').replace(/<style[\s\S]*?<\/style>/gi, ' ').replace(/<[^>]+>/g, '\n'))
  .split('\n').map(l => l.replace(/\s+/g, ' ').trim()).filter(Boolean);

// ---------------------------------------------------------------- FMF (fmf.com.br/Competicoes/ProxJogos.aspx)
// A página tem uma aba por fase (<a href="#fase_1-k">NOME</a>); em cada aba, "RODADA n", a data
// por extenso e, por jogo: hora, mandante, [gc, "X", gf] ou só "X", [(penC), (penF)], visitante,
// "Jogo N", estádio, cidade.
export function fmf(html) {
  const nomes = {}; for (const m of html.matchAll(/<a href="#(fase_\d+-\d+)"[^>]*>([^<]+)<\/a>/g)) nomes[m[1]] = entidades(m[2]).trim();
  const out = [], ids = Object.keys(nomes);
  for (const id of ids) {
    const i = html.indexOf(`id="${id}"`); if (i < 0) continue;
    const prox = ids.map(k => html.indexOf(`id="${k}"`)).filter(k => k > i).sort((a, b) => a - b)[0];
    const fim = Math.min(...[prox, html.indexOf('id="tab_2-2"', i)].filter(k => k > i), html.length);
    const t = fichas(html.slice(i, fim)), fase = normalizarFase(nomes[id]);
    let rodada = null, data = null;
    for (let k = 0; k < t.length; k++) {
      const r = t[k].match(/^RODADA (\d+)$/i); if (r) { rodada = Number(r[1]); continue; }
      const d = semAcento(t[k]).match(/^[a-z]+, (\d{1,2}) de ([a-z]+) de (\d{4})$/i);
      if (d) { data = `${d[3]}-${dois(MESES[d[2].toLowerCase()])}-${dois(d[1])}`; continue; }
      if (!/^\d{2}:\d{2}$/.test(t[k])) continue;
      // um jogo: a partir da hora até "Jogo N"
      const fimJogo = t.findIndex((x, n) => n > k && /^Jogo \d+$/i.test(x)); if (fimJogo < 0) break;
      const meio = t.slice(k + 1, fimJogo), x = meio.findIndex(v => /^X$/i.test(v));
      if (x < 1) { k = fimJogo; continue; }
      const casa = meio.slice(0, x).filter(v => !/^\d+$/.test(v)).join(' '), antes = meio.slice(0, x).filter(v => /^\d+$/.test(v));
      const depois = meio.slice(x + 1), placarF = depois.length && /^\d+$/.test(depois[0]) ? depois.shift() : null;
      const pens = depois.filter(v => /^\(\d+\)$/.test(v)).map(v => Number(v.slice(1, -1))), fora = depois.filter(v => !/^\(\d+\)$/.test(v)).join(' ');
      const gc = antes.length ? Number(antes[antes.length - 1]) : null, gf = placarF === null ? null : Number(placarF);
      out.push({ casa, fora, data, hora: t[k], gc, gf, penC: pens.length === 2 ? pens[0] : null, penF: pens.length === 2 ? pens[1] : null,
        encerrado: gc !== null && gf !== null, adiado: false, fase, rodada, numero: Number(t[fimJogo].replace(/\D/g, '')), local: t[fimJogo + 1] || null });
      k = fimJogo;
    }
  }
  return out;
}

// ---------------------------------------------------------------- FGF (fgf.com.br/competicoes)
// Cada fase tem a sua página (&fase=<id>); fgfFases lê os links das fases na página da
// competição. Cada jogo é um <a class="match-card" href="/jogo/<slug>-dd-mm-aaaa">.
export function fgfFases(html, base = 'https://www.fgf.com.br') {
  const out = [];
  for (const m of html.matchAll(/<a class="chip[^"]*" href="([^"]*fase=\d+[^"]*)"[^>]*>\s*([^<]+?)\s*</g))
    out.push({ nome: entidades(m[2]).trim(), url: new URL(entidades(m[1]), base).href });
  return out;
}
// A data é a do cartão ("Sáb, 14/02"), com o ano do endereço do jogo; o endereço às vezes traz
// 01-01-1900 ou nenhuma data (vários jogos do quadrangular de 2026), e aí vale o ano da edição.
export function fgf(html, ano = null) {
  const out = [], anoPagina = ano || Number((html.match(/<option value="(\d{4})" selected/) || [])[1]) || null;
  for (const m of html.matchAll(/<a class="match-card" href="([^"]+)">([\s\S]*?)<\/a>/g)) {
    const [href, c] = [m[1], m[2]];
    const times = [...c.matchAll(/class="match-team__name" title="([^"]*)"/g)].map(x => entidades(x[1]).trim());
    const fase = (c.match(/class="match-phase" title="([^"]*)"/) || [])[1] || '';
    const placar = (c.match(/class="match-score"[^>]*>([\s\S]*?)<\/strong>/) || [])[1] || '';
    const pens = [...placar.matchAll(/match-score__penalty">\((\d+)\)</g)].map(x => Number(x[1]));
    const g = entidades(placar.replace(/<span class="match-score__penalty">\(\d+\)<\/span>/g, '').replace(/<[^>]+>/g, '')).match(/(\d+)\s*[×xX]\s*(\d+)/);
    const dSlug = href.match(/(\d{2})-(\d{2})-(\d{4})\/?$/), dCartao = (c.match(/class="match-date">[^<]*?(\d{2})\/(\d{2})</) || []);
    const anoJogo = dSlug && Number(dSlug[3]) >= 2000 ? dSlug[3] : anoPagina;
    const data = dCartao[1] && anoJogo ? `${anoJogo}-${dCartao[2]}-${dCartao[1]}` : dSlug && Number(dSlug[3]) >= 2000 ? `${dSlug[3]}-${dSlug[2]}-${dSlug[1]}` : null;
    const hora = (c.match(/class="match-time">([^<]*)</) || [])[1] || null, local = (c.match(/class="match-stadium" title="([^"]*)"/) || [])[1] || null;
    if (times.length !== 2) continue;
    out.push({ casa: times[0], fora: times[1], data, hora,
      gc: g ? Number(g[1]) : null, gf: g ? Number(g[2]) : null, penC: pens.length === 2 ? pens[0] : null, penF: pens.length === 2 ? pens[1] : null,
      encerrado: !!g, adiado: false, fase: normalizarFase(fase), numero: null, local: local && entidades(local), id: href });
  }
  return out;
}

// ---------------------------------------------------------------- Wikipédia (wikitexto)
// Dois formatos nas páginas de 2026: o módulo {{#invoke:sports results}} (matriz da 1ª fase,
// sem data: |name_XXX={{Futebol Nome}} e |match_XXX_YYY= a-b) e a predefinição {{Footballbox}}
// (um jogo, com data, sob o título da seção, que dá a fase). O nome é o da predefinição
// {{Futebol Nome}} (ou o texto do link), sem tradução.
const nomeWiki = v => {
  const t = String(v || '').match(/\{\{\s*Futebol ([^|}]+)/i); if (t) return t[1].trim();
  const l = String(v || '').match(/\[\[(?:[^|\]]*\|)?([^\]]+)\]\]/); return l ? l[1].trim() : String(v || '').replace(/<[^>]+>/g, '').trim();
};
const placarWiki = v => {
  const s = String(v || '').replace(/\[\[[^|\]]*\|([^\]]+)\]\]/g, '$1').replace(/<ref[\s\S]*?(<\/ref>|\/>)/g, '').replace(/\{\{[^}]*\}\}/g, ' ');
  const m = s.match(/(\d+)\s*[-–—−]\s*(\d+)/); if (!m) return null;
  const p = s.match(/\((\d+)\s*[-–−]\s*(\d+)\s*(?:p|pen)/i);
  return { gc: Number(m[1]), gf: Number(m[2]), penC: p ? Number(p[1]) : null, penF: p ? Number(p[2]) : null };
};
function blocos(w, inicio) { // conteúdo de cada {{...}} que começa com `inicio`, com chaves aninhadas
  const out = []; let i = 0;
  while ((i = w.indexOf(inicio, i)) >= 0) {
    let n = 0, j = i;
    for (; j < w.length; j++) { if (w.startsWith('{{', j)) { n++; j++; } else if (w.startsWith('}}', j)) { n--; j++; if (!n) break; } }
    out.push({ ini: i, txt: w.slice(i, j + 1) }); i = j + 1;
  }
  return out;
}
const campos = txt => { const o = {}; for (const m of txt.matchAll(/\n\s*\|\s*([a-z_0-9A-Z]+)\s*=([^\n]*)/g)) o[m[1].trim()] = m[2].trim(); return o; };

// naTabela: lê também a matriz que vem dentro da tabela de classificação ("Sports table", como no
// Baiano e no Catarinense). Fica desligado na ingestão: a tabela de um quadrangular repetiria pares da
// 1ª fase, sem data para separar.
export function wikipedia(wikitexto, ano, { naTabela = false } = {}) {
  const w = typeof wikitexto === 'string' && /^\s*\{\s*"/.test(wikitexto) ? JSON.parse(wikitexto).parse.wikitext['*'] : String(wikitexto);
  const out = [], naMatriz = new Set();
  for (const b of [...blocos(w, '{{#invoke:sports results'), ...(naTabela ? blocos(w, '{{#invoke:Sports table') : [])]) {
    const f = campos(b.txt), nome = {};
    for (const [k, v] of Object.entries(f)) if (k.startsWith('name_')) nome[k.slice(5)] = nomeWiki(v);
    for (const [k, v] of Object.entries(f)) {
      const m = k.match(/^match_([A-Za-z0-9]+)_([A-Za-z0-9]+)$/); if (!m) continue;
      // célula vazia é par que não joga nesta fase (ou jogo ainda sem placar): não entra
      const p = placarWiki(v); if (!nome[m[1]] || !nome[m[2]] || !p) continue;
      const par = `${nome[m[1]]}|${nome[m[2]]}`; if (naTabela && naMatriz.has(par)) continue; naMatriz.add(par);
      out.push({ casa: nome[m[1]], fora: nome[m[2]], data: null, hora: null, gc: p ? p.gc : null, gf: p ? p.gf : null, penC: null, penF: null,
        encerrado: !!p, adiado: false, fase: 'liga', numero: null, local: null });
    }
  }
  const secoes = [...w.matchAll(/^(=+)\s*([^=\n]+?)\s*\1\s*$/gm)].map(m => ({ ini: m.index, nivel: m[1].length, titulo: m[2] }));
  for (const b of blocos(w, '{{Footballbox')) {
    const f = campos(b.txt), p = placarWiki(f.placar);
    // a fase vem do título de seção mais próximo que diga fase (subindo do jogo para cima)
    const acima = secoes.filter(s => s.ini < b.ini).reverse();
    const trilha = acima.reduce((acc, s) => (acc.length && s.nivel >= acc[acc.length - 1].nivel ? acc : [...acc, s]), []).map(s => s.titulo).reverse().join(' ');
    const d = semAcento(f.data || '').match(/(\d{1,2}) de ([a-z]+)(?: de (\d{4}))?/i);
    out.push({ casa: nomeWiki(f.time1), fora: nomeWiki(f.time2), data: d ? `${d[3] || ano}-${dois(MESES[d[2].toLowerCase()])}-${dois(d[1])}` : null,
      hora: (f.hora || '').replace(/<ref[\s\S]*/, '').trim() || null, gc: p ? p.gc : null, gf: p ? p.gf : null, penC: p ? p.penC : null, penF: p ? p.penF : null,
      encerrado: !!p, adiado: false, fase: normalizarFase(trilha), numero: null, local: nomeWiki(f.estadio) || null });
  }
  return out;
}

// ================================================================ os seis estaduais de 15/12/2026
// Paranaense, Catarinense, Pernambucano, Baiano, Cearense e Goiano. A ESPN não tem nenhum deles:
// a segunda fonte é a página da competição no ge. Cada leitor de federação aceita um mapa de fases
// (`fases`: [[expressão, fase], ...], lido antes de normalizarFase), porque "2ª Fase" quer dizer
// quartas em Goiás e o mata-mata do 3º ao 6º em Pernambuco.
const faseCom = mapa => rotulo => { const s = semAcento(rotulo).toLowerCase().trim(); for (const [re, f] of mapa || []) if (re.test(s)) return f; return normalizarFase(rotulo); };
const limpo = s => entidades(String(s || '').replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
// "02/01" sem ano (PE e GO): o ano é o da edição, a não ser que o dia da semana diga o ano anterior
// (o Pernambucano de 2027 começou em outubro de 2026).
const SEMANA = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sab'];
export function anoPeloDia(semana, dia, mes, ano) {
  const alvo = SEMANA.indexOf(semAcento(semana).toLowerCase().slice(0, 3));
  return [ano, ano - 1].find(a => new Date(Date.UTC(a, mes - 1, dia)).getUTCDay() === alvo) ?? ano;
}

// ---------------------------------------------------------------- ge (ge.globo.com/<uf>/futebol/<competição>/)
// A página embute em JSON dois blocos: "getMatchListData", os jogos da rodada corrente de cada fase
// de pontos corridos, e "getStandingData", a classificação e a chave do mata-mata (todos os jogos da
// chave, com pênaltis). Dos pontos corridos só há a rodada corrente: quando o ge vira a rodada, a
// anterior some da página; por isso a ingestão guarda o que já viu (`vistos` em data/2027/ingestao.json).
function jsonEmbutido(h, nome) {
  const i = h.search(new RegExp(`"${nome}":\\{"status"`)); if (i < 0) return null;
  const ini = h.indexOf('{', i); let n = 0, texto = false;
  for (let j = ini; j < h.length; j++) {
    const c = h[j];
    if (texto) { if (c === '\\') j++; else if (c === '"') texto = false; }
    else if (c === '"') texto = true; else if (c === '{') n++;
    else if (c === '}' && !--n) return JSON.parse(h.slice(ini, j + 1)).body || {};
  }
  return null;
}
export function ge(html, { fases } = {}) {
  const h = String(html), lista = jsonEmbutido(h, 'getMatchListData'), quadro = jsonEmbutido(h, 'getStandingData');
  if (!lista && !quadro) throw new Error('ge: a página não traz a lista de jogos');
  const out = new Map(), rot = faseCom(fases);
  const entra = (g, fase) => {
    if (!g || !g.firstContestant || !g.secondContestant || !g.firstContestant.popularName || !g.secondContestant.popularName || out.has(g.id)) return;
    const p = g.scoreboard || {}, gc = num(p.home), gf = num(p.away), pen = p.penalty || {}, encerrado = g.moment === 'PAST' && gc !== null && gf !== null;
    out.set(g.id, { casa: g.firstContestant.popularName.trim(), fora: g.secondContestant.popularName.trim(), data: g.startDate || null, hora: g.startHour ? g.startHour.slice(0, 5) : null,
      gc: encerrado ? gc : null, gf: encerrado ? gf : null, penC: encerrado ? num(pen.home) : null, penF: encerrado ? num(pen.away) : null,
      encerrado, adiado: false, fase: rot(fase), rodada: num(g.round), numero: null, local: (g.location && g.location.popularName) || null, id: g.id });
  };
  const eventos = item => item.events || [item];
  for (const f of (lista && lista.matches) || []) for (const item of f.items || []) for (const e of eventos(item)) entra(e.match, (e.match && e.match.phase && e.match.phase.name) || f.phaseSlug);
  for (const f of (quadro && quadro.standings && quadro.standings.multisportStandings) || []) for (const s of f.standing || []) for (const b of s.brackets || []) for (const e of b.events || []) for (const x of eventos(e)) entra(x.match, f.phase && f.phase.name);
  return [...out.values()];
}

// ---------------------------------------------------------------- FPF-PR (federacaopr.com.br/campeonato/profissional/<ano>/<id>/)
// Todos os jogos numa página, com a data e a hora no atributo data-datetime. Os pênaltis não aparecem.
export function fpfPr(html, { fases } = {}) {
  const out = [], rot = faseCom(fases);
  let rodada = null;
  for (const m of String(html).matchAll(/<div\s+class="zabmcbf-carousel-slide[^"]*"\s+data-rodada="(\d+)"|<div\s+class="zabmcbf-carousel-jogo"\s+data-fase-key="([^"]*)"[^>]*>([\s\S]*?)SOBRE O JOGO/g)) {
    if (m[1]) { rodada = Number(m[1]); continue; }
    const c = m[3], quando = (c.match(/data-datetime="(\d{4}-\d{2}-\d{2})(?: (\d{2}:\d{2}))?/) || []);
    const times = [...c.matchAll(/class="zabmcbf-carousel-jogo-time-nome"[^>]*>([\s\S]*?)<\/div>/g)].map(x => limpo(x[1]));
    if (times.length !== 2) continue;
    const g = limpo((c.match(/class="zabmcbf-carousel-jogo-placar"[^>]*>([\s\S]*?)<\/div>/) || [])[1]).match(/(\d+)\s*[x×]\s*(\d+)/i);
    out.push({ casa: times[0], fora: times[1], data: quando[1] || null, hora: quando[2] || null, gc: g ? Number(g[1]) : null, gf: g ? Number(g[2]) : null, penC: null, penF: null,
      encerrado: !!g, adiado: false, fase: rot(m[2].replace(/-/g, ' ')), rodada, numero: null, local: limpo((c.match(/jogo-estadio"[^>]*>([\s\S]*?)<\/span>/) || [])[1]) || null, id: (c.match(/\/jogo\/(\d+)/) || [])[1] || null });
  }
  return out;
}

// ---------------------------------------------------------------- FCF-SC (fcf.com.br/competicoes/<ano>/<id>/)
// Cada fase é um painel com data-fase-nome="..."; cada jogo é um fcf-jogo-card com número,
// data, estádio, gols em fcf-gol e pênaltis em fcf-placar-pen ("(8×7 pen)").
export function fcfSc(html, { fases } = {}) {
  const h = String(html).replace(/onerror="[^"]*"/g, ''), out = [], rot = faseCom(fases);
  let fase = 'liga', rodada = null;
  for (const m of h.matchAll(/data-fase-nome="([^"]*)"|data-rodada-nome="([^"]*)"|<div class="fcf-jogo-card[^"]*">([\s\S]*?)class="fcf-jogo-acoes"/g)) {
    if (m[1] !== undefined) { fase = rot(entidades(m[1])); rodada = null; continue; }
    if (m[2] !== undefined) { rodada = num((m[2].match(/\d+/) || [])[0]); continue; }
    const c = m[3], d = (c.match(/fcf-jogo-data">[^<]*?(\d{2})\/(\d{2})\/(\d{4})(?:[^<\d]*(\d{2}:\d{2}))?/) || []);
    const times = [...c.matchAll(/class="fcf-time-nome">([^<]*)</g)].map(x => limpo(x[1])), gols = [...c.matchAll(/class="fcf-gol">\s*(\d+)/g)].map(x => Number(x[1]));
    const p = (c.match(/fcf-placar-pen">\s*\((\d+)\s*[×x]\s*(\d+)/) || []);
    if (times.length !== 2) continue;
    out.push({ casa: times[0], fora: times[1], data: d[3] ? `${d[3]}-${d[2]}-${d[1]}` : null, hora: d[4] || null, gc: gols.length === 2 ? gols[0] : null, gf: gols.length === 2 ? gols[1] : null,
      penC: p[1] ? Number(p[1]) : null, penF: p[2] ? Number(p[2]) : null, encerrado: gols.length === 2, adiado: false, fase, rodada, numero: num((c.match(/Jogo (\d+)</) || [])[1]), local: limpo((c.match(/fcf-jogo-estadio">([^<]*)</) || [])[1]) || null });
  }
  return out;
}

// ---------------------------------------------------------------- FPF-PE e FGF-GO (mesmo sistema, uma resposta por fase)
// respostas: [{ nome: rótulo da aba, html }]. O clube vem só pelo escudo. Em Pernambuco o endereço
// do escudo traz o id da CBF (clubes/20010/escudo.jpg) e o nome sai como "cbf:20010"; em Goiás o
// mandante traz o nome no alt, e o mesmo arquivo de escudo dá o nome do visitante.
export function porFases(respostas, ano, { fases } = {}) {
  const rot = faseCom(fases), nome = {}, out = [];
  for (const r of respostas) for (const m of r.html.matchAll(/<img src="[^"]*escudo_clubes\/([^"]+)"[^>]*?alt="([^"]+)"/g)) nome[m[1]] = limpo(m[2]);
  const clube = src => { const c = src.match(/clubes\/(\d+)\/escudo/); if (c) return `cbf:${c[1]}`; const a = src.match(/escudo_clubes\/([^"]+)$/); return (a && nome[a[1]]) || null; };
  for (const r of respostas) {
    let rodada = null;
    for (const m of r.html.matchAll(/title-rodada">\s*([^<]*)<|<div class="[^"]*\bpr-jogos\b[^"]*">([\s\S]*?)(?=<div class="[^"]*\bpr-jogos\b|title-rodada"|$)/g)) {
      if (m[1] !== undefined) { rodada = num((m[1].match(/\d+/) || [])[0]); continue; }
      const c = m[2], q = limpo((c.match(/cronolog-sm[^"]*">([\s\S]*?)<\/span>/) || [])[1]), d = q.match(/^(\S+?),?\s*(\d{2})\/(\d{2})(?:\s*-\s*(\d{2})h(\d{2}))?(?:\s*-\s*(.*))?$/);
      const lados = [...c.matchAll(/<img src="([^"]+)"/g)].map(x => clube(x[1])).slice(0, 2); if (lados.length !== 2) continue;
      const gols = ['text-end', 'text-start'].map(k => num(limpo((c.match(new RegExp(`<span class="${k}">([\\s\\S]*?)<\\/span>`)) || [])[1]))), p = limpo(c).match(/\((\d+)\s*X\s*(\d+)\)/i), enc = gols[0] !== null && gols[1] !== null;
      out.push({ casa: lados[0] || '(escudo sem nome)', fora: lados[1] || '(escudo sem nome)', data: d ? `${anoPeloDia(d[1], Number(d[2]), Number(d[3]), ano)}-${d[3]}-${d[2]}` : null, hora: d && d[4] ? `${d[4]}:${d[5]}` : null,
        gc: enc ? gols[0] : null, gf: enc ? gols[1] : null, penC: enc && p ? Number(p[1]) : null, penF: enc && p ? Number(p[2]) : null, encerrado: enc, adiado: false, fase: rot(r.nome), rodada, numero: null, local: (d && d[6]) || null, id: (c.match(/jogo=(\d+)/) || [])[1] || null });
    }
  }
  return out;
}

// ---------------------------------------------------------------- FBF-BA (fbf.org.br/competicoes/1/<ano>[/<fase>])
// Uma página por fase (o endereço sem a fase só mostra a rodada corrente; com a fase, todas). O cartão
// traz a sigla de cada clube; a tabela de classificação da mesma página dá o nome pelo arquivo do
// escudo. Os pênaltis não aparecem (semifinal Vitória 1 × 1 Jacuipense de 2026).
export const fbfFases = html => [...new Map([...String(html).matchAll(/href="(https:\/\/www\.fbf\.org\.br\/competicoes\/1\/\d{4}\/\d+)"[^>]*>([\s\S]*?)<\/a>/g)].map(m => [m[1], limpo(m[2])])).entries()].map(([url, nome]) => ({ url, nome }));
export function fbf(html, rotulo, { fases } = {}) {
  const h = String(html), nome = {}, out = [], arq = u => u.split('/').pop();
  for (const m of h.matchAll(/<img src="(\/images\/clubes\/[^"]+)"[^>]*>\s*<span class="team-meta__place">([^<]*)</g)) nome[arq(m[1])] = limpo(m[2]);
  let rodada = null;
  const partes = h.split('class="data-hora-card-jogo"'), ultimaRodada = t => { const r = [...t.matchAll(/Rodada (\d+)</g)].pop(); if (r) rodada = num(r[1]); };
  for (let k = 1; k < partes.length; k++) {
    const c = partes[k]; ultimaRodada(partes[k - 1]);
    const q = limpo((c.match(/<span[^>]*>([\s\S]*?)<\/span>/) || [])[1]), d = q.match(/(\d{2})\/(\d{2})\/(\d{4})(?:\s+(\d{2}:\d{2}))?/);
    const lados = [...c.matchAll(/time-confronto"[^>]*>([^<]*)<\/span>|<img class="img-fluid" src="(\/images\/clubes\/[^"]+)"/g)];
    const escudos = lados.filter(x => x[2]).map(x => nome[arq(x[2])]), siglas = lados.filter(x => x[1]).map(x => x[1].trim()); if (escudos.length < 2) continue;
    const meio = c.slice(c.indexOf('hora-confronto-card')).replace(/<svg[\s\S]*?<\/svg>/g, ' '), gols = [...meio.slice(0, meio.indexOf('time-confronto') > 0 ? meio.indexOf('time-confronto') : undefined).matchAll(/<span[^>]*>\s*(\d+)\s*<\/span>/g)].map(x => Number(x[1]));
    out.push({ casa: escudos[0] || siglas[0], fora: escudos[1] || siglas[1], data: d ? `${d[3]}-${d[2]}-${d[1]}` : null, hora: d ? d[4] || null : null, gc: gols.length === 2 ? gols[0] : null, gf: gols.length === 2 ? gols[1] : null,
      penC: null, penF: null, encerrado: gols.length === 2, adiado: false, fase: faseCom(fases)(rotulo), rodada, numero: null, local: limpo(q.replace(/(\d{2}\/\d{2}\/\d{4}|DATA A DEFINIR).*/, '').replace(/^A definir$/i, '')) || null, id: (c.match(/jogo\/detalhes\/(\d+)/) || [])[1] || null });
  }
  return out;
}

// ---------------------------------------------------------------- FCF-CE (futebolcearense.com.br/2023/api/v2)
// O JSON que a página da federação lê: uma lista de rodadas por fase, com placar e pênaltis.
// porFase: [{ nome: rótulo da fase, rodadas: resposta de games-byRound }]
export function fcfCe(porFase, { fases } = {}) {
  const out = [], rot = faseCom(fases);
  for (const f of porFase) for (const r of Array.isArray(f.rodadas) ? f.rodadas : []) for (const g of r.games || []) {
    const gc = num(g.homeScore), gf = num(g.awayScore), enc = gc !== null && gf !== null, [data, hora] = String(g.dateTime || '').split(' ');
    out.push({ casa: String(g.homeTeam.club).trim(), fora: String(g.awayTeam.club).trim(), data: /^\d{4}-/.test(data) ? data : null, hora: hora && hora !== '00:00:00' ? hora.slice(0, 5) : null, gc, gf,
      penC: enc ? num(g.penaltyShootoutHomeScore) : null, penF: enc ? num(g.penaltyShootoutAwayScore) : null, encerrado: enc, adiado: false, fase: rot(f.nome), rodada: num(((r.round && r.round.round) || '').match(/\d+/)?.[0]), numero: null, local: (g.stadium && g.stadium.stadium) || null, id: g.id });
  }
  return out;
}
