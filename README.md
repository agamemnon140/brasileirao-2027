# brasileirao-2027

Simulador Monte Carlo da temporada 2027 do futebol brasileiro. Em planejamento: o plano
ainda está sendo fechado e o app não existe aqui.

O que há hoje é só a **sonda de fontes** (`scripts/sonda/`, workflow "Sonda de fontes"):
um disparo manual que mede, a partir do runner do GitHub, quais fontes oficiais de
resultados respondem e como (API do site da CBF, JSON da FPF, portal de jogos da
Conmebol). Ela só lê e imprime; o resultado é o log do workflow.

Antecessores: [`brasileiro-2026`](https://github.com/agamemnon140/brasileiro-2026) e
[`paulistao-2027`](https://github.com/agamemnon140/paulistao-2027).
