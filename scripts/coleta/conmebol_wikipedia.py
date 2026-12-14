#!/usr/bin/env python3
"""Coletor das copas continentais (Libertadores e Sul-Americana) na Wikipédia em inglês.

  python3 scripts/coleta/conmebol_wikipedia.py --anos 2022-2026
  python3 scripts/coleta/conmebol_wikipedia.py --anos 2016-2021     (para o ranking da Conmebol)
  python3 scripts/coleta/conmebol_wikipedia.py --anos 2002-2015 --copas lib --so-equipes
      só a tabela de equipes de cada edição, em data/conmebol/equipes/<copa>_<ano>.json (14/12/2026:
      quem jogou a Libertadores, para eval/libertadores.mjs)

Por que a Wikipédia: o portal de jogos da Conmebol recusa a leitura direta e o site
institucional só entrega os últimos 11 jogos de cada copa (docs/DECISOES.md, sonda de
03/12/2026). Para o HISTÓRICO, a Wikipédia tem todos os jogos com data, mando, placar e a
bandeira do país de cada clube, e a tabela de equipes de cada edição, na ordem das vagas de
cada associação. Conteúdo sob CC BY-SA; aqui só ficam os fatos (jogos e classificação).

Para cada ano e copa lê quatro páginas pela API (action=parse, HTML já renderizado):
  a principal (tabela de equipes), as fases preliminares, a fase de grupos e as fases finais.
De cada "football box" tira data, mandante, visitante, país de cada um e placar. Não usa
modelo de linguagem: é leitura de HTML e conferência de contagens.

Saída: data/conmebol/<lib|sula>/<ano>.json
"""
import argparse, json, os, re, sys, time, urllib.parse, urllib.request
from html.parser import HTMLParser

RAIZ = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
API = 'https://en.wikipedia.org/w/api.php'
UA = 'brasileirao-2027-coleta/1.0 (https://github.com/agamemnon140/brasileirao-2027)'
VAZIAS = {'img', 'br', 'hr', 'input', 'meta', 'link', 'wbr', 'col', 'source'}

# Cada papel com os títulos possíveis, na ordem em que são tentados: os nomes das páginas mudaram
# com o formato. Libertadores até 2016: "first stage" (prévia), "second stage" (os grupos) e
# "knockout stages". Sul-Americana até 2020: sem grupos, com "second stage" (papel `segunda`).
def paginas_de(copa, a):
    if copa == 'lib':
        if a >= 2017:
            return [('principal', [f'{a} Copa Libertadores']), ('preliminar', [f'{a} Copa Libertadores qualifying stages']),
                    ('grupos', [f'{a} Copa Libertadores group stage']), ('finais', [f'{a} Copa Libertadores final stages'])]
        return [('principal', [f'{a} Copa Libertadores']), ('preliminar', [f'{a} Copa Libertadores first stage']),
                ('grupos', [f'{a} Copa Libertadores second stage', f'{a} Copa Libertadores group stage']),
                ('finais', [f'{a} Copa Libertadores final stages', f'{a} Copa Libertadores knockout stages', f'{a} Copa Libertadores knockout stage'])]
    meio = [('grupos', [f'{a} Copa Sudamericana group stage'])] if a >= 2021 else [('segunda', [f'{a} Copa Sudamericana second stage'])]
    return [('principal', [f'{a} Copa Sudamericana']), ('preliminar', [f'{a} Copa Sudamericana first stage'])] + meio + \
           [('finais', [f'{a} Copa Sudamericana final stages', f'{a} Copa Sudamericana knockout stages', f'{a} Copa Sudamericana knockout stage'])]


def ler(titulo, tentativas=4):
    q = urllib.parse.urlencode({'action': 'parse', 'page': titulo, 'prop': 'text', 'format': 'json', 'formatversion': '2', 'redirects': '1'})
    erro = None
    for t in range(1, tentativas + 1):
        try:
            req = urllib.request.Request(API + '?' + q, headers={'User-Agent': UA})
            with urllib.request.urlopen(req, timeout=60) as r:
                j = json.loads(r.read().decode('utf-8'))
            if 'error' in j:
                return None, j['error'].get('info', 'erro')
            return j['parse']['text'], j['parse'].get('title', titulo)
        except Exception as e:  # rede: tenta de novo
            erro = e
            time.sleep(2 * t)
    raise RuntimeError(f'falha ao ler {titulo}: {erro}')


def limpo(s):
    s = re.sub(r'\[[^\]]{1,6}\]', '', s or '')           # notas de rodapé [a], [12]
    return re.sub(r'\s+', ' ', s.replace('\xa0', ' ')).strip()


