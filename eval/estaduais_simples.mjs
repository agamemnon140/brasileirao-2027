// ESTUDO (15/12/2026, manhã): o bônus do clube pequeno no estadual, do mais simples para cima.
//
//   node eval/estaduais_simples.mjs
//
// Princípio do dono (15/12, 8h01): "tentar ter regras relativamente estáveis — entre dois modelos
// parecidos deveríamos usar o mais simples, ou com menos parâmetros, para não overindex ao passado.
// Por exemplo — será que Paulista precisa de bônus diferentes para série b e c, ou série d e sem
// série? E será que o bônus para essas séries precisa ser diferente entre estadual".
//
// Hoje há dois bônus com formas diferentes: o degrau paulista por divisão (C +0,098, D +0,288, sem
// série +0,462; B zero), ajustado em 03/12 junto com as séries, e o degrau do estadual de 14/12 só
// para o sem série, um por estado (RJ +0,278, MG +0,342, RS +0,191). Aqui os dois são refeitos do
// mesmo jeito, nos jogos dos quatro estaduais (Paulistão A1 e A2, Carioca, Mineiro, Gaúcho de 2022 a
// 2026), com a força de partida do fechamento sem o degrau paulista, os gols, o mando e o desconto
// da Série A do Paulistão nos quatro (como hoje), e o bônus na força de partida do clube (vale em
// todo jogo dele, como hoje).
//
// RÉGUA, ESCRITA ANTES DE RODAR (15/12/2026, 8h15). Uma escada do mais simples para cima; cada
// degrau só entra se passar pela R1 de 03/12, nos jogos dos quatro estaduais, contra o último que
// entrou. Fica o último que entrou.
//   M0  nenhum bônus.
//   U1  um bônus para todo clube abaixo da Série A (B, C, D e sem série), igual nos quatro estados.
//   U2  dois bônus, B e C juntos, D e sem série juntos, iguais nos quatro estados.
//   R2  como U2, com o bônus de D e sem série de cada estado (o de B e C, comum).
//   C0  a forma de hoje: em SP um por divisão (C, D, sem série; B zero); nos outros três, só o sem
//       série, um por estado.
// Informados: C0 contra o que ficar, e os números no ar hoje (o degrau paulista do ajuste conjunto
// e o do estadual de 14/12) contra o que ficar.
//
// PARTE 2, RÉGUA ESCRITA ANTES DE RODAR (15/12/2026, 8h25), depois do resultado da parte 1 (C0
// passou contra U2 em 4 de 4 anos): qual parte da forma de hoje faz a diferença. Outra escada,
// com o bônus por divisão igual nos quatro estados, do mais simples para cima:
//   M0 → D3  só o sem série, um bônus para os quatro estados.
//      → D2  D e sem série, cada um o seu, iguais nos quatro.
//      → D1  C, D e sem série, cada um o seu, iguais nos quatro (B zero).
//      → C0  a forma de hoje (seis números).
// Mesma regra: cada degrau entra se passar pela R1 contra o último que entrou; fica o último.
//
// PARTE 3, RÉGUA ESCRITA ANTES DE RODAR (15/12/2026, 8h15 da tarde do dono: 8h11 "Mas o pênalti
// para série A ficou?"; escrita às 8h20). Em todos os modelos acima o desconto da Série A ficou o do
// fechamento (−0,20, ajustado com o Paulistão), igual nos quatro. Pelo princípio ele também tem de
// se provar ao lado do bônus único:
//   D3s  só o bônus do sem série, sem desconto da Série A (o bônus reajustado).
//   D3a  o bônus e o desconto, os dois ajustados juntos nos quatro estaduais.
// D3a entra se passar pela R1 contra D3s; senão fica D3s. D3 (o desconto do fechamento, fixo)
// contra D3s, informado.
//
// PARTE 4, RÉGUA ESCRITA ANTES DE RODAR (15/12/2026, 8h20; dono, 8h14: "você testou também se tem
// algum ganho significativo de diferenciar por estado? Ex ter o bônus da série d para o paulista").
// Sobre D3 (−0,20 da Série A e um bônus do sem série para os quatro):
//   X1  mais um bônus para o clube da Série D só em São Paulo.
//   X2  o bônus do sem série de cada estado (quatro números no lugar de um).
// Cada uma contra D3 pela R1 nos jogos dos quatro estaduais. Passando as duas, as duas juntas
// contra a de maior ganho. Nenhuma passa: fica D3. Aviso: com as partes 1 a 3, já são onze
// comparações nesta manhã; uma passagem por pouco pede cautela.
//
// PARTE 5, RÉGUA ESCRITA ANTES DE RODAR (15/12/2026, 8h25; dono, 8h17: "O rank médio dos times
// sem séries não vai passar os da série d assim certo?"). Com D3 (+0,30), o sem série médio fica
// um pouco acima do Série D médio (o degrau nacional entre os dois é 0,258). Candidata sem número
// próprio:
//   Z   no estadual, o clube sem série vale o mesmo que o da Série D: o bônus é a distância
//       nacional entre as duas divisões (degrau D − degrau sem série), sem ajuste.
// D3 só fica com o número ajustado se passar pela R1 contra Z; senão fica Z.
//
// PARTE 6, RÉGUA ESCRITA ANTES DE RODAR (15/12/2026, 8h35; dono, 8h21: "Será que o princípio não
// deveria ser mais amplo? Tem algum lugar que simulamos que sem série performam pior que a série
// d?"). Fora dos estaduais simulados, o sem série fica 0,258 abaixo do Série D: é o degrau nacional
// do fechamento, ajustado sobretudo na Copa do Brasil. Candidata:
//   W   o princípio amplo: o sem série vale como o da Série D em todo lugar. No ajuste nacional o
//       degrau do sem série é o mesmo da Série D (um número a menos no fechamento); nos estaduais
//       nada além disso.
// Z (a regra das 8h25) só fica se passar pela R1 contra W nos jogos nacionais com clube sem série
// (a Copa do Brasil, sobretudo). Informados: todos os jogos nacionais e os dos quatro estaduais.
//
// PARTE 7, RÉGUA ESCRITA ANTES DE RODAR (15/12/2026, 8h30; dono, 8h25: "Vale retestar se não
// deveria ter um bônus para (série d + sem série) nos estaduais que estávamos analisando?"). Com W o
// sem série e o Série D têm o mesmo degrau nacional; a pergunta é se, nos quatro estaduais, os dois
// juntos rendem acima dele.
//   WB  W mais um bônus para o clube da Série D e o sem série dos quatro estados (um número, na
//       força de partida, como os de antes; ajustado nos estaduais).
// WB entra se passar pela R1 contra W nos jogos dos quatro estaduais. Informados: por estado e os
// jogos nacionais desses clubes.
//
// PARTE 8, CONFERÊNCIA ANTES DE APLICAR (15/12/2026, 8h40): W contra o que está no ar, onde o
// degrau paulista também age e as partes 1 a 7 não mediram: os jogos nacionais (Séries C e D,
// Copa do Brasil) dos clubes paulistas de C, D e sem série. Informada; ver docs/DECISOES.md.
import fs from 'node:fs';
import path from 'node:path';
import { carregarBrasil, SERIES, RAIZ } from './lib/dados.mjs';
import { carregarPaulistao } from './lib/paulistao.mjs';
import { carregarEstaduais, ESTADOS } from './lib/estaduais.mjs';
import { rhoDe, contextoDe, COL } from './lib/sementes.mjs';
import { ajustar, errosPadrao } from './lib/poisson.mjs';
import { replay, forcaSimetrica, normalizadores } from './lib/replay.mjs';
import { regraR1, linhaR1, ANOS_ESCOLHA, ANO_CONFIRMA } from './lib/metricas.mjs';
import { LIGA } from './copa_do_brasil.mjs';
import { fitDe } from './estadual.mjs';
import { INTENSIDADE } from './desenho.mjs';
import { FINAL, sitDe, prever } from './estaduais_rj_mg_rs.mjs';

