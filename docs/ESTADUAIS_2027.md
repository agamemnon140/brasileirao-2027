# Estaduais de 2027: como o resultado real entra

A visão de 2028 parte de uma premissa: enquanto o estadual de 2027 de um estado não tem
resultado, a classificação dele é sorteada a cada temporada pela de 2026 e pela série de cada
clube em 2027 (o atalho de 14/12/2026); as copas estaduais ainda sem resultado têm o campeão
sorteado; as copas regionais repetem 2026 (`docs/VISAO_2028.md`). Este documento diz como a
premissa sai de cena: em seis momentos do calendário, alguém (uma sessão agendada do Claude
ou o dono) busca o que já aconteceu e escreve em **um arquivo**,
`data/2027/fontes/estaduais_2027.json`. O resto é máquina: `npm run compor` confere e aplica,
a projeção é refeita e a área 2028 passa a dizer quantos estados já têm resultado de 2027.

Pedido do dono em 03/12/2026: "prever momentos agendados para buscar informações atualizadas
dos campeonatos estaduais".

## Os momentos

O calendário de 2027 da CBF (divulgado em 09/10/2026): estaduais de 10/01 a 07/03, e os que
têm clube da Série A acabam até 07/03 sem exceção; copas regionais de 24/03 a 13/06. A CBF não
marca as copas estaduais: cada federação faz a sua. Enquanto as datas de 2027 não saem, vale
quando cada copa terminou em 2026 (`copasEm2026`, conferido em 14/12/2026):

| Copa | Final em 2026 | Vale em 2028 | Quem busca |
|---|---|---|---|
| Copa Grão-Pará (PA) | 07/03, junto com o Parazão | Copa do Brasil | 08/03/2027 |
| Copa Alagoas (AL) | 01/04, junto com o Alagoano | Copa do Brasil | 05/04/2027 |
| Copa ES (ES) | 01/07 | Série D | 02/08/2027 |
| Copa FGF (RS) | 24/07 | Série D | 02/08/2027 |
| Copa do Governador (SE) | 30/08 | Série D | 25/10/2027 |
| Copa Rio (RJ) | 26/09 | Série D e Copa do Brasil | 25/10/2027 |
| Copa Paulista (SP) | 17/10 | Série D e Copa do Brasil | 25/10/2027 |
| Copa FMF (MT) | 10/11 | Copa do Brasil | 07/12/2027 |
| Copa Paraná (PR) | 21/11 | Copa do Brasil | 07/12/2027 |
| Copa Santa Catarina (SC) | 29/11 | Série D e Copa do Brasil | 07/12/2027 |
| Taça Fares Lopes (CE) | 05/12 | Copa do Brasil | 07/12/2027 |
| Copa MS (MS) | 06/12 | Copa do Brasil | 07/12/2027 |
| Copa Paraíba (PB) | 06/12 | Copa do Brasil | 07/12/2027 |

Para as cinco que acabam entre julho e outubro não ficarem sorteadas até 07/12, o dono pediu
(14/12/2026) duas buscas a mais: 02/08 (Copa ES e Copa FGF) e 25/10 (Copa do Governador, Copa
Rio e Copa Paulista).

