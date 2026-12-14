// QUANTA MEMÓRIA DO ANO ANTERIOR, E O INTERVALO ENTRE OS CAMPEONATOS (14/12/2026).
//
//   node eval/memoria_intervalo.mjs     (cerca de um minuto; grava eval/out/memoria_intervalo.txt e .json)
//
// Pergunta do dono: "vamos comparar diferentes níveis de memória para o ano anterior? Separando
// em especial que no passado recente o fim de um campeonato e o começo do outro se aproximaram e
// deveriam ter mais memória entre si". Depois de decidir não trabalhar com o G4.
//
// O intervalo (dias da última rodada de um ano à primeira do seguinte, Série A): 121 a 174 dias
// de 2007 a 2019 e de 2022 a 2024; 244 em 2020 (pandemia); 93 em 2021; 111 em 2025; 52 em 2026;
// 56 em 2027 (de 02/12/2026 a 27/01/2027).
//
// Base: campanha do ano anterior (desvio de pontos por jogo) e promovido, sem G4, na base longa
// da Série A (eval/longa.mjs). Três leituras:
//   1  o nível de memória que cada ano pede: o coeficiente da campanha ajustado só com os jogos
//      daquele ano, com o erro padrão;
//   2  níveis fixos de 0,10 a 0,60: o Brier de cada um, por grupo de intervalo;
//   3  a candidata G: memória que cresce quando o intervalo encurta, m + g·(150 − dias)/100,
//      ajustada com os anos de fora (cada ano previsto sem ele).
//
// RÉGUA DA CANDIDATA G, escrita antes de rodar (do Claude; o dono decide). A hipótese é de
// direção, e só três anos têm intervalo curto; a régua pede a direção com significância e que
// não piore no resto:
//   (a) g > 0, com o intervalo de 95% acima de zero (ajuste de 2007–2025);
//   (b) 2007–2025, cada ano previsto sem ele: não piora (intervalo de 95% não todo acima de zero);
//   (c) 2026, o ano de intervalo curto que confirma: melhora (média abaixo de zero);
//   (d) a calibração não piora mais de 0,5 ponto.
//
// DEPOIS DE VER (acrescentado na mesma manhã, fora da régua): G passa. Ao lado, G sozinha e G com o
// bônus de Flamengo e Palmeiras contra o motor de hoje (campanha, promovido e G4), para saber o
// que se perde ou ganha ao tirar o G4.
import fs from 'node:fs';
import path from 'node:path';
import { RAIZ } from './lib/dados.mjs';
import { ANOS, carregar, ajustarDesenho, forcaDe, VARIAVEIS } from './longa.mjs';
import { ajustar, errosPadrao } from './lib/poisson.mjs';
import { brier, ic, media, calibracao } from './lib/metricas.mjs';
import { replay, normalizadores } from '../engine/forca.mjs';

const L = [], p = s => { L.push(s); console.log(s); }, f4 = x => (x >= 0 ? '+' : '−') + Math.abs(x).toFixed(4), f2 = x => x.toFixed(2).replace('.', ','), saida = {};
const T = carregar(), ANOS_P = ANOS.filter(a => a <= 2025);

// ---------------------------------------------------------------- o intervalo de cada ano
const dia = s => new Date(s + 'T12:00:00Z').getTime() / 864e5;
const fimDe = a => { const r = Math.max(...T[a].jogos.map(g => g.rodada)); return Math.max(...T[a].jogos.filter(g => g.rodada === r).map(g => dia(g.data))); };
const INTERVALO = Object.fromEntries(ANOS.map(a => [a, Math.round(Math.min(...T[a].jogos.map(g => dia(g.data))) - fimDe(a - 1))]));
INTERVALO[2027] = Math.round(dia('2027-01-27') - fimDe(2026));
saida.intervalo = INTERVALO;
p('QUANTA MEMÓRIA DO ANO ANTERIOR, E O INTERVALO ENTRE OS CAMPEONATOS\n');
p('Intervalo em dias: ' + Object.entries(INTERVALO).map(([a, d]) => `${a} ${d}`).join(' · '));

VARIAVEIS.memgap = (c, T_, ano) => { const k = T_[ano - 1].camp[c]; const x = (150 - INTERVALO[ano]) / 100; return k ? [k.dev * x, k.dev * x] : null; };
const BASE = ['mem1', 'subiu'], G = ['mem1', 'subiu', 'memgap'];
const linhasDe = (anos, vars) => { const linhas = [];
  for (const ano of anos) for (const g of T[ano].jogos) { const xa = [[0, 1], [1, 1]], xb = [[0, 1], [1, -1]];
    vars.forEach((v, k) => { const c = VARIAVEIS[v](g.casa, T, ano), f = VARIAVEIS[v](g.fora, T, ano); const a = (c ? c[0] : 0) - (f ? f[1] : 0), b = (f ? f[0] : 0) - (c ? c[1] : 0); if (a) xa.push([2 + k, a]); if (b) xb.push([2 + k, b]); });
    linhas.push({ y: g.gc, x: xa }, { y: g.gf, x: xb }); }
  return linhas; };
