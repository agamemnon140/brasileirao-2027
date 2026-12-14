// O ELÁSTICO: POR QUE APARECEU NO DIAGNÓSTICO E SUMIU NA RÉGUA, E O ELÁSTICO DENTRO DO JOGO (14/12/2026)
//
//   node eval/volta_elastico.mjs        (um ou dois minutos; grava eval/out/volta_elastico.txt e .json)
//
// Pergunta do dono (13h53): "quero insistir no elástico. Não entendi porque ele apareceu no
// estudo mas sumiu na simulação". Tudo aqui é posterior aos dois estudos anteriores
// (eval/volta_mata_mata.mjs, eval/volta_candidatas.mjs) e está rotulado assim.
//
// 1. Por que sumiu. Três leituras, nas voltas com o agregado desequilibrado (s ≥ 1):
//    a. ano a ano: o efeito existe em todos os anos ou só em alguns?
//    b. formato: para onde vai a chance que o líder perde — pênaltis ou virada? Um bônus fixo de
//       gols para quem está atrás manda a chance para os dois.
//    c. poder: o ganho de Brier que o elástico teria se conhecêssemos o tamanho certo (ajuste com
//       os cinco anos, medido nos mesmos cinco anos). Se nem isso fecha o intervalo, a régua não
//       tem como ver o efeito com 600 confrontos.
// 2. O elástico dentro do jogo (D). A volta em 18 blocos de 5 minutos. Em cada bloco, pelo
//    agregado naquele momento (não no apito inicial):
//      quem está atrás     gols × e^(a·t)
//      quem está na frente gols × e^(b·t)
//      agregado empatado   os dois × e^(−c·t)
//    t = fração do jogo já jogada (o efeito cresce até o fim; forma fixada antes de ajustar). Os
//    λ de cada lado são os do motor de hoje. Um gol muda o estado: quem empata o agregado deixa de
//    se lançar. a, b e c pela verossimilhança dos placares das voltas nos anos de treino (cada
//    ano com os outros; 2026 com 2022–2025). Sem a = b = c = 0, é o Poisson de hoje.
//    A previsão de D não mexe na atualização da força (fica como a de hoje); as medidas comparam
//    D com o mesmo cálculo em a = b = c = 0.
//    Medidas pela régua R1: Brier de cada volta (vitória, empate, derrota), do desfecho do
//    confronto na volta e do confronto inteiro antes da ida. D contra hoje e B+D contra B (a ida
//    × e^κ de eval/volta_candidatas.mjs).
// REGRA, escrita antes de rodar a parte 2: D se decide pela R1 no desfecho do confronto na volta;
// B+D pela R1 no confronto inteiro contra B.
import fs from 'node:fs';
import path from 'node:path';
import { RAIZ } from './lib/dados.mjs';
import { ANOS_ESCOLHA, ANO_CONFIRMA, regraR1, linhaR1, ic, media } from './lib/metricas.mjs';
import { preverMotor, confrontosDe, daCopa, chaveJ, pmf, lpt } from './lib/idavolta.mjs';

const L = [], p = s => { L.push(s); console.log(s); }, saida = {};
const TODOS = [...ANOS_ESCOLHA, ANO_CONFIRMA], treinoDe = a => (a === ANO_CONFIRMA ? ANOS_ESCOLHA : ANOS_ESCOLHA.filter(x => x !== a));
const sn = (x, d = 1) => (x >= 0 ? '+' : '−') + Math.abs(x).toFixed(d), pc = x => (100 * x).toFixed(1), f4 = x => sn(x, 4);
const S = (v, f) => v.reduce((a, x) => a + f(x), 0);

// ---------------------------------------------------------------- base e confrontos
const base = Object.fromEntries(TODOS.map(a => [a, preverMotor(a)]));
const { confrontos } = confrontosDe(TODOS.flatMap(a => base[a]));
const idaK = new Set(confrontos.map(c => chaveJ(c.ida.jogo)));
// cada volta: λ do mandante e do visitante, vantagem do mandante no agregado antes do jogo, placar
const V = confrontos.map(c => ({ ano: c.volta.jogo.ano, comp: c.volta.jogo.comp, c, sH: c.ida.jogo.gf - c.ida.jogo.gc, lH: c.volta.lC, lA: c.volta.lF, x: c.volta.jogo.gc, y: c.volta.jogo.gf }));
for (const v of V) { v.s = Math.abs(v.sH); v.liderCasa = v.sH >= 0; /* no agregado empatado, pelo mandante da volta */ v.lL = v.liderCasa ? v.lH : v.lA; v.lT = v.liderCasa ? v.lA : v.lH; v.gL = v.liderCasa ? v.x : v.y; v.gT = v.liderCasa ? v.y : v.x;
  v.real = v.gL - v.gT + v.s > 0 ? 'L' : v.gL - v.gT + v.s === 0 ? 'P' : 'T'; }
