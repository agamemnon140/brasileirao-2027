// ESTUDO (15/12/2026, manhã): o time da Série A que joga o começo do estadual com reservas.
//
//   node eval/estaduais_reservas.mjs
//
// Pergunta do dono (15/12, 7h31): "Você chegou a rodar em anos anteriores a temporada inteira? No
// passado os times principais de alguns estados jogam com time reserva em parte do campeonato
// (ex. Flamengo esse ano). Assim talvez um pênalti temporário aos times da série A pode fazer mais
// sentido do que um bônus para os times sem divisão." O estudo de 14/12 (eval/estaduais_rj_mg_rs.mjs)
// testou o desconto da Série A só constante no campeonato inteiro (E2, E4) e adotou o degrau do
// clube sem série (E3). Aqui o desconto passa a ter duas partes: o começo do estadual e o resto.
//
// RÉGUA, ESCRITA ANTES DE RODAR (15/12/2026, 7h50):
//   Janela do começo: os jogos a menos de 21 dias do primeiro jogo do estadual naquele ano (as três
//   primeiras semanas; escolhida antes de olhar, pelo calendário: é quando o grande volta de férias).
//   P1  E3 (o que está no ar) com o desconto da Série A em duas partes, começo e resto, ajustadas
//       nos três estados, no lugar do −0,20 do Paulistão o campeonato todo.
//   P2  o mesmo desconto em duas partes, sem o degrau do clube sem série (a troca que o dono propõe).
//   Pela R1 de 03/12 nos jogos dos três estaduais, como em 14/12:
//     1. P1 contra E3. 2. P2 contra E3 (para tomar o lugar dele); P2 contra E0, informado.
//     Se só P1 passa: P1. Se só P2 passa: P2. Se os dois passam: P1 contra P2 decide se o degrau
//     ainda vale com o desconto em duas partes (passa: P1; não passa: P2, mais simples). Se nenhum
//     passa: fica E3.
//   A temporada inteira, informada (não decide): cada estadual de 2022 a 2026 visto do começo do
//   ano, com a força de partida e sem atualizar com nenhum jogo (o que o app mostra em 1º de
//   janeiro): pontos esperados de cada clube na 1ª fase contra os pontos que ele fez. Erro
//   quadrático médio por clube e a sobra média (feitos − esperados) por tipo de clube (Série A,
//   sem série, os outros), a da Série A separada em começo e resto.
//
// PARTE 2, RÉGUA ESCRITA ANTES DE RODAR (15/12/2026, 7h55). Pergunta do dono (7h43): "O desconto
// só nas primeiras semanas não passa? Tvz valendo para times grandes independente se são da série
// a (e não valendo para times pequenos ex Mirassol mesmo que sejam)". Grandes: a lista tradicional
// dos três estados, fixada antes de olhar (Flamengo, Fluminense, Vasco, Botafogo, Atlético-MG,
// Cruzeiro, Grêmio, Internacional), em qualquer série.
//   Q1  E3 com o desconto da Série A só nas três primeiras semanas (um número), nenhum depois.
//   Q2  E3 com o desconto dos grandes só nas três primeiras semanas (um número), nenhum depois.
//   Q3  E3 com o desconto dos grandes em duas partes, começo e resto (como P1, com os grandes).
//   Cada uma contra E3 pela R1. Nenhuma passa: fica E3. Passando mais de uma, fica a de maior
//   ganho agregado, salvo se ela não passar pela R1 contra uma que passou com menos números
//   (aí fica a mais simples). Aviso: com P1, P2 e estas três, são cinco candidatas contra o mesmo
//   E3; uma passagem por pouco pede cautela.
//
// PARTE 3, RÉGUA ESCRITA ANTES DE RODAR (15/12/2026, 8h05). Dono (7h51): "Inclua o Paulista nesses
// testes." O Paulistão hoje: 2,23 gols por jogo, 56,3% do mandante, desconto de −0,20 para todo
// clube da Série A daquele ano no A1 inteiro (Mirassol e Bragantino inclusive; ajustado em
// 2022–2026 junto com as séries, `descontoSerieANoPaulistao`) e o degrau paulista por divisão (C
// +0,098, D +0,288, sem série +0,462). Base S0: o que está no ar. Candidatas, com o desconto
// reajustado no A1 dos anos de treino (força de partida, gols e mando do fechamento fixos):
//   S1  Série A em duas partes, começo e resto.
//   S2  Série A só no começo, nenhum depois.
//   S3  grandes só no começo: Corinthians, Palmeiras, São Paulo e Santos, em qualquer série
//       (lista fixada antes de olhar); Mirassol, Bragantino e os outros da Série A sem desconto.
//   S4  grandes em duas partes.
// Começo no Paulistão: as seis primeiras rodadas do A1 (as datas do Paulistão no estudo são
// aproximadas, espalhadas por rodada; seis rodadas são cerca de três semanas, com jogo no meio da
// semana). Cada uma contra S0 pela R1 nos jogos do A1 de 2022 a 2026, mesma regra de escolha da
// parte 2. Temporada inteira de 1º de janeiro, na 1ª fase do A1, informada.
import fs from 'node:fs';
import path from 'node:path';
import { carregarBrasil, RAIZ } from './lib/dados.mjs';
import { carregarEstaduais, ESTADOS } from './lib/estaduais.mjs';
import { carregarPaulistao } from './lib/paulistao.mjs';
import { rhoDe, COL } from './lib/sementes.mjs';
import { ajustar, errosPadrao } from './lib/poisson.mjs';
import { fitDe } from './estadual.mjs';
import { INTENSIDADE } from './desenho.mjs';
import { regraR1, linhaR1, ANOS_ESCOLHA, ANO_CONFIRMA, media } from './lib/metricas.mjs';
import { prever, ajustarEstaduais, JANELA, FINAL, sitDe, ehA } from './estaduais_rj_mg_rs.mjs';

