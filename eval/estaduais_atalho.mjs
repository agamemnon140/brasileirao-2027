// O ATALHO DOS ESTADUAIS NA VISÃO DE 2028 (14/12/2026).
//
//   node eval/estaduais_atalho.mjs      (alguns segundos; grava eval/out/estaduais_atalho.txt e .json)
//
// Pedido do dono: em vez de "o estadual de 2027 repete 2026", uma estimativa para os 26
// estaduais fora São Paulo, sem simular jogo a jogo. "Talvez o ranking CBF ajude? E vale
// estimar a classificação geral e a partir dela os classificados para a D?"
//
// O que se vê nos dados: a vaga do estado na Copa do Brasil (eval/lib/vagasEstaduais.mjs). Quem
// entra nela fora das Séries A e B veio do estadual do ano anterior (ou de uma copa estadual).
// É o mesmo pedaço da tabela que decide a fila da Série D: os primeiros clubes do estado que não
// estão numa série nacional maior.
//
// Parte 1, persistência: dos clubes com vaga num ano, quantos tinham no ano anterior.
// Parte 2, o que prevê a vaga do ano seguinte, por regressão logística (um ano de fora de cada
//   vez, 2023 a 2027): ter tido a vaga no ano anterior (e1), dois anos antes (e2), a série
//   nacional do clube no ano do estadual e o ranking da CBF no começo do ano.
//
// RÉGUA, escrita antes de rodar (do Claude; o dono decide): cada variável entra, por cima das
// anteriores, se melhorar o log-loss por clube-candidato com intervalo de 95% (reamostragem de
// estado-ano) todo abaixo de zero e melhorar em pelo menos 4 dos 5 anos previstos. Ordem:
// e1, e2, série, ranking (cada um sobre os que entraram antes). O ranking também é testado
// direto sobre e1, sem a série.
import fs from 'node:fs';
import path from 'node:path';
import { RAIZ } from './lib/dados.mjs';
import { carregarVagas } from './lib/vagasEstaduais.mjs';
import { mulberry32 } from '../engine/rng.mjs';

const L = [], p = s => { L.push(s); console.log(s); }, saida = {};
const pc = x => (x * 100).toFixed(1).replace('.', ',') + '%', f4 = x => (x >= 0 ? '+' : '−') + Math.abs(x).toFixed(4);
const V = carregarVagas();
const ANOS = [2022, 2023, 2024, 2025, 2026]; // ano do estadual; a vaga aparece em t + 1
const lrnc = v => Math.log1p(v) / Math.log1p(1000);

// ------------------------------------------------------------------ parte 1
p('# Atalho dos estaduais: o que prevê quem fica com as vagas de cada estado\n');
p('## 1. Persistência (estados fora São Paulo)\n');
p('De um ano para o outro, dos clubes com vaga do estado na Copa do Brasil (fora das Séries A e B):');
saida.persistencia = [];
for (let t = 2021; t < 2027; t++) {
  let T = 0, F = 0, N = 0;
  for (const [uf, s] of Object.entries(V.E[t + 1])) { if (uf === 'SP') continue; const ant = V.E[t][uf] || new Set(); for (const i of s) { T++; if (ant.has(i)) F++; else if (!V.conhecido(i, t)) N++; } }
  saida.persistencia.push({ ano: t + 1, vagas: T, repetem: F, novos: N });
  p(`- ${t + 1}: ${T} vagas; ${F} repetem o ano anterior (${pc(F / T)}); ${N} de clube sem nenhuma competição nacional até ${t} (${pc(N / T)})`);
}

