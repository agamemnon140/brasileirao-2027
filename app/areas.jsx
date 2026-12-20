// As três áreas da barra de baixo, além das competições: Clube, 2028 e Ajustes
// (docs/DECISOES.md, 15 e 20).
import { useState } from 'react';
import { ENTRADAS, PUBLICADA, COMPETICOES, CALENDARIO } from './dados.js';
import { UltimasTemporadas } from './historico.jsx';
import { colunasDe, valorDe, comNumeros, composicao2028, AJUSTES_PADRAO, mesmoModelo } from '../engine/projecao.mjs';
import { pct, num1, num2, dataHoraBR, dataBR, quandoBR, curto, Nome, Escudo, useOrdem, ThOrd, DICA_ORDEM, Troca, EscolherClubePorSerie, Barras, Chance, FaixaPontos, eixoDePontos, Escada, CADEIA, usePosicaoSob, nomeDoPais } from './pecas.jsx';

const ord = n => `${n}º`, ordF = n => `${n}ª`, mil = v => Math.round(v).toLocaleString('pt-BR');
const C2028 = composicao2028(ENTRADAS, PUBLICADA);
const linhaDe = (id, t) => PUBLICADA.competicoes[id]?.linhas.find(y => y.time === t);

// ------------------------------------------------------------------ Clube

// Em que posição o clube termina a liga de 2027: uma barra por posição, na cor da zona. Do
// último ao primeiro, da esquerda para a direita: na tela do clube, o melhor fica à direita,
// como na faixa de pontos e no "até onde vai" das copas (pedido do dono, 05/12).
function Posicoes({ comp, linha }) {
  const max = Math.max(...linha.posF), tom = p => comp.zonas.find(z => z.id !== 'titulo' && p >= z.de && p <= z.ate)?.tom || 'neutro', n = linha.posF.length;
  const maisProvavel = linha.posF.indexOf(max) + 1, { foco, eventos } = usePosicaoSob(n, true);
  return (
    <div className="posicoes-caixa">
      <div className="posicoes" {...eventos} role="img" aria-label={`Posição do ${linha.time} na ${comp.nome} de 2027: a mais provável é a ${ordF(maisProvavel)}, com ${num1(max)}%`}>
        {linha.posF.map((v, i) => [v, i + 1]).reverse().map(([v, p]) => <i key={p} className={`${tom(p)}${foco === p ? ' foco' : ''}`} style={{ height: `${Math.max(3, v / max * 100)}%` }} title={`${ord(p)}: ${num1(v)}%`} />)}
      </div>
      <div className="posicoes-eixo"><span>{ord(n)}</span><span className="leitura" aria-live="polite">{foco ? <>{ord(foco)}: <b>{num1(linha.posF[foco - 1])}%</b></> : `mais provável: ${ord(maisProvavel)} (${num1(max)}%)`}</span><span>1º</span></div>
    </div>
  );
}

// Cansaço e motivação. Motivação: o ajuste "time sem objetivo" (decisão 5), que o motor aplica
// nas últimas 8 rodadas das Séries A e B; a tela mostra em quantas temporadas simuladas o clube
// passa por isso. Cansaço: as rodadas da Série A com jogo de copa do clube nos 4 dias seguintes,
// pelo calendário da CBF e pela chance de o clube estar em cada fase; o efeito medido
// (eval/congestao.mjs) passou no limite e não está no modelo.
const DIA = 864e5, diasEntre = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / DIA), ddmm = iso => `${iso.slice(8)}/${iso.slice(5, 7)}`;
const NOME_COPA = { CB: 'Copa do Brasil', LIB: 'Libertadores', SULA: 'Sul-Americana' };
// Datas de copa do clube, com a chance (%) de ele jogar cada uma: a chance de chegar à fase; na
// 5ª fase e nas oitavas da Copa do Brasil, que têm duas janelas, metade para cada (premissa).
export function datasDeCopaDe(t) {
  const out = [];
  for (const id of ['CB', 'LIB', 'SULA']) { const l = linhaDe(id, t); if (!l) continue;
    for (const e of CALENDARIO.copas[id]) { const p = (l.ev[e.fase] ?? 0) / (e.janela ? 2 : 1); if (p >= 0.5) out.push({ comp: id, data: e.data, fase: e.fase, p }); } }
  return out;
}
// Por rodada da liga: a chance de haver jogo de copa do clube de 1 a 4 dias depois (as copas
// entram como independentes) e qual é o mais provável.
export function rodadasAntesDeCopa(serie, t) {
  const copas = datasDeCopaDe(t), R = CALENDARIO.ligas[serie]?.rodadas || {};
  return Object.entries(R).filter(([r]) => +r <= 38).map(([r, data]) => {
    const perto = copas.filter(c => { const d = diasEntre(data, c.data); return d >= 1 && d <= 4; });
    return { rodada: +r, data, p: 100 * (1 - perto.reduce((a, c) => a * (1 - c.p / 100), 1)), perto: perto.sort((a, b) => b.p - a.p) };
  });
}
function CansacoEMotivacao({ favorito, serie }) {
  const comp = serie && COMPETICOES.find(x => x.id === serie), l = comp && linhaDe(comp.id, favorito), so = l?.semObj, desligado = comp && !comp.semObjetivo;
  if (!l) return null;
  const R = serie === 'A' ? rodadasAntesDeCopa('A', favorito) : [], esperado = R.reduce((a, x) => a + x.p / 100, 0), fortes = R.filter(x => x.p >= 50);
  return (
    <div className="cartao">
      <h3>Cansaço e motivação</h3>
      {so ? (
        <>
          <p style={{ marginTop: 0 }}><strong>Sem objetivo no fim: {pct(so.temporadas)}% das temporadas.</strong> É a frequência com que o {favorito} joga pelo menos uma das últimas {comp.semObjetivo.ultimas} rodadas da {comp.nome} já decidido em tudo (título, vagas e queda) contra quem ainda briga; na média, {num1(so.jogos)} jogo por temporada. Do outro lado, enfrenta em média {num1(so.contra)} adversário nessa situação.</p>
          <p className="pequeno apagado">O modelo desconta esses jogos: os gols esperados de quem não tem mais objetivo são divididos por {num2(comp.semObjetivo.m)} e os do adversário, multiplicados. De onde vem: na Série A de 2006 a 2025 o time sem objetivo fez 0,23 ponto a menos por jogo do que o esperado contra quem ainda brigava; na Série B, 0,19; em cinco ligas europeias, 0,14. Conferido na base deste app (Série A de 2007 a 2026, já rebaixado ou já campeão contra quem ainda briga): −0,23 ponto por jogo, com intervalo de −0,46 a −0,01. Hoje ninguém está decidido: a marca aparece nos jogos quando a tabela real chegar lá.</p>
        </>
      ) : <p style={{ marginTop: 0 }} className="pequeno apagado">{desligado ? `Na ${comp.nome} o modelo não desconta o time sem objetivo: o efeito foi medido nas Séries A e B e em ligas europeias, em pontos corridos.` : 'O ajuste do time sem objetivo está desligado nos seus ajustes.'}</p>}
      {serie === 'A' && (
        <>
          <p style={{ marginBottom: 4 }}><strong>Antes de jogo de copa: {num1(esperado)} das 38 rodadas, em média.</strong> A cor de cada rodada é a chance de o {favorito} ter jogo de copa nos 4 dias seguintes.</p>
          <div className="rodadas-copa" role="img" aria-label={`Rodadas da Série A com jogo de copa do ${favorito} nos 4 dias seguintes: ${fortes.length ? fortes.map(x => `${x.rodada}ª`).join(', ') : 'nenhuma acima de 50%'}`}>
            {R.map(x => <i key={x.rodada} className={x.p >= 58 ? 'forte' : ''} style={{ '--f': Math.round(x.p) }} title={`${x.rodada}ª rodada, ${ddmm(x.data)}: ${x.perto.length ? x.perto.map(c => `${NOME_COPA[c.comp]} em ${ddmm(c.data)} (${pct(c.p)}%)`).join(', ') : 'sem copa nos 4 dias seguintes'}`}>{x.rodada}</i>)}
          </div>
          {fortes.length > 0 && <p className="pequeno" style={{ margin: '6px 0 0' }}>Mais prováveis: {fortes.slice(0, 6).map(x => `${x.rodada}ª (${ddmm(x.data)}, ${NOME_COPA[x.perto[0].comp]} em ${ddmm(x.perto[0].data)})`).join('; ')}{fortes.length > 6 ? `; e mais ${fortes.length - 6}` : ''}.</p>}
          <p className="pequeno apagado" style={{ marginBottom: 0 }}>O que foi medido: na Série A de 2022 a 2026 o clube fez 0,10 ponto a menos por jogo nessas rodadas (o time poupado); o jogo de copa dos dias anteriores não pesou. A medida passou no limite e não está no modelo: se valer, são cerca de {num1(esperado * 0.1)} ponto a menos na temporada do {favorito}. Datas-base do calendário da CBF de 09/10/2026; na 5ª fase e nas oitavas da Copa do Brasil, que têm duas janelas, metade da chance para cada.</p>
        </>
      )}
    </div>
  );
}

