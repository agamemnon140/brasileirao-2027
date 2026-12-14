// A porteira de calibração (eval/porteira.mjs) leva minutos para rodar; este teste não a
// refaz. Ele fixa o que docs/DECISOES.md e a tela afirmam sobre o resultado guardado em
// eval/out/porteira.json: se alguém rodar de novo e a leitura mudar, o teste quebra.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

const R = JSON.parse(fs.readFileSync(fileURLToPath(new URL('../eval/out/porteira.json', import.meta.url)), 'utf8'));
// a mesma porteira sem o G4 de quatro anos (14/12/2026): é a de antes, número por número
const S = JSON.parse(fs.readFileSync(fileURLToPath(new URL('../eval/out/porteira_sem_g4.json', import.meta.url)), 'utf8'));
const pp = x => +(x * 100).toFixed(2);

test('a leitura fecha: zonas não pioram no agregado, em nenhum quarto e nas caudas', () => {
  assert.equal(R.leitura, true);
  assert.deepEqual([pp(R.z1.novo), pp(R.z1.velho)], [1.04, 1.05]);
  assert.ok(R.z2.every(q => q.passa) && R.z3.passa);
  assert.deepEqual(R.z2.map(q => [pp(q.novo), pp(q.velho)]), [[1.91, 1.82], [1.53, 2.11], [0.85, 0.65], [0.84, 0.92]]);
  assert.equal(R.previsoes, 16052);
  // sem o G4: a porteira de antes, idêntica
  assert.equal(S.leitura, true);
  assert.deepEqual([pp(S.z1.novo), pp(S.z1.velho)], [1.02, 1.05]);
  assert.deepEqual(S.z2.map(q => [pp(q.novo), pp(q.velho)]), [[1.72, 1.82], [1.95, 2.11], [0.88, 0.65], [0.86, 0.92]]);
});

test('o que o registro diz ao lado: Brier de zona melhora, mais ainda antes da 1ª rodada; a cauda de 2 a 5% superestima', () => {
  const b = R.brier;
  assert.ok(b['2022–2026'].hi < 0 && b['2026'].hi < 0 && b['antes da 1ª rodada'].hi < 0);
  assert.deepEqual([b['2022–2026'].media, b['antes da 1ª rodada'].media, b['Série A'].media].map(x => +x.toFixed(4)), [-0.0048, -0.0151, -0.006]);
  assert.deepEqual([S.brier['2022–2026'].media, S.brier['antes da 1ª rodada'].media, S.brier['Série A'].media].map(x => +x.toFixed(4)), [-0.0036, -0.0123, -0.0036], 'sem o G4');
  const f = R.faixaFina.novo.find(x => x.de === 0.02);
  assert.deepEqual([pp(f.anunciado), pp(f.ocorrido)], [3.34, 2.32]);
});

