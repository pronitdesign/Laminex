// Extrai TODOS os frames do vídeo (sem cortar nem redimensionar proporção) em WebP.
// Uso: npm run frames -- /caminho/video.mp4
import { spawn } from "node:child_process";
import { mkdirSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { cpus } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import ffmpeg from "ffmpeg-static";
import ffprobe from "ffprobe-static";

const input = process.argv[2];
if (!input) throw new Error("Informe o caminho do vídeo: npm run frames -- video.mp4");

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const out = path.join(root, "public", "frames");
const SIZES = [
  { name: "desktop", width: 1920, quality: 84 },
  { name: "mobile", width: 1280, quality: 78 },
];

const run = (cmd, args) =>
  new Promise((ok, fail) => {
    const p = spawn(cmd, args, { stdio: ["ignore", "pipe", "inherit"] });
    let text = "";
    p.stdout.on("data", (d) => (text += d));
    p.on("close", (code) => (code ? fail(new Error(`${cmd} saiu com ${code}`)) : ok(text)));
  });

const probe = JSON.parse(
  await run(ffprobe.path, [
    "-v", "error", "-select_streams", "v:0", "-count_packets",
    "-show_entries", "stream=nb_read_packets,r_frame_rate,width,height", "-of", "json", input,
  ]),
).streams[0];
const total = Number(probe.nb_read_packets);
const [num, den] = probe.r_frame_rate.split("/").map(Number);
const fps = num / den;

SIZES.forEach((s) => mkdirSync(path.join(out, s.name), { recursive: true }));

// Divide o vídeo em trechos e codifica em paralelo, deixando 2 núcleos livres.
const jobs = Math.max(1, Math.min(6, cpus().length - 2));
const size = Math.ceil(total / jobs);
await Promise.all(
  Array.from({ length: jobs }, (_, j) => {
    const start = j * size;
    const count = Math.min(size, total - start);
    // Meio frame antes: garante que o primeiro frame decodificado é exatamente `start`.
    const seek = start ? ["-ss", String((start - 0.5) / fps)] : [];
    const labels = SIZES.map((_, i) => `[s${i}]`).join("");
    const graph = [
      `[0:v]split=${SIZES.length}${labels}`,
      ...SIZES.map((s, i) => `[s${i}]scale=${s.width}:-2:flags=lanczos:in_color_matrix=bt709,format=bgra[o${i}]`),
    ].join(";");
    return run(ffmpeg, [
      "-v", "error", "-y", "-threads", "2", ...seek, "-i", input, "-filter_complex", graph,
      ...SIZES.flatMap((s, i) => [
        "-map", `[o${i}]`, "-fps_mode", "passthrough", "-frames:v", String(count),
        "-c:v", "libwebp", "-quality", String(s.quality), "-compression_level", "4",
        "-start_number", String(start), path.join(out, s.name, "%04d.webp"),
      ]),
    ]);
  }),
);

for (const s of SIZES) {
  const dir = path.join(out, s.name);
  const files = readdirSync(dir).filter((f) => f.endsWith(".webp"));
  if (files.length !== total) throw new Error(`${s.name}: ${files.length} de ${total} frames`);
  const mb = files.reduce((a, f) => a + statSync(path.join(dir, f)).size, 0) / 1e6;
  console.log(`${s.name}: ${files.length} frames, ${mb.toFixed(1)} MB`);
}
writeFileSync(
  path.join(root, "lib", "frames.json"),
  JSON.stringify({ total, fps, width: probe.width, height: probe.height }, null, 2) + "\n",
);
