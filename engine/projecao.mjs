// A projeção de 2027: das entradas (dados em data/2027) ao que a tela mostra.
//
// Funções puras, sem Node nem navegador. A Action chama `projetar` com 20 mil temporadas e
// publica o resultado (docs/DECISOES.md, 12); o navegador chama a MESMA função só no "e se"
// (placar digitado ou ajuste alterado), para a competição aberta.
import { CFG_MODELO } from './config.mjs';
import { montarEstado, simMC, jogosComChances, EVENTOS } from './competicoes.mjs';

export const N_SIMS = 20000, N_SIMS_NAVEGADOR = 10000, SEMENTE_RNG = 2027;

// Ajustes que a tela expõe (decisão 5): preset de aprendizado, drift e a volta do drift à força
// de partida. `volta: null` é o publicado (a de cada clube: engine/forma.mjs); 1 solta todos e
// 0,95 prende todos. Tudo o mais é fixo.
export const AJUSTES_PADRAO = { preset: CFG_MODELO.defaultAlpha, drift: CFG_MODELO.drift, volta: CFG_MODELO.volta, semObj: true, mataMata: true };
export const VOLTAS = [null, 1, 0.95];
export const mesmoModelo = (a, b = AJUSTES_PADRAO) => a.preset === b.preset && a.drift === b.drift && (a.volta ?? null) === (b.volta ?? null) && (a.semObj !== false) === (b.semObj !== false) && (a.mataMata !== false) === (b.mataMata !== false);
export const cfgDe = (ajustes = AJUSTES_PADRAO) => ({ ...CFG_MODELO, defaultAlpha: ajustes.preset, drift: ajustes.drift, volta: ajustes.volta ?? CFG_MODELO.volta, semObj: ajustes.semObj === false ? false : null, mataMata: ajustes.mataMata === false ? false : null });

// entradas: { clubes, parametros, competicoes, resultados } como estão em data/2027.
export const comNumeros = competicoes => competicoes.filter(c => !c.aguardando);

const c2 = x => +x.toFixed(2);
const arredondar = r => ({
  ...r,
  linhas: r.linhas.map(l => ({ time: l.time, pts: c2(l.pts), p10: l.p10, p50: l.p50, p90: l.p90, posF: l.posF.map(c2),
    zonas: Object.fromEntries(Object.entries(l.zonas).map(([k, v]) => [k, c2(v)])), ev: Object.fromEntries(Object.entries(l.ev).map(([k, v]) => [k, c2(v)])),
    ...(l.semObj ? { semObj: { temporadas: c2(l.semObj.temporadas), jogos: c2(l.semObj.jogos), contra: c2(l.semObj.contra) } } : {}),
    adv: Object.fromEntries(Object.entries(l.adv).map(([f, lista]) => [f, lista.slice(0, 8).map(([t, p]) => [t, c2(p)])])),
    naFase: Object.fromEntries(Object.entries(l.naFase || {}).map(([f, p]) => [f, c2(p)])) }))
});

// Estado do modelo com as entradas dadas (e, no "e se", os placares digitados).
export function estadoDe(entradas, { extras = [], ajustes = AJUSTES_PADRAO } = {}) {
  return montarEstado({ clubes: entradas.clubes, P: entradas.parametros, comps: comNumeros(entradas.competicoes), resultados: entradas.resultados, extras, cfg: cfgDe(ajustes) });
}

// Placares de uma competição (reais e digitados), no formato que a simulação espera.
const placaresDe = (id, entradas, extras) => [...entradas.resultados, ...extras].filter(g => g.comp === id);

// Projeção de UMA competição. `estado` pode vir pronto (várias competições, um replay só).
export function projetarCompeticao(entradas, id, { nS = N_SIMS, seed = SEMENTE_RNG, extras = [], ajustes = AJUSTES_PADRAO, estado = null } = {}) {
  const comp = entradas.competicoes.find(c => c.id === id), cfg = cfgDe(ajustes);
  if (!comp || comp.aguardando) throw new Error(`projeção: ${id} não tem números`);
  const e = estado || estadoDe(entradas, { extras, ajustes }), reais = placaresDe(id, entradas, extras);
  return { ...arredondar(simMC(comp, e, { nS, seed, reais, cfg })), jogos: jogosComChances(comp, e, { reais, cfg }).map(j => ({ ...j, pH: c2(j.pH * 100), pD: c2(j.pD * 100), pA: c2(j.pA * 100), lC: c2(j.lC), lF: c2(j.lF) })) };
}

