// Peças pequenas que todas as telas usam: formatação, o nome do clube, a célula de chance, a
// ordenação das tabelas e a escolha de clube.
import { useState } from 'react';
import { ENTRADAS, CLUBES, ESCUDOS } from './dados.js';

const nf1 = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const nf2 = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const num1 = v => nf1.format(v);
export const num2 = v => nf2.format(v);
// Chance simulada nunca é 0% nem 100%: quem não apareceu em nenhuma temporada sorteada fica
// como "<1", e quem apareceu em todas, ">99" (docs/DECISOES.md, 16).
export const pct = v => (v < 1 ? '<1' : v > 99 ? '>99' : v < 10 ? nf1.format(v) : String(Math.round(v)));
export const pctExato = v => `${nf1.format(v)}%`;
export const comSinal = v => (Math.abs(v) < 0.05 ? '0' : `${v > 0 ? '+' : '−'}${nf1.format(Math.abs(v))}`);
// Datas simples ficam como estão; instantes (com hora) viram o dia e a hora em São Paulo.
const FUSO = 'America/Sao_Paulo';
export const dataBR = iso => (!iso ? 'sem data' : iso.includes('T') ? new Date(iso).toLocaleDateString('pt-BR', { timeZone: FUSO }) : iso.split('-').reverse().join('/'));
export const dataHoraBR = iso => new Date(iso).toLocaleString('pt-BR', { timeZone: FUSO, day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }).replace(',', ' às');
const SEMANA = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
export const diaBR = iso => { const [a, m, d] = iso.split('-').map(Number); return `${SEMANA[new Date(Date.UTC(a, m - 1, d)).getUTCDay()]}, ${String(d).padStart(2, '0')}/${String(m).padStart(2, '0')}`; };
// o dia e, quando já marcada, a hora de um jogo: "dom, 14/03, 18h30"; jogo adiado ainda sem dia novo: "data a definir"
export const quandoBR = j => (j.data ? `${diaBR(j.data)}${j.hora ? `, ${j.hora.replace(/^0/, '').replace(':', 'h').replace(/h00$/, 'h')}` : ''}` : 'data a definir');
export const hojeISO = () => new Date().toLocaleDateString('sv-SE', { timeZone: FUSO });

// Rótulos curtos das colunas, para caber no celular.
const CURTO = { titulo: 'Título', libertadores: 'Lib.', pre: 'Pré', sula: 'Sula', rebaixado: 'Queda', acesso: 'Acesso', direto: 'Direto', playoff: 'Playoff', classificado: 'Top 8', avanca: 'Top 4', semi: 'Semi', final: 'Final', vice: 'Vice', oitavas: 'Oit.', quartas: 'Quar.', grupos: 'Grupos', terceiro: '3º' };
// A copa dos eliminados nas quartas de cada estadual (a coluna "consolacao" traz o nome inteiro)
const CURTO_COPA = { 'Taça Rio': 'T. Rio', 'Troféu Inconfidência': 'Inconf.', 'Taça Farroupilha': 'Farroup.', 'Copa Goiás': 'C. Goiás' };
// "Entre os N" vira "Top N": passam oito no Paulistão, quatro ou seis nos estaduais de turno único
export const curto = col => (col.id === 'consolacao' ? CURTO_COPA[col.rotulo] : /^Entre os \d+$/.test(col.rotulo) ? col.rotulo.replace('Entre os', 'Top') : CURTO[col.id]) || col.rotulo;

export const serieDoClube = t => ENTRADAS.clubes[t]?.serie || null;
const PAIS = { ARG: 'Argentina', BOL: 'Bolívia', CHI: 'Chile', COL: 'Colômbia', ECU: 'Equador', PAR: 'Paraguai', PER: 'Peru', URU: 'Uruguai', VEN: 'Venezuela' };
export const paisDoClube = t => ENTRADAS.clubes[t]?.pais || null;
export const nomeDoPais = p => PAIS[p] || p;
// Nas copas, a série do clube brasileiro ao lado do nome (o país do estrangeiro já vem na sigla).
export const seloDoClube = t => { if (paisDoClube(t)) return null; const s = serieDoClube(t); return s ? `Série ${s}` : 'sem série'; };

