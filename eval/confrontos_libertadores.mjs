// OS CONFRONTOS DE MATA-MATA DA LIBERTADORES ENTRE BRASIL OU ARGENTINA E OS OUTROS (14/12/2026).
//
//   node eval/confrontos_libertadores.mjs     (meio minuto; grava eval/out/confrontos_libertadores.txt e .json)
//
// Pergunta do dono: "nesse período observado, quantos foram os mata-matas de Libertadores de
// Brasil ou Argentina contra outro país? Quanto ganhariam em cada cenário que você trouxe?"
// Leitura, sem decisão.
//
// Dois jeitos de contar o esperado:
//   2022–2026  cada confronto com as chances de cada jogo, previstas fora da amostra pelo motor
//              (cada ano com os coeficientes dos outros), com o corte do cenário; o vencedor real
//              de quem empatou no agregado é quem jogou a fase seguinte.
//   2017–2026  o motor não tem a força dos brasileiros de 2017–2021; o esperado é a taxa com que
//              os de fora passam em cada fase e contra cada bloco no campo de 2027 sorteado
//              20.000 vezes, vezes o número de confrontos reais. É aproximado: os confrontos
//              de cada ano eram outros.
import fs from 'node:fs';
import path from 'node:path';
import { RAIZ } from './lib/dados.mjs';
import { preverIntegrado } from './integrado.mjs';
import { ANOS_ESCOLHA, ANO_CONFIRMA } from './lib/metricas.mjs';
import { preparar, temporada } from '../engine/competicoes.mjs';
import { estadoDe, cfgDe, AJUSTES_PADRAO } from '../engine/projecao.mjs';
import { mulberry32 } from '../engine/rng.mjs';
import { lerEntradas } from '../scripts/projecao.mjs';
import { campanhas, chave, pais as paisDe } from '../scripts/fontes/ranking_conmebol.mjs';

const L = [], p = s => { L.push(s); console.log(s); }, saida = {};
const TODOS = [...ANOS_ESCOLHA, ANO_CONFIRMA], KG = { memoria: ['A'], troca: ['subiu|A'], elite: true };
const bloco = x => (x === 'BRA' ? 'BRA' : x === 'ARG' ? 'ARG' : 'outros'), fora2 = x => !!x && x !== 'BRA' && x !== 'ARG';
const FASES = ['oitavas', 'quartas', 'semi'], PROX = { oitavas: 'quartas', quartas: 'semi', semi: 'final' };
const CEN = [[0, 0], [-0.1, -0.1], [-0.1, -0.2], [-0.1, -0.3]], nome = ([g, m]) => `${g.toFixed(2)} / ${m.toFixed(2)}`.replace(/\./g, ',').replace(/-/g, '−');

p('OS CONFRONTOS DE MATA-MATA DA LIBERTADORES ENTRE BRASIL OU ARGENTINA E OS OUTROS\n');

// ---------------------------------------------------------------- os confrontos reais de 2017–2026
const { C: H, lido } = campanhas(), faseDe = s => { s = s.toLowerCase(); return s.includes('round of 16') ? 'oitavas' : s.includes('quarter') ? 'quartas' : s.includes('semi') ? 'semi' : null; };
const reais = [];
for (let ano = 2017; ano <= 2026; ano++) { const T = H[ano].lib, vistos = new Set();
  for (const j of lido[ano].lib.jogos) { const f = j.papel === 'finais' ? faseDe(j.secao) : null; if (!f) continue;
    const kc = chave(j.casa, paisDe(j.casaPais)), kf = chave(j.fora, paisDe(j.foraPais)), pc = kc.split('|')[1], pf = kf.split('|')[1];
    if (fora2(pc) === fora2(pf)) continue; const k = f + [kc, kf].sort().join('~'); if (vistos.has(k)) continue; vistos.add(k);
    const [kfo, kbr] = fora2(pc) ? [kc, kf] : [kf, kc]; reais.push({ ano, fase: f, fora: kfo, contra: kbr, bloco: bloco(kbr.split('|')[1]), passou: T[kfo][PROX[f]] ? 1 : 0 }); } }
