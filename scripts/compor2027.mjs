// Composição de 2027: quem joga cada série e de onde cada clube vem.
//
//   node scripts/compor2027.mjs            grava data/2027/clubes.json e competicoes.json
//   node scripts/compor2027.mjs --conferir só mostra as três séries, sem gravar
//
// Tudo sai dos jogos de 2026 da API da CBF (data/cbf/), sem lista digitada: a tabela final
// de cada série, o playoff da B, os quadrangulares da C e o mata-mata da D dizem quem subiu e
// quem caiu. O que NÃO sai dos jogos fica em MANUAL, com a fonte. A situação de cada clube
// (série, se ficou, subiu ou caiu, campanha de 2026, estado, G12) é o que a regra da força
// de partida lê (engine/forca.mjs).
//
// Nomes: o nome de exibição é o do app de 2026 e do Paulistão (sufixo de UF nos homônimos:
// Atlético-MG, Botafogo-SP). A tabela NOMES liga o id da CBF ao nome; clube paulista sem id
// da CBF entra pelo próprio nome.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { carregarBrasil, normNome } from '../eval/lib/dados.mjs';
import { carregarContinentais } from '../eval/lib/continentais.mjs';
import { chaveDe } from '../engine/ano2028.mjs';
import { chancesDoModelo, PAISES as PAISES_DO_TITULO } from './fontes/campeoes_nacionais.mjs';
import { campanhas } from './fontes/ranking_conmebol.mjs';
import { pontosMundialDaCampanha, faseMundial } from '../engine/rankingConmebol.mjs';

export const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const ler = rel => JSON.parse(fs.readFileSync(path.join(RAIZ, rel), 'utf8'));

// id raiz da CBF → nome de exibição, para os 64 clubes das Séries A, B e C de 2027.
export const NOMES = {
  20016: 'Flamengo', 20002: 'Palmeiras', 20021: 'Cruzeiro', 20014: 'Fluminense', 20006: 'Bahia', 20052: 'Athletico-PR', 20008: 'Santos', 20007: 'Red Bull Bragantino',
  20012: 'Vasco', 20003: 'Atlético-MG', 20005: 'São Paulo', 20001: 'Corinthians', 20025: 'Coritiba', 20018: 'Vitória', 20013: 'Grêmio', 20385: 'Mirassol',
  31514: 'Novorizontino', 20027: 'Juventude', 20079: 'Vila Nova', 20048: 'Fortaleza',
  20004: 'Botafogo', 20011: 'Internacional', 20022: 'Remo', 20086: 'Chapecoense', 20019: 'Criciúma', 20093: 'Atlético-GO', 20032: 'CRB', 20028: 'Goiás', 20010: 'Sport',
  20106: 'Operário-PR', 31790: 'São Bernardo', 56654: 'Botafogo-SP', 59896: 'Athletic', 20800: 'Cuiabá', 20023: 'Náutico', 20031: 'Ceará',
  21918: 'Maringá', 20038: 'Ferroviária', 20039: 'Santa Cruz', 20107: 'Inter de Limeira',
  20063: 'Botafogo-PB', 20233: 'Brusque', 35322: 'Floresta', 20017: 'Paysandu', 20379: 'Ypiranga-RS', 20024: 'Guarani', 20040: 'Figueirense', 20043: 'Maranhão',
  57591: 'Amazonas', 20062: 'Caxias', 20281: 'Ituano', 20065: 'Volta Redonda', 40387: 'Barra-SC', 20164: 'Anápolis',
  20058: 'Avaí', 20069: 'Londrina', 20047: 'América-MG', 20037: 'Ponte Preta',
  20098: 'Gama', 20108: 'ASA', 20042: 'ABC', 20087: 'Uberlândia', 20101: 'Goiatuba', 20050: 'Nacional-AM'
};

export const MANUAL = {
  // Playoff de acesso da Série D de 2026, confronto F03: São José-RS 0 × 0 e 1 × 1 Goiatuba.
  // O agregado empata e a API não traz os pênaltis; a CBF lista o Goiatuba entre os seis que
  // subiram. https://www.cbf.com.br/futebol-brasileiro/noticias/campeonato-brasileiro-serie-c/a/titulo-do-maringa-encerra-ultima-serie-c-com-20-clubes
  'D|GRUPO F03': '20101',
  // O app de 2026 chama o mesmo clube de dois jeitos em telas diferentes. Nome no app de 2026
  // (filas e ordens da base de 2028) | UF → nome usado aqui (o das séries nacionais e da Série D projetada).
  apelidos: { 'Barra|SC': 'Barra-SC', 'Ypiranga|RS': 'Ypiranga-RS', 'Rio Branco|AC': 'Rio Branco-AC', 'Potiguar|RN': 'Potiguar de Mossoró', 'União|TO': 'União Araguainense',
    // no Ranking Nacional de Clubes da CBF
    'Rio Branco VN|ES': 'Rio Branco de Venda Nova', 'Nacional|PB': 'Nacional de Patos',
    // o Barcelona de Ilhéus é o Feira Forte desde novembro de 2026 (o mesmo id na CBF, 57800)
    'Barcelona-BA|BA': 'Feira Forte' },
  // Clube que o nome não liga ao id da CBF: na API de 2026 o GAS é "Sampaio", o ABECAT é
  // "AGRO ESPORTE SAF" (Ouvidor-GO) e o São Joseense é "Sãojoseense". Chave: nome daqui | UF.
  idsCbf: { 'GAS|RR': '20353', 'ABECAT|GO': '63665', 'São Joseense|PR': '54488',
    // estaduais simulados (14/12/2026, noite): os dois Democratas de Minas
    'Democrata SL|MG': '20393' }
};

// Tabela de uma fase de liga: pontos, vitórias, saldo, gols pró. Devolve os ids em ordem.
function tabela(jogos) {
  const t = {};
  for (const g of jogos) for (const [c, gp, gs] of [[g.casa, g.gc, g.gf], [g.fora, g.gf, g.gc]]) {
    const x = (t[c] ||= { id: c, P: 0, V: 0, SG: 0, GP: 0 });
    x.GP += gp; x.SG += gp - gs;
    if (gp > gs) { x.P += 3; x.V++; } else if (gp === gs) x.P++;
  }
  return Object.values(t).sort((a, b) => b.P - a.P || b.V - a.V || b.SG - a.SG || b.GP - a.GP);
}
const empatados = (a, b) => a.P === b.P && a.V === b.V && a.SG === b.SG && a.GP === b.GP;
// A divisa entre quem fica e quem sai não pode estar empatada nos quatro critérios: aí a
// tabela calculada aqui não bastaria para decidir.
const corte = (t, k, rotulo) => { if (empatados(t[k - 1], t[k])) throw new Error(`compor: empate nos quatro critérios na divisa ${rotulo}`); };

// Vencedor de um confronto em ida e volta: agregado e, no empate, os pênaltis do último jogo.
function vencedor(jogos, chave) {
  const [a, b] = [jogos[0].casa, jogos[0].fora], gols = { [a]: 0, [b]: 0 };
  for (const g of jogos) { gols[g.casa] += g.gc; gols[g.fora] += g.gf; }
  if (gols[a] !== gols[b]) return gols[a] > gols[b] ? a : b;
  const u = [...jogos].sort((x, y) => x.data.localeCompare(y.data)).at(-1);
  if (u.penC !== u.penF && (u.penC || u.penF)) return u.penC > u.penF ? u.casa : u.fora;
  if (MANUAL[chave]) return MANUAL[chave];
  throw new Error(`compor: confronto ${chave} empatado e sem pênaltis; ponha o vencedor em MANUAL com a fonte`);
}

export function composicao() {
  const B = carregarBrasil(), j26 = B.jogos.filter(g => g.ano === 2026);
  const de = (comp, grupo) => j26.filter(g => g.comp === comp && (grupo instanceof RegExp ? grupo.test(g.grupo) : g.grupo === grupo));
  const porGrupo = js => Object.values(js.reduce((m, g) => ((m[g.grupo] ||= []).push(g), m), {}));
  // Série A: 20 em pontos corridos, caem 4
  const tA = tabela(j26.filter(g => g.comp === 'A' && g.liga)); corte(tA, 16, 'Série A 16º/17º');
  // Série B: sobem 2 + os dois vencedores do playoff; caem 4
  const tB = tabela(j26.filter(g => g.comp === 'B' && g.liga)); corte(tB, 2, 'Série B 2º/3º'); corte(tB, 6, 'Série B 6º/7º'); corte(tB, 16, 'Série B 16º/17º');
  const po = de('B', 'PLAYOFF DE ACESSO'), pares = {};
  for (const g of po) (pares[[g.casa, g.fora].sort().join('|')] ||= []).push(g);
  const subiuB = [tB[0].id, tB[1].id, ...Object.entries(pares).map(([k, js]) => vencedor(js, 'B|' + k))];
  // Série C: 1ª fase (GRUPO A), quadrangulares (GRUPO B e C): sobem os dois primeiros de cada; caem 2
  const tC = tabela(de('C', 'GRUPO A')); corte(tC, 18, 'Série C 18º/19º');
  const subiuC = ['GRUPO B', 'GRUPO C'].flatMap(gr => { const t = tabela(de('C', gr)); corte(t, 2, `Série C ${gr} 2º/3º`); return [t[0].id, t[1].id]; });
  // Série D: sobem os quatro vencedores das quartas (E01–E04) e os dois do playoff (F03, F04)
  const subiuD = [...porGrupo(de('D', /^GRUPO E0[1-4]$/)), ...porGrupo(de('D', /^GRUPO F0[34]$/))].map(js => vencedor(js, 'D|' + js[0].grupo));
  const ids = t => t.map(x => x.id), caiuA = ids(tA.slice(16)), caiuB = ids(tB.slice(16)), caiuC = ids(tC.slice(18));
  const series = {
    A: [...ids(tA.slice(0, 16)), ...subiuB],
    B: [...caiuA, ...ids(tB).filter(c => !subiuB.includes(c) && !caiuB.includes(c)), ...subiuC],
    C: [...caiuB, ...ids(tC).filter(c => !subiuC.includes(c) && !caiuC.includes(c)), ...subiuD]
  };
  return { B, series, tabelas: { A: tA, B: tB, C: tC }, subiu: { B: subiuB, C: subiuC, D: subiuD }, caiu: { A: caiuA, B: caiuB, C: caiuC } };
}

