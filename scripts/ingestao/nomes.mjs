// Nomes das fontes -> nomes do repositório (14/12/2026). Regra de estaduais_2027 (3): o nome é o de
// data/2027/clubes.json ou de base2028.json; grafia que não se reconhece PARA, em vez de criar um
// clube fantasma.
//
// A tradução procura só entre os participantes da competição (assim "Portuguesa" é Portuguesa-SP
// no Paulistão e Portuguesa-RJ no Carioca). Compara uma forma reduzida dos dois lados: sem acento,
// sem pontuação, sem as siglas de sociedade (SAF, FC, EC, AE, CA...) e sem a UF no fim
// ("Ypiranga" = "Ypiranga-RS", "CRUZEIRO - SAF" = "Cruzeiro"). O que a forma reduzida não resolve
// vai em APELIDOS, escrito à mão a partir do que as fontes escreveram em 2026 e 2027.

const UFS = 'ac al ap am ba ce df es go ma mt ms mg pa pb pr pe pi rj rn rs ro rr sc sp se to'.split(' ');
const SIGLAS = ['saf', 's a f', 'sa', 'fc', 'ec', 'e c', 'sc', 'ac', 'ca', 'ae', 'cr', 'esporte clube', 'futebol clube', 'futebol', 'clube'];

export function reduzir(nome) {
  let s = String(nome || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
    .replace(/['’"]/g, '').replace(/[.\-–_/()]/g, ' ').replace(/\s+/g, ' ').trim();
  for (let mudou = true; mudou;) {
    mudou = false;
    for (const t of SIGLAS) {
      if (s.endsWith(' ' + t)) { s = s.slice(0, -t.length - 1).trim(); mudou = true; }
      if (s.startsWith(t + ' ')) { s = s.slice(t.length + 1).trim(); mudou = true; }
    }
    const ult = s.split(' ').pop();
    if (s.includes(' ') && UFS.includes(ult)) { s = s.slice(0, -ult.length - 1).trim(); mudou = true; }
  }
  return s;
}

// forma reduzida do nome na fonte -> nome do repositório
export const APELIDOS = {
  'vasco da gama': 'Vasco',
  'americano campos': 'Americano',
  'america mineiro': 'América-MG',
  'atletico mineiro': 'Atlético-MG', // na CBF o clube tem dois ids: 20003 e, desde a SAF, 62194
  'athletico paranaense': 'Athletico-PR',
  // Copa do Brasil de 2027, como a API da CBF escreve (1ª fase, lida em 19/12/2026)
  'uniao atletico': 'União Araguainense', 'cap': 'Atlético Piauiense', 'associacao atletica bataguassu': 'Bataguassu', 'uniao sao joao de araras': 'União São João',
  'minas do sul': 'Itabirito', // o clube de Varginha que a FMF lista como Minas do Sul; ESPN e repositório: Itabirito
  'caxias do sul': 'Caxias',
  'gremio novorizontino': 'Novorizontino',
  'brasil pel': 'Brasil-RS',
  'brasil de pelotas': 'Brasil-RS',
  'guarany': 'Guarany de Bagé',
  'inter santa maria': 'Inter de Santa Maria',
  'internacional sm': 'Inter de Santa Maria',
  'boavista': 'Boavista',
  // os seis estaduais de 15/12/2026
  'atletico goianiense': 'Atlético-GO',
  'agro': 'ABECAT', // o clube de Ouvidor mudou de nome: Agro Esporte Clube
  'vitoria': 'Vitória das Tabocas', // só em Pernambuco; na Bahia o Vitória bate pelo próprio nome
  'fluminense': 'Fluminense de Feira', // só na Bahia
  // o Barcelona de Ilhéus virou Feira Forte em novembro de 2026, em parceria com o Feira FC, e joga o
  // Baiano de 2027 com a mesma vaga (na CBF, Feira Forte Club SAF, o mesmo id 57800); a FBF o chama
  // de Feira FC, o ge ainda de Barcelona de Ilhéus
  'barcelona de ilheus': 'Feira Forte', 'feira': 'Feira Forte',
  'decisao goiana': 'Decisão', 'atletico de alagoinhas': 'Atlético-BA', 'porto seguro': 'Porto-BA', 'cefat': 'Tirol',
  // a FPF-PE só mostra o escudo, e o endereço dele traz o id do clube na CBF
  'cbf:20010': 'Sport', 'cbf:20023': 'Náutico', 'cbf:20039': 'Santa Cruz', 'cbf:20112': 'Central', 'cbf:20330': 'Vitória das Tabocas',
  'cbf:21797': 'Petrolina', 'cbf:35743': 'Jaguar', 'cbf:35760': 'Íbis', 'cbf:35768': 'Decisão', 'cbf:55531': 'Retrô', 'cbf:59116': 'Maguary',
};

// participantes: nomes do repositório na competição. Devolve { nome } ou { erro }.
export function tradutor(participantes) {
  const porForma = new Map();
  for (const p of participantes) {
    const k = reduzir(p);
    if (porForma.has(k) && porForma.get(k) !== p) throw new Error(`nomes: ${p} e ${porForma.get(k)} têm a mesma forma reduzida "${k}"`);
    porForma.set(k, p);
  }
  const conjunto = new Set(participantes);
  return nome => {
    if (conjunto.has(nome)) return { nome };
    const k = reduzir(nome);
    if (porForma.has(k)) return { nome: porForma.get(k) };
    const a = APELIDOS[k];
    if (a && conjunto.has(a)) return { nome: a };
    return { erro: `"${nome}" (forma reduzida "${k}") não é participante reconhecido` };
  };
}

// Copa do Brasil: cada jogo da fonte é procurado na chave já sorteada (a tabela da copa no app), e
// o par decide o nome. Entre 128 clubes há formas reduzidas repetidas (Atlético-MG e Atlético-GO
// são "atletico"), mas dentro de um par não. Um nome bate com o do repositório por igualdade, pelo
// id da CBF (NOMES de scripts/compor2027.mjs e o cadastro em clubes.json), pelo nome que a CBF usa (nomeNaCbf), pela forma
// reduzida ou pelos APELIDOS. Devolve { jogo da tabela } ou { erro, foraDaChave }.
export function tradutorPorChave(tabela, { porIdCbf = {}, nomeNaCbf = {} } = {}) {
  const bate = (bruto, id, repo) => bruto === repo || (id && porIdCbf[id] === repo) || nomeNaCbf[repo] === bruto
    || reduzir(bruto) === reduzir(repo) || APELIDOS[reduzir(bruto)] === repo;
  return (j) => {
    const certos = tabela.filter(t => bate(j.casa, j.idCasa, t.casa) && bate(j.fora, j.idFora, t.fora));
    if (certos.length === 1) return { jogo: certos[0] };
    if (certos.length > 1) return { erro: `${j.casa} x ${j.fora} bate com ${certos.length} jogos da chave` };
    const invertido = tabela.find(t => bate(j.casa, j.idCasa, t.fora) && bate(j.fora, j.idFora, t.casa));
    if (invertido) return { erro: `${j.casa} x ${j.fora}: na chave o mando é de ${invertido.casa}` };
    return { erro: `${j.casa} x ${j.fora} não está na chave sorteada`, foraDaChave: true };
  };
}
