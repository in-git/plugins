// 手写 zip，强制使用 "/" 作为分隔符，避免 Edge/Chrome 解包时反斜杠路径失效。
import {
  readdirSync,
  readFileSync,
  writeFileSync,
  mkdirSync,
  cpSync,
  existsSync,
  rmSync,
  statSync
} from 'node:fs';
import { join, relative, dirname, resolve } from 'node:path';
import { deflateRawSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const distDir = join(root, 'dist');
const name = 'image-ie';

if (!existsSync(join(distDir, 'manifest.json'))) {
  console.error('[pack] dist/manifest.json 不存在，请先执行 npm run build');
  process.exit(1);
}

function walk(dir, base = dir) {
  const out = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const abs = join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walk(abs, base));
    else if (entry.isFile()) out.push(relative(base, abs).split('\\').join('/'));
  }
  return out;
}

const files = walk(distDir).sort((a, b) => a.localeCompare(b));
const releaseDir = join(root, 'releases', name);
const zipPath = join(root, 'releases', `${name}.zip`);
const version = JSON.parse(readFileSync(join(distDir, 'manifest.json'), 'utf8')).version;

const CRC_TABLE = (() => {
  const t = new Int32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[i] = c;
  }
  return t;
})();

function crc32(buf) {
  let c = -1;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ -1) >>> 0;
}

const now = new Date();
const dosTime = ((now.getHours() << 11) | (now.getMinutes() << 5) | (now.getSeconds() >> 1)) & 0xffff;
const dosDate = (((now.getFullYear() - 1980) << 9) | ((now.getMonth() + 1) << 5) | now.getDate()) & 0xffff;

const localChunks = [];
const centralChunks = [];
let offset = 0;

for (const rel of files) {
  const data = readFileSync(join(distDir, rel));
  const crc = crc32(data);
  const deflated = deflateRawSync(data, { level: 9 });
  const payload = deflated.length < data.length ? deflated : data;
  const method = deflated.length < data.length ? 8 : 0;
  const nameBuf = Buffer.from(rel, 'utf8');
  const flag = 0x0800;

  const local = Buffer.alloc(30);
  local.writeUInt32LE(0x04034b50, 0);
  local.writeUInt16LE(20, 4);
  local.writeUInt16LE(flag, 6);
  local.writeUInt16LE(method, 8);
  local.writeUInt16LE(dosTime, 10);
  local.writeUInt16LE(dosDate, 12);
  local.writeUInt32LE(crc, 14);
  local.writeUInt32LE(payload.length, 18);
  local.writeUInt32LE(data.length, 22);
  local.writeUInt16LE(nameBuf.length, 26);
  localChunks.push(local, nameBuf, payload);

  const central = Buffer.alloc(46);
  central.writeUInt32LE(0x02014b50, 0);
  central.writeUInt16LE(20, 4);
  central.writeUInt16LE(20, 6);
  central.writeUInt16LE(flag, 8);
  central.writeUInt16LE(method, 10);
  central.writeUInt16LE(dosTime, 12);
  central.writeUInt16LE(dosDate, 14);
  central.writeUInt32LE(crc, 16);
  central.writeUInt32LE(payload.length, 20);
  central.writeUInt32LE(data.length, 24);
  central.writeUInt16LE(nameBuf.length, 28);
  central.writeUInt32LE(offset, 42);
  centralChunks.push(central, nameBuf);

  offset += local.length + nameBuf.length + payload.length;
}

const centralBuf = Buffer.concat(centralChunks);
const eocd = Buffer.alloc(22);
eocd.writeUInt32LE(0x06054b50, 0);
eocd.writeUInt16LE(files.length, 8);
eocd.writeUInt16LE(files.length, 10);
eocd.writeUInt32LE(centralBuf.length, 12);
eocd.writeUInt32LE(offset, 16);

mkdirSync(join(root, 'releases'), { recursive: true });
writeFileSync(zipPath, Buffer.concat([...localChunks, centralBuf, eocd]));

if (existsSync(releaseDir)) rmSync(releaseDir, { recursive: true, force: true });
mkdirSync(releaseDir, { recursive: true });
for (const rel of files) {
  const dest = join(releaseDir, rel);
  mkdirSync(dirname(dest), { recursive: true });
  cpSync(join(distDir, rel), dest);
}

console.log(`[pack] version: ${version}`);
console.log(`[pack] files  : ${files.length}`);
console.log(`[pack] zip    : ${zipPath} (${Math.round(statSync(zipPath).size / 102.4) / 10} KB)`);
console.log(`[pack] dir    : ${releaseDir}`);
