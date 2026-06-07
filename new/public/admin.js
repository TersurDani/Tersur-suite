let rooms = [];
let bookings = [];
let activeTab = "bookings";

const loginView = document.querySelector("#loginView");
const adminView = document.querySelector("#adminView");
const loginForm = document.querySelector("#loginForm");
const loginMessage = document.querySelector("#loginMessage");
const bookingList = document.querySelector("#bookingList");
const roomEditor = document.querySelector("#roomEditor");
const filterRoom = document.querySelector("#filterRoom");
const adminSyncStatus = document.querySelector("#adminSyncStatus");
const addRoomForm = document.querySelector("#addRoomForm");
const addRoomMessage = document.querySelector("#addRoomMessage");

bootstrap();

loginForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const response = await fetch("/api/admin/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(Object.fromEntries(new FormData(loginForm)))
  });
  if (!response.ok) {
    loginMessage.textContent = "Invalid credentials.";
    loginMessage.classList.add("error");
    return;
  }
  showAdmin();
});

document.querySelector("#logoutButton").addEventListener("click", async () => {
  await fetch("/api/admin/logout", { method: "POST" });
  loginView.classList.remove("hidden");
  adminView.classList.add("hidden");
});

document.querySelectorAll(".tab").forEach((button) => {
  button.addEventListener("click", () => {
    activeTab = button.dataset.tab;
    document.querySelectorAll(".tab").forEach((tab) => tab.classList.toggle("active", tab === button));
    document.querySelector("#bookingsTab").classList.toggle("hidden", activeTab !== "bookings");
    document.querySelector("#roomsTab").classList.toggle("hidden", activeTab !== "rooms");
  });
});

document.querySelector("#applyFilters").addEventListener("click", loadBookings);
document.querySelector("#showAddRoom").addEventListener("click", () => {
  addRoomForm.classList.toggle("hidden");
});
document.querySelector("#addRoomImageFile").addEventListener("change", async (event) => {
  const file = event.target.files?.[0];
  if (!file) return;
  addRoomForm.image.value = await fileToDataUrl(file);
});
addRoomForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  await createRoom(addRoomForm);
});

async function bootstrap() {
  const response = await fetch("/api/admin/me");
  const result = await response.json();
  if (result.authenticated) showAdmin();
}

async function showAdmin() {
  loginView.classList.add("hidden");
  adminView.classList.remove("hidden");
  await Promise.all([loadRooms(), loadBookings()]);
  connectEvents();
}

async function loadRooms() {
  const response = await fetch("/api/admin/rooms");
  const result = await response.json();
  rooms = result.rooms;
  filterRoom.innerHTML = `<option value="">All rooms</option>${rooms.map((room) => `<option value="${room.id}">${escapeHtml(room.name)}</option>`).join("")}`;
  renderRoomEditor();
}

async function loadBookings() {
  const params = new URLSearchParams();
  for (const [id, key] of [["filterFrom", "from"], ["filterTo", "to"], ["filterRoom", "roomType"], ["filterStatus", "status"]]) {
    const value = document.querySelector(`#${id}`).value;
    if (value) params.set(key, value);
  }
  document.querySelector("#csvExport").href = `/api/admin/export.csv?${params}`;
  document.querySelector("#pdfExport").href = `/api/admin/export.pdf?${params}`;
  const response = await fetch(`/api/admin/bookings?${params}`);
  const result = await response.json();
  bookings = result.bookings;
  if (result.rooms) rooms = result.rooms;
  renderBookings();
}

function renderBookings() {
  const roomNames = Object.fromEntries(rooms.map((room) => [room.id, room.name]));
  bookingList.innerHTML = bookings.length ? bookings.map((booking) => `
    <article class="booking-card">
      <div>
        <h3>${escapeHtml(booking.fullName)}</h3>
        <div class="booking-details">
          <span>${escapeHtml(booking.email)}</span>
          <span>${escapeHtml(booking.phone)}</span>
          <span>${escapeHtml(roomNames[booking.roomType] || booking.roomType)}</span>
          <span>${booking.checkIn} to ${booking.checkOut}</span>
          <span>${booking.guests} guests</span>
          <span>${new Date(booking.createdAt).toLocaleString()}</span>
          <span>${booking.location ? `${booking.location.latitude.toFixed(3)}, ${booking.location.longitude.toFixed(3)}` : "No location"}</span>
          <span>${escapeHtml(booking.specialRequests || "No requests")}</span>
        </div>
      </div>
      <label class="status">Status
        <select data-booking-status="${booking.id}">
          ${["pending", "confirmed", "cancelled"].map((status) => `<option ${booking.status === status ? "selected" : ""}>${status}</option>`).join("")}
        </select>
      </label>
    </article>
  `).join("") : `<div class="panel" style="padding:18px">No bookings match these filters.</div>`;

  document.querySelectorAll("[data-booking-status]").forEach((select) => {
    select.addEventListener("change", () => updateBookingStatus(select.dataset.bookingStatus, select.value));
  });
}

