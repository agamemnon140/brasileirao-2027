// Projeção de 2027 no disco: lê data/2027, roda engine/projecao.mjs e grava o que a Action
// publica — a projeção (data/2027/projecao.json), o arquivo de previsões (predictions.jsonl,
// que só cresce) e a série curta que a aba Evolução lê (data/2027/evolucao.json).
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { projetar, estadoDe, comNumeros, colunasDe, registroDe, normalizarRegistro, cfgDe, AJUSTES_PADRAO, N_SIMS, SEMENTE_RNG } from '../engine/projecao.mjs';
import { projetar2028, N_SIMS_2028, SEMENTE_2028 } from '../engine/ano2028.mjs';

export const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
export const ARQ = { projecao: 'data/2027/projecao.json', previsoes: 'predictions.jsonl', evolucao: 'data/2027/evolucao.json' };
const ler = rel => JSON.parse(fs.readFileSync(path.join(RAIZ, rel), 'utf8'));

export function lerEntradas() {
  return { clubes: ler('data/2027/clubes.json').clubes, parametros: ler('data/2027/parametros.json'), competicoes: ler('data/2027/competicoes.json').competicoes, resultados: ler('data/2027/resultados.json').jogos, base2028: ler('data/2027/base2028.json') };
}

const codigoDoMotor = () => fs.readdirSync(path.join(RAIZ, 'engine')).filter(a => a.endsWith('.mjs')).sort().map(a => a + '\n' + fs.readFileSync(path.join(RAIZ, 'engine', a), 'utf8')).join('\n');

// Impressão digital do que determina a projeção de UMA competição: a definição dela, a força
// de agora dos seus clubes (que já carrega todos os jogos reais, de qualquer competição), os
// placares dela, a configuração e o código do motor. Jogo de outra competição que não mexe
// na força destes clubes não muda a impressão, e a competição não é arquivada de novo.
export function impressoes(entradas, { nS = N_SIMS, seed = SEMENTE_RNG, ajustes = AJUSTES_PADRAO } = {}) {
  const estado = estadoDe(entradas, { ajustes }), codigo = codigoDoMotor(), out = {};
  for (const comp of comNumeros(entradas.competicoes)) {
    const h = crypto.createHash('sha256');
    h.update(JSON.stringify({ comp, de: comp.depende ? entradas.competicoes.find(c => c.id === comp.depende) : null, K: estado.K[comp.id], forca: comp.times.map(t => [estado.forca.atk[t], estado.forca.def[t]]), serie: comp.times.map(t => estado.serie[t]),
      placares: entradas.resultados.filter(g => g.comp === comp.id), cfg: cfgDe(ajustes), nS, seed }));
    h.update(codigo);
    out[comp.id] = h.digest('hex').slice(0, 16);
  }
  // a visão de 2028 depende de todas as competições e da base de 2026
  out['2028'] = crypto.createHash('sha256').update(JSON.stringify({ comps: out, base: entradas.base2028, nS: N_SIMS_2028, seed: SEMENTE_2028 })).digest('hex').slice(0, 16);
  return out;
}

export const lerPrevisoes = () => (fs.existsSync(path.join(RAIZ, ARQ.previsoes)) ? fs.readFileSync(path.join(RAIZ, ARQ.previsoes), 'utf8').split('\n').filter(Boolean).map(l => JSON.parse(l)) : []);

// O arquivo de previsões resumido para a aba Evolução: por competição, um ponto por registro,
// com os pontos esperados e as colunas da competição. Sem a matriz de posições.
export function evolucaoDe(previsoes, entradas) {
  const out = {};
  for (const comp of comNumeros(entradas.competicoes)) {
    const cols = colunasDe(comp);
    out[comp.id] = previsoes.filter(x => x.competicao === comp.id).map(normalizarRegistro).map(x => ({
      quando: x.quando, tipo: x.tipo, jogos: x.jogosRealizados, partida: x.v === 1 ? 'semente do paulistao-2027 (colocação nacional, provisória)' : x.config.partida,
      times: Object.fromEntries(Object.entries(x.times).map(([t, p]) => [t, [p.pts, ...cols.map(c => p[c.de]?.[c.id] ?? null)]]))
    }));
  }
  return { _obs: 'Gerado por `node scripts/projetar.mjs --gravar` a partir de predictions.jsonl; não editar. Por time: [pontos esperados, ...colunas da competição, na ordem de competicoes.json].', competicoes: out };
}

export const serializar = o => JSON.stringify(o, null, 1) + '\n';

// Roda tudo e devolve o que gravar. `quando`: carimbo do registro (ISO, UTC).
export function rodar({ quando, nS = N_SIMS, seed = SEMENTE_RNG } = {}) {
  const entradas = lerEntradas(), imp = impressoes(entradas, { nS, seed }), proj = projetar(entradas, { nS, seed });
  const anteriores = lerPrevisoes(), novos = [];
  for (const comp of comNumeros(entradas.competicoes)) {
    // arquiva quando as entradas mudaram E os números saíram diferentes: mexer no código do
    // motor sem mudar a previsão de uma competição não cria uma linha repetida para ela
    const ultimo = anteriores.filter(x => x.competicao === comp.id).at(-1), novo = registroDe(comp, proj.competicoes[comp.id], { quando, impressao: imp[comp.id] });
    if (!ultimo || (ultimo.entradas !== imp[comp.id] && JSON.stringify(normalizarRegistro(ultimo).times) !== JSON.stringify(novo.times))) novos.push(novo);
  }
  const projecao = { _obs: 'Gerado por `node scripts/projetar.mjs --gravar` (a Action faz isso); não editar. É o que o app mostra ao abrir; o navegador só simula no "e se".', geradoEm: quando, impressoes: imp, ...proj, ano2028: projetar2028(entradas) };
  return { entradas, projecao, novos, evolucao: evolucaoDe([...anteriores, ...novos], entradas) };
}

// Grava só o que mudou. A projeção guarda a data em que o conteúdo mudou pela última vez.
export function gravar({ projecao, novos, evolucao }) {
  const arq = path.join(RAIZ, ARQ.projecao), antes = fs.existsSync(arq) ? JSON.parse(fs.readFileSync(arq, 'utf8')) : null;
  const igual = antes && JSON.stringify({ ...antes, geradoEm: 0 }) === JSON.stringify({ ...projecao, geradoEm: 0 });
  if (!igual) fs.writeFileSync(arq, JSON.stringify(projecao) + '\n');
  if (novos.length) fs.appendFileSync(path.join(RAIZ, ARQ.previsoes), novos.map(r => JSON.stringify(r)).join('\n') + '\n');
  fs.writeFileSync(path.join(RAIZ, ARQ.evolucao), JSON.stringify(evolucao) + '\n');
  return { projecaoMudou: !igual, arquivados: novos.map(r => r.competicao) };
}
