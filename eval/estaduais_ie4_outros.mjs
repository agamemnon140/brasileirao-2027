// VERIFICAÇÃO (15/12/2026, 10h18). Dono (10h17): "Pode confirmar que isso funciona para os outros
// estaduais antes de alterar? Times da série d tbm não vão passar da c nos estaduais certo?"
//
//   node eval/estaduais_ie4_outros.mjs
//
// IE4 (eval/paulistas_intensidade.mjs): dentro do estadual o efeito do estado do clube da Série D
// ou sem série entra inteiro; no nacional, pela metade. Aqui, Carioca, Mineiro e Gaúcho de 2022 a
// 2026, vistos da pré-temporada (força de 1º de janeiro, modelo ajustado sem o ano): 20 mil sorteios
// da 1ª fase ("liga") de cada ano; passa ao mata-mata principal (quartas, ou semifinais se não há
// quartas) o mesmo número de clubes que passou de verdade. Grupos: os clubes que não se enfrentam
// na 1ª fase (se formarem grupos iguais); com grupos, os primeiros de cada grupo e, se sobrar vaga,
// os melhores dos demais pelos pontos; sem grupos, os primeiros da tabela. Desempate: vitórias e
// sorteio. Quem passou de verdade: os clubes do mata-mata principal.
//
// RÉGUA, ESCRITA ANTES DE RODAR. IE4 funciona nos outros estaduais se: (1) o total real de clubes
// da Série D ou sem série no mata-mata principal dos três estados em 2022–2026 cair nos 90%
// centrais do sorteado com IE4, e o Brier de "passou ou não" desses clubes não for pior que o de W;
// (2) a R1 em pré-temporada contra W, nos jogos desses três estaduais com clube da D ou sem série,
// não piorar com o IC acima de zero. Reporto também W e o modelo de antes (E3) e cada estado.
// A pergunta 2 (a Série D passa a Série C no estadual?): a força de partida dentro do estadual com
// IE4, por estado e divisão.
import fs from 'node:fs';
import path from 'node:path';
import { sitDe, prever } from './estaduais_rj_mg_rs.mjs';
import { regraR1, linhaR1 } from './lib/metricas.mjs';
import { COL } from './lib/sementes.mjs';
import { Rpre, modelo, ajuste } from './estaduais_simples2.mjs';
import { RAIZ } from './lib/dados.mjs';

const ANOS = [2022, 2023, 2024, 2025, 2026], UF3 = ['RJ', 'MG', 'RS'], DN = ['D', 'N'], NS = 20000;
const W = modelo(true), IE4 = { ...W, ufEst: true };
const MODELOS_ = () => ({ W: Rpre(W), IE4: Rpre(IE4), 'antes (E3)': Object.fromEntries(ANOS.map(a => [a, prever(a, { degN: true }, { preTemporada: true })])) });
let semente; const rnd = () => ((semente = (semente * 1103515245 + 12345) % 2147483648) / 2147483648);

