// Simulação pura: não conhece tela, som nem mouse. Passo fixo de 20 por segundo.
// Tudo que o jogador faz entra por ordem(), o que facilita testes, replays e multiplayer.
import { T, DANO, M, ITENS, MOCHILA, PERTO_LOJA, LOJA, ACHADOS, DIF, FAC, VIDA_RIVAL, NIVEL_RIVAL, xpNivel, NIVEL_MAX, POP_MAX } from './dados.js';
import { N, BASE, FENDA, NOS, BICHOS, terreno, sorte } from './mapa.js';
import { pensa, memoria } from './ia.js';
export const DT = 1 / 20;
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const VIZ = [[1, 0, 10], [-1, 0, 10], [0, 1, 10], [0, -1, 10], [1, 1, 14], [1, -1, 14], [-1, 1, 14], [-1, -1, 14]];

const GUARDA = ['dif', 'fac', 'tick', 'prox', 'ents', 'tiros', 'manadas', 'fogos', 'seiva', 'madeira', 'onda', 'tOnda', 'fim', 'revive', 'heroi', 'abates', 'morto', 'modo', 'riv', 'ia', 'chao'];
// time 0 = jogador, 1 = rival, 2 = bichos, -1 = recursos
export class Sim {
  constructor(dif = 'normal', salvo, fac = 'mata', modo = 'ondas') { // modo: 'rival' (inteligente) ou 'ondas'
    this.blk = new Uint8Array(N * N); this.campos = new Map(); this.eventos = [];
    this.visto = new Uint8Array(N * N); this.vis = new Uint8Array(N * N); this.ids = new Map();
    if (salvo) {
      Object.assign(this, { fac: 'mata', chao: [], fogos: [], modo: 'ondas', riv: { seiva: 0, madeira: 0, heroi: null, revive: 0 }, ia: memoria() }, salvo.s); this.rnd = sorte(salvo.rnd);
      for (let i = 0; i < N * N; i++) this.visto[i] = +salvo.visto[i];
      for (const e of this.ents) { this.ids.set(e.id, e); if (T[e.t].heroi) e.itens ??= []; }
    } else {
      Object.assign(this, { dif, fac, modo, riv: { seiva: 200, madeira: 120, heroi: null, revive: 0 }, ia: memoria(), chao: [], fogos: [], tick: 0, prox: 1, ents: [], tiros: [], manadas: [], seiva: 200, madeira: 120, onda: 0, tOnda: DIF[dif].primeira, fim: 0, revive: 0, heroi: null, abates: 0 });
      this.rnd = sorte(20260);
      const F = FAC[fac], R = FAC[F.rival], s = fac === 'mata' ? 1 : -1, b = s > 0 ? BASE : FENDA, c = s > 0 ? FENDA : BASE; // s aponta da base para o centro
      this.cria(F.base, 0, b.x, b.z); this.cria(R.base, 1, c.x, c.z, this.briga ? {} : { hp: VIDA_RIVAL, max: VIDA_RIVAL });
      const n = NOS.map(([t, x, z]) => this.cria(t, -1, x, z)), no = (t, b) => n.filter(e => e.t === t).sort((p, q) => dist(p, b) - dist(q, b))[0].id;
      const chega = (F, time, b, s) => {
      for (let i = 0; i < 5; i++) { const u = this.cria(F.obreiro, time, b.x - 3 + i, b.z + 4); u.o = { k: 'colhe', id: no(i < 3 ? 'fonte' : 'tronco', b) }; }
      this.cria(F.heroi, time, b.x + s * 5, b.z - s * 3); F.inicio.forEach((t, i) => this.cria(t, time, b.x + s * (4 + i), b.z - s * (5 - i))); };
      chega(F, 0, b, s); if (this.briga) chega(R, 1, c, -s);
      for (const g of BICHOS) g.u.forEach((t, i) => this.cria(t, 2, g.x + (i % 2) * 1.5, g.z + i, { casa: { x: g.x, z: g.z } }));
      if (!this.briga) {
      R.guardas.forEach((t, i) => { const x = c.x - s * (5 - (i % 3) * 2), z = c.z + s * (5 + (i / 3 | 0) * 2); this.cria(t, 1, x, z, { casa: { x, z } }); });
      for (let i = 0; i < R.torres; i++) this.cria(R.predios[2], 1, c.x - s * (i ? 1 : 7), c.z + s * (i ? 8 : 1));
      { const k = NIVEL_RIVAL - 1, x = c.x - s * 4, z = c.z + s * 3.5, m = T[R.heroi].hp + 60 * k; this.cria(R.heroi, 1, x, z, { casa: { x, z }, nivel: NIVEL_RIVAL, hp: m, max: m, bonus: 5 * k }); }
      }
    }
    this.bloqueia(); this.nevoa();
  }
  salva() { return { s: Object.fromEntries(GUARDA.map(k => [k, this[k]])), rnd: this.rnd.s, visto: this.visto.join('') }; }
  ev(k, d) { this.eventos.push({ k, ...d }); }
  cria(t, time, x, z, extra) {
    const d = T[t], e = { id: this.prox++, t, time, x, z, px: x, pz: z, g: time ? 0 : Math.PI, hp: d.hp || 1, max: d.hp || 1, cd: 0, o: { k: 'livre', x, z }, alvo: 0, st: 0, preso: 0, ...extra };
    if (d.no) e.qtd = d.qtd;
    if (d.pred) { e.prog ??= 1; e.fila = []; e.tp = 0; }
    if (d.heroi) { Object.assign(e, { nivel: 1, xp: 0, mana: 80, manaMax: 100, esp: Object.fromEntries(d.magias.map(m => [m, 0])), bonus: 0, itens: [], ...extra }); if (time === 0 || this.briga) this.conta(time).heroi = e.id; }
    this.ents.push(e); this.ids.set(e.id, e); return e;
  }
  base(time) { return this.ents.find(e => e.time === time && T[e.t].base); }
  get briga() { return this.modo === 'rival'; }
  conta(time) { return time === 1 ? this.riv : this; } // cofre, herói e retorno de cada lado
  facDe(time) { return time === 1 ? FAC[this.fac].rival : this.fac; }
  dir(time) { return this.facDe(time) === 'mata' ? 1 : -1; } // da base para o centro
  rivais(a, e) { return e.time >= 0 && e.time !== a.time && (this.briga || !(a.time && e.time)); }
  pega(id) { return this.ids.get(id); }

