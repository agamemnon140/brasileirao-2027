// O ranking da CBF ano a ano: a reconstrução tem de dar o total publicado, e as peças dela
// (ordem, mata-mata, fases da Copa do Brasil) têm de fazer o que dizem.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { reconstruir, conferir, lerDoRepositorio, ordenar, campanha, vencedor, copaDoBrasil, serieD, total2026, chaveDoNome, normalizar, MANUAL, COPA_ATE_2025, ANOS } from '../scripts/fontes/ranking_ano_a_ano.mjs';
import { RNC } from '../engine/ano2028.mjs';

const ler = f => JSON.parse(fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8'));
const publicado = ler('data/2027/fontes/rnc_2026_publicado.json'), gravado = ler('data/2027/fontes/ranking_ano_a_ano.json');
const R = reconstruir(), C = conferir(R.clubes, publicado);
const j = (grupo, casa, fora, gc, gf, extra = {}) => ({ grupo, familia: grupo.replace(/GRUPO\s*/i, '').replace(/\d+$/, '').trim() || grupo, numero: +(grupo.replace(/\D/g, '') || 0), casa, fora, gc, gf, pc: 0, pf: 0, data: '2020-01-01', uf: 'SP', ...extra });

test('RNC 2026: o total refeito dos jogos é o publicado pela CBF, clube a clube, sem sobra', () => {
  assert.equal(publicado.clubes.length, 235);
  assert.equal(C.casados, 235, JSON.stringify(C.semPar));
  assert.deepEqual(C.divergem, []);
  assert.deepEqual(C.sobra, [], 'clube com pontos de 2021 a 2025 que a CBF não lista');
  assert.deepEqual(R.avisos, []);
  // a conferência compara de fato: um ponto a mais num ano qualquer tem de aparecer
  const copia = new Map([...reconstruir().clubes].map(([k, c]) => [k, { ...c, pontos: { ...c.pontos } }]));
  copia.get('20016').pontos[2023] += 1; // Flamengo
  assert.deepEqual(conferir(copia, publicado).divergem.map(d => [d.clube, d.refeito - d.publicado]), [['Flamengo/RJ', 3]]);
});

test('o arquivo gravado é o que o script produz hoje, e cada total vem dos pontos de cada ano', () => {
  assert.equal(gravado.conferencia.rnc2026.conferem, 235);
  const por = new Map(gravado.clubes.map(c => [c.cbf[0], c]));
  assert.equal(por.size, gravado.clubes.length);
  assert.equal(por.size, R.clubes.size);
  for (const [chave, c] of R.clubes) assert.deepEqual(por.get(chave).pontos, Object.fromEntries(ANOS.map(a => [a, c.pontos[a]])), 'rode `node scripts/fontes/ranking_ano_a_ano.mjs`: ' + chave);
  const linha = n => publicado.clubes.find(r => r.nome === n).pontos, clube = n => gravado.clubes.find(c => c.nome === n);
  for (const n of ['Flamengo', 'Atlético-MG', 'Sergipe', 'Nova Venécia', 'Santana']) assert.equal(total2026(clube(n).pontos), linha(n), n);
  // quem caiu na preliminar da Série D de 2021 tem só aqueles 10 pontos
  assert.equal(clube('Santana').pontos[2021], 10);
  assert.equal(clube('Flamengo').de[2022], 'A5 + Copa titulo');
  assert.deepEqual(clube('Flamengo').pontos, { 2021: 1090, 2022: 1152, 2023: 1040, 2024: 1200, 2025: 1000, 2026: 1000 });
});

test('2026: Mirassol à frente do Grêmio pelos cartões, Goiatuba no acesso, final da Copa do Brasil em aberto', () => {
  const clube = n => gravado.clubes.find(c => c.nome === n);
  assert.match(clube('Mirassol').de[2026], /^A15/); assert.match(clube('Grêmio').de[2026], /^A16/);
  assert.match(clube('Goiatuba').de[2026], /^D[56]\b/); assert.match(clube('São José').de[2026], /^D[78]\b/);
  assert.match(clube('Maringá').de[2026], /^C1 /);
  const pend = gravado.pendencias.filter(p => p.ano === 2026);
  if (pend.length) {
    assert.deepEqual(pend.map(p => p.clube).sort(), ['Grêmio', 'Palmeiras']);
    assert.equal(pend[0].pontosAMaisSeCampeao, RNC.copa.titulo - RNC.copa.final);
    assert.equal(clube('Palmeiras').pontos[2026], 640 + RNC.copa.final, 'finalista entra com os pontos de vice até a final ser jogada');
  } else assert.ok(gravado.clubes.some(c => /Copa titulo/.test(c.de[2026] || '')));
});

test('todo fato fora dos jogos está na lista e serve a algum clube', () => {
  const ids = new Set([...R.clubes.values()].flatMap(c => c.ids));
  for (const g of MANUAL.mesmoClube) { assert.ok(g.length >= 2 && g.every(id => ids.has(id)), 'união sem uso: ' + g); }
  assert.equal(new Set(MANUAL.mesmoClube.flat()).size, MANUAL.mesmoClube.flat().length, 'id em duas uniões');
  for (const id of Object.keys(MANUAL.nomeNoRnc)) assert.ok(R.clubes.has(id), 'nomeNoRnc sem clube: ' + id);
  for (const id of Object.keys(MANUAL.nomeDoId)) { assert.ok(R.clubes.has(id), 'nomeDoId sem clube: ' + id); assert.equal(R.clubes.get(id).rnc2026, undefined, 'nomeDoId é só para quem está fora do RNC 2026: ' + id); }
  // sem a correção do Sergipe na Copa do Brasil de 2021, ele (e só ele) deixa de fechar
  const semCorrecao = { ...MANUAL, correcoes: [] };
  const sem = reconstruir((comp, ano) => ler(`data/cbf/${comp}/${ano}.json`).jogos.map(x => normalizar(x, comp, ano, semCorrecao)), { manual: semCorrecao });
  assert.deepEqual(conferir(sem.clubes, publicado).divergem.map(d => [d.clube, d.refeito - d.publicado]), [['Sergipe/SE', -25]]);
});
test('ordem: pontos, vitórias, saldo, gols; depois o confronto direto; depois a ordem escrita ou um aviso', () => {
  const jogos = [j('A', 'x', 'y', 1, 0), j('A', 'y', 'x', 0, 0), j('A', 'x', 'z', 0, 2), j('A', 'z', 'y', 0, 2), j('A', 'y', 'z', 0, 0), j('A', 'z', 'x', 0, 0)];
  const T = campanha(jogos); // x: 5 pts, y: 5 pts, z: 5 pts; saldos x -1, y +1, z 0
  assert.deepEqual(ordenar(['x', 'y', 'z'], T, { jogos }), ['y', 'z', 'x']);
  const igual = [j('A', 'a', 'b', 1, 0), j('A', 'b', 'a', 1, 0)], avisos = [];
  ordenar(['a', 'b'], campanha(igual), { jogos: igual, avisos, rotulo: 'teste' });
  assert.equal(avisos.length, 1, 'iguais em tudo e no confronto direto: avisa em vez de escolher');
  assert.deepEqual(ordenar(['a', 'b'], campanha(igual), { jogos: igual, forcados: [['b', 'a']] }), ['b', 'a']);
  // a e b iguais em pontos (4), vitórias (1), saldo (0) e gols (1); a venceu b e empatou a volta
  const direto = [j('A', 'a', 'b', 1, 0), j('A', 'b', 'a', 0, 0), j('A', 'a', 'c', 0, 1), j('A', 'b', 'c', 1, 0)];
  assert.deepEqual(ordenar(['c', 'b', 'a'], campanha(direto), { jogos: direto }), ['a', 'b', 'c']);
});

test('mata-mata: agregado, pênaltis e a fase em que cada um caiu na Copa do Brasil', () => {
  assert.equal(vencedor([j('G1', 'a', 'b', 1, 0), j('G1', 'b', 'a', 2, 0)]), 'b');
  assert.equal(vencedor([j('G1', 'a', 'b', 1, 0), j('G1', 'b', 'a', 1, 0, { pc: 3, pf: 4 })]), 'a');
  assert.equal(vencedor([j('G1', 'a', 'b', 1, 0), j('G1', 'b', 'a', 1, 0)]), null);
  assert.equal(vencedor([j('G1', 'a', 'b', null, null)]), null);
  for (const ano of [2021, 2025, 2026]) {
    const fases = copaDoBrasil(lerDoRepositorio('CB', ano), { ano }), conta = {};
    for (const f of Object.values(fases)) conta[f] = (conta[f] || 0) + 1;
    if (ano < 2026) assert.deepEqual(conta, { fase1: 40, fase2: 20, fase3: 16, oitavas: 8, quartas: 4, semi: 2, final: 1, titulo: 1 }, String(ano));
    else assert.deepEqual({ ...conta, finalista: undefined, final: undefined, titulo: undefined }, { fase1: 14, fase2: 44, fase3: 24, fase4: 12, fase5: 16, oitavas: 8, quartas: 4, semi: 2, finalista: undefined, final: undefined, titulo: undefined });
  }
  assert.throws(() => copaDoBrasil(lerDoRepositorio('CB', 2025).slice(3), { ano: 2025 }), /confrontos/);
  assert.equal(COPA_ATE_2025.oitavas, 200); assert.equal(RNC.copa.oitavas, 300);
});

test('Série D: faixas pela fase em que caiu, a de 2026 com o playoff de acesso', () => {
  const d25 = serieD(lerDoRepositorio('D', 2025), { ano: 2025 }), d26 = serieD(lerDoRepositorio('D', 2026), { ano: 2026, decididos: MANUAL.decididos }), d21 = serieD(lerDoRepositorio('D', 2021), { ano: 2021 });
  assert.equal(d25.ordem.length, 64); assert.equal(new Set(d25.ordem).size, 64); assert.deepEqual(d25.preliminar, []);
  assert.equal(d26.ordem.length, 96); assert.equal(new Set(d26.ordem).size, 96);
  assert.equal(d21.ordem.length, 64); assert.equal(d21.preliminar.length, 4);
  assert.throws(() => serieD(lerDoRepositorio('D', 2026), { ano: 2026 }), /F03/, 'sem a decisão escrita, o confronto sem pênaltis não passa');
  assert.equal(chaveDoNome('Ipatinga SAF'), chaveDoNome('Ipatinga'));
});
