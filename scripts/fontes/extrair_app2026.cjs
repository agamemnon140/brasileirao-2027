// Tira do app de 2026 (index.html do brasileiro-2026) as projeções de 2027 que ele já calcula:
// os 96 clubes e os 16 grupos da Série D e os participantes da Copa do Brasil.
//
//   node scripts/fontes/extrair_app2026.cjs /caminho/do/brasileiro-2026
//
// Grava data/2027/fontes/serie_d_projetada.json e copa_do_brasil_projetada.json. O app de
// 2026 é a fonte: a alocação das 96 vagas (build2027Alloc), os grupos projetados por
// geografia (sorteio2027) e a composição da Copa do Brasil (buildCB2027) são dele, sem
// alteração; aqui só se roda o pipeline no Node, como os harnesses de lá fazem, com o
// results.json do repositório aplicado. Nada disso é a lista oficial da CBF.
const fs = require('fs'), path = require('path');
const REPO = process.argv[2];
if (!REPO || !fs.existsSync(path.join(REPO, 'index.html'))) { console.error('uso: node scripts/fontes/extrair_app2026.cjs /caminho/do/brasileiro-2026'); process.exit(1); }
const { loadEngine } = require(path.join(REPO, 'scripts', 'engine.cjs'));
const NS = parseInt(process.env.NS || '1500', 10), RAIZ = path.join(__dirname, '..', '..');
const E = loadEngine(['DEFAULT_CFG', 'simMC', 'simMC_D', 'simMC_CB', 'parseTab', 'buildRNC', 'buildCB2027', 'build2027Alloc', 'sorteio2027', 'mergeRes',
  'applyQuadCAuto', 'applySdKoAuto', 'applyPoBAuto', 'applyCbAuto', 'CB27_UF', 'SD_TIMES', 'SD_INFO', 'SD27_CFG', 'EST_QUOTA_2027',
  'EST_FILA_2027', 'EST_QUOTA_2027', 'CB27_REG', 'CB27_NAC_D', 'RNC_2026', 'rncOf', 'rncHistSerie', 'rncHistCB', 'rncEsp', 'ufOfTeam',
  'SA_RANKING', 'SA_TAB', 'SA_NM', 'SA_DATES', 'SA_RES', 'SB_RANKING', 'SB_TAB', 'SB_NM', 'SB_DATES', 'SB_RES', 'SC_RANKING', 'SC_TAB', 'SC_NM', 'SC_DATES', 'SC_RES']);
