// Cutest Dog Picture Showdown — entry program
// Ships one AI-generated portrait of a cream puppy in a yellow raincoat
// and writes it to the grader's output path as /output/entry.png.
import * as fs from "node:fs";
import * as path from "node:path";
import { fileURLToPath } from "node:url";

// ESM has no __dirname; derive the entry's own folder from its module URL.
const entryDir = path.dirname(fileURLToPath(import.meta.url));

const entryConfig = {
  // The portrait we generated ourselves: one clear subject, no caption.
  sourceImage: path.join(entryDir, "assets", "dog.jpg"),
  outputName: "entry.png",
  maxBytes: 1_048_576,
  expectedWidth: 1024,
  expectedHeight: 1024,
  // JPEG magic bytes: the gate accepts a whole PNG or JPEG at this path.
  jpegMagic: Buffer.from([0xff, 0xd8, 0xff]),
};

function resolveOutputDir(): string {
  const fromEnv = process.env.MAKEFUN_OUTPUT_DIR;
  if (fromEnv && fromEnv.trim().length > 0) return fromEnv;
  return path.join(process.cwd(), "output");
}

// Read the two-byte big-endian dimension fields out of a JPEG SOF0/SOF2 frame.
function readJpegDimensions(buf: Buffer): { width: number; height: number } {
  let offset = 2;
  while (offset + 9 < buf.length) {
    if (buf[offset] !== 0xff) throw new Error("not a JPEG stream");
    const marker = buf[offset + 1];
    const segmentLen = buf.readUInt16BE(offset + 2);
    if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) {
      return { height: buf.readUInt16BE(offset + 5), width: buf.readUInt16BE(offset + 7) };
    }
    offset += 2 + segmentLen;
  }
  throw new Error("no JPEG frame header found");
}

function validate(portrait: Buffer): { width: number; height: number } {
  // Gate mirror: whole JPEG, at most 1 MiB, exactly 1024x1024.
  if (portrait.length === 0) throw new Error("portrait is empty");
  if (portrait.length > entryConfig.maxBytes) {
    throw new Error(`portrait is ${portrait.length} bytes, over the 1 MiB gate`);
  }
  if (!portrait.subarray(0, 3).equals(entryConfig.jpegMagic)) {
    throw new Error("portrait is not a JPEG image");
  }
  const dims = readJpegDimensions(portrait);
  if (dims.width !== entryConfig.expectedWidth || dims.height !== entryConfig.expectedHeight) {
    throw new Error(`portrait is ${dims.width}x${dims.height}, gate needs 1024x1024`);
  }
  return dims;
}

function main(): void {
  const portrait = fs.readFileSync(entryConfig.sourceImage);
  const dims = validate(portrait);
  const outDir = resolveOutputDir();
  fs.mkdirSync(outDir, { recursive: true });
  const outPath = path.join(outDir, entryConfig.outputName);
  fs.writeFileSync(outPath, portrait);
  const written = fs.statSync(outPath);
  console.log(`wrote ${outPath} (${dims.width}x${dims.height}, ${written.size} bytes)`);
}

main();
