import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeftRight,
  Check,
  Eye,
  EyeOff,
  FileUp,
  Loader2,
  Palette,
  Save,
  Trash2,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import { admin } from '@/lib/adminApi';
import type { KitTemplateRow } from '@/lib/api';
import { useAdminStore } from '@/store/useAdminStore';
import {
  converterModelo,
  ErroDeMolde,
  pesoAproximado,
  type ModeloConvertido,
  type MoldeConvertido,
  type CorteCamisola,
} from '@/lib/converterMolde';
import { corteComArte, moldeDemo } from '@/lib/kitDemo';
import type { Estampa, PecaConfig } from '@/types/kit';
import { CamadaFixa } from '../kit/CamadaFixa';
import { PecaMockup } from '../kit/PecaMockup';
import { LADOS_KIT, LADO_LABEL, PECAS_KIT, PECA_LABEL, type PecaKit } from '@/types/kit';
import { cn } from '@/lib/utils';
import { Button } from '../ui/button';
import { Espera } from './PainelKpis';
import { LigarCores, PreviaCamisola } from './LigarCores';
import { corteDoEstilo } from '@/lib/motor/catalogo';

/**
 * Inserir modelos novos.
 *
 * A regra que mantém isto simples: um modelo é a arte de UMA PEÇA. Envia-se
 * a camisola, o calção e o meião em separado, cada um com o seu ficheiro, e
 * o que os junta num tema é o Cód. Modelo — o mesmo número que o cadeado do
 * simulador usa para sincronizar. Um tema com só a camisola é válido: as
 * outras peças ficam com a cor base.
 *
 * O ficheiro é o do Corel do designer, com a FRENTE e o VERSO lado a lado
 * (frente à esquerda). Um só envio grava os dois lados, já no padrão da casa:
 * fundo, arte, mangas pela costura real, e a cor da gola e dos punhos lida
 * das peças soltas do molde. Se o ficheiro vier com o verso à esquerda, há um
 * botão para trocar.
 *
 * Nada é guardado às cegas. Cada ficheiro é convertido AQUI, no browser, e o
 * painel mostra o que encontrou — caixa do molde, cor de fundo, camadas —
 * antes de deixar gravar. Se o ficheiro não estiver no formato, diz porquê
 * em vez de gravar um modelo partido.
 */
type Estado =
  | { fase: 'vazio' }
  | { fase: 'erro'; mensagem: string; ficheiro: string }
  | { fase: 'pronto'; modelo: ModeloConvertido; ficheiro: string; texto: string; trocado: boolean };

/** As três camisetas em uso: cada template é encaixado na escolhida. */
type Camiseta = 'padrao' | CorteCamisola;
const CAMISETAS: { id: Camiseta; nome: string }[] = [
  { id: 'padrao', nome: 'Padrão (gola redonda)' },
  { id: 'raglan', nome: 'Gola V Raglan' },
  { id: 'polo', nome: 'Polo Triângulo' },
];
const corteDe = (c: Camiseta): CorteCamisola | undefined => (c === 'padrao' ? undefined : c);
const NOME_ZONA: Record<string, string> = {
  gola: 'Gola', manga: 'Mangas', mangas: 'Punhos', triangulo: 'Triângulo', lateral: 'Laterais',
};

