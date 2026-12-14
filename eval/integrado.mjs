// ESTUDO: as copas continentais dentro do mesmo motor do futebol brasileiro (decisões 9 e 10).
//
//   node eval/integrado.mjs
//
// Um replay só por ano: Séries A a D, Copa do Brasil, Libertadores e Sul-Americana em ordem
// de data. O clube brasileiro entra no jogo continental com a força que tem no motor naquele
// dia; o estrangeiro, com o degrau do seu país, e o mandante ganha a força extra da altitude
// do jogo (a forma reta, que passou na régua). Os degraus dos países são reajustados para
// essa escala (a força do brasileiro entra como parcela fixa no Poisson), sempre com os anos
// de treino. Perguntas, pela régua R1:
//   1. Jogo continental: prever o brasileiro pela força do motor é melhor do que tratá-lo
//      como "um clube do Brasil" (o P1 de eval/continentais.mjs, copas isoladas)?
//   2. Peso do jogo continental na força do clube brasileiro: 0 e 0,5 contra 1, medido nos
//      jogos do Brasil (ligas e Copa do Brasil) e nos continentais.
// Roda três vezes — partida KA (memória só na Série A, a que passou na régua), K2 (memória e
// troca em todas as séries) e K0 (todos iguais na divisão) — para a conclusão não depender de
// qual partida for adotada. Desde 14/12/2026 roda também KG, a KA com o G4 de quatro anos, e
// KGF, a KG com a força própria de cada estrangeiro pelo ranking da Conmebol: é a do motor, e
// os degraus e o κ adotados saem dela (eval/brasil_paises.mjs, eval/forca_estrangeiros.mjs).
// Desde 14/12/2026 o motor é a KIF: o G4 sai e entra o bônus de Flamengo e Palmeiras (a memória
// pelo intervalo entre os campeonatos chegou a entrar às 11h53 e saiu às 12h38, antes de ir ao ar;
// eval/consolidado.mjs), com a força própria de cada estrangeiro; os degraus e o κ saem dela.
import fs from 'node:fs';
import path from 'node:path';
import { carregarBrasil, SERIES, RAIZ, normNome } from './lib/dados.mjs';
import { carregarContinentais, SIGLAS } from './lib/continentais.mjs';
import { ajustarSementes, rhoDe, contextoDe } from './lib/sementes.mjs';
import { ajustar, errosPadrao } from './lib/poisson.mjs';
import { replay, forcaSimetrica, normalizadores } from './lib/replay.mjs';
import { regraR1, linhaR1, ANOS_ESCOLHA, ANO_CONFIRMA, brier, media } from './lib/metricas.mjs';
import { LIGA } from './copa_do_brasil.mjs';
import { prever as preverIsolado, treino } from './continentais.mjs';

const B = carregarBrasil(), D = carregarContinentais(), TODOS = [...ANOS_ESCOLHA, ANO_CONFIRMA];
// bra: candidata de 14/12 (eval/brasil_paises.mjs), força extra do clube brasileiro em cada copa
// forca: candidata de 14/12 (eval/forca_estrangeiros.mjs), κ·√(pontos + histórico) do clube
// estrangeiro nas copas da Conmebol (a medida de eval/continentais.mjs, P3)
// mm: candidatas de 14/12 (eval/mata_mata.mjs), só nos jogos de mata-mata (papel 'finais'):
//   out   força extra do clube de fora do Brasil e da Argentina no mata-mata da Libertadores
//   arg   mando extra do clube argentino em casa no mata-mata (Libertadores e Sul-Americana)
//   casa  mando extra de todo mandante no mata-mata
// As três entram como a altitude: somam ao lado do mandante e tiram do visitante.
// copa: candidatas de 14/12 (eval/por_copa.mjs), o degrau do estrangeiro diferente em cada copa:
//   arg   do clube argentino, out   do clube de fora do Brasil e da Argentina. A coluna vale +½
//   na Libertadores e −½ na Sul-Americana: o coeficiente é a Libertadores menos a Sul-Americana,
//   e o degrau do país fica no meio das duas.
const ESTR = SIGLAS.filter(s => s !== 'BRA'), CP = { mu: 0, mando: 1, pais: Object.fromEntries(ESTR.map((s, i) => [s, 2 + i])), alt: 2 + ESTR.length, bra: { lib: 3 + ESTR.length, sula: 4 + ESTR.length }, forca: 5 + ESTR.length,
  mm: { out: 6 + ESTR.length, arg: 7 + ESTR.length, casa: 8 + ESTR.length }, copa: { arg: 9 + ESTR.length, out: 10 + ESTR.length } }, NP = 11 + ESTR.length;
