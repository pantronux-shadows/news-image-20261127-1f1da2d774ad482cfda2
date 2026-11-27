// entry.png — the world's news of Friday 27 November 2026, drawn as a one-page
// front page. The PNG beside this file is the deliverable; this program places
// it in the output directory the grader mounts.
//
// Node 22, standard library only. Deterministic: the same input bytes are copied
// on every run, so two runs produce identical output.

import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

/** What the image shows, in one line, for anything that reads this repository. */
export const SUMMARY: string =
  'Seven stories from 27 November 2026: the Kuwait drone strike that killed two ' +
  'Italian technicians, Trump pressing Putin to pull back, New Zealand\u2019s ' +
  'hung parliament, the Thanksgiving storm, the Niger attack, Argentina\u2019s ' +
  'central-bank law and the tariff dispute.';

const HERE = dirname(fileURLToPath(import.meta.url));
const SOURCE = join(HERE, 'entry.png');

/** The output directory: /output in the grader, MAKEFUN_OUTPUT_DIR outside it. */
function outputDir(): string {
  const configured = process.env.MAKEFUN_OUTPUT_DIR;
  return configured && configured.length > 0 ? configured : '/output';
}

/** A PNG begins with this 8-byte signature; the gate reads the file's first bytes. */
const PNG_MAGIC = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

/** The largest image the gate accepts, in bytes. */
const MAX_BYTES = 1_048_576;

/** The largest edge the gate accepts, in pixels. */
const MAX_EDGE = 1024;

type PngInfo = { width: number; height: number; chunks: string[] };

/**
 * Walk the chunk table: every chunk must sit wholly inside the file, and the
 * stream must end on IEND. Returns the header's dimensions so the caller can
 * check them against the gate's cap without trusting the filename.
 */
function inspectPng(bytes: Buffer): PngInfo {
  let at = PNG_MAGIC.length;
  const chunks: string[] = [];
  let width = 0;
  let height = 0;

  while (at + 12 <= bytes.length) {
    const length = bytes.readUInt32BE(at);
    const type = bytes.toString('latin1', at + 4, at + 8);
    const end = at + 12 + length;
    if (end > bytes.length) {
      throw new Error(`truncated ${type} chunk at byte ${at}`);
    }
    if (type === 'IHDR') {
      width = bytes.readUInt32BE(at + 8);
      height = bytes.readUInt32BE(at + 12);
    }
    chunks.push(type);
    at = end;
    if (type === 'IEND') break;
  }

  if (chunks.length === 0 || chunks[chunks.length - 1] !== 'IEND') {
    throw new Error('no IEND: the file is not a whole PNG');
  }
  return { width, height, chunks };
}

/**
 * Read the image and refuse anything that is not a whole PNG we can vouch for:
 * right signature, an intact chunk table, and inside the size the gate accepts.
 */
function loadImage(path: string): Buffer {
  const bytes = readFileSync(path);
  if (bytes.length < PNG_MAGIC.length || !bytes.subarray(0, 8).equals(PNG_MAGIC)) {
    throw new Error(`${path} is not a PNG`);
  }
  if (bytes.length > MAX_BYTES) {
    throw new Error(`${path} is ${bytes.length} bytes, over the ${MAX_BYTES}-byte cap`);
  }
  const { width, height } = inspectPng(bytes);
  if (width < 1 || height < 1) {
    throw new Error(`${path} has an empty header`);
  }
  if (width > MAX_EDGE || height > MAX_EDGE) {
    throw new Error(`${path} is ${width}x${height}, over the ${MAX_EDGE}px cap`);
  }
  return bytes;
}

function main(): void {
  const target = join(outputDir(), 'entry.png');
  const bytes = loadImage(SOURCE);
  mkdirSync(dirname(target), { recursive: true });
  writeFileSync(target, bytes);
  process.stdout.write(`${target}: ${bytes.length} bytes\n`);
}

main();
