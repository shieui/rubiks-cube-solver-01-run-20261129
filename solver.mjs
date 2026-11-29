// Kociemba two-phase search, written from scratch for this entry.
// Phase 1: iterative-deepening DFS into the subgroup G1 (corners and edges
// oriented, slice edges in the slice), pruned by the slice/flip and
// slice/twist tables. Phase 2: iterative-deepening DFS inside G1, pruned by
// the corner/edge permutation tables. The search keeps the shortest solution
// it finds and goes on while its fixed NODE budget lasts -- never the clock,
// so two runs on the same cubes produce byte-identical output.
//
// To find shorter solutions than a first-solution search, phase 1 enumerates
// every phase-1 solution at each depth and phase 2 is tried for each of
// them; the cube is also solved from its inverse with a share of the budget
// (a different search tree sometimes yields a shorter total) when the first
// attempt did not already reach 17 moves or fewer.

import { Cube, invertMove } from './cube.mjs';
import { N, T, initTables, twistGet, flipGet, sliceGet, cornersGet, edges6Get } from './coords.mjs';

/** Phase-2 moves: U, U2, U', R2, F2, D, D2, D', L2, B2. */
const MOVES2 = [0, 1, 2, 4, 7, 9, 10, 11, 13, 16];
const IN_MOVES2 = new Uint8Array(18);
for (const m of MOVES2) IN_MOVES2[m] = 1;

/** Moves allowed after a move of face `last` (6 = none yet): no face twice
 *  running, opposite faces only in the order U D, R L, F B (commuting pairs
 *  canonicalised, so no solution is lost). */
function allowedAfter(last, phase2) {
  const out = [];
  const pool = phase2 ? MOVES2 : null;
  for (let face = 0; face < 6; face++) {
    if (last !== 6 && (face === last || face === last - 3)) continue;
    for (let p = 0; p < 3; p++) {
      const m = face * 3 + p;
      if (!phase2 || IN_MOVES2[m]) out.push(m);
    }
  }
  return Int8Array.from(out);
}
const NEXT1 = Array.from({ length: 7 }, (_, last) => allowedAfter(last, false));
const NEXT2 = Array.from({ length: 7 }, (_, last) => allowedAfter(last, true));

function cornerParity(c) {
  let s = 0;
  for (let i = 7; i >= 1; i--) for (let j = i - 1; j >= 0; j--) if (c.cp[j] > c.cp[i]) s++;
  return s % 2;
}

const MAX_LEN = 22;

/**
 * Search `cube` with a fixed node budget. Returns { moves, nodes } where
 * moves is the best move list found (null when none fits MAX_LEN).
 */
export function solve(cube, budget) {
  initTables();
  const flip0 = flipGet(cube);
  const twist0 = twistGet(cube);
  const slice0 = sliceGet(cube);
  const slicePos0 = (slice0 / 24) | 0;

  const path = new Int8Array(64);
  let best = null;
  let bestLen = MAX_LEN + 1;
  let spent = 0;
  let stop = false;

  const dist1 = (flip, twist, slice) =>
    Math.max(T.sliceFlipPrune[N.slicePos * flip + slice], T.sliceTwistPrune[N.slicePos * twist + slice]);
  const dist2 = (e6, corners, slicePerm, parity) =>
    Math.max(
      T.edges6Prune[(e6 * 24 + slicePerm) * 2 + parity],
      T.cornersPrune[(corners * 24 + slicePerm) * 2 + parity],
    );

  function phase2(depth, togo, e6, corners, slicePerm, parity, last) {
    if (++spent > budget) {
      stop = true;
      return false;
    }
    if (togo === 0) return dist2(e6, corners, slicePerm, parity) === 0;
    if (dist2(e6, corners, slicePerm, parity) > togo) return false;
    const next = NEXT2[last];
    for (let k = 0; k < next.length; k++) {
      const m = next[k];
      path[depth] = m;
      if (
        phase2(
          depth + 1,
          togo - 1,
          T.edges6Move[e6 * 18 + m],
          T.cornersMove[corners * 18 + m],
          T.sliceMove[slicePerm * 18 + m],
          parity ^ (m % 3 === 1 ? 0 : 1),
          (m / 3) | 0,
        )
      )
        return true;
      if (stop) return false;
    }
    return false;
  }

  function startPhase2(d1) {
    // Rebuild the cube after the phase-1 moves and read its phase-2 coords.
    const c = cube.clone();
    for (let i = 0; i < d1; i++) c.turn(path[i]);
    const e6 = edges6Get(c);
    const corners = cornersGet(c);
    const slicePerm = sliceGet(c); // in G1 this is 0..23, the permutation part
    const parity = cornerParity(c);
    const last = d1 === 0 ? 6 : (path[d1 - 1] / 3) | 0;
    const d2min = dist2(e6, corners, slicePerm, parity);
    for (let d2 = d2min; d1 + d2 < bestLen; d2++) {
      if (phase2(d1, d2, e6, corners, slicePerm, parity, last)) {
        best = Array.from(path.subarray(0, d1 + d2));
        bestLen = d1 + d2;
        return;
      }
      if (stop) return;
    }
  }

  function phase1(depth, togo, flip, twist, slice, last) {
    if (++spent > budget) {
      stop = true;
      return;
    }
    if (togo === 0) {
      if (dist1(flip, twist, slice) === 0 && (depth === 0 || !IN_MOVES2[path[depth - 1]])) startPhase2(depth);
      return;
    }
    if (dist1(flip, twist, slice) > togo) return;
    const next = NEXT1[last];
    for (let k = 0; k < next.length; k++) {
      const m = next[k];
      path[depth] = m;
      phase1(
        depth + 1,
        togo - 1,
        T.flipMove[flip * 18 + m],
        T.twistMove[twist * 18 + m],
        T.slicePosMove[slice * 18 + m],
        (m / 3) | 0,
      );
      if (stop) return;
    }
  }

  const d1min = dist1(flip0, twist0, slicePos0);
  for (let d1 = d1min; d1 < bestLen && !stop; d1++) {
    phase1(0, d1, flip0, twist0, slicePos0, 6);
  }
  return { moves: best, nodes: spent };
}

/**
 * Solve one cube with a fixed node allowance, splitting it evenly between the
 * cube itself and its inverse (a different search tree: sometimes much
 * shorter), unless the first attempt already reached 17 moves or fewer.
 * Returns { moves, nodes }.
 */
export function solveCube(cube, allowance) {
  const firstShare = Math.floor(allowance / 2);
  const first = solve(cube, firstShare);
  let best = first.moves;
  let spent = first.nodes;
  if (best !== null && best.length <= 17) return { moves: best, nodes: spent };
  const rest = allowance - spent;
  if (rest <= 0) return { moves: best, nodes: spent };
  const inv = solve(cube.inverse(), rest);
  spent += inv.nodes;
  if (inv.moves !== null) {
    // A solution S of the inverse cube gives a solution of the cube itself
    // by inverting each move and reversing the order.
    const flipped = inv.moves.map(invertMove).reverse();
    if (best === null || flipped.length < best.length) best = flipped;
  }
  return { moves: best, nodes: spent };
}
