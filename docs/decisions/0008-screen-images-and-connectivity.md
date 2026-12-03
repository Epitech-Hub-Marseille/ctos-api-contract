# 0008 Screen images and connectivity

## Context
Operators want to show a picture to whoever stands next to a device, and to see how good its network connection is.

## Decision
- A device that can show pictures reports `screen.maxImageBytes`. The console uploads a JPEG with `PUT /devices/{id}/screen-image`, the server forwards it as `screen.image` parts that fit the frame limit.
- Showing a picture takes control, so the device names who it comes from. Control is kept while the picture is shown, for 10 minutes at most.
- `Device.connectionLog` carries the latest connections and disconnections. The server adds `linkRoundTripMs`, measured with its WebSocket pings, to telemetry. Radio readings are ordinary telemetry metrics sent by the device.

## Alternatives rejected
- A command parameter holding the picture: parameters are limited to 1000 characters and orders are kept in the command history.
- Letting the device fetch the picture from the server: a second authenticated channel next to the encrypted link.

## Trade-offs
- The connection history is lost when the server restarts.
- Pictures are limited to what fits a robot screen, the console scales them down first.
