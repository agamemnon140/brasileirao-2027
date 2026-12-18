# brasileirao-2027

Simulador Monte Carlo da temporada 2027 do futebol brasileiro: Séries A a D, Copa do Brasil,
Libertadores, Sul-Americana e Paulistão, num app só. O plano, o que foi medido e o que foi
decidido estão em [`docs/DECISOES.md`](docs/DECISOES.md); os backtests, em
[`eval/RELATORIO.md`](eval/RELATORIO.md).

## Estado (04/12/2026)

| Parte | Situação |
|---|---|
| Motor de 2027 (`engine/`) | Força única por clube, partida pela regra do fechamento, todo jogo de toda competição alimenta a força. Paridade com o laço de 2026 verificada |
| Séries A, B e C; Paulistão A1 e A2 | Com números. A1 e A2 já têm a tabela oficial; as Séries A, B e C estão em projeção pré-tabela |
| Série D | Com números, sobre lista e sorteio projetados pelo app de 2026; cada simulação sorteia os confrontos de novo e a tela avisa em todas as seções. Falta a chave oficial, quando sair |
| Libertadores, Sul-Americana | Participantes fechados e fases prévias com a chave e os mandos do sorteio da Conmebol de 17/12/2026 (18/12): os jogos estão em Jogos, com placar para digitar. Os grupos saem em 17/03/2027; até lá cada simulação sorteia os seus, com os potes prováveis do ranking oficial |
| Copa do Brasil | Lista oficial (CBF, 07/12/2026), regulamento e sorteio da 1ª fase (10/12): os 20 jogos estão em Jogos, com placar para digitar. Da 2ª à 4ª fase cada simulação sorteia pela proximidade do regulamento (800 km, sem mesmo estado nem dois da Série B na 2ª, os oito da 3ª mandam); na 5ª, os 16 primeiros do ranking da CBF contra os outros 16 |
| Interface (`app/`) | Dois níveis de navegação, barra fixa (Clube, 2028, Ajustes), "e se" no aparelho, três direções de cor (Gramado é o padrão). Tabelas que ordenam pelo cabeçalho, sigla do estado ao lado do clube, detalhe por clube e por estado na área 2028 |
| Projeção (`scripts/projetar.mjs`, workflow "Publicar") | Calculada fora do navegador; arquivo de previsões desde a primeira |
| Ingestão de resultados de 2027 | Não feita. O porteiro (`scripts/porteiro.mjs`) já decide o que ler; falta ligar as fontes |
| Porteira de calibração (`eval/porteira.mjs`) | Fecha: zonas não pioram em 2022–2026 |
| Visão de 2028 (`engine/ano2028.mjs`, [`docs/VISAO_2028.md`](docs/VISAO_2028.md)) | Séries, estados, copas e ranking de 2028, com as regras de vaga aplicadas a cada temporada sorteada. Dez estaduais de 2027 são simulados jogo a jogo; os outros 17 são sorteados a partir da classificação de 2026 até o resultado real entrar, nos momentos de [`docs/ESTADUAIS_2027.md`](docs/ESTADUAIS_2027.md). Ranking com os pontos de cada ano refeitos dos jogos e conferidos com o RNC 2026 da CBF (235 de 235 clubes) |
| Drift (`eval/drift.mjs`, `eval/longa.mjs`, `eval/horizonte_series.mjs`) | Decidido em 04/12: drift 15, preso à força de partida (volta de 0,95) nas Séries A, B e C e solto na Série D, nas copas e no Paulistão. Em 20 temporadas da Série A ele abre demais antes da 1ª rodada (faixa de 80% contém 92%; 9 quedas anunciadas entre os quatro primeiros do ano anterior, 2 ocorridas). A forma que volta à força de partida (0,95) tira boa parte disso (84% e 6 quedas) e passa 1 pp do limite numa faixa de dentro da temporada. Por série, em 2022–2026 (`eval/horizonte_series.mjs`): acerta também a B, tanto faz na C, e na D é o solto que acerta; o drift zero fecha demais em toda parte. A volta é de cada competição (`definicoes.json`) e a tela deixa soltar ou prender todas. Nas copas (`eval/copas_horizonte.mjs`, 30 cortes de 2022–2026) nenhuma forma previu melhor que a solta e o drift 30 é pior: ficam soltas |
| Ranking da Conmebol de 2028 (`engine/rankingConmebol.mjs`, `scripts/fontes/ranking_conmebol.mjs`) | Na visão de 2028, aba Ranking. Pontos de cada ano refeitos dos jogos das duas copas de 2016 a 2026 e conferidos com os rankings de 2026 e de 2027 publicados (308 de 308 clubes em cada um); os de 2027 saem das temporadas sorteadas. Os campeões nacionais dos outros nove países são sorteados por uma chance estimada (`scripts/fontes/campeoes_nacionais.mjs`), medida nos títulos de 2018 a 2026 |
| Potes das copas continentais | Grupos sorteados com os potes prováveis, pelo ranking da Conmebol de 2027 refeito dos jogos, que fecha com o oficial de 14/12/2026 nas 308 linhas (total e posição) |