export function GestorModelos() {
  const codigo = useAdminStore((s) => s.codigo)!;
  const [nome, setNome] = useState('');
  const [codModelo, setCodModelo] = useState('');
  const [pecas, setPecas] = useState<Record<PecaKit, Estado>>({
    camisola: { fase: 'vazio' },
    calcao: { fase: 'vazio' },
    meiao: { fase: 'vazio' },
  });
  const [aGuardar, setAGuardar] = useState(false);
  // sem escolha por omissão: a pergunta é feita em cada modelo novo
  const [camiseta, setCamiseta] = useState<Camiseta | null>(null);
  const [guardados, setGuardados] = useState<KitTemplateRow[] | null>(null);
  // pop-up de confirmação das cores do modelo que acabou de subir
  const [aLigar, setALigar] = useState(false);

  const recarregar = () => admin.modelos(codigo).then(setGuardados);
  useEffect(() => {
    recarregar();
  }, []);

  const prontas = PECAS_KIT.filter((p) => pecas[p].fase === 'pronto');
  const podeGuardar = nome.trim() !== '' && codModelo.trim() !== '' && prontas.length > 0;

  const escolher = async (c: Camiseta) => {
    setCamiseta(c);
    const atual = pecas.camisola;
    if (atual.fase !== 'pronto') return;
    const modelo = await converterModelo(atual.texto, { camisola: true, trocar: atual.trocado, corte: corteDe(c) });
    setPecas((v) => ({ ...v, camisola: { ...atual, modelo } }));
    // a conversão recomeça do ficheiro (as cores já confirmadas perdem-se): pergunta outra vez
    if (((modelo.frente ?? modelo.verso)?.camadas.length ?? 0) > 0) setALigar(true);
  };

  const limpar = () => {
    setCamiseta(null);
    setNome('');
    setCodModelo('');
    setPecas({ camisola: { fase: 'vazio' }, calcao: { fase: 'vazio' }, meiao: { fase: 'vazio' } });
  };

  const guardar = async () => {
    if (!podeGuardar) return;
    setAGuardar(true);
    try {
      // uma peça de cada vez, e para se ao primeiro erro: gravar metade de
      // um tema e dizer que correu bem seria pior do que não gravar nada
      for (const peca of prontas) {
        const estado = pecas[peca];
        if (estado.fase !== 'pronto') continue;
        for (const lado of LADOS_KIT) {
          const molde = estado.modelo[lado];
          if (!molde) continue;
          await admin.guardarModelo(codigo, {
            cod_modelo: codModelo.trim(),
            nome: nome.trim(),
            peca,
            lado,
            quadro: molde.quadro,
            cor_fundo: molde.corFundo,
            camadas: molde.camadas,
            // gola e punhos: lidos das peças soltas do molde (só a camisola)
            cores_zonas: molde.coresZonas,
            // em que camiseta o template encaixa (a padrão não tem estilo)
            ...(peca === 'camisola' && camiseta && { gola_estilo: corteDe(camiseta) ?? null }),
          });
        }
      }
      toast.success(
        `${nome.trim()} guardado — ${prontas.map((p) => PECA_LABEL[p]).join(', ')}.`,
      );
      limpar();
      await recarregar();
    } catch (e) {
      toast.error(`Não foi possível guardar: ${(e as Error).message}`);
    } finally {
      setAGuardar(false);
    }
  };

  return (
    <div className="space-y-5">
      <section className="space-y-4 rounded-lg border bg-card p-4 shadow-sm">
        <div>
          <h2 className="text-sm font-bold">Novo modelo</h2>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Um ficheiro por peça. O Cód. Modelo é o que junta as três num
            tema — use o mesmo código para camisola, calção e meião.
          </p>
        </div>

        <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_140px]">
          <label className="space-y-1">
            <span className="text-[11px] font-bold uppercase tracking-wide text-muted-foreground">
              Nome do tema
            </span>
            <input
              value={nome}
              onChange={(e) => setNome(e.target.value)}
              placeholder="Aston Vila"
              className="h-9 w-full rounded-md border bg-background px-3 text-sm outline-none focus:border-foreground"
            />
          </label>
          <label className="space-y-1">
            <span className="text-[11px] font-bold uppercase tracking-wide text-muted-foreground">
              Cód. Modelo
            </span>
            <input
              value={codModelo}
              onChange={(e) => setCodModelo(e.target.value.replace(/\s/g, ''))}
              placeholder="007"
              className="h-9 w-full rounded-md border bg-background px-3 text-sm font-bold outline-none focus:border-foreground"
            />
          </label>
        </div>

        <fieldset className="space-y-1.5">
          <legend className="text-[11px] font-bold uppercase tracking-wide text-muted-foreground">
            Para qual camiseta é o template?
          </legend>
          <div className="grid grid-cols-3 gap-2 sm:max-w-md">
            {CAMISETAS.map((c) => (
              <button
                key={c.id}
                type="button"
                aria-pressed={camiseta === c.id}
                onClick={() => escolher(c.id)}
                className={cn(
                  'space-y-1 rounded-lg border-2 p-1.5 transition',
                  camiseta === c.id ? 'border-primary bg-primary/10' : 'border-border hover:border-foreground/40',
                )}
              >
                <NoBoneco lado="frente" camiseta={c.id} />
                <span className="block text-[11px] font-bold leading-tight">{c.nome}</span>
              </button>
            ))}
          </div>
        </fieldset>

        <div className="grid gap-3 lg:grid-cols-3">
          {PECAS_KIT.map((peca) => (
            <ZonaDaPeca
              key={peca}
              peca={peca}
              camiseta={camiseta}
              estado={pecas[peca]}
              onEstado={(e) => setPecas((v) => ({ ...v, [peca]: e }))}
              aLigar={() => setALigar(true)}
            />
          ))}
        </div>

        {aLigar && pecas.camisola.fase === 'pronto' && camiseta && (
          <LigarCores
            nome={nome}
            cod={codModelo}
            modelo={pecas.camisola.modelo}
            corte={camiseta === 'padrao' ? 'redonda' : camiseta}
            aFechar={() => setALigar(false)}
            aConfirmar={(modelo) => {
              setPecas((v) => (v.camisola.fase === 'pronto' ? { ...v, camisola: { ...v.camisola, modelo } } : v));
              setALigar(false);
            }}
          />
        )}

        <div className="flex flex-wrap items-center gap-2 border-t pt-3">
          <Button onClick={guardar} disabled={!podeGuardar || aGuardar}>
            {aGuardar ? <Loader2 className="animate-spin" /> : <Save />}
            Guardar modelo
          </Button>
          <Button variant="outline" onClick={limpar} disabled={aGuardar}>
            Limpar
          </Button>
          <p className="text-xs text-muted-foreground">
            {prontas.length === 0
              ? 'Carregue pelo menos uma peça.'
              : `${prontas.length} peça(s) prontas: ${prontas
                  .map((p) => PECA_LABEL[p])
                  .join(', ')}.`}
          </p>
        </div>
      </section>

      <section className="space-y-2">
        <h2 className="text-sm font-bold">Modelos guardados</h2>
        {guardados === null ? (
          <Espera />
        ) : guardados.length === 0 ? (
          <p className="rounded-lg border bg-card p-8 text-center text-sm text-muted-foreground">
            Ainda não há modelos na base de dados. (O tema Milan é o único
            embutido no código e não aparece nesta lista.)
          </p>
        ) : (
          <ListaGuardados linhas={guardados} aoMudar={recarregar} />
        )}
      </section>
    </div>
  );
}

