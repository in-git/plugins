// QR Code 编码器：字节模式、纠错等级 L、版本 1-20，无外部依赖
const BLOCKS = [
  [[1, 19, 7]],
  [[1, 34, 10]],
  [[1, 55, 15]],
  [[1, 80, 20]],
  [[1, 108, 26]],
  [[2, 68, 18]],
  [[2, 78, 20]],
  [[2, 97, 24]],
  [[2, 116, 30]],
  [[2, 68, 18], [2, 69, 18]],
  [[4, 81, 20]],
  [[2, 92, 24], [2, 93, 24]],
  [[4, 107, 26]],
  [[3, 115, 30], [1, 116, 30]],
  [[5, 87, 22], [1, 88, 22]],
  [[5, 98, 24], [1, 99, 24]],
  [[1, 107, 28], [5, 108, 28]],
  [[5, 120, 30], [1, 121, 30]],
  [[3, 113, 28], [4, 114, 28]],
  [[3, 107, 28], [5, 108, 28]]
];

const ALIGN = [
  [], [6, 18], [6, 22], [6, 26], [6, 30], [6, 34], [6, 22, 38], [6, 24, 42], [6, 26, 46],
  [6, 28, 50], [6, 30, 54], [6, 32, 58], [6, 34, 62], [6, 26, 46, 66], [6, 26, 48, 70],
  [6, 26, 50, 74], [6, 30, 54, 78], [6, 30, 56, 82], [6, 30, 58, 86], [6, 34, 62, 90]
];

function gfMul(x, y) {
  let z = 0;
  for (let i = 7; i >= 0; i--) {
    z = (z << 1) ^ ((z >>> 7) * 0x11d);
    z ^= ((y >>> i) & 1) * x;
  }
  return z & 0xff;
}

function rsDivisor(degree) {
  const result = new Uint8Array(degree);
  result[degree - 1] = 1;
  let root = 1;
  for (let i = 0; i < degree; i++) {
    for (let j = 0; j < degree; j++) {
      result[j] = gfMul(result[j], root);
      if (j + 1 < degree) result[j] ^= result[j + 1];
    }
    root = gfMul(root, 0x02);
  }
  return result;
}

function rsRemainder(data, degree) {
  const divisor = rsDivisor(degree);
  const rem = new Uint8Array(degree);
  for (const b of data) {
    const factor = b ^ rem[0];
    rem.copyWithin(0, 1);
    rem[degree - 1] = 0;
    for (let i = 0; i < degree; i++) rem[i] ^= gfMul(divisor[i], factor);
  }
  return rem;
}

function encodeData(text, version) {
  const bytes = new TextEncoder().encode(text);
  const totalData = BLOCKS[version - 1].reduce((n, [count, dlen]) => n + count * dlen, 0);
  const bits = [];
  const push = (val, len) => {
    for (let i = len - 1; i >= 0; i--) bits.push((val >>> i) & 1);
  };
  push(0b0100, 4);
  push(bytes.length, version <= 9 ? 8 : 16);
  for (const b of bytes) push(b, 8);
  const cap = totalData * 8;
  push(0, Math.min(4, cap - bits.length));
  push(0, (8 - bits.length % 8) % 8);
  const data = [];
  for (let i = 0; i < bits.length; i += 8) {
    let v = 0;
    for (let j = 0; j < 8; j++) v = (v << 1) | bits[i + j];
    data.push(v);
  }
  let pad = 0xec;
  while (data.length < totalData) {
    data.push(pad);
    pad ^= 0xec ^ 0x11;
  }
  return data;
}

function interleave(data, version) {
  const dataBlocks = [];
  const ecBlocks = [];
  let offset = 0;
  for (const [count, dlen, elen] of BLOCKS[version - 1]) {
    for (let k = 0; k < count; k++) {
      const chunk = data.slice(offset, offset + dlen);
      offset += dlen;
      dataBlocks.push(chunk);
      ecBlocks.push(rsRemainder(chunk, elen));
    }
  }
  const out = [];
  const maxD = Math.max(...dataBlocks.map((b) => b.length));
  for (let i = 0; i < maxD; i++) for (const b of dataBlocks) if (i < b.length) out.push(b[i]);
  const maxE = Math.max(...ecBlocks.map((b) => b.length));
  for (let i = 0; i < maxE; i++) for (const b of ecBlocks) if (i < b.length) out.push(b[i]);
  return out;
}

