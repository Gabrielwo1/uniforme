// @ts-nocheck
/**
 * MOTOR DO DESIGNER — jogador, peças, sombreamentos e modelos.
 *
 * Porta do renderizador do simulador que o designer entregou em 2026-12-17
 * (`designer-base/projeto/template.html`, funções poloShirt/renderView). O desenho é
 * o dele, ao pixel: uma vista é um SVG 600×1402 com o jogador por baixo e as peças
 * (meião, calção, camisola) recortadas por caminhos do Corel, com o sombreado da foto
 * da camisola por cima (mix-blend-mode: multiply).
 *
 * O que mudou em relação ao original, e só isto:
 *   - o estado vem de um objeto (`EstadoMotor`) em vez de campos de formulário;
 *   - devolve a string SVG em vez de a escrever no DOM;
 *   - os ids internos levam um prefixo por instância (várias vistas na mesma página);
 *   - nome, número, escudos e logos já não são desenhados aqui: são as aplicações do
 *     nosso simulador (kitLocais), sobrepostas por `aplicacoesSvg`.
 *
 * Os dados (peças, moldes, sombras) vêm de ficheiros extraídos do HTML dele sem alterações.
 * Este ficheiro é de propósito um port quase literal: `@ts-nocheck` evita reescrever o
 * motor dele por causa de tipos; a fronteira pública está tipada em `motorTipos.ts`.
 */
import ASSETS from './dados/assets.json';
import PECAS from './dados/pecas.json';
import BERMUDA from './dados/bermuda_frente.json';
import BERMUDA_B from './dados/bermuda_costas.json';
import POLO from './dados/polo.json';
import REDONDA from './dados/redonda.json';
import MEIAO_ALL from './dados/meiao.json';
import CINTA from './dados/cinta.json';
import THIGH from './dados/coxa.json';
import MODELOS_MASCARA from './dados/modelos.json';

const PIECES_ALL = PECAS;
let PIECES = PIECES_ALL.front;
const pEl = (k, extra = "") => `<path transform="${PIECES[k].t}" d="${PIECES[k].d}" ${extra}/>`;
const pElV = (v, k, extra = "") => `<path transform="${PIECES_ALL[v][k].t}" d="${PIECES_ALL[v][k].d}" ${extra}/>`;
/** Estado da vista em curso (cores, corte, modelo). Definido por `renderVista`. */
let V;
/** Medido uma vez no navegador (getBBox das mangas), para o motor não depender do DOM. */
const SLEEVE_BOX = {
  front: {
    mangaE: {x: 78.74522399902344, y: 227.55821228027344, width: 150.43408203125, height: 237.4738311767578},
    mangaD: {x: 328.9317626953125, y: 226.093994140625, width: 161.89797973632812, height: 225.9185791015625}
  },
  back: {
    mangaE: {x: 56.406124114990234, y: 212.81765747070312, width: 180.65274047851562, height: 247.63931274414062},
    mangaD: {x: 313.60919189453125, y: 213.28179931640625, width: 179.05972290039062, height: 247.70223999023438}
  }
};

