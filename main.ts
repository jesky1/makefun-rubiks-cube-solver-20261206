// Rubik's Cube solver — my own implementation of Kociemba's two-phase algorithm.
// Implemented from scratch for rubiks-cube-solver-01-run-20261129 (@jesky).
// Cube model: cubie arrays cp/co (8 corners), ep/eo (12 edges), faces U,R,F,D,L,B.
// Move m = face*3 + power (0 = quarter clockwise, 1 = half, 2 = counter-quarter).

const FACES = 'URFDLB';

// Corner slots URF,UFL,ULB,UBR,DFR,DLF,DBL,DRB ; edge slots UR,UF,UL,UB,DR,DF,DL,DB,FR,FL,BL,BR.
const BASIC = [
  // U
  { cp: [3, 0, 1, 2, 4, 5, 6, 7], co: [0, 0, 0, 0, 0, 0, 0, 0],
    ep: [3, 0, 1, 2, 4, 5, 6, 7, 8, 9, 10, 11], eo: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0] },
  // R
  { cp: [4, 1, 2, 0, 7, 5, 6, 3], co: [2, 0, 0, 1, 1, 0, 0, 2], ep: [8, 1, 2, 3, 11, 5, 6, 7, 4, 9, 10, 0], eo: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0] },
  // F
  { cp: [1, 5, 2, 3, 0, 4, 6, 7], co: [1, 2, 0, 0, 2, 1, 0, 0], ep: [0, 9, 2, 3, 4, 8, 6, 7, 1, 5, 10, 11], eo: [0, 1, 0, 0, 0, 1, 0, 0, 1, 1, 0, 0] },
  // D
  { cp: [0, 1, 2, 3, 5, 6, 7, 4], co: [0, 0, 0, 0, 0, 0, 0, 0], ep: [0, 1, 2, 3, 5, 6, 7, 4, 8, 9, 10, 11], eo: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0] },
  // L
  { cp: [0, 2, 6, 3, 4, 1, 5, 7], co: [0, 1, 2, 0, 0, 2, 1, 0], ep: [0, 1, 10, 3, 4, 5, 9, 7, 8, 2, 6, 11], eo: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0] },
  // B
  { cp: [0, 1, 3, 7, 4, 5, 2, 6], co: [0, 0, 1, 2, 0, 0, 2, 1], ep: [0, 1, 2, 11, 4, 5, 6, 10, 8, 9, 3, 7], eo: [0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 1, 1] },
];

// Facelet positions (Kociemba order U,R,F,D,L,B, 9 each) of each cubie's stickers.
const f = (face, n) => 9 * FACES.indexOf(face) + n - 1;
const CORNER_FACELET = [
  [f('U', 9), f('R', 1), f('F', 3)], [f('U', 7), f('F', 1), f('L', 3)],
  [f('U', 1), f('L', 1), f('B', 3)], [f('U', 3), f('B', 1), f('R', 3)],
  [f('D', 3), f('F', 9), f('R', 7)], [f('D', 1), f('L', 9), f('F', 7)],
  [f('D', 7), f('B', 9), f('L', 7)], [f('D', 9), f('R', 9), f('B', 7)],
];
const EDGE_FACELET = [
  [f('U', 6), f('R', 2)], [f('U', 8), f('F', 2)], [f('U', 4), f('L', 2)], [f('U', 2), f('B', 2)],
  [f('D', 6), f('R', 8)], [f('D', 2), f('F', 8)], [f('D', 4), f('L', 8)], [f('D', 8), f('B', 8)],
  [f('F', 6), f('R', 4)], [f('F', 4), f('L', 6)], [f('B', 6), f('L', 4)], [f('B', 4), f('R', 6)],
];
const CORNER_COLOR = ['URF', 'UFL', 'ULB', 'UBR', 'DFR', 'DLF', 'DBL', 'DRB'];
const EDGE_COLOR = ['UR', 'UF', 'UL', 'UB', 'DR', 'DF', 'DL', 'DB', 'FR', 'FL', 'BL', 'BR'];

