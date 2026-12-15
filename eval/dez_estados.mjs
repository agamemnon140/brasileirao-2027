// ESTUDO (15/12/2026, 14h51). Dono: "Me fale mais sobre a calibração. Algum ajuste recomendado?"
//
//   node eval/dez_estados.mjs   ->  eval/out/dez_estados.json
//
// eval/seis_estaduais.mjs conferiu os seis estaduais novos com o modelo do ar, que foi ajustado só com
// SP, RJ, MG e RS. Nenhum número próprio passou. Dois desvios ficaram, vistos depois: o clube sem série
// faz menos pontos que o previsto (0,84 contra 1,13 por jogo; nos cinco anos e nos seis estados) e o da
// Série B faz mais (1,97 contra 1,63). Os dois são degraus entre divisões, e degrau entre divisões só se
// mede em jogo entre divisões: Copa do Brasil e estaduais. Os 1.523 jogos novos são a maior amostra
// disso fora dos quatro estados, e o modelo do ar não os usou.
//
// Modelos (a forma é a W do ar, com o estado inteiro dentro do estadual, IE4):
//   W4   o do ar: ajuste com Séries A a D, Copa do Brasil e os quatro estaduais
//   W10  os MESMOS parâmetros, ajustados com os dez estaduais (nenhum número a mais)
//   S10  W10 com o degrau próprio do sem série, em todo jogo dele (um número a mais)
//   F10  W10 com o degrau próprio só do sem série de fora de SP, RJ, MG e RS (um número a mais)
//   G10  o melhor dos anteriores com o total de gols próprio dos seis estaduais (um número a mais)
//
// RÉGUA, ESCRITA ANTES DE RODAR (15/12/2026, 14h55). As hipóteses nasceram de olhar estes mesmos jogos:
// cada ano é previsto com parâmetros dos outros, o que protege o número, não a escolha da pergunta.
//   1. W10 contra W4. Não há parâmetro a mais, então a régua não é a R1 inteira: W10 fica se, nos jogos
//      dos seis, melhora na média de 2022–2025, em ao menos 3 dos 4 anos, e se nos outros jogos (nacionais
//      e os quatro estaduais) não piora com o IC de 95% acima de zero. A R1 vai informada ao lado.
//   2. S10 e F10 contra o que ficou em 1, pela R1 inteira, nos jogos com clube sem série (onde o número
//      age, nacionais inclusive). Se os dois passarem, fica o de maior ganho.
//   3. G10. O Brier de vitória, empate e derrota quase não vê o total de gols, então a medida é a
//      log-verossimilhança de Poisson do placar, nas mesmas quatro condições da R1 (a calibração sai, e
//      no lugar entra: o Brier não piora com o IC acima de zero), nos jogos dos seis.
//   4. Informado, não decide: tudo de novo visto da pré-temporada (força de 1º de janeiro), que é o que o
//      app mostra hoje.
//   5. (Acrescentado depois de ver 1 a 4; não decide.) De onde vem o ganho de W10 (cada grupo de números
//      trocado sozinho), estado a estado, o piso do erro de calibração (placares sorteados do próprio
//      modelo: o que o acaso daria com o modelo certo) e o que sobra por divisão.
import fs from 'node:fs';
import path from 'node:path';
import { carregarBrasil, SERIES, RAIZ } from './lib/dados.mjs';
import { carregarPaulistao } from './lib/paulistao.mjs';
import { carregarEstaduais } from './lib/estaduais.mjs';
import { carregarSeis, SEIS } from './lib/seisEstaduais.mjs';
import { ajustarSementes, rhoDe, contextoDe, COL, UFS } from './lib/sementes.mjs';
import { ajustar, errosPadrao } from './lib/poisson.mjs';
import { replay, forcaSimetrica, normalizadores } from './lib/replay.mjs';
import { regraR1, linhaR1, ic, brier, media, calibracao, ANOS_ESCOLHA, ANO_CONFIRMA } from './lib/metricas.mjs';
import { mulberry32 } from '../engine/rng.mjs';
import { LIGA } from './copa_do_brasil.mjs';
import { DESENHO, INTENSIDADE } from './desenho.mjs';
import { sitDe as sit4 } from './estaduais_rj_mg_rs.mjs';

