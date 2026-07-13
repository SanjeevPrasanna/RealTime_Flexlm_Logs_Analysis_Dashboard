-- Raw deduped event log
CREATE TABLE IF NOT EXISTS flexlm_events
(
    event_time      DateTime64(3),
    daemon          LowCardinality(String),
    server_id       LowCardinality(String),
    operation       Enum8('OUT'=1,'IN'=2,'DENIED'=3,'QUEUED'=4,'DEQUEUED'=5),
    feature         LowCardinality(String),
    user_name       String,
    host_name       String,
    reason          Nullable(String),
    dedup_key       String,
    ingested_at     DateTime DEFAULT now()
) ENGINE = ReplacingMergeTree(ingested_at)
PARTITION BY toYYYYMM(event_time)
ORDER BY (daemon, feature, dedup_key)
TTL event_time + INTERVAL 400 DAY;

-- Finalized OUT/IN pairs with duration (primary source for Reports/Home aggregates)
CREATE TABLE IF NOT EXISTS flexlm_sessions
(
    daemon          LowCardinality(String),
    feature         LowCardinality(String),
    user_name       String,
    host_name       String,
    started_at      DateTime64(3),
    ended_at        DateTime64(3),
    duration_sec    UInt32,
    session_key     String
) ENGINE = ReplacingMergeTree(ended_at)
PARTITION BY toYYYYMM(started_at)
ORDER BY (daemon, feature, session_key);

-- License entitlement catalog (source depends on client configuration)
CREATE TABLE IF NOT EXISTS license_entitlements
(
    product_id      String,
    product_name    String,
    feature         LowCardinality(String),
    qty             UInt16,
    expiry_date     Date,
    cost            Nullable(Decimal(12,2)),
    source          LowCardinality(String),
    updated_at      DateTime DEFAULT now()
) ENGINE = ReplacingMergeTree(updated_at)
ORDER BY (product_id, feature);

-- Health prober snapshots
CREATE TABLE IF NOT EXISTS flexlm_health_snapshots
(
    sampled_at      DateTime,
    server_id       LowCardinality(String),
    daemon          LowCardinality(String),
    is_up           UInt8,
    feature         LowCardinality(String),
    in_use          UInt16,
    total           UInt16
) ENGINE = MergeTree()
PARTITION BY toYYYYMM(sampled_at)
ORDER BY (server_id, daemon, sampled_at)
TTL sampled_at + INTERVAL 30 DAY;

