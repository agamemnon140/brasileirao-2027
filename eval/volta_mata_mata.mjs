// O JOGO DE VOLTA DO MATA-MATA: O MOTOR ERRA QUEM PASSA? (14/12/2026)
//
//   node eval/volta_mata_mata.mjs        (cerca de um minuto; grava eval/out/volta_mata_mata.txt e .json)
//
// Pergunta do dono: o jogo de volta não é uma partida qualquer. Quem está na frente no agregado
// protege o resultado; quem está atrás arrisca. O motor joga a volta como um jogo comum (Poisson
// independente com a força da véspera; empate no agregado vai aos pênaltis, 50/50). Antes de
// construir um modelo de estado do jogo, medir se o motor erra a volta.
//
// Base: todos os confrontos de ida e volta de 2022 a 2026 com os dois jogos na base. Séries B
// (playoff de 2026), C (final) e D (mata-mata), Copa do Brasil, Libertadores e Sul-Americana
// (prévias e mata-mata; as finais são jogo único). Nenhum desses torneios usou gol fora de casa
// nesses anos (Copa do Brasil desde 2018, Conmebol desde 2022): empate no agregado é pênalti.
// Previsão: o motor de cada ano ajustado nos outros, como nos demais estudos. Jogos do Brasil
// pelo fechamento (eval/consolidado.mjs, com o Paulistão no replay); jogos continentais pela
// KIF com o corte de −0,10 dos clubes de fora do Brasil e da Argentina na Libertadores
// (eval/integrado.mjs). A volta é prevista com a força depois da ida real, como o app faz.
//
// Para cada volta, pelo placar real da ida: vantagem de quem lidera (0, 1, 2, 3+) e três
// desfechos nos 90 minutos da volta, previstos e reais:
//   L  quem liderava passa sem pênaltis
//   P  o agregado empata e vai aos pênaltis
//   T  quem estava atrás passa sem pênaltis
// "Passa" conta pênalti como meio (o 50/50 do motor), para tirar a sorte da disputa da conta.
// Gols de quem lidera e de quem persegue, previstos (soma dos λ) e reais. Controles: as idas, as
// voltas com o agregado empatado e os outros jogos dos mesmos torneios.
//
// REGRA DE LEITURA, escrita antes de rodar. Leitura, sem decisão no motor.
//   Desvio = em alguma faixa de vantagem (1, 2, 3+), real menos previsto em L, P ou "passa" com
//   |z| ≥ 2 (z pela variância binomial da soma das previsões), ou a soma de z² das três faixas em
//   "passa" acima de 7,8 (qui-quadrado com 3 graus, 5%). São nove comparações: um |z| perto de 2
//   sozinho é fraco.
//   Sem desvio: o mata-mata fica como está, e o modelo em blocos de 15 minutos não é construído.
//   Com desvio: o próximo passo é o modelo em blocos, ajustado nesse desvio e medido na régua R1
//   dos jogos de volta.
import fs from 'node:fs';
import path from 'node:path';
import { RAIZ } from './lib/dados.mjs';
import { ANOS_ESCOLHA, ANO_CONFIRMA } from './lib/metricas.mjs';
import { preverMotor, confrontosDe, daCopa, chaveJ, difDe, lpt, fora2, COMPS_CONT } from './lib/idavolta.mjs';

const L = [], p = s => { L.push(s); console.log(s); }, saida = {};
const TODOS = [...ANOS_ESCOLHA, ANO_CONFIRMA];
const sn = (x, d = 1) => (x >= 0 ? '+' : '−') + Math.abs(x).toFixed(d), pc = x => (100 * x).toFixed(1);

// ---------------------------------------------------------------- previsões e confrontos (eval/lib/idavolta.mjs)
const prevs = TODOS.flatMap(a => preverMotor(a)).filter(daCopa);
const { confrontos, descartadas } = confrontosDe(prevs);

