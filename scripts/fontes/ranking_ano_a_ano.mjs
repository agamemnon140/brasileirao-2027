// Pontos do Ranking Nacional de Clubes (RNC) ano a ano, de 2021 a 2026, refeitos dos jogos.
//
//   node scripts/fontes/ranking_ano_a_ano.mjs                 confere e grava data/2027/fontes/ranking_ano_a_ano.json
//   node scripts/fontes/ranking_ano_a_ano.mjs --alternativas  mostra quanto cada regra alternativa erra
//
// A CBF publica só o total de cada clube. O do RNC 2026 é 5·P25 + 4·P24 + 3·P23 + 2·P22 + P21,
// e cada P soma o que o clube fez na série nacional (pela colocação geral final) e na Copa do
// Brasil (pela fase em que caiu). Este script refaz as colocações e as fases a partir de
// data/cbf/<comp>/<ano>.json e só grava se o total refeito for igual ao publicado para todos os
// clubes do RNC 2026 (fontes/rnc_2026_publicado.json), sem sobra de nenhum dos dois lados.
//
// Com os pontos de cada ano em mãos, o RNC 2028 deixa de precisar de estimativa:
// 5·P27 + 4·P26 + 3·P25 + 2·P24 + P23, em que só o P27 é simulado.
//
// Não usa modelo de linguagem nem a rede. Lê, classifica, confere e grava.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { RNC, pontosDaSerie } from '../../engine/ano2028.mjs';

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
export const ANOS = [2021, 2022, 2023, 2024, 2025, 2026];

// ------------------------------------------------------------------ o que os jogos não dizem
//
// Cada item abaixo é um fato que não sai dos jogos da API. Os de 2021 a 2025 são conferidos
// pelo ranking publicado: com qualquer um deles errado, o total de algum clube não fecha.

