// O confronto de ida e volta (engine/mataMata.mjs, 14/12/2026).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { voltaEmBlocos, distribuicaoVolta, vantagemDaIda, mmDe, chancesDaIda } from '../engine/mataMata.mjs';
import { confronto } from '../engine/simulacao.mjs';
import { calcProbs } from '../engine/core.mjs';
import { mulberry32 } from '../engine/rng.mjs';
import { montarEstado, contextoDoJogo } from '../engine/competicoes.mjs';

const P = JSON.parse(fs.readFileSync(new URL('../data/2027/parametros.json', import.meta.url), 'utf8')), MM = P.mataMata;
const SEM = { idaGols: 1, elastico: { a: 0, blocos: 18 } };

test('os parâmetros publicados são os dos estudos (ida × e^κ; elástico de quem está atrás)', () => {
  const VC = JSON.parse(fs.readFileSync(new URL('../eval/out/volta_candidatas.json', import.meta.url), 'utf8')), VE = JSON.parse(fs.readFileSync(new URL('../eval/out/volta_elastico.json', import.meta.url), 'utf8'));
  assert.equal(MM.idaGols, +Math.exp(VC.parametros['2022-2026'].kappa).toFixed(3));
  assert.equal(MM.elastico.a, +VE.D1_todos.a.toFixed(3));
  assert.equal(MM.elastico.blocos, 18);
  assert.ok(MM.idaGols > 0.85 && MM.idaGols < 0.95 && MM.elastico.a > 0.2 && MM.elastico.a < 0.45);
  const IE = JSON.parse(fs.readFileSync(new URL('../eval/out/ida_empates.json', import.meta.url), 'utf8')).parametros.todos.I3;
  assert.equal(MM.idaElastica.gols, +Math.exp(IE.d).toFixed(3)); assert.equal(IE.a, VE.D1_todos.a, 'a ida usa o mesmo elástico da volta');
});

test('sem elástico, os blocos são o Poisson de hoje', () => {
  for (const [lC, lF, v] of [[1.6, 0.9, 0], [1.1, 1.3, -1], [2.2, 0.7, 2]]) {
    const b = distribuicaoVolta(lC, lF, v, SEM), p = distribuicaoVolta(lC, lF, v, null), c = calcProbs(lC, lF);
    for (const k of ['pH', 'pD', 'pA', 'passaCasa', 'penaltis', 'passaFora']) assert.ok(Math.abs(b[k] - p[k]) < 2e-3, `${k}: ${b[k]} × ${p[k]}`);
    assert.ok(Math.abs(p.pH - c.pH / 100) < 1e-3 && Math.abs(p.pD - c.pD / 100) < 1e-3);
  }
});

test('o elástico: quem está atrás marca mais e o confronto vai mais aos pênaltis, não às viradas', () => {
  // mandante da volta 1 gol atrás, clubes iguais
  const h = distribuicaoVolta(1.3, 1.0, -1, null), e = distribuicaoVolta(1.3, 1.0, -1, MM);
  assert.ok(e.penaltis > h.penaltis + 0.02, `pênaltis ${h.penaltis} → ${e.penaltis}`);
  assert.ok(e.passaFora < h.passaFora, 'quem lidera passa menos');
  assert.ok(e.passaCasa - h.passaCasa < e.penaltis - h.penaltis, 'a maior parte vai para os pênaltis');
  // agregado empatado e ninguém marca: nada muda; quem marca primeiro faz o outro se lançar
  const z = distribuicaoVolta(1.2, 1.2, 0, MM), z0 = distribuicaoVolta(1.2, 1.2, 0, null);
  assert.ok(Math.abs(z.passaCasa - z.passaFora) < 1e-9 && Math.abs(z0.passaCasa - z0.passaFora) < 1e-9, 'simétrico entre iguais');
});