// Cada volta pelo lado de quem lidera depois da ida (no agregado empatado, pelo mandante da volta).
const voltas = confrontos.map(({ fase, ida, volta }) => {
  const A = volta.jogo.casa, vA = ida.jogo.gf - ida.jogo.gc; // vantagem do mandante da volta depois da ida
  const s = Math.abs(vA), liderEmCasa = vA >= 0; // no empate, "líder" = mandante da volta
  const lL = liderEmCasa ? volta.lC : volta.lF, lT = liderEmCasa ? volta.lF : volta.lC, gL = liderEmCasa ? volta.jogo.gc : volta.jogo.gf, gT = liderEmCasa ? volta.jogo.gf : volta.jogo.gc;
  const { pL, pP, pT } = lpt(lL, lT, s);
  const real = gL - gT + s > 0 ? 'L' : gL - gT + s === 0 ? 'P' : 'T';
  const comp = volta.jogo.comp, ano = volta.jogo.ano;
  return { fase, comp, ano, A, s, liderEmCasa, lL, lT, gL, gT, pL, pP, pT, real, bloco: COMPS_CONT.has(comp) ? 'continental' : 'Brasil' };
});

// ---------------------------------------------------------------- contas
const z = (O, E, V) => (V > 0 ? (O - E) / Math.sqrt(V) : 0);
function resumo(k) {
  const n = k.length; if (!n) return null;
  const S = f => k.reduce((a, r) => a + f(r), 0);
  const cls = c => { const O = S(r => (r.real === c ? 1 : 0)), E = S(r => r['p' + c]), V = S(r => r['p' + c] * (1 - r['p' + c])); return { real: O / n, prev: E / n, z: z(O, E, V) }; };
  // "passa" com pênalti como meio: 1, ½, 0
  const pas = { O: S(r => (r.real === 'L' ? 1 : r.real === 'P' ? 0.5 : 0)), E: S(r => r.pL + 0.5 * r.pP), V: S(r => r.pL + 0.25 * r.pP - (r.pL + 0.5 * r.pP) ** 2) };
  const gols = (g, l) => { const O = S(g), E = S(l); return { real: O / n, prev: E / n, razao: O / E, z: z(O, E, E) }; };
  return { n, L: cls('L'), P: cls('P'), T: cls('T'), passa: { real: pas.O / n, prev: pas.E / n, z: z(pas.O, pas.E, pas.V) }, golsLider: gols(r => r.gL, r => r.lL), golsPerseguidor: gols(r => r.gT, r => r.lT), golsTotal: gols(r => r.gL + r.gT, r => r.lL + r.lT) };
}
const linha = (rot, r) => r && p(`  ${rot.padEnd(30)} n=${String(r.n).padStart(4)} · passa ${pc(r.passa.prev)}→${pc(r.passa.real)}% (z ${sn(r.passa.z)}) · L ${pc(r.L.prev)}→${pc(r.L.real)} (${sn(r.L.z)}) · P ${pc(r.P.prev)}→${pc(r.P.real)} (${sn(r.P.z)}) · T ${pc(r.T.prev)}→${pc(r.T.real)} (${sn(r.T.z)}) · gols líder ${r.golsLider.prev.toFixed(2)}→${r.golsLider.real.toFixed(2)} (${sn(r.golsLider.z)}), perseguidor ${r.golsPerseguidor.prev.toFixed(2)}→${r.golsPerseguidor.real.toFixed(2)} (${sn(r.golsPerseguidor.z)})`);
const faixa = s => (s >= 3 ? '3+' : String(s)), FAIXAS = ['1', '2', '3+'];

p('O JOGO DE VOLTA DO MATA-MATA: O MOTOR ERRA QUEM PASSA?\n');
const porComp = {}; for (const v of voltas) porComp[v.comp] = (porComp[v.comp] || 0) + 1;
p(`Confrontos de ida e volta, 2022–2026: ${voltas.length} (${Object.entries(porComp).map(([c, n]) => `${c} ${n}`).join(', ')}).`);
p(`Fases com pares repetidos que NÃO entraram (grupos e quadrangulares): ${descartadas.length}.`);
p('Leitura: previsto→real; z = (real − previsto)/desvio da soma. "passa" conta pênalti como meio.\n');

saida.n = voltas.length; saida.porComp = porComp; saida.faixas = {};
p('1. Voltas por vantagem de quem lidera depois da ida (todas as competições):');
for (const f of ['0', ...FAIXAS]) { const r = resumo(voltas.filter(v => faixa(v.s) === f)); saida.faixas[f] = r; linha(f === '0' ? 'agregado empatado' : `líder por ${f}`, r); }
const z2 = FAIXAS.reduce((a, f) => a + saida.faixas[f].passa.z ** 2, 0);
saida.qui2Passa = +z2.toFixed(2); p(`  soma de z² de "passa" nas faixas 1, 2 e 3+: ${z2.toFixed(2)} (limite 7,8)`);

