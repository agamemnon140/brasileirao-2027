# Backtests de dezembro de 2026: Copa do Brasil, copas continentais, Paulistão e xG

Feito em 03/12/2026, no ramo `eval/backtests-dez-2026`. Régua fixada pelo dono antes de
qualquer número (R1, abaixo). O estudo de xG **não rodou**: a regra R2 pede xG de verdade e
a coleta não tem fonte de xG por jogo; o substituto por finalizações não foi usado.

## Em uma tela

| Pergunta | Resultado pela R1 | Tamanho |
|---|---|---|
| Degrau do país para clube estrangeiro | **Passa** | Brier −0,035 nos jogos continentais; −0,050 em Brasil × estrangeiro |
| **Altitude do jogo** (quanto o visitante sobe), por cima do degrau do país | **Passa** | −0,0127 [−0,0200; −0,0053], 4 de 4 anos. La Paz para clube do nível do mar: gols do mandante ×2,2, do visitante ×0,45 |
| Ordem do clube dentro do país, por cima do degrau | Não passa, por um fio | −0,0020, IC [−0,0040; +0,0000]; melhora nos 4 anos e em 2026 |
| Mando diferente por país | Não passa | −0,0011, 2 de 4 anos |
| Memória do ano anterior e ajuste de quem subiu, **só na Série A** | **Passa** (variante definida depois de ver os cortes) | −0,0011 em todos os jogos; −0,0039 nos da Série A |
| Memória e troca de divisão em todas as séries | Não passa, por 0,0001 | −0,0013, IC [−0,0027; +0,0001]; 2026 confirma (−0,0045) |
| Degrau do estado (Série D e clubes sem série) | Não passa | −0,0002 sobre a anterior |
| Mando da Copa do Brasil: 0,60 contra 0,652 | Empate | pelos gols 0,605 [0,579; 0,631]; pelo Brier não se distingue |
| Peso da Copa do Brasil na força: 0 · 0,5 · 1,5 · 2 contra 1 | Nenhum bate o 1 | 1,5 e 2 pioram; 0 e 0,5 empatam |
| Peso do jogo continental na força do brasileiro: 0 · 0,5 contra 1 | Nenhum bate o 1 | diferenças abaixo de 0,0005 |
| Um motor só (brasileiro entra na copa continental com a força do motor) | Não piora; ganho não fecha o intervalo | −0,0026 [−0,0058; +0,0006] |
| **Desenho de partida fechado**: A com memória e promovido; B com G12 e rebaixado; C sem ajuste; D com rebaixado, estreante e estado pela metade | **Passa** | −0,0015 sobre a variante só-Série-A; −0,0026 sobre todos iguais; passa em A, B e D separadamente |
| **Degrau paulista** (clube de SP de divisão baixa acima da média nacional da divisão) | **Passa** | −0,0017 em todos os jogos; −0,0103 nos do Paulistão |
| Peso do estadual na força: 0 · 0,5 · 1,5 · 2 contra 1 | Nenhum bate o 1 | 0, 1,5 e 2 pioram; 0,5 empata |
| Peso menor do estadual só para clubes da Série A: 0 · 0,5 contra 1 | Nenhum bate o 1 | diferenças abaixo de 0,0001 |
| Desconto do clube de Série A dentro do Paulistão (elenco de pré-temporada) | Não passa sozinho | −0,0003; nos gols mede 0,20 ± 0,07 e protege os degraus nacionais (seção 5) |

Brier por jogo: soma dos três desfechos, menor é melhor. Intervalos de 95%.

## A régua (R1)

Uma candidata é adotada, contra a base, se:

- (a) a melhora agregada do Brier por jogo em 2022–2025 tem intervalo de 95% que exclui o
  zero, cada ano previsto com parâmetros ajustados nos outros três;
- (b) melhora em pelo menos 3 dos 4 anos;
- (c) não piora em 2026, que só confirma (previsto com parâmetros de 2022–2025);
- (d) passa na porteira de calibração;
- empate → fica a mais simples.

Duas leituras que a regra não fixava e que foram fixadas no código antes de rodar
(`eval/lib/metricas.mjs`): em (c) vale a leitura estrita, média da diferença em 2026 menor
ou igual a zero; em (d), o erro de calibração (três desfechos por jogo, faixas de 10 pontos)
no agregado 2022–2026 não pode subir mais de 0,5 ponto percentual. O intervalo é por
reamostragem de jogos, 4 mil réplicas, semente fixa.

## Dados

| Base | Fonte | Jogos |
|---|---|---|
| Séries A a D, 2021–2026 | API do site da CBF | 1.484 em 2021, 1.486 por ano em 2022–2025, 1.590 em 2026 |
| Copa do Brasil, 2022–2026 | API do site da CBF | 122 por ano; 154 em 2026 |
| Libertadores e Sul-Americana, 2022–2026 | Wikipédia em inglês | 155 + 157 por ano |

Tudo coletado pelo workflow "Coletar dados", sem trabalho manual. 2021 só serve para saber
de onde cada clube veio em 2022.

**Identidade dos clubes.** A CBF dá id novo ao clube que vira SAF, e às vezes os dois ids
convivem no mesmo ano. Ligar pelo nome erra (dois Américas, Vasco do Rio e do Acre, Portuguesa
e Portuguesa Santista). A regra usada: mesmo nome, mesma cidade e UF do estádio, e nunca na
mesma competição do mesmo ano. Liga 27 clubes; um à mão (Brasil de Pelotas). O teste
`test/dados.test.mjs` exige o que os regulamentos exigem: 20/20/20/64 clubes por série (96 na
D em 2026), 4 sobem e 4 caem em cada divisa, ninguém estreia fora da Série D.

## Como foi medido

1. **Degraus** (divisão, memória, país): Poisson log-linear nos anos de treino,
   `gols = exp(mu + mando + força própria − força adversária)`. Dentro de uma liga o degrau
   da divisão se cancela; quem o identifica são os jogos entre divisões da Copa do Brasil.
2. **Previsão do ano de fora**: o motor de 2026 (`calcL`, `updR`, `calcProbs`, sem tocar)
   prevê cada jogo em ordem de data com a força da véspera e atualiza com o placar. Ligas e
   copas no mesmo replay; a força do clube é uma só.