export function torneio(uf, ano, recs) {
  const todos = recs.filter(r => r.jogo.comp === uf), J = todos.filter(r => r.jogo.fase === 'liga');
  const fases = new Set(todos.map(r => r.jogo.fase)), mm = fases.has('quartas') ? 'quartas' : 'semis';
  const real = new Set(todos.filter(r => r.jogo.fase === mm).flatMap(r => [r.jogo.casa, r.jogo.fora]));
  const cl = [...new Set(J.flatMap(r => [r.jogo.casa, r.jogo.fora]))], idx = Object.fromEntries(cl.map((c, i) => [c, i])), K = real.size;
  const op = cl.map(() => new Set()); for (const r of J) { op[idx[r.jogo.casa]].add(r.jogo.fora); op[idx[r.jogo.fora]].add(r.jogo.casa); }
  const chaves = {}; for (const c of cl) { const k = [c, ...cl.filter(d => d !== c && !op[idx[c]].has(d))].sort().join('|'); chaves[k] = k.split('|'); }
  let grupos = Object.values(chaves); const tam = new Set(grupos.map(g => g.length));
  if (grupos.length < 2 || tam.size !== 1 || [...tam][0] < 3 || grupos.flat().length !== cl.length) grupos = null;
  const passam = (p, v) => { const ord = l => [...l].sort((a, b) => p[idx[b]] - p[idx[a]] || v[idx[b]] - v[idx[a]] || rnd() - 0.5);
    if (!grupos) return ord(cl).slice(0, K);
    const porG = Math.floor(K / grupos.length), dentro = grupos.flatMap(g => ord(g).slice(0, porG)), resto = ord(cl.filter(c => !dentro.includes(c)));
    return [...dentro, ...resto.slice(0, K - dentro.length)]; };
  const esp = cl.map(() => 0), pts = cl.map(() => 0);
  for (const r of J) { const h = idx[r.jogo.casa], f = idx[r.jogo.fora]; esp[h] += 3 * r.pH + r.pD; esp[f] += 3 * r.pA + r.pD; const g = r.jogo; if (g.gc > g.gf) pts[h] += 3; else if (g.gc < g.gf) pts[f] += 3; else { pts[h]++; pts[f]++; } }
  const jogos = cl.map(() => 0); for (const r of J) { jogos[idx[r.jogo.casa]]++; jogos[idx[r.jogo.fora]]++; }
  const prob = cl.map(() => 0), dist = [];
  for (let s = 0; s < NS; s++) { const p = cl.map(() => 0), v = cl.map(() => 0);
    for (const r of J) { const u = rnd(), h = idx[r.jogo.casa], f = idx[r.jogo.fora]; if (u < r.pH) { p[h] += 3; v[h]++; } else if (u < r.pH + r.pD) { p[h]++; p[f]++; } else { p[f] += 3; v[f]++; } }
    let n = 0; for (const c of passam(p, v)) { prob[idx[c]]++; if (DN.includes(sitDe(c, ano).div)) n++; } dist.push(n); }
  return { formato: `${mm}, ${K} vagas, ${grupos ? `${grupos.length} grupos` : 'tabela única'}`, clubes: cl.map((c, i) => ({ nome: J.find(r => r.jogo.casa === c || r.jogo.fora === c).jogo[J.find(r => r.jogo.casa === c) ? 'casaNome' : 'foraNome'], div: sitDe(c, ano).div, passou: real.has(c), p: prob[i] / NS, esp: esp[i], pts: pts[i], jogos: jogos[i] })), dist };
}

