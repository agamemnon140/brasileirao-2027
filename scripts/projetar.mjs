// Projeção da temporada 2027.
//
//   node scripts/projetar.mjs            mostra a projeção de cada competição
//   node scripts/projetar.mjs --gravar   grava data/2027/projecao.json, acrescenta a
//                                        predictions.jsonl o que mudou e regrava evolucao.json
//
// É o que a Action roda (docs/DECISOES.md, 12). O arquivo de previsões só cresce: cada linha
// é o que o modelo dizia de uma competição num momento. Competição cujas entradas não
// mudaram desde a última linha, ou cujos números saíram iguais, não é arquivada de novo.
import { rodar, gravar, ARQ } from './projecao.mjs';
import { colunasDe, valorDe, comNumeros } from '../engine/projecao.mjs';

const quando = new Date().toISOString().replace(/\.\d+Z$/, 'Z'), r = rodar({ quando }), f = (x, n = 1) => x.toFixed(n).padStart(7);
for (const comp of comNumeros(r.entradas.competicoes)) {
  const p = r.projecao.competicoes[comp.id], cols = colunasDe(comp);
  const copa = comp.tipo === 'copa';
  console.log(`\n${comp.nome} ${comp.ano} — ${p.nS} temporadas; ${p.tabelaOficial ? `tabela oficial, ${p.jogosRealizados} jogos com placar` : copa ? 'antes do sorteio: confrontos sorteados a cada simulação' : p.mandoSorteado ? 'sem tabela: mando sorteado a cada simulação' : 'sem tabela: ordem das rodadas provisória'}${comp.projetada ? '; participantes projetados' : ''}`);
  console.log(`${'time'.padEnd(26)} força${copa ? '' : '     pts'} ${cols.map(c => c.rotulo.slice(0, 7).padStart(7)).join(' ')}`);
  for (const l of p.linhas) console.log(`${l.time.slice(0, 26).padEnd(26)} ${f(r.projecao.forca[l.time].rho, 2)}${copa ? '' : ' ' + f(l.pts)} ${cols.map(c => f(valorDe(l, c))).join(' ')}`);
  console.log(p.cortes.map(c => `${c.pos}º: ${c.p50} pts (${c.p10} a ${c.p90})`).join(' · '));
}
if (process.argv.includes('--gravar')) {
  const g = gravar(r);
  console.log(`\n${ARQ.projecao}: ${g.projecaoMudou ? 'gravada' : 'sem mudança'}; ${ARQ.previsoes}: ${g.arquivados.length ? 'arquivado ' + g.arquivados.join(', ') : 'nada a arquivar'}`);
}