const B = carregarBrasil(), PA = carregarPaulistao(), E = carregarEstaduais(), X = carregarSeis();
const TODOS = [...ANOS_ESCOLHA, ANO_CONFIRMA], treino = ano => ANOS_ESCOLHA.filter(a => a !== ano);
const QUATRO = ['SP', 'RJ', 'MG', 'RS'], DEZ = [...QUATRO, ...SEIS];
const LAM = JSON.parse(fs.readFileSync(path.join(RAIZ, 'data/2027/parametros.json'), 'utf8')).ridgeUf;
export const sit = (c, ano) => (X.ufDe[c] ? X.situacao(c, ano) : sit4(c, ano)), div = (c, ano) => sit(c, ano).div;
const ehA = (c, ano) => (div(c, ano) === 'A' ? 1 : 0);
const emSP = g => ({ ...g, comp: 'SP' }), EXTRAS4 = [...PA.jogos, ...E.jogos.map(emSP)], EXTRAS10 = [...EXTRAS4, ...X.jogos.map(emSP)];
const V = { ...DESENHO, spA: true, flaPal: true, nEqD: true };
const FORA4 = Object.fromEntries(UFS.filter(u => !QUATRO.includes(u)).map(u => [`${u}|N`, 0]));
// { dez: usa os seis no ajuste, n: 'proprio' | 'fora4' | null, gols: total próprio dos seis }
export const MODELOS = { W4: {}, W10: { dez: true }, S10: { dez: true, n: 'proprio' }, F10: { dez: true, n: 'fora4' } };
const vDe = m => (m.n === 'proprio' ? { ...V, nEqD: false } : m.n === 'fora4' ? { ...V, bonus: FORA4 } : V);

