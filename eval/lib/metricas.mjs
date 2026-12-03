// Réguas dos estudos de backtest: Brier por jogo, diferença pareada com intervalo por
// reamostragem de jogos, erro de calibração e a regra de adoção R1 fixada em 03/12/2026.
import { mulberry32 } from '../../engine/rng.mjs';

// p = {pH, pD, pA} em fração (soma 1); placar em gols no tempo normal.
export const brier = (p, gc, gf) => {
  const oH = gc > gf ? 1 : 0, oD = gc === gf ? 1 : 0, oA = gc < gf ? 1 : 0;
  return (p.pH - oH) ** 2 + (p.pD - oD) ** 2 + (p.pA - oA) ** 2;
};

export const media = v => (v.length ? v.reduce((a, b) => a + b, 0) / v.length : NaN);

// Média de d com IC de 95% por reamostragem (com reposição) dos jogos.
export function ic(d, { n = 4000, semente = 20261203 } = {}) {
  const rnd = mulberry32(semente), N = d.length, ms = new Float64Array(n);
  if (!N) return { n: 0, media: NaN, lo: NaN, hi: NaN };
  for (let b = 0; b < n; b++) { let s = 0; for (let i = 0; i < N; i++) s += d[(rnd() * N) | 0]; ms[b] = s / N; }
  ms.sort();
  return { n: N, media: media(d), lo: ms[Math.floor(0.025 * n)], hi: ms[Math.ceil(0.975 * n) - 1] };
}

// Erro de calibração: os três desfechos de cada jogo entram como três previsões; faixas de
// `passo` de largura; média ponderada de |anunciado − observado|.
export function calibracao(prevs, passo = 0.1) {
  const nb = Math.round(1 / passo), f = Array.from({ length: nb }, () => ({ n: 0, p: 0, o: 0 }));
  for (const r of prevs) for (const [p, o] of [[r.pH, r.gc > r.gf], [r.pD, r.gc === r.gf], [r.pA, r.gc < r.gf]]) {
    const x = f[Math.min(nb - 1, Math.floor(p / passo))]; x.n++; x.p += p; x.o += o ? 1 : 0;
  }
  const N = f.reduce((a, x) => a + x.n, 0);
  const ece = f.reduce((a, x) => a + (x.n ? Math.abs(x.p - x.o) : 0), 0) / N;
  return { ece, faixas: f.map((x, i) => ({ de: i * passo, n: x.n, anunciado: x.n ? x.p / x.n : null, observado: x.n ? x.o / x.n : null })) };
}

// Regra R1 (fixada pelo dono em 03/12/2026, antes de qualquer número):
//   adota a candidata se, contra a base,
//   (a) a melhora agregada do Brier por jogo em 2022–2025 (cada ano previsto com parâmetros
//       ajustados nos outros três) tem IC de 95% que exclui o zero;
//   (b) melhora em pelo menos 3 dos 4 anos;
//   (c) não piora em 2026 (leitura estrita: a média da diferença em 2026 é ≤ 0; a leitura
//       frouxa, "o IC de 2026 não fica todo acima de zero", é informada junto);
//   (d) passa na porteira de calibração: o erro de calibração no agregado 2022–2026 não sobe
//       mais de 0,5 ponto percentual.
//   Empate (nenhuma das duas vence a outra pela regra) → fica a mais simples.
// cand e base: {ano: [registros com pH,pD,pA,gc,gf]}, pareados jogo a jogo.
export const ANOS_ESCOLHA = [2022, 2023, 2024, 2025], ANO_CONFIRMA = 2026, FOLGA_PORTEIRA = 0.005;
export function regraR1(cand, base, filtro = () => true) {
  const dif = ano => { const c = cand[ano].filter(filtro), b = base[ano].filter(filtro); if (c.length !== b.length) throw new Error('R1: séries não pareadas em ' + ano); return c.map((r, i) => brier(r, r.gc, r.gf) - brier(b[i], b[i].gc, b[i].gf)); };
  const porAno = Object.fromEntries([...ANOS_ESCOLHA, ANO_CONFIRMA].map(a => [a, dif(a)]));
  const agregado = ic(ANOS_ESCOLHA.flatMap(a => porAno[a]));
  const anos = Object.fromEntries(ANOS_ESCOLHA.map(a => [a, media(porAno[a])]));
  const melhoram = ANOS_ESCOLHA.filter(a => anos[a] < 0).length;
  const conf = ic(porAno[ANO_CONFIRMA]);
  const todos = o => [...ANOS_ESCOLHA, ANO_CONFIRMA].flatMap(a => o[a].filter(filtro));
  const eceC = calibracao(todos(cand)).ece, eceB = calibracao(todos(base)).ece;
  const a = agregado.hi < 0, b = melhoram >= 3, c = conf.media <= 0, cFrouxa = !(conf.lo > 0), d = eceC - eceB <= FOLGA_PORTEIRA;
  return { adota: a && b && c && d, a, b, c, cFrouxa, d, agregado, anos, melhoram, confirma: conf, eceCand: eceC, eceBase: eceB,
    brierBase: media(ANOS_ESCOLHA.flatMap(x => base[x].filter(filtro).map(r => brier(r, r.gc, r.gf)))),
    brierBase2026: media(base[ANO_CONFIRMA].filter(filtro).map(r => brier(r, r.gc, r.gf))) };
}

const f4 = x => (x >= 0 ? '+' : '−') + Math.abs(x).toFixed(4);
export const linhaR1 = (nome, r) => `${nome}: 2022–25 ${f4(r.agregado.media)} [${f4(r.agregado.lo)}; ${f4(r.agregado.hi)}] n=${r.agregado.n} · anos ${r.melhoram}/4 (${ANOS_ESCOLHA.map(a => f4(r.anos[a])).join(' ')}) · 2026 ${f4(r.confirma.media)} [${f4(r.confirma.lo)}; ${f4(r.confirma.hi)}] n=${r.confirma.n} · calib ${(r.eceBase * 100).toFixed(2)}→${(r.eceCand * 100).toFixed(2)} pp · ${r.adota ? 'ADOTA' : 'não adota'} (${['a', 'b', 'c', 'd'].filter(k => !r[k]).map(k => 'falha ' + k).join(', ') || 'passa em tudo'})`;
