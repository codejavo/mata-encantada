// Aparência pintada à mão: texturas de pincelada geradas em código, luz de contorno e filtros de imagem.
import * as THREE from 'three';
import { sorte, N, LARG } from './mapa.js';

// ---------- Texturas (repetem sem emenda) ----------
function tela(base, pinta, n = 512) {
  const c = document.createElement('canvas'), x = c.getContext('2d'), r = sorte(n + base.length + pinta.length + base.charCodeAt(2)); c.width = c.height = n; x.fillStyle = base; x.fillRect(0, 0, n, n); x.lineCap = 'round';
  const em = (px, py, m, f) => { for (const a of [0, -n, n]) for (const b of [0, -n, n]) if (px + a > -m && px + a < n + m && py + b > -m && py + b < n + m) { x.save(); x.translate(px + a, py + b); f(); x.restore(); } };
  pinta(x, r, em, n); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; return t;
}
const escolhe = (r, l) => l[Math.floor(r() * l.length)];
// pincelada: traço curvo que afina, com um fio claro na borda
const traco = (x, r, cor, comp, larg, ang, alfa) => { x.rotate(ang); x.globalAlpha = alfa; x.fillStyle = cor; const k = (r() - .5) * comp * .4; x.beginPath(); x.moveTo(-comp / 2, 0); x.quadraticCurveTo(0, k - larg / 2, comp / 2, 0); x.quadraticCurveTo(0, k + larg / 2, -comp / 2, 0); x.fill(); };
const camadas = (lista) => (x, r, em, n) => { for (const [q, cores, c0, c1, l0, l1, alfa, dir, giro] of lista) for (let i = 0; i < q; i++) { const c = c0 + r() * (c1 - c0), l = l0 + r() * (l1 - l0), a = dir + (r() - .5) * giro, cor = escolhe(r, cores), s = r.s; em(r() * n, r() * n, c, () => { const g = sorte(s); traco(x, g, cor, c, l, a, alfa); }); } };
export function texturas() {
  const cinza = v => `rgb(${v},${v},${v})`, tons = (a, b) => [a, a + (b - a) * .33, a + (b - a) * .66, b].map(v => cinza(Math.round(v)));
  const t = {
    grama: tela('#47683a', camadas([[260, ['#3a5a38', '#54753c', '#426a40'], 60, 150, 26, 60, .35, 0, 6.3], [900, ['#36573a', '#5b7b3d', '#4b7440', '#3e6440'], 18, 46, 5, 12, .5, -1.4, 1.1], [420, ['#7c9449', '#6b8a45', '#2f4f38'], 12, 30, 2.5, 5, .6, -1.5, .9]])),
    terra: tela('#80634a', camadas([[240, ['#71563f', '#90714f', '#7a5c4a'], 50, 140, 20, 52, .4, .3, 1.6], [420, ['#9c7c57', '#684e3e', '#8a6a4c'], 14, 50, 4, 12, .5, .3, 1.8], [130, ['#b0926a', '#5c4540'], 8, 18, 5, 11, .7, 0, 6.3]])),
    cinza: tela('#4b424b', camadas([[240, ['#3e3742', '#574b50', '#463c49'], 50, 140, 22, 56, .45, .8, 2], [420, ['#665757', '#35303c', '#544852'], 14, 46, 4, 12, .5, .8, 2.4], [90, ['#8a5a48', '#2c2833'], 12, 34, 2, 5, .6, .6, 6.3]])),
    pincel: tela(cinza(128), camadas([[200, tons(84, 172), 60, 160, 20, 50, .35, 1.45, .7], [700, tons(70, 190), 24, 80, 5, 16, .4, 1.5, .8], [260, tons(190, 235), 16, 50, 2, 4, .45, 1.5, .7]])),
    folha: tela(cinza(112), camadas([[300, tons(60, 160), 40, 90, 22, 46, .5, .5, 6.3], [1100, tons(56, 200), 16, 36, 8, 16, .7, .6, 2.6], [320, tons(196, 245), 10, 22, 4, 8, .7, .6, 2.2]])),
  };
  t.grama.colorSpace = t.terra.colorSpace = t.cinza.colorSpace = THREE.SRGBColorSpace; return t;
}

