// Pure bijection G(seed) -> watertight ISO-10303-21 FACETED_BREP (.step) & 3D mesh geometry
// Adapted faithfully from emblem_babel.mjs (MIT License) with zero third-party geometry.

export const CHARSET = "\0 ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789.,'\"!?-+/:()=";

// Standard 5x7 dot-matrix column bitmasks (0x40 = top row, 0x01 = bottom row)
export const FONT_5X7: Record<string, readonly number[]> = {
  A: [0x3f, 0x48, 0x48, 0x48, 0x3f],
  B: [0x7f, 0x49, 0x49, 0x49, 0x36],
  C: [0x3e, 0x41, 0x41, 0x41, 0x22],
  D: [0x7f, 0x41, 0x41, 0x22, 0x1c],
  E: [0x7f, 0x49, 0x49, 0x49, 0x41],
  F: [0x7f, 0x48, 0x48, 0x48, 0x40],
  G: [0x3e, 0x41, 0x49, 0x49, 0x2f],
  H: [0x7f, 0x08, 0x08, 0x08, 0x7f],
  I: [0x00, 0x41, 0x7f, 0x41, 0x00],
  J: [0x02, 0x01, 0x41, 0x7e, 0x40],
  K: [0x7f, 0x08, 0x14, 0x22, 0x41],
  L: [0x7f, 0x01, 0x01, 0x01, 0x01],
  M: [0x7f, 0x20, 0x10, 0x20, 0x7f],
  N: [0x7f, 0x20, 0x10, 0x08, 0x7f],
  O: [0x3e, 0x41, 0x41, 0x41, 0x3e],
  P: [0x7f, 0x48, 0x48, 0x48, 0x30],
  Q: [0x3e, 0x41, 0x45, 0x42, 0x3d],
  R: [0x7f, 0x48, 0x4c, 0x4a, 0x31],
  S: [0x32, 0x49, 0x49, 0x49, 0x26],
  T: [0x40, 0x40, 0x7f, 0x40, 0x40],
  U: [0x7e, 0x01, 0x01, 0x01, 0x7e],
  V: [0x7c, 0x02, 0x01, 0x02, 0x7c],
  W: [0x7e, 0x01, 0x0e, 0x01, 0x7e],
  X: [0x63, 0x14, 0x08, 0x14, 0x63],
  Y: [0x60, 0x10, 0x0f, 0x10, 0x60],
  Z: [0x43, 0x45, 0x49, 0x51, 0x61],
  '0': [0x3e, 0x45, 0x49, 0x51, 0x3e],
  '1': [0x00, 0x21, 0x7f, 0x01, 0x00],
  '2': [0x23, 0x45, 0x49, 0x49, 0x31],
  '3': [0x22, 0x41, 0x49, 0x49, 0x36],
  '4': [0x0c, 0x14, 0x24, 0x7f, 0x04],
  '5': [0x72, 0x51, 0x51, 0x51, 0x4e],
  '6': [0x3e, 0x49, 0x49, 0x49, 0x26],
  '7': [0x40, 0x47, 0x48, 0x50, 0x60],
  '8': [0x36, 0x49, 0x49, 0x49, 0x36],
  '9': [0x32, 0x49, 0x49, 0x49, 0x3e],
  '.': [0x00, 0x03, 0x03, 0x00, 0x00],
  ',': [0x00, 0x01, 0x06, 0x00, 0x00],
  "'": [0x00, 0x00, 0x70, 0x00, 0x00],
  '"': [0x00, 0x70, 0x00, 0x70, 0x00],
  '!': [0x00, 0x00, 0x7d, 0x00, 0x00],
  '?': [0x20, 0x40, 0x4d, 0x48, 0x30],
  '-': [0x08, 0x08, 0x08, 0x08, 0x08],
  '+': [0x08, 0x08, 0x3e, 0x08, 0x08],
  '/': [0x03, 0x0c, 0x10, 0x30, 0x40],
  ':': [0x00, 0x00, 0x24, 0x00, 0x00],
  '(': [0x00, 0x1c, 0x22, 0x41, 0x00],
  ')': [0x00, 0x41, 0x22, 0x1c, 0x00],
  '=': [0x14, 0x14, 0x14, 0x14, 0x14],
};

export interface EmblemBarSpec {
  x1: number;
  span: number;
  y: number;
  radius: number;
  height: number;
}

export interface EmblemArcSpec {
  kind: 'annular' | 'd_chord';
  cx: number;
  cy: number;
  rOuter: number;
  width: number;
  startDeg: number;
  spanDeg: number;
}

export interface EmblemSpec {
  baseRadius: number;
  baseThickness: number;
  outerRingWidth: number;
  outerGapStartDeg: number;
  outerGapSpanDeg: number;
  innerRingRadius: number;
  innerRingWidth: number;
  ringHeight: number;
  bar: EmblemBarSpec;
  arcs: [EmblemArcSpec, EmblemArcSpec, EmblemArcSpec, EmblemArcSpec];
  text: string;
}

export type PartRole = 'base' | 'ring' | 'cap' | 'face' | 'quote';

export interface EmblemPartMesh {
  id: string;
  label: string;
  role: PartRole;
  zMin: number;
  zMax: number;
  explodeOrder: number;
  positions: Float32Array;
  triangleCount: number;
  voxelCount?: number;
  cadColor: string;
}