3. **Paridade**: reduzido a uma liga, o replay reproduz os λ do walk-forward do
   `brasileiro-2026` nos 370 jogos da Série A de 2026 (`test/replay.test.mjs`).

Fixos em todas as variantes: preset Conservador, `pesoCasa` 0,60 nas ligas e totais A 2,46,
B 2,13, C 2,23, D 2,31 (decisão 5). A força ρ é o logaritmo: ataque = e^ρ, defesa = e^−ρ; a
razão de gols entre dois clubes é e^(2·diferença de ρ).

## 1. Força de partida dos clubes brasileiros

Base K0: todos iguais dentro da divisão. Em todos os jogos (6.432 em 2022–2025, 1.744 em 2026):

| Candidata | 2022–2025 | Anos | 2026 | R1 |
|---|---|---|---|---|
| K1: + memória por série | −0,0008 [−0,0018; +0,0003] | 3/4 | −0,0030 [−0,0051; −0,0009] | não |
| K2: + troca de divisão | −0,0013 [−0,0027; +0,0001] | 3/4 | −0,0045 [−0,0072; −0,0018] | não |
| K3: + degrau do estado | −0,0015 [−0,0032; +0,0003] | 3/4 | −0,0051 [−0,0092; −0,0009] | não |
| KA: memória e "subiu" só na Série A | −0,0011 [−0,0018; −0,0003] | 4/4 | −0,0016 [−0,0032; −0,0000] | **adota** |
| K2 sobre KA (B, C e D também) | −0,0002 [−0,0013; +0,0009] | 3/4 | −0,0028 [−0,0050; −0,0007] | não |

K2 contra K0, série por série (leitura, não regra):

| Série | 2022–2025 | Anos | 2026 |
|---|---|---|---|
| A | −0,0039 [−0,0070; −0,0006] | 4/4 | −0,0078 [−0,0148; −0,0010] |
| B | −0,0008 [−0,0024; +0,0009] | 4/4 | −0,0028 [−0,0058; +0,0000] |
| C | +0,0010 [−0,0013; +0,0033] | 1/4 | +0,0006 [−0,0024; +0,0037] |
| D | −0,0004 [−0,0034; +0,0026] | 2/4 | −0,0071 [−0,0126; −0,0019] |

O ganho do ano anterior está na Série A. Em B, C e D não aparece em 2022–2025; aparece em
2026 na B e na D. É o mesmo desenho do estudo de novembro, feito com eventos de zona: lá a
semente do ano anterior ajudou em 3 de 4 temporadas na Série A e em 1 ou 2 de 4 na C e na D,
sem passar na regra de então. **KA foi definida depois de ver esses cortes**: passa na regra,
mas não foi escolhida às cegas.

**Dentro da Série D**, peça por peça, contra KA (pergunta do dono: a D fica sem ajuste de
rebaixado, de estreante e de estado?). Só os jogos da Série D:

| Acrescenta na D | 2022–2025 | Anos | 2026 |
|---|---|---|---|
| Caiu da C e estreia na D | −0,0013 [−0,0035; +0,0009] | 4/4 | −0,0035 [−0,0076; +0,0006] |
| Memória do ano anterior | +0,0007 [−0,0014; +0,0028] | 2/4 | −0,0041 [−0,0079; −0,0004] |
| Os dois | −0,0004 [−0,0034; +0,0026] | 2/4 | −0,0070 [−0,0125; −0,0019] |
| Os dois e o degrau do estado | −0,0015 [−0,0053; +0,0028] | 3/4 | −0,0092 [−0,0184; +0,0002] |
| Só o degrau do estado | −0,0017 [−0,0048; +0,0016] | 3/4 | −0,0047 [−0,0129; +0,0039] |

Pela letra da régua, nenhum entra: em 2022–2025 o intervalo não fecha. Mas 2026 é o único
ano com a Série D de 96 clubes, o formato de 2027, e nele os ajustes somados melhoram a D
com intervalo fechado e baixam o erro de calibração da D de 1,9 para 1,1 a 1,2 ponto. A régua
foi escrita sem prever a troca de formato; a decisão é do dono.

**Dentro das Séries B e C**, do mesmo jeito (só os jogos de cada série, contra KA):

| Peça | Série B, 2022–2025 | Anos | 2026 | Série C, 2022–2025 | Anos | 2026 |
|---|---|---|---|---|---|---|
| Rebaixado e promovido | −0,0010 [−0,0025; +0,0005] | 4/4 | −0,0020 | +0,0009 [−0,0007; +0,0025] | 2/4 | +0,0009 |
| Memória | +0,0003 [−0,0004; +0,0009] | 2/4 | −0,0008 | −0,0001 [−0,0018; +0,0017] | 3/4 | −0,0004 |
| Estado de origem | +0,0008 [−0,0004; +0,0019] | 0/4 | −0,0016 | −0,0014 [−0,0046; +0,0020] | 4/4 | −0,0021 |

- **Série B: há efeito de quem trocou de divisão.** O rebaixado da A parte +0,10 ± 0,03 acima
  e o promovido da C, −0,07 ± 0,03 abaixo; a previsão melhora nos 4 anos e em 2026. É
  pequeno: sozinho, o intervalo não fecha. Memória não acrescenta; estado piora nos 4 anos.
- **Série C: não há.** Rebaixado da B 0,00 ± 0,04, promovido da D −0,03 ± 0,04, e o ajuste
  piora a previsão. O estado melhora nos 4 anos sem fechar o intervalo, mas com um clube por
  estado em média ele é quase um degrau de clube.

Juntando a troca de divisão onde ela aparece (A, B e D), em todos os jogos: sobre KA, −0,0006
[−0,0014; +0,0002], 4 de 4 anos, 2026 −0,0014 [−0,0030; +0,0002] — de novo por um fio. Sobre
"todos iguais", o mesmo desenho passa em tudo (−0,0017 [−0,0028; −0,0005], 4 de 4 anos, 2026
−0,0030 [−0,0053; −0,0007]). Reproduz com `node eval/partida_por_serie.mjs`.

**Intensidade dos ajustes** (pergunta do dono: com efeito menor eles passam?). Os
coeficientes são ajustados para explicar a temporada inteira; como ponto de partida de um
motor que aprende, o efeito ideal pode ser menor. Cada peça com 25%, 50%, 75% e 100% do
coeficiente, contra KA, em todos os jogos (melhora de 2022–2025 e veredito da R1):