## Rodar

Node 22.12 ou mais novo. O motor, os backtests e a projeção não têm dependências; a
interface tem cinco (React, React DOM, Vite, o plugin de React e a fonte Archivo).

```bash
npm ci
npm run dev                         # interface em http://localhost:5173
npm test                            # motor, dados, formatos, projeção publicada, interface
npm run build                       # gera dist/ (não vai para o git; a Action publica)
npm run compor                      # regrava data/2027/clubes.json e competicoes.json
node scripts/projetar.mjs           # mostra a projeção
node scripts/projetar.mjs --gravar  # grava projecao.json, predictions.jsonl e evolucao.json
node scripts/porteiro.mjs           # quais competições têm jogo encerrado sem placar
node eval/porteira.mjs              # porteira de calibração (cerca de dois minutos)
node eval/calibracao_copas_2027.mjs # Libertadores e Sul-Americana sorteadas contra 2017–2026, por bloco de país (15 segundos)
node eval/copas_horizonte.mjs       # backtest das copas, 2022–2026: drift, e calibração por país e por confronto (quatro minutos)
node eval/elite.mjs                 # a elite brasileira está subestimada? Série A 2007–2026 e copas 2022–2026 (um minuto e meio)
node eval/memoria_longa.mjs         # o G4 de quatro anos no motor: ajuste conjunto e guardas M1 e M2 (um minuto); M3 é a porteira
node eval/libertadores.mjs          # a Libertadores como medida de receita na força de partida (dez segundos)
node eval/brasil_paises.mjs         # Brasil × outros países depois do G4: degraus refeitos e força por copa (um minuto)
node eval/forca_estrangeiros.mjs    # força própria de cada estrangeiro pelo ranking da Conmebol (um minuto); no motor desde 14/12
node eval/mata_mata.mjs             # mata-mata das copas: mando por país e um efeito próprio, por cima da força própria
node eval/por_copa.mjs              # degrau do estrangeiro diferente na Libertadores e na Sul-Americana; grupos da Libertadores (um minuto e meio)
node eval/libertadores_degrau.mjs   # degrau só na Libertadores para os de fora do Brasil e da Argentina, calibrado em dez temporadas (um minuto e meio)
node eval/g4_ou_libertadores.mjs    # o G4 de quatro anos contra o bônus de quem joga a Libertadores, na base longa (um minuto)
node eval/libertadores_fases.mjs    # degrau dos de fora na Libertadores, um nos grupos e outro no mata-mata (meio minuto)
node eval/flamengo_palmeiras.mjs    # só Flamengo e Palmeiras (ou G4 em três de quatro anos) no lugar do G4 (um minuto)
node eval/confrontos_libertadores.mjs  # mata-mata da Libertadores, Brasil ou Argentina × os outros, 2017–2026, por cenário (meio minuto)
node eval/memoria_intervalo.mjs     # quanta memória do ano anterior, e a memória que cresce quando o intervalo entre campeonatos encurta (segundos)
node eval/porteira.mjs --bonus      # a porteira de calibração com a partida do motor (sem o G4, com o bônus de Flamengo e Palmeiras)
node eval/drift.mjs                 # estudo do drift alternativo (cerca de sete minutos)
node scripts/fontes/extrair_app2026.cjs ../brasileiro-2026   # Série D projetada
npm run ranking                                              # pontos do ranking da CBF ano a ano, conferidos com o publicado
npm run ranking-conmebol                                     # pontos do ranking da Conmebol ano a ano, conferidos com o publicado
npm run campeoes-nacionais                                   # chance de título nacional nos outros nove países (cerca de dois minutos)
```

