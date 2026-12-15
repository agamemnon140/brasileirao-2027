// Estudos de 14/12/2026 (eval/memoria_longa.mjs, eval/libertadores.mjs, eval/brasil_paises.mjs):
// levam de segundos a minutos e não rodam aqui. O teste fixa o que docs/DECISOES.md afirma sobre
// os resultados guardados em eval/out e confere que o motor usa o que eles mandam usar.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

const ler = a => JSON.parse(fs.readFileSync(fileURLToPath(new URL(`../${a}`, import.meta.url)), 'utf8'));
const FE = ler('eval/out/forca_estrangeiros.json'), ML = ler('eval/out/memoria_longa.json'), LIB = ler('eval/out/libertadores.json'), BP = ler('eval/out/brasil_paises.json'), INT = ler('eval/out/integrado.json'), P = ler('data/2027/parametros.json');

test('G4 de quatro anos (14/12): M1 e M3 passaram, M2 falhou na borda; saiu do motor às 11h53', () => {
  assert.equal(ML.ajuste.com.g4, 0.226); assert.equal(P.serieA.g4, undefined);
  assert.ok(ML.M1.passa && !ML.M2.passa && ML.M2.com.h1 && !ML.M2.com.h2 && ML.M2.com.h3);
  assert.ok(ML.M2.com.quedaExata < 0.05 && ML.M2.sem.quedaExata >= 0.05, 'H2 na borda: 4,4% com a peça, 5,5% sem');
});

test('Libertadores como receita (14/12): nenhuma das três passa; anda junto com o G4', () => {
  for (const k of ['L1', 'L2', 'L3']) assert.equal(LIB.candidatas[k].passa, false, k);
  assert.ok(LIB.candidatas.L1.coeficientes.lib1 < 0.05, 'jogar a Libertadores no ano não acrescenta');
  assert.ok(LIB.correlacaoG4Lib > 0.8);
  assert.equal(LIB.participantes[2007].length, 6); assert.equal(LIB.participantes[2026].length, 8);
});

test('Brasil × outros países (14/12): degraus refeitos na escala do G4 (D1) estão no motor; força por copa (D2) não passa', () => {
  assert.ok(BP.D1.entra && !BP.D2.passa);
  const kg = INT.KG['paises 2022-2026'];
  for (const [s, v] of Object.entries(BP.degraus.KG)) assert.equal(kg.rho[s].v, v, s);
  // todos os países sobem perto de 0,045: a média da Série A subiu com o G4
  for (const s of Object.keys(BP.degraus.KG)) { const d = BP.degraus.KG[s] - BP.degraus.KA[s]; assert.ok(d > 0.035 && d < 0.05, `${s} ${d}`); }
  const e = BP.ensaio;
  assert.ok(e.D1.SULA.titulo.BRA < e['degraus de antes (partida sem o G4)'].SULA.titulo.BRA - 0.04, 'Sul-Americana: menos título brasileiro');
});

test('força própria do estrangeiro (14/12): F1 passa, F2 não; o bloco "outros" da Libertadores não se mexe', () => {
  assert.ok(FE.F1.passa && !FE.F2.passa && FE.kappa[0] > 0.1);
  const s = n => FE.ensaio[n].LIB.semis.outros;
  assert.ok(!s('D1 com a força do clube').dentro && Math.abs(s('D1 com a força do clube').previsto - s('D1').previsto) < 0.5);
  assert.ok(FE.ensaio['D1 com a força do clube'].LIB.clubes.findIndex(([t]) => t === 'Boca Juniors') < 4, 'Boca entre os quatro mais prováveis');
  // não passou na régua, mas entrou por decisão do dono (14/12): a KGF é a dela; desde 11h53 o motor
  // usa a KIF (a mesma forma, com a partida sem o G4), de onde saem os degraus e o κ
  const kgf = INT.KGF['paises 2022-2026'], kif = INT.KIF['paises 2022-2026'];
  assert.equal(kgf.forcaConmebol.v, FE.kappa[0]);
  for (const [s, v] of Object.entries(FE.degraus.P3)) assert.equal(kgf.rho[s].v, v, s);
  assert.equal(P.continentais.forcaConmebol, kif.forcaConmebol.v); for (const [s, x] of Object.entries(kif.rho)) assert.equal(P.continentais.pais[s], x.v, s);
});