const desb = V.filter(v => v.s > 0);
p('O ELÁSTICO: POR QUE APARECEU NO DIAGNÓSTICO E SUMIU NA RÉGUA\n');

// ---------------------------------------------------------------- 1a. ano a ano
p('1a. Ano a ano, voltas com o agregado desequilibrado (previsto→real; z dos gols de quem está atrás):');
saida.anoAAno = {};
for (const a of TODOS) { const k = desb.filter(v => v.ano === a), n = k.length, ET = S(k, v => v.lT), OT = S(k, v => v.gT), EL = S(k, v => v.lL), OL = S(k, v => v.gL);
  const q = k.map(v => lpt(v.lL, v.lT, v.s)), pr = c => S(q, x => x['p' + c]) / n, re = c => k.filter(v => v.real === c).length / n;
  saida.anoAAno[a] = { n, atras: +(OT / ET).toFixed(3), lider: +(OL / EL).toFixed(3), L: [pr('L'), re('L')], P: [pr('P'), re('P')], T: [pr('T'), re('T')] };
  p(`  ${a}: n=${String(n).padStart(3)} · gols de quem está atrás ×${(OT / ET).toFixed(2)} (z ${sn((OT - ET) / Math.sqrt(ET))}) · de quem lidera ×${(OL / EL).toFixed(2)} · líder passa sem pênaltis ${pc(pr('L'))}→${pc(re('L'))} · pênaltis ${pc(pr('P'))}→${pc(re('P'))} · virada ${pc(pr('T'))}→${pc(re('T'))}`); }
{ const r = TODOS.map(a => saida.anoAAno[a].atras), w = TODOS.map(a => S(desb.filter(v => v.ano === a), v => v.lT)), m = S(desb, v => v.gT) / S(desb, v => v.lT);
  const Q = TODOS.reduce((s, a, i) => s + w[i] * (r[i] - m) ** 2 / m, 0);
  saida.heterogeneidadeAnos = +Q.toFixed(2); p(`  os cinco anos diferem entre si nos gols de quem está atrás? Q = ${Q.toFixed(1)} (qui-quadrado com 4 graus, limite 9,49)`); }

// ---------------------------------------------------------------- 1b. formato
// C1 com o tamanho dos cinco anos (×β1 em quem está atrás), aplicado por fora do replay
const b1 = Math.log(S(desb, v => v.gT) / S(desb, v => v.lT));
p(`\n1b. Formato: o bônus de gols de quem está atrás com o tamanho dos cinco anos (×${Math.exp(b1).toFixed(2)}), previsto→real:`);
saida.formato = {};
for (const f of ['1', '2']) { const k = desb.filter(v => String(Math.min(v.s, 3)) === f), n = k.length, re = c => k.filter(v => v.real === c).length / n;
  const h = k.map(v => lpt(v.lL, v.lT, v.s)), c1 = k.map(v => lpt(v.lL, v.lT * Math.exp(b1), v.s)), pr = (q, c) => S(q, x => x['p' + c]) / n;
  saida.formato[f] = { hoje: ['L', 'P', 'T'].map(c => +pr(h, c).toFixed(3)), comBonus: ['L', 'P', 'T'].map(c => +pr(c1, c).toFixed(3)), real: ['L', 'P', 'T'].map(c => +re(c).toFixed(3)) };
  p(`  líder por ${f} (n=${n}): passa sem pênaltis hoje ${pc(pr(h, 'L'))} · com bônus ${pc(pr(c1, 'L'))} · real ${pc(re('L'))} | pênaltis ${pc(pr(h, 'P'))} · ${pc(pr(c1, 'P'))} · ${pc(re('P'))} | virada ${pc(pr(h, 'T'))} · ${pc(pr(c1, 'T'))} · ${pc(re('T'))}`); }

