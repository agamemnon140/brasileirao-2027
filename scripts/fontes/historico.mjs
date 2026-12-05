// Histórico de 2021 a 2026: a tabela final de cada competição em cada ano, para a seção
// "Histórico" de cada competição e o cartão "Últimas temporadas" da tela do clube.
//
//   node scripts/fontes/historico.mjs      grava data/2027/historico.json
//
// De onde vem cada coisa (tudo já está no repositório; o script não lê a rede):
//   Séries A a D   os jogos da API da CBF (data/cbf, eval/lib/dados.mjs): pontos, vitórias,
//                  gols da fase de liga (na C, a primeira fase; na D, a fase de grupos). A
//                  colocação é a geral, a mesma do ranking da CBF refeito ano a ano
//                  (data/2027/fontes/ranking_ano_a_ano.json, "de"). Sobe e cai: a série do
//                  clube no ano seguinte.
//   Copa do Brasil a fase alcançada, do mesmo arquivo do ranking ("Copa ...").
//   Libertadores   os jogos da Wikipédia em inglês (data/conmebol, eval/lib/continentais.mjs):
//   Sul-Americana  a fase mais longe de cada clube. Campeão: quem venceu a final; final
//                  empatada (pênaltis, que a fonte não traz) usa a lista CAMPEOES abaixo.
//   Paulistão      os jogos da FPF (data/fpf): a primeira fase em tabela única e a fase do
//                  mata-mata alcançada; campeão pelo agregado da final.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { carregarBrasil } from '../../eval/lib/dados.mjs';
import { carregarContinentais } from '../../eval/lib/continentais.mjs';

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const ler = rel => JSON.parse(fs.readFileSync(path.join(RAIZ, rel), 'utf8'));
const ANOS = [2021, 2022, 2023, 2024, 2025, 2026];

// Final continental decidida nos pênaltis (o placar da fonte fica empatado).
const CAMPEOES = { lib: {}, sula: { 2025: 'Lanús' } };
// Nome do clube brasileiro na Wikipédia em inglês → nome do app.
const BR_WIKI = { 'América Mineiro': 'América-MG', 'Atlético Goianiense': 'Atlético-GO', 'Atlético Mineiro': 'Atlético-MG', 'Athletico Paranaense': 'Athletico-PR', 'Vasco da Gama': 'Vasco' };

const tabela = () => ({ P: 0, J: 0, V: 0, E: 0, D: 0, GP: 0, GC: 0 });
function somar(T, c, f, gc, gf) {
  const a = (T[c] ||= tabela()), b = (T[f] ||= tabela());
  a.J++; b.J++; a.GP += gc; a.GC += gf; b.GP += gf; b.GC += gc;
  if (gc > gf) { a.V++; a.P += 3; b.D++; } else if (gc < gf) { b.V++; b.P += 3; a.D++; } else { a.E++; b.E++; a.P++; b.P++; }
}
const ordemTabela = T => (a, b) => T[b].P - T[a].P || T[b].V - T[a].V || (T[b].GP - T[b].GC) - (T[a].GP - T[a].GC) || T[b].GP - T[a].GP;

