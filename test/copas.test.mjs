// Série D e copas: sorteios, formatos e o que o Monte Carlo soma. Os formatos foram
// conferidos com os jogos de 2026 da CBF (chave da Série D, fases da Copa do Brasil).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { montarEstado, simMC, umaTemporada, contextoDoJogo, preparar, chancesDoClube, jogosComChances } from '../engine/competicoes.mjs';
import { sortearPares, sortearGrupos, golsComAltitude, driftLog, montarPotes, sortearGruposComPotes, sortearComCabecas, SEM_RANKING, opcoesRegionais, sorteioRegional, sortearBlocos, distanciaKm } from '../engine/copas.mjs';
import { CFG_MODELO } from '../engine/config.mjs';
import { mulberry32 } from '../engine/rng.mjs';
import { carregarBrasil } from '../eval/lib/dados.mjs';

const ler = rel => JSON.parse(fs.readFileSync(fileURLToPath(new URL('../' + rel, import.meta.url)), 'utf8'));
const clubes = ler('data/2027/clubes.json').clubes, P = ler('data/2027/parametros.json'), comps = ler('data/2027/competicoes.json').competicoes, C = Object.fromEntries(comps.map(c => [c.id, c]));
const estado = montarEstado({ clubes, P, comps });
const soma = (r, de, id) => r.linhas.reduce((s, l) => s + (l[de][id] || 0), 0);
const perto = (v, alvo, rotulo) => assert.ok(Math.abs(v - alvo) < 1e-6, `${rotulo}: ${v} ≠ ${alvo}`);
const fases = T => T.fases.reduce((m, f) => (m[f.fase] = (m[f.fase] || 0) + 1, m), {});
const paisDe = t => clubes[t].pais || 'BRA';

test('sorteio de pares: todo clube uma vez; com veto, nenhum par do mesmo país', () => {
  const r = mulberry32(5), lista = Array.from({ length: 16 }, (_, i) => i), pais = i => (i < 6 ? Math.floor(i / 2) : 10 + i);
  for (let k = 0; k < 200; k++) {
    const p = sortearPares(lista, r, (a, b) => pais(a) === pais(b));
    assert.deepEqual(p.flat().sort((a, b) => a - b), lista);
    for (const [a, b] of p) assert.notEqual(pais(a), pais(b));
  }
  assert.throws(() => sortearPares([1, 2, 3], r), /ímpar/);
  // sem veto, todo par é possível e mais ou menos igualmente provável
  const visto = new Map(); for (let k = 0; k < 6000; k++) for (const [a, b] of sortearPares([0, 1, 2, 3], r)) { const q = [a, b].sort().join(''); visto.set(q, (visto.get(q) || 0) + 1); }
  assert.equal(visto.size, 6); for (const n of visto.values()) assert.ok(Math.abs(n / 6000 - 1 / 3) < 0.03);
});

test('sorteio de grupos: oito grupos de quatro, sem repetir país, a não ser quem vem das prévias', () => {
  const r = mulberry32(9), times = [];
  for (const [p, n] of [['BRA', 6], ['ARG', 6], ['BOL', 2], ['CHI', 2], ['COL', 2], ['ECU', 2], ['PAR', 2], ['PER', 2], ['URU', 2], ['VEN', 2]]) for (let i = 0; i < n; i++) times.push({ p, isento: false });
  for (const p of ['BRA', 'BRA', 'COL', 'CHI']) times.push({ p, isento: true });
  for (let k = 0; k < 300; k++) {
    const g = sortearGrupos(times, 8, 4, r, x => x.p, x => x.isento);
    assert.equal(g.length, 8); assert.equal(new Set(g.flat()).size, 32);
    for (const grupo of g) { assert.equal(grupo.length, 4); const fixos = grupo.filter(x => !x.isento).map(x => x.p); assert.equal(new Set(fixos).size, fixos.length); }
  }
});

test('altitude: La Paz dobra os gols do mandante contra quem vem do nível do mar e não mexe no jogo de volta', () => {
  const base = { mc: 1.2, mf: 1.0 }, g = golsComAltitude([3640, 10, 2800, 1400], base, 0.37, 1500);
  const s = g(0, 1); perto(s.mc / base.mc, Math.exp(0.37 * 2.14), 'mandante'); perto(s.mf / base.mf, Math.exp(-0.37 * 2.14), 'visitante');
  assert.ok(s.mc / base.mc > 2.2 && s.mc / base.mc < 2.22 && s.mf / base.mf > 0.45 && s.mf / base.mf < 0.46, 'os números do registro de decisões: ×2,2 e ×0,45');
  assert.equal(g(1, 0), base, 'descer não muda nada'); assert.equal(g(1, 3), base, 'abaixo de 1.500 m não há altitude');
  perto(g(0, 2).mc / base.mc, Math.exp(0.37 * 0.84), 'quem mora em Quito sobe só a diferença');
  // o mesmo no replay dos jogos reais
  const c = contextoDoJogo(C.LIB, estado, 'Bolívar', 'Flamengo'), v = contextoDoJogo(C.LIB, estado, 'Flamengo', 'Bolívar'), n = contextoDoJogo(C.LIB, estado, 'Flamengo', 'Bolívar', { neutro: true });
  assert.ok(c.total > 2.9 && c.pesoCasa > 0.85); assert.deepEqual(v, { total: 2.23, pesoCasa: 0.562, w: 1 }); assert.deepEqual(n, { total: 2.23, pesoCasa: 0.5, w: 1 });
  assert.deepEqual(contextoDoJogo(C.CB, estado, 'Flamengo', 'Bahia'), { total: 2.1, pesoCasa: 0.6, w: 1 });
});

