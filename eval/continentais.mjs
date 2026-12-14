// ESTUDO: força de clube estrangeiro nas copas continentais (decisão 10).
//
//   node eval/continentais.mjs
//
// Pergunta: o que prevê melhor um jogo de Libertadores ou Sul-Americana — todos iguais, o
// degrau do país, ou o degrau do país mais a ordem do clube dentro do país?
//
// Como: para cada ano de 2022 a 2025, os degraus são ajustados nos outros três anos (Poisson
// log-linear: gols = exp(mu + mando + força própria − força adversária)) e o ano de fora é
// previsto pelo motor, em ordem de data, com a força aprendendo jogo a jogo. 2026 é previsto
// com os degraus de 2022–2025 e só confirma. A régua é a R1 (eval/lib/metricas.mjs).
//
// Candidatas, cada uma contra a anterior adotada:
//   P0  todos iguais (só gols médios e mando)
//   P1  + degrau do país (Brasil = 0)
//   P2  + inclinação na ordem do clube dentro do país: log(ordem) [P2log] ou ordem [P2lin]
//   H1  + mando por país do mandante (altitude), encolhido para o mando comum
//   ALT + altitude do jogo: força extra do mandante proporcional à "subida" do visitante
//       (quilômetros acima de 1.500 m a que ele não está acostumado) [ALTlin], ou um degrau
//       fixo quando a sede está a 2.500 m ou mais e o visitante vem de menos de 1.500 m
//       [ALTdeg]. As duas formas foram escritas antes de rodar. A força extra entra dos dois
//       lados: gols do mandante × e^γ, gols do visitante × e^−γ.
//       ALT2 foi escrita DEPOIS de ver que a reta erra a forma (forte demais entre 1 e 2 km de
//       subida, fraca demais acima de 2): duas inclinações, uma para a subida até 2.800 m e
//       outra para a subida acima de 2.800 m. O nó está no vão sem sedes entre Quito (2.800)
//       e Huancayo (3.260).
//   W   peso do jogo continental na atualização da força: 0, 0,5 e 2 contra 1
//   P3  (13/12/2026, ao lado: não muda o que está adotado) a força do clube estrangeiro nas
//       copas da Conmebol: κ·√(pontos + histórico), a mesma medida do modelo de títulos
//       nacionais (scripts/fontes/campeoes_nacionais.mjs: pontos nas duas copas de 2016 até o
//       ano anterior, em milhares, cada ano valendo 0,7 do seguinte, mais o coeficiente
//       histórico). A forma veio pronta de lá, escrita antes de rodar aqui; uma candidata só.
//       Só para clube de fora do Brasil: o brasileiro tem a força das ligas. Contra a adotada
//       (país + altitude), pela mesma R1. É a "ordem dentro do país" da decisão 10 com um
//       sinal que não existia em 03/12: o ranking da Conmebol refeito dos jogos.
import fs from 'node:fs';
import path from 'node:path';
import { RAIZ } from './lib/dados.mjs';
import { carregarContinentais, SIGLAS, PISO_ALTITUDE } from './lib/continentais.mjs';
import { ajustar, errosPadrao } from './lib/poisson.mjs';
import { replay, forcaSimetrica } from './lib/replay.mjs';
import { regraR1, linhaR1, ANOS_ESCOLHA, ANO_CONFIRMA, brier, media } from './lib/metricas.mjs';
import { montar, DECAIMENTO_PONTOS } from '../scripts/fontes/campeoes_nacionais.mjs';
import { chave as chaveDoRanking } from '../scripts/fontes/ranking_conmebol.mjs';

const D = carregarContinentais();
// força do clube nas copas da Conmebol antes de cada ano (candidata P3)
{ const { antesDe } = montar(0.85, DECAIMENTO_PONTOS);
  for (const [ano, C] of Object.entries(D.clubes)) for (const c of Object.values(C)) { const f = antesDe(chaveDoRanking(c.nome, c.pais), Number(ano)); c.forca = Math.sqrt(f.d + f.h); c.forcaRecente = Math.sqrt(f.d); } }
