/**
 * Minimal, dependency-free ISO/IEC 18004 QR Code SVG generator.
 * Supports Byte mode, Error Correction Level L, Versions 1–6 (up to 134 bytes).
 * Produces genuine scannable QR codes offline for UPI payment & table ordering URLs.
 */

const EXP = new Uint8Array(512);
const LOG = new Uint8Array(256);
(() => {
  let x = 1;
  for (let i = 0; i < 255; i++) {
    EXP[i] = x;
    LOG[x] = i;
    x <<= 1;
    if (x & 256) x ^= 0x11d;
  }
  for (let i = 255; i < 512; i++) EXP[i] = EXP[i - 255];
})();

function gfMul(a, b) {
  return a === 0 || b === 0 ? 0 : EXP[LOG[a] + LOG[b]];
}

function rsGenerator(degree) {
  let poly = [1];
  for (let i = 0; i < degree; i++) {
    const next = new Array(poly.length + 1).fill(0);
    for (let j = 0; j < poly.length; j++) {
      next[j] ^= poly[j];
      next[j + 1] ^= gfMul(poly[j], EXP[i]);
    }
    poly = next;
  }
  return poly;
}

function rsEncode(data, ecCount) {
  const gen = rsGenerator(ecCount);
  const res = new Uint8Array(data.length + ecCount);
  res.set(data);
  for (let i = 0; i < data.length; i++) {
    const coef = res[i];
    if (coef !== 0) {
      for (let j = 1; j < gen.length; j++) {
        res[i + j] ^= gfMul(gen[j], coef);
      }
    }
  }
  return res.slice(data.length);
}

// EC Level L capacities: [totalDataBytes, ecBytesPerBlock, alignCoords]
const VERSIONS = {
  1: [19, 7, []],
  2: [34, 10, [6, 18]],
  3: [55, 15, [6, 22]],
  4: [80, 20, [6, 26]],
  5: [108, 26, [6, 30]],
  6: [136, 18, [6, 34]] // Version 6-L uses 2 blocks of 68 data + 18 EC
};

const FORMAT_BITS_L = [
  0x77c4, 0x72f3, 0x7daa, 0x789d, 0x662f, 0x6318, 0x6c41, 0x6976
];

function chooseVersion(byteLen) {
  for (let v = 1; v <= 6; v++) {
    const cap = VERSIONS[v][0] - 2; // 4-bit mode + 8-bit count + 4-bit term ≈ 2 bytes overhead
    if (byteLen <= cap) return v;
  }
  return 6;
}

function buildCodewords(text, version) {
  const enc = new TextEncoder();
  let bytes = enc.encode(text);
  const [totalData, ecPerBlock] = VERSIONS[version];
  if (bytes.length > totalData - 2) bytes = bytes.slice(0, totalData - 2);

  const bits = [];
  const pushBits = (val, len) => {
    for (let i = len - 1; i >= 0; i--) bits.push((val >> i) & 1);
  };
  pushBits(0b0100, 4); // Byte mode
  pushBits(bytes.length, 8);
  bytes.forEach((b) => pushBits(b, 8));
  pushBits(0, Math.min(4, totalData * 8 - bits.length));
  while (bits.length % 8 !== 0) bits.push(0);

  const data = [];
  for (let i = 0; i < bits.length; i += 8) {
    let byte = 0;
    for (let j = 0; j < 8; j++) byte = (byte << 1) | bits[i + j];
    data.push(byte);
  }
  let padToggle = true;
  while (data.length < totalData) {
    data.push(padToggle ? 0xec : 0x11);
    padToggle = !padToggle;
  }

  if (version === 6) {
    const b1 = new Uint8Array(data.slice(0, 68));
    const b2 = new Uint8Array(data.slice(68, 136));
    const e1 = rsEncode(b1, ecPerBlock);
    const e2 = rsEncode(b2, ecPerBlock);
    const out = [];
    for (let i = 0; i < 68; i++) { out.push(b1[i], b2[i]); }
    for (let i = 0; i < ecPerBlock; i++) { out.push(e1[i], e2[i]); }
    return out;
  }

  const ec = rsEncode(new Uint8Array(data), ecPerBlock);
  return [...data, ...ec];
}