// Escudo do clube: o endereço publicado pela CBF (brasileiros) ou pelo Wikimedia Commons
// (estrangeiros e alguns brasileiros), em data/2027/escudos.json; a imagem não fica no app.
// Em ordem: o escudo, a `reserva` (o da CBF, quando o primeiro é do Commons, e o mesmo escudo
// com o id antigo do clube na CBF), a bandeira
// do país (estrangeiro sem escudo, vaga de país) e, sem nada disso ou sem rede, a inicial num
// círculo. A bandeira é imagem do Commons: a bandeira em emoji não aparece no Windows.
const PAIS_EN = { ARG: 'Argentina', BOL: 'Bolivia', CHI: 'Chile', COL: 'Colombia', ECU: 'Ecuador', PAR: 'Paraguay', PER: 'Peru', URU: 'Uruguay', VEN: 'Venezuela' };
const bandeira = p => `https://commons.wikimedia.org/wiki/Special:FilePath/Flag_of_${PAIS_EN[p]}.svg?width=60`;
const inicial = t => (t.match(/\p{L}|\d/u) || ['?'])[0].toUpperCase();
export function Escudo({ t }) {
  const e = ESCUDOS[t], c = ENTRADAS.clubes[t], [i, setI] = useState(0);
  const fontes = [...(e ? [[e.url, e.fonte], ...(e.reserva || []).map(src => [src, 'cbf'])] : []), ...(c?.pais && PAIS_EN[c.pais] ? [[bandeira(c.pais), 'bandeira']] : [])];
  if (i < fontes.length) return <img className={`escudo ${fontes[i][1]}`} src={fontes[i][0]} alt="" loading="lazy" decoding="async" referrerPolicy="no-referrer" draggable="false" onError={() => setI(i + 1)} />;
  // a letra vai pelo CSS (attr), para não entrar no texto do nome ao copiar ou ler em voz alta
  return <span className="escudo sem" aria-hidden="true" data-s={c?.vaga ? '?' : inicial(t)} />;
}

// O nome do clube com o escudo antes e a sigla do estado em letra pequena, como no app de 2026
// (do país, para os estrangeiros). Quem já traz a sigla no nome (Athletico-PR, Nacional-PAR) e
// as vagas ainda sem dono ficam sem sigla. `uf`: para clubes de fora do simulador, que só
// aparecem na visão de 2028. `escudoDepois`: o visitante, alinhado à direita no cartão do jogo.
export function Nome({ t, uf, escudoDepois = false }) {
  const c = ENTRADAS.clubes[t], sigla = uf || c?.uf || (c?.pais && !c.vaga ? c.pais : null);
  return (
    <span className={`nome-clube${escudoDepois ? ' depois' : ''}`}>
      <Escudo t={t} key={t} />
      <span className="n">{t}</span>{sigla && !t.endsWith(`-${sigla}`) && <span className="uf" title={c?.pais ? nomeDoPais(c.pais) : undefined}>{sigla}</span>}
    </span>
  );
}

// Ordenar uma tabela pelo cabeçalho: o primeiro toque ordena do maior para o menor (nomes, de A
// a Z), o segundo inverte e o terceiro volta à ordem de origem. Quem empata fica como estava.
export function useOrdem() {
  const [ordem, setOrdem] = useState(null);
  const alternar = (col, dir = -1) => setOrdem(a => (!a || a.col !== col ? { col, dir } : a.dir === dir ? { col, dir: -dir } : null));
  // `valorDe(col)` devolve a função que dá o valor de uma linha naquela coluna
  const aplicar = (linhas, valorDe) => {
    const v = ordem && valorDe(ordem.col);
    if (!v) return linhas;
    return [...linhas].sort((a, b) => { const x = v(a), y = v(b); return (typeof x === 'string' ? x.localeCompare(y, 'pt-BR') : x - y) * ordem.dir; });
  };
  return { ordem, alternar, aplicar };
}
// Cabeçalho que ordena. `dir`: o sentido do primeiro toque (−1, do maior para o menor).
export function ThOrd({ id, o, dir = -1, className = '', title, children }) {
  const ativo = o.ordem?.col === id;
  return (
    <th className={`${className}${ativo ? ' ordenada' : ''}`} title={title} aria-sort={ativo ? (o.ordem.dir < 0 ? 'descending' : 'ascending') : undefined}>
      <button type="button" className="ord" onClick={() => o.alternar(id, dir)}>{children}{ativo && <span className="seta" aria-hidden="true">{o.ordem.dir < 0 ? '▾' : '▴'}</span>}</button>
    </th>
  );
}
export const DICA_ORDEM = 'Toque no título de uma coluna para ordenar por ela; de novo, inverte; mais uma vez, volta.';

