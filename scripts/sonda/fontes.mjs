// Sonda de fontes oficiais: leitura direta com o fetch do Node, do jeito que a Action do
// brasileiro-2026 lê a CBF. Só lê e imprime; não grava nada.
//
//   NODE_EXTRA_CA_CERTS=scripts/sonda/cbf-ca.pem node scripts/sonda/fontes.mjs
//   SO=conmebol node scripts/sonda/fontes.mjs        # só uma fonte: cbf, fpf ou conmebol
//   SO=federacoes node scripts/sonda/fontes.mjs      # sites das federações de RJ, MG, RS, PR e SC, mais a FPF
//   SO=terceiros node scripts/sonda/fontes.mjs       # ESPN, ge e Wikipédia
//
// A sonda só faz o que um leitor comum faz: pede a página ou o JSON e registra a resposta.
// Quando a fonte recusa (403, página de desafio), a recusa é o resultado; a sonda não
// tenta passar por proteção contra robôs.
//
// Perguntas que responde, a partir de onde for executada (o que interessa é o runner do
// GitHub):
//   CBF      a API do site já lista as edições de 2027? Ela traz Copa do Brasil e mata-mata
//            com pênaltis, a ponto de dispensar o PDF?
//   FPF      o JSON oficial responde a quem não é navegador? (em 14/11/2026: HTTP 403)
//   Conmebol o portal oficial de jogos responde, e com o quê?

const UA = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/141.0.0.0 Safari/537.36';
const DE_NAVEGADOR = {
  'User-Agent': UA,
  'Accept': 'application/json, text/html;q=0.9, */*;q=0.8',
  'Accept-Language': 'pt-BR,pt;q=0.9',
};
const DE_AJAX_FPF = {
  ...DE_NAVEGADOR,
  'X-Requested-With': 'XMLHttpRequest',
  'Referer': 'https://www.futebolpaulista.com.br/Competicoes/Tabela.aspx',
};

const amostra = (t, n = 260) => String(t).slice(0, n).replace(/\s+/g, ' ');
const comoJson = t => { try { return JSON.parse(t); } catch { return null; } };

async function ler(rotulo, url, headers = {}) {
  const t0 = Date.now();
  try {
    const r = await fetch(url, { headers, redirect: 'follow', signal: AbortSignal.timeout(30000) });
    const texto = await r.text();
    console.log(`[${rotulo}] HTTP ${r.status} | ${r.headers.get('content-type') || '?'} | ${texto.length} bytes | ${Date.now() - t0} ms | ${r.url}`);
    return { status: r.status, texto };
  } catch (e) {
    const causa = e.cause ? ` | causa: ${e.cause.code || e.cause.message}` : '';
    console.log(`[${rotulo}] FALHOU ${e.name}: ${e.message}${causa} | ${url}`);
    return { status: 0, texto: '' };
  }
}

// Percorre um JSON qualquer e devolve os objetos que têm a chave pedida.
function comChave(raiz, chave, limite = 400) {
  const achados = [], pilha = [raiz];
  while (pilha.length && achados.length < limite) {
    const x = pilha.pop();
    if (!x || typeof x !== 'object') continue;
    if (!Array.isArray(x) && chave in x) achados.push(x);
    for (const v of Object.values(x)) if (v && typeof v === 'object') pilha.push(v);
  }
  return achados;
}
const escalares = o => Object.fromEntries(Object.entries(o).filter(([, v]) => v === null || typeof v !== 'object'));

