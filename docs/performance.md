<!-- To reset your own superadmin password from the terminal (VS Code zsh terminal): -->
<!-- read -s "NEW_PASSWORD?New password: "; echo; export NEW_PASSWORD
TARGET_USER=superadmin1234 pnpm --filter api exec tsx src/database/reset-password.ts -->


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

## After house-wallet sharding (8 house wallets, players assigned by ID), pool of 20

| Players | Bets/sec | Avg | p95 | Errors |
|---|---|---|---|---|
| 10 | 429 | 21 ms | 35 ms | 0% |
| 40 | 346 | 84 ms | 138 ms | 0% |

Change vs baseline: about 2.5x throughput at both loads, average latency down about 60%, p95 down about 65%.
Integrity check after the run: ok (all wallets and ledger entries sum to zero).

Findings:
- The single house row was a real bottleneck, even at 10 players.
- At 40 players throughput is still lower than at 10 players, so another limit now dominates (suspects: database pool of 20, one Node process, uneven shard load because players are assigned by ID: the 7 new wallets received 1,350 to 7,650 entries each).