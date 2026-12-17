# Base do designer (isolada do nosso simulador)

Cópia, sem alterações, da pasta entregue pelo designer em 2026-12-17.

- `Simulador_Uniformes.html` — simulador dele, tudo embutido num só ficheiro.
- `projeto/` — código-fonte (`template.html`, `build.py`, `convert.py`, `mkmasks.py`, modelos, peças, sombreamentos).
- `gabaritos/` — moldes para desenhar novos modelos.
- `LEIA-ME.md` — instruções originais dele.

## Onde corre
`public/designer/index.html` é uma cópia de `Simulador_Uniformes.html` e é servida em **/designer** (local: http://localhost:5173/designer/).
Não partilha código nem dados com o simulador principal (`src/`), por isso mexer num não afeta o outro.

## Atualizar
Quando o designer enviar nova versão: substituir `designer-base/` e copiar o novo `Simulador_Uniformes.html` para `public/designer/index.html`.
Para gerar o HTML a partir do código-fonte: `cd designer-base/projeto && python3 build.py --avulso` (precisa de inkscape, opencv-python, numpy).
