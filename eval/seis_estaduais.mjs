// CONFERÊNCIA (15/12/2026, tarde): Paranaense, Catarinense, Pernambucano, Baiano, Cearense e Goiano com
// os números que já estão no ar para São Paulo, Rio, Minas e Rio Grande do Sul.
//
//   node eval/seis_estaduais.mjs   ->  eval/out/seis_estaduais.json
//
// O modelo no ar (W + IE4, eval/estaduais_simples2.mjs e eval/estaduais_ie4_outros.mjs), ajustado SEM
// estes seis estados e sem o ano previsto, prevê os jogos deles de 2022 a 2026: 2,22 gols, 56,4% do
// mandante, o desconto do clube da Série A, o sem série como Série D e o efeito do estado inteiro dentro
// do estadual. Ninguém olhou para estes jogos antes. Placar do tempo normal, da 1ª fase às finais.
// Paraná só tem 2026 e Santa Catarina não tem 2022: entram nos anos que têm.
//
// RÉGUA, ESCRITA ANTES DE RODAR. O ponto de partida é não criar parâmetro (proposta aceita pelo dono em
// 15/12, 13h49: "começar com os números dos quatro, só mudar se errar de forma clara").
//   0. Serve para alguma coisa? O modelo tem de bater, no Brier dos seis juntos em 2022–2026, a previsão
//      fixa com a frequência de vitória do mandante, empate e derrota dos outros anos (IC de 95% abaixo
//      de zero). Se não bater, os seis não vão ao ar assim.
//   1. Erro claro = candidata que passa pela R1 de 03/12 (eval/lib/metricas.mjs) nos jogos dos seis,
//      contra a última que entrou, nesta ordem, da mais simples à mais pesada, cada uma ajustada nos
//      jogos dos seis nos anos de treino, com a força de partida fixa:
//        S1  gols e mando comuns aos seis (dois números)
//        S2  desconto do clube da Série A próprio dos seis (um número; o do ar é premissa do dono, e
//            uma mudança aqui só vai ao ar com o aval dele)
//        S3  um degrau do clube da Série D ou sem série dentro destes estaduais (um número)
//        S4  gols e mando de cada estado (doze números; Paraná fica com os da última adotada, porque um
//            ano só não dá treino e prova)
//   2. Por estado, para saber onde olhar (não decide): gols por jogo e fatia do mandante, reais e
//      previstos, com IC de 95% da diferença; e os pontos por jogo de cada divisão na 1ª fase, vistos da
//      pré-temporada, reais e esperados.
//   3. (Acrescentado DEPOIS de ver 1 e 2, e por isso não decide: só leva a pergunta ao dono.) A S3 juntava
//      o clube da Série D e o sem série, e os dois erram para lados opostos. S5: o degrau só do sem
//      série dentro destes estaduais (um número), pela mesma R1; e, com ele, o da Série D (S6).
import fs from 'node:fs';
import path from 'node:path';
import { carregarBrasil, SERIES, RAIZ } from './lib/dados.mjs';
import { carregarPaulistao } from './lib/paulistao.mjs';
import { carregarEstaduais } from './lib/estaduais.mjs';
import { carregarSeis, SEIS, ANOS_DE } from './lib/seisEstaduais.mjs';
import { rhoDe, contextoDe, COL } from './lib/sementes.mjs';
import { ajustar, errosPadrao } from './lib/poisson.mjs';
import { replay, forcaSimetrica, normalizadores } from './lib/replay.mjs';
import { regraR1, linhaR1, ic, brier, media, ANOS_ESCOLHA, ANO_CONFIRMA } from './lib/metricas.mjs';
import { LIGA } from './copa_do_brasil.mjs';
import { INTENSIDADE } from './desenho.mjs';
import { sitDe as sit4 } from './estaduais_rj_mg_rs.mjs';
import { modelo, ajuste } from './estaduais_simples2.mjs';