class Caixas(HTMLParser):
    """Extrai as 'football boxes' na ordem do documento, com o título da seção de cada uma."""

    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.titulos = {'h2': '', 'h3': '', 'h4': ''}
        self.cab = None                # captura de título em andamento
        self.cap = None                # captura de um campo da caixa
        self.pilha = []                # (tag, marca) dentro da captura
        self.pend = {}                 # data vista antes do mandante
        self.cur = None
        self.recs = []

    def _marca(self, m):
        return any(x[1] == m for x in self.pilha)

    def _abre(self, tipo, tag):
        self.cap = {'tipo': tipo, 'tag': tag, 'texto': '', 'link': None, 'pais': None, 'iso': None}
        self.pilha = [(tag, None)]

    def _fecha(self):
        c = self.cap
        self.cap, self.pilha = None, []
        t = limpo(c['texto'])
        if c['tipo'] == 'data':
            self.pend = {'data_texto': t, 'data': c['iso']}
        elif c['tipo'] == 'casa':
            if self.cur and self.cur.get('fora'):
                self.recs.append(self.cur)
            self.cur = {'secao': [self.titulos['h2'], self.titulos['h3'], self.titulos['h4']], **self.pend,
                        'casa': t, 'casaArtigo': c['link'], 'casaPais': c['pais']}
            self.pend = {}
        elif c['tipo'] == 'placar' and self.cur is not None:
            self.cur['placar'] = t
        elif c['tipo'] == 'fora' and self.cur is not None:
            self.cur.update({'fora': t, 'foraArtigo': c['link'], 'foraPais': c['pais']})
        elif c['tipo'] == 'local' and self.cur is not None and self.cur.get('fora') and not self.cur.get('local'):
            self.cur['local'] = t          # "Estádio, Cidade", como está na caixa

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        cls = (a.get('class') or '').split()
        if self.cap is None:
            if tag in self.titulos:
                self.cab = {'tag': tag, 'texto': ''}
                return
            tipo = 'casa' if 'fhome' in cls else 'fora' if 'faway' in cls else 'placar' if 'fscore' in cls else 'data' if 'fdate' in cls else None
            if tipo is None and 'location' in (a.get('itemprop') or '').split():
                tipo = 'local'
            if tipo and tag not in VAZIAS:
                self._abre(tipo, tag)
            return
        if tag == 'img':
            if self._marca('bandeira') and not self.cap['pais']:
                self.cap['pais'] = a.get('alt') or a.get('title')
            return
        if tag in VAZIAS:
            return
        marca = 'bandeira' if 'flagicon' in cls else 'iso' if any(x in cls for x in ('bday', 'dtstart')) else 'oculto' if (a.get('style') or '').replace(' ', '').find('display:none') >= 0 else None
        if tag == 'a':
            if self._marca('bandeira') or marca == 'bandeira':
                if not self.cap['pais']:
                    self.cap['pais'] = a.get('title')
            elif not self.cap['link'] and a.get('title'):
                self.cap['link'] = a.get('title')
        self.pilha.append((tag, marca))

    def handle_endtag(self, tag):
        if self.cab and tag == self.cab['tag']:
            t = limpo(self.cab['texto'])
            self.titulos[tag] = t
            if tag == 'h2':
                self.titulos['h3'] = self.titulos['h4'] = ''
            elif tag == 'h3':
                self.titulos['h4'] = ''
            self.cab = None
            return
        if self.cap is None or tag in VAZIAS:
            return
        for i in range(len(self.pilha) - 1, -1, -1):          # fecha até a tag correspondente
            if self.pilha[i][0] == tag:
                del self.pilha[i:]
                break
        if not self.pilha:
            self._fecha()

    def handle_data(self, data):
        if self.cab is not None:
            self.cab['texto'] += data
        if self.cap is None:
            return
        if self._marca('iso'):
            if not self.cap['iso'] and re.match(r'\d{4}-\d{2}-\d{2}', data.strip()):
                self.cap['iso'] = data.strip()[:10]
            return
        if self._marca('bandeira') or self._marca('oculto'):
            return
        self.cap['texto'] += data

    def fim(self):
        if self.cur and self.cur.get('fora'):
            self.recs.append(self.cur)
        return self.recs


