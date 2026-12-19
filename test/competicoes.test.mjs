// As competições de 2027 sobre a força única: estado, formatos e Monte Carlo.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { montarEstado, simMC, umaTemporada, contextoDoJogo, jogosComChances, preparar } from '../engine/competicoes.mjs';

const ler = rel => JSON.parse(fs.readFileSync(fileURLToPath(new URL('../' + rel, import.meta.url)), 'utf8'));
const clubes = ler('data/2027/clubes.json').clubes, P = ler('data/2027/parametros.json'), todas = ler('data/2027/competicoes.json').competicoes;
const comps = todas.filter(c => !c.aguardando), C = Object.fromEntries(comps.map(c => [c.id, c]));
const estado = montarEstado({ clubes, P, comps });
const soma = (r, de, id) => r.linhas.reduce((s, l) => s + l[de][id], 0);
const perto = (v, alvo, rotulo) => assert.ok(Math.abs(v - alvo) < 1e-6, `${rotulo}: ${v} ≠ ${alvo}`);

test('Monte Carlo: as chances somam o número de vagas de cada zona e de cada evento', () => {
  const R = Object.fromEntries(comps.map(c => [c.id, simMC(c, estado, { nS: 600, seed: 3 })]));
  for (const c of comps) {
    // com grupos, a zona vale em cada grupo: 16 na Série D, oito nas copas continentais
    const tabelas = c.grupos ? c.grupos.length : c.tipo === 'copa' ? 8 : 1;
    for (const z of c.zonas) perto(soma(R[c.id], 'zonas', z.id), 100 * (z.ate - z.de + 1) * tabelas, `${c.id} ${z.id}`);
    perto(soma(R[c.id], 'ev', 'titulo'), 100, `${c.id} título`);
    if (c.tipo !== 'copa') for (const l of R[c.id].linhas) perto(l.posF.reduce((a, b) => a + b, 0), 100, `${c.id} ${l.time} posições`);
    assert.equal(R[c.id].linhas.length, c.times.length);
  }
  perto(soma(R.B, 'ev', 'acesso'), 400, 'Série B: quatro sobem');
  perto(soma(R.C, 'ev', 'acesso'), 400, 'Série C: quatro sobem'); perto(soma(R.C, 'ev', 'final'), 200, 'Série C: dois na final');
  for (const id of ['A1', 'A2']) { perto(soma(R[id], 'ev', 'semi'), 400, id + ' semi'); perto(soma(R[id], 'ev', 'final'), 200, id + ' final'); perto(soma(R[id], 'ev', 'vice'), 100, id + ' vice'); }
  perto(soma(R.A2, 'ev', 'acesso'), 200, 'A2: sobem os dois finalistas');
  assert.equal(R.A1.linhas[0].ev.acesso, undefined, 'no A1 não há acesso');
  // quem sobe na B: ou veio direto ou passou pelo playoff
  for (const l of R.B.linhas) assert.ok(l.ev.acesso >= l.zonas.direto - 1e-9 && l.ev.acesso <= l.zonas.direto + l.zonas.playoff + 1e-9, l.time);
  assert.deepEqual([R.A.mandoSorteado, R.B.mandoSorteado, R.C.mandoSorteado, R.A1.mandoSorteado, R.A2.mandoSorteado], [false, false, true, false, false]);
  assert.deepEqual([R.A1.tabelaOficial, R.A2.tabelaOficial, R.A.tabelaOficial, R.B.tabelaOficial], [true, true, true, false]);
});

test('mesma semente, mesma projeção; outra semente, outra', () => {
  const a = simMC(C.A1, estado, { nS: 300, seed: 11 }), b = simMC(C.A1, estado, { nS: 300, seed: 11 }), c = simMC(C.A1, estado, { nS: 300, seed: 12 });
  assert.deepEqual(a, b);
  assert.notDeepEqual(a.linhas.map(l => l.pts), c.linhas.map(l => l.pts));
});

