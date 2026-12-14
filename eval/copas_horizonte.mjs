// O DRIFT NAS COPAS: Copa do Brasil, Libertadores e Sul-Americana, 2022–2026.
//
//   node eval/copas_horizonte.mjs        (alguns minutos)
//
// Pergunta do dono em 04/12/2026, depois de decidir o drift das ligas (preso nas Séries A, B e
// C, solto na D): "dá para testar as copas também?". É a porteira de mata-mata que o registro
// tinha como pendente, na parte que diz respeito ao drift.
//
// O QUE É MEDIDO. Em seis cortes por ano, na véspera de uma fase, simula-se o resto da copa e
// compara-se a chance anunciada de cada clube chegar a cada fase seguinte, e de ser campeão,
// com o que aconteceu:
//   CB32     Copa do Brasil, véspera da fase com 32 clubes (a 3ª até 2025, a 5ª em 2026)
//   CB16     Copa do Brasil, véspera das oitavas
//   LIBg     Libertadores, véspera da fase de grupos (os grupos reais)
//   LIB16    Libertadores, véspera das oitavas
//   SULAg    Sul-Americana, véspera da fase de grupos: só "vence o grupo" (depois dos grupos
//            entram clubes da Libertadores que o corte não conhece)
//   SULA16   Sul-Americana, véspera das oitavas
// A fase do corte usa os confrontos e os grupos REAIS, com o mando real; as fases seguintes
// são sorteadas a cada simulação, como o motor faz (nas copas continentais, líder de grupo
// contra vice nas oitavas e final em campo neutro). Um passo de drift por data de jogo, como
// em engine/copas.mjs. Cortes antes disso (1ª fase da Copa do Brasil, fases preliminares)
// ficaram de fora: neles o sorteio real tem potes e vantagens que o motor ainda sorteia ao
// acaso, e o erro disso se confundiria com o do drift.
//
// FORÇAS. Clube brasileiro: a força do replay da porteira (partida do fechamento, com os
// coeficientes ajustados sem o ano previsto; Séries A a D, Copa do Brasil e Paulistão até a
// véspera do corte). Os jogos continentais NÃO alimentam a força aqui (no motor de 2027
// alimentam): é a simplificação deste estudo. Clube estrangeiro: o degrau do país de
// data/2027/parametros.json (ajustado com 2022–2026 inteiros) e a altitude da casa.
//
// FORMAS: drift 15 solto (o que as copas tinham no ar até 05/12/2026), preso de 0,95 e de 0,90,
// drift 30, 10 e 5 e sem drift. Mesmos sorteios para todas as formas em cada corte.
// Em 05/12/2026 entrou a forma "por clube", a da regra "a forma é do clube" (engine/forma.mjs):
// drift 15, preso de 0,95 para o clube que no ano estava na Série A, B ou C e solto para os
// demais. A régua é a mesma, escrita em 04/12; a referência continua sendo o solto. O que se
// esperava antes de rodar: "igual", porque a forma fica entre o solto e o preso de 0,95, que já
// tinham saído iguais. Rodou primeiro com o estrangeiro solto, como a regra tinha sido
// aprovada: igual (+0,0000 [−0,0001; +0,0001]). No mesmo dia o dono mandou prender o
// estrangeiro (clube de primeira divisão), ao ver que solto ele tirava 9 pontos de título dos
// brasileiros na Libertadores projetada. As duas ficam no teste: "por clube (no ar)", com o
// estrangeiro preso, e "por clube, estrangeiro solto". Na Copa do Brasil as duas são a mesma.
//
// RÉGUA K, escrita antes de rodar (é do Claude; o dono decide o que fazer com o resultado).
// O que já tinha sido visto: só a sensibilidade das chances de 2027 ao drift (título do
// Flamengo na Libertadores de 12,6% a 21,1%) e duas leituras de fora (o Brasil ganhou as
// últimas Libertadores; nenhum clube de fora da Série A ganhou a Copa do Brasil). Nenhuma
// conferência de copa contra resultado tinha sido feita.
//   K1  (principal) Brier dos eventos a quatro datas de jogo ou mais do corte, as três copas
//       juntas, contra o solto, com intervalo por reamostragem de clube-corte: "melhor" se o
//       intervalo exclui o zero para baixo, "pior" se exclui para cima, "igual" se o contém.
//   K2  favoritos: o clube com mais chance de título em cada corte (pelo solto, o mesmo para
//       todas as formas). O número de títulos deles tem de cair no intervalo central de 90%
//       do que as chances anunciadas implicam.
//   K3  controle: nos eventos a até duas datas (passar do confronto do corte), nenhuma forma
//       deve diferir do solto. Se diferir, há erro no estudo.
//   Leitura: uma forma SERVE às copas se não é pior em K1 e passa em K2. Sem "melhor" em K1,
//   não há motivo medido para trocar o que está no ar.
//
// PRIMEIRA RODADA (04/12, 4.000 simulações por corte; a saída está em docs/DECISOES.md). O
// K3 acusou: a até duas datas, preso de 0,95, preso de 0,90 e drift 10 saíram "melhores" que o
// solto (−0,0011 a −0,0016), sem ordem com o tamanho do drift (drift 30 −0,0014, sem drift
// −0,0004). Dois defeitos, nenhum da régua principal:
//   1. Ruído de Monte Carlo. Os sorteios não eram comuns às formas: o Poisson do motor gasta um
//      número variável de sorteios por gol, e depois do primeiro placar diferente cada forma
//      seguia com números próprios. Com 4.000 simulações, a diferença de Brier entre duas
//      rodadas da MESMA forma já é dessa ordem.
//   2. O K3 estava mal escrito: o passo de drift da fase do corte entra antes do confronto,
//      então as formas diferem um pouco mesmo a uma ou duas datas. "Nenhuma diferença" não é
//      o que se espera.
// SEGUNDA RODADA, decidida antes de ler o K1 da primeira como resultado: 20.000 simulações;
// sorteios comuns de verdade (um gerador só para os placares, um sorteio por gol esperado,
// por inversão, e um por confronto para os pênaltis, usado ou não; outro gerador para o
// drift; outro para os sorteios de chave); e o K3 passa a ser um controle de ruído:
//   K3' a forma solta roda duas vezes, a segunda com outra semente ("réplica"). A réplica não
//       pode sair "melhor" nem "pior" em K1, e uma forma só conta como "melhor" ou "pior" se a
//       sua diferença for, em módulo, maior que o dobro da diferença da réplica.
// K1, K2 e a leitura não mudaram.
// Ao lado, sem entrar na leitura: K1 por copa e por distância; o mesmo intervalo reamostrando
// copas inteiras (15 copas-ano) em vez de clubes; os brasileiros campeões da Libertadores a
// partir da fase de grupos; a calibração do título por faixa.
//
// CALIBRAÇÃO POR PAÍS E POR CONFRONTO (13/12/2026). Pergunta do dono, depois de ver uma final
// Colômbia × Equador na Libertadores simulada: "como podemos checar se a calibração está bem
// feita?". Duas leituras ao lado, com a forma que está no ar, sem mexer em K1, K2 e K3:
//   por bloco    Brasil, Argentina e os outros oito países: quantos clubes de cada bloco o
//                modelo anunciava em cada fase (soma das chances, nos cortes LIBg, LIB16 e
//                SULA16) e quantos chegaram, com o intervalo de 90% do que as chances implicam
//   confrontos   todo confronto de mata-mata das três copas, simulado sozinho na véspera da
//                fase com a força daquele dia: a chance anunciada do favorito e quantas vezes
//                ele passou, por faixa de chance e por par de blocos
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { carregarBrasil, SERIES } from './lib/dados.mjs';
import { carregarPaulistao } from './lib/paulistao.mjs';
import { carregarContinentais } from './lib/continentais.mjs';
import { rhoDe, contextoDe, COL } from './lib/sementes.mjs';
import { fitDe } from './estadual.mjs';
import { INTENSIDADE } from './desenho.mjs';
import { LIGA } from './copa_do_brasil.mjs';
import { ANOS_ESCOLHA } from './lib/metricas.mjs';
import { mapaBR } from './integrado.mjs';
import { FINAL, TODOS } from './porteira.mjs';
import { replay, forcaSimetrica, normalizadores } from '../engine/forca.mjs';
import { novaCampanha, somarJogo, lambdas, ordenar, chaves } from '../engine/simulacao.mjs';
import { driftLog, sortearPares, golsComAltitude } from '../engine/copas.mjs';
import { embaralhar, turnoEReturno } from '../engine/sorteio.mjs';
import { mulberry32 } from '../engine/rng.mjs';
import { montar, DECAIMENTO_PONTOS } from '../scripts/fontes/campeoes_nacionais.mjs';
import { chave as chaveDoRanking } from '../scripts/fontes/ranking_conmebol.mjs';

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const PAR = JSON.parse(fs.readFileSync(path.join(RAIZ, 'data/2027/parametros.json'), 'utf8'));
const B = carregarBrasil(), P = carregarPaulistao(), D = carregarContinentais();
// Um jogo da base tem o ano da data errado na fonte (Wikipédia): Defensa y Justicia × Emelec, a
// volta das oitavas da Sul-Americana de 2023, jogada em 08/08/2023, aparece como 2022. Achado em
// 05/12/2026. Na rodada de 04/12 isso fez o corte SULA16 de 2023 usar a força do começo do ano
// e trocar o mando da volta nesse confronto; valia igual para todas as formas. Corrigido aqui
// (os outros estudos leem a base como está: é um jogo em 1.560).
for (const g of D.jogos) if (Number(g.data.slice(0, 4)) !== g.ano) g.data = `${g.ano}${g.data.slice(4)}`;
// --forca-estrangeiros (14/12/2026, eval/forca_estrangeiros.mjs): o estrangeiro entra com o degrau
// do país mais κ·√(pontos + histórico) nas copas da Conmebol antes do ano, com κ e os degraus de
// lá; grava em eval/out/copas_horizonte_forca.*. Sem a opção, nada muda.
// Desde que a força própria entrou no motor (parametros.json, continentais.forcaConmebol), a rodada
// sem a opção já a usa, com os números do motor; a opção fica para o registro do estudo.
const FORCA_ESTR = process.argv.includes('--forca-estrangeiros');
const ESTR = FORCA_ESTR ? JSON.parse(fs.readFileSync(path.join(RAIZ, 'eval/out/forca_estrangeiros.json'), 'utf8')) : null;
{ const { antesDe } = montar(0.85, DECAIMENTO_PONTOS);
  for (const [ano, Cs] of Object.entries(D.clubes)) for (const c of Object.values(Cs)) { const f = antesDe(chaveDoRanking(c.nome, c.pais), Number(ano)); c.forcaConmebol = Math.sqrt(f.d + f.h); } }