const fora2 = p => p !== 'BRA' && p !== 'ARG';
// a parcela do degrau por copa de um clube, como lista [coluna, valor] (sem o sinal do lado)
export function termosDaCopa(pais, copa, porCopaEstr) {
  if (!porCopaEstr || (copa !== 'lib' && copa !== 'sula')) return [];
  const h = copa === 'lib' ? 0.5 : -0.5;
  if (porCopaEstr.arg && pais === 'ARG') return [[CP.copa.arg, h]];
  if (porCopaEstr.out && pais && fora2(pais)) return [[CP.copa.out, h]];
  return [];
}
// a parcela das candidatas de mata-mata num jogo, como lista [coluna, valor] do lado do mandante
export function termosDoMataMata(g, mm) {
  if (!mm || g.papel !== 'finais') return [];
  const x = [];
  if (mm.out && g.copa === 'lib') { const v = (fora2(g.casaPais) ? 1 : 0) - (fora2(g.foraPais) ? 1 : 0); if (v) x.push([CP.mm.out, v]); }
  if (mm.arg && !g.neutro && g.casaPais === 'ARG') x.push([CP.mm.arg, 1]);
  if (mm.casa && !g.neutro) x.push([CP.mm.casa, 1]);
  return x;
}
export { CP, ESTR };

// Nome do clube brasileiro na Wikipédia → [padrão no nome da CBF, UF]
const BR = { Palmeiras: [/palmeiras/, 'SP'], 'Athletico Paranaense': [/athletico/, 'PR'], 'Atlético Mineiro': [/^atletico/, 'MG'], Flamengo: [/flamengo/, 'RJ'], Fortaleza: [/fortaleza/, 'CE'], Corinthians: [/corinthians/, 'SP'],
  'Red Bull Bragantino': [/bragantino/, 'SP'], Fluminense: [/fluminense/, 'RJ'], 'América Mineiro': [/^america/, 'MG'], 'Atlético Goianiense': [/^atletico/, 'GO'], Santos: [/^santos/, 'SP'], 'Ceará': [/^ceara/, 'CE'],
  Internacional: [/internacional/, 'RS'], 'São Paulo': [/^sao paulo/, 'SP'], 'Cuiabá': [/cuiaba/, 'MT'], Botafogo: [/^botafogo/, 'RJ'], 'Goiás': [/^goias/, 'GO'], 'Grêmio': [/^gremio$/, 'RS'], Cruzeiro: [/cruzeiro/, 'MG'],
  Bahia: [/bahia/, 'BA'], 'Vasco da Gama': [/vasco/, 'RJ'], 'Vitória': [/^vitoria/, 'BA'], Mirassol: [/mirassol/, 'SP'] };
const memoMapa = {};
export function mapaBR(ano) {
  if (memoMapa[ano]) return memoMapa[ano];
  const cand = [...new Set([ano, ano - 1].flatMap(a => Object.keys(B.serieDe[a]).filter(c => ['A', 'B'].includes(B.serieDe[a][c]))))], m = {};
  for (const [k, c] of Object.entries(D.clubes[ano])) {
    if (c.pais !== 'BRA') continue;
    const regra = BR[c.nome]; if (!regra) throw new Error(`integrado: clube brasileiro sem regra de nome: ${c.nome}`);
    const achados = cand.filter(id => B.uf[id] === regra[1] && regra[0].test(normNome(B.nomes[id])));
    if (achados.length !== 1) throw new Error(`integrado: ${c.nome} ${ano} casou com ${achados.length} clubes da CBF (${achados.map(i => B.nomes[i]).join(', ')})`);
    m[k] = achados[0];
  }
  return (memoMapa[ano] = m);
}