export const MANUAL = {
  // Um clube, mais de um id na CBF (virou SAF ou foi recadastrado). A soma dos ids tem de dar
  // o total publicado do clube. Os seis últimos só aparecem com o id novo em 2026: valem pela
  // continuidade (mesma cidade, mesma série) até o RNC 2027 sair.
  mesmoClube: [
    ['20003', '62194'], // Atlético-MG
    ['20004', '60175'], // Botafogo
    ['20006', '61377'], // Bahia
    ['20009', '63521'], // Portuguesa
    ['20012', '60646'], // Vasco
    ['20021', '59849'], // Cruzeiro
    ['20025', '61590'], // Coritiba
    ['20030', '62025'], // América-RN
    ['20040', '59879'], // Figueirense
    ['20047', '59897'], // América-MG
    ['20048', '63238'], // Fortaleza
    ['20063', '63524'], // Botafogo-PB
    ['20069', '62726'], // Londrina
    ['20070', '62546'], // Rio Branco-ES
    ['20093', '62261'], // Atlético-GO
    ['20233', '63843'], // Brusque
    ['20418', '63519'], // Ceilândia
    ['20446', '62652'], // Brasiliense
    ['21752', '63010'], // Boavista
    ['34519', '63322'], // Pouso Alegre
    ['57591', '64052'], // Amazonas
    ['62299', '59135'], // Nova Venécia (jogou a Série D de 2022 como A. D. Richarlison de Andrade)
    ['20067', '64368'], // Confiança
    ['20087', '64223'], // Uberlândia
    ['20090', '64810'], // Brasil de Pelotas
    ['20281', '64742'], // Ituano
    ['20811', '64669'], // CRAC
    ['21751', '64287'], // Nova Iguaçu
  ],
  // Estado de quem não tem jogo em casa nos dados (ou só tem em campo emprestado).
  ufDoId: { 20383: 'SP', 35938: 'PA', 61926: 'SP', 63954: 'MS' },
  // Nome no RNC quando o da API é outro. Chave: o primeiro id do clube. Valor: 'nome|UF' do RNC.
  nomeNoRnc: {
    20003: 'Atlético-MG|MG', 20052: 'Athletico-PR|PR', 20010: 'Sport|PE', 31514: 'Novorizontino|SP', 20065: 'Volta Redonda|RJ', 20042: 'ABC|RN',
    56220: 'Porto Velho|RO', 20816: 'Cianorte|PR', 21942: 'Real Noroeste|ES', 35316: 'Atlético|CE', 21988: 'Concórdia|SC', 35622: 'Santa Cruz|RN',
    20353: 'GAS|RR', 20225: 'Guarany de Bagé|RS', 20389: 'União|TO', 37541: 'Iporá|GO', 20236: 'Atlético|BA', 35021: 'Costa Rica|MS',
    34146: 'Patrocinense|MG', 35680: 'Lagarto|SE', 20112: 'Central|PE', 21927: 'Audax Rio|RJ', 20328: 'Quatro de Julho|PI', 21853: 'Oeste|SP',
    53162: 'Porto Vitória|ES', 20081: 'Vitória|ES', 20298: 'Serra|ES', 20083: 'Villa Nova|MG', 32770: 'Juventude|MA', 20395: 'Juventus|SC',
    58827: 'Dourados|MS', 20383: 'Marília|SP', 56695: 'Palmas|TO', 21739: 'Rio Branco|PR',
    20070: 'Rio Branco|ES', 35461: 'Rio Branco VN|ES', 57800: 'Barcelona|BA', 20432: 'Democrata GV|MG', 20393: 'Democrata SL|MG',
  },
  // Nome de quem entrou nas competições nacionais em 2026 e por isso não está no RNC 2026.
  nomeDoId: {
    20046: 'América-RJ', 20082: 'Noroeste', 20111: 'Piauí', 21745: 'Araguaína', 21817: 'Ivinhema', 21894: 'IAPE', 31535: 'Velo Clube', 32387: 'Sampaio Corrêa-RJ',
    34709: 'Betim', 35768: 'Decisão', 37539: 'Inhumas', 37846: 'Serra Branca', 39727: 'Santa Catarina', 53757: 'Guaporé', 59116: 'Maguary', 59905: 'Primavera-MT',
    60415: 'Laguna', 62190: 'Monte Roraima', 62217: 'Tirol', 62328: 'Porto-BA', 63571: 'Blumenau', 63665: 'ABECAT', 20151: 'América de Propriá', 20261: 'Baré',
    20292: 'Vasco-AC', 35409: 'Desportiva Ferroviária', 35938: 'Bragantino-PA', 61926: 'Primavera-SP', 63954: 'Pantanal',
  },
  // Erro da fonte. Copa do Brasil de 2021, confronto 3 (16/03/2021, em Itabaiana-SE): a API
  // traz o CRB como mandante, mas o jogo foi Sergipe 0 × 0 Cuiabá; o CRB jogou o confronto 27.
  // Sem a troca, o Sergipe fica 25 pontos abaixo do publicado.
  correcoes: [{ comp: 'CB', ano: 2021, grupo: 'GRUPO 03', de: '20032', para: '20034' }],
  // Mata-mata que os jogos não decidem. Playoff de acesso da Série D de 2026, confronto F03:
  // São José-RS 0 × 0 e 1 × 1 Goiatuba, e a API não traz os pênaltis; subiu o Goiatuba (a
  // CBF o lista entre os seis promovidos; ver MANUAL em scripts/compor2027.mjs).
  decididos: { 'D|2026|GRUPO F03': '20101' },
  // Desempate que os jogos não decidem. Série A de 2026: Mirassol e Grêmio iguais em pontos,
  // vitórias, saldo, gols e confronto direto; o Mirassol ficou em 15º por ter um cartão
  // amarelo a menos (96 a 97). Ordem: quem fica à frente primeiro.
  desempates: { 'A|2026': [['20385', '20013']] },
};

// Copa do Brasil até 2025 (92 clubes, sete fases). A de 2026 em diante está em RNC.copa.
export const COPA_ATE_2025 = { fase1: 25, fase2: 50, fase3: 100, oitavas: 200, quartas: 400, semi: 450, final: 480, titulo: 600 };
// Quantos confrontos cada fase tem, na ordem em que a API os numera.
const FASES_DA_COPA = {
  ate2025: [['fase1', 40], ['fase2', 20], ['fase3', 16], ['oitavas', 8], ['quartas', 4], ['semi', 2], ['final', 1]],
  de2026: [['fase1', 14], ['fase2', 44], ['fase3', 24], ['fase4', 12], ['fase5', 16], ['oitavas', 8], ['quartas', 4], ['semi', 2], ['final', 1]],
};
// Quem caiu na fase preliminar da Série D de 2021 (68 clubes): é o que fecha com o publicado
// para os quatro eliminados (Aquidauanense e Santana têm só esses 10 pontos no RNC 2026).
const PRELIMINAR_DA_SERIE_D = 10;

// ------------------------------------------------------------------ leitura

