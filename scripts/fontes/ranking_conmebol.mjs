// Pontos do Ranking de Clubes da Conmebol ano a ano, de 2016 a 2026, refeitos dos jogos.
//
//   node scripts/fontes/ranking_conmebol.mjs                 confere e grava data/2027/fontes/ranking_conmebol_ano_a_ano.json
//   node scripts/fontes/ranking_conmebol.mjs --alternativas  mostra quanto cada regra alternativa erra
//   node scripts/fontes/ranking_conmebol.mjs --clube "Nome"  a conta de um clube, ano a ano
//
// A Conmebol publica, por clube, o histórico, a performance dos dez anos e o total. Para
// projetar o ranking de 2028 é preciso o ano a ano: cada ano perde 10 pontos percentuais de peso
// e o ano que sai da janela vira histórico. Este script refaz as campanhas de cada clube na
// Libertadores e na Sul-Americana a partir de data/conmebol/<copa>/<ano>.json (Wikipédia em
// inglês), aplica a tabela de pontos do Manual de Clubes (engine/rankingConmebol.mjs) e confere a
// performance refeita de 2016 a 2025 com a publicada no ranking de 2026
// (fontes/ranking_conmebol_2026_oficial.json), clube a clube.
//
// Desde 18/12/2026 o ranking de 2027 refeito também é conferido com o oficial, emitido em
// 14/12/2026 (fontes/ranking_conmebol.json): total e posição, clube a clube. Só grava se fechar.
//
// A base para 2028 não parte da conta refeita, e sim do total publicado: o que foi refeito entra
// só na diferença entre um ranking e o seguinte (ver `base2028`). Um erro num ano antigo pesa
// então dois décimos do que pesaria.
//
// Não usa modelo de linguagem nem a rede. Lê, classifica, confere e grava.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { REGRA, HISTORICO, CAMPEAO_LOCAL, peso, pontosDaCampanha, historicoDaCampanha } from '../../engine/rankingConmebol.mjs';

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const ler = rel => JSON.parse(fs.readFileSync(path.join(RAIZ, rel), 'utf8'));
export const ANOS = [2016, 2017, 2018, 2019, 2020, 2021, 2022, 2023, 2024, 2025, 2026];

const PAISES = [[/argentin/i, 'ARG'], [/bolivia/i, 'BOL'], [/bra[sz]il/i, 'BRA'], [/chile/i, 'CHI'], [/colombia/i, 'COL'], [/ecuador/i, 'ECU'], [/paragua/i, 'PAR'], [/per[uú]/i, 'PER'], [/urugua/i, 'URU'], [/venezuel/i, 'VEN'], [/m[eé]xic/i, 'MEX']];
export const pais = s => { for (const [re, sg] of PAISES) if (re.test(String(s || ''))) return sg; return null; };
const semNota = s => String(s || '').replace(/\[[^\]]*\]/g, '').replace(/\s*\([^)]*\)/g, '').trim();

// ------------------------------------------------------------------ o que os jogos não dizem

// O mesmo clube com dois nomes nos jogos (mudou de nome, ou a Wikipédia abrevia de dois jeitos).
// "nome nos jogos|PAÍS" → nome que fica.
const MESMO_CLUBE = {
  'Atlético Paranaense|BRA': 'Athletico Paranaense', 'Real Garcilaso|PER': 'Cusco', 'Rionegro Águilas|COL': 'Águilas Doradas',
  'Mineros|VEN': 'Mineros de Guayana',
};

