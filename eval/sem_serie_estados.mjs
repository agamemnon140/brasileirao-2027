// ESTUDO (15/12/2026, 17h54). Dono: "Se fosse alterar só os sem série de Pernambuco e Goiás o que faria?
// Algum outro estado que merece distinção entre série d e sem série?"
//
//   node eval/sem_serie_estados.mjs   ->  eval/out/sem_serie_estados.json
//
// No ar, o clube sem série vale como um da Série D do mesmo estado (W). A candidata mais simples que separa
// os dois é um desconto do clube sem série que vale SÓ dentro do estadual daquele estado (um número por
// estado, como o desconto da Série A): não toca na Série D nem na força do clube. O número sai dos jogos
// do estadual dos anos de treino, com a força de partida fixa.
//
// RÉGUA, ESCRITA ANTES DE RODAR (15/12/2026, 17h56). Já visto antes de escrever: pontos por jogo previstos e
// reais do sem série em cada estado, ano a ano (Pernambuco abaixo nos cinco anos; Goiás abaixo até 2024 e
// no previsto em 2025 e 2026; Rio Grande do Sul um pouco abaixo nos cinco).
//   1. PE, GO e PE+GO (a pergunta do dono): R1 (eval/lib/metricas.mjs) nos jogos do estadual com clube sem
//      série contra clube de outra divisão, durante a temporada E da pré-temporada. Passa quem passa nas duas.
//   2. Os outros (SP, RJ, MG, RS, SC, BA, CE) são varredura, sete de uma vez: a mesma R1 com IC de 99% no
//      lugar de 95%. PR só tem 2026: não dá para provar, só informar.
//   3. Regra 21 do projeto: para quem passar, medir em separado onde mais o número mexe (pelo estadual ele
//      muda a força ao longo do ano): Série D, Série D entre estados, Série D com clube daquele estado,
//      Séries B e C, Copa do Brasil, os outros nove estaduais, e o próprio estadual nos jogos sem clube sem
//      série. Se algum piora com o IC de 95% acima de zero, ou piora mais de 0,0010 na média, não vira sugestão.
//   4. Teste cego da escolha do estado: em cada ano de fora, os estados são escolhidos só com os anos de
//      treino (desconto a mais de 2 erros padrão de zero), e o desconto vale no ano de fora. Informado.
import fs from 'node:fs';
import path from 'node:path';
import { carregarBrasil, SERIES, RAIZ } from './lib/dados.mjs';
import { carregarPaulistao } from './lib/paulistao.mjs';
import { carregarEstaduais } from './lib/estaduais.mjs';
import { carregarSeis, SEIS } from './lib/seisEstaduais.mjs';
import { rhoDe, contextoDe, COL } from './lib/sementes.mjs';
import { ajustar, errosPadrao } from './lib/poisson.mjs';
import { replay, forcaSimetrica, normalizadores } from './lib/replay.mjs';
import { regraR1, linhaR1, ic, brier, media, ANOS_ESCOLHA, ANO_CONFIRMA } from './lib/metricas.mjs';
import { LIGA } from './copa_do_brasil.mjs';
import { INTENSIDADE } from './desenho.mjs';
import { ajuste, MODELOS, sit } from './dez_estados.mjs';
import { mulberry32 } from '../engine/rng.mjs';

const B = carregarBrasil(), PA = carregarPaulistao(), E = carregarEstaduais(), X = carregarSeis();
const TODOS = [...ANOS_ESCOLHA, ANO_CONFIRMA], treino = ano => ANOS_ESCOLHA.filter(a => a !== ano), DEZ = ['SP', 'RJ', 'MG', 'RS', ...SEIS];
const EST = [...PA.jogos, ...E.jogos, ...X.jogos], div = (c, a) => sit(c, a).div, ehA = (c, a) => (div(c, a) === 'A' ? 1 : 0), ehN = (c, a) => (div(c, a) === 'N' ? 1 : 0), uf = (c, a) => sit(c, a).uf;
const metade = (c, a, b) => { const s = sit(c, a); return ['D', 'N'].includes(s.div) && COL.uf[s.uf] !== undefined ? (1 - INTENSIDADE.uf) * b[COL.uf[s.uf]] : 0; };