const rhoEstr = (ano, c) => { const k = D.clubes[ano][c]; return FORCA_ESTR ? ESTR.degraus.P3[k.pais] + ESTR.kappa[0] * k.forcaConmebol : PAR.continentais.pais[k.pais] + (PAR.continentais.forcaConmebol || 0) * k.forcaConmebol; };
const N_SIMS = 20000;
const FORMAS = { 'solto 15 (até 05/12)': { sigma: 15, volta: 1 }, 'por clube (no ar)': { sigma: 15, volta: 'clube', estrangeiroPreso: true }, 'por clube, estrangeiro solto': { sigma: 15, volta: 'clube' }, 'preso 0,95': { sigma: 15, volta: 0.95 }, 'preso 0,90': { sigma: 15, volta: 0.90 }, 'drift 30': { sigma: 30, volta: 1 }, 'drift 10': { sigma: 10, volta: 1 }, 'drift 5': { sigma: 5, volta: 1 }, 'sem drift': { sigma: 0, volta: 1 } };
const REPLICA = 'solto 15 (réplica)';
FORMAS[REPLICA] = { sigma: 15, volta: 1, outraSemente: true };
const NOMES = Object.keys(FORMAS), BASE = NOMES[0], AR = 'por clube (no ar)';
const DATAS = { grupos: 6, idaVolta: 2, unico: 1, neutro: 1 };

// ------------------------------------------------------------------ força do clube brasileiro

