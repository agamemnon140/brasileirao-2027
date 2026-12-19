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
//              têm cabeças de chave, como no sorteio de verdade. Sem `potes`, tudo ao acaso. O
//              pote de cada clube sai nos eventos `pote1` a `pote4`.
//   região     na Copa do Brasil, as fases de `comp.sorteio.proximidade` são sorteadas entre
//              adversários próximos (`sorteioRegional`), e a 1ª fase, já sorteada pela CBF,
//              vem pronta em `comp.tabela`.
//   chave      nas copas continentais, as fases prévias como a Conmebol sorteou em 17/12/2026
//              (`comp.chave`): Fases 1, 2 e 3 da Libertadores e a Fase 1 da Sul-Americana têm
//              confrontos e mando fixos, e o placar real ou digitado entra no confronto. Dos grupos
//              em diante o sorteio segue simulado. Sem `chave`, as prévias também são sorteadas.
//   altitude   nas copas continentais, a subida do visitante acima de 1.500 m (decisão 10).
import { boxMuller, poissonRandom } from './core.mjs';
import { novaCampanha, somarJogo, lambdas, ordenar, chaves, confronto, driftDe } from './simulacao.mjs';
import { diaDe, voltaDoClube } from './forma.mjs';
import { mmDe, doConfronto, indexarDepoisDaLiga } from './mataMata.mjs';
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

// Distância em linha reta (km) entre dois pontos [lat, lon], pela fórmula do haversine.
export function distanciaKm([la1, lo1], [la2, lo2]) {
  const r = Math.PI / 180, a = Math.sin((la2 - la1) * r / 2) ** 2 + Math.cos(la1 * r) * Math.cos(la2 * r) * Math.sin((lo2 - lo1) * r / 2) ** 2;
  return 2 * 6371.0088 * Math.asin(Math.sqrt(a));
}

// Os outros clubes da copa em ordem de distância, para cada clube: `perto[a]` (índices).
export function ordemDeDistancia(D, n) {
  return Array.from({ length: n }, (_, a) => Int16Array.from(Array.from({ length: n }, (_, b) => b).filter(b => b !== a).sort((x, y) => D[a * n + x] - D[a * n + y] || x - y)));
}

// Adversários possíveis de cada clube num sorteio por proximidade (regulamento da Copa do
// Brasil de 2027, arts. 13 a 16): os que a fase permite e estão a até `km`; quem fica com
// menos de `minimo` ganha os mais próximos até completar. A relação é simétrica (se A pode
// pegar B, B pode pegar A). `lista`: índices dos clubes; `D[a * n + b]`: distância; `perto`:
// a ordem de distância de cada clube (`ordemDeDistancia`). Devolve, por posição na lista, as
// posições dos adversários possíveis.
export function opcoesRegionais(lista, D, n, perto, km, minimo, proibido) {
  const m = lista.length, pos = new Int16Array(n).fill(-1), liga = new Uint8Array(m * m);
  lista.forEach((a, x) => { pos[a] = x; });
  for (let x = 0; x < m; x++) {
    const a = lista[x];
    let k = 0;
    for (const b of perto[a]) {
      const y = pos[b];
      if (y < 0 || proibido(a, b)) continue;
      if (D[a * n + b] > km && k >= minimo) break;
      liga[x * m + y] = liga[y * m + x] = 1; k++;
    }
  }
  return Array.from({ length: m }, (_, x) => { const l = []; for (let y = 0; y < m; y++) if (liga[x * m + y]) l.push(y); return l; });
}

