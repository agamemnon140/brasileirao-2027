// A FORÇA PRÓPRIA DE CADA CLUBE ESTRANGEIRO, PELO RANKING DA CONMEBOL (14/12/2026).
//
//   node eval/forca_estrangeiros.mjs     (cerca de dois minutos; grava eval/out/forca_estrangeiros.txt e .json)
//   node eval/copas_horizonte.mjs --forca-estrangeiros    (o backtest de 2022–2026 com ela; cinco minutos)
//
// Pedido do dono: "acho que o ajuste dos times de cada país fora do Brasil pelo ranking da
// Conmebol pode resolver as duas coisas de uma vez (fortalecendo os argentinos fortes)".
//
// O que motivou: nas semifinais da Libertadores de dez temporadas, o motor põe 9,5 clubes de
// fora do Brasil e da Argentina e houve 4 (chance de 1,8% se o motor estivesse certo); a
// Argentina, 9,3 contra 13. Na Sul-Americana os três blocos estão dentro da faixa. No motor,
// todo clube de um país tem a mesma força: Belgrano vale River.
//
// A CANDIDATA (P3 no motor). O estrangeiro entra com o degrau do país mais κ·√(pontos +
// histórico): pontos nas duas copas da Conmebol de 2016 até o ano anterior, em milhares, cada
// ano valendo 0,7 do seguinte; histórico, o coeficiente do ranking oficial de 2026 (até 2015),
// em milhares. É a medida do modelo de títulos nacionais e da P3 de eval/continentais.mjs, que
// lá passou na R1 (−0,0068). Ajustada aqui no motor único, com a partida do motor (KG) e os
// degraus refeitos (D1, eval/brasil_paises.mjs), contra os quais é comparada.
//
// RÉGUA, escrita antes de rodar (do Claude; o dono decide):
//   F1  jogo a jogo, R1 inteira (a a d) nos jogos continentais de 2022–2025, 2026 confirma,
//       contra D1.
//   F2  semifinais de dez temporadas (o campo de 2027 sorteado 20.000 vezes contra 2017–2026),
//       nas duas copas: os três blocos (Brasil, Argentina, outros) dentro da faixa de 90%.
//   F3  backtest de 2022–2026 por bloco (eval/copas_horizonte.mjs, semifinal, final e título):
//       nenhum bloco sai da faixa de 90% que estava dentro com D1.
//   Entra se passar nas três. Ao lado: finais e títulos de 2027 por bloco, e os clubes.
//
// DEPOIS DE VER O RESULTADO (acrescentado na mesma manhã, fora da régua acima): a candidata não
// mexe no bloco "outros" da Libertadores porque o histórico (anterior a 2016) põe Peñarol,
// Nacional e Olimpia no nível de Boca e River. Ao lado, a mesma medida só com os pontos de 2016
// em diante (√pontos), com as mesmas leituras. Foi pensada depois de ver o número: se andar,
// vale como candidata para uma régua nova, não como aprovada por esta.
import fs from 'node:fs';
import path from 'node:path';
import { RAIZ } from './lib/dados.mjs';
import { preverIntegrado, fitPaises, CP, ESTR } from './integrado.mjs';
import { regraR1, linhaR1, ANOS_ESCOLHA, ANO_CONFIRMA } from './lib/metricas.mjs';
import { preparar, temporada } from '../engine/competicoes.mjs';
import { estadoDe, cfgDe, AJUSTES_PADRAO } from '../engine/projecao.mjs';
import { mulberry32 } from '../engine/rng.mjs';
import { lerEntradas } from '../scripts/projecao.mjs';
import { campanhas } from '../scripts/fontes/ranking_conmebol.mjs';

const L = [], p = s => { L.push(s); console.log(s); }, saida = {}, r3 = x => +x.toFixed(3), sn = x => (x >= 0 ? '+' : '−') + Math.abs(x).toFixed(3);
const TODOS = [...ANOS_ESCOLHA, ANO_CONFIRMA], KA = { memoria: ['A'], troca: ['subiu|A'] }, KG = { ...KA, elite: true };
const ehCont = x => x.jogo.comp === 'lib' || x.jogo.comp === 'sula', comBR = x => ehCont(x) && (x.jogo.casaBR || x.jogo.foraBR);
const ler = a => JSON.parse(fs.readFileSync(path.join(RAIZ, a), 'utf8'));

