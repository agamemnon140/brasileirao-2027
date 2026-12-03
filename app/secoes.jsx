// As seções de uma competição: Projeção, Jogos, Mata-mata, Uma temporada e Evolução. São as
// mesmas em todas (docs/DECISOES.md, 15); o que muda é o que a competição tem para mostrar.
import { useMemo, useState } from 'react';
import { ENTRADAS, PUBLICADA, EVOLUCAO, COMPETICOES } from './dados.js';
import { colunasDe, valorDe, comNumeros } from '../engine/projecao.mjs';
import { umaTemporada, chanceDoJogo } from '../engine/competicoes.mjs';
import { pct, num1, comSinal, dataBR, diaBR, hojeISO, curto, seloDoClube, Chance, Delta, Troca, EscolherClube, Barras } from './pecas.jsx';

const ord = n => `${n}º`;
const noComp = (comp, t) => (t && comp.times.includes(t) ? t : null);

// ------------------------------------------------------------------ Projeção

function Matriz({ comp, proj, favorito }) {
  const n = comp.times.length, tomDaPos = p => comp.zonas.find(z => z.id !== 'titulo' && p >= z.de && p <= z.ate)?.tom || 'neutro';
  const fimDeZona = new Set(comp.zonas.filter(z => z.tom !== 'ruim').map(z => z.ate)), inicioDeQueda = new Set(comp.zonas.filter(z => z.tom === 'ruim').map(z => z.de - 1));
  return (
    <div className="rolagem">
      <table className="matriz">
        <thead><tr><th className="clube">Clube</th>{Array.from({ length: n }, (_, i) => <th key={i}>{i + 1}</th>)}</tr></thead>
        <tbody>
          {proj.linhas.map(l => {
            const max = Math.max(...l.posF);
            return (
              <tr key={l.time} className={l.time === favorito ? 'favorito' : ''}>
                <th scope="row" className="clube">{l.time}</th>
                {l.posF.map((v, i) => (
                  <td key={i} className={`chance ${tomDaPos(i + 1)}${v / max > 0.58 ? ' forte' : ''}`} style={{ '--f': Math.round(Math.min(1, v / Math.max(max, 12)) * 100), borderRight: fimDeZona.has(i + 1) || inicioDeQueda.has(i + 1) ? '2px solid var(--tinta)' : undefined }} title={`${l.time}, ${ord(i + 1)}: ${num1(v)}%`}>{v >= 1 ? Math.round(v) : ''}</td>
                ))}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function Projecao({ comp, proj, favorito }) {
  const cols = colunasDe(comp), [ver, setVer] = useState('chances');
  const pontos = EVOLUCAO[comp.id] || [], anterior = pontos.length > 1 ? pontos.at(-2) : null;
  // A cor compara os clubes dentro da coluna, com um piso para a escala: numa coluna em que
  // todos têm chance parecida (Sul-Americana, playoff) ninguém fica com a cor cheia.
  const maximos = cols.map(c => Math.max(c.tom === 'neutro' ? 60 : 25, ...proj.linhas.map(l => valorDe(l, c))));
  const estadual = comp.tipo === 'estadual';
  return (
    <>
      <div className="ferramentas">
        {anterior && <Troca rotulo="O que mostrar" valor={ver} onChange={setVer} opcoes={[['chances', 'Chances'], ['variacao', `Variação desde ${dataBR(anterior.quando).slice(0, 5)}`]]} />}
      </div>
      {ver === 'variacao' && anterior && <p className="estado">Pontos percentuais a mais ou a menos do que em {dataBR(anterior.quando)}. {anterior.partida.includes('paulistao-2027') ? 'A previsão anterior é a do paulistao-2027, com a semente antiga: a diferença é sobretudo a troca do modelo.' : ''}</p>}
      <div className="rolagem">
        <table className="projecao">
          <thead>
            <tr><th className="pos" /><th className="clube">Clube</th><th className="col-pts" title="Pontos esperados na fase de liga">Pts</th>{cols.map(c => <th key={c.id} className="col-chance" title={c.rotulo}>{curto(c)}</th>)}</tr>
          </thead>
          <tbody>
            {proj.linhas.map((l, i) => {
              const a = anterior?.times[l.time];
              return (
                <tr key={l.time} className={l.time === favorito ? 'favorito' : ''}>
                  <td className="pos">{i + 1}</td>
                  <th scope="row" className="clube">{l.time}{estadual && <span className="selo">{seloDoClube(l.time)}</span>}</th>
                  {ver === 'chances' || !a
                    ? <><td className="pts" title={`${l.p10} a ${l.p90} pontos em 8 de cada 10 temporadas`}>{num1(l.pts)}</td>{cols.map((c, k) => <Chance key={c.id} v={valorDe(l, c)} max={maximos[k]} tom={c.tom} />)}</>
                    : <><td className="pts">{comSinal(l.pts - a[0])}</td>{cols.map((c, k) => <Delta key={c.id} v={a[k + 1] === null ? null : valorDe(l, c) - a[k + 1]} bomSubir={c.tom !== 'ruim'} />)}</>}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="estado">Chances em %. A cor compara os clubes dentro de cada coluna. Ordem pelos pontos esperados na fase de liga.</p>

      <details>
        <summary>Em que posição cada um termina</summary>
        <div className="dentro"><Matriz comp={comp} proj={proj} favorito={favorito} /></div>
      </details>
      <details>
        <summary>Quantos pontos bastam</summary>
        <div className="dentro">
          <ul className="premissas">
            {proj.cortes.filter(c => c.zona !== 'titulo' || comp.formato === 'pontosCorridos').map(c => { const z = comp.zonas.find(x => x.id === c.zona); return (
              <li key={c.zona}>{z.tom === 'ruim' ? `Queda: o ${ord(c.pos)}, primeiro a cair, faz` : `${z.rotulo}: o ${ord(c.pos)} faz`} <strong>{c.p50} pontos</strong> na temporada do meio, e entre {c.p10} e {c.p90} em 8 de cada 10.</li>
            ); })}
          </ul>
          {comp.tipo === 'liga' && !proj.jogosRealizados && <p className="pequeno apagado">Antes da 1ª rodada o modelo espalha os pontos mais do que os campeonatos reais: conferida com 2022 a 2026, o primeiro rebaixado sai de 2 a 6 pontos abaixo do que aconteceu, e o campeão, de 4 a 9 acima. As chances de cada zona não têm esse desvio.</p>}
        </div>
      </details>
      <details>
        <summary>Premissas e como foi calculado</summary>
        <div className="dentro">
          <ul className="premissas">
            {comp.premissas.map(p => <li key={p}>{p}</li>)}
            <li>Força de cada clube: uma só para todas as competições. Parte de uma regra sobre a série e a campanha de 2026 e muda a cada jogo de 2027, de qualquer competição.</li>
            <li>{num1(comp.gols.total).replace(',0', '')} gols por jogo entre iguais, {Math.round(comp.gols.pesoCasa * 1000) / 10}% deles do mandante{comp.gols.descontoSerieA ? '; o clube de Série A rende menos dentro do estadual, e isso vale só aqui' : ''}.</li>
            <li>{proj.nS.toLocaleString('pt-BR')} temporadas sorteadas{proj.mandoSorteado ? ', com o mando sorteado em cada uma' : ''}.</li>
          </ul>
        </div>
      </details>
    </>
  );
}

// ------------------------------------------------------------------ Jogos

function Tres({ pH, pD, pA }) {
  return (
    <div className="tres" style={{ gridTemplateColumns: `${pH}fr ${pD}fr ${pA}fr` }} role="img" aria-label={`Mandante ${pct(pH)}%, empate ${pct(pD)}%, visitante ${pct(pA)}%`}>
      <span className="v">{Math.round(pH)}%</span><span className="e">{Math.round(pD)}%</span><span className="d">{Math.round(pA)}%</span>
    </div>
  );
}

function Jogo({ j, comp, eSe, rotuloComp }) {
  const chave = `${comp.id}|${j.casa}|${j.fora}`, digitado = eSe.placares[chave], real = j.placar && !digitado;
  const [gc, setGc] = useState(digitado ? String(digitado.gc) : ''), [gf, setGf] = useState(digitado ? String(digitado.gf) : '');
  const mudar = (a, b) => { setGc(a); setGf(b); if (a !== '' && b !== '' && +a >= 0 && +b >= 0) eSe.definir({ comp: comp.id, casa: j.casa, fora: j.fora, gc: +a, gf: +b, rodada: j.rodada, data: j.data }); else if (digitado) eSe.remover(chave); };
  return (
    <div className={`jogo${digitado ? ' digitado' : ''}`}>
      <div className="meta"><span>{rotuloComp ? `${rotuloComp}, ` : ''}rodada {j.rodada}{j.data ? `, ${diaBR(j.data)}` : ''}</span><span>{digitado ? 'placar digitado por você' : real ? 'encerrado' : `gols esperados ${num1(j.lC)} a ${num1(j.lF)}`}</span></div>
      <div className="times">
        <span>{j.casa}</span>
        <span className="placar">
          {real ? <><span className="real">{j.placar[0]}</span><span>×</span><span className="real">{j.placar[1]}</span></>
            : <><input type="number" inputMode="numeric" min="0" max="19" value={gc} onChange={e => mudar(e.target.value, gf)} aria-label={`Gols do ${j.casa}`} /><span>×</span><input type="number" inputMode="numeric" min="0" max="19" value={gf} onChange={e => mudar(gc, e.target.value)} aria-label={`Gols do ${j.fora}`} /></>}
        </span>
        <span className="fora">{j.fora}</span>
      </div>
      {!real && !digitado && <Tres pH={j.pH} pD={j.pD} pA={j.pA} />}
    </div>
  );
}

// Sem tabela oficial: quem enfrenta quem já se sabe; mostra as chances de um clube contra cada adversário.
function SemTabela({ comp, estado, favorito }) {
  const [clube, setClube] = useState(noComp(comp, favorito) || comp.times[0]);
  const linhas = useMemo(() => comp.times.filter(t => t !== clube).map(t => {
    const c = chanceDoJogo(comp, estado, clube, t), f = chanceDoJogo(comp, estado, t, clube);
    return { t, casa: [c.pH * 100, c.pD * 100, c.pA * 100], fora: [f.pA * 100, f.pD * 100, f.pH * 100] };
  }).sort((a, b) => a.casa[0] - b.casa[0]), [comp, estado, clube]);
  return (
    <>
      <div className="vazio">
        <h2>A tabela ainda não saiu</h2>
        <p>{comp.turnos === 2 ? 'Os jogos já são conhecidos, porque todo par se enfrenta uma vez em cada casa; falta a ordem das rodadas.' : 'Cada par se enfrenta uma vez; falta saber quem manda cada jogo e a ordem das rodadas.'} Enquanto isso, veja a chance de um clube contra cada adversário.</p>
      </div>
      <div className="ferramentas"><EscolherClube valor={clube} onChange={setClube} clubes={[...comp.times].sort((a, b) => a.localeCompare(b, 'pt-BR'))} /></div>
      <div className="rolagem">
        <table>
          <thead><tr><th className="clube">{clube} contra</th><th colSpan="3">em casa: V, E, D</th><th colSpan="3">fora: V, E, D</th></tr></thead>
          <tbody>
            {linhas.map(l => (
              <tr key={l.t}><th scope="row" className="clube">{l.t}</th>
                <Chance v={l.casa[0]} tom="bom" /><Chance v={l.casa[1]} tom="neutro" /><Chance v={l.casa[2]} tom="ruim" />
                <Chance v={l.fora[0]} tom="bom" /><Chance v={l.fora[1]} tom="neutro" /><Chance v={l.fora[2]} tom="ruim" /></tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="estado">Do adversário mais difícil para o mais fácil, pela chance de vitória em casa.</p>
    </>
  );
}

// Agenda de todas as competições que já têm tabela, por data (docs/DECISOES.md, 16).
const agendaGeral = () => comNumeros(COMPETICOES).flatMap(c => (PUBLICADA.competicoes[c.id]?.jogos || []).filter(j => j.data).map(j => ({ ...j, comp: c })))
  .sort((a, b) => a.data.localeCompare(b.data) || a.comp.nome.localeCompare(b.comp.nome));

function Jogos({ comp, proj, estado, eSe, favorito }) {
  const rodadas = useMemo(() => [...new Set(proj.jogos.map(j => j.rodada))].sort((a, b) => a - b), [proj]);
  const atual = useMemo(() => { const h = hojeISO(), r = proj.jogos.find(j => !j.placar && (!j.data || j.data >= h)); return r ? r.rodada : rodadas.at(-1); }, [proj, rodadas]);
  const [modo, setModo] = useState('rodada'), [rodada, setRodada] = useState(atual);
  if (!comp.tabela) return <SemTabela comp={comp} estado={estado} favorito={favorito} />;
  const i = rodadas.indexOf(rodada);
  const agenda = modo === 'data' ? agendaGeral() : null;
  return (
    <>
      <div className="ferramentas"><Troca rotulo="Como listar" valor={modo} onChange={setModo} opcoes={[['rodada', 'Por rodada'], ['data', 'Por data, todas as competições']]} /></div>
      {modo === 'rodada' ? (
        <>
          <div className="passador">
            <button type="button" className="seta" disabled={i <= 0} onClick={() => setRodada(rodadas[i - 1])} aria-label="Rodada anterior">‹</button>
            <span className="rodada">Rodada {rodada} de {rodadas.at(-1)}</span>
            <button type="button" className="seta" disabled={i >= rodadas.length - 1} onClick={() => setRodada(rodadas[i + 1])} aria-label="Próxima rodada">›</button>
            {rodada !== atual && <button type="button" className="texto" onClick={() => setRodada(atual)}>Ir para a rodada atual</button>}
          </div>
          {proj.jogos.filter(j => j.rodada === rodada).map(j => <Jogo key={j.casa + j.fora} j={j} comp={comp} eSe={eSe} />)}
        </>
      ) : (
        [...new Set(agenda.map(j => j.data))].map(d => (
          <div key={d}>
            <div className="dia">{diaBR(d)}</div>
            {agenda.filter(j => j.data === d).map(j => <Jogo key={j.comp.id + j.casa + j.fora} j={j} comp={j.comp} eSe={eSe} rotuloComp={j.comp.nome} />)}
          </div>
        ))
      )}
      <p className="estado">A barra de cada jogo: vitória do mandante, empate, vitória do visitante. Digite um placar para ver o que ele muda: as chances desta competição são refeitas no seu aparelho, como se o jogo tivesse acabado assim. {comp.calendario ? 'As datas são datas-base e podem mudar.' : ''}</p>
    </>
  );
}

// ------------------------------------------------------------------ Mata-mata

const FASES = {
  mataMata8: comp => [['zonas', 'classificado', 'Quartas'], ['ev', 'semi', 'Semifinal'], ['ev', 'final', comp.fases.premio === 'acesso' ? 'Final e acesso' : 'Final'], ['ev', 'titulo', 'Título']],
  acessoComPlayoff: () => [['zonas', 'direto', 'Sobe direto'], ['zonas', 'playoff', 'Vai ao playoff'], ['ev', 'acesso', 'Sobe']],
  quadrangulares: () => [['zonas', 'classificado', 'Quadrangulares'], ['ev', 'acesso', 'Sobe'], ['ev', 'final', 'Final'], ['ev', 'titulo', 'Título']]
};
const COMO = {
  mataMata8: comp => `Os oito primeiros vão às quartas: 1º × 8º, 2º × 7º, 3º × 6º e 4º × 5º. As semifinais são remontadas pela campanha somada, então não há chave fixa. ${comp.fases.quartas === 'unico' ? 'Quartas e semifinais em jogo único, na casa da melhor campanha.' : 'Tudo em ida e volta, com a volta na casa da melhor campanha.'} Empate vai direto aos pênaltis.`,
  acessoComPlayoff: () => 'Os dois primeiros sobem direto. O 3º enfrenta o 6º e o 4º enfrenta o 5º, em ida e volta, com a volta na casa do melhor colocado; os dois vencedores também sobem.',
  quadrangulares: () => 'Os oito primeiros formam dois quadrangulares (1º, 4º, 5º e 8º; 2º, 3º, 6º e 7º), em turno e returno. Sobem os dois primeiros de cada grupo e os líderes fazem a final.'
};
const NOME_FASE = { quartas: 'Quartas', semis: 'Semifinal', final: 'Final', playoff: 'Playoff de acesso', quadrangular: 'Quadrangular' };

function MataMata({ comp, proj, favorito }) {
  const fases = FASES[comp.formato](comp), [clube, setClube] = useState(noComp(comp, favorito) || proj.linhas[0].time);
  const l = proj.linhas.find(x => x.time === clube);
  return (
    <>
      <p>{COMO[comp.formato](comp)}</p>
      <h2>Quem chega a cada fase</h2>
      <div className="chave">
        {fases.map(([de, id, nome]) => (
          <div className="fase" key={id}>
            <h3>{nome}</h3>
            <div className="vaga">
              {[...proj.linhas].sort((a, b) => b[de][id] - a[de][id]).slice(0, 8).map(x => <div className="cand" key={x.time} style={x.time === favorito ? { fontWeight: 750 } : undefined}><span>{x.time}</span><span>{pct(x[de][id])}%</span></div>)}
            </div>
          </div>
        ))}
      </div>
      <h2>Adversários prováveis</h2>
      <div className="ferramentas"><EscolherClube valor={clube} onChange={setClube} clubes={[...comp.times].sort((a, b) => a.localeCompare(b, 'pt-BR'))} /></div>
      <div className="cartoes">
        {Object.entries(l.adv).map(([fase, lista]) => (
          <div className="cartao" key={fase}>
            <h3>{NOME_FASE[fase] || fase}</h3>
            {lista.length ? <Barras linhas={lista.slice(0, 6).map(([t, v]) => [t, v, 'neutro'])} max={Math.max(lista[0][1], 1)} /> : <p className="apagado pequeno">Não chegou a esta fase em nenhuma temporada sorteada.</p>}
          </div>
        ))}
      </div>
      <p className="estado">Em quantas das temporadas sorteadas o {clube} enfrenta cada adversário naquela fase.</p>
    </>
  );
}

// ------------------------------------------------------------------ Uma temporada

function Confronto({ c }) {
  const gm = c.jogos.reduce((s, j) => s + (j.casa === c.melhor ? j.gc : j.gf), 0), gp = c.jogos.reduce((s, j) => s + (j.casa === c.pior ? j.gc : j.gf), 0);
  return (
    <div className="confronto">
      <div className="obs">{NOME_FASE[c.fase] || c.fase}</div>
      <div className="linha"><span className={c.vencedor === c.melhor ? 'vence' : ''}>{c.melhor}</span><span className="num">{gm}</span></div>
      <div className="linha"><span className={c.vencedor === c.pior ? 'vence' : ''}>{c.pior}</span><span className="num">{gp}</span></div>
      <div className="obs">{c.jogos.map(j => `${j.casa} ${j.gc} × ${j.gf} ${j.fora}`).join('; ')}{c.penaltis ? `. ${c.vencedor} nos pênaltis` : ''}</div>
    </div>
  );
}

function Temporada({ comp, estado, eSe, favorito, inicial }) {
  const [seed, setSeed] = useState(inicial || 2027);
  const T = useMemo(() => umaTemporada(comp, estado, seed, { reais: eSe.todosOsPlacares.filter(g => g.comp === comp.id) }), [comp, estado, seed, eSe.todosOsPlacares]);
  const rodadas = [...new Set(T.jogos.map(j => j.rodada))];
  const fimBom = new Set(comp.zonas.filter(z => z.tom !== 'ruim').map(z => z.ate)), antesDaQueda = new Set(comp.zonas.filter(z => z.tom === 'ruim').map(z => z.de - 1));
  return (
    <>
      <p>Uma temporada sorteada, do primeiro jogo ao último. É um dos futuros possíveis, não o mais provável: as chances saem de {PUBLICADA.nS.toLocaleString('pt-BR')} destas.</p>
      <div className="ferramentas"><button type="button" className="botao cheio" onClick={() => setSeed(Math.floor(Math.random() * 1e9))}>Sortear outra temporada</button></div>
      {T.eventos.titulo && <p><strong>Campeão: {T.eventos.titulo[0]}.</strong>{T.eventos.acesso ? ` Sobem: ${T.eventos.acesso.join(', ')}.` : ''}</p>}
      {T.fases.length > 0 && <h2>Fase final</h2>}
      {T.fases.map((f, i) => (f.fase === 'quadrangulares' ? (
        <div className="cartoes" key={i}>
          {f.grupos.map((g, k) => (
            <div className="cartao" key={k}><h3>Grupo {k === 0 ? 'B' : 'C'}</h3>
              <table><tbody>{g.linhas.map((x, p) => <tr key={x.time} className={p === 1 ? 'corte' : ''}><td className="pos">{p + 1}</td><th scope="row" className="clube">{x.time}</th><td>{x.P}</td><td className="apagado">{x.SG > 0 ? '+' : ''}{x.SG}</td></tr>)}</tbody></table>
            </div>
          ))}
        </div>
      ) : <Confronto key={i} c={f} />))}
      <h2>Classificação da fase de liga</h2>
      <div className="rolagem">
        <table>
          <thead><tr><th className="pos" /><th className="clube">Clube</th><th>P</th><th>J</th><th>V</th><th>SG</th><th>GP</th></tr></thead>
          <tbody>{T.classificacao.map((x, i) => <tr key={x.time} className={`${x.time === favorito ? 'favorito' : ''}${fimBom.has(i + 1) || antesDaQueda.has(i + 1) ? ' corte' : ''}`}><td className="pos">{i + 1}</td><th scope="row" className="clube">{x.time}</th><td><strong>{x.P}</strong></td><td>{x.J}</td><td>{x.V}</td><td>{x.SG > 0 ? '+' : ''}{x.SG}</td><td>{x.GP}</td></tr>)}</tbody>
        </table>
      </div>
      <details>
        <summary>Os {T.jogos.length} jogos, rodada a rodada</summary>
        <div className="dentro">
          {rodadas.map(r => <p key={r} className="pequeno"><strong>Rodada {r}.</strong> {T.jogos.filter(j => j.rodada === r).map(j => `${j.casa} ${j.gc} × ${j.gf} ${j.fora}`).join('; ')}.</p>)}
          {T.mandoSorteado && <p className="pequeno apagado">O mando de cada jogo foi sorteado: a tabela oficial ainda não saiu.</p>}
        </div>
      </details>
    </>
  );
}

// ------------------------------------------------------------------ Evolução

const TIPO = { 'pre-tabela': 'antes da tabela', tabela: 'com a tabela', rodada: 'com jogos disputados' };

function Grafico({ pontos, unidade }) {
  const L = 560, A = 220, m = { e: 36, d: 16, c: 22, b: 30 }, vs = pontos.map(p => p.v);
  const lo = Math.max(0, Math.floor((Math.min(...vs) - 3) / 5) * 5), hi = Math.ceil((Math.max(...vs) + 3) / 5) * 5;
  const x = i => (pontos.length === 1 ? (m.e + L - m.d) / 2 : m.e + (L - m.e - m.d) * i / (pontos.length - 1)), y = v => A - m.b - (A - m.c - m.b) * (v - lo) / (hi - lo || 1);
  const marcas = pontos.length <= 6 ? pontos.map((_, i) => i) : [0, Math.floor((pontos.length - 1) / 2), pontos.length - 1];
  return (
    <svg className="grafico" viewBox={`0 0 ${L} ${A}`} role="img" aria-label={`Evolução: ${pontos.map(p => `${p.rotulo} ${num1(p.v)}${unidade}`).join(', ')}`}>
      {[lo, (lo + hi) / 2, hi].map(v => <g key={v}><line className="eixo" x1={m.e} x2={L - m.d} y1={y(v)} y2={y(v)} /><text x={m.e - 6} y={y(v) + 4} textAnchor="end">{Math.round(v)}</text></g>)}
      {pontos.length > 1 && <polyline className="serie" points={pontos.map((p, i) => `${x(i)},${y(p.v)}`).join(' ')} />}
      {pontos.map((p, i) => <circle key={i} cx={x(i)} cy={y(p.v)} r="4" />)}
      {[0, pontos.length - 1].filter((i, k, a) => a.indexOf(i) === k).map(i => <text key={i} className="valor" x={x(i)} y={y(pontos[i].v) - 9} textAnchor={i === 0 && pontos.length > 1 ? 'start' : pontos.length > 1 ? 'end' : 'middle'}>{num1(pontos[i].v)}{unidade}</text>)}
      {marcas.map(i => <text key={i} x={x(i)} y={A - 9} textAnchor={i === 0 && pontos.length > 1 ? 'start' : i === pontos.length - 1 && pontos.length > 1 ? 'end' : 'middle'}>{pontos[i].rotulo}</text>)}
    </svg>
  );
}

function Evolucao({ comp, proj, favorito }) {
  const cols = colunasDe(comp), registros = EVOLUCAO[comp.id] || [];
  const [clube, setClube] = useState(noComp(comp, favorito) || proj.linhas[0].time), [metrica, setMetrica] = useState(cols.find(c => c.id === 'titulo' || c.id === 'acesso')?.id || cols[0].id);
  const k = metrica === 'pts' ? 0 : 1 + cols.findIndex(c => c.id === metrica), unidade = metrica === 'pts' ? '' : '%';
  const pontos = registros.filter(r => r.times[clube] && r.times[clube][k] !== null).map(r => ({ v: r.times[clube][k], rotulo: dataBR(r.quando).slice(0, 5), r }));
  return (
    <>
      <p>O que o modelo dizia em cada momento. Cada ponto é uma previsão arquivada no dia em que foi feita; nada é refeito depois.</p>
      <div className="ferramentas">
        <EscolherClube valor={clube} onChange={setClube} clubes={[...comp.times].sort((a, b) => a.localeCompare(b, 'pt-BR'))} />
        <select aria-label="O que acompanhar" value={metrica} onChange={e => setMetrica(e.target.value)}>
          <option value="pts">Pontos esperados</option>
          {cols.map(c => <option key={c.id} value={c.id}>{c.rotulo}</option>)}
        </select>
      </div>
      {pontos.length ? <Grafico pontos={pontos} unidade={unidade} /> : <p className="vazio">Ainda não há previsão arquivada para {clube}.</p>}
      {pontos.length === 1 && <p className="estado">Só há uma previsão arquivada. A linha aparece a partir da segunda, quando a tabela sair ou a bola rolar.</p>}
      <div className="rolagem">
        <table>
          <thead><tr><th className="clube">Previsão de</th><th className="clube">Momento</th><th>{metrica === 'pts' ? 'Pontos' : cols[k - 1].rotulo}</th></tr></thead>
          <tbody>{[...pontos].reverse().map(p => <tr key={p.r.quando}><th scope="row" className="clube">{dataBR(p.r.quando)}</th><td className="clube" style={{ whiteSpace: 'normal' }}>{TIPO[p.r.tipo] || p.r.tipo}{p.r.jogos ? `, ${p.r.jogos} jogos` : ''}{p.r.partida.includes('paulistao-2027') ? '; modelo antigo, do paulistao-2027' : ''}</td><td>{num1(p.v)}{unidade}</td></tr>)}</tbody>
        </table>
      </div>
    </>
  );
}

// ------------------------------------------------------------------ registro

// `quando(comp)` diz se a seção existe naquela competição.
export const SECOES = [
  { id: 'projecao', nome: 'Projeção', componente: Projecao },
  { id: 'jogos', nome: 'Jogos', componente: Jogos },
  { id: 'matamata', nome: 'Mata-mata', componente: MataMata, quando: comp => comp.formato !== 'pontosCorridos' },
  { id: 'temporada', nome: 'Uma temporada', componente: Temporada },
  { id: 'evolucao', nome: 'Evolução', componente: Evolucao }
];
