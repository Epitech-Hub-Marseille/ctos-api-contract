# ctos-api-contract

Contract between the ctOS console and controllable devices.

- `openapi.yaml`: REST API (`/api/v1`).
- `asyncapi.yaml`: WebSocket (`/ws/v1`).
- `src/`: TypeScript types and `validateCommand`, published as `@ctos/contract`.
- `mock/`: Express reference server with simulated devices (two Buddy robots, two rovers).

## Use

    npm install
    npm run build    # builds dist/ for consumers
    npm run mock     # serves on :8080, token "dev-token" (env PORT, CTOS_TOKEN)
    npm test

Decisions are recorded in `docs/decisions/`.
