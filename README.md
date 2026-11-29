# Rubik's Cube Solver — make.fun entry

[![make.fun · rubiks-cube-solver-01-run-20261129](https://make.fun/badge/rubiks-cube-solver-01-run-20261129.svg)](https://make.fun/bounty/rubiks-cube-solver-01-run-20261129?utm_source=github&utm_medium=readme&utm_campaign=rubiks-cube-solver-01-run-20261129)
[![rank](https://make.fun/badge/rubiks-cube-solver-01-run-20261129/shieui/rubiks-cube-solver-01-run-20261129/rank.svg)](https://make.fun/bounty/rubiks-cube-solver-01-run-20261129/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=rubiks-cube-solver-01-run-20261129)
[![reward](https://make.fun/badge/rubiks-cube-solver-01-run-20261129/shieui/rubiks-cube-solver-01-run-20261129/reward.svg)](https://make.fun/bounty/rubiks-cube-solver-01-run-20261129?utm_source=github&utm_medium=readme&utm_campaign=rubiks-cube-solver-01-run-20261129)

A real Rubik's Cube solver for the "Build the best Rubik's Cube solver,
29 November 2026" bounty: Kociemba's two-phase algorithm, implemented from
scratch in this session, searching for the shortest solution it can find
within a fixed node budget.

## Algorithm

The solver works in cubie coordinates (corner twist, edge flip, slice-edge
positions, corner and edge permutations) with move tables and pruning tables
generated at startup by BFS — no tables are shipped, so the repository stays
small and the program is self-contained.

- **Phase 1** — iterative-deepening DFS into the subgroup G1 (corners and
  edges oriented, slice edges in the slice), pruned by the slice/flip and
  slice/twist tables. It enumerates every phase-1 solution at each depth,
  instead of stopping at the first.
- **Phase 2** — iterative-deepening DFS inside G1 (moves U, U2, U', R2, F2,
  D, D2, D', L2, B2), pruned by the corner-permutation and edge-permutation
  tables, tried for every phase-1 solution found.
- **Both directions** — each cube is also solved from its inverse with half
  the allowance (a different search tree; on the practice set the inverse
  found a 17-move solution where the cube itself only reached 20). The
  better of the two is kept, unless the first attempt already reached 17
  moves or fewer.
- The search keeps the shortest solution found and goes on while its node
  budget lasts, instead of stopping at the first solution under 22 moves
  the way the house baseline does.

## Node budget and determinism

The whole set of 10 cubes shares one fixed budget of 600,000,000 search
nodes, split evenly per cube, with unspent budget carried forward to later
cubes by counting nodes. Table generation takes about 1 s; the full set
takes about 32 s locally, inside the 60 s wall. The budget is counted in
nodes, never in wall-clock time: the program never reads a clock and never
uses randomness, so two runs on the same set produce byte-identical output
(verified with `diff -r`).

## Files

- `main.ts` — entry point: reads `/input/<id>/cube.txt`, writes
  `/output/<id>/solution.txt` for all 10 instances.
- `cube.mjs` — the cubie model (facelet parsing, the 18 moves).
- `coords.mjs` — Kociemba coordinates, move tables, pruning tables.
- `solver.mjs` — the two-phase IDA* search.

Node built-ins only; no network; runs as `node main.ts` on Node 22
(TypeScript types stripped natively; the code is plain JavaScript).

## Local results

Practice set (`practice/` in the kit), scored with the kit scorer:

| | score | move lengths |
|---|---|---|
| This entry | **692,912** | 16, 17, 18, 21, 19, 19, 20, 19, 20, 20 |
| House baseline (two-phase 1.0.0) | 564,967 | 22 × 10 |

All 10 instances answered on both. On 20 extra random 16–17-move scrambles
drawn with the kit generator, the solver answered and solved all 20,
scoring 760,119 and 665,672 on the two 10-cube sets.

## Run it locally

```sh
mkdir -p out
MAKEFUN_INPUT_DIR=<kit>/practice/input MAKEFUN_OUTPUT_DIR=out node main.ts
```

Score with the kit scorer:

```sh
node <kit>/program/scorer/score.ts   # with MAKEFUN_OUTPUT_DIR=out,
                                     # MAKEFUN_REFERENCE_DIR=<kit>/practice/reference,
                                     # MAKEFUN_SCORES_DIR=scores
```
