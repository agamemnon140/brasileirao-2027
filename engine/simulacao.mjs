// Peças de simulação sobre a força única: uma fase de liga, a ordem da tabela com o
// desempate do regulamento e um confronto de mata-mata.
//
// Diferença para engine/liga.mjs (o porte do laço de 2026, que continua aqui para a paridade
// e para a porteira): lá cada liga carrega a sua própria força e o jogo real atualiza a força
// DENTRO da simulação. Aqui a força chega pronta — o replay de engine/forca.mjs já aplicou
// todos os jogos reais, de todas as competições — e o jogo real só entra com o placar.
// Com uma liga só e os jogos reais todos antes dos simulados, as duas contas dão a mesma
// tabela, sorteio por sorteio (test/simulacao.test.mjs).
//
// Tudo em índices (0..n−1) e vetores, porque isto roda dezenas de milhões de jogos.
import { calcL, calcProbs, poissonRandom, boxMuller } from './core.mjs';
import { voltaEmBlocos, fatorDaIda } from './mataMata.mjs';

const lim = v => Math.max(0.3, Math.min(3, v));

// Drift de uma rodada futura. Mesma sequência de sorteios do applyDrift do núcleo: por time,
// um para o trilho de Elo (inerte no modo ATK/DEF, mantido para a sequência ser a do motor de
// 2026), um para o ataque e um para a defesa.
// `volta` < 1 faz o desvio voltar à força de onde a projeção partiu (at0, df0): a cada rodada
// sobra só essa fração do desvio acumulado, antes do ruído novo. Com volta = 1 é o passeio
// livre de sempre, com os mesmos números. A volta é do clube (engine/forma.mjs): `volta` é um
// número, quando é a mesma para todos, ou um vetor por clube; `sigmaElo` idem.
// `cur`: o passo aberto do sorteio único (engine/forma.mjs). Quem tem caminho próprio lê dele
// o ruído do ataque e da defesa; os demais sorteiam aqui, como sempre.
export function drift(n, at, df, sigmaElo, rnd, volta = 1, at0 = null, df0 = null, cur = null) {
  const vUm = typeof volta === 'number', sUm = typeof sigmaElo === 'number';
  for (let i = 0; i < n; i++) {
    boxMuller(rnd);
    const v = vUm ? volta : volta[i], sAD = (sUm ? sigmaElo : sigmaElo[i]) * 0.008;
    let za, zd;
    if (cur && cur.gl[i] >= 0) { za = cur.za(i); zd = cur.zd(i); } else { za = boxMuller(rnd); zd = boxMuller(rnd); }
    if (v === 1) { at[i] = lim(at[i] + sAD * za); df[i] = lim(df[i] + sAD * zd); }
    else { at[i] = lim(at0[i] + v * (at[i] - at0[i]) + sAD * za); df[i] = lim(df0[i] + v * (df[i] - df0[i]) + sAD * zd); }
  }
}

// O drift de k rodadas de uma vez (as datas de uma fase de mata-mata entram juntas, antes da
// ida): sobra volta^k do desvio e o ruído das k rodadas entra somado.
const ruidoDe = (sigmaElo, k, v) => { const f = v ** k; return v === 1 ? sigmaElo * Math.sqrt(k) : sigmaElo * Math.sqrt((1 - f * f) / (1 - v * v)); };
export function driftDe(n, at, df, sigmaElo, rnd, k, volta = 1, at0 = null, df0 = null, cur = null) {
  if (typeof volta !== 'number') return drift(n, at, df, Float64Array.from(volta, v => ruidoDe(sigmaElo, k, v)), rnd, Float64Array.from(volta, v => v ** k), at0, df0, cur);
  if (volta === 1) return drift(n, at, df, sigmaElo * Math.sqrt(k), rnd, 1, null, null, cur);
  const f = volta ** k;
  return drift(n, at, df, sigmaElo * Math.sqrt((1 - f * f) / (1 - volta * volta)), rnd, f, at0, df0, cur);
}

