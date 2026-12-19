// O que a Action publica: a projeção, o arquivo de previsões e a série da Evolução têm de
// estar em dia com os dados e com o motor.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { lerEntradas, impressoes, lerPrevisoes, evolucaoDe } from '../scripts/projecao.mjs';
import { projetarCompeticao, composicao2028, colunasDe, valorDe, variacao, normalizarRegistro, comNumeros, N_SIMS, AJUSTES_PADRAO, cfgDe, mesmoModelo, VOLTAS, estadoDe } from '../engine/projecao.mjs';
import { voltasDe, semObjDe } from '../engine/competicoes.mjs';
import { faseDeLiga, novaCampanha, semObjetivo } from '../engine/simulacao.mjs';
import { mulberry32 } from '../engine/rng.mjs';

const txt = rel => fs.readFileSync(fileURLToPath(new URL('../' + rel, import.meta.url)), 'utf8');
const E = lerEntradas(), proj = JSON.parse(txt('data/2027/projecao.json')), previsoes = lerPrevisoes(), comps = comNumeros(E.competicoes);

test('projecao.json está em dia: mesmas entradas, mesmo motor', () => {
  assert.deepEqual(proj.impressoes, impressoes(E), 'rode `node scripts/projetar.mjs --gravar`');
  assert.equal(proj.nS, N_SIMS);
  assert.deepEqual(Object.keys(proj.competicoes), comps.map(c => c.id));
});

test('refazer a simulação dá exatamente o que está publicado (Paulistão A1, 20 mil temporadas)', () => {
  assert.deepEqual(projetarCompeticao(E, 'A1'), proj.competicoes.A1);
});

test('arquivo de previsões: começa nas duas linhas do paulistao-2027, só cresce, e a última linha de cada competição é a projeção publicada', () => {
  assert.deepEqual(previsoes.slice(0, 2).map(x => [x.v, x.competicao, x.quando.slice(0, 10)]), [[1, 'A1', '2026-11-15'], [1, 'A2', '2026-11-15']]);
  for (let i = 1; i < previsoes.length; i++) assert.ok(previsoes[i].quando >= previsoes[i - 1].quando, 'ordem de data');
  for (const c of comps) {
    // a última linha tem os NÚMEROS publicados; a impressão pode ser mais velha, porque mexer
    // no motor sem mudar a previsão de uma competição não arquiva uma linha repetida
    const u = previsoes.filter(x => x.competicao === c.id).at(-1);
    for (const l of proj.competicoes[c.id].linhas) assert.deepEqual(u.times[l.time], { pts: l.pts, zonas: l.zonas, ev: l.ev, posF: l.posF }, `${c.id} ${l.time}`);
    assert.ok(u.config.premissas.length > 0 && u.config.partida.includes('fechamento'));
  }
});

