// Força de partida dos clubes brasileiros (decisão 8), ajustada por Poisson log-linear nos
// jogos das Séries A a D e da Copa do Brasil dos anos de treino:
//
//   gols do mandante  = exp(mu[comp] + mando[comp] + ρ[mandante] − ρ[visitante])
//   gols do visitante = exp(mu[comp] − ρ[mandante] + ρ[visitante])
//   ρ[clube, ano] = degrau da divisão                                   (nível; A = 0)
//                 + memória[divisão] × desvio do clube no ano anterior   (só quem ficou na divisão)
//                 + ajuste de quem trocou de divisão                     (caiu, subiu, estreia na D)
//                 + degrau do estado                                     (só Série D e sem série)
//                 + G4 de quatro anos × vezes no G4 da Série A de ano−5 a ano−2, ÷ 4  (só na Série A; fora do motor desde 14/12)
//                 + intervalo × desvio × (150 − dias entre a última rodada do ano anterior e a primeira)/100  (Série A)
//                 + bônus de Flamengo e Palmeiras                                (Série A)
//
// Dentro de uma liga o degrau da divisão se cancela: quem o identifica são os jogos entre
// divisões, e esses só existem na Copa do Brasil. O "desvio" é pontos por jogo na fase de
// liga menos a média da liga. O degrau do estado é encolhido por ridge, com a força do
// encolhimento escolhida por verossimilhança num ano de fora DENTRO do treino.
import { carregarBrasil, SERIES } from './dados.mjs';
import { ajustar, errosPadrao, logVer } from './poisson.mjs';

const COMPS = ['A', 'B', 'C', 'D', 'CB', 'SP']; // SP = Paulistão, só quando os jogos dele entram como extras
const UFS = ['AC', 'AL', 'AM', 'AP', 'BA', 'CE', 'DF', 'ES', 'GO', 'MA', 'MG', 'MS', 'MT', 'PA', 'PB', 'PE', 'PI', 'PR', 'RJ', 'RN', 'RO', 'RR', 'RS', 'SC', 'SE', 'SP', 'TO'];
const TROCAS = ['caiu|B', 'caiu|C', 'caiu|D', 'subiu|A', 'subiu|B', 'subiu|C', 'novo|D'];
let n = 0;
export const COL = {
  mu: Object.fromEntries(COMPS.map(c => [c, n++])), mando: Object.fromEntries(COMPS.map(c => [c, n++])),
  nivel: Object.fromEntries(['B', 'C', 'D', 'N'].map(c => [c, n++])), memoria: Object.fromEntries(SERIES.map(c => [c, n++])),
  troca: Object.fromEntries(TROCAS.map(c => [c, n++])), uf: Object.fromEntries(UFS.map(c => [c, n++])),
  // degrau paulista: quanto o clube de São Paulo de cada divisão está acima da média nacional dela
  sp: Object.fromEntries(['B', 'C', 'D', 'N'].map(c => [c, n++])),
  // desconto do clube de Série A DENTRO do Paulistão (elenco de pré-temporada): vale só nos
  // jogos do estadual, não é força do clube
  spA: n++,
  // Série B, testes de 03/12: rebaixado separado pela posição na Série A do ano anterior
  // (17º–18º e 19º–20º), inclinação no desvio que o rebaixado teve na A, e clube do G12 na B
  caiuB: { '17-18': n++, '19-20': n++ }, caiuBdev: n++, g12B: n++,
  // Série A, 14/12/2026 (eval/elite.mjs): vezes no G4 da Série A nos quatro anos antes do último,
  // de 0 a 1; a memória de um ano continua cuidando do último
  elite: n++,
  // Série A, 14/12/2026 (eval/memoria_intervalo.mjs), no lugar do G4: a memória cresce quando o
  // intervalo entre os campeonatos encurta, e um bônus para Flamengo e Palmeiras
  intervalo: n++, flaPal: n++,
  // 15/12/2026 (eval/estaduais_simples2.mjs): bônus de grupos de clubes por estado e divisão, na
  // força de partida (v.bonus = { 'UF|div': casa }); oito casas livres
  bonus: Array.from({ length: 8 }, () => n++),
  // 15/12/2026 (eval/estaduais_simples2_bonus_est.mjs): bônus do clube da Série D e do sem série
  // só DENTRO dos estaduais (como o desconto da Série A, não é força do clube)
  estDN: n++,
};
export const P = n;
export const RIDGES_UF = [10, 30, 100, 300];

