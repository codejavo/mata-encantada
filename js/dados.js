// Regras e números do jogo. Para rebalancear, mude só este arquivo.
// custo = [seiva, madeira]; tempo em segundos; alcance e raio em células do mapa.
export const T = {
  // Mata (jogador)
  samauma: { nome: 'Samaúma-mãe', desc: 'O coração da mata. Se ela cair, tudo acaba.', base: 1, xp: 300, pred: 1, hp: 1600, r: 2.6, h: 9, visao: 13, teto: 16, treina: ['semeador'] },
  semente: { nome: 'Casa-semente', curto: 'Casa', deposito: 1, desc: 'Abriga mais 8 de população. Recebe seiva e madeira: construa perto de fontes distantes.', pred: 1, hp: 420, r: 1.4, h: 2.6, visao: 7, custo: [60, 40], tempo: 12, teto: 8 },
  roda: { nome: 'Roda de cipó', desc: 'Desperta cascudos e flecheiras.', pred: 1, hp: 900, r: 2.1, h: 4, visao: 9, custo: [100, 80], tempo: 20, treina: ['cascudo', 'flecheira'] },
  carranca: { nome: 'Carranca', desc: 'Torre que cospe água nos invasores.', pred: 1, hp: 550, r: 1.1, h: 4, visao: 11, custo: [70, 110], tempo: 16, dano: 17, tipo: 'perfura', alcance: 8, recarga: 1.1 },
  semeador: { nome: 'Semeador', xp: 8, desc: 'Colhe seiva e madeira, constrói e conserta.', hp: 65, r: .38, h: 1.3, vel: 3.5, visao: 8, custo: [50, 0], tempo: 9, pop: 1, dano: 5, tipo: 'corte', alcance: .5, recarga: 1.2, armadura: 'leve', obreiro: 1 },
  cascudo: { nome: 'Cascudo', xp: 26, desc: 'Guerreiro de casca grossa. Segura a linha de frente.', hp: 170, r: .5, h: 1.8, vel: 3.3, visao: 9, custo: [80, 0], tempo: 13, pop: 2, dano: 14, tipo: 'corte', alcance: .6, recarga: 1.1, armadura: 'pesada' },
  flecheira: { nome: 'Flecheira', xp: 22, desc: 'Flor que atira espinhos de longe. Frágil de perto.', hp: 85, r: .4, h: 1.7, vel: 3.5, visao: 10, custo: [65, 35], tempo: 14, pop: 2, dano: 15, tipo: 'perfura', alcance: 6.5, recarga: 1.3, armadura: 'leve' },
  curupira: { nome: 'Curupira', desc: 'Herói. Pés virados, cabelo em brasa, dono da mata.', hp: 440, r: .48, h: 2, vel: 4.4, visao: 11, dano: 26, tipo: 'corte', alcance: .7, recarga: 1, armadura: 'pesada', heroi: 1, magias: ['assobio', 'folego', 'manada'], xp: 200 },
  // Cinza
  fenda: { nome: 'Fenda de cinza', desc: 'O coração da Cinza. Cospe fogo em quem chega perto.', cinza: 1, base: 1, pred: 1, hp: 1700, r: 2.8, h: 4, visao: 13, dano: 20, tipo: 'fogo', alcance: 7, recarga: 1.5, xp: 300, teto: 16, treina: ['ticao'] },
  braseiro: { nome: 'Braseiro', deposito: 1, desc: 'Abriga mais 8 de população, recebe colheita e cura a tropa em volta.', cinza: 1, auto: 1, pred: 1, hp: 360, r: 1.3, h: 2.2, visao: 7, custo: [70, 40], tempo: 14, teto: 8, calor: 7, xp: 30 },
  forno: { nome: 'Forno velho', desc: 'Molda fagulhas, fuligens e carvoões.', cinza: 1, auto: 1, pred: 1, hp: 820, r: 2, h: 4, visao: 9, custo: [100, 80], tempo: 23, treina: ['fagulha', 'fuligem', 'carvao'], xp: 60 },
  chamine: { nome: 'Chaminé', desc: 'Torre que cospe brasa nos inimigos.', cinza: 1, auto: 1, pred: 1, hp: 480, r: 1.1, h: 4.4, visao: 11, custo: [80, 100], tempo: 18, dano: 19, tipo: 'fogo', alcance: 7.5, recarga: 1.3, xp: 40 },
  ticao: { nome: 'Tição', desc: 'Colhe, conserta e acende construções, que depois crescem sozinhas.', cinza: 1, hp: 60, r: .38, h: 1.3, vel: 3.5, visao: 8, custo: [50, 0], tempo: 9, pop: 1, dano: 5, tipo: 'fogo', alcance: .5, recarga: 1.2, armadura: 'leve', obreiro: 1, xp: 8 },
  fagulha: { nome: 'Fagulha', desc: 'Rápida, fraca e barata. Boa em bando.', cinza: 1, hp: 68, r: .34, h: 1.1, vel: 3.9, visao: 9, custo: [36, 0], tempo: 7, pop: 1, dano: 8, tipo: 'fogo', alcance: .5, recarga: .9, armadura: 'leve', xp: 7 },
  fuligem: { nome: 'Fuligem', desc: 'Cospe cinza quente de longe.', cinza: 1, hp: 85, r: .42, h: 1.6, vel: 3, visao: 10, custo: [50, 25], tempo: 11, pop: 2, dano: 13, tipo: 'fogo', alcance: 6, recarga: 1.5, armadura: 'leve', xp: 16 },
  carvao: { nome: 'Carvoão', desc: 'Lento e pesado. Esmaga construções.', cinza: 1, hp: 280, r: .7, h: 2.2, vel: 2.4, visao: 9, custo: [95, 50], tempo: 16, pop: 3, dano: 22, tipo: 'esmaga', alcance: .7, recarga: 1.7, armadura: 'pesada', xp: 32 },
  cabra: { nome: 'Cabra-cabriola', desc: 'Heroína. Chifres em brasa e fogo pela boca.', cinza: 1, hp: 420, r: .62, h: 1.9, vel: 4.5, visao: 11, dano: 25, tipo: 'corte', alcance: .7, recarga: 1, armadura: 'pesada', heroi: 1, magias: ['baforada', 'rescaldo', 'queimada'], xp: 200 },
  // Bichos neutros
  caititu: { nome: 'Caititu', desc: 'Porco-do-mato bravo. Defende o seu canto.', hp: 130, r: .5, h: 1, vel: 3.6, visao: 6, dano: 10, tipo: 'corte', alcance: .5, recarga: 1.2, armadura: 'leve', xp: 30, premio: 25 },
  onca: { nome: 'Onça velha', desc: 'Rainha da clareira. Rende muita experiência.', hp: 420, r: .65, h: 1.3, vel: 4.2, visao: 7, dano: 25, tipo: 'corte', alcance: .6, recarga: 1.2, armadura: 'pesada', xp: 110, premio: 100 },
  // Recursos
  fonte: { nome: 'Fonte de seiva', desc: 'Mande operários colherem. Rebrota devagar.', no: 'seiva', renova: 2, r: 1, h: 1.4, qtd: 3000 },
  tronco: { nome: 'Troncos caídos', desc: 'Madeira que a mata já soltou.', no: 'madeira', r: 1, h: 1, qtd: 1500 },
};
// multiplicador do dano contra cada armadura
export const DANO = {
  corte: { leve: 1, pesada: 1, predio: .6 },
  perfura: { leve: 1.25, pesada: .75, predio: .4 },
  esmaga: { leve: .8, pesada: 1, predio: 1.6 },
  fogo: { leve: 1, pesada: .85, predio: .7 },
};
export const M = {
  assobio: { nome: 'Assobio', desc: 'Fere e atordoa por 2 s quem estiver em volta.', curto: 'Assobio', mana: 40, espera: 10, raio: 5, nivel: 1 },
  folego: { nome: 'Fôlego da mata', desc: 'Cura os aliados em volta.', curto: 'Fôlego', mana: 45, espera: 14, raio: 6, nivel: 1 },
  manada: { nome: 'Estouro da manada', desc: 'Caititus atropelam tudo na direção escolhida.', mana: 70, espera: 25, raio: 2, nivel: 3, mira: 1, curto: 'Manada' },
  baforada: { nome: 'Baforada', curto: 'Baforada', desc: 'Sopra fogo em leque na direção escolhida.', mana: 35, espera: 8, raio: 6.5, nivel: 1, mira: 1 },
  rescaldo: { nome: 'Rescaldo', curto: 'Rescaldo', desc: 'Levanta fagulhas da cinza por 25 s. Não gastam população.', mana: 50, espera: 20, raio: 3, nivel: 1 },
  queimada: { nome: 'Queimada', curto: 'Queimada', desc: 'Incendeia uma área por 7 s. Fere inimigos e construções.', mana: 75, espera: 28, raio: 4, longe: 10, nivel: 3, mira: 1 },
};
// Itens dos heróis. Os campos dano, vel, mana e couro somam enquanto o item está na mochila; uso = ativado.
export const ITENS = {
  figa: { nome: 'Figa de guiné', desc: '+7 de dano.', dano: 7, custo: [140, 60] },
  alpargata: { nome: 'Alpargata ligeira', desc: 'Anda 15% mais rápido.', vel: .15, custo: [110, 50] },
  patua: { nome: 'Patuá', desc: '+130 de vida máxima.', vida: 130 },
  gibao: { nome: 'Gibão de couro', desc: 'Recebe 15% menos dano.', couro: .15 },
  cuia: { nome: 'Cuia de orvalho', desc: 'Recupera mana bem mais rápido.', mana: 1.6 },
  berrante: { nome: 'Berrante', desc: 'Usar: a tropa em volta anda e bate 30% mais rápido por 8 s.', uso: 1, espera: 45, raio: 8 },
  muiraquita: { nome: 'Muiraquitã', desc: 'Quebra no lugar do herói: evita uma morte e devolve 40% da vida.' },
  garrafada: { nome: 'Garrafada', desc: 'Usar: cura 220 de vida. Acaba.', uso: 1, gasta: 1, custo: [60, 0] },
  cafe: { nome: 'Café forte', desc: 'Usar: devolve 80 de mana. Acaba.', uso: 1, gasta: 1, custo: [50, 0] },
  foguete: { nome: 'Foguete de vara', desc: 'Usar: explode onde você mirar e fere em volta. Acaba.', uso: 1, gasta: 1, mira: 1, raio: 3, longe: 10, fere: 100, custo: [60, 40] },
};
export const LOJA = ['garrafada', 'cafe', 'foguete', 'figa', 'alpargata'], MOCHILA = 4, PERTO_LOJA = 13;
export const ACHADOS = { comum: ['foguete', 'cuia', 'alpargata', 'garrafada'], raro: ['patua', 'gibao', 'berrante', 'muiraquita', 'figa'] };
// O que cada facção usa. Uma facção nova começa por aqui.
export const FAC = {
  mata: { nome: 'Mata', rival: 'cinza', base: 'samauma', obreiro: 'semeador', heroi: 'curupira', predios: ['semente', 'roda', 'carranca'], tropa: ['cascudo', 'flecheira'], inicio: ['cascudo', 'cascudo'], guardas: ['cascudo', 'cascudo', 'flecheira', 'flecheira', 'flecheira', 'cascudo'], torres: 1, reage: ['cascudo', 'flecheira'], onda: n => [['cascudo', .7 + n * .42], ['flecheira', .3 + n * .38]] },
  cinza: { nome: 'Cinza', rival: 'mata', saque: 12, base: 'fenda', obreiro: 'ticao', heroi: 'cabra', predios: ['braseiro', 'forno', 'chamine'], tropa: ['fagulha', 'fuligem', 'carvao'], inicio: ['fagulha', 'fagulha', 'fagulha', 'fagulha'], guardas: ['fuligem', 'fuligem', 'carvao', 'carvao', 'fagulha', 'fagulha', 'carvao', 'fuligem', 'fuligem'], torres: 0, reage: ['carvao', 'fagulha', 'fagulha'], onda: n => [['fagulha', 2 + n], ['fuligem', n / 2], ['carvao', (n - 1) / 2.2]] },
};
export const VIDA_RIVAL = 3800, NIVEL_RIVAL = 4;
// ia: como o rival inteligente pensa. pensa = passos entre decisões (20 por segundo); meta = força para atacar; estreia = segundo do primeiro ataque possível.
export const DIF = {
  facil: { nome: 'Fácil', mult: .65, primeira: 140, cada: 80, ia: { estreia: 330, pensa: 60, obreiros: 8, quarteis: 1, fila: 1, meta: 13, folga: 150, expande: 0, torres: 0, recua: 0, adapta: 0, caca: 0 } },
  normal: { nome: 'Normal', mult: 1, primeira: 110, cada: 70, ia: { estreia: 240, pensa: 24, obreiros: 13, quarteis: 2, fila: 2, meta: 26, folga: 90, expande: 1, torres: 1, recua: .5, adapta: 1, caca: 1 } },
  dificil: { nome: 'Difícil', mult: 1.4, primeira: 85, cada: 60, ia: { estreia: 170, pensa: 10, obreiros: 16, quarteis: 3, fila: 2, meta: 30, folga: 45, expande: 1, torres: 2, recua: .6, adapta: 1, caca: 1 } },
};
export const xpNivel = n => 80 * n, NIVEL_MAX = 8, POP_MAX = 60;
