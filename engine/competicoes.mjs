// As competições de 2027 sobre a força única: estado (força de partida + jogos reais),
// formatos (o que acontece depois da fase de liga) e o Monte Carlo.
//
// Tudo aqui é função pura sobre dados: a Action, a linha de comando, os testes e o navegador
// (no "e se") chamam as mesmas funções. Uma competição é um objeto de dados
// (data/2027/competicoes.json):
//   { id, nome, grupo, tipo: 'liga'|'estadual', formato, times, turnos: 1|2,
//     tabela: null | [{casa, fora, rodada, data}], gols: {total, pesoCasa, descontoSerieA, metadeDoEstado},
//     desempate: 'cbf'|'sorteio', zonas: [{id, rotulo, de, ate, tom}], fases, premissas }
// Tipo 'copa' (Copa do Brasil, Libertadores, Sul-Americana, Supercopa e Recopa) e a Série D,
// com grupos e mata-mata, têm os formatos em engine/copas.mjs; aqui ficam o estado e o Monte Carlo.
// Sem tabela oficial: com turno e returno o conjunto de jogos é conhecido (todo par joga em
// cada casa) e só a ordem é provisória; com turno único o mando é sorteado a cada simulação.
import { CFG_MODELO } from './config.mjs';
import { mulberry32 } from './rng.mjs';
import { rhoDePartida, forcaSimetrica, normalizadores, replay } from './forca.mjs';
import { novaCampanha, somarJogo, faseDeLiga, ordenar, chaves, confronto, probsDoJogo, lambdas } from './simulacao.mjs';
import { poissonRandom } from './core.mjs';
import { turnoEReturno, turnoUnico, sortearMandos } from './sorteio.mjs';
import { COPAS, prepararCopa, serieD } from './copas.mjs';
import { diaDe, voltaDasSeries, voltasDe } from './forma.mjs';
import { mmDe, distribuicaoVolta, vantagemDaIda, indexarDepoisDaLiga, doConfronto, fatorDaIda, chancesDaIda } from './mataMata.mjs';

// ------------------------------------------------------------------------ contexto

// Gols esperados de um jogo da competição entre iguais, na escala do REPLAY (a que os
// backtests mediram): liga nacional com os normalizadores da liga; estadual sem
// normalizador e com o desconto do clube de Série A, que vale só dentro do estadual e não é
// força do clube (docs/DECISOES.md, fechamento).
export function contextoDoJogo(comp, estado, casa, fora, jogo = null) {
  const c = contextoBase(comp, estado, casa, fora, jogo), f = estado.idaGols && jogo && estado.idas?.has(`${comp.id}|${faseDoJogo(comp, jogo)}|${casa}|${fora}`) ? estado.idaGols : 1;
  return f === 1 ? c : { ...c, total: c.total * f };
}
// As fases depois da fase de liga, por formato, e o tipo de cada uma ('unico' | 'idaVolta' |
// 'grupos'): são os nomes que um placar real de mata-mata traz no campo `fase`
// (data/2027/resultados.json). Nas copas, as fases vêm de comp.fases.
export const FASES_DEPOIS_DA_LIGA = {
  pontosCorridos: {},
  acessoComPlayoff: { playoff: 'idaVolta' },
  quadrangulares: { quadrangular: 'grupos', final: 'idaVolta' },
  serieD: { fase2: 'idaVolta', fase3: 'idaVolta', oitavas: 'idaVolta', quartas: 'idaVolta', semi: 'idaVolta', acesso: 'idaVolta', final: 'idaVolta' },
};
export function tiposDasFases(comp) {
  if (Array.isArray(comp.fases)) return Object.fromEntries(comp.fases.map(f => [f.id, f.jogos]));
  if (comp.formato === 'mataMata8') { const f = comp.fases, c = f.consolacao; return { quartas: f.quartas, semis: f.semis, final: f.final, ...(c ? { [`${c.id}-semis`]: c.semis, [`${c.id}-final`]: c.final } : {}), ...(f.permanencia ? { rebaixamento: 'idaVolta' } : {}) }; }
  if (comp.formato === 'gruposCruzados') return fasesDosGruposCruzados(comp.fases);
  if (comp.formato === 'turnoESemis') { const f = comp.fases; return { ...(f.segunda ? { fase2: f.segunda } : {}), semis: f.semis, ...(f.terceiro ? { terceiro: f.terceiro } : {}), final: f.final }; }
  return FASES_DEPOIS_DA_LIGA[comp.formato] || {};
}
// Carioca, Mineiro e Gaúcho: as fases como a ingestão as nomeia (scripts/ingestao/leitores.mjs,
// normalizarFase): quartas, semis e final; a copa dos eliminados com o prefixo dela
// ('taca-rio-semis', 'inconfidencia-final'...); o grupo (ou o playoff) da queda, 'rebaixamento'. A final em campo
// neutro é um jogo único.
export function fasesDosGruposCruzados(f) {
  const t = x => (x === 'neutro' ? 'unico' : x), c = f.consolacao;
  return { quartas: t(f.quartas), semis: t(f.semis), final: t(f.final), ...(c ? { [`${c.id}-semis`]: t(c.semis), [`${c.id}-final`]: t(c.final) } : {}), ...(f.queda?.tipo === 'grupo' ? { rebaixamento: 'grupos' } : f.queda?.tipo === 'playoff' ? { rebaixamento: 'idaVolta' } : {}) };
}
const faseDoJogo = (comp, g) => g.fase || (Array.isArray(comp.fases) && comp.fases.length === 1 ? comp.fases[0].id : 'liga');
// A ida real de um confronto de ida e volta (engine/mataMata.mjs) lê a força com os gols ×
// idaGols, como foi medido. A ida é o primeiro jogo do par na fase, pela tabela (copas com a
// chave marcada) ou pelos placares reais (mata-matas das Séries B, C e D e do Paulistão): com
// só um jogo do par jogado numa fase de ida e volta, ele é a ida.
function idasDe(comps, resultados) {
  const idas = new Set(), porPar = {};
  const juntar = (comp, fase, j) => { if (tiposDasFases(comp)[fase] !== 'idaVolta') return; const k = `${comp.id}|${fase}|${[j.casa, j.fora].sort().join('~')}`; ((porPar[k] ||= { comp, fase, jogos: [] }).jogos).push(j); };
  for (const comp of comps) {
    if (comp.tabela && Array.isArray(comp.fases)) for (const j of comp.tabela) juntar(comp, faseDoJogo(comp, j), j);
    // nas continentais a tabela não traz o confronto que depende da fase anterior: a ida dele vem do placar
    for (const g of resultados) if (g.comp === comp.id && (comp.chave || !(comp.tabela && Array.isArray(comp.fases)))) juntar(comp, faseDoJogo(comp, g), g);
  }
  for (const { comp, fase, jogos } of Object.values(porPar)) {
    const vistos = new Map(); for (const j of jogos) vistos.set(`${j.casa}|${j.fora}`, j); // o mesmo jogo pela tabela e pelo placar conta uma vez
    const [ida] = [...vistos.values()].sort((a, b) => String(a.data).localeCompare(String(b.data)));
    idas.add(`${comp.id}|${fase}|${ida.casa}|${ida.fora}`);
  }
  return idas;
}
// Os pares de ida e volta da tabela de uma copa, por índice do jogo: { k: { tipo: 'ida'|'volta', ida } }.
function paresIdaVolta(comp, jogos) {
  if (!Array.isArray(comp.fases)) return {};
  const iv = new Set(comp.fases.filter(f => f.jogos === 'idaVolta').map(f => f.id)), unica = comp.fases.length === 1, grupos = {}, out = {};
  jogos.forEach((j, k) => { const fase = j.fase || (unica ? comp.fases[0].id : null); if (iv.has(fase)) (grupos[`${fase}|${Math.min(j.c, j.f)}~${Math.max(j.c, j.f)}`] ||= []).push(k); });
  for (const v of Object.values(grupos)) if (v.length === 2) { const [a, b] = [...v].sort((x, y) => String(jogos[x].data).localeCompare(String(jogos[y].data))); out[a] = { tipo: 'ida' }; out[b] = { tipo: 'volta', ida: a }; }
  return out;
}
// Dentro do estadual (não é força do clube, entra no jogo): o desconto do clube da Série A
// (premissa do dono, 15/12/2026) e, desde 15/12/2026 (IE4, eval/paulistas_intensidade.mjs), a outra
// metade do efeito do estado para o clube da Série D e o sem série: no nacional o estado entra pela
// metade; dentro do estadual, inteiro.
export const ajusteNoEstadual = (comp, serie) => (comp.gols.descontoSerieA || 0) * (serie === 'A' ? 1 : 0) + (comp.gols.metadeDoEstado || 0) * (serie === 'D' || !serie ? 1 : 0);
function contextoBase(comp, estado, casa, fora, jogo) {
  const { total, pesoCasa } = comp.gols;
  if (comp.tipo === 'liga') return { total, pesoCasa, Ka: estado.K[comp.id].Ka, Kd: estado.K[comp.id].Kd, w: 1 };
  if (comp.tipo === 'copa') {
    // copa: sem normalizador; final em campo neutro divide os gols ao meio; nas continentais
    // entra a altitude do jogo (a subida do visitante acima do piso)
    if (jogo?.neutro) return { total, pesoCasa: 0.5, w: 1 };
    const A = comp.altitude, C = estado.clubes, s = A ? (Math.max(C[casa].alt || 0, A.piso) - Math.max(C[fora].alt || 0, A.piso)) / 1000 : 0;
    if (!(s > 0)) return { total, pesoCasa, w: 1 };
    const mc = total * pesoCasa * Math.exp(A.porKm * s), mf = total * (1 - pesoCasa) / Math.exp(A.porKm * s);
    return { total: mc + mf, pesoCasa: mc / (mc + mf), w: 1 };
  }
  const a = ajusteNoEstadual(comp, estado.serie[casa]) - ajusteNoEstadual(comp, estado.serie[fora]);
  const mc = total * pesoCasa * Math.exp(a), mf = total * (1 - pesoCasa) * Math.exp(-a);
  return { total: mc + mf, pesoCasa: mc / (mc + mf), w: 1 };
}

