/** Identifier of the protocol a device speaks, for example "buddy.v1" or "direct". */
export type ProtocolId = string;

export type DeviceStatus = "online" | "degraded" | "offline";

export interface Device {
  id: string;
  name: string;
  model: string;
  protocol: ProtocolId;
  status: DeviceStatus;
  batteryPercent: number;
  /** ISO 8601 timestamp of the last message received from the device. */
  lastSeen: string;
  /** Latest connections and disconnections, newest first. Kept in memory by the server. */
  connectionLog?: ConnectionEvent[];
  /** Who is in control of the device, absent when nobody is. */
  controller?: { username: string; displayName: string };
}

export interface ConnectionEvent {
  /** ISO 8601 timestamp. */
  at: string;
  isConnected: boolean;
}

/** A display the console can put pictures on. */
export interface ScreenSpec {
  /** Largest JPEG the device accepts. */
  maxImageBytes: number;
  /** Largest animated GIF the device plays. Absent when it only shows still pictures. */
  maxAnimationBytes?: number;
}

/** A device with a microphone and speaker: raw PCM, 16 bit little endian, mono. */
export interface AudioSpec {
  sampleRate: 16000;
  /** Longest sound clip the device plays. */
  maxClipSeconds: number;
  /** True when the device plays spoken announcements of the server. */
  announcements?: boolean;
}

/** Overrides of other systems that an operator, or such a system, can have announced. */
export type AnnouncementKind = "door_override" | "lockdown" | "system_override" | "security_alert";

export interface AnnouncementRequest {
  kind: AnnouncementKind;
  /** What it concerns, for example a door name. Read aloud. */
  subject?: string;
  /** One device, or every connected one that announces when left out. */
  deviceId?: string;
}

/** A clip of the shared soundboard. */
export interface Sound {
  id: string;
  name: string;
  durationMs: number;
  createdBy: string;
  createdAt: string;
}

export interface SoundUpload {
  name: string;
  /** PCM as in AudioSpec, base64. */
  data: string;
}

/** A label on an enrolled person. It grants no right in the console. */
export type PersonRole = "admin" | "operator" | "normal";

/** Someone who consented, or is being asked, to be recognised by devices. */
export interface Person {
  id: string;
  name: string;
  role: PersonRole;
  /** pending until the person accepted on a device. */
  status: "pending" | "enrolled";
  createdBy: string;
  createdAt: string;
  consentedAt?: string;
  /** Everything about the person is deleted at this time. */
  expiresAt?: string;
  /** Devices that learned the face. */
  deviceIds: string[];
  /** JPEG, base64. */
  photo?: string;
  /** Set when the server recognises faces: whether it has signatures of this person. */
  hasServerFace?: boolean;
}

export interface PersonRequest {
  name: string;
  role: PersonRole;
  /** The device the person stands in front of. */
  deviceId: string;
}

/** SIP account of a device, as the console reads it back. The password is write only. */
export interface PhoneSettings {
  server: string;
  port: number;
  username: string;
  answerAfterSeconds: number;
}

export interface PhoneSettingsRequest extends PhoneSettings {
  /** Left out to keep the stored password. */
  password?: string;
}

export interface ScreenImageRequest {
  /** A JPEG, base64. */
  data: string;
}

export type ParamValue = number | string | boolean;

export type ParamType = "number" | "string" | "boolean" | "enum";

export interface ParamSpec {
  name: string;
  type: ParamType;
  required: boolean;
  description: string;
  min?: number;
  max?: number;
  /** Allowed values when type is "enum". */
  options?: string[];
}

/**
 * "order" actions are queued, acknowledged and tracked until they finish
 * (speak, set a mood). "direct" actions are live control (drive, turn head)
 * meant to be sent repeatedly over the WebSocket. They are validated and applied
 * but never recorded: no command.update is emitted and they are absent from the command list.
 */
export type ActionMode = "order" | "direct";

export interface ActionSpec {
  name: string;
  label: string;
  description: string;
  mode: ActionMode;
  params: ParamSpec[];
}

/** Camera a device can stream over the encrypted link, as JPEG pictures or an H.264 stream. */
export interface VideoSpec {
  codec: "jpeg" | "h264";
  width: number;
  height: number;
  maxFps: number;
}

