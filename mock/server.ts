/**
 * Reference implementation of the contract with simulated devices.
 * It exists so the console can be developed and tested without hardware.
 * Run with: npm run mock (env: PORT, CTOS_TOKEN).
 */
import { randomUUID } from "node:crypto";
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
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

function json(res: ServerResponse, status: number, body: unknown): void {
  res.writeHead(status, {
    "content-type": "application/json",
    "access-control-allow-origin": "*",
    "access-control-allow-headers": "authorization, content-type",
    "access-control-allow-methods": "GET, POST, OPTIONS",
  });
  res.end(JSON.stringify(body));
}

function fail(res: ServerResponse, status: number, code: ApiError["code"], message: string): void {
  json(res, status, { code, message } satisfies ApiError);
}

async function readBody(req: IncomingMessage): Promise<unknown> {
  const chunks: Buffer[] = [];
  for await (const chunk of req) chunks.push(chunk as Buffer);
  return JSON.parse(Buffer.concat(chunks).toString() || "{}");
}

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
  const action = devices.get(record.deviceId)?.capabilities.actions.find((a) => a.name === record.action);
  const entry = devices.get(record.deviceId);
  if (!action || !entry) return;

  if (action.mode === "direct") {
    updateRecord(record, "succeeded", requestId);
    return;
  }
  updateRecord(record, "running", requestId);
  setTimeout(() => updateRecord(record, "succeeded", requestId), ORDER_DURATION_MS);
}

const server = createServer(async (req, res) => {
  const url = new URL(req.url ?? "/", `http://${req.headers.host}`);
  if (req.method === "OPTIONS") return json(res, 204, {});
  if (req.headers.authorization !== `Bearer ${TOKEN}`) {
    return fail(res, 401, "unauthorized", "Missing or invalid bearer token");
  }

  const segments = url.pathname.split("/").filter(Boolean); // ["api","v1","devices",id,...]
  if (segments[0] !== "api" || segments[1] !== "v1") return fail(res, 404, "not_found", "Unknown route");
  const [, , resource, deviceId, sub, commandId] = segments;

  try {
    if (req.method === "GET" && resource === "protocols" && !deviceId) return json(res, 200, protocols);
    if (req.method === "GET" && resource === "devices" && !deviceId) {
      return json(res, 200, [...devices.values()].map((entry) => entry.device));
    }
    const entry = deviceId ? devices.get(deviceId) : undefined;
    if (resource === "devices" && deviceId && !entry) {
      return fail(res, 404, "not_found", `Unknown device "${deviceId}"`);
    }
    if (entry && req.method === "GET" && !sub) return json(res, 200, entry.device);
    if (entry && req.method === "GET" && sub === "capabilities") return json(res, 200, entry.capabilities);
    if (entry && req.method === "GET" && sub === "commands" && !commandId) {
      return json(res, 200, commands.get(entry.device.id) ?? []);
    }
    if (entry && req.method === "GET" && sub === "commands" && commandId) {
      const found = (commands.get(entry.device.id) ?? []).find((record) => record.id === commandId);
      return found ? json(res, 200, found) : fail(res, 404, "not_found", `Unknown command "${commandId}"`);
    }
    if (entry && req.method === "POST" && sub === "commands") {
      const { record, error } = submitCommand(entry.device.id, (await readBody(req)) as CommandRequest);
      if (error) return fail(res, error.code === "device_offline" ? 409 : 400, error.code, error.message);
      return json(res, 202, record);
    }
    return fail(res, 404, "not_found", "Unknown route");
  } catch {
    return fail(res, 400, "invalid_command", "Request body is not valid JSON");
  }
});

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