p('A FORÇA PRÓPRIA DE CADA CLUBE ESTRANGEIRO, PELO RANKING DA CONMEBOL\n');

// ---------------------------------------------------------------- o ajuste
const fA = fitPaises(TODOS, KA), fG = fitPaises(TODOS, KG), fP = fitPaises(TODOS, KG, true, false, true), fP5 = fitPaises(ANOS_ESCOLHA, KG, true, false, true), fR = fitPaises(TODOS, KG, true, false, 'recente');
saida.kappa = [r3(fP.b[CP.forca]), r3(fP.ep[CP.forca])];
saida.degraus = { KA: Object.fromEntries(ESTR.map(s => [s, r3(fA.b[CP.pais[s]])])), D1: Object.fromEntries(ESTR.map(s => [s, r3(fG.b[CP.pais[s]])])), P3: Object.fromEntries(ESTR.map(s => [s, r3(fP.b[CP.pais[s]])])) };
saida.altitude = { KA: r3(fA.b[CP.alt]), D1: r3(fG.b[CP.alt]), P3: r3(fP.b[CP.alt]), recente: r3(fR.b[CP.alt]) };
saida.degraus.recente = Object.fromEntries(ESTR.map(s => [s, r3(fR.b[CP.pais[s]])])); saida.kappaRecente = [r3(fR.b[CP.forca]), r3(fR.ep[CP.forca])];
p(`Ajuste 2022–2026: κ = ${sn(fP.b[CP.forca])} ± ${fP.ep[CP.forca].toFixed(3)} por √(mil pontos) (só 2022–2025: ${sn(fP5.b[CP.forca])} ± ${fP5.ep[CP.forca].toFixed(3)}; na P3 das copas isoladas, 0,155).`);
p('Degraus dos países (D1 → com a força do clube; o degrau passa a ser o do clube sem ponto nenhum): ' + ESTR.map(s => `${s} ${sn(fG.b[CP.pais[s]])} → ${sn(fP.b[CP.pais[s]])}`).join(' · '));

// ---------------------------------------------------------------- F1
const rodar = o => Object.fromEntries(TODOS.map(a => [a, preverIntegrado(a, KG, o)]));
const RG = rodar({}), RP = rodar({ forcaEstr: true });
saida.F1 = {};
p('\nF1. Jogo a jogo, com a força do clube × D1 (cada ano previsto com os outros):');
for (const [rot, f] of [['jogos continentais', ehCont], ['com brasileiro', comBR], ['sem brasileiro', x => ehCont(x) && !x.jogo.casaBR && !x.jogo.foraBR], ['Libertadores', x => x.jogo.comp === 'lib'], ['Sul-Americana', x => x.jogo.comp === 'sula'], ['mata-mata', x => ehCont(x) && x.jogo.papel === 'finais']]) {
  const r = regraR1(RP, RG, f); saida.F1[rot] = r; p('  ' + linhaR1(rot, r)); }
saida.F1.passa = saida.F1['jogos continentais'].adota; p(`  → F1 ${saida.F1.passa ? 'passa' : 'NÃO passa'}`);
const RR = rodar({ forcaEstr: 'recente' }); saida.recente = {};
p(`\nAo lado (depois de ver): só os pontos recentes, κ = ${sn(fR.b[CP.forca])} ± ${fR.ep[CP.forca].toFixed(3)}; degraus ${ESTR.map(s => `${s} ${sn(fR.b[CP.pais[s]])}`).join(' · ')}`);
for (const [rot, base, f] of [['× D1, jogos continentais', RG, ehCont], ['× D1, com brasileiro', RG, comBR], ['× a candidata, jogos continentais', RP, ehCont], ['× a candidata, mata-mata', RP, x => ehCont(x) && x.jogo.papel === 'finais']]) { const r = regraR1(RR, base, f); saida.recente[rot] = r; p('  ' + linhaR1(rot, r)); }

