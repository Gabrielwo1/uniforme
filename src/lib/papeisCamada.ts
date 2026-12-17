/**
 * O que cada COR do desenho é, no simulador. É a confirmação que o cliente faz depois de subir um
 * modelo (e que pode refazer nos modelos já guardados):
 *
 *  - sem papel ("livre"): é uma camada do desenho e o cliente final escolhe a cor dela;
 *  - `base`, `manga`, `gola`, `tiras`: a camada acompanha a cor dessa zona da peça, sem seletor próprio;
 *  - `fixa`: fica sempre com a cor do desenho, o cliente final não a muda;
 *  - `ignorar`: não entra no simulador.
 *
 * O papel vive dentro de cada camada (o `camadas` é jsonb), por isso não há nada a migrar na base de
 * dados: modelos sem papel continuam a funcionar como sempre.
 */
export type Papel = 'base' | 'manga' | 'gola' | 'tiras' | 'fixa' | 'ignorar';

export const PAPEL_ZONA: Record<'base' | 'manga' | 'gola' | 'tiras', string> = {
  base: 'corpo',
  manga: 'manga',
  gola: 'gola',
  tiras: 'tiras',
};

export const PAPEIS: { id: Papel | 'livre'; nome: string; ajuda: string }[] = [
  { id: 'livre', nome: 'Camada do desenho', ajuda: 'O cliente escolhe a cor desta camada (Camada A, B…).' },
  { id: 'base', nome: 'Cor base', ajuda: 'Acompanha a cor base: muda quando o cliente muda a cor base.' },
  { id: 'manga', nome: 'Mangas', ajuda: 'Acompanha a cor das mangas.' },
  { id: 'gola', nome: 'Gola', ajuda: 'Acompanha a cor da gola.' },
  { id: 'tiras', nome: 'Tiras / punhos', ajuda: 'Acompanha a cor das tiras.' },
  { id: 'fixa', nome: 'Cor fixa', ajuda: 'Fica sempre assim: o cliente não a pode mudar.' },
  { id: 'ignorar', nome: 'Não usar', ajuda: 'Esta cor não entra no simulador.' },
];
