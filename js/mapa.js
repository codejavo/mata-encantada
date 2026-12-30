// O mapa: rio, pontes, árvores e posições iniciais. Sem gráficos, só dados.
export const N = 96;
export const BASE = { x: 19, z: 77 }, FENDA = { x: 78, z: 17 };
export const PONTES = [24, 70];
export const NOS = [
  ['fonte', 11, 73], ['fonte', 13, 83], ['tronco', 25, 84], ['tronco', 28, 74],
  ['fonte', 13, 43], ['tronco', 9, 48], ['fonte', 54, 85], ['tronco', 60, 87],
  ['fonte', 40, 16], ['tronco', 45, 12], ['fonte', 85, 54], ['tronco', 86, 47],
  ['fonte', 86, 21], ['fonte', 84, 8], ['tronco', 72, 8], ['tronco', 88, 14],
];
export const BICHOS = [
  { x: 14, z: 48, u: ['caititu', 'caititu'] }, { x: 56, z: 81, u: ['caititu', 'caititu', 'caititu'] },
  { x: 36, z: 54, u: ['onca'] }, { x: 41, z: 20, u: ['caititu', 'caititu', 'onca'] }, { x: 81, z: 52, u: ['onca', 'onca'] },
];
export function sorte(s) { // aleatório com semente: a mesma partida se repete igual
  const f = () => { f.s = (f.s + 0x6D2B79F5) | 0; let t = Math.imul(f.s ^ f.s >>> 15, 1 | f.s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  f.s = s | 0; return f;
}
const curva = s => 3.5 * Math.sin(s * .13);
export const rio = (x, z) => (x - z) / Math.SQRT2 + curva((x + z) / 2);
export const LARG = 3.2;
export const ponte = s => ({ x: s - curva(s) / Math.SQRT2, z: s + curva(s) / Math.SQRT2 });
export function ruido(x, z) {
  const h = (a, b) => { const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return v - Math.floor(v); };
  const i = Math.floor(x), j = Math.floor(z), u = x - i, v = z - j, s = t => t * t * (3 - 2 * t), a = s(u), b = s(v);
  return (h(i, j) * (1 - a) + h(i + 1, j) * a) * (1 - b) + (h(i, j + 1) * (1 - a) + h(i + 1, j + 1) * a) * b;
}
const seg = (x, z, a, b) => { const dx = b.x - a.x, dz = b.z - a.z, t = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz))); return Math.hypot(x - a.x - dx * t, z - a.z - dz * t); };
const P = PONTES.map(ponte);
export const trilha = (x, z) => Math.min(...P.map(p => Math.min(seg(x, z, BASE, p), seg(x, z, p, FENDA))));
export const terreno = new Uint8Array(N * N), arvores = [];
{
  const r = sorte(7), limpo = [[BASE, 13], [FENDA, 13], ...P.map(p => [p, 6]), ...BICHOS.map(b => [b, 6]), ...NOS.map(n => [{ x: n[1], z: n[2] }, 3.5])];
  for (let z = 0; z < N; z++) for (let x = 0; x < N; x++) {
    const X = x + .5, Z = z + .5;
    if (Math.abs(rio(X, Z)) < LARG && !PONTES.some(s => Math.abs((X + Z) / Math.SQRT2 - s * Math.SQRT2) < 2.4)) terreno[z * N + x] = 1;
    if (x < 2 || z < 2 || x >= N - 2 || z >= N - 2) terreno[z * N + x] = 1;
  }
  for (let z = 0; z < N; z += 2) for (let x = 0; x < N; x += 2) {
    const X = x + 1, Z = z + 1, borda = Math.min(X, Z, N - X, N - Z);
    if (Math.abs(rio(X, Z)) < LARG + 1.6) continue;
    if (borda > 4.5 && (ruido(X * .11, Z * .11) < .5 || trilha(X, Z) < 4.5 || limpo.some(([c, d]) => Math.hypot(X - c.x, Z - c.z) < d))) continue;
    arvores.push({ x: X + r() * .8 - .4, z: Z + r() * .8 - .4, e: .75 + r() * .6, g: r() * 6.3, t: r() });
    for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 1]]) terreno[(z + b) * N + x + a] = 2;
  }
}
