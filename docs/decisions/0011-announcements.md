# 0011 Spoken announcements

## Context
People near a device should hear when something overrides it: somebody takes control or starts watching, an enrolment is asked, a door is overridden. The lines name people, so they cannot be recorded in advance. The built-in voice of the Buddy was not wanted.

## Decision
- The server writes the sentence, has a speech service synthesise it and sends the sound as `audio.announce` parts to devices that report `audio.announcements`.
- It announces control being taken, remote watching, enrolment requests, following, the recognition view and return to base.
- Overrides of systems the server does not run, such as doors, are announced through `POST /announcements`. The caller is named from their session.
- Control can be given up early with `DELETE /devices/{deviceId}/control`. Devices carry `controller`, so that consoles can show who holds it.
- A failed order is announced with the reason the device gave.
- The server gives the speech a radio sound before sending it, and opens the important lines (control taken, errors, overrides of other systems) with a buzz made from tones. Devices only play what arrives.
- Driving is announced again when it starts after 30 seconds of standing still, also for who was announced taking control long before.
- Repeats are held back: the same user taking control again, or watching again, within 10 minutes is silent.
- Operators can also have typed text said in the same voice (`POST /devices/{deviceId}/announcement`), as an alternative to the `speak` order of the device. It takes control.
- The speech service is separate and optional. Without it nothing is announced and `POST /announcements` answers 503.

## Alternatives rejected
- Text sent to the device, spoken by its own engine: the voice of the Buddy was not wanted, and every kind of device would sound different.
- Prerecorded lines: names and subjects are not known in advance.
- Copying the voice of a recording: it would imitate a real performer. A stock voice of an openly licensed model is used.

## Trade-offs
- The distortion costs some clarity, names suffer most.
- An announcement arrives about a second after the event, longer without a graphics card.
- A device only hears what the server knows: something started on the device itself is not announced.
