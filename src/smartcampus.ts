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
}

export type CampusScreenKind = "canvas" | "text" | "emergency";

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
  title?: string;
  lines?: string[];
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