  // ---------- Terreno e caminhos ----------
  bloqueia() {
    this.blk.set(terreno);
    for (const e of this.ents) { const d = T[e.t]; if (!d.pred && !d.no) continue; const r = Math.ceil(d.r); for (let z = -r - 1; z <= r; z++) for (let x = -r - 1; x <= r; x++) { const a = Math.floor(e.x) + x, b = Math.floor(e.z) + z; if (a >= 0 && b >= 0 && a < N && b < N && Math.hypot(a + .5 - e.x, b + .5 - e.z) < d.r) this.blk[b * N + a] = 3; } }
    this.campos.clear();
  }
  preso(x, z) { const a = Math.floor(x), b = Math.floor(z); return a < 0 || b < 0 || a >= N || b >= N || this.blk[b * N + a] > 0; }
  livrePerto(x, z) {
    x = Math.max(1, Math.min(N - 1.01, x)); z = Math.max(1, Math.min(N - 1.01, z));
    if (!this.preso(x, z)) return { x, z };
    for (let r = .7; r < 20; r += .7) for (let i = 0; i < 16; i++) { const a = i * Math.PI / 8, X = x + Math.cos(a) * r, Z = z + Math.sin(a) * r; if (!this.preso(X, Z)) return { x: X, z: Z }; }
    return { x, z };
  }
  reta(ax, az, bx, bz, folga = 0) { // dá para ir em linha reta?
    const dx = bx - ax, dz = bz - az, d = Math.hypot(dx, dz), n = Math.ceil((d - folga) / .45); if (n <= 0) return true;
    const nx = -dz / d * .3, nz = dx / d * .3;
    for (let i = 1; i <= n; i++) { const t = Math.min(i * .45, d - folga) / d, x = ax + dx * t, z = az + dz * t; if (this.preso(x + nx, z + nz) || this.preso(x - nx, z - nz)) return false; }
    return true;
  }
  // Campo de fluxo: custo de cada célula até o destino. Um só serve ao grupo inteiro.
  campo(x, z, r) {
    const cx = Math.floor(x), cz = Math.floor(z), k = cx + ',' + cz + ',' + r.toFixed(1); let c = this.campos.get(k);
    if (c) { this.campos.delete(k); this.campos.set(k, c); return c; }
    c = new Int32Array(N * N).fill(1e9); const baldes = Array.from({ length: 15 }, () => []); let resta = 0; const R = Math.ceil(r);
    for (let b = cz - R; b <= cz + R; b++) for (let a = cx - R; a <= cx + R; a++) if (a >= 0 && b >= 0 && a < N && b < N && ((a === cx && b === cz) || Math.hypot(a + .5 - x, b + .5 - z) <= r)) { c[b * N + a] = 0; baldes[0].push(b * N + a); resta++; }
    for (let v = 0; resta; v++) {
      const f = baldes[v % 15];
      while (f.length) {
        const i = f.pop(); resta--; if (c[i] !== v) continue; const a = i % N, b = i / N | 0;
        for (const [dx, dz, w] of VIZ) { const p = a + dx, q = b + dz; if (p < 0 || q < 0 || p >= N || q >= N) continue; const j = q * N + p; if (this.blk[j] || c[j] <= v + w) continue; if (w === 14 && (this.blk[b * N + p] || this.blk[q * N + a])) continue; c[j] = v + w; baldes[(v + w) % 15].push(j); resta++; }
      }
    }
    this.campos.set(k, c); if (this.campos.size > 90) this.campos.delete(this.campos.keys().next().value);
    return c;
  }
  vai(u, x, z, r) { // anda um passo; devolve true quando chega
    const d = Math.hypot(x - u.x, z - u.z); if (d <= r) return true;
    if (!u.w || (this.tick + u.id) % 5 === 0 || Math.hypot(u.w.x - u.x, u.w.z - u.z) < .25) {
      if (this.reta(u.x, u.z, x, z, r)) u.w = { x, z };
      else {
        const c = this.campo(x, z, Math.max(r, .8)); let a = Math.floor(u.x), b = Math.floor(u.z), w = null;
        for (let n = 0; n < 9; n++) {
          let m = c[b * N + a], p = null; if (n === 0 && m >= 1e9) m = 2e9;
          for (const [dx, dz, g] of VIZ) { const A = a + dx, B = b + dz; if (A < 0 || B < 0 || A >= N || B >= N) continue; if (g === 14 && (this.blk[b * N + A] || this.blk[B * N + a])) continue; const v = c[B * N + A]; if (v < m) { m = v; p = [A, B]; } }
          if (!p || m >= 1e9) break; [a, b] = p; if (n && !this.reta(u.x, u.z, a + .5, b + .5)) break; w = { x: a + .5, z: b + .5 };
        }
        if (!w) { u.preso += 1; u.w = null; return false; } u.w = w;
      }
    }
    const dx = u.w.x - u.x, dz = u.w.z - u.z, l = Math.hypot(dx, dz) || 1, p = Math.min(l, T[u.t].vel * DT * (1 + this.soma(u, 'vel') + (u.pressa > 0 ? .3 : 0))); this.empurra(u, dx / l * p, dz / l * p); u.g = Math.atan2(dx, dz); u.anda = 1;
    return false;
  }
  empurra(u, dx, dz) { if (!this.preso(u.x + dx, u.z + dz)) { u.x += dx; u.z += dz; } else if (!this.preso(u.x + dx, u.z)) u.x += dx; else if (!this.preso(u.x, u.z + dz)) u.z += dz; }