// Chave de ordem de um jogo real entre competições: a data; sem data, a rodada.
const ordemDe = g => `${g.data || '9999'}|${String(g.rodada ?? 0).padStart(3, '0')}`;

// O estado do modelo: força de partida de cada clube (pela regra), normalizadores de cada
// competição (com a força de partida) e a força de agora, depois de todos os jogos reais de
// todas as competições, em ordem de data.
//   clubes      { nome: { serie, tipo, dev, uf, g12 } }      (data/2027/clubes.json)
//   P           parâmetros do fechamento                      (data/2027/parametros.json)
//   comps       competições com números
//   resultados  [{ comp, casa, fora, gc, gf, data, rodada }]  jogos com placar
//   extras      placares digitados no "e se": entram depois dos reais, na ordem dada
export function montarEstado({ clubes, P, comps, resultados = [], extras = [], cfg = CFG_MODELO }) {
  const partida = {}, rho = {}, serie = {};
  for (const [nome, c] of Object.entries(clubes)) { partida[nome] = rhoDePartida(c, P); rho[nome] = partida[nome].rho; serie[nome] = c.serie; }
  const forca = forcaSimetrica(rho), K = {}, porId = {};
  for (const comp of comps) {
    if (comp.aguardando) continue; // ainda sem participantes
    for (const t of comp.times) if (rho[t] === undefined) throw new Error(`${comp.id}: ${t} não está em clubes.json`);
    K[comp.id] = normalizadores(comp.times, forca); porId[comp.id] = comp;
  }
  const jogos = [...resultados.filter(g => g.gc !== null && g.gf !== null && porId[g.comp]).sort((a, b) => ordemDe(a).localeCompare(ordemDe(b))), ...extras];
  // voltaDaSerie: a volta do drift de cada série (a forma é do clube: engine/forma.mjs)
  const estado = { partida, serie, forca, K, clubes, comps: porId, voltaDaSerie: voltaDasSeries(comps), mataMata: P.mataMata || null, comPlacar: jogos };
  // a ida real com os gols × idaGols na atualização da força, a menos que o ajuste da tela desligue o mata-mata
  const mm = mmDe(estado, cfg); if (mm) { estado.idaGols = mm.idaGols; estado.idas = idasDe(comps.filter(c => porId[c.id]), resultados.filter(g => g.gc !== null && g.gf !== null)); }
  estado.previsoes = replay(jogos, forca, g => contextoDoJogo(porId[g.comp], estado, g.casa, g.fora, g), { alpha: cfg.alphas[cfg.defaultAlpha] });
  return estado;
}

// ----------------------------------------------------------------------- preparação

// Tudo o que uma simulação da competição precisa, em índices. A força entra normalizada
// pelos K da competição (média 1 entre os participantes na partida), que é a escala em que
// o drift do motor de 2026 foi desenhado; os gols esperados compensam a normalização.
// A volta do drift é do clube (engine/forma.mjs): numa liga nacional é a mesma para todos (um
// número); no estadual, um vetor, porque há clubes de séries diferentes.
export { voltasDe };
// O ajuste "sem objetivo" que vale numa competição: o dela, a menos que o ajuste da tela desligue.
export const semObjDe = (comp, cfg = CFG_MODELO) => (cfg.semObj === false ? null : comp.semObjetivo || null);