// ---------------------------------------------------------------- o elástico dentro do jogo
const N = 18, G = 11;
// distribuição do placar final da volta (x do mandante, y do visitante), dado o agregado sH do mandante antes do jogo
function blocos(lH, lA, sH, par) {
  const { a = 0, b = 0, c = 0 } = par || {};
  let P = new Float64Array(G * G); P[0] = 1;
  const p3 = u => { const e = Math.exp(-u); return [e, u * e, 1 - e - u * e]; }; // 0, 1, 2+ gols em 5 minutos
  for (let k = 0; k < N; k++) {
    const t = (k + 0.5) / N, Q = new Float64Array(G * G);
    for (let x = 0; x < G; x++) for (let y = 0; y < G; y++) {
      const pr = P[x * G + y]; if (pr < 1e-12) continue;
      const D = sH + x - y; let mh = 0, ma = 0;
      if (D < 0) { mh = a * t; ma = b * t; } else if (D > 0) { ma = a * t; mh = b * t; } else { mh = ma = -c * t; }
      const ph = p3(lH / N * Math.exp(mh)), pa = p3(lA / N * Math.exp(ma));
      for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) Q[Math.min(G - 1, x + i) * G + Math.min(G - 1, y + j)] += pr * ph[i] * pa[j];
    }
    P = Q;
  }
  return P;
}
// conferência: sem parâmetros, os blocos reproduzem o Poisson de hoje
{ const lH = 1.6, lA = 0.9, P = blocos(lH, lA, 0, null), a = pmf(lH), b = pmf(lA); let m = 0; for (let x = 0; x < 6; x++) for (let y = 0; y < 6; y++) m = Math.max(m, Math.abs(P[x * G + y] - a[x] * b[y]));
  if (m > 2e-3) throw new Error('elastico: blocos sem parâmetros não batem com o Poisson (' + m + ')'); saida.conferenciaBlocos = +m.toExponential(2); }
const resumoBlocos = (P, sH) => { let h = 0, d = 0, a = 0, pa = 0, pp = 0, pb = 0;
  for (let x = 0; x < G; x++) for (let y = 0; y < G; y++) { const q = P[x * G + y]; if (x > y) h += q; else if (x === y) d += q; else a += q; const t = sH + x - y; if (t > 0) pa += q; else if (t === 0) pp += q; else pb += q; }
  return { pH: h, pD: d, pA: a, casa: pa, pen: pp, fora: pb }; };
const logv = (k, par) => S(k, v => Math.log(Math.max(1e-12, blocos(v.lH, v.lA, v.sH, par)[Math.min(G - 1, v.x) * G + Math.min(G - 1, v.y)])));
// busca por coordenadas, passos que caem pela metade
function ajustarD(k, nomes = ['a', 'b', 'c']) {
  let par = { a: 0, b: 0, c: 0 }, best = logv(k, par), passo = 0.4;
  while (passo > 0.02) { let melhorou = false;
    for (const nome of nomes) for (const sg of [1, -1]) { const t = { ...par, [nome]: par[nome] + sg * passo }, l = logv(k, t); if (l > best + 1e-9) { best = l; par = t; melhorou = true; } }
    if (!melhorou) passo /= 2; }
  return { ...par, logv: best, ganho: best - logv(k, null) };
}

// ---------------------------------------------------------------- 1c. poder: o melhor caso, dentro da amostra
p('\n1c. O melhor caso: ajuste com os cinco anos, medido nos mesmos cinco anos (desfecho do confronto na volta; Brier, negativo = melhor):');
const brier3 = (q, o) => (q[0] - (o === 0)) ** 2 + (q[1] - (o === 1)) ** 2 + (q[2] - (o === 2)) ** 2, oc = v => (v.real === 'L' ? 0 : v.real === 'P' ? 1 : 2);
const DT = ajustarD(V);
saida.melhorCaso = {};
for (const [rot, q] of [['C1, bônus fixo de quem está atrás', v => { const r = lpt(v.lL, v.s ? v.lT * Math.exp(b1) : v.lT, v.s); return [r.pL, r.pP, r.pT]; }],
  ['D, elástico dentro do jogo', v => { const r = resumoBlocos(blocos(v.lH, v.lA, v.sH, DT), v.sH), lc = v.sH >= 0; return lc ? [r.casa, r.pen, r.fora] : [r.fora, r.pen, r.casa]; }]]) {
  const d = V.map(v => { const h = lpt(v.lL, v.lT, v.s); return brier3(q(v), oc(v)) - brier3([h.pL, h.pP, h.pT], oc(v)); }), r = ic(d);
  saida.melhorCaso[rot] = r; p(`  ${rot}: ${f4(r.media)} [${f4(r.lo)}; ${f4(r.hi)}] em ${r.n} voltas (Brier de hoje ${media(V.map(v => { const h = lpt(v.lL, v.lT, v.s); return brier3([h.pL, h.pP, h.pT], oc(v)); })).toFixed(4)})`); }
