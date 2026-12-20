// A visão de 2028: o que as competições de 2027 decidem para o ano seguinte.
//
// As sete competições nacionais e continentais e os estaduais simulados (Paulistão A1; desde
// 14/12/2026, Carioca, Mineiro e Gaúcho; desde 15/12/2026, Paranaense, Catarinense, Pernambucano,
// Baiano, Cearense e Goiano) são sorteados juntos, uma temporada de cada por vez, e a cada temporada as regras de vaga são aplicadas ao conjunto:
// quem joga cada série em 2028, quem vai à Libertadores, à Sul-Americana e à Copa do Brasil
// e como fica o Ranking Nacional de Clubes. Os jogos de cada competição são sorteados em
// separado, mas a FORMA é do clube (engine/forma.mjs, regra de 05/12/2026): cada clube tem um
// caminho só de forma no ano, e o que ele ganha ou perde num período do calendário vale para
// todas as competições que ele joga naquele período.
//
// PREMISSAS, todas rotuladas na tela (docs/DECISOES.md, "Visão de 2028"):
//   1. As regras de 2027 valem para 2028.
//   2. Estaduais de 2027 não simulados (todos menos os de ESTADUAL_SIMULADO) sem resultado ainda (repete2026 e participantes em
//      estaduais_2027.json): a classificação é SORTEADA a cada temporada (o atalho de
//      14/12/2026, eval/estaduais_atalho.mjs): nota de cada clube pela posição no estadual de
//      2026 e pela série nacional de 2027, mais um ruído de Gumbel; os clubes da Série A de 2027
//      ficam no alto. A fila da Série D sai dessa ordem pelo molde de 2026 (de onde veio cada
//      lugar). Copas estaduais ainda não decididas em 2027: campeão sorteado por igual entre os
//      clubes do estado fora das Séries A a C de 2027, mais um "clube de fora da lista" (vaga
//      sem dono). Copas regionais repetem 2026. Os de ESTADUAL_SIMULADO são
//      simulados jogo a jogo: a classificação geral de cada temporada faz a fila e as vagas.
//   3. Ranking Nacional: a CBF publica o total e não o ano a ano. Os pontos de 2021, que
//      saem da janela de 2027 para 2028, são estimados por uma reta entre os dois números
//      conhecidos de cada clube (o RNC 2026 e a soma de 2021 a 2025).
//   4. A forma é do clube: um sorteio só por clube, lido por todas as competições dele nas
//      datas-base do calendário da CBF. Regra empírica, sem medida própria.
//   5. Ranking da Conmebol de 2028: o que cada clube leva dos anos anteriores vem do ranking
//      publicado e dos jogos (scripts/fontes/ranking_conmebol.mjs); os pontos de 2027 saem da
//      Libertadores e da Sul-Americana sorteadas, com a tabela de pontos do manual de 2026. O
//      campeão brasileiro leva os 50 pontos de campeão local. Os campeões dos outros nove
//      países são sorteados a cada temporada pela chance de cada clube
//      (scripts/fontes/campeoes_nacionais.mjs), sem ligação com o que o clube faz nas copas
//      sorteadas. As vagas ainda sem dono não pontuam.
//   6. Libertadores de 2028 (20/12/2026), para fechar o ranking do Mundial de Clubes de 2029: os
//      clubes de fora do Brasil repetem os de 2027 (L28, abaixo); força de partida de 2027 com drift
//      próprio. Formato do Mundial: 32 (em vigor) e 48 (hipótese; FORMATOS_MUNDIAL).
import { CFG_MODELO } from './config.mjs';
import { mulberry32 } from './rng.mjs';
import { preparar, temporada } from './competicoes.mjs';
import { estadoDe, cfgDe, AJUSTES_PADRAO } from './projecao.mjs';
import { ligarSorteioUnico, diaDe, voltaDoClube } from './forma.mjs';
import { REGRA, CAMPEAO_LOCAL, MUNDIAL, FORMATOS_MUNDIAL } from './rankingConmebol.mjs';
import { SEM_RANKING } from './copas.mjs';

// Pontos de uma temporada sorteada da Libertadores ou da Sul-Americana no ranking da Conmebol,
// somados em `pts` (índice do ranking; `k[i]` leva do clube da copa ao ranking, -1 = vaga sem
// dono). É a mesma conta de `pontosDaCampanha`, feita direto sobre o resultado do sorteio:
// fase preliminar a quem a joga, fases cumulativas, vitória e empate dos grupos em diante.
const PREVIA = { lib: ['fase1', 'fase2'], sula: ['fase1'] };
export function pontosConmebolDaTemporada(copa, R, k, pts, marca) {
  const G = REGRA[copa], ev = R.ev, soma = (i, v) => { if (k[i] >= 0) pts[k[i]] += v; };
  marca.fill(0);
  for (const f of PREVIA[copa]) for (const i of ev[f] || []) if (!marca[i]) { marca[i] = 1; soma(i, G.previa); }
  for (const i of ev.grupos) { const v = R.vitLiga[i]; soma(i, G.grupos + G.vitoria * v + G.empate * (R.ptsLiga[i] - 3 * v)); }
  marca.fill(0); // playoff e oitavas: uma linha só da tabela
  for (const f of ['playoff', 'oitavas']) for (const i of ev[f] || []) if (!marca[i]) { marca[i] = 1; soma(i, G.oitavas); }
  for (const i of ev.quartas) soma(i, G.quartas);
  for (const i of ev.semi) soma(i, G.semi);
  for (const i of ev.final) soma(i, i === ev.titulo[0] ? G.campeao : G.vice);
  for (const c of R.cruz) {
    if (!c.jogos || c.fase === 'fase1' || c.fase === 'fase2' || c.fase === 'fase3') continue;
    for (const j of c.jogos) { if (j.gc > j.gf) soma(j.c, G.vitoria); else if (j.gc < j.gf) soma(j.f, G.vitoria); else { soma(j.c, G.empate); soma(j.f, G.empate); } }
  }
}

// Pontos de uma Libertadores sorteada no ranking da FIFA para o Mundial de Clubes de 2029
// (engine/rankingConmebol.mjs, MUNDIAL), somados em `pts`, e a melhor fase de cada clube em `fase`
// (1 = grupos ... 6 = campeão). Mesmo desenho de `pontosConmebolDaTemporada`.
export function pontosMundialDaTemporada(R, k, pts, fase) {
  const ev = R.ev, soma = (i, v) => { if (k[i] >= 0) pts[k[i]] += v; }, chega = (i, f) => { if (k[i] >= 0 && f > fase[k[i]]) fase[k[i]] = f; };
  for (const i of ev.grupos) { const v = R.vitLiga[i]; soma(i, MUNDIAL.fase + MUNDIAL.vitoria * v + MUNDIAL.empate * (R.ptsLiga[i] - 3 * v)); chega(i, 1); }
  ['oitavas', 'quartas', 'semi', 'final'].forEach((f, n) => { for (const i of ev[f]) { soma(i, MUNDIAL.fase); chega(i, 2 + n); } });
  for (const i of ev.titulo) chega(i, 6);
  for (const c of R.cruz) {
    if (!c.jogos || c.fase === 'fase1' || c.fase === 'fase2' || c.fase === 'fase3') continue;
    for (const j of c.jogos) { if (j.gc > j.gf) soma(j.c, MUNDIAL.vitoria); else if (j.gc < j.gf) soma(j.f, MUNDIAL.vitoria); else { soma(j.c, MUNDIAL.empate); soma(j.f, MUNDIAL.empate); } }
  }
}

export const N_SIMS_2028 = 20000, SEMENTE_2028 = 2028;

// O atalho dos estaduais (eval/estaduais_atalho.mjs, 14/12/2026). Nota de cada clube do estado
// fora da Série A de 2027: posicao·z + série, dividida por tau, mais Gumbel; z = lugar entre
// esses clubes na classificação de 2026 (0 = o primeiro, 1 = o último). Os coeficientes são os
// da logística que liga a vaga do estado à posição no estadual vizinho e à série nacional do
// ano; tau é o ruído que faz o sorteio reter, de um ano para o outro, a fração de clubes com
// vaga do estado que se viu de 2026 para 2027 (55%). O ranking da CBF ficou de fora: por cima
// da série não passou na régua (−0,0107, IC [−0,0219; +0,0002]).
export const ATALHO_ESTADUAIS = { posicao: -2.091, serie: { B: 4.516, C: 2.517, D: 1.327 }, tau: 2.73 };

// A classificação inteira (eval/estaduais_retro.mjs, 14/12/2026, noite): os clubes da Série A
// deixam de ficar presos no alto. Os lugares deles saem de um sorteio da tabela toda (nota
// ajustada nas classificações de 2025 e 2026 de dez estaduais: z de 0 a 1 em toda a tabela de
// 2026, série de 2027, "novo" para quem não jogou a 1ª divisão de 2026, mais kappa para o
// campeão de 2026); os outros clubes ocupam os lugares que sobram na ordem do atalho (com
// kappa/tau para o campeão de 2026, se ele não for da Série A). kappa faz o campeão repetir
// como de 2022 a 2026: 64% nos estados com clube da Série A, 39% nos outros. Contra 2026 (dez
// estados): Spearman 0,629 (atalho 0,630), chance do campeão real 28% em média (atalho: 100%
// ou 0%), vaga do estado igual ao atalho.
export const TOPO_ESTADUAIS = { z: -1.441, serie: { A: 2.778, B: 1.428, C: 0.303, D: 0.165 }, novo: 0.2, kappa: { comA: 1.51, semA: 2.21 } };
// Estado → a competição que dá a classificação do estadual na visão de 2028, quando simulada.
export const ESTADUAL_SIMULADO = { SP: 'A1', RJ: 'CARIOCA', MG: 'MINEIRO', RS: 'GAUCHO', PR: 'PARANAENSE', SC: 'CATARINENSE', PE: 'PERNAMBUCANO', BA: 'BAIANO', CE: 'CEARENSE', GO: 'GOIANO' };
export const UFS = ['AC', 'AL', 'AM', 'AP', 'BA', 'CE', 'DF', 'ES', 'GO', 'MA', 'MG', 'MS', 'MT', 'PA', 'PB', 'PE', 'PI', 'PR', 'RJ', 'RN', 'RO', 'RR', 'RS', 'SC', 'SE', 'SP', 'TO'];

