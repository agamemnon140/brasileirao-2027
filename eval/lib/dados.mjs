// Base de jogos do futebol brasileiro para os backtests: Séries A a D de 2021 a 2026 e Copa
// do Brasil de 2022 a 2026, tudo da API do site da CBF.
//
//   data/cbf/<A|B|C|D|CB>/<ano>.json     coletado pelo workflow "Coletar dados" em 03/12/2026,
//                                        um registro por jogo, com data, placar, pênaltis e estádio
//
// O que este módulo resolve, e que todo estudo precisa igual:
//   identidade  a CBF dá um id novo ao clube que vira SAF, e às vezes os dois ids convivem no
//               mesmo ano (um na liga, outro na copa). Dois ids são o mesmo clube quando têm o
//               mesmo nome (a menos de "SAF", "FC"...), mandam jogos na mesma cidade e UF e
//               nunca aparecem na mesma competição do mesmo ano. O nome sozinho não basta:
//               há dois Américas, dois Vascos, Botafogo do Rio e de Ribeirão.
//   divisão     em que série nacional o clube joga em cada ano (ou nenhuma)
//   campanha    pontos por jogo na fase de liga, em relação à média da própria liga
//   UF          o estado do clube, tirado do estádio dos jogos em casa

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const CBF = path.join(RAIZ, 'data', 'cbf');
export const SERIES = ['A', 'B', 'C', 'D'];
export const NIVEL = { A: 0, B: 1, C: 2, D: 3, N: 4 };
const num = v => (v === null || v === undefined || v === '' || Number.isNaN(Number(v)) ? null : Number(v));

const isoDeBr = s => { const m = /(\d{2})\/(\d{2})\/(\d{4})/.exec(String(s || '')); return m ? `${m[3]}-${m[2]}-${m[1]}` : null; };
const ufDoLocal = s => { const m = /-\s*([A-Z]{2})\s*$/.exec(String(s || '').trim()); return m ? m[1] : null; };
const semAcento = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
const cidadeDoLocal = s => { const p = String(s || '').split(' - ').map(x => x.trim()).filter(Boolean); return p.length >= 3 ? semAcento(p[p.length - 2]) : null; };

function cbfJson(comp, ano) {
  const arq = path.join(CBF, comp, `${ano}.json`);
  if (!fs.existsSync(arq)) return [];
  return JSON.parse(fs.readFileSync(arq, 'utf8')).jogos.map(g => ({
    comp, ano, grupo: g.grupo, rodada: Number(g.rodada) || g.rodada_pedida, data: isoDeBr(g.data), idJogo: g.id_jogo,
    casaId: String(g.mandante.id), casaNome: g.mandante.nome, foraId: String(g.visitante.id), foraNome: g.visitante.nome,
    gc: num(g.mandante.gols), gf: num(g.visitante.gols), penC: num(g.mandante.panaltis), penF: num(g.visitante.panaltis),
    uf: ufDoLocal(g.local), cidade: cidadeDoLocal(g.local),
  }));
}

export const normNome = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
  .replace(/\b(saf|s\.?a\.?f\.?|futebol|clube|esporte|club|de|do|da|e|regatas|fc|ec|sc|sociedade|anonima|ltda)\b/g, ' ')
  .replace(/[^a-z ]/g, ' ').replace(/\s+/g, ' ').trim();

// Pares que a regra automática não resolve, conferidos a mão (id novo: id antigo) e pares que
// ela juntaria mas são clubes diferentes ("idA|idB").
export const LIGA_MANUAL = {
  64810: '20090', // Grêmio Esportivo Brasil SAF (Pelotas, 2026) é o Brasil de Pelotas
};
// UF de quem só jogou fora de casa (eliminado na estreia da Copa do Brasil como visitante).
const UF_MANUAL = { 63954: 'MS' /* Pantanal SAF */, 61926: 'SP' /* Primavera, de Indaiatuba */, 35938: 'PA' /* Bragantino do Pará */ };
export const SEPARA_MANUAL = new Set([]);

