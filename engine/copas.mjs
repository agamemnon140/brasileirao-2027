// Competições com sorteio e mata-mata longo: o mata-mata da Série D, a Copa do Brasil, a
// Libertadores e a Sul-Americana. Enquanto o sorteio oficial não sai, cada temporada
// simulada sorteia os confrontos de novo: a chance de um clube já carrega a incerteza de
// quem ele vai enfrentar. E as decisões de começo de ano (Supercopa e Recopa), em que os dois
// clubes e os jogos já são conhecidos.
//
// O que é igual ao resto do motor: a força única (engine/forca.mjs), o jogo (Poisson com os
// gols esperados da competição) e o confronto de mata-mata (engine/simulacao.mjs).
// O que é próprio daqui:
//   sorteio    feito com o gerador À PARTE (`rndD`), como o desempate por sorteio das ligas:
//              sortear confrontos não desloca os placares do resto da simulação.
//   incerteza  a regra é a das ligas: um passo de drift antes de cada data de jogo futura da
//              competição, para todos os clubes dela. Nas copas a força entra SEM normalizar
//              (clubes de Série A e de Série D na mesma chave têm escalas muito diferentes) e
//              o drift multiplica a força em vez de somar; para um clube médio é o mesmo
//              número das ligas. Contar o drift pelo calendário (uma rodada da Série A a cada
//              oito dias) foi testado e deixa as copas mais abertas; não foi adotado, porque
//              seria uma premissa nova sem medida (docs/DECISOES.md).
//              A volta do drift é do clube (engine/forma.mjs): quem é das Séries A, B e C
//              entra preso, como na sua liga, e o estrangeiro também (clube de primeira
//              divisão); os demais (Série D, sem série, vagas de estado) entram soltos. Na
//              simulação conjunta do ano, o ruído de cada passo vem
//              do caminho de forma do clube, o mesmo que as outras competições dele leem.
//   potes      nas copas continentais, quando a competição traz `potes` (a posição dos clubes
//              no ranking da Conmebol): os grupos saem de quatro potes e as fases preliminares
//              têm cabeças de chave, como no sorteio de verdade. Sem `potes`, tudo ao acaso.
//   altitude   nas copas continentais, a subida do visitante acima de 1.500 m (decisão 10).
import { boxMuller, poissonRandom } from './core.mjs';
import { novaCampanha, somarJogo, lambdas, ordenar, chaves, confronto, driftDe } from './simulacao.mjs';
import { diaDe, voltaDoClube } from './forma.mjs';
import { embaralhar, turnoEReturno } from './sorteio.mjs';

// ------------------------------------------------------------------------ relógio

// Drift de cada fase, em desvio-padrão de ln(força): um passo por data de jogo, como uma
// rodada de liga. Fase de grupos: um passo antes de cada rodada. Mata-mata: os passos das
// datas da fase (um no jogo único, dois na ida e volta) entram juntos, antes da ida.
// Com volta < 1 o desvio volta à força de partida: de cada passo de k datas sobra volta^k do
// desvio acumulado (em ln) e o ruído das k datas entra somado.
// `voltas`: as voltas que existem entre os clubes da copa (a classe 0, a classe 1...). Cada
// passo é { s, f, c, ate }: `c[k]` é o { s, f } da classe k, `s` e `f` repetem os da classe 0,
// e `ate` é o dia da última data do passo (para o sorteio único).
function relogio(fases, sigmaElo, voltas = [1]) {
  const sAD = sigmaElo * 0.008;
  const um = (k, v) => { const f = v ** k; return { s: v === 1 ? sAD * Math.sqrt(k) : sAD * Math.sqrt((1 - f * f) / (1 - v * v)), f }; };
  const passo = (k, data) => { const c = voltas.map(v => um(k, v)); return { ...c[0], c, ate: data ? diaDe(data) : undefined }; };
  return Object.fromEntries(fases.map(f => [f.id, f.jogos === 'grupos' ? f.datas.map(d => passo(1, d)) : passo(f.datas.length, f.datas[f.datas.length - 1])])); // sem data futura: passo nulo
}