// ---------- Material pintado ----------
const RUIDO = 'float clar(vec2 p,float t){return smoothstep(-.7,1.1,sin(p.x*.21+t*.09+sin(p.y*.17))+sin(p.y*.26-t*.07+sin(p.x*.13+1.7))*.8);}';
export function tinta(tipo, tex, u) {
  // tipo: 'gente' (contorno forte), 'mundo', 'copa' (árvores), 'chao', 'agua'
  const agua = tipo === 'agua', chao = tipo === 'chao', m = new THREE.MeshLambertMaterial(agua ? { color: '#ffffff', transparent: true } : { vertexColors: true });
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, u, { pin: { value: tipo === 'copa' ? tex.folha : tex.pincel }, tG: { value: tex.grama }, tT: { value: tex.terra }, tC: { value: tex.cinza } });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vN;varying vec3 vO,vOn;varying float vA;').replace('#include <project_vertex>', '#include <project_vertex>\nvec4 nw=vec4(transformed,1.);\n#ifdef USE_INSTANCING\nnw=instanceMatrix*nw;\n#endif\nnw=modelMatrix*nw;vN=nw.xz;vA=nw.y;vO=position;vOn=normal;');
    const pinta = chao ? `
      float hG=texture2D(pin,vN*.11).r,hF=texture2D(pin,vN*.031+.4).r; vec3 g=texture2D(tG,vN*.13).rgb,g2=texture2D(tG,vN.yx*.047).rgb; g=mix(g,g2,.45)*mix(vec3(.74,.86,1.02),vec3(1.22,1.14,.8),smoothstep(.3,.7,hF));
      vec3 e=texture2D(tT,vN*.12).rgb,z=texture2D(tC,vN*.12).rgb; float b=(hG-.5)*.9;
      vec3 q=mix(g,e,smoothstep(.36,.6,vColor.r+b)); q=mix(q,z,smoothstep(.36,.62,vColor.g+b)); q=mix(q,e*vec3(1.35,1.3,1.12)+.02,smoothstep(.36,.6,vColor.b+b*.7)); q*=mix(1.,.5,smoothstep(-.1,-.9,vA)); diffuseColor.rgb=q;`
      : agua ? `
      float rd=abs((vN.x-vN.y)*.70711+3.5*sin((vN.x+vN.y)*.065)),fl=(vN.x+vN.y)*.05-tempo*.035; float o1=texture2D(pin,vec2((vN.x-vN.y)*.13,fl*1.6)).r,o2=texture2D(pin,vec2((vN.x-vN.y)*.07+.3,fl*.9+.2)).r;
      vec3 q=mix(vec3(.10,.40,.38),vec3(.012,.115,.17),smoothstep(${LARG}.,.4,rd+(o2-.5))); q*=.7+o1*.7; q+=vec3(.35,.6,.55)*smoothstep(.62,.78,o1*.6+o2*.45); float es=smoothstep(.55,.0,abs(rd-${LARG - .25}+(o1-.5)*.9+sin(tempo*.9+vN.x)*.08)); q=mix(q,vec3(.62,.78,.7),es*.55); diffuseColor=vec4(q,.93);`.replace('3.2.,', '3.2,')
      : `
      float gl=step(1.15,max(vColor.r,max(vColor.g,vColor.b))); vec3 bw=pow(abs(vOn)+.001,vec3(4.));bw/=bw.x+bw.y+bw.z; float es=${tipo === 'copa' ? '.42' : tipo === 'gente' ? '.62' : '.34'};
      float tr=dot(bw,vec3(texture2D(pin,vO.zy*es).r,texture2D(pin,vO.xz*es).r,texture2D(pin,vO.xy*es).r)); vec3 tm=mix(vec3(.5,.56,.74),vec3(1.5,1.42,1.2),smoothstep(${tipo === 'copa' ? '.2,.85' : '.18,.82'},tr)); diffuseColor.rgb*=mix(tm,vec3(1.),gl); totalEmissiveRadiance+=vColor*gl*.42;`;
    const rim = { gente: '1.15', mundo: '.4', copa: '.5' }[tipo];
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vN;varying vec3 vO,vOn;varying float vA;uniform sampler2D nevT,pin,tG,tT,tC;uniform float tempo;' + RUIDO)
      .replace('#include <color_fragment>', (chao ? '' : '#include <color_fragment>\n') + pinta)
      .replace('#include <opaque_fragment>', (rim ? `vec3 vv=normalize(vViewPosition),cima=normalize((viewMatrix*vec4(-.45,1.,-.55,0.)).xyz);float rm=pow(1.-clamp(dot(normal,vv),0.,1.),2.6)*smoothstep(-.1,.75,dot(normal,cima));outgoingLight+=rm*${rim}*(diffuseColor.rgb*1.1+vec3(.10,.17,.2));` : '') + `outgoingLight*=mix(.74,1.12,clar(vN,tempo));\n#include <opaque_fragment>`)
      .replace('#include <tonemapping_fragment>', `float nv=texture2D(nevT,vN/${N}.).r;vec3 lem=mix(vec3(dot(gl_FragColor.rgb,vec3(.3,.5,.2))),gl_FragColor.rgb,.5)*vec3(.17,.25,.34);gl_FragColor.rgb=mix(mix(vec3(.0035,.013,.017),lem,smoothstep(.0,.5,nv)),gl_FragColor.rgb,smoothstep(.5,1.,nv));\n#include <tonemapping_fragment>`);
  };
  m.customProgramCacheKey = () => 'tinta-' + tipo; return m;
}

