# ctos-api-contract

Contract between the ctOS console, the ctOS server and the devices.

- `openapi.yaml`: REST API (`/api/v1`), including sign-in and enrollment.
- `asyncapi.yaml`: console WebSocket (`/api/ws/v1`).
- `src/`: TypeScript types and `validateCommand`, published as `@ctos/contract`.
- `src/link/`: the encrypted device link (`@ctos/contract/link`): handshake, channel, message schemas and `DeviceLinkClient`, the SDK a device program uses. It uses Node crypto, so it is not for browsers.
- `docs/decisions/`: why things are the way they are.

    npm install
    npm run build
    npm test

The server that implements this contract is [ctos-server](../ctos-server).