// O replay da porteira (eval/porteira.mjs, rodarAno), que avança até a véspera de cada corte.
function motorDoAno(ano) {
  const fit = fitDe(ANOS_ESCOLHA.filter(a => a !== ano), FINAL);
  const jogos = [...B.jogos.filter(g => g.ano === ano).map(g => ({ ...g, ord: 1 })), ...P.jogos.filter(g => g.ano === ano).map(g => ({ ...g, ord: 0 }))].sort((a, b) => a.data.localeCompare(b.data) || a.ord - b.ord);
  const clubes = [...new Set(jogos.flatMap(g => [g.casa, g.fora]))];
  const forca = forcaSimetrica(Object.fromEntries(clubes.map(c => [c, rhoDe(P.situacao(c, ano), FINAL, fit.b, INTENSIDADE)])));
  const K = Object.fromEntries(SERIES.map(s => [s, normalizadores(clubes.filter(c => B.divisao(c, ano) === s), forca)]));
  const cb = contextoDe(fit.b, 'CB'), ehA = c => (B.divisao(c, ano) === 'A' ? 1 : 0), muS = fit.b[COL.mu.SP], hS = fit.b[COL.mando.SP], dA = fit.b[COL.spA];
  const ctx = g => { if (g.comp === 'CB') return { ...cb, w: 1 }; if (g.comp !== 'SP') return { ...LIGA[g.comp], ...K[g.comp], w: 1 };
    const a = dA * (ehA(g.casa) - ehA(g.fora)), mc = Math.exp(muS + hS + a), mf = Math.exp(muS - a); return { total: mc + mf, pesoCasa: mc / (mc + mf), w: 1 }; };
  let k = 0;
  return { ate(data) { const lote = []; while (k < jogos.length && jogos[k].data < data) lote.push(jogos[k++]); if (lote.length) replay(lote, forca, ctx); return forca; } };
}

// ------------------------------------------------------------------ o que aconteceu em cada copa

// Confrontos de mata-mata a partir de jogos: [{ melhor, pior, tipo, data }], em que `melhor`
// manda o jogo único ou o jogo de volta.
function confrontosDe(jogos, finalNeutra = false) {
  const por = {};
  for (const g of jogos) (por[[g.casa, g.fora].sort().join('×')] ||= []).push(g);
  return Object.values(por).map(gs => { gs.sort((a, b) => a.data.localeCompare(b.data)); const u = gs[gs.length - 1];
    return { melhor: u.casa, pior: u.fora, tipo: gs.length === 2 ? 'idaVolta' : finalNeutra ? 'neutro' : 'unico', data: gs[0].data, jogos: gs }; });
}
const clubesDe = cs => new Set(cs.flatMap(c => [c.melhor, c.pior]));

// Copa do Brasil: os confrontos vêm numerados em ordem de fase; as cinco últimas fases têm 16,
// 8, 4, 2 e 1 confrontos.
function copaDoBrasil(ano) {
  const por = {};
  for (const g of B.jogos) if (g.comp === 'CB' && g.ano === ano) (por[g.grupo] ||= []).push(g);
  const lista = Object.entries(por).map(([nome, gs]) => ({ num: Number(nome.replace(/\D/g, '')), gs })).sort((a, b) => a.num - b.num);
  const fases = {}; let fim = lista.length;
  for (const [id, n] of [['final', 1], ['semi', 2], ['quartas', 4], ['oitavas', 8], ['fase32', 16]]) { fases[id] = lista.slice(fim - n, fim).flatMap(t => confrontosDe(t.gs, id === 'final')); fim -= n; }
  const ordem = ['fase32', 'oitavas', 'quartas', 'semi', 'final'];
  for (let i = 0; i < ordem.length; i++) {
    const cs = fases[ordem[i]], clubes = clubesDe(cs);
    if (cs.length !== 16 >> i || clubes.size !== 2 * cs.length) throw new Error(`Copa do Brasil ${ano}: ${ordem[i]} com ${cs.length} confrontos e ${clubes.size} clubes`);
    if (i > 0) for (const c of clubes) if (!clubesDe(fases[ordem[i - 1]]).has(c)) throw new Error(`Copa do Brasil ${ano}: ${c} está em ${ordem[i]} e não na fase anterior`);
  }
  const f = fases.final[0], gm = f.jogos.reduce((s, g) => s + (g.casa === f.melhor ? g.gc : g.gf), 0), gp = f.jogos.reduce((s, g) => s + (g.casa === f.pior ? g.gc : g.gf), 0), u = f.jogos[f.jogos.length - 1];
  const campeao = gm !== gp ? (gm > gp ? f.melhor : f.pior) : u.penC > u.penF ? u.casa : u.fora;
  return { fases, campeao };
}

