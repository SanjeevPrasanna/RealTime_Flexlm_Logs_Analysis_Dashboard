# FlexLM Real-Time License Monitoring Tool

A production-grade observability platform for FlexLM/FlexNet license servers. Ingests raw `.log` files via Fluent Bit, streams parsed events through Kafka, stores them in ClickHouse, and serves a React dashboard with WebSocket-powered live updates.

---

## Architecture

```
FlexLM Log Files
      │
      ▼
 [Fluent Bit]          — tail log files, parse lines, enrich via Lua, route to Kafka topics
      │
      ▼  (topic: flexlm.usage.<vendor>)
   [Kafka]             — event bus, KRaft mode (no Zookeeper), auto-creates topics
      │
      ▼
 [Node Consumer]       — stateful session tracker, writes completed OUT/IN pairs to ClickHouse
      │
      ▼
 [ClickHouse]          — columnar store: events, sessions, entitlements, health snapshots
      │
      ▼
 [Express Backend]     — REST API + WebSocket server
      │
      ▼
 [React Frontend]      — Dashboard: live view, denials, usage trends, subscriptions
```

### Data Flow Detail

1. **Fluent Bit** tails `*.log` files. Each line passes through:
   - **Parser** (`parsers.conf`) — regex extracts `daemon`, `operation`, `feature`, `user`, `host`, `time`
   - **Lua filter** (`enrich.lua`) — reconstructs full `event_time` (FlexLM logs only emit `HH:MM:SS`; date is anchored from `TIMESTAMP` / `Server's System Date` banners), validates vendor, sets `_kafka_topic = flexlm.usage.<vendor>` or `flexlm.parse-errors`

2. **Kafka** receives JSON messages, one topic per vendor daemon (`flexlm.usage.cadence`, `flexlm.usage.synopsys`, …). Consumer group auto-discovers new topics via regex pattern subscribe.

3. **Node Consumer** maintains in-memory session state:
   - `OUT` event → opens session keyed by `(daemon, feature, user, host)`
   - `IN` event → closes session, computes `duration_sec`, writes to `flexlm_sessions`
   - `DENIED` / `QUEUED` → logged and broadcast over WebSocket
   - Checkpoints active sessions to `/tmp/flexlm_consumer_checkpoint.json` every 5 s

4. **ClickHouse** schema (see `infra/clickhouse-init/init-schema.sql`):
   - `flexlm_events` — raw deduped event log (`ReplacingMergeTree`)
   - `flexlm_sessions` — finalized OUT/IN pairs with duration
   - `license_entitlements` — license catalog (populated separately)
   - `flexlm_health_snapshots` — periodic health prober snapshots (30-day TTL)

5. **Backend** (`backend/server.js`) — Express + WebSocket. Queries ClickHouse via `@clickhouse/client`. WebSocket broadcasts live events pushed from the consumer.

6. **Frontend** (`frontend/`) — React + Vite + TypeScript. Pages: Home (trends), Live (real-time stream), Denials, Subscriptions, Wait (queued users).

---

## Prerequisites

- Docker + Docker Compose v2
- Node.js 20+ (for local dev outside Docker)

---

## Quick Start

### 1. Clone and configure

```bash
git clone https://github.com/OctoBotJr/RealTime_Flexlm_Logs_Analysis_Dashboard.git
cd RealTimeLicenseMonitoringTool
```

Copy env templates:

```bash
cp backend/.env.example backend/.env
cp node-consumer/.env.example node-consumer/.env
```

