// SÉRIE A COM HISTÓRIA LONGA (2007–2026): dispersão antes da 1ª rodada e força de partida.
//
//   node eval/longa.mjs horizonte     (parte H, um minuto e meio)
//   node eval/longa.mjs guarda        (critério H4 para as formas que passaram; dez minutos)
//   node eval/longa.mjs partida       (parte P)
//
// Pedido do dono em 04/12/2026: "ainda estou achando a probabilidade de queda dos times mais
// altos, em especial Flamengo e Palmeiras, muito alta... quase 1 em 10 do Palmeiras cair?" e
// "o São Paulo teve um dos piores ataques e uma das melhores defesas em 2026, mas aparece com
// percentuais melhores em ataque e piores em defesa".
//
// O estudo do drift de 03/12 (eval/drift.mjs) leu todos os cortes do campeonato juntos, em
// cinco temporadas. Aqui a pergunta é só a do horizonte longo, onde cinco temporadas são
// poucas: o que o modelo diz ANTES da 1ª rodada, em vinte temporadas da Série A (2007–2026,
// com a tabela do ano anterior de 2006 a 2025; eval/dados/serie_a_longa.json).
//
// ---------------------------------------------------------------------------------------
// PARTE H — quanto a força de um clube pode se afastar da partida ao longo do campeonato
//
// No ar: antes de cada rodada futura, ataque e defesa de cada time ganham um ruído N(0; 0,12)
// (drift 15). Em 38 rodadas isso é um passeio de desvio 0,74 no fim.
// Formas comparadas:
//   drift 15 (no ar), 10, 5, 0
//   nível L           o mesmo ruído, mas sorteado uma vez só, antes da primeira rodada da
//                     projeção, e valendo até o fim: N(0; L) no ataque e na defesa. É a
//                     incerteza sobre a força do clube, em vez de um passeio. L = 0,10 · 0,15
//                     · 0,20 · 0,25
//   nível L + drift 5 as duas coisas
//
// RÉGUA H, escrita antes de rodar (é do Claude; o dono decide o que fazer com o resultado).
// O que já tinha sido visto em 03/12, "ao lado" no estudo do drift, só para os drifts
// constantes e só em 2022–2026: os pontos por posição e a chance de título do favorito.
// Cobertura, queda dos primeiros, 2007–2021 e as formas de nível não tinham sido vistos.
//   H1  cobertura: a faixa p10–p90 dos pontos de cada clube, antes da 1ª rodada, tem de conter
//       o que ele fez em 80% dos casos. Passa com 75% a 85% em 2007–2021 (300 clubes) e 72% a
//       88% em 2022–2026 (100 clubes).
//   H2  queda dos primeiros: em 2007–2026, o número de rebaixados (em campo) entre os quatro
//       primeiros do ano anterior tem de cair dentro do intervalo central de 90% do que as
//       chances anunciadas implicam.
//   H3  título do favorito: idem para o número de vezes em que o favorito do modelo foi campeão.
//   H4  guarda da temporada em curso (todas as séries, todos os cortes, 2022–2025 e 2026): os
//       critérios D2, D3 e D4 do estudo do drift, contra o drift 15, e a faixa de 70–80% com
//       folga de 2 pontos. Roda em eval/drift.mjs, só para as formas que passarem em H1–H3.
//   Entre as que passam: a de menor Brier dos eventos de zona antes da 1ª rodada; se a
//   diferença não excluir o zero, a de menos peças (sem drift por cima).
//
// SEGUNDA RODADA (04/12, depois de ver a primeira). Resultado da primeira: o drift 15 falha em
// H1, H2 e H3; drift 5 e as formas de nível passam nelas e nenhuma passa em H4, porque na
// temporada em curso anunciam 75% e acontece 66% a 71% (o drift 15 acerta essa faixa). Ou
// seja: perto, o passeio de 0,12 por rodada está certo; longe, ele abre demais. Uma forma que
// faz as duas coisas, definida agora e lida pela MESMA régua H1–H4:
//   drift 15 que volta φ   o ruído de cada rodada é o do drift 15, mas a cada rodada só sobra
//                          a fração φ do desvio acumulado; o clube oscila em torno da sua
//                          força em vez de passear sem fim. O desvio para de crescer em
//                          0,12/√(1−φ²): 0,20 (φ 0,80) · 0,23 (0,85) · 0,28 (0,90) · 0,38 (0,95)
//
// ---------------------------------------------------------------------------------------
// PARTE P — a força de partida da Série A
//
// No ar: uma força só por clube (ataque e defesa espelhados), tirada dos pontos por jogo do
// ano anterior (0,31 de ρ por ponto por jogo acima da média); quem sobe entra com −0,11.
// Candidatas, as duas que o registro tinha como "falta medir":
//   M2, M3   memória de dois e de três anos (os pontos por jogo de dois e de três anos atrás
//            também contam, cada um com o seu coeficiente)
//   E        estilo herdado: quem fez e sofreu menos gols que o esperado pelos seus pontos
//            começa com ataque mais fraco e defesa mais forte (um coeficiente a mais)
//   M2+E     as duas
//
// RÉGUA P: a R1 do dono (03/12), esticada para a história longa. A candidata passa, contra a
// base, se:
//   (a) a melhora agregada do Brier por jogo em 2007–2025 tem intervalo de 95% que exclui o
//       zero, cada ano previsto com coeficientes ajustados nos outros anos;
//   (b) melhora em pelo menos 13 dos 19 anos (a R1 pede 3 de 4);
//   (c) não piora em 2026, previsto com coeficientes de 2007–2025;
//   (d) o erro de calibração jogo a jogo não sobe mais de 0,5 ponto.
//   Empate → fica a mais simples. Ao lado, sem entrar na leitura: as dez primeiras rodadas,
//   que é onde a partida pesa.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ajustar } from './lib/poisson.mjs';
import { brier, ic, media, calibracao } from './lib/metricas.mjs';
import { replay, normalizadores } from '../engine/forca.mjs';
import { novaCampanha, faseDeLiga, ordenar, chaves } from '../engine/simulacao.mjs';
import { mulberry32 } from '../engine/rng.mjs';

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
export const ANOS = Array.from({ length: 20 }, (_, i) => 2007 + i), ESCOLHA_H = ANOS.filter(a => a <= 2021), CONFIRMA_H = ANOS.filter(a => a >= 2022);
const N_SIMS = 4000;

