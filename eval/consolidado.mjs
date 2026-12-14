// FECHAMENTO de 03/12/2026: tudo o que foi adotado para o futebol brasileiro e o Paulistão,
// num ajuste só, e a conferência de que as peças juntas não se atrapalham.
//
//   node eval/consolidado.mjs
//
// Peças: o desenho da força de partida (eval/desenho.mjs), o degrau paulista por divisão e o
// desconto do clube de Série A dentro do Paulistão. Replay com Séries A a D, Copa do Brasil e
// Paulistão; todas as competições com peso 1. Contra duas bases, pela régua R1:
//   mínima   só o degrau da divisão, todos iguais dentro dela, sem degrau paulista
//   anterior memória e promovido só na Série A, com degrau paulista (o que tinha passado antes)
// Os parâmetros impressos no fim (ajuste com 2022–2026) são os que valem para 2027.
//
// 14/12/2026: na Série A entra o G4 de quatro anos (vezes no G4 de ano−5 a ano−2, ÷ 4), aprovado
// pelo dono depois de eval/elite.mjs; guardas em eval/memoria_longa.mjs. A linha "fechamento ×
// fechamento de 11/12" é a comparação com o que estava no ar.
import fs from 'node:fs';
import path from 'node:path';
import { RAIZ } from './lib/dados.mjs';
import { preverEstadual, fitDe } from './estadual.mjs';
import { DESENHO, INTENSIDADE } from './desenho.mjs';
import { contextoDe, COL } from './lib/sementes.mjs';
import { regraR1, linhaR1, ANOS_ESCOLHA, ANO_CONFIRMA } from './lib/metricas.mjs';

// 11/12/2026: o degrau paulista da Série B sai (eval/paulistas_bc.mjs: o intervalo do coeficiente
// inclui o zero e a régua R1 não melhora); C, D e sem série ficam.
const TODOS = [...ANOS_ESCOLHA, ANO_CONFIRMA], ANTES = { ...DESENHO, sp: true, spDivs: ['C', 'D', 'N'], spA: true }, FINAL = { ...ANTES, elite: true };
const rodar = (v, opt) => Object.fromEntries(TODOS.map(a => [a, preverEstadual(a, v, opt)]));
const F = rodar(FINAL, { intensidade: INTENSIDADE }), minima = rodar({}), anterior = rodar({ memoria: ['A'], troca: ['subiu|A'], sp: true }), saida = {};
const l = (n, b, f) => { const r = regraR1(F, b, f); saida[n] = r; console.log(linhaR1(n, r)); };
l('fechamento × base mínima [todos os jogos]', minima); l('fechamento × base anterior [todos os jogos]', anterior);
{ const de1112 = rodar(ANTES, { intensidade: INTENSIDADE }); l('fechamento × fechamento de 11/12, sem o G4 de quatro anos [todos os jogos]', de1112); l('   idem [Série A]', de1112, x => x.jogo.comp === 'A'); }
for (const [n, f] of [['Série A', 'A'], ['Série B', 'B'], ['Série C', 'C'], ['Série D', 'D'], ['Copa do Brasil', 'CB'], ['Paulistão', 'SP']]) l(`   fechamento × base mínima [${n}]`, minima, x => x.jogo.comp === f);
const f = fitDe(TODOS, FINAL), c = (j, k = 1) => `${f.b[j] * k >= 0 ? '+' : ''}${(f.b[j] * k).toFixed(3)}`, cb = contextoDe(f.b, 'CB'), sp = contextoDe(f.b, 'SP');
const P = { degrau: Object.fromEntries(Object.entries(COL.nivel).map(([k, j]) => [k, +f.b[j].toFixed(3)])), serieA: { memoria: +f.b[COL.memoria.A].toFixed(3), promovido: +f.b[COL.troca['subiu|A']].toFixed(3), g4: +f.b[COL.elite].toFixed(3) },
  serieB: { g12: +f.b[COL.g12B].toFixed(3), rebaixado: +(f.b[COL.troca['caiu|B']] * 0.5).toFixed(3) }, serieD: { rebaixado: +(f.b[COL.troca['caiu|D']] * 0.5).toFixed(3), estreante: +(f.b[COL.troca['novo|D']] * 0.5).toFixed(3) },
  estado: Object.fromEntries(Object.entries(COL.uf).map(([k, j]) => [k, +(f.b[j] * 0.5).toFixed(3)])), paulista: Object.fromEntries(Object.entries(COL.sp).map(([k, j]) => [k, +f.b[j].toFixed(3)])), descontoSerieANoPaulistao: +f.b[COL.spA].toFixed(3),
  copaDoBrasil: { total: +cb.total.toFixed(2), pesoCasaPelosGols: +cb.pesoCasa.toFixed(3), pesoCasaAdotado: 0.60 }, paulistao: { total: +sp.total.toFixed(2), pesoCasa: +sp.pesoCasa.toFixed(3) }, ridgeUf: f.ridgeUf, jogos: f.jogos };
