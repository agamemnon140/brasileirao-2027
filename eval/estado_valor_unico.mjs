// ESTUDO (15/12/2026, 12h29). Dono (12h27): "E se fosse um valor único por estado tanto no estadual
// quanto no nacional?" Hoje (IE4, no ar desde 10h20): o efeito do estado da Série D e do sem série
// entra pela metade no nacional e inteiro dentro do estadual. Valor único = a mesma intensidade k
// nos dois: k = 50% é W (falhou nas quartas do Paulistão), k = 100% é I27 (piorou os nacionais).
//
//   node eval/estado_valor_unico.mjs
//
// RÉGUA, ESCRITA ANTES DE RODAR. Candidatas: k = 50%, 75% e 100% em todo lugar, contra IE4. Um valor
// único é a regra mais simples e fica no lugar de IE4 se: (1) nos jogos nacionais de clube da D ou
// sem série, a R1 (força que se atualiza) contra IE4 não piorar com o IC acima de zero; (2) as
// quartas do A1 e o mata-mata de Carioca, Mineiro e Gaúcho, vistos da pré-temporada, ficarem
// adequados (total real nos 90% centrais); (3) nos jogos de estadual com clube da D ou sem série, a
// R1 em pré-temporada contra IE4 não piorar com o IC acima de zero. Se mais de um k passar, fica o
// menor (o mais perto da metade, que é a validada no nacional). Se nenhum, fica IE4. Reporto também
// a R1 em pré-temporada nos nacionais.
import fs from 'node:fs';
import path from 'node:path';
import { sitDe } from './estaduais_rj_mg_rs.mjs';
import { regraR1, linhaR1 } from './lib/metricas.mjs';
import { UFS } from './lib/sementes.mjs';
import { R, Rpre, modelo } from './estaduais_simples2.mjs';
import { avaliar } from './paulistas_quartas.mjs';
import { avaliarTres } from './estaduais_ie4_outros.mjs';
import { RAIZ } from './lib/dados.mjs';

const UF4 = ['SP', 'RJ', 'MG', 'RS'], W = modelo(true), IE4 = { ...W, ufEst: true };
const dn = x => [x.jogo.casa, x.jogo.fora].some(c => ['D', 'N'].includes(sitDe(c, x.jogo.ano).div));
const nac = x => !UF4.includes(x.jogo.comp) && dn(x), est = x => UF4.includes(x.jogo.comp) && dn(x);
const k = v => (v === 0.5 ? W : { ...W, intUF: Object.fromEntries(UFS.map(u => [u, v])) });
const saida = { candidatas: {} };
const linha = (nome, m) => {
  const r1 = regraR1(R(m), R(IE4), nac), r1p = regraR1(Rpre(m), Rpre(IE4), nac), r3 = regraR1(Rpre(m), Rpre(IE4), est), q = avaliar(nome, Rpre(m)), o = avaliarTres(Rpre(m)).o;
  const ok = !(r1.agregado.lo > 0) && q.adequada && o.tres.adequada && !(r3.agregado.lo > 0);
  console.log(`\n${nome}`);
  console.log(linhaR1('  (1) nacionais com D ou sem série, força que se atualiza, × IE4', r1));
  console.log(linhaR1('      idem, pré-temporada', r1p));
  console.log(linhaR1('  (3) estaduais com D ou sem série, pré-temporada, × IE4', r3));
  console.log(`  (2) quartas do A1: ${q.real} reais, esperado ${q.esperado} (90%: ${q.faixa90.join(' a ')}) → ${q.adequada ? 'adequada' : 'NÃO adequada'} · Brier ${q.brier}`);
  console.log(`      Carioca, Mineiro, Gaúcho: ${o.tres.real} reais, esperado ${o.tres.esperado} (90%: ${o.tres.faixa90.join(' a ')}) → ${o.tres.adequada ? 'adequada' : 'NÃO adequada'} · Brier ${o.tres.brier}`);
  console.log(`  passa: ${ok ? 'sim' : 'não'}`);
  return { r1, r1p, r3, quartasA1: { real: q.real, esperado: q.esperado, faixa90: q.faixa90, adequada: q.adequada, brier: q.brier }, outros: o.tres, passa: ok };
};
{ const q = avaliar('IE4', Rpre(IE4)), o = avaliarTres(Rpre(IE4)).o; saida.IE4 = { quartasA1: { esperado: q.esperado, brier: q.brier }, outros: o.tres };
  console.log(`IE4 (no ar): quartas do A1 esperado ${q.esperado} (90%: ${q.faixa90.join(' a ')}) · Brier ${q.brier} · outros três esperado ${o.tres.esperado} · Brier ${o.tres.brier}`); }
for (const v of [0.5, 0.75, 1]) saida.candidatas[`k = ${v * 100}%`] = linha(`k = ${v * 100}% em todo lugar${v === 0.5 ? ' (W)' : v === 1 ? ' (I27)' : ''}`, k(v));
saida.fica = Object.entries(saida.candidatas).find(([, x]) => x.passa)?.[0] || 'IE4';
console.log(`\nFica: ${saida.fica}`);
fs.writeFileSync(path.join(RAIZ, 'eval', 'out', 'estado_valor_unico.json'), JSON.stringify(saida, null, 1) + '\n');
