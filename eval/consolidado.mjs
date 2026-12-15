// FECHAMENTO de 03/12/2026: tudo o que foi adotado para o futebol brasileiro e o Paulistão,
// num ajuste só, e a conferência de que as peças juntas não se atrapalham.
//
//   node eval/consolidado.mjs
//
// Peças: o desenho da força de partida (eval/desenho.mjs), o degrau paulista por divisão e o
// desconto do clube de Série A dentro do Paulistão. Replay com Séries A a D, Copa do Brasil e
// Paulistão; todas as competições com peso 1. Contra duas bases, pela régua R1:
//   mínima   só o degrau da divisão, todos iguais dentro dela, sem degrau paulista
//   anterior memória e promovido só na Série A, com degrau paulista (o que tinha passado antes)
// Os parâmetros impressos no fim (ajuste com 2022–2026) são os que valem para 2027.
//
// 14/12/2026: na Série A entra o G4 de quatro anos (vezes no G4 de ano−5 a ano−2, ÷ 4), aprovado
// pelo dono depois de eval/elite.mjs; guardas em eval/memoria_longa.mjs. A linha "fechamento ×
// fechamento de 11/12" é a comparação com o que estava no ar.
//
// 14/12/2026, 11h53: o G4 sai, por decisão do dono ("um G4 em 2022 não tem sentido real para a
// performance deste ano"). No lugar, a memória que cresce quando o intervalo entre os campeonatos
// encurta (memória + intervalo × (150 − dias)/100, eval/memoria_intervalo.mjs) e um bônus para
// Flamengo e Palmeiras. Regra escrita antes de rodar o ajuste: se o erro padrão do coeficiente
// do intervalo no ajuste de 2022–2026 passar de 0,10 (o dobro do da base longa, 0,063; só um
// desses anos tem intervalo curto), a forma vem da base longa (intervalo = 0,524 × memória, a
// razão 0,120/0,229 do ajuste de 2007–2025 com Flamengo e Palmeiras) e o ajuste conjunto dá só
// o nível. A linha "fechamento × fechamento com o G4" é a comparação com o que estava no ar.
//
// 14/12/2026, 12h38: o intervalo sai antes de ir ao ar, por decisão do dono. No ajuste de 2022–2026
// ele deu −0,014 ± 0,097 (só 2026 teve intervalo curto); na Série A de 2022–2026 sozinha, a
// memória que melhor prevê é 0,32 sem o bônus. Ficam a memória de um ano e o bônus de Flamengo e
// Palmeiras (Série A 2022–2026: memória 0,16 e bônus 0,25; fora da amostra −0,0018 [−0,0039;
// +0,0003] contra só memória). O ajuste livre com o intervalo continua impresso, para o registro.
// Pendência: medir receita ou folha salarial no lugar do bônus por nome.
//
// 15/12/2026, 8h56 (dono: "Quero subir a W e manter o desconto como premissa"): os parâmetros de
// 2027 saem do ajuste W de eval/estaduais_simples2.mjs, o mesmo desenho num ajuste só com Séries
// A a D, Copa do Brasil, Paulistão A1 e A2, Carioca, Mineiro e Gaúcho (os quatro estaduais com um
// contexto só). O clube sem série vale o degrau da Série D em todo lugar; sai o degrau paulista
// (C, D, sem série) e o do estadual de 14/12; o efeito do estado (Série D e sem série, pela
// metade) passa a valer também para SP. O desconto do clube da Série A nos estaduais fica por
// decisão do dono (premissa rotulada: na régua falhou por um fio), com o número do ajuste. As
// linhas R1 acima continuam as do fechamento de 14/12 (FINAL), para o registro.
import fs from 'node:fs';
import path from 'node:path';
import { RAIZ, carregarBrasil } from './lib/dados.mjs';
import { preverEstadual, fitDe } from './estadual.mjs';
import { DESENHO, INTENSIDADE } from './desenho.mjs';
import { contextoDe, COL } from './lib/sementes.mjs';
import { regraR1, linhaR1, ANOS_ESCOLHA, ANO_CONFIRMA } from './lib/metricas.mjs';
import { ajuste as ajusteConjunto, modelo } from './estaduais_simples2.mjs';