const B = carregarBrasil(), PA = carregarPaulistao(), E = carregarEstaduais(), X = carregarSeis();
const TODOS = [...ANOS_ESCOLHA, ANO_CONFIRMA], treino = ano => ANOS_ESCOLHA.filter(a => a !== ano), W = modelo(true);
const sit = (c, ano) => (X.ufDe[c] ? X.situacao(c, ano) : sit4(c, ano)), div = (c, ano) => sit(c, ano).div;
const ehA = (c, ano) => (div(c, ano) === 'A' ? 1 : 0), ehDN = (c, ano, so = null) => ((so ? [so] : ['D', 'N']).includes(div(c, ano)) ? 1 : 0);
// a força do clube dentro do estadual: a de partida e a outra metade do efeito do estado (IE4)
const metade = (c, ano, b) => { const s = sit(c, ano); return ['D', 'N'].includes(s.div) && COL.uf[s.uf] !== undefined ? (1 - INTENSIDADE.uf) * b[COL.uf[s.uf]] : 0; };

// Ajuste dos números dos seis nos anos dados, com a força de partida fixa.
const K = SEIS.length, C = { mu: 0, mando: 1, dA: 2, dn: 3, n: 4, d: 5, muE: k => 6 + k, mandoE: k => 6 + K + k }, NPAR = 6 + 2 * K, memo = {};
function ajustarSeis(anos, cand) {
  return (memo[anos.join() + JSON.stringify(cand)] ||= (() => {
    const f = ajuste(anos.filter(a => ANOS_ESCOLHA.includes(a) || a === ANO_CONFIRMA), W), b = f.b, L = [], muS = b[COL.mu.SP], hS = b[COL.mando.SP], dS = b[COL.spA];
    for (const g of X.jogos) {
      if (!anos.includes(g.ano)) continue;
      const k = SEIS.indexOf(g.comp), a = ehA(g.casa, g.ano) - ehA(g.fora, g.ano), n = ehDN(g.casa, g.ano) - ehDN(g.fora, g.ano);
      const d = rhoDe(sit(g.casa, g.ano), f.v, b, INTENSIDADE) + metade(g.casa, g.ano, b) - rhoDe(sit(g.fora, g.ano), f.v, b, INTENSIDADE) - metade(g.fora, g.ano, b);
      const x = [], o = cand.dA ? d : d + dS * a; if (cand.dA && a) x.push([C.dA, a]); if (cand.dn && n) x.push([C.dn, n]);
      for (const [q, j, z] of [['N', C.n, cand.n], ['D', C.d, cand.d]]) { const u = ehDN(g.casa, g.ano, q) - ehDN(g.fora, g.ano, q); if (z && u) x.push([j, u]); }
      const proprio = cand.porEstado && g.comp !== 'PR', mu = proprio ? [[C.muE(k), 1]] : cand.gols ? [[C.mu, 1]] : [], ma = proprio ? [[C.mandoE(k), 1]] : cand.gols ? [[C.mando, 1]] : [], fixo = !proprio && !cand.gols;
      L.push({ y: g.gc, o: o + (fixo ? muS + hS : 0), x: [...mu, ...ma, ...x] }, { y: g.gf, o: -o + (fixo ? muS : 0), x: [...mu, ...x.map(([j, u]) => [j, -u])] });
    }
    const usa = new Array(NPAR).fill(false); for (const l of L) for (const [j] of l.x) usa[j] = true;
    const ridge = usa.map(u => (u ? 0 : 1e6)), r = L.some(l => l.x.length) ? ajustar(L, NPAR, { ridge }) : { b: new Array(NPAR).fill(0) };
    return { fit: f, b: r.b, ep: L.some(l => l.x.length) ? errosPadrao(L, r.b, ridge) : null, jogos: L.length / 2 };
  })());
}
// gols do mandante e do visitante entre iguais num estado, pela candidata
function golsDe(uf, cand, a) {
  const b = a.fit.b, k = SEIS.indexOf(uf), proprio = cand.porEstado && uf !== 'PR' && a.b[C.muE(k)];
  const mu = proprio ? a.b[C.muE(k)] : cand.gols ? a.b[C.mu] : b[COL.mu.SP], h = proprio ? a.b[C.mandoE(k)] : cand.gols ? a.b[C.mando] : b[COL.mando.SP];
  return { mu, h, total: Math.exp(mu) * (1 + Math.exp(h)), pesoCasa: Math.exp(h) / (1 + Math.exp(h)), dA: cand.dA ? a.b[C.dA] : b[COL.spA], dn: cand.dn ? a.b[C.dn] : 0, n: cand.n ? a.b[C.n] : 0, d: cand.d ? a.b[C.d] : 0 };
}