// `passo` é { s, f } (ou só o desvio s, sem volta). at0 e df0: a força de partida.
// `classe[i]`: a classe de volta do clube i, quando o passo traz mais de uma (`passo.c`).
// `cur`: o cursor do sorteio único; quem tem caminho próprio lê dele o ruído.
export function driftLog(n, at, df, passo, rnd, at0 = null, df0 = null, classe = null, cur = null) {
  const P = typeof passo === 'number' ? { s: passo, f: 1 } : passo;
  if (!(P.s > 0)) return;
  const c = classe && P.c ? P.c : null, u = cur && cur.passo(P.ate) ? cur : null;
  for (let i = 0; i < n; i++) {
    const q = c ? c[classe[i]] : P;
    let za, zd;
    if (u && u.gl[i] >= 0) { za = u.za(i); zd = u.zd(i); } else { za = boxMuller(rnd); zd = boxMuller(rnd); }
    if (q.f === 1) { at[i] *= Math.exp(q.s * za); df[i] *= Math.exp(q.s * zd); }
    else { at[i] = at0[i] * Math.exp(q.f * Math.log(at[i] / at0[i]) + q.s * za); df[i] = df0[i] * Math.exp(q.f * Math.log(df[i] / df0[i]) + q.s * zd); }
  }
}

// ------------------------------------------------------------------------ sorteios

// Pares ao acaso. `proibido(a, b)` veta um par (dois clubes do mesmo país); se o sorteio
// travar 30 vezes, vale o último como saiu.
export function sortearPares(lista, r, proibido) {
  if (lista.length % 2) throw new Error('sorteio: número ímpar de clubes');
  for (let t = 0; ; t++) {
    const v = embaralhar(lista, r);
    let ok = true;
    if (proibido && t < 30) for (let i = 0; i < v.length; i += 2) if (proibido(v[i], v[i + 1])) { ok = false; break; }
    if (ok) return Array.from({ length: v.length / 2 }, (_, i) => [v[2 * i], v[2 * i + 1]]);
  }
}

// Grupos sem dois clubes do mesmo país, a não ser os `isentos` (quem vem das fases
// preliminares, como no regulamento da Conmebol). Entram primeiro os países com mais clubes.
export function sortearGrupos(lista, nG, tam, r, paisDe, isento) {
  const conta = {};
  for (const x of lista) if (!isento(x)) conta[paisDe(x)] = (conta[paisDe(x)] || 0) + 1;
  const peso = x => (isento(x) ? 0 : conta[paisDe(x)]);
  for (let t = 0; t < 500; t++) {
    const ordem = embaralhar(lista, r).sort((a, b) => peso(b) - peso(a)); // a ordenação é estável: dentro do mesmo peso vale o embaralhamento
    const grupos = Array.from({ length: nG }, () => []);
    let ok = true;
    for (const x of ordem) {
      const cand = [];
      for (let g = 0; g < nG; g++) if (grupos[g].length < tam && (isento(x) || !grupos[g].some(y => !isento(y) && paisDe(y) === paisDe(x)))) cand.push(g);
      if (!cand.length) { ok = false; break; }
      grupos[cand[Math.floor(r() * cand.length)]].push(x);
    }
    if (ok) return grupos;
  }
  throw new Error('sorteio dos grupos não fechou');
}

// Potes do sorteio dos grupos, como a Conmebol faz: os clubes que entram direto, em ordem de
// ranking e com o campeão da edição anterior à frente de todos, enchem os potes de cima para
// baixo; quem vem da fase preliminar fecha o último pote, qualquer que seja o seu ranking.
// `rank[i]`: posição no ranking (menor é melhor). Quem não tem posição (SEM_RANKING) entra
// atrás dos demais, em ordem sorteada a cada vez.
export const SEM_RANKING = 1e9;
export function montarPotes(diretos, vindos, rank, campeao, r, tam = 4) {
  const nG = (diretos.length + vindos.length) / tam, peso = i => (i === campeao ? 0 : rank[i]);
  if (!Number.isInteger(nG) || vindos.length > nG) throw new Error('potes: a conta dos grupos não fecha');
  const ordem = embaralhar(diretos, r).sort((a, b) => peso(a) - peso(b)); // ordenação estável: sem ranking, vale o embaralhamento
  return Array.from({ length: tam }, (_, k) => (k < tam - 1 ? ordem.slice(k * nG, (k + 1) * nG) : ordem.slice(k * nG).concat(vindos)));
}