test('drift das copas: multiplica a força, um passo por data de jogo como nas ligas, e some com drift zero', () => {
  const at = new Float64Array(4000).fill(0.4), df = new Float64Array(4000).fill(2.5);
  driftLog(4000, at, df, 0.12, mulberry32(1));
  const dp = v => { const l = Array.from(v, Math.log), m = l.reduce((a, b) => a + b, 0) / l.length; return Math.sqrt(l.reduce((a, b) => a + (b - m) ** 2, 0) / l.length); };
  assert.ok(Math.abs(dp(at) - 0.12) < 0.006 && Math.abs(dp(df) - 0.12) < 0.006, 'o mesmo desvio em ln, seja a força 0,4 ou 2,5');
  // o relógio, com todos soltos (o ajuste "Solta em tudo"): um passo por data de jogo
  const SOLTO = { ...CFG_MODELO, volta: 1 }, p = preparar(C.LIB, estado, SOLTO), s = p.s, sAD = CFG_MODELO.drift * 0.008;
  perto(s.fase1.s, sAD * Math.SQRT2, 'ida e volta: dois passos'); perto(s.final.s, sAD, 'jogo único: um passo');
  assert.deepEqual(s.grupos.map(x => x.s), Array(6).fill(sAD), 'grupos: um passo por rodada');
  assert.deepEqual(p.voltas, [1]); assert.equal(p.classe, null);
  assert.ok(Object.values(s).flat().every(x => x.f === 1 && x.c[0].f === 1 && x.c[0].s === x.s), 'solto: nada do desvio é desfeito');
  assert.ok(Object.values(s).flat().every(x => Number.isInteger(x.ate)) && s.fase1.ate < s.fase2.ate && s.grupos[5].ate < s.oitavas.ate, 'cada passo sabe o dia em que termina, em ordem');
  // a publicada: a volta é do clube. Libertadores e Sul-Americana, todos presos (brasileiros de Série A e
  // estrangeiros, clubes de primeira divisão); Copa do Brasil, duas classes: a solta (Série D, sem série e
  // vagas de estado) e a presa (Séries A, B e C)
  const pl = preparar(C.LIB, estado); assert.deepEqual(pl.voltas, [0.95]); assert.equal(pl.classe, null); assert.deepEqual(preparar(C.SULA, estado).voltas, [0.95]);
  perto(pl.s.final.f, 0.95, 'presa, uma data'); perto(pl.s.fase1.f, 0.9025, 'presa, duas datas'); perto(pl.s.fase1.s, sAD * Math.sqrt(1 + 0.9025), 'presa: o ruído das duas datas');
  const pe = preparar(C.LIB, estado, { ...CFG_MODELO, voltaDoEstrangeiro: 1 }); assert.deepEqual(pe.voltas, [1, 0.95]);
  C.LIB.times.forEach((t, i) => assert.equal(pe.classe[i], clubes[t].serie === 'A' ? 1 : 0, `com o estrangeiro solto, só o brasileiro fica preso: ${t}`));
  const pc = preparar(C.CB, estado); assert.deepEqual(pc.voltas, [1, 0.95]);
  C.CB.times.forEach((t, i) => assert.equal(pc.classe[i], ['A', 'B', 'C'].includes(clubes[t].serie) ? 1 : 0, t));
  perto(pc.s.final.c[1].f, 0.95, 'classe presa, uma data'); perto(pc.s.fase5.c[1].f, 0.9025, 'classe presa, duas datas'); assert.equal(pc.s.fase5.c[0].f, 1);
  // somando as variâncias, a final da Libertadores leva 19 datas de jogo; a da Copa do Brasil, 13
  const var_ = x => Object.values(x).flat().reduce((a, v) => a + v.s * v.s, 0) / (sAD * sAD);
  perto(var_(s), 19, 'Libertadores'); perto(var_(preparar(C.CB, estado, SOLTO).s), 13, 'Copa do Brasil'); perto(var_(preparar(C.SULA, estado, SOLTO).s), 17, 'Sul-Americana (a Fase 1 de 2027 tem duas datas)');
  const zero = preparar(C.LIB, estado, { ...CFG_MODELO, drift: 0 }); assert.equal(zero.s.final.s, 0);
  // drift que volta: de cada passo sobra φ^k do desvio, e o desvio acumulado para de crescer em sAD/√(1−φ²)
  const pv = preparar(C.LIB, estado, { ...CFG_MODELO, volta: 0.9 }), v = pv.s;
  assert.deepEqual(pv.voltas, [0.9]); assert.equal(pv.classe, null, 'com o ajuste da tela, a mesma volta para todos');
  perto(v.final.f, 0.9, 'uma data'); perto(v.fase1.f, 0.81, 'duas datas'); perto(v.fase1.s, sAD * Math.sqrt(1 + 0.81), 'o ruído das duas datas');
  const a0 = new Float64Array(4000).fill(0.4), d0 = new Float64Array(4000).fill(2.5), a = Float64Array.from(a0), d = Float64Array.from(d0), r = mulberry32(7);
  for (let k = 0; k < 200; k++) driftLog(4000, a, d, { s: sAD, f: 0.9 }, r, a0, d0);
  const lim = sAD / Math.sqrt(1 - 0.81);
  assert.ok(Math.abs(dp(a) - lim) < 0.015 && Math.abs(dp(d) - lim) < 0.015, `depois de muitas rodadas o desvio fica em ${lim.toFixed(3)}, não cresce sem fim (deu ${dp(a).toFixed(3)})`);
});

test('Série D, uma temporada: grupos, cruzamento da 2ª fase, chave fixa, quartas pela campanha e seis acessos', () => {
  for (const seed of [1, 2, 3]) {
    const T = umaTemporada(C.D, estado, seed), G = T.grupos, f = fases(T);
    assert.equal(G.length, 16); assert.equal(T.jogos.length, 16 * 30); assert.deepEqual(T.classificacao, []);
    for (const g of G) { assert.equal(g.linhas.length, 6); for (const l of g.linhas) assert.equal(l.J, 10); for (let i = 1; i < 6; i++) assert.ok(g.linhas[i - 1].P >= g.linhas[i].P); }
    assert.deepEqual(f, { fase2: 32, fase3: 16, oitavas: 8, quartas: 4, semi: 2, acesso: 2, final: 1 });
    const F = n => T.fases.filter(x => x.fase === n), par = c => [c.melhor, c.pior], t = (g, p) => G[g].linhas[p].time;
    // 2ª fase, grupos A1 e A2: 1º × 4º e 2º × 3º cruzados, o mais bem colocado decide em casa
    assert.deepEqual(F('fase2').slice(0, 4).map(par), [[t(0, 0), t(1, 3)], [t(1, 1), t(0, 2)], [t(1, 0), t(0, 3)], [t(0, 1), t(1, 2)]]);
    for (const c of T.fases) { assert.equal(c.jogos.length, 2); assert.equal(c.jogos[0].casa, c.pior, 'ida na casa do pior'); assert.equal(c.jogos[1].casa, c.melhor); }
    // 3ª fase: vencedores dos confrontos 1 × 6, 2 × 5, 3 × 8 e 4 × 7 da 2ª; oitavas, o mesmo sobre a 3ª
    const v2 = F('fase2').map(c => c.vencedor), v3 = F('fase3').map(c => c.vencedor), mesmo = (c, a, b) => assert.deepEqual(par(c).sort(), [a, b].sort());
    mesmo(F('fase3')[0], v2[0], v2[5]); mesmo(F('fase3')[1], v2[1], v2[4]); mesmo(F('fase3')[2], v2[2], v2[7]); mesmo(F('fase3')[3], v2[3], v2[6]); mesmo(F('fase3')[4], v2[8], v2[13]);
    mesmo(F('oitavas')[0], v3[0], v3[5]); mesmo(F('oitavas')[3], v3[3], v3[6]); mesmo(F('oitavas')[7], v3[11], v3[14]);
    // semifinais: vencedores das quartas 1 e 2, e 3 e 4; playoff de acesso: os perdedores, nos mesmos pares
    const q = F('quartas'), perd = c => (c.vencedor === c.melhor ? c.pior : c.melhor);
    mesmo(F('semi')[0], q[0].vencedor, q[1].vencedor); mesmo(F('semi')[1], q[2].vencedor, q[3].vencedor);
    mesmo(F('acesso')[0], perd(q[0]), perd(q[1])); mesmo(F('acesso')[1], perd(q[2]), perd(q[3]));
    assert.deepEqual([...T.eventos.acesso].sort(), [...q.map(c => c.vencedor), ...F('acesso').map(c => c.vencedor)].sort());
    assert.equal(new Set(T.eventos.acesso).size, 6); assert.equal(T.eventos.titulo[0], F('final')[0].vencedor);
  }
});

