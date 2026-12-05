// O "e se" roda fora da thread da página, para a tela não travar enquanto simula.
import { ENTRADAS } from './dados.js';
import { projetarCompeticao, N_SIMS_NAVEGADOR } from '../engine/projecao.mjs';

self.onmessage = ({ data: { id, comp, extras, ajustes } }) => {
  try {
    self.postMessage({ id, resultado: projetarCompeticao(ENTRADAS, comp, { nS: N_SIMS_NAVEGADOR, extras, ajustes }) });
  } catch (erro) {
    self.postMessage({ id, erro: String((erro && erro.message) || erro) });
  }
};