test('evolucao.json está em dia e a linha antiga do Paulistão é lida no formato de hoje', () => {
  assert.equal(txt('data/2027/evolucao.json'), JSON.stringify(evolucaoDe(previsoes, E)) + '\n');
  const ev = JSON.parse(txt('data/2027/evolucao.json')).competicoes;
  // Paulistão: a de 14/11 (semente antiga), a do fechamento, a de 05/12 (a volta é do clube), a
  // de 11/12 (fechamento refeito sem o degrau paulista da Série B), a de 14/12 (G4 de quatro anos) e
  // a de 14/12, 12h38 (o G4 sai; bônus de Flamengo e Palmeiras), a de 14/12, tarde (o mata-mata de
  // ida e volta: a final do A1 é premissa de ida e volta), a de 14/12, 14h52 (o elástico também na ida)
  // a de 15/12 (W: sem degrau paulista, o sem série vale a Série D, um ajuste com os quatro estaduais)
  // e a de 15/12, 10h20 (IE4: o efeito do estado inteiro dentro do estadual)
  assert.equal(ev.A1.length, 10); assert.ok(ev.A1[0].partida.includes('paulistao-2027'));
  const cols = colunasDe(comps.find(c => c.id === 'A1')), i = 1 + cols.findIndex(c => c.id === 'titulo');
  assert.equal(ev.A1[0].times.Palmeiras[i], 30.47, 'título do Palmeiras na projeção de 14/11');
  assert.equal(ev.A1.at(-1).times.Palmeiras[i], proj.competicoes.A1.linhas.find(l => l.time === 'Palmeiras').ev.titulo);
  assert.deepEqual(previsoes.filter(x => x.competicao === 'A1').map(x => x.config?.volta ?? null), [null, null, 'por clube', 'por clube', 'por clube', 'por clube', 'por clube', 'por clube', 'por clube', 'por clube']);
  assert.equal(previsoes.filter(x => x.competicao === 'A1').at(-1).config.mataMata.includes('nos dois jogos'), true, 'a última previsão registra o mata-mata com o elástico nos dois jogos');
  for (const id of ['CB', 'LIB', 'SULA', 'A2']) assert.equal(previsoes.filter(x => x.competicao === id).at(-1).config.volta, 'por clube', id);
  // Série A: a primeira previsão (incerteza solta) e a de 04/12, com a incerteza presa
  // e a de 05/12, com o ajuste do time sem objetivo (decisão 5), a de 11/12 (fechamento refeito)
  // a de 14/12 (G4 de quatro anos na força de partida) e a de 14/12, 12h38 (o G4 sai: bônus de
  // Flamengo e Palmeiras) e a de 15/12 (W: um ajuste com os quatro estaduais mexe pouco na Série A)
  // e a de 19/12, com a tabela básica da CBF (a ordem dos jogos mexe menos ainda)
  assert.equal(ev.A.length, 8);
  const daA = previsoes.filter(x => x.competicao === 'A');
  assert.deepEqual(daA.map(x => x.config.volta ?? 1), [1, 0.95, 0.95, 0.95, 0.95, 0.95, 0.95, 0.95]);
  assert.deepEqual(daA.map(x => x.config.semObjetivo?.m ?? null), [null, null, 1.23, 1.23, 1.23, 1.23, 1.23, 1.23]);
  assert.ok(daA.at(-4).config.partida.includes('G4 de quatro anos') && daA.at(-4).times.Palmeiras.zonas.titulo > daA.at(-5).times.Palmeiras.zonas.titulo * 1.5, 'com o G4, o título do Palmeiras quase dobra');
  assert.ok(daA.at(-3).config.partida.includes('Flamengo e Palmeiras') && daA.at(-3).times.Flamengo.zonas.titulo > daA.at(-4).times.Flamengo.zonas.titulo, 'sem o G4, o Flamengo ganha o bônus inteiro');
  assert.ok(daA.at(-2).config.partida.includes('desde 15/12/2026, W') && Math.abs(daA.at(-2).times.Flamengo.zonas.titulo - daA.at(-3).times.Flamengo.zonas.titulo) < 2, 'W: o título do Flamengo mexe menos de 2 pontos');
  assert.ok(daA.at(-1).tipo === 'tabela' && daA.at(-2).tipo === 'pre-tabela' && daA.at(-1).config.partida === daA.at(-2).config.partida && Math.abs(daA.at(-1).times.Flamengo.zonas.titulo - daA.at(-2).times.Flamengo.zonas.titulo) < 2, 'a tabela da CBF: mesmo modelo, só a ordem dos jogos');
  assert.ok(daA[1].times.Palmeiras.zonas.rebaixado < daA[0].times.Palmeiras.zonas.rebaixado / 2, 'a queda do Palmeiras cai para menos da metade');
});

test('variação desde a previsão anterior: pontos percentuais por coluna', () => {
  const comp = comps.find(c => c.id === 'A1'), cols = colunasDe(comp), ant = normalizarRegistro(previsoes.filter(x => x.competicao === 'A1').at(-2));
  const v = variacao(proj.competicoes.A1, ant, cols), pal = proj.competicoes.A1.linhas.find(l => l.time === 'Palmeiras');
  assert.equal(v.desde, ant.quando);
  assert.equal(v.porTime.Palmeiras.titulo, +(pal.ev.titulo - ant.times.Palmeiras.ev.titulo).toFixed(2));
  assert.equal(v.porTime.Palmeiras.classificado, +(valorDe(pal, cols[0]) - ant.times.Palmeiras.zonas.classificado).toFixed(2));
  assert.equal(variacao(proj.competicoes.A, null, colunasDe(comps[0])), null);
});

