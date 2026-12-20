// O porteiro (docs/DECISOES.md, 13): decide, sem tocar em fonte nenhuma, quais competições
// têm jogo encerrado que ainda não está em data/2027/resultados.json.
//
//   node scripts/porteiro.mjs                 imprime o que ler hoje
//   node scripts/porteiro.mjs --dia 2027-01-11
//
// A regra não guarda estado: um jogo "deve placar" quando a data dele na tabela já passou (no
// fuso de São Paulo) e ele não tem placar. Enquanto dever, a competição dele é lida todo dia —
// é isso que torna a agenda robusta a jogo remarcado: a data antiga da tabela continua
// cobrando a leitura até o placar chegar ou a tabela ser corrigida. Na Série A e na Copa do Brasil a
// própria leitura corrige a tabela (o dia que a CBF marcou), e jogo adiado sem dia novo fica sem data:
// não cobra nada (scripts/ingerir.mjs, datasDaFonte). Sem nenhum jogo devendo, a Action termina sem
// abrir conexão com fonte alguma.
//
// Desde 14/12/2026 o porteiro também cobra os estaduais que ainda não são competições do app
// (tabela e jogos em data/2027/estaduais_jogos.json; desde 15/12/2026, nenhum) e a agenda que a
// ingestão descobre nas fontes (o mata-mata, quando marcado). Quem lê é scripts/ingerir.mjs, na
// Action "Ingestão diária".
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const hojeEmSaoPaulo = (agora = new Date()) => agora.toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' });

// competicoes: data/2027/competicoes.json; resultados: jogos com placar; dia: 'AAAA-MM-DD'.
// Devolve [{ comp, devendo: nº de jogos, desde: data do mais antigo }], só para quem deve.
export function oQueLer(competicoes, resultados, dia) {
  // jogo da tabela se quita com qualquer placar do par; jogo de mata-mata que veio da agenda da
  // ingestão (daAgenda) só com o placar daquela fase
  const fases = new Map(), out = [];
  for (const g of resultados) if (g.gc !== null && g.gf !== null) {
    const k = `${g.comp}|${g.casa}|${g.fora}`; if (!fases.has(k)) fases.set(k, new Set()); fases.get(k).add(g.fase || 'liga');
  }
  const quitado = (id, j) => { const f = fases.get(`${id}|${j.casa}|${j.fora}`); return !!f && (!j.daAgenda || !j.fase || j.fase === 'liga' || f.has(j.fase)); };
  for (const c of competicoes) {
    if (!c.tabela) continue;
    const devendo = c.tabela.filter(j => j.data && j.data < dia && !quitado(c.id, j));
    if (devendo.length) out.push({ comp: c.id, devendo: devendo.length, desde: devendo.reduce((m, j) => (j.data < m ? j.data : m), '9999') });
  }
  return out;
}

// O que o porteiro olha: as competições do app, os estaduais de fora do app e a agenda descoberta
// pela ingestão (cada jogo da agenda entra na tabela da sua competição, se ainda não está lá).
export function entradasDoPorteiro(raiz) {
  const ler = rel => JSON.parse(fs.readFileSync(path.join(raiz, rel), 'utf8'));
  const E = ler('data/2027/estaduais_jogos.json');
  // estaduais_jogos.json guarda a tabela lida das fontes; a competição que já está no app vale pela de competicoes.json
  const app = ler('data/2027/competicoes.json').competicoes, noApp = new Set(app.map(c => c.id));
  const comps = [...app, ...Object.entries(E.competicoes).filter(([id]) => !noApp.has(id)).map(([id, c]) => ({ id, tabela: c.tabela }))]
    .map(c => ({ id: c.id, tabela: c.tabela ? [...c.tabela] : null }));
  for (const a of E.agenda || []) {
    const c = comps.find(x => x.id === a.comp); if (!c) continue;
    c.tabela ||= [];
    if (!c.tabela.some(t => t.casa === a.casa && t.fora === a.fora && (!a.fase || a.fase === 'liga' || t.data === a.data))) c.tabela.push({ casa: a.casa, fora: a.fora, data: a.data, fase: a.fase, daAgenda: true });
  }
  return { competicoes: comps, resultados: [...ler('data/2027/resultados.json').jogos, ...E.jogos] };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
  const i = process.argv.indexOf('--dia'), dia = i > 0 ? process.argv[i + 1] : hojeEmSaoPaulo();
  const { competicoes, resultados } = entradasDoPorteiro(RAIZ);
  const lista = oQueLer(competicoes, resultados, dia);
  console.log(lista.length ? lista.map(x => `${x.comp}: ${x.devendo} jogo(s) sem placar desde ${x.desde}`).join('\n') : `${dia}: nenhum jogo encerrado sem placar; nada a ler`);
  if (process.env.GITHUB_OUTPUT) fs.appendFileSync(process.env.GITHUB_OUTPUT, `ler=${lista.map(x => x.comp).join(',')}\n`);
}
