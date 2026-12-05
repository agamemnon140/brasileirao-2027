// Critérios de desempate de `ordenar` (engine/simulacao.mjs), um caso por regulamento.
import test from 'node:test';
import assert from 'node:assert/strict';
import { novaCampanha, somarJogo, ordenar } from '../engine/simulacao.mjs';

const chave = Float64Array.from([0.4, 0.3, 0.2, 0.1]); // o sorteio favoreceria o 3, depois o 2...

test('Conmebol: entre os empatados em pontos vale o confronto direto, antes do saldo; vitórias não contam', () => {
  // 0 e 1 empatam em pontos; 1 venceu 0, mas 0 tem saldo muito maior na fase
  const T = novaCampanha(4);
  somarJogo(T, 1, 0, 1, 0); somarJogo(T, 0, 1, 1, 1);   // confronto direto: 1 faz 4 pontos, 0 faz 1
  somarJogo(T, 0, 2, 6, 0); somarJogo(T, 0, 3, 5, 0);   // 0: 3 + 3
  somarJogo(T, 1, 2, 0, 0); somarJogo(T, 1, 3, 1, 1); somarJogo(T, 2, 1, 1, 1); // 1: empates
  assert.equal(T.P[0], T.P[1]);
  assert.deepEqual(ordenar(T, [0, 1], 'conmebol', chave), [1, 0]);
  assert.deepEqual(ordenar(T, [0, 1], 'cbf', chave), [0, 1], 'na CBF vitórias vêm antes do confronto direto');
});

test('Conmebol: empate no confronto direto passa ao saldo e aos gols da fase', () => {
  const T = novaCampanha(4);
  somarJogo(T, 0, 1, 1, 1); somarJogo(T, 1, 0, 2, 2);   // confronto direto empatado em tudo
  somarJogo(T, 0, 2, 3, 0); somarJogo(T, 1, 3, 1, 0);   // 0 com saldo maior
  assert.deepEqual(ordenar(T, [1, 0], 'conmebol', chave), [0, 1]);
});

test('CBF: confronto direto só entre dois clubes empatados em vitórias, saldo e gols', () => {
  // campanhas iguais nos quatro critérios; no confronto direto, 0 fez mais pontos
  const T = novaCampanha(4), n = 4;
  for (const i of [0, 1, 2]) { T.P[i] = 10; T.V[i] = 3; T.SG[i] = 2; T.GP[i] = 8; }
  T.hp[0 * n + 1] = 4; T.hp[1 * n + 0] = 1;
  assert.deepEqual(ordenar(T, [1, 0], 'cbf', chave), [0, 1], 'dois empatados: confronto direto');
  // três empatados nos quatro critérios: o confronto direto não vale, decide o sorteio (chave)
  assert.deepEqual(ordenar(T, [0, 1, 2], 'cbf', chave), [2, 1, 0]);
});