// Grupos com um clube de cada pote e sem dois do mesmo país (menos os `isentos`). Dentro do
// pote entram primeiro os clubes dos países com mais representantes, que têm menos grupos
// onde caber; se um clube ficar sem grupo, o sorteio recomeça.
export function sortearGruposComPotes(potes, r, paisDe, isento) {
  const nG = potes[0].length, conta = {};
  if (potes.some(p => p.length !== nG)) throw new Error('potes de tamanhos diferentes');
  for (const p of potes) for (const x of p) if (!isento(x)) conta[paisDe(x)] = (conta[paisDe(x)] || 0) + 1;
  const peso = x => (isento(x) ? 0 : conta[paisDe(x)]);
  for (let t = 0; t < 500; t++) {
    const grupos = Array.from({ length: nG }, () => []);
    let ok = true;
    for (let k = 0; k < potes.length && ok; k++) {
      for (const x of embaralhar(potes[k], r).sort((a, b) => peso(b) - peso(a))) {
        const cand = [];
        for (let g = 0; g < nG; g++) if (grupos[g].length === k && (isento(x) || !grupos[g].some(y => !isento(y) && paisDe(y) === paisDe(x)))) cand.push(g);
        if (!cand.length) { ok = false; break; }
        grupos[cand[Math.floor(r() * cand.length)]].push(x);
      }
    }
    if (ok) return grupos;
  }
  throw new Error('sorteio dos grupos com potes não fechou');
}

// Confrontos de fase preliminar com cabeças de chave: cada cabeça enfrenta um dos outros, por
// sorteio, e decide em casa. Devolve [[cabeça, outro]...].
export function sortearComCabecas(cabecas, outros, r, proibido) {
  if (cabecas.length !== outros.length) throw new Error('sorteio: cabeças de chave e desafiantes em número diferente');
  for (let t = 0; ; t++) {
    const v = embaralhar(outros, r);
    if (t >= 30 || !proibido || cabecas.every((c, k) => !proibido(c, v[k]))) return cabecas.map((c, k) => [c, v[k]]);
  }
}

// ------------------------------------------------------------------------ preparação

// Gols esperados com a altitude do jogo: a subida do visitante, em km acima do piso, além do
// que ele tem em casa, multiplica os gols do mandante por e^(k·s) e divide os do visitante.
export const golsComAltitude = (alt, base, k, piso) => (c, f) => {
  const s = (Math.max(alt[c], piso) - Math.max(alt[f], piso)) / 1000;
  if (!(s > 0)) return base;
  const e = Math.exp(k * s);
  return { mc: base.mc * e, mf: base.mf / e };
};
const mediana = v => { const s = [...v].sort((a, b) => a - b); return s[Math.floor((s.length - 1) / 2)]; };

