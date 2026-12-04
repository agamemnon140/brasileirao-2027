// As três áreas da barra de baixo, além das competições: Clube, 2028 e Ajustes
// (docs/DECISOES.md, 15 e 20).
import { useState } from 'react';
import { ENTRADAS, PUBLICADA, COMPETICOES, CLUBES } from './dados.js';
import { colunasDe, valorDe, comNumeros, composicao2028, AJUSTES_PADRAO } from '../engine/projecao.mjs';
import { pct, num1, num2, dataBR, dataHoraBR, diaBR, curto, Troca, EscolherClube, Barras, Chance } from './pecas.jsx';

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
  // 2028 do clube: a série (pelas chances de 2027) e as copas e o ranking (pela visão de 2028)
  const y28 = { d: Y.serieD.find(x => x.time === favorito), lib: Y.libertadores.find(x => x.time === favorito), sula: Y.sulAmericana.find(x => x.time === favorito), cb: Y.copaDoBrasil.find(x => x.time === favorito), pos: Y.ranking.findIndex(x => x.time === favorito) };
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
        {(c28 || y28.d || y28.cb) && (
          <div className="cartao">
            <h3>Onde joga em 2028</h3>
            <Barras linhas={[
              ...(c28 ? c28.caminhos.filter(([r]) => !r.startsWith('não sobe')).map(([r, v]) => [r, v, r.startsWith('cai') ? 'ruim' : r.startsWith('permanece') ? 'neutro' : '']) : []),
              ...(y28.d && (!c28 || c28.de === 'D') ? [['joga a Série D de 2028', y28.d.p, 'neutro']] : []),
              ...(y28.lib ? [['Libertadores de 2028', y28.lib.p, '']] : []), ...(y28.sula ? [['Sul-Americana de 2028', y28.sula.p, 'neutro']] : []), ...(y28.cb ? [['Copa do Brasil de 2028', y28.cb.p, 'neutro']] : [])
            ]} />
            {y28.pos >= 0 && <p className="pequeno apagado" style={{ marginBottom: 0 }}>Ranking da CBF de 2028: entre {Y.ranking[y28.pos].p10}º e {Y.ranking[y28.pos].p90}º. Premissas na área 2028.</p>}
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
// O que vale para os estaduais de 2027: enquanto nenhum tem dado de 2027, todos repetem 2026;
// depois, a frase conta quantos já têm o resultado e quantos só a lista de participantes.
export function fraseDosEstaduais(E) {
  const fim = E ? E.encerrados.length : 0, meio = E ? (E.emAndamento || []).length : 0, part = E ? E.participantes.length : 0;
  if (!fim && !meio && !part) return 'Os estaduais, as copas estaduais e as copas regionais de 2027 repetem a classificação de 2026, menos o Paulistão, que é simulado.';
  const partes = [fim ? `${fim} já ${fim === 1 ? 'tem' : 'têm'} o resultado de 2027` : null, meio ? `${meio} ${meio === 1 ? 'entra' : 'entram'} com a classificação parcial` : null, part ? `${part} ${part === 1 ? 'tem' : 'têm'} só a lista de quem joga` : null].filter(Boolean);
  const lista = partes.length > 1 ? `${partes.slice(0, -1).join(', ')} e ${partes[partes.length - 1]}` : partes[0], resto = E.repetem2026.length;
  return `Dos 26 estaduais fora de São Paulo, ${lista}${resto ? `; ${resto === 1 ? 'o outro repete' : `os outros ${resto} repetem`} a classificação de 2026` : ''}. O Paulistão é simulado. Copas estaduais e regionais ainda sem resultado de 2027 repetem a classificação de 2026.`;
}
const ABAS_2028 = [['series', 'Séries'], ['estados', 'Estados'], ['copas', 'Copas'], ['ranking', 'Ranking']];
const Y = PUBLICADA.ano2028;
const VIA_D = [['caiu', 'cai da Série C'], ['estadual', 'vaga do estado'], ['fase3', '3ª fase da Série D de 2027'], ['ranking', 'ranking da CBF']];
const viaPrincipal = (x, vias) => vias.reduce((m, v) => (x[v[0]] > x[m[0]] ? v : m))[1];

// Lista com corte: os primeiros `limite` e um botão para o resto.
function Corte({ itens, limite = 40, children, oQue = 'clubes' }) {
  const [tudo, setTudo] = useState(false), cortar = !tudo && itens.length > limite + 8;
  return (
    <>
      {children(cortar ? itens.slice(0, limite) : itens)}
      {cortar && <p><button type="button" className="botao" onClick={() => setTudo(true)}>Mostrar os outros {itens.length - limite} {oQue}</button></p>}
    </>
  );
}
const Linha28 = ({ nome, de, p, tom, favorito }) => (
  <div className="serie28" style={nome === favorito ? { boxShadow: 'inset 4px 0 0 var(--marca)', paddingLeft: 10 } : undefined}>
    <div><span className="nome">{nome}</span> <span className="de">{de}</span></div>
    <div className="p">{pct(p)}%</div>
    <div className="trilho"><i className={tom} style={{ width: `${p}%` }} /></div>
  </div>
);

function Series28({ favorito, inicial }) {
  const [serie, setSerie] = useState(inicial || 'A');
  // quem tem menos de 1% de chance na série fica fora da lista (são dezenas de clubes da Série D na lista da C)
  const todos = C2028.series[serie], lista = todos.filter(t => C2028.clubes[t][serie] >= 1), esperados = C2028.esperado[serie];
  const d = Y.serieD.filter(x => x.p >= 1);
  return (
    <>
      <div className="ferramentas"><Troca rotulo="Série de 2028" valor={serie} onChange={setSerie} opcoes={[...'ABCD'].map(s => [s, `Série ${s}`])} /></div>
      <h2>Série {serie} de 2028: {C2028.tamanho[serie]} vagas</h2>
      {serie !== 'D' ? (
        <>
          <p>Nenhuma vaga está garantida por pontos antes de a bola rolar. A lista mostra a chance de cada clube estar na Série {serie} em 2028 e por qual caminho.
            {serie === 'C' && ' Seis das 28 vagas são de quem subir da Série D de 2027, cuja lista de clubes ainda é projetada.'}</p>
          <div>{lista.map(t => { const c = C2028.clubes[t], tom = TOM_CAMINHO(c.de, serie); return <Linha28 key={t} nome={t} favorito={favorito} p={c[serie]} tom={tom} de={tom === 'fica' ? 'permanece' : tom === 'sobe' ? `sobe da Série ${c.de}` : `cai da Série ${c.de}`} />; })}</div>
          {todos.length > lista.length && <p className="pequeno apagado">Mais {todos.length - lista.length} clubes têm menos de 1% de chance e não aparecem.</p>}
          <p className="estado">Soma das chances: {num1(esperados)} clubes. Premissa: valem para 2028 as regras de acesso e descenso de 2027; o regulamento de 2028 não existe ainda.</p>
        </>
      ) : (
        <>
          <p>As 96 vagas, na ordem do regulamento de 2027: os dois que caem da Série C, 64 vagas das federações pela classificação dos estaduais, quem chegou à 3ª fase da Série D de 2027 sem subir e, para completar, os mais bem colocados no ranking da CBF. Ao lado de cada clube, o caminho mais provável.</p>
          <Corte itens={d} limite={60}>{L => <div>{L.map(x => <Linha28 key={x.time + x.uf} nome={`${x.time}`} favorito={favorito} p={x.p} tom={x.caiu > 50 ? 'cai' : 'fica'} de={`${x.uf}, ${viaPrincipal(x, VIA_D)}`} />)}</div>}</Corte>
          {Y.serieD.length > d.length && <p className="pequeno apagado">Mais {Y.serieD.length - d.length} clubes têm menos de 1% de chance e não aparecem.</p>}
          <p className="estado">Soma das chances: {num1(Y.serieD.reduce((a, x) => a + x.p, 0) / 100)} clubes, mais {num1(Y.semDono.serieD)} vaga sem dono (copa estadual sem campeão nos dados). As vagas das federações supõem que os estaduais de 2027 repetem os de 2026; em São Paulo vale o Paulistão simulado.</p>
        </>
      )}
    </>
  );
}

function Estados28() {
  const linhas = [...Y.estados].sort((a, b) => b.A + b.B + b.C + b.D - (a.A + a.B + a.C + a.D));
  const cel = (e, s) => <td key={s}>{num1(e[s])} <span className="apagado pequeno">({e.em2027[s]})</span></td>;
  return (
    <>
      <h2>Clubes de cada estado em 2028</h2>
      <p>Quantos clubes cada estado deve ter em cada série, na média das temporadas sorteadas. Entre parênteses, quantos tem em 2027.</p>
      <div className="rolagem">
        <table>
          <thead><tr><th className="clube">Estado</th><th>Série A</th><th>Série B</th><th>Série C</th><th>Série D</th></tr></thead>
          <tbody>{linhas.map(e => <tr key={e.uf}><th scope="row" className="clube">{e.uf}</th>{['A', 'B', 'C', 'D'].map(s => cel(e, s))}</tr>)}</tbody>
        </table>
      </div>
      <p className="estado">A Série D de cada estado é quase toda cota fixa da federação (64 das 96 vagas); o que varia é quem cai da Série C, quem sobe e quem entra pelo ranking. As cotas são as de 2027.</p>
      {Y.estaduais && Y.estaduais.repetem2026.length < 26 && <p className="estado">Estaduais de 2027 nos dados{Y.estaduais.atualizadoEm ? ` (até ${Y.estaduais.atualizadoEm.split('-').reverse().join('/')})` : ''}: {[Y.estaduais.encerrados.length ? `encerrados ${Y.estaduais.encerrados.join(', ')}` : null, (Y.estaduais.emAndamento || []).length ? `com classificação parcial ${Y.estaduais.emAndamento.join(', ')}` : null, Y.estaduais.participantes.length ? `só com a lista de participantes ${Y.estaduais.participantes.join(', ')}` : null].filter(Boolean).join('; ')}.</p>}
    </>
  );
}

function Copas28({ favorito, inicial }) {
  const [copa, setCopa] = useState(inicial || 'lib'), cb = Y.copaDoBrasil.filter(x => x.p >= 1);
  const fav = t => (t === favorito ? 'favorito' : '');
  return (
    <>
      <div className="ferramentas"><Troca rotulo="Copa de 2028" valor={copa} onChange={setCopa} opcoes={[['lib', 'Libertadores'], ['sula', 'Sul-Americana'], ['cb', 'Copa do Brasil']]} /></div>
      {copa === 'lib' && (
        <>
          <h2>Brasileiros na Libertadores de 2028</h2>
          <p>Vão aos grupos o campeão da Copa do Brasil e os quatro primeiros do Brasileiro; o 5º do Brasileiro e o vice da Copa do Brasil jogam a fase preliminar. Campeão brasileiro da Libertadores ou da Sul-Americana de 2027 abre uma vaga a mais. Quem já tem vaga passa a sua adiante.</p>
          <div className="rolagem"><table className="projecao">
            <thead><tr><th className="clube">Clube</th><th className="col-chance">Vai</th><th className="col-chance">Grupos</th><th className="col-chance">Pré</th></tr></thead>
            <tbody>{Y.libertadores.filter(x => x.p >= 1).map(x => <tr key={x.time} className={fav(x.time)}><th scope="row" className="clube">{x.time}</th><Chance v={x.p} /><Chance v={x.grupos} /><Chance v={x.pre} tom="neutro" max={40} /></tr>)}</tbody>
          </table></div>
          <p className="estado">Em média {num1(Y.libertadores.reduce((a, x) => a + x.p, 0) / 100)} brasileiros por temporada sorteada. Só entra quem está na Série A de 2028.</p>
        </>
      )}
      {copa === 'sula' && (
        <>
          <h2>Brasileiros na Sul-Americana de 2028</h2>
          <p>Os seis mais bem colocados do Brasileiro de 2027 que não foram à Libertadores.</p>
          <div>{Y.sulAmericana.filter(x => x.p >= 1).map(x => <Linha28 key={x.time} nome={x.time} favorito={favorito} p={x.p} tom="fica" de="" />)}</div>
        </>
      )}
      {copa === 'cb' && (
        <>
          <h2>Copa do Brasil de 2028: 128 vagas</h2>
          <p>Os 20 da Série A de 2028, seis campeões (quatro copas regionais, Série C e Série D de 2027) e 102 vagas dos estados. A última coluna é a chance de entrar já na 2ª fase, que vai para os 66 mais bem colocados no ranking entre os que vêm dos estados.</p>
          <Corte itens={cb} limite={60}>{L => (
            <div className="rolagem"><table className="projecao">
              <thead><tr><th className="clube">Clube</th><th className="col-chance">Vai</th><th className="col-chance" title="Pela Série A de 2028">Sér. A</th><th className="col-chance" title="Como campeão regional, da Série C ou da Série D">Camp.</th><th className="col-chance" title="Pela vaga do estado">Est.</th><th className="col-chance" title="Entra na 2ª fase">2ª f.</th></tr></thead>
              <tbody>{L.map(x => <tr key={x.time + x.uf} className={fav(x.time)}><th scope="row" className="clube">{x.time}<span className="selo">{x.uf}</span></th><Chance v={x.p} /><Chance v={x.serieA} /><Chance v={x.campeao} tom="neutro" /><Chance v={x.estadual} tom="neutro" /><Chance v={x.fase2} tom="neutro" /></tr>)}</tbody>
            </table></div>
          )}</Corte>
          <p className="pequeno apagado">Colunas: vai à Copa do Brasil; pela Série A; como campeão; pela vaga do estado; entra na 2ª fase.</p>
          <p className="estado">{num1(Y.semDono.copaDoBrasil)} vagas de estado ficam sem dono: são de copas estaduais de 2026 sem campeão nos dados. As vagas dos estados e das copas regionais supõem que 2027 repete 2026; em São Paulo vale o Paulistão simulado.</p>
        </>
      )}
    </>
  );
}

function Ranking28({ favorito }) {
  const B = Y.rankingBase, F = B && B.finalDaCopa2026;
  return (
    <>
      <h2>Ranking Nacional de Clubes de 2028</h2>
      <p>O ranking que a CBF publica em dezembro de 2027 e que decide vagas e fases de entrada em 2028: soma os pontos de 2023 a 2027, com peso maior para o ano mais recente. Os de 2027 saem das temporadas sorteadas.</p>
      <Corte itens={Y.ranking} limite={60}>{L => (
        <div className="rolagem"><table>
          <thead><tr><th className="pos" /><th className="clube">Clube</th><th>Pontos</th><th title="Posição em 8 de cada 10 temporadas sorteadas">Posição</th></tr></thead>
          <tbody>{L.map((x, i) => <tr key={x.time + x.uf} className={x.time === favorito ? 'favorito' : ''}><td className="pos">{i + 1}</td><th scope="row" className="clube">{x.time}<span className="selo">{x.uf}{x.serie ? `, Série ${x.serie}` : ''}</span></th><td>{x.pts.toLocaleString('pt-BR')}</td><td>{x.p10 === x.p90 ? `${x.p10}º` : `${x.p10}º a ${x.p90}º`}</td></tr>)}</tbody>
        </table></div>
      )}</Corte>
      {B && B.conferido && <p className="estado">Os pontos de 2023 a 2026 são os que a CBF contou, refeitos dos jogos das quatro séries e da Copa do Brasil. A conferência: com os pesos do ranking de 2026, a soma dá o total publicado para {B.conferido.conferem} dos {B.conferido.clubes} clubes.</p>}
      {F && <p className="estado">A final da Copa do Brasil de 2026, {F.finalistas[0].nome} × {F.finalistas[1].nome}, ainda não tem resultado nos dados. Cada temporada sorteia o campeão ({Math.round(F.finalistas[0].pTitulo * 100)}% {F.finalistas[0].nome}, {Math.round(F.finalistas[1].pTitulo * 100)}% {F.finalistas[1].nome}), que soma {F.pontosAMaisDoCampeao} pontos a mais em 2026.</p>}
    </>
  );
}

export function Ano2028({ favorito, inicial = {} }) {
  const [aba, setAba] = useState(inicial.aba || 'series');
  return (
    <>
      <div className="ferramentas"><Troca rotulo="Visão de 2028" valor={aba} onChange={setAba} opcoes={ABAS_2028} /></div>
      <div className="aviso"><p><strong>Premissas de 2028.</strong> Valem as regras de 2027. {fraseDosEstaduais(Y.estaduais)} Série D e copas de 2027 ainda são lista e sorteio projetados.</p></div>
      {aba === 'series' && <Series28 favorito={favorito} inicial={inicial.serie} />}
      {aba === 'estados' && <Estados28 />}
      {aba === 'copas' && <Copas28 favorito={favorito} inicial={inicial.copa} />}
      {aba === 'ranking' && <Ranking28 favorito={favorito} />}
      <p className="estado">{Y.nS.toLocaleString('pt-BR')} temporadas sorteadas com as sete competições e o Paulistão juntos; as regras de vaga são aplicadas a cada uma.</p>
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
