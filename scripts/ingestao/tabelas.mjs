// Tabela da 1ª fase dos estaduais lidos das fontes (Carioca, Mineiro, Gaúcho), montada com a
// mesma leitura da ingestão: um jogo entra quando alguma fonte o lista com data; com duas fontes,
// elas precisam bater no par e na data (até 3 dias). É de onde scripts/compor2027.mjs tira os
// participantes (na ordem dos grupos) e a tabela dessas competições no app.
//
//   node scripts/ingestao/tabelas.mjs                         lê as fontes agora
//   node scripts/ingestao/tabelas.mjs --brutos <pasta>        lê as páginas guardadas (estaduais_brutos.mjs)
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
  const buscar = pasta ? async url => {
    const base = nomeDoArquivo(url), arq = fs.readdirSync(pasta).find(f => f.replace(/\.(json|html|pdf|txt)$/, '') === base);
    if (!arq) throw new Error(`sem página guardada para ${url}`);
    return fs.readFileSync(path.join(pasta, arq), 'utf8');
  } : undefined;
  const E = fs.existsSync(ARQ) ? JSON.parse(fs.readFileSync(ARQ, 'utf8')) : { competicoes: {}, agenda: [], jogos: [] };
  // os participantes são os já guardados (na ordem dos grupos, conferida à mão nas fontes): a
  // tabela é refeita, a lista não
  for (const id of Object.keys(ESTADUAIS_SIMULADOS)) {
    const cfg = COMPETICOES[id], participantes = E.competicoes[id]?.participantes;
    if (!participantes) throw new Error(`${id}: sem a lista de participantes em estaduais_jogos.json`);
    const r = await lerCompeticao(id, participantes, 2027, buscar);
    const liga = r.agenda.filter(a => a.fase === 'liga'), porRodada = participantes.length / 2;
    E.competicoes[id] = { uf: cfg.uf, nome: cfg.nome, participantes, tabela: numerarRodadas(liga, porRodada),
      fontesDaTabela: r.fontesLidas, montadaEm: new Date().toISOString().slice(0, 10), ...(r.problemas.length ? { obs: [...new Set(r.problemas.map(p => `${p.fonte}: ${p.erro}`))].join('; ') } : {}) };
    console.log(`${id}: ${liga.length} jogos da 1ª fase, ${E.competicoes[id].tabela.at(-1)?.rodada ?? 0} rodadas (fontes: ${r.fontesLidas.join(', ')})${r.problemas.length ? ' | ' + E.competicoes[id].obs : ''}`);
  }
  E._obs = 'Estaduais lidos das fontes. competicoes: participantes (na ordem dos grupos) e tabela da 1ª fase montada das fontes (scripts/ingestao/tabelas.mjs), de onde scripts/compor2027.mjs tira Carioca, Mineiro e Gaúcho do app (competições do app desde 14/12/2026, noite: os placares deles vão para resultados.json). jogos: placares confirmados pela ingestão diária de estadual que ainda não é competição do app (mesma forma de resultados.json). agenda: jogos com data que as fontes listam e a tabela não tem (o mata-mata, quando marcado), para o porteiro cobrar; vale para qualquer competição. Não editar à mão.';
  const ordem = { _obs: E._obs, competicoes: E.competicoes, agenda: E.agenda || [], jogos: E.jogos || [] };
  fs.writeFileSync(ARQ, JSON.stringify(ordem, null, 1) + '\n');
}
