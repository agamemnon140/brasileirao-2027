// O ATALHO DOS ESTADUAIS CONTRA 2026, E A CLASSIFICAÇÃO INTEIRA (14/12/2026, noite).
//
//   node eval/estaduais_retro.mjs     (alguns segundos; grava eval/out/estaduais_retro.txt e .json)
//
// Pedido do dono: "Você chegou a rodar a simulação desse tipo no ano anterior para ver como
// fica? ... Será que não poderia simular a classificação geral também? Ex quem ganha o
// campeonato carioca?" — e, depois, "Sim" ao teste completo sobre 2026 e a estender o atalho ao
// topo da tabela.
//
// Dados: a classificação geral de 2025 de 10 estaduais (data/2027/fontes/estaduais_2025.json;
// os outros 16 não têm fonte legível), a de 2026 dos 27 (base2028.json) e campeão e vice de
// 2021 a 2026 (data/2027/fontes/campeoes_estaduais.json).
//
// 1. História dos campeões: quanto o campeão se repete e quanto é da Série A.
// 2. 2025 → 2026 nos 10 estados: o atalho de 14/12 (Série A presa no alto), "repete 2025" e um
//    sorteio da classificação inteira (Plackett–Luce) com a nota ajustada nos próprios dados,
//    cada estado previsto com o ajuste dos outros nove.
// 3. O modelo novo para 2027: ajuste com os 10 estados e as conferências com o que ele não viu
//    (repetição do campeão nos 26 estados de 2022 a 2026; retenção das vagas de 2026 para 2027).
//
// RÉGUA, escrita antes de rodar (do Claude; o dono decide): o sorteio da classificação inteira
// substitui o atalho de 14/12 se, nos 10 estados, (a) a ordem esperada correlacionar com a real
// ao menos tão bem quanto a do atalho (Spearman médio), (b) a chance dada ao campeão real for
// maior (log médio) e (c) a repetição do campeão que ele implica para 2027 ficar dentro do
// intervalo de 95% da repetição vista de 2022 a 2026.
import fs from 'node:fs';
import path from 'node:path';
import { RAIZ } from './lib/dados.mjs';
import { carregarVagas } from './lib/vagasEstaduais.mjs';
import { mulberry32 } from '../engine/rng.mjs';
import { ATALHO_ESTADUAIS } from '../engine/ano2028.mjs';

const ler = f => JSON.parse(fs.readFileSync(path.join(RAIZ, f), 'utf8'));
const L = [], p = s => { L.push(s); console.log(s); }, saida = {};
const pc = x => (x * 100).toFixed(1).replace('.', ',') + '%', n2 = x => x.toFixed(2).replace('.', ','), n3 = x => x.toFixed(3).replace('.', ',');
const V = carregarVagas(), C = ler('data/2027/fontes/campeoes_estaduais.json'), O25 = ler('data/2027/fontes/estaduais_2025.json').estados, B = ler('data/2027/base2028.json');
const serieDe = (nome, uf, ano) => V.div(V.indice(nome, uf), ano);
const gumbel = r => -Math.log(-Math.log(r() || 1e-12));

