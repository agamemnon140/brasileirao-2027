// ESTUDO (14/12/2026, noite): Carioca, Mineiro e Gaúcho dentro do mesmo motor, passo 3 do plano
// de 22h32 (docs/DECISOES.md, "Carioca, Mineiro e Gaúcho jogo a jogo").
//
//   node eval/estaduais_rj_mg_rs.mjs
//
// Um replay por ano com as Séries A a D, a Copa do Brasil, o Paulistão (A1 e A2) e os três
// estaduais, em ordem de data, com a força de partida do fechamento (o que está no ar:
// eval/consolidado.mjs, FINAL, com a intensidade de eval/desenho.mjs). Os jogos dos três
// estaduais de 2022 a 2026 são os da ESPN (data/estaduais, eval/lib/estaduais.mjs); medem-se
// todos, da 1ª fase às finais, pelo placar do tempo normal.
//
// RÉGUA, ESCRITA ANTES DE RODAR (14/12/2026, 23h50):
//   E0 (base)  o que vale do Paulistão, levado aos três estados: gols e mando do Paulistão e o
//              desconto do clube de Série A dentro dele, ajustados nos anos de treino como no
//              fechamento (no ar: 2,23 gols, 56,3% do mandante, −0,20). Força de partida como
//              está (o clube sem série nacional leva o degrau nacional e o do estado).
//   E1         gols e mando de cada estado, ajustados nos jogos do próprio estado nos anos de
//              treino (seis números; Poisson com a força de partida fixa).
//   E2         mais o desconto da Série A ajustado nos três estados (um número só, no lugar do
//              do Paulistão).
//   E3         mais um degrau do clube sem série nacional de cada estado, na força de partida
//              (três números; vale em todo jogo do clube, como o degrau paulista).
//   E4         o desconto de cada clube da Série A dos três estados (um número por clube, no
//              lugar do comum).
// Cada candidata é comparada com a última adotada, na ordem acima, pela régua R1 de 03/12
// (eval/lib/metricas.mjs) nos jogos dos três estaduais: melhora agregada 2022–2025 com IC de 95%
// abaixo de zero, em ao menos 3 dos 4 anos, 2026 sem piorar e a porteira de calibração. Uma
// candidata que não passa não entra, e a seguinte é feita sobre a última adotada. Os números que
// vão ao ar são os da última adotada, ajustados em 2022–2026. Os jogos nacionais dos clubes dos
// três estados são informados ao lado (não decidem).
import fs from 'node:fs';
import path from 'node:path';
import { carregarBrasil, SERIES, RAIZ } from './lib/dados.mjs';
import { carregarPaulistao } from './lib/paulistao.mjs';
import { carregarEstaduais, ESTADOS } from './lib/estaduais.mjs';
import { rhoDe, contextoDe, COL } from './lib/sementes.mjs';
import { ajustar, errosPadrao } from './lib/poisson.mjs';
import { replay, forcaSimetrica, normalizadores } from './lib/replay.mjs';
import { regraR1, linhaR1, ANOS_ESCOLHA, ANO_CONFIRMA, brier, media } from './lib/metricas.mjs';
import { LIGA } from './copa_do_brasil.mjs';
import { fitDe } from './estadual.mjs';
import { DESENHO, INTENSIDADE } from './desenho.mjs';

const B = carregarBrasil(), P = carregarPaulistao(), E = carregarEstaduais();
const TODOS = [...ANOS_ESCOLHA, ANO_CONFIRMA], treino = ano => ANOS_ESCOLHA.filter(a => a !== ano);
// o fechamento no ar (eval/consolidado.mjs, FINAL)
export const FINAL = { ...DESENHO, sp: true, spDivs: ['C', 'D', 'N'], spA: true, flaPal: true };
export const sitDe = (c, ano) => (E.ufDe[c] ? E.situacao(c, ano) : P.situacao(c, ano));
export const ehA = (c, ano) => (B.divisao(c, ano) === 'A' ? 1 : 0), ehN = (c, ano) => (sitDe(c, ano).div === 'N' ? 1 : 0);
const GRANDES = [...new Set(E.jogos.flatMap(g => [g.casa, g.fora]).filter(c => TODOS.some(a => ehA(c, a))))].sort();

