// O confronto de ida e volta (14/12/2026; docs/DECISOES.md, "O jogo de ida e o de volta" e "Os
// empates da ida e o placar real do mata-mata das Séries").
//
// O confronto é um jogo de 180 minutos: nos dois jogos, quem está atrás no placar do confronto
// naquele momento se lança (o elástico abaixo, o mesmo `a`).
//   ida     os gols esperados dos dois lados × idaGols × idaElastica.gols, e o jogo em blocos com o
//           elástico a partir do 0 a 0. Os clubes se estudam: nas idas de 2022 a 2026 saíram 10%
//           menos gols do que o motor previa (idaGols passou na régua R1; eval/volta_candidatas.mjs,
//           B) e 34% de empates contra 28%: os empates a mais vêm de quem está atrás correndo
//           atrás do empate (eval/ida_empates.mjs, I3: empates 29,3% → 32,7%; melhora as idas em
//           4 de 4 anos e em 2026, sem fechar o intervalo da R1). idaElastica.gols acerta o nível
//           de gols com o elástico. Premissa por decisão do dono (14/12, 14h52).
//   volta   em blocos de 5 minutos. Em cada bloco, quem está atrás no agregado NAQUELE MOMENTO
//           marca × e^(a·t), t = fração do jogo já jogada: o efeito cresce até o fim (×1,38 no
//           apito final). Quando empata o agregado, para de se lançar: por isso sobram mais
//           pênaltis e menos viradas do que um bônus fixo daria. Quem lidera fica como está.
//           Medido em eval/volta_elastico.mjs (candidata D1): acerta o formato (pênaltis com o
//           líder por 1: 18,7% → 21,5% previstos, 23,7% reais), melhora o Brier do confronto em
//           3 de 4 anos e em 2026, mas a régua R1 não o confirma (2025 sem efeito; amostra
//           pequena). Entra por decisão do dono, como premissa rotulada.
// Pênaltis seguem 50/50. A força depois de uma volta real é atualizada como num jogo comum (é
// o que foi medido); a de uma ida real, com os gols esperados × idaGols.
//
//   mm = { idaGols, elastico: { a, blocos }, idaElastica: { gols } }   (data/2027/parametros.json, campo mataMata)
//   Sem idaElastica, a ida é Poisson × idaGols (como no PR #29).
import { poissonRandom, poissonProb } from './core.mjs';

// o que vale numa simulação: o do arquivo de parâmetros, a menos que o ajuste da tela desligue
export const mmDe = (estado, cfg) => (cfg && cfg.mataMata === false ? null : estado?.mataMata || null);

// Placar sorteado de um jogo em blocos. vC: vantagem do mandante no placar do confronto antes do
// jogo (0 na ida; na volta, o agregado da ida).
export function voltaEmBlocos(lC, lF, vC, mm, rnd) {
  const { a, blocos: N } = mm.elastico;
  let gc = 0, gf = 0;
  for (let k = 0; k < N; k++) {
    const t = (k + 0.5) / N, d = vC + gc - gf;
    const xc = poissonRandom(d < 0 ? (lC / N) * Math.exp(a * t) : lC / N, rnd), xf = poissonRandom(d > 0 ? (lF / N) * Math.exp(a * t) : lF / N, rnd);
    gc += xc; gf += xf;
  }
  return [gc, gf];
}