p('\n2. Cortes de leitura (vantagem de 1 gol e de 1 a 3+ juntas):');
saida.cortes = {};
for (const [rot, f] of [['Brasil', v => v.bloco === 'Brasil'], ['continental', v => v.bloco === 'continental'], ['Série D', v => v.comp === 'D'], ['Copa do Brasil', v => v.comp === 'CB'], ['Libertadores', v => v.comp === 'lib'], ['Sul-Americana', v => v.comp === 'sula'], ['líder decide em casa', v => v.liderEmCasa], ['líder decide fora', v => !v.liderEmCasa], ['2022–2025', v => v.ano <= 2025], ['2026', v => v.ano === 2026]]) {
  const k1 = voltas.filter(v => v.s === 1 && f(v)), k = voltas.filter(v => v.s >= 1 && f(v));
  saida.cortes[rot] = { um: resumo(k1), todos: resumo(k) };
  linha(`${rot}, líder por 1`, saida.cortes[rot].um); linha(`${rot}, líder por 1+`, saida.cortes[rot].todos);
}

// ---------------------------------------------------------------- controles
p('\n3. Controles: gols e empates, previsto→real');
const ctl = (rot, rs) => { const n = rs.length, S = f => rs.reduce((a, r) => a + f(r), 0), Eg = S(r => r.lC + r.lF), Og = S(r => r.jogo.gc + r.jogo.gf), Ed = S(r => r.pD), Od = S(r => (r.jogo.gc === r.jogo.gf ? 1 : 0)), Vd = S(r => r.pD * (1 - r.pD));
  const o = { n, gols: [+(Eg / n).toFixed(3), +(Og / n).toFixed(3), +z(Og, Eg, Eg).toFixed(2)], empate: [+(Ed / n).toFixed(3), +(Od / n).toFixed(3), +z(Od, Ed, Vd).toFixed(2)] };
  p(`  ${rot.padEnd(44)} n=${String(n).padStart(5)} · gols por jogo ${o.gols[0].toFixed(2)}→${o.gols[1].toFixed(2)} (z ${sn(o.gols[2])}) · empates ${pc(o.empate[0])}→${pc(o.empate[1])}% (z ${sn(o.empate[2])})`); return o; };
const idas = new Set(confrontos.map(c => c.ida)), voltasJ = new Set(confrontos.map(c => c.volta));
saida.controles = {
  idas: ctl('idas', confrontos.map(c => c.ida)),
  voltas: ctl('voltas (todas)', confrontos.map(c => c.volta)),
  voltasEmpatadas: ctl('voltas com o agregado empatado', confrontos.filter(c => c.ida.jogo.gc === c.ida.jogo.gf).map(c => c.volta)),
  outros: ctl('outros jogos dos mesmos torneios (sem finais neutras)', prevs.filter(r => !idas.has(r) && !voltasJ.has(r) && !r.jogo.neutro)),
};

// ---------------------------------------------------------------- a mesma conta sem a ida na força
// Escrito depois de ver a seção 1. Explicação alternativa ao estado do jogo: o motor atualiza a
// força com o placar da ida e, se reagir demais a um jogo de copa, superestima o líder na volta.
// Refaz a previsão com a ida fora da atualização (o resto do ano igual) e repete a seção 1. Se o
// desvio sumir, o problema é a atualização, não a volta.
const idasK = new Set(confrontos.map(c => chaveJ(c.ida.jogo)));
const semIda = new Map(), naoAtualiza = g => idasK.has(chaveJ(g));
for (const a of TODOS) for (const r of preverMotor(a, { semAtualizar: naoAtualiza })) if (daCopa(r)) semIda.set(chaveJ(r.jogo), r);
const voltasSemIda = confrontos.map(({ ida, volta }, i) => { const v = voltas[i], q = semIda.get(chaveJ(volta.jogo)); if (!q) throw new Error('volta: sem a previsão sem ida');
  const lL = v.liderEmCasa ? q.lC : q.lF, lT = v.liderEmCasa ? q.lF : q.lC; return { ...v, lL, lT, ...lpt(lL, lT, v.s) }; });
