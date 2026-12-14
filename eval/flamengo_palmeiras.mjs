// SÓ FLAMENGO E PALMEIRAS NO LUGAR DO G4 DE QUATRO ANOS? (14/12/2026)
//
//   node eval/flamengo_palmeiras.mjs     (cerca de um minuto; grava eval/out/flamengo_palmeiras.txt e .json)
//
// Hipótese do dono, depois de eval/g4_ou_libertadores.mjs: "acho que no fundo se pegar só
// Flamengo e Palmeiras e der um boost na previsão desses dois vai performar melhor do que
// selecionar o G4".
//
// CANDIDATAS, no lugar do G4 (campanha do ano anterior e promovido ficam), base longa da Série A
// (eval/longa.mjs), cada ano previsto com os coeficientes ajustados sem ele:
//   FP  um bônus para Flamengo e Palmeiras, em todos os anos. Os nomes são escolhidos hoje, com
//       o que se sabe hoje: em 2012 o Palmeiras caiu, e de 2007 a 2015 nenhum dos dois era a
//       elite de agora. O bônus é ajustado com esses anos dentro, como seria no motor.
//   E3  a mesma ideia como regra, sem saber o futuro: bônus para quem esteve no G4 em pelo menos
//       três dos quatro anos (de ano−5 a ano−2, a janela do G4). Para 2027 escolhe exatamente
//       Palmeiras (4 de 4) e Flamengo (3 de 4).
//
// RÉGUA, escrita antes de rodar. O dono diz que performa melhor; a régua é a de melhorar, contra
// o G4:
//   (a) o intervalo de 95% da diferença de Brier em 2019–2025 todo abaixo de zero (os anos em que
//       Flamengo e Palmeiras são a elite);
//   (b) 2007–2025 inteiro não piora (intervalo não todo acima de zero);
//   (c) 2026 não piora (média ≤ 0);
//   (d) a calibração não piora mais de 0,5 ponto.
//   Entra no lugar do G4 a que passar (as duas passando, a de maior ganho em 2019–2025).
import fs from 'node:fs';
import path from 'node:path';
import { RAIZ } from './lib/dados.mjs';
import { ANOS, carregar, ajustarDesenho, forcaDe, DESENHOS, VARIAVEIS } from './longa.mjs';
import { brier, ic, media, calibracao } from './lib/metricas.mjs';
import { replay, normalizadores } from '../engine/forca.mjs';

const L = [], p = s => { L.push(s); console.log(s); }, f4 = x => (x >= 0 ? '+' : '−') + Math.abs(x).toFixed(4), saida = { comparacoes: {} };
const T = carregar(), FP = new Set(['Flamengo', 'Palmeiras']);
VARIAVEIS.fp = (c, T_, ano) => (FP.has(c) ? [1, 1] : null);
VARIAVEIS.elite3 = (c, T_, ano) => { let n = 0; for (let y = ano - 5; y <= ano - 2; y++) if (T_[y]?.camp[c]?.pos <= 4) n++; return n >= 3 ? [1, 1] : null; };
const D = { G4: DESENHOS.G4, FP: ['mem1', 'subiu', 'fp'], E3: ['mem1', 'subiu', 'elite3'], base: DESENHOS.base }, ANOS_P = ANOS.filter(a => a <= 2025);

