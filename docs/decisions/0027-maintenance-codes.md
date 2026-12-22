# 0027: Maintenance codes

Date: 2026-12-22. Status: accepted.

A robot opens its preferences for a ctOS operator or admin who types their maintenance code.

- Device to server `maintenance.verify {code}`: 8 digits.
- Server to device `maintenance.checked {ok, name?, waitSeconds?}`. `waitSeconds` is set while the robot is locked out.
- The code is derived on the server (HMAC of the session secret, the username and a version), never stored.
  The person reads it with `GET /me/maintenance-code` and renews it with `POST /me/maintenance-code/renew`
  (operator and admin only).
- 5 wrong codes lock a robot out for 5 minutes. A code expires 90 days after its owner last opened their
  profile, and their role is checked as of that visit.
- Events `maintenance.opened/refused/locked/renewed` are logged, never the code.