// ------------------------------------------------------------------ dados

export function carregar() {
  const bruto = JSON.parse(fs.readFileSync(path.join(RAIZ, 'eval/dados/serie_a_longa.json'), 'utf8')), T = {};
  for (const t of bruto.temporadas) {
    const jogos = t.jogos.map(([rodada, data, c, f, gc, gf]) => ({ ano: t.ano, rodada, data, casa: t.clubes[c], fora: t.clubes[f], gc, gf })).sort((a, b) => a.data.localeCompare(b.data) || a.rodada - b.rodada);
    const camp = Object.fromEntries(t.clubes.map(c => [c, { p: 0, j: 0, gp: 0, gc: 0 }]));
    for (const g of jogos) { const a = camp[g.casa], b = camp[g.fora]; a.j++; b.j++; a.gp += g.gc; a.gc += g.gf; b.gp += g.gf; b.gc += g.gc; if (g.gc > g.gf) a.p += 3; else if (g.gc < g.gf) b.p += 3; else { a.p++; b.p++; } }
    const n = t.clubes.length, mP = t.clubes.reduce((s, c) => s + camp[c].p / camp[c].j, 0) / n, mG = t.clubes.reduce((s, c) => s + camp[c].gp / camp[c].j, 0) / n;
    // posição em campo: pontos, vitórias não estão aqui; saldo e gols bastam para a ordem das zonas
    const ordem = [...t.clubes].sort((x, y) => camp[y].p - camp[x].p || (camp[y].gp - camp[y].gc) - (camp[x].gp - camp[x].gc) || camp[y].gp - camp[x].gp);
    for (const c of t.clubes) { const k = camp[c]; k.dev = k.p / k.j - mP; k.pos = ordem.indexOf(c) + 1;
      // estilo: quanto o clube fez E sofreu gols a mais que a média (positivo = jogo aberto)
      k.estilo = Math.log((k.gp / k.j) / mG) + Math.log((k.gc / k.j) / mG); }
    T[t.ano] = { ano: t.ano, clubes: t.clubes, jogos, camp, total: jogos.reduce((s, g) => s + g.gc + g.gf, 0) / jogos.length, pesoCasa: jogos.reduce((s, g) => s + g.gc, 0) / jogos.reduce((s, g) => s + g.gc + g.gf, 0) };
  }
  return T;
}

