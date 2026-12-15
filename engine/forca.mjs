// A força do clube em 2027: uma só, vale em qualquer competição (docs/DECISOES.md, 8 e 9).
//
// Dois números por clube, na escala do motor: atk (maior = ataca melhor) e def (menor =
// defende melhor). A força de partida é simétrica, atk = e^ρ e def = e^−ρ, e o ρ sai de uma
// REGRA sobre a situação do clube, com os valores do fechamento de 03/12/2026
// (data/2027/parametros.json, que é eval/out/consolidado.json). Depois disso todo jogo real,
// de qualquer competição, atualiza a força com peso 1, em ordem de data.
//
// `replay` é o mesmo que os backtests usaram (eval/lib/replay.mjs reexporta daqui): o que vai
// ao ar é o que foi medido. calcL, calcProbs e updR são os do núcleo, sem tocar.
import { calcL, calcProbs, updR, mlDe } from './core.mjs';
import { CFG_MODELO } from './config.mjs';

// Força de partida de um clube. sit: { serie: 'A'|'B'|'C'|'D'|null, tipo: 'ficou'|'caiu'|
// 'subiu'|'novo'|null, dev: pontos por jogo acima da média da liga no ano anterior, uf, g12,
// flaPal: Flamengo ou Palmeiras }. Desde 14/12/2026 o G4 de quatro anos saiu, e Flamengo e
// Palmeiras têm um bônus (P.serieA.flamengoPalmeiras). P.serieA.intervalo (memória que cresce
// quando o intervalo entre os campeonatos encurta) é lido se existir; hoje não está no motor.
// Devolve o ρ e as peças que o compõem, para a tela mostrar de onde o número vem.
// Clube estrangeiro (sit.pais diferente de BRA): o degrau do país (decisão 10) e, desde
// 14/12/2026, a força própria pelo ranking da Conmebol (sit.forcaConmebol); a altitude da casa
// não é força do clube, entra no jogo (engine/copas.mjs).
export function rhoDePartida(sit, P) {
  const div = sit.serie || 'N', pecas = [];
  const soma = (rotulo, v) => { if (v) pecas.push([rotulo, v]); };
  if (sit.pais && sit.pais !== 'BRA') {
    if (P.continentais.pais[sit.pais] === undefined) throw new Error(`força de partida: país sem degrau: ${sit.pais}`);
    soma(`clube estrangeiro (${sit.pais})`, P.continentais.pais[sit.pais]);
    // 14/12/2026 (docs/DECISOES.md, "A força própria de cada clube estrangeiro"): pontos nas
    // copas da Conmebol de 2016 a 2026 (cada ano 0,7 do seguinte) mais o histórico do ranking
    if (sit.forcaConmebol) soma(`pontos nas copas da Conmebol (${String(sit.forcaConmebol.toFixed(2)).replace('.', ',')})`, (P.continentais.forcaConmebol || 0) * sit.forcaConmebol);
    return { rho: pecas.reduce((s, p) => s + p[1], 0), pecas };
  }
  if (div !== 'A') soma(div === 'N' ? 'sem série nacional' : `degrau da Série ${div}`, P.degrau[div]);
  if (div === 'A' && sit.tipo === 'ficou') soma('campanha na Série A do ano anterior', memoriaDaSerieA(P) * (sit.dev || 0));
  if (div === 'A' && sit.tipo === 'subiu') soma('subiu da Série B', P.serieA.promovido);
  // 14/12/2026 (docs/DECISOES.md, "A memória do ano anterior e o intervalo"): no lugar do G4
  if (div === 'A' && sit.flaPal) soma('Flamengo ou Palmeiras', P.serieA.flamengoPalmeiras || 0);
  if (div === 'B' && sit.tipo === 'caiu') soma('caiu da Série A', P.serieB.rebaixado);
  if (div === 'B' && sit.g12) soma('clube do G12 na Série B', P.serieB.g12);
  if (div === 'D' && sit.tipo === 'caiu') soma('caiu da Série C', P.serieD.rebaixado);
  if (div === 'D' && sit.tipo === 'novo') soma('estreia na Série D', P.serieD.estreante);
  if ((div === 'D' || div === 'N') && sit.uf && P.estado[sit.uf] !== undefined) soma(`estado (${sit.uf})`, P.estado[sit.uf]);
  if (sit.uf === 'SP' && P.paulista[div] !== undefined) soma('degrau paulista', P.paulista[div]);
  // 14/12/2026, noite (eval/estaduais_rj_mg_rs.mjs): o clube sem série nacional do Rio, de Minas e
  // do Rio Grande do Sul, que joga o estadual de igual para igual com os da Série D
  if (div === 'N' && sit.uf && P.estadual?.semSerie?.[sit.uf] !== undefined) soma(`degrau do estadual (${sit.uf})`, P.estadual.semSerie[sit.uf]);
  return { rho: pecas.reduce((s, p) => s + p[1], 0), pecas };
}