p('\n4. A seção 1 com a força sem a ida (quanto a ida mexeu na previsão da volta):');
const dif = FAIXAS.map(f => { const k = voltas.map((v, i) => [v, voltasSemIda[i]]).filter(([v]) => faixa(v.s) === f); return `líder por ${f}: λ líder − λ perseguidor ${(k.reduce((a, [v]) => a + v.lL - v.lT, 0) / k.length).toFixed(2)} com a ida, ${(k.reduce((a, [, w]) => a + w.lL - w.lT, 0) / k.length).toFixed(2)} sem`; });
p('  ' + dif.join(' · '));
saida.semIda = {};
for (const f of ['0', ...FAIXAS]) { const r = resumo(voltasSemIda.filter(v => faixa(v.s) === f)); saida.semIda[f] = r; linha(f === '0' ? 'agregado empatado' : `líder por ${f}`, r); }

// ---------------------------------------------------------------- o confronto inteiro, antes da ida
// O que a projeção de uma copa usa: a chance de cada clube passar, prevista antes da ida (as duas
// partidas com a força da véspera da ida; a volta sem a ida na força). Faixas pela chance do
// favorito. Real: passou, com pênalti como meio.
const inteiro = confrontos.map(({ ida, volta }, i) => { const q = semIda.get(chaveJ(volta.jogo)), lA = ida.lF + q.lC, lB = ida.lC + q.lF, d = difDe(lA, lB); let pA = 0;
  for (const [k, x] of Object.entries(d)) pA += Number(k) > 0 ? x : Number(k) === 0 ? x / 2 : 0;
  const gA = ida.jogo.gf + volta.jogo.gc, gB = ida.jogo.gc + volta.jogo.gf, rA = gA > gB ? 1 : gA === gB ? 0.5 : 0;
  const fav = pA >= 0.5, pF = fav ? pA : 1 - pA, rF = fav ? rA : 1 - rA, pE = d[0] || 0;
  const misto = COMPS_CONT.has(volta.jogo.comp) && fora2(volta.jogo.casaPais) !== fora2(volta.jogo.foraPais);
  return { misto, papel: volta.jogo.papel, ano: volta.jogo.ano, comp: volta.jogo.comp, bloco: COMPS_CONT.has(volta.jogo.comp) ? 'continental' : 'Brasil', pF, rF, pE, empatou: gA === gB ? 1 : 0, vF: pF * (1 - pF) }; });
p('\n5. O confronto inteiro, previsto antes da ida: chance do favorito passar, previsto→real (pênalti como meio)');
const fx = [[0.5, 0.6], [0.6, 0.7], [0.7, 0.8], [0.8, 0.9], [0.9, 1.01]]; saida.inteiro = {};
const linhaI = (rot, k) => { if (!k.length) return; const n = k.length, E = k.reduce((a, r) => a + r.pF, 0), O = k.reduce((a, r) => a + r.rF, 0), V = k.reduce((a, r) => a + r.pF - r.pF ** 2 - 0.25 * r.pE, 0), Ee = k.reduce((a, r) => a + r.pE, 0), Oe = k.reduce((a, r) => a + r.empatou, 0);
  const o = (saida.inteiro[rot] = { n, prev: E / n, real: O / n, z: z(O, E, Math.max(V, 1e-9)), penaltisPrev: Ee / n, penaltisReal: Oe / n, zPen: z(Oe, Ee, k.reduce((a, r) => a + r.pE * (1 - r.pE), 0)) });
  p(`  ${rot.padEnd(30)} n=${String(n).padStart(4)} · favorito passa ${pc(o.prev)}→${pc(o.real)}% (z ${sn(o.z)}) · pênaltis ${pc(o.penaltisPrev)}→${pc(o.penaltisReal)}% (z ${sn(o.zPen)})`); };
for (const [a, b] of fx) linhaI(`favorito de ${Math.round(100 * a)} a ${Math.min(100, Math.round(100 * b))}%`, inteiro.filter(r => r.pF >= a && r.pF < b));
linhaI('todos', inteiro); linhaI('Brasil', inteiro.filter(r => r.bloco === 'Brasil')); linhaI('continental', inteiro.filter(r => r.bloco === 'continental'));
linhaI('2022–2025', inteiro.filter(r => r.ano <= 2025)); linhaI('2026', inteiro.filter(r => r.ano === 2026));

