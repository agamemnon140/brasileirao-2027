# Visão de 2028: registro

Feito em 03/12/2026, a pedido do dono: "pode assumir algo para os resultados estaduais para
ter a visão 2028 completa já?". Complementa `docs/DECISOES.md` (decisão 20) e substitui o que
lá diz que Estados, Copas e Ranking de 2028 estão sem números: as quatro abas da área 2028
têm números desde esta data.

## O que foi assumido

1. **As regras de 2027 valem para 2028** (já era premissa do fechamento).
2. **Os estaduais, as copas estaduais e as copas regionais de 2027 repetem a classificação
   de 2026.** A classificação é a que o app de 2026 levantou (`EST_FILA_2027`, `CB27_UF`,
   `CB27_REG`), extraída por `scripts/fontes/extrair_app2026.cjs`. O **Paulistão A1 é a
   exceção**: como já é simulado, vale a classificação de cada temporada sorteada; a Copa
   Paulista repete 2026.
3. **Ranking Nacional de Clubes: exato desde 03/12/2026** (pedido do dono: "reconstruir ano
   a ano"). Os pontos de 2023 a 2026 de cada clube são refeitos dos jogos da CBF; só os de
   2027 são simulados. Ver "Ranking ano a ano", abaixo. A final da Copa do Brasil de 2026
   (Grêmio 1 × 2 Palmeiras, 06/12) entrou pela coleta da CBF em 11/12: o RNC 2027 refeito
   pela fórmula bate o publicado pela CBF em 244 de 246 clubes (os dois restantes são nomes
   diferentes do mesmo clube), e não sobra premissa em 2026.

Por que "repete 2026" e não um sorteio dos 27 estaduais: o simulador não tem os
participantes nem os formatos de 2027 dos outros 26 estados, e a força que ele dá a clubes
sem série nacional é igual dentro do estado, então o sorteio distribuiria as vagas quase por
igual. Repetir 2026 é uma premissa só, visível, e sai de cena sozinha: os estaduais de 2027
terminam até abril, e cada resultado real que entrar substitui a linha correspondente.

Desde 03/12/2026 há momentos agendados para isso (pedido do dono): seis datas do calendário
de 2027 em que o resultado real de cada estadual, copa estadual e copa regional entra em
`data/2027/fontes/estaduais_2027.json` e substitui a premissa, estado por estado. O roteiro
e as datas estão em `docs/ESTADUAIS_2027.md`.

## Como é calculado (`engine/ano2028.mjs`)

Séries A a D, Copa do Brasil, Libertadores, Sul-Americana e Paulistão A1 são sorteados
juntos, 20 mil vezes, e a cada temporada as regras de vaga são aplicadas ao conjunto. Os
jogos de cada competição são sorteados em separado, mas desde 05/12/2026 a forma é do clube
(`engine/forma.mjs`): cada clube tem um caminho só de forma no ano, pelas datas-base do
calendário da CBF, e a fase boa ou ruim dele vale para todas as competições que joga na mesma
época. É premissa (regra empírica, sem medida própria); o registro está em
`docs/DECISOES.md`, "A forma é do clube". O bloco sai em `projecao.json`, campo `ano2028`,
junto com a projeção (mais cerca de 40 segundos na Action).

| O quê | Regra | De onde veio |
|---|---|---|
| Séries A, B e C de 2028 | acessos e descensos de 2027; a Série C passa a 28 com os seis da Série D | já estava no app |
| Série D de 2028 (96) | 1. os dois que caem da Série C; 2. 64 vagas das federações, pela fila de cada estado, descendo quando o clube está nas Séries A a C ou sobe; 3. quem chegou à 3ª fase da Série D de 2027 e não subiu, se ainda não entrou; 4. o resto pelo ranking da CBF | `build2027Alloc` do app de 2026 (Art. 2º do regulamento da Série D); cotas de 2027: SP 4, oito estados com 3, os demais com 2 |
| Copa do Brasil de 2028 (128) | 20 da Série A; seis campeões (quatro copas regionais, Série D e Série C, passando ao seguinte quando o campeão está na Série A); 102 vagas dos estados (92 pelos estaduais, 10 por copas estaduais); fase de entrada pelo regulamento de 2027: os dois mais bem colocados da Série B que não subirem vão à 3ª fase, os campeões estaduais e os mais bem colocados no ranking (até 60) à 2ª, os outros 40 à 1ª | `buildCB2027` do app de 2026; fases pelo REC 2027 (desde 11/12/2026) |
| Libertadores e Sul-Americana de 2028 | campeão da Copa do Brasil e 1º a 4º do Brasileiro nos grupos; 5º e vice da Copa do Brasil na pré; campeão brasileiro da Libertadores ou da Sul-Americana abre uma vaga a mais; quem já tem vaga passa a sua adiante (a de campeão da Copa do Brasil, ao vice); só entra quem está na Série A de 2028; os seis seguintes vão à Sul-Americana | o que valeu de 2026 para 2027 |
| Ranking de 2028 | 5·P27 + 4·P26 + 3·P25 + 2·P24 + P23, com a escala de pontos da CBF (campeão: A 800, B 400, C 200, D 100; Copa do Brasil pela fase em que caiu). P23 a P26 refeitos dos jogos; P27 das temporadas sorteadas | `scripts/fontes/ranking_ano_a_ano.mjs` |

## Conferências

- **Vagas continentais**: aplicada à tabela final de 2026, com o Palmeiras campeão da
  Libertadores e o Boca da Sul-Americana, a regra dá os oito brasileiros da Libertadores de
  2027 que a imprensa publicou (seis nos grupos; Athletico-PR e Santos na pré) e os seis da
  Sul-Americana, ganhe quem ganhar a final da Copa do Brasil. Está em `test/ano2028.test.mjs`.
- **Fechamento**: em toda temporada sorteada as séries somam 20, 20, 28 e 96, a Copa do
  Brasil soma 128, a Sul-Americana 6 e a pré-Libertadores 2.
- **Séries A, B e C e as sete competições de 2027**: os números publicados não mudaram.

## Ranking ano a ano

A CBF publica só o total de cada clube. O do RNC 2026 é 5·P25 + 4·P24 + 3·P23 + 2·P22 + P21,
e cada P soma a série nacional (pela colocação geral final) e a Copa do Brasil (pela fase em
que o clube caiu). `scripts/fontes/ranking_ano_a_ano.mjs` refaz as colocações e as fases de
2021 a 2026 a partir dos jogos da API da CBF (`data/cbf`) e grava
`data/2027/fontes/ranking_ano_a_ano.json`.

**A régua, fixada antes:** o total refeito tem de ser igual ao publicado para todos os
clubes do RNC 2026, e nenhum clube com pontos de 2021 a 2025 pode ficar fora do publicado.
**Resultado: 235 de 235, sem sobra.** A soma simples dos cinco anos, que o app de 2026 tinha
reconstruído em agosto por outro caminho (classificações da Wikipédia), também bate nos 235.
O script não grava nada se a conferência não fechar, e o teste refaz a conta a cada execução.

O que a régua decidiu, porque as alternativas erram (`--alternativas`):

| Regra | Alternativa testada | Clubes que deixam de fechar |
|---|---|---|
| Série C, 3º ao 8º: os dois vices dos quadrangulares e depois os outros quatro, cada bloco pela campanha em todas as fases | campanha só nos quadrangulares | 14 |
| | posição no quadrangular (3º-4º vices, 5º-6º terceiros, 7º-8º quartos) | 13 |
| Série D, dentro de cada fase do mata-mata: campanha em todas as fases | campanha só na fase de grupos | 42 |
| Série C de 2021, 9º ao 20º: 5º contra 5º, 6º contra 6º… | os doze juntos pela campanha | 0 (a régua não separa as duas) |

O que não sai dos jogos está escrito em `MANUAL`, no script, cada item com a prova:

- **28 clubes com mais de um id na CBF** (viraram SAF ou foram recadastrados). Para 22, a
  soma dos ids dá o total publicado. Os outros seis só têm o id novo em 2026 (Confiança,
  Uberlândia, Brasil de Pelotas, Ituano, CRAC e Nova Iguaçu): valem pela continuidade até o
  RNC 2027 sair.
- **Um erro da fonte**: na Copa do Brasil de 2021 a API traz o CRB como mandante de um jogo
  que foi Sergipe 0 × 0 Cuiabá. Sem a troca, o Sergipe fica 25 pontos abaixo do publicado.
- **Fase preliminar da Série D de 2021**: quem caiu nela tem 10 pontos (é o que fecha para
  os quatro clubes).
- **Série A de 2026**: Mirassol 15º e Grêmio 16º, iguais em tudo até o confronto direto e
  separados por um cartão amarelo (96 a 97).
- **Série D de 2026**: o Goiatuba subiu no playoff (a API não traz os pênaltis). A colocação
  5º-6º para quem venceu o playoff e 7º-8º para quem perdeu é leitura do regulamento novo,
  ainda sem ranking publicado que a confirme; vale até 3 pontos em 2026 para quatro clubes.

**O que mudou em relação à aproximação:** a diferença mediana no que cada clube carrega para
2028 é de 15 pontos, e a maior, de 516 (Palmeiras). Além da estimativa de 2021, a base
antiga tinha dois erros em 2026, que vinham do app de 2026: a Série C entrava pela posição
na 1ª fase e não pela colocação final (o Maringá, campeão, tinha os pontos de 4º), e os
estreantes não tinham os pontos das primeiras fases da Copa do Brasil. No alto do ranking a
ordem muda pouco (Atlético-MG de 6º para 4º, Corinthians de 3º para 5º). Na Série D de 2028
muda muito, porque as vagas pelo ranking são decididas por poucos pontos: Rio Branco-ES de
0% para 94%, Ivinhema de 21% para 85%, Betim de 18% para 70%, Operário-MT de 96% para 30%,
Água Santa de 88% para 33%, Independência-AC de 68% para 1%.

De passagem, três clubes da Série D de 2027 que jogaram a de 2026 estavam sem o id da CBF
(GAS, ABECAT e São Joseense: a API os chama de Sampaio, AGRO ESPORTE SAF e Sãojoseense).
Foram ligados à mão e a composição agora para se isso se repetir. Nenhum número publicado
mudou: a força de partida da Série D não usa a campanha do ano anterior.

## Ranking da Conmebol (13/12/2026)

O Ranking de Clubes da Conmebol de 2028, que monta os potes da Libertadores e da Sul-Americana
de 2028, sai das mesmas temporadas sorteadas.

- Regra: `engine/rankingConmebol.mjs` (Manual de Clubes de 2026, seção 2.5).
- Base de cada clube: `data/2027/fontes/ranking_conmebol_ano_a_ano.json`, gerado por
  `npm run ranking-conmebol` a partir dos jogos de 2016 a 2026 e do ranking de 2026 publicado
  (`fontes/ranking_conmebol_2026_oficial.json`). Só grava se a performance refeita fechar com a
  publicada em todos os clubes (308 de 308).
- Pontos de 2027: a Libertadores e a Sul-Americana da temporada sorteada, com a Sul-Americana
  recebendo quem caiu naquela Libertadores; mais 50 pontos ao campeão da Série A.
- Campeões nacionais de 2027 dos outros nove países: sorteados a cada temporada pela chance de
  cada clube (`fontes/campeoes_nacionais.json`, de `npm run campeoes-nacionais`): a força do
  clube nas copas da Conmebol (pontos de 2016 a 2026, cada ano valendo 0,7 do seguinte, somados
  ao coeficiente histórico) e o nível de entrada nas copas. Medido nos títulos de 2018 a 2026.
- Limites: o sorteio do campeão nacional não conversa com as copas sorteadas; vaga sem dono não
  pontua; os campeões de 2026 da Colômbia (2º semestre), do Peru e da Bolívia ainda não entraram.
- Quando a Conmebol publicar o ranking de 2027: trocar a âncora (`base2028` passa a ser o total
  de 2027 menos um décimo de cada ano de 2017 a 2026, mais o histórico de 2017).

## O que sai (20.000 temporadas)

- **Libertadores de 2028**: Flamengo 72% (59% nos grupos), Palmeiras 64%, Cruzeiro 62%,
  Fluminense 50%, Bahia 49%, Athletico-PR 44%, Santos 43%. Em média 7,8 brasileiros. A vaga
  do Flamengo vem pelo Brasileiro em 41% das temporadas, pela Copa do Brasil em 17% e como
  campeão continental em 13%.
- **Sul-Americana de 2028**: quase plana, com quinze clubes entre 30% e 33%.
- **Série D de 2028**: 151 clubes com 1% ou mais. Das 96 vagas, 2 são de quem cai da Série
  C, 62,7 das federações, 8,8 da 3ª fase da Série D e 21,2 do ranking; 1,3 fica sem dono.
  Paulistas: São José-SP 89%, Portuguesa-SP 87%, Primavera-SP 77%, Capivariano 73%,
  Noroeste 69%, Juventus 66%, Velo Clube 63% (pelo ranking), XV de Piracicaba e Água Santa
  33% (pelo ranking).
- **Copa do Brasil de 2028**: 97 clubes com 99% ou mais. Vaga do Nordeste: Sport 43%,
  Vitória 26%, Fortaleza 22%, ABC 13% (os dois do meio só se caírem da Série A).
- **Estados**: São Paulo passa de 7 para 6,2 clubes na Série A, em média; Pernambuco, de 0
  para 0,5. São Paulo na Série A de 2028: 4 clubes em 5% das temporadas, 5 em 21%, 6 em 35%,
  7 em 28%, 8 em 10% e 9 em 1%.
- **Ranking**: Flamengo (1º a 3º) e Palmeiras (1º a 4º); depois Cruzeiro, Atlético-MG,
  Corinthians e Vasco, separados por menos de 70 pontos. Flamengo: 10.440 pontos já contados
  de 2023 a 2026 e de 14.125 a 16.445 no total, em 8 de cada 10 temporadas.

## Detalhe por clube e por estado (04/12/2026)

Toda linha da área 2028 abre um detalhe. O que o motor passou a guardar para isso:

| Campo | Onde | O que é |
|---|---|---|
| `estados[].dist.{A,B,C,D}` | por estado e série | `{ de, p }`: em que percentual das temporadas o estado tem `de`, `de + 1`... clubes na série. As pontas com menos de 0,05% ficam fora; a tela esconde o que tem menos de 0,5% |
| `ranking[].ja` | por clube | pontos já contados de 2023 a 2026, com os pesos de 2028 |
| `ranking[].q` | por clube | o total em sete quantis (5, 10, 25, 50, 75, 90 e 95%), em faixas de 10 pontos |
| `ranking[].p50` | por clube | a posição da temporada do meio |
| `libertadores[].via` | por clube | por onde vem a vaga: `titulo` (campeão da Libertadores ou da Sul-Americana de 2027), `copa` (campeão ou vice da Copa do Brasil) e `brasileiro`; somam a chance de ir |

O detalhe das séries e das copas usa também a projeção de 2027 do clube (posição na liga e
pontos). Nada disso mudou a conta: os totais de antes saem iguais, a menos do efeito dos
potes nas copas continentais.

## Limites

1. Com "repete 2026", a ordem da fila de cada estado é fixa: nenhum clube ganha ou perde
   lugar por ir bem ou mal no estadual de 2027. A incerteza que aparece vem das séries
   nacionais (a vaga desce na fila quando o dono sobe para a Série C ou já está nas Séries A
   a C), das copas e, em São Paulo, do Paulistão.
2. Ficam sem dono seis vagas da Copa do Brasil (copas estaduais de CE, MS, MT, PB, PR e SC
   sem campeão nos dados do app) e 1,3 da Série D (a da Copa Santa Catarina, e filas de
   estado que acabam antes de preencher a cota).
3. A Série D e as copas de 2027 que alimentam a conta ainda são lista e sorteio projetados.
4. No ranking, os pontos de 2027 de quem cai no mata-mata da Série D ou fica do 3º ao 8º
   na Série C entram pela média da faixa (a simulação não ordena a campanha dentro da
   fase): até 3 pontos por clube e por temporada sorteada. Não afeta as vagas da Série D
   pelo ranking, que são de clubes da 33ª colocação em diante, todos com 51 pontos.
5. Cotas das federações: as de 2027. As de 2028 saem do ranking de federações de dezembro
   de 2027, que não é projetado.

## Perguntas ao dono

1. Respondida em 03/12/2026: mantém "repete 2026" e agenda a entrada do resultado real
   (`docs/ESTADUAIS_2027.md`).
2. Respondida em 03/12/2026: reconstruir ano a ano. Feito.

A conferir em junho de 2027 (está no roteiro): o calendário de 2027 da CBF fala em "Copa do
Nordeste, Copa Verde e Copa Sul-Sudeste", e as regras de vaga usadas aqui têm quatro copas
regionais com campeão na Copa do Brasil (Nordeste, Norte, Centro-Oeste e Sul-Sudeste, as de
2026). Se o desenho mudou, a regra de 2028 vira pergunta ao dono.
