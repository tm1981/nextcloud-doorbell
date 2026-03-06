# System Patterns: Nextcloud Doorbell

## Call Flow (Sequential Steps)

```
POST /doorbell
    │
    ├─ [Guard] isCallInProgress? → 429 Too Many Requests
    ├─ [Guard] x-api-key valid? → 401 Unauthorized
    │
    ├─ 1. GET /cloud/capabilities         → establish Nextcloud session (cookie)
    ├─ 2. POST /room/{token}/participants/active → join room
    ├─ 3. POST /call/{token}              → start call (audio flags=1)
    ├─ 4. GET /room/{token}/participants  → fetch participant list
    ├─ 5. Find target by actorId === TARGET_USERNAME
    │       └─ not found? → 404, exit
    ├─ 6. POST /call/{token}/ring/{attendeeId} → ring target's phone
    ├─ 7. HTTP 200 response sent immediately (HA doesn't hang)
    │
    ├─ 8. Poll loop (every 2s, max 30 iterations = 60s)
    │       └─ GET /room/{token}/participants
    │           └─ target.inCall > 0 → answered! break
    │
    ├─ 9. DELETE /call/{token}?all=1      → end call for ALL participants
    ├─ 10. DELETE /room/{token}/participants/active → bot leaves room
    │
    └─ finally: isCallInProgress = false
```

## Key Design Decisions

### Immediate HTTP Response (Step 7)
The `res.status(200).json()` is sent **before** the polling loop starts. This is intentional — Home Assistant REST commands time out quickly. The call lifecycle continues asynchronously after the response.

### `?all=1` on DELETE /call (Step 9)
`DELETE /call/{token}` (without `all=1`) only disconnects the **bot's own** call session. The target user's phone would stay connected to an empty call. The `?all=1` parameter tells Nextcloud to end the call for **every participant**. This requires the bot to be a **moderator** in the room.

### Do NOT remove attendees
`DELETE /room/{token}/attendees` removes a user from room **membership** permanently. This breaks future calls because the target won't appear in the participants list. Never use this for cleanup.

### Cookie Jar Session
The `axios-cookiejar-support` wrapper is required. Nextcloud Talk API requires an established session (cookie) to authorize call management actions. Without it, join/call/ring steps will fail with authentication errors.

### Startup Validation
All required env vars are validated at process start. The server throws immediately with a clear `Missing required environment variable: X` message rather than failing silently on the first request.

### Concurrent Call Lock
`isCallInProgress` is a simple boolean flag. It's set to `true` before the call flow and released in a `finally` block ensuring it's always reset even on errors. Double-triggers return `429`.

## Answer Detection
The polling checks `polledTarget.inCall > 0 || polledTarget.sessionFlags > 0`. When a Nextcloud Talk user answers, `inCall` transitions from `0` to a non-zero value (bitmask of active media). `sessionFlags` is a fallback for some API versions.