test('o sorteio da volta em blocos bate com a distribuição exata', () => {
  const rnd = mulberry32(7), n = 200000, lC = 1.4, lF = 1.1, v = -1;
  let pen = 0, casa = 0, gc = 0, gf = 0;
  for (let i = 0; i < n; i++) { const [x, y] = voltaEmBlocos(lC, lF, v, MM, rnd); gc += x; gf += y; const t = v + x - y; if (t === 0) pen++; else if (t > 0) casa++; }
  const d = distribuicaoVolta(lC, lF, v, MM);
  assert.ok(Math.abs(pen / n - d.penaltis) < 0.004, `pênaltis ${pen / n} × ${d.penaltis}`);
  assert.ok(Math.abs(casa / n - d.passaCasa) < 0.004, `passa o mandante ${casa / n} × ${d.passaCasa}`);
  assert.ok(gc / n > lC * 1.05, 'quem está atrás (o mandante) marca acima do λ');
  // sem elástico, a média é o λ
  const r2 = mulberry32(8); let s = 0; for (let i = 0; i < n; i++) s += voltaEmBlocos(lC, lF, v, SEM, r2)[0];
  assert.ok(Math.abs(s / n - lC) < 0.01, `média ${s / n}`);
});

test('confronto: a ida em blocos tem menos gols e mais empates; sem idaElastica, Poisson × idaGols; sem mm, nada muda', () => {
  const at = Float64Array.from([1, 1]), df = Float64Array.from([1, 1]), gols = { mc: 1.3, mf: 1.0 }, n = 100000, SEM_IE = { idaGols: MM.idaGols, elastico: MM.elastico };
  let ida = 0, ida0 = 0, ida1 = 0, emp = 0, emp1 = 0;
  const r = mulberry32(11), r0 = mulberry32(11), r1 = mulberry32(12);
  for (let i = 0; i < n; i++) {
    const c = confronto({ melhor: 0, pior: 1, tipo: 'idaVolta', at, df, gols, rnd: r, mm: MM }); ida += c.jogos[0].gc + c.jogos[0].gf; emp += c.jogos[0].gc === c.jogos[0].gf ? 1 : 0;
    const c1 = confronto({ melhor: 0, pior: 1, tipo: 'idaVolta', at, df, gols, rnd: r1, mm: SEM_IE }); ida1 += c1.jogos[0].gc + c1.jogos[0].gf; emp1 += c1.jogos[0].gc === c1.jogos[0].gf ? 1 : 0;
    const c0 = confronto({ melhor: 0, pior: 1, tipo: 'idaVolta', at, df, gols, rnd: r0 }); ida0 += c0.jogos[0].gc + c0.jogos[0].gf; }
  assert.ok(Math.abs(ida1 / n - 2.3 * MM.idaGols) < 0.03, `ida Poisson × idaGols ${ida1 / n}`);
  assert.ok(Math.abs(ida0 / n - 2.3) < 0.03, `ida sem mm ${ida0 / n}`);
  assert.ok(Math.abs(ida / n - 2.3 * MM.idaGols) < 0.08, `a ida em blocos fica no nível de gols da ida (${ida / n})`);
  assert.ok(emp / n > emp1 / n + 0.01, `mais empates na ida em blocos: ${emp / n} contra ${emp1 / n}`);
  const d = chancesDaIda(1.0, 1.3, MM); assert.ok(Math.abs(emp / n - d.pD) < 0.006, `empates ${emp / n} × exato ${d.pD}`);
  // com a ida real, a volta usa o agregado real
  const c = confronto({ melhor: 0, pior: 1, tipo: 'idaVolta', at, df, gols, rnd: mulberry32(3), mm: MM, reais: { ida: [2, 0] } });
  assert.deepEqual([c.jogos[0].gc, c.jogos[0].gf], [2, 0]);
});

test('vantagem da ida por jogar: distribuição que soma 1, com a ida em blocos', () => {
  const d = vantagemDaIda(1.3, 1.0, MM), s = Object.values(d).reduce((a, b) => a + b, 0);
  assert.ok(Math.abs(s - 1) < 1e-6);
  const e0 = Object.values(vantagemDaIda(1.3, 1.0, null)).reduce((a, b) => a + b, 0); assert.ok(Math.abs(e0 - 1) < 1e-6);
  assert.ok(d[0] > vantagemDaIda(1.3, 1.0, null)[0], 'ida com menos gols empata mais');
});

