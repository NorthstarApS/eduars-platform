# Director Numio math merge 2026-12-31

Branch: `integrate/eduars-20261231-director`

This wave brings the saved math serving copy into Eduars and takes the later 3D fixes. It is not a release approval.

## What was preserved

The adapter worktree still has the uncommitted math files. Those files remain saved on `save/numio-adapter-uncommitted-math-20261230` at `98f74c5`. No untouched worktree was cleaned.

The 3D branch had moved from `9598a9d` to `017973b`, which skips surface cells that span unsampled poles such as `1/x`. The math suite branch `rc/numio-math-suite-p7` at `1799e49` also keeps workshop figures when a `.tafel` file is reopened and can insert a 3D figure on the board.

The serving copy in this commit matches that suite: math workshop files, `keepMathFigDoc`, and the surface skip.

## Verification

On the math suite worktree, without changing it:

- `npm test`: all listed math and engine tests passed, including `math-p6b` with skipped reciprocal cells
- `math-p6b-browser`: pass, p95 26.3 ms, about 61 fps

On the integration branch after the copy:

- `npm run typecheck`: pass
- `npm test`: 2 + 325 pass, 0 fail
- `NODE_ENV=production npm run build`: pass
- Eduars served `/numio/` with the math workshop button and `math/surface3.js`

Standalone Numio on GitHub `main`/`develop` is still `f3de244`. The math suite remains on its own branch until owner review. Independent QA of this integration commit has not run.
