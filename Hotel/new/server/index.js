import http from "node:http";
import fs from "node:fs/promises";
import path from "node:path";
import { config, rootDir } from "./config.js";
import { authCookie, clearCookie, isAdmin, login, logout } from "./auth.js";
import { bookingsCsv, bookingsPdf } from "./exports.js";
import { eventStream, publishEvent } from "./events.js";
import { createBooking, createRoom, listBookings, listRooms, listRoomsWithAvailability, updateBookingStatus, updateRoom } from "./database.js";
import { notifyBooking } from "./email.js";
import { validateBooking, validateRoom, validateStatus } from "./validation.js";

const publicDir = path.join(rootDir, "public");

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, config.baseUrl);
    if (url.pathname === "/api/events") return eventStream(req, res);
    if (url.pathname.startsWith("/api/")) return api(req, res, url);
    return staticFile(res, url.pathname);
  } catch (error) {
    console.error(error);
    json(res, 500, { error: "Something went wrong." });
  }
});

server.listen(config.port, "0.0.0.0", () => {
  console.log(`Tersur is running at http://localhost:${config.port}`);
});

async function api(req, res, url) {
  if (req.method === "POST" && url.pathname === "/api/admin/login") {
    const body = await readJson(req);
    const token = login(body.email, body.password);
    if (!token) return json(res, 401, { error: "Invalid admin credentials." });
    res.setHeader("Set-Cookie", authCookie(token));
    return json(res, 200, { ok: true });
  }

  if (req.method === "POST" && url.pathname === "/api/admin/logout") {
    logout(req);
    res.setHeader("Set-Cookie", clearCookie());
    return json(res, 200, { ok: true });
  }

  if (req.method === "GET" && url.pathname === "/api/admin/me") {
    return json(res, 200, { authenticated: isAdmin(req) });
  }

  if (req.method === "GET" && url.pathname === "/api/rooms") {
    return json(res, 200, { rooms: await listRoomsWithAvailability(url.searchParams.get("checkIn"), url.searchParams.get("checkOut")) });
  }

  if (req.method === "POST" && url.pathname === "/api/bookings") {
    const rooms = await listRooms();
    const result = validateBooking(await readJson(req), rooms);
    if (!result.valid) return json(res, 422, { errors: result.errors });
    const booking = await createBooking(result.data);
    const room = rooms.find((item) => item.id === booking.roomType);
    notifyBooking(booking, room).catch((error) => console.error("Email notification failed", error));
    publishEvent("booking.created", booking);
    return json(res, 201, { booking });
  }

  if (url.pathname.startsWith("/api/admin/") && !isAdmin(req)) return json(res, 401, { error: "Admin authentication required." });

  if (req.method === "GET" && url.pathname === "/api/admin/bookings") {
    return json(res, 200, { bookings: await listBookings(Object.fromEntries(url.searchParams)), rooms: await listRooms() });
  }

  if (req.method === "PATCH" && url.pathname.match(/^\/api\/admin\/bookings\/[^/]+$/)) {
    const id = url.pathname.split("/").pop();
    const { status } = await readJson(req);
    if (!validateStatus(status)) return json(res, 422, { error: "Invalid booking status." });
    const booking = await updateBookingStatus(id, status);
    if (!booking) return json(res, 404, { error: "Booking not found." });
    publishEvent("booking.updated", booking);
    return json(res, 200, { booking });
  }

  if (req.method === "GET" && url.pathname === "/api/admin/rooms") {
    return json(res, 200, { rooms: await listRooms() });
  }

  if (req.method === "POST" && url.pathname === "/api/admin/rooms") {
    const result = validateRoom(await readJson(req));
    if (!result.valid) return json(res, 422, { errors: result.errors });
    const room = await createRoom(result.data);
    publishEvent("rooms.updated", { room, rooms: await listRooms() });
    return json(res, 201, { room });
  }

  if (req.method === "PATCH" && url.pathname.match(/^\/api\/admin\/rooms\/[^/]+$/)) {
    const id = url.pathname.split("/").pop();
    const result = validateRoom(await readJson(req));
    if (!result.valid) return json(res, 422, { errors: result.errors });
    const room = await updateRoom(id, result.data);
    if (!room) return json(res, 404, { error: "Room not found." });
    publishEvent("rooms.updated", { room, rooms: await listRooms() });
    return json(res, 200, { room });
  }

  if (req.method === "GET" && url.pathname === "/api/admin/export.csv") {
    const rooms = await listRooms();
    const csv = bookingsCsv(await listBookings(Object.fromEntries(url.searchParams)), rooms);
    res.writeHead(200, { "Content-Type": "text/csv", "Content-Disposition": "attachment; filename=bookings.csv" });
    return res.end(csv);
  }

  if (req.method === "GET" && url.pathname === "/api/admin/export.pdf") {
    const rooms = await listRooms();
    const pdf = bookingsPdf(await listBookings(Object.fromEntries(url.searchParams)), rooms);
    res.writeHead(200, { "Content-Type": "application/pdf", "Content-Disposition": "attachment; filename=bookings.pdf" });
    return res.end(pdf);
  }

  json(res, 404, { error: "Not found." });
}

async function staticFile(res, pathname) {
  const route = pathname === "/" ? "/index.html" : pathname;
  const filePath = path.normalize(path.join(publicDir, route));
  if (!filePath.startsWith(publicDir)) return text(res, 403, "Forbidden");
  try {
    const content = await fs.readFile(filePath);
    res.writeHead(200, { "Content-Type": mime(filePath) });
    res.end(content);
  } catch {
    const fallback = await fs.readFile(path.join(publicDir, "index.html"));
    res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
    res.end(fallback);
  }
}

function readJson(req) {
  return new Promise((resolve, reject) => {
    let data = "";
    req.on("data", (chunk) => {
      data += chunk;
      if (data.length > 1_000_000) req.destroy();
    });
    req.on("end", () => {
      try {
        resolve(data ? JSON.parse(data) : {});
      } catch (error) {
        reject(error);
      }
    });
  });
}

function json(res, status, payload) {
  res.writeHead(status, { "Content-Type": "application/json; charset=utf-8" });
  res.end(JSON.stringify(payload));
}

function text(res, status, body) {
  res.writeHead(status, { "Content-Type": "text/plain; charset=utf-8" });
  res.end(body);
}

function mime(filePath) {
  const ext = path.extname(filePath);
  return {
    ".html": "text/html; charset=utf-8",
    ".css": "text/css; charset=utf-8",
    ".js": "text/javascript; charset=utf-8",
    ".svg": "image/svg+xml"
  }[ext] || "application/octet-stream";
}
