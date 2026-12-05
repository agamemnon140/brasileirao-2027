// DRIFT ALTERNATIVO (docs/DECISOES.md, decisão 7).
//
//   node eval/drift.mjs            (cerca de sete minutos)
//
// O drift do motor de 2026 soma, antes de cada rodada futura, um ruído N(0; 0,12) ao ataque e
// à defesa de cada time (15 × 0,008). Foi calibrado em 2026 com todos partindo iguais. Em
// 2027 a partida separa os clubes, e a porteira mostrou o sintoma de dispersão em dobro: os
// pontos por posição saem abertos demais antes da 1ª rodada.
//
// A decisão 7 dá a régua em palavras: "melhorar a faixa de 70–80% sem piorar o 'quase
// certo'". Candidatas e leitura numérica, escritas ANTES de rodar (os números da leitura são
// do Claude; a escolha é em 2022–2025 e a confirmação em 2026, como na régua R1):
//
//   Candidatas  drift constante 10, 5 e 0; e "cai": 15 na 1ª rodada, caindo em linha reta
//               até perto de zero na última (15 × rodadas restantes / total).
//   D1  melhora 70–80: em 2022–2025, a distância entre anunciado e ocorrido na faixa de
//       70–80% é menor que a do drift 15.
//   D2  não piora o quase certo: em 2022–2025, juntando tudo o que foi anunciado com 95% ou
//       mais, a distância entre anunciado e ocorrido não passa a do drift 15 em mais de 0,5 pp.
//   D3  porteira: em 2022–2025 o erro de calibração agregado não passa o do drift 15 em mais
//       de 0,5 pp, nem o de nenhum quarto em mais de 1,0 pp.
//   D4  confirma: em 2026, D2 e D3 valem, e a faixa de 70–80% não fica pior que a do drift 15
//       em mais de 0,5 pp.
//   Entre as que passam, a de menor Brier de zona em 2022–2025; se a diferença entre duas
//   não excluir o zero, fica a de drift maior (a mais próxima do que está no ar).
//
// Ao lado, sem entrar na leitura: pontos por posição antes da 1ª rodada contra os reais, e a
// chance de título que cada forma dava, antes da 1ª rodada, a quem acabou campeão.
import fs from 'node:fs';
import path from 'node:path';
import { RAIZ, SERIES } from './lib/dados.mjs';
import { rodarAno, faixas, ece, brier, FAIXAS_FINAS, TODOS } from './porteira.mjs';
import { mulberry32 } from '../engine/rng.mjs';

export const FORMAS = { d10: () => 10, d5: () => 5, d0: () => 0, cai: R => r => 15 * (R - r + 1) / R };
const NOMES = { novo: 'drift 15 (no ar)', d10: 'drift 10', d5: 'drift 5', d0: 'sem drift', cai: '15 que cai' };