const int = v => (v === null || v === undefined || v === '' ? null : +v);
const dataIso = s => { const m = /(\d\d)\/(\d\d)\/(\d{4})/.exec(s || ''); return m ? `${m[3]}-${m[2]}-${m[1]}` : ''; };

// Um jogo da API no formato que a classificação usa. `familia` é a letra da fase (GRUPO A7 → A).
export function normalizar(bruto, comp, ano, manual = MANUAL) {
  const troca = id => { const c = manual.correcoes.find(x => x.comp === comp && x.ano === ano && x.grupo === bruto.grupo && x.de === id); return c ? c.para : id; };
  return {
    grupo: bruto.grupo, familia: bruto.grupo.replace(/GRUPO\s*/i, '').replace(/\d+$/, '').trim() || bruto.grupo, numero: +(bruto.grupo.replace(/\D/g, '') || 0),
    casa: troca(bruto.mandante.id), fora: troca(bruto.visitante.id), nomeCasa: bruto.mandante.nome, nomeFora: bruto.visitante.nome, trocado: troca(bruto.mandante.id) !== bruto.mandante.id || troca(bruto.visitante.id) !== bruto.visitante.id,
    gc: int(bruto.mandante.gols), gf: int(bruto.visitante.gols), pc: int(bruto.mandante.panaltis) || 0, pf: int(bruto.visitante.panaltis) || 0,
    data: dataIso(bruto.data), uf: (/-\s*([A-Z]{2})\s*$/.exec(bruto.local || '') || [])[1] || '',
  };
}
export const lerDoRepositorio = (comp, ano) => JSON.parse(fs.readFileSync(path.join(RAIZ, 'data/cbf', comp, `${ano}.json`), 'utf8')).jogos.map(j => normalizar(j, comp, ano));

// ------------------------------------------------------------------ tabela e ordem

const zero = () => ({ P: 0, J: 0, V: 0, GP: 0, GC: 0 });
export function campanha(jogos) {
  const T = new Map(), t = id => { if (!T.has(id)) T.set(id, zero()); return T.get(id); };
  for (const j of jogos) {
    if (j.gc === null || j.gf === null) continue;
    const a = t(j.casa), b = t(j.fora);
    a.J++; b.J++; a.GP += j.gc; a.GC += j.gf; b.GP += j.gf; b.GC += j.gc;
    if (j.gc > j.gf) { a.V++; a.P += 3; } else if (j.gc < j.gf) { b.V++; b.P += 3; } else { a.P++; b.P++; }
  }
  return T;
}
// Pontos, vitórias, saldo, gols pró; entre dois clubes ainda iguais, o confronto direto; se
// nem assim, a ordem escrita em `forcados` (lista de pares [à frente, atrás]) ou um aviso.
export function ordenar(ids, T, { jogos = [], forcados = [], rotulo = '', avisos = [] } = {}) {
  const de = id => T.get(id) || zero();
  const cmp = (x, y) => { const a = de(x), b = de(y); return b.P - a.P || b.V - a.V || (b.GP - b.GC) - (a.GP - a.GC) || b.GP - a.GP; };
  const out = [...ids].sort(cmp);
  for (let i = 0; i + 1 < out.length; i++) {
    const a = out[i], b = out[i + 1];
    if (cmp(a, b) !== 0) continue;
    const f = forcados.find(p => (p[0] === a && p[1] === b) || (p[0] === b && p[1] === a));
    if (f) { out[i] = f[0]; out[i + 1] = f[1]; continue; }
    let pa = 0, pb = 0;
    for (const j of jogos) {
      if (j.gc === null || !((j.casa === a && j.fora === b) || (j.casa === b && j.fora === a))) continue;
      const ga = j.casa === a ? j.gc : j.gf, gb = j.casa === a ? j.gf : j.gc;
      if (ga > gb) pa += 3; else if (gb > ga) pb += 3; else { pa++; pb++; }
    }
    if (pb > pa) { out[i] = b; out[i + 1] = a; } else if (pa === pb) avisos.push(`${rotulo}: ${a} e ${b} empatados na posição ${i + 1} sem critério que os separe`);
  }
  return out;
}
const porChave = (jogos, k) => { const m = new Map(); for (const j of jogos) { if (!m.has(j[k])) m.set(j[k], []); m.get(j[k]).push(j); } return m; };
const clubesDe = jogos => [...new Set(jogos.flatMap(j => [j.casa, j.fora]))];
// Vencedor de um confronto: placar agregado e, no empate, os pênaltis. null se não decide.
export function vencedor(jogos) {
  const a = jogos[0].casa, b = jogos[0].fora; let ga = 0, gb = 0, pa = 0, pb = 0;
  for (const j of jogos) { if (j.gc === null) return null; if (j.casa === a) { ga += j.gc; gb += j.gf; pa += j.pc; pb += j.pf; } else { gb += j.gc; ga += j.gf; pb += j.pc; pa += j.pf; } }
  return ga > gb ? a : gb > ga ? b : pa > pb ? a : pb > pa ? b : null;
}
const fasesPorData = jogos => [...porChave(jogos, 'familia')].map(([letra, js]) => ({ letra, jogos: js, inicio: js.map(j => j.data).sort()[0], confrontos: [...porChave(js, 'grupo').entries()] })).sort((a, b) => (a.inicio < b.inicio ? -1 : 1));

