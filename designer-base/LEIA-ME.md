# Simulador de Uniformes

## Para usar agora
Abra **Simulador_Uniformes.html** no navegador (Chrome, Edge…). Ele já tem tudo dentro: avatar, peças, sombreamentos, os 3 tipos de camisa (Raglan, Gola Polo, Gola Redonda), bermuda, meião, todos os modelos/estampas, nome, número, escudo, logos e orçamento. Funciona sem internet.

Para ter ele no seu Claude: envie o **Simulador_Uniformes.html** numa conversa e peça
"publique este arquivo como artifact, sem alterar nada".

## Para continuar editando com o Claude
Envie o zip inteiro numa conversa e diga ao Claude: "leia o LEIA-ME.md e trabalhe na pasta projeto".

### Instruções para o Claude
- O código-fonte é `projeto/template.html`. Os placeholders `__ASSETS__`, `__PIECES__`, `__POLO__`, `__REDONDA__`, `__MODELOS__` etc. são preenchidos por `projeto/build.py`.
- `python3 build.py` gera `index.html` (as máscaras dos modelos ficam em `models/` como arquivos separados — publique junto com a pasta models).
- `python3 build.py --avulso` gera `simulador_avulso.html` com tudo embutido num arquivo só (recomendado).
- Coordenadas: cada vista (frente/costas) é 600×1402. Peças = path do Corel com `translate(x,y) scale(s)`. Sombreamentos são PNG/JPG em `assets/` aplicados com `mix-blend-mode:multiply` no retângulo da peça.
  - `pieces_front/back.json`: Raglan.
  - `polo.json`: Gola Polo.
  - `redonda.json`: Gola Redonda.
  - `bermuda_*`, `meiao_*`, `cinta_*`, `thigh.json`: partes compartilhadas.
- Ordem das camadas (não mudar):
  - Raglan: avatar no fundo; pele/pescoço acima do corpo e abaixo da gola; mangas por cima; tiras acima do sombreamento.
  - Polo: a pele é só a última peça de fundo.
- Calção: só cor, sem estampa. O número sempre tem contorno com cor selecionável.
- **Novo modelo de estampa** (desenhado no Corel sobre `gabaritos/montagem_*.svg`, exportado em SVG):
  1. `python3 convert.py modelo.svg 604 model_604.json` gera `models/604_front.svg`, `models/604_back.svg` e as cores.
  2. Crie `model_604.meta.json` (veja `model_601.meta.json` como exemplo: cod, cores, ncores, src).
  3. `python3 mkmasks.py 604` gera as máscaras por cor (`models/604_{front,back}_{1,2,3}.png`).
  4. Acrescente '604' na lista `MODELOS` no topo de `build.py`.
  5. Rode `python3 build.py --avulso`.
  - Cores-chave no desenho: azul #0000FF = base, vermelho #FF0000 = cor 1, verde #00FF00 = cor 2, magenta #FF00FF = cor 3.
- Os modelos 593–600 estão desenhados direto no `template.html`.
- Requisitos: python3, inkscape, opencv-python, numpy (para convert/mkmasks).

## Gabaritos
A pasta `gabaritos/` tem o molde de frente e de costas e as montagens Raglan e Gola Polo, para desenhar novos modelos no Corel.