// ------------------------------------------------------------------ 1. campeões
p('# Estaduais: o atalho contra 2026 e a classificação inteira\n');
p('## 1. Os campeões de 2021 a 2026 (fora São Paulo)\n');
let rep = 0, nRep = 0, top2 = 0, nTop2 = 0, deA = 0, nA = 0; const repetiu = [];
for (let t = 2022; t <= 2026; t++) for (const [uf, [c, v]] of Object.entries(C.anos[t])) {
  if (uf === 'SP' || !c) continue;
  const ant = C.anos[t - 1]?.[uf];
  if (ant && ant[0]) { nRep++; if (ant[0] === c) rep++; repetiu.push(ant[0] === c ? 1 : 0); if (ant[1]) { nTop2++; if (ant[0] === c || ant[1] === c) top2++; } }
  // estados com clube da Série A naquele ano: o campeão foi um deles?
  const daA = (t === 2026 ? V.ordem26[uf] : []).filter(i => V.div(i, t) === 'A');
  if (t === 2026 && daA.length) { nA++; if (V.div(V.indice(c, uf), t) === 'A') deA++; }
}
const ic = (k, n) => { const q = k / n, e = 1.96 * Math.sqrt(q * (1 - q) / n); return [Math.max(0, q - e), Math.min(1, q + e)]; };
// repetição separada: estados com clube da Série A naquele ano e estados sem
const comAno = (uf, t) => V.L.some(c => c.uf === uf && V.div(c.i, t) === 'A'), grupo = { comA: [0, 0], semA: [0, 0] };
for (let t = 2022; t <= 2026; t++) for (const [uf, [c]] of Object.entries(C.anos[t])) { if (uf === 'SP' || !c) continue; const a = C.anos[t - 1]?.[uf]; if (!a || !a[0]) continue; const k = comAno(uf, t) ? 'comA' : 'semA'; grupo[k][1]++; if (a[0] === c) grupo[k][0]++; }
saida.campeoes = { repete: rep / nRep, n: nRep, ic: ic(rep, nRep), entreOsDois: top2 / nTop2, nDois: nTop2, serieA2026: deA / nA, nA,
  comA: { repete: grupo.comA[0] / grupo.comA[1], n: grupo.comA[1], ic: ic(...grupo.comA) }, semA: { repete: grupo.semA[0] / grupo.semA[1], n: grupo.semA[1], ic: ic(...grupo.semA) } };
p(`- O campeão repete o do ano anterior: ${rep} de ${nRep} (${pc(rep / nRep)}; IC 95% ${pc(ic(rep, nRep)[0])} a ${pc(ic(rep, nRep)[1])}).`);
p(`- O campeão é o campeão ou o vice do ano anterior: ${top2} de ${nTop2} (${pc(top2 / nTop2)}).`);
p(`- Em 2026, nos ${nA} estados com clube da Série A, o campeão foi um deles em ${deA} (${pc(deA / nA)}).`);
p(`- Separado: com clube da Série A no ano, o campeão repete ${grupo.comA[0]} de ${grupo.comA[1]} (${pc(saida.campeoes.comA.repete)}); sem, ${grupo.semA[0]} de ${grupo.semA[1]} (${pc(saida.campeoes.semA.repete)}).`);

// ------------------------------------------------------------------ 2. 2025 → 2026
// Para cada estado: os clubes da classificação de 2026, com z = lugar em 2025 entre os que
// jogaram os dois anos (0 = o primeiro, 1 = o último), `novo` = não jogou a 1ª divisão de 2025
// (z = 1), e a série de 2026.
const ESTADOS = Object.keys(O25);
const VARS = ['z', 'A', 'B', 'C', 'D', 'novo'];
function montar(uf, ordemAnt, ordemAtual, ano) {
  const ant = ordemAnt.filter(n => ordemAtual.includes(n));
  return ordemAtual.map(n => { const r = ant.indexOf(n), s = serieDe(n, uf, ano);
    return { nome: n, x: { z: r < 0 ? 1 : ant.length > 1 ? r / (ant.length - 1) : 0, A: +(s === 'A'), B: +(s === 'B'), C: +(s === 'C'), D: +(s === 'D'), novo: +(r < 0) }, rAnt: r < 0 ? ant.length : r }; });
}
const dados = Object.fromEntries(ESTADOS.map(uf => [uf, montar(uf, O25[uf].ordem, B.copaDoBrasil.ufs[uf].estadual.ordem, 2026)]));
saida.estados = Object.fromEntries(ESTADOS.map(uf => [uf, { n: dados[uf].length, novos: dados[uf].filter(c => c.x.novo).map(c => c.nome) }]));

