// Ingestão dos estaduais (14/12/2026): lê as fontes das competições que o porteiro mandou ler,
// junta (scripts/ingestao/juntar.mjs) e grava só o que as fontes confirmam.
//
//   node scripts/ingerir.mjs                    o que o porteiro manda ler hoje
//   node scripts/ingerir.mjs --comps A1,MINEIRO  estas, hoje
//   node scripts/ingerir.mjs --tudo             todas as de scripts/ingestao/fontes.mjs
//   ... --dia 2027-01-11                        outro dia (o porteiro e o "há quantos dias")
//
// Onde grava:
//   data/2027/resultados.json       competições do app (A1, A2, Copa do Brasil e, desde 14/12/2026,
//                                   noite, Carioca, Mineiro e Gaúcho): { comp, casa, fora, gc, gf,
//                                   data, rodada, fase, penC, penF, fontes }. Jogo já guardado não é
//                                   trocado: se a fonte disser outra coisa, vira divergência. Jogo
//                                   de uma fase que o formato da competição não tem não entra
//                                   (vai para os problemas): o motor recusaria o placar.
//   data/2027/estaduais_jogos.json  a tabela da 1ª fase de cada estadual lida das fontes (de onde
//                                   scripts/compor2027.mjs tira a do app), os jogos com placar de
//                                   estadual que ainda não é competição do app e a agenda (jogo com
//                                   data que alguma fonte lista e a tabela não tem: o mata-mata),
//                                   que o porteiro também cobra.
//   data/2027/datas_cbf.json        dia e hora de cada jogo das competições lidas da CBF (Série A e
//                                   Copa do Brasil). Quando muda, data/2027/competicoes.json é refeito.
//   data/2027/ingestao.json         o que ficou de fora: divergências, jogos à espera da segunda
//                                   fonte, nome que não se reconheceu, fonte que não respondeu,
//                                   jogos adiados sem data nova, competição sem leitor.
//
// Sai com código 2 quando há divergência, jogo esperando a segunda fonte há mais de 2 dias ou jogo
// de competição com leitor ainda sem placar 2 dias depois da data: na Action o job fica vermelho
// (e o GitHub avisa o dono), depois de gravar o que deu para gravar.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { COMPETICOES, lerFonte } from './ingestao/fontes.mjs';
import { tradutor, tradutorPorChave } from './ingestao/nomes.mjs';
import { NOMES, gerar, serializar } from './compor2027.mjs';
import { juntar } from './ingestao/juntar.mjs';
import { tiposDasFases } from '../engine/competicoes.mjs';
import { oQueLer, hojeEmSaoPaulo, entradasDoPorteiro } from './porteiro.mjs';

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const ARQ = { resultados: 'data/2027/resultados.json', estaduais: 'data/2027/estaduais_jogos.json', relatorio: 'data/2027/ingestao.json', datas: 'data/2027/datas_cbf.json', comps: 'data/2027/competicoes.json' };
const OBS_RELATORIO = 'Gravado por scripts/ingerir.mjs (a Action "Ingestão diária"). O que a última leitura deixou de fora: divergências entre fontes (nada entra até resolver), jogos à espera da segunda fonte (desde quando), nomes não reconhecidos, fontes que não responderam e competições sem leitor. Não editar à mão.';
const OBS_DATAS = 'Gravado por scripts/ingerir.mjs. Dia e hora de cada jogo como a CBF publica na API, por competição; scripts/compor2027.mjs põe por cima das datas-base. data null e adiado: jogo que não aconteceu no dia marcado e ainda não tem outro. Não editar à mão.';
const dias = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);
const chave = g => `${g.comp}|${g.casa}|${g.fora}|${g.fase && g.fase !== 'liga' ? g.fase : 'liga'}`;

