// Packs the 15 optimized KayKit CC0 GLBs into a single atomic gzipped archive: public/assets/models.cwp
// Binary format (uncompressed): [u32LE count] repeated { [u16LE nameLen][utf8 name][u32LE byteLen][raw bytes] }
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, "..");
const srcDir = path.join(root, "public/assets/models");
const outFile = path.join(root, "public/assets/models.cwp");

const MODELS = [
  "knight",
  "barbarian",
  "mage",
  "rogue",
  "ranger",
  "skeleton_minion",
  "skeleton_warrior",
  "skeleton_rogue",
  "skeleton_mage",
  "barrel_large",
  "chest_gold",
  "pillar_decorated",
  "torch_lit",
  "banner_red",
  "banner_blue",
];

const chunks = [];
const header = Buffer.alloc(4);
header.writeUInt32LE(MODELS.length, 0);
chunks.push(header);

let totalRaw = 0;
for (const name of MODELS) {
  const filePath = path.join(srcDir, `${name}.glb`);
  const data = fs.readFileSync(filePath);
  const nameBuf = Buffer.from(name, "utf8");
  const meta = Buffer.alloc(2 + nameBuf.length + 4);
  meta.writeUInt16LE(nameBuf.length, 0);
  nameBuf.copy(meta, 2);
  meta.writeUInt32LE(data.length, 2 + nameBuf.length);
  chunks.push(meta, data);
  totalRaw += data.length;
  console.log(`+ ${name.padEnd(18)} ${(data.length / 1024).toFixed(1)} KB`);
}

const raw = Buffer.concat(chunks);
const gz = zlib.gzipSync(raw, { level: 9 });
fs.writeFileSync(outFile, gz);
console.log(`\nPacked ${MODELS.length} GLBs -> ${outFile}`);
console.log(`Raw: ${(totalRaw / 1024 / 1024).toFixed(2)} MB  |  Gzipped .cwp: ${(gz.length / 1024 / 1024).toFixed(2)} MB`);
