// ESTUDO (11/12/2026): o degrau paulista nas Séries B e C.
//
//   node eval/paulistas_bc.mjs
//
// Pergunta do dono: por que os clubes paulistas aparecem um pouco abaixo dos outros na Série B
// e um pouco acima na Série C, e se isso é esperado. É o degrau paulista do fechamento de 03/12
// (B −0,016, C +0,097 de ρ), medido junto com o Paulistão. Quatro leituras:
//   1. De onde vem o número: o mesmo ajuste com e sem os jogos do Paulistão (sem eles, o degrau
//      paulista sai só dos jogos nacionais dos clubes de SP), 2022–2026, com erro-padrão.
//   2. Ele prevê os jogos nacionais? Régua R1 (cada ano de 2022–2025 previsto com parâmetros dos
//      outros três; 2026 de confirmação), nos jogos de liga da Série B (e da C) que têm clube
//      paulista: o fechamento contra o fechamento sem o degrau paulista naquela divisão.
//   3. Campanha a campanha, 2021–2026: pontos por jogo acima da média da própria liga, dos
//      paulistas e dos outros, em B e C (descritivo; os jogos entraram no ajuste).
//   4. É coisa de São Paulo ou do Sul-Sudeste? A mesma conta da leitura 3 por estado e região.
// Régua escrita antes de rodar: o degrau de uma divisão "existe" se o intervalo de 95% do
// coeficiente (±1,96 ep) exclui o zero no ajuste só com jogos nacionais E na R1 ele não piora a
// previsão dos jogos daquela divisão com paulista (média de 2022–2025 ≤ 0 e 2026 ≤ 0). Se não
// existe, a sugestão é zerá-lo (fica a mais simples).
import fs from 'node:fs';
import path from 'node:path';
import { carregarBrasil, RAIZ } from './lib/dados.mjs';
import { carregarPaulistao } from './lib/paulistao.mjs';
import { ajustarSementes, COL } from './lib/sementes.mjs';
import { preverEstadual } from './estadual.mjs';
import { DESENHO, INTENSIDADE } from './desenho.mjs';
import { regraR1, linhaR1, ANOS_ESCOLHA, ANO_CONFIRMA, ic, media } from './lib/metricas.mjs';

const B = carregarBrasil(), PL = carregarPaulistao(), TODOS = [...ANOS_ESCOLHA, ANO_CONFIRMA], saida = {};
const FINAL = { ...DESENHO, sp: true, spA: true }, f3 = x => (x >= 0 ? '+' : '−') + Math.abs(x).toFixed(3);

// 1. de onde vem o número
console.log('1. Degrau paulista (ρ), ajuste 2022–2026, com e sem os jogos do Paulistão');
const com = ajustarSementes(TODOS, FINAL, { extras: PL.jogos, sit: PL.situacao }), sem = ajustarSementes(TODOS, FINAL);
saida.coeficientes = {};
for (const [rot, f] of [['com o Paulistão', com], ['só jogos nacionais', sem]]) {
  saida.coeficientes[rot] = Object.fromEntries(Object.entries(COL.sp).map(([k, j]) => [k, { v: +f.b[j].toFixed(3), ep: +f.ep[j].toFixed(3) }]));
  console.log(`   ${rot.padEnd(20)} ` + Object.entries(COL.sp).map(([k, j]) => `${k === 'N' ? 'sem série' : k} ${f3(f.b[j])} ± ${f.ep[j].toFixed(3)}`).join('   '));
}

// 2. previsão fora da amostra
console.log('\n2. Régua R1 nos jogos de liga com clube paulista (fechamento × fechamento sem o degrau paulista na divisão)');
const rodar = v => Object.fromEntries(TODOS.map(a => [a, preverEstadual(a, v, { intensidade: INTENSIDADE })]));
const F = rodar(FINAL), ehSP = (c, a) => PL.situacao(c, a).uf === 'SP';
saida.r1 = {};
for (const div of ['B', 'C']) {
  const semDiv = rodar({ ...FINAL, spDivs: ['B', 'C', 'D', 'N'].filter(d => d !== div) });
  const filtro = x => x.jogo.comp === div && x.jogo.liga && (ehSP(x.jogo.casa, x.jogo.ano) || ehSP(x.jogo.fora, x.jogo.ano));
  const r = regraR1(F, semDiv, filtro); saida.r1[div] = r;
  console.log('   ' + linhaR1(`Série ${div}, com o degrau × sem`, r));
}