  // ---------- População e construção ----------
  pop(time = 0) { let usa = 0, teto = 0; for (const e of this.ents) if (e.time === time && e.vida == null) { const d = T[e.t]; usa += d.pop || 0; if (d.pred && e.prog >= 1) teto += d.teto || 0; if (e.fila) for (const f of e.fila) usa += T[f].pop; } return { usa, teto: Math.min(teto, POP_MAX) }; }
  avisa(time, txt) { if (time === 0) this.ev('aviso', { txt }); return false; }
  paga(c, time = 0) { const b = this.conta(time); if (b.seiva < c[0] || b.madeira < c[1]) return this.avisa(time, b.seiva < c[0] ? 'Falta seiva' : 'Falta madeira'); b.seiva -= c[0]; b.madeira -= c[1]; return true; }
  cabe(t, x, z, time = 0) {
    const r = T[t].r + .5;
    for (let b = Math.floor(z - r); b <= z + r; b++) for (let a = Math.floor(x - r); a <= x + r; a++) if (Math.hypot(a + .5 - x, b + .5 - z) < r && (this.preso(a + .5, b + .5) || (time === 0 && !this.visto[b * N + a]))) return false;
    return !this.ents.some(e => (T[e.t].pred || T[e.t].no) && dist(e, { x, z }) < T[e.t].r + r + .8);
  }

