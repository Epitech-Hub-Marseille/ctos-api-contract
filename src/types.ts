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
  controller?: { username: string; displayName: string; /** An AI agent: shown as a pin, not as a takeover. */ isAgent?: boolean };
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

/** Where something is kept: a web address, a share or a cabinet. Only http and https are opened as links. */
export interface ResourceLink {
  label: string;
  url: string;
}

/** A page of documentation, plain text. */
export interface DocumentPage {
  title: string;
  body: string;
}

/** One extra line on a profile, for example { label: "Badge", value: "A-1042" }. */
export interface PersonDetail {
  label: string;
  value: string;
}

/** What an admin writes about a person. */
export interface PersonProfile {
  name: string;
  /** Ties the profile to the account that signs in with this address. Unique. */
  email: string;
  /** A label. Replaced by the role of the linked account when there is one. */
  role: PersonRole;
  title?: string;
  phone?: string;
  /** Id of the profile of who they report to. */
  managerId?: string;
  /** Calendar dates, "2026-09-01". */
  startDate?: string;
  endDate?: string;
  /** Written by admins. The person can read it. */
  notes?: string;
  links: ResourceLink[];
  /** Ids of department units. Two departments may share a name on different sites. */
  departmentIds: string[];
  projects: string[];
  /** Systems the person is tied to, free names. */
  systems: string[];
  details: PersonDetail[];
}

/** What ctOS learned about this address the last time it signed in. */
export interface LinkedAccount {
  provider: AuthProviderId;
  username: string;
  role: Role;
  /** Labels of the authorized groups the account belongs to. */
  groups: string[];
  lastSeenAt: string;
}

/** A ctZNOS profile, with or without a face devices recognise. */
export interface Person extends Omit<PersonProfile, "email"> {
  id: string;
  /** The names of departmentIds, with the site added when the name alone is ambiguous. */
  departments: string[];
  managerName?: string;
  /** Intersite first, then the sites where it is higher. Absent without any. */
  clearances?: PersonClearance[];
  /** True when the linked account is a ctOS admin, who sees everything. */
  isAdminAccount?: boolean;
  /** Set when the reader may not know who this is: only the id and departmentIds are then real. */
  restricted?: boolean;
  /** Missing on profiles made before an address was required. */
  email?: string;
  /** profile: no face is held. pending: a device is asking for consent. enrolled: the face is learned. */
  status: "profile" | "pending" | "enrolled";
  createdBy: string;
  createdAt: string;
  /** The person allowed that devices which know their face show their card. Only they can set it. */
  showsCardOnRobots?: boolean;
  /** Whether fixed cameras may recognise the person, missing when they never said (decision 0023). Only they can set it. */
  coversCameras?: boolean;
  /** When the device was last asked to collect consent. */
  askedAt?: string;
  consentedAt?: string;
  /** The face and everything taken with it are deleted at this time. */
  expiresAt?: string;
  /** Devices that learned the face. */
  deviceIds: string[];
  /** JPEG, base64. Taken when the person accepted on a device. Held only while they consent. Shown only as the default of displayPhoto. */
  photo?: string;
  /** JPEG, base64. The picture the person chose to be shown by, on cards and in lists. Independent of the face, which only stands in for it when it is missing. */
  displayPhoto?: string;
  /** Set when the server recognises faces: whether it has signatures of this person. */
  hasServerFace?: boolean;
  account?: LinkedAccount;
}

export type PersonRequest = PersonProfile;

/**
 * recognition: the person asks for face recognition. deletion: the person asks for their profile to be
 * deleted, or an admin deleted it. face_removed: the person withdrew their face themselves.
 */
export type ProfileRequestKind = "recognition" | "deletion" | "face_removed";

/** open waits for an admin. The others are history. */
export type ProfileRequestStatus = "open" | "done" | "declined" | "cancelled";

/** One line of the record of what people asked about their profile, kept after the profile is gone. */
export interface ProfileRequest {
  id: string;
  kind: ProfileRequestKind;
  status: ProfileRequestStatus;
  personId: string;
  personName: string;
  /** An admin's account name, or "themselves". */
  requestedBy: string;
  requestedAt: string;
  handledBy?: string;
  handledAt?: string;
}

