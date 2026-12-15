// Os leitores dos seis estaduais de 15/12/2026 (PR, SC, PE, BA, CE, GO) leem certo? Temporada de 2026
// inteira, com as páginas brutas do ramo eval/estaduais-seis (data/brutos/estaduais).
//
//   node eval/fontes_seis_estaduais.mjs [pasta dos brutos]   ->  eval/out/fontes_seis_estaduais.txt
//
// 1. Federação × Wikipédia, jogo a jogo, onde a Wikipédia tem os jogos (SC, PE, BA, CE).
// 2. Federação × Wikipédia, pela classificação da 1ª fase (V, E, D, GP, GC de cada clube), nos seis:
//    é a conferência possível em PR e GO, onde a Wikipédia só tem a tabela.
// 3. ge × federação, jogo a jogo, no turno do Pernambucano que acabou em 29/11/2026 (o ge só mostra a
//    edição corrente: é o único dos seis com jogos disputados na página em 15/12).
// 4. Calendário de 2027: a rodada que o ge mostra × a tabela da federação.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as L from '../scripts/ingestao/leitores.mjs';
import { COMPETICOES } from '../scripts/ingestao/fontes.mjs';
import { tradutor, reduzir } from '../scripts/ingestao/nomes.mjs';
import { juntar } from '../scripts/ingestao/juntar.mjs';
import { TABELA_DA_FEDERACAO } from '../scripts/ingestao/tabelas.mjs';

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const B = process.argv[2] || path.join(RAIZ, 'data', 'brutos', 'estaduais');
const ler = f => fs.readFileSync(path.join(B, f), 'utf8'), J = f => JSON.parse(ler(f));
const ordem26 = uf => JSON.parse(fs.readFileSync(path.join(RAIZ, 'data/2027/base2028.json'), 'utf8')).copaDoBrasil.ufs[uf].estadual.ordem;
const fases = f => J(f).fases.map(x => ({ nome: x.nome, html: (() => { try { return JSON.parse(x.resposta).html; } catch { return ''; } })() }));
const ceara = f => { const d = J(f); return d.fases.map(x => ({ nome: x.phase, rodadas: d.jogos.find(j => j.fase === x.id)?.jogos })); };
const wiki = n => ler(`wiki_${n}.json`);
const mapa = id => ({ fases: COMPETICOES[id].fases });

const E = {
  PR: { id: 'PARANAENSE', fed: () => L.fpfPr(ler('federacaopr.com.br_campeonato_profissional_2026_33_.html')), w: 'Campeonato_Paranaense_de_Futebol_de_2026', ge: 'pr_futebol_campeonato-paranaense' },
  SC: { id: 'CATARINENSE', fed: () => L.fcfSc(ler('fcf.com.br_competicoes_2026_686_.html'), { fases: [[/taca acesc/, 'taca-acesc']] }), w: 'Campeonato_Catarinense_de_Futebol_de_2026_-_Serie_A', ge: 'sc_futebol_campeonato-catarinense' },
  PE: { id: 'PERNAMBUCANO', fed: () => L.porFases(fases('fases_pe_1651.json'), 2026, { fases: [[/eliminatoria/, 'quartas']] }), w: 'Campeonato_Pernambucano_de_Futebol_de_2026', ge: 'pe_futebol_campeonato-pernambucano' },
  BA: { id: 'BAIANO', fed: () => [['433', 'Fase 1 - Classificação'], ['447', 'Fase 2 - Semifinal'], ['448', 'Fase 3 - Final']].flatMap(([f, n]) => L.fbf(ler(`fbf.org.br_competicoes_1_2026_${f}.html`), n)), w: 'Campeonato_Baiano_de_Futebol_de_2026', ge: 'ba_futebol_campeonato-baiano' },
  CE: { id: 'CEARENSE', fed: () => L.fcfCe(ceara('fcfce_422.json'), { fases: [[/^segunda fase/, 'fase2']] }), w: 'Campeonato_Cearense_de_Futebol_de_2026', ge: 'ce_futebol_campeonato-cearense' },
  GO: { id: 'GOIANO', fed: () => L.porFases(fases('fases_go_1643.json'), 2026, mapa('GOIANO')), w: 'Campeonato_Goiano_de_Futebol_de_2026', ge: 'go_futebol_campeonato-goiano' },
};
const out = [`Os leitores dos seis estaduais contra 2026 e contra o calendário de 2027 (gerado em ${new Date().toISOString().slice(0, 10)})`, ''];
const traduz = (js, t, erros, f) => js.flatMap(j => { const a = t(j.casa), b = t(j.fora); if (a.erro || b.erro) { erros.add(`${f}: ${a.erro || b.erro}`); return []; } return [{ ...j, casa: a.nome, fora: b.nome }]; });