const B = carregarBrasil(), E = carregarEstaduais(), TODOS = [...ANOS_ESCOLHA, ANO_CONFIRMA];
const doEstadual = x => ESTADOS.includes(x.jogo.comp);
const tipo = (c, ano) => (B.divisao(c, ano) === 'A' ? 'A' : E.situacao(c, ano).div === 'N' ? 'N' : 'outros');
const CANDS = { E0: {}, E3: { degN: true }, P1: { degN: true, janela: true }, P2: { janela: true },
  Q1: { degN: true, janela: 'so' }, Q2: { degN: true, janela: 'so', grandes: true }, Q3: { degN: true, janela: true, grandes: true } };
const rodar = (cand, opt) => Object.fromEntries(TODOS.map(a => [a, prever(a, cand, opt)]));

// Parte 3: o Paulistão
const PA = carregarPaulistao(), GRANDES_SP = { '20001': 'Corinthians', '20002': 'Palmeiras', '20005': 'São Paulo', '20008': 'Santos' };
const treino = ano => ANOS_ESCOLHA.filter(a => a !== ano), cedoSP = g => g.rodada <= 6;
const levaSP = (cand, c, ano) => (cand.grandes ? (c in GRANDES_SP ? 1 : 0) : ehA(c, ano));
const CANDS_SP = { S1: { janela: true }, S2: { janela: 'so' }, S3: { janela: 'so', grandes: true }, S4: { janela: true, grandes: true } };
const memoSP = {};
function ajustarSP(anos, cand) {
  return (memoSP[anos.join() + JSON.stringify(cand)] ||= (() => {
    const fit = fitDe(anos, FINAL), muS = fit.b[COL.mu.SP], hS = fit.b[COL.mando.SP], L = [], rho = (c, a) => rhoDe(sitDe(c, a), FINAL, fit.b, INTENSIDADE);
    for (const g of PA.jogos) {
      if (!anos.includes(g.ano) || g.sigla !== 'A1') continue;
      const d = rho(g.casa, g.ano) - rho(g.fora, g.ano), a = levaSP(cand, g.casa, g.ano) - levaSP(cand, g.fora, g.ano), x = [];
      if (cedoSP(g)) x.push([1, a]); else if (cand.janela !== 'so') x.push([0, a]);
      L.push({ y: g.gc, o: d + muS + hS, x }); L.push({ y: g.gf, o: -d + muS, x: x.map(([j, u]) => [j, -u]) });
    }
    const ridge = cand.janela === 'so' ? [1e6, 0] : [0, 0], f = ajustar(L, 2, { ridge }), ep = errosPadrao(L, f.b, ridge);
    return { resto: cand.janela === 'so' ? 0 : f.b[0], cedo: f.b[1], epResto: ep[0], epCedo: ep[1], dA0: fit.b[COL.spA] };
  })());
}
const rodarSP = (cand, opt = {}) => Object.fromEntries(TODOS.map(a => { const f = ajustarSP(treino(a), cand);
  return [a, prever(a, { degN: true }, { ...opt, descontoSP: (g, c) => (levaSP(cand, c, a) ? (cedoSP(g) ? f.cedo : f.resto) : 0) })]; }));