// ------------------------------------------------------------------ colocação geral das séries
//
// `regra` existe para a conferência das alternativas; o padrão é o que fecha com o publicado.
//   c38:   como ordenar do 3º ao 8º da Série C. 'geral' (padrão): os dois vices dos
//          quadrangulares e depois os outros quatro, cada bloco pela campanha em todas as
//          fases. 'quadrangular': mesmos blocos, pela campanha só nos quadrangulares.
//          'posicao': 3º-4º vices, 5º-6º terceiros, 7º-8º quartos de cada quadrangular.
//   c2021: do 9º ao 20º na Série C de 2021 (dois grupos de 10). 'posicao' (padrão): 5º contra
//          5º, 6º contra 6º…; 'geral': os doze juntos pela campanha.
//   dBanda: dentro de cada fase do mata-mata da Série D. 'geral' (padrão): campanha em todas
//          as fases (sem a preliminar de 2021); 'grupos': só a campanha na fase de grupos.

export function serieAB(jogos, { forcados = [], rotulo = '', avisos = [] } = {}) {
  const T = campanha(jogos);
  return ordenar([...T.keys()], T, { jogos, forcados, rotulo, avisos });
}

export function serieC(jogos, { regra = {}, rotulo = '', avisos = [] } = {}) {
  const fases = fasesPorData(jogos), primeira = fases.filter(f => f.jogos.length >= 90), quads = fases.filter(f => f.jogos.length === 12), final = fases.find(f => f.jogos.length === 2);
  if (!primeira.length || quads.length !== 2 || !final) throw new Error(`${rotulo}: fases da Série C fora do esperado (${fases.map(f => `${f.letra}:${f.jogos.length}`).join(' ')})`);
  const geral = campanha(jogos), T1 = campanha(primeira.flatMap(f => f.jogos)), Tq = campanha(quads.flatMap(f => f.jogos));
  const campeao = vencedor(final.jogos);
  if (!campeao) throw new Error(`${rotulo}: final da Série C sem vencedor nos dados`);
  const vice = clubesDe(final.jogos).find(x => x !== campeao);
  const ordemDoQuad = quads.map(q => ordenar(clubesDe(q.jogos), campanha(q.jogos), { jogos: q.jogos, rotulo, avisos }));
  const uso = regra.c38 === 'quadrangular' ? Tq : geral, o = ids => ordenar(ids, uso, { rotulo: `${rotulo} (3º ao 8º)`, avisos });
  const meio = regra.c38 === 'posicao' ? [1, 2, 3].flatMap(p => o(ordemDoQuad.map(q => q[p])))
    : [...o(ordemDoQuad.map(q => q[1])), ...o(ordemDoQuad.flatMap(q => q.slice(2)))];
  const nosQuads = new Set(ordemDoQuad.flat());
  let resto;
  if (primeira.length === 1) resto = ordenar(clubesDe(primeira[0].jogos).filter(x => !nosQuads.has(x)), T1, { jogos: primeira[0].jogos, rotulo, avisos });
  else {
    const porGrupo = primeira.map(f => ordenar(clubesDe(f.jogos), campanha(f.jogos), { jogos: f.jogos, rotulo, avisos }).filter(x => !nosQuads.has(x)));
    resto = regra.c2021 === 'geral' ? ordenar(porGrupo.flat(), T1, { rotulo, avisos }) : porGrupo[0].flatMap((_, p) => ordenar(porGrupo.map(g => g[p]), T1, { rotulo, avisos }));
  }
  return [campeao, vice, ...meio, ...resto];
}

