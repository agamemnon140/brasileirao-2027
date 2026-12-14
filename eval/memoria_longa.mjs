// MEMÓRIA LONGA NA FORÇA DE PARTIDA: a passagem para o motor (14/12/2026).
//
//   node eval/memoria_longa.mjs          (cerca de três minutos; grava eval/out/memoria_longa.txt e .json)
//
// O dono aprovou em 14/12 levar ao motor a candidata que passou na régua P de eval/elite.mjs:
// na Série A, além da campanha do ano anterior, as vezes no G4 nos quatro anos antes do último
// (de ano−5 a ano−2), de 0 a 1. Lá ela foi medida na base longa, só com a Série A. Aqui ela
// entra no ajuste conjunto do fechamento (Séries A a D, Copa do Brasil e Paulistão, 2022–2026;
// eval/consolidado.mjs), que é de onde saem os números do motor, e passa pelas guardas.
//
// O que já se sabia antes de rodar: a régua P (2007–2025, cada ano previsto com os outros)
// passou, −0,0011 [−0,0019; −0,0003], 16 de 19 anos; coeficiente 0,21 na base longa, 0,19 em
// 2007–2018 e 0,22 em 2019–2026, e 0,26 ajustado só em 2022–2026.
//
// GUARDAS, escritas antes de rodar (do Claude; o dono decide no PR). A candidata entra no motor
// se passar nas três:
//   M1  jogo a jogo, 2022–2026, motor com a peça contra o motor sem ela (régua R1, todos os
//       jogos do replay, cada ano previsto com os outros): o critério (d) da R1, a calibração
//       não piora mais de 0,5 ponto. Os critérios (a) a (c) ficam ao lado: cinco anos são
//       poucos para a peça, que é o motivo de a régua P ter usado dezenove.
//   M2  horizonte longo (régua H de eval/longa.mjs, Série A 2007–2026, forma no ar: drift 15
//       que volta 0,95): H1 a H3 continuam passando com a peça.
//   M3  porteira de calibração (eval/porteira.mjs, decisão 7), com a peça: Z1 a Z3 passam.
//       Roda à parte (três minutos): `node eval/porteira.mjs`.
// Ao lado, sem entrar na leitura: o coeficiente do ajuste conjunto contra o da base longa; o
// Brier dos eventos de zona no horizonte longo, com e sem a peça, com os mesmos sorteios.
import fs from 'node:fs';
import path from 'node:path';
import { RAIZ, carregarBrasil } from './lib/dados.mjs';
import { preverEstadual, fitDe } from './estadual.mjs';
import { DESENHO, INTENSIDADE } from './desenho.mjs';
import { COL } from './lib/sementes.mjs';
import { regraR1, linhaR1, ANOS_ESCOLHA, ANO_CONFIRMA, ic, media } from './lib/metricas.mjs';
import { ANOS, carregar, ajustarDesenho, forcaDe, DESENHOS, FORMAS, projetar, intervalo90 } from './longa.mjs';
import { mulberry32 } from '../engine/rng.mjs';

const L = [], p = s => { L.push(s); console.log(s); }, pc = x => (100 * x).toFixed(1), saida = {};
const TODOS = [...ANOS_ESCOLHA, ANO_CONFIRMA], B = carregarBrasil();
// o desenho do fechamento de 11/12 (eval/consolidado.mjs) e o mesmo com a peça nova
export const SEM = { ...DESENHO, sp: true, spDivs: ['C', 'D', 'N'], spA: true }, COM = { ...SEM, elite: true };

