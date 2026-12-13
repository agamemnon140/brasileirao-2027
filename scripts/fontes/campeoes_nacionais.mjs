// Quem ganha o campeonato nacional de cada um dos outros nove países em 2027: uma estimativa.
//
//   node scripts/fontes/campeoes_nacionais.mjs             ajusta, avalia e grava data/2027/fontes/campeoes_nacionais.json
//   node scripts/fontes/campeoes_nacionais.mjs --avaliar   só a comparação entre os modelos
//
// Para que serve: o Ranking de Clubes da Conmebol dá 50 pontos por ano ao campeão nacional de
// cada país. O do Brasil sai da Série A sorteada; os dos outros nove não são simulados, e a
// visão de 2028 precisa de uma chance para cada clube.
//
// O que entra, tudo conhecido antes de o ano começar:
//   títulos   os títulos nacionais do clube nos anos anteriores, cada ano valendo `decaimento`
//             vezes o seguinte (o do ano passado vale 1)
//   nível     como o clube entra nas copas do ano: grupos da Libertadores, fase preliminar da
//             Libertadores, Sul-Americana ou fora das duas. É o retrato do campeonato anterior:
//             as vagas são dadas pela colocação
//   pontos    o que o clube somou no ranking da Conmebol nos três anos anteriores, em milhares:
//             mede a força recente
//   histórico o coeficiente histórico do clube no ranking da Conmebol de 2026 (tudo até 2015),
//             em milhares: mede o tamanho do clube, e é anterior a todos os anos medidos
// A chance é proporcional a exp(a·títulos + c·√pontos + h·√histórico + b[nível]); "outro" é o campeão que não
// tem título nem ponto na janela e não joga as copas do ano (um clube sem nome nos dados).
//
// Onde é medido: os campeões de 2018 a 2026 dos nove países, cada ano previsto com os
// coeficientes ajustados nos outros anos. Comparado com dar a mesma chance a todo candidato.
// Dados: os títulos e os participantes vêm das tabelas da Libertadores e da Sul-Americana
// (data/conmebol) e da lista a mão de scripts/fontes/ranking_conmebol.mjs.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { campanhas, campeoesLocais, anoAAno, ligarOficial, chave, pais as paisDe, ANOS } from './ranking_conmebol.mjs';

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
export const PAISES = ['ARG', 'BOL', 'CHI', 'COL', 'ECU', 'PAR', 'PER', 'URU', 'VEN'];
// Campeonatos por ano em cada país, como em 2025 e 2026: Apertura e Clausura valem um título cada
// na Argentina, na Colômbia e no Paraguai; nos outros o ano tem um campeão só.
export const TITULOS_POR_ANO = { ARG: 2, BOL: 1, CHI: 1, COL: 2, ECU: 1, PAR: 2, PER: 1, URU: 1, VEN: 1 };
export const NIVEIS = ['grupos da Libertadores', 'prévia da Libertadores', 'Sul-Americana', 'fora das copas'];
const PRIMEIRO = 2018, ULTIMO = 2026, JANELA_PONTOS = 3;

// ------------------------------------------------------------------ os dados

export function montar(decaimento) {
  const { lido } = campanhas(), { L } = campeoesLocais(lido), { clubes } = anoAAno();
  const H = Object.fromEntries(ligarOficial(JSON.parse(fs.readFileSync(path.join(RAIZ, 'data/2027/fontes/ranking_conmebol_2026_oficial.json'), 'utf8')), clubes).filter(l => l.chave).map(l => [l.chave, l.historico / 1000]));
  const nivelEm = ano => { // chave → nível nas copas do ano
    const n = {};
    for (const e of lido[ano].sula.equipes) n[chave(e.clube, paisDe(e.pais || e.associacao))] = 2;
    for (const e of lido[ano].lib.equipes) n[chave(e.clube, paisDe(e.pais || e.associacao))] = /group/i.test(e.entrada || '') || (ano <= 2016 && /second/i.test(e.entrada || '')) ? 0 : 1;
    return n;
  };
  // o que se sabe de cada clube antes do ano `ano`
  const antesDe = (k, ano) => {
    let t = 0, r = 0; const [, p] = k.split('|');
    for (const y of ANOS) if (y < ano && L[y][p]?.has(k)) t += decaimento ** (ano - 1 - y);
    for (let y = ano - JANELA_PONTOS; y < ano; y++) { const a = clubes[k]?.anos[y]; if (a) r += (a.lib + a.sula) / 1000; }
    return { t, r, h: H[k] || 0 };
  };
  const casos = [];
  for (let ano = PRIMEIRO; ano <= ULTIMO; ano++) {
    const nivel = nivelEm(ano);
    for (const p of PAISES) {
      const campeoes = [...(L[ano][p] || [])].filter(k => !k.startsWith('?'));
      if (!campeoes.length) continue; // sem campeão conhecido (Peru e Bolívia de 2026)
      const cand = [];
      for (const k of new Set([...Object.keys(nivel), ...Object.keys(clubes)])) {
        if (!k.endsWith(`|${p}`)) continue;
        const f = antesDe(k, ano), nv = nivel[k] ?? 3;
        if (nv === 3 && !f.t && !f.r) continue; // sem título, sem ponto recente e fora das copas: é o "outro"
        cand.push({ k, nv, ...f });
      }
      casos.push({ ano, pais: p, cand, campeoes: campeoes.map(k => cand.findIndex(c => c.k === k)) }); // -1 = outro
    }
  }
  return { casos, L, clubes, nivelEm, antesDe };
}

