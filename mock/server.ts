/**
 * Reference implementation of the contract with simulated devices.
 * It exists so the console can be developed and tested without hardware.
 * Run with: npm run mock (env: PORT, CTOS_TOKEN).
 */
import { randomUUID } from "node:crypto";
import { createServer } from "node:http";
import express, { type NextFunction, type Request, type Response } from "express";
import { WebSocketServer, type WebSocket } from "ws";
import {
  validateCommand,
  type ApiError,
  type ClientMessage,
  type CommandRecord,
  type CommandRequest,
  type ServerMessage,
  type TelemetrySample,
} from "../src/index.js";
import { createSimulatedDevices, protocols } from "./devices.js";

const PORT = Number(process.env.PORT ?? 8080);
const TOKEN = process.env.CTOS_TOKEN ?? "dev-token";
const TELEMETRY_INTERVAL_MS = 1000;
const ORDER_DURATION_MS = 1500;

const devices = new Map(createSimulatedDevices().map((entry) => [entry.device.id, entry]));
const commands = new Map<string, CommandRecord[]>();
const subscriptions = new Map<WebSocket, Set<string>>();

function broadcast(deviceId: string, message: ServerMessage): void {
  for (const [socket, ids] of subscriptions) {
    if (ids.has(deviceId) && socket.readyState === socket.OPEN) socket.send(JSON.stringify(message));
  }
}

/** Creates, validates and runs a command. Shared by REST and WebSocket entry points. */
function submitCommand(
  deviceId: string,
  request: CommandRequest,
  requestId?: string,
): { record?: CommandRecord; error?: ApiError } {
  const entry = devices.get(deviceId);
  if (!entry) return { error: { code: "not_found", message: `Unknown device "${deviceId}"` } };
  if (entry.device.status === "offline") {
    return { error: { code: "device_offline", message: `Device "${deviceId}" is offline` } };
  }
  const problems = validateCommand(request, entry.capabilities.actions);
  if (problems.length > 0) return { error: { code: "invalid_command", message: problems.join("; ") } };

  const now = new Date().toISOString();
  const record: CommandRecord = {
    id: randomUUID(),
    deviceId,
    action: request.action,
    params: request.params,
    status: "accepted",
    createdAt: now,
    updatedAt: now,
  };
  // Direct (live) actions are applied but not recorded or broadcast: they are sent many times per second.
  const isDirect = entry.capabilities.actions.find((a) => a.name === request.action)?.mode === "direct";
  if (isDirect) return { record: { ...record, status: "succeeded" } };

  commands.set(deviceId, [record, ...(commands.get(deviceId) ?? [])].slice(0, 50));
  // Snapshot before the runner mutates the record, so the caller sees "accepted".
  const accepted = { ...record };
  broadcast(deviceId, { type: "command.update", requestId, command: accepted });
  runCommand(record, requestId);
  return { record: accepted };
}

function updateRecord(record: CommandRecord, status: CommandRecord["status"], requestId?: string): void {
  record.status = status;
  record.updatedAt = new Date().toISOString();
  broadcast(record.deviceId, { type: "command.update", requestId, command: { ...record } });
}

function runCommand(record: CommandRecord, requestId?: string): void {
  updateRecord(record, "running", requestId);
  setTimeout(() => updateRecord(record, "succeeded", requestId), ORDER_DURATION_MS);
}

const app = express();
app.use(express.json());

// Browser console runs on another origin, so CORS is open. The mock is for development only.
app.use((req, res, next) => {
  res.set({
    "access-control-allow-origin": "*",
    "access-control-allow-headers": "authorization, content-type",
    "access-control-allow-methods": "GET, POST, OPTIONS",
  });
  if (req.method === "OPTIONS") return void res.sendStatus(204);
  next();
});

app.use("/api/v1", (req, res, next) => {
  if (req.headers.authorization === `Bearer ${TOKEN}`) return next();
  sendError(res, 401, "unauthorized", "Missing or invalid bearer token");
});