| Peça | 25% | 50% | 75% | 100% |
|---|---|---|---|---|
| Rebaixado e promovido na B | −0,0001 · não | −0,0002 · não | −0,0002 · não | −0,0002 · não |
| Rebaixado e promovido na C | piora | piora | piora | piora |
| Rebaixado e estreante na D | −0,0003 · **passa** | −0,0004 · **passa** | −0,0004 · não | −0,0004 · não |
| Estado na D | −0,0006 · **passa** | −0,0008 · **passa** | −0,0007 · não | −0,0005 · não |
| Troca em B e D | −0,0004 · **passa** | −0,0006 · **passa** | −0,0006 · **passa** | −0,0006 · não |
| Troca em B e D e estado na D | −0,0009 · **passa** | −0,0012 · **passa** | −0,0011 · não | −0,0007 · não |
| Memória na B, memória na D | não | não | não | não |

Com metade da intensidade o conjunto (troca em B e D e estado na D) passa nos quatro
critérios e ganha mais do que inteiro: −0,0012 [−0,0019; −0,0004], 4 de 4 anos, 2026 −0,0032
[−0,0053; −0,0011]. A meia intensidade tira o ano ruim (2022 vai de +0,0021 para −0,0005) e
perde pouco nos bons (2025 vai de −0,0023 para −0,0014). Na Série A a intensidade inteira
está no ponto: de 100% a 150% o ganho é o mesmo (−0,0011).

Duas cautelas. A grade são quatro tentativas por peça, e escolher depois de ver favorece
quem escolhe. No teste às cegas — a intensidade de cada ano escolhida só com os outros anos —
a escolha cai entre 50% e 100% e o conjunto fica outra vez por um fio (−0,0007
[−0,0018; +0,0004], 3 de 4 anos; 2026 −0,0033 [−0,0063; −0,0004]). A favor da meia
intensidade: o desenho é o mesmo em todas as peças que têm coeficiente de verdade, e repete
o estudo de novembro, em que a semente tímida (um quarto da amplitude) foi a melhor nos
eventos de zona. Reproduz com `node eval/intensidade.mjs`.

**Série B: G12, posição do rebaixado, promovido** (perguntas do dono). O que aconteceu na
Série B de 2022 a 2026, em pontos por jogo acima da média da liga:

| Quem | Casos | Desvio médio | Posição média |
|---|---|---|---|
| Clube do G12 na B (Vasco, Grêmio e Cruzeiro em 2022; Santos em 2024) | 4 | +0,45 | 2,0 |
| Rebaixado que foi 17º ou 18º na A | 10 | +0,24 | 5,4 |
| Rebaixado que foi 19º ou 20º na A | 10 | +0,10 | 8,7 |
| Promovido da C | 20 | −0,12 | 12,7 |
| Ficou na B | 60 | −0,02 | 10,9 |

Na previsão dos jogos da Série B, contra KA:

| Variação | Inteira | Pela metade |
|---|---|---|
| Rebaixado e promovido (o que havia) | −0,0010 [−0,0025; +0,0005] | −0,0007 [−0,0014; +0,0001] |
| Só rebaixado | −0,0012 [−0,0026; +0,0003] | −0,0007 [−0,0015; −0,0000] |
| Só promovido | +0,0001 [−0,0005; +0,0008] | +0,0000 |
| Rebaixado por posição (17º–18º, 19º–20º), sem promovido | −0,0012 [−0,0031; +0,0007] | −0,0009 [−0,0018; +0,0001] |
| G12, sem rebaixado nem promovido | −0,0017 [−0,0037; +0,0003] | −0,0012 [−0,0022; −0,0002] |
| **G12 e rebaixado, sem promovido** | −0,0024 [−0,0046; −0,0002] | **−0,0016 [−0,0027; −0,0005]** |

- **G12 ajuda, e muito para o tamanho da amostra**: o coeficiente é +0,27 ± 0,06 por cima do
  de rebaixado, e o ganho na Série B mais que dobra. São quatro campanhas; o teste, na
  prática, é 2022 previsto com o que o Santos fez em 2024 e o contrário, e ajudou nos dois.
- **Separar 17º–18º de 19º–20º não melhora a previsão**, embora a diferença exista nos
  números brutos e nos coeficientes (+0,15 ± 0,03 contra +0,06 ± 0,04). Com dez casos de
  cada lado, um fator só prevê tão bem quanto dois.
- **O promovido não acrescenta em 2022–2025** (só ele: +0,0001, 2 de 4 anos); ajudou em 2026
  (−0,0015 [−0,0028; −0,0002]). Sem ele o desenho fica mais simples e não perde nos quatro
  anos de escolha.

**A intensidade do G12, à parte** (pergunta do dono: por que pela metade?). A metade foi
aplicada por igual a tudo em B e D; olhando só o G12, com o rebaixado fixo na metade:

| Intensidade do G12 | Ganho nos jogos da B | Pontos por jogo do G12: previsto (fez 1,80) | Nas 10 primeiras rodadas (fez 1,80) | R1, todos os jogos |
|---|---|---|---|---|
| 0% | −0,0006 | 1,60 | 1,45 | não |
| 50% | −0,0016 | 1,69 | 1,59 | passa |
| 75% | −0,0019 | 1,73 | 1,66 | passa |
| 100% | −0,0021 | 1,77 | 1,73 | não, por pouco |
| 125% | −0,0022 | 1,82 | 1,79 | não |

Os dados do próprio G12 pedem o coeficiente inteiro: o ganho cresce até 100%–125% e é ali que
a previsão bate com o que os clubes fizeram. A metade os subestima. A régua barra o inteiro
porque, com 146 jogos, a margem de erro alarga junto com o efeito. A favor de encolher: são
quatro campanhas, todas de acesso, e a próxima pode não repetir. 75% é a maior intensidade
que ainda passa nos quatro critérios.

Pela tabela de 2026 que está na base, caíram Botafogo (17º), Internacional (18º), Remo e
Chapecoense: a Série B de 2027 tem dois clubes do G12, e este fator decide a partida deles.

