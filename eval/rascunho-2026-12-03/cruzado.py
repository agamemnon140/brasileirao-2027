# Rascunho: (M1) degrau entre divisoes medido nos jogos do Paulistao, que cruzam divisoes;
# (M2) o Paulistao do ano diz algo sobre a serie nacional do mesmo ano, alem do ano anterior?
# Nada e gravado em repo nenhum.
import json, glob, math, sys
import numpy as np
R = sys.argv[1].rstrip('/') + '/data/'   # raiz de um checkout do paulistao-2027
ap = json.load(open(R + 'nacional/paulistas.json'))
apel = ap['apelidos']
nac = {}
for arq in sorted(glob.glob(R + 'nacional/classificacoes_*.json')):
    d = json.load(open(arq))
    for chave, linhas in d['classificacoes'].items():
        ano, serie = int(chave[:4]), chave[4]
        for x in linhas:
            c = apel.get(x['n'])
            if c: nac.setdefault(ano, {})[c] = (serie, x['pos'], len(linhas))
jogos = []
for div in ['A1', 'A2']:
    for ano in range(2022, 2027):
        for g in json.load(open(R + f'fpf/{div}/{ano}.json'))['jogos']:
            if g['gc'] is None: continue
            jogos.append(dict(div=div, ano=ano, casa=g['casa'], fora=g['fora'], gc=g['gc'], gf=g['gf'], fase=g['numFase']))
def nivel(clube, ano, div):
    n = nac.get(ano, {}).get(clube)
    return n[0] if n else ('N1' if div == 'A1' else 'N2')
NIV = ['A', 'B', 'C', 'D', 'N1', 'N2']
print(f'{len(jogos)} jogos do Paulistao (A1 e A2, 2022-2026)')
from collections import Counter
cnt = Counter()
for g in jogos:
    a, b = nivel(g['casa'], g['ano'], g['div']), nivel(g['fora'], g['ano'], g['div'])
    cnt[tuple(sorted([a, b], key=NIV.index))] += 1
print('jogos por cruzamento de nivel:', dict(sorted(cnt.items(), key=lambda kv: (NIV.index(kv[0][0]), NIV.index(kv[0][1])))))
clubesNivel = Counter()
for ano in range(2022, 2027):
    cs = {(g['casa'], g['div']) for g in jogos if g['ano'] == ano} | {(g['fora'], g['div']) for g in jogos if g['ano'] == ano}
    for c, dv in cs: clubesNivel[nivel(c, ano, dv)] += 1
print('clubes-ano por nivel:', dict(clubesNivel))

# ---------- M1: Poisson log-linear  gols = exp(mu + h*casa + s[proprio] - s[adversario])
def desenho(js):
    X, y = [], []
    for g in js:
        a, b = nivel(g['casa'], g['ano'], g['div']), nivel(g['fora'], g['ano'], g['div'])
        for (proprio, adv, casa, gols) in [(a, b, 1, g['gc']), (b, a, -1, g['gf'])]:
            x = [1.0, float(casa)] + [0.0] * (len(NIV) - 1)
            if proprio != 'A': x[2 + NIV.index(proprio) - 1] += 1
            if adv != 'A': x[2 + NIV.index(adv) - 1] -= 1
            X.append(x); y.append(gols)
    return np.array(X), np.array(y, float)
def poisson(X, y):
    b = np.zeros(X.shape[1]); b[0] = math.log(max(y.mean(), 0.1))
    for _ in range(60):
        mu = np.exp(X @ b); W = mu; z = X @ b + (y - mu) / mu
        A = X.T @ (W[:, None] * X); nb = np.linalg.solve(A, X.T @ (W * z))
        if np.max(np.abs(nb - b)) < 1e-10: b = nb; break
        b = nb
    mu = np.exp(X @ b); cov = np.linalg.inv(X.T @ (mu[:, None] * X))
    return b, np.sqrt(np.diag(cov)), cov
X, y = desenho(jogos); b, se, cov = poisson(X, y)
mu0, h = b[0], b[1]; s = {'A': 0.0}; ses = {'A': 0.0}
for i, n in enumerate(NIV[1:]): s[n] = b[2 + i]; ses[n] = se[2 + i]
print(f'\nM1: gols por time por jogo {math.exp(mu0):.2f} | mando: fator {math.exp(2*h):.2f} entre casa e fora (fatia de casa {math.exp(h)/(math.exp(h)+math.exp(-h)):.3f})')
def wdl(la, lb, mx=10):
    pa = [math.exp(-la) * la**k / math.factorial(k) for k in range(mx)]; pb = [math.exp(-lb) * lb**k / math.factorial(k) for k in range(mx)]
    w = sum(pa[i] * pb[j] for i in range(mx) for j in range(mx) if i > j); d = sum(pa[i] * pb[i] for i in range(mx)); return w, d, 1 - w - d
