// Junta o que as fontes dizem de cada jogo e decide o que entra (14/12/2026). Decisão 14 de
// docs/DECISOES.md: duas fontes que precisam concordar. O mínimo é por competição (a A2 do
// Paulistão só tem a Wikipédia lendo sozinha: mínimo 1, marcado como fonte única).
//
//   juntar({ espn: [...], fmf: [...] }, { minimo: 2 })
//     -> { gravar, divergencias, aguardando, agenda }
//
// Cada lista já vem com os nomes do repositório. Um jogo é o mesmo nas fontes quando tem o mesmo
// mandante e visitante e datas a até 3 dias uma da outra (remarcação de véspera, fuso). Jogo sem
// data (a matriz da 1ª fase na Wikipédia) se junta ao único jogo do par na mesma fase.
//   gravar:       placar igual em pelo menos `minimo` fontes, nenhuma discordando
//   divergencias: duas fontes com placar (ou pênaltis) diferentes: nada entra até resolver
//   aguardando:   jogo encerrado em menos fontes que o mínimo
//                 (divergencias e aguardando levam `placares`, o que cada fonte disse: é a memória que
//                 a leitura seguinte usa quando a fonte já não mostra mais o jogo)
//   agenda:       todo jogo com data que alguma fonte lista (para o porteiro cobrar o mata-mata)
import { faseMaisEspecifica } from './leitores.mjs';

const dia = d => (d ? Date.parse(d + 'T12:00:00Z') / 864e5 : null);
const PREFERENCIA = ['cbf', 'fmf', 'fgf', 'ferj', 'fpfpr', 'fcfsc', 'fpfpe', 'fgfgo', 'fbf', 'fcfce', 'espn', 'ge', 'wikipedia']; // de quem é a data, quando discordam

export function juntar(porFonte, { minimo = 2 } = {}) {
  const pares = new Map();
  for (const [fonte, jogos] of Object.entries(porFonte)) for (const j of jogos) {
    const k = `${j.casa}|${j.fora}`;
    if (!pares.has(k)) pares.set(k, []);
    pares.get(k).push({ ...j, fonte });
  }
  const gravar = [], divergencias = [], aguardando = [], agenda = [];
  for (const itens of pares.values()) {
    // jogos do par: agrupa os que têm data (até 3 dias de distância)
    const jogos = [];
    for (const x of itens.filter(i => i.data).sort((a, b) => a.data.localeCompare(b.data))) {
      const g = jogos.find(g => g.some(y => Math.abs(dia(y.data) - dia(x.data)) <= 3 && y.fonte !== x.fonte));
      if (g) g.push(x); else jogos.push([x]);
    }
    for (const x of itens.filter(i => !i.data)) {
      const mesmos = jogos.filter(g => g.some(y => (y.fase === 'liga') === (x.fase === 'liga')));
      if (mesmos.length === 1) mesmos[0].push(x); else if (!jogos.length) jogos.push([x]);
    }
    for (const g of jogos) {
      const data = (PREFERENCIA.map(f => g.find(y => y.fonte === f && y.data)).find(Boolean) || {}).data || null;
      const fase = g.reduce((f, y) => faseMaisEspecifica(f, y.fase), null);
      const rodada = (g.find(y => y.rodada) || {}).rodada, hora = (g.find(y => y.hora && y.data === data) || {}).hora;
      const base = { casa: g[0].casa, fora: g[0].fora, data, fase, ...(rodada ? { rodada } : {}), ...(hora ? { hora } : {}) };
      if (data && !g.every(y => y.adiado)) agenda.push(base);
      const com = g.filter(y => y.encerrado && y.gc !== null && y.gf !== null);
      if (!com.length) continue;
      const placares = new Set(com.map(y => `${y.gc}-${y.gf}`));
      const pens = new Set(com.filter(y => y.penC !== null && y.penF !== null).map(y => `${y.penC}-${y.penF}`));
      const ditos = com.map(y => ({ fonte: y.fonte, gc: y.gc, gf: y.gf, ...(y.penC !== null && y.penC !== undefined ? { penC: y.penC, penF: y.penF } : {}) }));
      const fontes = com.map(y => y.fonte), detalhe = com.map(y => `${y.fonte} ${y.gc}-${y.gf}${y.penC !== null ? ` (${y.penC}-${y.penF})` : ''}`).join(', ');
      if (placares.size > 1 || pens.size > 1) { divergencias.push({ ...base, detalhe, placares: ditos }); continue; }
      if (com.length < minimo) { aguardando.push({ ...base, fontes, detalhe, placares: ditos }); continue; }
      const [gc, gf] = [...placares][0].split('-').map(Number), pen = pens.size ? [...pens][0].split('-').map(Number) : null;
      gravar.push({ ...base, gc, gf, ...(pen ? { penC: pen[0], penF: pen[1] } : {}), fontes });
    }
  }
  const ord = (a, b) => String(a.data).localeCompare(String(b.data)) || a.casa.localeCompare(b.casa);
  return { gravar: gravar.sort(ord), divergencias: divergencias.sort(ord), aguardando: aguardando.sort(ord), agenda: agenda.sort(ord) };
}
