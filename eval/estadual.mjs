// ESTUDO: o Paulistão dentro do mesmo motor (decisão 9).
//
//   node eval/estadual.mjs
//
// Um replay por ano com as Séries A a D, a Copa do Brasil e o Paulistão (A1 e A2) em ordem
// de data. Perguntas, pela régua R1, todas medidas em TODOS os jogos do replay (com os cortes
// para leitura ao lado):
//   1. Partida do clube paulista. No estadual jogam clubes de todas as divisões, e o paulista
//      de divisão baixa está acima da média nacional da sua divisão. Candidata S1: um degrau
//      paulista por divisão (B, C, D, sem série), ajustado nos anos de treino com os jogos do
//      próprio Paulistão. Base S0: só o degrau nacional, ajustado SEM os jogos do estadual
//      (com eles e sem o degrau paulista, o clube paulista sem série puxaria para cima o
//      nível nacional dos sem série); gols e mando do Paulistão ajustados à parte.
//      Candidata S2 (escrita depois de ver que o ajuste conjunto encolhia os degraus
//      nacionais): S1 mais um desconto do clube de Série A dentro do Paulistão, que vale só
//      nos jogos do estadual — a hipótese do elenco de pré-temporada.
//   2. Peso do jogo de estadual na força, um valor para todos: 0, 0,5, 1,5 e 2 contra 1; e, a
//      pedido do dono, a grade fina entre 0,5 e 1 (0,6 a 0,9).
//   3. Peso menor só para os clubes da Série A (os outros em 1): 0 e 0,5 contra 1.
// "Peso diferente de 1 só entra se bater o 1 com um ano de fora."
//
// Roda com duas forças de partida nacionais: KA (memória só na Série A) e K2 (memória e troca
// de divisão em todas as séries). Só há estadual de São Paulo na base.
import fs from 'node:fs';
import path from 'node:path';
import { carregarBrasil, SERIES, RAIZ } from './lib/dados.mjs';
import { carregarPaulistao } from './lib/paulistao.mjs';
import { ajustarSementes, rhoDe, contextoDe, COL } from './lib/sementes.mjs';
import { ajustar } from './lib/poisson.mjs';
import { replay, forcaSimetrica, normalizadores } from './lib/replay.mjs';
import { regraR1, linhaR1, ANOS_ESCOLHA, ANO_CONFIRMA, brier, media } from './lib/metricas.mjs';
import { LIGA } from './copa_do_brasil.mjs';

const B = carregarBrasil(), P = carregarPaulistao(), TODOS = [...ANOS_ESCOLHA, ANO_CONFIRMA], treino = ano => ANOS_ESCOLHA.filter(a => a !== ano);
const memo = {};
// Com degrau paulista: um ajuste só, jogos nacionais e do Paulistão juntos. Sem: a força vem do
// ajuste nacional, e o Paulistão só fornece os seus gols e o seu mando (Poisson com a força fixa).
export const fitDe = (anos, v) => (memo[anos.join() + JSON.stringify(v)] ||= (() => {
  if (v.sp) return ajustarSementes(anos, v, { extras: P.jogos, sit: P.situacao });
  const f = ajustarSementes(anos, v), linhas = [];
  for (const g of P.jogos) { if (!anos.includes(g.ano)) continue; const d = rhoDe(P.situacao(g.casa, g.ano), v, f.b) - rhoDe(P.situacao(g.fora, g.ano), v, f.b);
    linhas.push({ y: g.gc, o: d, x: [[0, 1], [1, 1]] }); linhas.push({ y: g.gf, o: -d, x: [[0, 1]] }); }
  const c = ajustar(linhas, 2).b, b = [...f.b]; b[COL.mu.SP] = c[0]; b[COL.mando.SP] = c[1];
  return { ...f, b };
})());

