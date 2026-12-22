# 0028: Emergencies

Date: 2026-12-22. Status: accepted.

The server has two emergency procedures, started and ended by an admin with their own Security Execution Key (SEK).

- **Emergency AI Network Shutdown** (`ai-shutdown`): every API key and every route under `/api/ai` is refused with `ai_isolated`
  (503), open listening of AIs stops, robots stop their wheels and head, and play a quiet alarm for 30 seconds while showing
  EMERGENCY / AI NETWORK ISOLATION / Contact administration for further notice. People keep their access.
- **Central Lockdown** (`lockdown`): everything is refused with `lockdown` (503) unless the session is an admin's. Others cannot
  sign in, their sessions stop counting, console sockets are closed. Robots play a faint alarm without end and show
  LOCKDOWN / ACTIVITY INTERRUPTED. A lockdown cannot be replaced by the other emergency.
- **Ending**: an admin lifts either with their SEK. Both states are kept in the database and survive a restart.
- **SEK**: 12 digits, derived (HMAC of the server secret, username and a counter) like the maintenance codes. Shown on the profile
  page of admins, renewable. Three wrong keys lock the admin out for ten minutes. Every step is logged, never the key.
- **Warning**: opening the window of a procedure in the console calls `POST /emergency/arm`, repeated every 20 seconds. Unless
  there is a lockdown already, every robot gets `emergency.notice` (an alarm) and an announcement, at most once a minute.
- **Messages**: server to device `emergency.state {kind, sinceMs?}` after `session.ready` and on every change, and
  `emergency.notice {}`. Routes: `GET /emergency` (public), `POST /emergency/arm|disarm|start|lift` and `GET /me/security-key`,
  `POST /me/security-key/renew` (admins).