// Campanha de n times: pontos, vitórias, saldo, gols pró e o confronto direto (pontos e gols
// de cada um contra cada um).
export const novaCampanha = n => ({ n, P: new Int16Array(n), J: new Int16Array(n), V: new Int16Array(n), SG: new Int16Array(n), GP: new Int16Array(n), hp: new Int8Array(n * n), hg: new Int8Array(n * n) });

export function somarJogo(T, c, f, gc, gf) {
  const n = T.n;
  T.J[c]++; T.J[f]++;
  T.GP[c] += gc; T.GP[f] += gf; T.SG[c] += gc - gf; T.SG[f] += gf - gc;
  T.hg[c * n + f] += gc; T.hg[f * n + c] += gf;
  if (gc > gf) { T.P[c] += 3; T.V[c]++; T.hp[c * n + f] += 3; }
  else if (gc < gf) { T.P[f] += 3; T.V[f]++; T.hp[f * n + c] += 3; }
  else { T.P[c]++; T.P[f]++; T.hp[c * n + f]++; T.hp[f * n + c]++; }
}

// Gols esperados de um jogo, com a força de agora. `gols` é {mc, mf} ou uma função (c, f).
export const lambdas = (at, df, c, f, gols) => {
  const g = typeof gols === 'function' ? gols(c, f) : gols;
  return calcL(at[c], df[c], at[f], df[f], 0, 0, g.mc, g.mf, 0, false, null);
};

export const probsDoJogo = (at, df, c, f, gols) => {
  const { lC, lF } = lambdas(at, df, c, f, gols), p = calcProbs(lC, lF);
  return { lC, lF, pH: p.pH / 100, pD: p.pD / 100, pA: p.pA / 100 };
};

// Uma fase de liga.
//   jogos   [{c, f, r}] em ordem de rodada
//   fixos   por jogo, [gc, gf] quando o placar é real (ou digitado), senão null
//   at, df  força normalizada; o drift altera os vetores no lugar
//   sigma   drift por rodada FUTURA: entra uma vez antes dos jogos de cada rodada posterior
//           à última rodada com placar real (`rodadaReal`), como no motor de 2026
//           (um número, ou uma função da rodada para um drift que muda ao longo do campeonato)
//   volta   fração do desvio que sobra a cada rodada (1 = passeio livre; ver `drift`)
//           (um número, ou um vetor por clube: a volta é do clube)
//   base    { at0, df0 }: a força para onde o desvio volta (padrão: a do começo desta fase)
//   T       campanha onde somar (para fases que acumulam)
//   registro  opcional: recebe {c, f, r, gc, gf, real} de cada jogo
//   dias, cur  opcionais, do sorteio único (engine/forma.mjs): o dia de cada rodada (pelo número
//           da rodada) e o cursor da competição nesta temporada
// TIME SEM OBJETIVO (decisão 5; regra do app de 2026, v4.98). Nas últimas rodadas, quem já não
// tem nada em jogo rende menos contra quem ainda briga. Um time está DECIDIDO no corte k quando
// já garantiu o top-k ou já não o alcança (só aritmética de pontos; quem pode empatar em pontos
// conta como ameaça, então a regra erra para o lado de não marcar). Sem objetivo = decidido em
// todos os cortes da competição. `fl[t]` = 1 para quem está sem objetivo.
export function semObjetivo(T, cortes, jogosPorTime, fl) {
  const { n, P, J } = T;
  for (let t = 0; t < n; t++) {
    const max = P[t] + 3 * (jogosPorTime - J[t]);
    let acima = 0, alcancam = 0;
    for (let u = 0; u < n; u++) if (u !== t) { if (P[u] > max) acima++; if (P[u] + 3 * (jogosPorTime - J[u]) >= P[t]) alcancam++; }
    let dec = 1;
    for (let i = 0; i < cortes.length; i++) if (!(acima >= cortes[i] || alcancam < cortes[i])) { dec = 0; break; }
    fl[t] = dec;
  }
  return fl;
}

