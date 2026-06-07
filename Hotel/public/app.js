let rooms = [];
let locationPayload = null;

const roomGrid = document.querySelector("#roomGrid");
const roomSelect = document.querySelector("#roomSelect");
const bookingForm = document.querySelector("#bookingForm");
const bookingMessage = document.querySelector("#bookingMessage");
const syncStatus = document.querySelector("#syncStatus");

document.querySelector(".nav-toggle").addEventListener("click", () => {
  document.querySelector(".nav").classList.toggle("open");
});

loadRooms();
captureLocation();
connectEvents();

bookingForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  setMessage("Submitting reservation...");
  const payload = Object.fromEntries(new FormData(bookingForm));
  payload.guests = Number(payload.guests);
  payload.location = locationPayload;

  const response = await fetch("/api/bookings", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload)
  });
  const result = await response.json();
  if (!response.ok) {
    setMessage(Object.values(result.errors || { error: result.error || "Unable to submit booking." }).join(" "), true);
    return;
  }
  bookingForm.reset();
    setMessage("Reservation received. A confirmation email is on its way.");
});

async function loadRooms() {
  syncStatus.textContent = "Syncing";
  const response = await fetch("/api/rooms");
  const result = await response.json();
  rooms = result.rooms;
  renderRooms();
  syncStatus.textContent = "Synced";
}

function renderRooms() {
  roomGrid.innerHTML = rooms.map((room) => `
    <article class="room-card">
      <img src="${escapeHtml(room.image)}" alt="${escapeHtml(room.name)}">
      <div class="room-card-content">
        <div class="room-meta"><span>${escapeHtml(room.type)}</span><span>${room.availableUnits ?? room.inventory} available</span></div>
        <h3>${escapeHtml(room.name)}</h3>
        <p class="muted">${escapeHtml(room.description)}</p>
        <div class="room-meta"><span>Sleeps ${room.sleeps} • ${escapeHtml(room.size)}</span><strong class="price">$${room.price}</strong></div>
        <div class="chips">${room.highlights.map((item) => `<span class="chip">${escapeHtml(item)}</span>`).join("")}</div>
      </div>
    </article>
  `).join("");

  roomSelect.innerHTML = rooms
    .filter((room) => room.available)
    .map((room) => `<option value="${room.id}">${escapeHtml(room.name)} • $${room.price}/night</option>`)
    .join("");
}

function connectEvents() {
  const source = new EventSource("/api/events");
  source.addEventListener("rooms.updated", (event) => {
    syncStatus.textContent = "Updated";
    rooms = JSON.parse(event.data).rooms;
    renderRooms();
    setTimeout(() => syncStatus.textContent = "Synced", 900);
  });
  source.addEventListener("open", () => syncStatus.textContent = "Live");
  source.addEventListener("error", () => syncStatus.textContent = "Reconnecting");
}

function captureLocation() {
  if (!navigator.geolocation) return;
  navigator.geolocation.getCurrentPosition((position) => {
    locationPayload = {
      latitude: position.coords.latitude,
      longitude: position.coords.longitude,
      accuracy: position.coords.accuracy,
      capturedAt: new Date().toISOString()
    };
  });
}

function setMessage(message, error = false) {
  bookingMessage.textContent = message;
  bookingMessage.classList.toggle("error", error);
}

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;" }[char]));
}
