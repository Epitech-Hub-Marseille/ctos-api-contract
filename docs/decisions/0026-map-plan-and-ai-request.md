# 0026 Map for the screen of a robot, and the wake-up request

## Context
The screen of the Buddy gained a map page and a button to ask an AI to come (decision 0020 of the Buddy repository). The robot has its own position but no map, and no way to ask the server for an AI.

## Decision
- `map.plan` (server to device) is sent after `session.ready`: levels (id, name, order, width and height in metres), the outline of every place and the dock. Lengths are rounded to a tenth of a metre. No plan pictures, graph, doors or routes: the whole building is about 17 kB, in one frame.
- `ai.request` (device to server) carries an optional note. The server writes a message from the robot to every AI that can receive messages (`ai:shell` and `ai:messages` scopes) and answers `ai.requested`: `sent` with the number of AIs, `none`, or `wait` with the seconds left (one request per robot every 30 s).
- The message is from `device:<id>` with the role `viewer` and no sender. An AI cannot take an order from it (`senderOf`) and cannot write back to it (`fromAssistant`): it is woken, and acts on the robot with its own key and rights.

## Alternatives rejected
- Sending the plan pictures: megabytes, and the robot only needs shapes.
- A person-like identity for the robot so that an AI can answer in writing: a robot cannot sign in, and the screen has no way to read text.

## Trade-offs
- A changed map reaches a robot at its next connection.
- With no AI listening, the button only says so.