// Distribuição exata da volta (para as chances de um jogo na tela e para os testes): placar
// final em grade G × G e as três saídas do confronto pelo lado do mandante da volta.
//   vC: a vantagem antes do jogo, um número ou uma distribuição { vantagem: chance } (ida ainda
//   por jogar). Sem mm, o Poisson de hoje.
const G = 12;
export function distribuicaoVolta(lC, lF, vC, mm) {
  const dist = typeof vC === 'number' ? { [vC]: 1 } : vC, N = mm ? mm.elastico.blocos : 1, a = mm ? mm.elastico.a : 0;
  const out = { pH: 0, pD: 0, pA: 0, passaCasa: 0, penaltis: 0, passaFora: 0 };
  const p3 = u => { const e = Math.exp(-u), p1 = u * e, p2 = (u * u / 2) * e; return [e, p1, p2, Math.max(0, 1 - e - p1 - p2)]; }; // 0, 1, 2, 3+
  for (const [k, w] of Object.entries(dist)) {
    if (w <= 0) continue;
    const v = Number(k);
    let P = new Float64Array(G * G); P[0] = 1;
    if (!mm) { P = new Float64Array(G * G); for (let x = 0; x < G; x++) for (let y = 0; y < G; y++) P[x * G + y] = poissonProb(lC, x) * poissonProb(lF, y); }
    else for (let b = 0; b < N; b++) {
      const t = (b + 0.5) / N, Q = new Float64Array(G * G);
      for (let x = 0; x < G; x++) for (let y = 0; y < G; y++) {
        const q = P[x * G + y]; if (q < 1e-13) continue;
        const d = v + x - y, pc = p3(d < 0 ? (lC / N) * Math.exp(a * t) : lC / N), pf = p3(d > 0 ? (lF / N) * Math.exp(a * t) : lF / N);
        for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) Q[Math.min(G - 1, x + i) * G + Math.min(G - 1, y + j)] += q * pc[i] * pf[j];
      }
      P = Q;
    }
    let s = 0; for (let i = 0; i < G * G; i++) s += P[i];
    for (let x = 0; x < G; x++) for (let y = 0; y < G; y++) {
      const q = (w * P[x * G + y]) / s, t = v + x - y;
      if (x > y) out.pH += q; else if (x === y) out.pD += q; else out.pA += q;
      if (t > 0) out.passaCasa += q; else if (t === 0) out.penaltis += q; else out.passaFora += q;
    }
  }
  return out;
}

// Placares reais depois da fase de liga (Séries B, C e D; mata-mata do Paulistão), em índices.
//   reais   [{ fase, casa, fora, gc, gf, data, penC?, penF? }] com fase ≠ 'liga'
//   tipos   { fase: 'unico' | 'idaVolta' | 'grupos' } do formato da competição
// Devolve reaisMM: Map `${fase}|${a}~${b}` (a < b) → jogos do par na fase, em ordem de data; e
// reaisGrupos: { fase: Map `${c}|${f}` → [gc, gf] } das fases em grupo (o quadrangular da C).
// Placar de uma fase que o formato não tem, ou de clube fora da competição, é erro: é a mesma
// régua da fase de liga (placar sem jogo correspondente não passa calado).
export function indexarDepoisDaLiga(comp, idx, reais, tipos) {
  const reaisMM = new Map(), reaisGrupos = {};
  for (const g of reais) {
    const tipo = tipos[g.fase], c = idx[g.casa], f = idx[g.fora];
    if (!tipo) throw new Error(`${comp.id}: placar real da fase "${g.fase}", que o formato ${comp.formato} não tem (${g.casa} × ${g.fora})`);
    if (c === undefined || f === undefined) throw new Error(`${comp.id}: placar real com clube fora da competição (${g.casa} × ${g.fora})`);
    if (tipo === 'grupos') { (reaisGrupos[g.fase] ||= new Map()).set(`${c}|${f}`, [g.gc, g.gf]); continue; }
    const k = `${g.fase}|${Math.min(c, f)}~${Math.max(c, f)}`;
    (reaisMM.has(k) ? reaisMM.get(k) : reaisMM.set(k, []).get(k)).push({ c, f, gc: g.gc, gf: g.gf, data: g.data || '', penC: g.penC ?? null, penF: g.penF ?? null });
  }
  for (const [k, v] of reaisMM) {
    v.sort((a, b) => a.data.localeCompare(b.data));
    const tipo = tipos[k.split('|')[0]], max = tipo === 'idaVolta' ? 2 : 1;
    if (v.length > max) throw new Error(`${comp.id}: ${v.length} placares reais para o mesmo confronto (${k})`);
    if (v.length === 2 && (v[1].c !== v[0].f || v[1].f !== v[0].c)) throw new Error(`${comp.id}: ida e volta reais sem o mando trocado (${k})`);
  }
  return { reaisMM: reaisMM.size ? reaisMM : null, reaisGrupos: Object.keys(reaisGrupos).length ? reaisGrupos : null };
}