/* ===== Geometria do avatar (coordenadas 600 x 1402) ===== */
/* ===== Geometria do avatar (coordenadas do gabarito 600 x 1402) ===== */
const FX = 900, BX = 100; // deslocamentos originais
const tr = (d, dx) => d.replace(/(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/g, (_, x, y) => (x - dx) + ',' + y);
const GEO = {
  front: {
    shirtEl: () => pElV('front', 'corpo'),
    neckO: 'M210,270 Q276,330 342,270',
    shortsEl: () => `<path transform="${BERMUDA.t}" d="${BERMUDA.d}"/>`,
    socks: [tr('M1040,988 Q1088,1010 1134,998 L1120,1110 L1104,1280 L1034,1284 L1030,1110 Z', FX), tr('M1246,1000 Q1290,1012 1334,994 L1340,1110 L1344,1276 L1278,1272 L1262,1110 Z', FX)],
    sockBand: [tr('M1036,1040 L1128,1046', FX), tr('M1254,1046 L1338,1040', FX)],
    box: {x: 80, y: 232, w: 412, h: 486}, shortsBox: {x: 113, y: 699, w: 338.8, h: 223.1}
  },
  back: {
    shirt: tr('M326,208 Q379,216 432,208 L490,236 Q548,272 584,322 Q598,382 592,440 L512,460 L508,470 Q504,620 510,738 Q380,752 248,738 Q254,620 250,470 L244,460 L160,440 Q154,382 170,322 Q206,272 268,236 Z', BX),
    sleeveHemL: tr('M160,436 L244,456', BX), sleeveHemR: tr('M512,456 L592,436', BX),
    neckV: tr('M326,212 Q379,226 432,212', BX), neckO: tr('M326,212 Q379,226 432,212', BX),
    shorts: tr('M250,712 L510,712 L530,898 Q474,910 418,908 L382,868 L340,908 Q284,906 226,898 Z', BX),
    socks: [tr('M226,980 Q270,1000 314,994 L302,1100 L274,1286 L204,1286 L214,1100 Z', BX), tr('M438,996 Q484,1000 528,980 L540,1100 L546,1284 L478,1286 L454,1100 Z', BX)],
    sockBand: [tr('M220,1030 L310,1036', BX), tr('M448,1036 L536,1030', BX)],
    shirtEl: () => pElV('back', 'corpo'),
    shortsEl: () => `<path transform="${BERMUDA_B.t}" d="${BERMUDA_B.d}"/>`,
    box: {x: 58, y: 216, w: 432.85, h: 516.73}, shortsBox: {x: BERMUDA_B.box[0], y: BERMUDA_B.box[1], w: BERMUDA_B.box[2], h: BERMUDA_B.box[3]}
  }
};

/* ===== Sombreado das mangas: recorte da foto da camiseta para cada manga ===== */
const SHADE_SIZE = {front: [700, 817], back: [700, 839]};
const SLEEVE_CROP = {front: {mangaE: [0, 12, 215, 373], mangaD: [485, 5, 215, 357]}, back: {mangaE: [0, 5, 255, 391], mangaD: [445, 5, 255, 393]}};
/* ===== Arte dos modelos =====
   Dois tipos: (a) os do designer, com uma máscara PNG por cor (601–603); (b) os que a KYPZL
   já tinha inserido (Aska, Riscas…), desenhos vetoriais em camadas que se esticam ao quadro da
   camisola — exatamente como o motor antigo os esticava à caixa da camisa inteira. */
// Quadro da arte: frente = quadro da peca PARTE_CAMISETA_FRENTE (216,458 x 251,018 mm)
const AF = {front: {x: 80, y: 238, w: 1255.24 * 0.328332, h: 1455.65 * 0.328332}, back: {x: 58, y: 216, w: 432.85, h: 516.73}};
/** Reescreve as cores do desenho para a cor da camada (preserva `none`, que separa vazado de traço). */
export function forcarCor(svg, cor) {
  return svg
    .replace(/fill="(?!none"|url\()[^"]*"/g, `fill="${cor}"`)
    .replace(/stroke="(?!none"|url\()[^"]*"/g, `stroke="${cor}"`)
    .replace(/fill:\s*(?!none|url\()[^;"']+/g, `fill:${cor}`)
    .replace(/stroke:\s*(?!none|url\()[^;"']+/g, `stroke:${cor}`);
}
function artEl(view, m, cb, c1, c2) {
  if (!m) return '';
  if (m.masks) { const f = AF[view], cols = {'1': c1, '2': c2, '3': V.c3};
    return Object.entries(m.masks[view] || {}).map(([k, id]) => `<rect x="${f.x}" y="${f.y}" width="${f.w}" height="${f.h}" fill="${cols[k]}" mask="url(#${id})"/>`).join(''); }
  if (m.legado) {
    // o lado sem arte própria repete a da frente (temas planos, tipo riscas)
    const d = m.legado[view] || m.legado.front; if (!d) return '';
    const f = AF[view], q = d.quadro, sx = f.w / q.w, sy = f.h / q.h;
    const t = `translate(${(f.x - q.x * sx).toFixed(2)} ${(f.y - q.y * sy).toFixed(2)}) scale(${sx.toFixed(5)} ${sy.toFixed(5)})`;
    const u = `${m.cod}${view}`.replace(/\W/g, '');
    return `<g transform="${t}">${d.camadas.map(c => forcarCor(c.svg, (V.cam && V.cam[c.id]) || c.cor).split('__U__').join(u).split('__L__').join(u)).join('')}</g>`;
  }
  return '';
}
const esc = s => s.replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]));
/** Quanto a gola redonda da frente desce para encaixar no azul do corpo (unidades da tela 600×1402),
    e a faixa (retângulo, abaixo da gola e escondido pela camisa) que desce com ela: cabeça e pescoço. */
const MEIAO_UP = 6, MEIAO_CUT = 1130;
const GOLA_REDONDA_DY = 4.5;
/* A gola não desce toda por igual: a folga estava em baixo, e as pontas junto aos ombros já tocavam no
   azul. Estica-se na vertical a partir do topo (y 229,2; altura 61,4), por isso o fundo desce os
   `GOLA_REDONDA_DY` e as pontas ficam onde estavam. */
const GOLA_REDONDA_T = `translate(0,229.2) scale(1,${(1 + GOLA_REDONDA_DY / 61.4).toFixed(4)}) translate(0,-229.2)`;
const PESCOCO_REDONDA = {x: 170, w: 260, y: 330};
/* ===== Gola Polo ===== */
function poloShirt(view, o) {
  const {bx, id, cb, art, artSvg} = o;
  const DATA = V.tipo === 'redonda' ? REDONDA : POLO;
  const Pp = DATA[view].p, SH = Object.fromEntries(DATA[view].sh.map(s => [s[0], s]));
  const pe = (k, extra = '') => `<path transform="${Pp[k].t}" d="${Pp[k].d}" ${extra}/>`;
  const shade = (k, g = 0) => SH[k] ? `<image href="${ASSETS[SH[k][1]]}" x="${SH[k][2][0] - g}" y="${SH[k][2][1] - g}" width="${SH[k][2][2] + 2 * g}" height="${SH[k][2][3] + 2 * g}" preserveAspectRatio="none" style="mix-blend-mode:multiply"/>` : '';
  const scOf = k => { const m = [...Pp[k].t.matchAll(/scale\(([-\d.]+)/g)]; return m.reduce((a, x) => a * parseFloat(x[1]), 1); };
  const layer = (k, inner, withShade = true, grow = 0) => Pp[k] ? `<mask id="pm${k}-${id}" maskUnits="userSpaceOnUse" x="0" y="0" width="600" height="1402">${pe(k, `fill="#fff"${grow ? ` stroke="#fff" stroke-width="${(grow * 2 / scOf(k)).toFixed(2)}" stroke-linejoin="round"` : ''}`)}</mask><g mask="url(#pm${k}-${id})">${inner}${withShade ? shade(k, grow) : ''}</g>` : '';
  // sobra do corpo na borda de fora da manga: pinta com a manga
  const overhang = (k, inner) => {
    if (!Pp[k] || !SH[k]) return '';
    const dir = k.endsWith('E') ? -1 : 1;
    // só para fora (horizontal): pinta com a manga o que o corpo passa da borda de fora da manga
    const copies = [2, 4, 6, 8, 10, 13, 16, 20, 25].map(d => `<g transform="translate(${dir * d},0)">${pe(k, 'fill="#fff"')}</g>`).join('');
    return `<mask id="ohs${k}-${id}" maskUnits="userSpaceOnUse" x="0" y="0" width="600" height="1402">${copies}</mask>
      <g mask="url(#pmcorpo-${id})"><g mask="url(#ohs${k}-${id})">${inner}${shade(k)}</g></g>`;
  };


  const R = (c) => `<rect x="0" y="0" width="600" height="1402" fill="${c}"/>`;
  let h = '';
  // corpo (+ recortes laterais e textos), com o sombreado do corpo por cima
  let body = R(cb) + artSvg;
  if (view === 'front') {
    body += ['efeitoE', 'efeitoD'].map(k => Pp[k] ? pe(k, `fill="${V.corRecorte}"`) : '').join('');
  } else {
  }
  h += layer('corpo', body);
  // Gola Polo: a pele do avatar fica só de fundo (última camada), sem pescoço por cima da camisa
  // triângulo e gola
  if (view === 'front') h += layer('tri', R(V.corTri));
  h += V.tipo === 'redonda' && view === 'front' ? `<g transform="${GOLA_REDONDA_T}">${layer('gola', R(V.corGola))}</g>` : layer('gola', R(V.corGola));
  // mangas por cima de tudo
  const fillM = V.mangaModo === 'cor' ? R(V.corManga) : R(cb) + artSvg;
  h += overhang('mangaE', fillM) + overhang('mangaD', fillM) + layer('mangaE', fillM) + layer('mangaD', fillM);
  // tiras das mangas
  if (V.tiras) {
    if (V.tipo === 'redonda') for (const k of ['tiraE', 'tiraD']) if (Pp[k]) h += `<g transform="translate(0,1.6)">${pe(k, `fill="${V.corPunho}"`)}${pe(k, `fill="#000" fill-opacity=".3"`)}</g>`;
    if (V.tipo === 'polo') for (const k of ['tiraE', 'tiraD']) if (Pp[k]) h += `<g transform="translate(0,3)">${pe(k, `fill="${V.corPunho}" stroke="${V.corPunho}" stroke-width="${(3 / scOf(k)).toFixed(2)}" stroke-linejoin="round"`)}${pe(k, `fill="#000" fill-opacity=".25" stroke="#000" stroke-opacity=".25" stroke-width="${(3 / scOf(k)).toFixed(2)}" stroke-linejoin="round"`)}</g>`;
    { const gw = V.tipo === 'polo' ? 1.6 : 1.1; const sh2 = true; h += layer('tiraE', R(V.corPunho), sh2, gw) + layer('tiraD', R(V.corPunho), sh2, gw); }
  }
  return h;
}


/* ===== Render ===== */
/* ===== Render ===== */
function renderVista(view, estado, uid) {
  V = estado; PIECES = PIECES_ALL[view];
  const g = GEO[view], cb = V.cb, c1 = V.c1, c2 = V.c2, sb = V.sb, s1 = V.s1, s2 = V.s2;
  const mCam = modeloMotor(V.modelo);
  const artSvg = artEl(view, mCam, cb, c1, c2), art = artSvg;
  const mascaras = defsMascaras(mCam, view);
  const bx = g.box, sbx = g.shortsBox, id = view;
  let h = `<defs>${mascaras}
    <clipPath id="cs-${id}">${g.shirtEl()}${view === 'front' ? `<path transform="${PIECES_ALL.front.gola.t}" d="M-0,4.38 L61.16,2.53 c-4.92,8.82 -15.61,21.25 -30.11,28.15 c-13.51,-6.53 -25.36,-17.32 -31.06,-26.29 Z"/><path transform="${PIECES_ALL.front.gola.t}" d="M-9,2 L3,2 L9,15 L-3,18 Z"/><path transform="${PIECES_ALL.front.gola.t} translate(0,3)" d="M-0,4.38 L61.16,2.53 c-4.92,8.82 -15.61,21.25 -30.11,28.15 c-13.51,-6.53 -25.36,-17.32 -31.06,-26.29 Z"/>` : ''}</clipPath>
    <clipPath id="cp-${id}">${g.shortsEl()}</clipPath>
    <clipPath id="cm-${id}">${MEIAO_ALL[view].below.map(d => `<path d="${d}"/>`).join('')}</clipPath><mask id="mk-${id}" maskUnits="userSpaceOnUse" x="0" y="0" width="600" height="1402"><path transform="${MEIAO_ALL[view].t}" d="${MEIAO_ALL[view].d}" fill="#fff"/>${MEIAO_ALL[view].fill.map(d => `<path d="${d}" fill="#fff"/>`).join('')}</mask>
    <linearGradient id="shS-${id}" x1="0" x2="1"><stop offset="0" stop-color="#000" stop-opacity=".35"/><stop offset=".25" stop-color="#000" stop-opacity="0"/><stop offset=".75" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".35"/></linearGradient>
    <linearGradient id="shV-${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#000" stop-opacity=".05"/><stop offset="1" stop-color="#000" stop-opacity=".3"/></linearGradient>
  </defs>`;
  // Meião e chuteira sobem MEIAO_UP: a canela do avatar é cortada em MEIAO_CUT (ali está vazia, coberta pelo meião)
  h += `<clipPath id="cut1-${id}"><rect x="0" y="0" width="600" height="${MEIAO_CUT}"/></clipPath><clipPath id="cut2-${id}"><rect x="0" y="${MEIAO_CUT}" width="600" height="${1402 - MEIAO_CUT}"/></clipPath>`;
  // junção joelho/meião: faixa cor de pele por baixo, para o fundo branco não aparecer na fresta
  { const dk0 = (hex, f) => '#' + [1, 3, 5].map(i => Math.round(parseInt(hex.substr(i, 2), 16) * f).toString(16).padStart(2, '0')).join('');
    h += (MEIAO_ALL[view].knee || []).map(k => `<path d="${k[0]}" fill="${dk0(V.mb, .8)}"/>`).join(''); }
  // Avatar embaixo de todas as peças
  if (V.tipo === 'redonda' && view === 'front') {
    // Gola redonda: a gola desce `GOLA_REDONDA_DY` até encaixar no azul do corpo, e a cabeça e o pescoço descem
    // com ela. O resto do jogador (ombros, braços, tronco) fica onde está: a foto é cortada num retângulo
    // que só apanha a cabeça e o pescoço (por baixo da camisa, onde o corte não se vê) e essa parte é
    // pintada de novo, mais abaixo, em cima do resto.
    const c = PESCOCO_REDONDA, sk = ASSETS.skin_front;
    h += `<mask id="sk-sem-${id}" maskUnits="userSpaceOnUse" x="0" y="0" width="600" height="1402"><rect width="600" height="1402" fill="#fff"/><rect x="${c.x}" y="0" width="${c.w}" height="${c.y}" fill="#000"/></mask>
      <clipPath id="sk-cab-${id}"><rect x="${c.x}" y="0" width="${c.w}" height="${c.y}"/></clipPath>
      <image href="${sk}" x="0" y="0" width="600" height="1402" mask="url(#sk-sem-${id})" clip-path="url(#cut1-${id})"/>
      <g transform="translate(0,${GOLA_REDONDA_DY})"><g clip-path="url(#sk-cab-${id})"><image href="${sk}" x="0" y="0" width="600" height="1402"/></g></g>`;
  } else h += `<image href="${ASSETS['skin_' + view]}" x="0" y="0" width="600" height="1402" clip-path="url(#cut1-${id})"/>`;
  // frente: a perna de baixo do avatar (com a chuteira antiga) sai; entra a chuteira nova junto com o meião
  if (view === 'back') h += `<g transform="translate(0,${-MEIAO_UP})"><image href="${ASSETS['skin_' + view]}" x="0" y="0" width="600" height="1402" clip-path="url(#cut2-${id})"/></g>`;
  h += `<g transform="translate(0,${-MEIAO_UP})">`;
  // Meião (fecha a fresta entre o meião e a chuteira na cor da chuteira)
  if (MEIAO_ALL[view].shoe) { const q = MEIAO_ALL[view].shoe; h += `<image href="${ASSETS.chuteira_front}" x="${q[0]}" y="${q[1]}" width="${q[2]}" height="${q[3]}" preserveAspectRatio="none"/>`; }
  h += (MEIAO_ALL[view].gap || []).map(d => `<path d="${d}" fill="#1d1d1d"/>`).join('');
  h += `<clipPath id="cbd-${id}"><rect x="0" y="${MEIAO_ALL[view].bodytop}" width="600" height="1402"/>${MEIAO_ALL[view].cuff2.map(d => `<path d="${d}"/>`).join('')}</clipPath><g clip-path="url(#cm-${id})"><g clip-path="url(#cbd-${id})"><g mask="url(#mk-${id})"><rect x="0" y="900" width="600" height="400" fill="${V.mb}"/>
    ${MEIAO_ALL[view].cuff2.map(d => `<path d="${d}" fill="${V.mb}" stroke="${V.mb}" stroke-width="2.5" stroke-linejoin="round"/>`).join('')}
    <image href="${view === 'back' ? ASSETS.shade_meiao_back : ASSETS.shade_meiao}" x="${MEIAO_ALL[view].box[0]}" y="${MEIAO_ALL[view].box[1]}" width="${MEIAO_ALL[view].box[2]}" height="${MEIAO_ALL[view].box[3]}" preserveAspectRatio="none" style="mix-blend-mode:multiply"/></g></g></g>`;
  { const M = MEIAO_ALL[view]; h += `<clipPath id="ccf-${id}">${M.cuff2.map(d => `<path d="${d}"/>`).join('')}</clipPath><g clip-path="url(#cm-${id})"><g clip-path="url(#ccf-${id})"><rect x="0" y="900" width="600" height="200" fill="${V.mb}"/><image href="${view === 'back' ? ASSETS.shade_meiao_back : ASSETS.shade_meiao}" x="${M.box[0]}" y="${M.box[1]}" width="${M.box[2]}" height="${M.box[3]}" preserveAspectRatio="none" style="mix-blend-mode:multiply"/></g></g>`; }
  h += `</g>`;
  // resto branco da bermuda original entre a barra e a coxa: pinta na cor da bermuda com sombreado (fica por baixo da bermuda)
  // calção da frente: a mesma medida (5% mais estreito) nos 3 modelos
  const calcaoFrente = view === 'front' ? `transform="translate(${sbx.x + sbx.w / 2 + 4},0) scale(0.95,1) translate(${-(sbx.x + sbx.w / 2)},0)"` : '';
  h += `<mask id="mth-${id}" maskUnits="userSpaceOnUse" x="0" y="0" width="600" height="1402">${THIGH[view].map(d => `<path d="${d}" fill="#fff"/>`).join('')}</mask><mask id="mth2-${id}" maskUnits="userSpaceOnUse" x="0" y="0" width="600" height="1402"><g ${calcaoFrente}>${[0, 3, 6, 9, 12].map(d => `<g transform="translate(0,${d})">${g.shortsEl().replace('/>', ' fill="#fff"/>')}</g>`).join('')}</g></mask><g mask="url(#mth2-${id})"><g mask="url(#mth-${id})"><rect x="0" y="800" width="600" height="200" fill="${sb}"/><image href="${view === 'back' ? ASSETS.shade_bermuda_back : ASSETS.shade_bermuda_front}" x="${sbx.x}" y="${sbx.y + 6}" width="${sbx.w}" height="${sbx.h}" preserveAspectRatio="none" style="mix-blend-mode:multiply"/></g></g>`;
  h += `<g ${calcaoFrente}>`;
  // Cobre os restos brancos da barra original (abaixo da bermuda e no topo do meião) com a cor da peça
  const scOf = s => parseFloat(s.match(/scale\(([-\d.]+)/)[1]);
  const dk = (hex, f) => '#' + [1, 3, 5].map(i => Math.round(parseInt(hex.substr(i, 2), 16) * f).toString(16).padStart(2, '0')).join('');
  const shEl = g.shortsEl(), shSc = scOf(shEl);
  // Gola Polo: a barra da camisa é mais curta, então a bermuda sobe por baixo dela para não abrir vão
  if (V.tipo !== 'raglan') h += `<mask id="mpu-${id}" maskUnits="userSpaceOnUse" x="0" y="0" width="600" height="1402"><g transform="translate(0,-16)">${g.shortsEl().replace('/>', ' fill="#fff"/>')}</g></mask><clipPath id="cpu-${id}"><rect x="${V.tipo === 'redonda' ? sbx.x + 30 : 0}" y="0" width="${V.tipo === 'redonda' ? sbx.w - 60 : 600}" height="${sbx.y + 12}"/><rect x="${sbx.x + 30}" y="0" width="${sbx.w - 60}" height="${sbx.y + sbx.h * .5}"/></clipPath><g clip-path="url(#cpu-${id})"><g mask="url(#mpu-${id})"><rect x="0" y="600" width="600" height="400" fill="${sb}"/><image href="${view === 'back' ? ASSETS.shade_bermuda_back : ASSETS.shade_bermuda_front}" x="${sbx.x}" y="${sbx.y - 16}" width="${sbx.w}" height="${sbx.h}" preserveAspectRatio="none" style="mix-blend-mode:multiply"/></g></g>`;
  // Calção
  h += `<g clip-path="url(#cp-${id})"><rect x="${sbx.x - 10}" y="${sbx.y - 10}" width="${sbx.w + 20}" height="${sbx.h + 30}" fill="${sb}"/>
    ${true ? `<image href="${view === 'back' ? ASSETS.shade_bermuda_back : ASSETS.shade_bermuda_front}" x="${sbx.x}" y="${sbx.y}" width="${sbx.w}" height="${sbx.h}" preserveAspectRatio="none" style="mix-blend-mode:multiply"/>` : `<rect x="${sbx.x}" y="${sbx.y}" width="${sbx.w}" height="${sbx.h + 10}" fill="url(#shS-${id})"/>
    <rect x="${sbx.x}" y="${sbx.y}" width="${sbx.w}" height="${sbx.h + 10}" fill="url(#shV-${id})" opacity=".6"/>`}
    
  </g>`;
  h += `</g>`;
  if (V.tipo !== 'raglan') { h += poloShirt(view, {g, bx, id, cb, art, artSvg}); return prefixar(h, uid); }
  // Camisa
  h += `<g clip-path="url(#cs-${id})">
    <rect x="${bx.x - 10}" y="${bx.y - 10}" width="${bx.w + 20}" height="${bx.h + 20}" fill="${cb}"/>
    ${artSvg}`;
  if (view === 'front') {
  } else {
  }
  // punhos e gola
  // sombreado do tecido (foto da camisa branca, multiplicar)
  h += `<image href="${ASSETS['shade_' + view]}" x="${bx.x}" y="${bx.y}" width="${bx.w}" height="${bx.h}" preserveAspectRatio="none" style="mix-blend-mode:multiply" opacity=".9"/>
    <rect x="${bx.x}" y="${bx.y}" width="${bx.w}" height="${bx.h}" fill="url(#shS-${id})" opacity=".55"/>
  </g>`;
  // tira da barra de baixo (cinta), com a cor das tiras, por cima do corpo
  if (V.tiras && CINTA[view]) h += `<mask id="mc-${id}" maskUnits="userSpaceOnUse" x="0" y="0" width="600" height="1402"><path transform="${CINTA[view].t}" d="${CINTA[view].d}" fill="#fff"/></mask><g mask="url(#mc-${id})"><rect x="0" y="600" width="600" height="200" fill="${V.corPunho}"/></g>`;
  // Pescoço por cima do corpo da camisa
  const neckH = view === 'front' ? 335 : 300;
  h += `<clipPath id="ck-${id}"><rect x="0" y="0" width="600" height="${neckH}"/></clipPath>${view === 'front' ? `<clipPath id="cn-${id}"><path transform="${PIECES.gola.t}" d="M-60,-200 L120,-200 L120,2.53 L61.16,2.53 c-4.92,8.82 -15.61,21.25 -30.11,28.15 c-13.51,-6.53 -25.36,-17.32 -31.06,-26.29 L-60,4.38 Z"/></clipPath>` : ''}<g ${view === 'front' ? `clip-path="url(#cn-${id})"` : ''}><g><image href="${ASSETS['skin_' + view]}" x="0" y="0" width="600" height="1402" clip-path="url(#ck-${id})"/></g></g>`;
  // Gola
  if (view === 'front' && false) h += `<path d="${g.neckO}" stroke="${V.corGola}" stroke-width="16" fill="none"/>`;
  else h += `<clipPath id="cg-${id}"><path clip-rule="evenodd" d="M0,0 H600 V1402 H0 Z "/></clipPath><g clip-path="url(#cg-${id})">${pEl('gola', `fill="${V.corGola}" stroke="${V.corGola}" stroke-width="${view === 'front' ? 0 : 3}" stroke-linejoin="round"`)}</g>`;
  // Mangas raglan por cima de tudo: cada manga com o próprio sombreado (dobra da barra em cima da barra real)
  const fillM = V.mangaModo === 'cor' ? `<rect x="0" y="150" width="600" height="420" fill="${V.corManga}"/>` : `<rect x="0" y="150" width="600" height="420" fill="${cb}"/>${artSvg}`;
  for (const [k, tk] of [['mangaE', 'tiraE'], ['mangaD', 'tiraD']]) {
    const b = SLEEVE_BOX[view][k], c = SLEEVE_CROP[view][k], [PW, PH] = SHADE_SIZE[view];
    const sx = b.width / c[2], sy = b.height / c[3];
    // borda de fora: onde o corpo passa da manga, pinta com a manga
    const ex = k === 'mangaE' ? b.x - 20 : b.x + b.width - 16, ey = b.y + 20, eh = b.height - 20;
    h += `<clipPath id="ce${k}-${id}"><rect x="${ex}" y="${ey}" width="36" height="${eh}"/></clipPath>
      <mask id="me${k}-${id}" maskUnits="userSpaceOnUse" x="0" y="0" width="600" height="1402"><g clip-path="url(#ce${k}-${id})">${pEl('corpo', 'fill="#fff"')}</g>${pEl(k, 'fill="#000"')}</mask>
      <g mask="url(#me${k}-${id})">${fillM}<image href="${ASSETS['shade_' + view]}" x="${b.x - c[0] * sx}" y="${b.y - c[1] * sy}" width="${PW * sx}" height="${PH * sy}" preserveAspectRatio="none" style="mix-blend-mode:multiply"/></g>`;
    h += `<mask id="m${k}-${id}" maskUnits="userSpaceOnUse" x="0" y="0" width="600" height="1402">${pEl(k, 'fill="#fff"')}</mask>
      <g mask="url(#m${k}-${id})">${fillM}
        <image href="${ASSETS['shade_' + view]}" x="${b.x - c[0] * sx}" y="${b.y - c[1] * sy}" width="${PW * sx}" height="${PH * sy}" preserveAspectRatio="none" style="mix-blend-mode:multiply"/>
        ${V.tiras ? (PIECES[tk] ? pEl(tk, `fill="${V.corPunho}"`) : PIECES.tiras ? pEl('tiras', `fill="${V.corPunho}"`) : '') : ''}</g>`;
  }
  return prefixar(h, uid);
}

/* ===== Modelos de estampa ===== */
const REGISTO = {};
for (const m of MODELOS_MASCARA) REGISTO[m.cod] = {cod: m.cod, cores: m.cores, ncores: m.ncores, mascaraUrls: m.masks,
  masks: Object.fromEntries(['front', 'back'].map(v => [v, Object.fromEntries(Object.keys(m.masks[v] || {}).map(k => [k, `mk-${m.cod}-${v}-${k}`]))]))};
/** Regista um modelo vetorial já existente (vindo da base de dados ou do código). `dados` = {front?, back?}
    com {quadro, camadas:[{id, cor, svg}]}. A chave é o id da estampa, não o código (há códigos repetidos). */
export function registarLegado(id, cod, dados) { REGISTO[id] = {cod, legado: dados}; }
function modeloMotor(cod) { return REGISTO[cod] || REGISTO[Object.keys(REGISTO)[0]]; }
/** `<mask>` das camadas de um modelo com máscaras PNG (os de demonstração não precisam). */
function defsMascaras(m, view) {
  if (!m || !m.mascaraUrls) return '';
  const f = AF[view];
  return Object.entries(m.mascaraUrls[view] || {}).filter(([k]) => k !== '0').map(([k, u]) =>
    `<mask id="mk-${m.cod}-${view}-${k}" maskUnits="userSpaceOnUse" x="${f.x}" y="${f.y}" width="${f.w}" height="${f.h}"><image href="${u}" x="${f.x}" y="${f.y}" width="${f.w}" height="${f.h}" preserveAspectRatio="none"/></mask>`).join('');
}
/** Todos os ids do SVG ganham um sufixo da instância: o mesmo ecrã mostra várias vistas
    (palco, miniaturas, carrinho) e os `url(#…)` não podem apanhar o elemento de outra. */
function prefixar(h, uid) {
  const sx = String(uid || 'x').replace(/\W/g, '');
  return h.replace(/\bid="([^"]+)"/g, (_, i) => `id="${i}_${sx}"`).replace(/url\(#([^)]+)\)/g, (_, i) => `url(#${i}_${sx})`);
}

/** Modelos do designer (com máscaras), mais novo primeiro, com as cores de origem e as camadas de cor. */
export function listarModelos() {
  const camadas = m => [...new Set(['front', 'back'].flatMap(v => Object.keys(m.mascaraUrls[v] || {})))].filter(k => k !== '0').map(Number).sort();
  return Object.keys(REGISTO).filter(k => REGISTO[k].mascaraUrls).sort((a, b) => b.localeCompare(a, undefined, {numeric: true})).map(cod => ({
    cod, cores: REGISTO[cod].cores || null, camadas: camadas(REGISTO[cod])}));
}

/** Miniatura quadrada de um modelo na frente (a camisola recortada), com as cores dadas. */
export function miniaturaModelo(cod, estado, uid) {
  V = estado;
  const m = modeloMotor(cod), g = GEO.front, bx = g.box, cb = V.cb;
  const h = `<svg viewBox="${bx.x - 10} ${bx.y - 10} ${bx.w + 20} ${bx.h + 20}" style="width:100%;aspect-ratio:1;display:block"><defs>${defsMascaras(m, 'front')}<clipPath id="tc-${cod}">${g.shirtEl()}</clipPath></defs><g clip-path="url(#tc-${cod})"><rect x="0" y="0" width="600" height="1402" fill="${cb}"/>${artEl('front', m, cb, V.c1, V.c2)}<image href="${ASSETS.shade_front}" x="${bx.x}" y="${bx.y}" width="${bx.w}" height="${bx.h}" preserveAspectRatio="none" style="mix-blend-mode:multiply"/></g></svg>`;
  return prefixar(h, uid);
}

/** Geometria pública (tela 600×1402) para as caixas das aplicações. */
export const GEOMETRIA = {
  camisola: {frente: GEO.front.box, verso: GEO.back.box},
  calcao: {frente: GEO.front.shortsBox, verso: GEO.back.shortsBox},
  meiao: {frente: {x: MEIAO_ALL.front.box[0], y: MEIAO_ALL.front.box[1] - MEIAO_UP, w: MEIAO_ALL.front.box[2], h: MEIAO_ALL.front.box[3]},
          verso: {x: MEIAO_ALL.back.box[0], y: MEIAO_ALL.back.box[1] - MEIAO_UP, w: MEIAO_ALL.back.box[2], h: MEIAO_ALL.back.box[3]}},
};
/** Caminhos que delimitam cada peça, para recortar as aplicações à peça (como o motor recorta a cor). */
export function recortePeca(peca, view, tipo) {
  if (peca === 'calcao') return view === 'front' ? `<path transform="${BERMUDA.t}" d="${BERMUDA.d}"/>` : `<path transform="${BERMUDA_B.t}" d="${BERMUDA_B.d}"/>`;
  if (peca === 'meiao') return MEIAO_ALL[view].below.map(d => `<path transform="translate(0,${-MEIAO_UP})" d="${d}"/>`).join('');
  const P = tipo === 'polo' ? POLO[view].p : tipo === 'redonda' ? REDONDA[view].p : PIECES_ALL[view];
  return ['corpo', 'mangaE', 'mangaD'].filter(k => P[k]).map(k => `<path transform="${P[k].t}" d="${P[k].d}"/>`).join('');
}
export { renderVista, prefixar };

/** Imagens do motor (jogador, sombras, máscaras dos modelos) para pôr em cache. */
export function urlsDoMotor() {
  const mascaras = MODELOS_MASCARA.flatMap(m => ['front', 'back'].flatMap(v => Object.values(m.masks[v] || {})));
  return [...Object.values(ASSETS), ...mascaras];
}