// Nome do clube na tabela oficial, quando não é o dos jogos. "nome que fica|PAÍS" → nome oficial.
const NOME_OFICIAL = {
  'Gualberto Villarroel SJ|BOL': 'GV San José', 'Club San José|BOL': 'San José', 'Club Petrolero|BOL': 'Petrolero', 'Sport Boys Warnes|BOL': 'Sport Boys', 'Club Aurora|BOL': 'Aurora',
  'Bucaramanga|COL': 'Atlético Bucaramanga', 'Independiente Santa Fe|COL': 'Santa Fe', 'Jaguares de Córdoba|COL': 'Jaguares', 'Patriotas Boyacá|COL': 'Patriotas',
  'Arsenal de Sarandí|ARG': 'Arsenal', 'Colón Santa Fe|ARG': 'Colón', 'Estudiantes de La Plata|ARG': 'Estudiantes', 'Gimnasia La Plata|ARG': 'Gimnasia y Esgrima', 'Racing Club|ARG': 'Racing',
  'Talleres de Córdoba|ARG': 'Talleres', 'Unión Santa Fe|ARG': 'Unión',
  'Puerto Cabello|VEN': 'Academia Puerto Cabello', 'Aragua FC|VEN': 'Aragua', 'Caracas FC|VEN': 'Caracas', 'Hermanos Colmenárez|VEN': 'Hermanos Colmenarez', 'Llaneros de Guanare|VEN': 'Llaneros',
  'Portuguesa FC|VEN': 'Portuguesa', 'Zamora FC|VEN': 'Zamora',
  'Defensor Sporting Club|URU': 'Defensor Sporting', 'Juventud de Las Piedras|URU': 'Juventud', 'Liverpool FC|URU': 'Liverpool', 'Racing Club|URU': 'Racing',
  'Antofagasta|CHI': 'Deportes Antofagasta', 'Everton de Viña del Mar|CHI': 'Everton',
  'Barcelona de Guayaquil|ECU': 'Barcelona',
  'Club Guaraní|PAR': 'Guaraní', 'Independiente FBC|PAR': 'Independiente', 'Club General Díaz|PAR': 'General Díaz', 'Trinidense|PAR': 'Sportivo Trinidense',
  'Deportivo Binacional|PER': 'Binacional', 'UTC Cajamarca|PER': 'UTC', 'Universitario de Deportes|PER': 'Universitario',
  'Sport|BRA': 'Sport Recife', 'Fortaleza EC|BRA': 'Fortaleza',
};

// Campeões continentais que o placar da final não dá (pênaltis, ou a final de 2016 que não foi
// jogada: o título da Sul-Americana ficou com a Chapecoense). Do ano seguinte para trás vem da
// tabela de participantes da Libertadores ("Copa Libertadores champions"); estes são os que sobram.
const CAMPEAO_MANUAL = { 'sula|2016': 'Chapecoense|BRA' };

