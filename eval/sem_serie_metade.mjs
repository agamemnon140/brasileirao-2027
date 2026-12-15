// ADENDO à régua de eval/sem_serie_estados.mjs (15/12/2026, 18h10): a METADE do desconto medido.
//
//   node eval/sem_serie_metade.mjs   ->  eval/out/sem_serie_metade.json
//
// Por que existe: em Pernambuco o desconto inteiro passou da pré-temporada e ficou no quase durante a
// temporada (o IC vai a +0,0031), porque em 2025 era grande demais. A metade é a prudência que o modelo
// já usa com o efeito do estado (entra pela metade nos nacionais).
//
// O QUE JÁ FOI VISTO antes de escrever (não é um teste às cegas): a curva com número fixo. Em Pernambuco,
// de -0,10 a -0,30 melhora nos cinco anos, nos dois modos; em Goiás, 2025 e 2026 pioram com qualquer tamanho.
// E os campeonatos de Pernambuco refeitos: com o modelo do ar, 8,3 semifinalistas sem série esperados para 5
// reais; com o desconto inteiro, 2,6; com a metade, 5,0.
//
// RÉGUA, ESCRITA ANTES DE RODAR. Por ser uma segunda tentativa (dois tamanhos, dez estados), o IC é de 99% para todos:
//   1. Metade do desconto que sai dos anos de treino, estado a estado: PE, GO, SP, A2 (só a Série A2 paulista),
//      RJ, MG, RS, SC, BA, CE. Passa quem cumpre a R1 nos dois modos, com IC de 99% abaixo de zero.
//   2. Para quem passar, os mesmos lugares da regra 21. Nos recortes com menos de 300 jogos, o limite de
//      0,0010 na média fica abaixo do ruído: neles só reprova o IC de 95% acima de zero, e a média é informada.
//   3. O teste cego com a metade: os estados escolhidos só com os anos de treino.
import fs from 'node:fs';
import path from 'node:path';
import { RAIZ } from './lib/dados.mjs';
import { regraR1, linhaR1, ic, brier, ANOS_ESCOLHA, ANO_CONFIRMA } from './lib/metricas.mjs';
import { sit } from './dez_estados.mjs';
import { rodar, valores, age, icq } from './sem_serie_estados.mjs';

const TODOS = [...ANOS_ESCOLHA, ANO_CONFIRMA], DEZ = ['SP', 'RJ', 'MG', 'RS', 'PR', 'SC', 'PE', 'BA', 'CE', 'GO'], f4 = x => (x >= 0 ? '+' : '−') + Math.abs(x).toFixed(4), uf = (c, a) => sit(c, a).uf, saida = { estados: {}, onde: {}, cega: {} };
const difs = (c, b, f, anos = ANOS_ESCOLHA) => anos.flatMap(a => { const p = c[a].filter(f), q = b[a].filter(f); return p.map((x, i) => brier(x, x.gc, x.gf) - brier(q[i], x.gc, x.gf)); });
console.log('1. Metade do desconto, estado a estado');
for (const u of ['PE', 'GO', 'SP', 'A2', 'RJ', 'MG', 'RS', 'SC', 'BA', 'CE']) { const cand = { grupos: [[u]], escala: 0.5 }, r = saida.estados[u] = {}; let passa = true; console.log(`${u}: ${TODOS.map(a => `${a} ${(valores(a, cand)[u] ?? 0).toFixed(2)}`).join(' · ')}`);
  for (const [q, pre] of [['durante a temporada', false], ['da pré-temporada', true]]) { const c = rodar(cand, pre), b = rodar({}, pre), x = r[q] = regraR1(c, b, age([u])), w = icq(difs(c, b, age([u])), 0.99); r[q].ic99 = [w.lo, w.hi]; passa &&= x.adota && w.hi < 0; console.log(linhaR1(`   ${q}`, x) + ` · IC 99% [${f4(w.lo)}; ${f4(w.hi)}]`); } r.passa = passa; console.log(`   ${passa ? 'PASSA' : 'não passa'}`); }
console.log('\n2. Onde mais o número mexe (durante a temporada, 2022 a 2026)');
for (const u of Object.keys(saida.estados).filter(u => saida.estados[u].passa)) { const c = rodar({ grupos: [[u]], escala: 0.5 }), b = rodar({}), tem = x => [x.jogo.casa, x.jogo.fora].some(t => uf(t, x.jogo.ano) === u), inter = x => uf(x.jogo.casa, x.jogo.ano) !== uf(x.jogo.fora, x.jogo.ano), D = x => x.jogo.comp === 'D', o = saida.onde[u] = {}; let ok = true; console.log(`   ${u}`);
  for (const [n, f] of [['Série D', D], ['Série D entre estados', x => D(x) && inter(x)], [`Série D com clube de ${u}`, x => D(x) && tem(x)], ['Série A', x => x.jogo.comp === 'A'], ['Série B', x => x.jogo.comp === 'B'], ['Série C', x => x.jogo.comp === 'C'], ['Copa do Brasil', x => x.jogo.comp === 'CB'], [`Copa do Brasil com clube de ${u}`, x => x.jogo.comp === 'CB' && tem(x)], ['os outros estaduais', x => DEZ.includes(x.jogo.comp) && x.jogo.comp !== u], ['o próprio estadual, sem o número em jogo', x => x.jogo.comp === u && !age([u])(x)], ['o próprio estadual, tudo', x => x.jogo.comp === u]]) { const i = o[n] = ic(difs(c, b, f, TODOS)), ruim = i.lo > 0 || (i.n >= 300 && i.media > 0.001); ok &&= !ruim; console.log(`      ${n}: ${f4(i.media)} [${f4(i.lo)}; ${f4(i.hi)}] n=${i.n}${ruim ? '  PIORA' : ''}`); } o.ok = ok; console.log(`      ${ok ? 'nada piora' : 'REPROVA'}`); }
console.log('\n3. O teste cego com a metade (estados escolhidos com os anos de treino)'); for (const a of TODOS) console.log(`   ${a}: ${Object.entries(valores(a, { cega: true, escala: 0.5 })).map(([u, x]) => `${u} ${x.toFixed(2)}`).join(' · ') || 'nenhum'}`);
for (const [q, pre] of [['durante a temporada', false], ['da pré-temporada', true]]) { const r = saida.cega[q] = regraR1(rodar({ cega: true, escala: 0.5 }, pre), rodar({}, pre), age(DEZ)); console.log(linhaR1(`   ${q}`, r)); }
fs.writeFileSync(path.join(RAIZ, 'eval', 'out', 'sem_serie_metade.json'), JSON.stringify(saida, null, 1) + '\n');
