import { fetchKitTemplates, type KitTemplateRow } from '../api';
import { registarLegados, type DadosLegado } from './catalogo';

/**
 * Traz para o simulador os modelos que a KYPZL já tinha inserido: o Milan (que vive no código) e os
 * da tabela `kit_templates` (Aska, Riscas, Hexágonos…). Passam a vestir o jogador do designer, cada
 * um na modelagem da sua gola. Falhar a ir buscá-los não parte nada: ficam os do designer.
 *
 * Na galeria ficam SÓ os modelos da KYPZL: os do designer (601–603) já não aparecem. As cópias deles
 * que estão na tabela (gravadas para comparar) são ignoradas, e os desenhos de demonstração (593–600)
 * não vêm: não eram nossos.
 */
const DO_DESIGNER = new Set(['601', '602', '603']);

const dados = (r: KitTemplateRow): DadosLegado => ({
  quadro: r.quadro,
  camadas: r.camadas,
  corFundo: r.cor_fundo,
  coresZonas: r.cores_zonas,
  golaEstilo: r.gola_estilo ?? null,
});

export async function carregarLegados(): Promise<void> {
  const modelos: Parameters<typeof registarLegados>[0] = [];

  try {
    const m = await import('../estampas/milanDados');
    modelos.push({
      id: 'milan-camisola', cod: '003', nome: 'Milan',
      frente: { quadro: m.QUADRO, camadas: m.CAMADAS, corFundo: m.COR_FUNDO, coresZonas: null, golaEstilo: null },
    });
  } catch (e) {
    console.warn('[legados] Milan:', e);
  }

  try {
    const linhas = (await fetchKitTemplates()).filter(
      (l) => l.enabled !== false && l.peca === 'camisola' && !DO_DESIGNER.has(l.cod_modelo),
    );
    const porCod = new Map<string, KitTemplateRow[]>();
    for (const l of linhas) porCod.set(l.cod_modelo, [...(porCod.get(l.cod_modelo) ?? []), l]);
    for (const [cod, rows] of porCod) {
      const frente = rows.find((r) => r.lado === 'frente');
      const verso = rows.find((r) => r.lado === 'verso');
      modelos.push({
        id: `bd-${cod}-camisola`, cod, nome: rows[0].nome,
        ...(frente && { frente: dados(frente) }),
        ...(verso && { verso: dados(verso) }),
      });
    }
  } catch (e) {
    console.warn('[legados] base de dados:', e);
  }

  if (modelos.length) registarLegados(modelos);
}
