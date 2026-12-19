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
//   A (Série A)      a mesma API da CBF, também fonte única (19/12/2026). Lê só as rodadas que ainda têm
//                    jogo sem placar no app: pega o placar, a remarcação e o jogo antecipado.
//
// datas: true = além do placar, guarda o dia e a hora que a fonte dá (data/2027/datas_cbf.json, que
// scripts/compor2027.mjs põe na tabela do app). É o que faz o porteiro cobrar no dia certo.
//
//   PARANAENSE (PR), CATARINENSE (SC), PERNAMBUCANO (PE), BAIANO (BA), CEARENSE (CE), GOIANO (GO)
//                    federação + ge (15/12/2026). A ESPN não tem nenhum dos seis
//
// Todas são competições do app e gravam em data/2027/resultados.json. Estadual lido antes de entrar no
// app usa destino 'estaduais' (data/2027/estaduais_jogos.json, fora da projeção), como Carioca, Mineiro
// e Gaúcho até 14/12/2026 e os seis até 15/12.
import { espn, fmf, fgf, fgfFases, wikipedia, cbf, ge, fpfPr, fcfSc, porFases, fbf, fbfFases, fcfCe } from './leitores.mjs';
import { edicoes } from '../coleta/cbf.mjs';

export const NAVEGADOR = {
  'User-Agent': 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/141.0.0.0 Safari/537.36',
  'Accept': 'application/json, text/html;q=0.9, */*;q=0.8',
  'Accept-Language': 'pt-BR,pt;q=0.9',
};
const WIKI_UA = { 'User-Agent': 'brasileirao-2027-ingestao/1.0 (https://github.com/agamemnon140/brasileirao-2027)' };
const ESPN = 'https://site.api.espn.com/apis/site/v2/sports/soccer';
const wikiUrl = p => 'https://pt.wikipedia.org/w/api.php?action=parse&prop=wikitext&format=json&redirects=1&page=' + encodeURIComponent(p);