test('2028: clube das Séries A a C soma 100% entre as séries; as séries fecham em 20, 20 e 28, com os seis que sobem da Série D', () => {
  const c = composicao2028(E, proj);
  for (const [t, x] of Object.entries(c.clubes)) { if (x.de === 'D') { assert.ok(x.A === 0 && x.B === 0 && x.D === 0 && x.C === proj.competicoes.D.linhas.find(l => l.time === t).ev.acesso, t); continue; } assert.ok(Math.abs(x.A + x.B + x.C + x.D - 100) < 0.05, t); }
  // na C, a vaga ainda sem dono da Série D que sobe não entra na soma (ela não está na lista de 2028)
  const vagasQueSobem = proj.competicoes.D.linhas.filter(l => E.clubes[l.time]?.vaga).reduce((s, l) => s + l.ev.acesso, 0) / 100;
  assert.ok(Math.abs(c.esperado.A - 20) < 0.02 && Math.abs(c.esperado.B - 20) < 0.02 && Math.abs(c.esperado.C - (28 - vagasQueSobem)) < 0.02 && Math.abs(c.esperado.D - 2) < 0.02, JSON.stringify(c.esperado) + ' ' + vagasQueSobem);
  assert.deepEqual(c.semDono, { C: 0, D: 94 });
  assert.ok(!c.clubes['Vaga em aberto (SC)'], 'vaga sem dono não entra na lista de 2028');
  assert.deepEqual(c.clubes['Portuguesa-SP'].caminhos.map(x => x[0]), ['sobe da Série D', 'não sobe: a vaga na Série D de 2028 depende do estadual']);
  assert.equal(c.clubes.Botafogo.de, 'B'); assert.ok(c.clubes.Botafogo.A > 40);
  assert.deepEqual(c.clubes.Flamengo.caminhos.map(x => x[0]), ['permanece na Série A', 'cai para a Série B']);
  assert.equal(c.series.A[0], 'Flamengo', 'a menor chance de queda: com o bônus igual para os dois (14/12, 11h53), o Flamengo volta à frente');
});