// Final decidida nos pênaltis: a base traz o placar com a prorrogação, sem os pênaltis.
const CAMPEAO_NOS_PENALTIS = { 'sula|2023': 'LDU Quito|ECU', 'sula|2025': 'Lanús|ARG' };
function continental(copa, ano) {
  const js = D.jogos.filter(g => g.copa === copa && g.ano === ano), da = re => js.filter(g => re.test(g.secao));
  const grupos = {}; for (const g of da(/^Groups/i)) { const s = (grupos[g.secao] ||= new Set()); s.add(g.casa); s.add(g.fora); }
  const fases = { oitavas: confrontosDe(da(/^Round of 16/i)), quartas: confrontosDe(da(/^Quarter-finals/i)), semi: confrontosDe(da(/^Semi-finals/i)), final: confrontosDe(da(/^Final$/i), true) };
  const tam = { oitavas: 8, quartas: 4, semi: 2, final: 1 };
  for (const [id, n] of Object.entries(tam)) if (fases[id].length !== n) throw new Error(`${copa} ${ano}: ${id} com ${fases[id].length} confrontos`);
  if (Object.keys(grupos).length !== 8 || Object.values(grupos).some(s => s.size !== 4)) throw new Error(`${copa} ${ano}: grupos fora do esperado`);
  const f = fases.final[0].jogos[0], campeao = f.gc !== f.gf ? (f.gc > f.gf ? f.casa : f.fora) : CAMPEAO_NOS_PENALTIS[`${copa}|${ano}`];
  if (!campeao || ![f.casa, f.fora].includes(campeao)) throw new Error(`${copa} ${ano}: campeão indefinido`);
  // quem venceu cada grupo: pontos, saldo e gols pró (basta para 2022–2026; empate em tudo pararia aqui)
  const lideres = Object.entries(grupos).map(([secao, s]) => { const t = Object.fromEntries([...s].map(c => [c, [0, 0, 0]]));
    for (const g of js) if (g.secao === secao) { t[g.casa][0] += g.gc > g.gf ? 3 : g.gc === g.gf ? 1 : 0; t[g.fora][0] += g.gf > g.gc ? 3 : g.gc === g.gf ? 1 : 0; t[g.casa][1] += g.gc - g.gf; t[g.fora][1] += g.gf - g.gc; t[g.casa][2] += g.gc; t[g.fora][2] += g.gf; }
    const o = [...s].sort((a, b) => t[b][0] - t[a][0] || t[b][1] - t[a][1] || t[b][2] - t[a][2]);
    if (t[o[0]].join() === t[o[1]].join()) throw new Error(`${copa} ${ano} ${secao}: líder empatado em tudo`);
    return o[0]; });
  return { fases, grupos: Object.values(grupos).map(s => [...s]), lideres: new Set(lideres), campeao, primeiroJogoDosGrupos: da(/^Groups/i).reduce((m, g) => (g.data < m ? g.data : m), '9999') };
}
// altitude da casa de cada clube no ano: a cidade onde mais mandou jogos continentais
const casaDe = (() => { const m = {}; for (const g of D.jogos) if (!g.neutro && g.altSede !== undefined) { const k = `${g.ano}|${g.casa}`; ((m[k] ||= {})[g.altSede] ||= 0); m[k][g.altSede]++; }
  return (ano, clube) => { const v = m[`${ano}|${clube}`]; return v ? Number(Object.entries(v).sort((a, b) => b[1] - a[1])[0][0]) : 0; }; })();

// ------------------------------------------------------------------ a simulação de um corte

const RODIZIO_4 = turnoEReturno([0, 1, 2, 3]);
// `fases`: [{ id, tipo, pares?: [[melhor, pior]], grupos?: [[i]] }] em índices; a primeira traz os
// confrontos ou os grupos reais. Devolve, por fase, quantas vezes cada clube a disputou, quantas
// venceu o grupo e quantas foi campeão.
// Gols por inversão: um sorteio por gol esperado, para que as formas usem os mesmos números.
const poissonInv = (l, u) => { let k = 0, q = Math.exp(-l), acc = q; while (u > acc && k < 40) { k++; q *= l / k; acc += q; } return k; };
// `presa[i]`: 1 se o clube i é de Série A, B ou C no ano; 2 se é estrangeiro (só as formas "por
// clube" usam: a que está no ar prende os dois; a outra, só o primeiro).
function simular({ n, at0, df0, gols, neutro, fases, forma, seed, continental: cont, presa }) {
  const sd = forma.outraSemente ? (seed * 7919 + 13) >>> 0 : seed;
  // três geradores: placares (rndJ), drift (rndN) e sorteios de chave e desempate (rndD)
  const rndJ = mulberry32(sd), rndN = mulberry32((sd ^ 0x9e3779b9) >>> 0), rndD = mulberry32((sd ^ 0x5bd1e995) >>> 0), sAD = forma.sigma * 0.008, porClube = forma.volta === 'clube', v = porClube ? 1 : forma.volta, classe = porClube ? Uint8Array.from(presa, x => (x === 1 || (x === 2 && forma.estrangeiroPreso) ? 1 : 0)) : null;
  const um = (k, v) => { const f = v ** k; return { s: v === 1 ? sAD * Math.sqrt(k) : sAD * Math.sqrt((1 - f * f) / (1 - v * v)), f }; };
  const passo = k => (porClube ? { ...um(k, 1), c: [um(k, 1), um(k, 0.95)] } : um(k, v));
  const chegou = fases.map(() => new Int32Array(n)), lider = new Int32Array(n), titulo = new Int32Array(n);
  for (let s = 0; s < N_SIMS; s++) {
    const at = Float64Array.from(at0), df = Float64Array.from(df0);
    const placar = (c, f, g) => { const { lC, lF } = lambdas(at, df, c, f, g); return [poissonInv(lC, rndJ()), poissonInv(lF, rndJ())]; };
    // `a` manda o jogo único ou o de volta; o sorteio dos pênaltis é gasto sempre
    const confronto = (a, b, tipo) => {
      let ga = 0, gb = 0;
      if (tipo === 'idaVolta') { const [x, y] = placar(b, a, gols), [z, w] = placar(a, b, gols); gb += x + w; ga += y + z; }
      else { const [x, y] = placar(a, b, tipo === 'neutro' ? neutro : gols); ga += x; gb += y; }
      const u = rndJ();
      return ga !== gb ? (ga > gb ? a : b) : u < 0.5 ? a : b;
    };
    let vivos = null, lideres = null, vices = null;
    for (let p = 0; p < fases.length; p++) {
      const F = fases[p];
      if (F.tipo === 'grupos') {
        const T = novaCampanha(n), chave = chaves(n, rndD);
        for (const g of F.grupos) for (const i of g) chegou[p][i]++;
        for (let r = 1; r <= 6; r++) {
          driftLog(n, at, df, passo(1), rndN, at0, df0, classe);
          for (const g of F.grupos) for (const j of RODIZIO_4) { if (j.rodada !== r) continue; const c = g[j.casa], f = g[j.fora], [gc, gf] = placar(c, f, gols); somarJogo(T, c, f, gc, gf); }
        }
        const ordens = F.grupos.map(g => ordenar(T, g, 'sorteio', chave));
        for (const o of ordens) lider[o[0]]++;
        lideres = ordenar(T, ordens.map(o => o[0]), 'sorteio', chave); vices = ordens.map(o => o[1]); vivos = null;
        continue;
      }
      // confrontos: os reais na fase do corte; depois, sorteio (líder contra vice depois dos grupos)
      let pares;
      if (F.pares) pares = F.pares;
      else if (lideres) { const d = embaralhar(vices, rndD); pares = lideres.map((l, k) => [l, d[k]]); lideres = null; }
      else pares = sortearPares(vivos, rndD).map(([a, b]) => (cont || rndD() < 0.5 ? [a, b] : [b, a]));
      for (const [a, b] of pares) { chegou[p][a]++; chegou[p][b]++; }
      driftLog(n, at, df, passo(DATAS[F.tipo]), rndN, at0, df0, classe);
      vivos = pares.map(([a, b]) => confronto(a, b, F.tipo));
    }
    if (vivos && vivos.length === 1) titulo[vivos[0]]++;
  }
  return { chegou, lider, titulo };
}