// Célula sombreada: a cor diz o tamanho da chance dentro da coluna; o número diz o valor.
export function Chance({ v, max = 100, tom = 'bom', como = 'td' }) {
  const f = max > 0 ? Math.max(0, Math.min(1, v / max)) : 0, Tag = como;
  return <Tag className={`chance ${tom}${f > 0.58 ? ' forte' : ''}`} style={{ '--f': Math.round(f * 100) }} title={pctExato(v)}>{pct(v)}</Tag>;
}

export function Delta({ v, bomSubir = true }) {
  if (v === null || v === undefined) return <td className="delta apagado">·</td>;
  const quieto = Math.abs(v) < 0.05, sobe = v > 0;
  return <td className={`delta ${quieto ? 'apagado' : sobe === bomSubir ? 'sobe' : 'desce'}`}>{comSinal(v)}</td>;
}

export function Troca({ valor, opcoes, onChange, rotulo }) {
  return (
    <div className="troca" role="group" aria-label={rotulo}>
      {opcoes.map(([id, nome]) => <button key={id} type="button" aria-pressed={valor === id} onClick={() => onChange(id)}>{nome}</button>)}
    </div>
  );
}

export function EscolherClube({ valor, onChange, clubes, rotulo = 'Clube', vazio }) {
  return (
    <select aria-label={rotulo} value={valor || ''} onChange={e => onChange(e.target.value || null)}>
      {vazio && <option value="">{vazio}</option>}
      {clubes.map(t => <option key={t} value={t}>{t}</option>)}
    </select>
  );
}

// Primeiro a série, depois o clube: a lista inteira tem mais de 200 nomes. "Outros" são os
// clubes sem série nacional em 2027 (só jogam estadual ou Copa do Brasil).
const GRUPOS_DE_CLUBES = [['A', 'Série A'], ['B', 'Série B'], ['C', 'Série C'], ['D', 'Série D'], ['', 'Outros']];
const grupoDoClube = t => ENTRADAS.clubes[t]?.serie || '';
// `limpar`: mostra o botão que tira o clube escolhido.
export function EscolherClubePorSerie({ valor, onChange, limpar = false }) {
  const [grupo, setGrupo] = useState(valor ? grupoDoClube(valor) : 'A');
  const lista = CLUBES.filter(t => grupoDoClube(t) === grupo);
  return (
    <div className="ferramentas">
      <Troca rotulo="Série do clube" valor={grupo} onChange={setGrupo} opcoes={GRUPOS_DE_CLUBES} />
      <select aria-label="Clube" value={valor && lista.includes(valor) ? valor : ''} onChange={e => e.target.value && onChange(e.target.value)}>
        <option value="">{`Escolher entre ${lista.length} clubes…`}</option>
        {lista.map(t => { const uf = ENTRADAS.clubes[t].uf; return <option key={t} value={t}>{uf && !t.endsWith(`-${uf}`) ? `${t} (${uf})` : t}</option>; })}
      </select>
      {limpar && valor && <button type="button" className="texto" onClick={() => onChange(null)}>Tirar o {valor}</button>}
    </div>
  );
}

// Lista de barras: [[rótulo, valor em %, tom, o que mostrar no lugar do rótulo (opcional)]]
export function Barras({ linhas, max = 100 }) {
  return (
    <div className="barras">
      {linhas.map(([rotulo, v, tom, no]) => [
        <span key={rotulo + 'r'}>{no || rotulo}</span>,
        <span key={rotulo + 't'} className="trilho"><i className={tom || ''} style={{ width: `${Math.min(100, v / max * 100)}%` }} /></span>,
        <span key={rotulo + 'v'} className="valor">{pct(v)}%</span>
      ])}
    </div>
  );
}

// ------------------------------------------------------------------ gráficos das chances

