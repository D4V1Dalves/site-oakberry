# Site OAKBERRY

Feito a partir da `REGRA-DO-SITE-modelo-oakberry.md` (na Mesa). Animações com **anime.js** (`npm i animejs`).

## Rodar

```bash
npm install
npm run dev       # abre em http://localhost:5173
npm run build     # gera a pasta dist/ para subir no servidor
npm run preview   # testa o dist/ localmente
```

## Onde mexer

- `index.html` — todas as seções e links
- `src/style.css` — cores, fontes, layout (variáveis no topo)
- `src/main.js` — animações (anime.js) e interações
- `src/produtos.json` — categorias e produtos (tirados do oakberry.com)
- `public/img/` — imagens baixadas do oakberry.com

## Animações (anime.js)

- Tela de carregamento: rabisco amarelo com `createDrawable` + `createTimeline`
- Títulos: letras surgindo com `splitText` + `stagger(30)`
- Parágrafos: subindo por máscara
- Arara, plantas: efeito pop elástico
- Manifesto, voo da arara, copo girando, avião, zoom do hero: atrelados à rolagem com `onScroll({ sync })`
- Letreiros e galeria: loop contínuo
- Botão amarelo: texto correndo dentro da bolha no hover
- Etiqueta "(Saiba mais)" seguindo o cursor: `createAnimatable`
- Tudo desliga com `prefers-reduced-motion`

## Pendências

- Fontes: usando Roboto Slab e Yellowtail no lugar de Nexa Slab e Nighty (licença). Para trocar, ponha os `.woff2` em `public/fonts/` e descomente o `@font-face` no topo do `style.css`.
- Links do Shop (4 produtos) e de "Trabalhe Conosco" estão como `#`.
- Redes apontam para @oakberryusa (as mesmas do site atual).