// 3 e 4. campanha a campanha: pontos por jogo acima da média da liga (só a fase de liga)
const camp = [];
for (let ano = 2021; ano <= 2026; ano++) for (const div of ['B', 'C']) {
  const js = B.jogos.filter(g => g.ano === ano && g.comp === div && g.liga && g.gc !== null), t = {};
  for (const g of js) for (const [c, gp, gs] of [[g.casa, g.gc, g.gf], [g.fora, g.gf, g.gc]]) { const x = (t[c] ||= { p: 0, j: 0 }); x.j++; x.p += gp > gs ? 3 : gp === gs ? 1 : 0; }
  const m = media(Object.values(t).map(x => x.p / x.j));
  for (const [c, x] of Object.entries(t)) { const s = B.situacao(c, ano); camp.push({ ano, div, clube: B.nomes[c], uf: B.uf[c], tipo: s.tipo, g12: !!s.g12, dev: x.p / x.j - m }); }
}
const REG = { SP: 'SP', RJ: 'Sudeste', MG: 'Sudeste', ES: 'Sudeste', PR: 'Sul', SC: 'Sul', RS: 'Sul', GO: 'Centro-Oeste', DF: 'Centro-Oeste', MT: 'Centro-Oeste', MS: 'Centro-Oeste' };
const reg = uf => REG[uf] || (['AM', 'PA', 'AP', 'RR', 'RO', 'AC', 'TO'].includes(uf) ? 'Norte' : 'Nordeste');
const resumo = l => { const r = ic(l.map(x => x.dev), { n: 2000 }); return `${f3(r.media)} [${f3(r.lo)}; ${f3(r.hi)}] (${l.length})`; };
saida.campanhas = {};
for (const div of ['B', 'C']) {
  const L = camp.filter(x => x.div === div && !(div === 'B' && x.g12));
  console.log(`\n3. Série ${div}, 2021–2026, pontos por jogo acima da média da liga${div === 'B' ? ' (sem os clubes do G12)' : ''}`);
  const sp = L.filter(x => x.uf === 'SP'), out = L.filter(x => x.uf !== 'SP');
  console.log(`   paulistas ${resumo(sp)}   outros ${resumo(out)}`);
  for (const tipo of ['ficou', 'caiu', 'subiu']) { const a = sp.filter(x => x.tipo === tipo), b = out.filter(x => x.tipo === tipo); if (a.length) console.log(`     ${tipo.padEnd(6)} paulistas ${resumo(a)}   outros ${resumo(b)}`); }
  console.log('   campanhas paulistas: ' + sp.sort((a, b) => a.ano - b.ano || b.dev - a.dev).map(x => `${x.clube} ${x.ano} ${f3(x.dev)}`).join(' · '));
  console.log(`4. Série ${div} por região: ` + ['SP', 'Sudeste', 'Sul', 'Centro-Oeste', 'Nordeste', 'Norte'].map(r => `${r} ${resumo(L.filter(x => reg(x.uf) === r))}`).join(' · '));
  saida.campanhas[div] = { paulistas: sp, regioes: Object.fromEntries(['SP', 'Sudeste', 'Sul', 'Centro-Oeste', 'Nordeste', 'Norte'].map(r => { const l = L.filter(x => reg(x.uf) === r); return [r, { n: l.length, media: +media(l.map(x => x.dev)).toFixed(3) }]; })) };
}
fs.writeFileSync(path.join(RAIZ, 'eval', 'out', 'paulistas_bc.json'), JSON.stringify(saida, null, 1) + '\n');