const comEP = (anos, vars) => { const l = linhasDe(anos, vars), f = ajustar(l, 2 + vars.length), ep = errosPadrao(l, f.b); return Object.fromEntries(vars.map((v, k) => [v, [f.b[2 + k], ep[2 + k]]])); };

// ---------------------------------------------------------------- 1. o nível que cada ano pede
p('\n1. Coeficiente da campanha do ano anterior ajustado só com os jogos de cada ano (± erro padrão):');
saida.porAno = {};
for (const a of ANOS) { const c = comEP([a], BASE); saida.porAno[a] = { intervalo: INTERVALO[a], memoria: [+c.mem1[0].toFixed(3), +c.mem1[1].toFixed(3)] }; }
p('  ' + ANOS.map(a => `${a} (${INTERVALO[a]} d) ${f2(saida.porAno[a].memoria[0])} ± ${f2(saida.porAno[a].memoria[1])}`).join(' · '));
const GRUPOS = { 'longo (121 a 174 dias)': ANOS.filter(a => INTERVALO[a] >= 120 && INTERVALO[a] <= 180), '2020 (244)': [2020], '2021 (93)': [2021], '2025 (111)': [2025], '2026 (52)': [2026] };
saida.porGrupo = {};
for (const [g, anos] of Object.entries(GRUPOS)) { const c = comEP(anos, BASE); saida.porGrupo[g] = [+c.mem1[0].toFixed(3), +c.mem1[1].toFixed(3)]; }
p('  Por grupo de intervalo: ' + Object.entries(saida.porGrupo).map(([g, [m, e]]) => `${g} ${f2(m)} ± ${f2(e)}`).join(' · '));

// ---------------------------------------------------------------- 2. níveis fixos
const coefBase = ajustarDesenho(T, ANOS_P, BASE), NIVEIS = [0.1, 0.15, 0.2, 0.25, 0.3, 0.35, 0.4, 0.45, 0.5, 0.6];
const jogoAJogo = (ano, vars, coef) => { const forca = forcaDe(T, ano, vars, coef), K = normalizadores(T[ano].clubes, forca), g = { total: T[ano - 1].total, pesoCasa: T[ano - 1].pesoCasa }; return replay(T[ano].jogos, forca, () => ({ ...g, ...K, w: 1 })); };
const brierAno = R => media(R.map(r => brier(r, r.gc, r.gf)));
p(`\n2. Níveis fixos de memória (promovido ${coefBase.subiu.toFixed(3)}, o do ajuste de 2007–2025; a memória ajustada é ${coefBase.mem1.toFixed(3)}). Brier de cada nível menos o do ajustado, × 1000, por grupo de intervalo:`);
const RN = Object.fromEntries(NIVEIS.map(m => [m, Object.fromEntries(ANOS.map(a => [a, jogoAJogo(a, BASE, { mem1: m, subiu: coefBase.subiu })]))]));
const RA = Object.fromEntries(ANOS.map(a => [a, jogoAJogo(a, BASE, coefBase)]));
saida.niveis = {};
for (const [g, anos] of Object.entries(GRUPOS)) {
  const d = Object.fromEntries(NIVEIS.map(m => [m, media(anos.map(a => brierAno(RN[m][a]) - brierAno(RA[a])))]));
  const melhor = NIVEIS.reduce((x, y) => (d[y] < d[x] ? y : x));
  saida.niveis[g] = { diferenca: Object.fromEntries(NIVEIS.map(m => [m, +(1000 * d[m]).toFixed(3)])), melhor };
  p(`  ${g.padEnd(23)} ` + NIVEIS.map(m => `${f2(m)} ${(1000 * d[m] >= 0 ? '+' : '−') + Math.abs(1000 * d[m]).toFixed(2)}`).join(' · ') + ` → melhor ${f2(melhor)}`);
}