// O confronto de uma temporada sorteada com o placar real, quando o par é o mesmo. Quem manda
// cada jogo sai do placar real (pode diferir da ordem que a simulação deu, num desempate de
// campanha); pênaltis reais decidem o empate no agregado. Sem placar do par, nada muda.
// Devolve { melhor, pior, reais } para `confronto`.
export function doConfronto(reaisMM, fase, melhor, pior, tipo) {
  const js = reaisMM && reaisMM.get(`${fase}|${Math.min(melhor, pior)}~${Math.max(melhor, pior)}`);
  if (!js) return { melhor, pior, reais: null };
  const pen = (g, quemManda) => (g && g.penC != null && g.penF != null && g.penC !== g.penF ? ((g.penC > g.penF) === quemManda ? 'melhor' : 'pior') : null);
  if (tipo === 'idaVolta') {
    const [ida, volta] = js, m = ida.f, p = ida.c; // a ida é na casa de quem não decide
    const reais = { ida: [ida.gc, ida.gf], ...(volta ? { volta: [volta.gc, volta.gf] } : {}) };
    if (volta && ida.gf + volta.gc === ida.gc + volta.gf) { const x = pen(volta, true); if (x) reais.penaltis = x; } // na volta, o mandante é o melhor
    return { melhor: m, pior: p, reais };
  }
  const [g] = js, reais = { unico: [g.gc, g.gf] };
  if (g.gc === g.gf) { const x = pen(g, true); if (x) reais.penaltis = x; }
  return { melhor: g.c, pior: g.f, reais };
}

// A vantagem do mandante da volta depois de uma ida ainda por jogar (ida com o mandante da volta
// como visitante): { vantagem: chance }, com a ida já multiplicada por idaGols.
export function vantagemDaIda(lCida, lFida, mm) {
  const d = {};
  if (mm && mm.idaElastica) { const P = placarDaIda(lCida, lFida, mm); for (let x = 0; x < G; x++) for (let y = 0; y < G; y++) { const q = P[x * G + y]; if (q > 1e-9) d[y - x] = (d[y - x] || 0) + q; } return d; }
  const f = mm ? mm.idaGols : 1;
  for (let x = 0; x < G; x++) for (let y = 0; y < G; y++) { const q = poissonProb(lCida * f, x) * poissonProb(lFida * f, y); if (q > 1e-9) d[y - x] = (d[y - x] || 0) + q; }
  return d;
}
// O fator dos gols da ida e as chances da ida (vitória, empate, derrota do mandante da ida).
export const fatorDaIda = mm => (mm ? mm.idaGols * (mm.idaElastica ? mm.idaElastica.gols : 1) : 1);
export function chancesDaIda(lC, lF, mm) {
  if (!mm || !mm.idaElastica) { const f = fatorDaIda(mm); let h = 0, e = 0, v = 0; for (let x = 0; x < G; x++) for (let y = 0; y < G; y++) { const q = poissonProb(lC * f, x) * poissonProb(lF * f, y); if (x > y) h += q; else if (x === y) e += q; else v += q; } const t = h + e + v; return { pH: h / t, pD: e / t, pA: v / t }; }
  const d = distribuicaoVolta(lC * fatorDaIda(mm), lF * fatorDaIda(mm), 0, mm); return { pH: d.pH, pD: d.pD, pA: d.pA };
}
// a matriz do placar da ida em blocos (G × G), para a vantagem depois da ida
function placarDaIda(lC, lF, mm) {
  const f = fatorDaIda(mm), N = mm.elastico.blocos, a = mm.elastico.a, lc = lC * f, lf = lF * f;
  let P = new Float64Array(G * G); P[0] = 1;
  const p4 = u => { const e = Math.exp(-u), p1 = u * e, p2 = (u * u / 2) * e; return [e, p1, p2, Math.max(0, 1 - e - p1 - p2)]; };
  for (let b = 0; b < N; b++) {
    const t = (b + 0.5) / N, Q = new Float64Array(G * G);
    for (let x = 0; x < G; x++) for (let y = 0; y < G; y++) {
      const q = P[x * G + y]; if (q < 1e-13) continue;
      const d = x - y, pc = p4(d < 0 ? (lc / N) * Math.exp(a * t) : lc / N), pf = p4(d > 0 ? (lf / N) * Math.exp(a * t) : lf / N);
      for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) Q[Math.min(G - 1, x + i) * G + Math.min(G - 1, y + j)] += q * pc[i] * pf[j];
    }
    P = Q;
  }
  let s = 0; for (const v of P) s += v; for (let i = 0; i < P.length; i++) P[i] /= s;
  return P;
}
