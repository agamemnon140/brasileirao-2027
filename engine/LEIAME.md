# Motor

`core.mjs`, `config.mjs` e `rng.mjs` são cópias sem alteração do
[`paulistao-2027`](https://github.com/agamemnon140/paulistao-2027) no commit `917c69c`,
que por sua vez é o porte fiel das funções puras do `brasileiro-2026`. O teste
`test/paridade.test.mjs` compara cada função com vetores gerados pelo motor original
(`test/dourado/nucleo.json`) e exige igualdade a 1e-12.

Regra herdada: nenhuma mudança de comportamento entra em `core.mjs`. Melhoria de modelo
entra como parâmetro de quem chama, depois de medida no `eval/`.

O resto do motor do Paulistão (liga, formato, semente) chega com o esqueleto do app; os
backtests de dezembro de 2026 só precisam do núcleo.