function makeMatrix(version, codewords) {
  const size = 17 + version * 4;
  const grid = Array.from({ length: size }, () => Array(size).fill(null));
  const reserved = Array.from({ length: size }, () => Array(size).fill(false));

  const set = (r, c, val, isRes = true) => {
    if (r < 0 || c < 0 || r >= size || c >= size) return;
    grid[r][c] = val;
    if (isRes) reserved[r][c] = true;
  };

  const placeFinder = (r0, c0) => {
    for (let r = -1; r <= 7; r++) {
      for (let c = -1; c <= 7; c++) {
        const inBox = r >= 0 && r <= 6 && c >= 0 && c <= 6;
        const border = r === 0 || r === 6 || c === 0 || c === 6;
        const core = r >= 2 && r <= 4 && c >= 2 && c <= 4;
        set(r0 + r, c0 + c, inBox && (border || core) ? 1 : 0);
      }
    }
  };
  placeFinder(0, 0);
  placeFinder(0, size - 7);
  placeFinder(size - 7, 0);

  // Timing patterns
  for (let i = 8; i < size - 8; i++) {
    set(6, i, i % 2 === 0 ? 1 : 0);
    set(i, 6, i % 2 === 0 ? 1 : 0);
  }

  // Alignment patterns
  const align = VERSIONS[version][2];
  if (align.length >= 2) {
    for (const r0 of align) {
      for (const c0 of align) {
        if (reserved[r0][c0]) continue;
        for (let r = -2; r <= 2; r++) {
          for (let c = -2; c <= 2; c++) {
            const on = Math.max(Math.abs(r), Math.abs(c)) === 2 || (r === 0 && c === 0);
            set(r0 + r, c0 + c, on ? 1 : 0);
          }
        }
      }
    }
  }

  // Dark module & reserve format info
  set(4 * version + 9, 8, 1);
  for (let i = 0; i < 9; i++) {
    if (!reserved[8][i]) set(8, i, 0);
    if (!reserved[i][8]) set(i, 8, 0);
  }
  for (let i = 0; i < 8; i++) {
    set(8, size - 1 - i, 0);
    set(size - 1 - i, 8, 0);
  }

  // Place data bits (zigzag)
  const bits = [];
  codewords.forEach((cw) => {
    for (let i = 7; i >= 0; i--) bits.push((cw >> i) & 1);
  });

  let bitIdx = 0;
  let upward = true;
  for (let c = size - 1; c > 0; c -= 2) {
    if (c === 6) c--;
    for (let rowStep = 0; rowStep < size; rowStep++) {
      const r = upward ? size - 1 - rowStep : rowStep;
      for (let dc = 0; dc < 2; dc++) {
        const col = c - dc;
        if (!reserved[r][col]) {
          const bit = bitIdx < bits.length ? bits[bitIdx++] : 0;
          // Apply mask 0: (r + col) % 2 === 0
          grid[r][col] = bit ^ (((r + col) % 2 === 0) ? 1 : 0);
        }
      }
    }
    upward = !upward;
  }

  // Write format info for EC Level L, mask 0 (ISO/IEC 18004: bit 14 MSB at (8,0) & (size-1,8), bit 0 LSB at (0,8) & (8,size-1))
  const fmt = FORMAT_BITS_L[0];
  for (let i = 0; i < 15; i++) {
    const bit = (fmt >> i) & 1; // i=0 is LSB, i=14 is MSB
    // Around top-left finder (vertical col 8 bottom-to-top for bits 0..8, horizontal row 8 right-to-left for bits 9..14)
    if (i < 6) grid[i][8] = bit;
    else if (i === 6) grid[7][8] = bit;
    else if (i === 7) grid[8][8] = bit;
    else if (i === 8) grid[8][7] = bit;
    else grid[8][14 - i] = bit;

    // Copy 2: top-right horizontal (bits 0..7 -> col size-1..size-8, row 8) & bottom-left vertical (bits 8..14 -> row size-7..size-1, col 8)
    if (i < 8) grid[8][size - 1 - i] = bit;
    else grid[size - 15 + i][8] = bit;
  }

  return grid;
}

export function generateQrSvg(text, sizePx = 156, darkColor = '#1F1A17') {
  const version = chooseVersion(new TextEncoder().encode(text).length);
  const codewords = buildCodewords(text, version);
  const matrix = makeMatrix(version, codewords);
  const n = matrix.length;
  const quiet = 2;
  const total = n + quiet * 2;
  let path = '';
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      if (matrix[r][c]) {
        path += `M${c + quiet},${r + quiet}h1v1h-1z`;
      }
    }
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${total} ${total}" width="${sizePx}" height="${sizePx}" shape-rendering="crispEdges" role="img" aria-label="QR Code"><rect width="${total}" height="${total}" fill="#FFFFFF"/><path d="${path}" fill="${darkColor}"/></svg>`;
}
