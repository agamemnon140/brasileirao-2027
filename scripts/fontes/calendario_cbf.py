# Calendário do Futebol do Brasil 2027 (CBF, PDF de 09/10/2026) → data/2027/fontes/calendario_cbf.json
#
#   python3 -I scripts/fontes/calendario_cbf.py <o PDF> data/2027/fontes/calendario_cbf.json
#
# O PDF é um quadro: uma coluna por mês, os dias descendo, até seis linhas por dia. O texto sai
# embaralhado se lido corrido; aqui cada palavra é posta na coluna do mês pela posição e cada
# linha pertence ao último número de dia impresso acima dela. Conferências que param o script
# ou viram aviso: os números de dia de cada mês têm de sair 1, 2, 3... sem falha, e o dia da
# semana de cada data tem de bater com o rótulo da linha (segunda a domingo) na margem direita.
# São DATAS-BASE (observação 12 do calendário): a tabela detalhada de cada torneio pode mexer.
import sys, re, json, datetime, calendar, collections, pdfplumber
pg = pdfplumber.open(sys.argv[1]).pages[0]
W = [w for w in pg.extract_words(x_tolerance=1.5, y_tolerance=2) if 100 < w['top'] < 905 and 60 < w['x0'] < 775]
# borda esquerda de cada coluna de mês: onde ficam os números de dia sozinhos
xs = sorted(w['x0'] for w in W if re.fullmatch(r'\d{1,2}([A-Za-z]{3}.*)?', w['text']))
grupos = []
for x in xs:
    if grupos and x - grupos[-1][-1] < 2.5: grupos[-1].append(x)
    else: grupos.append([x])
esq = [g[0] for g in grupos if len(g) >= 20]
assert len(esq) == 12, [(round(g[0], 1), len(g)) for g in grupos if len(g) >= 5]
mes_de = lambda x: max((i + 1 for i in range(12) if esq[i] - 1 <= x), default=None)
SEM = {'Segunda': 0, 'Terça': 1, 'Quarta': 2, 'Quinta': 3, 'Sexta': 4, 'Sábado': 5, 'Domingo': 6}
rot = [(w['top'], SEM[w['text']]) for w in pg.extract_words(x_tolerance=1.5, y_tolerance=2) if w['text'] in SEM and w['x0'] > 775]
COD = ('BSA','BSB','BSC','BSD','CBR','LIB','CSU','EST','REG','REC','SCB','FIF','ELI','INF','ESC','DAT')
itens, avisos, conferidos = [], [], 0
for m in range(1, 13):
    ws = sorted([w for w in W if mes_de(w['x0']) == m], key=lambda w: (w['top'], w['x0']))
    linhas = []
    for w in ws:
        if linhas and abs(w['top'] - linhas[-1][0]['top']) < 2.5: linhas[-1].append(w)
        else: linhas.append([w])
    dias, atual = [], 0
    for ln in linhas:
        ln.sort(key=lambda w: w['x0']); t = [w['text'] for w in ln]
        if ln[0]['x0'] - esq[m - 1] < 2.5:  # começa na borda: é a linha do número do dia
            mm = re.match(rf'^({atual + 1})([A-Za-z]{{3}})?(.*)$', t[0])
            if not mm: avisos.append(('número fora de ordem', m, atual, t[0])); continue
            atual += 1; dias.append(atual); t = [x for x in (mm.group(2), mm.group(3)) if x] + t[1:]
            perto = [r for r in rot if abs(r[0] - ln[0]['top']) < 1.5]
            if perto:
                conferidos += 1
                if perto[0][1] != datetime.date(2027, m, atual).weekday(): avisos.append(('dia da semana', m, atual))
        if not t or not atual: continue
        cod = ''
        if t[0][:3].upper() in COD and (len(t[0]) == 3 or t[0][3:4].isupper() or t[0][3:4] == '-'): cod = t[0][:3].upper(); t = ([t[0][3:]] if len(t[0]) > 3 else []) + t[1:]
        itens.append([datetime.date(2027, m, atual).isoformat(), cod, ' '.join(t)])
    if dias != list(range(1, calendar.monthrange(2027, m)[1] + 1)): avisos.append(('dias do mês', m, len(dias)))
