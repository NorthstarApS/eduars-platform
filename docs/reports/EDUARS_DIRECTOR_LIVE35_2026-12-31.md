# Director live 35 browser check 2026-12-31

Branch: `integrate/eduars-20261231-director`  
Measured build: production output of the integration branch after `9f81cba`

This is a developer check, not independent QA.

## Sequential real browsers

Thirty-five Chromium student pages joined one quiz one after another, then each answered. The teacher poll saw 35 students and 35 answers. Lost answers: 0. Privacy leaks in the sampled student pages: 0.

| Step | p50 | p95 | max |
|---|---|---|---|
| Join | 649 ms | 665 ms | 678 ms |
| Answer | 63 ms | 70 ms | 74 ms |

## What failed or remains open

A simultaneous 35-browser join did not complete in this environment. Only 3 of 35 pages joined, and the others stayed on the nickname form. That simultaneous browser case is not passed.

The 10 and 25 class load measurements used HTTP clients, not 35 browsers per class.
