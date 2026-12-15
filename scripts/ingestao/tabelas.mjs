// Tabela da 1ª fase dos estaduais lidos das fontes (Carioca, Mineiro, Gaúcho), montada com a
// mesma leitura da ingestão: um jogo entra quando alguma fonte o lista com data; com duas fontes,
// elas precisam bater no par e na data (até 3 dias). É de onde scripts/compor2027.mjs tira os
// participantes (na ordem dos grupos) e a tabela dessas competições no app.
//
//   node scripts/ingestao/tabelas.mjs                         lê as fontes agora
//   node scripts/ingestao/tabelas.mjs --brutos <pasta>        lê as páginas guardadas (estaduais_brutos.mjs)
//
// Nos seis de 15/12/2026 (TABELA_DA_FEDERACAO: Paranaense, Catarinense, Pernambucano, Baiano, Cearense e
// Goiano) os participantes estão aqui, por grupo do regulamento, e a tabela sai do site da federação,
// com a rodada que ela dá (jogo adiado fica na rodada dele). No Baiano e no Goiano o site ainda não lista todos os jogos: a
// base é o PDF da federação (data/2027/fontes/estaduais_tabelas_pdf.json), com a data-base
// (`provisoria`) até o site ou o ge dizerem o dia.
//
//   node scripts/ingestao/tabelas.mjs --so GOIANO,BAIANO      refaz só estas
//
// Grava data/2027/estaduais_jogos.json: competicoes.<ID> = { uf, nome, participantes, tabela,
// fontesDaTabela, montadaEm }. Os jogos e a agenda já guardados ficam como estão.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { COMPETICOES } from './fontes.mjs';
import { nomeDoArquivo } from '../coleta/estaduais_brutos.mjs';
import { lerCompeticao } from '../ingerir.mjs';
import { ESTADUAIS_SIMULADOS } from '../compor2027.mjs';

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const ARQ = path.join(RAIZ, 'data', '2027', 'estaduais_jogos.json');

// Participantes de 2027 dos seis, por grupo da 1ª fase. Um grupo só: turno
// único. Dois: cada clube joga contra o outro grupo. Três (Goiás): contra os outros dois.
export const TABELA_DA_FEDERACAO = {
  PARANAENSE: { grupos: [['Londrina', 'Athletico-PR', 'Cianorte', 'São Joseense', 'Maringá', 'Paraná'], ['Operário-PR', 'Coritiba', 'Azuriz', 'FC Cascavel', 'Foz do Iguaçu', 'Paranavaí']], jogos: 36 },
  CATARINENSE: { grupos: [['Avaí', 'Barra-SC', 'Brusque', 'Camboriú', 'Chapecoense', 'Concórdia', 'Criciúma', 'Hercílio Luz', 'Marcílio Dias', 'Santa Catarina']], jogos: 45 },
  PERNAMBUCANO: { grupos: [['Sport', 'Náutico', 'Retrô', 'Santa Cruz', 'Maguary', 'Decisão', 'Vitória das Tabocas', 'Central', 'Íbis', 'Petrolina']], jogos: 45 },
  BAIANO: { grupos: [['Bahia', 'Vitória', 'Jacuipense', 'Juazeirense', 'Jequié', 'Porto-BA', 'Feira Forte', 'Galícia', 'Fluminense de Feira', 'SSA']], jogos: 45, pdf: true },
  CEARENSE: { grupos: [['Fortaleza', 'Ceará', 'Ferroviário', 'Floresta', 'Iguatu', 'Horizonte', 'Maranguape', 'Maracanã', 'Icasa', 'Itapipoca']], jogos: 45 },
  GOIANO: { grupos: [['Vila Nova', 'ABECAT', 'Anápolis', 'Rio Verde'], ['Atlético-GO', 'Aparecidense', 'Anapolina', 'Goiatuba'], ['Goiás', 'CRAC', 'Goianésia', 'Jataiense']], jogos: 48, pdf: true },
};

// A tabela da 1ª fase de um dos seis: os jogos que o site lista (agenda da junção) e, onde
// há PDF, os do PDF com a data do site quando ela já tem horário (sem horário, o ge repete a data-base
// da rodada). Para se a conta de jogos não fechar.
export function tabelaDaFederacao(id, agenda, pdf = null) {
  const cfg = TABELA_DA_FEDERACAO[id], grupoDe = t => cfg.grupos.findIndex(g => g.includes(t)), liga = agenda.filter(a => a.fase === 'liga');
  const jogos = pdf
    ? pdf.map(p => { const a = liga.find(x => x.casa === p.casa && x.fora === p.fora && x.hora); return { casa: p.casa, fora: p.fora, rodada: p.rodada, data: a ? a.data : p.ate, ...(a || p.de === p.ate ? {} : { provisoria: true }) }; })
    : liga.map(a => ({ casa: a.casa, fora: a.fora, rodada: a.rodada ?? null, data: a.data }));
  const pares = new Set(jogos.map(j => [j.casa, j.fora].sort().join('|'))), porClube = jogos.length * 2 / cfg.grupos.flat().length;
  if (jogos.length !== cfg.jogos || pares.size !== cfg.jogos) throw new Error(`${id}: ${jogos.length} jogos (${pares.size} pares) na 1ª fase; o regulamento pede ${cfg.jogos}`);
  for (const t of cfg.grupos.flat()) { const n = jogos.filter(j => j.casa === t || j.fora === t).length; if (n !== porClube) throw new Error(`${id}: ${t} com ${n} jogos, e não ${porClube}`); }
  if (cfg.grupos.length > 1) for (const j of jogos) if (grupoDe(j.casa) === grupoDe(j.fora)) throw new Error(`${id}: ${j.casa} x ${j.fora} são do mesmo grupo`);
  return jogos.sort((a, b) => a.rodada - b.rodada || a.data.localeCompare(b.data) || a.casa.localeCompare(b.casa));
}