const NIVEL = { A: 0, B: 1, C: 2, D: 3, N: 4 };
const tipoDe = (ant, div) => (div === 'N' ? null : ant === 'N' ? 'novo' : NIVEL[ant] < NIVEL[div] ? 'caiu' : NIVEL[ant] > NIVEL[div] ? 'subiu' : 'ficou');

// ------------------------------------------------------------------ estaduais de 2027
//
// O resultado real de cada estadual de 2027 entra por cima da premissa "repete 2026". O
// arquivo é data/2027/fontes/estaduais_2027.json, preenchido à mão a cada momento do
// calendário (roteiro em docs/ESTADUAIS_2027.md). Quatro situações por estado:
//   repete2026     nada se sabe de 2027: valem a fila e a ordem de 2026
//   participantes  sabe-se quem joga a 1ª divisão de 2027: a ordem de 2026 fica só com eles,
//                  e os outros participantes entram no fim
//   em_andamento   classificação parcial no dia da conferência (quem já caiu está na posição
//                  final; quem segue vivo, na ordem do momento) e a fila que ela daria
//   encerrado      classificação final e fila da federação para a Série D de 2028
// São Paulo não tem `estadual` nem `filaSerieD` aqui: o Paulistão é simulado e o resultado
// dele entra por data/2027/resultados.json. Copas estaduais e regionais entram quando acabam.
// Nada é adivinhado: nome desconhecido, estado faltando ou campo fora do lugar param a composição.
// Estaduais simulados jogo a jogo além do Paulistão (os três primeiros desde 14/12/2026, noite; os seis
// seguintes desde 15/12/2026): a competição e o estado.
export const ESTADUAIS_SIMULADOS = { CARIOCA: 'RJ', MINEIRO: 'MG', GAUCHO: 'RS', PARANAENSE: 'PR', CATARINENSE: 'SC', PERNAMBUCANO: 'PE', BAIANO: 'BA', CEARENSE: 'CE', GOIANO: 'GO' };
export const SITUACOES_DO_ESTADUAL = ['repete2026', 'participantes', 'em_andamento', 'encerrado'];
// Desde 14/12/2026 (eval/estaduais_atalho.mjs) a visão de 2028 não repete 2026: nos estados em
// repete2026 e em participantes, o motor sorteia a classificação de 2027 a cada temporada a
// partir da ordem daqui e monta a fila da Série D pelo MOLDE de 2026 (de onde saiu cada lugar:
// 'e' = da classificação do estadual, ou o nome da copa estadual que deu o lugar). Copas ainda
// não decididas em 2027 são sorteadas também. Na fila escrita à mão (em_andamento, encerrado),
// o lugar de uma copa que ainda não acabou entra como "@<nome da copa>".
const COPAS_DA_FILA = [[/Copa Paulista/, 'Copa Paulista'], [/Copa Rio\b/, 'Copa Rio'], [/Copa FGF/, 'Copa FGF'], [/Copa Santa Catarina/, 'Copa Santa Catarina'], [/Copa do Governador/, 'Copa do Governador'], [/Copa ES\b/, 'Copa ES']];
export function moldeDaFila(comoEm2026, fila) {
  const molde = {};
  for (const [uf, f] of Object.entries(fila)) {
    const como = comoEm2026[uf] || [];
    if (como.length !== f.length) throw new Error(`compor: a fila da Série D de ${uf} tem ${f.length} lugares e comoEm2026 explica ${como.length}`);
    molde[uf] = como.map(x => {
      // a primeira copa citada (o texto às vezes compara com outra: "mesma regra da Copa Paulista")
      const c = COPAS_DA_FILA.map(([re, nome]) => [x.via.search(re), nome]).filter(([i]) => i >= 0).sort((a, b) => a[0] - b[0])[0];
      if (c) return c[1];
      if (/Copa (?!do Brasil)/.test(x.via)) throw new Error(`compor: ${uf}, "${x.via}": copa sem nome conhecido em COPAS_DA_FILA`);
      return 'e';
    });
  }
  return molde;
}
const DATA = /^\d{4}-\d{2}-\d{2}$/;
const UFS_27 = ['AC', 'AL', 'AM', 'AP', 'BA', 'CE', 'DF', 'ES', 'GO', 'MA', 'MG', 'MS', 'MT', 'PA', 'PB', 'PE', 'PI', 'PR', 'RJ', 'RN', 'RO', 'RR', 'RS', 'SC', 'SE', 'SP', 'TO'];
export function aplicarEstaduais2027(base, est, conhece) {
  const erro = m => { throw new Error(`estaduais de 2027: ${m}`); };
  const lista = (v, onde) => { if (!Array.isArray(v) || !v.length || v.some(x => typeof x !== 'string' || !x.trim())) erro(`${onde} tem de ser uma lista de nomes`); if (new Set(v).size !== v.length) erro(`${onde} repete um clube`); return v; };
  const comFonte = (e, onde) => { if (!Array.isArray(e.fontes) || !e.fontes.length || e.fontes.some(f => !/^https?:\/\//.test(f))) erro(`${onde} sem fonte (endereço da página de onde saiu)`); if (!/^\d{4}-\d{2}-\d{2}$/.test(e.conferidoEm || '')) erro(`${onde} sem a data da conferência (conferidoEm, AAAA-MM-DD)`); };
  if (!est || typeof est.estados !== 'object') erro('falta o bloco `estados`');
  const ufs = Object.keys(est.estados).sort();
  if (ufs.join() !== UFS_27.join()) erro(`os estados têm de ser exatamente os 27 (faltam ${UFS_27.filter(u => !ufs.includes(u)).join(', ') || 'nenhum'}; sobram ${ufs.filter(u => !UFS_27.includes(u)).join(', ') || 'nenhum'})`);
  const novo = JSON.parse(JSON.stringify(base)), porUF = {}, datas = {};
  for (const uf of UFS_27) {
    const e = est.estados[uf], U = novo.copaDoBrasil.ufs[uf], onde = `${uf}`;
    if (!SITUACOES_DO_ESTADUAL.includes(e.situacao)) erro(`${onde}: situação "${e.situacao}" não existe (use ${SITUACOES_DO_ESTADUAL.join(', ')})`);
    const novos = new Set(e.clubesNovos || []), nomeOk = (n, campo) => { if (!conhece(n, uf) && !novos.has(n)) erro(`${onde}: "${n}" (${campo}) não é um clube conhecido aqui; corrija a grafia ou liste em clubesNovos`); };
    for (const n of novos) if (conhece(n, uf)) erro(`${onde}: "${n}" está em clubesNovos mas já é conhecido`);
    if (e.situacao !== 'repete2026' || e.copas) comFonte(e, onde);
    if (uf === 'SP' && (e.situacao !== 'repete2026' || e.estadual || e.filaSerieD || e.participantes)) erro('SP: o Paulistão é simulado; aqui só entram as copas (o resultado do campeonato entra por data/2027/resultados.json)');
    if (e.situacao === 'repete2026' && (e.participantes || e.estadual || e.filaSerieD)) erro(`${onde}: com situação repete2026 não pode haver participantes, estadual nem filaSerieD`);
    // Quem está na fila de 2026 sem ter jogado o estadual de 2026 chegou por outra via (copa do
    // segundo semestre, torneio de vagas): fica onde está até o resultado de 2027 dessa via entrar.
    const daCopa = new Set(U.copas.flatMap(c => c.ordem)), noEstadualDe2026 = new Set(U.estadual.ordem), filaDe2026 = new Set(novo.serieD.fila[uf].filter(Boolean));
    const copasDoEstado = new Set([...U.copas.map(c => c.nome), ...((novo.serieD.molde || {})[uf] || []).filter(x => x !== 'e')]);
    if (e.encerramentoPrevisto !== undefined) {
      const d = e.encerramentoPrevisto, o = `${onde}: encerramentoPrevisto`;
      if (!d || typeof d !== 'object') erro(`${o} tem de ser um objeto`);
      if (d.estadual !== undefined && d.estadual !== null && !DATA.test(d.estadual)) erro(`${o}.estadual tem de ser AAAA-MM-DD`);
      for (const [nome, v] of Object.entries(d.copas || {})) { if (!copasDoEstado.has(nome)) erro(`${o}: copa "${nome}" não existe nas regras deste estado (${[...copasDoEstado].join(', ') || 'nenhuma'})`); if (!DATA.test(v)) erro(`${o}.copas["${nome}"] tem de ser AAAA-MM-DD`); }
      // a final da edição de 2026 de cada copa: estimativa da de 2027 enquanto a federação não publica a data
      for (const [nome, v] of Object.entries(d.copasEm2026 || {})) { if (!copasDoEstado.has(nome)) erro(`${o}: copa "${nome}" não existe nas regras deste estado (${[...copasDoEstado].join(', ') || 'nenhuma'})`); if (!DATA.test(v) || !v.startsWith('2026-')) erro(`${o}.copasEm2026["${nome}"] tem de ser uma data de 2026 (AAAA-MM-DD)`); }
      if (!Array.isArray(d.fontes) || !d.fontes.length || d.fontes.some(f => !/^https?:\/\//.test(f))) erro(`${o} sem fonte (fontes: endereços das páginas)`);
      if (!DATA.test(d.conferidoEm || '')) erro(`${o} sem conferidoEm (AAAA-MM-DD)`);
      datas[uf] = { estadual: d.estadual || null, teto: !!d.teto, copas: d.copas || {}, ...(d.copasEm2026 ? { copasEm2026: d.copasEm2026 } : {}), fontes: d.fontes, conferidoEm: d.conferidoEm, ...(d.obs ? { obs: d.obs } : {}) };
    }
    const outrasVias = new Map((e.outrasVias || []).map(v => { if (!v || typeof v.clube !== 'string' || typeof v.via !== 'string' || !v.via.trim()) erro(`${onde}: outrasVias pede clube e via`); return [v.clube, v.via]; }));
    if (e.situacao !== 'repete2026') {
      const part = lista(e.participantes, `${onde}: participantes`); part.forEach(n => nomeOk(n, 'participantes'));
      const dentro = new Set(part);
      if (e.situacao === 'participantes') {
        if (e.estadual || e.filaSerieD) erro(`${onde}: classificação e fila só entram com situação em_andamento ou encerrado`);
        const novosNoEstadual = part.filter(n => !U.estadual.ordem.includes(n));
        U.estadual.ordem = [...U.estadual.ordem.filter(n => dentro.has(n)), ...novosNoEstadual];
        if (novosNoEstadual.length) U.estadual.novos = novosNoEstadual; // não jogaram a 1ª divisão de 2026 (o sorteio dá a nota de "novo")
        const fila = novo.serieD.fila[uf].filter(n => n === null || dentro.has(n) || !noEstadualDe2026.has(n));
        novo.serieD.fila[uf] = [...fila, ...part.filter(n => !fila.includes(n))];
      } else {
        const ordem = lista(e.estadual && e.estadual.ordem, `${onde}: estadual.ordem`);
        if (ordem.length !== part.length || ordem.some(n => !dentro.has(n))) erro(`${onde}: a classificação tem de trazer os mesmos clubes de participantes, uma vez cada`);
        const fila = lista(e.filaSerieD, `${onde}: filaSerieD`);
        for (const n of fila) {
          if (n.startsWith('@')) { if (!copasDoEstado.has(n.slice(1))) erro(`${onde}: "${n}" na fila da Série D não é uma copa deste estado (${[...copasDoEstado].join(', ') || 'nenhuma'})`); continue; }
          nomeOk(n, 'filaSerieD');
          const porFora = (filaDe2026.has(n) && !noEstadualDe2026.has(n)) || daCopa.has(n) || (e.copas || []).some(c => (c.ordem || []).includes(n)) || outrasVias.has(n);
          if (!dentro.has(n) && !porFora) erro(`${onde}: "${n}" está na fila da Série D sem ter jogado o estadual de 2027; se a vaga vem de outra competição, diga qual em outrasVias`);
        }
        U.estadual.ordem = ordem; novo.serieD.fila[uf] = fila;
      }
    }
    for (const c of e.copas || []) {
      const alvo = U.copas.find(x => x.nome === c.nome);
      if (!copasDoEstado.has(c.nome)) erro(`${onde}: copa "${c.nome}" não existe nas regras de 2027 deste estado (${[...copasDoEstado].join(', ') || 'nenhuma'}); se a regra mudou, registre em pendencias`);
      if (c.decidida !== true) erro(`${onde}: copa "${c.nome}" só entra aqui depois de decidida`);
      lista(c.ordem, `${onde}: ordem da ${c.nome}`).forEach(n => nomeOk(n, c.nome));
      if (alvo) { alvo.ordem = c.ordem; alvo.decidida = true; alvo.de2027 = true; }
      // quem fica com o lugar da copa na fila da Série D: `paraSerieD`, ou o campeão
      const paraD = c.paraSerieD ? lista(c.paraSerieD, `${onde}: ${c.nome}, paraSerieD`) : [c.ordem[0]]; paraD.forEach(n => nomeOk(n, `${c.nome}, paraSerieD`));
      (novo.serieD.copasDecididas ||= {})[`${uf}|${c.nome}`] = paraD;
      if (uf === 'SP' && /Copa Paulista/.test(c.nome)) { const d = lista(c.paraSerieD, 'SP: Copa Paulista, paraSerieD (quem fica com a vaga da Série D)'); d.forEach(n => nomeOk(n, 'paraSerieD')); novo.serieD.copaPaulista = d; }
    }
    porUF[uf] = uf === 'SP' ? 'simulado' : e.situacao;
  }
  const regionais = {};
  for (const [nome, r] of Object.entries(est.regionais || {})) {
    const alvo = novo.copaDoBrasil.regionais.find(x => x.nome === nome);
    if (!alvo) erro(`copa regional "${nome}" não existe nas regras de 2027 (${novo.copaDoBrasil.regionais.map(x => x.nome).join(', ')}); se a regra mudou, registre em pendencias`);
    comFonte(r, nome); lista(r.ordem, `${nome}: ordem`);
    if (!Array.isArray(r.ufs) || r.ufs.length !== r.ordem.length || r.ufs.some(u => !UFS_27.includes(u))) erro(`${nome}: ufs tem de trazer o estado de cada clube da ordem`);
    r.ordem.forEach((n, k) => { if (!conhece(n, r.ufs[k]) && !(est.estados[r.ufs[k]].clubesNovos || []).includes(n)) erro(`${nome}: "${n}" (${r.ufs[k]}) não é um clube conhecido aqui`); });
    alvo.ordem = r.ordem; alvo.ufs = r.ufs; regionais[nome] = 'encerrado';
  }
  const conta = s => UFS_27.filter(u => porUF[u] === s);
  let regionaisPrevisto = null;
  if (est.regionaisPrevisto) {
    const r = est.regionaisPrevisto;
    if (!DATA.test(r.fim || '') || !Array.isArray(r.fontes) || !r.fontes.length || !DATA.test(r.conferidoEm || '')) erro('regionaisPrevisto pede fim (AAAA-MM-DD), fontes e conferidoEm');
    regionaisPrevisto = { fim: r.fim, teto: !!r.teto, fontes: r.fontes, conferidoEm: r.conferidoEm };
  }
  return { base: novo, resumo: { atualizadoEm: est.atualizadoEm || null, encerrados: conta('encerrado'), emAndamento: conta('em_andamento'), participantes: conta('participantes'), repetem2026: conta('repete2026'), regionaisEncerradas: Object.keys(regionais),
    copasDecididas: UFS_27.flatMap(u => (est.estados[u].copas || []).map(c => `${c.nome} (${u})`)), pendencias: est.pendencias || [], datas, regionaisPrevisto } };
}

export function gerar() {
  const { B, series } = composicao(), clubes = {};
  const sorteio = ler('data/2027/fontes/a1_sorteio.json'), a2 = ler('data/2027/fontes/a2_participantes.json'), tabA1 = ler('data/2027/fontes/a1_tabela.json'), tabA2 = ler('data/2027/fontes/a2_tabela.json'), tabSA = ler('data/2027/fontes/serie_a_tabela.json'), P = ler('data/2027/parametros.json');
  const registrar = (nome, id, serie, extra = {}) => {
    const ant = id ? B.divisao(id, 2026) : 'N', c = id ? B.campanha[2026]?.[id] : null, tipo = extra.tipo || tipoDe(ant, serie || 'N');
    clubes[nome] = { cbf: id || null, uf: (id && B.uf[id]) || extra.uf || null, serie, em2026: ant === 'N' ? null : { serie: ant, ...(c ? { pos: c.pos, de: c.n, ppj: +c.ppj.toFixed(4), j: c.j, p: c.p, gp: c.gp, gs: c.gs, ataque: c.ataque, defesa: c.defesa } : {}) },
      tipo, dev: tipo === 'ficou' && c ? +c.dev.toFixed(4) : 0, g12: !!(id && B.grandes.has(id)), ...(id && B.flaPal.has(id) ? { flaPal: true } : {}), ...(extra.vaga ? { vaga: true } : {}), ...(extra.premissa ? { premissa: extra.premissa } : {}) };
  };
  for (const s of ['A', 'B', 'C']) for (const id of series[s]) {
    if (!NOMES[id]) throw new Error(`compor: clube ${id} (${B.nomes[id]}) da Série ${s} sem nome em NOMES`);
    registrar(NOMES[id], id, s);
  }
  // Liga um clube ao id da CBF pelo nome dentro do estado (como nos backtests). Sem id o clube
  // entra do mesmo jeito: o id só serve para achar a campanha de 2026.
  const todosCbf = [...new Set(B.jogos.flatMap(g => [g.casa, g.fora]))].map(c => ({ id: c, uf: B.uf[c], norm: normNome(B.nomes[c]) })), usados = new Set(Object.keys(NOMES));
  const idDe = (nome, uf, estrito = false) => {
    const fixo = MANUAL.idsCbf[`${nome}|${uf}`];
    if (fixo) { if (usados.has(fixo) || !todosCbf.some(x => x.id === fixo && x.uf === uf)) throw new Error(`compor: id fixo de ${nome} (${fixo}) não está livre em ${uf}`); return fixo; }
    const nn = normNome(nome.replace(/-[A-Z]{2}$/, '')), doEstado = todosCbf.filter(x => x.uf === uf && !usados.has(x.id));
    let c = doEstado.filter(x => x.norm === nn);
    if (!c.length) c = doEstado.filter(x => nn.split(' ').every(w => x.norm.split(' ').includes(w)) || x.norm.split(' ').every(w => nn.split(' ').includes(w)));
    if (c.length > 1) { if (estrito) throw new Error(`compor: ${nome} casa com ${c.length} clubes da CBF em ${uf}`); return null; }
    return c.length ? c[0].id : null;
  };
  // Série D: a lista e os grupos projetados pelo app de 2026 (fontes/serie_d_projetada.json).
  // Caiu da Série C: pelos jogos da CBF. Ficou ou estreia: pela lista da Série D de 2026 do app.
  const projD = ler('data/2027/fontes/serie_d_projetada.json'), caiuDaC = new Set(composicao().caiu.C), achados = new Set();
  const gruposD = projD.grupos.map(g => ({ id: g.id, regiao: g.regiao.trim(), times: g.times.map(t => {
    const nome = t.nome || `Vaga em aberto (${t.uf})`;
    if (clubes[nome]) throw new Error(`compor: ${nome} está na Série D projetada e na Série ${clubes[nome].serie}`);
    const id = t.nome ? idDe(nome, t.uf) : null, caiu = !!id && caiuDaC.has(id);
    if (caiu) achados.add(id);
    if (t.nome && t.jogouD2026 && !id) throw new Error(`compor: ${nome} (${t.uf}) jogou a Série D de 2026 e não foi ligado a um id da CBF; sem isso a campanha de 2026 não entra na força de partida`);
    if (id) usados.add(id);
    registrar(nome, id, 'D', { uf: t.uf, tipo: caiu ? 'caiu' : t.jogouD2026 ? 'ficou' : 'novo', vaga: !t.nome,
      ...(t.nome ? {} : { premissa: 'Vaga da Série D de 2027 ainda sem dono nos dados; entra como estreante do estado.' }) });
    return nome;
  }) }));
  if (achados.size !== caiuDaC.size) throw new Error('compor: clube rebaixado da Série C de 2026 não está na Série D projetada');
  // Paulistão
  for (const nome of [...sorteio.times, ...a2.times]) {
    if (clubes[nome]) continue; // já entrou pela Série D projetada
    const id = idDe(nome, 'SP', true);
    if (id && NOMES[id]) { if (NOMES[id] !== nome) throw new Error(`compor: ${nome} no Paulistão é ${NOMES[id]} nas séries nacionais; os nomes têm de ser iguais`); continue; }
    if (id) usados.add(id);
    registrar(nome, id, null, { uf: 'SP' });
  }
  // Copa do Brasil: participantes, fase de entrada e sorteio da 1ª fase como a CBF publicou
  // (fontes/copa_do_brasil_2027.json, digitado). A Série A entra na 5ª fase e sai daqui mesmo.
  // Clube que ainda não está em clubes.json entra pelo nome, ligado ao id da CBF dentro do estado.
  const fCB = ler('data/2027/fontes/copa_do_brasil_2027.json'), entradasCB = { ...fCB.entradas };
  for (const nome of Object.values(fCB.entradas).flat()) {
    const sede = fCB.sedes[nome];
    if (!sede) throw new Error(`compor: ${nome} (Copa do Brasil) sem cidade-sede em fontes/copa_do_brasil_2027.json`);
    if (!clubes[nome]) { const id = idDe(nome, sede.uf); if (id) usados.add(id); registrar(nome, id, null, { uf: sede.uf }); }
    if (clubes[nome].uf !== sede.uf) throw new Error(`compor: ${nome} é de ${clubes[nome].uf} aqui e de ${sede.uf} na Copa do Brasil`);
    if (clubes[nome].serie === 'A') throw new Error(`compor: ${nome} é da Série A de 2027 e não pode entrar antes da 5ª fase`);
  }
  entradasCB.fase5 = Object.keys(clubes).filter(t => clubes[t].serie === 'A');
  // Os outros estaduais simulados: participantes e tabela da 1ª fase de 2027 lidos das fontes
  // (data/2027/estaduais_jogos.json, de scripts/ingestao/tabelas.mjs). Os participantes vêm na ordem
  // dos grupos, e cada par joga uma vez: um grupo só, todos contra todos; dois ou três, cada clube
  // contra os dos outros grupos (no Goiano a classificação é uma só, e os grupos só fazem a tabela).
  const EJ = ler('data/2027/estaduais_jogos.json'), timesEst = {}, tabelasEst = {}, gruposEst = {};
  for (const [id, uf] of Object.entries(ESTADUAIS_SIMULADOS)) {
    const e = EJ.competicoes[id];
    if (!e || e.uf !== uf || !e.participantes.length) throw new Error(`compor: ${id} sem os participantes de ${uf} em estaduais_jogos.json`);
    const grupos = e.grupos || [e.participantes.slice(0, 6), e.participantes.slice(6)], grupoDe = new Map(grupos.flatMap((g, k) => g.map(t => [t, k]))), pares = new Set();
    if (grupoDe.size !== e.participantes.length || e.participantes.some(t => !grupoDe.has(t)) || grupos.some(g => g.length !== grupos[0].length)) throw new Error(`compor: ${id} com grupos que não fecham com os participantes`);
    const esperados = grupos.length === 1 ? grupos[0].length * (grupos[0].length - 1) / 2 : grupos[0].length ** 2 * grupos.length * (grupos.length - 1) / 2;
    for (const j of e.tabela) {
      if (grupos.length > 1 && grupoDe.get(j.casa) === grupoDe.get(j.fora)) throw new Error(`compor: ${id} ${j.casa} × ${j.fora} é dentro do mesmo grupo`);
      if (![j.casa, j.fora].every(t => e.participantes.includes(t))) throw new Error(`compor: ${id} ${j.casa} × ${j.fora} tem clube de fora da lista`);
      pares.add([j.casa, j.fora].sort().join('|'));
    }
    if (e.tabela.length !== esperados || pares.size !== esperados) throw new Error(`compor: ${id} tem ${e.tabela.length} jogos (${pares.size} pares) na 1ª fase; o formato pede ${esperados}`);
    for (const nome of e.participantes) {
      if (clubes[nome]) { if (clubes[nome].uf !== uf) throw new Error(`compor: ${nome} é de ${clubes[nome].uf} aqui e de ${uf} no ${id}`); continue; }
      const cid = idDe(nome, uf, true);
      if (cid && NOMES[cid]) throw new Error(`compor: ${nome} (${id}) é ${NOMES[cid]} nas séries nacionais; os nomes têm de ser iguais`);
      if (cid) usados.add(cid);
      registrar(nome, cid, null, { uf });
    }
    // os grupos só contam para o motor quando há classificação por grupo (o formato gruposCruzados)
    timesEst[id] = e.participantes; if (grupos.length === 2) gruposEst[id] = grupos.map((times, k) => ({ id: 'AB'[k], times }));
    tabelasEst[id] = e.tabela.map(j => ({ casa: j.casa, fora: j.fora, rodada: j.rodada, data: j.data }));
  }
  const tamCB = ['fase1', 'fase2', 'fase3', 'fase5'].map(f => entradasCB[f].length).join(',');
  if (tamCB !== '40,60,8,20' || new Set(Object.values(entradasCB).flat()).size !== 128) throw new Error(`compor: Copa do Brasil com ${tamCB} clubes por fase de entrada; o regulamento diz 40,60,8,20`);
  const jogosCB1 = fCB.fase1.jogos;
  if (jogosCB1.length !== 20 || new Set(jogosCB1.flat()).size !== 40 || jogosCB1.flat().some(t => !entradasCB.fase1.includes(t))) throw new Error('compor: o sorteio da 1ª fase da Copa do Brasil não cobre os 40 clubes dela');
  if (jogosCB1.some(([a, b]) => clubes[a].uf === clubes[b].uf)) throw new Error('compor: 1ª fase da Copa do Brasil com dois clubes do mesmo estado');
  const semRnc = Object.keys(fCB.rnc2027.pontos).filter(t => !Object.values(entradasCB).flat().includes(t));
  if (semRnc.length) throw new Error(`compor: pontos do RNC 2027 de quem não joga a Copa do Brasil: ${semRnc.join(', ')}`);
  // Libertadores e Sul-Americana: participantes de fontes/continentais_participantes.json.
  // Casa de quem ainda é vaga: as casas dos clubes do país nas copas de 2022 a 2026.
  const cont = ler('data/2027/fontes/continentais_participantes.json'), casas = {};
  { const H = carregarContinentais(), m = {};
    for (const g of H.jogos) if (!g.neutro && g.altSede !== undefined && g.casaPais !== 'BRA') { const k = `${g.ano}|${g.casa}`; ((m[k] ||= { pais: g.casaPais, alt: {} }).alt[g.altSede] ||= 0); m[k].alt[g.altSede]++; }
    for (const x of Object.values(m)) (casas[x.pais] ||= []).push(Number(Object.entries(x.alt).sort((a, b) => b[1] - a[1])[0][0]));
    for (const p of Object.keys(casas)) casas[p].sort((a, b) => a - b); }
  const continental = x => {
    if (x.pais === 'BRA') { if (clubes[x.nome]?.serie !== 'A') throw new Error(`compor: ${x.nome} está numa copa continental e não na Série A de 2027`); return x.nome; }
    if (clubes[x.nome]) throw new Error(`compor: nome repetido entre clubes: ${x.nome}`);
    if (!x.vaga && typeof x.alt !== 'number') throw new Error(`compor: ${x.nome} sem altitude`);
    clubes[x.nome] = { cbf: null, uf: null, pais: x.pais, serie: null, em2026: null, tipo: null, dev: 0, g12: false, ...(x.vaga ? { vaga: true } : { alt: x.alt }),
      ...(x.premissa ? { premissa: 'A fase em que entra na copa continental ainda não foi definida; a usada aqui é premissa.' } : {}) };
    return x.nome;
  };
  const L = cont.libertadores, S = cont.sulAmericana, porPais = {};
  const entradasLIB = { fase1: L.fase1.map(continental), fase2: L.fase2.map(continental), grupos: L.grupos.map(continental) };
  for (const x of S.fase1) (porPais[x.pais] ||= []).push(continental(x));
  const entradasSULA = { fase1: porPais, grupos: S.grupos.map(continental) };
  const tam = (e, k) => (Array.isArray(e[k]) ? e[k] : Object.values(e[k]).flat()).length;
  for (const [nome, e, v] of [['libertadores', entradasLIB, cont.vagasPorPais.libertadores], ['sulAmericana', entradasSULA, cont.vagasPorPais.sulAmericana]])
    for (const k of Object.keys(v)) if (tam(e, k) !== v[k]) throw new Error(`compor: ${nome}.${k} com ${tam(e, k)} clubes; o esperado é ${v[k]}`);
  if (Object.values(porPais).some(v => v.length !== 4)) throw new Error('compor: a Fase 1 da Sul-Americana precisa de quatro clubes por país');
  const golsCont = { total: P.continentais.total, pesoCasa: P.continentais.pesoCasa }, altitude = { porKm: P.continentais.altitudePorKm, piso: P.continentais.pisoDaAltitude, casas };
  const timesLIB = Object.values(entradasLIB).flat(), timesSULA = [...entradasSULA.grupos, ...Object.values(porPais).flat()];
  // Supercopa e Recopa: as decisões do começo do ano, entre campeões de 2026. Supercopa: o
  // campeão brasileiro (jogos da CBF) contra o campeão da Copa do Brasil (pela fase de cada
  // clube no ranking ano a ano, que sai dos mesmos jogos); se fossem o mesmo, o vice do
  // Brasileiro, como em 2022. Enquanto a final da Copa do Brasil não tem placar nos dados, a
  // Supercopa fica aguardando. Recopa: fontes/continentais_participantes.json. Datas: as do
  // calendário da CBF.
  const calF = ler('data/2027/fontes/calendario_cbf.json'), rkF = ler('data/2027/fontes/ranking_ano_a_ano.json');
  const daSerieA = pos => Object.keys(clubes).filter(t => clubes[t].em2026?.serie === 'A' && clubes[t].em2026.pos === pos);
  const [campeaoA, viceA] = [daSerieA(1), daSerieA(2)].map(l => { if (l.length !== 1) throw new Error('compor: campeão ou vice da Série A de 2026 fora dos dados'); return l[0]; });
  const naCopa = fase => rkF.clubes.filter(c => / \+ Copa (\w+)$/.exec(c.de?.['2026'] || '')?.[1] === fase).map(c => Object.keys(clubes).find(t => clubes[t].cbf && c.cbf.includes(clubes[t].cbf)));
  const campeaoCB = naCopa('titulo'), finalistasCB = naCopa('finalista');
  if (campeaoCB.length > 1 || campeaoCB.some(t => !t) || (!campeaoCB.length && finalistasCB.length !== 2)) throw new Error('compor: campeão da Copa do Brasil de 2026 fora do esperado no ranking ano a ano');
  const super_ = campeaoCB.length ? [campeaoA, campeaoCB[0] === campeaoA ? viceA : campeaoCB[0]] : null;
  const R = cont.recopa, sulaCampeao = R.campeaoDaSulAmericana;
  if (!clubes[R.campeaoDaLibertadores]) throw new Error(`compor: ${R.campeaoDaLibertadores} (Recopa) não está entre os clubes`);
  if (clubes[sulaCampeao.nome]) { if (clubes[sulaCampeao.nome].pais !== sulaCampeao.pais) throw new Error(`compor: ${sulaCampeao.nome} com país diferente na Recopa`); }
  else continental(sulaCampeao);
  const recopa = [R.campeaoDaLibertadores, sulaCampeao.nome];
  if (calF.supercopa.length !== 1 || calF.recopa.length !== 2) throw new Error('compor: o calendário da CBF tem de trazer uma data da Supercopa e duas da Recopa');
  const tabelaSuper = super_ && [{ casa: super_[0], fora: super_[1], rodada: 1, data: calF.supercopa[0], neutro: true, nome: 'Final' }];
  const tabelaRecopa = [{ casa: recopa[1], fora: recopa[0], rodada: 1, data: calF.recopa[0], nome: 'Ida' }, { casa: recopa[0], fora: recopa[1], rodada: 2, data: calF.recopa[1], nome: 'Volta' }];
  // competições: definição (à mão) + participantes e tabela (daqui)
  const defs = ler('data/2027/definicoes.json').competicoes, nomesDe = s => series[s].map(id => NOMES[id]);
  const times = { A: nomesDe('A'), B: nomesDe('B'), C: nomesDe('C'), D: gruposD.flatMap(g => g.times), CB: Object.values(entradasCB).flat(), LIB: timesLIB, SULA: [...timesSULA, ...timesLIB], SUPER: super_, RECOPA: recopa, A1: sorteio.times, A2: a2.times, ...timesEst };
  // Potes dos sorteios continentais: a posição de cada participante no Ranking de Clubes da
  // Conmebol de 2027 (fontes/ranking_conmebol_ano_a_ano.json, `pos2027`), refeito dos jogos e
  // conferido com o oficial de 14/12/2026 nas 308 linhas (scripts/fontes/ranking_conmebol.mjs), que dá
  // a posição de todo clube que já pontuou. Clube que nunca pontuou fica sem posição e vai para
  // trás no sorteio dos grupos, em ordem sorteada.
  const rkC = ler('data/2027/fontes/ranking_conmebol.json'), rc = ler('data/2027/fontes/ranking_conmebol_ano_a_ano.json');
  const posC = new Map();
  for (const c of ligarRanking(clubes).lista) if (c.app && c.pos27) posC.set(c.nome, c.pos27);
  const potesDe = (lista, campeao) => ({ fonte: rkC.fonte, publicadoEm: rkC.publicadoEm, ...(campeao ? { campeao } : {}), ordem: Object.fromEntries(lista.filter(t => posC.has(t)).map(t => [t, posC.get(t)])) });
  if (!timesLIB.includes(rkC.campeaoDaLibertadores)) throw new Error(`compor: o campeão da Libertadores (${rkC.campeaoDaLibertadores}) não está na edição de 2027`);
  if (R.campeaoDaLibertadores !== rkC.campeaoDaLibertadores) throw new Error('compor: o campeão da Libertadores da Recopa não bate com o de fontes/ranking_conmebol.json');
  const chaves = chavesDasPrevias(cont.sorteioPrevias, entradasLIB, entradasSULA, clubes, posC);
  const golsCB = defs.find(d => d.id === 'CB').gols;
  const sedesCB = Object.fromEntries(Object.entries(fCB.sedes).map(([t, x]) => [t, [x.lat, x.lon]]));
  const extras = { D: { grupos: gruposD }, CB: { entradas: entradasCB, sedes: sedesCB, rnc: fCB.rnc2027.pontos }, LIB: { gols: golsCont, altitude, degrauForaBrArg: P.continentais.libertadoresForaBrArg, entradas: entradasLIB, chave: chaves.LIB, potes: potesDe(timesLIB, rkC.campeaoDaLibertadores) }, SULA: { gols: golsCont, altitude, entradas: entradasSULA, chave: chaves.SULA, potes: potesDe([...timesSULA, ...timesLIB]) },
    SUPER: { gols: golsCB, entradas: { final: super_ } }, RECOPA: { gols: golsCont, altitude, entradas: { final: recopa } },
    ...Object.fromEntries(Object.entries(gruposEst).map(([id, grupos]) => [id, { grupos }])) };
  // A2: turno único da FPF (tabela básica de 11/12). Cada rodada com os 16, cada par uma vez.
  {
    const nR = a2.times.length - 1, pares = new Set();
    if (tabA2.rodadas.length !== nR) throw new Error(`compor: a tabela da A2 tem ${tabA2.rodadas.length} rodadas; o turno único pede ${nR}`);
    for (const r of tabA2.rodadas) {
      const ts = r.jogos.flat();
      if (ts.length !== a2.times.length || new Set(ts).size !== ts.length || ts.some(t => !a2.times.includes(t))) throw new Error(`compor: a rodada ${r.rodada} da A2 não tem cada participante uma vez`);
      for (const [a, b] of r.jogos) pares.add([a, b].sort().join('|'));
    }
    if (pares.size !== a2.times.length * nR / 2) throw new Error('compor: a tabela da A2 repete confronto');
  }
  // Série A: tabela básica da CBF (19/12). Cada rodada com os 20, cada par uma vez em cada casa, o
  // returno na ordem do turno com o mando invertido e as datas-base do calendário.
  {
    const ts = nomesDe('A'), n = ts.length - 1, R = tabSA.rodadas, pares = new Set();
    if (R.length !== 2 * n || R.some((r, k) => r.rodada !== k + 1)) throw new Error(`compor: a tabela da Série A tem ${R.length} rodadas; turno e returno pedem ${2 * n}, em ordem`);
    for (const r of R) {
      const naRodada = r.jogos.flat();
      if (naRodada.length !== ts.length || new Set(naRodada).size !== ts.length || naRodada.some(t => !ts.includes(t))) throw new Error(`compor: a rodada ${r.rodada} da Série A não tem cada participante uma vez`);
      if (r.data !== calF.ligas.A.rodadas[r.rodada]) throw new Error(`compor: a data da rodada ${r.rodada} da Série A não bate com o calendário da CBF`);
      for (const [a, b] of r.jogos) pares.add(`${a}|${b}`);
    }
    if (pares.size !== ts.length * n) throw new Error('compor: a tabela da Série A repete confronto com o mesmo mando');
    for (let k = 0; k < n; k++) { const volta = new Set(R[k + n].jogos.map(([a, b]) => `${b}|${a}`)); if (R[k].jogos.some(([a, b]) => !volta.has(`${a}|${b}`))) throw new Error(`compor: a rodada ${k + n + 1} da Série A não é a ${k + 1} com o mando invertido`); }
  }
  const tabelaDe = t => t.rodadas.flatMap(r => r.jogos.map(([casa, fora]) => ({ casa, fora, rodada: r.rodada, data: r.data })));
  const tabelas = { A: tabelaDe(tabSA), A1: tabelaDe(tabA1), A2: tabelaDe(tabA2), SUPER: tabelaSuper, RECOPA: tabelaRecopa, ...tabelasEst,
    CB: jogosCB1.map(([casa, fora]) => ({ casa, fora, rodada: 1, data: fCB.fase1.data, fase: 'fase1', nome: '1ª fase' })) };
  // Dia e hora publicados pela CBF (data/2027/datas_cbf.json, da ingestão) por cima das datas-base.
  // data null: jogo adiado, ainda sem dia novo.
  const arqDatas = path.join(RAIZ, 'data/2027/datas_cbf.json'), DC = fs.existsSync(arqDatas) ? JSON.parse(fs.readFileSync(arqDatas, 'utf8')).jogos : {};
  for (const [id, datas] of Object.entries(DC)) {
    const naTabela = new Set(tabelas[id].map(j => `${j.casa}|${j.fora}`)), sobra = Object.keys(datas).find(k => !naTabela.has(k));
    if (sobra) throw new Error(`compor: datas_cbf.json tem ${sobra.replace('|', ' × ')}, que não está na tabela (${id})`);
    tabelas[id] = tabelas[id].map(j => { const d = datas[`${j.casa}|${j.fora}`]; return d ? { ...j, data: d.data, ...(d.hora ? { hora: d.hora } : {}) } : j; });
  }
  const datasDasDecisoes = { SUPER: calF.supercopa, RECOPA: calF.recopa };
  for (const id of Object.keys(datasDasDecisoes)) { const d = defs.find(x => x.id === id); if (d.fases.length !== 1 || d.fases[0].datas.join() !== datasDasDecisoes[id].join()) throw new Error(`compor: as datas da ${d.nome} na definição não batem com o calendário da CBF`); }
  // Datas-base do calendário da CBF (fontes/calendario_cbf.json), para o sorteio único da forma
  // (engine/forma.mjs): o dia de cada rodada das ligas e de cada fase com data própria, e as
  // datas das fases das copas. Na Copa do Brasil valem as da 1ª janela; fase que o calendário
  // da CBF não traz (as que não têm brasileiro) fica com a data provisória da definição.
  const cal = ler('data/2027/fontes/calendario_cbf.json');
  if (cal.copas.CB.find(e => e.fase === 'fase1').data !== fCB.fase1.data) throw new Error('compor: a data da 1ª fase da Copa do Brasil não bate com o calendário da CBF');
  const rod = (serie, de, ate) => Array.from({ length: ate - de + 1 }, (_, k) => { const d = cal.ligas[serie].rodadas[de + k]; if (!d) throw new Error(`compor: o calendário não traz a data ${de + k} da Série ${serie}`); return d; });
  const total = (serie, n) => { const q = Object.keys(cal.ligas[serie].rodadas).length; if (q !== n) throw new Error(`compor: a Série ${serie} tem ${q} datas no calendário; o formato pede ${n}`); };
  const nA = times.A.length, nB = times.B.length, nC = times.C.length, rD = 2 * (gruposD[0].times.length - 1);
  total('A', 2 * (nA - 1)); total('B', 2 * (nB - 1) + 2); total('C', nC - 1 + 6 + 2); total('D', rD + 14);
  const marcaD = o => cal.ligas.D.marcas.find(m => m['o que'] === o)?.data, dD = k => cal.ligas.D.rodadas[rD + k];
  if (marcaD('Play-Off ida') !== dD(10) || marcaD('Play-Off vol') !== dD(12)) throw new Error('compor: as datas do playoff de acesso da Série D não são a 10ª e a 12ª do mata-mata');
  const datasDasLigas = {
    A: { rodadas: rod('A', 1, 2 * (nA - 1)) },
    B: { rodadas: rod('B', 1, 2 * (nB - 1)), fases: { playoff: rod('B', 2 * nB - 1, 2 * nB) } },
    C: { rodadas: rod('C', 1, nC + 5), fases: { final: rod('C', nC + 6, nC + 7) } }, // 1ª fase e quadrangulares em sequência
    D: { rodadas: rod('D', 1, rD), fases: { fase2: rod('D', rD + 1, rD + 2), fase3: rod('D', rD + 3, rD + 4), oitavas: rod('D', rD + 5, rD + 6), quartas: rod('D', rD + 7, rD + 8), semi: [dD(9), dD(11)], acesso: [dD(10), dD(12)], final: rod('D', rD + 13, rD + 14) } }
  };
  const fasesComCalendario = (id, fases) => fases.map(f => {
    const datas = cal.copas[id].filter(e => e.fase === f.id && (e.janela ?? 1) === 1).map(e => e.data);
    if (!datas.length) return f;
    if (datas.length !== f.datas.length) throw new Error(`compor: ${id} ${f.id} tem ${datas.length} data(s) no calendário e ${f.datas.length} na definição`);
    return { ...f, datas };
  });
  // os jogos das fases prévias já sorteadas em que os dois clubes são conhecidos
  for (const id of ['LIB', 'SULA']) tabelas[id] = jogosDaChave(extras[id].chave, fasesComCalendario(id, defs.find(d => d.id === id).fases), clubes);
  const competicoes = defs.map(d => {
    if (d.aguardando) return d;
    if (d.id === 'SUPER' && !super_) return { ...d, ano: 2027, aguardando: `A final da Copa do Brasil de 2026 (${finalistasCB.join(' × ')}) ainda não tem placar nos dados da CBF: o adversário do ${campeaoA} sai dela.` };
    // estadual: o desconto do clube da Série A e (IE4, 15/12/2026) a outra metade do efeito do estado
    // para a Série D e o sem série; todo clube do estadual é do estado dele (A1 e A2: SP)
    const gols = d.tipo === 'estadual' ? { ...d.gols, descontoSerieA: P.descontoSerieANoPaulistao, ...(P.estadual?.estadoInteiro ? { metadeDoEstado: P.estado[d.uf || 'SP'] } : {}) } : d.gols || extras[d.id].gols;
    return { ...d, ano: 2027, gols, ...(extras[d.id] || {}), ...(datasDasLigas[d.id] ? { datas: datasDasLigas[d.id] } : {}), ...(cal.copas[d.id] && Array.isArray(d.fases) ? { fases: fasesComCalendario(d.id, d.fases) } : {}), times: times[d.id], tabela: tabelas[d.id] || null };
  });
  // Base da visão de 2028 com os nomes daqui: as filas e ordens de 2026 vêm do app de 2026
  // (fontes/base_2028.json); os pontos do ranking, ano a ano, dos jogos da CBF
  // (fontes/ranking_ano_a_ano.json). No ranking o clube é ligado pelo id da CBF quando o
  // simulador o tem; só sem id vale o nome dentro do estado.
  const b28 = ler('data/2027/fontes/base_2028.json'), n28 = (nome, uf) => (nome === null ? null : MANUAL.apelidos[`${nome}|${uf}`] || nome);
  const rk = ler('data/2027/fontes/ranking_ano_a_ano.json'), nomeDoCbf = new Map(Object.entries(clubes).filter(([, c]) => c.cbf).map(([nome, c]) => [c.cbf, nome]));
  const noRanking = c => c.cbf.map(id => nomeDoCbf.get(id)).find(Boolean) || n28(c.nome, c.uf);
  const ranking = rk.clubes.filter(c => c.pontos[2023] + c.pontos[2024] + c.pontos[2025] + c.pontos[2026] > 0)
    .map(c => ({ nome: noRanking(c), uf: c.uf, p23: c.pontos[2023], p24: c.pontos[2024], p25: c.pontos[2025], p26: c.pontos[2026] }));
  const vistos = new Map();
  for (const r of ranking) { const k = chaveDe(r.nome, r.uf); if (vistos.has(k)) throw new Error(`compor: ${r.nome} e ${vistos.get(k)} (${r.uf}) viram o mesmo clube no ranking`); vistos.set(k, r.nome); }
  for (const [nome, c] of Object.entries(clubes)) if (c.cbf && clubes[nome].uf && rk.clubes.some(x => x.cbf.includes(c.cbf) && x.uf !== c.uf)) throw new Error(`compor: ${nome} tem um estado aqui e outro no ranking`);
  // Final da Copa do Brasil de 2026 ainda sem resultado: os dois finalistas entram com os
  // pontos de vice e a visão de 2028 sorteia o campeão pela chance de título do app de 2026.
  const pend = rk.pendencias.filter(x => x.ano === 2026);
  let finalDaCopa2026 = null;
  if (pend.length) {
    const fin = ler('data/2027/fontes/final_copa_do_brasil_2026.json'), nomes = pend.map(x => rk.clubes.find(c => c.nome === x.clube)).map(noRanking);
    const finalistas = nomes.map(nome => ({ nome, pTitulo: (fin.finalistas.find(f => f.nome === nome) || {}).pTitulo }));
    if (finalistas.length !== 2 || finalistas.some(f => typeof f.pTitulo !== 'number') || Math.abs(finalistas[0].pTitulo + finalistas[1].pTitulo - 1) > 1e-9) throw new Error('compor: finalistas da Copa do Brasil de 2026 não batem com fontes/final_copa_do_brasil_2026.json');
    finalDaCopa2026 = { pontosAMaisDoCampeao: pend[0].pontosAMaisSeCampeao, finalistas };
  }
  const base2028 = { _obs: 'Gerado por `node scripts/compor2027.mjs` a partir de fontes/base_2028.json (app de 2026) e de fontes/ranking_ano_a_ano.json (jogos da CBF); não editar. Filas e ordens que decidem vagas em 2028 (as de 2026, trocadas pelo resultado de 2027 onde fontes/estaduais_2027.json já o traz) e os pontos de 2023 a 2026 de cada clube no Ranking Nacional de Clubes. Ver engine/ano2028.mjs.', origem: b28.origem,
    serieD: { cotas: b28.serieD.cotas, fila: Object.fromEntries(Object.entries(b28.serieD.fila).map(([u, f]) => [u, f.map(t => n28(t, u))])), copaPaulista: b28.serieD.copaPaulista.map(t => n28(t, 'SP')), molde: moldeDaFila(b28.serieD.comoEm2026, b28.serieD.fila) },
    copaDoBrasil: { regionais: b28.copaDoBrasil.regionais.map(r => ({ ...r, ordem: r.ordem.map((t, k) => n28(t, r.ufs[k])) })),
      ufs: Object.fromEntries(Object.entries(b28.copaDoBrasil.ufs).map(([u, U]) => [u, { estadual: { ...U.estadual, ordem: U.estadual.ordem.map(t => n28(t, u)) }, copas: U.copas.map(c => ({ ...c, ordem: c.ordem.map(t => n28(t, u)) })) }])) },
    rankingConferido: rk.conferencia.rnc2026, finalDaCopa2026, ranking };
  // Por cima da premissa "repete 2026", o que já se sabe dos estaduais de 2027.
  const conhecidos = new Set([...Object.entries(clubes).filter(([, c]) => c.uf).map(([nome, c]) => chaveDe(nome, c.uf)), ...ranking.map(r => chaveDe(r.nome, r.uf)),
    ...Object.entries(base2028.serieD.fila).flatMap(([u, f]) => f.filter(Boolean).map(n => chaveDe(n, u))),
    ...Object.entries(base2028.copaDoBrasil.ufs).flatMap(([u, U]) => [...U.estadual.ordem, ...U.copas.flatMap(c => c.ordem)].map(n => chaveDe(n, u))),
    ...base2028.copaDoBrasil.regionais.flatMap(r => r.ordem.map((n, k) => chaveDe(n, r.ufs[k])))]);
  // Desde 14 e 15/12/2026, os de ESTADUAIS_SIMULADOS são simulados como o Paulistão: o
  // resultado do campeonato entra pelos placares (resultados.json), e aqui só as copas do estado.
  const est27 = ler('data/2027/fontes/estaduais_2027.json');
  for (const [id, uf] of Object.entries(ESTADUAIS_SIMULADOS)) { const e = est27.estados[uf]; if (e && (e.situacao !== 'repete2026' || e.estadual || e.filaSerieD || e.participantes)) throw new Error(`compor: ${uf} em fontes/estaduais_2027.json: o ${id} é simulado jogo a jogo; ali só entram as copas (os placares do campeonato entram por data/2027/resultados.json, pela ingestão diária)`); }
  const comEstaduais = aplicarEstaduais2027({ serieD: base2028.serieD, copaDoBrasil: base2028.copaDoBrasil }, est27, (nome, uf) => conhecidos.has(chaveDe(nome, uf)));
  base2028.serieD = comEstaduais.base.serieD; base2028.copaDoBrasil = comEstaduais.base.copaDoBrasil; base2028.estaduais2027 = comEstaduais.resumo;
  base2028.conmebol = rankingDaConmebol(clubes, competicoes);
  return {
    base2028,
    clubes: { _obs: 'Gerado por `node scripts/compor2027.mjs`; não editar. A situação de cada clube ao começar 2027, tirada dos jogos de 2026 da CBF: é o que a regra da força de partida lê (engine/forca.mjs). `dev` = pontos por jogo acima da média da liga em 2026, só para quem ficou na mesma série. `flaPal` = Flamengo ou Palmeiras (o bônus que tomou o lugar do G4 em 14/12/2026; na força, vale para quem joga a Série A). `forcaConmebol` = só nos estrangeiros das copas: √(mil pontos nas copas da Conmebol de 2016 a 2026, com desconto, mais o histórico); na vaga sem dono, a média do país.', clubes },
    competicoes: { _obs: 'Gerado por `node scripts/compor2027.mjs` a partir de definicoes.json, dos jogos de 2026 e de fontes/; não editar.', competicoes }
  };
}
// As fases prévias das copas continentais, como a Conmebol sorteou (fontes/continentais_participantes.json,
// `sorteioPrevias`). Cada confronto: { id, ida, decide }, quem manda a ida e quem decide em casa; na
// Fase 2 da Libertadores, 'E1' no lugar de um clube é o vencedor daquele confronto da Fase 1. Confere com
// a lista de participantes e com os potes do sorteio: nas Fases 1 e 2 da Libertadores decide em casa a
// metade mais bem colocada no ranking entre os que entram na fase, e ninguém pega um do mesmo país.
function chavesDasPrevias(sorteio, LIB, SULA, clubes, pos) {
  const { libertadores: L, sulAmericana: S } = sorteio, erro = m => { throw new Error(`compor: sorteio das fases prévias: ${m}`); };
  const igual = (a, b, o) => { if ([...a].sort().join('|') !== [...b].sort().join('|')) erro(`${o}: ${[...a].sort().join(', ')} ≠ ${[...b].sort().join(', ')}`); };
  const pais = t => clubes[t].pais || 'BRA', melhores = (l, k) => [...l].sort((a, b) => pos.get(a) - pos.get(b)).slice(0, k);
  const confrontos = o => Object.entries(o).map(([id, [ida, decide]]) => ({ id, ida, decide }));
  const f1 = confrontos(L.fase1), f2 = confrontos(L.fase2), ids1 = f1.map(c => c.id);
  igual(f1.flatMap(c => [c.ida, c.decide]), LIB.fase1, 'Fase 1 da Libertadores'); igual(f2.flatMap(c => [c.ida, c.decide]), [...LIB.fase2, ...ids1], 'Fase 2 da Libertadores');
  igual(f1.map(c => c.decide), melhores(LIB.fase1, 3), 'cabeças da Fase 1'); igual(f2.map(c => c.decide), melhores(LIB.fase2, 8), 'cabeças da Fase 2');
  for (const c of f2) if (clubes[c.ida] && pais(c.ida) === pais(c.decide)) erro(`${c.ida} × ${c.decide}, do mesmo país`);
  igual(L.fase3.flat(), f2.map(c => c.id), 'Fase 3 da Libertadores');
  const s1 = S.fase1.map(([ida, decide]) => ({ ida, decide }));
  igual(s1.flatMap(c => [c.ida, c.decide]), Object.values(SULA.fase1).flat(), 'Fase 1 da Sul-Americana');
  for (const c of s1) if (pais(c.ida) !== pais(c.decide)) erro(`${c.ida} × ${c.decide}, de países diferentes`);
  const datas = { sorteadaEm: sorteio.data, sorteioDosGrupos: sorteio.grupos };
  return { LIB: { ...datas, fase1: f1, fase2: f2, fase3: L.fase3 }, SULA: { ...datas, fase1: s1 } };
}
// Os jogos da chave com os dois clubes conhecidos, nas datas-base da fase: todas as idas, depois as
// voltas. O confronto que depende da fase anterior (ou da Fase 3 inteira) entra quando se souber quem passa.
function jogosDaChave(chave, fases, clubes) {
  const jogos = [];
  let rodada = 0;
  for (const f of fases) {
    const certos = (chave[f.id] || []).filter(c => clubes[c.ida] && clubes[c.decide]);
    if (!certos.length) continue;
    const jogo = (casa, fora, k) => ({ casa, fora, rodada: rodada + k + 1, data: f.datas[k], fase: f.id, nome: `${f.nome}, ${k ? 'volta' : 'ida'}` });
    jogos.push(...certos.map(c => jogo(c.ida, c.decide, 0)), ...certos.map(c => jogo(c.decide, c.ida, 1)));
    rodada += 2;
  }
  return jogos;
}

// Ranking de Clubes da Conmebol: o que cada clube leva para o ranking de 2028 antes de a
// temporada de 2027 começar (fontes/ranking_conmebol_ano_a_ano.json), com o nome do app para
// quem o app conhece. Todo clube da Libertadores e da Sul-Americana de 2027 tem de estar na
// lista: o que nunca pontuou entra com zero (`novo`).
const NOME_NO_APP = { // "nome oficial|PAÍS" → nome no app, quando não bate sozinho
  'Atlético Mineiro|BRA': 'Atlético-MG', 'Athletico Paranaense|BRA': 'Athletico-PR', 'Vasco da Gama|BRA': 'Vasco', 'Fortaleza EC|BRA': 'Fortaleza', 'América Mineiro|BRA': 'América-MG',
  'Atlético Goianiense|BRA': 'Atlético-GO', 'Guarani FC|BRA': 'Guarani', 'Cusco|PER': 'Cusco FC',
};
// Liga cada linha do ranking refeito ao nome do clube no app, quando o app o conhece.
function ligarRanking(clubes) {
  const rc = ler('data/2027/fontes/ranking_conmebol_ano_a_ano.json');
  const n = x => String(x).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  const doApp = new Map();
  for (const [nome, c] of Object.entries(clubes)) { if (c.vaga) continue; const p = c.pais || 'BRA'; doApp.set(`${n(nome.replace(/-(ARG|BOL|CHI|COL|ECU|PAR|PER|URU|VEN)$/, ''))}|${p}`, nome); }
  const usados = new Set();
  const fonteDe = new Map(); // "nome|PAÍS" da lista → linha do ranking refeito
  const lista = rc.clubes.filter(c => c.base2028 > 0 || c.total2027 > 0 || c.nosJogos).map(c => {
    const manual = NOME_NO_APP[`${c.nome}|${c.pais}`];
    const r = (() => {
    if (manual && !clubes[manual]) return { nome: c.nome, pais: c.pais, base: c.base2028, pos27: c.pos2027 };
    const app = manual || doApp.get(`${n(c.nome)}|${c.pais}`) || (c.nosJogos && doApp.get(`${n(c.nosJogos)}|${c.pais}`)) || null;
    if (app) { if (usados.has(app)) throw new Error(`compor: ${app} ligado a dois clubes do ranking da Conmebol`); usados.add(app); }
    return { nome: app || c.nome, pais: c.pais, base: c.base2028, pos27: c.pos2027, ...(app ? { app: true } : {}) };
    })();
    fonteDe.set(`${r.nome}|${r.pais}`, c);
    return r;
  });
  return { rc, lista, fonteDe, usados };
}

function rankingDaConmebol(clubes, competicoes) {
  const { rc, lista, fonteDe, usados } = ligarRanking(clubes);
  const jogam = new Set(competicoes.filter(c => c.id === 'LIB' || c.id === 'SULA').flatMap(c => c.times).filter(t => !clubes[t].vaga));
  const novos = [...jogam].filter(t => !usados.has(t));
  for (const t of novos) lista.push({ nome: t, pais: clubes[t].pais || 'BRA', base: 0, pos27: null, app: true, novo: true });
  const nomes = new Set();
  for (const c of lista) { const k = `${c.nome}|${c.pais}`; if (nomes.has(k)) throw new Error(`compor: ${k} duas vezes no ranking da Conmebol`); nomes.add(k); }
  forcaConmebol(clubes, lista, fonteDe, jogam);
  mundial(lista, fonteDe);
  return { conferido: rc.conferido, conferido2027: rc.conferido2027, novos, clubes: lista, nacionais: campeoesNacionais(lista, fonteDe) };
}

// Ranking da FIFA para o Mundial de Clubes de 2029 (engine/rankingConmebol.mjs, MUNDIAL): os pontos
// da Libertadores de 2025 e de 2026 de cada clube, refeitos dos jogos, a melhor fase (desempate) e
// o ano em que foi campeão. Todo clube das duas edições tem de estar na lista.
function mundial(lista, fonteDe) {
  const { C } = campanhas(), porJogo = new Map();
  for (const c of lista) { const f = fonteDe.get(`${c.nome}|${c.pais}`); if (f?.nosJogos) porJogo.set(`${f.nosJogos}|${c.pais}`, c); }
  for (const ano of [2025, 2026]) for (const [k, camp] of Object.entries(C[ano].lib)) {
    const p = pontosMundialDaCampanha(camp); if (!p) continue;
    const c = porJogo.get(k); if (!c) throw new Error(`compor: ${k} pontua no ranking do Mundial de ${ano} e não está na lista da Conmebol`);
    const m = (c.mundial ||= { p25: 0, p26: 0, melhor: 0, anoMelhor: null });
    m[ano === 2025 ? 'p25' : 'p26'] = p;
    const fz = faseMundial(camp); if (fz >= m.melhor) { m.melhor = fz; m.anoMelhor = ano; }
    if (camp.campeao) m.campeao = ano;
  }
}

// Força própria de cada estrangeiro das copas de 2027 (14/12/2026, eval/forca_estrangeiros.mjs):
// √(pontos nas duas copas de 2016 a 2026, cada ano valendo 0,7 do seguinte, mais o histórico do
// ranking de 2026), em milhares, de fontes/campeoes_nacionais.json. Clube sem ponto nem histórico
// fica sem o campo (vale o degrau do país). A vaga ainda sem dono leva a média dos clubes do
// mesmo país já classificados para as copas de 2027.
function forcaConmebol(clubes, lista, fonteDe, jogam) {
  const M = ler('data/2027/fontes/campeoes_nacionais.json'), porPais = {};
  for (const c of lista) {
    if (!c.app || c.pais === 'BRA' || !jogam.has(c.nome)) continue;
    const f = fonteDe.get(`${c.nome}|${c.pais}`), k = f?.nosJogos && M.clubes[`${f.nosJogos}|${c.pais}`], v = k ? Math.sqrt(k[3] + k[2]) : 0;
    (porPais[c.pais] ||= []).push(v);
    if (v > 0) clubes[c.nome].forcaConmebol = +v.toFixed(3);
  }
  for (const [nome, c] of Object.entries(clubes)) if (c.vaga && c.pais && c.pais !== 'BRA') {
    const vs = porPais[c.pais]; if (!vs?.length) throw new Error(`compor: vaga de ${c.pais} sem clube do país para a força média`);
    c.forcaConmebol = +(vs.reduce((s, x) => s + x, 0) / vs.length).toFixed(3);
  }
}

// A chance de cada clube ganhar o campeonato nacional do seu país em 2027, pelo modelo de
// fontes/campeoes_nacionais.json. O nível de cada um é como ele entra nas copas de 2027
// (fontes/continentais_participantes.json). Clube sem
// ponto recente e fora das copas é o "outro", como no ajuste.
function campeoesNacionais(lista, fonteDe) {
  const M = ler('data/2027/fontes/campeoes_nacionais.json'), part = ler('data/2027/fontes/continentais_participantes.json');
  const nivel = new Map();
  for (const x of part.sulAmericana.grupos.concat(part.sulAmericana.fase1)) if (!x.vaga) nivel.set(x.nome, 2);
  for (const x of part.libertadores.fase2.concat(part.libertadores.fase1)) if (!x.vaga) nivel.set(x.nome, 1);
  for (const x of part.libertadores.grupos) if (!x.vaga) nivel.set(x.nome, 0);
  return { modelo: M.modelo, avaliacao: M.avaliacao, paises: PAISES_DO_TITULO.map(p => {
    const cand = [];
    for (const c of lista) {
      if (c.pais !== p) continue;
      const f = fonteDe.get(`${c.nome}|${c.pais}`), [t, r, , d] = (f?.nosJogos && M.clubes[`${f.nosJogos}|${p}`]) || [0, 0, 0, 0], nv = c.app && nivel.has(c.nome) ? nivel.get(c.nome) : 3;
      if (nv === 3 && !t && !r) continue;
      cand.push({ nome: c.nome, d, h: (f?.oficial2026?.[1] || 0) / 1000, nv });
    }
    const { p: chance, outro } = chancesDoModelo(M, cand), todos = cand.map((c, i) => [c.nome, chance[i]]).sort((a, b) => b[1] - a[1]);
    const fica = todos.filter(x => x[1] >= 0.002).map(([nome, v]) => [nome, Math.round(v * 10000) / 10000]);
    return { pais: p, titulos: M.titulosPorAno[p], cand: fica, outro: Math.round((1 - fica.reduce((s, x) => s + x[1], 0)) * 10000) / 10000 };
  }) };
}

export const serializar = o => JSON.stringify(o, null, 1) + '\n';

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const g = gerar();
  for (const c of g.competicoes.competicoes) if (c.times) console.log(`${c.nome} (${c.times.length}): ${c.times.join(', ')}`);
  if (!process.argv.includes('--conferir')) {
    fs.writeFileSync(path.join(RAIZ, 'data/2027/clubes.json'), serializar(g.clubes));
    fs.writeFileSync(path.join(RAIZ, 'data/2027/competicoes.json'), serializar(g.competicoes));
    fs.writeFileSync(path.join(RAIZ, 'data/2027/base2028.json'), serializar(g.base2028));
    console.log('\ngravados data/2027/clubes.json e data/2027/competicoes.json');
  }
}