// Devolve { ordem, preliminar }: a colocação geral de quem jogou a fase de grupos e, à parte,
// quem caiu antes dela (2021).
export function serieD(jogos, { ano, regra = {}, decididos = {}, rotulo = '', avisos = [] } = {}) {
  const fases = fasesPorData(jogos), iG = fases.findIndex(f => f.jogos.length >= 400);
  if (iG < 0) throw new Error(`${rotulo}: fase de grupos da Série D não encontrada`);
  const grupos = fases[iG], mata = fases.slice(iG + 1), antes = fases.slice(0, iG).flatMap(f => f.jogos);
  const Tg = campanha(grupos.jogos), geral = campanha(jogos.filter(j => !antes.includes(j)));
  const uso = regra.dBanda === 'grupos' ? Tg : geral, o = (ids, r) => ordenar(ids, uso, { rotulo: `${rotulo} (${r})`, avisos });
  const quemVenceu = ([g, js]) => { const v = vencedor(js) ?? decididos[`D|${ano}|${g}`]; if (!v) throw new Error(`${rotulo}: confronto ${g} sem vencedor nos dados`); return v; };
  const naFase = mata.map(f => new Set(clubesDe(f.jogos)));
  const fim = mata[mata.length - 1];
  const campeao = quemVenceu(fim.confrontos[0]), vice = clubesDe(fim.jogos).find(x => x !== campeao);
  const ordem = [campeao, vice], usados = new Set(ordem), entra = (ids, r) => { const b = o(ids, r); ordem.push(...b); b.forEach(x => usados.add(x)); };
  let ate = mata.length - 2; // última fase ainda por classificar
  if (mata[ate].confrontos.length === 4 && naFase[ate].size === 8 && naFase[ate + 1].size === 2) {
    // 2026: a fase antes da final junta as duas semifinais e os dois confrontos do playoff de
    // acesso (os perdedores das quartas). Semifinal é o confronto que tem um finalista.
    const semis = mata[ate].confrontos.filter(([, js]) => clubesDe(js).some(x => x === campeao || x === vice)), play = mata[ate].confrontos.filter(c => !semis.includes(c));
    entra(semis.map(([, js]) => clubesDe(js).find(x => x !== campeao && x !== vice)), '3º e 4º');
    const subiu = play.map(quemVenceu);
    entra(subiu, '5º e 6º'); entra(play.map(([, js], k) => clubesDe(js).find(x => x !== subiu[k])), '7º e 8º');
    ate -= 2; // as quartas já estão todas classificadas
  }
  for (let f = ate; f >= 0; f--) entra([...naFase[f]].filter(x => !usados.has(x) && !naFase[f + 1].has(x)), `caiu na fase ${mata[f].letra}`);
  const foraNosGrupos = clubesDe(grupos.jogos).filter(x => !usados.has(x));
  ordem.push(...ordenar(foraNosGrupos, Tg, { rotulo: `${rotulo} (grupos)`, avisos: [] })); // da 24ª em diante a escala é plana: empate aqui não muda ponto
  foraNosGrupos.forEach(x => usados.add(x));
  return { ordem, preliminar: clubesDe(antes).filter(x => !usados.has(x)) };
}

// Copa do Brasil: { id: fase em que caiu | 'titulo' | 'finalista' (final ainda sem resultado) }.
export function copaDoBrasil(jogos, { ano, rotulo = '' } = {}) {
  const formato = ano >= 2026 ? FASES_DA_COPA.de2026 : FASES_DA_COPA.ate2025;
  const confrontos = [...porChave(jogos, 'numero')].sort((a, b) => a[0] - b[0]);
  if (confrontos.length !== formato.reduce((s, f) => s + f[1], 0)) throw new Error(`${rotulo}: ${confrontos.length} confrontos na Copa do Brasil, o formato pede ${formato.reduce((s, f) => s + f[1], 0)}`);
  const faseDoConfronto = []; for (const [fase, n] of formato) for (let k = 0; k < n; k++) faseDoConfronto.push(fase);
  const ultimo = new Map();
  confrontos.forEach(([, js], k) => { for (const id of clubesDe(js)) ultimo.set(id, k); });
  const out = {}, final = confrontos[confrontos.length - 1][1], campeao = vencedor(final);
  for (const [id, k] of ultimo) out[id] = faseDoConfronto[k] !== 'final' ? faseDoConfronto[k] : campeao === null ? 'finalista' : campeao === id ? 'titulo' : 'final';
  return out;
}