// ---------------------------------------------------------------- o ajuste conjunto
p('MEMÓRIA LONGA NA FORÇA DE PARTIDA: a passagem para o motor.\n');
{ const f0 = fitDe(TODOS, SEM), f1 = fitDe(TODOS, COM), e = COL.elite, m = COL.memoria.A, s = COL.troca['subiu|A'], r = x => x.toFixed(3);
  saida.ajuste = { sem: { memoria: +r(f0.b[m]), promovido: +r(f0.b[s]) }, com: { memoria: +r(f1.b[m]), promovido: +r(f1.b[s]), g4: +r(f1.b[e]), ep: +r(f1.ep[e]) } };
  p(`Ajuste conjunto 2022–2026 (${f1.jogos} jogos). Sem a peça: memória ${r(f0.b[m])}, promovido ${r(f0.b[s])}. Com ela: memória ${r(f1.b[m])}, promovido ${r(f1.b[s])}, G4 de quatro anos ${r(f1.b[e])} ± ${r(f1.ep[e])}.`);
  const fe = fitDe(ANOS_ESCOLHA, COM); p(`  Só 2022–2025: G4 ${r(fe.b[e])} ± ${r(fe.ep[e])}. Na base longa, só a Série A: 0,207 (2007–2026), 0,255 (2022–2026).`);
  const quem = ano => Object.keys(B.serieDe[ano]).filter(c => B.serieDe[ano][c] === 'A' && B.situacao(c, ano).g4).map(c => `${B.nomes[c]} ${B.situacao(c, ano).g4}`);
  p('  Quem tem a peça em cada ano (vezes no G4 de ano−5 a ano−2): ' + TODOS.map(a => `${a}: ${quem(a).join(', ')}`).join(' | ')); }

// ---------------------------------------------------------------- M1: jogo a jogo
p('\nM1. Jogo a jogo, 2022–2026, motor com a peça × sem ela (R1; cada ano previsto com os outros):');
const rodar = v => Object.fromEntries(TODOS.map(a => [a, preverEstadual(a, v, { intensidade: INTENSIDADE })]));
const R0 = rodar(SEM), R1 = rodar(COM);
saida.M1 = {};
const comG4 = x => B.situacao(x.jogo.casa, x.jogo.ano).g4 > 0 || B.situacao(x.jogo.fora, x.jogo.ano).g4 > 0;
for (const [rot, f] of [['todos os jogos', () => true], ['Série A', x => x.jogo.comp === 'A'], ['Copa do Brasil', x => x.jogo.comp === 'CB'], ['jogos com clube que tem a peça', comG4], ['Séries B, C e D (controle)', x => ['B', 'C', 'D'].includes(x.jogo.comp)]]) {
  const r = regraR1(R1, R0, f); saida.M1[rot] = r; p('  ' + linhaR1(rot, r)); }
{ const r = saida.M1['todos os jogos']; saida.M1.passa = r.d; p(`  → M1 ${r.d ? 'passa' : 'NÃO passa'} (critério d da R1 nos jogos todos: calibração ${(100 * r.eceBase).toFixed(2)} → ${(100 * r.eceCand).toFixed(2)} pp)`); }

