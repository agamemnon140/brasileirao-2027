# brasileirao-2027

Simulador Monte Carlo da temporada 2027 do futebol brasileiro. Em planejamento: o plano
ainda está sendo fechado e o app não existe aqui.

O que há hoje é só a **sonda de fontes** (`scripts/sonda/fontes.mjs`, workflow "Sonda de
fontes"): um disparo manual que mede, a partir do runner do GitHub, quais fontes oficiais
de resultados respondem a uma leitura comum e com o quê. Ela só lê e imprime, e não tenta
passar por proteção contra robôs: fonte que recusa é um resultado.

## O que a sonda mediu em 03/12/2026

| Fonte | Leitura a partir da Action | O que traz |
|---|---|---|
| API do site da CBF | Responde (HTTP 200) | Séries A a D e Copa do Brasil de 2018 a 2026. A Copa do Brasil vem inteira: 125 confrontos, ida e volta, com pênaltis. O mata-mata da Série D também. As edições de 2027 ainda não estão listadas. |
| JSON do site da FPF | Recusa (HTTP 403) | O site fica atrás de um desafio contra robôs, que barra tanto a leitura direta quanto um navegador automatizado no runner. Um navegador comum, numa máquina comum, lê normalmente. |
| Portal de jogos da Conmebol (`gol.conmebol.com`) | Recusa a leitura direta (HTTP 202, corpo vazio) | Página de desafio do firewall. |
| Site institucional da Conmebol (`www.conmebol.com`) | Responde (HTTP 200) | Páginas das copas e um endpoint próprio de jogos. Cobertura do endpoint: ver o log da sonda. |

Consequência para o plano: a CBF segue no modo de 2026 (Action lendo a API do site), agora
sem PDF. A FPF não pode ser lida pela Action; a ingestão do Paulistão precisa de outro
caminho, a decidir.

Antecessores: [`brasileiro-2026`](https://github.com/agamemnon140/brasileiro-2026) e
[`paulistao-2027`](https://github.com/agamemnon140/paulistao-2027).
