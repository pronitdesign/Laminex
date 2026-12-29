import * as THREE from "three";
import type { FrameStore } from "./frame-store";
import { FPS, TOTAL, type Rect } from "./timeline";

const vertex = /* glsl */ `
  void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }
`;

const fragment = /* glsl */ `
  uniform sampler2D uA;
  uniform sampler2D uB;
  uniform float uMix;
  uniform vec4 uRect;
  uniform vec2 uRot;
  uniform vec2 uRes;
  uniform vec2 uTexel;
  uniform float uTime;
  uniform vec2 uPointer;
  uniform float uLight;
  uniform float uReveal;
  uniform float uFeather;

  float hash(vec2 p) {
    vec3 q = fract(vec3(p.xyx) * 0.1031);
    q += dot(q, q.yzx + 33.33);
    return fract((q.x + q.y) * q.z);
  }

  vec3 film(vec2 uv, float lod) {
    vec3 a = textureLod(uA, uv, lod).rgb;
    return uMix > 0.001 ? mix(a, textureLod(uB, uv, lod).rgb, uMix) : a;
  }

  void main() {
    vec2 px = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y);
    vec2 q0 = px - uRect.xy - uRect.zw * 0.5;
    vec2 uv = vec2(q0.x * uRot.x + q0.y * uRot.y, q0.y * uRot.x - q0.x * uRot.y) / uRect.zw + 0.5;
    vec2 over = max(max(-uv, uv - 1.0), 0.0) * uRect.zw;
    float dist = length(over);
    float n = hash(px + fract(uTime) * 311.0);
    vec3 col;
    // Quando sobra tela acima e abaixo, topo e base do quadro se dissolvem na luz do cenário.
    float edge = uFeather > 0.0 ? smoothstep(0.0, uFeather, min(uv.y, 1.0 - uv.y)) : 1.0;

    if (dist < 0.5 && edge < 1.0) {
      float soft = (1.0 - edge) * 0.028;
      col = vec3(0.0);
      for (int i = 0; i < 12; i++) {
        float a = float(i) * 2.39996 + n * 6.2831;
        float q = sqrt((float(i) + 0.5) / 12.0) * soft;
        vec2 s = uv + vec2(cos(a), sin(a) * 1.78) * q;
        col += film(1.0 - abs(1.0 - abs(s)), (1.0 - edge) * 3.0);
      }
      col /= 12.0;
    } else if (dist < 0.5) {
      col = film(uv, 0.0);
      // Deband: nas áreas lisas do fundo troca o degrau de cor por uma média com ruído.
      float a = n * 6.2831;
      vec2 r = vec2(cos(a), sin(a)) * uTexel * (8.0 + 22.0 * hash(px.yx + 7.0));
      vec3 avg = (film(uv + r, 0.0) + film(uv - r, 0.0) + film(uv + r.yx, 0.0) + film(uv - r.yx, 0.0)) * 0.25;
      vec3 diff = abs(avg - col);
      col = mix(avg, col, smoothstep(0.008, 0.02, max(diff.r, max(diff.g, diff.b))));
    } else {
      // Fora do quadro: a luz do cenário continua, espelhada, desfocando até o preto.
      vec2 m = clamp(mix(uv, mix(-uv, 2.0 - uv, step(1.0, uv)), step(0.5 / uRect.zw, max(-uv, uv - 1.0))), 0.0, 1.0);
      float k = dist / min(uRect.z, uRect.w);
      float base = uFeather > 0.0 ? 1.0 : 0.0;
      float lod = min(6.0, 1.0 + base * 2.0 + k * 40.0);
      float radius = min(0.16, base * 0.028 + k * 0.9);
      col = vec3(0.0);
      for (int i = 0; i < 12; i++) {
        float a = float(i) * 2.39996 + n * 6.2831;
        float q = sqrt((float(i) + 0.5) / 12.0) * radius;
        col += film(clamp(m + vec2(cos(a), sin(a) * 1.78) * q, 0.0, 1.0), lod);
      }
      col = mix(vec3(0.0196), col / 12.0, exp(-k * 3.2));
    }

    col = mix(vec3(0.0196), col, mix(0.55, 1.0, edge));

    // Luz de estúdio que segue o cursor: só realça o que já reflete.
    float d = distance(px, uPointer) / uRes.y;
    col += col * exp(-d * d * 14.0) * uLight;

    col += (n - 0.5) * 0.022;
    gl_FragColor = vec4(mix(vec3(0.0), col, uReveal), 1.0);
  }
`;

