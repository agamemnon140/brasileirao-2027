// A LIBERTADORES COMO MEDIDA DE RECEITA NA FORÇA DE PARTIDA (14/12/2026).
//
//   node eval/libertadores.mjs           (cerca de dois minutos; grava eval/out/libertadores.txt e .json)
//
// Sugestão do dono, ao aprovar o G4 de quatro anos: "uma alternativa seria ver quais times
// classificaram para a Libertadores, que é uma fonte extra de renda e justificaria essa
// performance melhorada".
//
// DADOS. Quem jogou a Libertadores: data/conmebol/lib/<ano>.json de 2016 a 2026 e
// data/conmebol/equipes/lib_<ano>.json de 2007 a 2015 (a tabela de equipes de cada edição na
// Wikipédia em inglês). De 2002 a 2006 a página não tem a tabela de equipes; por isso a medida
// de quatro anos só existe de 2011 em diante.
//
// CANDIDATAS, na força de partida da Série A, todas contra o motor que está no ar (campanha do
// ano anterior, promovido e G4 de quatro anos; eval/longa.mjs, desenho G4):
//   L1  joga a Libertadores no ano (1 ou 0), somada ao motor. É a receita do ano, sabida antes
//       da 1ª rodada. Medida em 2007–2025, 2026 confirma.
//   L2  vezes na Libertadores nos quatro anos anteriores (de ano−4 a ano−1), ÷ 4, somada ao
//       motor. É a receita acumulada. Medida em 2011–2025, 2026 confirma.
//   L3  a mesma L2 NO LUGAR do G4 de quatro anos: a alternativa do dono, receita da copa em
//       vez de campanha na liga. Medida em 2011–2025, 2026 confirma.
// Em L2 e L3 o motor de comparação é ajustado e medido nos mesmos anos (2011–2025).
//
// RÉGUA P, escrita antes de rodar (a mesma de eval/longa.mjs e eval/elite.mjs): jogo a jogo, cada
// ano previsto com os coeficientes ajustados sem ele; (a) intervalo de 95% da diferença de Brier
// todo abaixo de zero; (b) melhora em pelo menos dois terços dos anos; (c) 2026 não piora;
// (d) a calibração não piora mais de 0,5 ponto. L1 e L2 entram no motor se passarem; L3
// substitui o G4 se passar.
import fs from 'node:fs';
import path from 'node:path';
import { RAIZ } from './lib/dados.mjs';
import { ANOS, carregar, ajustarDesenho, forcaDe, DESENHOS, VARIAVEIS } from './longa.mjs';
import { brier, ic, media, calibracao } from './lib/metricas.mjs';
import { replay, normalizadores } from '../engine/forca.mjs';

const L = [], p = s => { L.push(s); console.log(s); }, f4 = x => (x >= 0 ? '+' : '−') + Math.abs(x).toFixed(4), saida = { participantes: {}, candidatas: {} };
const T = carregar();

// ---------------------------------------------------------------- quem jogou a Libertadores
const NOME = { 'São Paulo': 'Sao Paulo', 'Grêmio': 'Gremio', 'Paraná': 'Parana', 'Sport Recife': 'Sport', 'Vasco da Gama': 'Vasco', 'Atlético Mineiro': 'Atletico-MG',
  'Atlético Paranaense': 'Athletico-PR', 'Athletico Paranaense': 'Athletico-PR', Botafogo: 'Botafogo-RJ', 'Red Bull Bragantino': 'Bragantino', 'América Mineiro': 'America-MG' };
const NA_BASE = new Set(ANOS.flatMap(a => T[a].clubes));
const LIB = {};
for (let ano = 2007; ano <= 2026; ano++) {
  const arq = ano >= 2016 ? `data/conmebol/lib/${ano}.json` : `data/conmebol/equipes/lib_${ano}.json`;
  const eqs = JSON.parse(fs.readFileSync(path.join(RAIZ, arq), 'utf8')).equipes.filter(e => e.pais === 'Brazil');
  if (eqs.length < 5) throw new Error(`libertadores: ${ano} com ${eqs.length} brasileiros`);
  LIB[ano] = new Set(eqs.map(e => { const n = NOME[e.clube] || e.clube; if (!NA_BASE.has(n)) throw new Error(`libertadores: ${e.clube} (${ano}) sem nome na base longa`); return n; }));
  saida.participantes[ano] = [...LIB[ano]];
}
p('A LIBERTADORES COMO MEDIDA DE RECEITA NA FORÇA DE PARTIDA\n');
p('Brasileiros na Libertadores: ' + Object.entries(LIB).map(([a, s]) => `${a} ${s.size}`).join(' · '));
{ const foraDaA = Object.entries(LIB).flatMap(([a, s]) => [...s].filter(c => T[a] && !T[a].clubes.includes(c)).map(c => `${c} ${a}`)); p(`  Jogaram a Libertadores sem estar na Série A do mesmo ano: ${foraDaA.join(', ') || 'nenhum'}.`); }