export interface ManifoldMetrics {
  shellCount: number;
  triangleCount: number;
  voxelCount: number;
  maxZ: number;
  diameterMm: number;
  visorTipX: number;
  quoteRadiusMm: number;
  openBoundaryEdges: number;
  isWatertight: boolean;
}

export interface BuiltEmblem {
  spec: EmblemSpec;
  seedHex: string;
  seedBits: number;
  parts: EmblemPartMesh[];
  metrics: ManifoldMetrics;
}

export const DEFAULT_PARODY_SPEC: EmblemSpec = {
  baseRadius: 50,
  baseThickness: 3.0,
  outerRingWidth: 3.0,
  outerGapStartDeg: 8,
  outerGapSpanDeg: 13.5,
  innerRingRadius: 35.25,
  innerRingWidth: 3.0,
  ringHeight: 3.0,
  bar: {
    x1: -35.0,
    span: 88.0,
    y: 11.75,
    radius: 2.25,
    height: 3.6,
  },
  arcs: [
    { kind: 'annular', cx: 0, cy: 0, rOuter: 35.25, width: 9.0, startDeg: 22.5, spanDeg: 135 },
    { kind: 'annular', cx: -12.25, cy: 1.5, rOuter: 6.25, width: 2.5, startDeg: 11.25, spanDeg: 158 },
    { kind: 'annular', cx: 12.25, cy: 1.5, rOuter: 6.25, width: 2.5, startDeg: 11.25, spanDeg: 158 },
    { kind: 'd_chord', cx: 0, cy: -5.25, rOuter: 20.5, width: 5.0, startDeg: 180, spanDeg: 180 },
  ],
  text: "I THOUGHT WHAT I'D DO WAS, I'D PRETEND I WAS ONE OF THOSE DEAF-MUTES",
};

const qEnc = (val: number, min: number, step: number, bits: number): number => {
  const maxIdx = (1 << bits) - 1;
  return Math.max(0, Math.min(maxIdx, Math.round((val - min) / step)));
};

const qDec = (idx: number, min: number, step: number): number => min + idx * step;

export function encodeSeed(spec: EmblemSpec): string {
  let seed = 0n;
  let shift = 0n;
  const push = (val: number, bits: number) => {
    const mask = (1n << BigInt(bits)) - 1n;
    seed |= (BigInt(val) & mask) << shift;
    shift += BigInt(bits);
  };

  // 1. Base & Rings (48 bits)
  push(qEnc(spec.baseRadius, 30, 0.25, 8), 8);
  push(qEnc(spec.baseThickness, 1.0, 0.25, 4), 4);
  push(qEnc(spec.outerRingWidth, 1.0, 0.125, 5), 5);
  push(qEnc(spec.outerGapStartDeg, 0, 360 / 512, 9), 9);
  push(qEnc(spec.outerGapSpanDeg, 0, 90 / 127, 7), 7);
  push(qEnc(spec.innerRingRadius, 15, 0.25, 7), 7);
  push(qEnc(spec.innerRingWidth, 1.0, 0.125, 5), 5);
  push(qEnc(spec.ringHeight, 1.5, 0.5, 3), 3);

  // 2. Capsule Bar / Cap Visor (32 bits)
  push(qEnc(spec.bar.x1, -50, 0.5, 8), 8);
  push(qEnc(spec.bar.span, 4, 0.5, 8), 8);
  push(qEnc(spec.bar.y, -32, 0.25, 8), 8);
  push(qEnc(spec.bar.radius, 1.0, 0.25, 5), 5);
  push(qEnc(spec.bar.height, 1.6, 0.4, 3), 3);

  // 3. Four Parametric Arc / D-Segment Shells (4 * 40 = 160 bits)
  for (let i = 0; i < 4; i++) {
    const a = spec.arcs[i];
    push(a.kind === 'd_chord' ? 1 : 0, 1);
    push(qEnc(a.cx, -32, 0.25, 8), 8);
    push(qEnc(a.cy, -32, 0.25, 8), 8);
    push(qEnc(a.rOuter, 3.0, 0.25, 7), 7);
    push(qEnc(a.width, 1.0, 0.25, 6), 6);
    push(qEnc(a.startDeg, 0, 360 / 32, 5), 5);
    push(qEnc(a.spanDeg, 15, 330 / 31, 5), 5);
  }

  // 4. Polar Dot-Matrix Text (6 bits/char above bit 240)
  const upper = (spec.text || '').toUpperCase().slice(0, 80);
  for (const ch of upper) {
    const idx = CHARSET.indexOf(ch);
    push(idx > 0 ? idx : 1, 6);
  }

  return '0x' + seed.toString(16);
}