// ---------------------------------------------------------------- M2: horizonte longo
p('\nM2. Horizonte longo, Série A 2007–2026, antes da 1ª rodada, forma no ar (drift 15 que volta 0,95), mesmos sorteios:');
{ const T = carregar(), forma = FORMAS['drift 15 que volta 0.95'], rnd = mulberry32(20261214), res = {};
  for (const [nome, vars] of [['sem a peça', DESENHOS.base], ['com a peça', DESENHOS.G4]]) {
    const prevs = ANOS.flatMap(ano => projetar(T, ano, forcaDe(T, ano, vars, ajustarDesenho(T, ANOS.filter(a => a !== ano), vars)), forma(0), ano * 7919));
    const cob = (ps, a, b) => ps.filter(x => x.real >= x[a] && x.real <= x[b]).length / ps.length, esc = prevs.filter(x => x.ano <= 2021), conf = prevs.filter(x => x.ano >= 2022);
    const top4 = prevs.filter(x => x.posAnt !== null && x.posAnt <= 4), favs = ANOS.map(a => prevs.filter(x => x.ano === a).sort((x, y) => y.titulo - x.titulo)[0]);
    const i2 = intervalo90(top4.map(x => x.z4), rnd), i3 = intervalo90(favs.map(x => x.titulo), rnd), o2 = top4.filter(x => x.posReal >= 17).length, o3 = favs.filter(x => x.posReal === 1).length;
    const h1 = cob(esc, 'p10', 'p90') >= 0.75 && cob(esc, 'p10', 'p90') <= 0.85 && cob(conf, 'p10', 'p90') >= 0.72 && cob(conf, 'p10', 'p90') <= 0.88, h2 = o2 >= i2[0] && o2 <= i2[1], h3 = o3 >= i3[0] && o3 <= i3[1];
    const bz = prevs.map(x => (x.titulo - (x.posReal === 1)) ** 2 + (x.g4 - (x.posReal <= 4)) ** 2 + (x.z4 - (x.posReal >= 17)) ** 2);
    res[nome] = { prevs, bz, linha: { cobertura: [+cob(esc, 'p10', 'p90').toFixed(3), +cob(conf, 'p10', 'p90').toFixed(3)], queda: { anunciado: +top4.reduce((s, x) => s + x.z4, 0).toFixed(2), ocorrido: o2, intervalo: i2 }, tituloDoFavorito: { anunciado: +favs.reduce((s, x) => s + x.titulo, 0).toFixed(2), ocorrido: o3, intervalo: i3 }, brierZona: +media(bz).toFixed(4), h1, h2, h3 } };
    const l = res[nome].linha;
    p(`  ${nome.padEnd(11)} cobertura p10–p90 ${pc(l.cobertura[0])}% (2007–21) e ${pc(l.cobertura[1])}% (2022–26) · queda dos 4 primeiros ${l.queda.anunciado.toFixed(1)} → ${o2} [${i2[0]} a ${i2[1]}] · título do favorito ${l.tituloDoFavorito.anunciado.toFixed(1)} → ${o3} [${i3[0]} a ${i3[1]}] · Brier de zona ${l.brierZona.toFixed(4)} · H1 ${h1 ? 'sim' : 'NÃO'} · H2 ${h2 ? 'sim' : 'NÃO'} · H3 ${h3 ? 'sim' : 'NÃO'}`);
  }
  // ao lado: a distância exata da soma de Bernoullis (o intervalo da régua H é sorteado)
  const dist = ps => { let d = [1]; for (const q of ps) { const n = new Array(d.length + 1).fill(0); d.forEach((v, k) => { n[k] += v * (1 - q); n[k + 1] += v * q; }); d = n; } return d; };
  for (const nome of ['sem a peça', 'com a peça']) { const top4 = res[nome].prevs.filter(x => x.posAnt !== null && x.posAnt <= 4), dd = dist(top4.map(x => x.z4)), o = top4.filter(x => x.posReal >= 17);
    const cum = dd.slice(0, o.length + 1).reduce((s, v) => s + v, 0); res[nome].linha.quedaExata = +cum.toFixed(4);
    p(`  Ao lado, ${nome}: chance exata de ${o.length} ou menos quedas entre os quatro primeiros, ${pc(cum)}% (a H2 pede 5% ou mais). Caíram: ${o.map(x => `${x.clube} ${x.ano}, ${x.posAnt}º no ano anterior, ${pc(x.z4)}% anunciado`).join('; ')}.`); }
  const d = ic(res['com a peça'].bz.map((v, i) => v - res['sem a peça'].bz[i]));
  p(`  Brier de zona, com − sem: ${d.media >= 0 ? '+' : ''}${d.media.toFixed(4)} [${d.lo.toFixed(4)}; ${d.hi.toFixed(4)}]`);
  // título e queda por faixa, com a peça
  const faixa = (prevs, campo, y, cortes) => cortes.map(([a, b]) => { const f = prevs.filter(x => x[campo] >= a && x[campo] < b); return f.length ? `${(100 * a).toFixed(0)}–${(100 * b).toFixed(0)}%: ${pc(media(f.map(x => x[campo])))} → ${pc(media(f.map(y)))} (n=${f.length})` : null; }).filter(Boolean).join(' · ');
  for (const nome of ['sem a peça', 'com a peça']) p(`  Título por faixa, ${nome}: ${faixa(res[nome].prevs, 'titulo', x => (x.posReal === 1 ? 1 : 0), [[0, 0.05], [0.05, 0.10], [0.10, 0.20], [0.20, 0.40], [0.40, 1.01]])}`);
  const ok = res['com a peça'].linha; saida.M2 = { sem: res['sem a peça'].linha, com: ok, brierZona: d, passa: ok.h1 && ok.h2 && ok.h3 };
  p(`  → M2 ${saida.M2.passa ? 'passa' : 'NÃO passa'}`); }

p('\nM3 roda à parte: node eval/porteira.mjs');
fs.writeFileSync(path.join(RAIZ, 'eval/out/memoria_longa.txt'), L.join('\n') + '\n');
fs.writeFileSync(path.join(RAIZ, 'eval/out/memoria_longa.json'), JSON.stringify(saida, null, 1) + '\n');
