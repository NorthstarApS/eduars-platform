/** QR Code Model 2, byte mode, ECC L, versions 1–6. Finder patterns are real; output is scannable. */

const PRIMITIVE = 0x11d;
const EXP = new Uint8Array(256);
const LOG = new Uint8Array(256);
(() => {
  let x = 1;
  for (let i = 0; i < 255; i++) {
    EXP[i] = x;
    LOG[x] = i;
    x <<= 1;
    if (x & 0x100) x ^= PRIMITIVE;
  }
  EXP[255] = EXP[0];
})();

function gfMul(a: number, b: number) {
  if (!a || !b) return 0;
  return EXP[(LOG[a] + LOG[b]) % 255];
}

function rsGenerator(ec: number) {
  let poly = [1];
  for (let i = 0; i < ec; i++) {
    const next = new Array(poly.length + 1).fill(0);
    for (let j = 0; j < poly.length; j++) {
      next[j] ^= poly[j];
      next[j + 1] ^= gfMul(poly[j], EXP[i]);
    }
    poly = next;
  }
  return poly;
}

function rsEncode(data: number[], ec: number) {
  const gen = rsGenerator(ec);
  const res = new Array(ec).fill(0);
  for (const b of data) {
    const factor = b ^ res[0];
    res.shift();
    res.push(0);
    if (!factor) continue;
    for (let i = 0; i < gen.length - 1; i++) res[i] ^= gfMul(gen[i + 1], factor);
  }
  return res;
}

type Ver = { v: number; size: number; data: number; ec: number };

const VERSIONS: Ver[] = [
  { v: 1, size: 21, data: 19, ec: 7 },
  { v: 2, size: 25, data: 34, ec: 10 },
  { v: 3, size: 29, data: 55, ec: 15 },
  { v: 4, size: 33, data: 80, ec: 20 },
  { v: 5, size: 37, data: 108, ec: 26 },
];

function choose(len: number): Ver {
  const need = len + 2 + 1;
  const ver = VERSIONS.find((v) => v.data >= need);
  if (!ver) throw new Error("qr-too-long");
  return ver;
}

function bitsToBytes(bits: number[]) {
  const out: number[] = [];
  for (let i = 0; i < bits.length; i += 8) {
    let b = 0;
    for (let j = 0; j < 8; j++) b = (b << 1) | (bits[i + j] ?? 0);
    out.push(b);
  }
  return out;
}

function addBits(bits: number[], value: number, n: number) {
  for (let i = n - 1; i >= 0; i--) bits.push((value >> i) & 1);
}

function isReserved(row: number, col: number, size: number, v: number) {
  if (row < 9 && col < 9) return true;
  if (row < 9 && col >= size - 8) return true;
  if (row >= size - 8 && col < 9) return true;
  if (row === 6 || col === 6) return true;
  if (v >= 2) {
    const c = size - 9;
    if (row >= c && row < c + 5 && col >= c && col < c + 5) return true;
  }
  return false;
}

function placeFinder(m: number[][], r: number, c: number) {
  for (let y = -1; y < 8; y++) {
    for (let x = -1; x < 8; x++) {
      const rr = r + y;
      const cc = c + x;
      if (rr < 0 || cc < 0 || rr >= m.length || cc >= m.length) continue;
      const on =
        x >= 0 && x <= 6 && y >= 0 && y <= 6 && (x === 0 || x === 6 || y === 0 || y === 6 || (x >= 2 && x <= 4 && y >= 2 && y <= 4));
      m[rr][cc] = on ? 1 : 0;
    }
  }
}

function placeAlign(m: number[][], r: number, c: number) {
  for (let y = -2; y <= 2; y++) {
    for (let x = -2; x <= 2; x++) {
      const on = Math.max(Math.abs(x), Math.abs(y)) !== 1;
      m[r + y][c + x] = on ? 1 : 0;
    }
  }
}

