# Rascunhos de 03/12/2026

Os scripts que produziram os números da seção "Fatos medidos em 03/12/2026" de
[`docs/DECISOES.md`](../../docs/DECISOES.md). Estão aqui para que a conta possa ser
refeita; não são o `eval/` deste repositório, que ainda não existe. Todos só leem: rodam
sobre uma **cópia** do `brasileiro-2026` e não gravam nada nela além das saídas do próprio
`eval/` de lá.

## Como refazer

```bash
git clone https://github.com/agamemnon140/brasileiro-2026 /tmp/b26      # medido no commit 00383a0 (v4.98)
git clone https://github.com/agamemnon140/paulistao-2027  /tmp/p27

# Rodada 38 da Série A: em 03/12 o results.json ia até a rodada 37 e os dez placares
# vieram da imprensa. Com a rodada oficial no arquivo, este passo não acrescenta nada.
node add_r38.cjs /tmp/b26/results.json

cd /tmp/b26
node eval/hist/parametros.cjs --2026          # candidata em 2026, jogo a jogo
node eval/zonas2026.cjs                       # zonas de 2026 com a tabela final (~4 min)
node <aqui>/caudas.cjs /tmp/b26 2026          # caudas e faixas altas, 2026 (~4 min)
node <aqui>/caudas.cjs /tmp/b26 hist          # idem, 2022–2025 (~10 min)
node <aqui>/zona_quartos_hist.cjs /tmp/b26    # zonas por quarto, 2022–2025 (~10 min)
node <aqui>/jogo_fases.cjs /tmp/b26           # jogo a jogo por quarto
node <aqui>/pesos.cjs /tmp/b26                # peso de casa por série, com um ano de fora
node <aqui>/movers.cjs /tmp/b26               # origem do clube e quanto do ano anterior se repete
python3 <aqui>/cruzado.py /tmp/p27            # degrau entre divisões e sinal do Paulistão (pede numpy)
```

As zonas de 2026 por quarto saem de `eval/out/zonas2026.json` (campo `geral.blocos`),
gravado por `eval/zonas2026.cjs`.

## O que cada um mede

| Script | Pergunta |
|---|---|
| `add_r38.cjs` | Acrescenta a uma cópia do `results.json` os dez placares da rodada 38 da Série A de 2026 |
| `caudas.cjs` | Um evento anunciado com 1% acontece 1%? E o de 75%, 85%, 99%? |
| `zona_quartos_hist.cjs` | A calibração das zonas se mantém do começo ao fim do campeonato? |
| `jogo_fases.cjs` | E a calibração jogo a jogo, por quarto, na config vigente e na candidata? |
| `pesos.cjs` | Vale um `pesoCasa` por série? E com sentido único na escada de A a D? |
| `movers.cjs` | Rebaixado, promovido, quem ficou: como cada um rende, e quanto de um ano se repete no seguinte |
| `cruzado.py` | Qual o degrau entre divisões nos jogos do Paulistão, e o Paulistão antecipa a série nacional do ano? |

## Limites

- Semente "todos iguais" em 2022–2025; semente do app em 2026.
- Os totais de gols da candidata (A 2,46, B 2,13, C 2,23, D 2,31) são os observados em
  2022–2025, fixos; só o `pesoCasa` é escolhido com um ano de fora em `pesos.cjs`.
- `cruzado.py` é um estado só, e a regressão do sinal do Paulistão é dentro da amostra.
