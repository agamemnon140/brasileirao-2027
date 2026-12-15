// ESTUDO (15/12/2026, manhã): a simplificação do bônus do clube pequeno, refeita do jeito certo.
//
//   node eval/estaduais_simples2.mjs
//
// Dono (8h39): "Quero que recalcule a simplificação do jeito certo então". O erro de
// eval/estaduais_simples.mjs (partes 1 a 7): o bônus vale em todo jogo do clube, mas foi ajustado
// e medido só nos jogos dos estaduais; a conferência das 8h40 mostrou que tirar o degrau paulista
// piora os jogos da Série C dos paulistas.
//
// Agora: cada modelo é um ajuste conjunto, como o fechamento (eval/consolidado.mjs), com as
// Séries A a D, a Copa do Brasil, o Paulistão A1 e A2 e, desde aqui, também Carioca, Mineiro e
// Gaúcho (os quatro estaduais com o contexto do Paulistão: gols, mando e o desconto do clube da
// Série A, ajustados juntos). O bônus de cada grupo de clubes (estado e divisão) é uma coluna desse
// ajuste e vale em todo jogo do clube. O encolhimento do estado fica o do fechamento (ridgeUf).
// Cada comparação é medida pela R1 de 03/12 em TODOS os jogos (nacionais e estaduais) de algum
// clube cuja força muda de forma entre os dois modelos ("onde o parâmetro age").
//
// RÉGUA, ESCRITA ANTES DE RODAR (15/12/2026, até 8h43). Escadas do mais simples para cima; cada passo
// entra se passar pela R1 contra o último que entrou, nos jogos onde o que ele acrescenta age.
//   1. O sem série no nacional. Base W: o sem série com o degrau da Série D em todo lugar, sem
//      bônus. Passo: o sem série com degrau próprio (como hoje), medido nos jogos de todo clube
//      sem série.
//   2. Bônus comum aos quatro estados (SP, RJ, MG, RS), sobre o que ficou em 1, nesta ordem: o do
//      sem série; o da Série D; o da Série C.
//   3. Estado a estado, sobre o que ficou em 2, passo a passo: a cada rodada, testa cada
//      candidata contra o atual e entra a de maior ganho entre as que passam; para quando nenhuma
//      passa. Candidatas: São Paulo com bônus próprio na Série C, na Série D e no sem série (cada
//      um uma candidata; com o grupo comum, SP sai dele) e o sem série de cada estado (os quatro
//      separados). A da Série C de SP entra na lista por causa da conferência das 8h40.
//   4. Conferência obrigatória, antes de qualquer coisa ir ao ar: o modelo no ar (degrau paulista
//      do fechamento e o do estadual de 14/12) e a forma de hoje refeita neste ajuste conjunto,
//      cada um contra o que ficou, nos jogos de todo clube abaixo da Série A dos quatro estados e
//      de todo sem série. Se algum dos dois passar pela R1 contra o que ficou, o que ficou não vai
//      ao ar.
//   5. (Acrescentado às 8h46, depois da primeira rodada de 1 a 4 e antes de rodar o 5.) O desconto
//      do clube da Série A nos estaduais, pelo mesmo princípio: fica só se o que ficou passar pela
//      R1 contra ele mesmo sem o desconto, nos jogos de estadual com clube da Série A (onde ele age).
import fs from 'node:fs';
import path from 'node:path';
import { carregarBrasil, SERIES, RAIZ } from './lib/dados.mjs';
import { carregarPaulistao } from './lib/paulistao.mjs';
import { carregarEstaduais, ESTADOS } from './lib/estaduais.mjs';
import { ajustarSementes, rhoDe, contextoDe, COL } from './lib/sementes.mjs';
import { replay, forcaSimetrica, normalizadores } from './lib/replay.mjs';
import { regraR1, linhaR1, ANOS_ESCOLHA, ANO_CONFIRMA } from './lib/metricas.mjs';
import { LIGA } from './copa_do_brasil.mjs';
import { DESENHO, INTENSIDADE } from './desenho.mjs';
import { sitDe, prever } from './estaduais_rj_mg_rs.mjs';