// ------------------------------------------------------------------ os cortes

const eventos = [], cortes = [], confrontos = [], t0 = Date.now();
for (const ano of TODOS) {
  const motor = motorDoAno(ano), mp = mapaBR(ano), doAno = [];
  // Copa do Brasil
  { const C = copaDoBrasil(ano), ordem = ['fase32', 'oitavas', 'quartas', 'semi', 'final'];
    const comum = { copa: 'CB', ano, real: C, ordem, forcaDe: (f, c) => [f.atk[c], f.def[c]], pais: () => 'BRA', serie: c => B.divisao(c, ano),
      gols: () => ({ mc: PAR.copaDoBrasil.total * PAR.copaDoBrasil.pesoCasaAdotado, mf: PAR.copaDoBrasil.total * (1 - PAR.copaDoBrasil.pesoCasaAdotado) }), neutro: { mc: PAR.copaDoBrasil.total / 2, mf: PAR.copaDoBrasil.total / 2 } };
    for (const [nome, de] of [['CB32', 0], ['CB16', 1]]) doAno.push({ ...comum, corte: nome, data: C.fases[ordem[de]].reduce((m, c) => (c.data < m ? c.data : m), '9999'), ids: ordem.slice(de) });
    for (const id of ordem) doAno.push({ ...comum, soFase: id, data: C.fases[id].reduce((m, c) => (c.data < m ? c.data : m), '9999') }); }
  // Libertadores e Sul-Americana
  for (const copa of ['lib', 'sula']) {
    const C = continental(copa, ano), T = PAR.continentais, base = { mc: T.total * T.pesoCasa, mf: T.total * (1 - T.pesoCasa) }, COPA = copa.toUpperCase();
    const comum = { copa: COPA, ano, real: C, continental: true, ordem: ['oitavas', 'quartas', 'semi', 'final'], pais: c => D.clubes[ano][c].pais, serie: c => (mp[c] ? B.divisao(mp[c], ano) : null), neutro: { mc: T.total / 2, mf: T.total / 2 },
      forcaDe: (f, c) => (mp[c] ? [f.atk[mp[c]], f.def[mp[c]]] : [Math.exp(rhoEstr(ano, c)), Math.exp(-rhoEstr(ano, c))]),
      gols: clubes => golsComAltitude(Float64Array.from(clubes, c => casaDe(ano, c)), base, T.altitudePorKm, T.pisoDaAltitude) };
    doAno.push({ ...comum, corte: COPA + 'g', data: C.primeiroJogoDosGrupos, ids: copa === 'lib' ? ['grupos', 'oitavas', 'quartas', 'semi', 'final'] : ['grupos'] });
    doAno.push({ ...comum, corte: COPA + '16', data: C.fases.oitavas.reduce((m, c) => (c.data < m ? c.data : m), '9999'), ids: ['oitavas', 'quartas', 'semi', 'final'] });
    for (const id of comum.ordem) doAno.push({ ...comum, soFase: id, data: C.fases[id].reduce((m, c) => (c.data < m ? c.data : m), '9999') });
  }
  doAno.sort((a, b) => a.data.localeCompare(b.data));
  for (const X of doAno) {
    if (X.soFase) { // um confronto de cada vez: a fase real, simulada sozinha com a força da véspera e a forma que está no ar
      const forca = motor.ate(X.data), R = X.real, id = X.soFase, reais = R.fases[id], clubes = [...clubesDe(reais)], idx = Object.fromEntries(clubes.map((c, i) => [c, i])), fc = clubes.map(c => X.forcaDe(forca, c));
      const prox = X.ordem[X.ordem.indexOf(id) + 1], passou = prox ? clubesDe(R.fases[prox]) : new Set([R.campeao]);
      const fases = [{ id, tipo: reais[0].tipo, pares: reais.map(c => [idx[c.melhor], idx[c.pior]]) }, ...(prox ? [{ id: prox, tipo: 'idaVolta', pares: null }] : [])];
      const S = simular({ n: clubes.length, at0: fc.map(x => x[0]), df0: fc.map(x => x[1]), gols: X.gols(clubes), neutro: X.neutro, fases, forma: FORMAS[AR], seed: ((ano * 1000 + confrontos.length) ^ 0x51ed27) >>> 0, continental: !!X.continental,
        presa: Uint8Array.from(clubes, c => (['A', 'B', 'C'].includes(X.serie(c)) ? 1 : X.pais(c) !== 'BRA' ? 2 : 0)) });
      for (const c of reais) { const i = idx[c.melhor]; confrontos.push({ copa: X.copa, ano, fase: id, a: c.melhor, b: c.pior, paisA: X.pais(c.melhor), paisB: X.pais(c.pior), pa: (prox ? S.chegou[1][i] : S.titulo[i]) / N_SIMS, ya: passou.has(c.melhor) ? 1 : 0 }); }
      continue;
    }
    const forca = motor.ate(X.data), R = X.real, primeira = X.ids[0];
    const clubes = primeira === 'grupos' ? R.grupos.flat() : [...clubesDe(R.fases[primeira])], idx = Object.fromEntries(clubes.map((c, i) => [c, i])), n = clubes.length;
    const fc = clubes.map(c => X.forcaDe(forca, c));
    if (fc.some(x => !(x[0] > 0 && x[1] > 0))) throw new Error(`${X.corte} ${ano}: clube sem força: ${clubes.filter((c, i) => !(fc[i][0] > 0))}`);
    const fases = X.ids.map((id, p) => (id === 'grupos' ? { id, tipo: 'grupos', grupos: R.grupos.map(g => g.map(c => idx[c])) } : { id, tipo: R.fases[id][0].tipo, pares: p === 0 ? R.fases[id].map(c => [idx[c.melhor], idx[c.pior]]) : null }));
    const seed = (ano * 100 + cortes.length) ^ 0x2c0a5, presa = Uint8Array.from(clubes, c => (['A', 'B', 'C'].includes(X.serie(c)) ? 1 : X.pais(c) !== 'BRA' ? 2 : 0));
    const sims = Object.fromEntries(NOMES.map(nome => [nome, simular({ n, at0: fc.map(x => x[0]), df0: fc.map(x => x[1]), gols: X.gols(clubes), neutro: X.neutro, fases, forma: FORMAS[nome], seed, continental: !!X.continental, presa })]));
    // eventos: chegar a cada fase seguinte (datas até lá) e ser campeão; na Sul-Americana dos grupos, vencer o grupo
    let datas = 0;
    const base = (c, i) => ({ copa: X.copa, corte: X.corte, ano, clube: `${X.corte}|${ano}|${c}`, time: c, br: X.pais(c) === 'BRA', pais: X.pais(c), copaAno: `${X.copa}|${ano}` });
    const por = f => Object.fromEntries(NOMES.map(nome => [nome, f(sims[nome])]));
    for (let p = 0; p < fases.length; p++) {
      datas += DATAS[fases[p].tipo];
      const prox = X.ids[p + 1];
      if (X.corte === 'SULAg') { clubes.forEach((c, i) => eventos.push({ ...base(c, i), evento: 'vence o grupo', datas, y: R.lideres.has(c) ? 1 : 0, ...por(S => S.lider[i] / N_SIMS) })); continue; }
      if (prox) { const dentro = clubesDe(R.fases[prox]); clubes.forEach((c, i) => eventos.push({ ...base(c, i), evento: prox, datas, y: dentro.has(c) ? 1 : 0, ...por(S => S.chegou[p + 1][i] / N_SIMS) })); }
      else clubes.forEach((c, i) => eventos.push({ ...base(c, i), evento: 'título', datas, y: R.campeao === c ? 1 : 0, ...por(S => S.titulo[i] / N_SIMS) }));
    }
    cortes.push({ corte: X.corte, ano, data: X.data, clubes: n, presos: presa.filter(x => x === 1).length, estrangeiros: presa.filter(x => x === 2).length });
    console.error(`${ano} ${X.corte} (${X.data}): ${n} clubes (${((Date.now() - t0) / 1000).toFixed(0)} s)`);
  }
}