test('incerteza (decisões de 04/12 e 05/12): a volta é do clube, presa para quem é das Séries A, B e C e para os estrangeiros, solta para os demais; o ajuste da tela vale para todos', () => {
  assert.deepEqual(AJUSTES_PADRAO, { preset: 'conservador', drift: 15, volta: null, semObj: true, mataMata: true }); assert.deepEqual(VOLTAS, [null, 1, 0.95]);
  assert.equal(cfgDe().volta, null); assert.equal(cfgDe({ preset: 'base', drift: 30, volta: 0.95 }).volta, 0.95); assert.equal(cfgDe({ preset: 'base', drift: 30 }).volta, null, 'ajuste guardado sem o campo');
  assert.ok(mesmoModelo({ preset: 'conservador', drift: 15 }) && mesmoModelo(AJUSTES_PADRAO) && !mesmoModelo({ ...AJUSTES_PADRAO, volta: 0.95 }) && !mesmoModelo({ ...AJUSTES_PADRAO, volta: 1 }) && !mesmoModelo({ ...AJUSTES_PADRAO, drift: 0 }) && !mesmoModelo({ ...AJUSTES_PADRAO, mataMata: false }));
  const E = lerEntradas(), C = Object.fromEntries(E.competicoes.map(c => [c.id, c])), cfg = cfgDe();
  // nas ligas nacionais todos os clubes são da série: um número só, o de 04/12
  const estado = estadoDe(E), v = (id, c = cfg) => voltasDe(C[id].times, estado, c);
  assert.deepEqual(estado.voltaDaSerie, { A: 0.95, B: 0.95, C: 0.95, D: 1 });
  assert.deepEqual(['A', 'B', 'C', 'D'].map(id => v(id)), [0.95, 0.95, 0.95, 1]);
  // Copa do Brasil e estaduais misturam séries: cada clube leva a da sua (05/12); sem série e vaga de estado ficam soltos
  for (const id of ['CB', 'A1', 'A2']) {
    const w = v(id); assert.ok(w instanceof Float64Array, id);
    C[id].times.forEach((t, i) => assert.equal(w[i], ['A', 'B', 'C'].includes(E.clubes[t].serie) ? 0.95 : 1, `${id}: ${t}`));
  }
  const noA1 = t => v('A1')[C.A1.times.indexOf(t)], semSerie = C.A1.times.find(t => !E.clubes[t].serie), daD = C.A1.times.find(t => E.clubes[t].serie === 'D');
  assert.equal(noA1('Palmeiras'), 0.95); assert.equal(noA1(semSerie), 1); assert.equal(noA1(daD), 1);
  // copas continentais: o estrangeiro é clube de primeira divisão e fica preso como o brasileiro de Série A
  // (decisão do dono em 05/12); com a chave em 1 ele volta a ficar solto, como na primeira versão da regra
  assert.equal(cfg.voltaDoEstrangeiro, 0.95); assert.equal(v('LIB'), 0.95); assert.equal(v('SULA'), 0.95);
  const solto = v('LIB', { ...cfg, voltaDoEstrangeiro: 1 });
  assert.equal(solto[C.LIB.times.indexOf('Flamengo')], 0.95); assert.equal(solto[C.LIB.times.indexOf('Boca Juniors')], 1);
  // o ajuste da tela vale para todos os clubes, em qualquer competição
  for (const id of Object.keys(C).filter(id => !C[id].aguardando)) { assert.equal(v(id, cfgDe({ ...AJUSTES_PADRAO, volta: 1 })), 1, id); assert.equal(v(id, cfgDe({ ...AJUSTES_PADRAO, volta: 0.95 })), 0.95, id); }
  const P = JSON.parse(fs.readFileSync(fileURLToPath(new URL('../data/2027/projecao.json', import.meta.url)), 'utf8'));
  assert.equal(P.ajustes.volta, null, 'a publicada usa a de cada competição');
  // Série A: a publicada (presa) contra a solta, que valeu até 04/12
  const presa = projetarCompeticao(E, 'A', { nS: 4000 }), solta = projetarCompeticao(E, 'A', { nS: 4000, ajustes: { ...AJUSTES_PADRAO, volta: 1 } });
  const l = (r, t) => r.linhas.find(x => x.time === t);
  for (const t of ['Flamengo', 'Palmeiras']) {
    assert.ok(l(presa, t).zonas.rebaixado < 0.6 * l(solta, t).zonas.rebaixado, `${t}: queda ${l(solta, t).zonas.rebaixado} → ${l(presa, t).zonas.rebaixado}`);
    assert.ok(l(presa, t).zonas.titulo > l(solta, t).zonas.titulo && l(presa, t).p90 - l(presa, t).p10 < l(solta, t).p90 - l(solta, t).p10, t);
  }
  assert.ok(l(P.competicoes.A, 'Palmeiras').zonas.rebaixado < 5 && l(P.competicoes.A, 'Flamengo').zonas.rebaixado < 3, 'publicada: favoritos com queda baixa');
  // o meio da tabela quase não muda: quem está na média continua com a mesma chance de cair
  assert.ok(Math.abs(l(presa, 'São Paulo').zonas.rebaixado - l(solta, 'São Paulo').zonas.rebaixado) < 2.5);
  // o último a se salvar sobe para perto do que os campeonatos reais mostram (41 a 44 pontos nos últimos cinco anos)
  const c16 = r => r.cortes.find(c => c.zona === 'rebaixado'); assert.equal(c16(solta).pos, 16); assert.ok(c16(presa).p50 > c16(solta).p50);
  // Série D: a publicada é a solta, e o ajuste "solta em tudo" não muda nada nela
  assert.deepEqual(projetarCompeticao(E, 'D', { nS: 300 }).linhas.map(x => x.pts), projetarCompeticao(E, 'D', { nS: 300, ajustes: { ...AJUSTES_PADRAO, volta: 1 } }).linhas.map(x => x.pts));
  // Paulistão: desde 05/12 a publicada prende os clubes de Série A, B e C; "solta em tudo" já não é igual a ela
  assert.notDeepEqual(projetarCompeticao(E, 'A1', { nS: 500 }).linhas.map(x => x.pts), projetarCompeticao(E, 'A1', { nS: 500, ajustes: { ...AJUSTES_PADRAO, volta: 1 } }).linhas.map(x => x.pts));
});

