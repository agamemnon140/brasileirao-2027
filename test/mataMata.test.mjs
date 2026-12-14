// O confronto de ida e volta (engine/mataMata.mjs, 14/12/2026).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { voltaEmBlocos, distribuicaoVolta, vantagemDaIda, mmDe } from '../engine/mataMata.mjs';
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

test('confronto: a ida tem os gols × idaGols; sem mm, nada muda', () => {
  const at = Float64Array.from([1, 1]), df = Float64Array.from([1, 1]), gols = { mc: 1.3, mf: 1.0 }, n = 100000;
  let ida = 0, ida0 = 0;
  const r = mulberry32(11), r0 = mulberry32(11);
  for (let i = 0; i < n; i++) { const c = confronto({ melhor: 0, pior: 1, tipo: 'idaVolta', at, df, gols, rnd: r, mm: MM }); ida += c.jogos[0].gc + c.jogos[0].gf; const c0 = confronto({ melhor: 0, pior: 1, tipo: 'idaVolta', at, df, gols, rnd: r0 }); ida0 += c0.jogos[0].gc + c0.jogos[0].gf; }
  assert.ok(Math.abs(ida / n - 2.3 * MM.idaGols) < 0.03, `ida ${ida / n}`);
  assert.ok(Math.abs(ida0 / n - 2.3) < 0.03, `ida sem mm ${ida0 / n}`);
  // com a ida real, a volta usa o agregado real
  const c = confronto({ melhor: 0, pior: 1, tipo: 'idaVolta', at, df, gols, rnd: mulberry32(3), mm: MM, reais: { ida: [2, 0] } });
  assert.deepEqual([c.jogos[0].gc, c.jogos[0].gf], [2, 0]);
});

test('vantagem da ida por jogar: distribuição que soma 1, com a ida × idaGols', () => {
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
