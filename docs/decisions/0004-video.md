# 0004 Video

## Context
Robots such as Buddy have a camera and operators want to see it in the console. The device link is already authenticated and encrypted, and devices may sit behind NAT, so they must keep dialling out.

## Decision
- Frames are JPEG images sent as `video.frame` messages over the existing device link, then relayed to the console over its WebSocket as base64.
- The camera only runs while somebody watches: the first `video.watch` makes the server send `video.start` to the device, the last `video.unwatch` (or a closed console socket) sends `video.stop`.
- Frames are never queued. The server drops a frame that comes faster than the agreed rate, and drops it for a console whose socket already has 256 KB unsent. A slow viewer sees fewer frames instead of a growing delay.
- The server forwards only data that starts like a JPEG, and the console renders it as `image/jpeg`, so a misbehaving device cannot make the browser interpret something else.
- Frames are limited to 48,000 base64 characters (about 36 KB) so a whole encrypted frame stays under the 64 KB frame limit.
- Viewers cannot watch, operators and admins can. Starting a watch is logged with the user and the device.

## Alternatives rejected
- WebRTC: needs signalling, STUN/TURN and a media stack on every robot. Too much for the first version, and it bypasses the encrypted link.
- RTSP or HLS relayed by the server: needs a transcoder, and the robot would have to expose a stream or push to one.
- Motion JPEG over a plain HTTP endpoint: browsers cannot send the bearer token on an img request, so the token would have to go in the URL.

## Trade-offs
- JPEG frames at 10 fps use far more bandwidth than a real video codec, and base64 adds a third. Fine for 320x240 over a LAN or a good link, not for high resolution.
- No audio, no recording.
- Moving to a codec later means adding a `codec` value to the capabilities, the field is already there for that. Done for H.264 in decision 0007.