// ------------------------------------------------------------------ leitura

const L = [], p = s => { L.push(s); console.log(s); }, f4 = x => (x >= 0 ? '+' : '−') + Math.abs(x).toFixed(4), pc = x => (100 * x).toFixed(1);
const brier = (evs, c) => evs.reduce((s, x) => s + (x[c] - x.y) ** 2, 0) / evs.length;
function dif(evs, c, chave = 'clube', nB = 2000) {
  const g = {}; for (const x of evs) { const k = (g[x[chave]] ||= { s: 0, n: 0 }); k.s += (x[c] - x.y) ** 2 - (x[BASE] - x.y) ** 2; k.n++; }
  const cs = Object.values(g), rnd = mulberry32(20261204), ms = [];
  for (let b = 0; b < nB; b++) { let s = 0, n = 0; for (let i = 0; i < cs.length; i++) { const k = cs[(rnd() * cs.length) | 0]; s += k.s; n += k.n; } ms.push(s / n); }
  ms.sort((a, b) => a - b);
  return { media: cs.reduce((s, k) => s + k.s, 0) / cs.reduce((s, k) => s + k.n, 0), lo: ms[Math.floor(0.025 * nB)], hi: ms[Math.ceil(0.975 * nB) - 1] };
}
const veredito = d => (d.hi < 0 ? 'melhor' : d.lo > 0 ? 'pior' : 'igual');
function intervalo90(ps, rnd, nB = 20000) {
  const c = new Int32Array(ps.length + 1);
  for (let b = 0; b < nB; b++) { let k = 0; for (const q of ps) if (rnd() < q) k++; c[k]++; }
  let acc = 0, lo = 0, hi = ps.length;
  for (let k = 0; k <= ps.length; k++) { acc += c[k]; if (acc >= 0.05 * nB) { lo = k; break; } }
  acc = 0; for (let k = 0; k <= ps.length; k++) { acc += c[k]; if (acc >= 0.95 * nB) { hi = k; break; } }
  return [lo, hi];
}
const longe = eventos.filter(x => x.datas >= 4), perto = eventos.filter(x => x.datas <= 2), titulos = eventos.filter(x => x.evento === 'título');
// favorito de cada corte: o de maior chance de título pelo solto
const favoritos = cortes.filter(c => c.corte !== 'SULAg').map(c => titulos.filter(x => x.corte === c.corte && x.ano === c.ano).sort((a, b) => b[BASE] - a[BASE])[0]);
const rnd = mulberry32(5122026), saida = { nSims: N_SIMS, cortes, eventos: eventos.length, formas: {} };
p(`Copas, 2022–2026: ${cortes.length} cortes, ${eventos.length} eventos (${longe.length} a 4 datas ou mais, ${perto.length} a até 2 datas, ${titulos.length} de título). ${N_SIMS} simulações por corte e por forma.\n`);
p('forma               K1: Brier a 4+ datas (dif. contra o solto)             K2: títulos dos favoritos (anunciado · ocorrido · int. 90%)   até 2 datas (dif.)                      leitura');
const ruido = dif(longe, REPLICA), piso = 2 * Math.abs(ruido.media);
for (const c of NOMES) {
  const d1 = c === BASE ? null : dif(longe, c), d3 = c === BASE ? null : dif(perto, c), an = favoritos.reduce((s, x) => s + x[c], 0), oc = favoritos.reduce((s, x) => s + x.y, 0), int = intervalo90(favoritos.map(x => x[c]), rnd);
  // K3': só conta como melhor ou pior quem passa do dobro da diferença da réplica
  const bruto = d1 ? veredito(d1) : 'referência', k1 = c === REPLICA ? bruto : bruto !== 'igual' && bruto !== 'referência' && Math.abs(d1.media) <= piso ? 'igual (dentro do ruído)' : bruto;
  const k2 = oc >= int[0] && oc <= int[1], k3 = d3 ? veredito(d3) : 'referência', serve = k1 !== 'pior' && k2;
  saida.formas[c] = { brierLonge: brier(longe, c), k1: d1, vereditoK1: k1, favoritos: { n: favoritos.length, anunciado: an, ocorrido: oc, intervalo: int }, k2, brierPerto: brier(perto, c), k3: d3, vereditoK3: k3, serve };
  p(`${c.padEnd(18)}  ${brier(longe, c).toFixed(4)}${d1 ? ` (${f4(d1.media)} [${f4(d1.lo)}; ${f4(d1.hi)}]) ${k1}` : ' referência'}`.padEnd(74) + `${an.toFixed(1).padStart(5)} · ${oc} · ${int[0]} a ${int[1]}  ${k2 ? 'sim' : 'NÃO'}`.padEnd(60) + `${brier(perto, c).toFixed(4)}${d3 ? ` (${f4(d3.media)}) ${k3}` : ''}`.padEnd(40) + (serve ? 'serve' : 'não serve'));
}
p('\nAo lado. K1 por copa (dif. de Brier contra o solto, 4+ datas) e reamostrando copas inteiras:');
saida.porCopa = {};
for (const c of NOMES.slice(1)) {
  const partes = ['CB', 'LIB', 'SULA'].map(k => { const d = dif(longe.filter(x => x.copa === k), c); (saida.porCopa[c] ||= {})[k] = d; return `${k} ${f4(d.media)} [${f4(d.lo)}; ${f4(d.hi)}]`; }), dc = dif(longe, c, 'copaAno');
  saida.porCopa[c].copasInteiras = dc;
  p(`  ${c.padEnd(12)} ${partes.join(' · ')} · por copa-ano [${f4(dc.lo)}; ${f4(dc.hi)}]`);
}
p('\nAo lado. Por distância do corte (dif. de Brier contra o solto):');
saida.porDistancia = {};
for (const [rot, f] of [['até 2 datas', x => x.datas <= 2], ['4 a 6 datas', x => x.datas >= 4 && x.datas <= 6], ['7 a 9 datas', x => x.datas >= 7 && x.datas <= 9], ['10 datas ou mais', x => x.datas >= 10]]) {
  const evs = eventos.filter(f); if (!evs.length) continue;
  saida.porDistancia[rot] = { n: evs.length, formas: Object.fromEntries(NOMES.slice(1).map(c => [c, dif(evs, c)])) };
  p(`  ${rot.padEnd(17)} (${String(evs.length).padStart(4)} eventos): ` + NOMES.slice(1).map(c => `${c} ${f4(saida.porDistancia[rot].formas[c].media)}${veredito(saida.porDistancia[rot].formas[c]) === 'igual' ? '' : '*'}`).join(' · '));
}
p('  (* o intervalo exclui o zero)');
p('\nAo lado. Título, anunciado → ocorrido por faixa de chance (todas as copas e cortes):');
saida.titulo = {};
for (const c of NOMES) {
  const fx = [[0, 0.05], [0.05, 0.15], [0.15, 0.3], [0.3, 1.01]].map(([a, b]) => { const e = titulos.filter(x => x[c] >= a && x[c] < b); return { de: a, ate: b, n: e.length, anunciado: e.length ? e.reduce((s, x) => s + x[c], 0) / e.length : null, ocorrido: e.length ? e.reduce((s, x) => s + x.y, 0) / e.length : null }; });
  saida.titulo[c] = fx;
  p(`  ${c.padEnd(18)} ` + fx.filter(x => x.n).map(x => `${Math.round(100 * x.de)}–${Math.round(100 * Math.min(1, x.ate))}%: ${pc(x.anunciado)} → ${pc(x.ocorrido)} (n=${x.n})`).join(' · '));
}
{ const lib = titulos.filter(x => x.corte === 'LIBg' && x.br), cb = titulos.filter(x => x.corte === 'CB32');
  saida.brasileirosNaLibertadores = Object.fromEntries(NOMES.map(c => [c, lib.reduce((s, x) => s + x[c], 0)]));
  p(`\nAo lado. Libertadores a partir dos grupos: títulos de brasileiros anunciados em cinco edições (ocorridos: ${lib.reduce((s, x) => s + x.y, 0)}): ` + NOMES.map(c => `${c} ${saida.brasileirosNaLibertadores[c].toFixed(2)}`).join(' · '));
  p(`Ao lado. Favorito de cada corte que foi campeão: ${favoritos.filter(x => x.y).map(x => `${x.corte} ${x.ano}`).join(', ') || 'nenhum'} (${favoritos.reduce((s, x) => s + x.y, 0)} de ${favoritos.length}).`);
  void cb; }
