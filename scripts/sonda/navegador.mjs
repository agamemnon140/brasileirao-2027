// Sonda de fontes oficiais, parte 2: as mesmas fontes lidas por um navegador de verdade
// (Chromium guiado pelo Playwright) dentro da Action. Só lê e imprime.
//
//   node scripts/sonda/navegador.mjs            # Chromium do Playwright
//   CANAL=chrome node scripts/sonda/navegador.mjs   # o Google Chrome instalado na máquina
//
// Perguntas que responde:
//   FPF      um navegador rodando no runner do GitHub consegue ler o JSON que recusa o
//            fetch do Node com 403?
//   Conmebol que chamadas de dados o portal oficial faz? (os endereços que aparecerem aqui
//            são os candidatos a leitura direta)

import { chromium } from 'playwright';

const amostra = (t, n = 260) => String(t).slice(0, n).replace(/\s+/g, ' ');
const CANAL = process.env.CANAL || null;

async function fpf(contexto) {
  console.log('\n===== FPF pelo navegador =====');
  const pagina = await contexto.newPage();
  try {
    const r = await pagina.goto('https://www.futebolpaulista.com.br/Competicoes/Tabela.aspx', { waitUntil: 'domcontentloaded', timeout: 60000 });
    console.log(`[FPF página] HTTP ${r ? r.status() : '?'} | título: ${await pagina.title()} | ${pagina.url()}`);
  } catch (e) {
    console.log(`[FPF página] FALHOU ${e.name}: ${amostra(e.message, 200)}`);
  }
  await pagina.waitForTimeout(3000);
  const base = 'https://www.futebolpaulista.com.br/Handlers/Competicoes/';
  const alvos = [
    ['rodadas A1 2026', `${base}ListarRodadas.ashx?IdCampeonato=73&Ano=2026&IdCategoria=39`],
    ['tabela A1 2026 r1', `${base}ListarTabela.ashx?IdCampeonato=73&Ano=2026&Rodada=1&IdClube=0&IdCategoria=39`],
    ['rodadas A1 2027', `${base}ListarRodadas.ashx?IdCampeonato=73&Ano=2027&IdCategoria=39`],
    ['tabela A1 2027 r1', `${base}ListarTabela.ashx?IdCampeonato=73&Ano=2027&Rodada=1&IdClube=0&IdCategoria=39`],
    ['rodadas A2 2027', `${base}ListarRodadas.ashx?IdCampeonato=74&Ano=2027&IdCategoria=44`],
  ];
  for (const [rotulo, url] of alvos) {
    // 1) fetch de dentro da página, como o próprio site faz
    try {
      const x = await pagina.evaluate(async u => {
        const r = await fetch(u, { headers: { 'X-Requested-With': 'XMLHttpRequest' } });
        const t = await r.text();
        return { status: r.status, tipo: r.headers.get('content-type'), tam: t.length, ini: t.slice(0, 400) };
      }, url);
      let resumo = '';
      try {
        const j = JSON.parse(x.ini.length < x.tam ? '{}' : x.ini);
        resumo = ` | chaves: ${Object.keys(j).join(',')}`;
      } catch { /* amostra cortada: segue só com o início */ }
      console.log(`[FPF ${rotulo}, fetch na página] HTTP ${x.status} | ${x.tipo} | ${x.tam} bytes${resumo}\n    ${amostra(x.ini, 300)}`);
    } catch (e) {
      console.log(`[FPF ${rotulo}, fetch na página] FALHOU ${e.name}: ${amostra(e.message, 200)}`);
    }
    // 2) a mesma leitura pela pilha de rede do navegador, sem página
    try {
      const r = await contexto.request.get(url, { headers: { 'X-Requested-With': 'XMLHttpRequest', 'Referer': 'https://www.futebolpaulista.com.br/Competicoes/Tabela.aspx' }, timeout: 30000 });
      const t = await r.text();
      console.log(`[FPF ${rotulo}, request do contexto] HTTP ${r.status()} | ${t.length} bytes | ${amostra(t, 120)}`);
    } catch (e) {
      console.log(`[FPF ${rotulo}, request do contexto] FALHOU ${e.name}: ${amostra(e.message, 200)}`);
    }
  }
  await pagina.close();
}

async function conmebol(contexto) {
  console.log('\n===== Conmebol pelo navegador =====');
  const paginas = [
    'https://gol.conmebol.com/',
    'https://gol.conmebol.com/libertadores/',
    'https://gol.conmebol.com/sudamericana/',
    'https://www.conmebol.com/pt-br/libertadores/',
  ];
  for (const url of paginas) {
    const pagina = await contexto.newPage();
    const vistos = new Map();
    pagina.on('response', async resp => {
      try {
        const req = resp.request();
        const tipo = resp.headers()['content-type'] || '';
        const ehDado = ['xhr', 'fetch'].includes(req.resourceType()) || /json/i.test(tipo);
        if (!ehDado) return;
        const chave = req.method() + ' ' + resp.url().split('?')[0];
        if (vistos.has(chave)) { vistos.get(chave).n++; return; }
        const reg = { n: 1, status: resp.status(), tipo, url: resp.url(), corpo: '' };
        vistos.set(chave, reg);
        if (/json|text/i.test(tipo)) { const t = await resp.text(); reg.tam = t.length; reg.corpo = t.slice(0, 220); }
      } catch { /* resposta sem corpo (redirecionamento, página fechada) */ }
    });
    try {
      const r = await pagina.goto(url, { waitUntil: 'domcontentloaded', timeout: 60000 });
      await pagina.waitForTimeout(9000);
      console.log(`\n[Conmebol página] HTTP ${r ? r.status() : '?'} | título: ${await pagina.title()} | ${pagina.url()}`);
      const elos = await pagina.evaluate(() => [...new Set([...document.querySelectorAll('a[href]')].map(a => a.href))]
        .filter(h => /fixture|partid|calend|result|posicion|tabla|grupo|match/i.test(h)).slice(0, 25));
      elos.forEach(h => console.log('    elo: ' + h));
      const texto = await pagina.evaluate(() => document.body ? document.body.innerText.slice(0, 300) : '');
      console.log('    texto: ' + amostra(texto, 300));
    } catch (e) {
      console.log(`\n[Conmebol página] FALHOU ${e.name}: ${amostra(e.message, 200)} | ${url}`);
    }
    const lista = [...vistos.values()].sort((a, b) => (b.tam || 0) - (a.tam || 0)).slice(0, 30);
    console.log(`    ${vistos.size} chamadas de dados distintas; as ${lista.length} maiores:`);
    for (const v of lista) console.log(`    [${v.status}] ${v.tipo.split(';')[0]} ${v.tam ?? '?'}b x${v.n} ${v.url.slice(0, 230)}\n        ${amostra(v.corpo, 220)}`);
    await pagina.close();
  }
}

const navegador = await chromium.launch({ headless: true, ...(CANAL ? { channel: CANAL } : {}) });
console.log(`navegador: ${CANAL || 'chromium do Playwright'} ${navegador.version()}`);
const contexto = await navegador.newContext({ locale: 'pt-BR', timezoneId: 'America/Sao_Paulo', viewport: { width: 1366, height: 900 } });
try {
  if (!process.env.SO || process.env.SO === 'fpf') await fpf(contexto);
  if (!process.env.SO || process.env.SO === 'conmebol') await conmebol(contexto);
} finally {
  await navegador.close();
}
console.log('\nfim da leitura pelo navegador');