export function preparar(comp, estado, cfg = CFG_MODELO, reais = []) {
  if (comp.tipo === 'copa') return prepararCopa(comp, estado, cfg, reais.filter(g => g.gc !== null && g.gf !== null));
  const { times } = comp, n = times.length, idx = Object.fromEntries(times.map((t, i) => [t, i])), K = estado.K[comp.id];
  const at0 = Float64Array.from(times, t => estado.forca.atk[t] / K.Ka), df0 = Float64Array.from(times, t => estado.forca.def[t] / K.Kd);
  const { total, pesoCasa } = comp.gols;
  let gols, neutro = null;
  if (comp.tipo === 'liga') gols = { mc: total * pesoCasa, mf: total * (1 - pesoCasa) };
  else {
    // o ajuste de cada clube dentro do estadual (ajusteNoEstadual), numa tabela por par de clubes
    const aj = times.map(t => ajusteNoEstadual(comp, estado.serie[t])), esc = K.Ka * K.Kd, mc0 = total * pesoCasa * esc, mf0 = total * (1 - pesoCasa) * esc;
    const tabelaDePares = (mc, mf) => { const T = new Array(n * n); for (let c = 0; c < n; c++) for (let f = 0; f < n; f++) { const a = aj[c] - aj[f]; T[c * n + f] = { mc: mc * Math.exp(a), mf: mf * Math.exp(-a) }; } return (c, f) => T[c * n + f]; };
    const algum = aj.some(x => x !== aj[0]);
    gols = algum ? tabelaDePares(mc0, mf0) : { mc: mc0, mf: mf0 };
    // campo neutro (a final do Carioca): metade dos gols para cada lado, com o mesmo ajuste
    const mn = total * 0.5 * esc;
    neutro = algum ? tabelaDePares(mn, mn) : { mc: mn, mf: mn };
  }
  let jogos = null, pares = null;
  if (comp.tabela) jogos = comp.tabela.map(j => ({ c: idx[j.casa], f: idx[j.fora], r: j.rodada, data: j.data || null, ...(j.hora ? { hora: j.hora } : {}) }));
  // grupos (Série D): turno e returno dentro de cada grupo, todas as rodadas juntas
  else if (comp.grupos) jogos = comp.grupos.flatMap(g => turnoEReturno(g.times).map(j => ({ c: idx[j.casa], f: idx[j.fora], r: j.rodada, data: null }))).sort((a, b) => a.r - b.r);
  else if (comp.turnos === 2) jogos = turnoEReturno(times).map(j => ({ c: idx[j.casa], f: idx[j.fora], r: j.rodada, data: null }));
  else pares = turnoUnico(times).map(j => ({ a: idx[j.a], b: idx[j.b], r: j.rodada }));
  // placares reais da fase de liga, alinhados à tabela (só existe placar com tabela oficial)
  let fixos = null, rodadaReal = 0;
  const daLiga = reais.filter(g => (g.fase || 'liga') === 'liga' && g.gc !== null && g.gf !== null);
  if (daLiga.length) {
    if (!comp.tabela) throw new Error(`${comp.id}: há placar e não há tabela oficial`);
    const mapa = new Map(daLiga.map(g => [`${g.casa}|${g.fora}`, g]));
    fixos = comp.tabela.map(j => { const g = mapa.get(`${j.casa}|${j.fora}`); return g ? [g.gc, g.gf] : null; });
    const achados = fixos.filter(Boolean).length;
    if (achados !== daLiga.length) throw new Error(`${comp.id}: ${daLiga.length - achados} placar(es) sem jogo correspondente na tabela`);
    rodadaReal = Math.max(...daLiga.map(g => { const j = comp.tabela.find(x => x.casa === g.casa && x.fora === g.fora); return j.rodada; }));
  }
  // placares reais depois da fase de liga (mata-mata e o quadrangular da Série C), pela fase e
  // pelo par de clubes: a chave sai da tabela pelo regulamento, e o confronto sorteado de cada
  // temporada usa o placar real quando o par é o mesmo (engine/mataMata.mjs, doConfronto)
  const { reaisMM, reaisGrupos } = indexarDepoisDaLiga(comp, idx, reais.filter(g => g.fase && g.fase !== 'liga' && g.gc !== null && g.gf !== null), tiposDasFases(comp));
  const porTime = new Int16Array(n);
  for (const j of jogos || pares) { porTime[j.c ?? j.a]++; porTime[j.f ?? j.b]++; }
  const rodadas = Math.max(...(jogos || pares).map(j => j.r));
  const grupos = comp.grupos ? comp.grupos.map(g => g.times.map(t => idx[t])) : null;
  // Datas dos passos de drift, para o sorteio único (engine/forma.mjs): o dia de cada rodada
  // (da tabela oficial, quando há; senão das datas-base do calendário) e o da última data de
  // cada fase de mata-mata com drift (Série D; semifinal e playoff de acesso são um passo só).
  const diaDaRodada = [], F = comp.datas?.fases || {}, ultimo = l => (l && l.length ? diaDe(l[l.length - 1]) : undefined);
  (comp.datas?.rodadas || []).forEach((d, k) => { if (d) diaDaRodada[k + 1] = diaDe(d); });
  if (comp.tabela) for (const j of comp.tabela) if (j.data) diaDaRodada[j.rodada] = Math.max(diaDaRodada[j.rodada] ?? 0, diaDe(j.data));
  // jogo remarcado para depois das rodadas seguintes (a 2ª do Pernambucano tem um em 06/02) não adia o
  // passo da rodada: vale o último jogo dela antes da rodada seguinte
  if (comp.tabela) for (let r = rodadas - 1; r > 0; r--) if (diaDaRodada[r] > diaDaRodada[r + 1]) {
    const antes = comp.tabela.filter(j => j.rodada === r && j.data && diaDe(j.data) <= diaDaRodada[r + 1]).map(j => diaDe(j.data));
    if (antes.length) diaDaRodada[r] = Math.max(...antes);
  }
  const diaDaFase = Object.fromEntries(Object.keys(F).map(k => [k, ultimo(F[k])]));
  if (F.semi && F.acesso) diaDaFase.semi = Math.max(ultimo(F.semi), ultimo(F.acesso));
  return { comp, times, n, idx, todos: times.map((_, i) => i), at0, df0, gols, neutro, jogos, pares, fixos, rodadaReal, rodadas, maxJogos: Math.max(...porTime), sigma: cfg.drift, volta: voltasDe(times, estado, cfg), grupos, nPos: grupos ? grupos[0].length : n,
    diaDaRodada, diaDaFase, dias: [...diaDaRodada, ...Object.values(diaDaFase)].filter(d => d !== undefined),
    // só com turno e returno em pontos corridos: rodadas = jogos por time, e a ordem dos jogos é a das rodadas
    semObj: jogos && !grupos && semObjDe(comp, cfg) ? { ...semObjDe(comp, cfg), rodadas } : null,
    mm: mmDe(estado, cfg), reaisMM, reaisGrupos };
}

// ------------------------------------------------------------------------- formatos

