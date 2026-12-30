// Desenha a simulação em 3D. Só lê o estado, nunca altera.
import * as THREE from 'three';
import { T } from './dados.js';
import { N, arvores, rio, LARG, trilha, ruido, PONTES, ponte, BASE, FENDA, sorte } from './mapa.js';
import { MODELOS, ARVORES, TUFO, PEDRA, junta } from './modelos.js';
const V = new THREE.Vector3(), Q = new THREE.Quaternion(), M4 = new THREE.Matrix4(), UP = new THREE.Vector3(0, 1, 0), S3 = new THREE.Vector3();
const geos = {}; const geoDe = t => geos[t] ??= (m => ({ corpo: junta(m.corpo), perna: m.perna && junta(m.perna[0]), braco: m.braco && junta(m.braco[0]), gira: m.gira && junta(m.gira[0]) }))(MODELOS[t]);
export function monta(t, mat) {
  const m = MODELOS[t], g = geoDe(t), o = new THREE.Group(), add = (geo, x, y, z) => { const k = new THREE.Mesh(geo, mat); k.position.set(x, y, z); k.castShadow = k.receiveShadow = true; o.add(k); return k; };
  o.userData = { corpo: add(g.corpo, 0, 0, 0), pernas: [], braco: null };
  if (m.perna) { const [, x, y, z] = m.perna; for (const [a, b] of m.q ? [[-1, 1], [1, 1], [-1, -1], [1, -1]] : [[-1, 0], [1, 0]]) o.userData.pernas.push(add(g.perna, a * x, y, b * (z || 0))); }
  if (m.braco) o.userData.braco = add(g.braco, m.braco[1], m.braco[2], 0); if (m.gira) o.userData.gira = add(g.gira, 0, m.gira[1], 0);
  return o;
}
export function retratos() { // fotografa cada modelo para usar nos botões
  const r = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }), s = new THREE.Scene(), c = new THREE.PerspectiveCamera(28, 1, .1, 100), mat = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }), out = {}; r.setSize(128, 128, false);
  s.add(new THREE.HemisphereLight('#dff5ea', '#4a5a3a', 2)); const l = new THREE.DirectionalLight('#ffe6bd', 2.6); l.position.set(-3, 5, 5); s.add(l);
  for (const t in MODELOS) { const o = monta(t, mat); o.rotation.y = .45; s.add(o); const u = T[t].vel, h = T[t].h * (u ? .72 : .5), d = u ? 1.1 + T[t].r * 1.9 : Math.max(T[t].h, T[t].r * 2) * 2.3; c.position.set(0, h + d * .3, d * (u ? 1.7 : 1)); c.lookAt(0, h, 0); r.render(s, c); out[t] = r.domElement.toDataURL(); s.remove(o); }
  r.dispose(); r.forceContextLoss(); return out;
}
export class Cena {
  constructor(tela) {
    this.r = new THREE.WebGLRenderer({ canvas: tela, antialias: true, powerPreference: 'high-performance' }); this.r.setPixelRatio(Math.min(devicePixelRatio, 1.75)); this.r.shadowMap.enabled = true;
    this.s = new THREE.Scene(); this.s.background = new THREE.Color('#0c2626'); this.cam = new THREE.PerspectiveCamera(38, 1, 1, 200);
    this.alvo = { x: BASE.x + 3, z: BASE.z - 2 }; this.zoom = 32; this.objs = new Map(); this.tremor = 0; this.t = 0;
    this.nev = new Uint8Array(N * N); this.nevF = new Float32Array(N * N); this.tex = new THREE.DataTexture(this.nev, N, N, THREE.RedFormat); this.tex.magFilter = this.tex.minFilter = THREE.LinearFilter; this.tex.unpackAlignment = 1;
    this.u = { nevT: { value: this.tex }, tempo: { value: 0 } };
    this.mat = this.nevoa(new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }));
    this.s.add(new THREE.HemisphereLight('#c9efe4', '#41563a', 1.7)); this.sol = new THREE.DirectionalLight('#ffdfaa', 2.7); this.sol.castShadow = true; this.sol.shadow.mapSize.set(2048, 2048); Object.assign(this.sol.shadow.camera, { left: -34, right: 34, top: 34, bottom: -34, near: 1, far: 120 }); this.sol.shadow.bias = -.0006; this.sol.shadow.normalBias = .05; this.s.add(this.sol, this.sol.target);
    this.mundo(); this.efeitos();
  }
  nevoa(mat, agua) {
    mat.onBeforeCompile = s => {
      Object.assign(s.uniforms, this.u);
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vN;').replace('#include <project_vertex>', '#include <project_vertex>\nvec4 nw=vec4(transformed,1.);\n#ifdef USE_INSTANCING\nnw=instanceMatrix*nw;\n#endif\nvN=(modelMatrix*nw).xz;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vN;uniform sampler2D nevT;uniform float tempo;')
        .replace('#include <dithering_fragment>', (agua ? 'float o=sin(vN.x*1.7+tempo*1.1+sin(vN.y*1.3+tempo))*sin(vN.y*2.1-tempo*.9+sin(vN.x*.9));gl_FragColor.rgb+=smoothstep(.72,.95,o)*.22;' : '') + 'float nv=texture2D(nevT,vN/' + N + '.).r;vec3 lem=mix(vec3(dot(gl_FragColor.rgb,vec3(.3,.5,.2))),gl_FragColor.rgb,.55)*vec3(.42,.52,.56);gl_FragColor.rgb=mix(mix(vec3(.047,.149,.149),lem,smoothstep(.0,.5,nv)),gl_FragColor.rgb,smoothstep(.5,1.,nv));');
    }; mat.customProgramCacheKey = () => agua ? 'agua' : 'chao'; return mat;
  }
  mundo() {
    const L = 132, g = new THREE.PlaneGeometry(L, L, L * 1.5, L * 1.5).rotateX(-Math.PI / 2).translate(N / 2, 0, N / 2).toNonIndexed(), p = g.attributes.position, cor = new Float32Array(p.count * 3), C = new THREE.Color(), D = new THREE.Color();
    const alt = (x, z) => { const d = Math.abs(rio(x, z)); return -1.1 * THREE.MathUtils.smoothstep(LARG + .5 - d, 0, 1.6); }; for (let i = 0; i < p.count; i++) p.setY(i, alt(p.getX(i), p.getZ(i)));
    for (let i = 0; i < p.count; i += 3) {
      const x = (p.getX(i) + p.getX(i + 1) + p.getX(i + 2)) / 3, z = (p.getZ(i) + p.getZ(i + 1) + p.getZ(i + 2)) / 3, n = ruido(x * .3, z * .3), n2 = ruido(x * 1.7 + 9, z * 1.7);
      C.set('#5d9a43').lerp(D.set('#3f8347'), n).lerp(D.set('#8db04c'), n2 * n2 * .28);
      const tr = Math.min(trilha(x, z), Math.hypot(x - BASE.x, z - BASE.z) - 5) + n2 * 1.6; if (tr < 2.2) C.lerp(D.set('#b98d57'), THREE.MathUtils.clamp((2.6 - tr) * .7, 0, .8));
      const ci = Math.hypot(x - FENDA.x, z - FENDA.z) + n * 7; if (ci < 17) C.lerp(D.set('#4a4149'), THREE.MathUtils.clamp((17 - ci) / 6, 0, .92));
      const d = Math.abs(rio(x, z)); if (d < LARG + 1) C.lerp(D.set('#c9b479'), THREE.MathUtils.clamp((LARG + 1.1 - d) * .9, 0, .9)); C.multiplyScalar(.95 + n2 * .1); for (let j = 0; j < 3; j++) C.toArray(cor, (i + j) * 3);
    }
    g.setAttribute('color', new THREE.BufferAttribute(cor, 3)); g.computeVertexNormals(); const chao = new THREE.Mesh(g, this.mat); chao.receiveShadow = true; this.s.add(chao);
    const ag = new THREE.Mesh(new THREE.PlaneGeometry(L, L).rotateX(-Math.PI / 2).translate(N / 2, -.38, N / 2), this.nevoa(new THREE.MeshLambertMaterial({ color: '#2aa6a4', transparent: true, opacity: .86 }), true)); ag.receiveShadow = true; this.s.add(ag);
    const por = (geo, lista, sombra = true) => { const m = new THREE.InstancedMesh(junta(geo), this.mat, lista.length); lista.forEach((a, i) => m.setMatrixAt(i, M4.compose(V.set(a.x, a.y || 0, a.z), Q.setFromAxisAngle(UP, a.g), S3.setScalar(a.e)))); m.castShadow = sombra; m.receiveShadow = true; m.frustumCulled = false; this.s.add(m); };
    const fora = [], r = sorte(3); for (let i = 0; i < 420; i++) { const x = r() * 128 - 16, z = r() * 128 - 16; if ((x < 0 || z < 0 || x > N || z > N) && Math.abs(rio(x, z)) > LARG + 1.5) fora.push({ x, z, e: .9 + r() * .6, g: r() * 6, t: r() }); }
    const todas = [...arvores, ...fora]; por(ARVORES[0], todas.filter(a => a.t < .66)); por(ARVORES[1], todas.filter(a => a.t >= .66 && a.t < .92)); por(ARVORES[2], todas.filter(a => a.t >= .92));
    const tu = [], pe = []; for (let i = 0; i < 2600; i++) { const x = r() * N, z = r() * N; if (Math.abs(rio(x, z)) < LARG + 1 || trilha(x, z) < 1.5 || Math.hypot(x - FENDA.x, z - FENDA.z) < 13) continue; (r() < .93 ? tu : pe).push({ x, z, e: .7 + r() * .9, g: r() * 6 }); } por(TUFO, tu, false); por(PEDRA, pe);
    for (const s of PONTES) { const c = ponte(s), ps = []; for (let i = -9; i <= 9; i++) ps.push({ x: 0, i }); const tab = ps.map(({ i }) => ({ g: 'b', i })); const o = new THREE.Group(); const cx = new THREE.BoxGeometry(5, .16, .42), geo = junta([...tab.map(({ i }) => ({ g: cx.toNonIndexed(), c: i % 2 ? '#a5744a' : '#8f6038', e: [1, 1, 1], p: [(i * 37 % 5) * .04, -.06, i * .47], r: [0, (i * 13 % 7) * .01, 0] })), ...[-2.5, 2.5].flatMap(x => [-4, -1.4, 1.4, 4].map(z => ({ g: cx.toNonIndexed(), c: '#5b3420', e: [.05, 7, .6], p: [x, .3, z], r: [0, 0, 0] }))), ...[-2.5, 2.5].map(x => ({ g: cx.toNonIndexed(), c: '#d9b878', e: [.02, .7, 19.5], p: [x, .72, 0], r: [0, 0, 0] }))]); const m = new THREE.Mesh(geo, this.mat); m.castShadow = m.receiveShadow = true; o.add(m); o.position.set(c.x, 0, c.z); o.rotation.y = 3 * Math.PI / 4; this.s.add(o); }
  }
  efeitos() {
    const cor = (c, o = 1) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: o, depthWrite: false, side: THREE.DoubleSide });
    this.aneis = []; this.gA = new THREE.RingGeometry(.86, 1, 28).rotateX(-Math.PI / 2); this.mA = { 0: cor('#fff3b0', .95), 1: cor('#ff5136', .95), 2: cor('#ffa53a', .95), '-1': cor('#ffffff', .7) };
    this.ondasR = []; this.fant = null; this.mF = [new THREE.MeshLambertMaterial({ color: '#ff6a55', transparent: true, opacity: .6 }), new THREE.MeshLambertMaterial({ color: '#b8ffb0', transparent: true, opacity: .6 })];
    this.NP = 420; this.par = []; this.mP = new THREE.InstancedMesh(new THREE.OctahedronGeometry(.13), new THREE.MeshBasicMaterial(), this.NP); this.mP.setColorAt(0, new THREE.Color()); this.mP.frustumCulled = false; this.s.add(this.mP);
    this.mT = new THREE.InstancedMesh(new THREE.OctahedronGeometry(.17), new THREE.MeshBasicMaterial(), 80); this.mT.setColorAt(0, new THREE.Color()); this.mT.frustumCulled = false; this.s.add(this.mT);
    this.band = new THREE.Group(); for (let i = 0; i < 6; i++) { const m = monta('caititu', this.mat); m.position.set((i % 3 - 1) * 1.2, 0, -(i / 3 | 0) * 1.7 - (i % 2) * .6); m.scale.setScalar(1.2); this.band.add(m); } this.band.visible = false; this.s.add(this.band);
  }
  po(x, y, z, cor, n = 8, f = 3) { for (let i = 0; i < n && this.par.length < this.NP; i++) { const a = Math.random() * 6.3, v = Math.random() * f; this.par.push({ x, y, z, vx: Math.cos(a) * v, vz: Math.sin(a) * v, vy: 1.5 + Math.random() * f, t: .5 + Math.random() * .5, c: Array.isArray(cor) ? cor[i % cor.length] : cor }); } }
  onda(x, z, r, cor, dur = .6) { const m = new THREE.Mesh(this.gA, new THREE.MeshBasicMaterial({ color: cor, transparent: true, depthWrite: false, side: THREE.DoubleSide })); m.position.set(x, .12, z); this.s.add(m); this.ondasR.push({ m, r, t: 0, dur }); }
  evento(e) {
    const o = this.objs.get(e.id);
    if (e.k === 'golpe' && o) o.userData.at = 1;
    if (e.k === 'dano' && o) { o.userData.dor = 1; if (this.par.length < 250) this.po(e.x, .9, e.z, T[e.t].cinza ? '#ff7a3a' : e.time < 2 ? '#e8d6a0' : '#d8703a', 3, 2); }
    if (e.k === 'morre') { if (o) { o.userData.morto = .7; this.objs.delete(e.id); (this.mortos ??= []).push(o); } const g = T[e.t].pred; if (g) this.tremor = .6; this.po(e.x, .8, e.z, T[e.t].cinza ? ['#ff5a26', '#3b3540', '#ffb545'] : ['#5fae4a', '#a5683c', '#ffc83a'], g ? 90 : 14, g ? 8 : 3.5); }
    if (e.k === 'magia') { const c = { assobio: '#fff3b0', folego: '#8dff8a', manada: '#ffc83a', baforada: '#ff8a3a', rescaldo: '#ff5a26', queimada: '#ff5136' }[e.m]; if (e.m !== 'baforada') this.onda(e.x, e.z, e.r, c); else for (let i = 0; i < 90 && this.par.length < this.NP; i++) { const a = Math.atan2(e.dz, e.dx) + (Math.random() - .5) * 1.2, v = 5 + Math.random() * 8; this.par.push({ x: e.x + e.dx, y: 1.2, z: e.z + e.dz, vx: Math.cos(a) * v, vz: Math.sin(a) * v, vy: 1 + Math.random() * 2, t: .4 + Math.random() * .35, c: ['#ff5a26', '#ffb545', '#ffe08a'][i % 3] }); } if (e.m === 'assobio') { this.onda(e.x, e.z, e.r * .7, c, .8); this.tremor = .25; } }
    if (e.k === 'brota') this.po(e.x, .3, e.z, ['#ff5a26', '#ffb545', '#3b3540'], 16, 3);
    if (e.k === 'cura') this.po(e.x, .6, e.z, ['#8dff8a', '#d8ff9a'], 8, 1.6); if (e.k === 'nivel') { this.onda(e.x, e.z, 4, '#ffd24a', 1); this.po(e.x, 1, e.z, ['#ffd24a', '#fff3b0'], 40, 4); } if (e.k === 'pronto' || e.k === 'volta') { const q = T[e.t]?.cinza; this.onda(e.x, e.z, 4, q ? '#ff8a3a' : '#b8ff9a', .9); this.po(e.x, 1, e.z, q ? ['#ff5a26', '#ffb545'] : ['#5fae4a', '#ffc83a'], 24, 4); } if (e.k === 'furia') { this.onda(e.x, e.z, 9, '#ff5136', 1); this.tremor = .5; }
  }
  limpa() { for (const o of [...this.objs.values(), ...(this.mortos || [])]) this.s.remove(o); this.objs.clear(); this.mortos = []; this.nevF.fill(0); }
  tamanho(w, h, oy) { this.w = w; this.h = h; this.oy = oy; this.r.setSize(w, h, false); this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); }
  chao(px, py) { V.set(px / this.w * 2 - 1, 1 - (py - this.oy) / this.h * 2, .5).unproject(this.cam).sub(this.cam.position); const k = -this.cam.position.y / V.y; return V.y >= 0 ? { ...this.alvo } : { x: this.cam.position.x + V.x * k, z: this.cam.position.z + V.z * k }; }
  naTela(x, y, z) { V.set(x, y, z).project(this.cam); return { x: (V.x + 1) / 2 * this.w, y: this.oy + (1 - V.y) / 2 * this.h, f: V.z < 1 }; }
  pos(e, a) { return { x: e.px + (e.x - e.px) * a, z: e.pz + (e.z - e.pz) * a }; }
  visivel(sim, e) { const i = Math.floor(e.z) * N + Math.floor(e.x); if (sim.briga && e.time === 1 && T[e.t].pred) return sim.vis[i] > 0 || !!e.sabe; return e.time === 0 || (T[e.t].pred || T[e.t].no ? sim.visto[i] : sim.vis[i]) > 0; }
  desenha(sim, dt, a, sel, fant) {
    const t = this.t += dt; this.u.tempo.value = t; const k = Math.min(1, dt * 5); for (let i = 0; i < N * N; i++) { const q = sim.vis[i] ? 255 : sim.visto[i] ? 127 : 0; this.nevF[i] += (q - this.nevF[i]) * k; this.nev[i] = this.nevF[i] + .5; } this.tex.needsUpdate = true;
    for (const e of sim.ents) {
      let o = this.objs.get(e.id); if (!o) { o = monta(e.t, this.mat); o.rotation.y = e.g; if (T[e.t].pred || T[e.t].no) o.rotation.y = T[e.t].no ? e.id : .35; Object.assign(o.userData, { at: 0, dor: 0, f: e.id }); this.objs.set(e.id, o); this.s.add(o); }
      const u = o.userData, p = this.pos(e, a), d = T[e.t]; o.visible = this.visivel(sim, e); if (!o.visible) continue; o.position.set(p.x, 0, p.z); u.at = Math.max(0, u.at - dt * 3.6); u.dor = Math.max(0, u.dor - dt * 6);
      if (d.vel) {
        let dg = e.g - o.rotation.y; dg = Math.atan2(Math.sin(dg), Math.cos(dg)); o.rotation.y += dg * Math.min(1, dt * 12); if (e.anda) u.f += dt * d.vel * 3.4; const an = u.an = (u.an || 0) + ((e.anda ? 1 : 0) - (u.an || 0)) * Math.min(1, dt * 10), s = Math.sin(u.f) * .75 * an; u.pernas.forEach((m, i) => m.rotation.x = (i === 0 || i === 3 ? s : -s)); const g = Math.sin(u.at * Math.PI);
        u.corpo.position.y = Math.abs(Math.cos(u.f)) * .07 * an + Math.sin(t * 2.4 + e.id) * .015; u.corpo.rotation.x = g * .22; u.corpo.rotation.z = e.st > 0 ? Math.sin(t * 18) * .12 : Math.sin(u.f) * .05 * an; if (u.braco) { u.braco.position.y = MODELOS[e.t].braco[2] + u.corpo.position.y; u.braco.rotation.x = d.alcance > 2 ? -g * .5 : -g * 1.7 + s * .5; } o.scale.setScalar(1 + u.dor * .08);
        if (e.st > 0 && Math.random() < dt * 10) this.po(p.x, d.h + .3, p.z, '#fff3b0', 1, 1);
      } else if (d.pred) { const c = e.prog; o.scale.set(1 + u.dor * .012, (c < 1 ? .15 + c * .85 : 1) + u.at * .03, 1 + u.dor * .012); if (u.gira) { u.gira.rotation.y = t; u.gira.position.y = MODELOS[e.t].gira[1] + Math.sin(t * 2) * .12; } if ((e.hp < e.max * .5 && c >= 1 || ['fenda', 'braseiro', 'forno'].includes(e.t) && c >= 1) && Math.random() < dt * 9) this.po(p.x + Math.random() * 2 - 1, d.cinza ? d.h * .7 : 1.5, p.z + Math.random() * 2 - 1, ['#ff7a3a', '#544a58'], 1, 1.4); }
      else o.scale.setScalar(.6 + .4 * Math.min(1, e.qtd / d.qtd * 1.5));
    }
    this.mortos = (this.mortos || []).filter(o => { const q = o.userData.morto -= dt; o.rotation.z += dt * 2; o.scale.setScalar(Math.max(.01, q / .7)); if (q > 0) return true; this.s.remove(o); return false; });
    let n = 0; for (const id of sel) { const e = sim.pega(id); if (!e || !this.visivel(sim, e)) continue; const m = this.aneis[n] ??= this.s.add(new THREE.Mesh(this.gA, this.mA[0])) && this.s.children.at(-1), p = this.pos(e, a); m.material = this.mA[e.time]; m.position.set(p.x, .07, p.z); m.scale.setScalar(T[e.t].r * 1.25 + .15); m.visible = true; n++; } for (; n < this.aneis.length; n++) this.aneis[n].visible = false;
    this.ondasR = this.ondasR.filter(o => { o.t += dt / o.dur; o.m.scale.setScalar(Math.max(.01, o.r * Math.sqrt(o.t))); o.m.material.opacity = 1 - o.t; if (o.t < 1) return true; this.s.remove(o.m); o.m.material.dispose(); return false; });
    const C = new THREE.Color(); this.par = this.par.filter(p => { p.t -= dt; p.vy -= 9 * dt; p.x += p.vx * dt; p.y = Math.max(.05, p.y + p.vy * dt); p.z += p.vz * dt; return p.t > 0; }); this.par.forEach((p, i) => { this.mP.setMatrixAt(i, M4.compose(V.set(p.x, p.y, p.z), Q.identity(), S3.setScalar(Math.min(1, p.t * 2.5)))); this.mP.setColorAt(i, C.set(p.c)); }); this.mP.count = this.par.length; this.mP.instanceMatrix.needsUpdate = this.mP.instanceColor.needsUpdate = true;
    const ve = p => sim.vis[Math.floor(p.z) * N + Math.floor(p.x)] > 0, tv = sim.tiros.filter(ve).slice(0, 80); tv.forEach((p, i) => { const e = sim.pega(p.alvo), q = this.pos(p, a), D = e ? Math.hypot(e.x - q.x, e.z - q.z) : 0; this.mT.setMatrixAt(i, M4.compose(V.set(q.x, .8 + Math.min(1.6, D * .22), q.z), Q.setFromAxisAngle(UP, e ? Math.atan2(e.x - q.x, e.z - q.z) : 0), p.t === 'flecheira' ? S3.set(.5, .5, 2.6) : S3.setScalar(1.3))); this.mT.setColorAt(i, C.set({ flecheira: '#f3dfb4', carranca: '#6fe3e0' }[p.t] || '#ff7a3a')); }); this.mT.count = tv.length; this.mT.instanceMatrix.needsUpdate = this.mT.instanceColor.needsUpdate = true;
    this.discos ??= []; const fg = sim.fogos.filter(f => f.time === 0 || ve(f)); fg.forEach((f, i) => { if (!this.discos[i]) { const m = new THREE.Mesh(new THREE.CircleGeometry(1, 28).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ff4a1a', transparent: true, depthWrite: false })); this.discos[i] = m; this.s.add(m); } const m = this.discos[i]; m.position.set(f.x, .06, f.z); m.scale.setScalar(f.r); m.material.opacity = Math.min(.62, f.t * .4) + Math.sin(t * 9) * .04; for (let j = 0; j < 3; j++) if (Math.random() < dt * 70) { const a = Math.random() * 6.3, r = Math.sqrt(Math.random()) * f.r; this.po(f.x + Math.cos(a) * r, .2, f.z + Math.sin(a) * r, ['#ff5a26', '#ffb545'], 1, 1.5); } }); this.discos.forEach((m, i) => m.visible = i < fg.length);
    const ma = sim.manadas.find(m => !m.time || ve(m)); this.band.visible = !!ma; if (ma) { this.band.position.set(ma.x + ma.dx * .6 * a, 0, ma.z + ma.dz * .6 * a); this.band.rotation.y = Math.atan2(ma.dx, ma.dz); this.band.children.forEach((m, i) => { m.position.y = Math.abs(Math.sin(t * 14 + i)) * .3; m.userData.pernas.forEach((p, j) => p.rotation.x = Math.sin(t * 22 + j * 2 + i)); }); if (Math.random() < .7) this.po(ma.x, .2, ma.z, '#c9a26a', 2, 3); }
    if (this.fant && this.fant.t !== fant?.t) { this.s.remove(this.fant.o); this.fant = null; } if (fant) { this.fant ??= { t: fant.t, o: this.s.add(monta(fant.t, this.mF[1])) && this.s.children.at(-1) }; this.fant.o.position.set(fant.x, 0, fant.z); this.fant.o.rotation.y = .35; this.fant.o.children.forEach(m => m.material = this.mF[+fant.ok]); }
    this.tremor = Math.max(0, this.tremor - dt); const z = this.zoom, tr = this.tremor * .5; this.cam.position.set(this.alvo.x + (Math.random() - .5) * tr, z * .82, this.alvo.z + z * .6 + (Math.random() - .5) * tr); this.cam.lookAt(this.alvo.x, 0, this.alvo.z); this.cam.updateMatrixWorld();
    const sx = Math.round(this.alvo.x), sz = Math.round(this.alvo.z); this.sol.position.set(sx - 22, 40, sz + 12); this.sol.target.position.set(sx, 0, sz);
    this.r.render(this.s, this.cam);
  }
}