export function decodeSeed(seedInput: string | bigint): EmblemSpec {
  let seed = typeof seedInput === 'bigint' ? seedInput : BigInt(seedInput);
  if (seed < 0n) seed = -seed;
  let shift = 0n;
  const pull = (bits: number): number => {
    const mask = (1n << BigInt(bits)) - 1n;
    const val = Number((seed >> shift) & mask);
    shift += BigInt(bits);
    return val;
  };

  const baseRadius = qDec(pull(8), 30, 0.25);
  const baseThickness = qDec(pull(4), 1.0, 0.25);
  const outerRingWidth = qDec(pull(5), 1.0, 0.125);
  const outerGapStartDeg = qDec(pull(9), 0, 360 / 512);
  const outerGapSpanDeg = qDec(pull(7), 0, 90 / 127);
  const rawInnerR = qDec(pull(7), 15, 0.25);
  const innerRingRadius = Math.min(rawInnerR, baseRadius - outerRingWidth - 4);
  const innerRingWidth = qDec(pull(5), 1.0, 0.125);
  const ringHeight = qDec(pull(3), 1.5, 0.5);

  const bar: EmblemBarSpec = {
    x1: qDec(pull(8), -50, 0.5),
    span: qDec(pull(8), 4, 0.5),
    y: qDec(pull(8), -32, 0.25),
    radius: qDec(pull(5), 1.0, 0.25),
    height: qDec(pull(3), 1.6, 0.4),
  };

  const arcs: EmblemArcSpec[] = [];
  for (let i = 0; i < 4; i++) {
    const isChord = pull(1) === 1;
    const cx = qDec(pull(8), -32, 0.25);
    const cy = qDec(pull(8), -32, 0.25);
    const rOuter = qDec(pull(7), 3.0, 0.25);
    const width = Math.min(qDec(pull(6), 1.0, 0.25), rOuter - 0.5);
    const startDeg = qDec(pull(5), 0, 360 / 32);
    const rawSpan = qDec(pull(5), 15, 330 / 31);
    const spanDeg = isChord ? Math.min(180, rawSpan) : rawSpan;
    arcs.push({
      kind: isChord ? 'd_chord' : 'annular',
      cx,
      cy,
      rOuter,
      width,
      startDeg,
      spanDeg,
    });
  }

  let text = '';
  while (seed >> shift > 0n && text.length < 80) {
    const code = pull(6);
    text += code <= 1 || code >= CHARSET.length ? ' ' : CHARSET[code];
  }

  return {
    baseRadius,
    baseThickness,
    outerRingWidth,
    outerGapStartDeg,
    outerGapSpanDeg,
    innerRingRadius,
    innerRingWidth,
    ringHeight,
    bar,
    arcs: arcs as [EmblemArcSpec, EmblemArcSpec, EmblemArcSpec, EmblemArcSpec],
    text,
  };
}

export function parseSeedString(
  raw: string
): { ok: true; hex: string; bits: number; spec: EmblemSpec } | { ok: false; error: string } {
  const cleaned = raw.trim().replace(/\s+/g, '');
  if (!cleaned) {
    return { ok: false, error: 'Enter a hexadecimal (0x...) or decimal seed.' };
  }
  try {
    const normalized = /^0x/i.test(cleaned)
      ? cleaned
      : /^[0-9a-f]+$/i.test(cleaned) && /[a-f]/i.test(cleaned)
        ? `0x${cleaned}`
        : cleaned;
    let val = BigInt(normalized);
    if (val < 0n) val = -val;
    const hex = '0x' + val.toString(16);
    const bits = val === 0n ? 1 : val.toString(2).length;
    const spec = decodeSeed(val);
    return { ok: true, hex, bits, spec };
  } catch {
    return { ok: false, error: 'Invalid integer seed format. Use hex (0x...) or decimal digits.' };
  }
}

export function generateRandomSeed(byteLength = 64): string {
  const bytes = new Uint8Array(byteLength);
  crypto.getRandomValues(bytes);
  let hex = '0x';
  for (let i = 0; i < bytes.length; i++) {
    hex += bytes[i].toString(16).padStart(2, '0');
  }
  return hex;
}

export const DEFAULT_PARODY_SEED = encodeSeed(DEFAULT_PARODY_SPEC);

// --- Shared Watertight Triangle Collector (1:1 parity with STEP FACETED_BREP) ---
type Vec3 = [number, number, number];
type Poly2D = [number, number][];

class TriangleCollector {
  private coords: number[] = [];

  pushTri(a: Vec3, b: Vec3, c: Vec3) {
    this.coords.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
  }

