// O JOGO DE IDA E O DE VOLTA: DUAS CANDIDATAS E O BRIER (14/12/2026)
//
//   node eval/volta_candidatas.mjs        (cerca de um minuto; grava eval/out/volta_candidatas.txt e .json)
//
// Pedido do dono (13h42), depois de eval/volta_mata_mata.mjs: simular as duas correções e medir
// o Brier nesses jogos.
//   B  ida travada: no jogo de ida de um confronto de ida e volta, os gols esperados dos dois
//      lados × e^κ. κ = log(gols reais ÷ gols previstos) nas idas dos anos de treino.
//   C  efeito elástico na volta: com o agregado desequilibrado depois da ida real (s = 1, 2 ou 3+
//      gols), os gols esperados de quem está atrás × e^βT(s) e os de quem lidera × e^βL(s).
//      βT e βL = log(reais ÷ previstos) nas voltas dos anos de treino, por faixa, sem sinal
//      imposto: a hipótese do dono é βT > 0 (quem persegue marca mais) e βL < 0 (sofre menos).
//   B+C  as duas. κ e β ajustados cada um sobre o motor de hoje (não um sobre o outro).
//   E  (extra, da seção 4 do estudo anterior; sem ajuste) a ida com meio peso na atualização da
//      força: o placar de um jogo de estudo informa menos.
// Ajuste: cada ano de 2022 a 2025 com os outros três; 2026 com 2022–2025 (como a régua pede). Os
// λ de treino são as previsões fora da amostra do motor de hoje; os coeficientes de partida
// delas viram de anos que incluem o ano previsto, como em todos os estudos (efeito desprezível
// num quociente de gols).
// As correções entram no replay (eval/lib/idavolta.mjs, opção mexer): mudam a previsão e a
// atualização da força pelo placar, como fariam no app.
//
// Medidas, contra o motor de hoje, pela régua R1 (2022–2025 com intervalo, anos, 2026, porteira):
//   jogo   Brier de vitória, empate e derrota em cada jogo: idas, voltas, todos os jogos do ano
//   volta  Brier do desfecho do confronto na volta, dado o placar real da ida: quem liderava
//          passa, pênaltis, quem estava atrás passa
//   inteiro  Brier do confronto previsto antes da ida: um passa, pênaltis, o outro passa. A ida
//          com a força da véspera; a volta sem a ida na força, com o elástico em cada placar
//          possível da ida (é como o app projeta uma copa)
// DEPOIS DE VER O RESULTADO (14/12, 14h): C, com seis parâmetros, muda muito de um ano de treino
// para outro e piora 2022–2025. Acrescentadas, rotuladas como posteriores, C1 (um parâmetro só:
// quem está atrás, qualquer que seja a desvantagem, × e^β1; quem lidera sem ajuste) e B+C1, com a
// mesma regra de C e de B+C.
// REGRA, escrita antes de rodar. B se decide pela R1 no Brier dos jogos de ida; C pela R1 no
// desfecho na volta; B+C pela R1 no confronto inteiro. Qualquer uma precisa ainda não piorar
// todos os jogos do ano (porteira e a média de 2022–2025 ≤ 0). E é leitura.
import fs from 'node:fs';
import path from 'node:path';
import { RAIZ } from './lib/dados.mjs';
import { ANOS_ESCOLHA, ANO_CONFIRMA, regraR1, linhaR1, media } from './lib/metricas.mjs';
import { preverMotor, confrontosDe, daCopa, chaveJ, pmf, lpt } from './lib/idavolta.mjs';

const L = [], p = s => { L.push(s); console.log(s); }, saida = { parametros: {}, regua: {}, calibracao: {} };
const TODOS = [...ANOS_ESCOLHA, ANO_CONFIRMA], treinoDe = a => (a === ANO_CONFIRMA ? ANOS_ESCOLHA : ANOS_ESCOLHA.filter(x => x !== a));
const sn = (x, d = 1) => (x >= 0 ? '+' : '−') + Math.abs(x).toFixed(d), pc = x => (100 * x).toFixed(1), FX = ['1', '2', '3+'], fx = s => (s >= 3 ? '3+' : String(s));