// variante: { memoria, troca, uf }  (o degrau da divisão entra sempre). memoria e troca
// aceitam true (todas as séries) ou a lista das que valem: ['A'], ['subiu|A'].
const vale = (opt, chave) => opt === true || (Array.isArray(opt) && opt.includes(chave));
export function xClube(sit, v) {
  const x = [], kt = `${sit.tipo}|${sit.div}`;
  // nEqD (15/12/2026, eval/estaduais_simples.mjs, parte 6): o sem série com o degrau da Série D
  // (nEqDUfs: só nesses estados)
  const nD = v.nEqD || (v.nEqDUfs && v.nEqDUfs.includes(sit.uf));
  if (sit.div !== 'A') x.push([COL.nivel[nD && sit.div === 'N' ? 'D' : sit.div], 1]);
  if (v.bonus && sit.uf) { const k = v.bonus[`${sit.uf}|${sit.div}`]; if (k !== undefined) x.push([COL.bonus[k], 1]); }
  if (sit.tipo === 'ficou' && sit.dev && vale(v.memoria, sit.div)) x.push([COL.memoria[sit.div], sit.dev]);
  if (kt === 'caiu|B' && v.caiuB === 'posicao' && sit.posAnt) x.push([COL.caiuB[sit.posAnt <= 18 ? '17-18' : '19-20'], 1]);
  else if (COL.troca[kt] !== undefined && vale(v.troca, kt)) x.push([COL.troca[kt], 1]);
  if (kt === 'caiu|B' && v.caiuB === 'desvio' && sit.devAnt !== null) x.push([COL.caiuBdev, sit.devAnt]);
  if (v.g12B && sit.div === 'B' && sit.g12) x.push([COL.g12B, 1]);
  if (v.elite && sit.div === 'A' && sit.g4) x.push([COL.elite, sit.g4 / 4]);
  // intervalo: true = coeficiente próprio; número k = forma fixa, a memória vale memória × (1 + k·(150 − dias)/100)
  if (v.intervalo && sit.tipo === 'ficou' && sit.dev && sit.div === 'A') { if (sit.intervalo === null || sit.intervalo === undefined) throw new Error('sementes: Série A sem intervalo');
    const z = (150 - sit.intervalo) / 100; if (v.intervalo === true) x.push([COL.intervalo, sit.dev * z]); else { const k = x.findIndex(([j]) => j === COL.memoria.A); if (k < 0) throw new Error('sementes: forma fixa do intervalo sem a memória da Série A'); x[k] = [COL.memoria.A, x[k][1] * (1 + v.intervalo * z)]; } }
  if (v.flaPal && sit.div === 'A' && sit.flaPal) x.push([COL.flaPal, 1]);
  // estado: true = só Série D e sem série; ou a lista das divisões em que o degrau do estado vale
  const ufDivs = v.uf === true ? ['D', 'N'] : Array.isArray(v.uf) ? v.uf : null;
  if (ufDivs && ufDivs.includes(sit.div) && sit.uf && COL.uf[sit.uf] !== undefined) x.push([COL.uf[sit.uf], 1]);
  // degrau paulista: `spDivs` (opcional) restringe as divisões em que ele vale
  if (v.sp && sit.uf === 'SP' && COL.sp[sit.div] !== undefined && (!v.spDivs || v.spDivs.includes(sit.div))) x.push([COL.sp[sit.div], 1]);
  return x;
}

