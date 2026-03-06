# Product Context: Nextcloud Doorbell

## Why This Project Exists
Physical doorbells typically only trigger a local chime. This project bridges a physical doorbell event (via Home Assistant) with a Nextcloud Talk phone call, allowing the resident to receive a real audio call on their phone — no separate app or intercom hardware needed.

## Problems Solved
1. **No remote notification**: Standard doorbells don't notify you when you're away from home. This routes the event to Nextcloud Talk, which sends a native push notification/call.
2. **Manual hang-up**: Without auto-disconnect, the bot would stay in the call indefinitely after the resident answers. The `?all=1` flag on `DELETE /call/{token}` ends the call for everyone at once.
3. **Automation timeouts**: Home Assistant automations have short HTTP timeouts. The server responds with `200` immediately after ringing starts, then continues the call lifecycle in the background.
4. **Duplicate triggers**: Rapid or accidental double-presses are ignored with a `429` response while a call is already in progress.

## User Flow
1. Someone presses the physical doorbell → Home Assistant fires `POST /doorbell`.
2. Server responds `200` immediately → HA automation continues without hanging.
3. In the background: bot joins room, starts call, rings the target user's phone.
4. Resident sees an incoming Nextcloud Talk call on their phone and answers.
5. Server detects the answer (via polling), then ends the call for all participants.
6. Bot leaves the room. The resident's call is cleanly disconnected.