  // ---------- Ordens (jogador e rival usam as mesmas) ----------
  ordem(c, time = 0) {
    if (this.fim) return false;
    const us = (c.ids || []).map(i => this.pega(i)).filter(e => e && e.time === time), mov = us.filter(e => T[e.t].vel);
    const poe = (u, o) => { u.o = o; u.alvo = 0; u.preso = 0; u.w = null; };
    const espalha = k => { const p = this.livrePerto(c.x, c.z); mov.sort((a, b) => dist(a, p) - dist(b, p)).forEach((u, i) => { const r = i ? .75 * Math.sqrt(i) + .3 : 0, a = i * 2.4, q = this.livrePerto(p.x + Math.cos(a) * r, p.z + Math.sin(a) * r); poe(u, { k, ...q }); }); };
    switch (c.k) {
      case 'move': espalha('move'); break;
      case 'ataca': espalha('ataca'); break;
      case 'para': mov.forEach(u => poe(u, { k: 'livre', x: u.x, z: u.z })); break;
      case 'guarda': mov.forEach(u => poe(u, { k: 'guarda' })); break;
      case 'esperta': { // botão direito: decide pelo que está embaixo do cursor
        const e = this.pega(c.alvo);
        for (const u of us) if (T[u.t].treina) u.junta = { x: c.x, z: c.z, id: e && T[e.t].no ? e.id : 0 };
        if (!e) return espalha('move');
        const outros = [];
        for (const u of mov) {
          if (e.time >= 0 && e.time !== time) poe(u, { k: 'mata', id: e.id });
          else if (T[e.t].no && T[u.t].obreiro) poe(u, { k: 'colhe', id: e.id });
          else if (e.time === time && T[e.t].pred && T[u.t].obreiro && (e.prog < 1 || e.hp < e.max)) poe(u, { k: 'constroi', id: e.id });
          else if ((T[e.t].base || T[e.t].deposito) && e.time === time && u.carga) poe(u, { k: 'colhe', id: 0, volta: 1 });
          else outros.push(u.id);
        }
        if (outros.length) this.ordem({ k: 'move', ids: outros, x: c.x, z: c.z }, time); break;
      }
      case 'constroi': {
        const ob = mov.filter(u => T[u.t].obreiro).sort((a, b) => dist(a, c) - dist(b, c)); if (!ob.length) return false;
        if (!this.cabe(c.t, c.x, c.z, time)) return this.avisa(time, 'Não cabe aqui');
        if (!this.paga(T[c.t].custo, time)) return false;
        const p = this.cria(c.t, time, c.x, c.z, { prog: 0 }); p.hp = p.max * .1; this.bloqueia();
        ob.slice(0, 3).forEach(u => poe(u, { k: 'constroi', id: p.id })); return p.id;
      }
      case 'treina': {
        const p = us.find(e => T[e.t].treina?.includes(c.t) && e.prog >= 1); if (!p) return false;
        if (p.fila.length >= 5) return this.avisa(time, 'Fila cheia');
        const { usa, teto } = this.pop(time); if (usa + T[c.t].pop > teto) return this.avisa(time, teto >= POP_MAX ? 'População máxima' : 'Construa: ' + T[FAC[this.facDe(time)].predios[0]].nome);
        if (this.paga(T[c.t].custo, time)) p.fila.push(c.t); break;
      }
      case 'cancela': { const p = us[0]; if (p?.fila?.length) { const t = p.fila.splice(c.i ?? p.fila.length - 1, 1)[0]; if (!t) break; this.conta(time).seiva += T[t].custo[0]; this.conta(time).madeira += T[t].custo[1]; if (!c.i) p.tp = p.fila.length && c.i !== 0 ? p.tp : 0; } break; }
      case 'magia': return this.magia(c, this.pega(this.conta(time).heroi));
      case 'item': case 'larga': case 'compra': return this.mochila(c, time);
    }
    return true;
  }
  // ---------- Itens ----------
  soma(u, campo) { let s = 0; if (u.itens) for (const i of u.itens) s += ITENS[i.t][campo] || 0; return s; }
  guarda(h, item) { h.itens.push(item); const v = ITENS[item.t].vida || 0; h.max += v; h.hp += v; this.ev('pegou', { t: item.t, x: h.x, z: h.z, time: h.time }); }
  tira(h, i) { const [item] = h.itens.splice(i, 1), v = ITENS[item.t].vida || 0; h.max -= v; h.hp = Math.min(h.hp, h.max); return item; }
  solta(item, x, z, de = 0) { const p = this.livrePerto(x, z); this.chao.push({ id: this.prox++, ...item, x: p.x, z: p.z, de }); } // de = herói que largou: só pega de novo se sair de perto
  mochila({ k, i, t, x, z }, time) {
    const h = this.pega(this.conta(time).heroi); if (!h) return this.avisa(time, 'O herói está fora de combate');
    if (k === 'compra') {
      const b = this.base(time); if (!LOJA.includes(t) || !b) return false;
      if (dist(h, b) > PERTO_LOJA) return this.avisa(time, 'Traga o herói para perto da base'); if (h.itens.length >= MOCHILA) return this.avisa(time, 'Mochila cheia');
      if (!this.paga(ITENS[t].custo, time)) return false; this.guarda(h, { t, esp: 0 }); return true;
    }
    const it = h.itens[i], d = it && ITENS[it.t]; if (!it) return false;
    if (k === 'larga') { this.solta(this.tira(h, i), h.x, h.z, h.id); return true; }
    if (!d.uso) return this.avisa(time, 'Age sozinho, basta carregar'); if (h.st > 0) return false; if (it.esp > 0) return this.avisa(time, 'Ainda recarregando');
    if (it.t === 'garrafada') { if (h.hp >= h.max) return this.avisa(time, 'A vida já está cheia'); h.hp = Math.min(h.max, h.hp + 220); this.ev('cura', { x: h.x, z: h.z }); }
    if (it.t === 'cafe') { if (h.mana >= h.manaMax) return this.avisa(time, 'A mana já está cheia'); h.mana = Math.min(h.manaMax, h.mana + 80); }
    if (it.t === 'berrante') for (const u of this.ents) if (u.time === time && T[u.t].vel && dist(u, h) < d.raio) u.pressa = 8;
    if (d.gasta) this.tira(h, i); else it.esp = d.espera;
    if (it.t === 'foguete') { const l = Math.hypot(x - h.x, z - h.z) || 1, q = Math.min(l, d.longe); x = h.x + (x - h.x) / l * q; z = h.z + (z - h.z) / l * q; for (const e of [...this.ents]) if (e.hp > 0 && this.rivais(h, e) && dist(e, { x, z }) < d.raio + T[e.t].r) this.fere(e, d.fere * (T[e.t].pred ? .6 : 1), h); }
    this.ev('item', { t: it.t, x: it.t === 'foguete' ? x : h.x, z: it.t === 'foguete' ? z : h.z, r: d.raio || 1.5, time }); return true;
  }
  recolhe() {
    for (const time of [0, 1]) { const h = this.pega(this.conta(time).heroi); if (!h) continue;
      for (const c of [...this.chao]) { const d = dist(c, h); if (c.de === h.id) { if (d > 2) c.de = 0; continue; } if (d > 1.3) continue; if (h.itens.length >= MOCHILA) { if (this.tick % 60 === 0) this.avisa(time, 'Mochila cheia'); continue; } this.chao.splice(this.chao.indexOf(c), 1); this.guarda(h, { t: c.t, esp: c.esp || 0 }); }
    }
  }
  magia({ m, x, z }, h = this.pega(this.heroi)) {
    const d = M[m]; if (!h || h.st > 0 || !(m in h.esp)) return false;
    const nao = txt => (h.time === 0 && this.ev('aviso', { txt }), false);
    if (h.nivel < d.nivel) return nao('Precisa do nível ' + d.nivel); if (h.esp[m] > 0) return nao('Ainda recarregando'); if (h.mana < d.mana) return nao('Falta mana');
    h.mana -= d.mana; h.esp[m] = d.espera;
    if (m === 'assobio') for (const e of [...this.ents]) if (this.rivais(h, e) && dist(e, h) < d.raio + T[e.t].r) { if (!T[e.t].pred) e.st = 2; this.fere(e, 35 + 15 * h.nivel, h); }
    if (m === 'folego') for (const e of this.ents) if (e.time === h.time && !T[e.t].pred && dist(e, h) < d.raio) { e.hp = Math.min(e.max, e.hp + 60 + 20 * h.nivel); this.ev('cura', { x: e.x, z: e.z }); }
    if (m === 'manada') { const l = Math.hypot(x - h.x, z - h.z) || 1; this.manadas.push({ time: h.time, de: h.id, x: h.x, z: h.z, dx: (x - h.x) / l, dz: (z - h.z) / l, t: 1.6, dano: 60 + 20 * h.nivel, foi: [] }); h.g = Math.atan2(x - h.x, z - h.z); }
    const l = Math.hypot(x - h.x, z - h.z) || 1, dx = (x - h.x) / l, dz = (z - h.z) / l;
    if (m === 'baforada') { h.g = Math.atan2(dx, dz); for (const e of [...this.ents]) { const q = dist(e, h); if (this.rivais(h, e) && q < d.raio + T[e.t].r && (q < 1.5 || ((e.x - h.x) * dx + (e.z - h.z) * dz) / q > .8)) this.fere(e, (45 + 15 * h.nivel) * (T[e.t].pred ? .6 : 1), h); } }
    if (m === 'rescaldo') for (let i = 0, n = 3 + (h.nivel >> 1); i < n; i++) { const a = i / n * 6.28, p = this.livrePerto(h.x + Math.cos(a) * 1.6, h.z + Math.sin(a) * 1.6), u = this.cria('fagulha', h.time, p.x, p.z, { vida: 25 }); if (h.o.k === 'ataca') u.o = { ...h.o }; this.ev('brota', p); }
    if (m === 'queimada') { const q = Math.min(l, d.longe); x = h.x + dx * q; z = h.z + dz * q; this.fogos.push({ x, z, r: d.raio, t: 7, dps: 16 + 5 * h.nivel, time: h.time, de: h.id }); this.ev('magia', { m, x, z, r: d.raio }); return true; }
    this.ev('magia', { m, x: h.x, z: h.z, r: d.raio, dx, dz }); return true;
  }

