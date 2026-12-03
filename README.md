# brasileirao-2027

Simulador Monte Carlo da temporada 2027 do futebol brasileiro: Séries A a D, Copa do Brasil,
Libertadores, Sul-Americana e Paulistão. O plano foi fechado em 03/12/2026 e está em
[`docs/DECISOES.md`](docs/DECISOES.md), com o que foi medido naquele dia. O app ainda não
existe aqui; a construção não começou.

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
| Site institucional da Conmebol (`www.conmebol.com`) | Responde (HTTP 200) | Páginas das copas e um endpoint próprio de jogos, com placar e pênaltis, mas só os últimos 11 jogos de cada copa. |
| Fontes de terceiros (modo `terceiros`) | Wikipédia, ESPN e ge respondem | A Wikipédia traz os jogos do A1 e da A2 no texto; a ESPN lista os estaduais e as copas continentais, e a consulta de jogos ainda precisa ser acertada; no ge os jogos em formato legível por máquina não foram achados. |

Consequência para o plano: a CBF segue no modo de 2026 (Action lendo a API do site), agora
sem PDF. A FPF não pode ser lida pela Action; o Paulistão entra por duas fontes de terceiros
que precisam concordar, com a leitura sob demanda do JSON oficial como reserva.

Os scripts das medições de 03/12 estão em [`eval/rascunho-2026-12-03/`](eval/rascunho-2026-12-03/).

Antecessores: [`brasileiro-2026`](https://github.com/agamemnon140/brasileiro-2026) e
[`paulistao-2027`](https://github.com/agamemnon140/paulistao-2027).
