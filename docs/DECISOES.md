# Brasileirão 2027: registro de decisões

Fechado em 03/12/2026, numa sessão de interrogatório do plano. Registra o que foi decidido,
o que foi medido naquele dia e o que ficou em aberto, para que uma sessão futura não refaça
a conversa. Quando uma decisão mudar, edite a linha e diga o que a fez mudar.

## O que é

O simulador da temporada 2027 num repositório só, `brasileirao-2027`, nascido do esqueleto
do `paulistao-2027`. Cobre Séries A a D, Copa do Brasil, Libertadores, Sul-Americana e
Paulistão A1 e A2. O pedido de origem tinha quatro frentes: (A) incorporar os aprendizados
de calibração, (B) integrar campeonato nacional, Copa do Brasil, copas internacionais e
Paulistão, (C) melhorar a UX e (D) facilitar a visão do ano seguinte, 2028.

Construído até 03/12/2026: a sonda de fontes, a coleta de dados, os backtests de dezembro e a
**primeira versão do app**, pedida pelo dono no mesmo dia: motor de 2027, Séries A, B e C e
Paulistão A1 e A2 com números, interface nova e projeção calculada fora do navegador. O que
foi construído, o que ficou de fora e o que foi decidido no caminho está em "Construção do app
(03/12/2026)", mais abaixo.

## Decisões

| # | Tema | Decisão | Por quê |
|---|---|---|---|
| 1 | Base de código | Modular desde já, a partir do esqueleto do `paulistao-2027`: motor em `engine/*.mjs`, interface em JSX, build pelo Vite, testes e CI. As features de 2026 são portadas com teste de paridade | O app de 2026 é um HTML transpilado de 1,1 MB editado à mão; a reforma de UX e a integração seriam feitas em `createElement` |
| 2 | Um app só | Desde 10/01. O `brasileirao-2027` nasce como cópia do `paulistao-2027`, com o Paulistão como primeira competição; o endereço antigo redireciona. `brasileiro-2026` e `paulistao-2027` viram arquivo | Com dois apps, UX e ajustes seriam feitos duas vezes até março |
| 3 | Competições simuladas | Séries A, B, C e D (B, C e D já em janeiro, em projeção pré-tabela), Copa do Brasil desde a 1ª fase, Libertadores desde a pré, Sul-Americana, Paulistão A1 e A2. Carioca, Mineiro e Gaúcho são P2 | Pedido do dono. Aviso registrado: a projeção de B, C e D antes da bola rolar sai quase uniforme |
| 4 | Prazo | Sem ordem de corte | "Não se preocupe com o prazo" |
| 5 | Calibração: adoção | "Jogo a jogo também conta". `pesoCasa` 0,60 nas quatro ligas, valor único. Total de gols da Série D em 2,31. m 1,23 no "sem objetivo", com marca nos jogos. Confronto direto no desempate, depois sorteio. Parâmetros inertes (`kElo`, `homeAdv`, `targetRatio`) fora da tela. Drift 15, preset Conservador e modo ATK/DEF ficam | Pela régua de zona nada passa, porque mando e gols não mexem na tabela; jogo a jogo o erro é medido e sistemático. Conferido com a temporada de 2026 completa: não piora |
| 6 | Peso de casa por série | Descartado. Fica o valor único | Testado em 03/12: a diferença entre séries não tem sentido único e nenhum peso diferenciado bate o único com um ano de fora |
| 7 | Porteira de calibração | O motor novo só entra se a calibração não piorar em 2022–2026, conferida por faixa fina (caudas incluídas), por quarto do campeonato e também jogo a jogo. Drift alternativo (menor, ou que cai no fim do campeonato) é testado com régua fixada antes: melhorar a faixa de 70–80% sem piorar o "quase certo" | As probabilidades honestas são o principal ativo do modelo, e 2027 muda a atualização da força |
| 8 | Força de partida | **Fechada em 03/12 depois do backtest.** Degrau da divisão para todos. Série A: memória do ano anterior e ajuste de quem subiu, efeito inteiro. Série B: clube do G12 com efeito inteiro e rebaixado com metade; nada para o promovido. Série C: nenhum ajuste. Série D: rebaixado da C, estreante e degrau do estado, metade do efeito. Ataque e defesa simétricos. Valores na seção "Fechamento de 03/12/2026" | O que mudou em relação ao plano: a memória só se sustenta na Série A; em B e D o que vale é de onde o clube veio, e com efeito menor que o medido; na C nada ajuda. O conjunto passa na régua R1 em todos os jogos |
| 9 | O que mexe na força | **Fechada em 03/12: toda competição alimenta com peso 1** — liga nacional, Copa do Brasil, copa continental e estadual. No Paulistão o clube de Série A joga com um desconto que vale só dentro do estadual | Testado: nenhum peso diferente de 1 bateu o 1 em nenhuma família, nem o peso menor só para clubes da Série A. A hipótese do time de pré-temporada apareceu no nível (o desconto), não no peso |
| 10 | Clubes estrangeiros | **Fechada em 03/12: degrau do país + altitude do jogo** (reta, pela subida do visitante). A classificação doméstica do clube fica de fora | O degrau do país e a altitude passam com folga; a ordem dentro do país falhou na régua por menos de 0,0001 e pediria coletar a classificação de dez países |
| 11 | Poupar jogadores | Medir antes. Estudo com jogos de liga colados em mata-mata de copa, régua fixada antes de ver os números. Só vira ajuste se passar, com chave nos ajustes e marca no jogo | Mesmo rito do "sem objetivo" |
| 12 | Onde a projeção é calculada | A Action roda o Monte Carlo, publica a projeção e grava o arquivo de previsões. O navegador só simula no "e se" (placar digitado ou ajuste alterado) | O app abre com os números prontos e a tela passa a ser igual ao arquivado |
| 13 | Agenda da Action | Porteiro diário: um gatilho de madrugada que consulta o calendário guardado no repo. Sem jogo encerrado desde a última leitura, termina sem tocar em fonte; com jogo, lê só as competições que jogaram | Agenda orientada às rodadas, robusta a remarcação |
| 14 | Fontes de resultados | CBF pela API do site, sem PDF. Conmebol pelo site institucional. Paulistão por duas fontes de terceiros que precisam concordar; a reserva é a leitura sob demanda pelo Chrome do dono, do JSON oficial da FPF | Medido pela sonda (abaixo). A FPF recusa a Action |
| 15 | Navegação | Dois níveis. Em cima, o seletor de competição em três grupos (Nacional, Copas, Estadual); dentro de cada uma, as mesmas seções (Projeção, Jogos, Mata-mata, Uma temporada, Evolução). Clube, 2028 e Ajustes numa barra fixa embaixo. A escolha de modelo vai para Ajustes | Seriam cerca de 15 abas numa faixa só |
| 16 | UX: o que entra | Variação desde a última atualização, chave visual do mata-mata, agenda por data. Por padrão: passador de rodadas com atalho para a rodada atual, clube favorito, tema claro e escuro, aviso de "e se", "<1%" e ">99%" no lugar de 0% e 100% | Pedido do dono, mais as sugestões aceitas |
| 17 | Cores | Protótipo clicável com três direções, claro e escuro, antes de construir a interface. **Em 03/12 as três (Súmula, Gramado, Canarinho) foram para dentro do próprio app, trocáveis em Ajustes. Escolha do dono no mesmo dia: Gramado é o padrão e as outras duas ficam como opção** | O visual se decide olhando. As telas foram construídas com as cores em variáveis, então a escolha é apagar dois blocos de CSS |
| 18 | Evolução | A aba continua e passa a ler o arquivo de previsões | O arquivo já existe pela auditoria e pela "variação"; reconstituir no celular custaria minutos |
| 19 | O que sai | Extração de PDF com chave Anthropic no navegador; aba de calibração dentro do app, que vira relatório do eval | A API da CBF traz Copa do Brasil e mata-mata com pênaltis |
| 20 | Visão 2028 | Uma área só. A primeira tela é a composição de cada série de 2028: quem está garantido, quem disputa vaga e por qual caminho. Estados, copas e ranking em abas ao lado | Em 2026 as previsões do ano seguinte ficavam em cinco lugares; o foco é a distribuição entre séries |

Premissas aceitas no fechamento: copas regionais e Supercopa entram só como resultado, para
as vagas de 2028; as regras de 2028 ainda não existem, então valem as de 2027 congeladas,
rotuladas como premissa.

## Datas de referência

Copa do Brasil de 06/01 a 05/12 (128 clubes; os da Série A entram na 5ª fase). Estaduais de
10/01 a 07/03. Supercopa em 24/01. Série A de 27/01 a 01/12. Série B de 20/03 a 27/11.
Copas regionais de 24/03 a 13/06. Série C de 04/04 a 31/10. Série D de 04/04 a 12/09.
Libertadores: pré de 03/02 a 10/03, sorteio dos grupos em 17/03, grupos de 07/04 a 26/05,
sorteio do mata-mata em 02/06, oitavas em 11 e 18/08, final em 27/11. Sul-Americana:
grupos de 07/04 a 26/05, playoffs em 21 e 28/07, final em 20/11.

## Fatos medidos em 03/12/2026

Tudo abaixo rodou numa cópia de rascunho do `brasileiro-2026` (commit `00383a0`, v4.98). Os
scripts estão em `eval/rascunho-2026-12-03/`. Onde diz "2022–2025", a semente é "todos
iguais"; onde diz "2026", é a semente do app.

**Rodada 38 da Série A.** O `results.json` ia até a rodada 37. Os dez placares vieram da
imprensa; a tabela reconstruída bate com a final publicada nos 20 clubes (Flamengo 82,
Palmeiras 75, Cruzeiro 72, até Chapecoense 25). Falta repetir com a rodada oficial.

**Candidata (`pesoCasa` 0,60 + total observado) em 2026, 1.430 jogos.** Quatro ligas:
−0,0020 [−0,0048; +0,0012]. Série A, 380 jogos: −0,0042 [−0,0156; +0,0059], com o viés de
casa indo de +6,2 pp para −0,1. Série B +0,0012, Série C −0,0003, Série D −0,0034
(significativa). Na Série A depois de 19/08 a candidata fica +0,0017, dentro do ruído. O
preset `base` foi pior em A, B e C.

**Zonas de 2026 com a tabela final.** Quatro séries: erro médio de calibração de 1,3 pp;
50% anunciados, 51% ocorridos. Série A: habilidade sobre a taxa-base de 48% no título, 67%
no G4, 64% no G6 e 36% no Z4.

**Caudas e faixas altas.**

| Chance anunciada | Aconteceu em 2026 | Aconteceu em 2022–2025 |
|---|---|---|
| abaixo de 0,5% | 0,2% | 0,1% |
| 0,5–2% (média 1,2%) | 1,4% | 0,4% |
| 2–5% (média 3,4%) | 4,6% | 2,1% |
| 5–10% (média 7,3%) | 6,1% | 4,8% |
| 70–80% (média 75%) | 83,5% | 78,1% |
| 80–90% (média 85%) | 91,3% | 84,9% |
| 98–99,5% (média 98,8%) | 100% | 96,0% |

O modelo não subestima o improvável; quando erra, é por dar chance demais. O lado a vigiar
é o "quase certo": na Série A de 2022–2025 foram 85,7% em 35 previsões. A timidez em 70–80%
é de +8 pontos em 2026 e de +3 no histórico, dentro da margem.

**Zonas por quarto do campeonato.**

| Quarto | Erro médio 2022–25 | Erro médio 2026 | "75%" aconteceu em 2022–25 | "75%" aconteceu em 2026 |
|---|---|---|---|---|
| 1º | 1,5 pp | 2,6 pp | 77% | 85% |
| 2º | 2,2 pp | 1,9 pp | 75% | 81% |
| 3º | 0,8 pp | 2,0 pp | 79% | 86% |
| 4º | 0,8 pp | 0,8 pp | 83% | 83% |

O que muda com a fase é a nitidez (o Brier cai de 0,138 para 0,042 em 2022–2025), não a
honestidade. Ressalva: na primeira metade o improvável é superestimado (o que recebia
cerca de 5% aconteceu 3,3% no 1º quarto e 1,8% no 2º).

**Jogo a jogo por quarto, 2022–2025, 5.592 jogos, config vigente.** Erro médio de 1,1, 2,9,
1,5 e 1,1 pp. Habilidade sobre a taxa-base de 2,5%, 2,6%, 3,1% e 5,6% (com a candidata:
3,3%, 3,0%, 3,5% e 6,7%). Viés de casa da Série A por quarto: +8,3, +6,4, +4,8 e +10,8 pp
na vigente; +1,3, −0,5, −1,9 e +4,1 na candidata. Em 2026 a habilidade por quarto foi de
3%, 3%, 3% e 7%. Favoritos: sem semente, quem recebe 65% por jogo vence 71%; com a semente
de 2026, quem recebia 71% venceu 64%. A calibração do favorito depende da amplitude da
semente.

**Peso de casa por série, 2022–2025.**

| Série | Gols em casa | Melhor peso | Melhor peso, ano a ano |
|---|---|---|---|
| A | 58,5% | 0,60 | 0,58 a 0,62 |
| B | 60,5% | 0,62 | 0,60 a 0,65 |
| C | 59,3% | 0,61 | 0,60 a 0,63 |
| D | 59,9% | 0,59 | 0,55 a 0,61 |

Com um ano de fora: o valor único bate a config vigente em 16 de 16 células (−0,0040
[−0,0055; −0,0025]). Peso livre por série fica +0,0002 [−0,0005; +0,0010] contra o único e
melhora 4 de 16. Com sentido único subindo a escada o ajuste vira A 0,60 e B, C, D 0,61,
com diferença zero. Em 2026 os diferenciados foram piores (+0,0007 a +0,0010).

**Origem do clube, 2022–2025** (pontos por jogo em relação à média da própria liga).

| Suposição de 2026 | Medido |
|---|---|
| A: promovido começa embaixo | −0,19 ± 0,08 (16 casos) |
| B: rebaixado da A começa em cima | +0,16 ± 0,05 (16 casos) |
| C: rebaixado da B começa em cima | +0,03 ± 0,07 (16 casos): sem efeito |
| D: rebaixado da C ganha +45 | +0,27 ± 0,09 (17 casos) |
| D: sem série nacional no ano anterior | −0,08 ± 0,04 (117 casos) |

**Quanto do ano anterior se repete**, para quem ficou na mesma série (1 = tudo, 0 = nada).

| Série | Pontos | Ataque | Defesa |
|---|---|---|---|
| A | 0,54 ± 0,15 | 0,45 | 0,46 |
| B | 0,31 ± 0,26 | 0,09 | 0,22 |
| C | 0,28 ± 0,20 | 0,38 | 0,05 |
| D | 0,11 ± 0,10 | 0,06 | 0,17 |

**Degrau entre divisões, nos 1.184 jogos do Paulistão (A1 e A2, 2022–2026).** O nível de
cada clube é a série nacional que ele joga no ano.

| Campo neutro | Razão de gols (IC95) | Vitória / empate / derrota |
|---|---|---|
| Série A × Série B | 1,83 (1,49 a 2,25) | 53 / 26 / 20 |
| Série B × Série C | 0,94 (0,74 a 1,20) | 34 / 29 / 37 |
| Série C × Série D | 1,29 (1,02 a 1,63) | 43 / 28 / 29 |
| Série D × sem série nacional (A2) | 1,32 (1,06 a 1,65) | 44 / 28 / 28 |
| Série A × Série D | 2,22 (1,78 a 2,77) | 59 / 24 / 17 |

Um degrau grande, da A para o resto, e degraus pequenos abaixo. Ressalva: só clubes
paulistas, e os grandes poupam no estadual, então o degrau da A deve estar subestimado. A
Copa do Brasil dá a medida nacional.

**O Paulistão antecipa a série nacional do mesmo ano?** 65 campanhas de clubes paulistas em
2022–2025; alvo: percentil da posição final na série; controle: o ano anterior.

| Grupo | Casos | Coeficiente do Paulistão | Variação explicada |
|---|---|---|---|
| Todas as séries | 65 | −0,278 ± 0,093 (t −3,0) | 0,08 → 0,20 |
| Séries B e C | 29 | −0,400 ± 0,118 (t −3,4) | 0,11 → 0,40 |
| Série A | 20 | −0,243 ± 0,188 (t −1,3) | 0,16 → 0,24 |
| Série D | 16 | +0,293 ± 0,381 | 0,01 → 0,06 |

Negativo quer dizer que ir bem no Paulistão antecipa ir bem na série. O estadual carrega
informação, sobretudo abaixo da Série A. É uma regressão dentro da amostra, de um estado
só: indica, não confirma.

## Backtests de 03/12/2026: Copa do Brasil, copas continentais e Paulistão

Relatório completo em `eval/RELATORIO.md`. Régua R1, fixada pelo dono antes dos números:
melhora agregada do Brier por jogo em 2022–2025 com intervalo de 95% que exclui o zero (cada
ano previsto com parâmetros dos outros três), melhora em 3 de 4 anos, não piora em 2026,
passa na porteira de calibração; empate fica com a mais simples. Regra R2: xG só com xG de
verdade — **o estudo de xG não rodou**, por falta de fonte de xG por jogo.

O que a régua decidiu:

| Tema | Resultado | Número para 2027 |
|---|---|---|
| Clube estrangeiro | Degrau do país **passa** (Brier −0,035; −0,050 em Brasil × estrangeiro) | ρ na escala do motor, média da Série A = 0, já com a altitude separada: ARG −0,05, COL −0,25, ECU −0,27, URU −0,29, PAR −0,30, CHI −0,33, PER −0,48, VEN −0,64, BOL −0,80. Jogo entre iguais: 2,25 gols, fatia do mandante 0,563 |
| Altitude do jogo | **Passa** (−0,0127 [−0,0200; −0,0053], 4 de 4 anos; 2026 −0,0110). Pedida pelo dono no lugar do mando por país. Mede a subida do visitante: km acima de 1.500 m além do que ele tem em casa | Reta: 0,37 de ρ por km de subida, dos dois lados (La Paz para clube do nível do mar: gols do mandante ×2,2, do visitante ×0,45) |
| Mando por país | Não passa | — |
| Força de partida | Memória e ajuste de quem subiu **só na Série A** passam (−0,0011 em todos os jogos; −0,0039 nos da A). Variante definida depois de ver os cortes por série | Degrau da divisão (ρ, A = 0): B −0,36, C −0,44, D −0,82, sem série −1,04. Memória da A: 0,30 de ρ por ponto por jogo acima da média. Subiu para a A: −0,12 |
| Degrau do estado | Não passa (−0,0002 sobre a anterior) | Medido: AC −0,72, RR −0,53, AP −0,43; DF +0,38, SC +0,25, SP +0,22 |
| Peso da Copa do Brasil na força | Nenhum peso bate o 1 (1,5 e 2 pioram; 0 e 0,5 empatam) | 1 |
| Peso do jogo continental na força do brasileiro | Nenhum peso bate o 1 | 1 |
| Um motor só para Brasil e continente | Não piora; ganho de −0,0026 não fecha o intervalo | — |
| Paulistão: partida do clube paulista | Degrau paulista por divisão **passa** (−0,0017 em todos os jogos; −0,0103 nos do Paulistão; calibração do Paulistão de 4,5 para 2,1 pontos) | ρ acima do degrau nacional da divisão: Série B −0,03, C +0,10, D +0,19, sem série +0,44. Paulistão entre iguais: 2,22 gols, fatia do mandante 0,563 |
| Vale integrar o Paulistão? | Brasil → Paulistão: prever o estadual com a força nacional do clube, contra um Paulistão isolado com todos iguais, dá −0,0136 [−0,0229; −0,0037], 4 de 4 anos. Paulistão → Brasil: desligar o estadual não muda os jogos nacionais dos paulistas em 2022–2025 (0,0000) e piora em 2026 (+0,0061 [+0,0017; +0,0104]) | Uma força só |
| Peso do estadual na força | Nenhum peso bate o 1 (0, 1,5 e 2 pioram). Grade fina de 0,5 a 0,9: curva chata em 2022–2025 (no máximo −0,0002) e todos piores em 2026. Só nos jogos nacionais dos clubes paulistas o tamanho é quatro vezes maior e o veredito é o mesmo: 2022–2025 inclina para menos de 1 sem fechar o intervalo (0,7: −0,0005), 2026 inclina contra (0,7: +0,0012 [+0,0001; +0,0023]). Peso menor só para clubes da Série A: sem diferença | 1 para todos |

Seis pontos ficaram na divisa da régua. Como cada um foi fechado está em "Fechamento de
03/12/2026", logo abaixo; o texto a seguir é o registro do que foi medido:

1. **Ordem do clube dentro do país**, por cima do degrau do país (decisão 10): −0,0020, IC
   [−0,0040; +0,0000], melhora nos 4 anos e em 2026. Falha no critério do intervalo por menos
   de 0,0001. Pela letra da régua, fica de fora.
2. **Memória e troca de divisão em B, C e D** (decisão 8): sobre a variante só-Série-A, −0,0002
   [−0,0013; +0,0009] em 2022–2025 e −0,0028 [−0,0050; −0,0007] em 2026. Pela letra, B, C e D
   partem todos iguais dentro da divisão. Coeficientes medidos, se o dono quiser a tabela de
   pré-temporada menos chapada: memória B 0,18, C 0,11, D 0,17; caiu para a B +0,10, para a D
   +0,16; subiu para a B −0,07; estreia na D −0,07.
3. **Mando da Copa do Brasil**: pelos gols, 0,605 [0,579; 0,631], e o 0,652 do app de 2026
   fica fora do intervalo; pelo Brier dos 488 jogos, 0,60 e 0,652 empatam (+0,0036
   [−0,0045; +0,0118] em 2022–2025, −0,0027 em 2026). A leitura "empate fica com a mais
   simples" dá 0,60, o mesmo das ligas. Jogo de copa entre iguais: 2,12 gols (o app usava 2,50).

4. **Forma da altitude**: a reta, escrita antes de rodar, passa e é a que a régua adota; mas
   exagera entre 1 e 2 km de subida (62% de vitória do mandante previstos, 48% ocorridos em
   137 jogos) e fica curta acima de 2 km (56% contra 69% em 51 jogos). A forma com duas
   inclinações (0,24 por km até 2.800 m, 0,73 acima), escrita depois de ver isso, corrige
   parte do erro e não bate a reta pela régua (−0,0008 [−0,0030; +0,0015]).

5. **Ajustes dentro da Série D** (rebaixado da C, estreante, memória, estado): pela letra da
   régua nenhum entra, porque em 2022–2025 o intervalo não fecha (os quatro juntos, nos jogos
   da D: −0,0015 [−0,0053; +0,0028], 3 de 4 anos). Em 2026, único ano com a D de 96 clubes,
   que é o formato de 2027, dão −0,0092 [−0,0184; +0,0002] e baixam o erro de calibração da D
   de 1,9 para 1,1 ponto. A régua não previa a troca de formato.
   **Séries B e C, peça por peça:** na B há efeito de quem trocou de divisão (rebaixado da A
   +0,10 ± 0,03, promovido da C −0,07 ± 0,03; melhora nos 4 anos e em 2026, −0,0010 nos jogos
   da B, sem fechar o intervalo); memória e estado não acrescentam. Na C não há efeito de
   troca (0,00 ± 0,04 e −0,03 ± 0,04) nem de memória; o estado melhora nos 4 anos sem fechar,
   e com um clube por estado é quase um degrau de clube. Juntando a troca em A, B e D: sobre
   a variante só-Série-A, −0,0006 [−0,0014; +0,0002]; sobre "todos iguais", passa em tudo
   (−0,0017 [−0,0028; −0,0005]). Desenho que os cortes sugerem, se o dono abrir a exceção:
   A com memória e promovido; B com rebaixado e promovido; C sem ajuste; D com rebaixado,
   estreante e estado. A memória na D fica de fora: sozinha, só ajudou em 2026 (+0,0007 em
   2022–2025, 2 de 4 anos; −0,0041 em 2026).
   **Intensidade** (pergunta do dono): com METADE do coeficiente, a troca em B e D mais o
   estado na D passam nos quatro critérios e ganham mais do que inteiros (−0,0012
   [−0,0019; −0,0004], 4 de 4 anos; 2026 −0,0032 [−0,0053; −0,0011]); com 25% também passam;
   com 75% e 100%, não. Cautela: são quatro tentativas por peça, e com a intensidade escolhida
   às cegas dentro do treino o conjunto fica por um fio (−0,0007 [−0,0018; +0,0004]). O
   desenho repete novembro (semente tímida melhor). Valores a 50%: na B, rebaixado +0,05 e
   promovido −0,035; na D, rebaixado +0,08, estreante −0,035 e metade do degrau do estado. Na
   Série A a intensidade inteira está no ponto.
   **Série B, variações pedidas pelo dono:** o clube do G12 na B rende muito acima (4
   campanhas, posições 1, 1, 2 e 4; coeficiente +0,27 ± 0,06 por cima do de rebaixado) e mais
   que dobra o ganho na Série B; separar o rebaixado em 17º–18º e 19º–20º não melhora a
   previsão; o ajuste do promovido não acrescenta em 2022–2025 (ajudou em 2026).
   **O desenho que passa na régua** (`eval/desenho.mjs`), contra a variante só-Série-A:
   −0,0014 [−0,0022; −0,0006], 4 de 4 anos, 2026 −0,0029 [−0,0051; −0,0008]; contra "todos
   iguais": −0,0025 [−0,0035; −0,0013]; e passa em A, B e D separadamente.
   - Série A: memória 0,31 por ponto por jogo e promovido −0,11, inteiros.
   - Série B: rebaixado +0,05 e G12 +0,13 (metade do coeficiente); nada para o promovido.
   - Série C: nenhum ajuste.
   - Série D: rebaixado +0,06, estreante −0,04 e degrau do estado pela metade (de −0,37 no AC
     a +0,19 no DF).
   - Degraus da divisão nesse ajuste: B −0,42, C −0,46, D −0,86, sem série −1,09.
   A intensidade do G12 é decisão à parte: a metade foi aplicada por igual a B e D, mas os
   dados do próprio G12 pedem o coeficiente inteiro (clubes do G12 fizeram 1,80 ponto por
   jogo; previsto com 50%, 1,69; com 100%, 1,77). 75% é a maior que ainda passa na régua.
   Não foi escolhido às cegas: a meia intensidade saiu de uma grade de quatro valores, e o G12
   e a saída do promovido saíram de variações olhadas nos mesmos anos. Pela tabela de 2026 da
   base caíram Botafogo e Internacional: a Série B de 2027 tem dois clubes do G12.
6. **Desconto do clube de Série A dentro do Paulistão**: mede 0,20 ± 0,07 de ρ nos gols e
   não passa sozinho na régua (−0,0003). Sem ele, ajustar estadual e nacional juntos encolhe
   os degraus nacionais (Série D de −0,82 para −0,68) e a Copa do Brasil piora nos 4 anos
   (+0,0037 [−0,0011; +0,0087]; calibração da copa de 1,4 para 2,5 pontos). Com ele os degraus
   voltam ao lugar.

Achados de passagem: Séries B e C têm o mesmo nível nos jogos entre divisões; o degrau da
Série D medido na Copa do Brasil (razão de gols de 5,2 contra a A) é bem maior que o medido
no Paulistão (2,2), porque o clube paulista de divisão baixa está acima da média nacional; a
identidade de clube pela API da CBF precisa de nome, cidade e UF do estádio (27 clubes
trocaram de id entre 2021 e 2026).

## Fechamento de 03/12/2026

O que vale para 2027, depois dos backtests e das perguntas do dono. Força em ρ (logaritmo:
ataque = e^ρ, defesa = e^−ρ); os valores brasileiros vêm de um ajuste só, com 9.360 jogos de
2022–2026 (`node eval/consolidado.mjs`).

| Parâmetro | Valor | Como foi fechado |
|---|---|---|
| Degrau da divisão (Série A = 0) | B −0,43, C −0,48, D −0,84, sem série −1,09 | medido |
| Série A | memória 0,31 por ponto por jogo acima da média; promovido −0,11 (desde 14/12, com o G4 de quatro anos: memória 0,19, promovido −0,08, G4 0,23; seção "Memória longa no motor") | passou na régua |
| Série B | G12 +0,26 (efeito inteiro); rebaixado +0,045 (metade); promovido sem ajuste | G12 a 100%: decisão do dono. Rebaixado mantido por recomendação, sem objeção |
| Série C | nenhum ajuste | nada passou |
| Série D | rebaixado +0,065, estreante −0,035, estado pela metade (de −0,37 no AC a +0,20 no DF) | desenho aprovado pelo dono; passa na régua com a meia intensidade |
| Clube paulista | degrau paulista por divisão: B −0,02, C +0,10, D +0,29, sem série +0,46 (em 11/12 a B saiu: B 0, C +0,10, D +0,29, sem série +0,46; ver "Final coletada e o degrau paulista na B e na C") | passou na régua |
| Clube de Série A dentro do Paulistão | desconto de 0,19, só nos jogos do estadual | por recomendação; o dono não respondeu à pergunta — confirmar |
| Clube estrangeiro | ARG −0,05, COL −0,25, ECU −0,27, URU −0,29, PAR −0,30, CHI −0,33, PER −0,48, VEN −0,64, BOL −0,80 | passou na régua |
| Altitude do jogo | 0,37 por km de subida do visitante acima de 1.500 m, dos dois lados | reta: recomendação, sem objeção |
| Ordem do clube dentro do país | fora | recomendação, sem objeção |
| Peso na força | 1 em toda competição | nenhum peso bateu o 1 |
| Ligas | fatia do mandante 0,60; gols A 2,46, B 2,13, C 2,23, D 2,31 | decisão 5 |
| Copa do Brasil | fatia do mandante 0,60; 2,10 gols entre iguais | 0,60 por recomendação, sem objeção |
| Copas continentais | fatia do mandante 0,563; 2,25 gols entre iguais | medido |
| Paulistão | fatia do mandante 0,563; 2,24 gols entre iguais | medido |

Conferência do conjunto, com Séries A a D, Copa do Brasil e Paulistão no mesmo replay:
contra a base mínima (só o degrau da divisão), −0,0043 [−0,0059; −0,0027], 4 de 4 anos, 2026
−0,0067 [−0,0102; −0,0033]; contra o que tinha passado antes das perguntas (memória só na
Série A, com degrau paulista), −0,0017 [−0,0026; −0,0008], 4 de 4 anos, 2026 −0,0027
[−0,0047; −0,0008]. Passa nos quatro critérios nos dois casos.

Ressalvas que acompanham o fechamento: a meia intensidade saiu de uma grade de quatro
valores; o G12 são quatro campanhas e entrou inteiro por decisão do dono (pela régua,
passava até 75%); os degraus dos países vêm do estudo continental, feito com a variante
só-Série-A, e mudam na segunda casa com a partida final; estado, degrau paulista e desconto
valem só onde foram medidos (o Paulistão é o único estadual da base).

## Construção do app (03/12/2026)

Pedido do dono: "criar a aplicação com o desenho discutido; análise de xG fica para depois".

**O que existe.**

| Parte | Onde | Situação |
|---|---|---|
| Força única e partida pela regra (decisões 8 e 9) | `engine/forca.mjs`, `data/2027/parametros.json` | Os parâmetros são cópia de `eval/out/consolidado.json`; o teste exige igualdade. O replay é o mesmo dos backtests |
| Simulação (liga, desempate, mata-mata) | `engine/simulacao.mjs` | Paridade com o laço de 2026: mesma tabela em cada simulação, antes da 1ª rodada e com 7 e 18 rodadas jogadas |
| Formatos | `engine/competicoes.mjs`, `engine/copas.mjs` | Série A (pontos corridos), Série B (playoff de acesso), Série C (quadrangulares e final), Paulistão (quartas, semis, final); Série D (16 grupos e mata-mata), Copa do Brasil, Libertadores e Sul-Americana, com os confrontos sorteados a cada simulação |
| Série D e copas projetadas | `data/2027/fontes/serie_d_projetada.json`, `copa_do_brasil_projetada.json`, `continentais_participantes.json` | As duas primeiras saem do app de 2026 (`scripts/fontes/extrair_app2026.cjs`); a terceira é digitada, com as fontes. Nenhuma é lista oficial: a tela avisa em todas as seções. Desde 11/12 a Copa do Brasil vem da lista oficial (`copa_do_brasil_2027.json`) |
| Composição de 2027 | `scripts/compor2027.mjs` → `data/2027/clubes.json`, `competicoes.json` | Séries A, B e C saem dos jogos de 2026 da CBF, sem lista digitada; confere com o que a CBF e a imprensa publicaram |
| Tabela do Paulistão A1 | `data/2027/fontes/a1_tabela.json` | Os 64 jogos com mando e data-base (FPF, via Gazeta Esportiva, 25/11); batem com os 64 confrontos do sorteio |
| Projeção fora do navegador (decisão 12) | `scripts/projetar.mjs`, workflow "Publicar" | 20.000 temporadas por competição; `data/2027/projecao.json`, `predictions.jsonl` e `data/2027/evolucao.json` |
| Interface (decisões 15, 16, 18, 20) | `app/` | Dois níveis, barra fixa (Clube, 2028, Ajustes), variação desde a previsão anterior, passador de rodadas, agenda por data, clube favorito, claro e escuro, "<1" e ">99", aviso de "e se" |
| Porteiro (decisão 13) | `scripts/porteiro.mjs` | A regra está pronta e testada; o gatilho diário entra com a ingestão |
| Porteira de calibração (decisão 7) | `eval/porteira.mjs`, `eval/out/porteira.txt` | Fecha; números abaixo |

**O que tem estrutura e não tem números**: nada, desde 03/12. Série D, Copa do Brasil,
Libertadores e Sul-Americana ganharam números sobre listas e sorteios projetados (seção
"Série D, copas e drift"); Estados, Copas e Ranking de 2028, sobre a premissa de que os
estaduais de 2027 repetem 2026 (`docs/VISAO_2028.md`).
Desde 03/12 o ranking de 2028 usa os pontos de cada ano refeitos dos jogos, e o resultado real
dos estaduais de 2027 tem data marcada para entrar (`docs/ESTADUAIS_2027.md`).

**Decidido durante a construção, sem pergunta ao dono. Cada um é uma linha para inverter.**

1. **Paulistão com os números do fechamento.** Mando 0,563 e 2,24 gols nas duas divisões e em
   todas as fases, no lugar dos valores por divisão e fase do `paulistao-2027` (0,58 e 0,65
   no A1; 0,55 na A2 e 1,85 gol no mata-mata dela). O fechamento mediu um número só para o
   estadual dentro da força única; os do `paulistao-2027` foram medidos com a semente antiga.
   O que se perde: o mata-mata da A2, que lá media menos gols e mais empates.
2. **A semente do Paulistão é a força única.** A colocação nacional em logaritmo
   (`paulistao-2027`, decisão 17) sai. Efeito na primeira projeção: título do Palmeiras de
   30,5% (14/11) para 22,7%; Corinthians de 6,2% para 9,5%. A aba Evolução mostra as duas e
   diz que a primeira é do modelo antigo.
3. **Desempate.** Nas ligas da CBF: pontos, vitórias, saldo, gols pró, confronto direto só
   quando o empate é entre dois clubes (pontos e depois saldo nos jogos entre eles) e sorteio,
   tirado de um gerador à parte para não deslocar os placares. No Paulistão: sem confronto
   direto, como no regulamento de 2026. Conferir nos regulamentos de 2027 se o confronto
   direto vale entre três ou mais.
4. **Escala da simulação.** Dentro de cada competição a força entra normalizada pela média
   dos participantes na partida, e os gols esperados compensam; o λ de cada jogo é o do replay
   medido. Motivo: o drift do motor de 2026 soma um valor fixo ao ataque e à defesa, e foi
   desenhado para forças de média 1.
5. **Série D dos paulistas.** Era a lista da imprensa de 30/07/2026 (cinco clubes). Desde
   que a Série D inteira entrou, vale a lista projetada pelo app de 2026, que tem os mesmos
   cinco e o São José-SP.
6. **Formatos de 2027 como premissa**, rotulados na tela: vagas continentais da Série A pela
   regra de 2026; playoff da Série B como em 2026; Série C com 24 clubes em turno único e
   segunda fase mantida; final da Série C decidida na casa de quem somou mais pontos.
7. **Folgas da porteira para zonas.** A decisão 7 não fixa números para eventos de zona. Foram
   escritas no cabeçalho de `eval/porteira.mjs` antes de rodar: 0,5 ponto no agregado (a
   folga da régua R1), 1,0 ponto em cada quarto e em cada faixa das caudas.

**Porteira de calibração (decisão 7), `node eval/porteira.mjs`.** 16.052 previsões de zona em
2022–2026 (Séries A a D, um corte a cada duas rodadas, 2.000 simulações por corte), motor de
2027 contra o de 2026 como o eval de lá o mediu (todos partem iguais, gols e mando do app).

| Leitura | Motor de 2027 | Motor de 2026 | |
|---|---|---|---|
| Erro de calibração, 2022–2026 | 1,02 pp | 1,05 pp | passa |
| 1º, 2º, 3º e 4º quartos | 1,72 · 1,95 · 0,88 · 0,86 | 1,82 · 2,11 · 0,65 · 0,92 | passa |
| Caudas (abaixo de 5% e acima de 95%) | no máximo 1,12 pp de erro | no máximo 0,68 pp | passa na folga |
| Brier dos eventos de zona | 0,0997 | 0,1033 | −0,0036 [−0,0058; −0,0014] |
| Brier antes da 1ª rodada | 0,1726 | 0,1848 | −0,0123 [−0,0177; −0,0069] |

O jogo a jogo já estava conferido no fechamento (régua R1, critério d). Três ressalvas:

- **Só em 2026 a calibração de zonas piora**: 2,30 pp contra 1,57 (em 2022–2025, 0,89 contra
  1,05). O Brier de 2026 melhora (−0,0070 [−0,0111; −0,0030]). Por série, C (2,21 contra
  1,78) e D (1,66 contra 1,50) ficam um pouco piores, A e B melhores.
- **O improvável continua superestimado**: o que recebe de 2 a 5% (média 3,4%) acontece
  2,2% das vezes no motor novo e 2,8% no de 2026.
- **Os pontos por posição saem abertos demais antes da 1ª rodada.** Na Série A de 2022–2026 o
  17º fez 37, 43, 42, 43 e 43 pontos; a simulação dava de 32 a 41 em 8 de cada 10
  temporadas, e o real caiu dentro da faixa em 1 de 5 anos. O campeão fez 78 em média e a
  simulação dava 83. As CHANCES de zona não têm o desvio; a tela "Quantos pontos bastam" tem,
  e avisa. É o drift de 15 somado a uma partida que agora separa os clubes: entrou como dado
  no estudo do drift alternativo, feito em 03/12 (seção "Série D, copas e drift").

**Do app de 2026 que ainda não foi portado** (o ajuste "sem objetivo", m 1,23, entrou em 05/12:
ver "O ajuste 'sem objetivo' no motor de 2027"): marca do ajuste nos jogos da tabela real,
linha dinâmica das vagas continentais, "garantido" por pontos, pontos × posição,
Ranking Nacional, Estados, Copa do Brasil do ano seguinte, confronto entre dois clubes
(H2H) e o painel "Simular tudo". Nenhum faz falta antes de a bola rolar.

**Pendente de resposta do dono:** o desconto de 0,19 do clube de Série A dentro do
Paulistão, que entrou por recomendação e continua marcado "confirmar"; e as três perguntas
do fim da seção "Série D, copas e drift".

## Sonda de fontes (03/12/2026)

Workflow "Sonda de fontes" (`scripts/sonda/fontes.mjs`), disparo manual, só leitura comum.
Ela não tenta passar por proteção contra robôs: fonte que recusa é um resultado.

| Fonte | Leitura a partir da Action | O que traz |
|---|---|---|
| API do site da CBF | Responde | Séries A a D e Copa do Brasil de 2018 a 2026. A Copa do Brasil vem inteira (125 confrontos, ida e volta, pênaltis), e o mata-mata da Série D também. As edições de 2027 ainda não estão listadas |
| JSON do site da FPF | Recusa (403) | O site fica atrás de um desafio contra robôs, que barrou a leitura direta e também um navegador automatizado no runner. Um navegador comum, numa máquina comum, lê normalmente |
| Portal de jogos da Conmebol (`gol.conmebol.com`) | Recusa a leitura direta (202, corpo vazio) | Página de desafio do firewall |
| Site institucional da Conmebol | Responde | Um endpoint próprio de jogos, com placar e pênaltis, mas só os últimos 11 jogos de cada copa |
| Wikipédia em português | Responde | Jogos do A1 e da A2 de 2026 no texto das páginas. Depende de voluntário atualizar |
| ESPN | Responde | Lista Paulista, Carioca, Mineiro, Gaúcho, Libertadores e Sul-Americana. A consulta de jogos tentada voltou erro de formato; falta acertar. Não tem a A2 |
| ge | Responde | A página do Paulistão 2027 abre; os jogos em formato legível por máquina ainda não foram achados nela |

### Federações e a consulta da ESPN (14/12/2026, 22h44)

Pedido do dono (22h38), ao ver o plano de simular Carioca, Mineiro e Gaúcho jogo a jogo:
"Não poderia pegar do site das federações? Paulista inclusive". A sonda ganhou
`SO=federacoes` (sites de RJ, MG, RS, PR e SC, mais a FPF no mesmo dia) e a ESPN passou a ser
consultada pela temporada. Quatro rodadas no ramo `sonda/federacoes` (a última da Action:
49442045904).

| Fonte | Leitura a partir da Action | O que traz |
|---|---|---|
| FMF (MG), `fmf.com.br/Competicoes/ProxJogos.aspx?d=1` | Responde | O Módulo I de 2027 no próprio HTML: os 36 jogos da 1ª fase com número do jogo, data, hora, mandante, visitante e estádio. Num campeonato já jogado (Módulo II de 2026) o placar vem no mesmo bloco ("IPATINGA - SAF · 3 · X · 2 · COIMBRA SAF · Jogo 57"), com súmula em PDF por jogo. A 1ª rodada do Mineiro tem um jogo em 03/01 (North × URT) |
| FGF (RS), `fgf.com.br/competicoes?categoria=profissional&competicao=23` | Responde | A página do Gauchão no HTML, com a chave do mata-mata de 2026 (placar, agregado, link de cada jogo). A tabela de 2027 só em PDF (49 KB, abre) |
| Federação do Paraná, `federacaopr.com.br/campeonato/profissional/2026/33/` | Responde | O Paranaense 2026 no HTML: 72 jogos com data, estádio e placar. O de 2027 ainda não está no seletor |
| FCF (SC), `fcf.com.br/competicoes/2026/686/` | Responde | O Catarinense 2026 no HTML: 70 jogos com número, data, estádio e placar. O de 2027 ainda não está no seletor |
| Ferj (RJ), `fferj.com.br/campeonatos/estadual/profissional/serie-a` | Responde, sem desafio | Site em Next.js montado no servidor, sem API pública. Entre temporadas a página do Carioca não lista jogo nenhum (nem no HTML, nem nos dados da página): o formato só se confirma na 1ª rodada (13/01). A tabela de 2027 está como documento |
| FPF (SP) | Recusa (403, "Just a moment...") | Agora também a página da tabela, não só o JSON |
| ESPN, `site.api.espn.com/.../scoreboard` | Responde | O "erro de formato" de 03/12 era o intervalo de datas: `dates=AAAAMMDD-AAAAMMDD` volta 400 em todas as ligas. `dates=AAAA` traz a temporada (2026: Paulistão A1 72 jogos, Carioca 62, Mineiro 59, Gaúcho 64, com pênaltis); `dates=AAAAMMDD`, um dia; sem parâmetro, a próxima rodada, já de 2027 (Mineiro 03/01, Gaúcho 09/01, Paulistão 10/01, Carioca 13/01). Libertadores e Sul-Americana voltaram exatamente 100 jogos: parece um teto da consulta, a conferir |

Leitura: nas federações de MG, RS, PR e SC o jogo vem no HTML, sem desafio; a do RJ responde
e falta ver um jogo nela; a de SP recusa a Action. Com a ESPN funcionando, há duas fontes
independentes para Carioca, Mineiro e Gaúcho; no Paulistão continuam ESPN e Wikipédia, com a
FPF pelo Chrome do dono como desempate (decisão 14).

## O que ainda não se sabe

- Os ids das edições de 2027 na API da CBF, e o regulamento de 2027 de cada série (a Série C
  passa a ter 24 clubes pela conta de acessos e rebaixamentos de 2026; conferir o formato).
- A fonte do Paulistão: medir, em janeiro, o atraso da Wikipédia e da ESPN em relação ao jogo
  (a consulta da ESPN foi acertada em 14/12: `dates=AAAA`). O mesmo para as federações de RJ,
  MG e RS, se o jogo a jogo desses estaduais for adiante; a da Ferj ainda precisa mostrar um
  jogo (1ª rodada em 13/01).
- Conmebol: se a janela de 11 jogos basta numa semana de grupos (16 jogos por copa), e de
  onde vem a tabela de cada fase depois dos sorteios.
- A classificação doméstica de verdade dos clubes dos dez países: o backtest usou a
  numeração das vagas da Conmebol como aproximação.
- xG: o FBref deixou de publicar xG (conferido em 05/12 pelo Chrome do dono) e não há outra
  fonte aberta para 2022–2026. Decidir: coletar no Sofascore de 2027 em diante, ou tirar do
  plano. Sem dados, o estudo não roda (regra R2).
- O calendário de 2027 entrou em 05/12 (datas-base da CBF). Falta usá-lo como relógio comum de
  um drift só por clube e rodar a R1 do jogo do Brasileiro antes de uma copa (decisão 11).
- O ranking de clubes da Conmebol de dezembro de 2026: os potes usam o de dezembro de 2025.
- Os regulamentos de 2027 das Séries A, B e C e do Paulistão: formato, desempate e vagas
  estão no app como premissa (ver "Construção do app").
- A tabela da Série B (a da Série A saiu em 19/12) e a da Série C e
  da A2: até lá a ordem das rodadas é provisória e, onde há turno único, o mando é sorteado.
- O efeito da força de partida nas projeções de pré-temporada (eventos de zona): o backtest
  de dezembro mediu só o Brier por jogo.
- Se o que foi medido no Paulistão (peso 1, degrau do estado por divisão, desconto do clube
  de Série A) vale para outros estaduais. As datas dos jogos do Paulistão de 2022–2026
  também faltam: o backtest usou datas aproximadas pela rodada.

## Pendências de 2026, no `brasileiro-2026`

- Repetir a conferência com a rodada 38 oficial e rodar a corrida completa de dezembro
  (`node eval/run.cjs --full`).
- Reescrever a seção de lições do `eval/REPORT.md`, com o rótulo novo "confirmada
  multi-temporada jogo a jogo, sem efeito na tabela".

## Série D, copas e drift (03/12/2026, depois da primeira versão do app)

Quatro pedidos do dono ao ver o app: manter as cores com Gramado na frente; a chance de
título de Palmeiras e Flamengo parece baixa; simular já os cruzamentos da Série D e das
copas; e como o drift entra no Brasileiro.

### Título e drift

**Como o drift entra.** Antes de cada rodada futura, o ataque e a defesa de todo clube
recebem um ruído N(0; 0,12) (15 × 0,008), somado, com piso 0,3 e teto 3. Jogo já disputado não
tem drift: a força dele vem do replay. Em 38 rodadas o ruído acumulado tem desvio 0,74; a
vantagem de partida do Flamengo sobre o clube médio da Série A é 0,24.

**Por que o título sai baixo.** Duas causas, medidas:

- O drift de 15. Título do Flamengo em 2027: 15,8% com drift 15, 21,3% com 10, 31,3% com 5 e
  41,2% sem drift. Palmeiras: 10,9%, 13,7%, 18,1% e 21,5%.
- A regra de partida só olha um ano (0,31 de força por ponto por jogo acima da média).

**O que a história diz** (2006–2026, 21 temporadas): o campeão repetiu o título em 6 (29%)
e o vice anterior foi campeão em 2 (10%). O modelo dá 16% e 11%. No backtest, o favorito do
modelo antes da 1ª rodada recebeu 16%, 21%, 12%, 13% e 13% (2022 a 2026) e foi campeão em
três dos cinco anos. As duas leituras apontam para o mesmo lado: o favorito está
subestimado.

**Estudo do drift alternativo (`node eval/drift.mjs`, régua D1–D4 escrita no cabeçalho antes
de rodar).** 12.512 previsões de zona em 2022–2025 e 3.540 em 2026.

| Forma | 70–80% em 2022–25: anunciado → ocorrido | Calibração 2022–25 | Calibração 2026 | Leitura |
|---|---|---|---|---|
| drift 15 (no ar) | 75,1 → 76,0 | 0,89 pp | 2,30 pp | — |
| drift 10 | 74,9 → 69,4 | 0,89 pp | 1,17 pp | falha D1 |
| drift 5 | 74,8 → 65,9 | 2,13 pp | 1,16 pp | falha D1 e D3 |
| sem drift | 74,8 → 65,9 | 2,89 pp | 1,69 pp | falha D1, D2 e D3 |
| 15 que cai até zero | 74,7 → 67,5 | 1,40 pp | 1,14 pp | falha D1 e D3 |

**Pela régua, nenhuma passa e o drift 15 fica.** O que os cortes ao lado mostram, sem entrar
na leitura: por série, o drift 10 calibra melhor a A (0,71 contra 1,17 pp) e a B (1,62 contra
1,99) e pior a C (2,68 contra 2,21); 2022–2025 e 2026 puxam para lados opostos na faixa de
70–80%; e nos pontos por posição antes da 1ª rodada o drift 5 é o que acerta (17º da Série
A dentro da faixa em 5 de 5 anos, contra 1 de 5 com drift 15). Sugestão levada ao dono, sem
mexer no que está no ar: drift 10 nas Séries A e B, 15 na C e na D.

### Série D e copas com lista e sorteio projetados

O pedido foi ter números antes das listas e dos sorteios oficiais. Cada uma dessas quatro
competições carrega na tela, em todas as seções, o aviso "Projeção sobre projeção".

**De onde vêm os participantes.**

| Competição | Fonte | O que falta |
|---|---|---|
| Série D (96 clubes, 16 grupos) | App de 2026: alocação das vagas pelo regulamento e grupos montados por geografia, com os jogos até 02/12 | A lista e o sorteio da CBF, perto de março. Uma vaga de SC em aberto |
| Copa do Brasil (128) | App de 2026: 20 da Série A, seis campeões (Sport pelo Nordeste, Paysandu, Anápolis, Avaí, Maringá, Uberlândia) e 102 vagas de estado; a fase de entrada pelo ranking da CBF projetado | Lista e sorteio da CBF. Seis vagas de estado dependem de copas estaduais sem campeão nos dados (CE, MS, MT, PB, PR, SC) |
| Libertadores (47) | Imprensa até 03/12: Palmeiras, Flamengo, Cruzeiro, Fluminense, Bahia e Grêmio nos grupos; Athletico-PR e Santos na Fase 2 | 11 vagas de outros países entram como "vaga do país"; a fase de entrada de oito clubes é premissa |
| Sul-Americana (44) | Imprensa até 03/12: Bragantino, Vasco, Atlético-MG, São Paulo, Corinthians e Coritiba | 28 das 38 vagas de fora do Brasil ainda entram como vaga do país |

O `results.json` do app de 2026 parou na rodada 37 da Série A. O extrator acrescenta, em
memória, os dez jogos da rodada 38 dos dados da CBF deste repositório; com isso a Série A de
2027 do app é a mesma daqui (o gerador confere) e a Copa do Brasil fica sem dúvida de
rebaixamento.

**Formatos, conferidos com os jogos de 2026 da CBF onde havia jogo** (`test/copas.test.mjs`
refaz a conferência):

- Série D: 2ª fase cruzada entre grupos vizinhos (1º × 4º e 2º × 3º); 3ª fase e oitavas em
  chave fixa (os 24 confrontos de 2026 batem); quartas reordenadas pela campanha somada
  (1 × 8, 4 × 5, 2 × 7, 3 × 6: bate com 2026); semifinais e playoff de acesso com os
  vencedores e os perdedores dos mesmos pares; a volta na casa do mais bem colocado no grupo
  na 2ª fase e da melhor campanha somada dali em diante (os 65 confrontos de 2026 batem).
- Copa do Brasil: fases de 2027 deduzidas do tamanho (36 na 1ª, 66 entram na 2ª, seis na 3ª,
  Série A na 5ª: 127 confrontos e 157 jogos, o número que a CBF anunciou). Em 2026 a 5ª fase
  teve cinco confrontos entre clubes da Série A, o que um sorteio sem potes daria (6 em
  média).
- Libertadores e Sul-Americana: distribuição de vagas e formato de sempre da Conmebol.

**Decidido sem pergunta ao dono. Cada um é uma linha para inverter.**

1. **Sorteio simulado sem potes.** Copa do Brasil: todo confronto ao acaso, mando sorteado
   no jogo único. Continentais: sem potes (o ranking da Conmebol de dezembro não saiu), só a
   regra de não repetir país na Fase 2 e nos grupos. Com potes, os brasileiros mais bem
   ranqueados pegariam grupos um pouco mais fáceis.
2. **Drift nas copas: a regra das ligas, por data de jogo da própria copa.** Um passo antes
   de cada data, para todos os clubes; a ida e a volta de uma fase entram juntas. Como a
   chave junta clubes de Série A e de Série D, a força entra sem normalizar e o drift
   multiplica em vez de somar (para o clube médio é o mesmo número). Testado e não adotado:
   contar pelo calendário, uma rodada da Série A a cada oito dias, que deixa as copas mais
   abertas (Flamengo campeão da Libertadores 10,3% contra 12,6%; brasileiros 49% contra 55%).
3. **Clube estrangeiro sem nome próprio.** Vale pelo país e pela altitude da casa, como o
   backtest adotou. Bolívar e Always Ready entram como clube boliviano médio, em La Paz e em
   El Alto. Vaga sem dono sorteia a casa, a cada simulação, entre as casas dos clubes do
   país nas copas de 2022 a 2026.
4. **Quem desce da Libertadores para a Sul-Americana** é sorteado junto, mas chega com a
   força da simulação da Sul-Americana, não com a que tinha na da Libertadores.
5. **Empate em mata-mata: pênaltis, 50% para cada lado**, em todas as copas e fases.
6. **Série D de quem não sobe.** Na área 2028 o clube da Série D aparece só com a chance de
   subir; a vaga na Série D de 2028 depende do estadual e não é simulada.
7. **Arquivo de previsões.** Uma competição só ganha linha nova quando os números mudam.
   Antes bastava mudar o código do motor, e cada mexida arquivaria linhas repetidas.
8. **Datas das fases intermediárias das copas** são aproximadas; não entram em nenhuma conta.

**O que sai** (20.000 temporadas, drift 15):

| Competição | Favoritos |
|---|---|
| Copa do Brasil | Flamengo 12,8%, Palmeiras 10,1%, Cruzeiro 9,0%. Clubes da Série A somam 95% |
| Libertadores | Flamengo 12,6%, Palmeiras 10,2%, Cruzeiro 9,4%. Brasileiros somam 55% |
| Sul-Americana | Bragantino 5,6%, Atlético-MG 5,5%. Brasileiros somam 42% |
| Série D | Acesso: Capital 14,7%, Portuguesa-SP 12,7%; o menor, 0,8% |

**Sensibilidade ao drift, e um teste de fora.** Título do Flamengo na Libertadores: 12,6%
com drift 15, 16,0% com 10, 19,3% com 5, 21,1% sem drift. Brasileiros campeões: 55%, 63%,
70% e 74%. O Brasil ganhou as oito últimas Libertadores; com 55% por ano isso acontece uma
vez em 120, com 70% uma vez em 17 (leitura sugestiva, não régua: a sequência foi escolhida
depois de acontecer). Na Copa do Brasil a Série A soma 95%, 97%, 98% e 98%, e
nenhum clube de fora dela foi campeão nos últimos vinte anos. É o mesmo sinal do título do
Brasileiro: as copas pedem menos drift, ou uma partida que separe mais os clubes. Não há
régua para as copas ainda; a que cabe é uma porteira de mata-mata (chance de passar de cada
fase em 2022–2026, com as chaves reais), que não foi feita.

**Ainda não entra:** chave oficial e placar real de copa (a simulação recusa placar de copa
em vez de ignorar). A Copa do Brasil começa em 06/01: quando a CBF sortear, a chave real
substitui o sorteio simulado, fase a fase.

**Perguntas ao dono.**

1. Drift: respondida em 04/12/2026. Fica o 15, com a volta de 0,95 nas Séries A, B e C e
   solto na D (seção "Queda dos favoritos, potes e a tela"). Nas copas, o teste pedido pelo
   dono não achou forma melhor que a solta: ficam como estão, salvo decisão em contrário.
2. Respondida em 04/12/2026 pela medida: memória de dois ou três anos e estilo herdado não
   passam na régua. A regra de um ano fica. Reaberta em 13/12 (`eval/elite.mjs`: o G4 de
   quatro anos passa na régua P) e levada ao motor em 14/12, com a guarda M2 falhando na
   borda (seção "Memória longa no motor").
3. A porteira de mata-mata: a parte do drift foi feita em 04/12 (`eval/copas_horizonte.mjs`).
   Falta a parte do sorteio (potes e vantagens das primeiras fases), que só cabe quando a
   chave oficial entrar.

## Queda dos favoritos, potes e a tela (04/12/2026)

Nove pontos do dono ao usar o app: a chance de queda de Flamengo e Palmeiras continua alta
demais ("quase 1 em 10 do Palmeiras cair?"); o São Paulo, que teve um dos piores ataques e uma
das melhores defesas de 2026, aparece com ataque melhor e defesa pior; se os grupos da
Libertadores usaram os potes prováveis; e seis pedidos de tela (detalhe por clube e por estado
em 2028, o 16º no lugar do 17º, ordenar pelas colunas, a sigla do estado, escolher o clube
pela série, e a análise que dependia do Chrome).

### Queda dos favoritos: o que 20 temporadas dizem

**Dados.** A base longa da Série A (`eval/dados/serie_a_longa.json`, montada por
`eval/dados/montar_serie_a_longa.mjs`): 2003 a 2024 de um CSV público (o arquivo
`campeonatobrasileirofull.csv` do Projeto), mais 2025 e 2026 da CBF. São 24 temporadas e 9.545
jogos. Conferida onde as duas fontes se cruzam: de 2021 a 2024, os 20 clubes de cada ano têm
os mesmos pontos, gols marcados e gols sofridos. Resultados de campo (2013 sem a perda de
pontos da Portuguesa).

**Régua H, escrita no cabeçalho de `eval/longa.mjs` antes de medir.** H1: a faixa p10–p90 dos
pontos de cada clube antes da 1ª rodada tem de conter o resultado em 75% a 85% dos casos em
2007–2021 e em 72% a 88% em 2022–2026. H2: o número de rebaixados entre os quatro primeiros do
ano anterior tem de cair no intervalo de 90% do que as chances anunciadas implicam. H3: idem
para o título do favorito do modelo. H4: a guarda de dentro da temporada (os critérios D2 a D4
do estudo do drift, contra o drift 15, e a faixa de 70–80% com folga de 2 pontos).

**O que saiu** (`node eval/longa.mjs horizonte` e `guarda`; 400 clubes-temporada, 4.000
campeonatos por temporada e por forma):

| Forma | Faixa p10–p90 contém (2007–21 · 2022–26) | Quedas entre os 4 primeiros do ano anterior: anunciadas · ocorridas | Título do favorito: anunciado · ocorrido | H1–H3 | Faixa de 70–80% dentro da temporada, 2022–25 | H4 |
|---|---|---|---|---|---|---|
| drift 15 (no ar) | 93,0% · 90,0% | 9,0 · 2 | 2,4 · 6 | falha nas três | 75,1 → 76,0 | referência |
| drift 10 | 89,3% · 88,0% | 6,8 · 2 | 3,1 · 6 | falha H1 e H2 | — | — |
| drift 5 | 79,7% · 72,0% | 3,9 · 2 | 4,5 · 6 | passa | 74,8 → 65,9 | falha |
| sem drift | 68,0% · 58,0% | 2,2 · 2 | 5,9 · 6 | falha H1 | — | — |
| nível 0,15 (um choque só, antes da 1ª rodada futura) | 80,0% · 72,0% | 4,0 · 2 | 4,4 · 6 | passa | 75,0 → 68,9 | falha |
| nível 0,20 | 84,0% · 84,0% | 5,1 · 2 | 3,8 · 6 | passa | 75,0 → 71,4 | falha por 0,7 pp |
| drift 15 que volta 0,90 | 79,3% · 73,0% | 4,3 · 2 | 4,2 · 6 | passa | 74,9 → 69,8 | falha |
| drift 15 que volta 0,95 | 84,0% · 84,0% | 6,0 · 2 | 3,4 · 6 | passa | 75,0 → 71,0 | falha por 1,1 pp |

Os dois rebaixados entre os 80 que tinham ficado nos quatro primeiros: Botafogo em 2014 e
Fortaleza em 2025. Entre os 40 campeões e vices, nenhum caiu; o drift 15 lhes dava 9,8% de
chance de queda em média, a volta de 0,95 dá 5,9% e a de 0,90, 3,9%.

**Leitura.** O drift 15 falha nas três réguas de antes da 1ª rodada: o desvio previsto dos
pontos é 15,4 e o erro real é 11,2. Dentro da temporada ele é o único que acerta a faixa de
70–80%. Ou seja: perto, o passeio de 0,12 por rodada está certo; longe, ele abre demais,
porque em 38 rodadas o ruído acumulado (0,74) é três vezes a vantagem do Flamengo (0,24). A
forma "que volta" faz as duas coisas: o ruído de cada rodada é o do drift 15, mas a cada
rodada só sobra a fração φ do desvio acumulado, e a dúvida para de crescer em 0,12/√(1−φ²)
(0,38 com φ 0,95). **Pela letra da régua, nenhuma forma passa em H1 a H4.** As duas que
chegam mais perto, volta de 0,95 e nível de 0,20, falham só na faixa de 70–80% de 2022–2025,
por cerca de 1 ponto percentual, e em 2026 erram menos que o drift 15 nessa mesma faixa (6,3
contra 8,9). Ao lado, sem entrar na leitura: calibração de zona por série em 2022–2026, volta
de 0,95 contra drift 15: A 0,76 contra 1,17 pp; B 1,62 contra 1,99; C 2,32 contra 2,21; D 1,44
contra 1,66.

**O que mudaria em 2027** (20.000 temporadas, sem gravar):

| Clube | Título: no ar → volta 0,95 | Queda: no ar → volta 0,95 | Pontos p10–p90: no ar → volta 0,95 |
|---|---|---|---|
| Flamengo | 15,8% → 23,5% | 4,9% → 1,9% | 44–83 → 51–81 |
| Palmeiras | 10,9% → 15,3% | 8,1% → 3,6% | 40–80 → 47–78 |
| Cruzeiro | 11,3% → 13,2% | 7,7% → 4,5% | 40–81 → 46–77 |
| São Paulo | 3,7% → 2,7% | 21,1% → 21,0% | 31–72 → 35–66 |
| Vila Nova | 1,8% → 0,9% | 30,8% → 35,5% | 27–67 → 30–61 |

Na temporada do meio, o 16º passa de 39 para 42 pontos (nos últimos cinco anos fez 41, 44,
44, 44 e 44) e o campeão, de 83 para 77 (fez 81, 70, 79, 79 e 82). Na Série B o acesso de
Botafogo e Internacional vai de 46% para 64%; nas copas, o título do Flamengo na Libertadores
vai de 12,7% para 15,4%.

**O que foi feito, sem mexer no que está no ar.** O motor ganhou a opção
(`CFG_MODELO.volta`, 1 por padrão; `engine/simulacao.mjs`, `competicoes.mjs` e `copas.mjs`):
com 1 os números saem idênticos, bit a bit, aos de antes. A tela ganhou o ajuste "Até onde
essa incerteza vai" (Solta, a publicada; Presa à força de partida, a de 0,95), que refaz a
competição aberta no aparelho, e o aviso de "Quantos pontos bastam" da Série A passou a dizer
o que foi medido. **Trocar a publicada é decisão do dono** (tomada no mesmo dia: ver "Decisão
do dono", abaixo). A recomendação é a volta de 0,95:
é a menor mudança em relação ao que foi medido, serve a ligas e copas com o mesmo mecanismo, e
tira boa parte do excesso de longe (a faixa de 80% passa a conter 84% em vez de 92%; as quedas
anunciadas entre os quatro primeiros, 6 em vez de 9, contra 2) ao custo de 1 pp numa faixa de
perto. Ainda sobra excesso: quem quiser fechar mais tem a volta de 0,90, que acerta H1 a H3 no
alvo e falha mais em H4.

### As quatro séries antes da 1ª rodada, e o drift zero

Duas perguntas do dono depois da leitura acima: se o preso funciona melhor também nas Séries
B, C e D, e como fica o drift zero. Só há cinco temporadas com as quatro séries (2022 a 2026),
no replay da porteira; `node eval/horizonte_series.mjs`, com a régua S escrita no cabeçalho
antes de rodar: S1, a faixa p10–p90 dos pontos contém o resultado tantas vezes quanto o
próprio modelo diz (o nominal passa de 80% porque os pontos são inteiros), com folga de 8
pontos em A, B e C e de 6 na D; S2, os favoritos na zona ruim dentro do intervalo de 90%; S3,
Brier de zona contra o solto. Na Série C é a primeira fase; na D, a fase de grupos.

| Série (clubes) | Solto 15: faixa contém · nominal | Preso 0,95 | Sem drift | Desvio previsto dos pontos: solto · preso · sem drift (erro real) |
|---|---|---|---|---|
| A (100) | 92% · 81% | 84% | 58% | 15,2 · 11,8 · 7,6 (11,7) |
| B (100) | 93% · 81% | 82% | 64% | 14,6 · 11,4 · 7,6 (10,8) |
| C (100) | 89% · 82% | 87% | 79% | 7,7 · 6,9 · 5,4 (6,3) |
| D (352) | 80% · 83% | 76% | 68% | 5,7 · 5,3 · 4,5 (6,1) |

- **Séries A e B:** o solto falha em S1 e o preso de 0,95 passa, com o desvio previsto quase
  igual ao erro real. A Série A de 2022–2026 repete o que as 20 temporadas mostraram.
- **Série C:** todas as formas ficam dentro da folga. O solto abre um pouco demais (7,7
  contra 6,3) e o preso chega mais perto.
- **Série D:** é o contrário. O solto já está no ponto, até um pouco fechado (5,7 contra
  6,1), e qualquer forma mais fechada falha em S1. A força de partida de um clube da Série D
  diz pouco sobre ele; ali o espalhamento do drift faz falta.
- **Sem drift:** fecha demais em A, B e D. Dentro da temporada (estudo de 03/12) é a pior
  forma: o que ele anuncia com 75% acontece 66%, e o que anuncia com 2% acontece 4,7%;
  calibração de 2,9 pp contra 0,9 do drift 15, e pior nas quatro séries. O único ponto a
  favor é a ponta dos favoritos da Série A (2,2 quedas anunciadas contra 2; 5,9 títulos
  contra 6).
- **S2 e S3:** os favoritos caem dentro do intervalo em todas as formas e séries (são 20 por
  série, pouco para separar), e nenhuma forma muda o Brier de zona além do acaso; a
  estimativa pontual favorece o preso de 0,95 nas quatro (−0,0026, −0,0024, −0,0016, −0,0016).

**O que isso muda na recomendação.** A volta de 0,95 fica para as Séries A e B; na C tanto
faz (o preso é um pouco melhor); **a Série D fica com o drift solto**. As copas continuam sem
régua.

Ao lado, os pontos por posição antes da 1ª rodada (previsto na temporada do meio menos real,
média de 2022–2026; entre parênteses, em quantos dos cinco anos o real caiu na faixa):

| Posição | Solto 15 | Preso 0,95 | Sem drift |
|---|---|---|---|
| Série A, campeão (78,2) | +4,4 (4/5) | −0,4 (4/5) | −4,8 (3/5) |
| Série A, 16º (43,4) | −4,4 (1/5) | −1,6 (5/5) | +0,4 (5/5) |
| Série B, campeão (71,8) | +8,6 (2/5) | +3,4 (4/5) | −1,2 (5/5) |
| Série B, 16º (42,6) | −3,2 (3/5) | −0,8 (5/5) | +1,8 (3/5) |
| Série C, campeão (36,0) | +4,2 (3/5) | +3,0 (3/5) | +0,4 (4/5) |
| Série C, 17º (20,2) | −2,2 (3/5) | −1,2 (4/5) | +0,4 (5/5) |

### Decisão do dono (04/12/2026): presa nas Séries A, B e C, solta na D

"Ok com o resto", em resposta a "A, B e C presas, D solta, copas como estão", e o pedido de
testar as copas também. O que mudou:

- **A volta é de cada competição.** `data/2027/definicoes.json` traz `"volta": 0.95` nas
  Séries A, B e C; quem não tem o campo fica com 1 (Série D, copas, Paulistão A1 e A2).
  `CFG_MODELO.volta` passou a ser `null`, que quer dizer "a de cada competição"; um número ali
  (o ajuste da tela) vale para todas. A regra está em `voltaDe`, em `engine/competicoes.mjs`.
- **A projeção publicada mudou nas Séries A, B e C** (uma linha nova de cada no arquivo de
  previsões, com `config.volta` 0,95) e, por elas, na visão de 2028. Série A: Flamengo com
  23,5% de título e 1,9% de queda (eram 15,8% e 4,9%); Palmeiras 15,3% e 3,6% (eram 10,9% e
  8,1%); o 16º faz 42 pontos na temporada do meio (eram 39). Série B: Botafogo e
  Internacional sobem em 64% e 63% das temporadas (eram 46%).
- **Ajustes** tem três opções: Publicada, Solta em tudo e Presa em tudo. A chave do ajuste
  guardado no aparelho mudou (`br27-ajustes2`), porque o `volta: 1` de antes queria dizer
  "publicada" e agora quer dizer "solta em tudo".
- **Os avisos da tela** foram refeitos com o que foi medido na forma publicada de cada série.
- **Sabendo de quê:** dentro da temporada, a presa passa 1 ponto percentual do limite que a
  régua H4 tinha fixado para a faixa de 70–80%. O Paulistão não tem medida; as copas foram
  testadas em seguida (abaixo) e ficam soltas.

### As copas: o drift de longe (porteira de mata-mata, parte do drift)

Pedido do dono junto com a decisão acima: "dá para testar as copas também?".
`node eval/copas_horizonte.mjs`, com a régua K no cabeçalho antes de rodar. Copa do Brasil,
Libertadores e Sul-Americana de 2022 a 2026, 30 cortes: na véspera da fase com 32 clubes e das
oitavas (Copa do Brasil), da fase de grupos e das oitavas (as duas continentais). A fase do
corte usa os confrontos e os grupos reais; as seguintes são sorteadas, como no motor. São
2.720 eventos de "chega à fase tal" e "é campeão", 2.320 deles a quatro datas de jogo ou mais.
Cortes antes disso ficaram de fora: ali o sorteio real tem potes e vantagens que o motor ainda
sorteia ao acaso, e o erro disso se confundiria com o do drift.

| Forma | K1: Brier a 4+ datas, contra o solto | Títulos dos favoritos: anunciado · ocorrido | Brasileiros campeões da Libertadores a partir dos grupos (ocorreram 5) |
|---|---|---|---|
| solto 15 (no ar) | 0,0983 | 4,8 · 5 | 3,3 |
| preso 0,95 | −0,0001 [−0,0003; +0,0000] igual | 5,0 · 5 | 3,5 |
| preso 0,90 | −0,0002 [−0,0005; +0,0001] igual | 5,1 · 5 | 3,6 |
| drift 30 | +0,0014 [+0,0003; +0,0027] **pior** | 3,7 · 5 | 2,5 |
| drift 10 | −0,0002 [−0,0005; +0,0002] igual | 5,2 · 5 | 3,6 |
| drift 5 | −0,0002 [−0,0008; +0,0004] igual | 5,5 · 5 | 3,8 |
| sem drift | −0,0001 [−0,0008; +0,0006] igual | 5,7 · 5 | 3,9 |
| solto 15, réplica com outra semente | +0,0000 [−0,0001; +0,0002] | 4,8 · 5 | 3,3 |

**Leitura pela régua.** Nenhuma forma é melhor que o solto; o drift 30 é pior (o estrago está
na Libertadores, +0,0033). Sem "melhor" em K1, não há motivo medido para trocar o que as copas
têm no ar: **ficam com o drift 15 solto.** O preso de 0,95 não se distingue do solto (só na
Libertadores encosta: −0,0003 [−0,0007; −0,0000]); adotá-lo nas copas por uniformidade não
teria a medida contra, nem a favor.

Ao lado: a mais de dez datas do corte, toda forma mais fechada tem estimativa pontual melhor
(preso 0,95 −0,0003, sem drift −0,0008), sem fechar o intervalo. Os brasileiros campeões da
Libertadores saem subestimados em todas (3,3 a 3,9 anunciados, 5 ocorridos); com cinco
edições, isso não separa as formas.

**O que este teste não vê.** O horizonte das copas a partir da fase com 32 clubes é de 7 a 13
datas, contra 38 de uma liga: é pouco para o solto e o preso se afastarem. As chances de
dezembro, de antes do sorteio, olham mais longe (até 19 datas na Libertadores) e ali as formas
diferem mais (título do Flamengo na Libertadores: 12,7% solto, 15,4% preso), mas não há como
conferir esse trecho sem os potes e as vantagens do sorteio real. Os jogos continentais não
alimentaram a força dos brasileiros neste estudo (no motor de 2027 alimentam).

**A primeira rodada estava errada, e por quê.** Com 4.000 simulações, o controle (K3) acusou
"melhor" a até duas datas para preso de 0,95, preso de 0,90 e drift 10, sem ordem com o tamanho
do drift, e o K1 dava os três como melhores (−0,0006 [−0,0009; −0,0003] para o preso de 0,95).
Era ruído de Monte Carlo: os sorteios não eram comuns às formas (o Poisson do motor gasta um
número variável de sorteios por gol), e duas rodadas da mesma forma já diferiam nessa ordem.
Refeito com 20.000 simulações e sorteios comuns de verdade, e com o controle trocado por uma
réplica do solto com outra semente, que agora difere em 0,0000. O K3 original também estava
mal escrito (o passo de drift da fase do corte entra antes do confronto, então alguma diferença
a uma ou duas datas é esperada). K1, K2 e a leitura não mudaram entre as rodadas.

### Força de partida: mais anos de memória e o estilo herdado (Parte P)

As duas candidatas que o registro tinha como "falta medir", na Série A de 2007 a 2025 (7.219
jogos; 2026 confirma), com a régua R1 esticada (intervalo fora do zero, 13 de 19 anos, não
piorar em 2026, calibração). Brier por jogo da base: 0,6142.

| Candidata | 2007–2025 | Anos | 2026 | Leitura |
|---|---|---|---|---|
| Memória de 2 anos | −0,0004 [−0,0011; +0,0003] | 12/19 | +0,0002 | não passa |
| Memória de 3 anos | −0,0004 [−0,0013; +0,0004] | 10/19 | +0,0002 | não passa |
| Estilo herdado (ataque e defesa separados pelo saldo de estilo do ano anterior) | −0,0001 [−0,0002; +0,0000] | 13/19 | +0,0001 | não passa |
| As duas juntas | −0,0005 [−0,0012; +0,0002] | 12/19 | +0,0003 | não passa |

Nenhuma passa. A regra de um ano fica.

### São Paulo: o que a tela dizia

Em 2026 o São Paulo fez 49 pontos, 44 gols (13º ataque, empatado com outros três) e sofreu 43
(3ª defesa). A tela mostrava "−2% gols marcados, +2% gols sofridos" porque a força de partida é
um número só (0,31 por ponto por jogo acima da média), espelhado em ataque e defesa: os dois
percentuais eram a mesma informação, apresentada como se fossem duas medidas. Corrigido na
tela: antes do primeiro jogo de 2027 o cartão mostra a força de partida como um número, diz o
que ela significa e traz os fatos de 2026 (pontos, gols e a ordem do ataque e da defesa);
ataque e defesa separados só aparecem depois que os jogos de 2027 os separarem. `clubes.json`
passou a guardar os gols e as posições de 2026 (`em2026.gp`, `gs`, `ataque`, `defesa`).

### Potes prováveis na Libertadores e na Sul-Americana

Não tinham sido usados: os grupos saíam de sorteio simples, só com o veto a dois clubes do
mesmo país, e a premissa estava escrita na tela. Agora (`engine/copas.mjs`): nos grupos, o
campeão da edição anterior (Palmeiras) e os sete mais bem colocados no ranking da Conmebol
formam o pote 1, os oito seguintes o pote 2, e assim por diante; quem vem da Fase 3 fecha o
pote 4, e na Sul-Americana, quem desce da Libertadores. Nas Fases 1 e 2 da Libertadores, a
metade mais bem colocada é cabeça de chave e decide em casa. O ranking é o de 15/12/2025
(`data/2027/fontes/ranking_conmebol.json`, os 50 primeiros), o último publicado; o que vale
para os sorteios de 2027 sai em dezembro de 2026 e entra no primeiro momento do roteiro dos
estaduais (04/01). Vaga sem nome e clube fora dos 50 primeiros entram atrás dos demais, em
ordem sorteada a cada simulação: é premissa.

Efeito, 20.000 temporadas: passar do grupo, Cruzeiro 80,6% → 77,3% (no pote 2, o cabeça dele
é sempre Boca, Peñarol, Olimpia ou Independiente del Valle), Palmeiras 81,3% → 82,8%; na
Sul-Americana, São Paulo 59,8% → 61,7% e Vasco 63,8% → 62,2% (o Vasco não está entre os 50).
A soma dos títulos brasileiros não muda na Libertadores (55,4%) e vai de 42,2% a 42,8% na
Sul-Americana. As duas ganharam uma linha nova no arquivo de previsões.

### Quantos pontos bastam: o 16º

A linha de queda mostrava o primeiro que cai (17º). Passou a mostrar o último que se salva
(16º na Série A e na B, 22º na C, 14º no Paulistão), que é a conta que o torcedor faz. O aviso
ao lado foi refeito com a mesma conferência de 2022 a 2026 (`eval/out/porteira.json`): o 16º
sai 4,4 pontos abaixo do real na Série A e 3,2 na B.

### Tela

- Toda linha da área 2028 abre um detalhe. Séries: a chance em cada série, o caminho e a
  posição na liga de 2027. Estados: a chance de cada número de clubes em cada série e os
  clubes do estado. Copas: as duas continentais, por onde vem a vaga na Libertadores e a
  Copa do Brasil. Ranking: os pontos já contados, o que 2027 acrescenta e a faixa ao lado dos
  vizinhos de posição. O motor de 2028 passou a guardar o que isso pede (`dist`, `q`, `ja`,
  `via`; `docs/VISAO_2028.md`).
- Todo cabeçalho de tabela de chances ordena: um toque, do maior para o menor; outro,
  inverte; o terceiro, volta à ordem de origem. Vale na Projeção de toda competição, na tela
  de adversários, na classificação de "Uma temporada" e nas tabelas de 2028.
- A sigla do estado ao lado do nome do clube, como no app de 2026 (a do país, para os
  estrangeiros); quem já a traz no nome fica sem.
- Na área Clube e em Ajustes, primeiro a série, depois o clube.

### xG

Não rodou de novo. Pelo navegador do app, o FBref (a fonte com xG por jogo numa página só por
temporada) fica preso na verificação de robô da Cloudflare: a página chegou a "verificando" e
voltou à caixa; a leitura direta da página também é recusada; e a consulta à interface interna do
Sofascore foi barrada. Nada disso foi contornado. Caminhos que restam: a extensão do Chrome
conectada (o Chrome do dono passa na verificação), ou o dono exportar as cinco tabelas do
FBref (Série A de 2022 a 2026, "Share & Export", "Get table as CSV") e anexar. O desenho do
estudo continua o do registro: mistura de gols e xG na atualização da força, só Série A,
régua R1.

Em 05/12, a pedido do dono, de novo pelo navegador do app: o Sofascore abre normalmente e a
página da Série A carrega; a leitura dos dados por jogo pela interface interna do site foi
barrada outra vez pela checagem de permissão da sessão. Ler 1.900 páginas de jogo uma a uma
não é caminho. Nada foi contornado.

Na tarde de 05/12, pelo Chrome do dono (a extensão conectou): **o FBref não tem mais xG.** As
páginas de jogos da Série A de 2026 e de 2024 abrem sem a verificação de robô, e a tabela traz
rodada, data, mandante, placar, visitante, público, estádio e árbitro; as colunas de xG saíram
e a palavra não aparece na página. O caminho "exportar as cinco tabelas do FBref" deixou de
existir. Não achei outra fonte aberta com xG por jogo de 2022 a 2026 numa tabela só (uma busca
e uma página de estatísticas conferidas). O que sobra: xG por jogo no Sofascore, lido jogo a
jogo; para trás são 1.900 páginas, para a frente são 10 por rodada. Proposta ao dono: coletar
a partir de 2027 e medir no fim do ano, ou tirar o xG do plano.

## Perguntas de 05/12/2026: uma força, um drift, um calendário

### O que o motor faz hoje

A força de agora já é uma só: um número por clube, o mesmo em qualquer competição, e todo
jogo real de qualquer competição o atualiza, em ordem de data. O que é separado é o caminho
sorteado para o futuro (o drift): cada competição sorteia o seu, para cada clube. Um clube que
"melhora" na Série A sorteada não leva isso para a Libertadores sorteada. A visão de 2028 já
sorteia as nove competições juntas, uma temporada de cada por vez, e aplica as regras de vaga
ao conjunto; o que não se junta é o caminho da força.

O que isso muda: a chance de cada competição vista sozinha quase não depende disso. O que
depende são as contas que juntam competições: a vaga de Libertadores que passa adiante quando o
campeão da Copa do Brasil também está no G4 (com caminhos separados, isso acontece menos do que
deveria), a faixa de pontos do RNC (Série A mais Copa do Brasil; com caminhos separados, fica
estreita demais) e qualquer pergunta de dobradinha.

Um caminho por clube pede duas coisas: a forma (presa ou solta) passa a ser do clube, não da
competição: presa para os clubes de A, B e C, solta para os da D, o que as medidas permitem
(nas copas a presa e a solta não se distinguem); e um relógio de calendário comum, em vez de
"por rodada" nas ligas e "por data de jogo" nas copas. As datas-base de 2027 entraram no mesmo
dia (calendário da CBF de 09/10/2026). Com o relógio novo, o
tamanho do drift precisa ser medido de novo (réguas H, S e K).

### Uma copa mexe com o campeonato? (eval/congestao.mjs)

Série A de 2022 a 2026, 3.800 jogos-clube. Resíduo = pontos feitos menos esperados pelo
replay com a regra publicada. Comparação dentro do mesmo clube no mesmo ano (jogos com copa
perto contra jogos sem), para não confundir calendário com tamanho do clube. Régua escrita
antes: existe se o intervalo de 95% exclui zero e o sinal se repete em 4 de 5 anos; relevante
se |efeito| ≥ 0,10 ponto por jogo.

| Marca (janela de 4 dias) | Efeito, pts/jogo | Intervalo 95% | Mesmo sinal | Régua |
|---|---|---|---|---|
| Copa 1–4 dias antes | −0,024 | [−0,115; +0,070] | 3/5 | não existe |
| Copa 1–4 dias depois | −0,102 | [−0,193; −0,007] | 4/5 | existe, relevante (no limite) |
| Libertadores/Sul-Americana antes | −0,069 | [−0,183; +0,038] | 4/5 | não existe |
| Libertadores/Sul-Americana depois | −0,105 | [−0,228; +0,021] | 5/5 | não existe |

Leitura: o cansaço do jogo de copa que passou não aparece; o que aparece é o jogo de copa que
vem: o clube rende cerca de 0,1 ponto abaixo do esperado no jogo do Brasileiro que antecede uma
copa (time poupado). Para um clube de copa, 10 a 15 jogos assim por ano, 1 a 1,5 ponto na
temporada. Mas passa no limite, foi uma de quatro marcas medidas, e com janela de 3 dias não
passa (−0,050 [−0,159; +0,056]); com 5 dias dá −0,095 [−0,187; −0,001], 5/5. Não entra no
motor por ora: o teste que decide é a régua R1 (prever melhor os jogos de 2026 com o ajuste
treinado em 2022–2025), que dá para rodar já com as datas de 2022–2026; usar o ajuste nas
projeções de 2027 pede o calendário de 2027 (entrou no mesmo dia: ver abaixo).

### Também em 05/12

- PR 2 com merge na main (commit c116bbe). O passo de publicar no GitHub Pages falhou: o Pages
  não está ligado no repositório. O dono pediu para ligar; daqui não há acesso a essa
  configuração, e falta escolher "GitHub Actions" em Settings → Pages.
- Clubes paulistas: o "degrau paulista" põe o clube de SP da Série C 0,097 de ρ acima dos
  outros da C (cerca de +0,17 ponto por jogo) e o da Série B 0,016 abaixo (−0,03 ponto por
  jogo, zero na prática). Nos campeonatos de 2021 a 2026, os paulistas da C fizeram +0,18 ±
  0,10 ponto por jogo acima dos outros da C (18 campanhas; em 2022–2026, nas três situações:
  ficou, caiu, subiu); os da B, −0,001 ± 0,076 (25 campanhas, sem G12 e rebaixados). A
  conferência usa jogos que entraram no ajuste, então não é independente, mas mostra que o
  número não é artefato.

### O time sem objetivo: a leitura errada de 05/12 e a correção (eval/motivacao.mjs)

Pedido do dono em 05/12: ver na página do clube se ele está "cansado ou desmotivado na série
porque não tem mais pelo que jogar". **A primeira resposta estava errada.** Medi, na Série A de
2007 a 2026, duas definições minhas de "sem objetivo" e concluí que o clube não rende menos
(−0,02 ponto por jogo [−0,11; +0,07]); pus isso na tela ("o modelo não desconta motivação"). O
dono apontou: "não era essa a conclusão a que chegamos sobre as rodadas finais quando
discutimos o brasileirao-2026". Ele tem razão, e a decisão 5 deste registro já dizia: ajuste
"sem objetivo", m 1,23, com marca nos jogos. Não reli a decisão antes de medir.

Por que o número saiu diferente. A regra de novembro não é a que eu medi:

1. Ela é do confronto **assimétrico**: o time sem objetivo contra quem ainda briga. Eu juntei
   todos os adversários.
2. Ela marca quem está **decidido em todos os cortes** (título, cada linha continental ainda
   possível, queda). Na prática é o já rebaixado e o já campeão. As minhas definições pediam
   chance de queda abaixo de 2% e deixavam justamente o já rebaixado de fora.
3. As minhas contavam como "sem objetivo" o meio de tabela que ainda briga pela Sul-Americana.

Refeito com a regra de novembro (a do app de 2026), últimas 8 rodadas, na mesma base:

| Quem | Dentro do clube-ano | Rodadas 31–38, entre clubes | Jogos |
|---|---|---|---|
| Já rebaixado ou já campeão contra quem ainda briga, 2007–2026 | −0,23 [−0,46; −0,01] | −0,43 [−0,61; −0,24] | 140 |
| O outro lado: quem ainda briga contra ele | +0,39 [+0,19; +0,58] | +0,43 [+0,24; +0,63] | 140 |
| Decidido em todos os cortes de 2027, 2017–2026 | −0,23 [−0,50; +0,03] | −0,37 [−0,62; −0,12] | 94 |

É o que novembro tinha medido fora deste repositório: Série A de 2006 a 2025, −0,23 ponto por
jogo (−0,33 a −0,39 com o critério matemático); Série B de 2012 a 2021, −0,19; cinco ligas
europeias, −0,14; e as casas de aposta já descontam. As duas primeiras definições ficam no
arquivo, rotuladas como o que são: outra pergunta (o meio de tabela "tranquilo" contra qualquer
adversário), para a qual não há efeito.

### O ajuste "sem objetivo" no motor de 2027 (decisão 5, portado em 05/12)

Era o primeiro item de "do app de 2026 que ainda não foi portado". Agora está no motor
(`semObjetivo` e `faseDeLiga` em `engine/simulacao.mjs`), com a regra do app de 2026:

- Nas últimas 8 rodadas, no começo de cada rodada e com a tabela daquela simulação, um time
  está decidido no corte k se já garantiu o top-k ou já não o alcança (só aritmética de pontos;
  quem pode empatar em pontos conta como ameaça). Sem objetivo = decidido em todos os cortes.
- Só no confronto assimétrico: gols esperados do sem-objetivo ÷ 1,23, os do adversário × 1,23.
  Não mexe na força. Jogo com placar real leva a marca e não o ajuste.
- Cortes (`semObjetivo` em `data/2027/definicoes.json`): Série A 1, 4 a 9, 11 a 15 e 16 (toda
  linha continental que as copas ainda podem empurrar; mudam quando uma copa se decidir, como
  no app de 2026); Série B 1, 2, 6 e 16. Séries C e D e o Paulistão: sem ajuste.
- Chave em Ajustes (ligado na publicada). `CFG_MODELO.semObj`: `null` = o de cada competição;
  `false` desliga em todas.

**Porteira (decisão 7), `node eval/sem_objetivo.mjs`**, régua G escrita antes: zonas das Séries
A e B em 2022–2026 (11.780 previsões), forma publicada com e sem o ajuste. Calibração 0,73 →
0,58 pp no agregado; por quarto, de −0,39 a +0,36 pp; Brier +0,0000 [−0,0002; +0,0002]. Passa
nas três (G1, G2, G3). Leitura honesta: nas chances de zona o ajuste não aparece, nem para
melhor nem para pior; ele age em 8 a 11 jogos por temporada. Entra pelo que foi medido jogo a
jogo em novembro.

**O que mudou na publicada** (20.000 temporadas; Séries A e B e, por elas, a visão de 2028): com
o ajuste desligado o motor reproduz a projeção de 04/12 número por número; ligado, a maior
mudança é de 1,0 ponto percentual (Cruzeiro na Sul-Americana, 31,7% → 30,7%; Maringá no playoff
da B, 19,0% → 18,0%), dentro do ruído de simulação. Flamengo: título 23,5% → 23,5%, queda 1,9%
→ 2,0%. Palmeiras: 15,3% → 15,2% e 3,6% → 3,9%. Na média, um clube da Série A tem jogo sem
objetivo em 22% das temporadas (0,4 jogo por temporada; 8 jogos marcados por campeonato, contra
7 a 11 no histórico); na Série B, 36% e 0,55.

Falta: a marca nos jogos da tabela real (aba Jogos), que só existe quando a tabela chegar às
últimas 8 rodadas; e a linha dinâmica das vagas continentais, que estreita os cortes da Série A
quando as copas se decidem.

### Calendário de 2027 (CBF, PDF de 09/10/2026, anexado pelo dono em 05/12)

`scripts/fontes/calendario_cbf.py` lê o quadro pela posição de cada palavra (o texto corrido sai
embaralhado) e grava `data/2027/fontes/calendario_cbf.json`: a data-base de cada rodada das
Séries A (38), B (38, mais o playoff em 23 e 27/11), C (31 datas, as duas últimas a final) e D
(24), e de cada fase da Copa do Brasil (17 datas), da Libertadores (17, da Fase 2 em diante) e
da Sul-Americana (15). Conferências do script: os números de dia de cada mês saem de 1 ao
último sem falha, e 104 datas batem com o dia da semana impresso na margem. Conferido também
com a nota da CBF: Série A de 27/01 a 01/12 com 41 dias de pausa (17/06 a 28/07); 5ª fase da
Copa do Brasil em 24/02, 03/03, 17/03 e 21/04; oitavas em 12/05, 02/06, 20/06 e 23/06. São
datas-base (observação 12 do calendário): a tabela detalhada pode mexer.

Primeiro uso: na página do clube, as rodadas da Série A com jogo de copa do clube nos 4 dias
seguintes, pela chance de ele estar em cada fase (na 5ª fase e nas oitavas da Copa do Brasil,
duas janelas: metade da chance para cada, premissa). Para o Palmeiras, 12,8 das 38 rodadas em
média. O efeito medido nessas rodadas (−0,10 ponto por jogo, no limite) continua fora do
modelo; a régua R1 desse ajuste (decisão 11) ainda não rodou. O relógio comum para um drift só
por clube também passa a ter de onde tirar as datas; não foi feito.

### A forma é do clube: a regra empírica de 05/12 (engine/forma.mjs)

O parágrafo "O que o motor faz hoje", acima, descreve o motor até a manhã de 05/12. À tarde o
dono trocou a bateria de testes que um relógio de calendário pediria por uma regra empírica
("parece muito teste para pouco tempo. podemos assumir uma regra empírica?") e aprovou a
proposta ("ficaria basicamente um sorteio só certo? se sim pode avançar"). **É premissa,
rotulada na tela; não saiu de medida.**

1. **A forma é do clube.** A volta do drift deixa de ser da competição e passa a ser a da
   série do clube: presa (0,95) para os clubes das Séries A, B e C em qualquer competição e
   para os estrangeiros das copas continentais (clubes de primeira divisão; decisão do dono,
   abaixo); solta para os da D, os sem série e as vagas de estado sem nome. Nas ligas nacionais
   nada muda (todo clube de uma liga é da série). Mudam as copas e o Paulistão, onde todos eram
   soltos.
2. **O sorteio é do clube.** Na simulação conjunta do ano (a visão de 2028), cada clube tem um
   caminho só de forma: um passeio para o ataque e um para a defesa, dia a dia. Cada competição
   lê dele o ruído do seu passo de drift: o que o clube ganhou ou perdeu entre a data do passo
   anterior daquela competição e a data deste, dividido pela raiz dos dias. As datas são as
   datas-base do calendário da CBF (rodada a rodada nas ligas; a última data de cada fase nas
   copas e no mata-mata da Série D; a tabela oficial no Paulistão A1). O caminho parte de
   01/01/2027 ou, com a temporada em curso, do último jogo com placar.

**Por que não foi preciso medir o drift de novo.** O relógio de cada competição não mudou: um
passo de 0,12 por rodada nas ligas e por data de jogo nas copas, com a volta de cada clube. O
calendário só alinha os sorteios. O ruído lido do caminho é um sorteio normal como o de antes,
e passos de períodos que não se sobrepõem são independentes; por isso a chance de cada
competição, olhada sozinha, é a mesma com ou sem o sorteio único. Conferido: Séries A, B, C e
D saem **iguais número por número** às de antes; nos testes, a correlação entre passos tem o
valor da sobreposição dos períodos (`test/forma.test.mjs`). Só ganha caminho o clube com passos
em duas ou mais competições (141 na simulação conjunta); os demais sorteiam como sempre. A
Libertadores que a Sul-Americana simula por dentro, para saber quem desce, lê o mesmo caminho.

**A primeira versão soltava o estrangeiro, e o dono mandou prender.** A proposta aprovada
dizia "solta para os da D, sem série e estrangeiros". Feita assim, apareceu um efeito que a
proposta não trazia: num mata-mata longo, o clube solto chega às fases finais com mais
dispersão do que o preso, e quem sobrevive entre os soltos é quem derivou para cima. Onde o
preso é muito mais forte (Série A na Copa do Brasil), ele ganha; onde as forças são próximas
(brasileiros e argentinos na Libertadores), o solto ganha.

| Título de brasileiros | Antes (todos soltos) | 1ª versão (estrangeiro solto) | No ar (estrangeiro preso) |
|---|---|---|---|
| Libertadores | 55,4% | 46,0% | 61,5% |
| Flamengo na Libertadores | 12,7% | 11,7% | 15,4% |
| Sul-Americana | 42,8% | 35,0% | 45,6% |

O que a medida diz, com a régua K de 04/12: nada que separe as três (todas "igual"). Ao lado:
em cinco Libertadores os brasileiros ganharam cinco; o modelo anunciava 3,3 com todos soltos,
3,1 com o estrangeiro solto e 3,5 com ele preso, e só na Libertadores a forma com o
estrangeiro preso encosta em "melhor" (−0,0004 [−0,0007; −0,0000]); na Sul-Americana a
estimativa pontual é do outro lado (+0,0001), quatro vezes menor. A recomendação do Claude foi
prender: a diferença entre brasileiros e estrangeiros na mesma copa deveria vir da força
medida, não de um efeito lateral de uma regra feita para as ligas brasileiras. **Decisão do
dono (05/12, 16h06): "pode prender o estrangeiro".** A chave é `voltaDoEstrangeiro` em
`engine/config.mjs` (0,95; com 1 volta a primeira versão). A primeira versão ficou num commit
do PR 3 (`e2f8777`) e nunca foi publicada; as linhas dela saíram de `predictions.jsonl`.

**O que muda nos números** (20.000 temporadas; antes → no ar).

| | Antes | No ar | Observação |
|---|---|---|---|
| Séries A, B, C e D | | iguais | número por número |
| Copa do Brasil, título do Flamengo | 12,8% | 13,6% | Série A somada: 95,0% → 96,1% |
| Libertadores, título do Flamengo | 12,7% | 15,4% | brasileiros somados: 55,4% → 61,5% |
| Libertadores, Flamengo na final | 21,1% | 25,7% | a maior mudança das copas |
| Sul-Americana, título de brasileiros | 42,8% | 45,6% | |
| Paulistão A1, título do Palmeiras | 22,7% | 23,5% | maior mudança: 1,4 pp |
| Paulistão A2, título de clubes de B e C | 36,5% | 33,8% | |
| 2028, Flamengo na Libertadores | 82,5% | 80,5% | só a regra 1, com sorteio em separado: 83,1% |
| 2028, Palmeiras na Libertadores | 73,3% | 72,2% | só a regra 1: 74,9% |
| 2028, Cruzeiro na Libertadores | 70,2% | 69,0% | só a regra 1: 71,2% |

O sorteio único tira de 2 a 3 pontos da vaga de Libertadores dos favoritos: os caminhos até a
vaga (Brasileiro, Copa do Brasil, título continental) agora andam juntos, e um ano ruim é ruim
em todos. Do meio da tabela para baixo a chance quase não muda. Quanto as competições passaram
a andar juntas, em 8.000 temporadas (correlação média, por clube da Série A, entre temporadas):
pontos no Brasileiro × fases na Copa do Brasil 0,19; × fases na Libertadores 0,29; × pontos no
Paulistão 0,10; Copa do Brasil × Libertadores 0,13. Com sorteio em separado, zero. **O tamanho
dessas relações é consequência da regra, não foi medido contra a realidade.**

No Paulistão A2 fica o mesmo efeito em ponto pequeno: os clubes de Séries B e C, presos,
perdem 2,7 pontos de título para os soltos (Série D e sem série). Sem medida, como todo o
Paulistão.

**O teste das copas, refeito** (`node eval/copas_horizonte.mjs`, mesma régua K). Entraram duas
formas: "por clube (no ar)", com preso de 0,95 para quem estava nas Séries A, B ou C no ano e
para os estrangeiros, solto para os demais; e "por clube, estrangeiro solto", a primeira
versão. Na Copa do Brasil as duas são a mesma; na Libertadores e na Sul-Americana a que está
no ar coincide com o preso de 0,95. E saiu um erro da base: a volta das oitavas da
Sul-Americana de 2023, Defensa y Justicia × Emelec, jogada em 08/08/2023, está na Wikipédia com
o ano de 2022. Na rodada de 04/12 isso fez o corte SULA16 de 2023 usar a força do começo do
ano e trocar o mando da volta nesse confronto, igual para todas as formas. Corrigido dentro do
estudo (os outros estudos leem a base como está: é um jogo em 1.560). Os números da tabela de
04/12 mudam na quarta casa e a leitura é a mesma:

| Forma | K1: Brier a 4+ datas, contra o solto | Títulos dos favoritos: anunciado · ocorrido | Brasileiros campeões da Libertadores (ocorreram 5) |
|---|---|---|---|
| solto 15 (no ar até 05/12) | 0,0987 | 5,0 · 5 | 3,3 |
| **por clube (no ar)** | −0,0001 [−0,0003; +0,0000] igual | 5,2 · 5 | 3,5 |
| por clube, estrangeiro solto | +0,0000 [−0,0001; +0,0001] igual | 5,0 · 5 | 3,1 |
| preso 0,95 | −0,0001 [−0,0003; +0,0000] igual | 5,2 · 5 | 3,5 |
| preso 0,90 | −0,0002 [−0,0005; +0,0001] igual | 5,3 · 5 | 3,6 |
| drift 30 | +0,0013 [+0,0001; +0,0026] **pior** | 3,8 · 5 | 2,5 |
| drift 10 | −0,0001 [−0,0005; +0,0002] igual | 5,4 · 5 | 3,6 |
| drift 5 | −0,0001 [−0,0007; +0,0005] igual | 5,7 · 5 | 3,8 |
| sem drift | −0,0001 [−0,0008; +0,0006] igual | 5,9 · 5 | 3,9 |
| solto 15, réplica com outra semente | −0,0000 [−0,0002; +0,0001] | 5,0 · 5 | 3,3 |

Pela régua, a forma que vai ao ar **serve** (não é pior em K1, passa em K2) e não é melhor que
a solta: a régua não a escolhe nem a veta. O Paulistão continua sem medida.

**O que ficou de fora, de propósito.** O relógio de calendário (drift por dia, igual em todas
as competições) não foi adotado: pediria medir de novo o tamanho do drift nas ligas (réguas H e
S) e nas copas (K). Na Copa do Brasil valem as datas da 1ª janela para todos os clubes. A
Fase 1 da Libertadores e a da Sul-Americana, sem brasileiros, não estão no calendário da CBF e
seguem com data aproximada. As projeções de cada competição em separado (a tela Competições e o
"e se") não usam o sorteio único: ali ele não muda nada. `projetar2028(..., { sorteioUnico:
false })` refaz a conta de antes, para comparar.

### Tela de 05/12

- **Projeção** ganhou vistas além da tabela de chances: **Pontos** (de p10 a p90 de cada clube
  num eixo comum, com o traço da temporada do meio e as linhas tracejadas do que costuma bastar
  para cada zona), **Posições** (uma barra por posição, na cor da zona, e a posição da
  temporada do meio) e, nas copas e na Série D, **Até onde vai** (uma barra por fase, uma dentro
  da outra, mais escura quanto mais longe; o número é o título). A vista segue a ordem escolhida
  na tabela.
- **Clube**: a faixa de pontos em cada liga, com as linhas das zonas; o "até onde vai" em cada
  copa, a partir da fase em que o clube entra; e o cartão **Cansaço e motivação**, refeito depois
  do reparo do dono: em quantas temporadas simuladas o clube joga alguma das últimas 8 rodadas
  sem objetivo (e contra quantos adversários nessa situação), o desconto que o modelo aplica e de
  onde ele vem; e a faixa das 38 rodadas da Série A, cada uma com a chance de ter jogo de copa do
  clube nos 4 dias seguintes.
- **Uma temporada**: o jogo em que o ajuste agiu leva a marca "(clube sem objetivo)".
- **Ajustes**: chave "Time sem objetivo nas rodadas finais".
- **Premissas** das copas, do Paulistão e da visão de 2028: "a forma é do clube", com o que
  foi e o que não foi medido; nas copas continentais, o quanto pesa o estrangeiro solto ou
  preso. Em Ajustes, a "Publicada" da incerteza passa a dizer que segue o clube.

### Escudos (05/12/2026)

Pedido do dono: buscar o escudo de cada clube e usá-lo para ilustrar o app.

- **Onde aparece.** Antes de todo nome de clube (tabelas, jogos, mata-mata, Uma temporada,
  Clube, 2028), porque o escudo entrou no `Nome`, que todas as telas usam. No cartão de jogo o
  do visitante fica depois do nome; no título da tela do clube, maior.
- **De onde vem.** O app guarda só o endereço, em `data/2027/escudos.json`, gerado por
  `scripts/coleta/escudos.mjs` (workflow "Coletar dados", com `"escudos": true` no pedido). A
  imagem não é copiada para o repositório nem para o pacote.
  - Clube brasileiro: o campo `url_escudo` da API da CBF (o coletor de jogos o descartava), lido
    na edição mais recente em que o clube jogou entre 2021 e 2026. 227 clubes. O id vem de
    `clubes.json`; quem não tem (estreante, clube que só aparece na visão de 2028) é ligado pelo
    nome e pela UF nos jogos da CBF, com três ligações à mão (os dois Democratas de MG; o Galo
    Maringá não é o Maringá) e a regra de que um id já dado a um clube não vale para outro (os
    dois Rio Brancos do ES).
  - Estrangeiro, e brasileiro que não jogou competição da CBF desde 2021: o logotipo do clube no
    Wikidata (P154), servido pelo Wikimedia Commons, com filtro de país, de clube de futebol e,
    no brasileiro, de estado. 28 clubes.
  - Sem escudo: a bandeira do país (estrangeiro e vaga de país, imagem do Commons, porque a
    bandeira em emoji não aparece no Windows) ou a inicial num círculo. Ficam sem escudo 19
    brasileiros (estreantes da Série D e da A2) e 16 estrangeiros, a maioria porque o logotipo
    não é livre e não está no Commons.
- **Conferência.** A Action não alcança `conteudo.cbf.com.br` (a conexão expira), então os
  endereços da CBF ficam marcados `conferido: false`. Conferidos no navegador do dono em 05/12:
  227 de 227 abrem, de outra origem e sem referenciador; o do Brasil de Pelotas pelo id antigo
  (o id da SAF ainda não tem imagem), que o app tenta quando o primeiro falha (`reserva`). Os do
  Commons a Action confere.
- **Visual.** O da CBF é JPG de fundo branco: no tema claro o branco some (`multiply`); no escuro
  vira uma plaquinha de cantos redondos. O do Commons é PNG transparente e ganha um contorno
  claro no escuro. Sem rede, a imagem não carrega e fica a inicial; o service worker não guarda
  imagens de fora.

### Pedidos de 05/12 depois de publicar (escudos sem fundo, Copa do Brasil, clube, estados)

- **Escudo sem a plaquinha branca.** A CBF só publica JPG de fundo branco, e no tema escuro não
  há como tirar o fundo no navegador sem apagar também o branco do próprio escudo (a imagem vem
  de outro site, a página não lê os pixels). Então, para cada clube brasileiro, a coleta procura
  antes uma versão sem fundo: o logotipo do clube no Wikidata (PNG ou SVG do Commons) ou, sem
  ele, a imagem do topo do artigo da Wikipédia em português (o escudo; às vezes um arquivo só
  da Wikipédia em português, que lá é uso justo). O clube é achado numa consulta só ao Wikidata
  (todo clube de futebol do Brasil, com estado e artigo), pelo nome e pelo estado; entre
  homônimos do mesmo estado (time feminino, time B) vale o item mais antigo. Cada ligação foi
  conferida a olho, lado a lado com o escudo da CBF, e as erradas ou de desenho antigo ficam de
  fora (lista em `SEM_COMMONS`, no script). O da CBF fica de `reserva`: se o outro não carregar,
  aparece ele. No escuro, quem ainda usa o da CBF mostra a plaquinha um pouco apagada.
- **Copa do Brasil: fases antes das oitavas.** A tabela de chances ganhou 2ª, 3ª, 4ª e 5ª fase
  na frente das oitavas, com "entra" na fase em que o clube estreia e um traço antes dela. Só na
  tela: as colunas da competição, o arquivo de previsões e a evolução continuam com as cinco de
  antes (a evolução guarda as colunas por posição).
- **Clube: o melhor à direita.** No "até onde vai" das copas as barras ficam presas à direita,
  e a fase mais longe (o título, a mais escura) fica na ponta, ao lado do número; vale também
  na vista "Até onde vai" de cada copa. No cartão de liga do clube as posições vão do último, à
  esquerda, ao 1º, à direita, como a faixa de pontos. A vista "Posições" das competições
  continua do 1º ao último.
- **2028 por estado: total.** Coluna "Total" (Séries A a D), com o de 2027 entre parênteses, e
  ordenável. A lista de clubes no detalhe do estado ganhou o escudo. Depois (05/12, noite), pedido do dono: o
  detalhe do estado ganhou o cartão "Total (A a D)", com a chance de cada número de clubes no
  total. É contado temporada a temporada no motor (`dist.T`), porque a distribuição do total não
  sai da soma das quatro. São Paulo: 21 clubes em 44% das temporadas, de 19 a 23 em quase todas.

### Série D de 2028, classificação atual, histórico (05/12, noite)

- **Por que o Água Santa tinha 33% de Série D em 2028.** Só pelo ranking: não joga a Série D
  de 2027 nem o A1 (o estado de SP só olha o Paulistão A1 simulado e a Copa Paulista), e tem 559
  pontos de 2023 a 2026 sem somar nada em 2027. O ranking fica com 21,2 vagas em média (19 a 24)
  porque uns 17 clubes por temporada ganham a vaga do estado e também chegam à 3ª fase da Série D
  de 2027: a vaga da 3ª fase não é usada e sobra para o ranking. A linha de corte do ranking
  cai em 559 pontos em 81% das temporadas, onde empatam o Água Santa, o Operário-MT (os mesmos
  559) e os eliminados na fase de grupos da Série D de 2027 que vinham com 304 (todo eliminado
  nos grupos soma o mesmo). **Erro corrigido:** o empate exato era decidido pela ordem da lista
  (o Água Santa sempre na frente do Operário-MT: 33% e 13% pelo ranking). Agora é sorteado a
  cada temporada, com gerador próprio: 53% e 44%. O critério da CBF para empate no ranking não
  foi achado; se aparecer, entra no lugar do sorteio.
- **Visão 2028, Série D:** cartões com as 96 vagas por caminho (média e faixa de 8 em 10),
  quantos se classificam duas vezes e a chance de cada clube, a linha de corte do ranking em
  pontos e os clubes na fila do corte (chance de entrar e de ficar fora). O motor ganhou os
  contadores (`serieDVagas`, `dupla`, `rnc` em `ano2028.serieD`).
- **Classificação atual** em cada competição (seção nova, a segunda): a tabela com os jogos de
  2027 que já têm placar, zerada e em ordem alfabética antes da bola rolar; Série D um grupo por
  tabela; nas copas ("Fases e potes"), quem entra em cada fase e, na Libertadores, os potes
  prováveis do sorteio dos grupos como o motor os monta (campeão à frente, ranking da Conmebol,
  quem vem da Fase 3 no pote 4); na Sul-Americana, a ordem para os potes (eles só fecham depois
  da Fase 1). Copa do Brasil: sem potes no modelo (decisão de 03/12, sorteio simulado sem potes).
- **Chance da posição exata:** nas barras de posição (cartão do clube, detalhe da visão 2028 e
  vista "Posições") o mouse ou o dedo sobre uma barra mostra a chance daquela posição.
- **Histórico** (seção nova em cada competição) e **Últimas temporadas** (cartão no clube), de
  `data/2027/historico.json`, gerado por `scripts/fontes/historico.mjs` sem ler a rede: Séries A
  a D de 2021 a 2026 com a colocação geral (a do ranking refeito ano a ano), pontos e gols da fase
  de liga e quem subiu e caiu; Copa do Brasil pela fase alcançada; Libertadores e Sul-Americana
  de 2022 a 2026 pelos jogos da Wikipédia (campeão pela final; a da Sul-Americana de 2025, nos
  pênaltis, pela lista do script); Paulistão A1 e A2 de 2022 a 2026. O arquivo (131 KB) só é
  baixado quando uma dessas telas abre.

### Desempate por competição e a vaga nacional no Paulistão (05/12, noite)

Pergunta do dono: os critérios de desempate, fora o fair play, valem em todas as competições?
Conferido com os regulamentos de 2026 (os de 2027 ainda não saíram):

| Competição | Regulamento | No motor |
|---|---|---|
| Séries A a D (ligas e grupos), quadrangulares da C | pontos, vitórias, saldo, gols pró, confronto direto (só entre dois clubes), cartões, sorteio | igual, sem cartões (vira sorteio) |
| Paulistão A1 e A2 | pontos, vitórias, saldo, gols pró, cartões, sorteio | igual, sem cartões |
| Libertadores e Sul-Americana, grupos | desde 2026: pontos; entre os empatados, pontos, saldo e gols nos jogos entre eles; saldo e gols da fase; cartões; sorteio | **corrigido em 05/12**: o motor usava pontos, vitórias, saldo, gols (o critério da CBF). Agora `ordenar(..., 'conmebol')` |
| Mata-mata (todas) | agregado e pênaltis; sem gol fora | igual (pênaltis 50%) |
| Campanha nos mata-matas da Série D | pontos, vitórias, saldo, gols pró | igual |

Efeito da correção na Libertadores e na Sul-Americana: até 1 ponto (Flamengo campeão 15,5% →
15,4%; Vasco na Sul-Americana 5,9% → 6,4%). As duas ganharam linha nova no arquivo de
previsões. A tabela "Classificação" da tela também aplica o confronto direto da CBF.

**Paulistão: chance de série nacional em 2028.** Coluna "Nac. 28" na tabela de chances do A1 e
da A2: a chance de jogar ao menos a Série D em 2028 (série de 2027, Paulistão simulado, 3ª fase
da Série D e ranking), da visão 2028. A Copa Paulista de 2027 não é simulada (vale a de 2026),
então o clube da A2 sem série nacional e sem pontos no ranking fica com zero.

### Filtro por estado, vaga pelo estadual e o cartão de jogo no celular (05/12, noite)

- **Área 2028: filtro por estado.** Um seletor ao lado das abas mostra só os clubes do estado
  escolhido em Séries (incluindo os cartões da Série D), Estados (abre o estado), Copas e
  Ranking (com a posição no país). As somas e médias continuam sendo do país todo.
- **Paulistão: "Vaga D" no lugar de "Nac. 28".** Pedido do dono: só a vaga da Série D de 2028
  pelo estadual (as três primeiras do Paulistão entre quem não está nas Séries A a C, a da Copa
  Paulista, que repete a de 2026, e a quarta de novo pelo Paulistão), sem subir da Série D, a 3ª
  fase dela ou o ranking. Clube das Séries A a C de 2027 aparece com um ponto. No A1: Noroeste
  69%, Juventus 66%, Portuguesa-SP e Primavera-SP 60%, Capivariano 57%. **Só no A1** (dono, 05/12):
  na A2 o único número seria o do São José-SP, 89%, que vem da Copa Paulista, e ela não é
  simulada (o motor repete o campeão de 2026 até entrar o de 2027 em `estaduais_2027.json`). O
  motor continua igual; a coluna da A2 sai da tela.
- **Erro no cartão de jogo (print do dono, celular).** Com escudo e sigla, nome longo alargava a
  grade do cartão além da tela e a página inteira corria para o lado. A grade passou a encolher
  o nome (`minmax(0, 1fr)`) e, até 520 px, o cartão põe os dois nomes numa linha e o placar
  embaixo, sem a sigla do estado. Conferido num navegador sem tela, em todas as telas do app, a
  375 px e a 360 px: nenhuma passa da largura da tela. A 320 px sobravam a escolha de ano do
  histórico e cartões estreitos, que agora rolam por dentro.

### Padrões: Súmula e São Paulo (05/12, noite)

Pedido do dono: a direção de cor padrão passa a ser Súmula (era Gramado; a decisão 17 fica
assim) e o clube favorito padrão, o São Paulo. Vale para quem abre o app sem ter escolhido: a
direção escolhida e o favorito escolhido continuam guardados no aparelho. Tirar o favorito agora
fica guardado ('' no armazenamento), para o padrão não voltar na visita seguinte.

### Final da Copa do Brasil de 2026, Supercopa e Recopa (06/12)

- **Palmeiras 2 × 1 Grêmio na final da Copa do Brasil (06/12, Brasília).** A Libertadores de 2027
  não muda: quando o campeão da Copa do Brasil já tem vaga, a de campeão passa ao vice (regra de
  2026, a mesma de `engine/ano2028.mjs`), então o Grêmio, 16º do Brasileiro, entra nos grupos
  com qualquer resultado, e a vaga de vice desce ao Brasileiro (Athletico-PR e Santos na Fase 2).
  A lista de 03/12 já valia para os dois resultados. O que muda: os pontos de 2026 no ranking da
  CBF (o campeão soma 120 a mais; a visão de 2028 deixa de sortear o campeão), o histórico e a
  Supercopa. Tudo isso sai dos jogos da CBF: pedido de coleta da Copa do Brasil de 2026 no ramo
  `eval/final-copa-2026`. Na noite de 06/12 a API da CBF respondia 504 a todos (também no
  navegador do dono); a coleta fica para quando ela voltar.
- **Formato `final` (engine/copas.mjs).** Uma decisão entre dois clubes já conhecidos, com os jogos
  marcados na `tabela`: jogo único em campo neutro (gols divididos ao meio) ou ida e volta, com a
  volta na casa de quem tem o direito. Empate no placar, ou no agregado, vai aos pênaltis, 50%
  para cada lado; a prorrogação não é simulada, como em nenhum mata-mata do motor. Única copa que
  aceita placar real ou digitado, porque é a única com a chave conhecida: o placar entra no lugar
  do sorteado e o drift conta só as datas ainda sem placar. Força, gols e incerteza: as regras de
  sempre das copas.
- **Supercopa (24/01, calendário da CBF).** Campeão brasileiro contra campeão da Copa do Brasil,
  os dois tirados dos dados (Série A da CBF e ranking ano a ano); se fossem o mesmo clube, o vice
  do Brasileiro, como em 2022. Gols da Copa do Brasil. Estádio não confirmado (Brasília é o mais
  provável): campo neutro. Enquanto a final não tem placar nos dados, a competição fica "em breve"
  e diz por quê; com o placar, entra sozinha na próxima composição. Com a força de hoje, Flamengo ×
  Palmeiras sai perto de 53% a 47%.
- **Recopa (17/02 na casa do Boca, 24/02 na do Palmeiras).** Campeões continentais de 2026 em
  `fontes/continentais_participantes.json` (`recopa`), com o da Libertadores conferido contra o de
  `fontes/ranking_conmebol.json`. Boca pela força da Argentina, gols e altitude das continentais
  (Buenos Aires e São Paulo ficam abaixo do piso). Palmeiras 68%, Boca 32%.
- **Tela.** As duas entram no grupo Copas, depois da Sul-Americana. Seções: Projeção (só a coluna
  Título), Jogos (os jogos marcados, com as chances de cada um e o placar para digitar), Uma
  temporada e Evolução; sem "Fases e potes" e sem Mata-mata, que não dizem nada com dois clubes.
  O jogo aparece no cartão do clube e em "Próximos jogos" (com "campo neutro" na Supercopa).
- **Conflito de data a acompanhar:** a 5ª rodada do Paulistão A1 também está em 24/01, com o
  Palmeiras em casa. A FPF deve remarcar; o motor não cruza competições por data.

### Copa do Brasil de 2027: lista oficial, regulamento e sorteio da 1ª fase (11/12)

Pedido do dono: "Saiu o regulamento e sorteio da primeira fase da Copa do Brasil. Pode atualizar
na aplicação?"

- **Fonte nova, digitada:** `data/2027/fontes/copa_do_brasil_2027.json`. A lista da CBF de 07/12
  por fase de entrada (40, 60, oito e a Série A); os 20 jogos do sorteio de 10/12 com o mandante
  (em negrito na notícia da CBF: a Gazeta Esportiva leu a esquerda como mandante e trocou metade
  dos jogos); os potes da diretriz do sorteio; os pontos no RNC 2027 (CBF, 07/12); e a
  cidade-sede de cada clube das fases 1 a 4, com as coordenadas do município (IBGE). A sede é a
  cidade do clube, mesmo de quem manda jogos em outra (Potiguar, Santa Cruz, Retrô). Saem
  `copa_do_brasil_projetada.json` e a parte dele no `extrair_app2026.cjs`.
- **O que a lista mudou na projeção:** 40 clubes na 1ª fase (eram 36), 60 entram na 2ª (66) e
  oito na 3ª (seis): Criciúma e Atlético-GO, os dois mais bem colocados da Série B de 2026 que
  não subiram, entram na 3ª, regra nova. As seis vagas em aberto têm dono: Icasa (CE),
  Naviraiense (MS), Cuiabá (MT), Treze (PB), Paraná (PR) e Marcílio Dias (SC). Onze clubes que a
  projeção punha na 2ª fase jogam a 1ª, e cinco fazem o caminho inverso.
- **Regulamento (REC 2027, arts. 13 a 22).** Da 1ª à 4ª fase, jogo único e sorteio com
  proximidade geográfica, por diretriz técnica: na 1ª e na 2ª, sem clubes do mesmo estado; na
  2ª, sem dois da Série B de 2027; na 3ª, os oito que entram nela não se cruzam e mandam o jogo;
  na 4ª, sem restrição. Mando sorteado no resto. Na 5ª fase, bloco I (1º a 16º no RNC entre os
  32) contra bloco II, com mando sorteado. Oitavas a semifinal: sorteio livre, mando sorteado.
  Empate vai aos pênaltis, sem gol fora; final em jogo único, no estádio que a CBF escolher.
- **Diretriz da 1ª fase:** adversários possíveis a até 800 km em linha reta entre as sedes,
  com exceção dos isolados; no mínimo três; cinco potes pelo número de opções (3, 4, 5–6, 7–9,
  10 ou mais); o sorteio começa pelo pote 1, cada clube pega ao acaso um adversário livre e o
  sistema só oferece os que deixam o sorteio fechar. As listas não foram publicadas. Com 800 km
  e mínimo de três (completando com os mais próximos, relação simétrica), 32 dos 40 clubes caem
  no pote da CBF, e 18 dos 20 pares reais estão nas listas. Os dois de fora têm um clube isolado:
  Baré × Agro-GO (cerca de 2.700 km) e União-TO × Sport Sinop (cerca de 950 km). A CBF deu aos
  isolados opções mais longe do que as três mais próximas.
- **No motor (`engine/copas.mjs`).** A 1ª fase vem pronta na `tabela` da Copa do Brasil (jogos,
  mandantes, 06/01): aparece em Jogos com as chances e aceita placar real ou digitado (empate
  decide pelos pênaltis do dado, ou 50%); com os 20 placares, a data dela sai do drift. O
  porteiro passa a cobrar a leitura da Copa do Brasil a partir de 07/01. Da 2ª à 4ª fase,
  `sorteioRegional`: listas de 800 km com mínimo de três e as restrições da fase; o sorteio
  chama a cada passo o clube com menos opções livres, que é como o motor aproxima o "só oferece
  o que fecha"; recomeça até 12 vezes, e na última quem fica sem opção pega um dos três mais
  próximos ainda livres. Com 800 km nem sempre existe sorteio que feche: na 2ª fase, um sorteio
  em três precisa disso (1,5% dos pares, quase todos no Norte: Amazonas, Roraima, Amapá e
  Rondônia, onde clubes do mesmo estado não se enfrentam e os vizinhos ficam longe). 5ª fase:
  `sortearBlocos`, pelo RNC 2027. Premissas, na tela: a diretriz das fases 2 a 4 ainda não saiu
  (valem os 800 km e o mínimo de três da 1ª) e cada fase é sorteada depois da anterior.
- **Visão de 2028**, com as regras de 2027 congeladas: dos 102 que vêm dos estados, os dois mais
  bem colocados da Série B de 2027 que não subirem vão à 3ª fase; os campeões estaduais e, até
  60, os mais bem colocados no ranking, à 2ª; os outros 40, à 1ª (antes eram os 66 do ranking).
  A coluna "2ª f." passou a ser "pula a 1ª fase".
- **O que mudou nos números** (20.000 temporadas, antes → agora). Os blocos da 5ª fase protegem
  os grandes e pesam sobre os da Série A de ranking baixo; a regionalização ajuda os do Norte,
  que se enfrentam até a 4ª fase.

| Clube | Oitavas | Título | | Clube (fora da Série A) | Chega à 5ª fase |
|---|---|---|---|---|---|
| Flamengo | 76 → 85% | 13,6 → 14,4% | | Paysandu | 31 → 45% |
| Palmeiras | 72 → 83% | 10,5 → 10,7% | | Atlético-GO (agora na 3ª) | 22 → 38% |
| São Paulo | 60 → 73% | 3,5 → 3,8% | | Amazonas | 20 → 33% |
| Coritiba | 59 → 45% | 3,3 → 2,2% | | Remo | 24 → 34% |
| Vila Nova | 54 → 40% | 1,9 → 1,6% | | Internacional | 40 → 33% |
| Novorizontino | 53 → 40% | 1,9 → 1,6% | | Botafogo | 41 → 39% |

  O Internacional cai porque, na 3ª fase, pega um dos oito que mandam (Criciúma, Maringá ou Avaí)
  em um terço das temporadas. A Série A soma 97% do título (era 95%).
- **Tempo:** a Copa do Brasil passou de cerca de 0,24 para 0,5 ms por temporada sorteada.

### Final coletada e o degrau paulista na B e na C (11/12)

- **Final da Copa do Brasil de 2026 nos dados.** Coleta de novo no ramo `eval/final-copa-2026`
  (a API da CBF voltou): Grêmio 1 × 2 Palmeiras. `data/cbf/CB/2026.json` traz os 235 jogos, o
  ranking ano a ano fecha 2026 sem pendência e a visão de 2028 deixa de sortear o campeão. A
  Supercopa sai de "em breve": Flamengo × Palmeiras em 24/01, campo neutro, 52,5% a 47,5%.
  Conferência independente: o RNC 2027 refeito pela fórmula (5·2026 + 4·2025 + 3·2024 + 2·2023
  + 2022) bate o publicado pela CBF em 244 de 246 clubes; os dois restantes são o mesmo clube
  com outro nome (ABECAT = Agro-GO; FC Pantanal).
- **Pergunta do dono:** "os times paulistas aparecem com um pouco de desvantagem na Série B, e
  um pouco de vantagem na Série C. É esperado esse efeito?" No app, é o degrau paulista
  inteiro: na B os quatro paulistas ficam 0,7 a 1,1 ponto abaixo dos outros clubes de mesma
  entrada (−0,016 de ρ); na C os três ficam cerca de 3 pontos acima na 1ª fase (+0,097).
  Estudo em `eval/paulistas_bc.mjs` (saída em `eval/out/paulistas_bc.txt`), com a regra escrita
  antes de rodar: o degrau existe se o intervalo de 95% do coeficiente exclui o zero no ajuste
  só com jogos nacionais **e** a régua R1 não piora (média 2022–2025 ≤ 0 e 2026 ≤ 0).

| Leitura | Série B | Série C |
|---|---|---|
| Coeficiente com o Paulistão (2022–2026) | −0,016 ± 0,025 | +0,097 ± 0,037 |
| Coeficiente só com jogos nacionais | −0,010 ± 0,026 | +0,112 ± 0,040 |
| R1, com o degrau × sem, jogos de liga com paulista | +0,0003 [−0,0004; +0,0011], 1 de 4 anos; 2026 −0,0004 | −0,0080 [−0,0170; +0,0008], 4 de 4 anos; 2026 −0,0028 |
| Pontos por jogo acima da média da liga, 2021–2026 | paulistas −0,05 (25 campanhas) × outros −0,01 (88) | paulistas +0,17 (18) × outros −0,03 (102); ficou +0,22, caiu +0,19, subiu +0,31 |
| Pela regra | não existe: zerar | existe |

  O efeito da C não vem do Paulistão: sem os jogos do estadual o coeficiente sobe. Aparece nas
  três situações de entrada (quem ficou, quem caiu e quem subiu) e por região a C paulista é a
  mais alta (Sul +0,06, Norte +0,10, Nordeste −0,13, Centro-Oeste −0,21). Hipótese não medida:
  o paulista da C tem orçamento e pré-temporada (o Paulistão A1) acima do clube típico da C,
  enquanto a B já reúne ex-Série A de orçamento maior e o paulista ali é um clube médio. Na B o
  sinal é ruído; por região, outras ficam mais longe do zero (Centro-Oeste +0,14, Sudeste sem SP
  −0,23), e o modelo não tem degrau para elas. Consequência que vale registrar: com degraus
  nacionais quase iguais na B e na C, o paulista da C começa acima do paulista da B em ρ
  (−0,386 contra −0,443).
- **Decisão do dono (11/12): sai o degrau paulista da Série B.** Fechamento refeito
  (`eval/consolidado.mjs` com o degrau só em C, D e sem série; `parametros.json` é a cópia,
  como o teste exige). Sem a coluna, o degrau da B absorve os paulistas e o resto se mexe no
  terceiro decimal: B −0,427 → −0,433, C −0,483 → −0,479, D −0,835 → −0,832, sem série
  −1,092 → −1,090; paulista C +0,098, D +0,288, sem série +0,462; desconto da Série A no
  Paulistão −0,189 → −0,182; os estados mudam no máximo 0,001. O ajuste também ganhou um jogo
  (9.361, a final da Copa do Brasil). Régua R1 do conjunto, a mesma de antes: −0,0043 contra a
  base mínima em 2022–2025 e −0,0067 em 2026, nos dois fechamentos; no empate, fica o mais
  simples. Na projeção, os quatro paulistas da B ficam iguais aos outros clubes de mesma
  entrada (−1,8 a −2,0 ponto da média da liga, como os demais que ficaram); os da C seguem
  cerca de 3 pontos acima. Toda competição ganhou uma linha nova no arquivo de previsões.
- **Tabela da A2 (11/12).** Saiu só como PDF ("Tabela Básica") anexo à página da competição na
  FPF; nenhum endpoint de jogos responde para 2027. Lida pelo Chrome do dono: o texto foi
  extraído do PDF dentro da página da FPF, e a lista conferida por hash entre o navegador e o
  arquivo digitado. Fonte nova `data/2027/fontes/a2_tabela.json`: 15 rodadas de 17/01 a 20/03
  (a última num sábado, 15h), o time da esquerda manda (7 ou 8 mandos por clube, alternados),
  mata-mata em dois jogos com as datas (quartas 07 e 14/04, semifinais 21 e 28/04, final 05 e
  12/05). O compositor confere 16 clubes por rodada e cada confronto uma vez. A A2 deixa de
  sortear o mando; pênaltis, volta na casa da melhor campanha e acesso dos dois finalistas
  continuam vindo da imprensa até sair o regulamento de 2027.


### Adversários prováveis: duas leituras (11/12)

Pedido do dono: "Nas telas de adversários pode permitir que o usuário escolha se quer ver os
números gerais como agora ou assumindo que esse time se classifique para cada fase".

- **Motor.** `simMC` passa a contar, por clube e fase, em quantas temporadas ele joga a fase
  (`naFase`, uma vez por temporada, mesmo com três adversários no grupo). A projeção publicada
  leva o campo junto de `adv`. Teste: no mata-mata a soma dos adversários é a chance de jogar a
  fase; no quadrangular, três vezes ela; na 1ª fase da Copa do Brasil o adversário é certo.
- **Tela (Mata-mata → Adversários prováveis).** Botões "Em todas as temporadas" (como era) e
  "Se chegar à fase": cada número é dividido pela chance de o clube jogar a fase, que aparece no
  cartão ("Joga a fase em 20% das temporadas"). Abaixo de 200 temporadas sorteadas o cartão avisa
  que o número é instável. Nas fases de grupos (quadrangular da Série C e grupos das continentais)
  a soma passa de 100%, e o texto diz por quê. A lista segue com os oito mais prováveis por fase.

### Estrangeiros da Libertadores e da Sul-Americana: o que fechou até 13/12

Pedido do dono: atualizar já com o que é conhecido, sem esperar o sorteio das fases prévias
(17/12). Fonte única: `data/2027/fontes/continentais_participantes.json`, com as fontes novas.

- **Libertadores.** River Plate (campeão do Clausura, 12/12) nos grupos no lugar da vaga
  argentina; Liverpool (vice uruguaio) nos grupos; Universidad de Chile (Chile 2) nos grupos;
  Nacional-URU (Copa AUF) e Real Potosí (Bolívia 4) na fase 1.
- **Duas fases corrigidas.** O Atlético Nacional entrou pela reclassificação e vai à fase 2: o
  lugar dele nos grupos era premissa e agora é a vaga do campeão do 2º semestre (Santa Fe ou
  Bucaramanga, final em 16/12). A Universidad Católica-ECU é o Equador 4, finalista da Copa
  Equador: fase 1, não 2; a fase 2 fica com o Equador 3 (Aucas ou LDU, última rodada em 13/12).
- **Sul-Americana.** Chile: Deportes La Serena, Deportes Limache e Ñublense; a quarta vaga é de
  quem perder Universidad Católica × Everton (Chile 4).
- **Potes.** O River é 3º no ranking da Conmebol e entra no pote 1; o Independiente del Valle
  cai para o pote 2. A Universidad de Chile (39ª) entra no pote 2 no lugar do Atlético Nacional.
- **Efeito nos brasileiros:** ruído. Título e fases dos oito da Libertadores e dos seis da
  Sul-Americana mudam menos de 1 ponto percentual (Bahia, o que mais muda: título 7,3% → 6,8%).
- **Seguem como vaga:** Colômbia 2 e 4, Equador 3, Chile 4, Bolívia 3, Paraguai 4 e a maior parte
  da 1ª fase da Sul-Americana. O ranking da Conmebol de 2027 ainda não saiu; os potes seguem pelo
  de 15/12/2025.

### Revisão de 13/12 (tarde): classificados país por país, potes pela projeção de 2027, Fase 1 da Sul-Americana em ida e volta

Pedido do dono: rever os já classificados (a Argentina fechou os seis da Sul-Americana) e os
potes de cada fase (o Grêmio deve ir ao pote 2). Substitui o que a seção acima deixou como vaga.

- **Classificados.** Libertadores com 43 dos 47 nomes; Fase 1 da Sul-Americana com 29 dos 32.
  Argentina na Sul-Americana: Gimnasia La Plata, Vélez Sarsfield, Instituto, Lanús, Estudiantes e
  Barracas Central. Bolívia, Paraguai, Peru, Uruguai e Venezuela fecharam inteiros.
- **Quatro trocas sobre a versão da manhã.** Peru: Sport Huancayo é o Peru 3 (Fase 2) e Melgar o
  Peru 4 (Fase 1), e não o contrário. Paraguai: Libertad na Fase 2, Recoleta na Fase 1. Venezuela:
  Carabobo campeão (grupos), Deportivo Táchira na Fase 2, Deportivo La Guaira na Fase 1. Bolívia 3:
  The Strongest.
- **Em aberto, três decisões, sete vagas.** Equador 3 (Aucas ou LDU, última rodada em 13/12: o 3º
  vai à Fase 2 da Libertadores, o 4º à Sul-Americana). Colômbia (final Santa Fe × Bucaramanga,
  volta em 16/12: o campeão vai aos grupos; com o Santa Fe campeão, América de Cali na Fase 2 e
  Bucaramanga na Sul-Americana; com o Bucaramanga, Santa Fe na Fase 2 e América na Sul-Americana).
  Chile 4 (Universidad Católica × Everton, em 14/12 ou 17/12, as fontes divergem: quem ganha vai à
  Fase 2, quem perde à Sul-Americana).
- **Potes.** O ranking da Conmebol de 2027 ainda não foi publicado. Entra a projeção não oficial
  de 12/12 (`fontes/ranking_conmebol.json`, 50 primeiros), no lugar do ranking de 15/12/2025. Da
  51ª posição em diante a projeção não mostra número: vale a ordem dos potes que a imprensa
  argentina montou (campo `depois`), e a tela só imprime posição até a 50ª (`potes.ate`). Trocar
  pelo ranking oficial quando sair, e apagar o `depois`.
- **Grêmio no pote 2.** Pela projeção é o 18º; em 2025 era o 9º. Pote 1: Palmeiras (campeão),
  Flamengo, Boca Juniors, River Plate, Peñarol, Fluminense, Independiente del Valle, Olimpia.
  Pote 2: Grêmio, Bolívar, Cruzeiro, Colo-Colo, Universitario, Junior, Rosario Central,
  Universidad de Chile. Bahia no pote 3. Athletico-PR e Santos cabeças na Fase 2.
- **Sul-Americana, Fase 1 em ida e volta.** Em 2027 o confronto nacional tem dois jogos (era jogo
  único de 2023 a 2026). `definicoes.json` passa a dizer `idaVolta` e o motor lê o tipo da
  definição em vez de fixar jogo único. Uma data de jogo a mais no caminho: 17 datas até a final.
- **Efeito nos brasileiros.** Grêmio: passar do grupo 65,5% → 62,3%, título 3,3% → 3,0%. Bahia:
  passar do grupo 76,6% → 74,2%. Os demais mudam menos de 1,5 ponto em passar do grupo e menos de
  0,5 ponto em título. Na Sul-Americana, passar do grupo cai de 1 a 3 pontos para os seis.

### Escudos, segunda leitura (13/12)

Pedido do dono: clubes que entraram sem escudo (River Plate) e uma segunda procura para os
brasileiros que ficaram com a plaquinha branca da CBF (Sport).

- **Resultado.** 338 clubes com escudo (eram 255 em 05/12). Os 70 estrangeiros nomeados das duas
  copas têm escudo. Dos 185 brasileiros de 2027, 180 têm escudo sem fundo; ficam só com o da CBF
  Galvez, Iguatu, Jequié e Oratório, e sem nenhum o Santa Cruz-AC.
- **Por que o Sport estava com a plaquinha.** A busca pelo nome no estado casava com outro clube
  (o item do América-PE), e em 05/12 a saída foi barrar o clube e ficar com o da CBF. Era o caso
  de quase todos os barrados: América-MG, ABC, Joinville, Betim, Porto Velho, São Joseense, Porto
  Vitória, Maranhão. Agora o item do Wikidata é escolhido a mão (`ITEM_WD`, 45 clubes), e a lista
  de barrados (`SEM_COMMONS`) caiu de 25 para 5.
- **Estrangeiro sem logotipo no Wikidata** (River Plate, Colo-Colo, Olimpia): a imagem do topo do
  artigo do clube na Wikipédia, em português, inglês ou espanhol, a regra que os brasileiros já
  seguiam.
- **Fundo branco de novo.** O logotipo do item de Libertad, Independiente Medellín, Gimnasia La
  Plata e o do artigo em português do Carabobo são PNG de fundo branco: vale o de outro artigo.
- **Um item, um clube.** Se a busca dá a um clube o item que já é de outro, ele fica sem (a
  Desportiva Aracaju recebia o escudo do Confiança, o Cusco FC o do Deportivo Garcilaso).
- **HTTP 429.** A primeira leitura do dia conferiu as imagens seis de cada vez e o Commons recusou
  26, tirando o escudo de dez clubes que já tinham. Agora é uma de cada vez, com a espera que o
  servidor manda; se ainda recusa e a escolha é a mesma da coleta anterior, fica o escudo anterior.
- **Conferência a olho sem navegador.** O dono estava no celular, sem o Chrome ligado. Os extras
  do pedido (`escudosOlhar`, `escudosVer`, `escudosSoVer`, `escudosExplorar`) imprimem no log da
  Action a miniatura de cada escudo que mudou e os candidatos de cada clube; os 121 que mudaram
  desde 05/12 foram vistos um a um. O que não deu para fazer assim: comparar com o escudo da CBF
  (a Action não alcança o servidor de imagens da CBF). Por isso Galvez e Araguaína ("outras
  cores" em 05/12) seguem com o da CBF.
- **Pedido em repouso.** `pedido.json` fica com `"escudos": false`: mudar o pedido por outro
  motivo não refaz os endereços.

### Ranking da Conmebol de 2028 na visão de 2028 (13/12, noite)

Pedido do dono: a visão de 2028 mostrar também a projeção do ranking da Conmebol.

- **A regra.** Manual de Clubes da Libertadores de 2026, seção 2.5: dez anos das duas copas, o
  mais recente a 100% e cada ano anterior 10 pontos percentuais a menos; o que é mais antigo vira
  histórico (título, vice, semifinal, vitória e empate, a um décimo); 50 pontos ao campeão
  nacional de cada ano, divididos se houver mais de um. Está em `engine/rankingConmebol.mjs`.
- **O ano a ano não é publicado, então foi refeito.** `scripts/fontes/ranking_conmebol.mjs` lê
  os jogos das duas copas de 2016 a 2026 (os de 2016 a 2021 foram coletados para isto) e refaz a
  campanha de cada clube. A performance refeita de 2016 a 2025 fecha com a publicada no ranking
  de 2026 em **308 de 308 clubes**. O ranking de 2027 refeito é igual à projeção que a imprensa
  usa para os potes nos 50 primeiros, fora três títulos nacionais que ela ainda não contava.
- **O que só a conferência mostrou.** Quatro leituras do manual que os números decidiram: os 25
  pontos da fase preliminar da Libertadores vão a quem a joga, passe ou não (o manual diz
  "eliminação"); na Sul-Americana, playoff e oitavas valem 60 uma vez só; a copa da liga
  argentina não conta como título nacional; e os campeões mexicanos levam o bônus até hoje.
- **A base parte do total publicado.** O que cada clube leva para 2028 é o total do ranking de
  2026 mais a diferença de peso de cada ano, e não a soma refeita do zero: um erro num ano antigo
  pesaria dois décimos. Quando a Conmebol publicar o ranking de 2027, trocar a âncora.
- **Os pontos de 2027** saem da Libertadores e da Sul-Americana sorteadas, com a mesma tabela.
  O campeão brasileiro leva os 50 pontos; os campeões dos outros nove países não são simulados.
  Vaga ainda sem dono não pontua.
- **Libertadores e Sul-Americana da mesma temporada.** Na visão de 2028 as duas eram sorteadas
  sem ligação: um clube podia ser campeão de uma e jogar o playoff da outra no mesmo ano. Agora a
  Sul-Americana recebe a Libertadores já sorteada, e quem desce é quem caiu nela. As projeções
  de cada copa em separado não mudam.
- **Campeões nacionais de 2026**, da imprensa: sem dono ainda a Colômbia (2º semestre, final em
  16/12), o Peru e a Bolívia. Cada um vale 45 pontos em 2028 (22,5 na Colômbia).
- **Onde aparece.** Visão de 2028, aba Ranking, botão Conmebol: os 100 primeiros pela média das
  temporadas e os brasileiros com pontos, a posição de hoje (ranking de 2027 refeito), a faixa de
  posição em 8 de cada 10 temporadas e, ao abrir o clube, a conta.
- **Não feito.** Os potes das copas de 2027 seguem pela lista de `fontes/ranking_conmebol.json`
  (projeção da imprensa até o 50º, ordem dos potes depois). O ranking refeito dá a posição de
  todos e poderia substituí-la; fica para depois do sorteio de 17/12.

### Campeões nacionais dos outros países no ranking da Conmebol de 2028 (13/12, noite)

Pedido do dono: estimar os campeonatos nacionais sul-americanos a partir de primeiros princípios
(histórico dos últimos anos, principais competidores do ano anterior), para os 50 pontos de
campeão nacional deixarem de ficar sem dono fora do Brasil.

- **O que é.** Uma chance de título para cada clube de cada um dos nove países, e não uma
  simulação dos campeonatos: `scripts/fontes/campeoes_nacionais.mjs`
  (`npm run campeoes-nacionais`), que grava `fontes/campeoes_nacionais.json`.
- **O que entra**, tudo conhecido antes de o ano começar: o tamanho do clube (coeficiente
  histórico no ranking da Conmebol de 2026, que vai até 2015), a força recente (pontos nas duas
  copas nos três anos anteriores) e como ele entra nas copas do ano (grupos da Libertadores,
  prévia, Sul-Americana ou fora), que é o retrato do campeonato anterior. A chance é
  proporcional a exp(0,96·√pontos + 1,40·√histórico + nível), com pontos e histórico em milhares.
  (Forma trocada no mesmo dia; ver "Mais peso para as temporadas recentes", abaixo.)
- **Onde foi medido.** Os 95 títulos nacionais de 2018 a 2026 dos nove países, cada ano previsto
  com os coeficientes dos outros oito. Perda (−log da chance dada ao campeão): 2,13, contra 2,71
  de dar a mesma chance a todos; o favorito foi campeão em 29% dos país-anos, contra 6%.
- **Títulos recentes não entraram.** Era a primeira ideia do pedido. Sozinhos, os títulos dos
  anos anteriores ajudam (perda 2,40); somados ao tamanho e à força recente, não melhoram (2,14
  contra 2,13). Pela regra de só acrescentar o que melhora fora da amostra, o coeficiente ficou
  em zero. O histórico de títulos lido começa em 2016, o que joga contra ele.
- **Raiz, e não linha.** Com pontos e histórico entrando direto, a perda é 2,20: Boca e River
  ficavam com chance demais. Com a raiz, o dobro de pontos não é o dobro de vantagem.
- **Onde o modelo é fraco.** Clube novo e forte em casa, com pouco histórico: Independiente del
  Valle (campeão do Equador em 2025 e 2026) sai com 12% e Always Ready com 6%. Por país, a perda
  vai de 1,3 (Uruguai) a 2,6 (Colômbia); o favorito acertou de 1 em 9 anos (Colômbia) a 4 em 9
  (Paraguai).
- **Na visão de 2028.** A cada temporada sorteia-se o campeão de cada país (dois na Argentina, na
  Colômbia e no Paraguai, que dividem os 50 pontos se forem clubes diferentes), com gerador
  próprio, sem mexer nos outros sorteios. O sorteio não conversa com o que o clube faz nas copas
  sorteadas. O efeito no ranking é pequeno, no máximo 50 pontos por clube.
- **Vagas pendentes.** LDU, Aucas, Santa Fe, Bucaramanga, América de Cali, Universidad Católica
  do Chile e Everton jogam uma das copas de 2027 mas ainda sem vaga definida: entram pelo nível
  mais baixo que lhes cabe (`NIVEL_PENDENTE` em `compor2027.mjs`), até a vaga fechar.

#### Mais peso para as temporadas recentes (13/12, 18h47)

Pedido do dono: "consegue dar um peso maior para as últimas temporadas para pegar essa chance do
Valle?". O Independiente del Valle, campeão do Equador em 2021, 2025 e 2026, saía com 12%.

- **O defeito não era o peso dos anos, era a forma.** Pontos recentes e histórico entravam em
  duas parcelas, cada uma com a sua raiz. Quem não tem passado (histórico 24 pontos, contra
  930 da LDU e 1.014 do Barcelona) perdia a parcela inteira, por mais pontos recentes que
  tivesse. Só aumentar o peso dos últimos anos dentro dessa forma quase não mexe: o Valle vai
  de 12% a 15%, no máximo, e a perda fica onde estava (2,11 a 2,13).
- **O que mudou.** Pontos e histórico entram somados sob a mesma raiz, e os pontos passam a ser
  os de todos os anos lidos (2016 em diante), cada ano valendo 0,7 do seguinte: a chance é
  proporcional a exp(1,83·√(pontos + histórico) + nível). São a mesma medida, pontos nas copas da
  Conmebol, em duas épocas; os recentes fazem as vezes do histórico que o clube não tem.
- **Medido do mesmo jeito** (95 títulos de 2018 a 2026, cada ano previsto com os outros): perda
  2,078 contra 2,126 da forma anterior, diferença de −0,048 ± 0,022 título a título; melhora em
  7 dos 9 anos e, por país, mais no Equador (2,31 → 2,06), no Paraguai e na Colômbia; piora um
  pouco na Argentina e no Peru. O favorito foi campeão em 32% dos país-anos (era 29%).
- **O desconto por ano.** De 0,5 a 0,8 a perda é a mesma (2,077 a 2,084); sem desconto piora
  (2,120). Ficou 0,7, o meio da faixa. Os dados não separam 0,5 de 0,8, e a chance do Valle
  depende disso: 20% com 0,5, 24% com 0,7, 30% com 0,85.
- **Testado e fora.** Títulos nacionais recentes somados (2,09), o dono do título do ano
  anterior (2,09), títulos dentro da raiz (2,08 a 2,10), menos peso para o histórico (2,10 com
  metade), logaritmo no lugar da raiz (2,07, igual dentro do erro). Sem o nível de entrada nas
  copas a perda é a mesma (2,079): ele pesa pouco, e ficou por não custar nada.
- **2027, antes → depois.** Equador: LDU 31% → 33%, Independiente del Valle 12% → 24%, Barcelona
  17% → 13%. Argentina: Boca 24% → 29%, River 28% → 24%. Uruguai: Peñarol 49% → 42%, Nacional
  32% → 36%. Chile: Colo-Colo 27% → 25%, Universidad Católica 15% → 17%. Always Ready 6% → 7%.
- **Limite.** Os pontos lidos começam em 2016: nos primeiros anos medidos a soma tem menos anos
  do que terá em 2027.

### As copas continentais estão calibradas? (13/12, 18h47)

Pergunta do dono: "fiz uma simulação de Libertadores e a primeira final que apareceu foi um
time colombiano contra um equatoriano, o que na história recente parece muito raro e
improvável. Como podemos checar se a calibração está bem feita?".

Duas conferências, que ficam no repositório e se leem juntas:

1. **O motor no ar contra dez anos** (`eval/calibracao_copas_2027.mjs`, 15 segundos): 20.000
   temporadas de 2027 contra 2017–2026, em três blocos (Brasil, Argentina, os outros oito
   países). É a leitura rápida e não é um backtest: os clubes e a força deles eram outros.
2. **Backtest de 2022 a 2026** (`eval/copas_horizonte.mjs`, bloco novo no fim): com os grupos e
   os confrontos reais e a força de cada dia, quantos clubes de cada bloco o modelo anunciava
   em cada fase e quantos chegaram; e cada um dos 305 confrontos de mata-mata das três copas
   simulado sozinho na véspera, a chance do favorito contra o que aconteceu. As leituras
   antigas do estudo saem idênticas.

**O que deu.**

- **A final que ele viu.** Colômbia × Equador sai em 0,62% das Libertadores sorteadas, uma em
  161. A última final sem brasileiro nem argentino foi essa mesma, em 2016 (Atlético Nacional ×
  Independiente del Valle). Vê-la de primeira foi azar; o que vale conferir é a frequência de
  qualquer clube de fora na final.
- **Confronto a confronto, fecha.** Nos 150 confrontos continentais de 2022 a 2026 o favorito
  passou 106 vezes, anunciado 99,3 (intervalo de 90%: 90 a 108). Brasil ou Argentina contra os
  outros oito: 46 de 65, anunciado 46,7. Por fase, das oitavas à final: 58 de 80 (53,5), 27 de
  40 (26,1), 15 de 20 (13,6), 6 de 10 (6,1). Copa do Brasil: 103 de 155, anunciado 111,1, na
  beira de baixo do intervalo (102 a 120).
- **Por fase, a Libertadores pende para os clubes de fora, sem sair do intervalo.** Da véspera
  dos grupos, em cinco edições, clubes de fora do Brasil e da Argentina: oitavas 32,4
  anunciados e 28 chegaram; quartas 11,8 e 8; semifinal 4,5 e 2; final 1,7 e 0; título 0,6 e 0.
  Brasileiros campeões: 3,5 anunciados, 5. Tudo dentro do intervalo de 90%, tudo para o mesmo
  lado.
- **Em dez anos o sinal é mais forte.** O motor põe um clube de fora na final em 37,8% das
  temporadas de 2027; de 2017 a 2026 não houve nenhum. Se a frequência simulada valesse para
  os dez anos, a chance de não ver nenhum seria 0,9%. Semifinalistas de fora: 1,05 por
  temporada no simulado, 0,4 no real (Barcelona em 2017 e 2021, Peñarol em 2024, LDU em 2025).
  A ressalva é a do item 1: o campo de 2027 não é o de 2017.
- **A Sul-Americana está em ordem** no que dá para ver: final com clube de fora em 49% das
  temporadas, 4 em 10 no real; semifinalistas de fora 1,30 contra 1,4. O que destoa é o
  brasileiro: 2,9 títulos anunciados nas cinco edições do backtest e nenhum (fora do intervalo,
  1 a 6); em dez anos, 0,44 por temporada contra 2 em 10.

**Leitura.** Não há defeito que a régua prove. Há um viés pequeno e coerente: na Libertadores
o modelo é generoso com os clubes de fora nas fases finais e avaro com os brasileiros (5
títulos em 5 contra 3,5 anunciados no backtest; 9 em 10 contra 0,62 por temporada no motor de
2027); na Sul-Americana é o brasileiro que está anunciado demais. As duas coisas juntas apontam para dentro do Brasil: a força única, medida
quase toda nas ligas, parece subestimar a elite que joga a Libertadores e superestimar o meio
da tabela que joga a Sul-Americana. É hipótese, não medida.

**Testado: a força do clube estrangeiro (candidata P3, `eval/continentais.mjs`).** Era a
explicação mais à mão: todo clube de um país tem a mesma força (decisão 10), Boca igual a
Barracas. A candidata soma ao degrau do país κ·√(pontos + histórico) nas copas da Conmebol, a
mesma medida do modelo de títulos nacionais, com a forma trazida de lá antes de rodar.

- Pela R1, contra país + altitude: −0,0068 [−0,0123; −0,0013], 4 anos em 4, 2026 −0,0019,
  erro de calibração de 1,69 para 1,08 ponto. Passa em tudo. κ = 0,155 ± 0,023. É mais de três
  vezes o ganho da "ordem dentro do país" recusada em 03/12 (−0,0020). O ganho está nos jogos
  sem brasileiro (−0,0147); nos jogos de brasileiro contra estrangeiro não há (+0,0033
  [−0,0037; +0,0104]).
- **Não é o conserto do que o dono viu.** Posta no motor como ensaio
  (`eval/calibracao_copas_2027.mjs --forca-do-clube`), a final com clube de fora vai de 37,8%
  para 39,2%, e o título brasileiro de 0,62 para 0,58 por temporada. Ela separa os clubes
  dentro de cada país (Boca +0,18, River +0,16, Peñarol +0,15; Guayaquil City −0,20) e não
  mexe no bloco: os melhores de fora também sobem.
- **Não adotada.** Reabre a decisão 10, que é do dono; e melhora a previsão dos jogos entre
  estrangeiros, não a dos brasileiros. Fica medida e reproduzível, à espera de decisão.

**O que falta medir, se o dono quiser:** se a diferença de força entre os brasileiros deve ser
maior nas copas continentais do que nas ligas (uma inclinação só, pela R1 nos jogos
continentais e por estas mesmas tabelas). É o "poupar jogadores" que já estava na lista de
pendências, visto pelo outro lado.

### A elite brasileira está subestimada? (13/12, 19h36)

Pedido do dono, depois da conferência das copas continentais: "vamos fazer esse teste da elite
brasileira também nos campeonatos e copas brasileiras. Parece que nos últimos anos Flamengo e
Palmeiras têm conseguido ocupar grande destaque". Estudo em `eval/elite.mjs` (um minuto e
meio), com a régua escrita antes de rodar. Nada muda no app.

**Quem é a elite**, definida antes de cada temporada: campeão e vice do ano anterior (E2); os
quatro primeiros (E4); e a elite persistente (EP), quem ficou no G4 em pelo menos três das
cinco Séries A anteriores, que é a frase do dono posta em regra (de 2022 a 2026 dá Flamengo e
Palmeiras todo ano, Internacional em 2023, Atlético-MG em 2024 e 2025). Flamengo e Palmeiras
pelo nome ficam só ao lado: escolher os dois que mais ganharam e perguntar se foram
subestimados é ler de trás para a frente.

**O que deu.**

- **Série A, antes da 1ª rodada: sim, e é coisa recente.** Pontos feitos menos previstos, por
  temporada:

  | Grupo | 2007–2018 | 2019–2026 |
  |---|---|---|
  | E2, campeão e vice | −1,1 [−5,2; +3,2] | +5,9 [+0,0; +11,6] |
  | E4, quatro primeiros | −0,5 [−3,4; +2,5] | +4,2 [+0,1; +8,6] |
  | EP, elite persistente | +0,4 [−3,0; +4,1] | +6,4 [+2,6; +10,2] |
  | do 5º ao 12º | +0,1 [−2,2; +2,4] | −0,2 [−3,0; +2,4] |

  Nos vinte anos juntos a régua não fecha para E2 (+1,7 [−1,8; +5,3]) e fecha para EP (+3,1
  [+0,4; +5,7]). Títulos da EP: 5,5 anunciados, 8 ocorridos.
- **Flamengo e Palmeiras, pelo nome, de 2019 a 2026:** 59,8 pontos previstos em média, 72,8
  feitos (+13,0 [+9,3; +16,9]); fizeram mais que o previsto em 15 de 16 campanhas; 6 títulos
  contra 2,1 anunciados, fora do intervalo.
- **A força aprendida durante o ano corrige só em parte.** Jogo a jogo, a EP de 2019–2026 faz
  0,09 ponto por jogo acima do esperado ([+0,03; +0,14]), quase tudo no primeiro terço do
  campeonato (+0,19). O erro está na força de partida.
- **Não é coisa de copa.** No motor único, 2022–2026, a EP faz +0,12 ponto por jogo acima do
  esperado nas três copas ([−0,02; +0,27]) e +0,11 na Série A ([−0,00; +0,22]): o mesmo
  tamanho. Os quatro primeiros do ano anterior, nas copas: +0,03 [−0,10; +0,16]. Confrontos da
  EP contra quem não é do grupo: passou 58 de 74, anunciado 51,9, na beira do intervalo (46 a
  58). Títulos da EP: Copa do Brasil 3 contra 1,7; Libertadores 3 contra 1,7.
- **A memória de um ano ficou mais forte.** Ajustada em 2007–2018 vale 0,21 de ρ por ponto por
  jogo; em 2019–2025, 0,32 (a do motor é 0,31). A tabela ficou mais parecida de um ano para o
  outro.

**Candidatas.**

- **Vantagem de copa para a elite** (força a mais só nos jogos de copa, 0,10 e 0,20): não
  passa em nenhuma forma. A hipótese levantada na conferência das copas, de que a elite rende
  mais na copa do que na liga, não se sustenta: ela rende mais em tudo.
- **Esticar só a ponta de cima** (quadrado do desvio): não passa, coeficiente zero.
- **Memória longa, duas formas, as duas passam na régua P** (Série A, 2007–2025 jogo a jogo,
  2026 confirma):
  - `elite4`, quantas vezes o clube ficou no G4 nos quatro anos antes do último: −0,0011
    [−0,0019; −0,0003], melhora em 16 de 19 anos, 2026 −0,0009, calibração de 0,50 para 0,45
    ponto. Coeficiente 0,21 para quem ficou as quatro vezes; a memória de um ano cai de 0,26
    para 0,18. O coeficiente é o mesmo nas duas épocas (0,19 e 0,22).
  - `longo`, a média dos pontos por jogo desses quatro anos: −0,0013 [−0,0022; −0,0004], 13 de
    19 anos, 2026 −0,0018, calibração de 0,50 para 0,55.
  - Em 04/12 a memória de dois e de três anos não tinha passado (−0,0004 as duas). O sinal é o
    mesmo; juntar quatro anos numa medida só é o que o tira do ruído.
- **O que a `elite4` faz com o diagnóstico:** a EP de 2019–2026 vai de +6,4 para +2,1 pontos
  ([−1,7; +5,8]), e os títulos anunciados da EP em vinte anos de 5,5 para 7,9 (ocorridos: 8).
  Flamengo e Palmeiras pelo nome continuam +8,9 acima do previsto: regra nenhuma tirada só da
  tabela pega o resto, que é dinheiro, e o repositório não tem dado de receita ou folha.

**Ensaio em 2027** (a diferença entre a regra com `elite4` e a regra no ar, somada à força de
cada clube; não é o motor):

| | No ar | Com elite4 |
|---|---|---|
| Título da Série A, Flamengo | 23% | 28% |
| Título da Série A, Palmeiras | 15% | 29% |
| Título da Série A, Cruzeiro | 13% | 9% |
| Queda, Flamengo | 2,0% | 0,9% |
| Queda, Palmeiras | 3,6% | 0,7% |
| Copa do Brasil, Flamengo · Palmeiras | 14% · 11% | 16% · 17% |
| Libertadores, Flamengo · Palmeiras | 16% · 12% | 19% · 20% |

O Palmeiras passa o Flamengo porque foi G4 nas quatro temporadas de 2022 a 2025 (o Flamengo,
em três) e a campanha de 2026 passa a pesar menos. Quem sobe junto: Fortaleza, Grêmio,
Mirassol, Corinthians e Atlético-MG, cada um com um G4 no período.

**Leitura.** A elite persistente está subestimada desde 2019, na liga e nas copas, e a causa é
a força de partida olhar só o ano anterior. Há candidata que passa na régua. Ressalva: foram
seis formas de "mais memória" testadas em dois estudos, duas passaram; o intervalo exclui o
zero com folga pequena.

**Não adotada ainda.** Mexe na força de partida da Série A, que é a pergunta 2 fechada em
04/12 ("a regra de um ano fica"): a decisão é do dono. Para entrar no motor falta escolher a
forma (contagem de G4 ou média de pontos), reajustar a partida no fechamento
(`eval/consolidado.mjs`) e passar pela porteira de calibração e pela régua do horizonte longo.
O dono aprovou levar ao motor em 14/12: ver a seção seguinte.

### Memória longa no motor (14/12, 06h52)

Pedido do dono: "sim" a pôr a memória longa no motor, num PR separado para revisar. Ficou a
contagem de G4 (`elite4`), a que tem a calibração jogo a jogo melhor e é a mais fácil de ler.
Estudo da passagem em `eval/memoria_longa.mjs`, com as guardas escritas antes de rodar.

**A peça.** Na Série A, além da campanha do ano anterior, as vezes no G4 da Série A nos quatro
anos antes do último (de ano−5 a ano−2), de 0 a 1. Vale para quem joga a Série A, tenha ficado
ou subido; o rebaixado não leva para a B (a medida foi só na A). Para 2027: Palmeiras 4,
Flamengo 3; Corinthians, Atlético-MG, Grêmio, Fluminense, Cruzeiro, Mirassol e Fortaleza 1. A
base da CBF começa em 2021; os anos de antes vêm da base longa (`eval/dados/serie_a_longa.json`),
com o clube da CBF traduzido pelos pontos e gols de cada ano de 2021 a 2026
(`eval/lib/dados.mjs`, `g4DaSerieA`).

**O ajuste conjunto** (Séries A a D, Copa do Brasil e Paulistão, 2022–2026, 9.361 jogos):

| | No ar até 13/12 | Com a peça |
|---|---|---|
| Memória de um ano (ρ por ponto por jogo) | 0,310 | 0,189 |
| Promovido à A | −0,112 | −0,080 |
| G4 de quatro anos | — | 0,226 ± 0,040 |
| Degrau da B, C, D, sem série | −0,43 · −0,48 · −0,83 · −1,09 | −0,39 · −0,44 · −0,79 · −1,05 |

O coeficiente bate com o da base longa (0,207 em 2007–2026). Os degraus sobem porque a média
da Série A sobe (o clube médio da A de 2027 vai de +0,005 para +0,040): a distância entre as
divisões fica a mesma. Os degraus dos países estrangeiros (`eval/integrado.mjs`) não foram
refeitos: os brasileiros da Libertadores sobem, em média, 0,03 diante deles, que é o sentido
que a conferência das copas pedia.

**As guardas.**

- **M1, jogo a jogo, passa.** Calibração de 0,84 para 0,92 ponto (folga de 0,5). Todos os jogos:
  −0,0003 [−0,0008; +0,0001], 4 anos em 4. Série A: −0,0018 [−0,0035; +0,0000], 4 em 4. Jogos
  com um clube que tem a peça: −0,0022 [−0,0042; −0,0002], 4 em 4, 2026 −0,0014, passa na R1
  inteira. Séries B, C e D, controle: +0,0001.
- **M2, horizonte longo, NÃO passa, na borda.** H1 (cobertura 85% e 84%) e H3 (título do
  favorito: 3,8 anunciados, 5 ocorridos, intervalo 1 a 7; sem a peça 3,4 e 6, na borda de 1 a 6)
  passam. H2, queda dos quatro primeiros do ano anterior, não: 6,3 quedas anunciadas em vinte
  anos, 2 ocorridas; a chance exata de 2 ou menos é 4,4%, e a régua pede 5%. Sem a peça era 6,0
  anunciadas e 5,5%, também na borda. A peça tira força de quem foi G4 uma vez só e dá a quem é
  G4 sempre; os dois rebaixados (Botafogo 2014 e Fortaleza 2025, 4º no ano anterior) eram desse
  primeiro grupo e ganharam chance (11% → 17% e 8% → 9%). O excesso de queda dos primeiros é o
  do drift, que já estava na borda. Ao lado: Brier de zona −0,0121 [−0,0198; −0,0048]; título
  anunciado entre 10% e 20%, 14,0% contra 12,8% ocorrido (sem a peça, 13,0% contra 21,3%).
- **M3, porteira, passa.** Z1 1,04 contra 1,05 do motor de 2026 (sem a peça, 1,02); Z2 e Z3
  passam. Brier de zona contra o motor de 2026: −0,0048 (sem a peça −0,0036); na Série A −0,0060
  (−0,0036); antes da 1ª rodada −0,0151 (−0,0123). A rodada sem a peça, com os mesmos dados e
  sorteios, está em `eval/out/porteira_sem_g4.*` e é a de 11/12, número por número.

**Pela regra escrita antes, a peça não entraria: falha em M2, na borda.** Ela entra se o dono
aceitar essa falha; o merge deste trabalho no main é essa decisão.

**O que muda em 2027** (20.000 temporadas):

| | Até 13/12 | Com a peça |
|---|---|---|
| Título da Série A: Palmeiras · Flamengo · Cruzeiro | 15% · 23% · 13% | 30% · 27% · 8% |
| Queda: Palmeiras · Flamengo | 3,6% · 2,0% | 1,0% · 1,1% |
| Queda: Fortaleza · Grêmio · Mirassol | 35% · 28% · 27% | 25% · 20% · 20% |
| Copa do Brasil: Palmeiras · Flamengo | 11% · 14% | 18% · 16% |
| Libertadores: Palmeiras · Flamengo | 12% · 16% | 20% · 18% |
| Libertadores: brasileiros · argentinos | 62% · 23% | 69% · 19% |

Na conferência das copas (`eval/calibracao_copas_2027.mjs`), a final da Libertadores com clube
de fora do Brasil e da Argentina vai de 37,8% para 33,8% das temporadas (real: nenhuma em dez),
e Colômbia × Equador de 0,62% para 0,42%.

Junto: o Paulistão entre iguais passa de 2,24 para 2,23 gols (`data/2027/definicoes.json`
acompanha o fechamento); o registro de previsões ganha uma linha por competição.

### A Libertadores como medida de receita (14/12, 08h41)

Sugestão do dono, ao aprovar o G4 de quatro anos no motor: "uma alternativa seria ver quais
times classificaram para a Libertadores, que é uma fonte extra de renda e justificaria essa
performance melhorada". Estudo em `eval/libertadores.mjs`, régua P escrita antes de rodar.

- **Dados.** Brasileiros na Libertadores de 2007 a 2026: de 2016 em diante, das copas já lidas;
  de 2007 a 2015, a tabela de equipes de cada edição na Wikipédia, coletada agora
  (`data/conmebol/equipes/`, `conmebol_wikipedia.py --so-equipes`). De 2002 a 2006 a página
  não tem essa tabela; por isso a medida de quatro anos só existe de 2011 em diante.
- **Candidatas, contra o motor no ar (com o G4):**

  | | Período | Diferença de Brier | Anos que melhoram | 2026 | Passa? |
  |---|---|---|---|---|---|
  | L1, joga a Libertadores no ano, somada | 2007–2025 | +0,0000 [−0,0001; +0,0001] | 9 de 19 | +0,0000 | não |
  | L2, vezes na Libertadores nos 4 anos anteriores, somada | 2011–2025 | −0,0001 [−0,0006; +0,0003] | 11 de 15 | −0,0009 | não |
  | L3, a L2 no lugar do G4 | 2011–2025 | −0,0002 [−0,0008; +0,0005] | 11 de 15 | −0,0010 | não |

- **Leitura.** A Libertadores e o G4 dizem a mesma coisa: correlação de 0,84 entre as vezes
  no G4 e as vezes na Libertadores. Jogar a copa no próprio ano não acrescenta nada (peso
  0,02). Posta no lugar do G4 (L3), a Libertadores prevê igual, mas a calibração piora (0,53
  para 0,69 ponto). Somada ao G4 (L2), divide o peso com ele (G4 0,07, Libertadores 0,15) sem
  ganho. O G4 fica.

### Brasil × outros países, depois do G4 (14/12, 08h41)

Pergunta do dono: "se a diferença de Brasil para outros países também deveria mudar para
refletir a concentração na elite e impactar a expectativa sobre as finais da Sul-Americana".
Estudo em `eval/brasil_paises.mjs`, régua escrita antes de rodar.

**Como o motor trata isso.** O brasileiro entra nas copas com a força dele no motor; o
estrangeiro, com o degrau do país. Os degraus tinham sido medidos com a partida de antes do G4.
Com o G4, a elite subiu e a média da Série A subiu 0,035: todo brasileiro ganhou um pouco
diante dos estrangeiros, sem que nenhum jogo dissesse isso.

- **D1, os degraus refeitos na escala do G4: entra** (pela régua, não piorar nos jogos
  continentais). Todos os países sobem perto de 0,045 (Argentina −0,048 → −0,005; Bolívia
  −0,803 → −0,760; Equador −0,273 → −0,231). Jogo a jogo é neutro: −0,0001 [−0,0014; +0,0011]
  nos continentais, 2026 +0,0003; calibração 1,56 → 1,67 ponto. A elite segue acima do meio da
  tabela brasileiro; o que sai é a vantagem de todo brasileiro diante de todo estrangeiro.
- **D2, uma força do Brasil diferente em cada copa: não passa.** A forma com uma força por
  copa não se identifica (anda junto com todos os degraus); fica a diferença entre as duas:
  o brasileiro rende +0,10 ± 0,05 a mais na Sul-Americana do que na Libertadores, jogo a jogo.
  É o contrário do que os títulos sugerem, e a R1 não passa (−0,0001 [−0,0034; +0,0033]).

**O que muda nas copas de 2027** (20.000 temporadas; real 2017–2026 entre colchetes):

| | Degraus de antes | D1 (no motor) | D1 + D2 |
|---|---|---|---|
| Sul-Americana, título brasileiro [0,20 por ano] | 47% | 41% | 48% |
| Sul-Americana, final com brasileiro | 68% | 62% | 69% |
| Libertadores, título brasileiro [0,90] | 69% | 64% | 57% |
| Libertadores, final com clube de fora do Brasil e da Argentina [0 de 10] | 34% | 38% | 43% |

**Leitura.** Sim, a diferença muda: refeita na escala nova, ela volta a ser a de antes para o
clube médio, e a elite continua à frente do resto do Brasil. Na Sul-Americana isso aproxima o
anunciado do real; na Libertadores afasta (a final aberta volta a 38%, como antes do G4).

**O que não fecha.** No backtest de 2022–2026 (`eval/copas_horizonte.mjs`, refeito com o motor
novo), nada mudou nas fases: a força da véspera das oitavas já aprendeu a temporada. Na
Sul-Americana os brasileiros seguem com 2,9 títulos anunciados e nenhum ganho (fora do
intervalo); na Libertadores, 3,9 anunciados e 5 ganhos. Jogo a jogo, o brasileiro está bem
calibrado nas duas copas (confrontos: 32 de 44 contra 33,1 anunciados). O desvio está nos
títulos, em cinco edições: é pouco para medir, e o candidato natural é o clube priorizar uma
competição na reta final (a elite, a Libertadores; o meio da tabela, o Brasileirão), que é a
pendência de "poupar jogadores".

### A força própria de cada clube estrangeiro, pelo ranking da Conmebol (14/12, 09h22)

Conferência pedida pelo dono antes: os finalistas e os semifinalistas da Libertadores, real
contra esperado. Semifinalistas em dez temporadas (campo de 2027 contra 2017–2026): Brasil 21,2
previstos e 23 reais; Argentina 9,3 e 13; outros países 9,5 e 4 (chance de 1,8% se o motor
estivesse certo). Na Sul-Americana, os três blocos dentro da faixa. Hipótese do dono: "o ajuste
dos times de cada país fora do Brasil pelo ranking da Conmebol pode resolver as duas coisas de
uma vez (fortalecendo os argentinos fortes)". Estudo em `eval/forca_estrangeiros.mjs`, régua
escrita antes de rodar.

**A candidata.** O estrangeiro entra com o degrau do país mais κ·√(pontos + histórico), a
medida do modelo de títulos nacionais. No motor único, κ = 0,164 ± 0,023.

- **F1, jogo a jogo: passa com folga.** −0,0076 [−0,0134; −0,0018], 4 anos em 4, calibração de
  1,67 para 1,01 ponto. O ganho está nos jogos sem brasileiro (−0,0151); com brasileiro,
  +0,0020 [−0,0051; +0,0089].
- **F2, semifinais de dez temporadas: não passa.** Libertadores, outros países: 10,4 com D1,
  10,3 com a força do clube, 4 reais. Argentina 9,9 → 10,5 (13 reais); Brasil 19,6 → 19,2 (23).
  A ordem dentro de cada país muda como o dono esperava (semifinal em 2027: Boca 16% → 30%,
  River 16% → 28%; Belgrano sai do topo), mas o bloco não: Peñarol, Nacional e Olimpia sobem
  junto, porque o histórico anterior a 2016 os põe no nível de Boca e River.
- **F3, backtest de 2022–2026: nenhum bloco novo fora da faixa,** mas o bloco "outros" da
  Libertadores piora (semifinais da véspera dos grupos: 4,5 → 5,2 anunciadas, 2 reais), e nos
  confrontos o favorito passa 110 vezes contra 100 anunciadas (fora da faixa).
- **Pela régua, não entraria** (F2). **Entra por decisão do dono** (14/12, 09h40: "faz sentido
  mesmo que não melhore muito o resultado"): no motor, `continentais.forcaConmebol` = 0,164 e os
  degraus dos países refeitos junto (Argentina −0,215, Bolívia −0,888, Chile −0,419, Colômbia
  −0,361, Equador −0,450, Paraguai −0,444, Peru −0,575, Uruguai −0,428, Venezuela −0,676). Em 2027,
  cada estrangeiro das copas leva √(pontos + histórico) do ranking de 2027 (Boca 2,42, River 2,32,
  Peñarol 2,12, Estudiantes 2,09...); a vaga ainda sem dono leva a média do país. Os 4 clubes sem
  pontos no ranking (Deportes La Serena, Deportes Limache, Albion, Instituto) ficam só com o degrau.

**Ao lado, pensada depois de ver o resultado:** a mesma medida só com os pontos de 2016 em
diante, sem o histórico. Prevê pior jogo a jogo que a candidata (+0,0011 [−0,0010; +0,0032]) e
também não mexe no bloco (outros 10,6 semifinais contra 4).

**Leitura.** Os clubes de fora do Brasil e da Argentina somam os pontos esperados na fase de
grupos (1,14 por jogo contra 1,11 reais) e, mesmo os fortes, rendem menos no mata-mata da
Libertadores do que a força medida em todos os jogos continentais diz. Os argentinos ganharam
deles 17 de 19 confrontos, contra 60% anunciados. Nenhuma medida de força do clube resolve
isso; o que sobra é um efeito do mata-mata da Libertadores, que precisa de régua própria.

### O mata-mata das copas: mando e um efeito próprio (14/12, 09h40)

Pedido do dono antes de mexer no motor: testar por cima da força própria um efeito do mata-mata
(a opção 1) e conferir se o mando no mata-mata está calibrado ou é mais forte para os
argentinos. Estudo em `eval/mata_mata.mjs`. Aviso: os coeficientes de K1 a K3 foram vistos
antes de a régua ser escrita no arquivo; a régua é a R1 de sempre, nos jogos de mata-mata.

**Mando (2022–2026, cada ano previsto com os outros).** Pontos do mandante no mata-mata, sem as
finais em campo neutro: 1,66 esperados e 1,70 feitos, +0,04 [−0,09; +0,17] em 344 jogos. Brasileiro
em casa +0,11 [−0,09; +0,30]; argentino +0,01 [−0,26; +0,27]; outros −0,01 [−0,23; +0,20]. O
argentino em casa contra clube de outro país rendeu até menos que o esperado (−0,24 [−0,64;
+0,15], 29 jogos). Fase de grupos: −0,01 [−0,08; +0,06]. **O mando está calibrado e não é mais
forte para os argentinos.**

**Um parâmetro só no mata-mata, por cima da força própria:**

- K1, clube de fora do Brasil e da Argentina no mata-mata da Libertadores: −0,007 ± 0,087;
- K2, argentino em casa no mata-mata: −0,005 ± 0,082;
- K3, todo mandante no mata-mata: +0,014 ± 0,040.

Nenhum passa na R1 (K1 piora o mata-mata: +0,0023 [+0,0002; +0,0044]). **Nada entra.** O
desvio do bloco "outros" nas semifinais da Libertadores fica sem explicação no motor: os dados
jogo a jogo de 2022–2026 não o enxergam, e o que se vê em dez temporadas cabe na sorte só com
1–2% de chance.

### Os de fora do Brasil e da Argentina nos grupos da Libertadores, e o degrau por copa (14/12, 10h)

Depois do merge do PR #21, o dono pediu a quebra por fase. Em dez temporadas (campo de 2027
contra 2017–2026), os clubes de fora do Brasil e da Argentina chegam menos que o previsto a todas
as fases da Libertadores: oitavas 69 previstas e 55 reais, quartas 27 e 17, semis 11 e 4, final
4,3 e 0, todas fora da faixa de 90%. Na Sul-Americana, os quatro números dentro. Por país, na
Libertadores: Colômbia (oitavas 11,5 → 7) e Peru (6 → 1) abaixo; Equador no ponto. O campo é
comparável: de 2017 a 2026, 19,2 clubes de fora por ano na fase de grupos.

Pergunta do dono: "certeza que o jogo a jogo não está enviesado?". Estudo em `eval/por_copa.mjs`,
régua no cabeçalho, registrada em commit antes de rodar.

**Jogo a jogo, grupos de 2022–2026, cada ano previsto com os outros.** Os de fora fazem 1,09 ponto
por jogo contra 1,14 previstos (−0,05 [−0,14; +0,04]; nenhum ano acima); os argentinos 1,77
contra 1,62 (+0,15 [−0,03; +0,33]); os brasileiros 1,88 contra 1,86. Cada desvio cabe no ruído,
mas todos vão no mesmo sentido, e na tabela do grupo somam: simulando cada grupo com as chances
de cada jogo, classificam-se 28 de fora contra 33,4 (faixa de 29 a 38). Na Sul-Americana, os de
fora estão no ponto (1,10 contra 1,10; 31 classificados contra 29,2) e os argentinos abaixo.

**A candidata: um degrau do estrangeiro em cada copa** (Libertadores menos Sul-Americana; o do
país fica no meio). C1, Argentina: +0,040 ± 0,059. C2, os outros oito: +0,007 ± 0,046. C3, as duas:
+0,063 ± 0,069 e +0,033 ± 0,054. Em gols, a diferença entre as copas não existe; nenhuma passa na
R1 (C1 +0,0004 [−0,0001; +0,0009] nos jogos continentais), nenhuma põe os de fora dentro da faixa
de classificados. **Nada entra; o motor não muda.**

**Ao lado, depois de ver.** Pela ordem de favoritismo dentro do grupo, o brasileiro que era o
favorito do grupo se classificou em 24 de 24 vezes, contra 21,1 previstas; os de fora que eram o
3º ou o 4º favorito, 13 contra 16,8. A vaga que os de fora perdem vai sobretudo para o favorito
brasileiro que não tropeça. Com os jogos de 2022–2026, isso não se separa do acaso; os de
2017–2021, onde o desvio de dez temporadas também aparece, ficam fora do motor (não há a força
de partida dos brasileiros desses anos).

### Um degrau só na Libertadores para os de fora, e o G4 contra o bônus da Libertadores (14/12, 10h35)

Pedido do dono: "precisamos conseguir fazer algum ajuste de degrau entre os países que faça
sentido aqui"; e, sobre o G4, "o Mirassol e o Corinthians parecem estar supervalorizados para
2027. Uma alternativa seria só trazer a memória do ano anterior e dar um bônus para os times
classificados para a Libertadores". Dois estudos, réguas em commit antes de rodar.

**Degrau só na Libertadores** (`eval/libertadores_degrau.mjs`). λ somado à força de todo clube de
fora do Brasil e da Argentina nos jogos da Libertadores; o resto do motor como está. λ calibrado
nas oitavas, quartas e semis de dez temporadas.

| λ | Oitavas (real 55) | Quartas (17) | Semis (4) | Brier, Libertadores 2022–26 | Classificados de fora nos grupos 2022–26 (real 28) |
|---|---|---|---|---|---|
| 0 (no ar) | 69,0 FORA | 27,3 FORA | 11,0 FORA | — | 33,4 FORA |
| −0,10 | 61,4 | 21,6 | 7,7 | +0,0013 [−0,0022; +0,0049] | 30,1 [26 a 34] |
| −0,15 | 57,9 | 19,1 | 6,4 | +0,0033 [−0,0018; +0,0088] | 28,6 [25 a 33] |
| −0,20 (escolhido pela régua) | 54,1 | 16,4 | 5,1 | +0,0062 [−0,0006; +0,0134] | 27,1 [23 a 31] |

- Pela régua, −0,20 **não entra**: acerta as dez temporadas e os grupos (J2 e J3), mas jogo a jogo
  exagera o brasileiro (1,88 ponto por jogo nos grupos de 2022–2026, previstos 2,04) e a calibração
  dos jogos da Libertadores piora de 1,42 para 2,72 pontos (J1).
- Ao lado, depois de ver: com −0,10, os pontos dos de fora nos grupos batem (1,09 previstos, 1,09
  feitos), as três fases de dez temporadas e os classificados ficam dentro da faixa, e o Brier não
  piora com significância; a calibração piora 0,6 ponto (1,42 → 2,04) e o brasileiro passa a ter
  1,95 ponto previsto nos grupos, contra 1,88. Título de 2027: Brasil 59% → 64%, Argentina 25% →
  28%, outros 16% → 9%. Decisão do dono.

**G4 ou bônus da Libertadores** (`eval/g4_ou_libertadores.mjs`, base longa 2007–2025, 2026
confirma). A memória já é só do ano anterior; a troca é o G4 de ano−5 a ano−2 pelo bônus de quem
joga a Libertadores no ano.

- B1 (bônus da Libertadores no lugar do G4) **piora**: +0,0011 [+0,0003; +0,0019] contra o G4,
  +0,0015 [+0,0002; +0,0029] em 2019–2025. Contra o motor sem os dois, o bônus não acrescenta nada
  (−0,0000 [−0,0002; +0,0002]; peso 0,030): quem joga a Libertadores já tem a campanha do ano
  anterior na memória. **O G4 fica.**
- Depois de ver, G4q (vezes no G4 ao quadrado, uma vez valendo 1/16 em vez de 1/4): piora na borda
  em 2007–2025 (+0,0004 [+0,0000; +0,0007]), melhora 2026 (−0,0007). Pela mesma régua, o G4 fica.
- O que isso vale em 2027: o G4 de uma vez (Corinthians, de 2022; Mirassol, de 2025) dá +0,057,
  cerca de 1,5 ponto no Brasileirão. Corinthians está em 7º e Mirassol em 11º na projeção, num meio
  de tabela em que do 5º (53,0) ao 17º (47,6) cabem 5,4 pontos.

### Um degrau nos grupos e outro no mata-mata; só Flamengo e Palmeiras (14/12, 10h54)

Perguntas do dono: "e se o corte for 0,1 na fase de grupos e 0,2 no mata-mata?"; e "se pegar só
Flamengo e Palmeiras e der um boost na previsão desses dois vai performar melhor do que
selecionar o G4". Réguas em commit antes de rodar. Para simular um degrau só no mata-mata,
`engine/copas.mjs` ganhou `ajusteMataMata` (opcional; sem ele, nada muda).

**Degrau por fase** (`eval/libertadores_fases.mjs`; prévia junto com os grupos):

| Grupos / mata-mata | Brier, mata-mata 2022–25 | Confrontos 2022–26 contra BRA e ARG: os de fora passam (real 6 de 30; ver a correção abaixo) | Semis de dez temporadas (real 4) | Final (real 0) | Título dos de fora em 2027 |
|---|---|---|---|---|---|
| 0 / 0 (no ar) | — | 8,9 | 11,0 FORA | 4,3 FORA | 16% |
| −0,10 / −0,10 | +0,0040 [−0,0031; +0,0114] | 7,4 | 7,7 | 2,7 | 9% |
| −0,10 / −0,20 (do dono) | +0,0130 [−0,0029; +0,0297] | 5,8 | 6,1 | 1,8 | 5% |
| −0,10 / −0,30 | +0,0253 [+0,0005; +0,0515] | 4,5 | 4,6 | 1,2 | 3% |

- A candidata do dono passa em J2 e J3, mas não em J1: calibração dos jogos da Libertadores 1,42 →
  1,98 pontos (o limite é +0,5). **Não entra pela régua.**
- Mata-mata de 2022–2026, confronto a confronto: o motor dá 8,9 passagens dos de fora em 30
  confrontos contra brasileiros e argentinos no ar, 7,4 com −0,10 em tudo e 5,8 com −0,20 no
  mata-mata. CORREÇÃO (11h07): neste estudo o empate no agregado contou meio, e o real saiu 7,5;
  com o vencedor de fato (`eval/confrontos_libertadores.mjs`), foram 6. O total bate com −0,20 no
  mata-mata, mas não por igual: contra brasileiros, 6 de 22 (o motor no ar dá 6,4); contra
  argentinos, 0 de 8 (2,5 no ar, 1,6 com −0,20). O que falta nos de fora em cinco anos está nos grupos (28
  classificados contra 33,4), e −0,10 já o corrige (30,1). No mata-mata, o que falta é contra os
  argentinos.

**Só Flamengo e Palmeiras** (`eval/flamengo_palmeiras.mjs`, base longa 2007–2025):

- FP, bônus fixo para os dois em todos os anos (nomes escolhidos hoje): contra o G4, 2019–2025
  +0,0003 [−0,0009; +0,0015], 2007–2025 +0,0006 [−0,0002; +0,0015], 2026 −0,0005. Não melhora.
- E3, a mesma ideia como regra (G4 em três dos quatro anos; em 2027, Palmeiras e Flamengo):
  piora (2019–2025 +0,0010 [+0,0002; +0,0019]).
- **O G4 fica.** O G4 de uma vez também carrega informação: tirá-lo dos outros clubes custa mais
  do que o bônus só para os dois ganha.

### Os confrontos de mata-mata da Libertadores, Brasil ou Argentina contra os outros (14/12, 11h07)

Pergunta do dono: quantos foram e quanto os de fora ganhariam em cada cenário
(`eval/confrontos_libertadores.mjs`). De oitavas a semis, 2017–2026: 62 confrontos, os de fora
passaram 14 (oitavas 10 de 41, quartas 4 de 17, semis 0 de 4); contra brasileiros 12 de 43,
contra argentinos 2 de 19.

| Grupos / mata-mata | 2022–26, jogo a jogo (real 6 de 30) | contra BRA (6 de 22) | contra ARG (0 de 8) | 2017–26, pela taxa do campo de 2027 (real 14 de 62) | contra BRA (12 de 43) | contra ARG (2 de 19) |
|---|---|---|---|---|---|---|
| 0 / 0 (no ar) | 8,9 | 6,4 | 2,5 | 20,6 | 13,3 | 7,3 |
| −0,10 / −0,10 | 7,4 | 5,3 | 2,1 | 17,7 | 11,4 | 6,3 |
| −0,10 / −0,20 | 5,8 | 4,2 | 1,6 | 14,5 | 9,3 | 5,2 |
| −0,10 / −0,30 | 4,4 | 3,3 | 1,2 | 11,6 | 7,3 | 4,3 |

Contra os brasileiros, o mata-mata está no ponto sem corte nenhum; o que falta é contra os
argentinos, e nenhum corte por igual chega lá.

O dono também decidiu não trabalhar com o G4: "não consigo ver como um G4 em 2022 deveria
impactar a performance esse ano. Não tem sentido real". A busca de outra medida está em aberto.

Com os pênaltis valendo meio (o motor sorteia pênalti meio a meio), o real fica: 2022–2026, 7,5 de
30 (contra brasileiros 6 de 22, contra argentinos 1,5 de 8); 2017–2026, 15,5 de 62 (11,5 de 43 e 4
de 19). Dos 62 confrontos, 11 foram aos pênaltis; os argentinos ganharam os 4 que tiveram contra
os de fora. Com −0,10 em tudo, o previsto de 2022–2026 é 7,4 (5,3 e 2,1).

### −0,10 para os de fora na Libertadores, no motor (14/12, 11h34)

Decisão do dono: "então o 0,1 / 0,1 ganha para a Libertadores e resolve, assumindo que 1,5
vitórias contra argentinos vá 2 esperadas está na margem de erro" (2,1 previstas em 8 confrontos;
1 ou menos acontece em cerca de um terço das vezes). Entra por decisão do dono; pela régua de
eval/libertadores_degrau.mjs, a calibração dos jogos da Libertadores piora 0,6 ponto (limite 0,5).

- `parametros.json`: `continentais.libertadoresForaBrArg` = −0,10, escrito em
  `eval/consolidado.mjs` (não sai do ajuste); `competicoes.json`: `LIB.degrauForaBrArg`.
- `engine/copas.mjs` (`prepararCopa`): na copa com `degrauForaBrArg`, o clube de fora do Brasil e
  da Argentina parte com a força somada a ele. Vale também na Libertadores que a Sul-Americana
  sorteia para saber quem desce. A Sul-Americana, a Recopa e o resto não mudam; os degraus dos
  países ficam como estão.
- Tela da Libertadores: a exceção está nas premissas.
- 2027, título da Libertadores: brasileiros 59,0% → 63,5%, argentinos 25,0% → 27,8%, outros 15,9%
  → 8,7%. Sul-Americana: brasileiros 44,2% → 43,2%, argentinos 33,6% → 33,3%, outros 22,2% → 23,6%
  (mais clubes de fora descem da Libertadores).

### A memória do ano anterior e o intervalo entre os campeonatos (14/12, 11h44)

O dono decidiu não trabalhar com o G4 e pediu para comparar níveis de memória do ano anterior,
"separando em especial que no passado recente o fim de um campeonato e o começo do outro se
aproximaram e deveriam ter mais memória entre si". Estudo em `eval/memoria_intervalo.mjs`, base
longa da Série A, sem G4 (campanha do ano anterior e promovido); régua em commit antes de rodar.

Intervalo da última rodada à primeira do ano seguinte: 121 a 174 dias de 2007 a 2019 e de 2022 a
2024; 244 em 2020; 93 em 2021; 111 em 2025; 52 em 2026; 56 em 2027.

- **O nível que cada ano pede** (coeficiente da campanha ajustado só com os jogos dele): anos de
  intervalo longo 0,25 ± 0,03; 2020 0,22 ± 0,07; 2021 0,35 ± 0,11; 2025 0,38 ± 0,09; 2026 0,33 ±
  0,08. Os anos de intervalo curto pedem mais memória.
- **Níveis fixos, pelo Brier:** nos anos de intervalo longo, 0,25 a 0,35 dão o mesmo (melhor 0,30);
  em 2021 e 2025, também 0,30; em 2026, o melhor é 0,45 a 0,50 (−0,0013 contra 0,26).
- **Candidata G**, memória m + g·(150 − dias)/100: m 0,26 ± 0,02, g 0,12 ± 0,06. Dá 0,26 com 150
  dias, 0,31 com 111, 0,38 com os 56 de 2027 e 0,15 com 244. Contra a memória fixa, 2007–2025
  +0,0002 [−0,0002; +0,0006], 2026 −0,0011 [−0,0036; +0,0015], calibração 0,50 → 0,47.
  **Passa na régua** (o intervalo de g fica acima de zero por pouco).
- **Ao lado, depois de ver, contra o motor de hoje (com G4):** só a memória fixa piora (+0,0011
  [+0,0003; +0,0019]); G sozinha também (+0,0013 [+0,0004; +0,0022]; 2026 −0,0002). G com o bônus
  de Flamengo e Palmeiras empata: 2007–2025 +0,0007 [−0,0002; +0,0016], 2019–2025 +0,0005
  [−0,0008; +0,0018], 2026 −0,0012 [−0,0051; +0,0027]. Coeficientes: memória 0,229, g 0,120,
  Flamengo e Palmeiras 0,106 (em 2027, memória 0,34).

### O G4 sai; bônus de Flamengo e Palmeiras no motor (14/12, 11h53 a 12h38)

Decisão do dono às 11h53: "vamos fazer esse ajuste e o da diferença da Libertadores e merge". O PR
#24 (−0,10 para os de fora na Libertadores, com os #22 e #23) e o #25 (estudo da memória) entraram
no main; a troca do G4 veio no PR #26.

**Primeira versão (11h53, não foi ao ar):** memória pelo intervalo entre os campeonatos e bônus de
Flamengo e Palmeiras, no ajuste conjunto de 2022–2026. Pela regra escrita antes de rodar (com erro
padrão do intervalo até 0,10, vale o coeficiente do ajuste), entrou o intervalo de −0,014 ± 0,097:
em 2022–2026, só 2026 teve intervalo curto, e o efeito não se mede. A memória de 2027 caía para
0,14 — o dono esperava os 0,34 do estudo de 2007–2025. O merge foi barrado pelo modo automático e
a explicação foi refeita: em 2007–2025 o bônus de Flamengo e Palmeiras sai fraco (0,11; até 2018
os dois não eram a elite) e a memória fica com o papel dele; nos anos recentes o bônus sai 0,22 a
0,25 e a memória cai para 0,15 a 0,17.

**A conta limpa, pedida pelo dono (Série A, 2022–2026, conta avulsa):**
- Só memória: 0,32 ± 0,04; ano a ano de 0,26 a 0,37. Pelo Brier, de 0,30 a 0,45 dá o mesmo; 2026
  pede mais (0,45 a 0,50), 2025 menos (0,25 a 0,30).
- Memória + bônus de Flamengo e Palmeiras: memória 0,16 ± 0,05, bônus 0,25 ± 0,04. Fora da amostra
  (cada ano com os outros quatro), −0,0018 [−0,0039; +0,0003] contra só memória, melhora em 4 de 5
  anos, calibração 0,75 → 0,66. Sem o bônus, os dois têm 1,78 ponto por jogo previsto e 1,93 feito;
  com ele, 1,92.
- Variante do dono, memória mais forte para quem vai à Libertadores no lugar do bônus: o extra sai
  −0,12 ± 0,18 e a previsão não muda (−0,0000 [−0,0003; +0,0002]). Os outros clubes da Libertadores
  já estão no ponto com a memória (1,45 previsto, 1,44 feito); só Flamengo e Palmeiras ficam acima.

**Decisão do dono (12h38): "vamos com memória + bônus e deixamos anotado buscar receita ou folha
depois".** No motor (ajuste conjunto de 2022–2026): memória 0,146, Flamengo e Palmeiras 0,226,
promovido −0,102; o intervalo fica fora (continua impresso em `eval/consolidado.mjs`, para o
registro). Degraus dos países e κ refeitos com essa partida (KIF).

- Contra o motor com o G4: todos os jogos +0,0000 [−0,0003; +0,0004]; Série A +0,0005 [−0,0010;
  +0,0020], 2026 −0,0007; calibração da Série A 1,37 → 1,43 pontos. Empate.
- Porteira (`eval/porteira.mjs --bonus`): Z1, Z2 e Z3 passam; Brier das zonas da Série A 0,0772
  (com o G4, 0,0771).
- 2027, Série A: Flamengo 68,1 → 70,9 pontos (título 26,8% → 34,6%), Palmeiras 69,1 → 69,3 (29,8% →
  28,1%), Cruzeiro 59,1 → 56,1, Fluminense 56,3 → 53,6, Atlético-MG 53,0 → 51,1, Corinthians 51,6 →
  50,2, Mirassol 50,8 → 49,6, Fortaleza 48,7 → 45,7; os demais sobem de 1 a 2 pontos. Libertadores:
  Flamengo 16,9% → 20,1%, Palmeiras 18,6% → 19,0%.
- `clubes.json` troca `g4` por `flaPal`; a tela do clube diz "e do bônus de Flamengo e Palmeiras".

**Pendência:** buscar receita ou folha salarial dos clubes, como critério que não dependa do nome,
para medir no lugar do bônus.

### Ranking do Mundial de Clubes de 2029 na visão de 2028 (14/12, 12h53)

Pedido do dono: "na aba de ranking de 2028 pode colocar também como deve ficar o ranking de
classificação para o Mundial de Clubes de 2030?". A próxima edição é em junho e julho de 2029
(a de 2030 é a Copa do Mundo de seleções).

**Regra** (Conselho da FIFA, a do Mundial de 2025, mantida para 2029; `engine/rankingConmebol.mjs`,
`MUNDIAL`): só a Libertadores de 2025 a 2028, da fase de grupos em diante; 3 por vitória, 1 por
empate (pênaltis contam como empate), 3 por fase alcançada (grupos, oitavas, quartas, semifinal,
final; o título não soma fase). Conmebol com seis vagas no formato de 32 clubes: os quatro
campeões de 2025 a 2028 e os dois mais bem colocados no ranking que não forem campeões, no máximo
dois por país (a não ser com mais de dois campeões). A FIFA estuda 48 clubes; não está confirmado.

**Dados.** 2025 e 2026 refeitos dos jogos (`scripts/compor2027.mjs`, `mundial`; base2028.json,
`conmebol.clubes[].mundial`): Palmeiras 85 (campeão de 2026), Flamengo 80 (campeão de 2025),
Estudiantes 62, LDU 61, Independiente del Valle 40, Racing 35, Cerro Porteño 34 — os mesmos das
tabelas publicadas depois da final. Fluminense, Peñarol, Platense, Rosario Central e Boca Juniors
ficam 3 pontos abaixo do que a imprensa publicou; a diferença não foi achada.

**2027.** Na visão de 2028 (`engine/ano2028.mjs`, `pontosMundialDaTemporada`), os pontos da
Libertadores sorteada; a cada temporada, o campeão de 2027 e as duas vagas do ranking como se ele
fechasse ao fim de 2027, com o limite por país. A Libertadores de 2028 ainda não é simulada. Na
tela, a aba Ranking ganha "Mundial 2029". Ao fim de 2027: Estudiantes 93% numa das duas vagas, LDU
54%, Independiente del Valle 34%, River 10%; campeão de 2027 brasileiro 65%, argentino 27%.

### Mundial de 2029: a Libertadores de 2028 simulada e a hipótese de 48 clubes (20/12)

Pedido do dono: "no ranking para o mundial 2029 seria possível simular também a próxima temporada
de competições internacionais? e levar em consideração que serão mais que 32 times".

**Libertadores de 2028** (`engine/ano2028.mjs`, `L28`). A cada temporada sorteada, depois do
ranking da Conmebol de 2028, a Libertadores de 2028 é jogada com os mesmos lugares da de 2027
(fase de entrada de cada um) e sem a chave sorteada:
- os dois lugares de campeão (Palmeiras e Boca em 2027) vão aos campeões da Libertadores e da
  Sul-Americana de 2027 sorteados;
- os sete do Brasil (5 nos grupos, 2 na Fase 2) saem de `vagasContinentais` da temporada;
- os de fora do Brasil repetem os clubes de 2027 (não há como sortear as ligas dos outros países);
  se um campeão estrangeiro já tinha lugar pelo país, o lugar passa ao clube do mesmo país mais
  bem colocado no ranking de 2028 entre os da Sul-Americana de 2027;
- potes e cabeças das Fases 1 e 2 pelo ranking da Conmebol de 2028 da própria temporada;
- força de partida de 2027, drift próprio (fora do sorteio único: a forma de 2027 não passa a
  2028), geradores próprios (os outros números da visão de 2028 não mudam).

**Ranking fechado ao fim de 2028.** 2025 e 2026 dos jogos, 2027 e 2028 sorteados; desempate pela
melhor fase no período e, nela, a mais recente. Um clube que ganha duas vezes deixa a vaga a mais
para o ranking.

**Formatos** (`engine/rankingConmebol.mjs`, `FORMATOS_MUNDIAL`). 32: seis vagas, no máximo dois por
país (regra em vigor). 48: **hipótese** — em 20/12/2026 a FIFA não decidiu a ampliação nem publicou a
divisão de vagas (anúncio esperado no Congresso de março de 2027; Trivela, 15/12/2026). Fica com
nove vagas para a Conmebol (as seis na proporção de 48/32) e sem limite por país, como a proposta
relatada pela imprensa. Outras versões circulam (uma da imprensa colombiana com 6 + 1 na
repescagem; a do Lanús com os campeões da Sul-Americana, 10 vagas) e não foram simuladas.

**Números** (20.000 temporadas): com 32, Independiente del Valle 85% no Mundial, River 64%, LDU
33%, Estudiantes 27%; o Brasil leva 2 clubes em 56%, 3 em 38%, 4 em 6%. Com 48, Estudiantes 90%,
IDV 92%, River 81%, LDU 67%, Fluminense 44%, Cruzeiro 33%; o Brasil leva 3 ou mais em 85%.

### Copas de 2027: Equador fechado, campeões do Peru e da Bolívia, potes pelo ranking refeito (14/12, 13h13)

Pedido do dono: "pode atualizar os times que jogam a libertadores e sula? Creio que houve
atualizações. Além disso pode revisar a questão dos potes da Sula?"

- **Classificados.** Equador fechado em 13/12: Aucas 3º (64 pontos) vai à Fase 2 da Libertadores
  e a LDU Quito, 4ª (63), à Fase 1 da Sul-Americana. Argentina confirmada (River campeão do
  Clausura; Independiente Rivadavia na Fase 2, Gimnasia na Sul-Americana). Seguem como vaga:
  Chile 4 (Universidad Católica × Everton, jogo único em 14/12, 20h) e Colômbia (final Santa Fe ×
  Bucaramanga, volta em 16/12; a quarta da Sul-Americana depende também da Copa BetPlay, até 19/12).
- **Campeões nacionais de 2026 no ranking.** Peru: Alianza Lima (final de 13/12, nos pênaltis
  contra o Universitario). Bolívia: Always Ready (liga encerrada em 13/12). Só falta o colombiano
  do 2º semestre. Com o título, o Alianza passa a Universidad de Chile: 41º e 42º.
- **Potes pelo ranking refeito.** Antes, só os 50 da projeção da imprensa tinham posição; depois
  do 50º valia uma ordem montada pela imprensa para a Libertadores, e na Sul-Americana quase toda a
  Fase 1 ficava sem posição, em ordem sorteada. Agora a posição de todo clube que já pontuou vem do
  ranking de 2027 refeito dos jogos (`pos2027`), que bate com a projeção nas 50 posições, fora o
  título peruano. Vaga sem dono na Libertadores: a posição do mais bem colocado dos candidatos,
  como a imprensa monta os potes. `depois` saiu de `fontes/ranking_conmebol.json`, que fica de
  conferência (`test/potes.test.mjs`).
- **Libertadores.** Alianza Lima no pote 2 e Universidad de Chile no 3. Fase 2: o Aucas (114º) não é
  cabeça de chave; entra o Deportivo Táchira (56º).
- **Sul-Americana.** A regra conferida com o sorteio de 2026: os 28 que não vêm da Libertadores
  (12 diretos e 16 da Fase 1) enchem os potes pelo ranking; os 4 eliminados da Fase 3 da
  Libertadores fecham o pote 4 e podem cair com clube do mesmo país (como o Botafogo em 2026). A
  Fase 1 é sorteio dentro de cada país, e o mando também. O motor já fazia isso; o texto da tela
  dizia "terceiros colocados" e foi corrigido. Novo: como os potes só se fecham depois da Fase 1,
  o motor guarda o pote de cada clube (`pote1` a `pote4` nos eventos) e a tela mostra a chance de
  cada um em cada pote. Pote 1: Atlético-MG, São Paulo, Corinthians, Estudiantes e Lanús sempre;
  LDU 81%, Vélez 78%, Cerro Porteño 64%, Barcelona 50%, Bragantino 18% (82% no pote 2).
- **Efeito.** Sul-Americana: a LDU entra com 5,6% de título; os brasileiros somam 43,3% (eram
  46,0%) e os argentinos 31,1% (33,2%). Libertadores: brasileiros 64,3% (iguais), argentinos 26,8%
  (27,6%).

### O jogo de ida e o de volta (14/12, 13h16 a 14h)

Pergunta do dono: "o jogo de volta de um mata-mata não é uma partida qualquer. Quem está na frente
tende a proteger o resultado, quem está atrás do objetivo toma riscos grandes". Três estudos, no
ramo `eval/volta-mata-mata`, com o que compartilham em `eval/lib/idavolta.mjs`. Base: os 613
confrontos de ida e volta de 2022 a 2026 (Copa do Brasil 154, Série D 189, Libertadores 145,
Sul-Americana 118, final da C 5, playoff da B 2), sem gol fora em nenhum deles; previsão de cada
ano com os parâmetros dos outros, pelo motor de hoje.

**1. O diagnóstico (`eval/volta_mata_mata.mjs`; regra de leitura escrita antes).** Desvio pela regra
(soma de z² de "passa" 12,5 contra 7,8):
- A ida é travada: 2,18 gols previstos, 1,97 reais; empates 27,6% → 34,3% (z ±3,5).
- Na volta, quem está atrás marca mais: líder por 2, 1,04 → 1,31 gol de quem persegue, e o líder
  passa em 81,8% contra 89,6% previstos (z −3,2); por 1, 75,4% → 72,3%; por 3+, calibrado.
- Confronto inteiro, antes da ida: pênaltis 17,1% → 22,3% (z +3,5); favorito 66,7% → 64,0%.
- Não é mando (o perseguidor marca a mais em casa e fora); as quatro competições não se distinguem
  (Q abaixo do limite em todas as medidas); nas ligas, o motor acerta o reencontro de quem venceu o
  primeiro jogo. À parte: nas prévias da Libertadores, o favorito do motor passou em 54,7% contra
  72,4% (75 confrontos, z −4,0), achado depois de fatiar; pede estudo próprio.

**2. As candidatas (`eval/volta_candidatas.mjs`; regra escrita antes).** Pela R1:
- B, a ida com os gols × e^κ (κ por ano de fora entre −0,12 e −0,07): **passa** nos jogos de ida
  (−0,0032 [−0,0059; −0,0005], 4/4, 2026 −0,0043) e no confronto inteiro (−0,0020, 4/4).
- C, bônus fixo por desvantagem (seis parâmetros), e C1 (um só, escrita depois): não passam; os
  parâmetros mudam muito de um ano de treino para outro e nada acrescentam por cima de B.

**3. O elástico a fundo (`eval/volta_elastico.mjs`, pergunta do dono às 13h53: "por que apareceu no
estudo e sumiu na simulação?").**
- Varia de ano para ano: gols de quem está atrás ×1,03, ×1,31, ×1,13, ×0,91 e ×1,29 de 2022 a 2026.
- O bônus fixo tinha o formato errado: mandava a chance do líder para a virada, e na vida real ela
  vai para os pênaltis.
- A régua não tem poder para este tamanho: nem o melhor caso (ajuste e medida nos cinco anos)
  fecha o intervalo.
- D, o elástico dentro do jogo: a volta em 18 blocos de 5 minutos; quem está atrás no agregado
  naquele momento marca × e^(a·t). Acerta o formato (pênaltis com o líder por 1: 18,7% → 21,5%,
  real 23,7%), melhora o confronto inteiro em 3 de 4 anos e em 2026 (D: −0,0035 [−0,0075;
  +0,0002]); 2025, sem efeito, piora. Não passa na R1. D1, só o parâmetro de quem está atrás,
  empata com D (três parâmetros) pela régua: fica a mais simples.

**Decisão do dono (14h03): "gostei desse elástico que flutua durante o jogo".** Entram no motor
(`engine/mataMata.mjs`, chamado por `confronto` em todo confronto de ida e volta: Séries B, C e D,
Copa do Brasil, Libertadores, Sul-Americana, Recopa e os mata-matas do Paulistão em ida e volta):
- ida com os gols × 0,904 (B, ajuste de 2022–2026; passou na régua);
- volta com o elástico D1, a = 0,325 (×1,38 no apito final), premissa rotulada por decisão do dono;
- pênaltis seguem 50/50; jogo único fica como estava (não foi medido).
- Parâmetros em `data/2027/parametros.json`, campo `mataMata`, saídos de `eval/consolidado.mjs`.
- No app ao vivo: a ida real lê a força com os gols × 0,904 onde a chave está na tabela (Recopa,
  fases sorteadas da Copa do Brasil); a volta real atualiza como um jogo comum (é o que foi medido).
  As chances de cada jogo na tela usam a ida × 0,904 e a volta pelos blocos.
- Ajuste da tela "Mata-mata de ida e volta", ligado na publicada.

**Efeito na projeção de 2027** (contra o main depois do PR #28; as diferenças nas chances de título
ficam perto do ruído de 20 mil temporadas): Copa do Brasil, Flamengo 19,4% → 18,9%, Palmeiras
17,2% → 16,9%; Libertadores, Flamengo 20,9% → 20,8%, Palmeiras 18,1% → 19,0%; Recopa, Palmeiras
62,2% → 63,4%. O efeito aparece
de verdade no meio do confronto: entre iguais (mandante da volta 1,4 gol, visitante 1,0), quem
decide em casa com 1 gol de vantagem passa em 79,6% (era 81,7%) e os pênaltis vão de 17,1% para
20,8%; com 1 gol de desvantagem, passa em 37,4% (era 34,2%).

### Os empates da ida e o placar real do mata-mata das Séries (14/12, 14h33)

Pedido do dono, depois do PR #29: tratar os empates que sobram na ida ("gosto mais da opção em
blocos, parece mais próximo do que está acontecendo por trás do evento") e fazer o motor ler os
placares reais do mata-mata das Séries B, C e D.

**1. Os empates da ida (`eval/ida_empates.mjs`; regra escrita antes).** Base: o motor no ar (ida ×
e^κ; volta com o elástico D1). As idas têm 29,3% de empates previstos e 34,3% reais.
- I1, a ida em blocos com o empate que assenta (empatado naquele momento, os dois × e^(−c·t)):
  c = 0,18 com 2022–2026 (×0,83 no fim). Empates 29,3% → 31,6%. Idas −0,0021 [−0,0054; +0,0011],
  4/4 anos, 2026 −0,0044; confronto inteiro −0,0002. **Não passa** (falha a).
- Dixon e Coles, de referência: ρ −0,11; idas −0,0016, 4/4; I1 contra DC −0,0005, 4/4. Não passa.
- Depois de ver (rotuladas): I2, I1 mais quem está atrás na ida × e^(a·t), sai com a = 0,42 e o
  "assenta" perto de zero: os empates da ida vêm de quem corre atrás do empate, não de quem
  assenta. Empates 33,7% (real 34,3%); 1 a 1 12,1% → 14,2% (real 15,8%). Idas −0,0028 [−0,0088;
  +0,0030], 3/4, 2026 −0,0074. I3, a ida com o MESMO elástico da volta (a = 0,325, sem parâmetro
  de forma novo; só o nível de gols, δ −0,056): empates 32,7%, idas −0,0023 [−0,0072; +0,0023],
  4/4, 2026 −0,0061; empata com I2 (+0,0005). Nenhuma passa na régua.
- D2, o "agregado empatado esfria" na volta (c 0,08): não acrescenta (confronto inteiro −0,0004,
  2/4).
- Pela regra, a ida ficaria como está (Poisson × 0,904). **Decisão do dono (14h52): "vamos usar o
  elástico na ida".** Entra a I3: o confronto como um jogo de 180 minutos, com o mesmo elástico nos
  dois jogos (a = 0,325) e a ida com os gols × 0,904 × 0,945 (`idaElastica.gols` = e^δ, ajuste de
  2022–2026). A força depois de uma ida real continua lida com × 0,904, como foi medido.
  Premissa rotulada, como o elástico da volta. Na tela, o texto do ajuste "Mata-mata de ida e
  volta" passa a descrever o jogo de 180 minutos.
- Efeito: entre iguais (mandante da ida 1,4 gol, visitante 1,0), empate na ida 28,7% → 33,3%;
  no confronto inteiro, pênaltis 23,0% → 23,8%. Na projeção de 2027, contra o main com o PR #29,
  tudo perto do ruído: Copa do Brasil, Palmeiras 16,9% → 17,4%; Libertadores, Flamengo 20,8% →
  20,9%, Palmeiras 19,0% → 18,7%; Sul-Americana, Estudiantes 9,6% → 10,1%. Teste do ranking do
  Mundial: a soma das vagas aceita o arredondamento de cada clube (200,02 com 2 casas).

**2. Placar real do mata-mata nos formatos de liga.** Até aqui, as Séries B, C e D e o Paulistão
liam só os placares da fase de liga; o mata-mata (e o quadrangular da C) era sorteado de novo em
toda temporada, mesmo com jogo real. Agora:
- O placar real chega com `fase` (os nomes de `FASES_DEPOIS_DA_LIGA` em engine/competicoes.mjs:
  B playoff; C quadrangular e final; D fase2, fase3, oitavas, quartas, semi, acesso e final; no
  Paulistão, quartas, semis e final). A chave sai da tabela pelo regulamento: o confronto de cada
  temporada usa o placar real quando o par é o mesmo (engine/mataMata.mjs, `doConfronto`), com o
  mando do placar real e os pênaltis reais no empate do agregado. Só a ida real: a volta é
  sorteada em blocos a partir do agregado real. O quadrangular da C usa o placar real jogo a jogo.
- Placar de fase que o formato não tem, de clube de fora, três placares para um confronto ou ida
  e volta sem o mando trocado: erro, como na fase de liga.
- A ida real de qualquer mata-mata de ida e volta (pela tabela nas copas; pelo placar nas Séries e
  no Paulistão) lê a força com os gols × 0,904. A chave de reconhecimento agora inclui a fase: um
  jogo da fase de liga entre os mesmos clubes, com o mesmo mando, não é confundido com a ida.
- Projeção regravada: números iguais (não há placar real de mata-mata ainda). 157 testes.
- **Pendência de ingestão:** o porteiro só cobra jogo que está na tabela; os jogos de mata-mata
  das Séries precisam entrar na tabela (ou numa lista própria) quando a CBF os marcar, para a
  Action ir buscá-los. Primeiro deles: o mata-mata do Paulistão A1 (fase de liga até 14/02).

### O atalho dos estaduais na visão de 2028 (14/12, 15h08 a 16h)

Pedido do dono: para os estaduais e as copas estaduais fora o Paulista, "algum nível de
estimativa para poder simular melhor em 2028 ao invés de assumir simplesmente que será igual a
2026"; depois, "vamos construir uma heurística de atalho. Talvez o ranking CBF ajude? E vale
estimar a classificação geral e a partir dela os classificados para a D? E para Copa Paulista
e similares?"; e acompanhar a data prevista de encerramento de cada um.

**Medida (`eval/estaduais_atalho.mjs`, régua escrita antes).** A vaga do estado na Copa do Brasil
fora das Séries A e B (de 2021 a 2027, nos dados da CBF) é o pedaço da tabela que decide a fila
da Série D. Logística, um ano de fora de cada vez (vagas de 2023 a 2027, 800 candidatos em 126
estados-ano); entra o que melhora o log-loss com IC todo abaixo de zero e em 4 dos 5 anos:
- ter tido a vaga no ano anterior: −0,0420 [−0,0605; −0,0230], 5/5. **Entra.**
- dois anos antes: −0,0081 [−0,0199; +0,0030]. Não entra.
- a série nacional do clube no ano do estadual: −0,0571 [−0,0854; −0,0263], 4/5. **Entra**
  (Série C +2,5, Série D +1,3 no logit).
- **o ranking da CBF, por cima da série: −0,0107 [−0,0219; +0,0002], 5/5. Não entra, por um fio.**
  Sozinho, sobre "teve a vaga", ele passa (−0,0230); o que ele sabe é, quase tudo, a série.
- a posição inteira na classificação de 2026 (do estado vizinho: a de 2026 contra a vaga de 2026)
  vale pelo menos o "teve a vaga" (−0,0194 [−0,0466; +0,0134]) e dá a ordem dentro do grupo:
  entra como nota linear (−2,09 do primeiro ao último fora da Série A).

**O motor (`engine/ano2028.mjs`, `ATALHO_ESTADUAIS`).** Em cada temporada, nos estados sem
resultado de 2027 (repete2026 e participantes), a classificação é sorteada: nota = (−2,09·z +
série de 2027) / τ, mais Gumbel (Plackett–Luce); os clubes da Série A de 2027 ficam no alto. As
vagas da Copa do Brasil descem por essa ordem, e a fila da Série D sai dela pelo **molde de
2026** (de onde veio cada lugar, `base2028.serieD.molde`: da classificação ou de uma copa).
τ = 2,73: o ruído que faz o sorteio reter, de um ano para o outro, a fração de clubes com vaga
do estado vista de 2026 para 2027 (55,4%; de 2021 a 2027, 50,1%). Com o τ que olha para trás
(1,2), o sorteio reteria 70%: a série de 2027 e a posição de 2026 contam a mesma coisa duas
vezes, porque a Série D de 2027 sai do estadual de 2026.

Conferência que o ajuste não viu: de quem foi longe na Série D, quantos tinham também a vaga do
estado (o estadual do mesmo ano). Nos dados: 47,8% (até a 16ª) e 39,0% (até a 32ª). No motor,
a "dupla" da Série D de 2028 sobre os clubes da 3ª fase de 2027 que não sobem: 42% com o
sorteio; **66% com "repete 2026"**.

**Copas estaduais.** Os campeões de 2026 de sete copas que dão vaga: três foram os últimos do
estadual (Copa ES, Copa do Governador, Copa Alagoas), dois nem jogavam a 1ª divisão (Copa FGF,
Copa Paulista), os outros 6º e 8º. A posição no estadual não ajuda. Regra, sem medida própria
(um ano só): campeão sorteado por igual entre os clubes do estado fora das Séries A a C de 2027
(em São Paulo, o A1 e o A2), mais um "clube de fora da lista" que vale um participante a mais
(vaga sem dono). Na copa que dá as duas vagas (Copa Paulista, Copa Rio, Copa Santa Catarina),
o campeão fica com a da Série D e a da Copa do Brasil desce ao vice, como em 2026. As copas
sem campeão de 2026 nos dados (CE, MS, MT, PB, PR, SC) deixam de ser vaga sem dono.

**Resultado real.** Estado em em_andamento ou encerrado sai do sorteio: valem a ordem e a fila
escritas à mão. Na fila escrita, o lugar de uma copa que ainda não acabou entra como
`"@<copa>"` e é sorteado; copa decidida em 2027 marca `de2027` (Copa do Brasil) e
`copasDecididas` (Série D: `paraSerieD` ou o campeão), e para de ser sorteada. Copa que só dá
vaga na Série D (Copa FGF, Copa do Governador, Copa ES) agora pode entrar decidida.

**Datas.** `encerramentoPrevisto` por estado em `estaduais_2027.json` (estadual e copas, com
fontes; `teto: true` quando é só o limite da CBF, 07/03, para estadual com clube da Série A) e
`regionaisPrevisto` (13/06, teto da CBF). Hoje: Carioca 07/03 (Ferj); SP, MG, RS, PR, BA, GO e
CE até 07/03; os outros 19 a publicar (o momento de 04/01 busca). Na área 2028, aba Estados,
a tabela "Quando cada estadual de 2027 termina".

**O que muda na visão de 2028** (20 mil temporadas, contra o main com o PR #30):
- Série D de 2028: clubes com 90% ou mais, 82 → 23; entre 10% e 90%, 29 → 189. Pelo ranking,
  21,2 → 15,1 vagas (a 3ª fase, 8,8 → 14,9): a linha de corte sobe de 559 para 962 pontos
  (mediana). Água Santa 61% → 5%; Rio Branco-ES 97% → 19%; São José-SP 89% → 34% (a Copa
  Paulista de 2027 é sorteada); Portuguesa-SP 87%.
- Copa do Brasil de 2028: clubes com 99% ou mais, 98 → 17; vagas sem dono 6 → 1,5.
- Por estado, o total de cada série quase não muda: as cotas da federação são fixas.

Limites: o mesmo τ para todos os estados; sem clube novo (quem sobe da 2ª divisão entra no fim
da ordem quando a lista de participantes chegar); a classificação parcial (em_andamento) é
tomada como está, sem sortear quem segue vivo; a regra das copas é de um ano só de dado.

### Estaduais: o teste contra 2026 e a classificação inteira (14/12, 19h a 22h)

Perguntas do dono: "Você chegou a rodar a simulação desse tipo no ano anterior para ver como
fica? Teria algum lugar no app que eu consigo olhar a chance estimada de cada time? Será que
não poderia simular a classificação geral também? Ex quem ganha o campeonato carioca?". Depois,
"Sim" a estender o atalho ao topo da tabela e ao teste completo sobre 2026 com as tabelas de 2025.

**Dados novos.** `data/2027/fontes/estaduais_2025.json`: a classificação geral de 2025 de dez
estaduais (RJ, BA, MG, RS, PR, PE, GO, PA, ES e PB; Wikipédia em inglês, campeão e vice
conferidos com a Goal). Os outros 16 ficaram de fora: a página em inglês não existe e a em
português (cópia de abril de 2025) traz as tabelas como imagem. `campeoes_estaduais.json`:
campeão e vice de 2021 a 2026 (2021 incompleto).

**Medida (`eval/estaduais_retro.mjs`, régua escrita antes).** Campeões, fora São Paulo: o de um
ano repete o do anterior em 46% (55 de 119); 64% nos estados com clube da Série A, 39% nos
outros. De 2025 para 2026, nos dez estados, cada um previsto com a nota ajustada nos outros nove:

| Modelo | Spearman | log da chance do campeão real | Brier da vaga do estado |
|---|---|---|---|
| uniforme | 0,347 | −2,35 | 0,227 |
| repete 2025 | 0,558 | −4,15 | 0,313 |
| atalho de 14/12 (Série A presa no alto) | 0,630 | −3,41 (100% ou 0%) | 0,190 |
| tabela inteira (Plackett–Luce) | 0,587 | −1,68 | 0,201 |
| tabela inteira + bônus do campeão | 0,594 | −1,70 | 0,201 |
| **híbrida** | **0,629** | **−1,80** | **0,190** |

Híbrida: os lugares dos clubes da Série A saem do sorteio da tabela inteira (nota z −1,44 · A
+2,78 · B +1,43 · C +0,30 · D +0,17 · novo +0,20, mais κ para o campeão anterior); os outros
clubes ocupam os lugares que sobram na ordem do atalho. κ = 1,51 nos estados com clube da Série
A e 2,21 nos outros: o campeão de 2026 repete 63% e 39% no sorteio de 2027, como nos dados.
Retenção das vagas do estado: 59% (55% nos dados).

**Régua e decisão.** A régua pedia Spearman ao menos igual ao do atalho: nenhuma variante passa
(a híbrida fica 0,001 abaixo, e não é ruído do sorteio). Decisão do Claude, para o dono
confirmar: a híbrida entra, porque guarda a ordem e a vaga do estado do atalho e é a única que
dá chance de título com a repetição do campeão como a vista; o atalho dá 100% ou 0%.

**Motor e tela.** `TOPO_ESTADUAIS` em `engine/ano2028.mjs`; a projeção traz `estaduais2027`
(chance de cada posição por clube, nos 27 estados; São Paulo pelo Paulistão simulado). Área
2028, aba nova "Estaduais 2027": sem estado, o favorito de cada um; com estado, título, top 4,
a barra de posições (número ao passar o mouse) e a vaga de 2028 pelo estadual. O compor marca
em `estadual.novos` quem entra na lista de participantes sem ter jogado a 1ª divisão de 2026.

Limite: em estado com um clube da Série A contra o rival na Série B (Ceará: Fortaleza 91%;
Rio Grande do Sul), a diferença de série pesa muito e o favorito pode estar exagerado; a nota
foi ajustada em dez estados e um ano só de mudança de tabela.

### Série D de 2028: a fila do ranking na ordem do ranking (14/12, 21h11)

Perguntas do dono na aba Série D da área 2028: por que 0,6 vaga fica sem dono; poder abrir a
lista dos classificados duas vezes; e, na linha de corte do ranking, "qual a ordenação? Porque
não é classificar pelo ranking? Para os times que não ficam de fora é que já vão ser
classificados de outro modo e podemos ver isso? Podemos também clicar para expandir aqui?".

- A vaga "sem dono" é a do clube de fora da lista que ganha uma copa estadual sorteada (SC,
  RJ, RS, ES, SE e SP; 0,6 por temporada). O rótulo passou a dizer isso, com a conta por estado.
- Classificados duas vezes: botão para ver todos (eram só os 12 primeiros).
- A lista antiga ia pela chance total de Série D. A nova (`serieDVagas.filaRanking`) vai na
  ordem do ranking de 2028 (pontos médios) e diz, por clube, em quantas temporadas ele está nas
  Séries A a C, entra na Série D por outro caminho, entra pelo ranking ou fica fora (somam 100),
  com a linha de corte da temporada do meio entre as linhas. Abre nos 12 de cada lado do corte;
  um botão mostra a fila inteira.

### Série D de 2028: a vaga do clube de fora da lista é do estado (14/12, 22h)

Pergunta do dono: "As vagas sem dono parecem esquisitas agora que definimos esse novo conceito
do sorteio… elas tem dono e são estaduais não?". Têm. Desde o atalho, a copa estadual de 2027 é
sorteada entre os clubes do estado fora das Séries A a C e mais um que não está na lista; quando
ele ganha, a vaga é da federação, com dono sem nome.

- O motor separa os dois casos: `foraDaLista` (Série D 0,63; Copa do Brasil 1,4 por temporada)
  e `semDono`, que fica só para vaga que os dados não preenchem (0,01). Na Série D, a vaga do
  clube de fora da lista conta em "vagas dos estados" (64,0 = 63,4 com nome + 0,6 sem nome),
  com a linha "dessas, de um clube de fora da lista"; por estado, `estados[].foraD`.
- A copa sorteada passa a ter até doze colocados (eram quatro): quando o campeão e os seguintes
  já têm vaga, a da Copa do Brasil desce até alguém, em vez de sobrar (0,08 → 0).
- Textos da área 2028 (Série D, Copa do Brasil, detalhe do estado) trocam "sem dono" por "clube
  de fora da lista"; "sem dono nos dados" só aparece se houver.

### Série D de 2028: a fila do ranking ordenável, por caminho e com a faixa da linha de corte (14/12, 22h20)

Pedido do dono: "a fila do ranking não ficou possível de ordenar também pela chance de
classificação pelo ranking? E o outro é outro da D? Pode mostrar também o p10 e p90 da linha de
corte do ranking?".

- "Outro" era a Série D por outro caminho. Virou duas colunas sob "na Série D, pela vaga":
  Est. (vaga do estado, com quem cai da Série C) e 3ª f. (3ª fase da Série D de 2027 sem subir),
  ao lado de Rank. O motor publica `estado` e `fase3` em `filaRanking` (`outro` continua, a soma).
- Toda coluna ordena (o mesmo cabeçalho das outras tabelas). Ordenada fora da ordem do ranking,
  a tabela some com as linhas de corte e mostra os 24 primeiros.
- Três linhas de corte na fila: a da temporada do meio (915) e as de 1 em cada 10 temporadas
  acima (1.023) e abaixo (700). Sem "ver todos", a tabela vai de 8 clubes antes da alta a 8
  depois da baixa.
- Maior chance de entrar pelo ranking: Trem 54%, Altos 52%, Fluminense-PI 47%. Ninguém passa de
  55%, porque quem tem muitos pontos costuma entrar antes por outro caminho.

### Copas estaduais de 2027 na aba Estaduais 2027 (14/12, 22h50)

Pedido do dono: "Na aba de estaduais 2027 poderia mostrar as copas estaduais também não?".

- Visão geral: tabela das 13 copas sorteadas, com o que cada uma vale em 2028 (Série D, Copa
  do Brasil ou as duas), a chance de título de cada clube do sorteio e quando termina (datas das
  copas ainda a publicar). Toque leva ao estado.
- Estado: uma tabela por copa com todos os clubes do sorteio e o de fora da lista: título, e a
  chance de a vaga de 2028 vir pela copa (D 28, CB 28), ordenável. No detalhe do estado (aba
  Estados) segue a linha curta de antes.
- Motor: `copasEstaduais[]` ganha `vagas` ({D, CB}), `foraD`, `foraCB` e, por clube, `d` e `cb`
  (todos os clubes do sorteio, não só os seis primeiros). A da Copa do Brasil soma 100 por vaga;
  a da Série D soma menos (Copa Paulista 80, Copa Rio 72): quando o campeão já tem vaga, o lugar
  volta para a fila do estadual, como no molde de 2026.
- Copa Paulista: título 5,3% para cada um dos 18 e o de fora; a vaga da Série D pela copa vai de
  5,5% (Linense, sempre livre) a 1,6% (Portuguesa-SP e Primavera-SP, que quase sempre já entram
  pelo Paulistão).

### Quando terminam as copas estaduais de 2027 (14/12, 23h)

Pedido do dono: "Pode pesquisar um pouco melhor quando essas copas serão terminadas?".

- Nenhuma federação publicou a copa de 2027; a CBF só marca os estaduais (até 07/03). Vale a
  final de 2026 de cada uma, com fonte, em `encerramentoPrevisto.copasEm2026` (o `compor2027`
  aceita só copa do estado e data de 2026). A tela mostra "~dd/mm" e ordena as copas por ela.
- O "2º semestre" estava errado para duas: Copa Grão-Pará (07/03) e Copa Alagoas (01/04) correm
  junto com o estadual. As outras: Copa ES 01/07, Copa FGF 24/07, Copa do Governador 30/08, Copa
  Rio 26/09, Copa Paulista 17/10, Copa FMF 10/11, Copa Paraná 21/11, Copa SC 29/11, Taça Fares
  Lopes 05/12, Copa MS e Copa Paraíba 06/12.
- Roteiro (`docs/ESTADUAIS_2027.md`): as buscas de 08/03 e 05/04 passam a trazer as copas que
  já acabaram (Grão-Pará e Alagoas). As cinco de julho a outubro ficam sorteadas até a busca de
  07/12; uma busca em agosto e outra no fim de outubro tirariam o atraso (decisão do dono).
- O dono aprovou as duas buscas (14/12, 22h51): tarefas agendadas para 02/08/2027 (Copa ES e
  Copa FGF) e 25/10/2027 (Copa do Governador, Copa Rio e Copa Paulista), às 7h40, PR sem merge
  como as outras. A de 07/12 fica com as seis que acabam em novembro e dezembro.

### Carioca, Mineiro e Gaúcho jogo a jogo: o plano, e a ingestão diária dos estaduais (14/12, 22h32 a 23h)

Pedido do dono (22h32): "Plano para acrescentar campeonatos gaúcho, mineiro e carioca simulados
jogo a jogo, e atualizados automaticamente como o paulista"; e quais estaduais viriam depois. Às
22h38 perguntou se dava para ler os sites das federações (a sonda de 22h44, PR #36, diz que sim
em MG, RS, PR e SC; o RJ responde e ainda não mostra jogo; a FPF recusa a Action). Às 23h00
respondeu "Sim" a começar pela ingestão automática dos quatro estaduais.

**O plano apresentado (22h32), ainda sem aprovação do conjunto:** os três estaduais têm o mesmo
esqueleto em 2027 (12 clubes, dois grupos de seis jogando contra a outra chave, 6 rodadas,
quartas dentro do grupo, 1º×4º e 2º×3º). Muda só o mata-mata: o Carioca tem quartas em jogo único
com vantagem do empate, semis em ida e volta e final única; o Mineiro, tudo em ida e volta com
empate direto aos pênaltis; o Gaúcho, quartas em jogo único e semis e final em ida e volta. Cada
um tem um torneio dos eliminados nas quartas que dá vaga em 2028 (Taça Rio, Troféu Inconfidência,
Taça Farroupilha) e uma regra de queda própria. Passos: (1) ingestão; (2) um formato de grupos
cruzados com parâmetros no motor, com vantagem do empate em jogo único e o torneio dos
eliminados; (3) calibração antes de publicar, com a régua escrita antes (o que vale do Paulistão
fora de SP, desconto de cada grande, degrau "sem série nacional" por estado); (4) na visão de
2028, a classificação desses três sai da simulação, no lugar do atalho (que fica para os outros
23 estados e como reserva); (5) as três competições no grupo Estadual do app. Próximos, nesta
ordem: Paranaense (mesmo esqueleto, site da federação lê bem), Catarinense (formato novo de 10
clubes; tabela de 2027 ainda não saiu), Goiano e Pernambucano; Baiano e Cearense ficam no atalho.

**Passo 1, feito (PR deste ramo):**

- Leitores das fontes (`scripts/ingestao/leitores.mjs`): ESPN (`dates=AAAA`), FMF (página de
  jogos), FGF (uma página por fase), Wikipédia (matriz "sports results" e Footballbox). Cada um
  devolve a mesma forma; nomes como a fonte escreve.
- Nomes (`scripts/ingestao/nomes.mjs`): procura só entre os participantes da competição, por uma
  forma reduzida (sem acento, sigla de sociedade e UF) e por apelidos escritos à mão. Nome que não
  se reconhece não entra. Entram dois clubes que o repositório não conhecia: Americano e Passo
  Fundo (o Brasil de Pelotas é o Brasil-RS do repositório, da Série D de 2027: corrigido às 23h50,
  antes de entrar no app). O Minas do Sul (FMF) é o Itabirito do repositório.
- Junção (`scripts/ingestao/juntar.mjs`): mesmo par e data a até 3 dias; grava quando o mínimo de
  fontes tem o mesmo placar e nenhuma discorda (decisão 14). Pênaltis de uma fonte entram;
  pênaltis diferentes divergem.
- Fontes por competição (`scripts/ingestao/fontes.mjs`): A1 = ESPN + Wikipédia; A2 = Wikipédia
  só, mínimo 1 (**decisão do Claude, para o dono confirmar**: a ESPN não tem a A2 e a FPF recusa a
  Action; a página da A2 de 2027 ainda não existe, então hoje a A2 não tem leitura automática);
  Carioca = ESPN + Wikipédia (a Ferj entra quando mostrar um jogo); Mineiro = FMF + ESPN;
  Gaúcho = FGF + ESPN.
- Onde grava: A1 e A2 em `data/2027/resultados.json` (com `fontes` em cada jogo); Carioca,
  Mineiro e Gaúcho em `data/2027/estaduais_jogos.json`, fora de `resultados.json` até virarem
  competições do app (senão o início do sorteio da forma na visão de 2028 andaria com jogos que
  o motor ainda não usa). Jogo já guardado não é trocado: outra versão vira divergência.
- Tabelas de 2027 (`scripts/ingestao/tabelas.mjs`): Carioca (ESPN + Wikipédia), Mineiro (FMF +
  ESPN) e Gaúcho (ESPN) com 36 jogos, seis por clube. O Mineiro começa em **03/01** (North × URT).
  A tabela do A1 na ESPN bate com a do app nos 64 jogos, par e data.
- Porteiro: cobra também essas três tabelas e a agenda que a ingestão descobre (o mata-mata,
  quando marcado); jogo da agenda só se quita com o placar da mesma fase. Fecha a "pendência de
  ingestão" do mata-mata para os estaduais.
- Workflow "Ingestão diária" (`.github/workflows/ingestao.yml`): 05h17 de Brasília; sem jogo
  devendo, termina sem tocar em fonte; com jogo, lê, grava, guarda no main e dispara o
  "Publicar". Job vermelho quando há divergência ou jogo esperando a segunda fonte há mais de 2
  dias (o GitHub avisa o dono); `data/2027/ingestao.json` guarda a lista.

**Medido (`eval/fontes_estaduais_2026.mjs`, temporada 2026 inteira):** Carioca, ESPN e Wikipédia
batem nos 62 jogos; Gaúcho, ESPN e FGF batem nos 64; Paulistão A1, ESPN e Wikipédia batem em 65,
divergem em 1 (Velo Clube × Bragantino, 08/02: ESPN 1 a 1, Wikipédia 2 a 2; o certo é 1 a 1 —
a regra segurou o jogo) e 6 do mata-mata só a ESPN tinha. Mineiro: só a ESPN (a página de 2026 da
FMF não abriu pela Action). **Ensaio ao vivo pela Action (14/12, 23h15, ramo
`eval/ingestao-ensaio`):** todas as fontes leram e todos os nomes foram reconhecidos; só a página
da A2 de 2027 falta na Wikipédia.

**Copa do Brasil (23h24, "Sim" do dono ao leitor pela API da CBF):** a CBF é a fonte oficial e
única da copa (decisão 14), mínimo 1. Cada jogo lido é procurado na chave já sorteada no app (a
tabela da copa): o par dá os nomes (por igualdade, id da CBF de `NOMES`, `nomeNaCbf`, forma
reduzida ou apelido), a fase e a rodada; mando invertido é problema; jogo fora da chave (fase
ainda não sorteada no app) só é contado. Só entra placar de jogo de dia que já passou (a fonte pode
mostrar placar parcial de jogo em andamento), regra que vale para todas as fontes. Ensaio ao vivo
(14/12, 23h30): a API já lista a edição de 2027, ainda sem nenhum jogo; a FGF também ainda não
mostra os jogos do Gaúcho de 2027.

**Alarme geral (23h35):** além de divergência e de jogo à espera da segunda fonte, o job fica
vermelho quando um jogo de competição com leitor continua sem placar 2 dias depois da data (fonte
fora do ar ou vazia, nome não reconhecido). Competição sem leitor (Supercopa, Recopa, copas
continentais) só aparece no resumo.

**O que fica pendente:** Supercopa, Recopa e copas continentais ainda sem leitor na ingestão: o
porteiro vai cobrá-las e o resumo do job diz "sem leitor"; a chave de cada fase seguinte da Copa do
Brasil entra no app quando a CBF sortear (até lá o placar da fase fica "fora da chave"); a Ferj como
terceira fonte do Carioca (conferir em 13/01); medir em janeiro o atraso de cada fonte (a Wikipédia pode atrasar
um dia o Paulistão e o Carioca, que precisam dela como segunda fonte; um segundo horário de leitura
resolveria, mas muda a decisão 13 de um gatilho só); a A2.

### Carioca, Mineiro e Gaúcho no motor, no app e na visão de 2028 (14/12, 23h35, a 15/12)

Pedido do dono (23h35): "Sim" a "seguir para o passo 2, o formato de Carioca, Mineiro e Gaúcho no
motor, para eles aparecerem no app e entrarem na previsão de 2028". Feitos os passos 2 a 5 do plano
de 22h32 (ramo `estaduais/motor`, sobre o da ingestão).

**Os regulamentos (conferidos nos jogos de 2026 da ESPN e na imprensa):** o esqueleto é o do plano
(dois grupos de seis, cada clube contra os seis do outro grupo, quartas dentro do grupo, 1º × 4º e
2º × 3º). Dois pontos do plano estavam errados e foram corrigidos pelos jogos: no Carioca as
quartas em jogo único **não** têm vantagem do empate (Vasco × Volta Redonda de 2026 foi aos
pênaltis), e no Gaúcho as semifinais são pela campanha somada da 1ª fase e das quartas (1ª × 4ª,
2ª × 3ª: Inter × Ypiranga e Juventude × Grêmio em 2026), não dentro do grupo.
- Carioca (regulamento de 2026; a Ferj confirmou a final única em 07/03/2027): quartas em jogo
  único na casa da melhor campanha; semifinais em ida e volta entre os dois do mesmo grupo; final
  no Maracanã, simulada em campo neutro. Taça Rio com os eliminados nas quartas (semifinais em ida e
  volta entre os do mesmo grupo, final única). Grupo X com os 5º e 6º de cada grupo, turno e
  returno; cai o último (a repescagem com a A2 não é simulada).
- Mineiro (formato novo de 2027, pela imprensa; o regulamento não saiu): tudo em ida e volta, com a
  volta na casa da melhor campanha; semifinais pela campanha (como em 2026, premissa); Troféu
  Inconfidência com os eliminados nas quartas; caem os dois de pior campanha entre os que não
  passam às quartas. Grupos: A com Atlético-MG, Pouso Alegre, North, Tombense, Betim e Villa
  Nova; B com Cruzeiro, América-MG, URT, Uberlândia, Itabirito e Democrata SL.
- Gaúcho (regulamento de 2026): quartas em jogo único; semifinais e final em ida e volta pela
  campanha; Taça Farroupilha com os eliminados nas quartas (campeão = 5º, vaga na Copa do Brasil);
  quadrangular do 9º ao 12º em turno e returno, caem dois.
- Classificação geral (a que faz as vagas de 2028), como as federações publicaram a de 2026:
  campeão, vice, semifinalistas pela campanha de todos os jogos; campeão e vice da copa dos
  eliminados e os semifinalistas dela pela campanha; depois o grupo da queda (ou a campanha, no
  Mineiro). Conferida nas três ordens de 2026 de `base_2028.json` (por exemplo, o Caxias à frente
  do São José no Gaúcho só pela Taça Farroupilha).

**Motor (`engine/competicoes.mjs`, formato `gruposCruzados`):** um formato com parâmetros
(`fases`: quartas, semis, chaveSemis, final com 'neutro', consolacao, queda), os grupos e a tabela
da 1ª fase vindos de `estaduais_jogos.json` pelo `compor2027.mjs` (os participantes na ordem dos
grupos; cada jogo tem de ser entre os grupos). As fases têm os nomes que a ingestão dá
('quartas', 'semis', 'final', 'taca-rio-semis', 'inconfidencia-final', 'rebaixamento'), para o
placar real de cada fase entrar no confronto; jogo de fase que o formato não tem não entra (vai
para os problemas da ingestão, em vez de derrubar a projeção). Sem drift depois da 1ª fase, como
no Paulistão. O Brasil de Pelotas das fontes é o **Brasil-RS** do repositório.

**Calibração (`eval/estaduais_rj_mg_rs.mjs`; régua escrita no cabeçalho às 23h50, antes de rodar):**
os três estaduais de 2022 a 2026 da ESPN (1.052 jogos com placar: `data/estaduais/`, montados por
`eval/dados/montar_estaduais.mjs` das respostas guardadas no ramo `eval/estaduais-historico`),
num replay com as Séries, a Copa do Brasil e o Paulistão, com a força de partida no ar. Base E0: o
que vale do Paulistão levado aos três (gols, mando e desconto da Série A ajustados nos anos de
treino). Cada candidata contra a última adotada, pela R1, nos jogos dos três estaduais:

| Candidata | 2022–25 (IC 95%) | Anos | 2026 | Calibração | Decisão |
|---|---|---|---|---|---|
| E1: gols e mando de cada estado | −0,0033 [−0,0067; +0,0001] | 2/4 | −0,0020 | 4,57 → 3,69 pp | não entra |
| E2: desconto da Série A ajustado nos três | +0,0001 [−0,0017; +0,0019] | 2/4 | −0,0002 | 4,57 → 3,99 pp | não entra |
| E3: degrau do clube sem série, por estado | **−0,0118 [−0,0200; −0,0033]** | 4/4 | −0,0137 | 4,57 → 2,38 pp | **entra** |
| E4: desconto de cada grande (sobre E3) | +0,0041 [−0,0004; +0,0088] | 0/4 | +0,0002 | 2,38 → 2,47 pp | não entra |

Por estado, E3 × E0: Rio −0,0139 (passa sozinho), Minas −0,0130 [−0,0329; +0,0056] (3 de 4 anos) e
Rio Grande do Sul −0,0086 [−0,0180; +0,0008] (4 de 4). Nos jogos nacionais dos clubes dos três
(informativo, não decide): −0,0009 [−0,0018; −0,0000] em 2022–25 e +0,0005 [−0,0007; +0,0017] em 2026.
**No ar:** gols, mando e desconto do Paulistão (2,23 gols, 56,3% do mandante, −0,20) nos três; o
clube sem série nacional do estado com um degrau na força de partida, ajustado em 2022–2026: Rio
+0,278 ± 0,050, Minas +0,342 ± 0,054, Rio Grande do Sul +0,191 ± 0,055 (`parametros.json`,
`estadual.semSerie`, pelo `eval/consolidado.mjs`; `engine/forca.mjs` o aplica em todo jogo do
clube, como o degrau paulista). Para o registro, os números livres: desconto comum −0,272 ± 0,034
(E2) e −0,175 ± 0,036 (E3 livre); gols por estado 2,16 (RJ), 2,21 (MG) e 2,04 (RS).

**App:** as três competições no grupo Estadual, com quartas, semifinal, final, título, a copa dos
eliminados (com o nome de cada estado) e queda; a coluna "Vaga D" de 2028, como no A1; o
"Como funciona" escrito a partir do formato; a temporada sorteada mostra os grupos, o mata-mata, a
copa dos eliminados e o grupo da queda.

**Visão de 2028 (`engine/ano2028.mjs`):** Rio, Minas e Rio Grande do Sul saem do atalho: a
classificação geral de cada temporada simulada faz a fila da Série D (pelo molde de 2026, com a
Copa Rio e a Copa FGF ainda sorteadas) e as vagas da Copa do Brasil, como o Paulistão. O atalho
fica para os outros 23 estados. As três competições entram no sorteio único da forma. O
`compor2027.mjs` recusa resultado escrito à mão em `estaduais_2027.json` para esses três estados
(lá ficam só as copas); o resultado entra pelos placares.

**Ingestão:** Carioca, Mineiro e Gaúcho passam a gravar em `resultados.json`, com os participantes
de `competicoes.json`; `estaduais_jogos.json` fica com a tabela lida das fontes (de onde sai a do
app) e a agenda do mata-mata.

**Primeira projeção (20 mil temporadas):** Carioca: Flamengo 38,5%, Botafogo 22,6%, Fluminense
18,2%, Vasco 12,9%. Mineiro: Cruzeiro 36,0%, Atlético-MG 31,6%, América-MG e Uberlândia 8,5%.
Gaúcho: Internacional 34,4%, Grêmio 24,2%, Juventude 16,7%. Queda mais provável: Bangu e
Boavista (16%), North (32%), Novo Hamburgo (32%).

**Premissas abertas, para o dono:** regulamentos de 2027 do Carioca e do Gaúcho (os de 2026 valem
até saírem); a chave das semifinais do Mineiro (campanha, como em 2026); a final do Carioca como
campo neutro; o desconto do Paulistão (−0,20) nos três, que depende da confirmação já pendente.

### O grande com reservas no começo do estadual (15/12, 7h31 a 8h)

Pergunta do dono: "Você chegou a rodar em anos anteriores a temporada inteira? [...] os times
principais de alguns estados jogam com time reserva em parte do campeonato (ex. Flamengo esse ano).
Assim talvez um pênalti temporário aos times da série A pode fazer mais sentido do que um bônus para
os times sem divisão. Pode simular isso?" Até aqui, não: o estudo de 14/12 media jogo a jogo, com a
força atualizada, e o desconto da Série A só constante. Estudo em `eval/estaduais_reservas.mjs`
(régua no cabeçalho, escrita às 7h50, antes de rodar; saída em `eval/out/estaduais_reservas.txt`).
Desconto da Série A em duas partes: as três primeiras semanas do estadual (21 dias, fixados antes)
e o resto.

| Candidata | Contra | 2022–25 (IC 95%) | Anos | Decisão |
|---|---|---|---|---|
| P1: E3 + desconto em duas partes | E3 | −0,0013 [−0,0038; +0,0012] | 4/4 | não entra (IC passa do zero; calibração 2,38 → 2,77 pp) |
| P2: desconto em duas partes, sem o degrau | E3 | +0,0102 [+0,0018; +0,0186] | 0/4 | não entra (pior) |
| P2 | E0 | −0,0016 [−0,0048; +0,0016] | 3/4 | (informado) |

**Fica E3.** A troca proposta perde com folga: o degrau não está cobrindo o reserva do grande.
Visto de 1º de janeiro (força de partida, sem atualizar), sem o degrau o clube sem série faz +0,23
ponto por jogo a mais que o esperado na 1ª fase e o da Série D (e B, C) −0,17: a diferença é entre
o sem série e o da Série D, não com o grande. Erro por clube nos pontos da 1ª fase: 4,51 (E0), 4,17
(E3), 4,15 (P1), 4,52 (P2) em 2022–25.

O efeito do reserva existe nos números, sem ganho que a régua aceite: ajustado em 2022–2026, o
desconto do grande é −0,272 ± 0,048 nas três primeiras semanas e −0,093 ± 0,047 depois (o −0,20
constante fica no meio; o degrau quase não muda, +0,280, +0,346, +0,194). Depois da régua,
informado: o ganho de P1 aparece em todos os recortes (mata-mata −0,0034, Série A no começo
−0,0011, Série A no resto −0,0042), sempre com o IC passando do zero. Para o título, é o desconto
do fim que pesa: com −0,093 em todos os jogos (o teto do efeito), Flamengo 39 → 42%, Cruzeiro 37 →
42%, Atlético-MG 31 → 36%, Grêmio 24 → 30% (Botafogo e Internacional, da Série B de 2027, não
levam desconto e caem). **Decisão do dono, pendente:** ficar com a régua (E3, −0,20 constante) ou
adotar P1 por decisão (o desconto por data no motor, para os três; o Paulistão pediria o mesmo
teste).

**Parte 2 (7h43 a 8h10).** Dono: "O desconto só nas primeiras semanas não passa? Tvz valendo para
times grandes independente se são da série a (e não valendo para times pequenos ex Mirassol mesmo
que sejam)". Régua escrita às 7h55, antes de rodar, com os grandes fixados antes de olhar
(Flamengo, Fluminense, Vasco, Botafogo, Atlético-MG, Cruzeiro, Grêmio, Internacional, em qualquer
série); cada uma contra E3:

| Candidata | 2022–25 (IC 95%) | Anos | 2026 | Desconto no começo (2022–26) |
|---|---|---|---|---|
| Q1: Série A, só nas três primeiras semanas | −0,0007 [−0,0051; +0,0038] | 2/4 | −0,0045 | −0,264 ± 0,048 |
| Q2: grandes, só nas três primeiras semanas | +0,0021 [−0,0032; +0,0073] | 2/4 | −0,0039 | −0,245 ± 0,048 |
| Q3: grandes, começo e resto | +0,0022 [−0,0027; +0,0070] | 2/4 | −0,0038 | −0,248 (resto −0,040) |

**Nenhuma passa; fica E3.** O desconto do começo sai sempre perto de −0,25, qualquer que seja a
definição, mas não vira acerto fora da amostra. "Grande" vai pior que "Série A": em 2022, com
Vasco, Cruzeiro e Grêmio na Série B, a lista dos grandes perde 0,014 (eles jogaram o estadual a
sério). Nesses três estados o pequeno da Série A é pouco (América-MG, Juventude); o caso do
Mirassol é do Paulistão, que não foi testado aqui. São cinco candidatas contra o mesmo E3, nenhuma
passou.

**Parte 3, o Paulistão (7h51 a 8h20).** Dono: "Inclua o Paulista nesses testes. Qual a regra dele
hoje?" Hoje: 2,23 gols por jogo, 56,3% do mandante, desconto de −0,20 para todo clube da Série A
do ano no A1 inteiro (Mirassol e Bragantino inclusive) e o degrau paulista (C +0,098, D +0,288,
sem série +0,462). Régua escrita às 8h05, antes de rodar: o desconto reajustado no A1 dos anos de
treino; começo = as seis primeiras rodadas (as datas do Paulistão no estudo são aproximadas);
grandes = Corinthians, Palmeiras, São Paulo e Santos, em qualquer série. Cada uma contra o que
está no ar, nos jogos do A1:

| Candidata | 2022–25 (IC 95%) | Anos | Desconto (2022–26) |
|---|---|---|---|
| S1: Série A, começo e resto | +0,0015 [−0,0023; +0,0054] | 1/4 | −0,265 e −0,141 |
| S2: Série A, só no começo | +0,0066 [−0,0026; +0,0162] | 1/4 | −0,265 |
| S3: grandes, só no começo | +0,0080 [−0,0015; +0,0184] | 1/4 | −0,251 |
| S4: grandes, começo e resto | +0,0069 [−0,0009; +0,0154] | 1/4 | −0,251 e −0,081 |

**Nenhuma passa; fica o −0,20 constante para toda a Série A.** As quatro pioram na média. No
Paulistão o desconto do começo é pouco maior que o do resto (−0,27 e −0,14, diferença dentro do
erro). E a ideia do Mirassol vai ao contrário: visto de 1º de janeiro, com o desconto de hoje, o
pequeno da Série A faz 0,08 ponto por jogo a menos que o esperado e o grande 0,07 a mais; tirando o
desconto do pequeno (S3), ele passa a fazer 0,40 a menos. É ele quem mais rende abaixo do nível de
Série A no Paulistão (76 jogos, Bragantino e Mirassol). Com as três partes, são nove candidatas;
nenhuma passou.

### Princípio: entre dois modelos parecidos, o mais simples (15/12, 8h01 a 8h30)

Dono: "uma coisa que me incomoda e deveria ser um dos nossos princípios é tentar ter regras
relativamente estáveis — entre dois modelos parecidos deveríamos usar o mais simples, ou com menos
parâmetros, para não overindex ao passado. Por exemplo — será que Paulista precisa de bônus
diferentes para série b e c, ou série d e sem série? E será que o bônus para essas séries precisa
ser diferente entre estadual". **Princípio registrado:** parâmetro a mais só fica se o modelo com
ele passar pela R1 contra o modelo sem ele; na dúvida, o mais simples.

Estudo em `eval/estaduais_simples.mjs` (saída em `eval/out/estaduais_simples.txt`). O degrau
paulista (03/12, ajustado junto com as séries) e o do estadual (14/12) refeitos do mesmo jeito,
nos jogos dos quatro estaduais de 2022 a 2026 (Paulistão A1 e A2, Carioca, Mineiro, Gaúcho: 2.236
jogos), com a força de partida do fechamento sem o degrau paulista; o refeito reproduz o que está
no ar (SP: C +0,090, D +0,320, sem série +0,473; os três como em 14/12), e o que está no ar empata
com ele (−0,0001). Duas escadas, cada uma com a régua escrita antes de rodar; cada degrau entra se
passar pela R1 contra o último que entrou, nos jogos dos quatro estaduais.

Parte 1 (8h15): nenhum bônus → um bônus para todo clube abaixo da A (não entra, +0,0005) → B com
C e D com sem série, comuns (entra, −0,0047) → o de D e sem série por estado (não entra, +0,0001)
→ a forma de hoje, seis números (entra, −0,0046 [−0,0087; −0,0005], 4/4). Juntar D com sem série
era a simplificação errada.

Parte 2 (8h25, depois da parte 1, para achar o que da forma de hoje faz a diferença; bônus por
divisão igual nos quatro estados):

| Degrau | Contra | 2022–25 (IC 95%) | Anos | Entra? |
|---|---|---|---|---|
| D3: só o sem série, um número para os quatro | nenhum bônus | −0,0078 [−0,0128; −0,0027] | 4/4 | sim |
| D2: D e sem série, cada um o seu | D3 | −0,0013 [−0,0026; +0,0001] | 2/4 | não |
| D1: C, D e sem série | D3 | −0,0015 [−0,0030; +0,0001] | 3/4 | não |
| Forma de hoje (seis números) | D3 | −0,0015 [−0,0038; +0,0009] | 3/4 | não |

**Pelo princípio, fica D3:** o clube sem série nacional dos quatro estados leva +0,301 ± 0,024 na
força de partida; o da Série D (e B, C) nada além do degrau nacional e do estado. As respostas às
duas perguntas: o bônus não precisa ser diferente por divisão além de "sem série" (D, se separado,
sai +0,14; C sai zero), nem diferente entre os estados (os seis números de hoje não ganham do um).
Ressalva: no Paulistão sozinho, separar D e C ainda passa (D1 × D3 só em SP: −0,0020 [−0,0039;
−0,0001]); nos quatro juntos, não. **Pendente do dono:** trocar o que está no ar (degrau paulista
C, D, sem série e o do estadual por estado) por D3, o que muda o Paulistão no ar (o clube da Série
D de SP perde +0,29; o sem série de SP vai de +0,46 a +0,30; RS de +0,19 a +0,30).

Parte 3 (dono, 8h11: "Mas o pênalti para série A ficou?"; régua das 8h20, antes de rodar): em
todos os modelos acima o desconto da Série A ficou o do fechamento (−0,20), igual nos quatro; pelo
princípio ele também tem de se provar ao lado do bônus único. Bônus e desconto ajustados juntos nos
quatro estaduais contra só o bônus: −0,0049 [−0,0085; −0,0014], 4/4 anos, calibração 3,37 → 2,49 pp:
**o desconto fica.** Ajustado junto, sai −0,230 ± 0,027 (bônus +0,294); com o −0,20 do fechamento
fixo o ganho é o mesmo (−0,0049), então fica o −0,20 que já está no ar (regra estável). A regra dos
estaduais pelo princípio: **dois números para os quatro**, desconto de −0,20 para o clube da Série
A e +0,30 para o clube sem série nacional.

Parte 4 (dono, 8h14: "você testou também se tem algum ganho significativo de diferenciar por
estado? Ex ter o bônus da série d para o paulista"; régua das 8h20, antes de rodar), sobre a regra
de dois números:

| Candidata | 2022–25 (IC 95%) | Anos | Número (2022–26) | Entra? |
|---|---|---|---|---|
| X1: bônus da Série D só em SP | −0,0017 [−0,0035; +0,0000] | 2/4 | +0,252 ± 0,043 | não |
| X2: bônus do sem série por estado (4 no lugar de 1) | +0,0006 [−0,0004; +0,0017] | 0/4 | SP +0,35, RJ +0,28, MG +0,34, RS +0,19 | não |

**Nenhuma passa; fica a regra de dois números.** A Série D de SP é a que mais chega perto: no
ajuste o número é claro (+0,25), mas o ganho fora da amostra vem quase todo de 2022 (−0,0072) e
piora em 2023; mesmo só no Paulistão o IC passa do zero (−0,0032 [−0,0067; +0,0001]). Diferenças
entre estados no sem série não ganham nada. Com as partes 1 a 4, foram onze comparações nesta
manhã.

Parte 5 (dono, 8h17: "O rank médio dos times sem séries não vai passar os da série d assim
certo?"; régua das 8h25, antes de rodar). Vai, por pouco: com +0,30 e o degrau nacional entre D e
sem série de 0,258, o sem série médio fica 0,03 a 0,06 acima do Série D médio nos quatro estados
(no Paulistão, o Série D, hoje 0,07 acima do sem série, ficaria 0,06 abaixo; no Rio e em Minas isso
já acontece hoje, com o degrau de 14/12). Candidata sem número próprio, Z: no estadual, o clube sem
série vale o mesmo que o da Série D (o bônus é a distância nacional, +0,258, sem ajuste). D3 contra
Z: +0,0001 [−0,0008; +0,0011], 1/4 anos, calibração 2,29 → 2,42 pp: o número ajustado não ganha
nada. **Pelo princípio, fica Z.** A regra dos estaduais: um número só ajustado, o desconto de −0,20
do clube da Série A; o clube sem série nacional dos estados simulados (SP, RJ, MG, RS) vale como o
da Série D, em todo jogo dele. **Pendente do dono:** aplicar no ar (troca o degrau paulista e o do
estadual de 14/12).

Parte 6 (dono, 8h21: "Será que o princípio não deveria ser mais amplo? Tem algum lugar que
simulamos que sem série performam pior que a série d? No paulista a2?"; régua das 8h35, antes de
rodar). Hoje, sim: no Paulistão A1 e A2 o sem série médio fica abaixo do Série D (−0,62 × −0,55,
pelo degrau paulista), no Gaúcho também (−0,82 × −0,76), e fora dos estaduais simulados o degrau
nacional deixa o sem série 0,258 abaixo do Série D (a Copa do Brasil de 2027 tem 14 sem série, de 13
estados). Esse degrau nacional sai de poucos jogos: 64 de Copa do Brasil com clube sem série em
2022–2026. Candidata W, o princípio amplo: o sem série com o degrau da Série D em todo lugar (um
número a menos no fechamento; a Série D sai −0,849 no lugar de −0,823). Z (o sem série separado no
nacional) contra W, nos jogos nacionais com clube sem série: −0,0046 [−0,0614; +0,0516], n = 47
em 2022–25; nos nacionais todos −0,0002 e nos quatro estaduais −0,0006, os dois com o IC passando
do zero. **Pelo princípio, fica W:** o clube sem série vale como o da Série D em todo lugar; nos
estaduais, só o desconto de −0,20 do clube da Série A. **Pendente do dono:** aplicar no ar (muda o
fechamento: o degrau do sem série, o paulista e o do estadual de 14/12 saem; a projeção de todas as
competições muda um pouco).

Parte 7 (dono, 8h25: "Vale retestar se não deveria ter um bônus para (série d + sem série) nos
estaduais que estavamos analisando?"; régua das 8h30, antes de rodar). Sobre W, um bônus só para o
clube da Série D e o sem série dos quatro estados: −0,0016 [−0,0034; +0,0002], 2/4 anos (o ganho é
quase todo de 2022, −0,0076; 2023 piora), calibração 2,62 → 1,99 pp; nos jogos nacionais desses
clubes piora (+0,0012, calibração 0,51 → 1,33 pp). No ajuste o número é claro (+0,148 ± 0,022), mas
não se repete fora da amostra. **Não entra; fica W.** O mesmo desenho já tinha aparecido na Série D
de SP (parte 4): ganho concentrado em 2022.

**Conferência antes de aplicar (8h40): W não vai ao ar.** O dono aprovou aplicar ("Ótimo", 8h29).
Antes, W contra o que está no ar onde o degrau paulista também age e as partes 1 a 7 não mediram:
os jogos nacionais dos clubes paulistas de C, D e sem série. Na Série C, W piora com o IC acima de
zero: +0,0079 [+0,0011; +0,0149], n = 211, pior em 3 de 4 anos, calibração 1,37 → 2,25 pp (o
paulista da Série C rende acima da média da série também fora do Paulistão). Nos quatro
estaduais, contra o no ar, W também vai pior, sem fechar o IC: +0,0021 [−0,0004; +0,0046]. **Fica
o que está no ar** (degrau paulista C, D, sem série; o do estadual de 14/12; o sem série nacional
separado). O erro de método: o bônus vale em todo jogo do clube, mas as escadas das 8h15 a 8h30
foram medidas e ajustadas só nos estaduais. **Correção do princípio:** um parâmetro se mede em
todos os jogos em que ele age; a escada refeita assim (estaduais e jogos nacionais dos clubes
afetados, o bônus ajustado nos dois) fica como próximo passo, se o dono quiser.

### Ajustes: a subaba Forças (15/12, 8h29)

Pedido do dono: "Na aba ajustes acho que poderíamos ter uma subaba com — visão de rank de cada time
simulado, com filtro por serie, estado, país — antes da temporada começar, e durante a temporada;
uma explicação simples de todos os critérios sendo utilizados para definir os ranks pre começo da
temporada". Feito: Ajustes ganha as subabas Preferências (o que já havia) e Forças. Forças: o
ranking dos 264 clubes simulados (os brasileiros das competições de 2027 e os estrangeiros das
copas), antes da temporada (a força de partida) ou agora (ataque e defesa depois dos jogos de 2027
com placar, na mesma escala: a média dos dois), com filtro por série, estado e país, a posição
geral e, tocando no clube, as peças da força. Abaixo, "Como a força de partida é montada", com os
números tirados de `parametros.json` (mudam sozinhos quando o fechamento muda). Os dados já vinham
na projeção publicada (`forca`); nada novo no motor.

### A simplificação refeita do jeito certo (15/12, 8h39–8h52)

Dono (8h39): "Quero que recalcule a simplificação do jeito certo então". `eval/estaduais_simples2.mjs`
(régua escrita antes de rodar, no cabeçalho). Cada modelo é um ajuste conjunto como o do fechamento
(Séries A a D, Copa do Brasil, Paulistão A1 e A2 e, desde aqui, Carioca, Mineiro e Gaúcho, os
quatro com o contexto do Paulistão), e o bônus de cada grupo (estado e divisão) é uma coluna que
vale em todo jogo do clube. Escada do mais simples para cima, cada degrau pela R1 contra o anterior.
`eval/lib/sementes.mjs` ganhou as colunas de bônus (`v.bonus`), o sem série no degrau da D
(`v.nEqD`) e `opt.lam`; o fechamento e os estudos anteriores dão o mesmo resultado de antes.

- Base **W**: o sem série com o degrau da Série D em todo lugar, sem bônus de estado nem de
  divisão. O sem série com degrau próprio não passa (+0,0002 [−0,0015; +0,0020]).
- Bônus comum aos quatro estados: sem série +0,0004, Série D −0,0003, Série C −0,0009 (3 de 4
  anos, IC até +0,0006). Nenhum passa.
- Estado a estado: SP Série C −0,0038 [−0,0098; +0,0022] (4 de 4 anos), SP Série D −0,0028
  [−0,0064; +0,0007], SP sem série −0,0001, sem série por estado +0,0011. Nenhum passa. O mais
  perto é a Série C de SP, a que tinha derrubado o W da manhã.
- **Conferência:** o modelo no ar contra W, nos jogos de todo clube abaixo da A dos quatro estados
  e de todo sem série: −0,0003 [−0,0016; +0,0010], 2 de 4 anos. A forma de hoje refeita no mesmo
  ajuste: −0,0005 [−0,0019; +0,0009]. Nenhum passa; W passa pela conferência. Nos jogos nacionais
  dos paulistas da Série C, o que antes era +0,0079 com o IC acima de zero agora é −0,0036
  [−0,0103; +0,0032]: o erro da manhã era o ajuste só nos estaduais.
- **Passo 5, o desconto da Série A nos estaduais** (acrescentado às 8h46, antes de rodar; pelo
  mesmo princípio): W contra W sem o desconto, nos jogos de estadual com clube da A: −0,0024
  [−0,0049; +0,00005], 4 de 4 anos, 2026 −0,0021, calibração 3,00 → 1,94 pp. **Falha (a) por um
  fio.** Sem o desconto, o ajuste baixa o degrau de todas as divisões (B −0,42 → −0,30, C −0,45 →
  −0,33, D −0,84 → −0,73): o desconto age também nos jogos nacionais.
- Verificação (`eval/estaduais_simples2_todos.mjs`): todas as comparações medidas em todos os jogos.
  Nada muda de lado: nenhum bônus passa; no ar × W +0,0003 [−0,0004; +0,0010] (a favor de W; só
  nos nacionais +0,0006 [−0,0001; +0,0013]); o desconto −0,0004 [−0,0007; +0,0000], de novo um fio.

Números de W (2022–2026): degrau B −0,421, C −0,446, D −0,841 (sem série igual à D); estado
(metade) SP +0,129, RJ +0,086, MG +0,050, RS +0,064; desconto −0,169. Contra o no ar, a força de
partida mudaria: SP Série C −0,07, SP Série D −0,18, SP sem série −0,09, MG sem série −0,10, RJ sem
série −0,03, RS sem série +0,04, RJ/MG/RS Série C +0,03, sem série de outros estados +0,24 (o
degrau do sem série passa a ser o da D); Série B igual.

**Nada foi ao ar nesse passo.** Aplicar W troca o degrau paulista, o do estadual de 14/12 e o
degrau próprio do sem série por um degrau só e o efeito do estado também para SP. Decisões do dono:
(1) aplicar W; (2) o desconto: pela régua sai, por um fio; ficar com ele seria premissa rotulada.
Decididas às 8h56: W no ar, desconto como premissa (seção seguinte).

### W no ar, com o desconto como premissa (15/12, 8h56)

Dono (8h56): "Quero subir a W e manter o desconto como premissa. Só antes de fazer isso - o
desnível entre os estados na série d se mantém?"

**O desnível se mantém.** Verificação `eval/estaduais_simples2_estado.mjs` (régua escrita antes,
8h58): W contra W sem o efeito do estado. Nos jogos de clube da Série D ou sem série (onde ele age)
passa: −0,0018 [−0,0036; −0,0000], 3 de 4 anos, 2026 −0,0053 [−0,0090; −0,0015]; todo o ganho vem
dos jogos nacionais (−0,0013 [−0,0023; −0,0003], passa); nos estaduais vai ao contrário, sem
fechar o IC (+0,0008). Em todos os jogos falha (a) por um fio (−0,0008 [−0,0016; +0,0000]). Pela
régua, um sim e um não: o dono decide; fica, como o dono pediu W (que tem o estado). A ordem dos
estados na Série D quase não muda: DF passa SP no topo (SP perde o degrau paulista), RJ e ES trocam;
o resto igual. Amplitude de 0,66 para 0,57 (o que sai é o degrau paulista), desvio entre estados
de 0,136 para 0,128.

**O que foi ao ar** (`eval/consolidado.mjs` tira os parâmetros de 2027 do ajuste W; as linhas R1 do
fechamento de 14/12 ficam impressas para o registro):
- Força de partida: degrau B −0,421, C −0,446, D −0,841, sem série = D; estado (Série D e sem
  série, metade) também para SP (+0,129); saem o degrau paulista (C +0,098, D +0,288, sem série
  +0,462) e o do estadual de 14/12 (RJ +0,278, MG +0,342, RS +0,191). As outras peças saem do mesmo
  ajuste: memória 0,147, Flamengo e Palmeiras +0,225, promovido −0,096, G12 +0,243.
- Os cinco estaduais (A1, A2, Carioca, Mineiro, Gaúcho): 2,22 gols, mandante 56,4% (de 2,23 e
  56,3%); desconto do clube da Série A −0,169 (de −0,20), **premissa rotulada do dono**: na régua
  falhou por um fio; o número é o do ajuste.
- `engine/forca.mjs` sem as peças "degrau paulista" e "degrau do estadual"; texto da subaba Forças;
  premissas dos três estaduais em `definicoes.json`; testes (180, todos passam).

Efeito na projeção: no A1, os paulistas da Série D caem pela metade nas quartas (Portuguesa 27 →
13%, Primavera 24 → 13%, Capivariano 24 → 14%), Guarani 42 → 34%; títulos quase iguais (Palmeiras
32%, Bragantino 11%, Mirassol 10%). No A2, Inter de Limeira (Série B) 9,5 → 14,7% de título; os da
Série D perdem uns 10 pontos de classificação. Carioca: Flamengo 39%, Botafogo 23 → 21%. Mineiro:
Cruzeiro 36 → 39%, Atlético-MG 32 → 33%. Gaúcho: Internacional 34 → 32%, Grêmio 25%, Juventude 17
→ 19%. Na Série D, os paulistas perdem ~11 pontos de avançar (Velo Clube 82 → 71%) e os
cariocas ganham ~11 (Bangu 52 → 64%). Série A: o Flamengo 34,6 → 34,1% de título.

### O bônus da Série D e do sem série só nos estaduais, refeito (15/12, 9h26)

Dono (9h25): "Mas com isso o bônus de série d e sem série nos estaduais foi recalculado?" Não tinha
sido: em W não há bônus só dos estaduais; os testados de manhã valiam em todo jogo do clube, e o da
parte 7 (+0,148) era do método errado. `eval/estaduais_simples2_bonus_est.mjs` (régua escrita antes):
W mais um bônus para Série D e sem série que vale só dentro dos quatro estaduais (como o desconto
da Série A), ajustado junto com tudo. Nos jogos de estadual com clube da D ou sem série: −0,0003
[−0,0011; +0,0004], 2 de 4 anos; em todos os jogos: +0,0001. **Não entra.** O número sai +0,111 ±
0,062 e toma o lugar de parte do desconto (−0,169 → −0,132) e do degrau da D (−0,841 → −0,880): a
diferença do estadual já está no desconto da Série A. Nada muda no ar.

### Os pequenos paulistas nas quartas, vistos da pré-temporada (15/12, 9h41–9h55)

Dono (9h41): "explicar um pouco melhor porque a chance de times como a Portuguesa qualificarem cai?
No último torneio passaram. A expectativa de times da d ou abaixo nas quartas do paulista fica
adequada nessa calibração?"

**Com W, não fica.** `eval/paulistas_quartas.mjs` (régua escrita antes): cada A1 de 2022–2026
sorteado 20 mil vezes com a previsão de pré-temporada (força de 1º de janeiro, modelo ajustado sem
o ano), regulamento do ano. Clubes da Série D ou sem série nas quartas, somados: **7 reais**; W
espera 3,6 (90%: 1 a 6), fora; o modelo de antes (degrau paulista) espera 5,5 (3 a 9). Pontos por
jogo desses clubes na 1ª fase: reais 1,05; W 0,93; antes 1,03.

Por que as réguas da manhã não pegaram: mediram com a força que se atualiza a cada jogo; num torneio
de 8 a 12 rodadas o replay corrige a força de partida no caminho, e o erro dela some. A projeção
publicada agora é a de pré-temporada. Por que W erra: o ajuste dá ao estado de SP +0,259 ± 0,071
(Série D e sem série), e a força usa a metade (+0,129); a metade foi escolhida para a Série D
nacional (03/12) e lá continua certa (com o estado inteiro em todo lugar, os nacionais pioram:
+0,0036 [+0,0014; +0,0059]).

Candidatas (régua escrita antes de cada rodada; `eval/paulistas_quartas_candidatas.mjs`,
`eval/paulistas_intensidade.mjs`):
- Bônus só nos estaduais, comum aos 4 (B4) ou só SP (BSP): não passam na pré-temporada (−0,0005,
  −0,0003); quartas no limite (4,0 e 4,1 esperados, 90% até 7).
- SP inteiro em todo lugar (I): Paulistão melhora, nacionais pioram sem fechar o IC (+0,0032).
- **IE4: o efeito do estado entra inteiro dentro do estadual e pela metade no nacional** (os quatro
  estados; IE só SP dá o mesmo no Paulistão). Sem número novo: é o do ajuste. Pré-temporada nos
  jogos onde age −0,0013 [−0,0029; +0,0004], 3 de 4 anos; só Paulistão −0,0023 [−0,0061; +0,0018],
  calibração 4,29 → 2,89 pp; nacionais iguais; quartas 5,4 esperados (3 a 8), Brier 0,2182 (W
  0,2324, antes 0,2202). Não passa na R1 (falha a); deixa as quartas adequadas. Pela régua, vai ao
  dono.

Portuguesa nas quartas (W / antes / IE4): 2024 17 / 20 / 25% (passou), 2025 7 / 16 / 12%, 2026
14 / 26 / 21% (passou). Em 2027 o A1 tem 7 clubes da Série A para 8 vagas. Nada mudou no ar.

### IE4 nos outros estaduais, e a Série D abaixo da C (15/12, 10h17)

Dono (10h17): "Pode confirmar que isso funciona para os outros estaduais antes de alterar? Times da
série d tbm não vão passar da c nos estaduais certo?" `eval/estaduais_ie4_outros.mjs` (régua escrita
antes): Carioca, Mineiro e Gaúcho de 2022–2026 da pré-temporada, 20 mil sorteios da 1ª fase de cada
ano com o formato do ano (lido dos jogos: tabela única ou grupos; 4 ou 8 vagas).

| Clubes da D ou sem série no mata-mata, os três estados | Real | Esperado (90%) | Brier | Pontos por jogo, esperado × real |
|---|---|---|---|---|
| W | 15 | 16 (13 a 20) | 0,1011 | 1,03 × 1,06 |
| IE4 | 15 | 18 (14 a 22) | 0,0997 | 1,06 × 1,06 |
| antes (E3) | 15 | 18 (14 a 22) | 0,1019 | 1,06 × 1,06 |

R1 em pré-temporada, IE4 × W, jogos desses estaduais com clube da D ou sem série: −0,0015 [−0,0045;
+0,0015], 3 de 4 anos, calibração 2,94 → 1,95 pp. **Funciona pela régua** (adequada, Brier não pior,
R1 não pior). Por estado: RJ melhora (−0,0047); MG empata (+0,0030, IC passa do zero); no RS os
pequenos rendem menos que o esperado já com W (0,98 real × 1,04) e IE4 aumenta a diferença (1,08),
sem piorar a R1 (−0,0023). Nos três, W já estava adequado; o ganho de IE4 está em SP.

A Série D não passa a C no estadual: com IE4, a força dentro do estadual da Série D (e do sem série)
é SP −0,582, RJ −0,669, MG −0,741, RS −0,712, e a do clube que caiu da C, −0,521 a −0,680; a C é
−0,446 (sem efeito de estado) e a B −0,421. Menor folga: SP, 0,075 (o que caiu da C).

### IE4 no ar (15/12, 10h20)

Dono (10h20): "Sim" (aplicar IE4). Dentro do estadual, o clube da Série D e o sem série levam o efeito
do estado inteiro; no nacional, pela metade, como antes. Sem número novo: `parametros.json` ganha
`estadual.estadoInteiro: true` (de `eval/consolidado.mjs`); `scripts/compor2027.mjs` grava em cada
estadual `gols.metadeDoEstado` = o estado do estadual em `P.estado` (A1 e A2 +0,129, Carioca +0,086,
Mineiro +0,050, Gaúcho +0,064); `engine/competicoes.mjs` (`ajusteNoEstadual`) soma no jogo, junto
com o desconto da Série A, como diferença entre os dois clubes. Não é força do clube: a força de
partida (subaba Forças) continua a nacional.

Efeito: no A1, clubes da Série D e sem série esperados nas quartas 0,81 → 1,20 (antes de W: 1,27;
média real 2022–2026: 1,4 por ano); Portuguesa e Primavera 13 → 21%, Noroeste 23 → 32%, Juventus
18 → 27%; títulos iguais (Palmeiras 32%). No A2, os da Série B perdem para os pequenos (Ponte Preta
83 → 69% de classificação; Inter de Limeira 14,7 → 9,5% de título). Carioca, Mineiro, Gaúcho:
mudanças de 2 a 6 pontos (Volta Redonda 79 → 73%, Uberlândia 83 → 80%). Séries nacionais e copas
iguais (só os estaduais foram arquivados de novo).

### Um valor único do estado, no estadual e no nacional? (15/12, 12h27)

Dono (12h27): "Porque o Noroeste aparece na frente da Portuguesa? E se fosse um valor único por
estado tanto no estadual quanto no nacional?"

Noroeste × Portuguesa: a mesma força (−0,712; sem série e Série D têm o mesmo degrau, mais o estado
de SP). A diferença é a tabela do A1 de 2027: o Noroeste enfrenta 2 clubes da Série A (Bragantino
fora, Corinthians em casa); a Portuguesa, 5 (São Paulo e Mirassol em casa; Bragantino,
Novorizontino e Santos fora). Força média dos adversários dentro do estadual: −0,43 × −0,32.

Valor único (`eval/estado_valor_unico.mjs`, régua escrita antes): a mesma intensidade k no nacional
e no estadual, contra IE4 (metade no nacional, inteiro no estadual).

| k | Nacionais com D ou sem série × IE4 | Estaduais (pré-temporada) × IE4 | Quartas do A1 (7 reais) | Outros três (15) |
|---|---|---|---|---|
| 50% (W) | −0,0001 (igual) | +0,0019, 1/4 | 3,6 (1 a 6), não adequada | 16, adequada |
| 75% | +0,0011 [−0,0001; +0,0023], pior nos 4 anos | +0,0005, 1/4 | 4,4 (2 a 7), adequada no limite | 16,8, adequada |
| 100% (I27) | +0,0035 [+0,0012; +0,0058], pior | igual | 5,4 (3 a 8) | 18 |

Pela régua, k = 75% passa (não piora nada com o IC acima de zero) e ficaria no lugar de IE4. Mas
perde de IE4 em todas as medidas: nos nacionais em 4 de 4 anos (o IC por um fio), no estadual em
3 de 4, nas quartas do A1 (Brier 0,2244 × 0,2182, os 7 reais no limite da faixa); e o 75% é um
número novo, escolhido hoje numa grade de três, enquanto IE4 usa a metade validada no nacional
em 03/12 e o coeficiente do ajuste sem cortar. Nada mudou no ar; decisão do dono.

**Decisão do dono (12h42): "Fica como está".** Fica IE4.

### Paranaense, Catarinense, Pernambucano, Baiano, Cearense e Goiano: tabelas e extração (15/12, 12h46)

Dono (12h46): "Vamos nos preparar para incluir agora os estaduais de pr, sc, pe, Ba, ce, go.
Começando pela disponibilidade de tabela e como extrair automaticamente". Muda o plano de 14/12, que
deixava Baiano e Cearense no atalho. Este passo não mexe no motor, no app nem na projeção.

**Tabela de 2027: as seis já saíram.**

| Estado | 1ª fase | Começa | Final | Onde está a tabela |
|---|---|---|---|---|
| PE | 10 clubes, turno único, 45 jogos | **02/01** | 13/03 | site da FPF-PE (id 1904), com data e hora |
| GO | 12 clubes, 3 grupos de 4 contra os outros dois, 48 jogos | **03/01** | 07/03 | só PDF; a FGF-GO ainda não abriu a edição de 2027 no site |
| CE | 10 clubes, turno único, 45 jogos | **03/01** | 07/03 | JSON da FCF-CE (id 439), dia sem hora |
| PR | 12 clubes, 2 grupos cruzados, 36 jogos | 06/01 | a publicar | site da FPF-PR (id 103), igual ao PDF nos 36 jogos |
| SC | 10 clubes, turno único, 45 jogos | 09/01 | 07/03 | site da FCF-SC (id 735), com data e hora |
| BA | 10 clubes, turno único, 45 jogos | 09 ou 10/01 | 07/03 | PDF com datas-base; o site só tem a 1ª rodada, sem data |

Mata-mata: PR quartas, semis e final em ida e volta, e os quatro piores em playoff de queda (caem 2);
SC semis em jogo único (final em um ou dois jogos, a confirmar), caem 2; PE 1º e 2º direto na semi,
3º a 6º em ida e volta, semi em jogo único, final em ida e volta, 9º e 10º voltam ao turno dos pequenos;
BA semis e final em jogo único, caem 2; CE semis em jogo único e final em ida e volta, caem 2; GO
quartas em jogo único, semis e final em ida e volta, Copa Goiás do 5º ao 8º, cai o 12º e 10º × 11º
podem jogar a permanência.

**Extração.** A ESPN não tem nenhum dos seis (400 nas seis consultas; a lista de ligas dela só traz
Paulista, Carioca, Mineiro e Gaúcho). Segunda fonte: a página da competição no **ge**, que embute em
JSON a rodada corrente dos pontos corridos e a chave inteira do mata-mata, com pênaltis. Duas fontes
independentes nos seis, mínimo 2, como nos outros (`scripts/ingestao/fontes.mjs`).

| Federação | Como lê | Pênaltis | Anos anteriores no site |
|---|---|---|---|
| FPF-PR | HTML, todos os jogos numa página | não mostra | só 2026 |
| FCF-SC | HTML, todos os jogos numa página | sim | 2023 em diante |
| FPF-PE | um POST por fase, o que a página faz; clube pelo id da CBF no escudo | sim | 2014 em diante |
| FBF-BA | HTML, uma página por fase, todos os jogos | não mostra | 2011 em diante |
| FCF-CE | JSON próprio do site | sim | 2022 em diante |
| FGF-GO | mesmo sistema de PE; clube pelo escudo do mandante | sim | 2019 em diante |

**Conferência (`eval/fontes_seis_estaduais.mjs`, 2026 inteiro, 341 jogos das federações):** nenhum
placar diferente. Jogo a jogo contra a Wikipédia: SC 36, PE 38, BA 45, CE 34 (mais um par que jogou
duas vezes, com os dois placares certos). Pela classificação da 1ª fase: PR 12 de 12, SC 12, PE 8 de
8, CE 10 de 10, BA 9 de 10 e GO 9 de 12; as quatro diferenças são erros de digitação da Wikipédia em
português (a soma de gols da Bahia não fecha; em Goiás a Wikipédia em inglês dá os números da
federação). Sem segunda fonte em 2026: os mata-matas de PR, SC, BA e GO e oito jogos do CE. ge × FPF-PE nos 26 jogos do
turno de outubro e novembro que o ge ainda mostra: 26 iguais, 3 com pênaltis. Calendário de 2027: os
32 jogos que o ge lista batem em mando e dia.

**O que entrou na ingestão:**

- Leitores das seis federações e do ge; tabelas de 2027 em `data/2027/estaduais_jogos.json`
  (`scripts/ingestao/tabelas.mjs`, `TABELA_DA_FEDERACAO`). BA e GO partem do PDF
  (`data/2027/fontes/estaduais_tabelas_pdf.json`): 40 e 41 jogos com a data-base (`provisoria`) até
  o site ou o ge marcarem horário.
- Memória entre leituras: o ge só mostra a rodada corrente; se ele virar antes de a federação publicar,
  vale o que ele disse (`placares` em `ingestao.json`). O que a fonte diz hoje passa na frente.
- Nova tentativa (até duas, com 15 s) quando a conexão cai ou o site dá erro 5xx: a FBF caiu numa das
  oito leituras de hoje e respondeu na seguinte. Recusa (4xx) não se repete.
- Os placares vão para `estaduais_jogos.json`, fora de `resultados.json`: nada muda na projeção até os
  seis virarem competições do app. O porteiro passa a cobrar o Pernambucano a partir de 03/01.
- Ensaio ao vivo pela Action (ramo `eval/seis-ensaio`): as seis lidas, todos os nomes reconhecidos.
  Páginas brutas no ramo `eval/estaduais-seis`.

**Bahia:** o Barcelona de Ilhéus virou Feira Forte em novembro, em parceria com o Feira FC, e joga com
a mesma vaga. A FBF já o chama de Feira FC.

**Risco conhecido:** se a FGF-GO não abrir a edição de 2027 até 03/01, os jogos do Goiano ficam só com o
ge, esperando a segunda fonte, e o job fica vermelho a partir do terceiro dia.

**O que faltava para entrarem no app (feito na mesma tarde, seção seguinte):**

1. Formato. O PR cabe em `gruposCruzados`, faltando o playoff de queda. GO é uma liga com tabela dada e
   oito classificados, como o A1 (`mataMata8`), mais a Copa Goiás e a permanência. SC, BA e CE pedem um
   formato novo, turno único com quatro classificados; PE, o mesmo com a fase de 3º a 6º.
2. Quinze clubes que não estão em `clubes.json`: Paranavaí; Concórdia e Hercílio Luz; Vitória das
   Tabocas, Central, Íbis e Petrolina; Barcelona-BA, Galícia, Fluminense de Feira e SSA; Itapipoca e
   Maranguape; Rio Verde e Goianésia.
3. Calibração: com a ESPN fora, o histórico vem das federações (o do Paraná, só 2026, pede outra fonte).
4. Tirar os seis do atalho na visão de 2028.

Fontes: FPF-PR https://federacaopr.com.br/campeonato/profissional/2027/103/ ; FCF-SC
https://fcf.com.br/competicoes/2027/735/ ; FPF-PE https://www.fpf-pe.com.br/pt/noticias/view.php?q=12908 ;
FBF https://www.fbf.org.br/competicoes/1/2027/465 ; FCF-CE
https://diariodonordeste.verdesmares.com.br/jogada/conheca-novo-formato-do-campeonato-cearense-para-2027-veja-tabela-1.3799201 ;
FGF-GO https://fgf.esp.br/pt/noticias/view.php?q=25537 ; formato de SC
https://cbntotal.com.br/esportes/nove-jogos-para-nao-cair-catarinense-2027-tera-turno-unico-dois-rebaixados-e-tres-vagas-na-copa-do-brasil/ ;
Barcelona de Ilhéus
https://www.bahianoticias.com.br/esportes/noticia/81011-barcelona-de-ilheus-muda-razao-social-para-feira-forte-club-saf-e-transfere-sede-para-feira-de-santana

### PR, SC, PE, BA, CE e GO no motor, no app e na visão de 2028 (15/12, 13h49 a 14h25)

Dono (13h49): "Sim pode seguir", à proposta de fazer formatos, clubes, calibração e tela num PR só. O
nome oficial do antigo Barcelona de Ilhéus é Feira Forte (a CBF já lista "Feira Forte Club SAF", com o
mesmo id, 57800): é o nome no app, com o passado do Barcelona (`MANUAL.apelidos`).

**Formatos, lidos nos regulamentos de 2027 das seis federações:**

| | 1ª fase | Mata-mata | Queda |
|---|---|---|---|
| PR | dois grupos de seis, cruzados | quartas e semifinais dentro do grupo, final; tudo ida e volta | playoff entre os 5ºs e 6ºs, 1º × 4º e 2º × 3º; caem os dois perdedores |
| SC | dez, turno único | semifinais em jogo único; 3º lugar e final em ida e volta, mando pela 1ª fase | 9º e 10º |
| PE | dez, turno único (Turno Frevo) | 1º e 2º na semifinal; 3º × 6º e 4º × 5º em ida e volta; semifinal única; final ida e volta | 9º e 10º voltam ao Turno Forró |
| BA | dez, turno único | semifinais e final em jogo único, final na melhor campanha somada | 9º e 10º |
| CE | dez, turno único | semifinais e 3º lugar em jogo único; final ida e volta, pela campanha somada | 9º e 10º |
| GO | três grupos de quatro, classificação única | 1º × 8º… em jogo único; semifinais e final ida e volta; Copa Goiás do 5º ao 8º | 12º; 10º × 11º na permanência se a diferença for de até 6 pontos |

No motor: formato novo `turnoESemis` (SC, PE, BA, CE); `gruposCruzados` ganhou a queda por `playoff`;
`mataMata8` ganhou `consolacao` e `permanencia`. A permanência de Goiás não é mata-mata: soma a 1ª fase
e os dois jogos, e a volta só acontece se a diferença couber em 3 pontos (arts. 20 e 21). Jogo adiado
para depois das rodadas seguintes (a 2ª rodada de PE tem um em 06/02) não adia mais o passo do drift.

**Calibração (`eval/seis_estaduais.mjs`, régua no arquivo e num commit antes de rodar).** O modelo no ar,
ajustado sem estes seis estados e sem o ano previsto, contra 1.523 jogos de 2022 a 2026 tirados dos
sites das federações (`data/estaduais`; PR só 2026, SC desde 2023):

- Serve: Brier 0,600, e 0,051 melhor que a frequência fixa [0,041; 0,061]. Em PR (54 jogos) o intervalo
  ainda pega o zero; nos outros cinco, não.
- Nenhum número próprio passa pela R1: gols e mando dos seis +0,0014 [−0,0009; +0,0037]; desconto da
  Série A próprio −0,0014 [−0,0032; +0,0005]; degrau da D e do sem série −0,0007 [−0,0041; +0,0027];
  gols e mando de cada estado +0,0034 [0,0000; +0,0067]. **Ficam os números comuns.**
- Onde o modelo erra, sem passar na régua: os seis têm 2,40 gols por jogo, contra 2,22 previstos (PE
  2,58); o clube sem série faz 0,84 ponto por jogo contra clube de outra divisão, e não 1,13. Um degrau
  só do sem série (−0,20), testado depois de ver isso, também não passa: −0,0046 [−0,0106; +0,0015],
  2 de 4 anos, pior em 2026. O ganho é quase todo de Pernambuco.

**Decisão do dono (15/12, 18h41 e 18h51): o modelo não muda e o PR #44 pode ir para o main.** Antes do
merge ele perguntou se cabia algum ajuste. Os estudos ficaram no ramo `eval/dez-estados`, fora do main, e
nenhum número deles está no app:

- Recalibrar com os dez estados (`eval/dez_estados.mjs`): passa na R1 no conjunto, mas foi retirado. Na
  Série D entre estados só empata (−0,0004 [−0,0011; +0,0003]), e baixava Pernambuco e Goiás por causa do
  clube sem série, que não joga a D.
- Desconto do clube sem série só dentro do estadual (`eval/sem_serie_estados.mjs`, `eval/sem_serie_metade.mjs`):
  só Pernambuco tem caso forte (contra clube de outra divisão, 30% de vitórias previstas e 8% reais, em 138
  jogos). Com −0,20, a metade do medido, melhora nos cinco anos e só não passa na calibração da pré-temporada
  (+0,52 ponto; o limite é 0,50). GO, SP, RJ, MG, RS, SC, BA e CE não passam; PR só tem 2026.
- Corrigir cada estado só com os anos anteriores (`eval/sem_serie_ano_seguinte.mjs`, conta para explicar, sem
  régua): fora de Pernambuco, ajudou o ano seguinte em 2 de 9 casos; em Pernambuco, em 4 de 4.

Custo conhecido de não mudar: no Pernambucano, Íbis, Central, Petrolina e Vitória das Tabocas somam 23% de
título, e com o desconto seriam 9%. Rever uma vez, em março de 2027, com os jogos dos estaduais. Regra do dono
para ajuste de modelo, desde 15/12: só vira sugestão depois de medido em separado em cada lugar onde o número
age (cada série nacional, a Série D entre estados, a Copa do Brasil e cada estadual), sem piora em nenhum.

**Clubes:** quinze novos em `clubes.json`; os oito escudos que faltavam vieram do Commons e da
Wikipédia, vistos um a um (o do Vitória das Tabocas é o endereço da CBF que a FPF-PE usa, não conferido
pela Action). O coletor ganhou `escudosSo`, para ler só os clubes pedidos.

**Visão de 2028:** os seis saem do sorteio do atalho (sobram 17 estados) e entram no sorteio único da
forma. Chance de título, atalho → jogo a jogo: Fortaleza 90% → 38%, Ceará 4% → 23%, Bahia 81% → 44%,
Vitória 15% → 38%, Sport 48% → 19%, Goiás 26% → 12%. O atalho dava peso demais ao campeão de 2026.
Nenhum número das catorze competições que já estavam no app mudou.

**Ingestão:** os placares dos seis passam a ir para `resultados.json`; o Pernambucano começa em 02/01.

**Fica aberto:** na Bahia, o regulamento dá a quarta vaga da Copa do Brasil ao campeão da Copa
Governador do Estado, se ela acontecer; aqui as quatro saem do estadual. As datas do mata-mata de SC e GO
ainda não saíram. Se a FGF-GO não abrir a edição de 2027, o Goiano fica só com o ge (ver acima).

### Sorteio das fases prévias e ranking oficial da Conmebol (18/12)

Pedido do dono: lançar os confrontos sorteados em 17/12 e conferir os potes pelo ranking oficial.

- **Participantes.** As cinco vagas abertas em 14/12 fecharam: Santa Fe campeão colombiano (16/12), nos grupos
  da Libertadores; América de Cali e Everton na Fase 2; Bucaramanga e Universidad Católica do Chile na
  Sul-Americana. Não há mais vaga sem dono; `candidatos` e `NIVEL_PENDENTE` saíram de `compor2027.mjs`.
- **Ranking oficial de 2027**, emitido em 14/12: entrou em `fontes/ranking_conmebol.json` no lugar da projeção
  da imprensa, com as 308 linhas. O refeito dos jogos fecha com ele em total e posição, e o script só grava se
  fechar. Duas coisas que a conferência mostrou: o Cruz Azul leva 50 pontos de campeão mexicano de 2026, e quem
  empata divide a posição. Os potes que estavam no ar estavam certos (Alianza Lima 41º, no pote 2;
  Universidad de Chile 42ª, no 3). Como os totais de 2027 são os mesmos, trocar a âncora da base de 2028 não
  mudaria nenhum número: ela segue no ranking de 2026.
- **Título tardio.** O do Santa Fe é posterior ao ranking: fica fora do total de 2027 e vale 22,5 pontos na base
  de 2028, como o do Junior em 2025.
- **Chave.** Em `sorteioPrevias` (`fontes/continentais_participantes.json`), com quem manda a ida e quem decide em
  casa. `compor2027.mjs` confere com a lista e com o ranking: as cabeças sorteadas são as que o ranking dá, nas
  Fases 1 e 2 da Libertadores. Na Fase 3 a chave é fixa e decide em casa o mais bem colocado no ranking (era
  sorteio; em 2026 foi assim nos quatro confrontos). Na Sul-Americana, os 16 confrontos e mandos da Fase 1.
- **No motor** (`engine/copas.mjs`, `comp.chave`). Confrontos fixos nas prévias; dos grupos em diante, sorteio
  como antes. Placar real ou digitado entra no confronto, inclusive no que só se conhece depois da fase anterior,
  e placar que não cabe na chave é erro. A Sul-Americana passa a ler os placares da Libertadores para saber quem
  desce.
- **Na tela.** Jogos mostra cada confronto com a chance de passar, os dois jogos e, na Fase 3, quem pode se
  cruzar. Sai o aviso "Projeção sobre projeção" das duas copas. A premissa "todos os clubes de um país têm a mesma
  força" estava vencida desde 14/12 (força própria pelo ranking da Conmebol) e foi corrigida.
- **Títulos nacionais** (`campeoes_nacionais.json`) refeitos com o do Santa Fe, sem mudar a forma do modelo:
  98 títulos, perda 2,085 (era 2,080).
- **Efeito.** Chegar aos grupos: Athletico-PR 53% → 61%, Santos 52% → 60% (os adversários sorteados
  são mais fracos que a média dos possíveis, e a volta da Fase 3 é em casa contra qualquer um da chave). Título brasileiro na Libertadores 64,5% → 64,1%, na Sul-Americana 43,8% → 43,0%. Nenhuma outra
  competição muda.
- **Fica aberto.** Não há leitor automático para a Libertadores e a Sul-Americana: a Fase 1 começa em 03/02.
  Depois dela, os confrontos que dependem da fase anterior precisam entrar na tabela para aparecer em Jogos (a
  simulação já aceita os placares). Grupos em 17/03.

### Oitavas sem reencontro de grupo na Libertadores e mando do playoff da Sul-Americana (19/12)

Pergunta do dono: a regra nova da Libertadores sobre clubes do mesmo grupo está no simulador? Vale para a
Sul-Americana? Não estava; aprovou aplicar as duas mudanças abaixo, com merge.

- **Libertadores.** Pelo Manual de Clubes de 2027 (2.2.3.2, divulgado em 17/12), dois clubes do mesmo grupo não se
  enfrentam nas oitavas; das quartas em diante, podem, e mesmo país segue liberado. O motor sorteava os vices sem
  veto: um reencontro por temporada, em média, e ao menos um em 63% delas (em 2026 houve três). A regra entra como
  dado da fase (`semMesmoGrupo` em `definicoes.json`) e o motor repete o sorteio até não sair par vetado. A Conmebol
  usa outro procedimento (a bola que repetiria o grupo vai para a próxima chave livre). Com líderes e vices tirados
  por bola, os dois dão a mesma chance, 1 em 7, a cada par permitido (conferido em 20 milhões de sorteios); ficou o
  mais simples. Se os líderes tivessem chave fixa não seria igual (um par com 25%, os outros com 12%): conferir no
  manual, que não foi lido direto.
- **Sul-Americana.** A regra não vale lá, segundo a imprensa (MDZ, Olé, Soy del Millo), porque os vices passam antes
  pelo playoff: o líder pode reencontrar o vice do grupo. Nada muda nas oitavas.
- **Playoff da Sul-Americana.** O motor sorteava quem decide em casa. Nos 32 confrontos de 2023 a 2026 a volta foi
  na casa do vice da Sul-Americana, e é o que vale agora (há teste sobre os dados). Premissa pelo histórico: o
  manual de 2027 da Sul-Americana não foi lido.
- **Efeito**, medido com 400 mil temporadas de cada jeito na Libertadores e 200 mil na Sul-Americana, porque nas 20
  mil da projeção o ruído é maior que ele. Libertadores: a maior mudança é o Fluminense nas quartas, 46,2% → 45,5%;
  títulos iguais (Flamengo 20,5%, Palmeiras 18,5%, brasileiros 64%). Sul-Americana: São Paulo nas oitavas 66,2% →
  67,0%, Always Ready 1,9 ponto a menos; títulos iguais. Na projeção publicada os títulos da Libertadores oscilam até
  0,8 ponto (brasileiros 64,1% → 63,3%): é sorteio, não efeito da regra.
- Fontes: https://www.abc.com.py/deportes/futbol/libertadores/2026/12/17/los-cambios-en-la-copa-libertadores-2027-la-nueva-regla-en-octavos-el-var-y-los-estadios/
  e https://www.mdzol.com/deportes/2026/12/17/atentos-boca-y-river-los-importantes-cambios-que-anuncio-la-conmebol-para-la-libertadores-2027-2002967.html

### Tabela básica da Série A (19/12)

Pedido do dono: confirmar a tabela do Brasileirão e pôr no app. A CBF a publicou em 19/12, um dia depois do
Conselho Técnico.

- **Fonte.** `data/2027/fontes/serie_a_tabela.json`: 38 rodadas, 380 jogos, mando do time da esquerda (REC, art. 14).
  `compor2027.mjs` confere a cada geração: 20 clubes por rodada, cada par uma vez em cada casa, returno igual ao turno
  com o mando invertido (rodada r + 19) e as datas do calendário.
- **Conferência.** O texto do PDF foi lido em blocos, turno e returno em separado, e as duas leituras fecham nos 190
  pares. Os 38 jogos do Flamengo batem com a lista da imprensa. O PDF imprime "34" ao lado do jogo 330 (Vila Nova ×
  Novorizontino), que é da rodada 33.
- **Datas.** A tabela dá de um a três dias por rodada. No app fica a data-base do calendário da CBF, que cai dentro da
  janela nas 38. Dia, hora e estádio saem na tabela detalhada.
- **Efeito**, com 200 mil temporadas de cada jeito: no máximo 0,4 ponto percentual no título e 1,0 na queda (Cruzeiro,
  10,2% → 11,1%) e no G4. É a ordem dos jogos: sem drift, a tabela oficial e a provisória dão o mesmo número, e cinco
  ordens quaisquer mexem o mesmo tanto.
- **Na tela.** A aba Jogos da Série A passa a ter rodada a rodada, chances e placar digitado ("e se"); a agenda por data
  inclui a Série A.
- **Regulamento** (REC da Série A, publicado em 15/12). Confirma o que estava como premissa: desempate por vitórias,
  saldo, gols pró e confronto direto, este só entre dois clubes (pontos e depois saldo; art. 15); 1º a 4º nos grupos da
  Libertadores, 5º na fase preliminar e os seis seguintes na Sul-Americana (arts. 6º e 7º); caem quatro (art. 8º).
  Depois do confronto direto vêm vermelhos, amarelos e sorteio; o motor vai direto ao sorteio.
- **Fica aberto.** Tabelas das Séries B, C e D.

### Leitura automática da Série A e o dia real de cada jogo (19/12)

Pedido do dono: ler os placares da Série A sozinho, e só perto dos dias que têm jogo.

- **Fonte.** A API do site da CBF, fonte única (decisão 14), com o leitor que já servia à Copa do Brasil. Em 19/12 a
  API ainda não lista a edição de 2027 da Série A; quando listar, o leitor acha o id sozinho.
- **O que é lido.** Só as rodadas com jogo ainda sem placar no app. Pega também a remarcação e o jogo antecipado.
- **Dia e hora.** A leitura guarda o que a CBF marcou em `data/2027/datas_cbf.json`, e `compor2027.mjs` põe por cima das
  datas-base. O porteiro passa a cobrar no dia seguinte ao jogo de verdade, e a aba Jogos mostra a hora. Vale também
  para a Copa do Brasil, cuja 1ª fase está em 06/01 no calendário e tem jogos em 05, 06 e 07/01 na API.
- **Jogo adiado.** Sem placar mais de 2 dias depois do dia marcado, com ao menos metade da rodada encerrada, o jogo fica
  sem data: não cobra leitura nem deixa o job vermelho, e é revisto junto com as rodadas seguintes. Rodada inteira sem
  placar é problema da fonte: a cobrança e o alarme continuam.
- **Horário.** Duas checagens, 01h23 e 05h17. De 16 a 19/12 o GitHub começou a das 05h17 entre 11h e 16h. A segunda
  não relê nada se a primeira já leu.
- **Defeito corrigido.** `juntar.mjs` descartava a data da CBF, que não estava na lista de preferência: o placar entraria
  com a data-base. Valia para a Copa do Brasil também.
- **Copa do Brasil, nomes.** O ensaio ao vivo mostrou que 9 dos 20 jogos da 1ª fase não casavam com a chave, e os
  placares ficariam de fora em janeiro: a CBF escreve "CAP", "União Atlético Clube", "Porto Sport Club". O leitor passa
  a usar o id da CBF de todo o cadastro (era só o das Séries A a C) e quatro apelidos. Os 20 casam, com teste. Conferir
  de novo a cada fase sorteada.
- **Nomes.** Atlético-MG ("Atlético Mineiro", id 62194 depois da SAF) e Athletico-PR ganharam apelido. Os outros 18 casam
  pelo nome. O id da CBF muda quando o clube vira SAF: não confiar só nele.
- **Ensaio** com as temporadas de 2025 e 2026, dia a dia, pelo mesmo caminho: 380 de 380 placares e datas certos em cada
  uma, nenhum dia vermelho, e 114 dias de leitura para 110 com jogo em 2025, 110 para 109 em 2026. Premissa do ensaio: a
  CBF publica o dia novo 10 dias antes do jogo remarcado. Com 3 dias também entram os 380, com até 6 dias de atraso.
- **Na tela.** "Rodada atual" passa a ser a do próximo dia com jogo; antes, um adiado prenderia a tela na rodada dele.
- **Fica aberto.** Ensaio ao vivo com a Série A, quando a API listar a edição. No motor, jogo antecipado desliga o drift
  até a rodada dele (`rodadaReal` é a maior rodada com placar): em 2025 houve dois da 37ª na altura da 33ª. Medir antes
  de mexer (decisão 21).

## Ordem do trabalho

1. Feito em 03/12: este registro e a sonda de fontes.
2. Feito em 03/12: esqueleto a partir do `paulistao-2027`, motor de 2027 com paridade,
   `eval/` no motor novo.
3. Feito em 03/12: coletas para os backtests — Séries A a D de 2021–2026 e Copa do Brasil
   de 2022–2026 pela API da CBF; copas continentais de 2022–2026 pela Wikipédia em inglês.
4. Backtests, cada um com a régua fixada antes. Feitos em 03/12: força de partida, Copa do
   Brasil (mando e peso), força dos estrangeiros, altitude, motor único, Paulistão
   (`eval/RELATORIO.md`) e a porteira de calibração do simulador de tabela
   (`eval/porteira.mjs`) e o drift alternativo (`eval/drift.mjs`: nenhuma forma passa).
   Feitos em 04/12 (`eval/longa.mjs`, Série A de 2007 a 2026): o horizonte longo do drift e a
   forma que volta; memória de mais de um ano e ataque e defesa herdados (não passam).
   Feito em 04/12: o drift nas quatro séries antes da 1ª rodada (`eval/horizonte_series.mjs`)
   e nas copas (`eval/copas_horizonte.mjs`). Feito em 05/12: a forma por clube no teste das
   copas (serve, igual à solta), com o estrangeiro preso por decisão do dono. Faltam: a parte
   do sorteio na porteira de mata-mata, "poupar jogadores", xG (sem fonte legível).
5. Feito em 03/12: navegação nova e as três direções de cor, no app; Gramado é o padrão.
6. Ingestão: API da CBF, Conmebol, Paulistão por duas fontes; ligar o porteiro ao gatilho
   diário. A projeção e o arquivo de previsões pela Action já existem (workflow "Publicar").
   Feito em 14/12: os estaduais (Paulistão A1 e A2, Carioca, Mineiro, Gaúcho), a Copa do
   Brasil pela API da CBF e o gatilho diário. Falta: Supercopa, Recopa e copas continentais.
   Feito em 14/12 (noite): Carioca, Mineiro e Gaúcho como competições do app, simulados jogo a
   jogo e na visão de 2028. Em 15/12: Paranaense, Catarinense, Pernambucano, Baiano, Cearense e
   Goiano, das tabelas e da leitura automática (PR #42) à simulação no app (PR #44).
   Feito em 19/12: Série A pela API da CBF, com o dia real de cada jogo.
7. Competições, na ordem do calendário. Com números desde 03/12: Paulistão A1 e A2, Séries
   A, B e C, e, sobre lista e sorteio projetados, Série D. Falta
   trocar a projeção pela lista e pela chave oficiais quando saírem. Série A: tabela oficial desde 19/12. Libertadores e Sul-Americana: lista e chave das
   fases prévias oficiais desde 18/12; os grupos, em 17/03. Copa do Brasil: lista,
   regulamento e sorteio da 1ª fase oficiais desde 11/12; a chave de cada fase seguinte entra
   quando a CBF sortear, no lugar do sorteio pela regra. Área 2028: completa desde 03/12, com as
   premissas de `docs/VISAO_2028.md`.

## Fontes

- Calendário da CBF para 2027: https://www.flashscore.com.br/noticias/futebol-brasileirao-serie-a-calendario-de-2027-tera-brasileirao-em-janeiro-e-paralisacao-para-a-copa-feminina-veja-datas/lYnYqvFE/
- Calendário da Conmebol para 2027: https://www.netflu.com.br/conmebol-define-datas-base-da-libertadores-2027-e-de-outras-competicoes/
- Rodada 38 e classificação final da Série A de 2026: https://hojecidades.com.br/brasileirao-2026-classificacao-final-resultados-rebaixados/
- Modelo e avaliação de origem: https://github.com/agamemnon140/brasileiro-2026 (`eval/REPORT.md`, `eval/REVISAO.md`)
- Piloto da arquitetura: https://github.com/agamemnon140/paulistao-2027 (`docs/DECISOES.md`)
- Tabela da 1ª fase do Paulistão A1 2027: https://www.gazetaesportiva.com/?p=3893752
- Acessos e descensos de 2026 (Séries B, C e D): https://www.cbf.com.br/futebol-brasileiro/noticias/campeonato-brasileiro-serie-c/a/titulo-do-maringa-encerra-ultima-serie-c-com-20-clubes
- Formato da Série C de 2027 (24 clubes, turno único): https://www.band.com.br/esportes/guarani-mais-concorrentes-c
- Clubes já classificados à Série D de 2027 (30/07/2026): https://diariodonordeste.verdesmares.com.br/jogada/serie-d-de-2027-saiba-quais-clubes-ja-estao-classificados-para-a-competicao-1.3780558
- Copa do Brasil com 128 clubes e 157 jogos a partir de 2027: https://www.band.com.br/esportes/conheca-o-novo-formato-da-copa-do-brasil-a-partir-de-2026-202510011208 e https://www.bemparana.com.br/esportes/copa-do-brasil-chega-a-r-4-bilhoes-em-direitos-com-espn-globo-e-amazon/amp/
- Brasileiros na Libertadores de 2027 (03/12/2026): https://tribunademinas.com.br/noticias/esportes/03-12-2026/brasileirao-2026-veja-os-times-rebaixados-e-os-classificados-a-libertadores-e-sul-americana-de-2027.html e https://www.itatiaia.com.br/esportes/futebol/futebol-internacional/copa-libertadores/libertadores-de-2027-veja-todos-os-times-classificados-para-a-proxima-edicao-do-torneio/
- Classificados à Libertadores de 2027 por país (26/11/2026): https://www.tnh1.com.br/noticia/nid/veja-todos-os-times-ja-classificados-para-a-libertadores-2027/
- Brasileiros e estrangeiros na Sul-Americana de 2027 (03/12/2026): https://www.band.com.br/esportes/futebol/copa-sul-americana/copa-sul-americana-2027-veja-os-seis-brasileiros-classificados e https://www.faroldabahia.com.br/noticia/seis-clubes-brasileiros-garantem-vaga-na-sul-americana-de-2027
- Sorteio das fases prévias da Libertadores e da Sul-Americana (17/12/2026): as fontes estão em `sorteioPrevias`, em `data/2027/fontes/continentais_participantes.json`
- Ranking de Clubes da Conmebol de 2027 (14/12/2026): https://cdn.conmebol.com/wp-content/uploads/2026/12/Ranking-de-Clubes-Conmebol-2027.pdf e https://noataque.com.br/futebol/noticia/2026/12/15/conmebol-encerra-misterio-e-divulga-ranking-de-clubes-2027-completo/
- Série D e Copa do Brasil de 2027 projetadas: app de 2026, https://github.com/agamemnon140/brasileiro-2026 (`build2027Alloc`, `sorteio2027`, `buildCB2027`)
- Visão de 2028 (premissas, regras e limites): `docs/VISAO_2028.md`; no Projeto, `claude/brasileirao_2027_visao_2028.md`
- Ranking da CBF ano a ano (03/12/2026): seção "Ranking ano a ano" de `docs/VISAO_2028.md`; RNC 2026 publicado em https://stcbfsiteprdimgbrs.blob.core.windows.net/img-site/cdn/RNC_Ranking_Nacional_dos_Clubes_2026_27e24418e7.pdf; desempate de Mirassol e Grêmio na Série A de 2026 em https://www.portaldecamaqua.com.br/noticias/114782/tabela-brasileirao-2026-gremio-escapa-do-rebaixamento-inter-cai-e-classificacao-tem-mudancas-na-ultima-rodada.html
- Estaduais de 2027, momentos agendados e roteiro: `docs/ESTADUAIS_2027.md`; no Projeto, `claude/brasileirao_2027_estaduais_2027.md`; calendário de 2027 da CBF em https://www.olympics.com/pt/noticias/calendario-futebol-brasileiro-em-2027 e https://diariodonordeste.verdesmares.com.br/jogada/cbf-divulga-calendario-do-futebol-brasileiro-para-2027-veja-datas-das-competicoes-1.3797779
- Final da Copa do Brasil de 2026, Palmeiras 2 × 1 Grêmio: https://www.gazetaesportiva.com/times/palmeiras/palmeiras-x-gremio-final-copa-do-brasil-06-12-2026/
- Supercopa de 2027 em 24/01, jogo único: https://www.365scores.com/pt-br/news/magazine/supercopa-rei-data-local-flamengo-x-palmeiras/
- Recopa de 2027, Boca Juniors × Palmeiras em 17/02 e 24/02: https://www.terra.com.br/esportes/palmeiras/conmebol-define-datas-da-recopa-sul-americana-entre-palmeiras-e-boca-juniors,be551d81a941ea7432e4d88fb5a2b5fbmqsovs4b.html
- Grêmio nos grupos da Libertadores com qualquer resultado da final: https://www.noticiasaominuto.com.br/esporte/2427567/ida-do-palmeiras-a-final-da-copa-do-brasil-abre-vaga-para-libertadores-via-brasileiro
- Copa do Brasil de 2027, participantes por fase (CBF, 07/12/2026): https://www.cbf.com.br/futebol-brasileiro/noticias/copa-brasil/a/copa-do-brasil-2027-tera-128-clubes-confira-os-participantes e, por estado, https://brasil.perfil.com/esporte/copa-do-brasil-2027-veja-em-qual-fase-seu-time-estreia.phtml
- Copa do Brasil de 2027, regulamento (REC) e diretriz do sorteio da 1ª fase: https://stcbfsiteprdimgbrs.blob.core.windows.net/img-site/cdn/REC_Copa_do_Brasil_2027_2b7fe1f8f7.pdf e https://stcbfsiteprdimgbrs.blob.core.windows.net/img-site/cdn/Sorteio_da_Fase_1_da_Copa_do_Brasil_2027_a74974a83e.pdf (anúncio: https://www.cbf.com.br/futebol-brasileiro/noticias/copa-brasil/a/copa-do-brasil-2027-tera-confrontos-regionalizados-nas-quatro-primeiras-fases-entenda)
- Sorteio da 1ª fase, 10/12/2026 (mandante em negrito): https://www.cbf.com.br/futebol-brasileiro/noticias/copa-brasil-masculino/a/cbf-sorteia-os-confrontos-da-primeira-fase-da-copa-do-brasil-veja-os-jogos
- RNC 2027 completo (CBF, 07/12/2026): https://www.oliberal.com/esportes/palmeiras-passa-o-corinthians-e-sao-paulo-despenca-veja-ranking-da-cbf-atualizado-e-completo-1.1202238
- Tabela básica da Série A de 2027 (CBF, 19/12/2026): https://www.cbf.com.br/futebol-brasileiro/noticias/campeonato-brasileiro-serie-a/a/cbf-divulga-tabela-do-campeonato-brasileiro-serie-a-2027 (PDF: https://stcbfsiteprdimgbrs.blob.core.windows.net/img-site/cdn/Tabela_Basica_Brasileiro_Serie_A_2027_f920fb0603.pdf); jogos do Flamengo em https://www.nsctotal.com.br/esportes/quais-sao-os-jogos-do-flamengo-no-brasileirao-2027
- Regulamento da Série A de 2027 (REC, 15/12/2026): https://stcbfsiteprdimgbrs.blob.core.windows.net/img-site/cdn/REC_Brasileiro_Serie_A_2027_bf53ea2cb5.pdf
- Coordenadas dos municípios (IBGE): https://github.com/kelvins/municipios-brasileiros
- Registros anteriores no Projeto: `claude/avaliacao_2026_decisoes.md`, `claude/avaliacao_2026_resultados.md`, `claude/paulistao_2027_decisoes.md`
