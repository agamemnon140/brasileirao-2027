// O G4 DE QUATRO ANOS OU UM BÔNUS PARA QUEM JOGA A LIBERTADORES? (14/12/2026)
//
//   node eval/g4_ou_libertadores.mjs     (cerca de um minuto; grava eval/out/g4_ou_libertadores.txt e .json)
//
// Pedido do dono: "o destaque para os times do G4 do Brasileiro também não está legal. O
// Mirassol e o Corinthians parecem estar supervalorizados para 2027. Uma alternativa seria só
// trazer a memória do ano anterior e dar um bônus para os times classificados para a
// Libertadores."
//
// O motor no ar: campanha do ano anterior (desvio na Série A), promovido e as vezes no G4 da
// Série A de ano−5 a ano−2 (para 2027: 2022 a 2025), cada uma valendo 0,057. Corinthians (G4 de
// 2022) e Mirassol (G4 de 2025) levam +0,057 cada, e nenhum dos dois joga a Libertadores de 2027.
// A memória já é só do ano anterior; a mudança do dono é trocar o G4 pelo bônus da Libertadores.
//
// A CANDIDATA. B1: campanha do ano anterior, promovido e joga a Libertadores no ano (1 ou 0), no
// lugar do G4. É a L1 de eval/libertadores.mjs, que somada ao G4 não acrescentou nada (peso
// 0,02); aqui ela o substitui. Base longa da Série A (eval/longa.mjs), 2007–2025, cada ano
// previsto com os coeficientes ajustados sem ele; 2026 confirma.
//
// RÉGUA, escrita antes de rodar (do Claude; o dono decide). A troca é pedida por fazer mais
// sentido, não por prever melhor; por isso a régua é a de não piorar:
//   (a) o intervalo de 95% da diferença de Brier (B1 menos o G4) em 2007–2025 não fica todo
//       acima de zero;
//   (b) o mesmo em 2019–2025, os anos mais perto do motor de hoje;
//   (c) 2026 não fica todo acima de zero;
//   (d) a calibração não piora mais de 0,5 ponto.
// B1 substitui o G4 se passar nas quatro; o ajuste no motor de 2022–2026 vem depois, com o dono.
// Ao lado: o G4 e B1 contra o motor sem nenhum dos dois (campanha e promovido), e o que muda em
// 2027 clube a clube.
//
// DEPOIS DE VER B1 (acrescentado na mesma manhã, antes de rodar a nova): B1 piora e não acrescenta
// nada à campanha do ano anterior. A queixa do dono é o G4 de uma vez só valer um quarto do G4 de
// quatro vezes. G4q: as vezes no G4 ao quadrado (n²/16), no lugar do G4: quatro vezes valem o
// mesmo, uma vez vale 1/16 em vez de 1/4. Mesma régua de não piorar contra o G4.
import fs from 'node:fs';
import path from 'node:path';
import { RAIZ, carregarBrasil } from './lib/dados.mjs';
import { ANOS, carregar, ajustarDesenho, forcaDe, DESENHOS, VARIAVEIS } from './longa.mjs';
import { brier, ic, media, calibracao } from './lib/metricas.mjs';
import { replay, normalizadores } from '../engine/forca.mjs';

const L = [], p = s => { L.push(s); console.log(s); }, f4 = x => (x >= 0 ? '+' : '−') + Math.abs(x).toFixed(4), saida = { comparacoes: {} };
const T = carregar();

// quem jogou a Libertadores (o mesmo de eval/libertadores.mjs)
const NOME = { 'São Paulo': 'Sao Paulo', 'Grêmio': 'Gremio', 'Paraná': 'Parana', 'Sport Recife': 'Sport', 'Vasco da Gama': 'Vasco', 'Atlético Mineiro': 'Atletico-MG',
  'Atlético Paranaense': 'Athletico-PR', 'Athletico Paranaense': 'Athletico-PR', Botafogo: 'Botafogo-RJ', 'Red Bull Bragantino': 'Bragantino', 'América Mineiro': 'America-MG' };