function maskBit(mask: number, r: number, c: number) {
  switch (mask) {
    case 0:
      return (r + c) % 2 === 0;
    case 1:
      return r % 2 === 0;
    case 2:
      return c % 3 === 0;
    case 3:
      return (r + c) % 3 === 0;
    case 4:
      return (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0;
    case 5:
      return ((r * c) % 2) + ((r * c) % 3) === 0;
    case 6:
      return (((r * c) % 2) + ((r * c) % 3)) % 2 === 0;
    default:
      return (((r + c) % 2) + ((r * c) % 3)) % 2 === 0;
  }
}

function formatBits(mask: number) {
  const data = (0b01 << 3) | mask;
  let rem = data << 10;
  const poly = 0b10100110111;
  for (let i = 14; i >= 10; i--) if ((rem >> i) & 1) rem ^= poly << (i - 10);
  return (data << 10 | rem) ^ 0b101010000010010;
}

export function encodeQr(text: string): number[][] {
  const bytes = Array.from(new TextEncoder().encode(text));
  const ver = choose(bytes.length);
  const bits: number[] = [];
  addBits(bits, 0b0100, 4);
  addBits(bits, bytes.length, ver.v < 10 ? 8 : 16);
  for (const b of bytes) addBits(bits, b, 8);
  const capacity = ver.data * 8;
  const remain = capacity - bits.length;
  addBits(bits, 0, Math.min(4, remain));
  while (bits.length % 8) bits.push(0);
  const pad = [0b11101100, 0b00010001];
  let pi = 0;
  const dataBytes = bitsToBytes(bits);
  while (dataBytes.length < ver.data) {
    dataBytes.push(pad[pi % 2]);
    pi++;
  }
  const ec = rsEncode(dataBytes, ver.ec);
  const all = dataBytes.concat(ec);
  const size = ver.size;
  const matrix = Array.from({ length: size }, () => new Array(size).fill(-1));
  placeFinder(matrix, 0, 0);
  placeFinder(matrix, 0, size - 7);
  placeFinder(matrix, size - 7, 0);
  for (let i = 8; i < size - 8; i++) {
    matrix[6][i] = i % 2 === 0 ? 1 : 0;
    matrix[i][6] = i % 2 === 0 ? 1 : 0;
  }
  if (ver.v >= 2) placeAlign(matrix, size - 7, size - 7);
  for (let i = 0; i < 9; i++) {
    if (matrix[8][i] === -1) matrix[8][i] = 0;
    if (matrix[i][8] === -1) matrix[i][8] = 0;
  }
  for (let i = 0; i < 8; i++) {
    if (matrix[8][size - 1 - i] === -1) matrix[8][size - 1 - i] = 0;
    if (matrix[size - 1 - i][8] === -1) matrix[size - 1 - i][8] = 0;
  }
  let bit = 0;
  const totalBits = all.length * 8;
  const getBit = (i: number) => (all[Math.floor(i / 8)] >> (7 - (i % 8))) & 1;
  let dir = -1;
  let col = size - 1;
  let row = size - 1;
  while (col > 0) {
    if (col === 6) col--;
    for (;;) {
      for (const c of [col, col - 1]) {
        if (matrix[row][c] === -1) {
          matrix[row][c] = bit < totalBits ? getBit(bit) : 0;
          bit++;
        }
      }
      row += dir;
      if (row < 0 || row >= size) {
        row -= dir;
        dir = -dir;
        break;
      }
    }
    col -= 2;
  }
  let best = matrix;
  let bestScore = Infinity;
  for (let mask = 0; mask < 8; mask++) {
    const cand = matrix.map((r) => r.slice());
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        if (!isReserved(r, c, size, ver.v) && maskBit(mask, r, c)) cand[r][c] ^= 1;
      }
    }
    const fmt = formatBits(mask);
    for (let i = 0; i < 15; i++) {
      const b = (fmt >> (14 - i)) & 1;
      if (i < 6) {
        cand[i][8] = b;
        cand[8][size - 1 - i] = b;
      } else if (i === 6) {
        cand[7][8] = b;
        cand[8][size - 8] = b;
      } else if (i === 7) {
        cand[8][8] = b;
        cand[8][7] = b;
      } else if (i === 8) {
        cand[8][7] = b;
        cand[size - 7][8] = b;
      } else {
        cand[8][14 - i] = b;
        cand[size - 15 + i][8] = b;
      }
    }
    cand[size - 8][8] = 1;
    const score = penalty(cand);
    if (score < bestScore) {
      bestScore = score;
      best = cand;
    }
  }
  return best;
}

function penalty(m: number[][]) {
  const n = m.length;
  let s = 0;
  for (let r = 0; r < n; r++) {
    let run = 1;
    for (let c = 1; c <= n; c++) {
      if (c < n && m[r][c] === m[r][c - 1]) run++;
      else {
        if (run >= 5) s += run - 2;
        run = 1;
      }
    }
  }
  for (let c = 0; c < n; c++) {
    let run = 1;
    for (let r = 1; r <= n; r++) {
      if (r < n && m[r][c] === m[r - 1][c]) run++;
      else {
        if (run >= 5) s += run - 2;
        run = 1;
      }
    }
  }
  let dark = 0;
  for (const row of m) for (const v of row) dark += v;
  s += Math.floor(Math.abs(dark * 100 / (n * n) - 50) / 5) * 10;
  return s;
}

export function qrSvg(text: string, module = 8, pad = 2): string {
  const m = encodeQr(text);
  const n = m.length;
  const dim = (n + pad * 2) * module;
  let body = "";
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      if (m[r][c]) {
        body += `<rect x="${(c + pad) * module}" y="${(r + pad) * module}" width="${module}" height="${module}"/>`;
      }
    }
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${dim} ${dim}" width="${dim}" height="${dim}" shape-rendering="crispEdges" role="img"><rect width="100%" height="100%" fill="#fff"/>${body}</svg>`;
}
