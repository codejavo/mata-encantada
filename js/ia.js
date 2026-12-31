// O rival inteligente. Joga só com sim.ordem(), as mesmas ordens e os mesmos preços do jogador.
// Não ganha recurso extra. Da tropa adversária, só conta o que suas unidades já enxergaram.
import { T, MOCHILA, FAC, DANO, POP_MAX } from './dados.js';
import { PONTES, ponte, BICHOS, BASE, FENDA } from './mapa.js';
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), soma = (l, f) => l.reduce((a, e) => a + f(e), 0);
const peso = (t, n = 1) => T[t].heroi ? 3 + n * 1.2 : T[t].pop || (T[t].dano ? 4 : 0), forca = e => e.vida != null ? .5 : peso(e.t, e.nivel) * (.4 + .6 * e.hp / e.max);
export const memoria = () => ({ fase: 'junta', desde: 0, ultimo: 0, n: 0, meta: 0, inicio: 0, grupo: [], viu: {}, foge: 0, camp: -1 });

export function pensa(s, time, m, P) {
  const base = s.base(time); if (!base) return; const tarde = s.tick > 18000; if (tarde) { P = { ...P, recua: P.recua * .4, folga: 30 }; m.meta = Math.min(m.meta || P.meta, P.meta + 4); } // depois de 15 min, parte para decidir
  const F = FAC[s.facDe(time)], [CASA, QUARTEL, TORRE] = F.predios, cx = s.conta(time), dir = s.dir(time), t = s.tick / 20;
  const eu = s.ents.filter(e => e.time === time && e.hp > 0), ob = eu.filter(e => T[e.t].obreiro), pred = eu.filter(e => T[e.t].pred), tropa = eu.filter(e => T[e.t].vel && !T[e.t].obreiro), h = s.pega(cx.heroi);
  const manda = c => s.ordem(c, time), muda = f => { m.fase = f; m.desde = t; }, lar = { x: base.x + dir * 7, z: base.z - dir * 7 };

  const la = dir > 0 ? FENDA : BASE, meuLado = (p, folga = 0) => dist(p, base) < dist(p, la) + folga; // só expande e caça do seu lado do mapa

  // ---------- O que dá para ver ----------
  const vejo = s.ents.filter(e => e.time === 1 - time && e.hp > 0 && eu.some(u => dist(u, e) < T[u.t].visao));
  for (const e of vejo) m.viu[e.id] = [e.t, t, e.nivel || 1];
  for (const id in m.viu) { const [k, q] = m.viu[id]; if (!s.pega(+id) || (!T[k].pred && t - q > 120)) delete m.viu[id]; }
  const vistos = Object.values(m.viu), forcaVista = soma(vistos.filter(v => T[v[0]].vel && !T[v[0]].obreiro), v => peso(v[0], v[2]));
  const ameaca = vejo.filter(e => T[e.t].dano && !T[e.t].obreiro && pred.some(p => dist(p, e) < 13)), bichos = s.ents.filter(e => e.time === 2 && e.hp > 0);

  // ---------- Operários ----------
  const depos = pred.filter(p => (T[p.t].base || T[p.t].deposito) && p.prog >= 1), dDep = n => Math.min(...depos.map(p => dist(p, n)));
  const seguro = n => !bichos.some(b => dist(b, n) < 7) && !vejo.some(e => T[e.t].dano && !T[e.t].obreiro && dist(e, n) < 8);
  const nos = s.ents.filter(e => T[e.t].no && e.qtd > 0), bons = nos.filter(n => dDep(n) < 15 && seguro(n)), noDe = u => u.o.k === 'colhe' ? s.pega(u.o.id) : null;
  const gente = {}; let nMad = 0, nCol = 0; for (const u of ob) if (u.o.k === 'colhe') { nCol++; const n = noDe(u); if (n) gente[n.id] = (gente[n.id] || 0) + 1; if ((n ? T[n.t].no : u.ult) === 'madeira') nMad++; }
  const parte = cx.madeira > 350 ? .12 : cx.madeira < 60 && cx.seiva > 300 ? .5 : .34;
  const leva = (u, tipo) => { const n = bons.filter(n => T[n.t].no === tipo).sort((a, b) => dDep(a) + (gente[a.id] || 0) * 1.3 - dDep(b) - (gente[b.id] || 0) * 1.3)[0]; if (!n) return false; manda({ k: 'esperta', ids: [u.id], alvo: n.id, x: n.x, z: n.z }); gente[n.id] = (gente[n.id] || 0) + 1; return true; };
  for (const u of ob) if (u.o.k === 'livre') { const q = nMad < (nCol + 1) * parte ? 'madeira' : 'seiva'; if (leva(u, q) || leva(u, q === 'seiva' ? 'madeira' : 'seiva')) { nCol++; if (q === 'madeira') nMad++; } }
  const sobra = nMad - nCol * parte; if (Math.abs(sobra) > 1.5) { const de = sobra > 0 ? 'madeira' : 'seiva', u = ob.find(u => !u.carga && !u.o.volta && noDe(u) && T[noDe(u).t].no === de); if (u) leva(u, de === 'madeira' ? 'seiva' : 'madeira'); }

  // ---------- Construção ----------
  const { usa, teto } = s.pop(time), quantos = k => pred.filter(p => p.t === k).length, obra = k => pred.filter(p => p.t === k && p.prog < 1).length;
  const lugar = (k, c, r0, r1) => { const a0 = Math.atan2(-dir, dir); for (let r = r0; r <= r1; r++) for (let i = 0; i < 14; i++) { const a = a0 + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * .45, x = Math.round(c.x + Math.cos(a) * r), z = Math.round(c.z + Math.sin(a) * r); if (s.cabe(k, x, z, time) && !nos.some(n => dist(n, { x, z }) < T[k].r + 2.6)) return { x, z }; } return null; };
  const ergue = (k, c, r0, r1) => { const p = lugar(k, c, r0, r1); if (!p) return; const ids = ob.filter(u => u.o.k !== 'constroi').sort((a, b) => dist(a, p) + (a.carga ? 4 : 0) - dist(b, p) - (b.carga ? 4 : 0)).slice(0, !T[k].auto && k === QUARTEL ? 2 : 1).map(u => u.id); if (ids.length) manda({ k: 'constroi', t: k, ...p, ids }); };
  const pode = k => cx.seiva >= T[k].custo[0] && cx.madeira >= T[k].custo[1]; let guarda = null;
  if (teto < POP_MAX && teto - usa < (usa < 22 ? 5 : 9) && obra(CASA) < (teto > 30 ? 2 : 1)) guarda = CASA;
  else if (quantos(QUARTEL) < Math.min(P.quarteis + (P.adapta && cx.seiva > 700 ? 2 : 0), ob.length < 7 ? 0 : ob.length < 11 ? 1 : ob.length < 13 ? 2 : 5)) guarda = QUARTEL;
  if (guarda && pode(guarda)) { ergue(guarda, base, guarda === CASA ? 6 : 7, 15); guarda = null; }
  const seivaPerto = soma(bons.filter(n => n.t === 'fonte'), n => n.qtd); let alvoExp = null;
  if (P.expande && !guarda && (seivaPerto < 2200 || (t > 330 && depos.length && !pred.some(p => dist(p, base) > 20)))) {
    alvoExp = nos.filter(n => n.t === 'fonte' && !pred.some(p => T[p.t].deposito && dist(p, n) < 9) && dist(n, base) > 14 && meuLado(n, t > 600 ? 12 : 0) && !Object.keys(m.viu).some(i => T[m.viu[i][0]].pred && s.pega(+i) && dist(s.pega(+i), n) < 14)).sort((a, b) => dist(a, base) - dist(b, base))[0];
    if (alvoExp && seguro(alvoExp) && !obra(CASA) && !ameaca.length) { if (pode(CASA)) ergue(CASA, alvoExp, 4, 7); else guarda ??= CASA; }
  }
  if (!guarda && t > 240 && quantos(TORRE) < P.torres && pode(TORRE) && cx.seiva > 160) ergue(TORRE, { x: base.x + dir * 4, z: base.z - dir * 4 }, 4, 10);
  if (!ameaca.length) for (const p of pred) { // retoma obra largada e conserta estrago
    const fraco = p.prog >= 1 && p.hp < p.max * .75, largada = p.prog < 1 && !p.aceso; if (!(fraco || largada) || ob.some(u => u.o.k === 'constroi' && u.o.id === p.id)) continue;
    const u = ob.filter(u => u.o.k !== 'constroi').sort((a, b) => dist(a, p) - dist(b, p))[0]; if (u) manda({ k: 'esperta', ids: [u.id], alvo: p.id, x: p.x, z: p.z });
  }

  // ---------- Treino ----------
  if (ob.length + base.fila.length < P.obreiros && base.fila.length < 1 && cx.seiva >= T[F.obreiro].custo[0]) manda({ k: 'treina', t: F.obreiro, ids: [base.id] });
  const contra = vistos.filter(v => !T[v[0]].obreiro), nota = k => { const d = T[k], dano = P.adapta && contra.length ? soma(contra, v => DANO[d.tipo][T[v[0]].pred ? 'predio' : T[v[0]].armadura]) / contra.length : 1; return dano ** 2 / (4 + soma(tropa.filter(e => e.t === k && e.vida == null), e => T[e.t].pop)); };
  const reserva = guarda && !ameaca.length ? T[guarda].custo : [0, 0];
  for (const q of pred.filter(p => p.t === QUARTEL && p.prog >= 1)) {
    if (q.fila.length >= P.fila) continue; const l = F.tropa.filter(k => usa + T[k].pop <= teto).sort((a, b) => nota(b) - nota(a)), k = l.find(k => cx.seiva - reserva[0] >= T[k].custo[0] && cx.madeira - reserva[1] >= T[k].custo[1]);
    if (k) manda({ k: 'treina', t: k, ids: [q.id] });
  }

  // ---------- Mochila do herói ----------
  let busca = null;
  if (h && P.adapta) {
    const tem = k => h.itens.some(i => i.t === k), compra = k => manda({ k: 'compra', t: k });
    if (dist(h, base) < 12 && h.itens.length < MOCHILA && !guarda) { if (!tem('garrafada') && cx.seiva > 320) compra('garrafada'); else if (!tem('figa') && cx.seiva > 650 && cx.madeira > 200 && h.itens.length < 3) compra('figa'); else if (!tem('foguete') && cx.seiva > 800 && cx.madeira > 200 && h.itens.length < 3) compra('foguete'); }
    if (h.itens.length < MOCHILA && !m.foge && !ameaca.length && m.fase !== 'marcha' && m.fase !== 'ataque') { busca = s.chao.find(c => !c.de && dist(c, h) < 14 && eu.some(u => dist(u, c) < T[u.t].visao)); if (busca && !(h.o.k === 'move' && dist(h.o, busca) < 1.5)) manda({ k: 'move', ids: [h.id], x: busca.x, z: busca.z }); }
  }

  // ---------- Exército ----------
  if (h) { const perigo = vejo.some(e => T[e.t].dano && dist(e, h) < 10); if (P.recua && !m.foge && h.hp < h.max * .28 && perigo) { m.foge = 1; manda({ k: 'move', ids: [h.id], ...lar }); } else if (m.foge && h.hp > h.max * .6) m.foge = 0; } else m.foge = 0;
  const ex = tropa.filter(u => !((m.foge || busca) && u === h)), total = soma(ex, forca), vai = (us, p, k = 'ataca') => { const ids = us.filter(u => dist(u, p) > 7 && (u.o.k === 'livre' ? !s.pega(u.alvo) : !(u.o.k === k && dist(u.o, p) < 9))).map(u => u.id); if (ids.length) manda({ k, ids, x: p.x, z: p.z }); };
  if (!m.meta) m.meta = P.meta; m.grupo = m.grupo.filter(i => s.pega(i)); const grupo = ex.filter(u => m.grupo.includes(u.id)), emCasa = ex.filter(u => !m.grupo.includes(u.id));
  const meio = grupo.length ? { x: soma(grupo, u => u.x) / grupo.length, z: soma(grupo, u => u.z) / grupo.length } : base;
  if (ameaca.length) { // defende primeiro; quem está longe atacando só volta se o perigo for grande
    const alvo = [...ameaca].sort((a, b) => dist(a, base) - dist(b, base))[0], fa = soma(ameaca, forca), volta = fa > soma(emCasa, forca) && (m.fase !== 'ataque' || (fa > soma(grupo, forca) * .5 && dist(meio, base) < 60)); if (volta && grupo.length) { m.grupo = []; muda('junta'); } vai(volta ? ex : emCasa, alvo);
  }
  const campo = i => bichos.filter(b => dist(b, BICHOS[i]) < 8), dur = t - m.desde;
  switch (m.fase) {
    case 'junta': {
      if (ameaca.length) break; vai(ex, lar);
      if (t > P.estreia && total >= m.meta && t - m.ultimo > P.folga && (total > forcaVista * 1.1 || usa >= POP_MAX - 8)) { m.grupo = ex.map(u => u.id); m.inicio = total; m.n++; muda('marcha'); break; }
      if (!P.caca || !h || m.foge || h.hp < h.max * .55) break; let melhor = -1, md = 56; // caça bichos para dar experiência ao herói e abrir expansões
      BICHOS.forEach((b, i) => { const c = campo(i), f = soma(c, e => e.t === 'onca' ? 7 : 2.4), d = dist(b, base) - (alvoExp && dist(b, alvoExp) < 9 ? 25 : 0); if (c.length && meuLado(b, t > 480 ? 14 : 0) && total > f * 1.25 + 3 && d < md) { md = d; melhor = i; } });
      if (melhor >= 0) { m.camp = melhor; m.grupo = ex.map(u => u.id); m.inicio = total; muda('caca'); } break;
    }
    case 'caca': if (!campo(m.camp).length || dur > 75 || soma(grupo, forca) < m.inicio * .5) { m.grupo = []; muda('junta'); } else vai(grupo, BICHOS[m.camp]); break;
    case 'marcha': { // reúne na ponte antes de atacar, alternando o caminho
      const p = ponte(PONTES[m.n % 2]), c = { x: p.x + dir * -5, z: p.z + dir * 5 }; vai(grupo, c); if (!grupo.length) { muda('junta'); break; } if (dur > 45 || grupo.filter(u => dist(u, c) < 10).length > grupo.length * .75) muda('ataque'); break;
    }
    case 'ataque': {
      const conhecidos = Object.keys(m.viu).map(i => s.pega(+i)).filter(e => e && T[e.t].pred), alvo = [...conhecidos, s.base(1 - time)].filter(Boolean).sort((a, b) => dist(a, meio) - dist(b, meio))[0]; if (!alvo) break;
      const meu = soma(grupo.filter(u => dist(u, meio) < 14), forca), dele = soma(vejo.filter(e => T[e.t].dano && !T[e.t].obreiro && !T[e.t].base && dist(e, meio) < 14), forca);
      if (!grupo.length || (P.recua && meu < dele * P.recua && meu < m.inicio * .75)) { if (grupo.length) manda({ k: 'move', ids: grupo.map(u => u.id), ...lar }); m.ultimo = t; m.meta = Math.min(P.meta + 14, m.meta + 3); muda('recuo'); break; }
      vai(grupo, alvo); if (soma(emCasa, forca) >= 9 && !ameaca.length) m.grupo.push(...emCasa.map(u => u.id)); break;
    }
    case 'recuo': if (dur > 22 || !grupo.length) { m.grupo = []; muda('junta'); }
  }
}
