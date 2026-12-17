import type { ModeloConvertido } from './converterMolde';
import type { Estampa, LadoKit, PecaKit } from '@/types/kit';
import { registarEstampas, corteComArte } from './kitDemo';
import { AMOSTRAS, CAIXAS, type Caixa } from './kitCaixasLegado';
import { fetchKitTemplates, type KitTemplateRow } from './api';
import * as milan from './estampas/milanDados';

/**
 * Regista os TEMAS REAIS convertidos dos ficheiros do cliente.
 *
 * Para acrescentar um tema novo:
 *   1. python3 scripts/converter-estampa.py "<ficheiro>.svg" \
 *        src/lib/estampas/<nome>Dados.ts <prefixo-curto>
 *   2. acrescentar uma linha à tabela TEMAS abaixo.
 *
 * O desenho convertido é plano e serve as TRÊS peças com o mesmo
 * Cod. Modelo (vincula no sincronizar, como na referência): só muda a
 * caixa onde estica — tronco na camisola, peça inteira nas outras.
 *
 * Este módulo é importado dinamicamente (ver `KitLab`): cada tema pesa
 * megabytes de vetores e não pode carregar com o app.
 */

interface DadosTema {
  QUADRO: { x: number; y: number; w: number; h: number };
  COR_FUNDO: string | null;
  CAMADAS: { id: string; cor: string; svg: string }[];
  /** Cores por omissão das zonas da peça (gola, punhos) — ver `Estampa`. */
  CORES_ZONAS?: Record<string, string> | null;
  /** Estilo físico da gola no palco (ex. "bico") — ver `moldeDemo`. */
  GOLA_ESTILO?: string | null;
}

interface Tema {
  id: string;
  nome: string;
  codModelo: string;
  /** Arte única, esticada às três peças (temas planos, tipo riscas). */
  dados?: DadosTema;
  /** Arte DESENHADA POR PEÇA, dentro do molde de cada uma — o formato que
      o cliente usa (ver scripts/converter-molde.py). Uma peça sem arte
      própria fica com a cor base; um lado sem arte própria repete a da
      frente (foi o comportamento de sempre, até haver fotos de costas). */
  porPeca?: Partial<Record<PecaKit, Partial<Record<LadoKit, DadosTema>>>>;
  /** Cor da peça por baixo da arte, quando o molde não traz fundo próprio
      (o Aston Vila desenha o corpo em vez de o preencher). */
  corBase?: string;
}

/**
 * Rótulo de uma camada da estampa: "Camada A", "Camada B", ...
 *
 * De propósito SEM significado. Tentei nomes descritivos ("Faixa",
 * "Mangas") e chocaram com as ZONAS da peça, que já se chamam Gola e
 * Mangas: o painel mostrava dois "Mangas" e não se percebia qual era o
 * tecido e qual era o desenho. As letras separam os dois mundos de vez —
 * zonas têm nome de peça, camadas têm letra — e servem qualquer tema que
 * o cliente mande, sem tabela para manter.
 *
 * A letra é POSICIONAL, como o id (`cor1`): é o que faz a camada A da
 * camisola ser a mesma do calção e o cadeado repetir-lhe a cor.
 */
function letraDaCamada(i: number): string {
  let n = i;
  let letra = '';
  do {
    letra = String.fromCharCode(65 + (n % 26)) + letra;
    n = Math.floor(n / 26) - 1;
  } while (n >= 0);
  return letra;
}

/** Cor de fundo de uma peça: a do seu molde; senão a de outra peça do mesmo
    tema, para o conjunto ler como um só quando só a camisola tem arte. */
function fundoDe(tema: Tema, dados?: DadosTema): string {
  const doTema =
    tema.dados?.COR_FUNDO ??
    Object.values(tema.porPeca ?? {})
      .flatMap((lados) => Object.values(lados ?? {}))
      .find((d) => d?.COR_FUNDO)?.COR_FUNDO;
  return dados?.COR_FUNDO ?? doTema ?? tema.corBase ?? '#221f20';
}

/**
 * Só o MILAN vive no código: é o único tema no formato do Illustrator
 * (arte única esticada às três peças, ~3 MB de vetores) que o painel de
 * administração não sabe receber. Os temas em formato de MOLDE — Dino,
 * Aska, Aston Vila e os que vierem — vivem na tabela `kit_templates` e
 * gerem-se no /admin; os ficheiros convertidos ficam em src/lib/estampas/
 * como cópia de segurança do que foi semeado.
 */
const TEMAS: Tema[] = [
  {
    id: 'milan',
    nome: 'Milan',
    codModelo: '003',
    dados: milan,
  },
];