export interface Capabilities {
  deviceId: string;
  protocol: ProtocolId;
  actions: ActionSpec[];
  /** Present when the device has a camera. */
  video?: VideoSpec;
  /** Present when the device can show pictures. */
  screen?: ScreenSpec;
  /** Present when the device can hear and play sound. */
  audio?: AudioSpec;
  /** Present when the device can enrol and recognise people. */
  people?: { maxPeople: number };
  /** Present when the device can be called over SIP. Its state is in the telemetry metric "phone". */
  phone?: { transport: "udp" };
}

export interface ProtocolInfo {
  id: ProtocolId;
  name: string;
  description: string;
}

export interface CommandRequest {
  action: string;
  params: Record<string, ParamValue>;
}

export type CommandStatus = "accepted" | "running" | "succeeded" | "failed" | "rejected";

export interface CommandRecord {
  id: string;
  deviceId: string;
  action: string;
  params: Record<string, ParamValue>;
  status: CommandStatus;
  /** Human readable detail, set on failure or rejection. */
  message?: string;
  createdAt: string;
  updatedAt: string;
}

export interface TelemetrySample {
  deviceId: string;
  at: string;
  batteryPercent: number;
  /** Free form readings, for example { "mood": "happy", "headYawDeg": 12 }. */
  metrics: Record<string, number | string>;
}

export interface ApiError {
  code:
    | "unauthorized"
    | "forbidden"
    | "not_found"
    | "invalid_command"
    | "device_offline"
    | "invalid_credentials"
    | "password_change_required"
    | "rate_limited"
    | "auth_unavailable"
    | "internal_error";
  message: string;
}

/** Messages sent by the console to the server. */
export type ClientMessage =
  | { type: "auth"; token: string }
  | { type: "subscribe"; deviceIds: string[] }
  | { type: "command"; requestId: string; deviceId: string; command: CommandRequest }
  /** Start receiving video.frame for a device. The device only streams while someone watches. */
  | { type: "video.watch"; deviceId: string }
  | { type: "video.unwatch"; deviceId: string }
  /** A piece of the operator's speech, base64 PCM. Takes control of the device. */
  | { type: "audio.talk"; deviceId: string; data: string };

/** Messages sent by the server to the console. */
export type ServerMessage =
  | { type: "auth.ok" }
  | { type: "error"; error: ApiError; requestId?: string }
  | { type: "device.status"; device: Device }
  | { type: "telemetry"; sample: TelemetrySample }
  | { type: "command.update"; requestId?: string; command: CommandRecord }
  /**
   * One whole picture, base64: a JPEG, or an H.264 Annex B access unit. key is only present for
   * H.264. Pictures are dropped, never queued, when the console is slow, and an H.264 stream then
   * resumes at a key picture.
   */
  | { type: "video.frame"; deviceId: string; at: string; data: string; key?: boolean }
  /** What the microphone of a watched device hears, base64 PCM. Dropped when the console is slow. */
  | { type: "audio.frame"; deviceId: string; data: string }
  /** How an enrolment ended, for operators and admins subscribed to the device. */
  | { type: "people.update"; deviceId: string; personId: string; outcome: "accepted" | "declined" | "failed"; message?: string };

/** viewer reads, operator also sends commands, admin also manages enrollment and sees server settings. */
export type Role = "viewer" | "operator" | "admin";

export type AuthProviderId = "local" | "ldap" | "entra";

export interface AuthProvider {
  id: AuthProviderId;
  /** Label for the login screen, for example "Corporate directory". */
  name: string;
}

export interface SessionUser {
  username: string;
  displayName: string;
  role: Role;
  provider: AuthProviderId;
}

export interface LoginResponse {
  /** Bearer token for REST and for the WebSocket auth message. */
  token: string;
  expiresAt: string;
  user: SessionUser;
}

export type EnrollmentStatus = "pending" | "active" | "denied" | "revoked" | "expired" | "unknown";

export type DirectoryProviderId = Exclude<AuthProviderId, "local">;

export interface GroupGrantRequest {
  provider: DirectoryProviderId;
  /** Entra: group object id. LDAP: group name (CN) or full DN. */
  group: string;
  role: Role;
  /** Human readable name, useful when the group is an object id. */
  label?: string;
}

/** A directory group allowed to sign in, and the role it gives its members. */
export interface GroupGrant extends GroupGrantRequest {
  id: string;
}

/** What an admin sees when a device asks to join. Compare the fingerprint with the one the device shows. */
export interface EnrollmentRequest {
  deviceId: string;
  name: string;
  model: string;
  /** SHA-256 of the device public key, lowercase hex. */
  fingerprint: string;
  status: EnrollmentStatus;
  requestedAt: string;
}
