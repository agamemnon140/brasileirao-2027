// A base dos backtests tem de fechar com os regulamentos: se a identidade dos clubes errar,
// um rebaixado vira "estreante" e a força de partida sai torta sem ninguém ver.
import test from 'node:test';
import assert from 'node:assert/strict';
import { carregarBrasil, SERIES } from '../eval/lib/dados.mjs';
import { carregarContinentais } from '../eval/lib/continentais.mjs';

const B = carregarBrasil();

test('cada série tem o número de clubes do regulamento em cada ano', () => {
  for (let a = 2021; a <= 2026; a++) {
    const n = Object.fromEntries(SERIES.map(s => [s, Object.values(B.serieDe[a]).filter(v => v === s).length]));
    assert.deepEqual(n, { A: 20, B: 20, C: 20, D: a === 2021 ? 68 : a === 2026 ? 96 : 64 }, `ano ${a}`);
  }
});

test('acessos e descensos fecham: 4 sobem e 4 caem em cada divisa, ninguém estreia fora da Série D', () => {
  for (let a = 2022; a <= 2026; a++) {
    const t = {};
    for (const c of Object.keys(B.serieDe[a])) { const s = B.situacao(c, a); t[`${s.div}:${s.tipo}`] = (t[`${s.div}:${s.tipo}`] || 0) + 1; }
    for (const k of ['A:subiu', 'B:caiu', 'B:subiu', 'C:caiu', 'C:subiu', 'D:caiu']) assert.equal(t[k], 4, `${k} em ${a}`);
    for (const s of ['A', 'B', 'C']) assert.equal(t[`${s}:novo`] || 0, 0, `estreante na Série ${s} em ${a}`);
  }
});

test('identidade: nenhum clube com dois ids na mesma competição do mesmo ano, todos com UF', () => {
  assert.deepEqual(B.aliases.conflitos, []);
  const semUf = [...new Set(B.jogos.flatMap(g => [g.casa, g.fora]))].filter(c => !B.uf[c]);
  assert.deepEqual(semUf, []);
  // homônimos que NÃO podem ser o mesmo clube
  const raizDe = nome => new Set(Object.values(B.aliases.perfil).filter(p => p.nome === nome).map(p => B.raiz(p.id)));
  assert.ok(raizDe('Vasco da Gama').size >= 1);
  const botafogos = new Set(Object.values(B.aliases.perfil).filter(p => /^botafogo/i.test(p.nome)).map(p => `${B.raiz(p.id)}|${p.uf}`));
  assert.ok(new Set([...botafogos].map(x => x.split('|')[1])).size === new Set([...botafogos].map(x => x.split('|')[0])).size, 'um Botafogo por estado');
});

test('jogos por competição e ano', () => {
  const n = (comp, ano) => B.jogos.filter(g => g.comp === comp && g.ano === ano && g.gc !== null).length;
  for (let a = 2022; a <= 2025; a++) assert.deepEqual([n('A', a), n('B', a), n('C', a), n('D', a), n('CB', a)], [380, 380, 216, 510, 122], `ano ${a}`);
});

test('copas continentais: 312 jogos por ano, todo clube com país e ordem', () => {
  const D = carregarContinentais();
  assert.deepEqual(D.avisos, []);
  for (let a = 2022; a <= 2026; a++) {
    assert.equal(D.jogos.filter(g => g.ano === a).length, 312, `ano ${a}`);
    for (const [k, c] of Object.entries(D.clubes[a])) assert.ok(c.pais && c.ord >= 1, `${a} ${k}`);
  }
});

test('copas continentais: todo jogo tem sede com altitude e todo visitante tem casa', () => {
  const D = carregarContinentais();
  assert.deepEqual(D.semCasa, []);
  for (const g of D.jogos) assert.ok(Number.isFinite(g.altSede) && g.subida >= 0, `${g.ano} ${g.casaNome} x ${g.foraNome}`);
  const laPaz = D.jogos.find(g => g.cidade === 'La Paz' && g.foraPais === 'BRA');
  assert.ok(Math.abs(laPaz.subida - 2.14) < 1e-9, 'brasileiro em La Paz sobe 2,14 km acima de 1.500 m');
  assert.ok(D.jogos.filter(g => g.altSede < 1500).every(g => g.subida === 0), 'sem subida em sede baixa');
});

test('Paulistão: 1.184 jogos, clubes ligados ao id da CBF sem confundir homônimos', async () => {
  const { carregarPaulistao } = await import('../eval/lib/paulistao.mjs');
  const P = carregarPaulistao();
  assert.equal(P.jogos.length, 1184);
  assert.equal(P.clubes.size, 39);
  assert.notEqual(P.ids['Portuguesa Santista'], P.ids['Portuguesa-SP']);
  assert.equal(P.ids['Red Bull Bragantino II'], 'sp:Red Bull Bragantino II'); // time B não é o clube
  assert.equal(B.uf[P.ids['Botafogo-SP']], 'SP');
  assert.equal(P.situacao(P.ids.Palmeiras, 2025).div, 'A');
  assert.deepEqual(P.situacao('sp:Juventus', 2025), { div: 'N', ant: 'N', tipo: 'N', dev: 0, uf: 'SP', posAnt: null, devAnt: null, g12: false, g4: 0, intervalo: 111, flaPal: false });
  assert.ok(P.jogos.every(g => /^\d{4}-\d{2}-\d{2}$/.test(g.data) && g.data.slice(0, 4) === String(g.ano)));
});

test('G12: doze clubes, e o rebaixado traz a posição do ano anterior', () => {
  assert.equal(B.grandes.size, 12);
  for (let a = 2022; a <= 2026; a++) for (const c of Object.keys(B.serieDe[a])) { const s = B.situacao(c, a); if (s.div === 'B' && s.tipo === 'caiu') assert.ok(s.posAnt >= 17 && s.posAnt <= 20, `${B.nomes[c]} ${a}: ${s.posAnt}`); }
});
