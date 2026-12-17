import { estampaDoMotor, zonasDaPeca } from './motor/catalogo';
import { fontePorId, localPorId } from './kitLocais';
import { CORTE_LABEL, PECAS_KIT, PECA_LABEL } from '@/types/kit';
import type { KitOrderItem } from '@/types/kitOrder';
import type { OrderCustomer } from '@/types/order';

/**
 * Resumo do pedido para o WhatsApp da KYPZL.
 *
 * O `wa.me` só ABRE a conversa com o texto escrito — quem carrega em enviar
 * é sempre a pessoa. O texto tem de chegar sozinho: quando o Supabase não
 * está configurado, esta mensagem é o único registo que a equipa recebe.
 *
 * Fica deliberadamente curto. O URL tem limite prático (~2000 caracteres) e
 * um pedido com muitas personalizações passa-o à vontade; por isso vai o que
 * a equipa precisa para responder — quem, o quê, e as aplicações — e a ficha
 * completa com todos os hex fica no painel de administração.
 */

/** Número da KYPZL, só dígitos, com indicativo. */
export const WHATSAPP_KYPZL = '351912300289';

/** Além disto o WhatsApp começa a truncar em alguns clientes. */
const LIMITE = 1600;

function linhasDoConjunto(item: KitOrderItem): string[] {
  const linhas = [`▪️ ${item.nome}`];

  for (const peca of PECAS_KIT) {
    const config = item.design.pecas[peca];
    if (!config) continue;
    const orc = item.linhas?.[peca];
    if (orc && !orc.incluida) continue; // desmarcada = fora do orçamento
    const estampa = estampaDoMotor(peca, config.estampaId);
    const corte = item.design.corte ?? 'raglan';
    const cores = [
      ...estampa.camadas.map((c) => config.cores[c.id] ?? c.corPadrao),
      ...zonasDaPeca(peca, corte).map((z) => config.coresZonas[z.id] ?? z.corPadrao),
    ];
    // as cores repetem-se muito entre camadas: mostrar a mesma três vezes
    // só gasta caracteres
    const unicas = [...new Set(cores.map((c) => c.toUpperCase()))];
    const qtd = orc?.quantidade ?? item.quantidade;
    const modelo = peca === 'camisola' ? `${estampa.codModelo} ${CORTE_LABEL[corte]}` : estampa.nome;
    linhas.push(`   ${qtd}× ${PECA_LABEL[peca]}: ${modelo} · ${unicas.join(' ')}`);
  }

  for (const a of item.design.aplicacoes ?? []) {
    const onde = localPorId(a.localId)?.nome ?? a.localId;
    linhas.push(
      a.tipo === 'logo'
        ? `   Logo em ${onde}: ${a.nomeFicheiro ?? 'imagem enviada à parte'}`
        : `   ${onde}: "${a.texto}" (${fontePorId(a.fonteId).nome})`,
    );
  }

  return linhas;
}

export function mensagemDoPedido(cliente: OrderCustomer, itens: KitOrderItem[]): string {
  const cabecalho = [
    'Olá KYPZL! Montei um conjunto no simulador.',
    '',
    `Nome: ${cliente.name}`,
    cliente.club ? `Clube: ${cliente.club}` : '',
    `E-mail: ${cliente.email}`,
    cliente.phone ? `Telefone: ${cliente.phone}` : '',
    '',
  ].filter(Boolean);

  const corpo = itens.flatMap(linhasDoConjunto);
  const rodape = cliente.notes ? ['', `Notas: ${cliente.notes}`] : [];

  const texto = [...cabecalho, ...corpo, ...rodape].join('\n');
  return texto.length > LIMITE
    ? `${texto.slice(0, LIMITE)}\n… (detalhe completo no pedido registado)`
    : texto;
}

/** Link que abre a conversa com o resumo já escrito. */
export function linkWhatsApp(cliente: OrderCustomer, itens: KitOrderItem[]): string {
  const texto = encodeURIComponent(mensagemDoPedido(cliente, itens));
  return `https://wa.me/${WHATSAPP_KYPZL}?text=${texto}`;
}

/** E-mail geral da KYPZL. */
export const EMAIL_KYPZL = 'info@kypzl.pt';

/** `mailto:` com o MESMO resumo — para quem prefere e-mail a WhatsApp.
    O limite prático de um mailto anda perto do do wa.me, por isso a
    mensagem (já capada a 1600) serve as duas vias. */
export function linkEmail(cliente: OrderCustomer, itens: KitOrderItem[]): string {
  const assunto = encodeURIComponent('Pedido de orçamento — simulador KYPZL');
  const corpo = encodeURIComponent(mensagemDoPedido(cliente, itens));
  return `mailto:${EMAIL_KYPZL}?subject=${assunto}&body=${corpo}`;
}