function makeMatrix(version) {
  const size = version * 4 + 17;
  const modules = Array.from({ length: size }, () => new Int8Array(size).fill(-1));
  const isFunc = Array.from({ length: size }, () => new Uint8Array(size));
  const setFunc = (r, c, dark) => {
    if (r < 0 || r >= size || c < 0 || c >= size) return;
    modules[r][c] = dark ? 1 : 0;
    isFunc[r][c] = 1;
  };
  const drawFinder = (r0, c0) => {
    for (let dr = -1; dr <= 7; dr++) {
      for (let dc = -1; dc <= 7; dc++) {
        const inBox = dr >= 0 && dr <= 6 && dc >= 0 && dc <= 6;
        const dark = inBox && (dr === 0 || dr === 6 || dc === 0 || dc === 6
          || (dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4));
        setFunc(r0 + dr, c0 + dc, dark);
      }
    }
  };
  drawFinder(0, 0);
  drawFinder(0, size - 7);
  drawFinder(size - 7, 0);
  for (let i = 8; i < size - 8; i++) {
    setFunc(6, i, i % 2 === 0);
    setFunc(i, 6, i % 2 === 0);
  }
  for (const r of ALIGN[version - 1]) {
    for (const c of ALIGN[version - 1]) {
      if (isFunc[r][c]) continue;
      for (let dr = -2; dr <= 2; dr++) {
        for (let dc = -2; dc <= 2; dc++) {
          setFunc(r + dr, c + dc, Math.max(Math.abs(dr), Math.abs(dc)) !== 1);
        }
      }
    }
  }
  setFunc(size - 8, 8, true);
  for (let i = 0; i < 9; i++) {
    if (!isFunc[8][i]) setFunc(8, i, false);
    if (!isFunc[i][8]) setFunc(i, 8, false);
  }
  for (let i = 0; i < 8; i++) {
    setFunc(8, size - 1 - i, false);
    setFunc(size - 1 - i, 8, false);
  }
  if (version >= 7) {
    for (let i = 0; i < 18; i++) {
      setFunc(Math.floor(i / 3), size - 11 + (i % 3), false);
      setFunc(size - 11 + (i % 3), Math.floor(i / 3), false);
    }
  }
  return { size, modules, isFunc };
}

function drawCodewords(mat, codewords) {
  const { size, modules, isFunc } = mat;
  let bitIdx = 0;
  for (let right = size - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5;
    for (let vert = 0; vert < size; vert++) {
      const upward = ((right + 1) & 2) === 0;
      const row = upward ? size - 1 - vert : vert;
      for (let j = 0; j < 2; j++) {
        const col = right - j;
        if (isFunc[row][col]) continue;
        let dark = false;
        if (bitIdx < codewords.length * 8) {
          dark = ((codewords[bitIdx >>> 3] >>> (7 - (bitIdx & 7))) & 1) !== 0;
        }
        modules[row][col] = dark ? 1 : 0;
        bitIdx++;
      }
    }
  }
}