test('Série B, uma temporada: playoff 3º × 6º e 4º × 5º, ida na casa do pior, e sobem os dois primeiros e os dois vencedores', () => {
  for (const seed of [1, 2, 3, 4, 5]) {
    const T = umaTemporada(C.B, estado, seed), cl = T.classificacao.map(l => l.time), po = T.fases;
    assert.equal(T.jogos.length, 380); assert.equal(po.length, 2);
    assert.deepEqual(po.map(p => [p.melhor, p.pior]), [[cl[2], cl[5]], [cl[3], cl[4]]]);
    for (const p of po) { assert.deepEqual(p.jogos.map(j => j.casa), [p.pior, p.melhor]); if (!p.penaltis) { const gm = p.jogos[0].gf + p.jogos[1].gc, gp = p.jogos[0].gc + p.jogos[1].gf; assert.equal(p.vencedor, gm > gp ? p.melhor : p.pior); } }
    assert.deepEqual(T.eventos.acesso, [cl[0], cl[1], po[0].vencedor, po[1].vencedor]);
    assert.ok(T.classificacao.every(l => l.J === 38));
  }
});

test('Série C, uma temporada: 23 jogos cada, quadrangulares 1-4-5-8 e 2-3-6-7, sobem os dois primeiros de cada, final entre os líderes', () => {
  for (const seed of [1, 2, 3]) {
    const T = umaTemporada(C.C, estado, seed), cl = T.classificacao.map(l => l.time), [q, fin] = T.fases;
    assert.equal(T.jogos.length, 276); assert.ok(T.classificacao.every(l => l.J === 23)); assert.equal(T.mandoSorteado, true);
    const mandos = Object.fromEntries(cl.map(t => [t, 0])); T.jogos.forEach(j => mandos[j.casa]++);
    assert.ok(Object.values(mandos).every(v => v === 11 || v === 12), 'mando equilibrado');
    assert.deepEqual(q.grupos.map(g => g.linhas.map(l => l.time).sort()), [[cl[0], cl[3], cl[4], cl[7]].sort(), [cl[1], cl[2], cl[5], cl[6]].sort()]);
    for (const g of q.grupos) { assert.equal(g.jogos.length, 12); assert.equal(g.linhas.reduce((s, l) => s + l.SG, 0), 0); assert.ok(g.jogos.every(j => j.rodada > 23)); }
    assert.deepEqual([...T.eventos.acesso].sort(), q.grupos.flatMap(g => g.linhas.slice(0, 2).map(l => l.time)).sort());
    assert.deepEqual([...T.eventos.final].sort(), q.grupos.map(g => g.linhas[0].time).sort());
    assert.equal(fin.jogos.length, 2); assert.ok(T.eventos.final.includes(T.eventos.titulo[0]));
  }
});

test('adversários prováveis: a chance de jogar a fase é a soma dos adversários (um no mata-mata, três no quadrangular)', () => {
  const ver = (comp, fase, porTemporada) => {
    const R = simMC(comp, estado, { nS: 400, seed: 5 });
    for (const l of R.linhas) {
      const s = (l.adv[fase] || []).reduce((a, x) => a + x[1], 0), base = l.naFase[fase] || 0;
      perto(s, porTemporada * base, `${comp.id} ${fase} ${l.time}`);
      assert.ok(base <= 100 + 1e-9);
    }
    return R;
  };
  const A1 = ver(C.A1, 'quartas', 1);
  perto(soma(A1, 'naFase', 'quartas'), 800, 'A1: oito nas quartas'); perto(soma(A1, 'naFase', 'final'), 200, 'A1: dois na final');
  ver(C.C, 'quadrangular', 3);
  const CB = ver(C.CB, 'fase1', 1);
  for (const j of C.CB.tabela) assert.deepEqual(CB.linhas.find(l => l.time === j.casa).adv.fase1, [[j.fora, 100]], 'a 1ª fase já sorteada: o adversário é certo');
});

