# 0019 API keys

## Context
Programs that are not a signed-in person, such as scripts and AI models, need to read and drive the fleet. A session of a real account would give them everything that account may do, and expires after hours.

## Decision
- An admin creates a key (`POST /admin/api-keys`) with a name, scopes, an expiry of at most 365 days and, optionally, a list of devices and a list of actions it is limited to. The secret starts with `ctos_`, is shown once and only its hash is kept.
- Scopes are `devices:read`, `devices:command`, `devices:announce`, `devices:screen`, `sounds:read`, `sounds:play`, `people:read` and `alerts:read`. Each opens the routes named for it.
- A key is sent as a bearer token like a session. Every route a key may use names its scope. A route without one refuses all keys, so what is added later stays closed to keys until it is opened on purpose. Administration, `/auth/me` and the profile routes are never open to keys.
- A key limited to some devices does not see the others (404). It cannot announce to every device at once.
- A key acts as an account without an email, so the ctZNOS clearance filters give it the view of somebody without clearance. People who may not be known to it come back as Restricted.
- Admins revoke a key at once (`POST /admin/api-keys/{id}/revoke`). The record stays until it is deleted.
- Keys are listed with the time of their last use, written at most every five minutes.

## Alternatives rejected
- Long sessions of a service account: everything the account may do, no limit to devices or actions, and no way to tell the programs apart.
- Scopes for read and write only: too coarse to let an assistant speak and drive without being able to push images to the screen.
- Keys that never end: forgotten keys stay valid for ever.

## Trade-offs
- A fast hash (SHA-256) is enough because the secret is 256 random bits, and it keeps each call cheap. A stolen database does not give the secrets.
- Nothing limits the rate of calls of a key yet, the commands of a device are limited by the device.