Edit values as needed (see [Configuration](#configuration) below).

### 2. Start infrastructure

```bash
cd infra
docker compose up -d
```

This starts: **Kafka**, **ClickHouse**, **Fluent Bit**, **Node Consumer**.

ClickHouse schema is auto-applied from `infra/clickhouse-init/init-schema.sql` on first boot.

Verify all services healthy:

```bash
docker compose ps
# Expected: kafka, clickhouse (healthy), fluent-bit, consumer — all Up
```

### 3. Point Fluent Bit at your log files

The `logs/` directory in this repo is bind-mounted into the Fluent Bit container at `/var/log/flexlm/`. Drop your FlexLM log files there, or update the volume mount in `infra/docker-compose.yml`:

```yaml
volumes:
  - /your/real/flexlm/log/path:/var/log/flexlm:ro
```

To change which files Fluent Bit tails, edit `fluent-bit/fluent-bit.conf`:

```ini
[INPUT]
    name   tail
    path   /var/log/flexlm/*.log   # glob or explicit paths
    tag    flexlm.logs
```

Then `docker compose restart fluent-bit`.

### 4. Start the backend (local dev)

```bash
cd backend
npm install
npm start
# API on http://localhost:3000
```

### 5. Start the frontend (local dev)

```bash
cd frontend
npm install
npm run dev
# UI on http://localhost:5173
```

---

## Running Everything in Docker

No local Node.js required:

```bash
cd infra
docker compose up -d --build
```

Frontend served by Nginx on `:8080`. Backend on `:3000`. Kafka on `:9092`. ClickHouse HTTP on `:8123`.

After editing consumer code, rebuild and redeploy:

```bash
docker compose build consumer
docker compose up -d consumer
```

---

## Configuration

### `backend/.env`

| Variable | Default | Description |
|---|---|---|
| `CLICKHOUSE_HOST` | `http://localhost:8123` | ClickHouse HTTP endpoint (include protocol + port) |
| `CLICKHOUSE_DB` | `flexlm` | Database name |
| `CLICKHOUSE_USER` | `default` | ClickHouse user |
| `CLICKHOUSE_PASSWORD` | _(empty)_ | ClickHouse password |
| `PORT` | `3000` | Express server port |
| `CORS_ORIGIN` | `http://localhost:5173` | Allowed CORS origin for browser clients |

### `node-consumer/.env`

| Variable | Default | Description |
|---|---|---|
| `KAFKA_BROKERS` | `localhost:9092` | Kafka broker list (comma-separated) |
| `CLICKHOUSE_HOST` | `localhost` | ClickHouse hostname only — no `http://`, no port |
| `CLICKHOUSE_DB` | `flexlm` | Database name |
| `CLICKHOUSE_USER` | `default` | ClickHouse user |
| `CLICKHOUSE_PASSWORD` | _(empty)_ | ClickHouse password |

> **Docker vs local:** When running the consumer inside Docker, the `docker-compose.yml` injects `KAFKA_BROKERS=kafka:9092` and `CLICKHOUSE_HOST=clickhouse` as environment overrides — you do not need to edit the `.env` for Docker runs.

### Adding New Vendor Daemons

1. Add the daemon name (lowercase) to the vendor registry in `fluent-bit/enrich.lua`:
   ```lua
   local vendors = {
       cadence  = true,
       synopsys = true,
       your_vendor = true,   -- add here
   }
   ```
2. Restart Fluent Bit:
   ```bash
   docker compose restart fluent-bit
   ```
3. Kafka topic `flexlm.usage.your_vendor` is auto-created on first matching message.

### FlexLM Log Format

Supported line formats (parsers defined in `fluent-bit/parsers.conf`):

```
# License check-out
HH:MM:SS (DAEMON) OUT: "FEATURE" vVERSION  user USER@HOST  (handle N) IN_USE/TOTAL

# License return
HH:MM:SS (DAEMON) IN: "FEATURE" vVERSION  user USER@HOST  (handle N)

# Denial
HH:MM:SS (DAEMON) DENIED: "FEATURE" vVERSION  user USER@HOST

# Queue
HH:MM:SS (DAEMON) QUEUED: "FEATURE" vVERSION  user USER@HOST

# Date anchor lines (required for correct event_time reconstruction)
HH:MM:SS (DAEMON) TIMESTAMP MM/DD/YYYY
HH:MM:SS (DAEMON) Server's System Date and Time: Mon DD YYYY HH:MM:SS TZ
```

---

## Testing the Pipeline End-to-End

```bash
# Append an OUT+IN pair to a watched log file
cat >> logs/cadence.log << 'EOF'
19:00:00 (cadence) OUT: "test_feature" v2023.06  user testuser@testhost  (handle 1001) 1/5
19:01:00 (cadence) IN: "test_feature" v2023.06  user testuser@testhost  (handle 1001)
EOF

# Wait ~5 seconds, then query ClickHouse
docker exec clickhouse clickhouse-client --database=flexlm \
  --query "SELECT daemon, feature, user_name, host_name, duration_sec FROM flexlm_sessions ORDER BY ended_at DESC LIMIT 5;"
```

Expected: `cadence | test_feature | testuser | testhost | 60`

### Per-Stage Diagnostics

```bash
# Fluent Bit — confirm log lines are read and sent to Kafka
docker logs fluent-bit --tail=30

# Kafka — list topics (requires cp-kafka image)
docker run --rm --network infra_flexlm-network confluentinc/cp-kafka:7.0.1 \
  kafka-topics --bootstrap-server kafka:9092 --list

# Consumer — check session open/close logs
docker logs flexlm-consumer --tail=30

# ClickHouse — row counts
docker exec clickhouse clickhouse-client --database=flexlm \
  --query "SELECT COUNT(*) FROM flexlm_sessions;"
```

---

## Project Structure

```
.
├── backend/                       # Express API + WebSocket server
│   ├── db/clickhouseClient.js     # ClickHouse connection singleton
│   ├── services/Flexlogsservices.js  # All query logic (no raw SQL in routes)
│   ├── server.js                  # Entry point, REST routes, WS broadcast
│   └── Dockerfile
│
├── frontend/                      # React + Vite + TypeScript dashboard
│   ├── src/
│   │   ├── pages/                 # HomePage, LivePage, DenialPage, SubscriptionsPage, WaitPage
│   │   ├── components/            # Navbar, UserUsageTable, shadcn/ui primitives
│   │   └── lib/                   # API client, types, theme, utils
│   ├── nginx.conf                 # Production Nginx config (used in Docker)
│   └── Dockerfile
│
├── fluent-bit/
│   ├── fluent-bit.conf            # Inputs, filters, Kafka output
│   ├── parsers.conf               # Regex parsers for all FlexLM log line types
│   └── enrich.lua                 # Date reconstruction, vendor validation, topic routing
│
├── node-consumer/
│   ├── consumer-clickhouse.js     # Stateful Kafka consumer → ClickHouse writer
│   ├── package.json
│   └── Dockerfile
│
├── infra/
│   ├── docker-compose.yml         # Full stack: Kafka, ClickHouse, Fluent Bit, Consumer
│   └── clickhouse-init/
│       └── init-schema.sql        # Schema DDL — auto-applied on first ClickHouse boot
│
├── config/
│   └── vendors.yaml               # Vendor daemon registry (reference)
│
└── scripts/
    ├── bootstrap_kafka.sh         # Manual Kafka topic creation helper
    └── create_topic.sh
```

---

## Design Notes

### Why two tables (`flexlm_events` + `flexlm_sessions`)?

`flexlm_sessions` stores pre-computed `duration_sec` for each OUT/IN pair. At 100k sessions/day this costs ~15 MB extra storage but eliminates expensive event-join queries on every dashboard load. Raw events are preserved in `flexlm_events` for audit/replay.

### Why in-memory session state in the consumer?

FlexLM logs emit `OUT` and `IN` events that can be minutes or hours apart. Holding open sessions in a `Map` keyed by `(daemon, feature, user, host)` is O(1) lookup and avoids a round-trip to ClickHouse per event. The checkpoint file provides crash recovery.

### Kafka topic-per-vendor

Routing to `flexlm.usage.<vendor>` topics lets you add per-vendor consumer groups, scaling, or retention policies independently. The consumer subscribes via regex pattern (`/^flexlm\.usage\..*/`) and auto-picks up new vendor topics without restart.


<img width="1440" height="900" alt="Screenshot 2026-07-13 at 9 30 30 PM" src="https://github.com/user-attachments/assets/86173e94-39a0-407b-90c4-30be0f5d0fdb" />
<img width="1440" height="900" alt="Screenshot 2026-07-13 at 9 30 21 PM" src="https://github.com/user-attachments/assets/c782b40f-fb51-4504-b4b8-e48503f7bf93" />
<img width="1440" height="900" alt="Screenshot 2026-07-13 at 9 29 51 PM" src="https://github.com/user-attachments/assets/01e20262-23b5-4077-bfc3-ef7ae54563ff" />
<img width="1440" height="900" alt="Screenshot 2026-07-13 at 9 29 44 PM" src="https://github.com/user-attachments/assets/2a43b05f-2183-47d5-b702-fbe3f9f49a3a" />
<img width="1440" height="900" alt="Screenshot 2026-07-13 at 9 29 28 PM" src="https://github.com/user-attachments/assets/c679b491-ded5-4e82-873a-8e9f39e82dc7" />
<img width="1440" height="900" alt="Screenshot 2026-07-13 at 9 29 12 PM" src="https://github.com/user-attachments/assets/7fbfca98-a7f3-4db6-9f5c-d67b635eb019" />
