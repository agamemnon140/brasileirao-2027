import { useEffect, useMemo, useRef, useState } from 'react';
import { ENTRADAS, PUBLICADA, COMPETICOES, GRUPOS } from './dados.js';
import { SECOES } from './secoes.jsx';
import { Clube, Ano2028, Ajustes } from './areas.jsx';
import { dataBR, dataHoraBR } from './pecas.jsx';
import { estadoDe, AJUSTES_PADRAO, VOLTAS, mesmoModelo, N_SIMS_NAVEGADOR } from '../engine/projecao.mjs';
// O endereço do worker já compilado: serve para criá-lo e para guardá-lo para uso sem rede.
import urlDoWorker from './sim.worker.js?worker&url';
export { urlDoWorker };

const guardar = (k, v) => { try { v === null || v === undefined ? localStorage.removeItem(k) : localStorage.setItem(k, typeof v === 'string' ? v : JSON.stringify(v)); } catch { /* sem armazenamento, vale só nesta visita */ } };
// Padrões de quem abre o app pela primeira vez (pedido do dono, 05/12): clube favorito São
// Paulo e direção de cor Súmula. Quem já escolheu outro (ou nenhum clube) fica com a escolha.
const FAVORITO_PADRAO = 'São Paulo', DIRECAO_PADRAO = 'sumula';
const lerGuardado = (k, padrao) => { try { const v = localStorage.getItem(k); return v === null ? padrao : JSON.parse(v); } catch { return padrao; } };

const AREAS = [
  ['competicoes', 'Competições', <path key="a" d="M4 6h16M4 12h16M4 18h10" />],
  ['clube', 'Clube', <path key="a" d="M12 3l7 3v5c0 5-3 8-7 10-4-2-7-5-7-10V6l7-3z" />],
  ['2028', '2028', <><rect key="a" x="4" y="5" width="16" height="15" rx="2" /><path key="b" d="M4 10h16M9 3v4M15 3v4" /></>],
  ['ajustes', 'Ajustes', <><path key="a" d="M4 7h10M18 7h2M4 17h2M10 17h10" /><circle key="b" cx="16" cy="7" r="2" /><circle key="c" cx="8" cy="17" r="2" /></>]
];
const TITULO = { clube: 'Clube', 2028: 'A temporada de 2028', ajustes: 'Ajustes' };

