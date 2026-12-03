// Replay cronológico de várias competições com o motor: prevê cada jogo com a força que os
// clubes tinham na véspera e só então atualiza a força com o placar.
//
// A força de cada clube é GLOBAL (vale em qualquer competição) e fica em dois números na
// escala do motor: atk (maior = ataca melhor) e def (menor = defende melhor). Partida
// simétrica quer dizer atk = e^ρ e def = e^−ρ.
//
// Cada jogo traz o seu contexto:
//   total, pesoCasa   gols esperados do jogo e a fatia do mandante (campo neutro: 0,5)
//   Ka, Kd            normalizadores da liga. O motor de 2026 trabalha com atk e def de média
//                     1 dentro da liga; aqui atk/Ka e def/Kd são esses números, com Ka e Kd
//                     tirados da força de partida dos participantes. Em copa, Ka = Kd = 1.
//   w                 peso da competição na atualização (multiplica os alfas; 0 = não mexe)
//   wCasa, wFora      opcionais: peso de cada lado, quando só um deles deve aprender com o
//                     jogo (o brasileiro num jogo continental, por exemplo). Padrão: w.
//
// calcL, calcProbs e updR são os do motor, sem tocar. Com uma liga só, partida igual e
// w = 1, este replay É o walk-forward do brasileiro-2026 (test/replay.test.mjs).
import { calcL, calcProbs, updR, mlDe } from '../../engine/core.mjs';
import { CFG_MODELO } from '../../engine/config.mjs';

export const forcaSimetrica = rho => ({ atk: Object.fromEntries(Object.entries(rho).map(([c, r]) => [c, Math.exp(r)])), def: Object.fromEntries(Object.entries(rho).map(([c, r]) => [c, Math.exp(-r)])) });

// Normalizadores de uma liga a partir da força de partida dos participantes.
export const normalizadores = (clubes, forca) => ({ Ka: clubes.reduce((s, c) => s + forca.atk[c], 0) / clubes.length, Kd: clubes.reduce((s, c) => s + forca.def[c], 0) / clubes.length });

// jogos: em ordem; cada um com casa, fora, gc, gf (null = não jogado) e o que `contexto`
// precisar. `forca` é alterada no lugar. Devolve um registro por jogo com placar.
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