VARIAVEIS.lib1 = (c, T_, ano) => (LIB[ano]?.has(c) ? [1, 1] : null);
VARIAVEIS.lib4 = (c, T_, ano) => { let n = 0; for (let y = ano - 4; y <= ano - 1; y++) { if (!LIB[y]) throw new Error(`libertadores: sem dado de ${y}`); if (LIB[y].has(c)) n++; } return n ? [n / 4, n / 4] : null; };
const MOTOR = DESENHOS.G4, CAND = { L1: [[...MOTOR, 'lib1'], 2007], L2: [[...MOTOR, 'lib4'], 2011], L3: [['mem1', 'subiu', 'lib4'], 2011] };

// ---------------------------------------------------------------- régua P
const jogoAJogo = (ano, vars, coef) => { const forca = forcaDe(T, ano, vars, coef), K = normalizadores(T[ano].clubes, forca), g = { total: T[ano - 1].total, pesoCasa: T[ano - 1].pesoCasa }; return replay(T[ano].jogos, forca, () => ({ ...g, ...K, w: 1 })); };
const prever = (vars, anos) => Object.fromEntries([...anos, 2026].map(ano => [ano, jogoAJogo(ano, vars, ajustarDesenho(T, anos.filter(a => a !== ano), vars))]));
const memo = {};
p(`\nRégua P contra o motor no ar (${MOTOR.join(', ')}):`);
for (const [nome, [vars, de]] of Object.entries(CAND)) {
  const anos = ANOS.filter(a => a >= de && a <= 2025), base = (memo[de] ||= prever(MOTOR, anos)), cand = prever(vars, anos);
  const dif = (ano, f = () => true) => cand[ano].map((r, i) => (f(r) ? brier(r, r.gc, r.gf) - brier(base[ano][i], r.gc, r.gf) : null)).filter(v => v !== null);
  const agg = ic(anos.flatMap(a => dif(a))), melhoram = anos.filter(a => media(dif(a)) < 0).length, conf = ic(dif(2026)), eceB = calibracao([...anos, 2026].flatMap(a => base[a])).ece, eceC = calibracao([...anos, 2026].flatMap(a => cand[a])).ece;
  const a = agg.hi < 0, b = melhoram >= Math.ceil(2 * anos.length / 3), c = conf.media <= 0, d = eceC - eceB <= 0.005, coef = ajustarDesenho(T, anos, vars);
  const recente = ic(anos.filter(y => y >= 2019).flatMap(y => dif(y)));
  saida.candidatas[nome] = { vars, anos: [anos[0], anos.at(-1)], agregado: agg, melhoram, de: anos.length, confirma: conf, eceBase: eceB, eceCand: eceC, a, b, c, d, passa: a && b && c && d, coeficientes: coef, de2019a2025: recente };
  p(`  ${nome} (${anos[0]}–${anos.at(-1)}) ${f4(agg.media)} [${f4(agg.lo)}; ${f4(agg.hi)}] · melhora em ${melhoram} de ${anos.length} anos · 2026 ${f4(conf.media)} [${f4(conf.lo)}; ${f4(conf.hi)}] · calibração ${(100 * eceB).toFixed(2)} → ${(100 * eceC).toFixed(2)} pp · (a) ${a ? 'sim' : 'NÃO'} (b) ${b ? 'sim' : 'NÃO'} (c) ${c ? 'sim' : 'NÃO'} (d) ${d ? 'sim' : 'NÃO'} → ${a && b && c && d ? 'PASSA' : 'não passa'}`);
  p(`       2019–2025: ${f4(recente.media)} [${f4(recente.lo)}; ${f4(recente.hi)}] · coeficientes: ${Object.entries(coef).map(([k, v]) => `${k} ${v.toFixed(3)}`).join(' · ')}`);
}
// ao lado: o G4 e a Libertadores de quatro anos dizem a mesma coisa? (quem tem um e não o outro)
{ const linhas = []; for (const ano of ANOS.filter(a => a >= 2011)) for (const c of T[ano].clubes) { let g = 0; for (let y = ano - 5; y <= ano - 2; y++) if (T[y]?.camp[c]?.pos <= 4) g++; let l = 0; for (let y = ano - 4; y <= ano - 1; y++) if (LIB[y].has(c)) l++; linhas.push([g, l]); }
  const mg = media(linhas.map(x => x[0])), ml = media(linhas.map(x => x[1])), cov = media(linhas.map(x => (x[0] - mg) * (x[1] - ml))), sg = Math.sqrt(media(linhas.map(x => (x[0] - mg) ** 2))), sl = Math.sqrt(media(linhas.map(x => (x[1] - ml) ** 2)));
  saida.correlacaoG4Lib = +(cov / sg / sl).toFixed(3); p(`\nAo lado: correlação entre as vezes no G4 (ano−5 a ano−2) e as vezes na Libertadores (ano−4 a ano−1), clubes da Série A de 2011 a 2025: ${(cov / sg / sl).toFixed(2)}.`); }

fs.writeFileSync(path.join(RAIZ, 'eval/out/libertadores.txt'), L.join('\n') + '\n');
fs.writeFileSync(path.join(RAIZ, 'eval/out/libertadores.json'), JSON.stringify(saida, null, 1) + '\n');
