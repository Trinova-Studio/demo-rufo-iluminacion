/*! Copyright (c) 2026 Trinova Studio. Todos los derechos reservados. Ver LICENSE. */
/* Escaparate en directo. Cada luz se renderizó sola en Blender; aquí se suman en luz lineal y se revelan juntas
   (AgX, resplandor, viñeta y grano). Solo se dibuja cuando algo cambia. */
(() => {
  const VS = `#version 300 es
in vec2 p;out vec2 u;void main(){u=p*.5+.5;gl_Position=vec4(p,0.,1.);}`;
  const SUMA = n => `#version 300 es
precision highp float;in vec2 u;out vec4 o;uniform sampler2D t[${n}];uniform vec3 c[${n}];
vec3 L(vec3 v){v=mix(v/12.92,pow((v+.055)/1.055,vec3(2.4)),step(.04045,v));v=min(v,.988);return v/(1.-v);}
void main(){vec2 q=vec2(u.x,1.-u.y);vec3 x=vec3(0.);${Array.from({ length: n }, (_, i) => `x+=L(texture(t[${i}],q).rgb)*c[${i}];`).join('')}o=vec4(min(x,40.),1.);}`;
  const REVELA = `#version 300 es
precision highp float;in vec2 u;out vec4 o;uniform sampler2D s,d;uniform vec2 m;uniform float e,ay;
vec3 agx(vec3 v){const mat3 A=mat3(.842479062253094,.0423282422610123,.0423756549057051,.0784335999999992,.878468636469772,.0784336,.0792237451477643,.0791661274605434,.879142973793104);
v=A*v;v=(clamp(log2(max(v,1e-8)),-12.47393,4.026069)+12.47393)/16.5;vec3 a=v*v,b=a*a;v=15.5*b*a-40.14*b*v+31.96*b-6.868*a*v+.4298*a+.1191*v-.00232;
v=pow(max(v,0.),vec3(1.22));float l=dot(v,vec3(.2126,.7152,.0722));v=l+1.18*(v-l);
const mat3 B=mat3(1.19687900512017,-.0528968517574562,-.0529716355144438,-.0980208811401368,1.15190312990417,-.0980434501171241,-.0990297440797205,-.0989611768448433,1.15107367264116);return clamp(B*v,0.,1.);}
void main(){float z=texture(d,vec2(u.x,1.-u.y)).r;vec2 q=u+m*(z-.62);vec3 x=texture(s,q).rgb;
vec3 b=textureLod(s,q,3.).rgb*.42+textureLod(s,q,4.5).rgb*.34+textureLod(s,q,6.).rgb*.24;vec3 k=textureLod(s,q,2.6).rgb;x.rg+=min(max(k.b-k.r*2.-1.1,0.),3.)*vec2(.34,.46);x=mix(x,b,.085);
vec2 w=u-.5;x*=1.-dot(w,w)*.55;x=agx(x*e);x+=(fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5)/110.;o=vec4(x,1.);}`;
  const carga = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });
  const sis = matchMedia('(prefers-reduced-motion: reduce)'), calma = { get matches() { return sis.matches || document.documentElement.dataset.quieto === 'si'; } };
  /* estado: {capa: [r,g,b]}; exp: exposición */
  window.Escaparate = async (cv, base, escalas, meta) => {
    const g = cv.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'low-power' });
    if (!g || !(g.getExtension('EXT_color_buffer_float') || g.getExtension('EXT_color_buffer_half_float'))) throw Error('sin luz en directo');
    const capas = Object.keys(escalas), im = await Promise.all([...capas, 'datos'].map(c => carga(`${base}${c}.webp`)));
    const W = cv.width = im[0].naturalWidth, H = cv.height = im[0].naturalHeight, n = capas.length;
    const prog = (v, f) => { const p = g.createProgram(); for (const [t, s] of [[g.VERTEX_SHADER, v], [g.FRAGMENT_SHADER, f]]) { const x = g.createShader(t); g.shaderSource(x, s); g.compileShader(x); if (!g.getShaderParameter(x, g.COMPILE_STATUS)) throw Error(g.getShaderInfoLog(x)); g.attachShader(p, x); } g.bindAttribLocation(p, 0, 'p'); g.linkProgram(p); return p; };
    const P1 = prog(VS, SUMA(n)), P2 = prog(VS, REVELA);
    g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), g.STATIC_DRAW); g.enableVertexAttribArray(0); g.vertexAttribPointer(0, 2, g.FLOAT, false, 0, 0);
    const tex = (min) => { const t = g.createTexture(); g.bindTexture(g.TEXTURE_2D, t); for (const [p, v] of [[g.TEXTURE_MIN_FILTER, min], [g.TEXTURE_MAG_FILTER, g.LINEAR], [g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE], [g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE]]) g.texParameteri(g.TEXTURE_2D, p, v); return t; };
    im.forEach((i, k) => { g.activeTexture(g.TEXTURE0 + k); tex(g.LINEAR); g.texImage2D(g.TEXTURE_2D, 0, g.RGB8, g.RGB, g.UNSIGNED_BYTE, i); });
    g.activeTexture(g.TEXTURE0 + n + 1); const suma = tex(g.LINEAR_MIPMAP_LINEAR); g.texStorage2D(g.TEXTURE_2D, Math.floor(Math.log2(Math.max(W, H))) + 1, g.RGBA16F, W, H);
    const fb = g.createFramebuffer(); g.bindFramebuffer(g.FRAMEBUFFER, fb); g.framebufferTexture2D(g.FRAMEBUFFER, g.COLOR_ATTACHMENT0, g.TEXTURE_2D, suma, 0);
    if (g.checkFramebufferStatus(g.FRAMEBUFFER) !== g.FRAMEBUFFER_COMPLETE) throw Error('sin luz en directo');
    g.useProgram(P1); g.uniform1iv(g.getUniformLocation(P1, 't'), capas.map((_, k) => k)); const uc = g.getUniformLocation(P1, 'c');
    g.useProgram(P2); g.uniform1i(g.getUniformLocation(P2, 's'), n + 1); g.uniform1i(g.getUniformLocation(P2, 'd'), n); const um = g.getUniformLocation(P2, 'm'), ue = g.getUniformLocation(P2, 'e');
    g.viewport(0, 0, W, H);
    const quiere = () => { const m = meta(); return [...capas.flatMap(c => (m.luz[c] || [0, 0, 0]).map(x => x * escalas[c])), m.exp]; };
    let v = quiere().map((x, i, a) => i === a.length - 1 ? x : 0), mx = 0, my = 0, tx = 0, ty = 0, vivo = false, ant = 0, sucia = true;
    const dibuja = () => {
      if (sucia) { g.bindFramebuffer(g.FRAMEBUFFER, fb); g.useProgram(P1); g.uniform3fv(uc, v.slice(0, -1)); g.drawArrays(g.TRIANGLE_STRIP, 0, 4); g.generateMipmap(g.TEXTURE_2D); g.bindFramebuffer(g.FRAMEBUFFER, null); sucia = false; }
      g.useProgram(P2); g.uniform2f(um, mx, my); g.uniform1f(ue, v.at(-1)); g.drawArrays(g.TRIANGLE_STRIP, 0, 4);
    };
    const paso = t => {
      const dt = Math.min(100, t - ant), k = calma.matches ? 1 : 1 - Math.exp(-dt / 140), m = quiere(); ant = t; let d = 0;
      v = v.map((x, i) => { const y = x + (m[i] - x) * k; if (y !== x) sucia = true;   /* sin movimiento llega de golpe: también hay que volver a sumar */ d = Math.max(d, Math.abs(m[i] - y) / (Math.abs(m[i]) + .02)); return y; });
      if (d < .004) v = m; else sucia = true; if (d > 0) sucia = true; mx += (tx - mx) * k; my += (ty - my) * k; const q = Math.abs(tx - mx) + Math.abs(ty - my); dibuja();
      if (d < .004 && q < 1e-5) vivo = false; else requestAnimationFrame(paso);
    };
    const pide = () => { if (!vivo) { vivo = true; ant = performance.now(); requestAnimationFrame(paso); } };
    cv.addEventListener('webglcontextlost', () => cv.classList.remove('lista'));
    if (matchMedia('(hover:hover) and (pointer:fine)').matches) cv.parentElement.addEventListener('pointermove', e => { if (calma.matches) { if (tx || ty) { tx = ty = 0; pide(); } return; } const r = cv.getBoundingClientRect(); tx = ((e.clientX - r.left) / r.width - .5) * .014; ty = -((e.clientY - r.top) / r.height - .5) * .006; pide(); });
    dibuja(); cv.classList.add('lista'); pide(); return pide;
  };
})();
