import { create } from 'zustand';
import logoKypzl from '@/assets/kypzl-logo-branca.png';
import type { Aplicacao, CorteCamisola, KitDesign, PecaConfig, PecaKit, TipoAplicacao } from '@/types/kit';
import { PECAS_KIT } from '@/types/kit';
import { configDeEstampa, estampaDoMotor, estampasDoMotor, modeloInicial } from '@/lib/motor/catalogo';
import { locaisPara } from '@/lib/kitLocais';

/**
 * Estado do conjunto (camisola + calção + meião) no simulador por template.
 *
 * O CADEADO é um só e manda em tudo: fechado, o que se mexe numa peça
 * mexe nas três; aberto, cada peça anda por si. É por isso que as ações
 * recebem a peça de ORIGEM e depois propagam — quem mexeu manda.
 */

/** A última estampa escolhida em cada modelagem (para voltar a ela ao regressar a esse separador). */
const ULTIMA_POR_CORTE: Partial<Record<CorteCamisola, string>> = {};

function configInicial(peca: PecaKit): PecaConfig {
  // o simulador abre como o do designer: modelo inicial e as cores dele
  return configDeEstampa(peca, estampaDoMotor(peca, peca === 'camisola' ? modeloInicial() : 'liso'));
}

/** Com o cadeado fechado, calção e meião levam SEMPRE a cor base da camisola (o punho do meião
    e as zonas da camisola ficam como estão). */
function comBaseDaCamisola(pecas: KitDesign['pecas']): KitDesign['pecas'] {
  const base = pecas.camisola.coresZonas.corpo;
  if (!base) return pecas;
  return {
    ...pecas,
    calcao: { ...pecas.calcao, coresZonas: { ...pecas.calcao.coresZonas, corpo: base } },
    meiao: { ...pecas.meiao, coresZonas: { ...pecas.meiao.coresZonas, corpo: base } },
  };
}

function designInicial(): KitDesign {
  return {
    pecas: comBaseDaCamisola({
      camisola: configInicial('camisola'),
      calcao: configInicial('calcao'),
      meiao: configInicial('meiao'),
    }),
    corte: 'raglan',
    mangaArte: false,
    tiras: true,
    sincronizado: true,
    // o simulador ABRE como a referência do concorrente (pedido do
    // cliente, 2026-09-04): escudo KYPZL ao peito E número 10 nas costas,
    // sem ninguém clicar — o painel permite trocar/tirar os dois
    aplicacoes: [
      {
        ...aplicacaoInicial('logo', 'peito-esq'),
        imagem: logoKypzl,
        nomeFicheiro: 'Logo KYPZL (padrão)',
      },
      aplicacaoInicial('numero', 'numero-costas'),
    ],
  };
}

/** Sítio por omissão de cada tipo — o que a produção espera se ninguém
    mexer: o nome em arco nas costas, o número por baixo, o escudo ao peito. */
const LOCAL_PADRAO: Record<TipoAplicacao, string> = {
  texto: 'nome-costas',
  numero: 'numero-costas',
  logo: 'peito-esq',
};