// ------------------------------------------------------------------ o modelo

// Cada modelo é a lista do que entra na conta de um candidato. O último parâmetro é o "outro".
const nivel = c => [c.nv === 1 ? 1 : 0, c.nv === 2 ? 1 : 0, c.nv === 3 ? 1 : 0];
export const MODELOS = {
  'todos iguais': () => [],
  'nível': c => nivel(c),
  'títulos': c => [c.t],
  'títulos e nível': c => [c.t, ...nivel(c)],
  'títulos, nível e pontos': c => [c.t, c.r, ...nivel(c)],
  'títulos, nível, pontos e histórico': c => [c.t, c.r, c.h, ...nivel(c)],
  // pontos e histórico pela raiz: o dobro de pontos não é o dobro de vantagem
  'títulos, nível, √pontos e √histórico': c => [c.t, Math.sqrt(c.r), Math.sqrt(c.h), ...nivel(c)],
  'nível, √pontos e √histórico': c => [Math.sqrt(c.r), Math.sqrt(c.h), ...nivel(c)],
};
export function chances(cand, X, w) {
  const nf = w.length - 1, u = cand.map(c => { const x = X(c); let s = 0; for (let j = 0; j < nf; j++) s += w[j] * x[j]; return s; });
  const m = Math.max(w[nf], ...u), e = u.map(v => Math.exp(v - m)), eo = Math.exp(w[nf] - m), z = eo + e.reduce((a, v) => a + v, 0);
  return { p: e.map(v => v / z), outro: eo / z };
}
// máxima verossimilhança com um freio leve (ridge), por subida de gradiente
export function ajustar(casos, X, { passos = 3000, taxa = 0.05, freio = 0.02 } = {}) {
  const nf = X(casos[0].cand[0]).length, w = new Array(nf + 1).fill(0); w[nf] = -1;
  for (let it = 0; it < passos; it++) {
    const g = new Array(nf + 1).fill(0); let n = 0;
    for (const caso of casos) {
      const { p, outro } = chances(caso.cand, X, w);
      for (const i of caso.campeoes) {
        n++;
        if (i >= 0) { const x = X(caso.cand[i]); for (let j = 0; j < nf; j++) g[j] += x[j]; } else g[nf] += 1;
        caso.cand.forEach((c, k) => { const x = X(c); for (let j = 0; j < nf; j++) g[j] -= p[k] * x[j]; });
        g[nf] -= outro;
      }
    }
    for (let j = 0; j <= nf; j++) w[j] += taxa * (g[j] / n - freio * (j < nf ? w[j] : 0));
  }
  return w;
}
const medir = (casos, X, w) => {
  let ll = 0, n = 0, acerto = 0, nCasos = 0;
  for (const caso of casos) {
    const { p, outro } = chances(caso.cand, X, w), favorito = p.indexOf(Math.max(...p));
    for (const i of caso.campeoes) { ll -= Math.log(i >= 0 ? p[i] : outro); n++; }
    nCasos++; if (caso.campeoes.includes(favorito)) acerto++;
  }
  return { ll, n, acerto, nCasos };
};
// cada ano previsto com os coeficientes dos outros
export function foraDaAmostra(casos, X) {
  const anos = [...new Set(casos.map(c => c.ano))]; let ll = 0, n = 0, acerto = 0, nCasos = 0;
  for (const ano of anos) { const w = ajustar(casos.filter(c => c.ano !== ano), X), m = medir(casos.filter(c => c.ano === ano), X, w); ll += m.ll; n += m.n; acerto += m.acerto; nCasos += m.nCasos; }
  return { perda: ll / n, titulos: n, acerto: acerto / nCasos, casos: nCasos };
}

// ------------------------------------------------------------------ avaliação e gravação