// Campeões nacionais que a tabela de participantes da Libertadores do ano seguinte não mostra,
// porque o clube aparece lá com o título continental. ano do título → país → clubes. Os de
// 2023 a 2025 são conferidos pela performance publicada: sem eles o clube não fecha.
// Os de 2026 vêm da imprensa de cada país e foram conferidos pelo ranking de 2027 publicado.
// O Uruguai teve dois campeões em 2016 (a temporada 2015–16 e o torneio de transição). Os
// campeões mexicanos também levam o bônus, embora não joguem as copas desde 2017.
const LOCAL_MANUAL = {
  2016: { URU: ['Nacional|URU'], MEX: ['Pachuca|MEX', 'Tigres|MEX'] },
  2017: { MEX: ['Guadalajara|MEX', 'Tigres|MEX'] },
  2018: { MEX: ['Santos Laguna|MEX', 'América|MEX'] },
  2019: { MEX: ['Tigres|MEX', 'Monterrey|MEX'] },
  2020: { MEX: ['León|MEX'] },
  2021: { MEX: ['Cruz Azul|MEX', 'Atlas|MEX'] },
  2022: { MEX: ['Atlas|MEX', 'Pachuca|MEX'] },
  2023: { ECU: ['LDU Quito|ECU'], MEX: ['Tigres|MEX', 'América|MEX'] },
  2024: { BRA: ['Botafogo|BRA'], BOL: ['Bolívar|BOL'], MEX: ['América|MEX'] },
  2025: { BRA: ['Flamengo|BRA'], MEX: ['Toluca|MEX'] },
  // 2026, da imprensa de cada país. Argentina: Belgrano (Apertura) e River Plate (Clausura).
  // Colômbia: Junior (Apertura) e Santa Fe (2º semestre, final de 16/12: título tardio). Peru:
  // Alianza Lima, nos pênaltis contra o Universitario na final de 13/12. Bolívia: Always Ready,
  // campeão da liga encerrada em 13/12. México: o Cruz Azul saiu da conferência com o ranking
  // oficial de 2027, que lhe dá 50 pontos a mais do que os jogos.
  2026: { BRA: ['Flamengo|BRA'], ARG: ['Belgrano|ARG', 'River Plate|ARG'], URU: ['Peñarol|URU'], PAR: ['Olimpia|PAR'], CHI: ['Colo-Colo|CHI'],
    ECU: ['Independiente del Valle|ECU'], VEN: ['Carabobo|VEN'], COL: ['Junior|COL'], PER: ['Alianza Lima|PER'], BOL: ['Always Ready|BOL'], MEX: ['Cruz Azul|MEX'] },
};
export const CAMPEOES_2026_EM = '2026-12-17';
// Título decidido depois de o ranking do ano ser publicado: não está no total oficial de 2026 e
// entra do ranking seguinte em diante. (Junior, campeão colombiano em 16/12/2025; o ranking de
// 2026 saiu no dia 15 e deu ao Santa Fe, campeão do 1º semestre, metade dos 50 pontos. O mesmo em
// 2026: Santa Fe campeão em 16/12, o ranking de 2027 é do dia 14 e deu ao Junior a metade dele.)
const TITULO_TARDIO = { 2025: { COL: ['Junior|COL'] }, 2026: { COL: ['Santa Fe|COL'] } };

// ------------------------------------------------------------------ leitura

export const chave = (nome, p) => { const n = semNota(nome), k = `${n}|${p}`; return `${MESMO_CLUBE[k] || n}|${p}`; };

function faseDe(copa, j) {
  if (j.papel === 'preliminar' || j.papel === 'segunda') return 'previa';
  if (j.papel === 'grupos') return 'grupos';
  const s = j.secao.toLowerCase();
  if (s.includes('play-off')) return 'playoff';
  if (s.includes('round of 16')) return 'oitavas';
  if (s.includes('quarter')) return 'quartas';
  if (s.includes('semi')) return 'semi';
  if (/^finals?\b/.test(s)) return 'final';
  throw new Error(`ranking_conmebol: seção sem fase: ${copa} ${j.secao}`);
}

