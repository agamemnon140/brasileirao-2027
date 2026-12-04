// Tira do app de 2026 (index.html do brasileiro-2026) as projeções de 2027 que ele já calcula:
// os 96 clubes e os 16 grupos da Série D e os participantes da Copa do Brasil.
//
//   node scripts/fontes/extrair_app2026.cjs /caminho/do/brasileiro-2026
//
//   node scripts/fontes/extrair_app2026.cjs /caminho/do/brasileiro-2026 --so-rnc   (só o RNC publicado e a final da Copa)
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

// O RNC 2026 como a CBF publicou (o app de 2026 guarda a transcrição do PDF) e a chance de
// título de cada finalista da Copa do Brasil de 2026 pelo modelo do app. Servem à
// reconstrução do ranking ano a ano (scripts/fontes/ranking_ano_a_ano.mjs). `--so-rnc` grava
// só estes dois arquivos, sem refazer as listas projetadas da Série D e da Copa do Brasil.
function gravarRnc() {
  const publicado = {
    _obs: 'Gerado por scripts/fontes/extrair_app2026.cjs; não editar. Ranking Nacional de Clubes de 2026 como a CBF publicou em 23/12/2025, transcrito no app de 2026 (RNC_2026). `pontos` e `pos` são os publicados (a CBF repete a posição no empate). `soma5` não é publicada: é a soma simples dos pontos de 2021 a 2025 que o app de 2026 reconstruiu em agosto de 2026 a partir das classificações finais, e serve aqui de segunda conferência.',
    fonte: 'https://stcbfsiteprdimgbrs.blob.core.windows.net/img-site/cdn/RNC_Ranking_Nacional_dos_Clubes_2026_27e24418e7.pdf',
    publicadoEm: '2025-12-23',
    clubes: E.RNC_2026.map(r => ({ pos: r.pos, nome: r.n, uf: r.u, pontos: r.p, soma5: r.s5 })),
  };
  fs.writeFileSync(path.join(RAIZ, 'data/2027/fontes/rnc_2026_publicado.json'), JSON.stringify(publicado, null, 1) + '\n');
  const cb = E.simMC_CB({ ...E.DEFAULT_CFG, drift: 15 }, parseInt(process.env.NS_FINAL || '20000', 10), 'conservador', false, {}, {});
  const finalistas = cb.probs.filter(p => p.fin > 99.95).map(p => ({ nome: p.time, pTitulo: +(p.ch / 100).toFixed(2) }));
  const final = {
    _obs: 'Gerado por scripts/fontes/extrair_app2026.cjs; não editar. Final da Copa do Brasil de 2026 (jogo único em 06/12/2026, em Brasília), ainda sem resultado nos dados. `pTitulo` é a chance de título de cada finalista pelo modelo do app de 2026. Vale enquanto data/cbf/CB/2026.json não trouxer o placar: aí o campeão soma 600 pontos no ranking, o vice 480, e este arquivo deixa de ser lido.',
    origem: { app: 'brasileiro-2026', resultadosAte: results.updated_at || results.updatedAt || null, sorteios: parseInt(process.env.NS_FINAL || '20000', 10) },
    finalistas,
  };
  fs.writeFileSync(path.join(RAIZ, 'data/2027/fontes/final_copa_do_brasil_2026.json'), JSON.stringify(final, null, 1) + '\n');
  console.log('RNC 2026 publicado:', publicado.clubes.length, 'clubes · final da Copa do Brasil de 2026:', finalistas.map(f => `${f.nome} ${f.pTitulo}`).join(' × ') || 'sem finalistas certos');
}
gravarRnc();
if (process.argv.includes('--so-rnc')) process.exit(0);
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
const base2028 = {
  _obs: 'Gerado por scripts/fontes/extrair_app2026.cjs; não editar. O que o app de 2026 sabe e a visão de 2028 reaproveita: a fila de cada federação para as vagas da Série D (EST_FILA_2027) e as cotas (EST_QUOTA_2027); a classificação geral de cada estadual de 2026, as copas estaduais e as copas regionais que dão vaga na Copa do Brasil (CB27_UF, CB27_REG). Os pontos do Ranking Nacional de Clubes não saem mais daqui: são refeitos dos jogos, ano a ano, em fontes/ranking_ano_a_ano.json.',
  origem,
  serieD: { cotas: E.EST_QUOTA_2027, fila: Object.fromEntries(Object.entries(E.EST_FILA_2027).map(([u, f]) => [u, f.map(e => e.n || null)])),
    // em São Paulo a quarta vaga é da Copa Paulista; as outras saem da classificação do Paulistão
    copaPaulista: E.EST_FILA_2027.SP.filter(e => /Copa Paulista/.test(e.via)).map(e => e.n),
    // de onde saiu cada lugar da fila em 2026 (guia para montar a de 2027; `confirmado` = lido em fonte, não inferido da classificação)
    comoEm2026: Object.fromEntries(Object.entries(E.EST_FILA_2027).map(([u, f]) => [u, f.map(e => ({ clube: e.n || null, via: e.via || null, confirmado: e.src === 'C' }))])) },
  copaDoBrasil: {
    regionais: E.CB27_REG.map(r => ({ nome: r.k.replace(/ 2026$/, ''), ordem: r.ordem, ufs: r.uf })),
    ufs: Object.fromEntries(Object.entries(E.CB27_UF).map(([u, U]) => [u, { estadual: { nome: U.est.comp.replace(/ 2026.*$/, ''), vagas: U.est.vagas, ordem: U.est.ordem },
      copas: U.copas.map(c => ({ nome: c.nome.replace(/ 2026$/, ''), vagas: c.vagas, decidida: c.st === 'ok', ordem: [c.dono].concat(c.ordem || []).filter(Boolean) })) }]))
  }
};
fs.writeFileSync(path.join(RAIZ, 'data/2027/fontes/base_2028.json'), JSON.stringify(base2028, null, 1) + '\n');
console.log('Base de 2028:', Object.values(base2028.serieD.fila).flat().length, 'nomes nas filas da Série D');
console.log('Série D:', serieD.grupos.flatMap(g => g.times).filter(t => t.nome).length, 'clubes com nome,', serieD.grupos.flatMap(g => g.times).filter(t => !t.nome).length, 'vaga(s) em aberto');
console.log('Copa do Brasil:', copa.clubes.filter(c => c.p >= 99.95).length, 'certos de', copa.clubes.length, 'listados');
})().catch(e => { console.error(e); process.exit(1); });
