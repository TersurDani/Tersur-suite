import fs from "node:fs/promises";
import path from "node:path";
import crypto from "node:crypto";
import { rootDir } from "./config.js";

export const dataDir = path.join(rootDir, "data");
const dbPath = path.join(dataDir, "hotel.json");

const starterRooms = [
  {
    id: "classic-king",
    name: "Classic King",
    type: "King Room",
    price: 185,
    currency: "USD",
    sleeps: 2,
    size: "32 sqm",
    inventory: 8,
    available: true,
    image: "https://images.unsplash.com/photo-1590490360182-c33d57733427?auto=format&fit=crop&w=1200&q=80",
    highlights: ["King bed", "Rain shower", "Workspace"],
    description: "Warm woods, tailored linens, and quiet city views for refined short stays.",
    updatedAt: new Date().toISOString()
  },
  {
    id: "garden-suite",
    name: "Garden Suite",
    type: "Suite",
    price: 290,
    currency: "USD",
    sleeps: 3,
    size: "54 sqm",
    inventory: 4,
    available: true,
    image: "https://images.unsplash.com/photo-1618773928121-c32242e63f39?auto=format&fit=crop&w=1200&q=80",
    highlights: ["Private terrace", "Lounge area", "Breakfast included"],
    description: "A serene suite with a terrace facing the courtyard garden.",
    updatedAt: new Date().toISOString()
  },
  {
    id: "skyline-deluxe",
    name: "Skyline Deluxe",
    type: "Deluxe Room",
    price: 240,
    currency: "USD",
    sleeps: 2,
    size: "41 sqm",
    inventory: 6,
    available: true,
    image: "https://images.unsplash.com/photo-1566665797739-1674de7a421a?auto=format&fit=crop&w=1200&q=80",
    highlights: ["Top floors", "Soaking tub", "Evening turndown"],
    description: "Designed for celebrations and business travel with panoramic skyline views.",
    updatedAt: new Date().toISOString()
  },
  {
    id: "family-residence",
    name: "Family Residence",
    type: "Residence",
    price: 360,
    currency: "USD",
    sleeps: 5,
    size: "72 sqm",
    inventory: 3,
    available: true,
    image: "https://images.unsplash.com/photo-1578683010236-d716f9a3f461?auto=format&fit=crop&w=1200&q=80",
    highlights: ["Two bedrooms", "Kitchenette", "Dining nook"],
    description: "Apartment-style comfort with hotel service for families and longer stays.",
    updatedAt: new Date().toISOString()
  }
];

async function ensureDb() {
  await fs.mkdir(dataDir, { recursive: true });
  try {
    await fs.access(dbPath);
  } catch {
    await writeDb({ rooms: starterRooms, bookings: [] });
  }
}

async function readDb() {
  await ensureDb();
  return JSON.parse(await fs.readFile(dbPath, "utf8"));
}

async function writeDb(db) {
  await fs.mkdir(dataDir, { recursive: true });
  const temp = `${dbPath}.${process.pid}.tmp`;
  await fs.writeFile(temp, JSON.stringify(db, null, 2));
  await fs.rename(temp, dbPath);
}

export async function listRooms() {
  const db = await readDb();
  return db.rooms.sort((a, b) => a.price - b.price);
}

export async function listRoomsWithAvailability(checkIn, checkOut) {
  const db = await readDb();
  return db.rooms.map((room) => {
    const overlapping = db.bookings.filter((booking) => {
      if (booking.status === "cancelled" || booking.roomType !== room.id) return false;
      if (!checkIn || !checkOut) return false;
      return checkIn < booking.checkOut && checkOut > booking.checkIn;
    }).length;
    return { ...room, availableUnits: Math.max(room.inventory - overlapping, 0) };
  });
}

export async function updateRoom(id, patch) {
  const db = await readDb();
  const room = db.rooms.find((item) => item.id === id);
  if (!room) return null;
  Object.assign(room, patch, { updatedAt: new Date().toISOString() });
  await writeDb(db);
  return room;
}

export async function createRoom(payload) {
  const db = await readDb();
  const room = {
    id: slugify(payload.name),
    ...payload,
    updatedAt: new Date().toISOString()
  };
  let suffix = 2;
  const baseId = room.id;
  while (db.rooms.some((item) => item.id === room.id)) {
    room.id = `${baseId}-${suffix++}`;
  }
  db.rooms.push(room);
  await writeDb(db);
  return room;
}

export async function createBooking(payload) {
  const db = await readDb();
  const booking = {
    id: crypto.randomUUID(),
    status: "pending",
    createdAt: new Date().toISOString(),
    ...payload
  };
  db.bookings.push(booking);
  await writeDb(db);
  return booking;
}

export async function listBookings(filters = {}) {
  const db = await readDb();
  return db.bookings
    .filter((booking) => !filters.status || booking.status === filters.status)
    .filter((booking) => !filters.roomType || booking.roomType === filters.roomType)
    .filter((booking) => !filters.from || booking.checkIn >= filters.from)
    .filter((booking) => !filters.to || booking.checkOut <= filters.to)
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
}

export async function updateBookingStatus(id, status) {
  const db = await readDb();
  const booking = db.bookings.find((item) => item.id === id);
  if (!booking) return null;
  booking.status = status;
  booking.updatedAt = new Date().toISOString();
  await writeDb(db);
  return booking;
}

function slugify(value) {
  const slug = String(value || "room")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  return slug || crypto.randomUUID();
}
