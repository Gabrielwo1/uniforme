import { useMemo, useState } from 'react';
import { AlertTriangle, Check } from 'lucide-react';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '../ui/dialog';
import { Button } from '../ui/button';
import { VistaJogador } from '../kit/VistaJogador';
import { configDeEstampa, estampaDePreviaMotor, estampaDoMotor, type DadosLegado } from '@/lib/motor/catalogo';
import { PAPEIS, type Papel } from '@/lib/papeisCamada';
import type { ModeloConvertido, MoldeConvertido } from '@/lib/converterMolde';
import type { CorteCamisola, KitDesign } from '@/types/kit';

/**
 * Confirmar as cores de um modelo, depois de o subir (ou quando já está guardado).
 *
 * Mostra o modelo vestido e, por baixo, cada COR que o desenho traz: o cliente diz o que ela é —
 * cor base, mangas, gola, tiras, uma camada do desenho que o cliente final escolhe, uma cor fixa ou
 * "não usar". O que fica ligado a uma zona passa a segui-la (mudar a cor base muda tudo o que é
 * base, frente e costas); não aparece como camada à parte no simulador. Trocar uma cor aqui
 * mostra logo na peça quais as partes que ela pinta.
 */
const NOME_ZONA: Record<string, string> = {
  gola: 'Gola', manga: 'Mangas', mangas: 'Punhos / tiras', cinto: 'Cinto', triangulo: 'Triângulo', lateral: 'Laterais', linha: 'Linha',
};

const vazia = (svg: string) => svg.replace(/\s/g, '').length <= 4;

interface Linha { id: string; cor: string; papel: Papel | 'livre'; frente: boolean; verso: boolean }

function linhasDe(m: ModeloConvertido): Linha[] {
  const mapa = new Map<string, Linha>();
  for (const lado of ['frente', 'verso'] as const) {
    for (const c of m[lado]?.camadas ?? []) {
      const l = mapa.get(c.id) ?? { id: c.id, cor: c.cor, papel: c.papel ?? 'livre', frente: false, verso: false };
      if (!vazia(c.svg)) l[lado] = true;
      mapa.set(c.id, l);
    }
  }
  return [...mapa.values()];
}

/** O modelo ainda por guardar, vestido pelo motor do simulador: um `KitDesign` com as cores de origem. */
export function designDePrevia(modelo: ModeloConvertido, cod: string, nome: string, corte: CorteCamisola): KitDesign {
  const dados = (m: MoldeConvertido | null): DadosLegado | undefined =>
    m ? { quadro: m.quadro, camadas: m.camadas, corFundo: m.corFundo, coresZonas: m.coresZonas, golaEstilo: null } : undefined;
  const estampa = estampaDePreviaMotor({ cod, nome, frente: dados(modelo.frente), verso: dados(modelo.verso) });
  return {
    pecas: {
      camisola: configDeEstampa('camisola', estampa),
      calcao: configDeEstampa('calcao', estampaDoMotor('calcao', 'liso')),
      meiao: configDeEstampa('meiao', estampaDoMotor('meiao', 'liso')),
    },
    corte,
    mangaArte: estampa.mangaArtePadrao,
    tiras: true,
    sincronizado: false,
    aplicacoes: [],
  };
}

/** Frente e verso do modelo no jogador, lado a lado (torso). */
export function PreviaCamisola({ modelo, cod, nome, corte }: { modelo: ModeloConvertido; cod: string; nome: string; corte: CorteCamisola }) {
  const design = useMemo(() => designDePrevia(modelo, cod, nome, corte), [modelo, cod, nome, corte]);
  return (
    <div className="grid grid-cols-2 gap-1.5">
      {(['frente', 'verso'] as const).map((lado) => (
        <div key={lado} className="space-y-0.5">
          <div className="aspect-[520/560] overflow-hidden rounded-md border bg-gradient-to-b from-[#dfe4ea] to-[#b9c2cc]">
            {modelo[lado] ? (
              <VistaJogador design={design} lado={lado} viewBox="40 190 520 560" />
            ) : (
              <p className="flex h-full items-center justify-center text-[10px] text-muted-foreground">sem {lado}</p>
            )}
          </div>
          <p className="text-center text-[10px] font-semibold capitalize text-muted-foreground">{lado}</p>
        </div>
      ))}
    </div>
  );
}

