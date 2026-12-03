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
| 17 | Cores | Protótipo clicável com três direções, claro e escuro, antes de construir a interface. **Em 03/12 as três (Súmula, Gramado, Canarinho) foram para dentro do próprio app, trocáveis em Ajustes; falta o dono escolher** | O visual se decide olhando. As telas foram construídas com as cores em variáveis, então a escolha é apagar dois blocos de CSS |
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
| Série A | memória 0,31 por ponto por jogo acima da média; promovido −0,11 | passou na régua |
| Série B | G12 +0,26 (efeito inteiro); rebaixado +0,045 (metade); promovido sem ajuste | G12 a 100%: decisão do dono. Rebaixado mantido por recomendação, sem objeção |
| Série C | nenhum ajuste | nada passou |
| Série D | rebaixado +0,065, estreante −0,035, estado pela metade (de −0,37 no AC a +0,20 no DF) | desenho aprovado pelo dono; passa na régua com a meia intensidade |
| Clube paulista | degrau paulista por divisão: B −0,02, C +0,10, D +0,29, sem série +0,46 | passou na régua |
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
| Formatos | `engine/competicoes.mjs` | Série A (pontos corridos), Série B (playoff de acesso), Série C (quadrangulares e final), Paulistão (quartas, semis, final) |
| Composição de 2027 | `scripts/compor2027.mjs` → `data/2027/clubes.json`, `competicoes.json` | Séries A, B e C saem dos jogos de 2026 da CBF, sem lista digitada; confere com o que a CBF e a imprensa publicaram |
| Tabela do Paulistão A1 | `data/2027/fontes/a1_tabela.json` | Os 64 jogos com mando e data-base (FPF, via Gazeta Esportiva, 25/11); batem com os 64 confrontos do sorteio |
| Projeção fora do navegador (decisão 12) | `scripts/projetar.mjs`, workflow "Publicar" | 20.000 temporadas por competição; `data/2027/projecao.json`, `predictions.jsonl` e `data/2027/evolucao.json` |
| Interface (decisões 15, 16, 18, 20) | `app/` | Dois níveis, barra fixa (Clube, 2028, Ajustes), variação desde a previsão anterior, passador de rodadas, agenda por data, clube favorito, claro e escuro, "<1" e ">99", aviso de "e se" |
| Porteiro (decisão 13) | `scripts/porteiro.mjs` | A regra está pronta e testada; o gatilho diário entra com a ingestão |
| Porteira de calibração (decisão 7) | `eval/porteira.mjs`, `eval/out/porteira.txt` | Fecha; números abaixo |

**O que tem estrutura e não tem números**, com o motivo na própria tela: Série D (a lista dos
96 não é definitiva e os grupos saem perto de março), Copa do Brasil, Libertadores e
Sul-Americana (participantes e sorteios de 2027 ainda não publicados ou não incorporados).
Na área 2028: Estados, Copas e Ranking.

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
5. **Série D dos paulistas pela imprensa.** XV de Piracicaba, Velo Clube, Capivariano,
   Portuguesa e Primavera entram como Série D de 2027 pela lista de 30/07/2026, que não é
   definitiva. Aparece como premissa na tela do clube.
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
  e avisa. É o drift de 15 somado a uma partida que agora separa os clubes: entra como dado
  no estudo do drift alternativo, que continua pendente.

**Do app de 2026 que ainda não foi portado:** ajuste "sem objetivo" (m 1,23) com marca nos
jogos, linha dinâmica das vagas continentais, "garantido" por pontos, pontos × posição,
Ranking Nacional, Estados, Copa do Brasil do ano seguinte, confronto entre dois clubes
(H2H) e o painel "Simular tudo". Nenhum faz falta antes de a bola rolar.

**Pendente de resposta do dono:** a direção de cor (as três estão no app, em Ajustes); o
desconto de 0,19 do clube de Série A dentro do Paulistão, que entrou por recomendação e
continua marcado "confirmar".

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

## O que ainda não se sabe

- Os ids das edições de 2027 na API da CBF, e o regulamento de 2027 de cada série (a Série C
  passa a ter 24 clubes pela conta de acessos e rebaixamentos de 2026; conferir o formato).
- A fonte do Paulistão: acertar a consulta da ESPN e medir, em janeiro, o atraso da
  Wikipédia e da ESPN em relação ao jogo.
- Conmebol: se a janela de 11 jogos basta numa semana de grupos (16 jogos por copa), e de
  onde vem a tabela de cada fase depois dos sorteios.
- A classificação doméstica de verdade dos clubes dos dez países: o backtest usou a
  numeração das vagas da Conmebol como aproximação.
- Uma fonte de xG por jogo das Séries A a D: sem ela o estudo de xG não roda (regra R2).
- Os regulamentos de 2027 das Séries A, B e C e do Paulistão: formato, desempate e vagas
  estão no app como premissa (ver "Construção do app").
- A tabela das Séries A e B (a CBF costuma publicar em meados de dezembro) e a da Série C e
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

## Ordem do trabalho

1. Feito em 03/12: este registro e a sonda de fontes.
2. Feito em 03/12: esqueleto a partir do `paulistao-2027`, motor de 2027 com paridade,
   `eval/` no motor novo.
3. Feito em 03/12: coletas para os backtests — Séries A a D de 2021–2026 e Copa do Brasil
   de 2022–2026 pela API da CBF; copas continentais de 2022–2026 pela Wikipédia em inglês.
4. Backtests, cada um com a régua fixada antes. Feitos em 03/12: força de partida, Copa do
   Brasil (mando e peso), força dos estrangeiros, altitude, motor único, Paulistão
   (`eval/RELATORIO.md`) e a porteira de calibração do simulador de tabela
   (`eval/porteira.mjs`). Faltam: drift alternativo, "poupar jogadores", ataque e defesa
   herdados em separado na Série A, xG (adiado pelo dono em 03/12; depende de fonte).
5. Feito em 03/12, à espera da escolha: navegação nova e as três direções de cor, no app.
6. Ingestão: API da CBF, Conmebol, Paulistão por duas fontes; ligar o porteiro ao gatilho
   diário. A projeção e o arquivo de previsões pela Action já existem (workflow "Publicar").
   **É o que tem prazo: a Copa do Brasil começa em 06/01 e o Paulistão em 10/01.**
7. Competições, na ordem do calendário. Com números desde 03/12: Paulistão A1 e A2, Séries
   A, B e C. Faltam Copa do Brasil (06/01), Libertadores (03/02), Sul-Americana e Série D
   (04/04). Área 2028: a composição das séries existe; faltam Estados, Copas e Ranking.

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
- Registros anteriores no Projeto: `claude/avaliacao_2026_decisoes.md`, `claude/avaliacao_2026_resultados.md`, `claude/paulistao_2027_decisoes.md`
