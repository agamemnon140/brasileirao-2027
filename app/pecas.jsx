// Peças pequenas que todas as telas usam: formatação e a célula de chance.
import { ENTRADAS } from './dados.js';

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
export const seloDoClube = t => { const p = paisDoClube(t); if (p) return PAIS[p] || p; const s = serieDoClube(t); return s ? `Série ${s}` : 'sem série'; };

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

// Lista de barras: [[rótulo, valor em %, tom]]
export function Barras({ linhas, max = 100 }) {
  return (
    <div className="barras">
      {linhas.map(([rotulo, v, tom]) => [
        <span key={rotulo + 'r'}>{rotulo}</span>,
        <span key={rotulo + 't'} className="trilho"><i className={tom || ''} style={{ width: `${Math.min(100, v / max * 100)}%` }} /></span>,
        <span key={rotulo + 'v'} className="valor">{pct(v)}%</span>
      ])}
    </div>
  );
}
