# Tech Context: Nextcloud Doorbell

## Technologies Used
- **Language**: TypeScript (5.x) — type-safe, compiled to JS via `ts-node` at runtime
- **Runtime**: Node.js 18+
- **Framework**: Express 5 — single POST endpoint `/doorbell`
- **HTTP Client**: `axios` with `axios-cookiejar-support` + `tough-cookie` — cookie jar is required to maintain the Nextcloud session across multiple API calls
- **Config**: `dotenv` — loads `.env` at startup
- **Dev tooling**: `nodemon` (auto-reload), `ts-node` (run TypeScript directly)

## Environment Variables

| Variable | Required | Description |
|---|---|---|
| `NEXTCLOUD_URL` | ✅ | Base URL of the Nextcloud instance |
| `NEXTCLOUD_USER` | ✅ | Bot account username |
| `NEXTCLOUD_APP_PASSWORD` | ✅ | App password (not main password) |
| `NEXTCLOUD_ROOM_TOKEN` | ✅ | Talk room token from the room URL |
| `TARGET_USERNAME` | ✅ | Nextcloud username to ring |
| `API_KEY` | ❌ | Optional — enforces `x-api-key` header check |

## Project Structure
```
nextcloud-doorbell/
├── src/
│   └── index.ts          # All server logic (single file)
├── memory-bank/          # Project memory bank
├── .env                  # Local configuration (gitignored)
├── nodemon.json          # Nodemon config
├── package.json
├── tsconfig.json
└── README.md
```

## Scripts
| Command | Description |
|---|---|
| `npm run dev` | Start with nodemon (auto-reload on file changes) |
| `npm start` | Start with ts-node (production) |
| `npm run build` | Compile TypeScript to `dist/` |

## Nextcloud Talk API Endpoints Used
| Method | Path | Purpose |
|---|---|---|
| `GET` | `/ocs/v2.php/cloud/capabilities` | Establish session / warm up cookie jar |
| `POST` | `/api/v4/room/{token}/participants/active` | Join room as active participant |
| `POST` | `/api/v4/call/{token}` | Start/join the call (flags: 1 = audio) |
| `GET` | `/api/v4/room/{token}/participants` | Poll participant list |
| `POST` | `/api/v4/call/{token}/ring/{attendeeId}` | Send ring notification to target |
| `DELETE` | `/api/v4/call/{token}?all=1` | End call for ALL participants (requires moderator) |
| `DELETE` | `/api/v4/room/{token}/participants/active` | Bot leaves room |