function sendError(res: Response, status: number, code: ApiError["code"], message: string): void {
  res.status(status).json({ code, message } satisfies ApiError);
}

app.get("/api/v1/protocols", (_req, res) => void res.json(protocols));
app.get("/api/v1/devices", (_req, res) => void res.json([...devices.values()].map((entry) => entry.device)));

const DEVICE_PATH = "/api/v1/devices/:deviceId";

app.use(DEVICE_PATH, (req, res, next) => {
  const entry = devices.get(req.params.deviceId);
  if (!entry) return sendError(res, 404, "not_found", `Unknown device "${req.params.deviceId}"`);
  res.locals.entry = entry;
  next();
});
app.get(DEVICE_PATH, (_req, res) => void res.json(res.locals.entry.device));
app.get(`${DEVICE_PATH}/capabilities`, (_req, res) => void res.json(res.locals.entry.capabilities));
app.get(`${DEVICE_PATH}/commands`, (req, res) => void res.json(commands.get(req.params.deviceId) ?? []));
app.get(`${DEVICE_PATH}/commands/:commandId`, (req, res) => {
  const found = (commands.get(req.params.deviceId) ?? []).find((record) => record.id === req.params.commandId);
  if (!found) return sendError(res, 404, "not_found", `Unknown command "${req.params.commandId}"`);
  res.json(found);
});
app.post(`${DEVICE_PATH}/commands`, (req, res) => {
  const { record, error } = submitCommand(req.params.deviceId, req.body as CommandRequest);
  if (error) return sendError(res, error.code === "device_offline" ? 409 : 400, error.code, error.message);
  res.status(202).json(record);
});

// Malformed JSON bodies are rejected by express.json(), answer with the contract error shape.
app.use((error: Error, _req: Request, res: Response, _next: NextFunction) => {
  sendError(res, 400, "invalid_command", `Request body is not valid JSON: ${error.message}`);
});

const server = createServer(app);

const wss = new WebSocketServer({ server, path: "/ws/v1" });

wss.on("connection", (socket) => {
  let authenticated = false;
  const send = (message: ServerMessage) => socket.send(JSON.stringify(message));

  socket.on("message", (raw) => {
    let message: ClientMessage;
    try {
      message = JSON.parse(raw.toString()) as ClientMessage;
    } catch {
      return send({ type: "error", error: { code: "invalid_command", message: "Message is not valid JSON" } });
    }
    if (!authenticated) {
      // The token travels in the first message, not the URL, so it stays out of access logs.
      if (message.type === "auth" && message.token === TOKEN) {
        authenticated = true;
        return send({ type: "auth.ok" });
      }
      send({ type: "error", error: { code: "unauthorized", message: "Send a valid auth message first" } });
      return socket.close();
    }
    if (message.type === "subscribe") {
      subscriptions.set(socket, new Set(message.deviceIds));
      for (const id of message.deviceIds) {
        const entry = devices.get(id);
        if (entry) send({ type: "device.status", device: entry.device });
      }
    } else if (message.type === "command") {
      const { error } = submitCommand(message.deviceId, message.command, message.requestId);
      if (error) send({ type: "error", error, requestId: message.requestId });
    }
  });
  socket.on("close", () => subscriptions.delete(socket));
});

setInterval(() => {
  for (const { device } of devices.values()) {
    if (device.status === "offline") continue;
    device.batteryPercent = Math.max(1, device.batteryPercent - (Math.random() < 0.1 ? 1 : 0));
    device.lastSeen = new Date().toISOString();
    const sample: TelemetrySample = {
      deviceId: device.id,
      at: device.lastSeen,
      batteryPercent: device.batteryPercent,
      metrics: {
        temperatureC: Number((35 + Math.random() * 8).toFixed(1)),
        signalDbm: -40 - Math.floor(Math.random() * 25),
      },
    };
    broadcast(device.id, { type: "telemetry", sample });
  }
}, TELEMETRY_INTERVAL_MS);

server.listen(PORT, () => console.log(`ctOS mock device server on :${PORT} (token: ${TOKEN})`));