// Tudo o que a simulação de uma copa precisa, em índices.
//   comp.entradas  { fase: [nomes] } (ou, na 1ª fase da Sul-Americana, { fase1: { PAÍS: [nomes] } })
//   comp.fases     [{ id, nome, jogos: 'unico'|'idaVolta'|'neutro'|'grupos', datas: [ISO] }]
//   comp.tabela    só nas decisões (formato 'final'): os jogos marcados, [{ casa, fora, data, neutro, nome }]
//   reais          placares reais ou digitados; só as decisões aceitam, porque só nelas a chave é conhecida
export function prepararCopa(comp, estado, cfg, reais = []) {
  const { times } = comp, n = times.length, idx = Object.fromEntries(times.map((t, i) => [t, i])), C = estado.clubes;
  const at0 = Float64Array.from(times, t => estado.forca.atk[t]), df0 = Float64Array.from(times, t => estado.forca.def[t]);
  const { total, pesoCasa } = comp.gols, base = { mc: total * pesoCasa, mf: total * (1 - pesoCasa) }, neutro = { mc: total / 2, mf: total / 2 };
  const ind = v => (Array.isArray(v) ? v.map(t => idx[t]) : Object.fromEntries(Object.entries(v).map(([k, l]) => [k, l.map(t => idx[t])])));
  const E = Object.fromEntries(Object.entries(comp.entradas).map(([k, v]) => [k, ind(v)]));
  const pais = times.map(t => C[t].pais || 'BRA');
  // casa de quem ainda é vaga: sorteada a cada temporada entre as casas dos clubes do país
  const A = comp.altitude || null, casasDe = t => (A && C[t].vaga && C[t].pais ? A.casas[C[t].pais] : null);
  const alt0 = Float64Array.from(times, t => C[t].alt ?? (casasDe(t) ? mediana(casasDe(t)) : 0));
  const vagas = times.map((t, i) => [i, casasDe(t)]).filter(x => x[1]);
  // Decisão com os jogos marcados: o placar que já existe entra no lugar do sorteado e o drift
  // conta só as datas ainda sem placar (a força de agora já leu o jogo real).
  let jogos = [], fixos = null, fasesDoRelogio = comp.fases;
  if (comp.formato === 'final') {
    const T = comp.tabela, F = comp.fases;
    if (!T || F.length !== 1 || F[0].datas.length !== T.length || T.some((j, k) => j.data !== F[0].datas[k])) throw new Error(`${comp.id}: a decisão precisa de uma fase só, com uma data por jogo da tabela`);
    const mapa = new Map(reais.map(g => [`${g.casa}|${g.fora}`, g]));
    fixos = T.map(j => { const g = mapa.get(`${j.casa}|${j.fora}`); return g ? [g.gc, g.gf] : null; });
    if (fixos.filter(Boolean).length !== reais.length) throw new Error(`${comp.id}: placar sem jogo correspondente na tabela`);
    jogos = T.map(j => ({ c: idx[j.casa], f: idx[j.fora], r: j.rodada, data: j.data, neutro: !!j.neutro, nome: j.nome || null }));
    fasesDoRelogio = [{ ...F[0], datas: F[0].datas.filter((d, k) => !fixos[k]) }];
  } else if (reais.length) throw new Error(`${comp.id}: placar real em copa ainda não entra na simulação; falta a chave oficial`);
  // a volta é do clube: as classes de volta desta copa (a maior primeiro; 1 = solto) e a de cada clube
  const vs = times.map(t => voltaDoClube(estado, t, cfg)), voltas = [...new Set(vs)].sort((a, b) => b - a), s = relogio(fasesDoRelogio, cfg.drift, voltas);
  const prep = { comp, times, n, idx, todos: times.map((_, i) => i), at0, df0, base, neutro, E, pais, alt0, vagas, altitude: A,
    gols: A ? golsComAltitude(alt0, base, A.porKm, A.piso) : base, s, voltas, classe: voltas.length > 1 ? Uint8Array.from(vs, v => voltas.indexOf(v)) : null,
    dias: Object.values(s).flat().map(x => x.ate).filter(d => d !== undefined),
    jogos, pares: null, fixos, rodadaReal: 0, rodadas: 0, maxJogos: comp.fases.some(f => f.jogos === 'grupos') ? 6 : 0, nPos: comp.fases.some(f => f.jogos === 'grupos') ? 4 : 0, sigma: cfg.drift,
    // potes: posição de cada clube no ranking da Conmebol e o campeão da edição anterior
    rank: comp.potes ? Float64Array.from(times, t => comp.potes.ordem[t] ?? SEM_RANKING) : null, campeao: comp.potes?.campeao ? idx[comp.potes.campeao] : -1 };
  if (comp.potes?.campeao && prep.campeao === undefined) throw new Error(`${comp.id}: o campeão dos potes (${comp.potes.campeao}) não está na competição`);
  if (comp.depende) {
    const outra = estado.comps[comp.depende];
    prep.lib = prepararCopa(outra, estado, cfg);
    prep.deLib = outra.times.map(t => idx[t]);
    if (prep.deLib.some(i => i === undefined)) throw new Error(`${comp.id}: falta clube da ${outra.nome} em times`);
  }
  return prep;
}

// ------------------------------------------------------------------------ peças

// O estado de uma temporada de copa em curso.
function abrir(prep, rnd, rndD, registrar) {
  const { n } = prep, at = Float64Array.from(prep.at0), df = Float64Array.from(prep.df0), alt = Float64Array.from(prep.alt0);
  for (const [i, cand] of prep.vagas) alt[i] = cand[Math.floor(rndD() * cand.length)];
  const A = prep.altitude, gols = A ? golsComAltitude(alt, prep.base, A.porKm, A.piso) : prep.base;
  const S = { prep, n, at, df, alt, gols, rnd, rndD, ev: {}, cruz: [], det: registrar ? { liga: [], fases: [], grupos: null } : null, cur: prep.unico ? prep.unico.abrir() : null };
  // um confronto: `a` é quem manda o jogo único ou decide em casa
  S.jogar = (a, b, tipo, fase) => {
    const c = confronto({ melhor: a, pior: b, tipo: tipo === 'idaVolta' ? 'idaVolta' : 'unico', at, df, gols: tipo === 'neutro' ? prep.neutro : gols, rnd, registro: S.det?.fases, fase });
    S.cruz.push(c);
    return c;
  };
  S.passar = passo => driftLog(n, at, df, passo, rnd, prep.at0, prep.df0, prep.classe, S.cur);
  return S;
}