| Quando | O que buscar | Como fica o arquivo |
|---|---|---|
| seg 04/01/2027 | Quem joga a 1ª divisão de cada um dos 26 estaduais fora de São Paulo, e a data prevista da final de cada estadual (e de cada copa estadual que já tenha data). De passagem: a final da Copa do Brasil de 2026, o RNC 2027 da CBF e o ranking da Conmebol de dezembro de 2026 (ver "Ranking" abaixo). | estados em `participantes`; `encerramentoPrevisto` |
| seg 08/02/2027 | Classificação parcial: quem já caiu (posição final) e quem segue vivo (ordem do momento). | estados em `em_andamento` |
| seg 08/03/2027 | Classificação final dos estaduais encerrados até 07/03 e a fila de cada federação para a Série D de 2028. Também as copas estaduais que já acabaram (a Copa Grão-Pará terminou em 07/03 em 2026). | estados em `encerrado`; `copas` |
| seg 05/04/2027 | Os estaduais que acabam depois (sem clube da Série A) e o que ficou pendente, com as copas que acabaram desde a última busca (a Copa Alagoas terminou em 01/04 em 2026). | os que faltavam em `encerrado`; `copas` |
| seg 14/06/2027 | Campeão e ordem das copas regionais; pendências. | bloco `regionais` |
| seg 02/08/2027 | Copa ES e Copa FGF (e as datas de final de 2027 que já saíram). | `copas` de ES e RS; `encerramentoPrevisto.copas` |
| seg 25/10/2027 | Copa do Governador, Copa Rio e Copa Paulista (com a escolha do campeão), e o que ficou pendente de 02/08. | `copas` de SE, RJ e SP |
| ter 07/12/2027 | Campeões das copas estaduais que dão vaga e ainda não entraram (Copa FMF, Copa Paraná, Copa Santa Catarina, Taça Fares Lopes, Copa MS, Copa Paraíba e as pendentes das buscas anteriores). | `copas` de cada estado |

As tarefas agendadas foram criadas em 03/12/2026, todas para as 7h40 de Brasília, com estes
nomes: "Estaduais 2027: quem joga", "Estaduais 2027: classificação parcial", "Estaduais
2027: resultados finais", "Estaduais 2027: os que acabam depois", "Copas regionais de 2027"
e "Copas estaduais de 2027". Em 14/12/2026 vieram mais duas, no mesmo horário: "Copas
estaduais de 2027: meio do ano (ES e RS)" (02/08) e "Copas estaduais de 2027: SE, Rio e
Paulista" (25/10). Cada uma abre uma sessão nova, segue este roteiro e termina num
PR sem merge. O dono pode mudar a data ou apagar qualquer uma na lista de tarefas agendadas.

## O arquivo

```json
{
 "atualizadoEm": "2027-03-08",
 "historico": [{ "em": "2027-03-08", "oQue": "RJ, MG e RS encerrados; PA parcial" }],
 "pendencias": ["AP: a federação ainda não publicou a classificação final"],
 "estados": {
  "RJ": {
   "situacao": "encerrado",
   "conferidoEm": "2027-03-08",
   "fontes": ["https://…página da federação ou da Wikipédia com a classificação…"],
   "participantes": ["Flamengo", "Fluminense", "…os doze…"],
   "estadual": { "ordem": ["Flamengo", "…classificação geral final, todos os participantes…"] },
   "filaSerieD": ["Madureira", "Bangu", "…quem a federação chama, na ordem…"],
   "copas": [{ "nome": "Copa Rio", "decidida": true, "ordem": ["campeão", "vice", "3º"] }],
   "outrasVias": [{ "clube": "…", "via": "campeão da copa da federação de 2027" }],
   "clubesNovos": ["nome que o repositório ainda não conhece"],
   "obs": "o que alguém precisaria saber para conferir"
  },
  "MG": { "situacao": "repete2026" }
 },
 "regionais": {
  "Copa do Nordeste": { "conferidoEm": "2027-06-14", "fontes": ["https://…"], "ordem": ["campeão", "vice", "3º", "4º"], "ufs": ["BA", "CE", "PE", "RN"] }
 }
}
```

Situação de cada estado, da menos para a mais informada:

- `repete2026`: nada de 2027 (o nome ficou de antes do atalho). O motor sorteia a
  classificação a partir da de 2026. Nenhum outro campo (só `copas`, se alguma já foi
  decidida, e `encerramentoPrevisto`).
- `participantes`: a lista de quem joga a 1ª divisão de 2027. A ordem de 2026 fica só com
  eles e os outros participantes entram no fim (o compor os marca em `estadual.novos`, que o
  sorteio trata como quem subiu); o motor continua sorteando, agora só entre eles.
- `em_andamento`: `participantes`, `estadual.ordem` e `filaSerieD` com a classificação do dia.
  Quem já foi eliminado entra na posição final; quem segue vivo, na ordem do momento. É
  premissa também (a parte de cima ainda muda), só que com dado de 2027; o motor para de
  sortear este estado e usa a ordem como está.
