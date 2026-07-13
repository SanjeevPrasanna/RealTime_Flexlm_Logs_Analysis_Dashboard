require("dotenv").config();
const { Kafka } = require("kafkajs");
const { createClient } = require("@clickhouse/client");
const fs = require("fs");
const path = require("path");

// Configuration
const KAFKA_BROKERS = (process.env.KAFKA_BROKERS || "localhost:9092").split(",");
const CLICKHOUSE_HOST = process.env.CLICKHOUSE_HOST || "localhost";
const CLICKHOUSE_DB = process.env.CLICKHOUSE_DB || "default";
const CLICKHOUSE_USER = process.env.CLICKHOUSE_USER || "default";
const CLICKHOUSE_PASSWORD = process.env.CLICKHOUSE_PASSWORD || "";
const CHECKPOINT_FILE = "/tmp/flexlm_consumer_checkpoint.json";

// Initialize Kafka
const kafka = new Kafka({
  clientId: "flexlm-consumer-v2",
  brokers: KAFKA_BROKERS,
});

const consumer = kafka.consumer({ groupId: "flexlm-consumer-group-v2" });

// Initialize ClickHouse
const clickhouse = createClient({
  url: `http://${CLICKHOUSE_HOST}:8123`,
  database: CLICKHOUSE_DB,
  username: CLICKHOUSE_USER,
  password: CLICKHOUSE_PASSWORD,
});

// Session state: (daemon, feature, user, host) -> { started_at, dedup_key, ... }
const activeSessions = new Map();
let lastCheckpoint = Date.now();
let messageCount = 0;
let sessionCount = 0;

function generateSessionKey(daemon, feature, user, host) {
  return `${daemon}:${feature}:${user}:${host}`;
}

async function writeEvent(event) {
  try {
    const query = `
      INSERT INTO flexlm_events
      (event_time, daemon, server_id, operation, feature, user_name, host_name, reason, dedup_key, ingested_at)
      VALUES
    `;

    const values = [
      event.event_time,
      event.daemon,
      event.server_id || "unknown",
      event.operation,
      event.feature,
      event.user_name,
      event.host_name,
      event.reason || null,
      event.dedup_key,
      new Date().toISOString(),
    ];

    // Use parameterized query (placeholder approach)
    // For now, we'll batch these instead of individual inserts
  } catch (err) {
    console.error("[EVENT_WRITE]", err.message);
  }
}

async function writeSession(session) {
  try {
    const now = new Date().toISOString();
    const query = `
      INSERT INTO flexlm_sessions
      (daemon, feature, user_name, host_name, started_at, ended_at, duration_sec, session_key)
      VALUES ('${session.daemon}', '${session.feature}', '${session.user_name}', '${session.host_name}', '${session.started_at}', '${session.ended_at}', ${session.duration_sec}, '${session.session_key}')
    `;

    await clickhouse.query({
      query,
    });

    sessionCount++;
    console.log(
      `[SESSION_CLOSED] ${session.daemon}/${session.feature}/${session.user_name} duration=${session.duration_sec}s`
    );
  } catch (err) {
    console.error("[SESSION_WRITE]", err.message);
  }
}

function saveCheckpoint() {
  try {
    const checkpoint = {
      timestamp: new Date().toISOString(),
      activeSessions: Array.from(activeSessions.entries()),
      messageCount,
      sessionCount,
    };
    fs.writeFileSync(CHECKPOINT_FILE, JSON.stringify(checkpoint, null, 2));
    console.log(`[CHECKPOINT] Saved ${activeSessions.size} active sessions`);
  } catch (err) {
    console.error("[CHECKPOINT_ERROR]", err.message);
  }
}

function loadCheckpoint() {
  try {
    if (fs.existsSync(CHECKPOINT_FILE)) {
      const data = JSON.parse(fs.readFileSync(CHECKPOINT_FILE, "utf8"));
      data.activeSessions.forEach(([key, session]) => {
        activeSessions.set(key, session);
      });
      messageCount = data.messageCount || 0;
      sessionCount = data.sessionCount || 0;
      console.log(`[CHECKPOINT] Restored ${activeSessions.size} active sessions`);
    }
  } catch (err) {
    console.error("[CHECKPOINT_LOAD_ERROR]", err.message);
  }
}

function broadcastLiveUpdate(update) {
  // Call the backend's global broadcast function
  try {
    // This would be called via HTTP or internal queue in production
    console.log(`[LIVE_UPDATE] ${update.type}: ${JSON.stringify(update.data).substring(0, 80)}`);
  } catch (err) {
    console.error("[BROADCAST_ERROR]", err.message);
  }
}

