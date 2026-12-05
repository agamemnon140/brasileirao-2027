// A forma é do clube (regra empírica de 05/12/2026; engine/forma.mjs): a volta do drift vem da
// série do clube e, na simulação conjunta do ano, o ruído de cada passo vem de um caminho só
// por clube, lido por todas as competições dele nas datas do calendário.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ligarSorteioUnico, diaDe } from '../engine/forma.mjs';
import { drift, driftDe } from '../engine/simulacao.mjs';
import { driftLog } from '../engine/copas.mjs';
import { preparar, temporada } from '../engine/competicoes.mjs';
import { estadoDe, cfgDe } from '../engine/projecao.mjs';
import { mulberry32 } from '../engine/rng.mjs';
import { lerEntradas } from '../scripts/projecao.mjs';

const corr = (x, y) => { const n = x.length, mx = x.reduce((a, b) => a + b, 0) / n, my = y.reduce((a, b) => a + b, 0) / n; let sxy = 0, sx = 0, sy = 0; for (let i = 0; i < n; i++) { sxy += (x[i] - mx) * (y[i] - my); sx += (x[i] - mx) ** 2; sy += (y[i] - my) ** 2; } return sx && sy ? sxy / Math.sqrt(sx * sy) : 0; };
const dp = v => { const m = v.reduce((a, b) => a + b, 0) / v.length; return Math.sqrt(v.reduce((a, b) => a + (b - m) ** 2, 0) / v.length); };

test('o caminho do clube: cada passo é um sorteio normal; passos da mesma competição são independentes; os de competições diferentes têm a correlação da sobreposição dos períodos', () => {
  // X tem passos nos dias 10, 20 e 30; Y nos dias 15 e 30. a e b jogam as duas; c e d, uma só.
  const X = { times: ['a', 'b', 'c'], dias: [10, 20, 30] }, Y = { times: ['a', 'd', 'b'], dias: [30, 15] }, Z = { times: ['e'], dias: [] };
  const F = ligarSorteioUnico({ X, Y, Z }, { inicio: 0, seed: 1 });
  assert.deepEqual(F.clubes, ['a', 'b']);
  assert.deepEqual([...X.unico.gl], [0, 1, -1], 'quem só joga uma competição não precisa de caminho'); assert.deepEqual([...Y.unico.gl], [0, -1, 1]); assert.deepEqual([...Z.unico.gl], [-1]);
  const N = 40000, s = Object.fromEntries(['x1', 'x2', 'x3', 'y1', 'y2', 'bx1', 'dx1', 'pulo'].map(k => [k, new Float64Array(N)]));
  for (let k = 0; k < N; k++) {
    F.novoAno();
    const x = X.unico.abrir();
    assert.ok(x.passo(10)); s.x1[k] = x.za(0); s.bx1[k] = x.za(1); s.dx1[k] = x.zd(0);
    assert.ok(x.passo(20)); s.x2[k] = x.za(0);
    assert.ok(x.passo(30)); s.x3[k] = x.za(0);
    const y = Y.unico.abrir();
    assert.ok(y.passo(15)); s.y1[k] = y.za(0);
    assert.ok(y.passo(30)); s.y2[k] = y.za(0);
    // pular um passo: o seguinte cobre o período inteiro desde o último passo dado
    const x2 = X.unico.abrir(); assert.ok(x2.passo(20)); s.pulo[k] = x2.za(0);
  }
  const perto = (v, alvo, rotulo) => assert.ok(Math.abs(v - alvo) < 0.02, `${rotulo}: ${v.toFixed(3)} ≠ ${alvo.toFixed(3)}`);
  for (const k of Object.keys(s)) perto(dp(s[k]), 1, `desvio de ${k}`);
  perto(corr(s.x1, s.x2), 0, 'x1 × x2'); perto(corr(s.x2, s.x3), 0, 'x2 × x3'); perto(corr(s.x1, s.bx1), 0, 'clubes diferentes'); perto(corr(s.x1, s.dx1), 0, 'ataque × defesa');
  perto(corr(s.x1, s.y1), 10 / Math.sqrt(10 * 15), '(0,10] × (0,15]'); perto(corr(s.x2, s.y1), 5 / Math.sqrt(10 * 15), '(10,20] × (0,15]');
  perto(corr(s.x3, s.y2), 10 / Math.sqrt(10 * 15), '(20,30] × (15,30]'); perto(corr(s.x1, s.y2), 0, '(0,10] × (15,30]');
  perto(corr(s.pulo, s.y1), 15 / Math.sqrt(20 * 15), '(0,20] × (0,15]');
  // dia que não é passo, ou que não está à frente do passo anterior: a competição sorteia por conta própria
  const x = X.unico.abrir();
  assert.equal(x.passo(12), false); assert.equal(x.passo(undefined), false); assert.ok(x.passo(20)); assert.equal(x.passo(10), false); assert.equal(x.passo(20), false);
  // o que veio antes do início já está na força: passo anterior ao início não entra no caminho
  const W = { times: ['a', 'b'], dias: [5, 12] }, V = { times: ['a', 'b'], dias: [12] }; ligarSorteioUnico({ W, V }, { inicio: 8, seed: 1 });
  const w = W.unico.abrir(); assert.equal(w.passo(5), false); assert.ok(w.passo(12));
  // vaga sem nome não é clube
  const A = { times: ['v', 'a'], dias: [3] }, B = { times: ['v', 'a'], dias: [4] }; ligarSorteioUnico({ A, B }, { inicio: 0, seed: 1, ehClube: t => t !== 'v' });
  assert.deepEqual([...A.unico.gl], [-1, 0]);
});