test('Paulistão, uma temporada: A1 com a tabela oficial, quartas 1 × 8 em jogo único na casa do melhor, final em dois jogos; A2 toda em ida e volta', () => {
  const T = umaTemporada(C.A1, estado, 7), cl = T.classificacao.map(l => l.time), q = T.fases.filter(f => f.fase === 'quartas');
  assert.equal(T.mandoSorteado, false);
  assert.deepEqual(T.jogos.map(j => [j.casa, j.fora, j.rodada]), C.A1.tabela.map(j => [j.casa, j.fora, j.rodada]), 'os jogos simulados são os da tabela, com o mando publicado');
  assert.deepEqual(q.map(f => [f.melhor, f.pior]), [[cl[0], cl[7]], [cl[1], cl[6]], [cl[2], cl[5]], [cl[3], cl[4]]]);
  assert.ok(q.every(f => f.jogos.length === 1 && f.jogos[0].casa === f.melhor));
  assert.deepEqual(T.fases.map(f => f.fase), ['quartas', 'quartas', 'quartas', 'quartas', 'semis', 'semis', 'final']);
  assert.equal(T.fases.at(-1).jogos.length, 2);
  assert.deepEqual([...T.eventos.semi].sort(), q.map(f => f.vencedor).sort());
  const T2 = umaTemporada(C.A2, estado, 7);
  assert.deepEqual(T2.jogos.map(j => [j.casa, j.fora, j.rodada]), C.A2.tabela.map(j => [j.casa, j.fora, j.rodada]), 'A2 com a tabela da FPF');
  assert.ok(T2.fases.every(f => f.jogos.length === 2)); assert.deepEqual([...T2.eventos.acesso].sort(), [...T2.eventos.final].sort());
  assert.deepEqual(umaTemporada(C.A1, estado, 7), T, 'mesma semente, mesma temporada');
});

test('desconto do clube de Série A vale só dentro do Paulistão e só contra quem não é da Série A', () => {
  const base = contextoDoJogo(C.A1, estado, 'Palmeiras', 'Santos'), d = P.descontoSerieANoPaulistao, { total: T, pesoCasa: H } = P.paulistao;
  perto(base.total, T, 'entre dois da Série A'); perto(base.pesoCasa, H, 'entre dois da Série A');
  perto(contextoDoJogo(C.A1, estado, 'Juventus', 'Noroeste').total, T, 'entre dois de fora da Série A');
  // contra um sem série, o desconto da Série A e (IE4) a outra metade do estado do sem série
  const e = P.estado.SP, casaA = contextoDoJogo(C.A1, estado, 'Palmeiras', 'Juventus'), foraA = contextoDoJogo(C.A1, estado, 'Juventus', 'Palmeiras');
  perto(casaA.total * casaA.pesoCasa, T * H * Math.exp(d - e), 'Série A em casa: menos gols marcados');
  perto(casaA.total * (1 - casaA.pesoCasa), T * (1 - H) * Math.exp(-(d - e)), 'Série A em casa: mais gols sofridos');
  perto(foraA.total * foraA.pesoCasa, T * H * Math.exp(e - d), 'Série A fora');
  // contra um da Série C, só a metade do estado (a C não leva estado); entre dois da Série B, nada
  const dc = contextoDoJogo(C.A1, estado, 'Portuguesa-SP', 'Guarani'); perto(dc.total * dc.pesoCasa, T * H * Math.exp(e), 'Série D × Série C');
  perto(contextoDoJogo(C.A1, estado, 'Botafogo-SP', 'Ferroviária').pesoCasa, H, 'entre dois da Série B');
  assert.equal(casaA.Ka, undefined, 'estadual sem normalizador, como nos backtests');
  const liga = contextoDoJogo(C.A, estado, 'Palmeiras', 'Santos');
  assert.deepEqual([liga.total, liga.pesoCasa, liga.w], [2.46, 0.6, 1]); assert.ok(liga.Ka > 0.9 && liga.Ka < 1.1);
  // a simulação vê os mesmos gols esperados que o replay: normalizar a força não muda o λ
  const prep = preparar(C.A1, estado), i = prep.idx.Palmeiras, j = prep.idx.Juventus, g = prep.gols(i, j);
  perto(g.mc * prep.at0[i] * prep.df0[j], casaA.total * casaA.pesoCasa * estado.forca.atk.Palmeiras * estado.forca.def.Juventus, 'λ do mandante');
});

