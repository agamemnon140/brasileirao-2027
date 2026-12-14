// A ELITE BRASILEIRA ESTÁ SUBESTIMADA? Série A, Copa do Brasil, Libertadores e Sul-Americana.
//
//   node eval/elite.mjs            (um minuto e meio; grava eval/out/elite.txt e .json)
//
// Pedido do dono em 13/12/2026, depois da conferência das copas continentais (os brasileiros
// ganharam 5 Libertadores em 5 contra 3,5 anunciadas, e nenhuma Sul-Americana contra 2,9):
// "vamos fazer esse teste da elite brasileira também nos campeonatos e copas brasileiras.
// Parece que nos últimos anos Flamengo e Palmeiras têm conseguido ocupar grande destaque".
//
// QUEM É A ELITE. Definida ANTES de cada temporada, sem olhar o que veio depois:
//   E2   campeão e vice da Série A do ano anterior
//   E4   os quatro primeiros da Série A do ano anterior
//   EP   elite persistente: ficou entre os quatro primeiros em pelo menos três das cinco
//        Séries A anteriores (existe de 2008 em diante). É a frase do dono posta em regra;
//        de 2022 a 2026 dá Flamengo e Palmeiras todo ano, Internacional em 2023 e Atlético-MG
//        em 2024 e 2025.
//   FP   Flamengo e Palmeiras, pelo nome. Fica só AO LADO: escolher os dois que mais ganharam
//        e perguntar se foram subestimados é ler de trás para a frente.
//
// PARTE A — SÉRIE A, 2007 a 2026 (eval/longa.mjs: a regra de partida no ar, com o coeficiente
// ajustado sem o ano previsto; projeção com o drift que está no ar, 15 com volta de 0,95)
//   A1  antes da 1ª rodada: pontos previstos contra pontos feitos; títulos e G4 anunciados
//       contra ocorridos
//   A2  jogo a jogo, com a força aprendendo: pontos por jogo esperados contra feitos, no ano
//       todo e por terço do campeonato
// PARTE B — AS COPAS E O MOTOR ÚNICO, 2022 a 2026
//   B1  jogo a jogo no motor único (eval/integrado.mjs): pontos por jogo esperados contra
//       feitos pela elite na Série A, na Copa do Brasil, na Libertadores e na Sul-Americana
//   B2  confrontos de mata-mata simulados na véspera (eval/out/copas_horizonte.json): a elite
//       contra quem não é elite, anunciado contra passou
//   B3  títulos anunciados contra ocorridos, do primeiro corte de cada copa
// PARTE C — CANDIDATAS
//   Força de partida da Série A (um coeficiente a mais cada, pela régua P de eval/longa.mjs):
//     topo     o quadrado do desvio de quem ficou acima da média: estica só a ponta de cima
//     elite4   quantas vezes o clube ficou entre os quatro primeiros nos quatro anos antes
//              do último (o último já está na memória de um ano)
//     longo    a média dos pontos por jogo desses mesmos quatro anos (ausente conta à parte)
//   Vantagem de copa (pela régua R1, nos jogos de copa com um clube da elite em campo):
//     copa+e   nos jogos da Copa do Brasil e das copas continentais o clube da elite (E4, e
//              ao lado EP) joga com força e a mais, e = 0,10 e 0,20, do mesmo jeito que a
//              altitude entra. É a hipótese "a elite rende mais na copa do que na liga".
// PARTE D — ENSAIO NO MOTOR DE 2027 (acrescentada depois de ver A, B e C; não entra na régua)
//   O que a candidata que passou (elite4) faria com as chances de 2027 se entrasse na força de
//   partida da Série A. É um ensaio, não o motor: soma à força de cada clube a diferença entre
//   a regra com elite4 e a regra no ar, as duas ajustadas em 2019–2026 (a época em que a
//   memória do ajuste, 0,32, é a do motor, 0,31).
//
// RÉGUA E, escrita antes de rodar (é do Claude; o dono decide o que fazer com o resultado).
// O que já tinha sido visto: em eval/longa.mjs, o favorito foi campeão em 6 de 20 Séries A
// contra 3,4 anunciados (dentro do intervalo, 1 a 6); os números das copas citados acima; o
// favorito da Copa do Brasil passou em 103 de 155 confrontos contra 111 anunciados; e quem
// são os quatro primeiros de 2018 a 2026. Nenhuma conta por grupo de elite tinha sido feita.
//   E-A  a elite está subestimada na Série A se, para E2 em 2007–2026, os pontos feitos menos
//        os previstos antes da 1ª rodada têm intervalo de 95% (reamostrando clube-temporada)
//        todo acima de zero. "É coisa recente" se isso vale em 2019–2026 e não em 2007–2018.
//        EP e E4 ao lado; A2 diz se a força aprendida durante o ano corrige.
//   E-B  está subestimada nas copas se, para E4 em 2022–2026, os pontos por jogo feitos menos
//        os esperados nos jogos de copa (B1) têm intervalo de 95% todo acima de zero. B2 e B3
//        ao lado: são poucos eventos.
//   E-C  uma candidata passa pela régua do seu estudo (P ou R1). Sem candidata que passe, não
//        há o que pôr no motor, mesmo que o diagnóstico aponte viés.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ANOS, carregar, ajustarDesenho, forcaDe, DESENHOS, FORMAS, VARIAVEIS, projetar, intervalo90 } from './longa.mjs';
import { preverIntegrado, mapaBR } from './integrado.mjs';
import { carregarBrasil, normNome } from './lib/dados.mjs';
import { brier, ic, media, calibracao, regraR1, linhaR1, ANOS_ESCOLHA, ANO_CONFIRMA } from './lib/metricas.mjs';
import { replay, normalizadores } from '../engine/forca.mjs';
import { estadoDe, projetarCompeticao, AJUSTES_PADRAO } from '../engine/projecao.mjs';
import { lerEntradas } from '../scripts/projecao.mjs';
import { mulberry32 } from '../engine/rng.mjs';

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const L = [], p = s => { L.push(s); console.log(s); }, f1 = x => (x >= 0 ? '+' : '−') + Math.abs(x).toFixed(1), f2 = x => (x >= 0 ? '+' : '−') + Math.abs(x).toFixed(2), f3 = x => (x >= 0 ? '+' : '−') + Math.abs(x).toFixed(3), f4 = x => (x >= 0 ? '+' : '−') + Math.abs(x).toFixed(4);
const rnd = mulberry32(13122026), saida = { A1: {}, A2: {}, B1: {}, B2: {}, B3: {}, C: {} };
const T = carregar(), ESC = ANOS.filter(a => a <= 2025);
// quantas vezes o clube ficou entre os quatro primeiros nos anos de `de` a `ate` (o que houver nos dados)
const g4Entre = (c, de, ate) => { let n = 0; for (let y = de; y <= ate; y++) if (T[y]?.camp[c]?.pos <= 4) n++; return n; };
const FP = new Set(['Flamengo', 'Palmeiras']);
const GRUPOS = {
  'E2 campeão e vice do ano anterior': x => x.posAnt !== null && x.posAnt <= 2,
  'E4 quatro primeiros do ano anterior': x => x.posAnt !== null && x.posAnt <= 4,
  'EP G4 em 3 dos 5 anos anteriores': x => x.ano >= 2008 && g4Entre(x.clube, x.ano - 5, x.ano - 1) >= 3,
  'FP Flamengo e Palmeiras (pelo nome)': x => FP.has(x.clube),
  '   do 5º ao 12º do ano anterior': x => x.posAnt !== null && x.posAnt >= 5 && x.posAnt <= 12,
  '   do 13º ao 16º e quem subiu': x => x.posAnt === null || x.posAnt >= 13,
};
const ERAS = { '2007–2026': () => true, '2007–2018': x => x.ano <= 2018, '2019–2026': x => x.ano >= 2019 };
const conta = (ps, ys) => { const an = ps.reduce((s, x) => s + x, 0), oc = ys.reduce((s, x) => s + x, 0), int = ps.length ? intervalo90(ps, rnd) : [0, 0]; return { anunciado: +an.toFixed(2), ocorrido: oc, intervalo: int, fora: oc < int[0] || oc > int[1] }; };
const mostra = r => `${r.anunciado.toFixed(1)} → ${r.ocorrido} [${r.intervalo[0]} a ${r.intervalo[1]}]${r.fora ? ' FORA' : ''}`;
const estrela = d => (d.lo > 0 ? ' ↑' : d.hi < 0 ? ' ↓' : '');