// ---------------------------------------------------------------- o motor de hoje e os confrontos
const base = Object.fromEntries(TODOS.map(a => [a, preverMotor(a)]));
const { confrontos } = confrontosDe(TODOS.flatMap(a => base[a]));
const papel = new Map(), idaK = new Set(), voltaK = new Set();
for (const c of confrontos) { const k1 = chaveJ(c.ida.jogo), k2 = chaveJ(c.volta.jogo), vA = c.ida.jogo.gf - c.ida.jogo.gc; idaK.add(k1); voltaK.add(k2);
  papel.set(k1, { tipo: 'ida' }); papel.set(k2, { tipo: 'volta', s: Math.abs(vA), liderCasa: vA > 0 }); }
const ehIda = r => idaK.has(chaveJ(r.jogo)), ehVolta = r => voltaK.has(chaveJ(r.jogo));
p('O JOGO DE IDA E O DE VOLTA: DUAS CANDIDATAS E O BRIER\n');
p(`${confrontos.length} confrontos de ida e volta, 2022–2026; ${TODOS.reduce((a, x) => a + base[x].length, 0)} jogos no ano (Séries, Copa do Brasil, Paulistão, Libertadores, Sul-Americana).\n`);

// ---------------------------------------------------------------- ajuste
function ajustar(anos) {
  const cs = confrontos.filter(c => anos.includes(c.volta.jogo.ano)), S = (v, f) => v.reduce((a, x) => a + f(x), 0);
  const kappa = Math.log(S(cs, c => c.ida.jogo.gc + c.ida.jogo.gf) / S(cs, c => c.ida.lC + c.ida.lF));
  const beta = {};
  for (const f of FX) { const k = cs.map(c => ({ c, i: papel.get(chaveJ(c.volta.jogo)) })).filter(({ i }) => i.s > 0 && fx(i.s) === f);
    const lado = (lider, g) => S(k, ({ c, i }) => { const casaEh = i.liderCasa === lider; return g ? (casaEh ? c.volta.jogo.gc : c.volta.jogo.gf) : (casaEh ? c.volta.lC : c.volta.lF); });
    beta[f] = { T: Math.log(lado(false, true) / lado(false, false)), L: Math.log(lado(true, true) / lado(true, false)), n: k.length }; }
  const k1 = cs.map(c => ({ c, i: papel.get(chaveJ(c.volta.jogo)) })).filter(({ i }) => i.s > 0), atras = (g, c, i) => (i.liderCasa ? (g ? c.volta.jogo.gf : c.volta.lF) : (g ? c.volta.jogo.gc : c.volta.lC));
  const b1 = Math.log(S(k1, ({ c, i }) => atras(true, c, i)) / S(k1, ({ c, i }) => atras(false, c, i)));
  return { kappa, beta, beta1: Object.fromEntries(FX.map(f => [f, { T: b1, L: 0, n: k1.length }])) };
}
const PAR = Object.fromEntries(TODOS.map(a => [a, ajustar(treinoDe(a))])), PAR_TODOS = ajustar(TODOS), parDe = (cand, a) => (cand && cand.um ? { ...PAR[a], beta: PAR[a].beta1 } : PAR[a]);
const fmtPar = q => `κ ${sn(q.kappa, 3)} (gols da ida ×${Math.exp(q.kappa).toFixed(2)}) · ` + FX.map(f => `por ${f}: quem persegue ×${Math.exp(q.beta[f].T).toFixed(2)}, quem lidera ×${Math.exp(q.beta[f].L).toFixed(2)} (n ${q.beta[f].n})`).join(' · ');
p('Parâmetros ajustados:');
for (const a of TODOS) p(`  ${a} (treino ${treinoDe(a).join(', ')}): ${fmtPar(PAR[a])}`);
p(`  2022–2026 (o que iria ao motor): ${fmtPar(PAR_TODOS)}`);
p('  C1, quem está atrás em qualquer desvantagem: ' + [...TODOS.map(a => [a, PAR[a]]), ['2022–2026', PAR_TODOS]].map(([a, q]) => `${a} ×${Math.exp(q.beta1['1'].T).toFixed(2)}`).join(' · '));
saida.parametros = Object.fromEntries([...TODOS.map(a => [a, PAR[a]]), ['2022-2026', PAR_TODOS]].map(([k, q]) => [k, { kappa: +q.kappa.toFixed(4), beta: Object.fromEntries(FX.map(f => [f, { T: +q.beta[f].T.toFixed(4), L: +q.beta[f].L.toFixed(4), n: q.beta[f].n }])) }]));