// ---------------------------------------------------------------- 3. a candidata G
p('\n3. Candidata G: memória m + g·(150 − dias)/100, contra a memória fixa (cada ano previsto sem ele):');
const cG = comEP(ANOS_P, G), cB = comEP(ANOS_P, BASE);
saida.G = { m: cG.mem1.map(x => +x.toFixed(3)), g: cG.memgap.map(x => +x.toFixed(3)), memoriaFixa: cB.mem1.map(x => +x.toFixed(3)) };
const nivelEm = d => cG.mem1[0] + cG.memgap[0] * (150 - d) / 100;
p(`  Ajuste de 2007–2025: m ${f2(cG.mem1[0])} ± ${f2(cG.mem1[1])}, g ${f2(cG.memgap[0])} ± ${f2(cG.memgap[1])} (memória fixa: ${f2(cB.mem1[0])}). Nível que G dá: 150 dias ${f2(nivelEm(150))} · 111 dias ${f2(nivelEm(111))} · 56 dias (2027) ${f2(nivelEm(56))} · 244 dias ${f2(nivelEm(244))}`);
const prever = vars => Object.fromEntries([...ANOS_P, 2026].map(ano => [ano, jogoAJogo(ano, vars, ajustarDesenho(T, ANOS_P.filter(a => a !== ano), vars))]));
const PB = prever(BASE), PG = prever(G), dif = a => PG[a].map((r, i) => brier(r, r.gc, r.gf) - brier(PB[a][i], r.gc, r.gf));
const todo = ic(ANOS_P.flatMap(dif)), conf = ic(dif(2026)), curtos = ic([2021, 2025].flatMap(dif));
const eceB = calibracao([...ANOS_P, 2026].flatMap(a => PB[a])).ece, eceC = calibracao([...ANOS_P, 2026].flatMap(a => PG[a])).ece;
const r = { a: cG.memgap[0] - 1.96 * cG.memgap[1] > 0, b: !(todo.lo > 0), c: conf.media < 0, d: eceC - eceB <= 0.005 };
saida.G = { ...saida.G, todo, confirma2026: conf, curtos2021e2025: curtos, eceBase: eceB, eceCand: eceC, ...r, passa: r.a && r.b && r.c && r.d, porAno: Object.fromEntries([...ANOS_P, 2026].map(a => [a, +media(dif(a)).toFixed(5)])) };
p(`  2007–25 ${f4(todo.media)} [${f4(todo.lo)}; ${f4(todo.hi)}] · 2021 e 2025 (intervalos curtos) ${f4(curtos.media)} [${f4(curtos.lo)}; ${f4(curtos.hi)}] · 2026 ${f4(conf.media)} [${f4(conf.lo)}; ${f4(conf.hi)}] · calibração ${(100 * eceB).toFixed(2)} → ${(100 * eceC).toFixed(2)} pp`);
p(`  Régua: (a) ${r.a ? 'sim' : 'NÃO'} (b) ${r.b ? 'sim' : 'NÃO'} (c) ${r.c ? 'sim' : 'NÃO'} (d) ${r.d ? 'sim' : 'NÃO'} → ${saida.G.passa ? 'G PASSA (decisão do dono)' : 'G não passa'}`);

p('\nAo lado, depois de ver: contra o motor de hoje (campanha, promovido e G4), cada ano previsto sem ele:');
VARIAVEIS.fp = (c) => (c === 'Flamengo' || c === 'Palmeiras' ? [1, 1] : null);
const P4 = prever(['mem1', 'subiu', 'elite4']), PGF = prever([...G, 'fp']);
saida.aoLado = {};
for (const [n, X] of [['só a memória fixa', PB], ['G', PG], ['G com Flamengo e Palmeiras', PGF]]) {
  const d = a => X[a].map((r, i) => brier(r, r.gc, r.gf) - brier(P4[a][i], r.gc, r.gf)), t = ic(ANOS_P.flatMap(d)), rec = ic(ANOS_P.filter(a => a >= 2019).flatMap(d)), c = ic(d(2026));
  saida.aoLado[n] = { todo: t, de2019a2025: rec, confirma2026: c };
  p(`  ${n.padEnd(28)} 2007–25 ${f4(t.media)} [${f4(t.lo)}; ${f4(t.hi)}] · 2019–25 ${f4(rec.media)} [${f4(rec.lo)}; ${f4(rec.hi)}] · 2026 ${f4(c.media)} [${f4(c.lo)}; ${f4(c.hi)}]`); }
saida.coefGF = ajustarDesenho(T, ANOS_P, [...G, 'fp']); p('  G com Flamengo e Palmeiras, ajuste de 2007–2025: ' + Object.entries(saida.coefGF).map(([k, v]) => `${k} ${v.toFixed(3)}`).join(' · '));

fs.writeFileSync(path.join(RAIZ, 'eval/out/memoria_intervalo.txt'), L.join('\n') + '\n');
fs.writeFileSync(path.join(RAIZ, 'eval/out/memoria_intervalo.json'), JSON.stringify(saida, null, 1) + '\n');
