import { describe, expect, it } from "vitest";
import { ChannelError, DeviceHandshake, HandshakeError, ServerHandshake, generateIdentity, fingerprint } from "./index.js";

function setup() {
  const server = generateIdentity();
  const device = generateIdentity();
  const deviceSide = new DeviceHandshake({ deviceId: "dev-001", devicePrivateKey: device.privateKey, serverPublicKey: server.publicKey });
  const serverSide = new ServerHandshake(server.privateKey);
  return { server, device, deviceSide, serverSide };
}

describe("handshake", () => {
  it("opens_a_channel_both_sides_can_use", () => {
    const { device, deviceSide, serverSide } = setup();
    const challenge = serverSide.onHello(deviceSide.hello());
    const { auth, channel: deviceChannel } = deviceSide.onChallenge(challenge);
    const serverChannel = serverSide.onAuth(auth, device.publicKey);

    expect(serverChannel.decrypt(deviceChannel.encrypt("ping")).toString()).toBe("ping");
    expect(deviceChannel.decrypt(serverChannel.encrypt("pong")).toString()).toBe("pong");
  });

  it("device_rejects_a_server_with_another_key", () => {
    const { device, serverSide } = setup();
    const pinnedToOther = new DeviceHandshake({ deviceId: "dev-001", devicePrivateKey: device.privateKey, serverPublicKey: generateIdentity().publicKey });
    const challenge = serverSide.onHello(pinnedToOther.hello());
    expect(() => pinnedToOther.onChallenge(challenge)).toThrow(HandshakeError);
  });

  it("server_rejects_a_device_with_an_unregistered_key", () => {
    const { deviceSide, serverSide } = setup();
    const { auth } = deviceSide.onChallenge(serverSide.onHello(deviceSide.hello()));
    expect(() => serverSide.onAuth(auth, generateIdentity().publicKey)).toThrow(HandshakeError);
  });

  it("server_rejects_an_unknown_device_the_same_way", () => {
    const { deviceSide, serverSide } = setup();
    const { auth } = deviceSide.onChallenge(serverSide.onHello(deviceSide.hello()));
    expect(() => serverSide.onAuth(auth, null)).toThrow(HandshakeError);
  });

  it("rejects_an_ephemeral_key_that_is_not_on_the_curve", () => {
    const { deviceSide, serverSide } = setup();
    const hello = deviceSide.hello();
    const badPoint = Buffer.alloc(65, 1);
    badPoint[0] = 4;
    expect(() => serverSide.onHello({ ...hello, ephA: badPoint.toString("base64") })).toThrow(HandshakeError);
  });
});

describe("secure channel", () => {
  function openChannels() {
    const { device, deviceSide, serverSide } = setup();
    const { auth, channel: deviceChannel } = deviceSide.onChallenge(serverSide.onHello(deviceSide.hello()));
    return { deviceChannel, serverChannel: serverSide.onAuth(auth, device.publicKey) };
  }

  it("rejects_a_replayed_frame", () => {
    const { deviceChannel, serverChannel } = openChannels();
    const frame = deviceChannel.encrypt("once");
    serverChannel.decrypt(frame);
    expect(() => serverChannel.decrypt(frame)).toThrow(ChannelError);
  });

  it("rejects_a_tampered_frame", () => {
    const { deviceChannel, serverChannel } = openChannels();
    const frame = deviceChannel.encrypt("data");
    frame[10] ^= 0xff;
    expect(() => serverChannel.decrypt(frame)).toThrow(ChannelError);
  });

  it("rejects_a_frame_reflected_back_to_its_sender", () => {
    const { deviceChannel } = openChannels();
    expect(() => deviceChannel.decrypt(deviceChannel.encrypt("echo"))).toThrow(ChannelError);
  });
});

describe("fingerprint", () => {
  it("is_stable_for_a_key", () => {
    const { publicKey } = generateIdentity();
    expect(fingerprint(publicKey)).toBe(fingerprint(publicKey));
    expect(fingerprint(publicKey)).toMatch(/^[0-9a-f]{64}$/);
  });
});

import { parseDeviceMessage, parseServerMessage, MAX_VIDEO_FRAME_CHARS } from "./index.js";

const envelope = (type: string, payload: unknown) => JSON.stringify({ v: 1, id: "x", type, ts: 1, seq: 1, payload });

describe("video messages", () => {
  it("accepts_a_frame_and_a_start_request", () => {
    expect(parseDeviceMessage(envelope("video.frame", { data: "/9j/4AAQ" })).ok).toBe(true);
    expect(parseServerMessage(envelope("video.start", { fps: 10 })).ok).toBe(true);
  });
  it("accepts_a_part_of_an_h264_picture", () => {
    expect(parseDeviceMessage(envelope("video.frame", { data: "AAAAAWdC", key: true, end: false })).ok).toBe(true);
  });
  it("rejects_a_frame_that_is_not_base64", () => {
    expect(parseDeviceMessage(envelope("video.frame", { data: "<svg onload=alert(1)>" })).ok).toBe(false);
  });
  it("rejects_a_frame_over_the_size_limit", () => {
    expect(parseDeviceMessage(envelope("video.frame", { data: "A".repeat(MAX_VIDEO_FRAME_CHARS + 4) })).ok).toBe(false);
  });
  it("rejects_a_frame_rate_outside_1_to_30", () => {
    expect(parseServerMessage(envelope("video.start", { fps: 120 })).ok).toBe(false);
  });
});