// O peso da campanha do ano anterior na Série A: a memória mais o que o intervalo entre os
// campeonatos acrescenta (por 100 dias abaixo de 150).
export const memoriaDaSerieA = P => P.serieA.memoria + (P.serieA.intervalo ? P.serieA.intervalo.porCemDias * (150 - P.serieA.intervalo.dias) / 100 : 0);

export const forcaSimetrica = rho => ({ atk: Object.fromEntries(Object.entries(rho).map(([c, r]) => [c, Math.exp(r)])), def: Object.fromEntries(Object.entries(rho).map(([c, r]) => [c, Math.exp(-r)])) });

// Normalizadores de uma competição a partir da força de partida dos participantes. O motor
// de 2026 trabalha com atk e def de média 1 dentro da liga; atk/Ka e def/Kd são esses números.
export const normalizadores = (clubes, forca) => ({ Ka: clubes.reduce((s, c) => s + forca.atk[c], 0) / clubes.length, Kd: clubes.reduce((s, c) => s + forca.def[c], 0) / clubes.length });

// Replay cronológico: prevê cada jogo com a força da véspera e só então atualiza com o placar.
// jogos: em ordem; cada um com casa, fora, gc, gf (null = não jogado). `contexto(jogo)` dá
//   total, pesoCasa   gols esperados do jogo e a fatia do mandante (campo neutro: 0,5)
//   Ka, Kd            normalizadores da liga (em copa e estadual, 1)
//   w | wCasa, wFora  peso da competição na atualização (multiplica os alfas; 0 = não mexe)
// `forca` é alterada no lugar. Devolve um registro por jogo com placar.
export function replay(jogos, forca, contexto, { alpha = CFG_MODELO.alphas[CFG_MODELO.defaultAlpha] } = {}) {
  const out = [], elos = { c: 1500, f: 1500 };
  for (const g of jogos) {
    if (forca.atk[g.casa] === undefined || forca.atk[g.fora] === undefined) throw new Error(`replay: clube sem força de partida em ${g.casa} x ${g.fora}`);
    const c = contexto(g), Ka = c.Ka ?? 1, Kd = c.Kd ?? 1, { mc, mf } = mlDe(c);
    const atk = { c: forca.atk[g.casa] / Ka, f: forca.atk[g.fora] / Ka }, def = { c: forca.def[g.casa] / Kd, f: forca.def[g.fora] / Kd };
    const { lC, lF } = calcL(atk.c, def.c, atk.f, def.f, 0, 0, mc, mf, 0, false, null);
    if (g.gc === null || g.gf === null) continue;
    const p = calcProbs(lC, lF);
    out.push({ jogo: g, lC, lF, pH: p.pH / 100, pD: p.pD / 100, pA: p.pA / 100, gc: g.gc, gf: g.gf });
    const w = c.w ?? 1, wC = c.wCasa ?? w, wF = c.wFora ?? w;
    if (wC > 0 || wF > 0) {
      // updR atualiza os dois lados; com pesos diferentes, cada lado sai da sua própria chamada
      const lado = wx => { const a = { ...atk }, d = { ...def }; elos.c = elos.f = 1500; // o trilho de Elo do motor é inerte no modo ATK/DEF
        updR(elos, a, d, 'c', 'f', g.gc, g.gf, lC, lF, { homeAdv: 0, alphas: { x: { atk: alpha.atk * wx, def: alpha.def * wx, kElo: 0 } } }, 'x', false); return { a, d }; };
      const rc = lado(wC), rf = wF === wC ? rc : lado(wF);
      if (wC > 0) { forca.atk[g.casa] = rc.a.c * Ka; forca.def[g.casa] = rc.d.c * Kd; }
      if (wF > 0) { forca.atk[g.fora] = rf.a.f * Ka; forca.def[g.fora] = rf.d.f * Kd; }
    }
  }
  return out;
}
