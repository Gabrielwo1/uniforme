#!/usr/bin/env python3
"""Monta no palco os dois CORTES novos do designer (envio "PASTA ENVIAR PEÇAS SIMULADOR",
2026-12-10): gola V raglan e polo com triângulo.

As peças vêm recortadas ao conteúdo e sem posição, mas são o MESMO render do boneco, a ~3,6×
a resolução do palco. As posições abaixo foram medidas uma vez e ficam aqui gravadas:
  · corpo e cabeça: correlação com as imagens que já estão no palco (0,98–0,99);
  · mangas e punhos da polo: correlação dentro do sombreado do próprio corpo (0,97–0,997);
  · mangas, punhos, cinto raglan e laterais da polo: bordo da peça colado ao bordo da camisola;
  · gola V: bordo de dentro a abraçar o V do pescoço; triângulo: o topo tem a largura do V;
    abas da polo: a ponta de cada lapela no canto do triângulo; golas de trás: pontas no ombro.

Saída: public/moldes/jog/corte-<corte>-<zona>-<lado>.png (tela 1520×2460; RGB = sombreado,
alfa = forma; a `pele` é a cabeça com a cor dela). O motor está em src/lib/kitDemo.ts (CORTES).

Uso: python3 scripts/montar-cortes.py [pasta-do-designer]
"""
import os, sys
import numpy as np
from PIL import Image
from scipy import ndimage as ndi
from importlib import import_module

encolher = import_module('reduzir-cabeca').encolher   # a mesma cabeça menor do jogador

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
J = f'{RAIZ}/public/moldes/jog'
DES = sys.argv[1] if len(sys.argv) > 1 else '/Users/syntax/Downloads/PASTA ENVIAR PEÇAS SIMULADOR'
W, H = 1520, 2460
DECOTE = (650, 398, 880, 500)   # janela do pescoço na tela (abaixo da linha do ombro)
RAIO = 14                       # px: vãos até ~2×RAIO de largura são fechados
# onde cai o canto (0,0) do sombreado do corpo no palco, e a escala fonte → palco
CORPO = {'frente': (384.0, 411.5, 0.2776), 'verso': (291.0, 397.5, 0.2771)}

SOBE_V = 72                     # px da fonte (≈20 no palco): a gola V encosta nas mangas
RF, RV = 'GOLA V RAGLAN', 'GOLA V RAGLAN/COSTAS RAGLAN'
PF, PV = 'GOLA POLO', 'GOLA POLO/COSTAS'


def peca(plana, sombra=None, em=(0, 0), sombra_em=None):
    """(silhueta, sombreado, posição, posição do sombreado) em coordenadas do corpo."""
    return (plana, sombra, em, sombra_em or em)