describe("screen messages", () => {
  it("accepts_a_part_of_a_picture_and_a_request_to_remove_it", () => {
    expect(parseServerMessage(envelope("screen.image", { data: "/9j/4AAQ", end: false })).ok).toBe(true);
    expect(parseServerMessage(envelope("screen.clear", {})).ok).toBe(true);
  });
  it("rejects_a_part_that_is_not_base64", () => {
    expect(parseServerMessage(envelope("screen.image", { data: "<svg>", end: true })).ok).toBe(false);
  });
});

describe("audio messages", () => {
  it("accepts_microphone_sound_speech_clips_and_stop", () => {
    expect(parseDeviceMessage(envelope("audio.frame", { data: "AAAA" })).ok).toBe(true);
    expect(parseServerMessage(envelope("audio.talk", { data: "AAAA" })).ok).toBe(true);
    expect(parseServerMessage(envelope("audio.clip", { data: "AAAA", end: true })).ok).toBe(true);
    expect(parseServerMessage(envelope("audio.stop", {})).ok).toBe(true);
  });
});

describe("people and phone messages", () => {
  const account = { server: "pbx.local", port: 5060, username: "6001", password: "secret", answerAfterSeconds: 5 };

  it("accepts_an_enrolment_and_its_answer", () => {
    const person = { personId: "ppl-0123456789ab", name: "Camille", role: "normal" };
    expect(parseServerMessage(envelope("people.enrol", { ...person, requestedBy: "Alex" })).ok).toBe(true);
    expect(parseServerMessage(envelope("people.sync", { people: [{ ...person, expiresAt: "2027-01-01T00:00:00.000Z" }] })).ok).toBe(true);
    expect(parseDeviceMessage(envelope("people.enrolment", { personId: person.personId, outcome: "accepted", photo: "/9j/AAAA" })).ok).toBe(true);
  });

  it("refuses_a_photo_that_is_not_a_jpeg_and_an_account_that_could_forge_headers", () => {
    expect(parseDeviceMessage(envelope("people.enrolment", { personId: "ppl-0123456789ab", outcome: "accepted", photo: "iVBORw0K" })).ok).toBe(false);
    expect(parseServerMessage(envelope("phone.configure", { account })).ok).toBe(true);
    expect(parseServerMessage(envelope("phone.configure", { account: null })).ok).toBe(true);
    expect(parseServerMessage(envelope("phone.configure", { account: { ...account, username: "6001\r\nVia: x" } })).ok).toBe(false);
  });
});

describe("map and AI request messages", () => {
  const plan = {
    version: 2,
    levels: [{ id: "G", name: "Rez-de-chaussée", order: 0, width: 69.14, height: 62.09 }],
    places: [{ id: "hall", name: "Hall", kind: "room", levelId: "G", polygon: [[0, 0], [4, 0], [4, 3]] }],
    dock: { levelId: "G", x: 1, y: 1 },
  };

  it("accepts_a_plan_and_rejects_an_outline_without_area", () => {
    expect(parseServerMessage(envelope("map.plan", plan)).ok).toBe(true);
    expect(parseServerMessage(envelope("map.plan", { ...plan, places: [{ ...plan.places[0], polygon: [[0, 0], [1, 1]] }] })).ok).toBe(false);
  });
  it("accepts_a_request_for_an_ai_and_its_answer", () => {
    expect(parseDeviceMessage(envelope("ai.request", {})).ok).toBe(true);
    expect(parseDeviceMessage(envelope("ai.request", { note: "x".repeat(201) })).ok).toBe(false);
    expect(parseServerMessage(envelope("ai.requested", { status: "wait", waitSeconds: 20 })).ok).toBe(true);
    expect(parseServerMessage(envelope("ai.requested", { status: "maybe" })).ok).toBe(false);
  });
});

describe("maintenance code messages", () => {
  it("accepts_eight_digits_and_nothing_else", () => {
    expect(parseDeviceMessage(envelope("maintenance.verify", { code: "12345678" })).ok).toBe(true);
    for (const code of ["1234567", "123456789", "1234 5678", "abcdefgh", "1234567a"]) {
      expect(parseDeviceMessage(envelope("maintenance.verify", { code })).ok).toBe(false);
    }
  });
  it("accepts_the_answers", () => {
    expect(parseServerMessage(envelope("maintenance.checked", { ok: true, name: "Camille" })).ok).toBe(true);
    expect(parseServerMessage(envelope("maintenance.checked", { ok: false, waitSeconds: 300 })).ok).toBe(true);
  });
});

describe("emergency messages", () => {
  it("carries the state and the notice to a device", () => {
    for (const kind of ["none", "ai-shutdown", "lockdown"]) {
      expect(parseServerMessage(envelope("emergency.state", { kind })).ok).toBe(true);
    }
    expect(parseServerMessage(envelope("emergency.state", { kind: "fire" })).ok).toBe(false);
    expect(parseServerMessage(envelope("emergency.notice", { kind: "lockdown" })).ok).toBe(true);
    expect(parseServerMessage(envelope("emergency.notice", {})).ok).toBe(false);
  });
});
