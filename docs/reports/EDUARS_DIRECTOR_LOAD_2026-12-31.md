# Director live load check 2026-12-31

Branch: `integrate/eduars-20261231-director`  
Measured commit: `42c9fc3`

This is a developer measurement on an isolated production build. It is not independent QA and not a release approval.

## Method

A production build of the integration branch ran on loopback with the dedicated test database. Synthetic quiz rooms were opened. Each class had 35 students. All students joined at once, then all posted one answer at once. A sample of students left and rejoined. Teacher polls counted stored answers.

Times are milliseconds.

## Results

| Classes × students | Joined | Join fail | Answer fail | Lost answers | Duplicates | Privacy leaks |
|---|---|---|---|---|---|---|
| 10 × 35 | 350/350 | 0 | 0 | 0 | 0 | 0 |
| 25 × 35 | 875/875 | 0 | 0 | 0 | 0 | 0 |

| Stage | Join p50 / p95 / max | Answer p50 / p95 / max | Teacher poll p50 / p95 / max | Reconnect p50 / p95 / max | Student poll burst p50 / p95 / max |
|---|---|---|---|---|---|
| 10 × 35 | 399 / 481 / 488 | 252 / 287 / 288 | 1 / 4 / 4 | 32 / 36 / 37 | 15 / 29 / 30 |
| 25 × 35 | 388 / 674 / 1104 | 487 / 506 / 509 | 1 / 1 / 1 | 47 / 56 / 57 | 15 / 22 / 23 |

No answers were lost. Join and answer times rose when hundreds of requests hit one Node process at once. Polling stayed fast after the rooms were filled.

## Transport decision

Keep polling for now. At 25 classes the teacher poll p95 was 1 ms after fill, and no messages were lost. SSE can be reconsidered if the product must go beyond this scale. WebSocket is not justified by these measurements, because students send occasional answers.

## What this does not close

This run used HTTP clients, not 35 real browsers in one classroom. Live teaching with 35 real browser students is still open. The earlier realtime branch measurements are not reused as proof for this commit.
