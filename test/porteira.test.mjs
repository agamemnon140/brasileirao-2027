// A porteira de calibração (eval/porteira.mjs) leva minutos para rodar; este teste não a
// refaz. Ele fixa o que docs/DECISOES.md e a tela afirmam sobre o resultado guardado em
// eval/out/porteira.json: se alguém rodar de novo e a leitura mudar, o teste quebra.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

const R = JSON.parse(fs.readFileSync(fileURLToPath(new URL('../eval/out/porteira.json', import.meta.url)), 'utf8'));
const pp = x => +(x * 100).toFixed(2);

test('a leitura fecha: zonas não pioram no agregado, em nenhum quarto e nas caudas', () => {
  assert.equal(R.leitura, true);
  assert.deepEqual([pp(R.z1.novo), pp(R.z1.velho)], [1.02, 1.05]);
  assert.ok(R.z2.every(q => q.passa) && R.z3.passa);
  assert.deepEqual(R.z2.map(q => [pp(q.novo), pp(q.velho)]), [[1.72, 1.82], [1.95, 2.11], [0.88, 0.65], [0.86, 0.92]]);
  assert.equal(R.previsoes, 16052);
});

test('o que o registro diz ao lado: Brier de zona melhora, mais ainda antes da 1ª rodada; a cauda de 2 a 5% superestima', () => {
  const b = R.brier;
  assert.ok(b['2022–2026'].hi < 0 && b['2026'].hi < 0 && b['antes da 1ª rodada'].hi < 0);
  assert.deepEqual([b['2022–2026'].media, b['antes da 1ª rodada'].media].map(x => +x.toFixed(4)), [-0.0036, -0.0123]);
  const f = R.faixaFina.novo.find(x => x.de === 0.02);
  assert.deepEqual([pp(f.anunciado), pp(f.ocorrido)], [3.36, 2.24]);
});

test('o aviso da tela sobre os pontos antes da 1ª rodada sai destes números', () => {
  const dif = (serie, pos) => { const l = R.pontos.filter(x => x.serie === serie && x.pos === pos); return l.reduce((s, x) => s + x.novo[1] - x.real, 0) / l.length; };
  // a tela mostra o último que se salva (16º das Séries A e B): "de 3 a 4 pontos abaixo"
  const salvo = [dif('A', 16), dif('B', 16)], campeao = [dif('A', 1), dif('B', 1), dif('C', 1)];
  assert.ok(Math.min(...salvo) > -4.5 && Math.max(...salvo) < -2.95, `último a se salvar: ${salvo.map(x => x.toFixed(1))}`);
  assert.deepEqual(R.pontos.filter(x => x.serie === 'A' && x.pos === 16).map(x => x.real), [41, 44, 44, 44, 44]);
  assert.ok(Math.min(...campeao) > 3.95 && Math.max(...campeao) < 9.05, `campeão: ${campeao.map(x => x.toFixed(1))}`);
  const a17 = R.pontos.filter(x => x.serie === 'A' && x.pos === 17);
  assert.equal(a17.filter(x => x.real >= x.novo[0] && x.real <= x.novo[2]).length, 1, 'o 17º real da Série A caiu dentro da faixa simulada em 1 de 5 anos');
});

test('horizonte nas quatro séries (eval/horizonte_series.mjs): o que a tela e o registro dizem do solto, do preso e do drift zero', () => {
  const H = JSON.parse(fs.readFileSync(fileURLToPath(new URL('../eval/out/horizonte_series.json', import.meta.url)), 'utf8')).series, f = (s, n) => H[s].formas[n], pc = x => Math.round(x * 100);
  assert.deepEqual(['A', 'B', 'C', 'D'].map(s => H[s].clubes), [100, 100, 100, 352]);
  // Séries A e B: o solto abre demais e o preso de 0,95 acerta a faixa
  assert.deepEqual(['A', 'B'].map(s => [pc(f(s, 'solto 15 (no ar)').cobertura80), pc(f(s, 'preso 0,95').cobertura80)]), [[92, 84], [93, 82]]);
  for (const s of ['A', 'B']) assert.ok(!f(s, 'solto 15 (no ar)').s1 && f(s, 'preso 0,95').serve && !f(s, 'sem drift').s1, s);
  // Série C: todas dentro da folga; Série D: só o solto
  assert.ok(Object.values(H.C.formas).every(x => x.serve));
  assert.deepEqual(Object.entries(H.D.formas).filter(([, x]) => x.serve).map(([n]) => n), ['solto 15 (no ar)']);
  assert.deepEqual([pc(f('D', 'solto 15 (no ar)').cobertura80), pc(f('D', 'preso 0,95').cobertura80), pc(f('D', 'sem drift').cobertura80)], [80, 76, 68]);
  // sem drift fecha demais em A, B e D; nenhuma forma muda o Brier de zona além do acaso
  assert.deepEqual(['A', 'B', 'D'].map(s => pc(f(s, 'sem drift').cobertura80)), [58, 64, 68]);
  for (const s of 'ABCD') for (const [n, x] of Object.entries(H[s].formas)) assert.ok(n === 'solto 15 (no ar)' || x.s3 === 'igual', `${s} ${n}: ${x.s3}`);
});
