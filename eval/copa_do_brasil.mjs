// ESTUDO: força de partida dos clubes brasileiros e a Copa do Brasil (decisões 8 e 9).
//
//   node eval/copa_do_brasil.mjs
//
// Perguntas, cada uma julgada pela régua R1 (eval/lib/metricas.mjs):
//   1. Partida. Sobre "todos iguais dentro da divisão" (K0), o que acrescenta a memória do
//      ano anterior por série (K1), o ajuste de quem trocou de divisão (K2) e o degrau do
//      estado para Série D e clubes sem série (K3)? E a memória só na Série A (KA)?
//   2. Mando na Copa do Brasil: o do app de 2026 (0,652), o das ligas (0,60) ou o ajustado?
//   3. Peso do jogo de Copa do Brasil na atualização da força: 0, 0,5, 1,5 e 2 contra 1.
//
// Como: para cada ano de 2022 a 2025 os degraus são ajustados nos outros três anos
// (eval/lib/sementes.mjs) e o ano de fora é previsto pelo motor em ordem de data, ligas e
// copa juntas, a força aprendendo jogo a jogo. 2026 usa os degraus de 2022–2025 e só confirma.
// Ligas: pesoCasa 0,60 e os totais da decisão 5, fixos em todas as variantes.
import fs from 'node:fs';
import path from 'node:path';
import { carregarBrasil, SERIES, RAIZ } from './lib/dados.mjs';
import { ajustarSementes, rhoDe, contextoDe, COL, UFS, TROCAS } from './lib/sementes.mjs';
import { replay, forcaSimetrica, normalizadores } from './lib/replay.mjs';
import { regraR1, linhaR1, ANOS_ESCOLHA, ANO_CONFIRMA, brier, media } from './lib/metricas.mjs';

const B = carregarBrasil();
export const LIGA = { A: { total: 2.46, pesoCasa: 0.60 }, B: { total: 2.13, pesoCasa: 0.60 }, C: { total: 2.23, pesoCasa: 0.60 }, D: { total: 2.31, pesoCasa: 0.60 } };
const PESO_CASA_APP_2026 = 0.652;
const TODOS = [...ANOS_ESCOLHA, ANO_CONFIRMA], treino = ano => ANOS_ESCOLHA.filter(a => a !== ano);
const memoFit = {};
const fitDe = (anos, v) => (memoFit[anos.join() + JSON.stringify(v)] ||= ajustarSementes(anos, v));

