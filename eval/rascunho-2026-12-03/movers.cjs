// Rascunho: o que o ano anterior diz sobre o clube no ano seguinte, por serie, 2022-2025.
// (1) quem veio de cima, quem ficou, quem veio de baixo, quem nao tinha serie nacional;
// (2) quanto do desempenho de um ano se repete no seguinte (pontos, ataque e defesa).
// Nada e gravado no repo.
const path = require('path');
const RAIZ = process.argv[2];
const { lerCsv } = require(path.join(RAIZ, 'eval', 'hist', 'ingerir.cjs'));
const { ligas, aliases } = require(path.join(RAIZ, 'eval', 'hist', 'sementes.cjs'));
const jogos = lerCsv(), LG = ligas(jogos), al = aliases(jogos).mapa;
const SER = ['A', 'B', 'C', 'D'], NIVEL = { A: 0, B: 1, C: 2, D: 3 };
const raiz = id => { let x = id, n = 0; while (al[x] && n++ < 5) x = al[x]; return x; };

// campanha de cada clube na fase de liga: pontos, gols pro e contra por jogo, relativos a media da propria liga/grupo
function campanhas(ano, serie) {
  const out = {};
  for (const l of LG[`${ano}|${serie}`] || []) {
    const t = {};
    for (const g of l.jogos) { if (g.gm == null) continue; for (const [id, gp, gc] of [[g.id_m, g.gm, g.gv], [g.id_v, g.gv, g.gm]]) { const x = t[id] = t[id] || { j: 0, p: 0, gp: 0, gc: 0 }; x.j++; x.gp += gp; x.gc += gc; x.p += gp > gc ? 3 : gp === gc ? 1 : 0; } }
    const ids = Object.keys(t), mP = ids.reduce((a, i) => a + t[i].p / t[i].j, 0) / ids.length, mG = ids.reduce((a, i) => a + t[i].gp / t[i].j, 0) / ids.length;
    const ord = [...ids].sort((a, b) => t[b].p / t[b].j - t[a].p / t[a].j || (t[b].gp - t[b].gc) - (t[a].gp - t[a].gc));
    ids.forEach(i => out[raiz(i)] = { ppj: t[i].p / t[i].j, exP: t[i].p / t[i].j - mP, atk: (t[i].gp / t[i].j) / mG, def: (t[i].gc / t[i].j) / mG, pct: ord.indexOf(i) / (ids.length - 1), n: ids.length });
  }
  return out;
}
const C = {}; for (const ano of [2021, 2022, 2023, 2024, 2025]) for (const s of SER) C[`${ano}|${s}`] = campanhas(ano, s);
const ondeEstava = (id, ano) => SER.find(s => C[`${ano}|${s}`][id]) || null;
const media = xs => xs.reduce((a, b) => a + b, 0) / xs.length;
const ep = xs => { const m = media(xs); return Math.sqrt(xs.reduce((a, x) => a + (x - m) ** 2, 0) / (xs.length - 1) / xs.length); };
const f2 = x => (x >= 0 ? '+' : '') + x.toFixed(2);

console.log('== (1) Pontos por jogo acima ou abaixo da media da propria liga, pela origem do clube (2022-2025)');
for (const s of SER) {
  const g = { 'veio de cima (rebaixado)': [], 'ficou na serie': [], 'veio de baixo (promovido)': [], 'sem serie nacional no ano anterior': [] }, pos = {};
  for (const ano of [2022, 2023, 2024, 2025]) for (const [id, c] of Object.entries(C[`${ano}|${s}`])) {
    const antes = ondeEstava(id, ano - 1);
    const k = !antes ? 'sem serie nacional no ano anterior' : NIVEL[antes] < NIVEL[s] ? 'veio de cima (rebaixado)' : NIVEL[antes] > NIVEL[s] ? 'veio de baixo (promovido)' : 'ficou na serie';
    g[k].push(c.exP); (pos[k] = pos[k] || []).push(c.pct);
  }
  console.log(`  Serie ${s}`);
  for (const [k, xs] of Object.entries(g)) if (xs.length >= 3) console.log(`    ${k.padEnd(36)} n ${String(xs.length).padStart(3)} | ${f2(media(xs))} ponto por jogo (erro-padrao ${ep(xs).toFixed(2)}) | posicao media no percentil ${(100 * media(pos[k])).toFixed(0)} (0 = lider)`);
}

// regressao simples y = a + b x
function reg(xs, ys) { const mx = media(xs), my = media(ys); let sxy = 0, sxx = 0, syy = 0; for (let i = 0; i < xs.length; i++) { sxy += (xs[i] - mx) * (ys[i] - my); sxx += (xs[i] - mx) ** 2; syy += (ys[i] - my) ** 2; } const b = sxy / sxx, r = sxy / Math.sqrt(sxx * syy); const res = ys.map((y, i) => y - my - b * (xs[i] - mx)); const se = Math.sqrt(res.reduce((a, e) => a + e * e, 0) / (xs.length - 2) / sxx); return { b, r, se, n: xs.length }; }
console.log('\n== (2) Quanto do ano anterior se repete, para quem FICOU na mesma serie (inclinacao da regressao; 1 = repete tudo, 0 = nada)');
for (const s of SER) {
  const X = { p: [], a: [], d: [] }, Y = { p: [], a: [], d: [] };
  for (const ano of [2022, 2023, 2024, 2025]) for (const [id, c] of Object.entries(C[`${ano}|${s}`])) { const a = C[`${ano - 1}|${s}`][id]; if (!a) continue; X.p.push(a.exP); Y.p.push(c.exP); X.a.push(Math.log(a.atk)); Y.a.push(Math.log(c.atk)); X.d.push(Math.log(a.def)); Y.d.push(Math.log(c.def)); }
  if (X.p.length < 8) { console.log(`  Serie ${s}: poucos casos (${X.p.length})`); continue; }
  const rp = reg(X.p, Y.p), ra = reg(X.a, Y.a), rd = reg(X.d, Y.d);
  console.log(`  Serie ${s}: n ${rp.n} | pontos por jogo ${rp.b.toFixed(2)} ± ${rp.se.toFixed(2)} (r ${rp.r.toFixed(2)}) | ataque ${ra.b.toFixed(2)} ± ${ra.se.toFixed(2)} (r ${ra.r.toFixed(2)}) | defesa ${rd.b.toFixed(2)} ± ${rd.se.toFixed(2)} (r ${rd.r.toFixed(2)})`);
}
console.log('\n== (3) Dispersao dentro da serie: desvio-padrao dos pontos por jogo entre clubes, e o que seria so sorte');
for (const s of SER) {
  const dp = [], sorte = [];
  for (const ano of [2022, 2023, 2024, 2025]) for (const l of LG[`${ano}|${s}`] || []) {
    const cs = l.times.map(i => C[`${ano}|${s}`][raiz(i)]).filter(Boolean); if (cs.length < 4) continue;
    const m = media(cs.map(c => c.ppj)); dp.push(Math.sqrt(media(cs.map(c => (c.ppj - m) ** 2))));
    const J = l.jogos.length * 2 / l.times.length; sorte.push(Math.sqrt((0.47 * 9 + 0.28 * 1 - (0.47 * 3 + 0.28) ** 2 + 0.25 * 0 + 0) / J));
  }
  console.log(`  Serie ${s}: desvio observado ${media(dp).toFixed(2)} ponto por jogo | so sorte daria cerca de ${media(sorte).toFixed(2)}`);
}
