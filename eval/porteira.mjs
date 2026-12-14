// PORTEIRA DE CALIBRAÇÃO do motor de 2027 (docs/DECISOES.md, decisão 7).
//
//   node eval/porteira.mjs            (cerca de três minutos)
//
// "O motor novo só entra se a calibração não piorar em 2022–2026, conferida por faixa fina
// (caudas incluídas), por quarto do campeonato e também jogo a jogo."
//
// O "jogo a jogo" já foi conferido pela régua R1 no fechamento (eval/consolidado.mjs, critério
// d). Este estudo confere o que faltava e que só existe com o simulador de tabela: os EVENTOS
// DE ZONA. Para cada ano de 2022 a 2026, cada série e cada corte (antes da 1ª rodada e depois
// de cada duas rodadas), simula o resto da fase de liga e compara a chance anunciada de cada
// clube em cada zona com o que aconteceu.
//
//   NOVO   o motor de 2027: força única com a partida do fechamento (coeficientes ajustados
//          SEM o ano previsto, como na régua R1), todas as competições alimentando a força em
//          ordem de data, mando 0,60 e os totais da decisão 5, confronto direto no desempate.
//   VELHO  o motor de 2026 como o eval de lá o mediu em 2022–2025: todos partem iguais, a
//          força aprende só com os jogos da própria liga, gols e mando do app de 2026.
//   Os dois com preset Conservador e drift 15, e o mesmo laço de simulação (a paridade entre o
//   laço novo e o de 2026 está em test/simulacao.test.mjs).
//
// LEITURA, escrita antes de rodar. A decisão 7 não fixa números para zonas; a folga usada aqui
// é a da régua R1 para o jogo a jogo (0,5 ponto) no agregado e o dobro onde a amostra é um
// quarto dela. São do Claude, não do dono:
//   Z1  agregado 2022–2026: o erro de calibração (faixas de 10 pontos) do NOVO não passa o do
//       VELHO em mais de 0,5 ponto;
//   Z2  cada quarto do campeonato: idem, com folga de 1,0 ponto;
//   Z3  caudas (anunciado abaixo de 5% e acima de 95%): em cada faixa fina com 200 previsões
//       ou mais, a distância entre anunciado e ocorrido do NOVO não passa a do VELHO em mais
//       de 1,0 ponto.
// Ao lado, sem entrar na leitura: Brier dos eventos de zona (com intervalo por reamostragem de
// clube-temporada) e os pontos de quem ficou em cada posição antes da 1ª rodada contra os
// pontos reais.
import fs from 'node:fs';
import path from 'node:path';
import { carregarBrasil, SERIES, RAIZ } from './lib/dados.mjs';
import { carregarPaulistao } from './lib/paulistao.mjs';
import { rhoDe, contextoDe, COL } from './lib/sementes.mjs';
import { fitDe } from './estadual.mjs';
import { DESENHO, INTENSIDADE } from './desenho.mjs';
import { LIGA } from './copa_do_brasil.mjs';
import { ANOS_ESCOLHA, ANO_CONFIRMA } from './lib/metricas.mjs';
import { replay, forcaSimetrica, normalizadores } from '../engine/forca.mjs';
import { novaCampanha, faseDeLiga, ordenar, chaves } from '../engine/simulacao.mjs';
import { mulberry32 } from '../engine/rng.mjs';
import { CFG_MODELO } from '../engine/config.mjs';

