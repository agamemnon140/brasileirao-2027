// Monta eval/dados/serie_a_longa.json: todos os jogos da Série A de 2003 a 2026, com um nome
// só por clube, para os estudos que precisam de mais temporadas do que a API da CBF dá.
//
//   node eval/dados/montar_serie_a_longa.mjs /caminho/campeonatobrasileirofull.csv
//
// 2003 a 2024 vêm da base pública "Campeonato Brasileiro de futebol" (adaoduque,
// github.com/adaoduque/Brasileirao_Dataset), a mesma do arquivo campeonatobrasileirofull.csv
// do Projeto; 2025 e 2026 vêm de data/cbf/A. Conferência antes de gravar: em 2021 a 2024, que
// existem nas duas fontes, os vinte clubes de cada ano têm os mesmos pontos, gols pró e gols
// contra. É dessa conferência que sai a tradução dos nomes da CBF para os da base.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const csv = process.argv[2];
if (!csv) { console.error('uso: node eval/dados/montar_serie_a_longa.mjs /caminho/campeonatobrasileirofull.csv'); process.exit(1); }

function lerCsv(texto) {
  const linhas = []; let campo = '', linha = [], aspas = false;
  for (let i = 0; i < texto.length; i++) {
    const ch = texto[i];
    if (aspas) { if (ch === '"') { if (texto[i + 1] === '"') { campo += '"'; i++; } else aspas = false; } else campo += ch; }
    else if (ch === '"') aspas = true;
    else if (ch === ',') { linha.push(campo); campo = ''; }
    else if (ch === '\n') { linha.push(campo); linhas.push(linha); linha = []; campo = ''; }
    else if (ch !== '\r') campo += ch;
  }
  if (campo || linha.length) { linha.push(campo); linhas.push(linha); }
  const [cab, ...resto] = linhas;
  return resto.filter(l => l.length === cab.length).map(l => Object.fromEntries(cab.map((c, i) => [c, l[i]])));
}

// A base não traz o ano da temporada (a de 2020 acabou em 2021): as temporadas saem da ordem
// dos ids e do número de jogos de cada uma.
const TAMANHO = { 2003: 552, 2004: 552, 2005: 462, 2016: 379 }; // 2016: Chapecoense × Atlético-MG não foi disputado
const linhas = lerCsv(fs.readFileSync(csv, 'utf8')).sort((a, b) => +a.ID - +b.ID);
const jogos = []; let k = 0;
for (let ano = 2003; ano <= 2024; ano++) {
  const n = TAMANHO[ano] || 380;
  for (const r of linhas.slice(k, k + n)) { const [d, m, a] = r.data.split('/'); jogos.push({ ano, rodada: +r.rodata, data: `${a}-${m}-${d}`, casa: r.mandante.trim(), fora: r.visitante.trim(), gc: +r.mandante_Placar, gf: +r.visitante_Placar }); }
  k += n;
}
if (k !== linhas.length) throw new Error(`a base tem ${linhas.length} jogos; as temporadas somam ${k}`);

const daCbf = ano => JSON.parse(fs.readFileSync(path.join(RAIZ, 'data/cbf/A', `${ano}.json`), 'utf8')).jogos.map(j => { const [, d, m, a] = /(\d\d)\/(\d\d)\/(\d{4})/.exec(j.data); return { ano, rodada: +j.rodada, data: `${a}-${m}-${d}`, casa: j.mandante.nome, fora: j.visitante.nome, gc: +j.mandante.gols, gf: +j.visitante.gols }; });
const assinatura = js => { const T = {}; const t = c => (T[c] ||= [0, 0, 0]);
  for (const j of js) { const a = t(j.casa), b = t(j.fora); a[1] += j.gc; a[2] += j.gf; b[1] += j.gf; b[2] += j.gc; if (j.gc > j.gf) a[0] += 3; else if (j.gc < j.gf) b[0] += 3; else { a[0]++; b[0]++; } }
  return Object.fromEntries(Object.entries(T).map(([c, v]) => [v.join('|'), c])); };
const nomeDaBase = { 'Fortaleza SAF': 'Fortaleza', Mirassol: 'Mirassol', Remo: 'Remo' }; // sem ano em comum com a base
for (let ano = 2021; ano <= 2024; ano++) {
  const a = assinatura(jogos.filter(j => j.ano === ano)), b = assinatura(daCbf(ano));
  const iguais = Object.keys(a).filter(s => b[s]);
  if (iguais.length !== 20) throw new Error(`${ano}: só ${iguais.length} de 20 clubes com a mesma campanha nas duas fontes`);
  for (const s of iguais) { if (nomeDaBase[b[s]] && nomeDaBase[b[s]] !== a[s]) throw new Error(`nome da CBF com duas traduções: ${b[s]}`); nomeDaBase[b[s]] = a[s]; }
}
for (const ano of [2025, 2026]) for (const j of daCbf(ano)) {
  if (!nomeDaBase[j.casa] || !nomeDaBase[j.fora]) throw new Error(`${ano}: clube sem tradução (${j.casa} ou ${j.fora})`);
  jogos.push({ ...j, casa: nomeDaBase[j.casa], fora: nomeDaBase[j.fora] });
}
const temporadas = [];
for (let ano = 2003; ano <= 2026; ano++) {
  const js = jogos.filter(j => j.ano === ano), clubes = [...new Set(js.flatMap(j => [j.casa, j.fora]))].sort(), i = Object.fromEntries(clubes.map((c, x) => [c, x]));
  temporadas.push({ ano, clubes, jogos: js.map(j => [j.rodada, j.data, i[j.casa], i[j.fora], j.gc, j.gf]) });
}
const saida = { _obs: 'Gerado por eval/dados/montar_serie_a_longa.mjs; não editar. Série A de 2003 a 2026, um nome por clube. 2003–2024: base pública de adaoduque (github.com/adaoduque/Brasileirao_Dataset); 2025–2026: API da CBF (data/cbf/A). Cada jogo: [rodada, data, índice do mandante, índice do visitante, gols do mandante, gols do visitante]. Placares de campo: a perda de pontos da Portuguesa em 2013 não está aqui.', conferencia: 'Em 2021, 2022, 2023 e 2024 os vinte clubes têm os mesmos pontos, gols pró e gols contra na base e na API da CBF.', temporadas };
fs.writeFileSync(path.join(RAIZ, 'eval/dados/serie_a_longa.json'), JSON.stringify(saida) + '\n');
console.log(`Gravado eval/dados/serie_a_longa.json: ${temporadas.length} temporadas, ${jogos.length} jogos.`);