function naCaixa(dados: DadosTema, svg: string, c: Caixa, lado: LadoKit, peca: PecaKit): string {
  const q = dados.QUADRO;
  const sx = c.w / q.w;
  const sy = c.h / q.h;
  const t = `translate(${(c.x - q.x * sx).toFixed(2)} ${(c.y - q.y * sy).toFixed(2)}) scale(${sx.toFixed(4)} ${sy.toFixed(4)})`;
  // os ids dos recortes levam peça e lado no nome: as seis composições
  // (3 peças × frente/verso) montam no DOM em simultâneo
  return `<g transform="${t}">${svg.split('__L__').join(`${peca}-${lado}`)}</g>`;
}

function estampaDoTema(tema: Tema, peca: PecaKit): Estampa {
  // arte por peça e por LADO quando o tema a tem; senão a arte única
  // do tema serve os dois lados (temas planos, tipo riscas)
  const porLado = tema.porPeca
    ? tema.porPeca[peca]
    : tema.dados && { frente: tema.dados, verso: tema.dados };
  const frente = porLado?.frente;
  const verso = porLado?.verso ?? frente;
  // as famílias de cor são POSICIONAIS e partilhadas entre os lados:
  // a camada i pinta a frente E as costas com o mesmo controlo
  const n = Math.max(frente?.CAMADAS.length ?? 0, verso?.CAMADAS.length ?? 0);
  return {
    id: `${tema.id}-${peca}`,
    codModelo: tema.codModelo,
    nome: tema.nome,
    peca,
    corBasePadrao: fundoDe(tema, frente),
    coresZonasPadrao: frente?.CORES_ZONAS ?? undefined,
    golaEstilo: corteComArte(frente?.GOLA_ESTILO, n > 0),
    amostraViewBox: AMOSTRAS[peca],
    camadas: Array.from({ length: n }, (_, i) => {
      const cf = frente?.CAMADAS[i];
      const cv = verso?.CAMADAS[i];
      return {
        id: (cf ?? cv)!.id,
        nome: `Camada ${letraDaCamada(i)}`,
        corPadrao: (cf ?? cv)!.cor,
        desenho: {
          ...(cf && { frente: naCaixa(frente!, cf.svg, CAIXAS[peca].frente, 'frente', peca) }),
          ...(cv && { verso: naCaixa(verso!, cv.svg, CAIXAS[peca].verso, 'verso', peca) }),
        },
      };
    }),
  };
}

function registar(tema: Tema) {
  registarEstampas((['camisola', 'calcao', 'meiao'] as PecaKit[]).map((peca) => estampaDoTema(tema, peca)));
}

/** A camisola tal como o simulador a vai mostrar, para a prévia do painel (ainda não gravada). */
export function estampaDePrevia(
  modelo: ModeloConvertido,
  golaEstilo: string | null,
): Estampa {
  const porLado: Partial<Record<LadoKit, DadosTema>> = {};
  for (const lado of ['frente', 'verso'] as const) {
    const m = modelo[lado];
    if (!m) continue;
    porLado[lado] = {
      QUADRO: m.quadro,
      COR_FUNDO: m.corFundo,
      CAMADAS: m.camadas,
      CORES_ZONAS: m.coresZonas,
      GOLA_ESTILO: golaEstilo,
    };
  }
  return estampaDoTema({ id: 'previa', nome: 'Prévia', codModelo: '000', porPeca: { camisola: porLado } }, 'camisola');
}

/** Temas que vieram no código, convertidos por nós. */
export function registarReais() {
  TEMAS.forEach(registar);
}

/**
 * Temas inseridos pela KYPZL no painel de administração.
 *
 * Entram DEPOIS dos do código e pelo mesmo caminho — a partir daqui o motor
 * não distingue uns dos outros. Falhar a ir buscá-los não pode partir o
 * simulador: sem rede, ficam os que vieram no código.
 */
export async function registarDaBaseDeDados(): Promise<number> {
  let linhas: KitTemplateRow[] = [];
  try {
    linhas = await fetchKitTemplates();
  } catch (e) {
    console.warn('[kitReal] modelos da base de dados:', e);
    return 0;
  }

  const porCodigo = new Map<string, KitTemplateRow[]>();
  for (const l of linhas) {
    porCodigo.set(l.cod_modelo, [...(porCodigo.get(l.cod_modelo) ?? []), l]);
  }

  for (const [cod, pecas] of porCodigo) {
    const porPeca: NonNullable<Tema['porPeca']> = {};
    for (const p of pecas) {
      (porPeca[p.peca] ??= {})[p.lado] = {
        QUADRO: p.quadro,
        COR_FUNDO: p.cor_fundo,
        CAMADAS: p.camadas,
        CORES_ZONAS: p.cores_zonas,
        GOLA_ESTILO: p.gola_estilo,
      };
    }
    registar({ id: `bd-${cod}`, nome: pecas[0].nome, codModelo: cod, porPeca });
  }

  return porCodigo.size;
}