class Tabelas(HTMLParser):
    """Todas as tabelas 'wikitable' como listas de linhas; cada célula com texto, bandeira e spans."""

    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.tabs, self.nivel, self.tab, self.linha, self.cel = [], 0, None, None, None
        self.bandeira = 0

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        cls = (a.get('class') or '').split()
        if tag == 'table':
            self.nivel += 1
            if self.nivel == 1 and 'wikitable' in cls:
                self.tab = []
            return
        if self.tab is None or self.nivel != 1:
            return
        if tag == 'tr':
            self.linha = []
        elif tag in ('td', 'th') and self.linha is not None:
            num = lambda v: int(re.match(r'\d+', v).group()) if v and re.match(r'\d+', v) else 1
            self.cel = {'th': tag == 'th', 'texto': '', 'pais': None, 'link': None, 'rs': num(a.get('rowspan')), 'cs': num(a.get('colspan'))}
        elif self.cel is not None:
            if tag == 'span' and 'flagicon' in cls:
                self.bandeira += 1
            elif tag == 'img' and self.bandeira and not self.cel['pais']:
                self.cel['pais'] = a.get('alt') or a.get('title')
            elif tag == 'a' and not self.bandeira and not self.cel['link'] and a.get('title'):
                self.cel['link'] = a.get('title')
            elif tag == 'br':
                self.cel['texto'] += ' '

    def handle_endtag(self, tag):
        if tag == 'table':
            if self.nivel == 1 and self.tab is not None:
                self.tabs.append(self.tab)
                self.tab = None
            self.nivel = max(0, self.nivel - 1)
            return
        if self.tab is None or self.nivel != 1:
            return
        if tag in ('td', 'th') and self.cel is not None:
            self.cel['texto'] = limpo(self.cel['texto'])
            self.linha.append(self.cel)
            self.cel, self.bandeira = None, 0
        elif tag == 'tr' and self.linha is not None:
            if self.linha:
                self.tab.append(self.linha)
            self.linha = None
        elif tag == 'span' and self.bandeira:
            self.bandeira = max(0, self.bandeira - 1)

    def handle_data(self, data):
        if self.cel is not None and not self.bandeira:
            self.cel['texto'] += data


def grade(tab):
    """Desfaz rowspan/colspan: devolve linhas de células, todas com o mesmo número de colunas."""
    out, pend = [], {}
    for linha in tab:
        g, c, it = [], 0, iter(linha)
        while True:
            if c in pend:
                cel, resta = pend[c]
                g.append(cel)
                if resta > 1:
                    pend[c] = (cel, resta - 1)
                else:
                    del pend[c]
                c += 1
                continue
            cel = next(it, None)
            if cel is None:
                if any(k > c for k in pend):
                    g.append(None)
                    c += 1
                    continue
                break
            for _ in range(cel['cs']):
                g.append(cel)
                if cel['rs'] > 1:
                    pend[c] = (cel, cel['rs'] - 1)
                c += 1
        out.append(g)
    return out


def equipes(html):
    """Tabela de equipes da página principal: associação, clube, fase de entrada, como se classificou.
    A ordem dentro de cada associação é a ordem das vagas."""
    p = Tabelas()
    p.feed(html)
    achadas, cabecalhos = [], []
    for tab in p.tabs:
        g = grade(tab)
        if not g:
            continue
        cab = [c['texto'].lower() if c else '' for c in g[0]]
        cabecalhos.append(' | '.join(cab)[:160])
        if not (any('association' in x for x in cab) and any(x.startswith('team') for x in cab)):
            continue
        ia = next(i for i, x in enumerate(cab) if 'association' in x)
        it = next(i for i, x in enumerate(cab) if x.startswith('team'))
        ie = next((i for i, x in enumerate(cab) if 'entry' in x or 'stage' in x), None)
        im = next((i for i, x in enumerate(cab) if 'qualif' in x or 'method' in x), None)
        ordem = {}
        for lin in g[1:]:
            if len(lin) <= max(ia, it) or lin[ia] is None or lin[it] is None or lin[it]['th'] and lin[ia]['th'] and lin[it] is lin[ia]:
                continue
            assoc = re.sub(r'\(.*?\)', '', lin[ia]['texto']).strip()
            clube = re.sub(r'\(.*?\)', '', lin[it]['texto']).strip()
            if not assoc or not clube or clube.lower().startswith('team'):
                continue
            ordem[assoc] = ordem.get(assoc, 0) + 1
            achadas.append({'pais': lin[ia]['pais'] or assoc, 'associacao': assoc, 'clube': clube, 'clubeArtigo': lin[it]['link'],
                            'ordem': ordem[assoc], 'vaga': (re.search(r'\((.*?)\)', lin[it]['texto']) or [None, None])[1],
                            'entrada': lin[ie]['texto'] if ie is not None and len(lin) > ie and lin[ie] else None,
                            'metodo': lin[im]['texto'] if im is not None and len(lin) > im and lin[im] else None})
        if achadas:
            break
    return achadas, cabecalhos


