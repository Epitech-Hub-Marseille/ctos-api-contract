# 0021. RTSP cameras as devices

## Context

Network cameras cannot run the ctOS app, and operators want to watch and turn them with the same console, keys and AI shell as robots.

## Decision

An admin adds a camera with a name, an rtsp:// or rtsps:// address, an optional user and password, and an optional ONVIF address (`POST /api/v1/admin/cameras`). It becomes an active device with the protocol `rtsp`. Inside the server it stands where the link of a robot would be, so the fleet needs no second path.

- ffmpeg reads the stream only while somebody watches, as JPEG pictures, 10 a second at 1280 wide. `zoom` crops the picture.
- RTSP carries no control, so pan and tilt use ONVIF. They are the action `head`, the same as a robot neck, so the head controls of the console work. Without an ONVIF address the camera cannot be turned.
- Revoking the device deletes its credentials.

## Limitations

- The password is stored in the database as written, because the camera needs it back. It is returned by no route and not logged, but it is on the ffmpeg command line inside the server container.
- The address is chosen by an admin and fetched by the server, so an admin can make the server connect to any host it reaches.
- No sound.
- ONVIF was tested against a stand-in, not against a real camera.
