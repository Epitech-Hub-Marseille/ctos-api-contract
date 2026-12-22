import { randomUUID } from "node:crypto";
import WebSocket from "ws";
import type { SecureChannel } from "./channel.js";
import { BACKOFF_MAX_MS, BACKOFF_MIN_MS, CloseCode, LINK_VERSION } from "./constants.js";
import { DeviceHandshake } from "./handshake.js";
import { MAX_VIDEO_FRAME_CHARS, parseChallenge, parseServerMessage, type DeviceMessage, type ServerMessage } from "./messages.js";

type ActionList = Extract<DeviceMessage, { type: "capabilities.report" }>["payload"]["actions"];
type Report = Extract<DeviceMessage, { type: "capabilities.report" }>["payload"];
type VideoReport = NonNullable<Report["video"]>;
type ScreenReport = NonNullable<Report["screen"]>;
type AudioReport = NonNullable<Report["audio"]>;
type AudioMessage = Extract<ServerMessage, { type: "audio.talk" | "audio.clip" | "audio.announce" | "audio.stop" }>;
type PeopleReport = NonNullable<Report["people"]>;
type PhoneReport = NonNullable<Report["phone"]>;
type SettingsMessage = Extract<ServerMessage, { type: "people.enrol" | "people.sync" | "people.card" | "phone.configure" }>;
type Enrolment = Extract<DeviceMessage, { type: "people.enrolment" }>["payload"];
type CommandPayload = Extract<ServerMessage, { type: "command" }>["payload"];
type ControllerPayload = Extract<ServerMessage, { type: "session.controller" }>["payload"];

export interface CommandOutcome {
  status: "succeeded" | "failed";
  message?: string;
}

export interface DeviceLinkOptions {
  /** wss://host/ws/device in production. */
  url: string;
  deviceId: string;
  devicePrivateKey: string;
  /** Pinned server public key. Provision it out of band, never fetch it from the server itself. */
  serverPublicKey: string;
  /** What the device can do. Sent once per connection so the console can build its controls. */
  report: { protocol: string; model: string; actions: ActionList; video?: VideoReport; screen?: ScreenReport; audio?: AudioReport; people?: PeopleReport; phone?: PhoneReport };
  /**
   * Runs one command. For orders the return value becomes the final command.result.
   * For direct commands the return value is ignored.
   */
  onCommand: (command: CommandPayload) => Promise<CommandOutcome | void> | CommandOutcome | void;
  /** Called when the server asks for video to start (with the frame rate) or stop. */
  onVideo?: (request: { streaming: boolean; fps: number }) => void;
  /** Called with each part of a picture for the screen, and with null when it is to be removed. */
  onScreenImage?: (part: { data: string; end: boolean } | null) => void;
  /** Called with speech and clips to play, and with audio.stop. */
  onAudio?: (message: Pick<AudioMessage, "type" | "payload">) => void;
  /** Called with enrolment requests, the list of people and the SIP account. */
  onSettings?: (message: Pick<SettingsMessage, "type" | "payload">) => void;
  /** Called when someone takes control from the console, and when control ends. */
  onController?: (controller: ControllerPayload) => void;
  onStateChange?: (state: "connecting" | "ready" | "closed", detail?: string) => void;
}

/**
 * Device side of the encrypted link: handshake, encrypted frames and reconnect with
 * exponential backoff and jitter. Used by the simulator and meant for real device programs.
 */
export class DeviceLinkClient {
  private socket: WebSocket | null = null;
  private channel: SecureChannel | null = null;
  private sendSeq = 0;
  private retryDelayMs = BACKOFF_MIN_MS;
  private retryTimer: NodeJS.Timeout | undefined;
  private stopped = true;

  constructor(private readonly options: DeviceLinkOptions) {}

  start(): void {
    this.stopped = false;
    this.connect();
  }

  stop(): void {
    this.stopped = true;
    clearTimeout(this.retryTimer);
    this.socket?.close();
  }

  /** Returns false when the link is not ready. Telemetry is not queued, a newer sample replaces it. */
  sendTelemetry(batteryPercent: number, metrics: Record<string, number | string>): boolean {
    return this.send("telemetry", { batteryPercent, metrics });
  }

  /** Sends one JPEG frame. Returns false when the link is not ready or the frame is too big, never queues. */
  sendVideoFrame(jpeg: Buffer): boolean {
    const data = jpeg.toString("base64");
    if (data.length > MAX_VIDEO_FRAME_CHARS) return false;
    return this.send("video.frame", { data });
  }