**O desenho que passa.** Juntando o que as perguntas mostraram (`node eval/desenho.mjs`):

| Série | Partida | Valor (ρ) |
|---|---|---|
| A | memória e promovido, coeficiente inteiro | 0,31 por ponto por jogo; promovido −0,11 |
| B | G12 com o coeficiente inteiro (decisão do dono), rebaixado com metade; nada para o promovido | G12 +0,26; rebaixado +0,05 |
| C | nenhum ajuste | — |
| D | rebaixado, estreante e estado, metade do coeficiente | rebaixado +0,06; estreante −0,04; estado de −0,37 (AC) a +0,19 (DF) |

| Contra | 2022–2025 | Anos | 2026 | R1 |
|---|---|---|---|---|
| Só Série A (KA), todos os jogos | −0,0015 [−0,0023; −0,0006] | 4/4 | −0,0029 [−0,0051; −0,0008] | **passa** |
| Todos iguais (K0), todos os jogos | −0,0026 [−0,0037; −0,0014] | 4/4 | −0,0045 [−0,0072; −0,0020] | **passa** |
| K0, só Série A | −0,0038 [−0,0070; −0,0005] | 4/4 | −0,0080 | passa |
| K0, só Série B | −0,0020 [−0,0039; −0,0001] | 4/4 | −0,0008 | passa |
| K0, só Série C | +0,0000 | 1/4 | +0,0001 | sem efeito |
| K0, só Série D | −0,0027 [−0,0048; −0,0006] | 4/4 | −0,0073 [−0,0124; −0,0021] | passa |
| K0, só Copa do Brasil | −0,0040 [−0,0096; +0,0019] | 3/4 | −0,0010 | não fecha |

Degraus da divisão nesse ajuste: B −0,42, C −0,46, D −0,86, sem série −1,09 (a Série D sai um
pouco mais baixa que antes porque parte do nível passa para o degrau do estado).

O que não foi escolhido às cegas, e que o leitor deve descontar: a meia intensidade saiu de
uma grade de quatro valores; o G12 e a saída do promovido saíram de variações da Série B
olhadas nos mesmos anos; o G12 são quatro campanhas. O que sustenta o conjunto: melhora nos
quatro anos em todos os jogos e em A, B e D separadamente, 2026 confirma com intervalo
fechado, e o mesmo desenho com os coeficientes inteiros também passa contra "todos iguais"
(−0,0021 [−0,0038; −0,0003]), só que em 3 de 4 anos.

No primeiro quarto das ligas o efeito de K2 é o dobro (−0,0026 [−0,0063; +0,0011]) e em 2026
chega a −0,0103: a partida importa no começo e o motor a esquece depois, como esperado.

Números para 2027 (ajuste com 2022–2026, 8.176 jogos):

| Degrau da divisão (ρ, Série A = 0) | B | C | D | sem série |
|---|---|---|---|---|
| | −0,36 ± 0,06 | −0,44 ± 0,07 | −0,82 ± 0,06 | −1,04 ± 0,09 |
| razão de gols contra um clube médio da A | 2,1 | 2,4 | 5,2 | 8,0 |

- Memória na Série A: 0,30 ± 0,04 de ρ por ponto por jogo acima da média. Quem fez 0,5 ponto
  por jogo acima da média parte com ρ +0,15: 16% mais gols marcados, 14% menos sofridos.
- Quem subiu para a A: −0,12 ± 0,02.
- Medidos e não adotados: memória B 0,18 ± 0,08, C 0,11 ± 0,08, D 0,17 ± 0,03; caiu para a B
  +0,10 ± 0,03, para a C 0,00 ± 0,04, para a D +0,16 ± 0,04; subiu para a B −0,07 ± 0,03,
  para a C −0,03 ± 0,04; estreia na D −0,07 ± 0,02.
- Degrau do estado (não adotado): AC −0,72, RR −0,53, AP −0,43, TO −0,20 para baixo; DF
  +0,38, SC +0,25, SP +0,22, GO e PR +0,21 para cima; os demais entre −0,2 e +0,2, com erro
  de 0,08.

B e C têm o mesmo nível nos jogos entre divisões (−0,36 e −0,44, erros de 0,06 e 0,07). A
medida de 03/12 com o Paulistão dava A × D de 2,2 em gols; aqui dá 5,2. As duas se conciliam
pelo estado: o clube paulista de divisão baixa está acima da média nacional da sua divisão.
Os placares brutos da Copa do Brasil confirmam o tamanho: A em casa contra D, 2,89 a 0,56
(27 jogos); D em casa contra A, 0,70 a 2,05 (56 jogos).

## 2. Copa do Brasil

**Mando.** Pelos gols de 2022–2026, a fatia do mandante num jogo entre iguais é 0,605
[0,579; 0,631], e o jogo entre iguais tem 2,12 gols. O 0,652 do app de 2026 fica fora do
intervalo. Pelo Brier dos jogos da copa as duas não se distinguem: 0,60 contra 0,652 dá
+0,0036 [−0,0045; +0,0118] em 2022–2025 (488 jogos) e −0,0027 [−0,0162; +0,0105] em 2026.
Empate pela régua.

**Peso na força.** Contra o peso 1, em todos os jogos: peso 0, +0,0001 [−0,0008; +0,0010];
0,5, −0,0002 [−0,0006; +0,0002]; 1,5, +0,0006 [+0,0002; +0,0010]; 2, +0,0016
[+0,0008; +0,0024]. Mais peso piora; menos peso não melhora. Fica 1. O outro lado da moeda:
desligar a copa (peso 0) também não piora de forma mensurável — são poucos jogos por clube.

## 3. Clubes estrangeiros

Base P0: todos iguais. 1.248 jogos em 2022–2025, 312 em 2026.

