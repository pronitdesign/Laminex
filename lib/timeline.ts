import film from "./frames.json";

/** Duração em segundos entre o primeiro e o último frame. Tudo no site é medido nesse relógio. */
export const DURATION = (film.total - 1) / film.fps;
export const FPS = film.fps;
export const TOTAL = film.total;
export const FILM_ASPECT = film.width / film.height;

/** Pontos de parada usados pela navegação, já com o texto de cada seção visível. */
export const STOPS = { overview: 0, engineering: 11.9, design: 23.7, buy: DURATION } as const;
export type Stop = keyof typeof STOPS;

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));

/**
 * Progresso do scroll para tempo do vídeo. Cada seção ocupa exatamente 1/3 do scroll.
 * Na abertura o vídeo parte devagar, para o aparelho girar com calma.
 * Na Engenharia o tempo desacelera no meio (vista explodida) sem quebra de velocidade nas bordas.
 */
export function timeAt(progress: number) {
  const s = clamp(progress) * 3;
  let x = s;
  if (s < 1) x = s - 0.65 * s * (1 - s) ** 2;
  if (s > 1 && s < 2) {
    const u = s - 1;
    x = 1 + u + 0.22 * (Math.sin(2 * Math.PI * u) / (2 * Math.PI) - Math.sin(4 * Math.PI * u) / (4 * Math.PI));
  }
  return (x / 3) * DURATION;
}

export function progressAt(time: number) {
  let a = 0;
  let b = 1;
  for (let i = 0; i < 24; i++) {
    const m = (a + b) / 2;
    if (timeAt(m) < time) a = m;
    else b = m;
  }
  return b;
}

/** Interpolação Catmull-Rom sobre chaves [tempo, ...valores]. */
export function sample(keys: readonly (readonly number[])[], t: number): number[] {
  const last = keys.length - 1;
  if (t <= keys[0][0]) return keys[0].slice(1);
  if (t >= keys[last][0]) return keys[last].slice(1);
  let i = 0;
  while (keys[i + 1][0] < t) i++;
  const p0 = keys[Math.max(0, i - 1)];
  const p1 = keys[i];
  const p2 = keys[i + 1];
  const p3 = keys[Math.min(last, i + 2)];
  const h = p2[0] - p1[0];
  const u = (t - p1[0]) / h;
  return p1.slice(1).map((v1, k) => {
    const n = k + 1;
    const m1 = i === 0 ? 0 : ((p2[n] - p0[n]) / (p2[0] - p0[0])) * h;
    const m2 = i + 1 === last ? 0 : ((p3[n] - p1[n]) / (p3[0] - p1[0])) * h;
    const u2 = u * u;
    const u3 = u2 * u;
    return (2 * u3 - 3 * u2 + 1) * v1 + (u3 - 2 * u2 + u) * m1 + (-2 * u3 + 3 * u2) * p2[n] + (u3 - u2) * m2;
  });
}

/**
 * Câmera virtual para telas em pé: [tempo, centro x do produto, fração visível da largura, centro y na tela].
 * Acompanha o produto e abre para o quadro inteiro na vista explodida.
 */
const PORTRAIT_CAMERA = [
  [0, 0.69, 0.58, 0.315],
  [1.5, 0.66, 0.62, 0.33],
  [3, 0.6, 0.78, 0.38],
  [4.5, 0.52, 0.84, 0.4],
  [6.5, 0.52, 0.84, 0.4],
  [8, 0.55, 0.88, 0.38],
  [9, 0.55, 0.88, 0.36],
  [10.5, 0.56, 0.84, 0.34],
  [12, 0.5, 0.78, 0.34],
  [13.2, 0.5, 0.96, 0.36],
  [14, 0.5, 1, 0.38],
  [17, 0.5, 1, 0.38],
  [18, 0.47, 0.84, 0.38],
  [19.2, 0.48, 0.8, 0.38],
  [20.2, 0.46, 0.96, 0.4],
  [21.5, 0.5, 1, 0.38],
  [22.5, 0.54, 0.84, 0.36],
  [23.5, 0.63, 0.7, 0.34],
  [25, 0.68, 0.64, 0.33],
  [26.5, 0.7, 0.6, 0.32],
  [28, 0.68, 0.58, 0.32],
] as const;

/** angle em radianos, girando em torno do centro do quadro. */
export type Rect = { x: number; y: number; w: number; h: number; angle: number; hero: number };

/** Instante em que a câmera da abertura termina de virar o quadro do vídeo. */
const HERO_END = 2;
/** O aparelho no primeiro frame: centro e comprimento em fração do quadro. */
const RAZOR = { x: 0.646, y: 0.485, length: 901 / 1920 };