// ------------------------------------------------------------------ PARTE A: Série A, 2007–2026

const FORMA = FORMAS['drift 15 que volta 0.95'](0);
// previsões antes da 1ª rodada de um desenho de partida, com o coeficiente ajustado sem o ano previsto
const antesDaPrimeira = vars => ANOS.flatMap(ano => projetar(T, ano, forcaDe(T, ano, vars, ajustarDesenho(T, ANOS.filter(a => a !== ano), vars)), FORMA, ano * 7919));
// o ano inteiro jogo a jogo, guardando quem jogou
const jogoAJogo = (ano, vars, coef) => { const forca = forcaDe(T, ano, vars, coef), K = normalizadores(T[ano].clubes, forca), g = { total: T[ano - 1].total, pesoCasa: T[ano - 1].pesoCasa }; return replay(T[ano].jogos, forca, () => ({ ...g, ...K, w: 1 })); };
function tabelaA1(prevs, rot) {
  const out = {};
  for (const [era, fe] of Object.entries(ERAS)) {
    p(`  ${era}`);
    for (const [nome, fg] of Object.entries(GRUPOS)) {
      const k = prevs.filter(x => fe(x) && fg(x)); if (!k.length) continue;
      const d = ic(k.map(x => x.real - x.media)), tit = conta(k.map(x => x.titulo), k.map(x => (x.posReal === 1 ? 1 : 0))), g4 = conta(k.map(x => x.g4), k.map(x => (x.posReal <= 4 ? 1 : 0)));
      (out[era] ||= {})[nome.trim()] = { n: k.length, previsto: +media(k.map(x => x.media)).toFixed(1), feito: +media(k.map(x => x.real)).toFixed(1), diferenca: d, titulo: tit, g4 };
      p(`    ${nome.padEnd(38)} n=${String(k.length).padStart(3)} · pontos ${media(k.map(x => x.media)).toFixed(1)} previstos, ${media(k.map(x => x.real)).toFixed(1)} feitos: ${f1(d.media)} [${f1(d.lo)}; ${f1(d.hi)}]${estrela(d)} · título ${mostra(tit)} · G4 ${mostra(g4)}`);
    }
  }
  saida.A1[rot] = out; return out;
}
p(`A ELITE BRASILEIRA ESTÁ SUBESTIMADA?  (↑ = feito acima do previsto com intervalo de 95% todo acima de zero; ↓ = abaixo; título e G4: anunciado → ocorrido [intervalo de 90%])\n`);
p(`A1. Série A antes da 1ª rodada, ${ANOS[0]}–${ANOS[ANOS.length - 1]} (${ANOS.length} temporadas; partida no ar, drift 15 com volta de 0,95)`);
const prevsBase = antesDaPrimeira(DESENHOS.base);
tabelaA1(prevsBase, 'no ar');
{ const k = prevsBase.filter(x => FP.has(x.clube) && x.ano >= 2019).sort((a, b) => a.ano - b.ano || a.clube.localeCompare(b.clube));
  p('  Flamengo e Palmeiras, ano a ano (previsto → feito, posição): ' + k.map(x => `${x.ano} ${x.clube.slice(0, 3)} ${x.media.toFixed(0)} → ${x.real} (${x.posReal}º)`).join(' · ')); }