// ---------------------------------------------------------------- controle: o reencontro nas ligas
// Escrito depois de ver a seção 4. Se a atualização pelo placar reagisse demais a um jogo, o
// mesmo apareceria nas ligas: quem venceu o primeiro encontro por s gols seria superestimado no
// segundo. Na liga não há placar objetivo; se ali o motor acerta, o desvio da volta é do mata-mata.
p('\n6. Controle nas ligas (Séries A a D, fase de pontos corridos): o segundo encontro, pelo lado de quem venceu o primeiro');
const liga = TODOS.flatMap(a => preverMotor(a)).filter(r => ['A', 'B', 'C', 'D'].includes(r.jogo.comp) && r.jogo.liga);
const encontros = {}; for (const r of liga) (encontros[`${r.jogo.ano}|${r.jogo.comp}|${[r.jogo.casa, r.jogo.fora].sort().join('~')}`] ||= []).push(r);
const reenc = [];
for (const v of Object.values(encontros)) { if (v.length !== 2 || v[0].jogo.casa !== v[1].jogo.fora) continue; const [a, b] = [...v].sort((x, y) => x.jogo.data.localeCompare(y.jogo.data)), m = a.jogo.gc - a.jogo.gf; if (!m) continue;
  const venc = m > 0 ? a.jogo.casa : a.jogo.fora, emCasa = b.jogo.casa === venc, lL = emCasa ? b.lC : b.lF, lT = emCasa ? b.lF : b.lC, gL = emCasa ? b.jogo.gc : b.jogo.gf, gT = emCasa ? b.jogo.gf : b.jogo.gc;
  const pL = emCasa ? b.pH : b.pA, pP = b.pD, pT = emCasa ? b.pA : b.pH;
  reenc.push({ s: Math.abs(m), lL, lT, gL, gT, pL, pP, pT, real: gL > gT ? 'L' : gL === gT ? 'P' : 'T' }); }
saida.ligas = {};
for (const f of FAIXAS) { const r = resumo(reenc.filter(v => faixa(v.s) === f)); saida.ligas[f] = r;
  p(`  venceu o 1º por ${f.padEnd(3)} n=${String(r.n).padStart(5)} · vence o 2º ${pc(r.L.prev)}→${pc(r.L.real)}% (z ${sn(r.L.z)}) · empata ${pc(r.P.prev)}→${pc(r.P.real)} (${sn(r.P.z)}) · perde ${pc(r.T.prev)}→${pc(r.T.real)} (${sn(r.T.z)}) · gols ${r.golsLider.prev.toFixed(2)}→${r.golsLider.real.toFixed(2)} (${sn(r.golsLider.z)}) contra ${r.golsPerseguidor.prev.toFixed(2)}→${r.golsPerseguidor.real.toFixed(2)} (${sn(r.golsPerseguidor.z)})`); }

