const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const phonePattern = /^[+()\-\s\d]{7,24}$/;

export function validateBooking(input, rooms) {
  const errors = {};
  const fullName = text(input.fullName);
  const email = text(input.email).toLowerCase();
  const phone = text(input.phone);
  const checkIn = text(input.checkIn);
  const checkOut = text(input.checkOut);
  const guests = Number(input.guests);
  const roomType = text(input.roomType);
  const specialRequests = text(input.specialRequests).slice(0, 1000);
  const location = normalizeLocation(input.location);

  if (fullName.length < 2) errors.fullName = "Full name is required.";
  if (!emailPattern.test(email)) errors.email = "A valid email is required.";
  if (!phonePattern.test(phone)) errors.phone = "A valid phone number is required.";
  if (!checkIn || Number.isNaN(Date.parse(checkIn))) errors.checkIn = "Choose a check-in date.";
  if (!checkOut || Number.isNaN(Date.parse(checkOut))) errors.checkOut = "Choose a check-out date.";
  if (checkIn && checkOut && checkOut <= checkIn) errors.checkOut = "Check-out must be after check-in.";
  if (!Number.isInteger(guests) || guests < 1 || guests > 8) errors.guests = "Guests must be between 1 and 8.";
  if (!rooms.some((room) => room.id === roomType && room.available)) errors.roomType = "Select an available room.";

  return {
    valid: Object.keys(errors).length === 0,
    errors,
    data: { fullName, email, phone, checkIn, checkOut, guests, roomType, specialRequests, location }
  };
}

export function validateRoom(input) {
  const errors = {};
  const patch = {
    name: text(input.name),
    type: text(input.type),
    price: Number(input.price),
    currency: text(input.currency || "USD").toUpperCase(),
    sleeps: Number(input.sleeps),
    size: text(input.size),
    inventory: Number(input.inventory),
    available: Boolean(input.available),
    image: text(input.image),
    description: text(input.description),
    highlights: Array.isArray(input.highlights)
      ? input.highlights.map(text).filter(Boolean).slice(0, 8)
      : text(input.highlights).split(",").map(text).filter(Boolean).slice(0, 8)
  };

  if (patch.name.length < 2) errors.name = "Room name is required.";
  if (patch.type.length < 2) errors.type = "Room type is required.";
  if (!Number.isFinite(patch.price) || patch.price < 1) errors.price = "Price must be positive.";
  if (!Number.isInteger(patch.sleeps) || patch.sleeps < 1 || patch.sleeps > 12) errors.sleeps = "Sleeps must be 1 to 12.";
  if (!Number.isInteger(patch.inventory) || patch.inventory < 0 || patch.inventory > 100) errors.inventory = "Inventory must be 0 to 100.";
  if (!/^(https?:\/\/|data:image\/)/.test(patch.image)) errors.image = "Use a valid image URL or uploaded image.";
  if (patch.description.length < 12) errors.description = "Description needs more detail.";

  return { valid: Object.keys(errors).length === 0, errors, data: patch };
}

export function validateStatus(status) {
  return ["pending", "confirmed", "cancelled"].includes(status);
}

function text(value) {
  return String(value ?? "").trim();
}

function normalizeLocation(location) {
  if (!location || typeof location !== "object") return null;
  const latitude = Number(location.latitude);
  const longitude = Number(location.longitude);
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) return null;
  return {
    latitude,
    longitude,
    accuracy: Number(location.accuracy || 0),
    capturedAt: location.capturedAt || new Date().toISOString()
  };
}
