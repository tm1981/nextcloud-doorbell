# Active Context: Nextcloud Doorbell

## Current State
The app is working end-to-end:
- Doorbell trigger → rings target user's phone ✅
- Answer detection via polling ✅
- Auto-disconnect on answer (ends call for all) ✅
- Bot leaves room cleanly ✅
- Concurrent call protection ✅
- Startup env validation ✅
- Optional API key security ✅

## Known Constraints
- **Bot must be a moderator** in the Nextcloud Talk room for `DELETE /call?all=1` to work (403 otherwise)
- **Target must be a member** of the room — they must be manually added; the bot cannot invite users
- **Single target only** — `TARGET_USERNAME` env var points to one user; multi-user ringing not supported
- **Port hardcoded**: Server runs on port `3000` (defined in `src/index.ts`)

## Recent Changes (Session History)
1. Fixed disconnect: replaced self-leave with `DELETE /call?all=1` to force-disconnect the phone
2. Added concurrent call lock (`isCallInProgress` + `finally` guarantee)
3. Moved env validation to startup with fail-fast error messages
4. Hoisted `baseUrl`, `authHeader`, `headers` to module scope (computed once)
5. Removed attendee deletion step that was permanently removing the target from the room
6. Added optional `API_KEY` / `x-api-key` header check

## Potential Future Improvements
- Make port configurable via `PORT` env var
- Make poll interval and timeout configurable (`POLL_INTERVAL_MS`, `POLL_MAX_ATTEMPTS`)
- Support multiple target users (ring several people simultaneously)
- Add a `GET /health` endpoint for monitoring
- Reset cookie jar between calls to avoid stale session issues
- Add structured logging (timestamps, log levels)
