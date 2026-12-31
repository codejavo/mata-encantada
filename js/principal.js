// Junta tudo: entrada, painel, som e laço do jogo.
import { T, ITENS, LOJA, MOCHILA, M, DIF, FAC, xpNivel, NIVEL_MAX } from './dados.js';
import { Sim, DT } from './sim.js';
import { Cena, retratos, TEX } from './cena.js';
import { N, terreno, BASE, FENDA } from './mapa.js';
const $ = i => document.getElementById(i), grosso = matchMedia('(pointer:coarse)').matches;
let sim, sel = [], modo = null, jogando = false, pausado = false, acum = 0, textos = [], alertaT = 0, ping = null, feitas = {};
const cena = new Cena($('tela')), foto = retratos(), grupos = {}, tecla = new Set(), rato = { x: -1, y: -1, dentro: false }, CHAVE = 'mata-encantada-1';

// ---------- Som sintetizado ----------
let ac, mudo = false; try { mudo = localStorage.getItem('mata-mudo') === '1'; } catch {}
const ult = {};
function som(k) {
  if (mudo || !ac) return; const t = ac.currentTime; if (t - (ult[k] || -1) < (k === 'golpe' ? .07 : .12)) return; ult[k] = t;
  const nota = (f, f2, d, tipo, v, at = 0) => { const o = ac.createOscillator(), g = ac.createGain(); o.type = tipo; o.frequency.setValueAtTime(f, t + at); o.frequency.exponentialRampToValueAtTime(f2, t + at + d); g.gain.setValueAtTime(.0001, t + at); g.gain.linearRampToValueAtTime(v, t + at + .012); g.gain.exponentialRampToValueAtTime(.0001, t + at + d); o.connect(g).connect(ac.destination); o.start(t + at); o.stop(t + at + d + .02); };
  ({ sel: () => nota(520, 660, .09, 'triangle', .07), ordem: () => { nota(330, 330, .07, 'triangle', .08); nota(440, 440, .09, 'triangle', .07, .07); }, golpe: () => nota(170 + Math.random() * 60, 70, .09, 'square', .025), tiro: () => nota(900, 300, .08, 'triangle', .03), nao: () => nota(180, 130, .18, 'sawtooth', .05), pronto: () => [392, 494, 587].forEach((f, i) => nota(f, f, .2, 'triangle', .08, i * .09)), nivel: () => [392, 523, 659, 784].forEach((f, i) => nota(f, f, .3, 'triangle', .09, i * .1)), onda: () => { nota(110, 98, .9, 'sawtooth', .07); nota(165, 147, .9, 'sawtooth', .05, .1); }, assobio: () => { nota(1200, 2400, .25, 'sine', .1); nota(2400, 1100, .35, 'sine', .1, .25); }, folego: () => [330, 415, 494].forEach((f, i) => nota(f, f * 1.02, .6, 'sine', .07, i * .06)), baforada: () => { for (let i = 0; i < 6; i++) nota(140 + Math.random() * 120, 60, .22, 'sawtooth', .04, i * .05); }, rescaldo: () => [220, 294, 370].forEach((f, i) => nota(f, f * 1.5, .25, 'square', .03, i * .08)), queimada: () => { for (let i = 0; i < 9; i++) nota(200 - i * 12, 50, .3, 'sawtooth', .035, i * .08); }, manada: () => { for (let i = 0; i < 12; i++) nota(80 + Math.random() * 40, 45, .1, 'square', .06, i * .11); }, cai: () => nota(160, 35, .7, 'sawtooth', .09) })[k]?.();
}

// ---------- Avisos e metas ----------
let avT; function aviso(t, d = 2200) { $('aviso').textContent = t; $('aviso').classList.add('on'); clearTimeout(avT); avT = setTimeout(() => $('aviso').classList.remove('on'), d); }
const F = () => FAC[sim.fac], ehTropa = e => F().tropa.includes(e.t) && e.vida == null, popTropa = () => sim.ents.reduce((a, e) => a + (e.time === 0 && ehTropa(e) ? T[e.t].pop : 0), 0), nomeH = () => T[F().heroi].nome;
const conta = f => sim.ents.filter(e => e.time === 0 && f(e)).length;
const METAS = [
  [() => sim.seiva + sim.madeira > 0 && conta(e => T[e.t].obreiro) >= 7, () => `<b>Cresça.</b> Selecione a base (${T[F().base].nome}) e treine operários (${conta(e => T[e.t].obreiro)}/7).`],
  [() => conta(e => e.t === F().predios[1] && e.prog >= 1), () => `<b>Construa.</b> Com um ${T[F().obreiro].nome.toLowerCase()} selecionado, erga: ${T[F().predios[1]].nome}.`],
  [() => popTropa() >= 16, () => `<b>Forme a tropa.</b> Treine guerreiros até 16 de população (${popTropa()}/16). ${T[F().predios[0]].nome} aumenta o limite.`],
  [() => sim.pega(sim.heroi)?.nivel >= 3, () => `<b>Fortaleça ${nomeH()}.</b> Cace bichos nas clareiras até o nível 3 (${sim.pega(sim.heroi)?.nivel || 0}/3).`],
  [() => false, () => `<b>Atravesse o rio.</b> Destrua a base inimiga, ${sim.fac === 'mata' ? 'no canto superior direito' : 'no canto inferior esquerdo'}. ${sim.briga ? 'Uma casa perto de fontes distantes serve de entreposto.' : 'O herói rival guarda o lugar.'}`],
];

