import { z } from "zod";
import { LINK_VERSION, MAX_FRAME_BYTES } from "./constants.js";

const base64 = (bytes: number) =>
  z
    .string()
    .regex(/^[A-Za-z0-9+/]+={0,2}$/)
    .refine((value) => Buffer.from(value, "base64").length === bytes, `expected ${bytes} bytes`);

/** DER ECDSA signature. The length varies, so it is only size bounded. */
const signature = z.string().regex(/^[A-Za-z0-9+/]+={0,2}$/).max(200);

export const DEVICE_ID_PATTERN = /^[A-Za-z0-9_-]{3,64}$/;

/** The three handshake messages travel as plain JSON text frames, they carry no secret. */
export const hello = z.object({
  type: z.literal("hello"),
  v: z.literal(LINK_VERSION),
  deviceId: z.string().regex(DEVICE_ID_PATTERN),
  nonceA: base64(32),
  /** Uncompressed P-256 point (0x04 || X || Y). */
  ephA: base64(65),
});
export const challenge = z.object({
  type: z.literal("challenge"),
  nonceS: base64(32),
  ephS: base64(65),
  sigS: signature,
});
export const auth = z.object({ type: z.literal("auth"), sigA: signature });

export type Hello = z.infer<typeof hello>;
export type Challenge = z.infer<typeof challenge>;
export type Auth = z.infer<typeof auth>;

export const videoSpec = z.object({
  codec: z.enum(["jpeg", "h264"]),
  width: z.number().int().positive().max(4096),
  height: z.number().int().positive().max(4096),
  maxFps: z.number().int().min(1).max(30),
});

/**
 * Largest base64 video data in one message. It keeps the whole encrypted frame under MAX_FRAME_BYTES,
 * which is about 36 KB: enough for a 320x240 JPEG. Larger H.264 pictures are split over messages.
 */
export const MAX_VIDEO_FRAME_CHARS = 48_000;

/** A display the console can put pictures on. */
export const screenSpec = z.object({ maxImageBytes: z.number().int().positive().max(1024 * 1024) });

/** Largest base64 part of a screen image in one message, for the same reason as video frames. */
export const MAX_SCREEN_IMAGE_PART_CHARS = 48_000;

/**
 * Sound travels as raw PCM, 16 bit little endian, mono, at sampleRate. A device reporting this sends
 * audio.frame while its camera streams, and plays audio.talk and audio.clip.
 */
export const audioSpec = z.object({ sampleRate: z.literal(16_000), maxClipSeconds: z.number().int().min(1).max(60) });

/** Largest base64 audio data in one message. */
export const MAX_AUDIO_CHARS = 48_000;
const audioData = z.string().regex(/^[A-Za-z0-9+/]+={0,2}$/).max(MAX_AUDIO_CHARS);

const paramValue = z.union([z.number(), z.string(), z.boolean()]);
const paramSpec = z.object({
  name: z.string().max(64),
  type: z.enum(["number", "string", "boolean", "enum"]),
  required: z.boolean(),
  description: z.string().max(200),
  min: z.number().optional(),
  max: z.number().optional(),
  options: z.array(z.string().max(64)).max(50).optional(),
});
export const actionSpec = z.object({
  name: z.string().max(64),
  label: z.string().max(64),
  description: z.string().max(200),
  mode: z.enum(["order", "direct"]),
  params: z.array(paramSpec).max(20),
});

/** After the handshake every frame is an encrypted JSON envelope. seq starts at 1 per direction. */
const envelope = <T extends string, P extends z.ZodTypeAny>(type: T, payload: P) =>
  z.object({
    v: z.literal(LINK_VERSION),
    id: z.string().min(1).max(64),
    type: z.literal(type),
    ts: z.number().int(),
    seq: z.number().int().positive(),
    payload,
  });