// Colunas do ajuste dos estaduais: mu e mando por estado; desconto comum; degrau por estado;
// desconto por clube.
// `janela` (15/12/2026, eval/estaduais_reservas.mjs): o desconto da Série A em duas partes, no
// começo do estadual (dias < JANELA desde o primeiro jogo dele no ano) e no resto.
export const JANELA = 21;
const K = ESTADOS.length, CE = { mu: k => k, mando: k => K + k, dA: 2 * K, degN: k => 2 * K + 1 + k, dClube: j => 3 * K + 1 + j, dAcedo: 3 * K + 1 + GRANDES.length }, NPAR = 3 * K + 2 + GRANDES.length;
const cedo = g => g.dia < JANELA;
// `grandes` (15/12/2026, 7h55, eval/estaduais_reservas.mjs, parte 2): o desconto vale para os
// grandes tradicionais dos três estados, em qualquer série, e não para o clube pequeno da Série A.
// Lista fixada antes de olhar: os quatro do Rio, os dois de Minas, os dois do Rio Grande do Sul.
export const GRANDES_TRADICIONAIS = { '20016': 'Flamengo', '20014': 'Fluminense', '20012': 'Vasco', '20004': 'Botafogo', '20003': 'Atlético-MG', '20021': 'Cruzeiro', '20013': 'Grêmio', '20011': 'Internacional' };
const leva = (cand, c, ano) => (cand.grandes ? (c in GRANDES_TRADICIONAIS ? 1 : 0) : ehA(c, ano));

// Ajuste dos números dos estaduais nos anos dados, com a força de partida fixa (como o do
// Paulistão no fechamento). `cand`: { proprio, dA, degN, dClube }.
const memo = {};
export function ajustarEstaduais(anos, cand) {
  return (memo[anos.join() + JSON.stringify(cand)] ||= (() => {
    const fit = fitDe(anos, FINAL), dA0 = fit.b[COL.spA], L = [];
    for (const g of E.jogos) {
      if (!anos.includes(g.ano)) continue;
      const k = ESTADOS.indexOf(g.comp), d = rhoDe(sitDe(g.casa, g.ano), FINAL, fit.b, INTENSIDADE) - rhoDe(sitDe(g.fora, g.ano), FINAL, fit.b, INTENSIDADE);
      const a = leva(cand, g.casa, g.ano) - leva(cand, g.fora, g.ano), n = ehN(g.casa, g.ano) - ehN(g.fora, g.ano), x = [], o = cand.dA || cand.dClube || cand.janela ? d : d + dA0 * a;
      // janela 'so': desconto só no começo, nenhum depois
      if (cand.janela === 'so') { if (cedo(g)) x.push([CE.dAcedo, a]); }
      else if (cand.janela) x.push([cedo(g) ? CE.dAcedo : CE.dA, a]);
      else if (cand.dA) x.push([CE.dA, a]);
      if (cand.dClube) { const jc = GRANDES.indexOf(g.casa), jf = GRANDES.indexOf(g.fora); if (ehA(g.casa, g.ano)) x.push([CE.dClube(jc), 1]); if (ehA(g.fora, g.ano)) x.push([CE.dClube(jf), -1]); }
      if (cand.degN && n) x.push([CE.degN(k), n]);
      // gols e mando: do próprio estado (colunas) ou os do Paulistão (fixos, na parcela conhecida)
      const muS = fit.b[COL.mu.SP], hS = fit.b[COL.mando.SP];
      if (cand.proprio) { L.push({ y: g.gc, o, x: [[CE.mu(k), 1], [CE.mando(k), 1], ...x] }); L.push({ y: g.gf, o: -o, x: [[CE.mu(k), 1], ...x.map(([j, u]) => [j, -u])] }); }
      else { L.push({ y: g.gc, o: o + muS + hS, x }); L.push({ y: g.gf, o: -o + muS, x: x.map(([j, u]) => [j, -u]) }); }
    }
    // colunas sem uso ficam presas no zero (ridge alto); as usadas, livres
    const usa = new Array(NPAR).fill(false); for (const l of L) for (const [j] of l.x) usa[j] = true;
    const ridge = usa.map(u => (u ? 0 : 1e6)), f = ajustar(L, NPAR, { ridge });
    return { b: f.b, ep: errosPadrao(L, f.b, ridge), dA0, fit, jogos: L.length / 2 };
  })());
}

// Os números de um estado por candidata: gols, mando, desconto da Série A (comum ou por clube) e degrau.
function numeros(cand, f) {
  const sp = contextoDe(f.fit.b, 'SP');
  return Object.fromEntries(ESTADOS.map((uf, k) => {
    const ctx = cand.proprio ? (() => { const e = Math.exp(f.b[CE.mando(k)]); return { total: Math.exp(f.b[CE.mu(k)]) * (1 + e), pesoCasa: e / (1 + e) }; })() : sp;
    return [uf, { ...ctx, dA: cand.janela === 'so' ? 0 : cand.dA || cand.janela ? f.b[CE.dA] : f.dA0, dAcedo: cand.janela ? f.b[CE.dAcedo] : null, degN: cand.degN ? f.b[CE.degN(k)] : 0 }];
  }));
}