function aplicacaoInicial(tipo: TipoAplicacao, localId?: string): Aplicacao {
  const local = localId ?? LOCAL_PADRAO[tipo];
  return {
    id: `ap-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
    tipo,
    // se o local pedido não aceitar o tipo, cai no primeiro que aceite
    localId: locaisPara(tipo).some((l) => l.id === local)
      ? local
      : (locaisPara(tipo)[0]?.id ?? local),
    // conteúdos FIXOS de mostra: o cliente só muda cores no painel (regra
    // de 2026-09-04); os nomes/números reais combinam-se no orçamento
    texto: tipo === 'numero' ? '10' : tipo === 'texto' ? 'NOME' : undefined,
    cor: '#ffffff',
    corContorno: '#111111',
    fonteId: 'anton',
    escala: 1,
    dx: 0,
    dy: 0,
  };
}

/* Número e logo no mesmo sítio do peito ficavam um por cima do outro
   ("KY10"). A regra (2026-09-04, afinada no mesmo dia): QUEM O UTILIZADOR
   ACABOU DE MOVER ganha o lugar, e o OUTRO salta para o canto oposto —
   pôr o número em cima do escudo empurra o escudo; mover o escudo pelo
   painel dele para cima do número empurra o número. Vão alternando sem
   nunca se sobreporem, e nenhum painel fica "bloqueado". */
const SITIOS_PEITO = ['peito-esq', 'peito-centro', 'peito-dir'];
const PEITO_OPOSTO: Record<string, string> = {
  'peito-esq': 'peito-dir',
  'peito-dir': 'peito-esq',
  'peito-centro': 'peito-esq',
};

function desviarNoPeito(aplicacoes: Aplicacao[], movidaId: string): Aplicacao[] {
  const movida = aplicacoes.find((a) => a.id === movidaId);
  if (!movida || !SITIOS_PEITO.includes(movida.localId)) return aplicacoes;
  if (movida.tipo !== 'numero' && movida.tipo !== 'logo') return aplicacoes;
  return aplicacoes.map((a) =>
    a.id !== movida.id
    && (a.tipo === 'numero' || a.tipo === 'logo')
    && a.localId === movida.localId
      ? { ...a, localId: PEITO_OPOSTO[movida.localId] }
      : a,
  );
}

export interface KitStore {
  design: KitDesign;
  /** Local assinalado com a guia tracejada no visualizador enquanto o
      utilizador mexe nele no painel. Não faz parte do design. */
  localEmFoco: string | null;
  setLocalEmFoco: (localId: string | null) => void;

  /** Peças que recebem a alteração feita em `origem` (ela própria incluída). */
  alvos: (origem: PecaKit) => PecaKit[];

  setEstampa: (origem: PecaKit, estampaId: string) => void;
  setCorZona: (origem: PecaKit, zonaId: string, cor: string) => void;
  setCorCamada: (origem: PecaKit, camadaId: string, cor: string) => void;
  setCorte: (corte: CorteCamisola) => void;
  setMangaArte: (ligado: boolean) => void;
  setTiras: (ligado: boolean) => void;
  toggleSincronizar: () => void;
  reset: () => void;

  /** Acrescenta um nome/número/logo e devolve-o, para o painel lhe acender
      a guia no visualizador. */
  addAplicacao: (tipo: TipoAplicacao, localId?: string) => Aplicacao;
  setAplicacao: (id: string, mudanca: Partial<Aplicacao>) => void;
  removerAplicacao: (id: string) => void;
}

export const useKitStore = create<KitStore>((set, get) => ({
  design: designInicial(),
  localEmFoco: null,

  setLocalEmFoco: (localId) => set({ localEmFoco: localId }),

  /* Um único cadeado manda em TUDO — cores das zonas, cores das camadas e
     escolha de estampa. Ter regras diferentes por tipo de alteração era o
     que fazia a cor base seguir sem ninguém perceber porquê. */
  alvos: (origem) => (get().design.sincronizado ? PECAS_KIT : [origem]),

  /* Só a camisola tem modelos: calção e meião do designer são lisos. Escolher um modelo
     adota as cores de origem dele (cor base, camadas, mangas, gola e tiras), como no
     simulador do designer — por isso o calção e o meião ficam como estavam. */
  setEstampa: (_origem, estampaId) => {
    const estampa = estampaDoMotor('camisola', estampaId);
    if (estampa.corteFixo) ULTIMA_POR_CORTE[estampa.corteFixo] = estampa.id;
    set((s) => {
      const pecas = { ...s.design.pecas, camisola: configDeEstampa('camisola', estampa) };
      return {
        design: {
          ...s.design,
          // os modelos que já existiam trazem a sua gola e a arte pela manga
          corte: estampa.corteFixo ?? s.design.corte,
          mangaArte: estampa.mangaArtePadrao ?? false,
          pecas: s.design.sincronizado ? comBaseDaCamisola(pecas) : pecas,
        },
      };
    });
  },

  /* O cadeado liga a COR BASE das três peças (como o "Sincronizar cores" do designer): mexer na
     base de uma, mexe nas outras duas, e escolher um modelo novo leva o calção e o meião atrás.
     Gola, mangas, tiras e o punho do meião são de uma peça só. */
  setCorZona: (origem, zonaId, cor) => {
    const alvos: PecaKit[] =
      zonaId === 'corpo' && get().design.sincronizado ? PECAS_KIT : [origem];
    set((s) => {
      const pecas = { ...s.design.pecas };
      for (const peca of alvos) {
        pecas[peca] = {
          ...pecas[peca],
          coresZonas: { ...pecas[peca].coresZonas, [zonaId]: cor },
        };
      }
      return { design: { ...s.design, pecas } };
    });
  },

  setCorCamada: (origem, camadaId, cor) =>
    set((s) => ({
      design: {
        ...s.design,
        pecas: {
          ...s.design.pecas,
          [origem]: {
            ...s.design.pecas[origem],
            cores: { ...s.design.pecas[origem].cores, [camadaId]: cor },
          },
        },
      },
    })),

  /* Cada estampa tem a SUA modelagem (a gola em que foi desenhada): trocar de Raglan para Polo ou
     Redonda não veste a estampa noutra gola, passa para uma estampa dessa modelagem — a última que
     o cliente tinha escolhido nela, ou a primeira. */
  setCorte: (corte) => {
    const s = get();
    const atual = estampaDoMotor('camisola', s.design.pecas.camisola.estampaId);
    if (atual.corteFixo && atual.corteFixo !== corte) {
      const lista = estampasDoMotor('camisola').filter((e) => !e.corteFixo || e.corteFixo === corte);
      const alvo = lista.find((e) => e.id === ULTIMA_POR_CORTE[corte]) ?? lista[0];
      if (alvo) {
        get().setEstampa('camisola', alvo.id);
        return;
      }
    }
    set((st) => ({ design: { ...st.design, corte } }));
  },
  setMangaArte: (ligado) => set((s) => ({ design: { ...s.design, mangaArte: ligado } })),
  setTiras: (ligado) => set((s) => ({ design: { ...s.design, tiras: ligado } })),

  // ao fechar o cadeado, calção e meião passam logo para a cor base da camisola
  toggleSincronizar: () =>
    set((s) => {
      const sincronizado = !s.design.sincronizado;
      return {
        design: {
          ...s.design,
          sincronizado,
          pecas: sincronizado ? comBaseDaCamisola(s.design.pecas) : s.design.pecas,
        },
      };
    }),

  reset: () => set({ design: designInicial(), localEmFoco: null }),

  /* ------------------------------------------------------- aplicações -- */
  /* Ao contrário das cores, as aplicações NÃO seguem o cadeado: um número
     nas costas não tem equivalente no meião, e repetir um escudo por todas
     as peças nunca é o que se quer. Cada uma vive no seu local. */

  addAplicacao: (tipo, localId) => {
    const nova = aplicacaoInicial(tipo, localId);
    set((s) => ({
      design: {
        ...s.design,
        aplicacoes: desviarNoPeito([...(s.design.aplicacoes ?? []), nova], nova.id),
      },
    }));
    return nova;
  },

  setAplicacao: (id, mudanca) =>
    set((s) => ({
      design: {
        ...s.design,
        aplicacoes: desviarNoPeito(
          (s.design.aplicacoes ?? []).map((a) => (a.id === id ? { ...a, ...mudanca } : a)),
          id,
        ),
      },
    })),

  removerAplicacao: (id) =>
    set((s) => ({
      design: {
        ...s.design,
        aplicacoes: (s.design.aplicacoes ?? []).filter((a) => a.id !== id),
      },
    })),
}));