p(`\nA2. Série A jogo a jogo, com a força aprendendo (pontos por jogo feitos − esperados; por terço: rodadas 1–13, 14–26, 27–38)`);
const jogosBase = Object.fromEntries(ANOS.map(ano => [ano, jogoAJogo(ano, DESENHOS.base, ajustarDesenho(T, ESC.filter(a => a !== ano), DESENHOS.base))]));
{ // por clube-temporada: [feito − esperado, jogos] no ano e em cada terço
  const cs = {};
  for (const ano of ANOS) for (const r of jogosBase[ano]) for (const [c, e, y] of [[r.jogo.casa, 3 * r.pH + r.pD, r.gc > r.gf ? 3 : r.gc === r.gf ? 1 : 0], [r.jogo.fora, 3 * r.pA + r.pD, r.gf > r.gc ? 3 : r.gc === r.gf ? 1 : 0]]) {
    const k = (cs[`${ano}|${c}`] ||= { ano, clube: c, posAnt: T[ano - 1].camp[c]?.pos ?? null, t: [[0, 0], [0, 0], [0, 0], [0, 0]] }), ter = r.jogo.rodada <= 13 ? 1 : r.jogo.rodada <= 26 ? 2 : 3;
    k.t[0][0] += y - e; k.t[0][1]++; k.t[ter][0] += y - e; k.t[ter][1]++;
  }
  for (const [era, fe] of Object.entries(ERAS)) {
    p(`  ${era}`);
    for (const [nome, fg] of Object.entries(GRUPOS)) {
      const k = Object.values(cs).filter(x => fe(x) && fg(x)); if (!k.length) continue;
      const d = [0, 1, 2, 3].map(i => ic(k.map(x => x.t[i][0] / x.t[i][1])));
      ((saida.A2[era] ||= {}))[nome.trim()] = { n: k.length, ano: d[0], tercos: d.slice(1) };
      p(`    ${nome.padEnd(38)} n=${String(k.length).padStart(3)} · ano ${f3(d[0].media)} [${f3(d[0].lo)}; ${f3(d[0].hi)}]${estrela(d[0])} · terços ${d.slice(1).map(x => f3(x.media) + estrela(x)).join(' · ')}`);
    }
  }
}