const memo = {};
export function ajuste(anos, m) {
  // m.troca: o do ar, só com estas colunas vindas do ajuste com dez estados (parte 5)
  if (m.troca) { const a = ajuste(anos, {}), z = ajuste(anos, { dez: true }), b = [...a.b]; for (const j of m.troca) b[j] = z.b[j]; return { ...a, b }; }
  const k = anos.join() + (m.dez ? 10 : 4) + (m.n || '');
  return (memo[k] ||= { v: vDe(m), ...ajustarSementes(anos, vDe(m), { extras: m.dez ? EXTRAS10 : EXTRAS4, sit, lam: LAM }) });
}
const metade = (c, ano, b) => { const s = sit(c, ano); return ['D', 'N'].includes(s.div) && COL.uf[s.uf] !== undefined ? (1 - INTENSIDADE.uf) * b[COL.uf[s.uf]] : 0; };
// o total de gols dos seis, com a força de partida e o mando fixos (um número)
const memoG = {};
export function golsDosSeis(anos, m) {
  return (memoG[anos.join() + JSON.stringify(m)] ||= (() => {
    const f = ajuste(anos, m), b = f.b, L = [];
    for (const g of X.jogos) if (anos.includes(g.ano)) { const d = rhoDe(sit(g.casa, g.ano), f.v, b, INTENSIDADE) + metade(g.casa, g.ano, b) - rhoDe(sit(g.fora, g.ano), f.v, b, INTENSIDADE) - metade(g.fora, g.ano, b) + b[COL.spA] * (ehA(g.casa, g.ano) - ehA(g.fora, g.ano));
      L.push({ y: g.gc, o: b[COL.mu.SP] + b[COL.mando.SP] + d, x: [[0, 1]] }, { y: g.gf, o: b[COL.mu.SP] - d, x: [[0, 1]] }); }
    const r = ajustar(L, 1); return { k: r.b[0], ep: errosPadrao(L, r.b)[0] };
  })());
}
export function prever(ano, m, pre = false) {
  const f = ajuste(treino(ano), m), b = f.b, v = f.v, kG = m.gols ? golsDosSeis(treino(ano), m).k : 0;
  const de = (js, ord) => js.filter(g => g.ano === ano).map(g => ({ ...g, ord }));
  const jogos = [...de(B.jogos, 1), ...de([...PA.jogos, ...E.jogos, ...X.jogos], 0)].sort((p, q) => p.data.localeCompare(q.data) || p.ord - q.ord);
  const clubes = [...new Set(jogos.flatMap(g => [g.casa, g.fora]))], forca = forcaSimetrica(Object.fromEntries(clubes.map(c => [c, rhoDe(sit(c, ano), v, b, INTENSIDADE)])));
  const Kn = Object.fromEntries(SERIES.map(s => [s, normalizadores(clubes.filter(c => B.divisao(c, ano) === s), forca)])), cb = contextoDe(b, 'CB');
  const ctxEst = g => { const x = b[COL.spA] * (ehA(g.casa, ano) - ehA(g.fora, ano)) + metade(g.casa, ano, b) - metade(g.fora, ano, b), k = SEIS.includes(g.comp) ? kG : 0, mc = Math.exp(b[COL.mu.SP] + b[COL.mando.SP] + x + k), mf = Math.exp(b[COL.mu.SP] - x + k); return { total: mc + mf, pesoCasa: mc / (mc + mf) }; };
  const ctx = g => (DEZ.includes(g.comp) ? ctxEst(g) : g.comp === 'CB' ? { ...cb, w: 1 } : { ...LIGA[g.comp], ...Kn[g.comp], w: 1 });
  return replay(jogos, forca, pre ? g => ({ ...ctx(g), w: 0 }) : ctx);
}
const memoR = {};
export const rodar = (m, pre = false) => (memoR[JSON.stringify(m) + pre] ||= Object.fromEntries(TODOS.map(a => [a, prever(a, m, pre)])));
export const dosSeis = x => SEIS.includes(x.jogo.comp), dosQuatro = x => QUATRO.includes(x.jogo.comp), nacional = x => !DEZ.includes(x.jogo.comp);
export const comN = x => div(x.jogo.casa, x.jogo.ano) === 'N' || div(x.jogo.fora, x.jogo.ano) === 'N';
// log-verossimilhança (negativa, sem a constante) do placar
const dev = x => x.lC - x.gc * Math.log(x.lC) + x.lF - x.gf * Math.log(x.lF);
function regraGols(cand, base, filtro) {
  const d = a => { const c = cand[a].filter(filtro), b = base[a].filter(filtro); return c.map((x, i) => dev(x) - dev(b[i])); }, anos = Object.fromEntries(ANOS_ESCOLHA.map(a => [a, media(d(a))]));
  const agregado = ic(ANOS_ESCOLHA.flatMap(d)), confirma = ic(d(ANO_CONFIRMA)), b = regraR1(cand, base, filtro), melhoram = ANOS_ESCOLHA.filter(a => anos[a] < 0).length;
  return { agregado, anos, melhoram, confirma, brier: b.agregado, adota: agregado.hi < 0 && melhoram >= 3 && confirma.media <= 0 && !(b.agregado.lo > 0) };
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(RAIZ, 'eval', 'dez_estados.mjs')) {
  const { W4, W10, S10, F10 } = MODELOS, saida = { passos: {} }, f4 = x => (x >= 0 ? '+' : '−') + Math.abs(x).toFixed(4);
  const mostrar = (rot, c, b, filtro, pre = false) => { const r = regraR1(rodar(c, pre), rodar(b, pre), filtro); console.log(linhaR1(rot, r)); return r; };
  console.log('1. O mesmo modelo, ajustado com dez estaduais, contra o do ar');
  const p1 = saida.passos.W10 = { seis: mostrar('   nos seis', W10, W4, dosSeis), outros: mostrar('   nos outros (nacionais e os quatro)', W10, W4, x => !dosSeis(x)), quatro: mostrar('     só os quatro estaduais', W10, W4, dosQuatro), nacionais: mostrar('     só os nacionais', W10, W4, nacional), cb: mostrar('     só a Copa do Brasil', W10, W4, x => x.jogo.comp === 'CB'), todos: mostrar('   todos', W10, W4, () => true) };
  saida.W10fica = p1.seis.agregado.media < 0 && p1.seis.melhoram >= 3 && !(p1.outros.agregado.lo > 0);
  console.log(`   ${saida.W10fica ? 'W10 fica' : 'fica W4'} pela régua\n`);
  const base = saida.W10fica ? W10 : W4; let atual = base, nome = saida.W10fica ? 'W10' : 'W4';
  console.log(`2. O degrau próprio do sem série, contra ${nome}, nos jogos com clube sem série`);
  const cands = [['S10', { ...S10, dez: base.dez }], ['F10', { ...F10, dez: base.dez }]].map(([n, m]) => { const r = { comN: mostrar(`   ${n}`, m, base, comN), seis: mostrar('     só nos seis', m, base, x => comN(x) && dosSeis(x)), quatro: mostrar('     só nos quatro', m, base, x => comN(x) && dosQuatro(x)), nacionais: mostrar('     só nos nacionais', m, base, x => comN(x) && nacional(x)) }; saida.passos[n] = r; return [n, m, r]; });
  const passam = cands.filter(([, , r]) => r.comN.adota).sort((a, b) => a[2].comN.agregado.media - b[2].comN.agregado.media);
  if (passam.length) [nome, atual] = passam[0]; console.log(`   fica ${nome}\n`);
  console.log(`3. O total de gols próprio dos seis, sobre ${nome}, pela log-verossimilhança do placar`);
  { const m = { ...atual, gols: true }, r = regraGols(rodar(m), rodar(atual), dosSeis), g = golsDosSeis(TODOS, atual), ctx = contextoDe(ajuste(TODOS, atual).b, 'SP'); saida.passos.G10 = { ...r, numero: `× ${Math.exp(g.k).toFixed(3)} (± ${g.ep.toFixed(3)}): ${(ctx.total * Math.exp(g.k)).toFixed(2)} gols, contra ${ctx.total.toFixed(2)}` };
    console.log(`   2022–25 ${f4(r.agregado.media)} [${f4(r.agregado.lo)}; ${f4(r.agregado.hi)}] n=${r.agregado.n} · anos ${r.melhoram}/4 (${ANOS_ESCOLHA.map(a => f4(r.anos[a])).join(' ')}) · 2026 ${f4(r.confirma.media)} [${f4(r.confirma.lo)}; ${f4(r.confirma.hi)}] · Brier ${f4(r.brier.media)} [${f4(r.brier.lo)}; ${f4(r.brier.hi)}] · ${r.adota ? 'ADOTA' : 'não adota'}; número em 2022–2026 ${saida.passos.G10.numero}`);
    if (r.adota) { atual = m; nome += ' + gols'; } }
  saida.fica = nome; console.log(`   fica ${nome}\n`);
  console.log('4. Visto da pré-temporada (não decide)');
  saida.pre = { W10: { seis: mostrar('   W10 × W4, nos seis', W10, W4, dosSeis, true), outros: mostrar('   W10 × W4, nos outros', W10, W4, x => !dosSeis(x), true) }, S10: mostrar('   S10 × W10, com sem série', S10, W10, comN, true), F10: mostrar('   F10 × W10, com sem série', F10, W10, comN, true) };
  saida.numeros = {}; console.log('\nNúmeros em 2022–2026');
  for (const [n, m] of Object.entries(MODELOS)) { const f = ajuste(TODOS, m), c = contextoDe(f.b, 'SP'), cb = contextoDe(f.b, 'CB'), x = (j, k = 1) => `${(f.b[j] * k).toFixed(3)} ± ${f.ep[j].toFixed(3)}`;
    const o = saida.numeros[n] = { jogos: f.jogos, B: x(COL.nivel.B), C: x(COL.nivel.C), D: x(COL.nivel.D), ...(m.n === 'proprio' ? { semSerie: x(COL.nivel.N) } : {}), ...(m.n === 'fora4' ? { semSerieFora4: x(COL.bonus[0]) } : {}), descontoSerieA: x(COL.spA), estaduais: `${c.total.toFixed(3)} gols, ${(100 * c.pesoCasa).toFixed(1)}%`, copaDoBrasil: `${cb.total.toFixed(2)} gols, ${(100 * cb.pesoCasa).toFixed(1)}%`, memoriaA: x(COL.memoria.A), flaPal: x(COL.flaPal), estadoMetade: Object.fromEntries(DEZ.map(u => [u, +(f.b[COL.uf[u]] * INTENSIDADE.uf).toFixed(3)])) };
    console.log(`   ${n}: ${JSON.stringify(o)}`); }
  console.log('\n5. De onde vem o ganho de W10 (não decide)'); const D = saida.depois = { grupos: {}, estados: {}, calibracao: {}, divisoes: {} }, n = COL.nivel;
  for (const [rot, cols] of [['só os degraus da B, C e D', [n.B, n.C, n.D]], ['só o efeito de cada estado', Object.values(COL.uf)], ['só gols, mando e desconto dos estaduais', [COL.mu.SP, COL.mando.SP, COL.spA]]]) D.grupos[rot] = mostrar(`   ${rot}, nos seis`, { troca: cols }, W4, dosSeis);
  for (const u of DEZ) { const d = TODOS.flatMap(a => { const c = rodar(W10)[a].filter(x => x.jogo.comp === u), b = rodar(W4)[a].filter(x => x.jogo.comp === u); return c.map((x, i) => brier(x, x.gc, x.gf) - brier(b[i], x.gc, x.gf)); }), i = D.estados[u] = ic(d); console.log(`   ${u}, 2022–2026: ${f4(i.media)} [${f4(i.lo)}; ${f4(i.hi)}] n=${i.n}`); }
  for (const [k, m] of [['W4', W4], ['W10', W10]]) { const L = TODOS.flatMap(a => rodar(m)[a].filter(dosSeis)), rnd = mulberry32(11), s = Array.from({ length: 600 }, () => calibracao(L.map(x => { const u = rnd(); return { pH: x.pH, pD: x.pD, pA: x.pA, gc: u < x.pH ? 1 : 0, gf: u < x.pH + x.pD ? 0 : 1 }; })).ece).sort((a, b) => a - b), pp = v => +(100 * v).toFixed(2);
    const c = D.calibracao[k] = { medido: pp(calibracao(L).ece), acaso: pp(s[300]), acaso90: [pp(s[30]), pp(s[570])] }; console.log(`   erro de calibração nos seis, ${k}: ${c.medido} pp; só o acaso, com o modelo certo: ${c.acaso} (90%: ${c.acaso90.join(' a ')})`); }
  const pts = (m, d) => TODOS.flatMap(a => rodar(m, true)[a].filter(x => dosSeis(x) && x.jogo.fase === 'liga' && div(x.jogo.casa, a) !== div(x.jogo.fora, a)).flatMap(x => { const p = x.gc > x.gf ? 3 : x.gc === x.gf ? 1 : 0, q = x.gf > x.gc ? 3 : x.gc === x.gf ? 1 : 0; return [...(div(x.jogo.casa, a) === d ? [[`${x.jogo.casa}|${a}`, 3 * x.pH + x.pD, p]] : []), ...(div(x.jogo.fora, a) === d ? [[`${x.jogo.fora}|${a}`, 3 * x.pA + x.pD, q]] : [])]; }));
  // IC por clube-temporada: os jogos do mesmo clube no mesmo ano não são independentes
  const icClube = L => { const g = {}; for (const [k, e, q] of L) (g[k] ||= []).push(q - e); const G = Object.values(g), rnd = mulberry32(7), ms = Array.from({ length: 4000 }, () => { let s = 0, t = 0; for (let i = 0; i < G.length; i++) { const x = G[(rnd() * G.length) | 0]; for (const v of x) s += v; t += x.length; } return s / t; }).sort((a, b) => a - b); return [+ms[100].toFixed(2), +ms[3899].toFixed(2)]; };
  for (const d of ['A', 'B', 'C', 'D', 'N']) { const a = pts(W4, d), z = pts(W10, d), x = D.divisoes[d] = { esperadoW4: +media(a.map(v => v[1])).toFixed(2), esperadoW10: +media(z.map(v => v[1])).toFixed(2), real: +media(z.map(v => v[2])).toFixed(2), sobra: +media(z.map(v => v[2] - v[1])).toFixed(2), ic: icClube(z), n: z.length }; console.log(`   ${d === 'N' ? 'sem série' : 'Série ' + d}, pontos por jogo na 1ª fase contra outra divisão, da pré-temporada: W4 ${x.esperadoW4}, W10 ${x.esperadoW10}, real ${x.real}; sobra ${x.sobra} [${x.ic.join('; ')}] n=${x.n}`); }
  fs.writeFileSync(path.join(RAIZ, 'eval', 'out', 'dez_estados.json'), JSON.stringify(saida, null, 1) + '\n');
}