// ---------------------------------------------------------------- as candidatas no replay
const mexerDe = (cand, q) => (g, c) => {
  const i = papel.get(chaveJ(g)); if (!i) return c;
  let ec = 0, ef = 0, mw = 1;
  if (i.tipo === 'ida') { if (cand.b) { ec += q.kappa; ef += q.kappa; } if (cand.e) mw = 0.5; }
  if (i.tipo === 'volta' && cand.c && i.s > 0) { const b = q.beta[fx(i.s)]; if (i.liderCasa) { ec += b.L; ef += b.T; } else { ec += b.T; ef += b.L; } }
  if (!ec && !ef && mw === 1) return c;
  const mc = c.total * c.pesoCasa * Math.exp(ec), mf = c.total * (1 - c.pesoCasa) * Math.exp(ef), o = { ...c, total: mc + mf, pesoCasa: mc / (mc + mf) };
  if (mw !== 1) { const w = c.w ?? 1; o.w = w * mw; o.wCasa = (c.wCasa ?? w) * mw; o.wFora = (c.wFora ?? w) * mw; }
  return o;
};
const CANDS = { B: { b: true }, C: { c: true }, 'B+C': { b: true, c: true }, E: { e: true }, C1: { c: true, um: true }, 'B+C1': { b: true, c: true, um: true } };
const rodar = cand => Object.fromEntries(TODOS.map(a => [a, cand ? preverMotor(a, { mexer: mexerDe(cand, parDe(cand, a)) }) : base[a]]));
const semIda = cand => Object.fromEntries(TODOS.map(a => [a, new Map(preverMotor(a, { semAtualizar: g => idaK.has(chaveJ(g)), mexer: cand ? mexerDe({ b: cand.b }, parDe(cand, a)) : null }).filter(daCopa).map(r => [chaveJ(r.jogo), r]))]));

// desfecho do confronto como registro de três classes, para a régua: (1,0) passa o primeiro lado, (0,0) pênaltis, (0,1) o outro
const reg = (q, real) => ({ pH: q[0], pD: q[1], pA: q[2], gc: real > 0 ? 1 : 0, gf: real < 0 ? 1 : 0 });
// na volta, dado o placar real da ida, pelo lado de quem lidera (no empate, do mandante da volta)
function naVolta(R) {
  return Object.fromEntries(TODOS.map(a => { const porK = new Map(R[a].filter(ehVolta).map(r => [chaveJ(r.jogo), r]));
    return [a, confrontos.filter(c => c.volta.jogo.ano === a).map(c => { const r = porK.get(chaveJ(c.volta.jogo)), i = papel.get(chaveJ(c.volta.jogo)), lc = i.s === 0 || i.liderCasa;
      const lL = lc ? r.lC : r.lF, lT = lc ? r.lF : r.lC, gL = lc ? r.jogo.gc : r.jogo.gf, gT = lc ? r.jogo.gf : r.jogo.gc, q = lpt(lL, lT, i.s);
      return { ...reg([q.pL, q.pP, q.pT], gL - gT + i.s), s: i.s, comp: c.volta.jogo.comp }; })]; }));
}
// antes da ida: o placar da ida em Poisson, e a volta em cada placar possível
function inteiro(R, SI, qDe) {
  return Object.fromEntries(TODOS.map(a => { const q = qDe ? qDe(a) : null, porK = new Map(R[a].filter(ehIda).map(r => [chaveJ(r.jogo), r]));
    return [a, confrontos.filter(c => c.volta.jogo.ano === a).map(c => {
      const ida = porK.get(chaveJ(c.ida.jogo)), v = SI[a].get(chaveJ(c.volta.jogo)), pB = pmf(ida.lC, 12), pA = pmf(ida.lF, 12), ds = {};
      for (let x = 0; x <= 12; x++) for (let y = 0; y <= 12; y++) ds[x - y] = (ds[x - y] || 0) + pA[x] * pB[y];
      let PA = 0, PP = 0, PB = 0;
      for (const [k, w] of Object.entries(ds)) { const s = Number(k); let lA = v.lC, lB = v.lF;
        if (q && s !== 0) { const b = q.beta[fx(Math.abs(s))]; if (s > 0) { lA *= Math.exp(b.L); lB *= Math.exp(b.T); } else { lA *= Math.exp(b.T); lB *= Math.exp(b.L); } }
        const o = lpt(lA, lB, s); PA += w * o.pL; PP += w * o.pP; PB += w * o.pT; }
      const t = PA + PP + PB, gA = c.ida.jogo.gf + c.volta.jogo.gc, gB = c.ida.jogo.gc + c.volta.jogo.gf;
      return { ...reg([PA / t, PP / t, PB / t], gA - gB), comp: c.volta.jogo.comp }; })]; }));
}