// Escolhido pela perda fora da amostra: 2,13, contra 2,71 de dar a mesma chance a todos. Os
// títulos nacionais recentes, sozinhos, ajudam (2,40); somados ao tamanho e à força recente do
// clube, não melhoram nada (2,14), e por isso ficam de fora: o coeficiente deles é zero.
export const ESCOLHA = { modelo: 'nível, √pontos e √histórico', decaimento: 0.85 };

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const r3 = x => Math.round(x * 1000) / 1000;
  const tabela = [];
  for (const d of [0.5, 0.7, 0.85, 1]) {
    const { casos } = montar(d);
    for (const [nome, X] of Object.entries(MODELOS)) {
      const comTitulos = nome.includes('títulos');
      if (d !== 0.85 && !comTitulos) continue; // o decaimento só muda os modelos com títulos
      const f = foraDaAmostra(casos, X);
      tabela.push({ modelo: nome, decaimento: comTitulos ? d : null, perda: r3(f.perda), acerto: r3(f.acerto), titulos: f.titulos, casos: f.casos });
    }
  }
  tabela.sort((a, b) => a.perda - b.perda);
  console.log('Fora da amostra, campeões de 2018 a 2026 (perda: −log da chance dada ao campeão, menor é melhor; acerto: o favorito foi campeão):');
  for (const t of tabela) console.log(`  ${t.modelo.padEnd(38)} decaimento ${String(t.decaimento ?? '—').padEnd(4)}  perda ${t.perda.toFixed(3)}  acerto ${(t.acerto * 100).toFixed(0)}%  (${t.titulos} títulos, ${t.casos} país-anos)`);
  if (process.argv.includes('--avaliar')) process.exit(0);

  const { casos, clubes, antesDe } = montar(ESCOLHA.decaimento), w0 = ajustar(casos, MODELOS[ESCOLHA.modelo]);
  const w = ESCOLHA.modelo.includes('títulos') ? w0 : [0, ...w0]; // na forma [títulos, pontos, histórico, três níveis, outro]
  const escolhido = tabela.find(t => t.modelo === ESCOLHA.modelo && (t.decaimento === null || t.decaimento === ESCOLHA.decaimento)), iguais = tabela.find(t => t.modelo === 'todos iguais');
  // o que se sabe de cada clube antes de 2027: [títulos, pontos, histórico]
  const porClube = {};
  for (const k of Object.keys(clubes)) { const [, p] = k.split('|'); if (!PAISES.includes(p)) continue; const f = antesDe(k, 2027); if (f.t || f.r || f.h) porClube[k] = [r3(f.t), r3(f.r), r3(f.h)]; }
  const outroReal = casos.reduce((s, c) => s + c.campeoes.filter(i => i < 0).length, 0);
  const saida = {
    _obs: 'Gerado por `node scripts/fontes/campeoes_nacionais.mjs`; não editar. Modelo de título nacional dos nove países: a chance de um clube é proporcional a exp(títulos·t + pontos·√r + historico·√h + nivel[n]), e "outro" é um clube sem título nem ponto recente e fora das copas do ano. `clubes`: o que se sabe de cada um antes de 2027, [t, r, h] = [títulos nacionais com decaimento, pontos no ranking da Conmebol de 2024 a 2026 em milhares, coeficiente histórico do ranking de 2026 em milhares]. Os títulos de 2026 da Colômbia (2º semestre), do Peru e da Bolívia ainda não entraram.',
    modelo: ESCOLHA.modelo, decaimento: ESCOLHA.decaimento, niveis: NIVEIS,
    coeficientes: { titulos: r3(w[0]), pontos: r3(w[1]), historico: r3(w[2]), nivel: [0, r3(w[3]), r3(w[4]), r3(w[5])], outro: r3(w[6]) },
    titulosPorAno: TITULOS_POR_ANO,
    avaliacao: { anos: [PRIMEIRO, ULTIMO], titulos: escolhido.titulos, paisAnos: escolhido.casos, perda: escolhido.perda, acerto: escolhido.acerto, todosIguais: { perda: iguais.perda, acerto: iguais.acerto }, comTitulos: tabela.find(t => t.modelo === 'títulos, nível, √pontos e √histórico' && t.decaimento === ESCOLHA.decaimento).perda, soTitulos: tabela.find(t => t.modelo === 'títulos' && t.decaimento === ESCOLHA.decaimento).perda, campeoesSemNome: outroReal },
    clubes: porClube,
  };
  const texto = JSON.stringify(saida, null, 1).replace(/\[\n\s+([-\d.]+),\n\s+([-\d.]+),\n\s+([-\d.]+)\n\s+\]/g, '[$1, $2, $3]');
  fs.writeFileSync(path.join(RAIZ, 'data/2027/fontes/campeoes_nacionais.json'), texto + '\n');
  console.log(`Coeficientes: ${JSON.stringify(saida.coeficientes)}. Gravado: ${Object.keys(porClube).length} clubes.`);
}

// A chance de cada candidato com os coeficientes gravados: é o que scripts/compor2027.mjs usa.
// `cand`: [{ t, r, h, nv }]. Devolve { p: [...], outro }.
export function chancesDoModelo(M, cand) {
  const c = M.coeficientes, w = [c.titulos, c.pontos, c.historico, c.nivel[1], c.nivel[2], c.nivel[3], c.outro];
  return chances(cand, MODELOS['títulos, nível, √pontos e √histórico'], w);
}