// rodada pela ordem das datas: cada clube joga uma vez por rodada
export function numerarRodadas(jogos, porRodada) {
  const rodadas = [];
  for (const j of [...jogos].sort((a, b) => a.data.localeCompare(b.data) || a.casa.localeCompare(b.casa))) {
    let r = rodadas.findIndex(x => x.length < porRodada && !x.some(y => [y.casa, y.fora].some(t => t === j.casa || t === j.fora)));
    if (r < 0) { rodadas.push([]); r = rodadas.length - 1; }
    rodadas[r].push(j);
  }
  return rodadas.flatMap((x, i) => x.map(j => ({ casa: j.casa, fora: j.fora, rodada: i + 1, data: j.data })));
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const i = process.argv.indexOf('--brutos'), pasta = i > 0 ? process.argv[i + 1] : null;
  const iSo = process.argv.indexOf('--so'), so = iSo > 0 ? process.argv[iSo + 1].split(',') : null, quer = id => !so || so.includes(id);
  const buscar = pasta ? async url => {
    const base = nomeDoArquivo(url), arq = fs.readdirSync(pasta).find(f => f.replace(/\.(json|html|pdf|txt)$/, '') === base);
    if (!arq) throw new Error(`sem página guardada para ${url}`);
    return fs.readFileSync(path.join(pasta, arq), 'utf8');
  } : undefined;
  const E = fs.existsSync(ARQ) ? JSON.parse(fs.readFileSync(ARQ, 'utf8')) : { competicoes: {}, agenda: [], jogos: [] };
  // os participantes são os já guardados (na ordem dos grupos, conferida à mão nas fontes): a
  // tabela é refeita, a lista não
  for (const id of Object.keys(ESTADUAIS_SIMULADOS).filter(id => !TABELA_DA_FEDERACAO[id] && quer(id))) {
    const cfg = COMPETICOES[id], participantes = E.competicoes[id]?.participantes;
    if (!participantes) throw new Error(`${id}: sem a lista de participantes em estaduais_jogos.json`);
    const r = await lerCompeticao(id, participantes, 2027, buscar);
    const liga = r.agenda.filter(a => a.fase === 'liga'), porRodada = participantes.length / 2;
    E.competicoes[id] = { uf: cfg.uf, nome: cfg.nome, participantes, tabela: numerarRodadas(liga, porRodada),
      fontesDaTabela: r.fontesLidas, montadaEm: new Date().toISOString().slice(0, 10), ...(r.problemas.length ? { obs: [...new Set(r.problemas.map(p => `${p.fonte}: ${p.erro}`))].join('; ') } : {}) };
    console.log(`${id}: ${liga.length} jogos da 1ª fase, ${E.competicoes[id].tabela.at(-1)?.rodada ?? 0} rodadas (fontes: ${r.fontesLidas.join(', ')})${r.problemas.length ? ' | ' + E.competicoes[id].obs : ''}`);
  }
  const pdfs = JSON.parse(fs.readFileSync(path.join(RAIZ, 'data/2027/fontes/estaduais_tabelas_pdf.json'), 'utf8'));
  for (const [id, prep] of Object.entries(TABELA_DA_FEDERACAO).filter(([id]) => quer(id))) {
    const cfg = COMPETICOES[id], participantes = prep.grupos.flat(), r = await lerCompeticao(id, participantes, 2027, buscar), obs = [...new Set(r.problemas.map(p => `${p.fonte}: ${p.erro}`))].join('; ');
    const tabela = tabelaDaFederacao(id, r.agenda, prep.pdf ? pdfs[id].jogos : null);
    E.competicoes[id] = { uf: cfg.uf, nome: cfg.nome, participantes, grupos: prep.grupos, tabela, fontesDaTabela: [...(prep.pdf ? [`PDF: ${pdfs[id].fonte}`] : []), ...r.fontesLidas], montadaEm: new Date().toISOString().slice(0, 10), ...(obs ? { obs } : {}) };
    console.log(`${id}: ${tabela.length} jogos da 1ª fase, de ${tabela.reduce((m, j) => (j.data < m ? j.data : m), '9')} a ${tabela.reduce((m, j) => (j.data > m ? j.data : m), '0')}; ${tabela.filter(j => j.provisoria).length} com data-base (fontes: ${E.competicoes[id].fontesDaTabela.join(', ')})${obs ? ' | ' + obs : ''}`);
  }
  E._obs = 'Estaduais lidos das fontes. competicoes: participantes (na ordem dos grupos) e tabela da 1ª fase montada das fontes (scripts/ingestao/tabelas.mjs), de onde scripts/compor2027.mjs tira os nove estaduais lidos (Carioca, Mineiro e Gaúcho no app desde 14/12/2026, noite; PR, SC, PE, BA, CE e GO, com `grupos`, desde 15/12/2026): os placares deles vão para resultados.json. provisoria: data-base da rodada, o dia do jogo ainda não saiu. jogos: placares confirmados pela ingestão diária de estadual que ainda não é competição do app (mesma forma de resultados.json). agenda: jogos com data que as fontes listam e a tabela não tem (o mata-mata, quando marcado), para o porteiro cobrar; vale para qualquer competição. Não editar à mão.';
  const ordem = { _obs: E._obs, competicoes: E.competicoes, agenda: E.agenda || [], jogos: E.jogos || [] };
  fs.writeFileSync(ARQ, JSON.stringify(ordem, null, 1) + '\n');
}