// ------------------------------------------------------------------------ ranking

// Convenção de pontos do RNC: campeão da série vale a base e as posições seguintes, um
// percentual dela; da 23ª em diante todas valem o mesmo. Copa do Brasil: a fase em que caiu.
export const RNC = {
  base: { A: 800, B: 400, C: 200, D: 100 },
  pct: [100, 80, 75, 70, 69, 68, 67, 66, 65, 64, 63, 62, 61, 60, 59, 58, 57, 56, 55, 54, 53, 52, 51],
  copa: { fase1: 10, fase2: 25, fase3: 50, fase4: 100, fase5: 200, oitavas: 300, quartas: 400, semi: 450, final: 480, titulo: 600 }
};
export const pontosDaSerie = (serie, pos) => RNC.base[serie] * RNC.pct[Math.min(pos, 23) - 1] / 100;
const media = (serie, de, ate) => { let s = 0; for (let p = de; p <= ate; p++) s += pontosDaSerie(serie, p); return s / (ate - de + 1); };

// O que cada clube carrega para o RNC 2028 sem contar 2027: 4·P26 + 3·P25 + 2·P24 + P23. Os
// pontos de cada ano são os refeitos dos jogos (scripts/fontes/ranking_ano_a_ano.mjs), que
// somados com os pesos do RNC 2026 dão o total publicado pela CBF para todos os clubes.
export const carregado = ({ p23 = 0, p24 = 0, p25 = 0, p26 = 0 }) => 4 * p26 + 3 * p25 + 2 * p24 + p23;

// Mesmo clube, grafias diferentes: a chave tira o sufixo de UF, os acentos e a pontuação, e
// junta o estado (há vários Operários, Atléticos e Américas).
const semUF = n => { const m = /[-\s]([A-Z]{2})$/.exec(n); return m && UFS.includes(m[1]) ? n.slice(0, m.index) : n; };
export const chaveDe = (nome, uf) => `${semUF(nome).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '')}|${uf}`;

// ------------------------------------------------------------------------ universo

// Todo clube brasileiro que pode aparecer em 2028: os do simulador, os das filas e ordens de
// 2026 e os do ranking. Cada um é um índice; o nome de exibição é o do simulador quando há.
function universo(clubes, base) {
  const lista = [], porChave = new Map(), porNome = new Map();
  const por = (nome, uf) => {
    if (!nome || !UFS.includes(uf)) return -1;
    const k = chaveDe(nome, uf);
    let i = porChave.get(k);
    if (i === undefined) { i = lista.length; lista.push({ nome, uf, serie27: null, carry: 0 }); porChave.set(k, i); }
    if (!porNome.has(nome)) porNome.set(nome, i);
    return i;
  };
  for (const [nome, c] of Object.entries(clubes)) if (!c.pais && !c.vaga) { const i = por(nome, c.uf); if (i >= 0) lista[i].serie27 = c.serie; }
  // fila escrita à mão: nome → índice, null → −1 (vaga sem dono), "@Copa X" → −2 (o lugar da copa)
  const fila = Object.fromEntries(UFS.map(u => { const f = base.serieD.fila[u] || []; return [u, { idx: f.map(n => (n === null ? -1 : n.startsWith('@') ? -2 : por(n, u))), copa: f.map(n => (n && n.startsWith('@') ? n.slice(1) : null)) }]; }));
  const copaUF = Object.fromEntries(UFS.map(u => { const U = base.copaDoBrasil.ufs[u]; return [u, { vagas: U.estadual.vagas, ordem: U.estadual.ordem.map(n => por(n, u)), copas: U.copas.map(c => ({ nome: c.nome, vagas: c.vagas, decidida: c.decidida, de2027: !!c.de2027, ordem: c.ordem.map(n => por(n, u)) })) }]; }));
  const copasDecididas = Object.fromEntries(Object.entries(base.serieD.copasDecididas || {}).map(([k, l]) => [k, l.map(n => por(n, k.split('|')[0]))]));
  const regionais = base.copaDoBrasil.regionais.map(r => r.ordem.map((n, k) => por(n, r.ufs[k])));
  for (const r of base.ranking) { const i = por(r.nome, r.uf); if (i >= 0) lista[i].carry = carregado(r); }
  return { lista, porNome, fila, copaUF, regionais, copasDecididas };
}

// ------------------------------------------------------------------------ vagas

// Libertadores e Sul-Americana de 2028 para o Brasil. Vagas regulares: campeão da Copa do
// Brasil e 1º a 4º do Brasileiro nos grupos; 5º do Brasileiro e vice da Copa do Brasil na
// fase preliminar. Campeão brasileiro da Libertadores ou da Sul-Americana abre uma vaga a
// mais nos grupos. Quem já tem vaga passa a sua adiante: a de campeão da Copa do Brasil ao
// vice, as demais ao Brasileiro. Só entra quem está na Série A de 2028. Os seis seguintes
// do Brasileiro vão à Sul-Americana. É o que valeu de 2026 para 2027.
export function vagasContinentais({ ordemA, naSerieA, campeoes, copa }) {
  const grupos = [], pre = [], tem = new Set(), via = { titulo: [], copa: [], brasileiro: [] };
  const pode = c => c !== undefined && c >= 0 && naSerieA(c) && !tem.has(c);
  for (const c of campeoes) if (pode(c)) { grupos.push(c); tem.add(c); via.titulo.push(c); }
  const nGrupos = grupos.length + 5;
  const daCopa = copa.filter(pode);
  if (daCopa.length) { grupos.push(daCopa[0]); tem.add(daCopa[0]); via.copa.push(daCopa[0]); }
  if (daCopa.length > 1) { pre.push(daCopa[1]); tem.add(daCopa[1]); via.copa.push(daCopa[1]); }
  const sula = [];
  for (const c of ordemA) {
    if (!pode(c)) continue;
    if (grupos.length < nGrupos) { grupos.push(c); via.brasileiro.push(c); } else if (pre.length < 2) { pre.push(c); via.brasileiro.push(c); } else if (sula.length < 6) sula.push(c); else break;
    tem.add(c);
  }
  // `via`: por onde veio a vaga na Libertadores (campeão continental, Copa do Brasil ou Brasileiro)
  return { grupos, pre, sula, via };
}

// ------------------------------------------------------------------------ simulação

const PONTOS_D = [[1, 1], [2, 2], [3, 4], [5, 6], [7, 8], [9, 16], [17, 32]].map(([a, b]) => media('D', a, b));
const PONTOS_C = { campeao: pontosDaSerie('C', 1), vice: pontosDaSerie('C', 2), sobe: media('C', 3, 4), quadrangular: media('C', 5, 8) };