// `so` (opcional): { cortes, m, ultimas, rodadas, fl, conta, contra }. As bandeiras são refeitas
// no começo de cada uma das últimas `ultimas` rodadas, com a tabela DESTA simulação. Só no
// confronto assimétrico: gols esperados do sem-objetivo ÷ m, os do adversário × m. Não mexe na
// força. `conta[t]`: jogos de t como o lado sem objetivo; `contra[t]`: jogos de t contra ele.
// Jogo com placar real leva a marca e não o ajuste.
export function faseDeLiga({ n, jogos, fixos, at, df, gols, sigma, volta = 1, base = null, rodadaReal = 0, rnd, T, registro, so = null, dias = null, cur = null }) {
  let ultimaComDrift = 0, rodadaDasBandeiras = -1, fl = null;
  const at0 = volta === 1 ? null : base ? base.at0 : Float64Array.from(at), df0 = volta === 1 ? null : base ? base.df0 : Float64Array.from(df);
  for (let k = 0; k < jogos.length; k++) {
    const { c, f, r } = jogos[k];
    if (r > ultimaComDrift && r > rodadaReal) { const sg = typeof sigma === 'function' ? sigma(r) : sigma; if (sg > 0) { ultimaComDrift = r; drift(n, at, df, sg, rnd, volta, at0, df0, cur && dias && cur.passo(dias[r]) ? cur : null); } }
    if (so && r !== rodadaDasBandeiras) { rodadaDasBandeiras = r; fl = so.rodadas - r < so.ultimas ? semObjetivo(T, so.cortes, so.rodadas, so.fl) : null; }
    const morto = fl && fl[c] !== fl[f] ? (fl[c] ? 1 : 2) : 0; // 1: o mandante está sem objetivo; 2: o visitante
    let gc, gf;
    const fx = fixos && fixos[k];
    if (fx) { gc = fx[0]; gf = fx[1]; }
    else {
      let { lC, lF } = lambdas(at, df, c, f, gols);
      if (morto === 1) { lC /= so.m; lF *= so.m; } else if (morto === 2) { lC *= so.m; lF /= so.m; }
      gc = poissonRandom(lC, rnd); gf = poissonRandom(lF, rnd);
    }
    if (morto && so.conta) { so.conta[morto === 1 ? c : f]++; so.contra[morto === 1 ? f : c]++; }
    somarJogo(T, c, f, gc, gf);
    if (registro) registro.push({ c, f, r, gc, gf, real: !!fx, ...(morto ? { so: morto } : {}) });
  }
  return T;
}

// Ordem da tabela. Pontos, vitórias, saldo e gols pró; depois:
//   'cbf'      confronto direto, só quando o empate é entre DOIS clubes (pontos e depois saldo
//              nos jogos entre eles), e então sorteio. Cartões não são simulados.
//   'sorteio'  direto ao sorteio (regulamento da FPF: sem confronto direto).
// O sorteio é uma chave aleatória por time, tirada de um gerador À PARTE (`rndD`), para que
// decidir um empate não desloque os placares sorteados do resto da simulação.
// Critérios de desempate (cartões não são simulados; onde o regulamento os põe, vale o sorteio):
//   'cbf'       CBF: pontos, vitórias, saldo, gols pró, confronto direto só entre dois clubes,
//               sorteio
//   'sorteio'   FPF (Paulistão) e campanha nos mata-matas da CBF: pontos, vitórias, saldo, gols
//               pró, sorteio
//   'conmebol'  Conmebol desde 2026 (Libertadores e Sul-Americana): pontos; entre os empatados,
//               pontos, saldo e gols pró nos jogos entre eles; saldo e gols pró da fase; sorteio.
//               Vitórias não contam. Entre clubes de grupos diferentes não há jogos entre eles,
//               e sobram pontos, saldo e gols.
export function ordenar(T, quem, criterio, chave) {
  const { n, P, V, SG, GP, hp, hg } = T;
  if (criterio === 'conmebol') {
    const base = quem.slice().sort((a, b) => P[b] - P[a] || chave[a] - chave[b]), out = [];
    for (let i = 0; i < base.length;) {
      let j = i; while (j < base.length && P[base[j]] === P[base[i]]) j++;
      const S = base.slice(i, j);
      if (S.length > 1) {
        const k = new Map(S.map(a => { let p = 0, sg = 0, gp = 0; for (const b of S) if (b !== a) { p += hp[a * n + b]; sg += hg[a * n + b] - hg[b * n + a]; gp += hg[a * n + b]; } return [a, [p, sg, gp]]; }));
        S.sort((a, b) => k.get(b)[0] - k.get(a)[0] || k.get(b)[1] - k.get(a)[1] || k.get(b)[2] - k.get(a)[2] || SG[b] - SG[a] || GP[b] - GP[a] || chave[a] - chave[b]);
      }
      out.push(...S); i = j;
    }
    return out;
  }
  const ord = quem.slice().sort((a, b) => P[b] - P[a] || V[b] - V[a] || SG[b] - SG[a] || GP[b] - GP[a] || chave[a] - chave[b]);
  if (criterio === 'cbf') {
    const igual = (a, b) => P[a] === P[b] && V[a] === V[b] && SG[a] === SG[b] && GP[a] === GP[b];
    for (let i = 0; i + 1 < ord.length; i++) {
      const a = ord[i], b = ord[i + 1];
      if (!igual(a, b) || (i > 0 && igual(ord[i - 1], a)) || (i + 2 < ord.length && igual(b, ord[i + 2]))) continue;
      const d = hp[a * n + b] - hp[b * n + a] || hg[a * n + b] - hg[b * n + a];
      if (d < 0) { ord[i] = b; ord[i + 1] = a; }
      i++;
    }
  }
  return ord;
}