// 11/12/2026: o degrau paulista da Série B sai (eval/paulistas_bc.mjs: o intervalo do coeficiente
// inclui o zero e a régua R1 não melhora); C, D e sem série ficam.
const TODOS = [...ANOS_ESCOLHA, ANO_CONFIRMA], ANTES = { ...DESENHO, sp: true, spDivs: ['C', 'D', 'N'], spA: true }, COM_G4 = { ...ANTES, elite: true };
const fLivre = fitDe(TODOS, { ...ANTES, intervalo: true, flaPal: true }), FINAL = { ...ANTES, flaPal: true };
console.log(`Registro: o intervalo no ajuste livre de 2022–2026 dá ${fLivre.b[COL.intervalo].toFixed(3)} ± ${fLivre.ep[COL.intervalo].toFixed(3)} (memória ${fLivre.b[COL.memoria.A].toFixed(3)}); fora do motor desde 14/12, 12h38`);
const rodar = (v, opt) => Object.fromEntries(TODOS.map(a => [a, preverEstadual(a, v, opt)]));
const F = rodar(FINAL, { intensidade: INTENSIDADE }), minima = rodar({}), anterior = rodar({ memoria: ['A'], troca: ['subiu|A'], sp: true }), saida = {};
const l = (n, b, f) => { const r = regraR1(F, b, f); saida[n] = r; console.log(linhaR1(n, r)); };
l('fechamento × base mínima [todos os jogos]', minima); l('fechamento × base anterior [todos os jogos]', anterior);
{ const de1112 = rodar(ANTES, { intensidade: INTENSIDADE }); l('fechamento × fechamento de 11/12, sem o G4 nem o que o substituiu [todos os jogos]', de1112); l('   idem [Série A]', de1112, x => x.jogo.comp === 'A'); }
{ const g4 = rodar(COM_G4, { intensidade: INTENSIDADE }); l('fechamento × fechamento com o G4 (o que estava no ar até 14/12) [todos os jogos]', g4); l('   idem [Série A]', g4, x => x.jogo.comp === 'A'); }
for (const [n, f] of [['Série A', 'A'], ['Série B', 'B'], ['Série C', 'C'], ['Série D', 'D'], ['Copa do Brasil', 'CB'], ['Paulistão', 'SP']]) l(`   fechamento × base mínima [${n}]`, minima, x => x.jogo.comp === f);
const fNoAr = fitDe(TODOS, FINAL), f = ajusteConjunto(TODOS, modelo(true)), c = (j, k = 1) => `${f.b[j] * k >= 0 ? '+' : ''}${(f.b[j] * k).toFixed(3)}`, cb = contextoDe(f.b, 'CB'), sp = contextoDe(f.b, 'SP');
// o intervalo de 2027, só para o registro: da última rodada da Série A de 2026 à primeira de 2027
const BR = carregarBrasil(), fim2026 = Math.max(...BR.jogos.filter(g => g.comp === 'A' && g.ano === 2026 && g.rodada === 38).map(g => Date.parse(g.data + 'T12:00:00Z') / 864e5));
const ini2027 = Date.parse(JSON.parse(fs.readFileSync(path.join(RAIZ, 'data/2027/competicoes.json'), 'utf8')).competicoes.find(c => c.id === 'A').datas.rodadas[0] + 'T12:00:00Z') / 864e5, DIAS_2027 = Math.round(ini2027 - fim2026);
saida.intervalo = { livre: [+fLivre.b[COL.intervalo].toFixed(3), +fLivre.ep[COL.intervalo].toFixed(3)], noMotor: false, dias2027: DIAS_2027 };
if (!f.v.nEqD || !f.v.spA || f.v.sp) throw new Error('consolidado: o ajuste de 2027 devia ser W com o desconto');
saida.fechamentoDe14_12 = { degrau: Object.fromEntries(Object.entries(COL.nivel).map(([k, j]) => [k, +fNoAr.b[j].toFixed(3)])), paulista: Object.fromEntries(Object.entries(COL.sp).map(([k, j]) => [k, +fNoAr.b[j].toFixed(3)])) };
const P = { degrau: Object.fromEntries(Object.entries(COL.nivel).map(([k, j]) => [k, +f.b[k === 'N' ? COL.nivel.D : j].toFixed(3)])), serieA: { memoria: +f.b[COL.memoria.A].toFixed(3), flamengoPalmeiras: +f.b[COL.flaPal].toFixed(3), promovido: +f.b[COL.troca['subiu|A']].toFixed(3) },
  serieB: { g12: +f.b[COL.g12B].toFixed(3), rebaixado: +(f.b[COL.troca['caiu|B']] * 0.5).toFixed(3) }, serieD: { rebaixado: +(f.b[COL.troca['caiu|D']] * 0.5).toFixed(3), estreante: +(f.b[COL.troca['novo|D']] * 0.5).toFixed(3) },
  estado: Object.fromEntries(Object.entries(COL.uf).map(([k, j]) => [k, +(f.b[j] * 0.5).toFixed(3)])), descontoSerieANoPaulistao: +f.b[COL.spA].toFixed(3),
  copaDoBrasil: { total: +cb.total.toFixed(2), pesoCasaPelosGols: +cb.pesoCasa.toFixed(3), pesoCasaAdotado: 0.60 }, paulistao: { total: +sp.total.toFixed(2), pesoCasa: +sp.pesoCasa.toFixed(3) }, ridgeUf: f.ridgeUf, jogos: f.jogos };
