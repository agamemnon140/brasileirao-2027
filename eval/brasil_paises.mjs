// A DIFERENÇA ENTRE O BRASIL E OS OUTROS PAÍSES, DEPOIS DO G4 DE QUATRO ANOS (14/12/2026).
//
//   node eval/brasil_paises.mjs          (cerca de quatro minutos; grava eval/out/brasil_paises.txt e .json)
//
// Pergunta do dono, depois de aprovar o G4 de quatro anos no motor: "se a diferença de Brasil
// para outros países também deveria mudar para refletir a concentração na elite e impactar a
// expectativa sobre as finais da Sul-Americana".
//
// Como o motor trata isso hoje: o clube brasileiro entra nas copas com a força dele no motor; o
// estrangeiro, com o degrau do país (um número por país, eval/integrado.mjs, partida KA). Os
// degraus foram medidos com a partida de antes do G4, na escala em que a média da Série A é
// perto de zero. Com o G4, a elite sobe, o meio da tabela fica onde estava ou desce um pouco
// (a memória de um ano caiu de 0,31 para 0,19) e a média da Série A sobe uns 0,035.
//
// O que já se sabia: na Libertadores o modelo é generoso com os clubes de fora nas fases
// finais; na Sul-Americana os brasileiros estavam anunciados demais (2,9 títulos em cinco
// edições, nenhum; eval/copas_horizonte.mjs). Em eval/elite.mjs, a elite persistente fazia
// nas copas +0,12 ponto por jogo acima do esperado, e os quatro primeiros do ano anterior +0,03.
//
// RÉGUA, escrita antes de rodar (do Claude; o dono decide):
//   D1  os degraus dos países refeitos com a partida do motor (KA mais o G4). Não é candidata:
//       os degraus têm de estar na escala da partida em uso, como estavam até 13/12. Entra se,
//       nos jogos continentais (régua R1, cada ano previsto com os outros), a média de
//       2022–2025 não piorar (≤ 0) e o critério (d) passar.
//   D2  candidata: força extra do clube brasileiro em cada copa, uma na Libertadores e outra na
//       Sul-Americana, ajustadas junto com os degraus. É "o Brasil contra os outros países
//       muda conforme a copa", a forma direta da pergunta. Passa se cumprir a R1 inteira
//       (a a d) contra D1, nos jogos continentais com brasileiro.
//       CORREÇÃO depois da primeira rodada: as duas forças não se identificam (somadas a todos
//       os degraus, deixam todo jogo igual; o erro padrão saiu 3.015). Fica o que se identifica,
//       uma força só: a do brasileiro na Sul-Americana, medida contra a Libertadores. A régua
//       é a mesma.
//   Ao lado, sem entrar na leitura: o que D1 e D2 fazem com as finais simuladas de 2027.
import fs from 'node:fs';
import path from 'node:path';
import { RAIZ } from './lib/dados.mjs';
import { preverIntegrado, fitPaises, CP, ESTR } from './integrado.mjs';
import { regraR1, linhaR1, ANOS_ESCOLHA, ANO_CONFIRMA } from './lib/metricas.mjs';
import { preparar, temporada } from '../engine/competicoes.mjs';
import { estadoDe, cfgDe, AJUSTES_PADRAO } from '../engine/projecao.mjs';
import { mulberry32 } from '../engine/rng.mjs';
import { lerEntradas } from '../scripts/projecao.mjs';

const L = [], p = s => { L.push(s); console.log(s); }, saida = {}, r3 = x => +x.toFixed(3), sn = x => (x >= 0 ? '+' : '−') + Math.abs(x).toFixed(3);
const TODOS = [...ANOS_ESCOLHA, ANO_CONFIRMA];
const KA = { memoria: ['A'], troca: ['subiu|A'] }, KG = { ...KA, elite: true };
const ehCont = x => x.jogo.comp === 'lib' || x.jogo.comp === 'sula', comBR = x => ehCont(x) && (x.jogo.casaBR || x.jogo.foraBR);
const rodar = (vK, o = {}) => Object.fromEntries(TODOS.map(a => [a, preverIntegrado(a, vK, o)]));

