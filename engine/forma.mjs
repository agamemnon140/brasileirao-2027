// A FORMA É DO CLUBE. Regra empírica de 05/12/2026, adotada pelo dono no lugar de uma bateria
// nova de testes (docs/DECISOES.md, "A forma é do clube"). É PREMISSA, rotulada na tela.
//
// 1. A volta do drift é do clube, não da competição. O que as ligas mediram (04/12): presa
//    (0,95) nas Séries A, B e C, solta na D. O clube leva a da sua série para qualquer
//    competição: copas e estadual. O clube estrangeiro das copas continentais é tratado como
//    clube de primeira divisão: preso, como um de Série A (`voltaDoEstrangeiro` em
//    engine/config.mjs; decisão do dono em 05/12, porque a escolha pesa: preso o brasileiro e
//    solto o estrangeiro, o título da Libertadores projetada passava de 55% para 46% de
//    brasileiros; presos os dois, vai a 61%). Quem não tem série nacional (clube brasileiro
//    sem divisão, vaga de estado ainda sem nome) fica solto, como a Série D.
// 2. O sorteio é do clube. Na simulação conjunta do ano (engine/ano2028.mjs), cada clube tem um
//    caminho só de forma: um passeio para o ataque e um para a defesa, dia a dia, no calendário.
//    Cada competição lê dele o seu passo de drift: o que o clube ganhou ou perdeu entre a data
//    do passo anterior DAQUELA competição e a data deste, dividido pela raiz dos dias, que é um
//    sorteio normal como o de sempre. O tamanho do passo e a volta continuam os de cada
//    competição e de cada clube. Consequência: a chance de cada competição, olhada sozinha, é
//    a mesma de antes (passos de períodos que não se sobrepõem são independentes); o que muda é
//    a relação entre elas. Clube que está em boa fase na liga está em boa fase na copa que se
//    joga na mesma época.
import { boxMuller } from './core.mjs';
import { mulberry32 } from './rng.mjs';

// dia do calendário como número (dias desde 1970), de 'AAAA-MM-DD'
export const diaDe = iso => Math.round(Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10)) / 864e5);

// --------------------------------------------------------------------- 1. a volta do clube

// A volta de cada série: a da sua liga nacional (o campo `volta` em data/2027/definicoes.json).
export const voltaDasSeries = comps => Object.fromEntries(comps.filter(c => c.tipo === 'liga').map(c => [c.id, c.volta ?? 1]));

// A volta de um clube: a do ajuste da tela, se houver (1 solta todos, 0,95 prende todos);
// senão a da série dele; clube estrangeiro (ou vaga de outro país), a de
// `cfg.voltaDoEstrangeiro`; brasileiro sem série, solto.
export const voltaDoClube = (estado, t, cfg) => cfg.volta ?? estado.voltaDaSerie?.[estado.serie[t]] ?? (estado.clubes?.[t]?.pais ? cfg.voltaDoEstrangeiro ?? 1 : 1);

// As voltas dos clubes de uma competição: um número quando é a mesma para todos (toda liga
// nacional), senão um vetor na ordem de `times`.
export function voltasDe(times, estado, cfg) {
  const v = times.map(t => voltaDoClube(estado, t, cfg));
  return v.every(x => x === v[0]) ? v[0] : Float64Array.from(v);
}

// --------------------------------------------------------------------- 2. o sorteio único

