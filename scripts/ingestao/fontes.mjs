// Onde cada estadual é lido (14/12/2026; sonda de fontes, docs/DECISOES.md "Federações e a
// consulta da ESPN"). A ordem não importa: a regra é o mínimo de fontes concordando.
//
//   A1 (Paulistão)   ESPN + Wikipédia. A FPF recusa a Action (403); fica pelo Chrome do dono
//   A2               Wikipédia só (a ESPN não tem a A2): mínimo 1, marcado como fonte única
//   CARIOCA (RJ)     ESPN + Wikipédia. A Ferj responde mas, entre temporadas, não lista jogo:
//                    entra como terceira fonte quando mostrar um (1ª rodada em 13/01)
//   MINEIRO (MG)     FMF + ESPN
//   GAUCHO (RS)      FGF + ESPN
//   CB               API do site da CBF, fonte oficial e única (decisão 14: "CBF pela API do site,
//                    sem PDF"), mínimo 1. Só entra placar de jogo da chave já sorteada no app (a
//                    tabela da copa em competicoes.json); jogo fora dela fica no relatório.
//
// Carioca, Mineiro e Gaúcho ainda não são competições do app (o jogo a jogo é o passo seguinte
// do plano de 14/12): os jogos deles ficam em data/2027/estaduais_jogos.json, fora de
// resultados.json, para não mexer na projeção antes da hora.
import { espn, fmf, fgf, fgfFases, wikipedia, cbf } from './leitores.mjs';
import { edicoes } from '../coleta/cbf.mjs';

export const NAVEGADOR = {
  'User-Agent': 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/141.0.0.0 Safari/537.36',
  'Accept': 'application/json, text/html;q=0.9, */*;q=0.8',
  'Accept-Language': 'pt-BR,pt;q=0.9',
};
const WIKI_UA = { 'User-Agent': 'brasileirao-2027-ingestao/1.0 (https://github.com/agamemnon140/brasileirao-2027)' };
const ESPN = 'https://site.api.espn.com/apis/site/v2/sports/soccer';
const wikiUrl = p => 'https://pt.wikipedia.org/w/api.php?action=parse&prop=wikitext&format=json&redirects=1&page=' + encodeURIComponent(p);

// participantes: só para os estaduais que ainda não são competições do app (os do A1 e da A2 vêm
// de competicoes.json). Nomes do repositório; Americano, Brasil de Pelotas e Passo Fundo entram
// agora (subiram para 2027 e o repositório não os conhecia). O Minas do Sul (Varginha) é o
// Itabirito do repositório: a FMF lista pelo nome novo, a ESPN pelo antigo.
export const COMPETICOES = {
  A1: { uf: 'SP', nome: 'Paulistão A1', destino: 'resultados', minimo: 2, fontes: [{ tipo: 'espn', slug: 'bra.camp.paulista' }, { tipo: 'wikipedia', pagina: 'Campeonato Paulista de Futebol de 2027' }] },
  A2: { uf: 'SP', nome: 'Paulistão A2', destino: 'resultados', minimo: 1, fontes: [{ tipo: 'wikipedia', pagina: 'Campeonato Paulista de Futebol de 2027 - Série A2' }] },
  CARIOCA: { uf: 'RJ', nome: 'Carioca', destino: 'estaduais', minimo: 2, fontes: [{ tipo: 'espn', slug: 'bra.camp.carioca' }, { tipo: 'wikipedia', pagina: 'Campeonato Carioca de Futebol de 2027' }],
    participantes: ['Flamengo', 'Vasco', 'Bangu', 'Sampaio Corrêa-RJ', 'Volta Redonda', 'Nova Iguaçu', 'Fluminense', 'Botafogo', 'Madureira', 'Portuguesa-RJ', 'Boavista', 'Americano'] },
  CB: { nome: 'Copa do Brasil', destino: 'resultados', minimo: 1, chave: true, fontes: [{ tipo: 'cbf', sigla: 'CB' }] },
  MINEIRO: { uf: 'MG', nome: 'Mineiro', destino: 'estaduais', minimo: 2, fontes: [{ tipo: 'fmf', d: 1 }, { tipo: 'espn', slug: 'bra.camp.mineiro' }],
    participantes: ['Atlético-MG', 'Pouso Alegre', 'North', 'Tombense', 'Betim', 'Villa Nova', 'Cruzeiro', 'América-MG', 'URT', 'Uberlândia', 'Itabirito', 'Democrata SL'] },
  GAUCHO: { uf: 'RS', nome: 'Gaúcho', destino: 'estaduais', minimo: 2, fontes: [{ tipo: 'fgf', competicao: 23 }, { tipo: 'espn', slug: 'bra.camp.gaucho' }],
    participantes: ['Grêmio', 'Caxias', 'Guarany de Bagé', 'Passo Fundo', 'Monsoon', 'São José-RS', 'Internacional', 'Juventude', 'Brasil de Pelotas', 'Ypiranga-RS', 'Novo Hamburgo', 'São Luiz-RS'] },
};

