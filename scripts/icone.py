# Ícone do app: o círculo central do campo com a distribuição das chances dentro dele.
#
#   python3 scripts/icone.py        # grava app/public/icone*.{svg,png} (precisa do rsvg-convert)
#
# Um desenho, três recortes: quadrado cheio (apple-touch-icon e "maskable": o sistema arredonda),
# ladrilho arredondado com folga (ícone comum do manifest e arquivo para o Mac) e quadrado de
# cantos arredondados sem folga (favicon da aba).
import subprocess, pathlib
VERDE, FAIXA, CAL, LIMA = '#0e4a33', '#125a3e', '#f5f8ee', '#c9f0a8'
C, R, T = 512, 300, 36                      # centro, raio do círculo central, espessura da cal
BARRAS = [(-2, 80), (-1, 185), (0, 250), (1, 185), (2, 80)]   # posição e altura, a partir da linha do meio
LARG, VAO = 84, 20
def desenho():
    faixas = ''.join(f'<rect x="{128 * k}" width="128" height="1024" fill="{FAIXA}"/>' for k in range(1, 8, 2))
    barras = ''.join(f'<rect x="{C + k * (LARG + VAO) - LARG / 2}" y="{C - h}" width="{LARG}" height="{h}" rx="10" fill="{LIMA}"/>' for k, h in BARRAS)
    return (f'<rect width="1024" height="1024" fill="{VERDE}"/>{faixas}{barras}'
            f'<path d="M0 {C}H1024" stroke="{CAL}" stroke-width="{T}"/>'
            f'<circle cx="{C}" cy="{C}" r="{R}" fill="none" stroke="{CAL}" stroke-width="{T}"/>')
def svg(recorte):
    if recorte == 'cheio': corpo = desenho()
    elif recorte == 'ladrilho': corpo = f'<defs><clipPath id="c"><rect x="100" y="100" width="824" height="824" rx="186"/></clipPath></defs><g clip-path="url(#c)"><g transform="translate(100 100) scale({824 / 1024})">{desenho()}</g></g>'
    else: corpo = f'<defs><clipPath id="c"><rect width="1024" height="1024" rx="230"/></clipPath></defs><g clip-path="url(#c)">{desenho()}</g>'
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024">{corpo}</svg>\n'
if __name__ == '__main__':
    pub = pathlib.Path(__file__).resolve().parent.parent / 'app' / 'public'
    (pub / 'icone.svg').write_text(svg('aba'))
    for nome, recorte, lado in [('icone-180.png', 'cheio', 180), ('icone-192.png', 'ladrilho', 192), ('icone-512.png', 'ladrilho', 512), ('icone-mascara-512.png', 'cheio', 512), ('icone-1024.png', 'ladrilho', 1024)]:
        subprocess.run(['rsvg-convert', '-w', str(lado), '-h', str(lado), '-o', str(pub / nome)], input=svg(recorte).encode(), check=True)
    print('gravado em', pub)