// ------------------------------------------------------------------ parte 2
// linhas: um candidato por estado-ano. Candidato = clube do estado já visto numa competição
// nacional até o ano do estadual e fora das Séries A e B do ano da vaga.
const linhas = [];
for (const t of ANOS) for (const uf of Object.keys(V.E[t + 1])) {
  if (uf === 'SP') continue;
  const alvo = V.E[t + 1][uf], cand = V.L.filter(c => c.uf === uf && V.conhecido(c.i, t) && !['A', 'B'].includes(V.div(c.i, t + 1))).map(c => c.i);
  const k = [...alvo].filter(i => cand.includes(i)).length, n = cand.length;
  if (!n || !k || k === n) continue;
  const off = Math.log(k / (n - k));
  for (const i of cand) {
    const d = V.div(i, t);
    linhas.push({ t, uf, i, y: alvo.has(i) ? 1 : 0, off, k, kTot: alvo.size,
      e1: V.E[t][uf]?.has(i) ? 1 : 0, e2: V.E[t - 1]?.[uf]?.has(i) ? 1 : 0,
      sB: d === 'B' || d === 'A' ? 1 : 0, sC: d === 'C' ? 1 : 0, sD: d === 'D' ? 1 : 0, r: lrnc(V.rncInicio(i, t)) });
  }
}

