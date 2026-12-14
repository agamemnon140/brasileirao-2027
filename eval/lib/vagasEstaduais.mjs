// Quem pegou as vagas de cada estado, ano a ano, para os estudos do atalho dos estaduais
// (eval/estaduais_atalho.mjs).
//
// A vaga do estado que se vê nos dados da CBF é a da Copa do Brasil: quem entra nela sem estar
// nas Séries A ou B veio, quase sempre, do estadual do ano anterior (ou de uma copa estadual).
// `E[t][uf]` é esse conjunto: os clubes do estado na Copa do Brasil do ano t fora das Séries A
// e B de t. De 2021 a 2026 sai do ranking refeito ano a ano (o campo `de` diz se o clube jogou
// a Copa naquele ano e em que série); 2027, da lista oficial da Copa do Brasil de 2027 e da
// série de cada clube em 2027 (clubes.json).
import fs from 'node:fs';
import path from 'node:path';
import { RAIZ } from './dados.mjs';

const ler = f => JSON.parse(fs.readFileSync(path.join(RAIZ, f), 'utf8'));
export const ANOS_E = [2021, 2022, 2023, 2024, 2025, 2026, 2027];
const normal = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '');

export function carregarVagas() {
  const R = ler('data/2027/fontes/ranking_ano_a_ano.json').clubes;
  const clubes27 = ler('data/2027/clubes.json').clubes;
  const cb27 = ler('data/2027/fontes/copa_do_brasil_2027.json');
  // um registro por clube do ranking: id interno = índice
  const L = R.map((c, i) => ({ i, nome: c.nome, uf: c.uf, cbf: c.cbf, pontos: c.pontos, de: c.de || {} }));
  const porCbf = new Map(), porChave = new Map();
  for (const c of L) { for (const id of c.cbf || []) porCbf.set(String(id), c.i); porChave.set(`${normal(c.nome)}|${c.uf}`, c.i); }
  const divDe = (c, t) => { const m = /^([ABCD])\d/.exec(c.de[t] || ''); return m ? m[1] : 'N'; };
  const naCopa = (c, t) => /Copa/.test(c.de[t] || '');
  // 2027: série e Copa do Brasil de cada clube do simulador, ligados ao ranking pelo id da CBF
  // ou pelo nome e UF; quem não está no ranking entra como clube novo (sem pontos de 2021 a 2026)
  const div27 = new Map(), copa27 = new Set(), semNome = [];
  const ligar = (nome, uf, cbf) => {
    let i = cbf ? porCbf.get(String(cbf)) : undefined;
    if (i === undefined) i = porChave.get(`${normal(nome.replace(/-[A-Z]{2}$/, ''))}|${uf}`);
    if (i === undefined) i = porChave.get(`${normal(nome)}|${uf}`);
    if (i === undefined) { i = L.length; L.push({ i, nome, uf, cbf: cbf ? [cbf] : [], pontos: {}, de: {}, novo27: true }); porChave.set(`${normal(nome)}|${uf}`, i); semNome.push(nome); }
    return i;
  };
  for (const [nome, c] of Object.entries(clubes27)) if (!c.pais && !c.vaga && c.uf) { const i = ligar(nome, c.uf, c.cbf); if (c.serie) div27.set(i, c.serie); }
  for (const f of ['fase1', 'fase2', 'fase3']) for (const nome of cb27.entradas[f]) {
    const c = clubes27[nome], uf = c?.uf || cb27.sedes[nome]?.uf;
    copa27.add(ligar(nome, uf, c?.cbf));
  }
  const div = (i, t) => (t === 2027 ? div27.get(i) || 'N' : divDe(L[i], t));
  const naCB = (i, t) => (t === 2027 ? copa27.has(i) : naCopa(L[i], t));
  // E[t][uf]: conjunto de índices
  const E = {};
  for (const t of ANOS_E) { E[t] = {}; for (const c of L) if (naCB(c.i, t) && !['A', 'B'].includes(div(c.i, t))) (E[t][c.uf] ||= new Set()).add(c.i); }
  // pontos do ranking do ano t (0 se não há); RNC no começo do ano t: 5·P(t−1) + ... + P(t−5)
  const pts = (i, t) => (L[i].pontos && L[i].pontos[t]) || 0;
  const rncInicio = (i, t) => { let s = 0; for (let j = 1; j <= 5; j++) s += (6 - j) * pts(i, t - j); return s; };
  // conhecido no ano t: tem pontos ou jogou alguma competição nacional até t
  const conhecido = (i, t) => { for (let y = 2021; y <= t; y++) if (pts(i, y) > 0 || L[i].de[y]) return true; return false; };
  // Classificação geral dos estaduais de 2026 (a que a visão de 2028 usa: base2028.json), com
  // cada nome ligado ao ranking como acima. `ordem26[uf]` = índices, do campeão ao último.
  const base = ler('data/2027/base2028.json'), ordem26 = {};
  for (const [uf, U] of Object.entries(base.copaDoBrasil.ufs)) ordem26[uf] = U.estadual.ordem.map(nome => ligar(nome, uf, clubes27[nome]?.uf === uf ? clubes27[nome].cbf : null));
  // índice de um nome qualquer (ligado ao ranking, ou um clube novo)
  const indice = (nome, uf) => ligar(nome, uf, clubes27[nome]?.uf === uf ? clubes27[nome].cbf : null);
  return { L, E, div, naCB, pts, rncInicio, conhecido, semNome, ordem26, indice };
}