// Replay de um ano, com os números da candidata ajustados nos outros anos de 2022–2025.
// descontoSP (15/12/2026, eval/estaduais_reservas.mjs, parte 3): (jogo, clube) → o desconto do
// clube naquele jogo do Paulistão, no lugar do constante da Série A.
export function prever(ano, cand, { preTemporada = false, descontoSP = null } = {}) {
  const f = ajustarEstaduais(treino(ano), cand), fit = f.fit, N = numeros(cand, f), dClube = c => (cand.dClube && GRANDES.includes(c) ? f.b[CE.dClube(GRANDES.indexOf(c))] : null);
  const jogos = [...B.jogos.filter(g => g.ano === ano).map(g => ({ ...g, ord: 1 })), ...P.jogos.filter(g => g.ano === ano).map(g => ({ ...g, ord: 0 })), ...E.jogos.filter(g => g.ano === ano).map(g => ({ ...g, ord: 0 }))]
    .sort((a, b) => a.data.localeCompare(b.data) || a.ord - b.ord);
  const clubes = [...new Set(jogos.flatMap(g => [g.casa, g.fora]))];
  const rho = c => { const s = sitDe(c, ano), uf = E.ufDe[c] || (ESTADOS.includes(s.uf) ? s.uf : null); return rhoDe(s, FINAL, fit.b, INTENSIDADE) + (uf && s.div === 'N' ? N[uf].degN : 0); };
  const forca = forcaSimetrica(Object.fromEntries(clubes.map(c => [c, rho(c)])));
  const Kn = Object.fromEntries(SERIES.map(s => [s, normalizadores(clubes.filter(c => B.divisao(c, ano) === s), forca)]));
  const cb = contextoDe(fit.b, 'CB'), muS = fit.b[COL.mu.SP], hS = fit.b[COL.mando.SP], dS = fit.b[COL.spA];
  const ctxSP = g => { const a = descontoSP ? descontoSP(g, g.casa) - descontoSP(g, g.fora) : dS * (ehA(g.casa, ano) - ehA(g.fora, ano)), mc = Math.exp(muS + hS + a), mf = Math.exp(muS - a); return { total: mc + mf, pesoCasa: mc / (mc + mf) }; };
  const ctxE = g => { const n = N[g.comp], da = c => (leva(cand, c, ano) ? dClube(c) ?? (n.dAcedo !== null && cedo(g) ? n.dAcedo : n.dA) : 0), a = da(g.casa) - da(g.fora), mc = n.total * n.pesoCasa * Math.exp(a), mf = n.total * (1 - n.pesoCasa) * Math.exp(-a); return { total: mc + mf, pesoCasa: mc / (mc + mf) }; };
  // preTemporada: a força do começo do ano, sem atualizar com nenhum jogo (o que o app mostra em 1º de janeiro)
  const w = preTemporada ? { w: 0 } : {};
  return replay(jogos, forca, g => ({ ...(g.comp === 'SP' ? ctxSP(g) : ESTADOS.includes(g.comp) ? ctxE(g) : g.comp === 'CB' ? { ...cb, w: 1 } : { ...LIGA[g.comp], ...Kn[g.comp], w: 1 }), ...w }));
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(RAIZ, 'eval', 'estaduais_rj_mg_rs.mjs')) {
  console.log(`Jogos dos três estaduais: ${ESTADOS.map(u => `${u} ${TODOS.map(a => E.jogos.filter(g => g.comp === u && g.ano === a).length).join('/')}`).join(' · ')} (2022/…/2026)`);
  console.log(`Clubes de Série A nos três (algum ano): ${GRANDES.length}; sem id da CBF: ${[...new Set(E.jogos.flatMap(g => [g.casa, g.fora]).filter(c => c.includes(':')))].length}`);
  { const f = fitDe(TODOS, FINAL), p = JSON.parse(fs.readFileSync(path.join(RAIZ, 'data/2027/parametros.json'), 'utf8')); console.log(`Conferência do fechamento (2022–2026): degrau sem série ${f.b[COL.nivel.N].toFixed(3)} (no ar ${p.degrau.N}); desconto do Paulistão ${f.b[COL.spA].toFixed(3)} (no ar ${p.descontoSerieANoPaulistao})\n`); }
  const doEstadual = x => ESTADOS.includes(x.jogo.comp), nacionalDosTres = ano => { const s = new Set(E.jogos.filter(g => g.ano === ano).flatMap(g => [g.casa, g.fora])); return x => !doEstadual(x) && x.jogo.comp !== 'SP' && (s.has(x.jogo.casa) || s.has(x.jogo.fora)); };
  const rodar = cand => Object.fromEntries(TODOS.map(a => [a, prever(a, cand)]));
  const so = (r, f) => Object.fromEntries(TODOS.map(a => [a, r[a].filter(f)]));
  const filtroNac = Object.fromEntries(TODOS.map(a => [a, nacionalDosTres(a)]));
  const cmpNac = (c, b) => { const cc = {}, bb = {}; for (const a of TODOS) { cc[a] = c[a].filter(filtroNac[a]); bb[a] = b[a].filter(filtroNac[a]); } return regraR1(cc, bb); };
  // cada candidata é um acréscimo à última adotada
  const CANDS = [['E1', { proprio: true }], ['E2', { dA: true }], ['E3', { degN: true }], ['E4', { dA: false, dClube: true }]];
  const saida = { regra: 'R1 nos jogos dos três estaduais, cada candidata contra a última adotada', comparacoes: {} };
  let adotada = ['E0', {}], R = rodar({});
  const bri = r => Object.fromEntries(TODOS.map(a => [a, +media(r[a].filter(doEstadual).map(x => brier(x, x.gc, x.gf))).toFixed(4)]));
  console.log(`E0 Brier por ano nos três estaduais: ${JSON.stringify(bri(R))}`);
  for (const [nome, cand0] of CANDS) {
    const cand = { ...adotada[1], ...cand0 };
    const C = rodar(cand), r = regraR1(C, R, doEstadual), rn = cmpNac(C, R);
    saida.comparacoes[`${nome} × ${adotada[0]}`] = { cand, r1: r, nacionalDosTres: rn };
    console.log(linhaR1(`${nome} × ${adotada[0]} [três estaduais]`, r));
    for (const uf of ESTADOS) console.log(linhaR1(`   ${uf}`, regraR1(C, R, x => x.jogo.comp === uf)));
    console.log(linhaR1('   jogos nacionais dos clubes dos três (informativo)', rn));
    if (r.adota) { adotada = [nome, cand]; R = C; }
  }
  // os números da adotada, ajustados em 2022–2026
  const [nomeA, candA] = adotada, fA = ajustarEstaduais(TODOS, candA), NA = numeros(candA, fA);
  const ep = j => +fA.ep[j].toFixed(3);
  saida.adotada = { nome: nomeA, cand: candA, porEstado: Object.fromEntries(ESTADOS.map((uf, k) => [uf, { total: +NA[uf].total.toFixed(2), pesoCasa: +NA[uf].pesoCasa.toFixed(3), descontoSerieA: +NA[uf].dA.toFixed(3), ...(candA.degN ? { degrauSemSerie: +NA[uf].degN.toFixed(3), epDegrau: ep(CE.degN(k)) } : {}) }])),
    ...(candA.dA ? { epDesconto: ep(CE.dA) } : {}), ...(candA.dClube ? { descontoPorClube: Object.fromEntries(GRANDES.map((c, j) => [B.nomes[c], +fA.b[CE.dClube(j)].toFixed(3)])) } : {}), jogos: fA.jogos };
  // para o registro: os números livres de E2 e E3 em 2022–2026, adotados ou não
  for (const [nome, cand] of [['E2', { proprio: true, dA: true }], ['E3', { proprio: true, dA: true, degN: true }]]) { const f = ajustarEstaduais(TODOS, cand), n = numeros(cand, f); saida[`livre${nome}`] = Object.fromEntries(ESTADOS.map((uf, k) => [uf, { total: +n[uf].total.toFixed(2), pesoCasa: +n[uf].pesoCasa.toFixed(3), dA: `${n[uf].dA.toFixed(3)} ± ${f.ep[CE.dA].toFixed(3)}`, ...(cand.degN ? { degN: `${n[uf].degN.toFixed(3)} ± ${f.ep[CE.degN(k)].toFixed(3)}` } : {}) }])); }
  console.log(`\nAdotada: ${nomeA}. Números (2022–2026): ${JSON.stringify(saida.adotada.porEstado)}`);
  console.log(`Livres, para o registro: E2 ${JSON.stringify(saida.livreE2)}\n  E3 ${JSON.stringify(saida.livreE3)}`);
  fs.mkdirSync(path.join(RAIZ, 'eval', 'out'), { recursive: true });
  fs.writeFileSync(path.join(RAIZ, 'eval', 'out', 'estaduais_rj_mg_rs.json'), JSON.stringify(saida, null, 1) + '\n');
}