export { zonasDe };
// 14/12/2026: com o G4 de quatro anos na Série A (eval/memoria_longa.mjs, guarda M3).
// `node eval/porteira.mjs --sem-g4` roda sem ele, com os mesmos dados e sorteios, e grava em
// eval/out/porteira_sem_g4.*: é a comparação limpa (a rodada de 11/12 tinha outros dados de 2026).
// 14/12/2026, 11h53: o G4 sai do motor. `--intervalo` roda com o que o substituiu (memória pelo
// intervalo entre os campeonatos e bônus de Flamengo e Palmeiras) e grava em eval/out/porteira_intervalo.*.
const SEM_G4 = process.argv.includes('--sem-g4'), INTERVALO = process.argv.includes('--intervalo');
export const N_SIMS = 2000, PASSO = 2, FINAL = { ...DESENHO, sp: true, spA: true, ...(SEM_G4 ? {} : INTERVALO ? { intervalo: true, flaPal: true } : { elite: true }) }, TODOS = [...ANOS_ESCOLHA, ANO_CONFIRMA];
const APP_2026 = { A: { total: 2.50, pesoCasa: 0.652 }, B: { total: 2.20, pesoCasa: 0.583 }, C: { total: 2.20, pesoCasa: 0.583 }, D: { total: 2.65, pesoCasa: 0.604 } };
const B = carregarBrasil(), P = carregarPaulistao(), treino = ano => ANOS_ESCOLHA.filter(a => a !== ano);

// As zonas reais de cada ano na fase de liga: [id, de, até].
function zonasDe(serie, ano, n) {
  if (serie === 'A') return [['título', 1, 1], ['G4', 1, 4], ['G6', 1, 6], ['Z4', 17, 20]];
  if (serie === 'B') return ano >= 2026 ? [['acesso direto', 1, 2], ['G6', 1, 6], ['Z4', 17, 20]] : [['G4', 1, 4], ['Z4', 17, 20]];
  if (serie === 'C') return [['G8', 1, 8], ano >= 2026 ? ['Z2', 19, 20] : ['Z4', 17, 20]];
  return [['avança', 1, 4]]; // Série D: os quatro primeiros de cada grupo
}

const mlDe = l => ({ mc: l.total * l.pesoCasa, mf: l.total * (1 - l.pesoCasa) });

// Simula o resto de uma fase de liga nS vezes e devolve a contagem de posição de cada time e,
// se pedido, os pontos de quem ficou em cada posição.
// `porClube`: guarda também os pontos de cada clube em cada simulação (não muda os sorteios).
export function simular({ n, jogos, fixos, at0, df0, gols, rodadaReal, criterio, seed, guardarPontos, porClube = false, sigma = CFG_MODELO.drift, volta = 1, so = null }) {
  const rnd = mulberry32(seed), rndD = mulberry32((seed ^ 0x5bd1e995) >>> 0), todos = Array.from({ length: n }, (_, i) => i);
  const posF = new Int32Array(n * n), pts = guardarPontos ? Array.from({ length: n }, () => []) : null, ptsClube = porClube ? Array.from({ length: n }, () => new Int16Array(N_SIMS)) : null;
  // `so`: o ajuste "time sem objetivo" ({ m, ultimas, cortes }); as rodadas são as da tabela
  const soCompleto = so ? { ...so, rodadas: jogos.reduce((m, j) => Math.max(m, j.r), 0), fl: new Uint8Array(n) } : null;
  for (let s = 0; s < N_SIMS; s++) {
    const T = faseDeLiga({ n, jogos, fixos, at: Float64Array.from(at0), df: Float64Array.from(df0), gols, sigma, volta, rodadaReal, rnd, T: novaCampanha(n), so: soCompleto });
    const ord = ordenar(T, todos, criterio, chaves(n, rndD));
    for (let p = 0; p < n; p++) { posF[ord[p] * n + p]++; if (pts) pts[p].push(T.P[ord[p]]); }
    if (ptsClube) for (let i = 0; i < n; i++) ptsClube[i][s] = T.P[i];
  }
  return { posF, pts, ptsClube };
}