const erroNaFaixa = (prevs, campo, a, b) => { const f = prevs.filter(x => x[campo] >= a && x[campo] < b), n = f.length; return n ? { n, anunciado: f.reduce((s, x) => s + x[campo], 0) / n, ocorrido: f.reduce((s, x) => s + x.y, 0) / n, erro: Math.abs(f.reduce((s, x) => s + x[campo] - x.y, 0) / n) } : { n: 0, erro: NaN }; };
function difBrier(prevs, campo, base, nB = 2000) {
  const porClube = {}; for (const x of prevs) { const c = (porClube[x.clube] ||= { s: 0, n: 0 }); c.s += (x[campo] - x.y) ** 2 - (x[base] - x.y) ** 2; c.n++; }
  const cs = Object.values(porClube), rnd = mulberry32(20261203), ms = [];
  for (let b = 0; b < nB; b++) { let s = 0, n = 0; for (let i = 0; i < cs.length; i++) { const c = cs[(rnd() * cs.length) | 0]; s += c.s; n += c.n; } ms.push(s / n); }
  ms.sort((a, b) => a - b);
  return { media: cs.reduce((s, c) => s + c.s, 0) / cs.reduce((s, c) => s + c.n, 0), lo: ms[Math.floor(0.025 * nB)], hi: ms[Math.ceil(0.975 * nB) - 1] };
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(RAIZ, 'eval', 'drift.mjs')) {
  const t0 = Date.now(), todas = [], pontos = [];
  for (const ano of TODOS) { const r = rodarAno(ano, FORMAS); todas.push(...r.out); pontos.push(...r.pontos); console.error(`${ano} (${((Date.now() - t0) / 1000).toFixed(0)} s)`); }
  const esc = todas.filter(x => x.ano < 2026), conf = todas.filter(x => x.ano === 2026), pp = x => (x * 100).toFixed(2), f4 = x => (x >= 0 ? '+' : '−') + Math.abs(x).toFixed(4);
  const L = [], p = s => { L.push(s); console.log(s); }, campos = ['novo', ...Object.keys(FORMAS)], saida = { formas: {} };
  const medir = prevs => Object.fromEntries(campos.map(c => [c, { f7080: erroNaFaixa(prevs, c, 0.7, 0.8), quaseCerto: erroNaFaixa(prevs, c, 0.95, 1.0001), improvavel: erroNaFaixa(prevs, c, 0.005, 0.05), ece: ece(prevs, c), quartos: [0, 1, 2, 3].map(q => ece(prevs.filter(x => x.quarto === q), c)), brier: brier(prevs, c) }]));
  const E = medir(esc), C = medir(conf);
  p(`Drift alternativo: ${esc.length} previsões de zona em 2022–2025 (escolha) e ${conf.length} em 2026 (confirmação).\n`);
  p(`2022–2025                70–80%: anunc → ocorr (erro)   ≥95%: anunc → ocorr (erro)   0,5–5%: anunc → ocorr   calibração   Brier`);
  for (const c of campos) { const m = E[c]; p(`  ${NOMES[c].padEnd(18)} ${pp(m.f7080.anunciado)} → ${pp(m.f7080.ocorrido)} (${pp(m.f7080.erro)}; n=${m.f7080.n})    ${pp(m.quaseCerto.anunciado)} → ${pp(m.quaseCerto.ocorrido)} (${pp(m.quaseCerto.erro)}; n=${m.quaseCerto.n})    ${pp(m.improvavel.anunciado)} → ${pp(m.improvavel.ocorrido)}      ${pp(m.ece)} pp     ${m.brier.toFixed(4)}`); }
  p(`\n2026`);
  for (const c of campos) { const m = C[c]; p(`  ${NOMES[c].padEnd(18)} ${pp(m.f7080.anunciado)} → ${pp(m.f7080.ocorrido)} (${pp(m.f7080.erro)}; n=${m.f7080.n})    ${pp(m.quaseCerto.anunciado)} → ${pp(m.quaseCerto.ocorrido)} (${pp(m.quaseCerto.erro)}; n=${m.quaseCerto.n})    ${pp(m.improvavel.anunciado)} → ${pp(m.improvavel.ocorrido)}      ${pp(m.ece)} pp     ${m.brier.toFixed(4)}`); }
  p(`\nLeitura (contra o drift 15):`);
  const passam = [];
  for (const c of Object.keys(FORMAS)) {
    const d1 = E[c].f7080.erro < E.novo.f7080.erro, d2 = E[c].quaseCerto.erro - E.novo.quaseCerto.erro <= 0.005;
    const d3 = E[c].ece - E.novo.ece <= 0.005 && E[c].quartos.every((q, i) => q - E.novo.quartos[i] <= 0.01);
    const d4 = C[c].quaseCerto.erro - C.novo.quaseCerto.erro <= 0.005 && C[c].ece - C.novo.ece <= 0.005 && C[c].quartos.every((q, i) => q - C.novo.quartos[i] <= 0.01) && C[c].f7080.erro - C.novo.f7080.erro <= 0.005;
    const b = difBrier(esc, c, 'novo'), b26 = difBrier(conf, c, 'novo'), ok = d1 && d2 && d3 && d4;
    if (ok) passam.push(c);
    saida.formas[c] = { d1, d2, d3, d4, passa: ok, brier2225: b, brier2026: b26, escolha: E[c], confirma: C[c] };
    p(`  ${NOMES[c].padEnd(12)} D1 ${d1 ? 'sim' : 'NÃO'} · D2 ${d2 ? 'sim' : 'NÃO'} · D3 ${d3 ? 'sim' : 'NÃO'} · D4 ${d4 ? 'sim' : 'NÃO'} → ${ok ? 'PASSA' : 'não passa'}   Brier de zona 2022–25 ${f4(b.media)} [${f4(b.lo)}; ${f4(b.hi)}], 2026 ${f4(b26.media)} [${f4(b26.lo)}; ${f4(b26.hi)}]`);
  }
  saida.formas.novo = { escolha: E.novo, confirma: C.novo };
  p(`  Passam: ${passam.length ? passam.map(c => NOMES[c]).join(', ') : 'nenhuma'}.`);
  p(`\nAo lado. Por série, erro de calibração em 2022–2026 (pp): ${SERIES.map(s => `${s}: ` + campos.map(c => `${NOMES[c].split(' (')[0]} ${pp(ece(todas.filter(x => x.serie === s), c))}`).join(', ')).join(' | ')}`);
  p(`\nAo lado. Pontos antes da 1ª rodada (p10–p50–p90 médios) contra os reais, 2022–2026:`);
  saida.pontos = {};
  for (const [s, pos] of [['A', 1], ['A', 4], ['A', 16], ['A', 17], ['B', 1], ['B', 17], ['C', 1], ['C', 17]]) {
    const l = pontos.filter(x => x.serie === s && x.pos === pos), m = (c, k) => (l.reduce((a, x) => a + x[c][k], 0) / l.length).toFixed(0), real = l.reduce((a, x) => a + x.real, 0) / l.length;
    saida.pontos[`${s}${pos}`] = { real: l.map(x => x.real), ...Object.fromEntries(campos.map(c => [c, { faixa: [0, 1, 2].map(k => +m(c, k)), dentro: l.filter(x => x.real >= x[c][0] && x.real <= x[c][2]).length }])) };
    p(`  Série ${s}, ${String(pos).padStart(2)}º: real ${real.toFixed(1)} · ` + campos.map(c => `${NOMES[c].split(' (')[0]} ${m(c, 0)}–${m(c, 1)}–${m(c, 2)} (${l.filter(x => x.real >= x[c][0] && x.real <= x[c][2]).length}/5)`).join(' · '));
  }
  p(`\nAo lado. Título da Série A antes da 1ª rodada: a chance dada a quem foi campeão e ao favorito do modelo:`);
  saida.titulo = [];
  for (const ano of TODOS) {
    const l = todas.filter(x => x.ano === ano && x.serie === 'A' && x.r === 0 && x.zona === 'título'), camp = l.find(x => x.y === 1);
    const linha = { ano, campeao: camp.clube.split('|')[2], ...Object.fromEntries(campos.map(c => { const fav = [...l].sort((a, b) => b[c] - a[c])[0]; return [c, { campeao: camp[c], favorito: fav[c], favoritoFoiCampeao: fav.y === 1 }]; })) };
    saida.titulo.push(linha);
    p(`  ${ano}: ` + campos.map(c => `${NOMES[c].split(' (')[0]} campeão ${pp(linha[c].campeao)}%, favorito ${pp(linha[c].favorito)}%${linha[c].favoritoFoiCampeao ? '*' : ''}`).join(' · '));
  }
  p(`  (* o favorito do modelo foi o campeão)`);
  saida.passam = passam;
  fs.writeFileSync(path.join(RAIZ, 'eval', 'out', 'drift.json'), JSON.stringify(saida, null, 1) + '\n');
  fs.writeFileSync(path.join(RAIZ, 'eval', 'out', 'drift.txt'), L.join('\n') + '\n');
}