const B = carregarBrasil(), P = carregarPaulistao(), E = carregarEstaduais();
const TODOS = [...ANOS_ESCOLHA, ANO_CONFIRMA], treino = ano => ANOS_ESCOLHA.filter(a => a !== ano);
const UFS4 = ['SP', ...ESTADOS], ehA = (c, ano) => (B.divisao(c, ano) === 'A' ? 1 : 0);
const jogosEst = [...P.jogos, ...E.jogos];
// a força de partida do fechamento sem o degrau paulista (o bônus de cada modelo entra no lugar)
const rho0 = (sit, b, v = FINAL) => rhoDe(sit, v, b, INTENSIDADE) - (sit.uf === 'SP' && FINAL.spDivs.includes(sit.div) ? b[COL.sp[sit.div]] * (INTENSIDADE.sp ?? 1) : 0);

// Cada modelo: o grupo do bônus de um clube (estado, divisão) ou null.
const MODELOS = {
  M0: () => null,
  U1: (uf, div) => (['B', 'C', 'D', 'N'].includes(div) ? 'abaixo da A' : null),
  U2: (uf, div) => (['B', 'C'].includes(div) ? 'B e C' : ['D', 'N'].includes(div) ? 'D e sem série' : null),
  R2: (uf, div) => (['B', 'C'].includes(div) ? 'B e C' : ['D', 'N'].includes(div) ? `D e sem série ${uf}` : null),
  D3: (uf, div) => (div === 'N' ? 'sem série' : null),
  D2: (uf, div) => (['D', 'N'].includes(div) ? div : null),
  X1: (uf, div) => (div === 'N' ? 'sem série' : div === 'D' && uf === 'SP' ? 'Série D de SP' : null),
  X2: (uf, div) => (div === 'N' ? `sem série ${uf}` : null),
  X12: (uf, div) => (div === 'N' ? `sem série ${uf}` : div === 'D' && uf === 'SP' ? 'Série D de SP' : null),
  W: () => null,
  WB: (uf, div) => (['D', 'N'].includes(div) ? 'D e sem série' : null),
  Z: (uf, div) => (div === 'N' ? 'sem série' : null),
  D3s: (uf, div) => (div === 'N' ? 'sem série' : null),
  D3a: (uf, div) => (div === 'N' ? 'sem série' : null),
  D1: (uf, div) => (['C', 'D', 'N'].includes(div) ? div : null),
  C0: (uf, div) => (uf === 'SP' ? (['C', 'D', 'N'].includes(div) ? `SP ${div}` : null) : div === 'N' ? `sem série ${uf}` : null),
};
// O desconto da Série A em cada modelo: o do fechamento (padrão), nenhum ou ajustado com o bônus.
const DESCONTO = { D3s: 'nenhum', D3a: 'ajustado' }, descontoDe = m => DESCONTO[m] || 'fixo';
// O ajuste nacional de cada modelo: o do fechamento ou, em W, com o sem série no degrau da Série D.
const VARIANTE = { W: { ...FINAL, nEqD: true }, WB: { ...FINAL, nEqD: true } }, varDe = m => VARIANTE[m] || FINAL;
const grupoDe = (m, sit) => (UFS4.includes(sit.uf) ? MODELOS[m](sit.uf, sit.div) : null);