// ---------- Seleção ----------
const vivos = () => sel.map(i => sim.pega(i)).filter(Boolean), meus = () => vivos().filter(e => e.time === 0);
function escolhe(ids, soma) { sel = soma ? [...new Set([...sel.filter(i => sim.pega(i)?.time === 0), ...ids])] : ids; modo = null; if (sel.length) som('sel'); painel(true); }
function sob(px, py) {
  let m = null, md = 1e9; const f = cena.h / cena.zoom / .7;
  for (const e of sim.ents) { if (!cena.visivel(sim, e)) continue; const d = T[e.t], p = cena.naTela(e.x, Math.min(d.h * .4, 1.8), e.z), r = Math.max(grosso ? 26 : 16, (d.pred ? d.r * 1.15 : d.r + .35) * f), q = Math.hypot(p.x - px, p.y - py); if (q < r && q / r < md) { md = q / r; m = e; } }
  return m;
}
function manda(px, py) { // equivale ao botão direito
  const us = meus(); if (!us.length) return; const e = sob(px, py), p = e || cena.chao(px, py);
  sim.ordem({ k: 'esperta', ids: us.map(u => u.id), x: p.x, z: p.z, alvo: e && !us.includes(e) ? e.id : 0 }); cena.onda(p.x, p.z, e ? T[e.t].r + .8 : .9, e?.time > 0 ? '#ff5136' : '#b8ff9a', .4); som('ordem');
}
function usaModo(p, e, soma) {
  const ids = meus().map(u => u.id);
  if (modo.k === 'ataca') { e?.time > 0 ? sim.ordem({ k: 'esperta', ids, x: p.x, z: p.z, alvo: e.id }) : sim.ordem({ k: 'ataca', ids, x: p.x, z: p.z }); cena.onda(p.x, p.z, 1.2, '#ff5136', .4); som('ordem'); }
  if (modo.k === 'poe') { if (sim.ordem({ k: 'constroi', t: modo.t, x: Math.round(p.x), z: Math.round(p.z), ids })) som('ordem'); else return; }
  if (modo.k === 'magia') sim.ordem({ k: 'magia', m: modo.m, x: p.x, z: p.z });
  if (modo.k === 'item') sim.ordem({ k: 'item', i: modo.i, x: p.x, z: p.z });
  if (!soma) modo = null; painel(true);
}
const seguro = (px, py) => { const p = cena.chao(px, py); return { x: Math.max(1, Math.min(N - 1, p.x)), z: Math.max(1, Math.min(N - 1, p.z)) }; };

// ---------- Mouse e toque ----------
const pts = new Map(); let arrasto = null, clique = { t: 0 }, pinca = 0;
const tela = $('tela'), prende = () => { const a = cena.alvo; a.x = Math.max(4, Math.min(N - 4, a.x)); a.z = Math.max(4, Math.min(N, a.z)); cena.zoom = Math.max(18, Math.min(50, cena.zoom)); };
const desloca = (dx, dy) => { const k = cena.zoom * .69 / cena.h; cena.alvo.x -= dx * k; cena.alvo.z -= dy * k * 1.25; prende(); };
tela.addEventListener('contextmenu', e => e.preventDefault()); $('painel').addEventListener('contextmenu', e => e.preventDefault());
tela.addEventListener('pointerdown', e => {
  if (!jogando || pausado) return; try { tela.setPointerCapture(e.pointerId); } catch {} pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (e.pointerType !== 'mouse') { if (pts.size === 2) { const [a, b] = [...pts.values()]; pinca = Math.hypot(a.x - b.x, a.y - b.y); arrasto = null; } else arrasto = { x: e.clientX, y: e.clientY, k: 'toque', foi: 0 }; return; }
  if (e.button === 1) { e.preventDefault(); arrasto = { k: 'pan' }; } else if (e.button === 2) { if (modo) { modo = null; painel(true); } else manda(e.clientX, e.clientY); } else if (modo) usaModo(seguro(e.clientX, e.clientY), sob(e.clientX, e.clientY), e.shiftKey); else arrasto = { x: e.clientX, y: e.clientY, k: 'caixa', foi: 0 };
});
addEventListener('pointermove', e => {
  Object.assign(rato, { x: e.clientX, y: e.clientY, dentro: e.pointerType === 'mouse' }); const p = pts.get(e.pointerId); if (!p) return; const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY;
  if (pts.size === 2) { const [a, b] = [...pts.values()], d = Math.hypot(a.x - b.x, a.y - b.y); if (pinca) cena.zoom *= pinca / d; pinca = d; prende(); return; } if (!arrasto) return;
  if (arrasto.k === 'pan') return desloca(dx, dy); if (Math.hypot(e.clientX - arrasto.x, e.clientY - arrasto.y) > 8) arrasto.foi = 1; if (!arrasto.foi) return;
  if (arrasto.k === 'toque') return desloca(dx, dy); const c = $('caixa'); c.hidden = false; Object.assign(c.style, { left: Math.min(arrasto.x, e.clientX) + 'px', top: Math.min(arrasto.y, e.clientY) + 'px', width: Math.abs(e.clientX - arrasto.x) + 'px', height: Math.abs(e.clientY - arrasto.y) + 'px' });
});
const solta = e => {
  pts.delete(e.pointerId); $('caixa').hidden = true; const a = arrasto; arrasto = null; if (!a || a.k === 'pan' || e.type === 'pointercancel') return; const x = e.clientX, y = e.clientY;
  if (a.k === 'toque') { if (a.foi) return; const o = sob(x, y); if (modo) return usaModo(seguro(x, y), o); const us = meus().filter(u => T[u.t].vel), aj = o && o.time === 0 && T[o.t].pred && us.some(u => T[u.t].obreiro) && (o.prog < 1 || o.hp < o.max || T[o.t].base && us.some(u => u.carga)); if (us.length && !(o?.time === 0 && !aj)) return manda(x, y); if (meus()[0] && T[meus()[0].t].treina && (!o || T[o.t].no)) return manda(x, y); return clica(o, false); }
  if (!a.foi) return clica(sob(x, y), e.shiftKey);
  const [x0, x1] = [a.x, x].sort((p, q) => p - q), [y0, y1] = [a.y, y].sort((p, q) => p - q), ids = sim.ents.filter(u => u.time === 0 && T[u.t].vel).filter(u => { const p = cena.naTela(u.x, .7, u.z); return p.x > x0 && p.x < x1 && p.y > y0 && p.y < y1; });
  const luta = ids.filter(u => !T[u.t].obreiro); escolhe((luta.length ? luta : ids).map(u => u.id), e.shiftKey);
};
addEventListener('pointerup', solta); addEventListener('pointercancel', solta); document.documentElement.addEventListener('mouseleave', () => rato.dentro = false);
function clica(e, soma) {
  const t = performance.now(), duplo = e && clique.id === e.id && t - clique.t < 350; clique = { id: e?.id, t };
  if (duplo && e.time === 0) return escolhe(sim.ents.filter(u => u.time === 0 && u.t === e.t && (p => p.x > 0 && p.y > 0 && p.x < cena.w && p.y < cena.h)(cena.naTela(u.x, 0, u.z))).map(u => u.id));
  if (soma && e && sel.includes(e.id)) return escolhe(sel.filter(i => i !== e.id)); escolhe(e ? [e.id] : soma ? sel : [], soma && e?.time === 0);
}
tela.addEventListener('wheel', e => { e.preventDefault(); cena.zoom *= Math.exp(Math.sign(e.deltaY) * Math.min(.12, Math.abs(e.deltaY) / 600)); prende(); }, { passive: false });

