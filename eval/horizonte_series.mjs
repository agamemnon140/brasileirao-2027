// O HORIZONTE LONGO NAS QUATRO SÉRIES: antes da 1ª rodada, 2022–2026.
//
//   node eval/horizonte_series.mjs        (cerca de um minuto)
//
// Pergunta do dono em 04/12/2026, depois do estudo longo da Série A (eval/longa.mjs): o drift
// "preso" funciona melhor também nas Séries B, C e D? E o drift zero?
//
// O que há para medir: cinco temporadas (2022 a 2026) com as quatro séries no mesmo replay, o
// da porteira (eval/porteira.mjs): força de partida do fechamento com os coeficientes
// ajustados sem o ano previsto, Paulistão e Copa do Brasil alimentando a força antes de a liga
// começar. Só o corte de antes da 1ª rodada de cada liga. Na Série C é a primeira fase (19
// rodadas); na D, a fase de grupos (14 rodadas até 2025, 10 em 2026).
//
// FORMAS: drift 15 solto (no ar), drift 15 preso com volta de 0,95 e de 0,90, drift 10, drift 5
// e sem drift.
//
// RÉGUA S, escrita antes de rodar (é do Claude; o dono decide o que fazer com o resultado).
// O que já tinha sido visto: na Série A longa, o solto falha de longe e o sem drift fecha
// demais; nas Séries B e C, só os pontos do campeão e do 16º/17º (porteira de 03/12), que
// saem abertos demais com o solto. Cobertura, favoritos e Brier por série antes da 1ª rodada,
// e a Série D inteira, não tinham sido vistos.
//   S1  cobertura. A faixa p10–p90 dos pontos de cada clube tem de conter o que ele fez tantas
//       vezes quanto o próprio modelo diz que contém (com pontos inteiros e fases curtas a
//       faixa "de 80%" contém mais: o nominal é contado nas simulações). Passa se a cobertura
//       real fica a até 8 pontos do nominal nas Séries A, B e C (100 clubes cada) e a até 6 na
//       D (352 clubes).
//   S2  favoritos. Em cada liga, os quatro clubes de mais pontos esperados pelo modelo no ar
//       (na Série D, o primeiro de cada grupo): o número deles que acabou na zona ruim (queda
//       nas Séries A, B e C; não passar do grupo na D) tem de cair no intervalo central de 90%
//       do que as chances anunciadas implicam.
//   S3  Brier dos eventos de zona antes da 1ª rodada, contra o solto, com intervalo por
//       reamostragem de clube-temporada: "melhor" se o intervalo exclui o zero para baixo,
//       "pior" se exclui para cima, "igual" se contém o zero.
//   Leitura por série: uma forma SERVE se passa em S1 e S2 e não é pior em S3. Não há
//   escolha automática: são 100 clubes por série, um quarto do que a Série A longa tem.
// Ao lado, sem entrar na leitura: o desvio previsto dos pontos contra o erro real, a faixa
// p25–p75, a chance do favorito na melhor zona da liga e os pontos de quem ficou em cada
// posição (é o que alimenta o aviso de "Quantos pontos bastam" na tela).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { rodarAno, zonasDe, TODOS, N_SIMS } from './porteira.mjs';
import { mulberry32 } from '../engine/rng.mjs';

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const FORMAS = {
  'preso 0,95': () => ({ sigma: 15, volta: 0.95 }), 'preso 0,90': () => ({ sigma: 15, volta: 0.90 }),
  'drift 10': () => 10, 'drift 5': () => 5, 'sem drift': () => 0
};
const NOMES = ['novo', ...Object.keys(FORMAS)], rotulo = c => (c === 'novo' ? 'solto 15 (no ar)' : c);
const SERIES = ['A', 'B', 'C', 'D'], FOLGA = { A: 0.08, B: 0.08, C: 0.08, D: 0.06 };

