# 0020 Control shell and visual shell for AIs

## Context
An AI that drives devices through single REST calls has no sense of place: it does not know what it opened, cannot see what a camera shows, and nobody can follow what it does. People who run such an AI want to watch it work, and some need to do it without the AI changing its behavior.

## Decision
- An AI is an API key with the scope `ai:shell`. Its id is the id of the key, and it only reaches the routes of that id.
- The control shell is one text line at a time, `POST /api/ai/{ai-id}/shell` with `{ "command": "..." }`. The verbs are `devices`, `open`, `close`, `status`, `actions`, `camera on|off`, `do <action> name=value`, `say`, `sounds`, `play`, `silence`, `stop`, `hangup`, `release`, `people`, `alerts`, `log` and `help`. The answer is plain lines, whether it worked, and the devices and cameras open. It is run by the server, with the other scopes, the devices and the actions of the key, so the shell opens nothing a key could not do through REST. The MCP server exposes it as the tool `shell`.
- Calls made with the key outside the shell are written to the same log, so the humans see everything the key does.
- `camera on` makes the server watch the video of the device like a console does. H.264 goes through ffmpeg, which keeps up to 30 JPEG pictures a second at 640 pixels wide, the rate of the robot camera, so the visual shell is live video. A JPEG stream is passed through at the same rate. The latest picture of each camera an AI has open is kept. At most four cameras per AI. Revoking a key closes its cameras.
- `GET /api/ai/{ai-id}/visualShell` gives the AI what its cameras see, without any interface: a list of the latest pictures as base64 JPEG, or one picture with `?format=jpeg&device=`. The MCP tools `shell` and `visual_shell` return them as images.
- `/api/ai/{ai-id}/visualShellHuman` is a page for people with the interface: the plain camera picture with panels over it, in the style of a security console.
- `/api/ai/{ai-id}/visualShellHumanified` is the same page with the log of the AI beside it, every line it typed, the answer and the other calls of its key. Only admins open it. The AI is not told: nothing it can read, in the shell, the log or any answer, mentions a view. The server log records who opened which view, so a tap is never unaccountable.
- A browser cannot send a header when opening a page, so the console asks `POST /api/v1/ai/{ai-id}/view-ticket` for an address. The ticket is good once for a minute and the page carries a view token, which only reads the pictures (and the log in the humanified view) of that AI and ends after four hours. The page holds no data and its script is a file of its own, as the content security policy of the console requires.
- Logs and pictures live in memory: 500 lines per AI, one picture per camera. The shell is a live view, and each call is also in the server log.

## Alternatives rejected
- The MCP server holding the state: the humans could not watch it, since they reach the ctOS server and not the MCP process.
- Sending raw H.264 to the model: no model reads a video stream, it reads pictures.
- A hidden marker for a tap in the AI log: the humanified view would lose its point. The server log is the record.
- Opening the pages with the session of the console: the session lives in the storage of one tab, so a new tab would not have it.

## Trade-offs
- The decoder needs ffmpeg in the server image, and a device that is being watched sends video to the server for as long as an AI keeps its camera on.
- Two pictures a second is a choice for an AI, it is not live video for a person: use the console for that.
- Calls of the phone are limited by the robot: it takes calls and hangs up, there is no verb to dial.
- Sounds are played from the soundboard, the shell does not upload music.

## Faces and clearance

The visual shell and the `faces` command show who the server recognised, redacted with the access of the key. A key has no ctZNOS profile, so locked profiles read as Restricted until an admin grants a clearance level to that key (grant subject `api_key`). Granting to the operator role was rejected as the way to let one AI in, since every operator would gain the same access.

A grant opens everything that level opens, not one person: ctZNOS has no grant for a single profile.