// ------------------------------------------------------------------ PARTE B: copas e motor único, 2022–2026

const B = carregarBrasil(), TODOS = [...ANOS_ESCOLHA, ANO_CONFIRMA], KA = { memoria: ['A'], troca: ['subiu|A'] };
const NOME_LONGO = { 'Atletico-MG': 'atletico mineiro', Internacional: 'internacional', Flamengo: 'flamengo', Palmeiras: 'palmeiras' };
// os grupos de elite de cada ano, em id da CBF
const ELITE = Object.fromEntries(TODOS.map(ano => {
  const daA = Object.keys(B.serieDe[ano]).filter(c => B.serieDe[ano][c] === 'A'), sit = c => B.situacao(c, ano), porNome = n => { const k = daA.filter(c => normNome(B.nomes[c]) === n); if (k.length !== 1) throw new Error(`elite: ${n} em ${ano} casou com ${k.length} clubes`); return k[0]; };
  const ep = T[ano].clubes.filter(c => g4Entre(c, ano - 5, ano - 1) >= 3).map(c => { if (!NOME_LONGO[c]) throw new Error(`elite: ${c} sem nome da CBF`); return porNome(NOME_LONGO[c]); });
  return [ano, { E2: new Set(daA.filter(c => sit(c).ant === 'A' && sit(c).posAnt <= 2)), E4: new Set(daA.filter(c => sit(c).ant === 'A' && sit(c).posAnt <= 4)), EP: new Set(ep), FP: new Set([porNome('flamengo'), porNome('palmeiras')]) }];
}));
for (const ano of TODOS) for (const g of ['E2', 'E4']) if (ELITE[ano][g].size !== Number(g[1])) throw new Error(`elite: ${g} de ${ano} com ${ELITE[ano][g].size} clubes`);
const ROT = { E2: 'E2 campeão e vice do ano anterior', E4: 'E4 quatro primeiros do ano anterior', EP: 'EP G4 em 3 dos 5 anos anteriores', FP: 'FP Flamengo e Palmeiras (pelo nome)' };
p(`\nElite de cada ano: ` + TODOS.map(ano => `${ano}: E4 ${[...ELITE[ano].E4].map(c => B.nomes[c]).join(', ')}; EP ${[...ELITE[ano].EP].map(c => B.nomes[c]).join(', ')}`).join(' | '));

