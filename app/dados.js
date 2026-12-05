// O que o app carrega: as entradas da temporada (as mesmas que a Action usa), a projeção
// publicada e a série da Evolução. Tudo entra no pacote; sem rede o app abre igual.
import clubes from '../data/2027/clubes.json';
import parametros from '../data/2027/parametros.json';
import competicoes from '../data/2027/competicoes.json';
import resultados from '../data/2027/resultados.json';
import publicada from '../data/2027/projecao.json';
import evolucao from '../data/2027/evolucao.json';
import escudos from '../data/2027/escudos.json';
import calendario from '../data/2027/fontes/calendario_cbf.json';

export const ENTRADAS = { clubes: clubes.clubes, parametros, competicoes: competicoes.competicoes, resultados: resultados.jogos };
export const COMPETICOES = ENTRADAS.competicoes;
export const PUBLICADA = publicada;
export const EVOLUCAO = evolucao.competicoes;
// Endereço do escudo de cada clube (o app não guarda as imagens): scripts/coleta/escudos.mjs.
export const ESCUDOS = escudos.escudos;
// Datas-base de cada rodada e de cada fase de copa (CBF, 09/10/2026).
export const CALENDARIO = calendario;
export const GRUPOS = [['nacional', 'Nacional'], ['copas', 'Copas'], ['estadual', 'Estadual']];
// Clubes que a pessoa pode escolher: os brasileiros com nome (fora as vagas em aberto e os estrangeiros).
export const CLUBES = Object.keys(ENTRADAS.clubes).filter(t => !ENTRADAS.clubes[t].vaga && !ENTRADAS.clubes[t].pais).sort((a, b) => a.localeCompare(b, 'pt-BR'));