  // ---------- Combate ----------
  fere(e, q, de) {
    if (e.hp <= 0) return; if (e.itens) q *= 1 - Math.min(.45, this.soma(e, 'couro')); e.hp -= q; this.ev('dano', { id: e.id, t: e.t, x: e.x, z: e.z, q, time: e.time });
    if (de && de.hp > 0 && !e.alvo && T[e.t].dano && T[e.t].vel && e.time !== de.time && !T[e.t].obreiro && (e.o.k === 'livre' || e.o.k === 'ataca')) e.alvo = de.id;
    if (!this.briga && T[e.t].base && e.time === 1 && e.hp > 0 && e.hp < e.max * (1 - ((e.furia || 0) + 1) / 3)) { // a cada terço de vida perdido, a base rival reage
      e.furia = (e.furia || 0) + 1; const n = Math.round(5 * DIF[this.dif].mult) + 1; this.ev('furia', { x: e.x, z: e.z });
      for (let i = 0; i < n; i++) { const s = this.fac === 'mata' ? 1 : -1, R = FAC[FAC[this.fac].rival].reage, p = this.livrePerto(e.x - s * (4 - i), e.z + s * 4), u = this.cria(R[i % R.length], 1, p.x, p.z); u.o = { k: 'ataca', ...p }; }
    }
    if (e.hp <= 0 && e.itens) { const i = e.itens.findIndex(i => i.t === 'muiraquita'); if (i >= 0) { this.tira(e, i); e.hp = e.max * .4; this.ev('item', { t: 'muiraquita', x: e.x, z: e.z, r: 3, time: e.time }); } }
    if (e.hp > 0) return;
    if (e.time === 2 && e.casa && !this.ents.some(o => o.hp > 0 && o.time === 2 && o.casa?.x === e.casa.x && o.casa.z === e.casa.z)) { // acampamento limpo deixa um item
      const g = BICHOS.find(b => b.x === e.casa.x && b.z === e.casa.z), l = ACHADOS[g?.u.includes('onca') ? 'raro' : 'comum'], t = l[Math.floor(this.rnd() * l.length)]; this.solta({ t, esp: 0 }, e.x, e.z); this.ev('achado', { t, x: e.x, z: e.z });
    }
    this.ids.delete(e.id); this.morreu = 1; this.ev('morre', { id: e.id, t: e.t, x: e.x, z: e.z, time: e.time });
    if (T[e.t].pred) this.sujo = 1;
    if (!(e.vida <= 0)) { // recompensa vai para o lado que derrubou
      const lado = de ? de.time : e.time === 0 ? 1 : 0, c = this.conta(lado), F = FAC[this.facDe(lado)];
      if (lado === 0 && e.time > 0) this.abates++;
      const q = (lado < 2 && T[e.t].premio || 0) + (lado < 2 && e.time === 1 - lado && !T[e.t].base && F.saque || 0);
      if (q) { c.seiva += q; if (lado === 0) this.ev('texto', { x: e.x, z: e.z, txt: '+' + q, cor: '#ffe08a' }); }
      for (const t of [0, 1]) { const h = this.pega(this.conta(t).heroi); if (h && e.time !== t && dist(h, e) < 14 && (e.time < 2 || lado === t)) this.ganhaXp(h, T[e.t].xp || 0); }
    }
    { const c = this.conta(e.time); if (e.time < 2 && e.id === c.heroi) { c.revive = 15 + e.nivel * 4; c.morto = { nivel: e.nivel, xp: e.xp, max: e.max, manaMax: e.manaMax, bonus: e.bonus, itens: e.itens }; c.heroi = null; } }
    if (T[e.t].base && !this.fim) { this.fim = e.time ? 1 : -1; this.ev('fim', { v: this.fim }); }
  }
  ganhaXp(h, q) {
    if (h.nivel >= NIVEL_MAX) return; h.xp += q;
    while (h.nivel < NIVEL_MAX && h.xp >= xpNivel(h.nivel)) { h.xp -= xpNivel(h.nivel); h.nivel++; h.max += 60; h.hp = Math.min(h.max, h.hp + 120); h.bonus += 5; h.manaMax += 15; h.mana = Math.min(h.manaMax, h.mana + 40); this.ev('nivel', { x: h.x, z: h.z, n: h.nivel, time: h.time }); }
  }
  golpe(u, e) {
    const d = T[u.t], q = (d.dano + (u.bonus || 0) + this.soma(u, 'dano')) * DANO[d.tipo][T[e.t].pred ? 'predio' : T[e.t].armadura]; u.cd = d.recarga / (u.pressa > 0 ? 1.3 : 1); this.ev('golpe', { id: u.id, longe: d.alcance > 2 });
    if (d.alcance > 2) this.tiros.push({ id: this.prox++, t: u.t, x: u.x, z: u.z, px: u.x, pz: u.z, y: T[u.t].h * .75, alvo: e.id, q, de: u.id }); else this.fere(e, q, u);
  }
  luta(u, e, anda = true) {
    const d = T[u.t], a = d.alcance + d.r + T[e.t].r;
    if (dist(u, e) <= a + .05) { u.g = d.vel ? Math.atan2(e.x - u.x, e.z - u.z) : u.g; u.w = null; if (u.cd <= 0) this.golpe(u, e); return true; }
    if (anda) this.vai(u, e.x, e.z, a - .05); return false;
  }
  procura(u, r, bichos) {
    let m = null, md = 1e9;
    for (const e of this.ents) {
      if (e.hp <= 0 || e.time < 0 || e.time === u.time || T[e.t].no) continue;
      if (!this.briga && (u.time === 1 && e.time === 2 || u.time === 2 && e.time === 1)) continue;
      if (u.time < 2 && e.time === 2 && !bichos && !this.pega(e.alvo)) continue;
      const q = dist(u, e) - T[e.t].r; if (q > r) continue;
      if (u.time === 0 && !this.vis[Math.floor(e.z) * N + Math.floor(e.x)]) continue;
      const v = q + (T[e.t].pred && !T[e.t].dano ? 6 : 0) + (T[e.t].obreiro ? 1 : 0); if (v < md) { md = v; m = e; }
    }
    return m;
  }
  noPerto(u, tipo, perto = u) { let m = null, md = 26; for (const e of this.ents) if (T[e.t].no && (!tipo || T[e.t].no === tipo) && e.qtd > 0) { const d = dist(e, perto); if (d < md) { md = d; m = e; } } return m; }

