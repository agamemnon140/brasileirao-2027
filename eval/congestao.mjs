// ESTUDO: uma copa mexe com o campeonato? (pergunta do dono, 05/12/2026)
//
//   node eval/congestao.mjs
//
// O motor trata cada jogo pela força do clube e nada mais: não sabe se o clube jogou uma copa
// três dias antes ou se tem um mata-mata três dias depois. Se o calendário pesa (cansaço,
// viagem, time misto antes da decisão), o clube rende abaixo do que o motor espera nesses
// jogos do Brasileiro.
//
// Medida: jogos da Série A de 2022 a 2026, fase de liga. Para cada clube em cada jogo, o
// resíduo = pontos feitos − pontos esperados pelo replay (força de partida pela regra
// publicada, data/2027/parametros.json, e todo jogo nacional atualizando a força em ordem de
// data). Marcas:
//   antes   o clube jogou Copa do Brasil, Libertadores ou Sul-Americana 1 a 4 dias ANTES
//   depois  o clube joga uma delas 1 a 4 dias DEPOIS
//   (e as duas só com Libertadores e Sul-Americana, que têm viagem)
// Para não confundir calendário com tamanho do clube (quem joga copa é quem é forte), a
// comparação é DENTRO do mesmo clube no mesmo ano: resíduo médio dos jogos marcados menos o
// dos não marcados, só nos clubes-ano que têm os dois tipos de jogo; média ponderada pelos
// jogos marcados; intervalo por bootstrap de clubes-ano.
//
// RÉGUA, escrita antes de medir:
//   existe     o intervalo de 95% exclui zero e o sinal se repete em pelo menos 4 dos 5 anos
//   relevante  |efeito| ≥ 0,10 ponto por jogo marcado (com 10 a 20 jogos marcados por ano,
//              1 a 2 pontos na temporada de um clube de copa)
//   Só "existe" e "relevante" juntos justificam pôr o calendário no motor.
import fs from 'node:fs';
import path from 'node:path';
import { carregarBrasil, SERIES, RAIZ } from './lib/dados.mjs';
import { carregarContinentais } from './lib/continentais.mjs';
import { replay, forcaSimetrica, normalizadores } from './lib/replay.mjs';
import { rhoDePartida } from '../engine/forca.mjs';
import { LIGA } from './copa_do_brasil.mjs';
import { mapaBR } from './integrado.mjs';
import { mulberry32 } from '../engine/rng.mjs';

const B = carregarBrasil(), C = carregarContinentais();
const P = JSON.parse(fs.readFileSync(path.join(RAIZ, 'data', '2027', 'parametros.json'), 'utf8'));
const ANOS = [2022, 2023, 2024, 2025, 2026], JANELA = Number(process.argv[2] || 4); // 4 é a medida; 3 e 5 só conferem a sensibilidade
const dia = s => Date.parse(s + 'T12:00:00Z') / 864e5;

// pontos esperados de cada lado em cada jogo da Série A, pelo replay nacional do ano
function residuos(ano) {
  const jogos = B.jogos.filter(g => g.ano === ano && (g.comp === 'CB' || g.liga));
  const clubes = [...new Set(jogos.flatMap(g => [g.casa, g.fora]))];
  const sit = c => { const s = B.situacao(c, ano); return { serie: s.div === 'N' ? null : s.div, tipo: s.tipo, dev: s.dev, uf: s.uf, g12: s.g12 }; };
  const forca = forcaSimetrica(Object.fromEntries(clubes.map(c => [c, rhoDePartida(sit(c), P).rho])));
  const K = Object.fromEntries(SERIES.map(s => [s, normalizadores(clubes.filter(c => B.divisao(c, ano) === s), forca)]));
  const cb = { total: P.copaDoBrasil.total, pesoCasa: P.copaDoBrasil.pesoCasaAdotado, w: 1 };
  const out = replay(jogos, forca, g => (g.comp === 'CB' ? cb : { ...LIGA[g.comp], ...K[g.comp], w: 1 }));
  return out.filter(r => r.jogo.comp === 'A').flatMap(r => {
    const g = r.jogo, pc = g.gc > g.gf ? 3 : g.gc === g.gf ? 1 : 0, pf = g.gf > g.gc ? 3 : g.gc === g.gf ? 1 : 0;
    return [{ ano, clube: g.casa, data: g.data, res: pc - (3 * r.pH + r.pD) }, { ano, clube: g.fora, data: g.data, res: pf - (3 * r.pA + r.pD) }];
  });
}