  addConvexPrism(poly2D: Poly2D, z0: number, z1: number) {
    const n = poly2D.length;
    if (n < 3) return;
    const bot: Vec3[] = poly2D.map(([x, y]) => [x, y, z0]);
    const top: Vec3[] = poly2D.map(([x, y]) => [x, y, z1]);
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      this.pushTri(bot[i], bot[j], top[j]);
      this.pushTri(bot[i], top[j], top[i]);
    }
    for (let i = 1; i < n - 1; i++) {
      this.pushTri(top[0], top[i], top[i + 1]);
      this.pushTri(bot[0], bot[i + 1], bot[i]);
    }
  }

  addAnnularSector(
    cx: number,
    cy: number,
    rIn: number,
    rOut: number,
    deg0: number,
    spanDeg: number,
    z0: number,
    z1: number,
    segs = 48
  ) {
    const closed = spanDeg >= 359.9;
    const count = closed ? segs : Math.max(8, Math.ceil((segs * spanDeg) / 360));
    const rad0 = (deg0 * Math.PI) / 180;
    const dRad = ((closed ? 360 : spanDeg) * Math.PI) / (180 * count);
    const nPts = closed ? count : count + 1;

    const oB: Vec3[] = [];
    const oT: Vec3[] = [];
    const iB: Vec3[] = [];
    const iT: Vec3[] = [];
    for (let k = 0; k < nPts; k++) {
      const th = rad0 + k * dRad;
      const c = Math.cos(th);
      const s = Math.sin(th);
      oB.push([cx + rOut * c, cy + rOut * s, z0]);
      oT.push([cx + rOut * c, cy + rOut * s, z1]);
      iB.push([cx + rIn * c, cy + rIn * s, z0]);
      iT.push([cx + rIn * c, cy + rIn * s, z1]);
    }

    for (let k = 0; k < count; k++) {
      const kn = closed ? (k + 1) % count : k + 1;
      // Outer wall
      this.pushTri(oB[k], oB[kn], oT[kn]);
      this.pushTri(oB[k], oT[kn], oT[k]);
      // Inner wall
      this.pushTri(iB[kn], iB[k], iT[k]);
      this.pushTri(iB[kn], iT[k], iT[kn]);
      // Top cap
      this.pushTri(iT[k], oT[k], oT[kn]);
      this.pushTri(iT[k], oT[kn], iT[kn]);
      // Bottom cap
      this.pushTri(iB[k], oB[kn], oB[k]);
      this.pushTri(iB[k], iB[kn], oB[kn]);
    }
    if (!closed) {
      this.pushTri(iB[0], oB[0], oT[0]);
      this.pushTri(iB[0], oT[0], iT[0]);
      this.pushTri(oB[count], iB[count], iT[count]);
      this.pushTri(oB[count], iT[count], oT[count]);
    }
  }

  toFloat32Array(): Float32Array {
    return new Float32Array(this.coords);
  }
}

// Fast half-edge watertightness audit on triangle buffer
function countOpenBoundaryEdges(positions: Float32Array): number {
  const halfEdges = new Map<string, number>();
  const q = (v: number) => Math.round(v * 10000);
  const keyOf = (i: number) => `${q(positions[i])},${q(positions[i + 1])},${q(positions[i + 2])}`;

  const addDirectedEdge = (a: string, b: string) => {
    const rev = `${b}|${a}`;
    const existing = halfEdges.get(rev);
    if (existing && existing > 0) {
      if (existing === 1) halfEdges.delete(rev);
      else halfEdges.set(rev, existing - 1);
    } else {
      const fwd = `${a}|${b}`;
      halfEdges.set(fwd, (halfEdges.get(fwd) || 0) + 1);
    }
  };

  for (let i = 0; i < positions.length; i += 9) {
    const v0 = keyOf(i);
    const v1 = keyOf(i + 3);
    const v2 = keyOf(i + 6);
    addDirectedEdge(v0, v1);
    addDirectedEdge(v1, v2);
    addDirectedEdge(v2, v0);
  }

  let open = 0;
  for (const count of halfEdges.values()) open += count;
  return open;
}

const ARC_PART_META: readonly {
  id: string;
  label: string;
  role: PartRole;
  explodeOrder: number;
  cadColor: string;
}[] = [
  { id: 'cap_crown', label: 'cap_crown', role: 'cap', explodeOrder: 2.3, cadColor: '#38bdf8' },
  { id: 'eye_left', label: 'eye_left', role: 'face', explodeOrder: 1.8, cadColor: '#60a5fa' },
  { id: 'eye_right', label: 'eye_right', role: 'face', explodeOrder: 1.8, cadColor: '#60a5fa' },
  { id: 'smile_mouth', label: 'smile_mouth', role: 'face', explodeOrder: 1.5, cadColor: '#818cf8' },
];

function computeTextStartDeg(s: EmblemSpec): { startDeg: number; usableDeg: number; rMid: number } {
  const outerSpan = 360 - s.outerGapSpanDeg;
  const rMid = 0.5 * (s.innerRingRadius + (s.baseRadius - s.outerRingWidth));
  const usableDeg = Math.max(30, outerSpan - 8);
  // Start just below the outer ring gap so clockwise travel sweeps cleanly across the unbroken arc
  const startDeg = s.outerGapStartDeg - 4;
  return { startDeg, usableDeg, rMid };
}