// os três estaduais (Carioca, Mineiro, Gaúcho) de 2022–2026 sorteados com as previsões R
export function avaliarTres(R) {
  semente = 20271215; const T = {};
  for (const uf of UF3) for (const a of ANOS) T[`${uf} ${a}`] = torneio(uf, a, R[a]);
  const resumo = ufs => { const ks = Object.keys(T).filter(k => ufs.includes(k.split(' ')[0])), dn = ks.flatMap(k => T[k].clubes.filter(x => DN.includes(x.div)));
    const tot = Array.from({ length: NS }, (_, s) => ks.reduce((t, k) => t + T[k].dist[s], 0)).sort((x, y) => x - y);
    const jg = dn.reduce((s, x) => s + x.jogos, 0);
    return { real: dn.filter(x => x.passou).length, esperado: +dn.reduce((s, x) => s + x.p, 0).toFixed(1), faixa90: [tot[Math.floor(0.05 * NS)], tot[Math.floor(0.95 * NS)]], brier: +(dn.reduce((s, x) => s + (x.p - (x.passou ? 1 : 0)) ** 2, 0) / dn.length).toFixed(4), ptsJogo: [+(dn.reduce((s, x) => s + x.esp, 0) / jg).toFixed(2), +(dn.reduce((s, x) => s + x.pts, 0) / jg).toFixed(2)], clubes: dn.length }; };
  const o = { tres: resumo(UF3), ...Object.fromEntries(UF3.map(u => [u, resumo([u])])) };
  o.tres.adequada = o.tres.real >= o.tres.faixa90[0] && o.tres.real <= o.tres.faixa90[1];
  return { o, T };
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(RAIZ, 'eval', 'estaduais_ie4_outros.mjs')) {
const MODELOS = MODELOS_();
const saida = { modelos: {} };
for (const [nome, R] of Object.entries(MODELOS)) {
  const { o, T } = avaliarTres(R);
  saida.modelos[nome] = o; if (nome === 'W') saida.formatos = Object.fromEntries(Object.entries(T).map(([k, t]) => [k, t.formato]));
  console.log(`\n${nome}: D ou sem série no mata-mata principal, 2022–2026, os três: ${o.tres.real} reais; esperado ${o.tres.esperado} (90%: ${o.tres.faixa90.join(' a ')}) → ${o.tres.adequada ? 'adequada' : 'NÃO adequada'} · Brier ${o.tres.brier} · pontos por jogo na 1ª fase: esperado ${o.tres.ptsJogo[0]}, real ${o.tres.ptsJogo[1]}`);
  for (const u of UF3) console.log(`  ${u}: ${o[u].real} reais, esperado ${o[u].esperado} (90%: ${o[u].faixa90.join(' a ')}) · Brier ${o[u].brier} · pontos por jogo ${o[u].ptsJogo[0]} × ${o[u].ptsJogo[1]} reais (${o[u].clubes} clubes-ano)`);
}
console.log(`\nFormatos lidos: ${Object.entries(saida.formatos).map(([k, f]) => `${k}: ${f}`).join(' · ')}`);
const onde = x => UF3.includes(x.jogo.comp) && [x.jogo.casa, x.jogo.fora].some(c => DN.includes(sitDe(c, x.jogo.ano).div));
const r1 = regraR1(MODELOS.IE4, MODELOS.W, onde); saida.r1pre = r1;
console.log('\n' + linhaR1('IE4 × W, pré-temporada, jogos de Carioca, Mineiro e Gaúcho com clube da D ou sem série', r1));
for (const u of UF3) console.log(linhaR1(`   ${u}`, regraR1(MODELOS.IE4, MODELOS.W, x => onde(x) && x.jogo.comp === u)));
const ok = saida.modelos.IE4.tres.adequada && saida.modelos.IE4.tres.brier <= saida.modelos.W.tres.brier && !(r1.agregado.lo > 0);
saida.funciona = ok; console.log(`\nIE4 nos outros estaduais: ${ok ? 'funciona pela régua' : 'NÃO funciona pela régua'}`);

// pergunta 2: força de partida dentro do estadual com IE4 (o ajuste com 2022–2026, os números no ar)
const P = JSON.parse(fs.readFileSync(path.join(RAIZ, 'data/2027/parametros.json'), 'utf8')), f = ajuste(ANOS, W);
console.log('\nForça de partida dentro do estadual com IE4 (estado inteiro para D e sem série):');
saida.forcas = {};
for (const u of ['SP', ...UF3]) { const e = f.b[COL.uf[u]], D = P.degrau.D + e, x = { B: P.degrau.B, C: P.degrau.C, D: +D.toFixed(3), 'D que caiu da C': +(D + P.serieD.rebaixado).toFixed(3), 'sem série': +D.toFixed(3) }; saida.forcas[u] = x;
  console.log(`  ${u}: ${Object.entries(x).map(([k, v]) => `${k} ${v}`).join(' · ')} → a D ${Math.max(x.D, x['D que caiu da C']) < x.C ? 'fica abaixo da C' : 'PASSA a C'} (folga ${(x.C - Math.max(x.D, x['D que caiu da C'])).toFixed(3)})`); }
fs.writeFileSync(path.join(RAIZ, 'eval', 'out', 'estaduais_ie4_outros.json'), JSON.stringify(saida, null, 1) + '\n');
}