// extras: jogos de outra competição já no formato da base (o Paulistão); sit: de onde vem a
// situação do clube (padrão: a base brasileira).
function linhas(anos, v, { extras = [], sit = null } = {}) {
  const B = carregarBrasil(), out = [], sitDe = sit || B.situacao;
  for (const g of [...B.jogos, ...extras]) {
    if (!anos.includes(g.ano) || g.gc === null || g.gf === null) continue;
    const sc = sitDe(g.casa, g.ano), sf = sitDe(g.fora, g.ano), xc = xClube(sc, v), xf = xClube(sf, v);
    if (v.spA && g.comp === 'SP') { if (sc.div === 'A') xc.push([COL.spA, 1]); if (sf.div === 'A') xf.push([COL.spA, 1]); }
    // estDN: true = os quatro estados; 'SP' = só os clubes paulistas (no Paulistão)
    if (v.estDN && g.comp === 'SP') { const ok = x => ['D', 'N'].includes(x.div) && (v.estDN === true || x.uf === v.estDN); if (ok(sc)) xc.push([COL.estDN, 1]); if (ok(sf)) xf.push([COL.estDN, 1]); }
    const dif = [...xc, ...xf.map(([j, u]) => [j, -u])];
    out.push({ y: g.gc, x: [[COL.mu[g.comp], 1], [COL.mando[g.comp], 1], ...dif] });
    out.push({ y: g.gf, x: [[COL.mu[g.comp], 1], ...dif.map(([j, u]) => [j, -u])] });
  }
  return out;
}
const ridgeDe = lam => { const r = new Array(P).fill(0); for (const u of UFS) r[COL.uf[u]] = lam; return r; };

export function ajustarSementes(anos, v, opt = {}) {
  let lam = 0;
  // opt.lam (15/12/2026): o encolhimento do estado dado, sem a escolha por validação
  if (v.uf && opt.lam !== undefined) lam = opt.lam;
  else if (v.uf) {
    // escolhe o encolhimento do estado deixando um ano de fora dentro do próprio treino
    let melhor = -Infinity;
    for (const cand of RIDGES_UF) {
      let ll = 0;
      for (const fora of anos) { const f = ajustar(linhas(anos.filter(a => a !== fora), v, opt), P, { ridge: ridgeDe(cand) }); ll += logVer(linhas([fora], v, opt), f.b); }
      if (ll > melhor) { melhor = ll; lam = cand; }
    }
  }
  const L = linhas(anos, v, opt), ridge = ridgeDe(lam), f = ajustar(L, P, { ridge });
  return { b: f.b, ep: errosPadrao(L, f.b, ridge), ridgeUf: lam, jogos: L.length / 2 };
}

// A que peça da partida cada coluna pertence: 'nivel', 'memoria|A', 'troca|D', 'uf', 'sp'.
const GRUPO = {};
for (const j of Object.values(COL.nivel)) GRUPO[j] = 'nivel';
for (const [k, j] of Object.entries(COL.memoria)) GRUPO[j] = `memoria|${k}`;
for (const [k, j] of Object.entries(COL.troca)) GRUPO[j] = `troca|${k.split('|')[1]}`;
for (const j of Object.values(COL.uf)) GRUPO[j] = 'uf';
for (const j of Object.values(COL.sp)) GRUPO[j] = 'sp';
for (const j of [...Object.values(COL.caiuB), COL.caiuBdev]) GRUPO[j] = 'troca|B';
GRUPO[COL.g12B] = 'g12|B';
GRUPO[COL.elite] = 'elite|A';
GRUPO[COL.intervalo] = 'memoria|A';
GRUPO[COL.flaPal] = 'flaPal|A';
for (const j of COL.bonus) GRUPO[j] = 'bonus';
export const grupoDe = j => GRUPO[j];
// intensidade: { peça: multiplicador } aplicado ao coeficiente ajustado na hora de montar a
// força de partida (1 = como ajustado; 0,5 = metade do efeito). O ajuste em si não muda.
export const rhoDe = (sit, v, b, intensidade = null) => xClube(sit, v).reduce((s, [j, u]) => s + b[j] * u * (intensidade ? intensidade[GRUPO[j]] ?? 1 : 1), 0);
// Contexto de copa tirado do ajuste: gols de um jogo entre iguais e a fatia do mandante.
export const contextoDe = (b, comp) => { const e = Math.exp(b[COL.mando[comp]]); return { total: Math.exp(b[COL.mu[comp]]) * (1 + e), pesoCasa: e / (1 + e) }; };
export { UFS, TROCAS, COMPS };