/** Uma peça: largar o ficheiro, ver o que saiu de lá. */
function ZonaDaPeca({
  peca,
  camiseta,
  estado,
  onEstado,
  aLigar,
}: {
  peca: PecaKit;
  camiseta: Camiseta | null;
  estado: Estado;
  onEstado: (e: Estado) => void;
  /** Abre o pop-up de confirmação das cores (só a camisola, e só se o desenho trouxer cores). */
  aLigar: () => void;
}) {
  const [sobre, setSobre] = useState(false);

  const porEscolher = peca === 'camisola' && !camiseta;

  const converter = async (texto: string, ficheiro: string, trocado: boolean) => {
    try {
      const modelo = await converterModelo(texto, {
        camisola: peca === 'camisola',
        trocar: trocado,
        corte: peca === 'camisola' && camiseta ? corteDe(camiseta) : undefined,
      });
      onEstado({ fase: 'pronto', modelo, ficheiro, texto, trocado });
      // depois de subir, o cliente confirma o que é cada cor (base, camadas, mangas…)
      if (peca === 'camisola' && ((modelo.frente ?? modelo.verso)?.camadas.length ?? 0) > 0) aLigar();
    } catch (e) {
      // um erro que não é "do molde" é uma falha interna: mostra o motivo (e deixa o rasto na consola)
      // para se perceber o que o ficheiro tem de diferente
      if (!(e instanceof ErroDeMolde)) console.error('[importar]', ficheiro, e);
      const detalhe = e instanceof Error ? e.message.slice(0, 160) : String(e).slice(0, 160);
      onEstado({
        fase: 'erro',
        ficheiro,
        mensagem:
          e instanceof ErroDeMolde
            ? e.message
            : `Não foi possível ler este ficheiro. Motivo técnico: ${detalhe}`,
      });
    }
  };

  const ler = async (f: File | undefined) => {
    if (!f) return;
    if (porEscolher) {
      toast.error('Escolha primeiro para qual camiseta é o template.');
      return;
    }
    if (!/\.svg$/i.test(f.name)) {
      onEstado({ fase: 'erro', ficheiro: f.name, mensagem: 'O ficheiro tem de ser .svg.' });
      return;
    }
    await converter(await f.text(), f.name, false);
  };

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        setSobre(true);
      }}
      onDragLeave={() => setSobre(false)}
      onDrop={(e) => {
        e.preventDefault();
        setSobre(false);
        ler(e.dataTransfer.files[0]);
      }}
      className={cn(
        'space-y-2 rounded-lg border-2 border-dashed p-3 transition',
        sobre && 'border-primary bg-primary/5',
        estado.fase === 'pronto' && 'border-solid border-border bg-muted/30',
        estado.fase === 'erro' && 'border-destructive/50 bg-destructive/5',
      )}
    >
      <div className="flex items-center gap-2">
        <span className="text-xs font-bold">{PECA_LABEL[peca]}</span>
        {estado.fase === 'pronto' && <Check className="h-3.5 w-3.5 text-primary" />}
        {estado.fase !== 'vazio' && (
          <button
            onClick={() => onEstado({ fase: 'vazio' })}
            title="Remover"
            className="ml-auto text-muted-foreground transition hover:text-destructive"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      {estado.fase === 'vazio' && porEscolher && (
        <p className="py-5 text-center text-[11px] text-muted-foreground">
          Escolha primeiro a camiseta acima.
        </p>
      )}

      {estado.fase === 'vazio' && !porEscolher && (
        <label className="flex cursor-pointer flex-col items-center gap-1.5 py-5 text-center">
          <FileUp className="h-5 w-5 text-muted-foreground" />
          <span className="text-[11px] text-muted-foreground">
            Arraste o SVG do Corel
            <br />
            (frente + verso) ou clique
          </span>
          <input
            type="file"
            accept=".svg,image/svg+xml"
            className="hidden"
            onChange={(e) => ler(e.target.files?.[0])}
          />
        </label>
      )}

      {estado.fase === 'erro' && (
        <div className="space-y-1">
          <p className="truncate text-[11px] font-semibold">{estado.ficheiro}</p>
          <p className="flex items-start gap-1.5 text-[11px] text-destructive">
            <AlertTriangle className="mt-0.5 h-3 w-3 shrink-0" />
            {estado.mensagem}
          </p>
        </div>
      )}

      {estado.fase === 'pronto' && (
        <Resultado
          modelo={estado.modelo}
          ficheiro={estado.ficheiro}
          peca={peca}
          camiseta={camiseta}
          aTrocar={() => converter(estado.texto, estado.ficheiro, !estado.trocado)}
          aLigar={aLigar}
        />
      )}
    </div>
  );
}