const B = carregarBrasil(), PA = carregarPaulistao(), E = carregarEstaduais();
const TODOS = [...ANOS_ESCOLHA, ANO_CONFIRMA], treino = ano => ANOS_ESCOLHA.filter(a => a !== ano);
const UFS4 = ['SP', ...ESTADOS], ehA = (c, ano) => (B.divisao(c, ano) === 'A' ? 1 : 0);
const LAM = JSON.parse(fs.readFileSync(path.join(RAIZ, 'data/2027/parametros.json'), 'utf8')).ridgeUf;
// os quatro estaduais no ajuste com o contexto do Paulistão
const EXTRAS = [...PA.jogos, ...E.jogos.map(g => ({ ...g, comp: 'SP' }))];
const V0 = { ...DESENHO, spA: true, flaPal: true };

// Um modelo: o sem série no degrau da Série D ou não, e os grupos de bônus { 'UF|div': nome }.
const modelo = (nEqD, grupos = {}, semDesconto = false) => ({ nEqD, grupos, ...(semDesconto ? { semDesconto } : {}) });
const vDe = m => { const nomes = [...new Set(Object.values(m.grupos))]; return { ...V0, ...(m.semDesconto ? { spA: false } : {}), ...(m.semEstado ? { uf: false } : {}), ...(m.estDN ? { estDN: m.estDN } : {}), ...(m.nEqD ? { nEqD: true } : {}), ...(nomes.length ? { bonus: Object.fromEntries(Object.entries(m.grupos).map(([k, g]) => [k, nomes.indexOf(g)])) } : {}) }; };
const comGrupos = (m, f) => { const g = { ...m.grupos }; f(g); return { ...m, grupos: g }; };
const nomeDe = m => `${m.nEqD ? 'W' : 'S'}${Object.keys(m.grupos).length ? ' + ' + [...new Set(Object.values(m.grupos))].join(', ') : ''}${m.semDesconto ? ' sem desconto' : ''}${m.semEstado ? ' sem estado' : ''}${m.estDN ? ` + bônus D e sem série só nos estaduais${m.estDN === true ? '' : ` (${m.estDN})`}` : ''}${m.intUF ? ` + estado inteiro em ${Object.keys(m.intUF).join(', ')}` : ''}${m.ufEst ? ` + estado inteiro dentro do estadual (${m.ufEst === true ? 'os quatro' : m.ufEst})` : ''}`;
// a forma do clube num modelo (o que muda de um modelo a outro): o grupo dele e o sem série no degrau da D
const forma = (m, sit) => `${m.grupos[`${sit.uf}|${sit.div}`] || ''}|${m.nEqD && sit.div === 'N' ? 'N=D' : ''}`;

const memoFit = {};
const ajuste = (anos, m) => { const v = vDe(m), k = anos.join() + JSON.stringify(v); return (memoFit[k] ||= { v, ...ajustarSementes(anos, v, { extras: EXTRAS, sit: sitDe, lam: LAM }) }); };