p(`\nB1. Motor único, jogo a jogo, 2022–2026 (pontos por jogo feitos − esperados pelo clube da elite, contra quem não é do mesmo grupo; intervalo reamostrando jogos)`);
const integrado = Object.fromEntries(TODOS.map(ano => [ano, preverIntegrado(ano, KA)]));
const COMPS = { 'Série A': g => g.comp === 'A', 'Copa do Brasil': g => g.comp === 'CB', Libertadores: g => g.comp === 'lib', 'Sul-Americana': g => g.comp === 'sula', 'as três copas': g => g.comp === 'CB' || g.comp === 'lib' || g.comp === 'sula' };
const ehCopa = COMPS['as três copas'];
// uma linha por jogo com exatamente um clube do grupo: [feito − esperado, esperado, feito]
const ladoDaElite = (R, grupo, fc) => TODOS.flatMap(ano => R[ano].filter(r => fc(r.jogo)).map(r => { const c = ELITE[ano][grupo].has(r.jogo.casa), f = ELITE[ano][grupo].has(r.jogo.fora); if (c === f) return null;
  const e = c ? 3 * r.pH + r.pD : 3 * r.pA + r.pD, y = c ? (r.gc > r.gf ? 3 : r.gc === r.gf ? 1 : 0) : r.gf > r.gc ? 3 : r.gc === r.gf ? 1 : 0; return { d: y - e, e, y }; }).filter(Boolean));
for (const g of Object.keys(ROT)) {
  const linha = Object.entries(COMPS).map(([comp, fc]) => { const k = ladoDaElite(integrado, g, fc); if (!k.length) return `${comp}: sem jogos`; const d = ic(k.map(x => x.d)); ((saida.B1[g] ||= {}))[comp] = { n: k.length, esperado: +media(k.map(x => x.e)).toFixed(3), feito: +media(k.map(x => x.y)).toFixed(3), diferenca: d };
    return `${comp} (n=${k.length}) ${media(k.map(x => x.e)).toFixed(2)} → ${media(k.map(x => x.y)).toFixed(2)}: ${f2(d.media)} [${f2(d.lo)}; ${f2(d.hi)}]${estrela(d)}`; });
  p(`  ${ROT[g]}\n      ` + linha.join(' · '));
}

p(`\nB2. Confrontos de mata-mata simulados na véspera, 2022–2026 (clube da elite contra quem não é do grupo: anunciado → passou [intervalo de 90%])`);
const CH = JSON.parse(fs.readFileSync(path.join(RAIZ, 'eval/out/copas_horizonte.json'), 'utf8'));
const idDe = (ano, k) => (k.includes('|') ? mapaBR(ano)[k] ?? k : k);
const confrontos = CH.confrontos.lista.map(s => { const [copa, ano, fase, a, b, pa, ya] = s.split(' ; '); return { copa, ano: +ano, fase, a: idDe(+ano, a), b: idDe(+ano, b), pa: +pa, ya: +ya }; });
for (const g of Object.keys(ROT)) {
  const linha = [['Copa do Brasil', c => c.copa === 'CB'], ['Libertadores', c => c.copa === 'LIB'], ['Sul-Americana', c => c.copa === 'SULA'], ['as três copas', () => true]].map(([rot, f]) => {
    const k = confrontos.filter(f).map(c => { const ea = ELITE[c.ano][g].has(c.a), eb = ELITE[c.ano][g].has(c.b); return ea === eb ? null : ea ? [c.pa, c.ya] : [1 - c.pa, 1 - c.ya]; }).filter(Boolean), r = conta(k.map(x => x[0]), k.map(x => x[1]));
    ((saida.B2[g] ||= {}))[rot] = { n: k.length, ...r }; return `${rot} (n=${k.length}) ${mostra(r)}`; });
  p(`  ${ROT[g].padEnd(38)} ` + linha.join(' · '));
}

p(`\nB3. Títulos de copa, 2022–2026, do primeiro corte de cada copa (CB: véspera da fase de 32; Libertadores: véspera dos grupos; Sul-Americana: véspera das oitavas): anunciado → ocorrido`);
const titulos = CH.titulosNoAr.map(s => { const [corte, ano, clube, pt, y] = s.split(' ; '); return { corte, ano: +ano, clube: idDe(+ano, clube), p: +pt, y: +y }; });
for (const g of Object.keys(ROT)) {
  const linha = [['Copa do Brasil', 'CB32'], ['Libertadores', 'LIBg'], ['Sul-Americana', 'SULA16']].map(([rot, corte]) => { const k = titulos.filter(x => x.corte === corte && ELITE[x.ano][g].has(x.clube)), r = conta(k.map(x => x.p), k.map(x => x.y)); ((saida.B3[g] ||= {}))[rot] = { n: k.length, ...r }; return `${rot} (${k.length} participações) ${mostra(r)}`; });
  p(`  ${ROT[g].padEnd(38)} ` + linha.join(' · '));
}