// Os doze clubes do "G12", por padrão no nome e UF (o id da CBF muda quando o clube vira SAF).
const G12 = [[/flamengo/, 'RJ'], [/fluminense/, 'RJ'], [/vasco/, 'RJ'], [/^botafogo/, 'RJ'], [/^sao paulo/, 'SP'], [/corinthians/, 'SP'], [/palmeiras/, 'SP'], [/^santos/, 'SP'],
  [/^gremio$/, 'RS'], [/internacional/, 'RS'], [/^atletico/, 'MG'], [/cruzeiro/, 'MG']];

const moda = v => { const e = Object.entries(v || {}).sort((a, b) => b[1] - a[1]); return e.length ? e[0][0] : null; };

// Devolve { mapa: id → id raiz, pendentes: pares parecidos que NÃO foram ligados, perfil }.
export function aliases(jogos) {
  const P = {};
  const de = (id, nome) => (P[id] ||= { id, nome, anos: new Set(), comps: new Set(), ufV: {}, cidV: {} });
  for (const g of jogos) {
    const c = de(g.casaId, g.casaNome), f = de(g.foraId, g.foraNome);
    for (const x of [c, f]) { x.anos.add(g.ano); x.comps.add(`${g.ano}|${g.comp}`); }
    c.nome = g.casaNome; f.nome = g.foraNome;
    if (g.uf) c.ufV[g.uf] = (c.ufV[g.uf] || 0) + 1;
    if (g.cidade) c.cidV[g.cidade] = (c.cidV[g.cidade] || 0) + 1;
  }
  const ids = Object.keys(P);
  for (const x of Object.values(P)) { x.norm = normNome(x.nome); x.saf = /\bs\.?a\.?f\b/i.test(x.nome); x.uf = moda(x.ufV); x.cidade = moda(x.cidV); x.prim = Math.min(...x.anos); }
  const pai = Object.fromEntries(ids.map(i => [i, i]));
  const raiz = i => { while (pai[i] !== i) i = pai[i] = pai[pai[i]]; return i; };
  const une = (a, b) => { const ra = raiz(a), rb = raiz(b); if (ra === rb) return; const [velho, novo] = P[ra].prim < P[rb].prim || (P[ra].prim === P[rb].prim && Number(ra) < Number(rb)) ? [ra, rb] : [rb, ra]; pai[novo] = velho; };
  const mesmoNome = (a, b) => a.norm === b.norm || ((a.saf || b.saf) && (a.norm.startsWith(b.norm + ' ') || b.norm.startsWith(a.norm + ' ')));
  const pendentes = [];
  const porNome = {};
  for (const x of Object.values(P)) (porNome[x.norm.split(' ')[0]] ||= []).push(x);
  for (const grupo of Object.values(porNome)) for (let i = 0; i < grupo.length; i++) for (let j = i + 1; j < grupo.length; j++) {
    const a = grupo[i], b = grupo[j];
    if (!mesmoNome(a, b) || SEPARA_MANUAL.has(`${a.id}|${b.id}`) || SEPARA_MANUAL.has(`${b.id}|${a.id}`)) continue;
    const juntos = [...a.comps].some(k => b.comps.has(k));
    if (juntos) continue; // na mesma competição do mesmo ano: clubes diferentes
    if (a.uf && b.uf && a.uf !== b.uf) continue; // homônimos de estados diferentes
    if (a.uf && b.uf && a.cidade && b.cidade && a.cidade === b.cidade) { une(a.id, b.id); continue; }
    pendentes.push(`${a.id} ${a.nome} [${a.cidade || '?'}-${a.uf || '?'} ${[...a.anos].sort().join(',')}] ~ ${b.id} ${b.nome} [${b.cidade || '?'}-${b.uf || '?'} ${[...b.anos].sort().join(',')}]`);
  }
  for (const [novo, velho] of Object.entries(LIGA_MANUAL)) if (P[novo] && P[velho]) une(novo, velho);
  // junção que pôs dois ids da mesma competição e ano no mesmo clube é erro: denuncia
  const conflitos = [], porRaiz = {};
  for (const i of ids) (porRaiz[raiz(i)] ||= []).push(i);
  for (const [r, membros] of Object.entries(porRaiz)) {
    const visto = {};
    for (const m of membros) for (const k of P[m].comps) { if (visto[k] && visto[k] !== m) conflitos.push(`${r}: ${visto[k]} e ${m} em ${k}`); visto[k] = m; }
  }
  return { mapa: Object.fromEntries(ids.map(i => [i, raiz(i)])), pendentes, conflitos, perfil: P, grupos: Object.values(porRaiz).filter(m => m.length > 1) };
}