def jogos_da(html, papel):
    p = Caixas()
    p.feed(html)
    out = []
    for r in p.fim():
        m = re.search(r'(\d+)\s*[–\-−]\s*(\d+)', r.get('placar') or '')
        out.append({'papel': papel, 'secao': ' / '.join(x for x in r['secao'] if x), 'data': r.get('data'), 'data_texto': r.get('data_texto'),
                    'casa': r['casa'], 'casaArtigo': r.get('casaArtigo'), 'casaPais': r.get('casaPais'),
                    'fora': r['fora'], 'foraArtigo': r.get('foraArtigo'), 'foraPais': r.get('foraPais'),
                    'gc': int(m.group(1)) if m else None, 'gf': int(m.group(2)) if m else None, 'placar': r.get('placar'), 'local': r.get('local')})
    return out


if __name__ == '__main__':
    ap = argparse.ArgumentParser()
    ap.add_argument('--anos', default='2022-2026')
    ap.add_argument('--copas', default='lib,sula')
    ap.add_argument('--saida', default=os.path.join(RAIZ, 'data', 'conmebol'))
    ap.add_argument('--amostra', action='store_true', help='imprime trechos do HTML para depuração')
    ap.add_argument('--so-equipes', action='store_true', help='só a tabela de equipes da página principal')
    a = ap.parse_args()
    a0, a1 = (a.anos.split('-') + [a.anos])[:2]
    falhas = 0
    for copa in a.copas.split(','):
        for ano in range(int(a0), int(a1) + 1):
            jogos, eqs, paginas, cabs = [], [], [], []
            for papel, titulos in paginas_de(copa, ano):
                if a.so_equipes and papel != 'principal':
                    continue
                html, real = None, None
                for titulo in titulos:
                    html, real = ler(titulo)
                    time.sleep(1.0)
                    if html is not None:
                        break
                if html is None:
                    print(f'::warning::{copa} {ano}: página não encontrada: {" | ".join(titulos)} ({real})')
                    falhas += 1
                    continue
                paginas.append(real)
                if papel == 'principal':
                    eqs, cabs = equipes(html)
                    if a.amostra and not eqs:
                        print(f'   tabelas da principal: {cabs[:12]}')
                    continue
                js = jogos_da(html, papel)
                jogos += js
                com_data = sum(1 for j in js if j['data'])
                com_pais = sum(1 for j in js if j['casaPais'] and j['foraPais'])
                com_placar = sum(1 for j in js if j['gc'] is not None)
                print(f'{copa} {ano} {papel:10s}: {len(js):3d} caixas | {com_placar} com placar | {com_data} com data ISO | {com_pais} com os dois países | {real}')
                if a.amostra:
                    for j in js[:2]:
                        print('     ' + json.dumps(j, ensure_ascii=False)[:420])
                    if not js:
                        i = html.find('fhome')
                        print('     sem caixas. Trecho com "fhome": ' + (html[max(0, i - 600):i + 900].replace('\n', ' ') if i >= 0 else 'não há "fhome" na página') [:1500])
            por_pais = {}
            for e in eqs:
                por_pais[e['pais']] = por_pais.get(e['pais'], 0) + 1
            print(f'{copa} {ano} equipes   : {len(eqs)} clubes em {len(por_pais)} associações {dict(sorted(por_pais.items()))}')
            if a.amostra:
                for e in eqs[:3]:
                    print('     ' + json.dumps(e, ensure_ascii=False)[:420])
            if a.so_equipes:
                if not eqs:
                    print(f'::warning::{copa} {ano}: tabela de equipes não encontrada; tabelas: {cabs[:12]}')
                    falhas += 1
                    continue
                destino = os.path.join(a.saida, 'equipes', f'{copa}_{ano}.json')
                os.makedirs(os.path.dirname(destino), exist_ok=True)
                with open(destino, 'w', encoding='utf-8') as f:
                    json.dump({'fonte': 'Wikipédia em inglês (CC BY-SA), API action=parse', 'copa': copa, 'ano': ano, 'paginas': paginas,
                               'lidoEm': time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime()), 'equipes': eqs}, f, ensure_ascii=False, indent=1)
                    f.write('\n')
                continue
            if not jogos:
                falhas += 1
                continue
            destino = os.path.join(a.saida, copa, f'{ano}.json')
            os.makedirs(os.path.dirname(destino), exist_ok=True)
            with open(destino, 'w', encoding='utf-8') as f:
                json.dump({'fonte': 'Wikipédia em inglês (CC BY-SA), API action=parse', 'copa': copa, 'ano': ano, 'paginas': paginas,
                           'lidoEm': time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime()), 'equipes': eqs, 'jogos': jogos}, f, ensure_ascii=False, indent=1)
                f.write('\n')
    if falhas:
        print(f'::error::{falhas} leitura(s) não fecharam')
        sys.exit(1)