saida.reais = reais.map(r => [r.ano, r.fase, r.fora, r.contra, r.passou].join(' ; '));
const resumo = (k, rot) => `${rot}: ${k.length} confrontos, os de fora passaram ${k.reduce((s, r) => s + r.passou, 0)}`;
for (const [a, b] of [[2017, 2021], [2022, 2026], [2017, 2026]]) { const k = reais.filter(r => r.ano >= a && r.ano <= b);
  p(`${a}–${b}: ${resumo(k, 'todos')} · ` + FASES.map(f => resumo(k.filter(r => r.fase === f), f)).join(' · ') + ' · ' + ['BRA', 'ARG'].map(x => resumo(k.filter(r => r.bloco === x), `contra ${x}`)).join(' · ')); }
p('  Os de fora que passaram: ' + reais.filter(r => r.passou).map(r => `${r.ano} ${r.fase} ${r.fora.split('|')[0]} × ${r.contra.split('|')[0]}`).join(', '));

// ---------------------------------------------------------------- 2022–2026, jogo a jogo
const ajusteDe = ([lg, lm]) => (lg || lm ? g => { if (g.comp !== 'lib') return 0; const l = g.papel === 'finais' ? lm : lg; return l * ((fora2(g.casaPais) ? 1 : 0) - (fora2(g.foraPais) ? 1 : 0)); } : null);
const porCenario = {};
for (const c of CEN) {
  const R = TODOS.flatMap(a => preverIntegrado(a, KG, { forcaEstr: true, ajuste: ajusteDe(c) })).filter(r => r.jogo.comp === 'lib' && r.jogo.papel === 'finais');
  const pares = {}; for (const r of R) { const f = faseDe(r.jogo.secao); if (!f) continue; const j = r.jogo, k = `${j.ano}|${f}|${[j.casaNome, j.foraNome].sort().join('×')}`; (pares[k] ||= []).push(r); }
  const rnd = mulberry32(31), pois = l => { const lim = Math.exp(-l); let k = 0, q = 1; do { k++; q *= rnd(); } while (q > lim); return k - 1; };
  const lista = [];
  for (const [k, js] of Object.entries(pares)) { if (js.length !== 2) continue; const [a, b] = js, A = a.jogo.casaNome; if (fora2(a.jogo.casaPais) === fora2(a.jogo.foraPais)) continue;
    const foraEhA = fora2(a.jogo.casaPais), [ano, f] = k.split('|'), outro = bloco(foraEhA ? a.jogo.foraPais : a.jogo.casaPais), nomeFora = foraEhA ? A : a.jogo.foraNome;
    const g = (r, sim) => (r.jogo.casaNome === A ? (sim ? [pois(r.lC), pois(r.lF)] : [r.jogo.gc, r.jogo.gf]) : (sim ? [pois(r.lF), pois(r.lC)] : [r.jogo.gf, r.jogo.gc]));
    let s = 0; for (let t = 0; t < 4000; t++) { const x = g(a, true), y = g(b, true), d = x[0] + y[0] - x[1] - y[1]; s += d > 0 ? 1 : d < 0 ? 0 : 0.5; }
    const pf = foraEhA ? s / 4000 : 1 - s / 4000;
    // vencedor real: quem jogou a fase seguinte
    const prox = R.filter(r => r.jogo.ano === +ano && (PROX[f] === 'final' ? r.jogo.secao.startsWith('Final') : faseDe(r.jogo.secao) === PROX[f]));
    const passou = prox.some(r => r.jogo.casaNome === nomeFora || r.jogo.foraNome === nomeFora) ? 1 : 0;
    lista.push({ ano: +ano, fase: f, bloco: outro, p: pf, passou }); }
  porCenario[nome(c)] = lista;
}
p('\n2022–2026, cada confronto com as chances do motor (previsto → real):');
saida.jogoAJogo = {};
for (const [n, lista] of Object.entries(porCenario)) { const soma = k => `${k.reduce((s, r) => s + r.p, 0).toFixed(1)} → ${k.reduce((s, r) => s + r.passou, 0)} de ${k.length}`;
  saida.jogoAJogo[n] = { todos: +lista.reduce((s, r) => s + r.p, 0).toFixed(1), real: lista.reduce((s, r) => s + r.passou, 0), n: lista.length,
    porFase: Object.fromEntries(FASES.map(f => { const k = lista.filter(r => r.fase === f); return [f, [+k.reduce((s, r) => s + r.p, 0).toFixed(1), k.reduce((s, r) => s + r.passou, 0), k.length]]; })),
    porAdversario: Object.fromEntries(['BRA', 'ARG'].map(x => { const k = lista.filter(r => r.bloco === x); return [x, [+k.reduce((s, r) => s + r.p, 0).toFixed(1), k.reduce((s, r) => s + r.passou, 0), k.length]]; })) };
  p(`  ${n.padEnd(13)} todos ${soma(lista)} · ` + FASES.map(f => `${f} ${soma(lista.filter(r => r.fase === f))}`).join(' · ') + ' · ' + ['BRA', 'ARG'].map(x => `contra ${x} ${soma(lista.filter(r => r.bloco === x))}`).join(' · ')); }