class Cube {
  constructor() {
    this.cp = [0, 1, 2, 3, 4, 5, 6, 7];
    this.co = [0, 0, 0, 0, 0, 0, 0, 0];
    this.ep = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
    this.eo = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
  }
  clone() {
    const c = new Cube();
    c.cp = this.cp.slice(); c.co = this.co.slice();
    c.ep = this.ep.slice(); c.eo = this.eo.slice();
    return c;
  }
  // this = this * m (apply face turn m, corners only / edges only helpers)
  cmul(m) {
    const cp = new Array(8), co = new Array(8);
    for (let t = 0; t < 8; t++) { const s = m.cp[t]; cp[t] = this.cp[s]; co[t] = (this.co[s] + m.co[t]) % 3; }
    this.cp = cp; this.co = co;
    return this;
  }
  emul(m) {
    const ep = new Array(12), eo = new Array(12);
    for (let t = 0; t < 12; t++) { const s = m.ep[t]; ep[t] = this.ep[s]; eo[t] = (this.eo[s] + m.eo[t]) % 2; }
    this.ep = ep; this.eo = eo;
    return this;
  }
  turn(mv) {
    const face = BASIC[(mv / 3) | 0];
    const n = (mv % 3) + 1;
    for (let k = 0; k < n; k++) { this.cmul(face); this.emul(face); }
    return this;
  }
  apply(moves) { for (const mv of moves) this.turn(mv); return this; }
  isSolved() {
    for (let i = 0; i < 8; i++) if (this.cp[i] !== i || this.co[i] !== 0) return false;
    for (let i = 0; i < 12; i++) if (this.ep[i] !== i || this.eo[i] !== 0) return false;
    return true;
  }
  toFacelets() {
    const out = new Array(54);
    for (let i = 0; i < 6; i++) out[9 * i + 4] = FACES[i];
    for (let i = 0; i < 8; i++) for (let n = 0; n < 3; n++) out[CORNER_FACELET[i][(n + this.co[i]) % 3]] = CORNER_COLOR[this.cp[i]][n];
    for (let i = 0; i < 12; i++) for (let n = 0; n < 2; n++) out[EDGE_FACELET[i][(n + this.eo[i]) % 2]] = EDGE_COLOR[this.ep[i]][n];
    return out.join('');
  }
  // Inverse cube: moves solving this solve the original when inverted.
  invert() {
    const c = new Cube();
    for (let i = 0; i < 8; i++) { c.cp[this.cp[i]] = i; c.co[this.cp[i]] = (3 - this.co[i]) % 3; }
    for (let i = 0; i < 12; i++) { c.ep[this.ep[i]] = i; c.eo[this.ep[i]] = this.eo[i]; }
    return c;
  }
  static fromFacelets(s) {
    if (typeof s !== 'string' || !/^[URFDLB]{54}$/.test(s)) return null;
    for (let i = 0; i < 6; i++) if (s[9 * i + 4] !== FACES[i]) return null;
    const c = new Cube();
    const seenC = new Set();
    for (let i = 0; i < 8; i++) {
      let ori = 0;
      while (ori < 3 && s[CORNER_FACELET[i][ori]] !== 'U' && s[CORNER_FACELET[i][ori]] !== 'D') ori++;
      if (ori === 3) return null;
      const col1 = s[CORNER_FACELET[i][(ori + 1) % 3]];
      const col2 = s[CORNER_FACELET[i][(ori + 2) % 3]];
      const j = CORNER_COLOR.findIndex((cc) => cc[0] === s[CORNER_FACELET[i][ori]] && cc[1] === col1 && cc[2] === col2);
      if (j < 0 || seenC.has(j)) return null;
      seenC.add(j);
      c.cp[i] = j; c.co[i] = ori;
    }
    const seenE = new Set();
    for (let i = 0; i < 12; i++) {
      const a = s[EDGE_FACELET[i][0]], b = s[EDGE_FACELET[i][1]];
      let j = EDGE_COLOR.findIndex((ec) => ec[0] === a && ec[1] === b);
      let o = 0;
      if (j < 0) { j = EDGE_COLOR.findIndex((ec) => ec[0] === b && ec[1] === a); o = 1; }
      if (j < 0 || seenE.has(j)) return null;
      seenE.add(j);
      c.ep[i] = j; c.eo[i] = o;
    }
    if (c.toFacelets() !== s) return null;
    return c;
  }
}

