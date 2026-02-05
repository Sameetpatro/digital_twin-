import express from "express";
import cors from "cors";
import { pool } from "./db.js";
import { randomUUID } from "crypto";
import { WebSocketServer } from "ws";
import http from "http";

/* =======================
   APP SETUP
======================= */

const app = express();
app.use(cors());
app.use(express.json());

/* =======================
   HTTP SERVER + WS
======================= */

const server = http.createServer(app);
const wss = new WebSocketServer({ server });

wss.on("connection", (ws) => {
  console.log("Client connected");

  ws.send(
    JSON.stringify({
      type: "CONNECTED",
      message: "WebSocket connection established",
    })
  );

  ws.on("close", () => {
    console.log("Client disconnected");
  });
});

/* =======================
   DB INIT (WITH RETRIES)
======================= */

async function ensureEventsTable(retries = 10, delay = 2000) {
  while (retries > 0) {
    try {
      await pool.query(`
        CREATE TABLE IF NOT EXISTS events (
          id SERIAL PRIMARY KEY,
          type TEXT NOT NULL,
          payload JSONB NOT NULL,
          created_at TIMESTAMP DEFAULT NOW()
        )
      `);
      console.log("Events table ready");
      return;
    } catch (err) {
      console.log("Waiting for database...", err.code);
      retries--;
      await new Promise((res) => setTimeout(res, delay));
    }
  }

  throw new Error("Database not ready after retries");
}

/* =======================
   DOMAIN STATE MACHINE
======================= */

const transitions = {
  CREATED: {
    ORDER_ACCEPTED: "ACCEPTED",
  },
  ACCEPTED: {
    AGENT_ASSIGNED: "AGENT_ASSIGNED",
  },
  AGENT_ASSIGNED: {
    ORDER_DELIVERED: "DELIVERED",
  },
};

function getNextState(currentState, eventType) {
  return transitions[currentState]?.[eventType] || null;
}

/* =======================
   EVENT BROADCASTING
======================= */

function broadcastEvent(event) {
  const message = JSON.stringify(event);

  wss.clients.forEach((client) => {
    if (client.readyState === 1) {
      client.send(message);
    }
  });
}

async function recordEvent(type, payload) {
  await pool.query(
    "INSERT INTO events (type, payload) VALUES ($1, $2)",
    [type, payload]
  );

  broadcastEvent({ type, payload });
}

/* =======================
   HEALTH CHECKS
======================= */

app.get("/health", (_, res) => {
  res.json({ status: "ok" });
});

app.get("/db-check", async (_, res) => {
  const result = await pool.query("SELECT NOW()");
  res.json(result.rows[0]);
});

/* =======================
   ORDER CREATION
======================= */

app.post("/orders", async (req, res) => {
  const { restaurantId } = req.body;

  if (!restaurantId) {
    return res.status(400).json({ error: "restaurantId is required" });
  }

  const orderId = randomUUID();

  await recordEvent("ORDER_CREATED", {
    orderId,
    restaurantId,
    status: "CREATED",
  });

  res.json({ message: "Order created", orderId });
});

/* =======================
   APPLY ORDER EVENTS
======================= */

app.post("/orders/:orderId/event", async (req, res) => {
  const { orderId } = req.params;
  const { eventType } = req.body;

  if (!eventType) {
    return res.status(400).json({ error: "eventType required" });
  }

  const result = await pool.query(
    `
    SELECT payload
    FROM events
    WHERE payload->>'orderId' = $1
    ORDER BY id DESC
    LIMIT 1
    `,
    [orderId]
  );

  if (result.rows.length === 0) {
    return res.status(404).json({ error: "Order not found" });
  }

  const currentState = result.rows[0].payload.status;
  const nextState = getNextState(currentState, eventType);

  if (!nextState) {
    return res.status(400).json({
      error: `Invalid transition from ${currentState} using ${eventType}`,
    });
  }

  await recordEvent(eventType, {
    orderId,
    status: nextState,
  });

  res.json({
    message: "Order state updated",
    orderId,
    from: currentState,
    to: nextState,
  });
});

/* =======================
   EVENTS QUERY
======================= */

app.get("/events", async (req, res) => {
  const { orderId } = req.query;

  if (orderId) {
    const result = await pool.query(
      `
      SELECT * FROM events
      WHERE payload->>'orderId' = $1
      ORDER BY id DESC
      `,
      [orderId]
    );
    return res.json(result.rows);
  }

  const result = await pool.query(
    "SELECT * FROM events ORDER BY id DESC"
  );
  res.json(result.rows);
});

/* =======================
   READ MODEL (ORDERS)
======================= */

app.get("/orders", async (_, res) => {
  const result = await pool.query(`
    SELECT DISTINCT ON (payload->>'orderId')
      payload->>'orderId' AS "orderId",
      payload->>'restaurantId' AS "restaurantId",
      payload->>'status' AS "status",
      created_at
    FROM events
    ORDER BY payload->>'orderId', id DESC
  `);

  res.json(result.rows);
});

/* =======================
   EVENT REPLAY ENGINE
======================= */

function applyEvent(state, event) {
  switch (event.type) {
    case "ORDER_CREATED":
      return {
        orderId: event.payload.orderId,
        restaurantId: event.payload.restaurantId,
        status: "CREATED",
      };

    case "ORDER_ACCEPTED":
    case "AGENT_ASSIGNED":
    case "ORDER_DELIVERED":
      if (!state) {
        throw new Error("Invalid event order: missing ORDER_CREATED");
      }
      return { ...state, status: event.payload.status };

    default:
      return state;
  }
}

async function replayOrder(orderId) {
  const result = await pool.query(
    `
    SELECT type, payload
    FROM events
    WHERE payload->>'orderId' = $1
    ORDER BY id ASC
    `,
    [orderId]
  );

  if (result.rows.length === 0) {
    return null;
  }

  let state = null;
  for (const event of result.rows) {
    state = applyEvent(state, event);
  }

  return state;
}

app.get("/orders/:orderId/replay", async (req, res) => {
  const { orderId } = req.params;

  const state = await replayOrder(orderId);
  if (!state) {
    return res.status(404).json({ error: "Order not found" });
  }

  res.json({
    orderId,
    reconstructedState: state,
  });
});

/* =======================
   DEV SEED
======================= */

app.post("/seed-events", async (_, res) => {
  const orderId = randomUUID();

  await recordEvent("ORDER_CREATED", {
    orderId,
    restaurantId: "seed_restaurant",
    status: "CREATED",
  });

  res.json({ message: "Seed event inserted", orderId });
});

/* =======================
   START SERVER (SAFE)
======================= */

(async () => {
  try {
    await ensureEventsTable();
    server.listen(3000, () => {
      console.log("Backend running on port 3000");
    });
  } catch (err) {
    console.error("Failed to start server:", err);
    process.exit(1);
  }
})();