  /** Sends a piece of microphone sound. Returns false when the link is not ready. */
  sendAudioFrame(pcm: Buffer): boolean {
    return this.send("audio.frame", { data: pcm.toString("base64") });
  }

  /** Answers people.enrol. */
  sendEnrolment(enrolment: Enrolment): boolean {
    return this.send("people.enrolment", enrolment);
  }

  private send<T extends DeviceMessage["type"]>(
    type: T,
    payload: Extract<DeviceMessage, { type: T }>["payload"],
  ): boolean {
    if (!this.channel || this.socket?.readyState !== WebSocket.OPEN) return false;
    const frame = { v: LINK_VERSION, id: randomUUID(), type, ts: Date.now(), seq: ++this.sendSeq, payload };
    this.socket.send(this.channel.encrypt(JSON.stringify(frame)));
    return true;
  }

  private connect(): void {
    this.options.onStateChange?.("connecting");
    this.channel = null;
    this.sendSeq = 0;
    const handshake = new DeviceHandshake(this.options);
    const socket = new WebSocket(this.options.url);
    this.socket = socket;

    socket.on("open", () => socket.send(JSON.stringify(handshake.hello())));
    socket.on("message", (data, isBinary) => {
      try {
        if (!this.channel) {
          const challenge = parseChallenge(data.toString());
          if (!challenge.ok) throw new Error(`Bad challenge: ${challenge.error}`);
          const { auth, channel } = handshake.onChallenge(challenge.message);
          this.channel = channel;
          socket.send(JSON.stringify(auth));
          return;
        }
        if (!isBinary) throw new Error("Text frame after handshake");
        this.handleFrame(this.channel.decrypt(data as Buffer));
      } catch (error) {
        this.options.onStateChange?.("closed", error instanceof Error ? error.message : String(error));
        socket.close(CloseCode.ProtocolError);
      }
    });
    socket.on("close", (code) => {
      this.channel = null;
      this.options.onStateChange?.("closed", `closed with code ${code}`);
      // Revoked means the admin removed the device on purpose, retrying would only add noise.
      if (this.stopped || code === CloseCode.Revoked) return;
      const jitter = Math.random() * this.retryDelayMs * 0.3;
      this.retryTimer = setTimeout(() => this.connect(), this.retryDelayMs + jitter);
      this.retryDelayMs = Math.min(this.retryDelayMs * 2, BACKOFF_MAX_MS);
    });
    socket.on("error", () => undefined); // the close event follows and reports the failure
  }

  private handleFrame(plain: Buffer): void {
    const parsed = parseServerMessage(plain);
    if (!parsed.ok) throw new Error(`Bad frame: ${parsed.error}`);
    const message = parsed.message;

    if (message.type === "session.ready") {
      this.retryDelayMs = BACKOFF_MIN_MS;
      this.options.onStateChange?.("ready");
      this.send("capabilities.report", this.options.report);
      return;
    }
    if (message.type === "video.start") {
      this.options.onVideo?.({ streaming: true, fps: message.payload.fps });
      return;
    }
    if (message.type === "video.stop") {
      this.options.onVideo?.({ streaming: false, fps: 0 });
      return;
    }
    if (message.type === "screen.image") {
      this.options.onScreenImage?.(message.payload);
      return;
    }
    if (message.type === "screen.clear") {
      this.options.onScreenImage?.(null);
      return;
    }
    if (message.type === "audio.talk" || message.type === "audio.clip" || message.type === "audio.announce" || message.type === "audio.stop") {
      this.options.onAudio?.(message);
      return;
    }
    if (message.type === "people.enrol" || message.type === "people.sync" || message.type === "people.card" || message.type === "phone.configure") {
      this.options.onSettings?.(message);
      return;
    }
    if (message.type === "face.seen" || message.type === "map.plan" || message.type === "ai.requested" || message.type === "maintenance.checked"
      || message.type === "emergency.state" || message.type === "emergency.notice") return; // the simulated device has no screen
    if (message.type === "session.controller") {
      this.options.onController?.(message.payload);
      return;
    }
    void this.runCommand(message.payload);
  }

  private async runCommand(command: CommandPayload): Promise<void> {
    if (command.direct) {
      await this.options.onCommand(command);
      return;
    }
    this.send("command.result", { ref: command.commandId, status: "running" });
    try {
      const outcome = (await this.options.onCommand(command)) ?? { status: "succeeded" as const };
      this.send("command.result", { ref: command.commandId, ...outcome });
    } catch (error) {
      this.send("command.result", {
        ref: command.commandId,
        status: "failed",
        message: error instanceof Error ? error.message : "Command failed",
      });
    }
  }
}