// Todas as competições com números, mais a força de cada clube (de partida e de agora).
export function projetar(entradas, { nS = N_SIMS, seed = SEMENTE_RNG, extras = [], ajustes = AJUSTES_PADRAO } = {}) {
  const estado = estadoDe(entradas, { extras, ajustes }), competicoes = {};
  for (const comp of comNumeros(entradas.competicoes)) competicoes[comp.id] = projetarCompeticao(entradas, comp.id, { nS, seed, extras, ajustes, estado });
  const forca = Object.fromEntries(Object.keys(entradas.clubes).map(t => [t, { rho: +estado.partida[t].rho.toFixed(4), pecas: estado.partida[t].pecas.map(([r, v]) => [r, +v.toFixed(4)]), atk: +estado.forca.atk[t].toFixed(4), def: +estado.forca.def[t].toFixed(4) }]));
  return { nS, seed, ajustes, competicoes, forca };
}

// ----------------------------------------------------------------------- colunas

// As colunas da tabela de chances de uma competição: zonas da tabela e eventos do formato,
// na ordem de `comp.colunas`. Cada uma: { id, rotulo, tom, de: 'zonas' | 'ev' }.
export function colunasDe(comp) {
  const zonas = Object.fromEntries(comp.zonas.map(z => [z.id, { id: z.id, rotulo: z.rotulo, tom: z.tom, de: 'zonas' }]));
  // a copa dos eliminados de cada estadual tem nome próprio (Taça Rio, Troféu Inconfidência, Taça Farroupilha)
  const evs = Object.fromEntries(EVENTOS[comp.formato].map(([id, rotulo, tom]) => [id, { id, rotulo: (id === 'consolacao' && comp.fases?.consolacao?.nome) || rotulo, tom, de: 'ev' }]));
  // a zona da tabela na frente do evento de mesmo nome: a queda do Paulistão é zona; a do Goiano, evento
  return comp.colunas.map(id => { const c = zonas[id] || evs[id]; if (!c) throw new Error(`${comp.id}: coluna ${id} não é zona nem evento`); return c; });
}
export const valorDe = (linha, col) => linha[col.de][col.id] ?? 0;

// ----------------------------------------------------------------------- 2028

// Em que série cada clube joga em 2028, pelas chances de 2027 (decisão 20). Premissa: as
// regras de acesso e descenso de 2027 valem para 2028. A Série C de 2028 tem 28 clubes, seis
// deles vindos da Série D. Quem joga a Série D de 2027 e não sobe não tem vaga garantida na
// de 2028 (ela vem do estadual, das copas e do ranking), então a lista da Série D de 2028 só
// tem os dois que caem da Série C.
//   devolve { clubes: { nome: { de: série de 2027, A, B, C, D, caminhos: [[rótulo, %]] } }, series: { A: [...nomes por chance], ... }, vagasSemDono: { C: 6, D: ... } }
export function composicao2028(entradas, projecao) {
  const P = id => Object.fromEntries((projecao.competicoes[id]?.linhas || []).map(l => [l.time, l])), out = {};
  const pA = P('A'), pB = P('B'), pC = P('C');
  for (const [t, l] of Object.entries(pA)) { const cai = l.zonas.rebaixado; out[t] = { de: 'A', A: 100 - cai, B: cai, C: 0, D: 0, caminhos: [['permanece na Série A', 100 - cai], ['cai para a Série B', cai]] }; }
  for (const [t, l] of Object.entries(pB)) { const sobe = l.ev.acesso, direto = l.zonas.direto, cai = l.zonas.rebaixado;
    out[t] = { de: 'B', A: sobe, B: 100 - sobe - cai, C: cai, D: 0, caminhos: [['sobe direto (1º ou 2º)', direto], ['sobe pelo playoff', sobe - direto], ['permanece na Série B', 100 - sobe - cai], ['cai para a Série C', cai]] }; }
  for (const [t, l] of Object.entries(pC)) { const sobe = l.ev.acesso, cai = l.zonas.rebaixado;
    out[t] = { de: 'C', A: 0, B: sobe, C: 100 - sobe - cai, D: cai, caminhos: [['sobe pelo quadrangular', sobe], ['permanece na Série C', 100 - sobe - cai], ['cai para a Série D', cai]] }; }
  for (const [t, l] of Object.entries(P('D'))) { const sobe = l.ev.acesso; if (entradas.clubes[t]?.vaga) continue;
    out[t] = { de: 'D', A: 0, B: 0, C: sobe, D: 0, caminhos: [['sobe da Série D', sobe], ['não sobe: a vaga na Série D de 2028 depende do estadual', 100 - sobe]] }; }
  for (const c of Object.values(out)) { for (const k of 'ABCD') c[k] = c2(Math.max(0, c[k])); c.caminhos = c.caminhos.map(([r, v]) => [r, c2(Math.max(0, v))]).filter(x => x[1] > 0); }
  const series = Object.fromEntries([...'ABCD'].map(s => [s, Object.keys(out).filter(t => out[t][s] > 0).sort((a, b) => out[b][s] - out[a][s])]));
  const tamanho = { A: 20, B: 20, C: 28, D: 96 }, esperado = Object.fromEntries([...'ABCD'].map(s => [s, c2(Object.values(out).reduce((a, c) => a + c[s], 0) / 100)]));
  // vagas que a soma das chances não cobre: na C, as seis da Série D enquanto ela não tiver números
  const temD = !!projecao.competicoes.D;
  return { clubes: out, series, tamanho, esperado, semDono: { C: temD ? 0 : 6, D: tamanho.D - 2 }, temD };
}

