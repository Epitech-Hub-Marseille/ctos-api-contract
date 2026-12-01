import { createCipheriv, createDecipheriv } from "node:crypto";

export class ChannelError extends Error {}

const TAG_LENGTH = 16;
const COUNTER_LENGTH = 8;

/**
 * AES-256-GCM with one key per direction. The IV comes from a per-direction frame counter that is
 * also sent in clear in front of each frame. The receiver requires exactly the next value, so
 * replayed, dropped, reordered or reflected frames fail.
 *
 * Frame = counter (8 bytes, big endian) || ciphertext || tag (16 bytes). AAD = direction label.
 */
export class SecureChannel {
  private sendCounter = 0;
  private receiveCounter = 0;

  constructor(
    private readonly sendKey: Buffer,
    private readonly receiveKey: Buffer,
    private readonly sendLabel: string,
    private readonly receiveLabel: string,
  ) {}

  private ivFor(counter: number): Buffer {
    const iv = Buffer.alloc(12);
    iv.writeBigUInt64BE(BigInt(counter), 4);
    return iv;
  }

  encrypt(plaintext: Buffer | string): Buffer {
    const counter = this.sendCounter++;
    if (counter > Number.MAX_SAFE_INTEGER) throw new ChannelError("Frame counter exhausted, reconnect");
    const cipher = createCipheriv("aes-256-gcm", this.sendKey, this.ivFor(counter));
    cipher.setAAD(Buffer.from(this.sendLabel));
    const body = Buffer.concat([cipher.update(plaintext), cipher.final()]);
    const head = Buffer.alloc(COUNTER_LENGTH);
    head.writeBigUInt64BE(BigInt(counter));
    return Buffer.concat([head, body, cipher.getAuthTag()]);
  }

  /** Throws ChannelError on any problem. After an error the channel must be discarded. */
  decrypt(frame: Buffer): Buffer {
    if (frame.length < COUNTER_LENGTH + TAG_LENGTH) throw new ChannelError("Frame too short");
    const counter = Number(frame.readBigUInt64BE(0));
    if (counter !== this.receiveCounter) throw new ChannelError("Unexpected frame counter");

    const decipher = createDecipheriv("aes-256-gcm", this.receiveKey, this.ivFor(counter));
    decipher.setAAD(Buffer.from(this.receiveLabel));
    decipher.setAuthTag(frame.subarray(frame.length - TAG_LENGTH));
    try {
      const plain = Buffer.concat([
        decipher.update(frame.subarray(COUNTER_LENGTH, frame.length - TAG_LENGTH)),
        decipher.final(),
      ]);
      this.receiveCounter++;
      return plain;
    } catch {
      throw new ChannelError("Frame authentication failed");
    }
  }
}
