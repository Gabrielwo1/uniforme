import type { Estampa, KitDesign, PecaConfig, PecaKit, ZonaPeca, CorteCamisola } from '@/types/kit';
import { useSyncExternalStore } from 'react';
import { PAPEL_ZONA, type Papel } from '../papeisCamada';
import { listarModelos, miniaturaModelo, renderVista, recortePeca, GEOMETRIA, urlsDoMotor, registarLegado } from './motor';

/**
 * Ponte entre o motor do designer (`motor.ts`) e o resto do simulador.
 *
 * O resto do simulador pensa em "estampas" (um modelo com camadas de cor) e "zonas"
 * (corpo, gola, mangas…); o motor do designer pensa em cores soltas (cb, c1, c2…). Aqui
 * traduz-se uma coisa na outra, para o painel de cores, a ficha técnica e o orçamento
 * continuarem a funcionar sem saber que o motor mudou.
 */

export interface EstadoMotor {
  tipo: CorteCamisola;
  modelo: string;
  cb: string; c1: string; c2: string; c3: string;
  corManga: string; corGola: string; corPunho: string; corTri: string; corRecorte: string;
  /** cor de cada camada pelo id — os modelos vetoriais têm até 6, para além das 3 dos do designer */
  cam: Record<string, string>;
  mangaModo: 'cor' | 'arte';
  tiras: boolean;
  sb: string; mb: string; m1: string;
}

/* Cores por omissão: as do simulador do designer ao abrir. */
const PADRAO = {
  cb: '#ffffff', c1: '#ff8a00', c2: '#ffb347', c3: '#2c86ac',
  manga: '#1d1d1f', gola: '#1d1d1f', tiras: '#1d1d1f', triangulo: '#1d1d1f', recorte: '#1d8fd6',
  calcao: '#111111', meiaoBase: '#ff8a00', meiaoPunho: '#111111',
};


/* ------------------------------------------------------------- estampas -- */

function estampaDoModelo(m: ReturnType<typeof listarModelos>[number]): Estampa {
  const c = (m.cores ?? {}) as Record<string, string>;
  return {
    id: m.cod,
    codModelo: m.cod,
    nome: 'Modelo',
    peca: 'camisola',
    corBasePadrao: c.cb ?? PADRAO.cb,
    coresZonasPadrao: {
      manga: c.corManga ?? PADRAO.manga,
      gola: c.corGola ?? PADRAO.gola,
      tiras: c.corPunho ?? PADRAO.tiras,
      triangulo: PADRAO.triangulo,
      recorte: PADRAO.recorte,
    },
    camadas: m.camadas.map((n) => ({
      id: `c${n}`,
      nome: `Camada ${n}`,
      desenho: {},
      corPadrao: c[`c${n}`] ?? (PADRAO as Record<string, string>)[`c${n}`],
    })),
  };
}

/* Os modelos da KYPZL (Aska, Riscas…) chegam da base de dados e entram por `registarLegados`. */
/* Só servem de reserva enquanto os do cliente não chegam (o simulador não aparece até lá): na galeria
   ficam apenas os modelos que a KYPZL inseriu. */
const DO_DESIGNER: Estampa[] = listarModelos().map(estampaDoModelo);
let LEGADOS: Estampa[] = [];
let CAMISOLAS: Estampa[] = DO_DESIGNER;

let versao = 0;
const ouvintes = new Set<() => void>();
/** Muda quando chegam modelos novos: quem desenha um modelo guardado tem de o voltar a desenhar. */
export function useVersaoCatalogo(): number {
  return useSyncExternalStore(
    (f) => { ouvintes.add(f); return () => ouvintes.delete(f); },
    () => versao,
  );
}

/** Modelagem do simulador de cada estilo de gola que o motor antigo conhecia. Sem gola própria
    (null) era a gola redonda de sempre; os decotes em V ficam no Raglan, que é em V. */
const CORTE_DO_ESTILO: Record<string, CorteCamisola> = {
  raglan: 'raglan', polo: 'polo', social: 'polo', vlinha: 'raglan', bico: 'raglan', bico2: 'raglan',
};

/** Modelagem do simulador onde um modelo com este estilo de gola encaixa. */
export const corteDoEstilo = (golaEstilo: string | null | undefined): CorteCamisola => CORTE_DO_ESTILO[golaEstilo ?? ''] ?? 'redonda';

export interface DadosLegado {
  quadro: { x: number; y: number; w: number; h: number };
  camadas: { id: string; cor: string; svg: string; papel?: Papel }[];
  corFundo: string | null;
  coresZonas: Record<string, string> | null;
  golaEstilo: string | null;
}

export interface ModeloLegado { id: string; cod: string; nome: string; frente?: DadosLegado; verso?: DadosLegado }

/** "Camada A", "Camada B"… — posicional, igual à do motor antigo (de propósito sem significado). */
function letra(i: number): string {
  let n = i, l = '';
  do { l = String.fromCharCode(65 + (n % 26)) + l; n = Math.floor(n / 26) - 1; } while (n >= 0);
  return l;
}