const doA1 = x => x.jogo.comp === 'SP' && x.jogo.sigla === 'A1';
function temporadaSP(R, cand) {
  const porTipo = {}, esp = {}, fez = {}, soma = (k, v) => { (porTipo[k] ||= []).push(v); };
  for (const ano of TODOS) for (const x of R[ano].filter(x => doA1(x) && x.jogo.numFase === 1)) {
    const g = x.jogo, ec = 3 * x.pH + x.pD, ef = 3 * x.pA + x.pD, rc = g.gc > g.gf ? 3 : g.gc === g.gf ? 1 : 0, rf = g.gf > g.gc ? 3 : g.gc === g.gf ? 1 : 0;
    for (const [c, e, r] of [[g.casa, ec, rc], [g.fora, ef, rf]]) {
      const k = `${ano}|${c}`; esp[k] = (esp[k] || 0) + e; fez[k] = (fez[k] || 0) + r;
      const A = ehA(c, ano), G = c in GRANDES_SP; soma(G ? 'grandes' : A ? 'Série A pequeno' : sitDe(c, ano).div === 'N' ? 'sem série' : 'outros', r - e);
      if (G) soma(cedoSP(g) ? 'grandes no começo' : 'grandes no resto', r - e);
      if (A && !G) soma(cedoSP(g) ? 'Série A pequeno no começo' : 'Série A pequeno no resto', r - e);
    }
  }
  const ks = Object.keys(esp), eqm = f => Math.sqrt(media(ks.filter(f).map(k => (fez[k] - esp[k]) ** 2)));
  return { eqm: { '2022–25': +eqm(k => !k.startsWith('2026')).toFixed(2), 2026: +eqm(k => k.startsWith('2026')).toFixed(2) }, sobraPorJogo: Object.fromEntries(Object.entries(porTipo).map(([k, v]) => [k, { media: +media(v).toFixed(3), jogos: v.length }])) };
}