test('time sem objetivo (decisão 5): a regra do app de 2026, só nas Séries A e B, com chave nos ajustes', () => {
  const C = Object.fromEntries(E.competicoes.map(c => [c.id, c]));
  assert.deepEqual(Object.keys(C).filter(id => semObjDe(C[id], cfgDe())), ['A', 'B']);
  assert.deepEqual(C.A.semObjetivo, { m: 1.23, ultimas: 8, cortes: [1, 4, 5, 6, 7, 8, 9, 11, 12, 13, 14, 15, 16] }); assert.deepEqual(C.B.semObjetivo.cortes, [1, 2, 6, 16]);
  assert.equal(semObjDe(C.A, cfgDe({ ...AJUSTES_PADRAO, semObj: false })), null); assert.ok(!mesmoModelo({ ...AJUSTES_PADRAO, semObj: false }) && mesmoModelo({ preset: 'conservador', drift: 15, volta: null }), 'ajuste guardado sem o campo é o publicado');
  // a regra, numa tabela de 4 clubes a 1 rodada do fim (6 jogos cada), com os cortes 1 (título) e 3 (queda do 4º)
  const T = novaCampanha(4); T.P.set([15, 9, 8, 3]); T.J.fill(5);
  assert.deepEqual([...semObjetivo(T, [1, 3], 6, new Uint8Array(4))], [1, 1, 1, 1], 'todos decididos: ninguém alcança o líder e o lanterna não alcança o 3º');
  T.P.set([15, 13, 8, 6]);
  assert.deepEqual([...semObjetivo(T, [1, 3], 6, new Uint8Array(4))], [0, 0, 0, 0], 'título e queda abertos (empatar em pontos conta como alcançar)');
  T.P.set([15, 10, 8, 6]);
  assert.deepEqual([...semObjetivo(T, [1, 3], 6, new Uint8Array(4))], [1, 1, 0, 0], 'campeão e vice decididos; o 3º e o 4º brigam pela queda');
  T.P.set([15, 9, 8, 6]);
  assert.deepEqual([...semObjetivo(T, [1, 3], 6, new Uint8Array(4))], [1, 0, 0, 0], 'o 4º ainda pode empatar em pontos com o vice: o vice não está decidido');
  // no laço: com m = 1 as bandeiras não mexem em nenhum sorteio; com m = 1,23 o time sem objetivo faz menos pontos
  const jogos = []; for (let r = 1; r <= 6; r++) for (const [c, f] of [[[0, 1], [2, 3]], [[0, 2], [1, 3]], [[0, 3], [1, 2]]][(r - 1) % 3]) jogos.push(r > 3 ? { c: f, f: c, r } : { c, f, r });
  const fixos = jogos.map(j => (j.r <= 5 ? (j.c === 0 || j.f === 0 ? (j.c === 0 ? [2, 0] : [0, 2]) : [1, 1]) : null)); // o clube 0 vence tudo até a 5ª rodada; os outros empatam entre si
  const roda = (so, seed) => { let pts = 0, marcados = 0; const rnd = mulberry32(seed);
    for (let s = 0; s < 4000; s++) { const conta = new Uint8Array(4), T2 = faseDeLiga({ n: 4, jogos, fixos, at: Float64Array.of(1, 1, 1, 1), df: Float64Array.of(1, 1, 1, 1), gols: { mc: 1.4, mf: 1.0 }, sigma: 0, rnd, T: novaCampanha(4), so: so && { ...so, rodadas: 6, fl: new Uint8Array(4), conta, contra: new Uint8Array(4) } }); pts += T2.P[0]; marcados += conta[0]; }
    return [pts / 4000, marcados / 4000]; };
  const sem = roda(null, 7), neutro = roda({ m: 1, ultimas: 1, cortes: [1, 3] }, 7), com = roda({ m: 1.23, ultimas: 1, cortes: [1, 3] }, 7);
  assert.equal(neutro[0], sem[0], 'm = 1: mesmos sorteios, mesmos pontos'); assert.equal(neutro[1], 1, 'o campeão antecipado joga a última rodada marcado, em toda temporada');
  assert.ok(com[0] < sem[0] - 0.1, `com m 1,23 o campeão antecipado faz menos pontos na última rodada: ${com[0]} contra ${sem[0]}`);
  // o que vai ao ar: a linha de cada clube das Séries A e B traz a frequência; as outras competições, não
  const A = proj.competicoes.A.linhas, soma = k => A.reduce((s, l) => s + l.semObj[k], 0);
  assert.ok(A.every(l => l.semObj && l.semObj.temporadas > 5 && l.semObj.temporadas < 60) && !proj.competicoes.C.linhas[0].semObj);
  assert.ok(Math.abs(soma('jogos') - soma('contra')) < 0.05 && soma('jogos') > 5 && soma('jogos') < 12, `jogos marcados por temporada na Série A: ${soma('jogos')} (no histórico, 7 a 11)`);
  // a porteira: passou, e é o que a tela diz
  const G = JSON.parse(txt('eval/out/sem_objetivo.json'));
  assert.ok(G.passa && G.m === C.A.semObjetivo.m && Math.abs(G.tudo.eceCom - G.tudo.eceSem) < 0.005 && G.tudo.dif.lo < 0 && G.tudo.dif.hi > 0, 'calibração de zona sem mudança detectável');
});