const moveName = (m) => FACES[(m / 3) | 0] + ['', '2', "'"][m % 3];
const invertMove = (m) => { const f0 = (m / 3) | 0, p = m % 3; return f0 * 3 + (p === 1 ? 1 : 2 - p); };
const invertMoves = (ms) => { const out = []; for (let i = ms.length - 1; i >= 0; i--) out.push(invertMove(ms[i])); return out; };

// ---------------------------------------------------------------- coordinates
const fact = [1, 1, 2, 6, 24, 120, 720, 5040, 40320, 362880, 3628800, 39916800, 479001600];
const Cnk = (n, k) => {
  if (k < 0 || k > n) return 0;
  if (k > n - k) k = n - k;
  let s = 1;
  for (let i = 0; i < k; i++) { s *= (n - i); s /= (i + 1); }
  return s;
};
const rotL = (a, l, r) => { const t = a[l]; for (let i = l; i < r; i++) a[i] = a[i + 1]; a[r] = t; };
const rotR = (a, l, r) => { const t = a[r]; for (let i = r; i > l; i--) a[i] = a[i - 1]; a[l] = t; };

// Permutation index of cubies `start..end` (corners if corners, else edges), from the end when fromEnd.
function permIndex(corners, start, end, fromEnd = false) {
  const n = end - start; // our cubies are start..end inclusive -> n+1 of them
  const maxB = fact[n + 1];
  const maxAll = corners ? 7 : 11;
  const name = corners ? 'cp' : 'ep';
  const our = new Array(n + 1);
  return {
    set(cube, idx) {
      for (let i = 0; i <= n; i++) our[i] = i + start;
      let b = idx % maxB;
      let a = (idx / maxB) | 0;
      const perm = cube[name];
      for (let i = 0; i <= maxAll; i++) perm[i] = -1;
      for (let j = 1; j <= n; j++) {
        let k = b % (j + 1);
        b = (b / (j + 1)) | 0;
        while (k-- > 0) rotR(our, 0, j);
      }
      let x = n;
      if (fromEnd) {
        for (let j = 0; j <= maxAll; j++) {
          const c = Cnk(maxAll - j, x + 1);
          if (a - c >= 0) { perm[j] = our[n - x]; a -= c; x--; }
        }
      } else {
        for (let j = maxAll; j >= 0; j--) {
          const c = Cnk(j, x + 1);
          if (a - c >= 0) { perm[j] = our[x]; a -= c; x--; }
        }
      }
      return cube;
    },
    get(cube) {
      const perm = cube[name];
      for (let i = 0; i <= n; i++) our[i] = -1;
      let a = 0, b = 0, x = 0;
      if (fromEnd) {
        for (let j = maxAll; j >= 0; j--) {
          if (start <= perm[j] && perm[j] <= end) { a += Cnk(maxAll - j, x + 1); our[n - x] = perm[j]; x++; }
        }
      } else {
        for (let j = 0; j <= maxAll; j++) {
          if (start <= perm[j] && perm[j] <= end) { a += Cnk(j, x + 1); our[x] = perm[j]; x++; }
        }
      }
      for (let j = n; j >= 0; j--) {
        let k = 0;
        while (our[j] !== start + j) { rotL(our, 0, j); k++; }
        b = (j + 1) * b + k;
      }
      return a * maxB + b;
    },
  };
}

const COORD = {
  twist: {
    set(cube, v) {
      let parity = 0;
      for (let i = 6; i >= 0; i--) { const o = v % 3; v = (v / 3) | 0; cube.co[i] = o; parity += o; }
      cube.co[7] = (3 - (parity % 3)) % 3;
      return cube;
    },
    get(cube) { let v = 0; for (let i = 0; i <= 6; i++) v = 3 * v + cube.co[i]; return v; },
  },
  flip: {
    set(cube, v) {
      let parity = 0;
      for (let i = 10; i >= 0; i--) { const o = v % 2; v = (v / 2) | 0; cube.eo[i] = o; parity += o; }
      cube.eo[11] = (2 - (parity % 2)) % 2;
      return cube;
    },
    get(cube) { let v = 0; for (let i = 0; i <= 10; i++) v = 2 * v + cube.eo[i]; return v; },
  },
  URFtoDLF: permIndex(true, 0, 5),
  URtoUL: permIndex(false, 0, 2),
  UBtoDF: permIndex(false, 3, 5),
  URtoDF: permIndex(false, 0, 5),
  FRtoBR: permIndex(false, 8, 11, true),
};