// Sorteio por proximidade. A diretriz da 1ª fase de 2027: cada clube chamado pega ao acaso um
// dos seus adversários possíveis ainda livres, e o sistema da CBF só oferece os que deixam o
// sorteio fechar. Aqui o efeito é aproximado chamando a cada passo o clube com menos opções
// livres (empate sorteado), e o sorteio recomeça quando alguém fica sem opção (até `TENTATIVAS`
// vezes). Com 800 km nem sempre existe sorteio que feche (no Norte, clubes do mesmo estado não
// se enfrentam e os vizinhos ficam longe): na última tentativa, quem fica sem opção ganha os
// `minimo` mais próximos ainda livres que a fase permite, como a CBF fez com os clubes isolados
// na 1ª fase. Devolve pares de índices, sem mando.
const TENTATIVAS = 12;
export function sorteioRegional(lista, D, n, perto, { km, minimo }, proibido, r) {
  const m = lista.length, adj = opcoesRegionais(lista, D, n, perto, km, minimo, proibido);
  if (m % 2) throw new Error('sorteio regional: número ímpar de clubes');
  const par = new Int16Array(m), livres = new Int16Array(m);
  for (let t = 0; t < TENTATIVAS; t++) {
    const ultima = t === TENTATIVAS - 1;
    par.fill(-1);
    for (let x = 0; x < m; x++) livres[x] = adj[x].length;
    let ok = true;
    for (let feitos = 0; feitos < m / 2; feitos++) {
      let x = -1, min = 1e9, empatados = 0;
      for (let z = 0; z < m; z++) if (par[z] < 0) { if (livres[z] < min) { min = livres[z]; x = z; empatados = 1; } else if (livres[z] === min && r() * ++empatados < 1) x = z; }
      let y = -1;
      if (min > 0) { let k = Math.floor(r() * min); for (const w of adj[x]) if (par[w] < 0 && k-- === 0) { y = w; break; } }
      else if (!ultima) { ok = false; break; }
      else {
        // sem opção livre: os mais próximos ainda livres (que a fase permite, se houver)
        const a = lista[x], perm = [], todos = [];
        for (const b of perto[a]) { const w = lista.indexOf(b); if (w < 0 || par[w] >= 0) continue; todos.push(w); if (!proibido(a, b)) perm.push(w); }
        const c = (perm.length ? perm : todos).slice(0, minimo);
        y = c[Math.floor(r() * c.length)];
      }
      par[x] = y; par[y] = x;
      for (const w of adj[x]) livres[w]--;
      for (const w of adj[y]) livres[w]--;
    }
    if (ok) break;
  }
  const pares = [];
  for (let x = 0; x < m; x++) if (x < par[x]) pares.push([lista[x], lista[par[x]]]);
  return pares;
}

