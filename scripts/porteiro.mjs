// O porteiro (docs/DECISOES.md, 13): decide, sem tocar em fonte nenhuma, quais competições
// têm jogo encerrado que ainda não está em data/2027/resultados.json.
//
//   node scripts/porteiro.mjs                 imprime o que ler hoje
//   node scripts/porteiro.mjs --dia 2027-01-11
//
// A regra não guarda estado: um jogo "deve placar" quando a data dele na tabela já passou (no
// fuso de São Paulo) e ele não tem placar. Enquanto dever, a competição dele é lida todo dia —
// é isso que torna a agenda robusta a jogo remarcado: a data antiga da tabela continua
// cobrando a leitura até o placar chegar ou a tabela ser corrigida. Sem nenhum jogo devendo,
// a Action termina sem abrir conexão com fonte alguma.
//
// O gatilho diário da Action entra junto com a ingestão de 2027 (ordem do trabalho, passo 6):
// hoje nenhuma fonte de 2027 está ligada, então este script só responde à pergunta.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const hojeEmSaoPaulo = (agora = new Date()) => agora.toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' });

// competicoes: data/2027/competicoes.json; resultados: jogos com placar; dia: 'AAAA-MM-DD'.
// Devolve [{ comp, devendo: nº de jogos, desde: data do mais antigo }], só para quem deve.
export function oQueLer(competicoes, resultados, dia) {
  const comPlacar = new Set(resultados.filter(g => g.gc !== null && g.gf !== null).map(g => `${g.comp}|${g.casa}|${g.fora}`)), out = [];
  for (const c of competicoes) {
    if (!c.tabela) continue;
    const devendo = c.tabela.filter(j => j.data && j.data < dia && !comPlacar.has(`${c.id}|${j.casa}|${j.fora}`));
    if (devendo.length) out.push({ comp: c.id, devendo: devendo.length, desde: devendo.reduce((m, j) => (j.data < m ? j.data : m), '9999') });
  }
  return out;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), ler = rel => JSON.parse(fs.readFileSync(path.join(RAIZ, rel), 'utf8'));
  const i = process.argv.indexOf('--dia'), dia = i > 0 ? process.argv[i + 1] : hojeEmSaoPaulo();
  const lista = oQueLer(ler('data/2027/competicoes.json').competicoes, ler('data/2027/resultados.json').jogos, dia);
  console.log(lista.length ? lista.map(x => `${x.comp}: ${x.devendo} jogo(s) sem placar desde ${x.desde}`).join('\n') : `${dia}: nenhum jogo encerrado sem placar; nada a ler`);
  if (process.env.GITHUB_OUTPUT) fs.appendFileSync(process.env.GITHUB_OUTPUT, `ler=${lista.map(x => x.comp).join(',')}\n`);
}
