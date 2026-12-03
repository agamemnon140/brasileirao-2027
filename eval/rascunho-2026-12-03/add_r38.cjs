// Sobreposicao LOCAL (copia de rascunho, nada vai para o repo): rodada 38 da Serie A 2026, placares da imprensa.
const fs = require('fs');
const p = process.argv[2];
const rj = JSON.parse(fs.readFileSync(p, 'utf8'));
const src = 'https://hojecidades.com.br/brasileirao-2026-classificacao-final-resultados-rebaixados/';
const jogos = [
  ['Flamengo', 0, 0, 'Chapecoense'], ['Vasco', 3, 0, 'Vitória'], ['Santos', 4, 0, 'Botafogo'],
  ['Palmeiras', 1, 1, 'Coritiba'], ['Red Bull Bragantino', 2, 1, 'Fluminense'], ['Cruzeiro', 3, 2, 'Internacional'],
  ['Grêmio', 1, 0, 'Mirassol'], ['Athletico-PR', 1, 1, 'São Paulo'], ['Bahia', 2, 1, 'Atlético-MG'], ['Remo', 0, 3, 'Corinthians'],
];
const ja = new Set(rj.results.filter(r => r.serie === 'A' && r.rodada === 38).map(r => r.casa + '|' + r.fora));
let n = 0;
for (const [casa, gc, gf, fora] of jogos) { if (ja.has(casa + '|' + fora)) continue; rj.results.push({ serie: 'A', rodada: 38, casa, gc, gf, fora, source: src, confirmed_at: 'imprensa' }); n++; }
fs.writeFileSync(p, JSON.stringify(rj));
console.log('adicionados', n);