| Candidata | 2022–2025 | Anos | 2026 | R1 |
|---|---|---|---|---|
| P1: degrau do país | −0,0349 [−0,0473; −0,0223] | 4/4 | −0,0205 [−0,0458; +0,0065] | **adota** |
| P2: + ordem dentro do país (linear) | −0,0020 [−0,0040; +0,0000] | 4/4 | −0,0027 [−0,0064; +0,0013] | não |
| P2: + ordem (logaritmo) | −0,0019 [−0,0044; +0,0007] | 3/4 | −0,0042 [−0,0088; +0,0005] | não |
| H1: mando por país do mandante | −0,0011 [−0,0037; +0,0017] | 2/4 | −0,0004 [−0,0054; +0,0045] | não |
| ALT: altitude do jogo, reta | −0,0127 [−0,0200; −0,0053] | 4/4 | −0,0110 [−0,0275; +0,0053] | **adota** |
| ALT: altitude do jogo, degrau fixo | −0,0082 [−0,0145; −0,0018] | 3/4 | −0,0041 [−0,0182; +0,0101] | passa, mas perde da reta |
| Aprender dentro da copa: peso 0 contra 1 | +0,0036 [−0,0005; +0,0078] | 0/4 | −0,0001 | fica 1 |

O Brier vai de 0,624 para 0,589 com o degrau do país; a calibração melhora (erro de 2,06
para 1,59 pontos). A ordem dentro do país falha no critério (a) por 0,00002 a 0,00009,
estável em quatro sementes de reamostragem: não é ruído do sorteio, é um efeito pequeno.

"Ordem" aqui é a numeração das vagas da Conmebol (Argentina 1, 2...; primeiro as da
Libertadores, depois as da Sul-Americana), que segue a campanha doméstica do ano anterior.
É uma aproximação de "classificação no último torneio nacional", não a tabela em si.