test('volta por clube: vetor com o mesmo valor dá os números de sempre; com valores diferentes, cada clube segue a sua', () => {
  const n = 6, novo = () => [Float64Array.from({ length: n }, (_, i) => 0.7 + 0.1 * i), Float64Array.from({ length: n }, (_, i) => 1.2 - 0.05 * i)];
  for (const v of [1, 0.95]) {
    const [a1, d1] = novo(), [a2, d2] = novo(), [a0, d0] = novo(), r1 = mulberry32(3), r2 = mulberry32(3);
    for (let k = 0; k < 30; k++) { drift(n, a1, d1, 15, r1, v, a0, d0); drift(n, a2, d2, new Float64Array(n).fill(15), r2, new Float64Array(n).fill(v), a0, d0); }
    assert.deepEqual(a1, a2, `volta ${v}`); assert.deepEqual(d1, d2);
    const [b1, e1] = novo(), [b2, e2] = novo(), q1 = mulberry32(4), q2 = mulberry32(4);
    for (let k = 0; k < 10; k++) { driftDe(n, b1, e1, 15, q1, 2, v, a0, d0); driftDe(n, b2, e2, 15, q2, 2, new Float64Array(n).fill(v), a0, d0); }
    assert.deepEqual(b1, b2, `duas rodadas de uma vez, volta ${v}`); assert.deepEqual(e1, e2);
  }
  // metade solta, metade presa, 38 rodadas: 0,12·√38 = 0,74 contra 0,376
  const N = 4000, at = new Float64Array(N).fill(1.5), df = new Float64Array(N).fill(1.5), at0 = Float64Array.from(at), df0 = Float64Array.from(df), volta = Float64Array.from({ length: N }, (_, i) => (i % 2 ? 0.95 : 1)), r = mulberry32(9);
  for (let k = 0; k < 38; k++) drift(N, at, df, 15, r, volta, at0, df0);
  const solto = at.filter((_, i) => i % 2 === 0), preso = at.filter((_, i) => i % 2 === 1);
  assert.ok(Math.abs(dp(preso) - 0.376) < 0.02, `presos: ${dp(preso).toFixed(3)}`);
  assert.ok(dp(solto) > 0.6, `soltos: ${dp(solto).toFixed(3)} (0,74 antes dos limites de 0,3 e 3)`);
  // copas (em ln): a classe de cada clube escolhe o passo; quem é solto fica com os números de antes
  const P = { s: 0.12, f: 1, c: [{ s: 0.12, f: 1 }, { s: 0.117, f: 0.95 }] }, classe = Uint8Array.from({ length: N }, (_, i) => i % 2);
  const a = new Float64Array(N).fill(2), d = new Float64Array(N).fill(0.5), a0 = Float64Array.from(a), d0 = Float64Array.from(d), b = Float64Array.from(a), e = Float64Array.from(d), r3 = mulberry32(5), r4 = mulberry32(5);
  for (let k = 0; k < 40; k++) { driftLog(N, a, d, P, r3, a0, d0, classe); driftLog(N, b, e, 0.12, r4); }
  for (let i = 0; i < N; i += 2) assert.equal(a[i], b[i]);
  const ln = v => Array.from(v, Math.log), lp = ln(a.filter((_, i) => i % 2 === 1)), ls = ln(a.filter((_, i) => i % 2 === 0));
  assert.ok(Math.abs(dp(lp) - 0.117 / Math.sqrt(1 - 0.9025)) < 0.02 && Math.abs(dp(ls) - 0.12 * Math.sqrt(40)) < 0.03, `ln: presos ${dp(lp).toFixed(3)}, soltos ${dp(ls).toFixed(3)}`);
});