test('Série D de 2026 na CBF: a chave e a reordenação das quartas que o simulador usa são as que aconteceram', () => {
  const B = carregarBrasil(), G = {}; for (const g of B.jogos.filter(x => x.comp === 'D' && x.ano === 2026)) (G[g.grupo.replace('GRUPO ', '')] ||= []).push(g);
  const clubesDe = k => [G[k][0].casa, G[k][0].fora];
  const venc = k => { const js = [...G[k]].sort((a, b) => a.data.localeCompare(b.data)), [a, b] = clubesDe(k), gl = { [a]: 0, [b]: 0 }; for (const g of js) { gl[g.casa] += g.gc; gl[g.fora] += g.gf; } if (gl[a] !== gl[b]) return gl[a] > gl[b] ? a : b; const u = js.at(-1); return u.penC > u.penF ? u.casa : u.penF > u.penC ? u.fora : null; };
  const k = (l, n) => l + String(n).padStart(2, '0'), origem = (alvo, l, total) => Array.from({ length: total }, (_, i) => i + 1).filter(n => { const v = venc(k(l, n)); return v && clubesDe(alvo).includes(v); });
  for (let b = 0; b < 4; b++) for (const [i, [x, y]] of [[0, 5], [1, 4], [2, 7], [3, 6]].entries()) assert.deepEqual(origem(k('C', 4 * b + i + 1), 'B', 32), [8 * b + x + 1, 8 * b + y + 1].sort((p, q) => p - q), k('C', 4 * b + i + 1));
  for (let b = 0; b < 2; b++) for (const [i, [x, y]] of [[0, 5], [1, 4], [2, 7], [3, 6]].entries()) assert.deepEqual(origem(k('D', 4 * b + i + 1), 'C', 16), [8 * b + x + 1, 8 * b + y + 1].sort((p, q) => p - q), k('D', 4 * b + i + 1));
  // quartas: os oito pela campanha somada até as oitavas → 1 × 8, 4 × 5, 2 × 7, 3 × 6
  const camp = {}, somar = (c, gp, gs) => { const x = (camp[c] ||= { P: 0, V: 0, SG: 0, GP: 0 }); x.GP += gp; x.SG += gp - gs; if (gp > gs) { x.P += 3; x.V++; } else if (gp === gs) x.P++; };
  for (const [nome, js] of Object.entries(G)) if ('ABCD'.includes(nome[0])) for (const g of js) { somar(g.casa, g.gc, g.gf); somar(g.fora, g.gf, g.gc); }
  const ord = Array.from({ length: 8 }, (_, i) => venc(k('D', i + 1))).sort((a, b) => camp[b].P - camp[a].P || camp[b].V - camp[a].V || camp[b].SG - camp[a].SG || camp[b].GP - camp[a].GP);
  for (const [i, [x, y]] of [[0, 7], [3, 4], [1, 6], [2, 5]].entries()) assert.deepEqual(clubesDe(k('E', i + 1)).map(c => ord.indexOf(c)).sort(), [x, y], k('E', i + 1));
});

test('Copa do Brasil, uma temporada: 127 confrontos, jogo único até a 4ª fase, Série A só na 5ª, final em um jogo', () => {
  const T = umaTemporada(C.CB, estado, 4), f = fases(T), A = new Set(C.A.times);
  assert.deepEqual(f, { fase1: 20, fase2: 40, fase3: 24, fase4: 12, fase5: 16, oitavas: 8, quartas: 4, semi: 2, final: 1 });
  assert.equal(T.fases.length, 127); assert.equal(T.jogos.length, 0); assert.equal(T.grupos, null);
  for (const c of T.fases) {
    assert.equal(c.jogos.length, ['fase5', 'oitavas', 'quartas', 'semi'].includes(c.fase) ? 2 : 1, c.fase);
    if (['fase1', 'fase2', 'fase3', 'fase4'].includes(c.fase)) assert.ok(!A.has(c.melhor) && !A.has(c.pior), 'Série A antes da 5ª fase');
    const gm = c.jogos.reduce((s, j) => s + (j.casa === c.melhor ? j.gc : j.gf), 0), gp = c.jogos.reduce((s, j) => s + (j.casa === c.pior ? j.gc : j.gf), 0);
    assert.equal(c.penaltis, gm === gp); if (gm !== gp) assert.equal(c.vencedor, gm > gp ? c.melhor : c.pior);
  }
  const f1 = new Set(T.fases.filter(c => c.fase === 'fase1').flatMap(c => [c.melhor, c.pior])); assert.deepEqual([...f1].sort(), [...C.CB.entradas.fase1].sort());
  const f5 = T.fases.filter(c => c.fase === 'fase5').flatMap(c => [c.melhor, c.pior]); assert.equal(f5.filter(t => A.has(t)).length, 20);
  // a 1ª fase é a do sorteio da CBF, com o mandante dela; da 2ª em diante, o sorteio muda de uma temporada para a outra
  const T5 = umaTemporada(C.CB, estado, 5);
  for (const X of [T, T5]) assert.deepEqual(X.fases.slice(0, 20).map(c => [c.melhor, c.pior, c.jogos[0].casa]), C.CB.tabela.map(j => [j.casa, j.fora, j.casa]));
  assert.notDeepEqual(T5.fases.slice(20, 60).map(c => c.melhor + c.pior), T.fases.slice(20, 60).map(c => c.melhor + c.pior));
});

test('Libertadores, uma temporada: prévias, grupos sem repetir país, líder contra vice nas oitavas e 12 que descem', () => {
  for (const seed of [6, 7, 8]) {
    const T = umaTemporada(C.LIB, estado, seed), f = fases(T), F = n => T.fases.filter(x => x.fase === n);
    assert.deepEqual(f, { fase1: 3, fase2: 8, fase3: 4, oitavas: 8, quartas: 4, semi: 2, final: 1 });
    for (const c of F('fase2')) if (!C.LIB.entradas.fase1.includes(c.melhor) && !C.LIB.entradas.fase1.includes(c.pior)) assert.notEqual(paisDe(c.melhor), paisDe(c.pior), 'Fase 2 sem confronto do mesmo país');
    const vindos = new Set(F('fase3').map(c => c.vencedor));
    assert.equal(T.grupos.length, 8); assert.equal(T.jogos.length, 96);
    for (const g of T.grupos) { assert.equal(g.linhas.length, 4); for (const l of g.linhas) assert.equal(l.J, 6); const p = g.linhas.filter(l => !vindos.has(l.time)).map(l => paisDe(l.time)); assert.equal(new Set(p).size, p.length, 'país repetido no grupo'); }
    const lideres = T.grupos.map(g => g.linhas[0].time), vices = T.grupos.map(g => g.linhas[1].time);
    for (const c of F('oitavas')) { assert.ok(lideres.includes(c.melhor) && vices.includes(c.pior)); assert.equal(c.jogos[1].casa, c.melhor, 'o líder decide em casa'); assert.notEqual(lideres.indexOf(c.melhor), vices.indexOf(c.pior), 'líder e vice do mesmo grupo nas oitavas'); }
    assert.equal(F('final')[0].jogos.length, 1);
    assert.deepEqual([...T.eventos.sula].sort(), [...F('fase3').map(c => (c.vencedor === c.melhor ? c.pior : c.melhor)), ...T.grupos.map(g => g.linhas[2].time)].sort());
    assert.equal(T.eventos.grupos.length, 32);
  }
});

