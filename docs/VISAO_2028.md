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
3. **Ranking Nacional de Clubes aproximado.** A CBF publica o total de cada clube, não os
   pontos de cada ano. Para 2028 saem da conta os pontos de 2021, que não estão em lugar
   nenhum do repositório; foram estimados por uma reta entre os dois números conhecidos de
   cada clube (o RNC 2026 e a soma de 2021 a 2025). O tamanho do erro não foi medido.

Por que "repete 2026" e não um sorteio dos 27 estaduais: o simulador não tem os
participantes nem os formatos de 2027 dos outros 26 estados, e a força que ele dá a clubes
sem série nacional é igual dentro do estado, então o sorteio distribuiria as vagas quase por
igual. Repetir 2026 é uma premissa só, visível, e sai de cena sozinha: os estaduais de 2027
terminam até abril, e cada resultado real que entrar substitui a linha correspondente.

## Como é calculado (`engine/ano2028.mjs`)

Séries A a D, Copa do Brasil, Libertadores, Sul-Americana e Paulistão A1 são sorteados
juntos, 20 mil vezes, e a cada temporada as regras de vaga são aplicadas ao conjunto. As
competições continuam sorteadas em separado (o clube não leva a fase boa de uma para a
outra); o que se junta são os resultados. O bloco sai em `projecao.json`, campo `ano2028`,
junto com a projeção (mais cerca de 35 segundos na Action).

| O quê | Regra | De onde veio |
|---|---|---|
| Séries A, B e C de 2028 | acessos e descensos de 2027; a Série C passa a 28 com os seis da Série D | já estava no app |
| Série D de 2028 (96) | 1. os dois que caem da Série C; 2. 64 vagas das federações, pela fila de cada estado, descendo quando o clube está nas Séries A a C ou sobe; 3. quem chegou à 3ª fase da Série D de 2027 e não subiu, se ainda não entrou; 4. o resto pelo ranking da CBF | `build2027Alloc` do app de 2026 (Art. 2º do regulamento da Série D); cotas de 2027: SP 4, oito estados com 3, os demais com 2 |
| Copa do Brasil de 2028 (128) | 20 da Série A; seis campeões (quatro copas regionais, Série D e Série C, passando ao seguinte quando o campeão está na Série A); 102 vagas dos estados (92 pelos estaduais, 10 por copas estaduais); os 66 mais bem colocados no ranking entram na 2ª fase | `buildCB2027` do app de 2026 |
| Libertadores e Sul-Americana de 2028 | campeão da Copa do Brasil e 1º a 4º do Brasileiro nos grupos; 5º e vice da Copa do Brasil na pré; campeão brasileiro da Libertadores ou da Sul-Americana abre uma vaga a mais; quem já tem vaga passa a sua adiante (a de campeão da Copa do Brasil, ao vice); só entra quem está na Série A de 2028; os seis seguintes vão à Sul-Americana | o que valeu de 2026 para 2027 |
| Ranking de 2028 | 5·P27 + 4·P26 + 3·P25 + 2·P24 + P23, com a escala de pontos da CBF (campeão: A 800, B 400, C 200, D 100; Copa do Brasil pela fase em que caiu) | `buildRNC` do app de 2026 |

## Conferências

- **Vagas continentais**: aplicada à tabela final de 2026, com o Palmeiras campeão da
  Libertadores e o Boca da Sul-Americana, a regra dá os oito brasileiros da Libertadores de
  2027 que a imprensa publicou (seis nos grupos; Athletico-PR e Santos na pré) e os seis da
  Sul-Americana, ganhe quem ganhar a final da Copa do Brasil. Está em `test/ano2028.test.mjs`.
- **Fechamento**: em toda temporada sorteada as séries somam 20, 20, 28 e 96, a Copa do
  Brasil soma 128, a Sul-Americana 6 e a pré-Libertadores 2.
- **Séries A, B e C e as sete competições de 2027**: os números publicados não mudaram.

## O que sai (20.000 temporadas)

- **Libertadores de 2028**: Flamengo 72% (60% nos grupos), Palmeiras 63%, Cruzeiro 62%,
  Fluminense 50%, Bahia 48%, Athletico-PR 44%, Santos 43%. Em média 7,8 brasileiros.
- **Sul-Americana de 2028**: quase plana, com quinze clubes entre 30% e 33%.
- **Série D de 2028**: 152 clubes com 1% ou mais. Das 96 vagas, 2 são de quem cai da Série
  C, 62,7 das federações, 8,8 da 3ª fase da Série D e 21,2 do ranking; 1,3 fica sem dono.
  Paulistas: São José-SP 89%, Água Santa 88% (pelo ranking), Portuguesa-SP 87%,
  Primavera-SP 74%, Capivariano 73%, Noroeste 69%, Juventus 66%.
- **Copa do Brasil de 2028**: 97 clubes com 99% ou mais. Vaga do Nordeste: Sport 43%,
  Vitória 26%, Fortaleza 22%, ABC 13% (os dois do meio só se caírem da Série A).
- **Estados**: São Paulo passa de 7 para 6,2 clubes na Série A, em média; Pernambuco, de 0
  para 0,5.
- **Ranking**: Flamengo e Palmeiras entre 1º e 3º; Corinthians, Cruzeiro, Vasco e
  Atlético-MG em seguida.

## Limites

1. Com "repete 2026", a ordem da fila de cada estado é fixa: nenhum clube ganha ou perde
   lugar por ir bem ou mal no estadual de 2027. A incerteza que aparece vem das séries
   nacionais (a vaga desce na fila quando o dono sobe para a Série C ou já está nas Séries A
   a C), das copas e, em São Paulo, do Paulistão.
2. Ficam sem dono seis vagas da Copa do Brasil (copas estaduais de CE, MS, MT, PB, PR e SC
   sem campeão nos dados do app) e 1,3 da Série D (a da Copa Santa Catarina, e filas de
   estado que acabam antes de preencher a cota).
3. A Série D e as copas de 2027 que alimentam a conta ainda são lista e sorteio projetados.
4. O ranking tem a aproximação dos pontos de 2021 e, para clube fora do RNC 2026, não tem os
   pontos de Copa do Brasil de quem caiu antes da 5ª fase em 2026. O exato pede reconstruir
   os pontos de cada ano (2022 a 2025) com os jogos da CBF que o repositório já tem e
   conferir com os 235 clubes do RNC 2026; não foi feito.
5. A final da Copa do Brasil de 2026 (06/12) entra no ranking como valor esperado.
6. Cotas das federações: as de 2027. As de 2028 saem do ranking de federações de dezembro
   de 2027, que não é projetado.

## Perguntas ao dono

1. A premissa "repete 2026" serve, ou prefere sortear os estaduais com a força do modelo
   (mais incerteza, menos informação sobre clubes pequenos)?
2. Vale reconstruir os pontos ano a ano para o ranking ficar exato?