- `encerrado`: os mesmos três campos, agora finais.

Datas (desde 14/12/2026), em qualquer situação:

- `encerramentoPrevisto`: `{ "estadual": "AAAA-MM-DD", "copas": { "Copa Rio": "AAAA-MM-DD" }, "copasEm2026": { "Copa Rio": "2026-09-26" },
  "fontes": [...], "conferidoEm": "AAAA-MM-DD", "obs": "..." }`. A data da final do estadual e
  das copas do estado que dão vaga. `"teto": true` quando a data é só o limite da CBF (07/03
  para estadual com clube da Série A) e a federação ainda não publicou a final. `copasEm2026`:
  a final da edição de 2026 de cada copa, estimativa enquanto `copas` não tem a de 2027 (a tela
  mostra "~dd/mm"). Quando a federação publicar, a data vai para `copas` e `copasEm2026` fica.
  A área 2028 mostra a tabela "Quando cada estadual de 2027 termina".
- `regionaisPrevisto` (no alto do arquivo): `{ "fim": "AAAA-MM-DD", "teto": true, "fontes": [...],
  "conferidoEm": "..." }`.

O que cada campo decide:

- `estadual.ordem` é a classificação geral, do campeão ao último. As vagas do estado na
  Copa do Brasil de 2028 descem por ela. A convenção, quando a federação não publica a
  classificação geral: campeão, vice, semifinalistas pela campanha da 1ª fase, depois o
  resto da 1ª fase.
- `filaSerieD` é a ordem em que a federação chama para as vagas do estado na Série D de 2028.
  Entram só os clubes que disputam vaga (quem está nas Séries A, B ou C não precisa aparecer:
  o simulador pula quem estiver numa série maior naquela temporada sorteada, e desce na
  fila). Cada federação tem a sua regra (turno, copa, play-off de vagas). O guia é
  `data/2027/fontes/base_2028.json`, campo `serieD.comoEm2026`: diz de onde saiu cada lugar
  da fila em 2026. Se o regulamento de 2027 mudou, vale o de 2027, com a fonte.
  O lugar que vem de uma competição do segundo semestre que ainda não acabou (Copa FGF, Copa
  Rio, Copa Paulista...) entra como `"@<nome da copa>"`, por exemplo `"@Copa Rio"`: o motor
  sorteia o campeão (desde 14/12/2026; antes ficava o clube de 2026). Clube que entra na fila sem jogar o estadual de 2027
  e sem estar na fila de 2026 precisa de uma linha em `outrasVias`:
  `{ "clube": "…", "via": "campeão da Copa FGF de 2027" }`.
- `copas`: só copas que já existem nas regras do estado (os nomes estão em
  `data/2027/base2028.json`, `copaDoBrasil.ufs.<UF>.copas` para as que dão vaga na Copa do
  Brasil e `serieD.molde.<UF>` para as que dão lugar na fila da Série D), e só depois de
  decididas. `paraSerieD` diz quem ficou com o lugar da Série D quando não é o campeão (na
  Copa Paulista, Copa Rio e Copa Santa Catarina o campeão escolhe; o vice fica com a outra).
  Decidida, a copa para de ser sorteada.
- `regionais`: só as quatro das regras de 2027 (os nomes estão em `base2028.json`,
  `copaDoBrasil.regionais`).

Dez estados são diferentes: SP, RJ, MG, RS, PR, SC, PE, BA, CE e GO são simulados jogo a jogo dentro
do app, e o resultado deles entra pelos placares (`data/2027/resultados.json`, pela ingestão diária),
não por aqui. Neles só entram `copas` e `encerramentoPrevisto`.

## Regras de preenchimento

1. **Nada sem fonte.** Cada estado preenchido traz `fontes` (endereço da página) e
   `conferidoEm`. Ordem de preferência: site da federação, CBF, Wikipédia em português
   (página do campeonato de 2027), ge.globo. Dois lugares discordando: fica o da federação e
   a divergência vai em `obs`.