test('Sul-Americana, uma temporada: Fase 1 dentro de cada país e em ida e volta, quem desce da Libertadores entra, vice contra terceiro no playoff', () => {
  const lib = new Set(C.LIB.times);
  for (const seed of [9, 10]) {
    const T = umaTemporada(C.SULA, estado, seed), f = fases(T), F = n => T.fases.filter(x => x.fase === n);
    assert.deepEqual(f, { fase1: 16, playoff: 8, oitavas: 8, quartas: 4, semi: 2, final: 1 });
    for (const c of F('fase1')) { assert.equal(paisDe(c.melhor), paisDe(c.pior)); assert.equal(c.jogos.length, 2, 'ida e volta em 2027'); assert.ok(!lib.has(c.melhor) && !lib.has(c.pior)); }
    const nosGrupos = T.grupos.flatMap(g => g.linhas.map(l => l.time));
    assert.equal(nosGrupos.length, 32); assert.equal(nosGrupos.filter(t => lib.has(t)).length, 4, 'os quatro eliminados da Fase 3 da Libertadores');
    for (const t of C.SULA.entradas.grupos) assert.ok(nosGrupos.includes(t), t);
    const vices = T.grupos.map(g => g.linhas[1].time), lideres = T.grupos.map(g => g.linhas[0].time);
    for (const c of F('playoff')) { assert.ok(vices.includes(c.melhor) && lib.has(c.pior) && !nosGrupos.includes(c.pior), 'vice de grupo contra terceiro da Libertadores'); assert.equal(c.jogos[1].casa, c.melhor, 'a volta na casa do vice da Sul-Americana'); }
    for (const c of F('oitavas')) assert.ok(lideres.includes(c.melhor) && F('playoff').some(p => p.vencedor === c.pior));
  }
});

test('oitavas: na Libertadores de 2027 ninguém reencontra o grupo; na Sul-Americana, e sem a regra, pode; das quartas em diante, pode nas duas', () => {
  const reencontros = (comp, fases, n) => { let k = 0; for (let seed = 1; seed <= n; seed++) { const T = umaTemporada(comp, estado, seed), g = {}; T.grupos.forEach((x, i) => x.linhas.forEach(l => { g[l.time] = i; })); for (const c of T.fases) if (fases.includes(c.fase) && g[c.melhor] !== undefined && g[c.melhor] === g[c.pior]) k++; } return k; };
  assert.equal(C.LIB.fases.find(f => f.id === 'oitavas').semMesmoGrupo, true); assert.equal(C.SULA.fases.find(f => f.id === 'oitavas').semMesmoGrupo, undefined);
  assert.equal(reencontros(C.LIB, ['oitavas'], 150), 0); assert.ok(reencontros(C.LIB, ['quartas', 'semi', 'final'], 150) > 0); assert.ok(reencontros(C.SULA, ['oitavas'], 60) > 0);
  const antiga = { ...C.LIB, fases: C.LIB.fases.map(({ semMesmoGrupo, ...f }) => f) }; assert.ok(reencontros(antiga, ['oitavas'], 60) > 20, 'pela regra de 2026, cerca de um por temporada');
});

test('playoff da Sul-Americana de 2023 a 2026: a volta foi sempre na casa do vice de grupo dela', () => {
  for (const ano of [2023, 2024, 2025, 2026]) {
    const J = ler(`data/conmebol/sula/${ano}.json`).jogos, emGrupo = new Set(J.filter(j => /group/i.test((j.secao || '') + (j.grupo || ''))).flatMap(j => [j.casa, j.fora])), pares = {};
    for (const j of J.filter(x => /play-?off/i.test(x.secao || ''))) (pares[[j.casa, j.fora].sort().join('|')] ||= []).push(j);
    assert.equal(Object.keys(pares).length, 8, String(ano));
    for (const v of Object.values(pares)) { const volta = v.sort((a, b) => a.data.localeCompare(b.data)).at(-1); assert.ok(emGrupo.has(volta.casa) && !emGrupo.has(volta.fora), `${ano}: ${volta.casa} × ${volta.fora}`); }
  }
});

test('Monte Carlo da Série D e das copas: cada fase soma o número de vagas, e a mesma semente dá o mesmo resultado', () => {
  const R = Object.fromEntries(['D', 'CB', 'LIB', 'SULA'].map(id => [id, simMC(C[id], estado, { nS: 400, seed: 3 })]));
  const esperado = {
    D: { fase2: 64, fase3: 32, oitavas: 16, quartas: 8, acesso: 6, semi: 4, final: 2, titulo: 1 },
    CB: { fase1: 40, fase2: 80, fase3: 48, fase4: 24, fase5: 32, oitavas: 16, quartas: 8, semi: 4, final: 2, titulo: 1 },
    LIB: { fase1: 6, fase2: 16, fase3: 8, grupos: 32, sula: 12, oitavas: 16, quartas: 8, semi: 4, final: 2, titulo: 1 },
    SULA: { fase1: 32, grupos: 32, playoff: 16, oitavas: 16, quartas: 8, semi: 4, final: 2, titulo: 1 }
  };
  for (const [id, e] of Object.entries(esperado)) for (const [k, n] of Object.entries(e)) perto(soma(R[id], 'ev', k), 100 * n, `${id} ${k}`);
  perto(soma(R.D, 'zonas', 'avanca'), 6400, 'Série D: 64 passam dos grupos');
  for (const l of R.D.linhas) { perto(l.posF.reduce((a, b) => a + b, 0), 100, l.time); perto(l.zonas.avanca, l.ev.fase2, l.time); assert.ok(l.ev.acesso >= l.ev.semi - 1e-9 && l.pts > 5 && l.pts < 25); }
  assert.deepEqual(R.D.cortes.map(c => [c.zona, c.pos]), [['avanca', 4]]); assert.ok(R.D.cortes[0].p50 >= 11 && R.D.cortes[0].p50 <= 14);
  // copas continentais: a posição no grupo existe só nas temporadas em que o clube chega lá
  for (const l of R.LIB.linhas) { perto(l.posF.reduce((a, b) => a + b, 0), l.ev.grupos, l.time); perto(l.zonas.passa, l.ev.oitavas, l.time); }
  for (const t of C.LIB.entradas.grupos) perto(R.LIB.linhas.find(l => l.time === t).ev.grupos, 100, t);
  for (const l of R.SULA.linhas) assert.ok(l.zonas.lider <= l.ev.oitavas + 1e-9, l.time);
  // na Copa do Brasil a Série A entra na 5ª fase; quem joga a 1ª tem 100% nela
  for (const t of C.CB.entradas.fase5) { const l = R.CB.linhas.find(x => x.time === t); perto(l.ev.fase5, 100, t); assert.equal(l.ev.fase1, 0); assert.deepEqual(l.posF, []); }
  // a lista das copas vem ordenada por quem vai mais longe
  for (const id of ['CB', 'LIB', 'SULA']) for (let i = 1; i < R[id].linhas.length; i++) assert.ok(R[id].linhas[i - 1].ev.titulo >= R[id].linhas[i].ev.titulo, id);
  for (const l of R.CB.linhas.slice(0, 8)) assert.equal(clubes[l.time].serie, 'A', 'os oito mais prováveis campeões da Copa do Brasil são da Série A');
  for (const id of ['D', 'CB', 'LIB', 'SULA']) assert.deepEqual(simMC(C[id], estado, { nS: 60, seed: 21 }), simMC(C[id], estado, { nS: 60, seed: 21 }), id);
  assert.notDeepEqual(simMC(C.CB, estado, { nS: 60, seed: 21 }).linhas.map(l => l.ev.titulo), simMC(C.CB, estado, { nS: 60, seed: 22 }).linhas.map(l => l.ev.titulo));
});

