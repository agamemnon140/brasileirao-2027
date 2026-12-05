// Histórico de 2021 a 2026 (data/2027/historico.json, gerado por scripts/fontes/historico.mjs):
// a seção "Histórico" de cada competição e o cartão "Últimas temporadas" da tela do clube. O
// arquivo é carregado só quando uma dessas telas abre (fica fora do pacote principal).
import { useEffect, useState } from 'react';
import { Nome, Troca } from './pecas.jsx';

let cache = null, promessa = null;
export const semearHistorico = h => { cache = h; }; // para o teste, que monta sem navegador
export function useHistorico() {
  const [h, setH] = useState(cache);
  useEffect(() => { if (!cache) (promessa ||= import('../data/2027/historico.json').then(m => (cache = m.default))).then(setH); }, []);
  return h;
}

const FASE = {
  titulo: 'Campeão', final: 'Vice', finalista: 'Finalista', semi: 'Semifinal', quartas: 'Quartas', oitavas: 'Oitavas', playoff: 'Playoff', grupos: 'Fase de grupos',
  fase5: '5ª fase', fase4: '4ª fase', fase3: '3ª fase', fase2: '2ª fase', fase1: '1ª fase'
};
const FASE_CONT = { ...FASE, fase3: 'Fase 3', fase2: 'Fase 2', fase1: 'Fase 1' };
const MOV = { sobe: '▲ sobe', cai: '▼ cai' };

// De onde vem o histórico de cada competição do app, e o que ele é.
const FONTE = {
  A: h => ['liga', h.series.A], B: h => ['liga', h.series.B], C: h => ['liga', h.series.C], D: h => ['liga', h.series.D],
  CB: h => ['copa', h.copaDoBrasil], LIB: h => ['cont', h.libertadores], SULA: h => ['cont', h.sulAmericana],
  A1: h => ['sp', h.paulistao.A1], A2: h => ['sp', h.paulistao.A2]
};
export const temHistorico = comp => !!FONTE[comp.id];

function TabelaFinal({ linhas, tipo, favorito }) {
  return (
    <div className="rolagem"><table className="atual">
      <thead><tr><th className="pos" /><th className="clube">Clube</th>{['P', 'J', 'V', 'E', 'D', 'GP', 'GC', 'SG'].map(c => <th key={c}>{c}</th>)}<th /></tr></thead>
      <tbody>{linhas.map(x => (
        <tr key={x.t + (x.uf || '')} className={`${x.t === favorito ? 'favorito' : ''}${x.mov === 'sobe' || x.ate === 'titulo' ? ' z-bom' : x.mov === 'cai' ? ' z-ruim' : ''}`}>
          <td className="pos">{x.pos}</td><th scope="row" className="clube"><Nome t={x.t} uf={x.uf} /></th>
          <td><strong>{x.P}</strong></td><td>{x.J}</td><td>{x.V}</td><td>{x.E}</td><td>{x.D}</td><td>{x.GP}</td><td>{x.GC}</td><td>{x.GP - x.GC > 0 ? '+' : ''}{x.GP - x.GC}</td>
          <td className="apagado pequeno" style={{ textAlign: 'left' }}>{tipo === 'sp' ? (x.ate ? FASE[x.ate] : '') : x.pos === 1 ? 'Campeão' : MOV[x.mov] || ''}</td>
        </tr>
      ))}</tbody>
    </table></div>
  );
}

function PorFase({ linhas, rotulos, favorito }) {
  const fases = [...new Set(linhas.map(x => x.ate))];
  return (
    <div className="cartoes estreitos">{fases.map(f => { const L = linhas.filter(x => x.ate === f); return (
      <div className="cartao" key={f}><h3>{rotulos[f] || f} <span className="apagado pequeno">{L.length}</span></h3>
        <div className="lista-clubes">{L.map(x => <div key={x.t + (x.uf || x.pais || '')} className={x.t === favorito ? 'favorito' : ''}><Nome t={x.t} uf={x.uf} />{x.pais && x.pais !== 'BRA' && <span className="uf"> {x.pais}</span>}</div>)}</div>
      </div>
    ); })}</div>
  );
}