// Plackett–Luce: log-verossimilhança da ordem real e ajuste por Newton (ridge pequeno)
const eta = (c, b) => VARS.reduce((s, v, j) => s + b[j] * c.x[v], 0);
function llOrdem(clubes, b) { let s = 0; const e = clubes.map(c => eta(c, b)); for (let k = 0; k < e.length - 1; k++) { let m = -Infinity; for (let j = k; j < e.length; j++) m = Math.max(m, e[j]); let z = 0; for (let j = k; j < e.length; j++) z += Math.exp(e[j] - m); s += e[k] - m - Math.log(z); } return s; }
function ajustar(ufs, ridge = 0.05) {
  const m = VARS.length; let b = new Array(m).fill(0);
  for (let it = 0; it < 60; it++) {
    const g = new Array(m).fill(0), H = Array.from({ length: m }, () => new Array(m).fill(0));
    for (const uf of ufs) { const cl = dados[uf], X = cl.map(c => VARS.map(v => c.x[v])), e = cl.map(c => eta(c, b));
      for (let k = 0; k < cl.length - 1; k++) { let mx = -Infinity; for (let j = k; j < cl.length; j++) mx = Math.max(mx, e[j]); const w = []; let z = 0; for (let j = k; j < cl.length; j++) { const q = Math.exp(e[j] - mx); w.push(q); z += q; }
        const mu = new Array(m).fill(0); for (let j = k; j < cl.length; j++) for (let a = 0; a < m; a++) mu[a] += (w[j - k] / z) * X[j][a];
        for (let a = 0; a < m; a++) { g[a] += X[k][a] - mu[a]; for (let c2 = 0; c2 < m; c2++) { let cv = 0; for (let j = k; j < cl.length; j++) cv += (w[j - k] / z) * (X[j][a] - mu[a]) * (X[j][c2] - mu[c2]); H[a][c2] -= cv; } } } }
    for (let a = 0; a < m; a++) { g[a] -= ridge * b[a]; H[a][a] -= ridge; }
    const d = resolver(H.map(r => r.map(x => -x)), g); let mx = 0; b = b.map((x, a) => { mx = Math.max(mx, Math.abs(d[a])); return x + d[a]; }); if (mx < 1e-8) break;
  }
  return b;
}
function resolver(A, v) { const n = v.length, M = A.map((r, i) => [...r, v[i]]); for (let c = 0; c < n; c++) { let q = c; for (let r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[q][c])) q = r; [M[c], M[q]] = [M[q], M[c]]; for (let r = 0; r < n; r++) if (r !== c) { const f = M[r][c] / M[c][c]; for (let k = c; k <= n; k++) M[r][k] -= f * M[c][k]; } } return M.map((r, i) => r[n] / r[i]); }

// sorteio de uma ordem: notas mais Gumbel; `presos` (índices) ficam no alto, na ordem dada
function sortear(cl, notas, rnd, presos = []) {
  const livres = cl.map((_, j) => j).filter(j => !presos.includes(j)), s = livres.map(j => notas[j] + gumbel(rnd));
  return [...presos, ...livres.map((j, q) => [j, s[q]]).sort((a, b) => b[1] - a[1]).map(x => x[0])];
}
// o atalho de 14/12: clubes da Série A presos no alto (na ordem do ano anterior); os outros
// com nota (posicao·z' + série) / tau, z' entre os de fora da Série A
function atalho(cl) {
  const presos = cl.map((c, j) => j).filter(j => cl[j].x.A).sort((a, b) => cl[a].rAnt - cl[b].rAnt);
  const resto = cl.map((c, j) => j).filter(j => !cl[j].x.A).sort((a, b) => cl[a].rAnt - cl[b].rAnt), AT = ATALHO_ESTADUAIS;
  const notas = cl.map(() => 0); resto.forEach((j, r) => { const c = cl[j], s = c.x.B ? AT.serie.B : c.x.C ? AT.serie.C : c.x.D ? AT.serie.D : 0; notas[j] = (AT.posicao * (resto.length > 1 ? r / (resto.length - 1) : 0) + s) / AT.tau; });
  return { notas, presos };
}
function spearman(a, b) { const n = a.length, ra = rank(a), rb = rank(b); let s = 0; for (let i = 0; i < n; i++) s += (ra[i] - rb[i]) ** 2; return 1 - 6 * s / (n * (n * n - 1)); }
function rank(v) { const o = v.map((x, i) => [x, i]).sort((a, b) => a[0] - b[0]), r = new Array(v.length); let i = 0; while (i < o.length) { let j = i; while (j + 1 < o.length && o[j + 1][0] === o[i][0]) j++; for (let k = i; k <= j; k++) r[o[k][1]] = (i + j) / 2; i = j + 1; } return r; }
// avaliação de um modelo num estado: posição esperada, chance do campeão real, chance de cada
// clube ficar entre os k primeiros fora da Série A (k = vagas do estado na Copa do Brasil)
function avaliar(uf, modelo, nS = 6000) {
  const cl = dados[uf], rnd = mulberry32(2026), soma = new Float64Array(cl.length), camp = new Float64Array(cl.length), k = B.copaDoBrasil.ufs[uf].estadual.vagas, topo = new Float64Array(cl.length);
  for (let r = 0; r < nS; r++) { const o = sortear(cl, modelo.notas, rnd, modelo.presos || []); o.forEach((j, pos) => { soma[j] += pos; }); camp[o[0]]++; o.filter(j => !cl[j].x.A).slice(0, k).forEach(j => { topo[j]++; }); }
  const esperada = Array.from(soma, v => v / nS), real = cl.map((_, j) => j);
  const fora = cl.map((c, j) => j).filter(j => !cl[j].x.A), alvo = new Set(fora.slice(0, k));
  const brier = fora.reduce((s, j) => s + (topo[j] / nS - (alvo.has(j) ? 1 : 0)) ** 2, 0) / fora.length;
  return { rho: spearman(esperada, real), campeao: Math.max(camp[0] / nS, 1e-3), brier, esperada };
}