test('calendário da CBF: datas-base de cada rodada e de cada fase de copa', () => {
  const K = JSON.parse(txt('data/2027/fontes/calendario_cbf.json')), r = (s, n) => K.ligas[s].rodadas[n];
  assert.deepEqual(['A', 'B', 'C', 'D'].map(s => Object.keys(K.ligas[s].rodadas).length), [38, 40, 31, 24]);
  // o que a CBF anunciou em 09/10/2026: Série A de 27/01 a 01/12, com 41 dias de pausa; B de 20/03 a 27/11 (playoff em 23 e 27); C e D de 04/04
  assert.deepEqual([r('A', 1), r('A', 38), r('A', 19), r('A', 20)], ['2027-01-27', '2027-12-01', '2027-06-17', '2027-07-28']);
  assert.equal((Date.parse(r('A', 20)) - Date.parse(r('A', 19))) / 864e5, 41);
  assert.deepEqual([r('B', 1), r('B', 38), r('B', 39), r('B', 40), r('C', 1), r('C', 31), r('D', 1), r('D', 24)], ['2027-03-20', '2027-11-20', '2027-11-23', '2027-11-27', '2027-04-04', '2027-10-31', '2027-04-04', '2027-09-12']);
  const cb = f => K.copas.CB.filter(e => e.fase === f).map(e => e.data);
  assert.deepEqual(cb('fase5'), ['2027-02-24', '2027-03-03', '2027-03-17', '2027-04-21']); assert.deepEqual(cb('oitavas'), ['2027-05-12', '2027-06-02', '2027-06-20', '2027-06-23']);
  assert.deepEqual([cb('fase1')[0], cb('final')[0], K.copas.LIB.at(-1).data, K.copas.SULA.at(-1).data, K.supercopa[0]], ['2027-01-06', '2027-12-05', '2027-11-27', '2027-11-20', '2027-01-24']);
  // rodadas em ordem de data em cada liga
  for (const s of ['A', 'B', 'C', 'D']) { const d = Object.values(K.ligas[s].rodadas); assert.deepEqual(d, [...d].sort(), s); }
});