export const serverMessage = z.discriminatedUnion("type", [
  envelope("session.ready", z.object({ serverTime: z.number().int() })),
  /**
   * Someone is watching: start sending video.frame at most fps times a second. Sent again while an
   * H.264 stream is running when another watcher joins: the device answers with a key picture.
   */
  envelope("video.start", z.object({ fps: z.number().int().min(1).max(30) })),
  envelope("video.stop", z.object({})),
  /**
   * A part of a JPEG to show on the screen. The parts of one picture follow each other and the last
   * one has end set. The device drops the picture when control ends or passes to somebody else.
   */
  envelope(
    "screen.image",
    z.object({ data: z.string().regex(/^[A-Za-z0-9+/]+={0,2}$/).max(MAX_SCREEN_IMAGE_PART_CHARS), end: z.boolean() }),
  ),
  envelope("screen.clear", z.object({})),
  /** Live speech of the operator in control, played as it arrives. */
  envelope("audio.talk", z.object({ data: audioData })),
  /** A part of a sound clip, played once the part with end set arrived. */
  envelope("audio.clip", z.object({ data: audioData, end: z.boolean() })),
  /** Stop playing the clip and the speech. */
  envelope("audio.stop", z.object({})),
  /**
   * An operator took control from the console, or control ended. Sent before the first command of a
   * control session, and again after session.ready while someone is still in control.
   */
  envelope(
    "session.controller",
    z.object({ active: z.boolean(), userName: z.string().max(64), role: z.enum(["viewer", "operator", "admin"]) }),
  ),
  envelope(
    "command",
    z.object({
      /** Same value as the CommandRecord id the console sees. */
      commandId: z.string().max(64),
      action: z.string().max(64),
      params: z.record(z.string(), paramValue),
      /** Direct commands are live control: no command.result is expected. */
      direct: z.boolean(),
    }),
  ),
]);

export const deviceMessage = z.discriminatedUnion("type", [
  envelope(
    "capabilities.report",
    z.object({
      protocol: z.string().max(64),
      model: z.string().max(64),
      actions: z.array(actionSpec).max(100),
      video: videoSpec.optional(),
      screen: screenSpec.optional(),
      audio: audioSpec.optional(),
    }),
  ),
  envelope(
    "telemetry",
    z.object({
      batteryPercent: z.number().min(0).max(100),
      metrics: z.record(z.string(), z.union([z.number(), z.string()])),
    }),
  ),
  /**
   * jpeg: data is one picture. h264: data is a part of one Annex B access unit, parts of a picture
   * follow each other and the last one has end set. key marks the parts of a key picture, which
   * starts with its parameter sets.
   */
  envelope(
    "video.frame",
    z.object({
      data: z.string().regex(/^[A-Za-z0-9+/]+={0,2}$/).max(MAX_VIDEO_FRAME_CHARS),
      key: z.boolean().optional(),
      end: z.boolean().optional(),
    }),
  ),
  /** A short piece of what the microphone hears, sent only while video was asked for. */
  envelope("audio.frame", z.object({ data: audioData })),
  envelope(
    "command.result",
    z.object({
      ref: z.string().max(64),
      status: z.enum(["running", "succeeded", "failed"]),
      message: z.string().max(300).optional(),
    }),
  ),
]);

export type ServerMessage = z.infer<typeof serverMessage>;
export type DeviceMessage = z.infer<typeof deviceMessage>;

export type ParseResult<T> = { ok: true; message: T } | { ok: false; error: string };

function parseWith<S extends z.ZodTypeAny>(schema: S, raw: Buffer | string): ParseResult<z.infer<S>> {
  const size = typeof raw === "string" ? Buffer.byteLength(raw) : raw.length;
  if (size > MAX_FRAME_BYTES) return { ok: false, error: "frame too large" };
  let json: unknown;
  try {
    json = JSON.parse(typeof raw === "string" ? raw : raw.toString("utf8"));
  } catch {
    return { ok: false, error: "invalid JSON" };
  }
  const result = schema.safeParse(json);
  if (!result.success) {
    const issue = result.error.issues[0];
    return { ok: false, error: `${issue?.path.join(".") || "message"}: ${issue?.message}` };
  }
  return { ok: true, message: result.data };
}

/** Validates what the server receives from a device. */
export const parseDeviceMessage = (raw: Buffer | string) => parseWith(deviceMessage, raw);
/** Validates what a device receives from the server. */
export const parseServerMessage = (raw: Buffer | string) => parseWith(serverMessage, raw);
export const parseHello = (raw: Buffer | string) => parseWith(hello, raw);
export const parseChallenge = (raw: Buffer | string) => parseWith(challenge, raw);
export const parseAuth = (raw: Buffer | string) => parseWith(auth, raw);