// Replay de um ano: nacionais, Copa do Brasil, os quatro estaduais do ar e os seis, em ordem de data.
export function prever(ano, cand = {}, pre = false) {
  const a = ajustarSeis(treino(ano), cand), b = a.fit.b, v = a.fit.v, N = Object.fromEntries(SEIS.map(u => [u, golsDe(u, cand, a)]));
  const do4 = g => ({ ...g, ord: 0 }), jogos = [...B.jogos.filter(g => g.ano === ano).map(g => ({ ...g, ord: 1 })), ...[...PA.jogos, ...E.jogos, ...X.jogos].filter(g => g.ano === ano).map(do4)].sort((p, q) => p.data.localeCompare(q.data) || p.ord - q.ord);
  const clubes = [...new Set(jogos.flatMap(g => [g.casa, g.fora]))], forca = forcaSimetrica(Object.fromEntries(clubes.map(c => [c, rhoDe(sit(c, ano), v, b, INTENSIDADE)])));
  const Kn = Object.fromEntries(SERIES.map(s => [s, normalizadores(clubes.filter(c => B.divisao(c, ano) === s), forca)])), cb = contextoDe(b, 'CB');
  const quatro = { mu: b[COL.mu.SP], h: b[COL.mando.SP], dA: b[COL.spA], dn: 0, n: 0, d: 0 };
  const ctxEst = (g, n) => { const x = n.dA * (ehA(g.casa, ano) - ehA(g.fora, ano)) + n.dn * (ehDN(g.casa, ano) - ehDN(g.fora, ano)) + n.n * (ehDN(g.casa, ano, 'N') - ehDN(g.fora, ano, 'N')) + n.d * (ehDN(g.casa, ano, 'D') - ehDN(g.fora, ano, 'D')) + metade(g.casa, ano, b) - metade(g.fora, ano, b), mc = Math.exp(n.mu + n.h + x), mf = Math.exp(n.mu - x); return { total: mc + mf, pesoCasa: mc / (mc + mf) }; };
  const ctx = g => (N[g.comp] ? ctxEst(g, N[g.comp]) : ['SP', 'RJ', 'MG', 'RS'].includes(g.comp) ? ctxEst(g, quatro) : g.comp === 'CB' ? { ...cb, w: 1 } : { ...LIGA[g.comp], ...Kn[g.comp], w: 1 });
  return replay(jogos, forca, pre ? g => ({ ...ctx(g), w: 0 }) : ctx);
}
const rodar = (cand, pre = false) => Object.fromEntries(TODOS.map(a => [a, prever(a, cand, pre)]));

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(RAIZ, 'eval', 'seis_estaduais.mjs')) {
  const dosSeis = x => SEIS.includes(x.jogo.comp), saida = { modelo: 'W + IE4 ajustado sem os seis estados e sem o ano previsto', jogos: Object.fromEntries(SEIS.map(u => [u, Object.fromEntries(ANOS_DE[u].map(a => [a, X.jogos.filter(g => g.comp === u && g.ano === a).length]))])) };
  console.log(`Jogos: ${SEIS.map(u => `${u} ${ANOS_DE[u].map(a => saida.jogos[u][a]).join('/')}`).join(' · ')} = ${X.jogos.length}`);
  const S0 = rodar({});
  // 0. contra a frequência fixa dos outros anos
  const freq = ano => { const js = X.jogos.filter(g => g.ano !== ano), n = js.length; return { pH: js.filter(g => g.gc > g.gf).length / n, pD: js.filter(g => g.gc === g.gf).length / n, pA: js.filter(g => g.gc < g.gf).length / n }; };
  const contra = filtro => { const d = [], m = []; for (const a of TODOS) { const f = freq(a); for (const r of S0[a].filter(x => dosSeis(x) && filtro(x))) { const y = brier(r, r.gc, r.gf); m.push(y); d.push(y - brier(f, r.gc, r.gf)); } } return { brier: +media(m).toFixed(4), dif: ic(d) }; };
  saida.utilidade = { seis: contra(() => true), ...Object.fromEntries(SEIS.map(u => [u, contra(x => x.jogo.comp === u)])) };
  saida.serve = saida.utilidade.seis.dif.hi < 0;
  for (const [u, r] of Object.entries(saida.utilidade)) console.log(`0. ${u}: Brier ${r.brier}; contra a frequência fixa ${r.dif.media.toFixed(4)} [${r.dif.lo.toFixed(4)}; ${r.dif.hi.toFixed(4)}] n=${r.dif.n}`);
  console.log(`   ${saida.serve ? 'serve' : 'NÃO serve'} pela régua\n`);
  // 1. as candidatas
  let atual = ['S0', {}], R = S0; saida.passos = [];
  for (const [nome, mais] of [['S1', { gols: true }], ['S2', { dA: true }], ['S3', { dn: true }], ['S4', { porEstado: true }]]) {
    const cand = { ...atual[1], ...mais }, T = rodar(cand), r = regraR1(T, R, dosSeis), n = ajustarSeis(TODOS, cand);
    const num = cand.porEstado ? Object.fromEntries(SEIS.map(u => { const g = golsDe(u, cand, n); return [u, `${g.total.toFixed(2)} gols, ${(100 * g.pesoCasa).toFixed(1)}%`]; })) : (g => ({ total: +g.total.toFixed(2), pesoCasa: +g.pesoCasa.toFixed(3), ...(cand.dA ? { descontoSerieA: `${g.dA.toFixed(3)} ± ${n.ep[C.dA].toFixed(3)}` } : {}), ...(cand.dn ? { degrauDN: `${g.dn.toFixed(3)} ± ${n.ep[C.dn].toFixed(3)}` } : {}) }))(golsDe('SC', cand, n));
    saida.passos.push({ nome, sobre: atual[0], r1: r, numeros2022a2026: num }); console.log(linhaR1(`1. ${nome} × ${atual[0]}`, r)); console.log(`     números em 2022–2026: ${JSON.stringify(num)}`);
    for (const u of SEIS) if (u !== 'PR') { const d = TODOS.flatMap(a => { const c = T[a].filter(x => x.jogo.comp === u), b0 = R[a].filter(x => x.jogo.comp === u); return c.map((x, i) => brier(x, x.gc, x.gf) - brier(b0[i], x.gc, x.gf)); }), i = ic(d); console.log(`     ${u}: ${i.media.toFixed(4)} [${i.lo.toFixed(4)}; ${i.hi.toFixed(4)}] n=${i.n}`); }
    if (r.adota) { atual = [nome, cand]; R = T; }
  }
  saida.fica = atual[0]; console.log(`   fica: ${atual[0]}\n`);
  // 2. onde olhar
  saida.porEstado = {};
  for (const u of ['seis', ...SEIS]) {
    const L = TODOS.flatMap(a => S0[a].filter(x => dosSeis(x) && (u === 'seis' || x.jogo.comp === u))), g = ic(L.map(x => x.gc + x.gf - x.lC - x.lF)), m = ic(L.map(x => (x.gc - x.gf) - (x.lC - x.lF)));
    const s = k => L.reduce((t, x) => t + x[k], 0), o = saida.porEstado[u] = { n: L.length, gols: [+((s('lC') + s('lF')) / L.length).toFixed(2), +((s('gc') + s('gf')) / L.length).toFixed(2)], difGols: g, fatiaMandante: [+(s('lC') / (s('lC') + s('lF'))).toFixed(3), +(s('gc') / (s('gc') + s('gf'))).toFixed(3)], difSaldo: m };
    console.log(`2. ${u}: gols por jogo previstos ${o.gols[0]}, reais ${o.gols[1]} (dif ${g.media.toFixed(2)} [${g.lo.toFixed(2)}; ${g.hi.toFixed(2)}]); fatia do mandante prevista ${(100 * o.fatiaMandante[0]).toFixed(1)}%, real ${(100 * o.fatiaMandante[1]).toFixed(1)}% (saldo do mandante por jogo, dif ${m.media.toFixed(2)} [${m.lo.toFixed(2)}; ${m.hi.toFixed(2)}])`);
  }
  const P0 = rodar({}, true); saida.porDivisao = {};
  for (const u of ['seis', ...SEIS]) {
    const linha = [];
    for (const d of ['A', 'B', 'C', 'D', 'N']) {
      const pts = []; for (const a of TODOS) for (const x of P0[a].filter(x => dosSeis(x) && (u === 'seis' || x.jogo.comp === u) && x.jogo.fase === 'liga' && div(x.jogo.casa, a) !== div(x.jogo.fora, a))) {
        const p = x.gc > x.gf ? 3 : x.gc === x.gf ? 1 : 0, q = x.gf > x.gc ? 3 : x.gc === x.gf ? 1 : 0;
        if (div(x.jogo.casa, a) === d) pts.push([3 * x.pH + x.pD, p]); if (div(x.jogo.fora, a) === d) pts.push([3 * x.pA + x.pD, q]); }
      if (pts.length < 15) continue; const i = ic(pts.map(([e, r]) => r - e)); (saida.porDivisao[u] ||= {})[d] = { n: pts.length, esperado: +media(pts.map(x => x[0])).toFixed(2), real: +media(pts.map(x => x[1])).toFixed(2), dif: i };
      linha.push(`${d === 'N' ? 'sem série' : d} ${media(pts.map(x => x[0])).toFixed(2)}→${media(pts.map(x => x[1])).toFixed(2)}${i.lo > 0 || i.hi < 0 ? '*' : ''} (${pts.length})`);
    }
    console.log(`   ${u}, pontos por jogo na 1ª fase contra clube de outra divisão, esperado→real (* = IC de 95% não pega o zero): ${linha.join(' · ')}`);
  }
  // 3. depois de ver (não decide)
  saida.depoisDeVer = []; let base = R, sobre = saida.fica;
  for (const [nome, cand] of [['S5', { ...atual[1], n: true }], ['S6', { ...atual[1], n: true, d: true }]]) {
    const T = rodar(cand), r = regraR1(T, base, dosSeis), n = ajustarSeis(TODOS, cand), num = { semSerie: `${n.b[C.n].toFixed(3)} ± ${n.ep[C.n].toFixed(3)}`, ...(cand.d ? { serieD: `${n.b[C.d].toFixed(3)} ± ${n.ep[C.d].toFixed(3)}` } : {}) };
    const porAno = Object.fromEntries(ANOS_ESCOLHA.map(a => [a, +ajustarSeis(treino(a), cand).b[C.n].toFixed(3)])), porUf = {};
    console.log(`\n${linhaR1(`3. ${nome} × ${sobre}`, r)}\n     números em 2022–2026: ${JSON.stringify(num)}; sem série com cada ano fora: ${JSON.stringify(porAno)}`);
    for (const u of SEIS) { const d = TODOS.flatMap(a => { const c = T[a].filter(x => x.jogo.comp === u), b0 = base[a].filter(x => x.jogo.comp === u); return c.map((x, i) => brier(x, x.gc, x.gf) - brier(b0[i], x.gc, x.gf)); }), i = porUf[u] = ic(d); console.log(`     ${u}: ${i.media.toFixed(4)} [${i.lo.toFixed(4)}; ${i.hi.toFixed(4)}] n=${i.n}`); }
    saida.depoisDeVer.push({ nome, sobre, r1: r, numeros2022a2026: num, semSerieSemOAno: porAno, porUf }); base = T; sobre = nome;
  }
  fs.writeFileSync(path.join(RAIZ, 'eval', 'out', 'seis_estaduais.json'), JSON.stringify(saida, null, 1) + '\n');
}
