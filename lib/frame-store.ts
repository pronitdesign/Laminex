import { TOTAL } from "./timeline";

const VERSION = 1;
const NETWORK_SLOTS = 6;
const DECODE_SLOTS = 4;
/** Frames que precisam existir antes de abrir o site (primeiro segundo e meio do vídeo). */
const FIRST = 36;

/**
 * Guarda os 721 frames comprimidos (leves) e mantém decodificados só os que estão
 * perto do scroll. Assim a memória fica estável do início ao fim.
 */
export class FrameStore {
  private blobs: (Blob | undefined)[] = new Array(TOTAL);
  private state = new Uint8Array(TOTAL); // 0 a buscar, 1 buscando, 2 pronto, 3 falhou
  private tries = new Uint8Array(TOTAL);
  private bitmaps = new Map<number, ImageBitmap>();
  private decoding = new Set<number>();
  private active = 0;
  private head = 0;
  private dir = 1;
  private stride = 1;
  private abort = new AbortController();
  private onReady?: () => void;

  constructor(
    private set: "desktop" | "mobile",
    private capacity: number,
    private onProgress: (p: number) => void,
  ) {}

  start() {
    return new Promise<void>((resolve) => {
      this.onReady = resolve;
      for (let i = 0; i < NETWORK_SLOTS; i++) this.pump();
    });
  }

  /** Informa a posição atual para reordenar downloads e decodificação. */
  seek(frame: number, velocity: number) {
    this.head = Math.floor(frame);
    if (Math.abs(velocity) > 0.01) this.dir = Math.sign(velocity);
    this.stride = Math.min(8, Math.max(1, Math.round(Math.abs(velocity))));
    this.decodeAround();
  }

  exact(i: number) {
    return this.bitmaps.get(i);
  }

  /** O frame decodificado mais próximo, para nunca haver tela vazia. */
  nearest(i: number, reach = 60): [number, ImageBitmap] | undefined {
    for (let d = 0; d <= reach; d++) {
      const a = this.bitmaps.get(i - d * this.dir);
      if (a) return [i - d * this.dir, a];
      const b = this.bitmaps.get(i + d * this.dir);
      if (b) return [i + d * this.dir, b];
    }
  }

  dispose() {
    this.abort.abort();
    this.bitmaps.forEach((b) => b.close());
    this.bitmaps.clear();
  }

  private nextToFetch() {
    for (let i = 0; i < FIRST; i++) if (!this.state[i]) return i;
    // Malha esparsa: qualquer salto pela navegação já encontra algo próximo.
    for (let i = 0; i < TOTAL; i += 12) if (!this.state[i]) return i;
    for (let d = 0; d < TOTAL; d++) {
      const a = this.head + d * this.dir;
      const b = this.head - d * this.dir;
      if (a >= 0 && a < TOTAL && !this.state[a]) return a;
      if (b >= 0 && b < TOTAL && !this.state[b]) return b;
    }
    return -1;
  }

  private async pump() {
    if (this.abort.signal.aborted || this.active >= NETWORK_SLOTS) return;
    const i = this.nextToFetch();
    if (i < 0) return;
    this.active++;
    this.state[i] = 1;
    try {
      const url = `/frames/${this.set}/${String(i).padStart(4, "0")}.webp?v=${VERSION}`;
      const res = await fetch(url, { signal: this.abort.signal });
      if (!res.ok) throw new Error(String(res.status));
      this.blobs[i] = await res.blob();
      this.state[i] = 2;
    } catch {
      this.state[i] = ++this.tries[i] < 3 ? 0 : 3;
    }
    this.active--;
    if (this.abort.signal.aborted) return;
    this.report();
    this.decodeAround();
    this.pump();
  }

  private report() {
    if (!this.onReady) return;
    let settled = 0;
    for (let i = 0; i < FIRST; i++) if (this.state[i] >= 2) settled++;
    this.onProgress(settled / FIRST);
    if (settled === FIRST && this.bitmaps.size > 0) {
      this.onReady();
      this.onReady = undefined;
    }
  }

  private decodeAround() {
    const ahead = Math.floor(this.capacity * 0.6);
    const wanted: number[] = [this.head, this.head + 1];
    // Malha fixa: em velocidade, os frames pedidos agora continuam úteis nos próximos quadros.
    const grid = Math.round(this.head / this.stride) * this.stride;
    for (let k = 1; k <= ahead; k++) wanted.push(grid + k * this.dir * this.stride);
    for (let k = 1; k < this.capacity - ahead - 4; k++) wanted.push(this.head - k * this.dir);
    for (const i of wanted) {
      if (this.decoding.size >= DECODE_SLOTS) return;
      const blob = this.blobs[i];
      if (blob && !this.bitmaps.has(i) && !this.decoding.has(i)) this.decode(i, blob);
    }
  }

  private async decode(i: number, blob: Blob) {
    this.decoding.add(i);
    try {
      const bitmap = await createImageBitmap(blob, { premultiplyAlpha: "none", colorSpaceConversion: "none" });
      if (this.abort.signal.aborted) return bitmap.close();
      this.bitmaps.set(i, bitmap);
      this.evict();
    } catch {
      this.blobs[i] = undefined;
      this.state[i] = 3;
    } finally {
      this.decoding.delete(i);
    }
    this.report();
    this.decodeAround();
  }

  private evict() {
    while (this.bitmaps.size > this.capacity) {
      let far = -1;
      let score = -1;
      for (const i of this.bitmaps.keys()) {
        const d = i - this.head;
        // Frames que já ficaram para trás saem primeiro.
        const s = d * this.dir < 0 ? -d * this.dir * 1.6 * this.stride : d * this.dir;
        if (s > score) [score, far] = [s, i];
      }
      this.bitmaps.get(far)?.close();
      this.bitmaps.delete(far);
    }
  }
}