// Resumo dos pontos simulados de um clube: média, desvio, quantis e a fração das simulações que
// cai dentro das próprias faixas (com pontos inteiros, a faixa p10–p90 contém mais de 80%).
function resumoDe(v) {
  const s = Int16Array.from(v).sort(), N = s.length, q = x => s[Math.min(N - 1, Math.floor(N * x))], media = s.reduce((a, b) => a + b, 0) / N;
  const p10 = q(0.1), p25 = q(0.25), p50 = q(0.5), p75 = q(0.75), p90 = q(0.9), dentro = (a, b) => { let k = 0; for (let i = 0; i < N; i++) if (s[i] >= a && s[i] <= b) k++; return k / N; };
  return { media, dp: Math.sqrt(s.reduce((a, b) => a + (b - media) ** 2, 0) / N), p10, p25, p50, p75, p90, nominal80: dentro(p10, p90), nominal50: dentro(p25, p75) };
}

// `variantes`: outras formas de drift para o motor NOVO, { nome: (totalDeRodadas, rodadaDoCorte)
// => sigma }, onde sigma é um número ou uma função da rodada. Cada previsão ganha um campo por
// variante.
// Uma variante devolve o sigma (número ou função da rodada) ou { sigma, volta, so }; recebe
// também a série e o ano.
const formaDe = v => (v !== null && typeof v === 'object' ? v : { sigma: v });
// `soAntes`: só o corte de antes da 1ª rodada de cada liga, e devolve também, por clube, os
// pontos previstos em cada forma e os pontos reais (`clubes`).
export function rodarAno(ano, variantes = {}, { soAntes = false } = {}) {
  const fit = fitDe(treino(ano), FINAL);
  const jogos = [...B.jogos.filter(g => g.ano === ano).map(g => ({ ...g, ord: 1 })), ...P.jogos.filter(g => g.ano === ano).map(g => ({ ...g, ord: 0 }))].sort((a, b) => a.data.localeCompare(b.data) || a.ord - b.ord);
  const clubes = [...new Set(jogos.flatMap(g => [g.casa, g.fora]))];
  const forca = forcaSimetrica(Object.fromEntries(clubes.map(c => [c, rhoDe(P.situacao(c, ano), FINAL, fit.b, INTENSIDADE)])));
  const K = Object.fromEntries(SERIES.map(s => [s, normalizadores(clubes.filter(c => B.divisao(c, ano) === s), forca)]));
  const cb = contextoDe(fit.b, 'CB'), ehA = c => (B.divisao(c, ano) === 'A' ? 1 : 0), muS = fit.b[COL.mu.SP], hS = fit.b[COL.mando.SP], dA = fit.b[COL.spA];
  const ctx = g => { if (g.comp === 'CB') return { ...cb, w: 1 }; if (g.comp !== 'SP') return { ...LIGA[g.comp], ...K[g.comp], w: 1 };
    const a = dA * (ehA(g.casa) - ehA(g.fora)), mc = Math.exp(muS + hS + a), mf = Math.exp(muS - a); return { total: mc + mf, pesoCasa: mc / (mc + mf), w: 1 }; };
  // ligas: cada grupo de fase de liga é uma tabela
  const ligas = {};
  for (const g of jogos) if (g.liga) (ligas[`${g.comp}|${g.grupo}`] ||= []).push(g);
  const eventos = [];
  for (const [chave, js] of Object.entries(ligas)) {
    const serie = chave[0], times = [...new Set(js.flatMap(g => [g.casa, g.fora]))], maxR = Math.max(...js.map(g => g.rodada));
    for (let r = 0; r < (soAntes ? 1 : maxR); r += PASSO) eventos.push({ chave, serie, times, js, maxR, r, data: js.filter(g => g.rodada > r).reduce((m, g) => (g.data < m ? g.data : m), '9999') });
  }
  eventos.sort((a, b) => a.data.localeCompare(b.data));
  const out = [], pontos = [], porClube = [];
  let k = 0;
  // força do motor velho: uma por liga, todos iguais, aprendendo só com os jogos da liga
  const velha = Object.fromEntries(Object.entries(ligas).map(([chave, js]) => [chave, { forca: forcaSimetrica(Object.fromEntries([...new Set(js.flatMap(g => [g.casa, g.fora]))].map(c => [c, 0]))), k: 0 }]));
  for (const ev of eventos) {
    // NOVO: replay de todas as competições até a véspera do corte
    const ate = []; while (k < jogos.length && jogos[k].data < ev.data) ate.push(jogos[k++]);
    if (ate.length) replay(ate, forca, ctx);
    // VELHO: replay só da liga, com os gols do app de 2026
    const v = velha[ev.chave], daLiga = [...ev.js].sort((a, b) => a.data.localeCompare(b.data)), ateV = [];
    while (v.k < daLiga.length && daLiga[v.k].data < ev.data) ateV.push(daLiga[v.k++]);
    if (ateV.length) replay(ateV, v.forca, () => ({ ...APP_2026[ev.serie], w: 1 }));
    const { times, js, serie, r, maxR } = ev, n = times.length, idx = Object.fromEntries(times.map((t, i) => [t, i]));
    const tab = [...js].sort((a, b) => a.rodada - b.rodada || a.data.localeCompare(b.data)), jg = tab.map(g => ({ c: idx[g.casa], f: idx[g.fora], r: g.rodada }));
    const fixos = tab.map(g => (g.data < ev.data ? [g.gc, g.gf] : null)), seed = (ano * 1000 + r) ^ (chave => { let h = 0; for (const ch of chave) h = (h * 31 + ch.charCodeAt(0)) | 0; return h; })(ev.chave);
    const novo = simular({ n, jogos: jg, fixos, at0: times.map(t => forca.atk[t] / K[serie].Ka), df0: times.map(t => forca.def[t] / K[serie].Kd), gols: mlDe(LIGA[serie]), rodadaReal: r, criterio: 'cbf', seed, guardarPontos: r === 0, porClube: soAntes });
    const velho = simular({ n, jogos: jg, fixos, at0: times.map(t => v.forca.atk[t]), df0: times.map(t => v.forca.def[t]), gols: mlDe(APP_2026[serie]), rodadaReal: r, criterio: 'sorteio', seed, guardarPontos: r === 0 });
    const outras = Object.fromEntries(Object.entries(variantes).map(([nome, f]) => [nome, simular({ n, jogos: jg, fixos, at0: times.map(t => forca.atk[t] / K[serie].Ka), df0: times.map(t => forca.def[t] / K[serie].Kd), gols: mlDe(LIGA[serie]), rodadaReal: r, criterio: 'cbf', seed, guardarPontos: r === 0, porClube: soAntes, ...formaDe(f(maxR, r, serie, ano)) })]));
    // o que aconteceu: a tabela final da fase de liga
    const T = novaCampanha(n); for (const g of tab) { const c = idx[g.casa], f = idx[g.fora]; T.J[c]++; T.J[f]++; T.GP[c] += g.gc; T.GP[f] += g.gf; T.SG[c] += g.gc - g.gf; T.SG[f] += g.gf - g.gc; if (g.gc > g.gf) { T.P[c] += 3; T.V[c]++; } else if (g.gc < g.gf) { T.P[f] += 3; T.V[f]++; } else { T.P[c]++; T.P[f]++; } }
    const real = ordenar(T, times.map((_, i) => i), 'sorteio', times.map((_, i) => i)), posReal = new Array(n); real.forEach((i, p) => { posReal[i] = p + 1; });
    if (soAntes) for (let i = 0; i < n; i++) porClube.push({ ano, serie, liga: ev.chave, clube: `${ano}|${serie}|${times[i]}`, time: times[i], n, rodadas: maxR, real: T.P[i], posReal: posReal[i], novo: resumoDe(novo.ptsClube[i]), ...Object.fromEntries(Object.entries(outras).map(([nome, o]) => [nome, resumoDe(o.ptsClube[i])])) });
    for (const [zona, de, ate2] of zonasDe(serie, ano, n)) for (let i = 0; i < n; i++) {
      const soma = pf => { let s = 0; for (let p = de - 1; p < ate2; p++) s += pf[i * n + p]; return s / N_SIMS; };
      out.push({ ano, serie, r, quarto: Math.min(3, Math.floor(4 * r / maxR)), zona, clube: `${ano}|${serie}|${times[i]}`, time: times[i], novo: soma(novo.posF), velho: soma(velho.posF), ...Object.fromEntries(Object.entries(outras).map(([nome, o]) => [nome, soma(o.posF)])), y: posReal[i] >= de && posReal[i] <= ate2 ? 1 : 0 });
    }
    if (r === 0 && serie !== 'D') for (const p of serie === 'C' ? [1, 8, 17] : [1, 4, 16, 17]) {
      const q = (arr, x) => [...arr].sort((a, b) => a - b)[Math.floor(arr.length * x)];
      const tres = arr => [q(arr, 0.1), q(arr, 0.5), q(arr, 0.9)];
      pontos.push({ ano, serie, pos: p, real: T.P[real[p - 1]], novo: tres(novo.pts[p - 1]), velho: tres(velho.pts[p - 1]), ...Object.fromEntries(Object.entries(outras).map(([nome, o]) => [nome, tres(o.pts[p - 1])])) });
    }
  }
  return { out, pontos, clubes: porClube };
}

