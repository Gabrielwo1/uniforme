import type { KitDesign, LadoKit } from '@/types/kit';
import { cn } from '@/lib/utils';
import { VistaJogador } from './VistaJogador';

/**
 * Pré-visualização de um conjunto GUARDADO (carrinho e checkout).
 *
 * Renderiza a partir de um `KitDesign` passado, em vez de ler o estado do simulador — é o
 * que permite mostrar no carrinho o conjunto tal como foi adicionado, mesmo que o utilizador
 * continue a mexer no simulador a seguir. Usa o mesmo motor do visualizador (o do designer),
 * por isso a miniatura é sempre fiel: nada é rasterizado nem guardado como imagem.
 */
export function KitPreview({
  design,
  lado,
  className,
}: {
  design: KitDesign;
  lado: LadoKit;
  className?: string;
}) {
  return (
    <div className={cn('relative aspect-[600/1402]', className)}>
      <VistaJogador design={design} lado={lado} />
    </div>
  );
}
