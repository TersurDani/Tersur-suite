import fs from "node:fs/promises";
import path from "node:path";
import https from "node:https";
import { config } from "./config.js";
import { dataDir } from "./database.js";

export async function notifyBooking(booking, room) {
  const details = [
    `Booking ID: ${booking.id}`,
    `Guest: ${booking.fullName}`,
    `Email: ${booking.email}`,
    `Phone: ${booking.phone}`,
    `Room: ${room?.name || booking.roomType}`,
    `Check-in: ${booking.checkIn}`,
    `Check-out: ${booking.checkOut}`,
    `Guests: ${booking.guests}`,
    `Special requests: ${booking.specialRequests || "None"}`,
    `Location: ${booking.location ? `${booking.location.latitude}, ${booking.location.longitude}` : "Not shared"}`,
    `Submitted: ${booking.createdAt}`
  ].join("\n");

  await sendMail(config.hotelEmail, `New booking request: ${booking.fullName}`, details);
  await sendMail(booking.email, "Tersur received your booking request", `Dear ${booking.fullName},\n\nThank you for choosing Tersur. Our team will review and confirm your reservation shortly.\n\n${details}`);
}

async function sendMail(to, subject, text) {
  if (config.sendgridApiKey) return sendgrid(to, subject, text);
  const outbox = path.join(dataDir, "outbox");
  await fs.mkdir(outbox, { recursive: true });
  await fs.writeFile(path.join(outbox, `${Date.now()}-${safe(to)}.eml`), [
    `From: ${config.fromEmail}`,
    `To: ${to}`,
    `Subject: ${subject}`,
    "Content-Type: text/plain; charset=utf-8",
    "",
    text
  ].join("\r\n"));
}

function sendgrid(to, subject, text) {
  const payload = JSON.stringify({
    personalizations: [{ to: [{ email: extract(to) }] }],
    from: { email: extract(config.fromEmail) },
    subject,
    content: [{ type: "text/plain", value: text }]
  });

  return new Promise((resolve, reject) => {
    const req = https.request({
      method: "POST",
      hostname: "api.sendgrid.com",
      path: "/v3/mail/send",
      headers: {
        Authorization: `Bearer ${config.sendgridApiKey}`,
        "Content-Type": "application/json",
        "Content-Length": Buffer.byteLength(payload)
      }
    }, (res) => {
      res.resume();
      res.on("end", () => (res.statusCode >= 200 && res.statusCode < 300 ? resolve() : reject(new Error(`SendGrid ${res.statusCode}`))));
    });
    req.on("error", reject);
    req.end(payload);
  });
}

function extract(value) {
  const match = String(value).match(/<([^>]+)>/);
  return (match ? match[1] : value).trim();
}

function safe(value) {
  return String(value).replace(/[^a-z0-9@.-]/gi, "_");
}