test('jogo real: mexe na força dos dois clubes em todas as competições, fixa o placar na tabela e some das chances abertas', () => {
  const jogo = { comp: 'A1', casa: 'Juventus', fora: 'São Bernardo', gc: 3, gf: 0, data: '2027-01-10', rodada: 1 };
  const e2 = montarEstado({ clubes, P, comps, resultados: [jogo] });
  assert.ok(e2.forca.atk.Juventus > estado.forca.atk.Juventus && e2.forca.def.Juventus < estado.forca.def.Juventus, 'quem goleou ataca e defende melhor');
  assert.ok(e2.forca.atk['São Bernardo'] < estado.forca.atk['São Bernardo'], 'quem perdeu cai — e joga a Série B com essa força');
  assert.equal(e2.forca.atk.Palmeiras, estado.forca.atk.Palmeiras); assert.deepEqual(e2.K, estado.K, 'os normalizadores são os da força de partida');
  assert.equal(e2.previsoes.length, 1); perto(e2.previsoes[0].pH + e2.previsoes[0].pD + e2.previsoes[0].pA, 1, 'previsão da véspera');
  const T = umaTemporada(C.A1, e2, 5, { reais: [jogo] }), j = T.jogos.find(x => x.casa === 'Juventus' && x.fora === 'São Bernardo');
  assert.deepEqual([j.gc, j.gf, j.real], [3, 0, true]);
  const r = simMC(C.A1, e2, { nS: 200, reais: [jogo] });
  assert.equal(r.jogosRealizados, 1);
  assert.ok(r.linhas.find(l => l.time === 'Juventus').pts > simMC(C.A1, estado, { nS: 200 }).linhas.find(l => l.time === 'Juventus').pts + 1.5);
  assert.deepEqual(jogosComChances(C.A1, e2, { reais: [jogo] })[0].placar, [3, 0]);
  // o "e se" entra depois dos jogos reais e mexe na força do mesmo jeito
  const e3 = montarEstado({ clubes, P, comps, extras: [jogo] });
  assert.deepEqual(e3.forca, e2.forca);
  assert.throws(() => simMC(C.B, estado, { nS: 10, reais: [{ comp: 'B', casa: 'Botafogo', fora: 'Internacional', gc: 1, gf: 0 }] }), /não há tabela oficial/);
  assert.throws(() => simMC(C.A1, estado, { nS: 10, reais: [{ comp: 'A1', casa: 'Palmeiras', fora: 'Capivariano', gc: 1, gf: 0 }] }), /sem jogo correspondente/, 'mando trocado não casa com a tabela');
});

test('antes da tabela não há lista de jogos; com tabela, cada jogo tem as três chances somando 100%', () => {
  assert.deepEqual(jogosComChances(C.B, estado), []);
  const js = jogosComChances(C.A1, estado);
  assert.equal(js.length, 64);
  for (const j of js) perto(j.pH + j.pD + j.pA, 1, `${j.casa} x ${j.fora}`);
  const pj = js.find(j => j.casa === 'Capivariano' && j.fora === 'Palmeiras');
  assert.ok(pj.pA > pj.pH, 'Palmeiras favorito mesmo fora e com o desconto');
});