// Um grupo é "fase de liga" quando tem jogos bastantes para ser pontos corridos: Séries A e B
// (380), C (190; 90 por grupo em 2021), grupos da D (56 até 2025, 30 em 2026). Quadrangular
// da C (12), playoff da B (4) e mata-matas ficam abaixo do corte.
const MIN_LIGA = 28;

let memo = null;
export function carregarBrasil() {
  if (memo) return memo;
  const brutos = [];
  for (const s of SERIES) for (let a = 2021; a <= 2026; a++) {
    const j = cbfJson(s, a);
    if (!j.length) throw new Error(`dados: falta data/cbf/${s}/${a}.json`);
    brutos.push(...j);
  }
  for (let a = 2022; a <= 2026; a++) brutos.push(...cbfJson('CB', a));
  const al = aliases(brutos);
  const raiz = id => al.mapa[id] ?? id;
  const porGrupo = {};
  for (const g of brutos) { g.casa = raiz(g.casaId); g.fora = raiz(g.foraId); (porGrupo[`${g.ano}|${g.comp}|${g.grupo}`] ||= []).push(g); }
  for (const js of Object.values(porGrupo)) { const liga = js[0].comp !== 'CB' && js.length >= MIN_LIGA; js.forEach(g => { g.liga = liga; }); }

  const nomes = {}, ufVotos = {};
  for (const g of [...brutos].sort((a, b) => a.ano - b.ano)) {
    nomes[g.casa] = g.casaNome; nomes[g.fora] = g.foraNome;
    if (g.uf) ((ufVotos[g.casa] ||= {})[g.uf] = (ufVotos[g.casa][g.uf] || 0) + 1);
  }
  const uf = {};
  for (const [c, v] of Object.entries(ufVotos)) uf[c] = Object.entries(v).sort((a, b) => b[1] - a[1])[0][0];
  for (const [id, u] of Object.entries(UF_MANUAL)) if (!uf[raiz(id)]) uf[raiz(id)] = u;

  // divisão e campanha por clube e ano
  const serieDe = {}, campanha = {};
  for (const [chave, js] of Object.entries(porGrupo)) {
    const [ano, comp] = chave.split('|');
    if (comp === 'CB') continue;
    for (const g of js) for (const c of [g.casa, g.fora]) ((serieDe[ano] ||= {})[c] = comp);
    if (!js[0].liga) continue;
    const t = {};
    for (const g of js) {
      if (g.gc === null || g.gf === null) continue;
      for (const [c, gp, gs] of [[g.casa, g.gc, g.gf], [g.fora, g.gf, g.gc]]) { const x = (t[c] ||= { j: 0, p: 0, gp: 0, gs: 0 }); x.j++; x.gp += gp; x.gs += gs; x.p += gp > gs ? 3 : gp === gs ? 1 : 0; }
    }
    const ids = Object.keys(t), mP = ids.reduce((a, i) => a + t[i].p / t[i].j, 0) / ids.length;
    const ord = [...ids].sort((a, b) => t[b].p / t[b].j - t[a].p / t[a].j || (t[b].gp - t[b].gs) - (t[a].gp - t[a].gs) || t[b].gp - t[a].gp);
    // ordem do ataque (mais gols por jogo) e da defesa (menos gols sofridos por jogo); empatados dividem a posição
    const lugar = f => { const v = ids.map(f).sort((a, b) => a - b); return i => v.indexOf(f(i)) + 1; }, ataque = lugar(i => -t[i].gp / t[i].j), defesa = lugar(i => t[i].gs / t[i].j);
    ids.forEach(i => { (campanha[ano] ||= {})[i] = { serie: comp, grupo: js[0].grupo, j: t[i].j, p: t[i].p, gp: t[i].gp, gs: t[i].gs, ataque: ataque(i), defesa: defesa(i), ppj: t[i].p / t[i].j, dev: t[i].p / t[i].j - mP, pos: ord.indexOf(i) + 1, n: ids.length }; });
  }
  const divisao = (clube, ano) => (serieDe[ano] && serieDe[ano][clube]) || 'N';
  // G12: entre os clubes que já jogaram Série A ou B no período, um por padrão
  const grandes = new Set(), elite = [...new Set(Object.values(serieDe).flatMap(o => Object.keys(o).filter(c => o[c] === 'A' || o[c] === 'B')))];
  for (const [re, u] of G12) { const c = elite.filter(id => uf[id] === u && re.test(normNome(nomes[id]))); if (c.length !== 1) throw new Error(`dados: G12 ${re} ${u} casou com ${c.length} clubes`); grandes.add(c[0]); }
  // G4 da Série A nos quatro anos antes do último (de ano−5 a ano−2), para a força de partida
  // (eval/elite.mjs, 13/12/2026). A base da CBF começa em 2021; os anos de antes vêm da base
  // longa da Série A (eval/dados/serie_a_longa.json), com o clube traduzido pelos pontos e gols.
  const g4 = g4DaSerieA(campanha);
  // Intervalo da Série A (14/12/2026, eval/memoria_intervalo.mjs): dias da última rodada do ano
  // anterior à primeira do ano. Flamengo e Palmeiras: o bônus que tomou o lugar do G4.
  const diaA = {}; for (const g of brutos) if (g.comp === 'A' && g.data) { const d = Date.parse(g.data + 'T12:00:00Z') / 864e5, x = (diaA[g.ano] ||= { ini: Infinity, ultRodada: 0, fim: 0 }); x.ini = Math.min(x.ini, d); if (g.rodada > x.ultRodada) { x.ultRodada = g.rodada; x.fim = d; } else if (g.rodada === x.ultRodada) x.fim = Math.max(x.fim, d); }
  const intervaloDe = ano => (diaA[ano] && diaA[ano - 1] ? Math.round(diaA[ano].ini - diaA[ano - 1].fim) : null);
  const flaPal = new Set(); for (const [re, u] of [[/^flamengo$/, 'RJ'], [/^palmeiras$/, 'SP']]) { const c = elite.filter(id => uf[id] === u && re.test(normNome(nomes[id]))); if (c.length !== 1) throw new Error(`dados: ${re} ${u} casou com ${c.length} clubes`); flaPal.add(c[0]); }
  // Situação do clube ao começar o ano: de onde veio e o que fez no ano anterior.
  const situacao = (clube, ano) => {
    const div = divisao(clube, ano), ant = divisao(clube, ano - 1), ca = campanha[ano - 1] && campanha[ano - 1][clube];
    const tipo = div === 'N' ? 'N' : ant === 'N' ? 'novo' : NIVEL[ant] < NIVEL[div] ? 'caiu' : NIVEL[ant] > NIVEL[div] ? 'subiu' : 'ficou';
    // posAnt e devAnt: posição e desvio na fase de liga do ano anterior, em qualquer série
    return { div, ant, tipo, dev: tipo === 'ficou' && ca ? ca.dev : 0, uf: uf[clube] || null, posAnt: ca ? ca.pos : null, devAnt: ca ? ca.dev : null, g12: grandes.has(clube), g4: g4.antes(clube, ano), intervalo: intervaloDe(ano), flaPal: flaPal.has(clube) };
  };
  const jogos = brutos.filter(g => g.data).sort((a, b) => a.data.localeCompare(b.data) || Number(a.idJogo) - Number(b.idJogo));
  memo = { jogos, semData: brutos.filter(g => !g.data), nomes, uf, serieDe, campanha, divisao, situacao, aliases: al, raiz, grandes, g4, intervaloDe, flaPal };
  return memo;
}