const cornerParity = (cube) => {
  let s = 0;
  for (let i = 7; i >= 1; i--) for (let j = i - 1; j >= 0; j--) if (cube.cp[j] > cube.cp[i]) s++;
  return s % 2;
};

// ---------------------------------------------------------------- tables
const N = {
  TWIST: 2187, FLIP: 2048, FRtoBR: 11880, SLICE1: 495, SLICE2: 24,
  URFtoDLF: 20160, URtoDF: 20160, URtoUL: 1320, UBtoDF: 1320, PARITY: 2,
};
const PARITY_MOVE = [
  [1, 0, 1, 1, 0, 1, 1, 0, 1, 1, 0, 1, 1, 0, 1, 1, 0, 1],
  [0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0],
];
const MOVES2 = [0, 1, 2, 4, 7, 9, 10, 11, 13, 16]; // U,U2,U',R2,F2,D,D2,D',L2,B2
const IN_MOVES2 = new Uint8Array(18);
for (const m of MOVES2) IN_MOVES2[m] = 1;

// Allowed next moves after a move of face `last` (6 = none): no same face twice,
// opposite faces only in U-D, R-L, F-B order.
function nextList(phase2) {
  const out = [];
  for (let last = 0; last <= 6; last++) {
    const arr = [];
    const cand = phase2 ? MOVES2 : Array.from({ length: 18 }, (_, m) => m);
    for (const m of cand) {
      const f0 = (m / 3) | 0;
      if (last === 6 || (f0 !== last && f0 !== last - 3)) arr.push(m);
    }
    out.push(Int8Array.from(arr));
  }
  return out;
}
const NEXT1 = nextList(false);
const NEXT2 = nextList(true);

function buildMoveTable(corners, coord, size) {
  // Allocation-free: operate on preallocated cubie arrays; COORD set/get only read
  // .cp/.co/.ep/.eo, so a plain object holding the arrays suffices.
  const table = new Int32Array(size * 18);
  const cp = [0, 1, 2, 3, 4, 5, 6, 7], co = [0, 0, 0, 0, 0, 0, 0, 0];
  const ep = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11], eo = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
  const cube = { cp, co, ep, eo };
  const tcp = new Array(8), tco = new Array(8), tep = new Array(12), teo = new Array(12);
  const applyBasic = (m) => {
    if (corners) {
      for (let t = 0; t < 8; t++) { tcp[t] = cp[m.cp[t]]; tco[t] = (co[m.cp[t]] + m.co[t]) % 3; }
      for (let t = 0; t < 8; t++) { cp[t] = tcp[t]; co[t] = tco[t]; }
    } else {
      for (let t = 0; t < 12; t++) { tep[t] = ep[m.ep[t]]; teo[t] = (eo[m.ep[t]] + m.eo[t]) % 2; }
      for (let t = 0; t < 12; t++) { ep[t] = tep[t]; eo[t] = teo[t]; }
    }
  };
  for (let i = 0; i < size; i++) {
    COORD[coord].set(cube, i);
    for (let j = 0; j < 6; j++) {
      for (let k = 0; k < 3; k++) {
        applyBasic(BASIC[j]);
        table[i * 18 + j * 3 + k] = COORD[coord].get(cube);
      }
      applyBasic(BASIC[j]);
    }
  }
  return table;
}

// Queue BFS pruning table: size entries, moves list, next(i, m) transition.
function buildPrune(size, moves, next) {
  const table = new Uint8Array(size).fill(255);
  table[0] = 0;
  const queue = new Int32Array(size);
  let head = 0, tail = 1, done = 1;
  queue[0] = 0;
  let depth = 0;
  while (done < size) {
    depth++;
    const levelEnd = tail;
    while (head < levelEnd) {
      const i = queue[head++];
      for (let k = 0; k < moves.length; k++) {
        const j = next(i, moves[k]);
        if (table[j] === 255) { table[j] = depth; queue[tail++] = j; done++; }
      }
    }
  }
  return table;
}