// ------------------------------------------------------------------ força de partida
//
// ρ de ataque e ρ de defesa de cada clube como soma de coeficientes × variáveis. Cada variável
// é [para o ataque, para a defesa]; na base as duas são iguais (força única).
export const VARIAVEIS = {
  mem1: (c, T, ano) => { const k = T[ano - 1].camp[c]; return k ? [k.dev, k.dev] : null; },
  subiu: (c, T, ano) => (T[ano - 1].camp[c] ? null : [1, 1]),
  mem2: (c, T, ano) => { const k = T[ano - 1].camp[c] && T[ano - 2].camp[c]; return k ? [k.dev, k.dev] : null; },
  fora2: (c, T, ano) => (T[ano - 1].camp[c] && !T[ano - 2].camp[c] ? [1, 1] : null),
  mem3: (c, T, ano) => { const k = T[ano - 1].camp[c] && T[ano - 3].camp[c]; return k ? [k.dev, k.dev] : null; },
  fora3: (c, T, ano) => (T[ano - 1].camp[c] && !T[ano - 3].camp[c] ? [1, 1] : null),
  estilo: (c, T, ano) => { const k = T[ano - 1].camp[c]; return k ? [k.estilo / 2, -k.estilo / 2] : null; },
  // 13/12/2026 (eval/elite.mjs): vezes no G4 nos quatro anos antes do último, de 0 a 1
  elite4: (c, T, ano) => { let n = 0; for (let y = ano - 5; y <= ano - 2; y++) if (T[y]?.camp[c]?.pos <= 4) n++; return n ? [n / 4, n / 4] : null; },
};
export const DESENHOS = { base: ['mem1', 'subiu'], G4: ['mem1', 'subiu', 'elite4'], M2: ['mem1', 'subiu', 'mem2', 'fora2'], M3: ['mem1', 'subiu', 'mem2', 'fora2', 'mem3', 'fora3'], E: ['mem1', 'subiu', 'estilo'], 'M2+E': ['mem1', 'subiu', 'mem2', 'fora2', 'estilo'] };

// Ajuste por Poisson nos jogos dos anos de treino, com a força parada o ano inteiro:
// gols do mandante = exp(mu + casa + ρa[mandante] − ρd[visitante]), e o espelho para o visitante.
export function ajustarDesenho(T, anos, vars) {
  const linhas = [], p = 2 + vars.length;
  for (const ano of anos) for (const g of T[ano].jogos) {
    const xa = [[0, 1], [1, 1]], xb = [[0, 1], [1, -1]];
    vars.forEach((v, k) => { const c = VARIAVEIS[v](g.casa, T, ano), f = VARIAVEIS[v](g.fora, T, ano); const a = (c ? c[0] : 0) - (f ? f[1] : 0), b = (f ? f[0] : 0) - (c ? c[1] : 0); if (a) xa.push([2 + k, a]); if (b) xb.push([2 + k, b]); });
    linhas.push({ y: g.gc, x: xa }, { y: g.gf, x: xb });
  }
  const b = ajustar(linhas, p).b;
  return Object.fromEntries(vars.map((v, k) => [v, b[2 + k]]));
}
export function forcaDe(T, ano, vars, coef) {
  const atk = {}, def = {};
  for (const c of T[ano].clubes) { let a = 0, d = 0; for (const v of vars) { const x = VARIAVEIS[v](c, T, ano); if (x) { a += coef[v] * x[0]; d += coef[v] * x[1]; } } atk[c] = Math.exp(a); def[c] = Math.exp(-d); }
  return { atk, def };
}
// Gols do ano: o total e a fatia do mandante do ano anterior (o que se sabe antes de começar).
const golsDe = (T, ano) => ({ total: T[ano - 1].total, pesoCasa: T[ano - 1].pesoCasa });

// ------------------------------------------------------------------ parte H

export const FORMAS = {
  'drift 15 (no ar)': () => 15, 'drift 10': () => 10, 'drift 5': () => 5, 'sem drift': () => 0,
  ...Object.fromEntries([0.10, 0.15, 0.20, 0.25].map(L => [`nível ${L.toFixed(2)}`, r0 => r => (r === r0 + 1 ? L / 0.008 : 0)])),
  ...Object.fromEntries([0.10, 0.15, 0.20].map(L => [`nível ${L.toFixed(2)} + drift 5`, r0 => r => (r === r0 + 1 ? Math.hypot(L / 0.008, 5) : 5)])),
  // Definidas depois de ver a primeira rodada do estudo (ver "SEGUNDA RODADA" no cabeçalho).
  ...Object.fromEntries([0.80, 0.85, 0.90, 0.95].map(f => [`drift 15 que volta ${f.toFixed(2)}`, () => ({ sigma: 15, volta: f })])),
};
const formaDe = v => (v !== null && typeof v === 'object' ? v : { sigma: v });