// ---------- Filtros ----------
const V2 = 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}';
export class Filtros {
  constructor(r) {
    this.r = r; this.s = new THREE.Scene(); this.c = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.q.frustumCulled = false; this.s.add(this.q);
    const sh = (f, u) => new THREE.ShaderMaterial({ vertexShader: V2, fragmentShader: 'varying vec2 v;' + f, uniforms: u, depthTest: false, depthWrite: false });
    const meio = r.extensions.has('EXT_color_buffer_float') || r.extensions.has('EXT_color_buffer_half_float'), op = { type: meio ? THREE.HalfFloatType : THREE.UnsignedByteType };
    this.a = new THREE.WebGLRenderTarget(4, 4, { ...op, samples: 4 }); this.b1 = new THREE.WebGLRenderTarget(4, 4, { ...op, depthBuffer: false }); this.b2 = this.b1.clone();
    this.corta = sh('uniform sampler2D t;uniform vec2 p;void main(){vec3 c=vec3(0.);for(int i=0;i<4;i++){vec2 o=vec2(float(i-(i/2)*2)-.5,float(i/2)-.5)*2.;c+=min(texture2D(t,v+o*p).rgb,vec3(4.));}c*=.25;float m=max(c.r,max(c.g,c.b));gl_FragColor=vec4(c*smoothstep(.75,1.5,m),1.);}', { t: { value: null }, p: { value: new THREE.Vector2() } });
    this.borra = sh('uniform sampler2D t;uniform vec2 p;void main(){vec3 c=texture2D(t,v).rgb*.227;c+=(texture2D(t,v+p*1.385).rgb+texture2D(t,v-p*1.385).rgb)*.316;c+=(texture2D(t,v+p*3.231).rgb+texture2D(t,v-p*3.231).rgb)*.0703;gl_FragColor=vec4(c,1.);}', { t: { value: null }, p: { value: new THREE.Vector2() } });
    this.fim = sh(`uniform sampler2D t,b;void main(){
      vec3 c=texture2D(t,v).rgb+texture2D(b,v).rgb*.55; c=c/(1.+max(vec3(0.),c-.7)*.55); vec3 s=pow(clamp(c,0.,1.),vec3(1./2.2));
      s=mix(s,s*s*(3.-2.*s),.38); float l=dot(s,vec3(.3,.55,.15)); s+=mix(vec3(-.012,.004,.034),vec3(.022,.008,-.022),smoothstep(.1,.75,l)); vec2 d=(v-.5)*vec2(1.,.9); float r=dot(d,d);
      s=mix(vec3(l),s,mix(1.2,.9,smoothstep(.05,.45,r))); s*=1.-smoothstep(.12,.62,r)*.42; gl_FragColor=vec4(s,1.);}`, { t: { value: null }, b: { value: null } });
  }
  tamanho(w, h) { this.a.setSize(w, h); const x = Math.max(2, w >> 2), y = Math.max(2, h >> 2); this.b1.setSize(x, y); this.b2.setSize(x, y); }
  passa(mat, alvo) { this.q.material = mat; this.r.setRenderTarget(alvo); this.r.render(this.s, this.c); }
  desenha(cena, cam) {
    const { r, a, b1, b2 } = this; r.setRenderTarget(a); r.render(cena, cam); this.corta.uniforms.t.value = a.texture; this.corta.uniforms.p.value.set(1 / a.width, 1 / a.height); r.shadowMap.autoUpdate = false; this.passa(this.corta, b1);
    for (const k of [1, 2]) { this.borra.uniforms.t.value = b1.texture; this.borra.uniforms.p.value.set(k / b1.width, 0); this.passa(this.borra, b2); this.borra.uniforms.t.value = b2.texture; this.borra.uniforms.p.value.set(0, k / b1.height); this.passa(this.borra, b1); }
    this.fim.uniforms.t.value = a.texture; this.fim.uniforms.b.value = b1.texture; this.passa(this.fim, null); r.shadowMap.autoUpdate = true;
  }
}
