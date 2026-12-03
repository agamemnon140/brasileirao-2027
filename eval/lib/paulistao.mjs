// Jogos do Paulistão (A1 e A2) de 2022 a 2026 no formato dos backtests, com cada clube ligado
// ao seu id da CBF quando ele tem um (jogou série nacional ou Copa do Brasil em 2021–2026).
//
//   data/fpf/<A1|A2>/<ano>.json   trazidos do paulistao-2027 (site da FPF, 14/11/2026)
//
// Os arquivos não têm a data do jogo, só a rodada. A data aqui é APROXIMADA: as rodadas são
// espalhadas por igual entre o começo e o fim de cada campeonato (tabela JANELA, de memória
// do calendário, erro de uma a duas semanas). Basta para pôr o estadual antes da liga
// nacional e mais ou menos ao lado das primeiras fases da Copa do Brasil.
import fs from 'node:fs';
import path from 'node:path';
import { carregarBrasil, normNome, RAIZ } from './dados.mjs';

const JANELA = {
  A1: { 2022: ['2022-01-23', '2022-04-03'], 2023: ['2023-01-14', '2023-04-09'], 2024: ['2024-01-20', '2024-04-07'], 2025: ['2025-01-15', '2025-03-27'], 2026: ['2026-01-10', '2026-03-08'] },
  A2: { 2022: ['2022-01-26', '2022-04-16'], 2023: ['2023-01-14', '2023-04-22'], 2024: ['2024-01-17', '2024-04-13'], 2025: ['2025-01-15', '2025-04-12'], 2026: ['2026-01-14', '2026-04-18'] },
};
const dia = 86400000, iso = t => new Date(t).toISOString().slice(0, 10);

let memo = null;
export function carregarPaulistao() {
  if (memo) return memo;
  const B = carregarBrasil();
  const cbfSP = [...new Set(B.jogos.flatMap(g => [g.casa, g.fora]))].filter(c => B.uf[c] === 'SP').map(c => ({ id: c, norm: normNome(B.nomes[c]) }));
  const ids = {}, sinteticos = [];
  const idDe = nome => {
    if (ids[nome]) return ids[nome];
    const base = nome.replace(/-SP$/, ''), nn = normNome(base);
    let c = / II$/.test(base) ? [] : cbfSP.filter(x => x.norm === nn); // time B não é o clube
    if (!c.length && !/ II$/.test(base)) c = cbfSP.filter(x => nn.split(' ').every(w => x.norm.split(' ').includes(w)) || x.norm.split(' ').every(w => nn.split(' ').includes(w)));
    if (c.length > 1) throw new Error(`paulistao: ${nome} casa com ${c.length} clubes da CBF`);
    if (!c.length) sinteticos.push(nome);
    return (ids[nome] = c.length ? c[0].id : `sp:${nome}`);
  };
  const jogos = [];
  for (const sigla of ['A1', 'A2']) for (let ano = 2022; ano <= 2026; ano++) {
    const t = JSON.parse(fs.readFileSync(path.join(RAIZ, 'data', 'fpf', sigla, `${ano}.json`), 'utf8'));
    const R = Math.max(...t.jogos.map(j => j.rodada)), [ini, fim] = JANELA[sigla][ano].map(d => Date.parse(d));
    for (const j of t.jogos) {
      if (j.gc === null || j.gf === null) continue;
      jogos.push({ comp: 'SP', sigla, ano, rodada: j.rodada, numFase: j.numFase, data: iso(ini + Math.round(((j.rodada - 1) / (R - 1)) * (fim - ini) / dia) * dia),
        casa: idDe(j.casa), fora: idDe(j.fora), casaNome: j.casa, foraNome: j.fora, gc: j.gc, gf: j.gf });
    }
  }
  const clubes = new Set(Object.values(ids));
  // Situação do clube no ano, com a UF de quem não tem id da CBF.
  const situacao = (clube, ano) => { const s = B.situacao(clube, ano); return clubes.has(clube) && !s.uf ? { ...s, uf: 'SP' } : s; };
  memo = { jogos, ids, sinteticos, clubes, situacao };
  return memo;
}