// Eixo comum de pontos para uma competição: do menor p10 ao maior p90, de 5 em 5.
export function eixoDePontos(linhas) {
  const lo = Math.floor(Math.min(...linhas.map(l => l.p10)) / 5) * 5, hi = Math.ceil(Math.max(...linhas.map(l => l.p90)) / 5) * 5;
  return [lo, Math.max(hi, lo + 5)];
}
// As linhas de "quantos pontos bastam" (o p50 do clube da borda de cada zona), com rótulo.
// Rótulos que se encostam são omitidos, nesta ordem de preferência: título, a primeira zona
// boa, a queda, as demais. A linha continua desenhada.
function linhasDeCorte(comp, cortes, eixo) {
  const [lo, hi] = eixo, x = v => ((v - lo) / (hi - lo)) * 100;
  const L = cortes.map(c => { const z = comp.zonas.find(y => y.id === c.zona); return { x: x(c.p50), v: c.p50, tom: z.tom, rotulo: z.tom === 'ruim' ? 'Salva' : CURTO[z.id] || z.rotulo, id: z.id }; })
    .filter(l => l.x >= 0 && l.x <= 100);
  // dois andares de rótulos: cada um vai ao primeiro andar em que não encosta em outro
  const prio = l => (l.id === 'titulo' ? 0 : l.tom === 'bom' ? 1 : l.tom === 'ruim' ? 2 : 3), andar = new Map(), andares = [[], []];
  for (const l of [...L].sort((a, b) => prio(a) - prio(b))) { const k = andares.findIndex(A => A.every(x => Math.abs(x - l.x) >= 22)); if (k >= 0) { andares[k].push(l.x); andar.set(l, k); } }
  return L.map(l => ({ ...l, comRotulo: andar.has(l), andar: andar.get(l) ?? 0 }));
}

// Faixa de pontos: de p10 a p90 (8 de cada 10 temporadas), com a temporada do meio (p50), num
// eixo comum, e as linhas do que costuma bastar para cada zona. `uma`: o cartão de um clube.
export function FaixaPontos({ linhas, comp, cortes = [], eixo, favorito, uma = false }) {
  const [lo, hi] = eixo, x = v => `${((Math.max(lo, Math.min(hi, v)) - lo) / (hi - lo)) * 100}%`, C = linhasDeCorte(comp, cortes, eixo);
  const marcas = []; for (let v = Math.ceil(lo / 10) * 10; v <= hi; v += 10) marcas.push(v);
  const riscos = C.map(c => <i key={c.id} className={`fp-corte ${c.tom}`} style={{ left: `${c.x}%` }} />);
  return (
    <div className={`fp${uma ? ' fp-uma' : ''}`}>
      <div className="fp-cab" aria-hidden="true">
        {!uma && <span />}
        <div className="fp-eixo">
          {marcas.map(v => <span key={v} className="fp-marca" style={{ left: x(v) }}>{v}</span>)}
          {C.filter(c => c.comRotulo).map(c => <span key={c.id} className={`fp-rotulo ${c.tom}`} style={{ left: `${c.x}%`, top: c.andar ? '1.25em' : 0 }}>{c.rotulo} {c.v}</span>)}
        </div>
        {!uma && <span />}
      </div>
      {linhas.map(l => (
        <div key={l.time} className={`fp-linha${l.time === favorito ? ' favorito' : ''}`} role="img" aria-label={`${l.time}: de ${l.p10} a ${l.p90} pontos em 8 de cada 10 temporadas; ${l.p50} na temporada do meio`}>
          {!uma && <span className="fp-nome"><Nome t={l.time} /></span>}
          <div className="fp-trilho"><i className="fp-banda" style={{ left: x(l.p10), width: `calc(${x(l.p90)} - ${x(l.p10)})` }} />{riscos}<b className="fp-meio" style={{ left: x(l.p50) }} /></div>
          <span className="fp-num">{l.p10}–{l.p90}</span>
        </div>
      ))}
    </div>
  );
}