const memo = {};
export function ajustarBonus(anos, m) {
  return (memo[anos.join() + m] ||= (() => {
    const fit = fitDe(anos, varDe(m)), b = fit.b, dS = descontoDe(m) === 'fixo' ? b[COL.spA] : 0, muS = b[COL.mu.SP], hS = b[COL.mando.SP], L = [], cols = descontoDe(m) === 'ajustado' ? ['desconto da Série A'] : [];
    const col = g => { if (g === null) return null; let j = cols.indexOf(g); if (j < 0) { cols.push(g); j = cols.length - 1; } return j; };
    for (const g of jogosEst) {
      if (!anos.includes(g.ano)) continue;
      const sc = sitDe(g.casa, g.ano), sf = sitDe(g.fora, g.ano), d = rho0(sc, b, varDe(m)) - rho0(sf, b, varDe(m)) + dS * (ehA(g.casa, g.ano) - ehA(g.fora, g.ano));
      const x = [], jc = col(grupoDe(m, sc)), jf = col(grupoDe(m, sf));
      if (jc !== null) x.push([jc, 1]); if (jf !== null) x.push([jf, -1]);
      if (descontoDe(m) === 'ajustado') { const a = ehA(g.casa, g.ano) - ehA(g.fora, g.ano); if (a) x.push([0, a]); }
      L.push({ y: g.gc, o: d + muS + hS, x }); L.push({ y: g.gf, o: -d + muS, x: x.map(([j, u]) => [j, -u]) });
    }
    // Z: o bônus do sem série é a distância nacional até a Série D, sem ajuste
    if (m === 'Z') return { fit, bonus: { 'sem série': b[COL.nivel.D] - b[COL.nivel.N] }, ep: { 'sem série': 0 }, dS };
    if (!cols.length) return { fit, bonus: {}, ep: {}, dS };
    const f = ajustar(L, cols.length), ep = errosPadrao(L, f.b);
    const bonus = Object.fromEntries(cols.map((g, j) => [g, f.b[j]]));
    return { fit, bonus, ep: Object.fromEntries(cols.map((g, j) => [g, ep[j]])), dS: descontoDe(m) === 'ajustado' ? bonus['desconto da Série A'] : dS };
  })());
}