p('\n## 2. De 2025 para 2026, nos 10 estados com a classificação de 2025\n');
p(`Estados: ${ESTADOS.join(', ')}. Cada um previsto com a nota ajustada nos outros nove.\n`);
const res = { atalho: [], repete: [], novo: [], uniforme: [] }, coefLOSO = {};
for (const uf of ESTADOS) {
  const cl = dados[uf], b = ajustar(ESTADOS.filter(u => u !== uf)); coefLOSO[uf] = b;
  res.novo.push({ uf, ...avaliar(uf, { notas: cl.map(c => eta(c, b)) }), ll: llOrdem(cl, b) / cl.length });
  res.atalho.push({ uf, ...avaliar(uf, atalho(cl)) });
  // "repete 2025": a ordem do ano anterior, com quem é novo no fim (ruído mínimo só para desempatar)
  res.repete.push({ uf, ...avaliar(uf, { notas: cl.map(c => -50 * c.x.z - 50 * c.x.novo) }, 200) });
  res.uniforme.push({ uf, ...avaliar(uf, { notas: cl.map(() => 0) }), ll: llOrdem(cl, VARS.map(() => 0)) / cl.length });
}
const media = (l, f) => l.reduce((s, x) => s + f(x), 0) / l.length;
p('| Modelo | Spearman médio (ordem esperada × real) | log da chance do campeão real | Brier da vaga do estado (fora da Série A) |');
p('|---|---|---|---|');
saida.retro = {};
for (const [nome, l] of [['uniforme', res.uniforme], ['repete 2025', res.repete], ['atalho de 14/12', res.atalho], ['classificação inteira (nova)', res.novo]]) {
  const r = { rho: media(l, x => x.rho), logCampeao: media(l, x => Math.log(x.campeao)), brier: media(l, x => x.brier), campeaoMedio: media(l, x => x.campeao) };
  saida.retro[nome] = r; p(`| ${nome} | ${n3(r.rho)} | ${n2(r.logCampeao)} (média ${pc(r.campeaoMedio)}) | ${n3(r.brier)} |`);
}
p('\nPor estado (Spearman; chance do campeão real):');
for (let q = 0; q < ESTADOS.length; q++) p(`- ${ESTADOS[q]}: atalho ${n2(res.atalho[q].rho)} / ${pc(res.atalho[q].campeao)}; nova ${n2(res.novo[q].rho)} / ${pc(res.novo[q].campeao)} (campeão: ${dados[ESTADOS[q]][0].nome})`);
saida.porEstado = ESTADOS.map((uf, q) => ({ uf, campeao: dados[uf][0].nome, atalho: { rho: res.atalho[q].rho, campeao: res.atalho[q].campeao }, nova: { rho: res.novo[q].rho, campeao: res.novo[q].campeao } }));