test('quem tem caminho lê o ruído dele; quem não tem, sorteia como sempre', () => {
  // cursor de mentira: o clube 0 tem caminho (ruído +2 no ataque, −1 na defesa); o clube 1 não
  const cur = { gl: Int32Array.from([0, -1]), za: () => 2, zd: () => -1, passo: () => true };
  const at = Float64Array.from([1, 1]), df = Float64Array.from([1, 1]), b = Float64Array.from([1, 1]), e = Float64Array.from([1, 1]);
  drift(2, at, df, 15, mulberry32(1), 1, null, null, cur); drift(2, b, e, 15, mulberry32(1));
  assert.ok(Math.abs(at[0] - 1.24) < 1e-12 && Math.abs(df[0] - 0.88) < 1e-12, 'liga: 1 + 0,12·2 e 1 − 0,12');
  assert.notEqual(at[1], 1); assert.notEqual(at[1], b[1], 'o sorteio próprio segue de onde o gerador está');
  const x = Float64Array.from([1, 1]), y = Float64Array.from([1, 1]);
  driftLog(2, x, y, { s: 0.1, f: 1, ate: 7 }, mulberry32(1), null, null, null, cur);
  assert.ok(Math.abs(x[0] - Math.exp(0.2)) < 1e-12 && Math.abs(y[0] - Math.exp(-0.1)) < 1e-12, 'copa: em ln');
  // passo sem data no caminho: todos sorteiam como sempre
  const u = Float64Array.from([1, 1]), v = Float64Array.from([1, 1]), w = Float64Array.from([1, 1]), z = Float64Array.from([1, 1]);
  driftLog(2, u, v, { s: 0.1, f: 1, ate: 7 }, mulberry32(1), null, null, null, { ...cur, passo: () => false }); driftLog(2, w, z, 0.1, mulberry32(1));
  assert.deepEqual(u, w); assert.deepEqual(v, z);
});

test('Série A e Copa do Brasil juntas: com o sorteio único, quem vai bem numa vai bem na outra; sozinha, cada uma dá o mesmo de antes', () => {
  const E = lerEntradas(), cfg = cfgDe(), estado = estadoDe(E), C = Object.fromEntries(E.competicoes.map(c => [c.id, c])), nS = 2500, fases = ['fase5', 'oitavas', 'quartas', 'semi', 'final', 'titulo'];
  const rodar = unico => {
    const P = { A: preparar(C.A, estado, cfg, []), CB: preparar(C.CB, estado, cfg, []) }, nA = P.A.n, rnd = mulberry32(21), rndD = mulberry32(22);
    const F = unico ? ligarSorteioUnico(P, { ehClube: t => !E.clubes[t].vaga, inicio: diaDe('2027-01-01'), seed: 5 }) : null;
    if (F) { assert.equal(F.clubes.length, 20, 'os vinte da Série A estão nas duas'); assert.ok(P.A.unico.gl.every(g => g >= 0)); }
    const pts = Array.from({ length: nA }, () => new Float64Array(nS)), copa = Array.from({ length: nA }, () => new Float64Array(nS)), j = P.A.times.map(t => P.CB.idx[t]);
    for (let s = 0; s < nS; s++) {
      if (F) F.novoAno();
      const A = temporada(P.A, rnd, rndD), K = temporada(P.CB, rnd, rndD);
      for (let i = 0; i < nA; i++) { pts[i][s] = A.ptsLiga[i]; let k = 0; for (const f of fases) if (K.ev[f].includes(j[i])) k++; copa[i][s] = k; }
    }
    const m = v => v.reduce((a, b) => a + b, 0) / v.length;
    return { corr: m(pts.map((p, i) => corr(p, copa[i]))), pts: pts.map(m), dp: m(pts.map(dp)), copa: m(copa.map(m)) };
  };
  const sep = rodar(false), uni = rodar(true);
  assert.ok(Math.abs(sep.corr) < 0.03, `em separado, nenhuma relação: ${sep.corr.toFixed(3)}`);
  assert.ok(uni.corr > 0.10, `com o sorteio único, pontos na liga e fases na copa andam juntos: ${uni.corr.toFixed(3)}`);
  // sozinha, cada competição dá o mesmo: pontos esperados, dispersão dos pontos e fases na copa
  const dif = Math.max(...sep.pts.map((p, i) => Math.abs(p - uni.pts[i])));
  assert.ok(dif < 1.2, `pontos esperados de cada clube: maior diferença ${dif.toFixed(2)}`);
  assert.ok(Math.abs(sep.dp - uni.dp) < 0.25 && Math.abs(sep.copa - uni.copa) < 0.05, `dispersão ${sep.dp.toFixed(2)} × ${uni.dp.toFixed(2)}; fases ${sep.copa.toFixed(3)} × ${uni.copa.toFixed(3)}`);
});
