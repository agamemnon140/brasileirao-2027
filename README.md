# brasileirao-2027

Simulador Monte Carlo da temporada 2027 do futebol brasileiro: Séries A a D, Copa do Brasil,
Libertadores, Sul-Americana e Paulistão, num app só. O plano, o que foi medido e o que foi
decidido estão em [`docs/DECISOES.md`](docs/DECISOES.md); os backtests, em
[`eval/RELATORIO.md`](eval/RELATORIO.md).

## Estado (03/12/2026)

| Parte | Situação |
|---|---|
| Motor de 2027 (`engine/`) | Força única por clube, partida pela regra do fechamento, todo jogo de toda competição alimenta a força. Paridade com o laço de 2026 verificada |
| Séries A, B e C; Paulistão A1 e A2 | Com números. O A1 já tem a tabela oficial; as outras estão em projeção pré-tabela |
| Série D, Copa do Brasil, Libertadores, Sul-Americana | Estrutura e motivo na tela; entram quando participantes, grupos e sorteios de 2027 saírem |
| Interface (`app/`) | Dois níveis de navegação, barra fixa (Clube, 2028, Ajustes), "e se" no aparelho, três direções de cor à escolha |
| Projeção (`scripts/projetar.mjs`, workflow "Publicar") | Calculada fora do navegador; arquivo de previsões desde a primeira |
| Ingestão de resultados de 2027 | Não feita. O porteiro (`scripts/porteiro.mjs`) já decide o que ler; falta ligar as fontes |
| Porteira de calibração (`eval/porteira.mjs`) | Fecha: zonas não pioram em 2022–2026 |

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
  momento. Competição cujas entradas não mudaram não é arquivada de novo.
- O que é premissa (regulamento de 2027 ainda não publicado) aparece como premissa na tela.

## Motor

| Arquivo | O que faz |
|---|---|
| `core.mjs`, `config.mjs`, `rng.mjs` | Núcleo portado do `brasileiro-2026`, sem alteração; paridade a 1e-12 |
| `liga.mjs` | O laço de liga de 2026, portado; fica para a paridade e para a porteira |
| `forca.mjs` | Força de partida pela regra e replay cronológico (o mesmo dos backtests) |
| `simulacao.mjs` | Fase de liga, desempate do regulamento, confronto de mata-mata |
| `sorteio.mjs` | Tabela provisória e sorteio de mando enquanto a oficial não sai |
| `competicoes.mjs` | Estado do modelo, formatos de cada competição, Monte Carlo |
| `projecao.mjs` | Das entradas ao que a tela mostra; composição de 2028; arquivo |

Regra herdada: `core.mjs` não muda de comportamento. Melhoria de modelo entra como parâmetro
de quem chama, depois de medida no `eval/`.

## Publicação

O workflow "Publicar" roda a cada push em `main`: refaz a projeção, guarda o que mudou,
compila e publica no GitHub Pages. Para isso o Pages do repositório precisa estar com a fonte
"GitHub Actions" (Settings → Pages). O app é instalável e abre sem rede depois da primeira
visita.

Antecessores: [`brasileiro-2026`](https://github.com/agamemnon140/brasileiro-2026) e
[`paulistao-2027`](https://github.com/agamemnon140/paulistao-2027).