// ------------------------------------------------------------------ pontos de cada clube

const pontosDaCopa = (fase, ano) => (fase === 'finalista' ? (ano >= 2026 ? RNC.copa : COPA_ATE_2025).final : (ano >= 2026 ? RNC.copa : COPA_ATE_2025)[fase]);

// ler(comp, ano) → jogos normalizados. Devolve os clubes (um por grupo de ids) com o que
// fizeram em cada ano, os avisos e as pendências (final ainda não jogada).
export function reconstruir(ler = lerDoRepositorio, { regra = {}, manual = MANUAL, anos = ANOS } = {}) {
  const avisos = [], pendencias = [], nomes = {}, casas = {}, feito = {};
  const visto = js => { for (const j of js) { if (!j.trocado) { (nomes[j.casa] = nomes[j.casa] || {})[j.nomeCasa] = (nomes[j.casa][j.nomeCasa] || 0) + 1; (nomes[j.fora] = nomes[j.fora] || {})[j.nomeFora] = (nomes[j.fora][j.nomeFora] || 0) + 1; } if (j.uf) (casas[j.casa] = casas[j.casa] || {})[j.uf] = (casas[j.casa][j.uf] || 0) + 1; } };
  const anota = (id, ano, campo, valor) => { ((feito[id] = feito[id] || {})[ano] = feito[id][ano] || {})[campo] = valor; };
  for (const ano of anos) {
    for (const serie of ['A', 'B', 'C', 'D']) {
      const jogos = ler(serie, ano), rotulo = `Série ${serie} de ${ano}`; visto(jogos);
      const semPlacar = jogos.filter(j => j.gc === null).length;
      if (semPlacar) throw new Error(`${rotulo}: ${semPlacar} jogo(s) sem placar`);
      let ordem, preliminar = [];
      if (serie === 'A' || serie === 'B') ordem = serieAB(jogos, { forcados: manual.desempates[`${serie}|${ano}`] || [], rotulo, avisos });
      else if (serie === 'C') ordem = serieC(jogos, { regra, rotulo, avisos });
      else ({ ordem, preliminar } = serieD(jogos, { ano, regra, decididos: manual.decididos, rotulo, avisos }));
      ordem.forEach((id, k) => anota(id, ano, 'liga', { serie, pos: k + 1, pts: pontosDaSerie(serie, k + 1) }));
      preliminar.forEach(id => anota(id, ano, 'liga', { serie, pos: null, pts: PRELIMINAR_DA_SERIE_D }));
    }
    const jogos = ler('CB', ano); visto(jogos);
    for (const [id, fase] of Object.entries(copaDoBrasil(jogos, { ano, rotulo: `Copa do Brasil de ${ano}` }))) {
      anota(id, ano, 'copa', { fase, pts: pontosDaCopa(fase, ano) });
      if (fase === 'finalista') pendencias.push({ ano, id, oQue: 'final da Copa do Brasil ainda sem resultado', seCampeao: (ano >= 2026 ? RNC.copa : COPA_ATE_2025).titulo - pontosDaCopa(fase, ano) });
    }
  }
  // um clube por grupo de ids
  const grupoDe = {}; for (const g of manual.mesmoClube) for (const id of g) grupoDe[id] = g;
  const clubes = new Map();
  for (const id of Object.keys(feito)) {
    const ids = grupoDe[id] || [id], chave = ids[0];
    if (!clubes.has(chave)) clubes.set(chave, { ids: ids.filter(x => feito[x]), anos: {} });
    const c = clubes.get(chave);
    for (const [ano, f] of Object.entries(feito[id])) {
      const a = c.anos[ano] = c.anos[ano] || {};
      for (const campo of ['liga', 'copa']) if (f[campo]) { if (a[campo]) throw new Error(`dois ids do mesmo clube (${ids.join(', ')}) na mesma competição em ${ano}`); a[campo] = f[campo]; }
    }
  }
  const maisVisto = o => Object.entries(o || {}).sort((a, b) => b[1] - a[1])[0]?.[0] || null;
  for (const [chave, c] of clubes) {
    c.nomesNaCbf = [...new Set(c.ids.flatMap(id => Object.keys(nomes[id] || {})))];
    c.uf = manual.ufDoId[chave] || maisVisto(c.ids.reduce((s, id) => { for (const [u, n] of Object.entries(casas[id] || {})) s[u] = (s[u] || 0) + n; return s; }, {}));
    c.pontos = Object.fromEntries(anos.map(ano => [ano, (c.anos[ano]?.liga?.pts || 0) + (c.anos[ano]?.copa?.pts || 0)]));
    if (!c.uf) avisos.push(`clube ${chave} (${c.nomesNaCbf.join(' / ')}) sem estado`);
  }
  for (const p of pendencias) p.clube = [...clubes].find(([, c]) => c.ids.includes(p.id))[0];
  return { clubes, avisos, pendencias };
}