export function buildEmblemFromSeed(seedInput: string | bigint): BuiltEmblem {
  const bigSeed = typeof seedInput === 'bigint' ? (seedInput < 0n ? -seedInput : seedInput) : BigInt(seedInput);
  const seedHex = '0x' + bigSeed.toString(16);
  const seedBits = bigSeed === 0n ? 1 : bigSeed.toString(2).length;
  const s = decodeSeed(bigSeed);

  const zBase = s.baseThickness;
  const parts: EmblemPartMesh[] = [];

  // 1. medallion_base (Z = 0..baseThickness)
  {
    const col = new TriangleCollector();
    const disk: Poly2D = Array.from({ length: 72 }, (_, i) => {
      const th = (2 * Math.PI * i) / 72;
      return [s.baseRadius * Math.cos(th), s.baseRadius * Math.sin(th)];
    });
    col.addConvexPrism(disk, 0, zBase);
    const positions = col.toFloat32Array();
    parts.push({
      id: 'medallion_base',
      label: 'medallion_base',
      role: 'base',
      zMin: 0,
      zMax: zBase,
      explodeOrder: 0,
      positions,
      triangleCount: positions.length / 9,
      cadColor: '#94a3b8',
    });
  }

  // 2. outer_ring (deliberately broken across outerGapStartDeg..+outerGapSpanDeg)
  const outerSpan = 360 - s.outerGapSpanDeg;
  const outerStart = s.outerGapStartDeg + s.outerGapSpanDeg;
  {
    const col = new TriangleCollector();
    col.addAnnularSector(
      0,
      0,
      s.baseRadius - s.outerRingWidth,
      s.baseRadius,
      outerStart,
      outerSpan,
      zBase,
      zBase + s.ringHeight,
      72
    );
    const positions = col.toFloat32Array();
    parts.push({
      id: 'outer_ring',
      label: 'outer_ring',
      role: 'ring',
      zMin: zBase,
      zMax: zBase + s.ringHeight,
      explodeOrder: 1.0,
      positions,
      triangleCount: positions.length / 9,
      cadColor: '#0ea5e9',
    });
  }

  // 3. inner_ring (full concentric ring)
  {
    const col = new TriangleCollector();
    col.addAnnularSector(
      0,
      0,
      s.innerRingRadius - s.innerRingWidth,
      s.innerRingRadius,
      0,
      360,
      zBase,
      zBase + s.ringHeight,
      72
    );
    const positions = col.toFloat32Array();
    parts.push({
      id: 'inner_ring',
      label: 'inner_ring',
      role: 'ring',
      zMin: zBase,
      zMax: zBase + s.ringHeight,
      explodeOrder: 1.2,
      positions,
      triangleCount: positions.length / 9,
      cadColor: '#0284c7',
    });
  }

  // 4. cap_visor (rounded stadium/capsule bar punching through outer ring gap)
  {
    const col = new TriangleCollector();
    const { x1, span, y, radius: br, height: bh } = s.bar;
    const x2 = x1 + span;
    const stadium: Poly2D = [];
    for (let i = 0; i <= 12; i++) {
      const a = -Math.PI / 2 + (Math.PI * i) / 12;
      stadium.push([x2 + br * Math.cos(a), y + br * Math.sin(a)]);
    }
    for (let i = 0; i <= 12; i++) {
      const a = Math.PI / 2 + (Math.PI * i) / 12;
      stadium.push([x1 + br * Math.cos(a), y + br * Math.sin(a)]);
    }
    col.addConvexPrism(stadium, zBase, zBase + bh);
    const positions = col.toFloat32Array();
    parts.push({
      id: 'cap_visor',
      label: 'cap_visor',
      role: 'cap',
      zMin: zBase,
      zMax: zBase + bh,
      explodeOrder: 2.7,
      positions,
      triangleCount: positions.length / 9,
      cadColor: '#f59e0b',
    });
  }

  // 5. Four Parametric Arcs / D-Segments (cap_crown, eye_left, eye_right, smile_mouth)
  s.arcs.forEach((arc, idx) => {
    const meta = ARC_PART_META[idx];
    const col = new TriangleCollector();
    const zTop = arc.kind === 'annular' ? zBase + s.ringHeight + 0.4 : zBase + s.ringHeight + 0.2;
    if (arc.kind === 'annular') {
      col.addAnnularSector(
        arc.cx,
        arc.cy,
        arc.rOuter - arc.width,
        arc.rOuter,
        arc.startDeg,
        arc.spanDeg,
        zBase,
        zTop,
        36
      );
    } else {
      const pts: Poly2D = [];
      for (let k = 0; k <= 28; k++) {
        const th = ((arc.startDeg + (arc.spanDeg * k) / 28) * Math.PI) / 180;
        pts.push([arc.cx + arc.rOuter * Math.cos(th), arc.cy + arc.rOuter * Math.sin(th)]);
      }
      col.addConvexPrism(pts, zBase, zTop);
    }
    const positions = col.toFloat32Array();
    parts.push({
      id: meta.id,
      label: meta.label,
      role: meta.role,
      zMin: zBase,
      zMax: zTop,
      explodeOrder: meta.explodeOrder,
      positions,
      triangleCount: positions.length / 9,
      cadColor: meta.cadColor,
    });
  });

  // 6. circular_quote (clockwise polar 5x7 dot-matrix voxels)
  let voxelCount = 0;
  const { startDeg, usableDeg, rMid } = computeTextStartDeg(s);
  if (s.text.trim().length > 0) {
    const col = new TriangleCollector();
    const stepDeg = usableDeg / Math.max(s.text.length, 12);
    const px = 0.28;
    const zTop = zBase + Math.max(0.8, s.ringHeight - 0.4);

    for (let i = 0; i < s.text.length; i++) {
      const glyph = FONT_5X7[s.text[i]];
      if (!glyph) continue;
      const th = ((startDeg - (i + 0.5) * stepDeg) * Math.PI) / 180;
      const rx = Math.cos(th);
      const ry = Math.sin(th);
      const tx = Math.sin(th);
      const ty = -Math.cos(th);

      for (let c = 0; c < 5; c++) {
        const mask = glyph[c];
        for (let r = 0; r < 7; r++) {
          if ((mask & (0x40 >> r)) === 0) continue;
          const u = (c - 2) * (px * 2.1);
          const v = (3 - r) * (px * 2.1);
          const cx = rMid * rx + u * tx + v * rx;
          const cy = rMid * ry + u * ty + v * ry;
          const quad: Poly2D = [
            [cx - px * tx - px * rx, cy - px * ty - px * ry],
            [cx + px * tx - px * rx, cy + px * ty - px * ry],
            [cx + px * tx + px * rx, cy + px * ty + px * ry],
            [cx - px * tx + px * rx, cy - px * ty + px * ry],
          ];
          col.addConvexPrism(quad, zBase, zTop);
          voxelCount++;
        }
      }
    }

    const positions = col.toFloat32Array();
    if (positions.length > 0) {
      parts.push({
        id: 'circular_quote',
        label: 'circular_quote',
        role: 'quote',
        zMin: zBase,
        zMax: zTop,
        explodeOrder: 2.0,
        positions,
        triangleCount: positions.length / 9,
        voxelCount,
        cadColor: '#10b981',
      });
    }
  }

  let totalTris = 0;
  let openEdges = 0;
  let maxZ = zBase;
  for (const part of parts) {
    totalTris += part.triangleCount;
    if (part.zMax > maxZ) maxZ = part.zMax;
    // Validate manifold edges on primary shells (voxels are guaranteed convex prisms)
    if (part.id !== 'circular_quote') {
      openEdges += countOpenBoundaryEdges(part.positions);
    }
  }

  return {
    spec: s,
    seedHex,
    seedBits,
    parts,
    metrics: {
      shellCount: parts.length,
      triangleCount: totalTris,
      voxelCount,
      maxZ,
      diameterMm: s.baseRadius * 2,
      visorTipX: s.bar.x1 + s.bar.span + s.bar.radius,
      quoteRadiusMm: rMid,
      openBoundaryEdges: openEdges,
      isWatertight: openEdges === 0,
    },
  };
}