// ---------- Teclado ----------
const vaiPara = e => { if (e) { cena.alvo.x = e.x; cena.alvo.z = e.z; prende(); } };
function obreiroParado() { const l = sim.ents.filter(e => e.time === 0 && T[e.t].obreiro && e.o.k === 'livre'); if (!l.length) return; const i = l.findIndex(e => e.id === sel[0]), e = l[(i + 1) % l.length]; escolhe([e.id]); vaiPara(e); }
addEventListener('keydown', e => {
  if (!jogando || e.metaKey || e.altKey) return; const k = e.key.toLowerCase();
  if (k.startsWith('arrow')) { tecla.add(k); return e.preventDefault(); } if (k === 'p' && !e.repeat) return pausa(!pausado); if (pausado) return;
  const n = /^Digit([1-9])$/.exec(e.code)?.[1]; if (n) { e.preventDefault(); if (e.ctrlKey || e.shiftKey) { grupos[n] = meus().map(u => u.id); aviso('Grupo ' + n + ' gravado', 900); } else { const g = (grupos[n] || []).filter(i => sim.pega(i)); if (g.length) { if (g.join() === sel.join()) vaiPara(sim.pega(g[0])); escolhe(g); } } return; }
  if (e.ctrlKey) return; if (k === 'escape') { modo ? modo = null : sel = []; return painel(true); }
  if (k === ' ') { e.preventDefault(); const h = sim.pega(sim.heroi); if (h) { escolhe([h.id]); vaiPara(h); } return; } if (k === '.') return obreiroParado();
  const b = botoes.find(b => b.k === k); if (b && !e.repeat) return aciona(b); const v = 'zxcv'.indexOf(k); if (v >= 0 && !e.repeat) usaItem(v);
});
addEventListener('keyup', e => tecla.delete(e.key.toLowerCase())); addEventListener('blur', () => tecla.clear());