export function campanhas() {
  const C = {}; // ano → copa → chave → campanha
  const lido = {};
  for (const ano of ANOS) { lido[ano] = {}; for (const copa of ['lib', 'sula']) lido[ano][copa] = ler(`data/conmebol/${copa}/${ano}.json`); }
  const avisos = [];
  for (const ano of ANOS) {
    C[ano] = {};
    for (const copa of ['lib', 'sula']) {
      const D = lido[ano][copa], T = (C[ano][copa] = {});
      const de = k => (T[k] ||= { previa: false, eliminadoNaPrevia: false, grupos: false, playoff: false, oitavas: false, quartas: false, semi: false, final: false, campeao: false, v: 0, e: 0 });
      // Sul-Americana até 2020: sem grupos; vitória e empate contam das oitavas em diante
      const contaDesde = copa === 'sula' && ano <= 2020 ? new Set(['oitavas', 'quartas', 'semi', 'final']) : new Set(['grupos', 'playoff', 'oitavas', 'quartas', 'semi', 'final']);
      const finais = [];
      for (const j of D.jogos) {
        const f = faseDe(copa, j), kc = chave(j.casa, pais(j.casaPais)), kf = chave(j.fora, pais(j.foraPais)), a = de(kc), b = de(kf);
        a[f] = b[f] = true;
        if (f === 'final') finais.push(j);
        if (j.gc === null || j.gc === undefined) { avisos.push(`${ano} ${copa}: sem placar: ${j.casa} x ${j.fora} (${j.secao})`); continue; }
        if (!contaDesde.has(f)) continue;
        if (j.gc > j.gf) a.v++; else if (j.gc < j.gf) b.v++; else { a.e++; b.e++; }
      }
      // quem está na tabela de participantes e não tem jogo lido (a página da fase não foi lida,
      // como a prévia da Sul-Americana de 2016): entra pela fase de entrada
      const semPrevia = !D.jogos.some(j => j.papel === 'preliminar');
      for (const e of D.equipes) {
        const k = chave(e.clube, pais(e.pais || e.associacao)), c = de(k), ent = String(e.entrada || '').toLowerCase();
        if (semPrevia && /first|second/.test(ent)) c.previa = true;
      }
      for (const c of Object.values(T)) c.eliminadoNaPrevia = c.previa && !c.grupos && !c.oitavas;
      // campeão: o placar da final (ou das finais); empate no agregado fica para a tabela do ano seguinte
      if (finais.length && finais.every(j => j.gc !== null && j.gc !== undefined)) {
        const g = {}; for (const j of finais) { const kc = chave(j.casa, pais(j.casaPais)), kf = chave(j.fora, pais(j.foraPais)); g[kc] = (g[kc] || 0) + j.gc; g[kf] = (g[kf] || 0) + j.gf; }
        const [x, y] = Object.entries(g).sort((p, q) => q[1] - p[1]);
        if (x[1] > y[1]) T[x[0]].campeao = true;
      }
    }
  }
  // campeão pela tabela de participantes da Libertadores do ano seguinte, e o manual
  for (const ano of ANOS) for (const copa of ['lib', 'sula']) {
    const T = C[ano][copa];
    if (Object.values(T).some(c => c.campeao)) continue;
    let k = CAMPEAO_MANUAL[`${copa}|${ano}`];
    if (!k && lido[ano + 1]) {
      const re = copa === 'lib' ? /copa libertadores (and .*)?champions/i : /copa sudamericana (and .*)?champions/i;
      const e = lido[ano + 1].lib.equipes.find(x => re.test(x.metodo || '') && String(x.metodo).includes(String(ano)));
      if (e) k = chave(e.clube, pais(e.pais || e.associacao));
    }
    if (!k) { avisos.push(`${ano} ${copa}: campeão não identificado`); continue; }
    if (!T[k]) throw new Error(`ranking_conmebol: campeão ${k} de ${copa} ${ano} sem campanha`);
    T[k].campeao = T[k].final = T[k].semi = true;
    if (copa === 'sula' && ano === 2016) { const vice = Object.entries(T).filter(([x, c]) => c.final && x !== k); for (const [, c] of vice) c.final = true; }
  }
  return { C, lido, avisos };
}

