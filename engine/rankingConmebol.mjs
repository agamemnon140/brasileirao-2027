// O Ranking de Clubes da Conmebol: as regras, em números.
//
// Fonte: Manual de Clubes da Libertadores de 2026, seção 2.5 (a mesma tabela está no manual da
// Sul-Americana). O ranking soma, para cada clube, três parcelas:
//
//   performance   os dez anos mais recentes das duas copas, com o ano mais recente valendo 100%
//                 e cada ano anterior 10 pontos percentuais a menos (o décimo vale 10%)
//   histórico     tudo o que é mais antigo que a janela, sem depreciar, mas só título, vice,
//                 semifinal, vitórias e empates, a um décimo do valor
//   campeão local 50 pontos ao campeão nacional de cada ano da janela, com a mesma depreciação;
//                 com mais de um campeão no ano, os 50 são divididos em partes iguais
//
// Os pontos de fase são cumulativos: quem chega à semifinal leva grupos, oitavas, quartas e
// semifinal. Título e vice não se somam. Vitória e empate contam da fase de grupos em diante
// (pênaltis não são vitória). Conferido com o ranking de 2026 em scripts/fontes/ranking_conmebol.mjs.

export const REGRA = {
  lib: { campeao: 1000, vice: 500, semi: 300, quartas: 200, oitavas: 100, grupos: 100, previa: 25, vitoria: 80, empate: 40 },
  // na Sul-Americana, playoff e oitavas são uma linha só da tabela: 60 uma vez
  sula: { campeao: 600, vice: 300, semi: 180, quartas: 120, oitavas: 60, grupos: 60, previa: 15, vitoria: 48, empate: 24 },
};
export const HISTORICO = {
  lib: { campeao: 100, vice: 50, semi: 30, vitoria: 8, empate: 4 },
  sula: { campeao: 60, vice: 30, semi: 18, vitoria: 4.8, empate: 2.4 },
};
export const CAMPEAO_LOCAL = 50;
export const JANELA = 10;
// peso do ano `ano` no ranking que vale para `anoDoRanking` (o de 2028 fecha com os jogos de 2027)
export const peso = (ano, anoDoRanking) => { const idade = anoDoRanking - 1 - ano; return idade < 0 || idade >= JANELA ? 0 : (JANELA - idade) / JANELA; };

// Uma campanha: { previa, grupos, playoff, oitavas, quartas, semi, final, campeao, v, e }. `v` e
// `e` são vitórias e empates que contam (da fase de grupos em diante).
// Os pontos da fase preliminar são de quem a joga, passe ou não, nas duas copas. O manual chama a
// linha da Libertadores de "eliminação na fase preliminar", mas o ranking publicado só fecha
// dando os 25 também a quem passou (o Botafogo de 2017 e de 2024).
export function pontosDaCampanha(copa, c) {
  const R = REGRA[copa];
  let p = R.vitoria * (c.v || 0) + R.empate * (c.e || 0);
  if (c.previa) p += R.previa;
  if (c.grupos) p += R.grupos;
  if (c.oitavas || c.playoff) p += R.oitavas;
  if (c.quartas) p += R.quartas;
  if (c.semi) p += R.semi;
  if (c.campeao) p += R.campeao; else if (c.final) p += R.vice;
  return p;
}

// O ranking da FIFA para o Mundial de Clubes de 2029 (Conselho da FIFA, 17/12/2023, a regra do
// Mundial de 2025, mantida para 2029): só a Libertadores de 2025 a 2028, da fase de grupos em
// diante; 3 pontos por vitória, 1 por empate (pênaltis contam como empate) e 3 por fase alcançada
// (grupos, oitavas, quartas, semifinal e final; o título não soma fase). Desempate: o melhor
// resultado no período, o melhor resultado mais recente, o saldo e os gols. Vagas da Conmebol: os
// quatro campeões de 2025 a 2028 e os dois mais bem colocados no ranking que não forem campeões,
// com no máximo dois clubes por país (a não ser que o país tenha mais de dois campeões).
export const MUNDIAL = { fase: 3, vitoria: 3, empate: 1, vagasRanking: 2, porPais: 2 };
// As vagas da Conmebol em cada formato do Mundial (20/12/2026): `vagas` é o total (campeões e
// ranking; um clube que ganha duas vezes deixa a vaga a mais para o ranking) e `porPais`, o limite
// por país. 32 é a regra em vigor. 48 é HIPÓTESE: a FIFA estuda ampliar o Mundial de 2029, sem
// decisão nem divisão de vagas publicadas (anúncio esperado no Congresso de março de 2027); aqui a
// Conmebol leva as seis vagas na mesma proporção dos 48 (9) e o limite por país cai, como diz a
// proposta relatada pela imprensa.
export const FORMATOS_MUNDIAL = { 32: { vagas: 6, porPais: 2 }, 48: { vagas: 9, porPais: Infinity } };
export function pontosMundialDaCampanha(c) {
  if (!c.grupos) return 0;
  return MUNDIAL.fase * [c.grupos, c.oitavas, c.quartas, c.semi, c.final].filter(Boolean).length + MUNDIAL.vitoria * (c.v || 0) + MUNDIAL.empate * (c.e || 0);
}
// a melhor fase de uma campanha da Libertadores (0 = não chegou aos grupos ... 6 = campeão): o primeiro desempate
export const faseMundial = c => (c.campeao ? 6 : c.final ? 5 : c.semi ? 4 : c.quartas ? 3 : c.oitavas ? 2 : c.grupos ? 1 : 0);

// O que a mesma campanha vale depois que o ano sai da janela.
export function historicoDaCampanha(copa, c) {
  const H = HISTORICO[copa];
  let p = H.vitoria * (c.v || 0) + H.empate * (c.e || 0);
  if (c.semi) p += H.semi;
  if (c.campeao) p += H.campeao; else if (c.final) p += H.vice;
  return p;
}