const dustVertex = /* glsl */ `
  attribute vec3 seed;
  uniform float uTime;
  uniform float uFilm;
  uniform float uDpr;
  uniform vec2 uParallax;
  varying float vAlpha;
  void main() {
    float depth = mix(0.25, 1.0, seed.z);
    vec2 p = seed.xy;
    p.y = fract(p.y + uFilm * 0.045 * depth + uTime * 0.004 * depth);
    p.x = fract(p.x + sin(uTime * 0.12 + seed.y * 40.0) * 0.012);
    p += uParallax * depth * 0.02;
    gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
    gl_PointSize = mix(1.5, 5.0, depth * depth) * uDpr;
    vAlpha = mix(0.5, 0.16, depth) * (0.55 + 0.45 * sin(uTime * 0.7 + seed.x * 60.0));
  }
`;

const dustFragment = /* glsl */ `
  uniform float uReveal;
  varying float vAlpha;
  void main() {
    float d = length(gl_PointCoord - 0.5) * 2.0;
    gl_FragColor = vec4(vec3(1.0, 0.72, 0.74), smoothstep(1.0, 0.0, d) * vAlpha * uReveal);
  }
`;

type Slot = { texture: THREE.Texture; frame: number; used: number };

export class Film {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.Camera();
  private slots: Slot[] = [];
  private clock = 0;
  private uploads = 0;
  private dpr = 1;
  private uniforms;
  private dust;