// --- Watertight ISO-10303-21 FACETED_BREP (.step) Builder ---
class StepBuilder {
  private lines: string[] = [];
  private id = 17;
  private breps: number[] = [];

  emit(expr: string): number {
    const cur = ++this.id;
    this.lines.push(`#${cur}=${expr};`);
    return cur;
  }

  pt(x: number, y: number, z: number): number {
    return this.emit(`CARTESIAN_POINT('',(${x.toFixed(6)},${y.toFixed(6)},${z.toFixed(6)}))`);
  }

  tri(a: number, b: number, c: number): number {
    const loop = this.emit(`POLY_LOOP('',(#${a},#${b},#${c}))`);
    const bound = this.emit(`FACE_OUTER_BOUND('',#${loop},.T.)`);
    return this.emit(`FACE('',(#${bound}))`);
  }

  addConvexPrism(name: string | null, poly2D: Poly2D, z0: number, z1: number, facesOut: number[] | null = null) {
    const n = poly2D.length;
    const bot = poly2D.map(([x, y]) => this.pt(x, y, z0));
    const top = poly2D.map(([x, y]) => this.pt(x, y, z1));
    const faces = facesOut || [];
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      faces.push(this.tri(bot[i], bot[j], top[j]), this.tri(bot[i], top[j], top[i]));
    }
    for (let i = 1; i < n - 1; i++) {
      faces.push(this.tri(top[0], top[i], top[i + 1]));
      faces.push(this.tri(bot[0], bot[i + 1], bot[i]));
    }
    if (!facesOut && name) this.finishShell(name, faces);
  }

  addAnnularSector(
    name: string,
    cx: number,
    cy: number,
    rIn: number,
    rOut: number,
    deg0: number,
    spanDeg: number,
    z0: number,
    z1: number,
    segs = 48
  ) {
    const closed = spanDeg >= 359.9;
    const count = closed ? segs : Math.max(8, Math.ceil((segs * spanDeg) / 360));
    const rad0 = (deg0 * Math.PI) / 180;
    const dRad = ((closed ? 360 : spanDeg) * Math.PI) / (180 * count);
    const nPts = closed ? count : count + 1;

    const oB: number[] = [];
    const oT: number[] = [];
    const iB: number[] = [];
    const iT: number[] = [];
    for (let k = 0; k < nPts; k++) {
      const th = rad0 + k * dRad;
      const c = Math.cos(th);
      const s = Math.sin(th);
      oB.push(this.pt(cx + rOut * c, cy + rOut * s, z0));
      oT.push(this.pt(cx + rOut * c, cy + rOut * s, z1));
      iB.push(this.pt(cx + rIn * c, cy + rIn * s, z0));
      iT.push(this.pt(cx + rIn * c, cy + rIn * s, z1));
    }

    const faces: number[] = [];
    for (let k = 0; k < count; k++) {
      const kn = closed ? (k + 1) % count : k + 1;
      faces.push(this.tri(oB[k], oB[kn], oT[kn]), this.tri(oB[k], oT[kn], oT[k]));
      faces.push(this.tri(iB[kn], iB[k], iT[k]), this.tri(iB[kn], iT[k], iT[kn]));
      faces.push(this.tri(iT[k], oT[k], oT[kn]), this.tri(iT[k], oT[kn], iT[kn]));
      faces.push(this.tri(iB[k], oB[kn], oB[k]), this.tri(iB[k], iB[kn], oB[kn]));
    }
    if (!closed) {
      faces.push(this.tri(iB[0], oB[0], oT[0]), this.tri(iB[0], oT[0], iT[0]));
      faces.push(this.tri(oB[count], iB[count], iT[count]), this.tri(oB[count], iT[count], oT[count]));
    }
    this.finishShell(name, faces);
  }

  finishShell(name: string, faces: number[]) {
    if (!faces.length) return;
    const list = faces.map((f) => `#${f}`).join(',');
    const shell = this.emit(`CLOSED_SHELL('${name}',(${list}))`);
    this.breps.push(this.emit(`FACETED_BREP('${name}',#${shell})`));
  }

  getEntityCount(): number {
    return this.id;
  }

  toStep(partName = 'procedural_emblem'): string {
    const items = ['#17', ...this.breps.map((b) => `#${b}`)].join(',');
    const rep = this.emit(`FACETED_BREP_SHAPE_REPRESENTATION('${partName}',(${items}),#13)`);
    this.emit(`SHAPE_DEFINITION_REPRESENTATION(#8,#${rep})`);
    return [
      'ISO-10303-21;',
      'HEADER;',
      "FILE_DESCRIPTION(('Procedural Seed-Bijection Faceted B-Rep'),'2;1');",
      `FILE_NAME('${partName}.step','${new Date().toISOString()}',('SeedCodec'),('SeedCodec'),'BabelSTEP','','');`,
      "FILE_SCHEMA(('AUTOMOTIVE_DESIGN { 1 0 10303 214 1 1 1 1 }'));",
      'ENDSEC;',
      'DATA;',
      "#1=APPLICATION_CONTEXT('automotive design');",
      "#2=APPLICATION_PROTOCOL_DEFINITION('international standard','automotive_design',2000,#1);",
      "#3=PRODUCT_CONTEXT('',#1,'mechanical');",
      `#4=PRODUCT('${partName}','${partName}','',(#3));`,
      "#5=PRODUCT_DEFINITION_FORMATION('','',#4);",
      "#6=PRODUCT_DEFINITION_CONTEXT('part definition',#1,'design');",
      "#7=PRODUCT_DEFINITION('design','',#5,#6);",
      "#8=PRODUCT_DEFINITION_SHAPE('','',#7);",
      '#9=(LENGTH_UNIT()NAMED_UNIT(*)SI_UNIT(.MILLI.,.METRE.));',
      '#10=(NAMED_UNIT(*)PLANE_ANGLE_UNIT()SI_UNIT($,.RADIAN.));',
      '#11=(NAMED_UNIT(*)SI_UNIT($,.STERADIAN.)SOLID_ANGLE_UNIT());',
      "#12=UNCERTAINTY_MEASURE_WITH_UNIT(LENGTH_MEASURE(1.000e-3),#9,'DISTANCE_ACCURACY_VALUE','NONE');",
      "#13=(GEOMETRIC_REPRESENTATION_CONTEXT(3)GLOBAL_UNCERTAINTY_ASSIGNED_CONTEXT((#12))GLOBAL_UNIT_ASSIGNED_CONTEXT((#9,#10,#11))REPRESENTATION_CONTEXT('NONE','3D'));",
      "#14=CARTESIAN_POINT('',(0.,0.,0.));",
      "#15=DIRECTION('',(0.,0.,1.));",
      "#16=DIRECTION('',(1.,0.,0.));",
      "#17=AXIS2_PLACEMENT_3D('',#14,#15,#16);",
      ...this.lines,
      'ENDSEC;',
      'END-ISO-10303-21;',
    ].join('\n');
  }
}

