import crypto from "node:crypto";
import { config } from "./config.js";

const sessions = new Map();
const maxAge = 60 * 60 * 8;

export function login(email, password) {
  if (email !== config.adminEmail || password !== config.adminPassword) return null;
  const token = crypto.randomBytes(32).toString("hex");
  sessions.set(token, Date.now() + maxAge * 1000);
  return token;
}

export function logout(req) {
  const token = cookies(req).hotel_session;
  if (token) sessions.delete(token);
}

export function isAdmin(req) {
  const token = cookies(req).hotel_session;
  const expires = sessions.get(token);
  if (!expires || expires < Date.now()) return false;
  sessions.set(token, Date.now() + maxAge * 1000);
  return true;
}

export function authCookie(token) {
  return `hotel_session=${token}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${maxAge}`;
}

export function clearCookie() {
  return "hotel_session=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0";
}

function cookies(req) {
  return Object.fromEntries((req.headers.cookie || "").split(";").filter(Boolean).map((item) => {
    const [key, ...value] = item.trim().split("=");
    return [key, decodeURIComponent(value.join("="))];
  }));
}
