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
  // O app de 2026 chama o mesmo clube de dois jeitos em telas diferentes. Nome na projeção da
  // Copa do Brasil | UF → nome usado aqui (o das séries nacionais e da Série D projetada).
  apelidos: { 'Barra|SC': 'Barra-SC', 'Ypiranga|RS': 'Ypiranga-RS', 'Rio Branco|AC': 'Rio Branco-AC', 'Potiguar|RN': 'Potiguar de Mossoró', 'União|TO': 'União Araguainense',
    // no Ranking Nacional de Clubes da CBF
    'Rio Branco VN|ES': 'Rio Branco de Venda Nova', 'Nacional|PB': 'Nacional de Patos' }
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

export function gerar() {
  const { B, series } = composicao(), clubes = {};
  const sorteio = ler('data/2027/fontes/a1_sorteio.json'), a2 = ler('data/2027/fontes/a2_participantes.json'), tabA1 = ler('data/2027/fontes/a1_tabela.json'), P = ler('data/2027/parametros.json');
  const registrar = (nome, id, serie, extra = {}) => {
    const ant = id ? B.divisao(id, 2026) : 'N', c = id ? B.campanha[2026]?.[id] : null, tipo = extra.tipo || tipoDe(ant, serie || 'N');
    clubes[nome] = { cbf: id || null, uf: (id && B.uf[id]) || extra.uf || null, serie, em2026: ant === 'N' ? null : { serie: ant, ...(c ? { pos: c.pos, de: c.n, ppj: +c.ppj.toFixed(4) } : {}) },
      tipo, dev: tipo === 'ficou' && c ? +c.dev.toFixed(4) : 0, g12: !!(id && B.grandes.has(id)), ...(extra.vaga ? { vaga: true } : {}), ...(extra.premissa ? { premissa: extra.premissa } : {}) };
  };
  for (const s of ['A', 'B', 'C']) for (const id of series[s]) {
    if (!NOMES[id]) throw new Error(`compor: clube ${id} (${B.nomes[id]}) da Série ${s} sem nome em NOMES`);
    registrar(NOMES[id], id, s);
  }
  // Liga um clube ao id da CBF pelo nome dentro do estado (como nos backtests). Sem id o clube
  // entra do mesmo jeito: o id só serve para achar a campanha de 2026.
  const todosCbf = [...new Set(B.jogos.flatMap(g => [g.casa, g.fora]))].map(c => ({ id: c, uf: B.uf[c], norm: normNome(B.nomes[c]) })), usados = new Set(Object.keys(NOMES));
  const idDe = (nome, uf, estrito = false) => {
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
  // Copa do Brasil: participantes e fase de entrada projetados pelo app de 2026.
  const projCB = ler('data/2027/fontes/copa_do_brasil_projetada.json'), entradasCB = { fase1: [], fase2: [], fase3: [], fase5: [] };
  for (const c of projCB.clubes) {
    const nome = MANUAL.apelidos[`${c.nome}|${c.uf}`] || c.nome;
    if (!clubes[nome]) { const id = idDe(nome, c.uf); if (id) usados.add(id); registrar(nome, id, null, { uf: c.uf }); }
    const fase = c.pSerieA >= 99.95 ? 'fase5' : c.pCriterio2 >= 99.95 ? 'fase3' : c.p2aFase >= 99.95 ? 'fase2' : 'fase1';
    if ((fase === 'fase5') !== (clubes[nome].serie === 'A')) throw new Error(`compor: ${nome} — a Série A de 2027 do app de 2026 não bate com a deste repositório`);
    entradasCB[fase].push(nome);
  }
  for (const v of projCB.vagasAbertas) {
    const nome = `Vaga em aberto (${v.uf}${v.copa ? `, ${v.copa.replace(/ 2026$/, '')}` : ''})`;
    registrar(nome, null, null, { uf: v.uf, vaga: true, premissa: 'Vaga da Copa do Brasil de 2027 que depende de uma copa estadual sem campeão nos dados; entra como clube sem série do estado.' });
    entradasCB.fase1.push(nome);
  }
  const tamCB = Object.values(entradasCB).map(v => v.length).join(',');
  if (tamCB !== '36,66,6,20') throw new Error(`compor: Copa do Brasil com ${tamCB} clubes por fase de entrada; o esperado é 36,66,6,20`);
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
  // competições: definição (à mão) + participantes e tabela (daqui)
  const defs = ler('data/2027/definicoes.json').competicoes, nomesDe = s => series[s].map(id => NOMES[id]);
  const times = { A: nomesDe('A'), B: nomesDe('B'), C: nomesDe('C'), D: gruposD.flatMap(g => g.times), CB: Object.values(entradasCB).flat(), LIB: timesLIB, SULA: [...timesSULA, ...timesLIB], A1: sorteio.times, A2: a2.times };
  const extras = { D: { grupos: gruposD }, CB: { entradas: entradasCB }, LIB: { gols: golsCont, altitude, entradas: entradasLIB }, SULA: { gols: golsCont, altitude, entradas: entradasSULA } };
  const tabelas = { A1: tabA1.rodadas.flatMap(r => r.jogos.map(([casa, fora]) => ({ casa, fora, rodada: r.rodada, data: r.data }))) };
  const competicoes = defs.map(d => {
    if (d.aguardando) return d;
    const gols = d.tipo === 'estadual' ? { ...d.gols, descontoSerieA: P.descontoSerieANoPaulistao } : d.gols || extras[d.id].gols;
    return { ...d, ano: 2027, gols, ...(extras[d.id] || {}), times: times[d.id], tabela: tabelas[d.id] || null };
  });
  // Base da visão de 2028 (fontes/base_2028.json, do app de 2026) com os nomes daqui.
  const b28 = ler('data/2027/fontes/base_2028.json'), n28 = (nome, uf) => (nome === null ? null : MANUAL.apelidos[`${nome}|${uf}`] || nome);
  const base2028 = { _obs: 'Gerado por `node scripts/compor2027.mjs` a partir de fontes/base_2028.json (app de 2026); não editar. Filas e ordens de 2026 que decidem vagas em 2028 e a base do Ranking Nacional de Clubes. Ver engine/ano2028.mjs.', origem: b28.origem,
    serieD: { cotas: b28.serieD.cotas, fila: Object.fromEntries(Object.entries(b28.serieD.fila).map(([u, f]) => [u, f.map(t => n28(t, u))])), copaPaulista: b28.serieD.copaPaulista.map(t => n28(t, 'SP')) },
    copaDoBrasil: { regionais: b28.copaDoBrasil.regionais.map(r => ({ ...r, ordem: r.ordem.map((t, k) => n28(t, r.ufs[k])) })),
      ufs: Object.fromEntries(Object.entries(b28.copaDoBrasil.ufs).map(([u, U]) => [u, { estadual: { ...U.estadual, ordem: U.estadual.ordem.map(t => n28(t, u)) }, copas: U.copas.map(c => ({ ...c, ordem: c.ordem.map(t => n28(t, u)) })) }])) },
    ranking: b28.ranking.map(r => ({ ...r, nome: n28(r.nome, r.uf) })) };
  return {
    base2028,
    clubes: { _obs: 'Gerado por `node scripts/compor2027.mjs`; não editar. A situação de cada clube ao começar 2027, tirada dos jogos de 2026 da CBF: é o que a regra da força de partida lê (engine/forca.mjs). `dev` = pontos por jogo acima da média da liga em 2026, só para quem ficou na mesma série.', clubes },
    competicoes: { _obs: 'Gerado por `node scripts/compor2027.mjs` a partir de definicoes.json, dos jogos de 2026 e de fontes/; não editar.', competicoes }
  };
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