**Força do clube nas copas da Conmebol (P3, 13/12).** Com o ranking da Conmebol refeito dos
jogos apareceu um sinal por clube que não existia em 03/12: κ·√(pontos + histórico), só para
os estrangeiros, com a forma trazida do modelo de títulos nacionais. Contra país + altitude:
−0,0068 [−0,0123; −0,0013], 4/4, 2026 −0,0019 [−0,0141; +0,0106], calibração 1,69 → 1,08 pp:
passa na R1. κ = 0,155 ± 0,023 (2022–2026). Nos jogos sem brasileiro, −0,0147; em Brasil ×
estrangeiro, +0,0033 [−0,0037; +0,0104]. Não adotada: é decisão do dono (reabre a 10) e não
muda a distribuição por fase que motivou o teste (docs/DECISOES.md, "As copas continentais
estão calibradas?").

### Altitude do jogo

Pedido do dono depois da primeira rodada: altitude de cada jogo em vez de mando por país. O
país mistura sedes: Bolívia tem La Paz (3.640 m) e Santa Cruz (416 m); Equador, Quito e
Guayaquil; Peru, Cusco e Lima.

A medida é a **subida do visitante**: quantos quilômetros acima de 1.500 m a sede está além
do que ele tem em casa. La Paz para um clube do nível do mar, 2,14; Quito para um de Bogotá,
0,16; qualquer sede abaixo de 1.500 m, zero. A casa do visitante é a cidade onde ele mais
mandou jogos continentais no ano. A força extra do mandante entra dos dois lados: mais gols
dele, menos do visitante. Em cinco anos, 254 jogos foram em sede acima de 1.500 m e em 229 o
visitante subiu.

Duas formas foram escritas antes de rodar: reta (proporcional à subida) e degrau fixo (sede a
2.500 m ou mais, visitante de menos de 1.500 m). As duas passam; a reta bate o degrau
(−0,0045 [−0,0078; −0,0012]). Reta: **0,37 ± 0,04 de ρ por quilômetro de subida**.

| Visitante do nível do mar em | Subida | Gols do mandante | Gols do visitante |
|---|---|---|---|
| Bogotá (2.640 m) | 1,14 km | ×1,53 | ×0,65 |
| Quito (2.800 m) | 1,30 km | ×1,62 | ×0,62 |
| Cusco (3.400 m) | 1,90 km | ×2,03 | ×0,49 |
| La Paz (3.640 m) | 2,14 km | ×2,22 | ×0,45 |
| El Alto (4.090 m) | 2,59 km | ×2,62 | ×0,38 |

O ganho não fica só na serra. Com a altitude separada, o degrau dos países de serra cai
(Bolívia de −0,52 para −0,80, Equador de −0,10 para −0,27, Peru de −0,39 para −0,48) e o
mando geral cai de 0,60 para 0,563: antes, as vitórias na altitude inflavam a força desses
clubes em qualquer campo. Os jogos sem subida também melhoram (−0,0071 [−0,0126; −0,0019]).

Vitória do mandante, observada e prevista, 2022–2026 (cada ano previsto de fora):

| Jogo | Jogos | Aconteceu | Sem altitude | Reta | Duas inclinações |
|---|---|---|---|---|---|
| Sem subida | 1.102 | 43% | 48% | 44% | 44% |
| Clube da serra visitando o nível baixo | 219 | 65% | 55% | 60% | 59% |
| Subida de menos de 1 km | 41 | 39% | 37% | 41% | 40% |
| Subida de 1 a 2 km (Quito, Bogotá, Cusco) | 137 | 48% | 46% | 62% | 57% |
| Subida de mais de 2 km (La Paz, El Alto, Potosí) | 51 | 69% | 31% | 56% | 62% |

Acima de 2 km o modelo sem altitude dava 31% ao mandante que venceu 69%; o Brier ali cai de
0,768 para 0,535. **A reta erra a forma**: exagera entre 1 e 2 km (62% previstos, 48%
ocorridos; o Brier dessa faixa piora de 0,621 para 0,640) e ainda fica curta acima de 2.

Por isso testei, depois de ver essa tabela, uma forma com **duas inclinações**: 0,24 ± 0,06
por km até 2.800 m e 0,73 ± 0,11 por km acima. Ela corrige parte do erro de forma (57% e
62%) e passa contra a base (−0,0134 [−0,0208; −0,0060]), mas não bate a reta pela régua
(−0,0008 [−0,0030; +0,0015], 2 de 4 anos; 2026 −0,0039). Pela letra, fica a reta. Com duas
inclinações: Bogotá ×1,31 e ×0,76; Quito ×1,36 e ×0,74; La Paz ×2,50 e ×0,40; El Alto ×3,47
e ×0,29.

Brasileiro visitante na serra, 2022–2026:

| Sede | Jogos | Brasileiro venceu / empatou / perdeu | Chance de vitória prevista: sem altitude → reta |
|---|---|---|---|
| Quito | 22 | 3 / 7 / 12 | 31% → 20% |
| La Paz | 17 | 3 / 3 / 11 | 55% → 31% |
| Bogotá | 8 | 2 / 6 / 0 | 36% → 21% |
| Cusco | 5 | 1 / 2 / 2 | 49% → 20% |

As altitudes são por cidade, aproximadas, numa tabela escrita à mão em
`eval/lib/continentais.mjs`; abaixo de 1.500 m o valor não entra na conta.

### Degraus para 2027

Na escala do motor (média da Série A = 0), com a altitude do jogo, ajuste com 2022–2026:

| ARG | COL | ECU | URU | PAR | CHI | PER | VEN | BOL |
|---|---|---|---|---|---|---|---|---|
| −0,05 | −0,25 | −0,27 | −0,29 | −0,30 | −0,33 | −0,48 | −0,64 | −0,80 |

Erro de 0,03 a 0,06. Para comparar: Série B −0,36, Série D −0,82. Fora da altitude, o
participante argentino médio vale um clube médio da Série A; colombiano, equatoriano,
uruguaio, paraguaio e chileno, um da Série B; peruano e venezuelano ficam entre a B e a D; o
boliviano vale um da Série D. Jogo continental
entre iguais: 2,25 gols, fatia do mandante 0,563; altitude 0,37 de ρ por km de subida.

## 4. Um motor só

Libertadores e Sul-Americana no mesmo replay das competições brasileiras: o brasileiro joga a
copa com a força que tem no motor naquele dia; o estrangeiro, com o degrau do país.

- Contra as copas previstas isoladas (as duas com a altitude do jogo): −0,0026
  [−0,0058; +0,0006] nos jogos continentais, 2 de 4 anos; −0,0061 [−0,0136; +0,0013] nos jogos
  com brasileiro; 2026 −0,0004. Não piora, e o ganho não fecha o intervalo.
- A altitude do jogo dentro do motor único: −0,0124 [−0,0197; −0,0050], 4 de 4 anos; 2026
  −0,0104. Mesmo tamanho do estudo isolado.
- Peso do jogo continental na força do brasileiro, 0 contra 1: +0,0002 [−0,0005; +0,0009] nos
  jogos do Brasil; +0,0010 [−0,0016; +0,0035] na Série A. 0,5 contra 1: zero. Fica 1.

A conclusão é a mesma com as três forças de partida (KA, K2 e K0).

## 5. Paulistão

Séries A a D, Copa do Brasil e Paulistão (A1 e A2, 1.184 jogos de 2022 a 2026) num replay só.
Os arquivos do Paulistão não têm a data do jogo, só a rodada; a data usada é aproximada (as
rodadas espalhadas entre o começo e o fim de cada campeonato). Dos 39 clubes, 27 têm id da
CBF; os outros 12 nunca jogaram competição nacional no período e entram como "sem série".

**Partida do clube paulista.** No estadual jogam clubes de todas as divisões. Com só o
degrau nacional (S0), o clube de Série A que enfrenta um de fora dela recebe 68% de chance e
vence 57% (221 jogos). Candidata S1: um degrau paulista por divisão, ajustado junto com os
jogos do estadual.

| Candidata | 2022–2025 | Anos | 2026 | R1 |
|---|---|---|---|---|
| S1 × S0, todos os jogos | −0,0017 [−0,0029; −0,0005] | 4/4 | −0,0024 [−0,0049; −0,0001] | **adota** |
| S1 × S0, só Paulistão | −0,0103 [−0,0178; −0,0024] | 4/4 | −0,0156 [−0,0325; +0,0007] | |
| S1 × S0, só Copa do Brasil | +0,0037 [−0,0011; +0,0087] | 0/4 | +0,0032 [−0,0053; +0,0110] | |
| S2 × S1, todos os jogos | −0,0003 [−0,0007; +0,0002] | 2/4 | +0,0000 [−0,0007; +0,0007] | não |
| S2 × S0, todos os jogos | −0,0020 [−0,0032; −0,0007] | 4/4 | −0,0024 [−0,0050; −0,0000] | passa |
| S2 × S0, só Copa do Brasil | +0,0008 [−0,0032; +0,0050] | 2/4 | +0,0024 [−0,0052; +0,0096] | |

Degrau paulista (ρ, com 2022–2026): Série B −0,03 ± 0,02, Série C +0,10 ± 0,04, Série D
+0,19 ± 0,03, sem série +0,44 ± 0,10. O erro de calibração nos jogos do Paulistão cai de 4,5
para 2,1 pontos.

**O efeito colateral de S1.** O clube de Série A rende menos no estadual do que no resto do
ano. Ajustados juntos, os jogos do Paulistão encolhem os degraus nacionais (Série D de −0,82
para −0,68; sem série de −1,04 para −0,96), e a Copa do Brasil fica pior nos 4 anos, com o
erro de calibração da copa indo de 1,4 para 2,5 pontos. O intervalo não fecha, mas o sentido
é um só.

**S2**, escrita depois de ver isso: S1 mais um **desconto do clube de Série A dentro do
Paulistão**, que vale só nos jogos do estadual e não é força do clube. Mede 0,20 ± 0,07 de
ρ: 18% menos gols marcados, 22% mais sofridos. Com ele os degraus nacionais voltam ao lugar
(B −0,38, C −0,47, D −0,77, sem série −1,05) e a Copa do Brasil deixa de piorar. Sozinho,
contra S1, não passa na régua (−0,0003). Previsão para o clube de Série A contra o de fora
dela: 68% em S0, 59% em S1, 54% em S2; aconteceu 57%.

**Peso do estadual na força** (contra 1, todos os jogos, sobre S1):

| Peso | 2022–2025 | Anos | 2026 |
|---|---|---|---|
| 0 | +0,0005 [−0,0004; +0,0015] | 1/4 | +0,0021 [+0,0004; +0,0038] |
| 0,5 | −0,0001 [−0,0006; +0,0003] | 2/4 | +0,0007 [−0,0001; +0,0015] |
| 0,6 | −0,0002 [−0,0005; +0,0002] | 2/4 | +0,0005 [−0,0001; +0,0011] |
| 0,7 | −0,0002 [−0,0004; +0,0001] | 2/4 | +0,0004 [−0,0001; +0,0008] |
| 0,8 | −0,0001 [−0,0003; +0,0000] | 3/4 | +0,0002 [−0,0001; +0,0005] |
| 0,9 | −0,0001 [−0,0002; +0,0000] | 4/4 | +0,0001 [−0,0001; +0,0002] |
| 1,5 | +0,0006 [+0,0002; +0,0010] | 0/4 | −0,0002 [−0,0009; +0,0005] |
| 2 | +0,0015 [+0,0008; +0,0023] | 0/4 | −0,0001 [−0,0014; +0,0012] |
| 0 só para clubes da Série A | +0,0000 [−0,0004; +0,0004] | 2/4 | +0,0000 |
| 0,5 só para clubes da Série A | −0,0001 [−0,0002; +0,0001] | 2/4 | −0,0000 |

Fica 1 para todos. Desligar o estadual piora (em 2026 com intervalo fechado); dar mais peso
piora; tratar o clube de Série A com peso menor não muda nada. Na grade fina pedida pelo
dono, entre 0,5 e 1 a curva é chata em 2022–2025 (no máximo −0,0002, sem fechar o intervalo)
e em 2026 todo peso abaixo de 1 foi pior, tanto mais quanto menor.

**Só os clubes paulistas** (pergunta do dono: o peso só mexe neles, então a medida deve
olhar só para eles). Jogos nacionais de clube que disputou o Paulistão, 1.930 em 2022–2025
e 516 em 2026, contra o peso 1:

| Peso | 2022–2025 | 2026 |
|---|---|---|
| 0 | +0,0000 [−0,0024; +0,0024] | +0,0061 [+0,0017; +0,0104] |
| 0,5 | −0,0006 [−0,0017; +0,0005] | +0,0023 [+0,0003; +0,0042] |
| 0,7 | −0,0005 [−0,0011; +0,0002] | +0,0012 [+0,0001; +0,0023] |
| 0,9 | −0,0002 [−0,0004; +0,0000] | +0,0004 [−0,0000; +0,0007] |
| 1,5 | +0,0012 [+0,0003; +0,0022] | −0,0013 [−0,0029; +0,0004] |
| 2 | +0,0028 [+0,0010; +0,0047] | −0,0018 [−0,0048; +0,0012] |

O tamanho fica umas quatro vezes maior que em "todos os jogos", e o veredito é o mesmo: os
jogos de quem não é paulista entram com diferença zero, o que dilui o tamanho e não a
certeza. Os dois períodos puxam para lados opostos: 2022–2025 inclina para um pouco menos de
1, sem fechar o intervalo; 2026 inclina para 1 ou mais, com o intervalo fechado contra os
pesos menores. O 1 é o meio. Por série não há desenho que explique a diferença (em 2026 a
piora dos pesos menores está sobretudo nos paulistas da Série B, não nos da A). A hipótese "time de
pré-temporada" aparece no nível (o desconto de S2), não no peso.

**Vale integrar?** (pergunta do dono: se os pesos dão diferenças perto de zero, faz sentido
uma força só para as duas competições?) As diferenças perto de zero são entre um peso e
outro. O valor de integrar aparece em dois sentidos, medidos à parte:

- **Brasil → Paulistão.** O estadual previsto com a força nacional do clube (degrau da
  divisão mais degrau paulista), contra um Paulistão isolado em que todos partem iguais:
  −0,0136 [−0,0229; −0,0037], 4 de 4 anos; 2026 −0,0128 [−0,0361; +0,0117]. É do tamanho do
  efeito da altitude. (O erro de calibração nesses jogos vai de 1,5 para 2,05 pontos, um fio
  acima da folga de 0,5.)
- **Paulistão → Brasil.** Desligar o estadual (peso 0), nos jogos nacionais dos clubes
  paulistas: 0,0000 [−0,0024; +0,0024] em 2022–2025 e +0,0061 [+0,0017; +0,0104] em 2026.
  Não ajudou em quatro anos, ajudou no quinto, e não atrapalhou em nenhum.

Paulistão entre iguais: 2,22 gols, fatia do mandante 0,563. Tudo vale só para São Paulo: não
há outro estadual na base.

## 6. xG

Não rodou. A regra R2 é "só com xG de verdade", e a coleta não tem hoje uma fonte de xG por
jogo das Séries A a D. O que há em mãos são finalizações de 2017 a 2023, que a regra exclui.

Tentado de novo em 04/12/2026, pelo navegador do app: o FBref, que tem o xG por jogo da Série
A numa página por temporada, não passa da verificação de robô; a leitura direta da página é
recusada; a interface interna do Sofascore foi barrada. Nada foi contornado. Falta a extensão
do Chrome conectada ou as cinco tabelas exportadas à mão (`docs/DECISOES.md`, "xG").

## 7. Fechamento

Decisões do dono em 03/12, depois das perguntas: o desenho de partida da seção 1 com o G12
inteiro; peso 1 em toda competição; estrangeiro por país e altitude do jogo (reta), sem a
ordem dentro do país; mando da Copa do Brasil em 0,60; degrau paulista e desconto do clube de
Série A dentro do Paulistão. A tabela de valores está em `docs/DECISOES.md`, seção
"Fechamento de 03/12/2026", e sai de `node eval/consolidado.mjs` (um ajuste só, 9.360 jogos).

Tudo junto, com Séries A a D, Copa do Brasil e Paulistão no mesmo replay:

| Contra | 2022–2025 | Anos | 2026 | R1 |
|---|---|---|---|---|
| Base mínima (só o degrau da divisão) | −0,0043 [−0,0059; −0,0027] | 4/4 | −0,0067 [−0,0102; −0,0033] | **passa** |
| O que tinha passado antes das perguntas (só Série A, com degrau paulista) | −0,0017 [−0,0026; −0,0008] | 4/4 | −0,0027 [−0,0047; −0,0008] | **passa** |

Por competição, contra a base mínima: Série A −0,0048, Série C −0,0031, Série D −0,0025 e
Paulistão −0,0143 fecham o intervalo; Série B (−0,0012 [−0,0031; +0,0007], 2 de 4 anos) e
Copa do Brasil (−0,0021) não fecham. A Série B rende menos aqui do que no teste do desenho
sozinho (−0,0020): com o Paulistão no replay, a força dos paulistas da B chega à liga já
mexida pelo estadual. A Série C melhora sem ter ajuste próprio, pelo degrau paulista.

## 8. Série A longa, 2007–2026 (04/12/2026)

`node eval/longa.mjs horizonte | guarda | partida`, sobre `eval/dados/serie_a_longa.json` (24
temporadas, 9.545 jogos). As réguas (H, para o drift de longe; P, para a força de partida)
estão no cabeçalho do arquivo, escritas antes de medir. As saídas ficam em
`eval/out/longa_*.txt`; a leitura e as tabelas, em `docs/DECISOES.md`, seção "Queda dos
favoritos, potes e a tela".

- **Horizonte.** Antes da 1ª rodada, o drift 15 dá à faixa p10–p90 dos pontos 92,3% de
  cobertura (o alvo é 80%), anuncia 9,0 quedas entre os quatro primeiros do ano anterior
  (houve 2) e 2,4 títulos do favorito (houve 6). Falha em H1, H2 e H3.
- **Guarda.** Nenhuma forma mais fechada passa em H4: todas anunciam 75% e veem de 66% a 71%
  na faixa de 70–80% de 2022–2025, que o drift 15 acerta. As mais próximas são a volta de 0,95
  (71,0%) e o nível de 0,20 (71,4%).
- **Partida.** Memória de dois ou três anos e estilo herdado não passam: nenhum intervalo
  exclui o zero e 2026 piora em todos.
- **As quatro séries, 2022–2026** (`node eval/horizonte_series.mjs`, régua S no cabeçalho).
  Antes da 1ª rodada, a faixa de 80% do solto contém 92% na A, 93% na B, 89% na C e 80% na D;
  a do preso de 0,95, 84%, 82%, 87% e 76%; sem drift, 58%, 64%, 79% e 68%. O preso serve à A e
  à B, a C aceita qualquer forma e a D só o solto.

- **As copas, 2022–2026** (`node eval/copas_horizonte.mjs`, régua K no cabeçalho). 30 cortes
  na véspera da fase com 32 clubes, dos grupos e das oitavas; 2.320 eventos a quatro datas ou
  mais. Nenhuma forma de drift é melhor que o solto de 15; o drift 30 é pior (+0,0014
  [+0,0003; +0,0027]); o preso de 0,95 não se distingue (−0,0001 [−0,0003; +0,0000]). A
  primeira rodada, com 4.000 simulações e sorteios não comuns, deu um falso "melhor": o
  registro conta o que houve.
  Refeito em 05/12 com duas mudanças. Primeira: as formas "por clube", da regra "a forma é do
  clube" (preso de 0,95 para quem estava nas Séries A, B ou C no ano, solto para os demais):
  a que foi ao ar prende também o estrangeiro, e a primeira versão o soltava. Segunda: a
  correção de uma data errada na base (a volta das oitavas da Sul-Americana de 2023 trazia o
  ano de 2022, e o corte SULA16 daquele ano usava a força do começo do ano). Os números mudam
  na quarta casa: solto 0,0987; por clube no ar −0,0001 [−0,0003; +0,0000], igual; por clube
  com o estrangeiro solto +0,0000 [−0,0001; +0,0001], igual; drift 30 +0,0013 [+0,0001;
  +0,0026], pior; preso de 0,95 −0,0001 [−0,0003; +0,0000]. A forma no ar serve e não é melhor
  que a solta. Ao lado: ela anuncia 3,5 títulos de brasileiros em cinco Libertadores
  (ocorreram 5), contra 3,3 do solto e 3,1 da versão com o estrangeiro solto.

## Ressalvas

- O intervalo reamostra jogos, não clubes. Erros do mesmo clube andam juntos, então os
  intervalos são um pouco estreitos demais; quem passou por pouco (KA) merece essa cautela.
- A régua é o Brier por jogo na temporada inteira. A força de partida mexe sobretudo no
  começo e nas projeções de pré-temporada, que este estudo não mediu (não há ainda o
  simulador de tabela no repo novo).
- Copa do Brasil: 122 jogos por ano. Só diferença grande aparece.
- 2026 mudou o formato da Série D (96 clubes) e da Copa do Brasil (126). Os degraus para
  2027 usam os cinco anos.
- A final continental em jogo único conta como campo neutro; prorrogação conta como empate
  em 90 minutos (três jogos em cinco anos).
- Altitude: 51 jogos com subida acima de 2 km em cinco anos. O tamanho do efeito lá em cima
  é o número menos firme do relatório, e a forma (reta ou duas inclinações) não se decide
  com essa amostra.
- Paulistão: datas aproximadas pela rodada (erro de uma a duas semanas) e um estado só.
- Não medidos aqui: poupar jogadores, drift alternativo, ataque e defesa herdados em
  separado.

## Como reproduzir

```
npm test                      # 20 testes: paridade do motor, replay, base de dados, régua
node eval/continentais.mjs    # seção 3
node eval/copa_do_brasil.mjs  # seções 1 e 2
node eval/integrado.mjs       # seção 4
node eval/estadual.mjs        # seção 5
node eval/partida_por_serie.mjs   # seção 1, série por série
node eval/intensidade.mjs         # seção 1, intensidade dos ajustes
node eval/serie_b.mjs             # seção 1, variações da Série B
node eval/desenho.mjs             # seção 1, o desenho que passa
node eval/consolidado.mjs         # seção 7, tudo junto e os parâmetros para 2027
```

Saídas em `eval/out/`. Coleta: mudar `scripts/coleta/pedido.json` num ramo `eval/**` dispara o
workflow, que grava em `data/`.

## 9. Rodadas finais e calendário (05/12/2026)

Registro completo em `docs/DECISOES.md`, seções de 05/12.

```
node eval/motivacao.mjs       # o time sem objetivo na base longa da Série A (a regra de novembro: −0,23 [−0,46; −0,01])
node eval/sem_objetivo.mjs    # porteira do ajuste "sem objetivo" (m 1,23) nas zonas de 2022–2026: passa, sem mudança detectável
node eval/congestao.mjs       # o jogo do Brasileiro perto de um jogo de copa (−0,10 ponto antes de copa, no limite; fora do modelo)
python3 -I scripts/fontes/calendario_cbf.py <PDF da CBF> data/2027/fontes/calendario_cbf.json
```
