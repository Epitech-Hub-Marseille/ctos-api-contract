import type { ActionSpec, Capabilities, Device, ProtocolInfo } from "../src/index.js";

export const protocols: ProtocolInfo[] = [
  { id: "buddy.v1", name: "Buddy", description: "Blue Frog Robotics Buddy companion robot orders" },
  { id: "direct", name: "Direct", description: "Raw actuator control, no protocol layer" },
];

const buddyActions: ActionSpec[] = [
  {
    name: "speak",
    label: "Speak",
    description: "Say a sentence out loud",
    mode: "order",
    params: [{ name: "text", type: "string", required: true, description: "Sentence to say" }],
  },
  {
    name: "set_mood",
    label: "Set mood",
    description: "Change the facial expression",
    mode: "order",
    params: [
      {
        name: "mood",
        type: "enum",
        required: true,
        description: "Target mood",
        options: ["happy", "sad", "surprised", "sleepy", "angry"],
      },
    ],
  },
  {
    name: "move_to",
    label: "Move to",
    description: "Go to a position relative to the current one",
    mode: "order",
    params: [
      { name: "forwardM", type: "number", required: true, description: "Meters forward", min: -5, max: 5 },
      { name: "turnDeg", type: "number", required: false, description: "Rotation in degrees", min: -180, max: 180 },
    ],
  },
  {
    name: "drive",
    label: "Drive",
    description: "Live base control, send repeatedly",
    mode: "direct",
    params: [
      { name: "linear", type: "number", required: true, description: "Speed in m/s", min: -0.5, max: 0.5 },
      { name: "angular", type: "number", required: true, description: "Turn rate in rad/s", min: -1, max: 1 },
    ],
  },
  {
    name: "head",
    label: "Head",
    description: "Live head control",
    mode: "direct",
    params: [
      { name: "yawDeg", type: "number", required: true, description: "Left/right", min: -90, max: 90 },
      { name: "pitchDeg", type: "number", required: true, description: "Up/down", min: -20, max: 20 },
    ],
  },
];

const roverActions: ActionSpec[] = [
  {
    name: "drive",
    label: "Drive",
    description: "Live wheel control",
    mode: "direct",
    params: [
      { name: "linear", type: "number", required: true, description: "Speed in m/s", min: -2, max: 2 },
      { name: "angular", type: "number", required: true, description: "Turn rate in rad/s", min: -2, max: 2 },
    ],
  },
  {
    name: "set_light",
    label: "Set light",
    description: "Turn the front light on or off",
    mode: "direct",
    params: [{ name: "on", type: "boolean", required: true, description: "Light state" }],
  },
];

export interface SimulatedDevice {
  device: Device;
  capabilities: Capabilities;
}

export function createSimulatedDevices(): SimulatedDevice[] {
  const now = new Date().toISOString();
  return [
    {
      device: { id: "buddy-01", name: "Buddy Lobby", model: "Buddy", protocol: "buddy.v1", status: "online", batteryPercent: 82, lastSeen: now },
      capabilities: { deviceId: "buddy-01", protocol: "buddy.v1", actions: buddyActions },
    },
    {
      device: { id: "buddy-02", name: "Buddy Lab", model: "Buddy", protocol: "buddy.v1", status: "degraded", batteryPercent: 17, lastSeen: now },
      capabilities: { deviceId: "buddy-02", protocol: "buddy.v1", actions: buddyActions },
    },
    {
      device: { id: "rover-01", name: "Rover Yard", model: "Generic rover", protocol: "direct", status: "online", batteryPercent: 64, lastSeen: now },
      capabilities: { deviceId: "rover-01", protocol: "direct", actions: roverActions },
    },
    {
      device: { id: "rover-02", name: "Rover Dock", model: "Generic rover", protocol: "direct", status: "offline", batteryPercent: 0, lastSeen: now },
      capabilities: { deviceId: "rover-02", protocol: "direct", actions: roverActions },
    },
  ];
}
