// Jogos de PR, SC, PE, BA, CE e GO de 2022 a 2026 no formato dos backtests (data/estaduais/<UF>/<ano>.json,
// de eval/dados/montar_seis_estaduais.mjs), com cada clube ligado ao seu id da CBF quando ele tem um.
// Paraná: só 2026. Santa Catarina: desde 2023. A ligação é uma tabela escrita à mão, como em
// estaduais.mjs; clube sem id entra com um próprio (`SC:Nome`), sem série nacional, do estado. Em
// Pernambuco a federação já escreve o id da CBF no escudo.
import fs from 'node:fs';
import path from 'node:path';
import { carregarBrasil, RAIZ } from './dados.mjs';

export const SEIS = ['PR', 'SC', 'PE', 'BA', 'CE', 'GO'];
export const ANOS_DE = { PR: [2026], SC: [2023, 2024, 2025, 2026], PE: [2022, 2023, 2024, 2025, 2026], BA: [2022, 2023, 2024, 2025, 2026], CE: [2022, 2023, 2024, 2025, 2026], GO: [2022, 2023, 2024, 2025, 2026] };
export const IDS6 = {
  PR: { ANDRAUS: null, ATHLETICO: '20052', AZURIZ: '56804', CASCAVEL: '21922', CIANORTE: '20816', CORITIBA: '20025', 'FOZ DO IGUAÇU': null, 'GALO MARINGA': null, LONDRINA: '20069', 'MARINGÁ': '21918', 'OPERÁRIO': '20106', 'SÃO JOSEENSE': '54488' },
  SC: { 'ATLÉTICO CATARINENSE': null, 'AVAÍ': '20058', BARRA: '40387', BRUSQUE: '20233', 'BRUSQUE SAF': '20233', 'CAMBORIÚ': '37936', 'CAMBORIÚ SAF': '37936', CARAVAGGIO: null, 'CARLOS RENAUX': null, CHAPECOENSE: '20086', 'CONCÓRDIA': '21988', 'CRICIÚMA': '20019', FIGUEIRENSE: '20040', 'FIGUEIRENSE SAF': '20040', 'HERCÍLIO LUZ': '61080', INTERNACIONAL: null, JOINVILLE: '20076', 'MARCÍLIO DIAS': '20207', 'NAÇÃO': null, 'SANTA CATARINA': '39727' },
  BA: { 'Atlético': '20236', Bahia: '20006', 'Bahia de Feira': '21878', 'Colo-Colo': null, 'Doce Mel': null, 'Feira FC': '57800', 'Galícia': null, Itabuna: '20089', Jacobina: null, Jacobinense: null, Jacuipense: '35152', 'Jequié': '35129', Juazeirense: '35212', Porto: '62328', UNIRB: null, 'Vitória': '20018', 'Vitória da Conquista': null },
  CE: { Barbalha: null, Cariri: null, Caucaia: '21806', 'Ceará': '20031', Crato: '21879', 'FC Atlético': '35316', 'Ferroviário': '20091', Floresta: '35322', Fortaleza: '20048', 'Guarani (J)': null, Horizonte: '21768', Icasa: '20253', Iguatu: '35361', 'Maracanã': '35330', Maranguape: null, Pacajus: '55306', 'Quixadá': null, Tirol: '62217' },
  GO: { 'Abecat Saf': '63665', 'Anapolina S.a.f.': null, 'Anápolis': '20164', Aparecidense: '21889', 'Atlético': '20093', 'Atlético Goianiense Saf': '20093', 'Centro Oeste Saf': null, Crac: '20811', Goianesia: '21890', Goiania: '20059', Goiatuba: '20101', 'Goiás': '20028', 'Gremio Anapolis': '20790', 'Inhumas E. C.': '37539', 'Inhumas.e.c.': '37539', Ipora: null, Jataiense: null, Morrinhos: null, 'Vila Nova': '20079' }
};

let memo = null;
export function carregarSeis() {
  if (memo) return memo;
  const B = carregarBrasil(), jogos = [], ufDe = {}, nomes = {};
  const daBase = new Set(B.jogos.flatMap(g => [g.casa, g.fora]));
  for (const uf of SEIS) for (const ano of ANOS_DE[uf]) {
    const t = JSON.parse(fs.readFileSync(path.join(RAIZ, 'data', 'estaduais', uf, `${ano}.json`), 'utf8'));
    const id = nome => {
      let x;
      if (uf === 'PE') { const n = nome.replace('cbf:', ''); x = daBase.has(n) ? n : `PE:${n}`; }
      else { if (!(nome in IDS6[uf])) throw new Error(`seis estaduais: ${nome} (${uf} ${ano}) sem linha na tabela de ids`); x = IDS6[uf][nome] ?? `${uf}:${nome}`; }
      if (!x.includes(':') && B.uf[x] !== uf) throw new Error(`seis estaduais: ${nome} → ${x}, que é de ${B.uf[x]} na base da CBF`);
      ufDe[x] = uf; nomes[x] = B.nomes[x] || nome; return x;
    };
    for (const g of t.jogos) jogos.push({ comp: uf, ano, data: g.data, fase: g.fase, casa: id(g.casa), fora: id(g.fora), gc: g.gc, gf: g.gf });
  }
  const situacao = (clube, ano) => { const s = B.situacao(clube, ano); return ufDe[clube] && !s.uf ? { ...s, uf: ufDe[clube] } : s; };
  return (memo = { jogos, situacao, ufDe, nomes });
}