// ---------------------------------------------------------------- por competição
// Pergunta do dono (14/12, 13h31): "esse efeito é igual em todas as competições?". Escrito depois
// de ver as seções 1 a 6. Para cada medida, o desvio de cada competição (real − previsto, por
// confronto) e o teste de heterogeneidade Q = Σ w(δ − δ̄)², w = 1/erro², contra o qui-quadrado
// com (competições − 1) graus. Séries B e C (7 confrontos) entram juntas e ficam fora do teste.
// Gols da ida: a razão real/previsto da ida dividida pela dos outros jogos da mesma competição,
// porque o nível de gols do motor erra diferente em cada torneio.
p('\n7. Por competição: o desvio de cada uma e se elas diferem entre si');
const GRUPOS = [['Série D', c => c === 'D'], ['Copa do Brasil', c => c === 'CB'], ['Libertadores', c => c === 'lib'], ['Sul-Americana', c => c === 'sula'], ['Séries B e C', c => c === 'B' || c === 'C']];
const QUI2_5 = { 1: 3.84, 2: 5.99, 3: 7.81 };
const medidas = {
  'ida: gols, real/previsto ÷ outros jogos': f => { const k = confrontos.filter(c => f(c.ida.jogo.comp)).map(c => c.ida), o = prevs.filter(r => f(r.jogo.comp) && !idas.has(r) && !voltasJ.has(r) && !r.jogo.neutro);
    const S = (v, g) => v.reduce((a, r) => a + g(r), 0), ri = S(k, r => r.jogo.gc + r.jogo.gf) / S(k, r => r.lC + r.lF), ro = S(o, r => r.jogo.gc + r.jogo.gf) / S(o, r => r.lC + r.lF);
    return { n: k.length, d: ri / ro - 1, ep: Math.sqrt(1 / S(k, r => r.lC + r.lF)) * ri / ro, txt: `${(ri).toFixed(2)} ÷ ${ro.toFixed(2)}` }; },
  'ida: empates, pontos': f => { const k = confrontos.filter(c => f(c.ida.jogo.comp)).map(c => c.ida), n = k.length, O = k.filter(r => r.jogo.gc === r.jogo.gf).length, E = k.reduce((a, r) => a + r.pD, 0), V = k.reduce((a, r) => a + r.pD * (1 - r.pD), 0);
    return { n, d: (O - E) / n, ep: Math.sqrt(V) / n, txt: `${pc(E / n)}→${pc(O / n)}%` }; },
  'volta, líder por 1+: passa, pontos': f => { const k = voltas.filter(v => v.s >= 1 && f(v.comp)), n = k.length, S = g => k.reduce((a, v) => a + g(v), 0), O = S(v => (v.real === 'L' ? 1 : v.real === 'P' ? 0.5 : 0)), E = S(v => v.pL + 0.5 * v.pP), V = S(v => v.pL + 0.25 * v.pP - (v.pL + 0.5 * v.pP) ** 2);
    return { n, d: (O - E) / n, ep: Math.sqrt(V) / n, txt: `${pc(E / n)}→${pc(O / n)}%` }; },
  'volta, líder por 1+: gols de quem persegue, razão': f => { const k = voltas.filter(v => v.s >= 1 && f(v.comp)), E = k.reduce((a, v) => a + v.lT, 0), O = k.reduce((a, v) => a + v.gT, 0); return { n: k.length, d: O / E - 1, ep: Math.sqrt(E) / E, txt: `${(E / k.length).toFixed(2)}→${(O / k.length).toFixed(2)}` }; },
  'confronto inteiro: pênaltis, pontos': f => { const k = inteiro.filter(r => f(r.comp)), n = k.length, E = k.reduce((a, r) => a + r.pE, 0), O = k.reduce((a, r) => a + r.empatou, 0), V = k.reduce((a, r) => a + r.pE * (1 - r.pE), 0); return { n, d: (O - E) / n, ep: Math.sqrt(V) / n, txt: `${pc(E / n)}→${pc(O / n)}%` }; },
  'confronto inteiro: favorito passa, pontos': f => { const k = inteiro.filter(r => f(r.comp)), n = k.length, E = k.reduce((a, r) => a + r.pF, 0), O = k.reduce((a, r) => a + r.rF, 0), V = k.reduce((a, r) => a + r.pF - r.pF ** 2 - 0.25 * r.pE, 0); return { n, d: (O - E) / n, ep: Math.sqrt(V) / n, txt: `${pc(E / n)}→${pc(O / n)}%` }; },
};
saida.porCompeticao = {};
for (const [nome, m] of Object.entries(medidas)) {
  const ehRazao = nome.includes('razão') || nome.includes('÷'), fmt = x => (ehRazao ? `${sn(100 * x, 0)}%` : `${sn(100 * x, 1)}`);
  const rs = GRUPOS.map(([g, f]) => ({ g, ...m(f) })), teste = rs.filter(r => r.g !== 'Séries B e C' && r.n > 0);
  const w = teste.map(r => 1 / r.ep ** 2), media = teste.reduce((a, r, i) => a + w[i] * r.d, 0) / w.reduce((a, b) => a + b, 0), Q = teste.reduce((a, r, i) => a + w[i] * (r.d - media) ** 2, 0), gl = teste.length - 1;
  saida.porCompeticao[nome] = { grupos: Object.fromEntries(rs.map(r => [r.g, { n: r.n, desvio: +r.d.toFixed(4), ep: +r.ep.toFixed(4), z: +(r.d / r.ep).toFixed(2), leitura: r.txt }])), media: +media.toFixed(4), Q: +Q.toFixed(2), gl, difere: Q > QUI2_5[gl] };
  p(`  ${nome}: ` + rs.map(r => `${r.g} ${r.txt} (${fmt(r.d)}, z ${sn(r.d / r.ep)})`).join(' · ') + ` | média ${fmt(media)} · Q ${Q.toFixed(1)} (limite ${QUI2_5[gl]}) → ${Q > QUI2_5[gl] ? 'DIFEREM' : 'não se distinguem'}`);
}

