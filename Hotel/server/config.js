import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

const envPath = path.join(rootDir, ".env");
if (fs.existsSync(envPath)) {
  for (const line of fs.readFileSync(envPath, "utf8").split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#") || !trimmed.includes("=")) continue;
    const [key, ...rest] = trimmed.split("=");
    if (!process.env[key]) process.env[key] = rest.join("=").trim();
  }
}

export const config = {
  port: Number(process.env.PORT || 3000),
  baseUrl: process.env.BASE_URL || "http://localhost:3000",
  adminEmail: process.env.ADMIN_EMAIL || "admin@tersur-hotel.test",
  adminPassword: process.env.ADMIN_PASSWORD || "change-this-password",
  hotelEmail: process.env.HOTEL_EMAIL || "reservations@tersur-hotel.test",
  fromEmail: process.env.FROM_EMAIL || "Tersur <no-reply@tersur-hotel.test>",
  sendgridApiKey: process.env.SENDGRID_API_KEY || ""
};
