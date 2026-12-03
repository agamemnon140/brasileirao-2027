// As três áreas da barra de baixo, além das competições: Clube, 2028 e Ajustes
// (docs/DECISOES.md, 15 e 20).
import { useState } from 'react';
import { ENTRADAS, PUBLICADA, COMPETICOES, CLUBES } from './dados.js';
import { colunasDe, valorDe, comNumeros, composicao2028, AJUSTES_PADRAO } from '../engine/projecao.mjs';
import { pct, num1, num2, dataBR, dataHoraBR, diaBR, curto, Troca, EscolherClube, Barras } from './pecas.jsx';

const ord = n => `${n}º`;
const C2028 = composicao2028(ENTRADAS, PUBLICADA);

// ------------------------------------------------------------------ Clube

export function Clube({ favorito, setFavorito, abrir }) {
  if (!favorito) return (
    <>
      <div className="vazio"><h2>Escolha um clube</h2><p>Ele fica marcado nas tabelas e esta tela junta tudo o que o modelo diz dele: força, chances em cada competição, próximos jogos e onde deve jogar em 2028.</p></div>
      <EscolherClube valor={null} onChange={setFavorito} clubes={CLUBES} vazio="Escolher clube…" />
    </>
  );
  // Competições do clube. Na Sul-Americana a lista inclui quem pode descer da Libertadores:
  // o cartão só aparece para quem entra direto ou desce em pelo menos 1% das temporadas.
  const linhaDe = x => PUBLICADA.competicoes[x.id].linhas.find(y => y.time === favorito);
  const entraDireto = x => Object.values(x.entradas).some(v => (Array.isArray(v) ? v : Object.values(v).flat()).includes(favorito));
  const c = ENTRADAS.clubes[favorito], f = PUBLICADA.forca[favorito], comps = comNumeros(COMPETICOES).filter(x => x.times.includes(favorito) && (!x.depende || entraDireto(x) || (linhaDe(x).ev.grupos || 0) + (linhaDe(x).ev.playoff || 0) >= 1));
  const proximos = comps.flatMap(x => (PUBLICADA.competicoes[x.id].jogos || []).filter(j => !j.placar && (j.casa === favorito || j.fora === favorito)).map(j => ({ ...j, comp: x })))
    .sort((a, b) => (a.data || '9').localeCompare(b.data || '9') || a.rodada - b.rodada).slice(0, 5);
  const c28 = C2028.clubes[favorito], partidaAtk = Math.exp(f.rho), partidaDef = Math.exp(-f.rho), var_ = (agora, antes) => Math.round((agora / antes - 1) * 100);
  return (
    <>
      <div className="ferramentas"><EscolherClube valor={favorito} onChange={setFavorito} clubes={CLUBES} vazio="Nenhum clube" /></div>
      <h2>{favorito}</h2>
      <p className="apagado">{c.serie ? `Série ${c.serie} em 2027` : 'Sem série nacional em 2027'}{c.em2026?.pos ? `; ${ord(c.em2026.pos)} da Série ${c.em2026.serie} em 2026` : c.em2026 ? `; Série ${c.em2026.serie} em 2026` : ''}.{c.premissa ? ` ${c.premissa}` : ''}</p>

      <div className="cartoes">
        <div className="cartao">
          <h3>Força</h3>
          <div className="metricas">
            <div className="metrica"><b>{f.atk >= 1 ? '+' : '−'}{Math.abs(Math.round((f.atk - 1) * 100))}%</b><span>gols marcados</span></div>
            <div className="metrica"><b>{f.def >= 1 ? '+' : '−'}{Math.abs(Math.round((f.def - 1) * 100))}%</b><span>gols sofridos</span></div>
          </div>
          <p className="pequeno apagado">Em relação a um clube médio da Série A, em qualquer competição. {Math.abs(var_(f.atk, partidaAtk)) + Math.abs(var_(f.def, partidaDef)) === 0 ? 'Ainda é a força de partida: nenhum jogo de 2027 foi disputado.' : `Desde o começo do ano: ataque ${var_(f.atk, partidaAtk) >= 0 ? '+' : '−'}${Math.abs(var_(f.atk, partidaAtk))}%, gols sofridos ${var_(f.def, partidaDef) >= 0 ? '+' : '−'}${Math.abs(var_(f.def, partidaDef))}%.`}</p>
          <table className="pecas"><tbody>
            {f.pecas.length ? f.pecas.map(([r, v]) => <tr key={r}><th scope="row" className="clube" style={{ fontWeight: 500 }}>{r}</th><td>{v > 0 ? '+' : '−'}{num2(Math.abs(v))}</td></tr>) : <tr><th scope="row" className="clube" style={{ fontWeight: 500 }}>na média da Série A de 2026</th><td>0,00</td></tr>}
            <tr><th scope="row" className="clube">força de partida</th><td><strong>{f.rho > 0 ? '+' : f.rho < 0 ? '−' : ''}{num2(Math.abs(f.rho))}</strong></td></tr>
          </tbody></table>
        </div>
        {comps.map(x => { const l = linhaDe(x), cols = colunasDe(x); return (
          <div className="cartao" key={x.id}>
            <h3>{x.nome}</h3>
            <div className="metricas">
              {x.tipo !== 'copa' && <div className="metrica"><b>{num1(l.pts)}</b><span>{x.grupos ? 'pontos no grupo' : 'pontos'}</span></div>}
              {cols.map(col => <div className="metrica" key={col.id}><b>{pct(valorDe(l, col))}%</b><span>{curto(col)}</span></div>)}
            </div>
            {x.depende && !entraDireto(x) && <p className="pequeno apagado">Só nas temporadas em que o {favorito} cai da Libertadores: eliminado na Fase 3 ou terceiro do grupo.</p>}
            <p style={{ marginBottom: 0 }}><button type="button" className="texto" onClick={() => abrir(x.id)}>Abrir {x.nome}</button></p>
          </div>
        ); })}
        {c28 && (
          <div className="cartao">
            <h3>Onde joga em 2028</h3>
            <Barras linhas={c28.caminhos.map(([r, v]) => [r, v, r.startsWith('cai') ? 'ruim' : r.startsWith('permanece') || r.startsWith('não sobe') ? 'neutro' : ''])} />
          </div>
        )}
      </div>
      {comps.length === 0 && <p className="vazio">O {favorito} só joga competições que ainda não têm números.</p>}

      <h2>Próximos jogos</h2>
      {proximos.length ? proximos.map(j => (
        <div className="jogo" key={j.comp.id + j.casa + j.fora}>
          <div className="meta"><span>{j.comp.nome}, rodada {j.rodada}{j.data ? `, ${diaBR(j.data)}` : ''}</span><span>{j.casa === favorito ? 'em casa' : 'fora'}</span></div>
          <div className="times"><span>{j.casa}</span><span className="apagado">×</span><span className="fora">{j.fora}</span></div>
          <Barras linhas={[[`vitória do ${favorito}`, j.casa === favorito ? j.pH : j.pA, ''], ['empate', j.pD, 'neutro'], ['derrota', j.casa === favorito ? j.pA : j.pH, 'ruim']]} />
        </div>
      )) : <p className="apagado">Nenhuma competição do {favorito} tem tabela com datas ainda.</p>}
    </>
  );
}

