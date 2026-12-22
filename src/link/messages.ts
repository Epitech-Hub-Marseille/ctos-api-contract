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

/** A display the console can put pictures on. A device with maxAnimationBytes also plays animated GIFs. */
export const screenSpec = z.object({
  maxImageBytes: z.number().int().positive().max(1024 * 1024),
  maxAnimationBytes: z.number().int().positive().max(4 * 1024 * 1024).optional(),
});

/** Largest base64 part of a screen image in one message, for the same reason as video frames. */
export const MAX_SCREEN_IMAGE_PART_CHARS = 48_000;

/**
 * Sound travels as raw PCM, 16 bit little endian, mono, at sampleRate. A device reporting this sends
 * audio.frame while its camera streams, and plays audio.talk and audio.clip.
 */
export const audioSpec = z.object({
  sampleRate: z.literal(16_000),
  maxClipSeconds: z.number().int().min(1).max(60),
  /** True when the device plays audio.announce. */
  announcements: z.boolean().optional(),
});

/** Largest base64 audio data in one message. */
export const MAX_AUDIO_CHARS = 48_000;
const audioData = z.string().regex(/^[A-Za-z0-9+/]+={0,2}$/).max(MAX_AUDIO_CHARS);

export const personRole = z.enum(["admin", "operator", "normal"]);