const memo = {};
const fitK = (anos, vK) => (memo['k' + anos.join() + JSON.stringify(vK)] ||= ajustarSementes(anos, vK));
// Degraus dos países na escala do motor: o brasileiro entra com a força de partida do ano.
// alt: com a altitude do jogo (força extra do mandante por km de subida do visitante; a forma
// reta, que passou na régua em eval/continentais.mjs).
// porCopa: com a força extra do brasileiro na Sul-Americana, medida contra a Libertadores
// (CP.bra.sula). Uma força para cada copa não se identifica: somada a todos os degraus, deixa
// todo jogo igual. Sem porCopa, as colunas ficam sem dado e o ajuste as zera.
export function fitPaises(anos, vK, alt = true, porCopa = false, forcaEstr = false, mm = null, porCopaEstr = null) {
  return (memo['p' + alt + porCopa + forcaEstr + JSON.stringify(mm) + JSON.stringify(porCopaEstr) + anos.join() + JSON.stringify(vK)] ||= (() => {
    const fk = fitK(anos, vK), linhas = [];
    for (const g of D.jogos) {
      if (!anos.includes(g.ano) || g.prorrogacao) continue;
      const mp = mapaBR(g.ano), x = [], lado = (k, p, s) => (mp[k] ? (porCopa && g.copa === 'sula' && x.push([CP.bra.sula, s]), s * rhoDe(B.situacao(mp[k], g.ano), vK, fk.b)) : (x.push([CP.pais[p], s]), forcaEstr && x.push([CP.forca, s * forcaDoClube(g.ano, k, forcaEstr)]), x.push(...termosDaCopa(p, g.copa, porCopaEstr).map(([j, u]) => [j, s * u])), 0));
      const o = lado(g.casa, g.casaPais, 1) + lado(g.fora, g.foraPais, -1);
      if (alt && g.subida) x.push([CP.alt, g.subida]);
      x.push(...termosDoMataMata(g, mm));
      linhas.push({ y: g.gc, o, x: [[CP.mu, 1], ...(g.neutro ? [] : [[CP.mando, 1]]), ...x] });
      linhas.push({ y: g.gf, o: -o, x: [[CP.mu, 1], ...x.map(([j, u]) => [j, -u])] });
    }
    const f = ajustar(linhas, NP); return { b: f.b, ep: errosPadrao(linhas, f.b) };
  })());
}