// ---------------------------------------------------------------- 2017–2026, pela taxa no campo de 2027
const E = lerEntradas(), C = Object.fromEntries(E.competicoes.map(c => [c.id, c])), cfg = cfgDe(AJUSTES_PADRAO), NS = 20000;
p('\n2017–2026, a taxa do campo de 2027 vezes os confrontos reais (previsto → real):');
saida.taxa = {};
for (const c of CEN) {
  const [lg, lm] = c, estado = estadoDe(E, { ajustes: AJUSTES_PADRAO }), fora = C.LIB.times.map(t => fora2(E.clubes[t].pais));
  if (lg) C.LIB.times.forEach((t, i) => { if (fora[i]) { estado.forca.atk[t] *= Math.exp(lg); estado.forca.def[t] *= Math.exp(-lg); } });
  const P = preparar(C.LIB, estado, cfg); if (lm !== lg) P.ajusteMataMata = Float64Array.from(fora, f => (f ? lm - lg : 0));
  const pais = C.LIB.times.map(t => E.clubes[t].pais || 'BRA'), rnd = mulberry32(77), rndD = mulberry32(78), conta = {};
  for (let s = 0; s < NS; s++) for (const x of temporada(P, rnd, rndD).cruz) { if (!x.jogos || !PROX[x.fase]) continue; const v = pais[x.vencedor], d = pais[x.perdedor]; if (fora2(v) === fora2(d)) continue;
    const k = `${x.fase}|${bloco(fora2(v) ? d : v)}`, o = (conta[k] ||= [0, 0]); o[1]++; if (fora2(v)) o[0]++; }
  const taxa = Object.fromEntries(Object.entries(conta).map(([k, [a, b]]) => [k, a / b]));
  const esp = k => k.reduce((s, r) => s + taxa[`${r.fase}|${r.bloco}`], 0), soma = k => `${esp(k).toFixed(1)} → ${k.reduce((s, r) => s + r.passou, 0)} de ${k.length}`;
  saida.taxa[nome(c)] = { taxas: Object.fromEntries(Object.entries(taxa).map(([k, v]) => [k, +v.toFixed(3)])), todos2017a2026: +esp(reais).toFixed(1), de2017a2021: +esp(reais.filter(r => r.ano <= 2021)).toFixed(1), de2022a2026: +esp(reais.filter(r => r.ano >= 2022)).toFixed(1) };
  p(`  ${nome(c).padEnd(13)} 2017–26 ${soma(reais)} · 2017–21 ${soma(reais.filter(r => r.ano <= 2021))} · 2022–26 ${soma(reais.filter(r => r.ano >= 2022))} · contra BRA ${soma(reais.filter(r => r.bloco === 'BRA'))} · contra ARG ${soma(reais.filter(r => r.bloco === 'ARG'))}`); }

fs.writeFileSync(path.join(RAIZ, 'eval/out/confrontos_libertadores.txt'), L.join('\n') + '\n');
fs.writeFileSync(path.join(RAIZ, 'eval/out/confrontos_libertadores.json'), JSON.stringify(saida, null, 1) + '\n');