// ----------------------------------------------------------------------- arquivo

// Uma linha do arquivo de previsões: o que o modelo dizia de uma competição num momento.
export function registroDe(comp, r, { quando, impressao, ajustes = AJUSTES_PADRAO }) {
  return {
    v: 2, quando, competicao: comp.id, ano: comp.ano,
    tipo: r.jogosRealizados ? 'rodada' : comp.tabela ? 'tabela' : 'pre-tabela', jogosRealizados: r.jogosRealizados, tabelaOficial: !!comp.tabela,
    config: { partida: 'regra do fechamento de 03/12/2026; na Série A, bônus de Flamengo e Palmeiras no lugar do G4 de quatro anos (14/12/2026); desde 15/12/2026, W: um ajuste só com os quatro estaduais, o sem série com o degrau da Série D, sem degrau paulista nem do estadual, e o desconto da Série A nos estaduais como premissa' + (comp.gols?.metadeDoEstado !== undefined ? '; dentro do estadual, o efeito do estado inteiro para a Série D e o sem série (IE4, 15/12/2026)' : '') + (comp.altitude ? '; degraus dos países na escala do G4 e força própria de cada estrangeiro pelo ranking da Conmebol (14/12/2026)' : '') + (comp.degrauForaBrArg ? `; na Libertadores, ${String(comp.degrauForaBrArg).replace('.', ',')} para os de fora do Brasil e da Argentina (14/12/2026)` : ''), gols: comp.gols, preset: ajustes.preset, drift: ajustes.drift, volta: ajustes.volta ?? (comp.tipo === 'liga' ? comp.volta ?? 1 : 'por clube'), ...(comp.semObjetivo ? { semObjetivo: ajustes.semObj === false ? null : comp.semObjetivo } : {}), ...(comp.potes ? { potes: comp.potes.fonte } : {}), formato: comp.formato, fases: comp.fases || null, premissas: comp.premissas, mataMata: ajustes.mataMata === false ? 'desligado' : 'ida com os gols × 0,904; nos dois jogos, o elástico de quem está atrás no placar do confronto (14/12/2026)' },
    nS: r.nS, rng: `mulberry32(${r.seed})`, entradas: impressao,
    times: Object.fromEntries(r.linhas.map(l => [l.time, { pts: l.pts, zonas: l.zonas, ev: l.ev, posF: l.posF }]))
  };
}

// Linhas antigas (v1, do paulistao-2027) lidas no formato de hoje. O arquivo em si não muda.
export function normalizarRegistro(x) {
  if (x.v !== 1) return x;
  const times = Object.fromEntries(Object.entries(x.times).map(([t, p]) => [t, { pts: p.mediaPts, zonas: { classificado: p.classificado, rebaixado: p.rebaixado }, ev: { semi: p.semi, final: p.final, titulo: p.titulo, vice: p.vice, ...(p.acesso === undefined ? {} : { acesso: p.acesso }) }, posF: p.posF }]));
  return { ...x, times };
}

// Variação desde a previsão anterior da mesma competição (decisão 16): pontos percentuais em
// cada coluna, por time. `anterior` é a penúltima linha do arquivo, já normalizada.
export function variacao(atual, anterior, colunas) {
  if (!anterior) return null;
  const out = {};
  for (const l of atual.linhas) { const a = anterior.times[l.time]; if (!a) continue; out[l.time] = Object.fromEntries(colunas.map(c => [c.id, a[c.de]?.[c.id] === undefined ? null : c2(valorDe(l, c) - a[c.de][c.id])])); }
  return { desde: anterior.quando, porTime: out };
}