// ------------------------------------------------------------------ PARTE C: candidatas

VARIAVEIS.topo = (c, T, ano) => { const k = T[ano - 1].camp[c]; return k && k.dev > 0 ? [k.dev ** 2, k.dev ** 2] : null; };
// elite4 está em eval/longa.mjs (VARIAVEIS), desde que foi para o motor
VARIAVEIS.longo = (c, T, ano) => { let s = 0; for (let y = ano - 5; y <= ano - 2; y++) s += T[y]?.camp[c]?.dev ?? 0; return s ? [s / 4, s / 4] : null; };
VARIAVEIS.foraLongo = (c, T, ano) => { let n = 0; for (let y = ano - 5; y <= ano - 2; y++) if (T[y] && !T[y].camp[c]) n++; return n ? [n / 4, n / 4] : null; };
const CAND = { topo: ['mem1', 'subiu', 'topo'], elite4: ['mem1', 'subiu', 'elite4'], longo: ['mem1', 'subiu', 'longo', 'foraLongo'] };
p(`\nC1. Força de partida da Série A: candidatas contra a regra no ar, jogo a jogo, pela régua P (2007–2025, cada ano previsto com os outros; 2026 confirma)`);
{ const e4 = (ano, r) => { const a = T[ano - 1].camp[r.jogo.casa]?.pos, b = T[ano - 1].camp[r.jogo.fora]?.pos; return a <= 4 || b <= 4; };
  for (const [nome, vars] of Object.entries(CAND)) {
    const cand = Object.fromEntries(ANOS.map(ano => [ano, jogoAJogo(ano, vars, ajustarDesenho(T, ESC.filter(a => a !== ano), vars))]));
    const dif = (ano, filtro = () => true) => cand[ano].map((r, i) => (filtro(r) ? brier(r, r.gc, r.gf) - brier(jogosBase[ano][i], r.gc, r.gf) : null)).filter(v => v !== null);
    const agg = ic(ESC.flatMap(a => dif(a))), anos = ESC.filter(a => media(dif(a)) < 0).length, conf = ic(dif(2026)), comElite = ic(ESC.flatMap(a => dif(a, r => e4(a, r)))), recente = ic(ESC.filter(a => a >= 2019).flatMap(a => dif(a))), cedo = ic(ESC.flatMap(a => dif(a, r => r.jogo.rodada <= 10)));
    const eceC = calibracao(ANOS.flatMap(a => cand[a])).ece, eceB = calibracao(ANOS.flatMap(a => jogosBase[a])).ece, a = agg.hi < 0, b = anos >= 13, c = conf.media <= 0, d = eceC - eceB <= 0.005, coef = ajustarDesenho(T, ESC, vars);
    saida.C[nome] = { agregado: agg, anosQueMelhoram: anos, confirma: conf, jogosComE4: comElite, de2019a2025: recente, dezPrimeiras: cedo, eceCand: eceC, eceBase: eceB, a, b, c, d, passa: a && b && c && d, coeficientes: coef };
    p(`  ${nome.padEnd(7)} 2007–25 ${f4(agg.media)} [${f4(agg.lo)}; ${f4(agg.hi)}] · anos ${anos}/19 · 2026 ${f4(conf.media)} [${f4(conf.lo)}; ${f4(conf.hi)}] · calibração ${(100 * eceB).toFixed(2)} → ${(100 * eceC).toFixed(2)} pp · (a) ${a ? 'sim' : 'NÃO'} (b) ${b ? 'sim' : 'NÃO'} (c) ${c ? 'sim' : 'NÃO'} (d) ${d ? 'sim' : 'NÃO'} → ${a && b && c && d ? 'PASSA' : 'não passa'}`);
    p(`          jogos com clube do E4: ${f4(comElite.media)} [${f4(comElite.lo)}; ${f4(comElite.hi)}] · 2019–2025: ${f4(recente.media)} [${f4(recente.lo)}; ${f4(recente.hi)}] · dez primeiras rodadas: ${f4(cedo.media)} [${f4(cedo.lo)}; ${f4(cedo.hi)}] · coeficientes: ${Object.entries(coef).map(([k, v]) => `${k} ${v.toFixed(3)}`).join(' · ')}`);
    // o que a candidata faria com a leitura A1 da elite
    const pv = antesDaPrimeira(vars), le = (rot, f) => { const k = pv.filter(f), dd = ic(k.map(x => x.real - x.media)), t = conta(k.map(x => x.titulo), k.map(x => (x.posReal === 1 ? 1 : 0))); return `${rot}: pontos ${f1(dd.media)} [${f1(dd.lo)}; ${f1(dd.hi)}], título ${mostra(t)}`; };
    p(`          antes da 1ª rodada com ela, 2007–2026 — ${le('E2', GRUPOS['E2 campeão e vice do ano anterior'])} · ${le('EP', GRUPOS['EP G4 em 3 dos 5 anos anteriores'])}`);
    { const rec = f => x => x.ano >= 2019 && f(x); p(`          idem, só 2019–2026 — ${le('E2', rec(GRUPOS['E2 campeão e vice do ano anterior']))} · ${le('EP', rec(GRUPOS['EP G4 em 3 dos 5 anos anteriores']))} · ${le('FP', rec(GRUPOS['FP Flamengo e Palmeiras (pelo nome)']))}`); }
  }
  // a memória de um ano por época: o coeficiente da regra no ar ajustado em cada metade
  const porEpoca = [[2007, 2018], [2019, 2025]].map(([a, b]) => `${a}–${b}: ${ajustarDesenho(T, ESC.filter(y => y >= a && y <= b), DESENHOS.base).mem1.toFixed(3)}`);
  saida.C.memoriaPorEpoca = porEpoca; p(`  Ao lado: a memória de um ano (ρ por ponto por jogo) ajustada em cada época: ${porEpoca.join(' · ')} · 2007–2025: ${ajustarDesenho(T, ESC, DESENHOS.base).mem1.toFixed(3)}`);
}

