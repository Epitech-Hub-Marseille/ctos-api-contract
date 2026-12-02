# 0002 Device link

## Context
Devices (Buddy robots, rovers) must be authenticated and their traffic encrypted, whatever network they sit on. TLS alone does not tell the server which device is calling, and a device should not trust any certificate authority to decide who the server is.

## Decision
Same scheme as the SmartCampus device link, with the `ctos/v1/` labels:
- The device dials out to `/api/ws/device`.
- Mutual ECDSA P-256 signatures over a transcript that covers both nonces and both ephemeral ECDH keys.
- The device pins the server public key. It is provisioned out of band, or fetched from `GET /server-key` and pinned only after a person has compared its fingerprint with the console's. The server only accepts keys registered at enrollment.
- Session keys come from HKDF-SHA256 over the ECDH secret, one key per direction.
- After the handshake every frame is binary AES-256-GCM with an explicit counter that must be exactly the next value, so replay, drop, reorder and reflection fail.
- Failures close with 4401 whatever the cause, and unknown device ids get a normal challenge, so the handshake does not leak which ids exist.
- Enrollment is by public key. The device generates its key pair, the admin compares the fingerprint shown on both sides and approves.

TLS (wss) should still be used in front of the server. It hides metadata and protects the enrollment REST calls. The link stays secure if TLS is misconfigured or terminated by an untrusted proxy.

## Alternatives rejected
- Pre-shared tokens: one leak impersonates a device and nothing is encrypted by itself.
- Mutual TLS: needs a CA and certificate rotation on every robot.
- Reusing the console session JWT for devices: devices have no user, and a bearer token in a frame does not give forward secrecy.

## Trade-offs
- The server key is a single point of trust. Rotating it means re-provisioning every device.
- No forward secrecy for the identity keys themselves, only for session keys (the ECDH keys are ephemeral).