/** O que a conversão encontrou, desenhado — é a prova de que vai funcionar
    antes de haver qualquer coisa gravada. Frente e verso lado a lado. */
function Resultado({
  modelo,
  ficheiro,
  peca,
  camiseta,
  aTrocar,
  aLigar,
}: {
  modelo: ModeloConvertido;
  ficheiro: string;
  peca: PecaKit;
  camiseta: Camiseta | null;
  aTrocar: () => void;
  aLigar: () => void;
}) {
  const { frente, verso } = modelo;
  const avisos = [...new Set([...modelo.avisos, ...(frente?.avisos ?? []), ...(verso?.avisos ?? [])])];
  const camadas = (frente ?? verso)!.camadas;
  const zonas = (frente ?? verso)!.coresZonas;
  const kb = Math.round(((frente ? pesoAproximado(frente) : 0) + (verso ? pesoAproximado(verso) : 0)) / 1024);

  return (
    <div className="space-y-2">
      <p className="truncate text-[11px] font-semibold">{ficheiro}</p>

      {peca === 'camisola' && camiseta ? (
        <PreviaCamisola modelo={modelo} cod="000" nome="Prévia" corte={camiseta === 'padrao' ? 'redonda' : camiseta} />
      ) : (
        <div className="grid grid-cols-2 gap-1.5">
          {LADOS_KIT.map((lado) => (
            <PreviaLado key={lado} lado={lado} molde={modelo[lado]} />
          ))}
        </div>
      )}
      {peca === 'camisola' && camadas.length > 0 && (
        <Button size="sm" variant="outline" className="w-full" onClick={aLigar}>
          <Palette /> Confirmar as cores
        </Button>
      )}
      {frente && verso && (
        <button
          onClick={aTrocar}
          className="flex items-center gap-1 text-[10px] font-semibold text-muted-foreground underline-offset-2 transition hover:text-foreground hover:underline"
        >
          <ArrowLeftRight className="h-3 w-3" />
          Trocar frente e verso
        </button>
      )}

      <div className="flex flex-wrap items-center gap-1">
        {camadas.map((c, i) => (
          <span
            key={c.id}
            title={`Camada ${String.fromCharCode(65 + i)} · ${c.cor}`}
            className="h-4 w-4 rounded border"
            style={{ backgroundColor: c.cor }}
          />
        ))}
        <span className="ml-1 text-[10px] text-muted-foreground">
          {camadas.length} camada(s) · {kb} KB
        </span>
      </div>

      {zonas && (
        <div className="flex flex-wrap items-center gap-2 text-[10px] text-muted-foreground">
          {Object.entries(zonas).map(([zona, cor]) => (
            <span key={zona} className="flex items-center gap-1">
              <span className="h-3 w-3 rounded-sm border" style={{ backgroundColor: cor }} />
              {NOME_ZONA[zona] ?? zona}
            </span>
          ))}
        </div>
      )}

      {avisos.map((a) => (
        <p key={a} className="flex items-start gap-1.5 text-[10px] text-muted-foreground">
          <AlertTriangle className="mt-0.5 h-3 w-3 shrink-0" />
          {a}
        </p>
      ))}
    </div>
  );
}

