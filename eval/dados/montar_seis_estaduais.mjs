// Paranaense, Catarinense, Pernambucano, Baiano, Cearense e Goiano de 2022 a 2026, dos sites das
// federações, no formato dos backtests (o mesmo de montar_estaduais.mjs: a ESPN não tem estes seis).
//
//   node eval/dados/montar_seis_estaduais.mjs <pasta com as páginas brutas>
//
// As páginas são as do ramo eval/seis-historico (data/brutos/estaduais), coletadas pela Action em
// 15/12/2026, lidas com os leitores da ingestão diária (scripts/ingestao/leitores.mjs, conferidos em
// eval/fontes_seis_estaduais.mjs). O site do Paraná só tem 2026 e o de Santa Catarina começa em 2023.
// Grava data/estaduais/<UF>/<ano>.json com os jogos encerrados e os nomes como a federação escreve.
import fs from 'node:fs';
import path from 'node:path';
import * as L from '../../scripts/ingestao/leitores.mjs';
import { COMPETICOES } from '../../scripts/ingestao/fontes.mjs';
import { RAIZ } from '../lib/dados.mjs';

const pasta = process.argv[2];
if (!pasta) { console.error('uso: node eval/dados/montar_seis_estaduais.mjs <pasta>'); process.exit(1); }
const ler = f => fs.readFileSync(path.join(pasta, f), 'utf8'), J = f => JSON.parse(ler(f));
const fases = f => J(f).fases.map(x => ({ nome: x.nome, html: (() => { try { return JSON.parse(x.resposta).html || ''; } catch { return ''; } })() }));
const ceara = f => { const d = J(f); return d.fases.map(x => ({ nome: x.phase, rodadas: d.jogos.find(j => j.fase === x.id)?.jogos })); };
// Nas edições de 2023 a 2025 do site de Santa Catarina o painel da fase não traz o nome certo: a fase
// sai do número do jogo (66 da 1ª fase, as quartas, as semifinais e as duas da final).
const scPorNumero = (a, js) => { if (a === 2026) return js; const n = js.length, quartas = a === 2025 ? 4 : 8, semis = n - 66 - quartas - 2;
  return js.map(j => ({ ...j, fase: j.numero <= 66 ? 'liga' : j.numero <= 66 + quartas ? 'quartas' : j.numero <= 66 + quartas + semis ? 'semis' : 'final' })); };
// O site de Goiás não dá o nome do escudo de um dos doze de 2025: pela lista dos outros onze, é o ABECAT.
const semNome = (a, js) => js.map(j => ({ ...j, casa: j.casa === '(escudo sem nome)' && a === 2025 ? 'Abecat Saf' : j.casa, fora: j.fora === '(escudo sem nome)' && a === 2025 ? 'Abecat Saf' : j.fora }));
// O mata-mata aparece duas vezes em algumas páginas (a lista e a chave): fica um jogo de cada.
const semRepetir = js => [...new Map(js.map(j => [`${j.casa}|${j.fora}|${j.data}`, j])).values()];
const go = { fases: [[/^1\D fase/, 'liga'], [/permanencia/, 'rebaixamento'], ...COMPETICOES.GOIANO.fases] };
const LER = {
  PR: [[2026], () => ['federacaopr.com.br, campeonato 33', L.fpfPr(ler('federacaopr.com.br_campeonato_profissional_2026_33_.html'))]],
  SC: [[2023, 2024, 2025, 2026], a => { const id = { 2023: 441, 2024: 583, 2025: 641, 2026: 686 }[a]; return [`fcf.com.br, competição ${id}`, scPorNumero(a, L.fcfSc(ler(`fcf.com.br_competicoes_${a}_${id}_.html`), { fases: [[/taca acesc/, 'taca-acesc'], [/quadrangular/, 'rebaixamento']] }))]; }],
  PE: [[2022, 2023, 2024, 2025, 2026], a => { const id = { 2022: 811, 2023: 979, 2024: 1188, 2025: 1414, 2026: 1651 }[a]; return [`fpf-pe.com.br, competição ${id}`, L.porFases(fases(`fases_pe_${id}.json`), a, { fases: [[/^(segunda|terceira) fase/, 'quartas'], [/eliminatoria/, 'quartas']] })]; }],
  BA: [[2022, 2023, 2024, 2025, 2026], a => { const ids = { 2022: [317, 320, 322], 2023: [345, 348, 350], 2024: [374, 376, 377], 2025: [405, 406, 409], 2026: [433, 447, 448] }[a]; return [`fbf.org.br, competição 1, fases ${ids.join(', ')}`, ids.flatMap((f, k) => L.fbf(ler(`fbf.org.br_competicoes_1_${a}_${f}.html`), ['Fase 1 - Classificação', 'Semifinal', 'Final'][k]))]; }],
  CE: [[2022, 2023, 2024, 2025, 2026], a => { const id = { 2022: 367, 2023: 376, 2024: 389, 2025: 405, 2026: 422 }[a]; return [`futebolcearense.com.br, competição ${id}`, L.fcfCe(ceara(`fcfce_${id}.json`), { fases: a === 2022 ? [[/^1\D fase/, 'liga'], [/^2\D fase/, 'quartas'], [/^3\D fase/, 'semis'], [/^4\D fase/, 'final']] : [[/^segunda fase/, 'quartas'], [/quadrangular/, 'rebaixamento']] })]; }],
  GO: [[2022, 2023, 2024, 2025, 2026], a => { const id = { 2022: 816, 2023: 980, 2024: 1182, 2025: 1408, 2026: 1643 }[a]; return [`fgf.esp.br, competição ${id}`, semNome(a, L.porFases(fases(`fases_go_${id}.json`), a, go))]; }]
};
for (const [uf, [anos, de]] of Object.entries(LER)) for (const ano of anos) {
  const [fonte, todos] = de(ano), lidos = semRepetir(todos), jogos = lidos.filter(g => g.encerrado && g.gc !== null && g.gf !== null && g.data).map(g => ({ data: g.data, casa: g.casa, fora: g.fora, gc: g.gc, gf: g.gf, fase: g.fase, ...(g.penC != null ? { penC: g.penC, penF: g.penF } : {}) }))
    .sort((a, b) => a.data.localeCompare(b.data) || a.casa.localeCompare(b.casa));
  const fora = lidos.length - jogos.length, out = { fonte, coletadoEm: '2026-12-15', encerrados: jogos.length, foraDaConta: fora, jogos };
  fs.mkdirSync(path.join(RAIZ, 'data', 'estaduais', uf), { recursive: true });
  fs.writeFileSync(path.join(RAIZ, 'data', 'estaduais', uf, `${ano}.json`), JSON.stringify(out, null, 0).replace(/\},\{/g, '},\n{') + '\n');
  const porFase = {}; for (const j of jogos) porFase[j.fase] = (porFase[j.fase] || 0) + 1;
  const datas = jogos.map(j => j.data), pares = new Set(jogos.map(j => `${j.fase}|${j.casa}|${j.fora}|${j.data}`));
  console.log(`${uf} ${ano}: ${jogos.length} jogos (${datas[0]} a ${datas.at(-1)}) ${Object.entries(porFase).map(([f, n]) => `${f} ${n}`).join(', ')}${fora ? ` | ${fora} sem placar` : ''}${pares.size !== jogos.length ? ' | REPETIDO' : ''} | ${new Set(jogos.flatMap(j => [j.casa, j.fora])).size} clubes`);
}