## Como os números chegam à tela

```
data/cbf/2026  ──compor2027──▶  clubes.json, competicoes.json ─┐
definicoes.json, fontes/, parametros.json ─────────────────────┤
resultados.json (jogos de 2027) ───────────────────────────────┤
                                                               ▼
                    engine/: força de partida ▶ replay dos jogos reais ▶ Monte Carlo
                                                               │
               scripts/projetar.mjs --gravar (a Action "Publicar", a cada push em main)
                                                               ▼
                    projecao.json · predictions.jsonl · evolucao.json ──▶ app/
```

O app abre com a projeção publicada. O navegador só simula no "e se": um placar digitado na
tela Jogos, ou o modelo alterado nos Ajustes, refaz as chances da competição aberta no
aparelho, com as mesmas funções de `engine/`.

- `data/2027/definicoes.json` é o único arquivo de competição editado à mão (formato, gols,
  zonas, premissas). `clubes.json` e `competicoes.json` são gerados; o teste falha se
  estiverem defasados.
- `data/2027/parametros.json` é cópia de `eval/out/consolidado.json`: o que vai ao ar é o que
  foi medido.
- `predictions.jsonl` só cresce: cada linha é o que o modelo dizia de uma competição num
  momento. Competição cujas entradas não mudaram, ou cujos números saíram iguais, não é
  arquivada de novo.
- `data/2027/fontes/` guarda o que não sai dos jogos da CBF: sorteio e tabela do Paulistão,
  a Série D projetada pelo app de 2026 (gerada, não editar), a Copa do Brasil oficial (lista,
  sorteio da 1ª fase, RNC 2027 e sede de cada clube, digitados com as fontes) e os
  participantes das copas continentais (digitados, com as fontes). Também o ranking da
  CBF: o RNC 2026 como publicado, os pontos de cada clube ano a ano (gerado; só é gravado
  se a soma der o total publicado) e `estaduais_2027.json`, onde o resultado real de cada
  estadual de 2027 entra à mão, com fonte, nos momentos de `docs/ESTADUAIS_2027.md`.
- O que é premissa (regulamento de 2027 ainda não publicado) aparece como premissa na tela.

## Motor

| Arquivo | O que faz |
|---|---|
| `core.mjs`, `config.mjs`, `rng.mjs` | Núcleo portado do `brasileiro-2026`, sem alteração; paridade a 1e-12 |
| `liga.mjs` | O laço de liga de 2026, portado; fica para a paridade e para a porteira |
| `forca.mjs` | Força de partida pela regra e replay cronológico (o mesmo dos backtests) |
| `simulacao.mjs` | Fase de liga, desempate do regulamento, confronto de mata-mata |
| `sorteio.mjs` | Tabela provisória e sorteio de mando enquanto a oficial não sai |
| `competicoes.mjs` | Estado do modelo, formatos das ligas e do Paulistão, Monte Carlo |
| `copas.mjs` | Sorteios, mata-mata da Série D, Copa do Brasil, Libertadores e Sul-Americana, altitude |
| `projecao.mjs` | Das entradas ao que a tela mostra; composição de 2028; arquivo |
| `ano2028.mjs` | As competições de 2027 sorteadas juntas e as regras de vaga de 2028: Série D, copas, estados e ranking |
| `rankingConmebol.mjs` | A tabela de pontos do Ranking de Clubes da Conmebol: fases, vitórias, pesos por ano e histórico |

Regra herdada: `core.mjs` não muda de comportamento. Melhoria de modelo entra como parâmetro
de quem chama, depois de medida no `eval/`.

## Publicação

O workflow "Publicar" roda a cada push em `main`: refaz a projeção, guarda o que mudou,
compila e publica no GitHub Pages. Para isso o Pages do repositório precisa estar com a fonte
"GitHub Actions" (Settings → Pages). O app é instalável e abre sem rede depois da primeira
visita.

Antecessores: [`brasileiro-2026`](https://github.com/agamemnon140/brasileiro-2026) e
[`paulistao-2027`](https://github.com/agamemnon140/paulistao-2027).