export function LigarCores({
  nome,
  cod,
  modelo,
  corte,
  aConfirmar,
  aFechar,
}: {
  nome: string;
  cod: string;
  modelo: ModeloConvertido;
  corte: CorteCamisola;
  aConfirmar: (m: ModeloConvertido) => void;
  aFechar: () => void;
}) {
  const [linhas, setLinhas] = useState<Linha[]>(() => linhasDe(modelo));
  const [zonas, setZonas] = useState<Record<string, string>>(
    () => (modelo.frente ?? modelo.verso)?.coresZonas ?? {},
  );

  const aplicar = (m: MoldeConvertido | null): MoldeConvertido | null =>
    m && {
      ...m,
      camadas: m.camadas.map((c) => {
        const l = linhas.find((x) => x.id === c.id)!;
        const { papel: _antigo, ...resto } = c;
        return { ...resto, cor: l.cor, ...(l.papel !== 'livre' && { papel: l.papel }) };
      }),
      corFundo: (() => {
        const base = linhas.find((l) => l.papel === 'base');
        return base ? base.cor : m.corFundo;
      })(),
      coresZonas: Object.keys(zonas).length ? zonas : m.coresZonas,
    };

  const editado: ModeloConvertido = useMemo(
    () => ({ ...modelo, frente: aplicar(modelo.frente), verso: aplicar(modelo.verso) }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [modelo, linhas, zonas],
  );

  const mexer = (id: string, mudanca: Partial<Linha>) =>
    setLinhas((v) => v.map((l) => (l.id === id ? { ...l, ...mudanca } : l)));

  const bases = linhas.filter((l) => l.papel === 'base').length;
  const temFrente = !!modelo.frente, temVerso = !!modelo.verso;

  return (
    <Dialog open onOpenChange={(a) => !a && aFechar()}>
      <DialogContent className="max-h-[92vh] max-w-5xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Confirmar as cores de {nome || 'este modelo'}</DialogTitle>
          <DialogDescription>
            Diga o que é cada cor do desenho. As que ficarem ligadas à cor base, mangas, gola ou tiras
            acompanham essa zona no simulador (frente e costas). Mude uma cor para ver, na peça, o que ela pinta.
          </DialogDescription>
        </DialogHeader>

        <div className="grid gap-4 md:grid-cols-[minmax(0,420px)_minmax(0,1fr)]">
          <div className="rounded-lg border bg-muted/30 p-2">
            <PreviaCamisola modelo={editado} cod={cod} nome={nome} corte={corte} />
          </div>

          <div className="space-y-3">
            <ul className="space-y-1.5">
              {linhas.map((l, i) => {
                const so = l.frente && !l.verso ? 'frente' : !l.frente && l.verso ? 'verso' : null;
                const semDesenho = !l.frente && !l.verso;
                return (
                  <li key={l.id} className="rounded-md border p-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        type="color"
                        value={l.cor}
                        onChange={(e) => mexer(l.id, { cor: e.target.value })}
                        title={l.cor}
                        className="h-7 w-7 cursor-pointer rounded border bg-transparent p-0"
                      />
                      <span className="w-14 text-xs font-bold">Cor {i + 1}</span>
                      <select
                        value={l.papel}
                        onChange={(e) => mexer(l.id, { papel: e.target.value as Linha['papel'] })}
                        className="h-8 min-w-0 flex-1 rounded-md border bg-background px-2 text-xs outline-none focus:border-foreground"
                      >
                        {PAPEIS.map((p) => (
                          <option key={p.id} value={p.id}>{p.nome}</option>
                        ))}
                      </select>
                      <span className="flex gap-1 text-[10px] font-semibold">
                        <span className={temFrente && l.frente ? 'text-foreground' : 'text-muted-foreground line-through'}>frente</span>
                        <span className={temVerso && l.verso ? 'text-foreground' : 'text-muted-foreground line-through'}>verso</span>
                      </span>
                    </div>
                    <p className="mt-1 text-[10px] text-muted-foreground">
                      {PAPEIS.find((p) => p.id === l.papel)?.ajuda}
                    </p>
                    {(so || semDesenho) && l.papel !== 'ignorar' && (
                      <p className="mt-1 flex items-start gap-1 text-[10px] text-amber-600">
                        <AlertTriangle className="mt-0.5 h-3 w-3 shrink-0" />
                        {semDesenho
                          ? 'Esta cor não tem desenho em nenhum lado.'
                          : `Esta cor só tem desenho na ${so}. Se devia estar nos dois lados, confira o ficheiro.`}
                      </p>
                    )}
                  </li>
                );
              })}
              {linhas.length === 0 && (
                <li className="rounded-md border p-3 text-xs text-muted-foreground">
                  Este modelo não traz camadas de desenho: só as cores das zonas abaixo.
                </li>
              )}
            </ul>

            {bases > 1 && (
              <p className="flex items-start gap-1.5 text-[11px] text-amber-600">
                <AlertTriangle className="mt-0.5 h-3 w-3 shrink-0" />
                Há {bases} cores ligadas à cor base — normalmente é só uma.
              </p>
            )}

            {Object.keys(zonas).length > 0 && (
              <div className="rounded-md border p-2">
                <p className="mb-1.5 text-[11px] font-bold uppercase tracking-wide text-muted-foreground">
                  Cores iniciais das zonas
                </p>
                <div className="flex flex-wrap gap-3">
                  {Object.entries(zonas).map(([z, cor]) => (
                    <label key={z} className="flex items-center gap-1.5 text-xs">
                      <input
                        type="color"
                        value={cor}
                        onChange={(e) => setZonas((v) => ({ ...v, [z]: e.target.value.toUpperCase() }))}
                        className="h-6 w-6 cursor-pointer rounded border bg-transparent p-0"
                      />
                      {NOME_ZONA[z] ?? z}
                    </label>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2 border-t pt-3">
          <Button variant="outline" onClick={aFechar}>Cancelar</Button>
          <Button onClick={() => aConfirmar(editado)}>
            <Check /> Confirmar
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