p('A DIFERENÇA ENTRE O BRASIL E OS OUTROS PAÍSES, DEPOIS DO G4 DE QUATRO ANOS\n');

// ---------------------------------------------------------------- os degraus
const fA = fitPaises(TODOS, KA), fG = fitPaises(TODOS, KG), fC = fitPaises(TODOS, KG, true, true);
saida.degraus = { KA: {}, KG: {}, porCopa: {} };
p('Degraus dos países, ajuste 2022–2026 (ρ; o brasileiro entra com a força do motor):');
p('  país   partida de antes   com o G4 (D1)    com o G4 e força por copa (D2)');
for (const s of ESTR) { const j = CP.pais[s]; saida.degraus.KA[s] = r3(fA.b[j]); saida.degraus.KG[s] = r3(fG.b[j]); saida.degraus.porCopa[s] = r3(fC.b[j]);
  p(`  ${s}    ${sn(fA.b[j])} ± ${fA.ep[j].toFixed(3)}   ${sn(fG.b[j])} ± ${fG.ep[j].toFixed(3)}   ${sn(fC.b[j])} ± ${fC.ep[j].toFixed(3)}`); }
saida.degraus.altitude = { KA: r3(fA.b[CP.alt]), KG: r3(fG.b[CP.alt]), porCopa: r3(fC.b[CP.alt]) };
saida.degraus.bra = { lib: [0, 0], sula: [r3(fC.b[CP.bra.sula]), r3(fC.ep[CP.bra.sula])] };
p(`  Força extra do brasileiro na Sul-Americana, contra a Libertadores (D2): ${sn(fC.b[CP.bra.sula])} ± ${fC.ep[CP.bra.sula].toFixed(3)}.`);
{ const fe = fitPaises(ANOS_ESCOLHA, KG, true, true); p(`  Só 2022–2025: ${sn(fe.b[CP.bra.sula])} ± ${fe.ep[CP.bra.sula].toFixed(3)}.`); }

// ---------------------------------------------------------------- R1
const RA = rodar(KA), RG = rodar(KG), RC = rodar(KG, { porCopa: true });
saida.D1 = {}; saida.D2 = {};
p('\nD1. Degraus refeitos com a partida do motor × os de antes (jogos de 2022–2026, cada ano previsto com os outros):');
for (const [rot, f] of [['jogos continentais', ehCont], ['com brasileiro', comBR], ['Libertadores', x => x.jogo.comp === 'lib'], ['Sul-Americana', x => x.jogo.comp === 'sula'], ['sem brasileiro', x => ehCont(x) && !x.jogo.casaBR && !x.jogo.foraBR], ['jogos do Brasil', x => !ehCont(x)]]) {
  const r = regraR1(RG, RA, f); saida.D1[rot] = r; p('  ' + linhaR1(rot, r)); }
{ const r = saida.D1['jogos continentais']; saida.D1.entra = r.agregado.media <= 0 && r.d; p(`  → D1 ${saida.D1.entra ? 'entra' : 'NÃO entra'} (média ≤ 0 e critério d, nos jogos continentais)`); }
p('\nD2. Força extra do brasileiro na Sul-Americana × D1:');
for (const [rot, f] of [['com brasileiro', comBR], ['Libertadores com brasileiro', x => comBR(x) && x.jogo.comp === 'lib'], ['Sul-Americana com brasileiro', x => comBR(x) && x.jogo.comp === 'sula'], ['jogos continentais', ehCont]]) {
  const r = regraR1(RC, RG, f); saida.D2[rot] = r; p('  ' + linhaR1(rot, r)); }
saida.D2.passa = saida.D2['com brasileiro'].adota; p(`  → D2 ${saida.D2.passa ? 'passa' : 'NÃO passa'} (R1 inteira nos jogos continentais com brasileiro)`);