let T = null;
function initTables() {
  if (T) return T;
  T = {};
  T.twist = buildMoveTable(true, 'twist', N.TWIST);
  T.flip = buildMoveTable(false, 'flip', N.FLIP);
  T.FRtoBR = buildMoveTable(false, 'FRtoBR', N.FRtoBR);
  T.URFtoDLF = buildMoveTable(true, 'URFtoDLF', N.URFtoDLF);
  T.URtoDF = buildMoveTable(false, 'URtoDF', N.URtoDF);
  T.URtoUL = buildMoveTable(false, 'URtoUL', N.URtoUL);
  T.UBtoDF = buildMoveTable(false, 'UBtoDF', N.UBtoDF);
  // merge URtoUL x UBtoDF -> URtoDF
  T.merge = new Int32Array(336 * 336);
  const a = new Cube(), b = new Cube();
  for (let x = 0; x < 336; x++) {
    for (let y = 0; y < 336; y++) {
      COORD.URtoUL.set(a, x);
      COORD.UBtoDF.set(b, y);
      let bad = false;
      for (let i = 0; i < 8; i++) {
        if (a.ep[i] !== -1) {
          if (b.ep[i] !== -1) { bad = true; break; }
          b.ep[i] = a.ep[i];
        }
      }
      T.merge[x * 336 + y] = bad ? -1 : COORD.URtoDF.get(b);
    }
  }
  const all = Array.from({ length: 18 }, (_, m) => m);
  const S1 = N.SLICE1;
  // Slice-only move table: the slice coordinate evolves independently of the exact
  // permutation of the slice edges, so sliceMove[s][m] = (FRtoBR[(s*24)*18+m] / 24).
  T.sliceMove = new Int16Array(S1 * 18);
  for (let s = 0; s < S1; s++) for (let m = 0; m < 18; m++) T.sliceMove[s * 18 + m] = (T.FRtoBR[s * 24 * 18 + m] / 24) | 0;
  T.sliceTwist = buildPrune(S1 * N.TWIST, all, (i, m) => {
    const slice = i % S1, twist = (i / S1) | 0;
    return T.twist[twist * 18 + m] * S1 + T.sliceMove[slice * 18 + m];
  });
  T.sliceFlip = buildPrune(S1 * N.FLIP, all, (i, m) => {
    const slice = i % S1, flip = (i / S1) | 0;
    return T.flip[flip * 18 + m] * S1 + T.sliceMove[slice * 18 + m];
  });
  const S2 = N.SLICE2;
  T.sliceURFtoDLFParity = buildPrune(S2 * N.URFtoDLF * 2, MOVES2, (i, m) => {
    const parity = i % 2, slice = ((i / 2) | 0) % S2, c = (i / 2 / S2) | 0;
    return (T.URFtoDLF[c * 18 + m] * S2 + T.FRtoBR[slice * 18 + m]) * 2 + PARITY_MOVE[parity][m];
  });
  T.sliceURtoDFParity = buildPrune(S2 * N.URtoDF * 2, MOVES2, (i, m) => {
    const parity = i % 2, slice = ((i / 2) | 0) % S2, c = (i / 2 / S2) | 0;
    return (T.URtoDF[c * 18 + m] * S2 + T.FRtoBR[slice * 18 + m]) * 2 + PARITY_MOVE[parity][m];
  });
  T.COORD = COORD;
  T.PARITY_MOVE = PARITY_MOVE;
  T.IN_MOVES2 = IN_MOVES2;
  return T;
}
const tables = () => T;

// ---------------------------------------------------------------- search
// Two-phase search with a deterministic node budget (never the wall clock).
// solveView(cube, budget) returns {moves, nodes} — shortest found within budget.

