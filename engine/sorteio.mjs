// Tabelas provisórias e sorteio de mando, para projetar uma competição antes de a tabela
// oficial sair. Nada aqui é modelo: é só a ordem dos jogos e quem manda.

export const embaralhar = (arr, rnd) => {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

// Rodízio (método do círculo): n times, n − 1 rodadas, todo par uma vez, cada time uma vez
// por rodada. Devolve [[ [a, b], ... ], ...] por rodada, SEM mando: quem aparece primeiro
// alterna de uma rodada para a outra só para equilibrar quando o mando não é sorteado.
export function rodizio(times) {
  const n = times.length;
  if (n % 2) throw new Error('rodízio: número ímpar de times');
  const roda = times.slice(), rodadas = [];
  for (let r = 0; r < n - 1; r++) {
    const jogos = [];
    for (let i = 0; i < n / 2; i++) {
      const a = roda[i], b = roda[n - 1 - i];
      jogos.push((r + i) % 2 === 0 ? [a, b] : [b, a]);
    }
    rodadas.push(jogos);
    roda.splice(1, 0, roda.pop());
  }
  return rodadas;
}

// Turno e returno: a ordem das rodadas é arbitrária (a tabela oficial ainda não saiu), mas o
// conjunto de jogos não é — todo par joga uma vez em cada casa. Serve a Séries A e B.
export function turnoEReturno(times) {
  const ida = rodizio(times), n = ida.length;
  return [
    ...ida.flatMap((jogos, r) => jogos.map(([casa, fora]) => ({ casa, fora, rodada: r + 1 }))),
    ...ida.flatMap((jogos, r) => jogos.map(([fora, casa]) => ({ casa, fora, rodada: n + r + 1 })))
  ];
}

// Turno único sem mando: [{a, b, rodada}]. O mando é sorteado a cada simulação.
export const turnoUnico = times => rodizio(times).flatMap((jogos, r) => jogos.map(([a, b]) => ({ a, b, rodada: r + 1 })));

// Sorteia o mando de todos os confrontos com equilíbrio: cada time manda metade dos seus
// jogos (ou metade arredondada, quando joga um número ímpar). Devolve [[casa, fora]...] na
// ordem de `confrontos`.
//
// Método: percurso de Euler. Num grafo em que todo vértice tem grau par, orientar cada
// aresta no sentido em que um circuito de Euler a percorre dá a todo vértice tantas saídas
// quanto entradas. Vértices de grau ímpar ganham uma aresta para um vértice fictício. No
// fim, inverte tudo com probabilidade 1/2, o que mantém o equilíbrio e torna o mando de cada
// confronto exatamente 50/50.
export function sortearMandos(times, confrontos, rnd = Math.random) {
  const n = times.length, idx = Object.fromEntries(times.map((t, i) => [t, i]));
  const adj = Array.from({ length: n + 1 }, () => []);
  const arestas = confrontos.map(([a, b]) => [idx[a], idx[b]]);
  arestas.forEach(([a, b], k) => { adj[a].push(k); adj[b].push(k); });
  for (let v = 0; v < n; v++) if (adj[v].length % 2) {
    const k = arestas.length;
    arestas.push([n, v]);
    adj[n].push(k);
    adj[v].push(k);
  }
  for (let v = 0; v <= n; v++) adj[v] = embaralhar(adj[v], rnd);
  const usada = new Array(arestas.length).fill(false), origem = new Array(arestas.length).fill(-1);
  const pos = new Array(n + 1).fill(0);
  for (const inicio of embaralhar([...Array(n + 1).keys()], rnd)) {
    const pilha = [inicio];
    while (pilha.length) {
      const v = pilha[pilha.length - 1];
      while (pos[v] < adj[v].length && usada[adj[v][pos[v]]]) pos[v]++;
      if (pos[v] === adj[v].length) { pilha.pop(); continue; }
      const k = adj[v][pos[v]];
      usada[k] = true;
      origem[k] = v;
      pilha.push(arestas[k][0] === v ? arestas[k][1] : arestas[k][0]);
    }
  }
  const inverter = rnd() < 0.5;
  return confrontos.map(([a, b], k) => ((origem[k] === idx[a]) !== inverter ? [a, b] : [b, a]));
}