{ // a Libertadores, que se destaca em "favorito passa": os confrontos com um clube de fora do Brasil e da Argentina (onde entra o corte de −0,10) e os outros
  const m = medidas['confronto inteiro: favorito passa, pontos'], e = medidas['confronto inteiro: pênaltis, pontos'];
  const cortes = [['com clube de fora de BRA/ARG', c => c === 'lib', r => r.misto], ['  idem, prévias', c => c === 'lib', r => r.misto && r.papel === 'preliminar'], ['  idem, oitavas a semis', c => c === 'lib', r => r.misto && r.papel === 'finais'],
    ['só BRA, ARG ou só de fora', c => c === 'lib', r => !r.misto], ['prévias, todas', c => c === 'lib', r => r.papel === 'preliminar'], ['oitavas a semis, todas', c => c === 'lib', r => r.papel === 'finais']];
  saida.libertadoresPorCorte = {};
  for (const [rot, , g] of cortes) { const k = inteiro.filter(r => r.comp === 'lib' && g(r)), n = k.length, E = k.reduce((a, r) => a + r.pF, 0), O = k.reduce((a, r) => a + r.rF, 0), V = k.reduce((a, r) => a + r.pF - r.pF ** 2 - 0.25 * r.pE, 0), Ee = k.reduce((a, r) => a + r.pE, 0), Oe = k.reduce((a, r) => a + r.empatou, 0);
    saida.libertadoresPorCorte[rot] = { n, favorito: [+(E / n).toFixed(3), +(O / n).toFixed(3), +z(O, E, V).toFixed(2)], penaltis: [+(Ee / n).toFixed(3), +(Oe / n).toFixed(3)] };
    p(`  Libertadores, ${rot}: n=${n} · favorito passa ${pc(E / n)}→${pc(O / n)}% (z ${sn(z(O, E, V))}) · pênaltis ${pc(Ee / n)}→${pc(Oe / n)}%`); }
}

// ---------------------------------------------------------------- veredito pela regra escrita antes
const desvios = [];
for (const f of FAIXAS) for (const m of ['L', 'P', 'passa']) { const zz = saida.faixas[f][m].z; if (Math.abs(zz) >= 2) desvios.push(`líder por ${f}, ${m}: z ${sn(zz)}`); }
if (z2 > 7.8) desvios.push(`soma de z² de "passa" ${z2.toFixed(2)} > 7,8`);
saida.desvios = desvios;
// a lista dos confrontos, para conferir à mão: fase ; ida ; volta ; vantagem depois da ida ; desfecho nos 90 minutos da volta
saida.confrontos = confrontos.map(({ fase, ida, volta }, i) => `${fase} ; ${ida.jogo.casaNome} ${ida.jogo.gc}–${ida.jogo.gf} ${ida.jogo.foraNome} ; ${volta.jogo.casaNome} ${volta.jogo.gc}–${volta.jogo.gf} ${volta.jogo.foraNome} ; ${voltas[i].s} ; ${voltas[i].real}`);
p(`\n→ ${desvios.length ? 'DESVIO pela regra: ' + desvios.join('; ') : 'sem desvio pela regra: o motor acerta quem passa na volta dentro do erro da amostra'}`);

fs.writeFileSync(path.join(RAIZ, 'eval/out/volta_mata_mata.txt'), L.join('\n') + '\n');
fs.writeFileSync(path.join(RAIZ, 'eval/out/volta_mata_mata.json'), JSON.stringify(saida, (k, v) => (typeof v === 'number' ? +v.toFixed(4) : v), 1) + '\n');