export function projetar(T, ano, forca, forma, seed) {
  const { sigma, volta = 1 } = formaDe(forma);
  const t = T[ano], n = t.clubes.length, idx = Object.fromEntries(t.clubes.map((c, i) => [c, i])), K = normalizadores(t.clubes, forca), g = golsDe(T, ano);
  const jogos = [...t.jogos].sort((a, b) => a.rodada - b.rodada).map(x => ({ c: idx[x.casa], f: idx[x.fora], r: x.rodada }));
  const at0 = Float64Array.from(t.clubes, c => forca.atk[c] / K.Ka), df0 = Float64Array.from(t.clubes, c => forca.def[c] / K.Kd), gols = { mc: g.total * g.pesoCasa, mf: g.total * (1 - g.pesoCasa) };
  const rnd = mulberry32(seed), rndD = mulberry32((seed ^ 0x5bd1e995) >>> 0), todos = Array.from({ length: n }, (_, i) => i);
  const posF = new Float64Array(n * n), pts = Array.from({ length: n }, () => new Int16Array(N_SIMS));
  for (let s = 0; s < N_SIMS; s++) {
    const C = faseDeLiga({ n, jogos, fixos: null, at: Float64Array.from(at0), df: Float64Array.from(df0), gols, sigma, volta, rodadaReal: 0, rnd, T: novaCampanha(n) });
    const ord = ordenar(C, todos, 'cbf', chaves(n, rndD));
    for (let p = 0; p < n; p++) posF[ord[p] * n + p] += 1 / N_SIMS;
    for (let i = 0; i < n; i++) pts[i][s] = C.P[i];
  }
  return t.clubes.map((c, i) => { const v = Array.from(pts[i]).sort((a, b) => a - b), q = x => v[Math.min(N_SIMS - 1, Math.floor(N_SIMS * x))], m = v.reduce((a, b) => a + b, 0) / N_SIMS;
    const soma = (de, ate) => { let s = 0; for (let p = de - 1; p < ate; p++) s += posF[i * n + p]; return s; };
    return { ano, clube: c, real: t.camp[c].p, posReal: t.camp[c].pos, posAnt: T[ano - 1].camp[c]?.pos ?? null, media: m, dp: Math.sqrt(v.reduce((a, b) => a + (b - m) ** 2, 0) / N_SIMS), p10: q(0.1), p25: q(0.25), p75: q(0.75), p90: q(0.9),
      titulo: soma(1, 1), g4: soma(1, 4), z4: soma(17, 20) }; });
}

// Intervalo central de 90% do número de sucessos, dadas as chances de cada tentativa.
export function intervalo90(ps, rnd) {
  const n = 20000, v = new Int16Array(n);
  for (let s = 0; s < n; s++) { let k = 0; for (const p of ps) if (rnd() < p) k++; v[s] = k; }
  v.sort();
  return [v[Math.floor(0.05 * n)], v[Math.ceil(0.95 * n) - 1]];
}