/**
 * Monta a estampa de um modelo que a KYPZL já tinha (e regista o desenho no motor). As zonas antigas
 * traduzem-se nas do motor novo: gola→gola, manga→mangas, mangas (a tira do punho) e cinto→tiras,
 * lateral→recortes, triângulo→triângulo. As camadas com papel (base, manga, gola, tiras, fixa) não
 * têm seletor: seguem a zona ou ficam fixas; as marcadas "não usar" nem chegam ao desenho.
 */
function construirLegado(m: ModeloLegado): Estampa {
  const f = (m.frente ?? m.verso)!;
  const z = f.coresZonas ?? {};
  const usadas = (d?: DadosLegado) => (d?.camadas ?? []).filter((c) => c.papel !== 'ignorar');
  registarLegado(m.id, m.cod, {
    ...(m.frente && { front: { quadro: m.frente.quadro, camadas: usadas(m.frente) } }),
    ...(m.verso && { back: { quadro: m.verso.quadro, camadas: usadas(m.verso) } }),
  });
  const todas = new Map<string, { cor: string; papel?: Papel }>();
  for (const d of [m.frente, m.verso]) for (const c of usadas(d)) if (!todas.has(c.id)) todas.set(c.id, { cor: c.cor, papel: c.papel });
  const livres = [...todas].filter(([, c]) => !c.papel);
  const ligacoes: Record<string, string> = {};
  for (const [id, c] of todas) {
    if (c.papel === 'fixa') ligacoes[id] = c.cor;
    else if (c.papel && c.papel !== 'ignorar') ligacoes[id] = PAPEL_ZONA[c.papel];
  }
  return {
    id: m.id,
    codModelo: m.cod,
    nome: m.nome,
    peca: 'camisola' as const,
    corBasePadrao: f.corFundo ?? '#221f20',
    coresZonasPadrao: {
      manga: z.manga ?? z.mangas ?? f.corFundo ?? PADRAO.manga,
      gola: z.gola ?? PADRAO.gola,
      tiras: z.mangas ?? z.cinto ?? z.linha ?? PADRAO.tiras,
      triangulo: z.triangulo ?? PADRAO.triangulo,
      recorte: z.lateral ?? PADRAO.recorte,
    },
    camadas: livres.map(([id, c], i) => ({ id, nome: `Camada ${letra(i)}`, desenho: {}, corPadrao: c.cor })),
    ...(Object.keys(ligacoes).length && { ligacoes }),
    corteFixo: CORTE_DO_ESTILO[m.frente?.golaEstilo ?? ''] ?? 'redonda',
    // a arte dos modelos antigos corria pela manga (a camisa inteira era a tela)
    mangaArtePadrao: todas.size > 0,
  };
}

/** Estampa de um modelo ainda por guardar, para o pop-up do painel de administração o mostrar. */
let PREVIA: Estampa | null = null;
export function estampaDePreviaMotor(m: Omit<ModeloLegado, 'id'>): Estampa {
  PREVIA = construirLegado({ ...m, id: 'previa-admin' });
  return PREVIA;
}

/**
 * Entra os modelos que a KYPZL já tinha. O id é o mesmo que o motor antigo dava (`bd-<cod>-camisola`,
 * `milan-camisola`), por isso conjuntos guardados e carrinhos antigos continuam a apontar para ele.
 */
export function registarLegados(modelos: ModeloLegado[]) {
  LEGADOS = modelos.map(construirLegado);
  CAMISOLAS = LEGADOS.length ? LEGADOS : DO_DESIGNER;
  versao++;
  ouvintes.forEach((f) => f());
}

/* Calção e meião do designer não têm estampa: só cor. Cada um tem o seu "modelo" único. */
const LISO: Record<'calcao' | 'meiao', Estampa> = {
  calcao: { id: 'liso', codModelo: '000', nome: 'Liso', peca: 'calcao', corBasePadrao: PADRAO.calcao, camadas: [] },
  meiao: {
    id: 'liso', codModelo: '000', nome: 'Liso', peca: 'meiao', corBasePadrao: PADRAO.meiaoBase, camadas: [],
  },
};

/** Modelo com que o simulador abre: o primeiro dos modelos do cliente que vestem a modelagem Raglan
    (a de arranque), ou o primeiro da lista. */
export function modeloInicial(): string {
  const l = CAMISOLAS;
  return (l.find((e) => (e.corteFixo ?? 'raglan') === 'raglan') ?? l[0]).id;
}

export function estampasDoMotor(peca: PecaKit): Estampa[] {
  return peca === 'camisola' ? CAMISOLAS : [LISO[peca]];
}