2. **Nada adivinhado.** Estado que não deu para confirmar fica como está e ganha uma linha
   em `pendencias`. Vale mais um estado em `repete2026` do que um resultado torto.
3. **Nomes iguais aos do repositório.** O nome é o de `data/2027/clubes.json` ou, para quem
   não está lá, o de `data/2027/base2028.json` (filas, ordens e ranking). Homônimos levam o
   estado no nome, como já está lá (`Operário-MS`, `São José-RS`). Clube que o repositório
   nunca viu vai também em `clubesNovos` do estado; sem isso `npm run compor` para e diz qual
   nome não reconheceu. É de propósito: grafia diferente criaria um clube fantasma.
4. **Regra que mudou não se improvisa.** Copa regional com outro desenho (o calendário de
   2027 fala em Copa Verde e não cita as Copas Norte e Centro-Oeste, que deram vaga em 2026:
   é para conferir), cota de vagas diferente, copa estadual que deixou de dar vaga: escrever
   em `pendencias` e avisar o dono. As regras de vaga de 2028 são decisão dele (hoje valem
   as de 2027).
5. **Histórico.** Cada atualização acrescenta uma linha em `historico` e muda `atualizadoEm`.

## Passo a passo de uma atualização

```bash
git checkout -b dados/estaduais-AAAA-MM-DD      # a partir do ramo principal do app
# editar data/2027/fontes/estaduais_2027.json
npm run compor                                   # confere o arquivo e refaz base2028.json
npm test
node scripts/projetar.mjs --gravar               # refaz a projeção, com a visão de 2028
npm run build
git add -A && git commit                         # mensagem dizendo quais estados entraram
git push -u origin dados/estaduais-AAAA-MM-DD    # e abrir o PR; não fazer o merge
```

O PR diz: quais estados mudaram de situação, as fontes, o que mudou na visão de 2028 (Série
D e Copa do Brasil de 2028 dos clubes mais afetados) e as pendências. O merge é do dono.

## Ranking

Três pendências de ranking fecham de passagem no primeiro momento (04/01/2027):

- **Final da Copa do Brasil de 2026** (Grêmio × Palmeiras, 06/12/2026). Pedir a coleta
  (`scripts/coleta/pedido.json` com `{"comp": "CB", "anos": "2026-2026"}` num ramo
  `eval/**`), trazer `data/cbf/CB/2026.json` e rodar `npm run ranking`: com o placar, o
  campeão soma 600 e o vice 480, e o sorteio do campeão sai da visão de 2028.
- **RNC 2027.** A CBF publica o ranking em dezembro. O total de cada clube tem de ser
  5·P26 + 4·P25 + 3·P24 + 2·P23 + P22 com os pontos de `fontes/ranking_ano_a_ano.json`.
  Conferir os 20 primeiros e os clubes citados em `MANUAL` de
  `scripts/fontes/ranking_ano_a_ano.mjs` (uniões de id de 2026, colocação do playoff da
  Série D de 2026). Divergência não se corrige no escuro: registrar e avisar o dono.
- **Ranking de clubes da Conmebol de 2027** (incluído em 04/12/2026). Os potes dos sorteios da
  Libertadores e da Sul-Americana usam `data/2027/fontes/ranking_conmebol.json`, hoje com o
  ranking de 15/12/2025. A Conmebol publica o novo em meados de dezembro de 2026, perto do
  sorteio das fases preliminares. Trocar a lista (os 50 primeiros, com os nomes do simulador
  para quem joga uma das duas copas em 2027), `publicadoEm`, `fonte` e `fontes`, e conferir
  `campeaoDaLibertadores`. No mesmo passo, rever `fontes/continentais_participantes.json`: as
  vagas que ainda estavam sem nome e as fases de entrada marcadas como premissa. Depois
  `npm run compor`, `npm test` e `node scripts/projetar.mjs --gravar`. Se o sorteio dos grupos
  já tiver saído, os grupos de verdade ainda não entram por aqui: isso é parte da ingestão das
  copas e vai para as pendências.