print('  forca relativa a um clube de Serie A (s; negativo = mais fraco) e erro-padrao:')
for n in NIV: print(f'    {n:3s} s = {s[n]:+.3f} ± {ses[n]:.3f}')
print('  confronto em campo neutro (gols esperados e V/E/D do de cima):')
T = math.exp(mu0)
for a_, b_ in [('A', 'B'), ('B', 'C'), ('C', 'D'), ('D', 'N1'), ('D', 'N2'), ('A', 'C'), ('A', 'D'), ('A', 'N1')]:
    dlt = s[a_] - s[b_]; la, lb = T * math.exp(dlt), T * math.exp(-dlt); w, d, l = wdl(la, lb)
    # erro-padrao da diferenca
    ia = None if a_ == 'A' else 2 + NIV.index(a_) - 1; ib = 2 + NIV.index(b_) - 1
    v = cov[ib, ib] + (cov[ia, ia] - 2 * cov[ia, ib] if ia is not None else 0)
    print(f'    {a_:2s} x {b_:2s}: razao de gols {math.exp(2*dlt):.2f} (IC95 {math.exp(2*(dlt-1.96*math.sqrt(v))):.2f} a {math.exp(2*(dlt+1.96*math.sqrt(v))):.2f}) | {la:.2f} x {lb:.2f} gols | V {100*w:.0f}% E {100*d:.0f}% D {100*l:.0f}%')

# ---------- M2: residuo de cada clube no Paulistao (pontos por jogo reais - esperados pelo nivel)
res = {}
for g in jogos:
    a, b_ = nivel(g['casa'], g['ano'], g['div']), nivel(g['fora'], g['ano'], g['div'])
    la = math.exp(mu0 + h + s[a] - s[b_]); lb = math.exp(mu0 - h + s[b_] - s[a]); w, d, l = wdl(la, lb)
    pc = 3 if g['gc'] > g['gf'] else 1 if g['gc'] == g['gf'] else 0; pf = 3 if g['gf'] > g['gc'] else 1 if g['gc'] == g['gf'] else 0
    for clube, real, esp in [(g['casa'], pc, 3 * w + d), (g['fora'], pf, 3 * l + d)]:
        r = res.setdefault((clube, g['ano']), [0.0, 0]); r[0] += real - esp; r[1] += 1
ORD = {'A': 0, 'B': 1, 'C': 2, 'D': 3}
linhas = []
for (clube, ano), (sm, n) in res.items():
    if ano > 2025 or clube not in nac.get(ano, {}): continue
    serie, pos, tam = nac[ano][clube]; yv = (pos - 1) / (tam - 1)
    ant = nac.get(ano - 1, {}).get(clube)
    tipo = 'novo' if not ant else 'ficou' if ant[0] == serie else 'caiu' if ORD[ant[0]] < ORD[serie] else 'subiu'
    pprev = (ant[1] - 1) / (ant[2] - 1) if tipo == 'ficou' else 0.0
    linhas.append(dict(clube=clube, ano=ano, serie=serie, y=yv, tipo=tipo, pprev=pprev, rp=sm / n, nj=n))
print(f'\nM2: {len(linhas)} clubes-ano paulistas com serie nacional em 2022-2025 | por serie: {dict(Counter(l["serie"] for l in linhas))} | por origem: {dict(Counter(l["tipo"] for l in linhas))}')
def ols(X, y):
    b = np.linalg.lstsq(X, y, rcond=None)[0]; e = y - X @ b; s2 = e @ e / (len(y) - X.shape[1]); se = np.sqrt(np.diag(s2 * np.linalg.inv(X.T @ X))); return b, se, 1 - (e @ e) / ((y - y.mean()) @ (y - y.mean()))
def roda(ls, rot):
    if len(ls) < 12: print(f'  {rot}: poucos casos ({len(ls)})'); return
    y = np.array([l['y'] for l in ls])
    base = np.array([[1.0, l['pprev'] if l['tipo'] == 'ficou' else 0.0, 1.0 * (l['tipo'] == 'caiu'), 1.0 * (l['tipo'] == 'subiu'), 1.0 * (l['tipo'] == 'novo')] for l in ls])
    base = base[:, [i for i in range(base.shape[1]) if i == 0 or base[:, i].std() > 0]]
    rp = np.array([l['rp'] for l in ls])
    b0, se0, r0 = ols(base, y); b1, se1, r1 = ols(np.column_stack([base, rp]), y)
    c = np.corrcoef(rp, y - base @ b0)[0, 1]
    print(f'  {rot}: n {len(ls)} | R2 so com o ano anterior {r0:.2f} -> com o Paulistao {r1:.2f} | coeficiente do Paulistao {b1[-1]:+.3f} ± {se1[-1]:.3f} (t {b1[-1]/se1[-1]:+.1f}) | correlacao parcial {c:+.2f} | desvio do residuo do Paulistao {rp.std():.2f} ponto por jogo')
    return b1[-1], se1[-1], rp.std()
print('  alvo: percentil da posicao final na serie nacional (0 = campeao, 1 = lanterna); coeficiente negativo = ir bem no Paulistao antecipa ir bem na serie')
roda(linhas, 'todas as series')
roda([l for l in linhas if l['serie'] == 'A'], 'so Serie A')
roda([l for l in linhas if l['serie'] in 'BC'], 'Series B e C')
roda([l for l in linhas if l['serie'] == 'D'], 'so Serie D')
