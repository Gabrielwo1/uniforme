#!/usr/bin/env python3
"""Três remates de encaixe que o cliente marcou (2026-12-02) — valem para todas as camisetas.

 1. GOLA SEM BICO: nas duas pontas da gola redonda (frente) o vetor tem um gancho fino que sai
    por cima do pescoço. Corta-se; por baixo está a pele do jogador.
 2. FRESTAS JUNTO À GOLA: 1–3 px transparentes (ou duas orlas semitransparentes sobrepostas)
    entre a gola e a pele ou o ombro, por onde se via o fundo; e, na ponta esquerda, restos
    claros da camisola da foto e um degrau no bordo de fora da banda.
 3. BRAÇOS NO ENCAIXE: o braço acabava uns px abaixo do punho e via-se uma linha clara entre os
    dois; cada um (frente e verso) sobe SOBE px e entra por baixo do punho. Nas costas entram
    também PARA_DENTRO px, para não sobrarem pelo lado de fora. São peças soltas na imagem do
    jogador, por isso nada mais se mexe.

Idempotente: 1 e 2 dão o mesmo resultado se repetidos, e 3 copia os braços SEMPRE da revisão
REF_BRACOS (antes de subirem), nunca da imagem atual.

Uso: python3 scripts/ajustes-gola-bracos.py
Ordem: aplicar-vetores-* → pescoco-frente → ombro-suave → ajustes-gola-bracos (este, no fim).
"""
import io, os, subprocess
import numpy as np
from PIL import Image
from scipy import ndimage as ndi

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
J = f'{RAIZ}/public/moldes/jog'
REF_BRACOS = '3e5f7a8'  # jogador-*.png com os braços na posição original
SOBE = 10
# px que cada braço (esq, dir do ecrã) entra para o lado do corpo. Nas costas o braço sobrava
# para fora do canto do punho (cliente, 2026-12-02); assim fica uns px para dentro, como na frente
PARA_DENTRO = {'frente': (0, 0), 'verso': (8, 11)}
# janelas (x0, x1, y0, y1) onde, no jogador, só há braço e mão
BRACOS = {
    'frente': [(300, 560, 700, 1460), (930, 1180, 700, 1460)],
    'verso': [(230, 460, 700, 1460), (860, 1110, 700, 1460)],
}
# pontas da gola redonda da frente (x0, x1, y0, y1)
PONTAS = {'esq': (598, 660, 396, 440), 'dir': (800, 862, 388, 426)}
FRESTA = 3  # largura máxima, em px, do que se considera fresta
# bordo de fora da banda na ponta esquerda, (y, x): a reta que substitui o degrau
BORDO_ESQ = [(409, 624), (415, 619), (419, 614), (422, 610), (425, 608)]


def ler(nome, rev=None):
    if rev is None:
        return np.array(Image.open(f'{J}/{nome}').convert('RGBA'))
    b = subprocess.run(['git', '-C', RAIZ, 'show', f'{rev}:public/moldes/jog/{nome}'],
                       capture_output=True, check=True).stdout
    return np.array(Image.open(io.BytesIO(b)).convert('RGBA'))


def gravar(nome, rgba):
    Image.fromarray(rgba).save(f'{J}/{nome}')


def tirar_ganchos(gola):
    a = gola[..., 3]
    # esquerda: o gancho sobe para a direita a partir do bordo interior da banda (x≈626)
    a[396:409, 598:660] = 0
    a[409:413, 627:660] = 0
    # direita: o gancho é uma língua para a esquerda do bordo interior (x≈827)
    a[388:400, 800:827] = 0
    a[400:402, 800:826] = 0
    return gola