p(`  D com os cinco anos: quem está atrás ×e^(${DT.a.toFixed(2)}·t), quem lidera ×e^(${DT.b.toFixed(2)}·t), agregado empatado ×e^(−${DT.c.toFixed(2)}·t); no fim do jogo ×${Math.exp(DT.a).toFixed(2)}, ×${Math.exp(DT.b).toFixed(2)}, ×${Math.exp(-DT.c).toFixed(2)}; log-verossimilhança +${DT.ganho.toFixed(1)}`);
saida.D_todos = DT;

// ---------------------------------------------------------------- 2. D fora da amostra, pela régua
const parD = Object.fromEntries(TODOS.map(a => [a, ajustarD(V.filter(v => treinoDe(a).includes(v.ano)))]));
// D1 (escrita depois de ver D, 14h05): só o parâmetro de quem está atrás; b = c = 0. Se render o
// mesmo que D, fica a mais simples.
const parD1 = Object.fromEntries(TODOS.map(a => [a, ajustarD(V.filter(v => treinoDe(a).includes(v.ano)), ['a'])])), D1T = ajustarD(V, ['a']);
saida.parD1 = parD1; saida.D1_todos = D1T;
p('\n2. O elástico dentro do jogo (D), cada ano com os outros:');
p(`  D1, só quem está atrás: ${TODOS.map(a => `${a} ×e^(${parD1[a].a.toFixed(2)}·t)`).join(' · ')} · 2022–2026 ×e^(${D1T.a.toFixed(2)}·t), no fim ×${Math.exp(D1T.a).toFixed(2)}, log-verossimilhança +${D1T.ganho.toFixed(1)} (D: +${DT.ganho.toFixed(1)})`);
for (const a of TODOS) { const q = parD[a]; p(`  ${a}: atrás ×e^(${q.a.toFixed(2)}·t), lidera ×e^(${q.b.toFixed(2)}·t), empatado ×e^(−${q.c.toFixed(2)}·t) · no fim ×${Math.exp(q.a).toFixed(2)} / ×${Math.exp(q.b).toFixed(2)} / ×${Math.exp(-q.c).toFixed(2)} · log-verossimilhança no treino +${q.ganho.toFixed(1)}`); }
saida.parD = parD;

// B: a ida × e^κ, κ ajustado nos anos de treino (como em eval/volta_candidatas.mjs), no replay
const kappaDe = a => { const cs = confrontos.filter(c => treinoDe(a).includes(c.volta.jogo.ano)); return Math.log(S(cs, c => c.ida.jogo.gc + c.ida.jogo.gf) / S(cs, c => c.ida.lC + c.ida.lF)); };
const mexerB = k => (g, c) => (idaK.has(chaveJ(g)) ? { ...c, total: c.total * Math.exp(k) } : c);
const RB = Object.fromEntries(TODOS.map(a => [a, preverMotor(a, { mexer: mexerB(kappaDe(a)) })]));
const SI = Object.fromEntries(TODOS.map(a => [a, new Map(preverMotor(a, { semAtualizar: g => idaK.has(chaveJ(g)) }).filter(daCopa).map(r => [chaveJ(r.jogo), r]))]));

// registros para a régua: jogo (vitória, empate, derrota), desfecho na volta, confronto inteiro
const reg = (q, real) => ({ pH: q[0], pD: q[1], pA: q[2], gc: real > 0 ? 1 : 0, gf: real < 0 ? 1 : 0 });
function medidas(R, parDe) {
  const jogo = {}, volta = {}, inteiro = {};
  for (const a of TODOS) { const porK = new Map(R[a].map(r => [chaveJ(r.jogo), r])), par = parDe(a); jogo[a] = []; volta[a] = []; inteiro[a] = [];
    for (const c of confrontos.filter(x => x.volta.jogo.ano === a)) {
      const vr = porK.get(chaveJ(c.volta.jogo)), ir = porK.get(chaveJ(c.ida.jogo)), sH = c.ida.jogo.gf - c.ida.jogo.gc, x = c.volta.jogo.gc, y = c.volta.jogo.gf;
      const r = resumoBlocos(blocos(vr.lC, vr.lF, sH, par), sH);
      jogo[a].push({ pH: r.pH, pD: r.pD, pA: r.pA, gc: x, gf: y });
      const lc = sH >= 0, real = sH + x - y; volta[a].push(reg(lc ? [r.casa, r.pen, r.fora] : [r.fora, r.pen, r.casa], lc ? real : -real));
      // antes da ida: placar da ida em Poisson; a volta, sem a ida na força, em cada placar possível
      const q = SI[a].get(chaveJ(c.volta.jogo)), pB = pmf(ir.lC, 12), pA = pmf(ir.lF, 12), ds = {};
      for (let i = 0; i <= 12; i++) for (let j = 0; j <= 12; j++) ds[i - j] = (ds[i - j] || 0) + pA[i] * pB[j];
      let PA = 0, PP = 0, PB = 0;
      for (const [k, w] of Object.entries(ds)) { if (w < 1e-7) continue; const o = resumoBlocos(blocos(q.lC, q.lF, Number(k), par), Number(k)); PA += w * o.casa; PP += w * o.pen; PB += w * o.fora; }
      const t = PA + PP + PB; inteiro[a].push(reg([PA / t, PP / t, PB / t], (c.ida.jogo.gf + x) - (c.ida.jogo.gc + y)));
    } }
  return { jogo, volta, inteiro };
}
const M = { hoje: medidas(base, () => null), D: medidas(base, a => parD[a]), B: medidas(RB, () => null), 'B+D': medidas(RB, a => parD[a]), D1: medidas(base, a => parD1[a]), 'B+D1': medidas(RB, a => parD1[a]) };