// ------------------------------------------------------------------ 2028

const TOM_CAMINHO = (de, serie) => (de === serie ? 'fica' : de < serie ? 'cai' : 'sobe'); // 'A' < 'B': cair é ir para a letra seguinte
const ABAS_2028 = [['series', 'Séries'], ['estados', 'Estados'], ['copas', 'Copas'], ['ranking', 'Ranking']];
const AINDA_NAO = {
  estados: 'Quantos clubes cada estado terá em cada série de 2028. Precisa dos estaduais dos 27 estados simulados junto com a Série D; hoje só o Paulistão está no simulador.',
  copas: 'Quem vai à Libertadores, à Sul-Americana e à Copa do Brasil de 2028. A linha das vagas depende dos campeões das copas de 2027, e para isso a Série A e as copas precisam ser sorteadas na mesma temporada; hoje cada competição é simulada em separado.',
  ranking: 'O Ranking Nacional de Clubes de 2028, que decide vagas e potes. Ainda não foi construído.'
};

export function Ano2028({ favorito }) {
  const [aba, setAba] = useState('series'), [serie, setSerie] = useState('A');
  // quem tem menos de 1% de chance na série fica fora da lista (são dezenas de clubes da Série D na lista da C)
  const todos = C2028.series[serie], lista = todos.filter(t => C2028.clubes[t][serie] >= 1), esperados = C2028.esperado[serie];
  return (
    <>
      <div className="ferramentas"><Troca rotulo="Visão de 2028" valor={aba} onChange={setAba} opcoes={ABAS_2028} /></div>
      {aba !== 'series' ? <div className="vazio"><h2>{ABAS_2028.find(a => a[0] === aba)[1]}: ainda sem números</h2><p>{AINDA_NAO[aba]}</p></div> : (
        <>
          <div className="ferramentas"><Troca rotulo="Série de 2028" valor={serie} onChange={setSerie} opcoes={[...'ABCD'].map(s => [s, `Série ${s}`])} /></div>
          <h2>Série {serie} de 2028: {C2028.tamanho[serie]} vagas</h2>
          <p>Nenhuma vaga está garantida por pontos antes de a bola rolar. A lista mostra a chance de cada clube estar na Série {serie} em 2028 e por qual caminho.
            {serie === 'C' && (C2028.temD ? ' Seis das 28 vagas são de quem subir da Série D de 2027, cuja lista de clubes ainda é projetada.' : ' Seis das 28 vagas são de quem subir da Série D de 2027, que ainda não tem números.')}
            {serie === 'D' && ' Só aparecem os dois que caem da Série C: as outras 94 vagas vêm dos estaduais, das copas e do ranking de 2027, que o simulador ainda não cobre.'}</p>
          <div>
            {lista.map(t => { const c = C2028.clubes[t], tom = TOM_CAMINHO(c.de, serie); return (
              <div className="serie28" key={t} style={t === favorito ? { boxShadow: 'inset 4px 0 0 var(--marca)', paddingLeft: 10 } : undefined}>
                <div><span className="nome">{t}</span> <span className="de">{tom === 'fica' ? `permanece` : tom === 'sobe' ? `sobe da Série ${c.de}` : `cai da Série ${c.de}`}</span></div>
                <div className="p">{pct(c[serie])}%</div>
                <div className="trilho"><i className={tom} style={{ width: `${c[serie]}%` }} /></div>
              </div>
            ); })}
          </div>
          {todos.length > lista.length && <p className="pequeno apagado">Mais {todos.length - lista.length} clubes têm menos de 1% de chance e não aparecem.</p>}
          <p className="estado">Soma das chances: {num1(esperados)} clubes{C2028.semDono[serie] && serie !== 'A' && serie !== 'B' ? `, mais ${C2028.semDono[serie]} vagas sem dono por enquanto` : ''}. Premissa: valem para 2028 as regras de acesso e descenso de 2027; o regulamento de 2028 não existe ainda.</p>
        </>
      )}
    </>
  );
}