p(`\nC2. Vantagem de copa para a elite, no motor único, pela régua R1 (2022–2025 escolhe, 2026 confirma)`);
{ const comUm = g => x => ehCopa(x.jogo) && ELITE[x.jogo.ano][g].has(x.jogo.casa) !== ELITE[x.jogo.ano][g].has(x.jogo.fora);
  saida.C.copa = {};
  for (const g of ['E4', 'EP']) for (const e of [0.10, 0.20]) {
    const R = Object.fromEntries(TODOS.map(ano => [ano, preverIntegrado(ano, KA, { ajuste: j => (ehCopa(j) ? e * ((ELITE[ano][g].has(j.casa) ? 1 : 0) - (ELITE[ano][g].has(j.fora) ? 1 : 0)) : 0) })]));
    const r = regraR1(R, integrado, comUm(g)), tudo = regraR1(R, integrado), liga = regraR1(R, integrado, x => x.jogo.comp === 'A');
    saida.C.copa[`${g} +${e.toFixed(2)}`] = { jogosDeCopaComElite: r, todosOsJogos: tudo, serieA: liga };
    p('  ' + linhaR1(`copa+${e.toFixed(2)} para ${g} [jogos de copa com um clube do grupo]`, r));
    p('       ' + linhaR1('todos os jogos', tudo)); p('       ' + linhaR1('Série A (a força aprendida muda)', liga));
  }
}

// ------------------------------------------------------------------ PARTE D: ensaio no motor de 2027