export function Clube({ favorito, setFavorito, abrir }) {
  if (!favorito) return (
    <>
      <div className="vazio"><h2>Escolha um clube</h2><p>Ele fica marcado nas tabelas e esta tela junta tudo o que o modelo diz dele: força, chances em cada competição, próximos jogos e onde deve jogar em 2028. Escolha a série e depois o clube.</p></div>
      <EscolherClubePorSerie valor={null} onChange={setFavorito} />
    </>
  );
  // Competições do clube. Na Sul-Americana a lista inclui quem pode descer da Libertadores:
  // o cartão só aparece para quem entra direto ou desce em pelo menos 1% das temporadas.
  const entraDireto = x => Object.values(x.entradas).some(v => (Array.isArray(v) ? v : Object.values(v).flat()).includes(favorito));
  const c = ENTRADAS.clubes[favorito], f = PUBLICADA.forca[favorito], comps = comNumeros(COMPETICOES).filter(x => x.times.includes(favorito) && (!x.depende || entraDireto(x) || (linhaDe(x.id, favorito).ev.grupos || 0) + (linhaDe(x.id, favorito).ev.playoff || 0) >= 1));
  const proximos = comps.flatMap(x => (PUBLICADA.competicoes[x.id].jogos || []).filter(j => !j.placar && (j.casa === favorito || j.fora === favorito)).map(j => ({ ...j, comp: x })))
    .sort((a, b) => (a.data || '9').localeCompare(b.data || '9') || a.rodada - b.rodada).slice(0, 5);
  // 2028 do clube: a série (pelas chances de 2027) e as copas e o ranking (pela visão de 2028)
  const y28 = { d: Y.serieD.find(x => x.time === favorito), lib: Y.libertadores.find(x => x.time === favorito), sula: Y.sulAmericana.find(x => x.time === favorito), cb: Y.copaDoBrasil.find(x => x.time === favorito), pos: Y.ranking.findIndex(x => x.time === favorito) };
  const c28 = C2028.clubes[favorito], partidaAtk = Math.exp(f.rho), partidaDef = Math.exp(-f.rho), var_ = (agora, antes) => Math.round((agora / antes - 1) * 100);
  // Antes do primeiro jogo de 2027 a força é um número só (ataque e defesa espelhados): mostrar
  // os dois como se fossem medidas separadas diria o que o modelo não sabe.
  const noComeco = Math.abs(f.atk - partidaAtk) < 5e-4 && Math.abs(f.def - partidaDef) < 5e-4, e26 = c.em2026, emPct = x => `${Math.abs(Math.round((x - 1) * 100))}%`;
  return (
    <>
      <EscolherClubePorSerie valor={favorito} onChange={setFavorito} limpar />
      <h2><Nome t={favorito} /></h2>
      <p className="apagado">{c.serie ? `Série ${c.serie} em 2027` : 'Sem série nacional em 2027'}{c.em2026?.pos ? `; ${ord(c.em2026.pos)} da Série ${c.em2026.serie} em 2026` : c.em2026 ? `; Série ${c.em2026.serie} em 2026` : ''}.{c.premissa ? ` ${c.premissa}` : ''}</p>

      <div className="cartoes">
        <div className="cartao">
          <h3>Força</h3>
          {noComeco ? (
            <>
              <div className="metricas"><div className="metrica"><b>{f.rho > 0 ? '+' : f.rho < 0 ? '−' : ''}{num2(Math.abs(f.rho))}</b><span>força de partida</span></div></div>
              <p className="pequeno apagado">No começo do ano a força é um número só, tirado dos pontos por jogo de 2026{c.serie === 'A' && c.flaPal ? ' e do bônus de Flamengo e Palmeiras' : ''}: contra um clube médio da Série A, o modelo espera que o {favorito} marque {emPct(partidaAtk)} {f.rho >= 0 ? 'a mais' : 'a menos'} e sofra {emPct(partidaDef)} {f.rho >= 0 ? 'a menos' : 'a mais'}. Ataque e defesa só se separam com os jogos de 2027.</p>
            </>
          ) : (
            <>
              <div className="metricas">
                <div className="metrica"><b>{f.atk >= 1 ? '+' : '−'}{emPct(f.atk)}</b><span>gols marcados</span></div>
                <div className="metrica"><b>{f.def >= 1 ? '+' : '−'}{emPct(f.def)}</b><span>gols sofridos</span></div>
              </div>
              <p className="pequeno apagado">Em relação a um clube médio da Série A, em qualquer competição. Desde o começo do ano: ataque {var_(f.atk, partidaAtk) >= 0 ? '+' : '−'}{Math.abs(var_(f.atk, partidaAtk))}%, gols sofridos {var_(f.def, partidaDef) >= 0 ? '+' : '−'}{Math.abs(var_(f.def, partidaDef))}%.</p>
            </>
          )}
          {e26?.gp !== undefined && <p className="pequeno">Em 2026, na Série {e26.serie}: {e26.p} pontos em {e26.j} jogos, {e26.gp} gols marcados ({ord(e26.ataque)} ataque) e {e26.gs} sofridos ({ordF(e26.defesa)} defesa) entre {e26.de} clubes{e26.serie === 'D' ? ' do grupo' : e26.serie === 'C' ? ' da primeira fase' : ''}.{noComeco ? ' O modelo não herda esse perfil de ataque e defesa: em 19 temporadas da Série A (2007 a 2025), separar os dois não melhorou a previsão dos jogos além do que o acaso explica.' : ''}</p>}
          <table className="pecas"><tbody>
            {f.pecas.length ? f.pecas.map(([r, v]) => <tr key={r}><th scope="row" className="clube" style={{ fontWeight: 500 }}>{r}</th><td>{v > 0 ? '+' : '−'}{num2(Math.abs(v))}</td></tr>) : <tr><th scope="row" className="clube" style={{ fontWeight: 500 }}>na média da Série A de 2026</th><td>0,00</td></tr>}
            <tr><th scope="row" className="clube">força de partida</th><td><strong>{f.rho > 0 ? '+' : f.rho < 0 ? '−' : ''}{num2(Math.abs(f.rho))}</strong></td></tr>
          </tbody></table>
        </div>
        {comps.map(x => { const l = linhaDe(x.id, favorito), cols = colunasDe(x); return (
          <div className="cartao" key={x.id}>
            <h3>{x.nome}</h3>
            <div className="metricas">
              {x.tipo !== 'copa' && <div className="metrica"><b>{num1(l.pts)}</b><span>{x.grupos ? 'pontos no grupo' : 'pontos'}</span></div>}
              {cols.map(col => <div className="metrica" key={col.id}><b>{pct(valorDe(l, col))}%</b><span>{curto(col)}</span></div>)}
            </div>
            {x.tipo === 'liga' && !x.grupos && <><Posicoes comp={x} linha={l} /><p className="pequeno apagado" style={{ margin: '4px 0 0' }}>Em que posição termina. Passe o mouse ou o dedo nas barras para ver a chance de cada posição.</p></>}
            {x.tipo !== 'copa' && l.p90 > 0 && <><FaixaPontos linhas={[l]} comp={x} cortes={x.grupos ? [] : PUBLICADA.competicoes[x.id].cortes} eixo={eixoDePontos(PUBLICADA.competicoes[x.id].linhas.filter(y => y.p90 > 0))} favorito={favorito} uma /><p className="pequeno apagado" style={{ margin: '4px 0 0' }}>Pontos{x.grupos ? ' no grupo' : ''}: de {l.p10} a {l.p90} em 8 de cada 10 temporadas; {l.p50} na do meio.{!x.grupos && PUBLICADA.competicoes[x.id].cortes.length ? ' As linhas são os pontos que costumam bastar para cada zona.' : ''}</p></>}
            {CADEIA[x.formato] && <Escada linhas={[l]} comp={x} favorito={favorito} uma />}
            {x.depende && !entraDireto(x) && <p className="pequeno apagado">Só nas temporadas em que o {favorito} cai da Libertadores: eliminado na Fase 3 ou terceiro do grupo.</p>}
            <p style={{ marginBottom: 0 }}><button type="button" className="texto" onClick={() => abrir(x.id)}>Abrir {x.nome}</button></p>
          </div>
        ); })}
        <CansacoEMotivacao favorito={favorito} serie={c.serie} />
        {(c28 || y28.d || y28.cb) && (
          <div className="cartao">
            <h3>Onde joga em 2028</h3>
            <Barras linhas={[
              ...(c28 ? c28.caminhos.filter(([r]) => !r.startsWith('não sobe')).map(([r, v]) => [r, v, r.startsWith('cai') ? 'ruim' : r.startsWith('permanece') ? 'neutro' : '']) : []),
              ...(y28.d && (!c28 || c28.de === 'D') ? [['joga a Série D de 2028', y28.d.p, 'neutro']] : []),
              ...(y28.lib ? [['Libertadores de 2028', y28.lib.p, '']] : []), ...(y28.sula ? [['Sul-Americana de 2028', y28.sula.p, 'neutro']] : []), ...(y28.cb ? [['Copa do Brasil de 2028', y28.cb.p, 'neutro']] : [])
            ]} />
            {y28.pos >= 0 && <p className="pequeno apagado" style={{ marginBottom: 0 }}>Ranking da CBF de 2028: entre {Y.ranking[y28.pos].p10}º e {Y.ranking[y28.pos].p90}º, com {mil(Y.ranking[y28.pos].q[1])} a {mil(Y.ranking[y28.pos].q[5])} pontos. Premissas e detalhe na área 2028.</p>}
          </div>
        )}
        <UltimasTemporadas t={favorito} />
      </div>
      {comps.length === 0 && <p className="vazio">O {favorito} só joga competições que ainda não têm números.</p>}

      <h2>Próximos jogos</h2>
      {proximos.length ? proximos.map(j => (
        <div className="jogo" key={j.comp.id + j.casa + j.fora}>
          <div className="meta"><span>{j.comp.nome}, {j.nome ? j.nome.toLowerCase() : `rodada ${j.rodada}`}, {quandoBR(j)}</span><span>{j.neutro ? 'campo neutro' : j.casa === favorito ? 'em casa' : 'fora'}</span></div>
          <div className="times"><span><Nome t={j.casa} /></span><span className="apagado">×</span><span className="fora"><Nome t={j.fora} escudoDepois /></span></div>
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
// Os estaduais simulados jogo a jogo (o Paulistão desde o começo; os outros desde 14 e 15/12/2026),
// pelo que a visão de 2028 publicada diz de cada estado.
const NOME_DO_SIMULADO = { SP: 'Paulistão', RJ: 'Carioca', MG: 'Mineiro', RS: 'Gaúcho', PR: 'Paranaense', SC: 'Catarinense', PE: 'Pernambucano', BA: 'Baiano', CE: 'Cearense', GO: 'Goiano' };
export const ufsSimuladas = () => { const L = (PUBLICADA.ano2028?.estaduais2027 || []).filter(e => e.como === 'simulado').map(e => e.uf); return (L.length ? L : ['SP']).sort((a, b) => Object.keys(NOME_DO_SIMULADO).indexOf(a) - Object.keys(NOME_DO_SIMULADO).indexOf(b)); };
export const nomeDoEstadualSimulado = uf => NOME_DO_SIMULADO[uf] || uf;
export function fraseDosEstaduais(E, sim = ufsSimuladas()) {
  const fora = u => !sim.includes(u), total = 27 - sim.length;
  const fim = E ? E.encerrados.filter(fora).length : 0, meio = E ? (E.emAndamento || []).filter(fora).length : 0, part = E ? E.participantes.filter(fora).length : 0, sorteados = total - fim - meio;
  const nomes = sim.map(nomeDoEstadualSimulado), SIM = `${nomes.length > 1 ? `${nomes.slice(0, -1).join(', ')} e ${nomes.at(-1)} são simulados` : `O ${nomes[0]} é simulado`} jogo a jogo.`;
  const COPAS = ' Copas estaduais ainda sem resultado de 2027: campeão sorteado por igual entre os clubes do estado fora das Séries A a C, mais um clube de fora da lista. As copas regionais repetem 2026.';
  const comoSorteia = 'pela classificação de 2026 e pela série de cada clube em 2027';
  if (!fim && !meio) return `${SIM} Os outros ${total} estaduais de 2027 são sorteados a cada temporada, ${comoSorteia}${part ? ` (${part} já com a lista de quem joga)` : ''}.${COPAS}`;
  const partes = [fim ? `${fim} já ${fim === 1 ? 'tem' : 'têm'} o resultado de 2027` : null, meio ? `${meio} ${meio === 1 ? 'entra' : 'entram'} com a classificação parcial` : null].filter(Boolean);
  const resto = sorteados ? `; ${sorteados === 1 ? 'o outro é sorteado' : `os outros ${sorteados} são sorteados`} a cada temporada, ${comoSorteia}${part ? ` (${part === sorteados ? (part === 1 ? 'já' : 'todos já') : `${part} deles já`} com a lista de quem joga)` : ''}` : '';
  return `${SIM} Dos outros ${total} estaduais, ${partes.join(' e ')}${resto}.${COPAS}`;
}
// Fim previsto de cada estadual e copa de 2027 (estaduais_2027.json, `encerramentoPrevisto`):
// quando o sorteio do atalho sai de cena, estado por estado.
const ddmmaa = iso => iso.split('-').reverse().join('/');
function FimDosEstaduais({ uf = '' }) {
  const D = (Y.estaduais && Y.estaduais.datas) || {}, E = Y.estaduais || { encerrados: [], emAndamento: [], participantes: [] };
  const sim = ufsSimuladas(), situacao = u => (sim.includes(u) ? 'simulado' : E.encerrados.includes(u) ? 'resultado de 2027' : (E.emAndamento || []).includes(u) ? 'classificação parcial' : E.participantes.includes(u) ? 'sorteado, com a lista de quem joga' : 'sorteado');
  const copasDe = u => (Y.copasEstaduais || []).filter(c => c.uf === u).map(c => c.nome);
  const linhas = Object.keys(NOME_UF).filter(u => !uf || u === uf).map(u => ({ u, d: D[u] || null })).sort((a, b) => (a.d?.estadual || '9').localeCompare(b.d?.estadual || '9') || a.u.localeCompare(b.u));
  return (
    <>
      <h3>Quando cada estadual de 2027 termina</h3>
      <p className="pequeno">Até a data, a vaga do estado sai do sorteio; depois, do resultado (as tarefas agendadas buscam). "Até" é só o teto do calendário da CBF para estadual com clube da Série A: a federação ainda não publicou a final. Nas copas, "~" é quando a copa terminou em 2026.</p>
      <div className="rolagem"><table className="projecao">
        <thead><tr><th className="clube">Estado</th><th>Estadual</th><th>Copas estaduais</th><th>Hoje</th></tr></thead>
        <tbody>{linhas.map(({ u, d }) => {
          const copas = [...new Set([...copasDe(u), ...Object.keys(d?.copas || {}), ...Object.keys(d?.copasEm2026 || {})])];
          return (<tr key={u}><th scope="row" className="clube">{NOME_UF[u]}</th>
            <td>{d && d.estadual ? `${d.teto ? 'até ' : ''}${ddmmaa(d.estadual)}` : <span className="apagado">a publicar</span>}</td>
            <td className="pequeno">{copas.length ? copas.map(c => `${c} (${fimDaCopa({ uf: u, nome: c })})`).join(', ') : <span className="apagado">·</span>}</td>
            <td className="pequeno apagado">{situacao(u)}</td></tr>);
        })}</tbody>
      </table></div>
      {Y.estaduais && Y.estaduais.regionaisPrevisto && <p className="pequeno apagado">Copas regionais: {Y.estaduais.regionaisPrevisto.teto ? 'até ' : ''}{ddmmaa(Y.estaduais.regionaisPrevisto.fim)}, pelo calendário da CBF; até lá repetem 2026.</p>}
    </>
  );
}
// O que uma copa estadual dá em 2028: lugar na fila da Série D (pelo molde de 2026) e vagas na
// Copa do Brasil.
const valeDaCopa = (c, curto = false) => { const D = c.vagas?.D > 0, CB = c.vagas?.CB > 0, n = CB && c.vagas.CB > 1 ? ` (${c.vagas.CB})` : '';
  return curto ? (D && CB ? `Série D + CB${n}` : D ? 'Série D' : CB ? `Copa do Brasil${n}` : '·') : [D ? 'Série D' : null, CB ? `Copa do Brasil${n}` : null].filter(Boolean).join(' e ') || 'nada em 2028'; };
// Fim de uma copa estadual de 2027: a data publicada ou, enquanto não sai, a da final de 2026
// (com "~"). `chave` ordena pela época do ano.
const dataDaCopa = (uf, nome) => { const D = Y.estaduais?.datas?.[uf]; if (D?.copas?.[nome]) return { iso: D.copas[nome], est: false }; const v = D?.copasEm2026?.[nome]; return v ? { iso: `2027${v.slice(4)}`, est: true } : null; };
const fimDaCopa = c => { const d = dataDaCopa(c.uf, c.nome); return !d ? 'a publicar' : d.est ? `~${ddmmaa(d.iso).slice(0, 5)}` : ddmmaa(d.iso); };
// As copas estaduais do estado. `compacto` (detalhe do estado, aba Estados): uma linha por copa.
// Inteiro (aba Estaduais 2027): a tabela de cada copa, com a chance de título e a de ficar com a
// vaga de 2028 por ela (pedido do dono, 14/12/2026).
function CopasDoEstado({ uf, compacto = false, favorito }) {
  const L = (Y.copasEstaduais || []).filter(c => c.uf === uf);
  if (!L.length) return null;
  if (compacto) return (
    <>
      <h4>Copas estaduais de 2027 (sorteadas)</h4>
      {L.map(c => <p key={c.nome} className="pequeno"><strong>{c.nome}</strong> (vale {valeDaCopa(c)}): {c.campeoes.slice(0, 4).map(x => `${x.time} ${pct(x.p)}%`).join(', ')}{c.campeoes.length > 4 ? '…' : ''}; um clube de fora da lista, {pct(c.fora)}%. Sorteio por igual entre {c.clubes} clubes do estado fora das Séries A a C de 2027: nos campeões de 2026, a posição no estadual não ajudava a prever.</p>)}
    </>
  );
  return <>{L.map(c => <TabelaDaCopa key={c.nome} c={c} favorito={favorito} />)}</>;
}
function TabelaDaCopa({ c, favorito }) {
  const o = useOrdem(), D = c.vagas?.D > 0, CB = c.vagas?.CB > 0;
  const base = [...c.campeoes].sort((a, b) => b.d + b.cb - (a.d + a.cb) || a.time.localeCompare(b.time, 'pt-BR'));
  const linhas = o.aplicar(base, id => (id === 'clube' ? x => x.time : ['p', 'd', 'cb'].includes(id) ? x => x[id] : null));
  const cel = (v, tom) => (v >= 0.05 ? <Chance v={v} tom={tom} /> : <td className="apagado">·</td>);
  return (
    <>
      <h3>{c.nome} de 2027</h3>
      <p className="pequeno">Vale {valeDaCopa(c)} em 2028. Termina: {fimDaCopa(c)}{dataDaCopa(c.uf, c.nome)?.est ? ' (quando terminou em 2026; a data de 2027 ainda não saiu)' : ''}. Campeão sorteado por igual entre os {c.clubes} clubes do estado fora das Séries A a C de 2027{c.uf === 'SP' ? ' (os do Paulistão A1 e A2)' : ''} e um de fora da lista: {pct(100 / (c.clubes + 1))}% para cada um. Nos campeões de 2026, a posição no estadual não ajudava a prever.</p>
      <div className="rolagem"><table className="projecao">
        <thead><tr><ThOrd id="clube" o={o} dir={1} className="clube">Clube</ThOrd><ThOrd id="p" o={o} className="col-chance" title="Campeão da copa em 2027">Título</ThOrd>{D && <ThOrd id="d" o={o} className="col-chance" title="Vaga na Série D de 2028 pela copa">D 28</ThOrd>}{CB && <ThOrd id="cb" o={o} className="col-chance" title="Vaga na Copa do Brasil de 2028 pela copa">CB 28</ThOrd>}</tr></thead>
        <tbody>
          {linhas.map(x => <tr key={x.time}><th scope="row" className="clube"><span className={`nome-clube${x.time === favorito ? ' favorito' : ''}`}><Escudo t={x.time} key={x.time} /><span className="n">{x.time}</span>{x.serie27 && <span className="uf" title={`Série ${x.serie27} em 2027`}>{x.serie27}</span>}</span></th>
            {cel(x.p, 'bom')}{D && cel(x.d, 'neutro')}{CB && cel(x.cb, 'neutro')}</tr>)}
          <tr><th scope="row" className="clube apagado" style={{ fontWeight: 500 }}>clube de fora da lista</th>{cel(c.fora, 'bom')}{D && cel(c.foraD, 'neutro')}{CB && cel(c.foraCB, 'neutro')}</tr>
        </tbody>
      </table></div>
      <p className="pequeno apagado">D 28 e CB 28: a chance de a vaga de 2028 vir por esta copa.{D ? ' Na Série D, o campeão só fica com ela se ainda não tiver vaga (nas Séries A a C, ou na Série D por outro caminho); senão o lugar volta para a fila do estadual.' : ''}{CB ? ` Na Copa do Brasil, a vaga desce pela ordem da copa${D ? ', pulando quem ficou com a da Série D por ela' : ''} e quem já tem vaga na Copa do Brasil.` : ''} A letra ao lado do nome é a série de 2027. {DICA_ORDEM}</p>
    </>
  );
}
// Todas as copas estaduais sorteadas: o que cada uma vale, quantos clubes vão ao sorteio e quando termina.
function CopasEstaduais27({ setUf }) {
  const chave = c => dataDaCopa(c.uf, c.nome)?.iso || '9999';
  const L = [...(Y.copasEstaduais || [])].sort((a, b) => chave(a).localeCompare(chave(b)) || a.nome.localeCompare(b.nome, 'pt-BR'));
  if (!L.length) return null;
  const decididas = (Y.estaduais && Y.estaduais.copasDecididas) || [];
  return (
    <>
      <h2>Copas estaduais de 2027</h2>
      <p>Dão vaga na Série D ou na Copa do Brasil de 2028. A Copa Grão-Pará e a Copa Alagoas correm junto com o estadual e acabam em março e abril; as outras vão de julho a dezembro. Na ordem em que terminam; "~" é a data da final de 2026, enquanto a federação não publica a de 2027. Enquanto não terminam, o campeão é sorteado por igual entre os clubes do estado fora das Séries A a C de 2027 e um de fora da lista (a 2ª divisão do estado, por exemplo). "Cada": a chance de título de cada clube do sorteio; CB é a Copa do Brasil. Toque numa copa para ver a chance de cada clube de ficar com a vaga.</p>
      <div className="rolagem"><table className="projecao">
        <thead><tr><th className="clube">Copa</th><th className="clube">Vale em 2028</th><th className="col-chance" title="Chance de título de cada clube do sorteio (os da lista e um de fora)">Cada</th><th>Termina</th></tr></thead>
        <tbody>{L.map(c => (
          <tr key={c.uf + c.nome} className="clicavel" onClick={() => setUf && setUf(c.uf)}><th scope="row" className="clube"><span className="nome-clube"><span className="n">{c.nome}</span><span className="uf">{c.uf}</span></span></th>
            <td className="clube pequeno">{valeDaCopa(c, true)}</td><td>{pct(100 / (c.clubes + 1))}%</td><td className="pequeno apagado">{fimDaCopa(c)}</td></tr>))}</tbody>
      </table></div>
      {decididas.length > 0 && <p className="estado">Já decididas em 2027 (o resultado entra direto na vaga): {decididas.join(', ')}.</p>}
    </>
  );
}
const ABAS_2028 = [['series', 'Séries'], ['estados', 'Estados'], ['estaduais', 'Estaduais 2027'], ['copas', 'Copas'], ['ranking', 'Ranking']];
const Y = PUBLICADA.ano2028;
const VIA_D = [['caiu', 'cai da Série C'], ['estadual', 'vaga do estado'], ['fase3', '3ª fase da Série D de 2027'], ['ranking', 'ranking da CBF']];
const viaPrincipal = (x, vias) => vias.reduce((m, v) => (x[v[0]] > x[m[0]] ? v : m))[1];
const NOME_UF = { AC: 'Acre', AL: 'Alagoas', AM: 'Amazonas', AP: 'Amapá', BA: 'Bahia', CE: 'Ceará', DF: 'Distrito Federal', ES: 'Espírito Santo', GO: 'Goiás', MA: 'Maranhão', MG: 'Minas Gerais', MS: 'Mato Grosso do Sul', MT: 'Mato Grosso', PA: 'Pará', PB: 'Paraíba', PE: 'Pernambuco', PI: 'Piauí', PR: 'Paraná', RJ: 'Rio de Janeiro', RN: 'Rio Grande do Norte', RO: 'Rondônia', RR: 'Roraima', RS: 'Rio Grande do Sul', SC: 'Santa Catarina', SE: 'Sergipe', SP: 'São Paulo', TO: 'Tocantins' };
const ufDe = t => ENTRADAS.clubes[t]?.uf || null;
// Filtro por estado da área 2028: '' mostra todos.
const doEstado = (uf, x) => !uf || (x.uf || ufDe(x.time)) === uf;
const serieD28 = (t, uf) => Y.serieD.find(x => x.time === t && (!uf || x.uf === uf));
// Chance de o clube ganhar a vaga da Série D de 2028 pelo estadual (a classificação do Paulistão
// e a Copa Paulista), sem contar subir da Série D, a 3ª fase dela nem o ranking: a tabela do
// Paulistão mostra (pedido do dono, 05/12). Clube das Séries A a C de 2027 não disputa a vaga
// do estado: null.
export const vagaPeloEstadual2028 = t => (['A', 'B', 'C'].includes(ENTRADAS.clubes[t]?.serie) ? null : serieD28(t, ENTRADAS.clubes[t]?.uf)?.estadual ?? 0);

// As 96 vagas da Série D de 2028 por caminho, quem se classifica duas vezes (estado e 3ª fase:
// a vaga da 3ª fase sobra e vai para o ranking) e a linha de corte do ranking.
function VagasD({ favorito, uf = '' }) {
  const V = Y.serieDVagas, [todasDuplas, verDuplas] = useState(false), [todaFila, verFila] = useState(false), o = useOrdem();
  if (!V) return null;
  const faixa = x => (x.p10 === x.p90 ? `${x.p10}` : `${x.p10} a ${x.p90}`);
  const duplas = Y.serieD.filter(x => x.dupla >= 5 && doEstado(uf, x)).sort((a, b) => b.dupla - a.dupla);
  // a fila do ranking na ordem do ranking, com três linhas de corte (a da temporada do meio e as
  // de 1 em cada 10 temporadas acima e abaixo); sem "ver todos", 8 clubes além de cada ponta.
  // Ordenada por outra coluna, a fila perde as linhas de corte e mostra os 24 primeiros.
  const corte = V.corte.p50, F0 = (V.filaRanking || []).filter(x => doEstado(uf, x)).map(x => ({ ...x, estado: x.estado ?? x.outro, fase3: x.fase3 ?? 0 }));
  const F = o.aplicar(F0, id => (id === 'clube' ? x => x.time : ['pts', 'acima', 'estado', 'fase3', 'ranking', 'fora'].includes(id) ? x => x[id] : null)), ordenada = !!o.ordem;
  const onde = c => { const i = F0.findIndex(x => x.pts < c); return i < 0 ? F0.length : i; };
  const LINHAS_CORTE = [[V.corte.p90, `linha de corte alta: ${V.corte.p90} pontos (em 1 de cada 10 temporadas, fica acima)`, true], [corte, `linha de corte, na temporada do meio: ${corte} pontos`, false], [V.corte.p10, `linha de corte baixa: ${V.corte.p10} pontos (em 1 de cada 10 temporadas, fica abaixo)`, true]].filter((x, j, L) => j === 1 || x[0] !== corte).map(([c, txt, ponta]) => ({ i: onde(c), txt, ponta }));
  const ini = uf || todaFila || ordenada ? 0 : Math.max(0, LINHAS_CORTE[0].i - 8), fim = uf || todaFila ? F.length : ordenada ? Math.min(F.length, 24) : Math.min(F.length, LINHAS_CORTE[LINHAS_CORTE.length - 1].i + 8);
  const cortesEm = i => (ordenada ? [] : LINHAS_CORTE.filter(x => x.i === i).map(x => <tr key={'corte' + x.txt} className={`linha-corte${x.ponta ? ' ponta' : ''}`}><td colSpan={7}>{x.txt}</td></tr>));
  const foraDaLista = (Y.estados || []).filter(e => e.foraD > 0.005).sort((a, b) => b.foraD - a.foraD);
  return (
    <div className="cartoes">
      <div className="cartao">
        <h3>Como as 96 vagas se dividem</h3>
        <table className="pecas"><tbody>
          {[['caem da Série C', V.caiu], ['vagas dos estados', V.estadual], ...(V.fora && V.fora.media > 0 ? [['dessas, de um clube de fora da lista', V.fora, true]] : []), ['3ª fase da Série D de 2027, sem subir', V.fase3], ['ranking da CBF', V.ranking]].map(([r, x, sub]) => <tr key={r}><th scope="row" className="clube" style={{ fontWeight: sub ? 400 : 500, paddingLeft: sub ? '1.2em' : undefined }}>{r}</th><td>{num1(x.media)}</td><td className="apagado pequeno">{faixa(x)}</td></tr>)}
          {V.semDono > 0.005 && <tr><th scope="row" className="clube" style={{ fontWeight: 500 }}>sem dono nos dados</th><td>{num1(V.semDono)}</td><td /></tr>}
        </tbody></table>
        <p className="pequeno apagado" style={{ margin: '6px 0 0' }}>Média das temporadas sorteadas e, ao lado, a faixa de 8 em cada 10. Na ordem do regulamento: quem já entrou por um caminho não ocupa a vaga de outro.</p>
        {foraDaLista.length > 0 && <p className="pequeno apagado" style={{ margin: '6px 0 0' }}>Clube de fora da lista: em seis estados um lugar da fila da federação vem de uma copa estadual ({foraDaLista.map(e => `${NOME_UF[e.uf]} ${num2(e.foraD)}`).join(', ')}). A copa de 2027 é sorteada por igual entre os clubes do estado fora das Séries A a C e mais um que não está na lista (um da 2ª divisão, como o Gramadense, campeão da Copa FGF de 2026). Quando ele ganha, a vaga é do estado e tem dono; só não tem nome.</p>}
      </div>
      <div className="cartao">
        <h3>Classificados duas vezes</h3>
        <div className="metricas"><div className="metrica"><b>{num1(V.dupla.media)}</b><span>por temporada ({faixa(V.dupla)})</span></div><div className="metrica"><b>{corte}</b><span>pontos: linha de corte do ranking{V.corte.p10 !== V.corte.p90 ? ` (${V.corte.p10} a ${V.corte.p90})` : ''}</span></div></div>
        <p className="pequeno apagado">Clube que ganha a vaga do estado e também chega à 3ª fase da Série D de 2027 sem subir: a vaga da 3ª fase não é usada e sobra para o ranking. É por isso que o ranking fica com umas {Math.round(V.ranking.media)} vagas, e não 4.</p>
        {duplas.length > 0 && <Barras linhas={(todasDuplas ? duplas : duplas.slice(0, 12)).map(x => [x.time, x.dupla, 'neutro', <Nome t={x.time} uf={x.uf} />])} />}
        {duplas.length > 12 && <button type="button" className="ver-mais" onClick={() => verDuplas(v => !v)}>{todasDuplas ? 'Mostrar só os 12 primeiros' : `Ver todos os ${duplas.length} (com 5% ou mais)`}</button>}
      </div>
      {F.length > 0 && (
        <div className="cartao">
          <h3>A fila do ranking da CBF</h3>
          <p className="pequeno apagado">Na ordem do ranking de 2028 (pontos médios das temporadas sorteadas). Os pontos somam 5 vezes os de 2027 a 4, 3, 2 e 1 vez os de 2026 a 2023. Em cada temporada a vaga do ranking desce por essa ordem, pulando quem está nas Séries A a C de 2028 ou já entrou na Série D por outra vaga — a do estado (Est., com quem cai da Série C) ou a da 3ª fase da Série D de 2027 sem subir (3ª f.): por isso clubes bem acima da linha de corte quase nunca precisam dele. A linha de corte são os pontos do último que entra pelo ranking; muda de temporada para temporada ({V.corte.p10} a {V.corte.p90} em 8 de cada 10), e a fila mostra as três. Empate exato é sorteado (o critério da CBF não foi achado). {DICA_ORDEM}</p>
          <div className="rolagem"><table className="projecao">
            <thead>
              <tr><th className="sem-regua clube" /><th className="sem-regua col-pts" /><th className="sem-regua col-chance" /><th colSpan={3} className="grupo-col col-chance3">na Série D, pela vaga</th><th className="sem-regua col-chance" /></tr>
              <tr><ThOrd id="clube" o={o} dir={1} className="clube">Clube</ThOrd><ThOrd id="pts" o={o} className="col-pts">Pontos</ThOrd><ThOrd id="acima" o={o} className="col-chance" title="Nas Séries A, B ou C de 2028">A a C</ThOrd><ThOrd id="estado" o={o} className="col-chance" title="Série D pela vaga do estado (ou caindo da Série C)">Est.</ThOrd><ThOrd id="fase3" o={o} className="col-chance" title="Série D pela 3ª fase da Série D de 2027, sem subir">3ª f.</ThOrd><ThOrd id="ranking" o={o} className="col-chance" title="Série D pelo ranking da CBF">Rank.</ThOrd><ThOrd id="fora" o={o} className="col-chance" title="Fica fora da Série D de 2028">Fora</ThOrd></tr>
            </thead>
            <tbody>{F.slice(ini, fim).flatMap((x, j) => {
              const cel = (v, tom) => (v >= 0.5 ? <Chance v={v} tom={tom} /> : <td className="apagado">·</td>);
              const linha = <tr key={x.time + x.uf} className={x.time === favorito ? 'favorito' : ''}><th scope="row" className="clube"><Nome t={x.time} uf={x.uf} /></th><td className="pts" title={`${x.ptsP[0]} a ${x.ptsP[1]} em 8 de cada 10 temporadas`}>{x.pts}</td>
                {cel(x.acima, 'bom')}{cel(x.estado, 'neutro')}{cel(x.fase3, 'neutro')}{cel(x.ranking, 'neutro')}{cel(x.fora, 'ruim')}</tr>;
              return [...cortesEm(ini + j), linha];
            })}{fim === F.length && cortesEm(F.length)}</tbody>
          </table></div>
          {ordenada && <p className="pequeno apagado" style={{ margin: '6px 0 0' }}>Fora da ordem do ranking, a tabela não mostra as linhas de corte.</p>}
          {!uf && F.length > fim - ini && <button type="button" className="ver-mais" onClick={() => verFila(v => !v)}>{todaFila ? (ordenada ? 'Mostrar só os 24 primeiros' : 'Mostrar só perto da linha de corte') : `Ver a fila inteira (${F.length} clubes)`}</button>}
        </div>
      )}
    </div>
  );
}
// um aberto por vez em cada lista
const useAberto = (inicial = null) => { const [aberto, setAberto] = useState(inicial); return [aberto, k => setAberto(a => (a === k ? null : k))]; };
const DICA_DETALHE = 'Toque numa linha para abrir o detalhe.';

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
// Uma linha de lista (nome, chance e barra) que abre o detalhe do clube embaixo dela.
function Linha28({ nome, uf, de, p, tom, favorito, aberta, onAbrir, children }) {
  return (
    <div className={`serie28${nome === favorito ? ' fav' : ''}${aberta ? ' aberta' : ''}`}>
      <button type="button" className="linha" aria-expanded={aberta} onClick={onAbrir}>
        <span className="quem"><span className="nome"><Nome t={nome} uf={uf} /></span> <span className="de">{de}</span></span>
        <span className="p">{pct(p)}%</span>
        <span className="trilho"><i className={tom} style={{ width: `${p}%` }} /></span>
      </button>
      {aberta && <div className="detalhe">{children}</div>}
    </div>
  );
}
// Uma linha de tabela que abre o detalhe embaixo dela; o nome é o botão.
function LinhaQueAbre({ aberta, onAbrir, className = '', colunas, nome, celulas, antes = null, children }) {
  return (
    <>
      <tr className={`abre ${className}${aberta ? ' aberta' : ''}`} onClick={onAbrir}>
        {antes}
        <th scope="row" className="clube"><button type="button" className="abre-nome" aria-expanded={aberta}>{nome}</button></th>
        {celulas}
      </tr>
      {aberta && <tr className="detalhe"><td colSpan={colunas}>{children}</td></tr>}
    </>
  );
}

// Detalhe de um clube nas séries de 2028: a chance em cada série, por qual caminho e onde ele
// deve terminar a liga de 2027.
function DetalheSeries({ t }) {
  const c = C2028.clubes[t], d = serieD28(t, ufDe(t)), comp = c && COMPETICOES.find(x => x.id === c.de), l = c && linhaDe(c.de, t);
  const series = [...'ABC'].map(s => [`Série ${s}`, c ? c[s] : 0, s === c?.de ? 'neutro' : s < (c?.de || 'Z') ? '' : 'ruim']).filter(x => x[1] >= 0.05);
  if (d) series.push(['Série D', d.p, c && c.de < 'D' ? 'ruim' : 'neutro']);
  const fora = 100 - series.reduce((a, x) => a + x[1], 0);
  return (
    <>
      <h4>Onde o {t} joga em 2028</h4>
      <Barras linhas={[...series, ...(fora >= 0.5 ? [['sem série nacional', fora, 'neutro']] : [])]} />
      {c && c.caminhos.length > series.length && <><h4>Por qual caminho</h4><Barras linhas={c.caminhos.map(([r, v]) => [r, v, r.startsWith('cai') ? 'ruim' : r.startsWith('permanece') || r.startsWith('não sobe') ? 'neutro' : ''])} /></>}
      {d && <><h4>Como entra na Série D</h4><Barras linhas={VIA_D.map(([k, r]) => [r, d[k], 'neutro']).filter(x => x[1] >= 0.05)} />{(d.dupla >= 0.5 || d.ranking > 0) && <p className="pequeno apagado">{d.dupla >= 0.5 ? `Classifica-se duas vezes (estado e 3ª fase) em ${pct(d.dupla)}% das temporadas. ` : ''}{d.ranking > 0 ? `No ranking de 2028: ${d.rncP[0] === d.rncP[1] ? d.rnc : `${d.rncP[0]} a ${d.rncP[1]}`} pontos; a linha de corte fica em ${Y.serieDVagas?.corte.p50 ?? '?'}.` : ''}</p>}</>}
      {comp && l && comp.tipo === 'liga' && !comp.grupos && (
        <>
          <h4>Posição na {comp.nome} de 2027</h4>
          <Posicoes comp={comp} linha={l} />
          <p className="pequeno apagado">{num1(l.pts)} pontos esperados; de {l.p10} a {l.p90} em 8 de cada 10 temporadas.</p>
        </>
      )}
    </>
  );
}

function Series28({ favorito, inicial, abertoInicial, uf = '' }) {
  const [serie, setSerie] = useState(inicial || 'A'), [aberto, abrir] = useAberto(abertoInicial);
  // quem tem menos de 1% de chance na série fica fora da lista (são dezenas de clubes da Série D na lista da C)
  const todos = C2028.series[serie].filter(t => doEstado(uf, { time: t })), lista = todos.filter(t => C2028.clubes[t][serie] >= 1), esperados = C2028.esperado[serie];
  const d = Y.serieD.filter(x => x.p >= 1 && doEstado(uf, x));
  return (
    <>
      <div className="ferramentas"><Troca rotulo="Série de 2028" valor={serie} onChange={setSerie} opcoes={[...'ABCD'].map(s => [s, `Série ${s}`])} /></div>
      <h2>Série {serie} de 2028: {C2028.tamanho[serie]} vagas</h2>
      {serie !== 'D' ? (
        <>
          <p>Nenhuma vaga está garantida por pontos antes de a bola rolar. A lista mostra a chance de cada clube estar na Série {serie} em 2028 e por qual caminho. {DICA_DETALHE}
            {serie === 'C' && ' Seis das 28 vagas são de quem subir da Série D de 2027, cuja lista de clubes ainda é projetada.'}</p>
          <div>{lista.map(t => { const c = C2028.clubes[t], tom = TOM_CAMINHO(c.de, serie); return (
            <Linha28 key={t} nome={t} favorito={favorito} p={c[serie]} tom={tom} de={tom === 'fica' ? 'permanece' : tom === 'sobe' ? `sobe da Série ${c.de}` : `cai da Série ${c.de}`} aberta={aberto === t} onAbrir={() => abrir(t)}>{aberto === t && <DetalheSeries t={t} />}</Linha28>
          ); })}</div>
          {todos.length > lista.length && <p className="pequeno apagado">Mais {todos.length - lista.length} clubes têm menos de 1% de chance e não aparecem.</p>}
          <p className="estado">Soma das chances: {num1(esperados)} clubes. Premissa: valem para 2028 as regras de acesso e descenso de 2027; o regulamento de 2028 não existe ainda.</p>
        </>
      ) : (
        <>
          <p>As 96 vagas, na ordem do regulamento de 2027: os dois que caem da Série C, 64 vagas das federações pela classificação dos estaduais, quem chegou à 3ª fase da Série D de 2027 sem subir e, para completar, os mais bem colocados no ranking da CBF. Ao lado de cada clube, o caminho mais provável. {DICA_DETALHE}</p>
          <VagasD favorito={favorito} uf={uf} />
          <Corte itens={d} limite={60}>{L => <div>{L.map(x => { const k = `${x.time}|${x.uf}`; return (
            <Linha28 key={k} nome={x.time} uf={x.uf} favorito={favorito} p={x.p} tom={x.caiu > 50 ? 'cai' : 'fica'} de={viaPrincipal(x, VIA_D)} aberta={aberto === k} onAbrir={() => abrir(k)}>
              {aberto === k && (C2028.clubes[x.time] && ufDe(x.time) === x.uf ? <DetalheSeries t={x.time} /> : <><h4>Como o {x.time} entra na Série D de 2028</h4><Barras linhas={[...VIA_D.map(([v, r]) => [r, x[v], 'neutro']).filter(y => y[1] >= 0.05), ['não joga a Série D', 100 - x.p, 'ruim']].filter(y => y[1] >= 0.05)} /><p className="pequeno apagado">Clube fora das quatro séries de 2027: a vaga depende do estadual, da copa estadual e do ranking.{x.rnc ? ` No ranking de 2028: ${x.rncP[0] === x.rncP[1] ? x.rnc : `${x.rncP[0]} a ${x.rncP[1]}`} pontos; a linha de corte fica em ${Y.serieDVagas?.corte.p50 ?? '?'}.` : ''}</p></>)}
            </Linha28>
          ); })}</div>}</Corte>
          {Y.serieD.filter(x => doEstado(uf, x)).length > d.length && <p className="pequeno apagado">Mais {Y.serieD.filter(x => doEstado(uf, x)).length - d.length} clubes têm menos de 1% de chance e não aparecem.</p>}
          <p className="estado">Soma das chances: {num1(Y.serieD.reduce((a, x) => a + x.p, 0) / 100)} clubes da lista{Y.foraDaLista ? `, mais ${num1(Y.foraDaLista.serieD)} vaga de um clube de fora da lista (campeão de copa estadual sorteada)` : ''}{Y.semDono.serieD > 0.005 ? ` e ${num1(Y.semDono.serieD)} sem dono nos dados` : ''}. As vagas das federações saem da classificação sorteada de cada estadual de 2027 (ou do resultado, onde já entrou); em São Paulo vale o Paulistão simulado.</p>
        </>
      )}
    </>
  );
}

// Detalhe de um estado: em quantas temporadas ele tem cada número de clubes em cada série, e
// a chance de cada clube dele.
function DetalheEstado({ e }) {
  const clubes = [...Object.keys(C2028.clubes).filter(t => ufDe(t) === e.uf).map(t => ({ t, ...C2028.clubes[t], D: serieD28(t, e.uf)?.p ?? C2028.clubes[t].D })),
    ...Y.serieD.filter(x => x.uf === e.uf && !(C2028.clubes[x.time] && ufDe(x.time) === e.uf)).map(x => ({ t: x.time, A: 0, B: 0, C: 0, D: x.p }))]
    .filter(x => x.A + x.B + x.C + x.D >= 1).sort((a, b) => b.A - a.A || b.B - a.B || b.C - a.C || b.D - a.D);
  return (
    <>
      <h4>{NOME_UF[e.uf]}: quantos clubes em cada série de 2028</h4>
      <div className="cartoes estreitos">
        {[...'ABCD', ...(e.dist.T ? ['T'] : [])].map(s => { const d = e.dist[s], hoje = s === 'T' ? [...'ABCD'].reduce((a, k) => a + e.em2027[k], 0) : e.em2027[s], media = s === 'T' ? e.A + e.B + e.C + e.D : e[s]; return (
          <div className="cartao" key={s}>
            <h3>{s === 'T' ? 'Total (A a D)' : `Série ${s}`}</h3>
            {d.p.length === 1 ? <p className="pequeno" style={{ margin: 0 }}>{d.de === 0 ? 'Nenhum clube' : `${d.de} ${d.de === 1 ? 'clube' : 'clubes'}`} em todas as temporadas sorteadas.</p>
              : <Barras linhas={d.p.map((v, i) => [`${d.de + i} ${d.de + i === 1 ? 'clube' : 'clubes'}`, v, s === 'D' || d.de + i === hoje ? 'neutro' : d.de + i > hoje ? '' : 'ruim']).filter(x => x[1] >= 0.5)} />}
            <p className="pequeno apagado" style={{ margin: '6px 0 0' }}>Em 2027 {hoje === 1 ? 'é' : 'são'} {hoje}; a média das temporadas é {num1(media)}.{s === 'T' ? ' Conta as vagas da Série D ainda sem dono nos dados.' : ''}{d.p.some(v => v < 0.5) ? ' Números com menos de 0,5% de chance ficam fora.' : ''}</p>
          </div>
        ); })}
      </div>
      {clubes.length > 0 && (
        <>
          <h4>Os clubes do estado e a chance em cada série</h4>
          <div className="rolagem"><table className="projecao">
            <thead><tr><th className="clube">Clube</th>{[...'ABCD'].map(s => <th key={s} className="col-chance">{s}</th>)}</tr></thead>
            <tbody>{clubes.slice(0, 30).map(x => <tr key={x.t}><th scope="row" className="clube"><span className="nome-clube"><Escudo t={x.t} key={x.t} /><span className="n">{x.t}</span></span></th>{[...'ABCD'].map(s => (x[s] > 0 ? <Chance key={s} v={x[s]} tom={s === 'A' ? 'bom' : 'neutro'} /> : <td key={s} className="apagado">·</td>))}</tr>)}</tbody>
          </table></div>
          {clubes.length > 30 && <p className="pequeno apagado">Mais {clubes.length - 30} clubes com pelo menos 1% de chance em alguma série.</p>}
        </>
      )}
      <CopasDoEstado uf={e.uf} compacto />
      {e.foraD > 0.005 && <p className="pequeno apagado">Outro clube de {NOME_UF[e.uf]}, de fora da lista: {pct(e.foraD * 100)}% de chance de ficar com uma vaga do estado na Série D, ganhando a copa estadual sorteada.</p>}
      {e.semDonoD > 0.005 && <p className="pequeno apagado">A Série D conta {num1(e.semDonoD)} vaga do estado sem dono nos dados.</p>}
    </>
  );
}

// ------------------------------------------------------------------ Estaduais de 2027
// A classificação de cada estadual de 2027 nas temporadas sorteadas (eval/estaduais_retro.mjs):
// sem estado escolhido, o favorito de cada um; com estado, a tabela com chance de título, de
// ficar entre os quatro, a posição de cada temporada (barra por posição, com o número ao passar
// o mouse) e a vaga de 2028 que sai do estadual.
const COMO_ESTADUAL = { sorteado: 'sorteado pela classificação de 2026 e pela série de 2027', simulado: 'simulado jogo a jogo', resultado: 'resultado de 2027', parcial: 'classificação parcial de 2027' };
function PosicoesCelula({ d }) {
  const max = Math.max(...d, 1e-9), { foco, eventos } = usePosicaoSob(d.length);
  return (
    <td className="col-posicoes">
      <div className="pos-celula">
        <div className="posicoes mini" {...eventos}>{d.map((v, i) => <i key={i} className={`${i === 0 ? 'bom' : ''}${foco === i + 1 ? ' foco' : ''}`} style={{ height: `${Math.max(4, (v / max) * 100)}%` }} title={`${i + 1}º: ${pct(v)}%`} />)}</div>
        <span className={`mp-num${foco ? ' lendo' : ''}`}>{foco ? <>{foco}º <b>{pct(d[foco - 1])}%</b></> : ''}</span>
      </div>
    </td>
  );
}
function Estaduais28({ uf = '', setUf, favorito }) {
  const L = Y.estaduais2027 || [], D = (Y.estaduais && Y.estaduais.datas) || {};
  const via = (lista, t) => { const x = (lista || []).find(y => y.time === t); return x ? x.estadual : 0; };
  if (!L.length) return <p>Sem a classificação dos estaduais nesta projeção.</p>;
  const fim = u => (D[u] && D[u].estadual ? `${D[u].teto ? 'até ' : ''}${ddmmaa(D[u].estadual)}` : 'a publicar');
  if (!uf) {
    const linhas = [...L].sort((a, b) => NOME_UF[a.uf].localeCompare(NOME_UF[b.uf], 'pt-BR'));
    return (
      <>
        <h2>Estaduais de 2027: quem é favorito</h2>
        <p>A chance de título de cada estadual de 2027, nas temporadas sorteadas. Escolha um estado (aqui ou no seletor acima) para ver a tabela inteira.</p>
        <div className="rolagem"><table className="projecao">
          <thead><tr><th className="clube">Estado</th><th className="clube">Favorito</th><th className="col-chance">Título</th><th className="clube">Segundo</th><th className="col-chance">Título</th><th>Termina</th></tr></thead>
          <tbody>{linhas.map(e => { const [a, b] = [...e.clubes].sort((x, y) => y.campeao - x.campeao);
            return (<tr key={e.uf} className="clicavel" onClick={() => setUf && setUf(e.uf)}><th scope="row" className="clube">{NOME_UF[e.uf]}</th>
              <td className="clube"><span className={`nome-clube${a.time === favorito ? ' favorito' : ''}`}><Escudo t={a.time} key={a.time} /><span className="n">{a.time}</span></span></td><Chance v={a.campeao} />
              <td className="clube">{b ? <span className="nome-clube"><Escudo t={b.time} key={b.time} /><span className="n">{b.time}</span></span> : '·'}</td>{b ? <Chance v={b.campeao} tom="neutro" /> : <td>·</td>}
              <td className="pequeno apagado">{fim(e.uf)}</td></tr>); })}</tbody>
        </table></div>
        <p className="estado">Fora de {ufsSimuladas().map(u => NOME_UF[u]).join(', ').replace(/, ([^,]*)$/, ' e $1')}, a classificação é sorteada: a posição de cada clube no estadual de 2026 e a série dele em 2027, mais o acaso, medido nos estaduais de 2025 e 2026; o campeão de 2026 repete tanto quanto repetiu de 2022 a 2026 (64% nos estados com clube da Série A, 39% nos outros). Esses vêm do estadual simulado jogo a jogo ({ufsSimuladas().map(nomeDoEstadualSimulado).join(', ').replace(/, ([^,]*)$/, ' e $1')}).</p>
        <CopasEstaduais27 setUf={setUf} />
      </>
    );
  }
  const e = L.find(x => x.uf === uf);
  if (!e) return null;
  return (
    <>
      <h2>Estadual de {NOME_UF[uf]} de 2027</h2>
      <p>{e.como === 'sorteado' ? 'Classificação sorteada a cada temporada: a posição no estadual de 2026 e a série de 2027, mais o acaso medido nos estaduais de 2025 e 2026.' : e.como === 'simulado' ? `O ${nomeDoEstadualSimulado(uf)} é simulado jogo a jogo; esta é a classificação geral de cada temporada.` : `Com ${COMO_ESTADUAL[e.como]}: a ordem é a que entrou nos dados.`} Termina: {fim(uf)}.</p>
      <div className="rolagem"><table className="projecao">
        <thead><tr><th className="clube">Clube</th><th className="col-chance" title="Campeão estadual de 2027">Título</th><th className="col-chance" title="Termina entre os quatro primeiros">Top 4</th><th title="Chance de cada posição; passe o mouse ou o dedo">Posição</th><th className="col-chance" title="Vaga na Copa do Brasil de 2028 pelo estadual">CB 28</th><th className="col-chance" title="Vaga na Série D de 2028 pelo estadual">D 28</th></tr></thead>
        <tbody>{e.clubes.map(c => (
          <tr key={c.time}><th scope="row" className="clube"><span className={`nome-clube${c.time === favorito ? ' favorito' : ''}`}><Escudo t={c.time} key={c.time} /><span className="n">{c.time}</span>{c.serie27 && <span className="uf" title={`Série ${c.serie27} em 2027`}>{c.serie27}</span>}</span></th>
            <Chance v={c.campeao} /><Chance v={c.top4} tom="neutro" /><PosicoesCelula d={c.dist} />
            {via(Y.copaDoBrasil, c.time) > 0 ? <Chance v={via(Y.copaDoBrasil, c.time)} tom="neutro" /> : <td className="apagado">·</td>}
            {via(Y.serieD, c.time) > 0 ? <Chance v={via(Y.serieD, c.time)} tom="neutro" /> : <td className="apagado">·</td>}</tr>))}</tbody>
      </table></div>
      <p className="pequeno apagado">Na ordem da posição média. A letra ao lado do nome é a série de 2027. CB 28 e D 28: a chance de a vaga de 2028 vir pelo estadual (o clube da Série A de 2028 não precisa dela). {e.como === 'sorteado' ? 'Teste contra 2026, em dez estados com a tabela de 2025: a ordem sorteada acerta como o atalho da vaga (correlação 0,63) e o campeão real tinha, em média, 28% de chance.' : ''}</p>
      <CopasDoEstado uf={uf} favorito={favorito} />
    </>
  );
}

function Estados28({ abertoInicial, uf = '' }) {
  const o = useOrdem(), [aberto, abrir] = useAberto(abertoInicial);
  const total = e => e.A + e.B + e.C + e.D, total27 = e => [...'ABCD'].reduce((a, s) => a + e.em2027[s], 0);
  const base = [...Y.estados].filter(e => !uf || e.uf === uf).sort((a, b) => total(b) - total(a));
  const linhas = o.aplicar(base, id => (id === 'uf' ? e => e.uf : id === 'total' ? total : 'ABCD'.includes(id) ? e => e[id] : null));
  return (
    <>
      <h2>Clubes de cada estado em 2028</h2>
      <p>Quantos clubes cada estado deve ter em cada série, na média das temporadas sorteadas, e no total das quatro. Entre parênteses, quantos tem em 2027. Toque num estado para ver a chance de cada número de clubes.</p>
      <div className="rolagem">
        <table>
          <thead><tr><ThOrd id="uf" o={o} dir={1} className="clube">Est.</ThOrd>{[...'ABCD'].map(s => <ThOrd key={s} id={s} o={o}>Série {s}</ThOrd>)}<ThOrd id="total" o={o} className="col-total" title="Séries A a D">Total</ThOrd></tr></thead>
          <tbody>{linhas.map(e => (
            <LinhaQueAbre key={e.uf} aberta={aberto === e.uf} onAbrir={() => abrir(e.uf)} colunas={6} nome={e.uf}
              celulas={<>{[...'ABCD'].map(s => <td key={s}>{num1(e[s])} <span className="apagado pequeno">({e.em2027[s]})</span></td>)}<td className="col-total"><strong>{num1(total(e))}</strong> <span className="apagado pequeno">({total27(e)})</span></td></>}>
              {aberto === e.uf && <DetalheEstado e={e} />}
            </LinhaQueAbre>
          ))}</tbody>
        </table>
      </div>
      <p className="estado">A Série D de cada estado é quase toda cota fixa da federação (64 das 96 vagas); o que varia é quem cai da Série C, quem sobe, quem entra pelo ranking e, enquanto o estadual de 2027 não acaba, quem fica com a vaga da federação: a classificação é sorteada a cada temporada pela de 2026 e pela série de cada clube em 2027. As cotas são as de 2027. {DICA_ORDEM}</p>
      {Y.estaduais && Y.estaduais.repetem2026.length < 26 && <p className="estado">Estaduais de 2027 nos dados{Y.estaduais.atualizadoEm ? ` (até ${Y.estaduais.atualizadoEm.split('-').reverse().join('/')})` : ''}: {[Y.estaduais.encerrados.length ? `encerrados ${Y.estaduais.encerrados.join(', ')}` : null, (Y.estaduais.emAndamento || []).length ? `com classificação parcial ${Y.estaduais.emAndamento.join(', ')}` : null, Y.estaduais.participantes.length ? `só com a lista de participantes ${Y.estaduais.participantes.join(', ')}` : null].filter(Boolean).join('; ')}.</p>}
      <FimDosEstaduais uf={uf} />
    </>
  );
}

// Detalhe de um clube nas copas de 2028: as duas continentais (e por onde vem a vaga na
// Libertadores) e a Copa do Brasil.
function DetalheCopas({ t, uf }) {
  const lib = Y.libertadores.find(x => x.time === t), sula = Y.sulAmericana.find(x => x.time === t), cb = Y.copaDoBrasil.find(x => x.time === t && (!uf || x.uf === uf));
  const nenhuma = 100 - (lib?.p || 0) - (sula?.p || 0), a = linhaDe('A', t), comp = COMPETICOES.find(x => x.id === 'A');
  return (
    <>
      {(lib || sula) && (
        <>
          <h4>Copas continentais de 2028</h4>
          <Barras linhas={[['Libertadores, nos grupos', lib?.grupos || 0, ''], ['Libertadores, fase preliminar', lib?.pre || 0, ''], ['Sul-Americana', sula?.p || 0, 'neutro'], ['nenhuma das duas', nenhuma, 'ruim']].filter(x => x[1] >= 0.05)} />
        </>
      )}
      {lib && (
        <>
          <h4>Por onde vem a vaga na Libertadores</h4>
          <Barras linhas={[['pela posição no Brasileiro de 2027', lib.via.brasileiro, ''], ['campeão ou vice da Copa do Brasil de 2027', lib.via.copa, ''], ['campeão da Libertadores ou da Sul-Americana de 2027', lib.via.titulo, '']].filter(x => x[1] >= 0.05)} />
        </>
      )}
      {cb && (
        <>
          <h4>Copa do Brasil de 2028</h4>
          <Barras linhas={[['pela Série A de 2028', cb.serieA, ''], ['como campeão (regional, Série C ou Série D)', cb.campeao, ''], ['pela vaga do estado', cb.estadual, 'neutro'], ['não joga', 100 - cb.p, 'ruim']].filter(x => x[1] >= 0.05)} />
          {cb.estadual >= 0.05 && <p className="pequeno apagado">Vindo do estado, pula a 1ª fase em {pct(cb.fase2)}% das temporadas; no resto, começa nela.</p>}
        </>
      )}
      {a && (lib || sula) && <><h4>Posição no Brasileiro de 2027</h4><Posicoes comp={comp} linha={a} /></>}
    </>
  );
}

function Copas28({ favorito, inicial, abertoInicial, uf = '' }) {
  const [copa, setCopa] = useState(inicial || 'lib'), cb = Y.copaDoBrasil.filter(x => x.p >= 1 && doEstado(uf, x)), [aberto, abrir] = useAberto(abertoInicial);
  const oL = useOrdem(), oC = useOrdem();
  const lib = oL.aplicar(Y.libertadores.filter(x => x.p >= 1 && doEstado(uf, x)), id => (id === 'clube' ? x => x.time : ['p', 'grupos', 'pre'].includes(id) ? x => x[id] : null));
  const cbOrd = oC.aplicar(cb, id => (id === 'clube' ? x => x.time : ['p', 'serieA', 'campeao', 'estadual', 'fase2'].includes(id) ? x => x[id] : null));
  const fav = t => (t === favorito ? 'favorito' : '');
  return (
    <>
      <div className="ferramentas"><Troca rotulo="Copa de 2028" valor={copa} onChange={setCopa} opcoes={[['lib', 'Libertadores'], ['sula', 'Sul-Americana'], ['cb', 'Copa do Brasil']]} /></div>
      {copa === 'lib' && (
        <>
          <h2>Brasileiros na Libertadores de 2028</h2>
          <p>Vão aos grupos o campeão da Copa do Brasil e os quatro primeiros do Brasileiro; o 5º do Brasileiro e o vice da Copa do Brasil jogam a fase preliminar. Campeão brasileiro da Libertadores ou da Sul-Americana de 2027 abre uma vaga a mais. Quem já tem vaga passa a sua adiante. {DICA_DETALHE}</p>
          <div className="rolagem"><table className="projecao">
            <thead><tr><ThOrd id="clube" o={oL} dir={1} className="clube">Clube</ThOrd><ThOrd id="p" o={oL} className="col-chance">Vai</ThOrd><ThOrd id="grupos" o={oL} className="col-chance">Grupos</ThOrd><ThOrd id="pre" o={oL} className="col-chance">Pré</ThOrd></tr></thead>
            <tbody>{lib.map(x => (
              <LinhaQueAbre key={x.time} className={fav(x.time)} aberta={aberto === x.time} onAbrir={() => abrir(x.time)} colunas={4} nome={<Nome t={x.time} />}
                celulas={<><Chance v={x.p} /><Chance v={x.grupos} /><Chance v={x.pre} tom="neutro" max={40} /></>}>
                {aberto === x.time && <DetalheCopas t={x.time} />}
              </LinhaQueAbre>
            ))}</tbody>
          </table></div>
          <p className="estado">Em média {num1(Y.libertadores.reduce((a, x) => a + x.p, 0) / 100)} brasileiros por temporada sorteada. Só entra quem está na Série A de 2028. {DICA_ORDEM}</p>
        </>
      )}
      {copa === 'sula' && (
        <>
          <h2>Brasileiros na Sul-Americana de 2028</h2>
          <p>Os seis mais bem colocados do Brasileiro de 2027 que não foram à Libertadores. {DICA_DETALHE}</p>
          <div>{Y.sulAmericana.filter(x => x.p >= 1 && doEstado(uf, x)).map(x => <Linha28 key={x.time} nome={x.time} favorito={favorito} p={x.p} tom="fica" de="" aberta={aberto === x.time} onAbrir={() => abrir(x.time)}>{aberto === x.time && <DetalheCopas t={x.time} />}</Linha28>)}</div>
        </>
      )}
      {copa === 'cb' && (
        <>
          <h2>Copa do Brasil de 2028: 128 vagas</h2>
          <p>Os 20 da Série A de 2028, seis campeões (quatro copas regionais, Série C e Série D de 2027) e 102 vagas dos estados. A última coluna é a chance de pular a 1ª fase vindo do estado, pela regra de 2027: os campeões estaduais e os mais bem colocados no ranking entram na 2ª fase (60 ao todo), e os dois mais bem colocados da Série B de 2027 que não subirem, na 3ª. {DICA_DETALHE}</p>
          <Corte itens={cbOrd} limite={60}>{L => (
            <div className="rolagem"><table className="projecao">
              <thead><tr><ThOrd id="clube" o={oC} dir={1} className="clube">Clube</ThOrd><ThOrd id="p" o={oC} className="col-chance">Vai</ThOrd><ThOrd id="serieA" o={oC} className="col-chance" title="Pela Série A de 2028">Sér. A</ThOrd><ThOrd id="campeao" o={oC} className="col-chance" title="Como campeão regional, da Série C ou da Série D">Camp.</ThOrd><ThOrd id="estadual" o={oC} className="col-chance" title="Pela vaga do estado">Est.</ThOrd><ThOrd id="fase2" o={oC} className="col-chance" title="Vindo do estado, pula a 1ª fase">2ª f.</ThOrd></tr></thead>
              <tbody>{L.map(x => { const k = `${x.time}|${x.uf}`; return (
                <LinhaQueAbre key={k} className={fav(x.time)} aberta={aberto === k} onAbrir={() => abrir(k)} colunas={6} nome={<Nome t={x.time} uf={x.uf} />}
                  celulas={<><Chance v={x.p} /><Chance v={x.serieA} /><Chance v={x.campeao} tom="neutro" /><Chance v={x.estadual} tom="neutro" /><Chance v={x.fase2} tom="neutro" /></>}>
                  {aberto === k && <DetalheCopas t={x.time} uf={x.uf} />}
                </LinhaQueAbre>
              ); })}</tbody>
            </table></div>
          )}</Corte>
          <p className="pequeno apagado">Colunas: vai à Copa do Brasil; pela Série A; como campeão; pela vaga do estado; pula a 1ª fase. {DICA_ORDEM}</p>
          <p className="estado">{num1(Y.foraDaLista ? Y.foraDaLista.copaDoBrasil : 0)} vaga de estado, em média, vai para um clube de fora da lista que ganha uma copa estadual sorteada (tem dono, só não tem nome){Y.semDono.copaDoBrasil > 0.005 ? `; ${num1(Y.semDono.copaDoBrasil)} fica sem dono nos dados` : ''}. As vagas dos estaduais saem da classificação sorteada (ou do resultado de 2027, onde já entrou); as das copas regionais supõem que 2027 repete 2026; em São Paulo vale o Paulistão simulado.</p>
        </>
      )}
    </>
  );
}

// Faixa de pontos de um clube no ranking de 2028, ao lado dos vizinhos de posição: a linha
// fina vai do 5º ao 95º percentil, a grossa cobre 8 de cada 10 temporadas e o traço é a do meio.
function FaixasDePontos({ i }) {
  const de = Math.max(0, Math.min(i - 2, Y.ranking.length - 5)), itens = Y.ranking.slice(de, de + 5).map((x, k) => ({ ...x, lugar: de + k + 1 }));
  const lo = Math.min(...itens.map(x => x.q[0])), hi = Math.max(...itens.map(x => x.q[6])), em = v => `${((v - lo) / (hi - lo || 1) * 100).toFixed(2)}%`, larg = (a, b) => `${((b - a) / (hi - lo || 1) * 100).toFixed(2)}%`;
  return (
    <div className="faixas">
      {itens.map(x => (
        <div className={`faixa${x.lugar === i + 1 ? ' foco' : ''}`} key={x.time + x.uf}>
          <span className="quem"><span className="lugar">{x.lugar}º</span> <Nome t={x.time} uf={x.uf} /></span>
          <span className="trilho" role="img" aria-label={`${x.time}: de ${mil(x.q[1])} a ${mil(x.q[5])} pontos em 8 de cada 10 temporadas`}>
            <i className="fina" style={{ left: em(x.q[0]), width: larg(x.q[0], x.q[6]) }} />
            <i className="grossa" style={{ left: em(x.q[1]), width: larg(x.q[1], x.q[5]) }} />
            <i className="meio" style={{ left: em(x.q[3]) }} />
          </span>
        </div>
      ))}
      <div className="faixa escala"><span className="quem" /><span className="trilho"><span>{mil(lo)}</span><span>{mil(hi)} pontos</span></span></div>
    </div>
  );
}
function DetalheRanking({ i }) {
  const x = Y.ranking[i], F = Y.rankingBase?.finalDaCopa2026, finalista = F && F.finalistas.some(f => f.nome === x.time);
  return (
    <>
      <h4>{x.time}: os pontos no ranking de 2028</h4>
      <div className="metricas">
        <div className="metrica"><b>{mil(x.ja)}</b><span>já contados, de 2023 a 2026</span></div>
        <div className="metrica"><b>{mil(x.q[1] - x.ja)} a {mil(x.q[5] - x.ja)}</b><span>o que 2027 acrescenta, já com o peso 5</span></div>
        <div className="metrica"><b>{mil(x.q[1])} a {mil(x.q[5])}</b><span>total, em 8 de cada 10 temporadas</span></div>
        <div className="metrica"><b>{x.p10 === x.p90 ? `${x.p10}º` : `${x.p10}º a ${x.p90}º`}</b><span>posição; a do meio é a {ordF(x.p50)}</span></div>
      </div>
      <h4>Ao lado dos vizinhos de posição</h4>
      <FaixasDePontos i={i} />
      <p className="pequeno apagado">Barra grossa: 8 de cada 10 temporadas sorteadas; linha fina: 9 de cada 10; traço: a temporada do meio ({mil(x.q[3])} pontos). Faixas que se cruzam são posições que podem trocar.{finalista ? ` O total inclui os ${F.pontosAMaisDoCampeao * 4} pontos a mais do título da Copa do Brasil de 2026 nas temporadas em que o ${x.time} vence a final.` : ''}</p>
    </>
  );
}

// O Ranking de Clubes da Conmebol de 2028: os 100 primeiros pela média das temporadas sorteadas e
// os brasileiros com pontos. A posição é a do meio das temporadas; "hoje" é a do ranking de 2027.
const QUAIS_RANKINGS = [['cbf', 'CBF'], ['conmebol', 'Conmebol'], ['mundial', 'Mundial 2029']], QUAIS_CLUBES = [['todos', 'Os 100 primeiros'], ['br', 'Só brasileiros']];
const COPA_DE_2027 = { LIB: 'Libertadores', SULA: 'Sul-Americana' };
function Conmebol28({ favorito, abertoInicial, uf = '' }) {
  const K = Y.conmebol, [quais, setQuais] = useState('todos'), [aberto, abrir] = useAberto(abertoInicial);
  if (!K) return <p className="estado">Ranking da Conmebol ainda sem números.</p>;
  const itens = K.clubes.filter(x => (uf ? doEstado(uf, x) && x.pais === 'BRA' : quais === 'br' ? x.pais === 'BRA' : x.n <= 100));
  const faixa = x => (x.p10 === x.p90 ? `${x.p10}º` : `${x.p10}º a ${x.p90}º`);
  return (
    <>
      <h2>Ranking de Clubes da Conmebol de 2028</h2>
      <p>O ranking que a Conmebol publica em dezembro de 2027 e que monta os potes dos sorteios da Libertadores e da Sul-Americana de 2028. Soma dez anos das duas copas, com o ano mais recente inteiro e cada ano anterior valendo 10 pontos percentuais a menos, mais o histórico do clube. Os pontos de 2027 saem das temporadas sorteadas. Toque num clube para ver a conta.</p>
      {!uf && <div className="ferramentas"><Troca rotulo="Clubes do ranking" valor={quais} onChange={setQuais} opcoes={QUAIS_CLUBES} /></div>}
      <Corte itens={itens} limite={40}>{L => (
        <div className="rolagem"><table>
          <thead><tr><th className="pos" /><th className="clube">Clube</th><th title="Posição no ranking de 2027, refeito dos jogos">Hoje</th><th title="Média das temporadas sorteadas">Pontos</th><th title="Posição em 8 de cada 10 temporadas sorteadas">Posição</th></tr></thead>
          <tbody>{L.map(x => { const k = `${x.time}|${x.pais}`; return (
            <LinhaQueAbre key={k} className={x.time === favorito ? 'favorito' : ''} aberta={aberto === k} onAbrir={() => abrir(k)} colunas={5} antes={<td className="pos">{x.n}</td>}
              nome={<Nome t={x.time} uf={x.pais === 'BRA' ? undefined : x.pais} />}
              celulas={<><td>{x.hoje ? `${x.hoje}º` : 'novo'}</td><td>{mil(x.pts)}</td><td>{faixa(x)}</td></>}>
              {aberto === k && (
                <>
                  <h4>{x.time}: os pontos no ranking de 2028</h4>
                  <div className="metricas">
                    <div className="metrica"><b>{mil(x.ja)}</b><span>já contados: o histórico e 2018 a 2026, com o peso que cada ano terá</span></div>
                    <div className="metrica"><b>{x.joga ? `${mil(Math.max(0, x.q[0] - x.ja))} a ${mil(Math.max(0, x.q[2] - x.ja))}` : '0'}</b><span>{x.joga ? `o que 2027 acrescenta, na ${COPA_DE_2027[x.joga]}` : 'em 2027: não joga nenhuma das duas copas'}</span></div>
                    <div className="metrica"><b>{mil(x.q[0])} a {mil(x.q[2])}</b><span>total, em 8 de cada 10 temporadas</span></div>
                    <div className="metrica"><b>{faixa(x)}</b><span>posição; a do meio é a {ordF(x.p50)}{x.hoje ? `, hoje é a ${ordF(x.hoje)}` : ''}</span></div>
                  </div>
                </>
              )}
            </LinhaQueAbre>
          ); })}</tbody>
        </table></div>
      )}</Corte>
      <p className="estado">O que cada clube leva dos anos anteriores parte do ranking de 2026 publicado pela Conmebol. Os pontos de cada ano foram refeitos dos jogos das duas copas, de 2016 a 2026, com a tabela do Manual de Clubes: a performance refeita fecha com a publicada em {K.conferido.conferem} dos {K.conferido.clubes} clubes. "Hoje" é a posição no ranking oficial de 2027, de {dataBR(K.conferido2027.publicadoEm)}, que o refeito repete nos {K.conferido2027.clubes} clubes.</p>
      <p className="estado">O campeão nacional de cada país leva 50 pontos (25 para cada um, onde o ano tem dois campeões). O do Brasil é quem vence a Série A sorteada; os dos outros nove países são sorteados a cada temporada pela chance de cada clube, abaixo.</p>
      {K.nacionais && <Nacionais27 N={K.nacionais} />}
    </>
  );
}

// Os campeonatos nacionais de 2027 dos outros nove países: os favoritos de cada um e de onde sai a chance.
const NOME_PAIS = { ARG: 'Argentina', BOL: 'Bolívia', CHI: 'Chile', COL: 'Colômbia', ECU: 'Equador', PAR: 'Paraguai', PER: 'Peru', URU: 'Uruguai', VEN: 'Venezuela' };
function Nacionais27({ N }) {
  const A = N.avaliacao, um = v => v.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return (
    <>
      <h3>Campeonatos nacionais de 2027: quem pode ser campeão</h3>
      <div className="rolagem"><table>
        <thead><tr><th className="clube">País</th><th className="clube">Favoritos, com a chance de ser campeão no ano</th></tr></thead>
        <tbody>{N.paises.map(x => (
          <tr key={x.pais}>
            <th scope="row" className="clube">{NOME_PAIS[x.pais]}{x.titulos > 1 && <span className="selo">{x.titulos} títulos</span>}</th>
            <td className="clube">{x.favoritos.map(f => `${f.time} ${pct(f.p)}%`).join(' · ')}</td>
          </tr>
        ))}</tbody>
      </table></div>
      <p className="estado">Uma estimativa, não uma simulação dos campeonatos. A chance de cada clube sai de duas coisas conhecidas antes de o ano começar: a força dele nas copas da Conmebol e como ele entra nas copas de 2027, que é o retrato do campeonato anterior. A força soma os pontos nas duas copas de 2016 a 2026, com as temporadas recentes pesando mais (cada ano vale 70% do seguinte), e o coeficiente histórico do ranking, que guarda o que veio antes: assim um clube forte há pouco tempo não é punido por não ter passado. Medido nos {A.titulos} títulos nacionais de {A.anos[0]} a {A.anos[1]}, cada ano previsto com os outros: o favorito foi campeão em {Math.round(A.acerto * 100)}% dos casos, contra {Math.round(A.todosIguais.acerto * 100)}% de dar a mesma chance a todos (perda de {um(A.perda)} contra {um(A.todosIguais.perda)}). Os títulos nacionais recentes foram testados e não melhoram a conta depois que a força nas copas entra. O sorteio do campeão não conversa com o que o clube faz nas copas sorteadas.</p>
    </>
  );
}

function Ranking28({ favorito, abertoInicial, uf = '', qualInicial = 'cbf' }) {
  const [qual, setQual] = useState(QUAIS_RANKINGS.some(([k]) => k === qualInicial) ? qualInicial : 'cbf');
  return (
    <>
      <div className="ferramentas"><Troca rotulo="Ranking" valor={qual} onChange={setQual} opcoes={QUAIS_RANKINGS} /></div>
      {qual === 'cbf' ? <RankingCbf28 favorito={favorito} abertoInicial={abertoInicial} uf={uf} /> : qual === 'conmebol' ? <Conmebol28 favorito={favorito} abertoInicial={abertoInicial} uf={uf} /> : <Mundial29 favorito={favorito} />}
    </>
  );
}

// O ranking da FIFA para o Mundial de Clubes de 2029, fechado ao fim de 2028 (engine/ano2028.mjs, `mundial`):
// 2025 e 2026 refeitos dos jogos, 2027 e 2028 das temporadas sorteadas. Dois formatos: 32 clubes (a
// regra em vigor) e 48 (hipótese, sem decisão da FIFA).
const PAIS_EXT = { BRA: 'brasileiro', ARG: 'argentino', COL: 'colombiano', ECU: 'equatoriano', PAR: 'paraguaio', CHI: 'chileno', URU: 'uruguaio', BOL: 'boliviano', PER: 'peruano', VEN: 'venezuelano' };
function Mundial29({ favorito }) {
  const W = Y.mundial, [quais, setQuais] = useState('todos'), [formato, setFormato] = useState('32');
  if (!W) return <p className="estado">Ranking do Mundial de Clubes ainda sem números.</p>;
  if (!W.formatos) return <p className="estado">Ranking do Mundial de Clubes em atualização.</p>;
  const F = W.formatos[formato], itens = W.clubes.filter(x => (quais === 'br' ? x.pais === 'BRA' : x.n <= 30)), um = v => num1(v).replace(',0', '');
  const faixa = x => (x.p10 === x.p90 ? `${x.p10}º` : `${x.p10}º a ${x.p90}º`), qPts = x => (x.q[0] === x.q[2] ? `${x.q[0]}` : `${x.q[0]} a ${x.q[2]}`);
  const chance = (v, joga = true) => (v >= 0.5 ? `${pct(v)}%` : joga ? '<1%' : '—');
  const campeao = o => Object.entries(o).sort((a, b) => b[1] - a[1]).filter(([, v]) => v >= 0.5).map(([k, v]) => `${PAIS_EXT[k] || k} ${pct(v)}%`).join(', ');
  const br = W.brasileiros[formato].map((v, k) => [k, v]).filter(([, v]) => v >= 0.5).map(([k, v]) => `${k} em ${pct(v)}%`).join(', ');
  return (
    <>
      <h2>Ranking da Conmebol para o Mundial de Clubes de 2029</h2>
      <p>O próximo Mundial de Clubes da FIFA é em junho e julho de 2029. Na regra em vigor, a do Mundial de 2025, com 32 clubes, a Conmebol tem seis vagas: os campeões da Libertadores de 2025 a 2028 e os dois mais bem colocados neste ranking que não forem campeões, com no máximo dois clubes por país (a não ser que o país tenha mais de dois campeões). Se um clube ganha duas vezes, a vaga que sobra vai ao ranking. Já classificados: {W.classificados.map(c => `${c.time} (campeão de ${c.ano})`).join(' e ')}.</p>
      <p>A FIFA estuda ampliar o Mundial de 2029 para 48 clubes, sem decisão nem divisão de vagas publicada (o anúncio é esperado para março de 2027). Na hipótese de 48 daqui, a Conmebol fica com {W.formatos['48'].vagas} vagas (as seis na mesma proporção), os campeões continuam dentro e o limite por país cai, como diz a proposta relatada pela imprensa. Sem o limite, outro brasileiro pode entrar pelo ranking.</p>
      <p>O ranking conta só a Libertadores de 2025 a 2028, da fase de grupos em diante: 3 pontos por vitória, 1 por empate (pênaltis contam como empate) e 3 por fase alcançada (grupos, oitavas, quartas, semifinal e final). 2025 e 2026 são os jogos; 2027 e 2028 saem das temporadas sorteadas. A Libertadores de 2028 tem os brasileiros que cada temporada classifica, os campeões de 2027 e, nos outros países, os mesmos clubes de 2027.</p>
      <div className="ferramentas">
        <Troca rotulo="Formato do Mundial" valor={formato} onChange={setFormato} opcoes={[['32', '32 clubes (em vigor)'], ['48', '48 clubes (hipótese)']]} />
        <Troca rotulo="Clubes do ranking" valor={quais} onChange={setQuais} opcoes={[['todos', 'Os 30 primeiros'], ['br', 'Só brasileiros']]} />
      </div>
      <div className="rolagem"><table>
        <thead><tr><th className="pos" /><th className="clube">Clube</th><th>2025</th><th>2026</th><th title="Média das temporadas sorteadas">2027</th><th title="Média das temporadas em que o clube joga a Libertadores de 2028">2028</th><th title="Em 8 de cada 10 temporadas sorteadas">Total</th><th title="Em 8 de cada 10 temporadas sorteadas">Posição</th><th title="Ganha a Libertadores de 2027: vaga direta">Campeão 2027</th><th title="Ganha a Libertadores de 2028: vaga direta">Campeão 2028</th><th title="Entra por uma das vagas do ranking">Vaga pelo ranking</th><th title="Vai ao Mundial, como campeão ou pelo ranking">No Mundial</th></tr></thead>
        <tbody>{itens.map(x => (
          <tr key={`${x.time}|${x.pais}`} className={x.time === favorito ? 'favorito' : ''}>
            <td className="pos">{x.n}</td>
            <th scope="row" className="clube"><Nome t={x.time} uf={x.pais === 'BRA' ? undefined : x.pais} />{x.classificado && <span className="selo">classificado</span>}</th>
            <td>{x.p25}</td><td>{x.p26}</td><td>{x.joga2027 ? um(x.p27) : '—'}</td>
            <td title={x.joga28 ? `Joga a Libertadores de 2028 em ${pct(x.joga28)}% das temporadas` : undefined}>{x.joga28 >= 0.5 ? um(x.p28) : '—'}</td>
            <td>{qPts(x)}</td><td>{faixa(x)}</td>
            <td>{x.classificado ? '—' : chance(x.campeao27, x.joga2027)}</td>
            <td>{chance(x.campeao28, x.joga28 > 0)}</td>
            <td>{x.classificado ? '—' : chance(x.vaga[formato], !(formato === '32' && x.pais === 'BRA'))}</td>
            <td>{x.classificado ? 'classificado' : chance(x.dentro[formato])}</td>
          </tr>
        ))}</tbody>
      </table></div>
      <p className="estado">Campeão da Libertadores de 2027 nas temporadas sorteadas: {campeao(W.campeaoDe)}. De 2028: {campeao(W.campeaoDe28)}. Brasileiros no Mundial ({formato === '32' ? 'regra em vigor' : 'hipótese de 48'}): {br}. "—" em 2027 ou 2028: o clube não joga aquela Libertadores (em 2028, a coluna mostra a média só das temporadas em que joga). {formato === '32' ? 'Com Flamengo e Palmeiras dentro, outro brasileiro só entra ganhando a Libertadores de 2027 ou de 2028.' : `Na hipótese de 48, ${F.vagas} vagas e sem limite por país.`} Desempate: a melhor fase no período e, nela, a mais recente.</p>
      <p className="estado">Premissas da Libertadores de 2028: os clubes de fora do Brasil repetem os de 2027 (quando um campeão de 2027 estrangeiro já tinha lugar pelo país, o lugar passa ao clube do mesmo país mais bem colocado no ranking da Conmebol entre os da Sul-Americana de 2027); potes e cabeças pelo ranking da Conmebol de 2028 da própria temporada; força de partida de 2027, com drift próprio. Os pontos de 2025 e 2026 foram refeitos dos jogos de cada edição e batem com as tabelas publicadas para a maioria dos clubes; para Fluminense, Peñarol, Platense, Rosario Central e Boca Juniors, ficam 3 pontos abaixo das que a imprensa publicou, e a diferença não foi achada.</p>
    </>
  );
}

function RankingCbf28({ favorito, abertoInicial, uf = '' }) {
  const B = Y.rankingBase, F = B && B.finalDaCopa2026, [aberto, abrir] = useAberto(abertoInicial);
  return (
    <>
      <h2>Ranking Nacional de Clubes de 2028</h2>
      <p>O ranking que a CBF publica em dezembro de 2027 e que decide vagas e fases de entrada em 2028: soma os pontos de 2023 a 2027, com peso maior para o ano mais recente. Os de 2027 saem das temporadas sorteadas. Toque num clube para ver a faixa de pontos.</p>
      <Corte itens={Y.ranking.map((x, i) => ({ ...x, i })).filter(x => doEstado(uf, x))} limite={60}>{L => (
        <div className="rolagem"><table>
          <thead><tr><th className="pos" /><th className="clube">Clube</th><th>Pontos</th><th title="Posição em 8 de cada 10 temporadas sorteadas">Posição</th></tr></thead>
          <tbody>{L.map(x => { const k = `${x.time}|${x.uf}`, i = x.i; return (
            <LinhaQueAbre key={k} className={x.time === favorito ? 'favorito' : ''} aberta={aberto === k} onAbrir={() => abrir(k)} colunas={4} antes={<td className="pos">{i + 1}</td>}
              nome={<><Nome t={x.time} uf={x.uf} />{x.serie && <span className="selo">Série {x.serie}</span>}</>}
              celulas={<><td>{x.pts.toLocaleString('pt-BR')}</td><td>{x.p10 === x.p90 ? `${x.p10}º` : `${x.p10}º a ${x.p90}º`}</td></>}>
              {aberto === k && <DetalheRanking i={i} />}
            </LinhaQueAbre>
          ); })}</tbody>
        </table></div>
      )}</Corte>
      {B && B.conferido && <p className="estado">Os pontos de 2023 a 2026 são os que a CBF contou, refeitos dos jogos das quatro séries e da Copa do Brasil. A conferência: com os pesos do ranking de 2026, a soma dá o total publicado para {B.conferido.conferem} dos {B.conferido.clubes} clubes.</p>}
      {F && <p className="estado">A final da Copa do Brasil de 2026, {F.finalistas[0].nome} × {F.finalistas[1].nome}, ainda não tem resultado nos dados. Cada temporada sorteia o campeão ({Math.round(F.finalistas[0].pTitulo * 100)}% {F.finalistas[0].nome}, {Math.round(F.finalistas[1].pTitulo * 100)}% {F.finalistas[1].nome}), que soma {F.pontosAMaisDoCampeao} pontos a mais em 2026.</p>}
    </>
  );
}

export function Ano2028({ favorito, inicial = {} }) {
  const [aba, setAba] = useState(inicial.aba || 'series'), [uf, setUf] = useState(inicial.uf || '');
  const ufs = Y.estados.map(e => e.uf).sort((a, b) => NOME_UF[a].localeCompare(NOME_UF[b], 'pt-BR'));
  return (
    <>
      <div className="ferramentas">
        <Troca rotulo="Visão de 2028" valor={aba} onChange={setAba} opcoes={ABAS_2028} />
        <select aria-label="Estado" value={uf} onChange={e => setUf(e.target.value)}>
          <option value="">Todos os estados</option>
          {ufs.map(u => <option key={u} value={u}>{NOME_UF[u]}</option>)}
        </select>
      </div>
      {uf && <p className="estado">Só os clubes de {NOME_UF[uf]}. As somas e médias de cada tela continuam sendo do país todo.</p>}
      <div className="aviso"><p><strong>Premissas de 2028.</strong> Valem as regras de 2027. {fraseDosEstaduais(Y.estaduais)} Série D e copas de 2027 ainda são lista e sorteio projetados. A forma é do clube: um sorteio só por clube para todas as competições dele, pelas datas do calendário da CBF (regra de 05/12/2026, sem medida própria).</p></div>
      {aba === 'series' && <Series28 favorito={favorito} inicial={inicial.serie} abertoInicial={inicial.aberto} uf={uf} />}
      {aba === 'estados' && <Estados28 key={uf} abertoInicial={uf || inicial.aberto} uf={uf} />}
      {aba === 'estaduais' && <Estaduais28 uf={uf} setUf={setUf} favorito={favorito} />}
      {aba === 'copas' && <Copas28 favorito={favorito} inicial={inicial.copa} abertoInicial={inicial.aberto} uf={uf} />}
      {aba === 'ranking' && <Ranking28 favorito={favorito} abertoInicial={inicial.aberto} uf={uf} qualInicial={inicial.ranking} />}
      <p className="estado">{Y.nS.toLocaleString('pt-BR')} temporadas sorteadas com as sete competições e os estaduais simulados ({ufsSimuladas().map(nomeDoEstadualSimulado).join(', ').replace(/, ([^,]*)$/, ' e $1')}) juntos; as regras de vaga são aplicadas a cada uma. Em cada temporada, a fase boa ou ruim de um clube vale para todas as competições que ele joga na mesma época.</p>
    </>
  );
}

// ------------------------------------------------------------------ Ajustes

const DIRECOES = [
  ['gramado', 'Gramado', 'verde de campo', ['#0e4a33', '#fbfcf8', '#177245', '#bf2f1f']],
  ['sumula', 'Súmula', 'preto e branco', ['#0b0c0e', '#ffffff', '#00704a', '#c8102e']],
  ['canarinho', 'Canarinho', 'azul e amarelo', ['#0f2260', '#f5c400', '#00704a', '#c5112f']]
];

const ABAS_AJUSTES = [['preferencias', 'Preferências'], ['forcas', 'Forças']];

export function Ajustes({ tema, setTema, direcao, setDirecao, favorito, setFavorito, ajustes, setAjustes, nPlacares, limparPlacares, inicial = {} }) {
  const padrao = mesmoModelo(ajustes), [aba, setAba] = useState(inicial.aba || 'preferencias');
  return (
    <>
      <div className="ferramentas"><Troca rotulo="Ajustes" valor={aba} onChange={setAba} opcoes={ABAS_AJUSTES} /></div>
      {aba === 'forcas' ? <Forcas favorito={favorito} inicial={inicial} /> : <>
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
        <p className="pequeno apagado">Súmula é o padrão. Cada direção tem versão clara e escura.</p>
      </div>

      <h2>Clube favorito</h2>
      <div className="campo"><EscolherClubePorSerie valor={favorito} onChange={setFavorito} limpar /><p className="pequeno apagado">{favorito ? `${favorito} fica marcado nas tabelas e abre a tela Clube.` : 'Fica marcado nas tabelas e abre a tela Clube.'}</p></div>

      <h2>Modelo</h2>
      <div className="campo"><span className="rotulo">Quanto cada jogo muda a força</span><Troca rotulo="Aprendizado" valor={ajustes.preset} onChange={preset => setAjustes({ ...ajustes, preset })} opcoes={[['conservador', 'Conservador'], ['base', 'Base'], ['agressivo', 'Agressivo']]} /></div>
      <div className="campo"><span className="rotulo">Incerteza que cresce a cada rodada futura (drift)</span><Troca rotulo="Drift" valor={ajustes.drift} onChange={drift => setAjustes({ ...ajustes, drift })} opcoes={[[0, 'Nenhuma'], [15, '15'], [30, '30']]} /></div>
      <div className="campo">
        <span className="rotulo">Até onde essa incerteza vai</span>
        <Troca rotulo="Volta da incerteza" valor={ajustes.volta === 1 ? 'solta' : ajustes.volta === 0.95 ? 'presa' : 'pub'} onChange={v => setAjustes({ ...ajustes, volta: { pub: null, solta: 1, presa: 0.95 }[v] })} opcoes={[['pub', 'Publicada'], ['solta', 'Solta em tudo'], ['presa', 'Presa em tudo']]} />
        <p className="pequeno apagado">Solta: a dúvida sobre cada clube cresce sem limite até a última rodada. Presa: a cada rodada some 5% do desvio acumulado, e a dúvida para de crescer por volta do meio do campeonato. A publicada segue o clube: presa para os clubes das Séries A, B e C em qualquer competição e para os estrangeiros das copas continentais, solta para os demais (Série D e sem série). Nas ligas foi medida, em 04/12/2026; levar a do clube para as copas e para o Paulistão é regra adotada em 05/12, sem medida que a escolha.</p>
        <p className="pequeno apagado">O que foi medido antes da 1ª rodada. Em 20 temporadas da Série A (2007 a 2026), a faixa de pontos que deveria conter 80% dos clubes conteve 92% com a solta e 84% com a presa, e as quedas anunciadas entre os quatro primeiros do ano anterior foram 9 e 6, contra 2 que aconteceram. Em 2022 a 2026: na Série B, 93% e 82%; na C as duas ficam dentro da folga; na D é a solta que acerta (80%, contra 76%). Dentro da temporada, a presa passa 1 ponto percentual do limite combinado numa das faixas de conferência (chances de 70% a 80%): foi adotada sabendo disso. Nas copas (Copa do Brasil, Libertadores e Sul-Americana de 2022 a 2026, a partir da fase com 32 clubes), nenhuma forma previu melhor que a solta quem chega a cada fase, nem a que segue o clube, e dobrar o drift piora. O Paulistão não tem medida.</p>
      </div>
      <div className="campo">
        <span className="rotulo">Time sem objetivo nas rodadas finais</span>
        <Troca rotulo="Time sem objetivo" valor={ajustes.semObj === false ? 'nao' : 'sim'} onChange={v => setAjustes({ ...ajustes, semObj: v === 'sim' })} opcoes={[['sim', 'Ligado (publicada)'], ['nao', 'Desligado']]} />
        <p className="pequeno apagado">Nas últimas 8 rodadas das Séries A e B, quem já está decidido em todos os cortes da tabela tem os gols esperados divididos por 1,23 contra quem ainda briga, e o adversário tem os dele multiplicados. Medido jogo a jogo em novembro: Série A de 2006 a 2025, 0,23 ponto a menos por jogo para o time sem objetivo; Série B, 0,19; cinco ligas europeias, 0,14. Nas chances de zona de 2022 a 2026, ligar ou desligar não muda o erro do modelo.</p>
      </div>
      <div className="campo">
        <span className="rotulo">Mata-mata de ida e volta</span>
        <Troca rotulo="Mata-mata de ida e volta" valor={ajustes.mataMata === false ? 'nao' : 'sim'} onChange={v => setAjustes({ ...ajustes, mataMata: v === 'sim' })} opcoes={[['sim', 'Ligado (publicada)'], ['nao', 'Desligado']]} />
        <p className="pequeno apagado">O confronto é tratado como um jogo de 180 minutos. Os dois jogos correm em blocos de 5 minutos e, a cada momento, quem está atrás no placar do confronto se lança, com os gols esperados crescendo até ×1,38 no fim de cada jogo; quando empata, para de se lançar. Na ida os clubes se estudam: os gols esperados dos dois lados são menores (×0,90). Pênaltis seguem 50% para cada lado. De onde vem: nos 613 confrontos de ida e volta de 2022 a 2026 (Copa do Brasil, Série D, Libertadores, Sul-Americana), as idas tiveram 10% menos gols do que o modelo previa e 34% de empates contra 28%; nas voltas, quem estava atrás marcou 14% a mais, e foram 22% de pênaltis contra 17% previstos. A ida com menos gols passou na régua de adoção. O elástico acerta os pênaltis da volta e os empates da ida e melhora a previsão em 3 ou 4 de 4 anos e em 2026, mas não fechou o intervalo da régua: entrou por decisão do dono, como premissa.</p>
      </div>
      <p className="pequeno apagado">A projeção publicada usa Conservador, 15, a incerteza de cada clube, o ajuste do time sem objetivo e o mata-mata de ida e volta. Mudar qualquer um refaz as chances da competição aberta no seu aparelho, com 10.000 temporadas; Clube e 2028 continuam com a publicada.</p>
      {!padrao && <p><button type="button" className="botao" onClick={() => setAjustes(AJUSTES_PADRAO)}>Voltar ao modelo publicado</button></p>}

      <h2>Placares digitados</h2>
      <p>{nPlacares ? `${nPlacares} ${nPlacares === 1 ? 'placar digitado' : 'placares digitados'} na tela Jogos.` : 'Nenhum placar digitado.'}</p>
      {nPlacares > 0 && <p><button type="button" className="botao" onClick={limparPlacares}>Apagar os placares digitados</button></p>}

      <h2>Sobre</h2>
      <p className="pequeno">Projeção publicada em {dataHoraBR(PUBLICADA.geradoEm)}, com {PUBLICADA.nS.toLocaleString('pt-BR')} temporadas por competição. Código, dados e o registro de decisões estão em <a href="https://github.com/agamemnon140/brasileirao-2027">github.com/agamemnon140/brasileirao-2027</a>.</p>
      </>}
    </>
  );
}

// ------------------------------------------------------------------ Forças (subaba dos Ajustes)
// 15/12/2026 (pedido do dono): o ranking da força de cada clube simulado, antes da temporada (a de
// partida) e agora (depois dos jogos de 2027 com placar), com filtro por série, estado e país, e
// como a força de partida é montada, com os números que estão no ar (parametros.json).

// Força de agora na escala da de partida: a média de ataque e defesa (no começo, atk = e^ρ e def = e^−ρ).
const forcaAgora = f => (Math.log(f.atk) - Math.log(f.def)) / 2;
const SERIES_F = [['todas', 'Todas'], ['A', 'A'], ['B', 'B'], ['C', 'C'], ['D', 'D'], ['N', 'Sem série']];
const comSinal = v => `${v >= 0.005 ? '+' : v <= -0.005 ? '−' : ''}${num2(Math.abs(v))}`;
const umaCasa = v => `${v >= 0.005 ? '+' : v <= -0.005 ? '−' : ''}${String(Math.abs(v).toFixed(2)).replace('.', ',')}`;

function Forcas({ favorito, inicial = {} }) {
  const [momento, setMomento] = useState(inicial.momento || 'partida'), [serie, setSerie] = useState(inicial.serie || 'todas'), [uf, setUf] = useState(inicial.uf || ''), [pais, setPais] = useState(inicial.pais || ''), [aberto, setAberto] = useState(null);
  const F = PUBLICADA.forca, C = ENTRADAS.clubes, clubes = Object.keys(F).filter(t => C[t] && !C[t].vaga);
  const paisDe = t => C[t].pais || 'BRA', serieDe = t => (paisDe(t) === 'BRA' ? C[t].serie || 'N' : null);
  const valor = t => (momento === 'partida' ? F[t].rho : forcaAgora(F[t]));
  const geral = [...clubes].sort((a, b) => valor(b) - valor(a) || a.localeCompare(b, 'pt-BR')), posGeral = new Map(geral.map((t, i) => [t, i + 1]));
  const L = geral.filter(t => (serie === 'todas' || serieDe(t) === serie) && (!uf || C[t].uf === uf) && (!pais || paisDe(t) === pais));
  const ufs = [...new Set(clubes.map(t => C[t].uf).filter(Boolean))].sort((a, b) => NOME_UF[a].localeCompare(NOME_UF[b], 'pt-BR'));
  const paises = [...new Set(clubes.map(paisDe))].sort((a, b) => (a === 'BRA' ? -1 : b === 'BRA' ? 1 : nomeDoPais(a).localeCompare(nomeDoPais(b), 'pt-BR')));
  const semJogos = clubes.every(t => Math.abs(forcaAgora(F[t]) - F[t].rho) < 5e-4), agora = momento === 'agora';
  return (
    <>
      <div className="ferramentas">
        <Troca rotulo="Momento" valor={momento} onChange={setMomento} opcoes={[['partida', 'Antes da temporada'], ['agora', 'Agora']]} />
      </div>
      <div className="ferramentas">
        <Troca rotulo="Série" valor={serie} onChange={setSerie} opcoes={SERIES_F} />
        <select aria-label="Estado" value={uf} onChange={e => setUf(e.target.value)}>
          <option value="">Todos os estados</option>
          {ufs.map(u => <option key={u} value={u}>{NOME_UF[u]}</option>)}
        </select>
        <select aria-label="País" value={pais} onChange={e => setPais(e.target.value)}>
          <option value="">Todos os países</option>
          {paises.map(p => <option key={p} value={p}>{p === 'BRA' ? 'Brasil' : nomeDoPais(p)}</option>)}
        </select>
      </div>
      <p className="estado">{agora ? (semJogos ? 'Agora: ainda sem jogo de 2027 com placar, então é igual à de antes da temporada.' : `Agora: depois dos jogos de 2027 com placar, na projeção de ${dataHoraBR(PUBLICADA.geradoEm)}.`) : 'Antes da temporada: a força de partida, antes de qualquer jogo de 2027.'} 0 é o clube médio da Série A de 2026; +0,10 quer dizer marcar cerca de 10% a mais e sofrer cerca de 10% a menos contra ele. {L.length} de {clubes.length} clubes; toque num clube para ver de onde vem o número.</p>
      {L.length === 0 ? <p className="estado">Nenhum clube com esses filtros.</p> : (
        <div className="rolagem"><table>
          <thead><tr><th className="pos">#</th><th className="clube">Clube</th><th title="Série de 2027 ou país">Série</th><th>Força</th>{agora && <th title="Agora menos antes da temporada">Desde o começo</th>}<th title="Posição entre todos os clubes simulados">Geral</th></tr></thead>
          <tbody>{L.map((t, i) => { const v = valor(t), abre = aberto === t, cols = agora ? 6 : 5;
            return [
              <tr key={t} className={`clicavel${t === favorito ? ' favorito' : ''}`} onClick={() => setAberto(abre ? null : t)} aria-expanded={abre}>
                <td className="pos">{i + 1}</td>
                <th scope="row" className="clube"><Nome t={t} /></th>
                <td>{serieDe(t) ? (serieDe(t) === 'N' ? 'sem série' : serieDe(t)) : nomeDoPais(paisDe(t))}</td>
                <td>{comSinal(v)}</td>
                {agora && <td>{umaCasa(v - F[t].rho)}</td>}
                <td>{posGeral.get(t)}º</td>
              </tr>,
              abre && <tr key={`${t}|d`} className="detalhe"><td colSpan={cols}>
                <table className="pecas"><tbody>
                  {F[t].pecas.length ? F[t].pecas.map(([r, x]) => <tr key={r}><th scope="row" className="clube" style={{ fontWeight: 500 }}>{r}</th><td>{comSinal(x)}</td></tr>) : <tr><th scope="row" className="clube" style={{ fontWeight: 500 }}>na média da Série A de 2026</th><td>0,00</td></tr>}
                  <tr><th scope="row" className="clube">antes da temporada</th><td><strong>{comSinal(F[t].rho)}</strong></td></tr>
                  {agora && <tr><th scope="row" className="clube">agora</th><td><strong>{comSinal(forcaAgora(F[t]))}</strong></td></tr>}
                </tbody></table>
              </td></tr>
            ];
          })}</tbody>
        </table></div>
      )}
      <ComoAForcaEMontada />
    </>
  );
}

// O que entra na força de partida, com os números no ar. Muda sozinho quando parametros.json muda.
function ComoAForcaEMontada() {
  const P = ENTRADAS.parametros, C = ENTRADAS.clubes, d = P.degrau;
  const umFicou = Object.values(C).find(c => c.serie === 'A' && c.tipo === 'ficou' && c.em2026?.ppj), mediaA = umFicou ? umFicou.em2026.ppj - umFicou.dev : null;
  const est = Object.entries(P.estado).sort((a, b) => a[1] - b[1]), [piorUf, melhorUf] = [est[0], est.at(-1)];
  const paises = Object.entries(P.continentais.pais).sort((a, b) => b[1] - a[1]);
  return (
    <>
      <h2>Como a força de partida é montada</h2>
      <p>Um número por clube, somado de peças. Cada peça saiu de um ajuste com os jogos de 2022 a 2026 e foi testada em jogos que ficaram de fora do ajuste (a régua do projeto, em docs/DECISOES.md).</p>
      <ul className="criterios">
        <li><strong>A série de 2027.</strong> Série A 0; Série B {comSinal(d.B)}; Série C {comSinal(d.C)}; Série D {comSinal(d.D)}; sem série nacional, o mesmo da Série D.</li>
        <li><strong>Série A: a campanha de 2026.</strong> Quem ficou leva {num2(P.serieA.memoria)} por ponto por jogo acima ou abaixo da média da Série A de 2026{mediaA ? ` (${num2(mediaA)})` : ''}. Quem subiu da B: {comSinal(P.serieA.promovido)}. Flamengo e Palmeiras: {comSinal(P.serieA.flamengoPalmeiras)}.</li>
        <li><strong>Série B.</strong> Quem caiu da A: {comSinal(P.serieB.rebaixado)}. Um dos 12 grandes (G12): {comSinal(P.serieB.g12)}.</li>
        <li><strong>Série C.</strong> Só o degrau da série.</li>
        <li><strong>Série D.</strong> Quem caiu da C: {comSinal(P.serieD.rebaixado)}. Quem estreia: {comSinal(P.serieD.estreante)}.</li>
        <li><strong>O estado, para Série D e sem série.</strong> Metade do que o estado rende acima ou abaixo da média: de {comSinal(piorUf[1])} ({NOME_UF[piorUf[0]]}) a {comSinal(melhorUf[1])} ({NOME_UF[melhorUf[0]]}).</li>
        <li><strong>Clube estrangeiro.</strong> O degrau do país, de {comSinal(paises[0][1])} ({nomeDoPais(paises[0][0])}) a {comSinal(paises.at(-1)[1])} ({nomeDoPais(paises.at(-1)[0])}), mais {num2(P.continentais.forcaConmebol)} por ponto nas copas da Conmebol de 2016 a 2026 (cada ano vale 0,7 do seguinte).</li>
      </ul>
      <p className="pequeno apagado">Não entram na força, entram no jogo: o mando de campo, o desconto de {comSinal(P.descontoSerieANoPaulistao)} do clube da Série A nos estaduais (premissa, pela escalação reserva no começo do ano), o efeito do estado inteiro (não pela metade) para a Série D e o sem série dentro do estadual, a altitude da casa do estrangeiro e o campo neutro. Durante a temporada, cada jogo com placar move o ataque e a defesa do clube na direção do resultado (aprendizado Conservador); a força de agora é a média das duas, na mesma escala. Nas simulações, a incerteza sobre cada clube cresce a cada rodada futura (o drift).</p>
    </>
  );
}