export function HistoricoSecao({ comp, favorito }) {
  const h = useHistorico(), [anoEscolhido, setAno] = useState(null);
  if (!h) return <p className="estado">Carregando o histórico…</p>;
  const [tipo, porAno] = FONTE[comp.id](h), anos = Object.keys(porAno).sort();
  if (!anos.length) return <p className="vazio">Sem histórico desta competição nos dados.</p>;
  const ano = anoEscolhido && porAno[anoEscolhido] ? anoEscolhido : anos.at(-1), L = porAno[ano];
  const nota = {
    liga: comp.id === 'C' ? 'Pontos e gols da primeira fase; a colocação é a geral da CBF (quadrangulares e final contam).' : comp.id === 'D' ? 'Pontos e gols da fase de grupos; a colocação é a geral da CBF (o mata-mata conta). ▲ e ▼: a série do clube no ano seguinte.' : '▲ e ▼: a série do clube no ano seguinte.',
    copa: 'A fase até onde cada clube chegou. Fonte: os jogos da CBF (a mesma conta do ranking ano a ano).',
    cont: 'A fase até onde cada clube chegou, pelos jogos da Wikipédia em inglês; os nomes dos clubes de fora são os de lá.',
    sp: 'A primeira fase em tabela única (os grupos misturados) e, à direita, até onde o clube foi no mata-mata.'
  }[tipo];
  return (
    <>
      <div className="ferramentas"><Troca rotulo="Ano" valor={ano} onChange={setAno} opcoes={anos.map(a => [a, a])} /></div>
      <h2>{comp.nome} de {ano}</h2>
      {tipo === 'liga' || tipo === 'sp' ? <TabelaFinal linhas={L} tipo={tipo} favorito={favorito} /> : <PorFase linhas={L} rotulos={tipo === 'cont' ? FASE_CONT : FASE} favorito={favorito} />}
      <p className="estado">{nota}</p>
    </>
  );
}

// Últimas temporadas do clube: série (colocação, pontos, sobe/cai), Copa do Brasil, copas
// continentais e Paulistão, ano a ano.
export function UltimasTemporadas({ t }) {
  const h = useHistorico();
  if (!h) return <div className="cartao"><h3>Últimas temporadas</h3><p className="pequeno apagado">Carregando…</p></div>;
  const anos = [...h.anos].reverse(), acha = (porAno, ano) => porAno?.[ano]?.find(x => x.t === t);
  const linhas = anos.map(ano => {
    const s = 'ABCD'.split('').map(k => [k, acha(h.series[k], ano)]).find(([, x]) => x), cb = acha(h.copaDoBrasil, ano), lib = acha(h.libertadores, ano), sula = acha(h.sulAmericana, ano), a1 = acha(h.paulistao.A1, ano), a2 = acha(h.paulistao.A2, ano);
    return { ano, s, cb, lib, sula, sp: a1 ? ['A1', a1] : a2 ? ['A2', a2] : null };
  }).filter(x => x.s || x.cb || x.lib || x.sula || x.sp);
  if (!linhas.length) return null;
  return (
    <div className="cartao largo">
      <h3>Últimas temporadas</h3>
      <div className="rolagem"><table className="pecas temporadas">
        <thead><tr><th className="clube">Ano</th><th>Série</th><th>Copa do Brasil</th><th>Continental</th>{linhas.some(x => x.sp) && <th>Paulistão</th>}</tr></thead>
        <tbody>{linhas.map(({ ano, s, cb, lib, sula, sp }) => (
          <tr key={ano}>
            <th scope="row" className="clube">{ano}</th>
            <td>{s ? <>{s[0]} · {s[1].pos}º <span className="apagado pequeno">{s[1].P} pts{s[1].mov ? ` ${MOV[s[1].mov]}` : ''}</span></> : <span className="apagado">·</span>}</td>
            <td>{cb ? FASE[cb.ate] : <span className="apagado">·</span>}</td>
            <td>{lib ? `Lib.: ${FASE_CONT[lib.ate]}` : sula ? `Sula: ${FASE_CONT[sula.ate]}` : <span className="apagado">·</span>}</td>
            {linhas.some(x => x.sp) && <td>{sp ? <>{sp[0]} · {sp[1].pos}º{sp[1].ate ? <span className="apagado pequeno"> {FASE[sp[1].ate]}</span> : ''}</> : <span className="apagado">·</span>}</td>}
          </tr>
        ))}</tbody>
      </table></div>
      <p className="pequeno apagado" style={{ margin: '6px 0 0' }}>Série: colocação geral e pontos da fase de liga (na C, a primeira fase; na D, a de grupos). Copas: até onde chegou. Paulistão: a primeira fase em tabela única e o mata-mata. A partir de 2021 na CBF e de 2022 nas copas continentais e no Paulistão.</p>
    </div>
  );
}