// A temporada inteira vista de 1º de janeiro: pontos esperados × feitos na 1ª fase
function temporadaInteira(R) {
  const linhas = [], porTipo = {}, soma = (k, v) => { (porTipo[k] ||= []).push(v); };
  for (const ano of TODOS) for (const uf of ESTADOS) {
    const esp = {}, fez = {};
    for (const x of R[ano].filter(x => x.jogo.comp === uf && x.jogo.fase === 'liga')) {
      const g = x.jogo, ec = 3 * x.pH + x.pD, ef = 3 * x.pA + x.pD, rc = g.gc > g.gf ? 3 : g.gc === g.gf ? 1 : 0, rf = g.gf > g.gc ? 3 : g.gc === g.gf ? 1 : 0;
      for (const [c, e, r] of [[g.casa, ec, rc], [g.fora, ef, rf]]) {
        esp[c] = (esp[c] || 0) + e; fez[c] = (fez[c] || 0) + r;
        const t = tipo(c, ano); soma(t, r - e); if (t === 'A') soma(g.dia < JANELA ? 'A no começo' : 'A no resto', r - e);
      }
    }
    for (const c of Object.keys(esp)) linhas.push({ ano, uf, c, esp: esp[c], fez: fez[c] });
  }
  const eqm = l => Math.sqrt(media(l.map(x => (x.fez - x.esp) ** 2)));
  return { eqm: { '2022–25': +eqm(linhas.filter(x => x.ano < 2026)).toFixed(2), 2026: +eqm(linhas.filter(x => x.ano === 2026)).toFixed(2) },
    sobraPorJogo: Object.fromEntries(Object.entries(porTipo).map(([k, v]) => [k, { media: +media(v).toFixed(3), jogos: v.length }])), linhas };
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(RAIZ, 'eval', 'estaduais_reservas.mjs')) {
  const cedo = E.jogos.filter(g => g.dia < JANELA);
  console.log(`Janela do começo: ${JANELA} dias; ${cedo.length} de ${E.jogos.length} jogos, ${cedo.filter(g => B.divisao(g.casa, g.ano) === 'A' || B.divisao(g.fora, g.ano) === 'A').length} com clube da Série A\n`);
  const R = Object.fromEntries(Object.entries(CANDS).map(([k, c]) => [k, rodar(c)]));
  const saida = { regua: 'R1 nos jogos dos três estaduais; P1 × E3, P2 × E3, P1 × P2 se os dois passam', janela: JANELA, comparacoes: {} };
  const cmp = (a, b) => { const r = regraR1(R[a], R[b], doEstadual); saida.comparacoes[`${a} × ${b}`] = r; console.log(linhaR1(`${a} × ${b}`, r)); for (const uf of ESTADOS) console.log(linhaR1(`   ${uf}`, regraR1(R[a], R[b], x => x.jogo.comp === uf))); return r.adota; };
  const p1 = cmp('P1', 'E3'), p2 = cmp('P2', 'E3'); cmp('P2', 'E0');
  const fica = p1 && p2 ? (cmp('P1', 'P2') ? 'P1' : 'P2') : p1 ? 'P1' : p2 ? 'P2' : 'E3';
  saida.fica = fica;
  // os números de cada candidata, ajustados em 2022–2026
  for (const k of ['P1', 'P2']) { const f = ajustarEstaduais(TODOS, CANDS[k]); saida[`numeros${k}`] = { dAcomeco: `${f.b.at(-1).toFixed(3)} ± ${f.ep.at(-1).toFixed(3)}`, dAresto: `${f.b[6].toFixed(3)} ± ${f.ep[6].toFixed(3)}`, ...(CANDS[k].degN ? { degN: Object.fromEntries(ESTADOS.map((u, i) => [u, `${f.b[7 + i].toFixed(3)} ± ${f.ep[7 + i].toFixed(3)}`])) } : {}) }; }
  console.log(`\nFica: ${fica}\nNúmeros (2022–2026): P1 ${JSON.stringify(saida.numerosP1)}\n  P2 ${JSON.stringify(saida.numerosP2)}`);
  // a temporada inteira, de 1º de janeiro
  console.log('\nTemporada inteira vista de 1º de janeiro (sem atualizar com jogo nenhum): 1ª fase, pontos feitos − esperados');
  saida.temporadaInteira = {};
  for (const k of Object.keys(CANDS)) {
    const t = temporadaInteira(rodar(CANDS[k], { preTemporada: true })); saida.temporadaInteira[k] = { eqm: t.eqm, sobraPorJogo: t.sobraPorJogo };
    console.log(`  ${k}: erro por clube ${t.eqm['2022–25']} pts (2022–25), ${t.eqm[2026]} (2026) · sobra por jogo: ${Object.entries(t.sobraPorJogo).map(([a, b]) => `${a} ${b.media >= 0 ? '+' : ''}${b.media.toFixed(3)} (${b.jogos})`).join(' · ')}`);
    if (k === 'E3') saida.clubesE3 = t.linhas.filter(x => tipo(x.c, x.ano) === 'A').map(x => `${x.ano} ${x.uf} ${B.nomes[x.c]}: esperado ${x.esp.toFixed(1)}, fez ${x.fez}`);
  }
  // parte 2
  console.log('\nParte 2 (régua das 7h55)');
  const passa = {};
  for (const k of ['Q1', 'Q2', 'Q3']) passa[k] = cmp(k, 'E3');
  const nPar = { Q1: 1, Q2: 1, Q3: 2 }, ganho = k => saida.comparacoes[`${k} × E3`].agregado.media, ok = Object.keys(passa).filter(k => passa[k]).sort((a, b) => ganho(a) - ganho(b));
  let fica2 = ok[0] || 'E3';
  for (const k of ok.slice(1)) if (nPar[k] < nPar[fica2] && !cmp(fica2, k)) fica2 = k;
  saida.fica2 = fica2;
  for (const k of ['Q1', 'Q2', 'Q3']) { const f = ajustarEstaduais(TODOS, CANDS[k]); saida[`numeros${k}`] = { dAcomeco: `${f.b.at(-1).toFixed(3)} ± ${f.ep.at(-1).toFixed(3)}`, ...(k === 'Q3' ? { dAresto: `${f.b[6].toFixed(3)} ± ${f.ep[6].toFixed(3)}` } : {}), degN: Object.fromEntries(ESTADOS.map((u, i) => [u, +f.b[7 + i].toFixed(3)])) }; }
  console.log(`Fica: ${fica2}\nNúmeros (2022–2026): Q1 ${JSON.stringify(saida.numerosQ1)}\n  Q2 ${JSON.stringify(saida.numerosQ2)}\n  Q3 ${JSON.stringify(saida.numerosQ3)}`);
  for (const k of ['Q1', 'Q2', 'Q3']) { const t = temporadaInteira(rodar(CANDS[k], { preTemporada: true })); saida.temporadaInteira[k] = { eqm: t.eqm, sobraPorJogo: t.sobraPorJogo };
    console.log(`  ${k} de 1º de janeiro: erro por clube ${t.eqm['2022–25']} pts (2022–25), ${t.eqm[2026]} (2026) · sobra por jogo: ${Object.entries(t.sobraPorJogo).map(([a, b]) => `${a} ${b.media >= 0 ? '+' : ''}${b.media.toFixed(3)}`).join(' · ')}`); }
  // parte 3: o Paulistão
  console.log('\nParte 3 (régua das 8h05): Paulistão A1');
  const RS = Object.fromEntries(Object.entries(CANDS_SP).map(([k, c]) => [k, rodarSP(c)])); RS.S0 = R.E3;
  const cmpSP = (a, b) => { const r = regraR1(RS[a], RS[b], doA1); saida.comparacoes[`${a} × ${b} (A1)`] = r; console.log(linhaR1(`${a} × ${b}`, r)); return r.adota; };
  const passaSP = {}; for (const k of Object.keys(CANDS_SP)) passaSP[k] = cmpSP(k, 'S0');
  const nParSP = { S1: 2, S2: 1, S3: 1, S4: 2 }, ganhoSP = k => saida.comparacoes[`${k} × S0 (A1)`].agregado.media, okSP = Object.keys(passaSP).filter(k => passaSP[k]).sort((a, b) => ganhoSP(a) - ganhoSP(b));
  let fica3 = okSP[0] || 'S0';
  for (const k of okSP.slice(1)) if (nParSP[k] < nParSP[fica3] && !cmpSP(fica3, k)) fica3 = k;
  saida.fica3 = fica3;
  const f0 = ajustarSP(TODOS, {}); console.log(`Fica: ${fica3}\nNúmeros (2022–2026), desconto no A1: no ar ${f0.dA0.toFixed(3)} o campeonato todo`);
  for (const [k, c] of Object.entries(CANDS_SP)) { const f = ajustarSP(TODOS, c); saida[`numeros${k}`] = { comeco: `${f.cedo.toFixed(3)} ± ${f.epCedo.toFixed(3)}`, resto: c.janela === 'so' ? 0 : `${f.resto.toFixed(3)} ± ${f.epResto.toFixed(3)}` }; console.log(`  ${k}: começo ${saida[`numeros${k}`].comeco}, resto ${saida[`numeros${k}`].resto}`); }
  saida.temporadaSP = {};
  for (const [k, c] of [['S0', null], ...Object.entries(CANDS_SP)]) {
    const t = temporadaSP(c ? rodarSP(c, { preTemporada: true }) : rodar({ degN: true }, { preTemporada: true })); saida.temporadaSP[k] = t;
    console.log(`  ${k} de 1º de janeiro: erro por clube ${t.eqm['2022–25']} pts (2022–25), ${t.eqm[2026]} (2026) · sobra por jogo: ${Object.entries(t.sobraPorJogo).map(([a, b]) => `${a} ${b.media >= 0 ? '+' : ''}${b.media.toFixed(3)} (${b.jogos})`).join(' · ')}`);
  }
  fs.writeFileSync(path.join(RAIZ, 'eval', 'out', 'estaduais_reservas.json'), JSON.stringify(saida, (k, v) => (k === 'prevs' ? undefined : v), 1) + '\n');
}