const NA_BASE = new Set(ANOS.flatMap(a => T[a].clubes)), LIB = {};
for (let ano = 2007; ano <= 2026; ano++) {
  const arq = ano >= 2016 ? `data/conmebol/lib/${ano}.json` : `data/conmebol/equipes/lib_${ano}.json`;
  const eqs = JSON.parse(fs.readFileSync(path.join(RAIZ, arq), 'utf8')).equipes.filter(e => e.pais === 'Brazil');
  LIB[ano] = new Set(eqs.map(e => { const n = NOME[e.clube] || e.clube; if (!NA_BASE.has(n)) throw new Error(`g4_ou_libertadores: ${e.clube} (${ano}) sem nome na base longa`); return n; }));
}
VARIAVEIS.lib1 = (c, T_, ano) => (LIB[ano]?.has(c) ? [1, 1] : null);
VARIAVEIS.elite4q = (c, T_, ano) => { let n = 0; for (let y = ano - 5; y <= ano - 2; y++) if (T_[y]?.camp[c]?.pos <= 4) n++; return n ? [n * n / 16, n * n / 16] : null; };
const G4 = DESENHOS.G4, B1 = ['mem1', 'subiu', 'lib1'], G4Q = ['mem1', 'subiu', 'elite4q'], BASE = DESENHOS.base, ANOS_P = ANOS.filter(a => a <= 2025);

p('O G4 DE QUATRO ANOS OU UM BÔNUS PARA QUEM JOGA A LIBERTADORES?\n');
const jogoAJogo = (ano, vars, coef) => { const forca = forcaDe(T, ano, vars, coef), K = normalizadores(T[ano].clubes, forca), g = { total: T[ano - 1].total, pesoCasa: T[ano - 1].pesoCasa }; return replay(T[ano].jogos, forca, () => ({ ...g, ...K, w: 1 })); };
const prever = vars => Object.fromEntries([...ANOS_P, 2026].map(ano => [ano, jogoAJogo(ano, vars, ajustarDesenho(T, ANOS_P.filter(a => a !== ano), vars))]));
const P = { G4: prever(G4), B1: prever(B1), G4q: prever(G4Q), base: prever(BASE) };
const coef = { G4: ajustarDesenho(T, ANOS_P, G4), B1: ajustarDesenho(T, ANOS_P, B1), G4q: ajustarDesenho(T, ANOS_P, G4Q), base: ajustarDesenho(T, ANOS_P, BASE) };
p('Coeficientes (2007–2025): ' + Object.entries(coef).map(([n, c]) => `${n}: ${Object.entries(c).map(([k, v]) => `${k} ${v.toFixed(3)}`).join(', ')}`).join(' · '));

const comparar = (nome, cand, base) => {
  const dif = ano => cand[ano].map((r, i) => brier(r, r.gc, r.gf) - brier(base[ano][i], r.gc, r.gf));
  const todo = ic(ANOS_P.flatMap(dif)), recente = ic(ANOS_P.filter(a => a >= 2019).flatMap(dif)), conf = ic(dif(2026)), melhoram = ANOS_P.filter(a => media(dif(a)) < 0).length;
  const eceB = calibracao([...ANOS_P, 2026].flatMap(a => base[a])).ece, eceC = calibracao([...ANOS_P, 2026].flatMap(a => cand[a])).ece;
  const r = { todo, recente, confirma: conf, melhoram, de: ANOS_P.length, eceBase: eceB, eceCand: eceC, a: !(todo.lo > 0), b: !(recente.lo > 0), c: !(conf.lo > 0), d: eceC - eceB <= 0.005 };
  r.naoPiora = r.a && r.b && r.c && r.d; saida.comparacoes[nome] = r;
  p(`  ${nome.padEnd(22)} 2007–25 ${f4(todo.media)} [${f4(todo.lo)}; ${f4(todo.hi)}] · melhora em ${melhoram} de ${ANOS_P.length} · 2019–25 ${f4(recente.media)} [${f4(recente.lo)}; ${f4(recente.hi)}] · 2026 ${f4(conf.media)} [${f4(conf.lo)}; ${f4(conf.hi)}] · calibração ${(100 * eceB).toFixed(2)} → ${(100 * eceC).toFixed(2)} pp`);
  return r;
};
p('\nBrier, jogo a jogo (negativo = a primeira prevê melhor):');
const r = comparar('B1 × G4 (a régua)', P.B1, P.G4);
comparar('G4 × base', P.G4, P.base); comparar('B1 × base', P.B1, P.base);
const rq = comparar('G4q × G4 (depois de ver)', P.G4q, P.G4); comparar('G4q × base', P.G4q, P.base);
saida.passa = r.naoPiora; saida.passaG4q = rq.naoPiora;
p(`\nRégua (B1 no lugar do G4, não piorar): (a) ${r.a ? 'sim' : 'NÃO'} (b) ${r.b ? 'sim' : 'NÃO'} (c) ${r.c ? 'sim' : 'NÃO'} (d) ${r.d ? 'sim' : 'NÃO'} → ${saida.passa ? 'B1 PODE SUBSTITUIR O G4 (decisão do dono)' : 'o G4 fica'}`);
p(`Depois de ver, G4q no lugar do G4, mesma régua: (a) ${rq.a ? 'sim' : 'NÃO'} (b) ${rq.b ? 'sim' : 'NÃO'} (c) ${rq.c ? 'sim' : 'NÃO'} (d) ${rq.d ? 'sim' : 'NÃO'} → ${rq.naoPiora ? 'G4q PODE SUBSTITUIR O G4 (decisão do dono)' : 'o G4 fica'}`);