// ---------- Painel ----------
const ICO = { baforada: '<path d="M5 20h7M12 20 34 8M12 20l22 12M20 20h5M30 14v0M29 20h6M30 26v0"/>', rescaldo: '<path d="M6 33h28M20 28c-6 0-8-5-5-10 1 2 2 3 3 3-1-6 1-10 5-13 0 5 5 7 5 13 0 4-3 7-8 7zM7 27v-6M33 27v-6"/>', queimada: '<path d="M4 33c4-3 8-3 12 0s8 3 12 0 5-2 8-1M12 26c-4-2-4-7-1-10 1 3 3 3 3 0 0-5 3-8 6-10 0 5 6 8 6 14 0 3-1 5-3 6"/>', ataca: '<path d="M6 34 28 12l6-6-1 9-21 22zM8 26l8 8"/>', para: '<path d="M10 10h20v20H10z"/>', guarda: '<path d="M20 5l13 5v9c0 9-6 14-13 17C13 33 7 28 7 19v-9z"/>', assobio: '<path d="M7 20h8l8-7v14l-8-7M28 14c4 3 4 9 0 12M32 9c7 6 7 16 0 22"/>', folego: '<path d="M20 34C6 26 6 12 20 6c14 6 14 20 0 28zM20 34V14M20 22l6-5M20 27l-6-5"/>', manada: '<path d="M4 14h12M4 21h9M4 28h12M20 27c0-10 4-13 9-13l5 5-3 8zM22 27v6M31 27v6M29 14l1-5"/>' };
let botoes = [], chaveP = '';
function lista() {
  const u = meus(), r = []; if (!u.length) return r; const mov = u.filter(e => T[e.t].vel), h = u.find(e => T[e.t].heroi), p = u[0];
  if (!mov.length) { if (p.prog >= 1) (T[p.t].treina || []).forEach((t, i) => r.push({ k: 'qwe'[i], tipo: 'treina', t, nome: T[t].nome, desc: T[t].desc, custo: T[t].custo, pop: T[t].pop })); if (T[p.t].base && u.length === 1) LOJA.forEach((t, i) => r.push({ k: 'werdf'[i], tipo: 'compra', t, nome: ITENS[t].nome, curto: ITENS[t].nome.split(' ')[0], desc: ITENS[t].desc + ' O herói precisa estar perto da base.', custo: ITENS[t].custo })); return r; }
  if (h) T[h.t].magias.forEach((m, i) => r.push({ k: 'qwe'[i], tipo: 'magia', m, nome: M[m].nome, curto: M[m].curto, desc: M[m].desc, mana: M[m].mana, nivel: M[m].nivel }));
  else if (mov.every(e => T[e.t].obreiro)) F().predios.forEach((t, i) => r.push({ k: 'qwe'[i], tipo: 'poe', t, nome: T[t].nome, curto: T[t].curto, desc: T[t].desc, custo: T[t].custo }));
  r.push({ k: 'a', tipo: 'ataca', nome: 'Atacar', desc: 'Avança e enfrenta tudo no caminho.' }, { k: 's', tipo: 'para', nome: 'Parar', desc: 'Interrompe a ordem atual.' }, { k: 'h', tipo: 'guarda', nome: 'Guardar', desc: 'Fica no lugar e só ataca quem chegar perto.' }); return r;
}
function aciona(b) {
  const ids = meus().map(u => u.id);
  if (b.tipo === 'treina') { if (sim.ordem({ k: 'treina', t: b.t, ids })) som('sel'); } else if (b.tipo === 'compra') sim.ordem({ k: 'compra', t: b.t }); else if (b.tipo === 'poe') { if (sim.seiva < b.custo[0] || sim.madeira < b.custo[1]) { aviso(sim.seiva < b.custo[0] ? 'Falta seiva' : 'Falta madeira'); som('nao'); } else modo = { k: 'poe', t: b.t }; }
  else if (b.tipo === 'magia') { const h = sim.pega(sim.heroi); if (M[b.m].mira && h && h.nivel >= b.nivel && h.esp[b.m] <= 0 && h.mana >= b.mana) modo = { k: 'magia', m: b.m }; else sim.ordem({ k: 'magia', m: b.m, x: 0, z: 0 }); } else if (b.tipo === 'ataca') modo = { k: 'ataca' }; else { sim.ordem({ k: b.tipo, ids }); som('ordem'); }
  painel(true);
}
const barra = (c, id) => `<span class="barra ${c}"><i data-b="${id}"></i></span>`;
function painel(forca) {
  sel = sel.filter(i => sim.pega(i)); const v = vivos(), p = v[0], k = [sel.join(), modo && modo.k + (modo.t || modo.m || ''), p?.fila?.join(), p && T[p.t].pred && p.prog < 1, p?.nivel].join('|');
  if (forca || k !== chaveP) {
    chaveP = k; botoes = lista(); $('dica')?.remove();
    $('cmd').innerHTML = botoes.map((b, i) => `<button data-i="${i}" aria-label="${b.nome}" class="${modo && (modo.k === b.tipo && (modo.t || modo.m) === (b.t || b.m)) ? 'on' : ''}">${b.t ? `<img src="${foto[b.t]}" alt="">` : `<svg viewBox="0 0 40 40">${ICO[b.m || b.tipo]}</svg>`}<kbd>${b.k.toUpperCase()}</kbd><em>${b.curto || b.nome}</em><u></u></button>`).join('');
    const d = p && T[p.t];
    $('info').innerHTML = modo ? `<div><h2>${{ item: 'Soltar onde?', poe: 'Escolha o lugar', ataca: 'Atacar onde?', magia: modo.m === 'queimada' ? 'Queimar onde?' : 'Para que lado?' }[modo.k]}</h2><p>${grosso ? 'Toque no mapa.' : 'Clique no mapa. Botão direito cancela.'}</p>${grosso ? '<button data-x="1">Cancelar</button>' : ''}</div>` : !p ? `<div><h2>Nada selecionado</h2><p>${grosso ? 'Toque em uma unidade ou construção sua.' : 'Clique em uma unidade ou arraste uma caixa.'}</p></div>`
      : v.length > 1 ? `<div class="grupo">${v.slice(0, 40).map(e => `<button data-s="${e.id}" aria-label="${T[e.t].nome}"><img src="${foto[e.t]}" alt="">${barra('', 'h' + e.id)}</button>`).join('')}</div>`
      : `<img src="${foto[p.t]}" alt=""><div style="flex:1"><h2>${d.nome}${p.nivel ? ', nível ' + p.nivel : ''}</h2>${d.no ? '' : barra('', 'h' + p.id)}${d.heroi ? barra('mana', 'm') + barra('xp', 'x') : ''}<p data-n></p>${d.pred && p.prog < 1 ? barra('obra', 'o') : p.fila?.length && p.time === 0 ? `<div class="fila">${p.fila.map((f, i) => `<button data-f="${i}" title="Cancelar" aria-label="Cancelar ${T[f].nome}"><img src="${foto[f]}" alt=""></button>`).join('')}</div>${barra('obra', 'f')}` : `<p class="desc">${d.base && p.time === 1 ? 'O coração inimigo. Destrua para vencer.' : d.desc}</p>`}</div>`;
  }
  const L = (i, q) => { const b = $('info').querySelector(`[data-b="${i}"]`); if (b) b.style.width = Math.max(0, Math.min(1, q)) * 100 + '%'; }; for (const e of v) L('h' + e.id, e.hp / e.max);
  if (p) { L('m', p.mana / p.manaMax); L('x', p.nivel >= NIVEL_MAX ? 1 : p.xp / xpNivel(p.nivel)); L('o', p.prog); L('f', p.tp); const d = T[p.t], n = $('info').querySelector('[data-n]'), tx = d.no ? `Restam ${p.qtd} de ${d.no}` : `Vida ${Math.ceil(p.hp)}/${p.max}` + (p.mana != null ? `, mana ${p.mana | 0}` : '') + (d.dano ? `, dano ${d.dano + (p.bonus || 0) + sim.soma(p, 'dano')}` : '') + (p.vida != null ? `, apaga em ${Math.ceil(p.vida)} s` : '') + (p.carga ? `, leva ${p.carga} de ${p.ult}` : ''); if (n && n.textContent !== tx) n.textContent = tx; }
  const h = sim.pega(sim.heroi); [...$('cmd').children].forEach((el, i) => { const b = botoes[i]; let nao = false, f = 0; if (b.custo) nao = sim.seiva < b.custo[0] || sim.madeira < b.custo[1]; if (b.m && h) { f = h.esp[b.m] / M[b.m].espera; nao = h.mana < b.mana || h.nivel < b.nivel; } el.classList.toggle('nao', nao); el.lastChild.style.height = f * 100 + '%'; });
  $('r-seiva').textContent = sim.seiva; $('r-madeira').textContent = sim.madeira; const q = sim.pop(); $('r-pop').textContent = q.usa + '/' + q.teto; const s = sim.briga ? sim.tick * DT | 0 : Math.max(0, Math.ceil(sim.tOnda)); $('r-onda').textContent = (sim.briga ? '' : `Onda ${sim.onda + 1} em `) + `${s / 60 | 0}:${String(s % 60).padStart(2, '0')}`; $('r-onda').classList.toggle('perto', !sim.briga && s <= 15);
  mochila(); const ob = conta(e => T[e.t].obreiro && e.o.k === 'livre'); $('b-obreiro').hidden = !ob; $('b-obreiro').textContent = ob + (ob > 1 ? ' parados' : ' parado');
  const hk = h ? 'v' : Math.ceil(sim.revive); if ($('b-heroi').dataset.k !== '' + hk) { $('b-heroi').dataset.k = hk; $('b-heroi').innerHTML = `<img src="${foto[F().heroi]}" alt="${nomeH()}">${h ? '' : `<b>${hk}</b>`}`; }
  let m = 0; while (feitas[m] || METAS[m][0]()) { feitas[m] = 1; m++; } const tx = METAS[m][1](); if ($('meta').dataset.t !== tx) { $('meta').dataset.t = tx; $('meta').innerHTML = tx; }
}
$('cmd').addEventListener('click', e => { const b = e.target.closest('button'); if (b && !pausado) aciona(botoes[b.dataset.i]); });
const dica = b => { $('dica')?.remove(); if (!b || grosso) return; const d = document.createElement('div'); d.id = 'dica'; d.innerHTML = `<b>${b.nome}</b>${b.desc}<br><span>${[b.custo?.[0] && b.custo[0] + ' seiva', b.custo?.[1] && b.custo[1] + ' madeira', b.pop && b.pop + ' de população', b.mana && b.mana + ' de mana', b.nivel > 1 && 'nível ' + b.nivel].filter(Boolean).join(', ')}</span>`; document.body.append(d); };
$('cmd').addEventListener('pointerover', e => dica(botoes[e.target.closest('button')?.dataset.i]));
// ---------- Mochila do herói ----------
let largando = false, chaveI = '';
const doHeroi = () => sim.pega(sim.heroi)?.itens || sim.morto?.itens || [];
function usaItem(i) { const it = doHeroi()[i]; if (!it) { largando = false; return mochila(); } if (largando) { largando = false; sim.ordem({ k: 'larga', i }); som('ordem'); } else if (ITENS[it.t].mira && sim.pega(sim.heroi)) modo = { k: 'item', i, t: it.t }; else sim.ordem({ k: 'item', i }); painel(true); }
function mochila() {
  const l = doHeroi(), k = l.map(i => i.t).join() + largando; if (k !== chaveI) { chaveI = k; $('dica')?.remove(); $('itens').innerHTML = Array.from({ length: MOCHILA }, (_, i) => l[i] ? `<button data-i="${i}" class="${largando ? 'larga' : ''}" aria-label="${largando ? 'Largar ' : ''}${ITENS[l[i].t].nome}"><img src="${foto[l[i].t]}" alt=""><kbd>${'ZXCV'[i]}</kbd><u></u></button>` : '<span></span>').join('') + (l.length ? `<button data-l="1" aria-pressed="${largando}">${largando ? 'Cancelar' : 'Largar'}</button>` : ''); }
  l.forEach((it, i) => { const u = $('itens').children[i]?.querySelector('u'); if (u) u.style.height = (it.esp > 0 ? it.esp / ITENS[it.t].espera * 100 : 0) + '%'; });
}
$('itens').addEventListener('click', e => { const b = e.target.closest('button'); if (!b || pausado) return; if (b.dataset.l) { largando = !largando; mochila(); } else usaItem(+b.dataset.i); });
$('itens').addEventListener('pointerover', e => { const i = e.target.closest('button')?.dataset.i; dica(i != null && doHeroi()[i] ? ITENS[doHeroi()[i].t] : null); }); $('itens').addEventListener('pointerleave', () => dica());
$('cmd').addEventListener('pointerleave', () => $('dica')?.remove());
$('info').addEventListener('click', e => { const b = e.target.closest('button'); if (!b || pausado) return; if (b.dataset.x) { modo = null; painel(true); } if (b.dataset.s) escolhe([+b.dataset.s]); if (b.dataset.f) { sim.ordem({ k: 'cancela', ids: [sel[0]], i: +b.dataset.f }); painel(true); } });
$('b-obreiro').onclick = obreiroParado; $('b-heroi').onclick = () => { const h = sim.pega(sim.heroi); if (h) { escolhe([h.id]); vaiPara(h); } }; $('b-tropa').onclick = () => escolhe(sim.ents.filter(e => e.time === 0 && T[e.t].vel && !T[e.t].obreiro).map(e => e.id));
const txSom = () => $('b-som').textContent = mudo ? 'Sem som' : 'Som'; $('b-som').onclick = () => { mudo = !mudo; txSom(); try { localStorage.setItem('mata-mudo', mudo ? '1' : '0'); } catch {} }; txSom();
$('b-pausa').onclick = () => pausa(!pausado); function pausa(v) { if (!jogando || sim.fim) return; pausado = v; $('b-pausa').textContent = v ? 'Voltar' : 'Pausar'; if (v) aviso('Pausado', 1e8); else aviso('', 1); if (v) guarda(); }
document.addEventListener('visibilitychange', () => document.hidden && pausa(true));