test('o aviso da tela sobre os pontos antes da 1ª rodada sai destes números', () => {
  const H = JSON.parse(fs.readFileSync(fileURLToPath(new URL('../eval/out/horizonte_series.json', import.meta.url)), 'utf8')).pontos, d = (k, f) => H[k].formas[f].desvio, dentro = (k, f) => H[k].formas[f].dentro;
  // solta (valeu até 04/12): o último a se salvar de 3 a 4 pontos abaixo, o campeão de 4 a 9 acima
  const S = 'solto 15 (no ar)', P = 'preso 0,95';
  assert.ok([d('A16', S), d('B16', S)].every(x => x < -2.95 && x > -4.5) && [d('A1', S), d('B1', S), d('C1', S)].every(x => x > 3.95 && x < 9.05));
  assert.equal(dentro('A16', S), 1, 'com a solta, o 16º real da Série A caiu dentro da faixa simulada em 1 de 5 anos');
  // presa (a publicada nas Séries A, B e C): de 1 a 2 abaixo, dentro da faixa nos cinco anos; campeão no ponto na A e 3 acima na B e na C
  assert.ok([d('A16', P), d('B16', P)].every(x => x <= -0.5 && x >= -2.05), `último a se salvar: ${d('A16', P)}, ${d('B16', P)}`);
  assert.deepEqual([dentro('A16', P), dentro('B16', P)], [5, 5]);
  assert.ok(Math.abs(d('A1', P)) < 0.5 && Math.abs(d('B1', P) - 3) < 0.5 && Math.abs(d('C1', P) - 3) < 0.5, `campeão: ${d('A1', P)}, ${d('B1', P)}, ${d('C1', P)}`);
  assert.equal(H.A16.real, 43.4);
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

test('drift nas copas (eval/copas_horizonte.mjs): nenhuma forma é melhor que a solta, o drift 30 é pior e o ruído está abaixo do que se lê', () => {
  const K = JSON.parse(fs.readFileSync(fileURLToPath(new URL('../eval/out/copas_horizonte.json', import.meta.url)), 'utf8')), F = K.formas;
  assert.equal(K.cortes.length, 30); assert.equal(K.eventos, 2720); assert.equal(K.nSims, 20000);
  assert.deepEqual(Object.entries(F).filter(([, x]) => x.vereditoK1 === 'melhor').map(([n]) => n), []);
  assert.deepEqual(Object.entries(F).filter(([, x]) => x.vereditoK1 === 'pior').map(([n]) => n), ['drift 30']);
  assert.ok(Object.values(F).every(x => x.k2), 'os favoritos caem no intervalo em todas as formas');
  assert.deepEqual(Object.entries(F).filter(([, x]) => !x.serve).map(([n]) => n), ['drift 30']);
  // a réplica do solto, com outra semente, não difere dele: é o tamanho do ruído
  assert.equal(K.ruido.veredito, 'igual'); assert.ok(Math.abs(K.ruido.replica.media) < 0.0001 && Math.abs(F['drift 30'].k1.media) > 10 * Math.abs(K.ruido.replica.media));
  assert.ok(Math.abs(F['preso 0,95'].k1.media) < 0.0003 && F['preso 0,95'].k1.hi >= 0, 'o preso de 0,95 não se distingue do solto');
  // a até duas datas, nenhuma forma difere (o intervalo de todas cobre o zero)
  assert.ok(Object.values(F).every(x => !x.k3 || x.vereditoK3 === 'igual'));
  // com os mesmos sorteios, até 0,00025; a réplica, com outra semente, é só ruído de sorteio. O drift 30, que já é
  // pior de longe, passou a +0,00055 [−0,0014; +0,0024] com a força própria dos estrangeiros (14/12): fica de fora
  assert.ok(Object.entries(F).every(([n, x]) => !x.k3 || n === 'drift 30' || Math.abs(x.k3.media) <= (n.includes('réplica') ? 0.0005 : 0.00025)), 'com os mesmos sorteios, até 0,00025; a réplica, com outra semente, é só ruído de sorteio');
  // 05/12: a forma que vai ao ar (a volta é do clube, com o estrangeiro preso) não se distingue da solta, na régua de
  // 04/12; a primeira versão da regra, com o estrangeiro solto, também não
  const pc = F['por clube (no ar)'], ps = F['por clube, estrangeiro solto'];
  for (const x of [pc, ps]) { assert.equal(x.vereditoK1, 'igual'); assert.ok(x.serve && x.k2 && Math.abs(x.k1.media) < 0.0003 && x.k1.lo < 0 && x.k1.hi >= 0); }
  assert.deepEqual(Object.keys(F).slice(0, 3), ['solto 15 (até 05/12)', 'por clube (no ar)', 'por clube, estrangeiro solto']);
  // na Copa do Brasil não há estrangeiro: as duas formas "por clube" dão o mesmo número
  assert.deepEqual(K.porCopa['por clube (no ar)'].CB, K.porCopa['por clube, estrangeiro solto'].CB);
  // ao lado, o que pesou na decisão: brasileiro preso e estrangeiro solto anuncia MENOS títulos de brasileiros na
  // Libertadores (ocorreram 5 em 5) do que todos soltos; com o estrangeiro preso, mais
  const L = K.brasileirosNaLibertadores; assert.ok(L['por clube, estrangeiro solto'] < L['solto 15 (até 05/12)'] && L['solto 15 (até 05/12)'] < L['por clube (no ar)'] && L['por clube (no ar)'] < 5);
});