// Clubes estrangeiros e jogo continental: os números adotados saem do estudo integrado
// (eval/integrado.mjs, ajuste com 2022–2026), que não é refeito aqui. Desde 14/12/2026 da
// partida KG (a KA com o G4 de quatro anos, a do motor; eval/brasil_paises.mjs, D1), e desde a
// mesma manhã da KGF, com a força própria de cada estrangeiro (eval/forca_estrangeiros.mjs): o
// degrau do país passa a ser o do clube sem ponto nas copas, e cada clube soma
// forcaConmebol·√(mil pontos + histórico) (data/2027/clubes.json, campo forcaConmebol).
const cont = JSON.parse(fs.readFileSync(path.join(RAIZ, 'eval', 'out', 'integrado.json'), 'utf8')).KGF['paises 2022-2026'];
// libertadoresForaBrArg: na Libertadores (e só nela), o clube de fora do Brasil e da Argentina
// joga com −0,10 de força. Não sai do ajuste: é calibrado nas fases finais de dez temporadas e
// nos classificados dos grupos de 2022–2026 (eval/libertadores_degrau.mjs, eval/libertadores_fases.mjs,
// eval/confrontos_libertadores.mjs); entrou por decisão do dono em 14/12/2026.
P.continentais = { total: +cont.total.toFixed(2), pesoCasa: cont.pesoCasa, pais: Object.fromEntries(Object.entries(cont.rho).map(([k, v]) => [k, v.v])), forcaConmebol: cont.forcaConmebol.v, libertadoresForaBrArg: -0.1, altitudePorKm: +cont.altitude.gamaPorKm.toFixed(2), pisoDaAltitude: 1500 };
saida.parametros2027 = P;
console.log(`\nParâmetros para 2027 (ρ; um ajuste só com ${f.jogos} jogos de 2022–2026; já na intensidade adotada):`);
console.log(`  degrau da divisão (A = 0): ${Object.entries(P.degrau).map(([k, v]) => `${k === 'N' ? 'sem série' : k} ${v}`).join('  ')}`);
console.log(`  Série A: memória ${P.serieA.memoria} por ponto por jogo; promovido ${P.serieA.promovido}; G4 de quatro anos ${P.serieA.g4} (vezes no G4 de ano−5 a ano−2, ÷ 4)`);
console.log(`  Série B: G12 ${P.serieB.g12} (inteiro); rebaixado ${P.serieB.rebaixado} (metade)`);
console.log(`  Série D: rebaixado ${P.serieD.rebaixado}; estreante ${P.serieD.estreante} (metades)`);
console.log(`  estado, Série D e sem série (metade): ${Object.entries(P.estado).map(([k, v]) => `${k} ${v}`).join(' ')}`);
console.log(`  degrau paulista: ${Object.entries(P.paulista).map(([k, v]) => `${k === 'N' ? 'sem série' : k} ${v}`).join('  ')} | desconto do clube de Série A dentro do Paulistão: ${P.descontoSerieANoPaulistao}`);
console.log(`  estrangeiros (média da Série A = 0): ${Object.entries(P.continentais.pais).map(([k, v]) => `${k} ${v}`).join(' ')} | altitude ${P.continentais.altitudePorKm} por km acima de ${P.continentais.pisoDaAltitude} m | jogo continental entre iguais: ${P.continentais.total} gols, mandante ${P.continentais.pesoCasa}`);
console.log(`  Copa do Brasil entre iguais: ${P.copaDoBrasil.total} gols (mando pelos gols ${P.copaDoBrasil.pesoCasaPelosGols}; adotado 0,60) | Paulistão entre iguais: ${P.paulistao.total} gols, mandante ${P.paulistao.pesoCasa}`);
fs.writeFileSync(path.join(RAIZ, 'eval', 'out', 'consolidado.json'), JSON.stringify(saida, null, 1) + '\n');
