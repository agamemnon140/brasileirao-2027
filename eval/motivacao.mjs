// ESTUDO: o clube que não tem mais pelo que jogar rende menos? (pedido do dono, 05/12/2026:
// "quero poder ver se o time está ... desmotivado na série porque não tem mais pelo que jogar")
//
//   node eval/motivacao.mjs
//
// Série A de 2007 a 2026 (eval/dados/serie_a_longa.json, 20 temporadas). Antes de cada jogo, a
// tabela real com todos os jogos de datas anteriores. O clube está SEM OBJETIVO quando, pela
// conta matemática:
//   salvo      no máximo 15 outros clubes ainda podem chegar aos pontos dele (pontos atuais +
//              3 × jogos que faltam ≥ os dele); ou seja, termina no pior em 16º
//   fora do G6 pelo menos 6 clubes já têm mais pontos do que ele pode fazer
// SEGUNDA DEFINIÇÃO, escrita depois de ver que a conta matemática só marca 1,1% dos jogos
// (quase todos na última rodada), antes de medir com ela:
//   sem objetivo na prática   chance de queda < 2% e chance de G6 < 2%, pelo resto do
//              campeonato sorteado 400 vezes com a força do replay naquele dia (sem drift).
//              Só a partir da 19ª rodada.
// A régua é a mesma para as duas definições.
// O G6 é premissa para os vinte anos (a zona da Libertadores variou de 4 a 8 vagas); a
// Sul-Americana não conta como objetivo. A conta ignora desempate, o que deixa a marca um
// pouco conservadora (o clube marcado está mesmo sem objetivo).
//
// Resíduo = pontos feitos − pontos esperados pelo replay da base longa (força de partida
// "base": memória de um ano e promovido, ajustada nos anos de 2007 a 2021; todo jogo atualiza a
// força). Duas comparações:
//   A  dentro do mesmo clube no mesmo ano: jogos sem objetivo contra os com objetivo
//      (ponderado pelos jogos marcados; intervalo por bootstrap de clubes-ano)
//   B  só nas últimas dez rodadas (29ª a 38ª): jogos sem objetivo contra os com objetivo, entre
//      clubes diferentes (controla o "fim de campeonato", que A não controla)
// Ao lado: o adversário sem objetivo (o outro lado da mesma história).
//
// RÉGUA, escrita antes de medir:
//   existe     em A e em B o intervalo de 95% exclui zero, com o mesmo sinal, e o sinal se
//              repete em 2007–2016 e em 2017–2026 (as duas metades)
//   relevante  |efeito| ≥ 0,10 ponto por jogo
//   Só "existe" e "relevante" juntos justificam pôr a motivação no motor; a tela pode mostrar
//   a chance de o clube ficar sem objetivo em qualquer caso, dizendo o que foi medido.
import fs from 'node:fs';
import path from 'node:path';
import { carregar, ajustarDesenho, forcaDe, DESENHOS } from './longa.mjs';
import { replay, normalizadores } from './lib/replay.mjs';
import { mulberry32 } from '../engine/rng.mjs';
import { calcL } from '../engine/core.mjs';
import { RAIZ } from './lib/dados.mjs';

const T = carregar(), ANOS = Array.from({ length: 20 }, (_, i) => 2007 + i), TREINO = ANOS.filter(a => a <= 2021);
const vars = DESENHOS.base, coef = ajustarDesenho(T, TREINO, vars);