// ---------------------------------------------------------------- F2 e o ensaio de 2027
const E = lerEntradas(), C = Object.fromEntries(E.competicoes.map(c => [c.id, c])), cfg = cfgDe(AJUSTES_PADRAO), NS = 20000;
const M = ler('data/2027/fontes/campeoes_nacionais.json'), RC = ler('data/2027/fontes/ranking_conmebol_ano_a_ano.json');
const nn = x => String(x).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim(), OUTRO_NOME = { 'Cusco FC': 'Cusco', LDU: 'LDU Quito' };
// força de 2027 de cada estrangeiro das copas: √(pontos com desconto + histórico), 0 para quem não tem ponto
const forca27 = {}, forca27r = {}, semForca = [];
for (const id of ['LIB', 'SULA']) for (const t of C[id].times) {
  const pa = E.clubes[t].pais; if (!pa || pa === 'BRA' || E.clubes[t].vaga || forca27[t] !== undefined) continue;
  const nome = nn(OUTRO_NOME[t] || t.replace(/-(ARG|BOL|CHI|COL|ECU|PAR|PER|URU|VEN)$/, '')), c = RC.clubes.find(x => x.pais === pa && (nn(x.nome) === nome || (x.nosJogos && nn(x.nosJogos) === nome))), k = c && M.clubes[`${c.nosJogos || c.nome}|${pa}`];
  forca27[t] = k ? Math.sqrt(k[3] + k[2]) : 0; forca27r[t] = k ? Math.sqrt(k[3]) : 0; if (!k) semForca.push(t);
}
saida.forca2027 = Object.fromEntries(Object.entries(forca27).map(([t, v]) => [t, r3(v)]));
p(`\nForça de 2027 (√ de mil pontos): ${Object.entries(forca27).sort((a, b) => b[1] - a[1]).slice(0, 10).map(([t, v]) => `${t} ${v.toFixed(2)}`).join(', ')}. Sem ponto nem histórico: ${semForca.join(', ') || 'nenhum'}.`);

const { C: H } = campanhas(), bloco = x => (x === 'BRA' ? 'BRA' : x === 'ARG' ? 'ARG' : 'outros'), BL = ['BRA', 'ARG', 'outros'];
const real = {}; for (const [id, copa] of [['LIB', 'lib'], ['SULA', 'sula']]) { real[id] = { semi: { BRA: 0, ARG: 0, outros: 0 }, final: { BRA: 0, ARG: 0, outros: 0 }, titulo: { BRA: 0, ARG: 0, outros: 0 } };
  for (let ano = 2017; ano <= 2026; ano++) for (const [k, c] of Object.entries(H[ano][copa])) { const b = bloco(k.split('|')[1]); if (c.semi) real[id].semi[b]++; if (c.final) real[id].final[b]++; if (c.campeao) real[id].titulo[b]++; } }
const FORMAS = { 'motor no ar (degraus de antes)': [saida.degraus.KA, saida.altitude.KA, 0], D1: [saida.degraus.D1, saida.altitude.D1, 0], 'D1 com a força do clube': [saida.degraus.P3, saida.altitude.P3, fP.b[CP.forca]],
  'ao lado: D1 com só os pontos recentes': [saida.degraus.recente, saida.altitude.recente, fR.b[CP.forca], forca27r] };