// datas de copa de cada clube da CBF no ano: todas e só as continentais
function datasDeCopa(ano) {
  const todas = {}, cont = {}, pus = (m, c, d) => (m[c] ||= []).push(dia(d));
  for (const g of B.jogos) if (g.ano === ano && g.comp === 'CB') { pus(todas, g.casa, g.data); pus(todas, g.fora, g.data); }
  const mp = mapaBR(ano);
  for (const g of C.jogos) if (g.ano === ano) for (const k of [g.casa, g.fora]) if (mp[k]) { pus(todas, mp[k], g.data); pus(cont, mp[k], g.data); }
  return { todas, cont };
}

const marca = (datas, d, lado) => (datas || []).some(x => (lado === 'antes' ? d - x : x - d) >= 1 && (lado === 'antes' ? d - x : x - d) <= JANELA);

// efeito dentro do clube-ano, ponderado pelos jogos marcados; bootstrap de clubes-ano
function efeito(linhas, chave) {
  const por = {};
  for (const l of linhas) { const k = `${l.ano}|${l.clube}`; const x = (por[k] ||= { ano: l.ano, m: [], n: [] }); (l[chave] ? x.m : x.n).push(l.res); }
  const cs = Object.values(por).filter(x => x.m.length && x.n.length).map(x => ({ ano: x.ano, w: x.m.length, d: x.m.reduce((a, b) => a + b, 0) / x.m.length - x.n.reduce((a, b) => a + b, 0) / x.n.length }));
  const est = v => v.reduce((s, x) => s + x.w * x.d, 0) / v.reduce((s, x) => s + x.w, 0);
  const rnd = mulberry32(20261205), bs = [];
  for (let b = 0; b < 4000; b++) { const v = []; for (let i = 0; i < cs.length; i++) v.push(cs[(rnd() * cs.length) | 0]); bs.push(est(v)); }
  bs.sort((a, b) => a - b);
  const anos = Object.fromEntries(ANOS.map(a => [a, est(cs.filter(x => x.ano === a))]));
  const media = est(cs), lo = bs[100], hi = bs[3899], mesmo = ANOS.filter(a => Math.sign(anos[a]) === Math.sign(media)).length;
  const existe = (lo > 0 || hi < 0) && mesmo >= 4, relevante = Math.abs(media) >= 0.10;
  return { clubesAno: cs.length, jogosMarcados: cs.reduce((s, x) => s + x.w, 0), media, lo, hi, anos, mesmo, existe, relevante };
}

const linhas = [];
for (const ano of ANOS) {
  const { todas, cont } = datasDeCopa(ano);
  for (const l of residuos(ano)) {
    const d = dia(l.data);
    linhas.push({ ...l, antes: marca(todas[l.clube], d, 'antes'), depois: marca(todas[l.clube], d, 'depois'), antesCont: marca(cont[l.clube], d, 'antes'), depoisCont: marca(cont[l.clube], d, 'depois') });
  }
}
const f3 = v => (v >= 0 ? '+' : '') + v.toFixed(3);
const txt = [`Uma copa mexe com o campeonato? Série A ${ANOS[0]}–${ANOS.at(-1)}, ${linhas.length} jogos-clube; janela de ${JANELA} dias`,
  `Resíduo médio geral (pontos feitos − esperados): ${f3(linhas.reduce((s, l) => s + l.res, 0) / linhas.length)}`, ''];
const json = { janela: JANELA, jogosClube: linhas.length, efeitos: {} };
for (const [chave, rotulo] of [['antes', `copa (qualquer) 1–${JANELA} dias antes`], ['depois', `copa (qualquer) 1–${JANELA} dias depois`], ['antesCont', `Libertadores/Sul-Americana 1–${JANELA} dias antes`], ['depoisCont', `Libertadores/Sul-Americana 1–${JANELA} dias depois`]]) {
  const e = (json.efeitos[chave] = efeito(linhas, chave));
  txt.push(`${rotulo}: ${f3(e.media)} pts/jogo [${f3(e.lo)}; ${f3(e.hi)}] · ${e.jogosMarcados} jogos marcados em ${e.clubesAno} clubes-ano · por ano ${ANOS.map(a => f3(e.anos[a])).join(' ')} · mesmo sinal ${e.mesmo}/5 · ${e.existe ? 'EXISTE' : 'não existe pela régua'}${e.existe ? (e.relevante ? ', RELEVANTE' : ', pequeno demais para o motor') : ''}`);
}
console.log(txt.join('\n'));
const OUT = path.join(RAIZ, 'eval', 'out');
fs.writeFileSync(path.join(OUT, 'congestao.txt'), txt.join('\n') + '\n');
fs.writeFileSync(path.join(OUT, 'congestao.json'), JSON.stringify(json, null, 1) + '\n');