p('\nCalibração, previsto→real, 2022–2026:');
saida.calibracao = {};
for (const [nome, m] of Object.entries(M)) {
  const vs = TODOS.flatMap(a => m.volta[a]), it = TODOS.flatMap(a => m.inteiro[a]);
  const ordem = TODOS.flatMap(a => confrontos.filter(x => x.volta.jogo.ano === a).map(c => Math.abs(c.ida.jogo.gf - c.ida.jogo.gc)));
  const por = s => { const k = vs.filter((_, i) => ordem[i] === s), n = k.length; return { passa: [S(k, r => r.pH + r.pD / 2) / n, S(k, r => (r.gc ? 1 : r.gf ? 0 : 0.5)) / n], pen: [S(k, r => r.pD) / n, k.filter(r => !r.gc && !r.gf).length / n], virada: [S(k, r => r.pA) / n, k.filter(r => r.gf).length / n] }; };
  const o = { 1: por(1), 2: por(2), inteiroPen: [S(it, r => r.pD) / it.length, it.filter(r => !r.gc && !r.gf).length / it.length] }; saida.calibracao[nome] = o;
  const par = ([a, b]) => `${pc(a)}→${pc(b)}%`;
  p(`  ${nome.padEnd(5)} líder por 1: passa ${par(o[1].passa)}, pênaltis ${par(o[1].pen)}, virada ${par(o[1].virada)} · por 2: passa ${par(o[2].passa)}, pênaltis ${par(o[2].pen)}, virada ${par(o[2].virada)} · confronto inteiro: pênaltis ${par(o.inteiroPen)}`);
}

p('\nRégua R1 (Brier; negativo = melhor):');
saida.regua = {};
for (const [nome, cand, b0] of [['D contra hoje', M.D, M.hoje], ['B+D contra B', M['B+D'], M.B], ['B+D contra hoje', M['B+D'], M.hoje], ['D1 contra hoje', M.D1, M.hoje], ['B+D1 contra B', M['B+D1'], M.B], ['B+D1 contra hoje', M['B+D1'], M.hoje], ['D1 contra D', M.D1, M.D]]) { const o = (saida.regua[nome] = {});
  for (const [rot, k] of [['voltas, jogo', 'jogo'], ['desfecho na volta', 'volta'], ['confronto inteiro', 'inteiro']]) { const r = regraR1(cand[k], b0[k]); o[rot] = { adota: r.adota, agregado: r.agregado, melhoram: r.melhoram, confirma: r.confirma, eceBase: r.eceBase, eceCand: r.eceCand }; p(`  ${nome.padEnd(16)} ` + linhaR1(rot.padEnd(18), r)); } }
const v = saida.veredito = { D: saida.regua['D contra hoje']['desfecho na volta'].adota, 'B+D sobre B': saida.regua['B+D contra B']['confronto inteiro'].adota };
p(`\n→ pela regra: D ${v.D ? 'PASSA' : 'não passa'} · B+D sobre B ${v['B+D sobre B'] ? 'PASSA' : 'não passa'}`);

fs.writeFileSync(path.join(RAIZ, 'eval/out/volta_elastico.txt'), L.join('\n') + '\n');
fs.writeFileSync(path.join(RAIZ, 'eval/out/volta_elastico.json'), JSON.stringify(saida, (k, x) => (typeof x === 'number' ? +x.toFixed(5) : x), 1) + '\n');
