import { createHash, createPrivateKey, createPublicKey, generateKeyPairSync, type KeyObject } from "node:crypto";

export interface Identity {
  /** SPKI DER, base64. Safe to share, this is what the server stores at enrollment. */
  publicKey: string;
  /** PKCS#8 DER, base64. Never leaves the device or the server. */
  privateKey: string;
}

export function generateIdentity(): Identity {
  const { publicKey, privateKey } = generateKeyPairSync("ec", { namedCurve: "prime256v1" });
  return {
    publicKey: publicKey.export({ type: "spki", format: "der" }).toString("base64"),
    privateKey: privateKey.export({ type: "pkcs8", format: "der" }).toString("base64"),
  };
}

const isPem = (key: string) => key.includes("-----BEGIN");

/** Accepts PKCS#8 as base64 DER or PEM. */
export function loadPrivateKey(key: string): KeyObject {
  const loaded = isPem(key)
    ? createPrivateKey(key)
    : createPrivateKey({ key: Buffer.from(key, "base64"), format: "der", type: "pkcs8" });
  assertP256(loaded);
  return loaded;
}

/** Accepts SPKI as base64 DER or PEM. */
export function loadPublicKey(key: string): KeyObject {
  const loaded = isPem(key)
    ? createPublicKey(key)
    : createPublicKey({ key: Buffer.from(key, "base64"), format: "der", type: "spki" });
  assertP256(loaded);
  return loaded;
}

function assertP256(key: KeyObject): void {
  if (key.asymmetricKeyType !== "ec" || key.asymmetricKeyDetails?.namedCurve !== "prime256v1") {
    throw new Error("Identity keys must be ECDSA P-256");
  }
}

export function publicKeyOf(privateKey: string): string {
  return createPublicKey(loadPrivateKey(privateKey)).export({ type: "spki", format: "der" }).toString("base64");
}

/** SHA-256 of the SPKI DER in lowercase hex. The device shows it at enrollment and the admin compares it. */
export function fingerprint(publicKey: string): string {
  const der = loadPublicKey(publicKey).export({ type: "spki", format: "der" });
  return createHash("sha256").update(der).digest("hex");
}

/** "AB12 CD34 ..." for humans. */
export const formatFingerprint = (hex: string) => (hex.toUpperCase().match(/.{1,4}/g) ?? []).join(" ");