function solveView(cube, maxLen, nodeBudget, opts = {}) {
  const { COORD, PARITY_MOVE, IN_MOVES2 } = T;
  const maxD1 = opts.maxD1 ?? 12; // phase-1 depth cap (min2phase-style)
  const flip0 = COORD.flip.get(cube);
  const twist0 = COORD.twist.get(cube);
  const frtobr0 = COORD.FRtoBR.get(cube);
  const slice0 = (frtobr0 / 24) | 0;
  const parity0 = cornerParity(cube);
  const urftodlf0 = COORD.URFtoDLF.get(cube);
  const urtoul0 = COORD.URtoUL.get(cube);
  const ubtodf0 = COORD.UBtoDF.get(cube);
  const S1 = N.SLICE1, S2 = N.SLICE2;

  const path = new Int8Array(64);
  let best = null;
  let bestLen = maxLen + 1;
  let spent = 0;
  let stop = false;

  const dist1 = (flip, twist, slice) => {
    const a = T.sliceFlip[S1 * flip + slice];
    const b = T.sliceTwist[S1 * twist + slice];
    return a > b ? a : b;
  };
  const dist2 = (urtodf, urftodlf, frtobr, parity) => {
    const a = T.sliceURtoDFParity[(S2 * urtodf + frtobr) * 2 + parity];
    const b = T.sliceURFtoDLFParity[(S2 * urftodlf + frtobr) * 2 + parity];
    return a > b ? a : b;
  };

  function phase2(depth, togo, urtodf, urftodlf, frtobr, parity, last) {
    if (++spent > nodeBudget) { stop = true; return false; }
    if (togo === 0) return urtodf === 0 && urftodlf === 0 && frtobr === 0 && parity === 0;
    if (dist2(urtodf, urftodlf, frtobr, parity) > togo) return false;
    const next = NEXT2[last];
    for (let k = 0; k < next.length; k++) {
      const m = next[k];
      path[depth] = m;
      if (phase2(depth + 1, togo - 1,
        T.URtoDF[urtodf * 18 + m], T.URFtoDLF[urftodlf * 18 + m],
        T.FRtoBR[frtobr * 18 + m], PARITY_MOVE[parity][m], (m / 3) | 0)) return true;
      if (stop) return false;
    }
    return false;
  }

  function startPhase2(d1) {
    let urftodlf = urftodlf0, frtobr = frtobr0, parity = parity0;
    let urtoul = urtoul0, ubtodf = ubtodf0;
    for (let i = 0; i < d1; i++) {
      const m = path[i];
      urftodlf = T.URFtoDLF[urftodlf * 18 + m];
      frtobr = T.FRtoBR[frtobr * 18 + m];
      parity = PARITY_MOVE[parity][m];
      urtoul = T.URtoUL[urtoul * 18 + m];
      ubtodf = T.UBtoDF[ubtodf * 18 + m];
    }
    const urtodf = T.merge[urtoul * 336 + ubtodf];
    if (urtodf < 0) return; // cannot happen for a G1 cube
    const last = d1 === 0 ? 6 : (path[d1 - 1] / 3) | 0;
    const d2min = dist2(urtodf, urftodlf, frtobr, parity);
    for (let d2 = d2min; d1 + d2 < bestLen; d2++) {
      if (phase2(d1, d2, urtodf, urftodlf, frtobr, parity, last)) {
        best = Array.from(path.subarray(0, d1 + d2));
        bestLen = d1 + d2;
        if (opts.onImprove) opts.onImprove(d1, d2, spent);
        return;
      }
      if (stop) return;
    }
  }

  function phase1(depth, togo, flip, twist, slice, last) {
    if (++spent > nodeBudget) { stop = true; return; }
    if (togo === 0) {
      if (dist1(flip, twist, slice) === 0 && (depth === 0 || !IN_MOVES2[path[depth - 1]])) startPhase2(depth);
      return;
    }
    if (dist1(flip, twist, slice) > togo) return;
    const next = NEXT1[last];
    for (let k = 0; k < next.length; k++) {
      const m = next[k];
      path[depth] = m;
      phase1(depth + 1, togo - 1,
        T.flip[flip * 18 + m], T.twist[twist * 18 + m],
        T.sliceMove[slice * 18 + m], (m / 3) | 0);
      if (stop) return;
    }
  }

  for (let d1 = 0; d1 < bestLen && d1 <= maxD1 && !stop; d1++) phase1(0, d1, flip0, twist0, slice0, 6);
  return { moves: best, nodes: spent };
}

// ---------------------------------------------------------------- rotations
// Whole-cube rotations via 3D facelet geometry. Facelet (face f, row r, col c):
//   U: p=(c-1, 1, r-1)  D: p=(c-1,-1, 1-r)  F: p=(c-1, 1-r, 1)
//   B: p=(1-c, 1-r,-1)  R: p=(1, 1-r, 1-c)  L: p=(-1, 1-r, c-1)
// A rotation is a signed permutation matrix (x,y,z) -> M(x,y,z); the 24 rotations
// are generated from Rx (U->F) and Ry (F->R).

