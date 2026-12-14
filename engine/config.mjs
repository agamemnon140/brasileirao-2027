// Configuração padrão do MODELO, copiada do DEFAULT_CFG do brasileiro-2026 (v4.89), menos
// o bloco `lambdas`, que lá é por série nacional. Aqui gols esperados e peso do mando são
// propriedade de cada competição (ver engine/competicoes.mjs quando existir) e só mudam
// com evidência do backtest.
export const CFG_MODELO = {
  targetRatio: 3.0,
  homeAdv: 100,
  drift: 15,
  // Quanto do desvio acumulado pelo drift sobra a cada rodada futura: 1 = tudo (passeio livre);
  // menor que 1, o desvio volta à força de partida. `null` = o de cada clube, que é o da série
  // dele (o campo `volta` da liga em data/2027/definicoes.json, decidido em 04/12/2026: 0,95 nas
  // Séries A, B e C; quem não tem o campo, ou não tem série, fica com 1) em qualquer competição
  // (regra de 05/12/2026: engine/forma.mjs). Um número aqui vale para todos (é o ajuste da tela).
  volta: null,
  // A volta do clube estrangeiro, que não tem série: 0,95 = preso, como um clube de Série A
  // (é clube de primeira divisão do seu país). Decisão do dono em 05/12/2026, depois de ver o
  // efeito da primeira versão da regra, que o deixava solto (1): a soma do título dos
  // brasileiros na Libertadores projetada ia de 55% para 46%; preso, vai a 61%
  // (docs/DECISOES.md, "A forma é do clube").
  voltaDoEstrangeiro: 0.95,
  // Ajuste "time sem objetivo" nas rodadas finais (decisão 5: m 1,23). `null` = o de cada
  // competição (o campo `semObjetivo` em data/2027/definicoes.json: Séries A e B); `false`
  // desliga em todas (é o ajuste da tela).
  semObj: null,
  // Ida e volta (engine/mataMata.mjs, 14/12/2026): `null` = o do arquivo de parâmetros (campo
  // mataMata: ida com menos gols e volta com o elástico); `false` desliga (é o ajuste da tela).
  mataMata: null,
  defaultAlpha: 'conservador',
  alphas: {
    conservador: { atk: 0.05, def: 0.08, kElo: 16, label: 'Conservador' },
    base: { atk: 0.10, def: 0.16, kElo: 32, label: 'Base' },
    agressivo: { atk: 0.20, def: 0.32, kElo: 48, label: 'Agressivo' }
  },
  mnMM: 1.35,
  maxSpread: 5.0,
  c0Log: { on: false, cMax: 0.50, cMin: 0.10, mid: 190, steep: 70 }
};