/** Abertura: o aparelho de ponta a ponta. Deitado em telas largas, em diagonal nas telas em pé. */
function heroCamera(vw: number, vh: number) {
  if (vw >= vh) {
    const length = Math.min(vw * 0.96, vh * 1.75);
    // Celular deitado: encosta à direita para as lâminas não passarem atrás do logo.
    const x = vh < 520 ? vw - length * 0.5 : vw * 0.508;
    return { x, y: vh * 0.41, w: length / RAZOR.length, angle: (-107 * Math.PI) / 180 };
  }
  return { x: vw * 0.5, y: vh * 0.352, w: Math.min(vw * 1.4, vh * 0.58) / RAZOR.length, angle: (24 * Math.PI) / 180 };
}

/** Onde o quadro do vídeo cai na tela, em px. Em telas deitadas: sempre inteiro, nunca cortado. */
export function filmRect(vw: number, vh: number, t: number): Rect {
  const base = baseRect(vw, vh, t);
  if (t >= HERO_END) return { ...base, angle: 0, hero: 0 };
  const u = t / HERO_END;
  const k = u * u * (3 - 2 * u);
  const from = heroCamera(vw, vh);
  const w = from.w * (base.w / from.w) ** k;
  const h = w / FILM_ASPECT;
  const angle = from.angle * (1 - k);
  // O ponto que viaja pela tela é o centro do aparelho, não o do quadro.
  const px = from.x + (base.x + RAZOR.x * base.w - from.x) * k;
  const py = from.y + (base.y + RAZOR.y * base.h - from.y) * k;
  const dx = (RAZOR.x - 0.5) * w;
  const dy = (RAZOR.y - 0.5) * h;
  const cx = px - (dx * Math.cos(angle) - dy * Math.sin(angle));
  const cy = py - (dx * Math.sin(angle) + dy * Math.cos(angle));
  return { x: cx - w / 2, y: cy - h / 2, w, h, angle, hero: 1 - k };
}

function baseRect(vw: number, vh: number, t: number) {
  if (vw >= vh) {
    const w = Math.min(vw, vh * FILM_ASPECT);
    const h = w / FILM_ASPECT;
    return { x: (vw - w) / 2, y: (vh - h) / 2, w, h };
  }
  const [cx, visible, cy] = sample(PORTRAIT_CAMERA, t);
  // Em telas baixas o quadro encolhe para sobrar espaço ao texto.
  const w = Math.min(vw / visible, vh * 0.43 * FILM_ASPECT);
  const h = w / FILM_ASPECT;
  return { x: vw / 2 - cx * w, y: cy * vh - h / 2, w, h };
}

/** Marcadores presos às peças: [tempo, x, y] em fração do quadro. */
export const TRACKS = {
  blades: [
    [13.5, 0.38, 0.35], [14, 0.33, 0.32], [14.5, 0.315, 0.32], [15, 0.29, 0.34], [15.5, 0.275, 0.34],
    [16, 0.265, 0.29], [16.5, 0.27, 0.23], [17, 0.27, 0.22], [17.5, 0.26, 0.22], [18, 0.27, 0.3],
    [18.5, 0.37, 0.36], [19, 0.36, 0.34],
  ],
  strip: [
    [13.5, 0.6, 0.27], [14, 0.617, 0.27], [14.5, 0.625, 0.29], [15, 0.614, 0.3], [15.5, 0.597, 0.3],
    [16, 0.565, 0.29], [16.5, 0.51, 0.26], [17, 0.484, 0.21], [17.5, 0.46, 0.17], [18, 0.46, 0.24],
    [18.5, 0.52, 0.31], [19, 0.55, 0.3],
  ],
  pivot: [
    [13.5, 0.52, 0.5], [14, 0.54, 0.51], [14.5, 0.54, 0.52], [15, 0.53, 0.53], [15.5, 0.53, 0.53],
    [16, 0.515, 0.555], [16.5, 0.51, 0.54], [17, 0.49, 0.53], [17.5, 0.485, 0.51], [18, 0.5, 0.49],
    [18.5, 0.52, 0.5], [19, 0.51, 0.56],
  ],
  joint: [[20, 0.45, 0.48], [20.5, 0.43, 0.42], [21, 0.43, 0.36], [21.5, 0.46, 0.3], [22, 0.47, 0.2]],
  body: [[21.5, 0.5, 0.44], [22, 0.485, 0.36], [22.5, 0.49, 0.31], [23, 0.51, 0.31], [23.5, 0.54, 0.3]],
  grip: [[23, 0.655, 0.67], [23.5, 0.61, 0.67], [24, 0.57, 0.69], [24.5, 0.58, 0.67], [25, 0.58, 0.66], [25.5, 0.62, 0.66]],
  finish: [[24.5, 0.59, 0.38], [25, 0.63, 0.375], [25.5, 0.664, 0.36], [26, 0.6875, 0.36], [26.5, 0.6875, 0.35]],
} as const;
export type TrackId = keyof typeof TRACKS;
