// A LIBERTADORES E A SUL-AMERICANA SIMULADAS DE 2027 CONTRA DEZ ANOS DE HISTÓRIA.
//
//   node eval/calibracao_copas_2027.mjs                     (15 segundos; grava eval/out/calibracao_copas_2027.txt)
//   node eval/calibracao_copas_2027.mjs --forca-do-clube    o mesmo, com a candidata P3 de eval/continentais.mjs
//
// Pergunta do dono em 13/12/2026, depois de ver uma final Colômbia × Equador na Libertadores
// simulada: "como podemos checar se a calibração está bem feita?".
//
// Esta é a leitura rápida, com o motor que está no ar e os participantes de 2027: sorteia
// 20.000 temporadas e compara com o que aconteceu de 2017 a 2026 (data/conmebol), em três
// blocos de país (Brasil, Argentina e os outros oito):
//   1. quantos clubes de cada bloco chegam a cada fase, por temporada
//   2. de onde são os finalistas, e com que frequência sai uma final de cada tipo
//   3. quem passa nos confrontos de oitavas a semifinal entre blocos diferentes
//   4. pontos por jogo na fase de grupos
// O que ela NÃO é: um backtest. Compara o campo de 2027 com a média de dez anos em que os
// participantes e a força deles eram outros. A conferência com a força de cada ano e os
// confrontos reais está em eval/copas_horizonte.mjs ("Calibração por país e por confronto"),
// e cobre 2022 a 2026. As duas se leem juntas.
//
// --forca-do-clube é um ensaio, não o motor: soma à força de cada clube estrangeiro a
// candidata P3 de eval/continentais.mjs (κ·√(pontos + histórico) nas copas da Conmebol, com o
// degrau do país corrigido para a média do país ficar onde está), para ver o que ela mudaria
// nestas tabelas. Clube sem ponto nem histórico entra com força zero.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { preparar, temporada } from '../engine/competicoes.mjs';
import { estadoDe, cfgDe, AJUSTES_PADRAO } from '../engine/projecao.mjs';
import { mulberry32 } from '../engine/rng.mjs';
import { lerEntradas } from '../scripts/projecao.mjs';
import { campanhas, chave, pais as paisDe } from '../scripts/fontes/ranking_conmebol.mjs';

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), NS = 20000, DE = 2017, ATE = 2026;
const E = lerEntradas(), C = Object.fromEntries(E.competicoes.map(c => [c.id, c])), estado = estadoDe(E, { ajustes: AJUSTES_PADRAO }), cfg = cfgDe(AJUSTES_PADRAO);
const ENSAIO = process.argv.includes('--forca-do-clube'), ler = a => JSON.parse(fs.readFileSync(path.join(RAIZ, a), 'utf8'));
// Desde 14/12 a força própria do estrangeiro está no motor (P.continentais.forcaConmebol): o
// ensaio somaria duas vezes. Fica para o registro de 13/12 (eval/out/calibracao_copas_2027_forca_do_clube.txt).
if (ENSAIO && E.parametros.continentais.forcaConmebol) { console.log('O motor já tem a força própria do estrangeiro (14/12/2026): o ensaio não se aplica.'); process.exit(0); }
if (ENSAIO) {
  const K = ler('eval/out/continentais.json'), com = K.forcaDoClube.coeficientes['2022-2026'], sem = K.coeficientes['2022-2026'].pais, M = ler('data/2027/fontes/campeoes_nacionais.json'), rc = ler('data/2027/fontes/ranking_conmebol_ano_a_ano.json');
  const n = x => String(x).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim(), OUTRO_NOME = { 'Cusco FC': 'Cusco', LDU: 'LDU Quito' }, feito = {};
  for (const id of ['LIB', 'SULA']) for (const t of C[id].times) {
    const pa = E.clubes[t].pais; if (!pa || pa === 'BRA' || E.clubes[t].vaga || feito[t] !== undefined) continue;
    const nome = n(OUTRO_NOME[t] || t.replace(/-(ARG|BOL|CHI|COL|ECU|PAR|PER|URU|VEN)$/, '')), c = rc.clubes.find(x => x.pais === pa && (n(x.nome) === nome || (x.nosJogos && n(x.nosJogos) === nome))), k = c && M.clubes[`${c.nosJogos || c.nome}|${pa}`];
    feito[t] = com.pais[pa] - sem[pa].rho + com.kappa * (k ? Math.sqrt(k[3] + k[2]) : 0);
    estado.forca.atk[t] *= Math.exp(feito[t]); estado.forca.def[t] *= Math.exp(-feito[t]);
  }
  const o = Object.entries(feito).sort((a, b) => b[1] - a[1]), f2 = x => (x >= 0 ? '+' : '−') + Math.abs(x).toFixed(2);
  console.log(`ENSAIO: força do clube estrangeiro (κ = ${com.kappa}). Quem mais sobe: ${o.slice(0, 8).map(([t, d]) => `${t} ${f2(d)}`).join(', ')}. Quem mais desce: ${o.slice(-6).reverse().map(([t, d]) => `${t} ${f2(d)}`).join(', ')}.`);
}
const { C: H, lido } = campanhas();
const bloco = p => (p === 'BRA' ? 'BRA' : p === 'ARG' ? 'ARG' : 'outros'), BLOCOS = ['BRA', 'ARG', 'outros'], FASES = ['oitavas', 'quartas', 'semi', 'final', 'titulo'], PROX = { oitavas: 'quartas', quartas: 'semi', semi: 'final' };
const faseDe = s => { s = s.toLowerCase(); return s.includes('round of 16') ? 'oitavas' : s.includes('quarter') ? 'quartas' : s.includes('semi') ? 'semi' : null; };
const zero = () => Object.fromEntries(BLOCOS.map(b => [b, 0])), par = (a, b) => [a, b].sort((x, y) => BLOCOS.indexOf(x) - BLOCOS.indexOf(y)).join(' × ');
// chance de ver k ou menos em n anos, se a frequência simulada valesse
const cauda = (k, n, q) => { let s = 0; for (let j = 0; j <= k; j++) { let c = 1; for (let i = 0; i < j; i++) c = c * (n - i) / (i + 1); s += c * q ** j * (1 - q) ** (n - j); } return s; };
const L = [], p = s => { L.push(s); console.log(s); }, pc = (x, d = 1) => (100 * x).toFixed(d);

