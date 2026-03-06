# Project Brief: Nextcloud Doorbell

## Overview
**Nextcloud Doorbell** is a lightweight Node.js/Express HTTP server that acts as a smart doorbell bridge. When triggered via an HTTP POST request (e.g., from Home Assistant), it initiates a Nextcloud Talk voice call to a target user and automatically ends the call once the user answers (or after a 60-second timeout).

## Core Goals
1. **Trigger-based calling**: Accept a simple `POST /doorbell` webhook to start the call flow.
2. **Auto-disconnect**: Hang up the call for all participants once the target answers — no manual action required.
3. **Home Assistant integration**: Respond immediately (HTTP 200) so automations don't time out, then handle the call lifecycle in the background.
4. **Robustness**: Prevent concurrent calls, validate configuration at startup, and support optional API key security.

## Key Features
- **Ring notification**: Uses the Nextcloud Talk API to send a push ring to a specific user's device.
- **Answer detection**: Polls the participant list every 2 seconds to detect when the user answers.
- **Force disconnect**: Ends the call for ALL participants using `DELETE /call/{token}?all=1` (requires bot to be moderator).
- **Concurrent call lock**: Only one call flow can run at a time; duplicate triggers return `429`.
- **Optional API key**: Set `API_KEY` in `.env` to require `x-api-key` header on all requests.