// ---------------------------------------------------------------- 2027, clube a clube (coeficientes da base longa)
// clubes.json não guarda mais o G4 (saiu do motor em 14/12, 11h53): as vezes vêm da base brasileira
const BR = carregarBrasil(), E = JSON.parse(fs.readFileSync(path.join(RAIZ, 'data/2027/clubes.json'), 'utf8')), CL = Object.fromEntries(Object.entries(E.clubes || E).map(([t, c]) => [t, { ...c, g4: c.cbf ? BR.g4.antes(c.cbf, 2027) : 0 }])), comps = JSON.parse(fs.readFileSync(path.join(RAIZ, 'data/2027/competicoes.json'), 'utf8'));
const lib27 = new Set((Array.isArray(comps.competicoes || comps) ? (comps.competicoes || comps) : Object.values(comps.competicoes || comps)).find(c => c.id === 'LIB').times.filter(t => !CL[t]?.pais || CL[t].pais === 'BRA'));
const PAR = JSON.parse(fs.readFileSync(path.join(RAIZ, 'data/2027/parametros.json'), 'utf8')), por = PAR.serieA.g4 / 4;
saida.clubes2027 = {};
const serieA27 = Object.entries(CL).filter(([, c]) => c.serie === 'A' || c.div === 'A').map(([t]) => t);
const lista = (serieA27.length ? serieA27 : Object.keys(CL)).filter(t => (CL[t].g4 || 0) > 0 || lib27.has(t));
p(`\n2027, o que sai e o que entra (G4 a ${por.toFixed(3)} por vez, no motor; bônus da Libertadores a ${coef.B1.lib1.toFixed(3)}, da base longa):`);
for (const t of lista.sort((a, b) => ((CL[b].g4 || 0) * por - (lib27.has(b) ? coef.B1.lib1 : 0)) - ((CL[a].g4 || 0) * por - (lib27.has(a) ? coef.B1.lib1 : 0)))) {
  const sai = (CL[t].g4 || 0) * por, entra = lib27.has(t) ? coef.B1.lib1 : 0; saida.clubes2027[t] = { g4: CL[t].g4 || 0, libertadores2027: lib27.has(t), sai: +sai.toFixed(3), entra: +entra.toFixed(3) };
  const q = coef.G4q.elite4q * (CL[t].g4 || 0) ** 2 / 16, mq = (coef.G4q.mem1 - coef.G4.mem1) * (CL[t].dev || 0); saida.clubes2027[t].g4q = +q.toFixed(3);
  p(`  ${t.padEnd(20)} G4 ${CL[t].g4 || 0} de 4 (−${sai.toFixed(3)}) · Libertadores de 2027 ${lib27.has(t) ? 'sim' : 'não'} (+${entra.toFixed(3)}) · saldo ${(entra - sai >= 0 ? '+' : '−') + Math.abs(entra - sai).toFixed(3)} · com G4q: +${q.toFixed(3)} (saldo ${(q - sai >= 0 ? '+' : '−') + Math.abs(q - sai).toFixed(3)})`);
}
fs.writeFileSync(path.join(RAIZ, 'eval/out/g4_ou_libertadores.txt'), L.join('\n') + '\n');
fs.writeFileSync(path.join(RAIZ, 'eval/out/g4_ou_libertadores.json'), JSON.stringify(saida, null, 1) + '\n');