p(`Libertadores e Sul-Americana: ${NS} temporadas de 2027 sorteadas ${ENSAIO ? 'com a força do clube estrangeiro (ensaio)' : 'pelo motor que está no ar'}, contra ${DE}–${ATE} (${ATE - DE + 1} edições).`);
for (const id of ['LIB', 'SULA']) {
  const copa = id === 'LIB' ? 'lib' : 'sula', P = preparar(C[id], estado, cfg), pais = C[id].times.map(t => E.clubes[t].pais || 'BRA'), rnd = mulberry32(77), rndD = mulberry32(78);
  const sim = Object.fromEntries(FASES.map(f => [f, zero()])), real = Object.fromEntries(FASES.map(f => [f, zero()])), finalistas = {}, mmS = {}, mmR = {}, gS = Object.fromEntries(BLOCOS.map(b => [b, [0, 0]])), gR = Object.fromEntries(BLOCOS.map(b => [b, [0, 0]]));
  const conta = (o, k, primeiro) => { (o[k] ||= [0, 0])[1]++; if (primeiro) o[k][0]++; };
  let comOutro = 0, soOutros = 0, colEcu = 0, brasileira = 0;
  for (let s = 0; s < NS; s++) {
    const T = temporada(P, rnd, rndD);
    for (const f of FASES) for (const i of T.ev[f]) sim[f][bloco(pais[i])]++;
    const [a, b] = T.ev.final.map(i => pais[i]);
    for (const x of [a, b]) finalistas[x] = (finalistas[x] || 0) + 1;
    if (bloco(a) === 'outros' || bloco(b) === 'outros') comOutro++;
    if (bloco(a) === 'outros' && bloco(b) === 'outros') soOutros++;
    if ((a === 'COL' && b === 'ECU') || (a === 'ECU' && b === 'COL')) colEcu++;
    if (a === 'BRA' && b === 'BRA') brasileira++;
    for (const c of T.cruz) { if (!c.jogos || !PROX[c.fase]) continue; const v = bloco(pais[c.vencedor]), d = bloco(pais[c.perdedor]); if (v !== d) conta(mmS, par(v, d), v === par(v, d).split(' × ')[0]); }
    for (const i of T.ev.grupos) { gS[bloco(pais[i])][0] += T.ptsLiga[i]; gS[bloco(pais[i])][1] += 6; }
  }
  let anos = 0, rComOutro = 0, rBrasileira = 0; const finais = [];
  for (let ano = DE; ano <= ATE; ano++) {
    anos++; const T = H[ano][copa], fin = [], vistos = new Set();
    for (const [k, c] of Object.entries(T)) { const b = bloco(k.split('|')[1]); for (const f of FASES) if (f === 'titulo' ? c.campeao : c[f]) real[f][b]++; if (c.final) fin.push(k.split('|')[1]); }
    if (fin.some(x => bloco(x) === 'outros')) { rComOutro++; finais.push(`${ano} (${fin.join(' × ')})`); }
    if (fin.length === 2 && fin.every(x => x === 'BRA')) rBrasileira++;
    for (const j of lido[ano][copa].jogos) {
      const kc = chave(j.casa, paisDe(j.casaPais)), kf = chave(j.fora, paisDe(j.foraPais)), bc = bloco(kc.split('|')[1]), bf = bloco(kf.split('|')[1]);
      if (j.papel === 'grupos' && j.gc !== null) { gR[bc][0] += j.gc > j.gf ? 3 : j.gc === j.gf ? 1 : 0; gR[bc][1]++; gR[bf][0] += j.gf > j.gc ? 3 : j.gc === j.gf ? 1 : 0; gR[bf][1]++; }
      const f = j.papel === 'finais' ? faseDe(j.secao) : null; if (!f || bc === bf) continue;
      const k = f + [kc, kf].sort().join('~'); if (vistos.has(k)) continue; vistos.add(k);
      const venc = T[kc][PROX[f]] ? bc : T[kf][PROX[f]] ? bf : null; if (venc) conta(mmR, par(bc, bf), venc === par(bc, bf).split(' × ')[0]);
    }
  }
  p(`\n${id === 'LIB' ? 'LIBERTADORES' : 'SUL-AMERICANA'}`);
  p('  Clubes por fase, por temporada (simulado | real):');
  for (const f of FASES) p(`    ${(f === 'titulo' ? 'título' : f).padEnd(8)} ` + BLOCOS.map(b => `${b} ${(sim[f][b] / NS).toFixed(2)} | ${(real[f][b] / anos).toFixed(2)}`).join('   '));
  const q = comOutro / NS;
  p(`  Final com clube de fora do Brasil e da Argentina: simulado em ${pc(q)}% das temporadas; real em ${rComOutro} de ${anos}${finais.length ? ` (${finais.join(', ')})` : ''}. Chance de ver ${rComOutro ? `${rComOutro} ou menos` : 'nenhuma'} em ${anos} se a frequência simulada valesse: ${pc(cauda(rComOutro, anos, q))}%.`);
  p(`  Final só com clubes de fora: ${pc(soOutros / NS)}% (uma em ${Math.round(NS / soOutros)}). Colômbia × Equador: ${pc(colEcu / NS, 2)}% (uma em ${Math.round(NS / colEcu)}). Final brasileira: simulado ${pc(brasileira / NS)}%, real ${rBrasileira} de ${anos}.`);
  p('  Finalistas por país, por temporada (simulado): ' + Object.entries(finalistas).sort((a, b) => b[1] - a[1]).map(([x, n]) => `${x} ${(n / NS).toFixed(2)}`).join(', '));
  p('  Confrontos de oitavas a semifinal entre blocos, passa o primeiro (simulado | real): ' + Object.keys(mmS).sort().map(k => `${k} ${pc(mmS[k][0] / mmS[k][1], 0)}% | ${mmR[k] ? `${pc(mmR[k][0] / mmR[k][1], 0)}% (${mmR[k][0]} de ${mmR[k][1]})` : '—'}`).join(' · '));
  p('  Pontos por jogo na fase de grupos (simulado | real): ' + BLOCOS.map(b => `${b} ${(gS[b][0] / gS[b][1]).toFixed(2)} | ${(gR[b][0] / gR[b][1]).toFixed(2)}`).join(' · '));
}
fs.writeFileSync(path.join(RAIZ, `eval/out/calibracao_copas_2027${ENSAIO ? '_forca_do_clube' : ''}.txt`), L.join('\n') + '\n');