function linhasDoAno(ano) {
  const S = T[ano], forca = forcaDe(T, ano, vars, coef), K = normalizadores(S.clubes, forca);
  const g0 = { total: T[ano - 1].total, pesoCasa: T[ano - 1].pesoCasa };
  const ctx = () => ({ ...g0, ...K, w: 1 }), mc = g0.total * g0.pesoCasa, mf = g0.total * (1 - g0.pesoCasa);
  const nJ = 2 * (S.clubes.length - 1), pts = Object.fromEntries(S.clubes.map(c => [c, 0])), jog = Object.fromEntries(S.clubes.map(c => [c, 0]));
  const linhas = [], idx = Object.fromEntries(S.clubes.map((c, i) => [c, i])), n = S.clubes.length, rs = mulberry32(ano * 7919);
  const pois = l => { let k = 0, q = Math.exp(-l), acc = q; const u = rs(); while (u > acc && k < 15) { k++; q *= l / k; acc += q; } return k; };
  // chance de queda e de G6 pelo resto do campeonato, com a força de agora e sem drift
  const chances = resto => {
    const at = S.clubes.map(c => forca.atk[c] / K.Ka), df = S.clubes.map(c => forca.def[c] / K.Kd);
    const lam = resto.map(g => { const i = idx[g.casa], j = idx[g.fora], l = calcL(at[i], df[i], at[j], df[j], 0, 0, mc, mf, 0, false, null); return [i, j, l.lC, l.lF]; });
    const qd = new Int32Array(n), g6 = new Int32Array(n), base = S.clubes.map(c => pts[c]), P = new Float64Array(n);
    for (let s = 0; s < 400; s++) {
      for (let i = 0; i < n; i++) P[i] = base[i] + rs() * 1e-3;
      for (const [i, j, lc, lf] of lam) { const a = pois(lc), b = pois(lf); if (a > b) P[i] += 3; else if (a < b) P[j] += 3; else { P[i]++; P[j]++; } }
      const ord = [...P.keys()].sort((x, y) => P[y] - P[x]);
      for (let p = 0; p < n; p++) { if (p < 6) g6[ord[p]]++; if (p >= n - 4) qd[ord[p]]++; }
    }
    return Object.fromEntries(S.clubes.map((c, i) => [c, { queda: qd[i] / 400, g6: g6[i] / 400 }]));
  };
  // as marcas usam a tabela de antes da data do jogo: agrupa por data
  let k = 0;
  while (k < S.jogos.length) {
    const d = S.jogos[k].data, bruto = [];
    while (k < S.jogos.length && S.jogos[k].data === d) bruto.push(S.jogos[k++]);
    const jogadas = Object.values(jog).reduce((a, b) => a + b, 0) / n;
    const ch = jogadas >= 18 ? chances(S.jogos.slice(k - bruto.length)) : null;
    const lote = replay(bruto, forca, ctx);
    const max = c => pts[c] + 3 * (nJ - jog[c]);
    const semObjetivo = c => {
      const alcancam = S.clubes.filter(o => o !== c && max(o) >= pts[c]).length;
      const acima = S.clubes.filter(o => o !== c && pts[o] > max(c)).length;
      return alcancam <= 15 && acima >= 6;
    };
    const marca = Object.fromEntries(S.clubes.map(c => [c, semObjetivo(c)]));
    for (const r of lote) {
      const g = r.jogo, pc = g.gc > g.gf ? 3 : g.gc === g.gf ? 1 : 0, pf = g.gf > g.gc ? 3 : g.gc === g.gf ? 1 : 0;
      const pr = c => !!ch && ch[c].queda < 0.02 && ch[c].g6 < 0.02;
      linhas.push({ ano, clube: g.casa, rodada: g.rodada, res: pc - (3 * r.pH + r.pD), sem: marca[g.casa], advSem: marca[g.fora], pratica: pr(g.casa), advPratica: pr(g.fora) });
      linhas.push({ ano, clube: g.fora, rodada: g.rodada, res: pf - (3 * r.pA + r.pD), sem: marca[g.fora], advSem: marca[g.casa], pratica: pr(g.fora), advPratica: pr(g.casa) });
    }
    for (const r of lote) { const g = r.jogo; jog[g.casa]++; jog[g.fora]++; if (g.gc > g.gf) pts[g.casa] += 3; else if (g.gc < g.gf) pts[g.fora] += 3; else { pts[g.casa]++; pts[g.fora]++; } }
  }
  return linhas;
}

const media = v => v.reduce((a, b) => a + b, 0) / v.length;
const rnd = mulberry32(20261205);
const boot = (itens, est) => { const bs = []; for (let b = 0; b < 4000; b++) { const v = []; for (let i = 0; i < itens.length; i++) v.push(itens[(rnd() * itens.length) | 0]); bs.push(est(v)); } bs.sort((a, b) => a - b); return [bs[100], bs[3899]]; };