// Liga as competições sorteadas juntas a um caminho de forma por clube.
//   preps    { id: prep }; cada prep traz `times` e `dias` (os dias dos seus passos de drift)
//   ehClube  nome → se é um clube de verdade (vaga sem nome não tem forma própria)
//   inicio   dia de onde a projeção parte: o que veio antes já está na força
// Ganha caminho quem tem passos em duas ou mais competições; quem só joga uma segue com o
// sorteio independente dela, que dá no mesmo. Cada clube guarda o caminho só nos dias dos
// passos das SUAS competições. Em cada prep fica `unico`: { gl, abrir() }.
// Devolve { novoAno(), clubes }: `novoAno` sorteia os caminhos de uma temporada, com gerador
// próprio (não desloca os outros sorteios).
export function ligarSorteioUnico(preps, { ehClube = () => true, inicio, seed }) {
  const lista = [], junta = p => { if (p) { lista.push(p); junta(p.lib); } };
  for (const p of Object.values(preps)) junta(p);
  const passos = lista.map(p => [...new Set((p.dias || []).filter(d => d > inicio))].sort((a, b) => a - b));
  // em quantas competições com passo datado cada clube está
  const vezes = new Map();
  lista.forEach((p, k) => { if (passos[k].length) for (const t of new Set(p.times)) if (ehClube(t)) vezes.set(t, (vezes.get(t) || 0) + 1); });
  const nomes = [...vezes].filter(([, v]) => v > 1).map(([t]) => t), g = new Map(nomes.map((t, i) => [t, i])), G = nomes.length;
  // a grade de cada clube: o início e os dias dos passos das competições dele
  const diasDe = nomes.map(() => new Set());
  lista.forEach((p, k) => { for (const t of p.times) if (g.has(t)) for (const d of passos[k]) diasDe[g.get(t)].add(d); });
  const grade = diasDe.map(s => [inicio, ...[...s].sort((a, b) => a - b)]), off = new Int32Array(G + 1);
  for (let i = 0; i < G; i++) off[i + 1] = off[i] + grade[i].length;
  const raiz = new Float64Array(off[G]), Ba = new Float64Array(off[G]), Bd = new Float64Array(off[G]);
  for (let i = 0; i < G; i++) for (let j = 1; j < grade[i].length; j++) raiz[off[i] + j] = Math.sqrt(grade[i][j] - grade[i][j - 1]);
  const posicao = grade.map(v => new Map(v.map((d, j) => [d, j])));

  lista.forEach((p, k) => {
    const dias = passos[k], Q = dias.length + 1, qDe = new Map(dias.map((d, q) => [d, q + 1])), n = p.times.length;
    const gl = Int32Array.from(p.times, t => (dias.length && g.has(t) ? g.get(t) : -1)), base = new Int32Array(n), loc = new Int32Array(n * Q);
    for (let i = 0; i < n; i++) if (gl[i] >= 0) { base[i] = off[gl[i]]; for (let q = 1; q < Q; q++) loc[i * Q + q] = posicao[gl[i]].get(dias[q - 1]); }
    // o cursor da competição numa temporada: `a` e `b` são o passo anterior e o de agora (0 = o início)
    const cur = {
      gl, a: 0, b: 0, w: 0,
      // abre o passo que termina no dia `ate`; falso quando o dia não é um passo datado à frente
      // do anterior (a competição então sorteia por conta própria)
      passo(ate) { const q = qDe.get(ate); if (q === undefined || q <= cur.b) return false; cur.a = cur.b; cur.b = q; cur.w = 1 / Math.sqrt(dias[q - 1] - (cur.a ? dias[cur.a - 1] : inicio)); return true; },
      za: i => (Ba[base[i] + loc[i * Q + cur.b]] - Ba[base[i] + loc[i * Q + cur.a]]) * cur.w,
      zd: i => (Bd[base[i] + loc[i * Q + cur.b]] - Bd[base[i] + loc[i * Q + cur.a]]) * cur.w
    };
    p.unico = { gl, abrir() { cur.a = 0; cur.b = 0; cur.w = 0; return cur; } };
  });

  const rnd = mulberry32((seed ^ 0x0f02a1c5) >>> 0);
  return {
    clubes: nomes,
    novoAno() { for (let i = 0; i < G; i++) { let a = 0, d = 0; for (let j = off[i] + 1; j < off[i + 1]; j++) { a += raiz[j] * boxMuller(rnd); d += raiz[j] * boxMuller(rnd); Ba[j] = a; Bd[j] = d; } } }
  };
}