export default function App({ inicial = {} }) {
  const [area, setArea] = useState(inicial.area || 'competicoes');
  const [compId, setCompId] = useState(inicial.comp || 'A');
  const [secao, setSecao] = useState(inicial.secao || 'projecao');
  const [favorito, setFav] = useState(inicial.favorito || null);
  const [ajustes, setAj] = useState(inicial.ajustes || AJUSTES_PADRAO);
  const [placares, setPlacares] = useState(inicial.placares || {});
  const [tema, setTemaEstado] = useState('auto'), [direcao, setDirecaoEstado] = useState(DIRECAO_PADRAO);
  const [calculadas, setCalculadas] = useState({}), [erro, setErro] = useState(null);
  const worker = useRef(null), pedidos = useRef(new Set());

  // O que a pessoa escolheu em outra visita.
  useEffect(() => {
    // '' guardado: a pessoa tirou o favorito de propósito; sem nada guardado, vale o padrão
    const f = lerGuardado('br27-favorito', FAVORITO_PADRAO); if (f && ENTRADAS.clubes[f]) setFav(f);
    const a = lerGuardado('br27-ajustes2', null); if (a && ['conservador', 'base', 'agressivo'].includes(a.preset) && [0, 15, 30].includes(a.drift) && VOLTAS.includes(a.volta ?? null)) setAj({ preset: a.preset, drift: a.drift, volta: a.volta ?? null, semObj: a.semObj !== false, mataMata: a.mataMata !== false });
    const p = lerGuardado('br27-placares', null); if (p && typeof p === 'object') setPlacares(p);
    try { const t = localStorage.getItem('br27-tema'); if (t === 'claro' || t === 'escuro') setTemaEstado(t); const d = localStorage.getItem('br27-direcao'); if (d === 'gramado' || d === 'sumula' || d === 'canarinho') setDirecaoEstado(d); } catch { /* idem */ }
  }, []);
  const setFavorito = t => { setFav(t); guardar('br27-favorito', JSON.stringify(t || '')); };
  const setAjustes = a => { setAj(a); guardar('br27-ajustes2', a); };

  // Tema: o do aparelho até a pessoa escolher. Direção de cor: Súmula (padrão desde 05/12), com Gramado e Canarinho como alternativas.
  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const aplicar = () => {
      const h = document.documentElement;
      h.dataset.tema = tema === 'auto' ? (mq.matches ? 'escuro' : 'claro') : tema;
      h.dataset.direcao = direcao;
      document.querySelector('meta[name="theme-color"]')?.setAttribute('content', getComputedStyle(h).getPropertyValue('--estrutura').trim());
    };
    aplicar();
    mq.addEventListener('change', aplicar);
    return () => mq.removeEventListener('change', aplicar);
  }, [tema, direcao]);
  const setTema = t => { setTemaEstado(t); guardar('br27-tema', t === 'auto' ? null : t); };
  const setDirecao = d => { setDirecaoEstado(d); guardar('br27-direcao', d === DIRECAO_PADRAO ? null : d); };

  // "E se": placares digitados e ajustes do modelo. Com qualquer um dos dois, as chances da
  // competição aberta são refeitas no aparelho; sem nenhum, vale a projeção publicada.
  const extras = useMemo(() => Object.values(placares).sort((a, b) => (a.data || '9').localeCompare(b.data || '9') || a.rodada - b.rodada), [placares]);
  const modeloMudou = !mesmoModelo(ajustes), eSeAtivo = extras.length > 0 || modeloMudou;
  const estado = useMemo(() => estadoDe(ENTRADAS, { extras, ajustes }), [extras, ajustes]);
  const eSe = useMemo(() => ({
    placares, todosOsPlacares: [...ENTRADAS.resultados, ...extras],
    definir: g => setPlacares(p => { const n = { ...p, [`${g.comp}|${g.casa}|${g.fora}`]: g }; guardar('br27-placares', n); return n; }),
    remover: chave => setPlacares(p => { const n = { ...p }; delete n[chave]; guardar('br27-placares', Object.keys(n).length ? n : null); return n; })
  }), [placares, extras]);
  const limparPlacares = () => { setPlacares({}); guardar('br27-placares', null); };

  useEffect(() => {
    const w = new Worker(urlDoWorker, { type: 'module' });
    w.onmessage = ({ data }) => { if (data.erro) setErro(data.erro); else setCalculadas(r => ({ ...r, [data.id]: data.resultado })); };
    w.onerror = e => setErro(e.message || 'a simulação não pôde ser iniciada');
    worker.current = w;
    return () => w.terminate();
  }, []);

  const comp = COMPETICOES.find(c => c.id === compId) || COMPETICOES[0];
  const chave = eSeAtivo && !comp.aguardando ? JSON.stringify([comp.id, extras, ajustes]) : null;
  useEffect(() => {
    if (!chave || calculadas[chave] || !worker.current || pedidos.current.has(chave)) return;
    pedidos.current.add(chave);
    worker.current.postMessage({ id: chave, comp: comp.id, extras, ajustes });
  }, [chave, calculadas, comp.id, extras, ajustes]);

  const publicada = PUBLICADA.competicoes[comp.id], proj = chave ? calculadas[chave] || inicial.calculada || null : publicada;
  const secoes = comp.aguardando ? [] : SECOES.filter(s => !s.quando || s.quando(comp)), atual = secoes.find(s => s.id === secao) || secoes[0];
  const Conteudo = atual?.componente, grupo = comp.grupo;
  const abrir = id => { setCompId(id); setArea('competicoes'); setSecao('projecao'); if (typeof window !== 'undefined') window.scrollTo(0, 0); };
  const cal = comp.calendario;

  return (
    <div className="pagina">
      <header className={`topo${area === 'competicoes' ? '' : ' sem-grupos'}`}>
        <h1>{area === 'competicoes' ? 'Brasileirão 2027' : TITULO[area]}</h1>
        {area === 'competicoes' && (
          <div className="grupos" role="group" aria-label="Grupo de competições">
            {GRUPOS.map(([id, nome]) => <button key={id} type="button" aria-pressed={id === grupo} onClick={() => abrir(COMPETICOES.find(c => c.grupo === id).id)}>{nome}</button>)}
          </div>
        )}
      </header>

      {area === 'competicoes' && (
        <>
          <nav className="competicoes" aria-label="Competição">
            {COMPETICOES.filter(c => c.grupo === grupo).map(c => <button key={c.id} type="button" aria-pressed={c.id === comp.id} onClick={() => setCompId(c.id)}>{c.nome}{c.aguardando && <span className="espera">em breve</span>}</button>)}
          </nav>
          {secoes.length > 0 && (
            <nav className="secoes" aria-label="Seções">
              {secoes.map(s => <button key={s.id} type="button" aria-current={s.id === atual.id ? 'page' : undefined} onClick={() => setSecao(s.id)}>{typeof s.nome === 'function' ? s.nome(comp) : s.nome}</button>)}
            </nav>
          )}
        </>
      )}

      <main>
        {erro && <p className="aviso">A simulação falhou: {erro}. Recarregue a página para tentar de novo.</p>}
        {area === 'competicoes' && eSeAtivo && !comp.aguardando && (
          <div className="aviso esese">
            <p><strong>E se.</strong> {[extras.length ? `${extras.length} ${extras.length === 1 ? 'placar digitado' : 'placares digitados'}` : null, modeloMudou ? 'modelo alterado nos Ajustes' : null].filter(Boolean).join(' e ')}: os números desta tela são seus, não os publicados.</p>
            <button type="button" className="botao" onClick={() => { limparPlacares(); setAjustes(AJUSTES_PADRAO); }}>Voltar ao publicado</button>
          </div>
        )}
        {area === 'competicoes' && (comp.aguardando ? (
          <div className="vazio">
            <h2>{comp.nome}: ainda sem números</h2>
            <p>{comp.aguardando}</p>
            {cal && <p className="apagado pequeno">Calendário da temporada: {cal.inicio === cal.fim ? `em ${dataBR(cal.inicio)}` : `de ${dataBR(cal.inicio)} a ${dataBR(cal.fim)}`}.</p>}
          </div>
        ) : !proj ? (
          <p className="estado" role="status">Simulando {N_SIMS_NAVEGADOR.toLocaleString('pt-BR')} temporadas da {comp.nome} com as suas mudanças…</p>
        ) : (
          <>
            <p className="estado">{comp.nome} {comp.ano}. {proj.tabelaOficial ? (proj.jogosRealizados ? `${proj.jogosRealizados} ${proj.jogosRealizados === 1 ? 'jogo' : 'jogos'} com placar.` : (comp.formato === 'final' ? 'Jogos marcados, nenhum disputado.' : comp.chave ? `${comp.chave.fase2 ? 'Fases prévias sorteadas' : 'Fase 1 sorteada'} pela Conmebol, nenhum jogo disputado; os grupos são sorteados a cada simulação.` : comp.tipo === 'copa' ? '1ª fase sorteada pela CBF, nenhum jogo disputado; as fases seguintes são sorteadas a cada simulação.' : 'Tabela oficial, nenhum jogo disputado.')) : comp.tipo === 'copa' ? 'Antes do sorteio oficial.' : 'Antes da tabela oficial.'}{cal ? (cal.inicio === cal.fim ? ` Em ${dataBR(cal.inicio).slice(0, 5)}.` : ` De ${dataBR(cal.inicio).slice(0, 5)} a ${dataBR(cal.fim).slice(0, 5)}.`) : ''} {chave ? 'Simulado no seu aparelho.' : `Projeção de ${dataHoraBR(PUBLICADA.geradoEm)}.`}</p>
            {comp.projetada && <div className="aviso"><p><strong>Projeção sobre projeção.</strong> {comp.projetada}</p></div>}
            <Conteudo key={comp.id} comp={comp} proj={proj} estado={estado} eSe={eSe} favorito={favorito} inicial={inicial.seed} leituraAdv={inicial.leituraAdv} />
          </>
        ))}
        {area === 'clube' && <Clube favorito={favorito} setFavorito={setFavorito} abrir={abrir} />}
        {area === '2028' && <Ano2028 favorito={favorito} inicial={inicial.ano2028} />}
        {area === 'ajustes' && <Ajustes tema={tema} setTema={setTema} direcao={direcao} setDirecao={setDirecao} favorito={favorito} setFavorito={setFavorito} ajustes={ajustes} setAjustes={setAjustes} nPlacares={extras.length} limparPlacares={limparPlacares} inicial={inicial.telaAjustes} />}
      </main>

      <nav className="barra" aria-label="Áreas">
        {AREAS.map(([id, nome, icone]) => (
          <button key={id} type="button" aria-current={area === id ? 'page' : undefined} onClick={() => { setArea(id); if (typeof window !== 'undefined') window.scrollTo(0, 0); }}>
            <svg viewBox="0 0 24 24" aria-hidden="true">{icone}</svg><span>{nome}</span>
          </button>
        ))}
      </nav>
    </div>
  );
}