CORTES = {
    ('raglan', 'frente'): dict(
        corpo=[peca(f'{RF}/CAMISETA FRENTE WBEP', f'{RF}/SOMBREAMENTO CAMISETA FRENTE')],
        manga=[peca(f'{RF}/MANGA RAGLAN ESQUERDA FRENTE WBEP', f'{RF}/SOMBREAMENTO MANGA RAGLAN ESQUERDA FRENTE WBEP', (1, -66)),
               peca(f'{RF}/MANGA RAGLAN DIREITA FRENTE WBEP', f'{RF}/SOMBREAMENTO MANGA RAGLAN DIREITA FRENTE WBEP', (1548, -74))],
        punhos=[peca(f'{RF}/TIRA MANGA ESQUERDA', em=(1, 1285)), peca(f'{RF}/TIRA MANGA DIREITA', em=(2074, 1184))],
        cinto=[peca(f'{RF}/TIRA CAMISETA CINTO FRENTE', em=(399, 2838))],
        gola=[peca(f'{RF}/GOLA FRENTE CAMISETA RAGLAN', f'{RF}/SOMBREAMENTO GOLA FRENTE RAGLAN', (814, 156 - SOBE_V))],
        pele=(f'{RF}/CABEÇA E PESCOÇO FRENTE MODELO RAGLAN GOLA V', 568.6, 16.5, 0.279),
    ),
    ('raglan', 'verso'): dict(
        corpo=[peca(f'{RV}/CAMISETA COSTAS RAGLAN', f'{RV}/SOMBREAMENTO CAMISETA COSTAS RAGLAN')],
        manga=[peca(f'{RV}/MANGA ESQUERDA COSTAS RAGLAN', f'{RV}/SOMBREAMENTO MANGA ESQUERDA COSTAS RAGLAN', (14, -12)),
               peca(f'{RV}/MANGA DIREITA COSTAS RAGLAN', f'{RV}/SOMBREAMENTO MANGA DIREITA COSTAS RAGLAN', (1541, -4))],
        punhos=[peca(f'{RV}/TIRA MANGA ESQUERDA COSTAS', em=(15, 1357)), peca(f'{RV}/TIRA MANGA DIREITA COSTAS', em=(2141, 1376))],
        cinto=[peca(f'{RV}/CINTO TIRA COSTAS RAGLAN', em=(494, 2924))],
        gola=[peca(f'{RV}/GOLA COSTAS RAGLAN', f'{RV}/SOMBREAMENTO GOLA COSTAS RAGLAN', (948, -4))],
        pele=(f'{RF}/PESCOÇO E CABEÇA COSTAS', 347.9, 24.1, 0.2775),
    ),
    ('polo', 'frente'): dict(
        corpo=[peca(f'{PF}/CAMISETA FRENTE POLO', f'{PF}/SOMBREAMENTO CAMISETA FRENTE POLO', (0, -40), (0, 0))],
        manga=[peca(f'{PF}/MANGA ESQUERDA FRENTE POLO', f'{PF}/SOMBREAMENTO MANGA ESQUERDA FRENTE', (6, 293)),
               peca(f'{PF}/MANGA DIREITA FRENTE POLO', f'{PF}/SOMBREAMENTO MANGA DIREITA FRENTE', (2043, 227))],
        punhos=[peca(f'{PF}/TIRA MANGA ESQUERDA FRENTE POLO', em=(6, 1172)), peca(f'{PF}/TIRA MANGA DIREITA FRENTE POLO', em=(2079, 1081))],
        lateral=[peca(f'{PF}/EFEITO CAMISETA FRENTE POLO EMBAIXO ESQUERDA', em=(398, 2003)),
                 peca(f'{PF}/EFEITO CAMISETA FRENTE POLO EMBAIXO DIREITA', em=(1810, 2006))],
        triangulo=[peca(f'{PF}/TRIANGULO FRENTE GOLA POLO', f'{PF}/SOMBREAMENTO TRIANGULO FRENTE GOLA POLO', (1036, 358))],
        gola=[peca(f'{PF}/GOLA ESQUERDA FRENTE POLO', f'{PF}/SOMBREAMENTO GOLA ESQUERDA FRENTE POLO', (757, -52)),
              peca(f'{PF}/GOLA FRENTE POLO LADO DIREITO', f'{PF}/SOMBREAMENTO GOLA FRENTE POLO LADO DIREITO', (1378, -52))],
        pele=(f'{PF}/PESCOÇO E CABEÇA FRENTE GOLA POLO', 568.8, 16.5, 0.279),
    ),
    # os sombreados das mangas de trás vieram na pasta de cima (um deles com o nome trocado)
    ('polo', 'verso'): dict(
        corpo=[peca(f'{PV}/CAMISETA COSTAS', f'{PV}/SOMBREAMENTO CAMISETA COSTAS')],
        manga=[peca(f'{PV}/MANGA ESQUERDA COSTAS', f'{PF}/SOMBREMANETO MANGA DIREITA COSTAS', (23, 362)),
               peca(f'{PV}/MANGA DIREITA COSTAS', f'{PF}/SOMBREAMENTO MANGA DIREITA COSTAS', (2144, 355), (2150, 357))],
        punhos=[peca(f'{PV}/TIRA MANGA ESQUERDA COSTAS', em=(4, 1231)), peca(f'{PV}/TIRA MANGA DIREITA COSTAS', em=(2145, 1256))],
        gola=[peca(f'{PV}/GOLA COSTAS POLO', f'{PV}/SOMBREAMENTO GOLA COSTAS', (928, -90))],
        pele=(f'{PV}/PESCOÇO E CABEÇA COSTAS', 236.9, 24.2, 0.2765),
    ),
}