// A: dentro do clube-ano
function dentro(linhas, chave, filtro = () => true) {
  const por = {};
  for (const l of linhas.filter(filtro)) { const x = (por[`${l.ano}|${l.clube}`] ||= { ano: l.ano, m: [], n: [] }); (l[chave] ? x.m : x.n).push(l.res); }
  const cs = Object.values(por).filter(x => x.m.length && x.n.length).map(x => ({ ano: x.ano, w: x.m.length, d: media(x.m) - media(x.n) }));
  const est = v => v.reduce((s, x) => s + x.w * x.d, 0) / v.reduce((s, x) => s + x.w, 0);
  const [lo, hi] = boot(cs, est), m1 = est(cs.filter(x => x.ano <= 2016)), m2 = est(cs.filter(x => x.ano >= 2017));
  return { media: est(cs), lo, hi, m1, m2, clubesAno: cs.length, marcados: cs.reduce((s, x) => s + x.w, 0) };
}
// B: só as últimas dez rodadas, entre clubes; bootstrap por clube-ano
function fim(linhas, chave) {
  const L = linhas.filter(l => l.rodada >= 29), por = {};
  for (const l of L) (por[`${l.ano}|${l.clube}`] ||= []).push(l);
  const grupos = Object.values(por);
  const est = gs => { const a = gs.flat(); const m = a.filter(l => l[chave]), n = a.filter(l => !l[chave]); return media(m.map(l => l.res)) - media(n.map(l => l.res)); };
  const [lo, hi] = boot(grupos, est), m1 = est(grupos.filter(g => g[0].ano <= 2016)), m2 = est(grupos.filter(g => g[0].ano >= 2017));
  return { media: est(grupos), lo, hi, m1, m2, marcados: L.filter(l => l[chave]).length, total: L.length };
}

const linhas = ANOS.flatMap(linhasDoAno);
const f3 = v => (v >= 0 ? '+' : '') + v.toFixed(3);
const fora0 = e => e.lo > 0 || e.hi < 0;
const json = { jogosClube: linhas.length, marcados: linhas.filter(l => l.sem).length, porRodada: {}, efeitos: {} };
const txt = [`O clube sem objetivo rende menos? Série A 2007–2026, ${linhas.length} jogos-clube; ${json.marcados} sem objetivo (${(100 * json.marcados / linhas.length).toFixed(1)}%)`];
for (let r = 20; r <= 38; r += 2) { const L = linhas.filter(l => l.rodada === r); json.porRodada[r] = +(100 * L.filter(l => l.sem).length / L.length).toFixed(1); }
txt.push('Clubes sem objetivo por rodada (%): ' + Object.entries(json.porRodada).map(([r, p]) => `${r}ª ${p}`).join(' · '), '');
json.marcadosPratica = linhas.filter(l => l.pratica).length; json.porRodadaPratica = {};
for (let r = 20; r <= 38; r += 2) { const L = linhas.filter(l => l.rodada === r); json.porRodadaPratica[r] = +(100 * L.filter(l => l.pratica).length / L.length).toFixed(1); }
txt.push(`Sem objetivo na prática: ${json.marcadosPratica} jogos-clube (${(100 * json.marcadosPratica / linhas.length).toFixed(1)}%); por rodada (%): ` + Object.entries(json.porRodadaPratica).map(([r, p]) => `${r}ª ${p}`).join(' · '), '');
for (const [chave, rotulo] of [['sem', 'o próprio clube sem objetivo (conta matemática)'], ['advSem', 'o adversário sem objetivo (conta matemática)'], ['pratica', 'o próprio clube sem objetivo na prática'], ['advPratica', 'o adversário sem objetivo na prática']]) {
  const A = dentro(linhas, chave), B = fim(linhas, chave);
  const existe = fora0(A) && fora0(B) && Math.sign(A.media) === Math.sign(B.media) && [A.m1, A.m2, B.m1, B.m2].every(v => Math.sign(v) === Math.sign(A.media));
  const relevante = Math.abs(A.media) >= 0.10 && Math.abs(B.media) >= 0.10;
  json.efeitos[chave] = { A, B, existe, relevante };
  txt.push(`${rotulo}:`,
    `  A, dentro do clube-ano: ${f3(A.media)} pts/jogo [${f3(A.lo)}; ${f3(A.hi)}] · ${A.marcados} jogos marcados em ${A.clubesAno} clubes-ano · 2007–16 ${f3(A.m1)} · 2017–26 ${f3(A.m2)}`,
    `  B, rodadas 29–38: ${f3(B.media)} pts/jogo [${f3(B.lo)}; ${f3(B.hi)}] · ${B.marcados} de ${B.total} jogos-clube marcados · 2007–16 ${f3(B.m1)} · 2017–26 ${f3(B.m2)}`,
    `  → ${existe ? 'EXISTE' : 'não existe pela régua'}${existe ? (relevante ? ', RELEVANTE' : ', pequeno demais para o motor') : ''}`, '');
}
console.log(txt.join('\n'));
const OUT = path.join(RAIZ, 'eval', 'out');
fs.writeFileSync(path.join(OUT, 'motivacao.txt'), txt.join('\n') + '\n');
fs.writeFileSync(path.join(OUT, 'motivacao.json'), JSON.stringify(json, null, 1) + '\n');