// o desconto do sem série num grupo de estados (um número para o grupo), nos anos dados
const memo = {};
export function desconto(anos, grupo) {
  return (memo[anos.join() + grupo.join()] ||= (() => {
    const f = ajuste(anos, MODELOS.W4), b = f.b, L = [];
    for (const g of EST) { if (!anos.includes(g.ano) || !(grupo.includes(g.comp) || (g.sigla === 'A2' && grupo.includes('A2')))) continue; const n = ehN(g.casa, g.ano) - ehN(g.fora, g.ano); if (!n) continue;
      const d = rhoDe(sit(g.casa, g.ano), f.v, b, INTENSIDADE) + metade(g.casa, g.ano, b) - rhoDe(sit(g.fora, g.ano), f.v, b, INTENSIDADE) - metade(g.fora, g.ano, b) + b[COL.spA] * (ehA(g.casa, g.ano) - ehA(g.fora, g.ano));
      L.push({ y: g.gc, o: b[COL.mu.SP] + b[COL.mando.SP] + d, x: [[0, n]] }, { y: g.gf, o: b[COL.mu.SP] - d, x: [[0, -n]] }); }
    if (!L.length) return { x: 0, ep: Infinity, jogos: 0 }; const r = ajustar(L, 1); return { x: r.b[0], ep: errosPadrao(L, r.b)[0], jogos: L.length / 2 };
  })());
}
// cand: { grupos: [['PE'], ['GO']] } ou { cega: true }; {} é o modelo do ar
export function valores(ano, cand) {
  if (cand.fixo) return cand.fixo[ano] || {}; // números dados de fora (eval/sem_serie_ano_seguinte.mjs)
  const t = treino(ano), o = {}, k = cand.escala ?? 1;
  if (cand.cega) { for (const u of DEZ) { const d = desconto(t, [u]); if (d.jogos >= 30 && Math.abs(d.x) > 2 * d.ep) o[u] = k * d.x; } return o; }
  for (const g of cand.grupos || []) { const d = desconto(t, g); for (const u of g) o[u] = k * d.x; } return o;
}
export function prever(ano, cand = {}, pre = false) {
  const f = ajuste(treino(ano), MODELOS.W4), b = f.b, v = f.v, N = valores(ano, cand), de = (js, ord) => js.filter(g => g.ano === ano).map(g => ({ ...g, ord }));
  const jogos = [...de(B.jogos, 1), ...de(EST, 0)].sort((p, q) => p.data.localeCompare(q.data) || p.ord - q.ord), clubes = [...new Set(jogos.flatMap(g => [g.casa, g.fora]))];
  const forca = forcaSimetrica(Object.fromEntries(clubes.map(c => [c, rhoDe(sit(c, ano), v, b, INTENSIDADE)]))), Kn = Object.fromEntries(SERIES.map(s => [s, normalizadores(clubes.filter(c => B.divisao(c, ano) === s), forca)])), cb = contextoDe(b, 'CB');
  const ctxEst = g => { const x = b[COL.spA] * (ehA(g.casa, ano) - ehA(g.fora, ano)) + metade(g.casa, ano, b) - metade(g.fora, ano, b) + ((N[g.comp] || 0) + (g.sigla === 'A2' ? N.A2 || 0 : 0)) * (ehN(g.casa, ano) - ehN(g.fora, ano)), mc = Math.exp(b[COL.mu.SP] + b[COL.mando.SP] + x), mf = Math.exp(b[COL.mu.SP] - x); return { total: mc + mf, pesoCasa: mc / (mc + mf) }; };
  const ctx = g => (DEZ.includes(g.comp) ? ctxEst(g) : g.comp === 'CB' ? { ...cb, w: 1 } : { ...LIGA[g.comp], ...Kn[g.comp], w: 1 });
  return replay(jogos, forca, pre ? g => ({ ...ctx(g), w: 0 }) : ctx);
}
const memoR = {}; export const rodar = (cand, pre = false) => (memoR[JSON.stringify(cand) + pre] ||= Object.fromEntries(TODOS.map(a => [a, prever(a, cand, pre)])));
export const age = us => x => (us.includes(x.jogo.comp) || (x.jogo.sigla === 'A2' && us.includes('A2'))) && ehN(x.jogo.casa, x.jogo.ano) !== ehN(x.jogo.fora, x.jogo.ano);
// o IC de ic() com outra cobertura
export const icq = (d, q) => { const rnd = mulberry32(20261203), N = d.length, n = 8000, ms = new Float64Array(n); for (let b = 0; b < n; b++) { let t = 0; for (let i = 0; i < N; i++) t += d[(rnd() * N) | 0]; ms[b] = t / N; } ms.sort(); return { lo: ms[Math.floor((1 - q) / 2 * n)], hi: ms[Math.ceil((1 - (1 - q) / 2) * n) - 1] }; };

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(RAIZ, 'eval', 'sem_serie_estados.mjs')) {
  const saida = { estados: {}, grupos: {}, onde: {}, cega: {} }, f4 = x => (x >= 0 ? '+' : '−') + Math.abs(x).toFixed(4);
  const difs = (c, b, f) => ANOS_ESCOLHA.flatMap(a => { const p = c[a].filter(f), q = b[a].filter(f); return p.map((x, i) => brier(x, x.gc, x.gf) - brier(q[i], x.gc, x.gf)); });
  const testar = (rot, grupos, us, estrito) => { const r = {}; let passa = true; const n = grupos.map(g => { const d = desconto(TODOS, g); return `${g.join('+')} ${d.x.toFixed(2)} ± ${d.ep.toFixed(2)}`; }).join(' · '), anos = grupos.map(g => ANOS_ESCOLHA.map(a => desconto(treino(a), g).x.toFixed(2)).join(' ')).join(' | ');
    console.log(`${rot}: desconto ${n} (sem cada ano, 2022 a 2025: ${anos})`);
    for (const [q, pre] of [['durante', false], ['pré', true]]) { const x = r[q] = regraR1(rodar({ grupos }, pre), rodar({}, pre), age(us)); if (estrito) { const w = icq(difs(rodar({ grupos }, pre), rodar({}, pre), age(us)), 0.99); r[q + '99'] = [w.lo, w.hi]; x.passa = x.adota && w.hi < 0; } else x.passa = x.adota; passa &&= x.passa; console.log(linhaR1(`   ${q === 'pré' ? 'da pré-temporada' : 'durante a temporada'}`, x) + (estrito ? ` · IC 99% até ${f4(r[q + '99'][1])}` : '')); }
    console.log(`   ${passa ? 'PASSA' : 'não passa'}`); return { ...r, passa, numero: n, semCadaAno: anos }; };
  console.log('1. A pergunta do dono');
  saida.grupos.PE = testar('PE', [['PE']], ['PE']); saida.grupos.GO = testar('GO', [['GO']], ['GO']); saida.grupos['PE+GO'] = testar('PE e GO, o mesmo número', [['PE', 'GO']], ['PE', 'GO']); saida.grupos['PE,GO'] = testar('PE e GO, um número cada', [['PE'], ['GO']], ['PE', 'GO']);
  console.log('\n2. Os outros estados (varredura, IC de 99%)'); for (const u of ['SP', 'RJ', 'MG', 'RS', 'SC', 'BA', 'CE']) saida.estados[u] = testar(u, [[u]], [u], true);
  { const d = desconto(TODOS, ['PR']); saida.estados.PR = { numero: `${d.x.toFixed(2)} ± ${d.ep.toFixed(2)}`, jogos: d.jogos }; console.log(`PR: só 2026, ${d.jogos} jogos: ${saida.estados.PR.numero}; não dá para provar`); }
  console.log('\n3. Onde mais o número mexe (durante a temporada; da pré-temporada nada fora do estadual muda)');
  const passaram = [...Object.entries(saida.grupos).filter(([, r]) => r.passa).map(([k]) => [k, k === 'PE+GO' ? [['PE', 'GO']] : k.split(',').map(u => [u])]), ...Object.entries(saida.estados).filter(([, r]) => r.passa).map(([u]) => [u, [[u]]])];
  for (const [k, grupos] of passaram) { const us = grupos.flat(), c = rodar({ grupos }), b = rodar({}), tem = x => [x.jogo.casa, x.jogo.fora].some(t => us.includes(uf(t, x.jogo.ano))), inter = x => uf(x.jogo.casa, x.jogo.ano) !== uf(x.jogo.fora, x.jogo.ano); console.log(`   ${k}`); const o = saida.onde[k] = {}; let ok = true;
    for (const [n, f] of [['Série D', x => x.jogo.comp === 'D'], ['Série D entre estados', x => x.jogo.comp === 'D' && inter(x)], [`Série D com clube de ${us.join(' ou ')}`, x => x.jogo.comp === 'D' && tem(x)], ['Série B', x => x.jogo.comp === 'B'], ['Série C', x => x.jogo.comp === 'C'], ['Série A', x => x.jogo.comp === 'A'], ['Copa do Brasil', x => x.jogo.comp === 'CB'], [`Copa do Brasil com clube de ${us.join(' ou ')}`, x => x.jogo.comp === 'CB' && tem(x)], ['os outros estaduais', x => DEZ.includes(x.jogo.comp) && !us.includes(x.jogo.comp)], ['o próprio estadual, sem clube sem série em desvantagem', x => us.includes(x.jogo.comp) && !age(us)(x)]]) {
      const d = TODOS.flatMap(a => { const p = c[a].filter(f), q = b[a].filter(f); return p.map((x, i) => brier(x, x.gc, x.gf) - brier(q[i], x.gc, x.gf)); }), i = o[n] = ic(d), ruim = i.lo > 0 || i.media > 0.001; ok &&= !ruim; console.log(`      ${n}: ${f4(i.media)} [${f4(i.lo)}; ${f4(i.hi)}] n=${i.n}${ruim ? '  PIORA' : ''}`); }
    o.ok = ok; console.log(`      ${ok ? 'nada piora' : 'REPROVA na regra 21'}`); }
  if (!passaram.length) console.log('   ninguém passou no 1 nem no 2');
  console.log('\n4. O teste cego (os estados se escolhem com os anos de treino)'); for (const a of TODOS) console.log(`   ${a}: ${Object.entries(valores(a, { cega: true })).map(([u, x]) => `${u} ${x.toFixed(2)}`).join(' · ') || 'nenhum'}`);
  for (const [q, pre] of [['durante a temporada', false], ['da pré-temporada', true]]) { const r = saida.cega[q] = regraR1(rodar({ cega: true }, pre), rodar({}, pre), age(DEZ)); console.log(linhaR1(`   ${q}, nos dez estaduais com sem série`, r)); }
  fs.writeFileSync(path.join(RAIZ, 'eval', 'out', 'sem_serie_estados.json'), JSON.stringify(saida, null, 1) + '\n');
}