test('mata-mata (14/12): mando calibrado, nenhum efeito próprio passa', () => {
  const MM = ler('eval/out/mata_mata.json'), a = MM.A['mata-mata (sem as finais em campo neutro)'];
  assert.ok(a.todos.diferenca.lo < 0 && a.todos.diferenca.hi > 0, 'mando do mata-mata calibrado');
  assert.ok(a['mandante ARG'].diferenca.lo < 0 && a['mandante ARG'].diferenca.hi > 0, 'argentino em casa calibrado');
  for (const k of Object.values(MM.K)) { assert.equal(k.passa, false); assert.ok(Math.abs(k.coeficiente[0]) < 0.05); }
});

test('degrau do estrangeiro por copa (14/12): coeficientes perto de zero, nenhuma entra, o motor não muda', () => {
  const S = ler('eval/out/por_copa.json'), C = S.coeficientes;
  assert.deepEqual(C['C1 (Argentina)'].argLibMenosSula, [0.04, 0.059]); assert.deepEqual(C['C2 (outros)'].outLibMenosSula, [0.007, 0.046]);
  for (const n of ['C1 (Argentina)', 'C2 (outros)', 'C3 (as duas)']) { assert.equal(S.E1[n].passa, false, n); assert.equal(S.E2[n].passa, false, n); }
  assert.equal(S.escolhida, null);
  // o motor no ar do estudo é o da KGF (o de então), e os classificados de fora na Libertadores ficam abaixo da faixa
  assert.deepEqual(C['motor no ar'].degraus, Object.fromEntries(Object.entries(INT.KGF['paises 2022-2026'].rho).map(([k, x]) => [k, x.v])));
  assert.deepEqual(S.E2['motor no ar'].lib.outros.classificados, { previsto: 33.4, real: 28, faixa: [29, 38], dentro: false });
  assert.deepEqual(S.aoLado.ordemNoGrupo[1].BRA, [24, 21.1, 24]);
});

test('degrau só na Libertadores e G4 contra o bônus da Libertadores (14/12): nada entra pela régua', () => {
  const D = ler('eval/out/libertadores_degrau.json'), G = ler('eval/out/g4_ou_libertadores.json');
  assert.equal(D.escolhido, -0.2); assert.equal(D.entra, false); assert.equal(D.J1.passa, false); assert.equal(D.J2.passa, true); assert.equal(D.J3.passa, true);
  assert.deepEqual([0, -0.1, -0.2].map(l => D.grade[l].oitavas.outros.previsto), [69, 61.4, 54.1]);
  assert.equal(D.aoLado['-0.1'].J3, true); assert.deepEqual(D.aoLado['-0.1'].J2.outros.pontosPorJogo, [1.09, 1.09]);
  assert.equal(G.passa, false); assert.equal(G.passaG4q, false); assert.ok(G.comparacoes['B1 × G4 (a régua)'].todo.lo > 0);
  assert.deepEqual(G.clubes2027.Mirassol, { g4: 1, libertadores2027: false, sai: 0.057, entra: 0, g4q: G.clubes2027.Mirassol.g4q });
});

test('degrau por fase na Libertadores e só Flamengo e Palmeiras (14/12): nada entra pela régua', () => {
  const F = ler('eval/out/libertadores_fases.json'), FP = ler('eval/out/flamengo_palmeiras.json');
  assert.deepEqual(F.dono, { J1: false, J2: true, J3: true, entra: false });
  const c = n => { const a = F.formas[n].confrontos.porAdversario; return [+(a.BRA.previsto + a.ARG.previsto).toFixed(1), a.BRA.real + a.ARG.real, a.BRA.n + a.ARG.n]; };
  assert.deepEqual(c('+0,00 / +0,00'), [8.9, 7.5, 30]); assert.deepEqual(c('−0,10 / −0,10'), [7.4, 7.5, 30]); assert.deepEqual(c('−0,10 / −0,20'), [5.8, 7.5, 30]);
  assert.equal(FP.escolhida, null); assert.equal(FP.comparacoes['FP × G4'].a, false); assert.ok(FP.comparacoes['E3 × G4'].recente.lo > 0);
  assert.deepEqual(FP.e3[2026], ['Flamengo', 'Palmeiras']);
});