// Posições da Série A de cada ano na base longa e a tradução do clube da CBF para o nome de lá.
// A ordem é a da base longa e a da campanha acima: pontos, saldo, gols pró. A tradução casa,
// em cada ano de 2021 a 2026, os pontos, gols pró e gols contra de cada clube; tem de casar
// os vinte, um a um, e o mesmo id não pode virar dois nomes.
export const G4_ANOS = 4;
function g4DaSerieA(campanha) {
  const bruto = JSON.parse(fs.readFileSync(path.join(RAIZ, 'eval', 'dados', 'serie_a_longa.json'), 'utf8')), pos = {}, tabela = {};
  for (const t of bruto.temporadas) {
    const c = Object.fromEntries(t.clubes.map(n => [n, { p: 0, gp: 0, gs: 0 }]));
    for (const [, , i, j, gc, gf] of t.jogos) { const a = c[t.clubes[i]], b = c[t.clubes[j]]; a.gp += gc; a.gs += gf; b.gp += gf; b.gs += gc; if (gc > gf) a.p += 3; else if (gc < gf) b.p += 3; else { a.p++; b.p++; } }
    const ordem = [...t.clubes].sort((x, y) => c[y].p - c[x].p || (c[y].gp - c[y].gs) - (c[x].gp - c[x].gs) || c[y].gp - c[x].gp);
    pos[t.ano] = Object.fromEntries(ordem.map((n, k) => [n, k + 1])); tabela[t.ano] = c;
  }
  // Dois clubes com os mesmos pontos e gols no mesmo ano (acontece) se resolvem pelos outros anos:
  // primeiro os casos únicos, depois os empatados com o que já se sabe de cada um.
  const nomeDe = {}, pendentes = [];
  for (const [ano, cs] of Object.entries(campanha)) {
    if (!tabela[ano]) continue;
    for (const [id, x] of Object.entries(cs).filter(([, y]) => y.serie === 'A')) {
      const k = Object.entries(tabela[ano]).filter(([, y]) => y.p === x.p && y.gp === x.gp && y.gs === x.gs).map(([n]) => n);
      if (k.length === 1) { if (nomeDe[id] && nomeDe[id] !== k[0]) throw new Error(`dados: G4 — clube ${id} virou ${nomeDe[id]} e ${k[0]}`); nomeDe[id] = k[0]; }
      else pendentes.push({ id, ano, k });
    }
  }
  for (const { id, ano, k } of pendentes) {
    const usados = new Set(Object.entries(nomeDe).filter(([i]) => i !== id).map(([, n]) => n)), r = nomeDe[id] ? k.filter(n => n === nomeDe[id]) : k.filter(n => !usados.has(n));
    if (r.length !== 1) throw new Error(`dados: G4 — clube ${id} de ${ano} casou com ${r.length} da base longa (${k.join(', ')})`);
    nomeDe[id] = r[0];
  }
  if (new Set(Object.values(nomeDe)).size !== Object.keys(nomeDe).length) throw new Error('dados: G4 — dois clubes da CBF com o mesmo nome na base longa');
  // vezes no G4 de ano−5 a ano−2; clube que nunca jogou a Série A de 2021 a 2026 não tem nome e conta 0
  const antes = (clube, ano) => { const n = nomeDe[clube]; if (!n) return 0; let k = 0; for (let y = ano - 1 - G4_ANOS; y <= ano - 2; y++) if (pos[y]?.[n] <= 4) k++; return k; };
  return { antes, nomeDe, pos };
}
