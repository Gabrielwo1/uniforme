import { useEffect, useId, useMemo, useReducer } from 'react';
import type { KitDesign, LadoKit } from '@/types/kit';
import { cn } from '@/lib/utils';
import { estadoDoDesign, renderVista, useVersaoCatalogo } from '@/lib/motor/catalogo';
import { aplicacoesSvg } from '@/lib/kitAplicacoesSvg';

/**
 * Uma vista do conjunto, vestida no jogador do designer.
 *
 * É o motor do designer (`lib/motor/motor.ts`) inteiro: o jogador, o calção, o meião e a
 * camisola, com as sombras dele. Os nomes, números e logos do nosso simulador vêm por cima.
 * Renderiza a partir de um `KitDesign` passado (e não do estado global), por isso serve
 * tanto o palco como o carrinho e o checkout.
 */
export function VistaJogador({
  design,
  lado,
  destaque,
  className,
  viewBox = '0 0 600 1402',
}: {
  design: KitDesign;
  lado: LadoKit;
  /** Local a assinalar com uma guia, enquanto se mexe nele no painel. */
  destaque?: string | null;
  className?: string;
  /** Janela da tela 600×1402 a mostrar (por omissão, o jogador inteiro). */
  viewBox?: string;
}) {
  const uid = useId();
  const fontesProntas = useFontesProntas();
  const catalogo = useVersaoCatalogo(); // um modelo guardado pode só chegar depois

  const base = useMemo(
    () => renderVista(lado === 'frente' ? 'front' : 'back', estadoDoDesign(design), uid),
    // as aplicações não entram aqui: mexer num nome não volta a desenhar o jogador
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [design.pecas, design.corte, design.mangaArte, design.tiras, lado, uid, catalogo],
  );

  const aplicacoes = useMemo(
    () => aplicacoesSvg(design.aplicacoes ?? [], lado, design.corte ?? 'raglan', destaque, uid),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [design.aplicacoes, design.corte, lado, destaque, uid, fontesProntas],
  );

  return (
    <svg
      viewBox={viewBox}
      className={cn('block h-full w-full [filter:drop-shadow(0_10px_14px_rgba(0,0,0,0.25))]', className)}
      dangerouslySetInnerHTML={{ __html: base + aplicacoes }}
    />
  );
}

/** Volta a medir o texto quando as fontes web acabarem de carregar: a medição feita antes
    disso usa a fonte de recurso e sai errada. Devolve um contador que muda nesse momento. */
function useFontesProntas(): number {
  const [n, tick] = useReducer((x: number) => x + 1, 0);
  useEffect(() => {
    let vivo = true;
    document.fonts?.ready.then(() => {
      if (vivo) tick();
    });
    return () => {
      vivo = false;
    };
  }, []);
  return n;
}