const results = JSON.parse(fs.readFileSync(path.join(REPO, 'results.json'), 'utf8'));
E.applyCbAuto(results.cb || []); E.applyPoBAuto(results.po_b || []); E.applySdKoAuto(results.ko_d || []); E.applyQuadCAuto(results.quad_c || []);
const RL = k => (results.results || []).filter(r => r && r.serie === k).map(r => ({ c: r.casa, f: r.fora, gc: +r.gc, gf: +r.gf, r: +r.rodada }));
(async () => {
// O results.json do app parou na rodada 37 da Série A (01/12). Os jogos que faltam entram
// aqui, em memória, dos mesmos dados da CBF que este repositório usa (data/cbf/A/2026.json):
// com a tabela completa o app resolve sozinho quem está na Série A de 2027.
const { carregarBrasil } = await import('../../eval/lib/dados.mjs'), { NOMES } = await import('../compor2027.mjs');
const temA = new Set(RL('A').map(g => g.c + '|' + g.f)), base = new Set(E.SA_RES.map ? E.SA_RES.map(g => g.c + '|' + g.f) : []);
const faltam = carregarBrasil().jogos.filter(g => g.comp === 'A' && g.ano === 2026 && g.liga && g.gc !== null)
  .map(g => ({ c: NOMES[g.casa], f: NOMES[g.fora], gc: g.gc, gf: g.gf, r: g.rodada })).filter(g => !temA.has(g.c + '|' + g.f) && !base.has(g.c + '|' + g.f));
if (faltam.some(g => !g.c || !g.f)) throw new Error('jogo da Série A de 2026 com clube sem nome em NOMES');
const res = { A: E.mergeRes(E.SA_RES, [...RL('A'), ...faltam]), B: E.mergeRes(E.SB_RES, RL('B')), C: E.mergeRes(E.SC_RES, RL('C')) };
const cfg = { ...E.DEFAULT_CFG, drift: 15 }, dash = {};
const t0 = Date.now();
for (const [k, rk, tab, nm, dt] of [['A', 'SA_RANKING', 'SA_TAB', 'SA_NM', 'SA_DATES'], ['B', 'SB_RANKING', 'SB_TAB', 'SB_NM', 'SB_DATES'], ['C', 'SC_RANKING', 'SC_TAB', 'SC_NM', 'SC_DATES']])
  dash[k] = E.simMC(Object.keys(E[rk]), E[rk], E.parseTab(E[tab], E[nm], E[dt]), res[k], cfg, k, NS, 'conservador', false);
dash.D = E.simMC_D(cfg, NS, 'conservador', false);
dash.CB = E.simMC_CB(cfg, NS, 'conservador', false, {}, {});
const rnc = E.buildRNC(dash);
const a = E.build2027Alloc(dash.D, dash.C, rnc, null);
const so = E.sorteio2027(a);
const cb = E.buildCB2027(dash, rnc, res.A, res.B);
const versao = (fs.readFileSync(path.join(REPO, 'index.html'), 'utf8').match(/v4\.\d+[a-z]?/g) || []).sort((x, y) => parseFloat(y.slice(1)) - parseFloat(x.slice(1)))[0] || '?';
const origem = { app: 'brasileiro-2026 ' + versao, resultadosAte: results.updated_at, jogosDaSerieAAcrescentados: faltam.length, sorteios: NS };
const jogouD = new Set(E.SD_TIMES);
const serieD = {
  _obs: 'Gerado por scripts/fontes/extrair_app2026.cjs; não editar. Projeção do app de 2026 para a Série D de 2027: os 96 clubes (regra de alocação do regulamento) e os 16 grupos montados por geografia. NÃO é a lista nem o sorteio da CBF, que saem perto de março. `p` é a chance de o clube estar na Série D de 2027 segundo o app (100 = vaga certa).',
  origem,
  grupos: so.grupos.map((g, i) => ({ id: 'A' + (i + 1), regiao: g.label.split('·')[1], times: g.slots.map(c => ({ nome: c.n, uf: c.u, p: c.p, jogouD2026: c.n ? jogouD.has(c.n) : false })) })),
  bolha: a.bolha.map(b => ({ nome: b.n, uf: b.u, posicaoNoRanking: b.pos }))
};
const copa = {
  _obs: 'Gerado por scripts/fontes/extrair_app2026.cjs; não editar. Projeção do app de 2026 para os participantes da Copa do Brasil de 2027. `p` é a chance de o clube estar na Copa segundo o app; `via` diz por onde. NÃO é a lista da CBF.',
  origem,
  clubes: cb.clubes.map(c => ({ nome: c.n, uf: c.uf, p: c.p, pSerieA: c.pA27, pCriterio2: c.pC2, pEstadual: c.pEst, p2aFase: c.p2a, via: c.via })),
  criterio2: cb.c2,
  // vagas de estado que ainda dependem de uma copa estadual sem campeão nos dados do app
  vagasAbertas: cb.ufs.flatMap(u => { const donos = cb.clubes.filter(c => c.uf === u.u && c.pEst >= 99.95).length, faltam = u.vagas - donos, pend = (u.copas || []).filter(c => c.st === 'pend');
    return Array.from({ length: faltam }, (_, i) => ({ uf: u.u, copa: pend[i] ? pend[i].nome : null, data: pend[i] ? pend[i].dt || null : null, candidatos: pend[i] ? pend[i].cand || [] : [] })); })
};
fs.writeFileSync(path.join(RAIZ, 'data/2027/fontes/serie_d_projetada.json'), JSON.stringify(serieD, null, 1) + '\n');
fs.writeFileSync(path.join(RAIZ, 'data/2027/fontes/copa_do_brasil_projetada.json'), JSON.stringify(copa, null, 1) + '\n');
// Base para a visão de 2028: as filas e as ordens de 2026 que decidem vagas (Série D e Copa
// do Brasil) e os pontos do Ranking Nacional de Clubes que seguem valendo em 2028.
const p26De = {}; // pontos de 2026 de quem não está no RNC 2026 (estreante em competição nacional)
for (const [k, serie] of [['A', 'A'], ['B', 'B'], ['C', 'C'], ['D', 'D']]) for (const p of dash[k].probs) { const pos = k === 'D' ? p.posGe : p.posF; if (pos) p26De[p.time] = (p26De[p.time] || 0) + E.rncEsp(E.rncHistSerie(pos, serie)); }
for (const p of dash.CB.probs) p26De[p.time] = (p26De[p.time] || 0) + E.rncEsp(E.rncHistCB(p));
const noRanking = new Set(rnc.clubes.filter(c => c.app).map(c => c.app));
const base2028 = {
  _obs: 'Gerado por scripts/fontes/extrair_app2026.cjs; não editar. O que o app de 2026 sabe e a visão de 2028 reaproveita: a fila de cada federação para as vagas da Série D (EST_FILA_2027) e as cotas (EST_QUOTA_2027); a classificação geral de cada estadual de 2026, as copas estaduais e as copas regionais que dão vaga na Copa do Brasil (CB27_UF, CB27_REG); e o Ranking Nacional de Clubes (RNC 2026 oficial, a soma s5 dos pontos de 2021 a 2025 e os pontos de 2026, p26, que saem dos resultados de 2026). Clube fora do RNC 2026 entra só com p26, e sem os pontos de Copa do Brasil de quem caiu antes da 5ª fase.',
  origem,
  serieD: { cotas: E.EST_QUOTA_2027, fila: Object.fromEntries(Object.entries(E.EST_FILA_2027).map(([u, f]) => [u, f.map(e => e.n || null)])),
    // em São Paulo a quarta vaga é da Copa Paulista; as outras saem da classificação do Paulistão
    copaPaulista: E.EST_FILA_2027.SP.filter(e => /Copa Paulista/.test(e.via)).map(e => e.n) },
  copaDoBrasil: {
    regionais: E.CB27_REG.map(r => ({ nome: r.k.replace(/ 2026$/, ''), ordem: r.ordem, ufs: r.uf })),
    ufs: Object.fromEntries(Object.entries(E.CB27_UF).map(([u, U]) => [u, { estadual: { nome: U.est.comp.replace(/ 2026.*$/, ''), vagas: U.est.vagas, ordem: U.est.ordem },
      copas: U.copas.map(c => ({ nome: c.nome.replace(/ 2026$/, ''), vagas: c.vagas, decidida: c.st === 'ok', ordem: [c.dono].concat(c.ordem || []).filter(Boolean) })) }]))
  },
  ranking: rnc.clubes.map(c => ({ nome: c.app || c.n, uf: c.u, rnc26: c.rnc26, s5: c.s5, p26: +c.p26.toFixed(2) }))
    .concat(Object.entries(p26De).filter(([t]) => !noRanking.has(t) && !E.rncOf(t)).map(([t, v]) => ({ nome: t, uf: E.ufOfTeam(t), rnc26: 0, s5: 0, p26: +v.toFixed(2) })))
};
fs.writeFileSync(path.join(RAIZ, 'data/2027/fontes/base_2028.json'), JSON.stringify(base2028, null, 1) + '\n');
console.log('Base de 2028:', base2028.ranking.length, 'clubes no ranking,', Object.values(base2028.serieD.fila).flat().length, 'nomes nas filas da Série D');
console.log('Série D:', serieD.grupos.flatMap(g => g.times).filter(t => t.nome).length, 'clubes com nome,', serieD.grupos.flatMap(g => g.times).filter(t => !t.nome).length, 'vaga(s) em aberto');
console.log('Copa do Brasil:', copa.clubes.filter(c => c.p >= 99.95).length, 'certos de', copa.clubes.length, 'listados');
})().catch(e => { console.error(e); process.exit(1); });