test('força nas copas: Série A acima da Série D na Copa do Brasil, brasileiro acima do boliviano fora da altitude', () => {
  const [x] = chancesDoClube(C.CB, estado, 'Flamengo', ['Capivariano']);
  assert.ok(x.casa[0] > 80 && x.fora[0] > 65, JSON.stringify(x));
  const [b] = chancesDoClube(C.LIB, estado, 'Flamengo', ['Bolívar']);
  // La Paz tira metade da vantagem, mas o boliviano entra como clube médio do país: o Flamengo segue à frente
  // (o Bolívar ganha em casa uma vez em quatro: era 26%, 25% desde que o G4 de quatro anos entrou, em 14/12)
  assert.ok(b.casa[0] > 85 && b.fora[0] < 50 && b.fora[2] > 22, 'em casa, muito favorito; em La Paz, jogo aberto: ' + JSON.stringify(b));
  const [o] = chancesDoClube(C.LIB, estado, 'Flamengo', ['Olimpia']); assert.ok(o.fora[0] > b.fora[0] && o.casa[0] < b.casa[0], 'fora da altitude, o paraguaio é mais forte em Assunção do que o boliviano seria');
  // placar de copa só entra em jogo da chave sorteada: a simulação recusa em vez de ignorar
  assert.throws(() => simMC(C.CB, estado, { nS: 5, reais: [{ comp: 'CB', casa: 'Baré', fora: 'ABECAT', gc: 1, gf: 0 }] }), /chave sorteada/);
  assert.throws(() => simMC(C.LIB, estado, { nS: 5, reais: [{ comp: 'LIB', casa: 'Flamengo', fora: 'Bolívar', gc: 1, gf: 0 }] }), /chave oficial/);
});

test('potes: o campeão e os mais bem colocados no ranking em cima, quem vem da fase preliminar no último, um de cada pote por grupo', () => {
  const r = mulberry32(11), diretos = Array.from({ length: 28 }, (_, i) => i), vindos = [28, 29, 30, 31];
  // ranking: o clube i tem a posição i + 1, menos os seis últimos, que não têm; o campeão é o 20
  const rank = Float64Array.from({ length: 32 }, (_, i) => (i < 22 ? i + 1 : SEM_RANKING));
  const potes = montarPotes(diretos, vindos, rank, 20, r);
  assert.deepEqual(potes.map(p => p.length), [8, 8, 8, 8]);
  assert.deepEqual(potes[0], [20, 0, 1, 2, 3, 4, 5, 6], 'pote 1: o campeão e os sete primeiros do ranking');
  assert.deepEqual(potes[1], [7, 8, 9, 10, 11, 12, 13, 14]);
  assert.deepEqual([...potes[2]].sort((a, b) => a - b).slice(0, 6), [15, 16, 17, 18, 19, 21], 'pote 3: o resto do ranking e dois sem posição');
  assert.deepEqual(potes[3].slice(4), vindos, 'quem vem da fase preliminar fecha o pote 4');
  // os sem ranking mudam de ordem de um sorteio para o outro
  const vistos = new Set(); for (let k = 0; k < 50; k++) vistos.add(montarPotes(diretos, vindos, rank, 20, r)[3].slice(0, 4).join());
  assert.ok(vistos.size > 5);
  assert.throws(() => montarPotes(diretos.slice(1), vindos, rank, 20, r), /não fecha/);
  // grupos: um de cada pote, sem repetir país (os que vieram da fase preliminar são isentos)
  const pais = i => (i === 20 || i < 3 || i === 7 || i === 22 ? 'BRA' : i < 6 || i === 8 || i === 15 || i === 23 || i === 24 ? 'ARG' : 'P' + (i % 8)), isento = i => i >= 28;
  for (let k = 0; k < 300; k++) {
    const p = montarPotes(diretos, vindos, rank, 20, r), g = sortearGruposComPotes(p, r, pais, isento);
    assert.deepEqual(g.flat().sort((a, b) => a - b), [...diretos, ...vindos]);
    for (const grupo of g) {
      grupo.forEach((x, q) => assert.ok(p[q].includes(x), 'o clube da posição q do grupo vem do pote q'));
      const fixos = grupo.filter(x => !isento(x)).map(pais); assert.equal(new Set(fixos).size, fixos.length, 'país repetido no grupo');
    }
  }
  assert.throws(() => sortearGruposComPotes([[0, 1], [2]], r, pais, isento), /tamanhos diferentes/);
  // cabeças de chave: cada uma enfrenta um dos outros e nunca outra cabeça
  for (let k = 0; k < 100; k++) { const c = sortearComCabecas([0, 1, 2], [10, 11, 12], r, (a, b) => a === 0 && b === 10); assert.deepEqual(c.map(x => x[0]), [0, 1, 2]); assert.deepEqual(c.map(x => x[1]).sort(), [10, 11, 12]); assert.notEqual(c[0][1], 10); }
});

test('Libertadores e Sul-Americana de 2027 com os potes prováveis: Palmeiras e os do topo do ranking nunca se cruzam nos grupos', () => {
  const L = C.LIB, pote1 = ['Palmeiras', 'Flamengo', 'Boca Juniors', 'River Plate', 'Peñarol', 'Fluminense', 'Independiente del Valle', 'Olimpia'], pote2 = ['Grêmio', 'Bolívar', 'Cruzeiro', 'Colo-Colo', 'Universitario', 'Junior', 'Rosario Central', 'Alianza Lima'],
    pote3 = ['Universidad de Chile', 'Independiente Santa Fe', 'Argentinos Juniors', 'Always Ready', 'Platense', 'Bahia', 'Carabobo', 'Liverpool'], pote4 = ['Nacional-PAR', 'Macará', 'Metropolitanos', 'Belgrano'];
  assert.equal(L.potes.campeao, 'Palmeiras'); assert.equal(L.potes.publicadoEm, '2026-12-14'); assert.equal(L.potes.ate, undefined);
  // a posição de todos vem do ranking refeito: a ordem dos que entram direto dá os quatro potes
  assert.deepEqual(L.entradas.grupos.slice().sort((a, b) => L.potes.ordem[a] - L.potes.ordem[b]), [...pote1, ...pote2, ...pote3, ...pote4]);
  assert.ok(L.times.every(t => L.potes.ordem[t] > 0), 'na Libertadores todo clube tem posição');
  assert.ok(Object.keys(L.potes.ordem).every(t => L.times.includes(t)) && Object.keys(C.SULA.potes.ordem).every(t => C.SULA.times.includes(t)), 'só quem joga a copa tem posição');
  assert.equal(C.SULA.potes.campeao, undefined, 'o campeão da Sul-Americana vai à Libertadores: sem cabeça fixa');
  for (let seed = 1; seed <= 120; seed++) {
    const T = umaTemporada(L, estado, seed);
    for (const g of T.grupos) {
      const t = g.linhas.map(x => x.time);
      assert.equal(t.filter(x => pote1.includes(x)).length, 1, `semente ${seed}, ${g.nome}: um clube do pote 1`);
      assert.equal(t.filter(x => pote2.includes(x)).length, 1, `semente ${seed}, ${g.nome}: um clube do pote 2`);
      assert.equal(t.filter(x => pote3.includes(x)).length, 1, `semente ${seed}, ${g.nome}: um clube do pote 3`);
    }
    // Cruzeiro e Grêmio, no pote 2, não podem cair com os três brasileiros do pote 1: o cabeça deles é sempre estrangeiro
    for (const br of ['Cruzeiro', 'Grêmio']) {
      const doGrupo = T.grupos.find(g => g.linhas.some(x => x.time === br)).linhas.map(x => x.time);
      assert.ok(doGrupo.some(x => ['Boca Juniors', 'River Plate', 'Peñarol', 'Independiente del Valle', 'Olimpia'].includes(x)), `semente ${seed}: ${doGrupo}`);
    }
  }
  // Sul-Americana de 2027: Fase 1 em ida e volta (jogo único até 2026)
  { const T = umaTemporada(C.SULA, estado, 3), f1 = T.fases.filter(f => f.fase === 'fase1'); assert.equal(f1.length, 16); assert.ok(f1.every(f => f.jogos.length === 2), 'cada confronto da Fase 1 com dois jogos'); }
  // Sul-Americana: os quatro que descem da Fase 3 da Libertadores ficam no pote 4; os sete mais bem colocados entre os diretos não se cruzam
  const topo = ['Atlético-MG', 'São Paulo', 'Estudiantes', 'Corinthians', 'Cerro Porteño', 'Lanús', 'Barcelona-ECU'];
  for (let seed = 1; seed <= 60; seed++) {
    const T = umaTemporada(C.SULA, estado, seed), dentro = new Set(T.grupos.flatMap(g => g.linhas.map(x => x.time)));
    // só valem os que chegaram aos grupos (Cerro Porteño e Barcelona-ECU jogam a Fase 1)
    const vivos = topo.filter(t => dentro.has(t));
    for (const g of T.grupos) assert.ok(g.linhas.filter(x => vivos.includes(x.time)).length <= 1, `semente ${seed}, ${g.nome}`);
  }
});

