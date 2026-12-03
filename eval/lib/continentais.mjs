// Jogos da Libertadores e da Sul-Americana de 2022 a 2026 (data/conmebol, lidos da Wikipédia
// em inglês) num formato só, com o país e a ordem de cada clube dentro do seu país.
//
//   clube        "nome curto|PAÍS" (River Plate|ARG e River Plate|URU são clubes diferentes). O
//                título do artigo não serve de chave: falta em um terço dos jogos e muda de
//                grafia. A força de estrangeiro recomeça a cada ano, então a chave só precisa
//                ser estável dentro do ano.
//   país         pela federação da bandeira do jogo
//   ordem        posição do clube entre os do seu país naquele ano: as vagas da Libertadores na
//                ordem em que a Conmebol as numera ("Argentina 1", "Argentina 2"...), depois as
//                da Sul-Americana. Quem entra como campeão continental conta como 1.
//                É a leitura disponível de "classificação no último torneio nacional": a
//                numeração das vagas segue a campanha doméstica do ano anterior.
//   neutro       a final, em jogo único
//   prorrogacao  o placar da Wikipédia inclui a prorrogação; em 90 minutos o jogo foi empate
import fs from 'node:fs';
import path from 'node:path';
import { RAIZ } from './dados.mjs';

const PAISES = [[/argentin/i, 'ARG'], [/bolivia/i, 'BOL'], [/bra[sz]il/i, 'BRA'], [/chile/i, 'CHI'], [/colombia/i, 'COL'], [/ecuador/i, 'ECU'], [/paragua/i, 'PAR'], [/peru/i, 'PER'], [/urugua/i, 'URU'], [/venezuel/i, 'VEN']];
export const SIGLAS = PAISES.map(p => p[1]);
export const pais = s => { for (const [re, sg] of PAISES) if (re.test(String(s || ''))) return sg; return null; };

export const chave = (nome, p) => `${String(nome).replace(/\s*\([^)]*\)/g, '').trim()}|${p}`;

let memo = null;
export function carregarContinentais() {
  if (memo) return memo;
  const jogos = [], clubes = {}, avisos = [];
  for (let ano = 2022; ano <= 2026; ano++) {
    const lido = {};
    for (const copa of ['lib', 'sula']) lido[copa] = JSON.parse(fs.readFileSync(path.join(RAIZ, 'data', 'conmebol', copa, `${ano}.json`), 'utf8'));
    const C = (clubes[ano] = {}), nLib = {};
    for (const copa of ['lib', 'sula']) {
      for (const e of lido[copa].equipes) {
        const p = pais(e.pais || e.associacao), m = /(\d+)\s*$/.exec(String(e.vaga || ''));
        if (!p) { avisos.push(`${ano} ${copa}: país não reconhecido em ${e.clube}`); continue; }
        const n = m ? Number(m[1]) : 1;
        if (copa === 'lib') nLib[p] = Math.max(nLib[p] || 0, n);
        const ord = copa === 'lib' ? n : (nLib[p] || 0) + n;
        const k = chave(e.clube, p);
        if (!C[k]) C[k] = { pais: p, ord, nome: e.clube, copa, vaga: e.vaga, metodo: e.metodo };
      }
    }
    for (const copa of ['lib', 'sula']) for (const g of lido[copa].jogos) {
      if (g.gc === null || g.gc === undefined || !g.data) { avisos.push(`${ano} ${copa}: jogo sem placar ou data: ${g.casa} x ${g.fora}`); continue; }
      const pc = pais(g.casaPais), pf = pais(g.foraPais), kc = chave(g.casa, pc), kf = chave(g.fora, pf);
      for (const [k, nome, p] of [[kc, g.casa, pc], [kf, g.fora, pf]]) {
        if (!p) avisos.push(`${ano} ${copa}: federação não reconhecida em ${nome}`);
        if (!C[k]) { C[k] = { pais: p, ord: null, nome, copa, vaga: null, metodo: null }; avisos.push(`${ano} ${copa}: ${nome} (${p}) joga mas não está na tabela de participantes`); }
      }
      jogos.push({ copa, ano, data: g.data, papel: g.papel, secao: g.secao, casa: kc, fora: kf, casaNome: g.casa, foraNome: g.fora,
        casaPais: pc, foraPais: pf, gc: g.gc, gf: g.gf, neutro: /^final$/i.test(g.secao.trim()), prorrogacao: /a\.e\.t/i.test(g.placar || '') });
    }
  }
  // Um clube que joga com um nome e está na tabela com outro (Alianza, ex-Alianza Petrolera):
  // casa quando, no ano, sobra um só clube do mesmo país na tabela sem nenhum jogo.
  for (let ano = 2022; ano <= 2026; ano++) {
    const C = clubes[ano], doAno = jogos.filter(g => g.ano === ano), joga = new Set(doAno.flatMap(g => [g.casa, g.fora]));
    for (const k of Object.keys(C)) {
      if (C[k].ord !== null) continue;
      const livres = Object.keys(C).filter(x => C[x].ord !== null && C[x].pais === C[k].pais && !joga.has(x));
      if (livres.length !== 1) continue;
      C[k] = { ...C[livres[0]], nome: C[k].nome }; delete C[livres[0]];
      const i = avisos.findIndex(a => a.startsWith(`${ano} `) && a.includes(`${C[k].nome} (`)); if (i >= 0) avisos.splice(i, 1);
    }
  }
  jogos.sort((a, b) => a.data.localeCompare(b.data));
  memo = { jogos, clubes, avisos };
  return memo;
}