// Carioca, Mineiro e Gaúcho (14/12/2026, noite): dois grupos de seis jogando contra o outro grupo,
// mata-mata, a copa dos eliminados nas quartas e a queda (engine/competicoes.mjs, gruposCruzados).
test('estaduais em grupos cruzados: quartas dentro do grupo, semifinal pela chave de cada estado, copa dos eliminados, queda e classificação geral', async () => {
  const { temporada, tiposDasFases } = await import('../engine/competicoes.mjs'), { mulberry32 } = await import('../engine/rng.mjs');
  assert.deepEqual(tiposDasFases(C.CARIOCA), { quartas: 'unico', semis: 'idaVolta', final: 'unico', 'taca-rio-semis': 'idaVolta', 'taca-rio-final': 'unico', rebaixamento: 'grupos' });
  assert.deepEqual(tiposDasFases(C.MINEIRO), { quartas: 'idaVolta', semis: 'idaVolta', final: 'idaVolta', 'inconfidencia-semis': 'idaVolta', 'inconfidencia-final': 'idaVolta' });
  for (const id of ['CARIOCA', 'MINEIRO', 'GAUCHO']) {
    const comp = C[id], prep = preparar(comp, estado), queda = comp.fases.queda.n, grupoDe = new Map(comp.grupos.flatMap((g, k) => g.times.map(t => [prep.idx[t], k])));
    for (let s = 0; s < 40; s++) {
      const R = temporada(prep, mulberry32(100 + s), mulberry32(900 + s), true), d = R.detalhe, porFase = f => d.fases.filter(x => x.fase === f);
      // as quartas: 1º × 4º e 2º × 3º de cada grupo, pela tabela do grupo
      const og = d.grupos.map(g => g.linhas.map(l => l.i)), q = porFase('quartas');
      assert.deepEqual(q.map(x => [x.melhor, x.pior]), og.flatMap(o => [[o[0], o[3]], [o[1], o[2]]]), `${id}: quartas`);
      for (const x of q) assert.equal(x.jogos.length, comp.fases.quartas === 'idaVolta' ? 2 : 1);
      const sem = porFase('semis');
      if (comp.fases.chaveSemis === 'grupo') for (const x of sem) assert.equal(grupoDe.get(x.melhor), grupoDe.get(x.pior), `${id}: semifinal dentro do grupo`);
      const fin = porFase('final')[0];
      assert.equal(fin.jogos.length, comp.fases.final === 'idaVolta' ? 2 : 1);
      // a classificação geral: os 12, o campeão em 1º, o vice em 2º, o campeão da copa dos eliminados em 5º, a queda no fim
      assert.equal(new Set(R.geral).size, 12); assert.equal(R.geral[0], R.ev.titulo[0]); assert.equal(R.geral[1], R.ev.vice[0]); assert.equal(R.geral[4], R.ev.consolacao[0]);
      assert.deepEqual([...R.geral.slice(12 - queda)].sort(), [...R.ev.rebaixado].sort(), `${id}: quem cai fecha a classificação`);
      assert.ok(R.ev.rebaixado.every(i => R.pos[i] >= 4), `${id}: cai só quem não foi às quartas`);
      assert.ok(R.ev.semi.every(i => R.pos[i] < 4) && R.ev.consolacao.every(i => R.pos[i] < 4 && !R.ev.semi.includes(i)), `${id}: a copa dos eliminados é dos eliminados nas quartas`);
      if (comp.fases.queda.tipo === 'grupo') { const g = d.fases.find(x => x.fase === 'rebaixamento').grupos[0]; assert.equal(g.jogos.length, 12); assert.deepEqual(g.ordem.slice(-queda), R.geral.slice(-queda)); }
    }
    // a final do Carioca em campo neutro: entre iguais, metade dos gols para cada lado
    if (comp.fases.final === 'neutro') { const a = prep.idx.Bangu, b = prep.idx.Madureira, g = prep.neutro(a, b); perto(g.mc, g.mf, `${id}: campo neutro`); }
  }
  // placar real de uma fase que o formato não tem é recusado; o da copa dos eliminados entra
  const reais = [{ comp: 'CARIOCA', casa: 'Bangu', fora: 'Madureira', gc: 1, gf: 0, fase: 'taca-rio-semis', data: '2027-02-20' }];
  assert.doesNotThrow(() => preparar(C.CARIOCA, estado, undefined, reais));
  assert.throws(() => preparar(C.CARIOCA, estado, undefined, [{ ...reais[0], fase: 'terceiro-lugar' }]), /fase "terceiro-lugar"/);
});

test('sem série vale como Série D (W, 15/12/2026): sem degrau do estadual nem paulista; o estado vale para os dois', () => {
  const pecas = t => estado.partida[t].pecas.map(([r]) => r);
  for (const t of ['Americano', 'Villa Nova', 'Passo Fundo', 'Juventus']) { assert.equal(clubes[t].serie, null); assert.ok(!pecas(t).some(r => r.startsWith('degrau do estadual') || r === 'degrau paulista'), t); }
  // sem série e Série D do mesmo estado, sem outra peça: a mesma força
  for (const [n, d] of [['Americano', 'Madureira'], ['Villa Nova', 'North'], ['Passo Fundo', 'Brasil-RS']]) if (pecas(d).length === pecas(n).length) assert.equal(estado.partida[n].rho, estado.partida[d].rho, `${n} × ${d}`);
});

// ------------------------------------------------ os seis estaduais de 15/12/2026 (regulamentos de 2027)

