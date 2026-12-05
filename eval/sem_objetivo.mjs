// PORTEIRA do ajuste "time sem objetivo" no motor de 2027 (decisões 5 e 7).
//
//   node eval/sem_objetivo.mjs
//
// O ajuste foi medido e decidido em novembro, no brasileiro-2026, jogo a jogo: Série A 2006–25
// −0,23 ponto por jogo do time sem objetivo contra quem ainda briga (−0,33 a −0,39 com o
// critério matemático), Série B 2012–21 −0,19, cinco ligas europeias −0,14; o dono fixou m 1,23
// em 30/11. eval/motivacao.mjs confere a mesma regra na base longa daqui (−0,23 [−0,46; −0,01]
// dentro do clube-ano; −0,43 nas rodadas 31–38). Este arquivo NÃO decide o ajuste: só passa o
// motor com ele pela porteira de calibração das zonas, que a decisão 7 exige de toda mudança.
//
// Replay da porteira (eval/porteira.mjs), 2022–2026, Séries A e B, um corte a cada duas
// rodadas, 2.000 simulações por corte. Duas formas, com os mesmos sorteios de partida:
//   publicada          drift 15 preso (volta 0,95), sem o ajuste
//   com sem objetivo   a mesma, com m 1,23 nas últimas 8 rodadas. Cortes: Série A 1, 4 a 9, 11
//                      a 15 e 16 (os de 2027; 2022–2026 tiveram o mesmo desenho de vagas);
//                      Série B 1, 4 e 16 até 2025 (acesso dos quatro primeiros) e 1, 2, 6 e 16
//                      em 2026 (o formato de 2027).
//
// RÉGUA G, escrita antes de rodar (as folgas são as da decisão 7, do cabeçalho da porteira):
//   G1  o erro de calibração das zonas, Séries A e B juntas, não sobe mais de 0,5 ponto
//   G2  em nenhum quarto do campeonato ele sobe mais de 1,0 ponto
//   G3  o Brier das zonas não piora: o intervalo de 95% da diferença (com − sem; reamostragem
//       por clube-temporada) não fica inteiro acima de zero
//   Ao lado, sem entrar na régua: só os cortes das últimas 8 rodadas, onde o ajuste age.
//   Passa nas três → o ajuste entra ligado, como decidido. Falha em alguma → fica desligado e
//   o dono decide.
import fs from 'node:fs';
import path from 'node:path';
import { rodarAno, TODOS, N_SIMS } from './porteira.mjs';
import { RAIZ } from './lib/dados.mjs';
import { mulberry32 } from '../engine/rng.mjs';

const BASE = 'publicada', COM = 'com sem objetivo', M = 1.23, ULTIMAS = 8;
const cortesDe = (serie, ano) => (serie === 'A' ? [1, 4, 5, 6, 7, 8, 9, 11, 12, 13, 14, 15, 16] : serie === 'B' ? (ano >= 2026 ? [1, 2, 6, 16] : [1, 4, 16]) : null);
const forma = so => (maxR, r, serie, ano) => ({ sigma: 15, volta: serie === 'D' ? 1 : 0.95, so: so && cortesDe(serie, ano) ? { m: M, ultimas: ULTIMAS, cortes: cortesDe(serie, ano) } : null });

const todas = [];
for (const ano of TODOS) { const t0 = Date.now(), r = rodarAno(ano, { [BASE]: forma(false), [COM]: forma(true) }); todas.push(...r.out.filter(x => x.serie === 'A' || x.serie === 'B')); console.error(`${ano}: ${((Date.now() - t0) / 1000).toFixed(0)} s`); }

const ece = (L, campo) => { const f = Array.from({ length: 10 }, () => ({ n: 0, p: 0, y: 0 })); for (const x of L) { const b = f[Math.min(9, Math.floor(x[campo] * 10))]; b.n++; b.p += x[campo]; b.y += x.y; } return f.reduce((a, b) => a + Math.abs(b.p - b.y), 0) / L.length; };
const brier = (L, campo) => L.reduce((s, x) => s + (x[campo] - x.y) ** 2, 0) / L.length;
function difBrier(L) {
  const por = {}; for (const x of L) (por[x.clube] ||= []).push((x[COM] - x.y) ** 2 - (x[BASE] - x.y) ** 2);
  const cl = Object.values(por), est = v => { let s = 0, n = 0; for (const a of v) { for (const d of a) s += d; n += a.length; } return s / n; };
  const rnd = mulberry32(20261205), bs = []; for (let b = 0; b < 2000; b++) { const v = []; for (let i = 0; i < cl.length; i++) v.push(cl[(rnd() * cl.length) | 0]); bs.push(est(v)); } bs.sort((a, b) => a - b);
  return { media: est(cl), lo: bs[50], hi: bs[1949] };
}
const pp = x => (x * 100).toFixed(2), f4 = x => (x >= 0 ? '+' : '−') + Math.abs(x).toFixed(4);
const leitura = (nome, L) => { const e0 = ece(L, BASE), e1 = ece(L, COM), d = difBrier(L); return { nome, n: L.length, eceSem: e0, eceCom: e1, brierSem: brier(L, BASE), brierCom: brier(L, COM), dif: d }; };
const linha = x => `${x.nome}: ${x.n} previsões · calibração ${pp(x.eceSem)} → ${pp(x.eceCom)} pp · Brier ${x.brierSem.toFixed(4)} → ${x.brierCom.toFixed(4)} (${f4(x.dif.media)} [${f4(x.dif.lo)}; ${f4(x.dif.hi)}])`;
const tudo = leitura('Séries A e B, todos os cortes', todas), quartos = [0, 1, 2, 3].map(q => leitura(`${q + 1}º quarto`, todas.filter(x => x.quarto === q)));
const fim = leitura('só os cortes das últimas 8 rodadas', todas.filter(x => x.r >= 30)), porSerie = ['A', 'B'].map(s => leitura(`Série ${s}`, todas.filter(x => x.serie === s)));
const G1 = tudo.eceCom - tudo.eceSem <= 0.005, G2 = quartos.every(q => q.eceCom - q.eceSem <= 0.010), G3 = !(tudo.dif.lo > 0);
const txt = [`Porteira do "time sem objetivo" (m ${M}, últimas ${ULTIMAS} rodadas): ${todas.length} previsões de zona das Séries A e B, 2022–2026, ${N_SIMS} simulações por corte.`, '',
  linha(tudo), ...porSerie.map(linha), ...quartos.map(linha), linha(fim), '',
  `G1 (calibração agregada não sobe mais de 0,5 pp): ${G1 ? 'passa' : 'FALHA'} · G2 (nenhum quarto sobe mais de 1,0 pp): ${G2 ? 'passa' : 'FALHA'} · G3 (Brier não piora): ${G3 ? 'passa' : 'FALHA'}`,
  G1 && G2 && G3 ? '→ PASSA: o ajuste entra ligado, como decidido.' : '→ NÃO PASSA: o ajuste fica desligado e o dono decide.'];
console.log(txt.join('\n'));
const OUT = path.join(RAIZ, 'eval', 'out');
fs.writeFileSync(path.join(OUT, 'sem_objetivo.txt'), txt.join('\n') + '\n');
fs.writeFileSync(path.join(OUT, 'sem_objetivo.json'), JSON.stringify({ m: M, ultimas: ULTIMAS, nSims: N_SIMS, tudo, porSerie, quartos, ultimas8: fim, G1, G2, G3, passa: G1 && G2 && G3 }, null, 1) + '\n');
