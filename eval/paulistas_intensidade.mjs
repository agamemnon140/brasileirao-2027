// ESTUDO (15/12/2026, 9h46), depois de eval/paulistas_quartas_candidatas.mjs (nenhum bônus só dos
// estaduais passou). Hipótese: o ajuste de W dá ao estado de SP +0,258 (Série D e sem série), mas a
// força usa a metade (+0,129): a metade foi escolhida para o efeito do estado na Série D nacional
// (03/12, eval/desenho.mjs), onde cada estado tem poucos clubes. O degrau paulista de antes entrava
// inteiro. Não é parâmetro novo: é o mesmo número do ajuste, sem cortar pela metade em SP.
//
//   node eval/paulistas_intensidade.mjs
//
// RÉGUA, ESCRITA ANTES DE RODAR: candidata I = W com o estado de SP inteiro (os outros estados pela
// metade). Medidas, nos jogos de todo clube paulista da Série D ou sem série (onde a peça age:
// Paulistão e nacionais): (1) R1 em pré-temporada contra W; (3) R1 com a força que se atualiza,
// contra W; e (2) a conta das quartas do A1 (adequada se o total real cair nos 90% centrais). Vai ao
// dono se passar em (1) ou deixar (2) adequada, sem piorar (3) com o IC acima de zero. Para
// comparar, o mesmo com todos os estados inteiros (I27), medido nos jogos de todo clube da Série D
// ou sem série.
//
// ACRÉSCIMO (9h50, depois de rodar I e I27, antes de rodar este): I melhora o Paulistão e piora os
// jogos nacionais desses clubes (sem fechar o IC); I27 confirma a metade no nacional. Candidatas
// IE = o estado de SP inteiro só DENTRO do estadual (pela metade no nacional) e IE4 = o mesmo nos
// quatro estados. Mesmas medidas e mesma régua; nos nacionais nada muda por construção.
import fs from 'node:fs';
import path from 'node:path';
import { sitDe } from './estaduais_rj_mg_rs.mjs';
import { regraR1, linhaR1 } from './lib/metricas.mjs';
import { COL, UFS } from './lib/sementes.mjs';
import { R, Rpre, modelo, ajuste } from './estaduais_simples2.mjs';
import { avaliar } from './paulistas_quartas.mjs';
import { RAIZ } from './lib/dados.mjs';

const T = [2022, 2023, 2024, 2025, 2026], W = modelo(true), f = ajuste(T, W);
const de = uf => x => [x.jogo.casa, x.jogo.fora].some(c => { const s = sitDe(c, x.jogo.ano); return ['D', 'N'].includes(s.div) && (!uf || s.uf === uf); });
console.log(`Estado de SP no ajuste de W (2022–2026): ${f.b[COL.uf.SP].toFixed(3)} ± ${f.ep[COL.uf.SP].toFixed(3)} (no ar, pela metade: ${(f.b[COL.uf.SP] / 2).toFixed(3)})`);
const saida = {};
const de4 = x => [x.jogo.casa, x.jogo.fora].some(c => { const s = sitDe(c, x.jogo.ano); return ['D', 'N'].includes(s.div) && ['SP', 'RJ', 'MG', 'RS'].includes(s.uf); });
for (const [nome, m, onde] of [['I (SP inteiro)', { ...W, intUF: { SP: 1 } }, de('SP')], ['I27 (todos inteiros)', { ...W, intUF: Object.fromEntries(UFS.map(u => [u, 1])) }, de(null)], ['IE (SP inteiro só no estadual)', { ...W, ufEst: 'SP' }, de('SP')], ['IE4 (os quatro inteiros só no estadual)', { ...W, ufEst: true }, de4]]) {
  const r1 = regraR1(Rpre(m), Rpre(W), onde), r3 = regraR1(R(m), R(W), onde), q = avaliar(nome, Rpre(m));
  const sp = x => x.jogo.comp === 'SP', nac = x => !['SP', 'RJ', 'MG', 'RS'].includes(x.jogo.comp);
  saida[nome] = { r1pre: r1, r1: r3, quartas: q, vaiAoDono: (r1.adota || q.adequada) && !(r3.agregado.lo > 0) };
  console.log(`\n${nome}`);
  console.log(linhaR1('  (1) pré-temporada', r1));
  console.log(linhaR1('      só Paulistão', regraR1(Rpre(m), Rpre(W), x => onde(x) && sp(x))));
  console.log(linhaR1('      só nacionais', regraR1(Rpre(m), Rpre(W), x => onde(x) && nac(x))));
  console.log(linhaR1('  (3) força que se atualiza', r3));
  console.log(linhaR1('      só nacionais', regraR1(R(m), R(W), x => onde(x) && nac(x))));
  console.log(`  (2) quartas: ${q.real} reais, esperado ${q.esperado} (90%: ${q.faixa90.join(' a ')}) → ${q.adequada ? 'adequada' : 'não adequada'} · Brier ${q.brier} · pontos por jogo ${q.ptsPorJogo.esperado} × ${q.ptsPorJogo.real} reais`);
  console.log(`  vai ao dono: ${saida[nome].vaiAoDono ? 'sim' : 'não'}`);
}
fs.writeFileSync(path.join(RAIZ, 'eval', 'out', 'paulistas_intensidade.json'), JSON.stringify(saida, null, 1) + '\n');