// O que acontece depois da fase de liga. Cada formato recebe a simulação em curso e devolve
// os eventos por time (`ev`) e os cruzamentos (`cruz`, para "adversários prováveis").
const FORMATOS = {
  // Série A: a tabela decide tudo.
  pontosCorridos: S => ({ ev: { titulo: [S.ord[0]] }, cruz: [] }),

  // Série B: sobem os dois primeiros e os vencedores de 3º × 6º e 4º × 5º, em ida e volta,
  // com a volta na casa do melhor colocado (formato de 2026, conferido nos quatro jogos do
  // playoff daquele ano).
  acessoComPlayoff(S) {
    const { ord } = S, C = (m, p) => confronto({ ...doConfronto(S.prep.reaisMM, 'playoff', m, p, 'idaVolta'), tipo: 'idaVolta', at: S.at, df: S.df, gols: S.gols, rnd: S.rnd, registro: S.det?.fases, fase: 'playoff', mm: S.prep.mm });
    const a = C(ord[2], ord[5]), b = C(ord[3], ord[4]);
    return { ev: { titulo: [ord[0]], acesso: [ord[0], ord[1], a.vencedor, b.vencedor] }, cruz: [a, b] };
  },

  // Série C: os oito primeiros formam dois quadrangulares (1º, 4º, 5º, 8º e 2º, 3º, 6º, 7º),
  // turno e returno, pontos do zero; sobem os dois primeiros de cada grupo e os líderes fazem
  // a final em ida e volta. Composição dos grupos conferida no quadrangular de 2026.
  quadrangulares(S) {
    const { ord, n } = S, grupos = [[ord[0], ord[3], ord[4], ord[7]], [ord[1], ord[2], ord[5], ord[6]]];
    const T2 = novaCampanha(n), ch2 = chaves(n, S.rndD);
    const jogos = grupos.flatMap((g, gi) => turnoEReturno(g).map(j => ({ c: j.casa, f: j.fora, r: S.rodadas + j.rodada, grupo: gi }))).sort((a, b) => a.r - b.r);
    const reg = S.det ? [] : null;
    // placares reais do quadrangular, pelo mandante e pelo visitante; o drift não passa pelas rodadas já jogadas
    const RG = S.prep.reaisGrupos?.quadrangular, fixos = RG ? jogos.map(j => RG.get(`${j.c}|${j.f}`) || null) : null;
    const rodadaReal = fixos ? Math.max(S.rodadaReal, ...jogos.filter((j, k) => fixos[k]).map(j => j.r)) : S.rodadaReal;
    faseDeLiga({ n, jogos, fixos, at: S.at, df: S.df, gols: S.gols, sigma: S.sigma, volta: S.volta, base: S.base, rodadaReal, rnd: S.rnd, T: T2, registro: reg, dias: S.prep.diaDaRodada, cur: S.cur });
    const final2 = grupos.map(g => ordenar(T2, g, 'cbf', ch2));
    // a final: decide em casa quem somou mais pontos nas duas fases; no empate, a 1ª fase
    const [x, y] = [final2[0][0], final2[1][0]], tot = i => S.T.P[i] + T2.P[i], pos = i => ord.indexOf(i);
    const [melhor, pior] = tot(x) > tot(y) || (tot(x) === tot(y) && pos(x) < pos(y)) ? [x, y] : [y, x];
    const fin = confronto({ ...doConfronto(S.prep.reaisMM, 'final', melhor, pior, 'idaVolta'), tipo: 'idaVolta', at: S.at, df: S.df, gols: S.gols, rnd: S.rnd, fase: 'final', mm: S.prep.mm });
    if (S.det) S.det.fases.push({ fase: 'quadrangulares', grupos: final2.map((o, gi) => ({ ordem: o, pts: o.map(i => T2.P[i]), sg: o.map(i => T2.SG[i]), jogos: reg.filter((j, k) => jogos[k].grupo === gi) })) }, fin);
    const cruz = [fin];
    for (const g of grupos) for (let i = 0; i < 4; i++) for (let j = i + 1; j < 4; j++) cruz.push({ fase: 'quadrangular', melhor: g[i], pior: g[j] });
    return { ev: { titulo: [fin.vencedor], final: [x, y], acesso: [final2[0][0], final2[0][1], final2[1][0], final2[1][1]] }, cruz };
  },

  // Série D: 16 grupos de seis e mata-mata em ida e volta até a final (engine/copas.mjs).
  serieD,

  // Paulistão: quartas 1º × 8º ... 4º × 5º; semifinais 1ª × 4ª e 2ª × 3ª campanhas
  // ACUMULADAS; final. Na A2 o prêmio é o acesso, que vai para os dois finalistas.
  // Goiano (regulamento de 2027, arts. 6 a 23): o mesmo, mais a copa dos eliminados nas quartas
  // (`consolacao`, a Copa Goiás, do 5º ao 8º, pela campanha acumulada) e a permanência
  // (`permanencia`): cai o último, e o penúltimo e o antepenúltimo podem jogar por uma vaga.
  mataMata8(S) {
    const { ord, T, chave, comp } = S, f = comp.fases;
    const C = (m, p, tipo, fase) => confronto({ ...doConfronto(S.prep.reaisMM, fase, m, p, tipo), tipo, at: S.at, df: S.df, gols: S.gols, rnd: S.rnd, T, registro: S.det?.fases, fase, mm: S.prep.mm });
    const porCampanha = lista => ordenar(T, lista, 'sorteio', chave);
    const quartas = [0, 1, 2, 3].map(i => C(ord[i], ord[7 - i], f.quartas, 'quartas'));
    const s4 = porCampanha(quartas.map(q => q.vencedor));
    const semis = [C(s4[0], s4[3], f.semis, 'semis'), C(s4[1], s4[2], f.semis, 'semis')];
    const [fa, fb] = porCampanha(semis.map(s => s.vencedor));
    const fin = C(fa, fb, f.final, 'final');
    const ev = { semi: s4, final: [fa, fb], titulo: [fin.vencedor], vice: [fin.perdedor] }, cruz = [...quartas, ...semis, fin], c = f.consolacao;
    if (f.premio === 'acesso') ev.acesso = [fa, fb];
    let caidos = porCampanha(quartas.map(q => q.perdedor)), resto = ord.slice(8);
    const alto = [fin.vencedor, fin.perdedor, ...porCampanha(semis.map(s => s.perdedor))];
    if (c) {
      const cs = [C(caidos[0], caidos[3], c.semis, `${c.id}-semis`), C(caidos[1], caidos[2], c.semis, `${c.id}-semis`)], [x, y] = porCampanha(cs.map(s => s.vencedor)), cf = C(x, y, c.final, `${c.id}-final`);
      caidos = [cf.vencedor, cf.perdedor, ...porCampanha(cs.map(s => s.perdedor))]; ev.consolacao = [cf.vencedor]; cruz.push(...cs, cf);
    }
    if (f.permanencia) {
      const [a, b] = resto.slice(-3, -1), pl = permanencia(S, a, b), [fica, cai] = pl ? pl.ordem : [a, b], ultimo = resto.at(-1);
      resto = [...resto.slice(0, -3), fica, cai, ultimo]; ev.rebaixado = [cai, ultimo];
      if (pl) cruz.push({ fase: 'rebaixamento', melhor: a, pior: b });
    }
    return { ev, cruz, geral: [...alto, ...caidos, ...resto] };
  }
};

