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
//   altSede      altitude aproximada da cidade do jogo, em metros (tabela ALTITUDE, abaixo)
//   altVisitante altitude da casa habitual do visitante: a cidade onde ele mais mandou jogos
//                continentais naquele ano (ou, sem nenhum, nos outros anos)
//   subida       quilômetros acima de 1.500 m a que o visitante NÃO está acostumado:
//                (max(sede, 1500) − max(casa do visitante, 1500)) / 1000, nunca negativo.
//                La Paz para um clube do nível do mar: 2,14. Quito para um de Bogotá: 0,16.
//   neutro       a final, em jogo único
//   prorrogacao  o placar da Wikipédia inclui a prorrogação; em 90 minutos o jogo foi empate
import fs from 'node:fs';
import path from 'node:path';
import { RAIZ } from './dados.mjs';

const PAISES = [[/argentin/i, 'ARG'], [/bolivia/i, 'BOL'], [/bra[sz]il/i, 'BRA'], [/chile/i, 'CHI'], [/colombia/i, 'COL'], [/ecuador/i, 'ECU'], [/paragua/i, 'PAR'], [/peru/i, 'PER'], [/urugua/i, 'URU'], [/venezuel/i, 'VEN']];
export const SIGLAS = PAISES.map(p => p[1]);
export const pais = s => { for (const [re, sg] of PAISES) if (re.test(String(s || ''))) return sg; return null; };

// Altitude aproximada (m) de cada cidade que sediou jogo continental em 2022–2026. Abaixo de
// 1.500 m o valor não entra na conta; acima, um erro de 100 m muda a "subida" em 0,1.
export const ALTITUDE = {
  // Argentina
  'Buenos Aires': 25, 'La Plata': 26, Avellaneda: 10, 'Lanús': 15, 'Córdoba': 390, Rosario: 25, 'Gobernador Costa': 20, 'Santa Fe': 25, Victoria: 5,
  Mendoza: 750, 'Santiago del Estero': 187, Florida: 20, Banfield: 15, 'Paraná': 78, 'Godoy Cruz': 750,
  // Bolívia
  'La Paz': 3640, 'Santa Cruz de la Sierra': 416, Cochabamba: 2560, 'El Alto': 4090, 'Potosí': 3960, Sucre: 2810, Tarija: 1870, Montero: 300,
  // Brasil
  'Rio de Janeiro': 10, 'São Paulo': 760, 'Belo Horizonte': 850, Fortaleza: 20, 'Porto Alegre': 10, Curitiba: 930, 'Bragança Paulista': 850, Santos: 5,
  'Goiânia': 750, Salvador: 10, 'Cuiabá': 165, Mirassol: 590, Barueri: 720, 'Caxias do Sul': 780, 'Ribeirão Preto': 545,
  // Colômbia
  'Medellín': 1495, 'Bogotá': 2640, 'Ibagué': 1285, Barranquilla: 18, Cali: 1018, Pereira: 1411, Manizales: 2150, Palmira: 1000, Bucaramanga: 960, Valledupar: 170, Cartagena: 5,
  // Equador
  Quito: 2800, Guayaquil: 5, Manta: 6, Ambato: 2580, Riobamba: 2750, Cuenca: 2550, Machala: 6,
  // Chile
  Santiago: 550, Rancagua: 500, Coquimbo: 30, 'Viña del Mar': 10, 'Concepción': 15, Iquique: 5, Antofagasta: 40, Calama: 2260, Talcahuano: 5, 'Chillán': 124, 'Valparaíso': 10,
  // Paraguai, Peru, Uruguai, Venezuela
  'Asunción': 110, 'Pedro Juan Caballero': 650,
  Lima: 150, Cusco: 3400, Arequipa: 2335, Trujillo: 34, Callao: 5, Huancayo: 3260,
  Montevideo: 40, Maldonado: 20, Melo: 100,
  Caracas: 900, Valencia: 480, 'San Cristóbal': 830, 'Maturín': 67, 'Mérida': 1600, Barinas: 187, Cabudare: 470,
};
export const PISO_ALTITUDE = 1500;
// Casa de quem só jogou fora (eliminado em jogo único na primeira fase): os três são da serra.
const CASA_MANUAL = { 'Atlético Palmaflor|BOL': 2550 /* Quillacollo */, 'Binacional|PER': 3825 /* Juliaca */, 'Libertad|ECU': 2060 /* Loja */ };
const cidadeDe = local => { const p = String(local || '').replace(/\[[^\]]*\]/g, '').replace(/\s*\([^)]*\)/g, '').split(',').map(x => x.trim()).filter(Boolean); return p.length ? p[p.length - 1] : null; };
const moda = v => { const e = Object.entries(v).sort((a, b) => b[1] - a[1]); return e.length ? e[0][0] : null; };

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
        casaPais: pc, foraPais: pf, cidade: cidadeDe(g.local), gc: g.gc, gf: g.gf, neutro: /^final$/i.test(g.secao.trim()), prorrogacao: /a\.e\.t/i.test(g.placar || '') });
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
  // Altitude: sede de cada jogo, casa habitual de cada clube e a subida do visitante.
  const mandos = {}; // clube → ano → cidade → jogos como mandante (a final, neutra, não conta)
  for (const g of jogos) {
    if (!g.cidade || ALTITUDE[g.cidade] === undefined) { avisos.push(`${g.ano} ${g.copa}: cidade sem altitude: ${g.cidade} (${g.casaNome} x ${g.foraNome})`); continue; }
    g.altSede = ALTITUDE[g.cidade];
    if (!g.neutro) { const m = ((mandos[g.casa] ||= {})[g.ano] ||= {}); m[g.cidade] = (m[g.cidade] || 0) + 1; }
  }
  const casaDe = (clube, ano) => { const m = mandos[clube] || {}; if (m[ano]) return moda(m[ano]); const tudo = {}; for (const a of Object.values(m)) for (const [c, n] of Object.entries(a)) tudo[c] = (tudo[c] || 0) + n; return moda(tudo); };
  const semCasa = new Set();
  for (const g of jogos) {
    const c = casaDe(g.fora, g.ano);
    if (c === null && CASA_MANUAL[g.fora] === undefined) semCasa.add(`${g.ano} ${g.foraNome} (${g.foraPais})`);
    g.altVisitante = c !== null ? ALTITUDE[c] : CASA_MANUAL[g.fora] ?? null;
    g.subida = g.altSede === undefined || g.altVisitante === null ? 0 : Math.max(0, Math.max(g.altSede, PISO_ALTITUDE) - Math.max(g.altVisitante, PISO_ALTITUDE)) / 1000;
    if (g.neutro) g.subida = 0; // as finais de 2022–2026 foram todas abaixo de 1.500 m
    g.degrau = !g.neutro && g.altSede >= 2500 && g.altVisitante !== null && g.altVisitante < PISO_ALTITUDE ? 1 : 0;
  }
  jogos.sort((a, b) => a.data.localeCompare(b.data));
  memo = { jogos, clubes, avisos, semCasa: [...semCasa] };
  return memo;
}
