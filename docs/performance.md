# Performance notes

Load test: k6, `loadtest/coinflip.js`. Each virtual user is one player placing 10-chip coin flips back to back for 30 seconds.

Conditions: API in dev (watch) mode, Postgres 16 in Docker, Node 22, database pool of 20, everything on one Mac. Compare runs on the same machine only.

## Baseline (before any optimisation), commit `<hash>`

| Players | Bets/sec | Avg | p95 | Errors |
|---|---|---|---|---|
| 10 | 166 | 55 ms | 102 ms | 0% |
| 40 | 137 | 207 ms | 383 ms | 0% |

Finding: four times the players gave less total throughput and roughly four times the latency. Every bet locks the single house (Reserve Bank) wallet row, so bets queue behind each other.

## After house-wallet sharding

_To be filled in._