// ------------------------------------------------------------------ Ajustes

const DIRECOES = [
  ['gramado', 'Gramado', 'verde de campo', ['#0e4a33', '#fbfcf8', '#177245', '#bf2f1f']],
  ['sumula', 'Súmula', 'preto e branco', ['#0b0c0e', '#ffffff', '#00704a', '#c8102e']],
  ['canarinho', 'Canarinho', 'azul e amarelo', ['#0f2260', '#f5c400', '#00704a', '#c5112f']]
];

export function Ajustes({ tema, setTema, direcao, setDirecao, favorito, setFavorito, ajustes, setAjustes, nPlacares, limparPlacares }) {
  const padrao = ajustes.preset === AJUSTES_PADRAO.preset && ajustes.drift === AJUSTES_PADRAO.drift;
  return (
    <>
      <h2>Aparência</h2>
      <div className="campo"><span className="rotulo">Tema</span><Troca rotulo="Tema" valor={tema} onChange={setTema} opcoes={[['auto', 'Do aparelho'], ['claro', 'Claro'], ['escuro', 'Escuro']]} /></div>
      <div className="campo">
        <span className="rotulo">Direção de cor</span>
        <div className="direcoes">
          {DIRECOES.map(([id, nome, desc, cores]) => (
            <button type="button" key={id} className="direcao" aria-pressed={direcao === id} onClick={() => setDirecao(id)}>
              <span className="amostra">{cores.map(c => <i key={c} style={{ background: c }} />)}</span>
              <span className="nome">{nome}<small>{desc}</small></span>
            </button>
          ))}
        </div>
        <p className="pequeno apagado">Gramado é o padrão. Cada direção tem versão clara e escura.</p>
      </div>

      <h2>Clube favorito</h2>
      <div className="campo"><EscolherClube valor={favorito} onChange={setFavorito} clubes={CLUBES} vazio="Nenhum" /><p className="pequeno apagado">Fica marcado nas tabelas e abre a tela Clube.</p></div>

      <h2>Modelo</h2>
      <div className="campo"><span className="rotulo">Quanto cada jogo muda a força</span><Troca rotulo="Aprendizado" valor={ajustes.preset} onChange={preset => setAjustes({ ...ajustes, preset })} opcoes={[['conservador', 'Conservador'], ['base', 'Base'], ['agressivo', 'Agressivo']]} /></div>
      <div className="campo"><span className="rotulo">Incerteza que cresce a cada rodada futura (drift)</span><Troca rotulo="Drift" valor={ajustes.drift} onChange={drift => setAjustes({ ...ajustes, drift })} opcoes={[[0, 'Nenhuma'], [15, '15'], [30, '30']]} /></div>
      <p className="pequeno apagado">A projeção publicada usa Conservador e 15, a configuração que foi medida. Mudar qualquer um refaz as chances no seu aparelho, com 10.000 temporadas por competição.</p>
      {!padrao && <p><button type="button" className="botao" onClick={() => setAjustes(AJUSTES_PADRAO)}>Voltar ao modelo publicado</button></p>}

      <h2>Placares digitados</h2>
      <p>{nPlacares ? `${nPlacares} ${nPlacares === 1 ? 'placar digitado' : 'placares digitados'} na tela Jogos.` : 'Nenhum placar digitado.'}</p>
      {nPlacares > 0 && <p><button type="button" className="botao" onClick={limparPlacares}>Apagar os placares digitados</button></p>}

      <h2>Sobre</h2>
      <p className="pequeno">Projeção publicada em {dataHoraBR(PUBLICADA.geradoEm)}, com {PUBLICADA.nS.toLocaleString('pt-BR')} temporadas por competição. Código, dados e o registro de decisões estão em <a href="https://github.com/agamemnon140/brasileirao-2027">github.com/agamemnon140/brasileirao-2027</a>.</p>
    </>
  );
}