p(`\nD. Ensaio: a candidata elite4 na força de partida da Série A de 2027 (chances em %, no ar → com ela; 20.000 temporadas)`);
// Em 14/12/2026 a peça foi para o motor (eval/memoria_longa.mjs): somá-la de novo aqui seria
// contar duas vezes. A saída gravada em eval/out/elite.* é a de 13/12, com o motor de antes.
if (lerEntradas().parametros.serieA.g4) p('  O motor já tem a peça (14/12/2026): o ensaio não se aplica. A leitura de 13/12 está em docs/DECISOES.md.');
else { const E = lerEntradas(), A = E.competicoes.find(c => c.id === 'A'), epoca = ANOS.filter(a => a >= 2019), cb = ajustarDesenho(T, epoca, DESENHOS.base), ce = ajustarDesenho(T, epoca, CAND.elite4);
  const n = x => String(x).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace('red bull ', ''), longo = Object.fromEntries([2022, 2023, 2024, 2025, 2026].flatMap(y => T[y].clubes).map(c => [n(c), c]));
  const e0 = estadoDe(E, { ajustes: AJUSTES_PADRAO }), e1 = estadoDe(E, { ajustes: AJUSTES_PADRAO }), delta = {};
  for (const t of A.times) { const nl = longo[n(t)], k = nl && T[2026].camp[nl], g4 = nl ? g4Entre(nl, 2022, 2025) : 0;
    delta[t] = { g4, d: (ce.mem1 - cb.mem1) * (k ? k.dev : 0) + (ce.subiu - cb.subiu) * (k ? 0 : 1) + ce.elite4 * g4 / 4 };
    e1.forca.atk[t] *= Math.exp(delta[t].d); e1.forca.def[t] *= Math.exp(-delta[t].d); }
  p(`  Regra no ar ajustada em 2019–2026: ${Object.entries(cb).map(([k, v]) => `${k} ${v.toFixed(3)}`).join(' · ')}. Com elite4: ${Object.entries(ce).map(([k, v]) => `${k} ${v.toFixed(3)}`).join(' · ')}.`);
  p('  Força de partida (ρ no ar → com elite4; entre parênteses, vezes no G4 de 2022 a 2025): ' + A.times.map(t => `${t} ${f2(e0.partida[t].rho)} → ${f2(e0.partida[t].rho + delta[t].d)} (${delta[t].g4})`).join(' · '));
  saida.D = { coeficientes: { noAr: cb, elite4: ce }, forca: Object.fromEntries(A.times.map(t => [t, { rho: +e0.partida[t].rho.toFixed(3), com: +(e0.partida[t].rho + delta[t].d).toFixed(3), g4: delta[t].g4 }])), chances: {} };
  for (const [id, rot, cols] of [['A', 'Série A', [['zonas', 'titulo', 'título'], ['zonas', 'libertadores', 'vaga direta na Libertadores'], ['zonas', 'rebaixado', 'queda']]], ['CB', 'Copa do Brasil', [['ev', 'titulo', 'título']]], ['LIB', 'Libertadores', [['ev', 'titulo', 'título']]]]) {
    const r0 = projetarCompeticao(E, id, { estado: e0 }), r1 = projetarCompeticao(E, id, { estado: e1 }), l1 = Object.fromEntries(r1.linhas.map(l => [l.time, l]));
    for (const [de, col, nome] of cols) { const top = r0.linhas.filter(l => A.times.includes(l.time)).sort((a, b) => (b[de][col] ?? 0) - (a[de][col] ?? 0) || (l1[b.time][de][col] ?? 0) - (l1[a.time][de][col] ?? 0)).slice(0, col === 'rebaixado' ? 6 : 8);
      const quem = col === 'rebaixado' ? [...top, ...r0.linhas.filter(l => ['Flamengo', 'Palmeiras'].includes(l.time))] : top;
      (saida.D.chances[rot] ||= {})[nome] = Object.fromEntries(quem.map(l => [l.time, [l[de][col] ?? 0, l1[l.time][de][col] ?? 0]]));
      p(`  ${rot}, ${nome}: ` + quem.map(l => `${l.time} ${(l[de][col] ?? 0).toFixed(1)} → ${(l1[l.time][de][col] ?? 0).toFixed(1)}`).join(' · ')); }
  }
}

fs.writeFileSync(path.join(RAIZ, 'eval/out/elite.txt'), L.join('\n') + '\n');
fs.writeFileSync(path.join(RAIZ, 'eval/out/elite.json'), JSON.stringify(saida, null, 1) + '\n');
