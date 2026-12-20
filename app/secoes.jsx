// As seções de uma competição: Projeção, Jogos, Mata-mata, Uma temporada e Evolução. São as
// mesmas em todas (docs/DECISOES.md, 15); o que muda é o que a competição tem para mostrar.
import { useMemo, useState } from 'react';
import { ENTRADAS, PUBLICADA, EVOLUCAO, COMPETICOES } from './dados.js';
import { colunasDe, valorDe, comNumeros } from '../engine/projecao.mjs';
import { umaTemporada, chancesDoClube } from '../engine/competicoes.mjs';
import { HistoricoSecao, temHistorico } from './historico.jsx';
import { vagaPeloEstadual2028, nomeDoEstadualSimulado } from './areas.jsx';
import { pct, num1, num2, comSinal, dataBR, diaBR, quandoBR, hojeISO, curto, seloDoClube, paisDoClube, Nome, useOrdem, ThOrd, DICA_ORDEM, Chance, Delta, Troca, EscolherClube, Barras, FaixaPontos, eixoDePontos, Escada, MiniPosicoes, CADEIA } from './pecas.jsx';

const ord = n => `${n}º`;
// A copa estadual que tem lugar na fila da Série D de 2028 do estado (Copa Rio, Copa FGF), pela visão de 2028 publicada.
const copaD28 = uf => (PUBLICADA.ano2028?.copasEstaduais || []).find(c => c.uf === uf && c.vagas.D > 0)?.nome || null;
const noComp = (comp, t) => (t && comp.times.includes(t) ? t : null);

// ------------------------------------------------------------------ Projeção

