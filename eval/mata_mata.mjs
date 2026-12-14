// O MATA-MATA DAS COPAS CONTINENTAIS: MANDO E UM EFEITO PRÓPRIO? (14/12/2026)
//
//   node eval/mata_mata.mjs              (cerca de um minuto; grava eval/out/mata_mata.txt e .json)
//
// Perguntas do dono: "força do jogo em casa no mata-mata também bem calibrada? Ou é mais forte
// para argentinos?", e testar, antes de mexer no motor, um efeito só do mata-mata da
// Libertadores para os clubes de fora do Brasil e da Argentina (o bloco que chega demais às
// semifinais: 10,3 previstos em dez temporadas, 4 reais).
//
// Base: o motor com a força própria de cada estrangeiro (KGF; eval/forca_estrangeiros.mjs), cada
// ano previsto com os coeficientes dos outros, jogos de 2022 a 2026.
//   A   o mando no mata-mata: pontos do mandante feitos menos esperados, por bloco do mandante e
//       por par de blocos, contra a fase de grupos e a prévia. Leitura, sem decisão.
//   K   três candidatas, cada uma um parâmetro só nos jogos de mata-mata (papel 'finais'):
//       K1 força a mais (ou a menos) do clube de fora do Brasil e da Argentina na Libertadores;
//       K2 mando a mais do argentino em casa (hipótese do dono); K3 mando a mais de todo
//       mandante (controle). Régua R1 nos jogos de mata-mata contra a base.
// TRANSPARÊNCIA: os coeficientes de K1 a K3 no ajuste de 2022–2026 foram vistos antes deste
// cabeçalho, ao conferir o código (os três perto de zero, erro padrão de 0,04 a 0,09). A régua
// abaixo é a padrão (R1 inteira); com coeficientes nulos, nada há a ajustar depois de ver.
import fs from 'node:fs';
import path from 'node:path';
import { RAIZ } from './lib/dados.mjs';
import { preverIntegrado, fitPaises, CP } from './integrado.mjs';
import { regraR1, linhaR1, ANOS_ESCOLHA, ANO_CONFIRMA, ic, media } from './lib/metricas.mjs';

const L = [], p = s => { L.push(s); console.log(s); }, saida = { A: {}, K: {} }, sn = (x, d = 2) => (x >= 0 ? '+' : '−') + Math.abs(x).toFixed(d);
const TODOS = [...ANOS_ESCOLHA, ANO_CONFIRMA], KG = { memoria: ['A'], troca: ['subiu|A'], elite: true };
const ehCont = r => r.jogo.comp === 'lib' || r.jogo.comp === 'sula', mata = r => ehCont(r) && r.jogo.papel === 'finais';
const bl = x => (x === 'BRA' ? 'BRA' : x === 'ARG' ? 'ARG' : 'outros');
const pts = r => (r.gc > r.gf ? 3 : r.gc === r.gf ? 1 : 0);

p('O MATA-MATA DAS COPAS CONTINENTAIS: MANDO E UM EFEITO PRÓPRIO\n');
const R0 = Object.fromEntries(TODOS.map(a => [a, preverIntegrado(a, KG, { forcaEstr: true })]));
const todos = TODOS.flatMap(a => R0[a]).filter(ehCont);

p('A. Pontos do mandante, feitos menos esperados (2022–2026, cada ano previsto com os outros; intervalo de 95%):');
const linha = (rot, k) => { if (!k.length) return null; const d = ic(k.map(r => pts(r) - (3 * r.pH + r.pD))), r = { n: k.length, esperado: +media(k.map(r => 3 * r.pH + r.pD)).toFixed(2), feito: +media(k.map(pts)).toFixed(2), diferenca: d, vitoria: [+media(k.map(r => r.pH)).toFixed(3), +(k.filter(r => r.gc > r.gf).length / k.length).toFixed(3)] };
  p(`  ${rot.padEnd(34)} n=${String(k.length).padStart(4)} · ${r.esperado.toFixed(2)} esperados, ${r.feito.toFixed(2)} feitos: ${sn(d.media)} [${sn(d.lo)}; ${sn(d.hi)}] · vitória do mandante ${(100 * r.vitoria[0]).toFixed(0)}% → ${(100 * r.vitoria[1]).toFixed(0)}%`); return r; };
for (const [fase, f] of [['grupos', r => r.jogo.papel === 'grupos'], ['prévia', r => r.jogo.papel === 'preliminar'], ['mata-mata (sem as finais em campo neutro)', r => r.jogo.papel === 'finais' && !r.jogo.neutro]]) {
  p(`  ${fase}`); const k = todos.filter(f), o = (saida.A[fase] = {});
  o.todos = linha('   todos', k);
  for (const b of ['BRA', 'ARG', 'outros']) o[`mandante ${b}`] = linha(`   mandante ${b}`, k.filter(r => bl(r.jogo.casaPais) === b));
  if (fase.startsWith('mata')) {
    for (const [a, b] of [['ARG', 'outros'], ['outros', 'ARG'], ['BRA', 'outros'], ['outros', 'BRA'], ['ARG', 'BRA'], ['BRA', 'ARG']]) o[`${a} × ${b}`] = linha(`   ${a} em casa × ${b}`, k.filter(r => bl(r.jogo.casaPais) === a && bl(r.jogo.foraPais) === b));
    for (const c of ['lib', 'sula']) o[`${c}, mandante ARG`] = linha(`   ${c === 'lib' ? 'Libertadores' : 'Sul-Americana'}, mandante ARG`, k.filter(r => r.jogo.comp === c && r.jogo.casaPais === 'ARG'));
  }
}

p('\nK. Um parâmetro só no mata-mata, contra a base (R1 nos jogos de mata-mata; 2022–2025, 2026 confirma):');
for (const [nome, mm, j] of [['K1, clube de fora do Brasil e da Argentina na Libertadores', { out: true }, 'out'], ['K2, argentino em casa', { arg: true }, 'arg'], ['K3, todo mandante', { casa: true }, 'casa']]) {
  const f = fitPaises(TODOS, KG, true, false, true, mm), R = Object.fromEntries(TODOS.map(a => [a, preverIntegrado(a, KG, { forcaEstr: true, mm })]));
  const r = regraR1(R, R0, mata), rc = regraR1(R, R0, ehCont);
  saida.K[nome] = { coeficiente: [+f.b[CP.mm[j]].toFixed(3), +f.ep[CP.mm[j]].toFixed(3)], mataMata: r, continentais: rc, passa: r.adota };
  p(`  ${nome}: ${sn(f.b[CP.mm[j]], 3)} ± ${f.ep[CP.mm[j]].toFixed(3)}`);
  p('     ' + linhaR1('mata-mata', r)); p('     ' + linhaR1('todos os continentais', rc));
}
p(`\n→ ${Object.values(saida.K).some(k => k.passa) ? 'alguma passa' : 'nenhuma passa'}`);

fs.writeFileSync(path.join(RAIZ, 'eval/out/mata_mata.txt'), L.join('\n') + '\n');
fs.writeFileSync(path.join(RAIZ, 'eval/out/mata_mata.json'), JSON.stringify(saida, null, 1) + '\n');