// A permanência do Goiano (arts. 20 e 21 do regulamento de 2027): `a`, o antepenúltimo da 1ª fase,
// contra `b`, o penúltimo. Só acontece se `b` ainda puder passar: até 6 pontos atrás, e com 6, até
// duas vitórias a menos. Ida na casa de `b`; a volta, na de `a`, só se depois da ida a diferença
// não passar de 3 pontos, e com 3, de uma vitória. Não é mata-mata: fica quem somar mais na 1ª fase
// e nos dois jogos (vitórias, saldo, gols pró, sorteio). Devolve null quando não acontece.
function permanencia(S, a, b) {
  const { T } = S, longe = k => { const dP = Math.abs(T.P[a] - T.P[b]), dV = T.P[a] >= T.P[b] ? T.V[a] - T.V[b] : T.V[b] - T.V[a]; return dP > 3 * k || (dP === 3 * k && dV > k); };
  if (longe(2)) return null;
  const real = doConfronto(S.prep.reaisMM, 'rebaixamento', a, b, 'idaVolta').reais, jogos = [];
  const jogo = (c, f, fixo) => {
    let gc, gf; if (fixo) [gc, gf] = fixo; else { const { lC, lF } = lambdas(S.at, S.df, c, f, S.gols); gc = poissonRandom(lC, S.rnd); gf = poissonRandom(lF, S.rnd); }
    somarJogo(T, c, f, gc, gf); jogos.push({ c, f, gc, gf, real: !!fixo });
  };
  jogo(b, a, real?.ida); if (!longe(1) || real?.volta) jogo(a, b, real?.volta);
  const ordem = ordenar(T, [a, b], 'sorteio', S.chave);
  if (S.det) S.det.fases.push({ fase: 'rebaixamento', melhor: a, pior: b, jogos, penaltis: false, vencedor: ordem[0], perdedor: ordem[1] });
  return { ordem };
}

// Catarinense, Pernambucano, Baiano e Cearense de 2027: turno único e mata-mata dos quatro (seis
// em Pernambuco) primeiros. Semifinais 1º × 4º e 2º × 3º em jogo único, na casa do melhor da 1ª
// fase; em Pernambuco o 1º e o 2º esperam os vencedores de 4º × 5º e 3º × 6º (`segunda`, ida e
// volta). Quem decide em casa a final e o 3º lugar: o melhor da 1ª fase (`mando: 'liga'`, SC e PE)
// ou a melhor campanha somada (`mando: 'campanha'`, BA e CE). `terceiro`: o jogo dos eliminados nas
// semifinais (SC, ida e volta; CE, jogo único); sem ele, o 3º sai pela mesma ordem do mando. Do 5º
// em diante, a 1ª fase. Empate vai direto aos pênaltis. Os últimos caem (a zona `rebaixado`).
//   comp.fases = { segunda, semis, terceiro, final: 'unico'|'idaVolta', mando: 'liga'|'campanha' }
FORMATOS.turnoESemis = S => {
  const { ord, T, chave, comp } = S, f = comp.fases, pos = new Map(ord.map((i, k) => [i, k]));
  const C = (m, p, tipo, fase) => confronto({ ...doConfronto(S.prep.reaisMM, fase, m, p, tipo), tipo, at: S.at, df: S.df, gols: S.gols, rnd: S.rnd, T, registro: S.det?.fases, fase, mm: S.prep.mm });
  const melhores = lista => (f.mando === 'campanha' ? ordenar(T, lista, 'sorteio', chave) : [...lista].sort((a, b) => pos.get(a) - pos.get(b)));
  const seg = f.segunda ? [C(ord[3], ord[4], f.segunda, 'fase2'), C(ord[2], ord[5], f.segunda, 'fase2')] : [];
  const semis = f.segunda ? [C(ord[0], seg[0].vencedor, f.semis, 'semis'), C(ord[1], seg[1].vencedor, f.semis, 'semis')] : [C(ord[0], ord[3], f.semis, 'semis'), C(ord[1], ord[2], f.semis, 'semis')];
  // quem decide em casa sai da campanha antes de qualquer jogo da fase
  const [fa, fb] = melhores(semis.map(x => x.vencedor)), [ta, tb] = melhores(semis.map(x => x.perdedor));
  const ter = f.terceiro ? C(ta, tb, f.terceiro, 'terceiro') : null, fin = C(fa, fb, f.final, 'final');
  const no = f.segunda ? 6 : 4, geral = [fin.vencedor, fin.perdedor, ...(ter ? [ter.vencedor, ter.perdedor] : [ta, tb]), ...seg.map(x => x.perdedor).sort((a, b) => pos.get(a) - pos.get(b)), ...ord.slice(no)];
  return { ev: { semi: semis.flatMap(x => [x.melhor, x.pior]), final: [fa, fb], titulo: [fin.vencedor], vice: [fin.perdedor], ...(ter ? { terceiro: [ter.vencedor] } : {}) }, cruz: [...seg, ...semis, ...(ter ? [ter] : []), fin], geral };
};

