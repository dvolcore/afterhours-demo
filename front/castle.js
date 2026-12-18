/* The living castle. window.ahCastle(host, {media, calm}) paints the storm over the castle in real depth.
   Returns {live, strike(x,power), to({x,y,z},ms), light(v,ms), expose(v,ms), shade(v,ms), onStrike, destroy()}.
   One painting (plate), its depth / sky / light map (maps), and the cloud behind it (sky). No film, no library. */
(function () {
  'use strict';
  var V = '#version 300 es\nin vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';
  var F = `#version 300 es
precision highp float;out vec4 o;
uniform sampler2D A,M,S,N;uniform vec2 R,K,I;uniform float T,Z,L,X,E,D,G,Q,W,B;
float n(vec2 p){return texture(N,p/256.).r;}
float f3(vec2 p){return n(p)*.55+n(p*2.1+17.)*.29+n(p*4.3+5.)*.16;}
float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
/* drops landing on the stone: rings that open and fade, seen flat along the ground */
vec3 rings(vec2 g,float t){vec2 c=floor(g),f=fract(g)-.5;float r=h(c),q=fract(t*(.7+r*.6)+r*9.),s=step(.35,h(c+3.+floor(t*(.7+r*.6)+r*9.)));
 vec2 j=f-(vec2(h(c+1.),h(c+2.))-.5)*.5;float d=length(j),w=q*.42,k=exp(-pow((d-w)*26.,2.))*(1.-q)*(1.-q)*s;return vec3(normalize(j+1e-4)*k,k);}
float rain(vec2 p,float c,float v,float l,float s){p.x+=p.y*.045;p.x*=c;float i=floor(p.x),a=h(vec2(i,s));p.y=p.y*l+T*v*(.85+a*.3)+a*31.;float j=floor(p.y),b=h(vec2(i,j+s));
 float x=abs(fract(p.x)-.2-b*.6),y=fract(p.y);return smoothstep(.07,.0,x)*smoothstep(0.,.75,y)*smoothstep(1.,.82,y)*step(.62,b);}
void main(){
 vec2 q=gl_FragCoord.xy/R;q.y=1.-q.y;float as=R.x/R.y,k=max(as/.5625,1.);
 vec2 u=K+(q-.5)*vec2(as/.5625,1.)/(k*Z);vec2 u0=u;
 /* depth: near stone slides further than the far towers */
 float d=sqrt(texture(M,u).r);vec2 sh=(u-vec2(.51,.5))*-W+I;
 u=u0+sh*(d-.32);d=sqrt(texture(M,u).r);u=u0+sh*(d-.32);
 float sway=smoothstep(.437,.49,u.y)*step(u.y,.492)*(step(.268,u.x)*step(u.x,.41)+step(.615,u.x)*step(u.x,.755));
 u.x+=sin(T*1.5+u.y*70.+u.x*20.)*.0016*sway;
 vec3 m=texture(M,u).rgb;float sky=m.g,gnd=step(.625,u.y)*m.b;
 /* wet stone */
 vec3 rg=vec3(0);if(gnd>.01){float pe=max(u.y-.585,.03);vec2 gp=vec2((u.x-.51)/pe,.16/pe);
  rg=rings(gp*vec2(9.,34.)+3.,T)+rings(gp*vec2(15.,55.)+41.,T*1.2)*.7;
  float w=f3(vec2(u.x*150.,u.y*420.-T*9.))-.5;
  u+=gnd*(vec2(w*.0046,w*.0065)*smoothstep(.62,.9,u.y)+rg.xy*.0035);}
 vec3 c=texture(A,u).rgb;float l=dot(c,vec3(.3,.59,.11));
 /* how far the castle has woken: the door first, then outward and up */
 float wm=smoothstep(.13,.38,c.r-c.b),far=length((vec2(u.x,min(u.y,1.22-u.y))-vec2(.51,.52))*vec2(.9,1.15));
 float on=smoothstep(0.,.10,L*.62-far-(n(u*vec2(60.,90.))-.5)*.10);
 float fl=.80+.34*n(vec2(u.x*55.+T*2.3,u.y*40.-T*7.))+.10*sin(T*11.+u.x*40.)*n(vec2(T*9.,u.x*30.));
 vec3 cold=vec3(l)*vec3(.34,.42,.58);
 vec3 st=mix(c*vec3(.60,.68,.84),cold,.35*(1.-on));
 c=mix(st,mix(cold*.45,c*c*vec3(1.45,1.22,.92)*fl+c*.34,on),wm);
 vec3 bl=max(textureLod(A,u,5.).rgb-.22,0.)+max(textureLod(A,u,6.5).rgb-.2,0.);bl*=smoothstep(.02,.22,bl.r-bl.b);
 c+=bl*vec3(1.1,.62,.26)*on*(.55+G)*fl;
 /* lightning on stone: cold light from the front, and a bright edge where towers meet the sky */
 float rim=textureLod(M,u,2.6).g*(1.-sky);
 c+=E*(l*vec3(.50,.64,1.)*.95*(1.-wm*.7)+rim*rim*vec3(.9,1.05,1.4)*.9)*(1.-.55*abs(u.x-X));
 c+=gnd*(rg.z*(vec3(.16,.19,.24)+E*vec3(.5,.6,.8))+E*l*l*vec3(1.,1.2,1.7)*1.5);
 /* sky */
 if(sky>.004){float a=fract(T/13.),b=fract(T/13.+.5);vec2 s=vec2(u0.x+sh.x*-.28,u0.y+sh.y*-.28)*vec2(1.,1.811);
  vec2 wv=vec2(f3(s*vec2(5.,7.)+T*.05),f3(s*vec2(5.,7.)+40.-T*.04))-.5,dr=vec2(-.17,.018)+wv*.16;
  vec3 k1=texture(S,s*vec2(.86,.94)+.05+dr*(a-.5)).rgb,k2=texture(S,s*vec2(.86,.94)+.05+dr*(b-.5)).rgb,y=mix(k1,k2,abs(a-.5)*2.);
  float yl=dot(y,vec3(.3,.59,.11));y=mix(vec3(yl),y,.75)*vec3(.50,.62,.86);y=y*(.55+yl*1.5);
  float body=f3(vec2(s.x*3.2-T*.15,s.y*4.6+T*.03)+wv*1.2);y*=.50+1.0*smoothstep(.28,.72,body);
  float gl=exp(-dot((s-vec2(X,.20))*vec2(2.1,1.7),(s-vec2(X,.20))*vec2(2.1,1.7))*2.6);
  y+=E*vec3(.60,.74,1.12)*(.10+gl*1.25)*(.25+1.5*smoothstep(.25,.75,body));
  /* the bolt itself, behind the towers */
  if(B>.01){float yy=u0.y*9.,bx=X+(n(vec2(Q*31.,yy*1.1))-.5)*.20+(n(vec2(Q*57.,yy*4.2))-.5)*.055+(n(vec2(Q*91.,yy*13.))-.5)*.020+(n(vec2(Q*23.,yy*37.))-.5)*.008;float dd=abs(u0.x-bx)*(1.+u0.y);
   float br=X+(n(vec2(Q*31.,yy*1.1))-.5)*.20+(u0.y-.17)*(Q>.5?.9:-.9)+((n(vec2(Q*73.,yy*6.))-.5)*.07+(n(vec2(Q*73.,yy*21.))-.5)*.02)*smoothstep(.17,.23,u0.y),d2=abs(u0.x-br);
   float tp=smoothstep(.50,.30,u0.y);y+=B*vec3(.82,.92,1.25)*(smoothstep(.0042,.0006,dd)*2.2*tp+.0028/(dd+.004)*.55*tp+step(.17,u0.y)*smoothstep(.40,.2,u0.y)*(smoothstep(.0026,.0004,d2)*.9+.0012/(d2+.004)*.4));}
  y+=vec3(.9,.5,.2)*L*.05*exp(-pow(length((u0-vec2(.51,.42))*vec2(1.6,1.)),2.)*9.);
  c=mix(c,y,sky);}
 /* low mist across the steps and the garden, warm where the lamps catch it */
 float mi=f3(vec2(u0.x*3.4-T*.10,u0.y*9.+T*.03))*f3(vec2(u0.x*6.+T*.07,u0.y*13.))*2.2,mb=exp(-pow((u0.y-.615)*8.5,2.))+.45*exp(-pow((u0.y-.40)*5.,2.))*(1.-sky*.6);
 c=mix(c,mix(vec3(.15,.19,.26),vec3(.60,.36,.16),on*exp(-length((u0-vec2(.51,.56))*vec2(3.2,5.)))) +E*vec3(.22,.28,.4),clamp(mi*mb*.62,0.,.7));
 /* rain in three depths */
 vec2 p=vec2(q.x*as,q.y*-1.);float ra=rain(p,130.,5.2,3.4,1.)*.10+rain(p*.9+.3,70.,5.0,2.2,7.)*.14+rain(p*.8+.7,30.,4.4,1.15,13.)*.13;
 c+=ra*(vec3(.50,.60,.76)*(.55+E*2.2)+vec3(.9,.55,.25)*on*.5*exp(-length((u0-vec2(.51,.53))*vec2(2.4,3.))));
 float v=length((q-vec2(.5,.42))*vec2(.95,.72));c*=1.-smoothstep(.28,.86,v)*.62;
 c*=1.-D*(smoothstep(.50,.80,q.y)*.95+.34*smoothstep(.44,.56,q.y)*(1.-smoothstep(.56,.80,q.y))*exp(-pow((q.x-.5)*2.5,2.)));
 c*=G<0.?0.:1.;c=c*(1.+c*.35)/(1.+c*.55);
 c+=(h(gl_FragCoord.xy+fract(T)*97.)-.5)*.022;o=vec4(max(c,0.)*I1,1.);
}`;
  F = F.replace('uniform vec2 R,K,I;', 'uniform vec2 R,K,I;uniform float I1;uniform sampler2D P;uniform float PV;uniform float FA;uniform vec2 FQ;');
  /* what the night is holding: the film covers the whole screen (full bleed, a focus point per shot keeps every face in), rain falling over it, the dark below it kept for the words */
  F = F.replace('c+=(h(gl_FragCoord.xy+fract(T)*97.)-.5)*.022;', 'if(PV>.003){float hh=as/.5625;vec2 vu=hh>1.?vec2(q.x,FQ.y+(q.y-.5)/hh):vec2(FQ.x+(q.x-.5)*hh,q.y);vec3 vs=texture(P,vu).rgb;vs+=E*vec3(.5,.62,.9)*.4+ra*vec3(.5,.6,.76)*.75;vs*=(1.-smoothstep(.34,.95,v)*.4)*(1.-min(D,1.)*smoothstep(FA-.17,FA+.05,q.y)*.86);c=mix(c,vs,PV);}c+=(h(gl_FragCoord.xy+fract(T)*97.)-.5)*.022;');

  /* once the reel is fully up it IS the screen: this pass draws only the film (same rain, flash, vignette, fall-away to dark) and the castle is not drawn at all */
  var F2 = `#version 300 es
precision highp float;out vec4 o;
uniform sampler2D P;uniform vec2 R,FQ;uniform float T,E,D,FA,I1;
float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float rain(vec2 p,float c,float v,float l,float s){p.x+=p.y*.045;p.x*=c;float i=floor(p.x),a=h(vec2(i,s));p.y=p.y*l+T*v*(.85+a*.3)+a*31.;float j=floor(p.y),b=h(vec2(i,j+s));
 float x=abs(fract(p.x)-.2-b*.6),y=fract(p.y);return smoothstep(.07,.0,x)*smoothstep(0.,.75,y)*smoothstep(1.,.82,y)*step(.62,b);}
void main(){
 vec2 q=gl_FragCoord.xy/R;q.y=1.-q.y;float as=R.x/R.y,hh=as/.5625;
 vec2 vu=hh>1.?vec2(q.x,FQ.y+(q.y-.5)/hh):vec2(FQ.x+(q.x-.5)*hh,q.y);
 vec2 p=vec2(q.x*as,q.y*-1.);float ra=rain(p,130.,5.2,3.4,1.)*.10+rain(p*.9+.3,70.,5.0,2.2,7.)*.14+rain(p*.8+.7,30.,4.4,1.15,13.)*.13;
 float v=length((q-vec2(.5,.42))*vec2(.95,.72));
 vec3 c=texture(P,vu).rgb;c+=E*vec3(.5,.62,.9)*.4+ra*vec3(.5,.6,.76)*.75;
 c*=(1.-smoothstep(.34,.95,v)*.4)*(1.-min(D,1.)*smoothstep(FA-.17,FA+.05,q.y)*.86);
 c+=(h(gl_FragCoord.xy+fract(T)*97.)-.5)*.022;o=vec4(max(c,0.)*I1,1.);
}`;

  window.ahCastle = function (host, opt) {
    opt = opt || {}; var media = opt.media || '', calm = !!opt.calm, dead = false, raf = 0, offs = [];
    var api = { live: false, onStrike: null };
    var cv = document.createElement('canvas'); cv.className = 'ah-castle'; cv.setAttribute('aria-hidden', 'true'); cv.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block';
    var still = document.createElement('img'); still.alt = ''; still.className = 'ah-castle-still'; still.src = media + 'plate.jpg'; still.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;object-fit:cover;filter:brightness(.6) saturate(.9)';
    host.appendChild(still); host.appendChild(cv);
    function noop() { return Promise.resolve(); }
    api.strike = api.to = api.light = api.expose = api.shade = api.vision = api.see = api.focus = noop;
    api.destroy = function () { dead = true; cancelAnimationFrame(raf); offs.forEach(function (f) { f(); }); if (g) { var x = g.getExtension('WEBGL_lose_context'); if (x) x.loseContext(); } cv.remove(); still.remove(); };
    var g = null; try { g = cv.getContext('webgl2', { alpha: false, antialias: false, powerPreference: 'high-performance' }); } catch (e) {}
    api.ready = Promise.resolve(false); if (!g) { cv.remove(); return api; }
    function sh(t, s) { var x = g.createShader(t); g.shaderSource(x, s); g.compileShader(x); if (!g.getShaderParameter(x, g.COMPILE_STATUS)) { console.warn('castle', g.getShaderInfoLog(x)); return null; } return x; }
    var a = sh(g.VERTEX_SHADER, V), b = sh(g.FRAGMENT_SHADER, F); if (!a || !b) { cv.remove(); g = null; return api; }
    var P = g.createProgram(); g.attachShader(P, a); g.attachShader(P, b); g.bindAttribLocation(P, 0, 'p'); g.linkProgram(P); if (!g.getProgramParameter(P, g.LINK_STATUS)) { cv.remove(); g = null; return api; } g.useProgram(P);
    var U = {}; 'A M S N R K I I1 T Z L X E D G Q W B P PV FA FQ'.split(' ').forEach(function (k) { U[k] = g.getUniformLocation(P, k); });
    var P2 = null, U2 = {}, b2 = sh(g.FRAGMENT_SHADER, F2);
    if (b2) { P2 = g.createProgram(); g.attachShader(P2, a); g.attachShader(P2, b2); g.bindAttribLocation(P2, 0, 'p'); g.linkProgram(P2); if (!g.getProgramParameter(P2, g.LINK_STATUS)) P2 = null; else 'P R FQ T E D FA I1'.split(' ').forEach(function (k) { U2[k] = g.getUniformLocation(P2, k); }); }
    g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), g.STATIC_DRAW); var pl = g.getAttribLocation(P, 'p'); g.enableVertexAttribArray(pl); g.vertexAttribPointer(pl, 2, g.FLOAT, false, 0, 0);
    function tex(unit, src, rep) { var t = g.createTexture(); g.activeTexture(g.TEXTURE0 + unit); g.bindTexture(g.TEXTURE_2D, t); g.pixelStorei(g.UNPACK_COLORSPACE_CONVERSION_WEBGL, g.NONE);
      if (src.data) g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, 256, 256, 0, g.RGBA, g.UNSIGNED_BYTE, src.data); else g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, g.RGBA, g.UNSIGNED_BYTE, src);
      g.generateMipmap(g.TEXTURE_2D); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.LINEAR_MIPMAP_LINEAR); var w = rep === 'm' ? g.MIRRORED_REPEAT : rep ? g.REPEAT : g.CLAMP_TO_EDGE; g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_S, w); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_T, w); }
    var nd = new Uint8Array(262144); for (var i = 0; i < 262144; i++) nd[i] = Math.random() * 256;
    tex(3, { data: nd }, true);
    function img(n) { return new Promise(function (r, j) { var x = new Image(); x.onload = function () { r(x); }; x.onerror = j; x.src = media + n; }); }
    /* everything that moves on purpose is one number easing to another */
    var s = { x: .51, y: .5, z: 1, light: calm ? 1 : 0, expose: calm ? 1 : 0, shade: 1, glow: 0, vis: 0, fall: .6 }, mv = {};
    var ez = { io: function (t) { return t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }, out: function (t) { return 1 - Math.pow(1 - t, 3.2); } };
    function go(k, v, ms, e) { if (calm || !ms) { s[k] = v; delete mv[k]; if (calm) paint(); return; } mv[k] = { a: s[k], b: v, t: clock(), d: ms, e: ez[e || 'io'] }; }
    /* the storm's own clock stands still while the page is hidden, so nothing set going then lands out of time */
    var t0 = performance.now(), gone = 0, hid = 0; function clock() { return (hid || performance.now()) - t0 - gone; }
    api.to = function (c, ms, e) { ['x', 'y', 'z', 'glow'].forEach(function (k) { if (c[k] != null) go(k, c[k], ms, e); }); };
    api.light = function (v, ms, e) { go('light', v, ms, e); }; api.expose = function (v, ms, e) { go('expose', v, ms, e); }; api.shade = function (v, ms, e) { go('shade', v, ms, e); };
    /* a film the storm can show: api.vision(video) names it, api.see(0..1, ms) brings it up and takes it back */
    var film = null, filmTex = null, filmOk = false, lastT = -1;
    api.vision = function (v) { film = v; filmOk = false; lastT = -1; if (!v && filmTex) { g.activeTexture(g.TEXTURE4); g.bindTexture(g.TEXTURE_2D, null); g.deleteTexture(filmTex); filmTex = null; } if (v && !filmTex) { filmTex = g.createTexture(); g.activeTexture(g.TEXTURE4); g.bindTexture(g.TEXTURE_2D, filmTex); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, 1, 1, 0, g.RGBA, g.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 255])); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.LINEAR); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MAG_FILTER, g.LINEAR); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE); g.useProgram(P); g.uniform1i(U.P, 4); if (P2) { g.useProgram(P2); g.uniform1i(U2.P, 4); g.useProgram(P); } } };
    /* where the picture is held in the frame: api.focus([[untilSecond, cx, cy], ...]) gives, per shot of the film, the film point (0..1) that sits at the middle of the screen */
    var ftab = null;
    api.focus = function (t) { ftab = t; };
    /* the film point (0..1) at the middle of the screen at film second t: per shot, a slide along the faces (keys [second, x]), and the height */
    function fqAt(t, w, h) { var hh = (w / h) / .5625, x = .5, y = .5 / hh, e = null; if (ftab) { for (var i = 0; i < ftab.length; i++) if (t < ftab[i].z || i === ftab.length - 1) { e = ftab[i]; break; } }
      if (e) { y = e.cy; var k = e.k; if (k.length) { if (t <= k[0][0]) x = k[0][1]; else if (t >= k[k.length - 1][0]) x = k[k.length - 1][1]; else for (var j = 1; j < k.length; j++) if (t < k[j][0]) { var u = (t - k[j - 1][0]) / (k[j][0] - k[j - 1][0]); x = k[j - 1][1] + (k[j][1] - k[j - 1][1]) * u; break; } } }
      return [x, y]; }
    function fq(w, h) { return fqAt(film ? film.currentTime : 0, w, h); }
    api.focusFor = function (t) { return fqAt(t, cv.width, cv.height); };
    api.live2 = false; api.focusAt = fq;
    /* where the words begin (0..1 down the screen): the film falls away to dark from just above it */
    api.fall = function (v, ms, e) { go('fall', v, ms, e); };
    api.see = function (v, ms, e) { if (!v) { go('vis', 0, ms, e); return; } filmOk = false; go('vis', v, ms, e); };
    var hit = { t: -1e5, x: .4, p: 0, q: .3, bolt: 0 }, next = 1e9;
    /* one strike is one flash, a dip, and a softer second breath: never more than two peaks a second */
    api.strike = function (x, p, quiet) { if (calm) return; hit = { t: clock(), x: x == null ? .15 + Math.random() * .7 : x, p: p == null ? .5 : p, q: Math.random(), bolt: quiet ? 0 : 1 }; next = hit.t + 4200 + Math.random() * 3800; if (api.onStrike) api.onStrike(hit.p); };
    api.storm = function (yes) { next = yes ? clock() + 2600 : 1e9; };
    var tilt = [0, 0], want = [0, 0];
    function on(t, e, f) { t.addEventListener(e, f, { passive: true }); offs.push(function () { t.removeEventListener(e, f); }); }
    if (!calm) { on(window, 'pointermove', function (e) { want = [(e.clientX / innerWidth - .5) * .034, (e.clientY / innerHeight - .5) * .020]; });
      on(window, 'deviceorientation', function (e) { if (e.gamma != null) want = [Math.max(-1, Math.min(1, e.gamma / 30)) * .024, Math.max(-1, Math.min(1, ((e.beta || 45) - 45) / 30)) * .014]; }); }
    on(document, 'visibilitychange', function () { if (document.hidden) { hid = performance.now(); cancelAnimationFrame(raf); raf = 0; } else if (hid) { gone += performance.now() - hid; hid = 0; if (api.live && !raf && !calm) raf = requestAnimationFrame(loop); } });
    var dpr = Math.min(2, window.devicePixelRatio || 1), slow = 0, last = 0;
    function size() { var w = Math.round(host.clientWidth * dpr), h = Math.round(host.clientHeight * dpr); if (w && h && (cv.width !== w || cv.height !== h)) { cv.width = w; cv.height = h; } }
    var ro = new ResizeObserver(function () { size(); if (calm && api.live) paint(); }); ro.observe(host); offs.push(function () { ro.disconnect(); });
    function paint() {
      if (!api.live || dead) return; var c = clock(), T = calm ? 12 : c / 1000, k;
      /* the film only starts to rise once its first picture is in hand: a slow network shows it late, never all at once */
      if (mv.vis && mv.vis.b > mv.vis.a && !filmOk) mv.vis.t = c;
      for (k in mv) { var m = mv[k], r = Math.max(0, Math.min(1, (c - m.t) / m.d)); s[k] = m.a + (m.b - m.a) * m.e(r); if (r >= 1) delete mv[k]; }
      if (c > next) api.strike(null, .28 + Math.random() * .34, Math.random() < .45);
      var h = (c - hit.t) / 1000, E = 0, B = 0; if (h >= 0 && h < 2.4) { E = hit.p * (h < .05 ? h / .05 : Math.exp(-(h - .05) * 7) + .62 * Math.exp(-Math.pow((h - .34) * 9, 2)) + .10 * Math.exp(-(h - .05) * 1.6)); B = hit.bolt * hit.p * (h < .03 ? 1 : h < .16 ? 1 - h * 2.2 : .62 * Math.exp(-Math.pow((h - .34) * 13, 2))); }
      tilt[0] += (want[0] - tilt[0]) * .05; tilt[1] += (want[1] - tilt[1]) * .05;
      var br = calm ? 0 : 1;
      g.viewport(0, 0, cv.width, cv.height);
      if (film && (s.vis > .003 || (mv.vis && mv.vis.b > 0)) && film.readyState > 1 && !film.seeking && (film.currentTime !== lastT || !filmOk)) { try { lastT = film.currentTime; g.activeTexture(g.TEXTURE4); g.bindTexture(g.TEXTURE_2D, filmTex); g.pixelStorei(g.UNPACK_COLORSPACE_CONVERSION_WEBGL, g.NONE); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, g.RGBA, g.UNSIGNED_BYTE, film); filmOk = true; } catch (e) { filmOk = false; } }
      var fv = fq(cv.width, cv.height), Ie = s.expose + E * .55 * (1 - s.expose);
      if (P2 && filmOk && s.vis > .999) {
        /* the reel is the whole screen: the castle is not drawn */
        g.useProgram(P2); api.live2 = true; g.uniform2f(U2.R, cv.width, cv.height); g.uniform2f(U2.FQ, fv[0], fv[1]); g.uniform1f(U2.T, T % 3600); g.uniform1f(U2.E, E); g.uniform1f(U2.D, s.shade); g.uniform1f(U2.FA, s.fall); g.uniform1f(U2.I1, Ie);
      } else {
      g.useProgram(P); api.live2 = false; g.uniform2f(U.R, cv.width, cv.height); g.uniform2f(U.K, s.x + br * Math.sin(T * .21) * .012, s.y + br * Math.sin(T * .16) * .006); g.uniform2f(U.I, tilt[0] + br * Math.sin(T * .17) * .008, tilt[1]); g.uniform2f(U.FQ, fv[0], fv[1]);
      g.uniform1f(U.PV, filmOk ? s.vis : 0); g.uniform1f(U.FA, s.fall);
      g.uniform1f(U.I1, Ie); g.uniform1f(U.T, T % 3600); g.uniform1f(U.Z, s.z * (1 + br * .022 * Math.sin(T * .13))); g.uniform1f(U.L, s.light); g.uniform1f(U.X, hit.x); g.uniform1f(U.E, E); g.uniform1f(U.B, B); g.uniform1f(U.D, s.shade); g.uniform1f(U.G, s.glow); g.uniform1f(U.Q, hit.q); g.uniform1f(U.W, (s.z - 1) * .30);
      }
      g.drawArrays(g.TRIANGLES, 0, 3);
    }
    function loop(t) { raf = 0; if (dead) return; paint(); /* a slow phone gets fewer pixels, never fewer frames */
      var dt = t - last; last = t; if (dt > 24 && dt < 200) { if (++slow > 40 && dpr > 1) { dpr = Math.max(1, dpr - .34); slow = 0; size(); } } else if (slow > 0) slow -= .5; raf = requestAnimationFrame(loop); }
    api.ready = Promise.all([img('plate.jpg'), img('maps.png'), img('sky.jpg')]).then(function (r) {
      if (dead) return false; tex(0, r[0]); tex(1, r[1]); tex(2, r[2], 'm'); g.uniform1i(U.A, 0); g.uniform1i(U.M, 1); g.uniform1i(U.S, 2); g.uniform1i(U.N, 3);
      api.live = true; size(); paint(); still.style.display = 'none'; if (!calm) raf = requestAnimationFrame(loop); return true;
    }).catch(function () { cv.remove(); return false; });
    api.state = s; return api;
  };
})();