// Até onde o clube vai numa copa: barras uma dentro da outra, a de cada fase do tamanho da
// chance de chegar a ela; quanto mais escura, mais longe. Começa na fase em que o clube entra.
export const CADEIA = {
  copaDoBrasil: [['fase2', '2ª'], ['fase3', '3ª'], ['fase4', '4ª'], ['fase5', '5ª'], ['oitavas', 'Oitavas'], ['quartas', 'Quartas'], ['semi', 'Semi'], ['final', 'Final'], ['titulo', 'Título']],
  libertadores: [['fase2', 'Fase 2'], ['fase3', 'Fase 3'], ['grupos', 'Grupos'], ['oitavas', 'Oitavas'], ['quartas', 'Quartas'], ['semi', 'Semi'], ['final', 'Final'], ['titulo', 'Título']],
  sulAmericana: [['grupos', 'Grupos'], ['oitavas', 'Oitavas'], ['quartas', 'Quartas'], ['semi', 'Semi'], ['final', 'Final'], ['titulo', 'Título']],
  serieD: [['fase2', '2ª fase'], ['fase3', '3ª fase'], ['oitavas', 'Oitavas'], ['quartas', 'Quartas'], ['semi', 'Semi'], ['final', 'Final'], ['titulo', 'Título']]
};
// As fases depois da entrada: a entrada é a última fase com chance de 100% (o clube de Série A
// entra na 5ª fase da Copa do Brasil; as anteriores ficam em zero para ele).
const fasesDe = (formato, l) => { const C = CADEIA[formato]; let k = -1; C.forEach(([id], i) => { if ((l.ev[id] ?? 0) >= 99.5) k = i; }); return C.slice(k + 1); };
export function Escada({ linhas, comp, favorito, uma = false }) {
  const C = CADEIA[comp.formato], tom = k => Math.round(18 + (82 * (k + 1)) / C.length), leg = uma && linhas[0] ? fasesDe(comp.formato, linhas[0]) : C;
  return (
    <div className={`esc${uma ? ' esc-uma' : ''}`}>
      <div className="esc-legenda" aria-hidden="true">{leg.map(([id, r]) => <span key={id}><i style={{ '--f': tom(C.findIndex(c => c[0] === id)) }} />{r}</span>)}</div>
      {linhas.map(l => { const F = fasesDe(comp.formato, l); return (
        <div key={l.time} className={`esc-linha${l.time === favorito ? ' favorito' : ''}`} role="img" aria-label={`${l.time}: ${F.map(([id, r]) => `${r} ${pct(l.ev[id] || 0)}%`).join(', ')}`}>
          {!uma && <span className="esc-nome"><Nome t={l.time} /></span>}
          <div className="esc-trilho">{F.map(([id]) => { const k = C.findIndex(c => c[0] === id); return <i key={id} style={{ width: `${Math.min(100, l.ev[id] || 0)}%`, '--f': tom(k) }} title={`${C[k][1]}: ${pct(l.ev[id] || 0)}%`} />; })}</div>
          <span className="esc-num" title="Chance de título">{pct(l.ev.titulo || 0)}%</span>
        </div>
      ); })}
    </div>
  );
}

// A barra de posição sob o mouse (ou o dedo): devolve a posição (1 = primeiro) e os eventos para
// a caixa das barras. `reversa`: as barras vão do último (à esquerda) ao primeiro.
export function usePosicaoSob(n, reversa = false) {
  const [foco, setFoco] = useState(null);
  const ler = e => { const r = e.currentTarget.getBoundingClientRect(), k = Math.max(0, Math.min(n - 1, Math.floor(((e.clientX - r.left) / r.width) * n))); setFoco(reversa ? n - k : k + 1); };
  return { foco, eventos: { onPointerMove: ler, onPointerDown: ler, onPointerLeave: e => { if (e.pointerType === 'mouse') setFoco(null); } } };
}

// Em que posição termina, em miniatura: uma barra por posição, na cor da zona. Com o mouse (ou
// o dedo) sobre uma barra, o número à direita passa a ser a chance daquela posição.
function LinhaMiniPosicoes({ l, tom, favorito }) {
  const max = Math.max(...l.posF), tot = l.posF.reduce((a, b) => a + b, 0), { foco, eventos } = usePosicaoSob(l.posF.length);
  let acc = 0, m = l.posF.length; for (let i = 0; i < l.posF.length; i++) { acc += l.posF[i]; if (acc >= tot / 2) { m = i + 1; break; } }
  return (
    <div className={`mp-linha${l.time === favorito ? ' favorito' : ''}`} role="img" aria-label={`${l.time}: na temporada do meio, ${m}º`}>
      <span className="mp-nome"><Nome t={l.time} /></span>
      <div className="posicoes mini" {...eventos}>{l.posF.map((v, i) => <i key={i} className={`${tom(i + 1)}${foco === i + 1 ? ' foco' : ''}`} style={{ height: `${Math.max(4, (v / max) * 100)}%` }} title={`${i + 1}º: ${pct(v)}%`} />)}</div>
      <span className={`mp-num${foco ? ' lendo' : ''}`}>{foco ? <>{foco}º <b>{pct(l.posF[foco - 1])}%</b></> : `${m}º`}</span>
    </div>
  );
}
export function MiniPosicoes({ linhas, comp, favorito }) {
  const tom = p => comp.zonas.find(z => z.id !== 'titulo' && p >= z.de && p <= z.ate)?.tom || 'neutro';
  return <div className="mp">{linhas.map(l => <LinhaMiniPosicoes key={l.time} l={l} tom={tom} favorito={favorito} />)}</div>;
}