/** Janela do palco (x, y, w, h) à volta da camisola, na tela 1520×2460. */
const JANELA = { frente: [330, 330, 820, 960], verso: [250, 320, 820, 1000] } as const;

/** A camisola no boneco, pelo mesmo motor do simulador — o que se vê aqui é o que o cliente vê. */
function NoBoneco({
  lado,
  camiseta,
  estampa,
}: {
  lado: 'frente' | 'verso';
  camiseta: Camiseta;
  estampa?: Estampa;
}) {
  const golaEstilo = corteComArte(corteDe(camiseta), !!estampa?.camadas.length);
  const molde = moldeDemo('camisola', lado, golaEstilo);
  // sem estampa (os botões de escolha): cores neutras, que deixam ler o corte
  const lisa: Estampa = {
    id: 'escolha', codModelo: '000', nome: '', peca: 'camisola', corBasePadrao: '#d9d9d9', camadas: [],
  };
  const coresZonas: Record<string, string> = estampa
    ? { corpo: estampa.corBasePadrao, ...estampa.coresZonasPadrao }
    : Object.fromEntries(molde.zonas.map((z) => [z.id, z.id === 'corpo' || z.id === 'lateral' ? '#d9d9d9' : '#1f2a44']));
  const config: PecaConfig = { estampaId: (estampa ?? lisa).id, coresZonas, cores: {} };
  const [x, y, w, h] = JANELA[lado];
  return (
    <div className="relative w-full overflow-hidden rounded-md" style={{ aspectRatio: `${w} / ${h}` }}>
      <div
        className="absolute"
        style={{
          width: `${(1520 / w) * 100}%`,
          height: `${(2460 / h) * 100}%`,
          left: `${(-x / w) * 100}%`,
          top: `${(-y / h) * 100}%`,
        }}
      >
        <CamadaFixa tipo="jogador" lado={lado} className="z-0" />
        <PecaMockup molde={molde} estampa={estampa ?? lisa} config={config} className="absolute inset-0 z-10" />
      </div>
    </div>
  );
}

