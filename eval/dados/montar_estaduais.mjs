// Carioca, Mineiro e Gaúcho de 2022 a 2026, da ESPN, no formato dos backtests.
//
//   node eval/dados/montar_estaduais.mjs <pasta com as respostas da ESPN>
//
// As respostas são as de `scoreboard?dates=AAAA` (scripts/coleta/estaduais_brutos.mjs, ramo
// eval/estaduais-historico, coletadas pela Action em 14/12/2026). Grava
// data/estaduais/<UF>/<ano>.json com os jogos encerrados, os nomes como a ESPN escreve, a fase
// normalizada (scripts/ingestao/leitores.mjs) e os pênaltis quando houve.
import fs from 'node:fs';
import path from 'node:path';
import { espn } from '../../scripts/ingestao/leitores.mjs';
import { RAIZ } from '../lib/dados.mjs';

const ESTADOS = { RJ: 'carioca', MG: 'mineiro', RS: 'gaucho' }, ANOS = [2022, 2023, 2024, 2025, 2026];
const pasta = process.argv[2];
if (!pasta) { console.error('uso: node eval/dados/montar_estaduais.mjs <pasta>'); process.exit(1); }
for (const [uf, slug] of Object.entries(ESTADOS)) for (const ano of ANOS) {
  const arq = path.join(pasta, `site.api.espn.com_apis_site_v2_sports_soccer_bra.camp.${slug}_scoreboard_dates_${ano}.json`);
  const bruto = JSON.parse(fs.readFileSync(arq, 'utf8')), lidos = espn(bruto);
  if ((bruto.events || []).length >= 100) throw new Error(`${uf} ${ano}: a ESPN devolveu ${bruto.events.length} jogos, o teto da consulta; a temporada pode estar cortada`);
  const jogos = lidos.filter(g => g.encerrado && g.gc !== null && g.gf !== null).map(g => ({ data: g.data, casa: g.casa, fora: g.fora, gc: g.gc, gf: g.gf, fase: g.fase, ...(g.penC != null ? { penC: g.penC, penF: g.penF } : {}) }))
    .sort((a, b) => a.data.localeCompare(b.data) || a.casa.localeCompare(b.casa));
  const out = { fonte: `ESPN, bra.camp.${slug}, scoreboard?dates=${ano}`, coletadoEm: '2026-12-14', encerrados: jogos.length, foraDaConta: lidos.length - jogos.length, obs: 'Fora da conta: jogos que a ESPN não marca como encerrados (em 2023, seis do Carioca seguem "agendados" com placar).', jogos };
  fs.mkdirSync(path.join(RAIZ, 'data', 'estaduais', uf), { recursive: true });
  fs.writeFileSync(path.join(RAIZ, 'data', 'estaduais', uf, `${ano}.json`), JSON.stringify(out, null, 0).replace(/\},\{/g, '},\n{') + '\n');
  console.log(`${uf} ${ano}: ${jogos.length} jogos encerrados${out.foraDaConta ? `, ${out.foraDaConta} sem placar` : ''}`);
}