function faceletGeom(idx) {
  const f0 = (idx / 9) | 0, r = ((idx % 9) / 3) | 0, c = idx % 3;
  let p, n;
  if (f0 === 0) { p = [c - 1, 1, r - 1]; n = [0, 1, 0]; }
  else if (f0 === 3) { p = [c - 1, -1, 1 - r]; n = [0, -1, 0]; }
  else if (f0 === 2) { p = [c - 1, 1 - r, 1]; n = [0, 0, 1]; }
  else if (f0 === 5) { p = [1 - c, 1 - r, -1]; n = [0, 0, -1]; }
  else if (f0 === 1) { p = [1, 1 - r, 1 - c]; n = [1, 0, 0]; }
  else { p = [-1, 1 - r, c - 1]; n = [-1, 0, 0]; }
  return { p, n };
}
function geomToFacelet(p, n) {
  // face from normal
  let f0;
  if (n[1] === 1) f0 = 0; else if (n[1] === -1) f0 = 3;
  else if (n[2] === 1) f0 = 2; else if (n[2] === -1) f0 = 5;
  else if (n[0] === 1) f0 = 1; else f0 = 4;
  let r, c;
  if (f0 === 0) { c = p[0] + 1; r = p[2] + 1; }
  else if (f0 === 3) { c = p[0] + 1; r = 1 - p[2]; }
  else if (f0 === 2) { c = p[0] + 1; r = 1 - p[1]; }
  else if (f0 === 5) { c = 1 - p[0]; r = 1 - p[1]; }
  else if (f0 === 1) { c = 1 - p[2]; r = 1 - p[1]; }
  else { c = p[2] + 1; r = 1 - p[1]; }
  return 9 * f0 + 3 * r + c;
}
const matMul = (M, v) => [
  M[0][0] * v[0] + M[0][1] * v[1] + M[0][2] * v[2],
  M[1][0] * v[0] + M[1][1] * v[1] + M[1][2] * v[2],
  M[2][0] * v[0] + M[2][1] * v[1] + M[2][2] * v[2],
];
const matComp = (A, B) => { // A after B: A*B
  const out = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) {
    let s = 0;
    for (let k = 0; k < 3; k++) s += A[i][k] * B[k][j];
    out[i][j] = s;
  }
  return out;
};
const matKey = (M) => M.flat().join(',');
const RX = [[1, 0, 0], [0, 0, -1], [0, 1, 0]]; // U -> F
const RY = [[0, 0, 1], [0, 1, 0], [-1, 0, 0]]; // F -> R

// All 24 rotations: {perm: facelet permutation (new string s'[perm[i]] = s[i]), faceMap: face f -> R(f)}.
function allRotations() {
  const seen = new Map();
  const queue = [[[1, 0, 0], [0, 1, 0], [0, 0, 1]]];
  seen.set(matKey(queue[0]), queue[0]);
  while (queue.length) {
    const M = queue.shift();
    for (const G of [RX, RY]) {
      const N2 = matComp(G, M);
      const k = matKey(N2);
      if (!seen.has(k)) { seen.set(k, N2); queue.push(N2); }
    }
  }
  const out = [];
  for (const M of seen.values()) {
    const perm = new Array(54);
    for (let i = 0; i < 54; i++) {
      const g = faceletGeom(i);
      const j = geomToFacelet(matMul(M, g.p), matMul(M, g.n));
      perm[i] = j;
    }
    const faceMap = new Array(6);
    for (let f0 = 0; f0 < 6; f0++) {
      const g = faceletGeom(9 * f0 + 4);
      faceMap[f0] = (geomToFacelet(matMul(M, g.p), matMul(M, g.n)) / 9) | 0;
    }
    out.push({ perm, faceMap, mat: M });
  }
  return out;
}

// Rotate a cube by R and return it in the standard colour scheme (rotate positions,
// then rename colours by faceMap so every centre matches its face). A solution of the
// returned cube maps back to a solution of the original via unrotateMoves (phi = faceMap,
// verified 144/144 against single face turns).
function viewCube(cube, R) {
  const rot = rotateFacelets(cube.toFacelets(), R);
  const rel = [...rot].map((ch) => FACES[R.faceMap[FACES.indexOf(ch)]]).join('');
  return Cube.fromFacelets(rel);
}