  constructor(canvas: HTMLCanvasElement, private store: FrameStore) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: "high-performance" });
    this.renderer.autoClear = false;

    for (let i = 0; i < 6; i++) {
      const texture = new THREE.Texture();
      texture.flipY = false;
      texture.colorSpace = THREE.NoColorSpace;
      texture.minFilter = THREE.LinearMipmapLinearFilter;
      texture.magFilter = THREE.LinearFilter;
      texture.generateMipmaps = true;
      this.slots.push({ texture, frame: -1, used: 0 });
    }

    this.uniforms = {
      uA: { value: this.slots[0].texture },
      uB: { value: this.slots[1].texture },
      uMix: { value: 0 },
      uRect: { value: new THREE.Vector4() },
      uRot: { value: new THREE.Vector2(1, 0) },
      uRes: { value: new THREE.Vector2(1, 1) },
      uTexel: { value: new THREE.Vector2(1, 1) },
      uTime: { value: 0 },
      uPointer: { value: new THREE.Vector2(-9999, -9999) },
      uLight: { value: 0 },
      uReveal: { value: 0 },
      uFeather: { value: 0 },
    };
    const quad = new THREE.Mesh(
      new THREE.PlaneGeometry(2, 2),
      new THREE.ShaderMaterial({ vertexShader: vertex, fragmentShader: fragment, uniforms: this.uniforms, depthTest: false, depthWrite: false }),
    );
    quad.frustumCulled = false;

    const count = 64;
    const seeds = new Float32Array(count * 3).map(() => Math.random());
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(count * 3), 3));
    geometry.setAttribute("seed", new THREE.BufferAttribute(seeds, 3));
    this.dust = {
      uTime: this.uniforms.uTime,
      uReveal: this.uniforms.uReveal,
      uFilm: { value: 0 },
      uDpr: { value: 1 },
      uParallax: { value: new THREE.Vector2() },
    };
    const points = new THREE.Points(
      geometry,
      new THREE.ShaderMaterial({
        vertexShader: dustVertex, fragmentShader: dustFragment, uniforms: this.dust,
        transparent: true, blending: THREE.AdditiveBlending, depthTest: false, depthWrite: false,
      }),
    );
    points.frustumCulled = false;
    points.renderOrder = 1;
    this.scene.add(quad, points);

    canvas.addEventListener("webglcontextrestored", this.forget);
  }

  /** Usado pela animação de abertura. */
  get reveal() {
    return this.uniforms.uReveal.value;
  }
  set reveal(v: number) {
    this.uniforms.uReveal.value = v;
  }

  resize(w: number, h: number) {
    // O vídeo tem 1920 px de largura: desenhar muito acima disso só gasta placa de vídeo. O texto é HTML e segue nítido.
    this.dpr = Math.min(window.devicePixelRatio || 1, 2, Math.max(1, 2200 / w));
    this.renderer.setPixelRatio(this.dpr);
    this.renderer.setSize(w, h, false);
    this.uniforms.uRes.value.set(Math.floor(w * this.dpr), Math.floor(h * this.dpr));
    this.dust.uDpr.value = this.dpr;
  }

  /** frame pode ser fracionário: o shader funde os dois vizinhos. */
  render(frame: number, time: number, rect: Rect, pointer: { x: number; y: number; light: number }, velocity: number) {
    this.clock++;
    this.uploads = 0;
    // Rápido, cada quadro já mostra um frame novo: fundir dois só dobraria o envio de textura.
    if (Math.abs(velocity) > 0.9) frame = Math.round(frame);
    const i = Math.min(TOTAL - 1, Math.floor(frame));
    const frac = frame - i;
    const a = this.store.exact(i);
    const b = frac > 0.001 ? this.store.exact(i + 1) : undefined;
    const u = this.uniforms;

    if (a && (b || frac <= 0.001)) {
      u.uA.value = this.upload(i, a);
      if (b) u.uB.value = this.upload(i + 1, b);
      u.uMix.value = b ? frac : 0;
    } else {
      const near = this.store.nearest(Math.round(frame));
      if (near) {
        u.uA.value = this.upload(near[0], near[1]);
        u.uMix.value = 0;
      }
    }

    // Adianta o próximo frame em um quadro ocioso, para nunca enviar dois de uma vez.
    if (!this.uploads && Math.abs(velocity) > 0.004) {
      const next = velocity > 0 ? i + 2 : i - 1;
      const bitmap = this.store.exact(next);
      if (bitmap) this.upload(next, bitmap);
    }

    const s = this.dpr;
    u.uRect.value.set(rect.x * s, rect.y * s, rect.w * s, rect.h * s);
    u.uRot.value.set(Math.cos(rect.angle), Math.sin(rect.angle));
    u.uPointer.value.set(pointer.x * s, pointer.y * s);
    // Na abertura e no final o produto cabe inteiro no quadro: a transição fica mínima para não tocar nele.
    const t = frame / FPS;
    const closeUp = Math.min(1, Math.max(0, Math.min((t - 0.8) / 1.4, (27.6 - t) / 1.4)));
    const feather = Math.min(0.1, (Math.max(0, rect.y) / rect.h) * 0.8) * (0.3 + 0.7 * closeUp);
    u.uFeather.value = feather + (0.075 - feather) * Math.min(1, rect.hero * 6);
    u.uLight.value = pointer.light;
    u.uTime.value = time;
    this.dust.uFilm.value = t;
    this.dust.uParallax.value.set(
      pointer.light ? pointer.x / window.innerWidth - 0.5 : 0,
      pointer.light ? 0.5 - pointer.y / window.innerHeight : 0,
    );
    this.renderer.render(this.scene, this.camera);
  }

  dispose() {
    this.renderer.domElement.removeEventListener("webglcontextrestored", this.forget);
    this.slots.forEach((s) => s.texture.dispose());
    this.scene.traverse((o) => {
      if (o instanceof THREE.Mesh || o instanceof THREE.Points) {
        o.geometry.dispose();
        (o.material as THREE.Material).dispose();
      }
    });
    this.renderer.dispose();
  }

  private forget = () => this.slots.forEach((s) => (s.frame = -1));

  private upload(frame: number, bitmap: ImageBitmap) {
    let slot = this.slots.find((s) => s.frame === frame);
    if (!slot) {
      slot = this.slots.reduce((x, y) => (x.used <= y.used ? x : y));
      slot.frame = frame;
      this.uploads++;
      slot.texture.image = bitmap;
      slot.texture.needsUpdate = true;
      // Envia agora: o bitmap pode ser descartado do cache depois deste quadro.
      this.renderer.initTexture(slot.texture);
      this.uniforms.uTexel.value.set(1 / bitmap.width, 1 / bitmap.height);
    }
    slot.used = this.clock;
    return slot.texture;
  }
}