// classificação da 1ª fase na Wikipédia: |win_XXX= ... |name_XXX={{Futebol Nome}}
function tabelasWiki(w) {
  const txt = JSON.parse(w).parse.wikitext['*'], t = {};
  for (const b of txt.split('{{#invoke:Sports table').slice(1)) {
    const n = {}; for (const m of b.replace(/\[\[(?:Ficheiro|Imagem|File):[^\]]*\]\]/g, '').matchAll(/\|\s*name_([A-Za-z0-9]+)\s*=\s*(?:\{\{\s*Futebol ([^|}]+)|\[\[(?:[^|\]]*\|)?([^\]]+))/g)) n[m[1]] ||= (m[2] || m[3]).trim();
    const v = {}; for (const m of b.matchAll(/\|\s*(win|draw|loss|gf|ga)_([A-Za-z0-9]+)\s*=\s*(\d+)/g)) (v[m[2]] ||= {})[m[1]] = Number(m[3]);
    for (const [k, x] of Object.entries(v)) if (n[k] && 'ga' in x) (t[n[k]] ||= []).push(`${x.win}-${x.draw}-${x.loss} ${x.gf}:${x.ga}`);
  }
  return t;
}
for (const [uf, e] of Object.entries(E)) {
  const part = ordem26(uf), t = tradutor(part), erros = new Set(), fed = traduz(e.fed(), t, erros, 'federação'), w = traduz(L.wikipedia(wiki(e.w), 2026, { naTabela: true }), t, erros, 'Wikipédia');
  const porFase = {}; for (const j of fed) porFase[j.fase] = (porFase[j.fase] || 0) + 1;
  out.push(`${uf} 2026: federação ${fed.filter(j => j.encerrado).length} jogos com placar (${Object.entries(porFase).map(([f, n]) => `${f} ${n}`).join(', ')}), pênaltis em ${fed.filter(j => j.penC !== null).length}`);
  if (w.length) {
    const r = juntar({ federacao: fed, wikipedia: w }, { minimo: 2 }), so = r.aguardando;
    // a matriz da Wikipédia não tem data: quando o par joga duas vezes (1ª fase e quadrangular), os dois
    // placares caem no mesmo jogo. Não é diferença se a federação tem os dois
    const temTodos = d => d.placares.every(p => fed.some(x => x.casa === d.casa && x.fora === d.fora && x.gc === p.gc && x.gf === p.gf)), repetidos = r.divergencias.filter(temTodos);
    r.divergencias = r.divergencias.filter(d => !temTodos(d));
    out.push(`  × Wikipédia, jogo a jogo: ${r.gravar.length} iguais, ${r.divergencias.length} diferentes${repetidos.length ? ` (mais ${repetidos.length} par que joga duas vezes, com os dois placares nas duas fontes)` : ''}, ${so.filter(x => x.fontes[0] === 'federacao').length} só na federação, ${so.filter(x => x.fontes[0] === 'wikipedia').length} só na Wikipédia`);
    for (const d of [...r.divergencias, ...so.filter(x => x.fontes[0] === 'wikipedia')]) out.push(`      ${d.data} ${d.casa} × ${d.fora} (${d.fase}): ${d.detalhe}`);
  } else out.push('  × Wikipédia, jogo a jogo: a página só tem a classificação');
  const c = {}; for (const j of fed.filter(j => j.fase === 'liga')) for (const [x, p, s] of [[j.casa, j.gc, j.gf], [j.fora, j.gf, j.gc]]) { const y = (c[x] ||= [0, 0, 0, 0, 0]); y[p > s ? 0 : p === s ? 1 : 2]++; y[3] += p; y[4] += s; }
  const tw = {}; for (const [n, ls] of Object.entries(tabelasWiki(wiki(e.w)))) { const a = t(n); if (!a.erro) (tw[a.nome] ||= []).push(...ls); }
  const ok = part.filter(x => c[x] && (tw[x] || []).includes(`${c[x][0]}-${c[x][1]}-${c[x][2]} ${c[x][3]}:${c[x][4]}`)), ruins = part.filter(x => !ok.includes(x));
  out.push(`  × Wikipédia, classificação da 1ª fase: ${ok.length} de ${part.length} clubes com a mesma campanha${ruins.length ? `; fora: ${ruins.map(x => `${x} (federação ${c[x] ? `${c[x].slice(0, 3).join('-')} ${c[x][3]}:${c[x][4]}` : '-'}; Wikipédia ${(tw[x] || ['-']).join(' ou ')})`).join(', ')}` : ''}`);
  for (const x of erros) out.push(`  NOME ${x}`);
}
// 3. ge × FPF-PE no turno de outubro e novembro: a federação só dá o id do clube na CBF
{
  const fed = L.porFases(fases('fases_pe_1862.json'), 2027), g = L.ge(ler('ge.globo.com_pe_futebol_campeonato-pernambucano_.html')).filter(j => j.encerrado), nome = {};
  // o id de cada clube sai do primeiro jogo em que data, hora e ordem batem; os outros jogos têm de confirmar
  let iguais = 0, dif = [];
  for (let volta = 0; volta < 5; volta++) for (const j of g) { const c = fed.filter(x => x.data === j.data && x.gc === j.gc && x.gf === j.gf && (x.penC ?? null) === (j.penC ?? null) && (x.penF ?? null) === (j.penF ?? null) && (nome[j.casa] ? nome[j.casa] === x.casa : !Object.values(nome).includes(x.casa)) && (nome[j.fora] ? nome[j.fora] === x.fora : !Object.values(nome).includes(x.fora))); if (c.length === 1) { nome[j.casa] = c[0].casa; nome[j.fora] = c[0].fora; } }
  for (const j of g) { const x = fed.find(x => x.casa === nome[j.casa] && x.fora === nome[j.fora] && x.data === j.data); if (x && x.gc === j.gc && x.gf === j.gf && (x.penC ?? null) === (j.penC ?? null)) iguais++; else dif.push(`${j.data} ${j.casa} ${j.gc}-${j.gf} ${j.fora}`); }
  const usados = Object.values(nome);
  out.push('', `PE, turno de outubro a novembro de 2026: ge ${g.length} jogos com placar (${g.filter(j => j.penC !== null).length} com pênaltis), federação ${fed.length}; ${iguais} iguais${dif.length ? `; sem par: ${dif.join('; ')}` : ''}; ${new Set(usados).size} clubes, um id para cada (${usados.length === new Set(usados).size ? 'sem repetição' : 'REPETIDO'})`);
  for (const [n, id] of [['Central', 'cbf:20112'], ['Petrolina', 'cbf:21797'], ['Íbis', 'cbf:35760']]) out.push(`  ${n}: ${nome[n]} ${nome[n] === id ? 'confere com nomes.mjs' : 'NÃO CONFERE'}`);
}
// 4. calendário de 2027
out.push('', 'Calendário de 2027: a rodada do ge × a tabela montada');
const EJ = JSON.parse(fs.readFileSync(path.join(RAIZ, 'data/2027/estaduais_jogos.json'), 'utf8')).competicoes;
for (const [uf, e] of Object.entries(E)) {
  const tab = EJ[e.id]?.tabela; if (!tab) { out.push(`  ${uf}: sem tabela em estaduais_jogos.json`); continue; }
  const erros = new Set(), g = traduz(L.ge(ler(`ge.globo.com_${e.ge}_.html`), mapa(e.id)).filter(j => j.data >= '2027'), tradutor(TABELA_DA_FEDERACAO[e.id].grupos.flat()), erros, 'ge');
  const bate = g.filter(j => tab.some(x => x.casa === j.casa && x.fora === j.fora)), dia = bate.filter(j => tab.some(x => x.casa === j.casa && x.fora === j.fora && x.data === j.data));
  out.push(`  ${uf}: ${bate.length} de ${g.length} jogos com o mesmo mando; ${dia.length} com o mesmo dia${erros.size ? ` | ${[...erros].join('; ')}` : ''}`);
}
out.push('', 'Diferenças que sobram na classificação, conferidas à mão em 15/12/2026:',
  '  BA, Galícia: a tabela da Wikipédia soma 115 gols pró e 112 contra; os 45 jogos dela dão 7 gols ao Galícia, como a federação.',
  '  GO, Goiás, Goiatuba e Centro Oeste: a Wikipédia em inglês traz 14:1, 8:15 e 4:15, como a federação; o erro é da página em português.');
const saida = out.join('\n');
fs.writeFileSync(path.join(RAIZ, 'eval', 'out', 'fontes_seis_estaduais.txt'), saida + '\n');
console.log(saida);