function parteH() {
  const T = carregar(), L = [], p = s => { L.push(s); console.log(s); }, pc = x => (100 * x).toFixed(1), res = {};
  const vars = DESENHOS.base, coefDe = ano => ajustarDesenho(T, ANOS.filter(a => a !== ano), vars), coefs = Object.fromEntries(ANOS.map(a => [a, coefDe(a)]));
  p(`Série A, antes da 1ª rodada, 2007–2026: ${ANOS.length} temporadas, ${ANOS.length * 20} clubes. ${N_SIMS} campeonatos por temporada e por forma.`);
  p(`Força de partida (a regra no ar, com o coeficiente ajustado sem o ano previsto): memória ${Math.min(...ANOS.map(a => coefs[a].mem1)).toFixed(3)} a ${Math.max(...ANOS.map(a => coefs[a].mem1)).toFixed(3)} (no ar: 0,309); quem sobe ${Math.min(...ANOS.map(a => coefs[a].subiu)).toFixed(3)} a ${Math.max(...ANOS.map(a => coefs[a].subiu)).toFixed(3)} (no ar: −0,112).\n`);
  for (const [nome, f] of Object.entries(FORMAS)) {
    const t0 = Date.now(), prevs = ANOS.flatMap(ano => projetar(T, ano, forcaDe(T, ano, vars, coefs[ano]), f(0), ano * 7919));
    res[nome] = prevs; console.error(`${nome}: ${((Date.now() - t0) / 1000).toFixed(0)} s`);
  }
  const rnd = mulberry32(20261204);
  const cob = (ps, a, b) => ps.filter(x => x.real >= x[a] && x.real <= x[b]).length / ps.length;
  p('forma                      cobertura p10–p90        p25–p75   desvio previsto   queda dos 4 primeiros do ano anterior    título do favorito            Brier de zona');
  p('                           2007–21  2022–26  todas   todas     (erro real)       anunciado · ocorrido · intervalo 90%     anunciado · ocorrido · int.   título+G4+Z4');
  const linhas = {};
  for (const [nome, prevs] of Object.entries(res)) {
    const esc = prevs.filter(x => x.ano <= 2021), conf = prevs.filter(x => x.ano >= 2022);
    const top4 = prevs.filter(x => x.posAnt !== null && x.posAnt <= 4), favs = ANOS.map(a => prevs.filter(x => x.ano === a).sort((x, y) => y.titulo - x.titulo)[0]);
    const i2 = intervalo90(top4.map(x => x.z4), rnd), i3 = intervalo90(favs.map(x => x.titulo), rnd);
    const o2 = top4.filter(x => x.posReal >= 17).length, o3 = favs.filter(x => x.posReal === 1).length;
    const bz = media(prevs.map(x => (x.titulo - (x.posReal === 1)) ** 2 + (x.g4 - (x.posReal <= 4)) ** 2 + (x.z4 - (x.posReal >= 17)) ** 2));
    const rmse = Math.sqrt(media(prevs.map(x => (x.real - x.media) ** 2))), dp = media(prevs.map(x => x.dp));
    const h1 = cob(esc, 'p10', 'p90') >= 0.75 && cob(esc, 'p10', 'p90') <= 0.85 && cob(conf, 'p10', 'p90') >= 0.72 && cob(conf, 'p10', 'p90') <= 0.88, h2 = o2 >= i2[0] && o2 <= i2[1], h3 = o3 >= i3[0] && o3 <= i3[1];
    linhas[nome] = { cobEscolha: cob(esc, 'p10', 'p90'), cobConfirma: cob(conf, 'p10', 'p90'), cob: cob(prevs, 'p10', 'p90'), cob50: cob(prevs, 'p25', 'p75'), dp, rmse, quedaAnunciada: top4.reduce((s, x) => s + x.z4, 0), quedaOcorrida: o2, quedaInt: i2, tituloAnunciado: favs.reduce((s, x) => s + x.titulo, 0), tituloOcorrido: o3, tituloInt: i3, brierZona: bz, h1, h2, h3 };
    p(`${nome.padEnd(26)} ${pc(cob(esc, 'p10', 'p90')).padStart(5)}%   ${pc(cob(conf, 'p10', 'p90')).padStart(5)}%  ${pc(cob(prevs, 'p10', 'p90')).padStart(5)}%   ${pc(cob(prevs, 'p25', 'p75')).padStart(5)}%    ${dp.toFixed(1).padStart(5)} (${rmse.toFixed(1)})      ${linhas[nome].quedaAnunciada.toFixed(1).padStart(5)} · ${o2} · ${i2[0]} a ${i2[1]}`.padEnd(125) + `${linhas[nome].tituloAnunciado.toFixed(1).padStart(5)} · ${o3} · ${i3[0]} a ${i3[1]}`.padEnd(30) + `${bz.toFixed(4)}   H1 ${h1 ? 'sim' : 'NÃO'} · H2 ${h2 ? 'sim' : 'NÃO'} · H3 ${h3 ? 'sim' : 'NÃO'}`);
  }
  const top4 = res['drift 15 (no ar)'].filter(x => x.posAnt !== null && x.posAnt <= 4);
  p(`\nOs ${top4.length} clubes que tinham ficado entre os quatro primeiros: caíram ${top4.filter(x => x.posReal >= 17).map(x => `${x.clube} ${x.ano} (${x.posAnt}º no ano anterior)`).join(', ') || 'nenhum'}. Campeões e vices do ano anterior (${top4.filter(x => x.posAnt <= 2).length}): caíram ${top4.filter(x => x.posAnt <= 2 && x.posReal >= 17).map(x => `${x.clube} ${x.ano}`).join(', ') || 'nenhum'}.`);
  p('Chance de queda anunciada, em média, a quem tinha sido campeão ou vice: ' + Object.entries(res).map(([nome, prevs]) => `${nome} ${pc(media(prevs.filter(x => x.posAnt !== null && x.posAnt <= 2).map(x => x.z4)))}%`).join(' · '));
  // calibração da queda e do título por faixa, nas formas que importam
  const faixa = (prevs, campo, y, cortes) => cortes.map(([a, b]) => { const f = prevs.filter(x => x[campo] >= a && x[campo] < b); return f.length ? `${(100 * a).toFixed(0)}–${(100 * b).toFixed(0)}%: ${pc(media(f.map(x => x[campo])))} → ${pc(media(f.map(y)))} (n=${f.length})` : null; }).filter(Boolean).join(' · ');
  p('\nQueda: anunciado → ocorrido, por faixa');
  for (const [nome, prevs] of Object.entries(res)) p(`  ${nome.padEnd(26)} ${faixa(prevs, 'z4', x => (x.posReal >= 17 ? 1 : 0), [[0, 0.05], [0.05, 0.10], [0.10, 0.20], [0.20, 0.30], [0.30, 0.50], [0.50, 1.01]])}`);
  p('\nTítulo: anunciado → ocorrido, por faixa');
  for (const [nome, prevs] of Object.entries(res)) p(`  ${nome.padEnd(26)} ${faixa(prevs, 'titulo', x => (x.posReal === 1 ? 1 : 0), [[0, 0.02], [0.02, 0.05], [0.05, 0.10], [0.10, 0.20], [0.20, 0.40], [0.40, 1.01]])}`);
  const passam = Object.entries(linhas).filter(([, l]) => l.h1 && l.h2 && l.h3).map(([nome]) => nome);
  p(`\nPassam em H1, H2 e H3: ${passam.join(', ') || 'nenhuma'}. (H4, a guarda da temporada em curso, roda em eval/drift.mjs.)`);
  // diferença de Brier de zona entre as que passam, contra a de menor Brier
  if (passam.length > 1) {
    const b = nome => res[nome].map(x => (x.titulo - (x.posReal === 1)) ** 2 + (x.g4 - (x.posReal <= 4)) ** 2 + (x.z4 - (x.posReal >= 17)) ** 2), melhor = [...passam].sort((x, y) => linhas[x].brierZona - linhas[y].brierZona)[0], bm = b(melhor);
    for (const nome of passam) if (nome !== melhor) { const d = ic(b(nome).map((v, i) => v - bm[i])); p(`  Brier de zona, ${nome} − ${melhor}: ${d.media.toFixed(4)} [${d.lo.toFixed(4)}; ${d.hi.toFixed(4)}]`); }
  }
  fs.writeFileSync(path.join(RAIZ, 'eval/out/longa_horizonte.txt'), L.join('\n') + '\n');
  fs.writeFileSync(path.join(RAIZ, 'eval/out/longa_horizonte.json'), JSON.stringify({ nSims: N_SIMS, anos: ANOS, coeficientes: coefs, formas: linhas, passam }, null, 1) + '\n');
}