// ------------------------------------------------------------------ conferência com o publicado

const semUF = n => n.replace(/[-\s/]([A-Z]{2})$/, '');
export const chaveDoNome = n => semUF(n).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\b(clube|club|ec|fc|sc|ac|saf|esporte|futebol|de|do|da)\b/g, '').replace(/[^a-z0-9]+/g, '');
export const total2026 = p => 5 * p[2025] + 4 * p[2024] + 3 * p[2023] + 2 * p[2022] + p[2021];
const soma5 = p => p[2021] + p[2022] + p[2023] + p[2024] + p[2025];

// Casa cada linha do RNC publicado com um clube refeito e compara os totais. Devolve o
// resumo e, em cada clube casado, grava `nome`, `uf` e `rnc2026` do publicado.
export function conferir(clubes, publicado, { manual = MANUAL } = {}) {
  const livres = new Map(clubes), divergem = [], semPar = [];
  const linhas = new Map(publicado.clubes.map(r => [`${r.nome}|${r.uf}`, r]));
  const casa = (chave, r) => { const c = livres.get(chave); livres.delete(chave); linhas.delete(`${r.nome}|${r.uf}`); c.nome = r.nome; c.uf = r.uf; c.rnc2026 = r.pontos;
    const t = total2026(c.pontos), s = soma5(c.pontos);
    if (t !== r.pontos || (r.soma5 !== undefined && s !== r.soma5)) divergem.push({ clube: `${r.nome}/${r.uf}`, publicado: r.pontos, refeito: t, soma5Publicada: r.soma5, soma5Refeita: s }); };
  for (const [id, alvo] of Object.entries(manual.nomeNoRnc)) {
    const r = linhas.get(alvo);
    if (!r || !livres.has(String(id))) throw new Error(`conferência: nomeNoRnc ${id} → ${alvo} não se aplica (linha ou clube inexistente)`);
    casa(String(id), r);
  }
  for (const r of [...linhas.values()]) {
    const cand = [...livres].filter(([, c]) => c.uf === r.uf && c.nomesNaCbf.some(n => chaveDoNome(n) === chaveDoNome(r.nome)));
    if (cand.length === 1) casa(cand[0][0], r); else semPar.push({ clube: `${r.nome}/${r.uf}`, candidatos: cand.length });
  }
  const sobra = [...livres].filter(([, c]) => soma5(c.pontos) > 0).map(([chave, c]) => ({ id: chave, nomes: c.nomesNaCbf, uf: c.uf, refeito: total2026(c.pontos) }));
  return { publicados: publicado.clubes.length, casados: publicado.clubes.length - semPar.length, conferem: publicado.clubes.length - semPar.length - divergem.length, divergem, semPar, sobra };
}

// ------------------------------------------------------------------ linha de comando