/** Estampa por id; um id desconhecido (conjuntos guardados com o motor antigo) cai no primeiro. */
export function estampaDoMotor(peca: PecaKit, id: string): Estampa {
  if (peca === 'camisola' && PREVIA && id === PREVIA.id) return PREVIA;
  const lista = estampasDoMotor(peca);
  return lista.find((e) => e.id === id) ?? lista.find((e) => e.id === modeloInicial()) ?? lista[0];
}

/** Configuração de uma peça acabada de escolher: cor base, zonas e camadas do modelo. */
export function configDeEstampa(_peca: PecaKit, estampa: Estampa): PecaConfig {
  return {
    estampaId: estampa.id,
    coresZonas: { corpo: estampa.corBasePadrao, ...estampa.coresZonasPadrao },
    cores: {},
  };
}

/* ---------------------------------------------------------------- zonas -- */

/** As zonas que se colorem em cada peça (os rótulos são os do simulador do designer). */
export function zonasDaPeca(peca: PecaKit, corte: CorteCamisola = 'raglan'): ZonaPeca[] {
  if (peca === 'calcao') {
    return [{ id: 'corpo', nome: 'Cor', corPadrao: PADRAO.calcao, recebeEstampa: true }];
  }
  if (peca === 'meiao') {
    // o meião do designer tem uma só cor (o punho saiu na versão com a chuteira nova)
    return [{ id: 'corpo', nome: 'Cor', corPadrao: PADRAO.meiaoBase, recebeEstampa: true }];
  }
  return [
    { id: 'corpo', nome: 'Cor base', corPadrao: PADRAO.cb, recebeEstampa: true },
    { id: 'manga', nome: 'Mangas', corPadrao: PADRAO.manga },
    { id: 'gola', nome: 'Gola', corPadrao: PADRAO.gola },
    { id: 'tiras', nome: 'Tiras', corPadrao: PADRAO.tiras },
    ...(corte === 'polo'
      ? [
          { id: 'triangulo', nome: 'Triângulo', corPadrao: PADRAO.triangulo },
          { id: 'recorte', nome: 'Recortes', corPadrao: PADRAO.recorte },
        ]
      : []),
  ];
}

/* --------------------------------------------------------------- estado -- */

/** Traduz o design do simulador para o estado que o motor do designer consome. */
export function estadoDoDesign(d: KitDesign): EstadoMotor {
  const cam = d.pecas.camisola;
  const est = estampaDoMotor('camisola', cam.estampaId);
  const zona = (id: string, pad: string) => cam.coresZonas[id] ?? est.coresZonasPadrao?.[id] ?? pad;
  const camada = (n: number, pad: string) =>
    cam.cores[`c${n}`] ?? est.camadas.find((c) => c.id === `c${n}`)?.corPadrao ?? pad;
  const cb = cam.coresZonas.corpo ?? est.corBasePadrao;
  const manga = zona('manga', PADRAO.manga), gola = zona('gola', PADRAO.gola), tiras = zona('tiras', PADRAO.tiras);
  // camadas ligadas a uma zona seguem a cor dela; as fixas ficam como o desenho as trouxe
  const seguem: Record<string, string> = { corpo: cb, manga, gola, tiras };
  const ligadas = Object.fromEntries(
    Object.entries(est.ligacoes ?? {}).map(([id, alvo]) => [id, alvo.startsWith('#') ? alvo : seguem[alvo]]),
  );
  return {
    tipo: d.corte ?? 'raglan',
    modelo: est.id,
    cb,
    cam: { ...Object.fromEntries(est.camadas.map((c) => [c.id, cam.cores[c.id] ?? c.corPadrao])), ...ligadas },
    c1: camada(1, PADRAO.c1), c2: camada(2, PADRAO.c2), c3: camada(3, PADRAO.c3),
    corManga: manga,
    corGola: gola,
    corPunho: tiras,
    corTri: zona('triangulo', PADRAO.triangulo),
    corRecorte: zona('recorte', PADRAO.recorte),
    mangaModo: d.mangaArte ? 'arte' : 'cor',
    tiras: d.tiras ?? true,
    sb: d.pecas.calcao?.coresZonas.corpo ?? PADRAO.calcao,
    mb: d.pecas.meiao?.coresZonas.corpo ?? PADRAO.meiaoBase,
    m1: d.pecas.meiao?.coresZonas.punho ?? PADRAO.meiaoPunho,
  };
}

export { miniaturaModelo, renderVista, recortePeca, GEOMETRIA };

/** Põe em cache o jogador, as sombras e as máscaras. Nunca falha nem fica pendurado: se a rede
    estiver má o simulador abre na mesma e as imagens vão aparecendo. */
export function precarregarMotor(): Promise<void> {
  const carregar = (url: string) =>
    new Promise<void>((ok) => {
      const img = new Image();
      img.onload = img.onerror = () => ok();
      img.src = url;
    });
  const tudo = Promise.all((urlsDoMotor() as string[]).map(carregar)).then(() => undefined);
  return Promise.race([tudo, new Promise<void>((ok) => setTimeout(ok, 8000))]);
}