/** The two emergencies of the server, or none (decision 0028). */
export type EmergencyKind = "ai-shutdown" | "lockdown";
export interface EmergencyState {
  kind: EmergencyKind | "none";
  /** ISO 8601, when it began. */
  since?: string;
  /** Who started it. */
  by?: string;
}

/** The Security Execution Key of an admin: the code that starts or ends an emergency (decision 0028). */
export interface SecurityKey {
  /** Twelve digits. Secret. */
  key: string;
  issuedAt: string;
}

/** The code an operator or admin types on a robot to open its preferences (decision 0027). */
export interface MaintenanceCode {
  /** Eight digits. Secret: it identifies the person to every robot. */
  code: string;
  issuedAt: string;
}

/** What a signed-in user sees about themselves. */
export interface MyProfile {
  /** Null when no profile has their address. */
  profile: Person | null;
  /** Newest first. */
  requests: ProfileRequest[];
}

/** Regions hold sites (or branches), sites hold departments. Projects stand on their own. */
export type OrgUnitKind = "region" | "site" | "department" | "project";

export interface OrgUnit {
  id: string;
  kind: OrgUnitKind;
  /** Unique among units of the same kind, a department only within its site. Projects are tied to profiles by name. */
  name: string;
  /** The region of a site, or the site of a department. */
  parentId?: string;
  description?: string;
  /** Location and contact of a site. */
  address?: string;
  city?: string;
  postalCode?: string;
  country?: string;
  latitude?: number;
  longitude?: number;
  phone?: string;
  email?: string;
  openingHours?: string;
  links?: ResourceLink[];
  documents?: DocumentPage[];
  /**
   * Clearance needed to see inside it, at most one level of each kind. Without any, the unit takes
   * what the one above asks for (see requirementOf).
   * requiredLevelMatch says whether one of them or all of them are needed. Admins always can.
   */
  requiredLevelIds?: string[];
  /** Absent means "any". */
  requiredLevelMatch?: ClearanceMatch;
  /** Opens this unit and those below it although a unit above asks for clearance. */
  isOpenToAll?: boolean;
  /** Set when the reader lacks it: only kind and parent are then given, and the name is RESTRICTED_NAME. */
  restricted?: boolean;
}

/** Stands for the name of anything the reader's clearance does not open. */
export const RESTRICTED_NAME = "Restricted";

/** "any": one of the required levels is enough. "all": each of them is needed. */
export type ClearanceMatch = "any" | "all";

export type OrgUnitRequest = Omit<OrgUnit, "id" | "restricted">;

export type AssetKind =
  | "rack" | "server" | "switch" | "router" | "firewall" | "access_point" | "patch_panel" | "ups"
  | "workstation" | "camera" | "door" | "robot" | "other";

/**
 * One piece of equipment of a site. The same entry shows on a building plan (planId, x, y), in a server
 * rack (rackId, unit, units) and on the network map (netX, netY).
 */
export interface Asset {
  id: string;
  kind: AssetKind;
  name: string;
  /** IP or host name. */
  address?: string;
  notes?: string;
  /** Product name, for example "Switch Pro 24 PoE". */
  model?: string;
  ports?: Port[];
  /** The ctOS device it is, to show its live state. */
  deviceId?: string;
  planId?: string;
  /** Place on the plan, as shares of its width and height. */
  x?: number;
  y?: number;
  rackId?: string;
  /** Lowest rack unit it occupies, counted from 1 at the bottom. */
  unit?: number;
  /** Height in rack units. For a rack, how many it has. */
  units?: number;
  netX?: number;
  netY?: number;
}

export type LinkMedium = "copper" | "fiber" | "dac" | "wireless" | "console" | "proprietary";

export type PortType =
  | "console" | "ethernet" | "fast_ethernet" | "gbe" | "gbe_2_5" | "gbe_5" | "gbe_10"
  | "sfp" | "sfp_plus" | "sfp28" | "qsfp_plus" | "qsfp28" | "usb" | "proprietary";

export interface Port {
  id: string;
  /** Designation, for example "GigabitEthernet0/1". */
  name: string;
  type: PortType;
  /** For example "WAN", a VLAN or what is behind it. */
  role?: string;
}