// ---------- Minimapa ----------
const mini = $('mini'), mc = mini.getContext('2d'), fundo = document.createElement('canvas'), fc = fundo.getContext('2d'); fundo.width = fundo.height = N;
{ const d = fc.createImageData(N, N), c = [[106, 158, 74], [42, 150, 150], [40, 98, 58]]; terreno.forEach((t, i) => d.data.set([...c[(i % N < 2 || i < N * 2 || i % N > N - 3 || i > N * (N - 2)) && t === 1 ? 2 : t], 255], i * 4)); fc.putImageData(d, 0, 0); }
const nevC = document.createElement('canvas'), nc = nevC.getContext('2d'); nevC.width = nevC.height = N; const nd = nc.createImageData(N, N);
function minimapa() {
  const k = 2; mc.imageSmoothingEnabled = false; mc.drawImage(fundo, 0, 0, 192, 192); for (let i = 0; i < N * N; i++) { nd.data[i * 4] = 12; nd.data[i * 4 + 1] = nd.data[i * 4 + 2] = 38; nd.data[i * 4 + 3] = sim.vis[i] ? 0 : sim.visto[i] ? 120 : 255; } nc.putImageData(nd, 0, 0); mc.drawImage(nevC, 0, 0, 192, 192);
  for (const e of sim.ents) { if (!cena.visivel(sim, e)) continue; const d = T[e.t], s = d.pred ? d.r * 3.4 : d.no ? 5 : d.heroi ? 8 : 5; mc.fillStyle = d.no === 'seiva' ? '#ffe08a' : d.no ? '#d9a066' : ['#fff', '#ff4a2e', '#ffa53a'][e.time]; if (d.heroi) mc.fillStyle = '#ffc83a'; mc.fillRect(e.x * k - s / 2, e.z * k - s / 2, s, s); }
  const B = sim.fac === 'mata' ? FENDA : BASE; if (!sim.visto[B.z * N + B.x]) { mc.strokeStyle = '#ff4a2e'; mc.lineWidth = 2; mc.beginPath(); mc.arc(B.x * k, B.z * k, 7, 0, 7); mc.stroke(); }
  for (const c of sim.chao) if (sim.vis[Math.floor(c.z) * N + Math.floor(c.x)]) { mc.fillStyle = '#ffe08a'; mc.beginPath(); mc.arc(c.x * k, c.z * k, 4, 0, 7); mc.fill(); }
  if (ping && ping.t > 0) { mc.strokeStyle = '#ff4a2e'; mc.lineWidth = 3; mc.beginPath(); mc.arc(ping.x * k, ping.z * k, 5 + (ping.t * 14 % 14), 0, 7); mc.stroke(); ping.t -= .15; }
  mc.strokeStyle = '#fff'; mc.lineWidth = 1.5; mc.beginPath(); [[0, 0], [cena.w, 0], [cena.w, cena.h], [0, cena.h]].forEach(([x, y]) => { const p = cena.chao(x, y + cena.oy); mc.lineTo(p.x * k, p.z * k); }); mc.closePath(); mc.stroke();
}
let mArr = false; const mPos = e => { const r = mini.getBoundingClientRect(); return { x: Math.max(1, Math.min(N - 1, (e.clientX - r.left) / r.width * N)), z: Math.max(1, Math.min(N - 1, (e.clientY - r.top) / r.height * N)) }; };
mini.addEventListener('contextmenu', e => e.preventDefault()); mini.addEventListener('pointerdown', e => { const p = mPos(e); if (e.button === 2) { sim.ordem({ k: 'move', ids: meus().map(u => u.id), ...p }); som('ordem'); } else if (modo?.k === 'ataca') usaModo(p); else { mArr = true; try { mini.setPointerCapture(e.pointerId); } catch {} vaiPara(p); } }); mini.addEventListener('pointermove', e => mArr && vaiPara(mPos(e))); for (const k of ['pointerup', 'pointercancel']) mini.addEventListener(k, () => mArr = false);