test('ida real numa copa com a chave na tabela: a força lê o jogo com os gols × idaGols; desligado, como antes', () => {
  const clubes = { X: { serie: 'A', tipo: 'ficou', dev: 0, uf: 'SP' }, Y: { serie: 'A', tipo: 'ficou', dev: 0, uf: 'RJ' } };
  const comp = { id: 'RECOPA', tipo: 'copa', formato: 'final', times: ['X', 'Y'], gols: { total: 2.2, pesoCasa: 0.56 }, fases: [{ id: 'final', jogos: 'idaVolta', datas: ['2027-02-18', '2027-02-25'] }],
    tabela: [{ casa: 'Y', fora: 'X', data: '2027-02-18', rodada: 1 }, { casa: 'X', fora: 'Y', data: '2027-02-25', rodada: 2 }], entradas: {} };
  const e = montarEstado({ clubes, P, comps: [comp], cfg: { alphas: { conservador: { atk: 0.05, def: 0.08, kElo: 16 } }, defaultAlpha: 'conservador' } });
  assert.ok(Math.abs(contextoDoJogo(comp, e, 'Y', 'X', { comp: 'RECOPA' }).total - 2.2 * MM.idaGols) < 1e-12, 'ida');
  assert.equal(contextoDoJogo(comp, e, 'X', 'Y', { comp: 'RECOPA' }).total, 2.2, 'volta');
  const d = montarEstado({ clubes, P, comps: [comp], cfg: { mataMata: false, alphas: { conservador: { atk: 0.05, def: 0.08, kElo: 16 } }, defaultAlpha: 'conservador' } });
  assert.equal(contextoDoJogo(comp, d, 'Y', 'X', { comp: 'RECOPA' }).total, 2.2, 'desligado');
  assert.equal(mmDe(d, { mataMata: false }), null);
});

// ------------------------------------------------------------ placares reais de mata-mata nos formatos de liga
import { umaTemporada, tiposDasFases } from '../engine/competicoes.mjs';
const ler = rel => JSON.parse(fs.readFileSync(new URL('../' + rel, import.meta.url), 'utf8'));
const CL = ler('data/2027/clubes.json').clubes, TODAS = ler('data/2027/competicoes.json').competicoes.filter(c => !c.aguardando), CC = Object.fromEntries(TODAS.map(c => [c.id, c]));
const EST = montarEstado({ clubes: CL, P, comps: TODAS });

test('Série B: o placar real do playoff decide o confronto; os pênaltis reais decidem o empate', () => {
  const s0 = umaTemporada(CC.B, EST, 7), [a] = s0.fases; // o par que a temporada 7 sorteia
  const reais = [{ comp: 'B', fase: 'playoff', casa: a.pior, fora: a.melhor, gc: 0, gf: 3, data: '2027-11-23' }, { comp: 'B', fase: 'playoff', casa: a.melhor, fora: a.pior, gc: 0, gf: 1, data: '2027-11-27' }];
  const s1 = umaTemporada(CC.B, EST, 7, { reais }), [b] = s1.fases;
  assert.deepEqual(b.jogos.map(j => [j.casa, j.gc, j.gf, j.real]), [[a.pior, 0, 3, true], [a.melhor, 0, 1, true]]);
  assert.equal(b.vencedor, a.melhor, '3 a 1 no agregado');
  // agregado empatado: os pênaltis reais da volta
  const emp = [{ ...reais[0], gc: 1, gf: 0 }, { ...reais[1], gc: 1, gf: 0, penC: 3, penF: 4 }];
  const s2 = umaTemporada(CC.B, EST, 7, { reais: emp });
  assert.equal(s2.fases[0].penaltis, true); assert.equal(s2.fases[0].vencedor, a.pior, 'o visitante da volta ganhou nos pênaltis');
});

