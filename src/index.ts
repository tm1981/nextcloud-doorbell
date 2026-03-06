import express, { Request, Response } from "express";
import dotenv from "dotenv";
import axios from "axios";
import { wrapper } from "axios-cookiejar-support";
import { CookieJar } from "tough-cookie";

dotenv.config();

const app = express();
const port = 3000;

// Validate required env vars at startup — fail fast with a clear message
const requiredEnvVars = ["NEXTCLOUD_URL", "NEXTCLOUD_USER", "NEXTCLOUD_APP_PASSWORD", "NEXTCLOUD_ROOM_TOKEN", "TARGET_USERNAME"];
for (const key of requiredEnvVars) {
    if (!process.env[key]) throw new Error(`Missing required environment variable: ${key}`);
}

const NEXTCLOUD_URL = process.env.NEXTCLOUD_URL!;
const NEXTCLOUD_USER = process.env.NEXTCLOUD_USER!;
const NEXTCLOUD_APP_PASSWORD = process.env.NEXTCLOUD_APP_PASSWORD!;
const NEXTCLOUD_ROOM_TOKEN = process.env.NEXTCLOUD_ROOM_TOKEN!;
const TARGET_USERNAME = process.env.TARGET_USERNAME!;
const API_KEY = process.env.API_KEY; // Optional: if set, all requests must include x-api-key header

// Precompute constants that never change
const baseUrl = `${NEXTCLOUD_URL}/ocs/v2.php/apps/spreed/api/v4`;
const authHeader = Buffer.from(`${NEXTCLOUD_USER}:${NEXTCLOUD_APP_PASSWORD}`).toString('base64');
const headers = {
    'OCS-APIRequest': 'true',
    'Accept': 'application/json',
    'Authorization': `Basic ${authHeader}`
};

// Setup Axios with Cookie Support to maintain the session
const jar = new CookieJar();
const client = wrapper(axios.create({ jar, withCredentials: true }));

app.use(express.json());

// Lock to prevent concurrent doorbell calls
let isCallInProgress = false;

app.post("/doorbell", async (req: Request, res: Response): Promise<any> => {
    if (isCallInProgress) {
        console.log("Doorbell ignored — a call is already in progress.");
        return res.status(429).json({ error: "A call is already in progress." });
    }

    // API key check — only enforced if API_KEY is set in .env
    if (API_KEY && req.headers["x-api-key"] !== API_KEY) {
        console.warn("Doorbell rejected — invalid or missing API key.");
        return res.status(401).json({ error: "Unauthorized" });
    }

    isCallInProgress = true;

    console.log("Doorbell triggered! Ringing Nextcloud Talk...");

    try {
        // 1. Establish Session (Required for Talk API)
        await client.get(`${NEXTCLOUD_URL}/ocs/v2.php/cloud/capabilities`, { headers });

        // 2. Join the Room (Must be an active participant to start a call)
        await client.post(`${baseUrl}/room/${NEXTCLOUD_ROOM_TOKEN}/participants/active`, {}, { headers });

        // 3. Start/Join the Call session in that room (flags: 1 is audio)
        await client.post(`${baseUrl}/call/${NEXTCLOUD_ROOM_TOKEN}`, { flags: 1 }, { headers });

        // 4. Get Participant List to find the target's attendeeId
        const participantsRes = await client.get(`${baseUrl}/room/${NEXTCLOUD_ROOM_TOKEN}/participants`, { headers });
        const participants = participantsRes.data.ocs.data;

        // 5. Find the attendeeId of the person to ring
        const target = participants.find((p: any) => p.actorId === TARGET_USERNAME);

        if (target && target.attendeeId) {
            // 6. Trigger the "Ring" notification
            await client.post(`${baseUrl}/call/${NEXTCLOUD_ROOM_TOKEN}/ring/${target.attendeeId}`, {}, { headers });
            console.log(`Successfully ringing ${TARGET_USERNAME} (AttendeeID: ${target.attendeeId})`);

            // Send the HTTP response immediately so the Home Assistant automation doesn't hang
            res.status(200).json({ status: "Ringing initiated" });

            // 7. Poll every 2 seconds to check if the user answers the call (max 60 seconds)
            console.log(`Waiting for ${TARGET_USERNAME} to answer...`);
            let answered = false;

            for (let i = 0; i < 30; i++) {
                await new Promise(resolve => setTimeout(resolve, 2000));

                try {
                    const pollRes = await client.get(`${baseUrl}/room/${NEXTCLOUD_ROOM_TOKEN}/participants`, { headers });
                    const activeParticipants = pollRes.data.ocs.data;
                    const polledTarget = activeParticipants.find((p: any) => p.actorId === TARGET_USERNAME);

                    if (polledTarget) {
                        console.log(`[Polling] ${TARGET_USERNAME} - inCall: ${polledTarget.inCall}, sessionFlags: ${polledTarget.sessionFlags}`);
                        // In Nextcloud Talk API, checking for inCall or active sessionFlags
                        if (polledTarget.inCall > 0 || polledTarget.sessionFlags > 0) {
                            console.log(`${TARGET_USERNAME} has answered the call!`);
                            answered = true;
                            break;
                        }
                    }
                } catch (e: any) {
                    console.error("Error polling participant status:", e.message);
                }
            }

            if (!answered) {
                console.log(`Timeout: ${TARGET_USERNAME} did not answer within 60 seconds.`);
            }

            // 8. End the call for ALL participants (this is what disconnects the phone)
            // Requires the bot user to be a moderator in the room.
            console.log("Ending call for all participants...");
            try {
                await client.delete(`${baseUrl}/call/${NEXTCLOUD_ROOM_TOKEN}`, {
                    headers,
                    params: { all: 1 },
                });
                console.log("Call ended for all participants.");
            } catch (e: any) {
                console.error("Error ending call for all:", e.response?.data || e.message);
            }


            // 10. Leave the room ourselves
            console.log("Bot leaving room...");
            try {
                await client.delete(`${baseUrl}/room/${NEXTCLOUD_ROOM_TOKEN}/participants/active`, { headers });
                console.log("Bot left room — fully disconnected.");
            } catch (e: any) {
                console.error("Error leaving room:", e.response?.data || e.message);
            }
        } else {
            console.error("Target user not found in the room.");
            return res.status(404).json({ error: "Target user not found" });
        }

    } catch (error: any) {
        console.error("Failed to trigger call:", error.response?.data || error.message);
        if (!res.headersSent) res.status(500).json({ error: "API call failed" });
    } finally {
        isCallInProgress = false;
    }
});

app.listen(port, () => {
    console.log(`Doorbell server at http://localhost:${port}`);
});

// Force Node.js event loop to remain active indefinitely
// This prevents unexplained 'clean exits' on some Windows 11 Node environments
setInterval(() => {}, 1000 * 60 * 60);