const FORA = NOMES.filter(c => c !== REPLICA);
saida.ruido = { replica: ruido, veredito: veredito(ruido), piso };
p(`\nK3' (ruído): a réplica do solto com outra semente difere em ${f4(ruido.media)} [${f4(ruido.lo)}; ${f4(ruido.hi)}] (${veredito(ruido)}); só conta diferença acima de ${piso.toFixed(4)} em módulo.`);
p(`Servem (não são piores em K1 e passam em K2): ${FORA.filter(c => saida.formas[c].serve).join(', ')}. Melhores que o solto em K1: ${FORA.filter(c => saida.formas[c].vereditoK1 === 'melhor').join(', ') || 'nenhuma'}.`);
// os eventos de título com a forma que está no ar, para quem lê depois (eval/elite.mjs): corte ; ano ; clube ; chance anunciada ; foi campeão
saida.titulosNoAr = titulos.map(x => [x.corte, x.ano, x.time, x[AR].toFixed(4), x.y].join(' ; '));
// e os de chegar à final, para a conferência dos finalistas (14/12/2026): corte ; ano ; clube ; país ; chance anunciada ; chegou
saida.finaisNoAr = eventos.filter(x => x.evento === 'final').map(x => [x.corte, x.ano, x.time, x.pais, x[AR].toFixed(4), x.y].join(' ; '));