const PAIS_LIVRES = SIGLAS.filter(s => s !== 'BRA');
const RIDGE_MANDO = 40; // desvio a priori de 0,16 no log do mando de cada país, fixado antes de rodar
// colunas: 0 mu, 1 mando, 2..10 países, 11 inclinação da ordem, 12..21 mando por país, 22 e 23 altitude, 24 força do clube estrangeiro
const COL = { mu: 0, mando: 1, pais: Object.fromEntries(PAIS_LIVRES.map((s, i) => [s, 2 + i])), ordem: 11, mandoPais: Object.fromEntries(SIGLAS.map((s, i) => [s, 12 + i])), alt: 22, alt2: 23, forca: 24 }, P = 25, NO = 2800;
const lim = (x, a, b) => Math.min(Math.max(x, a), b);
// [parcela da primeira inclinação, parcela da segunda] de cada jogo, conforme a forma
const altDe = (g, v) => {
  if (!v.altitude || g.neutro || g.altVisitante === null || g.altVisitante === undefined) return [0, 0];
  if (v.altitude === 'lin') return [g.subida, 0];
  if (v.altitude === 'deg') return [g.degrau, 0];
  return [Math.max(0, lim(g.altSede, PISO_ALTITUDE, NO) - lim(g.altVisitante, PISO_ALTITUDE, NO)) / 1000, Math.max(0, Math.max(g.altSede, NO) - Math.max(g.altVisitante, NO)) / 1000];
};
const xAlt = (g, v) => { const [a, b] = altDe(g, v); return [...(a ? [[COL.alt, a]] : []), ...(b ? [[COL.alt2, b]] : [])]; };
const fOrd = { log: o => Math.log(o), lin: o => o - 1 };

// variante: { pais, ordem: null|'log'|'lin', mandoPais, forca }
function xClube(c, v) { const x = []; if (v.pais && c.pais !== 'BRA') x.push([COL.pais[c.pais], 1]); if (v.ordem) x.push([COL.ordem, fOrd[v.ordem](c.ord)]); if (v.forca && c.pais !== 'BRA') x.push([COL.forca, c.forca]); return x; }
function ajustarNivel(anos, v) {
  const linhas = [];
  for (const g of D.jogos) {
    if (!anos.includes(g.ano) || g.prorrogacao) continue;
    const xc = xClube(D.clubes[g.ano][g.casa], v), xf = xClube(D.clubes[g.ano][g.fora], v);
    const dif = [...xc, ...xf.map(([j, u]) => [j, -u]), ...xAlt(g, v)];
    const mando = g.neutro ? [] : [[COL.mando, 1], ...(v.mandoPais ? [[COL.mandoPais[g.casaPais], 1]] : [])];
    linhas.push({ y: g.gc, x: [[COL.mu, 1], ...mando, ...dif] });
    linhas.push({ y: g.gf, x: [[COL.mu, 1], ...dif.map(([j, u]) => [j, -u])] });
  }
  const ridge = new Array(P).fill(0); for (const s of SIGLAS) ridge[COL.mandoPais[s]] = RIDGE_MANDO;
  const fit = ajustar(linhas, P, { ridge });
  return { b: fit.b, ep: errosPadrao(linhas, fit.b, ridge), n: linhas.length / 2 };
}
const rhoDe = (c, v, b) => xClube(c, v).reduce((s, [j, u]) => s + b[j] * u, 0);

