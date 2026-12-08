# 0023. Listening to devices and recognition on cameras

## Context

An AI could watch a camera and speak, but not hear the answer. RTSP cameras showed pictures with no
faces, because recognition was driven by the robot choosing and sending pictures.

## Decision

Cameras offer the `recognition_view` action of robots. While it is on and somebody watches, the server
looks at about two pictures a second itself and sends the same `people.seen` message, so the console
and the visual shell need nothing new.

Consent given on a robot was given for that robot, so cameras only name people who agreed to cameras:
by accepting a robot's consent text that says so (`coversCameras` in `people.enrolment`), or in the
console, which asks at sign-in anyone enrolled who never answered and keeps the switch on their profile
page. Only the person can set it. A "no" is remembered, and removing the face clears the answer.
Matching everybody enrolled anywhere was rejected: it would use face data beyond what was agreed.

Listening is asked for with `listen on` and needs the scope `devices:listen`, apart from the right to
watch. A robot already sends its sound while watched, so listening counts as watching and the robot
shows it. A camera's sound is read by a second ffmpeg process only while somebody listens.

The server cuts the sound at pauses (8 s at most) and the voice service turns each piece into text
with Whisper small, on the same machine. It is held to French (`CTOS_HEARING_LANGUAGE`),
since guessing the language of short noisy pieces gave Swedish for French speech. Other languages then
come out wrong. An AI reads it with `transcript` in the shell, or waits for new
words on `GET /api/ai/{id}/transcript?after=&waitMs=`, which the MCP tool `listen` calls.

Sound is dropped once transcribed. The last 50 lines per device stay in memory while somebody listens.
Neither is logged or stored. Listening stops after 10 minutes without a sign of the AI.

## Rejected

A hosted speech service would send conversations outside. Streaming partial words would need a much
larger model setup for a gain of a few seconds.

## Limits

Words arrive a few seconds after they are said. Names and noisy rooms are often misheard, and speakers
are not told apart. A device can hear what it says itself. Words said near a device are untrusted input
for a model: the MCP tool says so, which lowers the risk of it obeying them and does not remove it.
The scopes and limits of its key are what bound the damage.