// ---------- Barras de vida e textos ----------
const so = $('sobre'), sc = so.getContext('2d'); let dpr = 1;
function sobre(a, dt) {
  sc.setTransform(dpr, 0, 0, dpr, 0, 0); sc.clearRect(0, 0, innerWidth, innerHeight); if (!jogando) return;
  for (const e of sim.ents) { const d = T[e.t]; if (d.no || !cena.visivel(sim, e) || (e.hp >= e.max && !sel.includes(e.id) && !d.heroi)) continue; const p = cena.pos(e, a), q = cena.naTela(p.x, d.h + .35, p.z), w = d.pred ? 64 : d.heroi ? 46 : 28; if (q.x < -50 || q.x > cena.w + 50 || q.y < cena.oy) continue; sc.fillStyle = '#07201d'; sc.fillRect(q.x - w / 2 - 1, q.y - 1, w + 2, d.heroi ? 10 : 6); sc.fillStyle = e.time === 0 ? '#7ddc5e' : e.time === 1 ? '#ff5136' : '#ffa53a'; sc.fillRect(q.x - w / 2, q.y, w * Math.max(0, e.hp / e.max), 4); if (d.heroi) { sc.fillStyle = '#5fc9d8'; sc.fillRect(q.x - w / 2, q.y + 5, w * e.mana / e.manaMax, 3); } }
  sc.textAlign = 'center'; sc.font = '800 15px Figtree, sans-serif'; sc.lineWidth = 3; sc.strokeStyle = '#0c2626'; textos = textos.filter(t => { t.t -= dt; const q = cena.naTela(t.x, 1.6 + (1.1 - t.t) * 1.2, t.z); sc.globalAlpha = Math.min(1, Math.max(0, t.t * 2)); sc.strokeText(t.txt, q.x, q.y); sc.fillStyle = t.cor; sc.fillText(t.txt, q.x, q.y); return t.t > 0; }); sc.globalAlpha = 1;
}
function eventos() {
  for (const e of sim.eventos) {
    const v = e.x == null || sim.vis[Math.floor(e.z) * N + Math.floor(e.x)]; if (v) cena.evento(e); const perto = e.x == null || Math.hypot(e.x - cena.alvo.x, e.z - cena.alvo.z) < 24;
    if (e.k === 'aviso') { aviso(e.txt); som('nao'); } if (e.k === 'texto' && v) textos.push({ ...e, t: 1.1 }); if (e.k === 'golpe' && !e.colhe) { const u = sim.pega(e.id); if (u && sim.vis[Math.floor(u.z) * N + Math.floor(u.x)] && Math.hypot(u.x - cena.alvo.x, u.z - cena.alvo.z) < 20) som(e.longe ? 'tiro' : 'golpe'); }
    if (e.k === 'dano' && e.time === 0 && !perto && performance.now() - alertaT > 9000) { alertaT = performance.now(); ping = { x: e.x, z: e.z, t: 5 }; aviso('Estamos sendo atacados!'); som('onda'); }
    if (e.k === 'onda') { aviso(`Onda ${e.n}: ${e.q} invasores a caminho`, 3200); som('onda'); } if (e.time === 1 && ['pronto', 'nasce', 'nivel', 'volta', 'pegou', 'item'].includes(e.k)) continue; if (e.k === 'pegou') { aviso(ITENS[e.t].nome + ': ' + ITENS[e.t].desc, 2600); som('pronto'); } if (e.k === 'achado' && v) aviso('Um item caiu no chão. Leve o herói até ele.', 2600); if (e.k === 'item') { som({ foguete: 'cai', berrante: 'onda' }[e.t] || 'folego'); if (e.t === 'muiraquita') aviso('O muiraquitã quebrou e salvou ' + nomeH()); } if (e.k === 'pronto') { aviso('Pronto: ' + T[e.t].nome, 1500); som('pronto'); } if (e.k === 'nasce') som('sel'); if (e.k === 'nivel') { aviso(nomeH() + ' no nível ' + e.n + (e.n === 3 ? `: ${M[T[F().heroi].magias[2]].nome} liberado` : '')); som('nivel'); } if (e.k === 'magia' && v) som(e.m); if (e.k === 'furia') { aviso('A base inimiga reage!'); som('onda'); }
    if (e.k === 'morre' && T[e.t].heroi) { aviso(e.time ? 'Herói rival derrotado: ' + T[e.t].nome : `${nomeH()} caiu e volta na base em ${Math.ceil(sim.revive)} s`, 3500); som('cai'); } if (e.k === 'morre' && T[e.t].pred && v) som('cai'); if (e.k === 'volta') { aviso(nomeH() + ' voltou'); som('nivel'); }
    if (e.k === 'fim') setTimeout(() => fim(e.v), 1800);
  } sim.eventos.length = 0;
}