// Campeões nacionais de cada ano: da tabela de participantes da Libertadores do ano seguinte,
// pelo método de classificação ("2024 Liga Profesional de Fútbol champions"). Copa nacional não
// conta. `copaDaLiga`: se as copas da liga argentina contam como título nacional.
// O ano do título é o que o texto diz ("2016 Apertura champions" na tabela de 2018 é de 2016); numa
// temporada de dois anos ("2018–19 Superliga") vale o ano em que ela termina.
const NAO_E_LIGA = /copa (argentina|do brasil|chile|colombia|ecuador|bolivia|venezuela|paraguay|libertadores|sudamericana|bicentenario)|supercopa|trofeo|recopa/i;
export function campeoesLocais(lido, { copaDaLiga = false, tardios = true } = {}) {
  const L = Object.fromEntries(ANOS.map(a => [a, {}])); // ano do título → país → Set de chaves
  for (const ano of ANOS) {
    const prox = lido[ano + 1];
    if (prox) for (const e of prox.lib.equipes) {
      const m = String(e.metodo || '').replace(/\[[^\]]*\]/g, '');
      if (!/champions/i.test(m) || /runner|not qualified|best team/i.test(m)) continue;
      const p = pais(e.pais || e.associacao);
      // um método pode trazer dois títulos: "2019 Copa Libertadores and 2019 Campeonato Brasileiro Série A champions"
      for (const parte of m.split(/\s+and\s+/i)) {
        if (NAO_E_LIGA.test(parte) || (!copaDaLiga && /copa de la (super)?liga/i.test(parte))) continue;
        const y = /(\d{4})(?:[–-](\d{2}))?/.exec(parte), doTitulo = y ? (y[2] ? Number(y[1].slice(0, 2) + y[2]) : Number(y[1])) : ano;
        if (L[doTitulo]) (L[doTitulo][p] ||= new Set()).add(chave(e.clube, p));
      }
    }
  }
  for (const [ano, porPais] of Object.entries(LOCAL_MANUAL)) for (const [p, ks] of Object.entries(porPais)) for (const k of ks) (L[ano][p] ||= new Set()).add(k);
  // o título tardio divide os pontos do ano com os outros campeões, mas só entra do ranking seguinte em diante
  const tardio = {};
  for (const [ano, porPais] of Object.entries(TITULO_TARDIO)) for (const [p, ks] of Object.entries(porPais)) for (const k of ks) { (L[ano][p] ||= new Set()).add(k); (tardio[ano] ||= new Set()).add(k); }
  return { L, tardio: tardios ? tardio : {} };
}

// Pontos brutos (a 100%) e de histórico de cada clube em cada ano.
export function anoAAno(opc = {}) {
  const { C, lido, avisos } = campanhas(), { L, tardio } = campeoesLocais(lido, opc), clubes = {};
  const de = k => (clubes[k] ||= { chave: k, nome: k.split('|')[0], pais: k.split('|')[1], anos: {} });
  const regra = opc.regra || pontosDaCampanha;
  for (const ano of ANOS) {
    for (const copa of ['lib', 'sula']) for (const [k, c] of Object.entries(C[ano][copa])) {
      const a = (de(k).anos[ano] ||= { lib: 0, sula: 0, local: 0, hist: 0 });
      a[copa] += regra(copa, c, ano); a.hist += historicoDaCampanha(copa, c);
      (a.campanha ||= {})[copa] = c;
    }
    for (const ks of Object.values(L[ano])) for (const k of ks) { const a = (de(k).anos[ano] ||= { lib: 0, sula: 0, local: 0, hist: 0 }); a[tardio[ano]?.has(k) ? 'tardio' : 'local'] = (a[tardio[ano]?.has(k) ? 'tardio' : 'local'] || 0) + CAMPEAO_LOCAL / ks.size; }
  }
  return { clubes, locais: L, avisos };
}

// `bruto`: o que o ranking de 2026 contou do ano. O título tardio fica à parte.
const bruto = a => (a ? a.lib + a.sula + a.local : 0), tardioDe = a => a?.tardio || 0;
export const performance = (c, anoDoRanking) => Object.entries(c.anos).reduce((s, [ano, a]) => s + peso(Number(ano), anoDoRanking) * bruto(a), 0);

// Liga a tabela oficial aos clubes dos jogos: pelo nome sem acento e sem "club", "fc", e a lista a mão.
const norm = s => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\([^)]*\)/g, ' ').replace(/\b(club|fc|f\.c\.|ec|cd)\b/g, ' ').replace(/[^a-z0-9]+/g, ' ').trim();
export function ligarOficial(oficial, clubes) {
  const porNorma = new Map(Object.values(clubes).map(c => [`${norm(c.nome)}|${c.pais}`, c.chave]));
  const linhas = oficial.clubes.map(([pos, nome, paisNome, historico, perf, total]) => {
    const p = pais(paisNome), semCidade = nome.replace(/\s*\((Montevideo|Asunción|Venezuela|Ecuador|Bolivia)\)/, '');
    const manual = NOME_OFICIAL[`${semCidade}|${p}`] || NOME_OFICIAL[`${nome}|${p}`];
    const k = manual ? `${manual}|${p}` : porNorma.get(`${norm(semCidade)}|${p}`) || null;
    return { pos, nome, pais: p, historico, performance: perf, total, chave: k && clubes[k] ? k : null };
  });
  return linhas;
}