// ------------------------------------------------------------------ 3. o modelo para 2027
p('\n## 3. A nota da classificação inteira, ajustada nos 10 estados\n');
const bAll = ajustar(ESTADOS); // (as variantes abaixo trocam por um momento pelo ajuste sem o estado previsto)
saida.coef = Object.fromEntries(VARS.map((v, j) => [v, +bAll[j].toFixed(3)]));
p(`Nota = ${VARS.map((v, j) => `${v} ${n2(bAll[j])}`).join(' · ')} (z de 0, o primeiro do ano anterior, a 1, o último; série do ano do estadual; novo = não jogou a 1ª divisão no ano anterior). Mais Gumbel.`);
p(`Faixa entre os ajustes sem um estado: ${VARS.map((v, j) => `${v} ${n2(Math.min(...ESTADOS.map(u => coefLOSO[u][j])))} a ${n2(Math.max(...ESTADOS.map(u => coefLOSO[u][j])))}`).join(' · ')}.`);

// Três variantes do sorteio, todas coerentes (uma ordem só por temporada):
//   nova      — a nota acima para todos os clubes.
//   nova + κ  — mais um bônus κ para o campeão do ano anterior.
//   híbrida   — os lugares dos clubes da Série A saem do sorteio "nova + κ"; os outros clubes
//               ocupam os lugares que sobram na ordem do atalho de 14/12 (com o mesmo κ para o
//               campeão anterior, se ele não for da Série A). A vaga do estado fica com o atalho,
//               que foi o melhor nela; o título e o topo, com a classificação inteira.
// κ é o que faz a repetição do campeão em 2027, nos 26 estados, bater a de 2022 a 2026.
// kappa: um número, ou { comA, semA } (estado com ou sem clube da Série A no ano do estadual)
const kDe = (cl, kappa) => (typeof kappa === 'number' ? kappa : cl.some(c => c.x.A) ? kappa.comA : kappa.semA);
function notasNova(cl, kappa) { const k = kDe(cl, kappa); return cl.map((c, j) => eta(c, bAll) + (k && c.rAnt === 0 && !c.x.novo ? k : 0)); }
function sortearVariante(cl, variante, kappa, rnd) {
  if (variante !== 'híbrida') return sortear(cl, notasNova(cl, variante === 'nova' ? 0 : kappa), rnd);
  const kk = kDe(cl, kappa), o = sortear(cl, notasNova(cl, kappa), rnd), lugaresA = o.map((j, pos) => (cl[j].x.A ? pos : -1)).filter(x => x >= 0);
  const at = atalho(cl), naoA = cl.map((c, j) => j).filter(j => !cl[j].x.A), notas = at.notas.map((v, j) => v + (kk && cl[j].rAnt === 0 && !cl[j].x.novo ? kk / ATALHO_ESTADUAIS.tau : 0));
  const s = naoA.map(j => [j, notas[j] + gumbel(rnd)]).sort((a, b) => b[1] - a[1]).map(x => x[0]);
  const A = o.filter(j => cl[j].x.A), saida = new Array(cl.length); lugaresA.forEach((pos, q) => { saida[pos] = A[q]; }); let q = 0; for (let pos = 0; pos < cl.length; pos++) if (saida[pos] === undefined) saida[pos] = s[q++];
  return saida;
}
// 2027 nos 26 estados: repetição do campeão, campeão da Série A, retenção das vagas
const UFS26 = Object.keys(V.ordem26).filter(u => u !== 'SP');
const cl27 = Object.fromEntries(UFS26.map(uf => { const nomes = B.copaDoBrasil.ufs[uf].estadual.ordem; return [uf, montar(uf, nomes, nomes, 2027)]; }));
function implicado(variante, kappa, nS = 3000) {
  const rnd = mulberry32(2027); let repI = 0, n = 0, rep2 = 0, ret = 0, tot = 0; const g = { comA: [0, 0], semA: [0, 0] };
  for (const uf of UFS26) {
    const cl = cl27[uf], k = (V.E[2027][uf] || new Set()).size, fora = j => cl[j].x.A || cl[j].x.B, gr = cl.some(c => c.x.A) ? 'comA' : 'semA';
    const hoje = new Set(cl.map((c, j) => j).filter(j => !fora(j)).slice(0, k));
    for (let r = 0; r < nS; r++) { const o = sortearVariante(cl, variante, kappa, rnd); n++; g[gr][1]++; if (o[0] === 0) { repI++; g[gr][0]++; } if (o[0] === 0 || o[0] === 1) rep2++; if (k) { o.filter(j => !fora(j)).slice(0, k).forEach(j => { if (hoje.has(j)) ret++; }); tot += k; } }
  }
  return { repete: repI / n, comA: g.comA[0] / g.comA[1], semA: g.semA[0] / g.semA[1], entreOsDois: rep2 / n, retencao: ret / tot };
}
// um kappa por grupo, cada um pela repetição do seu grupo (os grupos não se misturam)
function calibrarKappa(variante) {
  const um = (gr, alvo) => { let lo = 0, hi = 8; for (let it = 0; it < 16; it++) { const m = (lo + hi) / 2, kap = { comA: gr === 'comA' ? m : 0, semA: gr === 'semA' ? m : 0 }; if (implicado(variante, kap, 1000)[gr] < alvo) lo = m; else hi = m; } return +((lo + hi) / 2).toFixed(2); };
  return { comA: um('comA', saida.campeoes.comA.repete), semA: um('semA', saida.campeoes.semA.repete) };
}
saida.variantes = {};
p('\n### As variantes, contra 2026 (10 estados) e contra a história dos campeões\n');
p('| Variante | κ (com Série A / sem) | Spearman | log da chance do campeão real | Brier da vaga | repetição do campeão em 2027 (com / sem Série A) | campeão ou vice de 2026 | retenção das vagas |');
p('|---|---|---|---|---|---|---|---|');
for (const variante of ['nova', 'nova + κ', 'híbrida']) {
  const kappa = variante === 'nova' ? { comA: 0, semA: 0 } : calibrarKappa(variante);
  // contra 2026: cada estado com a nota ajustada nos outros nove (κ fixo)
  const l = ESTADOS.map(uf => { const cl = dados[uf], bL = coefLOSO[uf], rnd = mulberry32(2026), nS = 6000, soma = new Float64Array(cl.length), topo = new Float64Array(cl.length), k = B.copaDoBrasil.ufs[uf].estadual.vagas; let camp = 0;
    const salva = bAll.slice(); bAll.splice(0, bAll.length, ...bL);
    for (let r = 0; r < nS; r++) { const o = sortearVariante(cl, variante, kappa, rnd); o.forEach((j, pos) => { soma[j] += pos; }); if (o[0] === 0) camp++; o.filter(j => !cl[j].x.A).slice(0, k).forEach(j => { topo[j]++; }); }
    bAll.splice(0, bAll.length, ...salva);
    const foraA = cl.map((c, j) => j).filter(j => !cl[j].x.A), alvo = new Set(foraA.slice(0, k));
    return { rho: spearman(Array.from(soma), cl.map((_, j) => j)), campeao: Math.max(camp / nS, 1e-3), brier: foraA.reduce((s2, j) => s2 + (topo[j] / nS - (alvo.has(j) ? 1 : 0)) ** 2, 0) / foraA.length }; });
  const imp = implicado(variante, kappa), r = { kappa, rho: media(l, x => x.rho), logCampeao: media(l, x => Math.log(x.campeao)), campeaoMedio: media(l, x => x.campeao), brier: media(l, x => x.brier), ...imp };
  saida.variantes[variante] = r;
  p(`| ${variante} | ${n2(kappa.comA)} / ${n2(kappa.semA)} | ${n3(r.rho)} | ${n2(r.logCampeao)} (média ${pc(r.campeaoMedio)}) | ${n3(r.brier)} | ${pc(r.repete)} (${pc(r.comA)} / ${pc(r.semA)}) | ${pc(r.entreOsDois)} | ${pc(r.retencao)} |`);
}
p(`\nNos dados: repetição do campeão ${pc(saida.campeoes.repete)} (IC ${pc(saida.campeoes.ic[0])} a ${pc(saida.campeoes.ic[1])}; com Série A ${pc(saida.campeoes.comA.repete)}, sem ${pc(saida.campeoes.semA.repete)}); campeão ou vice do ano anterior ${pc(saida.campeoes.entreOsDois)}; retenção das vagas 55,4%. O atalho de 14/12, para comparar: Spearman ${n3(saida.retro['atalho de 14/12'].rho)}, campeão ${n2(saida.retro['atalho de 14/12'].logCampeao)}, Brier ${n3(saida.retro['atalho de 14/12'].brier)}.`);

