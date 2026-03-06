# Nextcloud Doorbell

A lightweight Express server that acts as a smart doorbell — it rings a Nextcloud Talk user and automatically ends the call once they answer (or after a 60-second timeout).

## How it works

1. A `POST /doorbell` request triggers the flow
2. The bot joins a Nextcloud Talk room and starts a call
3. It sends a ring notification to the target user's phone
4. It polls every 2 seconds (up to 60s) waiting for the user to answer
5. Once answered (or on timeout), it ends the call for **all** participants and leaves the room

## Prerequisites

- Node.js 18+
- A Nextcloud instance with the **Talk** app enabled
- A dedicated bot user account on Nextcloud
- The bot user must be a **moderator** in the Talk room (required to end the call for all)
- The target user must already be a **member** of the Talk room

## Setup

### 1. Install dependencies

```bash
npm install
```

### 2. Configure environment variables

Create a `.env` file in the project root:

```env
NEXTCLOUD_URL=https://your-nextcloud-instance.com
NEXTCLOUD_USER=doorbell-bot
NEXTCLOUD_APP_PASSWORD=your-app-password
NEXTCLOUD_ROOM_TOKEN=your-room-token
TARGET_USERNAME=tm81
API_KEY=your-secret-key        # Optional — see Security section
```

| Variable | Required | Description |
|---|---|---|
| `NEXTCLOUD_URL` | ✅ | Base URL of your Nextcloud instance (no trailing slash) |
| `NEXTCLOUD_USER` | ✅ | Username of the bot account |
| `NEXTCLOUD_APP_PASSWORD` | ✅ | App password for the bot (Settings → Security → App passwords) |
| `NEXTCLOUD_ROOM_TOKEN` | ✅ | The Talk room token (found in the room URL) |
| `TARGET_USERNAME` | ✅ | Nextcloud username of the person to ring |
| `API_KEY` | ❌ | If set, all requests must include this as the `x-api-key` header |

> **Finding the room token:** open the Talk room in your browser. The URL looks like
> `https://your-nextcloud.com/call/abc123xyz` — the token is `abc123xyz`.

### 3. Make the bot a moderator

In Nextcloud Talk → open the room → Participants → find the bot user → promote to **Moderator**.
This is required so the bot can end the call for all participants when the doorbell flow completes.

## Running

### Development (with auto-reload)

```bash
npm run dev
```

### Production

```bash
npm start
```

The server listens on port **3000**.

## Triggering the doorbell

### Basic

```bash
curl -X POST http://localhost:3000/doorbell
```

### With API key (if `API_KEY` is set in `.env`)

```bash
curl -X POST http://localhost:3000/doorbell -H "x-api-key: your-secret-key"
```

### From Home Assistant

Add a REST command to `configuration.yaml`:

```yaml
rest_command:
  ring_doorbell:
    url: http://<server-ip>:3000/doorbell
    method: POST
    headers:
      x-api-key: your-secret-key   # omit if API_KEY is not set
```

Then call it from an automation:

```yaml
action: rest_command.ring_doorbell
```

## API Reference

### `POST /doorbell`

| Header | Required | Description |
|---|---|---|
| `x-api-key` | Only if `API_KEY` env var is set | Authentication key |

**Responses**

| Status | Meaning |
|---|---|
| `200` | Ringing initiated (response is sent immediately; hangup happens in the background) |
| `401` | Missing or invalid API key |
| `404` | Target user not found in the room |
| `429` | A call is already in progress |
| `500` | Nextcloud API error |

## Security

- Set `API_KEY` in `.env` and pass it as `x-api-key` header to block unauthorized triggers
- Restrict access to port 3000 with a firewall or reverse proxy (nginx, Caddy)
- Always use Nextcloud **App Passwords**, not your main account password

## Troubleshooting

| Symptom | Likely cause | Fix |
|---|---|---|
| `Missing required environment variable: X` | Variable missing from `.env` | Add the missing variable and restart |
| `Target user not found in the room` | Target is not a room member | Add them to the Talk room in Nextcloud |
| `Error ending call for all: 403` | Bot is not a moderator | Promote the bot to moderator in the room settings |
| Phone rings but never disconnects | `?all=1` delete failed | Check server logs for errors on the "Ending call" step |
| `A call is already in progress` | Previous call still running | Wait up to 60 seconds for the timeout to clear |