// Replay de um ano com o modelo ajustado nos outros anos de 2022–2025.
// pre = true: pré-temporada (nenhum jogo mexe na força; a previsão de cada jogo é a de 1º de janeiro)
function preverJ(ano, m, pre = false) {
  const f = ajuste(treino(ano), m), b = f.b, v = f.v;
  const jogos = [...B.jogos.filter(g => g.ano === ano).map(g => ({ ...g, ord: 1 })), ...PA.jogos.filter(g => g.ano === ano).map(g => ({ ...g, ord: 0 })), ...E.jogos.filter(g => g.ano === ano).map(g => ({ ...g, ord: 0 }))].sort((a, z) => a.data.localeCompare(z.data) || a.ord - z.ord);
  const clubes = [...new Set(jogos.flatMap(g => [g.casa, g.fora]))];
  // m.intUF = { UF: k }: o efeito do estado desse estado entra com intensidade k (no lugar da metade)
  const extraUF = s => (m.intUF && ['D', 'N'].includes(s.div) && m.intUF[s.uf] !== undefined ? (m.intUF[s.uf] - INTENSIDADE.uf) * b[COL.uf[s.uf]] : 0);
  const forca = forcaSimetrica(Object.fromEntries(clubes.map(c => { const s = sitDe(c, ano); return [c, rhoDe(s, v, b, INTENSIDADE) + extraUF(s)]; })));
  const Kn = Object.fromEntries(SERIES.map(s => [s, normalizadores(clubes.filter(c => B.divisao(c, ano) === s), forca)]));
  const cb = contextoDe(b, 'CB'), muS = b[COL.mu.SP], hS = b[COL.mando.SP], dS = b[COL.spA];
  const eDN = v.estDN ? b[COL.estDN] : 0, ehDN = (c, a) => { const x = sitDe(c, a); return ['D', 'N'].includes(x.div) && (v.estDN === true || x.uf === v.estDN) ? 1 : 0; };
  // m.ufEst = 'SP' ou true (os quatro): dentro do estadual, o efeito do estado do clube da Série D ou sem série entra inteiro
  const metadeEst = c => { if (!m.ufEst) return 0; const x = sitDe(c, ano); return ['D', 'N'].includes(x.div) && (m.ufEst === true ? UFS4.includes(x.uf) : x.uf === m.ufEst) && COL.uf[x.uf] !== undefined ? (1 - INTENSIDADE.uf) * b[COL.uf[x.uf]] : 0; };
  const ctxEst = g => { const a = dS * (ehA(g.casa, ano) - ehA(g.fora, ano)) + eDN * (ehDN(g.casa, ano) - ehDN(g.fora, ano)) + metadeEst(g.casa) - metadeEst(g.fora), mc = Math.exp(muS + hS + a), mf = Math.exp(muS - a); return { total: mc + mf, pesoCasa: mc / (mc + mf) }; };
  const ctx = g => (UFS4.includes(g.comp) ? ctxEst(g) : g.comp === 'CB' ? { ...cb, w: 1 } : { ...LIGA[g.comp], ...Kn[g.comp], w: 1 });
  return replay(jogos, forca, pre ? g => ({ ...ctx(g), w: 0, wCasa: 0, wFora: 0 }) : ctx);
}
const memoR = {};
export { modelo, ajuste, preverJ };
export const R = m => (memoR[JSON.stringify(m)] ||= Object.fromEntries(TODOS.map(a => [a, preverJ(a, m)])));
const memoP = {};
export const Rpre = m => (memoP[JSON.stringify(m)] ||= Object.fromEntries(TODOS.map(a => [a, preverJ(a, m, true)])));