// ---------------------------------------------------------------------- métricas
const FAIXAS_10 = Array.from({ length: 10 }, (_, i) => [i / 10, (i + 1) / 10]);
export const FAIXAS_FINAS = [[0, 0.005], [0.005, 0.02], [0.02, 0.05], [0.05, 0.1], [0.1, 0.2], [0.2, 0.3], [0.3, 0.4], [0.4, 0.5], [0.5, 0.6], [0.6, 0.7], [0.7, 0.8], [0.8, 0.9], [0.9, 0.95], [0.95, 0.98], [0.98, 0.995], [0.995, 1.0001]];
export function faixas(prevs, campo, lista) {
  return lista.map(([a, b]) => { const f = prevs.filter(x => x[campo] >= a && x[campo] < b), n = f.length;
    return { de: a, ate: Math.min(b, 1), n, anunciado: n ? f.reduce((s, x) => s + x[campo], 0) / n : null, ocorrido: n ? f.reduce((s, x) => s + x.y, 0) / n : null }; });
}
export const ece = (prevs, campo) => { const f = faixas(prevs.map(x => ({ ...x, [campo]: Math.min(x[campo], 0.999999) })), campo, FAIXAS_10), N = prevs.length; return f.reduce((s, x) => s + (x.n ? x.n * Math.abs(x.anunciado - x.ocorrido) : 0), 0) / N; };
export const brier = (prevs, campo) => prevs.reduce((s, x) => s + (x[campo] - x.y) ** 2, 0) / prevs.length;
// diferença de Brier (novo − velho) com intervalo por reamostragem de clube-temporada
function difBrier(prevs, nB = 2000) {
  const porClube = {}; for (const x of prevs) { const c = (porClube[x.clube] ||= { s: 0, n: 0 }); c.s += (x.novo - x.y) ** 2 - (x.velho - x.y) ** 2; c.n++; }
  const cs = Object.values(porClube), rnd = mulberry32(20261203), ms = [];
  for (let b = 0; b < nB; b++) { let s = 0, n = 0; for (let i = 0; i < cs.length; i++) { const c = cs[(rnd() * cs.length) | 0]; s += c.s; n += c.n; } ms.push(s / n); }
  ms.sort((a, b) => a - b);
  return { media: cs.reduce((s, c) => s + c.s, 0) / cs.reduce((s, c) => s + c.n, 0), lo: ms[Math.floor(0.025 * nB)], hi: ms[Math.ceil(0.975 * nB) - 1], clubes: cs.length };
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(RAIZ, 'eval', 'porteira.mjs')) {
  const t0 = Date.now(), todas = [], pontos = [];
  for (const ano of TODOS) { const r = rodarAno(ano); todas.push(...r.out); pontos.push(...r.pontos); console.error(`${ano}: ${r.out.length} previsões (${((Date.now() - t0) / 1000).toFixed(0)} s)`); }
  const pp = x => (x * 100).toFixed(2), f4 = x => (x >= 0 ? '+' : '−') + Math.abs(x).toFixed(4), saida = { nSims: N_SIMS, passo: PASSO, previsoes: todas.length };
  const L = [];
  const p = s => { L.push(s); console.log(s); };
  p(`Porteira de calibração: ${todas.length} previsões de zona (${TODOS.map(a => `${a}: ${todas.filter(x => x.ano === a).length}`).join(', ')}); ${N_SIMS} simulações por corte, um corte a cada ${PASSO} rodadas.\n`);
  // Z1
  const eN = ece(todas, 'novo'), eV = ece(todas, 'velho'), z1 = eN - eV <= 0.005;
  p(`Z1 agregado 2022–2026: erro de calibração NOVO ${pp(eN)} pp, VELHO ${pp(eV)} pp → ${z1 ? 'passa' : 'NÃO passa'}`);
  for (const [rot, f] of [['2022–2025', x => x.ano < 2026], ['2026', x => x.ano === 2026]]) p(`   ${rot}: NOVO ${pp(ece(todas.filter(f), 'novo'))} pp, VELHO ${pp(ece(todas.filter(f), 'velho'))} pp (${todas.filter(f).length} previsões)`);
  for (const s of SERIES) p(`   Série ${s}: NOVO ${pp(ece(todas.filter(x => x.serie === s), 'novo'))} pp, VELHO ${pp(ece(todas.filter(x => x.serie === s), 'velho'))} pp (${todas.filter(x => x.serie === s).length})`);
  // Z2
  const quartos = [0, 1, 2, 3].map(q => { const f = todas.filter(x => x.quarto === q), n = ece(f, 'novo'), v = ece(f, 'velho'); return { q: q + 1, n: f.length, novo: n, velho: v, passa: n - v <= 0.01, brierNovo: brier(f, 'novo'), brierVelho: brier(f, 'velho') }; });
  p(`\nZ2 por quarto do campeonato (folga de 1,0 pp):`);
  for (const q of quartos) p(`   ${q.q}º quarto: NOVO ${pp(q.novo)} pp, VELHO ${pp(q.velho)} pp → ${q.passa ? 'passa' : 'NÃO passa'}   (Brier ${q.brierNovo.toFixed(4)} × ${q.brierVelho.toFixed(4)}; ${q.n} previsões)`);
  // Z3
  const fN = faixas(todas, 'novo', FAIXAS_FINAS), fV = faixas(todas, 'velho', FAIXAS_FINAS);
  p(`\nFaixa fina, 2022–2026 (anunciado → ocorrido, em %):`);
  p(`   faixa            NOVO: n   anunciado  ocorrido     VELHO: n   anunciado  ocorrido`);
  const caudas = [];
  FAIXAS_FINAS.forEach(([a, b], i) => { const n = fN[i], v = fV[i], cauda = b <= 0.05 || a >= 0.95;
    if (cauda && n.n >= 200 && v.n >= 200) caudas.push({ faixa: `${pp(a)}–${pp(Math.min(b, 1))}`, novo: Math.abs(n.anunciado - n.ocorrido), velho: Math.abs(v.anunciado - v.ocorrido) });
    p(`   ${(pp(a) + '–' + pp(Math.min(b, 1))).padEnd(14)} ${String(n.n).padStart(7)}   ${n.n ? pp(n.anunciado).padStart(8) : '       –'}  ${n.n ? pp(n.ocorrido).padStart(8) : '       –'}   ${String(v.n).padStart(9)}   ${v.n ? pp(v.anunciado).padStart(8) : '       –'}  ${v.n ? pp(v.ocorrido).padStart(8) : '       –'}${cauda ? '   cauda' : ''}`); });
  const z3 = caudas.every(c => c.novo - c.velho <= 0.01);
  p(`Z3 caudas: ${caudas.map(c => `${c.faixa}: NOVO erra ${pp(c.novo)} pp, VELHO ${pp(c.velho)} pp`).join(' · ')} → ${z3 ? 'passa' : 'NÃO passa'}`);
  const z2 = quartos.every(q => q.passa);
  p(`\nLEITURA: Z1 ${z1 ? 'passa' : 'falha'}, Z2 ${z2 ? 'passa' : 'falha'}, Z3 ${z3 ? 'passa' : 'falha'} → ${z1 && z2 && z3 ? 'a calibração de zonas NÃO piora com o motor de 2027' : 'a porteira NÃO fecha: ver o que falhou'}`);
  // ao lado: Brier
  p(`\nAo lado (não entra na leitura). Brier dos eventos de zona, NOVO − VELHO, intervalo por clube-temporada:`);
  const dif = {};
  for (const [rot, f] of [['2022–2026', () => true], ['2022–2025', x => x.ano < 2026], ['2026', x => x.ano === 2026], ...SERIES.map(s => [`Série ${s}`, x => x.serie === s]), ['antes da 1ª rodada', x => x.r === 0]]) { const d = difBrier(todas.filter(f)); dif[rot] = d; p(`   ${rot.padEnd(20)} ${f4(d.media)} [${f4(d.lo)}; ${f4(d.hi)}]  (${d.clubes} clubes-temporada; Brier NOVO ${brier(todas.filter(f), 'novo').toFixed(4)}, VELHO ${brier(todas.filter(f), 'velho').toFixed(4)})`); }
  // ao lado: pontos por posição antes da 1ª rodada
  p(`\nAo lado. Pontos de quem ficou em cada posição, simulados ANTES da 1ª rodada (p10–p50–p90) contra os reais:`);
  for (const s of ['A', 'B', 'C']) for (const pos of [...new Set(pontos.filter(x => x.serie === s).map(x => x.pos))]) {
    const l = pontos.filter(x => x.serie === s && x.pos === pos), m = (campo, k) => (l.reduce((a, x) => a + x[campo][k], 0) / l.length).toFixed(0);
    p(`   Série ${s}, ${String(pos).padStart(2)}º: reais ${l.map(x => x.real).join(', ')} (média ${(l.reduce((a, x) => a + x.real, 0) / l.length).toFixed(1)}) · NOVO ${m('novo', 0)}–${m('novo', 1)}–${m('novo', 2)}, dentro de p10–p90 em ${l.filter(x => x.real >= x.novo[0] && x.real <= x.novo[2]).length}/${l.length} · VELHO ${m('velho', 0)}–${m('velho', 1)}–${m('velho', 2)}, dentro em ${l.filter(x => x.real >= x.velho[0] && x.real <= x.velho[2]).length}/${l.length}`);
  }
  Object.assign(saida, { z1: { novo: eN, velho: eV, passa: z1 }, z2: quartos, z3: { caudas, passa: z3 }, faixaFina: { novo: fN, velho: fV }, brier: dif, pontos, leitura: z1 && z2 && z3 });
  const nome = SEM_G4 ? 'porteira_sem_g4' : INTERVALO ? 'porteira_intervalo' : 'porteira';
  fs.writeFileSync(path.join(RAIZ, 'eval', 'out', `${nome}.json`), JSON.stringify(saida, null, 1) + '\n');
  fs.writeFileSync(path.join(RAIZ, 'eval', 'out', `${nome}.txt`), L.join('\n') + '\n');
}