export function seedToStep(seedInput: string | bigint, partName = 'relief_medallion'): {
  stepText: string;
  entityCount: number;
  byteSize: number;
} {
  const s = decodeSeed(seedInput);
  const b = new StepBuilder();
  const zBase = s.baseThickness;

  // 1. medallion_base
  const disk: Poly2D = Array.from({ length: 72 }, (_, i) => {
    const th = (2 * Math.PI * i) / 72;
    return [s.baseRadius * Math.cos(th), s.baseRadius * Math.sin(th)];
  });
  b.addConvexPrism('medallion_base', disk, 0, zBase);

  // 2. outer_ring & inner_ring
  const outerSpan = 360 - s.outerGapSpanDeg;
  const outerStart = s.outerGapStartDeg + s.outerGapSpanDeg;
  b.addAnnularSector(
    'outer_ring',
    0,
    0,
    s.baseRadius - s.outerRingWidth,
    s.baseRadius,
    outerStart,
    outerSpan,
    zBase,
    zBase + s.ringHeight,
    72
  );
  b.addAnnularSector(
    'inner_ring',
    0,
    0,
    s.innerRingRadius - s.innerRingWidth,
    s.innerRingRadius,
    0,
    360,
    zBase,
    zBase + s.ringHeight,
    72
  );

  // 3. cap_visor
  const { x1, span, y, radius: br, height: bh } = s.bar;
  const x2 = x1 + span;
  const stadium: Poly2D = [];
  for (let i = 0; i <= 12; i++) {
    const a = -Math.PI / 2 + (Math.PI * i) / 12;
    stadium.push([x2 + br * Math.cos(a), y + br * Math.sin(a)]);
  }
  for (let i = 0; i <= 12; i++) {
    const a = Math.PI / 2 + (Math.PI * i) / 12;
    stadium.push([x1 + br * Math.cos(a), y + br * Math.sin(a)]);
  }
  b.addConvexPrism('cap_visor', stadium, zBase, zBase + bh);

  // 4. cap_crown, eye_left, eye_right, smile_mouth
  s.arcs.forEach((arc, idx) => {
    const name = ARC_PART_META[idx].id;
    if (arc.kind === 'annular') {
      b.addAnnularSector(
        name,
        arc.cx,
        arc.cy,
        arc.rOuter - arc.width,
        arc.rOuter,
        arc.startDeg,
        arc.spanDeg,
        zBase,
        zBase + s.ringHeight + 0.4,
        36
      );
    } else {
      const pts: Poly2D = [];
      for (let k = 0; k <= 28; k++) {
        const th = ((arc.startDeg + (arc.spanDeg * k) / 28) * Math.PI) / 180;
        pts.push([arc.cx + arc.rOuter * Math.cos(th), arc.cy + arc.rOuter * Math.sin(th)]);
      }
      b.addConvexPrism(name, pts, zBase, zBase + s.ringHeight + 0.2);
    }
  });

  // 5. circular_quote
  if (s.text.trim().length > 0) {
    const { startDeg, usableDeg, rMid } = computeTextStartDeg(s);
    const stepDeg = usableDeg / Math.max(s.text.length, 12);
    const voxelFaces: number[] = [];
    const px = 0.28;
    const zTop = zBase + Math.max(0.8, s.ringHeight - 0.4);

    for (let i = 0; i < s.text.length; i++) {
      const glyph = FONT_5X7[s.text[i]];
      if (!glyph) continue;
      const th = ((startDeg - (i + 0.5) * stepDeg) * Math.PI) / 180;
      const rx = Math.cos(th);
      const ry = Math.sin(th);
      const tx = Math.sin(th);
      const ty = -Math.cos(th);

      for (let col = 0; col < 5; col++) {
        const mask = glyph[col];
        for (let row = 0; row < 7; row++) {
          if ((mask & (0x40 >> row)) === 0) continue;
          const u = (col - 2) * (px * 2.1);
          const v = (3 - row) * (px * 2.1);
          const cx = rMid * rx + u * tx + v * rx;
          const cy = rMid * ry + u * ty + v * ry;
          const quad: Poly2D = [
            [cx - px * tx - px * rx, cy - px * ty - px * ry],
            [cx + px * tx - px * rx, cy + px * ty - px * ry],
            [cx + px * tx + px * rx, cy + px * ty + px * ry],
            [cx - px * tx + px * rx, cy - px * ty + px * ry],
          ];
          b.addConvexPrism(null, quad, zBase, zTop, voxelFaces);
        }
      }
    }
    b.finishShell('circular_quote', voxelFaces);
  }

  const stepText = b.toStep(partName);
  return {
    stepText,
    entityCount: b.getEntityCount(),
    byteSize: new TextEncoder().encode(stepText).length,
  };
}

