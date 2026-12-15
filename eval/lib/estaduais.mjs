// Jogos de Carioca, Mineiro e Gaúcho de 2022 a 2026 no formato dos backtests, com cada clube
// ligado ao seu id da CBF quando ele tem um (jogou série nacional ou Copa do Brasil em
// 2021–2026).
//
//   data/estaduais/<UF>/<ano>.json   da ESPN (eval/dados/montar_estaduais.mjs)
//
// A ligação é por uma tabela escrita à mão (os nomes da ESPN e da CBF divergem demais para a
// regra de nomes do Paulistão: "Voltaço", "Gremio Esportivo Brasil", dois Democratas). Clube
// sem id da CBF entra com um id próprio (`RJ:Nome`), sem série nacional, do estado.
import fs from 'node:fs';
import path from 'node:path';
import { carregarBrasil, RAIZ } from './dados.mjs';

export const ESTADOS = ['RJ', 'MG', 'RS'], ANOS = [2022, 2023, 2024, 2025, 2026];
// nome na ESPN → id na CBF (null = não tem id: nunca jogou série nacional nem Copa do Brasil no período)
export const IDS = {
  RJ: { 'Audax Rio': '21927', Bangu: '20026', Boavista: '21752', Botafogo: '20004', Flamengo: '20016', Fluminense: '20014', Madureira: '20249', 'Maricá': '32036', 'Nova Iguaçu': '21751', 'Portuguesa-RJ': '20805', Resende: '21881', 'Sampaio Correa RJ': '32387', 'Vasco da Gama': '20012', 'Volta Redonda': '20065' },
  MG: { 'América Mineiro': '20047', Athletic: '59896', 'Atlético-MG': '20003', 'Betim FC': '34709', Caldense: '20103', Cruzeiro: '20021', 'Democrata GV': '20432', 'Democrata SL': '20393', Ipatinga: '62222', Itabirito: '60368', 'North EC': null, Patrocinense: '34146', 'Pouso Alegre': '34519', 'SC Aymorés': null, Tombense: '34027', URT: '20359', 'Uberlândia': '20087', 'Villa Nova-MG': '20083' },
  RS: { 'Aimoré': '32945', Avenida: '32973', 'Brasil de Pelotas': '20090', 'Caxias do Sul': '20062', 'EC Pelotas': null, 'Esportivo-RS': '20232', 'Grêmio': '20013', 'Guarany de Bagé': '20225', 'Inter Santa Maria': null, Internacional: '20011', Juventude: '20027', Monsoon: null, 'Novo Hamburgo': '20104', 'Santa Cruz (RS)': null, 'São José-RS': '20319', 'São Luiz-RS': '33061', 'União Frederiquense': null, Ypiranga: '20379' }
};

let memo = null;
export function carregarEstaduais() {
  if (memo) return memo;
  const B = carregarBrasil(), jogos = [], ufDe = {};
  for (const uf of ESTADOS) for (const ano of ANOS) {
    const t = JSON.parse(fs.readFileSync(path.join(RAIZ, 'data', 'estaduais', uf, `${ano}.json`), 'utf8'));
    const id = nome => {
      if (!(nome in IDS[uf])) throw new Error(`estaduais: ${nome} (${uf} ${ano}) sem linha na tabela de ids`);
      const x = IDS[uf][nome] ?? `${uf}:${nome}`;
      if (IDS[uf][nome] && B.uf[x] !== uf) throw new Error(`estaduais: ${nome} → ${x}, que é de ${B.uf[x]} na base da CBF`);
      ufDe[x] = uf; return x;
    };
    // `dia`: dias desde o primeiro jogo do estadual naquele ano (o começo da temporada)
    const d0 = Date.parse(t.jogos.reduce((m, g) => (g.data < m ? g.data : m), '9999'));
    for (const g of t.jogos) jogos.push({ comp: uf, ano, data: g.data, dia: Math.round((Date.parse(g.data) - d0) / 864e5), fase: g.fase, casa: id(g.casa), fora: id(g.fora), casaNome: g.casa, foraNome: g.fora, gc: g.gc, gf: g.gf });
  }
  // Situação do clube no ano, com a UF de quem não tem id da CBF.
  const situacao = (clube, ano) => { const s = B.situacao(clube, ano); return ufDe[clube] && !s.uf ? { ...s, uf: ufDe[clube] } : s; };
  memo = { jogos, situacao, ufDe };
  return memo;
}
