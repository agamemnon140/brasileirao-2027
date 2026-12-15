// VERIFICAÇÃO (15/12/2026, 9h42). Dono (9h41): "explicar um pouco melhor porque a chance de times
// como a Portuguesa qualificarem cai? No último torneio passaram. A expectativa de times da d ou
// abaixo nas quartas do paulista fica adequada nessa calibração?"
//
//   node eval/paulistas_quartas.mjs
//
// Para cada Paulistão A1 de 2022 a 2026: a previsão de pré-temporada de cada jogo da 1ª fase (força
// de 1º de janeiro, nenhum jogo mexe nela), com o modelo ajustado sem aquele ano (2026 com 2022–2025),
// e 20 mil sorteios da 1ª fase com o regulamento do ano (2022–2025: quatro grupos de quatro, cada
// um joga os doze dos outros grupos, passam dois por grupo; 2026: oito rodadas, passam oito).
// Desempate: vitórias e, depois, sorteio (o sorteio não tem gols). Quem passou de verdade sai da
// classificação real da 1ª fase (pontos, vitórias, saldo, gols pró). Dois modelos: W (no ar desde
// 15/12) e o que estava no ar antes (E3, com o degrau paulista).
//
// RÉGUA, ESCRITA ANTES DE RODAR: a expectativa é adequada se o total real de clubes da Série D ou
// sem série nas quartas de 2022–2026 cair dentro dos 90% centrais do total sorteado pelo modelo. A
// comparação entre os dois modelos é pelo Brier de "passou ou não" desses clubes (menor é melhor) e
// pelos pontos esperados contra os reais na 1ª fase.
import fs from 'node:fs';
import path from 'node:path';
import { sitDe, prever } from './estaduais_rj_mg_rs.mjs';
import { Rpre, modelo } from './estaduais_simples2.mjs';
import { RAIZ } from './lib/dados.mjs';

const ANOS = [2022, 2023, 2024, 2025, 2026], NS = 20000, DN = ['D', 'N'];
export const modelos = () => ({ W: Rpre(modelo(true)), 'antes (degrau paulista)': Object.fromEntries(ANOS.map(a => [a, prever(a, { degN: true }, { preTemporada: true })])) });
let semente = 20271215; const rnd = () => ((semente = (semente * 1103515245 + 12345) % 2147483648) / 2147483648);

function temporada(ano, recs) {
  const J = recs.filter(r => r.jogo.comp === 'SP' && r.jogo.sigla === 'A1' && r.jogo.numFase === 1);
  const cl = [...new Set(J.flatMap(r => [r.jogo.casa, r.jogo.fora]))], idx = Object.fromEntries(cl.map((c, i) => [c, i]));
  const porClube = J.length * 2 / cl.length;
  // grupos (2022–2025): os três com quem o clube não joga
  let grupos = null;
  if (porClube === 12) { const op = cl.map(() => new Set()); for (const r of J) { op[idx[r.jogo.casa]].add(r.jogo.fora); op[idx[r.jogo.fora]].add(r.jogo.casa); }
    const g = {}; for (const c of cl) { const k = [c, ...cl.filter(d => d !== c && !op[idx[c]].has(d))].sort().join('|'); g[k] = k.split('|'); } grupos = Object.values(g); if (grupos.length !== 4 || grupos.some(x => x.length !== 4)) throw new Error(`grupos de ${ano}`); }
  const passam = (pts, vit, des) => { const ord = (lista) => [...lista].sort((a, b) => pts[idx[b]] - pts[idx[a]] || vit[idx[b]] - vit[idx[a]] || des[idx[b]] - des[idx[a]]); return grupos ? grupos.flatMap(g => ord(g).slice(0, 2)) : ord(cl).slice(0, 8); };
  // real
  const pts = cl.map(() => 0), vit = cl.map(() => 0), sal = cl.map(() => 0), gp = cl.map(() => 0);
  for (const { jogo: g } of J) { const h = idx[g.casa], f = idx[g.fora]; sal[h] += g.gc - g.gf; sal[f] += g.gf - g.gc; gp[h] += g.gc; gp[f] += g.gf;
    if (g.gc > g.gf) { pts[h] += 3; vit[h]++; } else if (g.gc < g.gf) { pts[f] += 3; vit[f]++; } else { pts[h]++; pts[f]++; } }
  const real = new Set(passam(pts, vit, cl.map((_, i) => sal[i] * 1000 + gp[i])));
  // esperado
  const esp = cl.map(() => 0); for (const r of J) { esp[idx[r.jogo.casa]] += 3 * r.pH + r.pD; esp[idx[r.jogo.fora]] += 3 * r.pA + r.pD; }
  const prob = cl.map(() => 0), dist = [];
  for (let s = 0; s < NS; s++) { const p = cl.map(() => 0), v = cl.map(() => 0);
    for (const r of J) { const u = rnd(), h = idx[r.jogo.casa], f = idx[r.jogo.fora]; if (u < r.pH) { p[h] += 3; v[h]++; } else if (u < r.pH + r.pD) { p[h]++; p[f]++; } else { p[f] += 3; v[f]++; } }
    const q = passam(p, v, cl.map(() => rnd())); let n = 0; for (const c of q) { prob[idx[c]]++; if (DN.includes(sitDe(c, ano).div)) n++; } dist.push(n); }
  return cl.map((c, i) => ({ c, nome: J.find(r => r.jogo.casa === c).jogo.casaNome, div: sitDe(c, ano).div, passou: real.has(c), p: prob[i] / NS, esp: esp[i], pts: pts[i], jogos: porClube })).concat([{ dist }]);
}

