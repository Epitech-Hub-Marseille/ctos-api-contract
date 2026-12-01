# 0001 Contract shape

## Context
The console must control devices that speak different protocols (Buddy orders, raw actuator control) without a custom screen per device.

## Decision
- Devices advertise their actions and parameter specs on `GET /devices/{id}/capabilities`. The console builds its control forms from that, so a new protocol needs no console change.
- Actions have a mode. `order` actions are tracked until they finish (speak, set a mood). `direct` actions are live control sent repeatedly over the WebSocket, validated but not recorded, so a 10 Hz drive stream does not flood the history.
- Commands can be sent over REST or the WebSocket and go through the same validation (`validateCommand`) and the same `CommandRecord` lifecycle.
- The WebSocket token is sent in a first `auth` message, not in the URL, so it does not end up in proxy or access logs.

## Alternatives rejected
- One typed endpoint per action: every new device action would change the contract and the console.
- Token in the query string: browsers cannot set headers on WebSocket, but the first-message approach avoids the log leak.
- GraphQL subscriptions: heavier, and the team asked for REST plus WebSocket.

## Trade-offs
- Parameters are loosely typed (`number | string | boolean`), so validation relies on the capability specs rather than the compiler.
- Auth is a single static bearer token in the mock. A real server must replace it with per-user tokens.