// `ajuste(jogo)`: opcional, força extra do mandante só neste jogo (no log; negativa = do visitante),
// do mesmo jeito que a altitude entra. É o que eval/elite.mjs usa para testar uma vantagem de copa.
// força do clube estrangeiro nas copas da Conmebol antes do ano (posta por eval/continentais.mjs):
// forma true, √(pontos + histórico); forma 'recente', só √pontos (de 2016 em diante)
export function forcaDoClube(ano, k, forma = true) { const v = forma === 'recente' ? D.clubes[ano][k].forcaRecente : D.clubes[ano][k].forca; if (v === undefined) throw new Error(`integrado: ${k} ${ano} sem força`); return v; }
// semAtualizar e mexer: como em eval/estadual.mjs
export function preverIntegrado(ano, vK, { wCont = 1, alt = true, ajuste = null, porCopa = false, forcaEstr = false, mm = null, porCopaEstr = null, semAtualizar = null, mexer = null } = {}) {
  const T = treino(ano), fk = fitK(T, vK), fp = fitPaises(T, vK, alt, porCopa, forcaEstr, mm, porCopaEstr), mp = mapaBR(ano);
  const copaDe = (pais, comp, br) => (br ? 0 : termosDaCopa(pais, comp, porCopaEstr).reduce((s, [j, v]) => s + fp.b[j] * v, 0));
  const doBrasil = B.jogos.filter(g => g.ano === ano);
  const cont = D.jogos.filter(g => g.ano === ano).map(g => ({ ...g, comp: g.copa, casa: mp[g.casa] ?? g.casa, fora: mp[g.fora] ?? g.fora, casaBR: !!mp[g.casa], foraBR: !!mp[g.fora], ...(g.prorrogacao ? { gc: Math.min(g.gc, g.gf), gf: Math.min(g.gc, g.gf) } : {}) }));
  const jogos = [...doBrasil.map(g => ({ ...g, ord: 0 })), ...cont.map(g => ({ ...g, ord: 1 }))].sort((a, b) => a.data.localeCompare(b.data) || a.ord - b.ord);
  const brasileiros = [...new Set(doBrasil.flatMap(g => [g.casa, g.fora]))], rho = Object.fromEntries(brasileiros.map(c => [c, rhoDe(B.situacao(c, ano), vK, fk.b)]));
  for (const [k, c] of Object.entries(D.clubes[ano])) if (!mp[k]) rho[k] = fp.b[CP.pais[c.pais]] + (forcaEstr ? fp.b[CP.forca] * forcaDoClube(ano, k, forcaEstr) : 0);
  const forca = forcaSimetrica(rho), K = Object.fromEntries(SERIES.map(s => [s, normalizadores(brasileiros.filter(c => B.divisao(c, ano) === s), forca)]));
  const cb = contextoDe(fk.b, 'CB'), muC = fp.b[CP.mu], hC = fp.b[CP.mando], gama = alt ? fp.b[CP.alt] : 0;
  const ctx0 = g => {
    const x = ajuste ? ajuste(g) : 0;
    if (g.comp === 'CB') { if (!x) return { ...cb, w: 1 }; const mc = cb.total * cb.pesoCasa * Math.exp(x), mf = cb.total * (1 - cb.pesoCasa) * Math.exp(-x); return { total: mc + mf, pesoCasa: mc / (mc + mf), w: 1 }; }
    if (LIGA[g.comp]) return { ...LIGA[g.comp], ...K[g.comp], w: 1 };
    const a = gama * (g.subida || 0) + x + (porCopa ? (g.casaBR ? fp.b[CP.bra[g.comp]] : 0) - (g.foraBR ? fp.b[CP.bra[g.comp]] : 0) : 0) + termosDoMataMata({ ...g, copa: g.comp }, mm).reduce((s, [j, v]) => s + fp.b[j] * v, 0) + copaDe(g.casaPais, g.comp, g.casaBR) - copaDe(g.foraPais, g.comp, g.foraBR), mc = Math.exp(muC + (g.neutro ? 0 : hC) + a), mf = Math.exp(muC - a), base = { total: mc + mf, pesoCasa: mc / (mc + mf) };
    return g.prorrogacao ? { ...base, w: 0 } : { ...base, wCasa: g.casaBR ? wCont : 1, wFora: g.foraBR ? wCont : 1 };
  }, ctx = mexer ? g => mexer(g, ctx0(g)) : ctx0;
  return replay(jogos, forca, semAtualizar ? g => (semAtualizar(g) ? { ...ctx(g), w: 0, wCasa: 0, wFora: 0 } : ctx(g)) : ctx);
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(RAIZ, 'eval', 'integrado.mjs')) {
  const saida = {}, ehCont = x => x.jogo.comp === 'lib' || x.jogo.comp === 'sula', ehBrasil = x => !ehCont(x), comBR = x => ehCont(x) && (x.jogo.casaBR || x.jogo.foraBR);
  const isolado = Object.fromEntries(TODOS.map(a => [a, preverIsolado(a, treino(a), { pais: true, altitude: 'lin' })]));
  console.log(`Clubes brasileiros nas copas continentais ligados ao id da CBF: ${TODOS.map(a => `${a}: ${Object.keys(mapaBR(a)).length}`).join(', ')}\n`);
  const KG = { memoria: ['A'], troca: ['subiu|A'], elite: true }, KI = { memoria: ['A'], troca: ['subiu|A'], flaPal: true };
  for (const [rot, vK, fe] of [['KIF', KI, true], ['KGF', KG, true], ['KG', KG, false], ['KA', { memoria: ['A'], troca: ['subiu|A'] }, false], ['K2', { memoria: true, troca: true }, false], ['K0', {}, false]]) {
    const rodar = w => Object.fromEntries(TODOS.map(a => [a, preverIntegrado(a, vK, { wCont: w, forcaEstr: fe })]));
    const R1 = rodar(1), s = (saida[rot] = { comparacoes: {} });
    const cmp = (nome, cand, base, f) => { const r = regraR1(cand, base, f); s.comparacoes[nome] = r; console.log(linhaR1(nome, r)); return r; };
    console.log(`=== Partida ${rot} ===`);
    // 1. continental: integrado × isolado (mesmos jogos, mesma ordem de data)
    const soCont = Object.fromEntries(TODOS.map(a => [a, R1[a].filter(ehCont)]));
    for (const a of TODOS) if (soCont[a].length !== isolado[a].length || soCont[a].some((x, i) => x.jogo.data !== isolado[a][i].jogo.data || x.jogo.casaNome !== isolado[a][i].jogo.casaNome)) throw new Error('integrado: jogos continentais fora de par em ' + a);
    const paraPar = Object.fromEntries(TODOS.map(a => [a, isolado[a].map((x, i) => ({ ...x, jogo: soCont[a][i].jogo }))]));
    cmp('continental, motor único × copas isoladas [todos os jogos continentais]', soCont, paraPar);
    cmp('continental, motor único × copas isoladas [jogos com brasileiro]', soCont, paraPar, comBR);
    // a altitude do jogo dentro do motor único
    const semAlt = Object.fromEntries(TODOS.map(a => [a, preverIntegrado(a, vK, { alt: false, forcaEstr: fe })]));
    cmp('motor único, com altitude do jogo × sem [jogos continentais]', R1, semAlt, ehCont);
    cmp('motor único, com altitude do jogo × sem [brasileiro subindo]', R1, semAlt, x => ehCont(x) && x.jogo.subida > 0 && x.jogo.foraBR);
    // 2. peso do jogo continental na força do brasileiro
    for (const w of [0, 0.5]) { const r = rodar(w); cmp(`peso continental ${w} × 1 [jogos do Brasil]`, r, R1, ehBrasil); cmp(`peso continental ${w} × 1 [jogos continentais com brasileiro]`, r, R1, comBR);
      cmp(`peso continental ${w} × 1 [Série A]`, r, R1, x => x.jogo.comp === 'A'); }
    for (const [r2, anos] of [['2022-2025', ANOS_ESCOLHA], ['2022-2026', TODOS]]) { const f = fitPaises(anos, vK, true, false, fe), ee = Math.exp(f.b[CP.mando]);
      s['paises ' + r2] = { total: +(Math.exp(f.b[CP.mu]) * (1 + ee)).toFixed(3), pesoCasa: +(ee / (1 + ee)).toFixed(3), rho: Object.fromEntries(ESTR.map(p => [p, { v: +f.b[CP.pais[p]].toFixed(3), ep: +f.ep[CP.pais[p]].toFixed(3) }])) };
      s['paises ' + r2].altitude = { gamaPorKm: +f.b[CP.alt].toFixed(4), ep: +f.ep[CP.alt].toFixed(4) };
      if (fe) s['paises ' + r2].forcaConmebol = { v: +f.b[CP.forca].toFixed(3), ep: +f.ep[CP.forca].toFixed(3) };
      console.log(`  países ${r2} (ρ na escala do motor, média da Série A = 0): ` + ESTR.map(p => `${p} ${f.b[CP.pais[p]].toFixed(2)}±${f.ep[CP.pais[p]].toFixed(2)}`).join('  ') + `  | total ${s['paises ' + r2].total}, pesoCasa ${s['paises ' + r2].pesoCasa} | altitude ${f.b[CP.alt].toFixed(3)}±${f.ep[CP.alt].toFixed(3)} por km de subida`); }
    console.log('');
  }
  fs.writeFileSync(path.join(RAIZ, 'eval', 'out', 'integrado.json'), JSON.stringify(saida, null, 1) + '\n');
}