// Põe os jogos confirmados de uma competição na lista guardada. Devolve { jogos, novos, conflitos }.
// tabela: a da competição (dá a rodada). Jogo guardado com outro placar não muda: é conflito.
export function aplicar(guardados, comp, confirmados, tabela = [], dia = null) {
  const porChave = new Map(guardados.map(g => [chave(g), g])), novos = [], conflitos = [];
  for (const c of confirmados) {
    const fase = c.fase && c.fase !== 'liga' ? c.fase : undefined;
    const naTabela = tabela.find(t => t.casa === c.casa && t.fora === c.fora && (!t.fase || t.fase === (fase || 'liga') || !fase));
    const rodada = naTabela && (!fase || naTabela.fase === fase) ? naTabela.rodada : undefined, data = c.data || (naTabela && naTabela.data) || null;
    // só jogo de dia que já passou (a fonte pode mostrar o placar parcial de um jogo em andamento)
    if (dia && (!data || data >= dia)) continue;
    const g = { comp, casa: c.casa, fora: c.fora, gc: c.gc, gf: c.gf, data, ...(rodada ? { rodada } : {}), ...(fase ? { fase } : {}),
      ...(c.penC !== undefined && c.penC !== null ? { penC: c.penC, penF: c.penF } : {}), fontes: c.fontes };
    const velho = porChave.get(chave(g));
    if (velho && velho.gc !== null && velho.gf !== null) {
      if (velho.gc !== g.gc || velho.gf !== g.gf || (g.penC !== undefined && velho.penC !== undefined && (velho.penC !== g.penC || velho.penF !== g.penF)))
        conflitos.push({ ...g, guardado: `${velho.gc}-${velho.gf}` });
      continue;
    }
    porChave.set(chave(g), g); novos.push(g);
  }
  const jogos = [...porChave.values()].sort((a, b) => String(a.data).localeCompare(String(b.data)) || a.comp.localeCompare(b.comp) || a.casa.localeCompare(b.casa));
  return { jogos, novos, conflitos };
}

// Uma competição: lê as fontes, traduz os nomes, junta. Devolve o resultado da junção e o que
// não deu para ler. Copa (cfg.chave): o jogo é procurado na chave sorteada (tabela), que dá os
// nomes, a fase e a rodada; jogo fora da chave só é contado. buscar: injeção para os testes.
//
// lembrados: o que a leitura anterior deixou de fora (aguardando e divergencias de ingestao.json,
// com `placares`). O ge só mostra a rodada corrente; se ele já virou a rodada quando a federação
// publica o placar, vale o que ele disse antes. O que a fonte diz hoje sempre passa na frente.
export function comMemoria(porFonte, lembrados = []) {
  const perto = (a, b) => !a || !b || Math.abs(dias(a, b)) <= 3;
  for (const l of lembrados) for (const p of l.placares || []) {
    if (!porFonte[p.fonte]) porFonte[p.fonte] = [];
    const atual = porFonte[p.fonte].find(j => j.casa === l.casa && j.fora === l.fora && perto(j.data, l.data));
    if (atual && atual.encerrado) continue;
    const lembrado = { penC: null, penF: null, ...p, casa: l.casa, fora: l.fora, data: l.data, fase: l.fase || 'liga', encerrado: true, adiado: false };
    if (atual) Object.assign(atual, lembrado); else porFonte[p.fonte].push(lembrado);
  }
  return porFonte;
}
// As rodadas da tabela que ainda têm jogo sem placar guardado.
export function rodadasSemPlacar(comp, tabela, guardados) {
  const com = new Set(guardados.filter(g => g.comp === comp && g.gc !== null && g.gf !== null).map(g => `${g.casa}|${g.fora}`));
  return [...new Set(tabela.filter(t => !com.has(`${t.casa}|${t.fora}`)).map(t => t.rodada))].sort((a, b) => a - b);
}