// intervalo central de 90% do número de ocorrências, dadas as chances anunciadas
function intervalo90(ps, rnd, nB = 20000) {
  const c = new Int32Array(ps.length + 1);
  for (let b = 0; b < nB; b++) { let k = 0; for (const p of ps) if (rnd() < p) k++; c[k]++; }
  let acc = 0, lo = 0, hi = ps.length;
  for (let k = 0; k <= ps.length; k++) { acc += c[k]; if (acc >= 0.05 * nB) { lo = k; break; } }
  acc = 0; for (let k = 0; k <= ps.length; k++) { acc += c[k]; if (acc >= 0.95 * nB) { hi = k; break; } }
  return [lo, hi];
}
// diferença de Brier (forma − solto) com intervalo por reamostragem de clube-temporada
function difBrier(prevs, campo, nB = 2000) {
  const porClube = {}; for (const x of prevs) { const c = (porClube[x.clube] ||= { s: 0, n: 0 }); c.s += (x[campo] - x.y) ** 2 - (x.novo - x.y) ** 2; c.n++; }
  const cs = Object.values(porClube), rnd = mulberry32(20261204), ms = [];
  for (let b = 0; b < nB; b++) { let s = 0, n = 0; for (let i = 0; i < cs.length; i++) { const c = cs[(rnd() * cs.length) | 0]; s += c.s; n += c.n; } ms.push(s / n); }
  ms.sort((a, b) => a - b);
  return { media: cs.reduce((s, c) => s + c.s, 0) / cs.reduce((s, c) => s + c.n, 0), lo: ms[Math.floor(0.025 * nB)], hi: ms[Math.ceil(0.975 * nB) - 1] };
}

const t0 = Date.now(), clubes = [], zonas = [], pontos = [];
for (const ano of TODOS) { const r = rodarAno(ano, FORMAS, { soAntes: true }); clubes.push(...r.clubes); zonas.push(...r.out); pontos.push(...r.pontos); console.error(`${ano}: ${r.clubes.length} clubes (${((Date.now() - t0) / 1000).toFixed(0)} s)`); }