/** A device that can enrol faces of consenting people and recognise them. */
export const peopleSpec = z.object({ maxPeople: z.number().int().min(1).max(200) });
/** Keeps people.sync within a frame. */
export const MAX_SYNCED_PEOPLE = 200;
const personId = z.string().regex(/^ppl-[0-9a-f]{12}$/);
const personName = z.string().min(1).max(64);
/** A small JPEG of the face, taken by the device when the person accepted. */
export const MAX_PHOTO_CHARS = 40_000;
/** A JPEG in base64. */
const facePhoto = z.string().regex(/^\/9j\/[A-Za-z0-9+/]*={0,2}$/).max(MAX_PHOTO_CHARS);
/** Also what a person may choose as their display picture, because the same picture goes on the card. */
export const photoSchema = facePhoto;
/** Departments, and clearances, a device shows on one card. */
export const MAX_CARD_ENTRIES = 3;
export const MAX_CARD_ENTRY_CHARS = 80;
const cardEntry = z.string().min(1).max(MAX_CARD_ENTRY_CHARS);
const cardClearance = z.object({ code: cardEntry, name: cardEntry, color: z.string().regex(/^#[0-9a-fA-F]{6}$/), site: cardEntry.optional() });

/** Largest base64 part of a picture sent for recognition. */
export const MAX_FACE_PART_CHARS = 40_000;
/** All parts of one picture together. */
export const MAX_FACE_PICTURE_CHARS = 600_000;
export const MAX_FACES_PER_PICTURE = 8;
const share = z.number().min(0).max(1);
const seenFace = z.object({
  /** Left, top, right and bottom, in shares of the picture. */
  box: z.tuple([share, share, share, share]),
  /** Who it is, left out for a face that matches nobody the device may recognise. */
  personId: personId.optional(),
  similarity: z.number().min(-1).max(1),
});

/** A device that can register on a SIP server and be called. */
export const phoneSpec = z.object({ transport: z.literal("udp") });
export const phoneAccount = z.object({
  /** Host name or IPv4 address of the SIP server. */
  server: z.string().regex(/^[A-Za-z0-9.-]+$/).max(255),
  port: z.number().int().min(1).max(65535),
  /** The extension. */
  username: z.string().regex(/^[A-Za-z0-9._+*#-]+$/).max(64),
  password: z.string().min(1).max(128),
  /** How long the device rings before it answers by itself. */
  answerAfterSeconds: z.number().int().min(2).max(60),
});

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

const MAX_PLAN_LEVELS = 8;
const MAX_PLAN_PLACES = 200;
const MAX_PLAN_VERTICES = 64;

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
  /**
   * A part of a spoken announcement of the server, played once the part with end set arrived. It needs
   * nobody in control, does not interrupt the operator's sound, and the device may be set not to play it.
   */
  envelope("audio.announce", z.object({ data: audioData, end: z.boolean() })),
  /** Stop playing the clip and the speech. */
  envelope("audio.stop", z.object({})),
  /**
   * Asks the person in front of the device for their consent. The device shows what will be stored and
   * only takes the face when they accept on its screen. Answered with people.enrolment.
   */
  envelope("people.enrol", z.object({ personId, name: personName, role: personRole, requestedBy: z.string().max(64) })),
  /**
   * Everyone whose face this device may keep. It forgets any other face it enrolled for ctOS, so
   * removals reach a device that was offline.
   */
  envelope(
    "people.sync",
    z.object({
      people: z.array(z.object({ personId, name: personName, role: personRole, expiresAt: z.string().datetime() })).max(MAX_SYNCED_PEOPLE),
      /** True when the server recognises faces: the device may send it pictures with face.picture. */
      recognises: z.boolean().optional(),
    }),
  ),
  /**
   * What a device may show beside the face of one person, sent after people.sync and only for those
   * who accepted a text that covers it (showsCard) or allowed it on their profile page. One message
   * each, so the list stays within a frame.
   */
  envelope(
    "people.card",
    z.object({
      personId,
      title: z.string().min(1).max(64).optional(),
      departments: z.array(cardEntry).max(MAX_CARD_ENTRIES),
      clearances: z.array(cardClearance).max(MAX_CARD_ENTRIES),
      /** The display picture the person chose. Never the pictures the face was learned from. */
      photo: facePhoto.optional(),
    }),
  ),
  /** Answer to a face.picture without personId. failed means the device has to look for itself. */
  envelope(
    "face.seen",
    z.object({ ref: z.number().int().min(0), failed: z.boolean().optional(), faces: z.array(seenFace).max(MAX_FACES_PER_PICTURE) }),
  ),
  /**
   * The building as outlines, for the screen of the device: no pictures, so it fits a frame. Sent after
   * session.ready and drawn with the position the device already knows (decision 0018 of the device).
   * Lengths in metres, x to the right and y upwards from the bottom left of each level.
   */
  envelope(
    "map.plan",
    z.object({
      version: z.number().int(),
      levels: z.array(z.object({
        id: z.string().min(1).max(16),
        name: z.string().max(64),
        order: z.number().int(),
        width: z.number().positive().max(1_000),
        height: z.number().positive().max(1_000),
      })).max(MAX_PLAN_LEVELS),
      places: z.array(z.object({
        id: z.string().min(1).max(64),
        name: z.string().max(64),
        kind: z.string().max(16),
        levelId: z.string().min(1).max(16),
        polygon: z.array(z.tuple([z.number(), z.number()])).min(3).max(MAX_PLAN_VERTICES),
      })).max(MAX_PLAN_PLACES),
      dock: z.object({ levelId: z.string().max(16), x: z.number(), y: z.number() }).optional(),
    }),
  ),
  /**
   * The emergency of the server: none, the AI network is isolated, or everything is locked down. Sent after
   * session.ready and whenever it changes. The device shows the message and plays the alarm until none (decision 0028).
   */
  envelope(
    "emergency.state",
    z.object({ kind: z.enum(["none", "ai-shutdown", "lockdown"]), sinceMs: z.number().int().optional() }),
  ),
  /** Somebody is about to enter the code of this emergency procedure: the device warns the people near it. Nothing has happened yet. */
  envelope("emergency.notice", z.object({ kind: z.enum(["ai-shutdown", "lockdown"]) })),
  /** The answer to maintenance.verify. A valid code names the person, a refused one may say how long to wait. */
  envelope(
    "maintenance.checked",
    z.object({
      ok: z.boolean(),
      /** Who the code belongs to, with ok. */
      name: z.string().max(64).optional(),
      /** Too many wrong codes: no code is looked at for this long. */
      waitSeconds: z.number().int().min(0).optional(),
    }),
  ),
  /** What became of an ai.request, so the screen can say so. */
  envelope(
    "ai.requested",
    z.object({
      /** sent: written to the AIs that can be reached. none: no AI is set up to receive it. wait: asked too soon after the last one. */
      status: z.enum(["sent", "none", "wait"]),
      listeners: z.number().int().min(0).optional(),
      waitSeconds: z.number().int().min(0).optional(),
    }),
  ),
  /** The SIP account to register, or null to stop. The device keeps it in memory only. */
  envelope("phone.configure", z.object({ account: phoneAccount.nullable() })),
  /**
   * An operator took control from the console, or control ended. Sent before the first command of a
   * control session, and again after session.ready while someone is still in control.
   */
  envelope(
    "session.controller",
    z.object({
      active: z.boolean(),
      userName: z.string().max(64),
      role: z.enum(["viewer", "operator", "admin"]),
      /** An AI agent drives: the device shows a blinking pin instead of the override screen. */
      isAgent: z.boolean().optional(),
    }),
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
      people: peopleSpec.optional(),
      phone: phoneSpec.optional(),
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
  /** Answer to people.enrol. The photo is only sent when the person accepted. */
  envelope(
    "people.enrolment",
    z.object({
      personId,
      outcome: z.enum(["accepted", "declined", "failed"]),
      photo: facePhoto.optional(),
      message: z.string().max(200).optional(),
      /** True when the accepted text covers a card with photo, title, departments and clearances. */
      showsCard: z.boolean().optional(),
      /** The consent text that was accepted says that fixed cameras recognise the person too. */
      coversCameras: z.boolean().optional(),
    }),
  ),
  /**
   * A camera picture for the server to recognise, in parts, only when people.sync said it does. With
   * personId it is a picture of someone who is being enrolled and just accepted, which is not answered.
   */
  envelope(
    "face.picture",
    z.object({
      ref: z.number().int().min(0),
      personId: personId.optional(),
      data: z.string().regex(/^[A-Za-z0-9+/]+={0,2}$/).max(MAX_FACE_PART_CHARS),
      end: z.boolean(),
      /** The picture is one of the video being sent, so a console can mark the faces on it. */
      fromVideo: z.boolean().optional(),
    }),
  ),
  /**
   * Somebody at the device typed a maintenance code to open its preferences. The code belongs to one
   * operator or admin and is shown on their profile page. Answered with maintenance.checked.
   */
  envelope("maintenance.verify", z.object({ code: z.string().regex(/^[0-9]{8}$/) })),
  /**
   * Somebody at the device asks for an AI to come and interact with them (the wake-up button). The
   * server writes it to the AIs that can receive messages and answers with ai.requested.
   */
  envelope("ai.request", z.object({ note: z.string().max(200).optional() })),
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