// Carioca, Mineiro, Gaúcho e Paranaense de 2027: dois grupos de seis, cada clube joga uma vez contra os
// seis do outro grupo (a tabela da federação); passam os quatro primeiros de cada grupo. Quartas
// dentro do grupo, 1º × 4º e 2º × 3º, na casa (ou com a volta na casa) da melhor campanha.
// Semifinais pela chave do grupo (os dois vencedores do mesmo grupo) ou pela campanha somada
// (1ª × 4ª e 2ª × 3ª); final. Os eliminados nas quartas jogam a copa deles (Taça Rio, Troféu
// Inconfidência, Taça Farroupilha), semifinais e final pela mesma regra. Queda: o grupo dos 5º e
// 6º de cada grupo, em turno e returno, do zero (Grupo X, quadrangular), o playoff entre os quatro
// (Paranaense: 1º × 4º e 2º × 3º deles pela 1ª fase, em ida e volta; caem os dois perdedores), ou a
// pior campanha da 1ª fase entre os que não passaram. Empate no jogo único e no agregado vai aos pênaltis.
// `geral` é a classificação final como as federações a publicam (conferida nas de 2026): campeão,
// vice, semifinalistas pela campanha de todos os jogos; campeão e vice da copa dos eliminados e os
// semifinalistas dela pela campanha; a queda, na ordem do grupo da queda ou da campanha.
//   comp.fases = { quartas, semis, chaveSemis: 'grupo'|'campanha', final: 'unico'|'idaVolta'|'neutro',
//                  consolacao: { id, nome, semis, chave, final }, queda: { tipo: 'grupo'|'playoff'|'campanha', n, nome } }
function gruposCruzados(S) {
  const { T, chave, comp, prep, n } = S, f = comp.fases, c = f.consolacao;
  const C = (m, p, tipo, fase) => { const t = tipo === 'neutro' ? 'unico' : tipo;
    return confronto({ ...doConfronto(prep.reaisMM, fase, m, p, t), tipo: t, at: S.at, df: S.df, gols: tipo === 'neutro' ? prep.neutro : S.gols, rnd: S.rnd, T, registro: S.det?.fases, fase, mm: prep.mm }); };
  const porCampanha = lista => ordenar(T, lista, 'sorteio', chave);
  // a ordem de cada grupo na 1ª fase (antes de qualquer jogo do mata-mata entrar na campanha)
  const og = prep.grupos.map(g => ordenar(T, g, comp.desempate, chave)), pos = new Int8Array(n).fill(-1);
  og.forEach(o => o.forEach((i, k) => { pos[i] = k; }));
  if (S.det) S.det.grupos = og.map((o, k) => ({ nome: `Grupo ${comp.grupos[k].id}`, linhas: o.map(i => ({ i, P: T.P[i], J: T.J[i], V: T.V[i], SG: T.SG[i], GP: T.GP[i] })) }));
  // semifinais de um mata-mata de quatro: pela chave do grupo (os dois de cada grupo, na ordem das
  // quartas) ou pela campanha; em cada par, `melhor` é a melhor campanha
  const pares = (quatro, regra) => {
    if (regra === 'grupo') return [[quatro[0], quatro[1]], [quatro[2], quatro[3]]].map(par => porCampanha(par));
    const o = porCampanha(quatro); return [[o[0], o[3]], [o[1], o[2]]];
  };
  const quartas = og.flatMap(o => [C(o[0], o[3], f.quartas, 'quartas'), C(o[1], o[2], f.quartas, 'quartas')]);
  const sP = pares(quartas.map(q => q.vencedor), f.chaveSemis), cP = c ? pares(quartas.map(q => q.perdedor), c.chave) : null;
  const semis = sP.map(([m, p]) => C(m, p, f.semis, 'semis')), cSemis = c ? cP.map(([m, p]) => C(m, p, c.semis, `${c.id}-semis`)) : [];
  const [fa, fb] = porCampanha(semis.map(x => x.vencedor)), fin = C(fa, fb, f.final, 'final');
  const cFin = c ? (([m, p]) => C(m, p, c.final, `${c.id}-final`))(porCampanha(cSemis.map(x => x.vencedor))) : null;
  // a queda
  const fora = og.flatMap(o => o.slice(4)), q = f.queda || { tipo: 'campanha', n: 0 };
  let ordemQueda, cruzQueda = [];
  if (q.tipo === 'grupo') {
    const T2 = novaCampanha(n), ch2 = chaves(n, S.rndD), reg = S.det ? [] : null, base = S.rodadas;
    const jogos = turnoEReturno(fora).map(j => ({ c: j.casa, f: j.fora, r: base + j.rodada }));
    const RG = prep.reaisGrupos?.rebaixamento, fixos = RG ? jogos.map(j => RG.get(`${j.c}|${j.f}`) || null) : null;
    const rodadaReal = fixos ? Math.max(S.rodadaReal, ...jogos.filter((j, k) => fixos[k]).map(j => j.r)) : S.rodadaReal;
    // sem drift no grupo da queda (como no resto do mata-mata): a força segue a do fim da 1ª fase
    faseDeLiga({ n, jogos, fixos, at: S.at, df: S.df, gols: S.gols, sigma: 0, volta: 1, rodadaReal, rnd: S.rnd, T: T2, registro: reg });
    // a campanha de todos os jogos (a da classificação geral) soma também os do grupo da queda
    for (const i of fora) { T.P[i] += T2.P[i]; T.J[i] += T2.J[i]; T.V[i] += T2.V[i]; T.SG[i] += T2.SG[i]; T.GP[i] += T2.GP[i]; }
    ordemQueda = ordenar(T2, fora, comp.desempate, ch2);
    if (S.det) S.det.fases.push({ fase: 'rebaixamento', grupos: [{ ordem: ordemQueda, pts: ordemQueda.map(i => T2.P[i]), sg: ordemQueda.map(i => T2.SG[i]), jogos: reg }] });
    for (let i = 0; i < fora.length; i++) for (let j = i + 1; j < fora.length; j++) cruzQueda.push({ fase: 'rebaixamento', melhor: fora[i], pior: fora[j] });
  } else if (q.tipo === 'playoff') {
    const r = porCampanha(fora), po = [C(r[0], r[3], 'idaVolta', 'rebaixamento'), C(r[1], r[2], 'idaVolta', 'rebaixamento')];
    ordemQueda = [...porCampanha(po.map(x => x.vencedor)), ...porCampanha(po.map(x => x.perdedor))]; cruzQueda = po;
  } else ordemQueda = porCampanha(fora);
  const caem = q.n ? ordemQueda.slice(-q.n) : [];
  const geral = [fin.vencedor, fin.perdedor, ...porCampanha(semis.map(x => x.perdedor)), ...(c ? [cFin.vencedor, cFin.perdedor, ...porCampanha(cSemis.map(x => x.perdedor))] : porCampanha(quartas.map(x => x.perdedor))), ...ordemQueda];
  const ev = { semi: quartas.map(x => x.vencedor), final: [fa, fb], titulo: [fin.vencedor], vice: [fin.perdedor], rebaixado: caem };
  if (c) ev.consolacao = [cFin.vencedor];
  return { ev, cruz: [...quartas, ...semis, fin, ...cSemis, ...(cFin ? [cFin] : []), ...cruzQueda], geral, pos };
}
FORMATOS.gruposCruzados = gruposCruzados;

// Eventos que cada formato reporta além das zonas da tabela: [id, rótulo, tom].
export const EVENTOS = {
  pontosCorridos: [['titulo', 'Título', 'bom']],
  acessoComPlayoff: [['titulo', 'Título', 'bom'], ['acesso', 'Acesso', 'bom']],
  quadrangulares: [['acesso', 'Acesso', 'bom'], ['final', 'Final', 'bom'], ['titulo', 'Título', 'bom']],
  mataMata8: [['semi', 'Semi', 'bom'], ['final', 'Final', 'bom'], ['titulo', 'Título', 'bom'], ['vice', 'Vice', 'neutro'], ['acesso', 'Acesso', 'bom'], ['consolacao', 'Copa dos eliminados', 'neutro'], ['rebaixado', 'Queda', 'ruim']],
  turnoESemis: [['semi', 'Semi', 'bom'], ['final', 'Final', 'bom'], ['titulo', 'Título', 'bom'], ['vice', 'Vice', 'neutro'], ['terceiro', '3º lugar', 'neutro']],
  // `consolacao`: o título da copa dos eliminados nas quartas; o rótulo de cada estado vem de comp.fases.consolacao.nome
  gruposCruzados: [['semi', 'Semi', 'bom'], ['final', 'Final', 'bom'], ['titulo', 'Título', 'bom'], ['vice', 'Vice', 'neutro'], ['consolacao', 'Copa dos eliminados', 'neutro'], ['rebaixado', 'Queda', 'ruim']],
  serieD: [['fase3', '3ª fase', 'bom'], ['oitavas', 'Oitavas', 'bom'], ['quartas', 'Quartas', 'bom'], ['acesso', 'Acesso', 'bom'], ['semi', 'Semi', 'bom'], ['final', 'Final', 'bom'], ['titulo', 'Título', 'bom']],
  copaDoBrasil: [['fase2', '2ª fase', 'bom'], ['fase3', '3ª fase', 'bom'], ['fase4', '4ª fase', 'bom'], ['fase5', '5ª fase', 'bom'], ['oitavas', 'Oitavas', 'bom'], ['quartas', 'Quartas', 'bom'], ['semi', 'Semi', 'bom'], ['final', 'Final', 'bom'], ['titulo', 'Título', 'bom']],
  libertadores: [['fase2', 'Fase 2', 'bom'], ['fase3', 'Fase 3', 'bom'], ['grupos', 'Grupos', 'bom'], ['oitavas', 'Oitavas', 'bom'], ['quartas', 'Quartas', 'bom'], ['semi', 'Semi', 'bom'], ['final', 'Final', 'bom'], ['titulo', 'Título', 'bom'], ['sula', 'Desce à Sul-Americana', 'neutro']],
  sulAmericana: [['grupos', 'Grupos', 'bom'], ['playoff', 'Playoff', 'neutro'], ['oitavas', 'Oitavas', 'bom'], ['quartas', 'Quartas', 'bom'], ['semi', 'Semi', 'bom'], ['final', 'Final', 'bom'], ['titulo', 'Título', 'bom']],
  final: [['final', 'Final', 'bom'], ['titulo', 'Título', 'bom']]
};