const umaDe = async (id, n, f) => {
  const { temporada } = await import('../engine/competicoes.mjs'), { mulberry32 } = await import('../engine/rng.mjs'), comp = C[id], prep = preparar(comp, estado);
  for (let s = 0; s < n; s++) { const R = temporada(prep, mulberry32(100 + s), mulberry32(900 + s), true), d = R.detalhe; f({ R, d, ord: R.ord, pos: R.ord && new Map(R.ord.map((i, k) => [i, k])), fase: x => d.fases.filter(y => y.fase === x), comp, prep }); }
};
const somaDe = (jogos, i) => jogos.reduce((t, j) => { if (j.c !== i && j.f !== i) return t; const p = j.c === i ? j.gc : j.gf, q = j.c === i ? j.gf : j.gc; return { P: t.P + (p > q ? 3 : p === q ? 1 : 0), V: t.V + (p > q ? 1 : 0), SG: t.SG + p - q, GP: t.GP + p }; }, { P: 0, V: 0, SG: 0, GP: 0 });
const melhorQue = (a, b) => a.P - b.P || a.V - b.V || a.SG - b.SG || a.GP - b.GP;

test('turno único com semifinais (SC, PE, BA, CE): quem pega quem, quem manda e a classificação final de cada regulamento', async () => {
  const { tiposDasFases } = await import('../engine/competicoes.mjs');
  assert.deepEqual(tiposDasFases(C.CATARINENSE), { semis: 'unico', terceiro: 'idaVolta', final: 'idaVolta' });
  assert.deepEqual(tiposDasFases(C.PERNAMBUCANO), { fase2: 'idaVolta', semis: 'unico', final: 'idaVolta' });
  assert.deepEqual(tiposDasFases(C.BAIANO), { semis: 'unico', final: 'unico' });
  assert.deepEqual(tiposDasFases(C.CEARENSE), { semis: 'unico', terceiro: 'unico', final: 'idaVolta' });
  for (const id of ['CATARINENSE', 'PERNAMBUCANO', 'BAIANO', 'CEARENSE']) await umaDe(id, 60, ({ R, d, ord, pos, fase, comp }) => {
    const f = comp.fases, semis = fase('semis'), fin = fase('final')[0], seg = fase('fase2'), todos = [...d.liga, ...seg.flatMap(x => x.jogos), ...semis.flatMap(x => x.jogos)];
    if (f.segunda) {
      assert.deepEqual(seg.map(x => [x.melhor, x.pior]), [[ord[3], ord[4]], [ord[2], ord[5]]], `${id}: 4º × 5º e 3º × 6º`);
      assert.deepEqual(semis.map(x => [x.melhor, x.pior]), [[ord[0], seg[0].vencedor], [ord[1], seg[1].vencedor]], `${id}: 1º e 2º esperam`);
    } else assert.deepEqual(semis.map(x => [x.melhor, x.pior]), [[ord[0], ord[3]], [ord[1], ord[2]]], `${id}: 1º × 4º e 2º × 3º`);
    for (const x of semis) { assert.equal(x.jogos.length, 1); assert.equal(x.jogos[0].c, x.melhor, `${id}: semifinal na casa do melhor`); }
    // quem decide em casa: a 1ª fase (SC, PE) ou a campanha somada até ali (BA, CE)
    for (const x of [fin, ...fase('terceiro')]) {
      assert.equal(x.jogos.at(-1).c, x.melhor);
      if (f.mando === 'liga') assert.ok(pos.get(x.melhor) < pos.get(x.pior), `${id}: decide em casa o melhor da 1ª fase`);
      else assert.ok(melhorQue(somaDe(todos, x.melhor), somaDe(todos, x.pior)) >= 0, `${id}: decide em casa a melhor campanha somada`);
    }
    assert.equal(fin.jogos.length, f.final === 'idaVolta' ? 2 : 1);
    const g = R.geral; assert.equal(new Set(g).size, 10); assert.deepEqual(g.slice(0, 2), [fin.vencedor, fin.perdedor]);
    if (f.terceiro) { const t = fase('terceiro')[0]; assert.deepEqual([t.melhor, t.pior].sort(), semis.map(x => x.perdedor).sort()); assert.deepEqual(g.slice(2, 4), [t.vencedor, t.perdedor], `${id}: 3º e 4º pelo jogo`); assert.deepEqual(R.ev.terceiro, [t.vencedor]); }
    else assert.deepEqual(g.slice(2, 4).sort(), semis.map(x => x.perdedor).sort());
    if (f.segunda) assert.deepEqual(g.slice(4, 6), seg.map(x => x.perdedor).sort((a, b) => pos.get(a) - pos.get(b)), 'PE: 5º e 6º pela 1ª fase');
    assert.deepEqual(g.slice(f.segunda ? 6 : 4), ord.slice(f.segunda ? 6 : 4), `${id}: o resto pela 1ª fase, com a queda no fim`);
  });
});

