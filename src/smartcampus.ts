/**
 * The link to SmartCampus (decision 0030): the buildings, rooms and devices of the campus as ctOS sees them, and what ctOS
 * may ask them to do. Lengths of text are the ones SmartCampus accepts.
 */

export const CAMPUS_EMERGENCY_KINDS = ["fire", "biohazard", "nuclear", "bomb", "seismic", "power"] as const;
export type CampusEmergencyKind = (typeof CAMPUS_EMERGENCY_KINDS)[number];

export type CampusDeviceType = "door" | "display" | "access";

export interface CampusStatus {
  /** A link is set, in the environment of the server or from the console. */
  configured: boolean;
  /** Where the link comes from: the environment cannot be changed from the console. */
  source?: "environment" | "console";
  connected: boolean;
  url?: string;
  lastSyncAt?: string;
  /** What went wrong with the last read, when it did. */
  error?: string;
  /** The link may start and end SmartCampus emergencies. */
  mayStartEmergencies: boolean;
}

/** What an admin gives the console to link ctOS to a campus. */
export interface CampusLinkRequest {
  url: string;
  token: string;
}

/** How loud the alarms of ctOS (the lockdown and the AI isolation) are on each kind of device of the campus, 0 to 100. */
export type CampusAlarmVolumes = Record<string, number>;

export interface CampusBuilding {
  id: string;
  code: string;
  name: string;
  address: string;
  /** The ctOS site it is part of, when somebody tied it to one. */
  siteId?: string;
  /** The ctOS departments that use it. */
  departmentIds: string[];
}

export interface CampusRoom {
  id: string;
  buildingId: string;
  code: string;
  name: string;
  floor: number;
  type: string;
  status: string;
}

export interface CampusScreenInfo {
  screenId: string;
  tab: string;
  kind: CampusScreenKind;
}

export interface CampusDevice {
  /** The place of the map of ctOS where this device was marked. */
  placeId?: string;
  /** Always starts with "sc:", so it cannot be taken for a ctOS device. */
  id: string;
  /** The id SmartCampus knows it by. */
  campusId: string;
  type: CampusDeviceType;
  typeLabel: string;
  name: string;
  /** Door units: showing the room, or controlling access to it. */
  mode: string;
  roomId?: string;
  buildingId?: string;
  groups: string[];
  online: boolean;
  lastSeenAt?: string;
  canShowScreens: boolean;
  screen?: CampusScreenInfo;
  /** A SmartCampus emergency is on this device. */
  emergency: boolean;
  /** What the device reports of itself, as SmartCampus keeps it. */
  telemetry: Record<string, unknown>;
}

export interface CampusEmergency {
  id: string;
  kind: CampusEmergencyKind;
  title: string;
  testMode: boolean;
  startedBy: string;
  startedAt: string;
  deviceCount: number;
}

export interface CampusRoomStatus {
  key: string;
  label: string;
}

export interface CampusSnapshot {
  status: CampusStatus;
  buildings: CampusBuilding[];
  rooms: CampusRoom[];
  roomStatuses: CampusRoomStatus[];
  devices: CampusDevice[];
  emergencies: CampusEmergency[];
  /** For each kind of device on the campus: how loud the alarms of ctOS are on it. */
  alarmVolumes: CampusAlarmVolumes;
}

export type CampusScreenKind = "canvas" | "text" | "emergency" | "image" | "video" | "live" | "navigation";

/** Who or what a pop-up shows, in its upper left corner. */
export interface CampusScreenHeader {
  name: string;
  info?: string;
  /** Where it is on the map of ctOS, when somebody marked it. */
  location?: string;
}

/** A picture or video SmartCampus holds for a screen. */
export interface CampusScreenMedia {
  assetId: string;
  sha256: string;
  size: number;
  mime: string;
}

/** What a campus screen is fed with. A robot or a camera is a device of ctOS; a screen share comes from the console of the person. */
export type CastSource =
  | { kind: "device"; deviceId: string }
  | { kind: "screenshare" }
  | { kind: "media"; media: CampusScreenMedia; type: "image" | "video" };

/** How the pictures of a live cast travel. WebRTC needs a route for UDP to the screen, so frames are the one that always works. */
export type CastTransport = "frames" | "webrtc";

export interface CastRequest {
  source: CastSource;
  /** Ids of campus devices ("sc:..."). */
  targets: string[];
  /** The tab. Defaults to the name of the source. */
  title?: string;
  transport?: CastTransport;
  /** Fill the whole of each screen instead of the boxed panel. */
  fullscreen?: boolean;
  expiresInSeconds?: number;
}

export interface CastInfo {
  id: string;
  source: CastSource;
  title: string;
  by: string;
  targets: string[];
  transport: CastTransport;
  startedAt: string;
  /** Pictures sent to the screens in the last second. */
  fps: number;
  /** How each screen is fed: "video" is real video over the direct link, "webrtc" is pictures over the direct link, "connecting" is one being made, "frames" is the always-working path. */
  links: Record<string, "video" | "webrtc" | "connecting" | "frames">;
}

/** A campus screen the person may not cast to, and why. */
export interface CastRefusal {
  deviceId: string;
  reason: string;
}

/** Where a campus screen is on the map of ctOS, so a note can start from there and a pop-up can say where it is. */
export interface CampusPlacement {
  deviceId: string;
  placeId: string | null;
}

/** A route on the map, drawn on the screens: from where each one stands to a place. */
export interface NavigationNoteRequest {
  /** The place to go to, by id or by name. */
  destination: string;
  targets: string[];
  expiresInSeconds?: number;
}

/** One line drawn by an AI. Points are shares of the width and the height of the drawing area, 0 to 1. */
export interface CampusStroke {
  color: string;
  width: number;
  points: Array<[number, number]>;
}

export interface CampusScreenRequest {
  /** The name of the tab, shown at the top right of the screen. */
  tab: string;
  kind: CampusScreenKind;
  /** The alarm the device sounds, one of its own loops, for as long as the screen is open. */
  alarm?: "notice" | "shutdown" | "lockdown";
  /** How loud that alarm is, 0 to 100. ctOS fills it from the volume of the kind of device. */
  alarmVolume?: number;
  title?: string;
  lines?: string[];
  header?: CampusScreenHeader;
  media?: CampusScreenMedia;
  /** Fill the whole screen instead of the boxed panel. */
  fullscreen?: boolean;
  expiresInSeconds?: number;
}

/** Something ctOS says on every screen and speaker of the campus, with the chime of its priority. */
export interface CampusAnnouncementRequest {
  title?: string;
  text: string;
  priority?: "info" | "important" | "urgent";
  /** The announcement spoken, a WAV file in base64, with the chime of ctOS in front. */
  audio?: string;
  expiresInSeconds?: number;
}

export interface CampusDrawRequest {
  strokes: CampusStroke[];
  clear?: boolean;
}

export interface CampusRestartRequest {
  /** "app" restarts the program of the device, "system" the machine where it can. */
  mode: "app" | "system";
}

export interface CampusEmergencyRequest {
  kind: CampusEmergencyKind;
  /** The Security Execution Key of the admin. */
  key: string;
  instructions?: string;
  testMode?: boolean;
}

export interface CampusEmergencyLiftRequest {
  key: string;
  message?: string;
}

export interface CampusBuildingTie {
  siteId?: string;
  departmentIds: string[];
}