// ---------------------------------------------------------------- ensaio no motor de 2027
p('\nAo lado: as copas de 2027 no motor, com os degraus de cada forma (20.000 temporadas; real 2017–2026 entre colchetes):');
{ const E = lerEntradas(), C = Object.fromEntries(E.competicoes.map(c => [c.id, c])), cfg = cfgDe(AJUSTES_PADRAO), NS = 20000;
  const bloco = x => (x === 'BRA' ? 'BRA' : x === 'ARG' ? 'ARG' : 'outros');
  const REAL = { LIB: { titulo: 'BRA 0,90 · ARG 0,10 · outros 0', fora: '0 de 10' }, SULA: { titulo: 'BRA 0,20 · ARG 0,50 · outros 0,30', fora: '4 de 10' } };
  const formas = { 'degraus de antes (partida sem o G4)': [saida.degraus.KA, null], 'D1': [saida.degraus.KG, null], 'D1 + D2': [saida.degraus.porCopa, saida.degraus.bra] };
  saida.ensaio = {};
  for (const [nome, [pais, bra]] of Object.entries(formas)) {
    const Ex = { ...E, parametros: { ...E.parametros, continentais: { ...E.parametros.continentais, pais, forcaConmebol: 0, altitudePorKm: +(nome === 'degraus de antes (partida sem o G4)' ? saida.degraus.altitude.KA : (bra ? saida.degraus.altitude.porCopa : saida.degraus.altitude.KG)).toFixed(2) } } };
    const linha = [];
    for (const id of ['LIB', 'SULA']) {
      const estado = estadoDe(Ex, { ajustes: AJUSTES_PADRAO });
      if (bra) { const d = bra[id === 'LIB' ? 'lib' : 'sula'][0]; for (const t of C[id].times) if ((E.clubes[t].pais || 'BRA') === 'BRA') { estado.forca.atk[t] *= Math.exp(d); estado.forca.def[t] *= Math.exp(-d); } }
      const P = preparar(C[id], estado, cfg), pais_ = C[id].times.map(t => E.clubes[t].pais || 'BRA'), rnd = mulberry32(77), rndD = mulberry32(78);
      const tit = { BRA: 0, ARG: 0, outros: 0 }, fin = { BRA: 0, ARG: 0, outros: 0 }; let fora = 0, brFinal = 0;
      for (let s = 0; s < NS; s++) { const T = temporada(P, rnd, rndD), [a, b] = T.ev.final.map(i => pais_[i]);
        for (const i of T.ev.titulo) tit[bloco(pais_[i])]++; for (const x of [a, b]) fin[bloco(x)]++;
        if (bloco(a) === 'outros' || bloco(b) === 'outros') fora++; if (a === 'BRA' || b === 'BRA') brFinal++; }
      const r = { titulo: Object.fromEntries(Object.entries(tit).map(([k, v]) => [k, +(v / NS).toFixed(3)])), finalistas: Object.fromEntries(Object.entries(fin).map(([k, v]) => [k, +(v / NS).toFixed(3)])), finalComClubeDeFora: +(fora / NS).toFixed(3), finalComBrasileiro: +(brFinal / NS).toFixed(3) };
      (saida.ensaio[nome] ||= {})[id] = r;
      linha.push(`${id === 'LIB' ? 'Libertadores' : 'Sul-Americana'}: título BRA ${r.titulo.BRA.toFixed(2)} · ARG ${r.titulo.ARG.toFixed(2)} · outros ${r.titulo.outros.toFixed(2)} [${REAL[id].titulo}]; final com brasileiro ${(100 * r.finalComBrasileiro).toFixed(0)}%; com clube de fora ${(100 * r.finalComClubeDeFora).toFixed(0)}% [${REAL[id].fora}]`);
    }
    p(`  ${nome}\n     ${linha.join('\n     ')}`);
  }
}

fs.writeFileSync(path.join(RAIZ, 'eval/out/brasil_paises.txt'), L.join('\n') + '\n');
fs.writeFileSync(path.join(RAIZ, 'eval/out/brasil_paises.json'), JSON.stringify(saida, null, 1) + '\n');