// Uma Supercopa de teste, para não depender de a final da Copa do Brasil de 2026 já estar nos dados.
const superDe = (casa, fora) => ({ id: 'SUPER', nome: 'Supercopa', tipo: 'copa', formato: 'final', ano: 2027, gols: C.CB.gols, zonas: [], colunas: ['titulo'], times: [casa, fora], entradas: { final: [casa, fora] },
  fases: [{ id: 'final', nome: 'Final', jogos: 'neutro', datas: ['2027-01-24'] }], tabela: [{ casa, fora, rodada: 1, data: '2027-01-24', neutro: true, nome: 'Final' }] });

test('Supercopa e Recopa: os jogos marcados, campo neutro na Supercopa e volta na casa do campeão da Libertadores na Recopa', () => {
  const R = C.RECOPA, S = superDe('Flamengo', 'Palmeiras');
  assert.deepEqual(R.times, ['Palmeiras', 'Boca Juniors']);
  assert.deepEqual(R.tabela.map(j => [j.casa, j.fora, j.data]), [['Boca Juniors', 'Palmeiras', '2027-02-17'], ['Palmeiras', 'Boca Juniors', '2027-02-24']]);
  for (let seed = 1; seed <= 30; seed++) {
    const T = umaTemporada(R, estado, seed), [c] = T.fases;
    assert.equal(T.fases.length, 1); assert.deepEqual(c.jogos.map(j => [j.casa, j.fora]), [['Boca Juniors', 'Palmeiras'], ['Palmeiras', 'Boca Juniors']]);
    const gm = c.jogos.reduce((s, j) => s + (j.casa === c.melhor ? j.gc : j.gf), 0), gp = c.jogos.reduce((s, j) => s + (j.casa === c.pior ? j.gc : j.gf), 0);
    assert.equal(c.melhor, 'Palmeiras'); assert.equal(c.penaltis, gm === gp); if (gm !== gp) assert.equal(c.vencedor, gm > gp ? c.melhor : c.pior);
    assert.deepEqual(T.eventos.titulo, [c.vencedor]);
    assert.equal(umaTemporada(S, estado, seed).fases[0].jogos.length, 1);
  }
  // campo neutro: trocar quem é o "mandante" da tabela só espelha as chances
  const [a] = jogosComChances(S, estado), [b] = jogosComChances(superDe('Palmeiras', 'Flamengo'), estado);
  perto(a.pH, b.pA, 'neutro'); perto(a.pD, b.pD, 'neutro'); assert.equal(a.neutro, true); assert.equal(a.nome, 'Final');
  // na Recopa a casa pesa: o Palmeiras vai melhor na volta do que na ida
  const [ida, volta] = jogosComChances(R, estado);
  assert.ok(volta.pH > ida.pA, `${volta.pH} ≤ ${ida.pA}`);
  // o título soma 100% e a mesma semente dá o mesmo resultado
  for (const comp of [R, S]) { const r = simMC(comp, estado, { nS: 2000, seed: 8 }); perto(soma(r, 'ev', 'titulo'), 100, comp.id); assert.deepEqual(r, simMC(comp, estado, { nS: 2000, seed: 8 })); }
});

test('Supercopa e Recopa: placar real ou digitado decide, empate no agregado vai aos pênaltis e o drift só conta o jogo que falta', () => {
  const R = C.RECOPA, S = superDe('Flamengo', 'Palmeiras'), g = (comp, casa, fora, gc, gf) => ({ comp: comp.id, casa, fora, gc, gf });
  const titulo = (comp, reais, t) => simMC(comp, estado, { nS: 2000, seed: 4, reais }).linhas.find(l => l.time === t).ev.titulo;
  assert.equal(titulo(S, [g(S, 'Flamengo', 'Palmeiras', 2, 0)], 'Flamengo'), 100);
  assert.equal(titulo(R, [g(R, 'Boca Juniors', 'Palmeiras', 3, 0), g(R, 'Palmeiras', 'Boca Juniors', 1, 0)], 'Boca Juniors'), 100);
  const p = titulo(R, [g(R, 'Boca Juniors', 'Palmeiras', 1, 0), g(R, 'Palmeiras', 'Boca Juniors', 1, 0)], 'Palmeiras');
  assert.ok(p > 45 && p < 55, `pênaltis: ${p}`);
  const so = preparar(R, estado, CFG_MODELO, [g(R, 'Boca Juniors', 'Palmeiras', 1, 0)]), sem = preparar(R, estado, CFG_MODELO);
  assert.ok(so.s.final.s > 0 && so.s.final.s < sem.s.final.s, 'com a ida jogada, o drift é o de uma data');
  assert.equal(preparar(R, estado, CFG_MODELO, [g(R, 'Boca Juniors', 'Palmeiras', 1, 0), g(R, 'Palmeiras', 'Boca Juniors', 0, 0)]).s.final.s, 0);
  assert.throws(() => preparar(R, estado, CFG_MODELO, [g(R, 'Palmeiras', 'Flamengo', 1, 0)]), /sem jogo correspondente/);
  assert.throws(() => preparar(C.CB, estado, CFG_MODELO, [{ comp: 'CB', casa: 'Flamengo', fora: 'Palmeiras', gc: 1, gf: 0 }]), /chave sorteada/);
});