// Clubes estrangeiros e jogo continental: os números adotados saem do estudo integrado
// (eval/integrado.mjs, ajuste com 2022–2026), que não é refeito aqui. Desde 14/12/2026 da
// partida KG (a KA com o G4 de quatro anos, a do motor; eval/brasil_paises.mjs, D1), e desde a
// mesma manhã da KGF, com a força própria de cada estrangeiro (eval/forca_estrangeiros.mjs): o
// degrau do país passa a ser o do clube sem ponto nas copas, e cada clube soma
// forcaConmebol·√(mil pontos + histórico) (data/2027/clubes.json, campo forcaConmebol).
// Desde 14/12/2026, 11h53, da KIF (a partida do motor sem o G4, com a memória pelo intervalo e o
// bônus de Flamengo e Palmeiras).
const cont = JSON.parse(fs.readFileSync(path.join(RAIZ, 'eval', 'out', 'integrado.json'), 'utf8')).KIF['paises 2022-2026'];
// libertadoresForaBrArg: na Libertadores (e só nela), o clube de fora do Brasil e da Argentina
// joga com −0,10 de força. Não sai do ajuste: é calibrado nas fases finais de dez temporadas e
// nos classificados dos grupos de 2022–2026 (eval/libertadores_degrau.mjs, eval/libertadores_fases.mjs,
// eval/confrontos_libertadores.mjs); entrou por decisão do dono em 14/12/2026.
P.continentais = { total: +cont.total.toFixed(2), pesoCasa: cont.pesoCasa, pais: Object.fromEntries(Object.entries(cont.rho).map(([k, v]) => [k, v.v])), forcaConmebol: cont.forcaConmebol.v, libertadoresForaBrArg: -0.1, altitudePorKm: +cont.altitude.gamaPorKm.toFixed(2), pisoDaAltitude: 1500 };
// Ida e volta (14/12/2026; engine/mataMata.mjs): os números saem dos estudos do jogo de volta,
// ajustados com 2022–2026, que não são refeitos aqui. idaGols = e^κ, a ida com menos gols, passou
// na régua R1 (eval/volta_candidatas.mjs, B). elastico.a: quem está atrás no agregado naquele
// momento marca × e^(a·t) na volta, em 18 blocos de 5 minutos (eval/volta_elastico.mjs, D1); não
// passou na R1 e entrou por decisão do dono, como premissa rotulada.
const VC = JSON.parse(fs.readFileSync(path.join(RAIZ, 'eval', 'out', 'volta_candidatas.json'), 'utf8')), VE = JSON.parse(fs.readFileSync(path.join(RAIZ, 'eval', 'out', 'volta_elastico.json'), 'utf8'));
// idaElastica (14/12/2026, 14h52; eval/ida_empates.mjs, I3): a ida também em blocos, com o mesmo
// elástico; gols = e^δ acerta o nível de gols da ida com ele. Não passou na R1; decisão do dono.
const IE = JSON.parse(fs.readFileSync(path.join(RAIZ, 'eval', 'out', 'ida_empates.json'), 'utf8')).parametros.todos.I3;
if (Math.abs(IE.a - VE.D1_todos.a) > 1e-9) throw new Error('consolidado: o elástico da ida (I3) foi ajustado com outro a que o da volta');
P.mataMata = { idaGols: +Math.exp(VC.parametros['2022-2026'].kappa).toFixed(3), elastico: { a: +VE.D1_todos.a.toFixed(3), blocos: 18 }, idaElastica: { gols: +Math.exp(IE.d).toFixed(3) } };
// Carioca, Mineiro e Gaúcho: de 14/12/2026 (noite) a 15/12 (8h56) o clube sem série desses
// estados levou um degrau próprio (E3, eval/estaduais_rj_mg_rs.mjs). Desde W, vale o degrau da
// Série D, como em todo lugar; os quatro estaduais estão no ajuste.
// Desde 15/12/2026, 10h20 (IE4, eval/paulistas_intensidade.mjs e eval/estaduais_ie4_outros.mjs,
// aprovado pelo dono): dentro do estadual, o efeito do estado do clube da Série D e do sem série
// entra inteiro (no nacional, pela metade). Não é número novo: o motor soma P.estado[uf] de novo.
P.estadual = { estadoInteiro: true };
saida.parametros2027 = P;
console.log(`\nParâmetros para 2027 (ρ; um ajuste só com ${f.jogos} jogos de 2022–2026; já na intensidade adotada):`);
console.log(`  degrau da divisão (A = 0): ${Object.entries(P.degrau).map(([k, v]) => `${k === 'N' ? 'sem série' : k} ${v}`).join('  ')}`);
console.log(`  Série A: memória ${P.serieA.memoria} por ponto por jogo; Flamengo e Palmeiras ${P.serieA.flamengoPalmeiras}; promovido ${P.serieA.promovido}`);
console.log(`  Série B: G12 ${P.serieB.g12} (inteiro); rebaixado ${P.serieB.rebaixado} (metade)`);
console.log(`  Série D: rebaixado ${P.serieD.rebaixado}; estreante ${P.serieD.estreante} (metades)`);
console.log(`  estado, Série D e sem série (metade): ${Object.entries(P.estado).map(([k, v]) => `${k} ${v}`).join(' ')}`);
console.log(`  sem série: o degrau da Série D (W, 15/12) | desconto do clube de Série A nos estaduais (premissa do dono): ${P.descontoSerieANoPaulistao}`);
console.log(`  estrangeiros (média da Série A = 0): ${Object.entries(P.continentais.pais).map(([k, v]) => `${k} ${v}`).join(' ')} | altitude ${P.continentais.altitudePorKm} por km acima de ${P.continentais.pisoDaAltitude} m | jogo continental entre iguais: ${P.continentais.total} gols, mandante ${P.continentais.pesoCasa}`);
console.log(`  Copa do Brasil entre iguais: ${P.copaDoBrasil.total} gols (mando pelos gols ${P.copaDoBrasil.pesoCasaPelosGols}; adotado 0,60) | Paulistão entre iguais: ${P.paulistao.total} gols, mandante ${P.paulistao.pesoCasa}`);
console.log(`  ida e volta: ida com os gols × ${P.mataMata.idaGols} × ${P.mataMata.idaElastica.gols}; nos dois jogos, quem está atrás no placar do confronto × e^(${P.mataMata.elastico.a}·t) em ${P.mataMata.elastico.blocos} blocos`);
fs.writeFileSync(path.join(RAIZ, 'eval', 'out', 'consolidado.json'), JSON.stringify(saida, null, 1) + '\n');
