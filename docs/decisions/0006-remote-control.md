# 0006 Announcing remote control

## Context
People next to a robot must know when someone drives it from the console, and the robot shows its activity log only then.

## Decision
- Sending a command from the console, order or direct, takes control of that device. Watching telemetry or video does not.
- The server sends `session.controller {active, userName, role}` before the first command, when another user takes over, when control ends, and after a reconnect while control is still held.
- Control ends after 30 seconds without a command, once no order is still running.

## Alternatives rejected
- A "take control" button with a lock: more to build and to forget to release. The commands themselves already say who is acting.
- Letting the robot guess from incoming commands: it does not know who sent them.

## Trade-offs
- The robot keeps showing the operator for up to 30 seconds after the last command.
- It is an announcement, not a lock: two operators can still send commands, the robot shows the latest.