const RODIZIO_4 = turnoEReturno([0, 1, 2, 3]); // seis rodadas, todo par em cada casa

// Fase de grupos de quatro, turno e returno: sorteia os grupos, joga as seis rodadas e
// devolve a ordem de cada grupo. Desempate da Conmebol desde 2026 (ver `ordenar`).
function faseDeGrupos(S, clubes, isentos, passos, nomeDaFase) {
  const { prep, n, at, df, gols, rnd, rndD } = S, livre = new Set(isentos);
  const paisDe = i => prep.pais[i], isento = i => livre.has(i);
  const grupos = prep.rank ? sortearGruposComPotes(montarPotes(clubes.filter(i => !livre.has(i)), isentos, prep.rank, prep.campeao, rndD), rndD, paisDe, isento) : sortearGrupos(clubes, clubes.length / 4, 4, rndD, paisDe, isento);
  const T = novaCampanha(n), chave = chaves(n, rndD), reg = S.det ? [] : null;
  for (let r = 1; r <= 6; r++) {
    S.passar(passos[r - 1]);
    for (let g = 0; g < grupos.length; g++) for (const j of RODIZIO_4) {
      if (j.rodada !== r) continue;
      const c = grupos[g][j.casa], f = grupos[g][j.fora], { lC, lF } = lambdas(at, df, c, f, gols), gc = poissonRandom(lC, rnd), gf = poissonRandom(lF, rnd);
      somarJogo(T, c, f, gc, gf);
      if (reg) reg.push({ c, f, r, gc, gf, real: false, grupo: g });
    }
  }
  const ordens = grupos.map(g => ordenar(T, g, 'conmebol', chave));
  for (let g = 0; g < ordens.length; g++) for (let p = 0; p < 4; p++) { const i = ordens[g][p]; S.pos[i] = p; S.pts[i] = T.P[i]; for (let q = p + 1; q < 4; q++) S.cruz.push({ fase: nomeDaFase, melhor: i, pior: ordens[g][q] }); }
  if (S.det) { S.det.liga = reg; S.det.grupos = ordens.map((o, g) => ({ nome: `Grupo ${String.fromCharCode(65 + g)}`, linhas: o.map(i => ({ i, P: T.P[i], J: T.J[i], V: T.V[i], SG: T.SG[i], GP: T.GP[i] })) })); }
  return { T, chave, ordens };
}

// Oitavas em diante de uma copa continental. `cabecas` enfrentam `desafiantes` por sorteio e
// decidem em casa; depois, sorteio a cada fase e decide em casa quem tem a melhor semente
// (`semente[i]`, menor é melhor). Final em jogo único e campo neutro.
function mataMataContinental(S, cabecas, desafiantes, semente) {
  const { prep, rndD, ev } = S, d = embaralhar(desafiantes, rndD);
  ev.oitavas = cabecas.concat(desafiantes);
  S.passar(prep.s.oitavas);
  let vivos = cabecas.map((c, k) => S.jogar(c, d[k], 'idaVolta', 'oitavas').vencedor);
  for (const fase of ['quartas', 'semi']) {
    ev[fase] = vivos;
    S.passar(prep.s[fase]);
    vivos = sortearPares(vivos, rndD).map(([a, b]) => (semente[a] <= semente[b] ? S.jogar(a, b, 'idaVolta', fase) : S.jogar(b, a, 'idaVolta', fase)).vencedor);
  }
  ev.final = vivos;
  S.passar(prep.s.final);
  const [a, b] = embaralhar(vivos, rndD);
  ev.titulo = [S.jogar(a, b, 'neutro', 'final').vencedor];
}

