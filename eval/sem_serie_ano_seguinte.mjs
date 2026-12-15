// CONTA PARA EXPLICAR (15/12/2026, 18h41), não é candidata nem régua nova. Dono: "as diferenças que você mostrou do
// previsto vs real são bem significativas para alguns estados. Porque acha melhor não mudar?"
//
//   node eval/sem_serie_ano_seguinte.mjs   ->  eval/out/sem_serie_ano_seguinte.json
//
// Imita a decisão: em cada ano, de 2023 a 2026, corrige os estados em que os anos ANTERIORES mostravam diferença
// clara do clube sem série (desconto a mais de 2 erros padrão de zero, com 30 jogos ou mais, para mais ou para
// menos) e vê se o ano seguinte saiu melhor. O modelo de base é o do ar, sem os jogos do ano previsto; só o
// desconto usa apenas o passado. Desconto inteiro e metade, da pré-temporada e durante a temporada.
import fs from 'node:fs';
import path from 'node:path';
import { RAIZ } from './lib/dados.mjs';
import { carregarPaulistao } from './lib/paulistao.mjs';
import { carregarEstaduais } from './lib/estaduais.mjs';
import { carregarSeis } from './lib/seisEstaduais.mjs';
import { rhoDe, COL } from './lib/sementes.mjs';
import { ajustar, errosPadrao } from './lib/poisson.mjs';
import { ic, brier, media, ANOS_ESCOLHA } from './lib/metricas.mjs';
import { INTENSIDADE } from './desenho.mjs';
import { ajuste, MODELOS, sit, rodar as rodarModelo } from './dez_estados.mjs';
import { prever, age } from './sem_serie_estados.mjs';

const EST = [...carregarPaulistao().jogos, ...carregarEstaduais().jogos, ...carregarSeis().jogos], T = [2022, 2023, 2024, 2025, 2026];
const div = (c, a) => sit(c, a).div, ehN = (c, a) => (div(c, a) === 'N' ? 1 : 0), ehA = (c, a) => (div(c, a) === 'A' ? 1 : 0), metade = (c, a, b) => { const s = sit(c, a); return ['D', 'N'].includes(s.div) && COL.uf[s.uf] !== undefined ? (1 - INTENSIDADE.uf) * b[COL.uf[s.uf]] : 0; };
const ESTADOS = { PE: g => g.comp === 'PE', GO: g => g.comp === 'GO', RS: g => g.comp === 'RS', A2: g => g.sigla === 'A2', SC: g => g.comp === 'SC', PR: g => g.comp === 'PR', BA: g => g.comp === 'BA', CE: g => g.comp === 'CE', RJ: g => g.comp === 'RJ', MG: g => g.comp === 'MG', A1: g => g.comp === 'SP' && g.sigla === 'A1' };
const saida = { periodos: {}, anoSeguinte: {}, rotatividade: {} }, Q = rodarModelo(MODELOS.W4, true), pc = x => (100 * x).toFixed(0);

console.log('1. Vitórias, empates e derrotas do sem série contra outra divisão, previsto → real');
for (const [u, f] of Object.entries(ESTADOS)) { const de = anos => { const L = anos.flatMap(a => Q[a].filter(x => f(x.jogo) && ehN(x.jogo.casa, a) !== ehN(x.jogo.fora, a)).map(x => { const h = ehN(x.jogo.casa, a); return [h ? x.pH : x.pA, h ? +(x.gc > x.gf) : +(x.gf > x.gc), x.pD, +(x.gc === x.gf)]; })); return L.length ? { n: L.length, v: [media(L.map(x => x[0])), media(L.map(x => x[1]))], e: [media(L.map(x => x[2])), media(L.map(x => x[3]))] } : null; };
  const r = saida.periodos[u] = { '2022-24': de([2022, 2023, 2024]), '2025-26': de([2025, 2026]), tudo: de(T) }; console.log(`   ${u}: ` + Object.entries(r).map(([k, x]) => (x ? `${k} ${pc(x.v[0])}→${pc(x.v[1])}, empate ${pc(x.e[0])}→${pc(x.e[1])} (${x.n})` : `${k} –`)).join(' · ')); }

