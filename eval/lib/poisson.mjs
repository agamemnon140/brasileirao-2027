// Regressão de Poisson log-linear por Newton, com penalidade ridge por coeficiente.
//
//   linhas  [{ y, x: [[j, v], ...], w?, o? }]   y = gols; x = variáveis esparsas; w = peso da
//           linha; o = parcela fixa do preditor (força já conhecida, com coeficiente 1)
//   p       número de coeficientes
//   ridge   vetor de p penalidades (0 = livre). A penalidade é 0,5 * ridge[j] * b[j]^2.
//
// É o ajuste dos modelos "de nível" dos estudos: gols = exp(mu + casa + força[próprio] −
// força[adversário]), com a força escrita como soma de degraus e inclinações. Os problemas
// são pequenos (dezenas de coeficientes, dezenas de milhares de linhas), então a hessiana é
// densa e resolvida por eliminação com pivô.

const MINIMO = 1e-8; // segura coeficiente sem dado (uma UF que não aparece no treino)

function resolver(A, b) {
  const n = b.length, M = A.map((l, i) => [...l, b[i]]);
  for (let c = 0; c < n; c++) {
    let piv = c;
    for (let r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[piv][c])) piv = r;
    if (Math.abs(M[piv][c]) < 1e-14) throw new Error('poisson: sistema singular na coluna ' + c);
    [M[c], M[piv]] = [M[piv], M[c]];
    for (let r = c + 1; r < n; r++) {
      const f = M[r][c] / M[c][c];
      if (f) for (let k = c; k <= n; k++) M[r][k] -= f * M[c][k];
    }
  }
  const x = new Array(n).fill(0);
  for (let r = n - 1; r >= 0; r--) { let s = M[r][n]; for (let k = r + 1; k < n; k++) s -= M[r][k] * x[k]; x[r] = s / M[r][r]; }
  return x;
}

// Log-verossimilhança penalizada (a menos da constante −log y!).
export function logVer(linhas, b, ridge = null) {
  let ll = 0;
  for (const r of linhas) {
    let eta = r.o ?? 0; for (const [j, v] of r.x) eta += b[j] * v;
    ll += (r.w ?? 1) * (r.y * eta - Math.exp(eta));
  }
  if (ridge) for (let j = 0; j < b.length; j++) ll -= 0.5 * ridge[j] * b[j] * b[j];
  return ll;
}

export function ajustar(linhas, p, { ridge = null, iter = 60, tol = 1e-10, inicio = null } = {}) {
  const pen = Array.from({ length: p }, (_, j) => Math.max(MINIMO, ridge ? ridge[j] || 0 : 0));
  let b = inicio ? [...inicio] : new Array(p).fill(0);
  let ll = logVer(linhas, b, pen), passos = 0;
  for (; passos < iter; passos++) {
    const g = new Array(p).fill(0), H = Array.from({ length: p }, () => new Array(p).fill(0));
    for (const r of linhas) {
      let eta = r.o ?? 0; for (const [j, v] of r.x) eta += b[j] * v;
      const mu = Math.exp(eta), w = r.w ?? 1, res = w * (r.y - mu), wm = w * mu;
      for (const [j, v] of r.x) { g[j] += res * v; const Hj = H[j], t = wm * v; for (const [k, u] of r.x) Hj[k] += t * u; }
    }
    for (let j = 0; j < p; j++) { g[j] -= pen[j] * b[j]; H[j][j] += pen[j]; }
    const d = resolver(H, g);
    // meio passo enquanto a verossimilhança não subir
    let f = 1, nb, nll;
    for (;;) { nb = b.map((v, j) => v + f * d[j]); nll = logVer(linhas, nb, pen); if (nll >= ll - 1e-12 || f < 1e-6) break; f /= 2; }
    const ganho = nll - ll; b = nb; ll = nll;
    if (Math.abs(ganho) < tol * (1 + Math.abs(ll))) { passos++; break; }
  }
  return { b, logVer: ll, passos };
}

// Erro-padrão pela inversa da hessiana penalizada no ótimo (para dizer o quanto um degrau é firme).
export function errosPadrao(linhas, b, ridge = null) {
  const p = b.length, H = Array.from({ length: p }, () => new Array(p).fill(0));
  for (const r of linhas) {
    let eta = r.o ?? 0; for (const [j, v] of r.x) eta += b[j] * v;
    const wm = (r.w ?? 1) * Math.exp(eta);
    for (const [j, v] of r.x) for (const [k, u] of r.x) H[j][k] += wm * v * u;
  }
  for (let j = 0; j < p; j++) H[j][j] += Math.max(MINIMO, ridge ? ridge[j] || 0 : 0);
  return b.map((_, j) => { const e = new Array(p).fill(0); e[j] = 1; return Math.sqrt(Math.max(0, resolver(H, e)[j])); });
}
