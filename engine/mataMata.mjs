// O confronto de ida e volta (14/12/2026; docs/DECISOES.md, "O jogo de ida e o de volta").
//
//   ida     os gols esperados dos dois lados × idaGols. Os clubes se estudam: nas idas de 2022 a
//           2026 saíram 10% menos gols do que o motor previa e 34% de empates contra 28%. Passou
//           na régua R1 (eval/volta_candidatas.mjs, candidata B).
//   volta   em blocos de 5 minutos. Em cada bloco, quem está atrás no agregado NAQUELE MOMENTO
//           marca × e^(a·t), t = fração do jogo já jogada: o efeito cresce até o fim (×1,38 no
//           apito final). Quando empata o agregado, para de se lançar: por isso sobram mais
//           pênaltis e menos viradas do que um bônus fixo daria. Quem lidera fica como está.
//           Medido em eval/volta_elastico.mjs (candidata D1): acerta o formato (pênaltis com o
//           líder por 1: 18,7% → 21,5% previstos, 23,7% reais), melhora o Brier do confronto em
//           3 de 4 anos e em 2026, mas a régua R1 não o confirma (2025 sem efeito; amostra
//           pequena). Entra por decisão do dono, como premissa rotulada.
// Pênaltis seguem 50/50. A força depois de uma volta real é atualizada como num jogo comum (é
// o que foi medido); a de uma ida real, com os gols esperados × idaGols.
//
//   mm = { idaGols, elastico: { a, blocos } }   (data/2027/parametros.json, campo mataMata)
import { poissonRandom, poissonProb } from './core.mjs';

// o que vale numa simulação: o do arquivo de parâmetros, a menos que o ajuste da tela desligue
export const mmDe = (estado, cfg) => (cfg && cfg.mataMata === false ? null : estado?.mataMata || null);

// Placar sorteado da volta. vC: vantagem do mandante da volta no agregado antes do jogo.
export function voltaEmBlocos(lC, lF, vC, mm, rnd) {
  const { a, blocos: N } = mm.elastico;
  let gc = 0, gf = 0;
  for (let k = 0; k < N; k++) {
    const t = (k + 0.5) / N, d = vC + gc - gf;
    const xc = poissonRandom(d < 0 ? (lC / N) * Math.exp(a * t) : lC / N, rnd), xf = poissonRandom(d > 0 ? (lF / N) * Math.exp(a * t) : lF / N, rnd);
    gc += xc; gf += xf;
  }
  return [gc, gf];
}

// Distribuição exata da volta (para as chances de um jogo na tela e para os testes): placar
// final em grade G × G e as três saídas do confronto pelo lado do mandante da volta.
//   vC: a vantagem antes do jogo, um número ou uma distribuição { vantagem: chance } (ida ainda
//   por jogar). Sem mm, o Poisson de hoje.
const G = 12;
export function distribuicaoVolta(lC, lF, vC, mm) {
  const dist = typeof vC === 'number' ? { [vC]: 1 } : vC, N = mm ? mm.elastico.blocos : 1, a = mm ? mm.elastico.a : 0;
  const out = { pH: 0, pD: 0, pA: 0, passaCasa: 0, penaltis: 0, passaFora: 0 };
  const p3 = u => { const e = Math.exp(-u), p1 = u * e, p2 = (u * u / 2) * e; return [e, p1, p2, Math.max(0, 1 - e - p1 - p2)]; }; // 0, 1, 2, 3+
  for (const [k, w] of Object.entries(dist)) {
    if (w <= 0) continue;
    const v = Number(k);
    let P = new Float64Array(G * G); P[0] = 1;
    if (!mm) { P = new Float64Array(G * G); for (let x = 0; x < G; x++) for (let y = 0; y < G; y++) P[x * G + y] = poissonProb(lC, x) * poissonProb(lF, y); }
    else for (let b = 0; b < N; b++) {
      const t = (b + 0.5) / N, Q = new Float64Array(G * G);
      for (let x = 0; x < G; x++) for (let y = 0; y < G; y++) {
        const q = P[x * G + y]; if (q < 1e-13) continue;
        const d = v + x - y, pc = p3(d < 0 ? (lC / N) * Math.exp(a * t) : lC / N), pf = p3(d > 0 ? (lF / N) * Math.exp(a * t) : lF / N);
        for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) Q[Math.min(G - 1, x + i) * G + Math.min(G - 1, y + j)] += q * pc[i] * pf[j];
      }
      P = Q;
    }
    let s = 0; for (let i = 0; i < G * G; i++) s += P[i];
    for (let x = 0; x < G; x++) for (let y = 0; y < G; y++) {
      const q = (w * P[x * G + y]) / s, t = v + x - y;
      if (x > y) out.pH += q; else if (x === y) out.pD += q; else out.pA += q;
      if (t > 0) out.passaCasa += q; else if (t === 0) out.penaltis += q; else out.passaFora += q;
    }
  }
  return out;
}

// A vantagem do mandante da volta depois de uma ida ainda por jogar (ida com o mandante da volta
// como visitante): { vantagem: chance }, com a ida já multiplicada por idaGols.
export function vantagemDaIda(lCida, lFida, mm) {
  const f = mm ? mm.idaGols : 1, d = {};
  for (let x = 0; x < G; x++) for (let y = 0; y < G; y++) { const q = poissonProb(lCida * f, x) * poissonProb(lFida * f, y); if (q > 1e-9) d[y - x] = (d[y - x] || 0) + q; }
  return d;
}