// ------------------------------------------------------------------ parte P

// Um ano inteiro previsto jogo a jogo: parte da força do desenho e aprende com os placares.
export function preverAno(T, ano, vars, coef) {
  const forca = forcaDe(T, ano, vars, coef), K = normalizadores(T[ano].clubes, forca), g = golsDe(T, ano);
  return replay(T[ano].jogos, forca, () => ({ ...g, ...K, w: 1 })).map(r => ({ pH: r.pH, pD: r.pD, pA: r.pA, gc: r.gc, gf: r.gf, rodada: r.jogo.rodada }));
}

function parteP() {
  const T = carregar(), L = [], p = s => { L.push(s); console.log(s); }, f4 = x => (x >= 0 ? '+' : '−') + Math.abs(x).toFixed(4), ESC = ANOS.filter(a => a <= 2025), saida = {};
  const prever = nome => Object.fromEntries(ANOS.map(ano => [ano, preverAno(T, ano, DESENHOS[nome], ajustarDesenho(T, ESC.filter(a => a !== ano), DESENHOS[nome]))]));
  const base = prever('base'), tudo = ajustarDesenho(T, ESC, DESENHOS['M3'].concat('estilo'));
  p(`Série A, jogo a jogo, 2007–2025 (escolha, ${ESC.length * 380 - 1} jogos) e 2026 (confirmação). Brier por jogo da base: ${media(ESC.flatMap(a => base[a].map(r => brier(r, r.gc, r.gf)))).toFixed(4)}; nas dez primeiras rodadas: ${media(ESC.flatMap(a => base[a].filter(r => r.rodada <= 10).map(r => brier(r, r.gc, r.gf)))).toFixed(4)}.`);
  p(`Coeficientes com tudo dentro (2007–2025): ${Object.entries(tudo).map(([k, v]) => `${k} ${v.toFixed(3)}`).join(' · ')}\n`);
  for (const nome of Object.keys(DESENHOS).filter(n => n !== 'base')) {
    const cand = prever(nome), dif = (ano, filtro = () => true) => cand[ano].map((r, i) => (filtro(r) ? brier(r, r.gc, r.gf) - brier(base[ano][i], r.gc, r.gf) : null)).filter(v => v !== null);
    const agg = ic(ESC.flatMap(a => dif(a))), anos = ESC.filter(a => media(dif(a)) < 0).length, conf = ic(dif(2026)), cedo = ic(ESC.flatMap(a => dif(a, r => r.rodada <= 10)));
    const eceC = calibracao(ANOS.flatMap(a => cand[a])).ece, eceB = calibracao(ANOS.flatMap(a => base[a])).ece;
    const a = agg.hi < 0, b = anos >= 13, c = conf.media <= 0, d = eceC - eceB <= 0.005, coef = ajustarDesenho(T, ESC, DESENHOS[nome]);
    saida[nome] = { agregado: agg, anosQueMelhoram: anos, confirma: conf, dezPrimeiras: cedo, eceCand: eceC, eceBase: eceB, a, b, c, d, passa: a && b && c && d, coeficientes: coef };
    p(`${nome.padEnd(5)} 2007–25 ${f4(agg.media)} [${f4(agg.lo)}; ${f4(agg.hi)}] · anos ${anos}/19 · 2026 ${f4(conf.media)} [${f4(conf.lo)}; ${f4(conf.hi)}] · calibração ${(100 * eceB).toFixed(2)} → ${(100 * eceC).toFixed(2)} pp · (a) ${a ? 'sim' : 'NÃO'} (b) ${b ? 'sim' : 'NÃO'} (c) ${c ? 'sim' : 'NÃO'} (d) ${d ? 'sim' : 'NÃO'} → ${a && b && c && d ? 'PASSA' : 'não passa'}`);
    p(`      dez primeiras rodadas: ${f4(cedo.media)} [${f4(cedo.lo)}; ${f4(cedo.hi)}] · coeficientes (2007–2025): ${Object.entries(coef).map(([k, v]) => `${k} ${v.toFixed(3)}`).join(' · ')}`);
  }
  fs.writeFileSync(path.join(RAIZ, 'eval/out/longa_partida.txt'), L.join('\n') + '\n');
  fs.writeFileSync(path.join(RAIZ, 'eval/out/longa_partida.json'), JSON.stringify(saida, null, 1) + '\n');
}