test('confrontos de mata-mata da Libertadores, Brasil ou Argentina × os outros (14/12)', () => {
  const C = ler('eval/out/confrontos_libertadores.json'), J = C.jogoAJogo;
  assert.equal(C.reais.length, 62); assert.equal(C.reais.filter(x => x.endsWith('; 1')).length, 14);
  assert.deepEqual([J['0,00 / 0,00'].todos, J['−0,10 / −0,20'].todos, J['0,00 / 0,00'].real, J['0,00 / 0,00'].n], [8.9, 5.8, 6, 30]);
  assert.deepEqual(J['0,00 / 0,00'].porAdversario, { BRA: [6.4, 6, 22], ARG: [2.5, 0, 8] });
});

test('Libertadores (14/12): −0,10 para os de fora do Brasil e da Argentina, só nela', async () => {
  const { lerEntradas } = await import('../scripts/projecao.mjs'), { estadoDe, AJUSTES_PADRAO, cfgDe } = await import('../engine/projecao.mjs'), { preparar } = await import('../engine/competicoes.mjs');
  const E = lerEntradas(), C = Object.fromEntries(E.competicoes.map(c => [c.id, c]));
  assert.equal(P.continentais.libertadoresForaBrArg, -0.1); assert.equal(C.LIB.degrauForaBrArg, -0.1);
  for (const id of ['SULA', 'RECOPA', 'CB', 'A']) assert.equal(C[id].degrauForaBrArg, undefined, id);
  const est = estadoDe(E, { ajustes: AJUSTES_PADRAO }), cfg = cfgDe(AJUSTES_PADRAO), L = preparar(C.LIB, est, cfg), S = preparar(C.SULA, est, cfg);
  for (const t of ['Boca Juniors', 'Independiente del Valle', 'Palmeiras']) {
    const i = C.LIB.times.indexOf(t), k = E.clubes[t].pais && E.clubes[t].pais !== 'BRA' && E.clubes[t].pais !== 'ARG' ? Math.exp(-0.1) : 1;
    assert.ok(Math.abs(L.at0[i] - est.forca.atk[t] * k) < 1e-12 && Math.abs(L.df0[i] - est.forca.def[t] / k) < 1e-12, t);
    assert.ok(Math.abs(S.lib.at0[i] - L.at0[i]) < 1e-12, `${t}: a Libertadores dentro da Sul-Americana também`);
  }
  const j = C.SULA.times.indexOf('Independiente del Valle'); if (j >= 0) assert.equal(S.at0[j], est.forca.atk['Independiente del Valle']);
});

test('memória do ano anterior e o intervalo entre campeonatos (14/12): G passa; com Flamengo e Palmeiras empata com o G4', () => {
  const M = ler('eval/out/memoria_intervalo.json');
  assert.deepEqual([M.intervalo[2025], M.intervalo[2026], M.intervalo[2027]], [111, 52, 56]);
  assert.equal(M.G.passa, true); assert.deepEqual(M.G.g, [0.124, 0.063]); assert.equal(M.niveis['2026 (52)'].melhor, 0.5);
  assert.ok(M.aoLado.G.todo.lo > 0, 'G sozinha piora contra o G4');
  const gf = M.aoLado['G com Flamengo e Palmeiras']; assert.ok(gf.todo.lo < 0 && gf.de2019a2025.lo < 0 && gf.confirma2026.media < 0);
});

test('o G4 sai (14/12): bônus de Flamengo e Palmeiras; o intervalo ficou fora; porteira passa', () => {
  const C = ler('eval/out/consolidado.json'), PI = ler('eval/out/porteira_bonus.json');
  assert.deepEqual(C.intervalo, { livre: [-0.014, 0.097], noMotor: false, dias2027: 56 });
  assert.deepEqual(P.serieA, C.parametros2027.serieA); assert.deepEqual(P.serieA, { memoria: 0.147, flamengoPalmeiras: 0.225, promovido: -0.096 }, 'desde 15/12 (W, um ajuste com os quatro estaduais); em 14/12: 0,146, 0,226, −0,102');
  assert.equal(PI.leitura, true);
  const r = C['fechamento × fechamento com o G4 (o que estava no ar até 14/12) [todos os jogos]']; assert.ok(r.agregado.lo < 0 && r.agregado.hi > 0, 'empate com o G4');
});
