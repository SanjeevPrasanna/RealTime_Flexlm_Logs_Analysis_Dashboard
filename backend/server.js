require("dotenv").config();
const express = require("express");
const cors = require("cors");
const { createClient } = require("@clickhouse/client");
const http = require("http");
const WebSocket = require("ws");

const {
  getDailyActiveCountsLast30Days,
  getActiveVendors,
  getSummaryHomePage,
  getSubsPageData,
  getDenialPageData,
  getLivePageData,
  getWaitPageData,
  getTopUsers,
  getAnalyticsOverview,
} = require("./services/Flexlogsservices.js");

const app = express();
const port = process.env.PORT || 3000;
const corsOrigin = process.env.CORS_ORIGIN || "http://localhost:5173";

app.use(cors({ origin: corsOrigin }));
app.use(express.json());

// Create HTTP server for WebSocket upgrade
const server = http.createServer(app);
const wss = new WebSocket.Server({ server });

// WebSocket connection handler
wss.on("connection", (ws) => {
  console.log("[WS] Client connected");
  ws.on("close", () => console.log("[WS] Client disconnected"));
  ws.on("error", (err) => console.error("[WS] Error:", err));
});

// Global broadcast function (called by consumer for live updates)
global.broadcastLiveUpdate = (update) => {
  wss.clients.forEach((client) => {
    if (client.readyState === WebSocket.OPEN) {
      client.send(JSON.stringify(update));
    }
  });
};

// Health check
app.get("/", (req, res) => {
  res.json({ status: "ok", service: "flexlm-api-v2" });
});

// Report API routes with time-range support
app.get("/api/v2/home", async (req, res) => {
  try {
    const data = await getDailyActiveCountsLast30Days();
    res.json(data);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to fetch home data" });
  }
});

app.get("/api/v2/vendors", async (req, res) => {
  try {
    const data = await getActiveVendors();
    res.json(data);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to fetch vendors" });
  }
});

app.get("/api/v2/summary", async (req, res) => {
  try {
    const data = await getSummaryHomePage();
    res.json(data);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to fetch summary" });
  }
});

app.get("/api/v2/subscriptions", async (req, res) => {
  try {
    const data = await getSubsPageData();
    res.json(data);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to fetch subscriptions" });
  }
});

app.get("/api/v2/denials", async (req, res) => {
  try {
    const data = await getDenialPageData();
    res.json(data);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to fetch denials" });
  }
});

app.get("/api/v2/wait", async (req, res) => {
  try {
    const data = await getWaitPageData();
    res.json(data);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to fetch wait data" });
  }
});

app.get("/api/v2/live", async (req, res) => {
  try {
    const data = await getLivePageData();
    res.json(data);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to fetch live data" });
  }
});

app.get("/api/v2/top-users", async (req, res) => {
  try {
    const data = await getTopUsers();
    res.json(data);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to fetch top users" });
  }
});

app.get("/api/v2/analytics", async (req, res) => {
  try {
    const data = await getAnalyticsOverview();
    res.json(data);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to fetch analytics" });
  }
});

// Legacy routes (for backwards compatibility)
app.get("/services/getDailyActiveCountsLast30Days", async (req, res) => {
  try {
    const data = await getDailyActiveCountsLast30Days();
    res.json(data);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Error" });
  }
});

app.get("/services/getActiveVendors", async (req, res) => {
  try {
    const data = await getActiveVendors();
    res.json(data);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Error" });
  }
});

app.get("/services/getSummaryHomePage", async (req, res) => {
  try {
    const data = await getSummaryHomePage();
    res.json(data);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Error" });
  }
});

app.get("/services/getSubsPageData", async (req, res) => {
  try {
    const data = await getSubsPageData();
    res.json(data);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Error" });
  }
});

app.get("/services/getLivePageData", async (req, res) => {
  try {
    const data = await getLivePageData();
    res.json(data);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Error" });
  }
});

app.get("/services/getWaitPageData", async (req, res) => {
  try {
    const data = await getWaitPageData();
    res.json(data);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Error" });
  }
});

app.get("/services/getDenialPageData", async (req, res) => {
  try {
    const data = await getDenialPageData();
    res.json(data);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Error" });
  }
});

app.get("/services/getTopUsers", async (req, res) => {
  try {
    const data = await getTopUsers();
    res.json(data);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Error" });
  }
});

// Start server
server.listen(port, () => {
  console.log(`[SERVER] API listening on port ${port}`);
  console.log(`[WS] WebSocket ready at ws://localhost:${port}`);
});