def abrir(nome):
    return Image.open(f'{DES}/{nome}.webp').convert('RGBA')


def no_palco(im, x, y, k):
    """A imagem, reduzida k vezes, com o canto (0,0) em (x, y) do palco — ao subpíxel."""
    margem = 24
    grande = Image.new('RGBA', (im.width + 2 * margem, im.height + 2 * margem))
    grande.paste(im, (margem, margem))
    x0, y0 = max(int(np.floor(x)) - 2, 0), max(int(np.floor(y)) - 2, 0)
    x1 = min(int(np.ceil(x + im.width * k)) + 2, W)
    y1 = min(int(np.ceil(y + im.height * k)) + 2, H)
    caixa = ((x0 - x) / k + margem, (y0 - y) / k + margem, (x1 - x) / k + margem, (y1 - y) / k + margem)
    peq = grande.convert('RGBa').resize((x1 - x0, y1 - y0), Image.LANCZOS, box=caixa).convert('RGBA')
    tela = np.zeros((H, W, 4), np.float32)
    tela[y0:y1, x0:x1] = np.array(peq)
    return tela


def cheio(rgb, valido):
    """Estende o RGB dos píxeis válidos para todo o resto (vizinho mais próximo)."""
    idx = ndi.distance_transform_edt(~valido, return_distances=False, return_indices=True)
    return rgb[idx[0], idx[1]]


def camada(pecas, lado, fundo_rgb=None, luz=None):
    """(rgb, alfa 0..1) de uma zona. Sem sombreado próprio usa o do que está por baixo
    (fundo_rgb); com luz=valor, usa a luminosidade da própria tira, normalizada."""
    ox, oy, k = CORPO[lado]
    alfa = np.zeros((H, W), np.float32)
    rgb = np.zeros((H, W, 3), np.float32) if fundo_rgb is None else fundo_rgb.copy()
    for plana, sombra, (px, py), (sx, sy) in pecas:
        forma = no_palco(abrir(plana), ox + px * k, oy + py * k, k)
        a = forma[..., 3] / 255.0
        if sombra:
            s = no_palco(abrir(sombra), ox + sx * k, oy + sy * k, k)
            # há sombreados semitransparentes (raglan frente): conta o RGB, não o alfa
            valido = s[..., 3] > 100
            cor = cheio(s[..., :3], valido)
        elif luz:
            L = (forma[..., :3] * [0.299, 0.587, 0.114]).sum(-1)
            L = np.clip(L / np.median(L[a > 0.9]) * luz, 0, 250)
            cor = cheio(np.repeat(L[..., None], 3, 2), a > 0.9)
        else:
            cor = None
        if cor is not None:
            onde = a > 0.01
            rgb[onde] = cor[onde]
        alfa = np.maximum(alfa, a)
    return rgb, alfa


def rente_ao_punho(alfa, punho, folga=4):
    """Apaga o que passa abaixo do fundo do punho (a manga acaba no punho)."""
    out = alfa.copy()
    lab, n = ndi.label(punho > 0.5)
    yy = np.arange(H)[:, None]
    for i in range(1, n + 1):
        m = lab == i
        if m.sum() < 400:
            continue
        cols = np.where(m.any(0))[0]
        # 1 px acima do fundo do punho: senão a orla da manga (clara) fazia um filete por baixo
        fundo = np.array([np.where(m[:, c])[0].max() - 0.5 for c in cols], float)
        xs = np.arange(max(cols[0] - folga, 0), min(cols[-1] + folga + 1, W))
        f = np.interp(xs, cols, fundo)
        corte = np.clip(f[None, :] + 0.5 - yy, 0, 1)
        corte[yy[:, 0] > f.max() + 70] = 1              # a bainha do tronco não é manga
        out[:, xs] = out[:, xs] * corte
    return out


