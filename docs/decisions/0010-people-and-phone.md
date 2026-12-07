# 0010 People and phone

## Context
Devices should recognise consenting people, and be callable on a company PBX.

## Decision
Profiles that exist without a face, and what is deleted when, changed with decision 0013.

- A person is added by an admin and exists as pending until they accept on a device screen. The device takes the face itself, the console cannot upload one.
- The server keeps name, role, a small photo, the devices that learned the face, consent date and an expiry 12 months later. The face template stays on the device, and since decision 0012 a server that recognises keeps its own.
- `people.sync` carries the full list a device may keep. Removal, expiry and revocation need no other message, and a device that was offline catches up.
- A role is a label. It grants nothing in the console.
- The SIP password is write only in the API. The device receives the account over the encrypted link and keeps it in memory, so it only registers while connected to ctOS.
- Phone state travels in telemetry.

## Alternatives rejected
- Uploading a photo in the console: somebody could be enrolled without being there, and the Vision service only learns faces from its own camera.
- Per person add and remove messages: a lost one would leave a face behind.

## Trade-offs
- A person has to accept on every device that should recognise them.
- The SIP password is stored readable in the server database, because the device needs it as it is.