// Os participantes de cada competição vêm de competicoes.json (todas são competições do app desde
// 14/12/2026, noite; antes, Carioca, Mineiro e Gaúcho tinham a lista aqui e gravavam em
// estaduais_jogos.json). O Minas do Sul (Varginha) é o Itabirito do repositório: a FMF lista pelo
// nome novo, a ESPN pelo antigo.
export const COMPETICOES = {
  A1: { uf: 'SP', nome: 'Paulistão A1', destino: 'resultados', minimo: 2, fontes: [{ tipo: 'espn', slug: 'bra.camp.paulista' }, { tipo: 'wikipedia', pagina: 'Campeonato Paulista de Futebol de 2027' }] },
  A2: { uf: 'SP', nome: 'Paulistão A2', destino: 'resultados', minimo: 1, fontes: [{ tipo: 'wikipedia', pagina: 'Campeonato Paulista de Futebol de 2027 - Série A2' }] },
  CARIOCA: { uf: 'RJ', nome: 'Carioca', destino: 'resultados', minimo: 2, fontes: [{ tipo: 'espn', slug: 'bra.camp.carioca' }, { tipo: 'wikipedia', pagina: 'Campeonato Carioca de Futebol de 2027' }] },
  A: { nome: 'Série A', destino: 'resultados', minimo: 1, chave: true, datas: true, porRodada: true, fontes: [{ tipo: 'cbf', sigla: 'A' }] },
  CB: { nome: 'Copa do Brasil', destino: 'resultados', minimo: 1, chave: true, datas: true, fontes: [{ tipo: 'cbf', sigla: 'CB' }] },
  MINEIRO: { uf: 'MG', nome: 'Mineiro', destino: 'resultados', minimo: 2, fontes: [{ tipo: 'fmf', d: 1 }, { tipo: 'espn', slug: 'bra.camp.mineiro' }] },
  GAUCHO: { uf: 'RS', nome: 'Gaúcho', destino: 'resultados', minimo: 2, fontes: [{ tipo: 'fgf', competicao: 23 }, { tipo: 'espn', slug: 'bra.camp.gaucho' }] },
  // Os ids são os das edições de 2027 nos sites das federações, vistos em 15/12/2026. `fases` traduz
  // o rótulo da federação quando normalizarFase não basta.
  PARANAENSE: { uf: 'PR', nome: 'Paranaense', destino: 'resultados', minimo: 2, fontes: [{ tipo: 'fpfpr', id: 103 }, { tipo: 'ge', pagina: 'pr/futebol/campeonato-paranaense' }] },
  CATARINENSE: { uf: 'SC', nome: 'Catarinense', destino: 'resultados', minimo: 2, fontes: [{ tipo: 'fcfsc', id: 735 }, { tipo: 'ge', pagina: 'sc/futebol/campeonato-catarinense' }] },
  // 3º ao 6º jogam a "Segunda Fase" em ida e volta antes da semifinal
  PERNAMBUCANO: { uf: 'PE', nome: 'Pernambucano', destino: 'resultados', minimo: 2, fases: [[/^segunda fase/, 'fase2']], fontes: [{ tipo: 'fpfpe', id: 1904 }, { tipo: 'ge', pagina: 'pe/futebol/campeonato-pernambucano' }] },
  BAIANO: { uf: 'BA', nome: 'Baiano', destino: 'resultados', minimo: 2, fontes: [{ tipo: 'fbf', competicao: 1 }, { tipo: 'ge', pagina: 'ba/futebol/campeonato-baiano' }] },
  CEARENSE: { uf: 'CE', nome: 'Cearense', destino: 'resultados', minimo: 2, fontes: [{ tipo: 'fcfce', id: 439 }, { tipo: 'ge', pagina: 'ce/futebol/campeonato-cearense' }] },
  // a FGF-GO ainda não abriu a edição de 2027 no site (só o PDF da tabela): o id é achado na lista do ano
  GOIANO: { uf: 'GO', nome: 'Goiano', destino: 'resultados', minimo: 2,
    // "2ª Fase", "Play-Off - 5º a 8º Colocado": o ª e o º continuam no rótulo (daí o \D)
    fases: [[/^1\D fase/, 'liga'], [/^2\D fase/, 'quartas'], [/^3\D fase/, 'semis'], [/^fase final play-?off|copa goias.*\bfinal/, 'copa-goias-final'], [/copa goias|^play-?off.*5\D a 8\D/, 'copa-goias-semis'], [/^fase final/, 'final']],
    fontes: [{ tipo: 'fgfgo', titulo: /1ª Divisão/ }, { tipo: 'ge', pagina: 'go/futebol/campeonato-goiano' }] },
};
// FPF-PE e FGF-GO usam o mesmo sistema: a página da competição lista as fases, e cada aba pede os jogos dela (POST).
const POR_FASES = {
  fpfpe: { base: 'https://www.fpf-pe.com.br/pt/competicoes/', jogos: 'jogos_ajax_ver2.php' },
  fgfgo: { base: 'https://www.fgf.esp.br/pt/competicoes/', jogos: 'jogos_ajax_ver3.php' },
};
const FORM = { ...NAVEGADOR, 'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8', 'X-Requested-With': 'XMLHttpRequest' };

// Leitura comum, GET ou (com corpo) o POST que a própria página faz. Queda de conexão ou erro 5xx é
// tentado de novo até duas vezes (em 15/12/2026 a FBF caiu numa leitura e respondeu na seguinte);
// recusa (4xx) é resposta e não se repete.
export async function texto(url, headers = NAVEGADOR, corpo = null, { tentativas = 3, pausa = 15000 } = {}) {
  for (let k = 1; ; k++) {
    let erro;
    try {
      const r = await fetch(url, { headers, redirect: 'follow', signal: AbortSignal.timeout(60000), ...(corpo ? { method: 'POST', body: new URLSearchParams(corpo) } : {}) });
      if (r.ok) return await r.text();
      erro = new Error(`HTTP ${r.status} em ${url}`); if (r.status < 500) throw Object.assign(erro, { definitivo: true });
    } catch (e) { erro = e; }
    if (erro.definitivo || k >= tentativas) throw erro;
    await new Promise(ok => setTimeout(ok, pausa));
  }
}