const desconto = (anos, f, base) => { const b = base.b, v = base.v, L = []; for (const g of EST) { if (!anos.includes(g.ano) || !f(g)) continue; const n = ehN(g.casa, g.ano) - ehN(g.fora, g.ano); if (!n) continue;
  const d = rhoDe(sit(g.casa, g.ano), v, b, INTENSIDADE) + metade(g.casa, g.ano, b) - rhoDe(sit(g.fora, g.ano), v, b, INTENSIDADE) - metade(g.fora, g.ano, b) + b[COL.spA] * (ehA(g.casa, g.ano) - ehA(g.fora, g.ano)); L.push({ y: g.gc, o: b[COL.mu.SP] + b[COL.mando.SP] + d, x: [[0, n]] }, { y: g.gf, o: b[COL.mu.SP] - d, x: [[0, -n]] }); }
  if (L.length < 60) return null; const r = ajustar(L, 1); return { x: r.b[0], ep: errosPadrao(L, r.b)[0] }; };
for (const [tam, k] of [['metade', 0.5], ['inteiro', 1]]) for (const [modo, pre] of [['da pré-temporada', true], ['durante a temporada', false]]) { const casos = []; console.log(`\n2. Corrigir com os anos anteriores: ${tam}, ${modo}`);
  for (const a of T.slice(1)) { const base = ajuste(ANOS_ESCOLHA.filter(x => x !== a), MODELOS.W4); for (const u of Object.keys(ESTADOS)) { if (u === 'A1') continue; const d = desconto(T.filter(x => x < a), ESTADOS[u], base); if (!d || Math.abs(d.x) < 2 * d.ep) continue;
    const c = prever(a, { fixo: { [a]: { [u]: k * d.x } } }, pre).filter(age([u])), b = prever(a, {}, pre).filter(age([u])); if (c.length) casos.push({ ano: a, uf: u, x: k * d.x, difs: c.map((x, i) => brier(x, x.gc, x.gf) - brier(b[i], x.gc, x.gf)) }); } }
  const res = L => ({ casos: L.length, ajudou: L.filter(x => media(x.difs) < 0).length, ...ic(L.flatMap(x => x.difs)) }), PE = res(casos.filter(x => x.uf === 'PE')), outros = res(casos.filter(x => x.uf !== 'PE')); saida.anoSeguinte[`${tam}, ${modo}`] = { PE, outros, casos: casos.map(({ difs, ...x }) => ({ ...x, dif: media(difs), n: difs.length })) };
  console.log('   ' + casos.map(x => `${x.ano} ${x.uf} ${x.x.toFixed(2)} ${media(x.difs) < 0 ? 'ajudou' : 'piorou'} ${media(x.difs).toFixed(4)}`).join(' · ')); for (const [n, r] of [['PE', PE], ['os outros', outros]]) console.log(`   ${n}: ajudou em ${r.ajudou} de ${r.casos}; ${r.media.toFixed(4)} [${r.lo.toFixed(4)}; ${r.hi.toFixed(4)}]`); }

let de = 0, ja = 0; for (const [u, f] of Object.entries(ESTADOS)) { const gr = a => new Set(EST.filter(g => g.ano === a && f(g)).flatMap(g => [g.casa, g.fora]).filter(c => ehN(c, a))); let n = 0, r = 0; for (const a of T.slice(1)) { const x = gr(a), y = gr(a - 1); if (!x.size || !y.size) continue; n += x.size; r += [...x].filter(c => y.has(c)).length; } saida.rotatividade[u] = [r, n]; de += n; ja += r; }
console.log(`\n3. Dos clubes sem série de um ano, já eram sem série no mesmo estadual no ano anterior: ${ja} de ${de} · ` + Object.entries(saida.rotatividade).map(([u, [r, n]]) => `${u} ${r}/${n}`).join(' '));
fs.writeFileSync(path.join(RAIZ, 'eval', 'out', 'sem_serie_ano_seguinte.json'), JSON.stringify(saida, null, 1) + '\n');