export function prever(ano, anosTreino, v, w = 1) {
  const { b } = ajustarNivel(anosTreino, v);
  const forca = forcaSimetrica(Object.fromEntries(Object.entries(D.clubes[ano]).map(([k, c]) => [k, rhoDe(c, v, b)])));
  const jogos = D.jogos.filter(g => g.ano === ano).map(g => (g.prorrogacao ? { ...g, gc: Math.min(g.gc, g.gf), gf: Math.min(g.gc, g.gf) } : g));
  const ctx = g => { const h = g.neutro ? 0 : b[COL.mando] + (v.mandoPais ? b[COL.mandoPais[g.casaPais]] : 0), [a1, a2] = altDe(g, v), a = b[COL.alt] * a1 + b[COL.alt2] * a2, mc = Math.exp(b[COL.mu] + h + a), mf = Math.exp(b[COL.mu] - a); return { total: mc + mf, pesoCasa: mc / (mc + mf), w: g.prorrogacao ? 0 : w }; };
  return replay(jogos, forca, ctx);
}
export const treino = ano => ANOS_ESCOLHA.filter(a => a !== ano);
const rodar = (v, w = 1) => Object.fromEntries([...ANOS_ESCOLHA, ANO_CONFIRMA].map(a => [a, prever(a, treino(a), v, w)]));

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(RAIZ, 'eval', 'continentais.mjs')) {
  const V = { P0: {}, P1: { pais: true }, P2log: { pais: true, ordem: 'log' }, P2lin: { pais: true, ordem: 'lin' } };
  const R = {}; for (const [k, v] of Object.entries(V)) R[k] = rodar(v);
  const saida = { regua: 'R1', brier: {}, comparacoes: {}, coeficientes: {} };
  const bri = r => Object.fromEntries([...ANOS_ESCOLHA, ANO_CONFIRMA].map(a => [a, +media(r[a].map(x => brier(x, x.gc, x.gf))).toFixed(4)]));
  const cmp = (nome, cand, base) => { const r = regraR1(cand, base); saida.comparacoes[nome] = r; console.log(linhaR1(nome, r)); return r; };

  console.log(`Copas continentais: ${D.jogos.length} jogos, ${ANOS_ESCOLHA.map(a => D.jogos.filter(g => g.ano === a).length).join('+')} na escolha e ${D.jogos.filter(g => g.ano === ANO_CONFIRMA).length} em 2026\n`);
  for (const k of Object.keys(V)) { saida.brier[k] = bri(R[k]); console.log(`Brier ${k.padEnd(6)} ${JSON.stringify(saida.brier[k])}`); }
  console.log('');
  let adotada = 'P0';
  if (cmp('P1 (país) × P0', R.P1, R.P0).adota) adotada = 'P1';
  const rLog = cmp(`P2log × ${adotada}`, R.P2log, R[adotada]), rLin = cmp(`P2lin × ${adotada}`, R.P2lin, R[adotada]);
  cmp('P2lin × P2log', R.P2lin, R.P2log);
  // entre log e linear, mesma complexidade: fica a que passa; se as duas passam, a de melhor agregado
  if (rLog.adota || rLin.adota) adotada = rLog.adota && (!rLin.adota || rLog.agregado.media <= rLin.agregado.media) ? 'P2log' : 'P2lin';
  const vH = { ...V[adotada], mandoPais: true }; R.H1 = rodar(vH); saida.brier.H1 = bri(R.H1);
  const adotaH = cmp(`H1 (mando por país) × ${adotada}`, R.H1, R[adotada]).adota;
  let vFinal = adotaH ? vH : V[adotada], base = adotaH ? R.H1 : R[adotada];
  // altitude do jogo, as duas formas contra a base; e os cortes para leitura
  const naSerra = x => x.jogo.altSede >= PISO_ALTITUDE, comSubida = x => x.jogo.subida > 0, brNaSerra = x => x.jogo.subida > 0 && x.jogo.foraPais === 'BRA';
  const rAlt = {};
  for (const forma of ['lin', 'deg']) {
    const k = 'ALT' + forma, v = { ...vFinal, altitude: forma }; R[k] = rodar(v); saida.brier[k] = bri(R[k]);
    rAlt[forma] = cmp(`${k} (altitude do jogo) × ${adotaH ? 'H1' : adotada}`, R[k], base);
    console.log('     ' + linhaR1('só jogos com subida do visitante', (saida.comparacoes[`${k} [com subida]`] = regraR1(R[k], base, comSubida))));
    console.log('     ' + linhaR1('só brasileiro subindo', (saida.comparacoes[`${k} [brasileiro subindo]`] = regraR1(R[k], base, brNaSerra))));
    console.log('     ' + linhaR1('jogos sem subida (não deveria mudar)', regraR1(R[k], base, x => !comSubida(x))));
    for (const [rot, anos] of [['2022-2025', ANOS_ESCOLHA], ['2022-2026', [...ANOS_ESCOLHA, ANO_CONFIRMA]]]) { const f = ajustarNivel(anos, v); (saida.altitude ||= {})[`${k} ${rot}`] = { gama: +f.b[COL.alt].toFixed(4), ep: +f.ep[COL.alt].toFixed(4) };
      console.log(`     γ ${rot}: ${f.b[COL.alt].toFixed(3)} ± ${f.ep[COL.alt].toFixed(3)} por ${forma === 'lin' ? 'km de subida' : 'jogo no degrau'}` + (forma === 'lin' ? ` → La Paz para clube do nível do mar (2,14 km): gols do mandante ×${Math.exp(2.14 * f.b[COL.alt]).toFixed(2)}, do visitante ×${Math.exp(-2.14 * f.b[COL.alt]).toFixed(2)}` : ` → gols do mandante ×${Math.exp(f.b[COL.alt]).toFixed(2)}, do visitante ×${Math.exp(-f.b[COL.alt]).toFixed(2)}`)); }
  }
  cmp('ALTlin × ALTdeg', R.ALTlin, R.ALTdeg);
  let formaAlt = rAlt.lin.adota && (!rAlt.deg.adota || rAlt.lin.agregado.media <= rAlt.deg.agregado.media) ? 'lin' : rAlt.deg.adota ? 'deg' : null;
  // duas inclinações (definida depois de ver as faixas): contra a base e contra a forma adotada
  { const v = { ...vFinal, altitude: 'duas' }; R.ALT2 = rodar(v); saida.brier.ALT2 = bri(R.ALT2);
    cmp(`ALT2 (duas inclinações) × ${adotaH ? 'H1' : adotada}`, R.ALT2, base);
    const r2 = formaAlt ? cmp(`ALT2 × ALT${formaAlt}`, R.ALT2, R['ALT' + formaAlt]) : null;
    console.log('     ' + linhaR1('só jogos com subida do visitante', (saida.comparacoes['ALT2 [com subida]'] = regraR1(R.ALT2, base, comSubida))));
    for (const [rot, anos] of [['2022-2025', ANOS_ESCOLHA], ['2022-2026', [...ANOS_ESCOLHA, ANO_CONFIRMA]]]) { const f = ajustarNivel(anos, v); saida.altitude[`ALT2 ${rot}`] = { ate2800: +f.b[COL.alt].toFixed(4), epAte: +f.ep[COL.alt].toFixed(4), acima2800: +f.b[COL.alt2].toFixed(4), epAcima: +f.ep[COL.alt2].toFixed(4) };
      const ef = (k1, k2) => { const x = f.b[COL.alt] * k1 + f.b[COL.alt2] * k2; return `mandante ×${Math.exp(x).toFixed(2)}, visitante ×${Math.exp(-x).toFixed(2)}`; };
      console.log(`     γ ${rot}: até 2.800 m ${f.b[COL.alt].toFixed(3)} ± ${f.ep[COL.alt].toFixed(3)} por km; acima ${f.b[COL.alt2].toFixed(3)} ± ${f.ep[COL.alt2].toFixed(3)} por km → clube do nível do mar em Bogotá (2.640): ${ef(1.14, 0)}; Quito (2.800): ${ef(1.3, 0)}; Cusco (3.400): ${ef(1.3, 0.6)}; La Paz (3.640): ${ef(1.3, 0.84)}; El Alto (4.090): ${ef(1.3, 1.29)}`); }
    if (r2 && r2.adota) formaAlt = 'duas'; }
  if (formaAlt) { vFinal = { ...vFinal, altitude: formaAlt }; base = R['ALT' + formaAlt]; }
  saida.altitudeAdotada = formaAlt;
  console.log(`  jogos na serra (sede ≥ 1.500 m): ${ANOS_ESCOLHA.reduce((s, a) => s + R.P0[a].filter(naSerra).length, 0)} em 2022–25, ${R.P0[ANO_CONFIRMA].filter(naSerra).length} em 2026; com subida do visitante: ${ANOS_ESCOLHA.reduce((s, a) => s + R.P0[a].filter(comSubida).length, 0)} e ${R.P0[ANO_CONFIRMA].filter(comSubida).length}`);
  for (const w of [0, 0.5, 2]) { const r = rodar(vFinal, w); saida.brier['w' + w] = bri(r); cmp(`peso ${w} × peso 1`, r, base); }
  // só brasileiros contra estrangeiros, para ver onde o degrau do país pesa
  const misto = x => (x.jogo.casaPais === 'BRA') !== (x.jogo.foraPais === 'BRA');
  console.log(linhaR1(`\n[só jogos Brasil × estrangeiro] ${adotaH ? 'H1' : adotada} × P0`, regraR1(base, R.P0, misto)));

  // Coeficientes para o app: ajuste com 2022–2025 (o que previu 2026) e com 2022–2026 (o que vale para 2027).
  for (const [rot, anos] of [['2022-2025', ANOS_ESCOLHA], ['2022-2026', [...ANOS_ESCOLHA, ANO_CONFIRMA]]]) {
    const f = ajustarNivel(anos, vFinal), e = Math.exp(f.b[COL.mando]);
    saida.coeficientes[rot] = { variante: vFinal, jogos: f.n, total: +(Math.exp(f.b[COL.mu]) * (1 + e)).toFixed(3), pesoCasa: +(e / (1 + e)).toFixed(3),
      pais: Object.fromEntries(PAIS_LIVRES.map(s => [s, { rho: +f.b[COL.pais[s]].toFixed(3), ep: +f.ep[COL.pais[s]].toFixed(3) }])),
      ordem: vFinal.ordem ? { forma: vFinal.ordem, kappa: +f.b[COL.ordem].toFixed(4), ep: +f.ep[COL.ordem].toFixed(4) } : null,
      mandoPais: vFinal.mandoPais ? Object.fromEntries(SIGLAS.map(s => [s, +f.b[COL.mandoPais[s]].toFixed(3)])) : null };
    console.log(`\nCoeficientes ${rot} (${f.n} jogos): total ${saida.coeficientes[rot].total}, pesoCasa ${saida.coeficientes[rot].pesoCasa}`);
    console.log('  país (ρ, Brasil = 0): ' + PAIS_LIVRES.map(s => `${s} ${f.b[COL.pais[s]].toFixed(2)}±${f.ep[COL.pais[s]].toFixed(2)}`).join('  '));
    if (vFinal.ordem) console.log(`  ordem (${vFinal.ordem}): ${f.b[COL.ordem].toFixed(4)} ± ${f.ep[COL.ordem].toFixed(4)}`);
    if (vFinal.altitude) { saida.coeficientes[rot].altitude = { forma: vFinal.altitude, gama: +f.b[COL.alt].toFixed(4), ep: +f.ep[COL.alt].toFixed(4), ...(vFinal.altitude === 'duas' ? { gamaAcima: +f.b[COL.alt2].toFixed(4), epAcima: +f.ep[COL.alt2].toFixed(4), no: NO } : {}) }; console.log(`  altitude (${vFinal.altitude}): ${f.b[COL.alt].toFixed(3)} ± ${f.ep[COL.alt].toFixed(3)}` + (vFinal.altitude === 'duas' ? ` até ${NO} m; ${f.b[COL.alt2].toFixed(3)} ± ${f.ep[COL.alt2].toFixed(3)} acima` : '')); }
    if (vFinal.mandoPais) console.log('  mando por país (desvio no log): ' + SIGLAS.map(s => `${s} ${f.b[COL.mandoPais[s]].toFixed(2)}`).join('  '));
  }
  // P3, ao lado: a força do clube estrangeiro nas copas da Conmebol, contra a adotada
  { const v = { ...vFinal, forca: true }, R3 = rodar(v), r = cmp('\nP3 (força do clube estrangeiro nas copas da Conmebol) × adotada', R3, base);
    saida.brier.P3 = bri(R3); saida.forcaDoClube = { adota: r.adota, cortes: {}, coeficientes: {} };
    for (const [rot, f] of [['sem brasileiro em campo', x => x.jogo.casaPais !== 'BRA' && x.jogo.foraPais !== 'BRA'], ['Brasil × estrangeiro', misto], ['com argentino', x => x.jogo.casaPais === 'ARG' || x.jogo.foraPais === 'ARG'], ['Libertadores', x => x.jogo.copa === 'lib'], ['Sul-Americana', x => x.jogo.copa === 'sula'], ['mata-mata', x => x.jogo.papel === 'finais']]) console.log('     ' + linhaR1(rot, (saida.forcaDoClube.cortes[rot] = regraR1(R3, base, f))));
    for (const [rot, anos] of [['2022-2025', ANOS_ESCOLHA], ['2022-2026', [...ANOS_ESCOLHA, ANO_CONFIRMA]]]) { const f = ajustarNivel(anos, v);
      saida.forcaDoClube.coeficientes[rot] = { kappa: +f.b[COL.forca].toFixed(4), ep: +f.ep[COL.forca].toFixed(4), pais: Object.fromEntries(PAIS_LIVRES.map(s => [s, +f.b[COL.pais[s]].toFixed(3)])) };
      console.log(`     κ ${rot}: ${f.b[COL.forca].toFixed(3)} ± ${f.ep[COL.forca].toFixed(3)} por √(mil pontos); país com a força do clube: ` + PAIS_LIVRES.map(s => `${s} ${f.b[COL.pais[s]].toFixed(2)}`).join('  ')); } }
  saida.adotada = { nivel: adotada, mandoPorPais: adotaH };
  fs.writeFileSync(path.join(RAIZ, 'eval', 'out', 'continentais.json'), JSON.stringify(saida, null, 1) + '\n');
}
