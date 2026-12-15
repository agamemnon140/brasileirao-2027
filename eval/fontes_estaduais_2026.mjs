// As fontes dos estaduais concordam? Temporada 2026 inteira, com as páginas brutas coletadas em
// 14/12/2026 (ramo eval/estaduais-brutos, data/brutos/estaduais). Mesma tradução de nomes e mesma
// junção da ingestão (scripts/ingestao), com mínimo 2.
//
//   node eval/fontes_estaduais_2026.mjs [pasta dos brutos]   ->  eval/out/fontes_estaduais_2026.txt
//
// A FMF não entrou: a página do Mineiro de 2026 só abre pelo seletor de temporada, e a leitura
// pela Action devolveu a página sem os jogos. A do Mineiro de 2027 (e a do Módulo II de 2026, com
// placares) lê normalmente: o leitor da FMF é conferido nos testes.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as L from '../scripts/ingestao/leitores.mjs';
import { tradutor } from '../scripts/ingestao/nomes.mjs';
import { juntar } from '../scripts/ingestao/juntar.mjs';

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const B = process.argv[2] || path.join(RAIZ, 'data', 'brutos', 'estaduais');
const ler = f => fs.readFileSync(path.join(B, f), 'utf8');
const espnArq = e => `site.api.espn.com_apis_site_v2_sports_soccer_bra.camp.${e}_scoreboard_dates_2026.json`;
const fgfArq = f => `fgf.com.br_competicoes_categoria_profissional_situacao_ativas_q_competicao_23_ano_2026_fase_${f}.html`;

// Participantes de 2026, com os nomes do repositório (RJ, MG e RS: a classificação de 2026 em
// data/2027/base2028.json; SP: o A1 de 2026).
const base = JSON.parse(fs.readFileSync(path.join(RAIZ, 'data/2027/base2028.json'), 'utf8'));
const de2026 = uf => base.copaDoBrasil.ufs[uf].estadual.ordem;
const ESTADUAIS = {
  'Paulistão A1': { part: ['Palmeiras', 'Corinthians', 'São Paulo', 'Santos', 'Novorizontino', 'Red Bull Bragantino', 'Portuguesa-SP', 'Capivariano', 'Guarani', 'Botafogo-SP', 'Mirassol', 'Primavera-SP', 'São Bernardo', 'Noroeste', 'Ponte Preta', 'Velo Clube'],
    fontes: { espn: () => L.espn(ler(espnArq('paulista'))), wikipedia: () => L.wikipedia(ler('wiki_Campeonato_Paulista_de_Futebol_de_2026.json'), 2026) } },
  Carioca: { part: de2026('RJ'), fontes: { espn: () => L.espn(ler(espnArq('carioca'))), wikipedia: () => L.wikipedia(ler('wiki_Campeonato_Carioca_de_Futebol_de_2026.json'), 2026) } },
  Gaúcho: { part: de2026('RS'), fontes: { espn: () => L.espn(ler(espnArq('gaucho'))), fgf: () => ['3746', '3844', '3845', '3856', '3857', '3879'].flatMap(f => L.fgf(ler(fgfArq(f)))) } },
  Mineiro: { part: de2026('MG'), fontes: { espn: () => L.espn(ler(espnArq('mineiro'))) } },
};

const linhas = [`Fontes dos estaduais de 2026: concordância jogo a jogo (gerado em ${new Date().toISOString().slice(0, 10)})`, ''];
for (const [nome, e] of Object.entries(ESTADUAIS)) {
  const t = tradutor(e.part), porFonte = {}, erros = new Set();
  for (const [f, lerJogos] of Object.entries(e.fontes)) {
    porFonte[f] = [];
    for (const j of lerJogos()) {
      const a = t(j.casa), b = t(j.fora);
      if (a.erro || b.erro) { erros.add(`${f}: ${a.erro || b.erro}`); continue; }
      porFonte[f].push({ ...j, casa: a.nome, fora: b.nome });
    }
  }
  const r = juntar(porFonte, { minimo: 2 });
  const porFonteN = Object.entries(porFonte).map(([f, js]) => `${f} ${js.filter(j => j.encerrado).length}`).join(', ');
  linhas.push(`${nome}: jogos encerrados por fonte: ${porFonteN}`);
  linhas.push(`  concordam (2+ fontes, mesmo placar): ${r.gravar.length} | divergem: ${r.divergencias.length} | só numa fonte: ${r.aguardando.length}`);
  for (const d of r.divergencias) linhas.push(`    DIVERGE ${d.data} ${d.fase} ${d.casa} x ${d.fora}: ${d.detalhe}`);
  for (const d of r.aguardando) linhas.push(`    uma fonte ${d.data} ${d.fase} ${d.casa} x ${d.fora}: ${d.detalhe}`);
  for (const x of erros) linhas.push(`    NOME ${x}`);
  linhas.push('');
}
const saida = linhas.join('\n');
fs.mkdirSync(path.join(RAIZ, 'eval', 'out'), { recursive: true });
fs.writeFileSync(path.join(RAIZ, 'eval', 'out', 'fontes_estaduais_2026.txt'), saida + '\n');
console.log(saida);