const L = [], p = s => { L.push(s); console.log(s); }, pc = x => (100 * x).toFixed(1), f4 = x => (x >= 0 ? '+' : '−') + Math.abs(x).toFixed(4);
const saida = { nSims: N_SIMS, anos: TODOS, series: {} }, rnd = mulberry32(4122026);
p(`Antes da 1ª rodada de cada liga, 2022–2026. ${N_SIMS} campeonatos por liga e por forma. Clubes: ${SERIES.map(s => `${s} ${clubes.filter(c => c.serie === s).length}`).join(', ')}.\n`);
for (const serie of SERIES) {
  const cs = clubes.filter(c => c.serie === serie), zs = zonas.filter(z => z.serie === serie), ligas = [...new Set(cs.map(c => `${c.ano}|${c.liga}`))];
  // favoritos: pelo modelo no ar, os mesmos clubes para todas as formas
  const favoritos = ligas.flatMap(k => cs.filter(c => `${c.ano}|${c.liga}` === k).sort((a, b) => b.novo.media - a.novo.media).slice(0, serie === 'D' ? 1 : 4));
  const primeiros = ligas.map(k => cs.filter(c => `${c.ano}|${c.liga}` === k).sort((a, b) => b.novo.media - a.novo.media)[0]);
  // a zona ruim e a melhor zona de cada ano (na Série D a ruim é não passar do grupo)
  const zonaDe = (c, qual) => { const z = zonasDe(serie, c.ano, c.n); return serie === 'D' ? z[0][0] : qual === 'ruim' ? z[z.length - 1][0] : z[0][0]; };
  const chance = (c, qual, campo) => { const z = zs.find(x => x.clube === c.clube && x.zona === zonaDe(c, qual)); return { p: serie === 'D' && qual === 'ruim' ? 1 - z[campo] : z[campo], y: serie === 'D' && qual === 'ruim' ? 1 - z.y : z.y }; };
  p(`Série ${serie}: ${cs.length} clubes em ${ligas.length} ${serie === 'D' ? 'grupos' : 'campeonatos'}; ${zs.length} eventos de zona; favoritos: ${favoritos.length}`);
  p('  forma               faixa p10–p90: real · nominal     p25–p75: real · nominal   desvio previsto (erro real)   favoritos na zona ruim: anunciado · ocorrido · int. 90%   favorito na melhor zona: anunc. · ocorr.   Brier de zona (dif. contra o solto)          leitura');
  saida.series[serie] = { clubes: cs.length, ligas: ligas.length, formas: {} };
  for (const c of NOMES) {
    const dentro = (a, b) => cs.filter(x => x.real >= x[c][a] && x.real <= x[c][b]).length / cs.length, media = k => cs.reduce((s, x) => s + x[c][k], 0) / cs.length;
    const cob80 = dentro('p10', 'p90'), nom80 = media('nominal80'), cob50 = dentro('p25', 'p75'), nom50 = media('nominal50');
    const dp = Math.sqrt(cs.reduce((s, x) => s + x[c].dp ** 2, 0) / cs.length), rmse = Math.sqrt(cs.reduce((s, x) => s + (x.real - x[c].media) ** 2, 0) / cs.length);
    const ruim = favoritos.map(x => chance(x, 'ruim', c)), an = ruim.reduce((s, x) => s + x.p, 0), oc = ruim.reduce((s, x) => s + x.y, 0), int = intervalo90(ruim.map(x => x.p), rnd);
    const boa = primeiros.map(x => chance(x, 'boa', c)), anB = boa.reduce((s, x) => s + x.p, 0), ocB = boa.reduce((s, x) => s + x.y, 0);
    const brier = zs.reduce((s, x) => s + (x[c] - x.y) ** 2, 0) / zs.length, d = c === 'novo' ? null : difBrier(zs, c);
    const s1 = Math.abs(cob80 - nom80) <= FOLGA[serie], s2 = oc >= int[0] && oc <= int[1], s3 = !d ? 'referência' : d.hi < 0 ? 'melhor' : d.lo > 0 ? 'pior' : 'igual', serve = s1 && s2 && s3 !== 'pior';
    saida.series[serie].formas[rotulo(c)] = { cobertura80: cob80, nominal80: nom80, cobertura50: cob50, nominal50: nom50, desvioPrevisto: dp, erroReal: rmse, favoritos: { n: favoritos.length, anunciado: an, ocorrido: oc, intervalo: int }, favoritoNaMelhorZona: { n: primeiros.length, anunciado: anB, ocorrido: ocB }, brier, difBrier: d, s1, s2, s3, serve };
    p(`  ${rotulo(c).padEnd(18)}  ${pc(cob80).padStart(5)}% · ${pc(nom80).padStart(5)}%              ${pc(cob50).padStart(5)}% · ${pc(nom50).padStart(5)}%          ${dp.toFixed(1).padStart(5)} (${rmse.toFixed(1)})                  ${an.toFixed(1).padStart(5)} · ${oc} · ${int[0]} a ${int[1]}`.padEnd(150) + `${anB.toFixed(1).padStart(5)} · ${ocB}`.padEnd(34) + `${brier.toFixed(4)}${d ? ` (${f4(d.media)} [${f4(d.lo)}; ${f4(d.hi)}])` : ''}`.padEnd(46) + `S1 ${s1 ? 'sim' : 'NÃO'} · S2 ${s2 ? 'sim' : 'NÃO'} · S3 ${s3} → ${serve ? 'serve' : 'não serve'}`);
  }
  p('');
}
// Ao lado: os pontos de quem ficou em cada posição, previstos (temporada do meio) menos reais
p('Pontos por posição antes da 1ª rodada: previsto (temporada do meio) menos real, média de 2022–2026; entre parênteses, em quantos dos 5 anos o real caiu na faixa p10–p90');
saida.pontos = {};
for (const serie of ['A', 'B', 'C']) for (const pos of [...new Set(pontos.filter(x => x.serie === serie).map(x => x.pos))]) {
  const l = pontos.filter(x => x.serie === serie && x.pos === pos), real = l.reduce((s, x) => s + x.real, 0) / l.length;
  const porForma = Object.fromEntries(NOMES.map(c => [rotulo(c), { desvio: +(l.reduce((s, x) => s + x[c][1] - x.real, 0) / l.length).toFixed(2), dentro: l.filter(x => x.real >= x[c][0] && x.real <= x[c][2]).length }]));
  saida.pontos[`${serie}${pos}`] = { real: +real.toFixed(1), anos: l.length, formas: porForma };
  p(`  Série ${serie}, ${String(pos).padStart(2)}º (real ${real.toFixed(1)}): ` + NOMES.map(c => `${rotulo(c)} ${porForma[rotulo(c)].desvio >= 0 ? '+' : '−'}${Math.abs(porForma[rotulo(c)].desvio).toFixed(1)} (${porForma[rotulo(c)].dentro}/${l.length})`).join(' · '));
}
p('');
p('Servem (S1 e S2 passam, S3 não é pior), por série: ' + SERIES.map(s => `${s}: ${Object.entries(saida.series[s].formas).filter(([, f]) => f.serve).map(([n]) => n).join(', ') || 'nenhuma'}`).join(' | '));
fs.writeFileSync(path.join(RAIZ, 'eval/out/horizonte_series.txt'), L.join('\n') + '\n');
fs.writeFileSync(path.join(RAIZ, 'eval/out/horizonte_series.json'), JSON.stringify(saida, null, 1) + '\n');
