# Mata encantada

RTS original em 3D para navegador, com tema de folclore brasileiro. Duas facções (Mata e Cinza), rival inteligente ou ondas, três dificuldades.

- `js/dados.js`: facções (`FAC`), unidades, custos, magias, dificuldade. Rebalanceie aqui.
- `js/mapa.js`: rio, pontes, árvores, recursos e bichos.
- `js/sim.js`: regras do jogo, sem gráficos. Passo fixo de 20 Hz, com semente; toda ação do jogador entra por `ordem()`.
- `js/ia.js`: o rival inteligente. Usa só `ordem()`, com os mesmos preços do jogador; os ajustes por dificuldade ficam em `DIF` (`js/dados.js`).
- `js/modelos.js` e `js/cena.js`: modelos e desenho em 3D (Three.js).
- `js/pintura.js`: texturas de pincelada geradas em código, luz de contorno e filtros de imagem.
- `js/principal.js`: controles, painel, som e salvamento.

Instalar (só para os testes): `npm install`. O jogo carrega o Three.js de uma CDN.

Rodar: `npx serve .` e abrir o endereço mostrado (não funciona abrindo o arquivo direto).

Testes: `npm test` ou, em partes, `node test/sim.test.mjs ondas` e `node test/sim.test.mjs rival mata|cinza` (regras e um robô que joga partidas inteiras) e `node test/tela.mjs PASTA pc` ou `cel` (navegador, com telas salvas em PASTA).

**Itens dos heróis:** quatro espaços na mochila, teclas Z X C V. A base vende cinco itens e cada acampamento de bichos limpo deixa um no chão.