// Lê uma fonte: { fonte, jogos } ou { fonte, erro }. ano: temporada (2027). fases: o mapa da competição.
export async function lerFonte(f, ano, buscar = texto, fases = undefined) {
  try {
    // só jogo do ano da edição: o Pernambucano de 2027 começou em 2026, com o turno dos pequenos
    const doAno = js => js.filter(j => !j.data || j.data.startsWith(String(ano)));
    if (f.tipo === 'ge') return { fonte: 'ge', jogos: doAno(ge(await buscar(`https://ge.globo.com/${f.pagina}/`), { fases })) };
    if (f.tipo === 'fpfpr') return { fonte: 'fpfpr', jogos: doAno(fpfPr(await buscar(`https://federacaopr.com.br/campeonato/profissional/${ano}/${f.id}/`), { fases })) };
    if (f.tipo === 'fcfsc') return { fonte: 'fcfsc', jogos: doAno(fcfSc(await buscar(`https://fcf.com.br/competicoes/${ano}/${f.id}/`), { fases })) };
    if (POR_FASES[f.tipo]) {
      const { base, jogos } = POR_FASES[f.tipo];
      let id = f.id;
      if (!id) {
        const lista = await buscar(base, { ...FORM, Referer: base }, { exercicio: String(ano) });
        id = ([...lista.matchAll(/jogos\.php\?q=(\d+)"[^>]*>\s*([^<]*)/g)].find(m => f.titulo.test(m[2]) && !/sub|femin/i.test(m[2]) && m[2].includes(String(ano))) || [])[1];
        if (!id) return { fonte: f.tipo, erro: `a federação ainda não abriu a edição de ${ano} no site` };
      }
      const pag = `${base}jogos.php?q=${id}`, h = await buscar(pag), respostas = [];
      for (const m of h.matchAll(/<a[^>]*data-id="(\d+)"[^>]*data-fase="(\d+)"[^>]*data-rodada="(\d+)"[^>]*>\s*([^<]*)/g)) {
        const r = JSON.parse(await buscar(base + jogos, { ...FORM, Referer: pag }, { idcampeonato: m[1], idfase: m[2], rodada: m[3] }));
        respostas.push({ nome: m[4].trim(), html: r.html || '' });
      }
      if (!respostas.length) return { fonte: f.tipo, erro: `a página ${pag} não lista as fases` };
      return { fonte: f.tipo, jogos: doAno(porFases(respostas, ano, { fases })) };
    }
    if (f.tipo === 'fbf') {
      const fasesDaPagina = fbfFases(await buscar(`https://www.fbf.org.br/competicoes/${f.competicao}/${ano}`)), jogos = [];
      if (!fasesDaPagina.length) return { fonte: 'fbf', erro: `a FBF ainda não lista as fases da edição de ${ano}` };
      for (const x of fasesDaPagina) jogos.push(...fbf(await buscar(x.url), x.nome, { fases }));
      return { fonte: 'fbf', jogos: doAno(jogos) };
    }
    if (f.tipo === 'fcfce') {
      const api = 'https://www.futebolcearense.com.br/2023/api/v2/?route=', porFase = [];
      for (const x of JSON.parse(await buscar(`${api}phases&championshipId=${f.id}&orderBy=fase_id&direction=ASC`)))
        porFase.push({ nome: x.phase, rodadas: JSON.parse(await buscar(`${api}games-byRound&phase=${x.id}&championship=${f.id}&orderBy=data_hora&relation=homeTeam,awayTeam,round,referee,stadium,broadcastingStation`)) });
      return { fonte: 'fcfce', jogos: doAno(fcfCe(porFase, { fases })) };
    }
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
      // liga: as rodadas pedidas (f.rodadas); copa: da 1ª em diante, até duas vazias seguidas
      for (let k = 0, vazias = 0; k < (f.rodadas ? f.rodadas.length : 8) && (f.rodadas || vazias < 2); k++) {
        const r = f.rodadas ? f.rodadas[k] : k + 1;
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