// opt: { pesoCasaCB: número ou 'ajustado', wCB, intensidade: { peça: multiplicador } (ver
//        eval/lib/sementes.mjs), treino: anos de ajuste (padrão: os outros anos de 2022–2025) }
export function prever(ano, v, opt = {}) {
  const fit = fitDe(opt.treino ?? treino(ano), v), doAno = B.jogos.filter(g => g.ano === ano);
  const clubes = [...new Set(doAno.flatMap(g => [g.casa, g.fora]))];
  const forca = forcaSimetrica(Object.fromEntries(clubes.map(c => [c, rhoDe(B.situacao(c, ano), v, fit.b, opt.intensidade)])));
  const K = Object.fromEntries(SERIES.map(s => [s, normalizadores(clubes.filter(c => B.divisao(c, ano) === s), forca)]));
  const cb = contextoDe(fit.b, 'CB'), pCB = opt.pesoCasaCB === undefined || opt.pesoCasaCB === 'ajustado' ? cb.pesoCasa : opt.pesoCasaCB, wCB = opt.wCB ?? 1;
  return replay(doAno, forca, g => (g.comp === 'CB' ? { total: cb.total, pesoCasa: pCB, w: wCB } : { ...LIGA[g.comp], ...K[g.comp], w: 1 }));
}
const rodar = (v, opt) => Object.fromEntries(TODOS.map(a => [a, prever(a, v, opt)]));

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(RAIZ, 'eval', 'copa_do_brasil.mjs')) {
  const saida = { regua: 'R1', brier: {}, comparacoes: {}, coeficientes: {} };
  const ehCB = x => x.jogo.comp === 'CB', ehLiga = x => x.jogo.comp !== 'CB';
  const bri = (r, f = () => true) => Object.fromEntries(TODOS.map(a => [a, +media(r[a].filter(f).map(x => brier(x, x.gc, x.gf))).toFixed(4)]));
  const cmp = (nome, cand, base, filtro) => { const r = regraR1(cand, base, filtro); saida.comparacoes[nome] = r; console.log(linhaR1(nome, r)); return r; };
  const n = a => B.jogos.filter(g => g.ano === a && g.gc !== null).length;
  console.log(`Brasil: ${TODOS.map(a => `${a}: ${n(a)} jogos (${B.jogos.filter(g => g.ano === a && g.comp === 'CB' && g.gc !== null).length} de Copa do Brasil)`).join(' · ')}\n`);

  // 1. Partida. Base das copas nesta etapa: mando ajustado e peso 1.
  // KA foi definida DEPOIS de ver que o ganho de K1 e K2 estava todo na Série A: memória e
  // ajuste de quem subiu só na Série A, o resto como K0. Entra na escada por último.
  const V = { K0: {}, K1: { memoria: true }, K2: { memoria: true, troca: true }, K3: { memoria: true, troca: true, uf: true }, KA: { memoria: ['A'], troca: ['subiu|A'] } };
  const R = {}; for (const [k, v] of Object.entries(V)) { R[k] = rodar(v); saida.brier[k] = { todos: bri(R[k]), ligas: bri(R[k], ehLiga), copa: bri(R[k], ehCB) }; console.log(`Brier ${k}  todos ${JSON.stringify(saida.brier[k].todos)}  copa ${JSON.stringify(saida.brier[k].copa)}`); }
  for (const s of SERIES) console.log(`  Série ${s}: ` + Object.keys(V).map(k => `${k} ${media(ANOS_ESCOLHA.flatMap(a => R[k][a].filter(x => x.jogo.comp === s).map(x => brier(x, x.gc, x.gf)))).toFixed(4)}`).join('  ') + '  (2022–25)');
  console.log('');
  let ad = 'K0';
  for (const k of ['K1', 'K2', 'K3']) { if (cmp(`${k} × ${ad}`, R[k], R[ad]).adota) ad = k; }
  cmp('K2 × K1', R.K2, R.K1); cmp('K3 × K2', R.K3, R.K2);
  if (ad === 'K0' && cmp('KA (só Série A) × K0', R.KA, R.K0).adota) ad = 'KA';
  if (ad === 'KA') cmp('K2 × KA (memória e troca também em B, C e D)', R.K2, R.KA);
  // cortes para leitura (não fazem parte da regra): por série e pelo começo do campeonato
  const maxRod = {}; for (const g of B.jogos) if (g.liga) maxRod[g.comp + g.ano] = Math.max(maxRod[g.comp + g.ano] || 0, g.rodada);
  const q1 = x => x.jogo.liga && x.jogo.rodada <= Math.ceil(maxRod[x.jogo.comp + x.jogo.ano] / 4);
  console.log('  cortes de K2 × K0, para leitura:');
  for (const s of SERIES) console.log('   ' + linhaR1(`Série ${s}`, (saida.comparacoes[`K2 × K0 [Série ${s}]`] = regraR1(R.K2, R.K0, x => x.jogo.comp === s))));
  console.log('   ' + linhaR1('1º quarto das ligas', (saida.comparacoes['K2 × K0 [1º quarto]'] = regraR1(R.K2, R.K0, q1))));
  console.log('   ' + linhaR1('resto das ligas', (saida.comparacoes['K2 × K0 [resto]'] = regraR1(R.K2, R.K0, x => x.jogo.liga && !q1(x)))));
  console.log('   ' + linhaR1('Copa do Brasil', (saida.comparacoes['K2 × K0 [copa]'] = regraR1(R.K2, R.K0, ehCB))));
  console.log('   ' + linhaR1('K3 × K2, Série D e copa', (saida.comparacoes['K3 × K2 [D e copa]'] = regraR1(R.K3, R.K2, x => x.jogo.comp === 'D' || x.jogo.comp === 'CB'))));
  const v = V[ad];

  // 2. Mando na Copa do Brasil (só os jogos da copa)
  console.log('');
  const mApp = rodar(v, { pesoCasaCB: PESO_CASA_APP_2026 }), mLiga = rodar(v, { pesoCasaCB: 0.60 });
  saida.brier.mando = { app0652: bri(mApp, ehCB), liga060: bri(mLiga, ehCB), ajustado: bri(R[ad], ehCB) };
  const rLiga = cmp('mando da copa 0,60 × 0,652', mLiga, mApp, ehCB); cmp('mando da copa ajustado × 0,652', R[ad], mApp, ehCB); cmp('mando da copa ajustado × 0,60', R[ad], mLiga, ehCB);
  const pesoCasaCB = rLiga.adota ? 0.60 : PESO_CASA_APP_2026, baseW = rLiga.adota ? mLiga : mApp;

  // 3. Peso da Copa do Brasil na atualização (todos os jogos; e o efeito só nas ligas)
  console.log('');
  for (const w of [0, 0.5, 1.5, 2]) { const r = rodar(v, { pesoCasaCB, wCB: w }); saida.brier['w' + w] = bri(r); cmp(`peso da copa ${w} × 1`, r, baseW); console.log('     só ligas → ' + linhaR1('', regraR1(r, baseW, ehLiga))); }

  // Coeficientes: com 2022–2025 (o que previu 2026) e com 2022–2026 (o que vale para 2027)
  for (const [rot, anos] of [['2022-2025', ANOS_ESCOLHA], ['2022-2026', TODOS]]) {
    const f = fitDe(anos, V.K3), g = fitDe(anos, v), cb = contextoDe(g.b, 'CB'), par = (fit, o) => Object.fromEntries(Object.entries(o).map(([k, j]) => [k, { v: +fit.b[j].toFixed(3), ep: +fit.ep[j].toFixed(3) }]));
    saida.coeficientes[rot] = { adotada: ad, jogos: g.jogos, copa: { total: +cb.total.toFixed(3), pesoCasa: +cb.pesoCasa.toFixed(3) }, nivel: par(g, COL.nivel), memoria: v.memoria ? par(g, COL.memoria) : null, troca: v.troca ? par(g, COL.troca) : null,
      comEstado: { ridge: f.ridgeUf, nivel: par(f, COL.nivel), uf: par(f, COL.uf) } };
    const s = (fit, o) => Object.entries(o).filter(([, j]) => fit.ep[j] < 100).map(([k, j]) => `${k} ${fit.b[j].toFixed(2)}±${fit.ep[j].toFixed(2)}`).join('  '); // ep enorme = coeficiente fora da variante
    console.log(`\nCoeficientes ${rot} (${g.jogos} jogos), variante ${ad}: copa total ${cb.total.toFixed(2)}, pesoCasa ${cb.pesoCasa.toFixed(3)}`);
    console.log('  degrau da divisão (ρ, A = 0): ' + s(g, COL.nivel)); if (v.memoria) console.log('  memória (ρ por ponto por jogo): ' + s(g, COL.memoria)); if (v.troca) console.log('  troca de divisão: ' + s(g, COL.troca));
    const k2 = fitDe(anos, V.K2), h = g.b[COL.mando.CB], eh = g.ep[COL.mando.CB], pc = x => Math.exp(x) / (1 + Math.exp(x));
    saida.coeficientes[rot].copa.pesoCasaIC = [+pc(h - 1.96 * eh).toFixed(3), +pc(h + 1.96 * eh).toFixed(3)];
    saida.coeficientes[rot].K2 = { nivel: par(k2, COL.nivel), memoria: par(k2, COL.memoria), troca: par(k2, COL.troca) };
    console.log(`  mando da copa pelos gols: ${cb.pesoCasa.toFixed(3)} [${pc(h - 1.96 * eh).toFixed(3)}; ${pc(h + 1.96 * eh).toFixed(3)}]`);
    console.log('  [K2] degrau: ' + s(k2, COL.nivel) + ' | memória: ' + s(k2, COL.memoria) + ' | troca: ' + s(k2, COL.troca));
    console.log(`  [K3, ridge ${f.ridgeUf}] estado: ` + s(f, COL.uf));
  }
  saida.adotada = { partida: ad, pesoCasaCB };
  fs.writeFileSync(path.join(RAIZ, 'eval', 'out', 'copa_do_brasil.json'), JSON.stringify(saida, null, 1) + '\n');
}