// ---------------------------------------------------------------- medidas
const SI0 = semIda(null), B0 = { R: base, volta: naVolta(base), inteiro: inteiro(base, SI0, null) };
function calibrar(nome, X) {
  const idas = TODOS.flatMap(a => X.R[a].filter(ehIda)), n = idas.length, S = (v, f) => v.reduce((s, x) => s + f(x), 0);
  const o = { ida: { gols: [S(idas, r => r.lC + r.lF) / n, S(idas, r => r.jogo.gc + r.jogo.gf) / n], empates: [S(idas, r => r.pD) / n, idas.filter(r => r.jogo.gc === r.jogo.gf).length / n] } };
  for (const f of FX) { const k = TODOS.flatMap(a => X.volta[a]).filter(r => r.s > 0 && fx(r.s) === f), m = k.length;
    o['volta ' + f] = { passa: [S(k, r => r.pH + r.pD / 2) / m, S(k, r => (r.gc ? 1 : r.gf ? 0 : 0.5)) / m], penaltis: [S(k, r => r.pD) / m, k.filter(r => !r.gc && !r.gf).length / m] }; }
  const t = TODOS.flatMap(a => X.inteiro[a]), m = t.length;
  o.inteiro = { penaltis: [S(t, r => r.pD) / m, t.filter(r => !r.gc && !r.gf).length / m], favorito: [S(t, r => Math.max(r.pH + r.pD / 2, r.pA + r.pD / 2)) / m, S(t, r => (r.pH >= r.pA ? (r.gc ? 1 : r.gf ? 0 : 0.5) : (r.gf ? 1 : r.gc ? 0 : 0.5))) / m] };
  saida.calibracao[nome] = JSON.parse(JSON.stringify(o, (k, x) => (typeof x === 'number' ? +x.toFixed(4) : x)));
  const par = ([a, b], f = pc, u = '%') => `${f(a)}→${f(b)}${u}`, g2 = x => x.toFixed(2);
  p(`  ${nome.padEnd(10)} ida: gols ${par(o.ida.gols, g2, '')}, empates ${par(o.ida.empates)} · volta por 1: passa ${par(o['volta 1'].passa)}, pênaltis ${par(o['volta 1'].penaltis)} · por 2: passa ${par(o['volta 2'].passa)}, pênaltis ${par(o['volta 2'].penaltis)} · confronto: favorito ${par(o.inteiro.favorito)}, pênaltis ${par(o.inteiro.penaltis)}`);
}

p('\nCalibração, previsto→real, 2022–2026 (cada ano com os parâmetros dos outros):');
calibrar('hoje', B0);
const X = {};
// antes da ida, o elástico de cada ano usa os parâmetros ajustados sem ele
for (const [nome, cand] of Object.entries(CANDS)) { const R = rodar(cand); X[nome] = { R, volta: naVolta(R), inteiro: inteiro(R, semIda(cand), cand.c ? a => parDe(cand, a) : null) }; }
for (const nome of Object.keys(CANDS)) calibrar(nome, X[nome]);