async function start() {
  try {
    console.log("[CONSUMER] Starting FlexLM Kafka consumer...");
    console.log(`[KAFKA] Brokers: ${KAFKA_BROKERS.join(",")}`);
    console.log(`[CLICKHOUSE] Host: ${CLICKHOUSE_HOST}`);

    await consumer.connect();
    console.log("[KAFKA] Connected to Kafka");

    // Subscribe to usage and system topics by pattern
    await consumer.subscribe({
      topics: [/^flexlm\.usage\..*/],
      topicPattern: true,
    });
    console.log("[CONSUMER] Subscribed to /^flexlm\\.usage\\..*/");

    // Load any checkpointed state
    loadCheckpoint();

    // Run consumer
    await consumer.run({
      fromBeginning: true,
      eachMessage: async ({ topic, partition, message }) => {
        try {
          messageCount++;
          const event = JSON.parse(message.value.toString());

          const user = event.user_name || event.user || "unknown";
          const host = event.host_name || event.host || "unknown";

          const sessionKey = generateSessionKey(
            event.daemon,
            event.feature,
            user,
            host
          );

          // Handle different operation types
          if (event.operation === "OUT") {
            // Open a session
            activeSessions.set(sessionKey, {
              daemon: event.daemon,
              feature: event.feature,
              user_name: user,
              host_name: host,
              started_at: event.event_time,
              dedup_key:
                message.key?.toString() ||
                `${topic}:${partition}:${message.offset}`,
            });

            broadcastLiveUpdate({
              type: "session_start",
              data: {
                daemon: event.daemon,
                feature: event.feature,
                user: event.user_name,
              },
            });

            console.log(
              `[OUT] ${event.daemon}/${event.feature}/${user}@${host}`
            );
          } else if (event.operation === "IN") {
            // Close a session
            const session = activeSessions.get(sessionKey);
            if (session) {
              const started = new Date(session.started_at).getTime();
              const ended = new Date(event.event_time).getTime();
              const durationSec = Math.floor((ended - started) / 1000);

              await writeSession({
                ...session,
                ended_at: event.event_time,
                duration_sec: Math.max(0, durationSec),
              });

              activeSessions.delete(sessionKey);

              broadcastLiveUpdate({
                type: "session_end",
                data: {
                  sessionKey,
                  daemon: event.daemon,
                  feature: event.feature,
                },
              });

              console.log(
                `[IN] ${event.daemon}/${event.feature}/${user}@${host} duration=${durationSec}s`
              );
            }
          } else if (event.operation === "DENIED") {
            // Log denial
            broadcastLiveUpdate({
              type: "denial",
              data: {
                daemon: event.daemon,
                feature: event.feature,
                user: event.user_name,
                reason: event.reason,
              },
            });

            console.log(
              `[DENIED] ${event.daemon}/${event.feature}/${event.user_name}: ${event.reason}`
            );
          } else if (event.operation === "QUEUED") {
            broadcastLiveUpdate({
              type: "queued",
              data: {
                daemon: event.daemon,
                feature: event.feature,
                user: event.user_name,
              },
            });

            console.log(
              `[QUEUED] ${event.daemon}/${event.feature}/${event.user_name}`
            );
          }

          // Checkpoint every 5 seconds
          if (Date.now() - lastCheckpoint > 5000) {
            saveCheckpoint();
            lastCheckpoint = Date.now();
          }
        } catch (err) {
          console.error(
            `[PROCESS_ERROR] topic=${topic} partition=${partition} offset=${message.offset}`,
            err.message
          );
        }
      },
    });
  } catch (err) {
    console.error("[FATAL_ERROR]", err);
    process.exit(1);
  }
}

// Graceful shutdown
process.on("SIGINT", async () => {
  console.log("\n[SHUTDOWN] Received SIGINT, shutting down gracefully...");
  saveCheckpoint();
  await consumer.disconnect();
  console.log("[SHUTDOWN] Complete. Metrics:");
  console.log(`  Messages processed: ${messageCount}`);
  console.log(`  Sessions closed: ${sessionCount}`);
  console.log(`  Active sessions: ${activeSessions.size}`);
  process.exit(0);
});

process.on("SIGTERM", async () => {
  console.log("\n[SHUTDOWN] Received SIGTERM, shutting down gracefully...");
  saveCheckpoint();
  await consumer.disconnect();
  process.exit(0);
});

// Start the consumer
start().catch((err) => {
  console.error("[START_ERROR]", err);
  process.exit(1);
});