def fechar_frestas(gola, jog, cam):
    """Em cada linha das pontas: vazio de até FRESTA px com a gola de um lado e a pele ou o
    ombro do outro passa a ter o vizinho (pele no jogador, tecido na camisola)."""
    g = gola[..., 3] > 128
    n = 0
    for x0, x1, y0, y1 in PONTAS.values():
        for y in range(y0, y1):
            x = x0
            while x < x1:
                if g[y, x] or jog[y, x, 3] > 128 or cam[y, x, 3] > 128:
                    x += 1
                    continue
                ini = x
                while x < x1 and not (g[y, x] or jog[y, x, 3] > 128 or cam[y, x, 3] > 128):
                    x += 1
                if x - ini > FRESTA or ini == x0 or x == x1:
                    continue
                viz = (ini - 1, x)
                if not any(g[y, v] for v in viz):
                    continue
                for v in viz:
                    alvo = jog if jog[y, v, 3] > 128 else cam if cam[y, v, 3] > 128 else None
                    if alvo is not None:
                        # 1 px para dentro de cada lado, para a orla semitransparente fechar também
                        alvo[y, ini - 1:x + 1, :3] = alvo[y, v, :3]
                        alvo[y, ini - 1:x + 1, 3] = 255
                        n += x - ini
                        break
    return n


def alisar_ponta_esq(gola, jog):
    """Bordo de fora da ponta esquerda em linha contínua, e sem os restos claros da foto
    que ficavam soltos ao lado (o pescoço só começa em x≈626)."""
    ys, xs = [p[0] for p in BORDO_ESQ], [p[1] for p in BORDO_ESQ]
    idx = ndi.distance_transform_edt(gola[..., 3] <= 128, return_distances=False, return_indices=True)
    for y in range(ys[0], ys[-1] + 1):
        xl = int(round(float(np.interp(y, ys, xs))))
        gola[y, 600:xl, 3] = 0
        solidos = np.where(gola[y, xl:640, 3] > 128)[0]
        if not len(solidos):
            continue
        for x in range(xl, xl + solidos[0]):
            gola[y, x, :3] = gola[idx[0][y, x], idx[1][y, x], :3]
            gola[y, x, 3] = 255
    jog[400:425, 598:624, 3] = 0


def selar_interior_dir(gola, jog):
    """Lado de dentro da ponta direita: a orla da pele e a da gola eram ambas semitransparentes.
    A pele passa a opaca por baixo da orla da gola (que a tapa)."""
    y0, y1, x0, x1 = 400, 446, 806, 836
    zona = np.zeros(jog.shape[:2], bool)
    zona[y0:y1, x0:x1] = True
    # só orla com orla (pele já parcial sob a gola): não cresce se o script voltar a correr
    zona &= (gola[..., 3] > 40) & (jog[..., 3] > 20) & (jog[..., 3] <= 240)
    pele = jog[..., 3] > 240
    idx = ndi.distance_transform_edt(~pele, return_distances=False, return_indices=True)
    jog[zona, :3] = jog[idx[0][zona], idx[1][zona], :3]
    jog[zona, 3] = 255


def subir_bracos(lado, jog):
    ref = ler(f'jogador-{lado}.png', REF_BRACOS)
    for (x0, x1, y0, y1), dentro, sentido in zip(BRACOS[lado], PARA_DENTRO[lado], (1, -1)):
        dx = sentido * dentro
        jog[y0:y1, x0:x1] = ref[y0 + SOBE:y1 + SOBE, x0 - dx:x1 - dx]
    return jog


def main():
    for lado in ('frente', 'verso'):
        gravar(f'jogador-{lado}.png', subir_bracos(lado, ler(f'jogador-{lado}.png')))
        print(f'braços {lado}: sobem {SOBE}px, para dentro {PARA_DENTRO[lado]}')
    gola = tirar_ganchos(ler('vestida-gola-frente.png'))
    jog, cam = ler('jogador-frente.png'), ler('vestida-camisola-frente.png')
    alisar_ponta_esq(gola, jog)
    n = fechar_frestas(gola, jog, cam)
    selar_interior_dir(gola, jog)
    gravar('vestida-gola-frente.png', gola)
    gravar('jogador-frente.png', jog)
    gravar('vestida-camisola-frente.png', cam)
    print(f'gola sem ganchos; {n} px de fresta fechados')


if __name__ == '__main__':
    main()