// Dois blocos pelo ranking (5ª fase da Copa do Brasil, art. 17): a metade mais bem colocada
// enfrenta a outra metade, por sorteio. Empate no ranking (inclusive quem está fora dele) vai
// à ordem sorteada. Devolve pares sem mando.
export function sortearBlocos(lista, pontos, r) {
  const o = embaralhar(lista, r).sort((a, b) => pontos[b] - pontos[a]), h = o.length / 2;
  if (!Number.isInteger(h)) throw new Error('blocos: número ímpar de clubes');
  const II = embaralhar(o.slice(h), r);
  return o.slice(0, h).map((a, k) => [a, II[k]]);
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
//   comp.chave     { fase: [{ id, ida, decide }] }: as fases prévias já sorteadas das continentais
//   comp.tabela    os jogos marcados, [{ casa, fora, data, fase, neutro, nome }]: as decisões (formato
//                  'final'), a 1ª fase da Copa do Brasil e, nas continentais, os da chave
//   reais          placares reais ou digitados; só entram em fase de chave conhecida
export function prepararCopa(comp, estado, cfg, reais = []) {
  const { times } = comp, n = times.length, idx = Object.fromEntries(times.map((t, i) => [t, i])), C = estado.clubes;
  const at0 = Float64Array.from(times, t => estado.forca.atk[t]), df0 = Float64Array.from(times, t => estado.forca.def[t]);
  const { total, pesoCasa } = comp.gols, base = { mc: total * pesoCasa, mf: total * (1 - pesoCasa) }, neutro = { mc: total / 2, mf: total / 2 };
  const ind = v => (Array.isArray(v) ? v.map(t => idx[t]) : Object.fromEntries(Object.entries(v).map(([k, l]) => [k, l.map(t => idx[t])])));
  const E = Object.fromEntries(Object.entries(comp.entradas).map(([k, v]) => [k, ind(v)]));
  const pais = times.map(t => C[t].pais || 'BRA');
  // Libertadores: o clube de fora do Brasil e da Argentina joga a copa com o degrau a mais dela
  // (comp.degrauForaBrArg, negativo; decisão de 14/12/2026). Vale também na Libertadores que a
  // Sul-Americana simula para saber quem desce, porque ela é preparada daqui.
  const dg = comp.degrauForaBrArg || 0;
  if (dg) for (let i = 0; i < n; i++) if (pais[i] !== 'BRA' && pais[i] !== 'ARG') { at0[i] *= Math.exp(dg); df0[i] *= Math.exp(-dg); }
  // casa de quem ainda é vaga: sorteada a cada temporada entre as casas dos clubes do país
  const A = comp.altitude || null, casasDe = t => (A && C[t].vaga && C[t].pais ? A.casas[C[t].pais] : null);
  const alt0 = Float64Array.from(times, t => C[t].alt ?? (casasDe(t) ? mediana(casasDe(t)) : 0));
  const vagas = times.map((t, i) => [i, casasDe(t)]).filter(x => x[1]);
  // Decisão com os jogos marcados: o placar que já existe entra no lugar do sorteado e o drift
  // conta só as datas ainda sem placar (a força de agora já leu o jogo real).
  let jogos = [], fixos = null, penaltis = null, reaisMM = null, fasesDoRelogio = comp.fases;
  if (comp.formato === 'final') {
    const T = comp.tabela, F = comp.fases;
    if (!T || F.length !== 1 || F[0].datas.length !== T.length || T.some((j, k) => j.data !== F[0].datas[k])) throw new Error(`${comp.id}: a decisão precisa de uma fase só, com uma data por jogo da tabela`);
    const mapa = new Map(reais.map(g => [`${g.casa}|${g.fora}`, g]));
    fixos = T.map(j => { const g = mapa.get(`${j.casa}|${j.fora}`); return g ? [g.gc, g.gf] : null; });
    if (fixos.filter(Boolean).length !== reais.length) throw new Error(`${comp.id}: placar sem jogo correspondente na tabela`);
    jogos = T.map(j => ({ c: idx[j.casa], f: idx[j.fora], r: j.rodada, data: j.data, neutro: !!j.neutro, nome: j.nome || null }));
    fasesDoRelogio = [{ ...F[0], datas: F[0].datas.filter((d, k) => !fixos[k]) }];
  } else if (comp.formato === 'copaDoBrasil' && comp.tabela) {
    // Fase já sorteada pela CBF (a 1ª): os jogos e mandos marcados. Placar real ou digitado
    // entra no lugar do sorteado; empate com os pênaltis no dado decide por eles, sem eles
    // vai ao sorteio de 50%. Fase com todos os placares não tem mais drift na sua data.
    const T = comp.tabela, chave = g => `${g.casa}|${g.fora}`, mapa = new Map(reais.map(g => [chave(g), g]));
    if (reais.some(g => !T.some(j => chave(j) === chave(g)))) throw new Error(`${comp.id}: placar de um jogo que não está na chave sorteada`);
    jogos = T.map(j => ({ c: idx[j.casa], f: idx[j.fora], r: j.rodada, data: j.data, ...(j.hora ? { hora: j.hora } : {}), neutro: false, nome: j.nome || null, fase: j.fase }));
    if (jogos.some(j => j.c === undefined || j.f === undefined || !comp.fases.some(f => f.id === j.fase))) throw new Error(`${comp.id}: jogo da chave com clube ou fase que não está na copa`);
    fixos = T.map(j => { const g = mapa.get(chave(j)); return g ? [g.gc, g.gf] : null; });
    penaltis = T.map(j => { const g = mapa.get(chave(j)); return g && g.gc === g.gf && g.penC != null && g.penF != null && g.penC !== g.penF ? (g.penC > g.penF ? 'melhor' : 'pior') : null; });
    fasesDoRelogio = comp.fases.map(f => (T.some(j => j.fase === f.id) && T.every((j, k) => j.fase !== f.id || fixos[k]) ? { ...f, datas: [] } : f));
  } else if (comp.chave) {
    // Fases prévias já sorteadas. O placar casa pelo par de clubes e pela fase, como no mata-mata das
    // Séries (engine/mataMata.mjs): vale também para o confronto que só se conhece depois da fase
    // anterior. O digitado na tela vem sem a fase: é a do jogo na tabela.
    const T = comp.tabela || [], marcado = new Map(T.map(j => [`${j.casa}|${j.fora}`, j]));
    const R = reais.map(g => ({ ...g, fase: g.fase || marcado.get(`${g.casa}|${g.fora}`)?.fase }));
    if (R.some(g => !comp.chave[g.fase])) throw new Error(`${comp.id}: placar de um jogo fora das fases já sorteadas; falta a chave oficial`);
    for (const g of R) if (!cabeNaChave(comp.chave, g)) throw new Error(`${comp.id}: placar de ${g.casa} × ${g.fora}, que não é confronto da chave sorteada (${g.fase})`);
    ({ reaisMM } = indexarDepoisDaLiga(comp, idx, R, Object.fromEntries(comp.fases.map(f => [f.id, f.jogos]))));
    jogos = T.map(j => ({ c: idx[j.casa], f: idx[j.fora], r: j.rodada, data: j.data, neutro: false, nome: j.nome, fase: j.fase }));
    const mapa = new Map(R.map(g => [`${g.fase}|${g.casa}|${g.fora}`, g]));
    fixos = T.map(j => { const g = mapa.get(`${j.fase}|${j.casa}|${j.fora}`); return g ? [g.gc, g.gf] : null; });
    // a data da fase (ida ou volta) só deixa de ter drift quando todos os confrontos dela têm placar
    const jogados = (fase, k) => [...(reaisMM || [])].filter(([q, v]) => q.startsWith(`${fase}|`) && v.length > k).length;
    fasesDoRelogio = comp.fases.map(f => (comp.chave[f.id] ? { ...f, datas: f.datas.filter((d, k) => jogados(f.id, k) < comp.chave[f.id].length) } : f));
  } else if (reais.length) throw new Error(`${comp.id}: placar real em copa ainda não entra na simulação; falta a chave oficial`);
  // a volta é do clube: as classes de volta desta copa (a maior primeiro; 1 = solto) e a de cada clube
  const vs = times.map(t => voltaDoClube(estado, t, cfg)), voltas = [...new Set(vs)].sort((a, b) => b - a), s = relogio(fasesDoRelogio, cfg.drift, voltas);
  // Copa do Brasil: distância entre as sedes (sorteio por proximidade), estado, Série B e
  // pontos no ranking da CBF (blocos da 5ª fase) de cada clube
  let D = null;
  if (comp.sedes) {
    const p = times.map(t => comp.sedes[t] || null);
    D = new Float32Array(n * n);
    for (let a = 0; a < n; a++) for (let b = 0; b < n; b++) D[a * n + b] = a === b ? 0 : p[a] && p[b] ? distanciaKm(p[a], p[b]) : Infinity;
  }
  const prep = { comp, times, n, idx, todos: times.map((_, i) => i), at0, df0, base, neutro, E, pais, alt0, vagas, altitude: A,
    D, perto: D ? ordemDeDistancia(D, n) : null, uf: times.map(t => C[t].uf || null), serieB: Uint8Array.from(times, t => (C[t].serie === 'B' ? 1 : 0)), rncPts: comp.rnc ? Float64Array.from(times, t => comp.rnc[t] ?? 0) : null, penaltis,
    gols: A ? golsComAltitude(alt0, base, A.porKm, A.piso) : base, s, voltas, classe: voltas.length > 1 ? Uint8Array.from(vs, v => voltas.indexOf(v)) : null,
    dias: Object.values(s).flat().map(x => x.ate).filter(d => d !== undefined),
    jogos, pares: null, fixos, rodadaReal: 0, rodadas: 0, maxJogos: comp.fases.some(f => f.jogos === 'grupos') ? 6 : 0, nPos: comp.fases.some(f => f.jogos === 'grupos') ? 4 : 0, sigma: cfg.drift,
    // potes: posição de cada clube no ranking da Conmebol e o campeão da edição anterior
    rank: comp.potes ? Float64Array.from(times, t => comp.potes.ordem[t] ?? SEM_RANKING) : null, campeao: comp.potes?.campeao ? idx[comp.potes.campeao] : -1,
    chave: comp.chave ? chaveEmIndices(comp.chave, idx) : null, reaisMM,
    mm: mmDe(estado, cfg) };
  if (comp.potes?.campeao && prep.campeao === undefined) throw new Error(`${comp.id}: o campeão dos potes (${comp.potes.campeao}) não está na competição`);
  if (comp.depende) {
    const outra = estado.comps[comp.depende];
    prep.lib = prepararCopa(outra, estado, cfg, (estado.comPlacar || []).filter(g => g.comp === outra.id)); // quem desce sai também dos placares dela
    prep.deLib = outra.times.map(t => idx[t]);
    if (prep.deLib.some(i => i === undefined)) throw new Error(`${comp.id}: falta clube da ${outra.nome} em times`);
  }
  return prep;
}

// Se um jogo pode ser daquela fase pela chave: um clube de cada lado de um confronto, contando quem
// ainda pode chegar a ele ('E1' vale pelos dois clubes do confronto da Fase 1).
function cabeNaChave(chave, g) {
  const de = (fase, id) => (chave[fase] || []).find(c => c.id === id), lado = x => { const c = de('fase1', x); return c ? [c.ida, c.decide] : [x]; };
  const dos2 = id => { const c = de('fase2', id); return [...lado(c.ida), ...lado(c.decide)]; };
  const pares = g.fase === 'fase3' ? chave.fase3.map(([a, b]) => [dos2(a), dos2(b)]) : chave[g.fase].map(c => [lado(c.ida), lado(c.decide)]);
  return pares.some(([a, b]) => (a.includes(g.casa) && b.includes(g.fora)) || (b.includes(g.casa) && a.includes(g.fora)));
}

// A chave das prévias em índices: em cada confronto, { ida, decide } é o índice do clube ou, na Fase 2
// da Libertadores, ~k: o vencedor do k-ésimo confronto da Fase 1. Fase 3: pares de confrontos da Fase 2.
function chaveEmIndices(chave, idx) {
  const ordem = l => Object.fromEntries(l.map((c, k) => [c.id, k])), e1 = ordem(chave.fase1);
  const i = x => { if (idx[x] !== undefined) return idx[x]; if (e1[x] !== undefined) return ~e1[x]; throw new Error(`chave: ${x} não é clube nem confronto da Fase 1`); };
  const lado = l => l.map(c => ({ ida: i(c.ida), decide: i(c.decide) }));
  if (!chave.fase2) return { fase1: lado(chave.fase1) };
  const c2 = ordem(chave.fase2);
  return { fase1: lado(chave.fase1), fase2: lado(chave.fase2), fase3: chave.fase3.map(([a, b]) => [c2[a], c2[b]]) };
}

// ------------------------------------------------------------------------ peças

// O estado de uma temporada de copa em curso.
const MATA_MATA = new Set(['oitavas', 'quartas', 'semi', 'final']);
function abrir(prep, rnd, rndD, registrar) {
  const { n } = prep, at = Float64Array.from(prep.at0), df = Float64Array.from(prep.df0), alt = Float64Array.from(prep.alt0);
  for (const [i, cand] of prep.vagas) alt[i] = cand[Math.floor(rndD() * cand.length)];
  const A = prep.altitude, gols = A ? golsComAltitude(alt, prep.base, A.porKm, A.piso) : prep.base;
  const S = { prep, n, at, df, alt, gols, rnd, rndD, ev: {}, cruz: [], det: registrar ? { liga: [], fases: [], grupos: null } : null, cur: prep.unico ? prep.unico.abrir() : null };
  // um confronto: `a` é quem manda o jogo único ou decide em casa. `prep.ajusteMataMata`
  // (opcional, força a mais no log por clube): soma-se só nos confrontos de oitavas em diante.
  const mm = prep.ajusteMataMata || null;
  S.jogar = (a, b, tipo, fase, reais = null) => {
    const k = mm && MATA_MATA.has(fase) && (mm[a] || mm[b]), guarda = k ? [at[a], df[a], at[b], df[b]] : null;
    if (k) { at[a] *= Math.exp(mm[a]); df[a] *= Math.exp(-mm[a]); at[b] *= Math.exp(mm[b]); df[b] *= Math.exp(-mm[b]); }
    const c = confronto({ melhor: a, pior: b, tipo: tipo === 'idaVolta' ? 'idaVolta' : 'unico', at, df, gols: tipo === 'neutro' ? prep.neutro : gols, rnd, reais, registro: S.det?.fases, fase, mm: prep.mm });
    if (k) [at[a], df[a], at[b], df[b]] = guarda;
    S.cruz.push(c);
    return c;
  };
  S.passar = passo => driftLog(n, at, df, passo, rnd, prep.at0, prep.df0, prep.classe, S.cur);
  return S;
}

// Uma fase prévia de ida e volta já sorteada: `pares` é [[quem decide em casa, o outro]...]. O placar
// real do par, quando há, entra no lugar do sorteado.
function faseSorteada(S, fase, pares) {
  S.ev[fase] = pares.flat(); S.passar(S.prep.s[fase]);
  return pares.map(([a, b]) => { const x = doConfronto(S.prep.reaisMM, fase, a, b, 'idaVolta'); return S.jogar(x.melhor, x.pior, 'idaVolta', fase, x.reais); });
}

const RODIZIO_4 = turnoEReturno([0, 1, 2, 3]); // seis rodadas, todo par em cada casa

// Fase de grupos de quatro, turno e returno: sorteia os grupos, joga as seis rodadas e
// devolve a ordem de cada grupo. Desempate da Conmebol desde 2026 (ver `ordenar`).
function faseDeGrupos(S, clubes, isentos, passos, nomeDaFase) {
  const { prep, n, at, df, gols, rnd, rndD } = S, livre = new Set(isentos);
  const paisDe = i => prep.pais[i], isento = i => livre.has(i);
  // com potes, o pote de cada clube fica nos eventos (`pote1` a `pote4`): na Sul-Americana eles só
  // se fecham depois da Fase 1, e a tela mostra a chance de cada clube em cada pote
  const potes = prep.rank ? montarPotes(clubes.filter(i => !livre.has(i)), isentos, prep.rank, prep.campeao, rndD) : null;
  if (potes) potes.forEach((p, k) => { S.ev[`pote${k + 1}`] = p; });
  const grupos = potes ? sortearGruposComPotes(potes, rndD, paisDe, isento) : sortearGrupos(clubes, clubes.length / 4, 4, rndD, paisDe, isento);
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
  for (let g = 0; g < ordens.length; g++) for (let p = 0; p < 4; p++) { const i = ordens[g][p]; S.pos[i] = p; S.pts[i] = T.P[i]; if (S.vit) S.vit[i] = T.V[i]; for (let q = p + 1; q < 4; q++) S.cruz.push({ fase: nomeDaFase, melhor: i, pior: ordens[g][q] }); }
  if (S.det) { S.det.liga = reg; S.det.grupos = ordens.map((o, g) => ({ nome: `Grupo ${String.fromCharCode(65 + g)}`, linhas: o.map(i => ({ i, P: T.P[i], J: T.J[i], V: T.V[i], SG: T.SG[i], GP: T.GP[i] })) })); }
  return { T, chave, ordens };
}

// Oitavas em diante de uma copa continental. `cabecas` enfrentam `desafiantes` por sorteio e
// decidem em casa. `mesmoGrupo(a, b)`, quando dado, veta o par de clubes que vieram do mesmo
// grupo: o sorteio se repete até não sair nenhum (cada líder tem um só vice vetado, então sempre
// há sorteio possível). Dali em diante o reencontro vale. Depois, sorteio a cada fase e decide em casa quem tem a melhor semente
// (`semente[i]`, menor é melhor). Final em jogo único e campo neutro.
function mataMataContinental(S, cabecas, desafiantes, semente, mesmoGrupo = null) {
  const { prep, rndD, ev } = S;
  let d = embaralhar(desafiantes, rndD);
  while (mesmoGrupo && d.some((x, k) => mesmoGrupo(cabecas[k], x))) d = embaralhar(desafiantes, rndD);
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

// `vitLiga`: vitórias na fase de grupos (com `ptsLiga`, dá os empates: o ranking da Conmebol conta os dois)
const fim = S => ({ pos: S.pos || null, ptsLiga: S.pts || null, vitLiga: S.vit || null, ev: S.ev, cruz: S.cruz, geral: null, detalhe: S.det });

// ------------------------------------------------------------------------ Copa do Brasil

// 128 clubes (regulamento de 2027). Quatro fases em jogo único, depois ida e volta até a
// semifinal e final em jogo único, em campo neutro; empate vai aos pênaltis. Quem entra em cada
// fase está em `comp.entradas`. Como sai cada confronto, por fase (`comp.sorteio`):
//   já sorteada     os jogos de `comp.tabela` (a 1ª fase), com o mandante da CBF
//   proximidade     sorteio entre adversários próximos (`sorteioRegional`), com as restrições da
//                   fase: `mesmoEstado`, `serieB` (dois da Série B do ano) e `entramJuntos` (dois
//                   que entram na própria fase); em `mandaQuemEntra`, quem entra na fase manda
//   blocos          a metade mais bem colocada no ranking da CBF contra a outra metade
//   livre           sorteio sem restrição
// Fora a 1ª fase e quem entra mandando, o mando é sorteado.
function copaDoBrasil(prep, rnd, rndD, registrar) {
  const S = abrir(prep, rnd, rndD, registrar), { comp, E, D, n, uf, serieB } = prep, R = comp.sorteio || {}, P = R.proximidade;
  let vivos = [];
  for (const f of comp.fases) {
    const entram = E[f.id] || [];
    vivos = vivos.concat(entram);
    S.ev[f.id] = vivos;
    S.passar(prep.s[f.id]);
    const marcados = [];
    prep.jogos.forEach((j, k) => { if (j.fase === f.id) marcados.push(k); });
    if (marcados.length) {
      if (2 * marcados.length !== vivos.length) throw new Error(`${comp.id}: a chave da ${f.nome} não cobre os ${vivos.length} clubes dela`);
      vivos = marcados.map(k => { const j = prep.jogos[k], x = prep.fixos[k]; return S.jogar(j.c, j.f, f.jogos, f.id, x ? { unico: x, penaltis: prep.penaltis[k] } : null).vencedor; });
      continue;
    }
    let pares, moeda = true, manda = null;
    if (P && D && P.fases.includes(f.id)) {
      const regras = (R.restricoes || {})[f.id] || [], novo = new Set(entram);
      const proibido = (a, b) => (regras.includes('mesmoEstado') && uf[a] === uf[b]) || (regras.includes('serieB') && serieB[a] === 1 && serieB[b] === 1) || (regras.includes('entramJuntos') && novo.has(a) && novo.has(b));
      pares = sorteioRegional(vivos, D, n, prep.perto, { km: P.km, minimo: P.minimo }, proibido, rndD);
      if ((R.mandaQuemEntra || []).includes(f.id)) manda = novo;
    } else if ((R.blocosPeloRanking || []).includes(f.id) && prep.rncPts) pares = sortearBlocos(vivos, prep.rncPts, rndD);
    else { pares = sortearPares(vivos, rndD); moeda = false; } // a ordem do par já é sorteada
    vivos = pares.map(([a, b]) => {
      const casa = manda && manda.has(a) !== manda.has(b) ? (manda.has(a) ? a : b) : moeda && rndD() < 0.5 ? b : a;
      return S.jogar(casa, casa === a ? b : a, f.jogos, f.id).vencedor;
    });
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
  S.pos = new Int16Array(n).fill(-1); S.pts = new Int16Array(n); S.vit = new Int16Array(n);
  // Com potes, as Fases 1 e 2 têm cabeças de chave: a metade mais bem colocada no ranking entre
  // os que entram na fase (quem vem da fase anterior nunca é cabeça). A Fase 3 não tem.
  const previa = (lista, fase, proibido, entram = null, vindos = []) => {
    ev[fase] = lista; S.passar(prep.s[fase]);
    let pares;
    if (prep.rank && entram) { const o = embaralhar(entram, rndD).sort((a, b) => prep.rank[a] - prep.rank[b]), k = lista.length / 2; pares = sortearComCabecas(o.slice(0, k), o.slice(k).concat(vindos), rndD, proibido); }
    else pares = sortearPares(lista, rndD, proibido);
    return pares.map(([a, b]) => S.jogar(a, b, 'idaVolta', fase));
  };
  let f3;
  if (prep.chave) {
    const K = prep.chave, f1 = faseSorteada(S, 'fase1', K.fase1.map(c => [c.decide, c.ida])), quem = x => (x < 0 ? f1[~x].vencedor : x);
    const f2 = faseSorteada(S, 'fase2', K.fase2.map(c => [quem(c.decide), quem(c.ida)]));
    // Fase 3: a chave é fixa, e a volta é na casa do mais bem colocado no ranking da Conmebol
    f3 = faseSorteada(S, 'fase3', K.fase3.map(([x, y]) => { const a = f2[x].vencedor, b = f2[y].vencedor; return prep.rank[a] <= prep.rank[b] ? [a, b] : [b, a]; }));
  } else {
    const f1 = previa(E.fase1, 'fase1', null, E.fase1), v1 = f1.map(c => c.vencedor);
    const f2 = previa(E.fase2.concat(v1), 'fase2', (a, b) => pais[a] === pais[b], E.fase2, v1);
    f3 = previa(f2.map(c => c.vencedor), 'fase3');
  }
  const vindos = f3.map(c => c.vencedor);
  ev.grupos = E.grupos.concat(vindos);
  const { T, chave, ordens } = faseDeGrupos(S, ev.grupos, vindos, prep.s.grupos, 'grupos');
  const desce = { grupos: f3.map(c => c.perdedor), playoff: ordens.map(o => o[2]) };
  ev.sula = desce.grupos.concat(desce.playoff);
  if (!soAteOsGrupos) {
    const lideres = ordenar(T, ordens.map(o => o[0]), 'conmebol', chave), vices = ordenar(T, ordens.map(o => o[1]), 'conmebol', chave), semente = new Int16Array(n);
    lideres.concat(vices).forEach((i, k) => { semente[i] = k; });
    // a proibição é do regulamento da edição (Manual de Clubes de 2027, 2.2.3.2): vem da definição da fase
    const viceDe = new Map(ordens.map(o => [o[0], o[1]])), veta = prep.comp.fases.find(f => f.id === 'oitavas').semMesmoGrupo;
    mataMataContinental(S, lideres, vices, semente, veta ? (a, b) => viceDe.get(a) === b : null);
  }
  return { ...fim(S), desce, alt: S.alt };
}

// ------------------------------------------------------------------------ Sul-Americana

// 44 clubes diretos e 12 que descem da Libertadores. Fase 1: oito países, quatro clubes cada,
// dois confrontos nacionais em jogo único. Grupos: 16 vencedores + 6 do Brasil + 6 da
// Argentina + os 4 eliminados da Fase 3 da Libertadores. O líder de cada grupo vai às
// oitavas; o vice enfrenta um terceiro de grupo da Libertadores no playoff. Nas oitavas o líder
// pode reencontrar o vice do próprio grupo: a proibição de 2027 é só da Libertadores.
// A Libertadores é simulada junto, até o fim dos grupos, só para dizer quem desce: a força
// com que o clube chega aqui é a da própria Sul-Americana, não a que ele tinha lá.
// `libPronta`: a Libertadores da mesma temporada, já sorteada (a visão de 2028 sorteia as duas
// e precisa que quem desce seja quem caiu lá: sem isso um clube podia ser campeão de uma e
// jogar o playoff da outra no mesmo ano).
function sulAmericana(prep, rnd, rndD, registrar, libPronta = null) {
  const L = libPronta || libertadores(prep.lib, rnd, rndD, false, true), S = abrir(prep, rnd, rndD, registrar), { E, n } = prep, { ev } = S, m = prep.deLib;
  prep.lib.vagas.forEach(([i]) => { S.alt[m[i]] = L.alt[i]; });
  S.pos = new Int16Array(n).fill(-1); S.pts = new Int16Array(n); S.vit = new Int16Array(n);
  // Fase 1 entre clubes do mesmo país: jogo único de 2023 a 2026, ida e volta em 2027 (vale o
  // que a definição da competição disser). Sem a chave, pares e mando sorteados em cada país.
  let venc;
  if (prep.chave) venc = faseSorteada(S, 'fase1', prep.chave.fase1.map(c => [c.decide, c.ida])).map(c => c.vencedor);
  else {
    ev.fase1 = Object.values(E.fase1).flat();
    S.passar(prep.s.fase1);
    const tipoDaFase1 = prep.comp.fases.find(f => f.id === 'fase1').jogos;
    venc = Object.values(E.fase1).flatMap(doPais => sortearPares(doPais, rndD).map(([a, b]) => S.jogar(a, b, tipoDaFase1, 'fase1').vencedor));
  }
  const daLib = L.desce.grupos.map(i => m[i]);
  ev.grupos = E.grupos.concat(venc, daLib);
  const { T, chave, ordens } = faseDeGrupos(S, ev.grupos, daLib, prep.s.grupos, 'grupos');
  const lideres = ordenar(T, ordens.map(o => o[0]), 'conmebol', chave), vices = ordens.map(o => o[1]), terceiros = embaralhar(L.desce.playoff.map(i => m[i]), rndD);
  ev.playoff = vices.concat(terceiros);
  S.passar(prep.s.playoff);
  // no playoff a volta é na casa do vice da Sul-Americana: foi assim nos 32 confrontos de 2023 a 2026
  const classificados = vices.map((v, k) => S.jogar(v, terceiros[k], 'idaVolta', 'playoff').vencedor);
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
  const c = confronto({ melhor, pior, tipo: iv ? 'idaVolta' : 'unico', at: S.at, df: S.df, gols: F.jogos === 'neutro' ? prep.neutro : S.gols, rnd, reais: iv ? { ida: x[0], volta: x[1] } : { unico: x[0] }, registro: S.det?.fases, fase: F.id, mm: prep.mm });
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
  const fase = (nome, pares) => { passar(dia[nome]); return pares.map(([m, p]) => { const c = confronto({ ...doConfronto(prep.reaisMM, nome, m, p, 'idaVolta'), tipo: 'idaVolta', at, df, gols, rnd, T, registro: det?.fases, fase: nome, mm: prep.mm }); cruz.push(c); return c; }); };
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
  const jogar = (nome, [m, p]) => { const c = confronto({ ...doConfronto(prep.reaisMM, nome, m, p, 'idaVolta'), tipo: 'idaVolta', at, df, gols, rnd, T, registro: det?.fases, fase: nome, mm: prep.mm }); cruz.push(c); return c; };
  const semis = [jogar('semi', par(qf[0].vencedor, qf[1].vencedor)), jogar('semi', par(qf[2].vencedor, qf[3].vencedor))];
  const acesso = [jogar('acesso', par(qf[0].perdedor, qf[1].perdedor)), jogar('acesso', par(qf[2].perdedor, qf[3].perdedor))];
  ev.final = semis.map(c => c.vencedor);
  const fin = fase('final', [par(ev.final[0], ev.final[1])])[0];
  ev.titulo = [fin.vencedor];
  ev.acesso = ev.semi.concat(acesso.map(c => c.vencedor));
  return { ev, cruz, pos };
}
