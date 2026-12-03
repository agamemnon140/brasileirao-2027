// Coletor de jogos na API do site da CBF, a mesma que a Action do brasileiro-2026 lê.
//
//   NODE_EXTRA_CA_CERTS=scripts/sonda/cbf-ca.pem node scripts/coleta/cbf.mjs --comp CB --anos 2022-2026
//   ... --comp A,B,C,D --anos 2026
//
// Para cada competição e ano: descobre o id da edição em /api/cbf/campeonatos/anos, percorre
// as rodadas até duas vazias seguidas e grava data/cbf/<comp>/<ano>.json com um registro
// compacto por jogo. A API devolve os jogos de TODAS as fases que têm uma rodada n; na Copa
// do Brasil cada confronto é um "grupo" e a rodada 1 é a ida (ou o jogo único) e a 2, a volta.
//
// O que fica de cada jogo: todo campo simples do jogo e dos objetos pequenos dentro dele
// (mandante, visitante, local...). Listas (escalações, lances, arbitragem) ficam de fora:
// só as escalações somam mais de 1 MB por rodada. "panaltis" é a grafia da própria API.
//
// Não usa modelo de linguagem nem PDF. Lê, compacta, confere e grava.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const API = 'https://www.cbf.com.br/api/cbf';
const CABECALHOS = {
  'User-Agent': 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/141.0.0.0 Safari/537.36',
  'Accept': 'application/json, */*;q=0.8',
  'Accept-Language': 'pt-BR,pt;q=0.9',
};
const arg = (nome, padrao) => { const i = process.argv.indexOf('--' + nome); return i > 0 && process.argv[i + 1] ? process.argv[i + 1] : padrao; };
const dormir = ms => new Promise(r => setTimeout(r, ms));

// Como cada sigla aparece em /campeonatos/anos: [nome do campeonato, nome da categoria].
export const COMPETICOES = {
  A: [/^campeonato brasileiro$/i, /^s[ée]rie a$/i],
  B: [/^campeonato brasileiro$/i, /^s[ée]rie b$/i],
  C: [/^campeonato brasileiro$/i, /^s[ée]rie c$/i],
  D: [/^campeonato brasileiro$/i, /^s[ée]rie d$/i],
  CB: [/^copa do brasil$/i, /^profissional$/i],
};

async function ler(url, tentativas = 4) {
  let erro;
  for (let t = 1; t <= tentativas; t++) {
    try {
      const r = await fetch(url, { headers: CABECALHOS, signal: AbortSignal.timeout(60000) });
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return await r.json();
    } catch (e) { erro = e; await dormir(1200 * t); }
  }
  throw new Error(`falha ao ler ${url}: ${erro.message}`);
}

// {sigla: {ano: idEdicao}} a partir da lista oficial.
export function edicoes(anosJson) {
  const out = {};
  for (const [sigla, [reCamp, reCat]] of Object.entries(COMPETICOES)) {
    out[sigla] = {};
    for (const c of anosJson.campeonatos || []) {
      if (!reCamp.test(String(c.nome || '').trim())) continue;
      for (const cat of c.categorias || []) {
        if (!reCat.test(String(cat.nome || '').trim()) || !cat.anos || !cat.id_campeonato) continue;
        const anos = String(cat.anos).split(',').map(s => s.trim()), ids = String(cat.id_campeonato).split(',').map(s => s.trim());
        if (anos.length !== ids.length) throw new Error(`${sigla}: ${anos.length} anos para ${ids.length} ids`);
        anos.forEach((a, i) => { out[sigla][a] = ids[i]; });
      }
    }
  }
  return out;
}

const simples = v => v === null || ['string', 'number', 'boolean'].includes(typeof v);
// Campos simples do objeto e, um nível abaixo, dos objetos pequenos. Listas ficam de fora.
export function compactar(jogo) {
  const out = {};
  for (const [k, v] of Object.entries(jogo)) {
    if (simples(v)) out[k] = v;
    else if (v && typeof v === 'object' && !Array.isArray(v)) {
      const sub = {};
      for (const [k2, v2] of Object.entries(v)) if (simples(v2) && !/^url_|foto/.test(k2)) sub[k2] = v2;
      if (Object.keys(sub).length) out[k] = sub;
    }
  }
  return out;
}

