// Confrontos de ida e volta de 2022 a 2026 e o motor no ar, para os estudos do jogo de volta
// (eval/volta_mata_mata.mjs, eval/volta_candidatas.mjs). 14/12/2026.
//
//   preverMotor(ano, opt)  previsões fora da amostra: jogos do Brasil pelo fechamento
//                          (eval/consolidado.mjs, com o Paulistão no replay); jogos continentais
//                          pela KIF com o corte de −0,10 dos clubes de fora do Brasil e da
//                          Argentina na Libertadores (eval/integrado.mjs). opt.semAtualizar e
//                          opt.mexer vão aos dois replays.
//   confrontosDe(prevs)    os pares de ida e volta: uma fase (grupo da CBF, seção da Wikipédia)
//                          é de ida e volta quando cada clube está em um par só e cada par tem
//                          dois jogos com o mando trocado. Grupos e quadrangulares (cada clube em
//                          três pares) e fases de jogo único ficam de fora sozinhos.
import { preverEstadual } from '../estadual.mjs';
import { preverIntegrado } from '../integrado.mjs';
import { DESENHO, INTENSIDADE } from '../desenho.mjs';

export const FINAL = { ...DESENHO, sp: true, spDivs: ['C', 'D', 'N'], spA: true, flaPal: true };
export const KI = { memoria: ['A'], troca: ['subiu|A'], flaPal: true };
export const fora2 = x => !!x && x !== 'BRA' && x !== 'ARG';
export const corte = g => (g.comp === 'lib' ? -0.1 * ((fora2(g.casaPais) ? 1 : 0) - (fora2(g.foraPais) ? 1 : 0)) : 0);
export const COMPS_BR = new Set(['B', 'C', 'D', 'CB']), COMPS_CONT = new Set(['lib', 'sula']);
export const chaveJ = g => `${g.comp}|${g.data}|${g.casa}|${g.fora}`;

// todos os jogos do ano: os do Brasil (Séries, Copa do Brasil, Paulistão) e os continentais
export function preverMotor(ano, { semAtualizar = null, mexer = null } = {}) {
  const br = preverEstadual(ano, FINAL, { intensidade: INTENSIDADE, semAtualizar, mexer }).map(r => ({ ...r, chaveFase: `${ano}|${r.jogo.comp}|${r.jogo.grupo}` }));
  const ct = preverIntegrado(ano, KI, { forcaEstr: true, ajuste: corte, semAtualizar, mexer }).filter(r => COMPS_CONT.has(r.jogo.comp)).map(r => ({ ...r, chaveFase: `${ano}|${r.jogo.comp}|${r.jogo.secao}` }));
  return [...br, ...ct];
}
export const daCopa = r => COMPS_BR.has(r.jogo.comp) || COMPS_CONT.has(r.jogo.comp);

export function confrontosDe(prevs) {
  const porFase = {};
  for (const r of prevs) if (daCopa(r) && !r.jogo.liga && !r.jogo.neutro) (porFase[r.chaveFase] ||= []).push(r);
  const confrontos = [], descartadas = [];
  for (const [k, js] of Object.entries(porFase)) {
    const pares = {}, clubes = {};
    for (const r of js) { const par = [r.jogo.casa, r.jogo.fora].sort().join('~'); (pares[par] ||= []).push(r); for (const c of [r.jogo.casa, r.jogo.fora]) (clubes[c] ||= new Set()).add(par); }
    const ok = Object.values(clubes).every(s => s.size === 1) && Object.values(pares).every(v => v.length === 2 && v[0].jogo.casa === v[1].jogo.fora);
    if (!ok) { if (Object.values(pares).some(v => v.length === 2)) descartadas.push(`${k} (${js.length} jogos)`); continue; }
    for (const v of Object.values(pares)) { const [ida, volta] = [...v].sort((a, b) => a.jogo.data.localeCompare(b.jogo.data)); if (ida.jogo.data === volta.jogo.data) throw new Error(`idavolta: ida e volta no mesmo dia em ${k}`); confrontos.push({ fase: k, ida, volta }); }
  }
  return { confrontos, descartadas };
}

// Poisson e a distribuição da diferença X − Y (X ~ Poisson(lx), Y ~ Poisson(ly)), como objeto {d: p}
export const NMAX = 25;
export const pmf = (l, n = NMAX) => { const v = new Float64Array(n + 1); v[0] = Math.exp(-l); for (let k = 1; k <= n; k++) v[k] = v[k - 1] * l / k; return v; };
export const difDe = (lx, ly) => { const a = pmf(lx), b = pmf(ly), d = {}; for (let x = 0; x <= NMAX; x++) for (let y = 0; y <= NMAX; y++) d[x - y] = (d[x - y] || 0) + a[x] * b[y]; return d; };
// L, P, T de quem lidera por s gols antes do jogo, com λ do líder e do perseguidor neste jogo
export function lpt(lL, lT, s) {
  const d = difDe(lL, lT); let pL = 0, pP = 0, pT = 0;
  for (const [k, q] of Object.entries(d)) { const t = Number(k) + s; if (t > 0) pL += q; else if (t === 0) pP += q; else pT += q; }
  const tot = pL + pP + pT; return { pL: pL / tot, pP: pP / tot, pT: pT / tot };
}