// ------------------------------------------------------------------ a base de 2028
//
// Do total publicado no ranking de 2026 (histórico até 2015, performance de 2016 a 2025) ao que
// cada clube leva para o ranking de 2028 antes de a temporada de 2027 começar:
//   histórico de 2028  = histórico de 2026 + o que 2016 e 2017 valem como histórico
//   performance de 2028 (sem 2027) = 2018 a 2026, com 2026 a 90% e 2018 a 10%
// Escrito como diferença sobre o publicado: 2016 sai (valia 10%), 2017 sai (valia 20%), cada ano
// de 2018 a 2025 perde 20 pontos percentuais e 2026 entra a 90%.
export function base2028(c, oficial) {
  const A = ano => bruto(c?.anos[ano]), H = ano => c?.anos[ano]?.hist || 0;
  let delta = H(2016) + H(2017) - 0.1 * A(2016) - 0.2 * A(2017) + 0.9 * A(2026);
  for (let ano = 2018; ano <= 2025; ano++) delta -= 0.2 * A(ano);
  // o título tardio não está no total publicado: entra inteiro, com o peso que o ano tem em 2028
  for (const [ano, a] of Object.entries(c?.anos || {})) delta += peso(Number(ano), 2028) * tardioDe(a);
  return (oficial ? oficial.total : 0) + delta;
}
// O mesmo para o ranking de 2027, que a Conmebol emitiu em 14/12/2026. O título tardio de 2026
// (Santa Fe, 16/12) não está nele: entra do ranking de 2028 em diante.
export function total2027(c, oficial) {
  const A = ano => bruto(c?.anos[ano]), H = ano => c?.anos[ano]?.hist || 0;
  let delta = H(2016) - 0.1 * A(2016) + A(2026);
  for (let ano = 2017; ano <= 2025; ano++) delta -= 0.1 * A(ano);
  for (const [ano, a] of Object.entries(c?.anos || {})) if (Number(ano) < 2026) delta += peso(Number(ano), 2027) * tardioDe(a);
  return (oficial ? oficial.total : 0) + delta;
}