def tronco_sob_punho(corpo, punho):
    """Píxeis do TRONCO junto a cada punho: o recorte rente ao punho não lhes pode tocar
    (tirava um retângulo ao lado da camisola e via-se o fundo). O lado do tronco é a reta do
    bordo dele mais abaixo, prolongada para cima."""
    fica = np.zeros(corpo.shape, bool)
    lab, n = ndi.label(punho > 0.5)
    xx = np.arange(W)
    for i in range(1, n + 1):
        ys, xs = np.where(lab == i)
        if len(ys) < 400:
            continue
        esq = xs.mean() < W / 2
        linhas = np.arange(ys.max() + 75, ys.max() + 171)
        bordo = [np.where(corpo[y] > 0.5)[0][0 if esq else -1] for y in linhas]
        inc, ordem = np.polyfit(linhas, bordo, 1)
        for y in range(ys.min(), ys.max() + 75):
            fica[y] |= (xx >= inc * y + ordem) & (xx < W // 2) if esq else (xx <= inc * y + ordem) & (xx >= W // 2)
    return fica


def encostar_ao_punho(corpo_rgb, corpo, punho):
    """Entre a ponta de dentro do punho e o tronco não fica degrau: a camisola vai até ao
    punho e o vão do braço só começa por baixo do canto dele."""
    lab, n = ndi.label(punho > 0.5)
    for i in range(1, n + 1):
        ys, xs = np.where(lab == i)
        if len(ys) < 400:
            continue
        esq = xs.mean() < W / 2
        for y in np.unique(ys):
            ponta = xs[ys == y].max() if esq else xs[ys == y].min()
            faixa = np.arange(ponta - 1, ponta + 14) if esq else np.arange(ponta - 13, ponta + 2)
            vao = faixa[corpo[y, faixa] < 0.99]
            # só se o tronco estiver mesmo ali ao lado, do lado de dentro do vão
            if not len(vao) or corpo[y, faixa[-1 if esq else 0]] < 0.9:
                continue
            corpo_rgb[y, vao] = corpo_rgb[y, faixa[-1 if esq else 0]]   # a cor do tronco ao lado
            corpo[y, vao] = 1.0


def bico_do_vao(corpo_rgb, corpo, punho):
    """Por baixo do canto de dentro do punho o vão do braço abre em bico (e não num degrau):
    a camisola desce em diagonal do canto até ao bordo do tronco."""
    lab, n = ndi.label(punho > 0.5)
    for i in range(1, n + 1):
        ys, xs = np.where(lab == i)
        if len(ys) < 400:
            continue
        sentido = 1 if xs.mean() < W / 2 else -1          # +1: o tronco fica à direita
        i_canto = np.argmax(xs * sentido + ys)             # canto de baixo, do lado de dentro
        canto, yc = xs[i_canto], ys[i_canto]
        adiante = canto + sentido * np.arange(1, 20)
        tronco = np.where(corpo[yc + 3, adiante] > 0.9)[0]
        if not len(tronco) or not 1 <= tronco[0] <= 16:
            continue
        largura = tronco[0] + 1
        alto = int(1.8 * largura)
        for j in range(-2, alto):
            y = yc + j
            de = canto + sentido * largura * max(j, 0) / alto
            ate = canto + sentido * (largura + 2)
            cols = np.arange(int(min(de, ate)), int(max(de, ate)) + 1)
            cob = np.clip(sentido * (cols - de) + 0.5, 0, 1)
            novo = corpo[y, cols] < cob
            corpo_rgb[y, cols[novo]] = corpo_rgb[y, int(ate) + sentido * 3]
            corpo[y, cols] = np.maximum(corpo[y, cols], cob)


def acima_da_gola(alfa, gola):
    """Nas costas nada da camisola pode espreitar por cima da gola."""
    out = alfa.copy()
    for x in np.where((gola > 0.5).any(0))[0]:
        topo = np.where(gola[:, x] > 0.5)[0].min()
        out[:topo, x] = 0
    return out


def fechar_decote(corpo_rgb, corpo, tapam):
    """Vãos junto ao pescoço, entre a cabeça, a gola e o ombro, por onde se via o fundo: o corpo
    prolonga-se por baixo e fecha-os. `tapam` = alfas de tudo o que se desenha ali."""
    x0, y0, x1, y1 = DECOTE
    uniao = np.zeros((y1 - y0, x1 - x0), bool)
    for a in [corpo, *tapam]:
        uniao |= a[y0:y1, x0:x1] > 0.5
    r = RAIO
    d = np.hypot(*np.mgrid[-r:r + 1, -r:r + 1]) <= r
    fechado = ndi.binary_closing(np.pad(uniao, r), structure=d)[r:-r, r:-r]
    vao = fechado & ~uniao
    # 1 px para dentro das peças vizinhas, para as orlas semitransparentes não deixarem fresta
    vao = ndi.binary_dilation(vao) & fechado & (corpo[y0:y1, x0:x1] < 0.98)
    sub = corpo_rgb[y0:y1, x0:x1]
    sub[vao] = cheio(sub, corpo[y0:y1, x0:x1] > 0.9)[vao]
    corpo[y0:y1, x0:x1][vao] = 1.0
    return int(vao.sum())


def encaixar_gola_v(corpo_rgb, corpo, manga, gola, pele):
    """Junções da gola V com as mangas raglan (frente). Altera corpo, manga, gola e pele."""
    cols = np.where((gola > 0.5).any(0))[0]
    meio = (cols[0] + cols[-1]) // 2

    # 1. por fora da gola só há camisola: o corpo sobe até ela e a pele não aparece
    for x in cols:
        fundo = np.where(gola[:, x] > 0.5)[0].max()
        pele[fundo - 1:, x, 3] = 0
        baixo = np.where(corpo[fundo:fundo + 40, x] > 0.9)[0]
        if len(baixo) and baixo[0] > 0:
            corpo_rgb[fundo - 2:fundo + baixo[0], x] = corpo_rgb[fundo + baixo[0] + 1, x]
            corpo[fundo - 2:fundo + baixo[0] + 1, x] = 1.0

    # 2. esquerda: o canto de baixo da manga não entra para dentro da linha da gola
    linhas = np.arange(np.where((gola[:, cols[0]:meio] > 0.5).any(1))[0][0] + 10, 500)
    dentro = [np.where(gola[y, cols[0]:meio] > 0.5)[0].max() + cols[0] for y in linhas]
    m, q = np.polyfit(linhas, dentro, 1)
    # do bordo da manga (y0) desce a direito até à linha da gola (y1); daí para baixo segue-a
    y0, y1 = 428, 448
    x0 = np.where(manga[y0, :meio] > 0.5)[0].max() + 0.5
    for y in range(y0, 458):
        lim = np.interp(y, [y0, y1], [x0, m * y1 + q]) if y <= y1 else m * y + q
        manga[y, :meio] *= np.clip(lim + 0.5 - np.arange(meio), 0, 1)

    # 3. direita: a ponta da gola acaba na continuação da costura da manga
    xs = np.arange(822, 852)
    base = [np.where(manga[400:520, x] > 0.5)[0].max() + 400 for x in xs]
    inc, ord_ = np.polyfit(xs, base, 1)
    xx = np.arange(meio, cols[-1] + 2)
    yy = np.arange(400, 480)[:, None]
    gola[400:480, meio:cols[-1] + 2] *= np.clip(yy - (inc * xx[None, :] + ord_) + 0.5, 0, 1)

    # 4. rasgo de 1 px que o recorte do corpo deixa junto à ponta direita
    sub = corpo[440:465, 815:836]
    cheia = ndi.grey_closing(sub, size=(1, 5))
    novo = cheia > sub + 0.1
    rgb = corpo_rgb[440:465, 815:836]
    rgb[novo] = cheio(rgb, sub > 0.9)[novo]
    sub[novo] = cheia[novo]


def fechar_ombros_polo(corpo_rgb, corpo, gola, pele):
    """Entre o ombro e a aba da polo ficava uma fresta (fundo e um canto de pele): a camisola
    prolonga-se, pela linha do ombro, até à gola. Altera corpo e pele."""
    # a cor vem do tecido à volta: o píxel válido mais próximo
    tecido = cheio(corpo_rgb[380:470, 540:900], corpo[380:470, 540:900] > 0.98)
    for xs, lado in ((np.arange(578, 601), -1), (np.arange(830, 853), 1)):
        topo = [np.where(corpo[380:470, x] > 0.5)[0][0] + 380 for x in xs]
        inc, ordem = np.polyfit(xs, topo, 1)
        linha = inc * np.arange(W) + ordem
        if lado > 0:
            # à direita a linha passaria acima da ponta da gola (ficava um degrau):
            # vai a direito da ponta até ao ombro
            linhas = np.where((gola[:470, 720:880] > 0.5).any(1))[0]
            ya = linhas[0]
            xa = np.where(gola[ya:ya + 3, 720:880].max(0) > 0.5)[0].max() + 720
            xb = 836
            linha[xa:xb] = np.interp(np.arange(xa, xb), [xa, xb], [ya, linha[xb]])
            yy = np.arange(380, 440)[:, None]
            pele[380:440, 818:xb, 3] *= yy > linha[None, 818:xb]
            # e nada da camisola passa acima dessa reta
            yy = np.arange(380, 420)[:, None]
            corpo[380:420, xa:xb] *= np.clip(yy - linha[None, xa:xb] + 0.5, 0, 1)
        for y in range(392, 440):
            g = np.where(gola[y, 560:880] > 0.5)[0] + 560
            g = g[g < 720] if lado < 0 else g[g >= 720]
            if not len(g):
                continue
            faixa = np.arange(590, g.min() + 1) if lado < 0 else np.arange(g.max(), 842)
            cob = np.clip(y - linha[faixa] + 0.5, 0, 1)
            novo = faixa[(cob > 0) & (corpo[y, faixa] < cob)]
            corpo_rgb[y, novo] = tecido[y - 380, novo - 540]
            corpo[y, novo] = np.clip(y - linha[novo] + 0.5, 0, 1)
            pele[y, faixa[cob > 0], 3] = 0


def rente_a_barra(corpo, barra):
    """A tira da barra é a ponta da camisola: o corpo acaba no fundo dela (sem orla vermelha
    por baixo do azul). Nas pontas, onde a tira já acabou, vale o fundo da última coluna dela."""
    out = corpo.copy()
    yy = np.arange(H)
    cols = np.where((barra > 0.5).any(0))[0]
    fundo = {x: np.where(barra[:, x] > 0.5)[0].max() - 0.5 for x in cols}
    for x in range(cols[0] - 12, cols[-1] + 13):
        f = fundo[min(max(x, cols[0]), cols[-1])]
        out[:, x] = out[:, x] * np.clip(f + 0.5 - yy, 0, 1)
    return out


def sem_asas_da_gola(gola, manga):
    """Nas costas a gola não passa por fora do azul: onde há manga, a gola começa por baixo do
    bordo de cima dela (o azul vai até ao pescoço e a gola fica só entre as duas mangas)."""
    out = gola.copy()
    for x in np.where((manga > 0.5).any(0))[0]:
        topo = np.where(manga[:, x] > 0.5)[0].min()
        out[:topo, x] = 0
    return out


def gravar(nome, rgb, alfa):
    out = np.dstack([rgb, np.clip(alfa, 0, 1) * 255])
    out[out[..., 3] < 1] = 0
    Image.fromarray(np.clip(out + 0.5, 0, 255).astype(np.uint8)).save(f'{J}/{nome}.png', optimize=True)


def main():
    for (corte, lado), z in CORTES.items():
        corpo_rgb, corpo = camada(z['corpo'], lado)
        manga_rgb, manga = camada(z['manga'], lado)
        base_rgb = np.where((manga > 0.5)[..., None], manga_rgb, corpo_rgb)
        punho_rgb, punho = camada(z['punhos'], lado, None if corte == 'polo' else base_rgb,
                                  luz=228 if corte == 'polo' else None)
        gola_rgb, gola = camada(z['gola'], lado)

        if corte == 'polo':
            manga = np.minimum(manga, corpo)      # a ponta da manga não passa do ombro
        # filete do corpo que sobrava por fora da manga (1–3 px): passa a ser manga. Só conta o que
        # tem manga para DENTRO (em direção ao tronco) ou por baixo — senão a manga alastrava
        # pelo ombro fora
        M = manga > 0.5
        esq = np.arange(W)[None, :] < W // 2
        viz = np.zeros_like(M)
        for d in range(1, 8):
            viz |= np.where(esq, np.roll(M, -d, 1), np.roll(M, d, 1))
            viz |= np.roll(M, -d, 0)
        dentro = ndi.distance_transform_edt(corpo > 0.5)
        filete = (corpo > 0.02) & (dentro <= 5) & viz
        manga_rgb = np.where((filete & (manga < 0.5))[..., None], corpo_rgb, manga_rgb)
        manga = np.where(filete, np.maximum(manga, corpo), manga)
        # na orla semitransparente só fica a manga: com as duas, a cor do corpo tingia o bordo
        corpo = np.where(filete & (corpo < 0.99), 0, corpo)
        tronco = tronco_sob_punho(corpo, punho)
        corpo = np.where(tronco, corpo, rente_ao_punho(corpo, punho))
        manga = rente_ao_punho(manga, punho)
        encostar_ao_punho(corpo_rgb, corpo, punho)
        bico_do_vao(corpo_rgb, corpo, punho)
        if lado == 'verso':
            corpo, manga = acima_da_gola(corpo, gola), acima_da_gola(manga, gola)
            if corte == 'raglan':
                gola = sem_asas_da_gola(gola, manga)
        # migalhas de manga soltas junto ao pescoço (restos de recorte)
        lab, n = ndi.label(manga > 0.3)
        tam = ndi.sum(manga > 0.3, lab, range(1, n + 1))
        manga[np.isin(lab, np.where(tam < 80)[0] + 1)] = 0
        lab, n = ndi.label(corpo > 0.3)
        tam = ndi.sum(corpo > 0.3, lab, range(1, n + 1))
        corpo[np.isin(lab, np.where(tam < 80)[0] + 1)] = 0
        arq, x, y, k = z['pele']
        pele = encolher(no_palco(abrir(arq), x, y, k), lado)
        if lado == 'frente':
            jog = np.array(Image.open(f'{J}/jogador-{lado}.png').convert('RGBA'))[..., 3] / 255.0
            n = fechar_decote(corpo_rgb, corpo, [manga, gola, pele[..., 3] / 255.0, jog])
            print(f'  decote: {n} px fechados')
        if corte == 'raglan' and lado == 'frente':
            encaixar_gola_v(corpo_rgb, corpo, manga, gola, pele)

        if corte == 'polo' and lado == 'frente':
            fechar_ombros_polo(corpo_rgb, corpo, gola, pele)
        # a tira da barra (raglan) é a ponta da camisola: o corpo acaba nela
        cinto = None
        if 'cinto' in z:
            cinto_rgb, cinto = camada(z['cinto'], lado, corpo_rgb)
            cinto = np.minimum(cinto, ndi.maximum_filter(corpo, 3))
            corpo = rente_a_barra(corpo, cinto)

        p = f'corte-{corte}-'
        gravar(f'{p}corpo-{lado}', corpo_rgb, corpo)
        gravar(f'{p}manga-{lado}', manga_rgb, manga)
        gravar(f'{p}gola-{lado}', gola_rgb, gola)
        gravar(f'{p}mangas-{lado}', punho_rgb, punho)
        if cinto is not None:
            gravar(f'{p}cinto-{lado}', cinto_rgb, cinto)
        if 'lateral' in z:
            rgb, a = camada(z['lateral'], lado, corpo_rgb)
            gravar(f'{p}lateral-{lado}', rgb, np.minimum(a, ndi.maximum_filter(corpo, 3)))
        if 'triangulo' in z:
            gravar(f'{p}triangulo-{lado}', *camada(z['triangulo'], lado))
        gravar(f'{p}pele-{lado}', pele[..., :3], pele[..., 3] / 255.0)
        print(corte, lado, 'ok')


if __name__ == '__main__':
    main()
