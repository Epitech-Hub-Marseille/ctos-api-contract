export const LINK_VERSION = 1;

/** Largest frame in bytes either side accepts, before and after encryption. */
export const MAX_FRAME_BYTES = 64 * 1024;

export const PING_INTERVAL_MS = 25_000;
/** Consecutive missed pongs after which a device counts as offline. */
export const MAX_MISSED_PONGS = 2;
/** hello to session.ready must complete within this time. */
export const HANDSHAKE_TIMEOUT_MS = 10_000;

export const BACKOFF_MIN_MS = 1_000;
export const BACKOFF_MAX_MS = 60_000;

/** WebSocket close codes in the application range. */
export const CloseCode = {
  /** Handshake failed or device unknown or revoked. The same code for every cause on purpose. */
  AuthFailed: 4401,
  ProtocolError: 4400,
  HandshakeTimeout: 4408,
  /** Another connection for the same device took over. */
  Replaced: 4409,
  Revoked: 4403,
  RateLimited: 4429,
  PingTimeout: 4410,
} as const;
