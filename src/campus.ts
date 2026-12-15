/**
 * The digital twin of a building and what is done with it (decision 0025): a map with levels, places,
 * a graph of ways between them, doors and lifts, and the robots that move on it. Lengths are metres.
 * On every level x grows to the right and y upwards, the origin is the bottom left of its plan picture.
 * Headings are degrees, 0 along +x and positive counter-clockwise, as for a turn of the robot.
 */

export type PlaceKind =
  | "room" | "circulation" | "lift" | "stairs" | "entrance" | "toilets" | "technical" | "outdoor" | "station";

export interface MapLevel {
  id: string;
  name: string;
  /** Floors are ordered by this, the ground floor is 0. */
  order: number;
  /** Plan picture of the level, an address the console can load. */
  image?: string;
  bounds: { minX: number; minY: number; maxX: number; maxY: number };
}

/** Somewhere the robot can be sent to. */
export interface MapPlace {
  id: string;
  name: string;
  /** Other names a person or an AI may say for it. */
  aliases?: string[];
  kind: PlaceKind;
  levelId: string;
  /** Outline, in metres. */
  polygon: Array<[number, number]>;
  /** The graph node the robot drives to when sent here. */
  nodeId: string;
  areaM2?: number;
  /** The outline was drawn from the area and the label on the plan, not measured. */
  approximate?: boolean;
  /** The robot is only sent here when the person sending it says so on purpose. */
  restricted?: boolean;
}

export interface MapNode {
  id: string;
  levelId: string;
  x: number;
  y: number;
}

/** A way between two nodes on one level. With a doorId it goes through that door. */
export interface MapEdge {
  a: string;
  b: string;
  doorId?: string;
}

/**
 * - open: an opening or a door that stays open, the robot drives through.
 * - keycard: a door with a reader. The robot only passes it when autonomous is set, and then asks the door service to open it.
 * - manual: a door nobody can open for the robot, it needs a person.
 */
export type MapDoorKind = "open" | "keycard" | "manual";

export interface MapDoor {
  id: string;
  name: string;
  levelId: string;
  x: number;
  y: number;
  kind: MapDoorKind;
  /** On a keycard door: the robot may have it opened by itself. Off until somebody marks it. */
  autonomous: boolean;
  /** The door record of the server that opens it (decision 0022). Created when a door is made autonomous. */
  doorId?: string;
}

/** A lift connects the same shaft on several levels. The robot is helped into it by a person (decision 0025). */
export interface MapLift {
  id: string;
  name: string;
  stops: Array<{ levelId: string; nodeId: string }>;
}

export interface MapPose {
  levelId: string;
  x: number;
  y: number;
  headingDeg: number;
}

export interface CampusMap {
  id: string;
  name: string;
  /** Grows with every save. A save made from an older one is refused. */
  version: number;
  /** Somebody has walked the building and corrected the map. False for a map read off the plans. */
  verified: boolean;
  source?: string;
  levels: MapLevel[];
  places: MapPlace[];
  nodes: MapNode[];
  edges: MapEdge[];
  doors: MapDoor[];
  lifts: MapLift[];
  /** Where the charging station is. A robot that parks there is at this pose. */
  dock?: MapPose & { assumed?: boolean };
}

export type LocalisationSource = "dock" | "operator" | "landmark" | "dead_reckoning" | "unknown";

/** Where a robot is, as it reports it in its telemetry and as the server tracks it. */
export interface RobotPose extends MapPose {
  deviceId: string;
  /** 0 to 1. Falls with every metre driven and rises with a fix. */
  confidence: number;
  source: LocalisationSource;
  /** Place whose outline holds the position, if any. */
  placeId?: string;
  at: string;
}

/** What a mission is doing. */
export type MissionStatus =
  | "planning" | "driving" | "opening_door" | "waiting_lift" | "arrived" | "failed" | "cancelled";

export type RouteStep =
  | { kind: "drive"; levelId: string; waypoints: Array<[number, number]>; toNodeId: string }
  | { kind: "door"; doorId: string; name: string; autonomous: boolean }
  | { kind: "lift"; liftId: string; name: string; fromLevelId: string; toLevelId: string; fromNodeId: string; toNodeId: string };

export interface Route {
  fromNodeId: string;
  toNodeId: string;
  lengthM: number;
  steps: RouteStep[];
}

export interface Mission {
  id: string;
  deviceId: string;
  placeId: string;
  placeName: string;
  status: MissionStatus;
  /** Why it failed, or what it waits for. */
  message?: string;
  /** The person or the AI that sent the robot. */
  requestedBy: string;
  startedAt: string;
  updatedAt: string;
  route?: Route;
  /** Index of the step being done. */
  stepIndex?: number;
}

export interface GotoRequest {
  /** Id, name or alias of the place. */
  place: string;
}

export interface LocateRequest {
  /** A place or node to say the robot stands at, or an exact position. */
  place?: string;
  levelId?: string;
  x?: number;
  y?: number;
  headingDeg?: number;
}

export interface MapDoorUpdate {
  autonomous: boolean;
}

/** Faults that stop a map being used. An empty list means it is consistent. */
export function validateCampusMap(map: CampusMap): string[] {
  const problems: string[] = [];
  const levels = new Set(map.levels.map((level) => level.id));
  const nodes = new Map(map.nodes.map((node) => [node.id, node]));
  const doors = new Map(map.doors.map((door) => [door.id, door]));
  const unique = (kind: string, ids: string[]): void => {
    const seen = new Set<string>();
    for (const id of ids) {
      if (seen.has(id)) problems.push(`Two ${kind} are called "${id}"`);
      seen.add(id);
    }
  };
  unique("levels", map.levels.map((level) => level.id));
  unique("nodes", map.nodes.map((node) => node.id));
  unique("places", map.places.map((place) => place.id));
  unique("doors", map.doors.map((door) => door.id));
  for (const node of map.nodes) {
    if (!levels.has(node.levelId)) problems.push(`Node ${node.id} is on the unknown level ${node.levelId}`);
    if (!Number.isFinite(node.x) || !Number.isFinite(node.y)) problems.push(`Node ${node.id} has no position`);
  }
  for (const edge of map.edges) {
    const a = nodes.get(edge.a);
    const b = nodes.get(edge.b);
    if (!a || !b) problems.push(`A way joins ${edge.a} and ${edge.b}, one of them does not exist`);
    else if (a.levelId !== b.levelId) problems.push(`The way ${edge.a} to ${edge.b} changes level, only a lift may do that`);
    if (edge.doorId && !doors.has(edge.doorId)) problems.push(`The way ${edge.a} to ${edge.b} goes through the unknown door ${edge.doorId}`);
  }
  for (const door of map.doors) {
    if (!levels.has(door.levelId)) problems.push(`Door ${door.id} is on the unknown level ${door.levelId}`);
    if (door.autonomous && door.kind !== "keycard") problems.push(`Door ${door.id} is autonomous but is not a keycard door`);
  }
  for (const place of map.places) {
    if (!nodes.has(place.nodeId)) problems.push(`Place ${place.id} points at the unknown node ${place.nodeId}`);
    else if (nodes.get(place.nodeId)?.levelId !== place.levelId) problems.push(`Place ${place.id} is on another level than its node`);
  }
  for (const lift of map.lifts) {
    for (const stop of lift.stops) {
      if (nodes.get(stop.nodeId)?.levelId !== stop.levelId) problems.push(`Lift ${lift.id} stops at ${stop.nodeId}, which is not on ${stop.levelId}`);
    }
  }
  return problems;
}