async function texto(url, headers = NAVEGADOR) {
  const r = await fetch(url, { headers, redirect: 'follow', signal: AbortSignal.timeout(60000) });
  if (!r.ok) throw new Error(`HTTP ${r.status} em ${url}`);
  return r.text();
}

// Lê uma fonte: { fonte, jogos } ou { fonte, erro }. ano: temporada (2027).
export async function lerFonte(f, ano, buscar = texto) {
  try {
    if (f.tipo === 'espn') return { fonte: 'espn', jogos: espn(await buscar(`${ESPN}/${f.slug}/scoreboard?dates=${ano}`)) };
    if (f.tipo === 'fmf') return { fonte: 'fmf', jogos: fmf(await buscar(`https://fmf.com.br/Competicoes/ProxJogos.aspx?d=${f.d}`)).filter(j => !j.data || j.data.startsWith(String(ano))) };
    if (f.tipo === 'wikipedia') {
      const j = JSON.parse(await buscar(wikiUrl(f.pagina), WIKI_UA));
      if (!j.parse) return { fonte: 'wikipedia', erro: `página "${f.pagina}" não existe` };
      return { fonte: 'wikipedia', jogos: wikipedia(j.parse.wikitext['*'], ano) };
    }
    if (f.tipo === 'cbf') {
      const api = 'https://www.cbf.com.br/api/cbf', id = edicoes(JSON.parse(await buscar(`${api}/campeonatos/anos`)))[f.sigla]?.[String(ano)];
      if (!id) return { fonte: 'cbf', erro: `a CBF ainda não lista a edição de ${ano}` };
      const respostas = [];
      for (let r = 1, vazias = 0; r <= 8 && vazias < 2; r++) {
        const j = JSON.parse(await buscar(`${api}/jogos/campeonato/${id}/rodada/${r}/fase`));
        const n = (j.jogos || []).reduce((s, g) => s + (g.jogo || []).length, 0);
        if (n) { respostas.push(j); vazias = 0; } else vazias++;
      }
      return { fonte: 'cbf', jogos: cbf(respostas) };
    }
    if (f.tipo === 'fgf') {
      const base = `https://www.fgf.com.br/competicoes?categoria=profissional&competicao=${f.competicao}&ano=${ano}`;
      const h = await buscar(base);
      if (!new RegExp(`<option value="${ano}" selected`).test(h)) return { fonte: 'fgf', erro: `a FGF ainda não tem a edição de ${ano}` };
      const jogos = [];
      for (const fase of fgfFases(h)) jogos.push(...fgf(await buscar(fase.url)));
      return { fonte: 'fgf', jogos: jogos.length ? jogos : fgf(h) };
    }
    return { fonte: f.tipo, erro: 'tipo de fonte desconhecido' };
  } catch (e) {
    return { fonte: f.tipo, erro: e.message };
  }
}