// Rotate a cube's facelet string by rotation R; returns the rotated facelet string.
function rotateFacelets(s, R) {
  const out = new Array(54);
  for (let i = 0; i < 54; i++) out[R.perm[i]] = s[i];
  return out.join('');
}
// Map a move on the rotated cube back to a move on the original cube (inverse face map).
function unrotateMoves(moves, R) {
  const inv = new Array(6);
  for (let f0 = 0; f0 < 6; f0++) inv[R.faceMap[f0]] = f0;
  return moves.map((m) => inv[(m / 3) | 0] * 3 + (m % 3));
}

// Solve one cube with several views. views: array of {cube, unmap} where unmap maps
// a solution of the view back to a solution of the original cube.
// Node budget is split deterministically: each view gets an equal share, unused nodes
// roll to the next view. Returns {moves, nodes, viewIdx}.
function solveMultiView(views, maxLen, nodeBudget, opts = {}) {
  let best = null, bestLen = maxLen + 1, spentTotal = 0, bestView = -1;
  for (let v = 0; v < views.length; v++) {
    const left = views.length - v;
    const share = Math.max(1, Math.floor((nodeBudget - spentTotal) / left));
    if (share <= 0 || spentTotal >= nodeBudget) break;
    const r = solveView(views[v].cube, Math.min(bestLen - 1, maxLen), share, opts);
    spentTotal += r.nodes;
    if (r.moves && r.moves.length < bestLen) {
      best = views[v].unmap(r.moves);
      bestLen = r.moves.length;
      bestView = v;
      if (bestLen <= 14) break; // already 1000 points; save nodes
    }
    if (spentTotal >= nodeBudget) break;
  }
  return { moves: best, nodes: spentTotal, view: bestView, len: bestLen };
}

// ---------------------------------------------------------------- driver
// Reads /input/<id>/cube.txt, writes /output/<id>/solution.txt.
// Deterministic: the search is budgeted by NODE COUNT only — it never reads the
// wall clock, so two executions write identical bytes.
// Six views (3 axes x inverse), phase-1 depth <= 12, max 22 moves; one global
// node budget for the whole set, unused nodes roll to the next cube.
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const I = process.env.MAKEFUN_INPUT_DIR ?? '/input';
const O = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
const TOTAL_NODES = 300000000;

initTables();
const ROTS = allRotations();
const AX_IDENT = ROTS.find((r) => r.faceMap.join('') === '012345');
const AX_RX = ROTS.find((r) => r.faceMap[0] === 2 && r.faceMap[2] === 3);
const AX_RY = ROTS.find((r) => r.faceMap[2] === 1 && r.faceMap[1] === 5);

function viewsOf(cube) {
  const views = [];
  for (const rot of [AX_IDENT, AX_RX, AX_RY]) {
    const vc = viewCube(cube, rot);
    views.push({ cube: vc, unmap: (ms) => unrotateMoves(ms, rot) });
    views.push({ cube: vc.invert(), unmap: (ms) => unrotateMoves(invertMoves(ms), rot) });
  }
  return views;
}

const ids = readdirSync(I).sort();
const items = ids.map((id) => ({
  id,
  cube: Cube.fromFacelets(readFileSync(join(I, id, 'cube.txt'), 'utf8').trim()),
}));
for (const it of items) if (it.cube === null) throw new Error(`${it.id}/cube.txt names no cube`);

let remaining = TOTAL_NODES;
const best = new Array(items.length).fill(null);
for (let k = 0; k < items.length; k++) {
  const share = Math.max(1, Math.floor(remaining / (items.length - k)));
  const r = solveMultiView(viewsOf(items[k].cube), 22, share, { maxD1: 12 });
  remaining -= r.nodes;
  best[k] = r.moves;
}
for (let k = 0; k < items.length; k++) {
  const sol = best[k] ? best[k].map(moveName).join(' ') : '';
  mkdirSync(join(O, items[k].id), { recursive: true });
  writeFileSync(join(O, items[k].id, 'solution.txt'), sol + '\n');
}