const fim = S => ({ pos: S.pos || null, ptsLiga: S.pts || null, ev: S.ev, cruz: S.cruz, geral: null, detalhe: S.det });

// ------------------------------------------------------------------------ Copa do Brasil

// 128 clubes. Quatro fases em jogo único (mando sorteado, empate vai aos pênaltis), depois
// ida e volta até a semifinal e final em jogo único, em campo neutro. Quem entra em cada
// fase está em `comp.entradas`; todo confronto sai de sorteio, sem potes.
function copaDoBrasil(prep, rnd, rndD, registrar) {
  const S = abrir(prep, rnd, rndD, registrar);
  let vivos = [];
  for (const f of prep.comp.fases) {
    if (prep.E[f.id]) vivos = vivos.concat(prep.E[f.id]);
    S.ev[f.id] = vivos;
    S.passar(prep.s[f.id]);
    vivos = sortearPares(vivos, rndD).map(([a, b]) => S.jogar(a, b, f.jogos, f.id).vencedor);
  }
  S.ev.titulo = vivos;
  return fim(S);
}

// ------------------------------------------------------------------------ Libertadores

// 47 clubes. Fase 1 (6), Fase 2 (13 + 3; sem confronto do mesmo país) e Fase 3 (8), todas em
// ida e volta; 32 nos grupos (28 + 4); oitavas com o líder de um grupo contra o vice de
// outro. Os quatro eliminados da Fase 3 e os oito terceiros de grupo vão à Sul-Americana.
// `soAteOsGrupos`: para a Sul-Americana, que só precisa saber quem desce.
function libertadores(prep, rnd, rndD, registrar, soAteOsGrupos = false) {
  const S = abrir(prep, rnd, rndD, registrar), { E, n, pais } = prep, { ev } = S;
  S.pos = new Int16Array(n).fill(-1); S.pts = new Int16Array(n);
  // Com potes, as Fases 1 e 2 têm cabeças de chave: a metade mais bem colocada no ranking entre
  // os que entram na fase (quem vem da fase anterior nunca é cabeça). A Fase 3 não tem.
  const previa = (lista, fase, proibido, entram = null, vindos = []) => {
    ev[fase] = lista; S.passar(prep.s[fase]);
    let pares;
    if (prep.rank && entram) { const o = embaralhar(entram, rndD).sort((a, b) => prep.rank[a] - prep.rank[b]), k = lista.length / 2; pares = sortearComCabecas(o.slice(0, k), o.slice(k).concat(vindos), rndD, proibido); }
    else pares = sortearPares(lista, rndD, proibido);
    return pares.map(([a, b]) => S.jogar(a, b, 'idaVolta', fase));
  };
  const f1 = previa(E.fase1, 'fase1', null, E.fase1);
  const v1 = f1.map(c => c.vencedor);
  const f2 = previa(E.fase2.concat(v1), 'fase2', (a, b) => pais[a] === pais[b], E.fase2, v1);
  const f3 = previa(f2.map(c => c.vencedor), 'fase3');
  const vindos = f3.map(c => c.vencedor);
  ev.grupos = E.grupos.concat(vindos);
  const { T, chave, ordens } = faseDeGrupos(S, ev.grupos, vindos, prep.s.grupos, 'grupos');
  const desce = { grupos: f3.map(c => c.perdedor), playoff: ordens.map(o => o[2]) };
  ev.sula = desce.grupos.concat(desce.playoff);
  if (!soAteOsGrupos) {
    const lideres = ordenar(T, ordens.map(o => o[0]), 'conmebol', chave), vices = ordenar(T, ordens.map(o => o[1]), 'conmebol', chave), semente = new Int16Array(n);
    lideres.concat(vices).forEach((i, k) => { semente[i] = k; });
    mataMataContinental(S, lideres, vices, semente);
  }
  return { ...fim(S), desce, alt: S.alt };
}

// ------------------------------------------------------------------------ Sul-Americana