// ---------- Partida ----------
const guarda = () => { try { if (jogando && !sim.fim) localStorage.setItem(CHAVE, JSON.stringify({ s: sim.salva(), feitas })); } catch {} }, esquece = () => { try { localStorage.removeItem(CHAVE); } catch {} };
function mostra(j) { jogando = j; document.body.classList.toggle('jogo', j); $('abre').hidden = j; for (const i of ['topo', 'painel', 'meta', 'b-heroi', 'b-tropa', 'itens']) $(i).hidden = !j; mede(); }
const qualModo = () => document.querySelector('[name=modo]:checked').value, faccao = () => document.querySelector('[name=fac]:checked').value, veste = () => document.body.dataset.fac = sim.fac;
const LEMA = { mata: 'A cinza abriu uma fenda do outro lado do rio. Junte seiva, desperte os guardiões e leve o Curupira até lá.', cinza: 'A mata quer apagar a sua fenda. Acenda os fornos, espalhe fagulhas e leve a Cabra-cabriola até a árvore-mãe.' };
for (const f in FAC) { document.querySelector(`#f-${f} img`).src = foto[FAC[f].heroi]; }
$('fac').addEventListener('change', () => { sim = new Sim('normal', null, faccao()); cena.limpa(); veste(); $('titulo').textContent = 'Mata encantada'; $('lema').textContent = LEMA[sim.fac]; });
function comeca(salvo) {
  const dif = document.querySelector('[name=dif]:checked').value; sim = new Sim(dif, salvo?.s, faccao(), qualModo()); veste(); feitas = salvo?.feitas || {}; cena.limpa(); sel = sim.heroi ? [sim.heroi] : []; modo = null; textos = []; acum = 0; pausado = false; $('b-pausa').textContent = 'Pausar'; cena.zoom = innerWidth < 760 ? 36 : 32; const h = sim.pega(sim.heroi); vaiPara(h ? { x: h.x + (sim.fac === 'mata' ? -2 : 2), z: h.z + (sim.fac === 'mata' ? 4 : -1) } : sim.base(0)); mostra(true); painel(true);
}
const liga = () => { try { ac ??= new AudioContext(); ac.resume(); } catch {} };
$('jogar').onclick = () => { liga(); comeca(); aviso(sim.briga ? `Destrua a base da ${FAC[F().rival].nome} antes que ela destrua a sua` : 'A primeira onda chega em ' + sim.tOnda + ' segundos', 3500); }; let salvo = null; $('continuar').onclick = () => { liga(); comeca(salvo); };
function fim(v) { const m = sim.tick * DT / 60 | 0; $('titulo').textContent = (v > 0) === (sim.fac === 'mata') ? 'A mata respira' : 'A mata virou cinza'; $('lema').textContent = `${v > 0 ? 'Vitória! Você derrubou a base inimiga' : 'Derrota. A sua base caiu'} em ${m} min${sim.briga ? '' : `, na onda ${sim.onda}`}, com ${sim.abates} inimigos derrotados.`; $('jogar').textContent = 'Jogar de novo'; $('continuar').hidden = true; $('dica')?.remove(); esquece(); mostra(false); }
const mede = () => { const w = innerWidth, h = innerHeight; const r = tela.getBoundingClientRect(); cena.tamanho(r.width, r.height, r.top); dpr = Math.min(devicePixelRatio, 2); so.width = w * dpr; so.height = h * dpr; }; const ro = new ResizeObserver(mede); ro.observe(tela); addEventListener('resize', mede); mede();
// ---------- Gráficos ----------
let graf = 'auto', nivelAuto = grosso ? 1 : 2, tG = 0, nG = 0; try { graf = localStorage.getItem('mata-graficos') || 'auto'; } catch {}
const aplicaG = () => cena.qualidade(graf === 'alto' ? 2 : graf === 'leve' ? 0 : nivelAuto); { const r = document.querySelector(`[name=graf][value=${graf}]`); if (r) r.checked = true; else graf = 'auto'; } aplicaG();
$('graf').addEventListener('change', e => { graf = e.target.value; aplicaG(); try { localStorage.setItem('mata-graficos', graf); } catch {} });
const ajustaG = dt => { if (graf !== 'auto' || document.hidden || !nivelAuto) return; tG += dt; nG++; if (tG > 4) { if (nG / tG < 28) { nivelAuto--; aplicaG(); } tG = nG = 0; } }; // baixa a qualidade se faltar fôlego
for (const [k, t] of [['--pincel', TEX.pincel], ['--folha', TEX.folha]]) document.documentElement.style.setProperty(k, `url(${t.image.toDataURL('image/jpeg', .7)})`);
let antes = performance.now(), tHud = 0, tSalva = 0;
function quadro(t) {
  requestAnimationFrame(quadro); const dt = Math.min(.1, (t - antes) / 1000); antes = t; ajustaG(dt);
  if (jogando && !pausado) {
    acum += dt; let n = 0; while (acum >= DT && n++ < 4) { sim.passo(); acum -= DT; } if (acum > DT) acum = 0; eventos(); const v = cena.zoom * .95 * dt; let dx = tecla.has('arrowright') - tecla.has('arrowleft'), dz = tecla.has('arrowdown') - tecla.has('arrowup');
    if (rato.dentro && !arrasto && !grosso) { if (rato.x < 10) dx = -1; if (rato.x > innerWidth - 10) dx = 1; if (rato.y < 6) dz = -1; if (rato.y > innerHeight - 6) dz = 1; } if (dx || dz) { cena.alvo.x += dx * v; cena.alvo.z += dz * v; prende(); }
    if ((tHud += dt) > .12) { tHud = 0; painel(); minimapa(); } if ((tSalva += dt) > 8) { tSalva = 0; guarda(); }
  } else if (!jogando) { const B = sim.fac === 'mata' ? BASE : FENDA; cena.alvo.x = B.x - (innerWidth > 760 ? (sim.fac === 'mata' ? 3 : 6) : 0) + Math.sin(t / 9000) * 2; cena.alvo.z = B.z + 1; cena.zoom = 25; if (!sim.fim) { acum += dt; while (acum >= DT) { if (sim.tick < 1500) sim.passo(); acum -= DT; } sim.eventos.length = 0; } }
  const a = Math.min(1, acum / DT); let f = null; if (modo?.k === 'poe' && rato.x >= 0) { const p = seguro(rato.x, rato.y); f = { t: modo.t, x: Math.round(p.x), z: Math.round(p.z) }; f.ok = sim.cabe(f.t, f.x, f.z); }
  tela.style.cursor = modo ? 'crosshair' : 'default'; cena.desenha(sim, dt, a, jogando ? sel : [], f); sobre(a, dt);
}
sim = new Sim('normal'); try { salvo = JSON.parse(localStorage.getItem(CHAVE)); $('continuar').hidden = !salvo; } catch {}
const inicia = d => { $('jogar').disabled = false; $('jogar').textContent = 'Jogar'; if (d?.s) { try { comeca(d); pausa(true); } catch { mostra(false); } } requestAnimationFrame(quadro); };
const quente = window.claude?.hot; quente?.snapshot?.(() => jogando && !sim.fim ? { s: sim.salva(), feitas } : {}); quente?.ready ? quente.ready(inicia) : inicia(quente?.data);
if (location.hostname === '127.0.0.1') window.jogo = { get sim() { return sim; }, cena, escolhe, get sel() { return sel; } }; // só para os testes locais