test('Paranaense: o playoff da queda entre os 5os e 6os, pela campanha, em ida e volta; caem os dois perdedores', async () => {
  const { tiposDasFases } = await import('../engine/competicoes.mjs');
  assert.deepEqual(tiposDasFases(C.PARANAENSE), { quartas: 'idaVolta', semis: 'idaVolta', final: 'idaVolta', rebaixamento: 'idaVolta' });
  await umaDe('PARANAENSE', 60, ({ R, d, fase, comp, prep }) => {
    const po = fase('rebaixamento'), fora = d.grupos.flatMap(g => g.linhas.slice(4).map(l => l.i)), camp = i => somaDe(d.liga, i);
    assert.equal(po.length, 2); assert.deepEqual(po.flatMap(x => [x.melhor, x.pior]).sort(), [...fora].sort(), 'os dois últimos de cada grupo');
    const r = [po[0].melhor, po[1].melhor, po[1].pior, po[0].pior]; for (let k = 0; k < 3; k++) assert.ok(melhorQue(camp(r[k]), camp(r[k + 1])) >= 0, '1º × 4º e 2º × 3º na ordem da 1ª fase');
    for (const x of po) { assert.equal(x.jogos.length, 2); assert.equal(x.jogos[1].c, x.melhor, 'a volta na casa do mais bem colocado'); }
    assert.deepEqual([...R.ev.rebaixado].sort(), po.map(x => x.perdedor).sort()); assert.deepEqual([...R.geral.slice(10)].sort(), po.map(x => x.perdedor).sort());
    const gr = new Map(comp.grupos.flatMap((g, k) => g.times.map(t => [prep.idx[t], k]))); for (const x of fase('semis')) assert.equal(gr.get(x.melhor), gr.get(x.pior), 'semifinal dentro do grupo');
  });
});