test('fases prévias sorteadas: em toda temporada os confrontos e mandos da Conmebol; na Fase 3 decide em casa o mais bem colocado no ranking', () => {
  const K = C.LIB.chave, R = C.LIB.potes.ordem;
  for (let seed = 1; seed <= 60; seed++) {
    const T = umaTemporada(C.LIB, estado, seed), F = n => T.fases.filter(x => x.fase === n), f1 = F('fase1'), f2 = F('fase2'), f3 = F('fase3');
    const quem = x => { const k = K.fase1.findIndex(c => c.id === x); return k < 0 ? x : f1[k].vencedor; };
    assert.deepEqual(f1.map(c => [c.pior, c.melhor]), K.fase1.map(c => [c.ida, c.decide]), `semente ${seed}: Fase 1`);
    assert.deepEqual(f2.map(c => [c.pior, c.melhor]), K.fase2.map(c => [quem(c.ida), c.decide]), `semente ${seed}: Fase 2`);
    assert.deepEqual(f3.map(c => [c.melhor, c.pior].sort()), K.fase3.map(par => par.map(id => f2[K.fase2.findIndex(c => c.id === id)].vencedor).sort()), `semente ${seed}: Fase 3`);
    for (const c of f3) assert.ok(R[c.melhor] < R[c.pior] && c.jogos[1].casa === c.melhor, `semente ${seed}: ${c.melhor} decide em casa`);
    const S = umaTemporada(C.SULA, estado, seed).fases.filter(x => x.fase === 'fase1');
    assert.deepEqual(S.map(c => [c.pior, c.melhor, c.jogos[0].casa]), C.SULA.chave.fase1.map(c => [c.ida, c.decide, c.ida]), `semente ${seed}: Sul-Americana`);
  }
  // sem a chave (outro ano, ou um estudo), o motor segue sorteando com as cabeças do ranking
  const livre = { ...C.LIB, chave: undefined, tabela: null }, f2 = umaTemporada(livre, estado, 5).fases.filter(f => f.fase === 'fase2');
  assert.deepEqual(f2.map(f => f.melhor).sort(), K.fase2.map(c => c.decide).sort());
});

test('fases prévias: o placar real entra no confronto, decide quem passa e quem desce, e o que não cabe na chave é recusado', () => {
  const g = (casa, fora, gc, gf, extra = {}) => ({ comp: 'LIB', casa, fora, gc, gf, ...extra }), ev = (r, t, k) => r.linhas.find(l => l.time === t).ev[k] || 0;
  // o digitado na tela, sem a fase: vale a do jogo na tabela
  const ida = simMC(C.LIB, estado, { nS: 300, seed: 4, reais: [g('Everton de Viña del Mar', 'Santos', 4, 0)] }), antes = simMC(C.LIB, estado, { nS: 300, seed: 4 });
  assert.ok(ev(ida, 'Santos', 'fase3') < ev(antes, 'Santos', 'fase3') - 40, `${ev(antes, 'Santos', 'fase3')} → ${ev(ida, 'Santos', 'fase3')}`); assert.equal(ida.jogosRealizados, 1);
  const fim = [g('Everton de Viña del Mar', 'Santos', 4, 0), g('Santos', 'Everton de Viña del Mar', 1, 0)];
  const r = simMC(C.LIB, estado, { nS: 100, seed: 4, reais: fim }); assert.deepEqual([ev(r, 'Santos', 'fase3'), ev(r, 'Everton de Viña del Mar', 'fase3')], [0, 100]);
  // pênaltis no dado decidem o agregado empatado
  const pen = simMC(C.LIB, estado, { nS: 60, seed: 4, reais: [g('Recoleta', 'Universidad Católica-ECU', 1, 0, { fase: 'fase1', data: '2027-02-03' }), g('Universidad Católica-ECU', 'Recoleta', 1, 0, { fase: 'fase1', data: '2027-02-10', penC: 2, penF: 4 })] });
  assert.deepEqual([ev(pen, 'Recoleta', 'fase2'), ev(pen, 'Universidad Católica-ECU', 'fase2')], [100, 0]);
  // confronto que só se conhece depois da Fase 1: entra com a fase, mesmo sem estar na tabela
  const p1 = [g('Real Potosí', 'Melgar', 0, 1), g('Melgar', 'Real Potosí', 1, 0)], c2 = [g('Melgar', 'Athletico-PR', 3, 0, { fase: 'fase2' }), g('Athletico-PR', 'Melgar', 0, 0, { fase: 'fase2' })];
  const q = simMC(C.LIB, estado, { nS: 60, seed: 4, reais: [...p1, ...c2] }); assert.deepEqual([ev(q, 'Melgar', 'fase3'), ev(q, 'Athletico-PR', 'fase3')], [100, 0]);
  // a data só deixa de ter drift com todos os confrontos dela jogados
  const s = reais => preparar(C.LIB, estado, CFG_MODELO, reais).s, cheia = s([]).fase1.s;
  const idas = C.LIB.tabela.filter(j => j.nome === 'Fase 1, ida').map(j => g(j.casa, j.fora, 0, 0)), voltas = C.LIB.tabela.filter(j => j.nome === 'Fase 1, volta').map(j => g(j.casa, j.fora, 1, 0));
  assert.equal(s(idas.slice(0, 2)).fase1.s, cheia); assert.ok(s(idas).fase1.s > 0 && s(idas).fase1.s < cheia); assert.equal(s([...idas, ...voltas]).fase1.s, 0); assert.ok(s([...idas, ...voltas]).fase2.s > 0);
  // a Sul-Americana lê os placares da Libertadores para saber quem desce: o Santos, fora na Fase 2, não chega aos grupos dela
  const e2 = montarEstado({ clubes, P, comps, resultados: fim.map((x, k) => ({ ...x, fase: 'fase2', data: k ? '2027-02-24' : '2027-02-17' })) });
  const sula = simMC(C.SULA, e2, { nS: 150, seed: 4 }); assert.equal(ev(sula, 'Santos', 'grupos') + ev(sula, 'Santos', 'playoff'), 0); assert.ok(ev(sula, 'Athletico-PR', 'grupos') > 0);
  // o que não cabe na chave
  assert.throws(() => preparar(C.LIB, estado, CFG_MODELO, [g('Santos', 'Aucas', 1, 0, { fase: 'fase2' })]), /não é confronto da chave/);
  assert.throws(() => preparar(C.LIB, estado, CFG_MODELO, [g('Flamengo', 'Bolívar', 1, 0, { fase: 'grupos' })]), /chave oficial/);
  assert.throws(() => preparar(C.SULA, estado, CFG_MODELO, [{ ...g('LDU Quito', 'Barcelona-ECU', 1, 0), comp: 'SULA', fase: 'fase1' }]), /não é confronto da chave/);
});

// ------------------------------------------------------------------ Copa do Brasil de 2027

const FCB = ler('data/2027/fontes/copa_do_brasil_2027.json');