export function gerar() {
  const B = carregarBrasil(), clubes = ler('data/2027/clubes.json').clubes, rank = ler('data/2027/fontes/ranking_ano_a_ano.json').clubes;
  // id raiz da CBF → nome do app (clubes.json) ou do ranking; e a UF
  const nomeDe = {}, ufDe = {}, deDe = {};
  for (const [t, c] of Object.entries(clubes)) if (c.cbf) { nomeDe[B.raiz(String(c.cbf))] = t; ufDe[B.raiz(String(c.cbf))] = c.uf; }
  for (const r of rank) for (const id of r.cbf || []) { const k = B.raiz(String(id)); nomeDe[k] ||= r.nome; ufDe[k] ||= r.uf; deDe[k] = r.de || {}; }
  const nome = id => nomeDe[id] || B.nomes[id], uf = id => ufDe[id] || B.uf[id] || null;
  const serieEm = (id, ano) => (ano === 2027 ? (Object.entries(clubes).find(([, c]) => c.cbf && B.raiz(String(c.cbf)) === id)?.[1].serie || null) : B.serieDe[ano]?.[id] || null);
  const NIVEL = { A: 0, B: 1, C: 2, D: 3 };

  const out = { _obs: '', anos: ANOS, series: {}, copaDoBrasil: {}, libertadores: {}, sulAmericana: {}, paulistao: { A1: {}, A2: {} } };

  // --- Séries A a D
  for (const s of 'ABCD') {
    out.series[s] = {};
    for (const ano of ANOS) {
      const js = B.jogos.filter(g => g.comp === s && g.ano === ano && g.liga && g.gc !== null && g.gf !== null);
      if (!js.length) continue;
      const T = {}, grupo = {};
      for (const g of js) { somar(T, g.casa, g.fora, g.gc, g.gf); grupo[g.casa] = grupo[g.fora] = g.grupo; }
      const pos = id => { const m = /^([ABCD])(\d+)/.exec(deDe[id]?.[ano] || ''); return m && m[1] === s ? +m[2] : null; };
      const ids = Object.keys(T).sort((a, b) => (pos(a) ?? 999) - (pos(b) ?? 999) || ordemTabela(T)(a, b));
      out.series[s][ano] = ids.map((id, k) => {
        const prox = serieEm(id, ano + 1), mov = prox && NIVEL[prox] < NIVEL[s] ? 'sobe' : !prox || NIVEL[prox] > NIVEL[s] ? 'cai' : null;
        return { t: nome(id), uf: uf(id), pos: pos(id) ?? k + 1, ...T[id], ...(mov ? { mov } : {}) };
      });
      // sem colocação no ranking (não deveria acontecer): avisa
      const sem = ids.filter(id => pos(id) === null);
      if (sem.length) console.log(`::warning::Série ${s} ${ano}: ${sem.length} clubes sem colocação geral (${sem.slice(0, 5).map(nome).join(', ')})`);
    }
  }

  // --- Copa do Brasil: a fase alcançada, do ranking ano a ano
  const FASES_CB = ['titulo', 'final', 'finalista', 'semi', 'quartas', 'oitavas', 'fase5', 'fase4', 'fase3', 'fase2', 'fase1'];
  for (const ano of ANOS) {
    const L = [];
    for (const r of rank) { const m = / ?Copa (\w+)/.exec(r.de?.[ano] || ''); if (m) L.push({ t: (Object.entries(clubes).find(([, c]) => c.cbf && (r.cbf || []).map(x => B.raiz(String(x))).includes(B.raiz(String(c.cbf))))?.[0]) || r.nome, uf: r.uf, ate: m[1] }); }
    if (L.length) out.copaDoBrasil[ano] = L.sort((a, b) => FASES_CB.indexOf(a.ate) - FASES_CB.indexOf(b.ate) || a.t.localeCompare(b.t, 'pt-BR'));
  }

  // --- Libertadores e Sul-Americana
  const C = carregarContinentais(), FASES_CONT = ['titulo', 'final', 'semi', 'quartas', 'oitavas', 'playoff', 'grupos', 'fase3', 'fase2', 'fase1'];
  const faseDoJogo = g => (g.papel === 'grupos' ? 'grupos' : g.papel === 'preliminar' ? (/Third/.test(g.secao) ? 'fase3' : /Second/.test(g.secao) ? 'fase2' : 'fase1')
    : /^Final/.test(g.secao) ? 'final' : /Semi/.test(g.secao) ? 'semi' : /Quarter/.test(g.secao) ? 'quartas' : /Round of 16/.test(g.secao) ? 'oitavas' : /play-off/i.test(g.secao) ? 'playoff' : 'grupos');
  for (const [copa, chave] of [['lib', 'libertadores'], ['sula', 'sulAmericana']]) for (let ano = 2022; ano <= 2026; ano++) {
    const js = C.jogos.filter(g => g.copa === copa && g.ano === ano);
    if (!js.length) continue;
    const ate = {}, info = {};
    for (const g of js) {
      const f = faseDoJogo(g);
      for (const [k, n, p] of [[g.casa, g.casaNome, g.casaPais], [g.fora, g.foraNome, g.foraPais]]) {
        info[k] = { t: p === 'BRA' ? BR_WIKI[n] || n : n, pais: p };
        if (ate[k] === undefined || FASES_CONT.indexOf(f) < FASES_CONT.indexOf(ate[k])) ate[k] = f;
      }
      if (f === 'final' && g.gc !== g.gf) ate[g.gc > g.gf ? g.casa : g.fora] = 'titulo';
    }
    if (!Object.values(ate).includes('titulo') && CAMPEOES[copa][ano]) { const k = Object.keys(info).find(x => info[x].t === CAMPEOES[copa][ano] && ate[x] === 'final'); if (k) ate[k] = 'titulo'; }
    out[chave][ano] = Object.keys(ate).map(k => ({ ...info[k], ate: ate[k] })).sort((a, b) => FASES_CONT.indexOf(a.ate) - FASES_CONT.indexOf(b.ate) || (a.pais === 'BRA' ? -1 : 0) - (b.pais === 'BRA' ? -1 : 0) || a.t.localeCompare(b.t, 'pt-BR'));
  }

  // --- Paulistão A1 e A2
  const FASES_SP = { 'QUARTAS DE FINAL': 'quartas', SEMIFINAL: 'semi', FINAL: 'final' }, ORDEM_SP = ['titulo', 'final', 'semi', 'quartas', null];
  for (const sigla of ['A1', 'A2']) for (let ano = 2022; ano <= 2026; ano++) {
    const arq = path.join(RAIZ, 'data', 'fpf', sigla, `${ano}.json`);
    if (!fs.existsSync(arq)) continue;
    const js = JSON.parse(fs.readFileSync(arq, 'utf8')).jogos.filter(j => j.gc !== null && j.gf !== null);
    const T = {}, ate = {};
    for (const j of js) {
      if (j.fase === 'PRIMEIRA FASE') { somar(T, j.casa, j.fora, j.gc, j.gf); continue; }
      const f = FASES_SP[j.fase]; if (!f) continue;
      for (const k of [j.casa, j.fora]) if (ORDEM_SP.indexOf(f) < ORDEM_SP.indexOf(ate[k] ?? null)) ate[k] = f;
    }
    const finais = js.filter(j => j.fase === 'FINAL');
    if (finais.length) {
      const g = {}; for (const j of finais) { g[j.casa] = (g[j.casa] || 0) + j.gc; g[j.fora] = (g[j.fora] || 0) + j.gf; }
      const [a, b] = Object.keys(g); if (b && g[a] !== g[b]) ate[g[a] > g[b] ? a : b] = 'titulo';
    }
    const ids = Object.keys(T).sort(ordemTabela(T));
    out.paulistao[sigla][ano] = ids.map((t, k) => ({ t, pos: k + 1, ...T[t], ...(ate[t] ? { ate: ate[t] } : {}) }));
  }

  out._obs = 'Gerado por `node scripts/fontes/historico.mjs` a partir de data/cbf, data/conmebol, data/fpf e data/2027/fontes/ranking_ano_a_ano.json; não editar. Séries: pontos e gols da fase de liga (na C, a primeira fase; na D, a de grupos) e a colocação geral; Copa do Brasil e copas continentais: a fase alcançada; Paulistão: a primeira fase em tabela única e a fase do mata-mata.';
  return out;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const h = gerar(), txt = JSON.stringify(h) + '\n';
  fs.writeFileSync(path.join(RAIZ, 'data/2027/historico.json'), txt);
  const conta = o => Object.values(o).reduce((a, v) => a + v.length, 0);
  console.log(`historico.json: ${(txt.length / 1024).toFixed(0)} KB. Séries ${'ABCD'.split('').map(s => `${s} ${conta(h.series[s])}`).join(', ')}; Copa do Brasil ${conta(h.copaDoBrasil)}; Libertadores ${conta(h.libertadores)}; Sul-Americana ${conta(h.sulAmericana)}; Paulistão A1 ${conta(h.paulistao.A1)}, A2 ${conta(h.paulistao.A2)}.`);
}