async function coletar(sigla, ano, id) {
  const jogos = [], vistos = new Set(), rodadas = [];
  let vazias = 0;
  for (let r = 1; r <= 46 && vazias < 2; r++) {
    const j = await ler(`${API}/jogos/campeonato/${id}/rodada/${r}/fase`);
    const grupos = j && Array.isArray(j.jogos) ? j.jogos : [];
    let k = 0;
    for (const g of grupos) for (const x of g.jogo || []) {
      const c = compactar(x); c.grupo = String(g.grupo ?? c.grupo ?? '').replace(/\s+/g, ' ').trim(); c.rodada_pedida = r;
      const chave = c.id_jogo || `${c.grupo}|${r}|${c.mandante?.id}|${c.visitante?.id}`;
      if (vistos.has(chave)) continue;
      vistos.add(chave); jogos.push(c); k++;
    }
    if (k === 0) vazias++; else { vazias = 0; rodadas.push(r); }
    await dormir(150);
  }
  return { jogos, rodadas };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const siglas = arg('comp', 'CB').split(',').map(s => s.trim()).filter(Boolean);
  const [a0, a1] = arg('anos', '2022-2026').split('-').map(Number);
  const SAIDA = path.resolve(RAIZ, arg('saida', 'data/cbf'));
  const ed = edicoes(await ler(`${API}/campeonatos/anos`));
  let falhas = 0;
  for (const sigla of siglas) {
    if (!COMPETICOES[sigla]) { console.error(`::error::competição desconhecida: ${sigla}`); process.exit(2); }
    for (let ano = a0; ano <= (a1 || a0); ano++) {
      const id = ed[sigla][String(ano)];
      if (!id) { console.error(`::warning::${sigla} ${ano}: edição não listada pela API`); falhas++; continue; }
      let t;
      try { t = await coletar(sigla, ano, id); } catch (e) { console.error(`::error::${sigla} ${ano}: ${e.message}`); falhas++; continue; }
      const comPlacar = t.jogos.filter(g => g.mandante && g.mandante.gols !== null && g.mandante.gols !== '' && g.mandante.gols !== undefined).length;
      const grupos = new Set(t.jogos.map(g => g.grupo));
      const clubes = new Set(t.jogos.flatMap(g => [g.mandante?.id, g.visitante?.id]));
      console.log(`${sigla} ${ano} (edição ${id}): ${t.jogos.length} jogos (${comPlacar} com placar), ${grupos.size} grupos, ${clubes.size} clubes, rodadas ${t.rodadas[0]}..${t.rodadas[t.rodadas.length - 1]}`);
      if (t.jogos[0]) console.log(`   campos: ${Object.entries(t.jogos[0]).map(([k, v]) => (v && typeof v === 'object' ? `${k}{${Object.keys(v).join(',')}}` : k)).join(', ')}`);
      if (t.jogos[0]) console.log(`   exemplo: ${JSON.stringify(t.jogos[0]).slice(0, 600)}`);
      if (!t.jogos.length) { falhas++; continue; }
      const destino = path.join(SAIDA, sigla, `${ano}.json`);
      fs.mkdirSync(path.dirname(destino), { recursive: true });
      fs.writeFileSync(destino, JSON.stringify({ fonte: `${API}/jogos/campeonato/${id}/rodada/<n>/fase`, comp: sigla, ano, id_campeonato: id, lidoEm: new Date().toISOString(), rodadas: t.rodadas, jogos: t.jogos }, null, 1) + '\n');
    }
  }
  if (falhas) { console.error(`::error::${falhas} coleta(s) não fecharam`); process.exit(1); }
}