function Matriz({ comp, linhas, favorito }) {
  const n = linhas[0].posF.length, tomDaPos = p => comp.zonas.find(z => z.id !== 'titulo' && p >= z.de && p <= z.ate)?.tom || 'neutro';
  const fimDeZona = new Set(comp.zonas.filter(z => z.tom !== 'ruim').map(z => z.ate)), inicioDeQueda = new Set(comp.zonas.filter(z => z.tom === 'ruim').map(z => z.de - 1));
  return (
    <div className="rolagem">
      <table className="matriz">
        <thead><tr><th className="clube">Clube</th>{Array.from({ length: n }, (_, i) => <th key={i}>{i + 1}</th>)}</tr></thead>
        <tbody>
          {linhas.map(l => {
            const max = Math.max(...l.posF);
            return (
              <tr key={l.time} className={l.time === favorito ? 'favorito' : ''}>
                <th scope="row" className="clube"><Nome t={l.time} /></th>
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
  const cols = colunasDe(comp), [verEscolhida, setVer] = useState('chances'), [grupo, setGrupo] = useState('todos'), [quem, setQuem] = useState('todos'), [tudo, setTudo] = useState(false);
  const pontos = EVOLUCAO[comp.id] || [], anterior = pontos.length > 1 ? pontos.at(-2) : null;
  const copa = comp.tipo === 'copa', continental = !!comp.altitude, comSelo = comp.tipo !== 'liga', nPos = proj.linhas[0].posF.length;
  // Supercopa e Recopa: dois clubes e os jogos marcados; sem filtro de brasileiros nem sorteio de confrontos
  const decisao = comp.formato === 'final', filtroBR = continental && !decisao;
  // Copa do Brasil: as fases antes das oitavas, para ver até onde vai quem entra cedo. Só na
  // tela: as colunas da competição (e a evolução, que as guarda por posição) não mudam. Antes
  // da fase de entrada do clube a célula fica com um traço; na fase de entrada, "entra".
  const iniciais = comp.formato === 'copaDoBrasil' ? CADEIA.copaDoBrasil.slice(0, CADEIA.copaDoBrasil.findIndex(([id]) => id === cols[0].id)).map(([id, r]) => ({ id, rotulo: `${r} fase`, curto: r })) : [];
  const entradaDe = l => { let k = -1; iniciais.forEach((c, i) => { if ((l.ev[c.id] ?? 0) >= 99.5) k = i; }); return k; };
  const maxIniciais = iniciais.map((c, i) => Math.max(25, ...proj.linhas.filter(l => entradaDe(l) < i).map(l => l.ev[c.id] || 0)));
  // Paulistão A1: a chance de ganhar a vaga da Série D de 2028 pelo estadual (visão 2028). Só na
  // tela. Na A2 não aparece: o único número lá seria o da Copa Paulista, que não é simulada e só
  // repete o campeão de 2026 (pedido do dono, 05/12).
  // Desde 14/12/2026 (noite), também nos outros estaduais simulados (todos os da 1ª divisão).
  const nac28 = comp.tipo === 'estadual' && comp.id !== 'A2';
  // Série D: todos os clubes pela chance de acesso, ou um grupo pela tabela dele. Copas
  // continentais: todos ou só os brasileiros.
  const linhas = useMemo(() => {
    let L = proj.linhas;
    if (comp.grupos && grupo !== 'todos') { const g = new Set(comp.grupos.find(x => x.id === grupo).times); L = L.filter(l => g.has(l.time)); }
    else if (comp.grupos) { const alvo = cols.find(c => c.id === 'acesso') || cols.find(c => c.id === 'titulo'); L = [...L].sort((a, b) => valorDe(b, alvo) - valorDe(a, alvo)); }
    if (filtroBR && quem === 'br') L = L.filter(l => !paisDoClube(l.time));
    return L;
  }, [proj, comp, grupo, quem]);
  // Ordenar por qualquer coluna (por queda, por exemplo). Na visão de variação, a ordem é a da variação.
  // Vistas: a tabela de chances; a faixa de pontos e as posições (ligas e fases de grupos com
  // pontos); até onde vai (copas e Série D); a variação desde a projeção anterior.
  const temPontos = !copa && proj.linhas.some(l => l.p90 > 0), temPosicoes = !copa && nPos > 0, temCaminho = !!CADEIA[comp.formato];
  const vistas = [['chances', 'Chances'], ...(temPontos ? [['pontos', 'Pontos']] : []), ...(temCaminho ? [['caminho', 'Até onde vai']] : []), ...(temPosicoes && !comp.grupos ? [['posicoes', 'Posições']] : []), ...(anterior ? [['variacao', 'Variação']] : [])];
  const eixo = useMemo(() => (temPontos ? eixoDePontos(proj.linhas.filter(l => l.p90 > 0)) : null), [proj, temPontos]);
  const ver = vistas.some(v => v[0] === verEscolhida) ? verEscolhida : 'chances';
  const o = useOrdem(), variando = ver === 'variacao' && !!anterior, grafico = ['pontos', 'caminho', 'posicoes'].includes(ver);
  const valorDaColuna = id => {
    if (id === 'clube') return l => l.time;
    if (iniciais.some(c => c.id === id)) return variando ? null : l => l.ev[id] || 0;
    if (id === 'nac28') return variando ? null : l => vagaPeloEstadual2028(l.time) ?? -1;
    const k = id === 'pts' ? 0 : 1 + cols.findIndex(c => c.id === id), atual = id === 'pts' ? l => l.pts : l => valorDe(l, cols[k - 1]);
    if (k < 0 || (id !== 'pts' && k === 0)) return null;
    return variando ? l => { const a = anterior.times[l.time]; return a && a[k] !== null ? atual(l) - a[k] : -Infinity; } : atual;
  };
  const ordenadas = o.aplicar(linhas, valorDaColuna), nomeDaOrdem = o.ordem && (o.ordem.col === 'clube' ? 'nome' : o.ordem.col === 'pts' ? 'pontos esperados' : cols.find(c => c.id === o.ordem.col)?.rotulo.toLowerCase());
  const LIMITE = 40, cortar = !tudo && ordenadas.length > LIMITE + 8, visiveis = cortar ? ordenadas.slice(0, LIMITE) : ordenadas;
  // A cor compara os clubes dentro da coluna, com um piso para a escala: numa coluna em que
  // todos têm chance parecida (Sul-Americana, playoff) ninguém fica com a cor cheia.
  const maximos = cols.map(c => Math.max(c.tom === 'neutro' ? 60 : 25, ...proj.linhas.map(l => valorDe(l, c))));
  const ordem = copa ? 'Ordem por quem vai mais longe.' : comp.grupos ? (grupo === 'todos' ? `Ordem pela chance de ${cols.some(c => c.id === 'acesso') ? 'acesso' : 'título'}; escolha um grupo para ver a tabela dele.` : 'Ordem pelos pontos esperados no grupo.') : 'Ordem pelos pontos esperados na fase de liga.';
  return (
    <>
      <div className="ferramentas">
        {vistas.length > 1 && <Troca rotulo="O que mostrar" valor={ver} onChange={setVer} opcoes={vistas} />}
        {comp.grupos && (
          <select aria-label="Grupo" value={grupo} onChange={e => setGrupo(e.target.value)}>
            <option value="todos">Todos os grupos</option>
            {comp.grupos.map(g => <option key={g.id} value={g.id}>Grupo {g.id}{g.regiao ? `: ${g.regiao}` : ''}</option>)}
          </select>
        )}
        {filtroBR && <Troca rotulo="Quais clubes" valor={quem} onChange={setQuem} opcoes={[['todos', 'Todos'], ['br', 'Brasileiros']]} />}
      </div>
      {ver === 'variacao' && anterior && <p className="estado">Pontos percentuais a mais ou a menos do que em {dataBR(anterior.quando)}. {anterior.partida.includes('paulistao-2027') ? 'A previsão anterior é a do paulistao-2027, com a semente antiga: a diferença é sobretudo a troca do modelo.' : ''}</p>}
      {ver === 'pontos' && <><FaixaPontos linhas={visiveis} comp={comp} cortes={comp.grupos ? [] : proj.cortes} eixo={eixo} favorito={favorito} /><p className="estado">Pontos {comp.grupos ? 'no grupo' : 'na fase de liga'}: a barra vai do que o clube faz numa temporada fraca ao que faz numa boa (8 de cada 10 temporadas ficam dentro); o traço é a temporada do meio.{!comp.grupos && proj.cortes.length ? ' As linhas tracejadas são os pontos que costumam bastar para cada zona (o clube da borda, na temporada do meio).' : ''} {o.ordem ? 'Na ordem escolhida na tabela de chances.' : ordem}</p></>}
      {ver === 'caminho' && <><Escada linhas={visiveis.filter(l => CADEIA[comp.formato].some(([id]) => (l.ev[id] || 0) > 0) || comp.grupos)} comp={comp} favorito={favorito} /><p className="estado">Cada barra é a chance de chegar à fase, medida a partir da direita: a mais clara é a primeira fase depois da entrada do clube, a mais escura, na ponta, é o título (o número ao lado). {o.ordem ? 'Na ordem escolhida na tabela de chances.' : ordem}</p></>}
      {ver === 'posicoes' && <><MiniPosicoes linhas={visiveis} comp={comp} favorito={favorito} /><p className="estado">Uma barra por posição, na cor da zona; à direita, a posição na temporada do meio. {o.ordem ? 'Na ordem escolhida na tabela de chances.' : ordem}</p></>}
      {!grafico && <div className="rolagem">
        <table className="projecao">
          <thead>
            <tr><th className="pos" /><ThOrd id="clube" o={o} dir={1} className="clube">Clube</ThOrd>{!copa && <ThOrd id="pts" o={o} className="col-pts" title={comp.grupos ? 'Pontos esperados na fase de grupos' : 'Pontos esperados na fase de liga'}>Pts</ThOrd>}{iniciais.map(c => <ThOrd key={c.id} id={c.id} o={o} className="col-chance inicial" title={`Chega à ${c.rotulo}`}>{c.curto}</ThOrd>)}{cols.map(c => <ThOrd key={c.id} id={c.id} o={o} className="col-chance" title={c.rotulo}>{curto(c)}</ThOrd>)}{nac28 && <ThOrd id="nac28" o={o} className="col-chance col-total" title="Vaga na Série D de 2028 pelo estadual">Vaga D</ThOrd>}</tr>
          </thead>
          <tbody>
            {visiveis.map((l, i) => {
              const a = anterior?.times[l.time], ent = entradaDe(l);
              const celIniciais = ver === 'chances' || !a
                ? iniciais.map((c, k) => (k < ent ? <td key={c.id} className="antes" title={`Entra na ${iniciais[ent].rotulo}`}>–</td> : k === ent ? <td key={c.id} className="entra" title="Fase em que entra">entra</td> : <Chance key={c.id} v={l.ev[c.id] || 0} max={maxIniciais[k]} />))
                : iniciais.map(c => <Delta key={c.id} v={null} />);
              return (
                <tr key={l.time} className={l.time === favorito ? 'favorito' : ''}>
                  <td className="pos">{i + 1}</td>
                  <th scope="row" className="clube"><Nome t={l.time} />{comSelo && seloDoClube(l.time) && <span className="selo">{seloDoClube(l.time)}</span>}</th>
                  {ver === 'chances' || !a
                    ? <>{!copa && <td className="pts" title={`${l.p10} a ${l.p90} pontos em 8 de cada 10 temporadas`}>{num1(l.pts)}</td>}{celIniciais}{cols.map((c, k) => <Chance key={c.id} v={valorDe(l, c)} max={maximos[k]} tom={c.tom} />)}{nac28 && (vagaPeloEstadual2028(l.time) === null ? <td className="apagado col-total" title="Joga as Séries A a C em 2027: não disputa a vaga do estado">·</td> : <Chance v={vagaPeloEstadual2028(l.time)} tom="neutro" />)}</>
                    : <>{!copa && <td className="pts">{comSinal(l.pts - a[0])}</td>}{celIniciais}{cols.map((c, k) => <Delta key={c.id} v={a[k + 1] === null ? null : valorDe(l, c) - a[k + 1]} bomSubir={c.tom !== 'ruim'} />)}{nac28 && <Delta v={null} />}</>}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>}
      {cortar && <p><button type="button" className="botao" onClick={() => setTudo(true)}>Mostrar os outros {ordenadas.length - LIMITE} clubes</button></p>}
      {!grafico && <p className="estado">Chances em %. A cor compara os clubes dentro de cada coluna. {iniciais.length > 0 && `De ${iniciais[0].curto} a ${iniciais.at(-1).curto}: a chance de chegar a cada fase antes das oitavas; "entra" marca a fase em que o clube estreia (os da Série A, na 5ª). `}{nac28 && (comp.id === 'A1' ? 'Vaga D: a chance de ganhar uma das três vagas da Série D de 2028 que o Paulistão dá aos mais bem colocados fora das Séries A a C. Não conta subir da Série D, a 3ª fase dela nem o ranking da CBF; o total está na área 2028. A quarta vaga de São Paulo é a da Copa Paulista, que não é simulada. Um ponto: clube das Séries A a C de 2027, que não disputa a vaga. ' : `Vaga D: a chance de ganhar uma das vagas da Série D de 2028 que o ${nomeDoEstadualSimulado(comp.uf)} dá aos mais bem colocados fora das Séries A a C, na ordem da classificação geral${copaD28(comp.uf) ? ` (uma delas é do campeão da ${copaD28(comp.uf)}, que não é simulada: campeão sorteado)` : ''}. Não conta subir da Série D, a 3ª fase dela nem o ranking da CBF; o total está na área 2028. Um ponto: clube das Séries A a C de 2027, que não disputa a vaga. `)}{o.ordem ? `Ordem por ${nomeDaOrdem}, ${o.ordem.col === 'clube' ? (o.ordem.dir > 0 ? 'de A a Z' : 'de Z a A') : o.ordem.dir < 0 ? 'do maior para o menor' : 'do menor para o maior'}.` : ordem} {DICA_ORDEM}</p>}

      {nPos > 0 && (
        <details>
          <summary>{nPos < comp.times.length ? 'Em que posição do grupo cada um termina' : 'Em que posição cada um termina'}</summary>
          <div className="dentro">
            <Matriz comp={comp} linhas={copa ? visiveis.filter(l => l.posF.some(v => v > 0)) : visiveis} favorito={favorito} />
            {copa && <p className="pequeno apagado">Os grupos são sorteados a cada temporada. A linha de quem vem das fases preliminares soma menos de 100%: o resto são as temporadas em que o clube não chega aos grupos.</p>}
          </div>
        </details>
      )}
      {proj.cortes.length > 0 && (
        <details>
          <summary>Quantos pontos bastam</summary>
          <div className="dentro">
            <ul className="premissas">
              {proj.cortes.filter(c => c.zona !== 'titulo' || comp.formato === 'pontosCorridos').map(c => { const z = comp.zonas.find(x => x.id === c.zona); return (
                <li key={c.zona}>{z.tom === 'ruim' ? `Para não cair: o ${ord(c.pos)}, último a se salvar, faz` : `${z.rotulo}: o ${ord(c.pos)} faz`} <strong>{c.p50} pontos</strong> na temporada do meio, e entre {c.p10} e {c.p90} em 8 de cada 10.</li>
              ); })}
            </ul>
            {comp.tipo === 'liga' && !comp.grupos && !proj.jogosRealizados && (comp.volta < 1
              ? <p className="pequeno apagado">Conferido com 2022 a 2026, antes da 1ª rodada: com a incerteza presa à força de partida, que é a publicada nesta série, o último a se salvar das Séries A e B sai de 1 a 2 pontos abaixo do que aconteceu, e o real caiu dentro da faixa nos cinco anos; o campeão sai no ponto na Série A e 3 pontos acima na B e na C. Com a incerteza solta, que valeu até 04/12, eram 3 a 4 pontos abaixo e 4 a 9 acima.</p>
              : <p className="pequeno apagado">Antes da 1ª rodada o modelo espalha os pontos mais do que os campeonatos reais: conferido com 2022 a 2026 nas Séries A e B, com a incerteza solta, o último a se salvar sai de 3 a 4 pontos abaixo do que aconteceu, e o campeão, de 4 a 9 acima. Neste campeonato a incerteza é a solta e não há conferência própria.</p>)}
          </div>
        </details>
      )}
      <details>
        <summary>Premissas e como foi calculado</summary>
        <div className="dentro">
          <ul className="premissas">
            {comp.premissas.map(p => <li key={p}>{p}</li>)}
            <li>Força de cada clube: uma só para todas as competições. Parte de uma regra sobre a série e a campanha de 2026 e muda a cada jogo de 2027, de qualquer competição.</li>
            {comp.degrauForaBrArg ? <li>Exceção desta copa (14/12/2026): o clube de fora do Brasil e da Argentina joga a Libertadores com {num2(Math.abs(comp.degrauForaBrArg))} a menos de força, o que faz marcar cerca de {Math.round((1 - Math.exp(comp.degrauForaBrArg)) * 100)}% menos gols e sofrer {Math.round((Math.exp(-comp.degrauForaBrArg) - 1) * 100)}% mais. O número não sai dos jogos: foi calibrado para o motor acertar quantos desses clubes chegaram às oitavas, quartas e semifinais de 2017 a 2026 (sem ele, 69, 27 e 11 previstos contra 55, 17 e 4 reais) e quantos passaram dos grupos de 2022 a 2026.</li> : null}
            <li>{num1(comp.gols.total).replace(',0', '')} gols por jogo entre iguais, {Math.round(comp.gols.pesoCasa * 1000) / 10}% deles do mandante{comp.gols.descontoSerieA ? '; o clube de Série A rende menos dentro do estadual, e isso vale só aqui' : ''}{continental ? `; a cada quilômetro que o visitante sobe acima de ${comp.altitude.piso.toLocaleString('pt-BR')} m, os gols do mandante crescem ${Math.round((Math.exp(comp.altitude.porKm) - 1) * 100)}% e os dele caem na mesma proporção` : ''}{decisao && comp.tabela.some(j => j.neutro) ? '; em campo neutro, metade para cada lado' : ''}.</li>
            {copa && !decisao && <li>A incerteza sobre a força de cada clube cresce a cada data de jogo da copa, do mesmo tamanho que cresce a cada rodada das ligas: a final é sorteada com mais dúvida sobre cada clube do que a primeira fase.</li>}
            {((copa && !decisao) || comp.tipo === 'estadual') && <li>Premissa de 05/12/2026, a forma é do clube: {continental
              ? 'a incerteza de todos os clubes desta copa é puxada de volta à força de partida (5% do desvio por data) e para de crescer: os brasileiros como na Série A, e os estrangeiros tratados como clubes de primeira divisão'
              : `para os clubes das Séries A, B e C essa incerteza é puxada de volta à força de partida (5% do desvio por ${copa ? 'data' : 'rodada'}) e para de crescer, como na liga deles; para os demais (Série D e sem série) cresce sem limite`}. Nas ligas isso foi medido; {copa ? 'nas copas, a regra não previu melhor nem pior que deixar todos soltos' : 'no Paulistão não há medida'}.{continental ? ' Aqui a escolha pesa: com o estrangeiro preso como o brasileiro, a soma das chances de título dos brasileiros na projeção de 05/12 ficou em 61% na Libertadores e 46% na Sul-Americana; com todos soltos era 55% e 43%, e com o brasileiro preso e o estrangeiro solto seria 46% e 35%.' : ''}</li>}
            {!copa && comp.tipo !== 'estadual' && <li>{comp.volta < 1 ? 'A incerteza sobre a força de cada clube cresce a cada rodada futura e é puxada de volta à força de partida (5% do desvio por rodada): para de crescer por volta do meio do campeonato.' : `A incerteza sobre a força de cada clube cresce a cada rodada futura, sem limite${comp.grupos ? ': na Série D é a forma que acerta a largura das faixas de pontos' : ''}.`}</li>}
            <li>{proj.nS.toLocaleString('pt-BR')} temporadas sorteadas{proj.mandoSorteado ? ', com o mando sorteado em cada uma' : ''}{copa && !decisao ? (comp.chave ? ', com os grupos e o mata-mata sorteados de novo em cada uma' : comp.tabela ? ', com os confrontos da 2ª fase em diante sorteados de novo em cada uma' : ', com os confrontos sorteados de novo em cada uma') : ''}.</li>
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
  const mudar = (a, b) => { setGc(a); setGf(b); if (a !== '' && b !== '' && +a >= 0 && +b >= 0) eSe.definir({ comp: comp.id, casa: j.casa, fora: j.fora, gc: +a, gf: +b, rodada: j.rodada, data: j.data, ...(j.neutro ? { neutro: true } : {}), ...(j.fase ? { fase: j.fase } : {}) }); else if (digitado) eSe.remover(chave); };
  return (
    <div className={`jogo${digitado ? ' digitado' : ''}`}>
      <div className="meta"><span>{rotuloComp ? `${rotuloComp}, ` : ''}{j.nome ? j.nome.toLowerCase() : `rodada ${j.rodada}`}, {quandoBR(j)}{j.neutro ? ', campo neutro' : ''}</span><span>{digitado ? 'placar digitado por você' : real ? 'encerrado' : `gols esperados ${num1(j.lC)} a ${num1(j.lF)}`}</span></div>
      <div className="times">
        <span><Nome t={j.casa} /></span>
        <span className="placar">
          {real ? <><span className="real">{j.placar[0]}</span><span>×</span><span className="real">{j.placar[1]}</span></>
            : <><input type="number" inputMode="numeric" min="0" max="19" value={gc} onChange={e => mudar(e.target.value, gf)} aria-label={`Gols do ${j.casa}`} /><span>×</span><input type="number" inputMode="numeric" min="0" max="19" value={gf} onChange={e => mudar(gc, e.target.value)} aria-label={`Gols do ${j.fora}`} /></>}
        </span>
        <span className="fora"><Nome t={j.fora} escudoDepois /></span>
      </div>
      {!real && !digitado && <Tres pH={j.pH} pD={j.pD} pA={j.pA} />}
    </div>
  );
}

// Sem tabela oficial: mostra as chances de um clube contra cada adversário (os do grupo, na
// Série D; qualquer participante, nas copas, onde os confrontos saem de sorteio).
function SemTabela({ comp, proj, estado, favorito, cabeca = null }) {
  const [clube, setClube] = useState(noComp(comp, favorito) || proj.linhas[0].time), copa = comp.tipo === 'copa';
  const adversarios = useMemo(() => (comp.grupos ? comp.grupos.find(g => g.times.includes(clube)).times : comp.times).filter(t => t !== clube), [comp, clube]);
  const linhas = useMemo(() => chancesDoClube(comp, estado, clube, adversarios).sort((a, b) => a.casa[0] - b.casa[0]), [comp, estado, clube, adversarios]);
  const o = useOrdem(), COLS = [['casa', 0, 'V', 'bom'], ['casa', 1, 'E', 'neutro'], ['casa', 2, 'D', 'ruim'], ['fora', 0, 'V', 'bom'], ['fora', 1, 'E', 'neutro'], ['fora', 2, 'D', 'ruim']];
  const ordenadas = o.aplicar(linhas, id => (id === 'clube' ? l => l.t : (c => c && (l => l[c[0]][c[1]]))(COLS.find(c => c[0] + c[1] === id))));
  return (
    <>
      {cabeca || <div className="vazio">
        <h2>{copa ? 'Os confrontos ainda não foram sorteados' : 'A tabela ainda não saiu'}</h2>
        <p>{copa ? `Cada temporada simulada sorteia a chave de novo. Enquanto o sorteio oficial não sai, veja a chance de um clube contra cada adversário possível.${comp.altitude ? ' A altitude do estádio do mandante entra na conta.' : ''}`
          : comp.grupos ? 'Dentro do grupo todo par se enfrenta uma vez em cada casa; falta a ordem das rodadas, e os grupos são projetados. Veja a chance de um clube contra os adversários do grupo.'
          : `${comp.turnos === 2 ? 'Os jogos já são conhecidos, porque todo par se enfrenta uma vez em cada casa; falta a ordem das rodadas.' : 'Cada par se enfrenta uma vez; falta saber quem manda cada jogo e a ordem das rodadas.'} Enquanto isso, veja a chance de um clube contra cada adversário.`}</p>
      </div>}
      <div className="ferramentas"><EscolherClube valor={clube} onChange={setClube} clubes={[...comp.times].sort((a, b) => a.localeCompare(b, 'pt-BR'))} /></div>
      <div className="rolagem">
        <table>
          <thead>
            <tr><th className="sem-regua" /><th colSpan="3" className="grupo-col">em casa</th><th colSpan="3" className="grupo-col">fora</th></tr>
            <tr><ThOrd id="clube" o={o} dir={1} className="clube">{clube} contra</ThOrd>{COLS.map(c => <ThOrd key={c[0] + c[1]} id={c[0] + c[1]} o={o} title={`${c[0] === 'casa' ? 'Em casa' : 'Fora'}: ${{ V: 'vitória', E: 'empate', D: 'derrota' }[c[2]]}`}>{c[2]}</ThOrd>)}</tr>
          </thead>
          <tbody>
            {ordenadas.map(l => (
              <tr key={l.t}><th scope="row" className="clube"><Nome t={l.t} /></th>
                {COLS.map(c => <Chance key={c[0] + c[1]} v={l[c[0]][c[1]]} tom={c[3]} />)}</tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="estado">{o.ordem ? 'Na ordem da coluna escolhida.' : 'Do adversário mais difícil para o mais fácil, pela chance de vitória em casa.'} V, E e D: vitória, empate e derrota do {clube}. {DICA_ORDEM}</p>
    </>
  );
}

// As fases prévias de uma copa continental, como a Conmebol sorteou (comp.chave): os dois jogos de
// cada confronto e a chance de cada um passar. O confronto que depende da fase anterior aparece
// com quem pode chegar a ele.
function Previas({ comp, proj, eSe }) {
  const K = comp.chave, linha = t => proj.linhas.find(l => l.time === t), certo = t => comp.times.includes(t);
  const lado = x => { if (certo(x)) return [x]; const c = K.fase1.find(y => y.id === x); return [c.ida, c.decide]; };
  const da2 = id => { const c = K.fase2.find(y => y.id === id); return [...lado(c.decide), ...lado(c.ida)]; };
  const ou = l => l.join(' ou '), jogo = (f, casa, fora) => proj.jogos.find(j => j.fase === f && j.casa === casa && j.fora === fora);
  const seguinte = { fase1: K.fase2 ? 'fase2' : 'grupos', fase2: 'fase3', fase3: 'grupos' };
  // fase 1 e 2: a chance de passar é a de jogar a seguinte (quem está no confronto não entra nela por outro caminho)
  const passa = (f, times) => times.map(t => [t, linha(t).ev[seguinte[f]] || 0]).sort((a, b) => b[1] - a[1]).map(([t, v]) => `${t} ${pct(v)}%`).join(', ');
  const FASES_DA_CHAVE = comp.fases.filter(f => K[f.id]);
  return FASES_DA_CHAVE.map(f => (
    <section key={f.id}>
      <h2>{f.nome}</h2>
      {f.id === 'fase3' ? (<>
        {K.fase3.map(([a, b]) => <p key={a}><strong>{ou(da2(a))}</strong> × <strong>{ou(da2(b))}</strong><br /><span className="pequeno apagado">Chega aos grupos: {passa('fase3', [...da2(a), ...da2(b)])}.</span></p>)}
        <p className="estado">A chave é fixa. Decide em casa o mais bem colocado no ranking da Conmebol. Ida em {diaBR(f.datas[0])}, volta em {diaBR(f.datas[1])}; os eliminados vão aos grupos da Sul-Americana.</p>
      </>) : K[f.id].map(c => { const sabido = certo(c.ida); return (
        <div key={c.decide}>
          <h3>{ou(lado(c.ida))} × {c.decide}</h3>
          <p className="pequeno apagado">Passa: {passa(f.id, [...lado(c.ida), c.decide])}. {sabido ? '' : `Ida em ${diaBR(f.datas[0])}, volta em ${diaBR(f.datas[1])}. `}O {c.decide} decide em casa.</p>
          {sabido && [jogo(f.id, c.ida, c.decide), jogo(f.id, c.decide, c.ida)].map(j => <Jogo key={j.casa + j.fora} j={j} comp={comp} eSe={eSe} />)}
        </div>
      ); })}
    </section>
  ));
}

// Agenda de todas as competições que já têm tabela, por data (docs/DECISOES.md, 16).
const agendaGeral = () => comNumeros(COMPETICOES).flatMap(c => (PUBLICADA.competicoes[c.id]?.jogos || []).filter(j => j.data).map(j => ({ ...j, comp: c })))
  .sort((a, b) => a.data.localeCompare(b.data) || a.comp.nome.localeCompare(b.comp.nome));

// A rodada do próximo dia com jogo. Pela data e não pela ordem das rodadas: um jogo adiado da 5ª, marcado
// para agosto ou ainda sem data, não prende a tela na 5ª. Se no dia há jogo de mais de uma, a que tem mais.
export function rodadaAtual(jogos, hoje) {
  const abertos = jogos.filter(j => !j.placar && j.data && j.data >= hoje);
  if (!abertos.length) return jogos.find(j => !j.placar && !j.data)?.rodada;
  const dia = abertos.reduce((m, j) => (j.data < m ? j.data : m), '9999'), n = {};
  for (const j of abertos) if (j.data === dia) n[j.rodada] = (n[j.rodada] || 0) + 1;
  return +Object.entries(n).sort((a, b) => b[1] - a[1] || a[0] - b[0])[0][0];
}

function Jogos({ comp, proj, estado, eSe, favorito }) {
  const rodadas = useMemo(() => [...new Set(proj.jogos.map(j => j.rodada))].sort((a, b) => a - b), [proj]);
  const atual = useMemo(() => rodadaAtual(proj.jogos, hojeISO()) ?? rodadas.at(-1), [proj, rodadas]);
  const [modo, setModo] = useState('rodada'), [rodada, setRodada] = useState(atual);
  if (!comp.tabela) return <SemTabela comp={comp} proj={proj} estado={estado} favorito={favorito} />;
  const i = rodadas.indexOf(rodada), decisao = comp.formato === 'final', chaveDaCopa = comp.formato === 'copaDoBrasil';
  const agenda = modo === 'data' ? agendaGeral() : null;
  return (
    <>
      <div className="ferramentas"><Troca rotulo="Como listar" valor={modo} onChange={setModo} opcoes={[['rodada', decisao || chaveDaCopa || comp.chave ? 'Os jogos' : 'Por rodada'], ['data', 'Por data, todas as competições']]} /></div>
      {modo === 'rodada' && comp.chave ? (
        <>
          <p className="estado">Confrontos e mandos do sorteio da Conmebol de {dataBR(comp.chave.sorteadaEm)}. Ida e volta: empate no agregado vai aos pênaltis, 50% para cada lado.</p>
          <Previas comp={comp} proj={proj} eSe={eSe} />
          <SemTabela comp={comp} proj={proj} estado={estado} favorito={favorito} cabeca={<><h2>Um clube contra cada adversário</h2><p className="estado">Os grupos saem em {dataBR(comp.chave.sorteioDosGrupos)}. Até lá, a chance de um clube contra cada adversário possível, com a altitude do estádio do mandante na conta.</p></>} />
        </>
      ) : modo === 'rodada' && chaveDaCopa ? (
        <>
          {proj.jogos.map(j => <Jogo key={j.casa + j.fora} j={j} comp={comp} eSe={eSe} />)}
          <p className="estado">Os {proj.jogos.length} jogos da 1ª fase, com os mandantes do sorteio da CBF. Jogo único: empate vai aos pênaltis, 50% para cada lado. As fases seguintes ainda não foram sorteadas; os adversários prováveis estão em Mata-mata.</p>
        </>
      ) : modo === 'rodada' && decisao ? (
        <>
          {proj.jogos.map(j => <Jogo key={j.casa + j.fora} j={j} comp={comp} eSe={eSe} />)}
          <p className="estado">{proj.jogos.length > 1 ? 'Ida e volta: empate no agregado vai aos pênaltis' : 'Jogo único: empate vai aos pênaltis'}, 50% para cada lado. A chance de título de cada clube está em Projeção.</p>
        </>
      ) : modo === 'rodada' ? (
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
      <p className="estado">A barra de cada jogo: vitória do mandante, empate, vitória do visitante. Digite um placar para ver o que ele muda: as chances desta competição são refeitas no seu aparelho, como se o jogo tivesse acabado assim. {proj.jogos.some(j => j.hora) ? 'Jogo com hora já foi marcado pela CBF; sem hora, vale a data-base, que pode mudar.' : comp.calendario ? 'As datas são datas-base e podem mudar.' : ''}</p>
    </>
  );
}

// ------------------------------------------------------------------ Mata-mata

const CONTINENTAL = [['ev', 'grupos', 'Grupos'], ['ev', 'oitavas', 'Oitavas'], ['ev', 'quartas', 'Quartas'], ['ev', 'semi', 'Semifinal'], ['ev', 'final', 'Final'], ['ev', 'titulo', 'Título']];
const FASES = {
  mataMata8: comp => [['zonas', 'classificado', 'Quartas'], ['ev', 'semi', 'Semifinal'], ['ev', 'final', comp.fases.premio === 'acesso' ? 'Final e acesso' : 'Final'], ['ev', 'titulo', 'Título'], ...(comp.fases.consolacao ? [['ev', 'consolacao', comp.fases.consolacao.nome]] : []), ...(comp.fases.permanencia ? [['ev', 'rebaixado', 'Queda']] : [])],
  turnoESemis: comp => [...(comp.fases.segunda ? [['zonas', 'classificado', 'Entre os 6'], ['zonas', 'direto', 'Direto à semifinal']] : []), ['ev', 'semi', 'Semifinal'], ['ev', 'final', 'Final'], ['ev', 'titulo', 'Título'], ['zonas', 'rebaixado', comp.zonas.find(z => z.id === 'rebaixado').rotulo]],
  gruposCruzados: comp => [['zonas', 'quartas', 'Quartas'], ['ev', 'semi', 'Semifinal'], ['ev', 'final', 'Final'], ['ev', 'titulo', 'Título'], ...(comp.fases.consolacao ? [['ev', 'consolacao', comp.fases.consolacao.nome]] : []), ['ev', 'rebaixado', 'Queda']],
  acessoComPlayoff: () => [['zonas', 'direto', 'Sobe direto'], ['zonas', 'playoff', 'Vai ao playoff'], ['ev', 'acesso', 'Sobe']],
  quadrangulares: () => [['zonas', 'classificado', 'Quadrangulares'], ['ev', 'acesso', 'Sobe'], ['ev', 'final', 'Final'], ['ev', 'titulo', 'Título']],
  serieD: () => [['zonas', 'avanca', '2ª fase'], ['ev', 'fase3', '3ª fase'], ['ev', 'oitavas', 'Oitavas'], ['ev', 'quartas', 'Quartas'], ['ev', 'acesso', 'Sobe'], ['ev', 'semi', 'Semifinal'], ['ev', 'final', 'Final'], ['ev', 'titulo', 'Título']],
  copaDoBrasil: () => [['ev', 'fase3', '3ª fase'], ['ev', 'fase4', '4ª fase'], ['ev', 'fase5', '5ª fase'], ['ev', 'oitavas', 'Oitavas'], ['ev', 'quartas', 'Quartas'], ['ev', 'semi', 'Semifinal'], ['ev', 'final', 'Final'], ['ev', 'titulo', 'Título']],
  libertadores: () => CONTINENTAL,
  sulAmericana: () => CONTINENTAL
};
const COMO = {
  mataMata8: comp => `Os oito primeiros vão às quartas: 1º × 8º, 2º × 7º, 3º × 6º e 4º × 5º. As semifinais são remontadas pela campanha somada, então não há chave fixa. ${comp.fases.quartas !== 'unico' ? 'Tudo em ida e volta, com a volta na casa da melhor campanha.' : comp.fases.semis === 'unico' ? 'Quartas e semifinais em jogo único, na casa da melhor campanha.' : 'Quartas em jogo único, na casa da melhor campanha; semifinais e final em ida e volta, com a volta na casa dela.'} Empate vai direto aos pênaltis.${comp.fases.consolacao ? ` Os eliminados nas quartas disputam a ${comp.fases.consolacao.nome}, em ida e volta, que decide do 5º ao 8º lugar.` : ''}${comp.fases.permanencia ? ' Cai o último. O 10º e o 11º jogam pela permanência quando a diferença entre eles é de até 6 pontos: fica quem somar mais na 1ª fase e nesses jogos. Com mais de 6, o 11º cai direto.' : ''}`,
  turnoESemis: comp => { const f = comp.fases, melhor = f.mando === 'liga' ? 'do melhor da 1ª fase' : 'da melhor campanha somada', jogo = t => (t === 'idaVolta' ? `em ida e volta, com a volta na casa ${melhor}` : `em jogo único, na casa ${melhor}`);
    return `Turno único, todos contra todos. ${f.segunda ? 'O 1º e o 2º vão direto às semifinais; o 3º enfrenta o 6º e o 4º enfrenta o 5º, em ida e volta, com a volta na casa do melhor. O 1º pega o vencedor de 4º × 5º e o 2º, o de 3º × 6º' : 'Os quatro primeiros fazem as semifinais, 1º × 4º e 2º × 3º'}, em jogo único, na casa do melhor da 1ª fase. Final ${jogo(f.final)}.${f.terceiro ? ` Os eliminados nas semifinais decidem o 3º lugar ${jogo(f.terceiro)}.` : ''} Empate vai direto aos pênaltis. ${f.segunda ? 'O 9º e o 10º voltam ao Turno Forró, a fase dos pequenos, na edição seguinte.' : 'Caem o 9º e o 10º.'}`; },
  gruposCruzados: comp => { const f = comp.fases, c = f.consolacao, q = f.queda, jogo = t => (t === 'idaVolta' ? 'em ida e volta, com a volta na casa da melhor campanha' : t === 'neutro' ? 'em jogo único, em campo neutro' : 'em jogo único, na casa da melhor campanha'), chave = r => (r === 'grupo' ? 'entre os dois do mesmo grupo' : 'pela campanha somada (1ª × 4ª e 2ª × 3ª)');
    return `Dois grupos de seis; cada clube joga uma vez contra os seis do outro grupo. Os quatro primeiros de cada grupo vão às quartas, dentro do grupo (1º × 4º e 2º × 3º), ${jogo(f.quartas)}. Semifinais ${chave(f.chaveSemis)}, ${jogo(f.semis)}; final ${jogo(f.final)}. Empate vai direto aos pênaltis.${c ? ` Os eliminados nas quartas disputam a ${c.nome}: semifinais ${chave(c.chave)}, ${jogo(c.semis)}, e final ${jogo(c.final)}.` : ''}${q?.tipo === 'grupo' ? ` Os 5º e 6º de cada grupo jogam o ${q.nome}, em turno e returno; ${q.n === 1 ? 'cai o último' : `caem os ${q.n} últimos`}.` : q?.tipo === 'playoff' ? ' Os 5º e 6º de cada grupo, em ordem de campanha, jogam pela permanência: 1º × 4º e 2º × 3º, em ida e volta; caem os dois perdedores.' : q ? ` ${q.n === 1 ? 'Cai o de pior campanha' : `Caem os ${q.n} de pior campanha`} na 1ª fase entre os que não vão às quartas.` : ''}`; },
  acessoComPlayoff: () => 'Os dois primeiros sobem direto. O 3º enfrenta o 6º e o 4º enfrenta o 5º, em ida e volta, com a volta na casa do melhor colocado; os dois vencedores também sobem.',
  quadrangulares: () => 'Os oito primeiros formam dois quadrangulares (1º, 4º, 5º e 8º; 2º, 3º, 6º e 7º), em turno e returno. Sobem os dois primeiros de cada grupo e os líderes fazem a final.',
  serieD: () => 'Passam os quatro primeiros de cada grupo. Na 2ª fase os grupos vizinhos se cruzam: o 1º de um enfrenta o 4º do outro, e o 2º enfrenta o 3º. A 3ª fase e as oitavas seguem chave fixa; nas quartas os oito são reordenados pela campanha (1º × 8º, 4º × 5º, 2º × 7º e 3º × 6º). Sobem os quatro semifinalistas e os dois vencedores do playoff entre os eliminados das quartas. Tudo em ida e volta: decide em casa a melhor campanha e empate vai aos pênaltis.',
  copaDoBrasil: () => 'São 40 clubes na 1ª fase, já sorteada pela CBF; os 20 vencedores encontram outros 60 na 2ª, oito entram na 3ª e os 20 da Série A, na 5ª. Até a 4ª fase, jogo único contra um adversário próximo (a até 800 km, sorteado a cada temporada; na 2ª fase, sem clube do mesmo estado nem dois da Série B; na 3ª, os oito que entram nela mandam o jogo). Na 5ª, os 16 mais bem colocados no ranking da CBF enfrentam os outros 16. Ida e volta até a semifinal e final em jogo único. Os adversários abaixo, da 2ª fase em diante, são os prováveis, não os certos.',
  libertadores: () => 'Três fases preliminares em ida e volta, com a chave já sorteada, levam quatro clubes aos grupos, onde 28 já estão. Passam os dois primeiros de cada grupo; nas oitavas o líder de um grupo enfrenta o vice de outro, por sorteio, e decide em casa (desde 2027, dois clubes do mesmo grupo não se cruzam nas oitavas). Final em jogo único. Os terceiros de grupo e os eliminados da Fase 3 descem para a Sul-Americana.',
  sulAmericana: comp => `Oito países fazem a Fase 1 em confrontos nacionais ${comp.fases.find(f => f.id === 'fase1')?.jogos === 'idaVolta' ? 'de ida e volta (até 2026 era jogo único)' : 'de jogo único'}; Brasil e Argentina entram nos grupos. Só o líder de cada grupo vai direto às oitavas: o vice enfrenta, no playoff, um terceiro de grupo da Libertadores. Final em jogo único.`
};
const NOME_FASE = { quartas: 'Quartas', semis: 'Semifinal', semi: 'Semifinal', final: 'Final', playoff: 'Playoff de acesso', acesso: 'Playoff de acesso', quadrangular: 'Quadrangular', fase2: '2ª fase', fase3: '3ª fase', oitavas: 'Oitavas', grupos: 'Fase de grupos', terceiro: 'Disputa do 3º lugar' };
// O nome da fase: o que a competição dá (copas) ou o geral.
const nomeDaFase = (comp, fase) => (Array.isArray(comp.fases) && comp.fases.find(f => f.id === fase)?.nome) || nomeNoEstadual(comp, fase) || NOME_FASE[fase] || fase;
// Nos estaduais a copa dos eliminados e o grupo (ou o playoff) da queda têm nome próprio
function nomeNoEstadual(comp, fase) {
  if (comp.tipo !== 'estadual') return null;
  const c = comp.fases.consolacao;
  if (fase === 'rebaixamento') return comp.fases.permanencia ? 'Permanência (10º × 11º)' : comp.fases.queda?.nome || 'Queda';
  if (fase === 'fase2') return 'Do 3º ao 6º';
  if (c && fase === `${c.id}-semis`) return `${c.nome}: semifinal`;
  if (c && fase === `${c.id}-final`) return `${c.nome}: final`;
  return null;
}

// Adversários prováveis em duas leituras: em todas as temporadas sorteadas (a chance de chegar
// à fase e pegar aquele adversário) ou só nas temporadas em que o clube chega à fase.
const LEITURAS_ADV = [['geral', 'Em todas as temporadas'], ['se', 'Se chegar à fase']];
const POUCAS_TEMPORADAS = 200, FASES_DE_GRUPO = new Set(['quadrangular', 'grupos']);

function MataMata({ comp, proj, favorito, leituraAdv }) {
  const fases = FASES[comp.formato](comp), [clube, setClube] = useState(noComp(comp, favorito) || proj.linhas[0].time);
  const [leitura, setLeitura] = useState(leituraAdv || 'geral');
  const l = proj.linhas.find(x => x.time === clube), se = leitura === 'se';
  // na fase de grupos o clube pega três adversários, e a soma da leitura "se chegar" passa de 100%
  const emGrupo = Object.keys(l.adv).some(f => FASES_DE_GRUPO.has(f) && l.naFase?.[f]);
  return (
    <>
      <p>{COMO[comp.formato](comp)}</p>
      <h2>Quem chega a cada fase</h2>
      <div className={`chave${comp.tipo === 'estadual' ? ' um-estado' : ''}`}>
        {fases.map(([de, id, nome]) => (
          <div className="fase" key={id}>
            <h3>{nome}</h3>
            <div className="vaga">
              {/* quem já entra direto na fase (100%) fica fora da lista: ela mostra quem disputa a vaga */}
              {[...proj.linhas].filter(x => (x[de][id] || 0) < 99.95).sort((a, b) => (b[de][id] || 0) - (a[de][id] || 0)).slice(0, 8).map(x => <div className="cand" key={x.time} style={x.time === favorito ? { fontWeight: 750 } : undefined}><span><Nome t={x.time} /></span><span>{pct(x[de][id] || 0)}%</span></div>)}
            </div>
          </div>
        ))}
      </div>
      <h2>Adversários prováveis</h2>
      <div className="ferramentas">
        <EscolherClube valor={clube} onChange={setClube} clubes={[...comp.times].sort((a, b) => a.localeCompare(b, 'pt-BR'))} />
        <Troca rotulo="Leitura dos adversários" valor={leitura} onChange={setLeitura} opcoes={LEITURAS_ADV} />
      </div>
      <div className="cartoes">
        {Object.entries(l.adv).map(([fase, lista]) => {
          const base = l.naFase?.[fase] || 0, temporadas = Math.round(base / 100 * proj.nS);
          const mostrar = (se ? lista.map(([t, v]) => [t, base ? Math.min(100, v / base * 100) : 0]) : lista).slice(0, 6);
          return (
            <div className="cartao" key={fase}>
              <h3>{nomeDaFase(comp, fase)}</h3>
              {se && base > 0 && <p className="pequeno apagado">Joga a fase em {pct(base)}% das temporadas{temporadas < POUCAS_TEMPORADAS ? ` (${temporadas.toLocaleString('pt-BR')}): poucas, número instável` : ''}.</p>}
              {mostrar.length ? <Barras linhas={mostrar.map(([t, v]) => [t, v, 'neutro', <Nome t={t} />])} max={Math.max(mostrar[0][1], 1)} /> : <p className="apagado pequeno">Não chegou a esta fase em nenhuma temporada sorteada.</p>}
            </div>
          );
        })}
      </div>
      <p className="estado">{se
        ? `Só as temporadas em que o ${clube} chega a cada fase: entre elas, em quantas enfrenta cada adversário.${emGrupo ? ' Na fase de grupos ele pega mais de um adversário, e a soma passa de 100%.' : ''}`
        : `Em quantas das temporadas sorteadas o ${clube} enfrenta cada adversário naquela fase, contando as em que ele não chega lá.`}{comp.tipo === 'copa' ? ` ${comp.chave ? 'Dos grupos em diante, com' : 'Com'} a chave sorteada de novo a cada temporada, a lista é longa e cada chance é pequena.` : ''}</p>
    </>
  );
}

// ------------------------------------------------------------------ Uma temporada

function Confronto({ c, nome }) {
  const gm = c.jogos.reduce((s, j) => s + (j.casa === c.melhor ? j.gc : j.gf), 0), gp = c.jogos.reduce((s, j) => s + (j.casa === c.pior ? j.gc : j.gf), 0);
  return (
    <div className="confronto">
      {nome && <div className="obs">{nome}</div>}
      <div className="linha"><span className={c.vencedor === c.melhor ? 'vence' : ''}>{c.melhor}</span><span className="num">{gm}</span></div>
      <div className="linha"><span className={c.vencedor === c.pior ? 'vence' : ''}>{c.pior}</span><span className="num">{gp}</span></div>
      <div className="obs">{c.jogos.map(j => `${j.casa} ${j.gc} × ${j.gf} ${j.fora}`).join('; ')}{c.penaltis ? `. ${c.vencedor} nos pênaltis` : ''}</div>
    </div>
  );
}

// Uma fase em grupo depois da 1ª fase: os quadrangulares da Série C; o grupo da queda do Carioca e
// do Gaúcho (Grupo X, quadrangular), com a linha antes de quem cai.
function FaseEmGrupo({ comp, f }) {
  const quad = f.fase === 'quadrangulares';
  return (
    <div className="cartoes">
      {f.grupos.map((g, k) => (
        <div className="cartao" key={k}><h3>{quad ? `Grupo ${k === 0 ? 'B' : 'C'}` : nomeDaFase(comp, f.fase)}</h3>
          <table><tbody>{g.linhas.map((x, p) => <tr key={x.time} className={p === (quad ? 1 : g.linhas.length - (comp.fases.queda?.n || 0) - 1) ? 'corte' : ''}><td className="pos">{p + 1}</td><th scope="row" className="clube"><Nome t={x.time} /></th><td>{x.P}</td><td className="apagado">{x.SG > 0 ? '+' : ''}{x.SG}</td></tr>)}</tbody></table>
        </div>
      ))}
    </div>
  );
}

function Temporada({ comp, estado, eSe, favorito, inicial }) {
  const [seed, setSeed] = useState(inicial || 2027);
  const T = useMemo(() => umaTemporada(comp, estado, seed, { reais: eSe.todosOsPlacares.filter(g => g.comp === comp.id) }), [comp, estado, seed, eSe.todosOsPlacares]);
  const rodadas = [...new Set(T.jogos.map(j => j.rodada))];
  const fimBom = new Set(comp.zonas.filter(z => z.tom !== 'ruim').map(z => z.ate)), antesDaQueda = new Set(comp.zonas.filter(z => z.tom === 'ruim').map(z => z.de - 1));
  // Mata-mata longo (Série D, copas): uma caixa por fase, da final para trás.
  const longo = T.fases.length > 8, blocos = [];
  if (longo) for (const f of T.fases) { const u = blocos.at(-1); if (u && u.fase === f.fase) u.itens.push(f); else blocos.push({ fase: f.fase, itens: [f] }); }
  // nos estaduais, a copa dos eliminados e a queda ficam abaixo do mata-mata do título
  const paralela = b => (comp.tipo === 'estadual' && (b.fase === 'rebaixamento' || (comp.fases.consolacao && b.fase.startsWith(comp.fases.consolacao.id))) ? 1 : 0);
  const passam = comp.grupos ? comp.zonas[0].ate : 2;
  const o = useOrdem(), classificacao = o.aplicar(T.classificacao.map((x, i) => ({ ...x, lugar: i + 1 })), id => (id === 'clube' ? x => x.time : ['P', 'J', 'V', 'SG', 'GP'].includes(id) ? x => x[id] : null));
  return (
    <>
      <p>Uma temporada sorteada, do primeiro jogo ao último. É um dos futuros possíveis, não o mais provável: as chances saem de {PUBLICADA.nS.toLocaleString('pt-BR')} destas.{comp.tipo === 'copa' && comp.formato !== 'final' ? (comp.chave ? ' Dos grupos em diante, os confrontos desta temporada também foram sorteados.' : comp.tabela ? ' Da 2ª fase em diante, os confrontos desta temporada também foram sorteados.' : ' Os confrontos desta temporada também foram sorteados.') : ''}</p>
      <div className="ferramentas"><button type="button" className="botao cheio" onClick={() => setSeed(Math.floor(Math.random() * 1e9))}>Sortear outra temporada</button></div>
      {T.eventos.titulo && <p><strong>Campeão: {T.eventos.titulo[0]}.</strong>{T.eventos.acesso ? ` Sobem: ${T.eventos.acesso.join(', ')}.` : ''}</p>}
      {T.fases.length > 0 && comp.formato !== 'final' && <h2>{longo ? 'Mata-mata' : 'Fase final'}</h2>}
      {longo ? [...blocos].reverse().sort((a, b) => paralela(a) - paralela(b)).map(b => (
        <details key={b.fase} open={b.itens.length <= 2}>
          <summary>{nomeDaFase(comp, b.fase)}{b.itens[0].grupos ? '' : `: ${b.itens.length === 1 ? b.itens[0].vencedor : `${b.itens.length} confrontos`}`}</summary>
          <div className="dentro">{b.itens.map((f, i) => (f.grupos ? <FaseEmGrupo key={i} comp={comp} f={f} /> : <Confronto key={i} c={f} />))}</div>
        </details>
      )) : T.fases.map((f, i) => (f.grupos ? <FaseEmGrupo key={i} comp={comp} f={f} /> : <Confronto key={i} c={f} nome={nomeDaFase(comp, f.fase)} />))}
      {T.grupos && (
        <>
          <h2>{comp.grupos ? 'Grupos' : 'Fase de grupos, como saiu no sorteio'}</h2>
          <div className="cartoes">
            {T.grupos.map(g => (
              <div className="cartao" key={g.nome}><h3>{g.nome}</h3>
                <table><tbody>{g.linhas.map((x, p) => <tr key={x.time} className={`${x.time === favorito ? 'favorito' : ''}${p === passam - 1 ? ' corte' : ''}`}><td className="pos">{p + 1}</td><th scope="row" className="clube"><Nome t={x.time} /></th><td><strong>{x.P}</strong></td><td className="apagado">{x.SG > 0 ? '+' : ''}{x.SG}</td></tr>)}</tbody></table>
              </div>
            ))}
          </div>
        </>
      )}
      {T.classificacao.length > 0 && (
        <>
          <h2>Classificação da fase de liga</h2>
          <div className="rolagem">
            <table>
              <thead><tr><th className="pos" /><ThOrd id="clube" o={o} dir={1} className="clube">Clube</ThOrd>{[['P', 'Pontos'], ['J', 'Jogos'], ['V', 'Vitórias'], ['SG', 'Saldo de gols'], ['GP', 'Gols marcados']].map(([id, nome]) => <ThOrd key={id} id={id} o={o} title={nome}>{id}</ThOrd>)}</tr></thead>
              <tbody>{classificacao.map(x => <tr key={x.time} className={`${x.time === favorito ? 'favorito' : ''}${!o.ordem && (fimBom.has(x.lugar) || antesDaQueda.has(x.lugar)) ? ' corte' : ''}`}><td className="pos">{x.lugar}</td><th scope="row" className="clube"><Nome t={x.time} /></th><td><strong>{x.P}</strong></td><td>{x.J}</td><td>{x.V}</td><td>{x.SG > 0 ? '+' : ''}{x.SG}</td><td>{x.GP}</td></tr>)}</tbody>
            </table>
          </div>
          {o.ordem && <p className="estado">Na ordem da coluna escolhida; o número à esquerda é a posição na classificação.</p>}
        </>
      )}
      {T.jogos.length > 0 && (
        <details>
          <summary>Os {T.jogos.length} jogos {T.grupos ? 'dos grupos' : 'da fase de liga'}, rodada a rodada</summary>
          <div className="dentro">
            {rodadas.map(r => <p key={r} className="pequeno"><strong>Rodada {r}.</strong> {T.jogos.filter(j => j.rodada === r).map(j => `${j.casa} ${j.gc} × ${j.gf} ${j.fora}${j.semObjetivo ? ` (${j.semObjetivo} sem objetivo)` : ''}`).join('; ')}.</p>)}
            {T.jogos.some(j => j.semObjetivo) && <p className="pequeno apagado">Sem objetivo: nesta temporada o clube chegou ao jogo já decidido em tudo, contra quem ainda brigava, e o modelo descontou os gols esperados dele.</p>}
            {T.mandoSorteado && <p className="pequeno apagado">O mando de cada jogo foi sorteado: a tabela oficial ainda não saiu.</p>}
          </div>
        </details>
      )}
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
          {comp.tipo !== 'copa' && <option value="pts">Pontos esperados</option>}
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
// ------------------------------------------------------------------ classificação atual

// A tabela com os jogos de 2027 que já têm placar. Antes da bola rolar, zerada e em ordem
// alfabética. Desempate como no regulamento: pontos, vitórias, saldo, gols pró e, nas ligas da
// CBF, o confronto direto quando o empate é de dois clubes. Cartões e sorteio ficam de fora:
// empate que sobra fica em ordem alfabética.
function tabelaAtual(times, jogos, cbf = false) {
  const T = Object.fromEntries(times.map(t => [t, { time: t, P: 0, J: 0, V: 0, E: 0, D: 0, GP: 0, GC: 0 }]));
  for (const g of jogos) {
    const c = T[g.casa], f = T[g.fora];
    if (!c || !f || g.gc === null || g.gf === null || g.gc === undefined || g.gf === undefined) continue;
    c.J++; f.J++; c.GP += g.gc; c.GC += g.gf; f.GP += g.gf; f.GC += g.gc;
    if (g.gc > g.gf) { c.V++; c.P += 3; f.D++; } else if (g.gc < g.gf) { f.V++; f.P += 3; c.D++; } else { c.E++; f.E++; c.P++; f.P++; }
  }
  const L = Object.values(T).sort((a, b) => b.P - a.P || b.V - a.V || b.GP - b.GC - (a.GP - a.GC) || b.GP - a.GP || a.time.localeCompare(b.time, 'pt-BR'));
  if (cbf) { // confronto direto, só quando o empate nos quatro critérios é de dois clubes
    const igual = (a, b) => a && b && a.P === b.P && a.V === b.V && a.GP - a.GC === b.GP - b.GC && a.GP === b.GP;
    for (let i = 0; i + 1 < L.length; i++) {
      const a = L[i], b = L[i + 1];
      if (!igual(a, b) || igual(L[i - 1], a) || igual(b, L[i + 2]) || !a.J) continue;
      let pa = 0, pb = 0, ga = 0, gb = 0;
      for (const g of jogos) { if (g.gc === null || g.gc === undefined) continue; const [x, y, gx, gy] = g.casa === a.time && g.fora === b.time ? [a, b, g.gc, g.gf] : g.casa === b.time && g.fora === a.time ? [b, a, g.gc, g.gf] : [];
        if (!x) continue; const ea = x === a ? gx : gy, eb = x === a ? gy : gx; ga += ea; gb += eb; if (ea > eb) pa += 3; else if (ea < eb) pb += 3; else { pa++; pb++; } }
      if (pb > pa || (pb === pa && gb - ga > ga - gb)) { L[i] = b; L[i + 1] = a; }
      i++;
    }
  }
  return L;
}
// A zona de uma posição (sem o título, que é só o 1º): a cor da borda da linha.
const zonaDe = (comp, p) => comp.zonas.find(z => z.id !== 'titulo' && p >= z.de && p <= z.ate);

function TabelaAtual({ comp, linhas, favorito }) {
  return (
    <div className="rolagem"><table className="atual">
      <thead><tr><th className="pos" /><th className="clube">Clube</th>{['P', 'J', 'V', 'E', 'D', 'GP', 'GC', 'SG'].map(c => <th key={c}>{c}</th>)}</tr></thead>
      <tbody>{linhas.map((x, i) => { const z = zonaDe(comp, i + 1); return (
        <tr key={x.time} className={`${x.time === favorito ? 'favorito' : ''}${z ? ` z-${z.tom}` : ''}`} title={z ? z.rotulo : undefined}>
          <td className="pos">{i + 1}</td><th scope="row" className="clube"><Nome t={x.time} /></th>
          <td><strong>{x.P}</strong></td><td>{x.J}</td><td>{x.V}</td><td>{x.E}</td><td>{x.D}</td><td>{x.GP}</td><td>{x.GC}</td><td>{x.GP - x.GC > 0 ? '+' : ''}{x.GP - x.GC}</td>
        </tr>
      ); })}</tbody>
    </table></div>
  );
}

// Potes do sorteio dos grupos de uma copa continental, como o motor monta (engine/copas.mjs,
// montarPotes): quem entra direto, o campeão da edição anterior à frente e os demais pela
// posição no ranking da Conmebol; quem não tem posição vai atrás, em ordem sorteada a cada
// simulação; quem vem das fases anteriores fecha o último pote.
function potesProvaveis(comp) {
  const R = comp.potes.ordem, campeao = comp.potes.campeao, diretos = comp.entradas.grupos;
  const peso = t => (t === campeao ? 0 : R[t] ?? Infinity);
  return [...diretos].sort((a, b) => peso(a) - peso(b) || a.localeCompare(b, 'pt-BR'));
}

// A chance de cada clube em cada pote, das temporadas da projeção (eventos `pote1` a `pote4`):
// na Sul-Americana os potes só se fecham depois da Fase 1.
function chanceNosPotes(comp, minimo = 1) {
  const L = PUBLICADA.competicoes[comp.id]?.linhas || [];
  return [1, 2, 3, 4].map(k => {
    const todos = L.map(l => [l.time, l.ev[`pote${k}`] || 0]).filter(([, v]) => v > 0);
    const mostra = todos.filter(([, v]) => v >= minimo).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'pt-BR'));
    return { mostra, resto: todos.length - mostra.length };
  });
}

function Classificacao({ comp, favorito }) {
  const jogos = ENTRADAS.resultados.filter(g => g.comp === comp.id), comPlacar = jogos.filter(g => g.gc !== null && g.gc !== undefined).length;
  const aviso = <p className="estado">{comPlacar ? `${comPlacar} jogos com placar.` : 'Nenhum jogo de 2027 com placar ainda: a tabela está zerada, em ordem alfabética.'} As cores na borda marcam as zonas.</p>;
  if (comp.tipo !== 'copa') {
    if (comp.grupos) return (<>{aviso}<div className="cartoes">{comp.grupos.map(g => (
      <div className="cartao" key={g.id}><h3>Grupo {g.id} <span className="apagado pequeno">{g.regiao}</span></h3><TabelaAtual comp={comp} linhas={tabelaAtual(g.times, jogos, comp.desempate === 'cbf')} favorito={favorito} /></div>
    ))}</div></>);
    return <>{aviso}<TabelaAtual comp={comp} linhas={tabelaAtual(comp.times, jogos, comp.desempate === 'cbf')} favorito={favorito} /></>;
  }
  // copas: quem entra em cada fase e, nas continentais, os potes dos grupos
  const E = comp.entradas || {}, nomeFase = id => comp.fases?.find(f => f.id === id)?.nome || ({ fase1: 'Fase 1', fase2: 'Fase 2', fase3: 'Fase 3', grupos: 'Fase de grupos' })[id] || id;
  const listas = Object.entries(E).map(([id, v]) => [id, Array.isArray(v) ? v : Object.values(v).flat()]);
  const posicao = t => (comp.potes?.ordem[t] && !ENTRADAS.clubes[t]?.vaga ? <span className="apagado pequeno"> {comp.potes.ordem[t]}º</span> : null);
  const lista = L => <div className="lista-clubes">{L.map(t => <div key={t} className={t === favorito ? 'favorito' : ''}><Nome t={t} />{posicao(t)}</div>)}</div>;
  const fonte = comp.potes ? `${comp.potes.fonte}, de ${dataBR(comp.potes.publicadoEm)}` : '';
  const regra = 'Clube que nunca pontuou vai atrás de todos, em ordem sorteada a cada simulação.';
  let potes = null;
  if (comp.potes && comp.formato === 'libertadores') {
    const P = potesProvaveis(comp), nG = (P.length + 4) / 4;
    potes = (<>
      <h2>Potes prováveis do sorteio dos grupos</h2>
      <p>O campeão de 2026 ({comp.potes.campeao}) à frente e os demais que entram direto pela posição no ranking da Conmebol ({fonte}); ao lado do nome, a posição. Os quatro que passam da Fase 3 fecham o pote 4. Sem dois clubes do mesmo país no grupo, a não ser os que vêm da Fase 3.</p>
      <div className="cartoes estreitos">{[0, 1, 2, 3].map(k => (
        <div className="cartao" key={k}><h3>Pote {k + 1}</h3>{lista(P.slice(k * nG, k < 3 ? (k + 1) * nG : undefined))}{k === 3 && <p className="pequeno apagado" style={{ margin: '4px 0 0' }}>+ os 4 que passam da Fase 3</p>}</div>
      ))}</div>
    </>);
  } else if (comp.potes) {
    const C = chanceNosPotes(comp);
    potes = (<>
      <h2>Potes prováveis do sorteio dos grupos</h2>
      <p>Os grupos têm 32 clubes: os {comp.entradas.grupos.length} que entram direto, os 16 que passam da Fase 1 e os 4 eliminados da Fase 3 da Libertadores. Os 28 primeiros, pela posição no ranking da Conmebol ({fonte}), enchem os potes 1, 2 e 3 e metade do 4; os 4 que descem da Libertadores fecham o pote 4, qualquer que seja o ranking deles, e podem cair no grupo de um clube do mesmo país. {regra}</p>
      <p>Como quem passa da Fase 1 só se sabe em março, o pote de cada clube é uma chance: a de cair naquele pote, das temporadas simuladas (somadas, dão a chance de jogar os grupos). Ao lado do nome, a posição no ranking.</p>
      <div className="cartoes estreitos">{C.map(({ mostra, resto }, k) => (
        <div className="cartao" key={k}><h3>Pote {k + 1}</h3>
          <div className="lista-clubes">{mostra.map(([t, v]) => <div key={t} className={t === favorito ? 'favorito' : ''}><Nome t={t} />{posicao(t)} <span className="pequeno">{pct(v)}%</span></div>)}</div>
          {resto > 0 && <p className="pequeno apagado" style={{ margin: '4px 0 0' }}>+ {resto} {resto === 1 ? 'clube' : 'clubes'} com menos de 1%</p>}
        </div>
      ))}</div>
    </>);
  }
  return (
    <>
      <p className="estado">{comPlacar ? `${comPlacar} jogos com placar.` : 'Nenhum jogo de 2027 com placar ainda.'}{comp.projetada ? ' Participantes projetados: a lista oficial ainda não saiu.' : ''}</p>
      <h2>Quem entra em cada fase</h2>
      <div className="cartoes estreitos">{listas.map(([id, L]) => <div className="cartao" key={id}><h3>{nomeFase(id)} <span className="apagado pequeno">{L.length} clubes</span></h3>{lista(L)}</div>)}</div>
      {comp.sorteio && <>
        <h2>Como sai cada confronto</h2>
        <p>{COMO[comp.formato](comp).replace(/ Os adversários abaixo.*$/, '')}</p>
        <p className="pequeno apagado">Lista e fases de entrada da CBF (07/12/2026); sorteio da 1ª fase de 10/12/2026; regulamento de 2027, artigos 13 a 20. Os 800 km e o mínimo de três adversários possíveis são os da diretriz da 1ª fase: a das fases seguintes ainda não saiu.</p>
      </>}
      {potes}
    </>
  );
}

export const SECOES = [
  { id: 'projecao', nome: 'Projeção', componente: Projecao },
  { id: 'classificacao', nome: comp => (comp.tipo === 'copa' ? 'Fases e potes' : 'Classificação'), componente: Classificacao, quando: comp => comp.formato !== 'final' },
  { id: 'jogos', nome: 'Jogos', componente: Jogos },
  { id: 'matamata', nome: 'Mata-mata', componente: MataMata, quando: comp => comp.formato !== 'pontosCorridos' && comp.formato !== 'final' },
  { id: 'temporada', nome: 'Uma temporada', componente: Temporada },
  { id: 'evolucao', nome: 'Evolução', componente: Evolucao },
  { id: 'historico', nome: 'Histórico', componente: HistoricoSecao, quando: temHistorico }
];