p('SÓ FLAMENGO E PALMEIRAS NO LUGAR DO G4 DE QUATRO ANOS?\n');
const jogoAJogo = (ano, vars, coef) => { const forca = forcaDe(T, ano, vars, coef), K = normalizadores(T[ano].clubes, forca), g = { total: T[ano - 1].total, pesoCasa: T[ano - 1].pesoCasa }; return replay(T[ano].jogos, forca, () => ({ ...g, ...K, w: 1 })); };
const prever = vars => Object.fromEntries([...ANOS_P, 2026].map(ano => [ano, jogoAJogo(ano, vars, ajustarDesenho(T, ANOS_P.filter(a => a !== ano), vars))]));
const P = Object.fromEntries(Object.entries(D).map(([n, v]) => [n, prever(v)]));
const coef = Object.fromEntries(Object.entries(D).map(([n, v]) => [n, ajustarDesenho(T, ANOS_P, v)]));
saida.coeficientes = coef;
p('Coeficientes (2007–2025): ' + Object.entries(coef).map(([n, c]) => `${n}: ${Object.entries(c).map(([k, v]) => `${k} ${v.toFixed(3)}`).join(', ')}`).join(' · '));
{ const quem = a => T[a].clubes.filter(c => VARIAVEIS.elite3(c, T, a)); saida.e3 = Object.fromEntries(ANOS.filter(a => a >= 2007).map(a => [a, quem(a)]));
  p('E3 escolhe: ' + ANOS.filter(a => a >= 2007).map(a => `${a} ${quem(a).join(', ') || '—'}`).join(' · ')); }

const comparar = (nome, cand, base) => {
  const dif = ano => cand[ano].map((r, i) => brier(r, r.gc, r.gf) - brier(base[ano][i], r.gc, r.gf));
  const todo = ic(ANOS_P.flatMap(dif)), recente = ic(ANOS_P.filter(a => a >= 2019).flatMap(dif)), conf = ic(dif(2026)), melhoram = ANOS_P.filter(a => media(dif(a)) < 0).length;
  const eceB = calibracao([...ANOS_P, 2026].flatMap(a => base[a])).ece, eceC = calibracao([...ANOS_P, 2026].flatMap(a => cand[a])).ece;
  const r = { todo, recente, confirma: conf, melhoram, eceBase: eceB, eceCand: eceC, a: recente.hi < 0, b: !(todo.lo > 0), c: conf.media <= 0, d: eceC - eceB <= 0.005 };
  r.passa = r.a && r.b && r.c && r.d; saida.comparacoes[nome] = r;
  p(`  ${nome.padEnd(10)} 2007–25 ${f4(todo.media)} [${f4(todo.lo)}; ${f4(todo.hi)}] · melhora em ${melhoram} de ${ANOS_P.length} · 2019–25 ${f4(recente.media)} [${f4(recente.lo)}; ${f4(recente.hi)}] · 2026 ${f4(conf.media)} [${f4(conf.lo)}; ${f4(conf.hi)}] · calibração ${(100 * eceB).toFixed(2)} → ${(100 * eceC).toFixed(2)} pp`);
  return r;
};
p('\nBrier, jogo a jogo (negativo = a candidata prevê melhor):');
const rFP = comparar('FP × G4', P.FP, P.G4), rE3 = comparar('E3 × G4', P.E3, P.G4);
comparar('G4 × base', P.G4, P.base); comparar('FP × base', P.FP, P.base); comparar('E3 × base', P.E3, P.base);
p(`\nRégua (melhorar contra o G4): FP (a) ${rFP.a ? 'sim' : 'NÃO'} (b) ${rFP.b ? 'sim' : 'NÃO'} (c) ${rFP.c ? 'sim' : 'NÃO'} (d) ${rFP.d ? 'sim' : 'NÃO'} → ${rFP.passa ? 'PASSA' : 'não passa'} · E3 (a) ${rE3.a ? 'sim' : 'NÃO'} (b) ${rE3.b ? 'sim' : 'NÃO'} (c) ${rE3.c ? 'sim' : 'NÃO'} (d) ${rE3.d ? 'sim' : 'NÃO'} → ${rE3.passa ? 'PASSA' : 'não passa'}`);
const passam = [['FP', rFP], ['E3', rE3]].filter(([, r]) => r.passa).sort((x, y) => x[1].recente.media - y[1].recente.media);
saida.escolhida = passam[0]?.[0] || null; p(`→ ${saida.escolhida ? `${saida.escolhida} pode substituir o G4 (decisão do dono)` : 'o G4 fica'}`);
fs.writeFileSync(path.join(RAIZ, 'eval/out/flamengo_palmeiras.txt'), L.join('\n') + '\n');
fs.writeFileSync(path.join(RAIZ, 'eval/out/flamengo_palmeiras.json'), JSON.stringify(saida, null, 1) + '\n');