// ------------------------------------------------------------------ conferência e gravação

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const oficial = ler('data/2027/fontes/ranking_conmebol_2026_oficial.json');
  const r1 = x => Math.round(x * 10) / 10;
  const conferir = opc => {
    const { clubes, avisos, locais } = anoAAno(opc), linhas = ligarOficial(oficial, clubes), usados = new Set(linhas.map(l => l.chave).filter(Boolean));
    const dif = linhas.map(l => ({ ...l, refeito: l.chave ? r1(performance(clubes[l.chave], 2026)) : 0 })).map(l => ({ ...l, d: r1(l.refeito - l.performance) }));
    const semLinha = Object.values(clubes).filter(c => !usados.has(c.chave) && performance(c, 2026) > 0.05);
    return { clubes, avisos, locais, linhas: dif, semLinha, erradas: dif.filter(l => Math.abs(l.d) > 0.05) };
  };
  if (process.argv.includes('--alternativas')) {
    const variantes = {
      'regra do motor': {},
      'copa da liga argentina conta como título': { copaDaLiga: true },
      'Libertadores: 25 só a quem cai na prévia': { regra: (copa, c) => pontosDaCampanha(copa, c) - (copa === 'lib' && c.previa && !c.eliminadoNaPrevia ? REGRA.lib.previa : 0) },
      'Sul-Americana: playoff e oitavas valem 60 cada': { regra: (copa, c) => pontosDaCampanha(copa, c) + (copa === 'sula' && c.playoff && c.oitavas ? REGRA.sula.oitavas : 0) },
      'Sul-Americana: 15 só a quem cai na prévia': { regra: (copa, c) => pontosDaCampanha(copa, c) - (copa === 'sula' && c.previa && (c.grupos || c.oitavas) ? REGRA.sula.previa : 0) },
    };
    for (const [nome, opc] of Object.entries(variantes)) { const r = conferir(opc); console.log(`${nome}: ${r.erradas.length} de ${r.linhas.length} clubes não fecham; soma dos erros ${r1(r.erradas.reduce((s, l) => s + Math.abs(l.d), 0))}`); }
    process.exit(0);
  }
  const R = conferir({});
  const qual = process.argv.indexOf('--clube');
  if (qual > 0) {
    const alvo = process.argv[qual + 1], c = Object.values(R.clubes).filter(x => x.nome.toLowerCase().includes(alvo.toLowerCase()));
    for (const x of c) { console.log(x.chave); for (const [ano, a] of Object.entries(x.anos)) console.log(`  ${ano}: lib ${a.lib} sula ${a.sula} local ${r1(a.local)} hist ${r1(a.hist)}  ${JSON.stringify(Object.fromEntries(Object.entries(a.campanha || {}).map(([k, v]) => [k, Object.entries(v).filter(([, y]) => y).map(([z, y]) => (y === true ? z : `${z}${y}`)).join(' ')])))}`); console.log(`  performance 2026 refeita ${r1(performance(x, 2026))}; oficial ${R.linhas.find(l => l.chave === x.chave)?.performance}`); }
    process.exit(0);
  }
  for (const a of R.avisos) console.log('aviso:', a);
  console.log(`Clubes nos jogos de ${ANOS[0]} a ${ANOS[ANOS.length - 1]}: ${Object.keys(R.clubes).length}. Linhas oficiais: ${R.linhas.length}, ligadas: ${R.linhas.filter(l => l.chave).length}.`);
  const semJogo = R.linhas.filter(l => !l.chave && l.performance > 0);
  for (const l of R.erradas.sort((a, b) => Math.abs(b.d) - Math.abs(a.d)).slice(0, 60)) console.log(`  ${String(l.pos).padStart(3)} ${l.nome} (${l.pais}): oficial ${l.performance}, refeito ${l.refeito}, diferença ${l.d}`);
  if (R.semLinha.length) console.log(`Com pontos e sem linha oficial (${R.semLinha.length}): ${R.semLinha.map(c => `${c.chave} ${r1(performance(c, 2026))}`).join('; ')}`);
  if (semJogo.length) console.log(`Linha oficial com performance e sem clube nos jogos (${semJogo.length}): ${semJogo.map(l => `${l.nome} (${l.pais}) ${l.performance}`).join('; ')}`);
  console.log(`Performance de 2016 a 2025 refeita: fecha com a oficial em ${R.linhas.length - R.erradas.length} de ${R.linhas.length} clubes.`);
  if (R.erradas.length || R.semLinha.length || semJogo.length) { console.error('ranking_conmebol: a conta refeita não fecha com o ranking publicado; nada gravado'); process.exit(1); }

  // Clube que jogou em 2026 e ainda não está no ranking de 2026 entra sem linha oficial.
  const comLinha = new Set(R.linhas.map(l => l.chave).filter(Boolean));
  const novos = Object.values(R.clubes).filter(c => !comLinha.has(c.chave)).map(c => ({ pos: null, nome: c.nome, pais: c.pais, historico: 0, performance: 0, total: 0, chave: c.chave }));
  const r2 = x => Math.round(x * 100) / 100;
  const clubes = [...R.linhas, ...novos].map(l => {
    const c = l.chave ? R.clubes[l.chave] : null;
    const anos = c ? Object.fromEntries(Object.entries(c.anos).map(([ano, a]) => [ano, [r2(a.lib), r2(a.sula), r2(a.local + (a.tardio || 0)), r2(a.hist)]]).filter(([, v]) => v.some(Boolean))) : {};
    return { nome: l.nome, pais: l.pais, nosJogos: c ? c.nome : null, oficial2026: l.pos ? [l.pos, l.historico, l.performance, l.total] : null, anos, total2027: r2(total2027(c, l)), base2028: r2(base2028(c, l)) };
  });
  // posição de 2027 como a Conmebol a dá: quem empata no total (uma casa) divide a posição
  const ordem27 = [...clubes].sort((a, b) => b.total2027 - a.total2027);
  ordem27.forEach((c, i) => { const ant = ordem27[i - 1]; c.pos2027 = ant && r1(ant.total2027) === r1(c.total2027) ? ant.pos2027 : i + 1; });
  // a conferência com o ranking oficial de 2027: total e posição de todo clube
  const of27 = ler('data/2027/fontes/ranking_conmebol.json'), porNome = new Map(clubes.map(c => [`${c.nome}|${c.pais}`, c]));
  const erradas27 = of27.ranking.filter(([pos, nome, p, total]) => { const c = porNome.get(`${nome}|${p}`); return !c || Math.abs(c.total2027 - total) > 0.051 || c.pos2027 !== pos; });
  for (const [pos, nome, p, total] of erradas27) { const c = porNome.get(`${nome}|${p}`); console.log(`  2027: ${nome} (${p}): oficial ${pos}º com ${total}, refeito ${c ? `${c.pos2027}º com ${c.total2027}` : 'fora da lista'}`); }
  console.log(`Ranking de 2027 refeito: fecha com o oficial em ${of27.ranking.length - erradas27.length} de ${of27.ranking.length} clubes.`);
  if (erradas27.length || of27.ranking.length !== clubes.length) { console.error('ranking_conmebol: o ranking de 2027 refeito não fecha com o oficial; nada gravado'); process.exit(1); }
  const saida = {
    _obs: 'Gerado por `node scripts/fontes/ranking_conmebol.mjs`; não editar. Pontos de cada clube no Ranking de Clubes da Conmebol, ano a ano, refeitos dos jogos da Libertadores e da Sul-Americana (data/conmebol) com a tabela de pontos do Manual de Clubes de 2026. `anos`: [Libertadores, Sul-Americana, campeão local, o que o ano vale como histórico], a 100%. `total2027` e `pos2027` são o ranking que a Conmebol emitiu em 14/12/2026, refeito e conferido com o oficial (fontes/ranking_conmebol.json); `base2028` é o que o clube leva para o ranking de 2028 antes da temporada de 2027 (o total publicado em 2026 mais as diferenças de peso de cada ano).',
    conferido: { ranking: oficial.ano, janela: oficial.janela, clubes: R.linhas.length, conferem: R.linhas.length - R.erradas.length },
    conferido2027: { publicadoEm: of27.publicadoEm, clubes: of27.ranking.length, conferem: of27.ranking.length - erradas27.length },
    campeoesLocais2026: { lidoEm: CAMPEOES_2026_EM },
    colunas: { oficial2026: ['pos', 'historico', 'performance', 'total'], anos: ['lib', 'sula', 'local', 'hist'] },
    clubes,
  };
  let texto = JSON.stringify(saida, null, 1);
  texto = texto.replace(/\[\n\s+([-\d.]+),\n\s+([-\d.]+),\n\s+([-\d.]+),\n\s+([-\d.]+)\n\s+\]/g, '[$1, $2, $3, $4]');
  fs.writeFileSync(path.join(RAIZ, 'data/2027/fontes/ranking_conmebol_ano_a_ano.json'), texto + '\n');
  console.log(`Gravado: ${clubes.length} clubes. Os dez primeiros de 2027, refeitos: ${ordem27.slice(0, 10).map(c => `${c.nome} ${c.total2027}`).join('; ')}`);
}