export function avaliar(nome, R) {
  semente = 20271215;
  const porAno = Object.fromEntries(ANOS.map(a => [a, temporada(a, R[a])]));
  const dn = ANOS.flatMap(a => porAno[a].filter(x => x.c && DN.includes(x.div)));
  const real = dn.filter(x => x.passou).length, esperado = dn.reduce((s, x) => s + x.p, 0);
  // distribuição do total: soma dos sorteios de cada ano (independentes)
  const tot = Array.from({ length: NS }, (_, s) => ANOS.reduce((t, a) => t + porAno[a].at(-1).dist[s], 0)).sort((x, y) => x - y), q = k => tot[Math.floor(k * NS)];
  const brier = dn.reduce((s, x) => s + (x.p - (x.passou ? 1 : 0)) ** 2, 0) / dn.length;
  const ptsE = dn.reduce((s, x) => s + x.esp, 0), ptsR = dn.reduce((s, x) => s + x.pts, 0), jg = dn.reduce((s, x) => s + x.jogos, 0);
  const out = { real, esperado: +esperado.toFixed(2), faixa90: [q(0.05), q(0.95)], adequada: real >= q(0.05) && real <= q(0.95), brier: +brier.toFixed(4), ptsPorJogo: { esperado: +(ptsE / jg).toFixed(3), real: +(ptsR / jg).toFixed(3) }, clubes: dn.map(x => ({ ano: ANOS.find(a => porAno[a].includes(x)), nome: x.nome, div: x.div, p: +x.p.toFixed(3), passou: x.passou, esp: +x.esp.toFixed(1), pts: x.pts })) };
  console.log(`\n${nome}: clubes da Série D ou sem série nas quartas, 2022–2026: ${real} reais; esperado ${esperado.toFixed(1)} (90%: ${q(0.05)} a ${q(0.95)}) → ${out.adequada ? 'adequada' : 'NÃO adequada'} · Brier ${brier.toFixed(4)} · pontos por jogo na 1ª fase: esperado ${(ptsE / jg).toFixed(2)}, real ${(ptsR / jg).toFixed(2)}`);
  for (const a of ANOS) { const xs = porAno[a].filter(x => x.c && DN.includes(x.div)); console.log(`  ${a}: ${xs.map(x => `${x.nome} (${x.div}) ${(100 * x.p).toFixed(0)}%${x.passou ? ' ✔' : ''}`).join(' · ')}`); }
  return out;
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(RAIZ, 'eval', 'paulistas_quartas.mjs')) {
  const saida = {};
  for (const [nome, R] of Object.entries(modelos())) saida[nome] = avaliar(nome, R);
  fs.writeFileSync(path.join(RAIZ, 'eval', 'out', 'paulistas_quartas.json'), JSON.stringify(saida, null, 1) + '\n');
}