export interface AssetLink {
  id: string;
  from: string;
  to: string;
  medium: LinkMedium;
  /** Which port of each end, when the equipment has ports recorded. A port takes one connection. */
  fromPort?: string;
  toPort?: string;
  /** For example a VLAN. */
  label?: string;
}

/** A rectangle drawn on a plan, as shares of its width and height. */
export interface PlanZone {
  id: string;
  planId: string;
  name: string;
  line: "dashed" | "dotted";
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface SiteInfrastructure {
  siteId: string;
  /** Grows with every save. A save made from an older one is refused. */
  version: number;
  assets: Asset[];
  links: AssetLink[];
  zones: PlanZone[];
}

export interface FloorPlan {
  id: string;
  siteId: string;
  name: string;
  hasImage: boolean;
}

export interface FloorPlanRequest {
  name: string;
  /** A PNG or JPEG, base64. Without it the plan is an empty grid. */
  image?: string;
}

/** An independent scale, for example "General" or "Hub". A person may hold a level in each. */
export interface ClearanceKind {
  id: string;
  name: string;
}

/** One step of the scale of a kind. A higher rank also gives what every lower one of that kind gives. */
export interface ClearanceLevel {
  id: string;
  kindId: string;
  /** Short mark, for example "C", "3" or "NS". */
  code: string;
  name: string;
  /** "#rrggbb" */
  color: string;
  rank: number;
}

export type ClearanceLevelRequest = Omit<ClearanceLevel, "id">;

/** Who a level is given to. role is a ctOS group, site means the people of its departments. */
/** api_key: an AI with a key of the control shell, which has no profile of its own (decision 0020). */
export type ClearanceSubject = "role" | "site" | "department" | "person" | "api_key";

export interface ClearanceGrant {
  id: string;
  levelId: string;
  subject: ClearanceSubject;
  /** "viewer" or "operator" for a role, otherwise the id of the site, department, person or API key. Admins need no grant. */
  subjectId: string;
  /** Where it counts: one site, or every site (intersite) when left out. */
  siteId?: string;
}

export type ClearanceGrantRequest = Omit<ClearanceGrant, "id">;

/** A ready made kind with its levels. */
export interface ClearancePreset {
  id: string;
  name: string;
  levels: Omit<ClearanceLevelRequest, "kindId">[];
}

export interface ClearanceScheme {
  kinds: ClearanceKind[];
  levels: ClearanceLevel[];
  grants: ClearanceGrant[];
  presets: ClearancePreset[];
}

/** What a person is cleared to, somewhere. */
export interface PersonClearance {
  /** Name of the kind. */
  kind: string;
  /** Absent for intersite. */
  site?: string;
  code: string;
  name: string;
  color: string;
  rank: number;
}

export type AlertSeverity = "info" | "warning" | "critical";

/** robot: a device did or lost something. override: someone took over a system. people: about enrolled persons. */
export type AlertCategory = "robot" | "override" | "people";

export interface Alert {
  id: string;
  at: string;
  severity: AlertSeverity;
  category: AlertCategory;
  text: string;
  deviceId?: string;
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
    | "lockdown"
    | "ai_isolated"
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
  /** Who the server recognised in the last picture of a device. For operators and admins subscribed to it. */
  | {
      type: "people.seen";
      deviceId: string;
      at: string;
      personIds: string[];
      unknown: number;
      /** Where the faces are in the video, as left, top, right, bottom shares. Only for pictures taken from it. */
      faces?: { box: [number, number, number, number]; personId?: string }[];
    }
  /** The organisation, a plan or the infrastructure of a site changed. For operators and admins. */
  | { type: "znos.changed"; siteId?: string }
  /** Something worth a look, as it happens. Alerts about people are not sent to viewers. */
  | { type: "alert"; alert: Alert }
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
  /** Ties the user to the ctZNOS profile with this address. Absent for accounts that have none. */
  email?: string;
  displayName: string;
  role: Role;
  provider: AuthProviderId;
  /** Set when the user is an API key, so clearance can be granted to that key alone. */
  apiKeyId?: string;
}

export interface LoginResponse {
  /** Bearer token for REST and for the WebSocket auth message. */
  token: string;
  expiresAt: string;
  user: SessionUser;
}

/** What an API key may do. Each scope opens one kind of call, nothing else is open to a key. */
export const API_SCOPES = [
  "devices:read",
  "devices:command",
  "devices:announce",
  "devices:screen",
  "sounds:read",
  "sounds:play",
  "people:read",
  "alerts:read",
  "ai:shell",
  "doors:override",
  "devices:listen",
  "ai:messages",
  "map:read",
  "map:navigate",
  /** Open ctOS screens on the devices of the campus and draw on them (decision 0030). */
  "campus:screens",
] as const;

export type ApiScope = (typeof API_SCOPES)[number];

/** Begins every key, so a leaked one is easy to spot and to search for in code. */
export const API_KEY_PREFIX = "ctos_";

/** A key for programs that are not a signed-in person: scripts, and AI models through MCP. Never holds the secret. */
export interface ApiKey {
  id: string;
  name: string;
  /** The first characters of the secret, to tell keys apart. */
  prefix: string;
  scopes: ApiScope[];
  /** When set, the key only sees and drives these devices. */
  deviceIds?: string[];
  /** When set, devices:command only sends these actions, such as "speak". */
  actions?: string[];
  createdBy: string;
  createdAt: string;
  expiresAt: string;
  lastUsedAt?: string;
  revokedAt?: string;
}

export interface ApiKeyRequest {
  name: string;
  scopes: ApiScope[];
  deviceIds?: string[];
  actions?: string[];
  /** A key always ends, at most after a year. */
  expiresInDays: number;
}

/** The answer to creating a key: the only time the secret is shown. */
export interface CreatedApiKey extends ApiKey {
  secret: string;
}

/** One AI as the admins see it: a key with the scope ai:shell, and what it has open now. */
export interface AiSessionSummary {
  /** The id of the key, and so of the AI. */
  id: string;
  name: string;
  createdBy: string;
  /** Acted in the last two minutes. */
  isOnline: boolean;
  lastActivityAt?: string;
  openedDevices: Array<{ id: string; name: string }>;
  /** Ids of the devices whose camera it watches. */
  cameras: string[];
  /** The last line it typed in the shell. */
  lastCommand?: string;
  /** Lines of communication kept. */
  lines: number;
  expiresAt: string;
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

/** A network camera an admin adds by hand. It becomes a device with the protocol "rtsp" (decision 0021). */
export interface RtspCameraRequest {
  name: string;
  /** rtsp:// or rtsps:// address of the stream, without credentials in it. */
  url: string;
  username?: string;
  password?: string;
  /** ONVIF device service of the camera, such as http://10.0.0.5/onvif/device_service. Only with it can the camera be turned. */
  onvifUrl?: string;
}

export type DoorState = "locked" | "open";

/** A pseudo door: it holds a state and who may change it, no hardware is behind it (decision 0022). */
export interface Door {
  id: string;
  name: string;
  /** Site the door stands in. Its required levels apply when the door names none. */
  siteId?: string;
  /** Clearance needed to open or lock it, any of these. */
  requiredLevelIds?: string[];
  /** Camera that looks at the door. */
  cameraDeviceId?: string;
  state: DoorState;
  changedBy?: string;
  changedAt?: string;
}

export type DoorRequest = Pick<Door, "name" | "siteId" | "requiredLevelIds" | "cameraDeviceId">;

/** Something said near a device, as the server heard it (decision 0023). */
export interface TranscriptLine {
  /** Rises with every line, to ask only for what is new. */
  seq: number;
  deviceId: string;
  /** When the words ended, ISO 8601. */
  at: string;
  text: string;
}

/** An AI people can write to: a key with the scopes ai:shell and ai:messages. Its id is the id of the key. */
export interface Assistant {
  id: string;
  name: string;
}

/** One line of text between a signed-in person and an AI (decision 0024). The person is named on both directions. */
export interface AssistantMessage {
  seq: number;
  at: string;
  direction: "to_assistant" | "from_assistant";
  username: string;
  displayName: string;
  role: Role;
  text: string;
}