saida.ensaio = {}; saida.F2 = {};
for (const [nome, [pais, alt, kappa, fz = forca27]] of Object.entries(FORMAS)) {
  const Ex = { ...E, parametros: { ...E.parametros, continentais: { ...E.parametros.continentais, pais, forcaConmebol: 0, altitudePorKm: +alt.toFixed(2) } } };
  p(`\n${nome}`);
  for (const id of ['LIB', 'SULA']) {
    const estado = estadoDe(Ex, { ajustes: AJUSTES_PADRAO });
    if (kappa) for (const t of C[id].times) if (fz[t]) { const d = kappa * fz[t]; estado.forca.atk[t] *= Math.exp(d); estado.forca.def[t] *= Math.exp(-d); }
    const P = preparar(C[id], estado, cfg), times = C[id].times, pais_ = times.map(t => E.clubes[t].pais || 'BRA'), rnd = mulberry32(77), rndD = mulberry32(78);
    const dist = Object.fromEntries(BL.map(b => [b, new Array(5).fill(0)])), fin = { BRA: 0, ARG: 0, outros: 0 }, tit = { BRA: 0, ARG: 0, outros: 0 }, semiClube = new Array(times.length).fill(0); let fora = 0;
    for (let s = 0; s < NS; s++) { const T = temporada(P, rnd, rndD), n = { BRA: 0, ARG: 0, outros: 0 };
      for (const i of T.ev.semi) { n[bloco(pais_[i])]++; semiClube[i]++; } for (const b of BL) dist[b][n[b]]++;
      const f = T.ev.final.map(i => bloco(pais_[i])); for (const b of f) fin[b]++; if (f.includes('outros')) fora++; for (const i of T.ev.titulo) tit[bloco(pais_[i])]++; }
    // dez temporadas: soma de dez sorteios independentes
    const dez = b => { let d = [1]; const p1 = dist[b].map(v => v / NS); for (let t = 0; t < 10; t++) { const nd = new Array(d.length + 4).fill(0); d.forEach((a, i) => p1.forEach((q, j) => { nd[i + j] += a * q; })); d = nd; } return d; };
    const semis = Object.fromEntries(BL.map(b => { const d = dez(b), r = real[id].semi[b]; let a = 0, lo = 0, hi = 0; for (let i = 0; i < d.length; i++) { a += d[i]; if (a < 0.05) lo = i + 1; if (a < 0.95) hi = i + 1; }
      const pLe = d.slice(0, r + 1).reduce((s, v) => s + v, 0), pGe = d.slice(r).reduce((s, v) => s + v, 0); return [b, { previsto: +(10 * dist[b].reduce((s, v, j) => s + v * j, 0) / NS).toFixed(1), real: r, faixa: [lo, hi], dentro: r >= lo && r <= hi, pMenor: +pLe.toFixed(3), pMaior: +pGe.toFixed(3) }]; }));
    const r = { semis, finalistas: Object.fromEntries(BL.map(b => [b, +(fin[b] / NS).toFixed(2)])), titulos: Object.fromEntries(BL.map(b => [b, +(tit[b] / NS).toFixed(2)])), finalComClubeDeFora: +(fora / NS).toFixed(3),
      clubes: times.map((t, i) => [t, +(semiClube[i] / NS).toFixed(3)]).sort((a, b) => b[1] - a[1]).slice(0, 10) };
    (saida.ensaio[nome] ||= {})[id] = r;
    const ver = b => { const x = semis[b], pr = x.real < x.previsto / 10 * 10 ? x.pMenor : x.pMaior; return `${b} ${x.previsto.toFixed(1)} → ${x.real} [${x.faixa[0]} a ${x.faixa[1]}]${x.dentro ? '' : ' FORA'} (${(100 * pr).toFixed(1)}%)`; };
    p(`  ${id === 'LIB' ? 'Libertadores ' : 'Sul-Americana'} semis em dez temporadas: ${BL.map(ver).join(' · ')}`);
    p(`                finalistas por ano ${BL.map(b => `${b} ${r.finalistas[b].toFixed(2)} [${(real[id].final[b] / 10).toFixed(2)}]`).join(' · ')} · títulos ${BL.map(b => `${b} ${r.titulos[b].toFixed(2)} [${(real[id].titulo[b] / 10).toFixed(2)}]`).join(' · ')} · final com clube de fora ${(100 * r.finalComClubeDeFora).toFixed(0)}%`);
    p(`                chance de semifinal: ${r.clubes.map(([t, v]) => `${t} ${(100 * v).toFixed(0)}%`).join(', ')}`);
    if (nome === 'D1 com a força do clube') saida.F2[id] = BL.every(b => semis[b].dentro);
  }
}
saida.F2.passa = saida.F2.LIB && saida.F2.SULA; p(`\n→ F2 ${saida.F2.passa ? 'passa' : 'NÃO passa'} (semifinais de dez temporadas, três blocos dentro da faixa nas duas copas)`);
p('F3 roda à parte: node eval/copas_horizonte.mjs --forca-estrangeiros');

fs.writeFileSync(path.join(RAIZ, 'eval/out/forca_estrangeiros.txt'), L.join('\n') + '\n');
fs.writeFileSync(path.join(RAIZ, 'eval/out/forca_estrangeiros.json'), JSON.stringify(saida, null, 1) + '\n');