// ------------------------------------------------------------------ H4: a guarda da temporada em curso

// As formas que passaram em H1–H3, lidas pela porteira de 03/12: todas as séries, todos os
// cortes de 2022 a 2026, com o replay completo. Contra o drift 15.
async function guarda() {
  const { rodarAno, faixas, ece, brier: brierZ, TODOS } = await import('./porteira.mjs');
  const passam = JSON.parse(fs.readFileSync(path.join(RAIZ, 'eval/out/longa_horizonte.json'), 'utf8')).passam, L = [], p = s => { L.push(s); console.log(s); }, pp = x => (100 * x).toFixed(2);
  const variantes = Object.fromEntries(passam.map(nome => [nome, (R, r0) => FORMAS[nome](r0)])), todas = [], t0 = Date.now();
  for (const ano of TODOS) { todas.push(...rodarAno(ano, variantes).out); console.error(`${ano} (${((Date.now() - t0) / 1000).toFixed(0)} s)`); }
  const esc = todas.filter(x => x.ano < 2026), conf = todas.filter(x => x.ano === 2026), campos = ['novo', ...passam];
  const erro = (prevs, c, a, b) => { const f = faixas(prevs, c, [[a, b]])[0]; return { n: f.n, anunciado: f.anunciado, ocorrido: f.ocorrido, erro: Math.abs(f.anunciado - f.ocorrido) }; };
  const medir = prevs => Object.fromEntries(campos.map(c => [c, { f7080: erro(prevs, c, 0.7, 0.8), quaseCerto: erro(prevs, c, 0.95, 1.0001), improvavel: erro(prevs, c, 0.005, 0.05), ece: ece(prevs, c), quartos: [0, 1, 2, 3].map(q => ece(prevs.filter(x => x.quarto === q), c)), brier: brierZ(prevs, c) }]));
  const E = medir(esc), C = medir(conf), saida = {};
  for (const [rotulo, M, n] of [['2022–2025', E, esc.length], ['2026', C, conf.length]]) {
    p(`${rotulo} (${n} previsões de zona)   70–80%: anunc → ocorr (erro)     ≥95%: anunc → ocorr (erro)     0,5–5%: anunc → ocorr   calibração   por quarto do campeonato      Brier`);
    for (const c of campos) { const m = M[c]; p(`  ${(c === 'novo' ? 'drift 15 (no ar)' : c).padEnd(22)} ${pp(m.f7080.anunciado)} → ${pp(m.f7080.ocorrido)} (${pp(m.f7080.erro)}; n=${m.f7080.n})    ${pp(m.quaseCerto.anunciado)} → ${pp(m.quaseCerto.ocorrido)} (${pp(m.quaseCerto.erro)}; n=${m.quaseCerto.n})    ${pp(m.improvavel.anunciado)} → ${pp(m.improvavel.ocorrido)}      ${pp(m.ece)} pp     ${m.quartos.map(pp).join(' · ')}     ${m.brier.toFixed(4)}`); }
    p('');
  }
  p('Leitura H4 (contra o drift 15):');
  const ficam = [];
  for (const c of passam) {
    const faixa = E[c].f7080.erro - E.novo.f7080.erro <= 0.02, d2 = E[c].quaseCerto.erro - E.novo.quaseCerto.erro <= 0.005;
    const d3 = E[c].ece - E.novo.ece <= 0.005 && E[c].quartos.every((q, i) => q - E.novo.quartos[i] <= 0.01);
    const d4 = C[c].quaseCerto.erro - C.novo.quaseCerto.erro <= 0.005 && C[c].ece - C.novo.ece <= 0.005 && C[c].quartos.every((q, i) => q - C.novo.quartos[i] <= 0.01) && C[c].f7080.erro - C.novo.f7080.erro <= 0.005;
    const ok = faixa && d2 && d3 && d4; if (ok) ficam.push(c);
    saida[c] = { faixa7080: faixa, d2, d3, d4, passa: ok, escolha: E[c], confirma: C[c] };
    p(`  ${c.padEnd(22)} 70–80% ${faixa ? 'sim' : 'NÃO'} · D2 ${d2 ? 'sim' : 'NÃO'} · D3 ${d3 ? 'sim' : 'NÃO'} · D4 ${d4 ? 'sim' : 'NÃO'} → ${ok ? 'PASSA' : 'não passa'}`);
  }
  p(`  Passam em H1 a H4: ${ficam.join(', ') || 'nenhuma'}.`);
  p(`\nAo lado. Por série, erro de calibração em 2022–2026 (pp): ${['A', 'B', 'C', 'D'].map(s => `${s}: ` + campos.map(c => `${c === 'novo' ? 'drift 15' : c} ${pp(ece(todas.filter(x => x.serie === s), c))}`).join(', ')).join(' | ')}`);
  saida.novo = { escolha: E.novo, confirma: C.novo }; saida.passam = ficam;
  fs.writeFileSync(path.join(RAIZ, 'eval/out/longa_guarda.txt'), L.join('\n') + '\n');
  fs.writeFileSync(path.join(RAIZ, 'eval/out/longa_guarda.json'), JSON.stringify(saida, null, 1) + '\n');
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  if (process.argv[2] === 'horizonte') parteH(); else if (process.argv[2] === 'partida') parteP(); else if (process.argv[2] === 'guarda') await guarda(); else { console.error('uso: node eval/longa.mjs horizonte | partida | guarda'); process.exit(1); }
}