// Dia e hora de cada jogo, como a CBF publica (cfg.datas). lidos: os jogos que a leitura casou com a
// tabela; guardadas: { 'Casa|Fora': { data, hora, adiado } } da leitura anterior. Devolve o mapa
// atualizado; jogo que a leitura não trouxe fica como estava.
//
// Jogo adiado: enquanto a CBF não marca outro dia, a API segue com o dia que já passou. Sem placar
// mais de DIAS_DE_ESPERA depois, e com ao menos metade da rodada já encerrada, ele fica sem data
// (data: null, adiado: true): para de cobrar leitura todo dia e é revisto junto com as rodadas
// seguintes, quando a CBF marcar o novo dia. Se a rodada toda está sem placar, o problema é da fonte:
// as datas ficam, a leitura continua e o alarme de atraso vale.
export const DIAS_DE_ESPERA = 2;
export function datasDaFonte(tabela, lidos, guardadas = {}, dia) {
  const out = { ...guardadas }, daRodada = new Map();
  for (const j of lidos) { const r = daRodada.get(j.rodada) || [0, 0]; r[0]++; if (j.encerrado) r[1]++; daRodada.set(j.rodada, r); }
  const atual = new Map(tabela.map(t => [`${t.casa}|${t.fora}`, t.data]));
  for (const j of lidos) {
    const k = `${j.casa}|${j.fora}`, [n, encerrados] = daRodada.get(j.rodada), d = j.dataDaFonte || null, vale = d || atual.get(k) || null;
    if (!j.encerrado && vale && dias(vale, dia) > DIAS_DE_ESPERA && 2 * encerrados >= n) { out[k] = { data: null, adiado: true }; continue; }
    if (d) out[k] = { data: d, ...(j.hora && j.hora !== '00:00' ? { hora: j.hora } : {}) };
  }
  return Object.fromEntries(Object.entries(out).sort(([a], [b]) => a.localeCompare(b)));
}

export async function lerCompeticao(id, participantes, ano = 2027, buscar, tabela = [], lembrados = [], rodadas = null) {
  const cfg = COMPETICOES[id], porFonte = {}, problemas = [];
  let foraDaChave = 0;
  const t = cfg.chave ? null : tradutor(participantes);
  const naChave = cfg.chave ? tradutorPorChave(tabela, { porIdCbf: porIdCbf(), nomeNaCbf: nomeNaCbf() }) : null;
  for (const f of cfg.fontes) {
    const r = await lerFonte(cfg.porRodada && rodadas ? { ...f, rodadas } : f, ano, buscar, cfg.fases);
    if (r.erro) { problemas.push({ comp: id, fonte: r.fonte, erro: r.erro }); continue; }
    porFonte[r.fonte] = [];
    for (const j of r.jogos) {
      if (naChave) {
        const x = naChave(j);
        if (x.foraDaChave) { foraDaChave++; continue; }
        if (x.erro) { problemas.push({ comp: id, fonte: r.fonte, erro: x.erro }); continue; }
        porFonte[r.fonte].push({ ...j, casa: x.jogo.casa, fora: x.jogo.fora, fase: x.jogo.fase || 'liga', rodada: x.jogo.rodada, data: j.data || x.jogo.data, dataDaFonte: j.data });
        continue;
      }
      const a = t(j.casa), b = t(j.fora);
      if (a.erro || b.erro) { problemas.push({ comp: id, fonte: r.fonte, erro: a.erro || b.erro }); continue; }
      porFonte[r.fonte].push({ ...j, casa: a.nome, fora: b.nome });
    }
  }
  const fontesLidas = Object.keys(porFonte);
  const contagem = Object.fromEntries(Object.entries(porFonte).map(([f, js]) => [f, `${js.length} jogos, ${js.filter(j => j.encerrado).length} com placar`]));
  // os jogos da fonte que também dá as datas (a CBF, fonte única das duas que têm cfg.datas)
  const lidos = cfg.datas ? Object.values(porFonte).flat() : [];
  return { ...juntar(comMemoria(porFonte, lembrados), { minimo: cfg.minimo }), problemas, foraDaChave, fontesLidas, contagem, lidos };
}
// id da CBF → nome daqui: o cadastro todo (clubes.json) e, por cima, o das Séries A a C
export const porIdCbf = () => ({ ...Object.fromEntries(Object.entries(JSON.parse(fs.readFileSync(path.join(RAIZ, 'data/2027/clubes.json'), 'utf8')).clubes).filter(([, c]) => c.cbf).map(([nome, c]) => [c.cbf, nome])), ...NOMES });
const nomeNaCbf = () => JSON.parse(fs.readFileSync(path.join(RAIZ, 'data/2027/fontes/copa_do_brasil_2027.json'), 'utf8')).nomeNaCbf || {};

const ler = rel => JSON.parse(fs.readFileSync(path.join(RAIZ, rel), 'utf8'));
const gravarSeMudou = (rel, obj) => {
  const novo = JSON.stringify(obj, null, 1) + '\n', p = path.join(RAIZ, rel);
  if (fs.existsSync(p) && fs.readFileSync(p, 'utf8') === novo) return false;
  fs.writeFileSync(p, novo); return true;
};

