import { createECDH, createHash, hkdfSync, randomBytes, sign, verify } from "node:crypto";
import { SecureChannel } from "./channel.js";
import { LINK_VERSION } from "./constants.js";
import { loadPrivateKey, loadPublicKey, publicKeyOf } from "./keys.js";
import type { Auth, Challenge, Hello } from "./messages.js";

/** Any handshake failure. The message is for logs only, never tell the peer why. */
export class HandshakeError extends Error {}

const SERVER_CONTEXT = Buffer.from("ctos/v1/server\0");
const DEVICE_CONTEXT = Buffer.from("ctos/v1/device\0");
const SESSION_INFO = "ctos/v1/session";

const lengthPrefixed = (bytes: Buffer) => {
  const length = Buffer.alloc(4);
  length.writeUInt32BE(bytes.length);
  return Buffer.concat([length, bytes]);
};

/** T = deviceId || nonceA || nonceS || ephA || ephS, each length prefixed so it parses one way only. */
function transcript(deviceId: string, nonceA: Buffer, nonceS: Buffer, ephA: Buffer, ephS: Buffer): Buffer {
  return Buffer.concat([Buffer.from(deviceId, "utf8"), nonceA, nonceS, ephA, ephS].map(lengthPrefixed));
}

/** Domain separated, so a device signature can never be replayed as a server signature. */
const signTranscript = (context: Buffer, T: Buffer, privateKey: string) =>
  sign("sha256", Buffer.concat([context, T]), loadPrivateKey(privateKey));

function verifyTranscript(context: Buffer, T: Buffer, signature: Buffer, publicKey: string): boolean {
  try {
    return verify("sha256", Buffer.concat([context, T]), loadPublicKey(publicKey), signature);
  } catch {
    return false;
  }
}

/** HKDF-SHA256 over the ECDH secret, salted with SHA-256(T), split into one key per direction. */
function deriveChannel(shared: Buffer, T: Buffer, role: "server" | "device"): SecureChannel {
  const keys = Buffer.from(hkdfSync("sha256", shared, createHash("sha256").update(T).digest(), SESSION_INFO, 64));
  const deviceToServer = keys.subarray(0, 32);
  const serverToDevice = keys.subarray(32, 64);
  return role === "server"
    ? new SecureChannel(serverToDevice, deviceToServer, "s2c", "c2s")
    : new SecureChannel(deviceToServer, serverToDevice, "c2s", "s2c");
}

const toBase64 = (bytes: Buffer) => bytes.toString("base64");

/** Device side. Flow: hello() then, on the server challenge, onChallenge() which returns auth. */
export class DeviceHandshake {
  private readonly ecdh = createECDH("prime256v1");
  private readonly nonceA = randomBytes(32);
  private ephA: Buffer | null = null;
  private done = false;

  constructor(
    private readonly options: {
      deviceId: string;
      /** The device's own identity key (PKCS#8). */
      devicePrivateKey: string;
      /** Server public key provisioned on the device (SPKI). Never learned from the network. */
      serverPublicKey: string;
    },
  ) {}

  hello(): Hello {
    this.ephA = this.ecdh.generateKeys();
    return {
      type: "hello",
      v: LINK_VERSION,
      deviceId: this.options.deviceId,
      nonceA: toBase64(this.nonceA),
      ephA: toBase64(this.ephA),
    };
  }

  /** Verifies the server signature, then answers with the device signature. */
  onChallenge(challenge: Challenge): { auth: Auth; channel: SecureChannel } {
    if (!this.ephA || this.done) throw new HandshakeError("Unexpected challenge");
    this.done = true;

    const nonceS = Buffer.from(challenge.nonceS, "base64");
    const ephS = Buffer.from(challenge.ephS, "base64");
    const T = transcript(this.options.deviceId, this.nonceA, nonceS, this.ephA, ephS);

    if (!verifyTranscript(SERVER_CONTEXT, T, Buffer.from(challenge.sigS, "base64"), this.options.serverPublicKey)) {
      throw new HandshakeError("Server signature invalid, check the provisioned server public key");
    }
    let shared: Buffer;
    try {
      shared = this.ecdh.computeSecret(ephS);
    } catch {
      throw new HandshakeError("Invalid server ephemeral key");
    }
    return {
      auth: { type: "auth", sigA: toBase64(signTranscript(DEVICE_CONTEXT, T, this.options.devicePrivateKey)) },
      channel: deriveChannel(shared, T, "device"),
    };
  }
}

/** Server side, one instance per connection. */
export class ServerHandshake {
  private readonly ecdh = createECDH("prime256v1");
  private T: Buffer | null = null;
  private ephA: Buffer | null = null;
  private helloSeen = false;
  private authSeen = false;
  deviceId: string | null = null;

  constructor(private readonly serverPrivateKey: string) {}

  /**
   * Always answers, even for unknown devices. The failure happens at onAuth and looks identical,
   * so the handshake does not reveal which device ids exist.
   */
  onHello(hello: Hello): Challenge {
    if (this.helloSeen) throw new HandshakeError("Duplicate hello");
    this.helloSeen = true;

    const nonceA = Buffer.from(hello.nonceA, "base64");
    const ephA = Buffer.from(hello.ephA, "base64");
    try {
      // Rejects points that are not on the curve before anything is signed.
      this.ecdh.generateKeys();
      this.ecdh.computeSecret(ephA);
    } catch {
      throw new HandshakeError("Invalid device ephemeral key");
    }

    const nonceS = randomBytes(32);
    const ephS = this.ecdh.getPublicKey();
    this.deviceId = hello.deviceId;
    this.ephA = ephA;
    this.T = transcript(hello.deviceId, nonceA, nonceS, ephA, ephS);

    return {
      type: "challenge",
      nonceS: toBase64(nonceS),
      ephS: toBase64(ephS),
      sigS: toBase64(signTranscript(SERVER_CONTEXT, this.T, this.serverPrivateKey)),
    };
  }

  /**
   * Verifies the device signature with the key registered at enrollment. Pass null for unknown,
   * revoked or pending devices: it fails the same way as a bad signature.
   */
  onAuth(auth: Auth, devicePublicKey: string | null): SecureChannel {
    if (!this.helloSeen || !this.T || !this.ephA || this.authSeen) throw new HandshakeError("Unexpected auth");
    this.authSeen = true;

    const signature = Buffer.from(auth.sigA, "base64");
    const isValid = devicePublicKey
      ? verifyTranscript(DEVICE_CONTEXT, this.T, signature, devicePublicKey)
      : // Same amount of work as the real check so timing does not tell the cases apart.
        (verifyTranscript(DEVICE_CONTEXT, this.T, signature, publicKeyOf(this.serverPrivateKey)), false);
    if (!isValid) throw new HandshakeError("Device authentication failed");

    return deriveChannel(this.ecdh.computeSecret(this.ephA), this.T, "server");
  }
}