// onde age: os jogos de algum clube cuja forma muda entre os dois modelos
const ondeAge = (m1, m2) => x => [x.jogo.casa, x.jogo.fora].some(c => { const s = sitDe(c, x.jogo.ano); return forma(m1, s) !== forma(m2, s); });

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(RAIZ, 'eval', 'estaduais_simples2.mjs')) {
  const saida = { regua: 'escadas do mais simples para cima, cada passo pela R1 nos jogos onde ele age; conferência com o no ar', passos: [] };
  const comparar = (cand, atual, rotulo) => { const r = regraR1(R(cand), R(atual), ondeAge(cand, atual)); saida.passos.push({ rotulo, cand: nomeDe(cand), atual: nomeDe(atual), r }); console.log(linhaR1(`${rotulo}: ${nomeDe(cand)} × ${nomeDe(atual)}`, r)); return r; };
  const g4 = (divs, nome) => g => { for (const u of UFS4) for (const d of divs) g[`${u}|${d}`] = typeof nome === 'function' ? nome(u, d) : nome; };

  console.log('Passo 1: o sem série no nacional');
  let atual = modelo(true);
  { const S = modelo(false); if (comparar(S, atual, '1').adota) atual = S; }
  console.log(`  fica: ${nomeDe(atual)}\n\nPasso 2: bônus comum aos quatro estados`);
  for (const [d, nome] of [['N', 'sem série dos 4'], ['D', 'Série D dos 4'], ['C', 'Série C dos 4']]) { const c = comGrupos(atual, g4([d], nome)); if (comparar(c, atual, `2 ${d}`).adota) atual = c; }
  console.log(`  fica: ${nomeDe(atual)}\n\nPasso 3: estado a estado`);
  const candidatas = () => [
    ...['C', 'D', 'N'].map(d => [`SP ${d}`, comGrupos(atual, g => { g[`SP|${d}`] = `Série ${d} de SP`.replace('Série N', 'sem série'); })]),
    ['sem série por estado', comGrupos(atual, g4(['N'], u => `sem série ${u}`))],
  ].filter(([, c]) => JSON.stringify(c) !== JSON.stringify(atual));
  for (let rodada = 1; rodada <= 4; rodada++) {
    const passam = candidatas().map(([rot, c]) => [rot, c, comparar(c, atual, `3.${rodada} ${rot}`)]).filter(([, , r]) => r.adota).sort((a, z) => a[2].agregado.media - z[2].agregado.media);
    if (!passam.length) break;
    atual = passam[0][1]; console.log(`  entra: ${passam[0][0]}`);
  }
  saida.fica = nomeDe(atual); saida.modelo = atual;
  console.log(`  fica: ${nomeDe(atual)}\n\nPasso 4: conferência`);
  const amplo = x => [x.jogo.casa, x.jogo.fora].some(c => { const s = sitDe(c, x.jogo.ano); return (UFS4.includes(s.uf) && ['B', 'C', 'D', 'N'].includes(s.div)) || s.div === 'N'; });
  const HOJE = Object.fromEntries(TODOS.map(a => [a, prever(a, { degN: true })]));
  const hojeJ = modelo(false, { 'SP|C': 'Série C de SP', 'SP|D': 'Série D de SP', 'SP|N': 'sem série de SP', 'RJ|N': 'sem série RJ', 'MG|N': 'sem série MG', 'RS|N': 'sem série RS' });
  const conf = [];
  for (const [rot, X] of [['no ar', HOJE], ['forma de hoje refeita', R(hojeJ)]]) { const r = regraR1(X, R(atual), amplo); conf.push(r.adota); saida.passos.push({ rotulo: `4 ${rot}`, r }); console.log(linhaR1(`4: ${rot} × ${nomeDe(atual)}`, r)); console.log(linhaR1('   só os estaduais', regraR1(X, R(atual), x => UFS4.includes(x.jogo.comp)))); console.log(linhaR1('   só os nacionais', regraR1(X, R(atual), x => amplo(x) && !UFS4.includes(x.jogo.comp)))); }
  saida.vaiAoAr = !conf.some(Boolean);
  console.log(`  ${saida.vaiAoAr ? 'passou pela conferência (vai ao ar só com o aval do dono)' : 'NÃO vai ao ar'}: ${nomeDe(atual)}`);
  console.log(`\nPasso 5: o desconto da Série A nos estaduais`);
  { const sem = { ...atual, semDesconto: true }, r = regraR1(R(atual), R(sem), x => UFS4.includes(x.jogo.comp) && (ehA(x.jogo.casa, x.jogo.ano) || ehA(x.jogo.fora, x.jogo.ano)));
    saida.passos.push({ rotulo: '5 desconto', cand: nomeDe(atual), atual: nomeDe(sem), r }); console.log(linhaR1(`5: ${nomeDe(atual)} × ${nomeDe(sem)}`, r));
    if (!r.adota) { atual = sem; saida.fica = nomeDe(atual); saida.modelo = atual; } console.log(`  fica: ${nomeDe(atual)}`); }
  // os números de 2022–2026 de W, com e sem o desconto (o passo 5 é um fio: o dono decide)
  const numerosDe = m => { const f = ajuste(TODOS, m), nomes = [...new Set(Object.values(m.grupos))];
    return { degrau: Object.fromEntries(['B', 'C', 'D', 'N'].map(d => [d, d === 'N' && m.nEqD ? 'igual ao da Série D' : +f.b[COL.nivel[d]].toFixed(3)])), estadoMetade: Object.fromEntries(Object.entries(COL.uf).map(([u, i]) => [u, +(f.b[i] * 0.5).toFixed(3)])), descontoSerieA: m.semDesconto ? 0 : +f.b[COL.spA].toFixed(3), memoriaA: +f.b[COL.memoria.A].toFixed(3), flaPal: +f.b[COL.flaPal].toFixed(3), bonus: Object.fromEntries(nomes.map((g, i) => [g, `${f.b[COL.bonus[i]].toFixed(3)} ± ${f.ep[COL.bonus[i]].toFixed(3)}`])) }; };
  saida.numeros = {};
  for (const m of [{ ...atual, semDesconto: undefined }, { ...atual, semDesconto: true }].map(m => JSON.parse(JSON.stringify(m)))) { const n = numerosDe(m); saida.numeros[nomeDe(m)] = n; console.log(`Números de ${nomeDe(m)} (2022–2026): degrau ${JSON.stringify(n.degrau)} · desconto ${n.descontoSerieA} · estado (metade) SP ${n.estadoMetade.SP} RJ ${n.estadoMetade.RJ} MG ${n.estadoMetade.MG} RS ${n.estadoMetade.RS}`); }
  fs.writeFileSync(path.join(RAIZ, 'eval', 'out', 'estaduais_simples2.json'), JSON.stringify(saida, null, 1) + '\n');
}