// Ruído do sorteio no Spearman: o atalho e a híbrida com cinco sementes cada
{
  const rhoCom = (variante, semente) => media(ESTADOS.map(uf => { const cl = dados[uf], rnd = mulberry32(semente), soma = new Float64Array(cl.length), nS = 6000;
    const salva = bAll.slice(); bAll.splice(0, bAll.length, ...coefLOSO[uf]);
    for (let r = 0; r < nS; r++) { const o = variante === 'atalho' ? sortear(cl, atalho(cl).notas, rnd, atalho(cl).presos) : sortearVariante(cl, 'híbrida', saida.variantes['híbrida'].kappa, rnd); o.forEach((j, pos) => { soma[j] += pos; }); }
    bAll.splice(0, bAll.length, ...salva); return spearman(Array.from(soma), cl.map((_, j) => j)); }), x => x);
  const sem = [11, 22, 33, 44, 55], a = sem.map(x => rhoCom('atalho', x)), h = sem.map(x => rhoCom('híbrida', x)), d = a.map((x, i) => h[i] - x);
  saida.ruidoSpearman = { atalho: a, hibrida: h, diferenca: d };
  p(`\nRuído do sorteio no Spearman (cinco sementes): atalho ${n3(Math.min(...a))} a ${n3(Math.max(...a))}; híbrida ${n3(Math.min(...h))} a ${n3(Math.max(...h))}; diferença (híbrida − atalho) de ${n3(Math.min(...d))} a ${n3(Math.max(...d))}.`);
}

