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
  const etapa = /quartas|quarter/.test(s) ? 'quartas' : /semi/.test(s) ? 'semis' : /final|finais/.test(s) ? 'final' : null;
  const paralelo = /taca[- ]rio/.test(s) ? 'taca-rio' : /inconfid/.test(s) ? 'inconfidencia' : /farroup/.test(s) ? 'farroupilha' : null;
  if (paralelo) return etapa ? `${paralelo}-${etapa}` : paralelo;
  if (/releg|rebaix|quadrangular|grupo x|perman/.test(s)) return 'rebaixamento';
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

export function wikipedia(wikitexto, ano) {
  const w = typeof wikitexto === 'string' && /^\s*\{\s*"/.test(wikitexto) ? JSON.parse(wikitexto).parse.wikitext['*'] : String(wikitexto);
  const out = [];
  for (const b of blocos(w, '{{#invoke:sports results')) {
    const f = campos(b.txt), nome = {};
    for (const [k, v] of Object.entries(f)) if (k.startsWith('name_')) nome[k.slice(5)] = nomeWiki(v);
    for (const [k, v] of Object.entries(f)) {
      const m = k.match(/^match_([A-Za-z0-9]+)_([A-Za-z0-9]+)$/); if (!m) continue;
      // célula vazia é par que não joga nesta fase (ou jogo ainda sem placar): não entra
      const p = placarWiki(v); if (!nome[m[1]] || !nome[m[2]] || !p) continue;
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