// entradas: as de data/2027, mais `base2028` (data/2027/base2028.json).
// `sorteioUnico: false` sorteia a forma de cada competição em separado, como até 05/12/2026
// (para comparar; o publicado é com o sorteio único).
export function projetar2028(entradas, { nS = N_SIMS_2028, seed = SEMENTE_2028, ajustes = AJUSTES_PADRAO, sorteioUnico = true } = {}) {
  const base = entradas.base2028, cfg = cfgDe(ajustes), estado = estadoDe(entradas, { ajustes });
  const U = universo(entradas.clubes, base), n = U.lista.length, C = Object.fromEntries(entradas.competicoes.map(c => [c.id, c]));
  const P = {}, M = {};
  // Estaduais simulados jogo a jogo (ESTADUAL_SIMULADO): a classificação geral da simulação, no lugar do atalho
  const simulado = UFS.map(u => (ESTADUAL_SIMULADO[u] && C[ESTADUAL_SIMULADO[u]] && !C[ESTADUAL_SIMULADO[u]].aguardando ? ESTADUAL_SIMULADO[u] : null));
  const IDS = ['A', 'B', 'C', 'D', 'CB', 'LIB', 'SULA', ...simulado.filter(Boolean)];
  for (const id of IDS) {
    P[id] = preparar(C[id], estado, cfg, entradas.resultados.filter(g => g.comp === id));
    M[id] = C[id].times.map(t => (entradas.clubes[t].pais || entradas.clubes[t].vaga ? -1 : U.porNome.get(t)));
  }
  const ufI = U.lista.map(c => UFS.indexOf(c.uf)), cota = UFS.map(u => base.serieD.cotas[u]);
  // --- atalho dos estaduais: quem é sorteado, a nota de cada clube e o pote de cada copa
  const E27 = base.estaduais2027 || { repetem2026: UFS.filter(u => u !== 'SP'), participantes: [] };
  const sorteado = UFS.map((u, k) => !simulado[k] && u !== 'SP' && (E27.repetem2026.includes(u) || E27.participantes.includes(u)));
  const AT = ATALHO_ESTADUAIS, nota = s => AT.serie[s] || 0, molde = base.serieD.molde || {};
  const TP = TOPO_ESTADUAIS;
  const EST = UFS.map(u => {
    // estado simulado: os participantes de 2027, na ordem do estadual de 2026 (quem subiu, no fim)
    const k = UFS.indexOf(u), O26 = U.copaUF[u].ordem.filter(i => i >= 0), A1 = simulado[k] ? C[simulado[k]].times.map(t => U.porNome.get(t)).filter(i => i !== undefined) : null;
    const O = A1 ? [...O26.filter(i => A1.includes(i)), ...A1.filter(i => !O26.includes(i))] : O26, novos = new Set((U.copaUF[u].novos || []).map(t => U.porNome.get(t)));
    const ehA = i => U.lista[i].serie27 === 'A', campeao26 = O.length && !novos.has(O[0]) ? O[0] : -1;
    const resto = O.filter(i => !ehA(i)), kappa = O.some(ehA) ? TP.kappa.comA : TP.kappa.semA;
    // o atalho, para quem não é da Série A (mais kappa/tau para o campeão de 2026)
    const eta = Float64Array.from(resto, (i, r) => (AT.posicao * (resto.length > 1 ? r / (resto.length - 1) : 0) + nota(U.lista[i].serie27) + (i === campeao26 ? kappa : 0)) / AT.tau);
    // a tabela toda, para decidir os lugares da Série A
    const etaT = Float64Array.from(O, (i, r) => TP.z * (novos.has(i) ? 1 : O.length > 1 ? r / (O.length - 1) : 0) + (TP.serie[U.lista[i].serie27] || 0) + (novos.has(i) ? TP.novo : 0) + (i === campeao26 ? kappa : 0));
    return { O, ehA: O.map(ehA), nA: O.filter(ehA).length, resto, eta, s: new Float64Array(resto.length), j: resto.map((_, j) => j), etaT, sT: new Float64Array(O.length), jT: O.map((_, j) => j), ordem: [], pos: new Map(O.map((i, j) => [i, j])), hist: new Int32Array(O.length * O.length) };
  });
  const nacional27 = i => ['A', 'B', 'C'].includes(U.lista[i].serie27);
  const poteCopa = UFS.map(u => (u === 'SP' ? [...new Set([...(C.A1 ? C.A1.times : []), ...(C.A2 ? C.A2.times : [])].map(t => U.porNome.get(t)).filter(i => i !== undefined))] : U.copaUF[u].ordem.filter(i => i >= 0)).filter(i => !nacional27(i)));
  // as copas de cada estado: as que dão vaga na Copa do Brasil, as do molde da Série D e as que
  // aparecem como "@" na fila escrita à mão
  const copasUF = UFS.map(u => [...new Set([...U.copaUF[u].copas.map(c => c.nome), ...(molde[u] || []).filter(m => m !== 'e'), ...U.fila[u].copa.filter(Boolean)])]);
  const decididaD = (k, nome) => U.copasDecididas[`${UFS[k]}|${nome}`];
  const decididaCB = (k, nome) => U.copaUF[UFS[k]].copas.some(c => c.nome === nome && c.de2027);
  const sorteiaCopa = UFS.map((u, k) => copasUF[k].filter(nome => !(decididaD(k, nome) && (decididaCB(k, nome) || !U.copaUF[u].copas.some(c => c.nome === nome)))));
  const rndC = mulberry32((seed ^ 0x0c0a5e57) >>> 0), rndG = mulberry32((seed ^ 0x6e57ad05) >>> 0);
  // até doze colocados da copa (a vaga desce quando o campeão já tem outra): índices do universo; −1 = um clube de fora da lista
  const tirarCopa = k => { const P = poteCopa[k], n = P.length + 1, out = [], usado = new Set(); while (out.length < Math.min(12, n)) { const r = (rndC() * n) | 0; if (usado.has(r)) continue; usado.add(r); out.push(r === P.length ? -1 : P[r]); } return out; };
  const copaDaTemporada = new Map(), usouD = new Map(), campeaoCopa = new Map(); // campeaoCopa: chave → Int32Array (n + 1; o último é o clube de fora)
  // viaCopaD / viaCopaCB: em quantas temporadas a vaga da copa (Série D, Copa do Brasil) ficou com cada clube
  const viaCopaD = new Map(), viaCopaCB = new Map();
  for (let k = 0; k < 27; k++) for (const nome of sorteiaCopa[k]) for (const M_ of [campeaoCopa, viaCopaD, viaCopaCB]) M_.set(`${k}|${nome}`, new Int32Array(n + 1));
  const campeaoD = (k, nome) => { const d = decididaD(k, nome); if (d) return d.length && d[0] >= 0 ? d[0] : -1; const L = copaDaTemporada.get(`${k}|${nome}`); return L ? L[0] : -1; };
  // a fila de um estado na temporada: o molde preenchido com a ordem (só quem está livre) e as copas
  const montarFila = (k, m, ok) => { const idx = [], copa = []; let p = 0;
    for (const x of m) { if (x === 'e') { if (p < ok.length) { idx.push(ok[p++]); copa.push(null); } } else { idx.push(campeaoD(k, x)); copa.push(x); } }
    for (; p < ok.length; p++) { idx.push(ok[p]); copa.push(null); }
    return { idx, copa }; };
  const rnd = mulberry32(seed), rndD = mulberry32((seed ^ 0x5bd1e995) >>> 0);
  // O sorteio único da forma: parte do primeiro dia do ano ou, com a temporada em curso, do
  // último jogo com placar (o que veio antes já está na força de cada clube).
  const inicio = Math.max(diaDe(`${C.A.ano}-01-01`), ...entradas.resultados.filter(g => g.gc !== null && g.gf !== null && g.data).map(g => diaDe(g.data)));
  const forma = sorteioUnico ? ligarSorteioUnico(P, { ehClube: t => !entradas.clubes[t].vaga, inicio, seed }) : null;
  // Final da Copa do Brasil de 2026 ainda sem resultado: cada temporada sorteia o campeão, que
  // leva a diferença entre título e vice com o peso de 2026 (4). Gerador próprio, para o
  // sorteio não deslocar os outros.
  const F = base.finalDaCopa2026, rndF = mulberry32((seed ^ 0x2026c0ba) >>> 0);
  const finalistas = F ? F.finalistas.map(f => U.porNome.get(f.nome)) : null;
  if (F && finalistas.some(i => i === undefined)) throw new Error('ano2028: finalista da Copa do Brasil de 2026 fora do universo de clubes');

  // contadores
  const z = () => new Int32Array(n), serie = { A: z(), B: z(), C: z() }, d28 = { caiu: z(), estadual: z(), fase3: z(), ranking: z() };
  // Série D de 2028, por temporada: quantas vagas cada caminho preencheu; quem se classificaria
  // duas vezes (pela federação e pela 3ª fase da Série D de 2027: a vaga da 3ª fase não é usada e
  // sobra para o ranking); e a linha de corte do ranking (os pontos do último que entra por ele).
  const dupla = z(), viaEst = new Uint8Array(n), MAXV = 97, histVia = { caiu: new Int32Array(MAXV), estadual: new Int32Array(MAXV), fase3: new Int32Array(MAXV), ranking: new Int32Array(MAXV), dupla: new Int32Array(MAXV), fora: new Int32Array(MAXV) };
  const cortes = new Float64Array(nS), naoChegou = z(); // naoChegou: livre para o ranking e ficou de fora
  const lib = { grupos: z(), pre: z(), titulo: z(), copa: z(), brasileiro: z() }, sula = z(), cb = { serieA: z(), campeao: z(), estadual: z(), fase2: z() };
  const porUF = { A: new Float64Array(27), B: new Float64Array(27), C: new Float64Array(27), D: new Float64Array(27) };
  // quantos clubes cada estado tem em cada série, temporada a temporada: `naUF` conta a temporada
  // em curso e `histUF` guarda em quantas temporadas saiu cada número
  const MAXUF = 48, naUF = { A: new Int16Array(27), B: new Int16Array(27), C: new Int16Array(27), D: new Int16Array(27) }, histUF = { A: new Int32Array(27 * MAXUF), B: new Int32Array(27 * MAXUF), C: new Int32Array(27 * MAXUF), D: new Int32Array(27 * MAXUF), T: new Int32Array(27 * MAXUF) };
  const somaPts = new Float64Array(n), somaPos = new Float64Array(n), NPOS = 400, histPos = new Int32Array(n * NPOS);
  // pontos do ranking de cada clube em cada temporada, em faixas de PASSO pontos
  const PASSO = 10, NFX = 2400, histPts = new Int32Array(n * NFX);
  // vaga sem dono: a que ficou sem clube nos dados. Vaga de clube de fora da lista: a do estado
  // que um clube que não está na lista (da 2ª divisão, por exemplo) leva ao ganhar uma copa
  // estadual sorteada; tem dono, só não tem nome, e conta como vaga do estado.
  let semDonoD = 0, semDonoCB = 0, semDonoC = 0, foraD = 0, foraCB = 0; const semDonoDUF = new Float64Array(27), foraDUF = new Float64Array(27);
  const ufVagaD = C.D.times.map(t => UFS.indexOf(entradas.clubes[t].uf));
  const pts = new Float64Array(n), rnc = new Float64Array(n), marca = new Uint8Array(n), ordemRnc = Array.from({ length: n }, (_, i) => i);
  // Empate exato no ranking (Água Santa e Operário-MT têm os mesmos 559 pontos de 2023 a 2026 e
  // nenhum ponto em 2027): sorteio a cada temporada, com gerador próprio. Antes valia a ordem da
  // lista, e o primeiro da lista levava a vaga em todas as temporadas. O critério da CBF para
  // empate no ranking não foi achado (05/12/2026).
  const rndE = mulberry32((seed ^ 0x7a5e11e5) >>> 0), desempate = new Float64Array(n);
  const NAC = 1, SOBE = 2, DENTRO = 4, A28 = 8, C2 = 16, PEGO = 32;
  // Ranking da Conmebol de 2028: a base de cada clube e a ligação dos clubes das duas copas e
  // da Série A (o campeão brasileiro) com a lista do ranking.
  const KC = base.conmebol ? (() => {
    const L = base.conmebol.clubes, nC = L.length, idx = new Map(L.filter(c => c.app).map((c, i) => [c.nome, i]));
    L.forEach((c, i) => { if (c.app) idx.set(c.nome, i); });
    const liga = id => Int32Array.from(C[id].times, t => idx.get(t) ?? -1);
    for (const id of ['LIB', 'SULA']) C[id].times.forEach((t, i) => { if (!entradas.clubes[t].vaga && !idx.has(t)) throw new Error(`ano2028: ${t} joga a ${C[id].nome} e não está no ranking da Conmebol (compor2027)`); });
    const NFC = 640, PC = 25; // pontos em faixas de 25, até 16.000
    return { L, nC, idx, posC: new Int32Array(nC), k: { LIB: liga('LIB'), SULA: liga('SULA'), A: liga('A') }, base: Float64Array.from(L, c => c.base), pts: new Float64Array(nC), ordem: Array.from({ length: nC }, (_, i) => i),
      soma: new Float64Array(nC), somaPos: new Float64Array(nC), histPos: new Int32Array(nC * nC), histPts: new Int32Array(nC * NFC), NFC, PC,
      marca: new Uint8Array(Math.max(P.LIB.n, P.SULA.n)),
      // ranking do Mundial de Clubes de 2029: 2025 e 2026 refeitos dos jogos (compor2027), 2027 e
      // 2028 sorteados. Todos os clubes da lista: um clube que não joga a Libertadores de 2027 pode
      // jogar a de 2028.
      mundial: (() => {
        const base = Float64Array.from(L, c => (c.mundial ? c.mundial.p25 + c.mundial.p26 : 0)), quem = L.map((c, i) => i), NF = 260, F = Object.keys(FORMATOS_MUNDIAL);
        const porF = () => Object.fromEntries(F.map(f => [f, new Int32Array(nC)]));
        return { base, quem, melhor: Int8Array.from(L, c => c.mundial?.melhor || 0), anoMelhor: Int16Array.from(L, c => c.mundial?.anoMelhor || 0),
          campeoes: L.map((c, i) => [i, c.mundial?.campeao]).filter(x => x[1]).sort((a, b) => a[1] - b[1]),
          pts: new Float64Array(nC), f27: new Int8Array(nC), f28: new Int8Array(nC), soma: new Float64Array(nC), soma28: new Float64Array(nC), somaPos: new Float64Array(nC), histPts: new Int32Array(nC * NF), histPos: new Int32Array(nC * 100), NF,
          campeao27: new Int32Array(nC), campeao28: new Int32Array(nC), joga28: new Int32Array(nC), vaga: porF(), dentro: porF(),
          brasileiros: Object.fromEntries(F.map(f => [f, new Int32Array(FORMATOS_MUNDIAL[f].vagas + 1)])), campeaoSemDono: 0, campeao28SemDono: 0, paisDoCampeao: {}, paisDoCampeao28: {} };
      })(),
      // campeões nacionais dos outros países: por país, quantos títulos há no ano e a chance
      // acumulada de cada candidato (o que sobra até 1 é um clube sem nome)
      paises: (base.conmebol.nacionais?.paises || []).map(x => { const porNome = new Map(L.map((c, i) => [`${c.nome}|${c.pais}`, i])); let s = 0;
        return { titulos: x.titulos, quem: Int32Array.from(x.cand, c => porNome.get(`${c[0]}|${x.pais}`) ?? -1), ate: Float64Array.from(x.cand, c => (s += c[1])), vezes: new Int32Array(x.cand.length) }; }) };
  })() : null;
  // Libertadores de 2028 (20/12/2026), a que fecha o ranking do Mundial de 2029. Os mesmos lugares
  // da de 2027 (fase de entrada de cada um), sem a chave já sorteada: as Fases 1 e 2 e os potes
  // saem do ranking da Conmebol de 2028 da própria temporada. A cada temporada mudam os clubes de
  // alguns lugares: os dois de campeão (Libertadores e Sul-Americana de 2027), os sete do Brasil
  // (vagasContinentais) e, se um campeão estrangeiro já tinha lugar pelo país, esse lugar passa ao
  // clube do mesmo país mais bem colocado no ranking de 2028 entre os da Sul-Americana de 2027. Os
  // outros lugares estrangeiros repetem os clubes de 2027 (premissa: não há como sortear as ligas
  // dos outros países). Força: a de partida de 2027 de cada clube, com drift próprio, fora do
  // sorteio único do ano (a forma de 2027 não passa para 2028). Geradores próprios.
  const L28 = KC ? (() => {
    const LIB = C.LIB, campLib = LIB.potes?.campeao, campSula = C.RECOPA?.times.find(t => t !== campLib);
    if (!campLib || !campSula) throw new Error('ano2028: faltam os campeões de 2026 (potes da Libertadores e Recopa) para montar a Libertadores de 2028');
    const prep = preparar({ ...LIB, id: 'LIB28', chave: undefined, tabela: undefined }, estado, cfg, []);
    prep.vagas = []; prep.chave = null;
    const paisDe = t => entradas.clubes[t].pais || 'BRA', T = LIB.times, idx = prep.idx, nT = T.length;
    const sCL = idx[campLib], sCS = idx[campSula], fase = {};
    for (const [f, l] of Object.entries(LIB.entradas)) for (const t of l) fase[idx[t]] = f;
    const livre = T.map((_, i) => i).filter(i => i !== sCL && i !== sCS);
    const brG = livre.filter(i => paisDe(T[i]) === 'BRA' && fase[i] === 'grupos'), brP = livre.filter(i => paisDe(T[i]) === 'BRA' && fase[i] !== 'grupos');
    if (brG.length !== 5 || brP.length !== 2 || livre.filter(i => paisDe(T[i]) === 'BRA').length !== 7) throw new Error('ano2028: a Libertadores de 2027 não tem os sete lugares do Brasil (5 nos grupos, 2 na Fase 2) fora os de campeão');
    const reserva = {}; for (const t of C.SULA.times) if (paisDe(t) !== 'BRA' && !entradas.clubes[t].vaga) (reserva[paisDe(t)] ||= []).push(t);
    const dg = LIB.degrauForaBrArg || 0, volta = prep.voltas, k = new Int32Array(nT), nomes = [...T];
    const poe = (s, t) => {
      const p = paisDe(t), e = p !== 'BRA' && p !== 'ARG' ? dg : 0;
      prep.at0[s] = estado.forca.atk[t] * Math.exp(e); prep.df0[s] = estado.forca.def[t] * Math.exp(-e);
      prep.alt0[s] = entradas.clubes[t].alt ?? 0; prep.pais[s] = p; k[s] = KC.idx.get(t) ?? -1;
      prep.rank[s] = k[s] >= 0 ? KC.posC[k[s]] : SEM_RANKING;
      const v = volta.indexOf(voltaDoClube(estado, t, cfg));
      if (v < 0) throw new Error(`ano2028: ${t} tem uma volta de drift que a Libertadores de 2028 não tem`);
      if (prep.classe) prep.classe[s] = v;
      nomes[s] = t;
    };
    return {
      prep, k, nomes, sCL,
      // os clubes de cada lugar nesta temporada; `posC` (a posição no ranking de 2028) já preenchida
      montar(cLib, cSula, grupos, pre) {
        if (grupos.length !== 5 || pre.length !== 2) throw new Error('ano2028: o Brasil precisa de 5 + 2 clubes na Libertadores de 2028');
        const lista = T.map(t => t);
        lista[sCL] = cLib; lista[sCS] = cSula; brG.forEach((s, j) => { lista[s] = grupos[j]; }); brP.forEach((s, j) => { lista[s] = pre[j]; });
        for (const c of [cLib, cSula]) {
          if (paisDe(c) === 'BRA') continue;
          const s = livre.find(i => paisDe(T[i]) !== 'BRA' && lista[i] === c);
          if (s === undefined) continue;
          const usados = new Set(lista), r = (reserva[paisDe(c)] || []).filter(t => !usados.has(t)).sort((a, b) => (KC.posC[KC.idx.get(a)] || SEM_RANKING) - (KC.posC[KC.idx.get(b)] || SEM_RANKING));
          if (!r.length) throw new Error(`ano2028: sem clube de ${paisDe(c)} para o lugar que ${c} deixa ao entrar como campeão`);
          lista[s] = r[0];
        }
        if (new Set(lista).size !== nT) throw new Error(`ano2028: clube repetido na Libertadores de 2028 (${lista.filter((t, i) => lista.indexOf(t) !== i).join(', ')})`);
        lista.forEach((t, s) => poe(s, t));
      }
    };
  })() : null;
  const rnd28 = mulberry32((seed ^ 0x2028b1b1) >>> 0), rndD28 = mulberry32((seed ^ 0x2028d0d0) >>> 0);
  // gerador próprio: sortear os campeões nacionais não desloca nenhum outro sorteio
  const rndN = mulberry32((seed ^ 0x0ca5e11a) >>> 0);
  const campeaoNacional = x => { const u = rndN(); for (let k = 0; k < x.ate.length; k++) if (u < x.ate[k]) return k; return -1; };

  for (let s = 0; s < nS; s++) {
    if (forma) forma.novoAno();
    // a Sul-Americana recebe a Libertadores da mesma temporada: quem desce é quem caiu nela
    const R = {}; for (const id of IDS) R[id] = temporada(P[id], rnd, rndD, false, id === 'SULA' ? R.LIB : null);
    const u = (id, lista) => lista.map(i => M[id][i]);
    marca.fill(0); pts.fill(0); viaEst.fill(0); for (const k of 'ABCD') naUF[k].fill(0);
    // estaduais sorteados (Plackett–Luce: nota mais Gumbel) e copas estaduais da temporada
    for (let k = 0; k < 27; k++) {
      if (sorteado[k]) {
        const e = EST[k], m = e.O.length;
        for (let j = 0; j < e.resto.length; j++) e.s[j] = e.eta[j] - Math.log(-Math.log(rndG() || 1e-12));
        e.j.sort((a, b) => e.s[b] - e.s[a]);
        if (!e.nA) e.ordem = e.j.map(j => e.resto[j]);
        else { // os lugares da Série A pelo sorteio da tabela toda; os outros, na ordem do atalho
          for (let j = 0; j < m; j++) e.sT[j] = e.etaT[j] - Math.log(-Math.log(rndG() || 1e-12));
          e.jT.sort((a, b) => e.sT[b] - e.sT[a]);
          const o = new Array(m); let q = 0;
          for (let pos = 0; pos < m; pos++) if (e.ehA[e.jT[pos]]) o[pos] = e.O[e.jT[pos]];
          for (let pos = 0; pos < m; pos++) if (o[pos] === undefined) o[pos] = e.resto[e.j[q++]];
          e.ordem = o;
        }
      } else if (!simulado[k]) EST[k].ordem = EST[k].O;
      for (const nome of sorteiaCopa[k]) { const L = tirarCopa(k), c = campeaoCopa.get(`${k}|${nome}`); copaDaTemporada.set(`${k}|${nome}`, L); c[L[0] === -1 ? n : L[0]]++; }
    }
    usouD.clear();

    // --- séries de 2028 e pontos de 2027 no ranking
    const oA = u('A', R.A.ord), oB = u('B', R.B.ord), oC = u('C', R.C.ord);
    const caiA = oA.slice(16), sobeB = u('B', R.B.ev.acesso), caiB = oB.slice(16), sobeC = u('C', R.C.ev.acesso), caiC = oC.slice(22), sobeD = u('D', R.D.ev.acesso).filter(i => i >= 0);
    const foraDaA = new Set(caiA), foraDaB = new Set([...sobeB, ...caiB]), foraDaC = new Set([...sobeC, ...caiC]);
    const a28 = [...oA.filter(i => !foraDaA.has(i)), ...sobeB], b28 = [...caiA, ...oB.filter(i => !foraDaB.has(i)), ...sobeC], c28 = [...caiB, ...oC.filter(i => !foraDaC.has(i)), ...sobeD];
    for (const i of a28) { serie.A[i]++; naUF.A[ufI[i]]++; marca[i] |= NAC | A28; }
    for (const i of b28) { serie.B[i]++; naUF.B[ufI[i]]++; marca[i] |= NAC; }
    for (const i of c28) { serie.C[i]++; naUF.C[ufI[i]]++; marca[i] |= NAC; }
    for (const i of sobeD) marca[i] |= SOBE;
    // vaga em aberto da Série D que sobe: conta para o estado, sem clube
    for (const j of R.D.ev.acesso) if (M.D[j] < 0) { naUF.C[ufVagaD[j]]++; semDonoC++; }
    oA.forEach((i, p) => { pts[i] += pontosDaSerie('A', p + 1); });
    oB.forEach((i, p) => { pts[i] += pontosDaSerie('B', p + 1); });
    { const camp = M.C[R.C.ev.titulo[0]], fin = new Set(u('C', R.C.ev.final)), sobe = new Set(sobeC);
      oC.forEach((i, p) => { pts[i] += p >= 8 ? pontosDaSerie('C', p + 1) : i === camp ? PONTOS_C.campeao : fin.has(i) ? PONTOS_C.vice : sobe.has(i) ? PONTOS_C.sobe : PONTOS_C.quadrangular; }); }
    { // Série D: faixas da classificação geral, do campeão aos eliminados na 3ª fase; o resto vale a 23ª posição
      const faixa = new Int8Array(P.D.n).fill(7), ev = R.D.ev;
      for (const [k, lista] of [[6, ev.fase3], [5, ev.oitavas], [4, ev.quartas], [3, ev.acesso], [2, ev.semi], [1, ev.final], [0, ev.titulo]]) for (const i of lista) faixa[i] = k;
      for (let i = 0; i < P.D.n; i++) if (M.D[i] >= 0) pts[M.D[i]] += faixa[i] === 7 ? pontosDaSerie('D', 23) : PONTOS_D[faixa[i]];
    }
    { const ev = R.CB.ev, ate = new Int8Array(P.CB.n).fill(-1), fases = ['fase1', 'fase2', 'fase3', 'fase4', 'fase5', 'oitavas', 'quartas', 'semi', 'final', 'titulo'];
      fases.forEach((f, k) => { for (const i of ev[f]) ate[i] = k; });
      for (let i = 0; i < P.CB.n; i++) if (M.CB[i] >= 0 && ate[i] >= 0) pts[M.CB[i]] += RNC.copa[fases[ate[i]]];
    }
    for (let i = 0; i < n; i++) rnc[i] = U.lista[i].carry + 5 * pts[i];
    if (F) rnc[finalistas[rndF() < F.finalistas[0].pTitulo ? 0 : 1]] += 4 * F.pontosAMaisDoCampeao;
    for (let i = 0; i < n; i++) desempate[i] = rndE();
    ordemRnc.sort((a, b) => rnc[b] - rnc[a] || desempate[a] - desempate[b]);
    for (let p = 0; p < n; p++) { const i = ordemRnc[p]; somaPts[i] += rnc[i]; somaPos[i] += p + 1; histPos[i * NPOS + Math.min(p, NPOS - 1)]++; histPts[i * NFX + Math.min(NFX - 1, Math.floor(rnc[i] / PASSO))]++; }

    // --- Série D de 2028: rebaixados da C, vagas das federações, 3ª fase da Série D, ranking
    const ordemSim = simulado.map(id => (id ? u(id, R[id].geral) : null));
    // a classificação de cada estadual nesta temporada (os simulados: a classificação geral da simulação)
    for (let k = 0; k < 27; k++) { const e = EST[k], o = simulado[k] ? ordemSim[k] : e.ordem, m = e.O.length; o.forEach((i, pos) => { const j = e.pos.get(i); if (j !== undefined && pos < m) e.hist[j * m + pos]++; }); }
    let total = 0;
    const nVia = { caiu: 0, estadual: 0, fase3: 0, ranking: 0, dupla: 0, fora: 0 };
    const entra = (i, via) => { marca[i] |= DENTRO; d28[via][i]++; naUF.D[ufI[i]]++; total++; nVia[via]++; if (via === 'estadual') viaEst[i] = 1; };
    const livre = i => i >= 0 && !(marca[i] & (NAC | SOBE | DENTRO));
    for (const i of caiC) { marca[i] &= ~NAC; entra(i, 'caiu'); }
    for (let k = 0; k < 27; k++) {
      // Estado simulado: a classificação geral; estado sorteado: a ordem da temporada; os dois pelo
      // molde de 2026 (em SP: três pelo Paulistão, a Copa Paulista, o resto). Estado com resultado de
      // 2027: a fila escrita à mão, com o lugar "@" de copa preenchido.
      let F;
      if (simulado[k] || sorteado[k]) F = montarFila(k, molde[UFS[k]] || [], (simulado[k] ? ordemSim[k] : EST[k].ordem).filter(livre));
      else { const f = U.fila[UFS[k]]; F = { idx: f.idx.map((i, j) => (i === -2 ? campeaoD(k, f.copa[j]) : i)), copa: f.copa }; }
      let dados = 0;
      for (let j = 0; j < F.idx.length && dados < cota[k]; j++) {
        const i = F.idx[j], cp = F.copa[j];
        if (i === -1) { if (cp) { foraD++; foraDUF[k]++; nVia.estadual++; nVia.fora++; usouD.set(`${k}|${cp}`, -1); const v = viaCopaD.get(`${k}|${cp}`); if (v) v[n]++; } else { semDonoD++; semDonoDUF[k]++; } naUF.D[k]++; total++; dados++; continue; } // lugar de copa com clube de fora da lista, ou sem dono nos dados
        if (!livre(i)) continue;
        entra(i, 'estadual'); dados++; if (cp) { usouD.set(`${k}|${cp}`, i); const v = viaCopaD.get(`${k}|${cp}`); if (v) v[i]++; }
      }
      if (dados < cota[k]) { const f = cota[k] - dados; semDonoD += f; semDonoDUF[k] += f; naUF.D[k] += f; total += f; }
    }
    { const subiu = new Set(R.D.ev.acesso); for (const j of R.D.ev.fase3) { if (subiu.has(j)) continue; const i = M.D[j]; if (i >= 0 && livre(i)) entra(i, 'fase3'); else if (i >= 0 && viaEst[i]) { dupla[i]++; nVia.dupla++; } } }
    let p = 0, ultimo = -1;
    for (; p < n && total < 96; p++) { const i = ordemRnc[p]; if (livre(i)) { entra(i, 'ranking'); ultimo = i; } }
    cortes[s] = ultimo >= 0 ? rnc[ultimo] : 0;
    for (; p < n; p++) { const i = ordemRnc[p]; if (livre(i) && U.lista[i].uf) naoChegou[i]++; }
    for (const k of Object.keys(histVia)) histVia[k][Math.min(MAXV - 1, nVia[k])]++;

    // --- Libertadores e Sul-Americana de 2028
    const V = vagasContinentais({ ordemA: oA, naSerieA: i => !!(marca[i] & A28), campeoes: [M.LIB[R.LIB.ev.titulo[0]], M.SULA[R.SULA.ev.titulo[0]]],
      copa: [M.CB[R.CB.ev.titulo[0]], M.CB[R.CB.ev.final.find(i => i !== R.CB.ev.titulo[0])]] });
    for (const i of V.grupos) lib.grupos[i]++; for (const i of V.pre) lib.pre[i]++; for (const i of V.sula) sula[i]++;
    for (const k of ['titulo', 'copa', 'brasileiro']) for (const i of V.via[k]) lib[k][i]++;

    // --- Ranking da Conmebol de 2028: a base mais os pontos de 2027, a 100%
    if (KC) {
      const { pts, nC, ordem } = KC;
      pts.set(KC.base);
      pontosConmebolDaTemporada('lib', R.LIB, KC.k.LIB, pts, KC.marca);
      pontosConmebolDaTemporada('sula', R.SULA, KC.k.SULA, pts, KC.marca);
      const campeaoBR = KC.k.A[R.A.ord[0]]; if (campeaoBR >= 0) pts[campeaoBR] += CAMPEAO_LOCAL;
      for (const x of KC.paises) { // um ou dois títulos no ano; dois campeões dividem os 50 pontos
        const a = campeaoNacional(x), b = x.titulos === 2 ? campeaoNacional(x) : a, parte = a === b ? CAMPEAO_LOCAL : CAMPEAO_LOCAL / 2;
        if (a >= 0) { x.vezes[a]++; if (x.quem[a] >= 0) pts[x.quem[a]] += parte; }
        if (b !== a && b >= 0) { x.vezes[b]++; if (x.quem[b] >= 0) pts[x.quem[b]] += parte; }
      }
      ordem.sort((a, b) => pts[b] - pts[a] || a - b);
      for (let p = 0; p < nC; p++) { const i = ordem[p]; KC.soma[i] += pts[i]; KC.somaPos[i] += p + 1; KC.histPos[i * nC + p]++; KC.histPts[i * KC.NFC + Math.min(KC.NFC - 1, Math.floor(pts[i] / KC.PC))]++; }

      // --- Libertadores de 2028, com os potes pelo ranking da Conmebol de 2028 desta temporada
      for (let p = 0; p < nC; p++) KC.posC[ordem[p]] = p + 1;
      const tL = R.LIB.ev.titulo[0], nomeU = i => U.lista[i].nome, titulo = new Set(V.via.titulo);
      L28.montar(C.LIB.times[tL], C.SULA.times[R.SULA.ev.titulo[0]], V.grupos.filter(i => !titulo.has(i)).map(nomeU), V.pre.map(nomeU));
      const R28 = temporada(L28.prep, rnd28, rndD28, false);

      // --- Ranking do Mundial de Clubes de 2029, fechado ao fim de 2028
      const W = KC.mundial, q = W.quem, L = KC.L, P28 = L28.prep;
      W.pts.set(W.base); W.f27.fill(0); W.f28.fill(0);
      pontosMundialDaTemporada(R.LIB, KC.k.LIB, W.pts, W.f27);
      const antes28 = Float64Array.from(W.pts);
      pontosMundialDaTemporada(R28, L28.k, W.pts, W.f28);
      for (let s2 = 0; s2 < L28.k.length; s2++) { const i = L28.k[s2]; if (i >= 0) { W.joga28[i]++; W.soma28[i] += W.pts[i] - antes28[i]; } }
      const c27 = KC.k.LIB[tL], paisC27 = entradas.clubes[C.LIB.times[tL]].pais || 'BRA';
      const t28 = R28.ev.titulo[0], c28 = L28.k[t28], paisC28 = P28.pais[t28];
      if (c27 >= 0) W.campeao27[c27]++; else W.campeaoSemDono++;
      if (c28 >= 0) W.campeao28[c28]++; else W.campeao28SemDono++;
      W.paisDoCampeao[paisC27] = (W.paisDoCampeao[paisC27] || 0) + 1;
      W.paisDoCampeao28[paisC28] = (W.paisDoCampeao28[paisC28] || 0) + 1;
      // desempate: a melhor fase no período e, nela, a mais recente; depois a ordem da lista
      const melhor = i => Math.max(W.melhor[i], W.f27[i], W.f28[i]);
      const recente = i => { const m = melhor(i); return m === 0 ? 0 : W.f28[i] === m ? 2028 : W.f27[i] === m ? 2027 : W.anoMelhor[i]; };
      const ordemM = [...q].sort((a, b) => W.pts[b] - W.pts[a] || melhor(b) - melhor(a) || recente(b) - recente(a) || a - b);
      ordemM.forEach((i, p) => { W.soma[i] += W.pts[i]; W.somaPos[i] += p + 1; W.histPos[i * 100 + Math.min(99, p)]++; W.histPts[i * W.NF + Math.min(W.NF - 1, Math.round(W.pts[i]))]++; });
      // os campeões de 2025 a 2028 (um clube que ganha duas vezes conta uma) e as vagas do ranking,
      // em cada formato. Campeão fora da lista do ranking (-1) é um clube a mais.
      const campeoes = [...W.campeoes.map(([i]) => [i, L[i].pais]), [c27, paisC27], [c28, paisC28]];
      const distintos = new Map(); let semLista = 0;
      for (const [i, p] of campeoes) if (i >= 0) distintos.set(i, p); else semLista++;
      for (const [f, F] of Object.entries(FORMATOS_MUNDIAL)) {
        const porPais = {}; let br = 0;
        for (const [i, p] of distintos) { porPais[p] = (porPais[p] || 0) + 1; W.dentro[f][i]++; if (p === 'BRA') br++; }
        for (const [i, p] of campeoes) if (i < 0) { porPais[p] = (porPais[p] || 0) + 1; if (p === 'BRA') br++; }
        let livres = F.vagas - distintos.size - semLista;
        for (const i of ordemM) {
          if (livres <= 0) break;
          if (distintos.has(i) || (porPais[L[i].pais] || 0) >= F.porPais) continue;
          W.vaga[f][i]++; W.dentro[f][i]++; livres--; porPais[L[i].pais] = (porPais[L[i].pais] || 0) + 1; if (L[i].pais === 'BRA') br++;
        }
        W.brasileiros[f][Math.min(F.vagas, br)]++;
      }
    }

    // --- Copa do Brasil de 2028: Série A, seis campeões, 102 vagas dos estados
    for (const i of a28) cb.serieA[i]++;
    const campeao = ordem => { const i = ordem.find(x => x >= 0 && !(marca[x] & (A28 | C2))); if (i !== undefined) { marca[i] |= C2; cb.campeao[i]++; } };
    for (const r of U.regionais) campeao(r);
    campeao([M.D[R.D.ev.titulo[0]], M.D[R.D.ev.final.find(i => i !== R.D.ev.titulo[0])]]);
    campeao([M.C[R.C.ev.titulo[0]], M.C[R.C.ev.final.find(i => i !== R.C.ev.titulo[0])]]);
    const pegos = [], campeoes = [];
    for (let k = 0; k < 27; k++) {
      const E = U.copaUF[UFS[k]], ordem = simulado[k] ? ordemSim[k] : sorteado[k] ? EST[k].ordem : E.ordem;
      let q = 0;
      for (const i of ordem) { if (q >= E.vagas) break; if (i < 0 || marca[i] & (A28 | C2 | PEGO)) continue; marca[i] |= PEGO; pegos.push(i); q++; if (i === ordem[0]) campeoes.push(i); }
      semDonoCB += E.vagas - q; // ordem do estadual mais curta que as vagas
      for (const c of E.copas) for (let v = 0; v < c.vagas; v++) {
        let i;
        if (c.de2027) i = c.ordem.find(x => x >= 0 && !(marca[x] & (A28 | C2 | PEGO)));
        else { // copa sorteada: quem levou o lugar da copa na Série D fica com ele, e a vaga desce
          const L = copaDaTemporada.get(`${k}|${c.nome}`) || [], foiD = usouD.get(`${k}|${c.nome}`);
          for (const x of L) { if (foiD !== undefined && x === foiD) continue; if (x === -1) { i = -1; break; } if (marca[x] & (A28 | C2 | PEGO)) continue; i = x; break; }
        }
        if (i === -1) foraCB++; else if (i === undefined) semDonoCB++; else { marca[i] |= PEGO; pegos.push(i); }
        if (!c.de2027 && i !== undefined) { const v = viaCopaCB.get(`${k}|${c.nome}`); if (v) v[i === -1 ? n : i]++; }
      }
    }
    // Fase de entrada de quem vem dos estados, pelo regulamento de 2027 (arts. 13 a 15),
    // congelado: os dois mais bem colocados da Série B de 2027 que não subiram vão à 3ª fase; os
    // campeões estaduais e, até 60, os mais bem colocados no ranking, à 2ª; os outros 40, à 1ª.
    // `fase2` conta quem pula a 1ª fase (2ª ou 3ª).
    const doEstado = new Set(pegos), subiuB = new Set(sobeB), terceira = oB.filter(i => doEstado.has(i) && !subiuB.has(i)).slice(0, 2);
    const pula = new Set([...terceira, ...campeoes]);
    pegos.sort((a, b) => rnc[b] - rnc[a] || a - b);
    for (const i of pegos) { if (pula.size >= 62) break; pula.add(i); }
    for (const i of pegos) { cb.estadual[i]++; if (pula.has(i)) cb.fase2[i]++; }
    for (const k of 'ABCD') for (let x = 0; x < 27; x++) { const q = naUF[k][x]; porUF[k][x] += q; histUF[k][x * MAXUF + Math.min(q, MAXUF - 1)]++; }
    // o total das quatro séries, temporada a temporada (a distribuição do total não é a soma das quatro)
    for (let x = 0; x < 27; x++) histUF.T[x * MAXUF + Math.min(naUF.A[x] + naUF.B[x] + naUF.C[x] + naUF.D[x], MAXUF - 1)]++;
  }

  // --- resultado, em percentuais
  const pc = v => +(v / nS * 100).toFixed(2), nome = i => U.lista[i].nome, nome_ = nome, uf = i => U.lista[i].uf, todos = Array.from({ length: n }, (_, i) => i);
  // histograma de contagens por temporada → média, p10, p90
  const resumoHist = h => { let acc = 0, soma = 0, p10 = null, p90 = null; for (let k = 0; k < h.length; k++) { soma += k * h[k]; acc += h[k]; if (p10 === null && acc >= nS * 0.1) p10 = k; if (p90 === null && acc >= nS * 0.9) p90 = k; } return { media: +(soma / nS).toFixed(1), p10, p90 }; };
  // pontos do ranking do clube no quantil q, arredondados
  const pctlPts = (i, q) => { let acc = 0; const alvo = nS * q; for (let f = 0; f < NFX; f++) { acc += histPts[i * NFX + f]; if (acc >= alvo) return f * PASSO + PASSO / 2; } return NFX * PASSO; };
  const pctl = (i, q) => { let acc = 0; const alvo = nS * q; for (let p = 0; p < NPOS; p++) { acc += histPos[i * NPOS + p]; if (acc >= alvo) return p + 1; } return NPOS; };
  // pontos do clube no quantil q (o meio da faixa de PASSO pontos)
  const qPts = (i, q) => { let acc = 0; const alvo = nS * q; for (let f = 0; f < NFX; f++) { acc += histPts[i * NFX + f]; if (acc >= alvo) return f * PASSO + PASSO / 2; } return NFX * PASSO; };
  // em quantas temporadas (%) o estado teve cada número de clubes na série: { de, p: [% com `de` clubes, % com de + 1...] }, sem as pontas abaixo de 0,05%
  const distUF = (k, x) => { const h = histUF[k].subarray(x * MAXUF, (x + 1) * MAXUF), corte = nS * 0.0005; let a = 0, b = MAXUF - 1; while (a < b && h[a] < corte) a++; while (b > a && h[b] < corte) b--; return { de: a, p: Array.from(h.subarray(a, b + 1), pc) }; };
  const dTotal = i => d28.caiu[i] + d28.estadual[i] + d28.fase3[i] + d28.ranking[i], cbTotal = i => cb.serieA[i] + cb.campeao[i] + cb.estadual[i];
  const em27 = Object.fromEntries(['A', 'B', 'C', 'D'].map(s => [s, UFS.map(x => Object.values(entradas.clubes).filter(c => c.serie === s && c.uf === x).length)]));
  return {
    nS, seed,
    serieD: todos.filter(i => dTotal(i) > 0).sort((a, b) => dTotal(b) - dTotal(a) || somaPts[b] - somaPts[a]).map(i => ({ time: nome(i), uf: uf(i), p: pc(dTotal(i)), caiu: pc(d28.caiu[i]), estadual: pc(d28.estadual[i]), fase3: pc(d28.fase3[i]), ranking: pc(d28.ranking[i]), dupla: pc(dupla[i]), rnc: Math.round(somaPts[i] / nS), rncP: [pctlPts(i, 0.1), pctlPts(i, 0.9)] })),
    // as 96 vagas da Série D de 2028 por caminho: média e faixa de 8 em 10 temporadas; a linha de
    // corte do ranking em pontos; e quem ficou na fila do ranking sem vaga (os mais perto do corte)
    serieDVagas: { ...Object.fromEntries(Object.entries(histVia).map(([k, h]) => [k, resumoHist(h)])), semDono: +(semDonoD / nS).toFixed(2),
      corte: (() => { const c = Array.from(cortes).sort((a, b) => a - b), q = x => Math.round(c[Math.min(nS - 1, Math.floor(x * nS))]); return { p10: q(0.1), p50: q(0.5), p90: q(0.9) }; })(),
      naFila: todos.filter(i => naoChegou[i] > 0 && dTotal(i) > 0).sort((a, b) => dTotal(b) - dTotal(a)).slice(0, 30).map(i => ({ time: nome(i), uf: uf(i), entra: pc(d28.ranking[i]), fica: pc(naoChegou[i]) })),
      // a fila do ranking na ordem do ranking (pontos médios de 2028): para cada clube, em quantas
      // temporadas está nas Séries A a C, entra na Série D por outro caminho (`outro` = `estado`,
      // com quem cai da Série C, + `fase3`), entra pelo ranking ou fica fora. Só os clubes que chegam a disputar a vaga pelo ranking (ou que ficam fora com
      // pelo menos os pontos do último que entra por ele em alguma temporada relevante).
      filaRanking: (() => {
        const acima = i => serie.A[i] + serie.B[i] + serie.C[i], outro = i => d28.caiu[i] + d28.estadual[i] + d28.fase3[i], media = i => somaPts[i] / nS;
        const comRanking = todos.filter(i => U.lista[i].uf && d28.ranking[i] >= nS * 0.005), piso = comRanking.length ? Math.min(...comRanking.map(media)) : Infinity;
        return todos.filter(i => U.lista[i].uf && acima(i) < nS * 0.995 && (d28.ranking[i] >= nS * 0.005 || (naoChegou[i] >= nS * 0.005 && media(i) >= piso)))
          .sort((a, b) => somaPts[b] - somaPts[a])
          .map(i => ({ time: nome(i), uf: uf(i), pts: Math.round(media(i)), ptsP: [pctlPts(i, 0.1), pctlPts(i, 0.9)], acima: pc(acima(i)), outro: pc(outro(i)), estado: pc(d28.caiu[i] + d28.estadual[i]), fase3: pc(d28.fase3[i]), ranking: pc(d28.ranking[i]), fora: pc(naoChegou[i]) }));
      })() },
    semDono: { serieC: +(semDonoC / nS).toFixed(2), serieD: +(semDonoD / nS).toFixed(2), copaDoBrasil: +(semDonoCB / nS).toFixed(2) },
    foraDaLista: { serieD: +(foraD / nS).toFixed(2), copaDoBrasil: +(foraCB / nS).toFixed(2) },
    estados: UFS.map((x, k) => ({ uf: x, A: +(porUF.A[k] / nS).toFixed(2), B: +(porUF.B[k] / nS).toFixed(2), C: +(porUF.C[k] / nS).toFixed(2), D: +(porUF.D[k] / nS).toFixed(2), semDonoD: +(semDonoDUF[k] / nS).toFixed(2), foraD: +(foraDUF[k] / nS).toFixed(2),
      dist: { A: distUF('A', k), B: distUF('B', k), C: distUF('C', k), D: distUF('D', k), T: distUF('T', k) },
      em2027: { A: em27.A[k], B: em27.B[k], C: em27.C[k], D: em27.D[k] } })),
    libertadores: todos.filter(i => lib.grupos[i] + lib.pre[i] > 0).sort((a, b) => lib.grupos[b] + lib.pre[b] - lib.grupos[a] - lib.pre[a] || lib.grupos[b] - lib.grupos[a]).map(i => ({ time: nome(i), p: pc(lib.grupos[i] + lib.pre[i]), grupos: pc(lib.grupos[i]), pre: pc(lib.pre[i]), via: { titulo: pc(lib.titulo[i]), copa: pc(lib.copa[i]), brasileiro: pc(lib.brasileiro[i]) } })),
    sulAmericana: todos.filter(i => sula[i] > 0).sort((a, b) => sula[b] - sula[a]).map(i => ({ time: nome(i), p: pc(sula[i]) })),
    copaDoBrasil: todos.filter(i => cbTotal(i) > 0).sort((a, b) => cbTotal(b) - cbTotal(a) || cb.serieA[b] - cb.serieA[a] || somaPts[b] - somaPts[a]).map(i => ({ time: nome(i), uf: uf(i), p: pc(cbTotal(i)), serieA: pc(cb.serieA[i]), campeao: pc(cb.campeao[i]), estadual: pc(cb.estadual[i]), fase2: pc(cb.fase2[i]) })),
    ranking: todos.filter(i => somaPts[i] > 0).sort((a, b) => somaPts[b] - somaPts[a]).map(i => ({ time: nome(i), uf: uf(i), pts: Math.round(somaPts[i] / nS), pos: +(somaPos[i] / nS).toFixed(1), p10: pctl(i, 0.1), p50: pctl(i, 0.5), p90: pctl(i, 0.9), serie: U.lista[i].serie27,
      // já contados de 2023 a 2026 (sem a final da Copa do Brasil de 2026, se ainda falta) e o total em sete quantis: 5, 10, 25, 50, 75, 90 e 95%
      ja: Math.round(U.lista[i].carry), q: [0.05, 0.1, 0.25, 0.5, 0.75, 0.9, 0.95].map(x => qPts(i, x)) })),
    // Ranking de Clubes da Conmebol de 2028: os 100 primeiros pela média e todo clube do app
    // com pontos. `hoje` é a posição no ranking de 2027 refeito; `ja`, o que o clube leva dos
    // anos anteriores; `q`, os pontos em 10%, 50% e 90% das temporadas.
    conmebol: KC ? (() => {
      const { L, nC, soma, somaPos, histPos, histPts, NFC, PC } = KC;
      const qPos = (i, q) => { let acc = 0; const alvo = nS * q; for (let p = 0; p < nC; p++) { acc += histPos[i * nC + p]; if (acc >= alvo) return p + 1; } return nC; };
      const qP = (i, q) => { let acc = 0; const alvo = nS * q; for (let f = 0; f < NFC; f++) { acc += histPts[i * NFC + f]; if (acc >= alvo) return f * PC + Math.round(PC / 2); } return NFC * PC; };
      const joga = new Map([...C.SULA.times.map(t => [t, 'SULA']), ...C.LIB.times.map(t => [t, 'LIB'])]);
      const ord = L.map((_, i) => i).sort((a, b) => soma[b] - soma[a] || a - b);
      const linhas = ord.map((i, p) => ({ i, p })).filter(({ i, p }) => p < 100 || (L[i].app && L[i].pais === 'BRA' && soma[i] > 0))
        .map(({ i, p }) => ({ time: L[i].nome, pais: L[i].pais, n: p + 1, pts: Math.round(soma[i] / nS), pos: +(somaPos[i] / nS).toFixed(1), p10: qPos(i, 0.1), p50: qPos(i, 0.5), p90: qPos(i, 0.9),
          hoje: L[i].pos27, ja: Math.round(L[i].base), q: [qP(i, 0.1), qP(i, 0.5), qP(i, 0.9)], ...(L[i].app && joga.has(L[i].nome) ? { joga: joga.get(L[i].nome) } : {}), ...(L[i].novo ? { novo: true } : {}) }));
      // campeonatos nacionais de 2027: por país, a chance de cada favorito ser campeão no ano (de
      // ao menos um dos títulos, onde há dois) nas temporadas sorteadas
      const N = base.conmebol.nacionais, nacionais = N ? { modelo: N.modelo, avaliacao: N.avaliacao, paises: N.paises.map((x, k) => ({ pais: x.pais, titulos: x.titulos, outro: +(x.outro * 100).toFixed(1),
        favoritos: x.cand.slice(0, 5).map((c, j) => ({ time: c[0], p: pc(KC.paises[k].vezes[j]) })) })) } : null;
      return { clubes: linhas, total: nC, conferido: base.conmebol.conferido, conferido2027: base.conmebol.conferido2027, nacionais };
    })() : null,
    // Ranking do Mundial de Clubes de 2029, fechado ao fim de 2028: os 30 primeiros pela média e os
    // brasileiros com pontos. `p27`/`p28`: pontos médios em cada ano sorteado (`p28` só nas
    // temporadas em que o clube joga a Libertadores de 2028, `joga28`); `campeao27`/`campeao28`:
    // chance de ganhar cada Libertadores (vaga direta); `vaga`: chance de entrar pelo ranking, por
    // formato (32, a regra em vigor; 48, hipótese); `dentro`: chance de ir ao Mundial por qualquer
    // caminho. `brasileiros`: em quantas temporadas (%) o Brasil leva 0, 1, 2... clubes.
    mundial: KC ? (() => {
      const { L } = KC, W = KC.mundial, joga = new Set(C.LIB.times), F = Object.keys(FORMATOS_MUNDIAL);
      const qP = (i, f) => { let acc = 0; const alvo = nS * f; for (let x = 0; x < W.NF; x++) { acc += W.histPts[i * W.NF + x]; if (acc >= alvo) return x; } return W.NF; };
      const qPos = (i, f) => { let acc = 0; const alvo = nS * f; for (let x = 0; x < 100; x++) { acc += W.histPos[i * 100 + x]; if (acc >= alvo) return x + 1; } return 100; };
      const ord = [...W.quem].sort((a, b) => W.soma[b] - W.soma[a] || a - b);
      const clubes = ord.map((i, p) => ({ i, p })).filter(({ i, p }) => p < 30 || (L[i].pais === 'BRA' && W.soma[i] > 0)).map(({ i, p }) => {
        const m = L[i].mundial || { p25: 0, p26: 0 }, p28 = W.joga28[i] ? W.soma28[i] / W.joga28[i] : 0;
        return { time: L[i].nome, pais: L[i].pais, n: p + 1, p25: m.p25, p26: m.p26, p27: +(W.soma[i] / nS - m.p25 - m.p26 - W.soma28[i] / nS).toFixed(1) || 0, p28: +p28.toFixed(1), joga28: pc(W.joga28[i]),
          pts: +(W.soma[i] / nS).toFixed(1), q: [qP(i, 0.1), qP(i, 0.5), qP(i, 0.9)], p10: qPos(i, 0.1), p50: qPos(i, 0.5), p90: qPos(i, 0.9),
          campeao27: pc(W.campeao27[i]), campeao28: pc(W.campeao28[i]), vaga: Object.fromEntries(F.map(f => [f, pc(W.vaga[f][i])])), dentro: Object.fromEntries(F.map(f => [f, pc(W.dentro[f][i])])),
          ...(m.campeao ? { classificado: m.campeao } : {}), ...(L[i].app && joga.has(L[i].nome) ? { joga2027: true } : {}) };
      });
      const porPais = o => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, pc(v)]));
      return { clubes, classificados: W.campeoes.map(([i, ano]) => ({ time: L[i].nome, pais: L[i].pais, ano })), campeaoDe: porPais(W.paisDoCampeao), campeaoDe28: porPais(W.paisDoCampeao28),
        campeaoSemDono: pc(W.campeaoSemDono), campeao28SemDono: pc(W.campeao28SemDono),
        formatos: Object.fromEntries(F.map(f => [f, { vagas: FORMATOS_MUNDIAL[f].vagas, porPais: Number.isFinite(FORMATOS_MUNDIAL[f].porPais) ? FORMATOS_MUNDIAL[f].porPais : null }])),
        brasileiros: Object.fromEntries(F.map(f => [f, Array.from(W.brasileiros[f], pc)])) };
    })() : null,
    // de onde vêm os pontos de 2023 a 2026 e o que ainda falta decidir neles
    rankingBase: { conferido: base.rankingConferido || null, finalDaCopa2026: F || null },
    // o que já entrou dos estaduais de 2027 (o resto é sorteado pelo atalho)
    estaduais: base.estaduais2027 || null,
    atalho: { ...ATALHO_ESTADUAIS, topo: TOPO_ESTADUAIS, sorteados: UFS.filter((u, k) => sorteado[k]) },
    // a classificação de cada estadual de 2027: chance de cada posição, por clube (na ordem da
    // posição média). Sorteado, simulado (ESTADUAL_SIMULADO) ou o resultado de 2027 que já entrou.
    estaduais2027: UFS.map((u, k) => { const e = EST[k], m = e.O.length;
      const clubes = e.O.map((i, j) => { const d = Array.from({ length: m }, (_, pos) => pc(e.hist[j * m + pos])), media = d.reduce((s2, v, pos) => s2 + v * (pos + 1), 0) / Math.max(1e-9, d.reduce((s2, v) => s2 + v, 0));
        return { time: nome_(i), serie27: U.lista[i].serie27 || null, pos2026: j + 1, campeao: d[0], top4: +d.slice(0, 4).reduce((s2, v) => s2 + v, 0).toFixed(2), media: +media.toFixed(2), dist: d }; }).sort((a, b) => a.media - b.media);
      return { uf: u, como: simulado[k] ? 'simulado' : sorteado[k] ? 'sorteado' : E27.encerrados && E27.encerrados.includes(u) ? 'resultado' : 'parcial', clubes }; }),
    // copas estaduais sorteadas: o que cada uma dá (lugares na fila da Série D pelo molde e vagas
    // na Copa do Brasil), a chance de cada clube do sorteio ser campeão e de ficar com a vaga pela
    // copa (a da Série D só se o campeão estiver livre; a da Copa do Brasil desce), e o mesmo para
    // o clube de fora da lista
    copasEstaduais: [...campeaoCopa.entries()].map(([chave, c]) => { const [k, nome] = chave.split('|'), uf = UFS[+k], vD = viaCopaD.get(chave), vCB = viaCopaCB.get(chave);
      const cbDa = U.copaUF[uf].copas.find(x => x.nome === nome), dDa = (simulado[+k] || sorteado[+k] ? molde[uf] || [] : U.fila[uf].copa).filter(x => x === nome).length;
      return { uf, nome, vagas: { D: dDa, CB: cbDa ? cbDa.vagas : 0 }, fora: pc(c[n]), foraD: pc(vD[n]), foraCB: pc(vCB[n]), clubes: poteCopa[+k].length,
        campeoes: [...poteCopa[+k]].sort((a, b) => c[b] - c[a] || vCB[b] - vCB[a] || a - b).map(i => ({ time: nome_(i), serie27: U.lista[i].serie27 || null, p: pc(c[i]), d: pc(vD[i]), cb: pc(vCB[i]) })) }; })
      .sort((a, b) => a.uf.localeCompare(b.uf) || a.nome.localeCompare(b.nome))
  };
}
