// Peças pequenas que todas as telas usam: formatação, o nome do clube, a célula de chance, a
// ordenação das tabelas e a escolha de clube.
import { useState } from 'react';
import { ENTRADAS, CLUBES } from './dados.js';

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
export const hojeISO = () => new Date().toLocaleDateString('sv-SE', { timeZone: FUSO });

// Rótulos curtos das colunas, para caber no celular.
const CURTO = { titulo: 'Título', libertadores: 'Lib.', pre: 'Pré', sula: 'Sula', rebaixado: 'Queda', acesso: 'Acesso', direto: 'Direto', playoff: 'Playoff', classificado: 'Top 8', avanca: 'Top 4', semi: 'Semi', final: 'Final', vice: 'Vice', oitavas: 'Oit.', quartas: 'Quar.', grupos: 'Grupos' };
export const curto = col => CURTO[col.id] || col.rotulo;

export const serieDoClube = t => ENTRADAS.clubes[t]?.serie || null;
const PAIS = { ARG: 'Argentina', BOL: 'Bolívia', CHI: 'Chile', COL: 'Colômbia', ECU: 'Equador', PAR: 'Paraguai', PER: 'Peru', URU: 'Uruguai', VEN: 'Venezuela' };
export const paisDoClube = t => ENTRADAS.clubes[t]?.pais || null;
export const nomeDoPais = p => PAIS[p] || p;
// Nas copas, a série do clube brasileiro ao lado do nome (o país do estrangeiro já vem na sigla).
export const seloDoClube = t => { if (paisDoClube(t)) return null; const s = serieDoClube(t); return s ? `Série ${s}` : 'sem série'; };

// O nome do clube com a sigla do estado em letra pequena, como no app de 2026 (do país, para
// os estrangeiros). Quem já traz a sigla no nome (Athletico-PR, Nacional-PAR) e as vagas ainda
// sem dono ficam sem. `uf`: para clubes de fora do simulador, que só aparecem na visão de 2028.
export function Nome({ t, uf }) {
  const c = ENTRADAS.clubes[t], sigla = uf || c?.uf || (c?.pais && !c.vaga ? c.pais : null);
  return <span className="nome-clube"><span className="n">{t}</span>{sigla && !t.endsWith(`-${sigla}`) && <span className="uf" title={c?.pais ? nomeDoPais(c.pais) : undefined}>{sigla}</span>}</span>;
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