function maskBit(mask, r, c) {
  switch (mask) {
    case 0: return (r + c) % 2 === 0;
    case 1: return r % 2 === 0;
    case 2: return c % 3 === 0;
    case 3: return (r + c) % 3 === 0;
    case 4: return (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0;
    case 5: return (r * c) % 2 + (r * c) % 3 === 0;
    case 6: return ((r * c) % 2 + (r * c) % 3) % 2 === 0;
    default: return ((r + c) % 2 + (r * c) % 3) % 2 === 0;
  }
}

function penalty(mat) {
  const { size, modules } = mat;
  let result = 0;
  for (let i = 0; i < size; i++) {
    let color = false;
    let run = 0;
    for (let j = 0; j < size; j++) {
      const dark = modules[i][j] === 1;
      if (dark === color) {
        run++;
        if (run === 5) result += 3;
        else if (run > 5) result += 1;
      } else {
        color = dark;
        run = 1;
      }
    }
    color = false;
    run = 0;
    for (let j = 0; j < size; j++) {
      const dark = modules[j][i] === 1;
      if (dark === color) {
        run++;
        if (run === 5) result += 3;
        else if (run > 5) result += 1;
      } else {
        color = dark;
        run = 1;
      }
    }
  }
  for (let r = 0; r < size - 1; r++) {
    for (let c = 0; c < size - 1; c++) {
      const d = modules[r][c] === 1;
      if (d && modules[r][c + 1] === 1 && modules[r + 1][c] === 1 && modules[r + 1][c + 1] === 1) result += 3;
    }
  }
  const finder = [1, 0, 1, 1, 1, 0, 1, 0, 0, 0, 0];
  for (let r = 0; r < size; r++) {
    for (let c = 0; c <= size - 11; c++) {
      let fwd = true;
      let rev = true;
      for (let k = 0; k < 11; k++) {
        if (modules[r][c + k] !== finder[k]) fwd = false;
        if (modules[r][c + k] !== finder[10 - k]) rev = false;
      }
      if (fwd) result += 40;
      if (rev) result += 40;
    }
  }
  for (let c = 0; c < size; c++) {
    for (let r = 0; r <= size - 11; r++) {
      let fwd = true;
      let rev = true;
      for (let k = 0; k < 11; k++) {
        if (modules[r + k][c] !== finder[k]) fwd = false;
        if (modules[r + k][c] !== finder[10 - k]) rev = false;
      }
      if (fwd) result += 40;
      if (rev) result += 40;
    }
  }
  let dark = 0;
  for (const row of modules) for (const v of row) if (v === 1) dark++;
  const k = Math.ceil(Math.abs(dark * 20 - size * size * 10) / (size * size)) - 1;
  return result + Math.max(0, k) * 10;
}

function formatBits(eccBits, mask) {
  const data = (eccBits << 3) | mask;
  let rem = data;
  for (let i = 0; i < 10; i++) rem = (rem << 1) ^ ((rem >>> 9) * 0x537);
  return ((data << 10) | rem) ^ 0x5412;
}

function drawFormat(mat, mask) {
  const { size, modules } = mat;
  const bits = formatBits(1, mask);
  const bit = (i) => (bits >>> i) & 1;
  for (let i = 0; i <= 5; i++) modules[i][8] = bit(i);
  modules[7][8] = bit(6);
  modules[8][8] = bit(7);
  modules[8][7] = bit(8);
  for (let i = 9; i < 15; i++) modules[8][14 - i] = bit(i);
  for (let i = 0; i < 8; i++) modules[8][size - 1 - i] = bit(i);
  for (let i = 8; i < 15; i++) modules[size - 15 + i][8] = bit(i);
  modules[size - 8][8] = 1;
}

function drawVersion(mat, version) {
  if (version < 7) return;
  let rem = version;
  for (let i = 0; i < 12; i++) rem = (rem << 1) ^ ((rem >>> 11) * 0x1f25);
  const bits = (version << 12) | rem;
  const { size, modules } = mat;
  for (let i = 0; i < 18; i++) {
    const b = (bits >>> i) & 1;
    const a = size - 11 + (i % 3);
    modules[Math.floor(i / 3)][a] = b;
    modules[a][Math.floor(i / 3)] = b;
  }
}

export function encodeQr(text) {
  const bytes = new TextEncoder().encode(text);
  let version = 0;
  for (let v = 1; v <= BLOCKS.length; v++) {
    const cap = BLOCKS[v - 1].reduce((n, [count, dlen]) => n + count * dlen, 0) - (v <= 9 ? 2 : 3);
    if (bytes.length <= cap) {
      version = v;
      break;
    }
  }
  if (!version) throw new Error('内容过长，无法生成二维码');
  const codewords = interleave(encodeData(text, version), version);
  const base = makeMatrix(version);
  drawCodewords(base, codewords);
  let best = null;
  let bestPenalty = Infinity;
  for (let mask = 0; mask < 8; mask++) {
    const mat = {
      size: base.size,
      modules: base.modules.map((row) => Int8Array.from(row)),
      isFunc: base.isFunc
    };
    for (let r = 0; r < mat.size; r++) {
      for (let c = 0; c < mat.size; c++) {
        if (!mat.isFunc[r][c] && maskBit(mask, r, c)) mat.modules[r][c] ^= 1;
      }
    }
    drawFormat(mat, mask);
    drawVersion(mat, version);
    const p = penalty(mat);
    if (p < bestPenalty) {
      bestPenalty = p;
      best = mat;
    }
  }
  return best.modules;
}

export function qrDataUrl(text, border = 2) {
  const modules = encodeQr(text);
  const size = modules.length;
  const dim = size + border * 2;
  let path = '';
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (modules[r][c] === 1) path += `M${c + border},${r + border}h1v1h-1z`;
    }
  }
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${dim} ${dim}" shape-rendering="crispEdges"><rect width="${dim}" height="${dim}" fill="#fff"/><path d="${path}" fill="#000"/></svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}
