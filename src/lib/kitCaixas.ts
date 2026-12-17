import type { LadoKit, PecaKit } from '@/types/kit';

/**
 * Geometria das peças na tela do motor do designer (600×1402 por vista).
 *
 * Vive à parte porque é partilhada por consumidores muito diferentes: o painel de
 * personalização (`kitLocais`) e o desenho das aplicações. São só números — as caixas
 * vêm do próprio motor (`GEOMETRIA`), que as mede nos caminhos do designer.
 */
import { GEOMETRIA } from './motor/motor';

export interface Caixa {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Tela de uma vista: o jogador inteiro, de pés a cabeça. */
export const TELA = { w: 600, h: 1402 };

/** Caixa de cada peça no jogador do designer, por lado. Na camisola é o corpo com as mangas. */
export const CAIXAS: Record<PecaKit, Record<LadoKit, Caixa>> = {
  camisola: GEOMETRIA.camisola,
  calcao: GEOMETRIA.calcao,
  meiao: GEOMETRIA.meiao,
};

/**
 * Centro horizontal de cada perna, em fração da caixa da peça.
 *
 * As pernas não são simétricas na caixa, e afastam-se à medida que se desce: o valor é
 * medido À ALTURA DA ÂNCORA de `kitLocais` (cy), não ao tornozelo. Se o cy de uma âncora de
 * perna mudar, estes números têm de ser medidos de novo.
 */
export const PERNAS: Record<'calcao' | 'meiao', Record<LadoKit, [number, number]>> = {
  calcao: { frente: [0.27, 0.73], verso: [0.27, 0.73] },
  meiao: { frente: [0.205, 0.825], verso: [0.197, 0.82] },
};