async function cbf() {
  console.log('\n===== CBF: API do site =====');
  const anos = await ler('CBF anos', 'https://www.cbf.com.br/api/cbf/campeonatos/anos', DE_NAVEGADOR);
  const j = comoJson(anos.texto);
  if (!j) { console.log('  não é JSON: ' + amostra(anos.texto)); }
  else {
    const eds = comChave(j, 'id_campeonato').map(escalares);
    console.log(`  ${eds.length} objetos com id_campeonato. Chaves do primeiro: ${eds[0] ? Object.keys(eds[0]).join(', ') : '-'}`);
    const de2027 = eds.filter(e => JSON.stringify(e).includes('2027'));
    console.log(`  com "2027" em algum campo: ${de2027.length}`);
    de2027.slice(0, 60).forEach(e => console.log('   2027 > ' + JSON.stringify(e)));
    if (!de2027.length) eds.slice(-12).forEach(e => console.log('   último > ' + JSON.stringify(e)));
    console.log(`  topo do JSON: ${amostra(anos.texto, 400)}`);
  }

  // Edições de 2026 já conhecidas: o que a API traz além da fase de liga?
  const rodadas = [
    ['Copa do Brasil 2026', '1260615', [1, 2, 5, 6, 7, 8, 9]],
    ['Série D 2026', '1260635', [1, 11, 12, 13]],
    ['Série A 2026', '1260611', [38]],
  ];
  for (const [nome, ed, rs] of rodadas) {
    for (const r of rs) {
      const x = await ler(`${nome} r${r}`, `https://www.cbf.com.br/api/cbf/jogos/campeonato/${ed}/rodada/${r}/fase`, DE_NAVEGADOR);
      const d = comoJson(x.texto);
      if (!d || !Array.isArray(d.jogos)) { console.log('    sem lista de jogos: ' + amostra(x.texto, 160)); continue; }
      const grupos = d.jogos.map(g => `${g.grupo} (${(g.jogo || []).length})`);
      console.log(`    grupos/fases: ${grupos.slice(0, 14).join(' | ')}${grupos.length > 14 ? ` … +${grupos.length - 14}` : ''}`);
      const jogos = d.jogos.flatMap(g => (g.jogo || []).map(q => ({ ...q, __grupo: g.grupo })));
      const comPen = jogos.find(q => JSON.stringify(q).match(/"p[ae]naltis":\s*"?\d/));
      const um = comPen || jogos[0];
      if (um) console.log(`    exemplo${comPen ? ' com pênaltis' : ''}: ${amostra(JSON.stringify(um), 700)}`);
    }
  }
}

async function fpf() {
  console.log('\n===== FPF: JSON oficial, leitura direta =====');
  const base = 'https://www.futebolpaulista.com.br/Handlers/Competicoes/';
  for (const ano of [2026, 2027]) {
    const u = `${base}ListarRodadas.ashx?IdCampeonato=73&Ano=${ano}&IdCategoria=39`;
    const a = await ler(`FPF rodadas ${ano}, sem cabeçalhos`, u);
    if (a.texto) console.log('    ' + amostra(a.texto, 200));
    const b = await ler(`FPF rodadas ${ano}, cabeçalhos de navegador`, u, DE_AJAX_FPF);
    if (b.texto) console.log('    ' + amostra(b.texto, 200));
  }
  const t = await ler('FPF página da tabela', 'https://www.futebolpaulista.com.br/Competicoes/Tabela.aspx', DE_NAVEGADOR);
  if (t.texto) console.log('    ' + amostra(t.texto, 200));
}

async function conmebol() {
  console.log('\n===== Conmebol: portal oficial, leitura direta =====');
  // gol.conmebol.com (portal de jogos) respondeu 202 com corpo vazio em 03/12/2026: é a
  // página de desafio do firewall. Fica só o site institucional, que responde normalmente.
  const urls = [
    'https://www.conmebol.com/pt-br/libertadores/',
    'https://www.conmebol.com/pt-br/sudamericana/',
  ];
  for (const u of urls) {
    const r = await ler('Conmebol', u, DE_NAVEGADOR);
    if (!r.texto) continue;
    const titulo = (r.texto.match(/<title[^>]*>([^<]*)/i) || [])[1];
    console.log(`    título: ${titulo ? titulo.trim() : '-'} | início: ${amostra(r.texto, 160)}`);
    const apis = [...new Set((r.texto.match(/https?:\/\/[^"'\s<>\\]+/g) || []).filter(x => /api|json|graphql|fixture|matches|partidos/i.test(x)))];
    apis.slice(0, 25).forEach(x => console.log('      endereço citado na página: ' + x.slice(0, 200)));
  }
}

// O site institucional da Conmebol tem um endpoint próprio de jogos, chamado pela página
// de cada copa. O que ele cobre: só os jogos recentes e próximos, ou a temporada inteira?
async function conmebolJogos() {
  console.log('\n===== Conmebol: endpoint de jogos do site institucional =====');
  const base = 'https://www.conmebol.com/wp-content/d31e2044-b9ad-4828-9ec8-895816eccb67/getOptaFixtures.php';
  for (const comp of ['libertadores', 'sudamericana']) {
    const r = await ler(`Conmebol jogos ${comp}`, `${base}?location=${comp}&timezone=-3`, { ...DE_NAVEGADOR, 'Referer': `https://www.conmebol.com/pt-br/${comp}/` });
    if (!r.texto) continue;
    const classes = [...new Set(r.texto.match(/class="[^"]+"/g) || [])].slice(0, 30).join(' ');
    console.log('    classes: ' + amostra(classes, 700));
    const linhas = r.texto.replace(/<script[\s\S]*?<\/script>/g, ' ').replace(/<[^>]+>/g, '\n').replace(/[ \t]+/g, ' ').split('\n').map(l => l.trim()).filter(Boolean);
    console.log(`    ${linhas.length} linhas de texto. Início:`);
    console.log('      | ' + linhas.slice(0, 90).join(' · ').slice(0, 1800));
    console.log('    Fim:');
    console.log('      | ' + linhas.slice(-40).join(' · ').slice(0, 900));
    const ids = [...new Set(r.texto.match(/match=([a-z0-9]{20,})/g) || [])];
    console.log(`    ${ids.length} jogos com identificador próprio`);
  }
}

// Sites das federações de RJ, MG, RS, PR e SC (pedido do dono em 14/12/2026: "não poderia
// pegar do site das federações?"), para o jogo a jogo de Carioca, Mineiro e Gaúcho e, depois,
// Paranaense e Catarinense. Mesma regra: uma leitura comum por endereço; recusa ou página de
// desafio é o resultado. Para cada página: se abre, se é desafio contra robôs, se os jogos
// vêm no próprio HTML (com placar) e que endereços de dados ela cita. Os endereços citados e
// os scripts do próprio site são lidos uma vez, como um navegador leria; nada além disso.
// Só roda quando pedida (SO=federacoes), junto com a FPF, para comparar no mesmo dia.
const DESAFIO = /just a moment|cf-chl|challenge-platform|attention required|captcha|incapsula|access denied|ddos-guard|verifique se você é humano|você é humano/i;
const soTexto = html => html.replace(/<script[\s\S]*?<\/script>/gi, ' ').replace(/<style[\s\S]*?<\/style>/gi, ' ')
  .replace(/<[^>]+>/g, '\n').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&#215;|&times;/g, '×')
  .replace(/[ \t\r]+/g, ' ').split('\n').map(l => l.trim()).filter(Boolean).join(' · ');
const ehDados = x => /api|ajax|\.ashx|\.json|handler|graphql|wp-json|_next\/data/i.test(x) && !/\.(css|png|jpe?g|svg|webp|gif|ico|woff2?)(\?|$)/i.test(x);

// Trechos do HTML bruto (scripts embutidos incluídos: é onde o Next.js põe os dados da página).
function noBruto(html, re, n = 2, largura = 500) {
  const g = new RegExp(re.source, re.flags.includes('g') ? re.flags : re.flags + 'g'), achados = [...html.matchAll(g)];
  console.log(`      no HTML bruto, ${re}: ${achados.length} ocorrências`);
  for (const m of achados.slice(0, n)) console.log('        | ' + html.slice(Math.max(0, m.index - 150), m.index + largura).replace(/\s+/g, ' '));
}
// Opções dos seletores (<option value>): é por elas que os sites em WordPress escolhem o campeonato.
const opcoes = html => [...html.matchAll(/<option[^>]*value="([^"]*)"[^>]*>([^<]*)<\/option>/gi)].map(m => ({ v: m[1], txt: m[2].trim() })).filter(o => o.v);

async function pagina(rotulo, url, perto = [], headers = DE_NAVEGADOR) {
  const r = await ler(rotulo, url, headers);
  if (!r.texto) return { ...r, html: '', t: '', dados: [], scripts: [] };
  const html = r.texto, t = soTexto(html);
  const titulo = (html.match(/<title[^>]*>([^<]*)/i) || [])[1];
  const desafio = (html.slice(0, 30000).match(DESAFIO) || [])[0];
  const placares = (t.match(/\b\d{1,2}\s*[x×X]\s*\d{1,2}\b/g) || []).length;
  const jogosN = (t.match(/\bJogo\s+\d+/gi) || []).length;
  const scripts = [...new Set([...html.matchAll(/<script[^>]+src="([^"]+)"/gi)].map(m => m[1]))];
  const dados = [...new Set((html.match(/(?:https?:)?\/\/[^"'\s<>\\)]+|["'](\/[^"'\s<>\\]+)["']/g) || []).map(x => x.replace(/^["']|["']$/g, '')).filter(ehDados))];
  const pdfs = [...new Set(html.match(/[^"'\s<>()]+\.pdf/gi) || [])];
  const next = (html.match(/<script id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/) || [])[1];
  console.log(`    título: ${titulo ? titulo.trim().slice(0, 120) : '-'} | desafio contra robôs: ${desafio ? `SIM? ("${desafio}")` : 'não'} | placares "n x n" no texto: ${placares} | "Jogo N": ${jogosN} | scripts: ${scripts.length} | PDFs citados: ${pdfs.length}${next ? ` | __NEXT_DATA__ ${next.length} bytes, com "placar|gols|mandante": ${/placar|gols|mandante/i.test(next)}` : ''}${/__NUXT__/.test(html) ? ' | Nuxt' : ''}`);
  dados.slice(0, 15).forEach(a => console.log('      endereço de dados citado: ' + a.slice(0, 220)));
  pdfs.slice(0, 5).forEach(a => console.log('      PDF citado: ' + a.slice(0, 220)));
  for (const p of perto) {
    const i = t.search(p);
    console.log(i >= 0 ? `      perto de ${p}: | ${t.slice(Math.max(0, i - 120), i + 700)}` : `      ${p}: não aparece no texto`);
  }
  return { ...r, html, t, dados, scripts };
}

// Lê uma vez os endereços de dados do próprio site citados pela página e, se a página monta os
// jogos por JavaScript, procura nos scripts do próprio site os caminhos de API que ela chama.
async function seguir(rot, p, base, max = 4) {
  const host = new URL(base).host, abs = x => { try { return new URL(x, base); } catch { return null; } };
  const meus = p.dados.map(abs).filter(u => u && u.host === host);
  for (const u of meus.slice(0, max)) {
    const r = await ler(`${rot} dados citados`, u.href, { ...DE_NAVEGADOR, 'X-Requested-With': 'XMLHttpRequest', 'Referer': base });
    if (r.texto) console.log('      ' + amostra(r.texto, 400));
  }
  const js = p.scripts.map(abs).filter(u => u && u.host === host).slice(0, 8), caminhos = new Set();
  for (const u of js) {
    const r = await ler(`${rot} script`, u.href, DE_NAVEGADOR);
    for (const m of r.texto.match(/["'`](\/?(?:api|ajax|handlers?|wp-json)\/[^"'`\s]{2,120})["'`]/gi) || []) caminhos.add(m.slice(1, -1));
    for (const m of r.texto.match(/["'`](https?:\/\/[^"'`\s]*(?:api|ajax|graphql)[^"'`\s]{0,120})["'`]/gi) || []) caminhos.add(m.slice(1, -1));
  }
  if (js.length) console.log(`      caminhos de API nos scripts do site (${caminhos.size}): ${[...caminhos].slice(0, 30).join(' | ') || '-'}`);
}

async function federacoes() {
  console.log('\n===== Federações: RJ, MG, RS, PR, SC =====');

  // Leitura de 14/12/2026 (1ª rodada da sonda): Ferj, FMF, FGF, FPF-PR e FCF responderam 200,
  // sem desafio; FPF, 403 "Just a moment..." até na página da tabela. A FMF e a FCF trazem os
  // jogos no próprio HTML. Ferj (Next.js) e FGF montam a página por script; FPF-PR e FCF
  // escolhem o campeonato por seletor. A 2ª rodada abaixo responde a essas quatro.

  console.log('\n--- Ferj (RJ) ---');
  const rjUrl = 'https://www.fferj.com.br/campeonatos/estadual/profissional/serie-a?genero=MASCULINO';
  const rj = await pagina('Ferj Série A', rjUrl, [/Partidas/i, /Botafogo|Flamengo|Fluminense|Vasco/]);
  noBruto(rj.html, /Bangu|Botafogo|Flamengo/);
  noBruto(rj.html, /placar|golsMandante|gols_mandante|scoreHome|homeScore/i, 2, 400);
  noBruto(rj.html, /self\.__next_f\.push/, 1, 200);
  // O navegador, ao navegar dentro do site, pede a mesma página com o cabeçalho RSC: 1 e recebe
  // os dados dela num formato próprio do Next.js.
  const rsc = await ler('Ferj Série A, dados da página (RSC)', rjUrl, { ...DE_NAVEGADOR, 'RSC': '1', 'Accept': 'text/x-component' });
  if (rsc.texto) { noBruto(rsc.texto, /Bangu|Botafogo|Flamengo/); noBruto(rsc.texto, /placar|gols|score/i, 2, 400); }
  await seguir('Ferj', rj, 'https://www.fferj.com.br/');
  // 2ª rodada: nem o HTML nem os dados RSC trazem jogos. De onde a página os busca? Todos os
  // scripts do site, à procura de endereços absolutos e de um widget de terceiros.
  noBruto(rj.html, /sportradar|widgets\.|sir\.|iframe/i, 3, 300);
  const hosts = new Map();
  for (const s of rj.scripts.map(s => new URL(s, 'https://www.fferj.com.br/')).filter(u => u.host === 'www.fferj.com.br')) {
    const r = await ler('Ferj script (todos)', s.href, DE_NAVEGADOR);
    for (const m of r.texto.match(/https?:\/\/[a-z0-9.-]+\.[a-z]{2,}(?:\/[^"'`\s]{0,80})?/gi) || []) {
      const h = new URL(m).host; if (!/w3\.org|reactjs|nextjs|github|mozilla|googleapis\.com\/css|schema\.org/.test(h)) hosts.set(h, (hosts.get(h) || new Set()).add(m.slice(0, 120)));
    }
  }
  for (const [h, us] of hosts) console.log(`      host citado nos scripts: ${h} | ${[...us].slice(0, 3).join(' | ')}`);

  console.log('\n--- FMF (MG) ---');
  await pagina('FMF Módulo I', 'https://fmf.com.br/Competicoes/ProxJogos.aspx?d=1', [/RODADA 1\b/i, /RODADA 6\b/i]);
  // Um campeonato da FMF com jogos já disputados, para ver como o placar aparece no HTML.
  const mg2 = await pagina('FMF Módulo II', 'https://fmf.com.br/Competicoes/ProxJogos.aspx?d=2', [/Jogo \d+/i]);
  noBruto(mg2.html, /Jogo\s+\d+/, 1, 900);

  console.log('\n--- FGF (RS) ---');
  const rs = await pagina('FGF Gauchão', 'https://www.fgf.com.br/competicoes?categoria=profissional&competicao=23', [/Gr[êe]mio|Internacional/]);
  noBruto(rs.html, /Gr[êe]mio|Ypiranga|Juventude/);
  noBruto(rs.html, /data-[a-z-]*(?:competi|edic|fase|jogo|match)[a-z-]*="[^"]*"/i, 6, 160);
  for (const s of rs.scripts.filter(s => /live-scores|competition|standings|site\.js/.test(s))) {
    const u = new URL(s, 'https://www.fgf.com.br/').href, r = await ler('FGF script', u, DE_NAVEGADOR);
    const chamadas = [...r.texto.matchAll(/(?:fetch|\$\.(?:get|getJSON|ajax|post)|axios\.\w+|open)\s*\(\s*([^,)]{1,160})/g)].map(m => m[1].replace(/\s+/g, ' '));
    console.log(`      chamadas de rede no script: ${chamadas.length ? chamadas.slice(0, 12).join(' | ') : '-'}`);
    if (/live-scores/.test(s)) console.log('      | ' + amostra(r.texto, 1600));
  }
  await ler('FGF tabela básica do Gauchão 2027 (PDF)', 'https://www.fgf.com.br/public/uploads/noticias/fgf-40be990de329fb8c340a98812a01463e.pdf', DE_NAVEGADOR);

  console.log('\n--- FPF-PR (PR) ---');
  const prBase = 'https://federacaopr.com.br/';
  const pr = await pagina('FPF-PR profissional', `${prBase}campeonato/profissional/`, [/\d{2}\/\d{2}[^·]*·[^·]*·[^·]*·/]);
  const prOps = opcoes(pr.html);
  prOps.forEach(o => console.log(`      opção do seletor: ${o.txt} | ${o.v}`));
  noBruto(pr.html, /Paranaense 2026/, 2, 300);
  noBruto(pr.html, /\/campeonato\/profissional\/20\d\d\/\d+\/jogo\/\d+/, 1, 600);
  for (const o of prOps.filter(o => /paranaense/i.test(o.txt)).slice(0, 2)) {
    const u = /^https?:|^\//.test(o.v) ? new URL(o.v, prBase).href : `${prBase}campeonato/profissional/2026/${o.v}/`;
    const q = await pagina(`FPF-PR ${o.txt}`, u, [/\d{2}\/\d{2}[^·]*·[^·]*·[^·]*·/]);
    console.log(`      links de jogo: ${(q.html.match(/\/jogo\/\d+/g) || []).length}`);
  }

  console.log('\n--- FCF (SC) ---');
  const scBase = 'https://fcf.com.br/';
  const sc = await pagina('FCF competições', `${scBase}competicoes/`, []);
  const scOps = opcoes(sc.html);
  scOps.slice(0, 40).forEach(o => console.log(`      opção do seletor: ${o.txt} | ${o.v}`));
  noBruto(sc.html, /Catarinense|S[ée]rie A\b/i, 3, 300);
  for (const o of scOps.filter(o => /catarinense|s[ée]rie a\b/i.test(o.txt) && !/sub|femin|s[ée]rie a2/i.test(o.txt)).slice(0, 2)) {
    const u = /^https?:|^\//.test(o.v) ? new URL(o.v, scBase).href : `${scBase}competicoes/2026/${o.v}/`;
    await pagina(`FCF ${o.txt}`, u, [/Jogo 1\b/]);
  }
}

// Fontes NÃO oficiais, para o que a fonte oficial não entrega à Action (o Paulistão, cuja
// federação recusa a leitura). Mesma regra: um pedido comum por endereço, e a recusa é o
// resultado. Só roda quando pedida (SO=terceiros).
async function terceiros() {
  console.log('\n===== Fontes de terceiros =====');
  const espn = 'https://site.api.espn.com/apis/site/v2';
  const resumoEspn = t => {
    const j = comoJson(t); if (!j) return '    não é JSON: ' + amostra(t, 160);
    const ev = j.events || [];
    const linha = e => {
      const c = (e.competitions && e.competitions[0]) || {};
      const lados = (c.competitors || []).map(x => `${x.homeAway === 'home' ? 'casa' : 'fora'} ${x.team && x.team.displayName} ${x.score}${x.shootoutScore != null ? ` (pên ${x.shootoutScore})` : ''}`).join(' | ');
      return `      ${String(e.date).slice(0, 10)} ${lados} [${e.status && e.status.type && e.status.type.name}]`;
    };
    return `    ${ev.length} jogos${j.leagues && j.leagues[0] ? ` | liga: ${j.leagues[0].name} (${j.leagues[0].slug})` : ''}\n` + [...ev.slice(0, 3), ...ev.slice(-2)].map(linha).join('\n');
  };
  const ligas = await ler('ESPN lista de ligas', `${espn}/leagues/dropdown?sport=soccer&limit=1000&lang=pt&region=br`, DE_NAVEGADOR);
  const jl = comoJson(ligas.texto);
  if (jl) {
    const todas = comChave(jl, 'slug', 2000).map(escalares);
    const alvo = todas.filter(l => /paulist|carioca|mineir|ga[uú]ch|libertadores|sudamericana|sul-americana|brasil|brazil/i.test(JSON.stringify(l)));
    console.log(`    ${todas.length} ligas; de interesse: ${alvo.length}`);
    alvo.slice(0, 40).forEach(l => console.log('      ' + amostra(JSON.stringify(l), 220)));
  } else if (ligas.texto) console.log('    ' + amostra(ligas.texto, 200));
  const janelas = [
    ['ESPN Paulistão A1 2026', 'bra.camp.paulista', '20260110-20260310'],
    ['ESPN Carioca 2026', 'bra.camp.carioca', '20260110-20260310'],
    ['ESPN Mineiro 2026', 'bra.camp.mineiro', '20260110-20260310'],
    ['ESPN Gaúcho 2026', 'bra.camp.gaucho', '20260110-20260310'],
    ['ESPN Libertadores 2026, grupos', 'conmebol.libertadores', '20260401-20260531'],
    ['ESPN Sul-Americana 2026, grupos', 'conmebol.sudamericana', '20260401-20260531'],
  ];
  for (const [rot, slug, datas] of janelas) {
    const r = await ler(rot, `${espn}/sports/soccer/${slug}/scoreboard?dates=${datas}&limit=500`, DE_NAVEGADOR);
    if (r.texto) console.log(r.status === 200 ? resumoEspn(r.texto) : '    ' + amostra(r.texto, 200));
  }
  // Em 14/12/2026 a consulta acima voltou 400 em todas as ligas (também na Libertadores): o
  // formato está errado. Variações da consulta, no Carioca e no Mineiro de 2026.
  for (const slug of ['bra.camp.carioca', 'bra.camp.mineiro']) {
    for (const q of ['dates=20260125', 'dates=20260110-20260131', 'dates=20260110-20260310', 'dates=2026', 'dates=20260125&limit=100', '']) {
      const r = await ler(`ESPN ${slug} ?${q || '(sem parâmetro)'}`, `${espn}/sports/soccer/${slug}/scoreboard${q ? '?' + q : ''}`, DE_NAVEGADOR);
      if (r.texto) console.log(r.status === 200 ? resumoEspn(r.texto) : '    ' + amostra(r.texto, 200));
    }
  }

  for (const [rot, pag] of [['ge Paulistão A1', 'https://ge.globo.com/sp/futebol/campeonato-paulista/'], ['ge Paulistão A2', 'https://ge.globo.com/sp/futebol/campeonato-paulista-serie-a2/']]) {
    const r = await ler(rot, pag, DE_NAVEGADOR);
    if (!r.texto) continue;
    const titulo = (r.texto.match(/<title[^>]*>([^<]*)/i) || [])[1];
    const apis = [...new Set(r.texto.match(/https?:\/\/api\.globoesporte\.globo\.com\/[^"'\s<>\\]+/g) || [])];
    const uuids = [...new Set(r.texto.match(/"uuid":"[0-9a-f-]{36}"/g) || [])].slice(0, 6);
    console.log(`    título: ${titulo ? titulo.trim() : '-'} | endereços da API na página: ${apis.length} | ${uuids.join(' ')}`);
    apis.slice(0, 8).forEach(a => console.log('      ' + a.slice(0, 200)));
    const temJogos = /"placar_oficial_mandante"|"lista_jogos"|"jogos":\[/.test(r.texto);
    console.log(`    a própria página traz jogos em JSON: ${temJogos}`);
  }

  const wiki = 'https://pt.wikipedia.org/w/api.php?action=parse&prop=wikitext&format=json&redirects=1&page=';
  for (const pag of ['Campeonato_Paulista_de_Futebol_de_2026', 'Campeonato_Paulista_de_Futebol_de_2026_-_Série_A2']) {
    const r = await ler('Wikipédia ' + pag, wiki + encodeURIComponent(pag), { 'User-Agent': 'brasileirao-2027-sonda/1.0 (https://github.com/agamemnon140/brasileirao-2027)' });
    const j = comoJson(r.texto);
    const w = j && j.parse && j.parse.wikitext && j.parse.wikitext['*'];
    if (!w) { console.log('    sem wikitexto: ' + amostra(r.texto, 200)); continue; }
    const placares = (w.match(/\b\d\s*[–x-]\s*\d\b/g) || []).length;
    console.log(`    ${w.length} caracteres de wikitexto | ${placares} trechos com cara de placar | seções: ${(w.match(/^==+[^=]+==+/gm) || []).slice(0, 14).join(' ')}`);
  }
}

const SO = (process.env.SO || 'tudo').toLowerCase();
if (SO === 'tudo' || SO === 'cbf') await cbf();
if (SO === 'tudo' || SO === 'fpf') await fpf();
if (SO === 'tudo' || SO === 'conmebol') { await conmebol(); await conmebolJogos(); }
if (SO === 'terceiros') await terceiros();
if (SO === 'federacoes') { await federacoes(); await fpf(); }
console.log('\nfim da leitura direta');