// --------------------------------------------------------------------- uma temporada

// Uma temporada inteira da competição. `registrar` guarda jogo a jogo (para a tela "Uma
// temporada"); o Monte Carlo roda sem isso.
export function temporada(prep, rnd, rndD, registrar = false, extra = null) {
  if (prep.comp.tipo === 'copa') return COPAS[prep.comp.formato](prep, rnd, rndD, registrar, extra);
  const { comp, n } = prep, at = Float64Array.from(prep.at0), df = Float64Array.from(prep.df0);
  const T = novaCampanha(n), chave = chaves(n, rndD), det = registrar ? { liga: [], fases: [] } : null;
  let jogos = prep.jogos;
  if (!jogos) {
    const mandos = sortearMandos(prep.todos, prep.pares.map(p => [p.a, p.b]), rnd);
    jogos = mandos.map(([c, f], k) => ({ c, f, r: prep.pares[k].r }));
  }
  const base = { at0: prep.at0, df0: prep.df0 }; // para onde o drift volta, quando volta (cfg.volta < 1)
  const so = prep.semObj ? { ...prep.semObj, fl: new Uint8Array(n), conta: new Uint8Array(n), contra: new Uint8Array(n) } : null;
  const cur = prep.unico ? prep.unico.abrir() : null; // o sorteio único, na simulação conjunta do ano
  faseDeLiga({ n, jogos, fixos: prep.fixos, at, df, gols: prep.gols, sigma: prep.sigma, volta: prep.volta, base, rodadaReal: prep.rodadaReal, rnd, T, registro: det?.liga, so, dias: prep.diaDaRodada, cur });
  const ord = ordenar(T, prep.todos, comp.desempate, chave), ptsLiga = Int16Array.from(T.P);
  const liga = det ? ord.map(i => ({ i, P: T.P[i], J: T.J[i], V: T.V[i], SG: T.SG[i], GP: T.GP[i] })) : null;
  const r = FORMATOS[comp.formato]({ comp, prep, n, at, df, T, ord, chave, rnd, rndD, det, gols: prep.gols, sigma: prep.sigma, volta: prep.volta, base, rodadaReal: prep.rodadaReal, rodadas: prep.rodadas, cur });
  return { ord, pos: r.pos || null, ptsLiga, ev: r.ev, cruz: r.cruz, geral: r.geral || null, so, detalhe: det && { ...det, classificacao: prep.grupos ? [] : liga } };
}

// ---------------------------------------------------------------------- Monte Carlo

const pctl = (h, base, tam, total, q) => { const alvo = Math.floor(total * q); let acc = 0; for (let p = 0; p < tam; p++) { acc += h[base + p]; if (acc > alvo) return p; } return tam - 1; };

// N temporadas. Por time, em percentual: distribuição de posição na fase de liga, chance de
// cada zona da tabela e de cada evento do formato, pontos (média e percentis) e adversários
// prováveis em cada fase, com a chance de jogar a fase (`naFase`), base da leitura "se chegar
// à fase". `cortes`: os pontos de quem ficou na borda de cada zona; na zona
// de queda, os do último que se salva (o 16º da Série A), que é a conta que o torcedor faz.
export function simMC(comp, estado, { nS, seed = 2027, reais = [], cfg = CFG_MODELO } = {}) {
  const prep = preparar(comp, estado, cfg, reais), { n, times } = prep, nPos = prep.nPos, tam = 3 * prep.maxJogos + 1;
  const rnd = mulberry32(seed), rndD = mulberry32((seed ^ 0x5bd1e995) >>> 0);
  const posF = new Int32Array(n * nPos), hist = new Int32Array(n * tam), histPos = new Int32Array(nPos * tam), soma = new Float64Array(n), vezes = new Int32Array(n), ev = {}, adv = {}, naFase = {}, vistoNaFase = {};
  const soT = new Int32Array(n), soJ = new Int32Array(n), soC = new Int32Array(n); // sem objetivo: temporadas com ao menos um jogo, jogos, jogos contra
  for (let s = 0; s < nS; s++) {
    const R = temporada(prep, rnd, rndD);
    if (R.so) for (let i = 0; i < n; i++) { if (R.so.conta[i]) soT[i]++; soJ[i] += R.so.conta[i]; soC[i] += R.so.contra[i]; }
    // posição na tabela: a da liga, ou a do grupo (Série D, copas continentais; −1 = não jogou a fase)
    if (R.pos) { for (let i = 0; i < n; i++) { const q = R.pos[i]; if (q < 0) continue; const p = R.ptsLiga[i]; posF[i * nPos + q]++; hist[i * tam + p]++; histPos[q * tam + p]++; soma[i] += p; vezes[i]++; } }
    else if (R.ord) { for (let pos = 0; pos < n; pos++) { const i = R.ord[pos], p = R.ptsLiga[i]; posF[i * n + pos]++; hist[i * tam + p]++; histPos[pos * tam + p]++; soma[i] += p; vezes[i]++; } }
    for (const k in R.ev) { const c = (ev[k] ||= new Int32Array(n)); for (const i of R.ev[k]) c[i]++; }
    for (const x of R.cruz) {
      const m = (adv[x.fase] ||= new Int32Array(n * n)); m[x.melhor * n + x.pior]++; m[x.pior * n + x.melhor]++;
      // jogou a fase nesta temporada: conta uma vez só, mesmo com vários adversários (grupos)
      const c = (naFase[x.fase] ||= new Int32Array(n)), v = (vistoNaFase[x.fase] ||= new Int32Array(n));
      for (const i of [x.melhor, x.pior]) if (v[i] !== s + 1) { v[i] = s + 1; c[i]++; }
    }
  }
  const pc = v => v / nS * 100, total = (h, b) => { let t = 0; for (let p = 0; p < tam; p++) t += h[b + p]; return t; };
  const linhas = times.map((t, i) => {
    const pf = Array.from({ length: nPos }, (_, p) => pc(posF[i * nPos + p])), v = vezes[i];
    return {
      time: t, pts: v ? soma[i] / v : 0, p10: v ? pctl(hist, i * tam, tam, v, 0.1) : 0, p50: v ? pctl(hist, i * tam, tam, v, 0.5) : 0, p90: v ? pctl(hist, i * tam, tam, v, 0.9) : 0, posF: pf,
      zonas: Object.fromEntries(comp.zonas.map(z => [z.id, pf.slice(z.de - 1, z.ate).reduce((a, b) => a + b, 0)])),
      ev: Object.fromEntries(Object.entries(ev).map(([k, c]) => [k, pc(c[i])])),
      ...(prep.semObj ? { semObj: { temporadas: pc(soT[i]), jogos: soJ[i] / nS, contra: soC[i] / nS } } : {}),
      adv: Object.fromEntries(Object.entries(adv).map(([fase, m]) => [fase, times.map((o, j) => [o, pc(m[i * n + j])]).filter(x => x[1] > 0).sort((a, b) => b[1] - a[1])])),
      naFase: Object.fromEntries(Object.entries(naFase).filter(([, c]) => c[i] > 0).map(([fase, c]) => [fase, pc(c[i])]))
    };
  });
  // ordem da lista: pontos esperados na fase de liga; nas copas, quem vai mais longe
  if (comp.tipo === 'copa') { const escada = EVENTOS[comp.formato].map(e => e[0]).filter(k => k !== 'sula').reverse(); linhas.sort((a, b) => { for (const k of escada) { const d = (b.ev[k] || 0) - (a.ev[k] || 0); if (d) return d; } return 0; }); }
  else linhas.sort((a, b) => b.pts - a.pts);
  const cortes = comp.zonas.map(z => { const pos = z.tom === 'ruim' ? z.de - 1 : z.ate, b = (pos - 1) * tam, tt = total(histPos, b); return { zona: z.id, pos, p10: pctl(histPos, b, tam, tt, 0.1), p50: pctl(histPos, b, tam, tt, 0.5), p90: pctl(histPos, b, tam, tt, 0.9) }; });
  return { id: comp.id, nS, seed, mandoSorteado: !prep.jogos, tabelaOficial: !!comp.tabela, jogosRealizados: prep.fixos ? prep.fixos.filter(Boolean).length : 0, linhas, cortes };
}