p('\nRégua R1 contra o motor de hoje (Brier, diferença por jogo ou confronto; negativo = melhor):');
for (const [nome] of Object.entries(CANDS)) {
  const x = X[nome], o = (saida.regua[nome] = {});
  p(`  ${nome}`);
  const l = (rot, r) => { o[rot] = { adota: r.adota, agregado: r.agregado, anos: r.anos, melhoram: r.melhoram, confirma: r.confirma, eceBase: r.eceBase, eceCand: r.eceCand, brierBase: r.brierBase }; p('     ' + linhaR1(rot.padEnd(34), r)); };
  l('jogo: idas', regraR1(x.R, base, ehIda));
  l('jogo: voltas', regraR1(x.R, base, ehVolta));
  l('jogo: todos os jogos do ano', regraR1(x.R, base));
  l('confronto na volta (dada a ida)', regraR1(x.volta, B0.volta));
  l('confronto inteiro (antes da ida)', regraR1(x.inteiro, B0.inteiro));
}
// o elástico vale a pena POR CIMA da ida travada? (escrito depois, junto com C1)
p('\nO elástico por cima de B (base = B):');
saida.sobreB = {};
for (const nome of ['B+C', 'B+C1']) { const x = X[nome], o = (saida.sobreB[nome] = {});
  for (const [rot, r] of [['jogo: todos os jogos do ano', regraR1(x.R, X.B.R)], ['confronto na volta (dada a ida)', regraR1(x.volta, X.B.volta)], ['confronto inteiro (antes da ida)', regraR1(x.inteiro, X.B.inteiro)]]) {
    o[rot] = { adota: r.adota, agregado: r.agregado, melhoram: r.melhoram, confirma: r.confirma }; p(`  ${nome}: ` + linhaR1(rot.padEnd(34), r)); } }
const bb = (R, f) => media(ANOS_ESCOLHA.flatMap(a => R[a].filter(f || (() => true)).map(r => (r.pH - (r.gc > r.gf)) ** 2 + (r.pD - (r.gc === r.gf)) ** 2 + (r.pA - (r.gc < r.gf)) ** 2)));
p(`\nBrier do motor de hoje, 2022–2025: idas ${bb(base, ehIda).toFixed(4)} · voltas ${bb(base, ehVolta).toFixed(4)} · confronto na volta ${bb(B0.volta).toFixed(4)} · confronto inteiro ${bb(B0.inteiro).toFixed(4)}`);

// veredito pela regra escrita antes
const v = saida.veredito = {
  B: saida.regua.B['jogo: idas'].adota && saida.regua.B['jogo: todos os jogos do ano'].agregado.media <= 0,
  C: saida.regua.C['confronto na volta (dada a ida)'].adota && saida.regua.C['jogo: todos os jogos do ano'].agregado.media <= 0,
  'B+C': saida.regua['B+C']['confronto inteiro (antes da ida)'].adota && saida.regua['B+C']['jogo: todos os jogos do ano'].agregado.media <= 0,
  C1: saida.regua.C1['confronto na volta (dada a ida)'].adota && saida.regua.C1['jogo: todos os jogos do ano'].agregado.media <= 0,
  'B+C1': saida.regua['B+C1']['confronto inteiro (antes da ida)'].adota && saida.regua['B+C1']['jogo: todos os jogos do ano'].agregado.media <= 0,
};
p(`\n→ pela regra: ${Object.entries(v).map(([k, x]) => `${k} ${x ? 'PASSA' : 'não passa'}`).join(' · ')} (E é leitura; C1 e B+C1 escritas depois de ver C)`);

fs.writeFileSync(path.join(RAIZ, 'eval/out/volta_candidatas.txt'), L.join('\n') + '\n');
fs.writeFileSync(path.join(RAIZ, 'eval/out/volta_candidatas.json'), JSON.stringify(saida, (k, x) => (typeof x === 'number' ? +x.toFixed(5) : x), 1) + '\n');