/** Calção e meião: a arte recortada pela caixa do molde. */
function PreviaLado({ lado, molde }: { lado: 'frente' | 'verso'; molde: MoldeConvertido | null }) {
  return (
    <div className="space-y-0.5">
      <div className="flex h-36 items-center justify-center overflow-hidden rounded-md border bg-muted/40">
        {molde ? (
          <div className="h-full" style={{ backgroundColor: molde.corFundo ?? undefined }}>
            <svg
              viewBox={`${molde.quadro.x} ${molde.quadro.y} ${molde.quadro.w} ${molde.quadro.h}`}
              className="h-full w-full"
            >
              {molde.camadas.map((c) => (
                <g key={c.id} dangerouslySetInnerHTML={{ __html: c.svg.split('__U__').join(`adm${lado}`) }} />
              ))}
            </svg>
          </div>
        ) : (
          <span className="px-2 text-center text-[10px] text-muted-foreground">sem {LADO_LABEL[lado].toLowerCase()}</span>
        )}
      </div>
      <p className="text-center text-[10px] font-semibold text-muted-foreground">{LADO_LABEL[lado]}</p>
    </div>
  );
}

/** Modelos já na base de dados, agrupados pelo código que os une num tema. */
function ListaGuardados({
  linhas,
  aoMudar,
}: {
  linhas: KitTemplateRow[];
  aoMudar: () => void;
}) {
  const codigo = useAdminStore((s) => s.codigo)!;
  const apagar = (id: string) => admin.apagarModelo(codigo, id).then(aoMudar);
  // tema cujas cores se estão a confirmar (modelo já guardado)
  const [aLigar, setALigar] = useState<string | null>(null);
  const porTema = new Map<string, KitTemplateRow[]>();
  for (const l of linhas) {
    porTema.set(l.cod_modelo, [...(porTema.get(l.cod_modelo) ?? []), l]);
  }

  return (
    <div className="space-y-2">
      {[...porTema.entries()].map(([cod, pecas]) => (
        <div key={cod} className="rounded-lg border bg-card p-3 shadow-sm">
          <div className="flex items-center gap-2">
            <span className="text-sm font-bold">{pecas[0].nome}</span>
            <span className="rounded-full bg-muted px-2 py-0.5 text-[10px] font-bold">
              Cód. {cod}
            </span>
            {pecas.some((p) => p.peca === 'camisola' && p.camadas.length > 0) && (
              <Button size="sm" variant="outline" className="ml-auto h-7" onClick={() => setALigar(cod)}>
                <Palette /> Confirmar as cores
              </Button>
            )}
          </div>

          {aLigar === cod && (
            <LigarGuardado
              linhas={pecas.filter((p) => p.peca === 'camisola')}
              aFechar={() => setALigar(null)}
              aGuardado={() => {
                setALigar(null);
                aoMudar();
              }}
            />
          )}

          <div className="mt-2 flex flex-wrap gap-2">
            {pecas.map((p) => (
              <div
                key={p.id}
                className={cn(
                  'flex items-center gap-2 rounded-md border px-2 py-1.5',
                  !p.enabled && 'opacity-50',
                )}
              >
                <span className="text-xs font-semibold">{PECA_LABEL[p.peca]}</span>
                {p.peca === 'camisola' && (
                  <span className="text-[10px] text-muted-foreground">
                    {CAMISETAS.find((c) => c.id === (p.gola_estilo ?? 'padrao'))?.nome ?? 'gola antiga'}
                    {p.lado === 'verso' ? ' · verso' : ' · frente'}
                  </span>
                )}
                <span className="flex gap-0.5">
                  {p.camadas.map((c) => (
                    <span
                      key={c.id}
                      className="h-3 w-3 rounded-sm border"
                      style={{ backgroundColor: c.cor }}
                    />
                  ))}
                </span>
                <button
                  onClick={() => admin.alternarModelo(codigo, p.id, !p.enabled).then(aoMudar)}
                  title={p.enabled ? 'Esconder do simulador' : 'Mostrar no simulador'}
                  className="text-muted-foreground transition hover:text-foreground"
                >
                  {p.enabled ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
                </button>
                <button
                  onClick={() => {
                    if (confirm(`Apagar ${PECA_LABEL[p.peca]} de ${p.nome}?`)) {
                      apagar(p.id);
                    }
                  }}
                  title="Apagar"
                  className="text-muted-foreground transition hover:text-destructive"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

/** Pop-up de confirmação das cores de um modelo JÁ guardado: lê as linhas da camisola (frente e verso),
    deixa ligar as cores e volta a gravar cada lado. */
function LigarGuardado({
  linhas,
  aFechar,
  aGuardado,
}: {
  linhas: KitTemplateRow[];
  aFechar: () => void;
  aGuardado: () => void;
}) {
  const codigo = useAdminStore((s) => s.codigo)!;
  const frente = linhas.find((l) => l.lado === 'frente');
  const verso = linhas.find((l) => l.lado === 'verso');
  const molde = (l?: KitTemplateRow): MoldeConvertido | null =>
    l ? { quadro: l.quadro, corFundo: l.cor_fundo, camadas: l.camadas, avisos: [], coresZonas: l.cores_zonas } : null;
  const modelo: ModeloConvertido = { frente: molde(frente), verso: molde(verso), avisos: [] };
  const base = (frente ?? verso)!;

  const gravar = async (novo: ModeloConvertido) => {
    try {
      for (const l of [frente, verso]) {
        const m = l && novo[l.lado];
        if (!l || !m) continue;
        await admin.guardarModelo(codigo, {
          cod_modelo: l.cod_modelo,
          nome: l.nome,
          peca: l.peca,
          lado: l.lado,
          quadro: l.quadro,
          cor_fundo: m.corFundo,
          camadas: m.camadas,
          cores_zonas: m.coresZonas,
          gola_estilo: l.gola_estilo ?? null,
        });
        // a gravação do servidor deixa a linha ativa: quem estava escondida do simulador volta a ficar
        if (!l.enabled) await admin.alternarModelo(codigo, l.id, false);
      }
      toast.success(`Cores de ${base.nome} confirmadas.`);
      aGuardado();
    } catch (e) {
      toast.error(`Não foi possível guardar: ${(e as Error).message}`);
    }
  };

  return (
    <LigarCores
      nome={base.nome}
      cod={base.cod_modelo}
      modelo={modelo}
      corte={corteDoEstilo(base.gola_estilo)}
      aFechar={aFechar}
      aConfirmar={gravar}
    />
  );
}