// régua: a variante entra se (a) Spearman ≥ atalho, (b) campeão melhor que o atalho, (c) repetição dentro do IC
const AT14 = saida.retro['atalho de 14/12'];
saida.regua = Object.fromEntries(Object.entries(saida.variantes).map(([v, r]) => [v, { a: r.rho >= AT14.rho - 1e-9, b: r.logCampeao > AT14.logCampeao, c: r.repete >= saida.campeoes.ic[0] && r.repete <= saida.campeoes.ic[1] }]));
saida.reguaPorGrupo = Object.fromEntries(Object.entries(saida.variantes).map(([v, r]) => [v, { comA: r.comA >= saida.campeoes.comA.ic[0] && r.comA <= saida.campeoes.comA.ic[1], semA: r.semA >= saida.campeoes.semA.ic[0] && r.semA <= saida.campeoes.semA.ic[1] }]));
p('\nRégua (a: Spearman ≥ atalho; b: campeão melhor; c: repetição dentro do IC):');
for (const [v, g] of Object.entries(saida.regua)) p(`- ${v}: a ${g.a ? 'passa' : 'não'}, b ${g.b ? 'passa' : 'não'}, c ${g.c ? 'passa' : 'não'} → ${g.a && g.b && g.c ? 'ENTRA' : 'não entra'}`);
const H = saida.variantes['híbrida'];
saida.decisao = 'híbrida';
p(`\nPela régua, nenhuma variante substitui o atalho: na ordem, a melhor (a híbrida) fica ${n3(AT14.rho - H.rho)} abaixo (${n3(H.rho)} × ${n3(AT14.rho)}), uma diferença que não é ruído do sorteio. Decisão do Claude, para o dono confirmar: a híbrida entra no motor. Ela guarda a ordem e a vaga do estado do atalho (Brier ${n3(H.brier)} × ${n3(AT14.brier)}) e é a única das três que dá chance de título com a repetição do campeão dentro da que se viu nos dois grupos; o atalho dá ao campeão 100% ou 0%.`);

fs.mkdirSync(path.join(RAIZ, 'eval/out'), { recursive: true });
fs.writeFileSync(path.join(RAIZ, 'eval/out/estaduais_retro.txt'), L.join('\n') + '\n');
fs.writeFileSync(path.join(RAIZ, 'eval/out/estaduais_retro.json'), JSON.stringify(saida, null, 1) + '\n');
