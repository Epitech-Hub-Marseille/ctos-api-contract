# 0009 Audio

## Context
Operators want to hear the room while watching a device, to speak through it and to play prepared sounds.

## Decision
- Raw PCM, 16 kHz, 16 bit, mono, both ways: 32 KB a second.
- A device that reports `audio` sends `audio.frame` while video is asked for, so listening starts and ends with watching.
- Speech goes console to server as `audio.talk` and takes control, so the device shows who is speaking.
- Soundboard clips are kept by the server, up to 30 seconds each, and sent whole as `audio.clip` parts.

## Alternatives rejected
- Opus or AAC: less bandwidth, but codec handling in three programs for a link that already carries 3 Mbit/s of video.
- WebRTC: a second transport next to the encrypted link.

## Trade-offs
- Speech arrives about as late as the video, and nothing cancels echo between rooms. The console talks half duplex.