// logística com deslocamento (a taxa de base do estado-ano) e um ridge pequeno
function ajustar(X, y, off, ridge = 1e-3, iter = 50) {
  const m = X[0].length; let b = new Float64Array(m);
  for (let it = 0; it < iter; it++) {
    const g = new Float64Array(m), H = Array.from({ length: m }, () => new Float64Array(m));
    for (let r = 0; r < X.length; r++) {
      let eta = off[r]; for (let j = 0; j < m; j++) eta += b[j] * X[r][j];
      const pr = 1 / (1 + Math.exp(-eta)), w = pr * (1 - pr);
      for (let j = 0; j < m; j++) { g[j] += (y[r] - pr) * X[r][j]; for (let l = 0; l < m; l++) H[j][l] += w * X[r][j] * X[r][l]; }
    }
    for (let j = 0; j < m; j++) { g[j] -= ridge * b[j]; H[j][j] += ridge; }
    const d = resolver(H, g); let mx = 0; for (let j = 0; j < m; j++) { b[j] += d[j]; mx = Math.max(mx, Math.abs(d[j])); }
    if (mx < 1e-9) break;
  }
  return b;
}
function resolver(A, v) { const n = v.length, M = A.map((r, i) => [...r, v[i]]); for (let c = 0; c < n; c++) { let p = c; for (let r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r; [M[c], M[p]] = [M[p], M[c]]; for (let r = 0; r < n; r++) if (r !== c) { const f = M[r][c] / M[c][c]; for (let k = c; k <= n; k++) M[r][k] -= f * M[c][k]; } } return M.map((r, i) => r[n] / r[i]); }

const MODELOS = {
  base: [],
  e1: ['e1'],
  'e1+e2': ['e1', 'e2'],
  'e1+série': ['e1', 'sB', 'sC', 'sD'],
  'e1+série+ranking': ['e1', 'sB', 'sC', 'sD', 'r'],
  'e1+ranking': ['e1', 'r'],
  'só ranking': ['r'],
  'só série': ['sB', 'sC', 'sD'],
};
// previsão de cada linha com o ano dela de fora
const prev = {}, coef = {};
for (const [nome, vars] of Object.entries(MODELOS)) {
  prev[nome] = new Float64Array(linhas.length);
  const X = r => [1, ...vars.map(v => r[v])];
  for (const t of ANOS) {
    const tr = linhas.filter(r => r.t !== t), b = ajustar(tr.map(X), tr.map(r => r.y), tr.map(r => r.off));
    linhas.forEach((r, k) => { if (r.t !== t) return; const x = X(r); let eta = r.off; x.forEach((v, j) => { eta += b[j] * v; }); prev[nome][k] = 1 / (1 + Math.exp(-eta)); });
  }
  coef[nome] = Array.from(ajustar(linhas.map(X), linhas.map(r => r.y), linhas.map(r => r.off))).map((v, j) => [j ? vars[j - 1] : 'const', +v.toFixed(3)]);
}
const ll = (pp, y) => -(y ? Math.log(Math.max(pp, 1e-9)) : Math.log(Math.max(1 - pp, 1e-9)));
// por estado-ano: soma do log-loss e acertos entre os k primeiros
const grupos = {}; linhas.forEach((r, k) => { (grupos[`${r.t}|${r.uf}`] ||= []).push(k); });
const chaves = Object.keys(grupos);
function resumo(nome) {
  let soma = 0, acertos = 0, kTot = 0; const porAno = {};
  for (const g of chaves) {
    const ks = grupos[g], t = +g.split('|')[0], r0 = linhas[ks[0]];
    const s = ks.reduce((a, k) => a + ll(prev[nome][k], linhas[k].y), 0);
    soma += s; (porAno[t] ||= { s: 0, n: 0 }).s += s; porAno[t].n += ks.length;
    // os k mais prováveis (empate desfeito pela ordem da lista; o modelo base não ordena: conta o esperado)
    const ord = [...ks].sort((a, b) => prev[nome][b] - prev[nome][a]);
    const hit = nome === 'base' ? r0.k * r0.k / ks.length : ord.slice(0, r0.kTot).filter(k => linhas[k].y).length;
    acertos += hit; kTot += r0.kTot;
  }
  return { ll: soma / linhas.length, acerto: acertos / kTot, porAno: Object.fromEntries(Object.entries(porAno).map(([t, v]) => [t, v.s / v.n])) };
}
function comparar(a, b) { // b contra a: diferença do log-loss médio por candidato, IC por reamostragem de estado-ano
  const d = chaves.map(g => { const ks = grupos[g]; return { n: ks.length, d: ks.reduce((s, k) => s + ll(prev[b][k], linhas[k].y) - ll(prev[a][k], linhas[k].y), 0) }; });
  const N = d.reduce((s, x) => s + x.n, 0), media = d.reduce((s, x) => s + x.d, 0) / N, rnd = mulberry32(20261214), B = 4000, ms = [];
  for (let r = 0; r < B; r++) { let s = 0, n = 0; for (let j = 0; j < d.length; j++) { const x = d[(rnd() * d.length) | 0]; s += x.d; n += x.n; } ms.push(s / n); }
  ms.sort((x, y) => x - y);
  const ra = resumo(a).porAno, rb = resumo(b).porAno, anos = ANOS.filter(t => rb[t + ''] < ra[t + '']).length;
  const passa = ms[Math.ceil(0.975 * B) - 1] < 0 && anos >= 4;
  return { media, lo: ms[Math.floor(0.025 * B)], hi: ms[Math.ceil(0.975 * B) - 1], anos, passa };
}

p(`\n## 2. O que prevê a vaga do ano seguinte\n`);
p(`${linhas.length} clubes-candidatos em ${chaves.length} estados-ano (estaduais de 2022 a 2026, vagas de 2023 a 2027). Cada ano previsto com o modelo ajustado nos outros quatro.\n`);
p('| Modelo | log-loss por candidato | acerto entre os k mais prováveis |');
p('|---|---|---|');
saida.modelos = {};
for (const nome of Object.keys(MODELOS)) { const r = resumo(nome); saida.modelos[nome] = { ...r, coef: coef[nome] }; p(`| ${nome} | ${r.ll.toFixed(4)} | ${pc(r.acerto)} |`); }
p('\nCoeficientes (ajuste com todos os anos):');
for (const nome of Object.keys(MODELOS)) if (coef[nome].length > 1) p(`- ${nome}: ${coef[nome].map(([v, c]) => `${v} ${c}`).join(' · ')}`);

p('\nPela régua (cada um por cima do anterior; negativo = melhora):');
saida.regua = {};
for (const [a, b] of [['base', 'e1'], ['e1', 'e1+e2'], ['e1', 'e1+série'], ['e1+série', 'e1+série+ranking'], ['e1', 'e1+ranking']]) {
  const c = comparar(a, b); saida.regua[`${b} sobre ${a}`] = c;
  p(`- ${b} sobre ${a}: ${f4(c.media)} [${f4(c.lo)}; ${f4(c.hi)}], melhora em ${c.anos} de 5 anos → ${c.passa ? 'ENTRA' : 'não entra'}`);
}


// ------------------------------------------------------------------ parte 3
// A ordem inteira de 2026 diz mais que "teve a vaga"? Não há classificação geral de outros anos
// na base, mas há a de 2026 (base2028.json) e quem teve vaga em 2026 (o estadual de 2025). O
// ano vizinho de um lado e do outro: se a persistência não depende do sentido do tempo, a mesma
// relação que liga a posição de 2026 à vaga de 2026 (estadual de 2025) liga a posição de 2026
// à vaga de 2028 (estadual de 2027). Candidatos: os clubes da classificação de 2026 fora das
// Séries A e B de 2026; a série é a do ano do estadual-alvo (2025), com os coeficientes da
// parte 2 (e1+série) fixos.
p('\n## 3. A posição na classificação de 2026, por cima de "teve a vaga"\n');
const CS = Object.fromEntries(coef['e1+série']), lin3 = [];
// z: a posição entre os clubes da classificação de 2026 fora da Série A do ano do estadual-alvo
// (0 = o primeiro deles, 1 = o último). Linhas só para quem pode ter a vaga (fora das Séries A e
// B do ano da vaga).
const serieDe = d => (d === 'A' || d === 'B' ? CS.sB : d === 'C' ? CS.sC : d === 'D' ? CS.sD : 0);
const grupos3 = [];
for (const [uf, O] of Object.entries(V.ordem26)) {
  if (uf === 'SP') continue;
  const semA = O.filter(i => V.div(i, 2025) !== 'A'), cand = semA.filter(i => !['A', 'B'].includes(V.div(i, 2026)));
  const alvo = V.E[2026][uf] || new Set(), k = cand.filter(i => alvo.has(i)).length, n = cand.length;
  if (!k || k === n) continue;
  const top = V.E[2027][uf] || new Set(), g = { uf, k, linhas: [] };
  for (const i of cand) { const r = semA.indexOf(i), z = semA.length > 1 ? r / (semA.length - 1) : 0;
    const x = { uf, i, y: alvo.has(i) ? 1 : 0, off: Math.log(k / (n - k)) + serieDe(V.div(i, 2025)), serie: serieDe(V.div(i, 2025)), k, n, e1: top.has(i) ? 1 : 0, z, lr: Math.log(r + 1) };
    lin3.push(x); g.linhas.push(x); }
  grupos3.push(g);
}
const M3 = { 'sem posição': [], 'teve a vaga (e1)': ['e1'], 'posição linear': ['z'], 'log da posição': ['lr'], 'e1 + posição linear': ['e1', 'z'] };
const ufs3 = [...new Set(lin3.map(r => r.uf))], prev3 = {}, coef3 = {};
for (const [nome, vars] of Object.entries(M3)) {
  const X = r => [1, ...vars.map(v => r[v])]; prev3[nome] = new Float64Array(lin3.length);
  for (const uf of ufs3) { const tr = lin3.filter(r => r.uf !== uf), b = ajustar(tr.map(X), tr.map(r => r.y), tr.map(r => r.off));
    lin3.forEach((r, k) => { if (r.uf !== uf) return; let eta = r.off; X(r).forEach((v, j) => { eta += b[j] * v; }); prev3[nome][k] = 1 / (1 + Math.exp(-eta)); }); }
  coef3[nome] = Array.from(ajustar(lin3.map(X), lin3.map(r => r.y), lin3.map(r => r.off))).map((v, j) => [j ? vars[j - 1] : 'const', +v.toFixed(3)]);
}
const ll3 = nome => lin3.reduce((a, r, k) => a + ll(prev3[nome][k], r.y), 0) / lin3.length;
p(`${lin3.length} clubes em ${ufs3.length} estados; cada estado previsto com o ajuste dos outros.\n`);
p('| Como entra a classificação de 2026 | log-loss | coeficientes |'); p('|---|---|---|');
saida.posicao = {};
for (const nome of Object.keys(M3)) { saida.posicao[nome] = { ll: ll3(nome), coef: coef3[nome] }; p(`| ${nome} | ${ll3(nome).toFixed(4)} | ${coef3[nome].map(([v, c]) => `${v} ${c}`).join(' · ')} |`); }
// diferença com IC por reamostragem de estados
function comparar3(a, b) {
  const d = ufs3.map(uf => { const ks = lin3.map((r, k) => k).filter(k => lin3[k].uf === uf); return { n: ks.length, d: ks.reduce((s, k) => s + ll(prev3[b][k], lin3[k].y) - ll(prev3[a][k], lin3[k].y), 0) }; });
  const N = d.reduce((s, x) => s + x.n, 0), rnd = mulberry32(20261214), ms = [];
  for (let r = 0; r < 4000; r++) { let s = 0, n = 0; for (let j = 0; j < d.length; j++) { const x = d[(rnd() * d.length) | 0]; s += x.d; n += x.n; } ms.push(s / n); }
  ms.sort((x, y) => x - y); return { media: d.reduce((s, x) => s + x.d, 0) / N, lo: ms[100], hi: ms[3899] };
}
for (const [a, b] of [['teve a vaga (e1)', 'posição linear'], ['teve a vaga (e1)', 'e1 + posição linear'], ['posição linear', 'e1 + posição linear']]) {
  const c = comparar3(a, b); saida.posicao[`${b} contra ${a}`] = c; p(`- ${b} contra ${a}: ${f4(c.media)} [${f4(c.lo)}; ${f4(c.hi)}]`);
}


// ------------------------------------------------------------------ parte 4
// O motor sorteia uma classificação inteira por temporada: nota de cada clube (posição e série)
// mais um ruído de Gumbel, e ordena (Plackett–Luce). A nota é a da logística da parte 3 dividida
// por uma temperatura τ; τ = 1 é a logística como está. Aqui se escolhe τ pela verossimilhança
// do sorteio inteiro: em cada estado, a chance de cada clube estar entre os k primeiros (5.000
// sorteios) contra quem de fato teve a vaga.
p('\n## 4. O sorteio da classificação: a temperatura do ruído\n');
const BZ = Object.fromEntries(coef3['posição linear']).z;
function chancesPL(g, tau, nS = 5000, semente = 7) {
  const rnd = mulberry32(semente), n = g.linhas.length, eta = g.linhas.map(x => (BZ * x.z + x.serie) / tau), c = new Float64Array(n), s = new Float64Array(n), idx = Array.from({ length: n }, (_, i) => i);
  for (let r = 0; r < nS; r++) { for (let j = 0; j < n; j++) s[j] = eta[j] - Math.log(-Math.log(rnd() || 1e-12)); idx.sort((a, b) => s[b] - s[a]); for (let q = 0; q < g.k; q++) c[idx[q]]++; }
  return Array.from(c, v => Math.min(1 - 1e-4, Math.max(1e-4, v / nS)));
}
saida.temperatura = [];
let melhor = null;
for (const tau of [0.6, 0.7, 0.8, 0.9, 1.0, 1.1, 1.2, 1.4, 1.6]) {
  let s = 0, n = 0; for (const g of grupos3) chancesPL(g, tau).forEach((q, j) => { s += ll(q, g.linhas[j].y); n++; });
  saida.temperatura.push({ tau, ll: s / n }); if (!melhor || s / n < melhor.ll) melhor = { tau, ll: s / n };
  p(`- τ = ${tau.toFixed(1).replace('.', ',')}: log-loss ${(s / n).toFixed(4)}`);
}
p(`\nMelhor olhando para trás: τ = ${melhor.tau.toFixed(1).replace('.', ',')}. Nota: ${BZ.toFixed(2)}·z + série (Série B ${CS.sB.toFixed(2)}, C ${CS.sC.toFixed(2)}, D ${CS.sD.toFixed(2)}, sem série 0), dividida por τ, mais Gumbel.`);
saida.motor = { posicao: +BZ.toFixed(3), serie: { B: +CS.sB.toFixed(3), C: +CS.sC.toFixed(3), D: +CS.sD.toFixed(3) }, tau: melhor.tau };

// Calibração para a frente. O ajuste acima olha para trás (posição de 2026 contra a vaga de
// 2026, com a série de 2025); no motor, a série é a de 2027, e quem está na Série D de 2027 está
// lá em boa parte POR CAUSA do estadual de 2026: posição e série contam a mesma coisa duas
// vezes. A régua aqui é a retenção: dos clubes com vaga do estado num ano (fora das Séries A e
// B do ano seguinte), quantos têm de novo no ano seguinte. Nos dados: 50,1% de 2021 a 2027 e
// 55,4% de 2026 para 2027 (a Copa do Brasil já com 126 clubes, como será em 2028). O sorteio do
// motor é o da classificação de 2026 para 2027, e τ sobe até a retenção sorteada bater os 55,4%.
const RET_ALVO = 0.554;
function retencao(tau, nS = 3000) {
  const rnd = mulberry32(2027); let rep = 0, tot = 0;
  for (const [uf, O] of Object.entries(V.ordem26)) {
    if (uf === 'SP') continue;
    const resto = O.filter(i => V.div(i, 2027) !== 'A'), kk = [...(V.E[2027][uf] || [])].filter(i => O.includes(i)).length; if (!kk) continue;
    const eta = resto.map((i, r) => (BZ * (resto.length > 1 ? r / (resto.length - 1) : 0) + serieDe(V.div(i, 2027))) / tau);
    const fora = i => ['A', 'B'].includes(V.div(i, 2027)), hoje = new Set(resto.filter(i => !fora(i)).slice(0, kk));
    for (let r = 0; r < nS; r++) { const sc = eta.map(e => e - Math.log(-Math.log(rnd() || 1e-12))); const ord = resto.map((i, j) => [i, sc[j]]).sort((a, b) => b[1] - a[1]).map(x => x[0]).filter(i => !fora(i)); rep += ord.slice(0, kk).filter(i => hoje.has(i)).length; tot += kk; }
  }
  return rep / tot;
}
p('\n### Calibração para a frente (retenção)\n');
saida.retencao = [];
let tauF = null;
for (const tau of [1.2, 1.6, 2.0, 2.4, 2.8, 3.2, 3.6, 4.0]) { const r = retencao(tau); saida.retencao.push({ tau, r }); p(`- τ = ${tau.toFixed(1).replace('.', ',')}: retenção sorteada ${pc(r)}`); }
{ let lo = 1.2, hi = 6; for (let it = 0; it < 18; it++) { const m = (lo + hi) / 2; if (retencao(m, 2000) > RET_ALVO) lo = m; else hi = m; } tauF = +((lo + hi) / 2).toFixed(2); }
saida.motor.tau = tauF; saida.motor.retencao = { alvo: RET_ALVO, sorteada: +retencao(tauF).toFixed(3) };
p(`\nτ do motor: ${String(tauF).replace('.', ',')} (retenção sorteada ${pc(saida.motor.retencao.sorteada)}, alvo ${pc(RET_ALVO)}). Com τ = ${melhor.tau.toFixed(1).replace('.', ',')}, o da parte 4, o sorteio repetiria ${pc(saida.retencao[0].r)}: firme demais.`);
// para comparar: o modelo da parte 2 (só "teve a vaga" e a série), que já mede as duas coisas juntas
{ const rnd = mulberry32(99); let rep = 0, tot = 0; const c2 = Object.fromEntries(coef['e1+série']);
  for (const [uf, O] of Object.entries(V.ordem26)) { if (uf === 'SP') continue; const fora = i => ['A', 'B'].includes(V.div(i, 2027)), el = O.filter(i => V.div(i, 2027) !== 'A' && !fora(i)), kk = [...(V.E[2027][uf] || [])].filter(i => O.includes(i)).length; if (!kk) continue; const hoje = new Set(el.slice(0, kk));
    const eta = el.map(i => c2.e1 * (hoje.has(i) ? 1 : 0) + serieDe(V.div(i, 2027)));
    for (let r = 0; r < 3000; r++) { const ord = el.map((i, j) => [i, eta[j] - Math.log(-Math.log(rnd() || 1e-12))]).sort((a, b) => b[1] - a[1]).map(x => x[0]); rep += ord.slice(0, kk).filter(i => hoje.has(i)).length; tot += kk; } }
  saida.motor.retencaoModeloParte2 = +(rep / tot).toFixed(3);
  p(`Conferência: o modelo da parte 2 (teve a vaga + série, ajustado para a frente), sorteado do mesmo jeito, retém ${pc(rep / tot)}.`); }

// Conferência por outro lado, que o ajuste não viu: de quem foi longe na Série D (até a 16ª ou
// a 32ª colocação, sem quem subiu), quantos tinham também a vaga do estado no ano seguinte (o
// estadual do mesmo ano). No motor é a "dupla" da Série D de 2028 (3ª fase da Série D de 2027 e
// vaga da federação); a fração sai de data/2027/projecao.json.
{
  let txt = [];
  for (const corte of [16, 32]) { let a = 0, nn = 0;
    for (let t = 2021; t <= 2026; t++) for (const c of V.L) { const m = /^D(\d+)/.exec(c.de[t] || ''); if (!m || +m[1] > corte || c.uf === 'SP' || ['A', 'B', 'C'].includes(V.div(c.i, t + 1))) continue; nn++; if (V.E[t + 1][c.uf]?.has(c.i)) a++; }
    saida.motor[`duplaHistorica${corte}`] = +(a / nn).toFixed(3); txt.push(`até a ${corte}ª, ${pc(a / nn)} (${a} de ${nn})`); }
  p(`\nConferência fora do ajuste: de quem foi longe na Série D, quantos tinham também a vaga do estado: ${txt.join('; ')}. No motor (data/2027/projecao.json), a "dupla" da Série D de 2028 dividida pelos clubes da 3ª fase de 2027 que não sobem dá cerca de 42% com o sorteio; com "repete 2026" dava cerca de 65%.`);
}

// ------------------------------------------------------------------ parte 5
// Copas estaduais (segundo semestre, em geral): o campeão de 2026 de cada copa que dá vaga e a
// posição dele no estadual de 2026. Só há o ano de 2026 nos dados (base_2028.json do app de 2026).
p('\n## 5. Copas estaduais: de onde saiu o campeão de 2026\n');
const b28 = JSON.parse(fs.readFileSync(path.join(RAIZ, 'data/2027/fontes/base_2028.json'), 'utf8')), B = JSON.parse(fs.readFileSync(path.join(RAIZ, 'data/2027/base2028.json'), 'utf8'));
const campeoesCopa = [];
for (const [uf, l] of Object.entries(b28.serieD.comoEm2026)) for (const x of l) { const m = /Copa ([A-ZÁ-Úa-zá-ú ]+?)(?: 20\d\d|\s—|$|,| \()/.exec(x.via); if (!m || !x.clube || !/campe/.test(x.via)) continue; campeoesCopa.push({ uf, copa: 'Copa ' + m[1].trim(), clube: x.clube }); }
for (const [uf, U] of Object.entries(B.copaDoBrasil.ufs)) for (const c of U.copas) if (c.decidida && c.ordem.length && !campeoesCopa.some(x => x.uf === uf)) campeoesCopa.push({ uf, copa: c.nome, clube: c.ordem[0] });
saida.copas = campeoesCopa.map(x => { const O = B.copaDoBrasil.ufs[x.uf].estadual.ordem, pos = O.indexOf(x.clube) + 1; return { ...x, pos: pos || null, de: O.length }; });
for (const x of saida.copas) p(`- ${x.copa} (${x.uf}): ${x.clube}, ${x.pos ? `${x.pos}º de ${x.de} no estadual de 2026` : 'fora da 1ª divisão do estadual de 2026'}`);
const ult = saida.copas.filter(x => x.pos === x.de).length, fora = saida.copas.filter(x => !x.pos).length;
p(`\n${saida.copas.length} campeões: ${ult} foram os últimos do estadual e ${fora} nem jogavam a 1ª divisão. A posição no estadual não ajuda a prever o campeão da copa: os mais fortes de fora das séries nacionais estão na Série D ou no Brasileiro do segundo semestre.`);

export { linhas, V, CS, coef3, lin3 };
if (process.argv[1] && process.argv[1].endsWith('estaduais_atalho.mjs')) {
  fs.mkdirSync(path.join(RAIZ, 'eval/out'), { recursive: true });
  fs.writeFileSync(path.join(RAIZ, 'eval/out/estaduais_atalho.txt'), L.join('\n') + '\n');
  fs.writeFileSync(path.join(RAIZ, 'eval/out/estaduais_atalho.json'), JSON.stringify(saida, null, 1) + '\n');
}