// 44 clubes diretos e 12 que descem da Libertadores. Fase 1: oito países, quatro clubes cada,
// dois confrontos nacionais em jogo único. Grupos: 16 vencedores + 6 do Brasil + 6 da
// Argentina + os 4 eliminados da Fase 3 da Libertadores. O líder de cada grupo vai às
// oitavas; o vice enfrenta um terceiro de grupo da Libertadores no playoff.
// A Libertadores é simulada junto, até o fim dos grupos, só para dizer quem desce: a força
// com que o clube chega aqui é a da própria Sul-Americana, não a que ele tinha lá.
function sulAmericana(prep, rnd, rndD, registrar) {
  const L = libertadores(prep.lib, rnd, rndD, false, true), S = abrir(prep, rnd, rndD, registrar), { E, n } = prep, { ev } = S, m = prep.deLib;
  prep.lib.vagas.forEach(([i]) => { S.alt[m[i]] = L.alt[i]; });
  S.pos = new Int16Array(n).fill(-1); S.pts = new Int16Array(n);
  ev.fase1 = Object.values(E.fase1).flat();
  S.passar(prep.s.fase1);
  const venc = Object.values(E.fase1).flatMap(doPais => sortearPares(doPais, rndD).map(([a, b]) => S.jogar(a, b, 'unico', 'fase1').vencedor));
  const daLib = L.desce.grupos.map(i => m[i]);
  ev.grupos = E.grupos.concat(venc, daLib);
  const { T, chave, ordens } = faseDeGrupos(S, ev.grupos, daLib, prep.s.grupos, 'grupos');
  const lideres = ordenar(T, ordens.map(o => o[0]), 'conmebol', chave), vices = ordens.map(o => o[1]), terceiros = embaralhar(L.desce.playoff.map(i => m[i]), rndD);
  ev.playoff = vices.concat(terceiros);
  S.passar(prep.s.playoff);
  // no playoff, quem decide em casa sai de sorteio: o regulamento de 2027 não foi publicado
  const classificados = vices.map((v, k) => (rndD() < 0.5 ? S.jogar(v, terceiros[k], 'idaVolta', 'playoff') : S.jogar(terceiros[k], v, 'idaVolta', 'playoff')).vencedor);
  const semente = new Int16Array(n);
  lideres.concat(embaralhar(classificados, rndD)).forEach((i, k) => { semente[i] = k; });
  mataMataContinental(S, lideres, classificados, semente);
  return fim(S);
}

// ------------------------------------------------------------------------ Supercopa e Recopa

// Uma decisão entre dois clubes já conhecidos, com os jogos marcados (`comp.tabela`): jogo
// único em campo neutro (Supercopa) ou ida e volta, com a volta na casa de quem tem o direito
// (Recopa: o campeão da Libertadores). Empate no placar, ou no agregado, vai aos pênaltis, 50%
// para cada lado: a prorrogação da Recopa não é simulada, como em nenhum mata-mata do motor.
// Placar real ou digitado entra no lugar do sorteado.
function final(prep, rnd, rndD, registrar) {
  const S = abrir(prep, rnd, rndD, registrar), F = prep.comp.fases[0], J = prep.jogos, x = prep.fixos, iv = F.jogos === 'idaVolta';
  const melhor = iv ? J[1].c : J[0].c, pior = iv ? J[0].c : J[0].f;
  S.ev.final = [melhor, pior];
  S.passar(prep.s[F.id]);
  const c = confronto({ melhor, pior, tipo: iv ? 'idaVolta' : 'unico', at: S.at, df: S.df, gols: F.jogos === 'neutro' ? prep.neutro : S.gols, rnd, reais: iv ? { ida: x[0], volta: x[1] } : { unico: x[0] }, registro: S.det?.fases, fase: F.id });
  S.cruz.push(c);
  S.ev.titulo = [c.vencedor];
  return fim(S);
}

export const COPAS = { copaDoBrasil, libertadores, sulAmericana, final };

// ------------------------------------------------------------------------ Série D