test('Goiano: quartas 1º × 8º em jogo único, a Copa Goiás dá do 5º ao 8º e a permanência só acontece quando o 11º alcança', async () => {
  const { tiposDasFases } = await import('../engine/competicoes.mjs');
  assert.deepEqual(tiposDasFases(C.GOIANO), { quartas: 'unico', semis: 'idaVolta', final: 'idaVolta', 'copa-goias-semis': 'idaVolta', 'copa-goias-final': 'idaVolta', rebaixamento: 'idaVolta' });
  assert.deepEqual(tiposDasFases(C.A1), { quartas: 'unico', semis: C.A1.fases.semis, final: 'idaVolta' }, 'o Paulistão não muda');
  const vistos = { um: 0, dois: 0, vira: 0 };
  await umaDe('GOIANO', 250, ({ R, d, ord, fase }) => {
    const q = fase('quartas'); assert.deepEqual(q.map(x => [x.melhor, x.pior]).sort(), [0, 1, 2, 3].map(k => [ord[k], ord[7 - k]]).sort()); for (const x of q) assert.equal(x.jogos.length, 1);
    const cs = fase('copa-goias-semis'), cf = fase('copa-goias-final')[0];
    assert.deepEqual(cs.flatMap(x => [x.melhor, x.pior]).sort(), q.map(x => x.perdedor).sort(), 'a Copa Goiás é dos eliminados nas quartas');
    assert.deepEqual(R.geral.slice(4, 6), [cf.vencedor, cf.perdedor]); assert.deepEqual([...R.geral.slice(6, 8)].sort(), cs.map(x => x.perdedor).sort()); assert.deepEqual(R.ev.consolacao, [cf.vencedor]);
    // a permanência: 10º × 11º, ida na casa do 11º; o 12º sempre cai
    const a = ord[9], b = ord[10], A = somaDe(d.liga, a), B = somaDe(d.liga, b), p = fase('rebaixamento')[0], dP = A.P - B.P, dV = A.V - B.V;
    assert.equal(!!p, dP < 6 || (dP === 6 && dV <= 2), `diferença ${dP} pontos e ${dV} vitórias`);
    assert.equal(R.geral[11], ord[11]); assert.equal(R.geral[8], ord[8]); assert.ok(R.ev.rebaixado.includes(ord[11]) && R.ev.rebaixado.length === 2);
    if (!p) { assert.deepEqual(R.geral.slice(9, 11), [a, b]); return; }
    assert.equal(p.jogos[0].c, b, 'a ida na casa do 11º');
    const ida = [...d.liga, p.jogos[0]], A1 = somaDe(ida, a), B1 = somaDe(ida, b), dif = Math.abs(A1.P - B1.P), dv = A1.P >= B1.P ? A1.V - B1.V : B1.V - A1.V;
    assert.equal(p.jogos.length, dif < 3 || (dif === 3 && dv <= 1) ? 2 : 1, 'a volta só se a diferença ainda couber num jogo'); vistos[p.jogos.length === 2 ? 'dois' : 'um']++;
    const fim = [...d.liga, ...p.jogos], c = melhorQue(somaDe(fim, a), somaDe(fim, b)); if (c) assert.equal(p.vencedor, c > 0 ? a : b, 'fica quem somou mais na 1ª fase e nos dois jogos');
    if (p.vencedor === b) vistos.vira++; assert.deepEqual(R.geral.slice(9, 11), [p.vencedor, p.perdedor]); assert.ok(R.ev.rebaixado.includes(p.perdedor));
  });
  assert.ok(vistos.um && vistos.dois && vistos.vira, 'só a ida, ida e volta, o 11º escapando: ' + JSON.stringify(vistos));
  // dois clubes que perdem tudo e o resto empatando: o 10º fica 8 pontos na frente do 11º e não há permanência
  const { temporada } = await import('../engine/competicoes.mjs'), { mulberry32 } = await import('../engine/rng.mjs'), fundo = ['Goianésia', 'Jataiense'];
  const reais = C.GOIANO.tabela.map(j => ({ comp: 'GOIANO', casa: j.casa, fora: j.fora, data: j.data, gc: fundo.includes(j.casa) ? 0 : 1, gf: fundo.includes(j.fora) ? 0 : 1 }));
  const prep = preparar(C.GOIANO, estado, undefined, reais), R = temporada(prep, mulberry32(1), mulberry32(2), true);
  assert.equal(R.detalhe.fases.filter(x => x.fase === 'rebaixamento').length, 0); assert.deepEqual([...R.ev.rebaixado].sort(), fundo.map(t => prep.idx[t]).sort(), 'sem permanência, caem o 11º e o 12º da 1ª fase');
});

test('placares reais das fases novas entram: a ida do 3º ao 6º em Pernambuco, a permanência de Goiás; fase de outro estado é recusada', () => {
  const g = (comp, casa, fora, gc, gf, fase, data) => ({ comp, casa, fora, gc, gf, fase, data });
  assert.doesNotThrow(() => preparar(C.PERNAMBUCANO, estado, undefined, [g('PERNAMBUCANO', 'Íbis', 'Retrô', 1, 0, 'fase2', '2027-02-17')]));
  assert.doesNotThrow(() => preparar(C.GOIANO, estado, undefined, [g('GOIANO', 'CRAC', 'Jataiense', 1, 0, 'rebaixamento', '2027-02-13')]));
  assert.doesNotThrow(() => preparar(C.CEARENSE, estado, undefined, [g('CEARENSE', 'Ceará', 'Floresta', 1, 1, 'terceiro', '2027-02-28')]));
  assert.throws(() => preparar(C.BAIANO, estado, undefined, [g('BAIANO', 'Bahia', 'SSA', 1, 0, 'terceiro', '2027-03-01')]), /fase "terceiro"/);
});