test('Copa do Brasil 2027, 1ª fase: os 20 jogos do sorteio da CBF com o mandante dela; placar real decide, com pênaltis, e tira o drift da data', () => {
  assert.deepEqual(C.CB.tabela.map(j => [j.casa, j.fora]), FCB.fase1.jogos);
  // a data-base é 06/01; o dia que a CBF marca (data/2027/datas_cbf.json) vai de 05 a 07/01
  assert.ok(C.CB.tabela.every(j => j.data >= '2027-01-05' && j.data <= '2027-01-07' && j.fase === 'fase1'));
  const js = jogosComChances(C.CB, estado);
  assert.equal(js.length, 20); for (const j of js) assert.ok(Math.abs(j.pH + j.pD + j.pA - 1) < 1e-3, `${j.casa} × ${j.fora}`);
  const g = (casa, fora, gc, gf, extra = {}) => ({ comp: 'CB', casa, fora, gc, gf, ...extra });
  const r = simMC(C.CB, estado, { nS: 400, seed: 2, reais: [g('Vitória-ES', 'Porto-BA', 0, 2), g('Ji-Paraná', 'Galvez', 1, 1, { penC: 4, penF: 2 }), g('Luverdense', 'Gurupi', 1, 1)] }), ev = t => r.linhas.find(l => l.time === t).ev.fase2 || 0;
  assert.deepEqual([ev('Porto-BA'), ev('Vitória-ES'), ev('Ji-Paraná'), ev('Galvez')], [100, 0, 100, 0]);
  assert.ok(ev('Luverdense') > 35 && ev('Luverdense') < 65, 'empate sem pênaltis nos dados: 50% para cada lado, ' + ev('Luverdense'));
  const parcial = preparar(C.CB, estado, CFG_MODELO, [g('Vitória-ES', 'Porto-BA', 0, 2)]), todos = preparar(C.CB, estado, CFG_MODELO, FCB.fase1.jogos.map(([a, b]) => g(a, b, 1, 0)));
  assert.ok(parcial.s.fase1.s > 0 && todos.s.fase1.s === 0 && todos.s.fase2.s > 0, 'com a 1ª fase toda jogada, a data dela não tem mais drift');
  assert.equal(jogosComChances(C.CB, estado, { reais: [g('Vitória-ES', 'Porto-BA', 0, 2)] })[0].placar.join(), '0,2');
});

test('sorteio por proximidade: com 800 km e mínimo de três, a 1ª fase cai no pote da CBF em 32 dos 40 clubes; os dois pares reais fora da lista têm um clube isolado', () => {
  const pc = preparar(C.CB, estado), { D, n, perto: pt, uf, idx } = pc, lista = pc.E.fase1;
  const adj = opcoesRegionais(lista, D, n, pt, 800, 3, (a, b) => uf[a] === uf[b]), x = t => lista.indexOf(idx[t]);
  // a distância é a do haversine entre as sedes: Belém–Macapá ~330 km; Porto Alegre–Manaus ~3.130 km
  perto(Math.round(D[idx.Remo * n + idx['Santos-AP']] / 10), 33, 'Belém–Macapá'); assert.ok(Math.abs(distanciaKm([-30.0346, -51.2177], [-3.119, -60.0217]) - 3132) < 15);
  const faixa = c => (c <= 3 ? '3' : c === 4 ? '4' : c <= 6 ? '5–6' : c <= 9 ? '7–9' : '10 ou mais');
  let batem = 0; for (const [pote, cl] of Object.entries(FCB.potesDaFase1.potes)) for (const t of cl) batem += faixa(adj[x(t)].length) === pote;
  assert.equal(batem, 32);
  for (let k = 0; k < lista.length; k++) { assert.ok(adj[k].length >= 3); for (const y of adj[k]) assert.ok(adj[y].includes(k) && uf[lista[k]] !== uf[lista[y]], 'simétrica e sem o mesmo estado'); }
  const fora = FCB.fase1.jogos.filter(([a, b]) => !adj[x(a)].includes(x(b)));
  assert.deepEqual(fora, [['ABECAT', 'Baré'], ['União Araguainense', 'Sport Sinop']]);
  for (const t of ['Baré', 'Sport Sinop']) assert.ok(lista.filter(b => b !== idx[t] && uf[b] !== uf[idx[t]] && D[idx[t] * n + b] <= 800).length < 3, `${t} é isolado`);
});

test('sorteio por proximidade: todo clube uma vez, restrições respeitadas e quase todo par dentro das listas', () => {
  const pc = preparar(C.CB, estado), { D, n, perto: pt, uf, serieB } = pc, r = mulberry32(17);
  const proibido = (a, b) => uf[a] === uf[b] || (serieB[a] && serieB[b]);
  let pares = 0, fora = 0, longe = 0;
  for (let k = 0; k < 300; k++) {
    const lista = [...pc.E.fase2, ...pc.jogos.map(j => (r() < 0.5 ? j.c : j.f))], p = sorteioRegional(lista, D, n, pt, { km: 800, minimo: 3 }, proibido, r);
    const adj = opcoesRegionais(lista, D, n, pt, 800, 3, proibido), x = a => lista.indexOf(a);
    assert.deepEqual(p.flat().sort((a, b) => a - b), [...lista].sort((a, b) => a - b));
    for (const [a, b] of p) { pares++; if (!adj[x(a)].includes(x(b))) fora++; if (D[a * n + b] > 800) longe++; assert.ok(!proibido(a, b), `${pc.times[a]} × ${pc.times[b]}`); }
  }
  // fora da lista só quem sobra sem opção (no Norte, sobretudo); acima de 800 km também os isolados, pela lista
  assert.ok(fora / pares < 0.03 && longe / pares < 0.1, `fora da lista ${(100 * fora / pares).toFixed(1)}%, acima de 800 km ${(100 * longe / pares).toFixed(1)}%`);
  assert.throws(() => sorteioRegional([1, 2, 3], D, n, pt, { km: 800, minimo: 3 }, () => false, r), /ímpar/);
  // blocos: a metade de cima do ranking sempre contra a de baixo
  const pts = Float64Array.from({ length: 8 }, (_, i) => 100 - i);
  for (let k = 0; k < 50; k++) for (const [a, b] of sortearBlocos([0, 1, 2, 3, 4, 5, 6, 7], pts, r)) assert.ok(a < 4 && b >= 4);
});

test('Copa do Brasil 2027, da 2ª à 5ª fase: sem mesmo estado nem dois da Série B na 2ª, os oito da 3ª não se cruzam e mandam, blocos pelo ranking na 5ª', () => {
  const B = new Set(C.CB.times.filter(t => clubes[t].serie === 'B')), oito = new Set(C.CB.entradas.fase3), rnc = t => C.CB.rnc[t] ?? 0;
  for (const seed of [1, 2, 3, 4, 5, 6]) {
    const T = umaTemporada(C.CB, estado, seed), F = id => T.fases.filter(c => c.fase === id);
    for (const c of F('fase2')) { assert.notEqual(clubes[c.melhor].uf, clubes[c.pior].uf, `${c.melhor} × ${c.pior}`); assert.ok(!(B.has(c.melhor) && B.has(c.pior)), `${c.melhor} × ${c.pior}`); }
    for (const c of F('fase3')) { assert.ok(!(oito.has(c.melhor) && oito.has(c.pior))); if (oito.has(c.pior)) assert.fail(`${c.pior} entra na 3ª fase e não manda`); }
    assert.equal(F('fase3').filter(c => oito.has(c.melhor)).length, 8);
    const f5 = F('fase5'), corte = f5.flatMap(c => [c.melhor, c.pior]).map(rnc).sort((a, b) => b - a)[15];
    for (const c of f5) assert.ok((rnc(c.melhor) >= corte) !== (rnc(c.pior) >= corte) || rnc(c.melhor) === rnc(c.pior), `${c.melhor} × ${c.pior}`);
    for (const c of [...F('fase2'), ...F('fase4'), ...F('fase5')]) assert.equal(c.jogos.at(-1).casa, c.melhor);
  }
  // o mando sorteado sai dos dois lados
  const mandante = []; for (const seed of [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]) for (const c of umaTemporada(C.CB, estado, seed).fases.filter(c => c.fase === 'fase5')) mandante.push(rnc(c.melhor) > rnc(c.pior));
  assert.ok(mandante.filter(Boolean).length > 50 && mandante.filter(x => !x).length > 50, 'a volta em casa é sorteada, não do mais bem colocado');
});