print('avisos', avisos, '| números de dia conferidos com o dia da semana:', conferidos)
# linhas de continuação do bloco de datas-FIFA (ELI) começam na borda sem número: não são dias
assert not [a for a in avisos if a[0] != 'número fora de ordem' or a[3].upper() not in ('E', 'ELI')], avisos
num = lambda t: int(re.search(r'\((\d+)\)', t).group(1)) if re.search(r'\((\d+)\)', t) else None
ligas = {s: {} for s in 'ABCD'}; extras = {s: [] for s in 'ABCD'}; copas = {'CB': [], 'LIB': [], 'SULA': []}; outros = {'estaduais': [], 'regionais': [], 'recopa': [], 'supercopa': []}
FASE = [('Fase 1', 'fase1'), ('Fase 2', 'fase2'), ('Fase 3', 'fase3'), ('Fase 4', 'fase4'), ('Fase 5', 'fase5'), ('Rod.', 'grupos'), ('Play-Off', 'playoff'), ('Oitavas', 'oitavas'), ('Quartas', 'quartas'), ('Semifinal', 'semi'), ('Final', 'final')]
for d, cod, txt in sorted(itens):
    if cod in ('BSA', 'BSB', 'BSC', 'BSD'):
        s_ = cod[2]
        if txt.startswith('BRASILEIRO'): ligas[s_][num(txt)] = d
        else: extras[s_].append({'data': d, 'o que': txt})
    elif cod in ('CBR', 'LIB', 'CSU'):
        t = re.sub(r'^(CBR|LIB|CSU) - ', '', txt); fase = next(f for k, f in FASE if t.startswith(k))
        e = {'data': d, 'fase': fase, 'n': num(t)}
        if fase == 'grupos': e['rodada'] = int(re.search(r'Rod\. (\d)', t).group(1))
        if ' ida' in t: e['perna'] = 'ida'
        if ' vol' in t: e['perna'] = 'volta'
        copas[{'CBR': 'CB', 'LIB': 'LIB', 'CSU': 'SULA'}[cod]].append(e)
    elif cod == 'EST': outros['estaduais'].append(d)
    elif cod == 'REG': outros['regionais'].append(d)
    elif cod == 'REC': outros['recopa'].append(d)
    elif cod == 'SCB': outros['supercopa'].append(d)
# Copa do Brasil: a 5ª fase e as oitavas têm duas janelas de ida e volta (observações 9 e 10)
for fase in ('fase5', 'oitavas'):
    L = [e for e in copas['CB'] if e['fase'] == fase]; assert [e['perna'] for e in L] == ['ida', 'volta', 'ida', 'volta'], L
    for k, e in enumerate(L): e['janela'] = 1 + k // 2
esperado = {'A': 38, 'B': 40, 'C': 31, 'D': 24}
for s_, n in esperado.items(): assert sorted(ligas[s_]) == list(range(1, n + 1)), (s_, sorted(ligas[s_]))
assert [len(copas[c]) for c in ('CB', 'LIB', 'SULA')] == [17, 17, 15] and all(e['n'] == i + 1 for c in copas.values() for i, e in enumerate(c))
saida = {
  '_obs': 'Gerado por scripts/fontes/calendario_cbf.py a partir do PDF da CBF; não editar. Datas-base: a tabela detalhada de cada torneio pode mexer (observação 12 do calendário).',
  'fonte': 'CBF, Calendário do Futebol do Brasil 2027 - Masculino Profissional', 'publicadoEm': '2026-10-09', 'conferido': {'diasDaSemana': conferidos},
  'ligas': {s_: {'rodadas': {str(k): v for k, v in sorted(ligas[s_].items())}, 'marcas': extras[s_]} for s_ in 'ABCD'},
  'copas': copas, **outros,
  'observacoes': {'9': 'Clubes de Série A envolvidos na Recopa Sul-Americana ou na Fase 2 da Libertadores jogam a Fase 5 da Copa do Brasil na 2ª janela (datas-base 07 e 08).', '10': 'Clubes nas oitavas da Copa do Brasil com estádio cedido à Copa do Mundo Feminina jogam na 1ª janela (datas-base 09 e 10).', 'serieB': 'As datas 39 e 40 da Série B são o playoff de acesso (23 e 27/11).', 'serieC': 'As datas 30 e 31 da Série C são a final (24 e 31/10).'}
}
json.dump(saida, open(sys.argv[2], 'w', encoding='utf-8'), ensure_ascii=False, indent=1); open(sys.argv[2], 'a').write('\n')
print('gravado', sys.argv[2], {s_: len(ligas[s_]) for s_ in 'ABCD'}, {c: len(v) for c, v in copas.items()}, 'dias da semana conferidos:', conferidos)