export const chaves = (n, rndD) => { const k = new Float64Array(n); for (let i = 0; i < n; i++) k[i] = rndD(); return k; };

// Confronto de mata-mata entre `melhor` e `pior`. Jogo único: manda o melhor. Ida e volta: o
// pior manda a ida, o melhor decide em casa. Igualdade vai direto aos pênaltis, 50/50.
//   T         se dado, os jogos somam à campanha (pênaltis contam como empate)
//   reais     opcional: { ida: [gc, gf], volta: [gc, gf], unico: [gc, gf], penaltis: 'melhor'|'pior' }
//   mm        opcional (engine/mataMata.mjs): na ida e volta, os dois jogos em blocos, com quem
//             está atrás no placar do confronto se lançando; a ida com os gols × idaGols (e ×
//             idaElastica.gols, quando há). Sem mm, os dois jogos são Poisson comuns, como até
//             14/12/2026.
export function confronto({ melhor, pior, tipo, at, df, gols, rnd, T, reais, registro, fase, mm = null }) {
  const jogo = (c, f, real, fator = 1, vantagem = null) => {
    let gc, gf;
    if (real) { gc = real[0]; gf = real[1]; }
    else {
      const { lC, lF } = lambdas(at, df, c, f, gols);
      if (vantagem !== null) [gc, gf] = voltaEmBlocos(lC * fator, lF * fator, vantagem, mm, rnd);
      else { gc = poissonRandom(lC * fator, rnd); gf = poissonRandom(lF * fator, rnd); }
    }
    if (T) somarJogo(T, c, f, gc, gf);
    return { c, f, gc, gf, real: !!real };
  };
  let jogos;
  if (tipo === 'idaVolta') {
    const ida = jogo(pior, melhor, reais?.ida, fatorDaIda(mm), mm && mm.idaElastica ? 0 : null);
    jogos = [ida, jogo(melhor, pior, reais?.volta, 1, mm ? ida.gf - ida.gc : null)];
  } else jogos = [jogo(melhor, pior, reais?.unico)];
  const gm = jogos.reduce((s, j) => s + (j.c === melhor ? j.gc : j.gf), 0), gp = jogos.reduce((s, j) => s + (j.c === pior ? j.gc : j.gf), 0);
  const penaltis = gm === gp;
  const vencedor = !penaltis ? (gm > gp ? melhor : pior) : reais?.penaltis ? (reais.penaltis === 'melhor' ? melhor : pior) : rnd() < 0.5 ? melhor : pior;
  const res = { fase, melhor, pior, jogos, penaltis, vencedor, perdedor: vencedor === melhor ? pior : melhor };
  if (registro) registro.push(res);
  return res;
}
