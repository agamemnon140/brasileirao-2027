// Entrada para o teste: monta o app em texto, sem navegador.
import { renderToString } from 'react-dom/server';
import App from './App.jsx';
import historico from '../data/2027/historico.json';
import { semearHistorico } from './historico.jsx';
semearHistorico(historico);
export { ENTRADAS, PUBLICADA, COMPETICOES, EVOLUCAO, CLUBES, ESCUDOS } from './dados.js';
export { SECOES, rodadaAtual } from './secoes.jsx';
export { quandoBR } from './pecas.jsx';
export { fraseDosEstaduais, rodadasAntesDeCopa } from './areas.jsx';

export const renderizar = inicial => renderToString(<App inicial={inicial} />);
