import type { Aplicacao, CorteCamisola, LadoKit, PecaKit } from '@/types/kit';
import { PECAS_KIT } from '@/types/kit';
import { fontePorId, localPorId } from './kitLocais';
import { prefixar, recortePeca } from './motor/motor';

/**
 * Nomes, números e logos por cima do jogador do designer, como SVG (string).
 *
 * Vão no MESMO SVG do motor, depois de tudo — a ordem real: o nome aplica-se sobre o tecido
 * já estampado. Cada peça recorta as suas aplicações pelo contorno dela (como o motor
 * recorta a cor), por isso um escudo grande demais fica cortado na costura em vez de
 * flutuar ao lado da camisola. A guia tracejada fica FORA do recorte de propósito: se o
 * local resvalar para fora da peça, é isso que o utilizador precisa de ver.
 */

const esc = (s: string) =>
  s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

function temConteudo(a: Aplicacao): boolean {
  return a.tipo === 'logo' ? Boolean(a.imagem) : Boolean(a.texto?.trim());
}

export function aplicacoesSvg(
  aplicacoes: Aplicacao[],
  lado: LadoKit,
  corte: CorteCamisola,
  destaque: string | null | undefined,
  uid: string,
): string {
  const view = lado === 'frente' ? 'front' : 'back';
  let h = '';

  for (const peca of PECAS_KIT) {
    const itens = aplicacoes.filter((a) => {
      const local = localPorId(a.localId);
      return local?.peca === peca && local.lado === lado && temConteudo(a);
    });
    if (itens.length === 0) continue;
    h += `<clipPath id="ap-${peca}">${recortePeca(peca, view, corte)}</clipPath>`;
    h += `<g clip-path="url(#ap-${peca})">${itens.map(aplicada).join('')}</g>`;
  }

  const guia = destaque ? localPorId(destaque) : undefined;
  if (guia && guia.lado === lado) {
    const c = guia.caixa;
    h += `<rect x="${c.x}" y="${c.y}" width="${c.w}" height="${c.h}" fill="none" stroke="#2563eb" stroke-width="2.4" stroke-dasharray="7 5" rx="3"/>`;
  }
  return prefixar(h, uid);
}

function aplicada(a: Aplicacao): string {
  const local = localPorId(a.localId);
  if (!local) return '';
  const { caixa } = local;
  const w = caixa.w * a.escala;
  const h = caixa.h * a.escala;
  // o deslocamento é fração da caixa DO LOCAL, não da caixa já escalada:
  // assim o passo do ajuste fino não muda quando se mexe no tamanho
  const cx = caixa.x + caixa.w / 2 + a.dx * caixa.w;
  const cy = caixa.y + caixa.h / 2 + a.dy * caixa.h;

  if (a.tipo === 'logo') {
    return `<image href="${esc(a.imagem ?? '')}" x="${cx - w / 2}" y="${cy - h / 2}" width="${w}" height="${h}" preserveAspectRatio="xMidYMid meet"/>`;
  }

  const texto = (a.texto ?? '').trim();
  const fonte = fontePorId(a.fonteId);
  const corpo = corpoQueEncaixa(texto, fonte.css, w, h);
  const contorno = a.corContorno
    ? ` stroke="${esc(a.corContorno)}" stroke-width="${corpo * 0.07}" paint-order="stroke" stroke-linejoin="round"`
    : '';
  // o contorno desenha-se ATRÁS do preenchimento (paint-order); sem isso o traço come
  // metade da espessura da letra e o número fica ilegível
  return `<text x="${cx}" y="${cy}" font-family="${esc(fonte.css)}" font-size="${corpo}" fill="${esc(a.cor)}"${contorno} text-anchor="middle" dominant-baseline="central">${esc(texto)}</text>`;
}

let contexto: CanvasRenderingContext2D | null | undefined;

/**
 * Maior corpo de letra que cabe na caixa.
 *
 * A largura é MEDIDA (canvas 2D, mesma família que o SVG vai usar) em vez de estimada por um
 * fator médio: as famílias de desporto são condensadas em graus muito diferentes — um
 * "GONÇALVES" em Bebas ocupa quase metade do que ocupa em Inter.
 */
function corpoQueEncaixa(texto: string, css: string, w: number, h: number): number {
  if (contexto === undefined) contexto = document.createElement('canvas').getContext('2d');
  if (!contexto || !texto) return h;
  contexto.font = `100px ${css}`;
  const largura = contexto.measureText(texto).width;
  if (largura <= 0) return h;
  return Math.min(h, (w / largura) * 100);
}

export type { PecaKit };