  // ---------- Passo da simulação ----------
  passo() {
    if (this.fim) { for (const e of this.ents) { e.px = e.x; e.pz = e.z; e.anda = 0; } return; }
    this.tick++;
    for (const e of this.ents) { e.px = e.x; e.pz = e.z; e.anda = 0; }
    if (this.tick % 20 === 0) for (const e of this.ents) if (T[e.t].renova) e.qtd = Math.min(T[e.t].qtd, e.qtd + T[e.t].renova);
    for (const e of [...this.ents]) if (e.hp > 0) T[e.t].pred ? this.predio(e) : T[e.t].vel && this.unidade(e);
    this.separa(); this.projeteis(); this.ondas();
    if (this.morreu) { this.ents = this.ents.filter(e => e.hp > 0 && !(T[e.t].no && e.qtd <= 0 && !T[e.t].renova)); this.morreu = 0; }
    if (this.sujo) { this.bloqueia(); this.sujo = 0; }
    if (this.tick % 4 === 0) this.nevoa();
    this.recolhe();
    if (this.revive > 0 && (this.revive -= DT) <= 0) this.renasce(0);
    if (this.riv.revive > 0 && (this.riv.revive -= DT) <= 0) this.renasce(1);
    if (this.briga && this.tick % DIF[this.dif].ia.pensa === 0) pensa(this, 1, this.ia, DIF[this.dif].ia);
  }
  renasce(time) { const b = this.base(time), c = this.conta(time), s = this.dir(time); c.revive = 0; if (!b) return; const p = this.livrePerto(b.x + s * 4, b.z - s * 3), h = this.cria(FAC[this.facDe(time)].heroi, time, p.x, p.z, c.morto); h.hp = h.max; this.ev('volta', { x: h.x, z: h.z, time }); }
  predio(e) {
    const d = T[e.t];
    if (e.prog < 1) { if (e.aceso) { const q = DT / d.tempo; e.prog += q; e.hp = Math.min(e.max, e.hp + e.max * .9 * q); if (e.prog >= 1) { e.prog = 1; this.ev('pronto', { x: e.x, z: e.z, t: e.t, time: e.time }); } } return; }
    e.cd -= DT; if (d.calor) for (const u of this.ents) if (u.time === e.time && T[u.t].vel && u.hp < u.max && dist(u, e) < d.calor) u.hp = Math.min(u.max, u.hp + 5 * DT);
    if (d.dano && e.cd <= 0) { const a = this.procura(e, d.alcance, false); if (a) this.golpe(e, a); }
    if (e.fila.length) {
      const f = e.fila[0]; e.tp += DT / T[f].tempo;
      if (e.tp >= 1) {
        e.tp = 0; e.fila.shift(); const a = e.junta ? Math.atan2(e.junta.z - e.z, e.junta.x - e.x) : .9, p = this.livrePerto(e.x + Math.cos(a) * (d.r + 1.2), e.z + Math.sin(a) * (d.r + 1.2)), u = this.cria(f, e.time, p.x, p.z);
        const n = e.junta && this.pega(e.junta.id); if (n && T[f].obreiro) u.o = { k: 'colhe', id: n.id }; else if (e.junta) this.ordem({ k: 'move', ids: [u.id], x: e.junta.x, z: e.junta.z }, e.time); else if (T[f].obreiro) { const m = this.noPerto(u, 'seiva'); if (m) u.o = { k: 'colhe', id: m.id }; }
        this.ev('nasce', { x: u.x, z: u.z, t: f, time: e.time });
      }
    }
  }
  unidade(u) {
    const d = T[u.t], o = u.o; u.cd -= DT;
    if (u.esp) { for (const m in u.esp) u.esp[m] = Math.max(0, u.esp[m] - DT); u.mana = Math.min(u.manaMax, u.mana + (1.6 + this.soma(u, 'mana')) * DT); for (const i of u.itens) i.esp = Math.max(0, (i.esp || 0) - DT); u.hp = Math.min(u.max, u.hp + 1.5 * DT); }
    if (u.pressa > 0) u.pressa -= DT;
    if (u.vida != null && (u.vida -= DT) <= 0) return this.fere(u, u.hp);
    if (u.st > 0) { u.st -= DT; return; }
    if (d.heroi && u.time === 1 && this.tick % 15 === 0) this.heroiRival(u);
    if (this.preso(u.x, u.z)) { const p = this.livrePerto(u.x, u.z); u.x = p.x; u.z = p.z; u.w = null; }
    const pensa = (this.tick + u.id) % 6 === 0; let a = this.pega(u.alvo); if (!a) u.alvo = 0;
    switch (o.k) {
      case 'livre': {
        if (d.obreiro) return; const c = u.casa || o, longe = Math.hypot(u.x - c.x, u.z - c.z);
        if (u.foge) { if (this.vai(u, c.x, c.z, 1) || ++u.preso > 200) { u.foge = 0; u.preso = 0; } return; }
        if (pensa && a && T[a.t].pred && !T[a.t].dano) a = null; if (pensa && !a) a = this.procura(u, u.time === 2 ? 4.5 : 8, false);
        if (a) { u.alvo = a.id; if (longe > 12) { u.alvo = 0; u.foge = 1; } else this.luta(u, a); } else if (longe > 1.8) { if (u.preso < 60) { this.vai(u, c.x, c.z, 1); u.preso++; } else if (!u.casa) { o.x = u.x; o.z = u.z; u.preso = 0; } } else { u.preso = 0; if (u.time === 2 && u.hp < u.max) u.hp = Math.min(u.max, u.hp + 5 * DT); }
        return;
      }
      case 'guarda': if (!a || dist(u, a) > d.alcance + d.r + T[a.t].r + .1) a = this.procura(u, d.alcance + d.r, true); if (a) { u.alvo = a.id; this.luta(u, a, false); } return;
      case 'mata': { const e = this.pega(o.id); if (!e || (u.time === 0 && e.time === 2 && !this.vis[Math.floor(e.z) * N + Math.floor(e.x)])) { u.o = { k: 'livre', x: u.x, z: u.z }; return; } this.luta(u, e); return; }
      case 'ataca': if (pensa && (!a || !this.perto(u, a) || (T[a.t].pred && !T[a.t].dano))) { a = this.procura(u, 8, true); u.alvo = a ? a.id : 0; } if (a) { if (dist(u, a) > 13) u.alvo = 0; else this.luta(u, a); return; } // sem alvo: segue andando
      case 'move': { const x = u.x, z = u.z, r = dist(u, o); if (this.vai(u, o.x, o.z, .2)) { u.o = { k: 'livre', x: u.x, z: u.z }; u.preso = 0; } else { u.preso = r < 3 ? u.preso + 1 : Math.hypot(u.x - x, u.z - z) < .02 ? u.preso + 1 : 0; if (u.preso > 45) { u.o = { k: 'livre', x: u.x, z: u.z }; u.preso = 0; } } return; }
      case 'colhe': this.colhe(u, o); return;
      case 'constroi': {
        const p = this.pega(o.id); if (!p || (p.prog >= 1 && p.hp >= p.max) || (p.aceso && p.prog < 1)) { const n = this.noPerto(u, u.ult); u.o = n ? { k: 'colhe', id: n.id } : { k: 'livre', x: u.x, z: u.z }; return; }
        if (!this.vai(u, p.x, p.z, T[p.t].r + d.r + .7)) return; u.g = Math.atan2(p.x - u.x, p.z - u.z); if (T[p.t].auto && p.prog < 1) { p.aceso = 1; this.ev('brota', { x: p.x, z: p.z }); return; } if (this.tick % 14 === 0) this.ev('golpe', { id: u.id });
        if (p.prog < 1) { const q = DT / T[p.t].tempo * .75; p.prog += q; p.hp = Math.min(p.max, p.hp + p.max * .9 * q); if (p.prog >= 1) { p.prog = 1; this.ev('pronto', { x: p.x, z: p.z, t: p.t, time: p.time }); } } else p.hp = Math.min(p.max, p.hp + 14 * DT);
      }
    }
  }
  heroiRival(h) { // o herói inimigo usa magia quando vale a pena
    const p = this.ents.filter(e => e.hp > 0 && this.rivais(h, e) && T[e.t].vel && dist(e, h) < 5.5), a = p[0], usa = (m, x, z) => h.esp[m] <= 0 && h.mana >= M[m].mana && h.nivel >= M[m].nivel && this.magia({ m, x, z }, h);
    if (this.briga) { // itens
      const tem = t => h.itens.findIndex(i => i.t === t && !(i.esp > 0)), poe = (t, a) => { const i = tem(t); if (i >= 0) this.ordem({ k: 'item', i, x: a?.x, z: a?.z }, h.time); };
      const g = this.ents.filter(e => e.time === 1 - h.time && e.hp > 0 && dist(e, h) < 9); if (h.hp < h.max * .5 && (g.length || p.length)) poe('garrafada'); if (h.mana < 35 && p.length) poe('cafe'); if (g.length > 3) { poe('berrante'); poe('foguete', g[g.length >> 1]); }
    }
    if (this.briga) { // magia de nível 3: mira no grupo mais denso ao alcance
      const l = this.ents.filter(e => e.time === 1 - h.time && e.hp > 0 && dist(e, h) < 9); let c = null, n = 2; for (const e of l) { const q = l.filter(o => dist(o, e) < 3.5).length; if (q > n) { n = q; c = e; } }
      if (c) usa(h.t === 'curupira' ? 'manada' : 'queimada', c.x, c.z);
    }
    if (h.t === 'curupira') { const f = this.ents.filter(e => e.time === h.time && T[e.t].vel && e.hp < e.max * .6 && dist(e, h) < 6).length; if (h.hp < h.max * .5 || (this.briga && f > 2)) usa('folego'); if (p.length > 2 || p.some(e => T[e.t].heroi && this.briga)) usa('assobio'); }
    else if (a) { if (p.length > 2 || (this.briga && p.some(e => e.max > 300))) usa('baforada', a.x, a.z); usa('rescaldo', a.x, a.z); }
  }
  perto(u, a) { return dist(u, a) - T[a.t].r < T[u.t].alcance + 2; }
  colhe(u, o) {
    if (o.volta) {
      let b = null, bd = 1e9; for (const e of this.ents) if (e.time === u.time && e.hp > 0 && (T[e.t].base || T[e.t].deposito && e.prog >= 1)) { const q = dist(e, u) - T[e.t].r; if (q < bd) { bd = q; b = e; } } if (!b) return;
      if (this.vai(u, b.x, b.z, T[b.t].r + 1.2)) { if (u.carga) { this.conta(u.time)[u.ult] += u.carga; if (u.time === 0) this.ev('texto', { x: u.x, z: u.z, txt: '+' + u.carga, cor: u.ult === 'seiva' ? '#ffe08a' : '#e8b98a' }); u.carga = 0; } o.volta = 0; o.t = 0; if (!this.pega(o.id)) { const n = this.noPerto(u, u.ult); if (n) o.id = n.id; else u.o = { k: 'livre', x: u.x, z: u.z }; } } return;
    }
    const n = this.pega(o.id); if (!n || n.qtd <= 0) { const m = this.noPerto(u, u.ult); if (m) o.id = m.id; else u.o = { k: 'livre', x: u.x, z: u.z }; return; }
    if (u.carga && u.ult !== T[n.t].no) u.carga = 0; u.ult = T[n.t].no;
    if (!this.vai(u, n.x, n.z, T[n.t].r + T[u.t].r + .7)) return;
    u.g = Math.atan2(n.x - u.x, n.z - u.z); o.t = (o.t || 0) + DT; if (this.tick % 14 === u.id % 14) this.ev('golpe', { id: u.id, colhe: 1 });
    if (o.t >= 3.4) { u.carga = Math.min(10, n.qtd); n.qtd -= u.carga; o.volta = 1; o.t = 0; if (n.qtd <= 0 && !T[n.t].renova) { this.ids.delete(n.id); this.ev('morre', { id: n.id, t: n.t, x: n.x, z: n.z, time: -1 }); this.sujo = this.morreu = 1; } }
  }
  separa() {
    const u = this.ents.filter(e => T[e.t].vel && e.hp > 0 && e.o.k !== 'colhe');
    for (let i = 0; i < u.length; i++) for (let j = i + 1; j < u.length; j++) {
      const a = u[i], b = u[j], r = T[a.t].r + T[b.t].r; let dx = b.x - a.x, dz = b.z - a.z; if (dx > r || dx < -r || dz > r || dz < -r) continue; let d = Math.hypot(dx, dz); if (d >= r) continue;
      if (d < .01) { dx = Math.cos(a.id); dz = Math.sin(a.id); d = 1; } const f = (r - Math.min(d, r)) * .3 / d + .002; this.empurra(a, -dx * f, -dz * f); this.empurra(b, dx * f, dz * f);
    }
  }
  projeteis() {
    this.tiros = this.tiros.filter(p => { p.px = p.x; p.pz = p.z; const e = this.pega(p.alvo); if (!e) return false; const d = dist(p, e), v = 17 * DT; if (d <= v + T[e.t].r * .5) { this.fere(e, p.q, this.pega(p.de)); return false; } p.x += (e.x - p.x) / d * v; p.z += (e.z - p.z) / d * v; return true; });
    const h = this.pega(this.heroi);
    this.fogos = this.fogos.filter(f => { if (this.tick % 10 === 0) for (const e of [...this.ents]) if (e.hp > 0 && this.rivais(f, e) && dist(e, f) < f.r + T[e.t].r) this.fere(e, f.dps / 2, this.pega(f.de)); return (f.t -= DT) > 0; });
    this.manadas = this.manadas.filter(m => { m.x += m.dx * 12 * DT; m.z += m.dz * 12 * DT; for (const e of [...this.ents]) if (e.hp > 0 && this.rivais({ time: m.time || 0 }, e) && !m.foi.includes(e.id) && dist(e, m) < 2 + T[e.t].r) { m.foi.push(e.id); if (!T[e.t].pred) { e.st = Math.max(e.st, 1); this.empurra(e, m.dx * 1.2, m.dz * 1.2); } this.fere(e, m.dano, this.pega(m.de) || h); } return (m.t -= DT) > 0; });
  }
  ondas() {
    if (this.briga || (this.tOnda -= DT) > 0) return; const D = DIF[this.dif], n = ++this.onda; this.tOnda = D.cada;
    if (this.ents.filter(e => e.time === 1).length > 70) return;
    const R = FAC[FAC[this.fac].rival], tropa = R.onda(n).flatMap(([t, q]) => Array(Math.max(0, Math.round(q * D.mult))).fill(t)), b = this.base(0), c = this.base(1), s = this.fac === 'mata' ? 1 : -1;
    tropa.forEach((t, i) => { const p = this.livrePerto(c.x - s * (6 - (i % 6) * 1.2), c.z + s * (4 + (i / 6 | 0) * 1.2)), u = this.cria(t, 1, p.x, p.z), d = this.livrePerto(b.x + s * (3 + this.rnd() * 2), b.z - s * (3 + this.rnd() * 2)); u.o = { k: 'ataca', ...d }; });
    this.ev('onda', { n, q: tropa.length });
  }
  nevoa() {
    this.vis.fill(0);
    for (const e of this.ents) if (e.time === 0) { const r = e.prog < 1 ? 3 : T[e.t].visao, cx = Math.floor(e.x), cz = Math.floor(e.z); for (let b = -r; b <= r; b++) for (let a = -r; a <= r; a++) { const x = cx + a, z = cz + b; if (a * a + b * b <= r * r && x >= 0 && z >= 0 && x < N && z < N) this.vis[z * N + x] = this.visto[z * N + x] = 1; } }
    for (const e of this.ents) if (e.time === 1 && T[e.t].pred && this.vis[Math.floor(e.z) * N + Math.floor(e.x)]) e.sabe = 1;
  }
}
