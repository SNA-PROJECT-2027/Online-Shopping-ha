# Phase 2 — Lifecycle & Node Failover Scripts (`scripts/`)

**Branch:** `dev/Ouarezki-hamza`  
**Owner:** Member 1 (Infrastructure, Load Balancing & Monitoring)  
**Date:** 2026-11-26  

---

## Summary of Changes

Phase 2 implements the Member 1 operational scripts to start, stop, crash-test, and restore the stack cleanly on Windows (Git Bash) and Linux, with automatic detection of standalone vs. full-stack Compose mode.

### Files Created

| File | Purpose |
|---|---|
| `scripts/_infra-common.sh` | Shared sourced helper: sets `MSYS_NO_PATHCONV=1`, loads `.env` stripping CR bytes, auto-selects `docker-compose.standalone.yml` until `app1` is merged into `docker-compose.yml`, validates `app1\|app2\|app3`, and queries HAProxy CSV stats. |
| `scripts/up.sh` | Starts the stack (`--standalone`, `--full`, `--build`), creates `.env` from `.env.example` if missing, waits for HAProxy `:80` and `:8404/stats`, and prints access URLs. |
| `scripts/down.sh` | Stops and removes containers and networks safely (`--volumes` / `-v` optional). |
| `scripts/kill-node.sh` | Kills a target app server (default `app2`) and polls `:8404/stats;csv` until HAProxy marks it `DOWN`, reporting detection latency. |
| `scripts/restore-node.sh` | Restarts the target app server, polls `:8404/stats;csv` until HAProxy marks it `UP`, and sends 6 probe requests showing `X-Backend-Server` rotation restored. |

---

## Validation Status

- **LF line endings:** Normalized to LF (`\n`).
- **Execution:** Ready for user verification in Git Bash (`./scripts/up.sh`, `./scripts/kill-node.sh app2`, `./scripts/restore-node.sh app2`, `./scripts/down.sh`).