test('Série D: só a ida real; a volta é sorteada a partir do agregado real', () => {
  const s0 = umaTemporada(CC.D, EST, 3), f2 = s0.fases.find(f => f.fase === 'fase2');
  const reais = [{ comp: 'D', fase: 'fase2', casa: f2.pior, fora: f2.melhor, gc: 4, gf: 0, data: '2027-06-13' }];
  for (const seed of [3]) {
    const s1 = umaTemporada(CC.D, EST, seed, { reais }), c = s1.fases.find(f => f.fase === 'fase2' && f.melhor === f2.melhor && f.pior === f2.pior);
    assert.ok(c, 'o mesmo par'); assert.deepEqual([c.jogos[0].gc, c.jogos[0].gf, c.jogos[0].real, c.jogos[1].real], [4, 0, true, false]);
  }
  // quem decide em casa precisa tirar 4 gols: quase sempre cai, e o elástico o empurra
  const at = Float64Array.from([1, 1]), df = Float64Array.from([1, 1]), gols = { mc: 1.3, mf: 1.0 }, r = mulberry32(5), n = 20000;
  let com = 0, sem = 0; for (let i = 0; i < n; i++) { com += confronto({ melhor: 0, pior: 1, tipo: 'idaVolta', at, df, gols, rnd: r, mm: MM, reais: { ida: [4, 0] } }).vencedor === 0 ? 1 : 0; sem += confronto({ melhor: 0, pior: 1, tipo: 'idaVolta', at, df, gols, rnd: r, reais: { ida: [4, 0] } }).vencedor === 0 ? 1 : 0; }
  assert.ok(com / n < 0.05 && com > sem, `passa ${com / n} com o elástico, ${sem / n} sem`);
});

test('Série C: placar real do quadrangular entra na tabela do grupo; fase que o formato não tem é erro', () => {
  const s0 = umaTemporada(CC.C, EST, 5), q = s0.fases[0], j = q.grupos[0].jogos[0];
  const s1 = umaTemporada(CC.C, EST, 5, { reais: [{ comp: 'C', fase: 'quadrangular', casa: j.casa, fora: j.fora, gc: 7, gf: 0 }] });
  const k = s1.fases[0].grupos[0].jogos.find(x => x.casa === j.casa && x.fora === j.fora);
  assert.deepEqual([k.gc, k.gf, k.real], [7, 0, true]);
  assert.throws(() => umaTemporada(CC.C, EST, 5, { reais: [{ comp: 'C', fase: 'oitavas', casa: j.casa, fora: j.fora, gc: 1, gf: 0 }] }), /não tem/);
  assert.deepEqual(tiposDasFases(CC.C), { quadrangular: 'grupos', final: 'idaVolta' });
  assert.deepEqual(tiposDasFases(CC.A1), { quartas: 'unico', semis: 'unico', final: 'idaVolta' });
});

test('a ida real de um mata-mata das Séries lê a força com os gols × idaGols; o jogo da fase de liga entre os mesmos clubes, não', () => {
  const [x, y] = CC.D.times, r = [{ comp: 'D', fase: 'fase2', casa: x, fora: y, gc: 1, gf: 1, data: '2027-06-13' }];
  const e = montarEstado({ clubes: CL, P, comps: TODAS, resultados: r });
  const base = contextoDoJogo(CC.D, e, x, y, { comp: 'D', fase: 'liga' }).total;
  assert.ok(Math.abs(contextoDoJogo(CC.D, e, x, y, { comp: 'D', fase: 'fase2' }).total - base * MM.idaGols) < 1e-12, 'ida');
  assert.equal(contextoDoJogo(CC.D, e, y, x, { comp: 'D', fase: 'fase2' }).total, base, 'a volta');
});

test('Paulistão: quartas em jogo único com o placar real e os pênaltis reais', () => {
  const s0 = umaTemporada(CC.A1, EST, 2), q = s0.fases[0];
  const s1 = umaTemporada(CC.A1, EST, 2, { reais: [{ comp: 'A1', fase: 'quartas', casa: q.melhor, fora: q.pior, gc: 2, gf: 2, penC: 2, penF: 4, data: '2027-02-21' }] }), c = s1.fases[0];
  assert.deepEqual([c.jogos.length, c.jogos[0].gc, c.jogos[0].gf, c.jogos[0].real, c.penaltis, c.vencedor], [1, 2, 2, true, true, q.pior]);
});