function renderRoomEditor() {
  roomEditor.innerHTML = rooms.map((room) => `
    <article class="room-edit-card">
      <img class="room-preview" src="${escapeHtml(room.image)}" alt="${escapeHtml(room.name)}">
      <form class="room-form" data-room-form="${room.id}">
        <label>Name<input name="name" value="${escapeAttr(room.name)}" required></label>
        <label>Type<input name="type" value="${escapeAttr(room.type)}" required></label>
        <label>Price<input name="price" type="number" min="1" value="${room.price}" required></label>
        <label>Sleeps<input name="sleeps" type="number" min="1" max="12" value="${room.sleeps}" required></label>
        <label>Size<input name="size" value="${escapeAttr(room.size)}" required></label>
        <label>Inventory<input name="inventory" type="number" min="0" max="100" value="${room.inventory}" required></label>
        <label>Currency<input name="currency" value="${escapeAttr(room.currency)}" required></label>
        <label>Available<select name="available"><option value="true" ${room.available ? "selected" : ""}>Yes</option><option value="false" ${!room.available ? "selected" : ""}>No</option></select></label>
        <label class="wide">Picture URL<input name="image" value="${escapeAttr(room.image)}" required></label>
        <label class="wide">Upload replacement picture<input name="imageFile" type="file" accept="image/*"></label>
        <label class="description">Description<textarea name="description" rows="4" required>${escapeHtml(room.description)}</textarea></label>
        <label>Highlights<textarea name="highlights" rows="4">${escapeHtml(room.highlights.join(", "))}</textarea></label>
        <div class="actions"><button class="button primary" type="submit">Save room</button><span class="form-message" data-room-message="${room.id}"></span></div>
      </form>
    </article>
  `).join("");

  document.querySelectorAll("[data-room-form]").forEach((form) => {
    form.addEventListener("submit", (event) => {
      event.preventDefault();
      updateRoom(form.dataset.roomForm, form);
    });
    form.image.addEventListener("input", () => {
      form.closest(".room-edit-card").querySelector("img").src = form.image.value;
    });
    form.imageFile.addEventListener("change", async (event) => {
      const file = event.target.files?.[0];
      if (!file) return;
      form.image.value = await fileToDataUrl(file);
      form.closest(".room-edit-card").querySelector("img").src = form.image.value;
    });
  });
}

async function updateRoom(id, form) {
  const message = document.querySelector(`[data-room-message="${id}"]`);
  message.textContent = "Saving...";
  message.classList.remove("error");
  const payload = Object.fromEntries(new FormData(form));
  delete payload.imageFile;
  payload.price = Number(payload.price);
  payload.sleeps = Number(payload.sleeps);
  payload.inventory = Number(payload.inventory);
  payload.available = payload.available === "true";

  const response = await fetch(`/api/admin/rooms/${id}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload)
  });
  const result = await response.json();
  if (!response.ok) {
    message.textContent = Object.values(result.errors || { error: result.error }).join(" ");
    message.classList.add("error");
    return;
  }
  rooms = rooms.map((room) => room.id === id ? result.room : room);
  renderRoomEditor();
  renderBookings();
  adminSyncStatus.textContent = "Room published";
  setTimeout(() => adminSyncStatus.textContent = "Live", 1200);
}

async function createRoom(form) {
  addRoomMessage.textContent = "Publishing...";
  addRoomMessage.classList.remove("error");
  const payload = roomPayload(form);

  const response = await fetch("/api/admin/rooms", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload)
  });
  const result = await response.json();
  if (!response.ok) {
    addRoomMessage.textContent = Object.values(result.errors || { error: result.error }).join(" ");
    addRoomMessage.classList.add("error");
    return;
  }
  rooms = [...rooms, result.room];
  form.reset();
  form.price.value = 220;
  form.sleeps.value = 2;
  form.inventory.value = 1;
  form.currency.value = "USD";
  form.available.value = "true";
  addRoomForm.classList.add("hidden");
  addRoomMessage.textContent = "";
  renderRoomEditor();
  adminSyncStatus.textContent = "Room published";
  setTimeout(() => adminSyncStatus.textContent = "Live", 1200);
}

async function updateBookingStatus(id, status) {
  await fetch(`/api/admin/bookings/${id}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ status })
  });
  await loadBookings();
}

function connectEvents() {
  const source = new EventSource("/api/events");
  source.addEventListener("booking.created", loadBookings);
  source.addEventListener("booking.updated", loadBookings);
  source.addEventListener("rooms.updated", (event) => {
    rooms = JSON.parse(event.data).rooms;
    renderRoomEditor();
    renderBookings();
  });
  source.addEventListener("error", () => adminSyncStatus.textContent = "Reconnecting");
  source.addEventListener("open", () => adminSyncStatus.textContent = "Live");
}

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;" }[char]));
}

function escapeAttr(value) {
  return escapeHtml(value).replace(/`/g, "&#096;");
}

function roomPayload(form) {
  const payload = Object.fromEntries(new FormData(form));
  delete payload.imageFile;
  payload.price = Number(payload.price);
  payload.sleeps = Number(payload.sleeps);
  payload.inventory = Number(payload.inventory);
  payload.available = payload.available === "true";
  return payload;
}

function fileToDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}