// Depois dos 16 grupos de seis (turno e returno, passam quatro), tudo em ida e volta:
//   2ª fase   dentro de cada par de grupos vizinhos (A1 com A2, A3 com A4...): 1º × 4º e
//             2º × 3º cruzados; decide em casa o mais bem colocado
//   3ª fase   chave fixa: vencedores dos confrontos 1 × 6, 2 × 5, 3 × 8 e 4 × 7 de cada
//             bloco de oito da 2ª fase
//   oitavas   chave fixa: vencedores 1 × 6, 2 × 5, 3 × 8 e 4 × 7 de cada metade da 3ª fase
//   quartas   os oito são reordenados pela campanha somada: 1 × 8, 4 × 5, 2 × 7 e 3 × 6
//   semis     vencedores de (1 × 8) × (4 × 5) e de (2 × 7) × (3 × 6); os quatro sobem
//   acesso    os perdedores das quartas se enfrentam nos mesmos pares; os dois vencedores sobem
//   final     os vencedores das semifinais
// Da 3ª fase em diante decide em casa quem tem a melhor campanha somada. Conferido com os
// jogos de 2026 da CBF: a chave, a reordenação das quartas e o mando da volta dos 65
// confrontos (test/copas.test.mjs refaz a parte da chave).
const CRUZ_8 = [[0, 5], [1, 4], [2, 7], [3, 6]];
export function serieD(S) {
  const { T, chave, prep, n, at, df, gols, rnd, sigma, volta = 1, base, det, cur = null } = S, pos = new Int16Array(n).fill(-1), dia = prep.diaDaFase || {};
  // o drift de uma fase (duas datas); no sorteio único, o passo vai até a última data da fase
  const passar = ate => { if (sigma > 0) driftDe(n, at, df, sigma, rnd, 2, volta, base?.at0, base?.df0, cur && cur.passo(ate) ? cur : null); };
  const ordens = prep.grupos.map(g => ordenar(T, g, 'cbf', chave));
  ordens.forEach(o => o.forEach((i, p) => { pos[i] = p; }));
  if (det) det.grupos = ordens.map((o, g) => ({ nome: `Grupo ${prep.comp.grupos[g].id}`, linhas: o.map(i => ({ i, P: T.P[i], J: T.J[i], V: T.V[i], SG: T.SG[i], GP: T.GP[i] })) }));
  const ev = {}, cruz = [];
  // cada fase são duas rodadas: o drift das duas entra antes da ida
  const fase = (nome, pares) => { passar(dia[nome]); return pares.map(([m, p]) => { const c = confronto({ melhor: m, pior: p, tipo: 'idaVolta', at, df, gols, rnd, T, registro: det?.fases, fase: nome }); cruz.push(c); return c; }); };
  const campanha = (a, b) => (ordenar(T, [a, b], 'sorteio', chave)[0] === a ? [a, b] : [b, a]);
  const cruzar = (lista, nome) => { const pares = []; for (let b = 0; b < lista.length; b += 8) for (const [x, y] of CRUZ_8) pares.push(campanha(lista[b + x].vencedor, lista[b + y].vencedor)); return fase(nome, pares); };
  const f2pares = [];
  for (let g = 0; g < ordens.length; g += 2) { const a = ordens[g], b = ordens[g + 1]; f2pares.push([a[0], b[3]], [b[1], a[2]], [b[0], a[3]], [a[1], b[2]]); }
  ev.fase2 = f2pares.flat();
  const f2 = fase('fase2', f2pares);
  ev.fase3 = f2.map(c => c.vencedor);
  const f3 = cruzar(f2, 'fase3');
  ev.oitavas = f3.map(c => c.vencedor);
  const oit = cruzar(f3, 'oitavas');
  const o8 = ordenar(T, oit.map(c => c.vencedor), 'sorteio', chave);
  ev.quartas = o8;
  const qf = fase('quartas', [[o8[0], o8[7]], [o8[3], o8[4]], [o8[1], o8[6]], [o8[2], o8[5]]]);
  ev.semi = qf.map(c => c.vencedor);
  const par = (x, y) => campanha(x, y);
  // semifinais e playoff de acesso são da mesma data: um drift só para os oito
  passar(dia.semi);
  const jogar = (nome, [m, p]) => { const c = confronto({ melhor: m, pior: p, tipo: 'idaVolta', at, df, gols, rnd, T, registro: det?.fases, fase: nome }); cruz.push(c); return c; };
  const semis = [jogar('semi', par(qf[0].vencedor, qf[1].vencedor)), jogar('semi', par(qf[2].vencedor, qf[3].vencedor))];
  const acesso = [jogar('acesso', par(qf[0].perdedor, qf[1].perdedor)), jogar('acesso', par(qf[2].perdedor, qf[3].perdedor))];
  ev.final = semis.map(c => c.vencedor);
  const fin = fase('final', [par(ev.final[0], ev.final[1])])[0];
  ev.titulo = [fin.vencedor];
  ev.acesso = ev.semi.concat(acesso.map(c => c.vencedor));
  return { ev, cruz, pos };
}