// ------------------------------------------------------------------ calibração por país e por confronto (13/12)
{ const rndC = mulberry32(13122026), bloco = x => (x === 'BRA' ? 'BRA' : x === 'ARG' ? 'ARG' : 'outros'), BLOCOS = ['BRA', 'ARG', 'outros'], um = x => x.toFixed(1);
  const linha = (ps, ys) => { const an = ps.reduce((s, x) => s + x, 0), oc = ys.reduce((s, x) => s + x, 0), int = intervalo90(ps, rndC); return { n: ps.length, anunciado: +an.toFixed(2), ocorrido: oc, intervalo: int, fora: oc < int[0] || oc > int[1] }; };
  const mostra = r => `${um(r.anunciado)} → ${r.ocorrido} [${r.intervalo[0]} a ${r.intervalo[1]}]${r.fora ? ' FORA' : ''}`;
  p(`\nCalibração por bloco de país (forma no ar; clubes anunciados → chegaram, em cinco edições, com o intervalo de 90% do que as chances implicam):`);
  saida.porBloco = {};
  for (const [corte, evs] of [['LIBg', ['oitavas', 'quartas', 'semi', 'final', 'título']], ['LIB16', ['quartas', 'semi', 'final', 'título']], ['SULA16', ['quartas', 'semi', 'final', 'título']]]) {
    p(`  ${corte} (${corte.endsWith('g') ? 'da véspera dos grupos' : 'da véspera das oitavas'})`);
    for (const ev of evs) { const e = eventos.filter(x => x.corte === corte && x.evento === ev), r = Object.fromEntries(BLOCOS.map(b => { const k = e.filter(x => bloco(x.pais) === b); return [b, linha(k.map(x => x[AR]), k.map(x => x.y))]; }));
      (saida.porBloco[corte] ||= {})[ev] = r; p(`    ${ev.padEnd(8)} ` + BLOCOS.map(b => `${b} ${mostra(r[b])}`).join(' · ')); }
  }
  // confrontos: o favorito é quem tem a maior chance anunciada
  const fav = confrontos.map(c => (c.pa >= 0.5 ? { ...c, p: c.pa, y: c.ya, pf: c.paisA, pz: c.paisB } : { ...c, p: 1 - c.pa, y: 1 - c.ya, pf: c.paisB, pz: c.paisA }));
  saida.confrontos = { n: confrontos.length, porFaixa: {}, porPar: {} };
  p(`\nCalibração dos confrontos de mata-mata (${confrontos.length} confrontos de 2022 a 2026, cada um simulado na véspera da fase; favorito: anunciado → passou, com o intervalo de 90%):`);
  for (const [rot, f] of [['Libertadores e Sul-Americana', c => c.copa !== 'CB'], ['Copa do Brasil', c => c.copa === 'CB']]) {
    const cs = fav.filter(f), tudo = linha(cs.map(c => c.p), cs.map(c => c.y));
    const fx = [[0.5, 0.6], [0.6, 0.7], [0.7, 0.8], [0.8, 1.01]].map(([a, b]) => { const k = cs.filter(c => c.p >= a && c.p < b); return { de: a, ate: Math.min(1, b), ...linha(k.map(c => c.p), k.map(c => c.y)) }; });
    saida.confrontos.porFaixa[rot] = { tudo, faixas: fx };
    p(`  ${rot}: ${cs.length} confrontos, favorito ${mostra(tudo)} · ` + fx.filter(x => x.n).map(x => `${Math.round(100 * x.de)}–${Math.round(100 * x.ate)}% (n=${x.n}): ${mostra(x)}`).join(' · '));
  }
  // por fase, nas copas continentais
  saida.confrontos.porFase = {};
  p('  Libertadores e Sul-Americana, por fase: ' + ['oitavas', 'quartas', 'semi', 'final'].map(id => { const k = fav.filter(c => c.copa !== 'CB' && c.fase === id), r = linha(k.map(c => c.p), k.map(c => c.y)); saida.confrontos.porFase[id] = r; return `${id} (n=${r.n}): ${mostra(r)}`; }).join(' · '));
  saida.confrontos.lista = confrontos.map(c => [c.copa, c.ano, c.fase, c.a, c.b, c.pa.toFixed(4), c.ya].join(' ; ')); // copa ; ano ; fase ; manda a volta ; adversário ; chance anunciada do primeiro ; passou
  // por par de blocos nas copas continentais: a chance do primeiro do par
  const cont = confrontos.filter(c => c.copa !== 'CB').map(c => { const a = bloco(c.paisA), b = bloco(c.paisB); return a === b ? null : BLOCOS.indexOf(a) < BLOCOS.indexOf(b) ? { par: `${a} × ${b}`, copa: c.copa, p: c.pa, y: c.ya } : { par: `${b} × ${a}`, copa: c.copa, p: 1 - c.pa, y: 1 - c.ya }; }).filter(Boolean);
  for (const par of ['BRA × ARG', 'BRA × outros', 'ARG × outros']) { const r = Object.fromEntries([['as duas', () => true], ['LIB', c => c.copa === 'LIB'], ['SULA', c => c.copa === 'SULA']].map(([rot, f]) => { const k = cont.filter(c => c.par === par && f(c)); return [rot, linha(k.map(c => c.p), k.map(c => c.y))]; }));
    saida.confrontos.porPar[par] = r; p(`  ${par} (passa o primeiro): ` + Object.entries(r).map(([rot, x]) => `${rot} n=${x.n}: ${mostra(x)}`).join(' · ')); }
  { const k = cont.filter(c => c.par !== 'BRA × ARG'), r = linha(k.map(c => c.p), k.map(c => c.y)); saida.confrontos.brasilOuArgentinaContraOutros = r; p(`  Brasil ou Argentina contra os outros oito: n=${r.n}: ${mostra(r)}`); }
}
const SUFIXO = FORCA_ESTR ? '_forca' : '';
fs.writeFileSync(path.join(RAIZ, `eval/out/copas_horizonte${SUFIXO}.txt`), L.join('\n') + '\n');
fs.writeFileSync(path.join(RAIZ, `eval/out/copas_horizonte${SUFIXO}.json`), JSON.stringify(saida, null, 1) + '\n');
