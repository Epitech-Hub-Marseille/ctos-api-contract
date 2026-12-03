# 0012 Recognition by the server

## Context
Recognition on a Buddy takes about 0.4 seconds a look and names a face every second or two, with a small model. It fails often and following depends on it. A server with a graphics card can run a much stronger model in a few tens of milliseconds.

## Decision
- The server says in `people.sync` (`recognises`) that it recognises. A device then sends camera pictures as `face.picture` and gets `face.seen` with a box per face and the person, among those enrolled on that device.
- A device that gets no answer in time, or `failed`, recognises by itself.
- While enrolling, and only after the person accepted a text that says so, the device also sends its pictures with their `personId`. The server turns them into signatures and keeps those when the enrolment succeeds. They are deleted with the person, at removal or expiry.
- Pictures are not stored or logged.

## Alternatives rejected
- Only on the device: no stronger model runs fast enough there.
- Recognising from the video stream: the server would have to decode H.264, and the video is only there while somebody watches.
- Only on the server: a device would be blind without the network.

## Trade-offs
- Face signatures, which are biometric data, now also exist on the server, and pictures of whoever stands in front of the device travel to it while it recognises.
- People enrolled before have no signature on the server and have to be enrolled again.