// Replay de um ano (como em eval/estaduais_rj_mg_rs.mjs), com o bônus do modelo ajustado nos outros anos.
export function preverM(ano, m) {
  const f = ajustarBonus(treino(ano), m), b = f.fit.b;
  const jogos = [...B.jogos.filter(g => g.ano === ano).map(g => ({ ...g, ord: 1 })), ...jogosEst.filter(g => g.ano === ano).map(g => ({ ...g, ord: 0 }))].sort((a, z) => a.data.localeCompare(z.data) || a.ord - z.ord);
  const clubes = [...new Set(jogos.flatMap(g => [g.casa, g.fora]))];
  const rho = c => { const s = sitDe(c, ano), g = grupoDe(m, s); return rho0(s, b, varDe(m)) + (g !== null ? f.bonus[g] ?? 0 : 0); };
  const forca = forcaSimetrica(Object.fromEntries(clubes.map(c => [c, rho(c)])));
  const Kn = Object.fromEntries(SERIES.map(s => [s, normalizadores(clubes.filter(c => B.divisao(c, ano) === s), forca)]));
  const cb = contextoDe(b, 'CB'), muS = b[COL.mu.SP], hS = b[COL.mando.SP], dS = f.dS;
  const ctxEst = g => { const a = dS * (ehA(g.casa, ano) - ehA(g.fora, ano)), mc = Math.exp(muS + hS + a), mf = Math.exp(muS - a); return { total: mc + mf, pesoCasa: mc / (mc + mf) }; };
  return replay(jogos, forca, g => (UFS4.includes(g.comp) ? ctxEst(g) : g.comp === 'CB' ? { ...cb, w: 1 } : { ...LIGA[g.comp], ...Kn[g.comp], w: 1 }));
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(RAIZ, 'eval', 'estaduais_simples.mjs')) {
  const doEstadual = x => UFS4.includes(x.jogo.comp), R = Object.fromEntries(Object.keys(MODELOS).map(m => [m, Object.fromEntries(TODOS.map(a => [a, preverM(a, m)]))]));
  R.HOJE = Object.fromEntries(TODOS.map(a => [a, prever(a, { degN: true })]));
  const saida = { regua: 'escada M0 → U1 → U2 → R2 → C0; cada degrau entra se passar pela R1 contra o último que entrou, nos jogos dos quatro estaduais', comparacoes: {}, numeros: {} };
  const cmp = (a, z, rotulo = '') => { const r = regraR1(R[a], R[z], doEstadual); saida.comparacoes[`${a} × ${z}`] = r; console.log(linhaR1(`${a} × ${z}${rotulo}`, r)); for (const uf of UFS4) console.log(linhaR1(`   ${uf}`, regraR1(R[a], R[z], x => x.jogo.comp === uf))); return r.adota; };
  let fica = 'M0';
  for (const m of ['U1', 'U2', 'R2', 'C0']) if (cmp(m, fica)) fica = m;
  saida.fica = fica;
  console.log(`\nFica: ${fica}`);
  console.log('\nInformados:');
  if (fica !== 'C0') cmp('C0', fica, ' (a forma de hoje contra o que fica)');
  if (fica !== 'HOJE') cmp('HOJE', fica, ' (os números no ar contra o que fica)');
  console.log('\nParte 2 (régua das 8h25)');
  let fica2 = 'M0';
  for (const m of ['D3', 'D2', 'D1', 'C0']) if (cmp(m, fica2)) fica2 = m;
  saida.fica2 = fica2;
  console.log(`\nFica (parte 2): ${fica2}`);
  if (fica2 !== 'C0') cmp('C0', fica2, ' (a forma de hoje contra o que fica, informado)');
  console.log('\nParte 3 (régua das 8h20): o desconto da Série A ao lado do bônus único');
  const fica3 = cmp('D3a', 'D3s') ? 'D3a' : 'D3s'; saida.fica3 = fica3;
  cmp('D3', 'D3s', ' (o desconto do fechamento, fixo; informado)');
  console.log(`\nFica (parte 3): ${fica3}`);
  console.log('\nParte 4 (régua das 8h20): diferenciar por estado');
  const x1 = cmp('X1', 'D3'), x2 = cmp('X2', 'D3');
  let fica4 = x1 && x2 ? null : x1 ? 'X1' : x2 ? 'X2' : 'D3';
  if (!fica4) { const melhor = saida.comparacoes['X1 × D3'].agregado.media <= saida.comparacoes['X2 × D3'].agregado.media ? 'X1' : 'X2'; fica4 = cmp('X12', melhor) ? 'X12' : melhor; }
  saida.fica4 = fica4; console.log(`\nFica (parte 4): ${fica4}`);
  console.log('\nParte 5 (régua das 8h25): o sem série vale o mesmo que o da Série D');
  const fica5 = cmp('D3', 'Z') ? 'D3' : 'Z'; saida.fica5 = fica5; console.log(`\nFica (parte 5): ${fica5}`);
  console.log('\nParte 6 (régua das 8h35): o sem série vale como o da Série D em todo lugar');
  const comSemSerie = x => !UFS4.includes(x.jogo.comp) && [x.jogo.casa, x.jogo.fora].some(c => sitDe(c, x.jogo.ano).div === 'N');
  const r6 = regraR1(R.Z, R.W, comSemSerie); saida.comparacoes['Z × W (nacionais com sem série)'] = r6; console.log(linhaR1('Z × W, jogos nacionais com clube sem série', r6));
  console.log(linhaR1('   informado: todos os nacionais', regraR1(R.Z, R.W, x => !UFS4.includes(x.jogo.comp))));
  console.log(linhaR1('   informado: os quatro estaduais', regraR1(R.Z, R.W, doEstadual)));
  const fica6 = r6.adota ? 'Z' : 'W'; saida.fica6 = fica6;
  { const fz = ajustarBonus(TODOS, 'Z').fit.b, fw = ajustarBonus(TODOS, 'W').fit.b; console.log(`Degraus nacionais (2022–2026): Z (o fechamento) D ${fz[COL.nivel.D].toFixed(3)}, sem série ${fz[COL.nivel.N].toFixed(3)} · W D = sem série ${fw[COL.nivel.D].toFixed(3)}`); }
  console.log(`\nFica (parte 6): ${fica6}`);
  console.log('\nParte 7 (régua das 8h30): um bônus para Série D e sem série nos estaduais, sobre W');
  const fica7 = cmp('WB', 'W') ? 'WB' : 'W'; saida.fica7 = fica7;
  const dosQuatro = x => !UFS4.includes(x.jogo.comp) && [x.jogo.casa, x.jogo.fora].some(c => { const t = sitDe(c, x.jogo.ano); return UFS4.includes(t.uf) && ['D', 'N'].includes(t.div); });
  console.log(linhaR1('   informado: jogos nacionais dos clubes de D e sem série dos quatro estados', regraR1(R.WB, R.W, dosQuatro)));
  console.log(`\nFica (parte 7): ${fica7}`);
  console.log('\nParte 8 (conferência das 8h40): W contra o que está no ar');
  const spBaixo = x => !UFS4.includes(x.jogo.comp) && [x.jogo.casa, x.jogo.fora].some(c => { const t = sitDe(c, x.jogo.ano); return t.uf === 'SP' && ['C', 'D', 'N'].includes(t.div); });
  const c8 = (rot, f) => { const r = regraR1(R.W, R.HOJE, f); saida.comparacoes[`W × no ar: ${rot}`] = r; console.log(linhaR1(`W × no ar, ${rot}`, r)); };
  c8('jogos nacionais de clube paulista de C, D e sem série', spBaixo);
  for (const comp of ['C', 'D', 'CB']) c8(`   só ${comp}`, x => spBaixo(x) && x.jogo.comp === comp);
  c8('todos os jogos nacionais', x => !UFS4.includes(x.jogo.comp));
  c8('os quatro estaduais', doEstadual);
  console.log('\nBônus ajustados em 2022–2026 (± erro-padrão):');
  for (const m of Object.keys(MODELOS)) { const f = ajustarBonus(TODOS, m); saida.numeros[m] = Object.fromEntries(Object.entries(f.bonus).map(([g, v]) => [g, `${v.toFixed(3)} ± ${f.ep[g].toFixed(3)}`])); console.log(`  ${m}: ${Object.entries(saida.numeros[m]).map(([g, v]) => `${g} ${v}`).join(' · ') || '—'}`); }
  fs.writeFileSync(path.join(RAIZ, 'eval', 'out', 'estaduais_simples.json'), JSON.stringify(saida, null, 1) + '\n');
}