async function principal() {
  const arg = n => { const i = process.argv.indexOf('--' + n); return i > 0 ? process.argv[i + 1] : null; };
  const dia = arg('dia') || hojeEmSaoPaulo();
  const { competicoes, resultados } = entradasDoPorteiro(RAIZ);
  const pedidas = process.argv.includes('--tudo') ? Object.keys(COMPETICOES) : arg('comps') ? arg('comps').split(',') : oQueLer(competicoes, resultados, dia).map(x => x.comp);
  const R = ler(ARQ.resultados), E = ler(ARQ.estaduais), C = ler(ARQ.comps).competicoes, anterior = fs.existsSync(path.join(RAIZ, ARQ.relatorio)) ? ler(ARQ.relatorio) : {};
  const rel = { _obs: OBS_RELATORIO, dia, lidas: [], gravados: 0, divergencias: [], aguardando: [], atrasados: [], adiados: [], problemas: [], semLeitor: [] };
  const D = fs.existsSync(path.join(RAIZ, ARQ.datas)) ? ler(ARQ.datas) : { _obs: OBS_DATAS, jogos: {} };
  const desdeAntes = new Map((anterior.aguardando || []).map(a => [`${a.comp}|${a.casa}|${a.fora}|${a.data}`, a.desde]));
  for (const id of pedidas) {
    if (!COMPETICOES[id]) { rel.semLeitor.push(id); continue; }
    const cfg = COMPETICOES[id], noApp = C.find(c => c.id === id);
    const participantes = noApp ? noApp.times : E.competicoes[id].participantes, tabela = noApp ? noApp.tabela || [] : E.competicoes[id].tabela;
    const lembrados = [...(anterior.aguardando || []), ...(anterior.divergencias || [])].filter(a => a.comp === id);
    const r = await lerCompeticao(id, participantes, 2027, undefined, tabela, lembrados, rodadasSemPlacar(id, tabela, R.jogos));
    if (cfg.datas && r.lidos.length) D.jogos[id] = datasDaFonte(tabela, r.lidos, D.jogos[id], dia);
    if (r.foraDaChave) rel.lidas.push({ comp: id, foraDaChave: r.foraDaChave });
    rel.lidas.push({ comp: id, fontes: r.fontesLidas, contagem: r.contagem });
    rel.problemas.push(...r.problemas);
    rel.divergencias.push(...r.divergencias.map(d => ({ comp: id, ...d })));
    for (const a of r.aguardando) {
      const k = `${id}|${a.casa}|${a.fora}|${a.data}`;
      rel.aguardando.push({ comp: id, ...a, minimo: cfg.minimo, desde: desdeAntes.get(k) || dia });
    }
    const alvo = cfg.destino === 'resultados' ? R : E;
    // só as fases que o formato da competição tem (o motor recusa placar de fase desconhecida)
    const fases = noApp ? new Set(['liga', ...Object.keys(tiposDasFases(noApp))]) : null, fora = fases ? r.gravar.filter(g => !fases.has(g.fase || 'liga')) : [];
    for (const g of fora) rel.problemas.push({ comp: id, fonte: 'formato', erro: `${g.data} ${g.casa} × ${g.fora}: fase "${g.fase}", que o formato de ${id} não tem; não entra` });
    const ap = aplicar(alvo.jogos, id, fora.length ? r.gravar.filter(g => fases.has(g.fase || 'liga')) : r.gravar, tabela, dia);
    alvo.jogos = ap.jogos; rel.gravados += ap.novos.length;
    rel.divergencias.push(...ap.conflitos.map(c => ({ comp: id, casa: c.casa, fora: c.fora, data: c.data, fase: c.fase || 'liga', detalhe: `guardado ${c.guardado}; fontes ${c.gc}-${c.gf} (${c.fontes.join(', ')})` })));
    // agenda: jogo com data que as fontes listam e a tabela não tem (o mata-mata, quando marcado).
    // Nas copas a chave é do app (entra quando a CBF sorteia): nada de agenda.
    if (cfg.chave) continue;
    const naTabela = new Set(tabela.map(t => `${t.casa}|${t.fora}`));
    const outros = (E.agenda || []).filter(a => a.comp !== id);
    const novos = r.agenda.filter(a => a.fase !== 'liga' || !naTabela.has(`${a.casa}|${a.fora}`)).map(a => ({ comp: id, casa: a.casa, fora: a.fora, data: a.data, fase: a.fase }));
    E.agenda = [...outros, ...novos].sort((a, b) => a.data.localeCompare(b.data) || a.comp.localeCompare(b.comp));
  }
  const mudou = [gravarSeMudou(ARQ.resultados, R), gravarSeMudou(ARQ.estaduais, E)];
  // dia ou hora novos: a tabela do app (competicoes.json) é refeita na hora, para o porteiro e a projeção
  if (Object.keys(D.jogos).length && gravarSeMudou(ARQ.datas, D)) { fs.writeFileSync(path.join(RAIZ, ARQ.comps), serializar(gerar().competicoes)); mudou.push(true); }
  for (const [comp, js] of Object.entries(D.jogos)) for (const [k, j] of Object.entries(js)) if (j.adiado) { const [casa, fora] = k.split('|'); rel.adiados.push({ comp, casa, fora }); }
  // Alarme geral: jogo de competição com leitor que, depois desta leitura, ainda deve placar há
  // mais de 2 dias (fonte fora do ar, fonte vazia, nome não reconhecido, segunda fonte que não
  // chega). Competição sem leitor só aparece no resumo.
  const depois = entradasDoPorteiro(RAIZ);
  rel.atrasados = oQueLer(depois.competicoes, depois.resultados, dia).filter(x => COMPETICOES[x.comp] && dias(x.desde, dia) > 2);
  // o relatório só é regravado quando muda o que ele diz (não a cada dia de leitura sem novidade)
  const estavel = o => { const { dia: _d, lidas: _l, gravados: _g, ...resto } = o || {}; return JSON.stringify(resto); };
  if (estavel(rel) !== estavel(anterior)) gravarSeMudou(ARQ.relatorio, rel);

  const atrasados = rel.aguardando.filter(a => dias(a.desde, dia) > 2);
  const lidas = rel.lidas.filter(l => l.fontes), fora = rel.lidas.filter(l => l.foraDaChave);
  const linhas = [`## Ingestão de ${dia}`, '', `Lidas: ${lidas.map(l => `${l.comp} (${Object.entries(l.contagem || {}).map(([f, c]) => `${f}: ${c}`).join('; ') || 'nenhuma fonte'})`).join(', ') || 'nenhuma'}. Jogos novos gravados: ${rel.gravados}.`];
  if (fora.length) linhas.push('', `Jogos fora da chave sorteada no app (entram quando a fase for sorteada e posta no app): ${fora.map(l => `${l.comp} ${l.foraDaChave}`).join(', ')}.`);
  if (rel.divergencias.length) linhas.push('', '**Divergências (nada entra até resolver):**', ...rel.divergencias.map(d => `- ${d.comp} ${d.data} ${d.casa} × ${d.fora} (${d.fase}): ${d.detalhe}`));
  if (rel.aguardando.length) linhas.push('', '**À espera de mais uma fonte:**', ...rel.aguardando.map(a => `- ${a.comp} ${a.data} ${a.casa} × ${a.fora}: ${a.detalhe} (desde ${a.desde})`));
  if (rel.atrasados.length) linhas.push('', '**Sem placar há mais de 2 dias:**', ...rel.atrasados.map(a => `- ${a.comp}: ${a.devendo} jogo(s), desde ${a.desde}`));
  if (rel.adiados.length) linhas.push('', '**Adiados, sem data nova na CBF** (revistos junto com as próximas rodadas):', ...rel.adiados.map(a => `- ${a.comp} ${a.casa} × ${a.fora}`));
  if (rel.problemas.length) linhas.push('', '**Fontes e nomes:**', ...[...new Set(rel.problemas.map(p => `- ${p.comp} ${p.fonte}: ${p.erro}`))]);
  if (rel.semLeitor.length) linhas.push('', `**Sem leitor ainda:** ${rel.semLeitor.join(', ')}`);
  const resumo = linhas.join('\n');
  console.log(resumo);
  if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, resumo + '\n');
  if (process.env.GITHUB_OUTPUT) fs.appendFileSync(process.env.GITHUB_OUTPUT, `mudou=${mudou.some(Boolean)}\n`);
  if (rel.divergencias.length || atrasados.length || rel.atrasados.length) process.exitCode = 2;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await principal();