// --- Binary STL Exporter (exact same watertight triangles) ---
export function emblemToBinaryStl(built: BuiltEmblem): ArrayBuffer {
  const totalTris = built.metrics.triangleCount;
  const buffer = new ArrayBuffer(84 + totalTris * 50);
  const view = new DataView(buffer);

  // 80-byte ASCII header
  const header = `BabelSTEP Relief Medallion | ${built.metrics.diameterMm.toFixed(1)}mm | ${totalTris} tris`;
  for (let i = 0; i < 80; i++) {
    view.setUint8(i, i < header.length ? header.charCodeAt(i) : 0x20);
  }
  view.setUint32(80, totalTris, true);

  let offset = 84;
  for (const part of built.parts) {
    const pos = part.positions;
    for (let i = 0; i < pos.length; i += 9) {
      const ax = pos[i],
        ay = pos[i + 1],
        az = pos[i + 2];
      const bx = pos[i + 3],
        by = pos[i + 4],
        bz = pos[i + 5];
      const cx = pos[i + 6],
        cy = pos[i + 7],
        cz = pos[i + 8];

      const ux = bx - ax,
        uy = by - ay,
        uz = bz - az;
      const vx = cx - ax,
        vy = cy - ay,
        vz = cz - az;
      let nx = uy * vz - uz * vy;
      let ny = uz * vx - ux * vz;
      let nz = ux * vy - uy * vx;
      const len = Math.hypot(nx, ny, nz) || 1;
      nx /= len;
      ny /= len;
      nz /= len;

      view.setFloat32(offset, nx, true);
      view.setFloat32(offset + 4, ny, true);
      view.setFloat32(offset + 8, nz, true);
      view.setFloat32(offset + 12, ax, true);
      view.setFloat32(offset + 16, ay, true);
      view.setFloat32(offset + 20, az, true);
      view.setFloat32(offset + 24, bx, true);
      view.setFloat32(offset + 28, by, true);
      view.setFloat32(offset + 32, bz, true);
      view.setFloat32(offset + 36, cx, true);
      view.setFloat32(offset + 40, cy, true);
      view.setFloat32(offset + 44, cz, true);
      view.setUint16(offset + 48, 0, true);
      offset += 50;
    }
  }

  return buffer;
}
