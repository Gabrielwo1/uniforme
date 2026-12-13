#!/usr/bin/env python3
"""Cabeça um pouco menor (pedido do designer, 2026-12-13) — vale para todas as camisetas.

Encolhe a cabeça em direção à base do pescoço: acima do queixo por inteiro (ESCALA), no
pescoço a transição é suave e da linha BASE para baixo nada muda — gola, ombros, braços e
pernas ficam onde estavam.

Idempotente: parte SEMPRE das imagens da revisão REF (antes de encolher). Os cortes novos
(montar-cortes.py) usam a mesma função na cabeça do designer.

Uso: python3 scripts/reduzir-cabeca.py
Ordem: … → ajustes-gola-bracos → reduzir-cabeca (este, no fim).
"""
import io, os, subprocess
import numpy as np
from PIL import Image
from scipy import ndimage as ndi

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
J = 'public/moldes/jog'
REF = 'bc0eab0'
ESCALA = 0.91
# restos soltos do recorte no ombro direito, só na frente (x0, x1, y0, y1)
FIAPOS = [(824, 842, 396, 412), (819, 842, 390, 400)]
# por lado: (x do eixo da cabeça, y onde já está toda encolhida, y BASE onde nada muda)
EIXO = {'frente': (718, 345, 425), 'verso': (666, 320, 395)}


def encolher(rgba, lado):
    """Recebe e devolve (alto, largura, 4) 0..255 na tela do palco."""
    cx, queixo, base = EIXO[lado]
    alto, larg = rgba.shape[:2]
    a = rgba[..., 3:4] / 255.0
    pre = np.dstack([rgba[..., :3] * a, rgba[..., 3:4]])
    yy, xx = np.mgrid[0:base, 0:larg].astype(np.float64)
    t = np.clip((base - yy) / (base - queixo), 0, 1)
    s = 1 - (1 - ESCALA) * t * t * (3 - 2 * t)
    onde = [base + (yy - base) / s, cx + (xx - cx) / s]
    out = pre.astype(np.float64).copy()
    for c in range(4):
        out[:base, :, c] = ndi.map_coordinates(pre[..., c].astype(np.float64), onde, order=3,
                                               mode='constant', cval=0)
    out = np.clip(out, 0, 255)
    al = out[..., 3:4]
    cor = np.where(al > 0.5, out[..., :3] * 255.0 / np.maximum(al, 0.5), 0)
    res = np.dstack([np.clip(cor, 0, 255), al])
    res[base:] = rgba[base:]
    return res


def da_revisao(nome):
    dado = subprocess.run(['git', '-C', RAIZ, 'show', f'{REF}:{J}/{nome}.png'],
                          check=True, capture_output=True).stdout
    return np.array(Image.open(io.BytesIO(dado)).convert('RGBA'), np.float32)


def main():
    for lado in ('frente', 'verso'):
        base = EIXO[lado][2]
        for nome in [f'jogador-{lado}'] + [f'gola-{g}-pele-{lado}'
                                           for g in ('bico2', 'cruzada', 'social', 'vlinha')]:
            antes = da_revisao(nome)
            if not (antes[:base, :, 3] > 0).any():
                continue                                # nada acima da base
            novo = encolher(antes, lado)
            atual = np.array(Image.open(f'{RAIZ}/{J}/{nome}.png').convert('RGBA'), np.float32)
            atual[:base] = novo[:base]                  # só o topo; o resto é de outros scripts
            if nome == 'jogador-frente':
                for x0, x1, y0, y1 in FIAPOS:
                    atual[y0:y1, x0:x1] = 0
            atual[atual[..., 3] < 1] = 0
            Image.fromarray(np.clip(atual + 0.5, 0, 255).astype(np.uint8)).save(
                f'{RAIZ}/{J}/{nome}.png', optimize=True)
            print(nome)


if __name__ == '__main__':
    main()
