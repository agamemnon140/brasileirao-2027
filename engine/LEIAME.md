# Motor

`core.mjs`, `config.mjs` e `rng.mjs` são cópias sem alteração do
[`paulistao-2027`](https://github.com/agamemnon140/paulistao-2027) no commit `917c69c`,
que por sua vez é o porte fiel das funções puras do `brasileiro-2026`. `liga.mjs` é o laço de
liga de lá, também sem alteração. `test/paridade.test.mjs` compara cada função do núcleo com
vetores gerados pelo motor original (`test/dourado/nucleo.json`) e exige igualdade a 1e-12.

Regra herdada: nenhuma mudança de comportamento entra em `core.mjs`. Melhoria de modelo
entra como parâmetro de quem chama, depois de medida no `eval/`.

O motor de 2027 fica por cima, em arquivos próprios:

- `forca.mjs`: a força única do clube. A partida sai de uma regra (`rhoDePartida`) com os
  números do fechamento de 03/12/2026; o `replay` é o que os backtests usaram.
- `simulacao.mjs`: fase de liga, desempate e mata-mata sobre a força pronta.
  `test/simulacao.test.mjs` exige que, com uma liga só, ele dê a mesma tabela que `liga.mjs`
  em cada simulação.
- `competicoes.mjs` e `projecao.mjs`: formatos, Monte Carlo e o que a tela mostra.
- `mataMata.mjs`: o confronto de ida e volta (14/12/2026): os dois jogos em blocos de 5 minutos,
  com quem está atrás no placar do confronto se lançando, e a ida com menos gols; os placares
  reais de mata-mata dos formatos de liga (`doConfronto`). `confronto` (em
  `simulacao.mjs`) o usa quando recebe `mm`; sem ele, os dois jogos são Poisson comuns.
- `copas.mjs`: o que tem sorteio e mata-mata longo (Série D, Copa do Brasil, Libertadores,
  Sul-Americana). Sorteia os confrontos a cada temporada com um gerador à parte, aplica o
  drift por data de jogo e, nas continentais, a altitude. `test/copas.test.mjs` confere a
  chave da Série D com os jogos de 2026 da CBF.