// opt: { w: peso do estadual para todos, wA: peso só dos clubes da Série A (padrão: w) }
// semAtualizar (14/12/2026, eval/volta_mata_mata.mjs): jogos que não mexem na força (a previsão
// do resto como se o placar deles não fosse conhecido)
// mexer(g, contexto) (14/12/2026, eval/volta_candidatas.mjs): troca o contexto de um jogo (gols
// esperados, mando, peso na força) antes de prever e atualizar
export function preverEstadual(ano, v, { w = 1, wA = null, intensidade = null, semAtualizar = null, mexer = null } = {}) {
  const fit = fitDe(treino(ano), v);
  const jogos = [...B.jogos.filter(g => g.ano === ano).map(g => ({ ...g, ord: 1 })), ...P.jogos.filter(g => g.ano === ano).map(g => ({ ...g, ord: 0 }))].sort((a, b) => a.data.localeCompare(b.data) || a.ord - b.ord);
  const clubes = [...new Set(jogos.flatMap(g => [g.casa, g.fora]))];
  const forca = forcaSimetrica(Object.fromEntries(clubes.map(c => [c, rhoDe(P.situacao(c, ano), v, fit.b, intensidade)])));
  const K = Object.fromEntries(SERIES.map(s => [s, normalizadores(clubes.filter(c => B.divisao(c, ano) === s), forca)]));
  const cb = contextoDe(fit.b, 'CB'), pesoDe = c => (wA !== null && B.divisao(c, ano) === 'A' ? wA : w), ehA = c => (B.divisao(c, ano) === 'A' ? 1 : 0);
  const muS = fit.b[COL.mu.SP], hS = fit.b[COL.mando.SP], dA = v.spA ? fit.b[COL.spA] : 0;
  const ctxSP = g => { const a = dA * (ehA(g.casa) - ehA(g.fora)), mc = Math.exp(muS + hS + a), mf = Math.exp(muS - a); return { total: mc + mf, pesoCasa: mc / (mc + mf), wCasa: pesoDe(g.casa), wFora: pesoDe(g.fora) }; };
  const ctx0 = g => (g.comp === 'SP' ? ctxSP(g) : g.comp === 'CB' ? { ...cb, w: 1 } : { ...LIGA[g.comp], ...K[g.comp], w: 1 }), ctx = mexer ? g => mexer(g, ctx0(g)) : ctx0;
  return replay(jogos, forca, semAtualizar ? g => (semAtualizar(g) ? { ...ctx(g), w: 0, wCasa: 0, wFora: 0 } : ctx(g)) : ctx);
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(RAIZ, 'eval', 'estadual.mjs')) {
  const saida = {};
  const ehSP = x => x.jogo.comp === 'SP', nacional = x => !ehSP(x), doPaulistao = ano => new Set(P.jogos.filter(g => g.ano === ano).flatMap(g => [g.casa, g.fora]));
  const clubesSP = Object.fromEntries(TODOS.map(a => [a, doPaulistao(a)]));
  const nacDePaulista = x => nacional(x) && (clubesSP[x.jogo.ano].has(x.jogo.casa) || clubesSP[x.jogo.ano].has(x.jogo.fora));
  const maxRod = {}; for (const g of B.jogos) if (g.liga) maxRod[g.comp + g.ano] = Math.max(maxRod[g.comp + g.ano] || 0, g.rodada);
  const q1 = x => x.jogo.liga && x.jogo.rodada <= Math.ceil(maxRod[x.jogo.comp + x.jogo.ano] / 4);
  const serieADePaulista = x => x.jogo.comp === 'A' && nacDePaulista(x);
  console.log(`Paulistão: ${P.jogos.length} jogos (${TODOS.map(a => `${a}: ${P.jogos.filter(g => g.ano === a).length}`).join(', ')}); ${P.clubes.size} clubes, ${P.sinteticos.length} sem id da CBF`);
  console.log(`Jogos nacionais com clube do Paulistão: ${ANOS_ESCOLHA.reduce((s, a) => s + B.jogos.filter(g => g.ano === a && (clubesSP[a].has(g.casa) || clubesSP[a].has(g.fora))).length, 0)} em 2022–25\n`);
  for (const [rot, vK] of [['KA', { memoria: ['A'], troca: ['subiu|A'] }], ['K2', { memoria: true, troca: true }]]) {
    const s = (saida[rot] = { comparacoes: {}, brier: {} });
    const rodar = (v, opt) => Object.fromEntries(TODOS.map(a => [a, preverEstadual(a, v, opt)]));
    const cmp = (nome, cand, base, f) => { const r = regraR1(cand, base, f); s.comparacoes[nome] = r; console.log(linhaR1(nome, r)); return r; };
    const bri = (r, f = () => true) => Object.fromEntries(TODOS.map(a => [a, +media(r[a].filter(f).map(x => brier(x, x.gc, x.gf))).toFixed(4)]));
    console.log(`=== Partida nacional ${rot} ===`);
    // 1. degrau paulista
    const S0 = rodar(vK), S1 = rodar({ ...vK, sp: true });
    s.brier = { S0: { paulistao: bri(S0, ehSP), nacional: bri(S0, nacional) }, S1: { paulistao: bri(S1, ehSP), nacional: bri(S1, nacional) } };
    console.log(`Brier no Paulistão  S0 ${JSON.stringify(s.brier.S0.paulistao)}  S1 ${JSON.stringify(s.brier.S1.paulistao)}`);
    const r1 = cmp('S1 (degrau paulista) × S0 [todos os jogos]', S1, S0);
    console.log('     ' + linhaR1('só Paulistão', (s.comparacoes['S1 [Paulistão]'] = regraR1(S1, S0, ehSP))));
    console.log('     ' + linhaR1('só jogos nacionais de clube do Paulistão', (s.comparacoes['S1 [nacional de paulista]'] = regraR1(S1, S0, nacDePaulista))));
    console.log('     ' + linhaR1('só jogos nacionais (não deveria piorar)', (s.comparacoes['S1 [nacional]'] = regraR1(S1, S0, nacional))));
    const S2 = rodar({ ...vK, sp: true, spA: true }); s.brier.S2 = { paulistao: bri(S2, ehSP), nacional: bri(S2, nacional) };
    const jogoDeA = x => ehSP(x) && (B.divisao(x.jogo.casa, x.jogo.ano) === 'A') !== (B.divisao(x.jogo.fora, x.jogo.ano) === 'A');
    const r2 = cmp('S2 (desconto do clube de Série A no Paulistão) × S1 [todos os jogos]', S2, S1);
    console.log('     ' + linhaR1('só Paulistão', (s.comparacoes['S2 [Paulistão]'] = regraR1(S2, S1, ehSP))));
    console.log('     ' + linhaR1('só Paulistão, clube da Série A contra clube de fora dela', (s.comparacoes['S2 [A × não A]'] = regraR1(S2, S1, jogoDeA))));
    console.log('     ' + linhaR1('só jogos nacionais', (s.comparacoes['S2 [nacional]'] = regraR1(S2, S1, nacional))));
    console.log('     ' + linhaR1('só Série A de clube paulista', (s.comparacoes['S2 [Série A de paulista]'] = regraR1(S2, S1, serieADePaulista))));
    // quanto vale integrar, nos dois sentidos. (1) Brasil → Paulistão: o estadual previsto com a
    // força nacional do clube, contra um Paulistão isolado em que todos partem iguais.
    { const iso = Object.fromEntries(TODOS.map(a => { const f = fitDe(treino(a), { ...vK, sp: true }), jogos = P.jogos.filter(g => g.ano === a).sort((x, y) => x.data.localeCompare(y.data));
        return [a, replay(jogos, forcaSimetrica(Object.fromEntries([...new Set(jogos.flatMap(g => [g.casa, g.fora]))].map(c => [c, 0]))), () => ({ ...contextoDe(f.b, 'SP'), w: 1 }))]; }));
      const int = Object.fromEntries(TODOS.map(a => [a, S1[a].filter(ehSP)]));
      for (const a of TODOS) if (int[a].length !== iso[a].length || int[a].some((x, i) => x.jogo.casa !== iso[a][i].jogo.casa || x.jogo.fora !== iso[a][i].jogo.fora)) throw new Error('estadual: Paulistão fora de par em ' + a);
      cmp('integrar vale? Paulistão com a força nacional × Paulistão isolado, todos iguais [jogos do Paulistão]', int, iso); }
    // (2) Paulistão → Brasil é a linha "peso do estadual 0 × 1", no corte dos jogos nacionais de clube do Paulistão.
    const v = r2.adota && r1.adota ? { ...vK, sp: true, spA: true } : r1.adota ? { ...vK, sp: true } : vK, base = r2.adota && r1.adota ? S2 : r1.adota ? S1 : S0;
    console.log(`  → base dos pesos: ${r2.adota && r1.adota ? 'S2, degrau paulista e desconto da Série A' : r1.adota ? 'S1, com degrau paulista' : 'S0, sem degrau paulista'}`);
    // 2. peso único
    for (const w of [0, 0.5, 0.6, 0.7, 0.8, 0.9, 1.5, 2]) { const r = rodar(v, { w }); cmp(`peso do estadual ${w} × 1 [todos os jogos]`, r, base);
      console.log('     ' + linhaR1('só Paulistão', (s.comparacoes[`w${w} [Paulistão]`] = regraR1(r, base, ehSP))));
      console.log('     ' + linhaR1('só jogos nacionais de clube do Paulistão', (s.comparacoes[`w${w} [nacional de paulista]`] = regraR1(r, base, nacDePaulista))));
      console.log('     ' + linhaR1('idem, 1º quarto das ligas', (s.comparacoes[`w${w} [nacional de paulista, 1º quarto]`] = regraR1(r, base, x => nacDePaulista(x) && q1(x))))); }
    // 3. peso menor só para clubes da Série A
    for (const wA of [0, 0.5]) { const r = rodar(v, { w: 1, wA }); cmp(`peso ${wA} só para clubes da Série A × 1 [todos os jogos]`, r, base);
      console.log('     ' + linhaR1('só Paulistão', (s.comparacoes[`wA${wA} [Paulistão]`] = regraR1(r, base, ehSP))));
      console.log('     ' + linhaR1('só Série A de clube paulista', (s.comparacoes[`wA${wA} [Série A de paulista]`] = regraR1(r, base, serieADePaulista))));
      console.log('     ' + linhaR1('idem, 1º quarto', (s.comparacoes[`wA${wA} [Série A de paulista, 1º quarto]`] = regraR1(r, base, x => serieADePaulista(x) && q1(x))))); }
    for (const [r2, anos] of [['2022-2025', ANOS_ESCOLHA], ['2022-2026', TODOS]]) { const f2 = fitDe(anos, { ...vK, sp: true, spA: true }), c2 = contextoDe(f2.b, 'SP');
      s['coef S2 ' + r2] = { paulistao: { total: +c2.total.toFixed(3), pesoCasa: +c2.pesoCasa.toFixed(3) }, descontoSerieA: { v: +f2.b[COL.spA].toFixed(3), ep: +f2.ep[COL.spA].toFixed(3) }, nivel: Object.fromEntries(Object.entries(COL.nivel).map(([k, j]) => [k, +f2.b[j].toFixed(3)])), degrauPaulista: Object.fromEntries(Object.entries(COL.sp).map(([k, j]) => [k, { v: +f2.b[j].toFixed(3), ep: +f2.ep[j].toFixed(3) }])) };
      console.log(`  [S2] ${r2}: desconto da Série A no Paulistão ${f2.b[COL.spA].toFixed(3)} ± ${f2.ep[COL.spA].toFixed(3)} | Paulistão entre iguais ${c2.total.toFixed(2)} gols, mandante ${c2.pesoCasa.toFixed(3)} | degrau nacional ` + Object.entries(COL.nivel).map(([k, j]) => `${k} ${f2.b[j].toFixed(2)}`).join(' ') + ' | degrau paulista ' + Object.entries(COL.sp).map(([k, j]) => `${k} ${f2.b[j] >= 0 ? '+' : ''}${f2.b[j].toFixed(2)}±${f2.ep[j].toFixed(2)}`).join(' '));
      const f = fitDe(anos, { ...vK, sp: true }), c = contextoDe(f.b, 'SP'), f0 = fitDe(anos, vK);
      s['coef ' + r2] = { paulistao: { total: +c.total.toFixed(3), pesoCasa: +c.pesoCasa.toFixed(3) }, nivel: Object.fromEntries(Object.entries(COL.nivel).map(([k, j]) => [k, +f.b[j].toFixed(3)])), degrauPaulista: Object.fromEntries(Object.entries(COL.sp).map(([k, j]) => [k, { v: +f.b[j].toFixed(3), ep: +f.ep[j].toFixed(3) }])) };
      console.log(`  ${r2}: Paulistão entre iguais ${c.total.toFixed(2)} gols, fatia do mandante ${c.pesoCasa.toFixed(3)} | degrau nacional ` + Object.entries(COL.nivel).map(([k, j]) => `${k} ${f.b[j].toFixed(2)}`).join(' ') + ' | degrau paulista ' + Object.entries(COL.sp).map(([k, j]) => `${k} ${f.b[j] >= 0 ? '+' : ''}${f.b[j].toFixed(2)}±${f.ep[j].toFixed(2)}`).join(' ') + ` | (sem degrau paulista, nacional: ${Object.entries(COL.nivel).map(([k, j]) => `${k} ${f0.b[j].toFixed(2)}`).join(' ')})`); }
    console.log('');
  }
  fs.writeFileSync(path.join(RAIZ, 'eval', 'out', 'estadual.json'), JSON.stringify(saida, null, 1) + '\n');
}