function montar(regra = {}) {
  const publicado = JSON.parse(fs.readFileSync(path.join(RAIZ, 'data/2027/fontes/rnc_2026_publicado.json'), 'utf8'));
  const r = reconstruir(lerDoRepositorio, { regra });
  return { ...r, publicado, conferencia: conferir(r.clubes, publicado) };
}
const fecha = c => c.casados === c.publicados && c.conferem === c.publicados && !c.sobra.length;

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  if (process.argv.includes('--alternativas')) {
    for (const [nome, regra] of [['padrão', {}], ['Série C, 3º ao 8º pela campanha nos quadrangulares', { c38: 'quadrangular' }], ['Série C, 3º ao 8º pela posição no quadrangular', { c38: 'posicao' }],
      ['Série C de 2021, 9º ao 20º pela campanha geral', { c2021: 'geral' }], ['Série D, dentro da fase pela campanha nos grupos', { dBanda: 'grupos' }]]) {
      const { conferencia: c } = montar(regra);
      console.log(`${nome}: ${c.conferem} de ${c.publicados} conferem${c.divergem.length ? ` · divergem ${c.divergem.map(d => `${d.clube} (${d.refeito - d.publicado >= 0 ? '+' : ''}${d.refeito - d.publicado})`).join(', ')}` : ''}`);
    }
    process.exit(0);
  }
  const { clubes, avisos, pendencias, publicado, conferencia } = montar();
  console.log(`RNC 2026: ${conferencia.conferem} de ${conferencia.publicados} clubes com o total refeito igual ao publicado; ${conferencia.sobra.length} clube(s) com pontos de 2021 a 2025 fora do publicado.`);
  for (const d of conferencia.divergem) console.log(`  diverge: ${d.clube} publicado ${d.publicado} refeito ${d.refeito} (soma simples ${d.soma5Publicada} × ${d.soma5Refeita})`);
  for (const s of conferencia.semPar) console.log(`  sem par: ${s.clube} (${s.candidatos} candidatos)`);
  for (const s of conferencia.sobra) console.log(`  sobra: ${s.id} ${s.nomes.join(' / ')} (${s.uf}) ${s.refeito}`);
  for (const a of avisos) console.log(`  aviso: ${a}`);
  if (!fecha(conferencia) || avisos.length) { console.error('A reconstrução não fecha com o publicado: nada foi gravado.'); process.exit(1); }
  const resumo = a => (a ? [a.liga ? `${a.liga.serie}${a.liga.pos ?? ' preliminar'}` : null, a.copa ? `Copa ${a.copa.fase}` : null].filter(Boolean).join(' + ') : '');
  const lista = [...clubes].map(([chave, c]) => ({
    nome: c.nome || MANUAL.nomeDoId[chave] || c.nomesNaCbf[0], uf: c.uf, cbf: c.ids, noRnc2026: c.rnc2026 !== undefined,
    pontos: c.pontos, de: Object.fromEntries(ANOS.filter(a => c.anos[a]).map(a => [a, resumo(c.anos[a])])),
  })).sort((a, b) => (5 * b.pontos[2026] + 4 * b.pontos[2025] + 3 * b.pontos[2024] + 2 * b.pontos[2023] + b.pontos[2022]) - (5 * a.pontos[2026] + 4 * a.pontos[2025] + 3 * a.pontos[2024] + 2 * a.pontos[2023] + a.pontos[2022]) || a.nome.localeCompare(b.nome, 'pt'));
  const semNome = lista.filter(c => !c.noRnc2026 && !MANUAL.nomeDoId[c.cbf[0]]);
  if (semNome.length) { console.error(`Clube fora do RNC 2026 sem nome em MANUAL.nomeDoId: ${semNome.map(c => `${c.cbf[0]} ${c.nome}`).join(', ')}`); process.exit(1); }
  const nomeDe = chave => { const c = clubes.get(chave); return c.nome || MANUAL.nomeDoId[chave]; };
  const saida = {
    _obs: 'Gerado por `node scripts/fontes/ranking_ano_a_ano.mjs`; não editar. Pontos de cada clube no Ranking Nacional de Clubes da CBF, ano a ano, refeitos dos jogos de data/cbf (Séries A a D e Copa do Brasil). `pontos` é o total do ano; `de` diz de onde veio (série e colocação geral, fase da Copa do Brasil). O arquivo só é gravado quando 5·P25 + 4·P24 + 3·P23 + 2·P22 + P21 dá o total publicado para todos os clubes do RNC 2026.',
    escala: { series: RNC.base, percentuais: RNC.pct, copaDoBrasilAte2025: COPA_ATE_2025, copaDoBrasilDe2026: RNC.copa, preliminarDaSerieD2021: PRELIMINAR_DA_SERIE_D },
    conferencia: { rnc2026: { fonte: publicado.fonte, clubes: conferencia.publicados, conferem: conferencia.conferem, comPontosForaDoPublicado: conferencia.sobra.length } },
    pendencias: pendencias.map(p => ({ ano: p.ano, clube: nomeDe(p.clube), oQue: p.oQue, pontosAMaisSeCampeao: p.seCampeao })),
    clubes: lista,
  };
  const destino = path.join(RAIZ, 'data/2027/fontes/ranking_ano_a_ano.json');
  fs.writeFileSync(destino, JSON.stringify(saida, null, 1) + '\n');
  console.log(`Gravado ${path.relative(RAIZ, destino)}: ${lista.length} clubes; pendências: ${saida.pendencias.map(p => `${p.clube} (${p.oQue})`).join('; ') || 'nenhuma'}.`);
}