// Uma temporada só, com a semente dada, em nomes (para a tela).
export function umaTemporada(comp, estado, seed, { reais = [], cfg = CFG_MODELO } = {}) {
  const prep = preparar(comp, estado, cfg, reais), R = temporada(prep, mulberry32(seed), mulberry32((seed ^ 0x5bd1e995) >>> 0), true), t = prep.times, d = R.detalhe;
  const jogo = j => ({ casa: t[j.c], fora: t[j.f], rodada: j.r, gc: j.gc, gf: j.gf, real: j.real, ...(j.so ? { semObjetivo: t[j.so === 1 ? j.c : j.f] } : {}) });
  const conf = c => ({ fase: c.fase, melhor: t[c.melhor], pior: t[c.pior], jogos: c.jogos.map(jogo), penaltis: c.penaltis, vencedor: t[c.vencedor] });
  const linha = l => ({ time: t[l.i], P: l.P, J: l.J, V: l.V, SG: l.SG, GP: l.GP });
  const fases = d.fases.map(f => (f.grupos
    ? { fase: f.fase, grupos: f.grupos.map(g => ({ linhas: g.ordem.map((i, k) => ({ time: t[i], P: g.pts[k], SG: g.sg[k] })), jogos: g.jogos.map(jogo) })) }
    : conf(f)));
  return {
    classificacao: (d.classificacao || []).map(linha),
    grupos: d.grupos ? d.grupos.map(g => ({ nome: g.nome, linhas: g.linhas.map(linha) })) : null,
    jogos: d.liga.map(jogo), fases,
    eventos: Object.fromEntries(Object.entries(R.ev).map(([k, v]) => [k, v.map(i => t[i])])),
    mandoSorteado: !prep.jogos
  };
}

// Os jogos da tabela com a chance de cada resultado, pela força de agora (sem drift). Nas
// decisões (Supercopa, Recopa), o jogo em campo neutro divide os gols ao meio.
export function jogosComChances(comp, estado, { reais = [], cfg = CFG_MODELO } = {}) {
  const prep = preparar(comp, estado, cfg, reais);
  if (!comp.tabela) return [];
  // ida e volta (engine/mataMata.mjs): a ida com os gols × idaGols, em blocos com o elástico; a volta pelos blocos, com o
  // agregado da ida real ou, sem ela, de todas as idas possíveis
  const mm = prep.mm, par = mm ? paresIdaVolta(comp, prep.jogos) : {}, chanceDe = (j, k) => {
    const g = j.neutro ? prep.neutro : prep.gols, x = par[k];
    if (!x) return probsDoJogo(prep.at0, prep.df0, j.c, j.f, g);
    if (x.tipo === 'ida') { const { lC, lF } = lambdas(prep.at0, prep.df0, j.c, j.f, g), f = fatorDaIda(mm); return { lC: lC * f, lF: lF * f, ...chancesDaIda(lC, lF, mm) }; }
    const { lC, lF } = lambdas(prep.at0, prep.df0, j.c, j.f, g), fi = prep.fixos && prep.fixos[x.ida], ji = prep.jogos[x.ida];
    const v = fi ? fi[1] - fi[0] : (() => { const l = lambdas(prep.at0, prep.df0, ji.c, ji.f, g); return vantagemDaIda(l.lC, l.lF, mm); })();
    const d = distribuicaoVolta(lC, lF, v, mm);
    return { lC, lF, pH: d.pH, pD: d.pD, pA: d.pA };
  };
  return prep.jogos.map((j, k) => {
    const p = chanceDe(j, k), fx = prep.fixos && prep.fixos[k];
    return { casa: prep.times[j.c], fora: prep.times[j.f], rodada: j.r, data: j.data, ...(j.hora ? { hora: j.hora } : {}), ...(j.neutro ? { neutro: true } : {}), ...(j.nome ? { nome: j.nome } : {}), ...(j.fase ? { fase: j.fase } : {}), pH: p.pH, pD: p.pD, pA: p.pA, lC: p.lC, lF: p.lF, placar: fx || null };
  });
}

// Chance de um jogo qualquer entre dois clubes da competição (para "todo par joga em cada casa").
export function chanceDoJogo(comp, estado, casa, fora, cfg = CFG_MODELO) {
  const prep = preparar(comp, estado, cfg);
  return probsDoJogo(prep.at0, prep.df0, prep.idx[casa], prep.idx[fora], prep.gols);
}

// Chances de um clube contra cada adversário, em casa e fora, com uma preparação só.
export function chancesDoClube(comp, estado, clube, adversarios, cfg = CFG_MODELO) {
  const prep = preparar(comp, estado, cfg), i = prep.idx[clube];
  return adversarios.map(t => { const j = prep.idx[t], c = probsDoJogo(prep.at0, prep.df0, i, j, prep.gols), f = probsDoJogo(prep.at0, prep.df0, j, i, prep.gols); return { t, casa: [c.pH * 100, c.pD * 100, c.pA * 100], fora: [f.pA * 100, f.pD * 100, f.pH * 100] }; });
}
